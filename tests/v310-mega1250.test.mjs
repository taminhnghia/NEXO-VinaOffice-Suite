import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  evaluateV3AcceptanceGates,
  inspectInfrastructureReadiness,
  isStrictCommercialGatePass,
} from '../server/platformAdmin/infrastructureStatus.js';
import {
  MAX_SPREADSHEET_BYTES,
  neutralizeFormulaCell,
  sanitizeImportRows,
  validateSpreadsheetUpload,
} from '../server/utils/safeSpreadsheet.js';
import {
  escapeSafeCsvCell,
  validateClientSpreadsheetFile,
} from '../src/utils/safeSpreadsheet.js';
import { buildRoarCoffeeAop2027Scenarios } from '../server/onboarding/roarCoffeePilot.js';

test('MEGA 1250: Strict readiness gate NEVER treats PARTIAL, BLOCKED, or NOT_EXECUTED as PASS', async () => {
  assert.equal(isStrictCommercialGatePass({ pass: 12, partial: 0, blocked: 0, notExecuted: 0 }, true), true);
  assert.equal(isStrictCommercialGatePass({ pass: 11, partial: 1, blocked: 0, notExecuted: 0 }, true), false);
  assert.equal(isStrictCommercialGatePass({ pass: 11, partial: 0, blocked: 1, notExecuted: 0 }, true), false);
  assert.equal(isStrictCommercialGatePass({ pass: 11, partial: 0, blocked: 0, notExecuted: 1 }, true), false);
  assert.equal(isStrictCommercialGatePass({ pass: 12, partial: 0, blocked: 0, notExecuted: 0 }, false), false);

  const gates = await evaluateV3AcceptanceGates({ liveProbe: false });
  assert.equal(gates.releaseTarget, 'V3.3.0-rc (Build #2000)');
  assert.equal(gates.strictPartialBlocksPass, true);
  assert.equal(gates.commercialActivationAllowed, false);
  assert.equal(gates.releaseStatus, 'RELEASE_CANDIDATE_PILOT_ONLY');
});

test('MEGA 1220: Infrastructure Center V8 reports explicit readinessStage on all 15 services', async () => {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  const validStages = new Set(['CODE_READY', 'CONFIGURED', 'CONNECTED', 'VERIFIED']);
  for (const svc of infra.services) {
    assert.ok(validStages.has(svc.readinessStage), `Invalid readinessStage for ${svc.id}: ${svc.readinessStage}`);
  }
});

test('MEGA 1210: Safe spreadsheet guards reject spoofed, oversized, and malicious files & strip prototype-pollution keys', () => {
  // Invalid extension
  assert.equal(
    validateSpreadsheetUpload({ filename: 'malware.exe', buffer: Buffer.from('MZ') }).ok,
    false
  );
  // Spoofed HTML masquerading as .xlsx (invalid ZIP magic bytes)
  const spoofXlsx = validateSpreadsheetUpload({
    filename: 'import.xlsx',
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('<html><script>alert(1)</script></html>'),
  });
  assert.equal(spoofXlsx.ok, false);
  assert.equal(spoofXlsx.code, 'INVALID_MAGIC_BYTES');

  // Valid ZIP magic header for .xlsx passes binary gate
  assert.equal(
    validateSpreadsheetUpload({
      filename: 'valid.xlsx',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]),
    }).ok,
    true
  );

  // Oversize rejected
  assert.equal(
    validateSpreadsheetUpload({
      filename: 'huge.xlsx',
      buffer: Buffer.alloc(MAX_SPREADSHEET_BYTES + 1, 0x50),
    }).code,
    'FILE_TOO_LARGE'
  );

  // CSV with HTML/script rejected
  assert.equal(
    validateSpreadsheetUpload({
      filename: 'bad.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from('  <!DOCTYPE html><script>alert(1)</script>'),
    }).code,
    'INVALID_MAGIC_BYTES'
  );

  // Formula injection neutralized on server and client helpers
  assert.equal(neutralizeFormulaCell('=CMD|"/C calc"!A0'), `'=CMD|"/C calc"!A0`);
  assert.equal(neutralizeFormulaCell('+1+1'), "'+1+1");
  assert.equal(neutralizeFormulaCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(escapeSafeCsvCell('=1+1'), "'=1+1");
  assert.equal(escapeSafeCsvCell('ROAR, Coffee'), '"ROAR, Coffee"');

  // Client upload validation
  assert.equal(validateClientSpreadsheetFile({ name: 'test.pdf', size: 1024 }).ok, false);
  assert.equal(validateClientSpreadsheetFile({ name: 'big.xlsx', size: MAX_SPREADSHEET_BYTES + 5 }).ok, false);
  assert.equal(validateClientSpreadsheetFile({ name: 'ok.xlsx', size: 2048 }).ok, true);

  // Prototype-pollution keys stripped cleanly
  const maliciousRow = JSON.parse('{"sku":"CF01","__proto__":{"isAdmin":true},"constructor":{"bad":1},"prototype":{"x":1}}');
  const sanitized = sanitizeImportRows([maliciousRow]);
  assert.equal(sanitized.ok, true);
  assert.equal(sanitized.strippedKeysCount, 3);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.rows[0], '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.rows[0], 'constructor'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(sanitized.rows[0], 'prototype'), false);
  assert.equal(sanitized.rows[0].sku, 'CF01');
});

