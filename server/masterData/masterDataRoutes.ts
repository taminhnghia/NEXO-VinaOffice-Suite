import crypto from 'crypto';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import {
  createHistoryEntry,
  detectMasterDataDuplicates,
  MASTER_DATA_TYPES,
  previewMasterDataImport,
  type MasterDataEntityType,
  type MasterDataRecord,
} from './masterDataService.js';
import type { SessionIdentity } from '../tenants/types.js';

export interface MasterDataRoutesDeps {
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, value: unknown) => void;
  getStoreFilePath: () => string;
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
  requireManagerSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

export function registerMasterDataRoutes(app: express.Express, deps: MasterDataRoutesDeps): void {
  const load = (): MasterDataRecord[] => {
    const raw = deps.readJsonFile<MasterDataRecord[]>(deps.getStoreFilePath(), []);
    return Array.isArray(raw) ? raw : [];
  };
  const save = (items: MasterDataRecord[]) => deps.writeJsonFile(deps.getStoreFilePath(), items.slice(0, 2000));

  app.get('/api/v2/master-data', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const entityType = sanitizeText(req.query.entityType || '', 32) as MasterDataEntityType | '';
    const companyId = sanitizeText(req.query.companyId || '', 64);
    const tenantId = sanitizeText(req.query.tenantId || '', 64);
    const records = load().filter((r) => {
      if (entityType && r.entityType !== entityType) return false;
      if (tenantId && r.tenantId !== tenantId) return false;
      if (companyId && r.scope === 'company_override' && r.companyId !== companyId) return false;
      return true;
    });
    res.json({ ok: true, types: MASTER_DATA_TYPES, records });
  });

  app.post('/api/v2/master-data/check-duplicates', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const entityType = String(body.entityType || '') as MasterDataEntityType;
    if (!MASTER_DATA_TYPES.includes(entityType)) {
      sendApiError(req, res, 400, 'INVALID_ENTITY_TYPE', 'Loại dữ liệu gốc không hợp lệ.');
      return;
    }
    const duplicates = detectMasterDataDuplicates(load(), {
      tenantId: sanitizeText(body.tenantId || 'default', 64),
      entityType,
      code: sanitizeText(body.code, 40),
      name: sanitizeText(body.name, 160),
      companyId: sanitizeText(body.companyId || '', 64) || undefined,
      attributes: typeof body.attributes === 'object' && body.attributes ? body.attributes : undefined,
    });
    res.json({ ok: true, hasDuplicates: duplicates.length > 0, duplicates });
  });

  app.post('/api/v2/master-data/import-preview', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const entityType = String(body.entityType || '') as MasterDataEntityType;
    if (!MASTER_DATA_TYPES.includes(entityType) || !Array.isArray(body.rows)) {
      sendApiError(req, res, 400, 'INVALID_IMPORT_PREVIEW', 'Thiếu entityType hoặc danh sách rows.');
      return;
    }
    const preview = previewMasterDataImport(
      load(),
      sanitizeText(body.tenantId || 'default', 64),
      entityType,
      body.rows as Array<Record<string, unknown>>,
      {
        codeField: sanitizeText(body.mapping?.codeField || 'code', 40),
        nameField: sanitizeText(body.mapping?.nameField || 'name', 40),
        taxField: sanitizeText(body.mapping?.taxField || '', 40) || undefined,
        phoneField: sanitizeText(body.mapping?.phoneField || '', 40) || undefined,
      }
    );
    res.json({ ok: true, ...preview });
  });

  app.post('/api/v2/master-data', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const entityType = String(body.entityType || '') as MasterDataEntityType;
    const code = sanitizeText(body.code, 40).toUpperCase();
    const name = sanitizeText(body.name, 160);
    const tenantId = sanitizeText(body.tenantId || 'default', 64);
    const groupId = sanitizeText(body.groupId || 'default', 64);
    if (!MASTER_DATA_TYPES.includes(entityType) || code.length < 2 || name.length < 2) {
      sendApiError(req, res, 400, 'INVALID_MASTER_DATA', 'Cần entityType hợp lệ, mã >= 2 ký tự và tên >= 2 ký tự.');
      return;
    }
    const scope: MasterDataRecord['scope'] = body.scope === 'company_override' ? 'company_override' : 'group_shared';
    const companyId = scope === 'company_override' ? sanitizeText(body.companyId, 64) : undefined;
    if (scope === 'company_override' && !companyId) {
      sendApiError(req, res, 400, 'COMPANY_REQUIRED', 'Bản ghi company_override phải chỉ định companyId.');
      return;
    }
    const existing = load();
    const attrs: Record<string, string | number | boolean> = {};
    if (body.attributes && typeof body.attributes === 'object') {
      for (const [k, v] of Object.entries(body.attributes as Record<string, unknown>).slice(0, 20)) {
        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
          attrs[sanitizeText(k, 40)] = typeof v === 'string' ? sanitizeText(v, 200) : v;
        }
      }
    }
    const dups = detectMasterDataDuplicates(existing, { tenantId, entityType, code, name, companyId, attributes: attrs });
    if (dups.length > 0 && !body.allowDuplicateWarningOverride) {
      sendApiError(req, res, 409, 'MASTER_DATA_DUPLICATE', 'Phát hiện dữ liệu gốc trùng lặp.', dups);
      return;
    }
    const now = new Date().toISOString();
    const isAutoApproved = session.payload.role === 'manager' || Boolean(session.payload.isSuperAdmin);
    const actorName = session.payload.fullName || session.payload.email || 'User';
    const record: MasterDataRecord = {
      id: `md_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      tenantId,
      groupId,
      entityType,
      code,
      name,
      scope,
      companyId,
      parentMasterId: sanitizeText(body.parentMasterId || '', 64) || undefined,
      attributes: attrs,
      status: isAutoApproved ? 'approved' : 'pending_approval',
      createdBy: actorName,
      approvedBy: isAutoApproved ? actorName : undefined,
      createdAt: now,
      updatedAt: now,
      history: [createHistoryEntry(session.payload.sub, actorName, scope === 'company_override' ? 'override' : 'create', `Tạo ${entityType} ${code}`)],
    };
    save([record, ...existing]);
    res.status(201).json({ ok: true, record });
  });

  app.post('/api/v2/master-data/:id/review', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const id = sanitizeText(req.params.id, 64);
    const decision = req.body?.decision === 'reject' ? 'rejected' : 'approved';
    const items = load();
    const idx = items.findIndex((r) => r.id === id);
    if (idx === -1) {
      sendApiError(req, res, 404, 'MASTER_DATA_NOT_FOUND', 'Không tìm thấy bản ghi dữ liệu gốc.');
      return;
    }
    const actorName = session.payload.fullName || session.payload.email || 'Manager';
    const now = new Date().toISOString();
    const next: MasterDataRecord = {
      ...items[idx],
      status: decision,
      approvedBy: decision === 'approved' ? actorName : items[idx].approvedBy,
      updatedAt: now,
      history: [
        createHistoryEntry(session.payload.sub, actorName, decision === 'approved' ? 'approve' : 'reject', `${decision === 'approved' ? 'Phê duyệt' : 'Từ chối'} ${items[idx].code}`),
        ...items[idx].history,
      ].slice(0, 40),
    };
    items[idx] = next;
    save(items);
    res.json({ ok: true, record: next });
  });
}
