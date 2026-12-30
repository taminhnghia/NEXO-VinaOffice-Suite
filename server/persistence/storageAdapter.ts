import { AsyncLocalStorage } from 'async_hooks';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export type StorageBackendKind = 'local_fs_dev' | 'upstash_redis_kv' | 'ephemeral_tmp_warning';

export interface VersionedEnvelope<T> {
  schemaVersion: number;
  revision: number;
  updatedAt: string;
  updatedBy?: string;
  exists?: boolean;
  data: T;
}

export interface StorageHealthStatus {
  backend: StorageBackendKind;
  durable: boolean;
  distributedCas: boolean;
  warning?: string;
  kvConfigured: boolean;
  baseDir?: string;
}

export interface StorageAdapter {
  readonly kind: StorageBackendKind;
  readonly isDurable: boolean;
  readonly supportsDistributedCas: boolean;
  get<T>(key: string, fallback: T): Promise<VersionedEnvelope<T>>;
  set<T>(
    key: string,
    data: T,
    opts?: { updatedBy?: string; expectedRevision?: number; schemaVersion?: number }
  ): Promise<VersionedEnvelope<T>>;
  withLock<R>(key: string, fn: () => Promise<R>, opts?: { ttlMs?: number; retryCount?: number }): Promise<R>;
  health(): StorageHealthStatus;
}

export class ConcurrencyConflictError extends Error {
  readonly code = 'OPTIMISTIC_CONCURRENCY_CONFLICT';
  readonly expectedRevision: number;
  readonly actualRevision: number;
  constructor(key: string, expected: number, actual: number) {
    super(`Concurrency conflict on "${key}": expected revision ${expected}, found ${actual}.`);
    this.expectedRevision = expected;
    this.actualRevision = actual;
  }
}

export class StorageCorruptionError extends Error {
  readonly code = 'STORAGE_CORRUPTION_ERROR';
  constructor(key: string, cause: string) {
    super(`Corrupted record detected for "${key}": ${cause}. Refusing silent fallback.`);
  }
}

export class StorageUnavailableError extends Error {
  readonly code = 'STORAGE_UNAVAILABLE';
  constructor(message: string) {
    super(message);
  }
}

export class DistributedLockTimeoutError extends Error {
  readonly code = 'DISTRIBUTED_LOCK_TIMEOUT';
  constructor(key: string) {
    super(`Failed to acquire distributed lock for "${key}" within timeout.`);
  }
}

// Redis Lua script: atomic Compare-And-Set on JSON envelope revision
export const REDIS_CAS_LUA_SCRIPT = `
local raw = redis.call('GET', KEYS[1])
local expected = tonumber(ARGV[1])
local nextPayload = ARGV[2]
local currentRev = 0
if raw then
  local ok, decoded = pcall(cjson.decode, raw)
  if not ok then
    return redis.error_reply('ERR_CORRUPT_ENVELOPE')
  end
  if decoded and type(decoded.revision) == 'number' then
    currentRev = decoded.revision
  end
end
if expected >= 0 and currentRev ~= expected then
  return {0, currentRev}
end
redis.call('SET', KEYS[1], nextPayload)
return {1, currentRev + 1}
`.trim();

// Redis Lua script: compare-and-delete lock token safely
export const REDIS_UNLOCK_LUA_SCRIPT = `
if redis.call('GET', KEYS[1]) == ARGV[1] then
  return redis.call('DEL', KEYS[1])
end
return 0
`.trim();

const keyLocks = new Map<string, Promise<unknown>>();
const heldLocksContext = new AsyncLocalStorage<Set<string>>();

async function runWithMutex<R>(key: string, fn: () => Promise<R>): Promise<R> {
  const held = heldLocksContext.getStore();
  if (held && held.has(key)) {
    return fn();
  }
  const prev = keyLocks.get(key) || Promise.resolve();
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const chained = prev.then(() => gate);
  keyLocks.set(key, chained);
  await prev;
  const nextHeld = new Set(held || []);
  nextHeld.add(key);
  try {
    return await heldLocksContext.run(nextHeld, fn);
  } finally {
    release();
    if (keyLocks.get(key) === chained) keyLocks.delete(key);
  }
}

/**
 * Collision-resistant key sanitization: appends a deterministic 12-hex SHA-256 hash
 * so distinct raw keys (e.g. "a/b" vs "a_b") can never collide.
 */
export function sanitizeKey(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) throw new Error('Invalid storage key');
  const slug = trimmed.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 96);
  const hash = crypto.createHash('sha256').update(trimmed).digest('hex').slice(0, 12);
  return `${slug}__${hash}`;
}

export function buildScopedStorageKey(tenantId: string, namespace: string, entityKey: string): string {
  const t = String(tenantId || '').trim();
  const ns = String(namespace || '').trim();
  const k = String(entityKey || '').trim();
  if (!t || !ns || !k) throw new Error('tenantId, namespace, and entityKey are all required for scoped storage keys.');
  return `tn:${t}:ns:${ns}:k:${k}`;
}

