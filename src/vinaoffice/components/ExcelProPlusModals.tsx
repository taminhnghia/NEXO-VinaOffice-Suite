import React, { useMemo, useState } from 'react';
import { localExcelFormulaCopilot } from '../utils/localOfficeEngine';
import {
  ArrowDownAZ,
  ArrowUpZA,
  Bookmark,
  Calculator,
  Check,
  Filter,
  GitCompare,
  History,
  Image as ImageIcon,
  Loader2,
  Palette,
  Plus,
  QrCode,
  RotateCcw,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  CellStyle,
  ExcelCellEditEntry,
  ExcelCellImage,
  ExcelColumnFilter,
  ExcelConditionalRule,
  ExcelSheet,
} from '../types';
import { evaluateCell } from '../utils/formulaEngine';

// ===========================================================================
// B1. Advanced Conditional Formatting Modal
// ===========================================================================
const RULE_LABELS: Record<ExcelConditionalRule['kind'], { vi: string; en: string; desc: string }> = {
  color_scale_gyr: {
    vi: 'Thang màu Nhiệt (Đỏ → Vàng → Xanh)',
    en: 'Color Scale (Red-Yellow-Green)',
    desc: 'Tô màu nền đậm nhạt theo giá trị từ thấp tới cao',
  },
  color_scale_blue: {
    vi: 'Thang màu Xanh dương (Trắng → Xanh)',
    en: 'Blue Heat Scale',
    desc: 'Tô dải màu xanh dương tăng dần theo độ lớn số liệu',
  },
  icon_arrows: {
    vi: 'Bộ biểu tượng Mũi tên (▲ ► ▼)',
    en: 'Icon Set: Trend Arrows',
    desc: 'Tự gắn mũi tên xanh tăng / vàng trung bình / đỏ giảm',
  },
  icon_traffic: {
    vi: 'Đèn giao thông KPI (🟢 🟡 🔴)',
    en: 'Icon Set: Traffic Lights',
    desc: 'Phân loại 3 ngưỡng KPI Top 33% / Mid / Bottom 33%',
  },
  duplicates: {
    vi: 'Tô nổi Giá trị trùng lặp (Duplicates)',
    en: 'Highlight Duplicates',
    desc: 'Đánh dấu đỏ hồng mọi ô bị trùng nội dung trong vùng',
  },
  top10pct: {
    vi: 'Tô nổi Top 10% giá trị cao nhất',
    en: 'Top 10% Highest Values',
    desc: 'Làm nổi bật nhóm dẫn đầu xuất sắc nhất vùng số liệu',
  },
  above_avg: {
    vi: 'Trên mức Trung bình (Above Average)',
    en: 'Above Average',
    desc: 'Tô xanh nhẹ tất cả các ô lớn hơn giá trị trung bình',
  },
  below_avg: {
    vi: 'Dưới mức Trung bình (Below Average)',
    en: 'Below Average',
    desc: 'Tô cam nhạt tất cả các ô thấp hơn giá trị trung bình',
  },
};

