import type express from 'express';
import type { MultiCompanyStore, SessionIdentity } from '../tenants/types.js';
import { evaluateAuthorizedScope } from '../middleware/authz.js';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import {
  appendWorkflowEvent,
  createEmptyWorkflowStore,
  getEntityActivityTimeline,
  UNIFIED_WORKFLOW_DEFINITIONS,
  type UnifiedWorkflowStore,
  type UnifiedWorkflowType,
} from './unifiedWorkflows.js';

export function registerWorkflowRoutes(
  app: express.Express,
  deps: {
    requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
    loadMultiCompanyStore: () => MultiCompanyStore;
    loadWorkflowStore: () => UnifiedWorkflowStore;
    saveWorkflowStore: (store: UnifiedWorkflowStore) => void;
  }
): void {
  function resolveScope(req: express.Request, res: express.Response) {
    const session = deps.requireMemberSession(req, res);
    if (!session) return null;
    const requestedTenantId = sanitizeText(req.headers['x-tenant-id'] || req.query.tenantId || '', 64) || undefined;
    if (requestedTenantId) {
      const check = evaluateAuthorizedScope({
        store: deps.loadMultiCompanyStore(),
        session: session.payload,
        requestedTenantId,
      });
      if (!check.ok) {
        sendApiError(req, res, check.status, check.code, check.reason);
        return null;
      }
      return { session: session.payload, tenantId: check.scope.tenantId || requestedTenantId };
    }
    return { session: session.payload, tenantId: `personal_${session.payload.sub}` };
  }

  app.get('/api/v2/workflows/definitions', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    res.json({ ok: true, definitions: UNIFIED_WORKFLOW_DEFINITIONS });
  });

  app.get('/api/v2/workflows/timeline', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const store = deps.loadWorkflowStore() || createEmptyWorkflowStore();
    const events = getEntityActivityTimeline(store, {
      tenantId: scope.tenantId,
      entityType: sanitizeText(req.query.entityType, 40) || undefined,
      entityId: sanitizeText(req.query.entityId, 64) || undefined,
      limit: Number(req.query.limit) || 50,
    });
    res.json({ ok: true, tenantId: scope.tenantId, events });
  });

  app.post('/api/v2/workflows/events', (req, res) => {
    const scope = resolveScope(req, res);
    if (!scope) return;
    const body = req.body || {};
    const store = deps.loadWorkflowStore() || createEmptyWorkflowStore();
    const result = appendWorkflowEvent(store, {
      tenantId: scope.tenantId,
      workflowType: String(body.workflowType || '') as UnifiedWorkflowType,
      stage: sanitizeText(body.stage, 64),
      idempotencyKey: sanitizeText(body.idempotencyKey || req.headers['idempotency-key'], 160),
      entityType: (sanitizeText(body.entityType, 32) || 'document') as 'customer' | 'supplier' | 'employee' | 'project' | 'document' | 'email' | 'order',
      entityId: sanitizeText(body.entityId, 64),
      actorSub: scope.session.sub,
      summaryVi: sanitizeText(body.summaryVi, 500) || 'Cập nhật quy trình liên thông',
      payload:
        body.payload && typeof body.payload === 'object' && !Array.isArray(body.payload)
          ? Object.fromEntries(
              Object.entries(body.payload).filter(
                ([k]) => k !== '__proto__' && k !== 'constructor' && k !== 'prototype'
              )
            )
          : {},
    });
    if (!result.ok) {
      sendApiError(req, res, 400, result.code, result.errorVi);
      return;
    }
    if (!result.duplicate) deps.saveWorkflowStore(result.store);
    res.status(result.duplicate ? 200 : 201).json({
      ok: true,
      duplicate: result.duplicate,
      event: result.event,
    });
  });
}
