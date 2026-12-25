import fs from 'fs';
import path from 'path';

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'uploads', 'uploads-demo', 'backups', 'public'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

const rootServerFiles = fs
  .readdirSync('.')
  .filter((f) => /^server.*\.ts$/.test(f) && fs.statSync(f).isFile());
const allServerFiles = [...new Set([...rootServerFiles, ...walk('server'), ...walk('api')])]
  .filter((f) => fs.existsSync(f))
  .sort();

const PUBLIC_PATTERNS = [
  /^\/api\/health$/,
  /^\/api\/v2\/health$/,
  /^\/api\/version$/,
  /^\/api\/auth\/(login|register|forgot-password|reset-password|firebase-bridge|check-availability|verify|logout|session|status|bootstrap)/,
  /^\/api\/installers\/manifest$/,
  /^\/api\/installers\/access\/request$/,
  /^\/api\/installers\/access\/redeem$/,
  /^\/api\/public\//,
  /^\/api\/portal\/public\//,
  /^\/api\/v2\/nexo-one\/public\//,
  /^\/api\/v2\/onboarding\/(templates|demo-info)/,
  /^\/api\/meet\/(config|ice)/,
];

const WEBHOOK_PATTERNS = [
  /webhook/i,
  /\/api\/v2\/billing\/webhooks\//,
  /\/api\/v2\/nexo-one\/webhooks\//,
];

const PLATFORM_ADMIN_PATTERNS = [
  /^\/api\/v2\/observability\//,
  /^\/api\/v2\/platform-admin\//,
  /^\/api\/v2\/billing\/refunds/,
  /^\/api\/v2\/tenants\/[^/]+\/backup$/,
  /^\/api\/v2\/org\/break-glass/,
  /^\/api\/admin\//,
];

const INTERNAL_SERVICE_PATTERNS = [
  /^\/api\/v2\/nexo-one\/(events|partners|referrals|leads|subscriptions|commissions)/,
  /^\/api\/internal\//,
];

const BRANCH_SCOPED_PATTERNS = [
  /branch/i,
  /warehouse/i,
  /pos/i,
  /attendance/i,
  /store-ops/i,
];

const COMPANY_SCOPED_PATTERNS = [
  /^\/api\/v2\/(master-data|group-tower|ai|bridge|erp)/,
  /^\/api\/erp\//,
  /^\/api\/wms/,
  /^\/api\/pos/,
  /^\/api\/nexo/,
  /^\/api\/vinaoffice/,
  /^\/api\/orders/,
  /^\/api\/inventory/,
  /^\/api\/customers/,
  /^\/api\/suppliers/,
  /^\/api\/invoices/,
  /^\/api\/cash/,
  /^\/api\/finance/,
  /^\/api\/hr/,
  /^\/api\/payroll/,
];

const TENANT_SCOPED_PATTERNS = [
  /^\/api\/v2\/org\//,
  /^\/api\/v2\/tenants/,
  /^\/api\/v2\/billing\//,
  /^\/api\/v2\/onboarding\//,
];

function inferModule(file, routePath) {
  if (routePath.startsWith('/api/v2/nexo-one')) return 'nexo_one';
  if (routePath.startsWith('/api/v2/platform-admin') || routePath.startsWith('/api/v2/observability')) return 'platform_admin';
  if (routePath.startsWith('/api/v2/onboarding')) return 'onboarding';
  if (routePath.startsWith('/api/v2/billing')) return 'billing';
  if (routePath.startsWith('/api/v2/ai')) return 'ai_copilot';
  if (routePath.startsWith('/api/v2/master-data')) return 'master_data';
  if (routePath.startsWith('/api/v2/group-tower')) return 'group_tower';
  if (routePath.startsWith('/api/v2/org') || routePath.startsWith('/api/v2/tenants')) return 'multi_tenant_org';
  if (routePath.startsWith('/api/v2/bridge')) return 'vinaoffice_bridge';
  if (routePath.startsWith('/api/installers')) return 'installers';
  if (routePath.startsWith('/api/meet')) return 'meet_realtime';
  if (file.includes('VinaOffice') || routePath.startsWith('/api/vinaoffice')) return 'vinaoffice';
  if (file.includes('Pos') || routePath.includes('/pos')) return 'pos_retail';
  if (file.includes('Wms') || routePath.includes('/wms') || routePath.includes('/inventory')) return 'wms_inventory';
  if (file.includes('Cash') || file.includes('Finance') || routePath.includes('/finance') || routePath.includes('/cash')) return 'finance_gl';
  if (file.includes('Hr') || routePath.includes('/hr') || routePath.includes('/payroll')) return 'hrm_payroll';
  if (file.includes('SupplyChain') || file.includes('ProcSales') || routePath.includes('/po') || routePath.includes('/proc')) return 'procurement_sales';
  if (file.includes('Intelligence')) return 'erp_intelligence';
  if (file.includes('DmsGov')) return 'dms_governance';
  if (file.includes('Delivery')) return 'delivery_logistics';
  if (file.includes('Marketing') || file.includes('Attendance')) return 'marketing_attendance';
  if (routePath.startsWith('/api/auth')) return 'auth';
  if (routePath.startsWith('/api/erp')) return 'erp_core';
  if (file === 'server.ts') return 'crm_legacy_core';
  return path.basename(file, '.ts').replace(/^server/, '').toLowerCase() || 'misc';
}

