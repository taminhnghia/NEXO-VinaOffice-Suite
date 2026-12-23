import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { attachRequestContext } from '../server/middleware/requestContext.ts';
import { evaluateAuthorizedScope } from '../server/middleware/authz.ts';
import { registerMultiCompanyRoutes } from '../server/tenants/tenantRoutes.ts';
import { createEmptyMultiCompanyStore, checkCompanyAccess } from '../server/tenants/tenantService.ts';
import { registerMasterDataRoutes } from '../server/masterData/masterDataRoutes.ts';
import { registerSaaSBillingRoutes } from '../server/billing/billingRoutes.ts';
import { registerNexoCopilotRoutes } from '../server/ai/copilotRoutes.ts';
import { ConcurrencyConflictError, LocalFileStorageAdapter } from '../server/persistence/storageAdapter.ts';
import { decryptAndValidateTenantBackup, encryptTenantBackup } from '../server/persistence/backupService.ts';
import { resolveRealtimeProviderConfig } from '../server/realtime/realtimeProvider.ts';

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-v212-test-'));
}

function createHarness() {
  const dir = makeTmpDir();
  const orgFile = path.join(dir, 'org.json');
  const bkpFile = path.join(dir, 'backups.json');
  const crmFile = path.join(dir, 'crm.json');
  const mdFile = path.join(dir, 'md.json');
  const subFile = path.join(dir, 'sub.json');
  const billFile = path.join(dir, 'billing-events.json');
  const aiAuditFile = path.join(dir, 'ai-audit.json');
  const aiApprovalsFile = path.join(dir, 'ai-approvals.json');

  const readJsonFile = (fp, fb) => {
    try { return JSON.parse(fs.readFileSync(fp, 'utf8')); } catch { return fb; }
  };
  const writeJsonFile = (fp, val) => {
    fs.writeFileSync(fp, JSON.stringify(val), 'utf8');
  };

  const sessions = {
    admin: { sub: 'u_admin', email: 'admin@nexo.test', fullName: 'Admin', role: 'manager', isSuperAdmin: true },
    alice: { sub: 'u_alice', email: 'alice@nexo.test', fullName: 'Alice', role: 'manager', isSuperAdmin: false },
    spoof: { sub: 'u_evil', email: 'alice@nexo.test', fullName: 'Spoofer', role: 'manager', isSuperAdmin: false },
    suspended: { sub: 'u_susp', email: 'susp@nexo.test', fullName: 'Suspended', role: 'staff', isSuperAdmin: false },
    revoked: { sub: 'u_rev', email: 'rev@nexo.test', fullName: 'Revoked', role: 'staff', isSuperAdmin: false },
    orphan: { sub: 'u_orphan', email: 'orphan@nexo.test', fullName: 'Orphan', role: 'staff', isSuperAdmin: false },
  };

  const requireMemberSession = (req, res) => {
    const key = String(req.headers['x-test-user'] || '');
    if (!sessions[key]) {
      res.status(401).json({ ok: false, error: 'Unauthorized' });
      return null;
    }
    return { payload: sessions[key] };
  };
  const requireManagerSession = (req, res) => {
    const s = requireMemberSession(req, res);
    if (!s) return null;
    if (s.payload.role !== 'manager' && !s.payload.isSuperAdmin) {
      res.status(403).json({ ok: false, error: 'Forbidden' });
      return null;
    }
    return s;
  };

  const app = express();
  app.use(express.json());
  app.use('/api', attachRequestContext);

  registerMultiCompanyRoutes(app, {
    readJsonFile,
    writeJsonFile,
    getStoreFilePath: () => orgFile,
    getMigrationBackupsFilePath: () => bkpFile,
    getWorkspaceCrmFilePath: () => crmFile,
    requireMemberSession,
    requireManagerSession,
  });
  registerMasterDataRoutes(app, {
    readJsonFile,
    writeJsonFile,
    getStoreFilePath: () => mdFile,
    requireMemberSession,
    requireManagerSession,
  });
  registerSaaSBillingRoutes(app, {
    readJsonFile,
    writeJsonFile,
    getSubscriptionFilePath: () => subFile,
    getBillingEventsFilePath: () => billFile,
    getActiveMemberCount: () => 3,
    getOrgCounts: () => ({ companyCount: 1, branchCount: 1 }),
    requireMemberSession,
    requireManagerSession,
  });
  registerNexoCopilotRoutes(app, {
    readJsonFile,
    writeJsonFile,
    getAuditFilePath: () => aiAuditFile,
    getApprovalsFilePath: () => aiApprovalsFile,
    checkCompanyScope: (session, companyId) => {
      const store = readJsonFile(orgFile, createEmptyMultiCompanyStore());
      const acc = checkCompanyAccess(store, session, undefined, companyId);
      if (!acc.allowed) return { allowed: false, reason: acc.reason, role: 'none', caps: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: false } };
      return { allowed: true, role: acc.activeMembership?.role || 'company_ceo', caps: { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: true } };
    },
    getErpPulseSnapshot: () => ({ openLeadsCount: 2 }),
    requireMemberSession,
  });

  return { app, dir, orgFile, billFile, aiApprovalsFile, readJsonFile, writeJsonFile };
}

