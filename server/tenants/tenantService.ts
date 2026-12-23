import crypto from 'crypto';
import type {
  CompanyRecord,
  EliminationEntry,
  IntercompanyTransaction,
  MultiCompanyStore,
  OrgCompanyRole,
  SessionIdentity,
  UserCompanyMembership,
} from './types.js';

export const ROLE_CAPABILITY_DEFAULTS: Record<
  OrgCompanyRole,
  {
    canViewFinancials: boolean;
    canViewCostPrice: boolean;
    canViewCustomerPii: boolean;
    canApproveFinance: boolean;
  }
> = {
  group_ceo: { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: true, canApproveFinance: true },
  company_ceo: { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: true, canApproveFinance: true },
  finance_controller: { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: false, canApproveFinance: true },
  sales_lead: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: true, canApproveFinance: false },
  purchasing_lead: { canViewFinancials: false, canViewCostPrice: true, canViewCustomerPii: false, canApproveFinance: false },
  warehouse_lead: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: false, canApproveFinance: false },
  production_lead: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: false, canApproveFinance: false },
  hr_lead: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: true, canApproveFinance: false },
  office_staff: { canViewFinancials: false, canViewCostPrice: false, canViewCustomerPii: false, canApproveFinance: false },
  system_admin: { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: true, canApproveFinance: true },
};

export function createEmptyMultiCompanyStore(): MultiCompanyStore {
  return {
    schemaVersion: 1,
    tenants: [],
    groups: [],
    companies: [],
    branches: [],
    departments: [],
    costCenters: [],
    warehouses: [],
    memberships: [],
    intercompanyTxns: [],
    eliminationEntries: [],
    consolidationPeriods: [],
    auditLogs: [],
  };
}

export function normalizeStore(raw: Partial<MultiCompanyStore> | null | undefined): MultiCompanyStore {
  const base = createEmptyMultiCompanyStore();
  if (!raw || typeof raw !== 'object') return base;
  return {
    schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1,
    tenants: Array.isArray(raw.tenants) ? raw.tenants : [],
    groups: Array.isArray(raw.groups) ? raw.groups : [],
    companies: Array.isArray(raw.companies) ? raw.companies : [],
    branches: Array.isArray(raw.branches) ? raw.branches : [],
    departments: Array.isArray(raw.departments) ? raw.departments : [],
    costCenters: Array.isArray(raw.costCenters) ? raw.costCenters : [],
    warehouses: Array.isArray(raw.warehouses) ? raw.warehouses : [],
    memberships: Array.isArray(raw.memberships) ? raw.memberships : [],
    intercompanyTxns: Array.isArray(raw.intercompanyTxns) ? raw.intercompanyTxns : [],
    eliminationEntries: Array.isArray(raw.eliminationEntries) ? raw.eliminationEntries : [],
    consolidationPeriods: Array.isArray(raw.consolidationPeriods) ? raw.consolidationPeriods : [],
    auditLogs: Array.isArray(raw.auditLogs) ? raw.auditLogs : [],
  };
}

