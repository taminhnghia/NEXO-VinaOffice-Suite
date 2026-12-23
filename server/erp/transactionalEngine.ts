import crypto from 'crypto';
import { addMoney, createMoney, moneyEquals, sumMoney, type SupportedCurrency } from '../db/monetary.js';

export interface JournalLineInput {
  accountCode: string;
  accountName?: string;
  debitMinor: number | string | bigint;
  creditMinor: number | string | bigint;
}

export interface PostedJournalEntry {
  id: string;
  tenantId: string;
  companyId: string;
  periodCode: string;
  entryCode: string;
  sourceModule: 'sales' | 'purchasing' | 'manufacturing' | 'payroll' | 'finance' | 'intercompany' | 'reversal';
  sourceDocId?: string;
  currency: SupportedCurrency;
  lines: Array<{ accountCode: string; accountName?: string; debitMinor: string; creditMinor: string }>;
  totalDebitMinor: string;
  totalCreditMinor: string;
  status: 'posted' | 'reversed';
  reversalOfId?: string;
  reversedById?: string;
  idempotencyKey: string;
  createdBy: string;
  postedAt: string;
}

export interface StockBalanceRecord {
  tenantId: string;
  companyId: string;
  warehouseId: string;
  sku: string;
  lotCode: string;
  qtyOnHand: number;
  qtyReserved: number;
  allowNegativeInventory: boolean;
  revision: number;
}

export interface ErpTransactionStore {
  journals: PostedJournalEntry[];
  closedPeriods: Array<{ tenantId: string; companyId: string; periodCode: string; closedBy: string; closedAt: string }>;
  stockBalances: StockBalanceRecord[];
  processedIdempotencyKeys: Record<string, { entryId: string; postedAt: string }>;
  reservations: Array<{ id: string; tenantId: string; companyId: string; warehouseId: string; sku: string; lotCode: string; qty: number; refDocId: string; status: 'reserved' | 'fulfilled' | 'released'; createdAt: string }>;
}

export function createEmptyErpTransactionStore(): ErpTransactionStore {
  return {
    journals: [],
    closedPeriods: [],
    stockBalances: [],
    processedIdempotencyKeys: {},
    reservations: [],
  };
}

