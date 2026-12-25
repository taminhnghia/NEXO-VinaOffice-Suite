import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Search, Star } from 'lucide-react';
import {
  V2_VINAOFFICE_GROUPS,
  getSubModulesByCategory,
  isPermissionAllowed,
  type V2Category,
  type V2SubModule,
} from './moduleRegistry';
import { V2AppIcon, V2EmptyState, V2SectionHeading, V2SubIcon } from './designSystem';
import { normalizeVi, type V2ComplexityMode, type V2DisplayMode, type V2RecentRecord } from './workspacePreferences';

interface V2CategoryShowcaseProps {
  category: V2Category;
  displayMode: V2DisplayMode;
  complexityMode: V2ComplexityMode;
  favoriteSubModules: string[];
  recentRecords: V2RecentRecord[];
  isManager: boolean;
  isSuperAdmin: boolean;
  canViewReports: boolean;
  onBackHome: () => void;
  onOpenSubModule: (mod: V2SubModule) => void;
  onToggleFavoriteSub: (id: string) => void;
}

export const V2CategoryShowcase: React.FC<V2CategoryShowcaseProps> = ({
  category,
  displayMode,
  complexityMode,
  favoriteSubModules,
  recentRecords,
  isManager,
  isSuperAdmin,
  canViewReports,
  onBackHome,
  onOpenSubModule,
  onToggleFavoriteSub,
}) => {
  const [filterText, setFilterText] = useState('');

  const allowedSubModules = useMemo(() => {
    const all = getSubModulesByCategory(category.id);
    return all.filter((m) =>
      isPermissionAllowed(m.requiredPermission, { isManager, isSuperAdmin, canViewReports })
    );
  }, [category.id, isManager, isSuperAdmin, canViewReports]);

  const visibleSubModules = useMemo(() => {
    const nq = normalizeVi(filterText);
    const modeFiltered =
      complexityMode === 'simple' && !nq
        ? allowedSubModules.filter((m) => m.simpleMode !== false || allowedSubModules.length <= 4)
        : allowedSubModules;
    const base = modeFiltered.length > 0 ? modeFiltered : allowedSubModules;
    if (!nq) return base;
    return allowedSubModules.filter((m) =>
      normalizeVi(`${m.labelVi} ${m.labelEn} ${m.descriptionVi} ${m.keywords.join(' ')}`).includes(nq)
    );
  }, [allowedSubModules, filterText, complexityMode]);

  const favoritesInCategory = useMemo(
    () => allowedSubModules.filter((m) => favoriteSubModules.includes(m.id)),
    [allowedSubModules, favoriteSubModules]
  );

  const relevantRecords = useMemo(
    () => recentRecords.filter((r) => r.route.startsWith(`/v2/${category.id}`)).slice(0, 5),
    [recentRecords, category.id]
  );

  const renderCard = (mod: V2SubModule) => {
    const isFav = favoriteSubModules.includes(mod.id);
    if (displayMode === 'list') {
      return (
        <div
          key={mod.id}
          className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
        >
          <button
            type="button"
            onClick={() => onOpenSubModule(mod)}
            className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
          >
            <V2SubIcon icon={mod.icon} colorHex={category.accentHex} size="sm" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-[#0F172A] dark:text-white truncate">
                {mod.labelVi}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {mod.descriptionVi}
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavoriteSub(mod.id)}
            aria-label={isFav ? `Bỏ yêu thích ${mod.labelVi}` : `Thêm yêu thích ${mod.labelVi}`}
            className="p-1.5 rounded-md text-slate-400 hover:text-amber-500 cursor-pointer shrink-0"
          >
            <Star className={`w-4 h-4 ${isFav ? 'text-amber-500 fill-amber-500' : ''}`} />
          </button>
        </div>
      );
    }

    return (
      <div
        key={mod.id}
        className="group relative rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 hover:border-[#087BFA]/60 transition-colors duration-150 flex flex-col"
      >
        <div className="flex items-start justify-between gap-2">
          <V2SubIcon icon={mod.icon} colorHex={category.accentHex} />
          <button
            type="button"
            onClick={() => onToggleFavoriteSub(mod.id)}
            aria-label={isFav ? `Bỏ yêu thích ${mod.labelVi}` : `Thêm yêu thích ${mod.labelVi}`}
            className="p-1 rounded-md text-slate-300 dark:text-slate-600 hover:text-amber-500 cursor-pointer"
          >
            <Star className={`w-4 h-4 ${isFav ? 'text-amber-500 fill-amber-500' : ''}`} />
          </button>
        </div>
        <button
          type="button"
          onClick={() => onOpenSubModule(mod)}
          className="mt-3 text-left flex-1 flex flex-col cursor-pointer"
        >
          <div className="text-sm font-semibold text-[#0F172A] dark:text-white group-hover:text-[#0829BE] dark:group-hover:text-blue-400 transition-colors">
            {mod.labelVi}
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed flex-1">
            {mod.descriptionVi}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-medium text-[#087BFA]">
            <span>Mở phân hệ</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Category Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-start gap-3.5 min-w-0">
          <V2AppIcon icon={category.icon} colorHex={category.accentHex} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1 hover:text-[#0829BE] dark:hover:text-blue-400 cursor-pointer whitespace-nowrap"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Tất cả ứng dụng</span>
              </button>
              <span aria-hidden="true">/</span>
              <span>{category.index}</span>
            </div>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#0F172A] dark:text-white text-balance">
              {category.labelVi}
            </h1>
            <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {category.descriptionVi}
            </p>
          </div>
        </div>

        {/* Contextual Search */}
        <div className="relative w-full sm:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={`Tìm trong ${category.labelVi}...`}
            aria-label={`Tìm kiếm trong ${category.labelVi}`}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-xs text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#087BFA]"
          />
        </div>
      </div>

      {/* Favorite submodules inside category */}
      {!filterText && favoritesInCategory.length > 0 && (
        <section className="space-y-3">
          <V2SectionHeading title="Yêu thích trong nhóm này" />
          <div className="flex flex-wrap gap-2">
            {favoritesInCategory.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => onOpenSubModule(mod)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-white hover:border-[#087BFA] transition-colors cursor-pointer"
              >
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
                <span>{mod.labelVi}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* VinaOffice dedicated grouped showcase */}
      {category.id === 'vinaoffice' && !filterText ? (
        <div className="space-y-7">
          {V2_VINAOFFICE_GROUPS.map((grp) => {
            const grpMods = allowedSubModules.filter((m) => m.vinaGroup === grp.id);
            if (grpMods.length === 0) return null;
            return (
              <section key={grp.id} className="space-y-3">
                <V2SectionHeading title={grp.labelVi} subtitle={grp.descriptionVi} />
                {displayMode === 'list' ? (
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
                    {grpMods.map(renderCard)}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                    {grpMods.map(renderCard)}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : (
        <section className="space-y-3">
          <V2SectionHeading
            title={
              complexityMode === 'simple' && !filterText
                ? 'Chức năng trọng tâm'
                : `Toàn bộ chức năng (${visibleSubModules.length})`
            }
            subtitle={
              complexityMode === 'simple' && allowedSubModules.length > visibleSubModules.length
                ? 'Đang bật chế độ Đơn giản — chuyển sang Nâng cao để xem toàn bộ công cụ.'
                : undefined
            }
          />
          {visibleSubModules.length === 0 ? (
            <V2EmptyState
              icon={Search}
              title="Không tìm thấy phân hệ phù hợp"
              description="Hãy thử xóa từ khóa tìm kiếm hoặc quay về danh mục đầy đủ."
              actionLabel="Xóa bộ lọc"
              onAction={() => setFilterText('')}
            />
          ) : displayMode === 'list' ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {visibleSubModules.map(renderCard)}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
              {visibleSubModules.map(renderCard)}
            </div>
          )}
        </section>
      )}

      {/* Recent records scoped to this category */}
      {relevantRecords.length > 0 && (
        <section className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <V2SectionHeading title="Bản ghi truy cập gần đây" />
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {relevantRecords.map((rec) => {
              const target = allowedSubModules.find((m) => rec.route.startsWith(m.route));
              return (
                <button
                  key={`${rec.kind}-${rec.id}`}
                  type="button"
                  onClick={() => target && onOpenSubModule(target)}
                  className="w-full flex items-center justify-between gap-3 px-4 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[#0F172A] dark:text-white truncate">{rec.label}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{rec.subtitle}</div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
