import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import pg from 'pg';

const { Pool } = pg;

export interface PostgresConfig {
  connectionString: string;
  ssl: boolean | { rejectUnauthorized: boolean };
  maxPoolSize: number;
  connectionTimeoutMs: number;
  statementTimeoutMs: number;
}

export class DatabaseConfigurationError extends Error {
  readonly code = 'DATABASE_NOT_CONFIGURED';
  constructor(message: string) {
    super(message);
  }
}

export function resolvePostgresConfig(): PostgresConfig | null {
  const url = String(process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
  if (!url) return null;
  if (!/^postgres(ql)?:\/\//i.test(url)) {
    throw new DatabaseConfigurationError('DATABASE_URL must begin with postgres:// or postgresql://');
  }
  const useSsl = process.env.PG_SSL !== 'false';
  const rejectUnauthorized = process.env.PG_SSL_REJECT_UNAUTHORIZED !== 'false';
  return {
    connectionString: url,
    ssl: useSsl ? { rejectUnauthorized } : false,
    maxPoolSize: Math.max(1, Math.min(25, Number(process.env.PG_POOL_MAX) || 5)),
    connectionTimeoutMs: Math.max(1000, Math.min(20000, Number(process.env.PG_CONNECT_TIMEOUT_MS) || 5000)),
    statementTimeoutMs: Math.max(1000, Math.min(60000, Number(process.env.PG_STATEMENT_TIMEOUT_MS) || 10000)),
  };
}

let cachedPool: pg.Pool | null = null;
let cachedPoolUrl: string | null = null;

/**
 * Returns a Vercel-serverless-safe singleton pg.Pool configured with TLS, pool cap,
 * connection timeout, and statement timeout. Fails closed when DATABASE_URL is absent.
 */
export function getPostgresPool(): pg.Pool {
  const cfg = resolvePostgresConfig();
  if (!cfg) {
    throw new DatabaseConfigurationError(
      'DATABASE_URL is not configured. Refusing to fall back to ephemeral JSON storage for transactional operations.'
    );
  }
  if (cachedPool && cachedPoolUrl === cfg.connectionString) {
    return cachedPool;
  }
  cachedPool = new Pool({
    connectionString: cfg.connectionString,
    ssl: cfg.ssl,
    max: cfg.maxPoolSize,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: cfg.connectionTimeoutMs,
    statement_timeout: cfg.statementTimeoutMs,
  });
  cachedPoolUrl = cfg.connectionString;
  cachedPool.on('error', () => {
    // Pool errors are surfaced through health checks & query rejections without leaking credentials.
  });
  return cachedPool;
}

export async function closePostgresPool(): Promise<void> {
  if (cachedPool) {
    const p = cachedPool;
    cachedPool = null;
    cachedPoolUrl = null;
    await p.end();
  }
}

export async function runInPgTransaction<R>(
  fn: (client: pg.PoolClient) => Promise<R>,
  isolation: 'READ COMMITTED' | 'SERIALIZABLE' = 'READ COMMITTED'
): Promise<R> {
  const pool = getPostgresPool();
  const client = await pool.connect();
  try {
    await client.query(`BEGIN ISOLATION LEVEL ${isolation}`);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // Ignore secondary rollback error and rethrow root cause.
    }
    throw err;
  } finally {
    client.release();
  }
}

export function isRetryablePgError(err: unknown): boolean {
  const code = (err as { code?: string })?.code;
  return code === '40001' || code === '40P01';
}

export async function runPgTransactionWithRetry<R>(
  fn: (client: pg.PoolClient) => Promise<R>,
  opts?: { isolation?: 'READ COMMITTED' | 'SERIALIZABLE'; maxRetries?: number }
): Promise<R> {
  const isolation = opts?.isolation || 'SERIALIZABLE';
  const maxRetries = Math.max(1, Math.min(5, opts?.maxRetries ?? 3));
  let lastErr: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      return await runInPgTransaction(fn, isolation);
    } catch (err) {
      lastErr = err;
      if (!isRetryablePgError(err) || attempt === maxRetries - 1) {
        throw err;
      }
      const backoffMs = 25 * Math.pow(2, attempt) + Math.floor(Math.random() * 25);
      await new Promise((r) => setTimeout(r, backoffMs));
    }
  }
  throw lastErr;
}

export interface PostgresHealthResult {
  status: 'not_configured' | 'connected_verified' | 'error';
  latencyMs?: number;
  serverVersion?: string;
  appliedMigrations?: string[];
  error?: string;
}

