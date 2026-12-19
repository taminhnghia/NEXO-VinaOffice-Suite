import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  FileSpreadsheet,
  Plus,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload } from '../types';

interface VinaCashflowModalProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}

type TxType = 'in' | 'out';

interface CashflowTx {
  id: string;
  date: string; // YYYY-MM-DD
  type: TxType;
  category: string;
  description: string;
  amount: number;
}

const STORAGE_KEY = 'vinaoffice_cashflow_v1';

const IN_CATEGORIES = ['Doanh thu bán hàng', 'Thu công nợ khách hàng', 'Tạm ứng / Vốn góp', 'Thu khác'];
const OUT_CATEGORIES = ['Lương & BHXH', 'Thuê văn phòng & Điện nước', 'Nhập hàng / NCC', 'Marketing & Quảng cáo', 'Thuế & Lệ phí', 'Chi vận hành khác'];

function todayIso(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86400_000).toISOString().slice(0, 10);
}

function loadTx(): CashflowTx[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    { id: 'cf1', date: todayIso(-14), type: 'in', category: 'Doanh thu bán hàng', description: 'Thanh toán Hợp đồng Minh Long đợt 1', amount: 120_000_000 },
    { id: 'cf2', date: todayIso(-10), type: 'out', category: 'Thuê văn phòng & Điện nước', description: 'Tiền thuê văn phòng tháng hiện tại', amount: 32_000_000 },
    { id: 'cf3', date: todayIso(-6), type: 'out', category: 'Lương & BHXH', description: 'Chi lương đội ngũ kỹ thuật & kinh doanh', amount: 78_000_000 },
    { id: 'cf4', date: todayIso(-2), type: 'in', category: 'Thu công nợ khách hàng', description: 'Thu công nợ gói bảo trì An Phát', amount: 68_500_000 },
    { id: 'cf5', date: todayIso(0), type: 'out', category: 'Marketing & Quảng cáo', description: 'Ngân sách chạy chiến dịch khách hàng mới', amount: 14_500_000 },
  ];
}

