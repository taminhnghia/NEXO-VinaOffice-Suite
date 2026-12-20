import React, { useMemo, useState } from 'react';

export interface ErpVirtualColumn<T> {
  key: string;
  header: string;
  className?: string;
  headerClassName?: string;
  render: (row: T, index: number) => React.ReactNode;
}

interface ErpVirtualTableProps<T> {
  rows: T[];
  columns: ErpVirtualColumn<T>[];
  rowKey: (row: T, index: number) => string;
  rowHeight?: number;
  maxHeight?: number;
  overscan?: number;
  emptyText?: string;
}

/**
 * Lightweight 60fps virtualized data table for large ERP datasets (SKU, FEFO lots, SO, GL lines).
 * Zero external dependencies; renders only visible rows + overscan buffer.
 */
export function ErpVirtualTable<T>({
  rows,
  columns,
  rowKey,
  rowHeight = 46,
  maxHeight = 440,
  overscan = 6,
  emptyText = 'Không có dữ liệu phù hợp.',
}: ErpVirtualTableProps<T>) {
  const [scrollTop, setScrollTop] = useState(0);

  const { startIdx, endIdx, offsetTop, totalHeight } = useMemo(() => {
    const total = rows.length * rowHeight;
    const visibleCount = Math.ceil(maxHeight / rowHeight);
    const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
    const end = Math.min(rows.length, start + visibleCount + overscan * 2);
    return {
      startIdx: start,
      endIdx: end,
      offsetTop: start * rowHeight,
      totalHeight: total,
    };
  }, [rows.length, rowHeight, maxHeight, scrollTop, overscan]);

  if (rows.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
        {emptyText}
      </div>
    );
  }

  const slice = rows.slice(startIdx, endIdx);

  return (
    <div
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      style={{ maxHeight }}
      className="overflow-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
    >
      <table className="w-full text-left text-xs border-collapse">
        <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 border-b border-slate-200 dark:border-slate-800">
          <tr>
            {columns.map((col) => (
              <th key={col.key} className={`px-3 py-2 font-semibold whitespace-nowrap ${col.headerClassName || ''}`}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {offsetTop > 0 && (
            <tr style={{ height: offsetTop }} aria-hidden="true">
              <td colSpan={columns.length} className="p-0 border-0" />
            </tr>
          )}
          {slice.map((row, i) => {
            const realIndex = startIdx + i;
            return (
              <tr
                key={rowKey(row, realIndex)}
                style={{ height: rowHeight }}
                className="border-b border-slate-100 dark:border-slate-800/80 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
              >
                {columns.map((col) => (
                  <td key={col.key} className={`px-3 py-1.5 align-middle ${col.className || ''}`}>
                    {col.render(row, realIndex)}
                  </td>
                ))}
              </tr>
            );
          })}
          {totalHeight - (endIdx * rowHeight) > 0 && (
            <tr style={{ height: Math.max(0, totalHeight - endIdx * rowHeight) }} aria-hidden="true">
              <td colSpan={columns.length} className="p-0 border-0" />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
