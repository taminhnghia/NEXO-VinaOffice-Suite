import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Command, Database, FileText, Plus, Search, Star, X } from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { ERP_QUICK_CREATE_LABEL } from './ErpQuickCreateModal';
import type { ErpDetailTarget } from './ErpRecordDetailDrawer';
import {
  formatErpMoneyShort,
  matchViQuery,
  searchErpUniversal,
} from '../../utils/erpSearchEngine';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';

interface ErpModuleEntry {
  id: ErpSubModuleId;
  label: string;
  subtitle: string;
  groupLabel: string;
}

interface ErpCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  modules: ErpModuleEntry[];
  pinnedModules?: ErpSubModuleId[];
  state: ErpSuiteState | null;
  onSelectModule: (sub: ErpSubModuleId) => void;
  onOpenQuickCreate: (sub: ErpSubModuleId) => void;
  onOpenRecordDetail: (sub: ErpSubModuleId, target: ErpDetailTarget) => void;
  onOpenUniversalLookup?: (query: string) => void;
}

type PaletteScope = 'all' | 'record' | 'module' | 'create';

interface CommandItem {
  key: string;
  section: 'Đã ghim thường dùng' | 'Chứng từ & Dữ liệu ERP' | 'Tạo mới nhanh' | 'Chuyển phân hệ ERP';
  title: string;
  meta: string;
  kind: 'pinned' | 'create' | 'module' | 'record';
  action: () => void;
}

export const ErpCommandPalette: React.FC<ErpCommandPaletteProps> = ({
  open,
  onClose,
  modules,
  pinnedModules = [],
  state,
  onSelectModule,
  onOpenQuickCreate,
  onOpenRecordDetail,
  onOpenUniversalLookup,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<PaletteScope>('all');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setScope('all');
    setSelectedIdx(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim();
    const list: CommandItem[] = [];
    const pinnedSet = new Set(pinnedModules);

    // 0. Pinned Favorites when no search query
    if (!q && (scope === 'all' || scope === 'module')) {
      for (const m of modules) {
        if (!pinnedSet.has(m.id)) continue;
        list.push({
          key: `pin-${m.id}`,
          section: 'Đã ghim thường dùng',
          title: m.label,
          meta: m.groupLabel,
          kind: 'pinned',
          action: () => onSelectModule(m.id),
        });
      }
    }

    // 1. Direct records across all 14 ERP domains (Vietnamese accent-free!)
    if (state && (scope === 'all' || scope === 'record')) {
      const recordHits = searchErpUniversal(state, q, {
        domain: 'all',
        limit: q ? 12 : 6,
      });
      for (const hit of recordHits) {
        const money = formatErpMoneyShort(hit.amountVnd);
        list.push({
          key: `rec-${hit.key}`,
          section: 'Chứng từ & Dữ liệu ERP',
          title: `${hit.code} — ${hit.title}`,
          meta: money ? `${hit.typeLabel} · ${money}` : `${hit.typeLabel} · ${hit.moduleLabel}`,
          kind: 'record',
          action: () => {
            if (hit.employeeCode) {
              openEmployeeProfileModal({ employeeCode: hit.employeeCode });
            } else if (hit.detail) {
              onOpenRecordDetail(hit.moduleId, hit.detail);
            } else {
              onSelectModule(hit.moduleId);
            }
          },
        });
      }
    }

    // 2. Quick Create Actions (Vietnamese accent-free)
    if (scope === 'all' || scope === 'create') {
      for (const m of modules) {
        const createLabel = ERP_QUICK_CREATE_LABEL[m.id];
        if (!createLabel) continue;
        if (!q || matchViQuery(q, createLabel, m.label, 'tao moi them') > 0) {
          list.push({
            key: `create-${m.id}`,
            section: 'Tạo mới nhanh',
            title: createLabel,
            meta: m.label,
            kind: 'create',
            action: () => onOpenQuickCreate(m.id),
          });
        }
      }
    }

    // 3. Switch ERP Modules (Vietnamese accent-free)
    if (scope === 'all' || scope === 'module') {
      for (const m of modules) {
        if (!q || matchViQuery(q, m.label, m.subtitle, m.groupLabel) > 0) {
          list.push({
            key: `mod-${m.id}`,
            section: 'Chuyển phân hệ ERP',
            title: m.label,
            meta: m.groupLabel,
            kind: 'module',
            action: () => onSelectModule(m.id),
          });
        }
      }
    }

    if (!q && scope === 'all') {
      return [
        ...list.filter((i) => i.kind === 'pinned').slice(0, 6),
        ...list.filter((i) => i.kind === 'create').slice(0, 5),
        ...list.filter((i) => i.kind === 'record').slice(0, 6),
        ...list.filter((i) => i.kind === 'module').slice(0, 8),
      ];
    }
    return list.slice(0, 24);
  }, [modules, pinnedModules, onOpenQuickCreate, onOpenRecordDetail, onSelectModule, query, scope, state]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length > 0 ? (i + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIdx((i) => (items.length > 0 ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[selectedIdx]) {
        e.preventDefault();
        items[selectedIdx].action();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [items, onClose, open, selectedIdx]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 backdrop-blur-[1px] pt-12 px-3 sm:pt-16"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-2.5 border-b border-slate-100 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm không dấu: mã SO/PO/PT/SKU, nhân sự, phân hệ hoặc lệnh tạo mới..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Xóa từ khóa"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng lệnh nhanh"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scope Filter Row */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2 dark:border-slate-800 dark:bg-slate-950/50">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'record', label: 'Chứng từ & Nhân sự' },
                { id: 'module', label: 'Phân hệ' },
                { id: 'create', label: 'Tạo mới' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  scope === tab.id
                    ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onOpenUniversalLookup && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenUniversalLookup(query);
              }}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 whitespace-nowrap cursor-pointer"
            >
              <Database className="h-3 w-3" />
              <span>Mở Tra cứu đầy đủ & CSV →</span>
            </button>
          )}
        </div>

        {/* Results */}
        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              Không tìm thấy kết quả phù hợp với &ldquo;{query}&rdquo;.
            </div>
          ) : (
            items.map((item, idx) => {
              const isSelected = idx === selectedIdx;
              const prevSection = idx > 0 ? items[idx - 1].section : null;
              const showHeader = prevSection !== item.section;
              return (
                <React.Fragment key={item.key}>
                  {showHeader && (
                    <div className="px-2.5 pt-2 pb-1 text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                      {item.section}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.kind === 'pinned' ? (
                        <Star className="h-3.5 w-3.5 shrink-0 text-amber-500 fill-amber-500" />
                      ) : item.kind === 'create' ? (
                        <Plus className="h-3.5 w-3.5 shrink-0 opacity-85" />
                      ) : item.kind === 'record' ? (
                        <FileText className="h-3.5 w-3.5 shrink-0 opacity-85" />
                      ) : (
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-75" />
                      )}
                      <span className="truncate font-medium">{item.title}</span>
                    </div>
                    <span
                      className={`shrink-0 font-mono text-[11px] tabular-nums ${
                        isSelected ? 'opacity-85' : 'text-slate-400'
                      }`}
                    >
                      {item.meta}
                    </span>
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            ↑ ↓ chọn · Enter mở ngay · Alt+L tra cứu sâu · Alt+N tạo mới
          </span>
          <span>Esc đóng</span>
        </div>
      </div>
    </div>
  );
};
