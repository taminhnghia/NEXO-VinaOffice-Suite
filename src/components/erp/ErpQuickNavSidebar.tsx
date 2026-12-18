import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Database,
  History,
  Plus,
  Search,
  Star,
  X,
} from 'lucide-react';
import type { ErpSubModuleId } from '../../types/erpTypes';
import type {
  ErpNavGroupDescriptor,
  ErpNavModuleDescriptor,
} from './ErpNavigationAndInterlinkBar';
import { matchViQuery } from '../../utils/erpSearchEngine';

interface ErpQuickNavSidebarProps {
  activeModuleId: ErpSubModuleId;
  groups: ErpNavGroupDescriptor[];
  visibleModules: ErpNavModuleDescriptor[];
  pinnedModules: ErpSubModuleId[];
  recentModules: ErpSubModuleId[];
  pendingCounts: Partial<Record<ErpSubModuleId, number>>;
  onSelectModule: (id: ErpSubModuleId) => void;
  onTogglePin: (id: ErpSubModuleId) => void;
  onOpenLookup: () => void;
  onOpenQuickCreate: () => void;
}

export const ErpQuickNavSidebar: React.FC<ErpQuickNavSidebarProps> = React.memo(({
  activeModuleId,
  groups,
  visibleModules,
  pinnedModules,
  recentModules,
  pendingCounts,
  onSelectModule,
  onTogglePin,
  onOpenLookup,
  onOpenQuickCreate,
}) => {
  const [filterText, setFilterText] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const moduleById = useMemo(() => {
    const map = new Map<ErpSubModuleId, ErpNavModuleDescriptor>();
    visibleModules.forEach((m) => map.set(m.id, m));
    return map;
  }, [visibleModules]);

  const pinnedSet = useMemo(() => new Set(pinnedModules), [pinnedModules]);

  const pinnedList = useMemo(
    () =>
      pinnedModules
        .map((id) => moduleById.get(id))
        .filter((m): m is ErpNavModuleDescriptor => Boolean(m)),
    [pinnedModules, moduleById]
  );

  const recentList = useMemo(
    () =>
      recentModules
        .filter((id) => id !== activeModuleId && !pinnedSet.has(id) && moduleById.has(id))
        .slice(0, 3)
        .map((id) => moduleById.get(id)!),
    [recentModules, activeModuleId, pinnedSet, moduleById]
  );

  const groupedModules = useMemo(() => {
    const q = filterText.trim();
    return groups
      .map((grp) => ({
        ...grp,
        items: visibleModules.filter((m) => {
          if (m.group !== grp.key) return false;
          if (!q) return true;
          return matchViQuery(q, m.shortLabel, m.label, m.subtitle, grp.label) > 0;
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, visibleModules, filterText]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderModuleRow = (mod: ErpNavModuleDescriptor, keyPrefix: string) => {
    const Icon = mod.icon;
    const isActive = mod.id === activeModuleId;
    const isPinned = pinnedSet.has(mod.id);
    const pending = pendingCounts[mod.id] || 0;

    return (
      <div
        key={`${keyPrefix}-${mod.id}`}
        className={`group flex items-center gap-1 rounded-lg pr-1 transition-colors ${
          isActive
            ? 'bg-slate-900 text-white dark:bg-indigo-600 dark:text-white'
            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800/80'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectModule(mod.id)}
          title={mod.label}
          className="flex flex-1 min-w-0 items-center gap-2 px-2 py-1.5 text-left text-xs cursor-pointer"
        >
          <Icon
            className={`h-3.5 w-3.5 shrink-0 ${
              isActive ? 'text-white' : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className={`truncate ${isActive ? 'font-semibold' : 'font-medium'}`}>
            {mod.shortLabel}
          </span>
          {pending > 0 && (
            <span
              className={`ml-auto font-mono text-[10px] font-semibold tabular-nums shrink-0 ${
                isActive ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {pending}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePin(mod.id);
          }}
          title={isPinned ? 'Bỏ ghim phân hệ' : 'Ghim phân hệ lên đầu'}
          aria-label={isPinned ? `Bỏ ghim ${mod.shortLabel}` : `Ghim ${mod.shortLabel}`}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-opacity cursor-pointer ${
            isPinned
              ? isActive
                ? 'text-amber-300 opacity-100'
                : 'text-amber-500 opacity-100 hover:bg-slate-200/70 dark:hover:bg-slate-700'
              : isActive
                ? 'text-white/60 opacity-0 group-hover:opacity-100 hover:text-white'
                : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-500'
          }`}
        >
          <Star className={`h-3 w-3 ${isPinned ? 'fill-current' : ''}`} />
        </button>
      </div>
    );
  };

  return (
    <aside
      aria-label="Điều hướng nhanh phân hệ ERP"
      className="hidden lg:flex w-[228px] shrink-0 flex-col rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden self-start sticky top-3 max-h-[calc(100vh-5.5rem)]"
    >
      {/* Sidebar Quick Search */}
      <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Lọc phân hệ (không dấu)..."
            className="h-8 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => setFilterText('')}
              aria-label="Xóa lọc phân hệ"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Module Tree */}
      <div className="flex-1 overflow-y-auto p-2 space-y-3">
        {/* Pinned Favorites */}
        {!filterText.trim() && pinnedList.length > 0 && (
          <div className="space-y-0.5">
            <div className="flex items-center justify-between px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Star className="h-3 w-3 text-amber-500 fill-amber-500" />
                <span>Đã ghim</span>
              </span>
              <span className="font-mono text-[10px] tabular-nums">{pinnedList.length}</span>
            </div>
            {pinnedList.map((m) => renderModuleRow(m, 'pin'))}
          </div>
        )}

        {/* Recently Opened */}
        {!filterText.trim() && recentList.length > 0 && (
          <div className="space-y-0.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <History className="h-3 w-3" />
              <span>Mở gần đây</span>
            </div>
            {recentList.map((m) => renderModuleRow(m, 'rec'))}
          </div>
        )}

        {/* Grouped ERP Modules */}
        <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {groupedModules.length === 0 ? (
            <div className="px-2 py-6 text-center text-xs text-slate-400">
              Không tìm thấy phân hệ &ldquo;{filterText}&rdquo;
            </div>
          ) : (
            groupedModules.map((grp) => {
              const isCollapsed = !filterText.trim() && Boolean(collapsedGroups[grp.key]);
              const groupPending = grp.items.reduce(
                (sum, item) => sum + (pendingCounts[item.id] || 0),
                0
              );
              return (
                <div key={grp.key} className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => toggleGroup(grp.key)}
                    className="flex w-full items-center justify-between gap-1 rounded-md px-2 py-1 text-left text-[11px] font-semibold text-slate-500 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1 truncate">
                      {isCollapsed ? (
                        <ChevronRight className="h-3 w-3 shrink-0" />
                      ) : (
                        <ChevronDown className="h-3 w-3 shrink-0" />
                      )}
                      <span className="truncate">{grp.shortLabel}</span>
                    </span>
                    <span className="font-mono text-[10px] tabular-nums text-slate-400">
                      {groupPending > 0 ? groupPending : grp.items.length}
                    </span>
                  </button>
                  {!isCollapsed && (
                    <div className="space-y-0.5 pl-1">
                      {grp.items.map((m) => renderModuleRow(m, grp.key))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Bottom Quick Action Shortcuts */}
      <div className="border-t border-slate-100 bg-slate-50/70 p-2 space-y-1.5 dark:border-slate-800 dark:bg-slate-950/60">
        <button
          type="button"
          onClick={onOpenLookup}
          className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Database className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="truncate">Tra cứu ERP</span>
          </span>
          <span className="font-mono text-[10px] text-slate-400">Alt+L</span>
        </button>
        <button
          type="button"
          onClick={onOpenQuickCreate}
          className="flex w-full items-center justify-between gap-2 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5 truncate">
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Tạo chứng từ</span>
          </span>
          <span className="font-mono text-[10px] text-indigo-200">Alt+N</span>
        </button>
      </div>
    </aside>
  );
});
ErpQuickNavSidebar.displayName = 'ErpQuickNavSidebar';
