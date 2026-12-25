import crypto from 'crypto';

const localRevokedTokens = new Map<string, number>();
const localLocks = new Map<string, { token: string; expiresAt: number }>();
const localRateWindows = new Map<string, { count: number; resetAt: number }>();
const localReplayKeys = new Map<string, number>();
const localIdempotencyKeys = new Map<string, { payloadHash: string; expiresAt: number }>();

function tokenDigest(tokenOrJti: string): string {
  return crypto.createHash('sha256').update(String(tokenOrJti)).digest('hex').slice(0, 32);
}

function getRedisCreds() {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  return url && token ? { url, token } : null;
}

async function upstashCommand<T = unknown>(args: Array<string | number>): Promise<{ ok: true; result: T } | { ok: false }> {
  const creds = getRedisCreds();
  if (!creds) return { ok: false };
  try {
    const r = await fetch(creds.url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${creds.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(4000),
    });
    if (!r.ok) return { ok: false };
    const json = (await r.json()) as { result: T };
    return { ok: true, result: json.result };
  } catch {
    return { ok: false };
  }
}

export async function revokeSessionToken(tokenOrJti: string, ttlSeconds = 86_400): Promise<{
  ok: true;
  backend: 'upstash_redis' | 'in_memory_fallback';
  durable: boolean;
}> {
  const key = `nexo:revoked:${tokenDigest(tokenOrJti)}`;
  const ttl = Math.max(60, Math.min(30 * 86_400, Math.round(ttlSeconds)));
  const remote = await upstashCommand(['SET', key, '1', 'EX', ttl]);
  if (remote.ok) {
    return { ok: true, backend: 'upstash_redis', durable: true };
  }
  localRevokedTokens.set(key, Date.now() + ttl * 1000);
  if (localRevokedTokens.size > 5000) {
    const now = Date.now();
    for (const [k, exp] of localRevokedTokens.entries()) {
      if (exp < now) localRevokedTokens.delete(k);
    }
  }
  return { ok: true, backend: 'in_memory_fallback', durable: false };
}

export async function isSessionTokenRevoked(tokenOrJti: string): Promise<boolean> {
  const key = `nexo:revoked:${tokenDigest(tokenOrJti)}`;
  const remote = await upstashCommand<string | null>(['GET', key]);
  if (remote.ok && remote.result === '1') return true;
  const exp = localRevokedTokens.get(key);
  if (!exp) return false;
  if (Date.now() > exp) {
    localRevokedTokens.delete(key);
    return false;
  }
  return true;
}

/**
 * MEGA 690 — Distributed lock with NX/PX semantics and compare-and-delete Lua unlock.
 */
export async function acquireDistributedLock(
  lockName: string,
  ttlMs = 10_000
): Promise<{ acquired: boolean; token: string | null; backend: 'upstash_redis' | 'in_memory_fallback'; durable: boolean }> {
  const key = `nexo:lock:${tokenDigest(lockName)}`;
  const token = crypto.randomBytes(12).toString('hex');
  const clampedTtl = Math.max(1000, Math.min(120_000, Math.round(ttlMs)));
  const remote = await upstashCommand<string | null>(['SET', key, token, 'NX', 'PX', clampedTtl]);
  if (remote.ok) {
    return {
      acquired: remote.result === 'OK',
      token: remote.result === 'OK' ? token : null,
      backend: 'upstash_redis',
      durable: true,
    };
  }
  const now = Date.now();
  const current = localLocks.get(key);
  if (current && current.expiresAt > now) {
    return { acquired: false, token: null, backend: 'in_memory_fallback', durable: false };
  }
  localLocks.set(key, { token, expiresAt: now + clampedTtl });
  return { acquired: true, token, backend: 'in_memory_fallback', durable: false };
}

export async function releaseDistributedLock(lockName: string, token: string): Promise<boolean> {
  const key = `nexo:lock:${tokenDigest(lockName)}`;
  const lua = "if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) else return 0 end";
  const remote = await upstashCommand<number>(['EVAL', lua, 1, key, token]);
  if (remote.ok) return remote.result === 1;
  const current = localLocks.get(key);
  if (current && current.token === token) {
    localLocks.delete(key);
    return true;
  }
  return false;
}

