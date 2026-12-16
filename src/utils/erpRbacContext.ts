import {
  COMPANY_DEMO_ACCOUNTS,
  findCompanyAccountByIdentifier,
  findCompanyAccountByRoleId,
  type CompanyAccountRoleSpec,
} from '../data/erpCompanyOrgMatrix';
import type {
  ErpRbacResourceKey,
  ErpResourceCrudAction,
  ErpResourceCrudPerm,
  ErpRolePermissionMatrix,
  ErpSubModuleId,
  ErpSuiteState,
} from '../types/erpTypes';
import { getActiveMemberUser } from './memberAuth';
import { resolveResourcePermissions } from './erpRbacPermissions';

const STORAGE_KEY = 'nexo_erp_demo_role_id_v1';
const listeners = new Set<() => void>();

export function getActiveDemoRoleId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(STORAGE_KEY) || null;
  } catch {
    return null;
  }
}

export function setActiveDemoRoleId(roleId: string | null): void {
  if (typeof window !== 'undefined') {
    try {
      if (roleId) {
        window.sessionStorage.setItem(STORAGE_KEY, roleId);
      } else {
        window.sessionStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }
  listeners.forEach((fn) => fn());
}

export function subscribeDemoRoleChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface EffectiveErpRbac {
  roleId: string;
  roleName: string;
  departmentName: string;
  isDemoImpersonating: boolean;
  accountSpec?: CompanyAccountRoleSpec;
  canViewCostAndMargin: boolean;
  canApproveOrders: boolean;
  canClosePeriod: boolean;
  canExportExcel: boolean;
  canManagePricing: boolean;
  canRecallLots: boolean;
  canOverrideGuardrail: boolean;
  canIssueVatInvoice: boolean;
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canEditSystemConfig: boolean;
  canDeleteSystemConfig: boolean;
  approvalLimitVnd: number;
  allowedBranchScope: string;
  allowedModules: ErpSubModuleId[] | ['ALL'];
  resourcePermissions: Record<ErpRbacResourceKey, ErpResourceCrudPerm>;
}

export function deriveRoleEditDeleteDefaults(
  roleId: string,
  flags: {
    canManagePricing: boolean;
    canClosePeriod: boolean;
    canOverrideGuardrail: boolean;
    canEditProducts?: boolean;
    canDeleteProducts?: boolean;
    canEditSystemConfig?: boolean;
    canDeleteSystemConfig?: boolean;
  }
): {
  canEditProducts: boolean;
  canDeleteProducts: boolean;
  canEditSystemConfig: boolean;
  canDeleteSystemConfig: boolean;
} {
  const id = String(roleId || '').toLowerCase();
  const isExecutiveOrAdmin = [
    'ceo',
    'bod_member',
    'system_admin',
    'it_admin',
    'erp_admin',
    'coo',
  ].includes(id);

  const canEditProducts =
    typeof flags.canEditProducts === 'boolean'
      ? flags.canEditProducts
      : isExecutiveOrAdmin ||
        flags.canManagePricing ||
        flags.canOverrideGuardrail ||
        [
          'cmo',
          'cco',
          'sales_director',
          'supply_chain_director',
          'trade_manager',
          'trade_marketing_manager',
          'branding_manager',
          'brand_manager',
          'procurement_manager',
          'store_operations_manager',
          'fnb_operations_manager',
        ].includes(id);

  const canDeleteProducts =
    typeof flags.canDeleteProducts === 'boolean'
      ? flags.canDeleteProducts
      : isExecutiveOrAdmin ||
        flags.canOverrideGuardrail ||
        ['cfo', 'cco', 'sales_director', 'supply_chain_director'].includes(id);

  const canEditSystemConfig =
    typeof flags.canEditSystemConfig === 'boolean'
      ? flags.canEditSystemConfig
      : isExecutiveOrAdmin ||
        flags.canOverrideGuardrail ||
        flags.canClosePeriod ||
        ['cfo', 'hr_director', 'hr_manager', 'chief_accountant', 'supply_chain_director'].includes(id);

  const canDeleteSystemConfig =
    typeof flags.canDeleteSystemConfig === 'boolean'
      ? flags.canDeleteSystemConfig
      : isExecutiveOrAdmin || flags.canOverrideGuardrail;

  return {
    canEditProducts,
    canDeleteProducts,
    canEditSystemConfig,
    canDeleteSystemConfig,
  };
}

export function resolveEffectiveErpRbac(
  state: ErpSuiteState | null | undefined,
  baseIsManager: boolean
): EffectiveErpRbac {
  const demoRoleId = getActiveDemoRoleId();
  const activeUser = getActiveMemberUser();

  // 1. If a manager/admin explicitly picked a Demo Role to simulate, use that role
  let resolvedRoleId: string | null = baseIsManager ? demoRoleId : null;
  const isDemoImpersonating = Boolean(baseIsManager && demoRoleId);

  // 2. Otherwise check if the logged-in member matches one of the 46 company accounts
  if (!resolvedRoleId && activeUser) {
    const matched =
      findCompanyAccountByIdentifier(activeUser.email) ||
      findCompanyAccountByIdentifier(activeUser.username);
    if (matched) {
      resolvedRoleId = matched.roleId;
    }
  }

  // 3. Fallback: CEO/Admin full access for manager, or Sales Executive baseline for generic member
  const fallbackSpec =
    findCompanyAccountByRoleId(resolvedRoleId) ||
    (baseIsManager ? COMPANY_DEMO_ACCOUNTS[0] : findCompanyAccountByRoleId('sales_executive')!);

  // 4. Overlay live state.rolePermissions edits so toggling checkboxes in RBAC Matrix takes effect immediately!
  const liveMatrix: ErpRolePermissionMatrix | undefined = (state?.rolePermissions || []).find(
    (r) => r.roleId === fallbackSpec.roleId
  );

  const canClosePeriod = liveMatrix ? liveMatrix.canClosePeriod : fallbackSpec.canClosePeriod;
  const canManagePricing = liveMatrix ? liveMatrix.canManagePricing : fallbackSpec.canManagePricing;
  const canOverrideGuardrail = liveMatrix
    ? liveMatrix.canOverrideGuardrail
    : fallbackSpec.canOverrideGuardrail;

  const mergedRole = {
    roleId: fallbackSpec.roleId,
    departmentId: liveMatrix?.departmentId || fallbackSpec.departmentId,
    canApproveOrders: liveMatrix ? liveMatrix.canApproveOrders : fallbackSpec.canApproveOrders,
    canClosePeriod,
    canManagePricing,
    canOverrideGuardrail,
    allowedModules: liveMatrix?.allowedModules || fallbackSpec.allowedModules,
    resourcePermissions: liveMatrix?.resourcePermissions,
  };

  const editDelete = deriveRoleEditDeleteDefaults(fallbackSpec.roleId, {
    canManagePricing,
    canClosePeriod,
    canOverrideGuardrail,
    canEditProducts: liveMatrix?.canEditProducts,
    canDeleteProducts: liveMatrix?.canDeleteProducts,
    canEditSystemConfig: liveMatrix?.canEditSystemConfig,
    canDeleteSystemConfig: liveMatrix?.canDeleteSystemConfig,
  });

  return {
    roleId: fallbackSpec.roleId,
    roleName: liveMatrix?.roleName || fallbackSpec.titleVi,
    departmentName: liveMatrix?.departmentName || fallbackSpec.departmentName,
    isDemoImpersonating,
    accountSpec: fallbackSpec,
    canViewCostAndMargin: liveMatrix ? liveMatrix.canViewCostAndMargin : fallbackSpec.canViewCostAndMargin,
    canApproveOrders: mergedRole.canApproveOrders,
    canClosePeriod: mergedRole.canClosePeriod,
    canExportExcel: liveMatrix ? liveMatrix.canExportExcel : fallbackSpec.canExportExcel,
    canManagePricing: mergedRole.canManagePricing,
    canRecallLots: liveMatrix ? liveMatrix.canRecallLots : fallbackSpec.canRecallLots,
    canOverrideGuardrail: mergedRole.canOverrideGuardrail,
    canIssueVatInvoice: liveMatrix?.canIssueVatInvoice ?? fallbackSpec.canIssueVatInvoice,
    canEditProducts: editDelete.canEditProducts,
    canDeleteProducts: editDelete.canDeleteProducts,
    canEditSystemConfig: editDelete.canEditSystemConfig,
    canDeleteSystemConfig: editDelete.canDeleteSystemConfig,
    approvalLimitVnd: liveMatrix?.approvalLimitVnd ?? fallbackSpec.approvalLimitVnd,
    allowedBranchScope: liveMatrix?.allowedBranchScope || fallbackSpec.allowedBranchScope,
    allowedModules: mergedRole.allowedModules,
    resourcePermissions: resolveResourcePermissions(mergedRole),
  };
}

export function canRbacAction(
  rbac: EffectiveErpRbac | null | undefined,
  resource: ErpRbacResourceKey,
  action: ErpResourceCrudAction
): boolean {
  if (!rbac) return true;
  return Boolean(rbac.resourcePermissions?.[resource]?.[action]);
}

/**
 * Everyday company-wide modules available to EVERY employee regardless of department
 * (Leave/HRM self-service, Internal Chat & Video, Approvals, e-Sign, Knowledge & LMS,
 * Events & Surveys, Shared Docs/Sheets, Shift Planning & Referrals, Timesheet).
 */
export const UNIVERSAL_EMPLOYEE_MODULES: ErpSubModuleId[] = [
  'hrm_suite',
  'discuss',
  'approvals',
  'esign',
  'knowledge_lms',
  'events_surveys',
  'docs_sheets_esg',
  'planning_referrals',
  'timesheet_budget',
];

export function isUniversalEmployeeModule(moduleId: ErpSubModuleId): boolean {
  return UNIVERSAL_EMPLOYEE_MODULES.includes(moduleId);
}

export function isModuleAllowedForRbac(rbac: EffectiveErpRbac, moduleId: ErpSubModuleId): boolean {
  if (UNIVERSAL_EMPLOYEE_MODULES.includes(moduleId)) return true;
  if (!rbac.allowedModules || rbac.allowedModules.length === 0) return true;
  if ((rbac.allowedModules as string[]).includes('ALL')) return true;
  return (rbac.allowedModules as ErpSubModuleId[]).includes(moduleId);
}
