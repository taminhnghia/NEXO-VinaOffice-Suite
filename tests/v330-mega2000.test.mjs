import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  pickAllowedFields,
  redactSensitiveFields,
  SlidingWindowRateLimiter,
  recordSecurityAudit,
  getRecentSecurityAuditEvents,
} from '../server/security/zeroTrustHardening.ts';
import {
  runMigrationDryRunAudit,
  reconcileDatasetChecksums,
  assertNoSilentDemoFallbackInProduction,
  buildBackupManifest,
} from '../server/db/unifiedRepo.ts';
import * as XLSX from '../src/utils/nexoSpreadsheetEngine.ts';
import {
  encryptMailCredentials,
  decryptMailCredentials,
  canAccessMailAccount,
  seedSyntheticDemoMailbox,
  createEmptyVinaMailStore,
  serializePublicAccount,
  validateMailAttachment,
} from '../server/vinamail/vinaMailService.ts';
import {
  UNIFIED_WORKFLOW_DEFINITIONS,
  createEmptyWorkflowStore,
  appendWorkflowEvent,
  getEntityActivityTimeline,
} from '../server/workflows/unifiedWorkflows.ts';
import { inspectInfrastructureReadiness, evaluateV3AcceptanceGates } from '../server/platformAdmin/infrastructureStatus.ts';

test('MEGA 1610–1650: Zero-Trust hardening (mass assignment, field redaction, rate limit, hash-chained audit)', () => {
  const clean = pickAllowedFields(
    { name: 'ROAR', role: 'superadmin', __proto__: { hacked: true }, extra: 'drop' },
    ['name']
  );
  assert.equal(clean.name, 'ROAR');
  assert.equal('role' in clean, false);
  assert.equal('extra' in clean, false);

  const staffView = redactSensitiveFields(
    { id: '1', name: 'Cà phê', costPrice: 120000, salePrice: 250000, passwordHash: 'abc', cccd: '0123' },
    { session: { role: 'staff', isSuperAdmin: false } }
  );
  assert.equal(staffView.salePrice, 250000);
  assert.equal('costPrice' in staffView, false);
  assert.equal('passwordHash' in staffView, false);
  assert.equal('cccd' in staffView, false);

  const mgrView = redactSensitiveFields(
    { id: '1', costPrice: 120000, passwordHash: 'abc' },
    { session: { role: 'manager', isSuperAdmin: false } }
  );
  assert.equal(mgrView.costPrice, 120000);
  assert.equal('passwordHash' in mgrView, false);

  const limiter = new SlidingWindowRateLimiter();
  assert.equal(limiter.check('t1:u1', 2, 60_000, 1000).allowed, true);
  assert.equal(limiter.check('t1:u1', 2, 60_000, 1001).allowed, true);
  assert.equal(limiter.check('t1:u1', 2, 60_000, 1002).allowed, false);

  const e1 = recordSecurityAudit({ action: 'test_a', outcome: 'allow', actorId: 'u1', tenantId: 't_audit' });
  const e2 = recordSecurityAudit({ action: 'test_b', outcome: 'deny', actorId: 'u2', tenantId: 't_audit' });
  assert.notEqual(e1.hash, e2.hash);
  assert.ok(getRecentSecurityAuditEvents({ tenantId: 't_audit', limit: 5 }).length >= 2);
});

test('MEGA 1660–1700: Migration 004 dry-run, checksum reconciliation, backup manifest & fail-closed prod guard', () => {
  const dryRun = runMigrationDryRunAudit();
  assert.equal(dryRun.ok, true);
  assert.ok(dryRun.totalMigrations >= 4);
  assert.equal(dryRun.missingRollback.length, 0);
  assert.ok(dryRun.migrations.some((m) => m.version.includes('004_v330_enterprise_complete')));

  const recOk = reconcileDatasetChecksums(
    [{ id: '1', b: 2, a: 1 }],
    [{ a: 1, id: '1', b: 2 }]
  );
  assert.equal(recOk.matched, true);

  const recBad = reconcileDatasetChecksums(
    [{ id: '1', val: 100 }],
    [{ id: '1', val: 200 }]
  );
  assert.equal(recBad.matched, false);
  assert.deepEqual(recBad.mismatchedIds, ['1']);

  const manifest = buildBackupManifest({ orders: [{ id: 'o1', amount: 50000 }] });
  assert.equal(manifest.schemaVersion, '3.3.0-m004');
  assert.ok(manifest.aggregateSha256.length === 64);

  const prodBlocked = assertNoSilentDemoFallbackInProduction({ NODE_ENV: 'production' });
  assert.equal(prodBlocked.ok, false);
});

