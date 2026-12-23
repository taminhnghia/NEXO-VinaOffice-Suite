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

export interface InfrastructureServiceCheck {
  id:
    | 'postgresql'
    | 'firebase_auth'
    | 'firestore'
    | 'upstash_redis'
    | 'object_storage'
    | 'backup_encryption'
    | 'nexo_one'
    | 'ai_provider'
    | 'realtime_provider'
    | 'payment_gateway';
  label: string;
  requiredForCommercial: boolean;
  status: ServiceHealthState;
  latencyMs?: number;
  detail: string;
  setupHint: string;
}

export interface ReleaseReadinessGate {
  mode: ReleaseMode;
  commercialProductionAllowed: boolean;
  blockers: string[];
  services: InfrastructureServiceCheck[];
  checkedAt: string;
}

export function resolveCurrentReleaseMode(): ReleaseMode {
  const raw = String(process.env.NEXO_RELEASE_MODE || '').trim().toUpperCase();
  const valid: ReleaseMode[] = ['DEVELOPMENT', 'DEMO', 'STAGING', 'PILOT', 'COMMERCIAL_PRODUCTION'];
  return valid.includes(raw as ReleaseMode) ? (raw as ReleaseMode) : 'DEVELOPMENT';
}

export async function inspectInfrastructureReadiness(opts?: { liveProbe?: boolean }): Promise<ReleaseReadinessGate> {
  const live = Boolean(opts?.liveProbe);
  const mode = resolveCurrentReleaseMode();

  const pgUrl = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  let pgStatus: ServiceHealthState = pgUrl ? 'configured_unverified' : 'not_configured';
  let pgLatency: number | undefined;
  let pgDetail = pgUrl ? 'DATABASE_URL configured (chưa chạy kiểm tra kết nối trực tiếp).' : 'Chưa cấu hình DATABASE_URL (Neon / PostgreSQL).';
  if (pgUrl && live) {
    const res = await checkPostgresHealth();
    pgStatus = res.status;
    pgLatency = res.latencyMs;
    pgDetail =
      res.status === 'connected_verified'
        ? `Kết nối thành công (${res.latencyMs}ms, ${res.appliedMigrations?.length ?? 0} migration).`
        : res.error || 'Không thể kết nối PostgreSQL.';
  }

  const kvUrl = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim();
  const kvToken = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  let redisStatus: ServiceHealthState = kvUrl && kvToken ? 'configured_unverified' : 'not_configured';
  let redisLatency: number | undefined;
  let redisDetail = kvUrl && kvToken ? 'Đã cấu hình Upstash Redis REST.' : 'Chưa cấu hình UPSTASH_REDIS_REST_URL / TOKEN.';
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
      redisDetail = err instanceof Error ? err.message : 'Lỗi kết nối Redis.';
    }
  }

  const fbConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID);
  const objConfigured = Boolean(process.env.OBJECT_STORAGE_BUCKET || process.env.S3_BUCKET || process.env.R2_BUCKET);
  const backupOk = getBackupEncryptionSecret().length >= 16;
  const nexoOneOk = Boolean(process.env.NEXO_ONE_SERVICE_SECRET && process.env.NEXO_ONE_SERVICE_SECRET.trim().length >= 16);
  const aiOk = Boolean(process.env.GEMINI_API_KEY);
  const rt = resolveRealtimeProviderConfig(Boolean(process.env.VERCEL));
  const payOk = Boolean(process.env.NEXO_PAYMENT_WEBHOOK_SECRET || process.env.KOVA_WEBHOOK_SECRET);
  const zeroTrustAll = process.env.NEXO_ZERO_TRUST_ENFORCE_ALL === 'true';

  const services: InfrastructureServiceCheck[] = [
    {
      id: 'postgresql',
      label: 'PostgreSQL (Authoritative Ledger)',
      requiredForCommercial: true,
      status: pgStatus,
      latencyMs: pgLatency,
      detail: pgDetail,
      setupHint: 'Cấu hình DATABASE_URL (Neon/managed Postgres) và chạy node scripts/run-pg-migrations.mjs --up.',
    },
    {
      id: 'firebase_auth',
      label: 'Firebase Authentication',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured ? 'Đã khai báo Firebase project ID.' : 'Chưa khai báo FIREBASE_PROJECT_ID / VITE_FIREBASE_PROJECT_ID.',
      setupHint: 'Kiểm tra firebase-applet-config.json và domain Allowlist trong Firebase Console.',
    },
    {
      id: 'firestore',
      label: 'Cloud Firestore & Rules',
      requiredForCommercial: true,
      status: fbConfigured ? 'configured_unverified' : 'not_configured',
      detail: fbConfigured ? 'Dự thảo docs/firestore.rules.v2.13.draft chờ kiểm thử Emulator.' : 'Chưa cấu hình Firestore.',
      setupHint: 'Chạy Firebase Emulator theo tests/firestore-rules-spec.md trước khi xuất bản Rules.',
    },
    {
      id: 'upstash_redis',
      label: 'Upstash Redis / KV (CAS & Rate Limit)',
      requiredForCommercial: true,
      status: redisStatus,
      latencyMs: redisLatency,
      detail: redisDetail,
      setupHint: 'Cấu hình UPSTASH_REDIS_REST_URL và UPSTASH_REDIS_REST_TOKEN.',
    },
    {
      id: 'object_storage',
      label: 'Object Storage (R2 / S3 / GCS)',
      requiredForCommercial: false,
      status: objConfigured ? 'configured_unverified' : 'not_configured',
      detail: objConfigured ? 'Đã cấu hình bucket lưu trữ tệp đính kèm.' : 'Chưa cấu hình OBJECT_STORAGE_BUCKET (đang dùng local/tạm).',
      setupHint: 'Thiết lập Cloudflare R2 / S3 / GCS để lưu tài liệu VinaOffice & đính kèm ERP bền vững.',
    },
    {
      id: 'backup_encryption',
      label: 'Backup Encryption (AES-256-GCM)',
      requiredForCommercial: true,
      status: backupOk ? 'connected_verified' : 'not_configured',
      detail: backupOk ? 'BACKUP_ENCRYPTION_KEY đạt chuẩn >= 16 ký tự.' : 'Chưa cấu hình BACKUP_ENCRYPTION_KEY.',
      setupHint: 'Tạo chuỗi ngẫu nhiên >= 32 ký tự và đặt vào biến môi trường BACKUP_ENCRYPTION_KEY.',
    },
    {
      id: 'nexo_one',
      label: 'NEXO One S2S Integration',
      requiredForCommercial: false,
      status: nexoOneOk ? 'configured_unverified' : 'not_configured',
      detail: nexoOneOk ? 'Đã cấu hình NEXO_ONE_SERVICE_SECRET.' : 'Chưa cấu hình NEXO_ONE_SERVICE_SECRET (hoa hồng tắt).',
      setupHint: 'Cấu hình chung khóa HMAC với https://nexoone.asia/ để kích hoạt webhook đối tác.',
    },
    {
      id: 'ai_provider',
      label: 'AI Provider (Gemini Copilot)',
      requiredForCommercial: false,
      status: aiOk ? 'configured_unverified' : 'not_configured',
      detail: aiOk ? `Model cấu hình: ${process.env.NEXO_AI_MODEL || 'gemini-helium'}.` : 'Chưa cấu hình GEMINI_API_KEY.',
      setupHint: 'Thiết lập GEMINI_API_KEY phía server (không bao giờ lộ ra frontend).',
    },
    {
      id: 'realtime_provider',
      label: 'Realtime Provider (WebSocket)',
      requiredForCommercial: false,
      status: rt.mode === 'managed_external' ? 'configured_unverified' : rt.mode === 'stateful_ws' ? 'connected_verified' : 'degraded',
      detail: `Chế độ hiện tại: ${rt.mode}.`,
      setupHint: 'Trên Vercel Serverless, cấu hình NEXO_REALTIME_WS_URL để bật cộng tác trực tiếp.',
    },
    {
      id: 'payment_gateway',
      label: 'Payment Gateway (Sandbox Only)',
      requiredForCommercial: false,
      status: payOk ? 'configured_unverified' : 'not_configured',
      detail: payOk ? 'Webhook secret đã khai báo (vẫn giữ chế độ sandbox an toàn).' : 'Chưa có cổng thanh toán thật — dùng duyệt hóa đơn pilot thủ công.',
      setupHint: 'Hoàn tất đối soát merchant trước khi bật thanh toán trực tuyến.',
    },
  ];

  const blockers: string[] = [];
  if (!pgUrl || pgStatus === 'error') blockers.push('PostgreSQL (DATABASE_URL) chưa sẵn sàng.');
  if (!(kvUrl && kvToken) || redisStatus === 'error') blockers.push('Upstash Redis/KV chưa sẵn sàng cho CAS & giới hạn tốc độ.');
  if (!backupOk) blockers.push('BACKUP_ENCRYPTION_KEY chưa đạt chuẩn tối thiểu 16 ký tự.');
  if (!zeroTrustAll) blockers.push('NEXO_ZERO_TRUST_ENFORCE_ALL chưa bật sau khi di chuyển toàn bộ client fetch.');
  if (!fbConfigured) blockers.push('Firebase Auth/Firestore chưa được xác minh cấu hình môi trường.');

  return {
    mode,
    commercialProductionAllowed: blockers.length === 0,
    blockers,
    services,
    checkedAt: new Date().toISOString(),
  };
}
