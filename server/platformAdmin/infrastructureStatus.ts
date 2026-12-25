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
    | 'payment_gateway'
    | 'realtime_provider';
  label: string;
  requiredForCommercial: boolean;
  status: ServiceHealthState;
  canonicalStatus: CanonicalServiceState;
  latencyMs?: number;
  lastCheckedAt: string;
  lastVerifiedAt?: string;
  detail: string;
  setupHint: string;
  remediationVi: string;
  ownerActionVi: string;
  setupStepsVi: string[];
  configUrl?: string;
  serverlessCompatible: boolean;
  envVars: string[];
  requiredEnvVars: string[];
  optionalEnvVars: string[];
  envVarFormatExamples: Record<string, string>;
  wizardStep: number;
  estimatedMonthlyCostTier: string;
  deploymentEnvironment: string;
  errorDiagnosis?: string;
}

function toCanonicalState(s: ServiceHealthState): CanonicalServiceState {
  if (s === 'not_configured') return 'NOT_CONFIGURED';
  if (s === 'configured_unverified') return 'CONFIGURED_NOT_VERIFIED';
  if (s === 'connected_verified') return 'CONNECTED_VERIFIED';
  if (s === 'degraded') return 'DEGRADED';
  return 'FAILED';
}

export interface ReleaseReadinessGate {
  version: 'v6';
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
  const releaseChannel = String(process.env.NEXO_RELEASE_CHANNEL || 'stable').trim();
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

