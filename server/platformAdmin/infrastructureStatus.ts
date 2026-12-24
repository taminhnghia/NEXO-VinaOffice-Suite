import { checkPostgresHealth } from '../db/postgresAdapter.js';
import { getBackupEncryptionSecret } from '../persistence/backupService.js';
import { resolveRealtimeProviderConfig } from '../realtime/realtimeProvider.js';

export type ReleaseMode =
  | 'DEVELOPMENT'
  | 'DEMO'
  | 'STAGING'
  | 'PILOT'
  | 'COMMERCIAL_PRODUCTION';

export type ServiceHealthState =
  | 'not_configured'
  | 'configured_unverified'
  | 'connected_verified'
  | 'degraded'
  | 'error';

export type CanonicalServiceState =
  | 'NOT_CONFIGURED'
  | 'CONFIGURED_NOT_VERIFIED'
  | 'CONNECTED_VERIFIED'
  | 'DEGRADED'
  | 'FAILED';

export interface InfrastructureServiceCheck {
  id:
    | 'postgresql'
    | 'upstash_redis'
    | 'firebase_auth'
    | 'firestore'
    | 'object_storage'
    | 'email_provider'
    | 'backup_encryption'
    | 'session_security'
    | 'nexo_one'
    | 'ai_provider'
    | 'realtime_provider'
    | 'payment_gateway';
  label: string;
  requiredForCommercial: boolean;
  status: ServiceHealthState;
  canonicalStatus: CanonicalServiceState;
  latencyMs?: number;
  lastCheckedAt: string;
  detail: string;
  setupHint: string;
  envVars: string[];
}

function toCanonicalState(s: ServiceHealthState): CanonicalServiceState {
  if (s === 'not_configured') return 'NOT_CONFIGURED';
  if (s === 'configured_unverified') return 'CONFIGURED_NOT_VERIFIED';
  if (s === 'connected_verified') return 'CONNECTED_VERIFIED';
  if (s === 'degraded') return 'DEGRADED';
  return 'FAILED';
}

export interface ReleaseReadinessGate {
  mode: ReleaseMode;
  releaseChannel: string;
  deploymentEnvironment: string;
  operationalReadiness: 'ready' | 'pilot_only' | 'blocked';
  commercialProductionAllowed: boolean;
  diagnosticOnly: boolean;
  summary: {
    totalServices: number;
    configuredCount: number;
    verifiedCount: number;
    requiredMissingCount: number;
  };
  blockers: string[];
  services: InfrastructureServiceCheck[];
  checkedAt: string;
}

/**
 * Redacts passwords, URIs, Bearer tokens, and secret-like strings before returning error text.
 */
