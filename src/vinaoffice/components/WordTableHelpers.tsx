import React from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Columns,
  Eraser,
  Maximize2,
  Merge,
  Minus,
  Plus,
  SplitSquareHorizontal,
  Trash2,
} from 'lucide-react';
import type { AppLanguage } from '../types';

export interface ActiveTableMetrics {
  colIndex: number;
  colSpan: number;
  colCount: number;
  rowIndex: number;
  rowCount: number;
  colWidthPx: number;
  colWidthPct: number;
  rowHeightPx: number;
  tableWidthPct: number;
  // Overlay coordinates relative to pagePaperRef (unscaled CSS px)
  tableRect: { left: number; top: number; width: number; height: number };
  cellRect: { left: number; top: number; width: number; height: number };
}

export interface TableResizeGuide {
  axis: 'col' | 'row' | 'table';
  posPx: number; // x for col/table, y for row (relative to pagePaperRef, unscaled)
  startPx: number;
  lengthPx: number;
  label: string;
}

export interface TableContextMenuState {
  x: number;
  y: number;
}

/**
 * Compute logical column start index of a cell inside its row, accounting for colSpan.
 */
export function getLogicalColIndex(cell: HTMLTableCellElement): number {
  const row = cell.closest('tr');
  if (!row) return 0;
  let col = 0;
  for (const child of Array.from(row.children)) {
    if (child === cell) return col;
    col += (child as HTMLTableCellElement).colSpan || 1;
  }
  return col;
}

/**
 * Compute maximum logical column count across all rows of a table.
 */
export function getTableLogicalColCount(table: HTMLTableElement): number {
  const rows = Array.from(table.querySelectorAll('tr'));
  let maxCols = 0;
  for (const r of rows) {
    let sum = 0;
    for (const c of Array.from(r.children)) {
      sum += (c as HTMLTableCellElement).colSpan || 1;
    }
    if (sum > maxCols) maxCols = sum;
  }
  return Math.max(1, maxCols);
}

/**
 * Find the cell in a row that covers a given logical column index.
 */
export function getCellAtLogicalCol(
  row: HTMLTableRowElement,
  targetLogicalCol: number
): { cell: HTMLTableCellElement; startCol: number } | null {
  let curr = 0;
  for (const child of Array.from(row.children)) {
    const td = child as HTMLTableCellElement;
    const span = td.colSpan || 1;
    if (targetLogicalCol >= curr && targetLogicalCol < curr + span) {
      return { cell: td, startCol: curr };
    }
    curr += span;
  }
  return null;
}

/**
 * Normalize an array of percentage widths so they sum cleanly to 100%, enforcing a minimum width.
 */
export function normalizeColPercents(pcts: number[], minPct = 6): number[] {
  if (pcts.length === 0) return [];
  const safeMin = Math.min(minPct, Math.floor(100 / pcts.length));
  const clamped = pcts.map((v) => Math.max(safeMin, Number.isFinite(v) && v > 0 ? v : 100 / pcts.length));
  const total = clamped.reduce((a, b) => a + b, 0) || 100;
  return clamped.map((v) => Number(((v / total) * 100).toFixed(2)));
}

/**
 * Ensure the table has a valid <colgroup> with one <col> per logical column and `table-layout: fixed`.
 * Returns the array of <col> elements.
 */
