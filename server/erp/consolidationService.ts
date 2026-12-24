import { addMoney, createMoney, subtractMoney, type SupportedCurrency } from '../db/monetary.js';
import type { ErpTransactionStore } from './transactionalEngine.js';

export interface CompanyFinancialRollup {
  tenantId?: string;
  companyId: string;
  companyName: string;
  currency: SupportedCurrency;
  /** Parent ownership percentage (0..100, default 100). */
  ownershipPercent?: number;
  revenueMinor: string;
  cogsMinor: string;
  opexMinor: string;
  assetsMinor: string;
  liabilitiesMinor: string;
  equityMinor: string;
  operatingCashFlowMinor: string;
  budgetOpexMinor: string;
}

export interface IntercompanyEliminationItem {
  id: string;
  /** Shared reference linking seller/buyer legs (or AR/AP legs) of the same IC transaction. */
  transactionId?: string;
  periodCode?: string;
  fromCompanyId: string;
  toCompanyId: string;
  type: 'ic_sale' | 'ic_purchase' | 'ic_receivable' | 'ic_payable' | 'ic_service';
  amountMinor: string;
  settledAmountMinor?: string;
  unrealizedInventoryProfitMinor?: string;
  currency?: SupportedCurrency;
}

export interface MatchedIntercompanyPair {
  pairKey: string;
  category: 'revenue_cogs' | 'ar_ap';
  sellerCompanyId: string;
  buyerCompanyId: string;
  sellerLegIds: string[];
  buyerLegIds: string[];
  sellerAmountMinor: string;
  buyerAmountMinor: string;
  eliminatedAmountMinor: string;
  varianceMinor: string;
  partialSettlement: boolean;
}

export interface EliminationJournalEntry {
  id: string;
  pairKey: string;
  debitAccount: string;
  creditAccount: string;
  amountMinor: string;
  currency: SupportedCurrency;
  memo: string;
}

function convertMinorWithFx(
  amountMinor: string,
  fromCur: SupportedCurrency,
  toCur: SupportedCurrency,
  fxRates?: Record<string, number | string>
): string {
  if (fromCur === toCur) return createMoney(amountMinor, toCur).minorUnits;
  const directKey = `${fromCur}_${toCur}`;
  const rawRate = fxRates?.[directKey];
  if (rawRate === undefined || rawRate === null || rawRate === '') {
    throw new Error(`Currency mismatch (${fromCur} -> ${toCur}): approved FX rate '${directKey}' is required.`);
  }
  const rateNum = Number(rawRate);
  if (!Number.isFinite(rateNum) || rateNum <= 0) {
    throw new Error(`Invalid FX rate for ${directKey}: ${String(rawRate)}`);
  }
  // Convert using 10^8 fixed-point integer scaling to prevent floating-point drift.
  const SCALE = 100_000_000n;
  const scaledRate = BigInt(Math.round(rateNum * 100_000_000));
  const converted = (BigInt(amountMinor) * scaledRate) / SCALE;
  return converted.toString();
}

function normalizePairKey(item: IntercompanyEliminationItem, category: 'revenue_cogs' | 'ar_ap'): string | null {
  if (item.transactionId && item.transactionId.trim()) {
    const periodPrefix = item.periodCode ? `${item.periodCode}:` : '';
    return `${periodPrefix}${category}:tx:${item.transactionId.trim()}`;
  }
  // Never cross-match unrelated invoices between the same two companies without an explicit transactionId.
  return null;
}

/**
 * Pure exact-integer Group Consolidation Engine V2 (NON-STATUTORY MANAGEMENT REPORTING).
 * - Deduplicates duplicate entry IDs and matches IC sale/purchase & AR/AP pairs so a
 *   matched VND 100M sale + VND 100M purchase eliminates ONLY VND 100M (never VND 200M).
 * - Detects partial settlements and unmatched legs.
 * - Validates tenant/company ownership and rejects self-trading.
 * - Supports approved FX conversion using 10^8 fixed-point integer arithmetic.
 * - Generates balanced elimination journal entries and company contribution breakdown.
 */
