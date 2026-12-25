import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import { sanitizeText, sendApiError } from '../middleware/requestContext.js';
import type { MultiCompanyStore, SessionIdentity } from '../tenants/types.js';
import type { StorageAdapter } from '../persistence/storageAdapter.js';
import { evaluateDatabaseArchitectureReadiness } from '../db/postgresAdapter.js';
import {
  getBreakGlassEvents,
  getSecurityRegistrySummary,
  getSecurityTelemetry,
  recordBreakGlassEvent,
} from '../security/apiSecurityRegistry.js';
import { RECOVERY_OBJECTIVES, getBackupEncryptionSecret } from '../persistence/backupService.js';
import type { RealtimeConfigStatus } from '../realtime/realtimeProvider.js';
import { inspectInfrastructureReadiness, resolveCurrentReleaseMode } from './infrastructureStatus.js';

export interface IncidentRecord {
  id: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
  title: string;
  status: 'open' | 'investigating' | 'resolved';
  correlationId?: string;
  createdBy: string;
  createdAt: string;
}

export interface PlatformAdminRoutesDeps {
  storageAdapter: StorageAdapter;
  realtimeConfig: RealtimeConfigStatus;
  loadMultiCompanyStore: () => MultiCompanyStore;
  requireManagerSession: (req: express.Request, res: express.Response) => { payload: SessionIdentity } | null;
}

const INCIDENTS_KEY = 'platform_admin_incidents';

function loadInventorySummary() {
  try {
    const p = path.resolve('docs/api-security-inventory.json');
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, 'utf8')) as { summary?: Record<string, unknown> };
    return raw.summary || null;
  } catch {
    return null;
  }
}