export function ensureTableColGroup(table: HTMLTableElement): HTMLTableColElement[] {
  const colCount = getTableLogicalColCount(table);
  let colgroup = table.querySelector(':scope > colgroup') as HTMLTableColElement | null;
  const existingCols = colgroup
    ? (Array.from(colgroup.querySelectorAll('col')) as HTMLTableColElement[])
    : [];

  if (colgroup && existingCols.length === colCount) {
    // Make sure every col has a valid percentage width
    const hasMissing = existingCols.some((c) => !c.style.width || !c.style.width.endsWith('%'));
    if (!hasMissing) {
      table.style.tableLayout = 'fixed';
      return existingCols;
    }
  }

  // Measure current visual widths before converting to fixed colgroup
  const tableRect = table.getBoundingClientRect();
  const tableW = Math.max(120, tableRect.width);
  const rows = Array.from(table.querySelectorAll('tr'));
  const unmergedRow = rows.find(
    (r) =>
      r.children.length === colCount &&
      Array.from(r.children).every((c) => ((c as HTMLTableCellElement).colSpan || 1) === 1)
  );

  let rawPcts: number[];
  if (unmergedRow) {
    rawPcts = Array.from(unmergedRow.children).map((c) => {
      const w = (c as HTMLElement).getBoundingClientRect().width;
      return w > 0 ? (w / tableW) * 100 : 100 / colCount;
    });
  } else if (existingCols.length > 0) {
    rawPcts = Array.from({ length: colCount }, (_, i) => {
      const parsed = parseFloat(existingCols[i]?.style.width || '');
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 100 / colCount;
    });
  } else {
    rawPcts = Array.from({ length: colCount }, () => 100 / colCount);
  }

  const normalized = normalizeColPercents(rawPcts);

  if (!colgroup) {
    colgroup = document.createElement('colgroup') as unknown as HTMLTableColElement;
    table.insertBefore(colgroup, table.firstChild);
  } else {
    colgroup.innerHTML = '';
  }

  const created: HTMLTableColElement[] = [];
  for (let i = 0; i < colCount; i++) {
    const col = document.createElement('col');
    col.style.width = `${normalized[i]}%`;
    colgroup.appendChild(col);
    created.push(col);
  }

  // Clear stale cell-level inline widths so colgroup controls column widths reliably
  table.querySelectorAll('th, td').forEach((el) => {
    const h = el as HTMLElement;
    if (h.style.width) h.style.width = '';
  });

  if (!table.style.width) {
    table.style.width = '100%';
  }
  table.style.tableLayout = 'fixed';
  return created;
}

/**
 * Update the width percentage of a single column, compensating the adjacent column so total remains 100%.
 */
export function setTableColumnWidthPct(
  table: HTMLTableElement,
  colIdx: number,
  targetPct: number
): void {
  const cols = ensureTableColGroup(table);
  if (cols.length <= 1 || colIdx < 0 || colIdx >= cols.length) return;

  const pcts = cols.map((c) => parseFloat(c.style.width) || 100 / cols.length);
  const clamped = Math.max(6, Math.min(90, targetPct));
  const delta = clamped - pcts[colIdx];
  const neighborIdx = colIdx < cols.length - 1 ? colIdx + 1 : colIdx - 1;
  const maxPair = pcts[colIdx] + pcts[neighborIdx] - 6;
  const nextSelf = Math.max(6, Math.min(maxPair, pcts[colIdx] + delta));
  const nextNeighbor = Math.max(6, pcts[colIdx] + pcts[neighborIdx] - nextSelf);

  pcts[colIdx] = nextSelf;
  pcts[neighborIdx] = nextNeighbor;

  const normalized = normalizeColPercents(pcts);
  cols.forEach((c, i) => {
    c.style.width = `${normalized[i]}%`;
  });
}

/**
 * Compute metrics and unscaled overlay rectangles for an active table cell relative to pagePaperRef.
 */
