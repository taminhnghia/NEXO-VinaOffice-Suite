import React, { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Check, Sparkles, TrendingUp, X } from 'lucide-react';
import type { AppLanguage, ExcelSheet } from '../types';

interface ExcelForecastModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  onInsertForecastRows: (
    updates: Record<string, string>,
    summaryLabel: string
  ) => void;
  onClose: () => void;
}

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];

function parseNumericCell(raw: string | number | boolean | undefined): number | null {
  if (raw === undefined || raw === null || typeof raw === 'boolean') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const cleaned = raw.replace(/[,₫$%\s]/g, '').trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export const ExcelForecastModal: React.FC<ExcelForecastModalProps> = ({
  lang,
  sheet,
  evaluatedMap,
  onInsertForecastRows,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [labelCol, setLabelCol] = useState('A');
  const [valueCol, setValueCol] = useState('B');
  const [startRow, setStartRow] = useState(2);
  const [endRow, setEndRow] = useState(12);
  const [periods, setPeriods] = useState<3 | 6 | 12>(6);

  const analysis = useMemo(() => {
    const history: Array<{ idx: number; row: number; label: string; actual: number }> = [];
    const safeStart = Math.max(1, Math.min(startRow, endRow));
    const safeEnd = Math.max(safeStart, Math.min(100, endRow));

    for (let r = safeStart; r <= safeEnd; r++) {
      const valKey = `${valueCol}${r}`;
      const lblKey = `${labelCol}${r}`;
      const rawVal = evaluatedMap[valKey] ?? sheet.cells[valKey];
      const num = parseNumericCell(rawVal);
      if (num !== null) {
        const lbl = String(evaluatedMap[lblKey] ?? sheet.cells[lblKey] ?? `Kỳ ${history.length + 1}`).trim();
        history.push({ idx: history.length, row: r, label: lbl || `Kỳ ${history.length + 1}`, actual: num });
      }
    }

    if (history.length < 2) {
      return {
        valid: false,
        history,
        forecast: [] as Array<{
          label: string;
          base: number;
          conservative: number;
          optimistic: number;
        }>,
        chartData: [] as Array<Record<string, string | number | null>>,
        slope: 0,
        rSquared: 0,
        avgGrowthPct: 0,
        lastRowUsed: safeEnd,
      };
    }

    const n = history.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumXX = 0;
    for (const pt of history) {
      sumX += pt.idx;
      sumY += pt.actual;
      sumXY += pt.idx * pt.actual;
      sumXX += pt.idx * pt.idx;
    }
    const denom = n * sumXX - sumX * sumX;
    const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;

    // R-squared
    const meanY = sumY / n;
    let ssTot = 0;
    let ssRes = 0;
    for (const pt of history) {
      const pred = intercept + slope * pt.idx;
      ssTot += (pt.actual - meanY) ** 2;
      ssRes += (pt.actual - pred) ** 2;
    }
    const rSquared = ssTot === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / ssTot));

    const firstVal = history[0].actual;
    const lastVal = history[n - 1].actual;
    const avgGrowthPct =
      firstVal !== 0 ? ((lastVal - firstVal) / Math.abs(firstVal) / Math.max(1, n - 1)) * 100 : 0;

    const forecast: Array<{
      label: string;
      base: number;
      conservative: number;
      optimistic: number;
    }> = [];

    for (let i = 1; i <= periods; i++) {
      const x = n - 1 + i;
      const base = Math.round((intercept + slope * x) * 100) / 100;
      const conservative = Math.round(base * 0.88 * 100) / 100;
      const optimistic = Math.round(base * 1.18 * 100) / 100;
      forecast.push({
        label: `Dự báo +${i}`,
        base,
        conservative,
        optimistic,
      });
    }

    const chartData: Array<Record<string, string | number | null>> = [
      ...history.map((h, i) => ({
        label: h.label,
        actual: h.actual,
        base: i === history.length - 1 ? h.actual : null,
        conservative: i === history.length - 1 ? h.actual : null,
        optimistic: i === history.length - 1 ? h.actual : null,
      })),
      ...forecast.map((f) => ({
        label: f.label,
        actual: null,
        base: f.base,
        conservative: f.conservative,
        optimistic: f.optimistic,
      })),
    ];

    return {
      valid: true,
      history,
      forecast,
      chartData,
      slope,
      rSquared,
      avgGrowthPct,
      lastRowUsed: history[history.length - 1].row,
    };
  }, [labelCol, valueCol, startRow, endRow, periods, sheet.cells, evaluatedMap]);

  const handleInsert = () => {
    if (!analysis.valid) return;
    const updates: Record<string, string> = {};
    const valColIdx = COLS.indexOf(valueCol);
    const consCol = COLS[Math.min(COLS.length - 1, valColIdx + 1)];
    const optCol = COLS[Math.min(COLS.length - 1, valColIdx + 2)];

    const headerRow = analysis.lastRowUsed + 1;
    updates[`${labelCol}${headerRow}`] = 'Kỳ dự báo (VinaSheet AI)';
    updates[`${valueCol}${headerRow}`] = 'Kịch bản Cơ sở';
    if (consCol !== valueCol) updates[`${consCol}${headerRow}`] = 'Thận trọng (-12%)';
    if (optCol !== consCol) updates[`${optCol}${headerRow}`] = 'Tích cực (+18%)';

    analysis.forecast.forEach((f, idx) => {
      const r = headerRow + 1 + idx;
      updates[`${labelCol}${r}`] = f.label;
      updates[`${valueCol}${r}`] = String(Math.round(f.base));
      if (consCol !== valueCol) updates[`${consCol}${r}`] = `=ROUND(${valueCol}${r}*0.88,0)`;
      if (optCol !== consCol) updates[`${optCol}${r}`] = `=ROUND(${valueCol}${r}*1.18,0)`;
    });

    onInsertForecastRows(updates, `Đã chèn ${analysis.forecast.length} kỳ dự báo 3 kịch bản vào trang tính!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Dự báo Tài chính & 3 Kịch bản (VinaSheet AI)' : 'AI Financial & Scenario Forecast'}
              </h2>
              <p className="text-[11px] text-slate-500">
                Hồi quy tuyến tính tự động · Kịch bản Thận trọng / Cơ sở / Tích cực · Chèn công thức 1 chạm
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Controls */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-xs">
            <div>
              <label className="block text-[10.5px] font-bold text-slate-500 mb-1">Cột nhãn (Thời gian)</label>
              <select
                value={labelCol}
                onChange={(e) => setLabelCol(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                {COLS.map((c) => (
                  <option key={c} value={c}>
                    Cột {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-slate-500 mb-1">Cột số liệu</label>
              <select
                value={valueCol}
                onChange={(e) => setValueCol(e.target.value)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                {COLS.map((c) => (
                  <option key={c} value={c}>
                    Cột {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-slate-500 mb-1">Từ dòng</label>
              <input
                type="number"
                min={1}
                max={99}
                value={startRow}
                onChange={(e) => setStartRow(Number(e.target.value) || 1)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-slate-500 mb-1">Đến dòng</label>
              <input
                type="number"
                min={2}
                max={100}
                value={endRow}
                onChange={(e) => setEndRow(Number(e.target.value) || 12)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[10.5px] font-bold text-slate-500 mb-1">Số kỳ dự báo</label>
              <select
                value={periods}
                onChange={(e) => setPeriods(Number(e.target.value) as 3 | 6 | 12)}
                className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-semibold"
              >
                <option value={3}>3 kỳ tới</option>
                <option value={6}>6 kỳ tới</option>
                <option value={12}>12 kỳ tới</option>
              </select>
            </div>
          </div>

          {!analysis.valid ? (
            <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center space-y-2">
              <Sparkles className="w-7 h-7 text-slate-400 mx-auto" />
              <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                Chưa đủ dữ liệu số ở Cột {valueCol} (dòng {startRow}–{endRow})
              </div>
              <p className="text-xs text-slate-500">
                Vui lòng nhập ít nhất 2 dòng số liệu (ví dụ doanh thu theo tháng ở Cột B) hoặc chọn đúng cột chứa số liệu của bạn.
              </p>
            </div>
          ) : (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500">Độ phù hợp mô hình (R²)</div>
                  <div className="text-lg font-bold text-slate-900 dark:text-white tabular-nums mt-0.5">
                    {Math.round(analysis.rSquared * 100)}%
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  <div className="text-[11px] font-semibold text-slate-500">Xu hướng trung bình / kỳ</div>
                  <div
                    className={`text-lg font-bold tabular-nums mt-0.5 ${
                      analysis.slope >= 0 ? 'text-emerald-600' : 'text-rose-600'
                    }`}
                  >
                    {analysis.slope >= 0 ? '+' : ''}
                    {Math.round(analysis.slope).toLocaleString('vi-VN')} ({analysis.avgGrowthPct >= 0 ? '+' : ''}
                    {analysis.avgGrowthPct.toFixed(1)}%)
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Dự báo Cơ sở kỳ cuối (+{periods})
                  </div>
                  <div className="text-lg font-bold text-emerald-800 dark:text-emerald-200 tabular-nums mt-0.5">
                    {Math.round(analysis.forecast[analysis.forecast.length - 1].base).toLocaleString('vi-VN')}
                  </div>
                </div>
              </div>

              {/* Chart */}
              <div className="h-64 w-full rounded-xl border border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-950/40">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analysis.chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Line type="monotone" dataKey="actual" name="Thực tế" stroke="#0f172a" strokeWidth={2.5} dot={{ r: 3 }} />
                    <Line type="monotone" dataKey="base" name="Cơ sở" stroke="#2563eb" strokeWidth={2.2} strokeDasharray="5 3" />
                    <Line type="monotone" dataKey="optimistic" name="Tích cực (+18%)" stroke="#059669" strokeWidth={1.8} />
                    <Line type="monotone" dataKey="conservative" name="Thận trọng (-12%)" stroke="#d97706" strokeWidth={1.8} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/40">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            Đóng
          </button>
          <button
            type="button"
            disabled={!analysis.valid}
            onClick={handleInsert}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold"
          >
            <Check className="w-4 h-4" />
            <span>Chèn dòng dự báo &amp; công thức vào Sheet</span>
          </button>
        </div>
      </div>
    </div>
  );
};
