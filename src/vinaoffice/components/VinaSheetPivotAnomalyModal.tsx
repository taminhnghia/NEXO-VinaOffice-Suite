import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  FileSpreadsheet,
  Filter,
  Layers,
  Paintbrush,
  Search,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { AppLanguage, ExcelSheet } from '../types';

interface VinaSheetPivotAnomalyModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  initialTab?: 'pivot' | 'anomaly';
  onJumpToCell: (cellRef: string) => void;
  onHighlightAnomalies: (cellRefs: string[]) => void;
  onInsertPivotSheet: (sheetName: string, rows: string[][]) => void;
  onClose: () => void;
}

type AggFn = 'sum' | 'avg' | 'count' | 'max' | 'min';
type ChartKind = 'bar' | 'hbar' | 'line';
type Sensitivity = 'strict' | 'standard' | 'sensitive';

export interface SheetAnomalyItem {
  id: string;
  cellRef: string;
  rowNum: number;
  colLetter: string;
  colHeader: string;
  rowLabel: string;
  value: number;
  mean: number;
  median: number;
  pctDiff: number;
  zScore: number;
  severity: 'high' | 'medium';
  reason: string;
}

function colIndexToLetter(idx: number): string {
  let n = idx + 1;
  let out = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

function parseCellRef(ref: string): { colIdx: number; rowNum: number } | null {
  const m = /^([A-Z]+)(\d+)$/i.exec(ref.trim());
  if (!m) return null;
  const letters = m[1].toUpperCase();
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return { colIdx: col - 1, rowNum: parseInt(m[2], 10) };
}

function toNumeric(val: string | number | boolean | undefined): number | null {
  if (val === undefined || val === null || typeof val === 'boolean') return null;
  if (typeof val === 'number') return Number.isFinite(val) ? val : null;
  const raw = String(val).trim();
  if (!raw || raw.startsWith('#')) return null;
  // Strip currency symbols, spaces, percentage, thousand separators intelligently
  const cleaned = raw
    .replace(/[₫đ$€£¥%\s]/g, '')
    .replace(/,(?=\d{3}(\D|$))/g, '')
    .replace(/\.(?=\d{3}(\D|$))/g, '');
  if (!cleaned || !/^-?\d+([.,]\d+)?$/.test(cleaned)) return null;
  const n = Number(cleaned.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

function formatViNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs >= 1_000_000_000) return `${(n / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tỷ`;
  if (abs >= 1_000_000) return `${(n / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} tr`;
  return n.toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

export function detectSheetAnomalies(
  sheet: ExcelSheet,
  evaluatedMap: Record<string, string | number | boolean>,
  sensitivity: Sensitivity = 'standard'
): SheetAnomalyItem[] {
  const zThreshold = sensitivity === 'strict' ? 2.6 : sensitivity === 'sensitive' ? 1.55 : 2.0;
  const iqrMultiplier = sensitivity === 'strict' ? 2.0 : sensitivity === 'sensitive' ? 1.15 : 1.5;

  // Determine grid bounds
  let maxCol = 0;
  let maxRow = 0;
  for (const key of Object.keys(sheet.cells)) {
    const parsed = parseCellRef(key);
    if (!parsed) continue;
    if (parsed.colIdx > maxCol) maxCol = parsed.colIdx;
    if (parsed.rowNum > maxRow) maxRow = parsed.rowNum;
  }
  if (maxRow < 4) return [];

  const anomalies: SheetAnomalyItem[] = [];

  for (let c = 0; c <= maxCol; c++) {
    const colLetter = colIndexToLetter(c);
    const headerRaw = String(evaluatedMap[`${colLetter}1`] ?? sheet.cells[`${colLetter}1`] ?? '').trim();
    const colHeader = headerRaw || `Cột ${colLetter}`;

    const points: { rowNum: number; cellRef: string; val: number; rowLabel: string }[] = [];
    for (let r = 2; r <= maxRow; r++) {
      const ref = `${colLetter}${r}`;
      const rawCell = (sheet.cells[ref] || '').trim();
      // Skip obvious summary rows (TỔNG, TOTAL, SUM formulas at bottom)
      const rowLabel = String(evaluatedMap[`A${r}`] ?? sheet.cells[`A${r}`] ?? `Dòng ${r}`).trim();
      if (/^(tổng|total|cộng|sum|grand total|tổng cộng)/i.test(rowLabel)) continue;
      if (/^=(SUM|AVERAGE|SUBTOTAL)\(/i.test(rawCell)) continue;

      const evalVal = evaluatedMap[ref] !== undefined ? evaluatedMap[ref] : sheet.cells[ref];
      const num = toNumeric(evalVal);
      if (num !== null) {
        points.push({ rowNum: r, cellRef: ref, val: num, rowLabel: rowLabel || `Dòng ${r}` });
      }
    }

    if (points.length < 4) continue;

    const vals = points.map((p) => p.val);
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((acc, v) => acc + (v - mean) ** 2, 0) / vals.length;
    const std = Math.sqrt(variance);

    const sorted = [...vals].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const median = sorted[Math.floor(sorted.length * 0.5)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const lowerFence = q1 - iqrMultiplier * iqr;
    const upperFence = q3 + iqrMultiplier * iqr;

    const positiveRatio = vals.filter((v) => v > 0).length / vals.length;

    for (const pt of points) {
      const z = std > 1e-9 ? (pt.val - mean) / std : 0;
      const absZ = Math.abs(z);
      const outsideIqr = iqr > 1e-9 && (pt.val < lowerFence || pt.val > upperFence);
      const unexpectedNegative = positiveRatio >= 0.75 && pt.val < 0;
      const unexpectedZero = positiveRatio >= 0.85 && pt.val === 0 && mean > 0;

      if (absZ >= zThreshold || outsideIqr || unexpectedNegative || unexpectedZero) {
        const pctDiff = Math.abs(mean) > 1e-9 ? ((pt.val - mean) / Math.abs(mean)) * 100 : 0;
        const severity: 'high' | 'medium' =
          absZ >= zThreshold + 0.65 || unexpectedNegative || Math.abs(pctDiff) >= 120 ? 'high' : 'medium';

        let reason = '';
        if (unexpectedNegative) {
          reason = `Giá trị âm bất thường (${formatViNumber(pt.val)}) trong khi đa số cột là số dương.`;
        } else if (unexpectedZero) {
          reason = `Giá trị bằng 0 đột ngột (trung bình cột là ${formatViNumber(mean)}).`;
        } else if (pt.val > mean) {
          reason = `Tăng đột biến +${Math.round(Math.abs(pctDiff))}% so với trung bình (${formatViNumber(mean)}), Z=${z.toFixed(2)}.`;
        } else {
          reason = `Giảm sâu -${Math.round(Math.abs(pctDiff))}% so với trung bình (${formatViNumber(mean)}), Z=${z.toFixed(2)}.`;
        }

        anomalies.push({
          id: `${pt.cellRef}_${colLetter}`,
          cellRef: pt.cellRef,
          rowNum: pt.rowNum,
          colLetter,
          colHeader,
          rowLabel: pt.rowLabel,
          value: pt.val,
          mean,
          median,
          pctDiff,
          zScore: z,
          severity,
          reason,
        });
      }
    }
  }

  return anomalies.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'high' ? -1 : 1;
    return Math.abs(b.zScore) - Math.abs(a.zScore);
  });
}

const CHART_PALETTE = ['#2563eb', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#f97316', '#14b8a6'];

export const VinaSheetPivotAnomalyModal: React.FC<VinaSheetPivotAnomalyModalProps> = ({
  lang,
  sheet,
  evaluatedMap,
  initialTab = 'pivot',
  onJumpToCell,
  onHighlightAnomalies,
  onInsertPivotSheet,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'pivot' | 'anomaly'>(initialTab);
  const [sensitivity, setSensitivity] = useState<Sensitivity>('standard');
  const [aggFn, setAggFn] = useState<AggFn>('sum');
  const [chartKind, setChartKind] = useState<ChartKind>('bar');
  const [anomalyFilter, setAnomalyFilter] = useState<'all' | 'high' | 'medium'>('all');
  const [anomalyQuery, setAnomalyQuery] = useState('');

  // Extract tabular structure from active sheet (row 1 = headers, rows 2..N = data)
  const tableData = useMemo(() => {
    let maxCol = 0;
    let maxRow = 0;
    for (const key of Object.keys(sheet.cells)) {
      const parsed = parseCellRef(key);
      if (!parsed) continue;
      if (parsed.colIdx > maxCol) maxCol = parsed.colIdx;
      if (parsed.rowNum > maxRow) maxRow = parsed.rowNum;
    }

    const columns: { idx: number; letter: string; name: string; numericCount: number; nonEmptyCount: number }[] = [];
    for (let c = 0; c <= Math.min(maxCol, 25); c++) {
      const letter = colIndexToLetter(c);
      const header = String(evaluatedMap[`${letter}1`] ?? sheet.cells[`${letter}1`] ?? '').trim();
      let numericCount = 0;
      let nonEmptyCount = 0;
      for (let r = 2; r <= maxRow; r++) {
        const ref = `${letter}${r}`;
        const v = evaluatedMap[ref] !== undefined ? evaluatedMap[ref] : sheet.cells[ref];
        if (v !== undefined && String(v).trim() !== '') {
          nonEmptyCount++;
          if (toNumeric(v) !== null) numericCount++;
        }
      }
      if (header || nonEmptyCount > 0) {
        columns.push({ idx: c, letter, name: header || `Cột ${letter}`, numericCount, nonEmptyCount });
      }
    }

    const rows: Record<string, string | number | boolean>[] = [];
    for (let r = 2; r <= maxRow; r++) {
      const firstLabel = String(evaluatedMap[`A${r}`] ?? sheet.cells[`A${r}`] ?? '').trim();
      if (/^(tổng|total|tổng cộng|grand total)/i.test(firstLabel)) continue;
      const rowObj: Record<string, string | number | boolean> = {};
      let hasAny = false;
      for (const col of columns) {
        const ref = `${col.letter}${r}`;
        const v = evaluatedMap[ref] !== undefined ? evaluatedMap[ref] : sheet.cells[ref];
        if (v !== undefined && String(v).trim() !== '') {
          rowObj[col.letter] = v;
          hasAny = true;
        }
      }
      if (hasAny) rows.push(rowObj);
    }

    return { columns, rows };
  }, [sheet, evaluatedMap]);

  const defaultRowCol = useMemo(() => {
    const dim = tableData.columns.find((c) => c.numericCount < Math.max(1, c.nonEmptyCount * 0.5));
    return dim?.letter || tableData.columns[0]?.letter || 'A';
  }, [tableData.columns]);

  const defaultMetricCol = useMemo(() => {
    const metric =
      tableData.columns.find((c) => c.letter !== defaultRowCol && c.numericCount >= Math.max(1, c.nonEmptyCount * 0.5)) ||
      tableData.columns[tableData.columns.length - 1];
    return metric?.letter || 'B';
  }, [tableData.columns, defaultRowCol]);

  const [rowField, setRowField] = useState<string>(defaultRowCol);
  const [metricField, setMetricField] = useState<string>(defaultMetricCol);

  const effectiveRowField = tableData.columns.some((c) => c.letter === rowField) ? rowField : defaultRowCol;
  const effectiveMetricField = tableData.columns.some((c) => c.letter === metricField) ? metricField : defaultMetricCol;

  const pivotResult = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const r of tableData.rows) {
      const label = String(r[effectiveRowField] ?? '(Trống)').trim() || '(Trống)';
      const num = toNumeric(r[effectiveMetricField]);
      if (!groups.has(label)) groups.set(label, []);
      if (aggFn === 'count') {
        groups.get(label)!.push(1);
      } else if (num !== null) {
        groups.get(label)!.push(num);
      }
    }

    const items = Array.from(groups.entries()).map(([label, nums]) => {
      let value = 0;
      if (aggFn === 'count') value = nums.length;
      else if (nums.length > 0) {
        if (aggFn === 'sum') value = nums.reduce((a, b) => a + b, 0);
        else if (aggFn === 'avg') value = nums.reduce((a, b) => a + b, 0) / nums.length;
        else if (aggFn === 'max') value = Math.max(...nums);
        else if (aggFn === 'min') value = Math.min(...nums);
      }
      return { label, count: nums.length, value };
    });

    items.sort((a, b) => b.value - a.value);
    const grandTotal =
      aggFn === 'avg'
        ? items.length > 0
          ? items.reduce((s, i) => s + i.value, 0) / items.length
          : 0
        : aggFn === 'max'
        ? items.length > 0
          ? Math.max(...items.map((i) => i.value))
          : 0
        : aggFn === 'min'
        ? items.length > 0
          ? Math.min(...items.map((i) => i.value))
          : 0
        : items.reduce((s, i) => s + i.value, 0);

    const maxAbs = Math.max(1, ...items.map((i) => Math.abs(i.value)));
    return { items, grandTotal, maxAbs };
  }, [tableData.rows, effectiveRowField, effectiveMetricField, aggFn]);

  const anomalies = useMemo(
    () => detectSheetAnomalies(sheet, evaluatedMap, sensitivity),
    [sheet, evaluatedMap, sensitivity]
  );

  const filteredAnomalies = useMemo(() => {
    const q = anomalyQuery.trim().toLowerCase();
    return anomalies.filter((a) => {
      if (anomalyFilter !== 'all' && a.severity !== anomalyFilter) return false;
      if (
        q &&
        !a.cellRef.toLowerCase().includes(q) &&
        !a.colHeader.toLowerCase().includes(q) &&
        !a.rowLabel.toLowerCase().includes(q) &&
        !a.reason.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [anomalies, anomalyFilter, anomalyQuery]);

  const rowFieldName = tableData.columns.find((c) => c.letter === effectiveRowField)?.name || effectiveRowField;
  const metricFieldName = tableData.columns.find((c) => c.letter === effectiveMetricField)?.name || effectiveMetricField;
  const aggLabel: Record<AggFn, string> = {
    sum: 'Tổng (SUM)',
    avg: 'Trung bình (AVG)',
    count: 'Đếm (COUNT)',
    max: 'Lớn nhất (MAX)',
    min: 'Nhỏ nhất (MIN)',
  };

  const handleInsertPivotToNewSheet = () => {
    const headerRow = [rowFieldName, `${aggLabel[aggFn]} - ${metricFieldName}`, 'Số bản ghi', 'Tỷ trọng (%)'];
    const totalSum = Math.max(1e-9, pivotResult.items.reduce((s, i) => s + Math.abs(i.value), 0));
    const dataRows = pivotResult.items.map((item) => [
      item.label,
      String(Math.round(item.value * 100) / 100),
      String(item.count),
      `${((Math.abs(item.value) / totalSum) * 100).toFixed(1)}%`,
    ]);
    dataRows.push([
      'TỔNG CỘNG',
      String(Math.round(pivotResult.grandTotal * 100) / 100),
      String(pivotResult.items.reduce((s, i) => s + i.count, 0)),
      '100%',
    ]);
    onInsertPivotSheet(`Pivot_${rowFieldName.slice(0, 14)}`, [headerRow, ...dataRows]);
    onClose();
  };

  const chartItems = pivotResult.items.slice(0, 10);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-gradient-to-r from-emerald-50/80 via-white to-blue-50/80 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {lang === 'vi' ? 'VinaSheet Pivot Charts & Cảnh báo Bất thường' : 'VinaSheet Pivot Charts & Anomaly Detection'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Sheet: <span className="font-semibold text-slate-700 dark:text-slate-200">{sheet.name}</span> · {tableData.rows.length} dòng dữ liệu · {tableData.columns.length} cột
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('pivot')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'pivot'
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Biểu đồ Pivot</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('anomaly')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                  activeTab === 'anomaly'
                    ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Cảnh báo Bất thường</span>
                {anomalies.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-bold">
                    {anomalies.length}
                  </span>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === 'pivot' ? (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* Controls Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Nhóm theo (Hàng)
                </label>
                <select
                  value={effectiveRowField}
                  onChange={(e) => setRowField(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                >
                  {tableData.columns.map((c) => (
                    <option key={c.letter} value={c.letter}>
                      {c.letter}: {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Giá trị tính toán (Cột số)
                </label>
                <select
                  value={effectiveMetricField}
                  onChange={(e) => setMetricField(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                >
                  {tableData.columns.map((c) => (
                    <option key={c.letter} value={c.letter}>
                      {c.letter}: {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Hàm tổng hợp
                </label>
                <select
                  value={aggFn}
                  onChange={(e) => setAggFn(e.target.value as AggFn)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                >
                  <option value="sum">Tổng (SUM)</option>
                  <option value="avg">Trung bình (AVG)</option>
                  <option value="count">Đếm số dòng (COUNT)</option>
                  <option value="max">Giá trị lớn nhất (MAX)</option>
                  <option value="min">Giá trị nhỏ nhất (MIN)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                  Kiểu biểu đồ Pivot
                </label>
                <div className="grid grid-cols-3 gap-1">
                  {([
                    ['bar', 'Cột'],
                    ['hbar', 'Ngang'],
                    ['line', 'Đường'],
                  ] as const).map(([k, lbl]) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setChartKind(k)}
                      className={`py-1.5 rounded-lg text-xs font-semibold border transition ${
                        chartKind === k
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {pivotResult.items.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-400">
                Chưa đủ dữ liệu có tiêu đề ở dòng 1 để tổng hợp Pivot. Hãy nhập bảng dữ liệu ở Sheet trước nhé!
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Interactive SVG Pivot Chart */}
                <div className="lg:col-span-7 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 flex flex-col">
                  <div className="flex items-center justify-between mb-3">
                    <div>
                      <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Biểu đồ {aggLabel[aggFn]} · {metricFieldName} theo {rowFieldName}
                      </h3>
                      <p className="text-[11px] text-slate-500">
                        Top {chartItems.length} nhóm dẫn đầu · Tổng: <span className="font-bold text-emerald-600">{formatViNumber(pivotResult.grandTotal)}</span>
                      </p>
                    </div>
                    <TrendingUp className="w-4 h-4 text-emerald-600" />
                  </div>

                  {chartKind === 'bar' && (
                    <svg viewBox="0 0 560 250" className="w-full h-60 overflow-visible">
                      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                        const y = 205 - t * 175;
                        return (
                          <g key={t}>
                            <line x1={48} y1={y} x2={545} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" strokeWidth="1" />
                            <text x={42} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b">
                              {formatViNumber(pivotResult.maxAbs * t)}
                            </text>
                          </g>
                        );
                      })}
                      {chartItems.map((item, idx) => {
                        const slotW = (545 - 56) / Math.max(1, chartItems.length);
                        const barW = Math.min(44, slotW * 0.64);
                        const x = 56 + idx * slotW + (slotW - barW) / 2;
                        const h = Math.max(4, (Math.abs(item.value) / pivotResult.maxAbs) * 175);
                        const y = 205 - h;
                        const fill = CHART_PALETTE[idx % CHART_PALETTE.length];
                        return (
                          <g key={item.label}>
                            <rect x={x} y={y} width={barW} height={h} rx={5} fill={fill} opacity={0.92} />
                            <text x={x + barW / 2} y={y - 5} textAnchor="middle" fontSize="9" fontWeight="700" fill="#334155">
                              {formatViNumber(item.value)}
                            </text>
                            <text x={x + barW / 2} y={222} textAnchor="middle" fontSize="9" fill="#475569">
                              {item.label.length > 10 ? `${item.label.slice(0, 9)}…` : item.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}

                  {chartKind === 'hbar' && (
                    <div className="space-y-2 py-1">
                      {chartItems.map((item, idx) => {
                        const pct = Math.max(3, (Math.abs(item.value) / pivotResult.maxAbs) * 100);
                        return (
                          <div key={item.label} className="space-y-0.5">
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-medium text-slate-700 dark:text-slate-200 truncate max-w-[60%]">{item.label}</span>
                              <span className="font-bold text-slate-900 dark:text-white">{formatViNumber(item.value)}</span>
                            </div>
                            <div className="w-full h-3.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${pct}%`,
                                  backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length],
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {chartKind === 'line' && (
                    <svg viewBox="0 0 560 250" className="w-full h-60 overflow-visible">
                      {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                        const y = 205 - t * 175;
                        return (
                          <g key={t}>
                            <line x1={48} y1={y} x2={545} y2={y} stroke="#e2e8f0" strokeDasharray="3 3" strokeWidth="1" />
                            <text x={42} y={y + 3} textAnchor="end" fontSize="9" fill="#64748b">
                              {formatViNumber(pivotResult.maxAbs * t)}
                            </text>
                          </g>
                        );
                      })}
                      {chartItems.length > 1 && (
                        <polyline
                          fill="none"
                          stroke="#2563eb"
                          strokeWidth="2.8"
                          strokeLinejoin="round"
                          strokeLinecap="round"
                          points={chartItems
                            .map((item, idx) => {
                              const x = 68 + (idx * (530 - 68)) / Math.max(1, chartItems.length - 1);
                              const y = 205 - (Math.abs(item.value) / pivotResult.maxAbs) * 175;
                              return `${x},${y}`;
                            })
                            .join(' ')}
                        />
                      )}
                      {chartItems.map((item, idx) => {
                        const x =
                          chartItems.length === 1
                            ? 295
                            : 68 + (idx * (530 - 68)) / Math.max(1, chartItems.length - 1);
                        const y = 205 - (Math.abs(item.value) / pivotResult.maxAbs) * 175;
                        return (
                          <g key={item.label}>
                            <circle cx={x} cy={y} r={5} fill="#2563eb" stroke="#fff" strokeWidth="2" />
                            <text x={x} y={y - 9} textAnchor="middle" fontSize="9" fontWeight="700" fill="#1e3a8a">
                              {formatViNumber(item.value)}
                            </text>
                            <text x={x} y={222} textAnchor="middle" fontSize="9" fill="#475569">
                              {item.label.length > 9 ? `${item.label.slice(0, 8)}…` : item.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  )}
                </div>

                {/* Pivot Table Preview */}
                <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col">
                  <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Bảng tổng hợp Pivot ({pivotResult.items.length} nhóm)
                    </span>
                    <button
                      type="button"
                      onClick={handleInsertPivotToNewSheet}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1 shadow-xs"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      <span>Chèn vào Sheet mới</span>
                    </button>
                  </div>
                  <div className="flex-1 max-h-68 overflow-y-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-100/80 dark:bg-slate-800 sticky top-0 text-[11px] text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="text-left px-3 py-2 font-semibold">{rowFieldName}</th>
                          <th className="text-right px-3 py-2 font-semibold">{aggFn.toUpperCase()}</th>
                          <th className="text-right px-3 py-2 font-semibold">SL</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {pivotResult.items.map((item) => (
                          <tr key={item.label} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            <td className="px-3 py-1.5 font-medium text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                              {item.label}
                            </td>
                            <td className="px-3 py-1.5 text-right font-semibold text-slate-900 dark:text-white">
                              {formatViNumber(item.value)}
                            </td>
                            <td className="px-3 py-1.5 text-right text-slate-500">{item.count}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-emerald-50/80 dark:bg-emerald-950/40 font-bold border-t border-emerald-200 dark:border-emerald-800">
                        <tr>
                          <td className="px-3 py-2 text-emerald-900 dark:text-emerald-200">TỔNG CỘNG</td>
                          <td className="px-3 py-2 text-right text-emerald-800 dark:text-emerald-200">
                            {formatViNumber(pivotResult.grandTotal)}
                          </td>
                          <td className="px-3 py-2 text-right text-emerald-700 dark:text-emerald-300">
                            {pivotResult.items.reduce((s, i) => s + i.count, 0)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* TAB 2: Automatic Statistical Anomaly Detection */
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/70">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-rose-600 shrink-0" />
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Quét bất thường thống kê (Z-Score + IQR Outlier Fence + Số âm/0 đột ngột)
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    Phát hiện {anomalies.length} điểm bất thường trên toàn bộ các cột số của sheet "{sheet.name}".
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5 text-[11px]">
                  {([
                    ['strict', 'Chặt'],
                    ['standard', 'Tiêu chuẩn'],
                    ['sensitive', 'Nhạy'],
                  ] as const).map(([key, lbl]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSensitivity(key)}
                      className={`px-2.5 py-1 rounded-md font-semibold transition ${
                        sensitivity === key
                          ? 'bg-rose-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>

                {anomalies.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onHighlightAnomalies(anomalies.map((a) => a.cellRef));
                      onClose();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    <span>Tô màu {anomalies.length} ô trên Sheet</span>
                  </button>
                )}
              </div>
            </div>

            {/* Filter & Search */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={anomalyQuery}
                  onChange={(e) => setAnomalyQuery(e.target.value)}
                  placeholder="Tìm theo ô (VD: C12), tên cột hoặc lý do..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div className="flex items-center gap-1 text-xs">
                <Filter className="w-3.5 h-3.5 text-slate-400 mr-1" />
                {([
                  ['all', `Tất cả (${anomalies.length})`],
                  ['high', `Mức Cao (${anomalies.filter((a) => a.severity === 'high').length})`],
                  ['medium', `Trung bình (${anomalies.filter((a) => a.severity === 'medium').length})`],
                ] as const).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setAnomalyFilter(k)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                      anomalyFilter === k
                        ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {filteredAnomalies.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <div className="text-sm font-bold text-slate-800 dark:text-white">
                  Không phát hiện bất thường số liệu ở ngưỡng hiện tại!
                </div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Các cột số đều phân bố ổn định. Bạn có thể chuyển độ nhạy sang "Nhạy" để rà soát các biến động nhỏ hơn.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {filteredAnomalies.map((a) => (
                  <div
                    key={a.id}
                    className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2.5 ${
                      a.severity === 'high'
                        ? 'border-rose-300 dark:border-rose-800 bg-rose-50/50 dark:bg-rose-950/30'
                        : 'border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-bold">
                            Ô {a.cellRef}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              a.severity === 'high'
                                ? 'bg-rose-600 text-white'
                                : 'bg-amber-500 text-white'
                            }`}
                          >
                            {a.severity === 'high' ? 'Cảnh báo Cao' : 'Lưu ý'}
                          </span>
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                            {a.colHeader} · {a.rowLabel}
                          </span>
                        </div>
                        <p className="text-[11.5px] text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                          {a.reason}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                          {formatViNumber(a.value)}
                        </div>
                        <div className="text-[10px] text-slate-500">TB: {formatViNumber(a.mean)}</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 dark:border-slate-700/60">
                      <span className="text-[10px] font-mono text-slate-500">
                        Z-Score: {a.zScore >= 0 ? '+' : ''}
                        {a.zScore.toFixed(2)} · Lệch {a.pctDiff >= 0 ? '+' : ''}
                        {Math.round(a.pctDiff)}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToCell(a.cellRef);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px] font-semibold text-blue-600 dark:text-blue-400"
                      >
                        Đi tới ô {a.cellRef} →
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
