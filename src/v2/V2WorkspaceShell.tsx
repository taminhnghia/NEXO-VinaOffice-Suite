import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bot,
  ChevronRight,
  Globe,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react';
import type { Lead, NotificationItem, Order, ProductItem, TaskReminder } from '../types';
import { APP_VERSION_INFO } from '../config/appVersion';
import { isDemoMode } from '../utils/workspaceMode';
import {
  V2_CATEGORIES,
  V2_TWELVE_GROUPS,
  getCategoryById,
  getSubModuleById,
  getSubModulesByCategory,
  isPermissionAllowed,
  type V2Category,
  type V2CategoryId,
  type V2RolePresetId,
  type V2SubModule,
} from './moduleRegistry';
import {
  V2AppIcon,
  V2SubIcon,
  V2UnsavedSwitchModal,
  V2ViewSwitcher,
} from './designSystem';
import { V2CommandPalette } from './V2CommandPalette';
import { V2NotificationDrawer } from './V2NotificationDrawer';
import { V2ShowcaseHome } from './V2ShowcaseHome';
import { V2CategoryShowcase } from './V2CategoryShowcase';
import { V2RecordBanner } from './V2RecordBanner';
import { V2OperationalHub, type V2OperationalHubKind } from './V2OperationalHub';
import { memberAuthFetch } from '../utils/memberAuth';
import {
  buildV2Url,
  createDefaultV2Preferences,
  hasUnsavedChanges,
  loadV2Preferences,
  parseAppRoute,
  pushV2PreferencesToServer,
  saveV2Preferences,
  syncV2PreferencesFromServer,
  type UiInterfaceVersion,
  type V2RecentRecord,
  type V2UserPreferences,
} from './workspacePreferences';

export interface V2WorkspaceShellProps {
  uid: string;
  displayName: string;
  roleLabel: string;
  lang: 'vi' | 'en';
  theme: 'light' | 'dark';
  isManager: boolean;
  isSuperAdmin: boolean;
  canViewReports: boolean;
  leads: Lead[];
  orders: Order[];
  products: ProductItem[];
  tasks: TaskReminder[];
  notifications: NotificationItem[];
  onMarkNotificationRead: (id: string) => void;
  onMarkAllNotificationsRead: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onSignOut: () => void;
  onSwitchToV1: (activeModule?: V2SubModule | null) => void;
  onQuickAction: (action: 'open_copilot' | 'open_daily_brief' | 'open_tv_war_room' | 'open_erp_store' | 'open_wiki' | 'open_installers') => void;
  renderModuleWorkspace: (mod: V2SubModule, recordId: string | null) => React.ReactNode;
}

