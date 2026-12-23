import crypto from 'crypto';
import type express from 'express';
import {
  isValidEntityId,
  logStructured,
  parseNonNegativeNumber,
  sanitizeText,
  sendApiError,
} from '../middleware/requestContext.js';
import { encryptTenantBackup, getBackupEncryptionSecret } from '../persistence/backupService.js';
import {
  appendTenantAudit,
  applyScopeMaskingForBridge,
  buildGroupControlTowerReport,
  checkCompanyAccess,
  createEmptyMultiCompanyStore,
  normalizeStore,
  resolveAuthorizedMemberships,
  ROLE_CAPABILITY_DEFAULTS,
} from './tenantService.js';
import {
  executeOwnerIdMigration,
  planOwnerIdToMultiCompanyMigration,
  rollbackOwnerIdMigration,
  type LegacyOwnerRecord,
  type MigrationBackupSnapshot,
} from './migration.js';
import type {
  BranchRecord,
  CompanyRecord,
  CostCenterRecord,
  DepartmentRecord,
  EliminationEntry,
  GroupRecord,
  IntercompanyTransaction,
  MultiCompanyStore,
  OrgCompanyRole,
  SessionIdentity,
  TenantRecord,
  UserCompanyMembership,
  WarehouseOrgRecord,
} from './types.js';

export interface TenantRoutesDeps {
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, value: unknown) => void;
  getStoreFilePath: () => string;
  getMigrationBackupsFilePath: () => string;
  getWorkspaceCrmFilePath: () => string;
  requireMemberSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: SessionIdentity } | null;
  requireManagerSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: SessionIdentity } | null;
}

const VALID_ROLES: OrgCompanyRole[] = [
  'group_ceo',
  'company_ceo',
  'finance_controller',
  'sales_lead',
  'purchasing_lead',
  'warehouse_lead',
  'production_lead',
  'hr_lead',
  'office_staff',
  'system_admin',
];