function classifyRoute(method, routePath) {
  if (WEBHOOK_PATTERNS.some((r) => r.test(routePath))) return 'signed_webhook';
  if (PUBLIC_PATTERNS.some((r) => r.test(routePath))) return 'public';
  if (PLATFORM_ADMIN_PATTERNS.some((r) => r.test(routePath))) return 'platform_admin';
  if (INTERNAL_SERVICE_PATTERNS.some((r) => r.test(routePath))) return 'internal_service';
  if (BRANCH_SCOPED_PATTERNS.some((r) => r.test(routePath))) return 'branch_scoped';
  if (TENANT_SCOPED_PATTERNS.some((r) => r.test(routePath))) return 'tenant_scoped';
  if (COMPANY_SCOPED_PATTERNS.some((r) => r.test(routePath))) return 'company_scoped';
  if (routePath.startsWith('/api/')) return 'authenticated';
  return 'public';
}

function inferAction(method, routePath) {
  if (/approve|reject|review/i.test(routePath)) return 'approve';
  if (/reverse|rollback|void/i.test(routePath)) return 'reverse';
  if (/post-gl|post|eliminate|settle/i.test(routePath)) return 'post';
  if (/import|upload|seed/i.test(routePath)) return 'import';
  if (/export|backup|download|csv/i.test(routePath)) return 'export';
  if (method === 'GET') return 'read';
  if (method === 'DELETE') return 'delete';
  if (method === 'PUT' || method === 'PATCH') return 'update';
  return 'create';
}

function inferRisk(classification, action, module) {
  if (classification === 'signed_webhook' || classification === 'platform_admin' || classification === 'internal_service') return 'critical';
  if (['approve', 'post', 'reverse', 'delete', 'export'].includes(action)) return 'high';
  if (['finance_gl', 'hrm_payroll', 'billing', 'multi_tenant_org', 'auth'].includes(module)) return 'high';
  if (classification === 'public') return 'low';
  return 'medium';
}

function inferPersistence(fileContent, routePath) {
  if (routePath.startsWith('/api/v2/')) return 'storage_adapter_v2';
  if (/\breadJsonFile\b|\bwriteJsonFile\b/.test(fileContent)) return 'legacy_json_fs';
  if (/firestore/i.test(fileContent)) return 'firestore';
  return 'in_memory_or_mixed';
}

