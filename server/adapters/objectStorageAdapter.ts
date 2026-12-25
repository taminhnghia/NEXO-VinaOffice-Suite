import crypto from 'crypto';
import path from 'path';

export const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/csv',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/zip',
]);

export const MAX_OBJECT_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB

export interface ObjectStorageConfig {
  configured: boolean;
  provider: 'cloudflare_r2' | 's3_compatible' | 'unconfigured';
  bucket: string | null;
  privateBucketRequired: true;
  endpointConfigured: boolean;
  credentialsConfigured: boolean;
  signingSecretConfigured: boolean;
  maxFileSizeBytes: number;
  allowedMimeTypes: string[];
}

export function resolveObjectStorageConfig(): ObjectStorageConfig {
  const r2Bucket = String(process.env.R2_BUCKET || '').trim();
  const s3Bucket = String(process.env.S3_BUCKET || '').trim();
  const genericBucket = String(process.env.OBJECT_STORAGE_BUCKET || '').trim();
  const bucket = r2Bucket || genericBucket || s3Bucket || null;
  const endpointConfigured = Boolean(process.env.R2_ENDPOINT || process.env.S3_ENDPOINT);
  const credentialsConfigured = Boolean(
    (process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY) ||
      (process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY)
  );
  const signingSecretConfigured = Boolean(
    (process.env.OBJECT_STORAGE_SIGNING_SECRET || process.env.SESSION_SECRET || '').trim().length >= 16
  );
  const provider: ObjectStorageConfig['provider'] = !bucket
    ? 'unconfigured'
    : r2Bucket || process.env.R2_ENDPOINT
      ? 'cloudflare_r2'
      : 's3_compatible';

  return {
    configured: Boolean(bucket && endpointConfigured && credentialsConfigured),
    provider,
    bucket,
    privateBucketRequired: true,
    endpointConfigured,
    credentialsConfigured,
    signingSecretConfigured,
    maxFileSizeBytes: MAX_OBJECT_SIZE_BYTES,
    allowedMimeTypes: [...ALLOWED_MIME_TYPES],
  };
}

export function validateUploadMetadata(params: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}): { ok: true; safeFileName: string } | { ok: false; code: string; reason: string } {
  const rawName = String(params.fileName || '').trim();
  if (!rawName || rawName.includes('..') || rawName.includes('/') || rawName.includes('\\')) {
    return { ok: false, code: 'INVALID_FILE_NAME', reason: 'Tên tệp không hợp lệ hoặc chứa ký tự đường dẫn bị cấm.' };
  }
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  if (!base || base.startsWith('.')) {
    return { ok: false, code: 'INVALID_FILE_NAME', reason: 'Tên tệp sau chuẩn hóa không hợp lệ.' };
  }
  const mime = String(params.mimeType || '').trim().toLowerCase();
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return { ok: false, code: 'UNSUPPORTED_MIME_TYPE', reason: `Loại tệp '${mime}' không nằm trong danh sách cho phép.` };
  }
  const size = Number(params.sizeBytes);
  if (!Number.isFinite(size) || size <= 0 || size > MAX_OBJECT_SIZE_BYTES) {
    return {
      ok: false,
      code: 'INVALID_FILE_SIZE',
      reason: `Dung lượng tệp phải > 0 và không vượt quá ${MAX_OBJECT_SIZE_BYTES / (1024 * 1024)} MB.`,
    };
  }
  return { ok: true, safeFileName: base };
}

export function buildTenantObjectKey(params: {
  tenantId: string;
  domain: 'customer' | 'supplier' | 'employee' | 'project' | 'contract' | 'order' | 'invoice' | 'vinaoffice';
  fileName: string;
}): string {
  const tenant = String(params.tenantId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  if (!tenant) throw new Error('tenantId is required for isolated object storage keys.');
  const safeBase = path.basename(String(params.fileName || 'file')).replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 100);
  return `tenants/${tenant}/${params.domain}/${crypto.randomUUID()}-${safeBase}`;
}

export function signObjectDownloadToken(params: {
  objectKey: string;
  tenantId: string;
  ttlSeconds?: number;
  secret?: string;
}): { token: string; expiresAt: number; downloadPath: string } {
  const secret = String(params.secret || process.env.OBJECT_STORAGE_SIGNING_SECRET || process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) {
    throw new Error('Object storage signing secret (>= 16 chars) is required.');
  }
  if (!params.objectKey.startsWith(`tenants/${params.tenantId}/`)) {
    throw new Error('Cross-tenant object key access denied.');
  }
  const ttl = Math.max(30, Math.min(3600, Math.round(params.ttlSeconds ?? 300)));
  const expiresAt = Math.floor(Date.now() / 1000) + ttl;
  const payload = `${params.tenantId}|${params.objectKey}|${expiresAt}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const token = Buffer.from(JSON.stringify({ t: params.tenantId, k: params.objectKey, e: expiresAt, s: sig })).toString('base64url');
  return {
    token,
    expiresAt,
    downloadPath: `/api/v2/vinaoffice/files/download?token=${token}`,
  };
}

export function verifyObjectDownloadToken(params: {
  token: string;
  expectedTenantId: string;
  secret?: string;
}): { ok: true; objectKey: string; expiresAt: number } | { ok: false; code: string; reason: string } {
  const secret = String(params.secret || process.env.OBJECT_STORAGE_SIGNING_SECRET || process.env.SESSION_SECRET || '').trim();
  if (secret.length < 16) {
    return { ok: false, code: 'SIGNING_SECRET_MISSING', reason: 'Thiếu khóa ký URL tải tệp.' };
  }
  try {
    const parsed = JSON.parse(Buffer.from(params.token, 'base64url').toString('utf8')) as {
      t?: string;
      k?: string;
      e?: number;
      s?: string;
    };
    if (!parsed.t || !parsed.k || !parsed.e || !parsed.s) {
      return { ok: false, code: 'MALFORMED_TOKEN', reason: 'Token tải tệp không hợp lệ.' };
    }
    if (parsed.t !== params.expectedTenantId || !parsed.k.startsWith(`tenants/${params.expectedTenantId}/`)) {
      return { ok: false, code: 'CROSS_TENANT_DENIED', reason: 'Không được phép tải tệp của tenant khác.' };
    }
    if (Math.floor(Date.now() / 1000) > parsed.e) {
      return { ok: false, code: 'TOKEN_EXPIRED', reason: 'Liên kết tải tệp đã hết hạn.' };
    }
    const payload = `${parsed.t}|${parsed.k}|${parsed.e}`;
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('hex');
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(String(parsed.s), 'hex');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, code: 'INVALID_SIGNATURE', reason: 'Chữ ký liên kết tải tệp không khớp.' };
    }
    return { ok: true, objectKey: parsed.k, expiresAt: parsed.e };
  } catch {
    return { ok: false, code: 'MALFORMED_TOKEN', reason: 'Không thể giải mã token tải tệp.' };
  }
}