export function computeActiveTableMetrics(
  cell: HTMLTableCellElement | null,
  pagePaperEl: HTMLElement | null,
  editorEl: HTMLElement | null,
  zoomPct: number
): ActiveTableMetrics | null {
  if (!cell || !pagePaperEl || !editorEl || !editorEl.contains(cell)) return null;
  const table = cell.closest('table') as HTMLTableElement | null;
  const row = cell.closest('tr') as HTMLTableRowElement | null;
  if (!table || !row || !editorEl.contains(table)) return null;

  const zoom = Math.max(0.25, (zoomPct || 100) / 100);
  const paperRect = pagePaperEl.getBoundingClientRect();
  const tableDomRect = table.getBoundingClientRect();
  const cellDomRect = cell.getBoundingClientRect();
  const editorStyle = window.getComputedStyle(editorEl);
  const padLeft = parseFloat(editorStyle.paddingLeft) || 0;
  const padRight = parseFloat(editorStyle.paddingRight) || 0;
  const contentWidthPx = Math.max(200, editorEl.clientWidth - padLeft - padRight);

  const colCount = getTableLogicalColCount(table);
  const colIndex = getLogicalColIndex(cell);
  const rows = Array.from(table.querySelectorAll('tr'));
  const rowIndex = Math.max(0, rows.indexOf(row));

  const unscaledTableW = tableDomRect.width / zoom;
  const unscaledCellW = cellDomRect.width / zoom;
  const unscaledCellH = cellDomRect.height / zoom;

  const colgroupCols = table.querySelectorAll(':scope > colgroup > col');
  const colStylePct = parseFloat((colgroupCols[colIndex] as HTMLElement | undefined)?.style.width || '');
  const colWidthPct =
    Number.isFinite(colStylePct) && colStylePct > 0
      ? Math.round(colStylePct)
      : Math.round((unscaledCellW / Math.max(1, unscaledTableW)) * 100);

  const tableStylePct = table.style.width?.endsWith('%') ? parseFloat(table.style.width) : NaN;
  const tableWidthPct = Number.isFinite(tableStylePct)
    ? Math.round(tableStylePct)
    : Math.min(100, Math.max(20, Math.round((unscaledTableW / contentWidthPx) * 100)));

  return {
    colIndex,
    colSpan: cell.colSpan || 1,
    colCount,
    rowIndex,
    rowCount: rows.length,
    colWidthPx: Math.round(unscaledCellW),
    colWidthPct,
    rowHeightPx: Math.round(unscaledCellH),
    tableWidthPct,
    tableRect: {
      left: (tableDomRect.left - paperRect.left) / zoom,
      top: (tableDomRect.top - paperRect.top) / zoom,
      width: unscaledTableW,
      height: tableDomRect.height / zoom,
    },
    cellRect: {
      left: (cellDomRect.left - paperRect.left) / zoom,
      top: (cellDomRect.top - paperRect.top) / zoom,
      width: unscaledCellW,
      height: unscaledCellH,
    },
  };
}

interface WordTableOverlayProps {
  lang: AppLanguage;
  metrics: ActiveTableMetrics | null;
  resizeGuide: TableResizeGuide | null;
  onNudgeColWidth: (deltaPct: number) => void;
  onDeleteCol: () => void;
  onAddRowBelow: () => void;
  onDeleteRow: () => void;
  onDeleteCellShiftLeft: () => void;
  onStartCornerResize: (e: React.MouseEvent) => void;
}

