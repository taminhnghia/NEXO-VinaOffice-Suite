import React, { useState } from 'react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import { BarChart3, Layers, Sparkles, Upload, X } from 'lucide-react';
import type { AppLanguage, ExcelSheet, ExcelSparklineConfig } from '../types';
import { colIndexToLetter } from '../utils/formulaEngine';

export const ExcelConsolidateAndSparklineModal: React.FC<{
  lang: AppLanguage;
  sheets: ExcelSheet[];
  activeSheet: ExcelSheet;
  onCreateMergedSheet: (sheetName: string, rows: string[][]) => void;
  onApplyBatchSparklines: (
    updates: Record<string, ExcelSparklineConfig>,
    toggleDataBars?: boolean
  ) => void;
  onClose: () => void;
}> = ({ lang, sheets, activeSheet, onCreateMergedSheet, onApplyBatchSparklines, onClose }) => {
  const [tab, setTab] = useState<'merge' | 'sparkline'>('merge');

  // --- Merge state ---
  const [selectedSheetIds, setSelectedSheetIds] = useState<string[]>(() => sheets.map((s) => s.id));
  const [uploadedTables, setUploadedTables] = useState<{ name: string; rows: string[][] }[]>([]);
  const [includeSourceCol, setIncludeSourceCol] = useState(true);
  const [skipDuplicateHeaders, setSkipDuplicateHeaders] = useState(true);
  const [mergedSheetName, setMergedSheetName] = useState('Tổng hợp dữ liệu');
  const [mergeMsg, setMergeMsg] = useState('');

  // --- Batch Sparkline & Data Bars state ---
  const [sparkType, setSparkType] = useState<'line' | 'bar' | 'winloss'>('line');
  const [sparkColor, setSparkColor] = useState('#059669');
  const [srcStartCol, setSrcStartCol] = useState('B');
  const [srcEndCol, setSrcEndCol] = useState('E');
  const [destCol, setDestCol] = useState('G');
  const [startRow, setStartRow] = useState(2);
  const [endRow, setEndRow] = useState(12);
  const [enableDataBars, setEnableDataBars] = useState(Boolean(activeSheet.showDataBars));

  const extractSheetRows = (sh: ExcelSheet): string[][] => {
    let maxRow = 0;
    let maxCol = 0;
    for (const key of Object.keys(sh.cells)) {
      if (!sh.cells[key]) continue;
      const m = key.match(/^([A-Z]+)(\d+)$/);
      if (!m) continue;
      let colIdx = 0;
      for (let i = 0; i < m[1].length; i++) colIdx = colIdx * 26 + (m[1].charCodeAt(i) - 64);
      maxCol = Math.max(maxCol, colIdx);
      maxRow = Math.max(maxRow, Number(m[2]));
    }
    const rows: string[][] = [];
    for (let r = 1; r <= maxRow; r++) {
      const row: string[] = [];
      let hasAny = false;
      for (let c = 0; c < maxCol; c++) {
        const val = sh.cells[`${colIndexToLetter(c)}${r}`] || '';
        if (val.trim()) hasAny = true;
        row.push(val);
      }
      if (hasAny) rows.push(row);
    }
    return rows;
  };

  const handleUploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const loaded: { name: string; rows: string[][] }[] = [];
    for (const file of files) {
      const buf = await file.arrayBuffer();
      const wb = await XLSX.readAsync(buf, { type: 'array' });
      wb.SheetNames.forEach((sn) => {
        const ws = wb.Sheets[sn];
        const rawRows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: false }) as unknown[][];
        const strRows = rawRows
          .map((r) => (Array.isArray(r) ? r.map((v) => String(v ?? '')) : []))
          .filter((r) => r.some((cell) => cell.trim() !== ''));
        if (strRows.length > 0) {
          loaded.push({ name: `${file.name.replace(/\.[^.]+$/, '')} · ${sn}`, rows: strRows });
        }
      });
    }
    setUploadedTables((prev) => [...prev, ...loaded]);
    setMergeMsg(`Đã nạp thêm ${loaded.length} bảng từ ${files.length} file Excel/CSV.`);
    e.target.value = '';
  };

  const handleExecuteMerge = () => {
    const sources: { name: string; rows: string[][] }[] = [];
    sheets
      .filter((s) => selectedSheetIds.includes(s.id))
      .forEach((s) => {
        const rows = extractSheetRows(s);
        if (rows.length > 0) sources.push({ name: s.name, rows });
      });
    sources.push(...uploadedTables);

    if (sources.length === 0) {
      setMergeMsg('Chưa có dữ liệu nào để gom. Vui lòng chọn ít nhất 1 Sheet hoặc tải file Excel/CSV.');
      return;
    }

    const outRows: string[][] = [];
    let headerAdded = false;

    sources.forEach((src) => {
      src.rows.forEach((row, rIdx) => {
        if (rIdx === 0) {
          if (!headerAdded) {
            outRows.push(includeSourceCol ? ['Nguồn dữ liệu', ...row] : [...row]);
            headerAdded = true;
          } else if (!skipDuplicateHeaders) {
            outRows.push(includeSourceCol ? [src.name, ...row] : [...row]);
          }
        } else {
          outRows.push(includeSourceCol ? [src.name, ...row] : [...row]);
        }
      });
    });

    onCreateMergedSheet(mergedSheetName.trim() || 'Tổng hợp dữ liệu', outRows);
    onClose();
  };

  const handleApplySparklines = () => {
    const updates: Record<string, ExcelSparklineConfig> = {};
    const c1 = srcStartCol.trim().toUpperCase() || 'B';
    const c2 = srcEndCol.trim().toUpperCase() || 'E';
    const dCol = destCol.trim().toUpperCase() || 'G';
    const rFrom = Math.max(1, Math.min(startRow, endRow));
    const rTo = Math.min(50, Math.max(startRow, endRow));
    for (let r = rFrom; r <= rTo; r++) {
      updates[`${dCol}${r}`] = {
        range: `${c1}${r}:${c2}${r}`,
        type: sparkType,
        color: sparkColor,
      };
    }
    onApplyBatchSparklines(updates, enableDataBars);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Layers className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Gom nhiều File/Sheet Excel & Biểu đồ Mini Sparklines / Data Bars' : 'Excel Consolidator & Sparklines Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('merge')}
              className={`flex-1 py-2 rounded-lg font-semibold border flex items-center justify-center gap-1.5 ${
                tab === 'merge' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <Layers className="w-3.5 h-3.5" /> Gom nhiều Sheet / File Excel thành 1 bảng
            </button>
            <button
              type="button"
              onClick={() => setTab('sparkline')}
              className={`flex-1 py-2 rounded-lg font-semibold border flex items-center justify-center gap-1.5 ${
                tab === 'sparkline' ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-300 dark:border-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> Chèn Sparklines hàng loạt & Data Bars
            </button>
          </div>

          {tab === 'merge' ? (
            <div className="space-y-3">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-800 dark:text-slate-100">1. Chọn các Sheet trong Workbook hiện tại:</div>
                <div className="flex flex-wrap gap-2">
                  {sheets.map((sh) => {
                    const checked = selectedSheetIds.includes(sh.id);
                    return (
                      <label
                        key={sh.id}
                        className={`px-2.5 py-1.5 rounded-lg border cursor-pointer flex items-center gap-1.5 font-medium ${
                          checked ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200' : 'border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedSheetIds((prev) =>
                              prev.includes(sh.id) ? prev.filter((id) => id !== sh.id) : [...prev, sh.id]
                            )
                          }
                        />
                        <span>{sh.name}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-bold text-slate-800 dark:text-slate-100">2. (Tùy chọn) Tải thêm nhiều file Excel (.xlsx) / CSV từ máy để gom chung:</div>
                <label className="flex items-center justify-center gap-2 p-3.5 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 cursor-pointer bg-slate-50 dark:bg-slate-800/40 font-semibold">
                  <Upload className="w-4 h-4 text-emerald-600" />
                  <span>Chọn 1 hoặc nhiều file .xlsx / .xls / .csv</span>
                  <input type="file" multiple accept=".xlsx,.xls,.csv" className="hidden" onChange={handleUploadFiles} />
                </label>
                {uploadedTables.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {uploadedTables.map((tb, idx) => (
                      <span key={idx} className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-medium">
                        {tb.name} ({tb.rows.length} dòng)
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={includeSourceCol} onChange={(e) => setIncludeSourceCol(e.target.checked)} />
                  <span>Thêm cột "Nguồn dữ liệu" (tên Sheet/File)</span>
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={skipDuplicateHeaders} onChange={(e) => setSkipDuplicateHeaders(e.target.checked)} />
                  <span>Tự bỏ dòng tiêu đề lặp ở các bảng sau</span>
                </label>
                <label className="sm:col-span-2 flex items-center gap-2">
                  <span className="text-slate-600 dark:text-slate-300 font-medium shrink-0">Tên Sheet tổng hợp mới:</span>
                  <input
                    value={mergedSheetName}
                    onChange={(e) => setMergedSheetName(e.target.value)}
                    className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  />
                </label>
              </div>

              {mergeMsg && <div className="text-emerald-700 dark:text-emerald-400 font-medium">{mergeMsg}</div>}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 text-[11px] text-slate-700 dark:text-slate-300">
                Tự động chèn biểu đồ mini <strong>Sparklines</strong> (đường xu hướng, cột, hoặc lãi/lỗ) cho hàng loạt dòng cùng lúc — chỉ 1 bấm thay vì tạo từng ô!
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['line', 'Đường xu hướng (Line)'],
                    ['bar', 'Cột mini (Column)'],
                    ['winloss', 'Lãi / Lỗ (Win-Loss)'],
                  ] as const
                ).map(([t, label]) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setSparkType(t)}
                    className={`p-2.5 rounded-lg border font-semibold ${
                      sparkType === t ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200' : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <label className="block">
                  <span className="text-slate-500">Từ cột số liệu:</span>
                  <input value={srcStartCol} onChange={(e) => setSrcStartCol(e.target.value.toUpperCase().slice(0, 2))} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center" />
                </label>
                <label className="block">
                  <span className="text-slate-500">Đến cột:</span>
                  <input value={srcEndCol} onChange={(e) => setSrcEndCol(e.target.value.toUpperCase().slice(0, 2))} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-center" />
                </label>
                <label className="block">
                  <span className="text-slate-500">Đặt vào cột:</span>
                  <input value={destCol} onChange={(e) => setDestCol(e.target.value.toUpperCase().slice(0, 2))} className="mt-1 w-full px-2 py-1.5 rounded border border-emerald-400 bg-white dark:bg-slate-800 font-mono font-bold text-center text-emerald-700" />
                </label>
                <label className="block">
                  <span className="text-slate-500">Từ dòng:</span>
                  <input type="number" min={1} max={50} value={startRow} onChange={(e) => setStartRow(Number(e.target.value))} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center" />
                </label>
                <label className="block">
                  <span className="text-slate-500">Đến dòng:</span>
                  <input type="number" min={1} max={50} value={endRow} onChange={(e) => setEndRow(Number(e.target.value))} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center" />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="text-slate-500">Màu biểu đồ:</span>
                  {['#059669', '#2563eb', '#dc2626', '#d97706', '#7c3aed'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setSparkColor(c)}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full border-2 ${sparkColor === c ? 'border-slate-900 scale-110' : 'border-white'}`}
                    />
                  ))}
                </div>
                <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-200">
                  <input type="checkbox" checked={enableDataBars} onChange={(e) => setEnableDataBars(e.target.checked)} />
                  <BarChart3 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Bật thanh tỷ lệ Data Bars trong ô số</span>
                </label>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Đóng</button>
          {tab === 'merge' ? (
            <button
              type="button"
              onClick={handleExecuteMerge}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Gom dữ liệu & Tạo Sheet tổng hợp
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApplySparklines}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
            >
              Áp dụng Sparklines ({destCol}{startRow}:{destCol}{endRow})
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
