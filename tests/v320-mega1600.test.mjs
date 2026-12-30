import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveAuthorizedPrefsStorageKey } from '../server/workspace/workspacePrefsRoutes.js';
import { createEmptyMultiCompanyStore } from '../server/tenants/tenantService.js';
import {
  inspectZipUncompressedBounds,
  MAX_UNCOMPRESSED_ZIP_BYTES,
  MAX_ZIP_ENTRIES,
  validateSpreadsheetUpload,
} from '../server/utils/safeSpreadsheet.js';
import {
  evaluateV3AcceptanceGates,
  inspectInfrastructureReadiness,
} from '../server/platformAdmin/infrastructureStatus.js';

function makeLocalZipHeader(name, compressedSize, uncompressedSize) {
  const nameBuf = Buffer.from(name, 'utf8');
  const hdr = Buffer.alloc(30 + nameBuf.length + compressedSize);
  hdr.writeUInt32LE(0x04034b50, 0);
  hdr.writeUInt32LE(compressedSize, 18);
  hdr.writeUInt32LE(uncompressedSize, 22);
  hdr.writeUInt16LE(nameBuf.length, 26);
  hdr.writeUInt16LE(0, 28);
  nameBuf.copy(hdr, 30);
  return hdr;
}

test('MEGA 1410: Workspace preferences strictly validates tenant membership (rejects spoofed x-tenant-id)', () => {
  const store = createEmptyMultiCompanyStore();
  store.tenants.push(
    {
      tenantId: 'tn_alpha',
      tenantCode: 'ALPHA',
      name: 'Alpha Co',
      planId: 'enterprise',
      status: 'active',
      maxUsers: 50,
      maxCompanies: 5,
      maxBranches: 10,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      expiresAt: '2027-01-01T00:00:00Z',
      ownerUserId: 'usr_1',
    },
    {
      tenantId: 'tn_beta',
      tenantCode: 'BETA',
      name: 'Beta Co',
      planId: 'enterprise',
      status: 'active',
      maxUsers: 50,
      maxCompanies: 5,
      maxBranches: 10,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
      expiresAt: '2027-01-01T00:00:00Z',
      ownerUserId: 'usr_2',
    }
  );
  store.memberships.push({
    id: 'mem_1',
    tenantId: 'tn_alpha',
    groupId: 'grp_a',
    companyId: 'cmp_a',
    branchIds: [],
    userId: 'usr_1',
    email: 'u1@alpha.vn',
    role: 'company_ceo',
    status: 'active',
    canViewFinancials: true,
    canViewCostPrice: true,
    canViewCustomerPii: true,
    canApproveFinance: true,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  });

  const user = { sub: 'usr_1', role: 'manager', isSuperAdmin: false };

  // No header -> scoped safely to personal user key
  const personal = resolveAuthorizedPrefsStorageKey({ session: user, store });
  assert.equal(personal.ok, true);
  if (personal.ok) assert.ok(personal.key.includes('user_usr_1'));

  // Authorized tenant -> allowed
  const okTenant = resolveAuthorizedPrefsStorageKey({ session: user, rawTenantHeader: 'tn_alpha', store });
  assert.equal(okTenant.ok, true);
  if (okTenant.ok) assert.equal(okTenant.tenantId, 'tn_alpha');

  // Unauthorized cross-tenant header -> strictly blocked (403)
  const denied = resolveAuthorizedPrefsStorageKey({ session: user, rawTenantHeader: 'tn_beta', store });
  assert.equal(denied.ok, false);
  if (!denied.ok) assert.equal(denied.status, 403);
});

