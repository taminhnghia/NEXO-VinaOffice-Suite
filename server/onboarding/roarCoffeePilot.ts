import * as XLSX from '../../src/utils/nexoSpreadsheetEngine.js';
import {
  computeTrialBalance,
  createEmptyErpTransactionStore,
  postBalancedJournalEntry,
  reserveOrDeductStock,
  validateThreeWayMatch,
} from '../erp/transactionalEngine.js';
import { reconcileFinancialLedger } from '../persistence/reconciliationService.js';

export const ROAR_COFFEE_CHANNELS = ['GT', 'MT', 'HORECA', 'B2B', 'ECOMMERCE', 'DIRECT_WEB'] as const;
export type RoarCoffeeChannel = (typeof ROAR_COFFEE_CHANNELS)[number];

export interface RoarCoffeeSheetSchema {
  sheet: string;
  labelVi: string;
  uniqueKey?: string;
  requiredColumns: string[];
  columns: string[];
}

export const ROAR_COFFEE_IMPORT_SCHEMAS: RoarCoffeeSheetSchema[] = [
  {
    sheet: 'raw_materials',
    labelVi: 'Nguyên liệu cà phê nhân xanh',
    uniqueKey: 'sku',
    requiredColumns: ['sku', 'name', 'uom'],
    columns: ['sku', 'name', 'uom', 'origin', 'lot_tracking', 'min_stock', 'status'],
  },
  {
    sheet: 'products_variants',
    labelVi: 'Thành phẩm cà phê rang xay & biến thể',
    uniqueKey: 'sku',
    requiredColumns: ['sku', 'name', 'uom'],
    columns: ['sku', 'parent_sku', 'name', 'variant', 'uom', 'shelf_life_days', 'tax_rate'],
  },
  {
    sheet: 'roasting_bom',
    labelVi: 'Định mức BOM rang xay & tỷ lệ thu hồi',
    uniqueKey: 'bom_code',
    requiredColumns: ['bom_code', 'finished_sku', 'component_sku', 'qty_per_batch'],
    columns: ['bom_code', 'finished_sku', 'component_sku', 'qty_per_batch', 'expected_yield_pct', 'effective_date'],
  },
  {
    sheet: 'packaging',
    labelVi: 'Bao bì & vật tư đóng gói',
    uniqueKey: 'pack_sku',
    requiredColumns: ['pack_sku', 'material_type', 'uom'],
    columns: ['pack_sku', 'material_type', 'net_weight_g', 'uom', 'supplier_code'],
  },
  {
    sheet: 'warehouses',
    labelVi: 'Kho bãi & kiểm soát FEFO',
    uniqueKey: 'warehouse_code',
    requiredColumns: ['warehouse_code', 'name', 'type'],
    columns: ['warehouse_code', 'name', 'branch_code', 'type', 'fefo_enabled'],
  },
  {
    sheet: 'price_lists',
    labelVi: 'Bảng giá sỉ/lẻ theo kênh (GT/MT/Horeca/B2B/Ecom)',
    requiredColumns: ['list_code', 'channel', 'sku', 'unit_price'],
    columns: ['list_code', 'channel', 'sku', 'currency', 'unit_price', 'effective_from'],
  },
  {
    sheet: 'distributors',
    labelVi: 'Nhà phân phối & hạn mức công nợ',
    uniqueKey: 'partner_code',
    requiredColumns: ['partner_code', 'legal_name', 'channel'],
    columns: ['partner_code', 'legal_name', 'tax_code', 'region', 'channel', 'credit_limit'],
  },
  {
    sheet: 'aop_budgets',
    labelVi: 'Ngân sách AOP & trung tâm chi phí',
    requiredColumns: ['fiscal_year', 'month', 'cost_center_code', 'account_code', 'budget_amount'],
    columns: ['fiscal_year', 'month', 'cost_center_code', 'account_code', 'budget_amount', 'approved_by'],
  },
  {
    sheet: 'sales_targets',
    labelVi: 'Chỉ tiêu doanh số & chiết khấu thương mại',
    requiredColumns: ['period_code', 'channel', 'target_revenue_vnd'],
    columns: ['period_code', 'channel', 'region', 'target_revenue_vnd', 'max_trade_discount_pct', 'owner_code'],
  },
  {
    sheet: 'qc_standards',
    labelVi: 'Tiêu chuẩn QC (ẩm độ, rang, cảm quan)',
    uniqueKey: 'spec_code',
    requiredColumns: ['spec_code', 'sku', 'parameter_name'],
    columns: ['spec_code', 'sku', 'parameter_name', 'min_value', 'max_value', 'unit', 'mandatory'],
  },
];

