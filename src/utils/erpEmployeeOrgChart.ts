import type { ErpEmployeeProfile } from '../types/erpTypes';

export const ERP_OPEN_EMPLOYEE_PROFILE_EVENT = 'nexo:erp-open-employee-profile';

export interface OpenEmployeeProfileQuery {
  id?: string;
  employeeCode?: string;
  name?: string;
  email?: string;
  username?: string;
  roleId?: string;
  focusOrgChart?: boolean;
}

export function openEmployeeProfileModal(query: OpenEmployeeProfileQuery): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<OpenEmployeeProfileQuery>(ERP_OPEN_EMPLOYEE_PROFILE_EVENT, {
      detail: query,
    })
  );
}

function normalizeVn(raw?: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractParenToken(raw?: string): string {
  const m = String(raw || '').match(/\(([^)]+)\)/);
  return m ? normalizeVn(m[1]) : '';
}

export function getInitials(fullName?: string): string {
  const parts = String(fullName || 'NV')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'NV';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Resolves an employee profile by ID, code, username, email, roleId, or full/partial name.
 */
export function resolveEmployeeProfile(
  profiles: ErpEmployeeProfile[],
  query: OpenEmployeeProfileQuery
): ErpEmployeeProfile | null {
  if (!profiles.length) return null;

  if (query.id) {
    const hit = profiles.find((p) => p.id === query.id);
    if (hit) return hit;
  }
  if (query.employeeCode) {
    const code = query.employeeCode.trim().toLowerCase();
    const hit = profiles.find((p) => p.employeeCode.toLowerCase() === code);
    if (hit) return hit;
  }
  if (query.roleId) {
    const hit = profiles.find((p) => p.rbacRoleId === query.roleId);
    if (hit) return hit;
  }
  if (query.username) {
    const u = query.username.trim().toLowerCase();
    const hit = profiles.find((p) => (p.linkedUsername || '').toLowerCase() === u);
    if (hit) return hit;
  }
  if (query.email) {
    const em = query.email.trim().toLowerCase();
    const hit = profiles.find((p) => p.workEmail.toLowerCase() === em);
    if (hit) return hit;
  }
  if (query.name) {
    const rawName = query.name.trim();
    const qNorm = normalizeVn(rawName);
    const qBeforeParen = normalizeVn(rawName.split('(')[0]);
    const qParen = extractParenToken(rawName);

    // 1. Exact fullName match
    const exactName = profiles.find(
      (p) => normalizeVn(p.fullName) === qNorm || (qBeforeParen && normalizeVn(p.fullName) === qBeforeParen)
    );
    if (exactName) return exactName;

    // 2. Exact jobTitle match
    const exactTitle = profiles.find((p) => normalizeVn(p.jobTitle) === qNorm);
    if (exactTitle) return exactTitle;

    // 3. Acronym inside parentheses match e.g. (CEO), (CFO), (RSM), (ASM), (BOD)
    if (qParen && qParen.length >= 2) {
      const parenHit = profiles.find((p) => {
        const pParen = extractParenToken(p.jobTitle);
        return pParen === qParen || normalizeVn(p.rbacRoleId || '') === qParen;
      });
      if (parenHit) return parenHit;
    }

    // 4. Partial fullName or jobTitle inclusion
    const partialHit = profiles.find((p) => {
      const pName = normalizeVn(p.fullName);
      const pTitle = normalizeVn(p.jobTitle);
      return (
        (qBeforeParen.length >= 3 && (pName.includes(qBeforeParen) || qBeforeParen.includes(pName))) ||
        (qNorm.length >= 4 && (pTitle.includes(qNorm) || qNorm.includes(pTitle)))
      );
    });
    if (partialHit) return partialHit;
  }

  return null;
}

/**
 * Resolves the direct manager profile for a given employee based on `managerId` or `managerName`.
 */
export function resolveEmployeeManager(
  profiles: ErpEmployeeProfile[],
  employee: ErpEmployeeProfile
): ErpEmployeeProfile | null {
  const rawMgr = (employee.managerName || '').trim();
  if (!rawMgr) return null;

  const normMgr = normalizeVn(rawMgr);
  // Top shareholder level has no employee card above BOD
  if (normMgr.includes('co dong') || normMgr === 'dai hoi dong co dong') {
    return null;
  }

  const candidate = resolveEmployeeProfile(
    profiles.filter((p) => p.id !== employee.id),
    { name: rawMgr }
  );
  return candidate;
}

export interface EmployeeOrgTreeNode {
  employee: ErpEmployeeProfile;
  children: EmployeeOrgTreeNode[];
  totalSubordinates: number;
}

export interface EmployeeOrgRelations {
  ancestors: ErpEmployeeProfile[]; // ordered top-down: [BOD, CEO, ..., DirectManager]
  directManager: ErpEmployeeProfile | null;
  peers: ErpEmployeeProfile[];
  directReports: Array<{
    employee: ErpEmployeeProfile;
    totalSubordinates: number;
    directChildren: ErpEmployeeProfile[];
  }>;
  totalSubordinates: number;
}

/**
 * Builds parent -> children adjacency map across all employee profiles (cycle-safe).
 */
export function buildOrgAdjacency(profiles: ErpEmployeeProfile[]): {
  managerByEmpId: Map<string, ErpEmployeeProfile | null>;
  childrenByEmpId: Map<string, ErpEmployeeProfile[]>;
  subCountByEmpId: Map<string, number>;
  roots: ErpEmployeeProfile[];
} {
  const managerByEmpId = new Map<string, ErpEmployeeProfile | null>();
  const childrenByEmpId = new Map<string, ErpEmployeeProfile[]>();

  for (const p of profiles) {
    childrenByEmpId.set(p.id, []);
  }

  for (const p of profiles) {
    const mgr = resolveEmployeeManager(profiles, p);
    managerByEmpId.set(p.id, mgr);
  }

  // Break any accidental cycles before attaching children
  for (const p of profiles) {
    const mgr = managerByEmpId.get(p.id);
    if (!mgr) continue;
    let cursor: ErpEmployeeProfile | null = mgr;
    let isCycle = false;
    const seen = new Set<string>([p.id]);
    while (cursor) {
      if (seen.has(cursor.id)) {
        isCycle = true;
        break;
      }
      seen.add(cursor.id);
      cursor = managerByEmpId.get(cursor.id) || null;
    }
    if (isCycle) {
      managerByEmpId.set(p.id, null);
    } else {
      const list = childrenByEmpId.get(mgr.id) || [];
      list.push(p);
      childrenByEmpId.set(mgr.id, list);
    }
  }

  const subCountByEmpId = new Map<string, number>();
  const computeCount = (id: string, stack = new Set<string>()): number => {
    if (subCountByEmpId.has(id)) return subCountByEmpId.get(id)!;
    if (stack.has(id)) return 0;
    stack.add(id);
    const kids = childrenByEmpId.get(id) || [];
    let total = kids.length;
    for (const k of kids) {
      total += computeCount(k.id, stack);
    }
    subCountByEmpId.set(id, total);
    return total;
  };

  for (const p of profiles) {
    computeCount(p.id);
  }

  const roots = profiles.filter((p) => !managerByEmpId.get(p.id));
  return { managerByEmpId, childrenByEmpId, subCountByEmpId, roots };
}

export function resolveEmployeeOrgRelations(
  profiles: ErpEmployeeProfile[],
  target: ErpEmployeeProfile
): EmployeeOrgRelations {
  const { managerByEmpId, childrenByEmpId, subCountByEmpId } = buildOrgAdjacency(profiles);

  // Build ancestor chain top-down
  const ancestors: ErpEmployeeProfile[] = [];
  let cursor = managerByEmpId.get(target.id) || null;
  const seen = new Set<string>([target.id]);
  while (cursor && !seen.has(cursor.id)) {
    ancestors.unshift(cursor);
    seen.add(cursor.id);
    cursor = managerByEmpId.get(cursor.id) || null;
  }

  const directManager = ancestors.length > 0 ? ancestors[ancestors.length - 1] : null;

  const peers = directManager
    ? (childrenByEmpId.get(directManager.id) || []).filter((p) => p.id !== target.id)
    : [];

  const directKids = childrenByEmpId.get(target.id) || [];
  const directReports = directKids.map((child) => ({
    employee: child,
    totalSubordinates: subCountByEmpId.get(child.id) || 0,
    directChildren: childrenByEmpId.get(child.id) || [],
  }));

  return {
    ancestors,
    directManager,
    peers,
    directReports,
    totalSubordinates: subCountByEmpId.get(target.id) || 0,
  };
}

export function buildCompanyOrgTree(profiles: ErpEmployeeProfile[]): EmployeeOrgTreeNode[] {
  const { childrenByEmpId, subCountByEmpId, roots } = buildOrgAdjacency(profiles);

  const buildNode = (emp: ErpEmployeeProfile, depth = 0): EmployeeOrgTreeNode => {
    const kids = depth < 8 ? childrenByEmpId.get(emp.id) || [] : [];
    return {
      employee: emp,
      totalSubordinates: subCountByEmpId.get(emp.id) || 0,
      children: kids.map((k) => buildNode(k, depth + 1)),
    };
  };

  return roots.map((r) => buildNode(r, 0));
}
