import crypto from 'crypto';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import type { SessionIdentity } from '../tenants/types.js';

export type SecurityClassification =
  | 'public'
  | 'authenticated'
  | 'tenant_scoped'
  | 'company_scoped'
  | 'branch_scoped'
  | 'platform_admin'
  | 'signed_webhook'
  | 'internal_service';

export type ActionPermission =
  | 'create'
  | 'read'
  | 'update'
  | 'delete'
  | 'approve'
  | 'post'
  | 'reverse'
  | 'import'
  | 'export';

export interface SecurityRule {
  pattern: RegExp;
  classification: SecurityClassification;
  module: string;
  enforceStrict: boolean;
  description: string;
}

export interface BreakGlassEvent {
  id: string;
  actorId: string;
  reason: string;
  targetTenantId?: string;
  targetAction: string;
  approvedTicketId?: string;
  createdAt: string;
  expiresAt: string;
  requestId?: string;
}

export interface SecurityTelemetrySnapshot {
  enforceAllStrict: boolean;
  totalClassifiedHits: number;
  unclassifiedBlocked: number;
  scopeConflictsRejected: number;
  legacyUnauthObserved: number;
  breakGlassCount: number;
  byClassification: Record<string, number>;
  recentAlerts: Array<{ at: string; code: string; path: string; method: string; requestId?: string }>;
}

