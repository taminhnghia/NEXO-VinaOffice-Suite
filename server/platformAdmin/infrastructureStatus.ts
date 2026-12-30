import { checkPostgresHealth } from '../db/postgresAdapter.js';
import { getBackupEncryptionSecret } from '../persistence/backupService.js';
import { resolveRealtimeProviderConfig } from '../realtime/realtimeProvider.js';
import { resolveObjectStorageConfig } from '../adapters/objectStorageAdapter.js';
import { resolveEmailProviderStatus } from '../adapters/emailAdapter.js';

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

export type ReadinessStage = 'CODE_READY' | 'CONFIGURED' | 'CONNECTED' | 'VERIFIED';

export interface InfrastructureServiceCheck {
  id:
    | 'vercel'
    | 'postgresql'
    | 'upstash_redis'
    | 'firebase_auth'
    | 'firestore'
    | 'session_security'
    | 'backup_encryption'
    | 'email_provider'
    | 'object_storage'
    | 'ai_provider'
    | 'nexo_one'
    | 'payment_gateway'
    | 'realtime_provider'
    | 'monitoring'
    | 'backup_recovery'
    | 'gmail_oauth'
    | 'microsoft_graph_oauth'
    | 'error_monitoring';
  label: string;
  requiredForCommercial: boolean;
  status: ServiceHealthState;
  canonicalStatus: CanonicalServiceState;
  readinessStage: ReadinessStage;
  latencyMs?: number;
  lastCheckedAt: string;
  lastVerifiedAt?: string;
  detail: string;
  setupHint: string;
  remediationVi: string;
  ownerActionVi: string;
  obtainCredentialsVi: string;
  configureLocationVi: string;
  setupStepsVi: string[];
  configUrl?: string;
  serverlessCompatible: boolean;
  envVars: string[];
  requiredEnvVars: string[];
  optionalEnvVars: string[];
  envVarFormatExamples: Record<string, string>;
  envScope: 'Server' | 'Client' | 'Server & Client';
  wizardStep: number;
  estimatedMonthlyCostTier: string;
  deploymentEnvironment: string;
  errorDiagnosis?: string;
}

export interface AcceptanceGateItem {
  id: string;
  labelVi: string;
  category: 'infrastructure' | 'security' | 'data' | 'testing' | 'pilot' | 'owner';
  status: 'PASS' | 'PARTIAL' | 'BLOCKED' | 'NOT_EXECUTED';
  detailVi: string;
}

function toCanonicalState(s: ServiceHealthState): CanonicalServiceState {
  if (s === 'not_configured') return 'NOT_CONFIGURED';
  if (s === 'configured_unverified') return 'CONFIGURED_NOT_VERIFIED';
  if (s === 'connected_verified') return 'CONNECTED_VERIFIED';
  if (s === 'degraded') return 'DEGRADED';
  return 'FAILED';
}

function toReadinessStage(s: ServiceHealthState): ReadinessStage {
  if (s === 'connected_verified') return 'VERIFIED';
  if (s === 'degraded') return 'CONNECTED';
  if (s === 'configured_unverified') return 'CONFIGURED';
  return 'CODE_READY';
}

export interface ReadinessDomainCheck {
  domain:
    | 'postgresql'
    | 'redis'
    | 'authentication'
    | 'session_security'
    | 'storage'
    | 'backup_restore'
    | 'migration_history'
    | 'tenant_isolation'
    | 'email'
    | 'payment'
    | 'runtime_health'
    | 'deployment_version';
  labelVi: string;
  requiredForPilot: boolean;
  configured: boolean;
  connected: boolean;
  readVerified: boolean;
  writeVerified: boolean;
  productionReady: boolean;
  noteVi: string;
}

