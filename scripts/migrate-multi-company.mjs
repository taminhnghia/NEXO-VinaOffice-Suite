#!/usr/bin/env node
/**
 * NEXO BUSINESS OS V2.11.0 — Multi-Company Migration CLI
 * Supports: --mode dry-run | apply | rollback
 * Preserves legacy ownerId fields and creates a full JSON backup before any write.
 */
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const args = process.argv.slice(2);
const getArg = (name, fallback = '') => {
  const idx = args.indexOf(`--${name}`);
  return idx >= 0 && args[idx + 1] ? args[idx + 1] : fallback;
};

const mode = getArg('mode', 'dry-run');
const file = path.resolve(getArg('file', 'uploads/workspace-crm.json'));
const backupDir = path.resolve(getArg('backup-dir', 'uploads/migration-backups'));
const backupFile = getArg('backup', '');
const tenantId = getArg('tenant', 'tn_default');
const groupId = getArg('group', 'grp_default');
const companyId = getArg('company', 'cmp_default');

if (!['dry-run', 'apply', 'rollback'].includes(mode)) {
  console.error('Invalid --mode. Use dry-run | apply | rollback');
  process.exit(1);
}

if (mode === 'rollback') {
  if (!backupFile || !fs.existsSync(backupFile)) {
    console.error('Provide valid --backup <path-to-backup.json>');
    process.exit(1);
  }
  const snap = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  fs.writeFileSync(file, JSON.stringify(snap.originalData, null, 2), 'utf8');
  console.log(`Rollback complete: restored ${file} from ${backupFile}`);
  process.exit(0);
}

if (!fs.existsSync(file)) {
  console.log(`Source file not found (${file}) — nothing to migrate (Production Zero clean).`);
  process.exit(0);
}

const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const report = { mode, file, tenantId, groupId, companyId, collections: {}, totalToMigrate: 0 };
for (const [k, list] of Object.entries(data)) {
  if (!Array.isArray(list)) continue;
  let toMigrate = 0;
  let alreadyScoped = 0;
  for (const r of list) {
    if (r && r.tenantId && r.companyId) alreadyScoped += 1;
    else toMigrate += 1;
  }
  report.collections[k] = { total: list.length, toMigrate, alreadyScoped };
  report.totalToMigrate += toMigrate;
}

if (mode === 'dry-run') {
  console.log(JSON.stringify(report, null, 2));
  process.exit(0);
}

fs.mkdirSync(backupDir, { recursive: true });
const bkpPath = path.join(backupDir, `backup-${Date.now()}-${crypto.randomBytes(2).toString('hex')}.json`);
fs.writeFileSync(bkpPath, JSON.stringify({ createdAt: new Date().toISOString(), file, originalData: data }, null, 2));

const migId = `mig_${Date.now().toString(36)}`;
const migrated = { ...data };
for (const [k, list] of Object.entries(data)) {
  if (!Array.isArray(list)) continue;
  migrated[k] = list.map((r) =>
    r && r.tenantId && r.companyId
      ? r
      : {
          ...r,
          tenantId: r?.tenantId || tenantId,
          groupId: r?.groupId || groupId,
          companyId: r?.companyId || companyId,
          legacyOwnerIdPreserved: r?.ownerId ?? null,
          migrationId: migId,
          migratedAt: new Date().toISOString(),
        }
  );
}
fs.writeFileSync(file, JSON.stringify(migrated, null, 2), 'utf8');
console.log(JSON.stringify({ ok: true, migrationId: migId, backupFile: bkpPath, ...report }, null, 2));
