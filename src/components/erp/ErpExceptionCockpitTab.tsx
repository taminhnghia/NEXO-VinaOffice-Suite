import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  CheckCircle2,
  Download,
  GitMerge,
  Loader2,
  RefreshCw,
  Scale,
  Send,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { ErpVirtualTable, type ErpVirtualColumn } from './ErpVirtualTable';
import { ErpSavedViewsBar, type ErpSavedViewItem } from './ErpSavedViewsBar';

type CockpitSection = 'exceptions' | 'so_pipeline' | 'po_three_way' | 'gl_drilldown';

interface ExceptionItem {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: string;
  code: string;
  title: string;
  detail: string;
  amountVnd: number;
  ageHours: number;
  targetSubModule: ErpSubModuleId;
}

interface SoPipelineRow {
  id: string;
  code: string;
  customerName: string;
  channel: string;
  totalVnd: number;
  status: string;
  ageHours: number;
  completedCount: number;
  isStuck: boolean;
  bottleneck: string;
  stages: {
    ordered: boolean;
    dispatched: boolean;
    delivered: boolean;
    arPosted: boolean;
    paid: boolean;
    glPosted: boolean;
  };
  refs: {
    warehouseTransferCode: string;
    arCode: string;
    revenueJournalCode: string;
    cogsJournalCode: string;
  };
}

interface ThreeWayRow {
  id: string;
  code: string;
  itemName: string;
  vendorName: string;
  poQty: number;
  poAmountVnd: number;
  receivedQty: number;
  vendorBillQty: number;
  vendorBillAmountVnd: number;
  qtyDeltaPoGrn: number;
  qtyDeltaGrnBill: number;
  amountVarianceVnd: number;
  variancePct: number;
  threeWayStatus: 'pending' | 'matched' | 'discrepancy';
  resolvedBy: string;
}

interface GlLineRow {
  id: string;
  journalCode: string;
  date: string;
  reference: string;
  source: string;
  accountCode: string;
  accountName: string;
  description: string;
  debitVnd: number;
  creditVnd: number;
}

