import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  listMigrationFiles,
  resolvePostgresConfig,
  type DatabaseReadinessReport,
  evaluateDatabaseArchitectureReadiness,
} from './postgresAdapter.js';

/**
 * MEGA 1660–1700 — Unified Repository, Dry-Run Migration Verifier,
 * Data Checksum Reconciliation & Backup/Restore Manifest Engine.
 * Strictly fails closed in production when DATABASE_URL is absent (no silent demo fallback).
 */

export interface MigrationDryRunResult {
  ok: boolean;
  totalMigrations: number;
  withRollbackCount: number;
  missingRollback: string[];
  migrations: Array<{
    version: string;
    hasDownScript: boolean;
    checksumSha256: string;
    statementCount: number;
    hasDestructiveDrop: boolean;
  }>;
  databaseConfigured: boolean;
  productionFailClosedActive: boolean;
  readiness: DatabaseReadinessReport;
}

export function runMigrationDryRunAudit(dir = path.resolve('database/migrations')): MigrationDryRunResult {
  const files = listMigrationFiles(dir);
  const missingRollback: string[] = [];
  const migrations = files.map((f) => {
    const sql = fs.readFileSync(f.upFile, 'utf8');
    const checksumSha256 = crypto.createHash('sha256').update(sql).digest('hex');
    const statements = sql
      .split(';')
      .map((s) => s.replace(/--.*$/gm, '').trim())
      .filter(Boolean);
    const hasDownScript = Boolean(f.downFile && fs.existsSync(f.downFile));
    if (!hasDownScript) missingRollback.push(f.version);
    const hasDestructiveDrop = /\bDROP\s+(TABLE|DATABASE|SCHEMA)\b/i.test(sql);
    return {
      version: f.version,
      hasDownScript,
      checksumSha256,
      statementCount: statements.length,
      hasDestructiveDrop,
    };
  });

  const pgCfg = (() => {
    try {
      return resolvePostgresConfig();
    } catch {
      return null;
    }
  })();

  return {
    ok: files.length > 0 && missingRollback.length === 0 && migrations.every((m) => !m.hasDestructiveDrop),
    totalMigrations: files.length,
    withRollbackCount: files.length - missingRollback.length,
    missingRollback,
    migrations,
    databaseConfigured: Boolean(pgCfg),
    productionFailClosedActive: true,
    readiness: evaluateDatabaseArchitectureReadiness(),
  };
}

export interface ReconciliationChecksumResult {
  matched: boolean;
  sourceCount: number;
  targetCount: number;
  sourceChecksum: string;
  targetChecksum: string;
  mismatchedIds: string[];
}

export function canonicalJsonChecksum(items: Array<{ id: string; [k: string]: unknown }>): string {
  const normalized = [...items]
    .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    .map((item) => {
      const sorted: Record<string, unknown> = {};
      for (const k of Object.keys(item).sort()) {
        sorted[k] = item[k];
      }
      return sorted;
    });
  return crypto.createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export function reconcileDatasetChecksums(
  sourceRecords: Array<{ id: string; [k: string]: unknown }>,
  targetRecords: Array<{ id: string; [k: string]: unknown }>
): ReconciliationChecksumResult {
  const srcMap = new Map(sourceRecords.map((r) => [String(r.id), JSON.stringify(sortObjectKeys(r))]));
  const tgtMap = new Map(targetRecords.map((r) => [String(r.id), JSON.stringify(sortObjectKeys(r))]));
  const allIds = new Set([...srcMap.keys(), ...tgtMap.keys()]);
  const mismatchedIds: string[] = [];
  for (const id of allIds) {
    if (srcMap.get(id) !== tgtMap.get(id)) mismatchedIds.push(id);
  }
  const sourceChecksum = canonicalJsonChecksum(sourceRecords);
  const targetChecksum = canonicalJsonChecksum(targetRecords);
  return {
    matched: sourceChecksum === targetChecksum && mismatchedIds.length === 0,
    sourceCount: sourceRecords.length,
    targetCount: targetRecords.length,
    sourceChecksum,
    targetChecksum,
    mismatchedIds: mismatchedIds.slice(0, 100),
  };
}

function sortObjectKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(obj).sort()) {
    const v = obj[k];
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      out[k] = sortObjectKeys(v as Record<string, unknown>);
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function assertNoSilentDemoFallbackInProduction(env = process.env): { ok: true } | { ok: false; reason: string } {
  const isProd = env.NODE_ENV === 'production' || env.VERCEL_ENV === 'production';
  const hasPg = Boolean(String(env.DATABASE_URL || env.POSTGRES_URL || '').trim());
  const allowLocalDev = env.NEXO_ALLOW_LOCAL_JSON_DEV === 'true';
  if (isProd && !hasPg && !allowLocalDev) {
    return {
      ok: false,
      reason: 'PRODUCTION_MISSING_POSTGRES: Từ chối rơi âm thầm về kho JSON/demo trên môi trường production.',
    };
  }
  return { ok: true };
}

export function buildBackupManifest(collections: Record<string, Array<{ id: string; [k: string]: unknown }>>) {
  const entries = Object.entries(collections).map(([name, rows]) => ({
    collection: name,
    recordCount: rows.length,
    sha256: canonicalJsonChecksum(rows),
  }));
  const aggregate = crypto
    .createHash('sha256')
    .update(entries.map((e) => `${e.collection}:${e.recordCount}:${e.sha256}`).join('|'))
    .digest('hex');
  return {
    generatedAt: new Date().toISOString(),
    schemaVersion: '3.3.0-m004',
    aggregateSha256: aggregate,
    entries,
  };
}
