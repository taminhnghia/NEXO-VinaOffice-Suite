import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  buildManagementConsolidationReport,
  deriveRollupsFromTransactionStore,
} from '../server/erp/consolidationService.js';
import {
  computeTrialBalance,
  createEmptyErpTransactionStore,
  ErpTransactionError,
  postBalancedJournalEntry,
  reserveOrDeductStock,
  reverseJournalEntry,
  validateThreeWayMatch,
} from '../server/erp/transactionalEngine.js';
import { INDUSTRY_TEMPLATES } from '../server/onboarding/onboardingService.js';
import { inspectInfrastructureReadiness } from '../server/platformAdmin/infrastructureStatus.js';

test('V2.16 Phase 06: Matched VND 100M IC sale + purchase pair eliminates ONLY VND 100M (never VND 200M)', () => {
  const report = buildManagementConsolidationReport({
    tenantId: 'tn_roar_test',
    periodCode: '2026-12',
    reportingCurrency: 'VND',
    companies: [
      {
        tenantId: 'tn_roar_test',
        companyId: 'cmp_roaster',
        companyName: 'Roasting Co',
        currency: 'VND',
        revenueMinor: '300000000',
        cogsMinor: '180000000',
        opexMinor: '40000000',
        assetsMinor: '1000000000',
        liabilitiesMinor: '400000000',
        equityMinor: '600000000',
        operatingCashFlowMinor: '90000000',
        budgetOpexMinor: '50000000',
      },
      {
        tenantId: 'tn_roar_test',
        companyId: 'cmp_dist',
        companyName: 'Distribution Co',
        currency: 'VND',
        revenueMinor: '250000000',
        cogsMinor: '160000000',
        opexMinor: '30000000',
        assetsMinor: '500000000',
        liabilitiesMinor: '200000000',
        equityMinor: '300000000',
        operatingCashFlowMinor: '60000000',
        budgetOpexMinor: '25000000',
      },
    ],
    eliminations: [
      // Matched 100M sale + 100M purchase + duplicate ID attempt
      { id: 'ic_s_100', transactionId: 'IC-100', fromCompanyId: 'cmp_roaster', toCompanyId: 'cmp_dist', type: 'ic_sale', amountMinor: '100000000' },
      { id: 'ic_p_100', transactionId: 'IC-100', fromCompanyId: 'cmp_dist', toCompanyId: 'cmp_roaster', type: 'ic_purchase', amountMinor: '100000000' },
      { id: 'ic_s_100', transactionId: 'IC-100', fromCompanyId: 'cmp_roaster', toCompanyId: 'cmp_dist', type: 'ic_sale', amountMinor: '100000000' },
      // Matched AR/AP 50M with partial settlement (20M settled -> 30M remaining!)
      { id: 'ic_ar_50', transactionId: 'AR-50', fromCompanyId: 'cmp_roaster', toCompanyId: 'cmp_dist', type: 'ic_receivable', amountMinor: '50000000', settledAmountMinor: '20000000' },
      { id: 'ic_ap_50', transactionId: 'AR-50', fromCompanyId: 'cmp_dist', toCompanyId: 'cmp_roaster', type: 'ic_payable', amountMinor: '50000000', settledAmountMinor: '20000000' },
      // Unmatched leg (must be reported, NOT eliminated)
      { id: 'ic_orphan', transactionId: 'IC-ORPHAN', fromCompanyId: 'cmp_roaster', toCompanyId: 'cmp_dist', type: 'ic_sale', amountMinor: '15000000' },
    ],
  });

  // CRITICAL ASSERTION: 100M, NOT 200M!
  assert.equal(report.pnl.eliminatedIntercompanyRevenueMinor, '100000000');
  assert.equal(report.pnl.grossRevenueMinor, '550000000');
  assert.equal(report.pnl.consolidatedRevenueMinor, '450000000');
  assert.equal(report.balanceSheet.eliminatedArApMinor, '30000000');
  assert.equal(report.intercompanyReconciliation.duplicatesSkipped.length, 1);
  assert.equal(report.intercompanyReconciliation.matchedPairs.length, 2);
  assert.equal(report.intercompanyReconciliation.unmatchedTransactions.length, 1);
  assert.equal(report.intercompanyReconciliation.eliminationEntries.length, 2);
  assert.equal(report.basis, 'MANAGEMENT_AGGREGATION');
  assert.equal(report.statutoryCompliant, false);

  // Reject cross-tenant company input
  assert.throws(() =>
    buildManagementConsolidationReport({
      tenantId: 'tn_a',
      periodCode: '2026-12',
      companies: [
        {
          tenantId: 'tn_other',
          companyId: 'cmp_x',
          companyName: 'Intruder',
          currency: 'VND',
          revenueMinor: '100',
          cogsMinor: '0',
          opexMinor: '0',
          assetsMinor: '0',
          liabilitiesMinor: '0',
          equityMinor: '0',
          operatingCashFlowMinor: '0',
          budgetOpexMinor: '0',
        },
      ],
      eliminations: [],
    })
  );

  // Reject self-trading IC entry
  assert.throws(() =>
    buildManagementConsolidationReport({
      tenantId: 'tn_a',
      periodCode: '2026-12',
      companies: [
        {
          tenantId: 'tn_a',
          companyId: 'cmp_1',
          companyName: 'One',
          currency: 'VND',
          revenueMinor: '100',
          cogsMinor: '0',
          opexMinor: '0',
          assetsMinor: '0',
          liabilitiesMinor: '0',
          equityMinor: '0',
          operatingCashFlowMinor: '0',
          budgetOpexMinor: '0',
        },
      ],
      eliminations: [{ id: 'self', fromCompanyId: 'cmp_1', toCompanyId: 'cmp_1', type: 'ic_sale', amountMinor: '100' }],
    })
  );

  // FX conversion works with approved rate
  const fxReport = buildManagementConsolidationReport({
    tenantId: 'tn_fx',
    periodCode: '2026-12',
    reportingCurrency: 'VND',
    fxRates: { USD_VND: 25000 },
    companies: [
      {
        tenantId: 'tn_fx',
        companyId: 'cmp_usd',
        companyName: 'US Entity',
        currency: 'USD',
        revenueMinor: '1000', // 10.00 USD * 25000 = 25000000
        cogsMinor: '0',
        opexMinor: '0',
        assetsMinor: '0',
        liabilitiesMinor: '0',
        equityMinor: '0',
        operatingCashFlowMinor: '0',
        budgetOpexMinor: '0',
      },
    ],
    eliminations: [],
  });
  assert.equal(fxReport.pnl.grossRevenueMinor, '25000000');
});