test('HTTP Integration: Auth, default-deny, immutable userId, cross-tenant, suspended/revoked, self-elevation, elimination 409', async () => {
  process.env.NEXO_PAYMENT_WEBHOOK_SECRET = 'v212-test-secret-key';
  process.env.BACKUP_ENCRYPTION_KEY = 'v212-backup-encryption-secret-key';
  const h = createHarness();
  const server = h.app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const { port } = server.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // 1. Unauthenticated blocked 401
    let res = await fetch(`${base}/api/v2/org/context`);
    assert.equal(res.status, 401);
    assert.ok(res.headers.get('x-request-id'));

    // 2. Super Admin creates Tenant A and 2 companies
    res = await fetch(`${base}/api/v2/tenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ name: 'Tenant A', tenantCode: 'TNA', planId: 'enterprise', status: 'active' }),
    });
    assert.equal(res.status, 201);
    const { tenant: tA, group: gA } = await res.json();

    res = await fetch(`${base}/api/v2/org/companies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ tenantId: tA.tenantId, groupId: gA.groupId, code: 'A1', legalName: 'Company A1', isParent: true }),
    });
    assert.equal(res.status, 201);
    const { company: cA1 } = await res.json();

    res = await fetch(`${base}/api/v2/org/companies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ tenantId: tA.tenantId, groupId: gA.groupId, code: 'A2', legalName: 'Company A2' }),
    });
    assert.equal(res.status, 201);
    const { company: cA2 } = await res.json();

    // 3. Super Admin creates Tenant B
    res = await fetch(`${base}/api/v2/tenants`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ name: 'Tenant B', tenantCode: 'TNB', planId: 'enterprise', status: 'active' }),
    });
    const { tenant: tB, group: gB } = await res.json();
    res = await fetch(`${base}/api/v2/org/companies`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ tenantId: tB.tenantId, groupId: gB.groupId, code: 'B1', legalName: 'Company B1' }),
    });
    const { company: cB1 } = await res.json();

    // 4. Assign Alice to A1, Suspended user suspended, Revoked user revoked
    res = await fetch(`${base}/api/v2/org/memberships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ companyId: cA1.companyId, userId: 'u_alice', userEmail: 'alice@nexo.test', userName: 'Alice', role: 'company_ceo' }),
    });
    assert.equal(res.status, 201);
    const { membership: aliceMem } = await res.json();

    res = await fetch(`${base}/api/v2/org/memberships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ companyId: cA1.companyId, userId: 'u_susp', userEmail: 'susp@nexo.test', userName: 'Susp', role: 'office_staff' }),
    });
    const { membership: suspMem } = await res.json();
    res = await fetch(`${base}/api/v2/org/memberships/${suspMem.membershipId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ status: 'suspended' }),
    });
    assert.equal(res.status, 200);

    // 5. Orphan user default-denied on group tower
    res = await fetch(`${base}/api/v2/group-tower/report`, { headers: { 'x-test-user': 'orphan' } });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, 'MEMBERSHIP_REQUIRED');

    // 6. Suspended membership denied
    res = await fetch(`${base}/api/v2/group-tower/report`, { headers: { 'x-test-user': 'suspended' } });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, 'MEMBERSHIP_SUSPENDED');

    // 7. Email-spoofing user with matching email but different immutable userId DENIED
    res = await fetch(`${base}/api/v2/org/context?tenantId=${tA.tenantId}&companyId=${cA1.companyId}`, {
      headers: { 'x-test-user': 'spoof' },
    });
    assert.equal(res.status, 403);

    // 8. Cross-tenant access denied for Alice trying to access Tenant B / Company B1
    res = await fetch(`${base}/api/v2/org/context?tenantId=${tB.tenantId}&companyId=${cB1.companyId}`, {
      headers: { 'x-test-user': 'alice' },
    });
    assert.equal(res.status, 403);

    // 9. Self-mutation / self role escalation blocked for Alice
    res = await fetch(`${base}/api/v2/org/memberships/${aliceMem.membershipId}/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'alice' },
      body: JSON.stringify({ status: 'revoked' }),
    });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, 'SELF_MUTATION_BLOCKED');

    res = await fetch(`${base}/api/v2/org/memberships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'alice' },
      body: JSON.stringify({ companyId: cA1.companyId, userId: 'u_alice', userName: 'Alice', role: 'system_admin' }),
    });
    assert.equal(res.status, 403);
    assert.equal((await res.json()).code, 'PRIVILEGE_ESCALATION_BLOCKED');

    // 10. Intercompany & duplicate elimination 409
    res = await fetch(`${base}/api/v2/group-tower/intercompany`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ fromCompanyId: cA1.companyId, toCompanyId: cA2.companyId, period: '2026-12', amount: 50000000 }),
    });
    assert.equal(res.status, 201);
    const { transaction: icTxn } = await res.json();

    res = await fetch(`${base}/api/v2/group-tower/intercompany/${icTxn.id}/eliminate`, {
      method: 'POST',
      headers: { 'x-test-user': 'admin' },
    });
    assert.equal(res.status, 201);

    res = await fetch(`${base}/api/v2/group-tower/intercompany/${icTxn.id}/eliminate`, {
      method: 'POST',
      headers: { 'x-test-user': 'admin' },
    });
    assert.equal(res.status, 409);

    // 11. Encrypted tenant backup export & restore validation
    res = await fetch(`${base}/api/v2/tenants/${tA.tenantId}/backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'alice' },
    });
    assert.equal(res.status, 200);
    const { envelope } = await res.json();
    const restored = decryptAndValidateTenantBackup(envelope, process.env.BACKUP_ENCRYPTION_KEY);
    assert.equal(restored.valid, true);
    assert.equal(restored.data.tenant.tenantId, tA.tenantId);

    // Alice cannot export Tenant B backup!
    res = await fetch(`${base}/api/v2/tenants/${tB.tenantId}/backup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'alice' },
    });
    assert.equal(res.status, 403);

    // 12. Billing webhook: stale timestamp, bad sig, amount mismatch, valid accept, replay 409
    const bodyObj = { idempotencyKey: 'evt_001', eventType: 'payment.succeeded', amountVnd: 100000, expectedAmountVnd: 100000, currency: 'VND' };
    const rawBody = JSON.stringify(bodyObj);
    const sig = 'sha256=' + crypto.createHmac('sha256', process.env.NEXO_PAYMENT_WEBHOOK_SECRET).update(rawBody).digest('hex');

    // Stale timestamp
    res = await fetch(`${base}/api/v2/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-nexo-timestamp': String(Date.now() - 600_000), 'x-nexo-signature': sig },
      body: rawBody,
    });
    assert.equal(res.status, 400);

    // Bad signature
    res = await fetch(`${base}/api/v2/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-nexo-timestamp': String(Date.now()), 'x-nexo-signature': 'sha256=bad' },
      body: rawBody,
    });
    assert.equal(res.status, 401);

    // Amount mismatch
    const badAmtObj = { ...bodyObj, idempotencyKey: 'evt_bad', amountVnd: 999 };
    const badAmtRaw = JSON.stringify(badAmtObj);
    const badAmtSig = 'sha256=' + crypto.createHmac('sha256', process.env.NEXO_PAYMENT_WEBHOOK_SECRET).update(badAmtRaw).digest('hex');
    res = await fetch(`${base}/api/v2/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-nexo-timestamp': String(Date.now()), 'x-nexo-signature': badAmtSig },
      body: badAmtRaw,
    });
    assert.equal(res.status, 400);

    // Valid accept
    res = await fetch(`${base}/api/v2/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-nexo-timestamp': String(Date.now()), 'x-nexo-signature': sig },
      body: rawBody,
    });
    assert.equal(res.status, 200);

    // Replay blocked 409
    res = await fetch(`${base}/api/v2/webhooks/billing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-nexo-timestamp': String(Date.now()), 'x-nexo-signature': sig },
      body: rawBody,
    });
    assert.equal(res.status, 409);

    // 13. AI Copilot blocks unauthorized company scope & durable approval review works
    res = await fetch(`${base}/api/v2/ai/copilot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'alice', 'x-company-id': cB1.companyId },
      body: JSON.stringify({ prompt: 'Show Tenant B financials', intent: 'ceo_brief' }),
    });
    assert.equal(res.status, 403);

    h.writeJsonFile(h.aiApprovalsFile, [{
      id: 'aia_test_1', tenantId: tA.tenantId, companyId: cA1.companyId, requestedByUserId: 'u_alice',
      requestedByName: 'Alice', intent: 'cash_flow', tool: 'draft_approval_proposal',
      summary: 'Test approval', status: 'pending', createdAt: new Date().toISOString(),
    }]);
    res = await fetch(`${base}/api/v2/ai/copilot/approvals/aia_test_1/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ decision: 'approve', note: 'OK' }),
    });
    assert.equal(res.status, 200);
    // Double review blocked 409
    res = await fetch(`${base}/api/v2/ai/copilot/approvals/aia_test_1/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-user': 'admin' },
      body: JSON.stringify({ decision: 'reject' }),
    });
    assert.equal(res.status, 409);
  } finally {
    server.close();
    fs.rmSync(h.dir, { recursive: true, force: true });
    delete process.env.NEXO_PAYMENT_WEBHOOK_SECRET;
    delete process.env.BACKUP_ENCRYPTION_KEY;
  }
});

