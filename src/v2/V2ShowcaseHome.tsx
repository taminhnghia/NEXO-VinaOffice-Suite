import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  GripVertical,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Star,
} from 'lucide-react';
import type { Lead, NotificationItem, Order, ProductItem, TaskReminder } from '../types';
import {
  V2_CATEGORIES,
  V2_ROLE_PRESETS,
  V2_SUBMODULES,
  getCategoryById,
  getSubModuleById,
  getSubModulesByCategory,
  isPermissionAllowed,
  type V2Category,
  type V2CategoryId,
  type V2RolePresetId,
  type V2SubModule,
} from './moduleRegistry';
import { V2AppIcon, V2SectionHeading, V2SubIcon } from './designSystem';
import type {
  V2ComplexityMode,
  V2DisplayMode,
  V2TodayWidgetConfig,
  V2UserPreferences,
} from './workspacePreferences';

interface V2ShowcaseHomeProps {
  displayName: string;
  prefs: V2UserPreferences;
  leads: Lead[];
  orders: Order[];
  products: ProductItem[];
  tasks: TaskReminder[];
  notifications: NotificationItem[];
  isManager: boolean;
  isSuperAdmin: boolean;
  canViewReports: boolean;
  onUpdatePrefs: (patch: Partial<V2UserPreferences>) => void;
  onApplyRolePreset: (roleId: V2RolePresetId) => void;
  onResetLayout: () => void;
  onOpenCategory: (category: V2Category) => void;
  onOpenSubModule: (mod: V2SubModule) => void;
  onToggleFavoriteCategory: (id: V2CategoryId) => void;
  onOpenNotifications: () => void;
  onOpenQuickCreate: () => void;
  onOpenSearch: () => void;
}

