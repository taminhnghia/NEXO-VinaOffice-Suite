import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import type { StorageAdapter } from '../persistence/storageAdapter.js';
import type { SessionIdentity } from '../tenants/types.js';

export interface WorkspacePrefsRoutesDeps {
  storageAdapter: StorageAdapter;
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

const PREFS_KEY_PREFIX = 'v2_workspace_prefs:';
const ALLOWED_PREFERRED_UI = new Set(['v1', 'v2']);
const ALLOWED_DISPLAY_MODES = new Set(['showcase', 'list', 'workspace']);
const ALLOWED_COMPLEXITY_MODES = new Set(['simple', 'advanced']);
const ALLOWED_DENSITY_MODES = new Set(['compact', 'comfortable']);
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export interface StoredWorkspacePrefs {
  preferredUi: 'v1' | 'v2';
  displayMode: 'showcase' | 'list' | 'workspace';
  complexityMode: 'simple' | 'advanced';
  density: 'compact' | 'comfortable';
  rolePresetId: string;
  categoryOrder: string[];
  favoriteCategories: string[];
  favoriteSubModules: string[];
  recentSubModules: string[];
  recentSearches: string[];
  sidebarCollapsed: boolean;
  widgets: Record<string, boolean>;
  updatedAt: string;
}

function sanitizeStringArray(raw: unknown, maxLen: number, maxItemLen = 64): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const clean = sanitizeText(item, maxItemLen);
    if (!clean || DANGEROUS_KEYS.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= maxLen) break;
  }
  return out;
}

function sanitizeWidgets(raw: unknown): Record<string, boolean> {
  const allowedKeys = ['kpis', 'tasks', 'approvals', 'alerts', 'favorites', 'activity', 'quickActions'];
  const out: Record<string, boolean> = {};
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  for (const key of allowedKeys) {
    out[key] = typeof src[key] === 'boolean' ? (src[key] as boolean) : true;
  }
  return out;
}

function buildStorageKey(session: SessionIdentity, rawTenantHeader?: unknown): string {
  const headerTenant = typeof rawTenantHeader === 'string' ? sanitizeText(rawTenantHeader, 64) : '';
  const tenantPart = headerTenant || sanitizeText(session.sub, 64) || 'default';
  const userPart = sanitizeText(session.sub, 64) || 'anon';
  return `${PREFS_KEY_PREFIX}${tenantPart}:${userPart}`;
}

/**
 * Authenticated cross-device workspace preference sync (MEGA 1040).
 * Scoped strictly to authenticated userId + tenant header; ignores untrusted fields.
 */
export function registerWorkspacePrefsRoutes(app: express.Express, deps: WorkspacePrefsRoutesDeps) {
  app.get('/api/v2/workspace/preferences', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    try {
      const key = buildStorageKey(session.payload, req.headers['x-tenant-id']);
      const env = await deps.storageAdapter.get<StoredWorkspacePrefs | null>(key, null);
      res.json({
        ok: true,
        preferences: env.data,
        synced: Boolean(env.data),
      });
    } catch {
      sendApiError(req, res, 500, 'PREFS_READ_FAILED', 'Không thể đọc cấu hình không gian làm việc.');
    }
  });

  app.put('/api/v2/workspace/preferences', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      sendApiError(req, res, 400, 'INVALID_PREFS_PAYLOAD', 'Dữ liệu tùy chọn không gian làm việc không hợp lệ.');
      return;
    }

    const input = body as Record<string, unknown>;
    const preferredUi = ALLOWED_PREFERRED_UI.has(String(input.preferredUi)) ? (String(input.preferredUi) as 'v1' | 'v2') : 'v2';
    const displayMode = ALLOWED_DISPLAY_MODES.has(String(input.displayMode))
      ? (String(input.displayMode) as 'showcase' | 'list' | 'workspace')
      : 'showcase';
    const complexityMode = ALLOWED_COMPLEXITY_MODES.has(String(input.complexityMode))
      ? (String(input.complexityMode) as 'simple' | 'advanced')
      : 'simple';
    const density = ALLOWED_DENSITY_MODES.has(String(input.density)) ? (String(input.density) as 'compact' | 'comfortable') : 'comfortable';

    const clean: StoredWorkspacePrefs = {
      preferredUi,
      displayMode,
      complexityMode,
      density,
      rolePresetId: sanitizeText(String(input.rolePresetId || 'owner'), 40) || 'owner',
      categoryOrder: sanitizeStringArray(input.categoryOrder, 24, 48),
      favoriteCategories: sanitizeStringArray(input.favoriteCategories, 24, 48),
      favoriteSubModules: sanitizeStringArray(input.favoriteSubModules, 40, 64),
      recentSubModules: sanitizeStringArray(input.recentSubModules, 12, 64),
      recentSearches: sanitizeStringArray(input.recentSearches, 10, 80),
      sidebarCollapsed: Boolean(input.sidebarCollapsed),
      widgets: sanitizeWidgets(input.widgets),
      updatedAt: new Date().toISOString(),
    };

    try {
      const key = buildStorageKey(session.payload, req.headers['x-tenant-id']);
      await deps.storageAdapter.set(key, clean);
      res.json({ ok: true, preferences: clean, synced: true });
    } catch {
      sendApiError(req, res, 500, 'PREFS_WRITE_FAILED', 'Không thể lưu cấu hình không gian làm việc.');
    }
  });
}
