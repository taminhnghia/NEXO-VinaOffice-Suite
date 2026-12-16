import React, { useMemo, useState } from 'react';
import {
  ClipboardPaste,
  Columns,
  FileDown,
  Layers,
  Printer,
  Table2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelSheet } from '../types';
import { colIndexToLetter, parseCellRef, shiftFormulaRefs } from '../utils/formulaEngine';

interface ExcelProToolkitModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  anchorCell: string;
  focusCell: string;
  rowCount: number;
  colsCount: number;
  onApplySheetUpdate: (updater: (s: ExcelSheet) => ExcelSheet, msg: string) => void;
  onExportFitPdf: (options: {
    orientation: 'landscape' | 'portrait';
    fitMode: 'fit_cols' | 'fit_sheet';
    showGridlines: boolean;
    paperSize: 'a4' | 'a3';
  }) => Promise<void>;
  onClose: () => void;
}

type ToolkitTab = 'paste_special' | 'text_to_cols' | 'table_style' | 'subtotal' | 'print_pdf';

const TABLE_STYLES: {
  id: string;
  name: string;
  headerBg: string;
  headerColor: string;
  zebraBg: string;
  totalBg: string;
}[] = [
  { id: 'navy', name: 'Xanh Doanh nghiệp', headerBg: '#1e3a8a', headerColor: '#ffffff', zebraBg: '#eff6ff', totalBg: '#dbeafe' },
  { id: 'emerald', name: 'Xanh Kế toán', headerBg: '#065f46', headerColor: '#ffffff', zebraBg: '#ecfdf5', totalBg: '#d1fae5' },
  { id: 'slate', name: 'Xám Tối giản', headerBg: '#334155', headerColor: '#ffffff', zebraBg: '#f8fafc', totalBg: '#e2e8f0' },
  { id: 'amber', name: 'Cam Năng động', headerBg: '#b45309', headerColor: '#ffffff', zebraBg: '#fffbeb', totalBg: '#fef3c7' },
  { id: 'violet', name: 'Tím Học thuật', headerBg: '#5b21b6', headerColor: '#ffffff', zebraBg: '#f5f3ff', totalBg: '#ede9fe' },
  { id: 'sky', name: 'Xanh Bầu trời', headerBg: '#0369a1', headerColor: '#ffffff', zebraBg: '#f0f9ff', totalBg: '#e0f2fe' },
];