function normalizeEnvelope<T>(raw: unknown, fallback: T, exists: boolean): VersionedEnvelope<T> {
  if (raw && typeof raw === 'object' && 'revision' in raw && 'data' in raw) {
    const env = raw as VersionedEnvelope<T>;
    return {
      schemaVersion: typeof env.schemaVersion === 'number' ? env.schemaVersion : 1,
      revision: typeof env.revision === 'number' ? env.revision : 0,
      updatedAt: typeof env.updatedAt === 'string' ? env.updatedAt : new Date().toISOString(),
      updatedBy: env.updatedBy,
      exists,
      data: env.data,
    };
  }
  return {
    schemaVersion: 1,
    revision: 0,
    updatedAt: new Date(0).toISOString(),
    exists,
    data: raw === undefined || raw === null ? fallback : (raw as T),
  };
}

export class LocalFileStorageAdapter implements StorageAdapter {
  readonly kind: StorageBackendKind;
  readonly isDurable: boolean;
  readonly supportsDistributedCas = false;
  private readonly dir: string;

  constructor(dir: string, isEphemeralTmp = false) {
    this.dir = path.resolve(dir);
    this.kind = isEphemeralTmp ? 'ephemeral_tmp_warning' : 'local_fs_dev';
    this.isDurable = !isEphemeralTmp;
  }

  private fileFor(key: string): string {
    return path.join(this.dir, `${sanitizeKey(key)}.json`);
  }

  async get<T>(key: string, fallback: T): Promise<VersionedEnvelope<T>> {
    const fp = this.fileFor(key);
    let raw: string;
    try {
      raw = await fs.promises.readFile(fp, 'utf8');
    } catch (err) {
      const code = (err as NodeJS.ErrnoException)?.code;
      if (code === 'ENOENT') {
        return { schemaVersion: 1, revision: 0, updatedAt: new Date(0).toISOString(), exists: false, data: fallback };
      }
      throw new StorageUnavailableError(`Failed reading "${key}": ${err instanceof Error ? err.message : String(err)}`);
    }
    try {
      const parsed = JSON.parse(raw);
      return normalizeEnvelope(parsed, fallback, true);
    } catch (err) {
      throw new StorageCorruptionError(key, err instanceof Error ? err.message : 'Invalid JSON');
    }
  }

  async set<T>(
    key: string,
    data: T,
    opts?: { updatedBy?: string; expectedRevision?: number; schemaVersion?: number }
  ): Promise<VersionedEnvelope<T>> {
    return runWithMutex(key, async () => {
      const fp = this.fileFor(key);
      const current = await this.get<T>(key, data);
      if (opts?.expectedRevision !== undefined && current.revision !== opts.expectedRevision) {
        throw new ConcurrencyConflictError(key, opts.expectedRevision, current.revision);
      }
      const next: VersionedEnvelope<T> = {
        schemaVersion: opts?.schemaVersion ?? current.schemaVersion ?? 1,
        revision: current.revision + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: opts?.updatedBy,
        exists: true,
        data,
      };
      await fs.promises.mkdir(this.dir, { recursive: true });
      const tmp = `${fp}.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`;
      await fs.promises.writeFile(tmp, JSON.stringify(next), 'utf8');
      await fs.promises.rename(tmp, fp);
      return next;
    });
  }

  async withLock<R>(key: string, fn: () => Promise<R>): Promise<R> {
    return runWithMutex(key, fn);
  }

  health(): StorageHealthStatus {
    return {
      backend: this.kind,
      durable: this.isDurable,
      distributedCas: false,
      kvConfigured: false,
      baseDir: this.dir,
      ...(this.isDurable
        ? {}
        : { warning: 'Vercel /tmp is ephemeral and MUST NOT be used as authoritative production database.' }),
    };
  }
}

export class UpstashRedisKvAdapter implements StorageAdapter {
  readonly kind: StorageBackendKind = 'upstash_redis_kv';
  readonly isDurable = true;
  readonly supportsDistributedCas = true;
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly prefix: string;

