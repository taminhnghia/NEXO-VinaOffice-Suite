import type express from 'express';
import { sanitizeText, sendApiError } from './requestContext.js';
import { checkCompanyAccess } from '../tenants/tenantService.js';
import { hasFeatureEntitlement, type PlanId } from '../billing/billingService.js';
import type { MultiCompanyStore, OrgCompanyRole, SessionIdentity, UserCompanyMembership } from '../tenants/types.js';

export type ActionPermissionKey =
  | 'view_financials'
  | 'view_cost_price'
  | 'view_customer_pii'
  | 'approve_finance';

export interface AuthzRequirement {
  allowedRoles?: OrgCompanyRole[];
  requiredPermission?: ActionPermissionKey;
  requiredFeature?: string;
  requireBranchMatch?: boolean;
  allowUnscopedEmpty?: boolean;
}

export interface AuthorizedScope {
  session: SessionIdentity;
  tenantId?: string;
  companyId?: string;
  branchId?: string;
  membership?: UserCompanyMembership;
}

/**
 * Centralized 7-gate authorization middleware shared by V2 and migrated legacy endpoints:
 * 1. Authenticated identity
 * 2. Active tenant membership & status
 * 3. Active company membership & status
 * 4. Branch scope
 * 5. Required role
 * 6. Required action permission
 * 7. Subscription entitlement
 */
export function evaluateAuthorizedScope(params: {
  store: MultiCompanyStore;
  session: SessionIdentity;
  requestedTenantId?: string;
  requestedCompanyId?: string;
  requestedBranchId?: string;
  requirement?: AuthzRequirement;
}): { ok: true; scope: AuthorizedScope } | { ok: false; status: number; code: string; reason: string } {
  const { store, session, requestedTenantId, requestedCompanyId, requestedBranchId, requirement } = params;

  // Gates 1-3: identity + tenant + company membership & status (default-deny)
  const access = checkCompanyAccess(store, session, requestedTenantId, requestedCompanyId, {
    allowUnscopedEmpty: requirement?.allowUnscopedEmpty,
  });
  if (!access.allowed) {
    return { ok: false, status: 403, code: access.code, reason: access.reason };
  }

  const membership = access.activeMembership;
  const effectiveCompanyId = requestedCompanyId || membership?.companyId;
  const effectiveTenantId = requestedTenantId || membership?.tenantId;

  // Gate 4: branch scope check
  if (requestedBranchId && !session.isSuperAdmin && membership && membership.branchIds.length > 0) {
    if (!membership.branchIds.includes(requestedBranchId)) {
      return {
        ok: false,
        status: 403,
        code: 'BRANCH_ACCESS_DENIED',
        reason: 'Từ chối truy cập: Tài khoản không được phân quyền vào chi nhánh này.',
      };
    }
  }

  // Gate 5: role check
  if (requirement?.allowedRoles && !session.isSuperAdmin) {
    if (!membership || !requirement.allowedRoles.includes(membership.role)) {
      return {
        ok: false,
        status: 403,
        code: 'ROLE_FORBIDDEN',
        reason: 'Từ chối truy cập: Vai trò hiện tại không đủ quyền thực hiện thao tác này.',
      };
    }
  }

  // Gate 6: action permission check
  if (requirement?.requiredPermission && !session.isSuperAdmin) {
    const allowed =
      requirement.requiredPermission === 'view_financials'
        ? membership?.canViewFinancials
        : requirement.requiredPermission === 'view_cost_price'
          ? membership?.canViewCostPrice
          : requirement.requiredPermission === 'view_customer_pii'
            ? membership?.canViewCustomerPii
            : membership?.canApproveFinance;
    if (!allowed) {
      return {
        ok: false,
        status: 403,
        code: 'PERMISSION_DENIED',
        reason: `Từ chối truy cập: Thiếu quyền nghiệp vụ (${requirement.requiredPermission}).`,
      };
    }
  }

  // Gate 7: subscription entitlement check
  if (requirement?.requiredFeature && effectiveTenantId) {
    const tenant = store.tenants.find((t) => t.tenantId === effectiveTenantId);
    const planId: PlanId = tenant?.planId || 'growth';
    if (!hasFeatureEntitlement(planId, requirement.requiredFeature)) {
      return {
        ok: false,
        status: 403,
        code: 'FEATURE_ENTITLEMENT_REQUIRED',
        reason: `Gói ${planId.toUpperCase()} chưa bao gồm tính năng "${requirement.requiredFeature}".`,
      };
    }
  }

  return {
    ok: true,
    scope: {
      session,
      tenantId: effectiveTenantId,
      companyId: effectiveCompanyId,
      branchId: requestedBranchId,
      membership,
    },
  };
}

export function createAuthorizedScopeMiddleware(deps: {
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
  loadStore: () => MultiCompanyStore;
}) {
  return (requirement?: AuthzRequirement) => {
    return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
      const session = deps.requireMemberSession(req, res);
      if (!session) return;
      const requestedTenantId = sanitizeText(req.headers['x-tenant-id'] || req.query.tenantId || req.body?.tenantId || '', 64) || undefined;
      const requestedCompanyId = sanitizeText(req.headers['x-company-id'] || req.query.companyId || req.body?.companyId || '', 64) || undefined;
      const requestedBranchId = sanitizeText(req.headers['x-branch-id'] || req.query.branchId || req.body?.branchId || '', 64) || undefined;

      const evaluated = evaluateAuthorizedScope({
        store: deps.loadStore(),
        session: session.payload,
        requestedTenantId,
        requestedCompanyId,
        requestedBranchId,
        requirement,
      });
      if (!evaluated.ok) {
        sendApiError(req, res, evaluated.status, evaluated.code, evaluated.reason);
        return;
      }
      if (req.nexoContext) {
        req.nexoContext.actorId = session.payload.sub;
        req.nexoContext.tenantId = evaluated.scope.tenantId;
        req.nexoContext.companyId = evaluated.scope.companyId;
      }
      next();
    };
  };
}