export function appendTenantAudit(
  store: MultiCompanyStore,
  entry: Omit<MultiCompanyStore['auditLogs'][number], 'id' | 'timestamp'>
): void {
  store.auditLogs = [
    {
      ...entry,
      id: `mta_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      timestamp: new Date().toISOString(),
    },
    ...store.auditLogs,
  ].slice(0, 500);
}

/**
 * Authoritative server-side tenant & company scope resolver (V2.12.0 Hardened).
 * - Matches strictly by immutable userId (session.sub) — NEVER by email!
 * - Default-to-deny when a non-Super-Admin user has no active membership.
 * - Enforces tenant.status !== 'suspended' and company.status === 'active'.
 */
export function resolveAuthorizedMemberships(
  store: MultiCompanyStore,
  session: SessionIdentity
): UserCompanyMembership[] {
  const active = store.memberships.filter((m) => m.status === 'active');
  if (session.isSuperAdmin) {
    return active;
  }
  return active.filter((m) => m.userId === session.sub);
}

export function checkCompanyAccess(
  store: MultiCompanyStore,
  session: SessionIdentity,
  requestedTenantId?: string,
  requestedCompanyId?: string,
  opts?: { allowUnscopedEmpty?: boolean }
):
  | { allowed: true; memberships: UserCompanyMembership[]; tenantIds: Set<string>; companyIds: Set<string>; activeMembership?: UserCompanyMembership }
  | { allowed: false; reason: string; code: string } {
  const userMemberships = resolveAuthorizedMemberships(store, session);

  if (session.isSuperAdmin) {
    const allTenantIds = new Set(store.tenants.map((t) => t.tenantId));
    const allCompanyIds = new Set(store.companies.map((c) => c.companyId));
    if (requestedTenantId && store.tenants.length > 0 && !allTenantIds.has(requestedTenantId)) {
      return { allowed: false, code: 'TENANT_NOT_FOUND', reason: 'Không tìm thấy Tenant yêu cầu.' };
    }
    if (requestedCompanyId && store.companies.length > 0 && !allCompanyIds.has(requestedCompanyId)) {
      return { allowed: false, code: 'COMPANY_NOT_FOUND', reason: 'Không tìm thấy pháp nhân/công ty yêu cầu.' };
    }
    if (requestedTenantId && requestedCompanyId) {
      const comp = store.companies.find((c) => c.companyId === requestedCompanyId);
      if (comp && comp.tenantId !== requestedTenantId) {
        return { allowed: false, code: 'TENANT_COMPANY_MISMATCH', reason: 'Công ty không thuộc Tenant được chỉ định.' };
      }
    }
    return {
      allowed: true,
      memberships: userMemberships,
      tenantIds: allTenantIds,
      companyIds: allCompanyIds,
      activeMembership: requestedCompanyId
        ? userMemberships.find((m) => m.companyId === requestedCompanyId)
        : userMemberships[0],
    };
  }

  // Explicitly detect suspended or revoked memberships for informative denial
  if (userMemberships.length === 0) {
    if (opts?.allowUnscopedEmpty) {
      return {
        allowed: true,
        memberships: [],
        tenantIds: new Set(),
        companyIds: new Set(),
      };
    }
    const nonActive = store.memberships.find((m) => m.userId === session.sub);
    if (nonActive?.status === 'suspended') {
      return {
        allowed: false,
        code: 'MEMBERSHIP_SUSPENDED',
        reason: 'Từ chối truy cập: Quyền thành viên của tài khoản đang bị tạm ngưng.',
      };
    }
    if (nonActive?.status === 'revoked') {
      return {
        allowed: false,
        code: 'MEMBERSHIP_REVOKED',
        reason: 'Từ chối truy cập: Quyền thành viên của tài khoản đã bị thu hồi.',
      };
    }
    return {
      allowed: false,
      code: 'MEMBERSHIP_REQUIRED',
      reason: 'Từ chối truy cập mặc định: Tài khoản chưa có quyền thành viên hoạt động tại bất kỳ công ty nào.',
    };
  }

  const tenantIds = new Set(userMemberships.map((m) => m.tenantId));
  const companyIds = new Set(userMemberships.map((m) => m.companyId));

  if (requestedTenantId && !tenantIds.has(requestedTenantId)) {
    return {
      allowed: false,
      code: 'TENANT_ACCESS_DENIED',
      reason: 'Từ chối truy cập: Tài khoản không có quyền thành viên trên Tenant này.',
    };
  }

  if (requestedCompanyId && !companyIds.has(requestedCompanyId)) {
    return {
      allowed: false,
      code: 'COMPANY_ACCESS_DENIED',
      reason: 'Từ chối truy cập: Tài khoản chưa được phân quyền vào pháp nhân/công ty này.',
    };
  }

  const effectiveTenantId = requestedTenantId || userMemberships[0].tenantId;
  const effectiveCompanyId = requestedCompanyId || userMemberships[0].companyId;

  const tenantRec = store.tenants.find((t) => t.tenantId === effectiveTenantId);
  if (tenantRec && tenantRec.status === 'suspended') {
    return {
      allowed: false,
      code: 'TENANT_SUSPENDED',
      reason: 'Từ chối truy cập: Không gian Tenant hiện đang bị tạm khóa.',
    };
  }

  const companyRec = store.companies.find((c) => c.companyId === effectiveCompanyId);
  if (companyRec && companyRec.status !== 'active') {
    return {
      allowed: false,
      code: 'COMPANY_INACTIVE',
      reason: 'Từ chối truy cập: Pháp nhân/công ty hiện đã ngừng hoạt động.',
    };
  }

  if (requestedTenantId && requestedCompanyId) {
    const match = userMemberships.find(
      (m) => m.tenantId === requestedTenantId && m.companyId === requestedCompanyId
    );
    if (!match) {
      return {
        allowed: false,
        code: 'TENANT_COMPANY_MISMATCH',
        reason: 'Từ chối truy cập: Cặp tenantId / companyId không khớp quyền thành viên.',
      };
    }
    return { allowed: true, memberships: userMemberships, tenantIds, companyIds, activeMembership: match };
  }

  return {
    allowed: true,
    memberships: userMemberships,
    tenantIds,
    companyIds,
    activeMembership: userMemberships.find((m) => m.companyId === effectiveCompanyId) || userMemberships[0],
  };
}

export interface CompanyAggregationRow {
  companyId: string;
  code: string;
  legalName: string;
  baseCurrency: string;
  branchCount: number;
  departmentCount: number;
  warehouseCount: number;
  intercompanySalesOut: number;
  intercompanyPurchasesIn: number;
  openReceivables: number;
  openPayables: number;
}

export interface GroupControlTowerReport {
  basis: 'MANAGEMENT_AGGREGATION';
  statutoryCompliant: false;
  disclaimerVi: string;
  disclaimerEn: string;
  groupId: string;
  period: string;
  reportingCurrency: string;
  fxPolicy: string;
  companies: CompanyAggregationRow[];
  totals: {
    companyCount: number;
    branchCount: number;
    warehouseCount: number;
    grossIntercompanyVolume: number;
    eliminatedVolume: number;
    netUnreconciledIntercompany: number;
    openIntercompanyTxns: number;
    matchedIntercompanyTxns: number;
    disputedIntercompanyTxns: number;
    postedEliminationCount: number;
  };
  intercompanyTxns: IntercompanyTransaction[];
  eliminations: EliminationEntry[];
}

export function buildGroupControlTowerReport(
  store: MultiCompanyStore,
  groupId: string,
  period: string,
  allowedCompanyIds?: Set<string>
): GroupControlTowerReport {
  const group = store.groups.find((g) => g.groupId === groupId);
  const reportingCurrency = group?.reportingCurrency || 'VND';
  const fxPolicy = group?.fxPolicy || 'closing_rate';

  const groupCompanies: CompanyRecord[] = store.companies.filter(
    (c) => c.groupId === groupId && (!allowedCompanyIds || allowedCompanyIds.has(c.companyId))
  );
  const visibleCompanyIds = new Set(groupCompanies.map((c) => c.companyId));

  const txns = store.intercompanyTxns.filter(
    (t) =>
      t.groupId === groupId &&
      (!period || period === 'all' || t.period === period) &&
      (visibleCompanyIds.has(t.fromCompanyId) || visibleCompanyIds.has(t.toCompanyId))
  );
  const elims = store.eliminationEntries.filter(
    (e) => e.groupId === groupId && (!period || period === 'all' || e.period === period)
  );

  const companies: CompanyAggregationRow[] = groupCompanies.map((c) => {
    const outTxns = txns.filter((t) => t.fromCompanyId === c.companyId);
    const inTxns = txns.filter((t) => t.toCompanyId === c.companyId);
    return {
      companyId: c.companyId,
      code: c.code,
      legalName: c.legalName,
      baseCurrency: c.baseCurrency,
      branchCount: store.branches.filter((b) => b.companyId === c.companyId).length,
      departmentCount: store.departments.filter((d) => d.companyId === c.companyId).length,
      warehouseCount: store.warehouses.filter((w) => w.companyId === c.companyId).length,
      intercompanySalesOut: outTxns.reduce((s, t) => s + t.reportingAmount, 0),
      intercompanyPurchasesIn: inTxns.reduce((s, t) => s + t.reportingAmount, 0),
      openReceivables: outTxns
        .filter((t) => t.arApStatus === 'open' || t.arApStatus === 'disputed')
        .reduce((s, t) => s + t.reportingAmount, 0),
      openPayables: inTxns
        .filter((t) => t.arApStatus === 'open' || t.arApStatus === 'disputed')
        .reduce((s, t) => s + t.reportingAmount, 0),
    };
  });

  const grossIntercompanyVolume = txns.reduce((s, t) => s + t.reportingAmount, 0);
  const postedElims = elims.filter((e) => e.status === 'posted');
  const eliminatedVolume = postedElims.reduce((s, e) => s + e.amountReporting, 0);

  return {
    basis: 'MANAGEMENT_AGGREGATION',
    statutoryCompliant: false,
    disclaimerVi:
      'Báo cáo Tổng hợp Quản trị nội bộ (Management Aggregation). KHÔNG thay thế báo cáo tài chính hợp nhất theo luật định (VAS 25 / IFRS 10) nếu chưa được kiểm toán và đối chiếu kế toán.',
    disclaimerEn:
      'Internal Management Aggregation report. NOT a statutory consolidated financial statement (VAS 25 / IFRS 10) without audited accounting verification.',
    groupId,
    period,
    reportingCurrency,
    fxPolicy,
    companies,
    totals: {
      companyCount: companies.length,
      branchCount: companies.reduce((s, r) => s + r.branchCount, 0),
      warehouseCount: companies.reduce((s, r) => s + r.warehouseCount, 0),
      grossIntercompanyVolume,
      eliminatedVolume,
      netUnreconciledIntercompany: Math.max(0, grossIntercompanyVolume - eliminatedVolume),
      openIntercompanyTxns: txns.filter((t) => t.arApStatus === 'open').length,
      matchedIntercompanyTxns: txns.filter((t) => t.arApStatus === 'matched').length,
      disputedIntercompanyTxns: txns.filter((t) => t.arApStatus === 'disputed').length,
      postedEliminationCount: postedElims.length,
    },
    intercompanyTxns: txns,
    eliminations: elims,
  };
}

export function applyScopeMaskingForBridge<
  T extends {
    orders?: Array<Record<string, unknown>>;
    leads?: Array<Record<string, unknown>>;
    products?: Array<Record<string, unknown>>;
  }
>(
  payload: T,
  caps: {
    canViewFinancials: boolean;
    canViewCostPrice: boolean;
    canViewCustomerPii: boolean;
  }
): { masked: T; redactedFields: string[] } {
  const redacted = new Set<string>();
  const maskPhone = (v: unknown) => {
    const s = String(v || '');
    if (s.length <= 4) return s ? '****' : '';
    return `${'*'.repeat(Math.max(0, s.length - 3))}${s.slice(-3)}`;
  };
  const maskEmail = (v: unknown) => {
    const s = String(v || '');
    const at = s.indexOf('@');
    if (at <= 1) return s ? '***' : '';
    return `${s[0]}***${s.slice(at)}`;
  };

  const orders = Array.isArray(payload.orders)
    ? payload.orders.map((o) => {
        const copy = { ...o };
        if (!caps.canViewCustomerPii) {
          if ('customerPhone' in copy && copy.customerPhone) {
            copy.customerPhone = maskPhone(copy.customerPhone);
            redacted.add('orders.customerPhone');
          }
          if ('customerEmail' in copy && copy.customerEmail) {
            copy.customerEmail = maskEmail(copy.customerEmail);
            redacted.add('orders.customerEmail');
          }
        }
        if (!caps.canViewFinancials && 'totalAmount' in copy) {
          delete copy.totalAmount;
          redacted.add('orders.totalAmount');
        }
        return copy;
      })
    : undefined;

  const leads = Array.isArray(payload.leads)
    ? payload.leads.map((l) => {
        const copy = { ...l };
        if (!caps.canViewCustomerPii) {
          if ('phone' in copy && copy.phone) {
            copy.phone = maskPhone(copy.phone);
            redacted.add('leads.phone');
          }
          if ('email' in copy && copy.email) {
            copy.email = maskEmail(copy.email);
            redacted.add('leads.email');
          }
        }
        if (!caps.canViewFinancials && 'dealValue' in copy) {
          delete copy.dealValue;
          redacted.add('leads.dealValue');
        }
        return copy;
      })
    : undefined;

  const products = Array.isArray(payload.products)
    ? payload.products.map((p) => {
        const copy = { ...p };
        if (!caps.canViewCostPrice && 'costPrice' in copy) {
          delete copy.costPrice;
          redacted.add('products.costPrice');
        }
        return copy;
      })
    : undefined;

  return {
    masked: {
      ...payload,
      ...(orders ? { orders } : {}),
      ...(leads ? { leads } : {}),
      ...(products ? { products } : {}),
    },
    redactedFields: Array.from(redacted),
  };
}
