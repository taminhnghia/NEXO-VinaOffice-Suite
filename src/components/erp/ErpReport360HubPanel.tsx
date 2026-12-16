import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowUpRight,
  BarChart3,
  Download,
  Factory,
  FileSignature,
  FileSpreadsheet,
  Filter,
  Landmark,
  MapPin,
  Menu,
  Package,
  Printer,
  RotateCcw,
  Search,
  ShoppingBag,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import type { EffectiveErpRbac } from '../../utils/erpRbacContext';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import {
  computeReport360Metrics,
  exportReport360Excel10Sheets,
  fmtCompactVnd,
  fmtVnd,
  openReport360PrintPreview,
  type RankedMetricRow,
  type Report360CrmSupplement,
  type Report360Filters,
  type Report360PillarId,
  type SalesDimensionKey,
} from '../../utils/erpReport360Export';
import {
  ODOO_PASTELS,
  OdooComboBarLineChart,
  OdooConversionFunnel,
  OdooDonutChart,
  OdooFinancialGaugeCard,
  OdooMultiBarChart,
} from './ErpReport360OdooCharts';

interface ErpReport360HubPanelProps {
  state?: ErpSuiteState | null;
  rbac?: EffectiveErpRbac | null;
  onNavigateModule?: (sub: ErpSubModuleId) => void;
  crmSupplement?: Report360CrmSupplement;
  initialPillar?: Report360PillarId;
}

interface PillarNavItem {
  id: Report360PillarId;
  group: string;
  label: string;
  shortDesc: string;
  sourceModule: ErpSubModuleId;
  icon: React.ComponentType<{ className?: string }>;
}

const PILLAR_NAV: PillarNavItem[] = [
  {
    id: 'executive',
    group: 'ĐIỀU HÀNH',
    label: '1. Tổng quan Điều hành',
    shortDesc: 'Doanh thu, Giá vốn, LN gộp, Dòng tiền, Tồn kho & AR/AP',
    sourceModule: 'enterprise_suite',
    icon: BarChart3,
  },
  {
    id: 'sales_7d',
    group: 'KINH DOANH',
    label: '2. Bán hàng 7 Chiều',
    shortDesc: 'Chi nhánh, Nhân viên, Tuyến DMS, Địa bàn, Kênh, SKU & Khách',
    sourceModule: 'sales_fmcg',
    icon: TrendingUp,
  },
  {
    id: 'dms_cod',
    group: 'KINH DOANH',
    label: '5. Đi tuyến DMS & COD',
    shortDesc: 'Độ phủ điểm bán, Check-in, Chốt đơn & Giao thu COD',
    sourceModule: 'dms_franchise',
    icon: MapPin,
  },
  {
    id: 'inventory_xnt',
    group: 'CHUỖI CUNG ỨNG',
    label: '3. Kho vận & XNT FEFO',
    shortDesc: 'Tồn kho, Nhập-Xuất, Hết hàng/Cận date, Hao hụt, Kiểm kê & Điều chuyển',
    sourceModule: 'warehouse_wms',
    icon: Package,
  },
  {
    id: 'procurement',
    group: 'CHUỖI CUNG ỨNG',
    label: '4. Mua hàng & NCC',
    shortDesc: 'RFQ/PO, Fill Rate, Landed Cost, Trả hàng NCC & Công nợ AP',
    sourceModule: 'procurement_rfq',
    icon: ShoppingBag,
  },
  {
    id: 'finance_ar_ap',
    group: 'TÀI CHÍNH & PHÁP LÝ',
    label: '7. Thu Chi & Tuổi nợ',
    shortDesc: 'Sổ quỹ 111/112, Dòng tiền thuần & Tuổi nợ AR 131 / AP 331',
    sourceModule: 'accounting_gl',
    icon: Landmark,
  },
  {
    id: 'contracts',
    group: 'TÀI CHÍNH & PHÁP LÝ',
    label: '6. Quản lý Hợp đồng',
    shortDesc: 'Ký số e-Sign SHA-256, Hợp đồng định kỳ/Cho thuê & Nhượng quyền',
    sourceModule: 'esign',
    icon: FileSignature,
  },
  {
    id: 'mrp_fleet',
    group: 'VẬN HÀNH & NHÂN SỰ',
    label: '8. Sản xuất, Bảo trì & Xe',
    shortDesc: 'Lệnh SX MRP, Kiểm định QC, Bảo trì thiết bị & Đội xe',
    sourceModule: 'mrp_qc',
    icon: Factory,
  },
  {
    id: 'hrm_mkt_approval',
    group: 'VẬN HÀNH & NHÂN SỰ',
    label: '9. HRM, MKT & Phê duyệt',
    shortDesc: 'Nhân sự, Quỹ lương, Marketing/Loyalty/CRM & Luồng duyệt',
    sourceModule: 'hrm_suite',
    icon: Users,
  },
];

const SALES_DIM_TABS: Array<{ key: SalesDimensionKey; label: string }> = [
  { key: 'branch', label: 'Chi nhánh' },
  { key: 'staff', label: 'Nhân viên' },
  { key: 'dms_route', label: 'Tuyến DMS' },
  { key: 'region', label: 'Địa bàn / Khu vực' },
  { key: 'channel', label: 'Kênh bán' },
  { key: 'product', label: 'Sản phẩm / SKU' },
  { key: 'customer', label: 'Khách hàng' },
];

const TREEMAP_PASTELS = [
  'bg-[#93C5FD]/85 text-slate-900',
  'bg-[#86EFAC]/85 text-slate-900',
  'bg-[#5EEAD4]/85 text-slate-900',
  'bg-[#FDA4AF]/85 text-slate-900',
  'bg-[#FCD34D]/85 text-slate-900',
  'bg-[#C4B5FD]/85 text-slate-900',
];

const DEFAULT_FILTERS: Report360Filters = {
  fromDate: '',
  toDate: '',
  branch: 'all',
  region: 'all',
  staff: 'all',
  channel: 'all',
  search: '',
};

const KpiScoreCard: React.FC<{
  label: string;
  value: string;
  sub?: string;
  tone?: 'default' | 'teal' | 'emerald' | 'amber' | 'rose';
}> = ({ label, value, sub, tone = 'default' }) => {
  const valTone =
    tone === 'emerald'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'teal'
        ? 'text-teal-700 dark:text-teal-400'
        : tone === 'amber'
          ? 'text-amber-700 dark:text-amber-400'
          : tone === 'rose'
            ? 'text-rose-600 dark:text-rose-400'
            : 'text-slate-900 dark:text-white';

  return (
    <div className="rounded-lg border border-slate-200/90 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900">
      <div className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 truncate">{label}</div>
      <div className={`mt-2 text-center font-mono text-2xl font-bold tabular-nums tracking-tight ${valTone}`}>
        {value}
      </div>
      {sub && (
        <div className="mt-1.5 text-center text-[11px] text-slate-500 dark:text-slate-400 truncate">{sub}</div>
      )}
    </div>
  );
};