test('MEGA 1710–1740: Zero xlsx@0.18.5 dependency + safe OOXML round-trip (Vietnamese Unicode, formulas, dates, CSV injection guard)', async () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.equal('xlsx' in (pkg.dependencies || {}), false);

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([
    ['Tên sản phẩm', 'Số lượng', 'Đơn giá', 'Công thức'],
    ['Cà phê Arabica Đắk Lắk', 12, 185000, { f: 'B2*C2', v: 2220000 }],
  ]);
  XLSX.utils.book_append_sheet(wb, ws, 'Sản phẩm');
  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const parsed = await XLSX.readAsync(buf, { type: 'buffer' });
  assert.deepEqual(parsed.SheetNames, ['Sản phẩm']);
  const rows = XLSX.utils.sheet_to_json(parsed.Sheets['Sản phẩm']);
  assert.equal(rows[0]['Tên sản phẩm'], 'Cà phê Arabica Đắk Lắk');
  assert.equal(rows[0]['Số lượng'], 12);
  assert.equal(parsed.Sheets['Sản phẩm'].D2.f, 'B2*C2');

  const csvWs = XLSX.utils.aoa_to_sheet([['Note'], ['=HYPERLINK("http://evil")']]);
  const csv = XLSX.utils.sheet_to_csv(csvWs);
  assert.ok(csv.includes("'=HYPERLINK"));
});

test('MEGA 1800–1840: VinaMail credential encryption, personal mailbox isolation & synthetic demo seed', () => {
  const enc = encryptMailCredentials({ accessToken: 'tok_secret_demo_only' });
  assert.equal(enc.ciphertext.includes('tok_secret_demo_only'), false);
  const dec = decryptMailCredentials(enc.ciphertext);
  assert.equal(dec.accessToken, 'tok_secret_demo_only');

  const seeded = seedSyntheticDemoMailbox(createEmptyVinaMailStore(), 't_demo', 'owner_1');
  assert.equal(seeded.accounts.length, 3);
  assert.ok(seeded.accounts.every((a) => a.isSynthetic === true));
  const personal = seeded.accounts.find((a) => a.scope === 'personal');
  const shared = seeded.accounts.find((a) => a.scope === 'shared_department');

  assert.equal(canAccessMailAccount(personal, { sub: 'owner_1', role: 'staff' }, 't_demo'), true);
  assert.equal(canAccessMailAccount(personal, { sub: 'other_user', role: 'manager' }, 't_demo'), false);
  assert.equal(canAccessMailAccount(shared, { sub: 'other_user', role: 'staff' }, 't_demo'), true);
  assert.equal(canAccessMailAccount(shared, { sub: 'owner_1', role: 'manager' }, 'other_tenant'), false);

  const pub = serializePublicAccount({ ...personal, encryptedCredentials: enc.ciphertext });
  assert.equal('encryptedCredentials' in pub, false);

  assert.equal(validateMailAttachment({ filename: '../etc/passwd', mimeType: 'application/pdf', sizeBytes: 100 }).ok, false);
  assert.equal(validateMailAttachment({ filename: 'evil.exe', mimeType: 'application/x-msdownload', sizeBytes: 100 }).ok, false);
  assert.equal(validateMailAttachment({ filename: 'bao-gia.pdf', mimeType: 'application/pdf', sizeBytes: 1024 }).ok, true);
});

test('MEGA 1850–1890 & 1990: 6 unified workflows with deduplication, timeline & Infra V10 (18 services)', async () => {
  assert.equal(UNIFIED_WORKFLOW_DEFINITIONS.length, 6);
  const store0 = createEmptyWorkflowStore();
  const r1 = appendWorkflowEvent(store0, {
    tenantId: 't1',
    workflowType: 'email_to_crm_task',
    stage: 'email_received',
    idempotencyKey: 'mail-1001',
    entityType: 'email',
    entityId: 'msg_1',
    actorSub: 'u1',
    summaryVi: 'Nhận email yêu cầu báo giá',
    payload: {},
  });
  assert.equal(r1.ok, true);
  assert.equal(r1.duplicate, false);

  const r2 = appendWorkflowEvent(r1.store, {
    tenantId: 't1',
    workflowType: 'email_to_crm_task',
    stage: 'email_received',
    idempotencyKey: 'mail-1001',
    entityType: 'email',
    entityId: 'msg_1',
    actorSub: 'u1',
    summaryVi: 'Nhận trùng lặp',
    payload: {},
  });
  assert.equal(r2.ok, true);
  assert.equal(r2.duplicate, true);
  assert.equal(getEntityActivityTimeline(r2.store, { tenantId: 't1', entityType: 'email' }).length, 1);

  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  assert.equal(infra.commercialProductionAllowed, false);

  const gates = await evaluateV3AcceptanceGates({ liveProbe: false });
  assert.equal(gates.releaseTarget, 'V3.3.0-rc (Build #2000)');
  assert.equal(gates.releaseStatus, 'RELEASE_CANDIDATE_PILOT_ONLY');
});
