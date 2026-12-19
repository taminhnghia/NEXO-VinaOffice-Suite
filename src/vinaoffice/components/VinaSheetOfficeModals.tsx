import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownAZ,
  ArrowLeft,
  ArrowRight,
  ArrowUpZA,
  BookOpen,
  Clipboard,
  ClipboardPaste,
  Columns,
  Combine,
  Copy,
  CopyPlus,
  Eraser,
  ExternalLink,
  EyeOff,
  Filter,
  Link2,
  Lock,
  Paintbrush,
  Pin,
  Plus,
  Printer,
  Rows3,
  Scissors,
  Search,
  StickyNote,
  Tag,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelSheet } from '../types';
import {
  colIndexToLetter,
  EXCEL_FUNCTION_CATALOG,
  type FormulaCategory,
} from '../utils/formulaEngine';

export interface MultiSortRule {
  col: string;
  dir: 'asc' | 'desc';
}

export const SHEET_TAB_COLORS: { labelVi: string; labelEn: string; value: string }[] = [
  { labelVi: 'Mặc định', labelEn: 'Default', value: '' },
  { labelVi: 'Ngọc lục bảo', labelEn: 'Emerald', value: '#059669' },
  { labelVi: 'Xanh dương', labelEn: 'Blue', value: '#2563eb' },
  { labelVi: 'Tím', labelEn: 'Violet', value: '#7c3aed' },
  { labelVi: 'Cam', labelEn: 'Orange', value: '#ea580c' },
  { labelVi: 'Đỏ', labelEn: 'Red', value: '#dc2626' },
  { labelVi: 'Vàng', labelEn: 'Amber', value: '#d97706' },
  { labelVi: 'Xám đậm', labelEn: 'Slate', value: '#475569' },
];

export const CELL_STYLE_PRESETS: {
  id: string;
  labelVi: string;
  labelEn: string;
  previewBg: string;
  previewColor: string;
  style: Partial<CellStyle>;
}[] = [
  {
    id: 'title',
    labelVi: 'Tiêu đề chính',
    labelEn: 'Title',
    previewBg: '#0f764a',
    previewColor: '#ffffff',
    style: { bold: true, fontSize: 15, bg: '#0f764a', color: '#ffffff', align: 'center', border: 'all' },
  },
  {
    id: 'header',
    labelVi: 'Tiêu đề cột',
    labelEn: 'Header',
    previewBg: '#ecfdf5',
    previewColor: '#065f46',
    style: { bold: true, fontSize: 12, bg: '#ecfdf5', color: '#065f46', align: 'center', border: 'bottom' },
  },
  {
    id: 'total',
    labelVi: 'Hàng Tổng cộng',
    labelEn: 'Total Row',
    previewBg: '#eff6ff',
    previewColor: '#1e3a8a',
    style: { bold: true, bg: '#eff6ff', color: '#1e3a8a', border: 'thick' },
  },
  {
    id: 'good',
    labelVi: 'Đạt / Tốt',
    labelEn: 'Good',
    previewBg: '#dcfce7',
    previewColor: '#166534',
    style: { bold: true, bg: '#dcfce7', color: '#166534' },
  },
  {
    id: 'warn',
    labelVi: 'Cảnh báo',
    labelEn: 'Warning',
    previewBg: '#fef3c7',
    previewColor: '#92400e',
    style: { bold: true, bg: '#fef3c7', color: '#92400e' },
  },
  {
    id: 'bad',
    labelVi: 'Lỗi / Vượt mức',
    labelEn: 'Alert',
    previewBg: '#fee2e2',
    previewColor: '#991b1b',
    style: { bold: true, bg: '#fee2e2', color: '#991b1b' },
  },
  {
    id: 'note',
    labelVi: 'Ghi chú mềm',
    labelEn: 'Note',
    previewBg: '#f8fafc',
    previewColor: '#475569',
    style: { italic: true, bg: '#f8fafc', color: '#475569', border: 'all' },
  },
];

/* -------------------------------------------------------------------------- */
/* 1. Cell / Row / Column Right-Click Context Menu                            */
/* -------------------------------------------------------------------------- */

interface SheetContextMenuProps {
  x: number;
  y: number;
  lang: AppLanguage;
  targetCell: string;
  selectionLabel: string;
  hasInternalClipboard: boolean;
  isUnlocked: boolean;
  onClose: () => void;
  onCut: () => void;
  onCopy: () => void;
  onPaste: (mode: 'all' | 'values' | 'formats' | 'transpose') => void;
  onInsertRow: () => void;
  onDeleteRow: () => void;
  onInsertCol: () => void;
  onDeleteCol: () => void;
  onClear: (mode: 'contents' | 'formats' | 'all') => void;
  onToggleMerge: () => void;
  onOpenNote: () => void;
  onOpenHyperlink: () => void;
  onSort: (dir: 'asc' | 'desc') => void;
  onAutoFitCol: () => void;
  onOpenCellSize: () => void;
  onToggleUnlock: () => void;
  onQuickFormat?: (patch: Partial<CellStyle>) => void;
  onFilterByValue?: () => void;
  onFreezeAtCell?: () => void;
  onApplyStatusChips?: () => void;
  targetCellValue?: string;
}