export function registerPlatformAdminRoutes(app: express.Express, deps: PlatformAdminRoutesDeps) {
  app.get('/api/v2/platform-admin/overview', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    if (!session.payload.isSuperAdmin && session.payload.role !== 'manager') {
      sendApiError(req, res, 403, 'PLATFORM_ADMIN_REQUIRED', 'Chỉ Quản trị nền tảng mới được truy cập bảng vận hành.');
      return;
    }

    const mc = deps.loadMultiCompanyStore();
    const incidentsEnv = await deps.storageAdapter.get<IncidentRecord[]>(INCIDENTS_KEY, []);
    const inventorySummary = loadInventorySummary();

    res.json({
      ok: true,
      generatedAt: new Date().toISOString(),
      tenants: {
        total: mc.tenants.length,
        active: mc.tenants.filter((t) => t.status === 'active').length,
      },
      companies: {
        total: mc.companies.length,
        active: mc.companies.filter((c) => c.status === 'active').length,
      },
      storage: deps.storageAdapter.health(),
      databaseArchitecture: evaluateDatabaseArchitectureReadiness(),
      realtime: deps.realtimeConfig,
      recoveryObjectives: RECOVERY_OBJECTIVES,
      securityRegistry: getSecurityRegistrySummary(),
      securityTelemetry: getSecurityTelemetry(),
      migrationInventory: inventorySummary,
      openIncidents: incidentsEnv.data.filter((i) => i.status !== 'resolved').length,
      recentBreakGlass: getBreakGlassEvents(10).map((b) => ({
        id: b.id,
        actorId: b.actorId,
        targetAction: b.targetAction,
        targetTenantId: b.targetTenantId,
        createdAt: b.createdAt,
        expiresAt: b.expiresAt,
      })),
      // Strictly boolean readiness flags — NEVER return secret values!
      secretsConfigured: {
        geminiApiKey: Boolean(process.env.GEMINI_API_KEY),
        sessionSecretExplicit: Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16),
        backupEncryptionKey: getBackupEncryptionSecret().length >= 16,
        billingWebhookSecret: Boolean(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.KOVA_WEBHOOK_SECRET),
        nexoOneServiceSecret: Boolean(process.env.NEXO_ONE_SERVICE_SECRET && process.env.NEXO_ONE_SERVICE_SECRET.trim().length >= 16),
        managedKv: Boolean(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL),
        postgresDatabaseUrl: Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL),
      },
    });
  });

  app.get('/api/v2/platform-admin/incidents', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const env = await deps.storageAdapter.get<IncidentRecord[]>(INCIDENTS_KEY, []);
    res.json({ ok: true, incidents: env.data.slice(0, 100) });
  });

  app.post('/api/v2/platform-admin/incidents', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const title = sanitizeText(req.body?.title, 180);
    if (!title) {
      sendApiError(req, res, 400, 'INVALID_INCIDENT', 'Tiêu đề sự cố không được trống.');
      return;
    }
    const sev = (['low', 'medium', 'high', 'critical'].includes(req.body?.severity) ? req.body.severity : 'medium') as IncidentRecord['severity'];
    const entry: IncidentRecord = {
      id: `inc_${crypto.randomBytes(5).toString('hex')}`,
      severity: sev,
      title,
      status: 'open',
      correlationId: req.nexoContext?.requestId,
      createdBy: session.payload.sub,
      createdAt: new Date().toISOString(),
    };
    await deps.storageAdapter.withLock(INCIDENTS_KEY, async () => {
      const env = await deps.storageAdapter.get<IncidentRecord[]>(INCIDENTS_KEY, []);
      env.data.unshift(entry);
      if (env.data.length > 500) env.data.length = 500;
      await deps.storageAdapter.set(INCIDENTS_KEY, env.data, { updatedBy: session.payload.sub });
    });
    res.status(201).json({ ok: true, incident: entry });
  });

  app.post('/api/v2/platform-admin/break-glass', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    if (!session.payload.isSuperAdmin) {
      sendApiError(req, res, 403, 'SUPER_ADMIN_ONLY', 'Thao tác break-glass chỉ dành cho Super Admin được cấp phép.');
      return;
    }
    try {
      const event = recordBreakGlassEvent({
        session: session.payload,
        reason: String(req.body?.reason || ''),
        targetTenantId: sanitizeText(req.body?.targetTenantId, 64) || undefined,
        targetAction: sanitizeText(req.body?.targetAction, 120) || 'platform_recovery',
        approvedTicketId: sanitizeText(req.body?.approvedTicketId, 64) || undefined,
        requestId: req.nexoContext?.requestId,
      });
      res.status(201).json({ ok: true, breakGlass: event });
    } catch (err) {
      sendApiError(req, res, 400, 'BREAK_GLASS_INVALID', err instanceof Error ? err.message : 'Invalid break-glass request.');
    }
  });

  app.get('/api/v2/platform-admin/release-mode', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    res.json({ ok: true, mode: resolveCurrentReleaseMode() });
  });

  app.get('/api/v2/platform-admin/infrastructure', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const report = await inspectInfrastructureReadiness({ liveProbe: false });
    res.json({ ok: true, ...report });
  });

  app.post('/api/v2/platform-admin/infrastructure/test', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const report = await inspectInfrastructureReadiness({ liveProbe: true });
    res.json({ ok: true, ...report });
  });

  app.post('/api/v2/platform-admin/dr-verify', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const secret = getBackupEncryptionSecret() || crypto.randomBytes(32).toString('hex');
    const usingEphemeralDrillKey = getBackupEncryptionSecret().length < 16;
    import('../persistence/backupService.js').then(async ({ encryptTenantBackup }) => {
      const { verifyDisasterRecoveryDrill } = await import('../persistence/reconciliationService.js');
      const envelope = encryptTenantBackup(
        sanitizeText(req.body?.tenantId, 64) || 'dr_drill_probe',
        { journals: [], stockBalances: [], auditEvents: [] },
        secret,
        90
      );
      const drill = verifyDisasterRecoveryDrill(envelope, secret);
      res.json({ ...drill, usingEphemeralDrillKey });
    }).catch((err) => {
      sendApiError(req, res, 500, 'DR_DRILL_FAILED', err instanceof Error ? err.message : 'DR verification failed.');
    });
  });

  app.get('/api/v2/vinaoffice/collaboration/status', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    import('../vinaoffice/collaborationContract.js').then(({ buildVinaOfficeCollaborationStatus }) => {
      const objConfigured = Boolean(process.env.OBJECT_STORAGE_BUCKET || process.env.S3_BUCKET || process.env.R2_BUCKET);
      res.json(
        buildVinaOfficeCollaborationStatus({
          realtimeConfig: deps.realtimeConfig,
          storageBackend: deps.storageAdapter.health().backend,
          objectStorageConfigured: objConfigured,
        })
      );
    }).catch((err) => {
      sendApiError(req, res, 500, 'VINAOFFICE_STATUS_FAILED', err instanceof Error ? err.message : 'Failed to inspect collaboration status.');
    });
  });

  app.get('/api/v2/platform-admin/providers/status', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    Promise.all([
      import('../adapters/objectStorageAdapter.js'),
      import('../adapters/emailAdapter.js'),
    ])
      .then(([{ resolveObjectStorageConfig }, { resolveEmailProviderStatus, getRecentEmailDeliveryLogs }]) => {
        res.json({
          ok: true,
          objectStorage: resolveObjectStorageConfig(),
          email: resolveEmailProviderStatus(),
          recentEmailDeliveries: getRecentEmailDeliveryLogs(20),
          realtime: deps.realtimeConfig,
          checkedAt: new Date().toISOString(),
        });
      })
      .catch((err) => {
        sendApiError(req, res, 500, 'PROVIDERS_STATUS_FAILED', err instanceof Error ? err.message : 'Failed to inspect providers.');
      });
  });

  app.get('/api/v2/vinaoffice/storage-policy', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    import('../adapters/objectStorageAdapter.js')
      .then(({ resolveObjectStorageConfig }) => {
        res.json({
          ok: true,
          policy: resolveObjectStorageConfig(),
          signedUrlsRequired: true,
          tenantIsolationPrefix: 'tenants/{tenantId}/{domain}/',
        });
      })
      .catch((err) => {
        sendApiError(req, res, 500, 'STORAGE_POLICY_FAILED', err instanceof Error ? err.message : 'Failed to inspect storage policy.');
      });
  });

  app.get('/api/v2/platform-admin/readiness-gates', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const { evaluateV3AcceptanceGates } = await import('./infrastructureStatus.js');
    const report = await evaluateV3AcceptanceGates({ liveProbe: false });
    res.json(report);
  });

  app.get('/api/v2/platform-admin/integrations-hub', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    import('./integrationHub.js')
      .then(({ buildEnterpriseIntegrationHub }) => {
        res.json(buildEnterpriseIntegrationHub());
      })
      .catch((err) => {
        sendApiError(req, res, 500, 'INTEGRATION_HUB_FAILED', err instanceof Error ? err.message : 'Failed to inspect integration hub.');
      });
  });

  app.get('/api/v2/platform-admin/setup-guide.md', async (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const { generateVietnameseSetupGuideMarkdown } = await import('./infrastructureStatus.js');
    const md = await generateVietnameseSetupGuideMarkdown();
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="NEXO-V3.0.0-Owner-Setup-Guide-VI.md"');
    res.setHeader('X-Nexo-Contains-Secrets', 'false');
    res.send(md);
  });
}

