import { addMoney, createMoney, subtractMoney, type SupportedCurrency } from '../db/monetary.js';

export interface CompanyFinancialRollup {
  companyId: string;
  companyName: string;
  currency: SupportedCurrency;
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
  fromCompanyId: string;
  toCompanyId: string;
  type: 'ic_sale' | 'ic_purchase' | 'ic_receivable' | 'ic_payable';
  amountMinor: string;
}

/**
 * Pure exact-integer Group Consolidation engine (NON-STATUTORY MANAGEMENT REPORTING).
 * Computes consolidated P&L, Balance Sheet, Operating Cash Flow, Budget vs Actual,
 * and applies intercompany elimination entries without floating-point drift.
 */
export function buildManagementConsolidationReport(params: {
  tenantId: string;
  periodCode: string;
  reportingCurrency?: SupportedCurrency;
  companies: CompanyFinancialRollup[];
  eliminations: IntercompanyEliminationItem[];
}) {
  const cur: SupportedCurrency = params.reportingCurrency || 'VND';
  let revenue = createMoney(0, cur);
  let cogs = createMoney(0, cur);
  let opex = createMoney(0, cur);
  let assets = createMoney(0, cur);
  let liabilities = createMoney(0, cur);
  let equity = createMoney(0, cur);
  let ocf = createMoney(0, cur);
  let budgetOpex = createMoney(0, cur);

  for (const c of params.companies) {
    if (c.currency !== cur) {
      throw new Error(`Currency mismatch for ${c.companyId}: convert to ${cur} using configured FX rate table first.`);
    }
    revenue = addMoney(revenue, createMoney(c.revenueMinor, cur));
    cogs = addMoney(cogs, createMoney(c.cogsMinor, cur));
    opex = addMoney(opex, createMoney(c.opexMinor, cur));
    assets = addMoney(assets, createMoney(c.assetsMinor, cur));
    liabilities = addMoney(liabilities, createMoney(c.liabilitiesMinor, cur));
    equity = addMoney(equity, createMoney(c.equityMinor, cur));
    ocf = addMoney(ocf, createMoney(c.operatingCashFlowMinor, cur));
    budgetOpex = addMoney(budgetOpex, createMoney(c.budgetOpexMinor, cur));
  }

  let eliminatedRevenue = createMoney(0, cur);
  let eliminatedArAp = createMoney(0, cur);
  for (const e of params.eliminations) {
    const amt = createMoney(e.amountMinor, cur);
    if (e.type === 'ic_sale' || e.type === 'ic_purchase') {
      eliminatedRevenue = addMoney(eliminatedRevenue, amt);
    } else {
      eliminatedArAp = addMoney(eliminatedArAp, amt);
    }
  }

  const netRevenue = subtractMoney(revenue, eliminatedRevenue);
  const netCogs = subtractMoney(cogs, eliminatedRevenue);
  const grossProfit = subtractMoney(netRevenue, netCogs);
  const netIncome = subtractMoney(grossProfit, opex);
  const netAssets = subtractMoney(assets, eliminatedArAp);
  const netLiabilities = subtractMoney(liabilities, eliminatedArAp);
  const opexVariance = subtractMoney(budgetOpex, opex);
  const balanceSheetDelta = subtractMoney(netAssets, addMoney(netLiabilities, equity));

  return {
    tenantId: params.tenantId,
    periodCode: params.periodCode,
    reportingCurrency: cur,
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
    drillDownCompanies: params.companies.map((c) => ({ companyId: c.companyId, companyName: c.companyName, revenueMinor: c.revenueMinor })),
  };
}
