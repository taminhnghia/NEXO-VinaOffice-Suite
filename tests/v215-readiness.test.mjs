import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { isRetryablePgError, listMigrationFiles } from '../server/db/postgresAdapter.js';
import { buildManagementConsolidationReport } from '../server/erp/consolidationService.js';
import { inspectInfrastructureReadiness, redactSensitiveText } from '../server/platformAdmin/infrastructureStatus.js';

test('V2.15 Phase 01/02: CI uses Bun frozen lockfile, migration 003 paired up/down exists, and PG retry detector works', () => {
  const ciYml = fs.readFileSync(path.resolve('.github/workflows/ci.yml'), 'utf8');
  assert.ok(ciYml.includes('bun install --frozen-lockfile'));
  assert.ok(ciYml.includes("node-version: '22'") || ciYml.includes('node-version: 22'));
  assert.equal(ciYml.includes('cache: npm'), false);

  const migrations = listMigrationFiles();
  const mig003 = migrations.find((m) => m.version === '003_v215_composite_fk_consolidation');
  assert.ok(mig003, 'Expected migration 003_v215_composite_fk_consolidation');
  assert.ok(mig003.downFile && fs.existsSync(mig003.downFile), 'Expected rollback SQL for migration 003');

  assert.equal(isRetryablePgError({ code: '40001' }), true);
  assert.equal(isRetryablePgError({ code: '40P01' }), true);
  assert.equal(isRetryablePgError({ code: '23505' }), false);
  assert.equal(isRetryablePgError(new Error('network')), false);
});

test('V2.15 Phase 06: Group Consolidation computes exact-integer P&L, Balance Sheet, Cash Flow, Budget vs Actual, and IC eliminations', () => {
  const report = buildManagementConsolidationReport({
    tenantId: 'tn_group',
    periodCode: '2026-12',
    reportingCurrency: 'VND',
    companies: [
      {
        companyId: 'cmp_a',
        companyName: 'NEXO Holdings',
        currency: 'VND',
        revenueMinor: '1000000000',
        cogsMinor: '600000000',
        opexMinor: '150000000',
        assetsMinor: '2000000000',
        liabilitiesMinor: '800000000',
        equityMinor: '1200000000',
        operatingCashFlowMinor: '210000000',
        budgetOpexMinor: '180000000',
      },
      {
        companyId: 'cmp_b',
        companyName: 'NEXO Trading',
        currency: 'VND',
        revenueMinor: '500000000',
        cogsMinor: '300000000',
        opexMinor: '100000000',
        assetsMinor: '900000000',
        liabilitiesMinor: '400000000',
        equityMinor: '500000000',
        operatingCashFlowMinor: '90000000',
        budgetOpexMinor: '90000000',
      },
    ],
    eliminations: [
      { id: 'ic_1s', transactionId: 'TX-200', fromCompanyId: 'cmp_a', toCompanyId: 'cmp_b', type: 'ic_sale', amountMinor: '200000000' },
      { id: 'ic_1b', transactionId: 'TX-200', fromCompanyId: 'cmp_b', toCompanyId: 'cmp_a', type: 'ic_purchase', amountMinor: '200000000' },
      { id: 'ic_2s', transactionId: 'AR-50', fromCompanyId: 'cmp_a', toCompanyId: 'cmp_b', type: 'ic_receivable', amountMinor: '50000000' },
      { id: 'ic_2b', transactionId: 'AR-50', fromCompanyId: 'cmp_b', toCompanyId: 'cmp_a', type: 'ic_payable', amountMinor: '50000000' },
    ],
  });

  assert.equal(report.basis, 'MANAGEMENT_AGGREGATION');
  assert.equal(report.statutoryCompliant, false);
  assert.equal(report.pnl.grossRevenueMinor, '1500000000');
  assert.equal(report.pnl.eliminatedIntercompanyRevenueMinor, '200000000');
  assert.equal(report.pnl.consolidatedRevenueMinor, '1300000000');
  assert.equal(report.pnl.consolidatedCogsMinor, '700000000');
  assert.equal(report.pnl.grossProfitMinor, '600000000');
  assert.equal(report.pnl.netIncomeMinor, '350000000');
  assert.equal(report.balanceSheet.assetsMinor, '2850000000');
  assert.equal(report.balanceSheet.liabilitiesMinor, '1150000000');
  assert.equal(report.balanceSheet.equityMinor, '1700000000');
  assert.equal(report.balanceSheet.balanced, true);
  assert.equal(report.cashFlow.operatingCashFlowMinor, '300000000');
  assert.equal(report.budgetVsActual.budgetOpexMinor, '270000000');
  assert.equal(report.budgetVsActual.actualOpexMinor, '250000000');
  assert.equal(report.budgetVsActual.varianceMinor, '20000000');
  assert.equal(report.budgetVsActual.overBudget, false);
  assert.equal(report.drillDownCompanies.length, 2);

  assert.throws(() =>
    buildManagementConsolidationReport({
      tenantId: 'tn_group',
      periodCode: '2026-12',
      reportingCurrency: 'VND',
      companies: [
        {
          companyId: 'cmp_usd',
          companyName: 'NEXO Global',
          currency: 'USD',
          revenueMinor: '100',
          cogsMinor: '50',
          opexMinor: '10',
          assetsMinor: '200',
          liabilitiesMinor: '100',
          equityMinor: '100',
          operatingCashFlowMinor: '20',
          budgetOpexMinor: '15',
        },
      ],
      eliminations: [],
    })
  );
});