export const V2WorkspaceShell: React.FC<V2WorkspaceShellProps> = ({
  uid,
  displayName,
  roleLabel,
  lang,
  theme,
  isManager,
  isSuperAdmin,
  canViewReports,
  leads,
  orders,
  products,
  tasks,
  notifications,
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onToggleTheme,
  onToggleLang,
  onSignOut,
  onSwitchToV1,
  onQuickAction,
  renderModuleWorkspace,
}) => {
  const [prefs, setPrefs] = useState<V2UserPreferences>(() => loadV2Preferences(uid));
  const [routeState, setRouteState] = useState(() => parseAppRoute(window.location.pathname));
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [unsavedSwitchOpen, setUnsavedSwitchOpen] = useState(false);
  const [moduleViewMode, setModuleViewMode] = useState<'classic' | 'v2_table'>('classic');

  // Persist preference changes locally & sync across devices via authenticated API (MEGA 1040)
  const syncTimerRef = React.useRef<number | null>(null);
  const scheduleRemoteSync = useCallback((next: V2UserPreferences) => {
    if (typeof window === 'undefined') return;
    if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    syncTimerRef.current = window.setTimeout(() => {
      void pushV2PreferencesToServer(next, memberAuthFetch);
    }, 600);
  }, []);

  const updatePrefs = useCallback(
    (patch: Partial<V2UserPreferences>) => {
      setPrefs((prev) => {
        const next: V2UserPreferences = { ...prev, ...patch };
        saveV2Preferences(uid, next);
        scheduleRemoteSync(next);
        return next;
      });
    },
    [uid, scheduleRemoteSync]
  );

  // Pull remote preferences once on mount & filter favorites/recents by current permissions (MEGA 1410)
  useEffect(() => {
    let active = true;
    void syncV2PreferencesFromServer(uid, memberAuthFetch).then((remote) => {
      if (active && remote) {
        const allowMod = (id: string) => {
          const m = getSubModuleById(id);
          return Boolean(m && isPermissionAllowed(m.requiredPermission, { isManager, isSuperAdmin, canViewReports }));
        };
        setPrefs({
          ...remote,
          favoriteSubModules: remote.favoriteSubModules.filter(allowMod),
          recentSubModules: remote.recentSubModules.filter(allowMod),
        });
      }
    });
    return () => {
      active = false;
      if (syncTimerRef.current) window.clearTimeout(syncTimerRef.current);
    };
  }, [uid, isManager, isSuperAdmin, canViewReports]);

  // Remember V2 as active preference when entering /v2
  useEffect(() => {
    setPrefs((prev) => {
      if (prev.preferredUi === 'v2') return prev;
      const next: V2UserPreferences = { ...prev, preferredUi: 'v2' };
      saveV2Preferences(uid, next);
      return next;
    });
  }, [uid]);

  // Listen to browser back / forward navigation
  useEffect(() => {
    const onPopState = () => {
      setRouteState(parseAppRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const perms = useMemo(
    () => ({ isManager, isSuperAdmin, canViewReports }),
    [isManager, isSuperAdmin, canViewReports]
  );

  const activeCategory = useMemo(
    () => getCategoryById(routeState.categoryId) ?? null,
    [routeState.categoryId]
  );

  const activeSubModule = useMemo(() => {
    if (!routeState.subModuleId) return null;
    const mod = getSubModuleById(routeState.subModuleId);
    if (!mod) return null;
    if (!isPermissionAllowed(mod.requiredPermission, perms)) return null;
    return mod;
  }, [routeState.subModuleId, perms]);

  const navigateV2 = useCallback(
    (categoryId?: V2CategoryId | null, subModuleId?: string | null, recordId?: string | null) => {
      const nextUrl = buildV2Url(categoryId, subModuleId, recordId);
      if (window.location.pathname + window.location.search !== nextUrl) {
        window.history.pushState({}, '', nextUrl);
      }
      setRouteState({
        surface: 'v2',
        categoryId: categoryId ?? null,
        subModuleId: subModuleId ?? null,
        recordId: recordId ?? null,
      });
      setMobileDrawerOpen(false);
      setQuickCreateOpen(false);
      setProfileMenuOpen(false);
    },
    []
  );

  const handleOpenCategory = useCallback(
    (category: V2Category) => {
      navigateV2(category.id, null, null);
    },
    [navigateV2]
  );

  const handleOpenSubModule = useCallback(
    (mod: V2SubModule, recordId?: string | null) => {
      setPrefs((prev) => {
        const recent = [mod.id, ...prev.recentSubModules.filter((id) => id !== mod.id)].slice(0, 12);
        const next = { ...prev, recentSubModules: recent };
        saveV2Preferences(uid, next);
        return next;
      });
      if (mod.target.kind === 'action' && mod.target.actionId) {
        onQuickAction(mod.target.actionId);
        setMobileDrawerOpen(false);
        return;
      }
      navigateV2(mod.categoryId, mod.id, recordId ?? null);
    },
    [navigateV2, onQuickAction, uid]
  );

  const handleSelectRecord = useCallback(
    (record: V2RecentRecord, mod: V2SubModule) => {
      setPrefs((prev) => {
        const nextRecords = [
          record,
          ...prev.recentRecords.filter((r) => !(r.kind === record.kind && r.id === record.id)),
        ].slice(0, 12);
        const next = { ...prev, recentRecords: nextRecords };
        saveV2Preferences(uid, next);
        return next;
      });
      handleOpenSubModule(mod, record.id);
    },
    [handleOpenSubModule, uid]
  );

  const handleToggleFavoriteCategory = useCallback(
    (catId: V2CategoryId) => {
      setPrefs((prev) => {
        const exists = prev.favoriteCategories.includes(catId);
        const favoriteCategories = exists
          ? prev.favoriteCategories.filter((id) => id !== catId)
          : [catId, ...prev.favoriteCategories];
        const next = { ...prev, favoriteCategories };
        saveV2Preferences(uid, next);
        return next;
      });
    },
    [uid]
  );

  const handleToggleFavoriteSub = useCallback(
    (subId: string) => {
      setPrefs((prev) => {
        const exists = prev.favoriteSubModules.includes(subId);
        const favoriteSubModules = exists
          ? prev.favoriteSubModules.filter((id) => id !== subId)
          : [subId, ...prev.favoriteSubModules];
        const next = { ...prev, favoriteSubModules };
        saveV2Preferences(uid, next);
        return next;
      });
    },
    [uid]
  );

  const handleApplyRolePreset = useCallback(
    (roleId: V2RolePresetId) => {
      const fresh = createDefaultV2Preferences(roleId);
      updatePrefs({
        rolePresetId: fresh.rolePresetId,
        categoryOrder: fresh.categoryOrder,
        favoriteCategories: fresh.favoriteCategories,
        favoriteSubModules: fresh.favoriteSubModules,
        complexityMode: fresh.complexityMode,
      });
    },
    [updatePrefs]
  );

  const handleResetLayout = useCallback(() => {
    const fresh = createDefaultV2Preferences('owner');
    updatePrefs({
      ...fresh,
      preferredUi: 'v2',
    });
  }, [updatePrefs]);

  const handleRememberSearch = useCallback(
    (q: string) => {
      setPrefs((prev) => {
        const recentSearches = [q, ...prev.recentSearches.filter((x) => x !== q)].slice(0, 10);
        const next = { ...prev, recentSearches };
        saveV2Preferences(uid, next);
        return next;
      });
    },
    [uid]
  );

  const requestSwitchUi = (target: UiInterfaceVersion) => {
    if (target === 'v2') return;
    if (hasUnsavedChanges()) {
      setUnsavedSwitchOpen(true);
      return;
    }
    updatePrefs({ preferredUi: 'v1' });
    onSwitchToV1(activeSubModule);
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  // Contextual Sidebar Content
  const contextualSubModules = useMemo(() => {
    if (!activeCategory) return [];
    return getSubModulesByCategory(activeCategory.id).filter((m) =>
      isPermissionAllowed(m.requiredPermission, perms)
    );
  }, [activeCategory, perms]);

  const renderSidebarNav = (collapsed: boolean) => (
    <div className="flex flex-col h-full">
      {/* Brand + Launcher Home */}
      <div className={`h-14 flex items-center border-b border-slate-200 dark:border-slate-800 shrink-0 ${collapsed ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <button
          type="button"
          onClick={() => navigateV2(null, null, null)}
          className="flex items-center gap-2.5 min-w-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087BFA] rounded-lg"
          aria-label="Về trang chủ NEXO V2"
        >
          <img
            src="/nexo-logo.png"
            alt="NEXO"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-md object-contain shrink-0"
          />
          {!collapsed && (
            <span className="text-sm font-bold tracking-tight text-[#0829BE] dark:text-white whitespace-nowrap truncate">
              NEXO
            </span>
          )}
        </button>
      </div>

      {/* Permanent App Launcher return button */}
      <div className={`pt-3 ${collapsed ? 'px-2' : 'px-3'}`}>
        <button
          type="button"
          onClick={() => navigateV2(null, null, null)}
          title="Kho ứng dụng (16 nhóm)"
          aria-label="Kho ứng dụng"
          className={`w-full flex items-center rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
          } ${
            !activeCategory
              ? 'bg-[#0829BE] text-white'
              : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <LayoutGrid className="w-4 h-4 shrink-0" />
          {!collapsed && <span className="truncate">Kho ứng dụng</span>}
        </button>
      </div>

      {/* Contextual Links */}
      <nav className={`flex-1 overflow-y-auto py-3 ${collapsed ? 'px-2 space-y-1' : 'px-3 space-y-0.5'}`} aria-label="Điều hướng ngữ cảnh">
        {activeCategory ? (
          <>
            {!collapsed && (
              <div className="px-2 pb-2 mb-1 border-b border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => navigateV2(activeCategory.id, null, null)}
                  className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-white hover:text-[#0829BE] cursor-pointer"
                >
                  <V2AppIcon icon={activeCategory.icon} colorHex={activeCategory.accentHex} size="sm" />
                  <span className="truncate">{activeCategory.labelVi}</span>
                </button>
              </div>
            )}
            {contextualSubModules.map((mod) => {
              const Icon = mod.icon;
              const isActive = activeSubModule?.id === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleOpenSubModule(mod)}
                  title={mod.labelVi}
                  aria-label={mod.labelVi}
                  className={`w-full flex items-center rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
                  } ${
                    isActive
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-[#0829BE] dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Icon
                    className="w-4 h-4 shrink-0"
                    style={isActive ? { color: activeCategory.accentHex } : undefined}
                  />
                  {!collapsed && <span className="truncate">{mod.labelVi}</span>}
                </button>
              );
            })}
          </>
        ) : (
          <>
            {!collapsed && (
              <div className="px-2 pb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                12 nhóm nghiệp vụ chính
              </div>
            )}
            {V2_TWELVE_GROUPS.map((grp) => {
              const primaryCat = getCategoryById(grp.categoryIds[0]);
              if (!primaryCat) return null;
              if (!isPermissionAllowed(primaryCat.requiredPermission, perms)) return null;
              const Icon = primaryCat.icon;
              return (
                <button
                  key={grp.id}
                  type="button"
                  onClick={() => handleOpenCategory(primaryCat)}
                  title={grp.labelVi}
                  aria-label={grp.labelVi}
                  className={`w-full flex items-center rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-[#0F172A] dark:hover:text-white transition-colors cursor-pointer whitespace-nowrap ${
                    collapsed ? 'justify-center p-2.5' : 'gap-2.5 px-3 py-2'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" style={{ color: primaryCat.accentHex }} />
                  {!collapsed && <span className="truncate">{grp.labelVi}</span>}
                </button>
              );
            })}
          </>
        )}
      </nav>

      {/* Bottom Collapse + Settings */}
      <div className={`border-t border-slate-200 dark:border-slate-800 p-2.5 space-y-1 shrink-0 ${collapsed ? 'flex flex-col items-center' : ''}`}>
        <button
          type="button"
          onClick={() => {
            const mod = getSubModuleById('system_settings');
            if (mod) handleOpenSubModule(mod);
          }}
          title="Cài đặt & Quản trị"
          aria-label="Cài đặt"
          className={`w-full flex items-center rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2'
          }`}
        >
          <Settings className="w-4 h-4 shrink-0" />
          {!collapsed && <span>Cài đặt</span>}
        </button>
        <button
          type="button"
          onClick={() => updatePrefs({ sidebarCollapsed: !prefs.sidebarCollapsed })}
          title={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          aria-label={collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên'}
          className={`hidden lg:flex w-full items-center rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap ${
            collapsed ? 'justify-center p-2' : 'gap-2.5 px-3 py-2'
          }`}
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4 shrink-0" /> : <PanelLeftClose className="w-4 h-4 shrink-0" />}
          {!collapsed && <span>Thu gọn</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="nexo-v2-root min-h-screen flex overflow-x-clip">
      {/* Desktop Contextual Sidebar */}
      <aside
        className={`hidden lg:flex flex-col fixed inset-y-0 left-0 z-30 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-150 ${
          prefs.sidebarCollapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderSidebarNav(prefs.sidebarCollapsed)}
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex bg-slate-950/40"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileDrawerOpen(false);
          }}
        >
          <aside className="w-72 max-w-[85vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 relative">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute top-3 right-3 p-1.5 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng menu"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarNav(false)}
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-150 ${
          prefs.sidebarCollapsed ? 'lg:pl-16' : 'lg:pl-60'
        }`}
      >
        {/* Slim Top Navigation Bar (56px) */}
        <header className="sticky top-0 z-30 h-14 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-3 sm:px-5 flex items-center justify-between gap-3">
          {/* Left: Menu + Breadcrumb */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden w-10 h-10 -ml-1.5 flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="w-5 h-5" />
            </button>

            <nav className="flex items-center gap-1.5 text-xs sm:text-sm min-w-0" aria-label="Đường dẫn trang">
              <button
                type="button"
                onClick={() => navigateV2(null, null, null)}
                className="font-semibold text-[#0829BE] dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {activeCategory ? 'Ứng dụng' : 'NEXO V2'}
              </button>
              {activeCategory && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <button
                    type="button"
                    onClick={() => navigateV2(activeCategory.id, null, null)}
                    className={`truncate whitespace-nowrap cursor-pointer ${
                      activeSubModule
                        ? 'text-slate-600 dark:text-slate-300 hover:underline'
                        : 'font-semibold text-[#0F172A] dark:text-white'
                    }`}
                  >
                    {activeCategory.labelVi}
                  </button>
                </>
              )}
              {activeSubModule && (
                <>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0 hidden sm:inline" />
                  <span className="font-semibold text-[#0F172A] dark:text-white truncate hidden sm:inline">
                    {activeSubModule.labelVi}
                  </span>
                </>
              )}
            </nav>
          </div>

          {/* Right: Compact Search + Actions + V1/V2 Switcher + Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F6F8FC] dark:bg-slate-950 px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:border-[#087BFA] transition-colors cursor-pointer whitespace-nowrap"
              aria-label="Tìm nhanh (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">Tìm nhanh</span>
              <kbd className="hidden xl:inline text-[10px] text-slate-400 border border-slate-200 dark:border-slate-700 rounded px-1">
                Ctrl+K
              </kbd>
            </button>

            {/* Quick Create Menu */}
            <div className="relative hidden sm:block">
              <button
                type="button"
                onClick={() => setQuickCreateOpen((v) => !v)}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Tạo mới nhanh"
                aria-label="Tạo mới nhanh"
              >
                <Plus className="w-4 h-4" />
              </button>
              {quickCreateOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setQuickCreateOpen(false)} />
                  <div className="absolute right-0 mt-2 w-52 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-50">
                    {(
                      [
                        ['leads_crm', 'Khách hàng mới'],
                        ['orders_cod', 'Đơn hàng mới'],
                        ['inventory_catalog', 'Sản phẩm / SKU mới'],
                        ['tasks_calendar', 'Công việc mới'],
                        ['procurement_rfq', 'Yêu cầu mua hàng'],
                      ] as Array<[string, string]>
                    ).map(([id, label]) => {
                      const mod = getSubModuleById(id);
                      if (!mod) return null;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => handleOpenSubModule(mod)}
                          className="w-full text-left px-3.5 py-2 text-xs text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            {/* Notifications & Approvals */}
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              title="Thông báo & Phê duyệt"
              aria-label="Thông báo và phê duyệt"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#087BFA] text-[10px] font-semibold tabular-nums text-white flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>

            {/* Optional AI Copilot Drawer */}
            <button
              type="button"
              onClick={() => onQuickAction('open_copilot')}
              className="hidden sm:flex w-8 h-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-[#0829BE] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
              title="Mở trợ lý AI Copilot"
              aria-label="Trợ lý AI Copilot"
            >
              <Bot className="w-4 h-4" />
            </button>

            {/* Permanent V1 / V2 Switcher */}
            <div className="hidden md:block">
              <V2ViewSwitcher current="v2" onSwitch={requestSwitchUi} compact lang={lang} />
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((v) => !v)}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-[#087BFA] cursor-pointer"
                aria-label="Tài khoản người dùng"
              >
                <User className="w-4 h-4" />
              </button>
              {profileMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setProfileMenuOpen(false)} />
                  <div className="absolute right-0 mt-2 w-60 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg z-50 divide-y divide-slate-100 dark:divide-slate-800">
                    <div className="px-4 py-3">
                      <div className="text-xs font-semibold text-[#0F172A] dark:text-white truncate">{displayName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{roleLabel}</div>
                    </div>
                    <div className="p-1.5 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          requestSwitchUi('v1');
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium text-[#0829BE] dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40 cursor-pointer"
                      >
                        Chuyển về giao diện cổ điển V1
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleTheme();
                          setProfileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                        <span>{theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onToggleLang();
                          setProfileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>{lang === 'vi' ? 'Ngôn ngữ: Tiếng Việt' : 'Language: English'}</span>
                      </button>
                    </div>
                    <div className="p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Đăng xuất</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-24 lg:pb-8 min-w-0">
          {!activeCategory && (
            <V2ShowcaseHome
              displayName={displayName}
              prefs={prefs}
              leads={leads}
              orders={orders}
              products={products}
              tasks={tasks}
              notifications={notifications}
              isManager={isManager}
              isSuperAdmin={isSuperAdmin}
              canViewReports={canViewReports}
              onUpdatePrefs={updatePrefs}
              onApplyRolePreset={handleApplyRolePreset}
              onResetLayout={handleResetLayout}
              onOpenCategory={handleOpenCategory}
              onOpenSubModule={handleOpenSubModule}
              onToggleFavoriteCategory={handleToggleFavoriteCategory}
              onOpenNotifications={() => setNotifOpen(true)}
              onOpenQuickCreate={() => {
                const mod = getSubModuleById('orders_cod');
                if (mod) handleOpenSubModule(mod);
              }}
              onOpenSearch={() => setPaletteOpen(true)}
            />
          )}

          {activeCategory && !activeSubModule && (
            <V2CategoryShowcase
              category={activeCategory}
              displayMode={prefs.displayMode}
              complexityMode={prefs.complexityMode}
              favoriteSubModules={prefs.favoriteSubModules}
              recentRecords={prefs.recentRecords}
              isManager={isManager}
              isSuperAdmin={isSuperAdmin}
              canViewReports={canViewReports}
              onBackHome={() => navigateV2(null, null, null)}
              onOpenSubModule={handleOpenSubModule}
              onToggleFavoriteSub={handleToggleFavoriteSub}
            />
          )}

          {activeCategory && activeSubModule && (() => {
            const hubKind: V2OperationalHubKind | null =
              activeSubModule.id === 'leads_crm'
                ? 'leads'
                : activeSubModule.id === 'orders_cod'
                  ? 'orders'
                  : activeSubModule.id === 'inventory_catalog'
                    ? 'products'
                    : activeSubModule.id === 'tasks_calendar'
                      ? 'tasks'
                      : null;
            return (
              <div className="space-y-4 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => navigateV2(activeCategory.id, null, null)}
                      className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      aria-label={`Quay lại ${activeCategory.labelVi}`}
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <V2SubIcon icon={activeSubModule.icon} colorHex={activeCategory.accentHex} size="sm" />
                    <div className="min-w-0">
                      <h1 className="text-sm sm:text-base font-semibold text-[#0F172A] dark:text-white truncate">
                        {activeSubModule.labelVi}
                      </h1>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {activeCategory.labelVi}
                        {routeState.recordId ? ` · Hồ sơ ${routeState.recordId}` : ` · ${activeSubModule.descriptionVi}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {hubKind && (
                      <div
                        className="inline-flex items-center p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70"
                        role="group"
                        aria-label="Chế độ xem phân hệ"
                      >
                        <button
                          type="button"
                          onClick={() => setModuleViewMode('classic')}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                            moduleViewMode === 'classic'
                              ? 'bg-white dark:bg-slate-950 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Đầy đủ
                        </button>
                        <button
                          type="button"
                          onClick={() => setModuleViewMode('v2_table')}
                          className={`px-2 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                            moduleViewMode === 'v2_table'
                              ? 'bg-white dark:bg-slate-950 text-[#0F172A] dark:text-white border border-slate-200/80 dark:border-slate-700'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          Bảng V2
                        </button>
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={() => handleToggleFavoriteSub(activeSubModule.id)}
                      className="text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-[#0829BE] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap"
                    >
                      {prefs.favoriteSubModules.includes(activeSubModule.id) ? 'Đã ghim' : 'Ghim lối tắt'}
                    </button>
                  </div>
                </div>

                {/* MEGA 1290 — Record-level deep-link resolver & unauthorized/missing handler */}
                {routeState.recordId && (
                  <V2RecordBanner
                    mod={activeSubModule}
                    recordId={routeState.recordId}
                    leads={leads}
                    orders={orders}
                    products={products}
                    tasks={tasks}
                    isManager={isManager}
                    onClearRecord={() => navigateV2(activeCategory.id, activeSubModule.id, null)}
                  />
                )}

                {/* Reuse REAL V1 business module directly OR live V2DataTable/V2FormLayout hub */}
                <div className="min-w-0">
                  {hubKind && moduleViewMode === 'v2_table' ? (
                    <V2OperationalHub
                      kind={hubKind}
                      leads={leads}
                      orders={orders}
                      products={products}
                      tasks={tasks}
                      isManager={isManager}
                      onOpenRecord={(id) => navigateV2(activeCategory.id, activeSubModule.id, id)}
                      onOpenFullClassicEditor={() => setModuleViewMode('classic')}
                    />
                  ) : (
                    renderModuleWorkspace(activeSubModule, routeState.recordId)
                  )}
                </div>
              </div>
            );
          })()}

          {/* Quiet Footer */}
          <footer className="mt-10 pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <span>{APP_VERSION_INFO.appName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">v{APP_VERSION_INFO.version} (Build #{APP_VERSION_INFO.buildNumber})</span>
              <span aria-hidden="true">·</span>
              <span>{isDemoMode() ? 'Demo' : 'Production'}</span>
            </div>
            <button
              type="button"
              onClick={() => requestSwitchUi('v1')}
              className="hover:text-[#0829BE] dark:hover:text-blue-400 cursor-pointer"
            >
              Chuyển sang giao diện cổ điển V1
            </button>
          </footer>
        </main>
      </div>

      {/* Mobile Essential Bottom Navigation (compact <= 56px to respect 15% sticky cap) */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center pb-safe"
        aria-label="Điều hướng chính trên di động"
      >
        <button
          type="button"
          onClick={() => navigateV2(null, null, null)}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full cursor-pointer ${
            !activeCategory ? 'text-[#0829BE] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Trang chủ</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const first = V2_CATEGORIES[1];
            handleOpenCategory(first);
          }}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full cursor-pointer ${
            activeCategory?.id === 'sales' ? 'text-[#0829BE] dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          <LayoutGrid className="w-4 h-4" />
          <span>Kinh doanh</span>
        </button>
        <button
          type="button"
          onClick={() => setPaletteOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Search className="w-4 h-4" />
          <span>Tìm kiếm</span>
        </button>
        <button
          type="button"
          onClick={() => setNotifOpen(true)}
          className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <Bell className="w-4 h-4" />
          <span>Thông báo</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium h-full text-slate-500 dark:text-slate-400 cursor-pointer"
        >
          <MoreHorizontal className="w-4 h-4" />
          <span>Thêm</span>
        </button>
      </nav>

      {/* Overlays */}
      <V2CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        leads={leads}
        orders={orders}
        products={products}
        tasks={tasks}
        isManager={isManager}
        isSuperAdmin={isSuperAdmin}
        canViewReports={canViewReports}
        favoriteSubModules={prefs.favoriteSubModules}
        recentSearches={prefs.recentSearches}
        onRememberSearch={handleRememberSearch}
        onSelectCategory={handleOpenCategory}
        onSelectSubModule={(mod) => handleOpenSubModule(mod)}
        onSelectRecord={handleSelectRecord}
      />

      <V2NotificationDrawer
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        tasks={tasks}
        onMarkRead={onMarkNotificationRead}
        onMarkAllRead={onMarkAllNotificationsRead}
        onNavigateModule={(mod) => handleOpenSubModule(mod)}
      />

      <V2UnsavedSwitchModal
        open={unsavedSwitchOpen}
        targetLabel="giao diện cổ điển V1"
        onCancel={() => setUnsavedSwitchOpen(false)}
        onConfirm={() => {
          setUnsavedSwitchOpen(false);
          updatePrefs({ preferredUi: 'v1' });
          onSwitchToV1(activeSubModule);
        }}
      />
    </div>
  );
};
