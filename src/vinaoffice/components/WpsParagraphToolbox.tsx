import React from 'react';
import {
  AlignJustify,
  ArrowDown,
  ArrowUp,
  CaseUpper,
  Eraser,
  IndentDecrease,
  IndentIncrease,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';

export interface WpsParagraphToolboxProps {
  lang: AppLanguage;
  topPx: number;
  lineSpacing: number;
  onChangeLineSpacing: (val: number) => void;
  onIndent: () => void;
  onOutdent: () => void;
  onToggleSpaceAfter: () => void;
  onMoveBlockUp: () => void;
  onMoveBlockDown: () => void;
  onCleanEmptyLines: () => void;
  onToggleBlockUppercase: () => void;
  onClose: () => void;
}

/**
 * WPS Writer Signature Floating Paragraph Layout Toolbox:
 * Hovers cleanly on the left margin beside the active paragraph for 1-click line-spacing,
 * indent, spacing, move up/down, uppercase, and empty-line cleanup.
 */
export const WpsParagraphToolbox: React.FC<WpsParagraphToolboxProps> = ({
  lang,
  topPx,
  lineSpacing,
  onChangeLineSpacing,
  onIndent,
  onOutdent,
  onToggleSpaceAfter,
  onMoveBlockUp,
  onMoveBlockDown,
  onCleanEmptyLines,
  onToggleBlockUppercase,
  onClose,
}) => {
  const isVi = lang === 'vi';

  return (
    <div
      style={{ top: `${Math.max(12, topPx)}px` }}
      onMouseDown={(e) => e.preventDefault()}
      className="no-print hidden md:flex items-center gap-0.5 absolute left-2 z-30 -translate-y-8 px-1.5 py-1 rounded-lg bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 shadow-lg backdrop-blur-xs text-[11px]"
    >
      <span
        className="inline-flex items-center gap-1 pr-1.5 mr-0.5 border-r border-slate-200 dark:border-slate-700 text-[10px] font-bold text-blue-600 dark:text-blue-400 select-none"
        title={isVi ? 'Hộp công cụ đoạn văn nhanh' : 'Paragraph Layout Toolbox'}
      >
        <SlidersHorizontal className="w-3 h-3" />
        <span>¶</span>
      </span>

      {/* Quick Line Spacing */}
      {([1.15, 1.5, 2.0] as const).map((sp) => (
        <button
          key={sp}
          type="button"
          onClick={() => onChangeLineSpacing(sp)}
          title={isVi ? `Giãn dòng ${sp}` : `Line spacing ${sp}`}
          className={`px-1.5 py-0.5 rounded font-mono tabular-nums text-[10.5px] font-semibold transition-colors ${
            Math.abs(lineSpacing - sp) < 0.05
              ? 'bg-blue-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {sp}
        </button>
      ))}

      <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />

      <button
        type="button"
        onClick={onOutdent}
        title={isVi ? 'Giảm thụt lề trái' : 'Decrease Indent'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <IndentDecrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onIndent}
        title={isVi ? 'Tăng thụt lề trái' : 'Increase Indent'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <IndentIncrease className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onToggleSpaceAfter}
        title={isVi ? 'Tăng/giảm khoảng cách sau đoạn (0pt ↔ 8pt)' : 'Toggle space after paragraph'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <AlignJustify className="w-3.5 h-3.5" />
      </button>

      <div className="w-px h-3.5 bg-slate-200 dark:bg-slate-700 mx-0.5" />

      <button
        type="button"
        onClick={onMoveBlockUp}
        title={isVi ? 'Đẩy đoạn văn này lên trên' : 'Move paragraph up'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <ArrowUp className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onMoveBlockDown}
        title={isVi ? 'Đẩy đoạn văn này xuống dưới' : 'Move paragraph down'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <ArrowDown className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onToggleBlockUppercase}
        title={isVi ? 'Đổi chữ HOA / Thường cho đoạn hiện tại' : 'Toggle Uppercase / Normal case'}
        className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
      >
        <CaseUpper className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onCleanEmptyLines}
        title={isVi ? 'Xóa các dòng trống thừa trong tài liệu' : 'Remove extra empty lines'}
        className="p-1 rounded text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
      >
        <Eraser className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={onClose}
        title={isVi ? 'Ẩn hộp công cụ đoạn văn' : 'Hide toolbox'}
        className="p-1 rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
};
