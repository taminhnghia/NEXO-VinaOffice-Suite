import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { validateReleaseMetadata } from '../scripts/validate-release-metadata.mjs';
import { buildManagementConsolidationReport } from '../server/erp/consolidationService.js';
import {
  createBackupManifest,
  encryptTenantBackup,
  previewBackupRestore,
} from '../server/persistence/backupService.js';
import { inspectInfrastructureReadiness } from '../server/platformAdmin/infrastructureStatus.js';

test('V2.17 Phase 01: CI exit-code-2 regression fixed — no unquoted inline node -e hash comment and metadata validator passes', () => {
  const ciYml = fs.readFileSync(path.resolve('.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciYml.includes('node scripts/validate-release-metadata.mjs'));
  assert.ok(ciYml.includes('node scripts/verify-redis-ci.mjs'));
  assert.ok(ciYml.includes('node scripts/verify-firestore-rules.mjs'));
  assert.equal(/node -e ".*build #/.test(ciYml), false, 'YAML unquoted # comment bug must never return');

  const meta = validateReleaseMetadata();
  assert.equal(meta.ok, true, `Metadata validation errors: ${meta.errors.join('; ')}`);
  assert.ok(meta.buildNumber >= 360);
});

test('V2.17 Phase 09: Consolidation rejects fallback cross-matching without transactionId, handles periods, NCI, and multiple matched invoices', () => {
  const report = buildManagementConsolidationReport({
    tenantId: 'tn_group_370',
    periodCode: '2026-12',
    reportingCurrency: 'VND',
    companies: [
      {
        tenantId: 'tn_group_370',
        companyId: 'cmp_parent',
        companyName: 'Parent Co',
        currency: 'VND',
        ownershipPercent: 100,
        revenueMinor: '600000000',
        cogsMinor: '300000000',
        opexMinor: '100000000',
        assetsMinor: '1500000000',
        liabilitiesMinor: '500000000',
        equityMinor: '1000000000',
        operatingCashFlowMinor: '200000000',
        budgetOpexMinor: '110000000',
      },
      {
        tenantId: 'tn_group_370',
        companyId: 'cmp_sub',
        companyName: 'Sub Co (80% owned)',
        currency: 'VND',
        ownershipPercent: 80,
        revenueMinor: '400000000',
        cogsMinor: '200000000',
        opexMinor: '100000000',
        assetsMinor: '900000000',
        liabilitiesMinor: '300000000',
        equityMinor: '600000000',
        operatingCashFlowMinor: '100000000',
        budgetOpexMinor: '90000000',
      },
    ],
    eliminations: [
      // Two separate matched invoices between same companies -> 100M + 40M = 140M
      { id: 'inv1_s', transactionId: 'TX-100', periodCode: '2026-12', fromCompanyId: 'cmp_parent', toCompanyId: 'cmp_sub', type: 'ic_sale', amountMinor: '100000000', unrealizedInventoryProfitMinor: '12000000' },
      { id: 'inv1_b', transactionId: 'TX-100', periodCode: '2026-12', fromCompanyId: 'cmp_sub', toCompanyId: 'cmp_parent', type: 'ic_purchase', amountMinor: '100000000' },
      { id: 'inv2_s', transactionId: 'TX-40', periodCode: '2026-12', fromCompanyId: 'cmp_parent', toCompanyId: 'cmp_sub', type: 'ic_sale', amountMinor: '40000000' },
      { id: 'inv2_b', transactionId: 'TX-40', periodCode: '2026-12', fromCompanyId: 'cmp_sub', toCompanyId: 'cmp_parent', type: 'ic_purchase', amountMinor: '40000000' },
      // Unrelated invoices MISSING transactionId -> MUST NOT match each other!
      { id: 'no_tx_s', fromCompanyId: 'cmp_parent', toCompanyId: 'cmp_sub', type: 'ic_sale', amountMinor: '25000000' },
      { id: 'no_tx_b', fromCompanyId: 'cmp_sub', toCompanyId: 'cmp_parent', type: 'ic_purchase', amountMinor: '25000000' },
      // Wrong accounting period -> MUST be isolated as PERIOD_MISMATCH
      { id: 'wrong_p_s', transactionId: 'TX-OLD', periodCode: '2026-11', fromCompanyId: 'cmp_parent', toCompanyId: 'cmp_sub', type: 'ic_sale', amountMinor: '30000000' },
      { id: 'wrong_p_b', transactionId: 'TX-OLD', periodCode: '2026-11', fromCompanyId: 'cmp_sub', toCompanyId: 'cmp_parent', type: 'ic_purchase', amountMinor: '30000000' },
    ],
  });

  assert.equal(report.pnl.eliminatedIntercompanyRevenueMinor, '140000000');
  assert.equal(report.intercompanyReconciliation.matchedPairs.length, 2);
  assert.equal(report.intercompanyReconciliation.unmatchedTransactions.length, 4);
  assert.equal(
    report.intercompanyReconciliation.unmatchedTransactions.filter((u) => u.reason === 'MISSING_TRANSACTION_ID').length,
    2
  );
  assert.equal(
    report.intercompanyReconciliation.unmatchedTransactions.filter((u) => u.reason === 'PERIOD_MISMATCH').length,
    2
  );
  assert.equal(report.intercompanyReconciliation.unrealizedInventoryProfitMinor, '12000000');
  // Sub Co net income = 400M - 200M - 100M = 100M -> 20% NCI = 20M
  assert.equal(report.nciSummary.totalNciNetIncomeMinor, '20000000');
  assert.equal(report.statutoryCompliant, false);
});

test('V2.17 Phase 12/13: Encrypted backup manifest, isolated restore preview, tamper rejection, and Infra V3 summary', async () => {
  const secret = 'nexo-v217-test-encryption-key-32ch';
  const payload = { journals: [{ id: 'j1' }, { id: 'j2' }], companies: [{ id: 'c1' }] };
  const env = encryptTenantBackup('tn_bkp', payload, secret, 30);
  const manifest = createBackupManifest(env);
  assert.equal(manifest.manifestVersion, '1.0');
  assert.equal(manifest.tenantId, 'tn_bkp');
  assert.ok(manifest.ciphertextBytes > 0);

  const preview = previewBackupRestore(env, secret);
  assert.equal(preview.ok, true);
  assert.equal(preview.dryRun, true);
  assert.equal(preview.checksumVerified, true);
  assert.equal(preview.collectionCounts.journals, 2);
  assert.equal(preview.collectionCounts.companies, 1);

  const tampered = { ...env, sha256: '0'.repeat(64) };
  assert.throws(() => previewBackupRestore(tampered, secret));

  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.diagnosticOnly, true);
  assert.equal(infra.summary.totalServices, 12);
  assert.equal(typeof infra.summary.requiredMissingCount, 'number');
});
