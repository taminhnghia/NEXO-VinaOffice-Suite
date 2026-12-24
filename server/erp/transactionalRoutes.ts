import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import { createAuthorizedScopeMiddleware } from '../middleware/authz.js';
import type { MultiCompanyStore, SessionIdentity } from '../tenants/types.js';
import type { StorageAdapter } from '../persistence/storageAdapter.js';
import {
  computeTrialBalance,
  createEmptyErpTransactionStore,
  ErpTransactionError,
  isPeriodClosed,
  postBalancedJournalEntry,
  reserveOrDeductStock,
  reverseJournalEntry,
  validateThreeWayMatch,
  type ErpTransactionStore,
} from './transactionalEngine.js';
import { buildManagementConsolidationReport, deriveRollupsFromTransactionStore } from './consolidationService.js';
import { buildCommandCenter360Snapshot } from './commandCenterService.js';

export interface ErpTransactionalRoutesDeps {
  storageAdapter: StorageAdapter;
  loadMultiCompanyStore: () => MultiCompanyStore;
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

const TX_STORE_KEY = 'erp_v213_transactions';

export function registerErpTransactionalRoutes(app: express.Express, deps: ErpTransactionalRoutesDeps) {
  const authz = createAuthorizedScopeMiddleware({
    requireMemberSession: deps.requireMemberSession,
    loadStore: deps.loadMultiCompanyStore,
  });

  app.get('/api/v2/erp-tx/trial-balance', authz({ requiredPermission: 'view_financials' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    if (!tenantId || !companyId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId và companyId.');
      return;
    }
    const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
    const periodCode = sanitizeText(req.query.periodCode, 16) || undefined;
    res.json({
      ok: true,
      tenantId,
      companyId,
      periodCode,
      disclaimer: 'MANAGEMENT_LEDGER_NON_STATUTORY',
      trialBalance: computeTrialBalance(env.data, tenantId, companyId, periodCode),
    });
  });

  app.post('/api/v2/erp-tx/journals/post', authz({ requiredPermission: 'approve_finance' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    const actorId = req.nexoContext?.actorId || 'unknown';
    if (!tenantId || !companyId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId và companyId.');
      return;
    }
    try {
      const result = await deps.storageAdapter.withLock(`${TX_STORE_KEY}:${companyId}`, async () => {
        const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
        const posted = postBalancedJournalEntry(env.data, {
          tenantId,
          companyId,
          periodCode: sanitizeText(req.body?.periodCode, 16),
          sourceModule: req.body?.sourceModule || 'finance',
          sourceDocId: sanitizeText(req.body?.sourceDocId, 64) || undefined,
          currency: req.body?.currency || 'VND',
          lines: req.body?.lines || [],
          idempotencyKey: sanitizeText(req.body?.idempotencyKey, 128),
          actorId,
        });
        await deps.storageAdapter.set(TX_STORE_KEY, env.data, { updatedBy: actorId });
        return posted;
      });
      res.status(201).json({ ok: true, entry: result.entry });
    } catch (err) {
      if (err instanceof ErpTransactionError) {
        sendApiError(req, res, err.status, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'JOURNAL_POST_FAILED', err instanceof Error ? err.message : 'Posting failed.');
    }
  });

  app.post('/api/v2/erp-tx/journals/:id/reverse', authz({ requiredPermission: 'approve_finance' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    const actorId = req.nexoContext?.actorId || 'unknown';
    if (!tenantId || !companyId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId và companyId.');
      return;
    }
    try {
      const reversal = await deps.storageAdapter.withLock(`${TX_STORE_KEY}:${companyId}`, async () => {
        const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
        const rev = reverseJournalEntry(env.data, {
          tenantId,
          companyId,
          originalEntryId: sanitizeText(req.params.id, 64),
          reversalPeriodCode: sanitizeText(req.body?.reversalPeriodCode, 16),
          idempotencyKey: sanitizeText(req.body?.idempotencyKey, 128),
          actorId,
        });
        await deps.storageAdapter.set(TX_STORE_KEY, env.data, { updatedBy: actorId });
        return rev;
      });
      res.status(201).json({ ok: true, reversal });
    } catch (err) {
      if (err instanceof ErpTransactionError) {
        sendApiError(req, res, err.status, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'JOURNAL_REVERSE_FAILED', err instanceof Error ? err.message : 'Reverse failed.');
    }
  });

  app.post('/api/v2/erp-tx/stock/mutate', authz({}), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    const actorId = req.nexoContext?.actorId || 'unknown';
    if (!tenantId || !companyId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId và companyId.');
      return;
    }
    const sku = sanitizeText(req.body?.sku, 80);
    const warehouseId = sanitizeText(req.body?.warehouseId, 64);
    try {
      const balance = await deps.storageAdapter.withLock(`${TX_STORE_KEY}:stock:${companyId}:${warehouseId}:${sku}`, async () => {
        const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
        const nextBal = reserveOrDeductStock(env.data, {
          tenantId,
          companyId,
          warehouseId,
          sku,
          lotCode: sanitizeText(req.body?.lotCode, 64) || undefined,
          qty: Number(req.body?.qty),
          mode: req.body?.mode || 'reserve',
          refDocId: sanitizeText(req.body?.refDocId, 64) || 'manual',
        });
        await deps.storageAdapter.set(TX_STORE_KEY, env.data, { updatedBy: actorId });
        return nextBal;
      });
      res.json({ ok: true, balance });
    } catch (err) {
      if (err instanceof ErpTransactionError) {
        sendApiError(req, res, err.status, err.code, err.message);
        return;
      }
      sendApiError(req, res, 500, 'STOCK_MUTATE_FAILED', err instanceof Error ? err.message : 'Stock mutation failed.');
    }
  });

  app.post('/api/v2/erp-tx/three-way-match', authz({}), (req, res) => {
    try {
      const match = validateThreeWayMatch({
        poQty: Number(req.body?.poQty),
        grnQty: Number(req.body?.grnQty),
        invoiceQty: Number(req.body?.invoiceQty),
        poUnitPriceMinor: req.body?.poUnitPriceMinor,
        invoiceUnitPriceMinor: req.body?.invoiceUnitPriceMinor,
        currency: req.body?.currency || 'VND',
        qtyTolerance: Number(req.body?.qtyTolerance || 0),
      });
      res.json({ ok: true, match });
    } catch (err) {
      sendApiError(req, res, 400, 'MATCH_VALIDATION_ERROR', err instanceof Error ? err.message : 'Invalid match payload.');
    }
  });

  app.post('/api/v2/erp-tx/consolidation/report', authz({ requiredPermission: 'view_financials' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    if (!tenantId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId.');
      return;
    }
    try {
      const periodCode = sanitizeText(req.body?.periodCode, 16) || '2026-12';
      const useServerLedger = Boolean(req.body?.useServerLedger);
      const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
      const mcStore = deps.loadMultiCompanyStore();
      const tenantCompanies = mcStore.companies
        .filter((c) => c.tenantId === tenantId)
        .map((c) => ({
          companyId: c.companyId,
          companyName: c.legalName,
          currency: (c.baseCurrency === 'USD' ? 'USD' : 'VND') as 'USD' | 'VND',
        }));

      const companies = useServerLedger
        ? deriveRollupsFromTransactionStore(env.data, tenantId, periodCode, tenantCompanies)
        : Array.isArray(req.body?.companies)
          ? req.body.companies
          : [];

      const periodLocked = tenantCompanies.some((c) => isPeriodClosed(env.data, tenantId, c.companyId, periodCode));

      const report = buildManagementConsolidationReport({
        tenantId,
        periodCode,
        reportingCurrency: req.body?.reportingCurrency || 'VND',
        companies,
        eliminations: Array.isArray(req.body?.eliminations) ? req.body.eliminations : [],
        fxRates: req.body?.fxRates && typeof req.body.fxRates === 'object' ? req.body.fxRates : undefined,
        periodLocked,
        approvalStatus: req.body?.approvalStatus === 'pending_approval' ? 'pending_approval' : 'draft',
        dataSource: useServerLedger ? 'server_ledger' : 'validated_rollup_input',
      });
      res.json({ ok: true, report });
    } catch (err) {
      sendApiError(req, res, 400, 'CONSOLIDATION_ERROR', err instanceof Error ? err.message : 'Invalid consolidation input.');
    }
  });

  app.get('/api/v2/erp-tx/reconciliation/check', authz({ requiredPermission: 'view_financials' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    if (!tenantId || !companyId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId và companyId.');
      return;
    }
    const { reconcileFinancialLedger, reconcileInventoryLedger } = await import('../persistence/reconciliationService.js');
    const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
    const periodCode = sanitizeText(req.query.periodCode, 16) || undefined;
    const financial = reconcileFinancialLedger(env.data, tenantId, companyId, periodCode);
    const inventory = reconcileInventoryLedger(env.data.stockBalances, [], tenantId, companyId);
    res.json({
      ok: financial.ok && inventory.ok,
      financial,
      inventory,
    });
  });

  // Enterprise Command Center 360 — 9 executive cockpits, zero fabricated metrics
  app.get('/api/v2/command-center/360', authz({ requiredPermission: 'view_financials' }), async (req, res) => {
    const tenantId = req.nexoContext?.tenantId;
    const companyId = req.nexoContext?.companyId;
    if (!tenantId) {
      sendApiError(req, res, 400, 'SCOPE_REQUIRED', 'Bắt buộc cung cấp tenantId.');
      return;
    }
    const env = await deps.storageAdapter.get<ErpTransactionStore>(TX_STORE_KEY, createEmptyErpTransactionStore());
    const mcStore = deps.loadMultiCompanyStore();
    const activeCompaniesInScope = mcStore.companies.filter((c) => c.tenantId === tenantId && c.status === 'active').length;
    const periodCode = sanitizeText(req.query.periodCode, 16) || undefined;
    const snapshot = buildCommandCenter360Snapshot({
      store: env.data,
      tenantId,
      companyId,
      periodCode,
      activeCompaniesInScope,
    });
    res.json(snapshot);
  });
}