export const V2ShowcaseHome: React.FC<V2ShowcaseHomeProps> = ({
  displayName,
  prefs,
  leads,
  orders,
  products,
  tasks,
  notifications,
  isManager,
  isSuperAdmin,
  canViewReports,
  onUpdatePrefs,
  onApplyRolePreset,
  onResetLayout,
  onOpenCategory,
  onOpenSubModule,
  onToggleFavoriteCategory,
  onOpenNotifications,
  onOpenQuickCreate,
  onOpenSearch,
}) => {
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [draggingCat, setDraggingCat] = useState<V2CategoryId | null>(null);

  const perms = useMemo(
    () => ({ isManager, isSuperAdmin, canViewReports }),
    [isManager, isSuperAdmin, canViewReports]
  );

  const orderedCategories = useMemo(() => {
    const byId = new Map(V2_CATEGORIES.map((c) => [c.id, c]));
    return prefs.categoryOrder
      .map((id) => byId.get(id))
      .filter((c): c is V2Category => Boolean(c && isPermissionAllowed(c.requiredPermission, perms)));
  }, [prefs.categoryOrder, perms]);

  const favoriteModules = useMemo(
    () =>
      prefs.favoriteSubModules
        .map((id) => getSubModuleById(id))
        .filter((m): m is V2SubModule => Boolean(m && isPermissionAllowed(m.requiredPermission, perms))),
    [prefs.favoriteSubModules, perms]
  );

  const recentModules = useMemo(
    () =>
      prefs.recentSubModules
        .map((id) => getSubModuleById(id))
        .filter((m): m is V2SubModule => Boolean(m && isPermissionAllowed(m.requiredPermission, perms)))
        .slice(0, 5),
    [prefs.recentSubModules, perms]
  );

  const openTasks = useMemo(() => tasks.filter((t) => !t.completed), [tasks]);
  const unreadNotifs = useMemo(() => notifications.filter((n) => !n.read), [notifications]);
  const lowStockCount = useMemo(() => products.filter((p) => Number(p.stock || 0) <= 5).length, [products]);
  const totalRevenue = useMemo(
    () => orders.reduce((acc, o) => acc + Number(o.amount || 0), 0),
    [orders]
  );

  const handleDropCategory = (targetId: V2CategoryId) => {
    if (!draggingCat || draggingCat === targetId) {
      setDraggingCat(null);
      return;
    }
    const next = [...prefs.categoryOrder];
    const fromIdx = next.indexOf(draggingCat);
    const toIdx = next.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) {
      setDraggingCat(null);
      return;
    }
    next.splice(fromIdx, 1);
    next.splice(toIdx, 0, draggingCat);
    onUpdatePrefs({ categoryOrder: next });
    setDraggingCat(null);
  };

  const toggleWidget = (key: keyof V2TodayWidgetConfig) => {
    onUpdatePrefs({ widgets: { ...prefs.widgets, [key]: !prefs.widgets[key] } });
  };

  const activePreset = V2_ROLE_PRESETS.find((r) => r.id === prefs.rolePresetId) ?? V2_ROLE_PRESETS[0];
  const cardPad = prefs.density === 'compact' ? 'p-3' : 'p-4';

  const hasAnyData = leads.length > 0 || orders.length > 0 || products.length > 0 || tasks.length > 0;

  return (
    <div className="space-y-6">
      {/* Calm Personalized Header */}
      <section className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Hôm nay · {new Date().toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })} · {activePreset.labelVi}
          </p>
          <h1 className="mt-1 text-xl sm:text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-white text-balance">
            Xin chào, {displayName}
          </h1>
          <p className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            Chọn ứng dụng để bắt đầu hoặc nhấn Ctrl+K để tìm nhanh toàn hệ thống.
          </p>
        </div>

        {/* Clean Toolbar Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Simple vs Advanced */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70"
            role="group"
            aria-label="Chế độ hiển thị nghiệp vụ"
          >
            {(['simple', 'advanced'] as V2ComplexityMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdatePrefs({ complexityMode: m })}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  prefs.complexityMode === m
                    ? 'bg-white dark:bg-slate-950 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m === 'simple' ? 'Đơn giản' : 'Nâng cao'}
              </button>
            ))}
          </div>

          {/* Display Mode: Icon / List / Workspace */}
          <div
            className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70"
            role="group"
            aria-label="Kiểu hiển thị ứng dụng"
          >
            {(
              [
                { id: 'showcase', label: 'Biểu tượng', icon: LayoutGrid },
                { id: 'list', label: 'Danh sách', icon: List },
              ] as Array<{ id: V2DisplayMode; label: string; icon: typeof LayoutGrid }>
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onUpdatePrefs({ displayMode: id })}
                aria-label={label}
                title={label}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2 py-1 text-xs font-medium cursor-pointer transition-colors ${
                  prefs.displayMode === id
                    ? 'bg-white dark:bg-slate-950 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCustomizeOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Tùy chỉnh</span>
          </button>

          <button
            type="button"
            onClick={onOpenQuickCreate}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#087BFA] hover:bg-[#0829BE] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tạo mới</span>
          </button>
        </div>
      </section>

      {/* Personalization Drawer / Inline Bar */}
      {customizeOpen && (
        <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                Cá nhân hóa không gian làm việc
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Chỉ ảnh hưởng giao diện hiển thị của bạn, không thay đổi quyền hạn hệ thống hay dữ liệu.
              </p>
            </div>
            <button
              type="button"
              onClick={onResetLayout}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0829BE] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Đặt lại mặc định</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
            <div className="space-y-1.5">
              <label htmlFor="v2-role-preset" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Bố cục gợi ý theo vai trò (13 vai trò)
              </label>
              <select
                id="v2-role-preset"
                value={prefs.rolePresetId}
                onChange={(e) => onApplyRolePreset(e.target.value as V2RolePresetId)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-[#0F172A] dark:text-white"
              >
                {V2_ROLE_PRESETS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.labelVi} — {r.shortVi}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Mật độ hiển thị</div>
              <div className="flex gap-2">
                {(['comfortable', 'compact'] as const).map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onUpdatePrefs({ density: d })}
                    className={`flex-1 rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer ${
                      prefs.density === d
                        ? 'border-[#0829BE] bg-blue-50/70 text-[#0829BE] dark:bg-blue-950/40 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {d === 'comfortable' ? 'Thoáng' : 'Gọn'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Tiện ích trên trang Hôm nay</div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['kpis', 'KPI'],
                    ['tasks', 'Việc cần làm'],
                    ['alerts', 'Cảnh báo'],
                    ['favorites', 'Yêu thích'],
                    ['activity', 'Gần đây'],
                  ] as Array<[keyof V2TodayWidgetConfig, string]>
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleWidget(key)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      prefs.widgets[key]
                        ? 'border-[#0829BE] bg-[#0829BE] text-white'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Honest Compact Today KPI Row */}
      {prefs.widgets.kpis && (
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${cardPad}`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Doanh thu ghi nhận</div>
            <div className="mt-1.5 text-lg font-semibold tabular-nums text-[#0F172A] dark:text-white">
              {hasAnyData ? `${totalRevenue.toLocaleString('vi-VN')} đ` : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {orders.length} đơn hàng
            </div>
          </div>

          <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${cardPad}`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Khách hàng CRM</div>
            <div className="mt-1.5 text-lg font-semibold tabular-nums text-[#0F172A] dark:text-white">
              {leads.length}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
              {leads.length === 0 ? 'Chưa có dữ liệu khách hàng' : 'Đang theo dõi trong CRM'}
            </div>
          </div>

          <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${cardPad}`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Việc cần làm & Chờ duyệt</div>
            <div className="mt-1.5 text-lg font-semibold tabular-nums text-[#0F172A] dark:text-white">
              {openTasks.length}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {unreadNotifs.length} thông báo chưa đọc
            </div>
          </div>

          <div className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${cardPad}`}>
            <div className="text-xs text-slate-500 dark:text-slate-400">Tồn kho cần chú ý</div>
            <div className="mt-1.5 text-lg font-semibold tabular-nums text-[#0F172A] dark:text-white">
              {lowStockCount}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Trên tổng {products.length} sản phẩm
            </div>
          </div>
        </section>
      )}

      {/* Favorites Strip */}
      {prefs.widgets.favorites && favoriteModules.length > 0 && (
        <section className="space-y-2.5">
          <V2SectionHeading title="Lối tắt yêu thích" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {favoriteModules.slice(0, 5).map((mod) => {
              const cat = getCategoryById(mod.categoryId);
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onOpenSubModule(mod)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-2.5 text-left hover:border-[#087BFA] transition-colors cursor-pointer"
                >
                  <V2SubIcon icon={mod.icon} colorHex={cat?.accentHex || '#0829BE'} size="sm" />
                  <span className="text-xs font-medium text-[#0F172A] dark:text-white truncate">
                    {mod.labelVi}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 16 Primary Categories — Enterprise App Showcase */}
      <section className="space-y-3">
        <V2SectionHeading
          title="Kho ứng dụng doanh nghiệp (16 nhóm)"
          subtitle="Kéo thả thẻ để sắp xếp thứ tự ưu tiên cá nhân. Tất cả tính năng V1 đều có mặt đầy đủ."
          action={
            <button
              type="button"
              onClick={onOpenSearch}
              className="text-xs font-medium text-[#087BFA] hover:underline cursor-pointer whitespace-nowrap"
            >
              Tìm trong {V2_SUBMODULES.length} phân hệ
            </button>
          }
        />

        {prefs.displayMode === 'list' ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
            {orderedCategories.map((cat) => {
              const count = getSubModulesByCategory(cat.id).filter((m) =>
                isPermissionAllowed(m.requiredPermission, perms)
              ).length;
              const isFav = prefs.favoriteCategories.includes(cat.id);
              return (
                <div
                  key={cat.id}
                  draggable
                  onDragStart={() => setDraggingCat(cat.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCategory(cat.id)}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                >
                  <GripVertical className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0 cursor-grab" />
                  <button
                    type="button"
                    onClick={() => onOpenCategory(cat)}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <V2AppIcon icon={cat.icon} colorHex={cat.accentHex} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#0F172A] dark:text-white truncate">
                        {cat.index}. {cat.labelVi}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {cat.descriptionVi}
                      </div>
                    </div>
                    <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                      {count} chức năng
                    </span>
                    <ArrowRight className="w-4 h-4 text-slate-300 dark:text-slate-600 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFavoriteCategory(cat.id)}
                    aria-label={isFav ? `Bỏ ghim ${cat.labelVi}` : `Ghim ${cat.labelVi}`}
                    className="p-1.5 text-slate-300 dark:text-slate-600 hover:text-amber-500 cursor-pointer shrink-0"
                  >
                    <Star className={`w-4 h-4 ${isFav ? 'text-amber-500 fill-amber-500' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-4 gap-3.5">
            {orderedCategories.map((cat) => {
              const count = getSubModulesByCategory(cat.id).filter((m) =>
                isPermissionAllowed(m.requiredPermission, perms)
              ).length;
              const isFav = prefs.favoriteCategories.includes(cat.id);
              const isDragged = draggingCat === cat.id;
              return (
                <div
                  key={cat.id}
                  draggable
                  onDragStart={() => setDraggingCat(cat.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCategory(cat.id)}
                  onDragEnd={() => setDraggingCat(null)}
                  className={`group rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 ${cardPad} transition-all duration-150 hover:border-[#087BFA]/60 flex flex-col ${
                    isDragged ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenCategory(cat)}
                      className="cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087BFA] rounded-xl"
                      aria-label={`Mở ${cat.labelVi}`}
                    >
                      <V2AppIcon icon={cat.icon} colorHex={cat.accentHex} size="lg" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleFavoriteCategory(cat.id)}
                      aria-label={isFav ? `Bỏ ghim ${cat.labelVi}` : `Ghim ${cat.labelVi}`}
                      className="p-1 text-slate-300 dark:text-slate-600 hover:text-amber-500 cursor-pointer"
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'text-amber-500 fill-amber-500' : ''}`} />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenCategory(cat)}
                    className="mt-3 text-left flex-1 flex flex-col cursor-pointer"
                  >
                    <div className="text-sm font-semibold text-[#0F172A] dark:text-white group-hover:text-[#0829BE] dark:group-hover:text-blue-400 transition-colors">
                      {cat.index}. {cat.labelVi}
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {cat.labelEn} · {count} mục
                    </div>
                    {prefs.density === 'comfortable' && (
                      <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {cat.descriptionVi}
                      </p>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Tasks, Alerts & Recent Activity Split */}
      {(prefs.widgets.tasks || prefs.widgets.alerts || prefs.widgets.activity) && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {prefs.widgets.tasks && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white flex items-center gap-2">
                  <CalendarClock className="w-4 h-4 text-[#087BFA]" />
                  <span>Việc của tôi</span>
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    const mod = getSubModuleById('tasks_calendar');
                    if (mod) onOpenSubModule(mod);
                  }}
                  className="text-xs font-medium text-[#087BFA] hover:underline cursor-pointer"
                >
                  Xem tất cả
                </button>
              </div>
              <div className="mt-3 flex-1 space-y-2">
                {openTasks.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Không có công việc tồn đọng.
                  </p>
                ) : (
                  openTasks.slice(0, 4).map((t) => (
                    <div key={t.id} className="flex items-start gap-2 text-xs">
                      <CheckCircle2 className="w-3.5 h-3.5 text-slate-300 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <div className="font-medium text-[#0F172A] dark:text-white truncate">{t.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t.dueAt ? new Date(t.dueAt).toLocaleDateString('vi-VN') : 'Chưa đặt hạn'}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {prefs.widgets.alerts && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#0829BE]" />
                  <span>Cảnh báo & Phê duyệt</span>
                </h3>
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="text-xs font-medium text-[#087BFA] hover:underline cursor-pointer"
                >
                  Mở hộp thư
                </button>
              </div>
              <div className="mt-3 flex-1 space-y-2">
                {unreadNotifs.length === 0 && lowStockCount === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Chưa có cảnh báo mới cần xử lý.
                  </p>
                ) : (
                  <>
                    {lowStockCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          const mod = getSubModuleById('inventory_catalog');
                          if (mod) onOpenSubModule(mod);
                        }}
                        className="w-full flex items-center gap-2 text-left text-xs text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                      >
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span className="tabular-nums">{lowStockCount} sản phẩm sắp hết hàng (tồn ≤ 5)</span>
                      </button>
                    )}
                    {unreadNotifs.slice(0, 3).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={onOpenNotifications}
                        className="w-full text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-md p-1.5 -mx-1.5 cursor-pointer"
                      >
                        <div className="font-medium text-[#0F172A] dark:text-white truncate">{n.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{n.message}</div>
                      </button>
                    ))}
                  </>
                )}
              </div>
            </div>
          )}

          {prefs.widgets.activity && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col">
              <div className="pb-3 border-b border-slate-100 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-[#0F172A] dark:text-white">
                  Mở gần đây
                </h3>
              </div>
              <div className="mt-3 flex-1 space-y-2">
                {recentModules.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
                    Các ứng dụng bạn mở sẽ tự động hiển thị tại đây.
                  </p>
                ) : (
                  recentModules.map((mod) => {
                    const cat = getCategoryById(mod.categoryId);
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => onOpenSubModule(mod)}
                        className="w-full flex items-center justify-between gap-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-md p-1.5 -mx-1.5 cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <V2SubIcon icon={mod.icon} colorHex={cat?.accentHex || '#0829BE'} size="sm" />
                          <span className="font-medium text-[#0F172A] dark:text-white truncate">{mod.labelVi}</span>
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
};
