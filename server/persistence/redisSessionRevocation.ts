import crypto from 'crypto';

const localRevokedTokens = new Map<string, number>();

function tokenDigest(tokenOrJti: string): string {
  return crypto.createHash('sha256').update(String(tokenOrJti)).digest('hex').slice(0, 32);
}

function getRedisCreds() {
  const url = String(process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || '').trim().replace(/\/+$/, '');
  const token = String(process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN || '').trim();
  return url && token ? { url, token } : null;
}

export async function revokeSessionToken(tokenOrJti: string, ttlSeconds = 86_400): Promise<{
  ok: true;
  backend: 'upstash_redis' | 'in_memory_fallback';
  durable: boolean;
}> {
  const key = `nexo:revoked:${tokenDigest(tokenOrJti)}`;
  const ttl = Math.max(60, Math.min(30 * 86_400, Math.round(ttlSeconds)));
  const creds = getRedisCreds();
  if (creds) {
    try {
      const r = await fetch(creds.url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${creds.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['SET', key, '1', 'EX', ttl]),
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        return { ok: true, backend: 'upstash_redis', durable: true };
      }
    } catch {
      // fall through safely to local cache with explicit durable: false flag
    }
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
  const creds = getRedisCreds();
  if (creds) {
    try {
      const r = await fetch(creds.url, {
        method: 'POST',
        headers: { Authorization: `Bearer ${creds.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(['GET', key]),
        signal: AbortSignal.timeout(4000),
      });
      if (r.ok) {
        const json = (await r.json()) as { result?: unknown };
        if (json.result === '1') return true;
      }
    } catch {
      // continue to in-memory check
    }
  }
  const exp = localRevokedTokens.get(key);
  if (!exp) return false;
  if (Date.now() > exp) {
    localRevokedTokens.delete(key);
    return false;
  }
  return true;
}
