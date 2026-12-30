import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inspectInfrastructureReadiness } from '../server/platformAdmin/infrastructureStatus.js';
import {
  buildRoarCoffeeAop2027Scenarios,
  ROAR_COFFEE_CHANNELS,
} from '../server/onboarding/roarCoffeePilot.js';
import { buildCommandCenter360Snapshot } from '../server/erp/commandCenterService.js';
import {
  createEmptyErpTransactionStore,
  postBalancedJournalEntry,
} from '../server/erp/transactionalEngine.js';
import { buildVinaOfficeCollaborationStatus } from '../server/vinaoffice/collaborationContract.js';
import { validatePartnerSubscriptionPayload } from '../server/nexoOne/nexoOneService.js';
import { evaluateSubscriptionLifecyclePolicy } from '../server/billing/billingService.js';

test('MEGA 460: Wave A AST audit confirms webhook config and sensitive routes guarded', () => {
  const serverCode = fs.readFileSync('server.ts', 'utf8');
  assert.match(serverCode, /app\.get\('\/api\/webhooks\/config'[\s\S]{0,120}requireMemberSession/);
  assert.match(serverCode, /app\.post\('\/api\/webhooks\/meta'[\s\S]{0,600}requireMemberSession/);
  assert.match(serverCode, /app\.post\('\/api\/webhooks\/zalo-oa'[\s\S]{0,600}requireMemberSession/);
  assert.match(serverCode, /app\.post\('\/api\/bank\/vietqr-webhook'[\s\S]{0,600}requireMemberSession/);
});

test('MEGA 470: Infrastructure Setup Center V5 provides 12 ordered wizard steps and cost tiers', async () => {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  assert.equal(infra.secretNeverExposed, true);
  assert.equal(infra.commercialProductionAllowed, false);
  const steps = infra.services.map((s) => s.wizardStep);
  assert.deepEqual(steps, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18]);
  assert.ok(infra.services.every((s) => s.estimatedMonthlyCostTier.length > 0));
  assert.ok(infra.services.some((s) => s.requiredForCommercial) && infra.services.some((s) => !s.requiredForCommercial));
  // Unverified services must never fake lastVerifiedAt
  const unverified = infra.services.filter((s) => s.canonicalStatus !== 'CONNECTED_VERIFIED');
  assert.ok(unverified.every((s) => s.lastVerifiedAt === undefined));
});

test('MEGA 490: ROAR Coffee AOP 2027 planning scenarios (30B/40B/50B, COGS 40-55%, never actual)', () => {
  assert.ok(ROAR_COFFEE_CHANNELS.includes('DIRECT_WEB'));
  for (const target of [30_000_000_000, 40_000_000_000, 50_000_000_000]) {
    const s = buildRoarCoffeeAop2027Scenarios({ revenueTargetVnd: target, cogsPercent: 45 });
    assert.equal(s.isActualData, false);
    assert.equal(s.scenarioType, 'BUDGET_PLANNING_ONLY');
    assert.equal(s.revenueTargetVnd, target);
    assert.equal(s.cogsPercent, 45);
    assert.equal(s.grossMarginPercent, 55);
    assert.equal(s.monthlySchedule.length, 12);
    const sumMonthly = s.monthlySchedule.reduce((acc, m) => acc + m.revenueTargetVnd, 0);
    assert.equal(sumMonthly, target);
    const sumShare = s.channelMixTargets.reduce((acc, c) => acc + c.sharePercent, 0);
    assert.equal(sumShare, 100);
  }
  // COGS bounds clamp strictly to 40–55%
  assert.equal(buildRoarCoffeeAop2027Scenarios({ cogsPercent: 10 }).cogsPercent, 40);
  assert.equal(buildRoarCoffeeAop2027Scenarios({ cogsPercent: 90 }).cogsPercent, 55);
});

test('MEGA 500: Command Center 360 exposes all 9 cockpits with honest empty states', () => {
  const emptyStore = createEmptyErpTransactionStore();
  const emptySnap = buildCommandCenter360Snapshot({
    store: emptyStore,
    tenantId: 'tn_empty',
    activeCompaniesInScope: 1,
  });
  assert.equal(emptySnap.fabricatedMetricsIncluded, false);
  assert.equal(emptySnap.cockpits.length, 9);
  assert.ok(emptySnap.cockpits.every((c) => c.hasActualData === false && Boolean(c.emptyStateMessageVi)));
  assert.ok(emptySnap.cockpits.every((c) => Object.values(c.metrics).every((v) => v === null)));

  const liveStore = createEmptyErpTransactionStore();
  postBalancedJournalEntry(liveStore, {
    tenantId: 'tn_roar',
    companyId: 'cmp_roar',
    periodCode: '2026-12',
    sourceModule: 'sales',
    idempotencyKey: 'cc-sales-1',
    actorId: 'usr_1',
    lines: [
      { accountCode: '131', debitMinor: 10_000_000, creditMinor: 0 },
      { accountCode: '511', debitMinor: 0, creditMinor: 10_000_000 },
    ],
  });
  const liveSnap = buildCommandCenter360Snapshot({
    store: liveStore,
    tenantId: 'tn_roar',
    companyId: 'cmp_roar',
    periodCode: '2026-12',
    activeCompaniesInScope: 1,
  });
  const sales = liveSnap.cockpits.find((c) => c.id === 'sales_director');
  assert.equal(sales?.hasActualData, true);
  assert.equal(sales?.metrics.recognizedRevenue511Vnd, 10_000_000);
});

test('MEGA 510: VinaOffice unified contract exposes 7 ERP link domains and 9 workspace features', () => {
  const vo = buildVinaOfficeCollaborationStatus({
    realtimeConfig: {
      mode: 'graceful_polling_fallback',
      persistentWsSupported: false,
      endpointUrl: null,
      pollingIntervalMs: 15_000,
      note: 'Serverless polling fallback',
    },
    storageBackend: 'local_atomic_json',
    objectStorageConfigured: false,
  });
  assert.deepEqual(vo.erpLinkDomains, [
    'customer',
    'supplier',
    'employee',
    'project',
    'contract',
    'order',
    'invoice',
  ]);
  assert.equal(vo.unifiedWorkspaceFeatures.length, 9);
  assert.ok(vo.unifiedWorkspaceFeatures.includes('versionHistory'));
  assert.ok(vo.unifiedWorkspaceFeatures.includes('aiAssist'));
});

test('MEGA 520 & 530: NEXO One rejects tampered client pricing/commission and SaaS preserves data export', () => {
  const quote = validatePartnerSubscriptionPayload({
    planId: 'growth',
    billingCycle: 'monthly',
    price: 1,
    amountVnd: 1,
    commissionRate: 99,
    paymentStatus: 'paid',
    payoutsEnabled: true,
  });
  assert.equal(quote.ok, true);
  if (quote.ok) {
    assert.equal(quote.authoritativeAmountVnd, 1_990_000);
    assert.equal(quote.authoritativeCommissionRatePct, 15);
    assert.equal(quote.authoritativePaymentStatus, 'pending_verified_gateway');
    assert.equal(quote.payoutsEnabled, false);
    assert.ok(quote.ignoredClientFields.includes('price'));
    assert.ok(quote.ignoredClientFields.includes('commissionRate'));
    assert.ok(quote.ignoredClientFields.includes('paymentStatus'));
  }

  const badPlan = validatePartnerSubscriptionPayload({ planId: 'free_hack' });
  assert.equal(badPlan.ok, false);

  const cancelledPolicy = evaluateSubscriptionLifecyclePolicy('cancelled');
  assert.equal(cancelledPolicy.canWriteBusinessTransactions, false);
  assert.equal(cancelledPolicy.canExportData, true);
  assert.equal(cancelledPolicy.canRecoverBackups, true);
});