export const ExcelProToolkitModal: React.FC<ExcelProToolkitModalProps> = ({
  lang,
  sheet,
  evaluatedMap,
  anchorCell,
  focusCell,
  rowCount,
  colsCount,
  onApplySheetUpdate,
  onExportFitPdf,
  onClose,
}) => {
  const [tab, setTab] = useState<ToolkitTab>('paste_special');

  const bounds = useMemo(() => {
    const s = parseCellRef(anchorCell) || { col: 0, row: 1 };
    const e = parseCellRef(focusCell) || s;
    return {
      minR: Math.min(s.row, e.row),
      maxR: Math.max(s.row, e.row),
      minC: Math.min(s.col, e.col),
      maxC: Math.max(s.col, e.col),
    };
  }, [anchorCell, focusCell]);

  // Tab 1: Paste Special & Batch Math
  const [pasteInput, setPasteInput] = useState('');
  const [pasteMode, setPasteMode] = useState<'values' | 'transpose_selection' | 'paste_transpose' | 'math_op'>('transpose_selection');
  const [mathOp, setMathOp] = useState<'add' | 'sub' | 'mul' | 'div'>('mul');
  const [mathFactor, setMathFactor] = useState<string>('1.1');

  // Tab 2: Text to Columns
  const [delimiter, setDelimiter] = useState<string>(',');
  const [customDelim, setCustomDelim] = useState<string>('');
  const activeDelim = delimiter === 'custom' ? customDelim || ',' : delimiter === 'tab' ? '\t' : delimiter;

  // Tab 3: Table Styles
  const [selectedTableStyle, setSelectedTableStyle] = useState<string>('emerald');
  const [includeTotalRow, setIncludeTotalRow] = useState<boolean>(true);

  // Tab 4: Auto-Subtotal
  const [groupCol, setGroupCol] = useState<string>('A');
  const [valueCol, setValueCol] = useState<string>('C');
  const [subtotalFn, setSubtotalFn] = useState<'SUM' | 'AVERAGE' | 'COUNT'>('SUM');

  // Tab 5: Fit-to-Page PDF Print
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [fitMode, setFitMode] = useState<'fit_cols' | 'fit_sheet'>('fit_cols');
  const [paperSize, setPaperSize] = useState<'a4' | 'a3'>('a4');
  const [showGridlines, setShowGridlines] = useState<boolean>(true);
  const [exportingPdf, setExportingPdf] = useState<boolean>(false);

  const previewSplitRows = useMemo(() => {
    const colL = colIndexToLetter(bounds.minC);
    const rows: string[][] = [];
    for (let r = bounds.minR; r <= Math.min(bounds.maxR, bounds.minR + 5); r++) {
      const val = String(evaluatedMap[`${colL}${r}`] ?? sheet.cells[`${colL}${r}`] ?? '');
      if (val) rows.push(val.split(activeDelim).map((s) => s.trim()));
    }
    return rows;
  }, [bounds, evaluatedMap, sheet.cells, activeDelim]);

  const handleRunPasteSpecial = () => {
    if (pasteMode === 'transpose_selection') {
      // Transpose currently selected range in-place or starting at anchorCell
      const rowsLen = bounds.maxR - bounds.minR + 1;
      const colsLen = bounds.maxC - bounds.minC + 1;
      const snapshotVals: string[][] = [];
      const snapshotStyles: (CellStyle | undefined)[][] = [];
      for (let r = 0; r < rowsLen; r++) {
        const rv: string[] = [];
        const rs: (CellStyle | undefined)[] = [];
        for (let c = 0; c < colsLen; c++) {
          const k = `${colIndexToLetter(bounds.minC + c)}${bounds.minR + r}`;
          const ev = evaluatedMap[k];
          rv.push(ev !== undefined && ev !== '' ? String(ev) : sheet.cells[k] ?? '');
          rs.push(sheet.styles[k]);
        }
        snapshotVals.push(rv);
        snapshotStyles.push(rs);
      }
      onApplySheetUpdate((sh) => {
        const nextCells = { ...sh.cells };
        const nextStyles = { ...sh.styles };
        // Clear old region
        for (let r = bounds.minR; r <= bounds.maxR; r++) {
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            delete nextCells[`${colIndexToLetter(c)}${r}`];
          }
        }
        // Write transposed
        for (let r = 0; r < rowsLen; r++) {
          for (let c = 0; c < colsLen; c++) {
            const destC = bounds.minC + r;
            const destR = bounds.minR + c;
            if (destC < 26) {
              const dk = `${colIndexToLetter(destC)}${destR}`;
              nextCells[dk] = snapshotVals[r][c];
              if (snapshotStyles[r][c]) nextStyles[dk] = { ...snapshotStyles[r][c] };
            }
          }
        }
        return { ...sh, cells: nextCells, styles: nextStyles, colCount: Math.max(sh.colCount || 14, Math.min(26, bounds.minC + rowsLen)) };
      }, 'Đã chuyển vị Hàng ↔ Cột (Transpose) vùng đang chọn!');
      onClose();
      return;
    }

    if (pasteMode === 'values' && !pasteInput.trim()) {
      // Convert selected formulas to static evaluated values (Paste Values in-place)
      onApplySheetUpdate((sh) => {
        const nextCells = { ...sh.cells };
        for (let r = bounds.minR; r <= bounds.maxR; r++) {
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            const k = `${colIndexToLetter(c)}${r}`;
            if (nextCells[k]?.startsWith('=')) {
              nextCells[k] = String(evaluatedMap[k] ?? '');
            }
          }
        }
        return { ...sh, cells: nextCells };
      }, 'Đã chuyển công thức vùng chọn thành Giá trị tĩnh (Paste Values)!');
      onClose();
      return;
    }

    if (pasteMode === 'math_op') {
      const factor = Number(mathFactor);
      if (Number.isNaN(factor) || (mathOp === 'div' && factor === 0)) return;
      let affected = 0;
      onApplySheetUpdate((sh) => {
        const nextCells = { ...sh.cells };
        for (let r = bounds.minR; r <= bounds.maxR; r++) {
          for (let c = bounds.minC; c <= bounds.maxC; c++) {
            const k = `${colIndexToLetter(c)}${r}`;
            const val = evaluatedMap[k];
            if (typeof val === 'number' && Number.isFinite(val)) {
              const res =
                mathOp === 'add'
                  ? val + factor
                  : mathOp === 'sub'
                  ? val - factor
                  : mathOp === 'mul'
                  ? val * factor
                  : val / factor;
              nextCells[k] = String(Math.round(res * 10000) / 10000);
              affected++;
            }
          }
        }
        return { ...sh, cells: nextCells };
      }, `Đã áp dụng phép toán hàng loạt cho ${affected} ô số!`);
      onClose();
      return;
    }

    // Paste from text box (Values or Transpose)
    const lines = pasteInput.replace(/\r/g, '').split('\n').filter((l) => l.length > 0);
    if (lines.length === 0) return;
    const grid = lines.map((l) => (l.includes('\t') ? l.split('\t') : l.split(',')));
    onApplySheetUpdate((sh) => {
      const nextCells = { ...sh.cells };
      let maxColNeeded = sh.colCount || 14;
      grid.forEach((row, rIdx) => {
        row.forEach((val, cIdx) => {
          const destR = pasteMode === 'paste_transpose' ? bounds.minR + cIdx : bounds.minR + rIdx;
          const destC = pasteMode === 'paste_transpose' ? bounds.minC + rIdx : bounds.minC + cIdx;
          if (destC < 26) {
            nextCells[`${colIndexToLetter(destC)}${destR}`] = val.trim();
            maxColNeeded = Math.max(maxColNeeded, destC + 1);
          }
        });
      });
      return { ...sh, cells: nextCells, colCount: Math.min(26, maxColNeeded) };
    }, pasteMode === 'paste_transpose' ? 'Đã dán & chuyển vị dữ liệu!' : 'Đã dán dữ liệu (Chỉ giá trị)!');
    onClose();
  };

  const handleRunTextToColumns = () => {
    const colL = colIndexToLetter(bounds.minC);
    let maxSplitCols = 1;
    onApplySheetUpdate((sh) => {
      const nextCells = { ...sh.cells };
      for (let r = bounds.minR; r <= bounds.maxR; r++) {
        const raw = String(evaluatedMap[`${colL}${r}`] ?? sh.cells[`${colL}${r}`] ?? '');
        if (!raw) continue;
        const parts = raw.split(activeDelim).map((s) => s.trim());
        maxSplitCols = Math.max(maxSplitCols, parts.length);
        parts.forEach((part, idx) => {
          const destC = bounds.minC + idx;
          if (destC < 26) {
            nextCells[`${colIndexToLetter(destC)}${r}`] = part;
          }
        });
      }
      return {
        ...sh,
        cells: nextCells,
        colCount: Math.min(26, Math.max(sh.colCount || 14, bounds.minC + maxSplitCols)),
      };
    }, `Đã tách cột ${colL} thành ${maxSplitCols} cột!`);
    onClose();
  };

  const handleApplyTableStyle = () => {
    const styleDef = TABLE_STYLES.find((t) => t.id === selectedTableStyle) || TABLE_STYLES[0];
    // Auto-expand if single cell selected to detect contiguous data table
    let minR = bounds.minR;
    let maxR = bounds.maxR;
    let minC = bounds.minC;
    let maxC = bounds.maxC;
    if (minR === maxR && minC === maxC) {
      let lastR = 1;
      let lastC = 0;
      for (let r = 1; r <= rowCount; r++) {
        for (let c = 0; c < colsCount; c++) {
          if (sheet.cells[`${colIndexToLetter(c)}${r}`]) {
            lastR = Math.max(lastR, r);
            lastC = Math.max(lastC, c);
          }
        }
      }
      minR = 1;
      minC = 0;
      maxR = Math.max(2, lastR);
      maxC = Math.max(1, lastC);
    }

    onApplySheetUpdate((sh) => {
      const nextCells = { ...sh.cells };
      const nextStyles = { ...sh.styles };
      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const k = `${colIndexToLetter(c)}${r}`;
          const prev = nextStyles[k] || {};
          if (r === minR) {
            nextStyles[k] = {
              ...prev,
              bold: true,
              bg: styleDef.headerBg,
              color: styleDef.headerColor,
              align: prev.align || 'center',
              border: 'all',
            };
          } else {
            const isEven = (r - minR) % 2 === 0;
            nextStyles[k] = {
              ...prev,
              bg: isEven ? styleDef.zebraBg : '#ffffff',
              border: 'all',
            };
          }
        }
      }

      if (includeTotalRow && maxR > minR) {
        const totalRow = maxR + 1;
        for (let c = minC; c <= maxC; c++) {
          const colL = colIndexToLetter(c);
          const tk = `${colL}${totalRow}`;
          if (c === minC) {
            nextCells[tk] = 'TỔNG CỘNG';
          } else {
            // Check if column has numeric values
            let hasNum = false;
            for (let r = minR + 1; r <= maxR; r++) {
              if (typeof evaluatedMap[`${colL}${r}`] === 'number') {
                hasNum = true;
                break;
              }
            }
            if (hasNum) {
              nextCells[tk] = `=SUM(${colL}${minR + 1}:${colL}${maxR})`;
            }
          }
          nextStyles[tk] = {
            ...(nextStyles[tk] || {}),
            bold: true,
            bg: styleDef.totalBg,
            border: 'thick',
          };
        }
      }
      return { ...sh, cells: nextCells, styles: nextStyles };
    }, `Đã định dạng Bảng "${styleDef.name}"${includeTotalRow ? ' + Dòng Tổng cộng tự động' : ''}!`);
    onClose();
  };

  const handleRunSubtotal = () => {
    // Collect data rows (row 2..last populated row)
    const dataRows: { group: string; rowVals: string[]; rowStyles: (CellStyle | undefined)[] }[] = [];
    for (let r = 2; r <= rowCount; r++) {
      const vals: string[] = [];
      const styles: (CellStyle | undefined)[] = [];
      let hasData = false;
      for (let c = 0; c < colsCount; c++) {
        const k = `${colIndexToLetter(c)}${r}`;
        const raw = sheet.cells[k] ?? '';
        if (raw && !String(raw).startsWith('Tổng ') && raw !== 'TỔNG CỘNG') hasData = true;
        vals.push(raw);
        styles.push(sheet.styles[k]);
      }
      if (!hasData) continue;
      const gVal = String(evaluatedMap[`${groupCol}${r}`] ?? sheet.cells[`${groupCol}${r}`] ?? 'Khác').trim() || 'Khác';
      if (gVal.startsWith('Tổng ') || gVal === 'TỔNG CỘNG') continue;
      dataRows.push({ group: gVal, rowVals: vals, rowStyles: styles });
    }
    if (dataRows.length === 0) return;

    // Sort by group name
    dataRows.sort((a, b) => a.group.localeCompare(b.group, 'vi'));

    const groupColIdx = parseCellRef(`${groupCol}1`)?.col ?? 0;
    const valColIdx = parseCellRef(`${valueCol}1`)?.col ?? 2;

    onApplySheetUpdate((sh) => {
      const nextCells: Record<string, string> = {};
      const nextStyles: Record<string, CellStyle> = {};
      // Preserve row 1 header
      for (let c = 0; c < colsCount; c++) {
        const k = `${colIndexToLetter(c)}1`;
        if (sh.cells[k]) nextCells[k] = sh.cells[k];
        if (sh.styles[k]) nextStyles[k] = sh.styles[k];
      }

      let curRow = 2;
      const subtotalRows: number[] = [];
      let i = 0;
      while (i < dataRows.length) {
        const grp = dataRows[i].group;
        const startR = curRow;
        while (i < dataRows.length && dataRows[i].group === grp) {
          const item = dataRows[i];
          item.rowVals.forEach((v, ci) => {
            if (!v) return;
            const k = `${colIndexToLetter(ci)}${curRow}`;
            nextCells[k] = v.startsWith('=') ? shiftFormulaRefs(v, 0, 0) : v;
            if (item.rowStyles[ci]) nextStyles[k] = { ...item.rowStyles[ci] };
          });
          curRow++;
          i++;
        }
        const endR = curRow - 1;
        // Insert Subtotal Row
        const subLabelKey = `${colIndexToLetter(groupColIdx)}${curRow}`;
        const subValKey = `${colIndexToLetter(valColIdx)}${curRow}`;
        nextCells[subLabelKey] = `Tổng ${grp}`;
        nextCells[subValKey] = `=${subtotalFn}(${valueCol}${startR}:${valueCol}${endR})`;
        for (let c = 0; c < colsCount; c++) {
          const k = `${colIndexToLetter(c)}${curRow}`;
          nextStyles[k] = {
            ...(nextStyles[k] || {}),
            bold: true,
            bg: '#ecfdf5',
            border: 'bottom',
          };
        }
        subtotalRows.push(curRow);
        curRow++;
      }

      // Grand Total Row
      const grandLabelKey = `${colIndexToLetter(groupColIdx)}${curRow}`;
      const grandValKey = `${colIndexToLetter(valColIdx)}${curRow}`;
      nextCells[grandLabelKey] = 'TỔNG CỘNG';
      nextCells[grandValKey] =
        subtotalRows.length > 0
          ? `=${subtotalRows.map((sr) => `${valueCol}${sr}`).join('+')}`
          : `=${subtotalFn}(${valueCol}2:${valueCol}${curRow - 1})`;
      for (let c = 0; c < colsCount; c++) {
        const k = `${colIndexToLetter(c)}${curRow}`;
        nextStyles[k] = {
          ...(nextStyles[k] || {}),
          bold: true,
          bg: '#d1fae5',
          border: 'thick',
        };
      }

      return { ...sh, cells: nextCells, styles: nextStyles };
    }, `Đã gom nhóm & tính Subtotal (${subtotalFn}) theo cột ${groupCol}!`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden flex flex-col max-h-[86vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'vi'
                ? 'Bộ Công cụ Excel Pro (Paste Special · Tách Cột · Bảng Đẹp · Subtotal · In PDF)'
                : 'Excel Pro Everyday Toolkit'}
            </h3>
            <p className="text-[11px] text-slate-500">
              Vùng chọn hiện tại: <strong>{anchorCell}{anchorCell !== focusCell ? `:${focusCell}` : ''}</strong>
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 pt-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1">
          {[
            { id: 'paste_special' as const, icon: ClipboardPaste, label: 'Paste Special' },
            { id: 'text_to_cols' as const, icon: Columns, label: 'Tách Cột' },
            { id: 'table_style' as const, icon: Table2, label: 'Bảng Đẹp' },
            { id: 'subtotal' as const, icon: Layers, label: 'Subtotal Nhóm' },
            { id: 'print_pdf' as const, icon: Printer, label: 'In PDF 1 Trang' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 ${
                tab === t.id
                  ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          {/* TAB 1: PASTE SPECIAL */}
          {tab === 'paste_special' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { id: 'transpose_selection' as const, title: 'Chuyển vị Hàng ↔ Cột (Transpose)', desc: 'Xoay ngược vùng đang chọn (hàng thành cột, cột thành hàng)' },
                  { id: 'values' as const, title: 'Chỉ Dán / Giữ Giá trị (Values)', desc: 'Xóa công thức giữ lại kết quả số, hoặc dán văn bản dưới đây' },
                  { id: 'paste_transpose' as const, title: 'Dán & Chuyển vị từ Clipboard', desc: 'Dán bảng CSV/TSV ở ô dưới và xoay ngang/dọc tự động' },
                  { id: 'math_op' as const, title: 'Phép toán Hàng loạt (+ - × ÷)', desc: 'Tăng/giảm/nhân/chia toàn bộ ô số trong vùng đang chọn' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPasteMode(m.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      pasteMode === m.id
                        ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40'
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <div className="font-bold text-slate-900 dark:text-white">{m.title}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{m.desc}</div>
                  </button>
                ))}
              </div>

              {pasteMode === 'math_op' && (
                <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 flex flex-wrap items-center gap-3">
                  <select
                    value={mathOp}
                    onChange={(e) => setMathOp(e.target.value as typeof mathOp)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-semibold"
                  >
                    <option value="mul">Nhân (×) — Vd: 1.1 tăng 10%</option>
                    <option value="add">Cộng (+)</option>
                    <option value="sub">Trừ (−)</option>
                    <option value="div">Chia (÷) — Vd: 1000 đổi nghìn đ</option>
                  </select>
                  <input
                    type="number"
                    step="any"
                    value={mathFactor}
                    onChange={(e) => setMathFactor(e.target.value)}
                    className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              )}

              {(pasteMode === 'values' || pasteMode === 'paste_transpose') && (
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Dán dữ liệu từ Excel / CSV (để trống nếu muốn biến công thức vùng đang chọn thành Giá trị tĩnh):
                  </label>
                  <textarea
                    rows={4}
                    value={pasteInput}
                    onChange={(e) => setPasteInput(e.target.value)}
                    placeholder="Tháng 1, 12000000&#10;Tháng 2, 15500000"
                    className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-xs"
                  />
                </div>
              )}

              <button
                type="button"
                onClick={handleRunPasteSpecial}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Thực thi Paste Special
              </button>
            </div>
          )}

          {/* TAB 2: TEXT TO COLUMNS */}
          {tab === 'text_to_cols' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-slate-700 dark:text-slate-200">Ký tự phân tách:</span>
                {[
                  [',', 'Phẩy (,)'],
                  [';', 'Chấm phẩy (;)'],
                  [' ', 'Khoảng trắng'],
                  ['-', 'Gạch ngang (-)'],
                  ['|', 'Gạch dọc (|)'],
                  ['tab', 'Tab'],
                  ['custom', 'Khác'],
                ].map(([v, l]) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setDelimiter(v)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                      delimiter === v
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {l}
                  </button>
                ))}
                {delimiter === 'custom' && (
                  <input
                    value={customDelim}
                    onChange={(e) => setCustomDelim(e.target.value)}
                    placeholder="Vd: /"
                    className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 text-center font-mono"
                  />
                )}
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-[11px] font-semibold text-slate-500 mb-2">
                  Xem trước tách cột {colIndexToLetter(bounds.minC)} (Hàng {bounds.minR}–{bounds.maxR}):
                </div>
                {previewSplitRows.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] border-collapse">
                      <tbody>
                        {previewSplitRows.map((r, ri) => (
                          <tr key={ri}>
                            {r.map((cell, ci) => (
                              <td key={ci} className="border border-slate-300 dark:border-slate-600 px-2 py-1 bg-white dark:bg-slate-900">
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="text-slate-400">Hãy kéo chọn các ô trong cột cần tách trước khi chạy.</div>
                )}
              </div>

              <button
                type="button"
                onClick={handleRunTextToColumns}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Tách cột ngay (Text to Columns)
              </button>
            </div>
          )}

          {/* TAB 3: TABLE STYLES + AUTO TOTAL ROW */}
          {tab === 'table_style' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {TABLE_STYLES.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedTableStyle(st.id)}
                    className={`p-3 rounded-xl border text-left space-y-2 ${
                      selectedTableStyle === st.id
                        ? 'border-emerald-600 ring-1 ring-emerald-600'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="rounded overflow-hidden border border-slate-200">
                      <div className="h-3.5" style={{ backgroundColor: st.headerBg }} />
                      <div className="h-2.5 bg-white" />
                      <div className="h-2.5" style={{ backgroundColor: st.zebraBg }} />
                      <div className="h-3" style={{ backgroundColor: st.totalBg }} />
                    </div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100 text-[11px]">{st.name}</div>
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeTotalRow}
                  onChange={(e) => setIncludeTotalRow(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Tự động chèn Dòng Tổng cộng (=SUM) cho tất cả cột số ở cuối bảng</span>
              </label>

              <button
                type="button"
                onClick={handleApplyTableStyle}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Áp dụng Kiểu Bảng (Format as Table)
              </button>
            </div>
          )}

          {/* TAB 4: AUTO SUBTOTAL */}
          {tab === 'subtotal' && (
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-400">
                Tự động sắp xếp, gom nhóm theo cột phân loại và chèn dòng <strong>Tổng nhóm (Subtotal)</strong> + <strong>TỔNG CỘNG</strong> bằng công thức sống.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Cột gom nhóm</label>
                  <select value={groupCol} onChange={(e) => setGroupCol(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {Array.from({ length: colsCount }, (_, i) => colIndexToLetter(i)).map((c) => (
                      <option key={c} value={c}>Cột {c} {sheet.cells[`${c}1`] ? `(${sheet.cells[`${c}1`]})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Cột tính tổng</label>
                  <select value={valueCol} onChange={(e) => setValueCol(e.target.value)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    {Array.from({ length: colsCount }, (_, i) => colIndexToLetter(i)).map((c) => (
                      <option key={c} value={c}>Cột {c} {sheet.cells[`${c}1`] ? `(${sheet.cells[`${c}1`]})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Hàm tổng hợp</label>
                  <select value={subtotalFn} onChange={(e) => setSubtotalFn(e.target.value as typeof subtotalFn)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option value="SUM">SUM (Tổng cộng)</option>
                    <option value="AVERAGE">AVERAGE (Trung bình)</option>
                    <option value="COUNT">COUNT (Đếm dòng)</option>
                  </select>
                </div>
              </div>
              <button
                type="button"
                onClick={handleRunSubtotal}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                Tạo Subtotal Tự động ngay
              </button>
            </div>
          )}

          {/* TAB 5: FIT-TO-PAGE PRINT & PDF */}
          {tab === 'print_pdf' && (
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-400">
                Xuất bảng tính ra PDF sắc nét với chế độ <strong>Vừa khít 1 trang ngang (Fit All Columns on 1 Page)</strong>, đảm bảo không bị cắt cột sang trang 2 khi gửi báo cáo.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Hướng giấy</label>
                  <select value={orientation} onChange={(e) => setOrientation(e.target.value as typeof orientation)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option value="landscape">Khổ Ngang (Landscape)</option>
                    <option value="portrait">Khổ Dọc (Portrait)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Khổ giấy</label>
                  <select value={paperSize} onChange={(e) => setPaperSize(e.target.value as typeof paperSize)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option value="a4">Chuẩn A4</option>
                    <option value="a3">Khổ lớn A3</option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium mb-1">Co giãn trang in</label>
                  <select value={fitMode} onChange={(e) => setFitMode(e.target.value as typeof fitMode)} className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800">
                    <option value="fit_cols">Vừa tất cả cột trên 1 trang</option>
                    <option value="fit_sheet">Vừa trọn Sheet trên 1 trang</option>
                  </select>
                </div>
              </div>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showGridlines}
                  onChange={(e) => setShowGridlines(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Hiển thị đường kẻ lưới bảng tính khi xuất PDF</span>
              </label>

              <button
                type="button"
                disabled={exportingPdf}
                onClick={async () => {
                  setExportingPdf(true);
                  try {
                    await onExportFitPdf({ orientation, fitMode, showGridlines, paperSize });
                    onClose();
                  } finally {
                    setExportingPdf(false);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
              >
                <FileDown className="w-4 h-4" />
                <span>{exportingPdf ? 'Đang kết xuất PDF...' : 'Xuất PDF Fit-to-Page ngay'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