  constructor(baseUrl: string, token: string, prefix = 'nexo:v213:') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
    this.prefix = prefix;
  }

  private async cmd(args: Array<string | number>): Promise<unknown> {
    let res: Response;
    try {
      res = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(args),
      });
    } catch (err) {
      throw new StorageUnavailableError(`Managed KV network failure: ${err instanceof Error ? err.message : String(err)}`);
    }
    if (!res.ok) {
      throw new StorageUnavailableError(`Managed KV HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: unknown; error?: string };
    if (json.error) {
      if (json.error.includes('ERR_CORRUPT_ENVELOPE')) {
        throw new StorageCorruptionError(String(args[2] || 'unknown'), json.error);
      }
      throw new StorageUnavailableError(json.error);
    }
    return json.result;
  }

  async get<T>(key: string, fallback: T): Promise<VersionedEnvelope<T>> {
    const redisKey = `${this.prefix}${sanitizeKey(key)}`;
    const raw = await this.cmd(['GET', redisKey]);
    if (raw === null || raw === undefined || raw === '') {
      return { schemaVersion: 1, revision: 0, updatedAt: new Date(0).toISOString(), exists: false, data: fallback };
    }
    if (typeof raw !== 'string') {
      throw new StorageCorruptionError(key, 'Non-string Redis payload');
    }
    try {
      return normalizeEnvelope(JSON.parse(raw), fallback, true);
    } catch (err) {
      throw new StorageCorruptionError(key, err instanceof Error ? err.message : 'Invalid JSON');
    }
  }

  async set<T>(
    key: string,
    data: T,
    opts?: { updatedBy?: string; expectedRevision?: number; schemaVersion?: number }
  ): Promise<VersionedEnvelope<T>> {
    const redisKey = `${this.prefix}${sanitizeKey(key)}`;
    const expected = opts?.expectedRevision ?? -1;
    // Server-side atomic Lua CAS eliminates cross-instance race conditions
    const maxAttempts = opts?.expectedRevision !== undefined ? 1 : 5;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const currentRev =
        expected >= 0
          ? expected
          : (await this.get<T>(key, data)).revision;
      const nextRev = currentRev + 1;
      const envelope: VersionedEnvelope<T> = {
        schemaVersion: opts?.schemaVersion ?? 1,
        revision: nextRev,
        updatedAt: new Date().toISOString(),
        updatedBy: opts?.updatedBy,
        exists: true,
        data,
      };
      const result = (await this.cmd([
        'EVAL',
        REDIS_CAS_LUA_SCRIPT,
        1,
        redisKey,
        expected >= 0 ? expected : currentRev,
        JSON.stringify(envelope),
      ])) as [number, number];
      const ok = Number(result?.[0]) === 1;
      const actualRev = Number(result?.[1] ?? 0);
      if (ok) {
        return { ...envelope, revision: actualRev };
      }
      if (opts?.expectedRevision !== undefined) {
        throw new ConcurrencyConflictError(key, opts.expectedRevision, actualRev);
      }
    }
    throw new ConcurrencyConflictError(key, expected, -1);
  }

  async withLock<R>(key: string, fn: () => Promise<R>, opts?: { ttlMs?: number; retryCount?: number }): Promise<R> {
    const held = heldLocksContext.getStore();
    if (held && held.has(key)) {
      return fn();
    }
    const lockKey = `${this.prefix}lock:${sanitizeKey(key)}`;
    const token = `${process.pid}:${Date.now()}:${crypto.randomBytes(8).toString('hex')}`;
    const ttlMs = Math.max(1000, Math.min(60_000, opts?.ttlMs ?? 10_000));
    const maxRetries = Math.max(1, Math.min(40, opts?.retryCount ?? 20));

    let acquired = false;
    for (let i = 0; i < maxRetries; i++) {
      const res = await this.cmd(['SET', lockKey, token, 'NX', 'PX', ttlMs]);
      if (res === 'OK') {
        acquired = true;
        break;
      }
      await new Promise((r) => setTimeout(r, 25 + i * 10));
    }
    if (!acquired) throw new DistributedLockTimeoutError(key);

    const nextHeld = new Set(held || []);
    nextHeld.add(key);
    try {
      return await heldLocksContext.run(nextHeld, fn);
    } finally {
      try {
        await this.cmd(['EVAL', REDIS_UNLOCK_LUA_SCRIPT, 1, lockKey, token]);
      } catch {
        // Lock expires automatically via PX TTL
      }
    }
  }

  health(): StorageHealthStatus {
    return {
      backend: 'upstash_redis_kv',
      durable: true,
      distributedCas: true,
      kvConfigured: true,
    };
  }
}

export function createConfiguredStorageAdapter(fallbackDir: string, isVercel: boolean): StorageAdapter {
  const kvUrl = String(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KOVA_CLOUD_KV_URL || process.env.KV_REST_API_URL || ''
  ).trim();
  const kvToken = String(
    process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KOVA_CLOUD_KV_TOKEN || process.env.KV_REST_API_TOKEN || ''
  ).trim();
  if (kvUrl && kvToken) {
    return new UpstashRedisKvAdapter(kvUrl, kvToken);
  }
  return new LocalFileStorageAdapter(fallbackDir, isVercel);
}

export function evaluateProductionPilotStorageGuard(
  adapter: StorageAdapter,
  env: NodeJS.ProcessEnv = process.env
): { ok: true } | { ok: false; code: 'EPHEMERAL_STORAGE_BLOCKED'; reason: string } {
  const releaseMode = String(env.NEXO_RELEASE_MODE || '').toUpperCase();
  const isStrictPilotOrProd = releaseMode === 'PRODUCTION' || env.NEXO_FAIL_CLOSED_STORAGE === 'true';
  const health = adapter.health();
  if (isStrictPilotOrProd && (!health.durable || health.backend === 'ephemeral_tmp_warning')) {
    return {
      ok: false,
      code: 'EPHEMERAL_STORAGE_BLOCKED',
      reason: 'Fail-closed: Refusing to run authoritative pilot/production writes on ephemeral /tmp storage.',
    };
  }
  return { ok: true };
}

export function assertProductionStorageReady(adapter: StorageAdapter): void {
  const guard = evaluateProductionPilotStorageGuard(adapter);
  if (!guard.ok) {
    throw new StorageUnavailableError(guard.reason);
  }
}