export class ErpTransactionError extends Error {
  readonly status: number;
  readonly code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function isPeriodClosed(store: ErpTransactionStore, tenantId: string, companyId: string, periodCode: string): boolean {
  return store.closedPeriods.some(
    (p) => p.tenantId === tenantId && p.companyId === companyId && p.periodCode === periodCode
  );
}

/**
 * Exact integer double-entry journal posting with:
 * - Closed accounting period guard
 * - Duplicate-posting idempotency guard
 * - Strict Debit === Credit verification (zero floating-point math)
 * - Append-only immutable posting history
 */
export function postBalancedJournalEntry(
  store: ErpTransactionStore,
  params: {
    tenantId: string;
    companyId: string;
    periodCode: string;
    sourceModule: PostedJournalEntry['sourceModule'];
    sourceDocId?: string;
    currency?: SupportedCurrency;
    lines: JournalLineInput[];
    idempotencyKey: string;
    actorId: string;
    reversalOfId?: string;
  }
): { entry: PostedJournalEntry; duplicate: boolean } {
  const currency: SupportedCurrency = params.currency || 'VND';
  const scopedIdemKey = `${params.tenantId}:${params.companyId}:${params.idempotencyKey}`;

  if (!params.idempotencyKey || params.idempotencyKey.trim().length < 4) {
    throw new ErpTransactionError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Bắt buộc cung cấp idempotencyKey (>= 4 ký tự) khi ghi sổ.');
  }
  const existing = store.processedIdempotencyKeys[scopedIdemKey];
  if (existing) {
    const found = store.journals.find((j) => j.id === existing.entryId);
    if (found) {
      throw new ErpTransactionError(409, 'DUPLICATE_POSTING_BLOCKED', `Bút toán trùng khóa chống ghi lặp (${params.idempotencyKey}) -> ${found.entryCode}.`);
    }
  }

  if (isPeriodClosed(store, params.tenantId, params.companyId, params.periodCode)) {
    throw new ErpTransactionError(409, 'ACCOUNTING_PERIOD_CLOSED', `Kỳ kế toán ${params.periodCode} đã khóa sổ. Hãy mở kỳ hoặc hạch toán vào kỳ đang mở.`);
  }

  if (!Array.isArray(params.lines) || params.lines.length < 2) {
    throw new ErpTransactionError(400, 'INVALID_JOURNAL_LINES', 'Bút toán kép phải có ít nhất 2 dòng tài khoản.');
  }

  const debits = [];
  const credits = [];
  const normalizedLines: PostedJournalEntry['lines'] = [];

  for (const line of params.lines) {
    if (!line.accountCode || !/^[0-9A-Za-z._-]{2,20}$/.test(line.accountCode.trim())) {
      throw new ErpTransactionError(400, 'INVALID_ACCOUNT_CODE', `Mã tài khoản không hợp lệ: ${line.accountCode}`);
    }
    const d = createMoney(line.debitMinor ?? 0, currency);
    const c = createMoney(line.creditMinor ?? 0, currency);
    if (BigInt(d.minorUnits) < 0n || BigInt(c.minorUnits) < 0n) {
      throw new ErpTransactionError(400, 'NEGATIVE_JOURNAL_LINE', 'Số tiền Nợ/Có không được âm.');
    }
    if ((BigInt(d.minorUnits) > 0n && BigInt(c.minorUnits) > 0n) || (BigInt(d.minorUnits) === 0n && BigInt(c.minorUnits) === 0n)) {
      throw new ErpTransactionError(400, 'INVALID_DEBIT_CREDIT_SIDE', `Dòng tài khoản ${line.accountCode} phải chỉ có Nợ hoặc chỉ có Có.`);
    }
    debits.push(d);
    credits.push(c);
    normalizedLines.push({
      accountCode: line.accountCode.trim(),
      accountName: line.accountName,
      debitMinor: d.minorUnits,
      creditMinor: c.minorUnits,
    });
  }

  const totalDebit = sumMoney(debits, currency);
  const totalCredit = sumMoney(credits, currency);
  if (!moneyEquals(totalDebit, totalCredit)) {
    throw new ErpTransactionError(
      400,
      'UNBALANCED_JOURNAL',
      `Bút toán mất cân đối: Tổng Nợ ${totalDebit.minorUnits} != Tổng Có ${totalCredit.minorUnits} (${currency}).`
    );
  }

  const now = new Date().toISOString();
  const id = `je_${crypto.randomBytes(6).toString('hex')}`;
  const entryCode = `BT-${params.periodCode.replace(/[^0-9]/g, '')}-${String(store.journals.length + 1).padStart(5, '0')}`;
  const entry: PostedJournalEntry = {
    id,
    tenantId: params.tenantId,
    companyId: params.companyId,
    periodCode: params.periodCode,
    entryCode,
    sourceModule: params.sourceModule,
    sourceDocId: params.sourceDocId,
    currency,
    lines: normalizedLines,
    totalDebitMinor: totalDebit.minorUnits,
    totalCreditMinor: totalCredit.minorUnits,
    status: 'posted',
    reversalOfId: params.reversalOfId,
    idempotencyKey: params.idempotencyKey,
    createdBy: params.actorId,
    postedAt: now,
  };

  store.journals.unshift(entry);
  store.processedIdempotencyKeys[scopedIdemKey] = { entryId: id, postedAt: now };
  return { entry, duplicate: false };
}

/**
 * Immutable reversal: never deletes or edits original posted journal entry.
 */
export function reverseJournalEntry(
  store: ErpTransactionStore,
  params: {
    tenantId: string;
    companyId: string;
    originalEntryId: string;
    reversalPeriodCode: string;
    idempotencyKey: string;
    actorId: string;
  }
): PostedJournalEntry {
  const original = store.journals.find(
    (j) => j.id === params.originalEntryId && j.tenantId === params.tenantId && j.companyId === params.companyId
  );
  if (!original) {
    throw new ErpTransactionError(404, 'JOURNAL_NOT_FOUND', 'Không tìm thấy bút toán gốc trong phạm vi pháp nhân.');
  }
  if (original.status === 'reversed') {
    throw new ErpTransactionError(409, 'ALREADY_REVERSED', 'Bút toán gốc đã được đảo trước đó.');
  }
  const swappedLines: JournalLineInput[] = original.lines.map((l) => ({
    accountCode: l.accountCode,
    accountName: l.accountName,
    debitMinor: l.creditMinor,
    creditMinor: l.debitMinor,
  }));
  const { entry: reversal } = postBalancedJournalEntry(store, {
    tenantId: params.tenantId,
    companyId: params.companyId,
    periodCode: params.reversalPeriodCode,
    sourceModule: 'reversal',
    sourceDocId: original.id,
    currency: original.currency,
    lines: swappedLines,
    idempotencyKey: params.idempotencyKey,
    actorId: params.actorId,
    reversalOfId: original.id,
  });
  original.status = 'reversed';
  original.reversedById = reversal.id;
  return reversal;
}

export function computeTrialBalance(store: ErpTransactionStore, tenantId: string, companyId: string, periodCode?: string) {
  const byAccount = new Map<string, { debit: bigint; credit: bigint }>();
  let totalDebit = 0n;
  let totalCredit = 0n;
  for (const j of store.journals) {
    if (j.tenantId !== tenantId || j.companyId !== companyId) continue;
    if (periodCode && j.periodCode !== periodCode) continue;
    for (const l of j.lines) {
      const cur = byAccount.get(l.accountCode) || { debit: 0n, credit: 0n };
      const d = BigInt(l.debitMinor);
      const c = BigInt(l.creditMinor);
      cur.debit += d;
      cur.credit += c;
      totalDebit += d;
      totalCredit += c;
      byAccount.set(l.accountCode, cur);
    }
  }
  return {
    balanced: totalDebit === totalCredit,
    totalDebitMinor: totalDebit.toString(),
    totalCreditMinor: totalCredit.toString(),
    accounts: [...byAccount.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([accountCode, v]) => ({
        accountCode,
        debitMinor: v.debit.toString(),
        creditMinor: v.credit.toString(),
        netMinor: (v.debit - v.credit).toString(),
      })),
  };
}

export function reserveOrDeductStock(
  store: ErpTransactionStore,
  params: {
    tenantId: string;
    companyId: string;
    warehouseId: string;
    sku: string;
    lotCode?: string;
    qty: number;
    mode: 'reserve' | 'deduct' | 'receive';
    refDocId: string;
  }
): StockBalanceRecord {
  if (!Number.isFinite(params.qty) || params.qty <= 0) {
    throw new ErpTransactionError(400, 'INVALID_QUANTITY', 'Số lượng tồn kho phải > 0.');
  }
  const lotCode = params.lotCode || 'DEFAULT';
  let bal = store.stockBalances.find(
    (b) =>
      b.tenantId === params.tenantId &&
      b.companyId === params.companyId &&
      b.warehouseId === params.warehouseId &&
      b.sku === params.sku &&
      b.lotCode === lotCode
  );
  if (!bal) {
    bal = {
      tenantId: params.tenantId,
      companyId: params.companyId,
      warehouseId: params.warehouseId,
      sku: params.sku,
      lotCode,
      qtyOnHand: 0,
      qtyReserved: 0,
      allowNegativeInventory: false,
      revision: 0,
    };
    store.stockBalances.push(bal);
  }

  if (params.mode === 'receive') {
    bal.qtyOnHand += params.qty;
  } else if (params.mode === 'reserve') {
    const available = bal.qtyOnHand - bal.qtyReserved;
    if (!bal.allowNegativeInventory && available < params.qty) {
      throw new ErpTransactionError(
        409,
        'INSUFFICIENT_AVAILABLE_STOCK',
        `Không đủ tồn khả dụng cho ${params.sku}: còn ${available}, cần giữ ${params.qty}.`
      );
    }
    bal.qtyReserved += params.qty;
    store.reservations.unshift({
      id: `res_${crypto.randomBytes(5).toString('hex')}`,
      tenantId: params.tenantId,
      companyId: params.companyId,
      warehouseId: params.warehouseId,
      sku: params.sku,
      lotCode,
      qty: params.qty,
      refDocId: params.refDocId,
      status: 'reserved',
      createdAt: new Date().toISOString(),
    });
  } else {
    const after = bal.qtyOnHand - params.qty;
    if (!bal.allowNegativeInventory && after < 0) {
      throw new ErpTransactionError(
        409,
        'NEGATIVE_STOCK_BLOCKED',
        `Chính sách kho cấm xuất âm cho ${params.sku}: tồn hiện tại ${bal.qtyOnHand}, yêu cầu xuất ${params.qty}.`
      );
    }
    bal.qtyOnHand = after;
    if (bal.qtyReserved > 0) {
      bal.qtyReserved = Math.max(0, bal.qtyReserved - params.qty);
    }
  }
  bal.revision += 1;
  return { ...bal };
}

export function validateThreeWayMatch(params: {
  poQty: number;
  grnQty: number;
  invoiceQty: number;
  poUnitPriceMinor: string | number | bigint;
  invoiceUnitPriceMinor: string | number | bigint;
  currency?: SupportedCurrency;
  qtyTolerance?: number;
}) {
  const currency = params.currency || 'VND';
  const tol = Math.max(0, params.qtyTolerance ?? 0);
  const poPrice = createMoney(params.poUnitPriceMinor, currency);
  const invPrice = createMoney(params.invoiceUnitPriceMinor, currency);
  const qtyVariance = params.invoiceQty - params.grnQty;
  const priceMatched = moneyEquals(poPrice, invPrice);
  const qtyMatched = Math.abs(qtyVariance) <= tol && params.grnQty <= params.poQty + tol;
  const totalPoLine = addMoney(createMoney(0, currency), createMoney(BigInt(poPrice.minorUnits) * BigInt(Math.round(params.grnQty)), currency));

  return {
    matched: priceMatched && qtyMatched,
    qtyMatched,
    priceMatched,
    qtyVariance,
    priceVarianceMinor: (BigInt(invPrice.minorUnits) - BigInt(poPrice.minorUnits)).toString(),
    grnValueMinor: totalPoLine.minorUnits,
    currency,
    status: priceMatched && qtyMatched ? 'MATCHED' : 'HOLD_VARIANCE',
  };
}
