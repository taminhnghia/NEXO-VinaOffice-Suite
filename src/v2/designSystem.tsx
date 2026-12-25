import React from 'react';
import { AlertTriangle, ArrowLeftRight, type LucideIcon } from 'lucide-react';
import type { UiInterfaceVersion } from './workspacePreferences';

/**
 * Flat rounded-square enterprise application icon.
 * No gradients, no excessive shadows, no decorative 3D effects.
 */
export const V2AppIcon: React.FC<{
  icon: LucideIcon;
  colorHex: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ icon: Icon, colorHex, size = 'md', className = '' }) => {
  const dims =
    size === 'sm'
      ? { box: 'w-8 h-8 rounded-lg', glyph: 'w-4 h-4' }
      : size === 'lg'
        ? { box: 'w-12 h-12 rounded-xl', glyph: 'w-6 h-6' }
        : { box: 'w-10 h-10 rounded-xl', glyph: 'w-5 h-5' };

  return (
    <span
      className={`inline-flex items-center justify-center shrink-0 text-white ${dims.box} ${className}`}
      style={{ backgroundColor: colorHex }}
      aria-hidden="true"
    >
      <Icon className={dims.glyph} strokeWidth={1.9} />
    </span>
  );
};

/**
 * Subtle Lucide line icon using parent category accent color.
 */
export const V2SubIcon: React.FC<{
  icon: LucideIcon;
  colorHex: string;
  size?: 'sm' | 'md';
}> = ({ icon: Icon, colorHex, size = 'md' }) => (
  <span
    className={`inline-flex items-center justify-center shrink-0 ${
      size === 'sm' ? 'w-7 h-7 rounded-md' : 'w-8 h-8 rounded-lg'
    } border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900`}
    aria-hidden="true"
  >
    <Icon
      className={size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'}
      style={{ color: colorHex }}
      strokeWidth={1.9}
    />
  </span>
);

/**
 * Permanent V1 Classic / V2 Showcase interface switcher.
 * Uses clean segmented buttons (not static metadata pills).
 */
export const V2ViewSwitcher: React.FC<{
  current: UiInterfaceVersion;
  onSwitch: (target: UiInterfaceVersion) => void;
  compact?: boolean;
  lang?: 'vi' | 'en';
}> = ({ current, onSwitch, compact = false, lang = 'vi' }) => (
  <div
    className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/90 dark:bg-slate-800/80 shrink-0"
    role="group"
    aria-label={lang === 'vi' ? 'Chuyển đổi giao diện V1 và V2' : 'Switch interface between V1 and V2'}
  >
    <button
      type="button"
      onClick={() => onSwitch('v1')}
      aria-pressed={current === 'v1'}
      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087BFA] ${
        current === 'v1'
          ? 'bg-white dark:bg-slate-950 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700'
          : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
      }`}
      title={lang === 'vi' ? 'Giao diện cổ điển V1 (/v1)' : 'Classic V1 interface (/v1)'}
    >
      {compact ? 'V1' : lang === 'vi' ? 'Cổ điển V1' : 'Classic V1'}
    </button>
    <button
      type="button"
      onClick={() => onSwitch('v2')}
      aria-pressed={current === 'v2'}
      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087BFA] ${
        current === 'v2'
          ? 'bg-[#0829BE] text-white'
          : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
      }`}
      title={lang === 'vi' ? 'Không gian V2 Showcase (/v2)' : 'V2 Showcase workspace (/v2)'}
    >
      {compact ? 'V2' : lang === 'vi' ? 'Showcase V2' : 'Showcase V2'}
    </button>
  </div>
);

/**
 * Clean inline banner/button used in V1 header so users always see an unobtrusive switch to V2.
 */
export const V2QuickSwitchButton: React.FC<{
  target: UiInterfaceVersion;
  onClick: () => void;
  lang?: 'vi' | 'en';
}> = ({ target, onClick, lang = 'vi' }) => (
  <button
    type="button"
    onClick={onClick}
    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#0829BE]/30 dark:border-blue-700/70 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-[#0829BE] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087BFA]"
    title={
      target === 'v2'
        ? lang === 'vi'
          ? 'Mở NEXO Workspace V2 (/v2) — giữ nguyên dữ liệu & phiên đăng nhập'
          : 'Open NEXO Workspace V2 (/v2)'
        : lang === 'vi'
          ? 'Quay về giao diện cổ điển V1 (/v1)'
          : 'Return to Classic V1 (/v1)'
    }
  >
    <ArrowLeftRight className="w-3.5 h-3.5 shrink-0" />
    <span className="hidden md:inline">
      {target === 'v2'
        ? lang === 'vi'
          ? 'Mở V2'
          : 'Open V2'
        : lang === 'vi'
          ? 'Về V1'
          : 'Classic V1'}
    </span>
    <span className="md:hidden">{target.toUpperCase()}</span>
  </button>
);

export const V2SectionHeading: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-3">
    <div className="min-w-0">
      <h2 className="text-base font-semibold tracking-tight text-[#0F172A] dark:text-white text-balance">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const V2EmptyState: React.FC<{
  icon: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon: Icon, title, description, actionLabel, onAction }) => (
  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-6 py-8 text-center">
    <div className="mx-auto w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-500 dark:text-slate-400">
      <Icon className="w-5 h-5" strokeWidth={1.75} />
    </div>
    <h3 className="mt-3 text-sm font-semibold text-[#0F172A] dark:text-white">{title}</h3>
    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 max-w-md mx-auto">
      {description}
    </p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#087BFA] hover:bg-[#0829BE] px-4 py-2 text-xs font-semibold text-white transition-colors duration-150 cursor-pointer whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const V2UnsavedSwitchModal: React.FC<{
  open: boolean;
  targetLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({ open, targetLabel, onCancel, onConfirm }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v2-unsaved-title"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 id="v2-unsaved-title" className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Có thay đổi chưa lưu
            </h3>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Bạn đang có dữ liệu biểu mẫu chưa lưu. Nếu chuyển sang {targetLabel}, các thay đổi chưa lưu trên màn hình hiện tại có thể bị mất.
            </p>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 dark:border-slate-700 px-4 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            Ở lại tiếp tục
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-[#0829BE] hover:bg-[#087BFA] px-4 py-2 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
          >
            Vẫn chuyển giao diện
          </button>
        </div>
      </div>
    </div>
  );
};
