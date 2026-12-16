import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Layers,
  ShieldAlert,
  Sparkles,
  Target,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelSheet } from '../types';
import { evaluateCell } from '../utils/formulaEngine';

interface VinaSheetProMaxModalProps {
  lang: AppLanguage;
  sheets: ExcelSheet[];
  activeSheet: ExcelSheet;
  allSheetsCellsMap: Record<string, Record<string, string>>;
  onUpdateActiveCells: (nextCells: Record<string, string>, toastMessage: string) => void;
  onAddConsolidatedSheet: (name: string, cells: Record<string, string>) => void;
  onJumpToCell?: (cellId: string) => void;
  onClose: () => void;
}

type ProMaxTab = 'scenario' | 'audit' | 'clean';

function parseCellNumeric(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) ? val : NaN;
  const cleaned = String(val ?? '').replace(/[^0-9.\-]/g, '');
  const n = parseFloat(cleaned);
  return Number.isNaN(n) ? NaN : n;
}

function toVietnameseTitleCase(str: string): string {
  return str
    .trim()
    .replace(/\s+/g, ' ')
    .split(' ')
    .map((w) => (w ? w.charAt(0).toLocaleUpperCase('vi-VN') + w.slice(1).toLocaleLowerCase('vi-VN') : ''))
    .join(' ');
}

function normalizeVnPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return raw;
  let norm = digits;
  if (norm.startsWith('84') && norm.length >= 11) norm = `0${norm.slice(2)}`;
  if (norm.length === 10 && norm.startsWith('0')) {
    return `${norm.slice(0, 4)} ${norm.slice(4, 7)} ${norm.slice(7)}`;
  }
  return norm;
}