const SECURITY_RULES: SecurityRule[] = [
  // Signed webhooks (must be matched before generic /api/v2/*)
  { pattern: /^\/api\/v2\/billing\/webhooks\//, classification: 'signed_webhook', module: 'billing', enforceStrict: true, description: 'Payment provider signed webhook' },
  { pattern: /^\/api\/v2\/nexo-one\/webhooks\//, classification: 'signed_webhook', module: 'nexo_one', enforceStrict: true, description: 'NEXO One signed partner webhook' },
  { pattern: /webhook/i, classification: 'signed_webhook', module: 'integrations', enforceStrict: true, description: 'External signed webhook receiver' },

  // Explicit public endpoints
  { pattern: /^\/api\/(health|version)$/, classification: 'public', module: 'system', enforceStrict: false, description: 'Public health & version check' },
  { pattern: /^\/api\/v2\/health$/, classification: 'public', module: 'system', enforceStrict: false, description: 'Public V2 health check' },
  { pattern: /^\/api\/auth\/(login|register|forgot-password|reset-password|firebase-bridge|check-availability|verify|logout|session)/, classification: 'public', module: 'auth', enforceStrict: false, description: 'Authentication flow' },
  { pattern: /^\/api\/installers\/(manifest|access\/request|access\/redeem)$/, classification: 'public', module: 'installers', enforceStrict: false, description: 'Installer request & license redeem' },
  { pattern: /^\/api\/(public|portal\/public)\//, classification: 'public', module: 'portal', enforceStrict: false, description: 'Public portal view' },
  { pattern: /^\/api\/v2\/onboarding\/(templates|demo-info)/, classification: 'public', module: 'onboarding', enforceStrict: false, description: 'Public commercial onboarding catalog' },
  { pattern: /^\/api\/meet\/(config|ice)/, classification: 'public', module: 'meet_realtime', enforceStrict: false, description: 'Meet ICE configuration' },

  // Platform administration
  { pattern: /^\/api\/v2\/(observability|platform-admin)\//, classification: 'platform_admin', module: 'platform_admin', enforceStrict: true, description: 'Platform operations console' },
  { pattern: /^\/api\/v2\/billing\/refunds/, classification: 'platform_admin', module: 'billing', enforceStrict: true, description: 'Super Admin billing refund' },
  { pattern: /^\/api\/v2\/billing\/manual-activation/, classification: 'platform_admin', module: 'billing', enforceStrict: true, description: 'Super Admin manual pilot subscription activation' },
  { pattern: /^\/api\/v2\/tenants\/[^/]+\/backup$/, classification: 'platform_admin', module: 'multi_tenant_org', enforceStrict: true, description: 'Encrypted tenant backup export' },
  { pattern: /^\/api\/admin\//, classification: 'platform_admin', module: 'platform_admin', enforceStrict: true, description: 'Legacy platform admin route' },

  // Internal / S2S service integrations (NEXO One)
  { pattern: /^\/api\/v2\/nexo-one\//, classification: 'internal_service', module: 'nexo_one', enforceStrict: true, description: 'NEXO One partner S2S contract' },
  { pattern: /^\/api\/internal\//, classification: 'internal_service', module: 'internal', enforceStrict: true, description: 'Internal service route' },

  // Branch-scoped
  { pattern: /\/(branch|branches|warehouse|warehouses|pos|attendance|store-ops)(\/|$)/i, classification: 'branch_scoped', module: 'operations', enforceStrict: false, description: 'Branch/warehouse/store scoped route' },

  // Tenant-scoped
  { pattern: /^\/api\/v2\/(org|tenants|billing|onboarding)\//, classification: 'tenant_scoped', module: 'multi_tenant_org', enforceStrict: true, description: 'Tenant-scoped V2 management API' },

  // Company-scoped V2 & ERP
  { pattern: /^\/api\/v2\/(master-data|group-tower|ai|bridge|erp-tx|vinaoffice)(\/|$)/, classification: 'company_scoped', module: 'erp_v2', enforceStrict: true, description: 'Company-scoped V2 ERP & VinaOffice API' },
  { pattern: /^\/api\/(erp|wms|pos|nexo|vinaoffice|orders|inventory|customers|suppliers|invoices|cash|finance|hr|payroll)(\/|$)/, classification: 'company_scoped', module: 'erp_legacy', enforceStrict: false, description: 'Legacy ERP / VinaOffice company route' },

  // Authenticated catch-all for remaining /api/* endpoints
  { pattern: /^\/api\/installers\//, classification: 'platform_admin', module: 'installers', enforceStrict: true, description: 'Installer license admin/download' },
  { pattern: /^\/api\//, classification: 'authenticated', module: 'legacy_core', enforceStrict: false, description: 'Authenticated legacy API endpoint' },
];

export function classifyApiPath(routePath: string): SecurityRule | null {
  for (const rule of SECURITY_RULES) {
    if (rule.pattern.test(routePath)) return rule;
  }
  return null;
}

export function inferActionPermission(method: string, routePath: string): ActionPermission {
  if (/\/(approve|reject|review)(\/|$)/i.test(routePath)) return 'approve';
  if (/\/(reverse|rollback|void)(\/|$)/i.test(routePath)) return 'reverse';
  if (/\/(post-gl|post|eliminate|settle|close-period)(\/|$)/i.test(routePath)) return 'post';
  if (/\/(import|upload|seed)(\/|$)/i.test(routePath)) return 'import';
  if (/\/(export|backup|download|csv)(\/|$)/i.test(routePath)) return 'export';
  const upper = method.toUpperCase();
  if (upper === 'GET' || upper === 'HEAD') return 'read';
  if (upper === 'DELETE') return 'delete';
  if (upper === 'PUT' || upper === 'PATCH') return 'update';
  return 'create';
}

export function detectScopeConflict(req: express.Request): { conflict: boolean; detail?: string } {
  const checks: Array<[string, unknown, unknown, unknown]> = [
    ['tenantId', req.headers['x-tenant-id'], req.query?.tenantId, req.body?.tenantId],
    ['companyId', req.headers['x-company-id'], req.query?.companyId, req.body?.companyId],
    ['branchId', req.headers['x-branch-id'], req.query?.branchId, req.body?.branchId],
  ];
  for (const [label, h, q, b] of checks) {
    const vals = [h, q, b]
      .map((v) => sanitizeText(v, 64))
      .filter((v) => v.length > 0);
    const unique = [...new Set(vals)];
    if (unique.length > 1) {
      return { conflict: true, detail: `Conflicting ${label} values across header/query/body.` };
    }
  }
  return { conflict: false };
}

const telemetry = {
  totalClassifiedHits: 0,
  unclassifiedBlocked: 0,
  scopeConflictsRejected: 0,
  legacyUnauthObserved: 0,
  byClassification: {} as Record<string, number>,
  recentAlerts: [] as Array<{ at: string; code: string; path: string; method: string; requestId?: string }>,
};

const breakGlassEvents: BreakGlassEvent[] = [];

function pushAlert(code: string, req: express.Request) {
  telemetry.recentAlerts.unshift({
    at: new Date().toISOString(),
    code,
    path: req.path,
    method: req.method,
    requestId: req.nexoContext?.requestId,
  });
  if (telemetry.recentAlerts.length > 100) telemetry.recentAlerts.length = 100;
}

export function recordBreakGlassEvent(params: {
  session: SessionIdentity;
  reason: string;
  targetTenantId?: string;
  targetAction: string;
  approvedTicketId?: string;
  requestId?: string;
}): BreakGlassEvent {
  const reason = sanitizeText(params.reason, 400);
  if (reason.length < 10) {
    throw new Error('Break-glass reason must be at least 10 characters.');
  }
  const now = Date.now();
  const ev: BreakGlassEvent = {
    id: `bg_${crypto.randomBytes(6).toString('hex')}`,
    actorId: params.session.sub,
    reason,
    targetTenantId: params.targetTenantId ? sanitizeText(params.targetTenantId, 64) : undefined,
    targetAction: sanitizeText(params.targetAction, 120),
    approvedTicketId: params.approvedTicketId ? sanitizeText(params.approvedTicketId, 64) : undefined,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 15 * 60_000).toISOString(),
    requestId: params.requestId,
  };
  breakGlassEvents.unshift(ev);
  if (breakGlassEvents.length > 500) breakGlassEvents.length = 500;
  return ev;
}

export function getBreakGlassEvents(limit = 50): BreakGlassEvent[] {
  return breakGlassEvents.slice(0, Math.max(1, Math.min(200, limit)));
}

export function getSecurityTelemetry(): SecurityTelemetrySnapshot {
  return {
    enforceAllStrict: process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true',
    totalClassifiedHits: telemetry.totalClassifiedHits,
    unclassifiedBlocked: telemetry.unclassifiedBlocked,
    scopeConflictsRejected: telemetry.scopeConflictsRejected,
    legacyUnauthObserved: telemetry.legacyUnauthObserved,
    breakGlassCount: breakGlassEvents.length,
    byClassification: { ...telemetry.byClassification },
    recentAlerts: [...telemetry.recentAlerts],
  };
}

export function getSecurityRegistrySummary() {
  return {
    ruleCount: SECURITY_RULES.length,
    classifications: [
      'public',
      'authenticated',
      'tenant_scoped',
      'company_scoped',
      'branch_scoped',
      'platform_admin',
      'signed_webhook',
      'internal_service',
    ] as SecurityClassification[],
    defaultPolicy: 'deny_unclassified',
    enforceAllStrict: process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true',
  };
}

export function createApiSecurityMiddleware() {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const fullPath = req.originalUrl.split('?')[0] || req.path;
    const rule = classifyApiPath(fullPath);

    if (!rule) {
      telemetry.unclassifiedBlocked += 1;
      pushAlert('UNCLASSIFIED_ROUTE_DENIED', req);
      sendApiError(req, res, 403, 'UNCLASSIFIED_ROUTE_DENIED', 'Endpoint chưa được phân loại bảo mật (mặc định từ chối).');
      return;
    }

    telemetry.totalClassifiedHits += 1;
    telemetry.byClassification[rule.classification] = (telemetry.byClassification[rule.classification] || 0) + 1;
    res.setHeader('X-Nexo-Security-Class', rule.classification);
    res.setHeader('X-Nexo-Authz-Action', inferActionPermission(req.method, fullPath));

    // Reject conflicting tenant/company/branch scope identifiers across header/query/body
    if (rule.classification !== 'public' && rule.classification !== 'signed_webhook') {
      const conflict = detectScopeConflict(req);
      if (conflict.conflict) {
        telemetry.scopeConflictsRejected += 1;
        pushAlert('SCOPE_CONFLICT', req);
        sendApiError(req, res, 400, 'SCOPE_CONFLICT', conflict.detail || 'Xung đột phạm vi tổ chức.');
        return;
      }
    }

    // Track unauthenticated calls to non-public legacy routes; block when strict mode is enabled
    const enforceAllStrict = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';
    const hasAuthHeader = Boolean(req.headers.authorization?.startsWith('Bearer '));
    const hasServiceSig = Boolean(req.headers['x-nexo-signature'] || req.headers['x-webhook-signature'] || req.headers['x-signature']);

    if (
      rule.classification !== 'public' &&
      rule.classification !== 'signed_webhook' &&
      rule.classification !== 'internal_service' &&
      !hasAuthHeader &&
      !hasServiceSig
    ) {
      if (!rule.enforceStrict && enforceAllStrict) {
        pushAlert('ZERO_TRUST_STRICT_BLOCK', req);
        sendApiError(req, res, 401, 'AUTH_REQUIRED', 'Chế độ Zero-Trust bắt buộc xác thực Bearer token.');
        return;
      }
      if (!rule.enforceStrict) {
        telemetry.legacyUnauthObserved += 1;
        res.setHeader('X-Nexo-Authz-Policy', 'legacy-audit-pending-client-migration');
      }
    } else {
      res.setHeader('X-Nexo-Authz-Policy', rule.enforceStrict || enforceAllStrict ? 'strict' : 'enforced');
    }

    next();
  };
}