test('MEGA 1230: ROAR Coffee AOP 2027 marks product mix & commission rate explicitly as configurable proposals', () => {
  const base = buildRoarCoffeeAop2027Scenarios({ revenueTargetVnd: 40_000_000_000, cogsPercent: 48 });
  assert.equal(base.isActualData, false);
  assert.equal(base.configurableProposals.approvalStatus, 'CONFIGURABLE_PROPOSAL');
  assert.equal(base.configurableProposals.commissionRuleConfirmed, false);
  assert.equal(base.configurableProposals.productMixConfirmed, false);
  assert.ok(base.productFamilyTargets.every((f) => f.approvalStatus === 'CONFIGURABLE_PROPOSAL'));
  assert.ok(base.productFamilyTargets.every((f) => f.isConfirmedBusinessRule === false));

  // Valid custom shares summing to 100% override defaults
  const custom = buildRoarCoffeeAop2027Scenarios({
    revenueTargetVnd: 50_000_000_000,
    commissionRatePercent: 7.5,
    productFamilyShares: {
      roasted_coffee_bean: 20,
      salt_coffee: 5,
      instant_coffee: 25,
      three_in_one: 30,
      nutritional_products: 20,
    },
  });
  assert.equal(custom.configurableProposals.commissionRatePercent, 7.5);
  assert.equal(custom.productFamilyTargets.find((f) => f.familyId === 'roasted_coffee_bean')?.sharePercent, 20);
  assert.equal(custom.productFamilyTargets.find((f) => f.familyId === 'salt_coffee')?.annualTargetVnd, 2_500_000_000);

  // Invalid custom shares (not summing to 100%) safely fall back to defaults
  const invalid = buildRoarCoffeeAop2027Scenarios({
    revenueTargetVnd: 40_000_000_000,
    productFamilyShares: { roasted_coffee_bean: 90, salt_coffee: 90 },
  });
  assert.equal(invalid.productFamilyTargets.reduce((a, f) => a + f.sharePercent, 0), 100);
});

test('MEGA 1010–1070: V2 DataTable, FormLayout, preference sync route, and flat design compliance', () => {
  const tableSrc = fs.readFileSync('src/v2/V2DataTable.tsx', 'utf8');
  const formSrc = fs.readFileSync('src/v2/V2FormLayout.tsx', 'utf8');
  const prefsRouteSrc = fs.readFileSync('server/workspace/workspacePrefsRoutes.ts', 'utf8');
  const serverSrc = fs.readFileSync('server.ts', 'utf8');

  assert.ok(tableSrc.includes('escapeSafeCsvCell'), 'V2DataTable must use formula-safe CSV export');
  assert.ok(tableSrc.includes('tabular-nums'), 'V2DataTable must use tabular-nums');
  assert.ok(!tableSrc.includes('bg-gradient-'), 'V2DataTable must stay flat (no gradients)');
  assert.ok(!tableSrc.includes('border-l-4'), 'V2DataTable must avoid thick left borders');
  assert.ok(formSrc.includes('useUnsavedChangesGuard'), 'V2FormLayout must wire unsaved changes guard');
  assert.ok(prefsRouteSrc.includes('/api/v2/workspace/preferences'));
  assert.ok(prefsRouteSrc.includes('requireMemberSession'));
  assert.ok(serverSrc.includes('registerWorkspacePrefsRoutes'));
});
