import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Check,
  Eraser,
  Filter,
  Plus,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelColumnFilter,
  ExcelFilterView,
  ExcelSheet,
  ExcelSmartTable,
} from '../types';
import { colIndexToLetter, evaluateCell, letterToColIndex, parseCellRef } from '../utils/formulaEngine';

export const STATUS_DROPDOWN_COLOR_PRESET: Record<string, { bg: string; text: string }> = {
  'Hoàn thành': { bg: '#dcfce7', text: '#15803d' },
  'Đã duyệt': { bg: '#dcfce7', text: '#15803d' },
  'Đang xử lý': { bg: '#dbeafe', text: '#1d4ed8' },
  'Chờ duyệt': { bg: '#fef3c7', text: '#b45309' },
  'Trễ hạn': { bg: '#fee2e2', text: '#b91c1c' },
  'Từ chối': { bg: '#fee2e2', text: '#b91c1c' },
  'Chưa làm': { bg: '#f1f5f9', text: '#475569' },
  Done: { bg: '#dcfce7', text: '#15803d' },
  'In Progress': { bg: '#dbeafe', text: '#1d4ed8' },
  Pending: { bg: '#fef3c7', text: '#b45309' },
  Overdue: { bg: '#fee2e2', text: '#b91c1c' },
};

export const ColumnStatsDrawer: React.FC<{
  lang: AppLanguage;
  sheet: ExcelSheet;
  colLetter: string;
  rowCount: number;
  onClose: () => void;
}> = ({ lang, sheet, colLetter, rowCount, onClose }) => {
  const isVi = lang === 'vi';

  const stats = useMemo(() => {
    const rawValues: string[] = [];
    const nums: number[] = [];
    const freqMap = new Map<string, number>();
    let emptyCount = 0;

    for (let r = 2; r <= rowCount; r++) {
      const key = `${colLetter}${r}`;
      const evalVal = evaluateCell(key, sheet.cells, new Set(), sheet.namedRanges);
      const str = String(evalVal ?? '').trim();
      if (!str) {
        emptyCount++;
        continue;
      }
      rawValues.push(str);
      freqMap.set(str, (freqMap.get(str) || 0) + 1);
      const n = Number(str.replace(/,/g, ''));
      if (!Number.isNaN(n) && typeof evalVal !== 'boolean') {
        nums.push(n);
      }
    }

    const sortedNums = [...nums].sort((a, b) => a - b);
    const sum = nums.reduce((a, b) => a + b, 0);
    const avg = nums.length ? sum / nums.length : 0;
    const median =
      sortedNums.length === 0
        ? 0
        : sortedNums.length % 2
        ? sortedNums[Math.floor(sortedNums.length / 2)]
        : (sortedNums[sortedNums.length / 2 - 1] + sortedNums[sortedNums.length / 2]) / 2;

    const topDistribution = Array.from(freqMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
    const maxFreq = topDistribution[0]?.[1] || 1;

    return {
      header: sheet.cells[`${colLetter}1`] || `${isVi ? 'Cột' : 'Column'} ${colLetter}`,
      filled: rawValues.length,
      empty: emptyCount,
      unique: freqMap.size,
      numericCount: nums.length,
      sum,
      avg,
      median,
      min: sortedNums[0] ?? 0,
      max: sortedNums[sortedNums.length - 1] ?? 0,
      topDistribution,
      maxFreq,
    };
  }, [sheet, colLetter, rowCount, isVi]);

  return (
    <aside className="w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <BarChart3 className="w-4 h-4 text-emerald-600 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {isVi ? `Thống kê cột ${colLetter}` : `Column ${colLetter} Stats`}
            </div>
            <div className="text-[10.5px] text-slate-500 truncate">{stats.header}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-500">{isVi ? 'Có dữ liệu' : 'Filled'}</div>
            <div className="text-sm font-bold tabular-nums text-slate-900 dark:text-white">{stats.filled}</div>
          </div>
          <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-500">{isVi ? 'Duy nhất' : 'Unique'}</div>
            <div className="text-sm font-bold tabular-nums text-blue-600 dark:text-blue-400">{stats.unique}</div>
          </div>
          <div className="p-2 rounded-lg border border-slate-200 dark:border-slate-800">
            <div className="text-[10px] text-slate-500">{isVi ? 'Ô trống' : 'Empty'}</div>
            <div className="text-sm font-bold tabular-nums text-slate-500">{stats.empty}</div>
          </div>
        </div>

        {stats.numericCount > 0 && (
          <div className="space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
              {isVi ? 'Chỉ số định lượng (Số)' : 'Numeric Summary'}
            </div>
            <div className="space-y-1 text-xs">
              {[
                { label: isVi ? 'Tổng (Sum)' : 'Sum', val: stats.sum.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
                { label: isVi ? 'Trung bình (Avg)' : 'Average', val: stats.avg.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
                { label: isVi ? 'Trung vị (Median)' : 'Median', val: stats.median.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
                { label: isVi ? 'Nhỏ nhất (Min)' : 'Min', val: stats.min.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
                { label: isVi ? 'Lớn nhất (Max)' : 'Max', val: stats.max.toLocaleString('vi-VN', { maximumFractionDigits: 2 }) },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between py-0.5 border-b border-slate-100/80 dark:border-slate-800/60">
                  <span className="text-slate-500">{row.label}</span>
                  <span className="font-semibold font-mono tabular-nums text-slate-900 dark:text-white">{row.val}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="space-y-2 border-t border-slate-100 dark:border-slate-800 pt-3">
          <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
            {isVi ? 'Phân bổ giá trị nổi bật' : 'Value Distribution'}
          </div>
          {stats.topDistribution.length === 0 ? (
            <div className="text-xs text-slate-400 py-3 text-center">
              {isVi ? 'Cột chưa có dữ liệu từ hàng 2 trở đi.' : 'No data in rows 2+ yet.'}
            </div>
          ) : (
            <div className="space-y-2">
              {stats.topDistribution.map(([val, count]) => (
                <div key={val} className="space-y-0.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="truncate text-slate-700 dark:text-slate-200 max-w-[175px]" title={val}>
                      {val}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">{count}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.max(8, Math.round((count / stats.maxFreq) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

export const FilterViewsModal: React.FC<{
  lang: AppLanguage;
  filterViews: ExcelFilterView[];
  activeFilterViewId?: string;
  currentFilters: Record<string, ExcelColumnFilter>;
  onSaveNewView: (name: string) => void;
  onApplyView: (view: ExcelFilterView | null) => void;
  onDeleteView: (id: string) => void;
  onClose: () => void;
}> = ({
  lang,
  filterViews,
  activeFilterViewId,
  currentFilters,
  onSaveNewView,
  onApplyView,
  onDeleteView,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [name, setName] = useState('');
  const activeFilterCols = Object.keys(currentFilters || {}).length;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Chế độ Lọc cá nhân (Filter Views)' : 'Personal Filter Views'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="space-y-2">
            <div className="text-xs text-slate-600 dark:text-slate-300">
              {isVi
                ? `Lưu bộ lọc hiện tại (${activeFilterCols} cột đang lọc) thành 1 chế độ riêng để bật/tắt 1 chạm mà không xáo trộn bảng chung.`
                : `Save current column filters (${activeFilterCols} active) as a reusable personal view.`}
            </div>
            <div className="flex items-center gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isVi ? 'VD: Đơn hàng > 50 triệu / Chờ duyệt...' : 'e.g., High Value / Pending...'}
                className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!name.trim()) return;
                  onSaveNewView(name.trim());
                  setName('');
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Lưu bộ lọc' : 'Save View'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            <button
              type="button"
              onClick={() => {
                onApplyView(null);
                onClose();
              }}
              className={`w-full px-3 py-2 rounded-lg border text-left text-xs flex items-center justify-between ${
                !activeFilterViewId
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 font-semibold text-emerald-800 dark:text-emerald-200'
                  : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{isVi ? 'Mặc định (Hiện toàn bộ dữ liệu)' : 'Default (All rows)'}</span>
              {!activeFilterViewId && <Check className="w-3.5 h-3.5 text-emerald-600" />}
            </button>

            {filterViews.map((fv) => {
              const active = fv.id === activeFilterViewId;
              return (
                <div
                  key={fv.id}
                  className={`px-3 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                    active
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      onApplyView(fv);
                      onClose();
                    }}
                    className="flex-1 text-left min-w-0"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{fv.name}</div>
                    <div className="text-[10.5px] text-slate-500">
                      {Object.keys(fv.columnFilters || {}).length} {isVi ? 'cột lọc' : 'filtered columns'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteView(fv.id)}
                    className="p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const SmartTableBuilderModal: React.FC<{
  lang: AppLanguage;
  defaultRange: string;
  onApplySmartTable: (cfg: Omit<ExcelSmartTable, 'id'> & { addStatusDropdownCol?: string; addCheckboxCol?: string }) => void;
  onClose: () => void;
}> = ({ lang, defaultRange, onApplySmartTable, onClose }) => {
  const isVi = lang === 'vi';
  const [name, setName] = useState(isVi ? 'Bảng Theo dõi Thông minh' : 'Smart Data Table');
  const [range, setRange] = useState(defaultRange || 'A1:F8');
  const [headerBg, setHeaderBg] = useState('#0f172a');
  const [banded, setBanded] = useState(true);
  const [showFooterTotal, setShowFooterTotal] = useState(true);
  const [groupByCol, setGroupByCol] = useState('');
  const [addStatusDropdownCol, setAddStatusDropdownCol] = useState('');
  const [addCheckboxCol, setAddCheckboxCol] = useState('');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Table2 className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Chuyển vùng thành Bảng Thông minh (Smart Table)' : 'Convert to Smart Table'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Tên bảng' : 'Table Name'}
              </label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Vùng dữ liệu (VD: A1:F8)' : 'Range (e.g. A1:F8)'}
              </label>
              <input
                value={range}
                onChange={(e) => setRange(e.target.value.toUpperCase())}
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {isVi ? 'Màu tiêu đề bảng' : 'Header Color'}
            </label>
            <div className="flex items-center gap-2">
              {['#0f172a', '#1d4ed8', '#047857', '#7c2d12', '#4c1d95'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setHeaderBg(c)}
                  style={{ backgroundColor: c }}
                  className={`w-7 h-7 rounded-lg transition-transform ${
                    headerBg === c ? 'ring-2 ring-offset-2 ring-blue-500 scale-105' : ''
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Gom nhóm cột' : 'Group by Col'}
              </label>
              <input
                value={groupByCol}
                onChange={(e) => setGroupByCol(e.target.value.toUpperCase().slice(0, 2))}
                placeholder="VD: B"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Cột Dropdown màu' : 'Status Chips Col'}
              </label>
              <input
                value={addStatusDropdownCol}
                onChange={(e) => setAddStatusDropdownCol(e.target.value.toUpperCase().slice(0, 2))}
                placeholder="VD: E"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Cột Checkbox' : 'Checkbox Col'}
              </label>
              <input
                value={addCheckboxCol}
                onChange={(e) => setAddCheckboxCol(e.target.value.toUpperCase().slice(0, 2))}
                placeholder="VD: F"
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
              />
            </div>
          </div>

          <div className="space-y-1.5 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={banded} onChange={(e) => setBanded(e.target.checked)} />
              <span>{isVi ? 'Tự động tô màu xen kẽ từng dòng (Alternating Colors)' : 'Alternating row colors'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showFooterTotal}
                onChange={(e) => setShowFooterTotal(e.target.checked)}
              />
              <span>{isVi ? 'Tự thêm dòng Tổng cộng (Footer SUM) cho các cột số' : 'Auto-insert Footer Total (SUM) row'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => {
                onApplySmartTable({
                  name: name.trim() || 'Smart Table',
                  range: range.trim() || 'A1:F8',
                  headerBg,
                  banded,
                  groupByCol: groupByCol.trim() || undefined,
                  showFooterTotal,
                  addStatusDropdownCol: addStatusDropdownCol.trim() || undefined,
                  addCheckboxCol: addCheckboxCol.trim() || undefined,
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              {isVi ? 'Áp dụng Bảng thông minh' : 'Apply Smart Table'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const SmartCleanupModal: React.FC<{
  lang: AppLanguage;
  sheet: ExcelSheet;
  rowCount: number;
  colCount: number;
  onApplyCleanup: (nextCells: Record<string, string>, summary: string) => void;
  onClose: () => void;
}> = ({ lang, sheet, rowCount, colCount, onApplyCleanup, onClose }) => {
  const isVi = lang === 'vi';
  const [trimSpaces, setTrimSpaces] = useState(true);
  const [removeDuplicateRows, setRemoveDuplicateRows] = useState(true);

  const preview = useMemo(() => {
    let whitespaceFixes = 0;
    let duplicateRows = 0;
    const seenSignatures = new Set<string>();
    const dupRowIndices = new Set<number>();

    for (let r = 2; r <= rowCount; r++) {
      const rowVals: string[] = [];
      let hasData = false;
      for (let c = 0; c < colCount; c++) {
        const key = `${colIndexToLetter(c)}${r}`;
        const raw = sheet.cells[key] || '';
        if (raw && !raw.startsWith('=')) {
          const cleaned = raw.trim().replace(/\s{2,}/g, ' ');
          if (cleaned !== raw) whitespaceFixes++;
          rowVals.push(cleaned.toLowerCase());
          if (cleaned) hasData = true;
        } else {
          rowVals.push(raw.toLowerCase());
          if (raw) hasData = true;
        }
      }
      if (hasData) {
        const sig = rowVals.join('||');
        if (seenSignatures.has(sig)) {
          duplicateRows++;
          dupRowIndices.add(r);
        } else {
          seenSignatures.add(sig);
        }
      }
    }
    return { whitespaceFixes, duplicateRows, dupRowIndices };
  }, [sheet.cells, rowCount, colCount]);

  const handleRun = () => {
    const nextCells: Record<string, string> = { ...sheet.cells };
    let fixedWs = 0;
    let removedDups = 0;

    if (trimSpaces) {
      for (const [k, v] of Object.entries(nextCells)) {
        if (v && !v.startsWith('=')) {
          const cleaned = v.trim().replace(/\s{2,}/g, ' ');
          if (cleaned !== v) {
            nextCells[k] = cleaned;
            fixedWs++;
          }
        }
      }
    }

    if (removeDuplicateRows && preview.dupRowIndices.size > 0) {
      for (const r of preview.dupRowIndices) {
        for (let c = 0; c < colCount; c++) {
          delete nextCells[`${colIndexToLetter(c)}${r}`];
        }
        removedDups++;
      }
    }

    const msg = isVi
      ? `Đã dọn ${fixedWs} ô thừa khoảng trắng và xóa ${removedDups} dòng trùng lặp!`
      : `Cleaned ${fixedWs} cells with extra whitespace and removed ${removedDups} duplicate rows!`;
    onApplyCleanup(nextCells, msg);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Smart Cleanup — Gợi ý làm sạch Sheet' : 'Smart Cleanup'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{isVi ? 'Ô thừa khoảng trắng' : 'Whitespace issues'}</div>
              <div className="text-lg font-bold tabular-nums text-amber-600 mt-0.5">{preview.whitespaceFixes}</div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="text-[11px] text-slate-500">{isVi ? 'Dòng trùng lặp hoàn toàn' : 'Duplicate rows'}</div>
              <div className="text-lg font-bold tabular-nums text-rose-600 mt-0.5">{preview.duplicateRows}</div>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={trimSpaces} onChange={(e) => setTrimSpaces(e.target.checked)} />
              <span>{isVi ? 'Xóa khoảng trắng đầu/cuối & khoảng trắng kép thừa' : 'Trim leading/trailing & double spaces'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={removeDuplicateRows}
                onChange={(e) => setRemoveDuplicateRows(e.target.checked)}
              />
              <span>{isVi ? 'Xóa các dòng dữ liệu trùng lặp hoàn toàn (giữ dòng đầu)' : 'Remove duplicate rows (keep first)'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleRun}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{isVi ? 'Làm sạch ngay (0đ)' : 'Clean Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export function applySmartTableToSheet(
  sheet: ExcelSheet,
  cfg: Omit<ExcelSmartTable, 'id'> & { addStatusDropdownCol?: string; addCheckboxCol?: string }
): ExcelSheet {
  const [startRef, endRef] = cfg.range.split(':');
  const s = parseCellRef(startRef || 'A1');
  const e = parseCellRef(endRef || 'F8');
  if (!s || !e) return sheet;

  const minC = Math.min(s.col, e.col);
  const maxC = Math.max(s.col, e.col);
  const minR = Math.min(s.row, e.row);
  const maxR = Math.max(s.row, e.row);

  const nextCells = { ...sheet.cells };
  const nextStyles = { ...sheet.styles };
  const nextValidations = { ...(sheet.validations || {}) };
  const nextDropdownColors = { ...(sheet.dropdownColors || {}) };
  const nextCheckboxes = new Set(sheet.checkboxCells || []);

  // Optional Group-by sort on body rows
  if (cfg.groupByCol) {
    const gColIdx = letterToColIndex(cfg.groupByCol);
    if (gColIdx >= minC && gColIdx <= maxC && maxR > minR + 1) {
      const bodyRows: Array<{ sortKey: string; vals: Record<number, string> }> = [];
      for (let r = minR + 1; r <= maxR; r++) {
        const vals: Record<number, string> = {};
        let hasAny = false;
        for (let c = minC; c <= maxC; c++) {
          const v = nextCells[`${colIndexToLetter(c)}${r}`] || '';
          vals[c] = v;
          if (v) hasAny = true;
        }
        if (hasAny) {
          bodyRows.push({ sortKey: String(vals[gColIdx] || ''), vals });
        }
      }
      bodyRows.sort((a, b) => a.sortKey.localeCompare(b.sortKey, 'vi'));
      bodyRows.forEach((row, idx) => {
        const r = minR + 1 + idx;
        for (let c = minC; c <= maxC; c++) {
          nextCells[`${colIndexToLetter(c)}${r}`] = row.vals[c] || '';
        }
      });
    }
  }

  // Style Header Row
  for (let c = minC; c <= maxC; c++) {
    const k = `${colIndexToLetter(c)}${minR}`;
    nextStyles[k] = {
      ...(nextStyles[k] || {}),
      bold: true,
      bg: cfg.headerBg,
      color: '#ffffff',
      border: 'all',
    };
  }

  // Style Body Rows + Banding + Optional Dropdown/Checkbox Columns
  const statusColIdx = cfg.addStatusDropdownCol ? letterToColIndex(cfg.addStatusDropdownCol) : -1;
  const checkColIdx = cfg.addCheckboxCol ? letterToColIndex(cfg.addCheckboxCol) : -1;

  for (let r = minR + 1; r <= maxR; r++) {
    const isEven = (r - minR) % 2 === 0;
    for (let c = minC; c <= maxC; c++) {
      const colL = colIndexToLetter(c);
      const k = `${colL}${r}`;
      nextStyles[k] = {
        ...(nextStyles[k] || {}),
        bg: cfg.banded && isEven ? '#f8fafc' : '#ffffff',
        border: 'all',
      };
      if (c === statusColIdx) {
        nextValidations[k] = ['Hoàn thành', 'Đang xử lý', 'Chờ duyệt', 'Trễ hạn', 'Chưa làm'];
        nextDropdownColors[k] = STATUS_DROPDOWN_COLOR_PRESET;
        if (!nextCells[k]) nextCells[k] = 'Đang xử lý';
      }
      if (c === checkColIdx) {
        nextCheckboxes.add(k);
        if (!nextCells[k]) nextCells[k] = 'FALSE';
      }
    }
  }

  // Optional Footer Total Row
  if (cfg.showFooterTotal) {
    const footerRow = maxR + 1;
    nextCells[`${colIndexToLetter(minC)}${footerRow}`] = 'Tổng cộng';
    for (let c = minC; c <= maxC; c++) {
      const colL = colIndexToLetter(c);
      const fk = `${colL}${footerRow}`;
      if (c > minC) {
        // Detect if column contains numbers
        let hasNums = false;
        for (let r = minR + 1; r <= maxR; r++) {
          const val = evaluateCell(`${colL}${r}`, nextCells, new Set(), sheet.namedRanges);
          if (typeof val === 'number' && !Number.isNaN(val)) {
            hasNums = true;
            break;
          }
        }
        if (hasNums) {
          nextCells[fk] = `=SUM(${colL}${minR + 1}:${colL}${maxR})`;
        } else if (c === checkColIdx) {
          nextCells[fk] = `=COUNTIF(${colL}${minR + 1}:${colL}${maxR},"TRUE")`;
        }
      }
      nextStyles[fk] = {
        ...(nextStyles[fk] || {}),
        bold: true,
        bg: '#f1f5f9',
        border: 'thick',
      };
    }
  }

  const newTable: ExcelSmartTable = {
    id: `tbl_${Date.now()}`,
    name: cfg.name,
    range: cfg.range,
    headerBg: cfg.headerBg,
    banded: cfg.banded,
    groupByCol: cfg.groupByCol,
    showFooterTotal: cfg.showFooterTotal,
  };

  return {
    ...sheet,
    cells: nextCells,
    styles: nextStyles,
    validations: nextValidations,
    dropdownColors: nextDropdownColors,
    checkboxCells: Array.from(nextCheckboxes),
    smartTables: [...(sheet.smartTables || []).filter((t) => t.range !== cfg.range), newTable],
  };
}
