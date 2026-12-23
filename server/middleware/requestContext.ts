import crypto from 'crypto';
import type express from 'express';

export interface RequestContext {
  requestId: string;
  startedAt: number;
  method: string;
  path: string;
  actorId?: string;
  tenantId?: string;
  companyId?: string;
}

export interface ApiErrorEnvelope {
  ok: false;
  error: string;
  code: string;
  requestId: string;
  details?: unknown;
}

declare global {
  namespace Express {
    interface Request {
      nexoContext?: RequestContext;
    }
  }
}

export function attachRequestContext(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const incomingId = String(req.headers['x-request-id'] || '').trim();
  const safeId =
    /^[a-zA-Z0-9_-]{6,64}$/.test(incomingId)
      ? incomingId
      : `req_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;

  req.nexoContext = {
    requestId: safeId,
    startedAt: Date.now(),
    method: req.method,
    path: req.path,
  };
  res.setHeader('X-Request-Id', safeId);
  next();
}

export function logStructured(
  level: 'info' | 'warn' | 'error',
  event: string,
  meta: Record<string, unknown> = {}
): void {
  const entry = {
    ts: new Date().toISOString(),
    level,
    service: 'nexo-business-os',
    event,
    ...meta,
  };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export function sendApiError(
  req: express.Request,
  res: express.Response,
  status: number,
  code: string,
  message: string,
  details?: unknown
): void {
  const requestId = req.nexoContext?.requestId || 'unknown';
  const payload: ApiErrorEnvelope = {
    ok: false,
    error: message,
    code,
    requestId,
    ...(details !== undefined ? { details } : {}),
  };
  res.status(status).json(payload);
}

export function isValidEntityId(raw: unknown, maxLen = 64): raw is string {
  if (typeof raw !== 'string') return false;
  const s = raw.trim();
  return s.length >= 2 && s.length <= maxLen && /^[a-zA-Z0-9._-]+$/.test(s);
}

export function sanitizeText(raw: unknown, maxLen = 200): string {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export function parseNonNegativeNumber(raw: unknown, fallback = -1): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return n;
}