/**
 * MEGA 690 — Distributed fixed-window rate limiter.
 */
export async function checkDistributedRateLimit(
  bucketKey: string,
  limit: number,
  windowSeconds = 60
): Promise<{ allowed: boolean; count: number; remaining: number; backend: 'upstash_redis' | 'in_memory_fallback'; durable: boolean }> {
  const maxReq = Math.max(1, Math.round(limit));
  const win = Math.max(5, Math.min(3600, Math.round(windowSeconds)));
  const key = `nexo:rl:${tokenDigest(bucketKey)}`;
  const lua = "local c = redis.call('INCR', KEYS[1]); if c == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end; return c";
  const remote = await upstashCommand<number>(['EVAL', lua, 1, key, win]);
  if (remote.ok && Number.isFinite(Number(remote.result))) {
    const count = Number(remote.result);
    return { allowed: count <= maxReq, count, remaining: Math.max(0, maxReq - count), backend: 'upstash_redis', durable: true };
  }
  const now = Date.now();
  const entry = localRateWindows.get(key);
  if (!entry || entry.resetAt <= now) {
    localRateWindows.set(key, { count: 1, resetAt: now + win * 1000 });
    return { allowed: true, count: 1, remaining: Math.max(0, maxReq - 1), backend: 'in_memory_fallback', durable: false };
  }
  entry.count += 1;
  return { allowed: entry.count <= maxReq, count: entry.count, remaining: Math.max(0, maxReq - entry.count), backend: 'in_memory_fallback', durable: false };
}

/**
 * MEGA 690 — Webhook replay protection & idempotency claim (NX/EX).
 */
export async function claimWebhookReplayKey(
  provider: string,
  eventKey: string,
  ttlSeconds = 86_400
): Promise<{ claimed: boolean; backend: 'upstash_redis' | 'in_memory_fallback'; durable: boolean }> {
  const key = `nexo:replay:${provider}:${tokenDigest(eventKey)}`;
  const ttl = Math.max(60, Math.min(7 * 86_400, Math.round(ttlSeconds)));
  const remote = await upstashCommand<string | null>(['SET', key, '1', 'NX', 'EX', ttl]);
  if (remote.ok) {
    return { claimed: remote.result === 'OK', backend: 'upstash_redis', durable: true };
  }
  const now = Date.now();
  const existing = localReplayKeys.get(key);
  if (existing && existing > now) {
    return { claimed: false, backend: 'in_memory_fallback', durable: false };
  }
  localReplayKeys.set(key, now + ttl * 1000);
  if (localReplayKeys.size > 5000) {
    for (const [k, exp] of localReplayKeys.entries()) {
      if (exp < now) localReplayKeys.delete(k);
    }
  }
  return { claimed: true, backend: 'in_memory_fallback', durable: false };
}

export async function claimIdempotencyKey(
  scope: string,
  idempotencyKey: string,
  payloadHash: string,
  ttlSeconds = 86_400
): Promise<{ status: 'claimed' | 'duplicate' | 'conflict'; durable: boolean }> {
  const key = `nexo:idem:${scope}:${tokenDigest(idempotencyKey)}`;
  const ttl = Math.max(60, Math.min(7 * 86_400, Math.round(ttlSeconds)));
  const remoteSet = await upstashCommand<string | null>(['SET', key, payloadHash, 'NX', 'EX', ttl]);
  if (remoteSet.ok) {
    if (remoteSet.result === 'OK') return { status: 'claimed', durable: true };
    const existing = await upstashCommand<string | null>(['GET', key]);
    if (existing.ok && existing.result === payloadHash) return { status: 'duplicate', durable: true };
    return { status: 'conflict', durable: true };
  }
  const now = Date.now();
  const cur = localIdempotencyKeys.get(key);
  if (!cur || cur.expiresAt <= now) {
    localIdempotencyKeys.set(key, { payloadHash, expiresAt: now + ttl * 1000 });
    return { status: 'claimed', durable: false };
  }
  return { status: cur.payloadHash === payloadHash ? 'duplicate' : 'conflict', durable: false };
}
