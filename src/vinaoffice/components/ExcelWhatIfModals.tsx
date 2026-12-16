import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitCompare,
  ListChecks,
  Play,
  Plus,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelSheet } from '../types';
import { evaluateCell } from '../utils/formulaEngine';

function normalizeCellRef(ref: string): string {
  return ref.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function solveGoalSeek(
  cells: Record<string, string>,
  namedRanges: Record<string, string> | undefined,
  targetCell: string,
  targetValue: number,
  changingCell: string
): { solved: boolean; value: number; achieved: number; error: number; iterations: number } {
  const evalAt = (x: number): number => {
    const testCells = { ...cells, [changingCell]: String(x) };
    const out = evaluateCell(targetCell, testCells, new Set(), namedRanges);
    const num = Number(out);
    return Number.isFinite(num) ? num : NaN;
  };

  const currentInput = Number(cells[changingCell]);
  let x0 = Number.isFinite(currentInput) ? currentInput : 0;
  let f0 = evalAt(x0) - targetValue;
  if (!Number.isFinite(f0)) {
    return { solved: false, value: x0, achieved: NaN, error: Infinity, iterations: 0 };
  }
  if (Math.abs(f0) < 1e-4) {
    return { solved: true, value: x0, achieved: targetValue + f0, error: Math.abs(f0), iterations: 0 };
  }

  let x1 = x0 === 0 ? 10 : x0 * 1.1;
  let f1 = evalAt(x1) - targetValue;
  if (!Number.isFinite(f1)) {
    x1 = x0 + 1;
    f1 = evalAt(x1) - targetValue;
  }

  let bestX = Math.abs(f1) < Math.abs(f0) ? x1 : x0;
  let bestErr = Math.min(Math.abs(f0), Math.abs(f1));

  for (let i = 1; i <= 80; i++) {
    if (Math.abs(f1 - f0) < 1e-12) {
      x1 = x1 + (x1 === 0 ? 1 : Math.abs(x1) * 0.05);
      f1 = evalAt(x1) - targetValue;
      continue;
    }
    const x2 = x1 - (f1 * (x1 - x0)) / (f1 - f0);
    if (!Number.isFinite(x2) || Math.abs(x2) > 1e15) break;
    const f2 = evalAt(x2) - targetValue;
    if (!Number.isFinite(f2)) break;

    if (Math.abs(f2) < bestErr) {
      bestErr = Math.abs(f2);
      bestX = x2;
    }
    if (Math.abs(f2) <= Math.max(1e-3, Math.abs(targetValue) * 1e-6)) {
      return {
        solved: true,
        value: Math.round(x2 * 10000) / 10000,
        achieved: targetValue + f2,
        error: Math.abs(f2),
        iterations: i,
      };
    }
    x0 = x1;
    f0 = f1;
    x1 = x2;
    f1 = f2;
  }

  const finalVal = evalAt(bestX);
  return {
    solved: bestErr <= Math.max(1, Math.abs(targetValue) * 0.005),
    value: Math.round(bestX * 10000) / 10000,
    achieved: finalVal,
    error: bestErr,
    iterations: 80,
  };
}

export const ExcelWhatIfProModal: React.FC<{
  lang: AppLanguage;
  sheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  anchorCell: string;
  initialTab?: 'goalseek' | 'scenarios' | 'audit' | 'validation';
  onApplyCellValue: (cell: string, value: string, message: string) => void;
  onUpdateSheet: (updater: (s: ExcelSheet) => ExcelSheet, message: string) => void;
  onCreateScenarioSheet: (title: string, cells: Record<string, string>, styles: ExcelSheet['styles']) => void;
  onJumpToCell: (cell: string) => void;
  onClose: () => void;
}> = ({
  lang,
  sheet,
  evaluatedMap,
  anchorCell,
  initialTab = 'goalseek',
  onApplyCellValue,
  onUpdateSheet,
  onCreateScenarioSheet,
  onJumpToCell,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'goalseek' | 'scenarios' | 'audit' | 'validation'>(initialTab);

  // Detect first formula cell for sensible Goal Seek default
  const firstFormulaCell = useMemo(() => {
    if ((sheet.cells[anchorCell] || '').startsWith('=')) return anchorCell;
    const found = Object.entries(sheet.cells).find(([, v]) => String(v).startsWith('='));
    return found ? found[0] : anchorCell;
  }, [sheet.cells, anchorCell]);

  const firstNumericCell = useMemo(() => {
    const found = Object.entries(sheet.cells).find(
      ([k, v]) => k !== firstFormulaCell && !String(v).startsWith('=') && String(v).trim() !== '' && Number.isFinite(Number(v))
    );
    return found ? found[0] : 'B2';
  }, [sheet.cells, firstFormulaCell]);

  // 1. Goal Seek state
  const [gsTargetCell, setGsTargetCell] = useState(firstFormulaCell);
  const [gsTargetVal, setGsTargetVal] = useState(() => {
    const cur = Number(evaluatedMap[firstFormulaCell]);
    return Number.isFinite(cur) && cur !== 0 ? String(Math.round(cur * 1.2)) : '100000000';
  });
  const [gsChangingCell, setGsChangingCell] = useState(firstNumericCell);
  const [gsResult, setGsResult] = useState<ReturnType<typeof solveGoalSeek> | null>(null);

  // 2. What-If Scenario Manager state
  const [scenInputCell, setScenInputCell] = useState(firstNumericCell);
  const [scenOutputCell, setScenOutputCell] = useState(firstFormulaCell);
  const baseInputNum = Number(sheet.cells[scenInputCell]) || 100;
  const [scenLow, setScenLow] = useState(String(Math.round(baseInputNum * 0.8)));
  const [scenBase, setScenBase] = useState(String(baseInputNum));
  const [scenHigh, setScenHigh] = useState(String(Math.round(baseInputNum * 1.25)));

  const scenarioComparison = useMemo(() => {
    const inRef = normalizeCellRef(scenInputCell);
    const outRef = normalizeCellRef(scenOutputCell);
    if (!inRef || !outRef) return [];
    const cases = [
      { id: 'low', name: isVi ? 'Thận trọng (-20%)' : 'Conservative', input: scenLow },
      { id: 'base', name: isVi ? 'Cơ sở (Hiện tại)' : 'Base Case', input: scenBase },
      { id: 'high', name: isVi ? 'Lạc quan (+25%)' : 'Optimistic', input: scenHigh },
    ];
    return cases.map((c) => {
      const testCells = { ...sheet.cells, [inRef]: c.input };
      const out = evaluateCell(outRef, testCells, new Set(), sheet.namedRanges);
      return { ...c, output: out };
    });
  }, [sheet.cells, sheet.namedRanges, scenInputCell, scenOutputCell, scenLow, scenBase, scenHigh, isVi]);

  // 3. Formula Error & Validation Auditor
  const auditIssues = useMemo(() => {
    const issues: { cell: string; raw: string; value: string; reason: string; kind: 'error' | 'validation' }[] = [];
    for (const [cell, raw] of Object.entries(sheet.cells)) {
      const ev = String(evaluatedMap[cell] ?? '');
      if (/^#(DIV\/0!|VALUE!|REF!|NAME\?|N\/A|ERROR!|CIRC!)/i.test(ev)) {
        const reasonMap: Record<string, string> = {
          '#DIV/0!': isVi ? 'Lỗi chia cho 0 — kiểm tra ô mẫu số hoặc bọc bằng =IFERROR(..., 0)' : 'Division by zero — wrap with IFERROR',
          '#REF!': isVi ? 'Tham chiếu ô không tồn tại hoặc bị xóa' : 'Invalid cell reference',
          '#VALUE!': isVi ? 'Sai kiểu dữ liệu (cộng/nhân chữ với số)' : 'Incompatible value type in formula',
          '#NAME?': isVi ? 'Tên hàm hoặc vùng đặt tên không hợp lệ' : 'Unknown function or named range',
          '#N/A': isVi ? 'Không tìm thấy giá trị khớp trong hàm tra cứu (VLOOKUP/XLOOKUP)' : 'Lookup value not found',
          '#CIRC!': isVi ? 'Tham chiếu vòng lặp (ô tự tham chiếu chính nó)' : 'Circular reference detected',
        };
        const code = ev.toUpperCase();
        issues.push({
          cell,
          raw: String(raw),
          value: ev,
          reason: reasonMap[code] || (isVi ? 'Lỗi cú pháp công thức' : 'Formula evaluation error'),
          kind: 'error',
        });
      }
      const numRule = sheet.numberValidations?.[cell];
      if (numRule && String(raw).trim() !== '') {
        const num = Number(evaluatedMap[cell]);
        if (!Number.isFinite(num) || (numRule.min !== undefined && num < numRule.min) || (numRule.max !== undefined && num > numRule.max)) {
          issues.push({
            cell,
            raw: String(raw),
            value: ev,
            reason: isVi
              ? `Vi phạm giới hạn số (${numRule.min ?? '-∞'} đến ${numRule.max ?? '+∞'})`
              : `Outside numeric range (${numRule.min ?? '-∞'} to ${numRule.max ?? '+∞'})`,
            kind: 'validation',
          });
        }
      }
    }
    return issues;
  }, [sheet.cells, sheet.numberValidations, evaluatedMap, isVi]);

  // 4. Advanced Validation (Dependent Dropdown & Min/Max Numeric) state
  const [valTargetCell, setValTargetCell] = useState(anchorCell);
  const [depSourceCell, setDepSourceCell] = useState('A2');
  const [depRows, setDepRows] = useState<{ parent: string; options: string }[]>([
    { parent: 'Kinh doanh', options: 'Nguyễn Minh, Trần Lan, Phạm Hùng' },
    { parent: 'Kế toán', options: 'Lê Thu Hà, Võ Quốc Bảo' },
    { parent: 'Kỹ thuật', options: 'Đỗ Anh Tuấn, Hoàng Nam' },
  ]);
  const [numMin, setNumMin] = useState('0');
  const [numMax, setNumMax] = useState('1000000000');

  const handleRunGoalSeek = () => {
    const tRef = normalizeCellRef(gsTargetCell);
    const cRef = normalizeCellRef(gsChangingCell);
    const targetNum = Number(gsTargetVal);
    if (!tRef || !cRef || !Number.isFinite(targetNum)) return;
    setGsResult(solveGoalSeek(sheet.cells, sheet.namedRanges, tRef, targetNum, cRef));
  };

  const handleSaveDependentDropdown = () => {
    const target = normalizeCellRef(valTargetCell);
    const source = normalizeCellRef(depSourceCell);
    if (!target || !source) return;
    const mapping: Record<string, string[]> = {};
    const parentChoices: string[] = [];
    for (const r of depRows) {
      const p = r.parent.trim();
      const opts = r.options
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (p && opts.length > 0) {
        mapping[p] = opts;
        parentChoices.push(p);
      }
    }
    if (Object.keys(mapping).length === 0) return;
    onUpdateSheet(
      (s) => ({
        ...s,
        validations: {
          ...(s.validations || {}),
          [source]: s.validations?.[source]?.length ? s.validations[source] : parentChoices,
        },
        dependentValidations: {
          ...(s.dependentValidations || {}),
          [target]: { sourceCell: source, mapping },
        },
      }),
      isVi
        ? `Đã gắn Dropdown phụ thuộc cho ô ${target} (lọc theo ô ${source})!`
        : `Attached dependent dropdown on ${target} (from ${source})!`
    );
  };

  const handleSaveNumericValidation = () => {
    const target = normalizeCellRef(valTargetCell);
    if (!target) return;
    const min = numMin.trim() !== '' && Number.isFinite(Number(numMin)) ? Number(numMin) : undefined;
    const max = numMax.trim() !== '' && Number.isFinite(Number(numMax)) ? Number(numMax) : undefined;
    onUpdateSheet(
      (s) => ({
        ...s,
        numberValidations: {
          ...(s.numberValidations || {}),
          [target]: { min, max },
        },
      }),
      isVi
        ? `Đã đặt ràng buộc giá trị số cho ô ${target} (${min ?? '-∞'} → ${max ?? '+∞'})!`
        : `Saved numeric validation on ${target}!`
    );
  };

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Target className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Excel Pro: Goal Seek · Kịch bản What-If · Quét lỗi · Dropdown phụ thuộc' : 'Excel Pro: Goal Seek · Scenarios · Formula Audit · Dependent Validation'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Phân tích ngược mục tiêu tài chính, so sánh 3 kịch bản & kiểm soát chất lượng bảng tính' : 'Solve reverse targets, compare 3 scenarios & audit formula errors'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 pt-2.5 flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          {(
            [
              { id: 'goalseek', label: isVi ? '1. Tìm mục tiêu (Goal Seek)' : '1. Goal Seek', icon: Target },
              { id: 'scenarios', label: isVi ? '2. 3 Kịch bản What-If' : '2. What-If Scenarios', icon: GitCompare },
              { id: 'audit', label: isVi ? `3. Quét lỗi (${auditIssues.length})` : `3. Error Audit (${auditIssues.length})`, icon: AlertTriangle },
              { id: 'validation', label: isVi ? '4. Dropdown phụ thuộc & Min/Max' : '4. Dependent Validation', icon: ListChecks },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap ${
                  tab === t.id
                    ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'goalseek' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isVi
                  ? 'Ví dụ: Muốn ô Lợi nhuận (công thức) đạt đúng 500.000.000 đ thì ô Doanh số đầu vào cần bằng bao nhiêu? VinaSheet tự động giải số tức thì.'
                  : 'Solve what input cell value achieves your exact target output in any formula cell.'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{isVi ? 'Ô công thức mục tiêu (Set cell)' : 'Target formula cell'}</span>
                  <input
                    type="text"
                    value={gsTargetCell}
                    onChange={(e) => setGsTargetCell(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                  />
                  <span className="text-[11px] text-slate-400 block truncate">
                    {isVi ? 'Hiện tại:' : 'Current:'} {String(evaluatedMap[normalizeCellRef(gsTargetCell)] ?? '—')}
                  </span>
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{isVi ? 'Giá trị mong muốn (To value)' : 'Desired value'}</span>
                  <input
                    type="number"
                    value={gsTargetVal}
                    onChange={(e) => setGsTargetVal(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold tabular-nums"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{isVi ? 'Bằng cách đổi ô (By changing cell)' : 'By changing input cell'}</span>
                  <input
                    type="text"
                    value={gsChangingCell}
                    onChange={(e) => setGsChangingCell(e.target.value.toUpperCase())}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold"
                  />
                  <span className="text-[11px] text-slate-400 block truncate">
                    {isVi ? 'Hiện tại:' : 'Current:'} {sheet.cells[normalizeCellRef(gsChangingCell)] || '—'}
                  </span>
                </label>
              </div>

              <button
                type="button"
                onClick={handleRunGoalSeek}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{isVi ? 'Chạy tìm mục tiêu ngay' : 'Run Goal Seek'}</span>
              </button>

              {gsResult && (
                <div
                  className={`p-4 rounded-xl border text-xs space-y-2 ${
                    gsResult.solved
                      ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30'
                      : 'border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-sm text-slate-900 dark:text-white">
                      {gsResult.solved
                        ? isVi
                          ? `Đã tìm thấy nghiệm sau ${gsResult.iterations} bước!`
                          : `Solution found in ${gsResult.iterations} iterations!`
                        : isVi
                        ? 'Không hội tụ chính xác (hãy kiểm tra ô mục tiêu có phụ thuộc ô thay đổi không)'
                        : 'Could not converge accurately (ensure target formula depends on changing cell)'}
                    </strong>
                    {gsResult.solved && (
                      <button
                        type="button"
                        onClick={() => {
                          const cRef = normalizeCellRef(gsChangingCell);
                          onApplyCellValue(
                            cRef,
                            String(gsResult.value),
                            isVi ? `Goal Seek: Đã cập nhật ô ${cRef} = ${gsResult.value.toLocaleString('vi-VN')}` : `Applied Goal Seek to ${cRef}`
                          );
                          onClose();
                        }}
                        className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                      >
                        {isVi ? `Áp dụng vào ô ${normalizeCellRef(gsChangingCell)}` : 'Apply to Sheet'}
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    <span>
                      Ô <strong>{normalizeCellRef(gsChangingCell)}</strong> = <strong className="text-emerald-700 dark:text-emerald-400">{gsResult.value.toLocaleString('vi-VN')}</strong>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      Ô <strong>{normalizeCellRef(gsTargetCell)}</strong> = <strong>{Number.isFinite(gsResult.achieved) ? gsResult.achieved.toLocaleString('vi-VN') : 'NaN'}</strong>
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'scenarios' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Ô biến đầu vào' : 'Input Cell'}</span>
                  <input type="text" value={scenInputCell} onChange={(e) => setScenInputCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Ô KPI kết quả' : 'Output KPI Cell'}</span>
                  <input type="text" value={scenOutputCell} onChange={(e) => setScenOutputCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-rose-600">{isVi ? 'Thận trọng' : 'Low'}</span>
                  <input type="number" value={scenLow} onChange={(e) => setScenLow(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-blue-600">{isVi ? 'Cơ sở' : 'Base'}</span>
                  <input type="number" value={scenBase} onChange={(e) => setScenBase(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums" />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-emerald-600">{isVi ? 'Lạc quan' : 'High'}</span>
                  <input type="number" value={scenHigh} onChange={(e) => setScenHigh(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums" />
                </label>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2 text-left">{isVi ? 'Kịch bản' : 'Scenario'}</th>
                      <th className="px-3 py-2 text-right">{isVi ? `Đầu vào (${normalizeCellRef(scenInputCell)})` : `Input (${scenInputCell})`}</th>
                      <th className="px-3 py-2 text-right">{isVi ? `Kết quả (${normalizeCellRef(scenOutputCell)})` : `Output (${scenOutputCell})`}</th>
                      <th className="px-3 py-2 text-right">{isVi ? 'Thao tác' : 'Action'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {scenarioComparison.map((s) => (
                      <tr key={s.id}>
                        <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">{s.name}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums">{Number(s.input).toLocaleString('vi-VN')}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                          {Number.isFinite(Number(s.output)) ? Number(s.output).toLocaleString('vi-VN') : String(s.output)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              const ref = normalizeCellRef(scenInputCell);
                              onApplyCellValue(ref, s.input, isVi ? `Đã áp dụng kịch bản "${s.name}" vào ô ${ref}!` : `Applied scenario ${s.name}`);
                            }}
                            className="text-blue-600 hover:underline font-semibold"
                          >
                            {isVi ? 'Áp dụng' : 'Apply'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() => {
                  const cells: Record<string, string> = {
                    A1: 'Kịch bản What-If',
                    B1: `Đầu vào (${normalizeCellRef(scenInputCell)})`,
                    C1: `Kết quả KPI (${normalizeCellRef(scenOutputCell)})`,
                  };
                  const styles: ExcelSheet['styles'] = {
                    A1: { bold: true, bg: '#e2e8f0' },
                    B1: { bold: true, bg: '#e2e8f0', align: 'right' },
                    C1: { bold: true, bg: '#e2e8f0', align: 'right' },
                  };
                  scenarioComparison.forEach((s, i) => {
                    const row = i + 2;
                    cells[`A${row}`] = s.name;
                    cells[`B${row}`] = s.input;
                    cells[`C${row}`] = String(s.output);
                    styles[`B${row}`] = { align: 'right', format: 'number' };
                    styles[`C${row}`] = { align: 'right', bold: true, format: 'number' };
                  });
                  onCreateScenarioSheet('So sánh 3 Kịch bản', cells, styles);
                  onClose();
                }}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                {isVi ? 'Xuất thành Sheet "So sánh 3 Kịch bản"' : 'Create Scenario Summary Sheet'}
              </button>
            </div>
          )}

          {tab === 'audit' && (
            <div className="space-y-3">
              {auditIssues.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Tuyệt vời! Không phát hiện lỗi công thức hay vi phạm dữ liệu nào.' : 'All clear! No formula errors or validation warnings.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {auditIssues.map((iss) => (
                    <div
                      key={`${iss.cell}_${iss.kind}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50/50 dark:bg-rose-950/20 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-rose-700 dark:text-rose-400">Ô {iss.cell}</span>
                          <span className="font-mono text-slate-500 truncate">{iss.raw}</span>
                          <span className="font-mono font-bold text-rose-600">→ {iss.value}</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-300 mt-0.5">{iss.reason}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToCell(iss.cell);
                          onClose();
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 font-semibold whitespace-nowrap hover:bg-rose-50"
                      >
                        {isVi ? 'Nhảy tới ô' : 'Go to cell'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'validation' && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'A. Dropdown phụ thuộc (Cascading Validation)' : 'A. Dependent Dropdown'}
                </h4>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">{isVi ? 'Ô đích chứa Dropdown con' : 'Target Child Cell'}</span>
                    <input type="text" value={valTargetCell} onChange={(e) => setValTargetCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">{isVi ? 'Ô cha quyết định danh sách' : 'Parent Source Cell'}</span>
                    <input type="text" value={depSourceCell} onChange={(e) => setDepSourceCell(e.target.value.toUpperCase())} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono font-bold" />
                  </label>
                </div>

                <div className="space-y-2">
                  {depRows.map((row, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center text-xs">
                      <input
                        type="text"
                        value={row.parent}
                        onChange={(e) => setDepRows((prev) => prev.map((r, i) => (i === idx ? { ...r, parent: e.target.value } : r)))}
                        placeholder="Giá trị ô cha (VD: Kinh doanh)"
                        className="col-span-4 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <input
                        type="text"
                        value={row.options}
                        onChange={(e) => setDepRows((prev) => prev.map((r, i) => (i === idx ? { ...r, options: e.target.value } : r)))}
                        placeholder="Các lựa chọn con, ngăn cách dấu phẩy"
                        className="col-span-7 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      />
                      <button
                        type="button"
                        onClick={() => setDepRows((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 p-1.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => setDepRows((prev) => [...prev, { parent: '', options: '' }])}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Thêm nhóm cha' : 'Add parent group'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveDependentDropdown}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                    >
                      {isVi ? 'Lưu Dropdown phụ thuộc' : 'Save Dependent Dropdown'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? `B. Giới hạn Số Min/Max cho ô ${normalizeCellRef(valTargetCell)}` : `B. Numeric Range Validation on ${valTargetCell}`}
                </h4>
                <div className="grid grid-cols-3 gap-2.5 items-end text-xs">
                  <label className="space-y-1">
                    <span className="text-slate-500">{isVi ? 'Giá trị tối thiểu (Min)' : 'Min value'}</span>
                    <input type="number" value={numMin} onChange={(e) => setNumMin(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-500">{isVi ? 'Giá trị tối đa (Max)' : 'Max value'}</span>
                    <input type="number" value={numMax} onChange={(e) => setNumMax(e.target.value)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono" />
                  </label>
                  <button
                    type="button"
                    onClick={handleSaveNumericValidation}
                    className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    {isVi ? 'Áp dụng Min/Max' : 'Apply Min/Max'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