test('V2.15 Phase 09: redactSensitiveText strips credentials, Bearer tokens, and API keys', () => {
  const dirty =
    'Error postgres://admin:SuperPass123@db.example.com:5432/nexo Bearer eyJhbGciOi.abc.def sk-secret1234567890 AIzaSyTestKey1234567890';
  const clean = redactSensitiveText(dirty);
  assert.equal(clean.includes('SuperPass123'), false);
  assert.equal(clean.includes('eyJhbGciOi.abc.def'), false);
  assert.equal(clean.includes('sk-secret1234567890'), false);
  assert.equal(clean.includes('AIzaSyTestKey1234567890'), false);
  assert.ok(clean.includes('***'));
});

test('V2.15 Phase 11: Env vars alone never unlock COMMERCIAL_PRODUCTION without live verification', async () => {
  const saved = {
    DATABASE_URL: process.env.DATABASE_URL,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
    BACKUP_ENCRYPTION_KEY: process.env.BACKUP_ENCRYPTION_KEY,
    SESSION_SECRET: process.env.SESSION_SECRET,
    NEXO_ZERO_TRUST_ENFORCE_ALL: process.env.NEXO_ZERO_TRUST_ENFORCE_ALL,
    FIREBASE_PROJECT_ID: process.env.FIREBASE_PROJECT_ID,
    NEXO_RELEASE_CHANNEL: process.env.NEXO_RELEASE_CHANNEL,
  };

  try {
    // Missing DB -> blocked
    delete process.env.DATABASE_URL;
    const blocked = await inspectInfrastructureReadiness({ liveProbe: false });
    assert.equal(blocked.services.length, 15);
    assert.equal(blocked.operationalReadiness, 'blocked');
    assert.equal(blocked.commercialProductionAllowed, false);
    assert.ok(blocked.services.every((s) => Boolean(s.lastCheckedAt)));

    // Env vars present, NO live verification -> still NOT allowed for commercial production
    process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/nexo';
    process.env.UPSTASH_REDIS_REST_URL = 'https://redis.example.com';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'dummy-token-for-test';
    process.env.BACKUP_ENCRYPTION_KEY = 'a'.repeat(32);
    process.env.SESSION_SECRET = 'b'.repeat(64);
    process.env.NEXO_ZERO_TRUST_ENFORCE_ALL = 'true';
    process.env.FIREBASE_PROJECT_ID = 'demo-project';
    process.env.NEXO_RELEASE_CHANNEL = 'canary';

    const unverified = await inspectInfrastructureReadiness({ liveProbe: false });
    assert.equal(unverified.releaseChannel, 'canary');
    assert.equal(unverified.operationalReadiness, 'pilot_only');
    assert.equal(unverified.commercialProductionAllowed, false);
    assert.ok(unverified.blockers.length >= 2);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
