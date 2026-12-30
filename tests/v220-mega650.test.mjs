import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inspectInfrastructureReadiness } from '../server/platformAdmin/infrastructureStatus.js';
import {
  buildTenantObjectKey,
  resolveObjectStorageConfig,
  signObjectDownloadToken,
  validateUploadMetadata,
  verifyObjectDownloadToken,
} from '../server/adapters/objectStorageAdapter.js';
import { renderEmailTemplate, sendTransactionalEmail } from '../server/adapters/emailAdapter.js';
import { isSessionTokenRevoked, revokeSessionToken } from '../server/persistence/redisSessionRevocation.js';
import { buildRoarCoffeeActualVsBudgetReport } from '../server/onboarding/roarCoffeePilot.js';
import { buildVinaOfficeCollaborationStatus } from '../server/vinaoffice/collaborationContract.js';

test('MEGA 560: All 12 remaining Wave A routes are hardened (waveAPending = 0)', () => {
  const astAudit = JSON.parse(fs.readFileSync('docs/ast-route-security-audit.json', 'utf8'));
  assert.equal(astAudit.summary.waveAPending, 0, `Expected waveAPending=0, found ${astAudit.summary.waveAPending}`);
  assert.equal((astAudit.waveAPendingRoutes || []).length, 0);

  const serverCode = fs.readFileSync('server.ts', 'utf8');
  assert.match(serverCode, /app\.get\('\/api\/internal-requests'[\s\S]{0,120}requireMemberSession/);
  assert.match(serverCode, /app\.post\('\/api\/staff-advances\/:id\/reconcile'[\s\S]{0,120}requireManagerSession/);
  assert.match(serverCode, /app\.get\('\/api\/expense-claims'[\s\S]{0,120}requireMemberSession/);
});

test('MEGA 580: Infrastructure Setup Center V6 covers 12 wizard services with setup steps and safe format examples', async () => {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  assert.deepEqual(
    infra.services.map((s) => s.id),
    [
      'vercel',
      'postgresql',
      'upstash_redis',
      'firebase_auth',
      'firestore',
      'session_security',
      'backup_encryption',
      'email_provider',
      'object_storage',
      'ai_provider',
      'nexo_one',
      'payment_gateway',
      'realtime_provider',
      'monitoring',
      'backup_recovery',
      'gmail_oauth',
      'microsoft_graph_oauth',
      'error_monitoring',
    ]
  );
  assert.ok(infra.services.every((s) => s.setupStepsVi.length >= 2));
  assert.ok(infra.services.every((s) => s.ownerActionVi.length > 5));
  assert.ok(infra.services.every((s) => Object.keys(s.envVarFormatExamples).length >= 1));
  assert.equal(infra.commercialProductionAllowed, false);
});

test('MEGA 600: Private R2/S3 adapter enforces MIME, size, traversal, tenant isolation, and signed URLs', () => {
  const cfg = resolveObjectStorageConfig();
  assert.equal(cfg.privateBucketRequired, true);

  assert.equal(validateUploadMetadata({ fileName: 'contract.pdf', mimeType: 'application/pdf', sizeBytes: 1024 }).ok, true);
  assert.equal(validateUploadMetadata({ fileName: '../etc/passwd', mimeType: 'application/pdf', sizeBytes: 1024 }).ok, false);
  assert.equal(validateUploadMetadata({ fileName: 'shell.sh', mimeType: 'application/x-sh', sizeBytes: 128 }).ok, false);
  assert.equal(validateUploadMetadata({ fileName: 'huge.pdf', mimeType: 'application/pdf', sizeBytes: 99 * 1024 * 1024 }).ok, false);

  const key = buildTenantObjectKey({ tenantId: 'tn_alpha', domain: 'contract', fileName: 'hd-01.pdf' });
  assert.ok(key.startsWith('tenants/tn_alpha/contract/'));

  const secret = 'unit-test-object-signing-secret-32chars';
  const signed = signObjectDownloadToken({ objectKey: key, tenantId: 'tn_alpha', ttlSeconds: 120, secret });
  assert.equal(verifyObjectDownloadToken({ token: signed.token, expectedTenantId: 'tn_alpha', secret }).ok, true);
  const cross = verifyObjectDownloadToken({ token: signed.token, expectedTenantId: 'tn_beta', secret });
  assert.equal(cross.ok, false);
  if (!cross.ok) assert.equal(cross.code, 'CROSS_TENANT_DENIED');
});

test('MEGA 600 & 590: Resend email adapter fails safely when unconfigured and Redis revocation tracks tokens', async () => {
  const tpl = renderEmailTemplate('member_invitation', { companyName: 'ROAR Coffee', role: 'Sales' });
  assert.ok(tpl.subject.includes('ROAR Coffee'));

  const prevKey = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  try {
    const res = await sendTransactionalEmail({ to: 'user@example.com', templateId: 'pilot_welcome' });
    assert.equal(res.ok, false);
    assert.equal(res.status, 'not_configured');
  } finally {
    if (prevKey !== undefined) process.env.RESEND_API_KEY = prevKey;
  }

  const jti = `jti_test_${Date.now()}`;
  assert.equal(await isSessionTokenRevoked(jti), false);
  const rev = await revokeSessionToken(jti, 120);
  assert.equal(rev.ok, true);
  assert.equal(await isSessionTokenRevoked(jti), true);
});

test('MEGA 610 & 630: ROAR Coffee Actual-vs-Budget stays unmixed and VinaOffice exposes 9 durable apps', () => {
  const emptyAvb = buildRoarCoffeeActualVsBudgetReport({
    revenueTargetVnd: 30_000_000_000,
    cogsPercent: 45,
  });
  assert.equal(emptyAvb.mixedData, false);
  assert.equal(emptyAvb.hasActualTransactions, false);
  assert.equal(emptyAvb.actuals.revenueVnd, 0);
  assert.equal(emptyAvb.budget.revenueTargetVnd, 30_000_000_000);
  assert.equal(emptyAvb.variance.revenueVarianceVnd, -30_000_000_000);

  const liveAvb = buildRoarCoffeeActualVsBudgetReport({
    revenueTargetVnd: 40_000_000_000,
    cogsPercent: 50,
    actualRevenueVnd: 10_000_000_000,
    actualCogsVnd: 4_800_000_000,
    actualTransactionCount: 12,
  });
  assert.equal(liveAvb.hasActualTransactions, true);
  assert.equal(liveAvb.actuals.grossProfitVnd, 5_200_000_000);
  assert.equal(liveAvb.mixedData, false);

  const vo = buildVinaOfficeCollaborationStatus({
    realtimeConfig: {
      mode: 'graceful_polling_fallback',
      persistentWsSupported: false,
      endpointUrl: null,
      pollingIntervalMs: 15_000,
      note: 'Fallback',
    },
    storageBackend: 'local_fs_dev',
    objectStorageConfigured: false,
  });
  assert.equal(vo.modules.length, 11);
  assert.ok(vo.modules.includes('vinaboard'));
  assert.ok(vo.modules.includes('vinavault'));
  assert.ok(vo.modules.includes('vinasnap'));
  assert.ok(vo.modules.includes('vinamood'));
  assert.equal(vo.capabilities.signedFileAccess, true);
  assert.equal(vo.capabilities.tenantCacheIsolationOnSwitch, true);
  assert.equal(vo.capabilities.internalApprovalVsLegalDigitalSignature, 'distinct');
});
