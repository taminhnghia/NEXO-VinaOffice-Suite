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

import {
  buildRoarCoffeeActualVsBudgetReport,
  buildRoarCoffeeAop2027Scenarios,
  buildRoarCoffeeTemplateWorkbookBuffer,
  ROAR_COFFEE_CHANNELS,
  ROAR_COFFEE_IMPORT_SCHEMAS,
  runRoarCoffeeControlledScenario,
  validateRoarCoffeeImportRows,
} from './roarCoffeePilot.js';
import { sanitizeImportRows } from '../utils/safeSpreadsheet.js';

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
        ? ROAR_COFFEE_IMPORT_SCHEMAS
        : [
            { sheet: 'products', labelVi: 'Sản phẩm', requiredColumns: ['sku', 'name'], columns: ['sku', 'name', 'uom', 'category', 'tax_rate'] },
            { sheet: 'partners', labelVi: 'Đối tác', requiredColumns: ['partner_code', 'legal_name'], columns: ['partner_code', 'legal_name', 'tax_code', 'type'] },
            { sheet: 'opening_inventory', labelVi: 'Tồn đầu kỳ', requiredColumns: ['warehouse_code', 'sku', 'qty'], columns: ['warehouse_code', 'sku', 'lot_code', 'qty', 'unit_cost'] },
          ];

    res.json({
      ok: true,
      templateId: id,
      containsFinancialData: false,
      autoSeed: false,
      channels: id === 'roar_coffee_fmcg' ? ROAR_COFFEE_CHANNELS : undefined,
      sheets,
    });
  });

  // Real downloadable empty XLSX template (zero fake financial data)
  app.get('/api/v2/onboarding/templates/roar_coffee_fmcg/import-template.xlsx', (_req, res) => {
    const buffer = buildRoarCoffeeTemplateWorkbookBuffer();
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="NEXO-ROAR-Coffee-FMCG-Import-Template-v3.0.0.xlsx"');
    res.setHeader('X-Nexo-Contains-Financial-Data', 'false');
    res.send(buffer);
  });

  // Authenticated validation preview + duplicate detection + row-level error report + safe spreadsheet guard
  app.post('/api/v2/onboarding/templates/roar_coffee_fmcg/validate-import', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const sheet = sanitizeText(req.body?.sheet, 48);
    const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    const sanitized = sanitizeImportRows(rawRows);
    if (!sanitized.ok) {
      sendApiError(req, res, 400, 'INVALID_SPREADSHEET_ROWS', sanitized.errorVi || 'Dữ liệu bảng tính không hợp lệ.');
      return;
    }
    const result = validateRoarCoffeeImportRows(sheet, sanitized.rows.slice(0, 500));
    res.json({
      ...result,
      securityGuard: {
        prototypePollutionKeysStripped: sanitized.strippedKeysCount,
        rowCapApplied: sanitized.rows.length > 500,
      },
      autoSeed: false,
      persisted: false,
    });
  });

  // Authenticated isolated dry-run end-to-end ROAR Coffee controlled scenario
  app.post('/api/v2/onboarding/templates/roar_coffee_fmcg/simulate-e2e', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const periodCode = sanitizeText(req.body?.periodCode, 16) || '2026-12';
    const result = runRoarCoffeeControlledScenario({ periodCode });
    res.json(result);
  });

  // Authenticated AOP 2027 budget planning scenarios (30B / 40B / 50B VND, COGS 40–55%, planning-only)
  app.post('/api/v2/onboarding/templates/roar_coffee_fmcg/aop-2027', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const scenario = buildRoarCoffeeAop2027Scenarios({
      revenueTargetVnd: Number(req.body?.revenueTargetVnd),
      cogsPercent: Number(req.body?.cogsPercent),
      opexPercent: Number(req.body?.opexPercent),
      workingCapitalDays: Number(req.body?.workingCapitalDays),
      commissionRatePercent:
        req.body?.commissionRatePercent !== undefined ? Number(req.body.commissionRatePercent) : undefined,
      productFamilyShares:
        req.body?.productFamilyShares && typeof req.body.productFamilyShares === 'object'
          ? req.body.productFamilyShares
          : undefined,
    });
    res.json(scenario);
  });

  // Authenticated Actual vs Budget comparison (never mixes forecast and actuals)
  app.post('/api/v2/onboarding/templates/roar_coffee_fmcg/actual-vs-budget', (req, res) => {
    const session = deps.requireMemberSession(req, res);
    if (!session) return;
    const report = buildRoarCoffeeActualVsBudgetReport({
      revenueTargetVnd: Number(req.body?.revenueTargetVnd),
      cogsPercent: Number(req.body?.cogsPercent),
      opexPercent: Number(req.body?.opexPercent),
      actualRevenueVnd: Number(req.body?.actualRevenueVnd),
      actualCogsVnd: Number(req.body?.actualCogsVnd),
      actualOpexVnd: Number(req.body?.actualOpexVnd),
      actualTransactionCount: Number(req.body?.actualTransactionCount),
    });
    res.json(report);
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
