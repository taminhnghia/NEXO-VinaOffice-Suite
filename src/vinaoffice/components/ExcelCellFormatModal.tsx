import React, { useState } from 'react';
import { Eye, EyeOff, Maximize2, RotateCcw, Rows3, Columns, X, Sparkles } from 'lucide-react';
import type { AppLanguage } from '../types';

interface ExcelCellFormatModalProps {
  lang: AppLanguage;
  selectedRows: number[];
  selectedCols: string[];
  currentRowHeight: number;
  currentColWidth: number;
  hiddenRowsCount: number;
  hiddenColsCount: number;
  colsCount: number;
  onSetRowHeights: (rows: number[], heightPx: number) => void;
  onSetColWidths: (cols: string[], widthPx: number) => void;
  onAutoFitRows: (rows?: number[]) => void;
  onAutoFitCols: (cols?: string[]) => void;
  onHideRows: (rows: number[]) => void;
  onHideCols: (cols: string[]) => void;
  onUnhideAll: () => void;
  onResetAllSizes: () => void;
  onAddColumns: (delta: number) => void;
  onClose: () => void;
}

export const ExcelCellFormatModal: React.FC<ExcelCellFormatModalProps> = ({
  lang,
  selectedRows,
  selectedCols,
  currentRowHeight,
  currentColWidth,
  hiddenRowsCount,
  hiddenColsCount,
  colsCount,
  onSetRowHeights,
  onSetColWidths,
  onAutoFitRows,
  onAutoFitCols,
  onHideRows,
  onHideCols,
  onUnhideAll,
  onResetAllSizes,
  onAddColumns,
  onClose,
}) => {
  const [rowHeightInput, setRowHeightInput] = useState<number>(currentRowHeight);
  const [colWidthInput, setColWidthInput] = useState<number>(currentColWidth);

  const rowSummary =
    selectedRows.length === 1
      ? `${lang === 'vi' ? 'Hàng' : 'Row'} ${selectedRows[0]}`
      : `${selectedRows.length} ${lang === 'vi' ? 'hàng' : 'rows'} (${selectedRows[0]}–${selectedRows[selectedRows.length - 1]})`;

  const colSummary =
    selectedCols.length === 1
      ? `${lang === 'vi' ? 'Cột' : 'Col'} ${selectedCols[0]}`
      : `${selectedCols.length} ${lang === 'vi' ? 'cột' : 'cols'} (${selectedCols[0]}–${selectedCols[selectedCols.length - 1]})`;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'vi'
                ? 'Tùy biến Kích thước Ô tính (VinaSheet Pro)'
                : 'Excel Cell Size & Visibility Manager'}
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {lang === 'vi'
                ? `Vùng chọn hiện tại: ${rowSummary} · ${colSummary}`
                : `Selected: ${rowSummary} · ${colSummary}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto text-xs">
          {/* Row Height Controls */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Rows3 className="w-4 h-4 text-emerald-600" />
                <span>
                  {lang === 'vi' ? `Chiều cao hàng (${rowSummary})` : `Row Height (${rowSummary})`}
                </span>
              </div>
              <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                {rowHeightInput}px
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={18}
                max={260}
                value={rowHeightInput}
                onChange={(e) => setRowHeightInput(Number(e.target.value))}
                className="flex-1 accent-emerald-600"
              />
              <input
                type="number"
                min={18}
                max={320}
                value={rowHeightInput}
                onChange={(e) => setRowHeightInput(Math.max(18, Math.min(320, Number(e.target.value) || 18)))}
                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-center"
              />
              <button
                type="button"
                onClick={() => onSetRowHeights(selectedRows, rowHeightInput)}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
              >
                {lang === 'vi' ? 'Áp dụng' : 'Apply'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: lang === 'vi' ? 'Siêu gọn (20px)' : 'Compact (20px)', v: 20 },
                { label: lang === 'vi' ? 'Chuẩn (28px)' : 'Standard (28px)', v: 28 },
                { label: lang === 'vi' ? 'Thoáng (38px)' : 'Comfortable (38px)', v: 38 },
                { label: lang === 'vi' ? 'Cao (56px)' : 'Tall (56px)', v: 56 },
                { label: lang === 'vi' ? 'Rất cao (90px)' : 'Extra Tall (90px)', v: 90 },
              ].map((p) => (
                <button
                  key={p.v}
                  type="button"
                  onClick={() => {
                    setRowHeightInput(p.v);
                    onSetRowHeights(selectedRows, p.v);
                  }}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400 text-[11px]"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onAutoFitRows(selectedRows)}
                className="px-2.5 py-1 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-semibold text-[11px] inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>{lang === 'vi' ? 'AutoFit chiều cao' : 'AutoFit Row'}</span>
              </button>
            </div>
          </div>

          {/* Column Width Controls */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
                <Columns className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === 'vi' ? `Độ rộng cột (${colSummary})` : `Column Width (${colSummary})`}
                </span>
              </div>
              <span className="font-mono text-blue-700 dark:text-blue-300 font-bold">
                {colWidthInput}px
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="range"
                min={36}
                max={480}
                value={colWidthInput}
                onChange={(e) => setColWidthInput(Number(e.target.value))}
                className="flex-1 accent-blue-600"
              />
              <input
                type="number"
                min={36}
                max={540}
                value={colWidthInput}
                onChange={(e) => setColWidthInput(Math.max(36, Math.min(540, Number(e.target.value) || 36)))}
                className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-mono text-center"
              />
              <button
                type="button"
                onClick={() => onSetColWidths(selectedCols, colWidthInput)}
                className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                {lang === 'vi' ? 'Áp dụng' : 'Apply'}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { label: lang === 'vi' ? 'STT (48px)' : 'Index (48px)', v: 48 },
                { label: lang === 'vi' ? 'Hẹp (80px)' : 'Narrow (80px)', v: 80 },
                { label: lang === 'vi' ? 'Chuẩn (132px)' : 'Standard (132px)', v: 132 },
                { label: lang === 'vi' ? 'Rộng (220px)' : 'Wide (220px)', v: 220 },
                { label: lang === 'vi' ? 'Mô tả dài (320px)' : 'Long (320px)', v: 320 },
              ].map((p) => (
                <button
                  key={p.v}
                  type="button"
                  onClick={() => {
                    setColWidthInput(p.v);
                    onSetColWidths(selectedCols, p.v);
                  }}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-[11px]"
                >
                  {p.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => onAutoFitCols(selectedCols)}
                className="px-2.5 py-1 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 font-semibold text-[11px] inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>{lang === 'vi' ? 'AutoFit độ rộng' : 'AutoFit Col'}</span>
              </button>
            </div>
          </div>

          {/* Sheet-Wide AutoFit, Hide/Unhide & Expand Columns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onAutoFitCols();
                onAutoFitRows();
              }}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-semibold"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'AutoFit toàn bộ Sheet' : 'AutoFit Entire Sheet'}</span>
            </button>

            <button
              type="button"
              onClick={onResetAllSizes}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-medium"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đặt lại kích thước mặc định' : 'Reset Default Sizes'}</span>
            </button>

            <button
              type="button"
              onClick={() => onHideRows(selectedRows)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-medium"
            >
              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
              <span>{lang === 'vi' ? `Ẩn ${rowSummary}` : `Hide ${rowSummary}`}</span>
            </button>

            <button
              type="button"
              onClick={() => onHideCols(selectedCols)}
              className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-medium"
            >
              <EyeOff className="w-3.5 h-3.5 text-slate-500" />
              <span>{lang === 'vi' ? `Ẩn ${colSummary}` : `Hide ${colSummary}`}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              disabled={hiddenRowsCount === 0 && hiddenColsCount === 0}
              onClick={onUnhideAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 font-semibold disabled:opacity-40"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>
                {lang === 'vi'
                  ? `Hiện tất cả (${hiddenRowsCount} hàng · ${hiddenColsCount} cột ẩn)`
                  : `Unhide All (${hiddenRowsCount}r · ${hiddenColsCount}c)`}
              </span>
            </button>

            <button
              type="button"
              disabled={colsCount >= 26}
              onClick={() => onAddColumns(4)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-semibold disabled:opacity-40"
            >
              <span>
                {colsCount >= 26
                  ? lang === 'vi'
                    ? 'Đã mở rộng tối đa 26 cột (A–Z)'
                    : 'Max 26 columns (A–Z)'
                  : lang === 'vi'
                  ? `+ Mở rộng thêm 4 cột (Hiện ${colsCount}/26)`
                  : `+ Add 4 Columns (${colsCount}/26)`}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
