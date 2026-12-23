import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const MODULES = [
  { id: 'auth_memberships', files: ['uploads/members.json', 'uploads/admin-policy.json'] },
  { id: 'tenants_companies', files: ['uploads/multi-company-org.json'] },
  { id: 'master_data', files: ['uploads/unified-master-data.json'] },
  { id: 'sales_purchasing', files: ['uploads/erp-suite-state.json'], keys: ['salesOrders', 'purchaseOrders', 'quotations'] },
  { id: 'inventory_warehouses', files: ['uploads/erp-suite-state.json', 'uploads/wms-3pl-state.json'], keys: ['stockLots', 'warehouses', 'stockMovements'] },
  { id: 'finance_gl', files: ['uploads/erp-suite-state.json'], keys: ['journalEntries', 'debtEntries', 'bankReconciliations'] },
  { id: 'hrm_payroll', files: ['uploads/erp-suite-state.json'], keys: ['lockedPayrollPeriods', 'employees'] },
  { id: 'crm_customers', files: ['uploads/workspace-crm.json'] },
  { id: 'vinaoffice_documents', files: ['uploads/vinaoffice-state.json'] },
  { id: 'billing_subscriptions', files: ['uploads/subscription-state.json', 'uploads/billing-events.json'] },
  { id: 'audit_logs', files: ['uploads/ai-copilot-audit.json', 'uploads/app-download-licenses.json'] },
  { id: 'notifications_automation', files: ['uploads/alert-logs.json'] },
];

const args = process.argv.slice(2);
const mode = args.includes('--rollback') ? 'rollback' : args.includes('--backup') ? 'backup' : 'dry-run';
const targetModule = args.find((a) => a.startsWith('--module='))?.split('=')[1];
const BACKUP_DIR = path.resolve('backups/v213-migration');

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function summarizeFile(filePath, keys) {
  if (!fs.existsSync(filePath)) return { exists: false, bytes: 0, recordCount: 0, checksum: null };
  const raw = fs.readFileSync(filePath);
  const checksum = sha256(raw);
  try {
    const parsed = JSON.parse(raw.toString('utf8'));
    if (Array.isArray(parsed)) {
      return { exists: true, bytes: raw.length, recordCount: parsed.length, checksum };
    }
    if (keys && keys.length) {
      const counts = {};
      let total = 0;
      let journalDebitSum = 0;
      let journalCreditSum = 0;
      for (const k of keys) {
        const arr = Array.isArray(parsed[k]) ? parsed[k] : [];
        counts[k] = arr.length;
        total += arr.length;
        if (k === 'journalEntries') {
          for (const je of arr) {
            for (const l of je.lines || []) {
              journalDebitSum += Number(l.debitVnd || l.debit || 0);
              journalCreditSum += Number(l.creditVnd || l.credit || 0);
            }
          }
        }
      }
      return {
        exists: true,
        bytes: raw.length,
        recordCount: total,
        countsByKey: counts,
        ...(keys.includes('journalEntries')
          ? { financialReconciliation: { journalDebitSum, journalCreditSum, balanced: Math.abs(journalDebitSum - journalCreditSum) === 0 } }
          : {}),
        checksum,
      };
    }
    return { exists: true, bytes: raw.length, recordCount: Object.keys(parsed || {}).length, checksum };
  } catch (err) {
    return { exists: true, bytes: raw.length, parseError: err.message, checksum };
  }
}

if (mode === 'rollback') {
  console.log('[V2.13 Migration Rollback] Checking backup manifest at', BACKUP_DIR);
  const manifestPath = path.join(BACKUP_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.log('No backup manifest found. Nothing rolled back (safe no-op).');
    process.exit(0);
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  for (const item of manifest.files || []) {
    if (!fs.existsSync(item.backupPath)) continue;
    const content = fs.readFileSync(item.backupPath);
    if (sha256(content) !== item.checksum) {
      console.error(`Checksum mismatch on backup ${item.backupPath} — aborting rollback!`);
      process.exit(1);
    }
    fs.writeFileSync(item.originalPath, content);
  }
  console.log(`[V2.13 Migration Rollback] Restored ${(manifest.files || []).length} verified files.`);
  process.exit(0);
}

const selected = targetModule ? MODULES.filter((m) => m.id === targetModule) : MODULES;
const report = {
  version: '2.13.0',
  mode,
  destructiveActionExecuted: false,
  generatedAt: new Date().toISOString(),
  modules: [],
};

const backupManifest = { createdAt: new Date().toISOString(), files: [] };

for (const mod of selected) {
  const details = mod.files.map((fp) => ({ file: fp, ...summarizeFile(fp, mod.keys) }));
  if (mode === 'backup') {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    for (const d of details) {
      if (!d.exists || !fs.existsSync(d.file)) continue;
      const dest = path.join(BACKUP_DIR, `${path.basename(d.file)}.bak`);
      const content = fs.readFileSync(d.file);
      fs.writeFileSync(dest, content);
      backupManifest.files.push({ originalPath: d.file, backupPath: dest, checksum: d.checksum });
    }
  }
  report.modules.push({ moduleId: mod.id, status: 'dry_run_reconciled_pending_postgres', details });
}

if (mode === 'backup') {
  fs.mkdirSync(BACKUP_DIR, { recursive: true });
  fs.writeFileSync(path.join(BACKUP_DIR, 'manifest.json'), JSON.stringify(backupManifest, null, 2));
}

console.log(JSON.stringify(report, null, 2));
