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
