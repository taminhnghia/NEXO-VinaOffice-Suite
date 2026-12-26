import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Save, X } from 'lucide-react';
import { useUnsavedChangesGuard } from './workspacePreferences';

export interface V2FormLayoutProps {
  title: string;
  subtitle?: string;
  isDirty?: boolean;
  isSubmitting?: boolean;
  submitLabel?: string;
  cancelLabel?: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  children: React.ReactNode;
}

/**
 * Universal Enterprise Form V2 (MEGA 1070):
 * Logical sections, consistent sticky Save/Cancel footer, inline validation,
 * and automatic unsaved-changes guard integration.
 */
export const V2FormLayout: React.FC<V2FormLayoutProps> = ({
  title,
  subtitle,
  isDirty = false,
  isSubmitting = false,
  submitLabel = 'Lưu thay đổi',
  cancelLabel = 'Hủy',
  onSubmit,
  onCancel,
  children,
}) => {
  useUnsavedChangesGuard(isDirty);

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
      noValidate
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white truncate">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
        </div>
        {isDirty && (
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400 shrink-0">
            Có thay đổi chưa lưu
          </span>
        )}
      </div>

      <div className="p-4 sm:p-5 space-y-5">{children}</div>

      <div className="sticky bottom-0 z-10 px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-[#F6F8FC] dark:bg-slate-950 flex flex-wrap items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          <span>{cancelLabel}</span>
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#087BFA] hover:bg-[#0829BE] disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{isSubmitting ? 'Đang lưu...' : submitLabel}</span>
        </button>
      </div>
    </form>
  );
};

export interface V2FormSectionProps {
  title: string;
  description?: string;
  /** Enables progressive disclosure for advanced/optional fields */
  collapsible?: boolean;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const V2FormSection: React.FC<V2FormSectionProps> = ({
  title,
  description,
  collapsible = false,
  defaultOpen = true,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <section className="space-y-3 pb-4 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
      {collapsible ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <div>
            <h3 className="text-xs font-semibold text-[#0F172A] dark:text-white">{title}</h3>
            {description && <p className="text-[11px] text-slate-500 dark:text-slate-400">{description}</p>}
          </div>
          {open ? (
            <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
          )}
        </button>
      ) : (
        <div>
          <h3 className="text-xs font-semibold text-[#0F172A] dark:text-white">{title}</h3>
          {description && <p className="text-[11px] text-slate-500 dark:text-slate-400">{description}</p>}
        </div>
      )}
      {(!collapsible || open) && <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">{children}</div>}
    </section>
  );
};

export interface V2FormFieldProps {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  fullWidth?: boolean;
  children: React.ReactNode;
}

export const V2FormField: React.FC<V2FormFieldProps> = ({
  label,
  required = false,
  error,
  hint,
  fullWidth = false,
  children,
}) => (
  <div className={`space-y-1 ${fullWidth ? 'md:col-span-2' : ''}`}>
    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
      {label}
      {required && <span className="text-rose-600 ml-0.5">*</span>}
    </label>
    {children}
    {error ? (
      <p className="text-[11px] text-rose-600 dark:text-rose-400" role="alert">
        {error}
      </p>
    ) : hint ? (
      <p className="text-[11px] text-slate-500 dark:text-slate-400">{hint}</p>
    ) : null}
  </div>
);
