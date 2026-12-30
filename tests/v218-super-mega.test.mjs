import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as XLSX from '../src/utils/nexoSpreadsheetEngine.ts';
import { evaluateAuthorizedScope } from '../server/middleware/authz.js';
import { createEmptyMultiCompanyStore } from '../server/tenants/tenantService.js';
import { inspectInfrastructureReadiness, redactSensitiveText } from '../server/platformAdmin/infrastructureStatus.js';
import {
  evaluateBackupRetention,
  reconcileFinancialLedger,
  reconcileInventoryLedger,
  verifyDisasterRecoveryDrill,
} from '../server/persistence/reconciliationService.js';
import { encryptTenantBackup } from '../server/persistence/backupService.js';
import {
  createEmptyErpTransactionStore,
  postBalancedJournalEntry,
  reserveOrDeductStock,
} from '../server/erp/transactionalEngine.js';
import {
  buildRoarCoffeeTemplateWorkbookBuffer,
  ROAR_COFFEE_CHANNELS,
  ROAR_COFFEE_IMPORT_SCHEMAS,
  runRoarCoffeeControlledScenario,
  validateRoarCoffeeImportRows,
} from '../server/onboarding/roarCoffeePilot.js';
import { buildVinaOfficeCollaborationStatus } from '../server/vinaoffice/collaborationContract.js';
import { sanitizePartnerMetadata, verifyNexoOneSignature } from '../server/nexoOne/nexoOneService.js';

test('MEGA 380: positive & negative RBAC, tenant, company, and branch authorization gates', () => {
  const store = createEmptyMultiCompanyStore();
  store.tenants.push({
    tenantId: 'tn_alpha',
    name: 'Alpha Group',
    planId: 'enterprise',
    status: 'active',
    ownerUserId: 'usr_owner',
    createdAt: new Date().toISOString(),
  });
  store.companies.push({
    companyId: 'cmp_a1',
    tenantId: 'tn_alpha',
    legalName: 'Alpha Co 1',
    taxCode: '0310000001',
    baseCurrency: 'VND',
    status: 'active',
    createdAt: new Date().toISOString(),
  });
  store.memberships.push({
    membershipId: 'mem_1',
    tenantId: 'tn_alpha',
    companyId: 'cmp_a1',
    userId: 'usr_sales',
    role: 'member',
    branchIds: ['br_hcm'],
    canViewFinancials: false,
    canViewCostPrice: false,
    canViewCustomerPii: true,
    canApproveFinance: false,
    status: 'active',
    createdAt: new Date().toISOString(),
  });

  // Positive: member can read own branch without financial permission
  const pos = evaluateAuthorizedScope({
    store,
    session: { sub: 'usr_sales', role: 'staff', isSuperAdmin: false },
    requestedTenantId: 'tn_alpha',
    requestedCompanyId: 'cmp_a1',
    requestedBranchId: 'br_hcm',
  });
  assert.equal(pos.ok, true);

  // Negative 1: cross-branch IDOR denied
  const negBranch = evaluateAuthorizedScope({
    store,
    session: { sub: 'usr_sales', role: 'staff', isSuperAdmin: false },
    requestedTenantId: 'tn_alpha',
    requestedCompanyId: 'cmp_a1',
    requestedBranchId: 'br_hanoi',
  });
  assert.equal(negBranch.ok, false);
  if (!negBranch.ok) assert.equal(negBranch.code, 'BRANCH_ACCESS_DENIED');

  // Negative 2: missing financial permission denied
  const negFin = evaluateAuthorizedScope({
    store,
    session: { sub: 'usr_sales', role: 'staff', isSuperAdmin: false },
    requestedTenantId: 'tn_alpha',
    requestedCompanyId: 'cmp_a1',
    requirement: { requiredPermission: 'view_financials' },
  });
  assert.equal(negFin.ok, false);
  if (!negFin.ok) assert.equal(negFin.code, 'PERMISSION_DENIED');

  // Negative 3: cross-tenant access denied
  const negTenant = evaluateAuthorizedScope({
    store,
    session: { sub: 'usr_sales', role: 'staff', isSuperAdmin: false },
    requestedTenantId: 'tn_other',
    requestedCompanyId: 'cmp_x',
  });
  assert.equal(negTenant.ok, false);
});