export function buildManagementConsolidationReport(params: {
  tenantId: string;
  periodCode: string;
  reportingCurrency?: SupportedCurrency;
  companies: CompanyFinancialRollup[];
  eliminations: IntercompanyEliminationItem[];
  fxRates?: Record<string, number | string>;
  periodLocked?: boolean;
  approvalStatus?: 'draft' | 'pending_approval' | 'approved';
  approvedBy?: string;
  dataSource?: 'server_ledger' | 'validated_rollup_input';
}) {
  const cur: SupportedCurrency = params.reportingCurrency || 'VND';
  const companyIds = new Set<string>();

  let revenue = createMoney(0, cur);
  let cogs = createMoney(0, cur);
  let opex = createMoney(0, cur);
  let assets = createMoney(0, cur);
  let liabilities = createMoney(0, cur);
  let equity = createMoney(0, cur);
  let ocf = createMoney(0, cur);
  let budgetOpex = createMoney(0, cur);

  const normalizedCompanies: Array<{
    companyId: string;
    companyName: string;
    revenueMinor: string;
    netIncomeMinor: string;
    ownershipPercent: number;
    nciPercent: number;
    nciNetIncomeMinor: string;
  }> = [];

  for (const c of params.companies) {
    if (c.tenantId && c.tenantId !== params.tenantId) {
      throw new Error(`Tenant isolation violation: company ${c.companyId} does not belong to ${params.tenantId}.`);
    }
    if (companyIds.has(c.companyId)) {
      throw new Error(`Duplicate company rollup detected: ${c.companyId}.`);
    }
    companyIds.add(c.companyId);

    const ownershipPct = Math.max(0, Math.min(100, c.ownershipPercent ?? 100));
    const nciPct = Math.round((100 - ownershipPct) * 100) / 100;

    const revM = createMoney(convertMinorWithFx(c.revenueMinor, c.currency, cur, params.fxRates), cur);
    const cogsM = createMoney(convertMinorWithFx(c.cogsMinor, c.currency, cur, params.fxRates), cur);
    const opexM = createMoney(convertMinorWithFx(c.opexMinor, c.currency, cur, params.fxRates), cur);
    const assetsM = createMoney(convertMinorWithFx(c.assetsMinor, c.currency, cur, params.fxRates), cur);
    const liabM = createMoney(convertMinorWithFx(c.liabilitiesMinor, c.currency, cur, params.fxRates), cur);
    const eqM = createMoney(convertMinorWithFx(c.equityMinor, c.currency, cur, params.fxRates), cur);
    const ocfM = createMoney(convertMinorWithFx(c.operatingCashFlowMinor, c.currency, cur, params.fxRates), cur);
    const budM = createMoney(convertMinorWithFx(c.budgetOpexMinor, c.currency, cur, params.fxRates), cur);

    revenue = addMoney(revenue, revM);
    cogs = addMoney(cogs, cogsM);
    opex = addMoney(opex, opexM);
    assets = addMoney(assets, assetsM);
    liabilities = addMoney(liabilities, liabM);
    equity = addMoney(equity, eqM);
    ocf = addMoney(ocf, ocfM);
    budgetOpex = addMoney(budgetOpex, budM);

    const compNet = subtractMoney(subtractMoney(revM, cogsM), opexM);
    const nciNet = ((BigInt(compNet.minorUnits) * BigInt(Math.round(nciPct * 100))) / 10_000n).toString();
    normalizedCompanies.push({
      companyId: c.companyId,
      companyName: c.companyName,
      revenueMinor: revM.minorUnits,
      netIncomeMinor: compNet.minorUnits,
      ownershipPercent: ownershipPct,
      nciPercent: nciPct,
      nciNetIncomeMinor: nciNet,
    });
  }

  // Deduplicate by unique item ID and pair matching seller vs buyer legs.
  const seenIds = new Set<string>();
  const duplicatesSkipped: string[] = [];
  interface Bucket {
    category: 'revenue_cogs' | 'ar_ap';
    sellerCompanyId: string;
    buyerCompanyId: string;
    sellerIds: string[];
    buyerIds: string[];
    sellerTotal: bigint;
    buyerTotal: bigint;
  }
  const buckets = new Map<string, Bucket>();
  const unmatchedTransactions: Array<{ pairKey: string; category: string; sellerAmountMinor: string; buyerAmountMinor: string; reason: string }> = [];
  let unrealizedInventoryProfitBig = 0n;

  for (const e of params.eliminations) {
    if (!e.id || !e.id.trim()) {
      throw new Error('Every intercompany elimination item must carry a unique id.');
    }
    if (seenIds.has(e.id)) {
      duplicatesSkipped.push(e.id);
      continue;
    }
    seenIds.add(e.id);

    if (e.fromCompanyId === e.toCompanyId) {
      throw new Error(`Invalid self-trading intercompany entry ${e.id} on company ${e.fromCompanyId}.`);
    }
    if (companyIds.size > 0 && (!companyIds.has(e.fromCompanyId) || !companyIds.has(e.toCompanyId))) {
      throw new Error(`Intercompany entry ${e.id} references company outside consolidation scope.`);
    }

    const category: 'revenue_cogs' | 'ar_ap' =
      e.type === 'ic_sale' || e.type === 'ic_purchase' || e.type === 'ic_service' ? 'revenue_cogs' : 'ar_ap';
    const isSellerLeg = e.type === 'ic_sale' || e.type === 'ic_service' || e.type === 'ic_receivable';
    const itemCur = e.currency || cur;
    const rawAmount = BigInt(convertMinorWithFx(e.amountMinor, itemCur, cur, params.fxRates));
    const settled = e.settledAmountMinor
      ? BigInt(convertMinorWithFx(e.settledAmountMinor, itemCur, cur, params.fxRates))
      : 0n;
    const effectiveAmount = category === 'ar_ap' ? (rawAmount > settled ? rawAmount - settled : 0n) : rawAmount;
    if (effectiveAmount < 0n) {
      throw new Error(`Negative elimination amount rejected for entry ${e.id}.`);
    }
    if (e.periodCode && e.periodCode !== params.periodCode) {
      unmatchedTransactions.push({
        pairKey: `${e.periodCode}:${category}:${e.id}`,
        category,
        sellerAmountMinor: isSellerLeg ? effectiveAmount.toString() : '0',
        buyerAmountMinor: isSellerLeg ? '0' : effectiveAmount.toString(),
        reason: 'PERIOD_MISMATCH',
      });
      continue;
    }
    if (e.unrealizedInventoryProfitMinor) {
      unrealizedInventoryProfitBig += BigInt(convertMinorWithFx(e.unrealizedInventoryProfitMinor, itemCur, cur, params.fxRates));
    }

    const key = normalizePairKey(e, category);
    if (!key) {
      unmatchedTransactions.push({
        pairKey: `${category}:unmatched:${e.id}`,
        category,
        sellerAmountMinor: isSellerLeg ? effectiveAmount.toString() : '0',
        buyerAmountMinor: isSellerLeg ? '0' : effectiveAmount.toString(),
        reason: 'MISSING_TRANSACTION_ID',
      });
      continue;
    }

    const existing = buckets.get(key) || {
      category,
      sellerCompanyId: isSellerLeg ? e.fromCompanyId : e.toCompanyId,
      buyerCompanyId: isSellerLeg ? e.toCompanyId : e.fromCompanyId,
      sellerIds: [],
      buyerIds: [],
      sellerTotal: 0n,
      buyerTotal: 0n,
    };

    if (isSellerLeg) {
      existing.sellerIds.push(e.id);
      existing.sellerTotal += effectiveAmount;
    } else {
      existing.buyerIds.push(e.id);
      existing.buyerTotal += effectiveAmount;
    }
    buckets.set(key, existing);
  }

  let eliminatedRevenueBig = 0n;
  let eliminatedArApBig = 0n;
  const matchedPairs: MatchedIntercompanyPair[] = [];
  const eliminationEntries: EliminationJournalEntry[] = [];

  for (const [pairKey, b] of buckets.entries()) {
    const hasSeller = b.sellerIds.length > 0;
    const hasBuyer = b.buyerIds.length > 0;
    if (!hasSeller || !hasBuyer) {
      unmatchedTransactions.push({
        pairKey,
        category: b.category,
        sellerAmountMinor: b.sellerTotal.toString(),
        buyerAmountMinor: b.buyerTotal.toString(),
        reason: !hasSeller ? 'MISSING_SELLER_LEG' : 'MISSING_BUYER_LEG',
      });
      continue;
    }

    // Key correctness fix: matched 100M sale + 100M purchase eliminates ONLY min(100M, 100M) = 100M!
    const elim = b.sellerTotal <= b.buyerTotal ? b.sellerTotal : b.buyerTotal;
    const variance = b.sellerTotal >= b.buyerTotal ? b.sellerTotal - b.buyerTotal : b.buyerTotal - b.sellerTotal;

    if (b.category === 'revenue_cogs') eliminatedRevenueBig += elim;
    else eliminatedArApBig += elim;

    matchedPairs.push({
      pairKey,
      category: b.category,
      sellerCompanyId: b.sellerCompanyId,
      buyerCompanyId: b.buyerCompanyId,
      sellerLegIds: b.sellerIds,
      buyerLegIds: b.buyerIds,
      sellerAmountMinor: b.sellerTotal.toString(),
      buyerAmountMinor: b.buyerTotal.toString(),
      eliminatedAmountMinor: elim.toString(),
      varianceMinor: variance.toString(),
      partialSettlement: variance > 0n,
    });

    if (elim > 0n) {
      eliminationEntries.push({
        id: `elim_${pairKey.replace(/[^a-zA-Z0-9_-]/g, '_')}`,
        pairKey,
        debitAccount: b.category === 'revenue_cogs' ? '511-IC' : '331-IC',
        creditAccount: b.category === 'revenue_cogs' ? '632-IC' : '131-IC',
        amountMinor: elim.toString(),
        currency: cur,
        memo:
          b.category === 'revenue_cogs'
            ? `Loại trừ doanh thu/giá vốn nội bộ ${b.sellerCompanyId} -> ${b.buyerCompanyId}`
            : `Loại trừ công nợ nội bộ 131/331 ${b.sellerCompanyId} <-> ${b.buyerCompanyId}`,
      });
    }
  }

  const eliminatedRevenue = createMoney(eliminatedRevenueBig, cur);
  const eliminatedArAp = createMoney(eliminatedArApBig, cur);
  const netRevenue = subtractMoney(revenue, eliminatedRevenue);
  const netCogs = subtractMoney(cogs, eliminatedRevenue);
  const grossProfit = subtractMoney(netRevenue, netCogs);
  const netIncome = subtractMoney(grossProfit, opex);
  const netAssets = subtractMoney(assets, eliminatedArAp);
  const netLiabilities = subtractMoney(liabilities, eliminatedArAp);
  const opexVariance = subtractMoney(budgetOpex, opex);
  const balanceSheetDelta = subtractMoney(netAssets, addMoney(netLiabilities, equity));
  const grossRevBig = BigInt(revenue.minorUnits);

  return {
    tenantId: params.tenantId,
    periodCode: params.periodCode,
    reportingCurrency: cur,
    dataSource: params.dataSource || 'validated_rollup_input',
    periodLocked: Boolean(params.periodLocked),
    approvalStatus: params.approvalStatus || 'draft',
    approvedBy: params.approvedBy || null,
    basis: 'MANAGEMENT_AGGREGATION' as const,
    statutoryCompliant: false,
    disclaimer: 'Báo cáo tổng hợp quản trị nội bộ (chưa kiểm định VAS/TT200/TT133 pháp định).',
    pnl: {
      grossRevenueMinor: revenue.minorUnits,
      eliminatedIntercompanyRevenueMinor: eliminatedRevenue.minorUnits,
      consolidatedRevenueMinor: netRevenue.minorUnits,
      consolidatedCogsMinor: netCogs.minorUnits,
      grossProfitMinor: grossProfit.minorUnits,
      opexMinor: opex.minorUnits,
      netIncomeMinor: netIncome.minorUnits,
    },
    balanceSheet: {
      assetsMinor: netAssets.minorUnits,
      liabilitiesMinor: netLiabilities.minorUnits,
      equityMinor: equity.minorUnits,
      eliminatedArApMinor: eliminatedArAp.minorUnits,
      balanced: balanceSheetDelta.minorUnits === '0',
      deltaMinor: balanceSheetDelta.minorUnits,
    },
    cashFlow: {
      operatingCashFlowMinor: ocf.minorUnits,
    },
    budgetVsActual: {
      budgetOpexMinor: budgetOpex.minorUnits,
      actualOpexMinor: opex.minorUnits,
      varianceMinor: opexVariance.minorUnits,
      overBudget: BigInt(opexVariance.minorUnits) < 0n,
    },
    intercompanyReconciliation: {
      matchedPairs,
      unmatchedTransactions,
      duplicatesSkipped,
      eliminationEntries,
      totalEliminatedRevenueMinor: eliminatedRevenue.minorUnits,
      totalEliminatedArApMinor: eliminatedArAp.minorUnits,
      unrealizedInventoryProfitMinor: unrealizedInventoryProfitBig.toString(),
    },
    nciSummary: {
      totalNciNetIncomeMinor: normalizedCompanies
        .reduce((acc, c) => acc + BigInt(c.nciNetIncomeMinor), 0n)
        .toString(),
      parentAttributableNetIncomeMinor: (
        BigInt(netIncome.minorUnits) -
        normalizedCompanies.reduce((acc, c) => acc + BigInt(c.nciNetIncomeMinor), 0n)
      ).toString(),
    },
    companyContribution: normalizedCompanies.map((c) => ({
      ...c,
      revenueSharePercent: grossRevBig > 0n ? Number((BigInt(c.revenueMinor) * 10_000n) / grossRevBig) / 100 : 0,
    })),
    drillDownCompanies: normalizedCompanies.map((c) => ({
      companyId: c.companyId,
      companyName: c.companyName,
      revenueMinor: c.revenueMinor,
    })),
    auditTrail: {
      generatedAt: new Date().toISOString(),
      algorithmVersion: 'consolidation-v2.17.0',
      inputCompanyCount: params.companies.length,
      inputEliminationCount: params.eliminations.length,
      matchedPairCount: matchedPairs.length,
      unmatchedCount: unmatchedTransactions.length,
      duplicatesSkippedCount: duplicatesSkipped.length,
    },
  };
}