  // 3. Resend Email live probe (read-only domain list)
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
        emailDetail = `Resend trả về HTTP ${r.status} (kiểm tra khóa hoặc quyền domain).`;
      }
    } catch (err) {
      emailStatus = 'error';
      emailDetail = redactSensitiveText(err instanceof Error ? err.message : 'Không thể kết nối Resend API.');
    }
  }

  // 4. Gemini AI server-side metadata probe (zero prompt cost)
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
        aiDetail = `Gemini API trả về HTTP ${r.status} (kiểm tra khóa hoặc hạn mức).`;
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
  const payOk = Boolean(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.KOVA_WEBHOOK_SECRET);
  const rt = resolveRealtimeProviderConfig(isVercelRuntime);
  const zeroTrustAll = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';

  const definitions: Array<Omit<InfrastructureServiceCheck, 'canonicalStatus' | 'lastCheckedAt' | 'lastVerifiedAt' | 'deploymentEnvironment' | 'errorDiagnosis'>> = [
    {
      id: 'vercel',
      wizardStep: 1,
      label: 'Vercel Hosting & Serverless',
      requiredForCommercial: true,
      status: isVercelRuntime ? 'connected_verified' : 'configured_unverified',
      detail: isVercelRuntime
        ? `Đang chạy trên Vercel (${deploymentEnvironment}).`
        : 'Đang chạy cục bộ / Cloud Run dev (chưa triển khai Vercel runtime).',
      setupHint: 'Kết nối kho GitHub với Vercel, đặt Node.js 22 LTS và giữ đồng nhất Bun lockfile.',
      remediationVi: 'Khai báo toàn bộ biến môi trường bắt buộc trong Vercel Project Settings → Environment Variables (tách riêng Preview và Production).',
      ownerActionVi: 'Kiểm tra domain nexoerp.asia trỏ đúng dự án Vercel Production và tắt tự động public biến secret.',
      setupStepsVi: [
        'Đăng nhập Vercel và chọn dự án NEXO-VinaOffice-Suite.',
        'Cấu hình Node.js Version = 22.x và Build Command = bun run build.',
        'Thiết lập NEXO_RELEASE_MODE=PILOT trước khi mở COMMERCIAL_PRODUCTION.',
      ],
      configUrl: 'https://vercel.com/dashboard',
      serverlessCompatible: true,
      envVars: ['APP_URL', 'NEXO_RELEASE_MODE', 'NEXO_RELEASE_CHANNEL', 'NEXO_ZERO_TRUST_ENFORCE_ALL'],
      requiredEnvVars: ['APP_URL', 'NEXO_RELEASE_MODE'],
      optionalEnvVars: ['NEXO_RELEASE_CHANNEL', 'NEXO_ZERO_TRUST_ENFORCE_ALL'],
      envVarFormatExamples: {
        APP_URL: 'https://nexoerp.asia',
        NEXO_RELEASE_MODE: 'PILOT',
        NEXO_RELEASE_CHANNEL: 'stable',
        NEXO_ZERO_TRUST_ENFORCE_ALL: 'false',
      },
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
      setupHint: 'Thiết lập DATABASE_URL (Neon/Postgres có TLS) và chạy migration 001 → 003.',
      remediationVi: 'Tạo database trên Neon (bật SSL/TLS), dán DATABASE_URL vào Vercel rồi chạy node scripts/run-pg-migrations.mjs --up.',
      ownerActionVi: 'Cung cấp DATABASE_URL production có SSL và xác nhận test kết nối trực tiếp đạt CONNECTED_VERIFIED.',
      setupStepsVi: [
        'Tạo dự án Neon PostgreSQL 16 (chọn region Singapore gần Việt Nam).',
        'Sao chép Pooled Connection String có ?sslmode=require.',
        'Chạy migration 001 → 003 và nhấn Test kết nối trong Hạ tầng V6.',
      ],
      configUrl: 'https://console.neon.tech/',
      serverlessCompatible: true,
      envVars: ['DATABASE_URL', 'PG_SSL', 'PG_POOL_MAX', 'PG_CONNECT_TIMEOUT_MS', 'PG_STATEMENT_TIMEOUT_MS'],
      requiredEnvVars: ['DATABASE_URL'],
      optionalEnvVars: ['PG_SSL', 'PG_POOL_MAX', 'PG_CONNECT_TIMEOUT_MS', 'PG_STATEMENT_TIMEOUT_MS'],
      envVarFormatExamples: {
        DATABASE_URL: 'postgresql://<user>:<password>@<host>.neon.tech/<db>?sslmode=require',
        PG_SSL: 'true',
        PG_POOL_MAX: '5',
      },
      estimatedMonthlyCostTier: 'Free tier (0.5 GB) / Usage-based',
    },
    {
      id: 'upstash_redis',
      wizardStep: 3,
      label: 'Upstash Redis (CAS, Khóa & Revocation)',
      requiredForCommercial: true,
      status: redisStatus,
      latencyMs: redisLatency,
      detail: redisDetail,
      setupHint: 'Thiết lập UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.',
      remediationVi: 'Tạo Redis REST database tại Upstash (region Singapore), sao chép URL/Token vào Vercel và nhấn Test kết nối.',
      ownerActionVi: 'Cấu hình 2 biến REST API và xác minh PING OK từ server production.',
      setupStepsVi: [
        'Đăng nhập Upstash và tạo Redis database mới.',
        'Lấy UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN ở tab REST API.',
        'Dán vào Vercel Environment Variables và nhấn Test kết nối.',
      ],
      configUrl: 'https://console.upstash.com/',
      serverlessCompatible: true,
      envVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      requiredEnvVars: ['UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN'],
      optionalEnvVars: [],
      envVarFormatExamples: {
        UPSTASH_REDIS_REST_URL: 'https://<db-name>.upstash.io',
        UPSTASH_REDIS_REST_TOKEN: '<base64-rest-token>',
      },
      estimatedMonthlyCostTier: 'Free tier (10k cmd/ngày) / Usage-based',
    },
    {
      id: 'firebase_auth',
      wizardStep: 4,
      label: 'Firebase Authentication',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured
        ? 'Đã khai báo Firebase project ID (cần xác minh Authorized Domains).'
        : 'Chưa khai báo FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID.',
      setupHint: 'Kiểm tra firebase-applet-config.json và Authorized Domains.',
      remediationVi: 'Thêm nexoerp.asia và domain Vercel preview vào Authorized Domains trong Firebase Console.',
      ownerActionVi: 'Xác minh danh sách Authorized Domains và phương thức đăng nhập Google/Email.',
      setupStepsVi: [
        'Mở Firebase Console → Authentication → Settings → Authorized domains.',
        'Thêm nexoerp.asia và domain Vercel.',
        'Đảm bảo VITE_FIREBASE_PROJECT_ID khớp dự án production.',
      ],
      configUrl: 'https://console.firebase.google.com/',
      serverlessCompatible: true,
      envVars: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID', 'VITE_FIREBASE_API_KEY'],
      requiredEnvVars: ['FIREBASE_PROJECT_ID', 'VITE_FIREBASE_PROJECT_ID'],
      optionalEnvVars: ['VITE_FIREBASE_API_KEY'],
      envVarFormatExamples: {
        FIREBASE_PROJECT_ID: '<your-firebase-project-id>',
        VITE_FIREBASE_PROJECT_ID: '<your-firebase-project-id>',
      },
      estimatedMonthlyCostTier: 'Free tier (50k MAU) / Pay-as-you-go',
    },
    {
      id: 'firestore',
      wizardStep: 5,
      label: 'Cloud Firestore & Security Rules',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured
        ? 'Bản dự thảo docs/firestore.rules.v2.13.draft sẵn sàng kiểm thử Emulator (Java 17 CI).'
        : 'Chưa cấu hình Firestore.',
      setupHint: 'Chạy job CI Java 17 kiểm tra Security Rules trước khi triển khai production.',
      remediationVi: 'Đẩy code lên GitHub để job firebase-emulator-check xác nhận toàn bộ rule đọc/ghi theo vai trò.',
      ownerActionVi: 'Phê duyệt cập nhật firestore.rules chỉ sau khi Emulator CI pass 100%.',
      setupStepsVi: [
        'Kiểm tra Firestore Database đang ở chế độ Native mode.',
        'Chạy GitHub Actions job firebase-emulator-check.',
        'Triển khai rules đã kiểm thử bằng Firebase CLI.',
      ],
      configUrl: 'https://console.firebase.google.com/',
      serverlessCompatible: true,
      envVars: ['FIREBASE_PROJECT_ID'],
      requiredEnvVars: ['FIREBASE_PROJECT_ID'],
      optionalEnvVars: [],
      envVarFormatExamples: { FIREBASE_PROJECT_ID: '<your-firebase-project-id>' },
      estimatedMonthlyCostTier: 'Free tier Spark / Blaze usage-based',
    },
    {
      id: 'session_security',
      wizardStep: 6,
      label: 'Session Security (Signing Key)',
      requiredForCommercial: true,
      status: sessionSecretOk ? 'connected_verified' : 'not_configured',
      detail: sessionSecretOk
        ? 'SESSION_SECRET cố định đạt chuẩn >= 32 ký tự.'
        : 'Chưa đặt SESSION_SECRET cố định (đang dùng khóa tạm theo tiến trình).',
      setupHint: 'Tạo chuỗi hex 64 ký tự và cấu hình SESSION_SECRET trên Vercel/server.',
      remediationVi: 'Chạy `node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"` và dán vào Vercel Secrets.',
      ownerActionVi: 'Lưu cố định SESSION_SECRET khác nhau cho Preview và Production.',
      setupStepsVi: [
        'Sinh chuỗi ngẫu nhiên 64 ký tự hex ở máy cục bộ.',
        'Dán vào Vercel Environment Variables (chỉ Server, không có tiền tố VITE_).',
        'Redeploy để áp dụng khóa cố định.',
      ],
      serverlessCompatible: true,
      envVars: ['SESSION_SECRET'],
      requiredEnvVars: ['SESSION_SECRET'],
      optionalEnvVars: [],
      envVarFormatExamples: { SESSION_SECRET: '<64-char-random-hex-string>' },
      estimatedMonthlyCostTier: '0đ (tự sinh khóa nội bộ)',
    },
    {
      id: 'backup_encryption',
      wizardStep: 7,
      label: 'Backup Encryption (AES-256-GCM)',
      requiredForCommercial: true,
      status: backupOk ? 'connected_verified' : 'not_configured',
      detail: backupOk
        ? 'BACKUP_ENCRYPTION_KEY đạt chuẩn >= 16 ký tự.'
        : 'Chưa cấu hình BACKUP_ENCRYPTION_KEY.',
      setupHint: 'Đặt chuỗi ngẫu nhiên >= 32 ký tự dùng mã hóa bản sao lưu tenant.',
      remediationVi: 'Sinh chuỗi hex 64 ký tự riêng biệt (khác SESSION_SECRET) và cất giữ bản sao ngoại tuyến an toàn.',
      ownerActionVi: 'Lưu BACKUP_ENCRYPTION_KEY vào kho mật khẩu của chủ sở hữu để đảm bảo khôi phục DR.',
      setupStepsVi: [
        'Sinh chuỗi hex 64 ký tự ngẫu nhiên.',
        'Cấu hình vào Vercel Environment Variables.',
        'Lưu bản sao khóa ở password manager ngoại tuyến.',
      ],
      serverlessCompatible: true,
      envVars: ['BACKUP_ENCRYPTION_KEY'],
      requiredEnvVars: ['BACKUP_ENCRYPTION_KEY'],
      optionalEnvVars: [],
      envVarFormatExamples: { BACKUP_ENCRYPTION_KEY: '<64-char-random-hex-string>' },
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
      setupHint: 'Thiết lập RESEND_API_KEY và RESEND_FROM_EMAIL đã xác minh DNS SPF/DKIM.',
      remediationVi: 'Tạo API key trên Resend, xác minh domain nexoerp.asia rồi nhấn Test kết nối.',
      ownerActionVi: 'Xác minh bản ghi DNS SPF/DKIM/DMARC cho tên miền gửi email.',
      setupStepsVi: [
        'Đăng ký Resend và thêm domain nexoerp.asia.',
        'Thêm các bản ghi DNS SPF/DKIM theo hướng dẫn Resend.',
        'Cấu hình RESEND_API_KEY và RESEND_FROM_EMAIL trên Vercel.',
      ],
      configUrl: 'https://resend.com/domains',
      serverlessCompatible: true,
      envVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL', 'EMAIL_PROVIDER_API_KEY', 'SMTP_HOST'],
      requiredEnvVars: ['RESEND_API_KEY', 'RESEND_FROM_EMAIL'],
      optionalEnvVars: ['EMAIL_PROVIDER_API_KEY', 'SMTP_HOST'],
      envVarFormatExamples: {
        RESEND_API_KEY: 're_<api-key>',
        RESEND_FROM_EMAIL: 'no-reply@nexoerp.asia',
      },
      estimatedMonthlyCostTier: 'Free tier (3,000 email/tháng)',
    },
    {
      id: 'object_storage',
      wizardStep: 9,
      label: 'Cloudflare R2 / S3 (Lưu trữ riêng tư)',
      requiredForCommercial: false,
      status: objCfg.configured ? 'configured_unverified' : objCfg.bucket ? 'degraded' : 'not_configured',
      detail: objCfg.configured
        ? `Bucket riêng tư (${objCfg.provider}) đã khai báo đủ thông số kết nối.`
        : objCfg.bucket
          ? 'Đã khai báo tên bucket nhưng thiếu endpoint hoặc cặp access key/secret.'
          : 'Chưa cấu hình Cloudflare R2 / S3 (Vercel không lưu bền vững trên ổ đĩa).',
      setupHint: 'Tạo bucket riêng tư (Private), chặn public access và dùng signed URL.',
      remediationVi: 'Cấu hình R2_BUCKET, R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY (hoặc S3_* tương ứng).',
      ownerActionVi: 'Bật private bucket và chính sách CORS giới hạn cho https://nexoerp.asia.',
      setupStepsVi: [
        'Mở Cloudflare Dashboard → R2 → Create private bucket.',
        'Tạo R2 API Token (quyền Object Read & Write chỉ cho bucket đó).',
        'Điền R2_BUCKET, R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY vào Vercel.',
      ],
      configUrl: 'https://dash.cloudflare.com/',
      serverlessCompatible: true,
      envVars: [
        'R2_BUCKET',
        'R2_ENDPOINT',
        'R2_ACCESS_KEY_ID',
        'R2_SECRET_ACCESS_KEY',
        'OBJECT_STORAGE_BUCKET',
        'S3_BUCKET',
        'OBJECT_STORAGE_SIGNING_SECRET',
      ],
      requiredEnvVars: ['R2_BUCKET', 'R2_ENDPOINT', 'R2_ACCESS_KEY_ID', 'R2_SECRET_ACCESS_KEY'],
      optionalEnvVars: ['OBJECT_STORAGE_BUCKET', 'S3_BUCKET', 'OBJECT_STORAGE_SIGNING_SECRET'],
      envVarFormatExamples: {
        R2_BUCKET: 'nexo-erp-private-prod',
        R2_ENDPOINT: 'https://<account-id>.r2.cloudflarestorage.com',
        R2_ACCESS_KEY_ID: '<r2-access-key-id>',
        R2_SECRET_ACCESS_KEY: '<r2-secret-access-key>',
      },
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
      setupHint: 'Cấu hình GEMINI_API_KEY phía server (tuyệt đối không lộ ra trình duyệt).',
      remediationVi: 'Tạo khóa trên Google AI Studio, dán vào GEMINI_API_KEY trên Vercel và nhấn Test kết nối.',
      ownerActionVi: 'Thiết lập hạn mức chi tiêu (budget alert) cho API key production.',
      setupStepsVi: [
        'Mở Google AI Studio → Get API key.',
        'Đặt biến GEMINI_API_KEY phía server (không dùng tiền tố VITE_).',
        'Tùy chọn cấu hình NEXO_AI_MODEL=gemini-helium.',
      ],
      configUrl: 'https://aistudio.google.com/apikey',
      serverlessCompatible: true,
      envVars: ['GEMINI_API_KEY', 'NEXO_AI_MODEL'],
      requiredEnvVars: ['GEMINI_API_KEY'],
      optionalEnvVars: ['NEXO_AI_MODEL'],
      envVarFormatExamples: {
        GEMINI_API_KEY: '<server-side-gemini-api-key>',
        NEXO_AI_MODEL: 'gemini-helium',
      },
      estimatedMonthlyCostTier: 'Free tier giới hạn / Usage-based',
    },
    {
      id: 'payment_gateway',
      wizardStep: 11,
      label: 'PayOS / Thanh toán & NEXO One',
      requiredForCommercial: false,
      status: payOk && nexoOneOk ? 'configured_unverified' : payOk || nexoOneOk ? 'degraded' : 'not_configured',
      detail:
        payOk && nexoOneOk
          ? 'Đã khai báo webhook thanh toán và khóa HMAC NEXO One (payoutsEnabled=false an toàn).'
          : 'Chế độ Sandbox an toàn — chi trả tự động (payout) và thanh toán thật vẫn khóa.',
      setupHint: 'Đồng bộ NEXO_ONE_SERVICE_SECRET và NEXO_PAYMENT_WEBHOOK_SECRET sau đối soát merchant.',
      remediationVi: 'Hoàn tất đối soát sandbox PayOS/VietQR và đồng bộ khóa HMAC >= 32 ký tự với https://nexoone.asia/.',
      ownerActionVi: 'Phê duyệt bằng văn bản trước khi mở thanh toán thật hoặc bật payoutsEnabled.',
      setupStepsVi: [
        'Hoàn tất hồ sơ merchant PayOS / cổng thanh toán.',
        'Cấu hình NEXO_PAYMENT_WEBHOOK_SECRET và test replay guard HTTP 409.',
        'Đồng bộ NEXO_ONE_SERVICE_SECRET với nexoone.asia.',
      ],
      configUrl: 'https://nexoone.asia/',
      serverlessCompatible: true,
      envVars: ['NEXO_PAYMENT_WEBHOOK_SECRET', 'NEXO_ONE_SERVICE_SECRET', 'KOVA_WEBHOOK_SECRET'],
      requiredEnvVars: ['NEXO_PAYMENT_WEBHOOK_SECRET', 'NEXO_ONE_SERVICE_SECRET'],
      optionalEnvVars: ['KOVA_WEBHOOK_SECRET'],
      envVarFormatExamples: {
        NEXO_PAYMENT_WEBHOOK_SECRET: '<64-char-random-secret>',
        NEXO_ONE_SERVICE_SECRET: '<64-char-shared-hmac-secret>',
      },
      estimatedMonthlyCostTier: 'Sandbox 0đ / Theo phí merchant',
    },
    {
      id: 'realtime_provider',
      wizardStep: 12,
      label: 'Realtime Services (WebSocket ngoài)',
      requiredForCommercial: false,
      status: rt.mode === 'managed_external' ? 'configured_unverified' : rt.mode === 'stateful_ws' ? 'connected_verified' : 'degraded',
      detail: `Chế độ hiện tại: ${rt.mode}.`,
      setupHint: 'Trên Vercel Serverless, cấu hình NEXO_REALTIME_WS_URL (wss://...) cho cộng tác tức thì.',
      remediationVi: 'Khi chưa có WebSocket ngoài, VinaOffice tự động dùng graceful_polling_fallback an toàn.',
      ownerActionVi: 'Tùy chọn triển khai dịch vụ WS ngoài (Ably / Pusher / PartyKit) nếu cần hiện diện trực tiếp.',
      setupStepsVi: [
        'Chọn nhà cung cấp WebSocket quản lý (hoặc giữ polling an toàn).',
        'Điền NEXO_REALTIME_WS_URL dạng wss://... vào Vercel.',
        'Kiểm tra trạng thái qua GET /api/v2/vinaoffice/collaboration/status.',
      ],
      configUrl: 'https://ably.com/dashboard',
      serverlessCompatible: rt.mode !== 'stateful_ws',
      envVars: ['NEXO_REALTIME_WS_URL'],
      requiredEnvVars: ['NEXO_REALTIME_WS_URL'],
      optionalEnvVars: [],
      envVarFormatExamples: {
        NEXO_REALTIME_WS_URL: 'wss://<realtime-host>/ws',
      },
      estimatedMonthlyCostTier: 'Free tier / Usage-based',
    },
  ];

  const services: InfrastructureServiceCheck[] = definitions.map((s) => {
    const canonicalStatus = toCanonicalState(s.status);
    const errorDiagnosis =
      s.status === 'error'
        ? 'Kết nối thất bại — kiểm tra lại giá trị biến môi trường, tường lửa TLS và quyền truy cập.'
        : s.status === 'degraded'
          ? 'Đang chạy ở chế độ hạ cấp an toàn hoặc thiếu một phần biến môi trường.'
          : s.status === 'not_configured' && s.requiredForCommercial
            ? 'Thiếu cấu hình bắt buộc trước khi kích hoạt COMMERCIAL_PRODUCTION.'
            : undefined;
    return {
      ...s,
      canonicalStatus,
      lastCheckedAt: nowIso,
      lastVerifiedAt: s.status === 'connected_verified' ? nowIso : undefined,
      deploymentEnvironment,
      errorDiagnosis,
    };
  });

  // Commercial production strictly requires verified live connectivity — env var presence alone is NOT enough!
  const blockers: string[] = [];
  if (pgStatus !== 'connected_verified') blockers.push('PostgreSQL chưa được kiểm thử kết nối trực tiếp thành công (env var đơn thuần không đủ).');
  if (redisStatus !== 'connected_verified') blockers.push('Redis/Upstash chưa được kiểm thử PING trực tiếp thành công.');
  if (!backupOk) blockers.push('BACKUP_ENCRYPTION_KEY chưa đạt chuẩn tối thiểu 16 ký tự.');
  if (!sessionSecretOk) blockers.push('SESSION_SECRET cố định (>= 32 ký tự) chưa được cấu hình.');
  if (!zeroTrustAll) blockers.push('NEXO_ZERO_TRUST_ENFORCE_ALL chưa bật sau khi di chuyển toàn bộ client fetch & route.');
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
    version: 'v6',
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
