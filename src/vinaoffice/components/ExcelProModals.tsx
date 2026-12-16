import React, { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  ListChecks,
  Loader2,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelSheet } from '../types';
import { colIndexToLetter, evaluateCell } from '../utils/formulaEngine';
import { runLocalReceiptOcrToRows, type LocalOcrProgress } from '../utils/localOcrEngine';

// ---------------------------------------------------------------------------
// 1. Interactive Pivot Table Studio Modal
// ---------------------------------------------------------------------------
interface PivotTableModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  onCreatePivotSheet: (newSheet: ExcelSheet) => void;
  onClose: () => void;
}

export const PivotTableModal: React.FC<PivotTableModalProps> = ({
  lang,
  sheet,
  onCreatePivotSheet,
  onClose,
}) => {
  const columns = useMemo(() => {
    const list: { letter: string; label: string }[] = [];
    for (let c = 0; c < 14; c++) {
      const letter = colIndexToLetter(c);
      const header = String(sheet.cells[`${letter}1`] || '').trim();
      if (header) list.push({ letter, label: `${letter}: ${header}` });
    }
    return list.length ? list : [{ letter: 'A', label: 'A' }, { letter: 'B', label: 'B' }];
  }, [sheet.cells]);

  const [groupCol, setGroupCol] = useState(columns[0]?.letter || 'A');
  const [valueCol, setValueCol] = useState(columns[columns.length - 1]?.letter || 'B');
  const [agg, setAgg] = useState<'SUM' | 'AVERAGE' | 'COUNT' | 'MAX' | 'MIN'>('SUM');

  const pivotRows = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (let r = 2; r <= 60; r++) {
      const rawKey = evaluateCell(`${groupCol}${r}`, sheet.cells);
      const key = String(rawKey ?? '').trim();
      if (!key || /^tổng/i.test(key) || /^total/i.test(key)) continue;
      const rawVal = evaluateCell(`${valueCol}${r}`, sheet.cells);
      const num = typeof rawVal === 'number' ? rawVal : Number(String(rawVal ?? '').replace(/,/g, ''));
      if (!groups.has(key)) groups.set(key, []);
      if (!Number.isNaN(num)) groups.get(key)!.push(num);
    }

    const result: { label: string; count: number; value: number }[] = [];
    groups.forEach((nums, label) => {
      const sum = nums.reduce((a, b) => a + b, 0);
      const val =
        agg === 'COUNT'
          ? nums.length
          : agg === 'AVERAGE'
          ? nums.length ? sum / nums.length : 0
          : agg === 'MAX'
          ? nums.length ? Math.max(...nums) : 0
          : agg === 'MIN'
          ? nums.length ? Math.min(...nums) : 0
          : sum;
      result.push({ label, count: nums.length, value: Math.round(val * 100) / 100 });
    });

    return result.sort((a, b) => b.value - a.value);
  }, [sheet.cells, groupCol, valueCol, agg]);

  const grandTotal = useMemo(() => pivotRows.reduce((acc, r) => acc + r.value, 0), [pivotRows]);
  const maxVal = useMemo(() => Math.max(1, ...pivotRows.map((r) => Math.abs(r.value))), [pivotRows]);

  const handleInsertSheet = () => {
    const cells: Record<string, string> = {
      A1: String(sheet.cells[`${groupCol}1`] || 'Nhóm'),
      B1: `${agg} (${sheet.cells[`${valueCol}1`] || valueCol})`,
      C1: lang === 'vi' ? 'Số bản ghi' : 'Count',
      D1: lang === 'vi' ? 'Tỷ trọng (%)' : 'Share (%)',
    };
    const styles: Record<string, CellStyle> = {
      A1: { bold: true, bg: '#ecfdf5' },
      B1: { bold: true, bg: '#ecfdf5', align: 'right' },
      C1: { bold: true, bg: '#ecfdf5', align: 'right' },
      D1: { bold: true, bg: '#ecfdf5', align: 'right' },
    };

    pivotRows.forEach((row, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = row.label;
      cells[`B${r}`] = String(row.value);
      cells[`C${r}`] = String(row.count);
      cells[`D${r}`] = `=B${r}/$B$${pivotRows.length + 2}`;
      styles[`B${r}`] = { align: 'right', format: Math.abs(row.value) >= 10000 ? 'vnd' : 'number' };
      styles[`C${r}`] = { align: 'right', format: 'number' };
      styles[`D${r}`] = { align: 'right', format: 'percent', decimals: 1 };
    });

    const totalRow = pivotRows.length + 2;
    cells[`A${totalRow}`] = lang === 'vi' ? 'Tổng cộng Pivot' : 'Grand Total';
    cells[`B${totalRow}`] = `=SUM(B2:B${totalRow - 1})`;
    cells[`C${totalRow}`] = `=SUM(C2:C${totalRow - 1})`;
    cells[`D${totalRow}`] = '1';
    styles[`A${totalRow}`] = { bold: true, bg: '#f1f5f9', border: 'bottom' };
    styles[`B${totalRow}`] = { bold: true, bg: '#f1f5f9', align: 'right', format: grandTotal >= 10000 ? 'vnd' : 'number', border: 'bottom' };
    styles[`C${totalRow}`] = { bold: true, bg: '#f1f5f9', align: 'right', format: 'number', border: 'bottom' };
    styles[`D${totalRow}`] = { bold: true, bg: '#f1f5f9', align: 'right', format: 'percent', border: 'bottom' };

    onCreatePivotSheet({
      id: `pivot_${Date.now()}`,
      name: `Pivot_${sheet.name.slice(0, 14)}`,
      cells,
      styles,
      freezeRow1: true,
      showDataBars: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Table2 className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Pivot Table — Tổng hợp dữ liệu đa chiều' : 'Pivot Table Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                {lang === 'vi' ? 'Nhóm theo cột (Rows)' : 'Group By (Rows)'}
              </label>
              <select
                value={groupCol}
                onChange={(e) => setGroupCol(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {columns.map((c) => (
                  <option key={c.letter} value={c.letter}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                {lang === 'vi' ? 'Cột giá trị (Values)' : 'Value Column'}
              </label>
              <select
                value={valueCol}
                onChange={(e) => setValueCol(e.target.value)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                {columns.map((c) => (
                  <option key={c.letter} value={c.letter}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">
                {lang === 'vi' ? 'Phép tổng hợp' : 'Aggregation'}
              </label>
              <select
                value={agg}
                onChange={(e) => setAgg(e.target.value as any)}
                className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              >
                <option value="SUM">SUM (Tổng cộng)</option>
                <option value="AVERAGE">AVERAGE (Trung bình)</option>
                <option value="COUNT">COUNT (Đếm dòng)</option>
                <option value="MAX">MAX (Lớn nhất)</option>
                <option value="MIN">MIN (Nhỏ nhất)</option>
              </select>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="text-left px-3 py-2 font-semibold">{lang === 'vi' ? 'Nhóm dữ liệu' : 'Group'}</th>
                  <th className="text-right px-3 py-2 font-semibold">{agg}</th>
                  <th className="text-right px-3 py-2 font-semibold">{lang === 'vi' ? 'Số dòng' : 'Count'}</th>
                  <th className="w-36 px-3 py-2 text-left font-semibold">{lang === 'vi' ? 'Tỷ trọng' : 'Share'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {pivotRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-3 py-6 text-center text-slate-400">
                      {lang === 'vi' ? 'Không có dữ liệu phù hợp để tổng hợp.' : 'No matching rows to summarize.'}
                    </td>
                  </tr>
                ) : (
                  pivotRows.map((row) => (
                    <tr key={row.label}>
                      <td className="px-3 py-2 font-medium text-slate-800 dark:text-slate-200">{row.label}</td>
                      <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {row.value.toLocaleString('vi-VN')}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-slate-500">{row.count}</td>
                      <td className="px-3 py-2">
                        <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full bg-emerald-500 rounded-full"
                            style={{ width: `${Math.min(100, (Math.abs(row.value) / maxVal) * 100)}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              {pivotRows.length > 0 && (
                <tfoot className="bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold">
                  <tr>
                    <td className="px-3 py-2 text-emerald-900 dark:text-emerald-200">
                      {lang === 'vi' ? 'Tổng cộng' : 'Grand Total'}
                    </td>
                    <td className="px-3 py-2 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-300">
                      {grandTotal.toLocaleString('vi-VN')}
                    </td>
                    <td className="px-3 py-2 text-right font-mono">{pivotRows.reduce((a, b) => a + b.count, 0)}</td>
                    <td className="px-3 py-2 text-emerald-700 dark:text-emerald-300 font-mono">100%</td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
            {lang === 'vi' ? 'Đóng' : 'Close'}
          </button>
          <button
            type="button"
            disabled={pivotRows.length === 0}
            onClick={handleInsertSheet}
            className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xuất Pivot sang Sheet mới' : 'Create Pivot Sheet'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Data Validation Dropdown Modal
// ---------------------------------------------------------------------------
interface DataValidationModalProps {
  lang: AppLanguage;
  selectionLabel: string;
  initialOptions: string[];
  onApply: (options: string[] | null) => void;
  onClose: () => void;
}

export const DataValidationModal: React.FC<DataValidationModalProps> = ({
  lang,
  selectionLabel,
  initialOptions,
  onApply,
  onClose,
}) => {
  const [raw, setRaw] = useState(
    initialOptions.length > 0 ? initialOptions.join(', ') : 'Đã duyệt, Chờ duyệt, Từ chối'
  );

  const presets = [
    { label: 'Trạng thái duyệt', vals: 'Đã duyệt, Chờ duyệt, Từ chối' },
    { label: 'Thanh toán', vals: 'Chuyển khoản, Tiền mặt, Công nợ 30 ngày' },
    { label: 'Ưu tiên', vals: 'Cao, Trung bình, Thấp' },
    { label: 'KPI', vals: 'Vượt mục tiêu, Đạt, Cần cải thiện' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <ListChecks className="w-4 h-4 text-emerald-600" />
            <span>
              {lang === 'vi' ? `Danh sách chọn (Dropdown) — ${selectionLabel}` : `Data Validation — ${selectionLabel}`}
            </span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {presets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setRaw(p.vals)}
                className="px-2.5 py-1 text-[11px] rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100"
              >
                {p.label}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              {lang === 'vi' ? 'Các mục chọn (ngăn cách bằng dấu phẩy)' : 'Dropdown options (comma-separated)'}
            </label>
            <textarea
              rows={3}
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                onApply(null);
                onClose();
              }}
              className="flex items-center gap-1 px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Xóa Dropdown' : 'Remove'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const list = raw
                  .split(',')
                  .map((x) => x.trim())
                  .filter(Boolean);
                onApply(list.length > 0 ? list : null);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Áp dụng cho vùng chọn' : 'Apply to Selection'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. AI Receipt / Printed Table OCR -> Excel Modal
// ---------------------------------------------------------------------------
interface ReceiptOcrModalProps {
  lang: AppLanguage;
  onInsertOcrSheet: (sheetTitle: string, rows: string[][], summary: string) => void;
  onClose: () => void;
}

export const ReceiptOcrModal: React.FC<ReceiptOcrModalProps> = ({
  lang,
  onInsertOcrSheet,
  onClose,
}) => {
  const [imagePreview, setImagePreview] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [hint, setHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState<LocalOcrProgress | null>(null);
  const [error, setError] = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setProgress(null);
    setMimeType(file.type || 'image/jpeg');
    const reader = new FileReader();
    reader.onload = () => setImagePreview(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const runOcr = async () => {
    if (!imagePreview) return;
    setLoading(true);
    setError('');
    setProgress({ stage: 'Đang khởi động bộ quét OCR nội bộ...', percent: 5 });
    try {
      const data = await runLocalReceiptOcrToRows(
        imagePreview,
        mimeType,
        lang === 'en' ? 'en' : 'vi',
        (p) => setProgress(p)
      );
      if (Array.isArray(data.rows) && data.rows.length > 0) {
        onInsertOcrSheet(hint.trim() || data.sheetTitle || 'HoaDon_OCR', data.rows, data.summary || '');
        onClose();
      } else {
        setError(lang === 'vi' ? 'Không tìm thấy bảng số liệu rõ nét trong tệp.' : 'No table detected in file.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi quét ảnh hóa đơn');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Camera className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Quét ảnh Hóa đơn / PDF → Excel (Không cần API Key)' : 'Offline Receipt & Table Scanner'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <label className="flex flex-col items-center justify-center p-6 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50 dark:bg-slate-950 cursor-pointer transition-colors">
            {imagePreview && mimeType.startsWith('image/') ? (
              <img src={imagePreview} alt="Receipt preview" className="max-h-56 rounded-lg object-contain" />
            ) : imagePreview ? (
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 py-6">
                Đã chọn tệp PDF sẵn sàng trích xuất số liệu
              </div>
            ) : (
              <>
                <Upload className="w-8 h-8 text-emerald-600 mb-2" />
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {lang === 'vi' ? 'Chọn ảnh chụp hóa đơn, phiếu thu hoặc file PDF' : 'Upload receipt, invoice, or PDF'}
                </span>
                <span className="text-[11px] text-slate-400 mt-1">PNG, JPG, WEBP, PDF (Chạy nội bộ 100%)</span>
              </>
            )}
            <input type="file" accept="image/*,application/pdf" onChange={handleFile} className="hidden" />
          </label>

          <input
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder={lang === 'vi' ? 'Tên bảng tùy chọn (VD: Hóa đơn vật tư T12)...' : 'Optional sheet title...'}
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
          />

          {loading && progress && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 space-y-1">
              <div className="flex justify-between text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <span>{progress.stage}</span>
                <span>{progress.percent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-emerald-100 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-600 transition-all" style={{ width: `${Math.max(6, progress.percent)}%` }} />
              </div>
            </div>
          )}

          {error && <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs">{error}</div>}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700">
              {lang === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              disabled={!imagePreview || loading}
              onClick={runOcr}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>
                {loading
                  ? lang === 'vi'
                    ? 'Đang bóc tách số liệu...'
                    : 'Extracting table...'
                  : lang === 'vi'
                  ? 'Bóc tách sang bảng Excel'
                  : 'Extract to Excel Sheet'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
