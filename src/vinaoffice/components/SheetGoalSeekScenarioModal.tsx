import React, { useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  GitBranch,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelSheet } from '../types';
import { evaluateCell, formatCellValue } from '../utils/formulaEngine';

interface GoalSeekResult {
  found: boolean;
  inputValue: number;
  achievedTarget: number;
  iterations: number;
  error: number;
  message: string;
}

interface ScenarioItem {
  id: string;
  name: string;
  values: Record<string, string>;
}

function solveGoalSeek(
  baseCells: Record<string, string>,
  namedRanges: Record<string, string> | undefined,
  targetCell: string,
  targetVal: number,
  changingCell: string
): GoalSeekResult {
  const tKey = targetCell.trim().toUpperCase();
  const cKey = changingCell.trim().toUpperCase();
  const rawFormula = baseCells[tKey] || '';
  if (!rawFormula.startsWith('=')) {
    return {
      found: false,
      inputValue: 0,
      achievedTarget: 0,
      iterations: 0,
      error: Infinity,
      message: `Ô mục tiêu ${tKey} phải chứa công thức bắt đầu bằng dấu =.`,
    };
  }

  const evalAt = (x: number): number => {
    const cloned = { ...baseCells, [cKey]: String(x) };
    const v = evaluateCell(tKey, cloned, new Set(), namedRanges);
    return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
  };

  const startVal = Number(baseCells[cKey]) || 0;
  let x0 = startVal === 0 ? 1 : startVal;
  let x1 = x0 === 0 ? 10 : x0 * 1.1 + 1;
  let f0 = evalAt(x0) - targetVal;
  let f1 = evalAt(x1) - targetVal;

  if (Number.isNaN(f0) || Number.isNaN(f1)) {
    return {
      found: false,
      inputValue: startVal,
      achievedTarget: NaN,
      iterations: 0,
      error: Infinity,
      message: `Không thể tính công thức tại ô ${tKey} khi thay đổi ${cKey}.`,
    };
  }

  let bestX = Math.abs(f0) < Math.abs(f1) ? x0 : x1;
  let bestErr = Math.min(Math.abs(f0), Math.abs(f1));
  let iter = 0;

  // Secant method with damping + fallback bracket bisection
  for (iter = 1; iter <= 80; iter++) {
    if (bestErr < 1e-4) break;
    const denom = f1 - f0;
    let xNext: number;
    if (Math.abs(denom) < 1e-12) {
      xNext = x1 + (Math.abs(x1) * 0.25 + 1);
    } else {
      const step = (f1 * (x1 - x0)) / denom;
      const clampedStep = Math.max(-1e12, Math.min(1e12, step));
      xNext = x1 - clampedStep;
    }
    const fNext = evalAt(xNext) - targetVal;
    if (Number.isNaN(fNext)) break;

    if (Math.abs(fNext) < bestErr) {
      bestErr = Math.abs(fNext);
      bestX = xNext;
    }
    x0 = x1;
    f0 = f1;
    x1 = xNext;
    f1 = fNext;
  }

  // Fallback coarse grid + bisection if secant didn't converge tightly
  if (bestErr > 1e-2) {
    const probes = [-1e9, -1e6, -1e4, -100, 0, 1, 10, 100, 1000, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10];
    let lo = NaN;
    let hi = NaN;
    let prevX = probes[0];
    let prevF = evalAt(prevX) - targetVal;
    for (let i = 1; i < probes.length; i++) {
      const curX = probes[i];
      const curF = evalAt(curX) - targetVal;
      if (!Number.isNaN(curF) && Math.abs(curF) < bestErr) {
        bestErr = Math.abs(curF);
        bestX = curX;
      }
      if (!Number.isNaN(prevF) && !Number.isNaN(curF) && prevF * curF <= 0) {
        lo = prevX;
        hi = curX;
        break;
      }
      prevX = curX;
      prevF = curF;
    }
    if (!Number.isNaN(lo) && !Number.isNaN(hi)) {
      let fLo = evalAt(lo) - targetVal;
      for (let b = 0; b < 60; b++) {
        const mid = (lo + hi) / 2;
        const fMid = evalAt(mid) - targetVal;
        if (Math.abs(fMid) < bestErr) {
          bestErr = Math.abs(fMid);
          bestX = mid;
        }
        if (Math.abs(fMid) < 1e-4) break;
        if (fLo * fMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          fLo = fMid;
        }
      }
    }
  }

  const roundedX = Math.abs(bestX) >= 100 ? Math.round(bestX * 100) / 100 : Math.round(bestX * 10000) / 10000;
  const achieved = evalAt(roundedX);
  const finalErr = Math.abs(achieved - targetVal);
  const tolerance = Math.max(1, Math.abs(targetVal) * 0.005);

  return {
    found: finalErr <= tolerance,
    inputValue: roundedX,
    achievedTarget: achieved,
    iterations: iter,
    error: finalErr,
    message:
      finalErr <= tolerance
        ? `Tìm thấy nghiệm chính xác: đặt ${cKey} = ${roundedX.toLocaleString('vi-VN')} để ${tKey} đạt ${formatCellValue(achieved, 'number')}.`
        : `Nghiệm gần nhất sau ${iter} vòng lặp: ${cKey} = ${roundedX.toLocaleString('vi-VN')} → ${tKey} = ${formatCellValue(achieved, 'number')}.`,
  };
}