test('MEGA 390: Infrastructure Setup Center V4 redacts secrets and blocks unverified production', async () => {
  const redacted = redactSensitiveText('Error connecting postgresql://admin:SuperSecretPass@db.host/nexo with re_1234567890abcd');
  assert.equal(redacted.includes('SuperSecretPass'), false);
  assert.equal(redacted.includes('re_1234567890abcd'), false);

  const report = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(report.version, 'v10');
  assert.equal(report.secretNeverExposed, true);
  assert.equal(report.services.length, 18);
  assert.equal(report.summary.totalServices, 18);
  assert.ok(report.services.every((s) => typeof s.remediationVi === 'string' && s.remediationVi.length > 5));
  assert.equal(report.commercialProductionAllowed, false);
  assert.ok(report.vercelServerlessChecklist);
});

test('MEGA 400: Financial & inventory reconciliation, backup retention, and isolated DR drill', () => {
  const store = createEmptyErpTransactionStore();
  postBalancedJournalEntry(store, {
    tenantId: 'tn_1',
    companyId: 'cmp_1',
    periodCode: '2026-12',
    sourceModule: 'finance',
    idempotencyKey: 'idem-dr-1',
    actorId: 'usr_1',
    lines: [
      { accountCode: '112', debitMinor: 500_000, creditMinor: 0 },
      { accountCode: '511', debitMinor: 0, creditMinor: 500_000 },
    ],
  });
  const finRec = reconcileFinancialLedger(store, 'tn_1', 'cmp_1', '2026-12');
  assert.equal(finRec.ok, true);
  assert.equal(finRec.deltaMinor, '0');

  reserveOrDeductStock(store, {
    tenantId: 'tn_1',
    companyId: 'cmp_1',
    warehouseId: 'wh_1',
    sku: 'SKU-01',
    qty: 10,
    mode: 'receive',
    refDocId: 'GRN-1',
  });
  const invRec = reconcileInventoryLedger(
    store.stockBalances,
    [{ id: 'mv1', tenantId: 'tn_1', companyId: 'cmp_1', warehouseId: 'wh_1', sku: 'SKU-01', direction: 'in', qty: 10, refDocId: 'GRN-1', recordedAt: new Date().toISOString() }],
    'tn_1',
    'cmp_1'
  );
  assert.equal(invRec.ok, true);

  const ret = evaluateBackupRetention([
    { id: 'old', createdAt: '2020-01-01T00:00:00.000Z', retentionDays: 90 },
    { id: 'fresh', createdAt: new Date().toISOString(), retentionDays: 90 },
  ]);
  assert.equal(ret.expiredCount, 1);
  assert.equal(ret.activeCount, 1);

  const secret = crypto.randomBytes(24).toString('hex');
  const env = encryptTenantBackup('tn_1', { journals: store.journals, stockBalances: store.stockBalances }, secret, 90);
  const drill = verifyDisasterRecoveryDrill(env, secret);
  assert.equal(drill.ok, true);
  assert.equal(drill.productionTouched, false);
  assert.equal(drill.preview.collectionCounts.journals, 1);
});