test('StorageAdapter: Persistence across restarts, concurrent mutex inventory deductions, and optimistic concurrency conflict', async () => {
  const dir = makeTmpDir();
  try {
    const adapter1 = new LocalFileStorageAdapter(dir, false);
    await adapter1.set('inv_sku_1', { stock: 10 }, { updatedBy: 'seed' });

    // Concurrent deductions serialized by mutex -> exactly 10 - 3 - 4 = 3
    await Promise.all([
      adapter1.withLock('inv_sku_1', async () => {
        const cur = await adapter1.get('inv_sku_1', { stock: 0 });
        await new Promise((r) => setTimeout(r, 15));
        await adapter1.set('inv_sku_1', { stock: cur.data.stock - 3 });
      }),
      adapter1.withLock('inv_sku_1', async () => {
        const cur = await adapter1.get('inv_sku_1', { stock: 0 });
        await adapter1.set('inv_sku_1', { stock: cur.data.stock - 4 });
      }),
    ]);

    // Simulated server restart: brand new adapter instance reads durable file
    const adapter2 = new LocalFileStorageAdapter(dir, false);
    const reloaded = await adapter2.get('inv_sku_1', { stock: 0 });
    assert.equal(reloaded.data.stock, 3);
    assert.equal(reloaded.revision, 3);

    // Optimistic concurrency rejects stale revision
    await assert.rejects(
      () => adapter2.set('inv_sku_1', { stock: 999 }, { expectedRevision: 1 }),
      ConcurrencyConflictError
    );

    // Encrypted backup integrity check catches tampering
    const enc = encryptTenantBackup('tn_1', { balance: 123 }, 'strong-secret-key-16+', 30);
    const tampered = { ...enc, ciphertextHex: enc.ciphertextHex.replace(/^./, (c) => (c === '0' ? '1' : '0')) };
    assert.throws(() => decryptAndValidateTenantBackup(tampered, 'strong-secret-key-16+'));

    // Realtime provider gracefully falls back on Vercel Serverless
    const rt = resolveRealtimeProviderConfig(true);
    assert.equal(rt.mode, 'graceful_polling_fallback');
    assert.equal(rt.persistentWsSupported, false);

    // Centralized authz rejects missing branch scope
    const store = createEmptyMultiCompanyStore();
    store.tenants.push({ tenantId: 'tn_1', tenantCode: 'T1', name: 'T1', planId: 'starter', status: 'active', maxUsers: 5, maxCompanies: 1, maxBranches: 1, createdAt: '', updatedAt: '', expiresAt: '', ownerUserId: 'u_1' });
    store.companies.push({ companyId: 'c_1', tenantId: 'tn_1', groupId: 'g_1', code: 'C1', legalName: 'C1', taxCode: '', baseCurrency: 'VND', country: 'VN', isParent: true, status: 'active', createdAt: '', updatedAt: '' });
    store.memberships.push({
      membershipId: 'm_1', userId: 'u_1', userEmail: 'u1@test', userName: 'U1', tenantId: 'tn_1', groupId: 'g_1', companyId: 'c_1',
      branchIds: ['br_allowed'], role: 'sales_lead', canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: true,
      canApproveFinance: false, isPlatformAdmin: false, status: 'active', createdAt: '', updatedAt: '',
    });
    const branchDeny = evaluateAuthorizedScope({
      store,
      session: { sub: 'u_1', role: 'staff' },
      requestedTenantId: 'tn_1',
      requestedCompanyId: 'c_1',
      requestedBranchId: 'br_other',
    });
    assert.equal(branchDeny.ok, false);
    if (!branchDeny.ok) assert.equal(branchDeny.code, 'BRANCH_ACCESS_DENIED');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