/**
 * Generates a real downloadable multi-sheet XLSX workbook containing ONLY headers
 * and empty rows (zero fake financial data, autoSeed: false).
 */
export function buildRoarCoffeeTemplateWorkbookBuffer(): Buffer {
  const wb = XLSX.utils.book_new();
  const guideRows = [
    ['NEXO Business OS V2.20.0 — ROAR Coffee FMCG Pilot Import Template'],
    ['Contains Financial Data', 'NO (EMPTY SCHEMA ONLY)'],
    ['Auto-Seed Enabled', 'FALSE'],
    ['Supported Channels', ROAR_COFFEE_CHANNELS.join(', ')],
    ['Note', 'Fill real approved master data starting on row 2 of each sheet. Keep row 1 column headers unchanged.'],
  ];
  const guideWs = XLSX.utils.aoa_to_sheet(guideRows);
  XLSX.utils.book_append_sheet(wb, guideWs, 'README');

  for (const s of ROAR_COFFEE_IMPORT_SCHEMAS) {
    const ws = XLSX.utils.aoa_to_sheet([s.columns]);
    XLSX.utils.book_append_sheet(wb, ws, s.sheet.slice(0, 31));
  }
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

export interface RoarImportRowError {
  sheet: string;
  rowIndex: number;
  code: 'MISSING_REQUIRED_FIELD' | 'DUPLICATE_KEY' | 'INVALID_CHANNEL' | 'INVALID_NUMBER';
  field: string;
  message: string;
}

export function validateRoarCoffeeImportRows(
  sheetName: string,
  rows: Array<Record<string, unknown>>
): {
  ok: boolean;
  sheet: string;
  totalRows: number;
  validRows: number;
  duplicateCount: number;
  errors: RoarImportRowError[];
} {
  const schema = ROAR_COFFEE_IMPORT_SCHEMAS.find((s) => s.sheet === sheetName);
  if (!schema) {
    return {
      ok: false,
      sheet: sheetName,
      totalRows: Array.isArray(rows) ? rows.length : 0,
      validRows: 0,
      duplicateCount: 0,
      errors: [
        {
          sheet: sheetName,
          rowIndex: 0,
          code: 'MISSING_REQUIRED_FIELD',
          field: 'sheet',
          message: `Sheet '${sheetName}' không thuộc lược đồ ROAR Coffee FMCG.`,
        },
      ],
    };
  }

  const seenKeys = new Set<string>();
  const errors: RoarImportRowError[] = [];
  let validRows = 0;
  let duplicateCount = 0;

  rows.forEach((row, idx) => {
    const rowNumber = idx + 2;
    let rowOk = true;

    for (const reqCol of schema.requiredColumns) {
      const val = row[reqCol];
      if (val === undefined || val === null || String(val).trim() === '') {
        rowOk = false;
        errors.push({
          sheet: sheetName,
          rowIndex: rowNumber,
          code: 'MISSING_REQUIRED_FIELD',
          field: reqCol,
          message: `Thiếu trường bắt buộc '${reqCol}' tại dòng ${rowNumber}.`,
        });
      }
    }

    if (schema.uniqueKey) {
      const keyVal = String(row[schema.uniqueKey] ?? '').trim().toUpperCase();
      if (keyVal) {
        if (seenKeys.has(keyVal)) {
          rowOk = false;
          duplicateCount += 1;
          errors.push({
            sheet: sheetName,
            rowIndex: rowNumber,
            code: 'DUPLICATE_KEY',
            field: schema.uniqueKey,
            message: `Trùng khóa '${schema.uniqueKey}=${keyVal}' tại dòng ${rowNumber}.`,
          });
        } else {
          seenKeys.add(keyVal);
        }
      }
    }

    if ('channel' in row && row.channel !== undefined && String(row.channel).trim() !== '') {
      const ch = String(row.channel).trim().toUpperCase();
      if (!ROAR_COFFEE_CHANNELS.includes(ch as RoarCoffeeChannel)) {
        rowOk = false;
        errors.push({
          sheet: sheetName,
          rowIndex: rowNumber,
          code: 'INVALID_CHANNEL',
          field: 'channel',
          message: `Kênh '${ch}' không hợp lệ (chỉ chấp nhận: ${ROAR_COFFEE_CHANNELS.join(', ')}).`,
        });
      }
    }

    for (const numCol of ['unit_price', 'budget_amount', 'qty_per_batch', 'target_revenue_vnd', 'credit_limit']) {
      if (numCol in row && row[numCol] !== undefined && String(row[numCol]).trim() !== '') {
        const n = Number(row[numCol]);
        if (!Number.isFinite(n) || n < 0) {
          rowOk = false;
          errors.push({
            sheet: sheetName,
            rowIndex: rowNumber,
            code: 'INVALID_NUMBER',
            field: numCol,
            message: `Giá trị số '${numCol}' không hợp lệ tại dòng ${rowNumber}.`,
          });
        }
      }
    }

    if (rowOk) validRows += 1;
  });

  return {
    ok: errors.length === 0,
    sheet: sheetName,
    totalRows: rows.length,
    validRows,
    duplicateCount,
    errors,
  };
}

/**
 * Isolated end-to-end ROAR Coffee controlled pilot scenario (in-memory ONLY, never writes to production DB):
 * PO -> GRN (FEFO lot) -> Raw Material Inventory -> Roasting Batch -> Packaging -> Finished Goods
 * -> Sales Order -> Delivery -> Receivable (131) -> Payment (112) -> Management Reporting & Reconciliation.
 */
export function runRoarCoffeeControlledScenario(params?: {
  tenantId?: string;
  companyId?: string;
  periodCode?: string;
}) {
  const tenantId = params?.tenantId || 'tn_roar_pilot_dryrun';
  const companyId = params?.companyId || 'cmp_roar_dryrun';
  const periodCode = params?.periodCode || '2026-12';
  const store = createEmptyErpTransactionStore();

  // 1. Purchase Order & 3-Way Match (100 kg Arabica green beans @ 180,000 VND/kg = 18,000,000 VND)
  const rawQtyKg = 100;
  const rawUnitCostVnd = 180_000;
  const rawTotalVnd = rawQtyKg * rawUnitCostVnd; // 18,000,000
  const poMatch = validateThreeWayMatch({
    poQty: rawQtyKg,
    grnQty: rawQtyKg,
    invoiceQty: rawQtyKg,
    poUnitPriceMinor: rawUnitCostVnd,
    invoiceUnitPriceMinor: rawUnitCostVnd,
    currency: 'VND',
  });

  // 2. Goods Receipt into Raw Material Inventory (FEFO Lot)
  const rawBalAfterGrn = reserveOrDeductStock(store, {
    tenantId,
    companyId,
    warehouseId: 'wh_raw_hcm',
    sku: 'RAW-ARABICA-DL',
    lotCode: 'LOT-RAW-202612-01',
    qty: rawQtyKg,
    mode: 'receive',
    refDocId: 'GRN-ROAR-001',
  });
  postBalancedJournalEntry(store, {
    tenantId,
    companyId,
    periodCode,
    sourceModule: 'purchasing',
    sourceDocId: 'GRN-ROAR-001',
    currency: 'VND',
    idempotencyKey: 'roar-grn-001',
    actorId: 'pilot_dryrun',
    lines: [
      { accountCode: '152', accountName: 'Nguyên liệu cà phê nhân xanh', debitMinor: rawTotalVnd, creditMinor: 0 },
      { accountCode: '331', accountName: 'Phải trả NCC', debitMinor: 0, creditMinor: rawTotalVnd },
    ],
  });

  // 3. Roasting Batch (100 kg green -> 80 kg roasted yield 80% + 2,000,000 VND packaging/roast overhead)
  const rawIssued = reserveOrDeductStock(store, {
    tenantId,
    companyId,
    warehouseId: 'wh_raw_hcm',
    sku: 'RAW-ARABICA-DL',
    lotCode: 'LOT-RAW-202612-01',
    qty: rawQtyKg,
    mode: 'deduct',
    refDocId: 'ROAST-BATCH-001',
  });
  const roastOverheadVnd = 2_000_000;
  const fgPacks = 320; // 80 kg = 320 packs x 250g
  const totalFgCostVnd = rawTotalVnd + roastOverheadVnd; // 20,000,000 -> 62,500 VND / pack
  const fgBalAfterProd = reserveOrDeductStock(store, {
    tenantId,
    companyId,
    warehouseId: 'wh_fg_hcm',
    sku: 'FG-ROAR-ARB-250G',
    lotCode: 'LOT-FG-202612-01',
    qty: fgPacks,
    mode: 'receive',
    refDocId: 'PACK-001',
  });
  postBalancedJournalEntry(store, {
    tenantId,
    companyId,
    periodCode,
    sourceModule: 'manufacturing',
    sourceDocId: 'ROAST-BATCH-001',
    currency: 'VND',
    idempotencyKey: 'roar-roast-001',
    actorId: 'pilot_dryrun',
    lines: [
      { accountCode: '155', accountName: 'Thành phẩm cà phê rang xay', debitMinor: totalFgCostVnd, creditMinor: 0 },
      { accountCode: '152', accountName: 'Xuất nguyên liệu nhân xanh', debitMinor: 0, creditMinor: rawTotalVnd },
      { accountCode: '154', accountName: 'Chi phí rang & bao bì', debitMinor: 0, creditMinor: roastOverheadVnd },
    ],
  });

  // 4. Sales Order -> Reserve -> Delivery (200 packs @ 120,000 VND = 24,000,000 VND wholesale B2B)
  const soldPacks = 200;
  const unitSaleVnd = 120_000;
  const revenueVnd = soldPacks * unitSaleVnd; // 24,000,000
  const cogsVnd = soldPacks * (totalFgCostVnd / fgPacks); // 12,500,000
  reserveOrDeductStock(store, {
    tenantId,
    companyId,
    warehouseId: 'wh_fg_hcm',
    sku: 'FG-ROAR-ARB-250G',
    lotCode: 'LOT-FG-202612-01',
    qty: soldPacks,
    mode: 'reserve',
    refDocId: 'SO-ROAR-001',
  });
  const fgBalAfterDelivery = reserveOrDeductStock(store, {
    tenantId,
    companyId,
    warehouseId: 'wh_fg_hcm',
    sku: 'FG-ROAR-ARB-250G',
    lotCode: 'LOT-FG-202612-01',
    qty: soldPacks,
    mode: 'deduct',
    refDocId: 'DEL-ROAR-001',
  });

  // 5. Receivable (131) + COGS (632)
  postBalancedJournalEntry(store, {
    tenantId,
    companyId,
    periodCode,
    sourceModule: 'sales',
    sourceDocId: 'DEL-ROAR-001',
    currency: 'VND',
    idempotencyKey: 'roar-so-rev-001',
    actorId: 'pilot_dryrun',
    lines: [
      { accountCode: '131', accountName: 'Phải thu khách hàng NPP', debitMinor: revenueVnd, creditMinor: 0 },
      { accountCode: '511', accountName: 'Doanh thu bán cà phê', debitMinor: 0, creditMinor: revenueVnd },
    ],
  });
  postBalancedJournalEntry(store, {
    tenantId,
    companyId,
    periodCode,
    sourceModule: 'sales',
    sourceDocId: 'DEL-ROAR-001',
    currency: 'VND',
    idempotencyKey: 'roar-so-cogs-001',
    actorId: 'pilot_dryrun',
    lines: [
      { accountCode: '632', accountName: 'Giá vốn hàng bán', debitMinor: cogsVnd, creditMinor: 0 },
      { accountCode: '155', accountName: 'Xuất kho thành phẩm', debitMinor: 0, creditMinor: cogsVnd },
    ],
  });

  // 6. Payment received (Bank 112 clears Receivable 131)
  postBalancedJournalEntry(store, {
    tenantId,
    companyId,
    periodCode,
    sourceModule: 'finance',
    sourceDocId: 'PAY-ROAR-001',
    currency: 'VND',
    idempotencyKey: 'roar-pay-001',
    actorId: 'pilot_dryrun',
    lines: [
      { accountCode: '112', accountName: 'Tiền gửi ngân hàng', debitMinor: revenueVnd, creditMinor: 0 },
      { accountCode: '131', accountName: 'Thu hồi công nợ 131', debitMinor: 0, creditMinor: revenueVnd },
    ],
  });

  const tb = computeTrialBalance(store, tenantId, companyId, periodCode);
  const reconciliation = reconcileFinancialLedger(store, tenantId, companyId, periodCode);
  const grossProfitVnd = revenueVnd - cogsVnd;
  const grossMarginPct = Number(((grossProfitVnd / revenueVnd) * 100).toFixed(2));

  return {
    ok: reconciliation.ok && poMatch.matched && tb.balanced,
    isolated: true,
    persistedToProduction: false,
    scenario: 'PO -> GRN -> Raw Inventory -> Roasting Batch -> Packaging -> FG -> SO -> Delivery -> AR 131 -> Payment 112 -> P&L',
    steps: {
      threeWayMatch: poMatch,
      rawStockAfterGrn: rawBalAfterGrn.qtyOnHand,
      rawStockAfterRoast: rawIssued.qtyOnHand,
      fgProducedPacks: fgBalAfterProd.qtyOnHand,
      fgRemainingPacks: fgBalAfterDelivery.qtyOnHand,
      journalEntriesPosted: store.journals.length,
    },
    managementReporting: {
      periodCode,
      currency: 'VND',
      revenueVnd,
      cogsVnd,
      grossProfitVnd,
      grossMarginPct,
      endingInventoryPacks: fgBalAfterDelivery.qtyOnHand,
      endingInventoryValueVnd: totalFgCostVnd - cogsVnd,
      endingReceivable131Vnd: 0,
      cashCollected112Vnd: revenueVnd,
      workingCapitalNetCashVnd: revenueVnd,
    },
    reconciliation,
    trialBalance: tb,
  };
}

export const ROAR_AOP_2027_TARGETS = [30_000_000_000, 40_000_000_000, 50_000_000_000] as const;
export type RoarAop2027TargetVnd = (typeof ROAR_AOP_2027_TARGETS)[number];

export interface RoarAop2027ScenarioResult {
  ok: true;
  fiscalYear: 2027;
  scenarioType: 'BUDGET_PLANNING_ONLY';
  isActualData: false;
  currency: 'VND';
  revenueTargetVnd: number;
  cogsPercent: number;
  grossMarginPercent: number;
  annualCogsBudgetVnd: number;
  annualGrossProfitTargetVnd: number;
  opexEnvelopePercent: number;
  annualOpexEnvelopeVnd: number;
  ebitdaTargetVnd: number;
  estimatedWorkingCapitalVnd: number;
  monthlySchedule: Array<{
    month: number;
    revenueTargetVnd: number;
    cogsBudgetVnd: number;
    grossProfitTargetVnd: number;
    opexBudgetVnd: number;
    operatingCashflowPlanVnd: number;
  }>;
  channelMixTargets: Array<{
    channel: RoarCoffeeChannel;
    sharePercent: number;
    annualTargetVnd: number;
  }>;
  productFamilyTargets: Array<{
    familyId: 'roasted_coffee_bean' | 'salt_coffee' | 'instant_coffee' | 'three_in_one' | 'nutritional_products';
    labelVi: string;
    sharePercent: number;
    annualTargetVnd: number;
    isPlanningAssumptionOnly: true;
    approvalStatus: 'CONFIGURABLE_PROPOSAL';
    isConfirmedBusinessRule: false;
  }>;
  configurableProposals: {
    commissionRatePercent: number;
    commissionRuleConfirmed: false;
    productMixConfirmed: false;
    approvalStatus: 'CONFIGURABLE_PROPOSAL';
  };
  noticeVi: string;
}

/**
 * Computes AOP 2027 planning-only scenarios (30B / 40B / 50B VND, configurable COGS 40–55%).
 * Strictly marked `isActualData: false` — never mixed with actual accounting records.
 * Product mix & commission rates are explicitly marked as configurable proposals until approved.
 */
export function buildRoarCoffeeAop2027Scenarios(params?: {
  revenueTargetVnd?: number;
  cogsPercent?: number;
  opexPercent?: number;
  workingCapitalDays?: number;
  commissionRatePercent?: number;
  productFamilyShares?: Partial<
    Record<'roasted_coffee_bean' | 'salt_coffee' | 'instant_coffee' | 'three_in_one' | 'nutritional_products', number>
  >;
}): RoarAop2027ScenarioResult {
  const requestedTarget = Number(params?.revenueTargetVnd ?? 40_000_000_000);
  const revenueTargetVnd = ROAR_AOP_2027_TARGETS.includes(requestedTarget as RoarAop2027TargetVnd)
    ? requestedTarget
    : 40_000_000_000;
  const rawCogs = Number(params?.cogsPercent ?? 48);
  const cogsPercent = Number.isFinite(rawCogs) ? Math.min(55, Math.max(40, Math.round(rawCogs * 10) / 10)) : 48;
  const rawOpex = Number(params?.opexPercent ?? 28);
  const opexEnvelopePercent = Number.isFinite(rawOpex) ? Math.min(45, Math.max(15, Math.round(rawOpex * 10) / 10)) : 28;
  const wcDays = Math.min(120, Math.max(15, Math.round(Number(params?.workingCapitalDays ?? 45))));

  const grossMarginPercent = Math.round((100 - cogsPercent) * 10) / 10;
  const annualCogsBudgetVnd = Math.round((revenueTargetVnd * cogsPercent) / 100);
  const annualGrossProfitTargetVnd = revenueTargetVnd - annualCogsBudgetVnd;
  const annualOpexEnvelopeVnd = Math.round((revenueTargetVnd * opexEnvelopePercent) / 100);
  const ebitdaTargetVnd = annualGrossProfitTargetVnd - annualOpexEnvelopeVnd;
  const estimatedWorkingCapitalVnd = Math.round((annualCogsBudgetVnd * wcDays) / 365);

  // Balanced FMCG seasonality weights summing strictly to 100
  const weights = [7, 6, 8, 8, 8, 8, 8, 9, 9, 9, 10, 10];
  let revAllocated = 0;
  const monthlySchedule = weights.map((w, idx) => {
    const rev = idx === 11 ? revenueTargetVnd - revAllocated : Math.round((revenueTargetVnd * w) / 100);
    revAllocated += rev;
    const cogs = Math.round((rev * cogsPercent) / 100);
    const gp = rev - cogs;
    const opex = Math.round((rev * opexEnvelopePercent) / 100);
    return {
      month: idx + 1,
      revenueTargetVnd: rev,
      cogsBudgetVnd: cogs,
      grossProfitTargetVnd: gp,
      opexBudgetVnd: opex,
      operatingCashflowPlanVnd: gp - opex,
    };
  });

  const shares: Array<[RoarCoffeeChannel, number]> = [
    ['GT', 30],
    ['MT', 20],
    ['HORECA', 18],
    ['B2B', 14],
    ['ECOMMERCE', 12],
    ['DIRECT_WEB', 6],
  ];
  const channelMixTargets = shares.map(([channel, sharePercent]) => ({
    channel,
    sharePercent,
    annualTargetVnd: Math.round((revenueTargetVnd * sharePercent) / 100),
  }));

  // MEGA 790 & 1230 product-family planning mix — explicitly CONFIGURABLE_PROPOSAL (not confirmed business rules)
  const defaultFamilyShares = {
    roasted_coffee_bean: 15,
    salt_coffee: 2,
    instant_coffee: 30,
    three_in_one: 35,
    nutritional_products: 18,
  };
  const custom = params?.productFamilyShares;
  let effectiveShares = defaultFamilyShares;
  if (custom && typeof custom === 'object') {
    const candidate = {
      roasted_coffee_bean: Number(custom.roasted_coffee_bean ?? defaultFamilyShares.roasted_coffee_bean),
      salt_coffee: Number(custom.salt_coffee ?? defaultFamilyShares.salt_coffee),
      instant_coffee: Number(custom.instant_coffee ?? defaultFamilyShares.instant_coffee),
      three_in_one: Number(custom.three_in_one ?? defaultFamilyShares.three_in_one),
      nutritional_products: Number(custom.nutritional_products ?? defaultFamilyShares.nutritional_products),
    };
    const values = Object.values(candidate);
    const total = values.reduce((a, b) => a + b, 0);
    if (values.every((v) => Number.isFinite(v) && v >= 0 && v <= 100) && Math.abs(total - 100) < 0.001) {
      effectiveShares = candidate;
    }
  }

  const rawComm = Number(params?.commissionRatePercent ?? 5);
  const commissionRatePercent = Number.isFinite(rawComm) ? Math.min(30, Math.max(0, Math.round(rawComm * 10) / 10)) : 5;

  const productFamilyTargets: RoarAop2027ScenarioResult['productFamilyTargets'] = [
    {
      familyId: 'roasted_coffee_bean',
      labelVi: 'Cà phê hạt rang xay (Roasted Coffee Beans)',
      sharePercent: effectiveShares.roasted_coffee_bean,
      annualTargetVnd: Math.round((revenueTargetVnd * effectiveShares.roasted_coffee_bean) / 100),
      isPlanningAssumptionOnly: true,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
      isConfirmedBusinessRule: false,
    },
    {
      familyId: 'salt_coffee',
      labelVi: 'Cà phê muối (Salt Coffee)',
      sharePercent: effectiveShares.salt_coffee,
      annualTargetVnd: Math.round((revenueTargetVnd * effectiveShares.salt_coffee) / 100),
      isPlanningAssumptionOnly: true,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
      isConfirmedBusinessRule: false,
    },
    {
      familyId: 'instant_coffee',
      labelVi: 'Cà phê hòa tan (Instant Coffee)',
      sharePercent: effectiveShares.instant_coffee,
      annualTargetVnd: Math.round((revenueTargetVnd * effectiveShares.instant_coffee) / 100),
      isPlanningAssumptionOnly: true,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
      isConfirmedBusinessRule: false,
    },
    {
      familyId: 'three_in_one',
      labelVi: 'Cà phê 3-in-1',
      sharePercent: effectiveShares.three_in_one,
      annualTargetVnd: Math.round((revenueTargetVnd * effectiveShares.three_in_one) / 100),
      isPlanningAssumptionOnly: true,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
      isConfirmedBusinessRule: false,
    },
    {
      familyId: 'nutritional_products',
      labelVi: 'Sản phẩm dinh dưỡng (Nutritional Products)',
      sharePercent: effectiveShares.nutritional_products,
      annualTargetVnd: Math.round((revenueTargetVnd * effectiveShares.nutritional_products) / 100),
      isPlanningAssumptionOnly: true,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
      isConfirmedBusinessRule: false,
    },
  ];

  return {
    ok: true,
    fiscalYear: 2027,
    scenarioType: 'BUDGET_PLANNING_ONLY',
    isActualData: false,
    currency: 'VND',
    revenueTargetVnd,
    cogsPercent,
    grossMarginPercent,
    annualCogsBudgetVnd,
    annualGrossProfitTargetVnd,
    opexEnvelopePercent,
    annualOpexEnvelopeVnd,
    ebitdaTargetVnd,
    estimatedWorkingCapitalVnd,
    monthlySchedule,
    channelMixTargets,
    productFamilyTargets,
    configurableProposals: {
      commissionRatePercent,
      commissionRuleConfirmed: false,
      productMixConfirmed: false,
      approvalStatus: 'CONFIGURABLE_PROPOSAL',
    },
    noticeVi:
      'Đây là kịch bản ngân sách kế hoạch AOP 2027 (chỉ dùng lập mục tiêu, không phải số liệu thực tế đã hạch toán). Tỷ trọng sản phẩm & tỷ lệ hoa hồng là đề xuất có thể cấu hình, chưa phải quy tắc nghiệp vụ đã phê duyệt.',
  };
}

export interface RoarActualVsBudgetReport {
  ok: true;
  fiscalYear: 2027;
  mixedData: false;
  hasActualTransactions: boolean;
  currency: 'VND';
  budget: {
    revenueTargetVnd: number;
    cogsBudgetVnd: number;
    grossProfitTargetVnd: number;
    opexEnvelopeVnd: number;
    cogsPercent: number;
  };
  actuals: {
    revenueVnd: number;
    cogsVnd: number;
    grossProfitVnd: number;
    opexVnd: number;
  };
  variance: {
    revenueVarianceVnd: number;
    cogsVarianceVnd: number;
    grossProfitVarianceVnd: number;
    opexVarianceVnd: number;
  };
  noticeVi: string;
}

/**
 * Compares posted real ledger totals against AOP 2027 planning targets.
 * Forecast/budget and posted actuals are strictly isolated (`mixedData: false`).
 */
export function buildRoarCoffeeActualVsBudgetReport(params: {
  revenueTargetVnd?: number;
  cogsPercent?: number;
  opexPercent?: number;
  actualRevenueVnd?: number;
  actualCogsVnd?: number;
  actualOpexVnd?: number;
  actualTransactionCount?: number;
}): RoarActualVsBudgetReport {
  const budgetScenario = buildRoarCoffeeAop2027Scenarios({
    revenueTargetVnd: params.revenueTargetVnd,
    cogsPercent: params.cogsPercent,
    opexPercent: params.opexPercent,
  });
  const actualRevenueVnd = Math.max(0, Math.round(Number(params.actualRevenueVnd ?? 0)));
  const actualCogsVnd = Math.max(0, Math.round(Number(params.actualCogsVnd ?? 0)));
  const actualOpexVnd = Math.max(0, Math.round(Number(params.actualOpexVnd ?? 0)));
  const actualGrossProfitVnd = actualRevenueVnd - actualCogsVnd;
  const hasActualTransactions =
    Number(params.actualTransactionCount ?? 0) > 0 ||
    actualRevenueVnd > 0 ||
    actualCogsVnd > 0 ||
    actualOpexVnd > 0;

  return {
    ok: true,
    fiscalYear: 2027,
    mixedData: false,
    hasActualTransactions,
    currency: 'VND',
    budget: {
      revenueTargetVnd: budgetScenario.revenueTargetVnd,
      cogsBudgetVnd: budgetScenario.annualCogsBudgetVnd,
      grossProfitTargetVnd: budgetScenario.annualGrossProfitTargetVnd,
      opexEnvelopeVnd: budgetScenario.annualOpexEnvelopeVnd,
      cogsPercent: budgetScenario.cogsPercent,
    },
    actuals: {
      revenueVnd: actualRevenueVnd,
      cogsVnd: actualCogsVnd,
      grossProfitVnd: actualGrossProfitVnd,
      opexVnd: actualOpexVnd,
    },
    variance: {
      revenueVarianceVnd: actualRevenueVnd - budgetScenario.revenueTargetVnd,
      cogsVarianceVnd: actualCogsVnd - budgetScenario.annualCogsBudgetVnd,
      grossProfitVarianceVnd: actualGrossProfitVnd - budgetScenario.annualGrossProfitTargetVnd,
      opexVarianceVnd: actualOpexVnd - budgetScenario.annualOpexEnvelopeVnd,
    },
    noticeVi: hasActualTransactions
      ? 'Báo cáo tách biệt tuyệt đối giữa số liệu đã hạch toán (actuals) và kế hoạch AOP 2027 (budget).'
      : 'Chưa có bút toán thực tế phát sinh; cột actuals giữ đúng 0đ và không trộn số liệu kế hoạch AOP 2027.',
  };
}

