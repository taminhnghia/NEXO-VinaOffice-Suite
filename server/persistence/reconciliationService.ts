import type { ErpTransactionStore, StockBalanceRecord } from '../erp/transactionalEngine.js';
import {
  createBackupManifest,
  previewBackupRestore,
  RECOVERY_OBJECTIVES,
  type EncryptedBackupEnvelope,
} from './backupService.js';

export interface InventoryMovementRecord {
  id: string;
  tenantId: string;
  companyId: string;
  warehouseId: string;
  sku: string;
  lotCode?: string;
  direction: 'in' | 'out';
  qty: number;
  refDocId: string;
  recordedAt: string;
}

export interface FinancialReconciliationReport {
  ok: boolean;
  checkedAt: string;
  tenantId: string;
  companyId: string;
  periodCode?: string;
  totalEntries: number;
  postedCount: number;
  reversedCount: number;
  totalDebitMinor: string;
  totalCreditMinor: string;
  deltaMinor: string;
  unbalancedEntries: string[];
  duplicateIdempotencyKeys: string[];
  issues: string[];
}

export interface InventoryReconciliationReport {
  ok: boolean;
  checkedAt: string;
  tenantId: string;
  companyId: string;
  totalBalanceRows: number;
  negativeStockKeys: string[];
  overReservedKeys: string[];
  ledgerDriftRows: Array<{
    key: string;
    balanceQty: number;
    movementNetQty: number;
    delta: number;
  }>;
  issues: string[];
}

export function reconcileFinancialLedger(
  store: ErpTransactionStore,
  tenantId: string,
  companyId: string,
  periodCode?: string
): FinancialReconciliationReport {
  const entries = store.journals.filter(
    (j) =>
      j.tenantId === tenantId &&
      j.companyId === companyId &&
      (!periodCode || j.periodCode === periodCode)
  );

  let totalDebit = 0n;
  let totalCredit = 0n;
  let postedCount = 0;
  let reversedCount = 0;
  const unbalancedEntries: string[] = [];
  const seenIdem = new Set<string>();
  const duplicateIdempotencyKeys: string[] = [];

  for (const j of entries) {
    if (j.status === 'reversed') reversedCount += 1;
    else postedCount += 1;

    if (seenIdem.has(j.idempotencyKey)) {
      duplicateIdempotencyKeys.push(j.idempotencyKey);
    } else {
      seenIdem.add(j.idempotencyKey);
    }

    let entryD = 0n;
    let entryC = 0n;
    for (const l of j.lines) {
      entryD += BigInt(l.debitMinor);
      entryC += BigInt(l.creditMinor);
    }
    if (entryD !== entryC) {
      unbalancedEntries.push(j.entryCode);
    }
    totalDebit += entryD;
    totalCredit += entryC;
  }

  const delta = totalDebit - totalCredit;
  const issues: string[] = [];
  if (delta !== 0n) issues.push(`Trial balance mismatch: delta=${delta.toString()} minor units.`);
  if (unbalancedEntries.length > 0) issues.push(`Unbalanced entries: ${unbalancedEntries.join(', ')}.`);
  if (duplicateIdempotencyKeys.length > 0) {
    issues.push(`Duplicate idempotency keys detected: ${duplicateIdempotencyKeys.join(', ')}.`);
  }

  return {
    ok: issues.length === 0,
    checkedAt: new Date().toISOString(),
    tenantId,
    companyId,
    periodCode,
    totalEntries: entries.length,
    postedCount,
    reversedCount,
    totalDebitMinor: totalDebit.toString(),
    totalCreditMinor: totalCredit.toString(),
    deltaMinor: delta.toString(),
    unbalancedEntries,
    duplicateIdempotencyKeys,
    issues,
  };
}

export function reconcileInventoryLedger(
  balances: StockBalanceRecord[],
  movements: InventoryMovementRecord[],
  tenantId: string,
  companyId: string
): InventoryReconciliationReport {
  const scopedBalances = balances.filter((b) => b.tenantId === tenantId && b.companyId === companyId);
  const scopedMovements = movements.filter((m) => m.tenantId === tenantId && m.companyId === companyId);

  const keyOf = (warehouseId: string, sku: string, lotCode?: string) =>
    `${warehouseId}::${sku}::${lotCode || 'DEFAULT'}`;

  const movementNet = new Map<string, number>();
  for (const m of scopedMovements) {
    const k = keyOf(m.warehouseId, m.sku, m.lotCode);
    const delta = m.direction === 'in' ? m.qty : -m.qty;
    movementNet.set(k, (movementNet.get(k) || 0) + delta);
  }

  const negativeStockKeys: string[] = [];
  const overReservedKeys: string[] = [];
  const ledgerDriftRows: InventoryReconciliationReport['ledgerDriftRows'] = [];
  const issues: string[] = [];

  for (const b of scopedBalances) {
    const k = keyOf(b.warehouseId, b.sku, b.lotCode);
    if (!b.allowNegativeInventory && b.qtyOnHand < 0) {
      negativeStockKeys.push(k);
      issues.push(`Negative stock detected for ${k}: ${b.qtyOnHand}.`);
    }
    if (b.qtyReserved > b.qtyOnHand) {
      overReservedKeys.push(k);
      issues.push(`Over-reserved stock for ${k}: reserved=${b.qtyReserved} > onHand=${b.qtyOnHand}.`);
    }
    if (movementNet.has(k)) {
      const expected = movementNet.get(k)!;
      const diff = Number((b.qtyOnHand - expected).toFixed(6));
      if (Math.abs(diff) > 1e-6) {
        ledgerDriftRows.push({
          key: k,
          balanceQty: b.qtyOnHand,
          movementNetQty: expected,
          delta: diff,
        });
        issues.push(`Inventory drift for ${k}: balance=${b.qtyOnHand}, movements=${expected}, delta=${diff}.`);
      }
    }
  }

  return {
    ok: issues.length === 0,
    checkedAt: new Date().toISOString(),
    tenantId,
    companyId,
    totalBalanceRows: scopedBalances.length,
    negativeStockKeys,
    overReservedKeys,
    ledgerDriftRows,
    issues,
  };
}

export function evaluateBackupRetention(
  backups: Array<{ id: string; createdAt: string; retentionDays: number }>,
  nowMs = Date.now()
) {
  const expiredIds: string[] = [];
  const activeIds: string[] = [];
  for (const b of backups) {
    const createdMs = Date.parse(b.createdAt);
    const maxAgeMs = Math.max(7, Math.min(3650, b.retentionDays)) * 86_400_000;
    if (Number.isFinite(createdMs) && nowMs - createdMs > maxAgeMs) {
      expiredIds.push(b.id);
    } else {
      activeIds.push(b.id);
    }
  }
  return {
    total: backups.length,
    activeCount: activeIds.length,
    expiredCount: expiredIds.length,
    expiredIds,
    policy: RECOVERY_OBJECTIVES,
  };
}

export function verifyDisasterRecoveryDrill(
  envelope: EncryptedBackupEnvelope,
  secret: string
) {
  const manifest = createBackupManifest(envelope);
  const preview = previewBackupRestore(envelope, secret);
  return {
    ok: preview.ok && preview.checksumVerified,
    drillMode: 'isolated_in_memory_dry_run' as const,
    productionTouched: false,
    rpoTargetMinutes: RECOVERY_OBJECTIVES.rpoTargetMinutes,
    rtoTargetMinutes: RECOVERY_OBJECTIVES.rtoTargetMinutes,
    manifest,
    preview,
    verifiedAt: new Date().toISOString(),
  };
}
