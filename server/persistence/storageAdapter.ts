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
  data: T;
}

export interface StorageHealthStatus {
  backend: StorageBackendKind;
  durable: boolean;
  warning?: string;
  kvConfigured: boolean;
  baseDir?: string;
}

export interface StorageAdapter {
  readonly kind: StorageBackendKind;
  readonly isDurable: boolean;
  get<T>(key: string, fallback: T): Promise<VersionedEnvelope<T>>;
  set<T>(key: string, data: T, opts?: { updatedBy?: string; expectedRevision?: number; schemaVersion?: number }): Promise<VersionedEnvelope<T>>;
  withLock<R>(key: string, fn: () => Promise<R>): Promise<R>;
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

function sanitizeKey(raw: string): string {
  const safe = raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
  if (!safe) throw new Error('Invalid storage key');
  return safe;
}

function normalizeEnvelope<T>(raw: unknown, fallback: T): VersionedEnvelope<T> {
  if (raw && typeof raw === 'object' && 'revision' in raw && 'data' in raw) {
    const env = raw as VersionedEnvelope<T>;
    return {
      schemaVersion: typeof env.schemaVersion === 'number' ? env.schemaVersion : 1,
      revision: typeof env.revision === 'number' ? env.revision : 0,
      updatedAt: typeof env.updatedAt === 'string' ? env.updatedAt : new Date().toISOString(),
      updatedBy: env.updatedBy,
      data: env.data,
    };
  }
  return {
    schemaVersion: 1,
    revision: 0,
    updatedAt: new Date(0).toISOString(),
    data: raw === undefined || raw === null ? fallback : (raw as T),
  };
}

export class LocalFileStorageAdapter implements StorageAdapter {
  readonly kind: StorageBackendKind;
  readonly isDurable: boolean;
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
    try {
      const raw = await fs.promises.readFile(fp, 'utf8');
      return normalizeEnvelope(JSON.parse(raw), fallback);
    } catch {
      return { schemaVersion: 1, revision: 0, updatedAt: new Date(0).toISOString(), data: fallback };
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
  private readonly baseUrl: string;
  private readonly token: string;
  private readonly prefix: string;

  constructor(baseUrl: string, token: string, prefix = 'nexo:v2:') {
    this.baseUrl = baseUrl.replace(/\/+$/, '');
    this.token = token;
    this.prefix = prefix;
  }

  private async cmd(args: string[]): Promise<unknown> {
    const res = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args),
    });
    if (!res.ok) {
      throw new Error(`Managed KV HTTP ${res.status}`);
    }
    const json = (await res.json()) as { result?: unknown; error?: string };
    if (json.error) throw new Error(json.error);
    return json.result;
  }

  async get<T>(key: string, fallback: T): Promise<VersionedEnvelope<T>> {
    const raw = await this.cmd(['GET', `${this.prefix}${sanitizeKey(key)}`]);
    if (typeof raw !== 'string' || !raw) {
      return { schemaVersion: 1, revision: 0, updatedAt: new Date(0).toISOString(), data: fallback };
    }
    return normalizeEnvelope(JSON.parse(raw), fallback);
  }

  async set<T>(
    key: string,
    data: T,
    opts?: { updatedBy?: string; expectedRevision?: number; schemaVersion?: number }
  ): Promise<VersionedEnvelope<T>> {
    return runWithMutex(key, async () => {
      const current = await this.get<T>(key, data);
      if (opts?.expectedRevision !== undefined && current.revision !== opts.expectedRevision) {
        throw new ConcurrencyConflictError(key, opts.expectedRevision, current.revision);
      }
      const next: VersionedEnvelope<T> = {
        schemaVersion: opts?.schemaVersion ?? current.schemaVersion ?? 1,
        revision: current.revision + 1,
        updatedAt: new Date().toISOString(),
        updatedBy: opts?.updatedBy,
        data,
      };
      await this.cmd(['SET', `${this.prefix}${sanitizeKey(key)}`, JSON.stringify(next)]);
      return next;
    });
  }

  async withLock<R>(key: string, fn: () => Promise<R>): Promise<R> {
    return runWithMutex(key, fn);
  }

  health(): StorageHealthStatus {
    return {
      backend: 'upstash_redis_kv',
      durable: true,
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
