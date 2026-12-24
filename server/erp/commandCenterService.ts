import type { ErpTransactionStore } from './transactionalEngine.js';

export type ExecutiveCockpitId =
  | 'ceo'
  | 'cfo'
  | 'coo'
  | 'sales_director'
  | 'hr_director'
  | 'manufacturing'
  | 'supply_chain'
  | 'marketing'
  | 'group_management';

export interface ExecutiveCockpitSummary {
  id: ExecutiveCockpitId;
  titleVi: string;
  roleOwner: string;
  primaryKpis: string[];
  drillDownPath: string[];
  hasActualData: boolean;
  recordCount: number;
  metrics: Record<string, number | string | null>;
  emptyStateMessageVi?: string;
}

export interface CommandCenter360Snapshot {
  ok: true;
  version: 'v1';
  tenantId: string;
  companyId?: string;
  periodCode?: string;
  dataSource: 'authorized_server_ledger';
  fabricatedMetricsIncluded: false;
  drillDownHierarchy: ['group', 'company', 'branch', 'department', 'product', 'transaction'];
  totals: {
    authorizedJournalEntries: number;
    authorizedStockRecords: number;
    activeCompaniesInScope: number;
  };
  cockpits: ExecutiveCockpitSummary[];
  generatedAt: string;
}

const COCKPIT_BLUEPRINTS: Array<{
  id: ExecutiveCockpitId;
  titleVi: string;
  roleOwner: string;
  primaryKpis: string[];
  sourceModules?: string[];
}> = [
  {
    id: 'ceo',
    titleVi: 'CEO Cockpit — Điều hành Toàn diện',
    roleOwner: 'Tổng Giám đốc (CEO)',
    primaryKpis: ['revenueVnd', 'grossMarginPct', 'operatingCashflowVnd', 'activeCompanies'],
  },
  {
    id: 'cfo',
    titleVi: 'CFO Cockpit — Tài chính & Kiểm soát Ngân sách',
    roleOwner: 'Giám đốc Tài chính (CFO)',
    primaryKpis: ['cashBalance111_112Vnd', 'receivables131Vnd', 'payables331Vnd', 'balancedEntriesCount'],
    sourceModules: ['finance', 'accounting'],
  },
  {
    id: 'coo',
    titleVi: 'COO Cockpit — Vận hành & SLA Nội bộ',
    roleOwner: 'Giám đốc Vận hành (COO)',
    primaryKpis: ['journalEntriesCount', 'stockSkusTracked', 'closedPeriodsCount'],
  },
  {
    id: 'sales_director',
    titleVi: 'Sales Director — Doanh thu & Kênh Phân phối',
    roleOwner: 'Giám đốc Kinh doanh',
    primaryKpis: ['salesEntriesCount', 'recognizedRevenue511Vnd', 'receivables131Vnd'],
    sourceModules: ['sales'],
  },
  {
    id: 'hr_director',
    titleVi: 'HR Director — Nhân sự & Quỹ lương',
    roleOwner: 'Giám đốc Nhân sự',
    primaryKpis: ['payrollEntriesCount', 'payrollAccrued334Vnd'],
    sourceModules: ['hr', 'payroll'],
  },
  {
    id: 'manufacturing',
    titleVi: 'Manufacturing Cockpit — Sản xuất & Rang xay BOM',
    roleOwner: 'Giám đốc Sản xuất',
    primaryKpis: ['manufacturingEntriesCount', 'wipBalance154Vnd', 'finishedGoods155Vnd'],
    sourceModules: ['manufacturing'],
  },
  {
    id: 'supply_chain',
    titleVi: 'Supply Chain — Mua hàng, Kho FEFO & NCC',
    roleOwner: 'Giám đốc Chuỗi cung ứng',
    primaryKpis: ['purchasingEntriesCount', 'trackedStockBalances', 'totalQtyOnHand'],
    sourceModules: ['purchasing', 'inventory'],
  },
  {
    id: 'marketing',
    titleVi: 'Marketing Cockpit — Chiến dịch & Chi phí Thương mại',
    roleOwner: 'Giám đốc Marketing',
    primaryKpis: ['marketingEntriesCount', 'sellingExpense641Vnd'],
    sourceModules: ['marketing'],
  },
  {
    id: 'group_management',
    titleVi: 'Group Management — Điều phối Đa Pháp nhân',
    roleOwner: 'Ban Lãnh đạo Tập đoàn',
    primaryKpis: ['activeCompanies', 'intercompanyEntriesCount', 'totalJournals'],
  },
];

function sumAccountBalance(
  journals: ErpTransactionStore['journals'],
  prefixes: string[],
  side: 'debit' | 'credit'
): number {
  let total = 0;
  for (const j of journals) {
    for (const line of j.lines) {
      if (prefixes.some((p) => line.accountCode.startsWith(p))) {
        const debit = Number(line.debitMinor || 0);
        const credit = Number(line.creditMinor || 0);
        total += side === 'debit' ? debit - credit : credit - debit;
      }
    }
  }
  return total;
}

/**
 * Builds the 9-cockpit Command Center 360 snapshot strictly from authorized server ledger records.
 * Returns explicit empty states (`hasActualData: false`) when no real transactions exist — ZERO fabricated metrics.
 */