export async function checkPostgresHealth(): Promise<PostgresHealthResult> {
  let cfg: PostgresConfig | null;
  try {
    cfg = resolvePostgresConfig();
  } catch (err) {
    return { status: 'error', error: err instanceof Error ? err.message : 'Invalid DATABASE_URL format' };
  }
  if (!cfg) {
    return { status: 'not_configured' };
  }
  const started = Date.now();
  try {
    const pool = getPostgresPool();
    const res = await pool.query<{ version: string }>('SELECT version() AS version');
    const latencyMs = Date.now() - started;
    let appliedMigrations: string[] = [];
    try {
      const mig = await pool.query<{ version: string }>(
        'SELECT version FROM schema_migrations ORDER BY version ASC'
      );
      appliedMigrations = mig.rows.map((r) => r.version);
    } catch {
      appliedMigrations = [];
    }
    return {
      status: 'connected_verified',
      latencyMs,
      serverVersion: String(res.rows[0]?.version || '').slice(0, 64),
      appliedMigrations,
    };
  } catch (err) {
    return {
      status: 'error',
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'PostgreSQL connection failed',
    };
  }
}

export function listMigrationFiles(dir = path.resolve('database/migrations')): Array<{ version: string; upFile: string; downFile?: string }> {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir).filter((f) => f.endsWith('.sql') && !f.endsWith('_down.sql')).sort();
  return entries.map((f) => {
    const version = f.replace(/\.sql$/, '');
    const downCandidate = path.join(dir, `${version}_down.sql`);
    return {
      version,
      upFile: path.join(dir, f),
      downFile: fs.existsSync(downCandidate) ? downCandidate : undefined,
    };
  });
}

export async function applyPendingMigrations(dir = path.resolve('database/migrations')): Promise<{ applied: string[]; skipped: string[] }> {
  const pool = getPostgresPool();
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version VARCHAR(64) PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      checksum VARCHAR(64) NOT NULL
    )
  `);
  const existingRes = await pool.query<{ version: string; checksum: string }>('SELECT version, checksum FROM schema_migrations');
  const existing = new Map(existingRes.rows.map((r) => [r.version, r.checksum]));
  const applied: string[] = [];
  const skipped: string[] = [];

  for (const mig of listMigrationFiles(dir)) {
    const sql = fs.readFileSync(mig.upFile, 'utf8');
    const checksum = crypto.createHash('sha256').update(sql).digest('hex').slice(0, 32);
    if (existing.has(mig.version)) {
      skipped.push(mig.version);
      continue;
    }
    const client = await pool.connect();
    try {
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2) ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum',
        [mig.version, checksum]
      );
      applied.push(mig.version);
    } catch (err) {
      try { await client.query('ROLLBACK'); } catch { /* ignore */ }
      throw err;
    } finally {
      client.release();
    }
  }
  return { applied, skipped };
}

export interface DatabaseReadinessReport {
  postgresConfigured: boolean;
  driverInstalled: true;
  redisKvConfigured: boolean;
  firebaseConfigured: boolean;
  recommendedLedgerBackend: 'postgresql' | 'blocked_missing_postgresql';
  migrationFiles: string[];
  notes: string[];
}

export function evaluateDatabaseArchitectureReadiness(): DatabaseReadinessReport {
  const pgConfigured = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  const kvConfigured = Boolean(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || process.env.KOVA_CLOUD_KV_URL
  );
  const fbConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID);

  const notes: string[] = [
    'Real pg driver pooling, TLS, transactions, parameterized repositories, and SQL migration runner are implemented.',
    'Redis/KV is designated for cache, sessions, rate limits, distributed locks, and idempotency — NOT the authoritative GL ledger.',
  ];
  if (!pgConfigured) {
    notes.push('BLOCKED: DATABASE_URL is not configured in this environment. Set DATABASE_URL (Neon/managed PostgreSQL) and run scripts/run-pg-migrations.mjs --up.');
  }

  return {
    postgresConfigured: pgConfigured,
    driverInstalled: true,
    redisKvConfigured: kvConfigured,
    firebaseConfigured: fbConfigured,
    recommendedLedgerBackend: pgConfigured ? 'postgresql' : 'blocked_missing_postgresql',
    migrationFiles: listMigrationFiles().map((m) => m.version),
    notes,
  };
}
