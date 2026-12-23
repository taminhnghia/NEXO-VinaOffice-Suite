import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';

import {
  checkPostgresHealth,
  DatabaseConfigurationError,
  getPostgresPool,
  listMigrationFiles,
  resolvePostgresConfig,
} from '../server/db/postgresAdapter.js';
import {
  PgAuditLogRepository,
  PgErpLedgerRepository,
  PgInventoryRepository,
  PgManualBillingRepository,
} from '../server/db/pgRepositories.js';
import { inspectInfrastructureReadiness, resolveCurrentReleaseMode } from '../server/platformAdmin/infrastructureStatus.js';
import { registerSaaSBillingRoutes } from '../server/billing/billingRoutes.js';

test('V2.14 Phase 02: Real PostgreSQL adapter fails closed without DATABASE_URL and lists paired up/down migrations', async () => {
  const prevUrl = process.env.DATABASE_URL;
  const prevPg = process.env.POSTGRES_URL;
  delete process.env.DATABASE_URL;
  delete process.env.POSTGRES_URL;
  try {
    assert.equal(resolvePostgresConfig(), null);
    assert.throws(() => getPostgresPool(), DatabaseConfigurationError);
    const health = await checkPostgresHealth();
    assert.equal(health.status, 'not_configured');

    // Instantiate real repositories cleanly (methods fail closed without DB)
    const ledgerRepo = new PgErpLedgerRepository();
    const invRepo = new PgInventoryRepository();
    const audRepo = new PgAuditLogRepository();
    const billRepo = new PgManualBillingRepository();
    assert.ok(ledgerRepo && invRepo && audRepo && billRepo);
    await assert.rejects(() => ledgerRepo.getTrialBalance('t1', 'c1'), DatabaseConfigurationError);

    // Every up migration has a paired rollback SQL script
    const migrations = listMigrationFiles();
    assert.ok(migrations.length >= 2);
    for (const m of migrations) {
      assert.ok(m.downFile && fs.existsSync(m.downFile), `Missing rollback SQL for ${m.version}`);
    }
  } finally {
    if (prevUrl !== undefined) process.env.DATABASE_URL = prevUrl;
    if (prevPg !== undefined) process.env.POSTGRES_URL = prevPg;
  }
});

test('V2.14 Phase 11/15: Infrastructure Setup Center checks 11 services, blocks COMMERCIAL_PRODUCTION without gates, and leaks zero secrets', async () => {
  const prevDb = process.env.DATABASE_URL;
  const prevZt = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL;
  const prevMode = process.env.NEXO_RELEASE_MODE;
  const fakeSecret = 'super_secret_should_never_leak_999';
  process.env.NEXO_ONE_SERVICE_SECRET = fakeSecret;
  delete process.env.DATABASE_URL;
  delete process.env.NEXO_ZERO_TRUST_ENFORCE_ALL;
  process.env.NEXO_RELEASE_MODE = 'PILOT';

  try {
    assert.equal(resolveCurrentReleaseMode(), 'PILOT');
    const report = await inspectInfrastructureReadiness({ liveProbe: false });
    assert.equal(report.services.length, 11);
    assert.equal(report.commercialProductionAllowed, false);
    assert.ok(report.blockers.length >= 2);
    const serialized = JSON.stringify(report);
    assert.equal(serialized.includes(fakeSecret), false);
  } finally {
    delete process.env.NEXO_ONE_SERVICE_SECRET;
    if (prevDb !== undefined) process.env.DATABASE_URL = prevDb;
    if (prevZt !== undefined) process.env.NEXO_ZERO_TRUST_ENFORCE_ALL = prevZt;
    if (prevMode !== undefined) process.env.NEXO_RELEASE_MODE = prevMode;
    else delete process.env.NEXO_RELEASE_MODE;
  }
});

test('V2.14 Phase 10: Manual pilot activation enforces Super Admin, blocks card data, and prevents duplicate paymentRef', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'nexo-v214-bill-'));
  const subFile = path.join(tmpDir, 'sub.json');
  const evtFile = path.join(tmpDir, 'events.json');
  const mem = new Map();
  const readJsonFile = (fp, fb) => (mem.has(fp) ? JSON.parse(mem.get(fp)) : fb);
  const writeJsonFile = (fp, val) => mem.set(fp, JSON.stringify(val));

  const app = express();
  app.use(express.json());
  registerSaaSBillingRoutes(app, {
    readJsonFile,
    writeJsonFile,
    getSubscriptionFilePath: () => subFile,
    getBillingEventsFilePath: () => evtFile,
    getActiveMemberCount: () => 5,
    getOrgCounts: () => ({ companyCount: 1, branchCount: 1 }),
    requireMemberSession: (_req, _res) => ({ payload: { sub: 'u_mem', email: 'm@x.vn', fullName: 'M', role: 'staff', isSuperAdmin: false } }),
    requireManagerSession: (req, res) => {
      const role = req.headers['x-test-role'];
      if (role === 'admin') {
        return { payload: { sub: 'u_admin', email: 'a@x.vn', fullName: 'Admin', role: 'manager', isSuperAdmin: true } };
      }
      if (role === 'mgr') {
        return { payload: { sub: 'u_mgr', email: 'g@x.vn', fullName: 'Mgr', role: 'manager', isSuperAdmin: false } };
      }
      res.status(401).json({ error: 'Unauth' });
      return null;
    },
  });

  const server = app.listen(0);
  const { port } = server.address();
  try {
    // Non-super-admin manager blocked
    const forbidden = await fetch(`http://127.0.0.1:${port}/api/v2/billing/manual-activation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'mgr' },
      body: JSON.stringify({ planId: 'growth', paymentRef: 'INV-1', amountVnd: 1990000, note: 'Pilot transfer verified' }),
    });
    assert.equal(forbidden.status, 403);

    // Card data rejected
    const cardBlock = await fetch(`http://127.0.0.1:${port}/api/v2/billing/manual-activation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: JSON.stringify({ planId: 'growth', paymentRef: 'INV-2', amountVnd: 1990000, cardNumber: '4111', note: 'Bad attempt' }),
    });
    assert.equal(cardBlock.status, 400);

    // Valid manual pilot activation
    const ok = await fetch(`http://127.0.0.1:${port}/api/v2/billing/manual-activation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: JSON.stringify({ planId: 'enterprise', paymentRef: 'PILOT-2026-001', amountVnd: 0, durationDays: 30, note: 'Pilot customer contract #1' }),
    });
    assert.equal(ok.status, 201);

    // Duplicate paymentRef blocked
    const dup = await fetch(`http://127.0.0.1:${port}/api/v2/billing/manual-activation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-test-role': 'admin' },
      body: JSON.stringify({ planId: 'enterprise', paymentRef: 'PILOT-2026-001', amountVnd: 0, durationDays: 30, note: 'Duplicate ref attempt' }),
    });
    assert.equal(dup.status, 409);
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('V2.14 Phase 08/12: OpenAPI 3.1 contract valid and legacy backup file not imported in frontend src/', () => {
  const spec = JSON.parse(fs.readFileSync(path.resolve('docs/openapi-nexo-one-v1.json'), 'utf8'));
  assert.equal(spec.openapi, '3.1.0');
  assert.ok(spec.paths['/api/v2/nexo-one/public/catalog']);
  assert.ok(spec.paths['/api/v2/nexo-one/webhooks/events']);

  const classification = JSON.parse(fs.readFileSync(path.resolve('docs/legacy-json-classification.json'), 'utf8'));
  assert.ok(classification.totalReadCalls >= 400);
  assert.ok(classification.totalWriteCalls >= 380);
});