export const SheetContextMenu: React.FC<SheetContextMenuProps> = ({
  x,
  y,
  lang,
  targetCell,
  selectionLabel,
  hasInternalClipboard,
  isUnlocked,
  onClose,
  onCut,
  onCopy,
  onPaste,
  onInsertRow,
  onDeleteRow,
  onInsertCol,
  onDeleteCol,
  onClear,
  onToggleMerge,
  onOpenNote,
  onOpenHyperlink,
  onSort,
  onAutoFitCol,
  onOpenCellSize,
  onToggleUnlock,
  onQuickFormat,
  onFilterByValue,
  onFreezeAtCell,
  onApplyStatusChips,
  targetCellValue,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const left = Math.min(x, window.innerWidth - 260);
  const top = Math.min(y, window.innerHeight - 520);

  const run = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      style={{ left: Math.max(8, left), top: Math.max(8, top) }}
      className="fixed z-[130] w-[252px] max-h-[85vh] overflow-y-auto rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl py-1 text-xs text-slate-700 dark:text-slate-200 select-none"
    >
      {/* Classic Compact Top Header & Icon Bar */}
      <div className="px-2.5 py-1 text-[10.5px] font-mono text-slate-400 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <span className="font-semibold text-slate-600 dark:text-slate-300">{selectionLabel}</span>
        <span>{lang === 'vi' ? 'Thao tác nhanh' : 'Quick Actions'}</span>
      </div>
      <div className="grid grid-cols-6 gap-0.5 px-1.5 py-1 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
        <button type="button" onClick={() => run(onCut)} title="Cắt (Ctrl+X)" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center"><Scissors className="w-3.5 h-3.5" /></button>
        <button type="button" onClick={() => run(onCopy)} title="Sao chép (Ctrl+C)" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center"><Copy className="w-3.5 h-3.5" /></button>
        <button type="button" disabled={!hasInternalClipboard} onClick={() => run(() => onPaste('all'))} title="Dán (Ctrl+V)" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center disabled:opacity-35"><Clipboard className="w-3.5 h-3.5 text-emerald-600" /></button>
        <button type="button" disabled={!hasInternalClipboard} onClick={() => run(() => onPaste('values'))} title="Chỉ dán giá trị" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center disabled:opacity-35"><ClipboardPaste className="w-3.5 h-3.5 text-blue-600" /></button>
        <button type="button" onClick={() => run(() => onClear('formats'))} title="Xóa định dạng" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center"><Eraser className="w-3.5 h-3.5 text-amber-600" /></button>
        <button type="button" onClick={() => run(onToggleMerge)} title="Gộp / Bỏ gộp ô" className="p-1.5 rounded hover:bg-emerald-100/80 dark:hover:bg-slate-700 flex items-center justify-center"><Combine className="w-3.5 h-3.5 text-emerald-700" /></button>
      </div>

      {/* Quick Inline Format Row */}
      {onQuickFormat && (
        <div className="flex items-center justify-between gap-1 px-2 py-1 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-0.5">
            <button type="button" onClick={() => run(() => onQuickFormat({ bold: true }))} title="In đậm" className="px-1.5 py-0.5 rounded font-bold hover:bg-slate-100 dark:hover:bg-slate-800">B</button>
            <button type="button" onClick={() => run(() => onQuickFormat({ format: 'vnd', align: 'right' }))} title="Tiền tệ VNĐ" className="px-1.5 py-0.5 rounded font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">₫</button>
            <button type="button" onClick={() => run(() => onQuickFormat({ format: 'percent', align: 'right' }))} title="Phần trăm" className="px-1.5 py-0.5 rounded font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">%</button>
            <button type="button" onClick={() => run(() => onQuickFormat({ format: 'number', align: 'right' }))} title="Số 1.000,00" className="px-1.5 py-0.5 rounded font-mono text-[10.5px] font-semibold hover:bg-slate-100 dark:hover:bg-slate-800">0.0</button>
          </div>
          <div className="flex items-center gap-1">
            {[
              { bg: undefined, label: 'Không màu', border: '#cbd5e1', css: '#ffffff' },
              { bg: '#dcfce7', label: 'Xanh lá', border: '#86efac', css: '#dcfce7' },
              { bg: '#fef3c7', label: 'Vàng nhạt', border: '#fcd34d', css: '#fef3c7' },
              { bg: '#fee2e2', label: 'Đỏ nhạt', border: '#fca5a5', css: '#fee2e2' },
            ].map((sw) => (
              <button
                key={sw.label}
                type="button"
                title={sw.label}
                onClick={() => run(() => onQuickFormat({ bg: sw.bg }))}
                className="w-4 h-4 rounded-xs border hover:scale-110 transition-transform"
                style={{ backgroundColor: sw.css, borderColor: sw.border }}
              />
            ))}
          </div>
        </div>
      )}

      {/* Priority Classic Structure & Smart Actions */}
      <button type="button" onClick={() => run(onInsertRow)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <Rows3 className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'vi' ? 'Chèn 1 hàng ở trên' : 'Insert Row Above'}
      </button>
      <button type="button" onClick={() => run(onInsertCol)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <Columns className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'vi' ? 'Chèn 1 cột bên trái' : 'Insert Column Left'}
      </button>
      <button type="button" onClick={() => run(onDeleteRow)} className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-2">
        <Trash2 className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Xóa hàng hiện tại' : 'Delete Row'}
      </button>
      <button type="button" onClick={() => run(onDeleteCol)} className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center gap-2">
        <Trash2 className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Xóa cột hiện tại' : 'Delete Column'}
      </button>

      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

      {onFilterByValue && (
        <button type="button" onClick={() => run(onFilterByValue)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-amber-600" />
          <span className="truncate">
            {lang === 'vi'
              ? `Lọc theo giá trị${targetCellValue ? `: "${targetCellValue.slice(0, 14)}"` : ' ô này'}`
              : `Filter by value${targetCellValue ? `: "${targetCellValue.slice(0, 14)}"` : ''}`}
          </span>
        </button>
      )}
      {onFreezeAtCell && (
        <button type="button" onClick={() => run(onFreezeAtCell)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Pin className="w-3.5 h-3.5 text-[#0f764a]" /> {lang === 'vi' ? `Cố định khung tại ô ${targetCell}` : `Freeze Panes at ${targetCell}`}
        </button>
      )}
      {onApplyStatusChips && (
        <button type="button" onClick={() => run(onApplyStatusChips)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
          <Tag className="w-3.5 h-3.5 text-blue-600" /> {lang === 'vi' ? 'Gắn nhãn trạng thái màu' : 'Apply Status Chips'}
        </button>
      )}

      <div className="flex items-center px-2 gap-1 py-1 border-b border-slate-100 dark:border-slate-800">
        <button type="button" onClick={() => run(() => onSort('asc'))} className="flex-1 py-1 px-2 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 font-medium">
          <ArrowDownAZ className="w-3.5 h-3.5 text-emerald-600" /> A→Z
        </button>
        <button type="button" onClick={() => run(() => onSort('desc'))} className="flex-1 py-1 px-2 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1 font-medium">
          <ArrowUpZA className="w-3.5 h-3.5 text-emerald-600" /> Z→A
        </button>
        <button type="button" onClick={() => run(onAutoFitCol)} className="flex-1 py-1 px-2 rounded hover:bg-emerald-50 dark:hover:bg-slate-800 text-[11px] font-medium">
          AutoFit
        </button>
      </div>

      {/* Paste Special, Clear & Extra */}
      <button
        type="button"
        disabled={!hasInternalClipboard}
        onClick={() => run(() => onPaste('formats'))}
        className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 disabled:opacity-40"
      >
        <Paintbrush className="w-3.5 h-3.5 text-amber-600" /> {lang === 'vi' ? 'Dán chỉ định dạng' : 'Paste Formats'}
      </button>
      <button
        type="button"
        disabled={!hasInternalClipboard}
        onClick={() => run(() => onPaste('transpose'))}
        className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2 disabled:opacity-40"
      >
        <Columns className="w-3.5 h-3.5 text-violet-600" /> {lang === 'vi' ? 'Dán chuyển vị (Hàng ↔ Cột)' : 'Paste Transpose'}
      </button>
      <button type="button" onClick={() => run(() => onClear('contents'))} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center justify-between">
        <span className="flex items-center gap-2"><Eraser className="w-3.5 h-3.5 text-slate-500" /> {lang === 'vi' ? 'Xóa nội dung ô' : 'Clear Contents'}</span>
        <span className="text-[10px] font-mono text-slate-400">Del</span>
      </button>
      <button type="button" onClick={() => run(onOpenHyperlink)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <Link2 className="w-3.5 h-3.5 text-blue-600" /> {lang === 'vi' ? 'Chèn / Sửa Liên kết' : 'Hyperlink'}
      </button>
      <button type="button" onClick={() => run(onOpenNote)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <StickyNote className="w-3.5 h-3.5 text-amber-500" /> {lang === 'vi' ? `Ghi chú ô ${targetCell}` : `Note (${targetCell})`}
      </button>
      <button type="button" onClick={() => run(onOpenCellSize)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <Columns className="w-3.5 h-3.5 text-slate-500" /> {lang === 'vi' ? 'Kích thước cột / hàng...' : 'Row/Col Size...'}
      </button>
      <button type="button" onClick={() => run(onToggleUnlock)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        {isUnlocked ? <Lock className="w-3.5 h-3.5 text-amber-600" /> : <Unlock className="w-3.5 h-3.5 text-emerald-600" />}
        {isUnlocked
          ? lang === 'vi' ? 'Khóa lại ô khi bảo vệ Sheet' : 'Lock on Protect'
          : lang === 'vi' ? 'Cho phép sửa khi khóa Sheet' : 'Allow edit when protected'}
      </button>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Sheet Tab Right-Click Context Menu                                      */
/* -------------------------------------------------------------------------- */

interface SheetTabContextMenuProps {
  x: number;
  y: number;
  lang: AppLanguage;
  sheet: ExcelSheet;
  canMoveLeft: boolean;
  canMoveRight: boolean;
  canDelete: boolean;
  canHide?: boolean;
  onClose: () => void;
  onRename: () => void;
  onDuplicate: () => void;
  onMove: (dir: -1 | 1) => void;
  onSetTabColor: (color: string) => void;
  onToggleProtect: () => void;
  onHide?: () => void;
  onDelete: () => void;
}

export const SheetTabContextMenu: React.FC<SheetTabContextMenuProps> = ({
  x,
  y,
  lang,
  sheet,
  canMoveLeft,
  canMoveRight,
  canDelete,
  canHide,
  onClose,
  onRename,
  onDuplicate,
  onMove,
  onSetTabColor,
  onToggleProtect,
  onHide,
  onDelete,
}) => {
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener('mousedown', onDown);
    return () => window.removeEventListener('mousedown', onDown);
  }, [onClose]);

  const left = Math.min(x, window.innerWidth - 230);
  const top = Math.max(8, Math.min(y - 240, window.innerHeight - 280));

  const run = (fn: () => void) => {
    fn();
    onClose();
  };

  return (
    <div
      ref={ref}
      style={{ left: Math.max(8, left), top }}
      className="fixed z-50 w-56 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1.5 text-xs text-slate-700 dark:text-slate-200 select-none"
    >
      <div className="px-3 py-1 font-semibold text-slate-900 dark:text-slate-100 border-b border-slate-100 dark:border-slate-800 truncate">
        {sheet.name}
      </div>
      <button type="button" onClick={() => run(onRename)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 text-left">
        {lang === 'vi' ? 'Đổi tên trang tính' : 'Rename Sheet'}
      </button>
      <button type="button" onClick={() => run(onDuplicate)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        <CopyPlus className="w-3.5 h-3.5 text-emerald-600" /> {lang === 'vi' ? 'Nhân bản trang tính' : 'Duplicate Sheet'}
      </button>
      <div className="flex items-center px-2 py-1 gap-1">
        <button
          type="button"
          disabled={!canMoveLeft}
          onClick={() => run(() => onMove(-1))}
          className="flex-1 py-1 px-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 flex items-center justify-center gap-1"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Sang trái' : 'Left'}
        </button>
        <button
          type="button"
          disabled={!canMoveRight}
          onClick={() => run(() => onMove(1))}
          className="flex-1 py-1 px-2 rounded hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 flex items-center justify-center gap-1"
        >
          {lang === 'vi' ? 'Sang phải' : 'Right'} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3 py-1.5 border-t border-slate-100 dark:border-slate-800">
        <div className="text-[11px] text-slate-400 mb-1.5">{lang === 'vi' ? 'Màu thẻ trang tính' : 'Tab Color'}</div>
        <div className="flex items-center gap-1.5 flex-wrap">
          {SHEET_TAB_COLORS.map((c) => (
            <button
              key={c.value || 'none'}
              type="button"
              onClick={() => run(() => onSetTabColor(c.value))}
              title={lang === 'vi' ? c.labelVi : c.labelEn}
              className={`w-5 h-5 rounded-full border ${
                (sheet.tabColor || '') === c.value ? 'ring-2 ring-emerald-500 ring-offset-1' : 'border-slate-300 dark:border-slate-600'
              }`}
              style={{ backgroundColor: c.value || '#e2e8f0' }}
            />
          ))}
        </div>
      </div>

      <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
      <button type="button" onClick={() => run(onToggleProtect)} className="w-full px-3 py-1.5 hover:bg-emerald-50 dark:hover:bg-slate-800 flex items-center gap-2">
        {sheet.protected ? <Unlock className="w-3.5 h-3.5 text-amber-600" /> : <Lock className="w-3.5 h-3.5 text-slate-500" />}
        {sheet.protected ? (lang === 'vi' ? 'Mở khóa trang tính' : 'Unprotect Sheet') : lang === 'vi' ? 'Khóa bảo vệ công thức' : 'Protect Formulas'}
      </button>
      {canHide && onHide && (
        <button type="button" onClick={() => run(onHide)} className="w-full px-3 py-1.5 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300 flex items-center gap-2">
          <EyeOff className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Ẩn trang tính này' : 'Hide Sheet'}
        </button>
      )}
      {canDelete && (
        <button type="button" onClick={() => run(onDelete)} className="w-full px-3 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 flex items-center gap-2">
          <Trash2 className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Xóa trang tính' : 'Delete Sheet'}
        </button>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Multi-Level Sort Modal                                                  */
/* -------------------------------------------------------------------------- */

interface MultiSortModalProps {
  lang: AppLanguage;
  colsCount: number;
  sheet: ExcelSheet;
  onApply: (rules: MultiSortRule[], hasHeader: boolean) => void;
  onClose: () => void;
}

export const MultiSortModal: React.FC<MultiSortModalProps> = ({
  lang,
  colsCount,
  sheet,
  onApply,
  onClose,
}) => {
  const [hasHeader, setHasHeader] = useState(true);
  const [rules, setRules] = useState<MultiSortRule[]>([
    { col: 'A', dir: 'asc' },
    { col: 'B', dir: 'desc' },
  ]);

  const colOptions = useMemo(() => {
    return Array.from({ length: colsCount }, (_, i) => {
      const letter = colIndexToLetter(i);
      const h = (sheet.cells[`${letter}1`] || '').trim();
      return { letter, label: h ? `${letter} — ${h.slice(0, 24)}` : `${lang === 'vi' ? 'Cột' : 'Column'} ${letter}` };
    });
  }, [colsCount, sheet.cells, lang]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <ArrowDownAZ className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'vi' ? 'Sắp xếp nâng cao nhiều cột (Multi-Level Sort)' : 'Multi-Level Sort'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={hasHeader}
              onChange={(e) => setHasHeader(e.target.checked)}
              className="accent-emerald-600 w-4 h-4"
            />
            <span>{lang === 'vi' ? 'Dữ liệu có dòng tiêu đề (giữ cố định Hàng 1)' : 'Data has header row (keep Row 1)'}</span>
          </label>

          <div className="space-y-2.5">
            {rules.map((r, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <span className="w-24 text-[11px] font-semibold text-slate-500 shrink-0">
                  {idx === 0
                    ? lang === 'vi' ? 'Sắp xếp theo:' : 'Sort by:'
                    : lang === 'vi' ? 'Sau đó theo:' : 'Then by:'}
                </span>
                <select
                  value={r.col}
                  onChange={(e) =>
                    setRules((prev) => prev.map((it, i) => (i === idx ? { ...it, col: e.target.value } : it)))
                  }
                  className="flex-1 h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  {colOptions.map((c) => (
                    <option key={c.letter} value={c.letter}>{c.label}</option>
                  ))}
                </select>
                <select
                  value={r.dir}
                  onChange={(e) =>
                    setRules((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, dir: e.target.value as 'asc' | 'desc' } : it))
                    )
                  }
                  className="w-36 h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="asc">{lang === 'vi' ? 'Tăng dần (A → Z)' : 'Ascending (A → Z)'}</option>
                  <option value="desc">{lang === 'vi' ? 'Giảm dần (Z → A)' : 'Descending (Z → A)'}</option>
                </select>
                {rules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setRules((prev) => prev.filter((_, i) => i !== idx))}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>

          {rules.length < 4 && (
            <button
              type="button"
              onClick={() => setRules((prev) => [...prev, { col: colIndexToLetter(Math.min(colsCount - 1, prev.length)), dir: 'asc' }])}
              className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
            >
              <Plus className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Thêm cấp sắp xếp' : 'Add sort level'}
            </button>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">
            {lang === 'vi' ? 'Hủy' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(rules, hasHeader);
              onClose();
            }}
            className="px-4 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold"
          >
            {lang === 'vi' ? 'Áp dụng sắp xếp' : 'Apply Sort'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Cell Hyperlink Modal                                                    */
/* -------------------------------------------------------------------------- */

interface CellHyperlinkModalProps {
  lang: AppLanguage;
  cellKey: string;
  initialUrl: string;
  initialText: string;
  onSave: (url: string, displayText: string) => void;
  onRemove: () => void;
  onClose: () => void;
}

export const CellHyperlinkModal: React.FC<CellHyperlinkModalProps> = ({
  lang,
  cellKey,
  initialUrl,
  initialText,
  onSave,
  onRemove,
  onClose,
}) => {
  const [url, setUrl] = useState(initialUrl || 'https://');
  const [label, setLabel] = useState(initialText);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Link2 className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'vi' ? `Chèn Liên kết (Hyperlink) tại ô ${cellKey}` : `Insert Hyperlink (${cellKey})`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {lang === 'vi' ? 'Văn bản hiển thị trong ô' : 'Display Text'}
            </label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder={lang === 'vi' ? 'VD: Xem hóa đơn gốc' : 'e.g. Open Invoice'}
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {lang === 'vi' ? 'Địa chỉ liên kết (URL)' : 'Target URL'}
            </label>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono"
            />
          </div>
          {initialUrl && (
            <a
              href={initialUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-blue-600 hover:underline font-medium"
            >
              <ExternalLink className="w-3.5 h-3.5" /> {lang === 'vi' ? 'Mở liên kết hiện tại' : 'Open current link'}
            </a>
          )}
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          {initialUrl ? (
            <button
              type="button"
              onClick={() => {
                onRemove();
                onClose();
              }}
              className="px-3 py-1.5 rounded-md text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
            >
              {lang === 'vi' ? 'Xóa liên kết' : 'Remove Link'}
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200">
              {lang === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="button"
              onClick={() => {
                const clean = url.trim();
                if (!clean || clean === 'https://') return;
                const finalUrl = /^https?:\/\//i.test(clean) || /^mailto:/i.test(clean) ? clean : `https://${clean}`;
                onSave(finalUrl, label.trim() || finalUrl);
                onClose();
              }}
              className="px-4 py-1.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {lang === 'vi' ? 'Lưu liên kết' : 'Save Link'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Categorized 100+ Functions Library & Cross-Sheet Formula Builder        */
/* -------------------------------------------------------------------------- */

interface FormulaCatalogDrawerProps {
  lang: AppLanguage;
  anchorCell: string;
  sheets: ExcelSheet[];
  activeSheetId: string;
  onInsertFormula: (formula: string) => void;
  onClose: () => void;
}

const CAT_LABELS: { id: 'all' | FormulaCategory; vi: string; en: string }[] = [
  { id: 'all', vi: 'Tất cả (100+)', en: 'All (100+)' },
  { id: 'vn', vi: 'Việt Nam Pro', en: 'VN Pro' },
  { id: 'math', vi: 'Toán học', en: 'Math' },
  { id: 'stats', vi: 'Thống kê', en: 'Stats' },
  { id: 'lookup', vi: 'Tra cứu', en: 'Lookup' },
  { id: 'logic', vi: 'Logic', en: 'Logic' },
  { id: 'text', vi: 'Văn bản', en: 'Text' },
  { id: 'finance', vi: 'Tài chính', en: 'Finance' },
  { id: 'date', vi: 'Ngày giờ', en: 'Date' },
];

export const FormulaCatalogPanel: React.FC<FormulaCatalogDrawerProps> = ({
  lang,
  anchorCell,
  sheets,
  activeSheetId,
  onInsertFormula,
  onClose,
}) => {
  const [cat, setCat] = useState<'all' | FormulaCategory>('all');
  const [query, setQuery] = useState('');
  const otherSheets = sheets.filter((s) => s.id !== activeSheetId);
  const [linkSheetName, setLinkSheetName] = useState(otherSheets[0]?.name || sheets[0]?.name || 'Sheet 1');
  const [linkFn, setLinkFn] = useState<'DIRECT' | 'SUM' | 'AVERAGE' | 'MAX' | 'COUNT'>('SUM');
  const [linkRange, setLinkRange] = useState('B2:B10');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXCEL_FUNCTION_CATALOG.filter((fn) => {
      if (cat !== 'all' && fn.category !== cat) return false;
      if (!q) return true;
      return (
        fn.name.toLowerCase().includes(q) ||
        fn.descVi.toLowerCase().includes(q) ||
        fn.syntax.toLowerCase().includes(q)
      );
    });
  }, [cat, query]);

  const buildCrossSheetFormula = () => {
    const safeName = /\s/.test(linkSheetName) ? `'${linkSheetName}'` : linkSheetName;
    const target = `${safeName}!${linkRange.trim().toUpperCase() || 'A1'}`;
    return linkFn === 'DIRECT' ? `=${target.split(':')[0]}` : `=${linkFn}(${target})`;
  };

  return (
    <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 space-y-2.5 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
            {lang === 'vi' ? 'Thư viện 100+ Hàm VinaSheet — chèn vào ô ' : '100+ Formula Library — insert into '}
            <span className="font-mono text-emerald-600">{anchorCell}</span>
          </span>
        </div>
        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm hàm (VD: XLOOKUP, DOCSO, IRR...)' : 'Search functions...'}
              className="h-7 pl-8 pr-3 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 w-60 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Category tabs + Cross-Sheet Builder */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1 flex-wrap">
          {CAT_LABELS.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors ${
                cat === c.id
                  ? 'bg-[#0f764a] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
              }`}
            >
              {lang === 'vi' ? c.vi : c.en}
            </button>
          ))}
        </div>

        {/* Cross-Sheet Formula Helper */}
        {sheets.length > 1 && (
          <div className="flex items-center gap-1.5 text-[11px] bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-md px-2 py-1">
            <span className="font-semibold text-emerald-800 dark:text-emerald-300 whitespace-nowrap">
              {lang === 'vi' ? 'Liên kết Sheet:' : 'Cross-Sheet:'}
            </span>
            <select
              value={linkFn}
              onChange={(e) => setLinkFn(e.target.value as 'DIRECT' | 'SUM' | 'AVERAGE' | 'MAX' | 'COUNT')}
              className="px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
            >
              <option value="SUM">SUM</option>
              <option value="AVERAGE">AVERAGE</option>
              <option value="MAX">MAX</option>
              <option value="COUNT">COUNT</option>
              <option value="DIRECT">{lang === 'vi' ? 'Lấy trực tiếp' : 'Direct Cell'}</option>
            </select>
            <select
              value={linkSheetName}
              onChange={(e) => setLinkSheetName(e.target.value)}
              className="px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 max-w-[120px] text-[11px]"
            >
              {sheets.map((s) => (
                <option key={s.id} value={s.name}>{s.name}</option>
              ))}
            </select>
            <input
              value={linkRange}
              onChange={(e) => setLinkRange(e.target.value)}
              className="w-16 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 font-mono text-[11px]"
              placeholder="B2:B10"
            />
            <button
              type="button"
              onClick={() => onInsertFormula(buildCrossSheetFormula())}
              className="px-2 py-0.5 rounded bg-[#0f764a] hover:bg-[#0b5c39] text-white font-semibold whitespace-nowrap"
            >
              {lang === 'vi' ? 'Chèn' : 'Insert'}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1">
        {filtered.map((fn) => (
          <button
            key={fn.name}
            type="button"
            onClick={() => onInsertFormula(fn.syntax)}
            className="text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-400 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 transition-colors"
          >
            <div className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">{fn.name}</div>
            <div className="text-[11px] font-mono text-slate-500 truncate">{fn.syntax}</div>
            <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">{fn.descVi}</div>
          </button>
        ))}
        {filtered.length === 0 && (
          <div className="col-span-full py-6 text-center text-xs text-slate-400">
            {lang === 'vi' ? 'Không tìm thấy hàm phù hợp.' : 'No matching function.'}
          </div>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Page Setup Modal (Print Area, Margins, Header/Footer, Repeat Row 1)     */
/* -------------------------------------------------------------------------- */

interface PageSetupModalProps {
  lang: AppLanguage;
  sheet: ExcelSheet;
  selectionLabel: string;
  orientation: 'landscape' | 'portrait';
  paperSize: 'a4' | 'a3';
  showGridlines: boolean;
  onChangeOrientation: (o: 'landscape' | 'portrait') => void;
  onChangePaperSize: (p: 'a4' | 'a3') => void;
  onToggleGridlines: () => void;
  onSavePageConfig: (patch: Partial<ExcelSheet>) => void;
  onOpenPrintPreview: () => void;
  onClose: () => void;
}

export const PageSetupModal: React.FC<PageSetupModalProps> = ({
  lang,
  sheet,
  selectionLabel,
  orientation,
  paperSize,
  showGridlines,
  onChangeOrientation,
  onChangePaperSize,
  onToggleGridlines,
  onSavePageConfig,
  onOpenPrintPreview,
  onClose,
}) => {
  const [printArea, setPrintArea] = useState(sheet.printArea || '');
  const [printHeader, setPrintHeader] = useState(sheet.printHeader || '');
  const [printFooter, setPrintFooter] = useState(sheet.printFooter || 'Trang &[Page] · VinaSheet');
  const [printMargins, setPrintMargins] = useState<'normal' | 'narrow' | 'wide'>(sheet.printMargins || 'normal');
  const [repeatRow1, setRepeatRow1] = useState(sheet.repeatRow1OnPrint !== false);

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {lang === 'vi' ? 'Thiết lập Trang in (Page Setup)' : 'Page Setup'}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'vi' ? 'Hướng giấy' : 'Orientation'}
              </label>
              <select
                value={orientation}
                onChange={(e) => onChangeOrientation(e.target.value as 'landscape' | 'portrait')}
                className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="landscape">{lang === 'vi' ? 'Ngang (Landscape)' : 'Landscape'}</option>
                <option value="portrait">{lang === 'vi' ? 'Dọc (Portrait)' : 'Portrait'}</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'vi' ? 'Khổ giấy' : 'Paper Size'}
              </label>
              <select
                value={paperSize}
                onChange={(e) => onChangePaperSize(e.target.value as 'a4' | 'a3')}
                className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="a4">A4 (210×297 mm)</option>
                <option value="a3">A3 (297×420 mm)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'vi' ? 'Căn lề' : 'Margins'}
              </label>
              <select
                value={printMargins}
                onChange={(e) => setPrintMargins(e.target.value as 'normal' | 'narrow' | 'wide')}
                className="w-full h-8 px-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="normal">{lang === 'vi' ? 'Chuẩn (15mm)' : 'Normal'}</option>
                <option value="narrow">{lang === 'vi' ? 'Hẹp (8mm)' : 'Narrow'}</option>
                <option value="wide">{lang === 'vi' ? 'Rộng (22mm)' : 'Wide'}</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
              {lang === 'vi' ? 'Vùng in cố định (Print Area — để trống để in toàn bảng)' : 'Print Area (blank = whole sheet)'}
            </label>
            <div className="flex items-center gap-2">
              <input
                value={printArea}
                onChange={(e) => setPrintArea(e.target.value.toUpperCase())}
                placeholder="VD: A1:H20"
                className="flex-1 px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <button
                type="button"
                onClick={() => setPrintArea(selectionLabel)}
                className="px-2.5 py-1.5 rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-semibold whitespace-nowrap"
              >
                {lang === 'vi' ? `Lấy ${selectionLabel}` : `Use ${selectionLabel}`}
              </button>
              {printArea && (
                <button
                  type="button"
                  onClick={() => setPrintArea('')}
                  className="px-2 py-1.5 rounded-md text-rose-600 hover:bg-rose-50"
                >
                  {lang === 'vi' ? 'Xóa' : 'Clear'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'vi' ? 'Đầu trang in (Header)' : 'Print Header'}
              </label>
              <input
                value={printHeader}
                onChange={(e) => setPrintHeader(e.target.value)}
                placeholder={lang === 'vi' ? 'VD: BÁO CÁO TÀI CHÍNH QUÝ IV' : 'Header text...'}
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                {lang === 'vi' ? 'Chân trang in (Footer)' : 'Print Footer'}
              </label>
              <input
                value={printFooter}
                onChange={(e) => setPrintFooter(e.target.value)}
                placeholder="Trang 1 · Lưu hành nội bộ"
                className="w-full px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={repeatRow1} onChange={(e) => setRepeatRow1(e.target.checked)} className="accent-emerald-600" />
              <span>{lang === 'vi' ? 'Lặp lại tiêu đề Hàng 1 trên mọi trang in' : 'Repeat Row 1 on every page'}</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showGridlines} onChange={onToggleGridlines} className="accent-emerald-600" />
              <span>{lang === 'vi' ? 'In kèm đường lưới ô' : 'Print Gridlines'}</span>
            </label>
          </div>
        </div>

        <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              onSavePageConfig({
                printArea: printArea.trim() || undefined,
                printHeader: printHeader.trim() || undefined,
                printFooter: printFooter.trim() || undefined,
                printMargins,
                repeatRow1OnPrint: repeatRow1,
              });
              onClose();
              onOpenPrintPreview();
            }}
            className="px-3.5 py-1.5 rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100"
          >
            {lang === 'vi' ? 'Lưu & Xem trước in' : 'Save & Preview'}
          </button>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-3.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium">
              {lang === 'vi' ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => {
                onSavePageConfig({
                  printArea: printArea.trim() || undefined,
                  printHeader: printHeader.trim() || undefined,
                  printFooter: printFooter.trim() || undefined,
                  printMargins,
                  repeatRow1OnPrint: repeatRow1,
                });
                onClose();
              }}
              className="px-4 py-1.5 rounded-md bg-[#0f764a] hover:bg-[#0b5c39] text-white text-xs font-semibold"
            >
              {lang === 'vi' ? 'Lưu thiết lập' : 'Save Setup'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. All Notes Navigator & Password Sheet Protection Modal                   */
/* -------------------------------------------------------------------------- */

interface AllNotesAndProtectModalProps {
  lang: AppLanguage;
  initialTab: 'notes' | 'protect';
  sheet: ExcelSheet;
  selectionLabel: string;
  selectedCells: string[];
  onJumpToCell: (cellKey: string) => void;
  onDeleteNote: (cellKey: string) => void;
  onUpdateProtection: (nextProtected: boolean, password?: string, unlockedCells?: string[]) => void;
  onClose: () => void;
}

export const AllNotesAndProtectModal: React.FC<AllNotesAndProtectModalProps> = ({
  lang,
  initialTab,
  sheet,
  selectionLabel,
  selectedCells,
  onJumpToCell,
  onDeleteNote,
  onUpdateProtection,
  onClose,
}) => {
  const [tab, setTab] = useState<'notes' | 'protect'>(initialTab);
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const noteEntries = Object.entries(sheet.notes || {}).filter(([, txt]) => txt.trim() !== '');
  const unlockedSet = new Set(sheet.unlockedCells || []);

  const handleToggleProtect = () => {
    setErr('');
    if (sheet.protected) {
      if (sheet.protectPassword && password !== sheet.protectPassword) {
        setErr(lang === 'vi' ? 'Mật khẩu mở khóa trang tính không đúng.' : 'Incorrect password.');
        return;
      }
      onUpdateProtection(false, undefined, sheet.unlockedCells);
      setPassword('');
    } else {
      onUpdateProtection(true, password.trim() || undefined, sheet.unlockedCells);
      setPassword('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`px-3 py-1 rounded-md font-semibold ${
                tab === 'notes' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'vi' ? `Tất cả Ghi chú (${noteEntries.length})` : `All Notes (${noteEntries.length})`}
            </button>
            <button
              type="button"
              onClick={() => setTab('protect')}
              className={`px-3 py-1 rounded-md font-semibold ${
                tab === 'protect' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'vi' ? 'Bảo vệ Trang tính' : 'Protect Sheet'}
            </button>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 text-xs max-h-96 overflow-y-auto">
          {tab === 'notes' ? (
            noteEntries.length === 0 ? (
              <div className="py-10 text-center text-slate-400">
                {lang === 'vi'
                  ? 'Chưa có ghi chú nào trên trang tính này. Nhấp chuột phải vào ô để thêm ghi chú.'
                  : 'No notes on this sheet yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {noteEntries.map(([cellKey, text]) => (
                  <div
                    key={cellKey}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToCell(cellKey);
                        onClose();
                      }}
                      className="text-left flex-1 min-w-0"
                    >
                      <div className="font-mono font-bold text-amber-800 dark:text-amber-300 mb-0.5">{cellKey}</div>
                      <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">{text}</p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteNote(cellKey)}
                      className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                      title={lang === 'vi' ? 'Xóa ghi chú' : 'Delete note'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-4">
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  {sheet.protected
                    ? lang === 'vi' ? 'Trang tính đang được BẢO VỆ (khóa tất cả ô công thức)' : 'Sheet is PROTECTED'
                    : lang === 'vi' ? 'Trang tính đang mở khóa chỉnh sửa tự do' : 'Sheet is currently unlocked'}
                </div>
                <p className="text-slate-500 dark:text-slate-400">
                  {lang === 'vi'
                    ? 'Khi bật bảo vệ, các ô công thức sẽ không thể bị xóa nhầm. Bạn có thể đặt mật khẩu tùy chọn và chỉ định các vùng ô ngoại lệ được phép sửa.'
                    : 'Protect formula cells from accidental edits, with optional password and unlocked input ranges.'}
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  {sheet.protected
                    ? sheet.protectPassword
                      ? lang === 'vi' ? 'Nhập mật khẩu để mở khóa:' : 'Enter password to unlock:'
                      : lang === 'vi' ? 'Không yêu cầu mật khẩu — bấm nút bên dưới để mở khóa' : 'No password set'
                    : lang === 'vi' ? 'Đặt mật khẩu bảo vệ (tùy chọn):' : 'Protection password (optional):'}
                </label>
                {(!sheet.protected || sheet.protectPassword) && (
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                )}
                {err && <p className="mt-1 text-rose-600 font-medium">{err}</p>}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">
                    {lang === 'vi' ? `Vùng ngoại lệ (${unlockedSet.size} ô được phép sửa)` : `Unlocked exceptions (${unlockedSet.size})`}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {lang === 'vi' ? `Đang chọn: ${selectionLabel}` : `Selected: ${selectionLabel}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(unlockedSet);
                    selectedCells.forEach((k) => next.add(k));
                    onUpdateProtection(Boolean(sheet.protected), sheet.protectPassword, Array.from(next));
                  }}
                  className="px-3 py-1.5 rounded-md border border-emerald-300 bg-emerald-50 text-emerald-800 font-semibold hover:bg-emerald-100 whitespace-nowrap"
                >
                  {lang === 'vi' ? `Mở khóa vùng ${selectionLabel}` : `Unlock ${selectionLabel}`}
                </button>
              </div>

              <button
                type="button"
                onClick={handleToggleProtect}
                className={`w-full py-2 rounded-md font-semibold text-white ${
                  sheet.protected ? 'bg-amber-600 hover:bg-amber-700' : 'bg-[#0f764a] hover:bg-[#0b5c39]'
                }`}
              >
                {sheet.protected
                  ? lang === 'vi' ? 'Mở khóa bảo vệ Trang tính' : 'Unprotect Sheet'
                  : lang === 'vi' ? 'Bật khóa bảo vệ Trang tính' : 'Protect Sheet Now'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
