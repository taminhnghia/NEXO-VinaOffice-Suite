import crypto from 'crypto';

export interface LegacyOwnerRecord {
  id: string;
  ownerId?: string;
  tenantId?: string;
  groupId?: string;
  companyId?: string;
  branchId?: string;
  [key: string]: unknown;
}

export interface MigrationPlanSummary {
  migrationId: string;
  mode: 'dry-run' | 'apply';
  targetTenantId: string;
  targetGroupId: string;
  targetCompanyId: string;
  defaultBranchId?: string;
  collections: Record<
    string,
    {
      total: number;
      toMigrate: number;
      alreadyScoped: number;
      missingOwnerId: number;
    }
  >;
  totalToMigrate: number;
  warnings: string[];
  validationPassed: boolean;
  createdAt: string;
}

export interface MigrationBackupSnapshot {
  backupId: string;
  migrationId: string;
  createdAt: string;
  originalData: Record<string, LegacyOwnerRecord[]>;
}

/**
 * Pure, deterministic migration engine for legacy ownerId-based collections.
 * Supports dry-run planning, backup snapshot generation, post-migration validation,
 * and full rollback without touching unrelated fields.
 */
export function planOwnerIdToMultiCompanyMigration(
  collections: Record<string, LegacyOwnerRecord[]>,
  opts: {
    targetTenantId: string;
    targetGroupId: string;
    targetCompanyId: string;
    defaultBranchId?: string;
    mode?: 'dry-run' | 'apply';
  }
): MigrationPlanSummary {
  const migrationId = `mig_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const summary: MigrationPlanSummary['collections'] = {};
  const warnings: string[] = [];
  let totalToMigrate = 0;

  if (!opts.targetTenantId || !opts.targetGroupId || !opts.targetCompanyId) {
    warnings.push('Missing required targetTenantId, targetGroupId, or targetCompanyId.');
  }

  for (const [name, records] of Object.entries(collections)) {
    const list = Array.isArray(records) ? records : [];
    let toMigrate = 0;
    let alreadyScoped = 0;
    let missingOwnerId = 0;

    for (const rec of list) {
      const hasTenant = Boolean(rec.tenantId && String(rec.tenantId).trim());
      const hasCompany = Boolean(rec.companyId && String(rec.companyId).trim());
      if (hasTenant && hasCompany) {
        alreadyScoped += 1;
      } else {
        toMigrate += 1;
        if (!rec.ownerId) missingOwnerId += 1;
      }
    }

    if (missingOwnerId > 0) {
      warnings.push(`Collection "${name}" has ${missingOwnerId} record(s) without legacy ownerId.`);
    }
    summary[name] = { total: list.length, toMigrate, alreadyScoped, missingOwnerId };
    totalToMigrate += toMigrate;
  }

  const validationPassed = Boolean(
    opts.targetTenantId && opts.targetGroupId && opts.targetCompanyId
  );

  return {
    migrationId,
    mode: opts.mode || 'dry-run',
    targetTenantId: opts.targetTenantId,
    targetGroupId: opts.targetGroupId,
    targetCompanyId: opts.targetCompanyId,
    defaultBranchId: opts.defaultBranchId,
    collections: summary,
    totalToMigrate,
    warnings,
    validationPassed,
    createdAt: new Date().toISOString(),
  };
}

export function executeOwnerIdMigration(
  collections: Record<string, LegacyOwnerRecord[]>,
  opts: {
    targetTenantId: string;
    targetGroupId: string;
    targetCompanyId: string;
    defaultBranchId?: string;
  }
): {
  plan: MigrationPlanSummary;
  backup: MigrationBackupSnapshot;
  migrated: Record<string, LegacyOwnerRecord[]>;
  validationErrors: string[];
} {
  const plan = planOwnerIdToMultiCompanyMigration(collections, { ...opts, mode: 'apply' });
  const backup: MigrationBackupSnapshot = {
    backupId: `bkp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    migrationId: plan.migrationId,
    createdAt: new Date().toISOString(),
    originalData: JSON.parse(JSON.stringify(collections)) as Record<string, LegacyOwnerRecord[]>,
  };

  const migrated: Record<string, LegacyOwnerRecord[]> = {};
  const validationErrors: string[] = [];

  for (const [name, records] of Object.entries(collections)) {
    const list = Array.isArray(records) ? records : [];
    const nextList = list.map((rec) => {
      const hasTenant = Boolean(rec.tenantId && String(rec.tenantId).trim());
      const hasCompany = Boolean(rec.companyId && String(rec.companyId).trim());
      if (hasTenant && hasCompany) return { ...rec };
      return {
        ...rec,
        tenantId: rec.tenantId || opts.targetTenantId,
        groupId: rec.groupId || opts.targetGroupId,
        companyId: rec.companyId || opts.targetCompanyId,
        ...(opts.defaultBranchId && !rec.branchId ? { branchId: opts.defaultBranchId } : {}),
        legacyOwnerIdPreserved: rec.ownerId ?? null,
        migratedAt: plan.createdAt,
        migrationId: plan.migrationId,
      };
    });

    if (nextList.length !== list.length) {
      validationErrors.push(`Row count mismatch in "${name}": before=${list.length}, after=${nextList.length}`);
    }
    for (const r of nextList) {
      if (!r.tenantId || !r.companyId) {
        validationErrors.push(`Post-migration record missing tenantId/companyId in "${name}" (id=${r.id})`);
      }
    }
    migrated[name] = nextList;
  }

  return { plan, backup, migrated, validationErrors };
}

export function rollbackOwnerIdMigration(
  backup: MigrationBackupSnapshot
): { restored: Record<string, LegacyOwnerRecord[]>; restoredCounts: Record<string, number> } {
  const restored = JSON.parse(JSON.stringify(backup.originalData)) as Record<
    string,
    LegacyOwnerRecord[]
  >;
  const restoredCounts: Record<string, number> = {};
  for (const [k, v] of Object.entries(restored)) {
    restoredCounts[k] = Array.isArray(v) ? v.length : 0;
  }
  return { restored, restoredCounts };
}
