import fs from 'fs';
import path from 'path';

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'uploads', 'uploads-demo'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

const files = [
  ...fs.readdirSync('.').filter((f) => /^server.*\.ts$/.test(f)),
  ...walk('server'),
].sort();

const totals = {
  authoritative_business: { read: 0, write: 0, files: new Set() },
  config_or_fixture: { read: 0, write: 0, files: new Set() },
  cache_or_session: { read: 0, write: 0, files: new Set() },
  v2_adapter_or_mixed: { read: 0, write: 0, files: new Set() },
};

function classifyFile(file) {
  if (file.startsWith('server/')) return 'v2_adapter_or_mixed';
  if (/RbacDemo|RoarCoffee|WorkspaceMode/.test(file)) return 'config_or_fixture';
  if (/MeetSignaling/.test(file)) return 'cache_or_session';
  return 'authoritative_business';
}

const perFile = [];
for (const f of files) {
  const c = fs.readFileSync(f, 'utf8');
  const reads = (c.match(/\breadJsonFile(?:<[^>\n]*>)?\s*\(/g) || []).length;
  const writes = (c.match(/\bwriteJsonFile(?:<[^>\n]*>)?\s*\(/g) || []).length;
  if (reads === 0 && writes === 0) continue;
  const bucket = classifyFile(f);
  totals[bucket].read += reads;
  totals[bucket].write += writes;
  totals[bucket].files.add(f);
  perFile.push({ file: f, bucket, readCalls: reads, writeCalls: writes });
}

const report = {
  generatedAt: new Date().toISOString(),
  version: '2.14.0',
  summary: Object.fromEntries(
    Object.entries(totals).map(([k, v]) => [k, { fileCount: v.files.size, readCalls: v.read, writeCalls: v.write }])
  ),
  totalReadCalls: perFile.reduce((a, b) => a + b.readCalls, 0),
  totalWriteCalls: perFile.reduce((a, b) => a + b.writeCalls, 0),
  perFile,
};

fs.writeFileSync('docs/legacy-json-classification.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify({ summary: report.summary, totalReadCalls: report.totalReadCalls, totalWriteCalls: report.totalWriteCalls }, null, 2));