const OdooRankedTable: React.FC<{
  title: string;
  colName: string;
  colCount: string;
  colValue: string;
  rows: RankedMetricRow[];
  showMargin?: boolean;
  onExpand?: () => void;
}> = ({ title, colName, colCount, colValue, rows, showMargin = false, onExpand }) => {
  const maxVal = Math.max(...rows.map((r) => r.revenueVnd), 1);
  return (
    <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
        <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 truncate">{title}</h4>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            title="Mở phân hệ chi tiết"
            className="text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer"
          >
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="overflow-x-auto flex-1">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-slate-100 text-[11px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <th className="py-2 pl-4 pr-2 text-left font-semibold">{colName}</th>
              <th className="py-2 px-2 text-right font-semibold whitespace-nowrap">{colCount}</th>
              <th className="py-2 px-3 text-right font-semibold whitespace-nowrap">{colValue}</th>
              {showMargin && (
                <th className="py-2 pr-4 pl-2 text-right font-semibold whitespace-nowrap">Biên LN</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100/80 dark:divide-slate-800/70">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={showMargin ? 4 : 3} className="py-6 text-center text-slate-400">
                  Không có dữ liệu phù hợp bộ lọc
                </td>
              </tr>
            ) : (
              rows.map((r) => {
                const pct = Math.max(4, Math.min(100, Math.round((r.revenueVnd / maxVal) * 100)));
                return (
                  <tr key={r.key} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-1.5 pl-4 pr-2 max-w-[230px]">
                      <div className="relative overflow-hidden rounded px-1.5 py-0.5">
                        <div
                          className="absolute inset-y-0 left-0 bg-sky-100/85 dark:bg-sky-900/35 pointer-events-none"
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative truncate font-medium text-slate-800 dark:text-slate-100">
                          {r.label}
                        </div>
                        {r.sublabel && (
                          <div className="relative truncate text-[10px] text-slate-500 dark:text-slate-400">
                            {r.sublabel}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {r.count.toLocaleString('vi-VN')}
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {fmtVnd(r.revenueVnd)}
                    </td>
                    {showMargin && (
                      <td className="py-1.5 pr-4 pl-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {r.marginPct.toFixed(1)}%
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ErpReport360HubPanel: React.FC<ErpReport360HubPanelProps> = ({
  state: externalState,
  rbac,
  onNavigateModule,
  crmSupplement,
  initialPillar = 'executive',
}) => {
  const [fetchedState, setFetchedState] = useState<ErpSuiteState | null>(null);
  const [loadingState, setLoadingState] = useState(false);
  const [activePillar, setActivePillar] = useState<Report360PillarId>(initialPillar);
  const [salesDim, setSalesDim] = useState<SalesDimensionKey>('branch');
  const [filters, setFilters] = useState<Report360Filters>(DEFAULT_FILTERS);
  const [mobileRailOpen, setMobileRailOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  // Lazy-fetch ERP state when mounted standalone (e.g. inside Main Dashboard -> Tổng quan)
  useEffect(() => {
    if (externalState) return;
    let alive = true;
    setLoadingState(true);
    memberAuthFetch('/api/erp/state')
      .then((res) => safeReadApiJson<{ state?: ErpSuiteState }>(res))
      .then(({ data }) => {
        if (alive && data?.state) setFetchedState(data.state);
      })
      .catch(() => {
        // silent fallback if unavailable
      })
      .finally(() => {
        if (alive) setLoadingState(false);
      });
    return () => {
      alive = false;
    };
  }, [externalState]);

  const effectiveState = externalState || fetchedState;
  const canViewCost = rbac ? rbac.canViewCostAndMargin : true;
  const canExport = rbac ? rbac.canExportExcel : true;

  const dataset = useMemo(() => {
    if (!effectiveState) return null;
    return computeReport360Metrics(effectiveState, filters, crmSupplement);
  }, [effectiveState, filters, crmSupplement]);

  const activeNav = PILLAR_NAV.find((p) => p.id === activePillar) || PILLAR_NAV[0];

  const groupedNav = useMemo(() => {
    const groups: Array<{ group: string; items: PillarNavItem[] }> = [];
    for (const item of PILLAR_NAV) {
      let grp = groups.find((g) => g.group === item.group);
      if (!grp) {
        grp = { group: item.group, items: [] };
        groups.push(grp);
      }
      grp.items.push(item);
    }
    return groups;
  }, []);

  const applyDatePreset = (preset: 'month' | 'quarter' | 'year' | 'all') => {
    const now = new Date();
    const toDate = now.toISOString().slice(0, 10);
    if (preset === 'all') {
      setFilters((f) => ({ ...f, fromDate: '', toDate: '' }));
      return;
    }
    if (preset === 'month') {
      const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
      setFilters((f) => ({ ...f, fromDate: from, toDate }));
      return;
    }
    if (preset === 'quarter') {
      const qMonth = Math.floor(now.getMonth() / 3) * 3;
      const from = new Date(now.getFullYear(), qMonth, 1).toISOString().slice(0, 10);
      setFilters((f) => ({ ...f, fromDate: from, toDate }));
      return;
    }
    const from = new Date(now.getFullYear(), 0, 1).toISOString().slice(0, 10);
    setFilters((f) => ({ ...f, fromDate: from, toDate }));
  };

  const hasActiveFilter =
    Boolean(filters.fromDate || filters.toDate || filters.search) ||
    filters.branch !== 'all' ||
    filters.region !== 'all' ||
    filters.staff !== 'all' ||
    filters.channel !== 'all';

  const handleExportExcel = () => {
    if (!dataset) return;
    if (!canExport) {
      setExportNotice('Vai trò RBAC hiện tại chưa được cấp quyền Xuất Excel.');
      return;
    }
    exportReport360Excel10Sheets(dataset, filters, rbac);
    setExportNotice('Đã xuất file Excel tổng hợp 10 sheet chuẩn CIP ROAR Coffee.');
    window.setTimeout(() => setExportNotice(null), 3500);
  };

  const handleExportPdf = () => {
    if (!dataset) return;
    openReport360PrintPreview(dataset, filters, rbac);
  };

  if (loadingState && !effectiveState) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Đang tổng hợp dữ liệu Trung tâm Báo cáo 360°...
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        Chưa có dữ liệu ERP để khởi tạo Báo cáo Tổng hợp 360°.
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200/90 bg-[#F6F8FA] dark:border-slate-800 dark:bg-slate-950 overflow-hidden">
      {/* =================================================================== */}
      {/* TOP GLOBAL CROSS-FILTER & 1-CLICK EXPORT HEADER                     */}
      {/* =================================================================== */}
      <div className="border-b border-slate-200/90 bg-white px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-900 space-y-2">
        {/* Line 1: Title + Quick Date Presets + Excel 10-Sheet & PDF A4 CIP ROAR Coffee */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileRailOpen((v) => !v)}
              className="lg:hidden inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 cursor-pointer"
              aria-label="Mở danh mục 9 trụ cột báo cáo"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  Trung tâm Báo cáo Tổng hợp 360°
                </h2>
                <span className="hidden sm:inline text-[11px] font-medium text-teal-700 dark:text-teal-400">
                  · {activeNav.label}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeNav.shortDesc}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div className="hidden sm:flex items-center rounded-lg border border-slate-200/90 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-950">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'month', label: 'Tháng này' },
                  { id: 'quarter', label: 'Quý này' },
                  { id: 'year', label: 'Năm nay' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyDatePreset(p.id)}
                  className="px-2 py-1 text-[11px] font-medium text-slate-600 hover:text-teal-700 dark:text-slate-300 dark:hover:text-teal-300 rounded cursor-pointer"
                >
                  {p.label}
                </button>
              ))}
            </div>

            {onNavigateModule && (
              <button
                type="button"
                onClick={() => onNavigateModule(activeNav.sourceModule)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 cursor-pointer whitespace-nowrap"
              >
                <span>Mở phân hệ gốc</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={!canExport}
              title="Xuất 1 chạm file Excel tổng hợp 10 sheet theo bộ lọc hiện tại"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal-700 px-2.5 text-[11px] font-semibold text-white hover:bg-teal-800 disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>Excel 10 Sheet</span>
            </button>

            <button
              type="button"
              onClick={handleExportPdf}
              title="In / Xuất PDF A4 chuẩn nhận diện CIP ROAR Coffee"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>In / PDF A4 CIP ROAR</span>
            </button>
          </div>
        </div>

        {/* Line 2: Global Cross-Filters (Date range, Branch, Region, Staff, Channel, Search) */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800/80">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-0.5">
            <Filter className="h-3 w-3 text-teal-600" />
            <span className="hidden md:inline">Lọc chéo:</span>
          </span>

          <input
            type="date"
            aria-label="Từ ngày"
            value={filters.fromDate}
            onChange={(e) => setFilters((f) => ({ ...f, fromDate: e.target.value }))}
            className="h-7.5 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />
          <span className="text-[11px] text-slate-400">–</span>
          <input
            type="date"
            aria-label="Đến ngày"
            value={filters.toDate}
            onChange={(e) => setFilters((f) => ({ ...f, toDate: e.target.value }))}
            className="h-7.5 rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          />

          <select
            aria-label="Lọc chi nhánh"
            value={filters.branch}
            onChange={(e) => setFilters((f) => ({ ...f, branch: e.target.value }))}
            className="h-7.5 max-w-[150px] rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả Chi nhánh</option>
            {dataset.options.branches.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc khu vực"
            value={filters.region}
            onChange={(e) => setFilters((f) => ({ ...f, region: e.target.value }))}
            className="h-7.5 max-w-[140px] rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả Khu vực</option>
            {dataset.options.regions.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc nhân viên"
            value={filters.staff}
            onChange={(e) => setFilters((f) => ({ ...f, staff: e.target.value }))}
            className="h-7.5 max-w-[140px] rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả Nhân viên</option>
            {dataset.options.staffs.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <select
            aria-label="Lọc kênh bán"
            value={filters.channel}
            onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value }))}
            className="h-7.5 max-w-[145px] rounded-md border border-slate-200 bg-slate-50 px-2 text-[11px] text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">Tất cả Kênh bán</option>
            {dataset.options.channels.map((ch) => (
              <option key={ch.key} value={ch.key}>
                {ch.label}
              </option>
            ))}
          </select>

          <div className="relative flex-1 min-w-[140px] max-w-[220px]">
            <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
              placeholder="Tìm mã, SKU, khách, NCC..."
              className="h-7.5 w-full rounded-md border border-slate-200 bg-slate-50 pl-7 pr-6 text-[11px] text-slate-900 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => setFilters((f) => ({ ...f, search: '' }))}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => setFilters(DEFAULT_FILTERS)}
              className="inline-flex h-7.5 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-600 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Xóa lọc</span>
            </button>
          )}
        </div>

        {exportNotice && (
          <div className="flex items-center justify-between rounded-md border border-teal-200 bg-teal-50 px-3 py-1.5 text-[11px] font-medium text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
            <span className="inline-flex items-center gap-1.5">
              <Download className="h-3.5 w-3.5" />
              {exportNotice}
            </span>
            <button type="button" onClick={() => setExportNotice(null)} className="cursor-pointer">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* ODOO-STYLE 2-PANE LAYOUT: LEFT 9-PILLAR RAIL + MAIN ANALYTICAL BODY */}
      {/* =================================================================== */}
      <div className="flex flex-col lg:flex-row min-h-[640px]">
        {/* Left Navigation Sidebar */}
        <aside
          className={`${
            mobileRailOpen ? 'block' : 'hidden'
          } lg:block w-full lg:w-[228px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 py-3`}
        >
          <div className="space-y-4">
            {groupedNav.map((section) => (
              <div key={section.group}>
                <div className="px-4 pb-1 text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500">
                  {section.group}
                </div>
                <div className="space-y-0.5">
                  {section.items.map((item) => {
                    const Icon = item.icon;
                    const active = item.id === activePillar;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActivePillar(item.id);
                          setMobileRailOpen(false);
                        }}
                        className={`w-full flex items-center gap-2 px-4 py-2 text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-teal-50/95 text-teal-800 font-semibold border-r-2 border-teal-600 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-400'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-white'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* Main Analytical Canvas */}
        <main className="flex-1 min-w-0 p-3.5 sm:p-4 space-y-4">
          {/* =============================================================== */}
          {/* PILLAR 1: TỔNG QUAN ĐIỀU HÀNH (Odoo Executive Dashboard Style)  */}
          {/* =============================================================== */}
          {activePillar === 'executive' && (
            <div className="space-y-4">
              {/* Row 1: 4 Primary KPI Scorecards */}
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Doanh thu hợp nhất"
                  value={fmtCompactVnd(dataset.executive.totalRevenueVnd)}
                  sub={`${dataset.executive.totalOrdersCount} đơn · TB ${fmtCompactVnd(dataset.executive.avgOrderValueVnd)}/đơn`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Lợi nhuận gộp & Giá vốn"
                  value={canViewCost ? fmtCompactVnd(dataset.executive.grossProfitVnd) : 'Ẩn theo RBAC'}
                  sub={
                    canViewCost
                      ? `Biên LN ${dataset.executive.grossMarginPct.toFixed(1)}% · COGS ${fmtCompactVnd(dataset.executive.totalCogsVnd)}`
                      : 'Giới hạn phân quyền giá vốn'
                  }
                  tone="teal"
                />
                <KpiScoreCard
                  label="Dòng tiền & Thanh khoản"
                  value={fmtCompactVnd(dataset.finance.totalLiquidityVnd)}
                  sub={`111: ${fmtCompactVnd(dataset.executive.totalCash111Vnd)} · 112: ${fmtCompactVnd(dataset.executive.totalBank112Vnd)}`}
                />
                <KpiScoreCard
                  label="Tồn kho & Công nợ AR/AP"
                  value={fmtCompactVnd(dataset.executive.inventoryValueVnd)}
                  sub={`AR 131: ${fmtCompactVnd(dataset.executive.arOpenVnd)} · AP 331: ${fmtCompactVnd(dataset.executive.apOpenVnd)}`}
                  tone={dataset.finance.arOverdueVnd > 0 ? 'amber' : 'default'}
                />
              </div>

              {/* Row 2: Full-width Smooth Blue AreaChart */}
              <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                    Xu hướng Doanh thu & Lợi nhuận gộp theo kỳ
                  </h4>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {dataset.executive.quotationsCount} báo giá mở · Dòng tiền thuần{' '}
                    {fmtCompactVnd(dataset.executive.netCashFlowVnd)}
                  </span>
                </div>
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={dataset.executive.monthlySeries}
                      margin={{ top: 8, right: 14, left: 0, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient id="nexoOdooRevGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#3B82F6" stopOpacity={0.03} />
                        </linearGradient>
                        <linearGradient id="nexoOdooProfGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tickFormatter={(v) => fmtCompactVnd(Number(v))}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                        width={66}
                      />
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          fmtVnd(Number(val || 0)),
                          String(name || '') === 'revenue' ? 'Doanh thu' : 'Lợi nhuận gộp',
                        ]}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #e2e8f0',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="revenue"
                        stroke="#3B82F6"
                        strokeWidth={2}
                        fill="url(#nexoOdooRevGrad)"
                        name="revenue"
                      />
                      {canViewCost && (
                        <Area
                          type="monotone"
                          dataKey="profit"
                          stroke="#0F766E"
                          strokeWidth={1.75}
                          fill="url(#nexoOdooProfGrad)"
                          name="profit"
                        />
                      )}
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Row 3: Regional Density + Top Products */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                        Phân bổ Doanh thu theo Khu vực & Chi nhánh
                      </h4>
                      <span className="text-[11px] text-slate-400">
                        {dataset.sales7d.region.length} khu vực
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {dataset.sales7d.region.length === 0 ? (
                        <div className="py-8 text-center text-xs text-slate-400">Chưa có dữ liệu khu vực</div>
                      ) : (
                        dataset.sales7d.region.map((reg) => {
                          const maxReg = Math.max(...dataset.sales7d.region.map((r) => r.revenueVnd), 1);
                          const pct = Math.max(6, Math.round((reg.revenueVnd / maxReg) * 100));
                          return (
                            <div key={reg.key} className="space-y-1">
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-slate-800 dark:text-slate-200">{reg.label}</span>
                                <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                                  {fmtVnd(reg.revenueVnd)}{' '}
                                  <span className="text-[11px] font-normal text-slate-500">({reg.count} đơn)</span>
                                </span>
                              </div>
                              <div className="h-2.5 w-full rounded bg-slate-100 dark:bg-slate-800 overflow-hidden">
                                <div
                                  className="h-full rounded bg-gradient-to-r from-sky-300 to-teal-600"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Thang mật độ doanh số</span>
                    <div className="flex items-center gap-2">
                      <span>0 đ</span>
                      <div className="h-2 w-24 rounded bg-gradient-to-r from-sky-100 via-sky-400 to-teal-700" />
                      <span className="font-mono tabular-nums">
                        {fmtCompactVnd(dataset.sales7d.region[0]?.revenueVnd || 0)}
                      </span>
                    </div>
                  </div>
                </div>

                <OdooRankedTable
                  title="Top Sản phẩm / SKU (Top Products)"
                  colName="Sản phẩm"
                  colCount="SL"
                  colValue="Doanh thu"
                  rows={dataset.executive.topProducts}
                  showMargin={canViewCost}
                  onExpand={onNavigateModule ? () => onNavigateModule('sales_fmcg') : undefined}
                />
              </div>

              {/* Row 4: Top Customers + Pastel Channel Treemap */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <OdooRankedTable
                  title="Top Khách hàng (Top Customers)"
                  colName="Khách hàng"
                  colCount="Đơn hàng"
                  colValue="Doanh thu"
                  rows={dataset.executive.topCustomers}
                  onExpand={onNavigateModule ? () => onNavigateModule('sales_fmcg') : undefined}
                />

                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Cơ cấu Doanh thu theo Kênh bán (Treemap)
                    </h4>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      100% = {fmtCompactVnd(dataset.executive.totalRevenueVnd)}
                    </span>
                  </div>
                  {dataset.executive.channelTreemap.length === 0 ? (
                    <div className="flex-1 flex items-center justify-center py-10 text-xs text-slate-400">
                      Chưa có dữ liệu cơ cấu kênh bán
                    </div>
                  ) : (
                    <div className="grid grid-cols-12 gap-1.5 flex-1 min-h-[220px]">
                      {dataset.executive.channelTreemap.map((block, idx) => {
                        const colSpan =
                          idx === 0
                            ? 'col-span-12 sm:col-span-7 row-span-2'
                            : idx === 1
                              ? 'col-span-12 sm:col-span-5'
                              : idx === 2
                                ? 'col-span-6 sm:col-span-5'
                                : 'col-span-6 sm:col-span-4';
                        return (
                          <button
                            key={block.key}
                            type="button"
                            onClick={() =>
                              setFilters((f) => ({
                                ...f,
                                channel: f.channel === block.key ? 'all' : block.key,
                              }))
                            }
                            className={`${colSpan} ${TREEMAP_PASTELS[idx % TREEMAP_PASTELS.length]} rounded-md p-3 text-left flex flex-col justify-end transition-opacity hover:opacity-90 cursor-pointer`}
                          >
                            <div className="text-xs font-bold leading-snug truncate">{block.label}</div>
                            <div className="font-mono text-xs font-semibold tabular-nums mt-0.5">
                              {fmtCompactVnd(block.value)}{' '}
                              <span className="text-[10px] opacity-80">({block.sharePct.toFixed(1)}%)</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Row 5: Top Branches/Teams + Top Salespersons */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <OdooRankedTable
                  title="Top Chi nhánh / Kho bán hàng"
                  colName="Chi nhánh"
                  colCount="Đơn hàng"
                  colValue="Doanh thu"
                  rows={dataset.executive.topBranches}
                />
                <OdooRankedTable
                  title="Top Nhân viên Kinh doanh / Thu ngân"
                  colName="Nhân sự"
                  colCount="Đơn hàng"
                  colValue="Doanh thu"
                  rows={dataset.executive.topStaff}
                />
              </div>

              {/* Row 6: Top Sources + Top Mediums */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2.5">
                    Top Nguồn đơn hàng (Top Sources)
                  </h4>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {dataset.executive.topSources.map((s) => (
                      <div key={s.label} className="flex items-center justify-between py-2">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{s.label}</span>
                        <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                          <span className="text-slate-500">{s.count} đơn</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{fmtVnd(s.valueVnd)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2.5">
                    Top Phương thức / Kênh tiếp cận (Top Mediums)
                  </h4>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {dataset.executive.topMediums.map((m) => (
                      <div key={m.label} className="flex items-center justify-between py-2">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">{m.label}</span>
                        <div className="flex items-center gap-4 font-mono tabular-nums shrink-0">
                          <span className="text-slate-500">{m.count} đơn</span>
                          <span className="font-semibold text-slate-900 dark:text-white">{fmtVnd(m.valueVnd)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 2: BÁN HÀNG ĐA CHIỀU THEO 7 TIÊU CHÍ                     */}
          {/* =============================================================== */}
          {activePillar === 'sales_7d' && (
            <div className="space-y-4">
              {/* 7-Dimension Selector Tabs */}
              <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200/90 bg-white p-1.5 dark:border-slate-800 dark:bg-slate-900">
                {SALES_DIM_TABS.map((dim) => {
                  const active = salesDim === dim.key;
                  const count = dataset.sales7d[dim.key].length;
                  return (
                    <button
                      key={dim.key}
                      type="button"
                      onClick={() => setSalesDim(dim.key)}
                      className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-700 text-white'
                          : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span>{dim.label}</span>
                      <span className={`font-mono text-[10px] ${active ? 'text-teal-100' : 'text-slate-400'}`}>
                        ({count})
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Tổng Doanh thu (7 chiều)"
                  value={fmtCompactVnd(dataset.executive.totalRevenueVnd)}
                  sub={`${dataset.sales7d[salesDim].length} đối tượng phân tích`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Tổng Đơn hàng"
                  value={dataset.executive.totalOrdersCount.toLocaleString('vi-VN')}
                  sub={`AOV ${fmtCompactVnd(dataset.executive.avgOrderValueVnd)}`}
                />
                <KpiScoreCard
                  label="Dẫn đầu theo tiêu chí"
                  value={dataset.sales7d[salesDim][0]?.label || '—'}
                  sub={fmtVnd(dataset.sales7d[salesDim][0]?.revenueVnd || 0)}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Biên Lợi nhuận gộp"
                  value={canViewCost ? `${dataset.executive.grossMarginPct.toFixed(1)}%` : 'Ẩn RBAC'}
                  sub={canViewCost ? `LN gộp ${fmtCompactVnd(dataset.executive.grossProfitVnd)}` : 'Phân quyền'}
                />
              </div>

              {/* Odoo-Style Best Performer Highlight + Combo Revenue/AOV Chart */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooComboBarLineChart
                    title={`Doanh thu & Giá trị TB/đơn (AOV) theo ${SALES_DIM_TABS.find((d) => d.key === salesDim)?.label}`}
                    subtitle="Cột xanh: Doanh thu thực · Đường hồng: AOV trung bình mỗi đơn"
                    data={dataset.sales7d[salesDim].slice(0, 10).map((r) => ({
                      name: r.label,
                      barValue: r.revenueVnd,
                      lineValue: r.count > 0 ? Math.round(r.revenueVnd / r.count) : 0,
                    }))}
                    barLabel="Doanh thu"
                    lineLabel="TB / đơn"
                    barFormat="vnd"
                    lineFormat="vnd"
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title={`Tỷ trọng Doanh thu Top 6 (${SALES_DIM_TABS.find((d) => d.key === salesDim)?.label})`}
                    subtitle="Phân bổ cơ cấu đóng góp trực quan"
                    data={dataset.sales7d[salesDim].slice(0, 6).map((r) => ({
                      name: r.label,
                      value: r.revenueVnd,
                    }))}
                    centerLabel="Tổng doanh thu"
                    centerValue={fmtCompactVnd(dataset.executive.totalRevenueVnd)}
                    valueMode="vnd"
                    height={235}
                  />
                </div>
              </div>

              {/* Secondary Volume & Gross Profit Comparison Chart */}
              <OdooMultiBarChart
                title={`So sánh Sản lượng Đơn hàng & ${canViewCost ? 'Lợi nhuận gộp' : 'Số lượng sản phẩm'} theo ${SALES_DIM_TABS.find((d) => d.key === salesDim)?.label}`}
                data={dataset.sales7d[salesDim].slice(0, 10).map((r) => ({
                  name: r.label,
                  orders: r.count,
                  qty: r.qty,
                }))}
                xKey="name"
                valueFormat="count"
                height={195}
                series={[
                  { key: 'orders', label: 'Số đơn hàng', color: ODOO_PASTELS.blue },
                  { key: 'qty', label: 'Số lượng bán ra', color: ODOO_PASTELS.mint },
                ]}
              />

              <OdooRankedTable
                title={`Bảng Xếp hạng Chi tiết theo ${SALES_DIM_TABS.find((d) => d.key === salesDim)?.label}`}
                colName="Đối tượng"
                colCount="Số đơn"
                colValue="Doanh thu"
                rows={dataset.sales7d[salesDim]}
                showMargin={canViewCost}
                onExpand={onNavigateModule ? () => onNavigateModule('sales_fmcg') : undefined}
              />
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 3: KHO VẬN & XUẤT-NHẬP-TỒN (XNT)                         */}
          {/* =============================================================== */}
          {activePillar === 'inventory_xnt' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Giá trị Tồn kho"
                  value={canViewCost ? fmtCompactVnd(dataset.inventory.totalValueVnd) : 'Ẩn RBAC'}
                  sub={`${dataset.inventory.totalQtyOnHand.toLocaleString('vi-VN')} đơn vị tồn`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Nhập / Xuất trong kỳ"
                  value={`+${dataset.inventory.inPeriodQty} / -${dataset.inventory.outPeriodQty}`}
                  sub={`Nhập ${fmtCompactVnd(dataset.inventory.inPeriodValueVnd)} · Xuất ${fmtCompactVnd(dataset.inventory.outPeriodValueVnd)}`}
                />
                <KpiScoreCard
                  label="Cảnh báo Hết hàng & FEFO"
                  value={`${dataset.inventory.lowStockCount + dataset.inventory.nearExpiryCount + dataset.inventory.expiredCount} SKU`}
                  sub={`${dataset.inventory.lowStockCount} dưới min · ${dataset.inventory.nearExpiryCount} cận date · ${dataset.inventory.expiredCount} hết hạn`}
                  tone={
                    dataset.inventory.expiredCount > 0
                      ? 'rose'
                      : dataset.inventory.nearExpiryCount + dataset.inventory.lowStockCount > 0
                        ? 'amber'
                        : 'emerald'
                  }
                />
                <KpiScoreCard
                  label="Hao hụt, Kiểm kê & Điều chuyển"
                  value={fmtCompactVnd(dataset.inventory.wastageLossVnd)}
                  sub={`${dataset.inventory.stocktakeCount} kiểm kê · ${dataset.inventory.internalTransfersCount} lệnh điều chuyển`}
                  tone={dataset.inventory.wastageLossVnd > 0 ? 'rose' : 'default'}
                />
              </div>

              {/* Odoo Logistics Visual Charts: Stock Movement Bar + FEFO Health Donut */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooMultiBarChart
                    title="Biểu đồ Xuất – Nhập – Tồn (Top 8 SKU theo Tồn cuối)"
                    subtitle="Trực quan hóa lưu chuyển hàng hóa từng mã SKU trong kỳ"
                    data={dataset.inventory.xntRows.slice(0, 8).map((r) => ({
                      name: r.productName,
                      inQty: r.inQty,
                      outQty: r.outQty,
                      closingQty: r.closingQty,
                    }))}
                    xKey="name"
                    valueFormat="count"
                    height={225}
                    series={[
                      { key: 'closingQty', label: 'Tồn cuối kỳ', color: ODOO_PASTELS.blue },
                      { key: 'inQty', label: 'Nhập trong kỳ', color: ODOO_PASTELS.mint },
                      { key: 'outQty', label: 'Xuất trong kỳ', color: ODOO_PASTELS.rose },
                    ]}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Phân loại Sức khỏe Tồn kho & Cảnh báo FEFO"
                    subtitle="Nhận diện nhanh nhóm SKU cần bổ sung hoặc đẩy bán"
                    data={[
                      {
                        name: 'An toàn',
                        value: dataset.inventory.xntRows.filter((r) => r.alert === 'ok').length,
                        color: ODOO_PASTELS.mint,
                      },
                      {
                        name: 'Dưới tồn tối thiểu',
                        value: dataset.inventory.lowStockCount,
                        color: ODOO_PASTELS.peach,
                      },
                      {
                        name: 'Cận date ≤ 30 ngày',
                        value: dataset.inventory.nearExpiryCount,
                        color: '#FDE68A',
                      },
                      {
                        name: 'Đã hết hạn',
                        value: dataset.inventory.expiredCount,
                        color: ODOO_PASTELS.rose,
                      },
                    ]}
                    centerLabel="Tổng dòng SKU"
                    centerValue={String(dataset.inventory.xntRows.length)}
                    valueMode="count"
                    height={225}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                    Báo cáo Xuất – Nhập – Tồn (XNT) & Cảnh báo FEFO ({dataset.inventory.xntRows.length} dòng)
                  </h4>
                  {onNavigateModule && (
                    <button
                      type="button"
                      onClick={() => onNavigateModule('warehouse_wms')}
                      className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      Mở Kho WMS →
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto max-h-[380px]">
                  <table className="w-full text-xs">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-left">SKU / Sản phẩm</th>
                        <th className="py-2 px-2 text-left">Kho</th>
                        <th className="py-2 px-2 text-right">Đầu kỳ</th>
                        <th className="py-2 px-2 text-right">Nhập</th>
                        <th className="py-2 px-2 text-right">Xuất</th>
                        <th className="py-2 px-2 text-right">Tồn cuối</th>
                        {canViewCost && <th className="py-2 px-2 text-right">Giá trị tồn</th>}
                        <th className="py-2 px-2 text-left">HSD gần nhất</th>
                        <th className="py-2 px-3 text-left">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dataset.inventory.xntRows.slice(0, 60).map((r) => (
                        <tr key={`${r.sku}-${r.warehouseName}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{r.productName}</div>
                            <div className="font-mono text-[10px] text-slate-500">{r.sku}</div>
                          </td>
                          <td className="py-2 px-2 text-slate-600 dark:text-slate-300">{r.warehouseName}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{r.openingQty}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700">+{r.inQty}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-sky-700">-{r.outQty}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-bold">{r.closingQty}</td>
                          {canViewCost && (
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtVnd(r.closingValueVnd)}
                            </td>
                          )}
                          <td className="py-2 px-2 font-mono text-[11px]">{r.nearestExpiry}</td>
                          <td className="py-2 px-3 text-[11px] font-semibold">
                            {r.alert === 'expired' ? (
                              <span className="text-rose-600">Hết hạn</span>
                            ) : r.alert === 'near_expiry' ? (
                              <span className="text-amber-600">Cận date ≤30n</span>
                            ) : r.alert === 'low' ? (
                              <span className="text-orange-600">Dưới tồn min ({r.minStockQty})</span>
                            ) : (
                              <span className="text-emerald-700">An toàn</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2">
                    Hao hụt & Hủy hàng ({dataset.inventory.wastageRows.length} phiếu)
                  </h4>
                  {dataset.inventory.wastageRows.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">Không có ghi nhận hao hụt trong kỳ</div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {dataset.inventory.wastageRows.slice(0, 8).map((w) => (
                        <div key={w.code} className="flex items-center justify-between py-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {w.code} · {w.productName}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {w.warehouseName} · SL {w.qty} · {w.reason}
                            </div>
                          </div>
                          <span className="font-mono font-semibold text-rose-600 tabular-nums shrink-0">
                            -{fmtVnd(w.totalLossVnd)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2">
                    Điều chuyển Nội bộ & Chi nhánh ({dataset.inventory.transferRows.length} lệnh)
                  </h4>
                  {dataset.inventory.transferRows.length === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400">Chưa có lệnh điều chuyển</div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {dataset.inventory.transferRows.slice(0, 8).map((tr) => (
                        <div key={tr.code} className="flex items-center justify-between py-2">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 dark:text-white truncate">
                              {tr.code} · {tr.fromWarehouse} → {tr.toWarehouse}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {tr.direction} · {tr.itemsCount} mặt hàng
                            </div>
                          </div>
                          <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                            {tr.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 4: MUA HÀNG & NHÀ CUNG CẤP                               */}
          {/* =============================================================== */}
          {activePillar === 'procurement' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Tổng Giá trị RFQ / PO"
                  value={fmtCompactVnd(dataset.procurement.totalPoValueVnd)}
                  sub={`${dataset.procurement.totalRfqs} hồ sơ · ${dataset.procurement.threeWayMatchedCount} khớp 3 chiều`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Tỷ lệ Giao đủ (Fill Rate)"
                  value={`${dataset.procurement.fillRatePct.toFixed(1)}%`}
                  sub={`Đã nhận ${dataset.procurement.totalReceivedQty} / Đặt ${dataset.procurement.totalOrderedQty}`}
                  tone={dataset.procurement.fillRatePct >= 90 ? 'emerald' : 'amber'}
                />
                <KpiScoreCard
                  label="Landed Cost & Trả hàng NCC"
                  value={fmtCompactVnd(dataset.procurement.totalLandedCostVnd)}
                  sub={`Trả NCC: ${fmtCompactVnd(dataset.procurement.totalReturnsVnd)} (${dataset.procurement.returnsCount} phiếu)`}
                />
                <KpiScoreCard
                  label="Công nợ Phải trả (AP 331)"
                  value={fmtCompactVnd(dataset.procurement.apOpenVnd)}
                  sub="Số dư còn phải thanh toán NCC"
                  tone={dataset.procurement.apOpenVnd > 0 ? 'amber' : 'emerald'}
                />
              </div>

              {/* Odoo Purchase Analysis Charts: Top Vendors Combo + AP Breakdown Donut */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooComboBarLineChart
                    title="Top Nhà cung cấp theo Giá trị PO & Tỷ lệ Giao đủ (Fill Rate %)"
                    subtitle="Cột xanh: Tổng giá trị PO · Đường hồng: Tỷ lệ giao đủ hàng (%)"
                    data={dataset.procurement.vendorRows.slice(0, 8).map((v) => ({
                      name: v.vendorName,
                      barValue: v.poValueVnd,
                      lineValue: Number(v.fillRatePct.toFixed(1)),
                    }))}
                    barLabel="Giá trị PO"
                    lineLabel="Fill Rate (%)"
                    barFormat="vnd"
                    lineFormat="pct"
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Cơ cấu Công nợ Phải trả (AP 331) theo NCC"
                    subtitle="Tỷ trọng dư nợ cần ưu tiên thanh toán"
                    data={dataset.procurement.vendorRows
                      .filter((v) => v.apRemainVnd > 0)
                      .slice(0, 6)
                      .map((v) => ({
                        name: v.vendorName,
                        value: v.apRemainVnd,
                      }))}
                    centerLabel="Tổng AP 331"
                    centerValue={fmtCompactVnd(dataset.procurement.apOpenVnd)}
                    valueMode="vnd"
                    height={235}
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                    Đánh giá Hiệu suất Nhà cung cấp (Fill Rate, Landed Cost, Trả hàng & AP 331)
                  </h4>
                  {onNavigateModule && (
                    <button
                      type="button"
                      onClick={() => onNavigateModule('procurement_rfq')}
                      className="text-[11px] font-semibold text-teal-700 hover:underline cursor-pointer"
                    >
                      Mở Mua hàng PO →
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                      <tr>
                        <th className="py-2 px-3 text-left">Nhà cung cấp</th>
                        <th className="py-2 px-2 text-right">PO</th>
                        <th className="py-2 px-2 text-right">SL Nhận / Đặt</th>
                        <th className="py-2 px-2 text-right">Fill Rate</th>
                        <th className="py-2 px-2 text-right">Giá trị PO</th>
                        <th className="py-2 px-2 text-right">Landed Cost</th>
                        <th className="py-2 px-2 text-right">Trả hàng</th>
                        <th className="py-2 px-3 text-right">AP 331 Mở</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dataset.procurement.vendorRows.map((v) => (
                        <tr key={v.vendorName} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{v.vendorName}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">{v.poCount}</td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {v.receivedQty}/{v.orderedQty}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold text-teal-700 dark:text-teal-400">
                            {v.fillRatePct.toFixed(1)}%
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                            {fmtVnd(v.poValueVnd)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums">
                            {fmtVnd(v.landedCostVnd)}
                          </td>
                          <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-600">
                            {fmtVnd(v.returnsVnd)}
                          </td>
                          <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                            {fmtVnd(v.apRemainVnd)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 5: ĐI TUYẾN DMS & GIAO VẬN COD                           */}
          {/* =============================================================== */}
          {activePillar === 'dms_cod' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Độ phủ Điểm bán DMS"
                  value={`${dataset.dmsCod.checkedInCount} / ${dataset.dmsCod.totalOutlets}`}
                  sub={`${dataset.dmsCod.totalRoutes} tuyến · Check-in ${dataset.dmsCod.checkInRatePct.toFixed(1)}%`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Chốt đơn trên Tuyến"
                  value={fmtCompactVnd(dataset.dmsCod.dmsOrderValueVnd)}
                  sub={`${dataset.dmsCod.orderedOutletsCount} điểm chốt · Strike ${dataset.dmsCod.strikeRatePct.toFixed(1)}%`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Giao vận Sàn & App"
                  value={`${dataset.dmsCod.deliveryCompletedCount} / ${dataset.dmsCod.deliveryOrdersCount}`}
                  sub={`Net Payout ${fmtCompactVnd(dataset.dmsCod.deliveryNetPayoutVnd)} · Phí sàn ${fmtCompactVnd(dataset.dmsCod.deliveryCommissionVnd)}`}
                />
                <KpiScoreCard
                  label="COD Chờ tất toán"
                  value={fmtCompactVnd(dataset.dmsCod.codPendingVnd)}
                  sub={`${dataset.dmsCod.codPendingOrdersCount} đơn bán chưa thu đủ`}
                  tone={dataset.dmsCod.codPendingVnd > 0 ? 'amber' : 'emerald'}
                />
              </div>

              {/* Odoo DMS & COD Visual Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooComboBarLineChart
                    title="Doanh số Chốt đơn & Tỷ lệ Check-in (%) theo Tuyến DMS"
                    subtitle="Đánh giá hiệu suất từng tuyến bán hàng thị trường"
                    data={dataset.dmsCod.routeRows.slice(0, 8).map((rt) => ({
                      name: rt.routeName,
                      barValue: rt.orderValueVnd,
                      lineValue: Number(rt.checkInPct.toFixed(1)),
                    }))}
                    barLabel="Doanh số tuyến"
                    lineLabel="Check-in (%)"
                    barFormat="vnd"
                    lineFormat="pct"
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Cơ cấu Doanh thu Giao vận & Đối soát COD"
                    subtitle="Phân tách thực nhận Net Payout, phí sàn và COD chờ thu"
                    data={[
                      {
                        name: 'Thực nhận Net Payout',
                        value: dataset.dmsCod.deliveryNetPayoutVnd,
                        color: ODOO_PASTELS.mint,
                      },
                      {
                        name: 'Phí hoa hồng sàn',
                        value: dataset.dmsCod.deliveryCommissionVnd,
                        color: ODOO_PASTELS.rose,
                      },
                      {
                        name: 'COD chờ tất toán',
                        value: dataset.dmsCod.codPendingVnd,
                        color: ODOO_PASTELS.peach,
                      },
                    ]}
                    centerLabel="Tổng dòng giao vận"
                    centerValue={fmtCompactVnd(
                      dataset.dmsCod.deliveryGrossVnd + dataset.dmsCod.codPendingVnd,
                    )}
                    valueMode="vnd"
                    height={235}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Hiệu suất Tuyến bán hàng DMS
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Tuyến / Nhân viên</th>
                          <th className="py-2 px-2 text-right">Check-in</th>
                          <th className="py-2 px-2 text-right">Chốt đơn</th>
                          <th className="py-2 px-3 text-right">Giá trị</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.dmsCod.routeRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-400">
                              Chưa có tuyến DMS trong bộ lọc
                            </td>
                          </tr>
                        ) : (
                          dataset.dmsCod.routeRows.map((rt) => (
                            <tr key={rt.code}>
                              <td className="py-2 px-3">
                                <div className="font-semibold text-slate-900 dark:text-white">{rt.routeName}</div>
                                <div className="text-[11px] text-slate-500">
                                  {rt.code} · {rt.salesRepName} ({rt.dayOfWeek})
                                </div>
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">
                                {rt.checkedIn}/{rt.outletsTotal} ({rt.checkInPct.toFixed(0)}%)
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums">{rt.ordered}</td>
                              <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                                {fmtVnd(rt.orderValueVnd)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Tiến độ Đơn Giao vận & Đối soát Sàn
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Mã đơn / Khách</th>
                          <th className="py-2 px-2 text-left">Kênh</th>
                          <th className="py-2 px-2 text-right">Thực nhận</th>
                          <th className="py-2 px-3 text-left">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.dmsCod.deliveryRows.length === 0 ? (
                          <tr>
                            <td colSpan={4} className="py-6 text-center text-slate-400">
                              Chưa có đơn giao vận
                            </td>
                          </tr>
                        ) : (
                          dataset.dmsCod.deliveryRows.slice(0, 12).map((d) => (
                            <tr key={d.code}>
                              <td className="py-2 px-3">
                                <div className="font-semibold text-slate-900 dark:text-white">{d.code}</div>
                                <div className="text-[11px] text-slate-500">{d.customerName}</div>
                              </td>
                              <td className="py-2 px-2 font-mono text-[11px]">{d.channel}</td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                                {fmtVnd(d.netVnd)}
                              </td>
                              <td className="py-2 px-3 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                {d.status}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 6: QUẢN LÝ HỢP ĐỒNG (e-Sign, Định kỳ, Nhượng quyền)      */}
          {/* =============================================================== */}
          {activePillar === 'contracts' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Hợp đồng Ký số e-Sign"
                  value={`${dataset.contracts.esignSigned} / ${dataset.contracts.esignTotal}`}
                  sub={`${dataset.contracts.esignPending} văn bản chờ ký SHA-256`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Hợp đồng Nhượng quyền / ĐL"
                  value={`${dataset.contracts.franchiseActiveCount} / ${dataset.contracts.franchiseCount}`}
                  sub={`Hạn mức TD ${fmtCompactVnd(dataset.contracts.franchiseCreditLimitVnd)}`}
                />
                <KpiScoreCard
                  label="Doanh thu & Royalty NQ"
                  value={fmtCompactVnd(dataset.contracts.franchiseMonthlyRevVnd)}
                  sub={`Royalty dự thu: ${fmtCompactVnd(dataset.contracts.franchiseRoyaltyEstVnd)}/tháng`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="HĐ Định kỳ & Cho thuê"
                  value={fmtCompactVnd(dataset.contracts.rentalValueVnd)}
                  sub={`${dataset.contracts.rentalActiveCount} thuê mở · ${dataset.contracts.hrExpiringSoonCount} HĐLĐ sắp hạn`}
                />
              </div>

              {/* Odoo Contracts & Subscriptions Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooMultiBarChart
                    title="Doanh thu tháng vs Hạn mức Tín dụng theo Đối tác Nhượng quyền"
                    subtitle="So sánh năng lực tiêu thụ thực tế với hạn mức cấp tín dụng"
                    data={dataset.contracts.franchiseRows.slice(0, 8).map((f) => ({
                      name: f.partnerName,
                      monthlyRev: f.monthlyRevVnd,
                      creditLimit: f.creditLimitVnd,
                    }))}
                    xKey="name"
                    valueFormat="vnd"
                    height={225}
                    series={[
                      { key: 'monthlyRev', label: 'Doanh thu tháng', color: ODOO_PASTELS.blue },
                      { key: 'creditLimit', label: 'Hạn mức tín dụng', color: ODOO_PASTELS.mint },
                    ]}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Cơ cấu Danh mục Hợp đồng & Ký số e-Sign"
                    subtitle="Phân bổ theo nhóm hồ sơ pháp lý đang quản lý"
                    data={[
                      { name: 'e-Sign Đã ký', value: dataset.contracts.esignSigned, color: ODOO_PASTELS.mint },
                      { name: 'e-Sign Chờ ký', value: dataset.contracts.esignPending, color: ODOO_PASTELS.peach },
                      { name: 'Nhượng quyền / ĐL', value: dataset.contracts.franchiseCount, color: ODOO_PASTELS.blue },
                      { name: 'Cho thuê định kỳ', value: dataset.contracts.rentalActiveCount, color: ODOO_PASTELS.lavender },
                      { name: 'Hợp đồng lao động', value: dataset.contracts.hrContractsCount, color: ODOO_PASTELS.rose },
                    ]}
                    centerLabel="Tổng hồ sơ HĐ"
                    centerValue={String(
                      dataset.contracts.esignTotal +
                        dataset.contracts.franchiseCount +
                        dataset.contracts.rentalActiveCount +
                        dataset.contracts.hrContractsCount,
                    )}
                    valueMode="count"
                    height={225}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Hồ sơ Hợp đồng Ký điện tử e-Sign (SHA-256)
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Mã / Tiêu đề</th>
                          <th className="py-2 px-2 text-left">Đối tác</th>
                          <th className="py-2 px-2 text-left">Mã băm</th>
                          <th className="py-2 px-3 text-left">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.contracts.esignRows.map((e) => (
                          <tr key={e.code}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white">{e.title}</div>
                              <div className="font-mono text-[10px] text-slate-500">{e.code}</div>
                            </td>
                            <td className="py-2 px-2">{e.counterpartyName}</td>
                            <td className="py-2 px-2 font-mono text-[10px] text-slate-500">{e.hashShort}</td>
                            <td className="py-2 px-3 font-semibold text-teal-700 dark:text-teal-400">{e.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Hợp đồng Nhượng quyền & Đại lý Tín dụng
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Đối tác / Khu vực</th>
                          <th className="py-2 px-2 text-right">Hạn mức TD</th>
                          <th className="py-2 px-2 text-right">DT Tháng</th>
                          <th className="py-2 px-3 text-right">Royalty</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.contracts.franchiseRows.map((f) => (
                          <tr key={f.code}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white">{f.partnerName}</div>
                              <div className="text-[11px] text-slate-500">
                                {f.code} · {f.region}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {fmtCompactVnd(f.creditLimitVnd)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtCompactVnd(f.monthlyRevVnd)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-teal-700">
                              {f.royaltyPct}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 7: TÀI CHÍNH, THU CHI & TUỔI NỢ AR/AP                    */}
          {/* =============================================================== */}
          {activePillar === 'finance_ar_ap' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Quỹ Tiền mặt (TK 111)"
                  value={fmtCompactVnd(dataset.finance.cash111Vnd)}
                  sub="Tổng tồn các két tiền mặt"
                  tone="teal"
                />
                <KpiScoreCard
                  label="Tiền gửi Ngân hàng (TK 112)"
                  value={fmtCompactVnd(dataset.finance.bank112Vnd)}
                  sub={`Tổng khả dụng ${fmtCompactVnd(dataset.finance.totalLiquidityVnd)}`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Dòng tiền Thu / Chi thuần"
                  value={fmtCompactVnd(dataset.finance.netCashFlowVnd)}
                  sub={`Thu +${fmtCompactVnd(dataset.finance.cashInVnd)} · Chi -${fmtCompactVnd(dataset.finance.cashOutVnd)}`}
                  tone={dataset.finance.netCashFlowVnd >= 0 ? 'emerald' : 'rose'}
                />
                <KpiScoreCard
                  label="Công nợ Quá hạn AR / AP"
                  value={fmtCompactVnd(dataset.finance.arOverdueVnd)}
                  sub={`AR mở ${fmtCompactVnd(dataset.finance.arTotalRemainVnd)} · AP mở ${fmtCompactVnd(dataset.finance.apTotalRemainVnd)}`}
                  tone={dataset.finance.arOverdueVnd > 0 ? 'rose' : 'default'}
                />
              </div>

              {/* Odoo "Tiêu chuẩn" Financial Health Semi-Circle Gauges (6 Ratios) */}
              {(() => {
                const rev = Math.max(dataset.executive.totalRevenueVnd, 1);
                const gpMargin = canViewCost ? dataset.executive.grossMarginPct : 0;
                const estNetMargin = canViewCost
                  ? Math.max(-20, Math.min(100, ((dataset.executive.grossProfitVnd - Math.max(0, dataset.finance.cashOutVnd * 0.25)) / rev) * 100))
                  : 0;
                const currentAssets =
                  dataset.finance.totalLiquidityVnd +
                  dataset.finance.arTotalRemainVnd +
                  dataset.inventory.totalValueVnd;
                const currentLiab = Math.max(dataset.finance.apTotalRemainVnd, 1);
                const currentRatio = currentAssets / currentLiab;
                const cashFlowRatio = dataset.finance.totalLiquidityVnd / currentLiab;
                const dsoDays = Math.min(180, Math.round((dataset.finance.arTotalRemainVnd / rev) * 30));
                const overdueRatio =
                  dataset.finance.arTotalRemainVnd > 0
                    ? (dataset.finance.arOverdueVnd / dataset.finance.arTotalRemainVnd) * 100
                    : 0;

                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <OdooFinancialGaugeCard
                      title="Biên lợi nhuận gộp"
                      formula="(Doanh thu - Giá vốn) / Doanh thu"
                      value={gpMargin}
                      displayValue={canViewCost ? `${gpMargin.toFixed(1)}%` : 'RBAC'}
                      min={0}
                      max={100}
                      status={gpMargin >= 35 ? 'good' : gpMargin >= 20 ? 'warn' : 'risk'}
                      statusLabel={gpMargin >= 35 ? 'Hiệu quả cao' : gpMargin >= 20 ? 'Ổn định' : 'Cần tối ưu'}
                      benchmarks={['> 35%: Biên lợi nhuận rất khỏe', '< 20%: Cần rà soát giá vốn COGS']}
                    />
                    <OdooFinancialGaugeCard
                      title="Biên lợi nhuận ròng ước tính"
                      formula="Lợi nhuận sau chi phí / Doanh thu"
                      value={Math.max(0, estNetMargin)}
                      displayValue={canViewCost ? `${estNetMargin.toFixed(1)}%` : 'RBAC'}
                      min={0}
                      max={60}
                      status={estNetMargin >= 12 ? 'good' : estNetMargin >= 5 ? 'warn' : 'risk'}
                      statusLabel={estNetMargin >= 12 ? 'Tăng trưởng tốt' : estNetMargin >= 5 ? 'Trung bình' : 'Biên mỏng'}
                      benchmarks={['> 12%: Vận hành sinh lời tốt', '< 5%: Cần kiểm soát chi phí cố định']}
                    />
                    <OdooFinancialGaugeCard
                      title="Hệ số Thanh toán hiện hành"
                      formula="(Tiền + AR + Tồn kho) / Nợ ngắn hạn AP"
                      value={Math.min(5, currentRatio)}
                      displayValue={`${Math.min(99, currentRatio).toFixed(1)}x`}
                      min={0}
                      max={5}
                      status={currentRatio >= 1.5 ? 'good' : currentRatio >= 1 ? 'warn' : 'risk'}
                      statusLabel={currentRatio >= 1.5 ? 'Thanh khoản vững' : currentRatio >= 1 ? 'An toàn' : 'Cảnh báo'}
                      benchmarks={['> 1.5x: Khả năng chi trả ngắn hạn mạnh', '< 1.0x: Rủi ro thiếu hụt vốn lưu động']}
                    />
                    <OdooFinancialGaugeCard
                      title="Tỷ lệ Tiền mặt / Công nợ AP"
                      formula="(TK 111 + TK 112) / Phải trả AP 331"
                      value={Math.min(4, cashFlowRatio)}
                      displayValue={`${Math.min(99, cashFlowRatio).toFixed(1)}x`}
                      min={0}
                      max={4}
                      status={cashFlowRatio >= 1 ? 'good' : cashFlowRatio >= 0.5 ? 'warn' : 'risk'}
                      statusLabel={cashFlowRatio >= 1 ? 'Tự chủ dòng tiền' : cashFlowRatio >= 0.5 ? 'Cân đối' : 'Cần thu hồi AR'}
                      benchmarks={['> 1.0x: Tiền mặt sẵn sàng trả hết AP', '< 0.5x: Cần đẩy nhanh thu công nợ']}
                    />
                    <OdooFinancialGaugeCard
                      title="Kỳ thu hồi công nợ (DSO)"
                      formula="(AR 131 / Doanh thu kỳ) × 30 ngày"
                      value={180 - dsoDays}
                      displayValue={`${dsoDays} ngày`}
                      min={0}
                      max={180}
                      status={dsoDays <= 35 ? 'good' : dsoDays <= 60 ? 'warn' : 'risk'}
                      statusLabel={dsoDays <= 35 ? 'Thu hồi nhanh' : dsoDays <= 60 ? 'Chấp nhận được' : 'Thu chậm'}
                      benchmarks={['< 35 ngày: Dòng tiền xoay vòng nhanh', '> 60 ngày: Cần siết hạn mức công nợ']}
                    />
                    <OdooFinancialGaugeCard
                      title="Tỷ lệ Công nợ AR Quá hạn"
                      formula="AR quá hạn / Tổng dư nợ AR 131"
                      value={100 - overdueRatio}
                      displayValue={`${overdueRatio.toFixed(1)}%`}
                      min={0}
                      max={100}
                      status={overdueRatio <= 10 ? 'good' : overdueRatio <= 25 ? 'warn' : 'risk'}
                      statusLabel={overdueRatio <= 10 ? 'Kiểm soát tốt' : overdueRatio <= 25 ? 'Cần nhắc nợ' : 'Rủi ro cao'}
                      benchmarks={['< 10%: Chất lượng công nợ rất tốt', '> 25%: Ưu tiên thu hồi nợ quá hạn']}
                    />
                  </div>
                );
              })()}

              {/* Odoo Finance Bar & Donut Charts: AR/AP Aging + Cash/Bank Liquidity */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooMultiBarChart
                    title="Biểu đồ Tuổi nợ Phải thu (AR 131) vs Phải trả (AP 331)"
                    subtitle="So sánh dư nợ theo 4 khung hạn thanh toán"
                    data={dataset.finance.arAging.map((b, idx) => ({
                      bucket: b.bucket,
                      ar: b.amountVnd,
                      ap: dataset.finance.apAging[idx]?.amountVnd || 0,
                    }))}
                    xKey="bucket"
                    valueFormat="vnd"
                    height={225}
                    series={[
                      { key: 'ar', label: 'Phải thu AR 131', color: ODOO_PASTELS.blue },
                      { key: 'ap', label: 'Phải trả AP 331', color: ODOO_PASTELS.rose },
                    ]}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Cơ cấu Thanh khoản Quỹ 111 & Ngân hàng 112"
                    subtitle="Phân bổ tiền mặt khả dụng toàn hệ thống"
                    data={dataset.finance.vaultRows
                      .filter((v) => v.currentVnd > 0)
                      .map((v) => ({
                        name: `${v.name} (${v.accountCode})`,
                        value: v.currentVnd,
                      }))}
                    centerLabel="Tổng thanh khoản"
                    centerValue={fmtCompactVnd(dataset.finance.totalLiquidityVnd)}
                    valueMode="vnd"
                    height={225}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2.5">
                    Phân tích Tuổi nợ Phải thu (AR 131) & Phải trả (AP 331)
                  </h4>
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-[11px] text-slate-500 dark:border-slate-800">
                        <th className="py-2 text-left">Khung tuổi nợ</th>
                        <th className="py-2 text-right">AR 131</th>
                        <th className="py-2 text-right">AP 331</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {dataset.finance.arAging.map((b, idx) => (
                        <tr key={b.bucket}>
                          <td className="py-2 font-medium text-slate-800 dark:text-slate-200">{b.bucket}</td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold text-sky-700 dark:text-sky-400">
                            {fmtVnd(b.amountVnd)}{' '}
                            <span className="text-[10px] font-normal text-slate-400">({b.count})</span>
                          </td>
                          <td className="py-2 text-right font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                            {fmtVnd(dataset.finance.apAging[idx]?.amountVnd || 0)}{' '}
                            <span className="text-[10px] font-normal text-slate-400">
                              ({dataset.finance.apAging[idx]?.count || 0})
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400 mb-2.5">
                    Số dư Sổ quỹ 111 & Tài khoản Ngân hàng 112
                  </h4>
                  <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {dataset.finance.vaultRows.map((v) => (
                      <div key={v.code} className="flex items-center justify-between py-2">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {v.name}{' '}
                            <span className="font-mono text-[10px] text-teal-700 dark:text-teal-400">
                              TK {v.accountCode}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {v.code} · Thủ quỹ: {v.custodianName}
                          </div>
                        </div>
                        <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white shrink-0">
                          {fmtVnd(v.currentVnd)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 8: SẢN XUẤT MRP/QC, BẢO TRÌ & ĐỘI XE                     */}
          {/* =============================================================== */}
          {activePillar === 'mrp_fleet' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Lệnh Sản xuất MRP"
                  value={`${dataset.mrpFleet.moDone} / ${dataset.mrpFleet.moTotal}`}
                  sub={`SX ${dataset.mrpFleet.moProducedQty}/${dataset.mrpFleet.moPlannedQty} · Phế ${dataset.mrpFleet.moScrapQty}`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Tỷ lệ Đạt QC"
                  value={`${dataset.mrpFleet.qcPassRatePct.toFixed(1)}%`}
                  sub={`${dataset.mrpFleet.qcTotal} phiếu kiểm định · GT ${fmtCompactVnd(dataset.mrpFleet.moTotalCostVnd)}`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Bảo trì Thiết bị"
                  value={`${dataset.mrpFleet.maintOpen} phiếu mở`}
                  sub={`Dự toán ${fmtCompactVnd(dataset.mrpFleet.maintEstimatedCostVnd)} (${dataset.mrpFleet.maintTotal} phiếu)`}
                  tone={dataset.mrpFleet.maintOpen > 0 ? 'amber' : 'emerald'}
                />
                <KpiScoreCard
                  label="Đội xe Vận hành"
                  value={`${dataset.mrpFleet.fleetActive} / ${dataset.mrpFleet.fleetTotal} xe`}
                  sub={`Chi phí tháng ${fmtCompactVnd(dataset.mrpFleet.fleetMonthlyCostVnd)} · ${dataset.mrpFleet.fleetExpiringDocsCount} sắp hạn ĐK/BH`}
                />
              </div>

              {/* Odoo Manufacturing & Fleet Charts */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooMultiBarChart
                    title="Sản lượng Thực tế vs Kế hoạch theo Lệnh Sản xuất (MRP)"
                    subtitle="Theo dõi tiến độ hoàn thành & tỷ lệ phế phẩm từng lệnh"
                    data={dataset.mrpFleet.moRows.slice(0, 8).map((m) => ({
                      name: m.productName,
                      planned: m.plannedQty,
                      produced: m.producedQty,
                      scrap: m.scrapQty,
                    }))}
                    xKey="name"
                    valueFormat="count"
                    height={225}
                    series={[
                      { key: 'planned', label: 'Kế hoạch', color: ODOO_PASTELS.blue },
                      { key: 'produced', label: 'Đã sản xuất', color: ODOO_PASTELS.mint },
                      { key: 'scrap', label: 'Phế phẩm', color: ODOO_PASTELS.rose },
                    ]}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooDonutChart
                    title="Cơ cấu Chi phí Vận hành Đội xe theo Biển số"
                    subtitle="Phân bổ nhiên liệu, bảo dưỡng & cầu đường trong tháng"
                    data={dataset.mrpFleet.fleetRows
                      .filter((f) => f.monthlyCostVnd > 0)
                      .slice(0, 6)
                      .map((f) => ({
                        name: `${f.plateNumber} (${f.driverName})`,
                        value: f.monthlyCostVnd,
                      }))}
                    centerLabel="Tổng CP đội xe"
                    centerValue={fmtCompactVnd(dataset.mrpFleet.fleetMonthlyCostVnd)}
                    valueMode="vnd"
                    height={225}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Tiến độ Lệnh Sản xuất (MRP)
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Lệnh / Thành phẩm</th>
                          <th className="py-2 px-2 text-right">Thực / KH</th>
                          <th className="py-2 px-2 text-right">Giá thành</th>
                          <th className="py-2 px-3 text-left">TT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.mrpFleet.moRows.map((m) => (
                          <tr key={m.code}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white">{m.productName}</div>
                              <div className="text-[11px] text-slate-500">
                                {m.code} · {m.assignee}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {m.producedQty}/{m.plannedQty}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtCompactVnd(m.totalCostVnd)}
                            </td>
                            <td className="py-2 px-3 text-[11px] font-medium">{m.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Đội xe & Hạn Đăng kiểm / Bảo hiểm
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Biển số / Tài xế</th>
                          <th className="py-2 px-2 text-left">Hạn ĐK</th>
                          <th className="py-2 px-2 text-right">CP Tháng</th>
                          <th className="py-2 px-3 text-left">TT</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.mrpFleet.fleetRows.map((f) => (
                          <tr key={f.plateNumber}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white">
                                {f.plateNumber} · {f.model}
                              </div>
                              <div className="text-[11px] text-slate-500">{f.driverName}</div>
                            </td>
                            <td className="py-2 px-2 font-mono text-[11px]">{f.inspectionDueDate}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtCompactVnd(f.monthlyCostVnd)}
                            </td>
                            <td className="py-2 px-3 text-[11px] font-medium">{f.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* PILLAR 9: NHÂN SỰ HRM, MARKETING/CRM & LUỒNG PHÊ DUYỆT          */}
          {/* =============================================================== */}
          {activePillar === 'hrm_mkt_approval' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
                <KpiScoreCard
                  label="Nhân sự & Quỹ lương Tháng"
                  value={`${dataset.hrmMktApproval.employeesActive} NS`}
                  sub={`Quỹ lương ${fmtCompactVnd(dataset.hrmMktApproval.monthlyPayrollVnd)} · KPI TB ${dataset.hrmMktApproval.avgAppraisalScore.toFixed(1)}`}
                  tone="teal"
                />
                <KpiScoreCard
                  label="Nghỉ phép & Tuyển dụng"
                  value={`${dataset.hrmMktApproval.leavesPending} đơn chờ`}
                  sub={`${dataset.hrmMktApproval.candidatesTotal} ứng viên · ${dataset.hrmMktApproval.candidatesHired} đã tuyển`}
                />
                <KpiScoreCard
                  label="Marketing, Loyalty & CRM"
                  value={`${dataset.hrmMktApproval.loyaltyMembersCount} hội viên`}
                  sub={`${dataset.hrmMktApproval.activePromosCount} CTKM · ${dataset.hrmMktApproval.eventsCount} sự kiện · ${dataset.hrmMktApproval.crmLeadsCount} lead`}
                  tone="emerald"
                />
                <KpiScoreCard
                  label="Luồng Phê duyệt Đa cấp"
                  value={`${dataset.hrmMktApproval.approvalsPending} chờ duyệt`}
                  sub={`Giá trị chờ ${fmtCompactVnd(dataset.hrmMktApproval.approvalsPendingValueVnd)} · Đã duyệt ${dataset.hrmMktApproval.approvalsApproved}`}
                  tone={dataset.hrmMktApproval.approvalsPending > 0 ? 'amber' : 'emerald'}
                />
              </div>

              {/* Odoo HR Salary Analysis + CRM/Approval Funnel & Approval Status Donut */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-3.5">
                <div className="xl:col-span-7">
                  <OdooMultiBarChart
                    title="Phân tích Quỹ lương theo Phòng ban (Salary Analysis)"
                    subtitle="So sánh quỹ lương tháng giữa các khối phòng ban"
                    data={dataset.hrmMktApproval.deptRows.slice(0, 8).map((d) => ({
                      name: d.department,
                      payroll: d.payrollVnd,
                      avgPerPerson: d.headcount > 0 ? Math.round(d.payrollVnd / d.headcount) : 0,
                    }))}
                    xKey="name"
                    valueFormat="vnd"
                    height={225}
                    series={[
                      { key: 'payroll', label: 'Tổng quỹ lương', color: ODOO_PASTELS.blue },
                      { key: 'avgPerPerson', label: 'Lương TB / NS', color: ODOO_PASTELS.mint },
                    ]}
                  />
                </div>
                <div className="xl:col-span-5">
                  <OdooConversionFunnel
                    title="Phễu Chuyển đổi CRM & Hội viên (Pipeline Funnel)"
                    subtitle="Hành trình từ Hội viên / Lead đến Đơn hàng thực tế"
                    stages={[
                      {
                        label: 'Hội viên & Lead CRM',
                        count:
                          dataset.hrmMktApproval.loyaltyMembersCount +
                          dataset.hrmMktApproval.crmLeadsCount,
                        sublabel: `${dataset.hrmMktApproval.activePromosCount} CTKM đang chạy`,
                        color: ODOO_PASTELS.blue,
                      },
                      {
                        label: 'Báo giá / Cơ hội',
                        count: Math.max(
                          dataset.executive.quotationsCount,
                          dataset.executive.totalOrdersCount,
                        ),
                        sublabel: 'Đã tiếp cận & tư vấn',
                        color: ODOO_PASTELS.rose,
                      },
                      {
                        label: 'Đơn hàng chốt thành công',
                        count: dataset.executive.totalOrdersCount,
                        sublabel: fmtCompactVnd(dataset.executive.totalRevenueVnd),
                        color: ODOO_PASTELS.mint,
                      },
                      {
                        label: 'Phiếu duyệt hoàn tất',
                        count: dataset.hrmMktApproval.approvalsApproved,
                        sublabel: `${dataset.hrmMktApproval.approvalsPending} phiếu đang chờ`,
                        color: ODOO_PASTELS.peach,
                      },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <OdooDonutChart
                  title="Cơ cấu Trạng thái Luồng Phê duyệt Đa cấp"
                  subtitle="Tỷ lệ phiếu đã duyệt, chờ duyệt & khác"
                  data={[
                    { name: 'Đã phê duyệt', value: dataset.hrmMktApproval.approvalsApproved, color: ODOO_PASTELS.mint },
                    { name: 'Đang chờ duyệt', value: dataset.hrmMktApproval.approvalsPending, color: ODOO_PASTELS.peach },
                    {
                      name: 'Từ chối / Khác',
                      value: Math.max(
                        0,
                        dataset.hrmMktApproval.approvalsTotal -
                          dataset.hrmMktApproval.approvalsApproved -
                          dataset.hrmMktApproval.approvalsPending,
                      ),
                      color: ODOO_PASTELS.rose,
                    },
                  ]}
                  centerLabel="Tổng phiếu duyệt"
                  centerValue={String(dataset.hrmMktApproval.approvalsTotal)}
                  valueMode="count"
                  height={200}
                />
                <OdooDonutChart
                  title="Phân bổ Nhân sự theo Phòng ban"
                  subtitle="Cơ cấu quân số đang làm việc toàn doanh nghiệp"
                  data={dataset.hrmMktApproval.deptRows.slice(0, 7).map((d) => ({
                    name: d.department,
                    value: d.headcount,
                  }))}
                  centerLabel="Tổng nhân sự"
                  centerValue={`${dataset.hrmMktApproval.employeesActive} NS`}
                  valueMode="count"
                  height={200}
                />
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Cơ cấu Nhân sự & Quỹ lương theo Phòng ban
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Phòng ban</th>
                          <th className="py-2 px-2 text-right">NS</th>
                          <th className="py-2 px-2 text-right">Quỹ lương</th>
                          <th className="py-2 px-3 text-right">Điểm 360°</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.hrmMktApproval.deptRows.map((d) => (
                          <tr key={d.department}>
                            <td className="py-2 px-3 font-semibold text-slate-900 dark:text-white">{d.department}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">{d.headcount}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtCompactVnd(d.payrollVnd)}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-teal-700">
                              {d.avgScore || '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800">
                    <h4 className="text-xs font-bold text-teal-700 dark:text-teal-400">
                      Phiếu Trình duyệt Gần nhất ({dataset.hrmMktApproval.approvalRows.length})
                    </h4>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                        <tr>
                          <th className="py-2 px-3 text-left">Phiếu / Người gửi</th>
                          <th className="py-2 px-2 text-right">Giá trị</th>
                          <th className="py-2 px-3 text-left">Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {dataset.hrmMktApproval.approvalRows.slice(0, 10).map((a) => (
                          <tr key={a.code}>
                            <td className="py-2 px-3">
                              <div className="font-semibold text-slate-900 dark:text-white truncate max-w-[220px]">
                                {a.code} · {a.title}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {a.requesterName} · {a.department}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums font-semibold">
                              {fmtCompactVnd(a.amountVnd)}
                            </td>
                            <td className="py-2 px-3 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                              {a.status}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
