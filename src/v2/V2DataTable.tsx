import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BookmarkPlus,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Download,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { escapeSafeCsvCell } from '../utils/safeSpreadsheet';
import { normalizeVi } from './workspacePreferences';

export interface V2DataTableColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortable?: boolean;
  defaultHidden?: boolean;
  /** Value used for search, sorting, and CSV export */
  accessor: (row: T) => string | number | boolean | null | undefined;
  /** Optional custom cell renderer */
  render?: (row: T) => React.ReactNode;
  /** Optional width class */
  className?: string;
}

export interface V2DataTableFilterOption {
  value: string;
  label: string;
}

export interface V2DataTableFilter<T> {
  id: string;
  label: string;
  options: V2DataTableFilterOption[];
  predicate: (row: T, selectedValue: string) => boolean;
}

interface SavedTableView {
  id: string;
  name: string;
  search: string;
  filters: Record<string, string>;
  hiddenCols: string[];
  sortKey: string | null;
  sortDir: 'asc' | 'desc';
}

export interface V2DataTableProps<T extends { id: string }> {
  tableId: string;
  title?: string;
  rows: T[];
  columns: V2DataTableColumn<T>[];
  filters?: V2DataTableFilter<T>[];
  loading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  searchPlaceholder?: string;
  pageSizeOptions?: number[];
  defaultPageSize?: number;
  primaryAction?: React.ReactNode;
  bulkActions?: (selectedIds: string[], clearSelection: () => void) => React.ReactNode;
  onRowClick?: (row: T) => void;
  exportFilename?: string;
}

/**
 * Universal Enterprise Data Table V2 (MEGA 1060):
 * Flat NEXO styling, diacritic-insensitive search, filters, saved views,
 * sorting, column visibility, selection, pagination, safe CSV export, and responsive mobile cards.
 */
