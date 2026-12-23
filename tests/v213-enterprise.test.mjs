import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';

import {
  classifyApiPath,
  createApiSecurityMiddleware,
  recordBreakGlassEvent,
} from '../server/security/apiSecurityRegistry.js';
import {
  addMoney,
  createMoney,
  moneyEquals,
  moneyFromDecimalString,
  multiplyMoneyByBasisPoints,
} from '../server/db/monetary.js';
import {
  ConcurrencyConflictError,
  LocalFileStorageAdapter,
  REDIS_CAS_LUA_SCRIPT,
  REDIS_UNLOCK_LUA_SCRIPT,
  StorageCorruptionError,
  sanitizeKey,
  UpstashRedisKvAdapter,
  assertProductionStorageReady,
} from '../server/persistence/storageAdapter.js';
import {
  computeTrialBalance,
  createEmptyErpTransactionStore,
  postBalancedJournalEntry,
  reserveOrDeductStock,
  reverseJournalEntry,
  validateThreeWayMatch,
} from '../server/erp/transactionalEngine.js';
import { registerNexoOneRoutes } from '../server/nexoOne/nexoOneRoutes.js';
import { sanitizePartnerMetadata } from '../server/nexoOne/nexoOneService.js';
import {
  canTransitionSubscriptionState,
  evaluateSubscriptionLifecyclePolicy,
  PLAN_ENTITLEMENTS,
} from '../server/billing/billingService.js';
import { INDUSTRY_TEMPLATES, ONBOARDING_JOURNEY_STAGES } from '../server/onboarding/onboardingService.js';

test('V2.13 Phase 01/02: API security registry classifies all inventory routes with 0 unclassified and blocks scope conflicts', async () => {
  const inv = JSON.parse(fs.readFileSync(path.resolve('docs/api-security-inventory.json'), 'utf8'));
  assert.equal(inv.summary.unclassifiedRoutes, 0);
  assert.ok(inv.summary.totalApiRoutes > 800);

  assert.equal(classifyApiPath('/api/v2/health')?.classification, 'public');
  assert.equal(classifyApiPath('/api/v2/nexo-one/webhooks/events')?.classification, 'signed_webhook');
  assert.equal(classifyApiPath('/api/v2/platform-admin/overview')?.classification, 'platform_admin');
  assert.equal(classifyApiPath('/api/v2/erp-tx/journals/post')?.classification, 'company_scoped');

  const app = express();
  app.use(express.json());
  app.use('/api', createApiSecurityMiddleware());
  app.get('/api/v2/erp-tx/trial-balance', (_req, res) => res.json({ ok: true }));

  const server = app.listen(0);
  const { port } = server.address();
  try {
    const conflictRes = await fetch(`http://127.0.0.1:${port}/api/v2/erp-tx/trial-balance?companyId=c1`, {
      headers: { 'X-Company-Id': 'c2' },
    });
    assert.equal(conflictRes.status, 400);
    const body = await conflictRes.json();
    assert.equal(body.code, 'SCOPE_CONFLICT');
  } finally {
    server.close();
  }

  assert.throws(() =>
    recordBreakGlassEvent({
      session: { sub: 'u_admin', email: 'a@b.c', fullName: 'Admin', role: 'manager', isSuperAdmin: true },
      reason: 'short',
      targetAction: 'override',
    })
  );
  const bg = recordBreakGlassEvent({
    session: { sub: 'u_admin', email: 'a@b.c', fullName: 'Admin', role: 'manager', isSuperAdmin: true },
    reason: 'INC-2026-99 emergency tenant restore verification',
    targetAction: 'tenant_restore',
    targetTenantId: 'tn_1',
  });
  assert.ok(bg.id.startsWith('bg_'));
});