test('MEGA 1480: Pre-parse ZIP inspection blocks zip-bombs, excessive compression ratio, entry floods, and path traversal', () => {
  // Zip bomb (> 25 MB uncompressed)
  const bomb = makeLocalZipHeader('xl/worksheets/sheet1.xml', 100, MAX_UNCOMPRESSED_ZIP_BYTES + 1024);
  const bombRes = validateSpreadsheetUpload({ filename: 'bomb.xlsx', buffer: bomb });
  assert.equal(bombRes.ok, false);
  assert.equal(bombRes.code, 'ZIP_BOMB_LIMIT_EXCEEDED');

  // Suspicious compression ratio (> 50:1 on > 1 MB entry)
  const ratio = makeLocalZipHeader('xl/sharedStrings.xml', 10_000, 2 * 1024 * 1024);
  const ratioRes = inspectZipUncompressedBounds(ratio);
  assert.equal(ratioRes.ok, false);
  assert.equal(ratioRes.code, 'SUSPICIOUS_COMPRESSION_RATIO');

  // Archive path traversal
  const trav = makeLocalZipHeader('../../etc/passwd', 10, 10);
  const travRes = inspectZipUncompressedBounds(trav);
  assert.equal(travRes.ok, false);
  assert.equal(travRes.code, 'UNSAFE_ARCHIVE_ENTRY');

  // Excessive entry count (> 250)
  const parts = [];
  for (let i = 0; i <= MAX_ZIP_ENTRIES; i++) {
    parts.push(makeLocalZipHeader(`e${i}.xml`, 1, 1));
  }
  const floodRes = inspectZipUncompressedBounds(Buffer.concat(parts));
  assert.equal(floodRes.ok, false);
  assert.equal(floodRes.code, 'TOO_MANY_ARCHIVE_ENTRIES');

  // Clean small XLSX entry passes
  const clean = makeLocalZipHeader('xl/workbook.xml', 16, 48);
  assert.equal(inspectZipUncompressedBounds(clean).ok, true);
});

test('MEGA 1290, 1310 & 1320: App.tsx forwards recordId, V2OperationalHub adopts real DataTable/FormLayout, and prefs route has OCC 409', () => {
  const appSrc = fs.readFileSync('src/App.tsx', 'utf8');
  const shellSrc = fs.readFileSync('src/v2/V2WorkspaceShell.tsx', 'utf8');
  const hubSrc = fs.readFileSync('src/v2/V2OperationalHub.tsx', 'utf8');
  const bannerSrc = fs.readFileSync('src/v2/V2RecordBanner.tsx', 'utf8');
  const prefsSrc = fs.readFileSync('server/workspace/workspacePrefsRoutes.ts', 'utf8');

  assert.ok(appSrc.includes('renderV2ModuleWorkspace = (mod: V2SubModule, recordId: string | null = null)'));
  assert.ok(appSrc.includes('renderV2ModuleWorkspace(mod, recordId)'));
  assert.ok(shellSrc.includes('<V2RecordBanner'));
  assert.ok(shellSrc.includes('<V2OperationalHub'));
  assert.ok(hubSrc.includes('V2DataTable'));
  assert.ok(hubSrc.includes('V2FormLayout'));
  assert.ok(bannerSrc.includes('Không tìm thấy'));
  assert.ok(prefsSrc.includes('PREFS_CONFLICT'));
  assert.ok(prefsSrc.includes('evaluateAuthorizedScope'));
});

test('MEGA 1540 & 1600: Infra V9, strict gate V3.2.0 RC, and exact env var parity with Owner Configuration Guide', async () => {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  assert.equal(infra.version, 'v10');
  assert.equal(infra.services.length, 18);
  assert.equal(infra.commercialProductionAllowed, false);

  const gates = await evaluateV3AcceptanceGates({ liveProbe: false });
  assert.equal(gates.releaseTarget, 'V3.3.0-rc (Build #2000)');
  assert.equal(gates.strictPartialBlocksPass, true);
  assert.equal(gates.commercialActivationAllowed, false);

  const guide = fs.readFileSync('docs/V3.2.0-OWNER-CONFIGURATION-GUIDE-VI.md', 'utf8');
  for (const exactVar of [
    'RESEND_API_KEY',
    'RESEND_FROM_EMAIL',
    'R2_BUCKET',
    'R2_ENDPOINT',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'OBJECT_STORAGE_SIGNING_SECRET',
    'DATABASE_URL',
    'UPSTASH_REDIS_REST_URL',
    'UPSTASH_REDIS_REST_TOKEN',
    'SESSION_SECRET',
    'BACKUP_ENCRYPTION_KEY',
  ]) {
    assert.ok(guide.includes(exactVar), `Owner guide missing exact source env var: ${exactVar}`);
  }
});