export function V2DataTable<T extends { id: string }>({
  tableId,
  title,
  rows,
  columns,
  filters = [],
  loading = false,
  emptyTitle = 'Chưa có dữ liệu',
  emptyDescription = 'Các bản ghi phù hợp sẽ hiển thị tại đây khi phát sinh giao dịch.',
  searchPlaceholder = 'Tìm kiếm không dấu...',
  pageSizeOptions = [10, 25, 50, 100],
  defaultPageSize = 25,
  primaryAction,
  bulkActions,
  onRowClick,
  exportFilename,
}: V2DataTableProps<T>) {
  const storageKey = `nexo_v2_table_views_${tableId}`;
  const [search, setSearch] = useState('');
  const [activeFilters, setActiveFilters] = useState<Record<string, string>>({});
  const [hiddenCols, setHiddenCols] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden).map((c) => c.key)
  );
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [colsOpen, setColsOpen] = useState(false);
  const [savedViews, setSavedViews] = useState<SavedTableView[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as SavedTableView[]) : [];
    } catch {
      return [];
    }
  });
  const [savingViewName, setSavingViewName] = useState('');
  const [showSaveView, setShowSaveView] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [search, activeFilters, sortKey, sortDir, pageSize]);

  const persistViews = (next: SavedTableView[]) => {
    setSavedViews(next);
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  };

  const visibleColumns = useMemo(
    () => columns.filter((c) => !hiddenCols.includes(c.key)),
    [columns, hiddenCols]
  );

  const filteredRows = useMemo(() => {
    const q = normalizeVi(search);
    return rows.filter((row) => {
      for (const f of filters) {
        const val = activeFilters[f.id];
        if (val && val !== 'all' && !f.predicate(row, val)) {
          return false;
        }
      }
      if (!q) return true;
      return columns.some((c) => {
        const raw = c.accessor(row);
        if (raw === null || raw === undefined) return false;
        return normalizeVi(String(raw)).includes(q);
      });
    });
  }, [rows, filters, activeFilters, search, columns]);

  const sortedRows = useMemo(() => {
    if (!sortKey) return filteredRows;
    const col = columns.find((c) => c.key === sortKey);
    if (!col) return filteredRows;
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...filteredRows].sort((a, b) => {
      const av = col.accessor(a);
      const bv = col.accessor(b);
      if (av === bv) return 0;
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av).localeCompare(String(bv), 'vi') * dir;
    });
  }, [filteredRows, sortKey, sortDir, columns]);

  const totalPages = Math.max(1, Math.ceil(sortedRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [sortedRows, safePage, pageSize]);

  const toggleSort = (key: string) => {
    if (sortKey !== key) {
      setSortKey(key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else {
      setSortKey(null);
    }
  };

  const toggleColumn = (key: string) => {
    setHiddenCols((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : prev.length < columns.length - 1 ? [...prev, key] : prev
    );
  };

  const allPageSelected = pagedRows.length > 0 && pagedRows.every((r) => selectedIds.includes(r.id));
  const toggleSelectAll = () => {
    if (allPageSelected) {
      const pageSet = new Set(pagedRows.map((r) => r.id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pagedRows.map((r) => r.id)])));
    }
  };

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSaveView = () => {
    const name = savingViewName.trim();
    if (!name) return;
    const view: SavedTableView = {
      id: `v_${Date.now()}`,
      name,
      search,
      filters: activeFilters,
      hiddenCols,
      sortKey,
      sortDir,
    };
    persistViews([view, ...savedViews].slice(0, 8));
    setSavingViewName('');
    setShowSaveView(false);
  };

  const applyView = (v: SavedTableView) => {
    setSearch(v.search);
    setActiveFilters(v.filters || {});
    setHiddenCols(v.hiddenCols || []);
    setSortKey(v.sortKey);
    setSortDir(v.sortDir);
  };

  const deleteView = (id: string) => {
    persistViews(savedViews.filter((v) => v.id !== id));
  };

  const handleExportCsv = () => {
    const header = visibleColumns.map((c) => escapeSafeCsvCell(c.label)).join(',');
    const body = sortedRows
      .map((row) => visibleColumns.map((c) => escapeSafeCsvCell(c.accessor(row))).join(','))
      .join('\n');
    const csv = `\uFEFF${header}\n${body}`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFilename || `${tableId}-export.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const resetFilters = () => {
    setSearch('');
    setActiveFilters({});
    setSortKey(null);
  };

  const hasActiveCriteria = Boolean(search) || Object.values(activeFilters).some((v) => v && v !== 'all');

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
      {/* Header Toolbar */}
      <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">{title}</h2>
            )}
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {sortedRows.length.toLocaleString('vi-VN')} / {rows.length.toLocaleString('vi-VN')} dòng
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              title="Xuất CSV an toàn (UTF-8, chống chèn công thức)"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Xuất CSV</span>
            </button>
            <div className="relative">
              <button
                type="button"
                onClick={() => setColsOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cột</span>
              </button>
              {colsOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setColsOpen(false)} />
                  <div className="absolute right-0 mt-1.5 w-52 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg p-2 z-40 space-y-1">
                    {columns.map((c) => {
                      const checked = !hiddenCols.includes(c.key);
                      return (
                        <label
                          key={c.key}
                          className="flex items-center gap-2 px-2 py-1 rounded text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleColumn(c.key)}
                            className="accent-[#0829BE]"
                          />
                          <span className="truncate">{c.label}</span>
                        </label>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowSaveView((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Lưu góc nhìn</span>
            </button>
            {primaryAction}
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FC] dark:bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-[#0F172A] dark:text-white focus:outline-none focus:border-[#087BFA]"
            />
          </div>
          {filters.map((f) => (
            <select
              key={f.id}
              aria-label={f.label}
              value={activeFilters[f.id] || 'all'}
              onChange={(e) => setActiveFilters((prev) => ({ ...prev, [f.id]: e.target.value }))}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs text-[#0F172A] dark:text-white"
            >
              <option value="all">{f.label}: Tất cả</option>
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}
          {hasActiveCriteria && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-[#0829BE] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Xóa lọc
            </button>
          )}
        </div>

        {/* Save View inline bar */}
        {showSaveView && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <input
              type="text"
              value={savingViewName}
              onChange={(e) => setSavingViewName(e.target.value)}
              placeholder="Tên góc nhìn đã lọc (ví dụ: Đơn chờ duyệt)..."
              className="flex-1 min-w-[200px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
            />
            <button
              type="button"
              onClick={handleSaveView}
              className="rounded-lg bg-[#0829BE] px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Lưu
            </button>
          </div>
        )}

        {/* Saved Views Strip */}
        {savedViews.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            {savedViews.map((v) => (
              <div
                key={v.id}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 px-2 py-1 text-[11px] text-slate-700 dark:text-slate-200"
              >
                <button type="button" onClick={() => applyView(v)} className="font-medium hover:text-[#0829BE] cursor-pointer">
                  {v.name}
                </button>
                <button
                  type="button"
                  onClick={() => deleteView(v.id)}
                  aria-label={`Xóa góc nhìn ${v.name}`}
                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Bulk Selection Bar */}
        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#0829BE]/25 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-2 text-xs">
            <span className="font-semibold text-[#0829BE] dark:text-blue-300 tabular-nums">
              Đã chọn {selectedIds.length} mục
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {bulkActions?.(selectedIds, () => setSelectedIds([]))}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-slate-600 dark:text-slate-300 hover:underline cursor-pointer"
              >
                Bỏ chọn
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#F6F8FC] dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="w-10 px-3 py-2.5">
                <input
                  type="checkbox"
                  aria-label="Chọn tất cả dòng trên trang"
                  checked={allPageSelected}
                  onChange={toggleSelectAll}
                  className="accent-[#0829BE]"
                />
              </th>
              {visibleColumns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    className={`px-3 py-2.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 whitespace-nowrap ${
                      col.align === 'right' ? 'text-right' : col.align === 'center' ? 'text-center' : 'text-left'
                    } ${col.className || ''}`}
                  >
                    {col.sortable !== false ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(col.key)}
                        className="inline-flex items-center gap-1 hover:text-[#0829BE] dark:hover:text-blue-400 cursor-pointer"
                      >
                        <span>{col.label}</span>
                        {isSorted ? (
                          sortDir === 'asc' ? (
                            <ArrowUp className="w-3 h-3" />
                          ) : (
                            <ArrowDown className="w-3 h-3" />
                          )
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-300" />
                        )}
                      </button>
                    ) : (
                      col.label
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={visibleColumns.length + 1} className="px-4 py-10 text-center text-xs text-slate-500">
                  Đang tải dữ liệu...
                </td>
              </tr>
            ) : pagedRows.length === 0 ? (
              <tr>
                <td colSpan={visibleColumns.length + 1} className="px-4 py-12 text-center">
                  <div className="text-sm font-semibold text-[#0F172A] dark:text-white">{emptyTitle}</div>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{emptyDescription}</p>
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row)}
                  className={`hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors ${
                    onRowClick ? 'cursor-pointer' : ''
                  }`}
                >
                  <td
                    className="px-3 py-2.5"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Chọn dòng ${row.id}`}
                      checked={selectedIds.includes(row.id)}
                      onChange={() => toggleSelectRow(row.id)}
                      className="accent-[#0829BE]"
                    />
                  </td>
                  {visibleColumns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-3 py-2.5 text-xs text-[#0F172A] dark:text-slate-100 ${
                        col.align === 'right'
                          ? 'text-right tabular-nums'
                          : col.align === 'center'
                            ? 'text-center'
                            : 'text-left'
                      }`}
                    >
                      {col.render ? col.render(row) : String(col.accessor(row) ?? '—')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Responsive Card View */}
      <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
        {loading ? (
          <div className="p-6 text-center text-xs text-slate-500">Đang tải dữ liệu...</div>
        ) : pagedRows.length === 0 ? (
          <div className="p-8 text-center">
            <div className="text-sm font-semibold text-[#0F172A] dark:text-white">{emptyTitle}</div>
            <p className="mt-1 text-xs text-slate-500">{emptyDescription}</p>
          </div>
        ) : (
          pagedRows.map((row) => (
            <div
              key={row.id}
              onClick={() => onRowClick?.(row)}
              className="p-3.5 space-y-1.5 hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              {visibleColumns.slice(0, 5).map((col, idx) => (
                <div key={col.key} className="flex items-start justify-between gap-2 text-xs">
                  <span className="text-slate-500 dark:text-slate-400 shrink-0">{col.label}</span>
                  <span
                    className={`text-right ${idx === 0 ? 'font-semibold text-[#0F172A] dark:text-white' : 'text-slate-700 dark:text-slate-200'} ${
                      col.align === 'right' ? 'tabular-nums' : ''
                    }`}
                  >
                    {col.render ? col.render(row) : String(col.accessor(row) ?? '—')}
                  </span>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      {/* Pagination Footer */}
      <div className="px-3 sm:px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span>Hiển thị</span>
          <select
            aria-label="Số dòng mỗi trang"
            value={pageSize}
            onChange={(e) => setPageSize(Number(e.target.value))}
            className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs tabular-nums"
          >
            {pageSizeOptions.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <span className="tabular-nums">dòng / trang</span>
        </div>
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            Trang {safePage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            aria-label="Trang trước"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="w-7 h-7 flex items-center justify-center rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40 cursor-pointer"
            aria-label="Trang sau"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
