import crypto from 'crypto';
import type express from 'express';
import type { SessionIdentity, UserCompanyMembership } from '../tenants/types.js';

/**
 * MEGA 1610–1650 — Centralized Zero-Trust Hardening Primitives.
 * Provides mass-assignment allowlisting, field-level PII/cost redaction,
 * sliding-window rate limiting, sensitive action confirmation verification,
 * and structured append-only security audit logging.
 */

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function pickAllowedFields<T extends Record<string, unknown>>(
  input: unknown,
  allowedFields: readonly string[]
): Partial<T> {
  const out: Record<string, unknown> = Object.create(null);
  if (!input || typeof input !== 'object' || Array.isArray(input)) return out as Partial<T>;
  const src = input as Record<string, unknown>;
  for (const field of allowedFields) {
    if (DANGEROUS_KEYS.has(field)) continue;
    if (Object.prototype.hasOwnProperty.call(src, field)) {
      out[field] = src[field];
    }
  }
  return out as Partial<T>;
}

const SENSITIVE_SECRET_KEYS = new Set([
  'password',
  'passwordHash',
  'secret',
  'token',
  'accessToken',
  'refreshToken',
  'apiKey',
  'encryptedCredentials',
  'privateKey',
  'webhookSecret',
  'smtpPassword',
  'imapPassword',
]);

export function redactSensitiveFields<T extends Record<string, unknown>>(
  record: T,
  opts: {
    session: Pick<SessionIdentity, 'role' | 'isSuperAdmin'>;
    membership?: Pick<UserCompanyMembership, 'role' | 'canViewCostPrice' | 'canViewCustomerPii' | 'canViewFinancials'>;
    costFields?: readonly string[];
    piiFields?: readonly string[];
    financialFields?: readonly string[];
  }
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const isPrivileged = Boolean(
    opts.session.isSuperAdmin ||
      opts.session.role === 'manager' ||
      opts.membership?.role === 'group_ceo' ||
      opts.membership?.role === 'company_ceo' ||
      opts.membership?.role === 'system_admin'
  );
  const canViewCost = isPrivileged || Boolean(opts.membership?.canViewCostPrice);
  const canViewPii = isPrivileged || Boolean(opts.membership?.canViewCustomerPii);
  const canViewFin = isPrivileged || Boolean(opts.membership?.canViewFinancials);

  const costSet = new Set(opts.costFields || ['costPrice', 'unitCost', 'cogs', 'purchasePrice', 'grossMarginPct']);
  const piiSet = new Set(opts.piiFields || ['cccd', 'nationalId', 'bankAccount', 'taxCodePersonal', 'salaryBase']);
  const finSet = new Set(opts.financialFields || ['profit', 'netIncome', 'creditBalance']);

  for (const [k, v] of Object.entries(record || {})) {
    if (SENSITIVE_SECRET_KEYS.has(k)) continue;
    if (!canViewCost && costSet.has(k)) continue;
    if (!canViewPii && piiSet.has(k)) continue;
    if (!canViewFin && finSet.has(k)) continue;
    out[k] = v;
  }
  return out;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, RateBucket>();

  check(key: string, limit: number, windowMs: number, now = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterMs: number;
  } {
    const existing = this.buckets.get(key);
    if (!existing || now >= existing.resetAt) {
      this.buckets.set(key, { count: 1, resetAt: now + windowMs });
      if (this.buckets.size > 10_000) {
        for (const [bk, bv] of this.buckets) {
          if (now >= bv.resetAt) this.buckets.delete(bk);
        }
      }
      return { allowed: true, remaining: Math.max(0, limit - 1), retryAfterMs: 0 };
    }
    if (existing.count >= limit) {
      return { allowed: false, remaining: 0, retryAfterMs: Math.max(0, existing.resetAt - now) };
    }
    existing.count += 1;
    return { allowed: true, remaining: Math.max(0, limit - existing.count), retryAfterMs: 0 };
  }
}

export const defaultApiRateLimiter = new SlidingWindowRateLimiter();

export function createSensitiveActionMiddleware(opts: {
  action: string;
  limitPerMinute?: number;
  requireConfirmHeader?: boolean;
}) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const actor = String(req.nexoContext?.actorId || req.ip || 'anon');
    const tenant = String(req.nexoContext?.tenantId || 'global');
    const rl = defaultApiRateLimiter.check(
      `${opts.action}:${tenant}:${actor}`,
      opts.limitPerMinute ?? 30,
      60_000
    );
    if (!rl.allowed) {
      res.status(429).json({
        error: 'Quá nhiều yêu cầu nhạy cảm trong thời gian ngắn. Vui lòng thử lại sau.',
        code: 'RATE_LIMIT_EXCEEDED',
        retryAfterMs: rl.retryAfterMs,
      });
      return;
    }
    if (opts.requireConfirmHeader) {
      const confirmed = String(req.headers['x-nexo-confirm-action'] || '').trim().toUpperCase();
      if (confirmed !== 'CONFIRMED') {
        res.status(428).json({
          error: 'Thao tác nhạy cảm yêu cầu xác nhận tường minh (header X-Nexo-Confirm-Action: CONFIRMED).',
          code: 'SENSITIVE_ACTION_CONFIRMATION_REQUIRED',
          action: opts.action,
        });
        return;
      }
    }
    next();
  };
}

export interface SecurityAuditEntry {
  id: string;
  timestamp: string;
  action: string;
  outcome: 'allow' | 'deny' | 'error';
  actorId: string;
  tenantId?: string;
  resourceType?: string;
  resourceId?: string;
  ip?: string;
  reason?: string;
  hash: string;
}

const MAX_AUDIT_RING = 500;
const securityAuditRing: SecurityAuditEntry[] = [];

export function recordSecurityAudit(input: Omit<SecurityAuditEntry, 'id' | 'timestamp' | 'hash'>): SecurityAuditEntry {
  const prevHash = securityAuditRing.length > 0 ? securityAuditRing[securityAuditRing.length - 1].hash : 'GENESIS';
  const entryBase = {
    id: `sec_${crypto.randomBytes(6).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...input,
  };
  const hash = crypto
    .createHash('sha256')
    .update(`${prevHash}|${JSON.stringify(entryBase)}`)
    .digest('hex')
    .slice(0, 32);
  const entry: SecurityAuditEntry = { ...entryBase, hash };
  securityAuditRing.push(entry);
  if (securityAuditRing.length > MAX_AUDIT_RING) {
    securityAuditRing.splice(0, securityAuditRing.length - MAX_AUDIT_RING);
  }
  return entry;
}

export function getRecentSecurityAuditEvents(opts: { tenantId?: string; limit?: number } = {}): SecurityAuditEntry[] {
  const limit = Math.max(1, Math.min(200, opts.limit ?? 50));
  const filtered = opts.tenantId
    ? securityAuditRing.filter((e) => e.tenantId === opts.tenantId)
    : securityAuditRing;
  return filtered.slice(-limit).reverse();
}