const routeRe = /\b(?:app|router)\.(get|post|put|patch|delete|all)\s*\(\s*(['"`])([^'"`]+)\2/g;
const routes = [];
let totalReadJson = 0;
let totalWriteJson = 0;
let inlineAuthCount = 0;

for (const file of allServerFiles) {
  const content = fs.readFileSync(file, 'utf8');
  totalReadJson += (content.match(/\breadJsonFile(?:<[^>\n]*>)?\s*\(/g) || []).length;
  totalWriteJson += (content.match(/\bwriteJsonFile(?:<[^>\n]*>)?\s*\(/g) || []).length;

  let m;
  routeRe.lastIndex = 0;
  while ((m = routeRe.exec(content)) !== null) {
    const method = m[1].toUpperCase();
    const routePath = m[3];
    if (!routePath.startsWith('/api')) continue;
    const snippet = content.slice(m.index, Math.min(content.length, m.index + 650));
    const hasInlineAuth = /requireAuth|requireManager|requireSuperAdmin|requireMemberSession|requireMember|getMemberSession|getVerifiedSession|verifyWebhook|verifyPayosWebhookChecksum|verifyNexoOneSignature|safeTimingEqual|authorizeScope|createAuthorizedScopeMiddleware|\bauthz\s*\(|requirePlatformAdmin|requireAdminCapability|verifyServiceToken|checkCompanyAccess|requireNexoOneService/.test(snippet);
    if (hasInlineAuth) inlineAuthCount++;

    const classification = classifyRoute(method, routePath);
    const mod = inferModule(file, routePath);
    const action = inferAction(method, routePath);
    const persistence = inferPersistence(content, routePath);
    const tested =
      routePath.startsWith('/api/v2/') ||
      routePath.startsWith('/api/health') ||
      routePath.startsWith('/api/installers') ||
      routePath.startsWith('/api/erp/pulse') ||
      routePath.startsWith('/api/erp/payroll') ||
      routePath.startsWith('/api/erp/intelligence');

    routes.push({
      method,
      path: routePath,
      file,
      module: mod,
      classification,
      authRequired: classification !== 'public',
      authorizationAction: action,
      scope:
        classification === 'branch_scoped'
          ? 'tenant+company+branch'
          : classification === 'company_scoped'
            ? 'tenant+company'
            : classification === 'tenant_scoped'
              ? 'tenant'
              : classification === 'platform_admin'
                ? 'platform'
                : classification === 'internal_service'
                  ? 'service_hmac'
                  : classification === 'signed_webhook'
                    ? 'webhook_hmac'
                    : classification === 'authenticated'
                      ? 'session'
                      : 'none',
      hasInlineAuth,
      persistence,
      migrationStatus: persistence === 'storage_adapter_v2' ? 'v2_adapter_ready' : 'legacy_json_pending_cutover',
      testCoverage: tested ? 'smoke_or_integration' : 'untested',
      risk: inferRisk(classification, action, mod),
    });
  }
}

const byClass = {};
const byRisk = {};
const byModule = {};
for (const r of routes) {
  byClass[r.classification] = (byClass[r.classification] || 0) + 1;
  byRisk[r.risk] = (byRisk[r.risk] || 0) + 1;
  byModule[r.module] = (byModule[r.module] || 0) + 1;
}
const nonPublic = routes.filter((r) => r.classification !== 'public');
const missingInline = nonPublic.filter((r) => !r.hasInlineAuth);
const nonPublicMissingInlineAuth = missingInline.length;

const waveA = missingInline.filter((r) => r.risk === 'critical' || r.risk === 'high');
const waveB = missingInline.filter((r) => r.risk === 'medium' && (r.classification === 'company_scoped' || r.classification === 'branch_scoped' || r.classification === 'tenant_scoped'));
const waveC = missingInline.filter((r) => !waveA.includes(r) && !waveB.includes(r));

const pkgVersion = JSON.parse(fs.readFileSync('version.json', 'utf8')).version;

const inventory = {
  generatedAt: new Date().toISOString(),
  version: pkgVersion,
  summary: {
    serverFilesScanned: allServerFiles.length,
    totalApiRoutes: routes.length,
    inlineAuthRoutes: inlineAuthCount,
    nonPublicRoutes: nonPublic.length,
    nonPublicMissingInlineAuth,
    readJsonFileCalls: totalReadJson,
    writeJsonFileCalls: totalWriteJson,
    unclassifiedRoutes: routes.filter((r) => !r.classification).length,
    byClassification: byClass,
    byRisk,
    byModule,
  },
  routes,
};

const migrationMatrix = {
  generatedAt: inventory.generatedAt,
  version: pkgVersion,
  zeroTrustEnforceAllReady: nonPublicMissingInlineAuth === 0,
  waves: {
    waveA_criticalHigh: { count: waveA.length, routes: waveA.map((r) => ({ method: r.method, path: r.path, file: r.file, risk: r.risk, classification: r.classification })) },
    waveB_scopedErp: { count: waveB.length, routes: waveB.map((r) => ({ method: r.method, path: r.path, file: r.file, risk: r.risk, classification: r.classification })) },
    waveC_authenticatedUtility: { count: waveC.length, routes: waveC.map((r) => ({ method: r.method, path: r.path, file: r.file, risk: r.risk, classification: r.classification })) },
  },
};

fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/api-security-inventory.json', JSON.stringify(inventory, null, 2));
fs.writeFileSync('docs/security-migration-matrix.json', JSON.stringify(migrationMatrix, null, 2));
console.log(JSON.stringify(inventory.summary, null, 2));

