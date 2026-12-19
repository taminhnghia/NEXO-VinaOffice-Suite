import React, { useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  BarChart3,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Crown,
  Eye,
  EyeOff,
  FileBarChart2,
  FileSignature,
  Globe,
  Grid2x2,
  Inbox,
  Lock,
  LogOut,
  MapPin,
  Moon,
  Scale,
  Search,
  Settings,
  ShoppingCart,
  Stamp,
  Store,
  Sun,
  Warehouse,
  X,
} from 'lucide-react';
import type { ErpSubModuleId } from '../types/erpTypes';
import type { Language, RoleWorkspaceMode, ThemeMode } from '../types';
import { PWAInstallButton } from './PWAControls';

export interface MobileNavItemDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
  activeClass: string;
}

export interface MobileNavSectionDef {
  id: string;
  title: string;
  titleColor: string;
  items: MobileNavItemDef[];
}

interface ErpMobileQuickDest {
  id: ErpSubModuleId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ERP_MOBILE_QUICK_DESTS: ErpMobileQuickDest[] = [
  {
    id: 'enterprise_suite',
    label: 'Kiểm soát 360° & Dự báo',
    shortDesc: 'Điều hành chuỗi, What-If 90 ngày',
    icon: Crown,
  },
  {
    id: 'sales_fmcg',
    label: 'Bán hàng FMCG & Đơn SO',
    shortDesc: 'Báo giá, bảng giá & đơn bán hàng',
    icon: ShoppingCart,
  },
  {
    id: 'warehouse_wms',
    label: 'Kho vận WMS & FEFO',
    shortDesc: 'Nhập PO, xuất lô & kiểm soát HSD',
    icon: Warehouse,
  },
  {
    id: 'accounting_gl',
    label: 'Kế toán & Công nợ 131/331',
    shortDesc: 'Sổ cái TT200, tuổi nợ & bù trừ',
    icon: Scale,
  },
  {
    id: 'cash_treasury',
    label: 'Két tiền mặt & Thu chi',
    shortDesc: 'Chốt ca tiền mặt & nộp quỹ',
    icon: Banknote,
  },
  {
    id: 'approvals',
    label: 'Phê duyệt Đa cấp',
    shortDesc: 'Duyệt đơn, chi phí & hạn mức',
    icon: Stamp,
  },
  {
    id: 'esign',
    label: 'Ký tên điện tử',
    shortDesc: 'Ký số cảm ứng & xác thực SHA-256',
    icon: FileSignature,
  },
  {
    id: 'dms_franchise',
    label: 'Tuyến Sales DMS & Đại lý',
    shortDesc: 'Check-in tuyến & nhượng quyền',
    icon: MapPin,
  },
];

interface MobileNavigationDrawerProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  theme: ThemeMode;
  activeTab: string;
  erpSubModule: ErpSubModuleId;
  activeDisplayName: string;
  roleLabel: string;
  workspaceMode: RoleWorkspaceMode;
  onChangeWorkspaceMode: (mode: RoleWorkspaceMode) => void;
  navSections: MobileNavSectionDef[];
  canViewReports: boolean;
  isManagerRole: boolean;
  staffPreviewMode: boolean;
  privacyBlur: boolean;
  quickTasksLabel: string;
  signOutLabel: string;
  switchToManagerLabel: string;
  switchToStaffLabel: string;
  onSelectTab: (tabId: string) => void;
  onSelectErpModule: (sub: ErpSubModuleId) => void;
  onOpenErpLauncher: () => void;
  onOpenLanding: () => void;
  onOpenWiki: () => void;
  onToggleQuickWidget: () => void;
  onOpenDailyBrief: () => void;
  onTogglePrivacyBlur: () => void;
  onLockScreen: () => void;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onToggleStaffPreview: () => void;
  onSignOut: () => void;
}

