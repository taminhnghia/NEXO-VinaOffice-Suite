import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import type { SessionIdentity } from '../tenants/types.js';
import type { StorageAdapter } from '../persistence/storageAdapter.js';
import {
  getOnboardingProgressPercent,
  INDUSTRY_TEMPLATES,
  ONBOARDING_JOURNEY_STAGES,
  type IndustryTemplateId,
  type OnboardingStage,
  type TenantOnboardingState,
} from './onboardingService.js';

export interface OnboardingRoutesDeps {
  storageAdapter: StorageAdapter;
  requireMemberSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

const ONBOARDING_KEY_PREFIX = 'onboarding:';

export function registerOnboardingRoutes(app: express.Express, deps: OnboardingRoutesDeps) {
  // Public commercial catalog
  app.get('/api/v2/onboarding/templates', (_req, res) => {
    res.json({
      ok: true,
      templates: INDUSTRY_TEMPLATES,
      stages: ONBOARDING_JOURNEY_STAGES,
      brandColors: {
        cobalt: '#0829BE',
        digitalBlue: '#087BFA',
        emerald: '#00CC83',
        white: '#FFFFFF',
      },
    });
  });

  app.get('/api/v2/onboarding/demo-info', (_req, res) => {
    res.json({
      ok: true,
      isolated: true,
      demoUrl: '/?demo=1',
      notice: 'Môi trường Demo tách biệt hoàn toàn với dữ liệu Production của khách hàng.',
    });
  });

  app.get('/api/v2/onboarding/templates/:templateId/import-schema', (req, res) => {
    const id = sanitizeText(req.params.templateId, 48);
    if (!INDUSTRY_TEMPLATES.some((t) => t.id === id)) {
      sendApiError(req, res, 404, 'TEMPLATE_NOT_FOUND', 'Không tìm thấy mẫu ngành nghề.');
      return;
    }
    const sheets =
      id === 'roar_coffee_fmcg'
        ? [
            { sheet: 'raw_materials', columns: ['sku', 'name', 'uom', 'origin', 'lot_tracking', 'min_stock', 'status'] },
            { sheet: 'products_variants', columns: ['sku', 'parent_sku', 'name', 'variant', 'uom', 'shelf_life_days', 'tax_rate'] },
            { sheet: 'roasting_bom', columns: ['bom_code', 'finished_sku', 'component_sku', 'qty_per_batch', 'expected_yield_pct', 'effective_date'] },
            { sheet: 'packaging', columns: ['pack_sku', 'material_type', 'net_weight_g', 'uom', 'supplier_code'] },
            { sheet: 'warehouses', columns: ['warehouse_code', 'name', 'branch_code', 'type', 'fefo_enabled'] },
            { sheet: 'price_lists', columns: ['list_code', 'channel', 'sku', 'currency', 'unit_price', 'effective_from'] },
            { sheet: 'distributors', columns: ['partner_code', 'legal_name', 'tax_code', 'region', 'channel', 'credit_limit'] },
            { sheet: 'aop_budgets', columns: ['fiscal_year', 'month', 'cost_center_code', 'account_code', 'budget_amount', 'approved_by'] },
          ]
        : [
            { sheet: 'products', columns: ['sku', 'name', 'uom', 'category', 'tax_rate'] },
            { sheet: 'partners', columns: ['partner_code', 'legal_name', 'tax_code', 'type'] },
            { sheet: 'opening_inventory', columns: ['warehouse_code', 'sku', 'lot_code', 'qty', 'unit_cost'] },
          ];

    res.json({
      ok: true,
      templateId: id,
      containsFinancialData: false,
      autoSeed: false,
      sheets,
    });
  });

  app.get('/api/v2/onboarding/status', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tenantId = sanitizeText(req.headers['x-tenant-id'] || req.query.tenantId || session.payload.sub, 64);
    const env = await deps.storageAdapter.get<TenantOnboardingState>(`${ONBOARDING_KEY_PREFIX}${tenantId}`, {
      tenantId,
      templateId: 'trading_distribution',
      currentStage: 'tenant_creation',
      completedStages: ['website', 'registration'],
      openingBalancesImported: false,
      openingInventoryImported: false,
      firstTransactionCompleted: false,
      demoWorkspaceIsolated: true,
      updatedAt: new Date().toISOString(),
    });
    res.json({
      ok: true,
      state: env.data,
      progressPercent: getOnboardingProgressPercent(env.data),
    });
  });

  app.post('/api/v2/onboarding/advance', async (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const tenantId = sanitizeText(req.headers['x-tenant-id'] || req.body?.tenantId || session.payload.sub, 64);
    const templateId = (sanitizeText(req.body?.templateId, 40) || 'trading_distribution') as IndustryTemplateId;
    if (!INDUSTRY_TEMPLATES.some((t) => t.id === templateId)) {
      sendApiError(req, res, 400, 'INVALID_TEMPLATE', 'Mẫu ngành nghề không hợp lệ.');
      return;
    }
    const stage = sanitizeText(req.body?.stage, 40) as OnboardingStage;
    if (!ONBOARDING_JOURNEY_STAGES.includes(stage)) {
      sendApiError(req, res, 400, 'INVALID_STAGE', 'Bước khởi tạo không hợp lệ.');
      return;
    }
    const key = `${ONBOARDING_KEY_PREFIX}${tenantId}`;
    const env = await deps.storageAdapter.get<TenantOnboardingState>(key, {
      tenantId,
      templateId,
      currentStage: 'tenant_creation',
      completedStages: ['website', 'registration'],
      openingBalancesImported: false,
      openingInventoryImported: false,
      firstTransactionCompleted: false,
      demoWorkspaceIsolated: true,
      updatedAt: new Date().toISOString(),
    });
    const completed = new Set<OnboardingStage>(env.data.completedStages);
    completed.add(stage);
    const next: TenantOnboardingState = {
      ...env.data,
      templateId,
      currentStage: stage,
      completedStages: [...completed],
      openingBalancesImported: Boolean(req.body?.openingBalancesImported ?? env.data.openingBalancesImported),
      openingInventoryImported: Boolean(req.body?.openingInventoryImported ?? env.data.openingInventoryImported),
      firstTransactionCompleted: Boolean(req.body?.firstTransactionCompleted ?? env.data.firstTransactionCompleted),
      demoWorkspaceIsolated: true,
      updatedAt: new Date().toISOString(),
    };
    await deps.storageAdapter.set(key, next, { updatedBy: session.payload.sub });
    res.json({ ok: true, state: next, progressPercent: getOnboardingProgressPercent(next) });
  });
}