export function redactSensitiveText(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1***$2')
    .replace(/(https?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1***$2')
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1***')
    .replace(/(sk-[A-Za-z0-9_\-]{8,}|AIza[A-Za-z0-9_\-]{12,})/g, '***')
    .slice(0, 220);
}

export function resolveCurrentReleaseMode(): ReleaseMode {
  const raw = String(process.env.NEXO_RELEASE_MODE || '').trim().toUpperCase();
  const valid: ReleaseMode[] = ['DEVELOPMENT', 'DEMO', 'STAGING', 'PILOT', 'COMMERCIAL_PRODUCTION'];
  return valid.includes(raw as ReleaseMode) ? (raw as ReleaseMode) : 'DEVELOPMENT';
}

export async function inspectInfrastructureReadiness(opts?: { liveProbe?: boolean }): Promise<ReleaseReadinessGate> {
  const live = Boolean(opts?.liveProbe);
  const nowIso = new Date().toISOString();
  const mode = resolveCurrentReleaseMode();
  const releaseChannel = String(process.env.NEXO_RELEASE_CHANNEL || 'stable').trim();
  const deploymentEnvironment = String(process.env.VERCEL_ENV || process.env.NODE_ENV || 'development').trim();

  const pgUrl = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  let pgStatus: ServiceHealthState = pgUrl ? 'configured_unverified' : 'not_configured';
  let pgLatency: number | undefined;
  let pgDetail = pgUrl
    ? 'DATABASE_URL đã khai báo (chưa chạy kiểm tra kết nối trực tiếp).'
    : 'BLOCKED_EXTERNAL_CONFIGURATION: Chưa cấu hình DATABASE_URL (Neon / PostgreSQL).';
  if (pgUrl && live) {
    const res = await checkPostgresHealth();
    pgStatus = res.status;
    pgLatency = res.latencyMs;
    pgDetail =
      res.status === 'connected_verified'
        ? `Kết nối thành công (${res.latencyMs}ms, ${res.appliedMigrations?.length ?? 0} migration).`
        : redactSensitiveText(res.error) || 'Không thể kết nối PostgreSQL.';
  }

  const kvUrl = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
  const kvToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  let redisStatus: ServiceHealthState = kvUrl && kvToken ? 'configured_unverified' : 'not_configured';
  let redisLatency: number | undefined;
  let redisDetail = kvUrl && kvToken ? 'Đã cấu hình Upstash Redis REST (chưa test PING).' : 'Chưa cấu hình UPSTASH_REDIS_REST_URL / TOKEN.';
  if (kvUrl && kvToken && live) {
    const t0 = Date.now();
    try {
      const r = await fetch(kvUrl.replace(/\/+$/, ''), {
        method: 'POST',
        headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['PING']),
      });
      redisLatency = Date.now() - t0;
      if (r.ok) {
        redisStatus = 'connected_verified';
        redisDetail = `PING OK (${redisLatency}ms).`;
      } else {
        redisStatus = 'error';
        redisDetail = `HTTP ${r.status} từ Upstash Redis.`;
      }
    } catch (err) {
      redisStatus = 'error';
      redisDetail = redactSensitiveText(err instanceof Error ? err.message : 'Lỗi kết nối Redis.');
    }
  }

  const fbConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID);
  const objConfigured = Boolean(process.env.OBJECT_STORAGE_BUCKET || process.env.S3_BUCKET || process.env.R2_BUCKET);
  const backupOk = getBackupEncryptionSecret().length >= 16;
  const sessionSecretOk = Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32);
  const nexoOneOk = Boolean(process.env.NEXO_ONE_SERVICE_SECRET && process.env.NEXO_ONE_SERVICE_SECRET.trim().length >= 16);
  const aiOk = Boolean(process.env.GEMINI_API_KEY);
  const rt = resolveRealtimeProviderConfig(Boolean(process.env.VERCEL));
  const payOk = Boolean(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.KOVA_WEBHOOK_SECRET);
  const zeroTrustAll = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';

  const emailOk = Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_PROVIDER_API_KEY || process.env.SMTP_HOST);

  const rawServices: Array<Omit<InfrastructureServiceCheck, 'canonicalStatus'>> = [
    {
      id: 'postgresql',
      label: 'PostgreSQL (Dữ liệu nghiệp vụ chính)',
      requiredForCommercial: true,
      status: pgStatus,
      latencyMs: pgLatency,
      lastCheckedAt: nowIso,
      detail: pgDetail,
      setupHint: 'Thiết lập DATABASE_URL (Neon/managed Postgres) và chạy node scripts/run-pg-migrations.mjs --up.',
      envVars: ['DATABASE_URL', 'PG_SSL', 'PG_POOL_MAX'],
    },
    {
      id: 'upstash_redis',
      label: 'Redis / Upstash (CAS & Rate Limit)',
      requiredForCommercial: true,
      status: redisStatus,
      latencyMs: redisLatency,
      lastCheckedAt: nowIso,
      detail: redisDetail,
      setupHint: 'Thiết lập UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.',
      envVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
    },
    {
      id: 'firebase_auth',
      label: 'Firebase Authentication',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: fbConfigured ? 'Đã khai báo Firebase project ID.' : 'Chưa khai báo FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID.',
      setupHint: 'Kiểm tra firebase-applet-config.json và Authorized Domains.',
      envVars: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'],
    },
    {
      id: 'firestore',
      label: 'Cloud Firestore & Rules',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: fbConfigured ? 'Bản dự thảo docs/firestore.rules.v2.13.draft chờ chạy Emulator (thiếu Java runtime).' : 'Chưa cấu hình Firestore.',
      setupHint: 'Chạy Firebase Emulator trên máy/CI có Java 17+ theo tests/firestore-rules-spec.md.',
      envVars: ['FIREBASE_PROJECT_ID'],
    },
    {
      id: 'object_storage',
      label: 'Object Storage (R2 / S3 / GCS)',
      requiredForCommercial: false,
      status: objConfigured ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: objConfigured ? 'Đã cấu hình bucket lưu trữ đính kèm.' : 'Chưa cấu hình OBJECT_STORAGE_BUCKET.',
      setupHint: 'Thiết lập Cloudflare R2 / S3 / GCS cho tệp VinaOffice & đính kèm ERP bền vững.',
      envVars: ['OBJECT_STORAGE_BUCKET'],
    },
    {
      id: 'email_provider',
      label: 'Email / Notification Provider',
      requiredForCommercial: false,
      status: emailOk ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: emailOk ? 'Đã khai báo cấu hình gửi Email (chưa kiểm tra gửi thật).' : 'Chưa cấu hình RESEND_API_KEY / EMAIL_PROVIDER_API_KEY / SMTP_HOST.',
      setupHint: 'Thiết lập dịch vụ email giao dịch cho mời thành viên, duyệt phiếu và cảnh báo.',
      envVars: ['RESEND_API_KEY', 'EMAIL_PROVIDER_API_KEY', 'SMTP_HOST'],
    },
    {
      id: 'backup_encryption',
      label: 'Backup Encryption (AES-256-GCM)',
      requiredForCommercial: true,
      status: backupOk ? 'connected_verified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: backupOk ? 'BACKUP_ENCRYPTION_KEY đạt chuẩn >= 16 ký tự.' : 'Chưa cấu hình BACKUP_ENCRYPTION_KEY.',
      setupHint: 'Đặt chuỗi ngẫu nhiên >= 32 ký tự trong biến môi trường server.',
      envVars: ['BACKUP_ENCRYPTION_KEY'],
    },
    {
      id: 'session_security',
      label: 'Session Security (Signing Key)',
      requiredForCommercial: true,
      status: sessionSecretOk ? 'connected_verified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: sessionSecretOk ? 'SESSION_SECRET đạt chuẩn >= 32 ký tự.' : 'Chưa đặt SESSION_SECRET cố định (đang dùng khóa tạm theo tiến trình).',
      setupHint: 'Tạo chuỗi hex 64 ký tự và cấu hình SESSION_SECRET trên Vercel/server.',
      envVars: ['SESSION_SECRET'],
    },
    {
      id: 'nexo_one',
      label: 'NEXO One (S2S HMAC Partner)',
      requiredForCommercial: false,
      status: nexoOneOk ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: nexoOneOk ? 'Đã cấu hình NEXO_ONE_SERVICE_SECRET.' : 'Chưa cấu hình NEXO_ONE_SERVICE_SECRET (hoa hồng tắt).',
      setupHint: 'Đồng bộ khóa HMAC với nền tảng https://nexoone.asia/.',
      envVars: ['NEXO_ONE_SERVICE_SECRET'],
    },
    {
      id: 'ai_provider',
      label: 'AI Copilot (Gemini Server-Side)',
      requiredForCommercial: false,
      status: aiOk ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: aiOk ? `Model cấu hình: ${process.env.NEXO_AI_MODEL || 'gemini-helium'}.` : 'Chưa cấu hình GEMINI_API_KEY.',
      setupHint: 'Cấu hình GEMINI_API_KEY phía server (không bao giờ đưa ra trình duyệt).',
      envVars: ['GEMINI_API_KEY', 'NEXO_AI_MODEL'],
    },
    {
      id: 'realtime_provider',
      label: 'Realtime Provider (WebSocket)',
      requiredForCommercial: false,
      status: rt.mode === 'managed_external' ? 'configured_unverified' : rt.mode === 'stateful_ws' ? 'connected_verified' : 'degraded',
      lastCheckedAt: nowIso,
      detail: `Chế độ hiện tại: ${rt.mode}.`,
      setupHint: 'Trên Vercel Serverless, đặt NEXO_REALTIME_WS_URL (wss://...) cho cộng tác trực tiếp.',
      envVars: ['NEXO_REALTIME_WS_URL'],
    },
    {
      id: 'payment_gateway',
      label: 'Payment Gateway (Sandbox Only)',
      requiredForCommercial: false,
      status: payOk ? 'configured_unverified' : 'not_configured',
      lastCheckedAt: nowIso,
      detail: payOk ? 'Webhook secret đã khai báo (chế độ sandbox vẫn giữ an toàn).' : 'Chưa kích hoạt cổng thanh toán thật — dùng duyệt hóa đơn pilot thủ công.',
      setupHint: 'Hoàn tất đối soát merchant trước khi bật thanh toán trực tuyến.',
      envVars: ['NEXO_PAYMENT_WEBHOOK_SECRET'],
    },
  ];
  const services: InfrastructureServiceCheck[] = rawServices.map((s) => ({
    ...s,
    canonicalStatus: toCanonicalState(s.status),
  }));

  // Commercial production strictly requires verified live connectivity — env var presence alone is NOT enough!
  const blockers: string[] = [];
  if (pgStatus !== 'connected_verified') blockers.push('PostgreSQL chưa được kiểm thử kết nối trực tiếp thành công (env var đơn thuần không đủ).');
  if (redisStatus !== 'connected_verified') blockers.push('Redis/Upstash chưa được kiểm thử PING trực tiếp thành công.');
  if (!backupOk) blockers.push('BACKUP_ENCRYPTION_KEY chưa đạt chuẩn tối thiểu 16 ký tự.');
  if (!sessionSecretOk) blockers.push('SESSION_SECRET cố định (>= 32 ký tự) chưa được cấu hình.');
  if (!zeroTrustAll) blockers.push('NEXO_ZERO_TRUST_ENFORCE_ALL chưa bật sau khi di chuyển toàn bộ client fetch.');
  if (!fbConfigured) blockers.push('Firebase Auth/Firestore chưa được xác minh cấu hình môi trường.');

  const commercialProductionAllowed = blockers.length === 0;
  const operationalReadiness = commercialProductionAllowed
    ? 'ready'
    : pgStatus === 'not_configured'
      ? 'blocked'
      : 'pilot_only';

  const configuredCount = services.filter((s) => s.canonicalStatus !== 'NOT_CONFIGURED').length;
  const verifiedCount = services.filter((s) => s.canonicalStatus === 'CONNECTED_VERIFIED').length;
  const requiredMissingCount = services.filter(
    (s) => s.requiredForCommercial && s.canonicalStatus === 'NOT_CONFIGURED'
  ).length;

  return {
    mode,
    releaseChannel,
    deploymentEnvironment,
    operationalReadiness,
    commercialProductionAllowed,
    diagnosticOnly: !live,
    summary: {
      totalServices: services.length,
      configuredCount,
      verifiedCount,
      requiredMissingCount,
    },
    blockers,
    services,
    checkedAt: nowIso,
  };
}