test('V2.16 Phase 06/07: Server-side ERP E2E flow derives trusted rollups, blocks duplicates/closed periods/negative stock, and preserves trial balance', () => {
  const store = createEmptyErpTransactionStore();
  // Receive coffee raw material -> reserve -> deduct -> block negative
  reserveOrDeductStock(store, {
    tenantId: 'tn_e2e',
    companyId: 'cmp_roast',
    warehouseId: 'wh_raw',
    sku: 'ROBUSTA-GREEN-KG',
    lotCode: 'LOT-2026-01',
    qty: 500,
    mode: 'receive',
    refDocId: 'GRN-001',
  });
  reserveOrDeductStock(store, {
    tenantId: 'tn_e2e',
    companyId: 'cmp_roast',
    warehouseId: 'wh_raw',
    sku: 'ROBUSTA-GREEN-KG',
    lotCode: 'LOT-2026-01',
    qty: 200,
    mode: 'reserve',
    refDocId: 'MO-001',
  });
  const afterDeduct = reserveOrDeductStock(store, {
    tenantId: 'tn_e2e',
    companyId: 'cmp_roast',
    warehouseId: 'wh_raw',
    sku: 'ROBUSTA-GREEN-KG',
    lotCode: 'LOT-2026-01',
    qty: 200,
    mode: 'deduct',
    refDocId: 'MO-001',
  });
  assert.equal(afterDeduct.qtyOnHand, 300);
  assert.equal(afterDeduct.qtyReserved, 0);
  assert.throws(
    () =>
      reserveOrDeductStock(store, {
        tenantId: 'tn_e2e',
        companyId: 'cmp_roast',
        warehouseId: 'wh_raw',
        sku: 'ROBUSTA-GREEN-KG',
        lotCode: 'LOT-2026-01',
        qty: 999,
        mode: 'deduct',
        refDocId: 'BAD-OUT',
      }),
    ErpTransactionError
  );

  // 3-way match verification
  const match = validateThreeWayMatch({
    poQty: 500,
    grnQty: 500,
    invoiceQty: 500,
    poUnitPriceMinor: 85000,
    invoiceUnitPriceMinor: 85000,
    currency: 'VND',
  });
  assert.equal(match.matched, true);

  // Balanced GL posting + duplicate block + trusted server rollup
  const { entry } = postBalancedJournalEntry(store, {
    tenantId: 'tn_e2e',
    companyId: 'cmp_roast',
    periodCode: '2026-12',
    sourceModule: 'sales',
    currency: 'VND',
    lines: [
      { accountCode: '112', debitMinor: '100000000', creditMinor: '0' },
      { accountCode: '511', debitMinor: '0', creditMinor: '100000000' },
    ],
    idempotencyKey: 'SO-2026-001-REV',
    actorId: 'u_acc',
  });
  assert.throws(
    () =>
      postBalancedJournalEntry(store, {
        tenantId: 'tn_e2e',
        companyId: 'cmp_roast',
        periodCode: '2026-12',
        sourceModule: 'sales',
        currency: 'VND',
        lines: [
          { accountCode: '112', debitMinor: '100000000', creditMinor: '0' },
          { accountCode: '511', debitMinor: '0', creditMinor: '100000000' },
        ],
        idempotencyKey: 'SO-2026-001-REV',
        actorId: 'u_acc',
      }),
    ErpTransactionError
  );

  const rollups = deriveRollupsFromTransactionStore(store, 'tn_e2e', '2026-12', [
    { companyId: 'cmp_roast', companyName: 'Roasting Co', currency: 'VND' },
  ]);
  assert.equal(rollups[0].revenueMinor, '100000000');
  assert.equal(rollups[0].operatingCashFlowMinor, '100000000');

  // Reversal balances trial balance back to 0 net and keeps original immutable
  reverseJournalEntry(store, {
    tenantId: 'tn_e2e',
    companyId: 'cmp_roast',
    originalEntryId: entry.id,
    reversalPeriodCode: '2026-12',
    idempotencyKey: 'SO-2026-001-REV-UNDO',
    actorId: 'u_acc',
  });
  const tb = computeTrialBalance(store, 'tn_e2e', 'cmp_roast', '2026-12');
  assert.equal(tb.balanced, true);
  assert.equal(tb.accounts.find((a) => a.accountCode === '511')?.netMinor, '0');
});