test('V2.13 Phase 03/04: Exact integer monetary math, collision-proof keys, corruption error vs ENOENT, and Redis Lua CAS contract', async () => {
  const a = moneyFromDecimalString('0.10', 'USD');
  const b = moneyFromDecimalString('0.20', 'USD');
  const expected = moneyFromDecimalString('0.30', 'USD');
  assert.equal(moneyEquals(addMoney(a, b), expected), true);
  assert.throws(() => createMoney(100.5, 'VND'));
  const vat = multiplyMoneyByBasisPoints(createMoney(1_000_000, 'VND'), 800);
  assert.equal(vat.minorUnits, '80000');

  assert.notEqual(sanitizeKey('a/b'), sanitizeKey('a_b'));

  // Missing vs corrupt record distinction
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-v213-'));
  const adapter = new LocalFileStorageAdapter(tmpDir, false);
  try {
    const missing = await adapter.get('missing_key', { count: 0 });
    assert.equal(missing.exists, false);
    assert.equal(missing.revision, 0);

    const corruptPath = path.join(tmpDir, `${sanitizeKey('bad_key')}.json`);
    fs.writeFileSync(corruptPath, '{corrupted_json', 'utf8');
    await assert.rejects(() => adapter.get('bad_key', { count: 0 }), StorageCorruptionError);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  // Fail-closed storage guard
  const prevFlag = process.env.NEXO_FAIL_CLOSED_STORAGE;
  process.env.NEXO_FAIL_CLOSED_STORAGE = 'true';
  try {
    const eph = new LocalFileStorageAdapter(tmpDir, true);
    assert.throws(() => assertProductionStorageReady(eph));
  } finally {
    process.env.NEXO_FAIL_CLOSED_STORAGE = prevFlag;
  }

  // Simulate atomic Redis Lua CAS via mocked Upstash REST endpoint
  assert.ok(REDIS_CAS_LUA_SCRIPT.includes('cjson.decode'));
  assert.ok(REDIS_UNLOCK_LUA_SCRIPT.includes("redis.call('DEL'"));
  const fakeRedis = new Map();
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (_url, init) => {
    const cmd = JSON.parse(init.body);
    const op = cmd[0];
    if (op === 'GET') return new Response(JSON.stringify({ result: fakeRedis.get(cmd[1]) ?? null }));
    if (op === 'SET') {
      if (cmd.includes('NX') && fakeRedis.has(cmd[1])) return new Response(JSON.stringify({ result: null }));
      fakeRedis.set(cmd[1], cmd[2]);
      return new Response(JSON.stringify({ result: 'OK' }));
    }
    if (op === 'EVAL') {
      const script = cmd[1];
      const key = cmd[3];
      if (script === REDIS_CAS_LUA_SCRIPT) {
        const expectedRev = Number(cmd[4]);
        const nextPayload = cmd[5];
        const raw = fakeRedis.get(key);
        const curRev = raw ? JSON.parse(raw).revision : 0;
        if (expectedRev >= 0 && curRev !== expectedRev) return new Response(JSON.stringify({ result: [0, curRev] }));
        fakeRedis.set(key, nextPayload);
        return new Response(JSON.stringify({ result: [1, curRev + 1] }));
      }
      if (script === REDIS_UNLOCK_LUA_SCRIPT) {
        if (fakeRedis.get(key) === cmd[4]) { fakeRedis.delete(key); return new Response(JSON.stringify({ result: 1 })); }
        return new Response(JSON.stringify({ result: 0 }));
      }
    }
    return new Response(JSON.stringify({ result: null }));
  };
  try {
    const kv = new UpstashRedisKvAdapter('https://fake-upstash.local', 'tok');
    const first = await kv.set('acct', { bal: 100 }, { expectedRevision: 0 });
    assert.equal(first.revision, 1);
    await assert.rejects(() => kv.set('acct', { bal: 200 }, { expectedRevision: 0 }), ConcurrencyConflictError);
    const locked = await kv.withLock('sku_lock', async () => 'ok');
    assert.equal(locked, 'ok');
  } finally {
    globalThis.fetch = origFetch;
  }
});

test('V2.13 Phase 07: Balanced GL posting, duplicate block, closed period, immutable reversal, stock policy, and 3-way match', () => {
  const store = createEmptyErpTransactionStore();
  const { entry } = postBalancedJournalEntry(store, {
    tenantId: 'tn_1',
    companyId: 'cmp_1',
    periodCode: '2026-12',
    sourceModule: 'sales',
    idempotencyKey: 'so_1001_post',
    actorId: 'u_acct',
    lines: [
      { accountCode: '131', debitMinor: 11_000_000, creditMinor: 0 },
      { accountCode: '511', debitMinor: 0, creditMinor: 10_000_000 },
      { accountCode: '3331', debitMinor: 0, creditMinor: 1_000_000 },
    ],
  });
  assert.equal(entry.totalDebitMinor, '11000000');

  // Duplicate posting blocked
  assert.throws(() =>
    postBalancedJournalEntry(store, {
      tenantId: 'tn_1',
      companyId: 'cmp_1',
      periodCode: '2026-12',
      sourceModule: 'sales',
      idempotencyKey: 'so_1001_post',
      actorId: 'u_acct',
      lines: [
        { accountCode: '131', debitMinor: 11_000_000, creditMinor: 0 },
        { accountCode: '511', debitMinor: 0, creditMinor: 11_000_000 },
      ],
    })
  );

  // Unbalanced posting blocked
  assert.throws(() =>
    postBalancedJournalEntry(store, {
      tenantId: 'tn_1',
      companyId: 'cmp_1',
      periodCode: '2026-12',
      sourceModule: 'finance',
      idempotencyKey: 'bad_unbal',
      actorId: 'u_acct',
      lines: [
        { accountCode: '111', debitMinor: 1000, creditMinor: 0 },
        { accountCode: '511', debitMinor: 0, creditMinor: 900 },
      ],
    })
  );

  // Immutable reversal
  const rev = reverseJournalEntry(store, {
    tenantId: 'tn_1',
    companyId: 'cmp_1',
    originalEntryId: entry.id,
    reversalPeriodCode: '2026-12',
    idempotencyKey: 'so_1001_rev',
    actorId: 'u_acct',
  });
  assert.equal(rev.reversalOfId, entry.id);
  const tb = computeTrialBalance(store, 'tn_1', 'cmp_1', '2026-12');
  assert.equal(tb.balanced, true);
  assert.equal(tb.accounts.find((x) => x.accountCode === '131')?.netMinor, '0');

  // Closed period blocks new entries
  store.closedPeriods.push({ tenantId: 'tn_1', companyId: 'cmp_1', periodCode: '2026-11', closedBy: 'u_cfo', closedAt: new Date().toISOString() });
  assert.throws(() =>
    postBalancedJournalEntry(store, {
      tenantId: 'tn_1',
      companyId: 'cmp_1',
      periodCode: '2026-11',
      sourceModule: 'finance',
      idempotencyKey: 'closed_post',
      actorId: 'u_acct',
      lines: [
        { accountCode: '111', debitMinor: 500, creditMinor: 0 },
        { accountCode: '511', debitMinor: 0, creditMinor: 500 },
      ],
    })
  );

  // Stock reservation & negative inventory guard
  reserveOrDeductStock(store, { tenantId: 'tn_1', companyId: 'cmp_1', warehouseId: 'wh_1', sku: 'SKU-A', qty: 10, mode: 'receive', refDocId: 'GRN-1' });
  const r1 = reserveOrDeductStock(store, { tenantId: 'tn_1', companyId: 'cmp_1', warehouseId: 'wh_1', sku: 'SKU-A', qty: 6, mode: 'reserve', refDocId: 'SO-1' });
  assert.equal(r1.qtyReserved, 6);
  assert.throws(() => reserveOrDeductStock(store, { tenantId: 'tn_1', companyId: 'cmp_1', warehouseId: 'wh_1', sku: 'SKU-A', qty: 5, mode: 'reserve', refDocId: 'SO-2' }));
  assert.throws(() => reserveOrDeductStock(store, { tenantId: 'tn_1', companyId: 'cmp_1', warehouseId: 'wh_1', sku: 'SKU-A', qty: 12, mode: 'deduct', refDocId: 'DO-1' }));

  // 3-way match
  const matched = validateThreeWayMatch({ poQty: 10, grnQty: 10, invoiceQty: 10, poUnitPriceMinor: 50_000, invoiceUnitPriceMinor: 50_000 });
  assert.equal(matched.status, 'MATCHED');
  const mismatch = validateThreeWayMatch({ poQty: 10, grnQty: 10, invoiceQty: 10, poUnitPriceMinor: 50_000, invoiceUnitPriceMinor: 52_000 });
  assert.equal(mismatch.status, 'HOLD_VARIANCE');
});

test('V2.13 Phase 10/11/12: NEXO One HMAC/replay/PII stripping, onboarding templates, and billing 6-state lifecycle', async () => {
  assert.equal(INDUSTRY_TEMPLATES.length, 7);
  assert.equal(ONBOARDING_JOURNEY_STAGES.length, 11);

  assert.equal(canTransitionSubscriptionState('trial', 'active'), true);
  assert.equal(canTransitionSubscriptionState('cancelled', 'grace_period'), false);
  const expiredPolicy = evaluateSubscriptionLifecyclePolicy('suspended');
  assert.equal(expiredPolicy.canWriteBusinessTransactions, false);
  assert.equal(expiredPolicy.canExportData, true);
  assert.equal(expiredPolicy.canRecoverBackups, true);

  const sanitized = sanitizePartnerMetadata({
    campaign: 'Q4',
    revenueVnd: 999999,
    profitMargin: 0.4,
    phoneNumber: '0901234567',
    planId: 'growth',
  });
  assert.equal(sanitized.campaign, 'Q4');
  assert.equal(sanitized.revenueVnd, undefined);
  assert.equal(sanitized.profitMargin, undefined);
  assert.equal(sanitized.phoneNumber, undefined);

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-one-'));
  const adapter = new LocalFileStorageAdapter(tmpDir, false);
  process.env.NEXO_ONE_SERVICE_SECRET = 'test_secret_key_for_nexo_one_v213';
  const app = express();
  app.use(express.json());
  registerNexoOneRoutes(app, { storageAdapter: adapter, getCatalog: () => PLAN_ENTITLEMENTS });
  const server = app.listen(0);
  const { port } = server.address();
  try {
    const payload = {
      eventType: 'lead.registered',
      partnerId: 'partner_hn_01',
      idempotencyKey: 'no_evt_100',
      referralCode: 'REF2026',
      metadata: { revenue: 1234567, campaign: 'partner-launch' },
    };
    const body = JSON.stringify(payload);
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = crypto.createHmac('sha256', process.env.NEXO_ONE_SERVICE_SECRET).update(`${ts}.${body}`).digest('hex');

    const bad = await fetch(`http://127.0.0.1:${port}/api/v2/nexo-one/webhooks/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Nexo-Timestamp': ts, 'X-Nexo-Signature': '0'.repeat(64) },
      body,
    });
    assert.equal(bad.status, 401);

    const ok = await fetch(`http://127.0.0.1:${port}/api/v2/nexo-one/webhooks/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Nexo-Timestamp': ts, 'X-Nexo-Signature': sig },
      body,
    });
    assert.equal(ok.status, 200);
    const okJson = await ok.json();
    assert.equal(okJson.event.metadata.revenue, undefined);
    assert.equal(okJson.event.metadata.campaign, 'partner-launch');

    const replay = await fetch(`http://127.0.0.1:${port}/api/v2/nexo-one/webhooks/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Nexo-Timestamp': ts, 'X-Nexo-Signature': sig },
      body,
    });
    assert.equal(replay.status, 409);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    delete process.env.NEXO_ONE_SERVICE_SECRET;
  }
});