export const SheetGoalSeekScenarioModal: React.FC<{
  lang: AppLanguage;
  sheet: ExcelSheet;
  onApplyCellValue: (cellKey: string, value: string) => void;
  onCreateScenarioSheet: (newSheet: ExcelSheet) => void;
  onClose: () => void;
}> = ({ lang, sheet, onApplyCellValue, onCreateScenarioSheet, onClose }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'goalseek' | 'scenarios'>('goalseek');

  const formulaCells = useMemo(
    () =>
      Object.entries(sheet.cells)
        .filter(([, v]) => v.startsWith('='))
        .map(([k]) => k),
    [sheet.cells]
  );
  const numericInputCells = useMemo(
    () =>
      Object.entries(sheet.cells)
        .filter(([, v]) => v && !v.startsWith('=') && !Number.isNaN(Number(v)))
        .map(([k]) => k),
    [sheet.cells]
  );

  const [targetCell, setTargetCell] = useState(() => formulaCells[formulaCells.length - 1] || 'D6');
  const [targetValue, setTargetValue] = useState('100000000');
  const [changingCell, setChangingCell] = useState(() => numericInputCells[0] || 'B2');
  const [result, setResult] = useState<GoalSeekResult | null>(null);

  // What-If 3-Scenario Manager state
  const [varCells, setVarCells] = useState<string[]>(() =>
    numericInputCells.slice(0, Math.min(3, numericInputCells.length)).length
      ? numericInputCells.slice(0, Math.min(3, numericInputCells.length))
      : ['B2', 'C2']
  );
  const [kpiCells, setKpiCells] = useState<string[]>(() =>
    formulaCells.slice(0, Math.min(3, formulaCells.length)).length
      ? formulaCells.slice(0, Math.min(3, formulaCells.length))
      : ['D6']
  );
  const [newVarCell, setNewVarCell] = useState('');
  const [newKpiCell, setNewKpiCell] = useState('');

  const [scenarios, setScenarios] = useState<ScenarioItem[]>(() => {
    const buildMap = (mult: number) => {
      const m: Record<string, string> = {};
      (numericInputCells.slice(0, 3).length ? numericInputCells.slice(0, 3) : ['B2', 'C2']).forEach((k) => {
        const base = Number(sheet.cells[k]) || 100;
        m[k] = String(Math.round(base * mult * 100) / 100);
      });
      return m;
    };
    return [
      { id: 'sc_low', name: isVi ? 'Thận trọng (-15%)' : 'Conservative (-15%)', values: buildMap(0.85) },
      { id: 'sc_base', name: isVi ? 'Cơ sở (Hiện tại)' : 'Base Case', values: buildMap(1.0) },
      { id: 'sc_high', name: isVi ? 'Lạc quan (+25%)' : 'Optimistic (+25%)', values: buildMap(1.25) },
    ];
  });

  const handleSolve = () => {
    const numTarget = Number(targetValue.replace(/,/g, ''));
    if (Number.isNaN(numTarget)) return;
    const res = solveGoalSeek(sheet.cells, sheet.namedRanges, targetCell, numTarget, changingCell);
    setResult(res);
  };

  const scenarioComparison = useMemo(() => {
    return scenarios.map((sc) => {
      const cloned = { ...sheet.cells };
      varCells.forEach((vc) => {
        if (sc.values[vc] !== undefined && sc.values[vc] !== '') {
          cloned[vc] = sc.values[vc];
        }
      });
      const kpiOutputs: Record<string, number | string> = {};
      kpiCells.forEach((kc) => {
        const v = evaluateCell(kc, cloned, new Set(), sheet.namedRanges);
        kpiOutputs[kc] = typeof v === 'boolean' ? String(v) : v;
      });
      return { ...sc, kpiOutputs };
    });
  }, [scenarios, sheet.cells, sheet.namedRanges, varCells, kpiCells]);

  const handleExportScenarioSheet = () => {
    const cells: Record<string, string> = {
      A1: isVi ? 'BẢNG SO SÁNH KỊCH BẢN WHAT-IF' : 'WHAT-IF SCENARIO COMPARISON',
      A2: isVi ? 'Chỉ tiêu / Ô tham chiếu' : 'Metric / Cell',
    };
    const styles: ExcelSheet['styles'] = {
      A1: { bold: true, fontSize: 13, bg: '#1e3a8a', color: '#ffffff' },
      A2: { bold: true, bg: '#f1f5f9' },
    };

    const cols = ['B', 'C', 'D', 'E', 'F'];
    scenarioComparison.forEach((sc, idx) => {
      const col = cols[idx];
      if (!col) return;
      cells[`${col}2`] = sc.name;
      styles[`${col}2`] = { bold: true, bg: '#e0e7ff', align: 'center' };
    });

    let r = 3;
    varCells.forEach((vc) => {
      cells[`A${r}`] = `${isVi ? 'Biến đầu vào' : 'Input'} (${vc})`;
      styles[`A${r}`] = { bg: '#f8fafc' };
      scenarioComparison.forEach((sc, idx) => {
        const col = cols[idx];
        if (!col) return;
        cells[`${col}${r}`] = sc.values[vc] ?? sheet.cells[vc] ?? '0';
        styles[`${col}${r}`] = { align: 'right', format: 'number' };
      });
      r++;
    });

    kpiCells.forEach((kc) => {
      cells[`A${r}`] = `${isVi ? 'Kết quả KPI' : 'KPI Output'} (${kc})`;
      styles[`A${r}`] = { bold: true, bg: '#ecfdf5', color: '#065f46' };
      scenarioComparison.forEach((sc, idx) => {
        const col = cols[idx];
        if (!col) return;
        cells[`${col}${r}`] = String(sc.kpiOutputs[kc] ?? '');
        styles[`${col}${r}`] = { bold: true, align: 'right', format: 'vnd', bg: '#ecfdf5' };
      });
      r++;
    });

    onCreateScenarioSheet({
      id: `sheet_whatif_${Date.now()}`,
      name: isVi ? 'So sánh Kịch bản' : 'What-If Scenarios',
      cells,
      styles,
      colWidths: { A: 220, B: 160, C: 160, D: 160 },
      freezeRow1: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Target className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Goal Seek & Quản lý Kịch bản What-If (3 Phương án)' : 'Goal Seek & What-If Scenario Manager'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Giải ngược giá trị đầu vào để đạt lợi nhuận/KPI mục tiêu · So sánh 3 phương án tức thì'
                  : 'Back-solve inputs to hit exact targets & compare multi-scenario KPIs'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('goalseek')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === 'goalseek'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{isVi ? 'Tìm Mục Tiêu (Goal Seek)' : 'Goal Seek Solver'}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('scenarios')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
              tab === 'scenarios'
                ? 'bg-emerald-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>{isVi ? 'So sánh 3 Kịch bản (What-If)' : '3-Scenario What-If'}</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'goalseek' ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isVi ? '1. Ô công thức mục tiêu (Set cell)' : '1. Formula Target Cell'}
                  </label>
                  <input
                    value={targetCell}
                    onChange={(e) => setTargetCell(e.target.value.toUpperCase())}
                    placeholder="VD: D6"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-bold text-slate-900 dark:text-white"
                  />
                  {formulaCells.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {formulaCells.slice(0, 6).map((fc) => (
                        <button
                          key={fc}
                          type="button"
                          onClick={() => setTargetCell(fc)}
                          className={`px-1.5 py-0.5 rounded text-[10.5px] font-mono font-semibold border ${
                            targetCell === fc
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          {fc}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isVi ? '2. Giá trị mong muốn (To value)' : '2. Desired Value'}
                  </label>
                  <input
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    placeholder="100000000"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-bold text-slate-900 dark:text-white tabular-nums"
                  />
                  <div className="text-[11px] text-slate-400">
                    {isVi ? 'Hiện tại:' : 'Current:'}{' '}
                    <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      {formatCellValue(evaluateCell(targetCell, sheet.cells, new Set(), sheet.namedRanges), 'number')}
                    </span>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isVi ? '3. Ô biến cần tìm (By changing)' : '3. Changing Input Cell'}
                  </label>
                  <input
                    value={changingCell}
                    onChange={(e) => setChangingCell(e.target.value.toUpperCase())}
                    placeholder="VD: B2"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono font-bold text-slate-900 dark:text-white"
                  />
                  {numericInputCells.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {numericInputCells.slice(0, 6).map((nc) => (
                        <button
                          key={nc}
                          type="button"
                          onClick={() => setChangingCell(nc)}
                          className={`px-1.5 py-0.5 rounded text-[10.5px] font-mono font-semibold border ${
                            changingCell === nc
                              ? 'border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          {nc}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSolve}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chạy bộ giải Goal Seek ngay' : 'Run Goal Seek Solver'}</span>
              </button>

              {result && (
                <div
                  className={`p-4 rounded-xl border space-y-3 ${
                    result.found
                      ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30'
                      : 'border-amber-300 bg-amber-50/70 dark:border-amber-800 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900 dark:text-white">{result.message}</div>
                  <div className="grid grid-cols-3 gap-3 text-xs tabular-nums">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isVi ? `Giá trị ${changingCell} cần đặt` : `Solved ${changingCell}`}</div>
                      <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                        {result.inputValue.toLocaleString('vi-VN')}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isVi ? `Kết quả ${targetCell}` : `Achieved ${targetCell}`}</div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                        {Number.isFinite(result.achievedTarget) ? formatCellValue(result.achievedTarget, 'number') : 'N/A'}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <div className="text-[11px] text-slate-500">{isVi ? 'Số vòng lặp' : 'Iterations'}</div>
                      <div className="text-sm font-extrabold text-slate-900 dark:text-white">{result.iterations}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyCellValue(changingCell.trim().toUpperCase(), String(result.inputValue));
                      onClose();
                    }}
                    className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{isVi ? `Áp dụng ${changingCell} = ${result.inputValue.toLocaleString('vi-VN')} vào Sheet` : 'Apply to Sheet'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {isVi ? 'Các ô Biến đầu vào thay đổi' : 'Variable Input Cells'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {varCells.map((vc) => (
                      <span
                        key={vc}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-mono font-bold"
                      >
                        {vc}
                        <button type="button" onClick={() => setVarCells((p) => p.filter((x) => x !== vc))}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newVarCell}
                      onChange={(e) => setNewVarCell(e.target.value.toUpperCase())}
                      placeholder="VD: B3"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const k = newVarCell.trim().toUpperCase();
                        if (k && !varCells.includes(k)) setVarCells((p) => [...p, k]);
                        setNewVarCell('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {isVi ? 'Các ô Kết quả KPI cần so sánh' : 'KPI Formula Output Cells'}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {kpiCells.map((kc) => (
                      <span
                        key={kc}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-xs font-mono font-bold"
                      >
                        {kc}
                        <button type="button" onClick={() => setKpiCells((p) => p.filter((x) => x !== kc))}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      value={newKpiCell}
                      onChange={(e) => setNewKpiCell(e.target.value.toUpperCase())}
                      placeholder="VD: D10"
                      className="flex-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const k = newKpiCell.trim().toUpperCase();
                        if (k && !kpiCells.includes(k)) setKpiCells((p) => [...p, k]);
                        setNewKpiCell('');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
                      <th className="p-2.5 text-left font-bold text-slate-700 dark:text-slate-200">
                        {isVi ? 'Tham số / KPI' : 'Cell'}
                      </th>
                      {scenarioComparison.map((sc, idx) => (
                        <th key={sc.id} className="p-2 text-left">
                          <div className="flex items-center gap-1">
                            <input
                              value={sc.name}
                              onChange={(e) =>
                                setScenarios((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item))
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                            />
                            {scenarios.length > 2 && (
                              <button
                                type="button"
                                onClick={() => setScenarios((prev) => prev.filter((x) => x.id !== sc.id))}
                                className="p-1 text-slate-400 hover:text-rose-600"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {varCells.map((vc) => (
                      <tr key={`var_${vc}`}>
                        <td className="p-2.5 font-mono font-bold text-blue-700 dark:text-blue-400">
                          {isVi ? `Đầu vào ${vc}` : `Input ${vc}`}
                        </td>
                        {scenarios.map((sc, idx) => (
                          <td key={`${sc.id}_${vc}`} className="p-2">
                            <input
                              value={sc.values[vc] ?? sheet.cells[vc] ?? ''}
                              onChange={(e) =>
                                setScenarios((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, values: { ...item.values, [vc]: e.target.value } } : item
                                  )
                                )
                              }
                              className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono text-right tabular-nums"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                    {kpiCells.map((kc) => (
                      <tr key={`kpi_${kc}`} className="bg-emerald-50/40 dark:bg-emerald-950/20">
                        <td className="p-2.5 font-mono font-bold text-emerald-700 dark:text-emerald-400">
                          {isVi ? `KPI ${kc}` : `KPI ${kc}`}
                        </td>
                        {scenarioComparison.map((sc) => (
                          <td
                            key={`${sc.id}_${kc}`}
                            className="p-2.5 text-right font-bold text-slate-900 dark:text-white tabular-nums"
                          >
                            {formatCellValue(sc.kpiOutputs[kc] ?? '', 'number')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const baseVals: Record<string, string> = {};
                    varCells.forEach((vc) => {
                      baseVals[vc] = sheet.cells[vc] || '0';
                    });
                    setScenarios((prev) => [
                      ...prev,
                      { id: `sc_${Date.now()}`, name: `${isVi ? 'Kịch bản' : 'Scenario'} ${prev.length + 1}`, values: baseVals },
                    ]);
                  }}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Thêm kịch bản' : 'Add Scenario'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportScenarioSheet}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Xuất thành Sheet So sánh mới' : 'Create Comparison Sheet'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
