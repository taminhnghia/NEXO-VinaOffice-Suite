#!/usr/bin/env node
/**
 * Classifies all frontend fetch() calls under src/ into security categories
 * and writes machine-readable docs/client-fetch-audit.json.
 */
import fs from 'node:fs';
import path from 'node:path';

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function classifySnippet(snippet) {
  if (/https?:\/\//i.test(snippet) && !/nexoerp\.asia/i.test(snippet)) return 'external';
  if (/\/api\/auth\//.test(snippet)) return 'auth_flow';
  if (/\/api\/v2\/platform-admin/.test(snippet)) return 'platform_admin';
  if (/\/api\/v2\/(tenants|group-tower)/.test(snippet)) return 'tenant_scoped';
  if (/\/api\/v2\/(erp-tx|org|master-data|bridge)/.test(snippet)) return 'company_scoped';
  if (/\/api\/(health|v2\/health|installers\/manifest|v2\/onboarding\/templates|v2\/nexo-one\/public|version|public\/|portal\/public)/.test(snippet)) {
    return 'public';
  }
  if (/memberAuthFetch|apiClient/.test(snippet)) return 'authenticated_unified';
  if (/\/api\//.test(snippet)) return 'authenticated_legacy';
  return 'dynamic_or_local';
}

const files = walk(path.resolve('src'));
const byCategory = {};
const sampleByCategory = {};
let total = 0;

for (const file of files) {
  const rel = path.relative(process.cwd(), file);
  if (rel.endsWith('apiClient.ts') || rel.endsWith('memberAuth.ts')) continue;
  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);
  const re = /\bfetch\s*\(/g;
  let m;
  while ((m = re.exec(content)) !== null) {
    total += 1;
    const snippet = content.slice(m.index, Math.min(content.length, m.index + 200));
    const lineIdx = content.slice(0, m.index).split(/\r?\n/).length - 1;
    const cat = classifySnippet(snippet);
    byCategory[cat] = (byCategory[cat] || 0) + 1;
    if (!sampleByCategory[cat]) sampleByCategory[cat] = [];
    if (sampleByCategory[cat].length < 5) {
      sampleByCategory[cat].push({ file: rel, line: lineIdx + 1, snippet: (lines[lineIdx] || '').trim().slice(0, 120) });
    }
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  version: '2.18.0',
  totalPlainFetchCalls: total,
  byCategory,
  sampleByCategory,
  zeroTrustReady: (byCategory.authenticated_legacy || 0) === 0,
};

fs.mkdirSync(path.resolve('docs'), { recursive: true });
fs.writeFileSync(path.resolve('docs/client-fetch-audit.json'), JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ totalPlainFetchCalls: total, byCategory, zeroTrustReady: report.zeroTrustReady }));

