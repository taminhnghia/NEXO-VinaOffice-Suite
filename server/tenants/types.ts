export type OrgCompanyRole =
  | 'group_ceo'
  | 'company_ceo'
  | 'finance_controller'
  | 'sales_lead'
  | 'purchasing_lead'
  | 'warehouse_lead'
  | 'production_lead'
  | 'hr_lead'
  | 'office_staff'
  | 'system_admin';

export type ConsolidationBasis = 'MANAGEMENT_AGGREGATION';

export interface TenantRecord {
  tenantId: string;
  tenantCode: string;
  name: string;
  planId: 'starter' | 'growth' | 'enterprise';
  status: 'trial' | 'active' | 'suspended';
  maxUsers: number;
  maxCompanies: number;
  maxBranches: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  ownerUserId: string;
}

export interface GroupRecord {
  groupId: string;
  tenantId: string;
  code: string;
  name: string;
  reportingCurrency: string;
  fxPolicy: 'closing_rate' | 'average_period_rate' | 'transaction_date_rate';
  consolidationNote: string;
  createdAt: string;
}

export interface CompanyRecord {
  companyId: string;
  tenantId: string;
  groupId: string;
  code: string;
  legalName: string;
  taxCode: string;
  baseCurrency: string;
  country: string;
  isParent: boolean;
  status: 'active' | 'inactive';
  createdAt: string;
  updatedAt: string;
}

export interface BranchRecord {
  branchId: string;
  tenantId: string;
  groupId: string;
  companyId: string;
  code: string;
  name: string;
  city: string;
  address: string;
  type: 'hq' | 'branch' | 'store' | 'factory';
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface DepartmentRecord {
  departmentId: string;
  tenantId: string;
  companyId: string;
  branchId?: string;
  code: string;
  name: string;
  costCenterCode: string;
  managerUserId?: string;
  createdAt: string;
}

export interface CostCenterRecord {
  costCenterId: string;
  tenantId: string;
  companyId: string;
  departmentId?: string;
  code: string;
  name: string;
  budgetMonthlyVnd: number;
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface WarehouseOrgRecord {
  warehouseId: string;
  tenantId: string;
  companyId: string;
  branchId?: string;
  code: string;
  name: string;
  type: 'central' | 'branch' | 'cold' | 'transit' | '3pl';
  status: 'active' | 'inactive';
  createdAt: string;
}

export interface UserCompanyMembership {
  membershipId: string;
  userId: string;
  userEmail: string;
  userName: string;
  tenantId: string;
  groupId: string;
  companyId: string;
  branchIds: string[];
  departmentId?: string;
  role: OrgCompanyRole;
  canViewFinancials: boolean;
  canViewCostPrice: boolean;
  canViewCustomerPii: boolean;
  canApproveFinance: boolean;
  isPlatformAdmin: boolean;
  status: 'invited' | 'active' | 'suspended' | 'revoked';
  invitedBy?: string;
  activatedAt?: string;
  suspendedAt?: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntercompanyTransaction {
  id: string;
  tenantId: string;
  groupId: string;
  period: string; // YYYY-MM
  docNumber: string;
  type: 'intercompany_sale' | 'intercompany_purchase' | 'intercompany_loan' | 'shared_service';
  fromCompanyId: string;
  toCompanyId: string;
  amount: number;
  currency: string;
  fxRateToReporting: number;
  reportingAmount: number;
  arApStatus: 'open' | 'matched' | 'disputed' | 'eliminated';
  linkedSourceRef?: string;
  note?: string;
  createdBy: string;
  createdAt: string;
  eliminatedAt?: string;
}

export interface EliminationEntry {
  id: string;
  tenantId: string;
  groupId: string;
  period: string; // YYYY-MM
  code: string;
  intercompanyTxnId: string;
  description: string;
  debitAccount: string;
  creditAccount: string;
  amountReporting: number;
  currency: string;
  status: 'draft' | 'posted' | 'reversed';
  createdBy: string;
  createdAt: string;
}

export interface ConsolidationPeriod {
  id: string;
  tenantId: string;
  groupId: string;
  period: string; // YYYY-MM
  basis: ConsolidationBasis;
  statutoryCompliant: false;
  fxPolicy: 'closing_rate' | 'average_period_rate' | 'transaction_date_rate';
  fxRates: Record<string, number>;
  status: 'open' | 'reviewing' | 'closed';
  closedBy?: string;
  closedAt?: string;
  updatedAt: string;
}

export interface MultiCompanyStore {
  schemaVersion: number;
  tenants: TenantRecord[];
  groups: GroupRecord[];
  companies: CompanyRecord[];
  branches: BranchRecord[];
  departments: DepartmentRecord[];
  costCenters: CostCenterRecord[];
  warehouses: WarehouseOrgRecord[];
  memberships: UserCompanyMembership[];
  intercompanyTxns: IntercompanyTransaction[];
  eliminationEntries: EliminationEntry[];
  consolidationPeriods: ConsolidationPeriod[];
  auditLogs: Array<{
    id: string;
    tenantId: string;
    companyId?: string;
    actorId: string;
    actorName: string;
    action: string;
    targetType: string;
    targetId: string;
    summary: string;
    timestamp: string;
  }>;
}

export interface SessionIdentity {
  sub: string;
  email?: string;
  fullName?: string;
  username?: string;
  role: 'manager' | 'staff';
  isSuperAdmin?: boolean;
}