export const WordTableOverlay: React.FC<WordTableOverlayProps> = ({
  lang,
  metrics,
  resizeGuide,
  onNudgeColWidth,
  onDeleteCol,
  onAddRowBelow,
  onDeleteRow,
  onDeleteCellShiftLeft,
  onStartCornerResize,
}) => {
  return (
    <>
      {/* Live Drag Guide Line & Dimension Badge */}
      {resizeGuide && (
        <div className="no-print pointer-events-none absolute inset-0 z-40">
          {resizeGuide.axis === 'row' ? (
            <div
              className="absolute left-0 right-0 border-t-2 border-dashed border-blue-500"
              style={{
                top: `${resizeGuide.posPx}px`,
                left: `${resizeGuide.startPx}px`,
                width: `${resizeGuide.lengthPx}px`,
              }}
            >
              <span className="absolute right-0 -top-6 px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-mono font-bold shadow whitespace-nowrap">
                {resizeGuide.label}
              </span>
            </div>
          ) : (
            <div
              className="absolute border-l-2 border-dashed border-blue-500"
              style={{
                left: `${resizeGuide.posPx}px`,
                top: `${resizeGuide.startPx}px`,
                height: `${resizeGuide.lengthPx}px`,
              }}
            >
              <span className="absolute left-1.5 -top-6 px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-mono font-bold shadow whitespace-nowrap">
                {resizeGuide.label}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Floating Quick Column/Row/Corner Handles around Active Table */}
      {metrics && !resizeGuide && (
        <div className="no-print pointer-events-none absolute inset-0 z-30">
          {/* Active Column Quick Bar right above the active column */}
          <div
            contentEditable={false}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              left: `${Math.max(4, metrics.cellRect.left)}px`,
              top: `${Math.max(4, metrics.tableRect.top - 26)}px`,
            }}
            className="pointer-events-auto absolute flex items-center gap-0.5 px-1 py-0.5 rounded-md bg-slate-900/95 text-white shadow-lg border border-slate-700 text-[10px] whitespace-nowrap"
          >
            <span className="px-1 font-mono text-blue-300 font-semibold">
              C{metrics.colIndex + 1} · {metrics.colWidthPct}%
            </span>
            <button
              type="button"
              onClick={() => onNudgeColWidth(-4)}
              title={lang === 'vi' ? 'Thu hẹp cột (-4%)' : 'Narrow column (-4%)'}
              className="p-0.5 rounded hover:bg-slate-700"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => onNudgeColWidth(4)}
              title={lang === 'vi' ? 'Mở rộng cột (+4%)' : 'Widen column (+4%)'}
              className="p-0.5 rounded hover:bg-slate-700"
            >
              <Plus className="w-3 h-3" />
            </button>
            <span className="w-px h-3 bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={onDeleteCellShiftLeft}
              title={lang === 'vi' ? 'Xóa ô hiện tại (dịch trái)' : 'Delete active cell'}
              className="px-1 py-0.5 rounded hover:bg-amber-600 text-amber-300 hover:text-white font-medium"
            >
              {lang === 'vi' ? 'Xóa ô' : 'Del cell'}
            </button>
            <button
              type="button"
              onClick={onDeleteCol}
              title={lang === 'vi' ? 'Xóa cột này' : 'Delete this column'}
              className="flex items-center gap-0.5 px-1 py-0.5 rounded bg-rose-600/90 hover:bg-rose-600 text-white font-medium"
            >
              <Trash2 className="w-2.5 h-2.5" />
              <span>{lang === 'vi' ? 'Xóa cột' : 'Del col'}</span>
            </button>
          </div>

          {/* Active Row Quick Pill to the left of the active row */}
          <div
            contentEditable={false}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              left: `${Math.max(4, metrics.tableRect.left - 24)}px`,
              top: `${Math.max(4, metrics.cellRect.top + Math.max(0, metrics.cellRect.height / 2 - 18))}px`,
            }}
            className="pointer-events-auto absolute flex flex-col gap-0.5 p-0.5 rounded bg-slate-900/90 text-white shadow border border-slate-700"
          >
            <button
              type="button"
              onClick={onAddRowBelow}
              title={lang === 'vi' ? 'Thêm hàng bên dưới' : 'Insert row below'}
              className="p-0.5 rounded hover:bg-blue-600"
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={onDeleteRow}
              title={lang === 'vi' ? 'Xóa hàng này' : 'Delete this row'}
              className="p-0.5 rounded hover:bg-rose-600 text-rose-300 hover:text-white"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>

          {/* Bottom-Right Table Overall Width Resize Handle (Microsoft Word signature grip) */}
          <div
            contentEditable={false}
            onMouseDown={onStartCornerResize}
            title={
              lang === 'vi'
                ? `Kéo để đổi chiều rộng cả bảng (hiện tại ${metrics.tableWidthPct}%)`
                : `Drag to resize table width (${metrics.tableWidthPct}%)`
            }
            style={{
              left: `${metrics.tableRect.left + metrics.tableRect.width - 5}px`,
              top: `${metrics.tableRect.top + metrics.tableRect.height - 5}px`,
            }}
            className="pointer-events-auto absolute w-3.5 h-3.5 rounded-xs bg-blue-600 border-2 border-white shadow-md cursor-nwse-resize hover:scale-125 transition-transform"
          />
        </div>
      )}
    </>
  );
};

interface WordTableContextMenuProps {
  lang: AppLanguage;
  menu: TableContextMenuState;
  onClose: () => void;
  onAction: (action: string) => void;
}

