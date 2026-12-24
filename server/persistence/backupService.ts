import crypto from 'crypto';

export interface EncryptedBackupEnvelope {
  alg: 'aes-256-gcm';
  ivHex: string;
  tagHex: string;
  ciphertextHex: string;
  sha256: string;
  tenantId: string;
  createdAt: string;
  retentionDays: number;
}

function deriveKey(rawSecret: string): Buffer {
  return crypto.createHash('sha256').update(rawSecret, 'utf8').digest();
}

export function getBackupEncryptionSecret(): string {
  return String(process.env.BACKUP_ENCRYPTION_KEY || '').trim();
}

export function encryptTenantBackup(
  tenantId: string,
  payload: unknown,
  secret: string,
  retentionDays = 90
): EncryptedBackupEnvelope {
  if (!secret || secret.length < 16) {
    throw new Error('BACKUP_ENCRYPTION_KEY must be configured with at least 16 characters.');
  }
  const plaintext = JSON.stringify(payload);
  const iv = crypto.randomBytes(12);
  const key = deriveKey(secret);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    alg: 'aes-256-gcm',
    ivHex: iv.toString('hex'),
    tagHex: tag.toString('hex'),
    ciphertextHex: encrypted.toString('hex'),
    sha256: crypto.createHash('sha256').update(plaintext, 'utf8').digest('hex'),
    tenantId,
    createdAt: new Date().toISOString(),
    retentionDays: Math.max(7, Math.min(3650, Math.round(retentionDays))),
  };
}

export function decryptAndValidateTenantBackup<T = unknown>(
  envelope: EncryptedBackupEnvelope,
  secret: string
): { valid: boolean; data: T } {
  if (!secret || secret.length < 16) {
    throw new Error('BACKUP_ENCRYPTION_KEY must be configured with at least 16 characters.');
  }
  const key = deriveKey(secret);
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(envelope.tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertextHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
  const computed = crypto.createHash('sha256').update(decrypted, 'utf8').digest('hex');
  if (computed !== envelope.sha256) {
    throw new Error('Backup integrity check failed (SHA-256 mismatch).');
  }
  return { valid: true, data: JSON.parse(decrypted) as T };
}

/**
 * Append-only audit writer: NEVER truncates critical security or financial records.
 */
export function appendImmutableAuditEvent<T extends { id: string; timestamp: string }>(
  existing: T[],
  event: T
): T[] {
  return [...existing, event];
}

export const RECOVERY_OBJECTIVES = {
  rpoTargetMinutes: 15,
  rtoTargetMinutes: 60,
  auditRetentionYears: 7,
  note: 'Targets apply once managed database PITR and scheduled encrypted backups are provisioned.',
};

export interface BackupManifest {
  manifestVersion: '1.0';
  tenantId: string;
  createdAt: string;
  alg: 'aes-256-gcm';
  sha256: string;
  ciphertextBytes: number;
  retentionDays: number;
}

export function createBackupManifest(envelope: EncryptedBackupEnvelope): BackupManifest {
  return {
    manifestVersion: '1.0',
    tenantId: envelope.tenantId,
    createdAt: envelope.createdAt,
    alg: envelope.alg,
    sha256: envelope.sha256,
    ciphertextBytes: Math.floor(envelope.ciphertextHex.length / 2),
    retentionDays: envelope.retentionDays,
  };
}

/**
 * Isolated non-destructive restore dry-run: decrypts in memory, validates SHA-256 checksum,
 * measures recovery verification time, and summarizes top-level collections without writing to production.
 */
export function previewBackupRestore(
  envelope: EncryptedBackupEnvelope,
  secret: string
): {
  ok: boolean;
  dryRun: true;
  tenantId: string;
  checksumVerified: boolean;
  recoveryCheckMs: number;
  collectionCounts: Record<string, number>;
} {
  const t0 = Date.now();
  const { valid, data } = decryptAndValidateTenantBackup<Record<string, unknown>>(envelope, secret);
  const collectionCounts: Record<string, number> = {};
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    for (const [k, v] of Object.entries(data)) {
      collectionCounts[k] = Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 1;
    }
  }
  return {
    ok: valid,
    dryRun: true,
    tenantId: envelope.tenantId,
    checksumVerified: valid,
    recoveryCheckMs: Date.now() - t0,
    collectionCounts,
  };
}