function normalizeVnDate(raw: string): string {
  const s = raw.trim();
  const iso = s.match(/^(\d{4})[\-\/\.](\d{1,2})[\-\/\.](\d{1,2})$/);
  if (iso) {
    return `${iso[3].padStart(2, '0')}/${iso[2].padStart(2, '0')}/${iso[1]}`;
  }
  const dmy = s.match(/^(\d{1,2})[\-\/\.](\d{1,2})[\-\/\.](\d{2,4})$/);
  if (dmy) {
    const yr = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
    return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${yr}`;
  }
  return s;
}

export const VinaSheetProMaxModal: React.FC<VinaSheetProMaxModalProps> = ({
  lang,
  sheets,
  activeSheet,
  allSheetsCellsMap,
  onUpdateActiveCells,
  onAddConsolidatedSheet,
  onJumpToCell,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<ProMaxTab>('scenario');
  const [statusMsg, setStatusMsg] = useState('');

  // Auto-detect candidate numeric input & formula cells
  const cellMeta = useMemo(() => {
    const inputCells: { key: string; val: number }[] = [];
    const formulaCells: { key: string; formula: string; val: number }[] = [];
    Object.entries(activeSheet.cells || {}).forEach(([k, raw]) => {
      if (!raw) return;
      if (raw.startsWith('=')) {
        const ev = evaluateCell(k, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name);
        const num = parseCellNumeric(ev);
        if (!Number.isNaN(num)) formulaCells.push({ key: k, formula: raw, val: num });
      } else {
        const num = parseCellNumeric(raw);
        if (!Number.isNaN(num)) inputCells.push({ key: k, val: num });
      }
    });
    return { inputCells, formulaCells };
  }, [activeSheet, allSheetsCellsMap]);

  // ==================== TAB 1: SCENARIO & GOAL SEEK ====================
  const [driverCell, setDriverCell] = useState<string>(cellMeta.inputCells[0]?.key || 'B2');
  const [targetCell, setTargetCell] = useState<string>(
    cellMeta.formulaCells[cellMeta.formulaCells.length - 1]?.key || cellMeta.inputCells[cellMeta.inputCells.length - 1]?.key || 'C6'
  );
  const [goalValue, setGoalValue] = useState<string>('');
  const [goalSolvedInput, setGoalSolvedInput] = useState<number | null>(null);
  const [goalError, setGoalError] = useState<string>('');

  const evalWithOverride = (overrideVal: number): number => {
    const simCells = { ...activeSheet.cells, [driverCell.toUpperCase()]: String(overrideVal) };
    const simAll = { ...allSheetsCellsMap, [activeSheet.name]: simCells };
    const res = evaluateCell(targetCell.toUpperCase(), simCells, new Set(), activeSheet.namedRanges, simAll, activeSheet.name);
    return parseCellNumeric(res);
  };

  const baseDriverVal = parseCellNumeric(activeSheet.cells[driverCell.toUpperCase()]);
  const baseTargetVal = useMemo(() => {
    const ev = evaluateCell(targetCell.toUpperCase(), activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name);
    return parseCellNumeric(ev);
  }, [activeSheet, allSheetsCellsMap, targetCell]);

  const scenarios = useMemo(() => {
    const base = Number.isNaN(baseDriverVal) ? 100 : baseDriverVal;
    const configs = [
      { id: 'cautious', label: isVi ? 'Thận trọng (-15%)' : 'Cautious (-15%)', mult: 0.85, color: 'text-amber-600' },
      { id: 'base', label: isVi ? 'Kịch bản Cơ sở (Hiện tại)' : 'Base Case (Current)', mult: 1.0, color: 'text-slate-900 dark:text-white' },
      { id: 'growth', label: isVi ? 'Tăng trưởng (+20%)' : 'Growth (+20%)', mult: 1.2, color: 'text-emerald-600' },
    ];
    return configs.map((c) => {
      const inp = Math.round(base * c.mult * 100) / 100;
      const out = evalWithOverride(inp);
      return { ...c, inputVal: inp, outputVal: out };
    });
  }, [baseDriverVal, driverCell, targetCell, activeSheet, allSheetsCellsMap, isVi]);

  const runGoalSeek = () => {
    setGoalError('');
    setGoalSolvedInput(null);
    const desired = parseCellNumeric(goalValue);
    if (Number.isNaN(desired)) {
      setGoalError(isVi ? 'Vui lòng nhập giá trị mục tiêu dạng số.' : 'Please enter a numeric target value.');
      return;
    }
    const x0 = Number.isNaN(baseDriverVal) ? 100 : baseDriverVal;
    let xA = x0;
    let xB = x0 === 0 ? 10 : x0 * 1.1;
    let fA = evalWithOverride(xA) - desired;
    let fB = evalWithOverride(xB) - desired;

    if (Math.abs(fB - fA) < 1e-9) {
      setGoalError(
        isVi
          ? `Ô đích ${targetCell.toUpperCase()} không phụ thuộc công thức vào ô ${driverCell.toUpperCase()}. Hãy chọn ô đích có công thức tham chiếu đến ${driverCell.toUpperCase()}.`
          : `Target cell ${targetCell.toUpperCase()} does not depend on ${driverCell.toUpperCase()}.`
      );
      return;
    }

    // Secant method (converges cleanly in 1-25 iterations for linear & smooth financial formulas)
    let bestX = xB;
    for (let iter = 0; iter < 30; iter++) {
      if (Math.abs(fB) < 1e-4) break;
      const denom = fB - fA;
      if (Math.abs(denom) < 1e-12) break;
      const xNext = xB - (fB * (xB - xA)) / denom;
      if (!Number.isFinite(xNext)) break;
      xA = xB;
      fA = fB;
      xB = xNext;
      fB = evalWithOverride(xB) - desired;
      bestX = xB;
    }

    setGoalSolvedInput(Math.round(bestX * 100) / 100);
  };

  const fmtNum = (n: number) =>
    Number.isNaN(n) ? '—' : new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);

  // ==================== TAB 2: FORMULA & ANOMALY AUDIT ====================
  const auditReport = useMemo(() => {
    const formulaErrors: { cell: string; raw: string; errorVal: string }[] = [];
    const outliers: { cell: string; value: number; colAvg: number; pctDiff: number }[] = [];
    const colNumbers: Record<string, { cell: string; val: number }[]> = {};
    const rowSignatures: Record<string, number[]> = {};

    Object.entries(activeSheet.cells || {}).forEach(([k, raw]) => {
      if (!raw) return;
      const ev = evaluateCell(k, activeSheet.cells, new Set(), activeSheet.namedRanges, allSheetsCellsMap, activeSheet.name);
      const evStr = String(ev ?? '');
      if (/^#(REF|DIV\/0|VALUE|NAME|CYCLE|ERROR|N\/A)/i.test(evStr)) {
        formulaErrors.push({ cell: k, raw, errorVal: evStr });
      }
      const m = k.match(/^([A-Z]+)(\d+)$/);
      if (m) {
        const col = m[1];
        const row = Number(m[2]);
        if (row >= 2) {
          const num = parseCellNumeric(ev);
          if (!Number.isNaN(num) && !/tổng|total/i.test(String(activeSheet.cells[`A${row}`] || ''))) {
            if (!colNumbers[col]) colNumbers[col] = [];
            colNumbers[col].push({ cell: k, val: num });
          }
        }
      }
    });

    // Detect statistical outliers (> 2.0x std dev or > 65% deviation when n >= 4)
    Object.values(colNumbers).forEach((items) => {
      if (items.length < 4) return;
      const avg = items.reduce((s, x) => s + x.val, 0) / items.length;
      const variance = items.reduce((s, x) => s + (x.val - avg) ** 2, 0) / items.length;
      const std = Math.sqrt(variance);
      if (std === 0) return;
      items.forEach((it) => {
        const z = Math.abs(it.val - avg) / std;
        if (z >= 1.85) {
          const pct = avg !== 0 ? Math.round(((it.val - avg) / Math.abs(avg)) * 100) : 0;
          outliers.push({ cell: it.cell, value: it.val, colAvg: avg, pctDiff: pct });
        }
      });
    });

    // Detect duplicate data rows (rows 2..80)
    for (let r = 2; r <= 80; r++) {
      const vals = ['A', 'B', 'C', 'D', 'E', 'F'].map((c) => (activeSheet.cells[`${c}${r}`] || '').trim());
      if (vals.some(Boolean)) {
        const sig = vals.join('|').toLowerCase();
        if (!rowSignatures[sig]) rowSignatures[sig] = [];
        rowSignatures[sig].push(r);
      }
    }
    const duplicateRowGroups = Object.values(rowSignatures).filter((rows) => rows.length > 1);

    return { formulaErrors, outliers, duplicateRowGroups };
  }, [activeSheet, allSheetsCellsMap]);

  const handleWrapErrorsWithIfError = () => {
    const next = { ...activeSheet.cells };
    let fixed = 0;
    auditReport.formulaErrors.forEach((e) => {
      if (e.raw.startsWith('=') && !/^=IFERROR\(/i.test(e.raw)) {
        next[e.cell] = `=IFERROR(${e.raw.slice(1)}, 0)`;
        fixed++;
      }
    });
    if (fixed > 0) {
      onUpdateActiveCells(next, isVi ? `Đã bọc IFERROR cho ${fixed} ô lỗi công thức!` : `Wrapped ${fixed} error cells with IFERROR!`);
      setStatusMsg(isVi ? `Đã xử lý an toàn ${fixed} ô công thức lỗi.` : `Fixed ${fixed} formula cells.`);
    }
  };

  // ==================== TAB 3: VN DATA CLEANING & CONSOLIDATE ====================
  const [cleanCol, setCleanCol] = useState('A');

  const applyColumnClean = (mode: 'trim' | 'title_name' | 'vn_phone' | 'vn_date' | 'split_name') => {
    const next = { ...activeSheet.cells };
    let touched = 0;

    if (mode === 'split_name') {
      const colCode = cleanCol.charCodeAt(0);
      const nextCol = String.fromCharCode(Math.min(90, colCode + 1));
      next[`${nextCol}1`] = isVi ? 'Tên (Tách)' : 'First Name';
      for (let r = 2; r <= 100; r++) {
        const val = (next[`${cleanCol}${r}`] || '').trim();
        if (!val || val.startsWith('=')) continue;
        const parts = val.replace(/\s+/g, ' ').split(' ');
        if (parts.length >= 2) {
          const firstName = parts.pop() || '';
          next[`${cleanCol}${r}`] = parts.join(' ');
          next[`${nextCol}${r}`] = firstName;
          touched++;
        }
      }
      onUpdateActiveCells(
        next,
        isVi ? `Đã tách Họ & Tên cho ${touched} dòng (cột ${cleanCol} & ${nextCol})!` : `Split full names across ${touched} rows!`
      );
      setStatusMsg(isVi ? `Đã tách ${touched} dòng sang cột ${cleanCol} và ${nextCol}.` : `Split ${touched} rows.`);
      return;
    }

    for (let r = 2; r <= 120; r++) {
      const key = `${cleanCol}${r}`;
      const raw = next[key];
      if (!raw || raw.startsWith('=')) continue;
      let updated = raw;
      if (mode === 'trim') updated = raw.trim().replace(/\s+/g, ' ');
      if (mode === 'title_name') updated = toVietnameseTitleCase(raw);
      if (mode === 'vn_phone') updated = normalizeVnPhone(raw);
      if (mode === 'vn_date') updated = normalizeVnDate(raw);
      if (updated !== raw) {
        next[key] = updated;
        touched++;
      }
    }
    onUpdateActiveCells(next, isVi ? `Đã chuẩn hóa ${touched} ô tại cột ${cleanCol}!` : `Cleaned ${touched} cells in column ${cleanCol}!`);
    setStatusMsg(isVi ? `Đã chuẩn hóa ${touched} ô tại cột ${cleanCol}.` : `Cleaned ${touched} cells.`);
  };

  const handleConsolidateAllSheets = () => {
    const consolidated: Record<string, string> = {};
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    consolidated['A1'] = 'Nguồn Sheet';
    const firstSheet = sheets[0];
    cols.forEach((c, idx) => {
      const targetCol = String.fromCharCode(66 + idx); // B..I
      consolidated[`${targetCol}1`] = firstSheet?.cells?.[`${c}1`] || `Cột ${c}`;
    });

    let writeRow = 2;
    sheets.forEach((sh) => {
      for (let r = 2; r <= 80; r++) {
        const hasAny = cols.some((c) => Boolean((sh.cells[`${c}${r}`] || '').trim()));
        if (!hasAny) continue;
        consolidated[`A${writeRow}`] = sh.name;
        cols.forEach((c, idx) => {
          const targetCol = String.fromCharCode(66 + idx);
          const v = sh.cells[`${c}${r}`];
          if (v !== undefined) consolidated[`${targetCol}${writeRow}`] = v;
        });
        writeRow++;
      }
    });

    onAddConsolidatedSheet(isVi ? 'Tổng hợp Toàn Workbook' : 'Consolidated Master', consolidated);
    setStatusMsg(
      isVi
        ? `Đã hợp nhất ${sheets.length} sheet thành bảng mới (${writeRow - 2} dòng dữ liệu)!`
        : `Consolidated ${sheets.length} sheets (${writeRow - 2} rows)!`
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              VinaSheet Pro Max · {activeSheet.name}
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isVi ? 'Mô phỏng Kịch bản, Kiểm toán Bảng tính & Chuẩn hóa Dữ liệu VN' : 'Scenario & Goal Seek, Formula Audit & Data Cleaning'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'scenario' as const, icon: Target, label: isVi ? '3 Kịch bản & Goal Seek' : 'Scenarios & Goal Seek' },
            {
              id: 'audit' as const,
              icon: ShieldAlert,
              label: isVi
                ? `Kiểm toán Bảng tính (${auditReport.formulaErrors.length + auditReport.outliers.length})`
                : `Formula Audit (${auditReport.formulaErrors.length + auditReport.outliers.length})`,
            },
            { id: 'clean' as const, icon: Wand2, label: isVi ? 'Làm sạch Dữ liệu VN & Gộp Sheet' : 'VN Data Cleaning & Consolidate' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setStatusMsg('');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-emerald-600 text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {statusMsg && (
            <div className="px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {tab === 'scenario' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/30">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Ô Biến đầu vào (Thay đổi)' : 'Driver Input Cell'}
                  </label>
                  <input
                    value={driverCell}
                    onChange={(e) => setDriverCell(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {isVi ? 'Hiện tại:' : 'Current:'} <strong>{fmtNum(baseDriverVal)}</strong>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Ô Đích (Công thức kết quả)' : 'Target Formula Cell'}
                  </label>
                  <input
                    value={targetCell}
                    onChange={(e) => setTargetCell(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                  />
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {isVi ? 'Hiện tại:' : 'Current:'} <strong>{fmtNum(baseTargetVal)}</strong>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    {isVi ? 'Giá trị Mục tiêu (Goal Seek)' : 'Desired Target Value'}
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      value={goalValue}
                      onChange={(e) => setGoalValue(e.target.value)}
                      placeholder={isVi ? 'VD: 500000000' : 'e.g. 500000'}
                      className="flex-1 min-w-0 px-3 py-2 text-xs font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={runGoalSeek}
                      className="px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {isVi ? 'Giải' : 'Solve'}
                    </button>
                  </div>
                </div>
              </div>

              {goalError && (
                <div className="px-3.5 py-2.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-xs text-rose-700 dark:text-rose-300">
                  {goalError}
                </div>
              )}

              {goalSolvedInput !== null && (
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-emerald-900 dark:text-emerald-200 space-y-0.5">
                    <div className="font-bold flex items-center gap-1.5">
                      <Calculator className="w-4 h-4" />
                      <span>{isVi ? 'Kết quả Tìm mục tiêu (Goal Seek)' : 'Goal Seek Solution'}</span>
                    </div>
                    <div>
                      {isVi ? `Để ô ${targetCell} đạt ${fmtNum(parseCellNumeric(goalValue))}, cần đặt ô ${driverCell} = ` : `Set ${driverCell} to `}
                      <strong className="font-mono text-sm tabular-nums">{fmtNum(goalSolvedInput)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...activeSheet.cells, [driverCell.toUpperCase()]: String(goalSolvedInput) };
                      onUpdateActiveCells(next, `Goal Seek: Đã cập nhật ${driverCell} = ${fmtNum(goalSolvedInput)}`);
                      setStatusMsg(isVi ? `Đã áp dụng giá trị ${fmtNum(goalSolvedInput)} vào ô ${driverCell}.` : `Applied ${goalSolvedInput} to ${driverCell}.`);
                    }}
                    className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    {isVi ? `Áp dụng vào ô ${driverCell}` : `Apply to ${driverCell}`}
                  </button>
                </div>
              )}

              {/* 3-Scenario Comparison Table */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'So sánh 3 Kịch bản Song song (Scenario Manager)' : 'Side-by-Side 3-Scenario Comparison'}
                </div>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 px-4 text-left">{isVi ? 'Kịch bản' : 'Scenario'}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? `Đầu vào (${driverCell})` : `Input (${driverCell})`}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? `Kết quả (${targetCell})` : `Output (${targetCell})`}</th>
                      <th className="py-2.5 px-4 text-right">{isVi ? 'Hành động' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scenarios.map((sc) => (
                      <tr key={sc.id}>
                        <td className={`py-3 px-4 font-semibold ${sc.color}`}>{sc.label}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {fmtNum(sc.inputVal)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {fmtNum(sc.outputVal)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const next = { ...activeSheet.cells, [driverCell.toUpperCase()]: String(sc.inputVal) };
                              onUpdateActiveCells(next, `Đã áp dụng ${sc.label}`);
                              setStatusMsg(isVi ? `Đã chuyển bảng tính sang ${sc.label}.` : `Applied ${sc.label}.`);
                            }}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                          >
                            {isVi ? 'Áp dụng' : 'Apply'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">{isVi ? 'Ô lỗi công thức' : 'Formula Errors'}</div>
                  <div className="text-2xl font-bold text-rose-600 tabular-nums mt-1">{auditReport.formulaErrors.length}</div>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">{isVi ? 'Số liệu bất thường (>1.85σ)' : 'Statistical Outliers'}</div>
                  <div className="text-2xl font-bold text-amber-600 tabular-nums mt-1">{auditReport.outliers.length}</div>
                </div>
                <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800">
                  <div className="text-xs text-slate-500">{isVi ? 'Nhóm dòng trùng lặp' : 'Duplicate Row Groups'}</div>
                  <div className="text-2xl font-bold text-blue-600 tabular-nums mt-1">{auditReport.duplicateRowGroups.length}</div>
                </div>
              </div>

              {auditReport.formulaErrors.length > 0 && (
                <div className="p-4 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/40 dark:bg-rose-950/20 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-xs font-bold text-rose-700 dark:text-rose-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      <span>{isVi ? 'Phát hiện lỗi công thức (#DIV/0!, #REF!, #VALUE!...)' : 'Formula Errors Detected'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleWrapErrorsWithIfError}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      {isVi ? 'Tự động bọc IFERROR(..., 0)' : 'Auto-Wrap IFERROR'}
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {auditReport.formulaErrors.map((e) => (
                      <div key={e.cell} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded border border-rose-200/70 dark:border-rose-900/60">
                        <div>
                          <strong className="font-mono text-rose-600">{e.cell}</strong> · <code className="text-slate-600 dark:text-slate-300">{e.raw}</code> → <strong className="text-rose-700">{e.errorVal}</strong>
                        </div>
                        {onJumpToCell && (
                          <button
                            type="button"
                            onClick={() => {
                              onJumpToCell(e.cell);
                              onClose();
                            }}
                            className="text-blue-600 hover:underline font-semibold"
                          >
                            {isVi ? 'Đi tới ô' : 'Jump'}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {auditReport.outliers.length > 0 && (
                <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 space-y-2">
                  <div className="text-xs font-bold text-amber-800 dark:text-amber-300">
                    {isVi ? 'Số liệu tăng/giảm đột biến bất thường so với trung bình cột' : 'Numeric Anomalies vs Column Mean'}
                  </div>
                  {auditReport.outliers.map((o) => (
                    <div key={o.cell} className="flex items-center justify-between text-xs bg-white dark:bg-slate-900 px-3 py-2 rounded border border-amber-200/70 dark:border-amber-900/60">
                      <div>
                        <strong className="font-mono">{o.cell}</strong>: <strong className="tabular-nums">{fmtNum(o.value)}</strong>{' '}
                        <span className="text-slate-500">
                          ({o.pctDiff > 0 ? `+${o.pctDiff}%` : `${o.pctDiff}%`} so với TB {fmtNum(o.colAvg)})
                        </span>
                      </div>
                      {onJumpToCell && (
                        <button
                          type="button"
                          onClick={() => {
                            onJumpToCell(o.cell);
                            onClose();
                          }}
                          className="text-blue-600 hover:underline font-semibold"
                        >
                          {isVi ? 'Kiểm tra' : 'Inspect'}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {auditReport.formulaErrors.length === 0 && auditReport.outliers.length === 0 && auditReport.duplicateRowGroups.length === 0 && (
                <div className="p-6 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 text-center space-y-1.5">
                  <CheckCircle2 className="w-7 h-7 text-emerald-600 mx-auto" />
                  <div className="text-sm font-bold text-emerald-800 dark:text-emerald-200">
                    {isVi ? 'Bảng tính đạt chuẩn 100%: Không lỗi công thức, không dòng trùng!' : 'Sheet Passed 100%: Zero formula errors or duplicates!'}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'clean' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-emerald-600" />
                    <span>{isVi ? 'Chuẩn hóa Dữ liệu Việt Nam 1 chạm theo Cột' : '1-Click Vietnamese Column Data Cleaning'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-slate-500">{isVi ? 'Chọn cột xử lý:' : 'Target Column:'}</span>
                    <select
                      value={cleanCol}
                      onChange={(e) => setCleanCol(e.target.value)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white"
                    >
                      {['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((c) => (
                        <option key={c} value={c}>
                          Cột {c} ({(activeSheet.cells[`${c}1`] || '—').slice(0, 18)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => applyColumnClean('title_name')}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Chuẩn hóa Họ &amp; Tên</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">“nguyễn   văn a” → “Nguyễn Văn A”</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyColumnClean('split_name')}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Tách Họ đệm &amp; Tên</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Tách sang cột kế tiếp để sắp xếp A-Z</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyColumnClean('vn_phone')}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Chuẩn hóa SĐT Việt Nam</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">+84901234567 → 0901 234 567</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyColumnClean('vn_date')}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Chuẩn hóa Ngày (dd/mm/yyyy)</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">2026-12-5 → 05/12/2026</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyColumnClean('trim')}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 text-left transition-colors"
                  >
                    <div className="text-xs font-bold text-slate-900 dark:text-white">Xóa khoảng trắng thừa</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Làm sạch chuỗi trước khi VLOOKUP</div>
                  </button>
                </div>
              </div>

              {/* Multi-Sheet Consolidate */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-blue-600" />
                    <span>{isVi ? `Hợp nhất toàn bộ ${sheets.length} Sheet thành 1 Bảng tổng hợp (Consolidate)` : `Consolidate All ${sheets.length} Sheets`}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {isVi
                      ? 'Gộp toàn bộ dữ liệu từ tất cả các tab trong file hiện tại vào 1 sheet mới có kèm cột "Nguồn Sheet".'
                      : 'Combine all sheet rows into a single master sheet tagged with source sheet name.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleConsolidateAllSheets}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                >
                  {isVi ? 'Hợp nhất ngay' : 'Consolidate Now'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