export const MobileNavigationDrawer: React.FC<MobileNavigationDrawerProps> = ({
  open,
  onClose,
  lang,
  theme,
  activeTab,
  erpSubModule,
  activeDisplayName,
  roleLabel,
  workspaceMode,
  onChangeWorkspaceMode,
  navSections,
  canViewReports,
  isManagerRole,
  staffPreviewMode,
  privacyBlur,
  quickTasksLabel,
  signOutLabel,
  switchToManagerLabel,
  switchToStaffLabel,
  onSelectTab,
  onSelectErpModule,
  onOpenErpLauncher,
  onOpenLanding,
  onOpenWiki,
  onToggleQuickWidget,
  onOpenDailyBrief,
  onTogglePrivacyBlur,
  onLockScreen,
  onToggleLang,
  onToggleTheme,
  onToggleStaffPreview,
  onSignOut,
}) => {
  const [query, setQuery] = useState('');
  const [erpExpanded, setErpExpanded] = useState(activeTab === 'erp');

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    setErpExpanded(activeTab === 'erp');
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, activeTab, onClose]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    if (!normalizedQuery) return navSections;
    return navSections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            item.label.toLowerCase().includes(normalizedQuery) ||
            sec.title.toLowerCase().includes(normalizedQuery)
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [navSections, normalizedQuery]);

  const filteredErpDests = useMemo(() => {
    if (!normalizedQuery) return ERP_MOBILE_QUICK_DESTS;
    return ERP_MOBILE_QUICK_DESTS.filter(
      (d) =>
        d.label.toLowerCase().includes(normalizedQuery) ||
        d.shortDesc.toLowerCase().includes(normalizedQuery) ||
        'erp'.includes(normalizedQuery)
    );
  }, [normalizedQuery]);

  if (!open) return null;

  const quickShortcuts: Array<{
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tone: string;
  }> = [
    {
      id: 'pos',
      label: lang === 'vi' ? 'POS Quầy' : 'POS',
      icon: Store,
      tone: 'text-emerald-600 dark:text-emerald-400',
    },
    {
      id: 'inbox',
      label: lang === 'vi' ? 'Hộp thư' : 'Inbox',
      icon: Inbox,
      tone: 'text-sky-600 dark:text-sky-400',
    },
    {
      id: 'inventory',
      label: lang === 'vi' ? 'Kho vận' : 'Stock',
      icon: Warehouse,
      tone: 'text-amber-600 dark:text-amber-400',
    },
    ...(canViewReports
      ? [
          {
            id: 'reports',
            label: lang === 'vi' ? 'Báo cáo' : 'Reports',
            icon: BarChart3,
            tone: 'text-rose-600 dark:text-rose-400',
          },
        ]
      : [
          {
            id: 'tasks',
            label: lang === 'vi' ? 'Công việc' : 'Tasks',
            icon: CheckSquare,
            tone: 'text-violet-600 dark:text-violet-400',
          },
        ]),
  ];

  return (
    <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Menu điều hướng di động">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-950/55 backdrop-blur-xs"
        onClick={onClose}
      />

      {/* Slide-Over Mobile Navigation Drawer */}
      <aside className="relative w-[320px] max-w-[88vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 rounded-r-3xl flex flex-col z-10 shadow-2xl pt-safe pb-safe overflow-hidden">
        {/* Compact Sticky Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/nexo-logo.png"
              alt="Logo NEXO"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-contain shrink-0"
            />
            <div className="min-w-0">
              <div className="font-display text-sm font-bold text-slate-900 dark:text-white leading-tight truncate">
                NEXO
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {activeDisplayName} · {roleLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white active:scale-95 transition-transform cursor-pointer"
            aria-label={lang === 'vi' ? 'Đóng menu điều hướng' : 'Close navigation menu'}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Search + Role Mode Filter */}
        <div className="px-3.5 pt-2.5 pb-2.5 space-y-2 border-b border-slate-100 dark:border-slate-800 shrink-0 bg-slate-50/50 dark:bg-slate-950/30">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'vi' ? 'Tìm nhanh mục hoặc phân hệ ERP...' : 'Search module or ERP app...'
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* 4-Way Workspace Mode Segmented Switcher */}
          <div className="grid grid-cols-4 gap-1 p-0.5 rounded-xl bg-slate-200/70 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
            {(
              [
                {
                  id: 'all',
                  vi: 'Tất cả',
                  en: 'All',
                  activeStyle: 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500',
                },
                {
                  id: 'sales',
                  vi: 'Bán hàng',
                  en: 'Sales',
                  activeStyle: 'bg-blue-600 text-white shadow-xs dark:bg-blue-500',
                },
                {
                  id: 'warehouse',
                  vi: 'Kho',
                  en: 'Stock',
                  activeStyle: 'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950',
                },
                {
                  id: 'accounting',
                  vi: 'Kế toán',
                  en: 'Finance',
                  activeStyle: 'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500',
                },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChangeWorkspaceMode(m.id)}
                className={`min-h-[34px] rounded-lg text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  workspaceMode === m.id
                    ? m.activeStyle
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {lang === 'vi' ? m.vi : m.en}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Navigation Body (Maximized vertical breathing room) */}
        <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4">
          {/* 4-Slot Quick Thumb Shortcuts */}
          {!normalizedQuery && (
            <div className="grid grid-cols-4 gap-1.5">
              {quickShortcuts.map((sc) => {
                const Icon = sc.icon;
                const active = activeTab === sc.id;
                return (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      onSelectTab(sc.id);
                      onClose();
                    }}
                    className={`min-h-[58px] flex flex-col items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-center transition-colors active:scale-95 cursor-pointer ${
                      active
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200/80 bg-slate-50/70 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300'
                    }`}
                  >
                    <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-indigo-600 dark:text-indigo-400' : sc.tone}`} />
                    <span className="text-[10px] font-semibold leading-tight truncate max-w-full">
                      {sc.label}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Expandable ERP Quick Menu inside Mobile Drawer */}
          {(filteredErpDests.length > 0 || !normalizedQuery) && (
            <div className="rounded-2xl border border-indigo-200/80 bg-indigo-50/35 dark:border-indigo-900/70 dark:bg-indigo-950/20 overflow-hidden">
              <button
                type="button"
                onClick={() => setErpExpanded((v) => !v)}
                className="w-full min-h-[46px] flex items-center justify-between gap-2 px-3.5 py-2 text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white dark:bg-indigo-500">
                    <Crown className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-indigo-950 dark:text-indigo-100 truncate">
                      {lang === 'vi' ? 'Trung tâm ERP NEXO' : 'NEXO ERP Suite'}
                    </div>
                    <div className="text-[10px] text-indigo-700/80 dark:text-indigo-300/80 truncate">
                      {lang === 'vi' ? '32 phân hệ liên kết nghiệp vụ' : '32 interlinked ERP modules'}
                    </div>
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-indigo-600 dark:text-indigo-400 transition-transform ${
                    erpExpanded || Boolean(normalizedQuery) ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {(erpExpanded || Boolean(normalizedQuery)) && (
                <div className="border-t border-indigo-100 dark:border-indigo-900/60 bg-white/90 dark:bg-slate-900/80 divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredErpDests.map((dest) => {
                    const Icon = dest.icon;
                    const active = activeTab === 'erp' && erpSubModule === dest.id;
                    return (
                      <button
                        key={dest.id}
                        type="button"
                        onClick={() => {
                          onSelectErpModule(dest.id);
                          onClose();
                        }}
                        className={`w-full min-h-[46px] flex items-center justify-between gap-2.5 px-3.5 py-2 text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-indigo-600 text-white dark:bg-indigo-500'
                            : 'text-slate-800 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              active ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'
                            }`}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{dest.label}</div>
                            <div
                              className={`text-[10px] truncate ${
                                active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {dest.shortDesc}
                            </div>
                          </div>
                        </div>
                        <ChevronRight
                          className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-slate-400'}`}
                        />
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenErpLauncher();
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50/70 dark:text-indigo-300 dark:hover:bg-indigo-950/50 cursor-pointer"
                  >
                    <Grid2x2 className="h-3.5 w-3.5" />
                    <span>
                      {lang === 'vi' ? 'Mở Kho ứng dụng 32 phân hệ ERP' : 'Open All 32 ERP Apps'}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Main Workspace Sections */}
          <nav aria-label="Danh mục chính" className="space-y-3.5">
            {filteredSections.length === 0 && filteredErpDests.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-400">
                {lang === 'vi' ? 'Không tìm thấy mục phù hợp.' : 'No matching menu item.'}
              </div>
            ) : (
              filteredSections.map((section) => (
                <div key={section.id} className="space-y-1">
                  <div className={`px-2 text-[11px] font-semibold ${section.titleColor}`}>
                    {section.title}
                  </div>
                  <div className="space-y-0.5">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            onClose();
                          }}
                          className={`w-full min-h-[44px] flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors active:scale-[0.98] cursor-pointer ${
                            active
                              ? item.activeClass
                              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Icon
                              className={`w-4 h-4 shrink-0 ${
                                active && item.id === 'erp' ? 'text-white' : item.iconColor
                              }`}
                            />
                            <span className="truncate">{item.label}</span>
                          </div>
                          {!active && <ChevronRight className="w-3.5 h-3.5 text-slate-300 dark:text-slate-700 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </nav>

          {/* Compact Scrollable Utilities & Preferences (Keeps footer uncluttered) */}
          {!normalizedQuery && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <div className="px-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {lang === 'vi' ? 'Tiện ích & Cài đặt nhanh' : 'Utilities & Quick Preferences'}
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onToggleQuickWidget();
                    onClose();
                  }}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <CheckSquare className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                  <span className="truncate">{quickTasksLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenDailyBrief();
                    onClose();
                  }}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-emerald-200/80 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30 text-xs font-medium text-emerald-700 dark:text-emerald-300 cursor-pointer"
                >
                  <FileBarChart2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{lang === 'vi' ? 'Chốt ngày' : 'Daily Brief'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onTogglePrivacyBlur();
                    onClose();
                  }}
                  className={`min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border text-xs font-medium cursor-pointer ${
                    privacyBlur
                      ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                      : 'border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {privacyBlur ? (
                    <EyeOff className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Eye className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{lang === 'vi' ? 'Ẩn số liệu' : 'Privacy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onLockScreen();
                    onClose();
                  }}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{lang === 'vi' ? 'Khóa màn hình' : 'Lock Screen'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'vi' ? 'Tiếng Việt' : 'English'}</span>
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {theme === 'dark' ? (
                    <Sun className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                  ) : (
                    <Moon className="w-3.5 h-3.5 shrink-0 text-indigo-600" />
                  )}
                  <span>
                    {theme === 'dark'
                      ? lang === 'vi'
                        ? 'Chế độ sáng'
                        : 'Light'
                      : lang === 'vi'
                        ? 'Chế độ tối'
                        : 'Dark'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenLanding();
                  }}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 text-xs font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  <span>{lang === 'vi' ? 'Trang giới thiệu' : 'Overview'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWiki();
                  }}
                  className="min-h-[42px] flex items-center justify-center gap-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Wiki HDSD</span>
                </button>
              </div>

              {isManagerRole && (
                <button
                  type="button"
                  onClick={() => {
                    onToggleStaffPreview();
                    onClose();
                  }}
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {staffPreviewMode ? switchToManagerLabel : switchToStaffLabel}
                </button>
              )}

              <PWAInstallButton
                lang={lang}
                isAuthenticated={true}
                isManager={isManagerRole}
                userName={activeDisplayName}
              />
            </div>
          )}
        </div>

        {/* Ultra-Slim 1-Row Sticky Bottom Bar */}
        <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 grid grid-cols-2 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              onSelectTab('settings');
              onClose();
            }}
            className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
              activeTab === 'settings'
                ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" />
            <span>{lang === 'vi' ? 'Cài đặt' : 'Settings'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="min-h-[44px] flex items-center justify-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 text-xs font-semibold text-red-600 dark:text-red-400 cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>{signOutLabel}</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