interface TrialBalanceSummary {
  balanced: boolean;
  entryCount: number;
  totalDebitVnd: number;
  totalCreditVnd: number;
  diffVnd: number;
  unbalancedEntries: Array<{ code: string; debitVnd: number; creditVnd: number; diffVnd: number }>;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} ₫`;

function csvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const QUICK_GL_ACCOUNTS = ['111', '112', '131', '156', '331', '334', '511', '632', '642'];

const EXCEPTION_VIEWS: ErpSavedViewItem<{ severity: string; category: string }>[] = [
  { id: 'all', label: 'Tất cả', filter: { severity: 'all', category: 'all' }, builtin: true },
  { id: 'crit', label: 'Nghiêm trọng', filter: { severity: 'critical', category: 'all' }, builtin: true },
  { id: 'money', label: 'Công nợ 131/331', filter: { severity: 'all', category: 'ar_overdue' }, builtin: true },
  { id: 'po', label: 'Lệch PO 3 bên', filter: { severity: 'all', category: 'po_3way' }, builtin: true },
  { id: 'fefo', label: 'Lô cận hạn FEFO', filter: { severity: 'all', category: 'fefo_expiry' }, builtin: true },
];

interface ErpExceptionCockpitTabProps {
  state: ErpSuiteState;
  onNavigateModule: (sub: ErpSubModuleId) => void;
}

export const ErpExceptionCockpitTab: React.FC<ErpExceptionCockpitTabProps> = ({
  state,
  onNavigateModule,
}) => {
  const [section, setSection] = useState<CockpitSection>('exceptions');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [stateVersion, setStateVersion] = useState<number>(state.stateVersion || 1);

  // Exceptions
  const [exceptions, setExceptions] = useState<ExceptionItem[]>([]);
  const [excSummary, setExcSummary] = useState({ total: 0, critical: 0, warning: 0, info: 0, totalRiskVnd: 0 });
  const [excFilter, setExcFilter] = useState({ severity: 'all', category: 'all' });
  const [activeViewId, setActiveViewId] = useState<string | null>('all');
  const [sendingAlert, setSendingAlert] = useState(false);

  // SO Pipeline
  const [soRows, setSoRows] = useState<SoPipelineRow[]>([]);
  const [soOnlyStuck, setSoOnlyStuck] = useState(false);

  // PO 3-Way
  const [poRows, setPoRows] = useState<ThreeWayRow[]>([]);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // GL Drill-Down & Trial Balance
  const [glAccount, setGlAccount] = useState('131');
  const [glLines, setGlLines] = useState<GlLineRow[]>([]);
  const [glTotals, setGlTotals] = useState({ totalDebitVnd: 0, totalCreditVnd: 0, netBalanceVnd: 0 });
  const [tbSummary, setTbSummary] = useState<TrialBalanceSummary | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [excRes, soRes, poRes, tbRes] = await Promise.all([
        memberAuthFetch('/api/erp/intelligence/exceptions'),
        memberAuthFetch('/api/erp/intelligence/so-pipeline'),
        memberAuthFetch('/api/erp/intelligence/po-three-way'),
        memberAuthFetch('/api/erp/intelligence/trial-balance-check'),
      ]);
      if (excRes.ok) {
        const d = await excRes.json();
        setExceptions(Array.isArray(d.exceptions) ? d.exceptions : []);
        if (d.summary) setExcSummary(d.summary);
        if (typeof d.stateVersion === 'number') setStateVersion(d.stateVersion);
      }
      if (soRes.ok) {
        const d = await soRes.json();
        setSoRows(Array.isArray(d.rows) ? d.rows : []);
      }
      if (poRes.ok) {
        const d = await poRes.json();
        setPoRows(Array.isArray(d.rows) ? d.rows : []);
      }
      if (tbRes.ok) {
        const d = await tbRes.json();
        setTbSummary(d);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  const loadGlDrilldown = useCallback(async (acc: string) => {
    try {
      const res = await memberAuthFetch(
        `/api/erp/intelligence/gl-drilldown?account=${encodeURIComponent(acc.trim())}`
      );
      if (!res.ok) return;
      const d = await res.json();
      setGlLines(Array.isArray(d.lines) ? d.lines : []);
      setGlTotals({
        totalDebitVnd: Number(d.totalDebitVnd || 0),
        totalCreditVnd: Number(d.totalCreditVnd || 0),
        netBalanceVnd: Number(d.netBalanceVnd || 0),
      });
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll, state.stateVersion]);

  useEffect(() => {
    if (section === 'gl_drilldown') {
      void loadGlDrilldown(glAccount);
    }
  }, [section, glAccount, loadGlDrilldown]);

  const handleDispatchAlert = async () => {
    setSendingAlert(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/intelligence/exceptions/dispatch-alert', {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Không gửi được cảnh báo.');
      setFeedback({
        kind: 'ok',
        text: `Đã gửi bản tin ngoại lệ (${json.count} mục · ${json.critical} nghiêm trọng) tới kênh cảnh báo.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Lỗi gửi cảnh báo ngoại lệ.',
      });
    } finally {
      setSendingAlert(false);
    }
  };

  const handleResolvePo = async (row: ThreeWayRow) => {
    setResolvingId(row.id);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(`/api/erp/intelligence/po-three-way/${row.id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedStateVersion: stateVersion,
          note: `Xác nhận xử lý chênh lệch đối chiếu 3 bên cho ${row.code}`,
        }),
      });
      const json = await res.json();
      if (res.status === 409) {
        setFeedback({ kind: 'err', text: json.error || 'Dữ liệu vừa thay đổi, đang tải lại...' });
        await loadAll();
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Không thể xác nhận đối chiếu.');
      if (typeof json.stateVersion === 'number') setStateVersion(json.stateVersion);
      setFeedback({ kind: 'ok', text: `Đã xác nhận khớp đối chiếu 3 bên cho ${row.code}.` });
      await loadAll();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Lỗi xác nhận đối chiếu 3 bên.',
      });
    } finally {
      setResolvingId(null);
    }
  };

  const handleExportSoCsv = () => {
    const header = ['Ma SO', 'Khach hang', 'Kenh', 'Gia tri', 'Tien do', 'Tuoi (h)', 'Diem ket', 'Phieu kho', 'Cong no', 'But toan DT'];
    const lines = filteredSoRows.map((r) =>
      [
        r.code,
        r.customerName,
        r.channel,
        r.totalVnd,
        `${r.completedCount}/6`,
        r.ageHours,
        r.bottleneck || 'Thong suot',
        r.refs.warehouseTransferCode,
        r.refs.arCode,
        r.refs.revenueJournalCode,
      ]
        .map(csvCell)
        .join(',')
    );
    const csv = '\uFEFF' + [header.map(csvCell).join(','), ...lines].join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `NEXO-SO-Pipeline-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filteredExceptions = useMemo(
    () =>
      exceptions.filter((e) => {
        if (excFilter.severity !== 'all' && e.severity !== excFilter.severity) return false;
        if (excFilter.category !== 'all' && e.category !== excFilter.category) return false;
        return true;
      }),
    [exceptions, excFilter]
  );

  const filteredSoRows = useMemo(
    () => (soOnlyStuck ? soRows.filter((r) => r.isStuck) : soRows),
    [soRows, soOnlyStuck]
  );

  const excColumns: ErpVirtualColumn<ExceptionItem>[] = useMemo(
    () => [
      {
        key: 'sev',
        header: 'Mức độ',
        render: (e) => (
          <span
            className={`text-[10px] font-bold uppercase ${
              e.severity === 'critical'
                ? 'text-rose-600 dark:text-rose-400'
                : e.severity === 'warning'
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-sky-600 dark:text-sky-400'
            }`}
          >
            {e.severity === 'critical' ? 'Nghiêm trọng' : e.severity === 'warning' ? 'Cảnh báo' : 'Thông tin'}
          </span>
        ),
      },
      {
        key: 'code',
        header: 'Mã chứng từ',
        className: 'font-mono text-[11px] font-semibold whitespace-nowrap',
        render: (e) => e.code,
      },
      {
        key: 'title',
        header: 'Nội dung bất thường',
        render: (e) => (
          <div className="min-w-0">
            <div className="font-semibold text-slate-900 dark:text-white truncate">{e.title}</div>
            <div className="text-[11px] text-slate-500 truncate">{e.detail}</div>
          </div>
        ),
      },
      {
        key: 'amt',
        header: 'Giá trị rủi ro',
        headerClassName: 'text-right',
        className: 'text-right font-mono text-[11px] font-semibold whitespace-nowrap',
        render: (e) => (e.amountVnd > 0 ? fmtVnd(e.amountVnd) : '—'),
      },
      {
        key: 'act',
        header: 'Xử lý',
        headerClassName: 'text-right',
        className: 'text-right whitespace-nowrap',
        render: (e) => (
          <button
            type="button"
            onClick={() => onNavigateModule(e.targetSubModule)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <span>Mở</span>
            <ArrowUpRight className="w-3 h-3" />
          </button>
        ),
      },
    ],
    [onNavigateModule]
  );

  const stageDot = (ok: boolean, label: string) => (
    <span
      title={label}
      className={`inline-block w-2.5 h-2.5 rounded-full ${
        ok ? 'bg-emerald-500' : 'bg-slate-200 dark:bg-slate-700'
      }`}
    />
  );

  const soColumns: ErpVirtualColumn<SoPipelineRow>[] = useMemo(
    () => [
      {
        key: 'code',
        header: 'Mã SO / Khách',
        render: (r) => (
          <div className="min-w-0">
            <div className="font-mono font-bold text-slate-900 dark:text-white">{r.code}</div>
            <div className="text-[11px] text-slate-500 truncate">{r.customerName}</div>
          </div>
        ),
      },
      {
        key: 'stages',
        header: '6 Chặng (SO → Kho → Giao → Nợ → Thu → GL)',
        render: (r) => (
          <div className="flex items-center gap-1.5">
            {stageDot(r.stages.ordered, '1. Đã đặt SO')}
            {stageDot(r.stages.dispatched, '2. Đã xuất kho')}
            {stageDot(r.stages.delivered, '3. Đã giao hàng/COD')}
            {stageDot(r.stages.arPosted, '4. Đã ghi nhận công nợ 131')}
            {stageDot(r.stages.paid, '5. Đã thu tiền')}
            {stageDot(r.stages.glPosted, '6. Đã định khoản GL')}
            <span className="ml-1 font-mono text-[10px] font-bold text-slate-500">{r.completedCount}/6</span>
          </div>
        ),
      },
      {
        key: 'val',
        header: 'Giá trị',
        headerClassName: 'text-right',
        className: 'text-right font-mono font-semibold whitespace-nowrap',
        render: (r) => fmtVnd(r.totalVnd),
      },
      {
        key: 'status',
        header: 'Điểm nghẽn',
        render: (r) =>
          r.isStuck ? (
            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">{r.bottleneck}</span>
          ) : (
            <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">Thông suốt</span>
          ),
      },
    ],
    []
  );

  const poColumns: ErpVirtualColumn<ThreeWayRow>[] = useMemo(
    () => [
      {
        key: 'code',
        header: 'Mã PO / NCC',
        render: (r) => (
          <div className="min-w-0">
            <div className="font-mono font-bold text-slate-900 dark:text-white">{r.code}</div>
            <div className="text-[11px] text-slate-500 truncate">{r.vendorName}</div>
          </div>
        ),
      },
      {
        key: 'qty',
        header: 'SL (PO / GRN / HĐ)',
        className: 'font-mono text-[11px] whitespace-nowrap',
        render: (r) => `${r.poQty} / ${r.receivedQty} / ${r.vendorBillQty}`,
      },
      {
        key: 'amt',
        header: 'Giá trị PO vs HĐ NCC',
        headerClassName: 'text-right',
        className: 'text-right font-mono text-[11px] whitespace-nowrap',
        render: (r) => (
          <div>
            <div>{fmtVnd(r.poAmountVnd)}</div>
            <div className={Math.abs(r.variancePct) > 2 ? 'text-rose-600 font-bold' : 'text-slate-500'}>
              HĐ: {r.vendorBillAmountVnd > 0 ? `${fmtVnd(r.vendorBillAmountVnd)} (${r.variancePct}%)` : 'Chưa có'}
            </div>
          </div>
        ),
      },
      {
        key: 'st',
        header: 'Trạng thái',
        render: (r) => (
          <span
            className={`text-[11px] font-bold ${
              r.threeWayStatus === 'matched'
                ? 'text-emerald-600'
                : r.threeWayStatus === 'discrepancy'
                  ? 'text-rose-600'
                  : 'text-amber-600'
            }`}
          >
            {r.threeWayStatus === 'matched'
              ? 'Khớp chuẩn'
              : r.threeWayStatus === 'discrepancy'
                ? 'Lệch đối chiếu'
                : 'Đang chờ'}
          </span>
        ),
      },
      {
        key: 'act',
        header: 'Duyệt',
        headerClassName: 'text-right',
        className: 'text-right whitespace-nowrap',
        render: (r) =>
          r.threeWayStatus === 'discrepancy' ? (
            <button
              type="button"
              disabled={resolvingId === r.id}
              onClick={() => void handleResolvePo(r)}
              className="rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              {resolvingId === r.id ? 'Đang lưu...' : 'Xác nhận khớp'}
            </button>
          ) : (
            <span className="text-[11px] text-slate-400">{r.resolvedBy || '—'}</span>
          ),
      },
    ],
    [resolvingId, stateVersion]
  );

  const glColumns: ErpVirtualColumn<GlLineRow>[] = useMemo(
    () => [
      { key: 'date', header: 'Ngày', className: 'font-mono text-[11px] whitespace-nowrap text-slate-500', render: (l) => l.date },
      { key: 'code', header: 'Bút toán / Ref', render: (l) => <div><div className="font-mono font-semibold">{l.journalCode}</div><div className="text-[10px] text-slate-500">{l.reference}</div></div> },
      { key: 'acc', header: 'TK', className: 'font-mono font-bold text-indigo-700 dark:text-indigo-300', render: (l) => l.accountCode },
      { key: 'desc', header: 'Diễn giải', render: (l) => <div className="truncate max-w-[260px]" title={l.description}>{l.description}</div> },
      { key: 'dr', header: 'Nợ (Debit)', headerClassName: 'text-right', className: 'text-right font-mono text-[11px] whitespace-nowrap', render: (l) => (l.debitVnd > 0 ? fmtVnd(l.debitVnd) : '—') },
      { key: 'cr', header: 'Có (Credit)', headerClassName: 'text-right', className: 'text-right font-mono text-[11px] whitespace-nowrap', render: (l) => (l.creditVnd > 0 ? fmtVnd(l.creditVnd) : '—') },
    ],
    []
  );

  return (
    <div className="space-y-4">
      {/* Header KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-slate-500 truncate">Ngoại lệ nghiêm trọng</div>
          <div className="text-xl font-bold text-rose-600 tabular-nums">{excSummary.critical}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-slate-500 truncate">Cảnh báo cần rà soát</div>
          <div className="text-xl font-bold text-amber-600 tabular-nums">{excSummary.warning}</div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-slate-500 truncate">Tổng giá trị rủi ro</div>
          <div className="text-base sm:text-lg font-bold text-slate-900 dark:text-white font-mono truncate tabular-nums">
            {fmtVnd(excSummary.totalRiskVnd)}
          </div>
        </div>
        <div className="min-w-0 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
          <div className="text-slate-500 truncate">Kiểm toán Nợ = Có (GL)</div>
          <div
            className={`text-sm font-bold flex items-center gap-1 mt-1 ${
              !tbSummary || tbSummary.balanced ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {!tbSummary || tbSummary.balanced ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Cân đối chuẩn</span>
              </>
            ) : (
              <>
                <AlertOctagon className="w-4 h-4 shrink-0" />
                <span>Lệch {fmtVnd(tbSummary.diffVnd)}</span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {([
            ['exceptions', `Ngoại lệ (${excSummary.total})`, AlertTriangle],
            ['so_pipeline', `Đường ống SO (${soRows.length})`, GitMerge],
            ['po_three_way', `Đối chiếu 3 bên PO (${poRows.length})`, Scale],
            ['gl_drilldown', 'Tra cứu Sổ cái GL', BookOpen],
          ] as Array<[CockpitSection, string, React.ComponentType<{ className?: string }>]>).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-semibold border cursor-pointer ${
                section === id
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-[11px] font-mono text-slate-400">Phiên bản dữ liệu: v{stateVersion}</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>
          {section === 'exceptions' && (
            <button
              type="button"
              disabled={sendingAlert}
              onClick={() => void handleDispatchAlert()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
            >
              {sendingAlert ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Gửi cảnh báo TG/Zalo</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg px-3.5 py-2 text-xs font-medium border ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* SECTION 1: EXCEPTIONS */}
      {section === 'exceptions' && (
        <div className="space-y-3">
          <ErpSavedViewsBar
            storageKey="nexo_erp_saved_views_exceptions_v1"
            builtins={EXCEPTION_VIEWS}
            currentFilter={excFilter}
            activeViewId={activeViewId}
            onApplyView={(v) => {
              setExcFilter(v.filter);
              setActiveViewId(v.id);
            }}
          />
          <ErpVirtualTable
            rows={filteredExceptions}
            columns={excColumns}
            rowKey={(e) => e.id}
            emptyText="Hệ thống sạch — chưa ghi nhận ngoại lệ bất thường nào."
          />
        </div>
      )}

      {/* SECTION 2: SO 6-STAGE PIPELINE */}
      {section === 'so_pipeline' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label className="inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={soOnlyStuck}
                onChange={(e) => setSoOnlyStuck(e.target.checked)}
              />
              <span>Chỉ hiển thị đơn đang bị kẹt chặng</span>
            </label>
            <button
              type="button"
              disabled={filteredSoRows.length === 0}
              onClick={handleExportSoCsv}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-40"
            >
              <Download className="w-3 h-3" />
              Xuất CSV Đường ống SO
            </button>
          </div>
          <ErpVirtualTable
            rows={filteredSoRows}
            columns={soColumns}
            rowKey={(r) => r.id}
            emptyText="Chưa có đơn bán hàng (SO) nào phát sinh."
          />
        </div>
      )}

      {/* SECTION 3: PO 3-WAY MATCH */}
      {section === 'po_three_way' && (
        <ErpVirtualTable
          rows={poRows}
          columns={poColumns}
          rowKey={(r) => r.id}
          emptyText="Chưa có đơn mua / RFQ nào để đối chiếu 3 bên."
        />
      )}

      {/* SECTION 4: GL DRILL-DOWN */}
      {section === 'gl_drilldown' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {QUICK_GL_ACCOUNTS.map((acc) => (
                <button
                  key={acc}
                  type="button"
                  onClick={() => setGlAccount(acc)}
                  className={`px-2.5 py-1 rounded-md font-mono font-bold border cursor-pointer ${
                    glAccount === acc
                      ? 'border-indigo-600 bg-indigo-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  TK {acc}
                </button>
              ))}
              <input
                value={glAccount}
                onChange={(e) => setGlAccount(e.target.value)}
                placeholder="Nhập mã TK..."
                className="w-28 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
              />
            </div>
            <div className="flex items-center gap-3 text-xs font-mono">
              <span>Nợ: <strong>{fmtVnd(glTotals.totalDebitVnd)}</strong></span>
              <span>Có: <strong>{fmtVnd(glTotals.totalCreditVnd)}</strong></span>
              <span className="text-indigo-700 dark:text-indigo-300">
                Chênh lệch: <strong>{fmtVnd(glTotals.netBalanceVnd)}</strong>
              </span>
            </div>
          </div>
          <ErpVirtualTable
            rows={glLines}
            columns={glColumns}
            rowKey={(l) => l.id}
            emptyText={`Chưa có bút toán phát sinh cho tài khoản ${glAccount || 'đã chọn'}.`}
          />
        </div>
      )}
    </div>
  );
};