test('MEGA 410: ROAR Coffee FMCG XLSX workbook, validation/duplicates, and full isolated E2E scenario', async () => {
  assert.equal(ROAR_COFFEE_IMPORT_SCHEMAS.length, 10);
  assert.deepEqual([...ROAR_COFFEE_CHANNELS], ['GT', 'MT', 'HORECA', 'B2B', 'ECOMMERCE', 'DIRECT_WEB']);

  const buf = buildRoarCoffeeTemplateWorkbookBuffer();
  assert.ok(buf.length > 500);
  const wb = await XLSX.readAsync(buf, { type: 'buffer' });
  assert.ok(wb.SheetNames.includes('README'));
  assert.ok(wb.SheetNames.includes('raw_materials'));
  assert.ok(wb.SheetNames.includes('roasting_bom'));
  assert.ok(wb.SheetNames.includes('qc_standards'));

  // Validate duplicate detection + invalid channel + missing required field
  const valRes = validateRoarCoffeeImportRows('distributors', [
    { partner_code: 'NPP01', legal_name: 'NPP A', channel: 'GT', credit_limit: 1000000 },
    { partner_code: 'NPP01', legal_name: 'NPP B', channel: 'INVALID_CH', credit_limit: -5 },
    { partner_code: '', legal_name: '', channel: 'MT' },
  ]);
  assert.equal(valRes.ok, false);
  assert.equal(valRes.duplicateCount, 1);
  assert.ok(valRes.errors.some((e) => e.code === 'DUPLICATE_KEY'));
  assert.ok(valRes.errors.some((e) => e.code === 'INVALID_CHANNEL'));
  assert.ok(valRes.errors.some((e) => e.code === 'INVALID_NUMBER'));
  assert.ok(valRes.errors.some((e) => e.code === 'MISSING_REQUIRED_FIELD'));

  // Controlled E2E scenario: PO -> GRN -> Roast -> Pack -> FG -> SO -> Delivery -> AR -> Payment -> P&L
  const e2e = runRoarCoffeeControlledScenario();
  assert.equal(e2e.ok, true);
  assert.equal(e2e.isolated, true);
  assert.equal(e2e.persistedToProduction, false);
  assert.equal(e2e.steps.rawStockAfterRoast, 0);
  assert.equal(e2e.steps.fgProducedPacks, 320);
  assert.equal(e2e.steps.fgRemainingPacks, 120);
  assert.equal(e2e.managementReporting.revenueVnd, 24_000_000);
  assert.equal(e2e.managementReporting.cogsVnd, 12_500_000);
  assert.equal(e2e.managementReporting.grossProfitVnd, 11_500_000);
  assert.equal(e2e.managementReporting.endingReceivable131Vnd, 0);
  assert.equal(e2e.reconciliation.ok, true);
  assert.equal(e2e.trialBalance.balanced, true);
});

test('MEGA 420 & 430: VinaOffice degraded mode contract and NEXO One HMAC/PII guards', () => {
  const vo = buildVinaOfficeCollaborationStatus({
    realtimeConfig: {
      mode: 'graceful_polling_fallback',
      persistentWsSupported: false,
      endpointUrl: null,
      pollingIntervalMs: 15_000,
      note: 'Serverless fallback',
    },
    storageBackend: 'local_atomic_json',
    objectStorageConfigured: false,
  });
  assert.equal(vo.degradedModeActive, true);
  assert.equal(vo.externalRealtimeRequiredForLivePresence, true);
  assert.equal(vo.requiredEnvVar, 'NEXO_REALTIME_WS_URL');

  const secret = 'test-nexo-one-secret-key-at-least-32-chars';
  const ts = String(Math.floor(Date.now() / 1000));
  const body = JSON.stringify({ eventType: 'referral.tracked', partnerId: 'p1' });
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${body}`).digest('hex');
  assert.equal(verifyNexoOneSignature({ rawBody: body, signature: sig, timestamp: ts, secret }).ok, true);
  assert.equal(verifyNexoOneSignature({ rawBody: body, signature: '0'.repeat(64), timestamp: ts, secret }).ok, false);

  const sanitized = sanitizePartnerMetadata({ plan: 'growth', revenueVnd: 999999, phone: '0901234567', taxCode: '031' });
  assert.equal(sanitized.plan, 'growth');
  assert.equal('revenueVnd' in sanitized, false);
  assert.equal('phone' in sanitized, false);
  assert.equal('taxCode' in sanitized, false);
});