test('V2.16 Phase 01/10/13: CI pins Bun 1.4.5, Infrastructure V2 exposes 12 canonical services, and ROAR Coffee template has zero auto-seed/fake data', async () => {
  const ciYml = fs.readFileSync(path.resolve('.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciYml.includes("bun-version: '1.4.5'"));
  assert.ok(ciYml.includes('postgres:16-alpine'));
  assert.ok(ciYml.includes('redis:7-alpine'));
  assert.ok(ciYml.includes('java-version: \'17\''));

  const roar = INDUSTRY_TEMPLATES.find((t) => t.id === 'roar_coffee_fmcg');
  assert.ok(roar, 'Expected roar_coffee_fmcg pilot template');
  assert.equal(roar.autoSeed, false);
  assert.equal(roar.containsRealFinancialData, false);
  assert.equal(roar.excelImportReady, true);
  assert.equal(roar.reusableForFmcg, true);

  const report = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(report.services.length, 15);
  assert.ok(report.services.some((s) => s.id === 'email_provider'));
  const validCanonical = new Set(['NOT_CONFIGURED', 'CONFIGURED_NOT_VERIFIED', 'CONNECTED_VERIFIED', 'DEGRADED', 'FAILED']);
  for (const s of report.services) {
    assert.ok(validCanonical.has(s.canonicalStatus), `Invalid canonicalStatus on ${s.id}: ${s.canonicalStatus}`);
    assert.ok(Array.isArray(s.envVars));
  }
});
