import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {
  acquireDistributedLock,
  checkDistributedRateLimit,
  claimIdempotencyKey,
  claimWebhookReplayKey,
  releaseDistributedLock,
} from '../server/persistence/redisSessionRevocation.js';
import {
  evaluateV3AcceptanceGates,
  generateVietnameseSetupGuideMarkdown,
  inspectInfrastructureReadiness,
} from '../server/platformAdmin/infrastructureStatus.js';
import { buildEnterpriseIntegrationHub } from '../server/platformAdmin/integrationHub.js';
import { buildRoarCoffeeAop2027Scenarios } from '../server/onboarding/roarCoffeePilot.js';
import {
  buildPayosSandboxOrder,
  evaluatePartnerReferral,
  verifyPayosWebhookChecksum,
} from '../server/billing/payosPartnerService.js';
import { buildVinaOfficeCollaborationStatus } from '../server/vinaoffice/collaborationContract.js';
import { signObjectDownloadToken, verifyObjectDownloadToken } from '../server/adapters/objectStorageAdapter.js';

test('MEGA 660: @playwright/test is pinned in package.json and CI validates non-zero discovery', () => {
  const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
  assert.ok(pkg.devDependencies['@playwright/test'], 'Missing @playwright/test in devDependencies');
  assert.ok(pkg.scripts['test:e2e:list'], 'Missing test:e2e:list script');
  const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
  assert.ok(ci.includes('bunx playwright test --list'), 'CI must validate Playwright discovery');
  assert.ok(ci.includes('grep -q "Total: [1-9]"'), 'CI must fail when zero Playwright tests discovered');
  assert.equal(ci.includes('continue-on-error: true'), false, 'CI must not conceal failures');
});

test('MEGA 670: Audit tools achieve exact public route parity (47 public, waveAPending = 0)', () => {
  const ast = JSON.parse(fs.readFileSync('docs/ast-route-security-audit.json', 'utf8'));
  const inv = JSON.parse(fs.readFileSync('docs/api-security-inventory.json', 'utf8'));
  assert.equal(ast.summary.waveAPending, 0);
  assert.equal(ast.summary.publicRoutes, inv.summary.totalApiRoutes - inv.summary.nonPublicRoutes);
  assert.equal(ast.inventoryReconciliation.publicParityMatched, true);
});

test('MEGA 670: Negative security checks reject expired and cross-tenant signed download tokens', () => {
  const secret = 'test-signing-secret-v300-at-least-32-chars';
  const expiredPayload = { t: 'tn_a', k: 'tenants/tn_a/contract/file.pdf', e: Math.floor(Date.now() / 1000) - 10, s: '' };
  expiredPayload.s = crypto
    .createHmac('sha256', secret)
    .update(`${expiredPayload.t}|${expiredPayload.k}|${expiredPayload.e}`)
    .digest('hex');
  const expiredToken = Buffer.from(JSON.stringify(expiredPayload)).toString('base64url');
  const expCheck = verifyObjectDownloadToken({ token: expiredToken, expectedTenantId: 'tn_a', secret });
  assert.equal(expCheck.ok, false);
  if (!expCheck.ok) assert.equal(expCheck.code, 'TOKEN_EXPIRED');

  const valid = signObjectDownloadToken({ objectKey: 'tenants/tn_a/order/doc.pdf', tenantId: 'tn_a', ttlSeconds: 120, secret });
  const cross = verifyObjectDownloadToken({ token: valid.token, expectedTenantId: 'tn_b', secret });
  assert.equal(cross.ok, false);
  if (!cross.ok) assert.equal(cross.code, 'CROSS_TENANT_DENIED');
});

test('MEGA 690: Redis distributed primitives handle lock, release, rate-limit, replay & idempotency safely', async () => {
  const lock1 = await acquireDistributedLock('job_close_period', 5000);
  assert.equal(lock1.acquired, true);
  assert.ok(lock1.token);
  const lock2 = await acquireDistributedLock('job_close_period', 5000);
  assert.equal(lock2.acquired, false);
  assert.equal(await releaseDistributedLock('job_close_period', 'wrong_token'), false);
  assert.equal(await releaseDistributedLock('job_close_period', lock1.token), true);

  const rl1 = await checkDistributedRateLimit('rl_test_v300', 2, 60);
  const rl2 = await checkDistributedRateLimit('rl_test_v300', 2, 60);
  const rl3 = await checkDistributedRateLimit('rl_test_v300', 2, 60);
  assert.equal(rl1.allowed, true);
  assert.equal(rl2.allowed, true);
  assert.equal(rl3.allowed, false);

  const rpKey = `evt_${Date.now()}`;
  assert.equal((await claimWebhookReplayKey('payos', rpKey, 120)).claimed, true);
  assert.equal((await claimWebhookReplayKey('payos', rpKey, 120)).claimed, false);

  const idemKey = `idem_${Date.now()}`;
  assert.equal((await claimIdempotencyKey('billing', idemKey, 'hash_a', 120)).status, 'claimed');
  assert.equal((await claimIdempotencyKey('billing', idemKey, 'hash_a', 120)).status, 'duplicate');
  assert.equal((await claimIdempotencyKey('billing', idemKey, 'hash_b', 120)).status, 'conflict');
});

