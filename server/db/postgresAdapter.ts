/**
 * PostgreSQL adapter contract for managed relational ERP transactions.
 * Parameterized queries only — never concatenate untrusted input into SQL.
 * Fails closed when DATABASE_URL is absent instead of silently falling back to /tmp.
 */
export interface PostgresConfig {
  connectionString: string;
  ssl: boolean;
  maxPoolSize: number;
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
  return {
    connectionString: url,
    ssl: process.env.PG_SSL !== 'false',
    maxPoolSize: Math.max(2, Math.min(50, Number(process.env.PG_POOL_MAX) || 10)),
    statementTimeoutMs: Math.max(1000, Math.min(60000, Number(process.env.PG_STATEMENT_TIMEOUT_MS) || 10000)),
  };
}

export interface DatabaseReadinessReport {
  postgresConfigured: boolean;
  redisKvConfigured: boolean;
  firebaseConfigured: boolean;
  recommendedLedgerBackend: 'postgresql' | 'blocked_missing_postgresql';
  migrationSchemaFile: string;
  notes: string[];
}

export function evaluateDatabaseArchitectureReadiness(): DatabaseReadinessReport {
  const pgConfigured = Boolean(process.env.DATABASE_URL || process.env.POSTGRES_URL);
  const kvConfigured = Boolean(
    process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL || process.env.KOVA_CLOUD_KV_URL
  );
  const fbConfigured = Boolean(process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID);

  const notes: string[] = [
    'Authoritative financial ledger & inventory reservations require managed PostgreSQL (ACID + BIGINT/NUMERIC).',
    'Redis/KV is designated for cache, sessions, rate limiting, distributed locks, and idempotency coordination — NOT the authoritative GL ledger.',
    'Firebase remains suitable for authentication, client collaboration, and existing integrations.',
  ];
  if (!pgConfigured) {
    notes.push('BLOCKED: DATABASE_URL is not configured in this environment. Schema DDL is ready at database/migrations/001_v213_enterprise_schema.sql.');
  }

  return {
    postgresConfigured: pgConfigured,
    redisKvConfigured: kvConfigured,
    firebaseConfigured: fbConfigured,
    recommendedLedgerBackend: pgConfigured ? 'postgresql' : 'blocked_missing_postgresql',
    migrationSchemaFile: 'database/migrations/001_v213_enterprise_schema.sql',
    notes,
  };
}
