#!/usr/bin/env node
/**
 * MEGA 460 — Lexical Handler-Scoped Express Route Security Analyzer
 * Note: TypeScript 7.0.2 native binary package does not expose the legacy JS `ts.createSourceFile` API,
 * so this analyzer tokenizes comments/strings/template-literals and tracks exact brace depth for each
 * route handler body instead of fixed-character regex slices.
 */
import fs from 'node:fs';
import path from 'node:path';

const AUTH_IDENTIFIERS = [
  'requireMemberSession',
  'requireManagerSession',
  'requireAdminCapability',
  'requireAuth',
  'requireSuperAdmin',
  'requirePlatformAdmin',
  'getVerifiedSession',
  'verifyNexoOneSignature',
  'verifyPaymentWebhookSignature',
  'safeTimingEqual',
  'authz(',
  'createAuthorizedScopeMiddleware',
  'checkCompanyAccess',
  'requireNexoOneService',
  'verifyWebhookAuth',
  'verifyPayosWebhookChecksum',
];

const PUBLIC_RE = /^\/api\/(health$|v2\/health$|version$|public\/|portal\/public\/|v2\/nexo-one\/public\/|v2\/onboarding\/(templates|demo-info)|meet\/(config|ice)|installers\/(manifest$|access\/(request|redeem)$)|auth\/(login|register|forgot-password|reset-password|firebase-bridge|check-availability|verify|logout|session|status|bootstrap))/;

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git', 'uploads', 'uploads-demo', 'backups', 'public'].includes(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Extracts exact matched call-expression substring starting at `openParenIdx`, ignoring strings & comments. */
function extractBalancedParen(code, openParenIdx) {
  let depth = 0;
  let i = openParenIdx;
  const n = code.length;
  while (i < n) {
    const ch = code[i];
    const next = code[i + 1];
    if (ch === '/' && next === '/') {
      while (i < n && code[i] !== '\n') i++;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < n && !(code[i] === '*' && code[i + 1] === '/')) i++;
      i += 2;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      const q = ch;
      i++;
      while (i < n) {
        if (code[i] === '\\') { i += 2; continue; }
        if (code[i] === q) { i++; break; }
        i++;
      }
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return code.slice(openParenIdx, i + 1);
    }
    i++;
  }
  return code.slice(openParenIdx, Math.min(n, openParenIdx + 800));
}

const rootFiles = fs
  .readdirSync('.')
  .filter((f) => /^server.*\.ts$/.test(f) && fs.statSync(f).isFile());
const files = [...new Set([...rootFiles, ...walk('server'), ...walk('api')])].sort();

const callRe = /\b(?:app|router)\.(get|post|put|patch|delete|all)\s*\(\s*(['"`])([^'"`]+)\2/g;
const routerUseRe = /\b(?:app|router)\.use\s*\(\s*(?:(['"`])([^'"`]+)\1\s*,)?\s*([^;)\n]{1,160})/g;
const routes = [];
let protectedCount = 0;
let publicCount = 0;
let needsReviewCount = 0;

for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  const protectedPrefixes = [];
  let um;
  routerUseRe.lastIndex = 0;
  while ((um = routerUseRe.exec(code)) !== null) {
    const prefix = um[2] || '';
    const middlewareExpr = um[3] || '';
    if (prefix.startsWith('/api') && AUTH_IDENTIFIERS.some((id) => middlewareExpr.includes(id))) {
      protectedPrefixes.push(prefix);
    }
  }

  let m;
  callRe.lastIndex = 0;
  while ((m = callRe.exec(code)) !== null) {
    const method = m[1].toUpperCase();
    const routePath = m[3];
    if (!routePath.startsWith('/api')) continue;
    const parenIdx = code.indexOf('(', m.index);
    const callBody = extractBalancedParen(code, parenIdx);
    const isPublic = PUBLIC_RE.test(routePath);
    const hasMiddlewareChain = protectedPrefixes.some((p) => routePath.startsWith(p));
    const hasAuth = hasMiddlewareChain || AUTH_IDENTIFIERS.some((id) => callBody.includes(id));
    if (isPublic) publicCount += 1;
    else if (hasAuth) protectedCount += 1;
    else needsReviewCount += 1;

    routes.push({
      file,
      line: code.slice(0, m.index).split('\n').length,
      method,
      path: routePath,
      isPublic,
      hasHandlerScopedAuth: hasAuth,
      protectedByMiddlewareChain: hasMiddlewareChain,
      status: isPublic ? 'PUBLIC' : hasAuth ? 'VERIFIED_INLINE_AUTH' : 'NEEDS_INLINE_REVIEW',
    });
  }
}

const waveAPendingRoutes = routes.filter(
  (r) =>
    !r.isPublic &&
    !r.hasHandlerScopedAuth &&
    (r.method === 'DELETE' ||
      /\/(payroll|cashflow|webhooks\/(pending|ack)|vietqr-webhook|consignments|collaborators|staff-advances|expense-claims|internal-requests|inside-posts)/.test(
        r.path
      ))
);

const pkgVersion = JSON.parse(fs.readFileSync('version.json', 'utf8')).version;
let inventoryReconciliation = null;
try {
  const inv = JSON.parse(fs.readFileSync('docs/api-security-inventory.json', 'utf8'));
  const invPub = new Set(inv.routes.filter((r) => r.classification === 'public').map((r) => `${r.method} ${r.path}`));
  const astPub = new Set(routes.filter((r) => r.isPublic).map((r) => `${r.method} ${r.path}`));
  inventoryReconciliation = {
    inventoryTotalRoutes: inv.summary.totalApiRoutes,
    inventoryPublicRoutes: inv.summary.totalApiRoutes - inv.summary.nonPublicRoutes,
    astPublicRoutes: publicCount,
    publicOnlyInAst: [...astPub].filter((k) => !invPub.has(k)),
    publicOnlyInInventory: [...invPub].filter((k) => !astPub.has(k)),
    publicParityMatched: [...astPub].filter((k) => !invPub.has(k)).length === 0 && [...invPub].filter((k) => !astPub.has(k)).length === 0,
    inventoryMissingInlineAuth: inv.summary.nonPublicMissingInlineAuth,
    astNeedsReview: needsReviewCount,
    reviewDeltaReason: 'Lexical analyzer checks exact balanced handler body + app/router.use() chains, whereas regex inventory checks a fixed 650-char slice.',
  };
} catch {
  inventoryReconciliation = null;
}

const report = {
  generatedAt: new Date().toISOString(),
  version: pkgVersion,
  analyzer: 'lexical-handler-and-middleware-chain-parser',
  note: 'TypeScript 7.0.2 native binary package does not expose JS ts.createSourceFile; exact balanced handler-expression and app/router.use() middleware-chain analysis used.',
  summary: {
    filesScanned: files.length,
    totalRoutes: routes.length,
    publicRoutes: publicCount,
    verifiedInlineAuthRoutes: protectedCount,
    nonPublicNeedsReview: needsReviewCount,
    waveAPending: waveAPendingRoutes.length,
  },
  inventoryReconciliation,
  waveAPendingRoutes,
  routes,
};

fs.mkdirSync('docs', { recursive: true });
fs.writeFileSync('docs/ast-route-security-audit.json', JSON.stringify(report, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({ ...report.summary, publicParityMatched: inventoryReconciliation?.publicParityMatched }, null, 2));