export function registerMultiCompanyRoutes(app: express.Express, deps: TenantRoutesDeps): void {
  const loadStore = (): MultiCompanyStore =>
    normalizeStore(deps.readJsonFile<Partial<MultiCompanyStore>>(deps.getStoreFilePath(), createEmptyMultiCompanyStore()));

  const saveStore = (store: MultiCompanyStore): void => {
    deps.writeJsonFile(deps.getStoreFilePath(), store);
  };

  // Get authorized org tree & active memberships for the current authenticated user
  app.get('/api/v2/org/context', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const store = loadStore();
    const requestedTenantId = sanitizeText(req.query.tenantId || req.headers['x-tenant-id'] || '', 64) || undefined;
    const requestedCompanyId = sanitizeText(req.query.companyId || req.headers['x-company-id'] || '', 64) || undefined;

    const access = checkCompanyAccess(store, session.payload, requestedTenantId, requestedCompanyId, {
      allowUnscopedEmpty: !requestedTenantId && !requestedCompanyId,
    });
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }

    const visibleTenants = session.payload.isSuperAdmin
      ? store.tenants
      : store.tenants.filter((t) => access.tenantIds.has(t.tenantId));
    const visibleCompanies = session.payload.isSuperAdmin
      ? store.companies
      : store.companies.filter((c) => access.companyIds.has(c.companyId));
    const visibleCompanyIds = new Set(visibleCompanies.map((c) => c.companyId));
    const visibleGroupIds = new Set(visibleCompanies.map((c) => c.groupId));
    const visibleGroups = session.payload.isSuperAdmin
      ? store.groups
      : store.groups.filter((g) => visibleGroupIds.has(g.groupId));

    const activeCompanyId =
      requestedCompanyId && visibleCompanyIds.has(requestedCompanyId)
        ? requestedCompanyId
        : visibleCompanies[0]?.companyId || null;

    res.json({
      ok: true,
      requestId: req.nexoContext?.requestId,
      user: {
        userId: session.payload.sub,
        email: session.payload.email || '',
        fullName: session.payload.fullName || session.payload.username || '',
        isSuperAdmin: Boolean(session.payload.isSuperAdmin),
      },
      activeCompanyId,
      tenants: visibleTenants,
      groups: visibleGroups,
      companies: visibleCompanies,
      branches: store.branches.filter((b) => visibleCompanyIds.has(b.companyId)),
      departments: store.departments.filter((d) => visibleCompanyIds.has(d.companyId)),
      costCenters: store.costCenters.filter((cc) => visibleCompanyIds.has(cc.companyId)),
      warehouses: store.warehouses.filter((w) => visibleCompanyIds.has(w.companyId)),
      memberships: access.memberships,
    });
  });

  // Create Tenant + initial Group + optional parent Company (Super Admin only)
  app.post('/api/v2/tenants', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    if (!session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Quản trị viên nền tảng mới có quyền tạo Tenant mới.');
      return;
    }
    const body = req.body ?? {};
    const name = sanitizeText(body.name, 160);
    const rawCode = sanitizeText(body.tenantCode, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (name.length < 2) {
      sendApiError(req, res, 400, 'INVALID_NAME', 'Tên Tenant phải có ít nhất 2 ký tự.');
      return;
    }
    const store = loadStore();
    const tenantCode = rawCode.length >= 2 ? rawCode : `TN-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    if (store.tenants.some((t) => t.tenantCode === tenantCode)) {
      sendApiError(req, res, 409, 'DUPLICATE_TENANT_CODE', `Mã Tenant ${tenantCode} đã tồn tại.`);
      return;
    }
    const planId: TenantRecord['planId'] =
      body.planId === 'starter' || body.planId === 'enterprise' ? body.planId : 'growth';
    const limits =
      planId === 'starter'
        ? { maxUsers: 10, maxCompanies: 1, maxBranches: 1 }
        : planId === 'enterprise'
          ? { maxUsers: 500, maxCompanies: 20, maxBranches: 50 }
          : { maxUsers: 35, maxCompanies: 5, maxBranches: 5 };
    const now = new Date().toISOString();
    const tenantId = `tn_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
    const tenant: TenantRecord = {
      tenantId,
      tenantCode,
      name,
      planId,
      status: body.status === 'active' ? 'active' : 'trial',
      ...limits,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(Date.now() + (body.status === 'active' ? 365 : 14) * 86400_000).toISOString(),
      ownerUserId: session.payload.sub,
    };

    const groupId = `grp_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`;
    const group: GroupRecord = {
      groupId,
      tenantId,
      code: `${tenantCode}-GRP`,
      name: sanitizeText(body.groupName, 160) || `Tập đoàn ${name}`,
      reportingCurrency: sanitizeText(body.reportingCurrency, 6).toUpperCase() || 'VND',
      fxPolicy: 'closing_rate',
      consolidationNote: 'Báo cáo tổng hợp quản trị nội bộ (Management Aggregation).',
      createdAt: now,
    };

    store.tenants.unshift(tenant);
    store.groups.unshift(group);
    appendTenantAudit(store, {
      tenantId,
      actorId: session.payload.sub,
      actorName: session.payload.fullName || session.payload.email || 'Admin',
      action: 'tenant.created',
      targetType: 'tenant',
      targetId: tenantId,
      summary: `Khởi tạo Tenant ${tenant.tenantCode} (${tenant.name}) kèm Group ${group.code}`,
    });
    saveStore(store);
    logStructured('info', 'tenant.created', { requestId: req.nexoContext?.requestId, tenantId, tenantCode });
    res.status(201).json({ ok: true, tenant, group });
  });

  // Create legal entity / Company under an authorized Tenant & Group
  app.post('/api/v2/org/companies', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const tenantId = sanitizeText(body.tenantId, 64);
    const groupId = sanitizeText(body.groupId, 64);
    const legalName = sanitizeText(body.legalName, 180);
    const code = sanitizeText(body.code, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!isValidEntityId(tenantId) || !isValidEntityId(groupId) || legalName.length < 2 || code.length < 2) {
      sendApiError(req, res, 400, 'INVALID_COMPANY_PAYLOAD', 'Thiếu tenantId, groupId, mã công ty hoặc tên pháp nhân.');
      return;
    }
    const store = loadStore();
    const access = checkCompanyAccess(store, session.payload, tenantId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const tenant = store.tenants.find((t) => t.tenantId === tenantId);
    const group = store.groups.find((g) => g.groupId === groupId && g.tenantId === tenantId);
    if (!tenant || !group) {
      sendApiError(req, res, 404, 'TENANT_OR_GROUP_NOT_FOUND', 'Không tìm thấy Tenant hoặc Tập đoàn tương ứng.');
      return;
    }
    const existingCount = store.companies.filter((c) => c.tenantId === tenantId).length;
    if (existingCount >= tenant.maxCompanies) {
      sendApiError(
        req,
        res,
        403,
        'COMPANY_QUOTA_EXCEEDED',
        `Gói ${tenant.planId.toUpperCase()} chỉ cho phép tối đa ${tenant.maxCompanies} pháp nhân.`
      );
      return;
    }
    if (store.companies.some((c) => c.tenantId === tenantId && c.code === code)) {
      sendApiError(req, res, 409, 'DUPLICATE_COMPANY_CODE', `Mã công ty ${code} đã tồn tại trong Tenant này.`);
      return;
    }
    const now = new Date().toISOString();
    const company: CompanyRecord = {
      companyId: `cmp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId,
      groupId,
      code,
      legalName,
      taxCode: sanitizeText(body.taxCode, 24).replace(/[^\d-]/g, ''),
      baseCurrency: sanitizeText(body.baseCurrency, 6).toUpperCase() || 'VND',
      country: sanitizeText(body.country, 4).toUpperCase() || 'VN',
      isParent: Boolean(body.isParent),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    store.companies.unshift(company);

    // Ensure creator gets membership to the new company
    const creatorMembership: UserCompanyMembership = {
      membershipId: `mem_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      userId: session.payload.sub,
      userEmail: (session.payload.email || '').toLowerCase(),
      userName: session.payload.fullName || session.payload.username || 'Admin',
      tenantId,
      groupId,
      companyId: company.companyId,
      branchIds: [],
      role: session.payload.isSuperAdmin ? 'group_ceo' : 'company_ceo',
      ...ROLE_CAPABILITY_DEFAULTS[session.payload.isSuperAdmin ? 'group_ceo' : 'company_ceo'],
      isPlatformAdmin: Boolean(session.payload.isSuperAdmin),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    store.memberships.unshift(creatorMembership);

    appendTenantAudit(store, {
      tenantId,
      companyId: company.companyId,
      actorId: session.payload.sub,
      actorName: creatorMembership.userName,
      action: 'company.created',
      targetType: 'company',
      targetId: company.companyId,
      summary: `Thêm pháp nhân ${company.code} - ${company.legalName}`,
    });
    saveStore(store);
    res.status(201).json({ ok: true, company, membership: creatorMembership });
  });

  // Create Branch / Department / Cost Center / Warehouse inside an authorized company
  app.post('/api/v2/org/units', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const kind = String(body.kind || '');
    const companyId = sanitizeText(body.companyId, 64);
    const name = sanitizeText(body.name, 140);
    const code = sanitizeText(body.code, 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!isValidEntityId(companyId) || name.length < 2 || code.length < 2) {
      sendApiError(req, res, 400, 'INVALID_UNIT_PAYLOAD', 'Thiếu companyId, mã hoặc tên đơn vị.');
      return;
    }
    const store = loadStore();
    const company = store.companies.find((c) => c.companyId === companyId);
    if (!company) {
      sendApiError(req, res, 404, 'COMPANY_NOT_FOUND', 'Không tìm thấy pháp nhân.');
      return;
    }
    const access = checkCompanyAccess(store, session.payload, company.tenantId, company.companyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const now = new Date().toISOString();
    if (kind === 'branch') {
      const tenant = store.tenants.find((t) => t.tenantId === company.tenantId);
      const count = store.branches.filter((b) => b.tenantId === company.tenantId).length;
      if (tenant && count >= tenant.maxBranches) {
        sendApiError(req, res, 403, 'BRANCH_QUOTA_EXCEEDED', `Vượt giới hạn ${tenant.maxBranches} chi nhánh của gói.`);
        return;
      }
      const record: BranchRecord = {
        branchId: `br_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        tenantId: company.tenantId,
        groupId: company.groupId,
        companyId,
        code,
        name,
        city: sanitizeText(body.city, 80),
        address: sanitizeText(body.address, 220),
        type: body.type === 'hq' || body.type === 'store' || body.type === 'factory' ? body.type : 'branch',
        status: 'active',
        createdAt: now,
      };
      store.branches.unshift(record);
      saveStore(store);
      res.status(201).json({ ok: true, kind, unit: record });
      return;
    }
    if (kind === 'department') {
      const record: DepartmentRecord = {
        departmentId: `dep_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        tenantId: company.tenantId,
        companyId,
        branchId: sanitizeText(body.branchId, 64) || undefined,
        code,
        name,
        costCenterCode: sanitizeText(body.costCenterCode, 24) || `CC-${code}`,
        createdAt: now,
      };
      store.departments.unshift(record);
      saveStore(store);
      res.status(201).json({ ok: true, kind, unit: record });
      return;
    }
    if (kind === 'cost_center') {
      const budget = parseNonNegativeNumber(body.budgetMonthlyVnd, 0);
      const record: CostCenterRecord = {
        costCenterId: `cc_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        tenantId: company.tenantId,
        companyId,
        departmentId: sanitizeText(body.departmentId, 64) || undefined,
        code,
        name,
        budgetMonthlyVnd: Math.round(budget),
        status: 'active',
        createdAt: now,
      };
      store.costCenters.unshift(record);
      saveStore(store);
      res.status(201).json({ ok: true, kind, unit: record });
      return;
    }
    if (kind === 'warehouse') {
      const record: WarehouseOrgRecord = {
        warehouseId: `wh_${Date.now().toString(36)}_${crypto.randomBytes(2).toString('hex')}`,
        tenantId: company.tenantId,
        companyId,
        branchId: sanitizeText(body.branchId, 64) || undefined,
        code,
        name,
        type:
          body.type === 'central' || body.type === 'cold' || body.type === 'transit' || body.type === '3pl'
            ? body.type
            : 'branch',
        status: 'active',
        createdAt: now,
      };
      store.warehouses.unshift(record);
      saveStore(store);
      res.status(201).json({ ok: true, kind, unit: record });
      return;
    }
    sendApiError(req, res, 400, 'INVALID_UNIT_KIND', 'kind phải là branch | department | cost_center | warehouse.');
  });

  // Assign user membership with company-specific role & granular data-scope flags
  app.post('/api/v2/org/memberships', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const companyId = sanitizeText(body.companyId, 64);
    const userId = sanitizeText(body.userId, 128);
    const userEmail = sanitizeText(body.userEmail, 140).toLowerCase();
    const userName = sanitizeText(body.userName, 120);
    const role = VALID_ROLES.includes(body.role as OrgCompanyRole)
      ? (body.role as OrgCompanyRole)
      : 'office_staff';
    if (!isValidEntityId(companyId) || !userId || !userName) {
      sendApiError(req, res, 400, 'INVALID_MEMBERSHIP', 'Thiếu companyId, userId hoặc userName.');
      return;
    }
    if (role === 'system_admin' && !session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'PRIVILEGE_ESCALATION_BLOCKED', 'Không thể tự gán quyền System Admin.');
      return;
    }
    const store = loadStore();
    const company = store.companies.find((c) => c.companyId === companyId);
    if (!company) {
      sendApiError(req, res, 404, 'COMPANY_NOT_FOUND', 'Không tìm thấy pháp nhân.');
      return;
    }
    const access = checkCompanyAccess(store, session.payload, company.tenantId, company.companyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const defaults = ROLE_CAPABILITY_DEFAULTS[role];
    const now = new Date().toISOString();
    const membership: UserCompanyMembership = {
      membershipId: `mem_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      userId,
      userEmail,
      userName,
      tenantId: company.tenantId,
      groupId: company.groupId,
      companyId,
      branchIds: Array.isArray(body.branchIds)
        ? body.branchIds.map((x: unknown) => sanitizeText(x, 64)).filter(Boolean).slice(0, 50)
        : [],
      departmentId: sanitizeText(body.departmentId, 64) || undefined,
      role,
      canViewFinancials:
        typeof body.canViewFinancials === 'boolean' ? body.canViewFinancials : defaults.canViewFinancials,
      canViewCostPrice:
        typeof body.canViewCostPrice === 'boolean' ? body.canViewCostPrice : defaults.canViewCostPrice,
      canViewCustomerPii:
        typeof body.canViewCustomerPii === 'boolean' ? body.canViewCustomerPii : defaults.canViewCustomerPii,
      canApproveFinance:
        typeof body.canApproveFinance === 'boolean' ? body.canApproveFinance : defaults.canApproveFinance,
      isPlatformAdmin: role === 'system_admin' && Boolean(session.payload.isSuperAdmin),
      status: 'active',
      createdAt: now,
      updatedAt: now,
    };
    store.memberships = [
      membership,
      ...store.memberships.filter((m) => !(m.userId === userId && m.companyId === companyId)),
    ].slice(0, 1000);
    appendTenantAudit(store, {
      tenantId: company.tenantId,
      companyId,
      actorId: session.payload.sub,
      actorName: session.payload.fullName || 'Manager',
      action: 'membership.assigned',
      targetType: 'membership',
      targetId: membership.membershipId,
      summary: `Gán vai trò ${role} cho ${userName} tại ${company.code}`,
    });
    saveStore(store);
    res.status(201).json({ ok: true, membership });
  });

  // Membership lifecycle: activate / suspend / revoke (blocks self-role/status tampering)
  app.post('/api/v2/org/memberships/:id/status', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const id = sanitizeText(req.params.id, 64);
    const nextStatus = String(req.body?.status || '') as UserCompanyMembership['status'];
    if (!['invited', 'active', 'suspended', 'revoked'].includes(nextStatus)) {
      sendApiError(req, res, 400, 'INVALID_MEMBERSHIP_STATUS', 'Trạng thái membership phải là invited | active | suspended | revoked.');
      return;
    }
    const store = loadStore();
    const target = store.memberships.find((m) => m.membershipId === id);
    if (!target) {
      sendApiError(req, res, 404, 'MEMBERSHIP_NOT_FOUND', 'Không tìm thấy membership.');
      return;
    }
    if (target.userId === session.payload.sub && !session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'SELF_MUTATION_BLOCKED', 'Không thể tự thay đổi trạng thái quyền của chính mình.');
      return;
    }
    const access = checkCompanyAccess(store, session.payload, target.tenantId, target.companyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const now = new Date().toISOString();
    target.status = nextStatus;
    target.updatedAt = now;
    if (nextStatus === 'active') target.activatedAt = now;
    if (nextStatus === 'suspended') target.suspendedAt = now;
    if (nextStatus === 'revoked') target.revokedAt = now;
    appendTenantAudit(store, {
      tenantId: target.tenantId,
      companyId: target.companyId,
      actorId: session.payload.sub,
      actorName: session.payload.fullName || 'Manager',
      action: `membership.${nextStatus}`,
      targetType: 'membership',
      targetId: target.membershipId,
      summary: `Chuyển trạng thái quyền ${target.userName} sang ${nextStatus}`,
    });
    saveStore(store);
    res.json({ ok: true, membership: target });
  });

  // Encrypted tenant-level backup export (requires BACKUP_ENCRYPTION_KEY env var)
  app.post('/api/v2/tenants/:tenantId/backup', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const tenantId = sanitizeText(req.params.tenantId, 64);
    const store = loadStore();
    const access = checkCompanyAccess(store, session.payload, tenantId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const secret = getBackupEncryptionSecret();
    if (!secret || secret.length < 16) {
      sendApiError(req, res, 503, 'BACKUP_KEY_NOT_CONFIGURED', 'Chưa cấu hình BACKUP_ENCRYPTION_KEY (>= 16 ký tự) trên máy chủ.');
      return;
    }
    const tenantSlice = {
      tenant: store.tenants.find((t) => t.tenantId === tenantId) || null,
      groups: store.groups.filter((g) => g.tenantId === tenantId),
      companies: store.companies.filter((c) => c.tenantId === tenantId),
      branches: store.branches.filter((b) => b.tenantId === tenantId),
      departments: store.departments.filter((d) => d.tenantId === tenantId),
      warehouses: store.warehouses.filter((w) => w.tenantId === tenantId),
      memberships: store.memberships.filter((m) => m.tenantId === tenantId),
      intercompanyTxns: store.intercompanyTxns.filter((t) => t.tenantId === tenantId),
      eliminationEntries: store.eliminationEntries.filter((e) => e.tenantId === tenantId),
    };
    const envelope = encryptTenantBackup(tenantId, tenantSlice, secret, Number(req.body?.retentionDays) || 90);
    res.json({ ok: true, envelope });
  });

  // Group Control Tower report (strictly scoped to authorized companies)
  app.get('/api/v2/group-tower/report', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const store = loadStore();
    const access = checkCompanyAccess(store, session.payload);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const requestedGroupId = sanitizeText(req.query.groupId || '', 64);
    const period = sanitizeText(req.query.period || 'all', 12) || 'all';
    const userMemberships = resolveAuthorizedMemberships(store, session.payload);
    const allowedGroupIds = new Set(userMemberships.map((m) => m.groupId));
    const groupId = requestedGroupId || store.groups.find((g) => session.payload.isSuperAdmin || allowedGroupIds.has(g.groupId))?.groupId || '';
    if (!groupId) {
      res.json({
        ok: true,
        basis: 'MANAGEMENT_AGGREGATION',
        statutoryCompliant: false,
        empty: true,
        message: 'Chưa có Tập đoàn / Pháp nhân nào được khởi tạo.',
        companies: [],
        intercompanyTxns: [],
        eliminations: [],
        totals: {
          companyCount: 0,
          branchCount: 0,
          warehouseCount: 0,
          grossIntercompanyVolume: 0,
          eliminatedVolume: 0,
          netUnreconciledIntercompany: 0,
          openIntercompanyTxns: 0,
          matchedIntercompanyTxns: 0,
          disputedIntercompanyTxns: 0,
          postedEliminationCount: 0,
        },
      });
      return;
    }
    if (!session.payload.isSuperAdmin && !allowedGroupIds.has(groupId)) {
      sendApiError(req, res, 403, 'GROUP_ACCESS_DENIED', 'Bạn không có quyền xem dữ liệu Tập đoàn này.');
      return;
    }
    const report = buildGroupControlTowerReport(
      store,
      groupId,
      period,
      session.payload.isSuperAdmin ? undefined : access.companyIds
    );
    res.json({ ok: true, ...report });
  });

  // Record Intercompany Transaction
  app.post('/api/v2/group-tower/intercompany', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fromCompanyId = sanitizeText(body.fromCompanyId, 64);
    const toCompanyId = sanitizeText(body.toCompanyId, 64);
    const period = sanitizeText(body.period, 7);
    const amount = parseNonNegativeNumber(body.amount, -1);
    const fxRate = parseNonNegativeNumber(body.fxRateToReporting ?? 1, 1);
    if (!fromCompanyId || !toCompanyId || fromCompanyId === toCompanyId || amount <= 0 || !/^\d{4}-\d{2}$/.test(period)) {
      sendApiError(req, res, 400, 'INVALID_IC_TXN', 'Cần 2 pháp nhân khác nhau, kỳ YYYY-MM và số tiền > 0.');
      return;
    }
    const store = loadStore();
    const fromComp = store.companies.find((c) => c.companyId === fromCompanyId);
    const toComp = store.companies.find((c) => c.companyId === toCompanyId);
    if (!fromComp || !toComp || fromComp.groupId !== toComp.groupId) {
      sendApiError(req, res, 400, 'CROSS_GROUP_BLOCKED', 'Giao dịch nội bộ chỉ hợp lệ giữa 2 pháp nhân cùng Tập đoàn.');
      return;
    }
    const access = checkCompanyAccess(store, session.payload, fromComp.tenantId, fromCompanyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const txn: IntercompanyTransaction = {
      id: `ic_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId: fromComp.tenantId,
      groupId: fromComp.groupId,
      period,
      docNumber: sanitizeText(body.docNumber, 40) || `IC-${period.replace('-', '')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
      type:
        body.type === 'intercompany_purchase' ||
        body.type === 'intercompany_loan' ||
        body.type === 'shared_service'
          ? body.type
          : 'intercompany_sale',
      fromCompanyId,
      toCompanyId,
      amount: Math.round(amount * 100) / 100,
      currency: sanitizeText(body.currency, 6).toUpperCase() || fromComp.baseCurrency,
      fxRateToReporting: fxRate > 0 ? fxRate : 1,
      reportingAmount: Math.round(amount * (fxRate > 0 ? fxRate : 1)),
      arApStatus: 'open',
      linkedSourceRef: sanitizeText(body.linkedSourceRef, 64) || undefined,
      note: sanitizeText(body.note, 240) || undefined,
      createdBy: session.payload.fullName || session.payload.email || 'Finance',
      createdAt: new Date().toISOString(),
    };
    store.intercompanyTxns.unshift(txn);
    appendTenantAudit(store, {
      tenantId: txn.tenantId,
      companyId: fromCompanyId,
      actorId: session.payload.sub,
      actorName: txn.createdBy,
      action: 'intercompany.created',
      targetType: 'intercompany',
      targetId: txn.id,
      summary: `Ghi nhận ${txn.docNumber} (${fromComp.code} → ${toComp.code})`,
    });
    saveStore(store);
    res.status(201).json({ ok: true, transaction: txn });
  });

  // Reconcile or Eliminate an Intercompany Transaction (idempotent)
  app.post('/api/v2/group-tower/intercompany/:id/eliminate', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const id = sanitizeText(req.params.id, 64);
    const store = loadStore();
    const txn = store.intercompanyTxns.find((t) => t.id === id);
    if (!txn) {
      sendApiError(req, res, 404, 'IC_TXN_NOT_FOUND', 'Không tìm thấy giao dịch nội bộ.');
      return;
    }
    const access = checkCompanyAccess(store, session.payload, txn.tenantId, txn.fromCompanyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    if (txn.arApStatus === 'eliminated') {
      sendApiError(req, res, 409, 'ALREADY_ELIMINATED', 'Giao dịch này đã được tạo bút toán loại trừ trước đó.');
      return;
    }
    const group = store.groups.find((g) => g.groupId === txn.groupId);
    const elim: EliminationEntry = {
      id: `el_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId: txn.tenantId,
      groupId: txn.groupId,
      period: txn.period,
      code: `ELIM-${txn.docNumber}`,
      intercompanyTxnId: txn.id,
      description: `Loại trừ doanh thu/giá vốn hoặc công nợ nội bộ cho ${txn.docNumber} (Quản trị nội bộ)`,
      debitAccount: txn.type === 'intercompany_loan' ? '3388' : '511',
      creditAccount: txn.type === 'intercompany_loan' ? '1388' : '632',
      amountReporting: txn.reportingAmount,
      currency: group?.reportingCurrency || 'VND',
      status: 'posted',
      createdBy: session.payload.fullName || session.payload.email || 'Controller',
      createdAt: new Date().toISOString(),
    };
    txn.arApStatus = 'eliminated';
    txn.eliminatedAt = elim.createdAt;
    store.eliminationEntries.unshift(elim);
    appendTenantAudit(store, {
      tenantId: txn.tenantId,
      actorId: session.payload.sub,
      actorName: elim.createdBy,
      action: 'intercompany.eliminated',
      targetType: 'elimination',
      targetId: elim.id,
      summary: `Loại trừ ${txn.docNumber} (${elim.amountReporting} ${elim.currency})`,
    });
    saveStore(store);
    res.status(201).json({ ok: true, elimination: elim, transaction: txn });
  });

  // Permission-aware VinaOffice Context Bridge endpoint (masks PII/cost/financials by role)
  app.post('/api/v2/bridge/sanitize-context', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const store = loadStore();
    const requestedCompanyId = sanitizeText(req.body?.companyId || '', 64) || undefined;
    const access = checkCompanyAccess(store, session.payload, undefined, requestedCompanyId);
    if (!access.allowed) {
      sendApiError(req, res, 403, access.code, access.reason);
      return;
    }
    const activeMem = access.activeMembership;
    const caps = session.payload.isSuperAdmin
      ? { canViewFinancials: true, canViewCostPrice: true, canViewCustomerPii: true }
      : activeMem
        ? {
            canViewFinancials: activeMem.canViewFinancials,
            canViewCostPrice: activeMem.canViewCostPrice,
            canViewCustomerPii: activeMem.canViewCustomerPii,
          }
        : {
            canViewFinancials: session.payload.role === 'manager',
            canViewCostPrice: session.payload.role === 'manager',
            canViewCustomerPii: session.payload.role === 'manager',
          };

    const { masked, redactedFields } = applyScopeMaskingForBridge(
      {
        orders: Array.isArray(req.body?.orders) ? req.body.orders : undefined,
        leads: Array.isArray(req.body?.leads) ? req.body.leads : undefined,
        products: Array.isArray(req.body?.products) ? req.body.products : undefined,
      },
      caps
    );
    res.json({
      ok: true,
      companyId: activeMem?.companyId || requestedCompanyId || null,
      role: activeMem?.role || (session.payload.role === 'manager' ? 'company_ceo' : 'office_staff'),
      capabilities: caps,
      redactedFields,
      context: masked,
    });
  });

  // OwnerId → Multi-Company Migration: dry-run / apply / rollback (Super Admin only)
  app.post('/api/v2/migrations/multi-company/plan', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session || !session.payload.isSuperAdmin) {
      if (session) sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Super Admin được chạy migration.');
      return;
    }
    const crm = deps.readJsonFile<Record<string, LegacyOwnerRecord[]>>(deps.getWorkspaceCrmFilePath(), {});
    const plan = planOwnerIdToMultiCompanyMigration(crm, {
      targetTenantId: sanitizeText(req.body?.targetTenantId || 'tn_default', 64),
      targetGroupId: sanitizeText(req.body?.targetGroupId || 'grp_default', 64),
      targetCompanyId: sanitizeText(req.body?.targetCompanyId || 'cmp_default', 64),
      defaultBranchId: sanitizeText(req.body?.defaultBranchId || '', 64) || undefined,
      mode: 'dry-run',
    });
    res.json({ ok: true, plan });
  });

  app.post('/api/v2/migrations/multi-company/apply', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session || !session.payload.isSuperAdmin) {
      if (session) sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Super Admin được áp dụng migration.');
      return;
    }
    const crm = deps.readJsonFile<Record<string, LegacyOwnerRecord[]>>(deps.getWorkspaceCrmFilePath(), {});
    const result = executeOwnerIdMigration(crm, {
      targetTenantId: sanitizeText(req.body?.targetTenantId, 64),
      targetGroupId: sanitizeText(req.body?.targetGroupId, 64),
      targetCompanyId: sanitizeText(req.body?.targetCompanyId, 64),
      defaultBranchId: sanitizeText(req.body?.defaultBranchId || '', 64) || undefined,
    });
    if (result.validationErrors.length > 0 || !result.plan.validationPassed) {
      sendApiError(req, res, 400, 'MIGRATION_VALIDATION_FAILED', 'Migration validation thất bại, đã hủy ghi dữ liệu.', result.validationErrors);
      return;
    }
    const backups = deps.readJsonFile<MigrationBackupSnapshot[]>(deps.getMigrationBackupsFilePath(), []);
    deps.writeJsonFile(deps.getMigrationBackupsFilePath(), [result.backup, ...backups].slice(0, 10));
    deps.writeJsonFile(deps.getWorkspaceCrmFilePath(), result.migrated);
    res.json({ ok: true, plan: result.plan, backupId: result.backup.backupId, validationErrors: [] });
  });

  app.post('/api/v2/migrations/multi-company/rollback', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session || !session.payload.isSuperAdmin) {
      if (session) sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Super Admin được rollback migration.');
      return;
    }
    const backupId = sanitizeText(req.body?.backupId, 64);
    const backups = deps.readJsonFile<MigrationBackupSnapshot[]>(deps.getMigrationBackupsFilePath(), []);
    const target = backups.find((b) => b.backupId === backupId);
    if (!target) {
      sendApiError(req, res, 404, 'BACKUP_NOT_FOUND', 'Không tìm thấy bản sao lưu migration.');
      return;
    }
    const { restored, restoredCounts } = rollbackOwnerIdMigration(target);
    deps.writeJsonFile(deps.getWorkspaceCrmFilePath(), restored);
    res.json({ ok: true, backupId, restoredCounts });
  });
}