test('MEGA 700, 870 & 990: Infra V7, Integration Hub (15), Setup Guide & V3.0 Acceptance Gates', async () => {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  assert.equal(infra.commercialProductionAllowed, false);

  const hub = buildEnterpriseIntegrationHub();
  assert.equal(hub.totalIntegrations, 15);
  assert.equal(hub.liveVerifiedCount, 0);

  const guide = await generateVietnameseSetupGuideMarkdown();
  assert.ok(guide.includes('Không chứa bất kỳ giá trị bí mật nào'));
  assert.ok(guide.includes('PayOS'));

  const gates = await evaluateV3AcceptanceGates({ liveProbe: false });
  assert.equal(gates.gates.length, 12);
  assert.equal(gates.commercialActivationAllowed, false);
  assert.equal(gates.releaseStatus, 'RELEASE_CANDIDATE_PILOT_ONLY');
});

test('MEGA 790 & 820: ROAR Coffee AOP 2027 product families & VinaOffice 11 apps', () => {
  const base = buildRoarCoffeeAop2027Scenarios({ revenueTargetVnd: 40_000_000_000, cogsPercent: 48 });
  assert.equal(base.isActualData, false);
  const roasted = base.productFamilyTargets.find((f) => f.familyId === 'roasted_coffee_bean');
  const salt = base.productFamilyTargets.find((f) => f.familyId === 'salt_coffee');
  assert.equal(roasted?.annualTargetVnd, 6_000_000_000);
  assert.equal(salt?.sharePercent, 2);
  assert.equal(salt?.annualTargetVnd, 800_000_000);
  assert.equal(base.productFamilyTargets.reduce((a, f) => a + f.sharePercent, 0), 100);
  assert.ok(base.productFamilyTargets.every((f) => f.isPlanningAssumptionOnly === true));

  const vo = buildVinaOfficeCollaborationStatus({
    realtimeConfig: { mode: 'graceful_polling_fallback', persistentWsSupported: false, endpointUrl: null, pollingIntervalMs: 15_000, note: 'Fallback' },
    storageBackend: 'local_fs_dev',
    objectStorageConfigured: false,
  });
  assert.equal(vo.modules.length, 11);
  assert.equal(vo.capabilities.internalApprovalVsLegalDigitalSignature, 'distinct');
});

test('MEGA 920 & 930: PayOS sandbox checksum/server-authoritative pricing & Partner anti-fraud', () => {
  const order = buildPayosSandboxOrder({
    planId: 'enterprise',
    billingCycle: 'monthly',
    tenantId: 'tn_demo',
    price: 1000,
    amountVnd: 1,
    paymentStatus: 'paid',
  });
  assert.equal(order.ok, true);
  if (order.ok) {
    assert.equal(order.mode, 'sandbox');
    assert.equal(order.livePaymentActivated, false);
    assert.equal(order.cardDataStored, false);
    assert.equal(order.authoritativeAmountVnd, 4_490_000);
    assert.ok(order.ignoredClientFields.includes('price'));
    assert.ok(order.ignoredClientFields.includes('paymentStatus'));
  }

  const key = 'payos-unit-test-checksum-key-32chars';
  const payload = { amount: 4490000, orderCode: 123456, reference: 'REF01' };
  const canonical = 'amount=4490000&orderCode=123456&reference=REF01';
  const sig = crypto.createHmac('sha256', key).update(canonical).digest('hex');
  assert.equal(verifyPayosWebhookChecksum({ data: payload, signature: sig, checksumKey: key }).ok, true);
  assert.equal(verifyPayosWebhookChecksum({ data: { ...payload, amount: 1 }, signature: sig, checksumKey: key }).ok, false);

  const selfRef = evaluatePartnerReferral({
    partnerId: 'pt_1',
    partnerUserId: 'usr_1',
    customerUserId: 'usr_1',
    customerTenantId: 'tn_2',
  });
  assert.equal(selfRef.ok, false);
  assert.equal(selfRef.code, 'REFERRAL_FRAUD_BLOCKED');

  const okRef = evaluatePartnerReferral({
    partnerId: 'pt_1',
    partnerUserId: 'usr_partner',
    customerUserId: 'usr_customer',
    customerTenantId: 'tn_customer',
    requestedCommissionRate: 90,
  });
  assert.equal(okRef.ok, true);
  assert.equal(okRef.authoritativeCommissionRatePct, 15);
  assert.equal(okRef.payoutsEnabled, false);
});