export function buildCommandCenter360Snapshot(params: {
  store: ErpTransactionStore;
  tenantId: string;
  companyId?: string;
  periodCode?: string;
  activeCompaniesInScope: number;
}): CommandCenter360Snapshot {
  const { store, tenantId, companyId, periodCode, activeCompaniesInScope } = params;
  const scopedJournals = store.journals.filter(
    (j) =>
      j.tenantId === tenantId &&
      (!companyId || j.companyId === companyId) &&
      (!periodCode || j.periodCode === periodCode)
  );
  const scopedStock = store.stockBalances.filter(
    (s) => s.tenantId === tenantId && (!companyId || s.companyId === companyId)
  );
  const totalQtyOnHand = scopedStock.reduce((acc, s) => acc + Number(s.qtyOnHand || 0), 0);

  const revenue511 = sumAccountBalance(scopedJournals, ['511'], 'credit');
  const cogs632 = sumAccountBalance(scopedJournals, ['632'], 'debit');
  const cash111_112 = sumAccountBalance(scopedJournals, ['111', '112'], 'debit');
  const ar131 = sumAccountBalance(scopedJournals, ['131'], 'debit');
  const ap331 = sumAccountBalance(scopedJournals, ['331'], 'credit');
  const wip154 = sumAccountBalance(scopedJournals, ['154'], 'debit');
  const fg155 = sumAccountBalance(scopedJournals, ['155'], 'debit');
  const payroll334 = sumAccountBalance(scopedJournals, ['334'], 'credit');
  const selling641 = sumAccountBalance(scopedJournals, ['641'], 'debit');

  const drillDownPath = ['group', 'company', 'branch', 'department', 'product', 'transaction'];

  const cockpits: ExecutiveCockpitSummary[] = COCKPIT_BLUEPRINTS.map((bp) => {
    const filtered = bp.sourceModules
      ? scopedJournals.filter((j) => bp.sourceModules!.includes(String(j.sourceModule || '').toLowerCase()))
      : scopedJournals;
    const isSupply = bp.id === 'supply_chain';
    const recordCount = isSupply ? filtered.length + scopedStock.length : filtered.length;
    const hasActualData = recordCount > 0;

    let metrics: Record<string, number | string | null>;
    if (!hasActualData) {
      metrics = Object.fromEntries(bp.primaryKpis.map((k) => [k, null]));
    } else {
      switch (bp.id) {
        case 'ceo':
          metrics = {
            revenueVnd: revenue511,
            grossMarginPct: revenue511 > 0 ? Number((((revenue511 - cogs632) / revenue511) * 100).toFixed(2)) : null,
            operatingCashflowVnd: cash111_112,
            activeCompanies: activeCompaniesInScope,
          };
          break;
        case 'cfo':
          metrics = {
            cashBalance111_112Vnd: cash111_112,
            receivables131Vnd: ar131,
            payables331Vnd: ap331,
            balancedEntriesCount: filtered.length,
          };
          break;
        case 'coo':
          metrics = {
            journalEntriesCount: scopedJournals.length,
            stockSkusTracked: scopedStock.length,
            closedPeriodsCount: store.closedPeriods.length,
          };
          break;
        case 'sales_director':
          metrics = {
            salesEntriesCount: filtered.length,
            recognizedRevenue511Vnd: revenue511,
            receivables131Vnd: ar131,
          };
          break;
        case 'hr_director':
          metrics = {
            payrollEntriesCount: filtered.length,
            payrollAccrued334Vnd: payroll334,
          };
          break;
        case 'manufacturing':
          metrics = {
            manufacturingEntriesCount: filtered.length,
            wipBalance154Vnd: wip154,
            finishedGoods155Vnd: fg155,
          };
          break;
        case 'supply_chain':
          metrics = {
            purchasingEntriesCount: filtered.length,
            trackedStockBalances: scopedStock.length,
            totalQtyOnHand,
          };
          break;
        case 'marketing':
          metrics = {
            marketingEntriesCount: filtered.length,
            sellingExpense641Vnd: selling641,
          };
          break;
        case 'group_management':
          metrics = {
            activeCompanies: activeCompaniesInScope,
            intercompanyEntriesCount: scopedJournals.filter((j) => String(j.sourceModule).includes('intercompany')).length,
            totalJournals: scopedJournals.length,
          };
          break;
      }
    }

    return {
      id: bp.id,
      titleVi: bp.titleVi,
      roleOwner: bp.roleOwner,
      primaryKpis: bp.primaryKpis,
      drillDownPath,
      hasActualData,
      recordCount,
      metrics,
      ...(hasActualData
        ? {}
        : {
            emptyStateMessageVi:
              'Chưa có chứng từ thực tế trong phạm vi đã chọn. Hệ thống không hiển thị số liệu mô phỏng trên bảng điều hành.',
          }),
    };
  });

  return {
    ok: true,
    version: 'v1',
    tenantId,
    companyId,
    periodCode,
    dataSource: 'authorized_server_ledger',
    fabricatedMetricsIncluded: false,
    drillDownHierarchy: drillDownPath as CommandCenter360Snapshot['drillDownHierarchy'],
    totals: {
      authorizedJournalEntries: scopedJournals.length,
      authorizedStockRecords: scopedStock.length,
      activeCompaniesInScope,
    },
    cockpits,
    generatedAt: new Date().toISOString(),
  };
}