export const WordTableContextMenu: React.FC<WordTableContextMenuProps> = ({
  lang,
  menu,
  onClose,
  onAction,
}) => {
  const run = (act: string) => {
    onAction(act);
    onClose();
  };

  return (
    <div
      className="no-print fixed inset-0 z-50"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        style={{
          left: `${Math.min(menu.x, window.innerWidth - 235)}px`,
          top: `${Math.min(menu.y, window.innerHeight - 360)}px`,
        }}
        className="fixed w-56 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 text-xs text-slate-800 dark:text-slate-100"
      >
        <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
          {lang === 'vi' ? 'Chỉnh sửa Bảng & Ô' : 'Table & Cell Actions'}
        </div>
        <button type="button" onClick={() => run('addRowAbove')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <ArrowUp className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'vi' ? 'Chèn hàng phía trên' : 'Insert Row Above'}</span>
        </button>
        <button type="button" onClick={() => run('addRowBelow')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <ArrowDown className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'vi' ? 'Chèn hàng phía dưới' : 'Insert Row Below'}</span>
        </button>
        <button type="button" onClick={() => run('addColLeft')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <ArrowLeft className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'vi' ? 'Chèn cột bên trái' : 'Insert Column Left'}</span>
        </button>
        <button type="button" onClick={() => run('addColRight')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'vi' ? 'Chèn cột bên phải' : 'Insert Column Right'}</span>
        </button>

        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

        <button type="button" onClick={() => run('widenCol')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Maximize2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>{lang === 'vi' ? 'Tăng độ rộng cột (+5%)' : 'Widen Column (+5%)'}</span>
        </button>
        <button type="button" onClick={() => run('narrowCol')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Minus className="w-3.5 h-3.5 text-emerald-600" />
          <span>{lang === 'vi' ? 'Giảm độ rộng cột (-5%)' : 'Narrow Column (-5%)'}</span>
        </button>
        <button type="button" onClick={() => run('distributeCols')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Columns className="w-3.5 h-3.5 text-emerald-600" />
          <span>{lang === 'vi' ? 'Chia đều độ rộng các cột' : 'Distribute Columns Evenly'}</span>
        </button>

        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

        <button type="button" onClick={() => run('mergeRight')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Merge className="w-3.5 h-3.5 text-indigo-600" />
          <span>{lang === 'vi' ? 'Gộp ô sang phải' : 'Merge Right'}</span>
        </button>
        <button type="button" onClick={() => run('splitCell')} className="w-full px-3 py-1.5 text-left hover:bg-blue-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <SplitSquareHorizontal className="w-3.5 h-3.5 text-indigo-600" />
          <span>{lang === 'vi' ? 'Tách ô' : 'Split Cell'}</span>
        </button>

        <div className="my-1 border-t border-slate-200 dark:border-slate-800" />

        <button type="button" onClick={() => run('clearCell')} className="w-full px-3 py-1.5 text-left hover:bg-amber-50 dark:hover:bg-slate-800 text-amber-700 dark:text-amber-300 flex items-center gap-2">
          <Eraser className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa nội dung ô' : 'Clear Cell Content'}</span>
        </button>
        <button type="button" onClick={() => run('delCellShiftLeft')} className="w-full px-3 py-1.5 text-left hover:bg-rose-50 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa ô (dịch sang trái)' : 'Delete Cell (Shift Left)'}</span>
        </button>
        <button type="button" onClick={() => run('delCellShiftUp')} className="w-full px-3 py-1.5 text-left hover:bg-rose-50 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400 flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa ô (dịch lên trên)' : 'Delete Cell (Shift Up)'}</span>
        </button>
        <button type="button" onClick={() => run('delRow')} className="w-full px-3 py-1.5 text-left hover:bg-rose-50 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400 flex items-center gap-2 font-medium">
          <Trash2 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa hàng này' : 'Delete Row'}</span>
        </button>
        <button type="button" onClick={() => run('delCol')} className="w-full px-3 py-1.5 text-left hover:bg-rose-50 dark:hover:bg-slate-800 text-rose-600 dark:text-rose-400 flex items-center gap-2 font-medium">
          <Trash2 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa cột này' : 'Delete Column'}</span>
        </button>
        <button type="button" onClick={() => run('delTable')} className="w-full px-3 py-1.5 text-left hover:bg-red-50 dark:hover:bg-red-950/50 text-red-600 dark:text-red-400 flex items-center gap-2 font-bold">
          <Trash2 className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Xóa toàn bộ bảng' : 'Delete Entire Table'}</span>
        </button>
      </div>
    </div>
  );
};