function saveTx(list: CashflowTx[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

function fmtVnd(n: number): string {
  return Math.round(n).toLocaleString('vi-VN');
}

export const VinaCashflowModal: React.FC<VinaCashflowModalProps> = ({
  lang,
  onCreateExcelDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [txs, setTxs] = useState<CashflowTx[]>(() => loadTx());
  const [filterType, setFilterType] = useState<'all' | TxType>('all');

  // Form
  const [txType, setTxType] = useState<TxType>('in');
  const [date, setDate] = useState(todayIso(0));
  const [category, setCategory] = useState(IN_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');

  const updateAndSave = (next: CashflowTx[]) => {
    setTxs(next);
    saveTx(next);
  };

  const totals = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    txs.forEach((t) => {
      if (t.type === 'in') totalIn += t.amount;
      else totalOut += t.amount;
    });
    return { totalIn, totalOut, balance: totalIn - totalOut };
  }, [txs]);

  const chartData = useMemo(() => {
    const map = new Map<string, { bucket: string; thu: number; chi: number }>();
    const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
    sorted.forEach((t) => {
      const key = t.date.slice(0, 7); // YYYY-MM
      const cur = map.get(key) || { bucket: key, thu: 0, chi: 0 };
      if (t.type === 'in') cur.thu += Math.round(t.amount / 1_000_000);
      else cur.chi += Math.round(t.amount / 1_000_000);
      map.set(key, cur);
    });
    return Array.from(map.values());
  }, [txs]);

  const filteredTxs = useMemo(
    () =>
      txs
        .filter((t) => (filterType === 'all' ? true : t.type === filterType))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [txs, filterType]
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const val = Number(amount.replace(/[^\d]/g, ''));
    if (!description.trim() || !val) return;
    const created: CashflowTx = {
      id: `cf_${Date.now()}`,
      date: date || todayIso(0),
      type: txType,
      category,
      description: description.trim(),
      amount: val,
    };
    updateAndSave([created, ...txs]);
    setDescription('');
    setAmount('');
  };

  const handleExportSheet = () => {
    const cells: Record<string, string> = {
      A1: 'Ngày',
      B1: 'Loại',
      C1: 'Danh mục',
      D1: 'Diễn giải',
      E1: 'Thu (VNĐ)',
      F1: 'Chi (VNĐ)',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e293b', color: '#ffffff' };
    });

    const sorted = [...txs].sort((a, b) => a.date.localeCompare(b.date));
    sorted.forEach((t, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = t.date;
      cells[`B${r}`] = t.type === 'in' ? 'Phiếu Thu' : 'Phiếu Chi';
      cells[`C${r}`] = t.category;
      cells[`D${r}`] = t.description;
      cells[`E${r}`] = t.type === 'in' ? String(t.amount) : '0';
      cells[`F${r}`] = t.type === 'out' ? String(t.amount) : '0';
      styles[`E${r}`] = { format: 'vnd', align: 'right', color: '#059669' };
      styles[`F${r}`] = { format: 'vnd', align: 'right', color: '#be123c' };
    });

    const sumRow = sorted.length + 2;
    cells[`D${sumRow}`] = 'TỔNG THU / TỔNG CHI';
    cells[`E${sumRow}`] = `=SUM(E2:E${sumRow - 1})`;
    cells[`F${sumRow}`] = `=SUM(F2:F${sumRow - 1})`;
    styles[`D${sumRow}`] = { bold: true };
    styles[`E${sumRow}`] = { bold: true, format: 'vnd', align: 'right', color: '#059669' };
    styles[`F${sumRow}`] = { bold: true, format: 'vnd', align: 'right', color: '#be123c' };

    const balRow = sumRow + 1;
    cells[`D${balRow}`] = 'TỒN QUỸ CUỐI KỲ';
    cells[`E${balRow}`] = `=E${sumRow}-F${sumRow}`;
    styles[`D${balRow}`] = { bold: true };
    styles[`E${balRow}`] = { bold: true, format: 'vnd', align: 'right', color: '#1d4ed8' };

    onCreateExcelDoc(
      `Sổ Quỹ Thu Chi (${new Date().toLocaleDateString('vi-VN')})`,
      {
        sheets: [{ id: 'cashbook', name: 'Sổ Quỹ Tiền Mặt', cells, styles, freezeRow1: true }],
        activeSheetId: 'cashbook',
      },
      'Sổ Quỹ SME'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-400 flex items-center justify-center shrink-0">
              <Wallet className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Sổ Quỹ Thu – Chi & Dòng tiền Hộ Kinh doanh / SME' : 'SME Cashbook & Cashflow Tracker'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Ghi nhanh phiếu thu/chi · Cảnh báo âm quỹ · Xuất Sổ Quỹ VinaSheet chuẩn công thức =SUM()'
                  : 'Log income/expenses · Real-time balance alert · Export formula-ready VinaSheet'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* KPI + Form */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-3">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{isVi ? 'Tổng Thu' : 'Total Inflow'}</div>
              <div className="text-base sm:text-lg font-bold text-emerald-600 dark:text-emerald-400">
                +{fmtVnd(totals.totalIn)}₫
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{isVi ? 'Tổng Chi' : 'Total Outflow'}</div>
              <div className="text-base sm:text-lg font-bold text-rose-600 dark:text-rose-400">
                -{fmtVnd(totals.totalOut)}₫
              </div>
            </div>
            <div
              className={`p-3 rounded-xl border ${
                totals.balance < 0
                  ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                {totals.balance < 0 && <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />}
                {isVi ? 'Tồn Quỹ hiện tại' : 'Net Balance'}
              </div>
              <div
                className={`text-base sm:text-lg font-bold ${
                  totals.balance < 0 ? 'text-rose-600' : 'text-blue-600 dark:text-blue-400'
                }`}
              >
                {fmtVnd(totals.balance)}₫
              </div>
            </div>
          </div>

          <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <div className="sm:col-span-2 grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  setTxType('in');
                  setCategory(IN_CATEGORIES[0]);
                }}
                className={`py-1.5 rounded-lg text-xs font-bold border ${
                  txType === 'in'
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600'
                }`}
              >
                + Thu
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('out');
                  setCategory(OUT_CATEGORIES[0]);
                }}
                className={`py-1.5 rounded-lg text-xs font-bold border ${
                  txType === 'out'
                    ? 'border-rose-600 bg-rose-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600'
                }`}
              >
                - Chi
              </button>
            </div>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5"
            >
              {(txType === 'in' ? IN_CATEGORIES : OUT_CATEGORIES).map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={isVi ? 'Nội dung khoản thu/chi...' : 'Description...'}
              className="sm:col-span-3 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            />
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={isVi ? 'Số tiền (VNĐ)' : 'Amount'}
              className="sm:col-span-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
            />
            <button
              type="submit"
              className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold py-1.5"
              title={isVi ? 'Ghi sổ' : 'Add'}
            >
              <Plus className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Body: List + Chart */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          <div className="lg:col-span-7 p-4 overflow-y-auto space-y-2 border-r border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? `Nhật ký Giao dịch (${filteredTxs.length})` : `Transactions (${filteredTxs.length})`}
              </span>
              <div className="flex items-center gap-1 text-xs">
                {(['all', 'in', 'out'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFilterType(f)}
                    className={`px-2 py-0.5 rounded-md font-semibold ${
                      filterType === f
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {f === 'all' ? (isVi ? 'Tất cả' : 'All') : f === 'in' ? 'Thu' : 'Chi'}
                  </button>
                ))}
              </div>
            </div>

            {filteredTxs.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                      t.type === 'in'
                        ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600'
                        : 'bg-rose-50 dark:bg-rose-950/50 text-rose-600'
                    }`}
                  >
                    {t.type === 'in' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{t.description}</div>
                    <div className="text-[11px] text-slate-500">
                      {t.date} · {t.category}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-xs font-mono font-bold ${
                      t.type === 'in' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {t.type === 'in' ? '+' : '-'}
                    {fmtVnd(t.amount)}₫
                  </span>
                  <button
                    type="button"
                    onClick={() => updateAndSave(txs.filter((x) => x.id !== t.id))}
                    className="p-1 text-slate-400 hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 p-4 flex flex-col justify-between bg-slate-50/50 dark:bg-slate-950/40">
            <div>
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
                {isVi ? 'Biểu đồ Dòng tiền theo tháng (Triệu VNĐ)' : 'Monthly Cashflow (M VND)'}
              </div>
              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="bucket" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="thu" name={isVi ? 'Tổng Thu (tr)' : 'Inflow'} fill="#059669" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="chi" name={isVi ? 'Tổng Chi (tr)' : 'Outflow'} fill="#e11d48" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
            <p className="text-[11px] text-slate-500">
              {isVi
                ? 'Dữ liệu lưu tự động trên máy. Xuất Sổ Quỹ VinaSheet bất cứ lúc nào để gửi kế toán hoặc đối chiếu ngân hàng.'
                : 'Auto-saved locally. Export to VinaSheet anytime with live =SUM() formulas.'}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <button
            type="button"
            onClick={handleExportSheet}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            {isVi ? 'Xuất Sổ Quỹ Tiền Mặt VinaSheet' : 'Export Cashbook VinaSheet'}
          </button>
        </div>
      </div>
    </div>
  );
};