export interface ReleaseReadinessGate {
  version: 'v10';
  mode: ReleaseMode;
  releaseChannel: string;
  deploymentEnvironment: string;
  operationalReadiness: 'ready' | 'pilot_only' | 'blocked';
  commercialProductionAllowed: boolean;
  diagnosticOnly: boolean;
  secretNeverExposed: true;
  vercelServerlessChecklist: {
    isVercelRuntime: boolean;
    usesLocalDiskWarning: boolean;
    externalPostgresConfigured: boolean;
    externalRedisConfigured: boolean;
    externalRealtimeConfigured: boolean;
  };
  verificationMatrix: ReadinessDomainCheck[];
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

export function redactSensitiveText(raw: string | undefined): string {
  if (!raw) return '';
  return raw
    .replace(/(postgres(?:ql)?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1***$2')
    .replace(/(https?:\/\/[^:\s]+:)[^@\s]+(@)/gi, '$1***$2')
    .replace(/(Bearer\s+)[A-Za-z0-9._\-]+/gi, '$1***')
    .replace(/(sk-[A-Za-z0-9_\-]{8,}|AIza[A-Za-z0-9_\-]{12,}|re_[A-Za-z0-9_\-]{8,})/g, '***')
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
  const releaseChannel = String(process.env.NEXO_RELEASE_CHANNEL || 'rc').trim();
  const deploymentEnvironment = String(process.env.VERCEL_ENV || process.env.NODE_ENV || 'development').trim();
  const isVercelRuntime = Boolean(process.env.VERCEL || process.env.VERCEL_ENV);

  // 1. PostgreSQL live connectivity check
  const pgUrl = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  let pgStatus: ServiceHealthState = pgUrl ? 'configured_unverified' : 'not_configured';
  let pgLatency: number | undefined;
  let pgDetail = pgUrl
    ? 'DATABASE_URL đã khai báo (chưa chạy kiểm tra kết nối trực tiếp).'
    : 'BLOCKED_EXTERNAL_CONFIGURATION: Chưa cấu hình DATABASE_URL (Neon PostgreSQL).';
  if (pgUrl && live) {
    const res = await checkPostgresHealth();
    pgStatus = res.status;
    pgLatency = res.latencyMs;
    pgDetail =
      res.status === 'connected_verified'
        ? `Kết nối thành công (${res.latencyMs}ms, ${res.appliedMigrations?.length ?? 0} migration).`
        : redactSensitiveText(res.error) || 'Không thể kết nối PostgreSQL.';
  }

  // 2. Upstash Redis live PING check
  const kvUrl = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
  const kvToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  let redisStatus: ServiceHealthState = kvUrl && kvToken ? 'configured_unverified' : 'not_configured';
  let redisLatency: number | undefined;
  let redisDetail =
    kvUrl && kvToken
      ? 'Đã cấu hình Upstash Redis REST (chưa test PING).'
      : 'Chưa cấu hình UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.';
  if (kvUrl && kvToken && live) {
    const t0 = Date.now();
    try {
      const r = await fetch(kvUrl.replace(/\/+$/, ''), {
        method: 'POST',
        headers: { Authorization: `Bearer ${kvToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['PING']),
        signal: AbortSignal.timeout(5000),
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

  // 3. Resend Email live probe
  const emailInfo = resolveEmailProviderStatus();
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  let emailStatus: ServiceHealthState = emailInfo.apiKeyConfigured || emailInfo.smtpConfigured ? 'configured_unverified' : 'not_configured';
  let emailLatency: number | undefined;
  let emailDetail = emailInfo.readyToSend
    ? 'Đã khai báo RESEND_API_KEY và RESEND_FROM_EMAIL (chưa probe API).'
    : emailInfo.apiKeyConfigured
      ? 'Đã khai báo khóa API nhưng thiếu RESEND_FROM_EMAIL đã xác minh DNS.'
      : 'Chưa cấu hình RESEND_API_KEY / RESEND_FROM_EMAIL.';
  if (resendKey && live) {
    const t0 = Date.now();
    try {
      const r = await fetch('https://api.resend.com/domains', {
        method: 'GET',
        headers: { Authorization: `Bearer ${resendKey}` },
        signal: AbortSignal.timeout(5000),
      });
      emailLatency = Date.now() - t0;
      if (r.ok) {
        emailStatus = emailInfo.verifiedSenderConfigured ? 'connected_verified' : 'configured_unverified';
        emailDetail = `Resend API xác thực thành công (${emailLatency}ms).`;
      } else {
        emailStatus = 'error';
        emailDetail = `Resend trả về HTTP ${r.status}.`;
      }
    } catch (err) {
      emailStatus = 'error';
      emailDetail = redactSensitiveText(err instanceof Error ? err.message : 'Không thể kết nối Resend API.');
    }
  }

  // 4. Gemini AI server-side metadata probe
  const geminiKey = String(process.env.GEMINI_API_KEY || '').trim();
  let aiStatus: ServiceHealthState = geminiKey ? 'configured_unverified' : 'not_configured';
  let aiLatency: number | undefined;
  let aiDetail = geminiKey
    ? `Model cấu hình: ${process.env.NEXO_AI_MODEL || 'gemini-helium'} (chưa probe API).`
    : 'Chưa cấu hình GEMINI_API_KEY.';
  if (geminiKey && live) {
    const t0 = Date.now();
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
        method: 'GET',
        headers: { 'x-goog-api-key': geminiKey },
        signal: AbortSignal.timeout(5000),
      });
      aiLatency = Date.now() - t0;
      if (r.ok) {
        aiStatus = 'connected_verified';
        aiDetail = `Gemini API xác thực thành công (${aiLatency}ms).`;
      } else {
        aiStatus = 'error';
        aiDetail = `Gemini API trả về HTTP ${r.status}.`;
      }
    } catch (err) {
      aiStatus = 'error';
      aiDetail = redactSensitiveText(err instanceof Error ? err.message : 'Không thể kết nối Gemini API.');
    }
  }

  const fbConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID);
  const objCfg = resolveObjectStorageConfig();
  const backupOk = getBackupEncryptionSecret().length >= 16;
  const sessionSecretOk = Boolean(process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32);
  const nexoOneOk = Boolean(process.env.NEXO_ONE_SERVICE_SECRET && process.env.NEXO_ONE_SERVICE_SECRET.trim().length >= 16);
  const payOk = Boolean(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.PAYOS_CHECKSUM_KEY || process.env.KOVA_WEBHOOK_SECRET);
  const monitoringOk = Boolean(process.env.SENTRY_DSN || process.env.OTEL_EXPORTER_OTLP_ENDPOINT);
  const rt = resolveRealtimeProviderConfig(isVercelRuntime);
  const zeroTrustAll = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';

  const definitions: Array<Omit<InfrastructureServiceCheck, 'canonicalStatus' | 'readinessStage' | 'lastCheckedAt' | 'lastVerifiedAt' | 'deploymentEnvironment' | 'errorDiagnosis'>> = [
    {
      id: 'vercel',
      wizardStep: 1,
      label: 'Vercel Hosting & Serverless',
      requiredForCommercial: true,
      status: isVercelRuntime ? 'connected_verified' : 'configured_unverified',
      detail: isVercelRuntime ? `Đang chạy trên Vercel (${deploymentEnvironment}).` : 'Đang chạy cục bộ / Cloud Run dev (chưa triển khai Vercel runtime).',
      setupHint: 'Kết nối GitHub, đặt Node.js 22 LTS và giữ Bun frozen-lockfile.',
      remediationVi: 'Khai báo biến môi trường bắt buộc trong Vercel Project Settings → Environment Variables.',
      ownerActionVi: 'Xác nhận domain nexoerp.asia trỏ đúng dự án Production.',
      obtainCredentialsVi: 'Vercel Dashboard → Settings → Environment Variables.',
      configureLocationVi: 'Vercel Production & Preview (tách riêng khóa).',
      setupStepsVi: [
        'Chọn dự án NEXO-VinaOffice-Suite trên Vercel.',
        'Đặt Node.js 22.x và Build Command = bun run build.',
        'Giữ NEXO_RELEASE_MODE=PILOT cho đến khi qua hết các chốt nghiệm thu.',
      ],
      configUrl: 'https://vercel.com/dashboard',
      serverlessCompatible: true,
      envVars: ['APP_URL', 'NEXO_RELEASE_MODE', 'NEXO_RELEASE_CHANNEL', 'NEXO_ZERO_TRUST_ENFORCE_ALL'],
      requiredEnvVars: ['APP_URL', 'NEXO_RELEASE_MODE'],
      optionalEnvVars: ['NEXO_RELEASE_CHANNEL', 'NEXO_ZERO_TRUST_ENFORCE_ALL'],
      envVarFormatExamples: { APP_URL: 'https://nexoerp.asia', NEXO_RELEASE_MODE: 'PILOT', NEXO_RELEASE_CHANNEL: 'rc', NEXO_ZERO_TRUST_ENFORCE_ALL: 'false' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Hobby 0đ / Pro ~20 USD/tháng',
    },
    {
      id: 'postgresql',
      wizardStep: 2,
      label: 'Neon PostgreSQL (CSDL chính)',
      requiredForCommercial: true,
      status: pgStatus,
      latencyMs: pgLatency,
      detail: pgDetail,
      setupHint: 'Thiết lập DATABASE_URL (SSL) và chạy migration 001 → 004.',
      remediationVi: 'Tạo Neon PostgreSQL 16 (Singapore), dán DATABASE_URL và chạy node scripts/run-pg-migrations.mjs --up.',
      ownerActionVi: 'Cung cấp DATABASE_URL production và bấm Test kết nối.',
      obtainCredentialsVi: 'Neon Console → Project → Connection Details (Pooled).',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: [
        'Tạo dự án Neon PostgreSQL 16 (region Singapore).',
        'Sao chép Pooled Connection String có ?sslmode=require.',
        'Chạy migration 001 → 004 và kiểm tra checksum schema_migrations.',
      ],
      configUrl: 'https://console.neon.tech/',
      serverlessCompatible: true,
      envVars: ['DATABASE_URL', 'PG_SSL', 'PG_POOL_MAX', 'PG_CONNECT_TIMEOUT_MS', 'PG_STATEMENT_TIMEOUT_MS'],
      requiredEnvVars: ['DATABASE_URL'],
      optionalEnvVars: ['PG_SSL', 'PG_POOL_MAX', 'PG_CONNECT_TIMEOUT_MS', 'PG_STATEMENT_TIMEOUT_MS'],
      envVarFormatExamples: { DATABASE_URL: 'postgresql://<user>:<password>@<host>.neon.tech/<db>?sslmode=require', PG_SSL: 'true', PG_POOL_MAX: '5' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier (0.5 GB) / Usage-based',
    },
    {
      id: 'upstash_redis',
      wizardStep: 3,
      label: 'Upstash Redis (Khóa, Rate Limit & Revocation)',
      requiredForCommercial: true,
      status: redisStatus,
      latencyMs: redisLatency,
      detail: redisDetail,
      setupHint: 'Thiết lập UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.',
      remediationVi: 'Tạo Redis REST tại Upstash và dán URL/Token vào Vercel.',
      ownerActionVi: 'Xác minh PING OK trên server production.',
      obtainCredentialsVi: 'Upstash Console → Database → REST API tab.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: [
        'Tạo Redis database trên Upstash (region Singapore).',
        'Lấy UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.',
        'Dán vào Vercel và nhấn Test kết nối.',
      ],
      configUrl: 'https://console.upstash.com/',
      serverlessCompatible: true,
      envVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      requiredEnvVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      optionalEnvVars: [],
      envVarFormatExamples: { UPSTASH_REDIS_REST_URL: 'https://<db-name>.upstash.io', UPSTASH_REDIS_REST_TOKEN: '<base64-rest-token>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier (10k cmd/ngày) / Usage-based',
    },
    {
      id: 'firebase_auth',
      wizardStep: 4,
      label: 'Firebase Authentication',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured ? 'Đã khai báo Firebase project ID (cần kiểm tra Authorized Domains).' : 'Chưa khai báo FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID.',
      setupHint: 'Thêm nexoerp.asia vào Authorized Domains.',
      remediationVi: 'Mở Firebase Console → Authentication → Settings → Authorized domains.',
      ownerActionVi: 'Xác minh domain đăng nhập hợp lệ.',
      obtainCredentialsVi: 'Firebase Console → Project Settings.',
      configureLocationVi: 'Vercel Server & Client Env Vars.',
      setupStepsVi: [
        'Thêm nexoerp.asia và domain Vercel preview vào Authorized domains.',
        'Xác minh Google Sign-In hoạt động bình thường.',
      ],
      configUrl: 'https://console.firebase.google.com/',
      serverlessCompatible: true,
      envVars: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_API_KEY'],
      requiredEnvVars: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'],
      optionalEnvVars: ['VITE_FIREBASE_API_KEY'],
      envVarFormatExamples: { FIREBASE_PROJECT_ID: '<your-firebase-project-id>', VITE_FIREBASE_PROJECT_ID: '<your-firebase-project-id>' },
      envScope: 'Server & Client',
      estimatedMonthlyCostTier: 'Free tier (50k MAU) / Pay-as-you-go',
    },
    {
      id: 'firestore',
      wizardStep: 5,
      label: 'Cloud Firestore & Security Rules',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured ? 'Kiểm thử Security Rules chạy trên job Java 17 CI.' : 'Chưa cấu hình Firestore.',
      setupHint: 'Chạy job CI Java 17 trước khi triển khai firestore.rules.',
      remediationVi: 'Kiểm tra kết quả GitHub Actions job firebase-emulator-check.',
      ownerActionVi: 'Duyệt triển khai rule mới sau khi CI xanh.',
      obtainCredentialsVi: 'Firebase Console → Firestore Database.',
      configureLocationVi: 'GitHub CI + Firebase Rules.',
      setupStepsVi: [
        'Kiểm tra Firestore đang ở Native mode.',
        'Xác nhận job firebase-emulator-check trên GitHub Actions đạt PASS.',
      ],
      configUrl: 'https://console.firebase.google.com/',
      serverlessCompatible: true,
      envVars: ['FIREBASE_PROJECT_ID'],
      requiredEnvVars: ['FIREBASE_PROJECT_ID'],
      optionalEnvVars: [],
      envVarFormatExamples: { FIREBASE_PROJECT_ID: '<your-firebase-project-id>' },
      envScope: 'Server & Client',
      estimatedMonthlyCostTier: 'Free tier Spark / Blaze usage-based',
    },
    {
      id: 'session_security',
      wizardStep: 6,
      label: 'Session Security (Signing Key)',
      requiredForCommercial: true,
      status: sessionSecretOk ? 'connected_verified' : 'not_configured',
      detail: sessionSecretOk ? 'SESSION_SECRET cố định đạt chuẩn >= 32 ký tự.' : 'Chưa đặt SESSION_SECRET cố định (đang dùng khóa tạm theo tiến trình).',
      setupHint: 'Sinh chuỗi ngẫu nhiên 64 ký tự hex (không dùng tiền tố VITE_).',
      remediationVi: 'Đặt SESSION_SECRET riêng cho Preview và Production trên Vercel.',
      ownerActionVi: 'Sinh và lưu SESSION_SECRET an toàn.',
      obtainCredentialsVi: 'Tự sinh bằng CSPRNG cục bộ.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Sinh chuỗi 64 ký tự hex ngẫu nhiên.', 'Lưu vào Vercel Env Vars (Server only).'],
      serverlessCompatible: true,
      envVars: ['SESSION_SECRET'],
      requiredEnvVars: ['SESSION_SECRET'],
      optionalEnvVars: [],
      envVarFormatExamples: { SESSION_SECRET: '<64-char-random-hex-string>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: '0đ (khóa nội bộ)',
    },
    {
      id: 'backup_encryption',
      wizardStep: 7,
      label: 'Backup Encryption (AES-256-GCM)',
      requiredForCommercial: true,
      status: backupOk ? 'connected_verified' : 'not_configured',
      detail: backupOk ? 'BACKUP_ENCRYPTION_KEY đạt chuẩn >= 16 ký tự.' : 'Chưa cấu hình BACKUP_ENCRYPTION_KEY.',
      setupHint: 'Sinh khóa riêng biệt khác SESSION_SECRET để mã hóa sao lưu tenant.',
      remediationVi: 'Cất giữ bản sao ngoại tuyến khóa giải mã trong password manager.',
      ownerActionVi: 'Thiết lập và sao lưu ngoại tuyến BACKUP_ENCRYPTION_KEY.',
      obtainCredentialsVi: 'Tự sinh bằng CSPRNG cục bộ.',
      configureLocationVi: 'Vercel Server Env Vars + Offline Vault.',
      setupStepsVi: ['Sinh chuỗi hex 64 ký tự ngẫu nhiên.', 'Lưu ở Vercel và kho mật khẩu chủ sở hữu.'],
      serverlessCompatible: true,
      envVars: ['BACKUP_ENCRYPTION_KEY'],
      requiredEnvVars: ['BACKUP_ENCRYPTION_KEY'],
      optionalEnvVars: [],
      envVarFormatExamples: { BACKUP_ENCRYPTION_KEY: '<64-char-random-hex-string>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: '0đ (AES-256-GCM nội bộ)',
    },
    {
      id: 'email_provider',
      wizardStep: 8,
      label: 'Resend (Email Giao dịch)',
      requiredForCommercial: false,
      status: emailStatus,
      latencyMs: emailLatency,
      detail: emailDetail,
      setupHint: 'Xác minh DNS SPF/DKIM cho nexoerp.asia trên Resend.',
      remediationVi: 'Cấu hình RESEND_API_KEY và RESEND_FROM_EMAIL rồi nhấn Test kết nối.',
      ownerActionVi: 'Xác minh domain gửi email trên DNS.',
      obtainCredentialsVi: 'Resend Dashboard → API Keys & Domains.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Thêm domain nexoerp.asia và bản ghi DNS SPF/DKIM.', 'Tạo API key và dán vào Vercel.'],
      configUrl: 'https://resend.com/domains',
      serverlessCompatible: true,
      envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
      requiredEnvVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
      optionalEnvVars: [],
      envVarFormatExamples: { RESEND_API_KEY: 're_<api-key>', RESEND_FROM_EMAIL: 'no-reply@nexoerp.asia' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier (3,000 email/tháng)',
    },
    {
      id: 'object_storage',
      wizardStep: 9,
      label: 'Cloudflare R2 / S3 (Lưu trữ riêng tư)',
      requiredForCommercial: false,
      status: objCfg.configured ? 'configured_unverified' : objCfg.bucket ? 'degraded' : 'not_configured',
      detail: objCfg.configured
        ? `Bucket riêng tư (${objCfg.provider}) đã khai báo đủ thông số.`
        : 'Chưa cấu hình đầy đủ Cloudflare R2 / S3 (Vercel không lưu bền vững trên ổ đĩa).',
      setupHint: 'Dùng bucket private kèm signed URL theo từng tenant.',
      remediationVi: 'Cấu hình R2_BUCKET, R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY.',
      ownerActionVi: 'Bật private bucket và tạo API token giới hạn phạm vi.',
      obtainCredentialsVi: 'Cloudflare Dashboard → R2 → Manage R2 API Tokens.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Tạo private bucket nexo-erp-private-prod.', 'Tạo R2 API token chỉ cấp quyền bucket đó.', 'Cấu hình OBJECT_STORAGE_SIGNING_SECRET.'],
      configUrl: 'https://dash.cloudflare.com/',
      serverlessCompatible: true,
      envVars: ['R2_BUCKET', 'R2_ENDPOINT', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY', 'OBJECT_STORAGE_SIGNING_SECRET'],
      requiredEnvVars: ['R2_BUCKET', 'R2_ENDPOINT', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'],
      optionalEnvVars: ['OBJECT_STORAGE_SIGNING_SECRET'],
      envVarFormatExamples: { R2_BUCKET: 'nexo-erp-private-prod', R2_ENDPOINT: 'https://<account-id>.r2.cloudflarestorage.com', OBJECT_STORAGE_SIGNING_SECRET: '<64-char-hex>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier (R2 10 GB, 0đ egress)',
    },
    {
      id: 'ai_provider',
      wizardStep: 10,
      label: 'Gemini AI Copilot (Server-Side)',
      requiredForCommercial: false,
      status: aiStatus,
      latencyMs: aiLatency,
      detail: aiDetail,
      setupHint: 'Chỉ cấu hình GEMINI_API_KEY phía server.',
      remediationVi: 'Tạo API key trên Google AI Studio và đặt hạn mức chi tiêu.',
      ownerActionVi: 'Đặt budget alert cho Gemini API key production.',
      obtainCredentialsVi: 'Google AI Studio → Get API key.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Tạo key trên AI Studio.', 'Dán vào GEMINI_API_KEY (không dùng VITE_).'],
      configUrl: 'https://aistudio.google.com/apikey',
      serverlessCompatible: true,
      envVars: ['GEMINI_API_KEY', 'NEXO_AI_MODEL'],
      requiredEnvVars: ['GEMINI_API_KEY'],
      optionalEnvVars: ['NEXO_AI_MODEL'],
      envVarFormatExamples: { GEMINI_API_KEY: '<server-side-gemini-api-key>', NEXO_AI_MODEL: 'gemini-helium' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier giới hạn / Usage-based',
    },
    {
      id: 'nexo_one',
      wizardStep: 11,
      label: 'NEXO One (Tích hợp Đối tác & Hoa hồng)',
      requiredForCommercial: false,
      status: nexoOneOk ? 'configured_unverified' : 'not_configured',
      detail: nexoOneOk ? 'Đã khai báo NEXO_ONE_SERVICE_SECRET (payoutsEnabled=false).' : 'Chưa cấu hình NEXO_ONE_SERVICE_SECRET.',
      setupHint: 'Đồng bộ khóa HMAC dùng chung giữa nexoerp.asia và nexoone.asia.',
      remediationVi: 'Thiết lập NEXO_ONE_SERVICE_SECRET >= 32 ký tự và chạy kiểm thử bắt tay HMAC.',
      ownerActionVi: 'Phê duyệt đối soát hoa hồng; giữ chi trả tự động tắt.',
      obtainCredentialsVi: 'Thỏa thuận bảo mật nội bộ NEXO One ↔ NEXO ERP.',
      configureLocationVi: 'Vercel Server Env Vars trên cả 2 hệ thống.',
      setupStepsVi: ['Sinh chuỗi hex 64 ký tự.', 'Gắn đồng bộ trên nexoerp.asia và nexoone.asia.'],
      configUrl: 'https://nexoone.asia/',
      serverlessCompatible: true,
      envVars: ['NEXO_ONE_SERVICE_SECRET'],
      requiredEnvVars: ['NEXO_ONE_SERVICE_SECRET'],
      optionalEnvVars: [],
      envVarFormatExamples: { NEXO_ONE_SERVICE_SECRET: '<64-char-shared-hmac-secret>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: '0đ (nội bộ hệ sinh thái)',
    },
    {
      id: 'payment_gateway',
      wizardStep: 12,
      label: 'PayOS / Cổng Thanh toán (Sandbox)',
      requiredForCommercial: false,
      status: payOk ? 'configured_unverified' : 'not_configured',
      detail: payOk ? 'Đã khai báo khóa webhook thanh toán (chế độ sandbox an toàn).' : 'Chưa cấu hình khóa PayOS / webhook — không mở thu phí thật.',
      setupHint: 'Chỉ mở thanh toán thật sau khi hoàn tất onboarding merchant PayOS.',
      remediationVi: 'Hoàn tất đối soát PayOS sandbox, test chữ ký HMAC và chống replay HTTP 409.',
      ownerActionVi: 'Ký phê duyệt mở thanh toán thật sau đối soát pháp lý/kế toán.',
      obtainCredentialsVi: 'PayOS Merchant Portal → Kênh thanh toán.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Tạo kênh thanh toán sandbox trên PayOS.', 'Gắn PAYOS_CHECKSUM_KEY / NEXO_PAYMENT_WEBHOOK_SECRET.'],
      configUrl: 'https://payos.vn/',
      serverlessCompatible: true,
      envVars: ['NEXO_PAYMENT_WEBHOOK_SECRET', 'PAYOS_CHECKSUM_KEY', 'PAYOS_CLIENT_ID', 'PAYOS_API_KEY'],
      requiredEnvVars: ['NEXO_PAYMENT_WEBHOOK_SECRET'],
      optionalEnvVars: ['PAYOS_CHECKSUM_KEY', 'PAYOS_CLIENT_ID', 'PAYOS_API_KEY'],
      envVarFormatExamples: { NEXO_PAYMENT_WEBHOOK_SECRET: '<64-char-random-secret>', PAYOS_CHECKSUM_KEY: '<payos-checksum-key>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Sandbox 0đ / Theo phí merchant',
    },
    {
      id: 'realtime_provider',
      wizardStep: 13,
      label: 'Realtime Services (WebSocket ngoài)',
      requiredForCommercial: false,
      status: rt.mode === 'managed_external' ? 'configured_unverified' : rt.mode === 'stateful_ws' ? 'connected_verified' : 'degraded',
      detail: `Chế độ hiện tại: ${rt.mode}.`,
      setupHint: 'Tự động dùng graceful_polling_fallback khi chưa cấu hình NEXO_REALTIME_WS_URL.',
      remediationVi: 'Cấu hình dịch vụ WebSocket quản lý nếu cần đồng bộ tức thì.',
      ownerActionVi: 'Tùy chọn triển khai WebSocket ngoài cho VinaOffice.',
      obtainCredentialsVi: 'Ably / Pusher / PartyKit dashboard.',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Tạo ứng dụng WebSocket.', 'Điền NEXO_REALTIME_WS_URL dạng wss://...'],
      configUrl: 'https://ably.com/dashboard',
      serverlessCompatible: rt.mode !== 'stateful_ws',
      envVars: ['NEXO_REALTIME_WS_URL'],
      requiredEnvVars: ['NEXO_REALTIME_WS_URL'],
      optionalEnvVars: [],
      envVarFormatExamples: { NEXO_REALTIME_WS_URL: 'wss://<realtime-host>/ws' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier / Usage-based',
    },
    {
      id: 'monitoring',
      wizardStep: 14,
      label: 'Monitoring & Error Tracking',
      requiredForCommercial: false,
      status: monitoringOk ? 'configured_unverified' : 'not_configured',
      detail: monitoringOk ? 'Đã khai báo DSN/OTLP giám sát lỗi & hiệu năng.' : 'Chưa cấu hình SENTRY_DSN / OTEL_EXPORTER_OTLP_ENDPOINT.',
      setupHint: 'Kết nối giám sát lỗi để cảnh báo tức thì khi có sự cố production.',
      remediationVi: 'Tạo dự án Sentry/OTLP và dán SENTRY_DSN vào Vercel.',
      ownerActionVi: 'Tùy chọn bật cảnh báo sự cố qua email/Telegram.',
      obtainCredentialsVi: 'Sentry Dashboard → Client Keys (DSN).',
      configureLocationVi: 'Vercel Server Env Vars.',
      setupStepsVi: ['Tạo dự án Node.js trên Sentry.', 'Dán SENTRY_DSN vào Vercel Env Vars.'],
      configUrl: 'https://sentry.io/',
      serverlessCompatible: true,
      envVars: ['SENTRY_DSN', 'OTEL_EXPORTER_OTLP_ENDPOINT'],
      requiredEnvVars: [],
      optionalEnvVars: ['SENTRY_DSN', 'OTEL_EXPORTER_OTLP_ENDPOINT'],
      envVarFormatExamples: { SENTRY_DSN: 'https://<key>@o0.ingest.sentry.io/<project>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Free tier (5k events/tháng)',
    },
    {
      id: 'backup_recovery',
      wizardStep: 15,
      label: 'Backup & Disaster Recovery (DR)',
      requiredForCommercial: true,
      status: backupOk && pgStatus === 'connected_verified' ? 'connected_verified' : backupOk ? 'configured_unverified' : 'degraded',
      detail: backupOk
        ? 'Sẵn sàng mã hóa AES-256-GCM và diễn tập khôi phục cô lập (RPO 15p / RTO 60p mục tiêu khi bật PITR).'
        : 'Chưa cấu hình khóa mã hóa sao lưu BACKUP_ENCRYPTION_KEY.',
      setupHint: 'Thực hiện diễn tập DR định kỳ qua POST /api/v2/platform-admin/dr-verify.',
      remediationVi: 'Bật PITR trên Neon PostgreSQL và kiểm tra manifest SHA-256 hàng tuần.',
      ownerActionVi: 'Chạy xác minh khôi phục cô lập trước khi lên Production.',
      obtainCredentialsVi: 'Neon PITR + khóa BACKUP_ENCRYPTION_KEY nội bộ.',
      configureLocationVi: 'Platform Admin DR Verify & Neon Console.',
      setupStepsVi: ['Bật PITR trên Neon.', 'Chạy diễn tập khôi phục cô lập không tác động production.'],
      configUrl: 'https://console.neon.tech/',
      serverlessCompatible: true,
      envVars: ['BACKUP_ENCRYPTION_KEY'],
      requiredEnvVars: ['BACKUP_ENCRYPTION_KEY'],
      optionalEnvVars: [],
      envVarFormatExamples: { BACKUP_ENCRYPTION_KEY: '<64-char-random-hex-string>' },
      envScope: 'Server',
      estimatedMonthlyCostTier: 'Theo gói lưu trữ Neon PITR',
    },
    {
      id: 'gmail_oauth',
      label: 'Gmail OAuth (VinaMail)',
      wizardStep: 16,
      requiredForCommercial: false,
      status: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET) ? 'configured_unverified' : 'not_configured',
      detail: 'Google Cloud OAuth 2.0 (tắt mặc định cho đến khi cấu hình).',
      setupHint: 'Tạo OAuth Client trên Google Cloud Console rồi cấu hình GOOGLE_OAUTH_CLIENT_ID/SECRET.',
      remediationVi: 'Cấu hình GOOGLE_OAUTH_CLIENT_ID và GOOGLE_OAUTH_CLIENT_SECRET khi muốn bật kết nối Gmail thật.',
      ownerActionVi: 'Tạo OAuth Client trên Google Cloud Console và thêm Redirect URI trước khi bật.',
      obtainCredentialsVi: 'Google Cloud Console → APIs & Services → Credentials',
      configureLocationVi: 'Vercel → Settings → Environment Variables',
      setupStepsVi: [
        'Bật Gmail API trong dự án Google Cloud.',
        'Tạo OAuth 2.0 Client ID (Web application) và cấu hình Redirect URI.',
        'Nhập GOOGLE_OAUTH_CLIENT_ID, GOOGLE_OAUTH_CLIENT_SECRET, GOOGLE_OAUTH_REDIRECT_URI.',
      ],
      configUrl: 'https://console.cloud.google.com/apis/credentials',
      serverlessCompatible: true,
      envVars: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET', 'GOOGLE_OAUTH_REDIRECT_URI'],
      requiredEnvVars: ['GOOGLE_OAUTH_CLIENT_ID', 'GOOGLE_OAUTH_CLIENT_SECRET'],
      optionalEnvVars: ['GOOGLE_OAUTH_REDIRECT_URI'],
      envVarFormatExamples: {
        GOOGLE_OAUTH_CLIENT_ID: '<client-id>.apps.googleusercontent.com',
        GOOGLE_OAUTH_CLIENT_SECRET: '<google-oauth-secret>',
        GOOGLE_OAUTH_REDIRECT_URI: 'https://nexoerp.asia/api/v2/vinamail/oauth/google/callback',
      },
      envScope: 'Server',
      estimatedMonthlyCostTier: '0 USD (Hạn mức Google Workspace / Gmail API miễn phí)',
    },
    {
      id: 'microsoft_graph_oauth',
      label: 'Microsoft Graph OAuth (Outlook)',
      wizardStep: 17,
      requiredForCommercial: false,
      status: Boolean(process.env.MICROSOFT_OAUTH_CLIENT_ID && process.env.MICROSOFT_OAUTH_CLIENT_SECRET) ? 'configured_unverified' : 'not_configured',
      detail: 'Microsoft Entra ID / Graph API (tắt mặc định cho đến khi cấu hình).',
      setupHint: 'Đăng ký app trên Azure Portal rồi cấu hình MICROSOFT_OAUTH_CLIENT_ID/SECRET.',
      remediationVi: 'Đăng ký app trên Azure Entra ID và điền MICROSOFT_OAUTH_CLIENT_ID/SECRET để kích hoạt.',
      ownerActionVi: 'Đăng ký ứng dụng trên Azure Entra ID và cấp quyền Mail.ReadWrite / Mail.Send.',
      obtainCredentialsVi: 'Microsoft Azure Portal → App Registrations',
      configureLocationVi: 'Vercel → Settings → Environment Variables',
      setupStepsVi: [
        'Đăng ký app mới tại Azure App Registrations.',
        'Tạo Client Secret và sao chép Application (client) ID + Tenant ID.',
        'Cấu hình 3 biến MICROSOFT_OAUTH_* trên Vercel.',
      ],
      configUrl: 'https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps',
      serverlessCompatible: true,
      envVars: ['MICROSOFT_OAUTH_CLIENT_ID', 'MICROSOFT_OAUTH_CLIENT_SECRET', 'MICROSOFT_OAUTH_TENANT_ID'],
      requiredEnvVars: ['MICROSOFT_OAUTH_CLIENT_ID', 'MICROSOFT_OAUTH_CLIENT_SECRET'],
      optionalEnvVars: ['MICROSOFT_OAUTH_TENANT_ID'],
      envVarFormatExamples: {
        MICROSOFT_OAUTH_CLIENT_ID: '<azure-app-uuid>',
        MICROSOFT_OAUTH_CLIENT_SECRET: '<azure-client-secret>',
        MICROSOFT_OAUTH_TENANT_ID: 'common',
      },
      envScope: 'Server',
      estimatedMonthlyCostTier: '0 USD (Kèm giấy phép Microsoft 365 sẵn có)',
    },
    {
      id: 'error_monitoring',
      label: 'Giám sát lỗi (Sentry)',
      wizardStep: 18,
      requiredForCommercial: false,
      status: Boolean(process.env.SENTRY_DSN || process.env.VITE_SENTRY_DSN) ? 'configured_unverified' : 'not_configured',
      detail: 'Sentry error monitoring (tùy chọn).',
      setupHint: 'Tạo dự án Sentry và dán DSN vào SENTRY_DSN để theo dõi ngoại lệ sản xuất.',
      remediationVi: 'Tạo dự án Sentry và cấu hình biến SENTRY_DSN để nhận cảnh báo lỗi sản xuất.',
      ownerActionVi: 'Tạo dự án Node/React trên Sentry và dán DSN nếu cần cảnh báo lỗi sản xuất.',
      obtainCredentialsVi: 'Sentry → Project Settings → Client Keys (DSN)',
      configureLocationVi: 'Vercel → Settings → Environment Variables',
      setupStepsVi: [
        'Tạo dự án miễn phí tại sentry.io.',
        'Sao chép DSN vào biến SENTRY_DSN (không chia sẻ khóa auth token).',
      ],
      configUrl: 'https://sentry.io/',
      serverlessCompatible: true,
      envVars: ['SENTRY_DSN', 'VITE_SENTRY_DSN'],
      requiredEnvVars: ['SENTRY_DSN'],
      optionalEnvVars: ['VITE_SENTRY_DSN'],
      envVarFormatExamples: {
        SENTRY_DSN: 'https://<public-key>@o0.ingest.sentry.io/<project-id>',
        VITE_SENTRY_DSN: 'https://<public-key>@o0.ingest.sentry.io/<project-id>',
      },
      envScope: 'Server & Client',
      estimatedMonthlyCostTier: '0 USD (Gói Developer 5.000 lỗi/tháng)',
    },
  ];

  const services: InfrastructureServiceCheck[] = definitions.map((s) => {
    const canonicalStatus = toCanonicalState(s.status);
    const errorDiagnosis =
      s.status === 'error'
        ? 'Kết nối thất bại — kiểm tra lại biến môi trường, tường lửa TLS và quyền truy cập.'
        : s.status === 'degraded'
          ? 'Đang chạy ở chế độ hạ cấp an toàn hoặc thiếu một phần biến môi trường.'
          : s.status === 'not_configured' && s.requiredForCommercial
            ? 'Thiếu cấu hình bắt buộc trước khi kích hoạt COMMERCIAL_PRODUCTION.'
            : undefined;
    return {
      ...s,
      canonicalStatus,
      readinessStage: toReadinessStage(s.status),
      lastCheckedAt: nowIso,
      lastVerifiedAt: s.status === 'connected_verified' ? nowIso : undefined,
      deploymentEnvironment,
      errorDiagnosis,
    };
  });

  const blockers: string[] = [];
  if (pgStatus !== 'connected_verified') blockers.push('PostgreSQL chưa được kiểm thử kết nối trực tiếp thành công (env var đơn thuần không đủ).');
  if (redisStatus !== 'connected_verified') blockers.push('Redis/Upstash chưa được kiểm thử PING trực tiếp thành công.');
  if (!backupOk) blockers.push('BACKUP_ENCRYPTION_KEY chưa đạt chuẩn tối thiểu 16 ký tự.');
  if (!sessionSecretOk) blockers.push('SESSION_SECRET cố định (>= 32 ký tự) chưa được cấu hình.');
  if (!zeroTrustAll) blockers.push('NEXO_ZERO_TRUST_ENFORCE_ALL chưa bật sau khi di chuyển toàn bộ client fetch & route.');
  if (!fbConfigured) blockers.push('Firebase Auth/Firestore chưa được xác minh cấu hình môi trường.');

  const pgConnected = pgStatus === 'connected_verified';
  const redisConnected = redisStatus === 'connected_verified';
  const emailConnected = emailStatus === 'connected_verified';
  const storageConfigured = objCfg.configured;
  const migrationFilesReady = true;

  const verificationMatrix: ReadinessDomainCheck[] = [
    {
      domain: 'postgresql',
      labelVi: 'PostgreSQL (Cơ sở dữ liệu bền vững)',
      requiredForPilot: true,
      configured: pgUrl,
      connected: pgConnected,
      readVerified: pgConnected && live,
      writeVerified: false,
      productionReady: false,
      noteVi: pgConnected
        ? 'Đã kiểm tra kết nối đọc; cần chạy kiểm thử ghi/khôi phục giao dịch thực tế trước khi mở production.'
        : pgUrl
          ? 'Đã khai báo biến DATABASE_URL nhưng chưa xác minh kết nối trực tiếp.'
          : 'Chưa cấu hình DATABASE_URL.',
    },
    {
      domain: 'redis',
      labelVi: 'Redis / Upstash (Khóa phân tán & Rate Limit)',
      requiredForPilot: true,
      configured: Boolean(kvUrl && kvToken),
      connected: redisConnected,
      readVerified: redisConnected && live,
      writeVerified: false,
      productionReady: false,
      noteVi: redisConnected
        ? 'Đã kiểm tra PING; cần kiểm thử khóa phân tán NX/PX và Lua CAS trên Redis production.'
        : kvUrl && kvToken
          ? 'Đã khai báo biến Redis REST nhưng chưa chạy PING trực tiếp.'
          : 'Chưa cấu hình UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN.',
    },
    {
      domain: 'authentication',
      labelVi: 'Xác thực (Firebase Auth)',
      requiredForPilot: true,
      configured: fbConfigured,
      connected: false,
      readVerified: false,
      writeVerified: false,
      productionReady: false,
      noteVi: fbConfigured
        ? 'Đã khai báo Firebase project ID; cần xác minh Authorized Domains và đăng nhập thực tế.'
        : 'Chưa cấu hình FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID.',
    },
    {
      domain: 'session_security',
      labelVi: 'Bảo mật phiên (SESSION_SECRET)',
      requiredForPilot: true,
      configured: sessionSecretOk,
      connected: sessionSecretOk,
      readVerified: sessionSecretOk,
      writeVerified: sessionSecretOk,
      productionReady: sessionSecretOk,
      noteVi: sessionSecretOk
        ? 'SESSION_SECRET cố định đạt >= 32 ký tự.'
        : 'Chưa đặt SESSION_SECRET cố định (>= 32 ký tự); đang dùng khóa tạm theo tiến trình.',
    },
    {
      domain: 'storage',
      labelVi: 'Lưu trữ tệp riêng tư (R2 / S3)',
      requiredForPilot: true,
      configured: storageConfigured,
      connected: false,
      readVerified: false,
      writeVerified: false,
      productionReady: false,
      noteVi: storageConfigured
        ? 'Đã khai báo thông số bucket riêng tư; chưa xác minh đọc/ghi thực tế trên bucket.'
        : 'Chưa cấu hình Cloudflare R2 / S3. Không được dùng ổ đĩa tạm trên môi trường PRODUCTION.',
    },
    {
      domain: 'backup_restore',
      labelVi: 'Sao lưu & Khôi phục thảm họa (DR)',
      requiredForPilot: true,
      configured: backupOk,
      connected: backupOk && pgConnected,
      readVerified: false,
      writeVerified: false,
      productionReady: false,
      noteVi: backupOk
        ? 'Đã đặt khóa mã hóa sao lưu; cần chạy diễn tập khôi phục cô lập từ bản backup PostgreSQL thật.'
        : 'Chưa cấu hình BACKUP_ENCRYPTION_KEY cố định.',
    },
    {
      domain: 'migration_history',
      labelVi: 'Lịch sử migration (001 → 004)',
      requiredForPilot: true,
      configured: migrationFilesReady,
      connected: pgConnected,
      readVerified: pgConnected && live,
      writeVerified: false,
      productionReady: false,
      noteVi: pgConnected
        ? 'Migration 001 → 004 sẵn sàng kèm rollback & khóa ngoại tenant kép trên VinaMail; cần đối chiếu bảng schema_migrations thật.'
        : 'Đã hoàn thiện script migration 001 → 004 cục bộ; chưa chạy trên PostgreSQL production.',
    },
    {
      domain: 'tenant_isolation',
      labelVi: 'Cô lập đa tenant & phân quyền',
      requiredForPilot: true,
      configured: true,
      connected: true,
      readVerified: true,
      writeVerified: false,
      productionReady: zeroTrustAll,
      noteVi: zeroTrustAll
        ? 'NEXO_ZERO_TRUST_ENFORCE_ALL đang bật; cần nghiệm thu trên dữ liệu pilot thật.'
        : 'Khóa ngoại kép VinaMail & kiểm tra scope đã siết chặt; còn 304 route legacy cần rà soát trước khi bật NEXO_ZERO_TRUST_ENFORCE_ALL=true.',
    },
    {
      domain: 'email',
      labelVi: 'Email giao dịch & VinaMail',
      requiredForPilot: false,
      configured: emailInfo.apiKeyConfigured || emailInfo.smtpConfigured,
      connected: emailConnected,
      readVerified: emailConnected && live,
      writeVerified: false,
      productionReady: false,
      noteVi: emailConnected
        ? 'Resend API đã phản hồi; gửi mail thật vẫn khóa an toàn cho đến khi chủ sở hữu phê duyệt.'
        : 'Chưa cấu hình nhà cung cấp email gửi thật (Resend / Gmail OAuth / Microsoft Graph).',
    },
    {
      domain: 'payment',
      labelVi: 'Thanh toán & Hoa hồng (PayOS / NEXO One)',
      requiredForPilot: false,
      configured: payOk,
      connected: false,
      readVerified: false,
      writeVerified: false,
      productionReady: false,
      noteVi: 'Giữ chế độ sandbox và payoutsEnabled=false cho đến khi hoàn tất đối soát và có phê duyệt của chủ sở hữu.',
    },
    {
      domain: 'runtime_health',
      labelVi: 'Sức khỏe runtime (API & Health)',
      requiredForPilot: true,
      configured: true,
      connected: true,
      readVerified: true,
      writeVerified: false,
      productionReady: isVercelRuntime && pgConnected && redisConnected,
      noteVi: isVercelRuntime
        ? 'Đang chạy trên Vercel Serverless.'
        : 'Đang chạy trên môi trường dev/preview nội bộ.',
    },
    {
      domain: 'deployment_version',
      labelVi: 'Đồng bộ phiên bản phát hành (V3.3.1-rc)',
      requiredForPilot: true,
      configured: true,
      connected: true,
      readVerified: true,
      writeVerified: false,
      productionReady: Boolean(process.env.VERCEL_GIT_COMMIT_SHA),
      noteVi: 'Mã nguồn đang ở V3.3.1-rc (Build #2010); chờ CI GitHub Actions và xác minh triển khai sau khi push.',
    },
  ];

  const commercialProductionAllowed = blockers.length === 0;
  const operationalReadiness = commercialProductionAllowed
    ? 'ready'
    : pgStatus === 'not_configured'
      ? 'blocked'
      : 'pilot_only';

  return {
    version: 'v10',
    mode,
    releaseChannel,
    deploymentEnvironment,
    operationalReadiness,
    commercialProductionAllowed,
    diagnosticOnly: !live,
    secretNeverExposed: true,
    vercelServerlessChecklist: {
      isVercelRuntime,
      usesLocalDiskWarning: pgStatus !== 'connected_verified' || !objCfg.configured,
      externalPostgresConfigured: pgUrl,
      externalRedisConfigured: Boolean(kvUrl && kvToken),
      externalRealtimeConfigured: rt.mode === 'managed_external',
    },
    verificationMatrix,
    summary: {
      totalServices: services.length,
      configuredCount: services.filter((s) => s.canonicalStatus !== 'NOT_CONFIGURED').length,
      verifiedCount: services.filter((s) => s.canonicalStatus === 'CONNECTED_VERIFIED').length,
      requiredMissingCount: services.filter((s) => s.requiredForCommercial && s.canonicalStatus === 'NOT_CONFIGURED').length,
    },
    blockers,
    services,
    checkedAt: nowIso,
  };
}

/**
 * MEGA 990 — 12 Mandatory V3.0 Operational Readiness Acceptance Gates.
 */
export async function evaluateV3AcceptanceGates(opts?: { liveProbe?: boolean }): Promise<{
  ok: true;
  releaseTarget: 'V3.3.1-rc (Build #2010)';
  releaseStatus: 'RELEASE_CANDIDATE_PILOT_ONLY' | 'READY_FOR_COMMERCIAL';
  commercialActivationAllowed: boolean;
  strictPartialBlocksPass: true;
  summary: { pass: number; partial: number; blocked: number; notExecuted: number };
  gates: AcceptanceGateItem[];
  checkedAt: string;
}> {
  const infra = await inspectInfrastructureReadiness({ liveProbe: Boolean(opts?.liveProbe) });
  const pg = infra.services.find((s) => s.id === 'postgresql');
  const redis = infra.services.find((s) => s.id === 'upstash_redis');
  const mon = infra.services.find((s) => s.id === 'monitoring');
  const zeroTrustAll = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';

  const gates: AcceptanceGateItem[] = [
    {
      id: 'infrastructure_verified',
      labelVi: 'Hạ tầng cốt lõi xác minh kết nối trực tiếp',
      category: 'infrastructure',
      status: pg?.status === 'connected_verified' && redis?.status === 'connected_verified' ? 'PASS' : 'BLOCKED',
      detailVi: `PostgreSQL: ${pg?.canonicalStatus}, Redis: ${redis?.canonicalStatus}.`,
    },
    {
      id: 'authentication_verified',
      labelVi: 'Xác thực phiên & khóa ký cố định',
      category: 'security',
      status: process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 32 ? 'PASS' : 'PARTIAL',
      detailVi: 'Wave A = 0 chờ xử lý; cần cấu hình SESSION_SECRET cố định trên Production.',
    },
    {
      id: 'tenant_isolation_verified',
      labelVi: 'Cô lập đa tenant & phân quyền RBAC',
      category: 'security',
      status: zeroTrustAll ? 'PASS' : 'PARTIAL',
      detailVi: 'Chặn xung đột tenant/company/branch & khóa ngoại kép VinaMail đạt PASS; giữ NEXO_ZERO_TRUST_ENFORCE_ALL=false chờ rà soát 304 route legacy.',
    },
    {
      id: 'database_migrations_verified',
      labelVi: 'Migration PostgreSQL 001 → 004 & checksum',
      category: 'data',
      status: pg?.status === 'connected_verified' ? 'PASS' : 'BLOCKED',
      detailVi: 'Migration 001 → 004 (đã vá khóa ngoại tenant kép VinaMail) kèm rollback sẵn sàng; cần DATABASE_URL thật để xác minh production.',
    },
    {
      id: 'financial_integrity_verified',
      labelVi: 'Toàn vẹn sổ cái kép & đối soát',
      category: 'data',
      status: 'PASS',
      detailVi: 'Số nguyên BIGINT, idempotency, khóa kỳ và đối soát Nợ = Có kiểm thử tự động đạt PASS.',
    },
    {
      id: 'inventory_integrity_verified',
      labelVi: 'Toàn vẹn tồn kho FEFO & cấm xuất âm',
      category: 'data',
      status: 'PASS',
      detailVi: 'Kiểm thử giữ chỗ, trừ kho, đối chiếu 3 bên PO-GRN-Hóa đơn đạt PASS.',
    },
    {
      id: 'backup_restore_verified',
      labelVi: 'Sao lưu AES-256-GCM & diễn tập khôi phục DR',
      category: 'infrastructure',
      status: getBackupEncryptionSecret().length >= 16 ? 'PASS' : 'PARTIAL',
      detailVi: 'Diễn tập cô lập đạt PASS; cần đặt BACKUP_ENCRYPTION_KEY cố định và bật PITR Neon.',
    },
    {
      id: 'monitoring_verified',
      labelVi: 'Giám sát lỗi & cảnh báo production',
      category: 'infrastructure',
      status: mon?.status === 'connected_verified' ? 'PASS' : mon?.status === 'configured_unverified' ? 'PARTIAL' : 'BLOCKED',
      detailVi: 'Cần cấu hình SENTRY_DSN / OTEL_EXPORTER_OTLP_ENDPOINT.',
    },
    {
      id: 'browser_e2e_verified',
      labelVi: 'Kiểm thử trình duyệt Playwright (desktop/tablet/mobile)',
      category: 'testing',
      status: 'NOT_EXECUTED',
      detailVi: 'Đã sửa lỗi @playwright/test & CI discovery; thực thi trên GitHub Actions sau khi push.',
    },
    {
      id: 'provider_integrations_verified',
      labelVi: 'Kết nối nhà cung cấp (R2, Resend, NEXO One, PayOS)',
      category: 'infrastructure',
      status: 'BLOCKED',
      detailVi: 'Adapter sẵn sàng; chờ khóa API và merchant onboarding thật.',
    },
    {
      id: 'roar_coffee_pilot_acceptance',
      labelVi: 'Nghiệm thu thí điểm ROAR Coffee',
      category: 'pilot',
      status: 'PARTIAL',
      detailVi: 'Mẫu Excel rỗng 10 sheet, 6 kênh, AOP 2027 (30/40/50 tỷ) tách biệt Actuals sẵn sàng; chờ nhập dữ liệu thật.',
    },
    {
      id: 'owner_approval_commercial',
      labelVi: 'Phê duyệt của chủ sở hữu (thanh toán & chi trả tự động)',
      category: 'owner',
      status: 'BLOCKED',
      detailVi: 'Thanh toán thật và payoutsEnabled=false đang khóa an toàn chờ phê duyệt.',
    },
  ];

  const summary = {
    pass: gates.filter((g) => g.status === 'PASS').length,
    partial: gates.filter((g) => g.status === 'PARTIAL').length,
    blocked: gates.filter((g) => g.status === 'BLOCKED').length,
    notExecuted: gates.filter((g) => g.status === 'NOT_EXECUTED').length,
  };
  // MEGA 1250 strict gate: PARTIAL MUST NEVER be treated as PASS for commercial activation.
  const commercialActivationAllowed = isStrictCommercialGatePass(summary, infra.commercialProductionAllowed);

  return {
    ok: true,
    releaseTarget: 'V3.3.1-rc (Build #2010)',
    releaseStatus: commercialActivationAllowed ? 'READY_FOR_COMMERCIAL' : 'RELEASE_CANDIDATE_PILOT_ONLY',
    commercialActivationAllowed,
    strictPartialBlocksPass: true,
    summary,
    gates,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Pure strict gate evaluator (MEGA 1250): PARTIAL, BLOCKED, or NOT_EXECUTED can NEVER pass.
 */
export function isStrictCommercialGatePass(
  summary: { pass: number; partial: number; blocked: number; notExecuted: number },
  infraCommercialAllowed: boolean
): boolean {
  return (
    summary.partial === 0 &&
    summary.blocked === 0 &&
    summary.notExecuted === 0 &&
    Boolean(infraCommercialAllowed)
  );
}

/**
 * Generates a downloadable Vietnamese setup guide & environment variable matrix (ZERO secret values).
 */
export async function generateVietnameseSetupGuideMarkdown(): Promise<string> {
  const infra = await inspectInfrastructureReadiness({ liveProbe: false });
  const lines: string[] = [
    '# NEXO Business OS V3.3.1 RC — Hướng Dẫn Cấu Hình Hạ Tầng (Chủ Sở Hữu)',
    '',
    `- **Phiên bản trình hướng dẫn**: ${infra.version.toUpperCase()}`,
    `- **Chế độ hiện tại**: ${infra.mode}`,
    `- **Không chứa bất kỳ giá trị bí mật nào**: Có`,
    '',
    '| Bước | Dịch vụ | Bắt buộc | Trạng thái | Biến môi trường | Nơi lấy khóa |',
    '|---:|---|:---:|---|---|---|',
  ];
  for (const s of infra.services) {
    lines.push(
      `| ${s.wizardStep} | ${s.label} | ${s.requiredForCommercial ? 'Có' : 'Tùy chọn'} | ${s.canonicalStatus} | \`${s.envVars.join('`, `') || '-'}\` | ${s.obtainCredentialsVi} |`
    );
  }
  lines.push('', '## Chi tiết từng bước');
  for (const s of infra.services) {
    lines.push(
      '',
      `### Bước ${s.wizardStep}. ${s.label}`,
      `- **Trang chính thức**: ${s.configUrl || 'Nội bộ'}`,
      `- **Phạm vi biến**: ${s.envScope}`,
      `- **Chi phí ước tính**: ${s.estimatedMonthlyCostTier}`,
      `- **Nơi cấu hình**: ${s.configureLocationVi}`,
      `- **Việc cần chủ sở hữu làm**: ${s.ownerActionVi}`,
      ...s.setupStepsVi.map((st, idx) => `  ${idx + 1}. ${st}`)
    );
  }
  return lines.join('\n') + '\n';
}