export const ConditionalFormatModal: React.FC<{
  lang: AppLanguage;
  selectionRange: string;
  rules: ExcelConditionalRule[];
  onAddRule: (rule: ExcelConditionalRule) => void;
  onDeleteRule: (id: string) => void;
  onClose: () => void;
}> = ({ lang, selectionRange, rules, onAddRule, onDeleteRule, onClose }) => {
  const [range, setRange] = useState(selectionRange.includes(':') ? selectionRange : 'B2:F10');
  const [kind, setKind] = useState<ExcelConditionalRule['kind']>('color_scale_gyr');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Palette className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Định dạng Có điều kiện Nâng cao (Conditional Formatting)' : 'Conditional Formatting Rules'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Vùng áp dụng:</label>
              <input
                value={range}
                onChange={(e) => setRange(e.target.value.toUpperCase())}
                placeholder="VD: B2:F10"
                className="w-full px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">Loại quy tắc:</label>
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as ExcelConditionalRule['kind'])}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {(Object.keys(RULE_LABELS) as ExcelConditionalRule['kind'][]).map((k) => (
                  <option key={k} value={k}>
                    {lang === 'vi' ? RULE_LABELS[k].vi : RULE_LABELS[k].en}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-slate-800/60 p-2.5 rounded-lg">
            {RULE_LABELS[kind].desc}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!range.trim()) return;
              onAddRule({ id: `cf_${Date.now()}`, range: range.trim(), kind });
            }}
            className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm quy tắc Định dạng cho vùng {range}</span>
          </button>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              Quy tắc đang áp dụng ({rules.length}):
            </div>
            {rules.length === 0 ? (
              <p className="text-xs text-slate-400">Chưa có quy tắc nào trên Sheet này.</p>
            ) : (
              rules.map((r) => (
                <div key={r.id} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs">
                  <div>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 mr-2">{r.range}</span>
                    <span>{lang === 'vi' ? RULE_LABELS[r.kind].vi : RULE_LABELS[r.kind].en}</span>
                  </div>
                  <button type="button" onClick={() => onDeleteRule(r.id)} className="p-1 text-slate-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B3. Per-Column Excel AutoFilter Dropdown Popover
// ===========================================================================
export const ColumnFilterPopover: React.FC<{
  colLetter: string;
  uniqueValues: string[];
  currentFilter?: ExcelColumnFilter;
  onSortCol: (dir: 'asc' | 'desc') => void;
  onApplyFilter: (filter: ExcelColumnFilter | null) => void;
  onClose: () => void;
}> = ({ colLetter, uniqueValues, currentFilter, onSortCol, onApplyFilter, onClose }) => {
  const [search, setSearch] = useState('');
  const [excluded, setExcluded] = useState<Set<string>>(new Set(currentFilter?.excludedValues || []));
  const [numOp, setNumOp] = useState<NonNullable<ExcelColumnFilter['numOp']>>(currentFilter?.numOp || 'none');
  const [numVal1, setNumVal1] = useState(currentFilter?.numVal1 || '');
  const [numVal2, setNumVal2] = useState(currentFilter?.numVal2 || '');

  const visibleVals = uniqueValues.filter((v) => v.toLowerCase().includes(search.toLowerCase()));

  const toggleVal = (val: string) => {
    setExcluded((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
  };

  return (
    <div
      onMouseDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xl w-full max-w-sm overflow-hidden text-left font-normal">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
            <Filter className="w-3.5 h-3.5 text-emerald-600" />
            <span>Bộ lọc Cột {colLetter}</span>
          </div>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                onSortCol('asc');
                onClose();
              }}
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 text-xs font-medium"
            >
              <ArrowDownAZ className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sắp xếp A → Z</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onSortCol('desc');
                onClose();
              }}
              className="flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-emerald-50 text-xs font-medium"
            >
              <ArrowUpZA className="w-3.5 h-3.5 text-emerald-600" />
              <span>Sắp xếp Z → A</span>
            </button>
          </div>

          <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 space-y-2">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Lọc theo điều kiện số:</div>
            <div className="flex gap-1.5">
              <select
                value={numOp}
                onChange={(e) => setNumOp(e.target.value as NonNullable<ExcelColumnFilter['numOp']>)}
                className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="none">Không lọc số</option>
                <option value="gt">&gt; Lớn hơn</option>
                <option value="gte">&gt;= Từ trở lên</option>
                <option value="lt">&lt; Nhỏ hơn</option>
                <option value="lte">&lt;= Từ trở xuống</option>
                <option value="between">Trong khoảng</option>
              </select>
              {numOp !== 'none' && (
                <input
                  type="number"
                  value={numVal1}
                  onChange={(e) => setNumVal1(e.target.value)}
                  placeholder="Số 1"
                  className="w-20 px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              )}
              {numOp === 'between' && (
                <input
                  type="number"
                  value={numVal2}
                  onChange={(e) => setNumVal2(e.target.value)}
                  placeholder="Số 2"
                  className="w-20 px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm giá trị trong cột..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            <div className="flex justify-between text-[11px]">
              <button type="button" onClick={() => setExcluded(new Set())} className="text-emerald-600 font-semibold hover:underline">
                Chọn tất cả
              </button>
              <button type="button" onClick={() => setExcluded(new Set(uniqueValues))} className="text-slate-500 hover:underline">
                Bỏ chọn tất cả
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg p-2 space-y-1">
              {visibleVals.map((val) => (
                <label key={val} className="flex items-center gap-2 text-xs cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 px-1 py-0.5 rounded">
                  <input
                    type="checkbox"
                    checked={!excluded.has(val)}
                    onChange={() => toggleVal(val)}
                    className="accent-emerald-600"
                  />
                  <span className="truncate">{val || '(Trống)'}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900">
          <button
            type="button"
            onClick={() => {
              onApplyFilter(null);
              onClose();
            }}
            className="text-xs text-rose-600 font-semibold hover:underline"
          >
            Xóa lọc cột {colLetter}
          </button>
          <button
            type="button"
            onClick={() => {
              const hasRules = excluded.size > 0 || (numOp !== 'none' && numVal1.trim() !== '');
              onApplyFilter(
                hasRules
                  ? {
                      excludedValues: Array.from(excluded),
                      numOp,
                      numVal1,
                      numVal2,
                    }
                  : null
              );
              onClose();
            }}
            className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
          >
            Áp dụng lọc
          </button>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B6. Cell Note Modal (Red Corner Triangle)
// ===========================================================================
export const CellNoteModal: React.FC<{
  cellKey: string;
  initialNote: string;
  onSave: (note: string) => void;
  onClose: () => void;
}> = ({ cellKey, initialNote, onSave, onClose }) => {
  const [note, setNote] = useState(initialNote);
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <StickyNote className="w-4 h-4 text-amber-500" />
            <span>Ghi chú ô {cellKey} (Tam giác đỏ góc ô)</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <textarea
            rows={4}
            autoFocus
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Nhập ghi chú giải thích số liệu cho ô này (di chuột vào ô sẽ hiện tooltip)..."
            className="w-full p-2.5 text-xs rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <div className="flex justify-between">
            {initialNote ? (
              <button
                type="button"
                onClick={() => {
                  onSave('');
                  onClose();
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                Xóa ghi chú
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                Hủy
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(note.trim());
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-semibold"
              >
                Lưu Ghi chú
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B7. Extended VN Finance & Accounting Toolkit (Loan Schedule + Bank Recon)
// ===========================================================================
export const VnFinanceToolkitModal: React.FC<{
  lang: AppLanguage;
  sheets: ExcelSheet[];
  onCreateSheet: (sheet: ExcelSheet) => void;
  onClose: () => void;
}> = ({ lang, sheets, onCreateSheet, onClose }) => {
  const [tab, setTab] = useState<'loan' | 'recon'>('loan');

  // Loan Schedule state
  const [principal, setPrincipal] = useState(500_000_000);
  const [annualRate, setAnnualRate] = useState(8.5);
  const [months, setMonths] = useState(24);
  const [method, setMethod] = useState<'reducing' | 'annuity'>('reducing');

  // Bank Recon state
  const [sheetAId, setSheetAId] = useState(sheets[0]?.id || '');
  const [sheetBId, setSheetBId] = useState(sheets[1]?.id || sheets[0]?.id || '');
  const [keyCol, setKeyCol] = useState('A');
  const [amtCol, setAmtCol] = useState('B');

  const generateLoanSheet = () => {
    const n = Math.min(60, Math.max(6, Math.round(months)));
    const r = annualRate / 100 / 12;
    const cells: Record<string, string> = {
      A1: 'Kỳ',
      B1: 'Dư nợ đầu kỳ',
      C1: 'Trả gốc kỳ này',
      D1: 'Tiền lãi kỳ này',
      E1: 'Tổng thanh toán',
      F1: 'Dư nợ cuối kỳ',
      H1: 'Khoản vay (VNĐ)',
      I1: String(principal),
      H2: 'Lãi suất năm (%)',
      I2: String(annualRate / 100),
      H3: 'Số kỳ (tháng)',
      I3: String(n),
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'H1', 'H2', 'H3'].forEach((k) => {
      styles[k] = { bold: true, bg: '#ecfdf5', color: '#065f46', align: 'center' };
    });
    styles.I1 = { bold: true, format: 'vnd' };
    styles.I2 = { bold: true, format: 'percent' };

    for (let i = 1; i <= n; i++) {
      const row = i + 1;
      cells[`A${row}`] = `Tháng ${i}`;
      cells[`B${row}`] = i === 1 ? '=I1' : `=F${row - 1}`;
      if (method === 'reducing') {
        cells[`C${row}`] = `=ROUND(I1/I3,0)`;
        cells[`D${row}`] = `=ROUND(B${row}*(I2/12),0)`;
        cells[`E${row}`] = `=C${row}+D${row}`;
      } else {
        cells[`E${row}`] = `=ROUND(-PMT(I2/12,I3,I1),0)`;
        cells[`D${row}`] = `=ROUND(B${row}*(I2/12),0)`;
        cells[`C${row}`] = `=E${row}-D${row}`;
      }
      cells[`F${row}`] = `=MAX(0,B${row}-C${row})`;
      ['B', 'C', 'D', 'E', 'F'].forEach((c) => {
        styles[`${c}${row}`] = { format: 'vnd' };
      });
    }

    const totalRow = n + 2;
    cells[`A${totalRow}`] = 'TỔNG CỘNG';
    cells[`C${totalRow}`] = `=SUM(C2:C${n + 1})`;
    cells[`D${totalRow}`] = `=SUM(D2:D${n + 1})`;
    cells[`E${totalRow}`] = `=SUM(E2:E${n + 1})`;
    cells[`A${totalRow + 1}`] = 'Bằng chữ tổng trả:';
    cells[`B${totalRow + 1}`] = `=DOCSO(E${totalRow})`;
    ['A', 'C', 'D', 'E'].forEach((c) => {
      styles[`${c}${totalRow}`] = { bold: true, bg: '#eff6ff', format: c === 'A' ? 'general' : 'vnd' };
    });

    const monthlyFirst =
      method === 'reducing'
        ? Math.round(principal / n + principal * r)
        : Math.round((principal * r) / (1 - Math.pow(1 + r, -n)));

    cells.H4 = 'Trả tháng đầu';
    cells.I4 = String(monthlyFirst);
    styles.H4 = { bold: true, bg: '#fef3c7' };
    styles.I4 = { bold: true, format: 'vnd', bg: '#fef3c7' };

    onCreateSheet({
      id: `sh_loan_${Date.now()}`,
      name: `Lịch Vay ${n}T`,
      cells,
      styles,
      freezeRow1: true,
    });
    onClose();
  };

  // Bank Reconciliation comparison
  const reconResult = useMemo(() => {
    const sA = sheets.find((s) => s.id === sheetAId);
    const sB = sheets.find((s) => s.id === sheetBId);
    if (!sA || !sB) return null;

    const extractMap = (sh: ExcelSheet) => {
      const map = new Map<string, number>();
      for (let r = 2; r <= 60; r++) {
        const kVal = String(evaluateCell(`${keyCol}${r}`, sh.cells, new Set(), sh.namedRanges) ?? '').trim();
        if (!kVal) continue;
        const aVal = Number(evaluateCell(`${amtCol}${r}`, sh.cells, new Set(), sh.namedRanges) || 0);
        map.set(kVal, (map.get(kVal) || 0) + (Number.isFinite(aVal) ? aVal : 0));
      }
      return map;
    };

    const mA = extractMap(sA);
    const mB = extractMap(sB);
    const allKeys = Array.from(new Set([...mA.keys(), ...mB.keys()]));
    const rows = allKeys.map((k) => {
      const a = mA.has(k) ? mA.get(k)! : null;
      const b = mB.has(k) ? mB.get(k)! : null;
      const diff = (a || 0) - (b || 0);
      let status = 'Khớp 100%';
      if (a === null) status = `Thiếu ở ${sA.name}`;
      else if (b === null) status = `Thiếu ở ${sB.name}`;
      else if (Math.abs(diff) > 0.01) status = 'Chênh lệch số tiền';
      return { key: k, a: a ?? 0, b: b ?? 0, diff, status };
    });
    return { sA, sB, rows };
  }, [sheets, sheetAId, sheetBId, keyCol, amtCol]);

  const exportReconSheet = () => {
    if (!reconResult) return;
    const cells: Record<string, string> = {
      A1: 'Mã giao dịch / Đối tượng',
      B1: `Số tiền (${reconResult.sA.name})`,
      C1: `Số tiền (${reconResult.sB.name})`,
      D1: 'Chênh lệch (A - B)',
      E1: 'Trạng thái Đối chiếu',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#eff6ff', color: '#1e3a8a' };
    });
    reconResult.rows.forEach((row, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = row.key;
      cells[`B${r}`] = String(row.a);
      cells[`C${r}`] = String(row.b);
      cells[`D${r}`] = `=B${r}-C${r}`;
      cells[`E${r}`] = row.status;
      styles[`B${r}`] = { format: 'vnd' };
      styles[`C${r}`] = { format: 'vnd' };
      styles[`D${r}`] = { format: 'vnd', bold: row.diff !== 0, color: row.diff !== 0 ? '#dc2626' : '#059669' };
      styles[`E${r}`] = {
        bold: true,
        bg: row.status === 'Khớp 100%' ? '#ecfdf5' : '#fee2e2',
        color: row.status === 'Khớp 100%' ? '#047857' : '#b91c1c',
      };
    });
    onCreateSheet({
      id: `sh_recon_${Date.now()}`,
      name: 'Đối chiếu 2 Sheet',
      cells,
      styles,
      freezeRow1: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Calculator className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Bộ Công cụ Tài chính & Kế toán VN Mở rộng' : 'VN Finance & Accounting Toolkit'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('loan')}
            className={`px-3 py-2 font-semibold border-b-2 ${tab === 'loan' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}
          >
            Lịch Trả góp / Vay Ngân hàng (12–60 kỳ)
          </button>
          <button
            type="button"
            onClick={() => setTab('recon')}
            className={`px-3 py-2 font-semibold border-b-2 flex items-center gap-1 ${tab === 'recon' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span>Đối chiếu 2 Sheet / Sao kê Ngân hàng</span>
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto">
          {tab === 'loan' ? (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Số tiền vay (VNĐ):</label>
                  <input type="number" step={10000000} value={principal} onChange={(e) => setPrincipal(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Lãi suất năm (%/năm):</label>
                  <input type="number" step={0.1} value={annualRate} onChange={(e) => setAnnualRate(Number(e.target.value) || 0)} className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Thời hạn (12–60 tháng):</label>
                  <input type="number" min={6} max={60} value={months} onChange={(e) => setMonths(Number(e.target.value) || 12)} className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMethod('reducing')}
                  className={`p-3 rounded-xl border text-left ${method === 'reducing' ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <div className="text-xs font-bold">Dư nợ giảm dần (Phổ biến VN)</div>
                  <div className="text-[11px] text-slate-500">Gốc chia đều mỗi tháng, tiền lãi giảm dần theo dư nợ.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('annuity')}
                  className={`p-3 rounded-xl border text-left ${method === 'annuity' ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40' : 'border-slate-200 dark:border-slate-700'}`}
                >
                  <div className="text-xs font-bold">Trả góp cố định (Hàm =PMT)</div>
                  <div className="text-[11px] text-slate-500">Tổng gốc + lãi mỗi tháng bằng nhau suốt kỳ vay.</div>
                </button>
              </div>
              <button
                type="button"
                onClick={generateLoanSheet}
                className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Tạo Sheet Lịch Trả góp {months} kỳ (Kèm công thức sống & =DOCSO)
              </button>
            </>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sheet A (Sổ kế toán):</label>
                  <select value={sheetAId} onChange={(e) => setSheetAId(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {sheets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Sheet B (Sao kê NH):</label>
                  <select value={sheetBId} onChange={(e) => setSheetBId(e.target.value)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {sheets.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Cột Mã đối chiếu:</label>
                  <input value={keyCol} onChange={(e) => setKeyCol(e.target.value.toUpperCase().slice(0, 1) || 'A')} className="w-full px-2.5 py-1.5 font-mono text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Cột Số tiền:</label>
                  <input value={amtCol} onChange={(e) => setAmtCol(e.target.value.toUpperCase().slice(0, 1) || 'B')} className="w-full px-2.5 py-1.5 font-mono text-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
                </div>
              </div>

              {reconResult && (
                <div className="space-y-2.5">
                  <div className="max-h-48 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded-lg">
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-slate-100 dark:bg-slate-800">
                        <tr>
                          <th className="p-2 text-left">Mã / Tên</th>
                          <th className="p-2 text-right">Sheet A</th>
                          <th className="p-2 text-right">Sheet B</th>
                          <th className="p-2 text-right">Chênh lệch</th>
                          <th className="p-2 text-left">Kết quả</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reconResult.rows.slice(0, 20).map((r) => (
                          <tr key={r.key} className="border-t border-slate-100 dark:border-slate-800">
                            <td className="p-2 font-medium">{r.key}</td>
                            <td className="p-2 text-right font-mono">{r.a.toLocaleString('vi-VN')}</td>
                            <td className="p-2 text-right font-mono">{r.b.toLocaleString('vi-VN')}</td>
                            <td className={`p-2 text-right font-mono font-semibold ${r.diff !== 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                              {r.diff.toLocaleString('vi-VN')}
                            </td>
                            <td className="p-2 text-[11px]">{r.status}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    onClick={exportReconSheet}
                    className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Xuất kết quả Đối chiếu sang Sheet mới ({reconResult.rows.length} dòng)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B8. AI Formula Copilot & Natural Language Query Modal
// ===========================================================================
export const AiFormulaCopilotModal: React.FC<{
  lang: AppLanguage;
  activeCell: string;
  sheetName: string;
  tablePreview: string;
  namedRanges?: Record<string, string>;
  onInsertFormula: (cellKey: string, formula: string) => void;
  onClose: () => void;
}> = ({ lang, activeCell, sheetName, tablePreview, namedRanges, onInsertFormula, onClose }) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{
    answer: string;
    formula: string;
    recommendedCell: string;
    explanation: string;
  } | null>(null);

  const askCopilot = async (customQ?: string) => {
    const q = (customQ ?? question).trim();
    if (!q) return;
    setLoading(true);
    setError('');
    try {
      const data = localExcelFormulaCopilot(q, activeCell, tablePreview);
      setResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi tạo công thức');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'AI Formula Copilot (Viết công thức bằng tiếng Việt)' : 'AI Formula Copilot'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3.5">
          <div className="flex flex-wrap gap-1.5">
            {[
              'Tính tổng giá trị lớn nhất và xếp loại Đạt / Chưa đạt',
              'Đọc tổng số tiền ở hàng cuối thành chữ tiếng Việt',
              'Tính thuế TNCN cho cột thu nhập bằng hàm THUETNCN',
              'Quy đổi tổng tiền VNĐ sang USD theo tỷ giá 25.450',
            ].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setQuestion(s);
                  askCopilot(s);
                }}
                className="px-2 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] hover:bg-emerald-100"
              >
                {s}
              </button>
            ))}
          </div>

          <textarea
            rows={3}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Nhập câu hỏi bằng tiếng Việt tự nhiên... VD: Tính tổng doanh thu của các khu vực vượt mục tiêu"
            className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />

          <button
            type="button"
            disabled={loading || !question.trim()}
            onClick={() => askCopilot()}
            className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{loading ? 'AI đang phân tích bảng & sinh công thức...' : 'Hỏi AI Copilot & Sinh công thức'}</span>
          </button>

          {error && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 text-xs">{error}</div>}

          {result && (
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-2.5">
              <div className="text-xs text-slate-800 dark:text-slate-100 leading-relaxed">
                <strong>Trả lời:</strong> {result.answer}
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 text-emerald-300 font-mono text-xs overflow-x-auto">
                {result.formula}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">{result.explanation}</div>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onInsertFormula(activeCell, result.formula);
                    onClose();
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Chèn vào ô đang chọn ({activeCell})</span>
                </button>
                {result.recommendedCell && result.recommendedCell !== activeCell && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertFormula(result.recommendedCell, result.formula);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-lg border border-emerald-300 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
                  >
                    Chèn vào ô gợi ý ({result.recommendedCell})
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B9. Insert Image / VietQR inside Excel Cell Modal
// ===========================================================================
function generateMiniQrDataUrl(text: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 160, 160);
  const size = 19;
  const cell = 7;
  const ox = Math.floor((160 - size * cell) / 2);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const b = r === 0 || r === 4 || c === 0 || c === 4 || (r === 2 && c === 2);
        ctx.fillStyle = b ? '#0f172a' : '#ffffff';
        ctx.fillRect(ox + (c0 + c) * cell, ox + (r0 + r) * cell, cell, cell);
      }
    }
  };
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if ((r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6)) continue;
      const bit = ((hash ^ (r * 29 + c * 13 + text.charCodeAt((r * size + c) % Math.max(1, text.length)))) >>> 0) % 2 === 0;
      ctx.fillStyle = bit ? '#0f172a' : '#ffffff';
      ctx.fillRect(ox + c * cell, ox + r * cell, cell, cell);
    }
  }
  drawFinder(0, 0);
  drawFinder(0, size - 5);
  drawFinder(size - 5, 0);
  return canvas.toDataURL('image/png');
}

export const CellImageQrModal: React.FC<{
  cellKey: string;
  current?: ExcelCellImage;
  onSave: (img: ExcelCellImage | null) => void;
  onClose: () => void;
}> = ({ cellKey, current, onSave, onClose }) => {
  const [tab, setTab] = useState<'qr' | 'img'>('qr');
  const [qrText, setQrText] = useState('VietQR|Techcombank|19038888999901|15000000');
  const [imgUrl, setImgUrl] = useState(current?.url || '');
  const [label, setLabel] = useState(current?.label || '');

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        const scale = Math.min(1, 220 / Math.max(img.width, img.height));
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
        setImgUrl(c.toDataURL('image/jpeg', 0.85));
        if (!label) setLabel(file.name.replace(/\.[^.]+$/, ''));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            <span>Chèn Ảnh sản phẩm / Mã VietQR vào ô {cellKey}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('qr')} className={`px-3 py-1.5 font-semibold border-b-2 flex items-center gap-1 ${tab === 'qr' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}>
            <QrCode className="w-3.5 h-3.5" />
            <span>Tạo mã QR / VietQR</span>
          </button>
          <button type="button" onClick={() => setTab('img')} className={`px-3 py-1.5 font-semibold border-b-2 flex items-center gap-1 ${tab === 'img' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Tải ảnh / Link ảnh</span>
          </button>
        </div>

        <div className="p-5 space-y-3">
          {tab === 'qr' ? (
            <>
              <input
                value={qrText}
                onChange={(e) => setQrText(e.target.value)}
                placeholder="Nhập link hoặc thông tin VietQR..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Nhãn hiển thị (VD: QR Thanh toán)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button
                type="button"
                onClick={() => {
                  const dataUrl = generateMiniQrDataUrl(qrText || 'VinaOffice');
                  onSave({ url: dataUrl, label: label.trim() || 'QR Code' });
                  onClose();
                }}
                className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                Chèn Mã QR vào ô {cellKey}
              </button>
            </>
          ) : (
            <>
              <label className="block w-full py-3 text-center rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer text-xs font-medium text-slate-600 dark:text-slate-300">
                Chọn file ảnh từ máy tính...
                <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
              </label>
              <input
                value={imgUrl}
                onChange={(e) => setImgUrl(e.target.value)}
                placeholder="Hoặc dán URL ảnh (https://...)"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              {imgUrl && (
                <div className="flex justify-center">
                  <img src={imgUrl} alt="Preview" className="h-20 rounded border border-slate-200 object-contain" />
                </div>
              )}
              <div className="flex justify-between">
                {current && (
                  <button type="button" onClick={() => { onSave(null); onClose(); }} className="text-xs text-rose-600 font-semibold">
                    Xóa ảnh ô này
                  </button>
                )}
                <button
                  type="button"
                  disabled={!imgUrl.trim()}
                  onClick={() => {
                    onSave({ url: imgUrl.trim(), label: label.trim() || 'Ảnh' });
                    onClose();
                  }}
                  className="ml-auto px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  Chèn Ảnh vào ô {cellKey}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// B10. Name Manager & Cell Edit History Modal
// ===========================================================================
export const NameManagerHistoryModal: React.FC<{
  lang: AppLanguage;
  initialTab: 'names' | 'history';
  selectionRange: string;
  activeCell: string;
  namedRanges: Record<string, string>;
  editHistory: ExcelCellEditEntry[];
  onUpdateNamedRanges: (next: Record<string, string>) => void;
  onInsertNameFormula: (formula: string) => void;
  onRestoreCellValue: (cellKey: string, val: string) => void;
  onClose: () => void;
}> = ({
  lang,
  initialTab,
  selectionRange,
  activeCell,
  namedRanges,
  editHistory,
  onUpdateNamedRanges,
  onInsertNameFormula,
  onRestoreCellValue,
  onClose,
}) => {
  const [tab, setTab] = useState<'names' | 'history'>(initialTab);
  const [nameInput, setNameInput] = useState('');
  const [refInput, setRefInput] = useState(selectionRange);
  const [cellFilter, setCellFilter] = useState('');

  const filteredHistory = editHistory.filter((h) =>
    cellFilter.trim() ? h.cell.toLowerCase().includes(cellFilter.trim().toLowerCase()) : true
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            {tab === 'names' ? <Bookmark className="w-4 h-4 text-emerald-600" /> : <History className="w-4 h-4 text-blue-600" />}
            <span>{lang === 'vi' ? 'Quản lý Vùng đặt tên & Lịch sử Sửa ô' : 'Name Manager & Cell Edit History'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('names')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'names' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}>
            Vùng đặt tên (Name Manager · {Object.keys(namedRanges).length})
          </button>
          <button type="button" onClick={() => setTab('history')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'history' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
            Lịch sử Chỉnh sửa Ô ({editHistory.length})
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[72vh] overflow-y-auto">
          {tab === 'names' ? (
            <>
              <div className="text-xs text-slate-500">
                Đặt tên vùng hoặc hằng số (VD: <code>DoanhThu = B2:B6</code>, <code>ThueVAT = 0.08</code>) để viết công thức ngắn gọn như <code>=SUM(DoanhThu)*ThueVAT</code>!
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))}
                  placeholder="Tên (VD: DoanhThu)"
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  value={refInput}
                  onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                  placeholder="Vùng hoặc số (VD: C2:C10)"
                  className="px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={!nameInput.trim() || !refInput.trim()}
                  onClick={() => {
                    onUpdateNamedRanges({ ...namedRanges, [nameInput.trim()]: refInput.trim() });
                    setNameInput('');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
                >
                  + Đặt tên vùng
                </button>
              </div>

              <div className="space-y-1.5">
                {Object.entries(namedRanges).length === 0 ? (
                  <div className="text-xs text-slate-400 py-4 text-center">Chưa có vùng đặt tên nào.</div>
                ) : (
                  Object.entries(namedRanges).map(([nm, ref]) => (
                    <div key={nm} className="flex items-center justify-between p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-bold text-emerald-700 dark:text-emerald-300">{nm}</span>
                        <span className="text-slate-400">=</span>
                        <span>{ref}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onInsertNameFormula(ref.includes(':') ? `=SUM(${nm})` : `=${nm}`);
                            onClose();
                          }}
                          className="px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-semibold"
                        >
                          Dùng vào {activeCell}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next = { ...namedRanges };
                            delete next[nm];
                            onUpdateNamedRanges(next);
                          }}
                          className="p-1 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <input
                  value={cellFilter}
                  onChange={(e) => setCellFilter(e.target.value)}
                  placeholder={`Lọc theo tọa độ ô (VD: ${activeCell})...`}
                  className="flex-1 px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button type="button" onClick={() => setCellFilter(activeCell)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                  Chỉ ô {activeCell}
                </button>
              </div>

              <div className="space-y-1.5 max-h-72 overflow-y-auto">
                {filteredHistory.length === 0 ? (
                  <div className="text-xs text-slate-400 py-6 text-center">Chưa có lịch sử sửa ô nào được ghi nhận.</div>
                ) : (
                  filteredHistory.map((h) => (
                    <div key={h.id} className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-mono font-bold text-[11px]">{h.cell}</span>
                          <span className="text-slate-400 line-through truncate max-w-[120px]">{h.oldVal || '(trống)'}</span>
                          <span>→</span>
                          <span className="font-mono font-semibold text-slate-900 dark:text-white truncate max-w-[140px]">{h.newVal || '(xóa)'}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">
                          {h.author} · {new Date(h.timestamp).toLocaleString('vi-VN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreCellValue(h.cell, h.oldVal);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-semibold flex items-center gap-1 shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Khôi phục</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