/**
 * Builds trusted company financial rollups directly from the authoritative server journal store
 * so management consolidation does not blindly depend on unverified client totals.
 */
export function deriveRollupsFromTransactionStore(
  store: ErpTransactionStore,
  tenantId: string,
  periodCode: string,
  companyMap: Array<{ companyId: string; companyName: string; currency?: SupportedCurrency }>
): CompanyFinancialRollup[] {
  return companyMap.map(({ companyId, companyName, currency = 'VND' }) => {
    let rev = 0n;
    let cogs = 0n;
    let opex = 0n;
    let assets = 0n;
    let liabilities = 0n;
    let equity = 0n;
    let ocf = 0n;

    for (const j of store.journals) {
      if (j.tenantId !== tenantId || j.companyId !== companyId) continue;
      if (j.periodCode !== periodCode) continue;
      for (const l of j.lines) {
        const d = BigInt(l.debitMinor);
        const c = BigInt(l.creditMinor);
        const code = l.accountCode;
        if (code.startsWith('511')) rev += c - d;
        else if (code.startsWith('632')) cogs += d - c;
        else if (code.startsWith('642') || code.startsWith('641')) opex += d - c;
        else if (code.startsWith('1')) assets += d - c;
        else if (code.startsWith('3')) liabilities += c - d;
        else if (code.startsWith('4')) equity += c - d;
        if (code.startsWith('111') || code.startsWith('112')) ocf += d - c;
      }
    }

    return {
      tenantId,
      companyId,
      companyName,
      currency,
      revenueMinor: rev.toString(),
      cogsMinor: cogs.toString(),
      opexMinor: opex.toString(),
      assetsMinor: assets.toString(),
      liabilitiesMinor: liabilities.toString(),
      equityMinor: equity.toString(),
      operatingCashFlowMinor: ocf.toString(),
      budgetOpexMinor: '0',
    };
  });
}
