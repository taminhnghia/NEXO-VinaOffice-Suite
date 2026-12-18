import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Blocks,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Database,
  Folder,
  FolderOpen,
  Grid3x3,
  History,
  LayoutGrid,
  Lock,
  Network,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Star,
  UserCircle2,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import {
  COMPANY_DEMO_ACCOUNTS,
  COMPANY_DEPARTMENTS,
  type CompanyDepartmentId,
} from '../../data/erpCompanyOrgMatrix';
import {
  ODOO_MODULE_SHOWCASE,
  buildRoleDashboardProfile,
  type OdooModuleShowcaseSpec,
  type ShowcasePreviewKind,
} from '../../data/erpRoleDashboardConfig';
import {
  UNIVERSAL_EMPLOYEE_MODULES,
  isModuleAllowedForRbac,
  isUniversalEmployeeModule,
  resolveEffectiveErpRbac,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
  type EffectiveErpRbac,
} from '../../utils/erpRbacContext';
import { openEmployeeProfileModal } from '../../utils/erpEmployeeOrgChart';
import { matchViQuery } from '../../utils/erpSearchEngine';

interface ErpRoleHomeDashboardProps {
  rbac: EffectiveErpRbac;
  state: ErpSuiteState | null;
  allModuleIds: ErpSubModuleId[];
  canSwitchRole: boolean;
  onOpenModule: (moduleId: ErpSubModuleId) => void;
  viewMode?: 'icons' | 'folders' | 'overview';
  searchQuery?: string;
  pinnedModules?: ErpSubModuleId[];
  recentModules?: ErpSubModuleId[];
  onTogglePin?: (moduleId: ErpSubModuleId) => void;
  onQuickCreateForModule?: (moduleId: ErpSubModuleId) => void;
  onOpenUniversalLookup?: () => void;
  onOpenAppStore?: () => void;
  onOpenSettings?: () => void;
}

const fmtVndCompact = (n: number): string => {
  if (!n || n <= 0) return 'Không duyệt tiền';
  if (n >= 1_000_000_000) return `${(n / 1_000_000_000).toFixed(1)} tỷ đ`;
  if (n >= 1_000_000) return `${Math.round(n / 1_000_000).toLocaleString('vi-VN')} tr đ`;
  return `${Math.round(n).toLocaleString('vi-VN')} đ`;
};

const KPI_TONE_CLASS: Record<string, string> = {
  default: 'text-slate-900 dark:text-white',
  indigo: 'text-indigo-700 dark:text-indigo-400',
  emerald: 'text-emerald-700 dark:text-emerald-400',
  amber: 'text-amber-700 dark:text-amber-400',
  rose: 'text-rose-600 dark:text-rose-400',
  sky: 'text-sky-700 dark:text-sky-400',
};

const EXECUTIVE_PRIORITY_MODULE_ORDER: ErpSubModuleId[] = [
  'reports_360',
  'hrm_suite',
  'enterprise_suite',
  'approvals',
  'sales_fmcg',
  'procurement_rfq',
  'warehouse_wms',
  'cash_treasury',
  'accounting_gl',
  'dms_franchise',
  'fleet',
  'mrp_qc',
  'retail_loyalty',
  'omnichannel_tax',
  'chain_finance',
  'chain_ops',
  'store_ops',
  'pos_restaurant',
  'esign',
  'power_governance',
  'planning_referrals',
  'maintenance',
  'rental',
  'timesheet_budget',
  'discuss',
  'docs_sheets_esg',
  'knowledge_lms',
  'events_surveys',
  'marketing_campaigns',
  'marketing_trade_promo',
  'marketing_content_social',
  'marketing_crm_leads',
  'studio',
  'nexo_tier1_suite',
  'nexo_frontier_suite',
  'nexo_apex_suite',
  'nexo_horizon_suite',
];

const getInitials = (name: string): string => {
  const parts = (name || 'NV').trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
};

interface ErpFolderBucketDef {
  id: string;
  title: string;
  moduleIds: ErpSubModuleId[];
}

const ERP_BUSINESS_FOLDERS: ErpFolderBucketDef[] = [
  {
    id: 'executive',
    title: 'Dashboard & Điều hành',
    moduleIds: [
      'reports_360',
      'enterprise_suite',
      'power_governance',
      'nexo_tier1_suite',
      'nexo_apex_suite',
      'nexo_frontier_suite',
      'nexo_horizon_suite',
    ],
  },
  {
    id: 'sales_dms',
    title: 'Kinh doanh, Bán lẻ & DMS',
    moduleIds: ['sales_fmcg', 'dms_franchise', 'retail_loyalty', 'omnichannel_tax', 'rental'],
  },
  {
    id: 'marketing_growth',
    title: 'Marketing, Thương hiệu & Tăng trưởng',
    moduleIds: [
      'marketing_campaigns',
      'marketing_trade_promo',
      'marketing_content_social',
      'marketing_crm_leads',
    ],
  },
  {
    id: 'supply_mrp',
    title: 'Kho vận, Mua hàng & Sản xuất',
    moduleIds: ['procurement_rfq', 'warehouse_wms', 'mrp_qc', 'fleet', 'maintenance'],
  },
  {
    id: 'finance',
    title: 'Tài chính, Kế toán & Ngân quỹ',
    moduleIds: ['cash_treasury', 'accounting_gl', 'chain_finance'],
  },
  {
    id: 'fnb_chain',
    title: 'Chuỗi F&B & Vận hành Cửa hàng',
    moduleIds: ['chain_ops', 'store_ops', 'pos_restaurant'],
  },
  {
    id: 'hr_people',
    title: 'Nhân sự HRM, Sơ đồ & Chấm công',
    moduleIds: ['hrm_suite', 'timesheet_budget', 'planning_referrals', 'knowledge_lms'],
  },
  {
    id: 'workplace',
    title: 'Tiện ích Chung Toàn Công ty',
    moduleIds: [
      'discuss',
      'approvals',
      'esign',
      'events_surveys',
      'docs_sheets_esg',
    ],
  },
  {
    id: 'studio_setup',
    title: 'Khởi tạo Setup Gốc & Studio',
    moduleIds: ['studio'],
  },
];

interface FolderTileItem {
  key: string;
  shortLabel: string;
  title: string;
  tagline: string;
  icon: React.ComponentType<{ className?: string }>;
  accentTextClass: string;
  iconTileClass: string;
  badgeCount: number;
  onClick: () => void;
}

interface BuiltErpFolder {
  id: string;
  title: string;
  items: FolderTileItem[];
  totalBadges: number;
}

const ErpFolderBrowserView: React.FC<{
  roleName: string;
  modules: OdooModuleShowcaseSpec[];
  state?: ErpSuiteState | null;
  rbac?: EffectiveErpRbac;
  searchQuery?: string;
  onOpenModule: (moduleId: ErpSubModuleId) => void;
  showAppsTile?: boolean;
  onOpenAppStore?: () => void;
  showSettingsTile?: boolean;
  onOpenSettings?: () => void;
}> = ({
  roleName,
  modules,
  state = null,
  rbac,
  searchQuery = '',
  onOpenModule,
  showAppsTile = false,
  onOpenAppStore,
  showSettingsTile = false,
  onOpenSettings,
}) => {
  const [openFolderId, setOpenFolderId] = useState<string | null>(null);
  const [expandAllFolders, setExpandAllFolders] = useState(false);

  const folders = useMemo<BuiltErpFolder[]>(() => {
    const byId = new Map<ErpSubModuleId, OdooModuleShowcaseSpec>();
    modules.forEach((m) => byId.set(m.id, m));
    const assigned = new Set<ErpSubModuleId>();

    const toTile = (mod: OdooModuleShowcaseSpec): FolderTileItem => {
      const live = rbac ? mod.liveSummary(state, rbac) : { badgeCount: 0 };
      return {
        key: mod.id,
        shortLabel: mod.shortLabel,
        title: mod.title,
        tagline: mod.tagline,
        icon: mod.icon,
        accentTextClass: mod.accentTextClass,
        iconTileClass: mod.iconTileClass,
        badgeCount: live.badgeCount || 0,
        onClick: () => onOpenModule(mod.id),
      };
    };

    const built: BuiltErpFolder[] = [];
    for (const def of ERP_BUSINESS_FOLDERS) {
      const items: FolderTileItem[] = [];
      for (const modId of def.moduleIds) {
        const spec = byId.get(modId);
        if (spec) {
          assigned.add(modId);
          items.push(toTile(spec));
        }
      }
      if (def.id === 'studio_setup') {
        if (showAppsTile && onOpenAppStore) {
          items.push({
            key: '__apps__',
            shortLabel: 'Ứng dụng',
            title: 'Kho Ứng dụng',
            tagline: 'Cài đặt & bật/tắt phân hệ',
            icon: Blocks,
            accentTextClass: 'text-violet-600 dark:text-violet-400',
            iconTileClass: 'bg-violet-600 text-white',
            badgeCount: 0,
            onClick: onOpenAppStore,
          });
        }
        if (showSettingsTile && onOpenSettings) {
          items.push({
            key: '__settings__',
            shortLabel: 'Cài đặt',
            title: 'Cài đặt & Phân quyền',
            tagline: 'Cài đặt hệ thống & Ma trận phân quyền RBAC',
            icon: Settings,
            accentTextClass: 'text-slate-700 dark:text-slate-300',
            iconTileClass: 'bg-slate-700 text-white',
            badgeCount: 0,
            onClick: onOpenSettings,
          });
        }
      }
      if (items.length > 0) {
        built.push({
          id: def.id,
          title: def.title,
          items,
          totalBadges: items.reduce((s, i) => s + i.badgeCount, 0),
        });
      }
    }

    const leftovers: FolderTileItem[] = [];
    for (const mod of modules) {
      if (!assigned.has(mod.id)) {
        leftovers.push(toTile(mod));
      }
    }
    if (leftovers.length > 0) {
      built.push({
        id: 'other',
        title: 'Phân hệ Mở rộng khác',
        items: leftovers,
        totalBadges: leftovers.reduce((s, i) => s + i.badgeCount, 0),
      });
    }

    return built;
  }, [modules, state, rbac, onOpenModule, showAppsTile, onOpenAppStore, showSettingsTile, onOpenSettings]);

  const activeFolder = useMemo(
    () => (openFolderId ? folders.find((f) => f.id === openFolderId) || null : null),
    [folders, openFolderId]
  );

  const hasSearch = searchQuery.trim().length > 0;
  const showAllExpanded = expandAllFolders || hasSearch;

  if (folders.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl py-12 text-center text-xs text-slate-500 dark:text-slate-400">
        Không tìm thấy ứng dụng hoặc thư mục nào khớp từ khóa &ldquo;{searchQuery}&rdquo;.
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl py-2 sm:py-3 space-y-3.5">
      {/* Top Meta Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-200">
            {folders.length}
          </span>{' '}
          thư mục nghiệp vụ theo quyền của{' '}
          <strong className="font-semibold text-slate-900 dark:text-white">{roleName}</strong>
          <span className="mx-1.5" aria-hidden="true">
            ·
          </span>
          <span>Bấm vào thư mục để mở các ứng dụng bên trong</span>
        </p>

        {!hasSearch && (
          <button
            type="button"
            onClick={() => {
              setExpandAllFolders((prev) => !prev);
              setOpenFolderId(null);
            }}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              expandAllFolders
                ? 'border-indigo-300 bg-indigo-50 text-indigo-700 dark:border-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {expandAllFolders ? (
              <Folder className="h-3.5 w-3.5" />
            ) : (
              <FolderOpen className="h-3.5 w-3.5" />
            )}
            <span>{expandAllFolders ? 'Thu gọn thư mục' : 'Mở sẵn tất cả thư mục'}</span>
          </button>
        )}
      </div>

      {/* Mode A: Single Opened Folder Drill-down */}
      {!showAllExpanded && activeFolder ? (
        <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setOpenFolderId(null)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Tất cả thư mục</span>
              </button>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {activeFolder.title}
              </h3>
            </div>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {activeFolder.items.length} ứng dụng
            </span>
          </div>

          <div className="grid grid-cols-3 gap-x-2 gap-y-4 sm:grid-cols-5 sm:gap-x-3 md:grid-cols-6 lg:grid-cols-8">
            {activeFolder.items.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={`${item.title} — ${item.tagline}`}
                  onClick={item.onClick}
                  className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
                >
                  <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-indigo-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-950 dark:group-hover:border-indigo-700">
                    <Icon className={`h-6 w-6 sm:h-[26px] sm:w-[26px] ${item.accentTextClass}`} />
                    {item.badgeCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                        {item.badgeCount > 99 ? '99+' : item.badgeCount}
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-400 line-clamp-1">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : showAllExpanded ? (
        /* Mode B: All Folders Expanded Inline */
        <div className="space-y-3.5">
          {folders.map((folder) => (
            <div
              key={folder.id}
              className="rounded-2xl border border-slate-200/85 bg-white p-4 shadow-2xs dark:border-slate-800 dark:bg-slate-900 space-y-3"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <FolderOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {folder.title}
                  </h3>
                </div>
                <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {folder.items.length} ứng dụng
                </span>
              </div>
              <div className="grid grid-cols-3 gap-x-2 gap-y-3.5 sm:grid-cols-5 sm:gap-x-2.5 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9">
                {folder.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      title={`${item.title} — ${item.tagline}`}
                      onClick={item.onClick}
                      className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
                    >
                      <div className="relative flex h-13 w-13 sm:h-14 sm:w-14 items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-indigo-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-950 dark:group-hover:border-indigo-700">
                        <Icon className={`h-5 w-5 sm:h-6 sm:w-6 ${item.accentTextClass}`} />
                        {item.badgeCount > 0 && (
                          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                            {item.badgeCount > 99 ? '99+' : item.badgeCount}
                          </span>
                        )}
                      </div>
                      <span className="mt-1.5 max-w-[92px] text-[11.5px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-400 line-clamp-1">
                        {item.shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* Mode C: Collapsed iOS-Style 4-Column Business Folder Cards */
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {folders.map((folder) => {
            const previewItems = folder.items.slice(0, 4);
            const previewLabels = folder.items
              .slice(0, 4)
              .map((i) => i.shortLabel)
              .join(' · ');

            return (
              <button
                key={folder.id}
                type="button"
                onClick={() => setOpenFolderId(folder.id)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-4 text-left shadow-2xs transition-all duration-150 hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md active:scale-[0.99] cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
              >
                <div className="flex items-start justify-between gap-3">
                  {/* 2x2 Mini App Icon Folder Thumbnail */}
                  <div className="grid h-[62px] w-[62px] shrink-0 grid-cols-2 gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/90 p-1.5 dark:border-slate-800 dark:bg-slate-950/75">
                    {[0, 1, 2, 3].map((slot) => {
                      const item = previewItems[slot];
                      if (!item) {
                        return (
                          <div
                            key={slot}
                            className="h-6 w-6 rounded-md bg-slate-200/50 dark:bg-slate-800/60"
                          />
                        );
                      }
                      const MiniIcon = item.icon;
                      return (
                        <div
                          key={item.key}
                          className={`flex h-6 w-6 items-center justify-center rounded-md ${item.iconTileClass}`}
                        >
                          <MiniIcon className="h-3.5 w-3.5" />
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-col items-end gap-1 pt-0.5">
                    <span className="font-mono text-[11px] font-medium text-slate-500 tabular-nums dark:text-slate-400">
                      {folder.items.length} ứng dụng
                    </span>
                    {folder.totalBadges > 0 && (
                      <span className="rounded-md bg-rose-600 px-1.5 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                        {folder.totalBadges > 99 ? '99+' : folder.totalBadges}
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900 transition-colors group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-400 line-clamp-1">
                      {folder.title}
                    </h3>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-all group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {previewLabels}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

/**
 * Clean, domain-grounded mini screen wireframe preview for each Odoo module card.
 * Helps employees visually recognize each screen before clicking in.
 */
const ScreenMiniShowcase: React.FC<{ kind: ShowcasePreviewKind }> = ({ kind }) => {
  switch (kind) {
    case 'executive_cockpit':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="grid grid-cols-3 gap-1.5">
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-7 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-10 rounded bg-indigo-500/85" />
            </div>
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-6 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-9 rounded bg-emerald-500/85" />
            </div>
            <div className="rounded bg-white px-2 py-1 border border-slate-200/70 dark:bg-slate-900 dark:border-slate-800">
              <div className="h-1.5 w-8 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="mt-1 h-2 w-7 rounded bg-amber-500/85" />
            </div>
          </div>
          <div className="flex items-end gap-1.5 pt-1 px-0.5">
            {[42, 58, 50, 74, 65, 88, 96, 80].map((h, i) => (
              <div
                key={i}
                style={{ height: `${Math.round(h * 0.34)}px` }}
                className={`flex-1 rounded-t-xs ${
                  i >= 5 ? 'bg-indigo-500/80 dark:bg-indigo-400/80' : 'bg-slate-300/90 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>
        </div>
      );

    case 'sales_orders':
      return (
        <div className="grid h-24 w-full grid-cols-3 gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          {[
            { label: 'Báo giá', bar: 'bg-sky-500', cards: 2 },
            { label: 'Chốt SO', bar: 'bg-blue-600', cards: 3 },
            { label: 'Đã giao', bar: 'bg-emerald-500', cards: 2 },
          ].map((col) => (
            <div
              key={col.label}
              className="flex flex-col gap-1 rounded bg-white/90 p-1.5 border border-slate-200/60 dark:bg-slate-900 dark:border-slate-800"
            >
              <div className="flex items-center justify-between">
                <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
                  {col.label}
                </span>
                <span className={`h-1.5 w-3 rounded-xs ${col.bar}`} />
              </div>
              {Array.from({ length: col.cards }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-3 rounded-xs bg-slate-100 border border-slate-200/70 dark:bg-slate-800 dark:border-slate-700"
                />
              ))}
            </div>
          ))}
        </div>
      );

    case 'warehouse_bins':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between text-[9px] font-medium text-slate-500 dark:text-slate-400">
            <span>ZONE A · KỆ BIN FEFO</span>
            <span className="font-mono text-amber-700 dark:text-amber-400">HSD &lt; 30N</span>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {['A1-01', 'A1-02', 'A2-01', 'A2-02', 'B1-01', 'B1-02', 'B2-01', 'B2-02'].map((bin, i) => (
              <div
                key={bin}
                className={`rounded px-1 py-1 text-center font-mono text-[9px] font-semibold border ${
                  i === 1 || i === 6
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                {bin}
              </div>
            ))}
          </div>
        </div>
      );

    case 'cash_vault':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between">
            <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400">
              KÉT CHI NHÁNH &amp; NỘP COD
            </span>
            <span className="font-mono text-[9px] font-bold text-emerald-700 dark:text-emerald-400">
              +100% KHỚP
            </span>
          </div>
          <div className="space-y-1.5">
            {[
              { name: 'Quỹ Tổng', pct: '82%', color: 'bg-emerald-500' },
              { name: 'CH Quận 1', pct: '56%', color: 'bg-teal-500' },
              { name: 'COD Giao nhận', pct: '38%', color: 'bg-amber-500' },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-2">
                <span className="w-16 truncate text-[9px] text-slate-600 dark:text-slate-400">
                  {row.name}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-xs bg-slate-200/80 dark:bg-slate-800">
                  <div className={`h-full ${row.color}`} style={{ width: row.pct }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'accounting_ledger':
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="grid grid-cols-4 gap-1 border-b border-slate-200 pb-1 text-[9px] font-semibold text-slate-500 dark:border-slate-800 dark:text-slate-400">
            <span>TK</span>
            <span className="col-span-2">Diễn giải TT200</span>
            <span className="text-right">Phát sinh</span>
          </div>
          {[
            { tk: '131', desc: 'Thu công nợ SO', amt: '48.5tr', tone: 'text-emerald-700 dark:text-emerald-400' },
            { tk: '111', desc: 'Nộp két chi nhánh', amt: '24.0tr', tone: 'text-slate-700 dark:text-slate-300' },
            { tk: '331', desc: 'Thanh toán NCC', amt: '19.2tr', tone: 'text-rose-600 dark:text-rose-400' },
          ].map((r) => (
            <div key={r.tk} className="grid grid-cols-4 gap-1 text-[9px] font-mono">
              <span className="font-bold text-indigo-700 dark:text-indigo-400">{r.tk}</span>
              <span className="col-span-2 truncate font-sans text-slate-600 dark:text-slate-300">
                {r.desc}
              </span>
              <span className={`text-right font-semibold tabular-nums ${r.tone}`}>{r.amt}</span>
            </div>
          ))}
        </div>
      );

    case 'hrm_org':
      return (
        <div className="flex h-24 w-full flex-col items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="rounded border border-indigo-300 bg-white px-2.5 py-1 text-[9px] font-bold text-indigo-700 dark:border-indigo-700 dark:bg-slate-900 dark:text-indigo-300">
            BOD / CEO
          </div>
          <div className="h-2.5 w-px bg-slate-300 dark:bg-slate-700" />
          <div className="relative flex w-4/5 items-start justify-between border-t border-slate-300 pt-2 dark:border-slate-700">
            {['CFO', 'CCO', 'HRD', 'SCM'].map((node) => (
              <div
                key={node}
                className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[9px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {node}
              </div>
            ))}
          </div>
        </div>
      );

    case 'dms_route':
    case 'fleet_map':
      return (
        <div className="relative flex h-24 w-full items-center justify-between overflow-hidden rounded-lg border border-slate-200/80 bg-slate-50/90 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/70">
          <svg
            viewBox="0 0 220 68"
            className="h-full w-full"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M14 52 C 52 52, 58 18, 108 26 C 148 32, 162 14, 204 20"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeDasharray="4 3"
              className="text-sky-500 dark:text-sky-400"
            />
            <circle cx="14" cy="52" r="5" className="fill-indigo-600" />
            <circle cx="72" cy="28" r="4.5" className="fill-sky-500" />
            <circle cx="136" cy="25" r="4.5" className="fill-amber-500" />
            <circle cx="204" cy="20" r="5" className="fill-emerald-600" />
          </svg>
          <div className="pointer-events-none absolute left-2.5 top-2 text-[9px] font-mono font-semibold text-slate-500 dark:text-slate-400">
            KHO DC → 4 ĐIỂM · 18.4 KM
          </div>
          <div className="pointer-events-none absolute right-2.5 bottom-1.5 text-[9px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
            COD + POD
          </div>
        </div>
      );

    case 'pos_counter':
    case 'kds_kitchen':
      return (
        <div className="grid h-24 w-full grid-cols-12 gap-1.5 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="col-span-7 grid grid-cols-3 gap-1">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`rounded border ${
                  i === 0 || i === 4
                    ? 'border-rose-300 bg-rose-50 dark:border-rose-800 dark:bg-rose-950/50'
                    : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                }`}
              />
            ))}
          </div>
          <div className="col-span-5 flex flex-col justify-between rounded border border-slate-200 bg-white p-1.5 dark:border-slate-700 dark:bg-slate-900">
            <div className="space-y-1">
              <div className="h-1.5 w-full rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-4/5 rounded bg-slate-200 dark:bg-slate-700" />
              <div className="h-1.5 w-3/5 rounded bg-slate-200 dark:bg-slate-700" />
            </div>
            <div className="h-3.5 w-full rounded bg-rose-600/90 text-center text-[8px] font-bold leading-3.5 text-white">
              VIETQR
            </div>
          </div>
        </div>
      );

    case 'approval_flow':
    case 'esign_doc':
      return (
        <div className="flex h-24 w-full flex-col justify-center gap-2 rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between gap-1">
            {['Cấp 1 · Trình', 'Cấp 2 · Kế toán', 'Cấp 3 · BOD'].map((step, idx) => (
              <React.Fragment key={step}>
                <div
                  className={`flex-1 rounded border px-1.5 py-1 text-center text-[9px] font-semibold ${
                    idx < 2
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {step}
                </div>
                {idx < 2 && <span className="text-[10px] text-slate-400">→</span>}
              </React.Fragment>
            ))}
          </div>
          <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 dark:text-slate-400">
            <span>SHA-256 VERIFIED</span>
            <span className="text-indigo-700 dark:text-indigo-400">LUỒNG DUYỆT SỐ</span>
          </div>
        </div>
      );

    default:
      return (
        <div className="flex h-24 w-full flex-col justify-between rounded-lg border border-slate-200/80 bg-slate-50/90 p-2.5 dark:border-slate-800 dark:bg-slate-950/70">
          <div className="flex items-center justify-between">
            <div className="h-2 w-20 rounded bg-slate-300 dark:bg-slate-700" />
            <div className="h-2 w-10 rounded bg-indigo-500/80" />
          </div>
          <div className="space-y-1.5">
            <div className="h-2.5 w-full rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
            <div className="h-2.5 w-11/12 rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
            <div className="h-2.5 w-4/5 rounded bg-white border border-slate-200/80 dark:bg-slate-900 dark:border-slate-800" />
          </div>
        </div>
      );
  }
};

export const ErpRoleHomeDashboard: React.FC<ErpRoleHomeDashboardProps> = ({
  rbac,
  state,
  allModuleIds,
  canSwitchRole,
  onOpenModule,
  viewMode: controlledViewMode = 'icons',
  searchQuery: controlledSearchQuery,
  pinnedModules = [],
  recentModules = [],
  onTogglePin,
  onQuickCreateForModule,
  onOpenUniversalLookup,
  onOpenAppStore,
  onOpenSettings,
}) => {
  const [innerViewMode, setInnerViewMode] = useState<'showcase' | 'icons'>('showcase');
  const [innerSearchQuery, setInnerSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<CompanyDepartmentId | 'all'>('all');
  const [showLockedModules, setShowLockedModules] = useState(false);

  const searchQuery =
    typeof controlledSearchQuery === 'string' ? controlledSearchQuery : innerSearchQuery;
  const setSearchQuery = setInnerSearchQuery;
  const viewMode = innerViewMode;
  const setViewMode = setInnerViewMode;

  const profile = useMemo(() => buildRoleDashboardProfile(rbac, state), [rbac, state]);

  const { roleCoreSpecs, universalSpecs, allowedSpecs, lockedSpecs } = useMemo(() => {
    const core: OdooModuleShowcaseSpec[] = [];
    const universal: OdooModuleShowcaseSpec[] = [];
    const locked: OdooModuleShowcaseSpec[] = [];
    const seen = new Set<ErpSubModuleId>();

    // Prioritize role's explicit allowedModules order first so primary screens appear first!
    const rawAllowed = rbac.allowedModules || [];
    const isAll = (rawAllowed as string[]).includes('ALL');

    const orderedIds: ErpSubModuleId[] = isAll
      ? [
          ...EXECUTIVE_PRIORITY_MODULE_ORDER.filter((id) => allModuleIds.includes(id)),
          ...allModuleIds.filter((id) => !EXECUTIVE_PRIORITY_MODULE_ORDER.includes(id)),
        ]
      : [
          ...(rawAllowed as ErpSubModuleId[]).filter((id) => allModuleIds.includes(id)),
          ...UNIVERSAL_EMPLOYEE_MODULES.filter((id) => allModuleIds.includes(id)),
          ...allModuleIds.filter((id) => !(rawAllowed as ErpSubModuleId[]).includes(id)),
        ];

    for (const id of orderedIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const spec = ODOO_MODULE_SHOWCASE[id];
      if (!spec) continue;
      if (isModuleAllowedForRbac(rbac, id)) {
        if (isUniversalEmployeeModule(id)) {
          universal.push(spec);
        } else {
          core.push(spec);
        }
      } else {
        locked.push(spec);
      }
    }

    // Order universal modules consistently for instant muscle-memory recognition
    const orderedUniversal = UNIVERSAL_EMPLOYEE_MODULES.map((id) =>
      universal.find((u) => u.id === id)
    ).filter((s): s is OdooModuleShowcaseSpec => Boolean(s));

    return {
      roleCoreSpecs: core,
      universalSpecs: orderedUniversal,
      allowedSpecs: [...core, ...orderedUniversal],
      lockedSpecs: locked,
    };
  }, [rbac, allModuleIds]);

  const filterSpecs = (list: OdooModuleShowcaseSpec[]) => {
    const q = searchQuery.trim();
    if (!q) return list;
    return list.filter(
      (m) => matchViQuery(q, m.shortLabel, m.title, m.tagline, m.categoryLabel) > 0
    );
  };

  const filteredCore = useMemo(() => filterSpecs(roleCoreSpecs), [roleCoreSpecs, searchQuery]);
  const filteredUniversal = useMemo(() => filterSpecs(universalSpecs), [universalSpecs, searchQuery]);
  const filteredAllowed = useMemo(
    () => [...filteredCore, ...filteredUniversal],
    [filteredCore, filteredUniversal]
  );

  const pinnedSet = useMemo(() => new Set(pinnedModules), [pinnedModules]);

  const pinnedSpecs = useMemo(() => {
    const allowedMap = new Map(allowedSpecs.map((m) => [m.id, m]));
    return pinnedModules
      .map((id) => allowedMap.get(id))
      .filter((m): m is OdooModuleShowcaseSpec => Boolean(m));
  }, [allowedSpecs, pinnedModules]);

  const recentSpecs = useMemo(() => {
    const allowedMap = new Map(allowedSpecs.map((m) => [m.id, m]));
    return recentModules
      .filter((id) => !pinnedSet.has(id) && allowedMap.has(id))
      .slice(0, 4)
      .map((id) => allowedMap.get(id)!);
  }, [allowedSpecs, recentModules, pinnedSet]);

  const homeQuickActions = useMemo(() => {
    const defs: Array<{ moduleId: ErpSubModuleId; label: string }> = [
      { moduleId: 'sales_fmcg', label: 'Đơn bán SO' },
      { moduleId: 'warehouse_wms', label: 'Phiếu kho WMS' },
      { moduleId: 'cash_treasury', label: 'Phiếu Thu / Chi' },
      { moduleId: 'approvals', label: 'Phiếu Phê duyệt' },
      { moduleId: 'procurement_rfq', label: 'Đơn mua PO' },
    ];
    return defs.filter((d) => isModuleAllowedForRbac(rbac, d.moduleId));
  }, [rbac]);

  const roleSwitcherOptions = useMemo(() => {
    if (selectedDeptFilter === 'all') return COMPANY_DEMO_ACCOUNTS;
    return COMPANY_DEMO_ACCOUNTS.filter((a) => a.departmentId === selectedDeptFilter);
  }, [selectedDeptFilter]);

  const accountSpec = rbac.accountSpec;
  const displayName = accountSpec?.fullName || rbac.roleName;

  const permissionItems = [
    { label: 'Xem Giá vốn & Biên LN', ok: rbac.canViewCostAndMargin },
    { label: 'Phê duyệt Đơn hàng', ok: rbac.canApproveOrders },
    { label: 'Khóa / Mở sổ Kỳ KT', ok: rbac.canClosePeriod },
    { label: 'Xuất dữ liệu Excel', ok: rbac.canExportExcel },
    { label: 'Quản lý Bảng giá', ok: rbac.canManagePricing },
    { label: 'Thu hồi Lô hàng FEFO', ok: rbac.canRecallLots },
    { label: 'Vượt trần Guardrail', ok: rbac.canOverrideGuardrail },
    { label: 'Phát hành HĐĐT VAT', ok: rbac.canIssueVatInvoice },
  ];

  const qLower = searchQuery.trim().toLowerCase();
  const showAppsTile =
    !qLower || matchViQuery(qLower, 'ứng dụng app store kho phân hệ cài đặt') > 0;
  const showSettingsTile =
    !qLower || matchViQuery(qLower, 'cài đặt phân quyền rbac hệ thống settings') > 0;

  const canOpenReport360 = filteredAllowed.some((m) => m.id === 'reports_360');

  const renderQuickAccessWorkbenchStrip = () => {
    if (qLower) return null;
    if (pinnedSpecs.length === 0 && recentSpecs.length === 0 && homeQuickActions.length === 0) {
      return null;
    }
    return (
      <div className="rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
        {/* Pinned & Recent Row */}
        {(pinnedSpecs.length > 0 || recentSpecs.length > 0) && (
          <div className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 border-b border-slate-100 dark:border-slate-800/80">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
              <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
              <span>Truy cập nhanh:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1.5 flex-1 min-w-0">
              {pinnedSpecs.map((mod) => {
                const Icon = mod.icon;
                const live = mod.liveSummary(state, rbac);
                return (
                  <button
                    key={`home-pin-${mod.id}`}
                    type="button"
                    onClick={() => onOpenModule(mod.id)}
                    className="inline-flex h-7.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700 whitespace-nowrap transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-indigo-700"
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${mod.accentTextClass}`} />
                    <span>{mod.shortLabel}</span>
                    {live.badgeCount > 0 && (
                      <span className="font-mono text-[10px] font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                        {live.badgeCount}
                      </span>
                    )}
                  </button>
                );
              })}
              {recentSpecs.length > 0 && (
                <>
                  <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 hidden sm:inline-block" />
                  <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    <History className="h-3 w-3" />
                    <span>Vừa mở:</span>
                  </span>
                  {recentSpecs.map((mod) => (
                    <button
                      key={`home-rec-${mod.id}`}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="text-xs font-medium text-slate-600 hover:text-indigo-700 hover:underline underline-offset-4 dark:text-slate-300 dark:hover:text-indigo-400 whitespace-nowrap cursor-pointer"
                    >
                      {mod.shortLabel}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        )}

        {/* 1-Click Action Row */}
        {(homeQuickActions.length > 0 || onOpenUniversalLookup) && (
          <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/60 px-3.5 py-2 dark:bg-slate-950/40">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap mr-0.5">
                Thao tác 1 chạm:
              </span>
              {homeQuickActions.map((act) => (
                <button
                  key={`qa-${act.moduleId}`}
                  type="button"
                  onClick={() =>
                    onQuickCreateForModule
                      ? onQuickCreateForModule(act.moduleId)
                      : onOpenModule(act.moduleId)
                  }
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-300 hover:text-indigo-700 whitespace-nowrap transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700"
                >
                  <Plus className="h-3 w-3 text-indigo-600 dark:text-indigo-400" />
                  <span>{act.label}</span>
                </button>
              ))}
            </div>
            {onOpenUniversalLookup && (
              <button
                type="button"
                onClick={onOpenUniversalLookup}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                <Database className="h-3 w-3" />
                <span>Tra cứu chứng từ & Xuất CSV</span>
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  // =====================================================================
  // BUSINESS FOLDER VIEW ("Thư mục" — 2x2 icon folder cards)
  // =====================================================================
  if (controlledViewMode === 'folders') {
    return (
      <div className="space-y-3">
        {!qLower && <div className="mx-auto w-full max-w-6xl">{renderQuickAccessWorkbenchStrip()}</div>}
        {canOpenReport360 && !qLower && (
          <div className="mx-auto w-full max-w-6xl">
            <button
              type="button"
              onClick={() => onOpenModule('reports_360')}
              className="group w-full flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200/90 bg-white px-4 py-2.5 text-left transition-colors hover:border-teal-400 hover:bg-teal-50/40 dark:border-teal-900/70 dark:bg-slate-900 dark:hover:border-teal-700 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
                  <BarChart3 className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                    Trung tâm Báo cáo Tổng hợp 360° (9 trụ cột ERP)
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Bán hàng 7 chiều · XNT FEFO · Mua hàng NCC · DMS/COD · Hợp đồng · Thu chi & Tuổi nợ · Xuất Excel 10 sheet & PDF A4 CIP ROAR
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 group-hover:text-teal-800 dark:text-teal-400 whitespace-nowrap">
                <span>Mở Báo cáo 360°</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        )}
        <ErpFolderBrowserView
          roleName={rbac.roleName}
          modules={filteredAllowed}
          state={state}
          rbac={rbac}
          searchQuery={searchQuery}
          onOpenModule={onOpenModule}
          showAppsTile={showAppsTile}
          onOpenAppStore={onOpenAppStore}
          showSettingsTile={showSettingsTile}
          onOpenSettings={() =>
            onOpenSettings ? onOpenSettings() : onOpenModule('enterprise_suite')
          }
        />
      </div>
    );
  }

  // =====================================================================
  // COMPACT HIGH-DENSITY ODOO HOME GRID ("Lưới" — dense icon tiles)
  // =====================================================================
  if (controlledViewMode === 'icons') {
    return (
      <div className="mx-auto w-full max-w-6xl py-2 sm:py-3 space-y-3.5">
        {renderQuickAccessWorkbenchStrip()}
        {canOpenReport360 && !qLower && (
          <button
            type="button"
            onClick={() => onOpenModule('reports_360')}
            className="group w-full flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200/90 bg-white px-4 py-2.5 text-left transition-colors hover:border-teal-400 hover:bg-teal-50/40 dark:border-teal-900/70 dark:bg-slate-900 dark:hover:border-teal-700 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  Trung tâm Báo cáo Tổng hợp 360° (9 trụ cột ERP)
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  Lọc chéo đa chiều · Xuất 1 chạm Excel 10 sheet & In PDF A4 chuẩn CIP ROAR Coffee
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 group-hover:text-teal-800 dark:text-teal-400 whitespace-nowrap">
              <span>Mở ngay</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </button>
        )}
        <div className="grid grid-cols-3 gap-x-2 gap-y-3.5 sm:grid-cols-5 sm:gap-x-2.5 sm:gap-y-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9">
          {filteredAllowed.map((mod) => {
            const Icon = mod.icon;
            const live = mod.liveSummary(state, rbac);
            const isPinned = pinnedSet.has(mod.id);
            return (
              <div key={mod.id} className="group relative flex flex-col items-center text-center">
                <button
                  type="button"
                  title={`${mod.title} — ${mod.tagline}`}
                  onClick={() => onOpenModule(mod.id)}
                  className="flex flex-col items-center text-center focus:outline-none cursor-pointer"
                >
                  <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
                    <Icon className={`h-6 w-6 sm:h-[26px] sm:w-[26px] ${mod.accentTextClass}`} />
                    {live.badgeCount > 0 && (
                      <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                        {live.badgeCount > 99 ? '99+' : live.badgeCount}
                      </span>
                    )}
                  </div>
                  <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-400 line-clamp-1">
                    {mod.shortLabel}
                  </span>
                </button>
                {onTogglePin && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePin(mod.id);
                    }}
                    title={isPinned ? 'Bỏ ghim khỏi Truy cập nhanh' : 'Ghim vào Truy cập nhanh'}
                    aria-label={isPinned ? `Bỏ ghim ${mod.shortLabel}` : `Ghim ${mod.shortLabel}`}
                    className={`absolute top-0 left-1/2 -translate-x-8 -translate-y-1 flex h-5 w-5 items-center justify-center rounded-full border bg-white shadow-xs transition-opacity cursor-pointer dark:bg-slate-900 ${
                      isPinned
                        ? 'border-amber-300 text-amber-500 opacity-100 dark:border-amber-700'
                        : 'border-slate-200 text-slate-400 opacity-0 group-hover:opacity-100 hover:text-amber-500 dark:border-slate-700'
                    }`}
                  >
                    <Star className={`h-2.5 w-2.5 ${isPinned ? 'fill-current' : ''}`} />
                  </button>
                )}
              </div>
            );
          })}

          {/* Pinned at End of Grid: Ứng dụng (App Store) */}
          {showAppsTile && onOpenAppStore && (
            <button
              type="button"
              title="Kho Ứng dụng — Cài đặt & bật/tắt phân hệ"
              onClick={onOpenAppStore}
              className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
            >
              <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-violet-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-violet-700">
                <Blocks className="h-6 w-6 sm:h-[26px] sm:w-[26px] text-violet-600 dark:text-violet-400" />
              </div>
              <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-violet-700 dark:text-slate-200 dark:group-hover:text-violet-400 line-clamp-1">
                Ứng dụng
              </span>
            </button>
          )}

          {/* Pinned at End of Grid: Cài đặt (Settings & RBAC) */}
          {showSettingsTile && (
            <button
              type="button"
              title="Cài đặt hệ thống & Ma trận phân quyền RBAC"
              onClick={() => (onOpenSettings ? onOpenSettings() : onOpenModule('enterprise_suite'))}
              className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
            >
              <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
                <Settings className="h-6 w-6 sm:h-[26px] sm:w-[26px] text-slate-700 dark:text-slate-300" />
              </div>
              <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white line-clamp-1">
                Cài đặt
              </span>
            </button>
          )}
        </div>

        {filteredAllowed.length === 0 && !showAppsTile && !showSettingsTile && (
          <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            Không tìm thấy ứng dụng nào khớp từ khóa &ldquo;{searchQuery}&rdquo;.
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ===================================================================== */}
      {/* 1. ODOO PERSONALIZED ROLE WELCOME HERO & ROLE SWITCHER                */}
      {/* ===================================================================== */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          {/* Left: Identity & Clickable Odoo Profile / Manager */}
          <div className="flex items-start gap-3.5 min-w-0">
            <button
              type="button"
              onClick={() =>
                openEmployeeProfileModal({
                  roleId: rbac.roleId,
                  employeeCode: accountSpec?.employeeCode,
                  name: displayName,
                })
              }
              title="Bấm để mở Hồ sơ Nhân sự & Sơ đồ Tổ chức"
              className="flex h-13 w-13 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-base font-bold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              {getInitials(displayName)}
            </button>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                  {accountSpec?.employeeCode || 'RBAC'}
                </span>
                <span aria-hidden="true">·</span>
                <span>{rbac.departmentName}</span>
                <span aria-hidden="true">·</span>
                <span>Phạm vi: {rbac.allowedBranchScope}</span>
                {rbac.isDemoImpersonating && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-amber-700 dark:text-amber-400">
                      Đang xem góc nhìn Demo
                    </span>
                  </>
                )}
              </div>

              <h2 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900 dark:text-white text-balance">
                Xin chào,{' '}
                <button
                  type="button"
                  onClick={() =>
                    openEmployeeProfileModal({
                      roleId: rbac.roleId,
                      employeeCode: accountSpec?.employeeCode,
                      name: displayName,
                    })
                  }
                  className="text-indigo-700 hover:underline dark:text-indigo-400 cursor-pointer"
                >
                  {displayName}
                </button>{' '}
                <span className="font-medium text-slate-500 dark:text-slate-400 text-base">
                  — {rbac.roleName}
                </span>
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
                {profile.subline}
              </p>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {accountSpec?.reportsTo && (
                  <span>
                    Báo cáo trực tiếp:{' '}
                    <button
                      type="button"
                      onClick={() => openEmployeeProfileModal({ name: accountSpec.reportsTo })}
                      className="font-semibold text-slate-800 hover:text-indigo-700 hover:underline dark:text-slate-200 dark:hover:text-indigo-400 cursor-pointer"
                    >
                      {accountSpec.reportsTo}
                    </button>
                  </span>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  Hạn mức duyệt: <strong className="text-slate-800 dark:text-slate-200">{fmtVndCompact(rbac.approvalLimitVnd)}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Giá vốn:{' '}
                  <strong
                    className={
                      rbac.canViewCostAndMargin
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }
                  >
                    {rbac.canViewCostAndMargin ? 'Được xem' : 'Đang ẩn bảo mật'}
                  </strong>
                </span>
              </div>
            </div>
          </div>

          {/* Right: Quick My Profile + Org Chart Button */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                openEmployeeProfileModal({
                  roleId: rbac.roleId,
                  employeeCode: accountSpec?.employeeCode,
                  name: displayName,
                })
              }
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
            >
              <Network className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              Hồ sơ &amp; Sơ đồ cấp trên/dưới
            </button>
            {rbac.isDemoImpersonating && (
              <button
                type="button"
                onClick={() => setActiveDemoRoleId(null)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                Về tài khoản gốc
              </button>
            )}
          </div>
        </div>

        {/* Interactive 34-Role Preview Switcher Bar (for Admin / Manager Demo) */}
        {canSwitchRole && (
          <div className="mt-4 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0 mr-1">
                  Đổi góc nhìn 34 vai trò:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedDeptFilter('all')}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedDeptFilter === 'all'
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  Tất cả (34)
                </button>
                {COMPANY_DEPARTMENTS.map((dept) => (
                  <button
                    key={dept.id}
                    type="button"
                    onClick={() => setSelectedDeptFilter(dept.id)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedDeptFilter === dept.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {dept.shortName}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <UserCircle2 className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <select
                  aria-label="Chọn vai trò nhân sự để xem Bàn làm việc riêng"
                  value={rbac.roleId}
                  onChange={(e) => setActiveDemoRoleId(e.target.value || null)}
                  className="h-8.5 max-w-[320px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {roleSwitcherOptions.map((acc) => (
                    <option key={acc.roleId} value={acc.roleId}>
                      {acc.employeeCode} · {acc.titleVi} — {acc.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 2. 4-COLUMN ROLE-TAILORED LIVE KPI STRIP                              */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {profile.kpis.map((kpi) => {
          const allowed = isModuleAllowedForRbac(rbac, kpi.targetModule);
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => {
                if (allowed) onOpenModule(kpi.targetModule);
              }}
              className={`group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-colors dark:border-slate-800 dark:bg-slate-900 ${
                allowed ? 'hover:border-indigo-300 dark:hover:border-indigo-700 cursor-pointer' : 'cursor-default'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                {allowed && (
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400" />
                )}
              </div>
              <div
                className={`mt-2 font-mono text-2xl font-bold tracking-tight tabular-nums ${
                  KPI_TONE_CLASS[kpi.tone] || KPI_TONE_CLASS.default
                }`}
              >
                {kpi.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {kpi.hint}
              </div>
            </button>
          );
        })}
      </section>

      {/* ===================================================================== */}
      {/* 3. ODOO SCREEN SHOWCASE & VISUAL APP ICON LAUNCHER                    */}
      {/* ===================================================================== */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between dark:border-slate-800">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Màn hình &amp; Ứng dụng được cấp quyền cho {rbac.roleName}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {allowedSpecs.length} phân hệ đang mở · {lockedSpecs.length} phân hệ ẩn theo phân quyền · Bấm trực tiếp vào bất kỳ màn hình nào để làm việc ngay
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm màn hình..."
                className="h-8.5 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('showcase')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'showcase'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Showcase màn hình
              </button>
              <button
                type="button"
                onClick={() => setViewMode('icons')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  viewMode === 'icons'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                Lưới Biểu tượng
              </button>
            </div>
          </div>
        </div>

        {/* Section A: Role-Specific Operational Modules */}
        {filteredCore.length > 0 && (
          <div className="mt-4">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Phân hệ Nghiệp vụ theo Vai trò ({filteredCore.length})
              </div>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                Cấp theo chức danh &amp; phòng ban
              </span>
            </div>

            {viewMode === 'showcase' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredCore.map((mod) => {
                  const Icon = mod.icon;
                  const live = mod.liveSummary(state, rbac);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-indigo-400 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/90 dark:hover:border-indigo-500 cursor-pointer"
                    >
                      <div className="space-y-3">
                        <ScreenMiniShowcase kind={mod.previewKind} />
                        <div className="flex items-start gap-3">
                          <div
                            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:scale-105 ${mod.iconTileClass}`}
                          >
                            <Icon className="h-5 w-5" />
                            {live.badgeCount > 0 && (
                              <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                                {live.badgeCount}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {mod.categoryLabel}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-400 truncate">
                              {mod.title}
                            </h4>
                            <div
                              className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${mod.accentTextClass}`}
                            >
                              {live.primary}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                          {mod.tagline}
                        </p>
                      </div>
                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <span className="truncate">{live.secondary}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0">
                          Mở màn hình
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8">
                {filteredCore.map((mod) => {
                  const Icon = mod.icon;
                  const live = mod.liveSummary(state, rbac);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group flex flex-col items-center rounded-xl border border-transparent p-2 text-center transition-all hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <div
                        className={`relative flex h-12 w-12 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:-translate-y-0.5 group-hover:scale-105 ${mod.iconTileClass}`}
                      >
                        <Icon className="h-6 w-6" />
                        {live.badgeCount > 0 && (
                          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                            {live.badgeCount}
                          </span>
                        )}
                      </div>
                      <span className="mt-1.5 text-[11px] font-bold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-400 line-clamp-1">
                        {mod.shortLabel}
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 font-mono tabular-nums">
                        {live.primary}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Section B: Universal Everyday Modules Available to EVERY Employee */}
        {filteredUniversal.length > 0 && (
          <div className="mt-6 border-t border-slate-100 pt-5 dark:border-slate-800">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                  Tiện ích Chung Toàn Công ty ({filteredUniversal.length} phân hệ mọi nhân sự đều có)
                </h4>
                <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Ngày nghỉ phép, Thảo luận, Phê duyệt, Ký tên điện tử, Kiến thức &amp; Học tập, Sự kiện &amp; Khảo sát, Tài liệu, Ca làm &amp; Chấm công
                </p>
              </div>
            </div>

            {viewMode === 'showcase' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {filteredUniversal.map((mod) => {
                  const Icon = mod.icon;
                  const live = mod.liveSummary(state, rbac);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-slate-50/40 p-4 text-left transition-all hover:border-indigo-400 hover:bg-white hover:shadow-sm dark:border-slate-800 dark:bg-slate-950/40 dark:hover:border-indigo-500 dark:hover:bg-slate-900 cursor-pointer"
                    >
                      <div className="space-y-3">
                        <ScreenMiniShowcase kind={mod.previewKind} />
                        <div className="flex items-start gap-3">
                          <div
                            className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:scale-105 ${mod.iconTileClass}`}
                          >
                            <Icon className="h-5 w-5" />
                            {live.badgeCount > 0 && (
                              <span className="absolute -right-1.5 -top-1.5 flex min-w-[20px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums">
                                {live.badgeCount}
                              </span>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {mod.categoryLabel}
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 group-hover:text-indigo-700 dark:text-white dark:group-hover:text-indigo-400 truncate">
                              {mod.title}
                            </h4>
                            <div
                              className={`mt-0.5 font-mono text-xs font-semibold tabular-nums ${mod.accentTextClass}`}
                            >
                              {live.primary}
                            </div>
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 line-clamp-2">
                          {mod.tagline}
                        </p>
                      </div>
                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <span className="truncate">{live.secondary}</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap shrink-0">
                          Mở màn hình
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8">
                {filteredUniversal.map((mod) => {
                  const Icon = mod.icon;
                  const live = mod.liveSummary(state, rbac);
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      onClick={() => onOpenModule(mod.id)}
                      className="group flex flex-col items-center rounded-xl border border-transparent p-2 text-center transition-all hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/50 cursor-pointer"
                    >
                      <div
                        className={`relative flex h-12 w-12 items-center justify-center rounded-xl shadow-sm transition-transform group-hover:-translate-y-0.5 group-hover:scale-105 ${mod.iconTileClass}`}
                      >
                        <Icon className="h-6 w-6" />
                        {live.badgeCount > 0 && (
                          <span className="absolute -right-1 -top-1 flex min-w-[18px] items-center justify-center rounded-md bg-rose-600 px-1 py-0.5 font-mono text-[10px] font-bold leading-none text-white tabular-nums shadow-xs">
                            {live.badgeCount}
                          </span>
                        )}
                      </div>
                      <span className="mt-1.5 text-[11px] font-bold text-slate-900 group-hover:text-indigo-700 dark:text-slate-100 dark:group-hover:text-indigo-400 line-clamp-1">
                        {mod.shortLabel}
                      </span>
                      <span className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 font-mono tabular-nums">
                        {live.primary}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {filteredAllowed.length === 0 && (
          <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
            Không tìm thấy màn hình nào khớp từ khóa &ldquo;{searchQuery}&rdquo; trong phạm vi phân quyền của vai trò này.
          </div>
        )}

        {/* Collapsible Locked Modules Transparency Bar */}
        {lockedSpecs.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-3.5 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowLockedModules((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>
                {showLockedModules ? 'Ẩn' : 'Xem'} {lockedSpecs.length} phân hệ ngoài phạm vi phân quyền của {rbac.roleName}
              </span>
              {showLockedModules ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            {showLockedModules && (
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {lockedSpecs.map((mod) => {
                  const Icon = mod.icon;
                  return (
                    <div
                      key={mod.id}
                      className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 bg-slate-50/70 px-2.5 py-2 opacity-65 dark:border-slate-800 dark:bg-slate-950/60"
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        {mod.shortLabel}
                      </span>
                      <Lock className="ml-auto h-3 w-3 shrink-0 text-slate-400" />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* ===================================================================== */}
      {/* 4. DAILY FOCUS QUEUE + ACTIVE ROLE RBAC CAPABILITY MATRIX             */}
      {/* ===================================================================== */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left 7 Cols: Role Priority Actions */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-3 dark:border-slate-800">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Tác vụ trọng tâm hôm nay — {rbac.roleName}
            </h3>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Danh sách công việc ưu tiên tổng hợp trực tiếp từ dữ liệu vận hành theo đúng phòng ban
            </p>
          </div>

          <div className="mt-3 divide-y divide-slate-100 dark:divide-slate-800">
            {profile.focusTasks.map((task) => {
              const canOpen = isModuleAllowedForRbac(rbac, task.targetModule);
              return (
                <div
                  key={task.title}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                        {task.title}
                      </span>
                      {task.urgent && (
                        <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                          · Cần xử lý
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {task.detail}
                    </p>
                  </div>

                  {canOpen && (
                    <button
                      type="button"
                      onClick={() => onOpenModule(task.targetModule)}
                      className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-950"
                    >
                      {task.actionLabel}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 5 Cols: Active RBAC Capability Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Quyền hạn Thực thi (RBAC)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Áp dụng tức thì cho phiên đăng nhập hiện tại
              </p>
            </div>
            <ShieldCheck className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-400" />
          </div>

          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {permissionItems.map((perm) => (
              <div
                key={perm.label}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-950/60"
              >
                <span className="truncate font-medium text-slate-700 dark:text-slate-300">
                  {perm.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                    perm.ok
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {perm.ok ? (
                    <>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Được cấp
                    </>
                  ) : (
                    <>
                      <Lock className="h-3 w-3" />
                      Khóa
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

/**
 * Minimalist Odoo 6-Column Square White Icon Grid rendered on the Home Dashboard.
 * Respects disabledModules from App Store and pins "Ứng dụng" & "Cài đặt" at the end of the grid.
 */
interface DashboardOdooRoleStripProps {
  isManager: boolean;
  onLaunchErpModule: (moduleId: ErpSubModuleId) => void;
  onOpenFullRoleDashboard: () => void;
  disabledModules?: string[];
  searchQuery?: string;
  layoutMode?: 'icons' | 'folders';
  onOpenAppStore?: () => void;
  onOpenSettings?: () => void;
}

export const DashboardOdooRoleStrip: React.FC<DashboardOdooRoleStripProps> = ({
  isManager,
  onLaunchErpModule,
  onOpenFullRoleDashboard,
  disabledModules = [],
  searchQuery = '',
  layoutMode = 'icons',
  onOpenAppStore,
  onOpenSettings,
}) => {
  const [roleTick, setRoleTick] = useState(0);

  React.useEffect(() => {
    return subscribeDemoRoleChange(() => {
      setRoleTick((t) => t + 1);
    });
  }, []);

  const effectiveRbac = useMemo(() => {
    void roleTick;
    return resolveEffectiveErpRbac(null, isManager);
  }, [isManager, roleTick]);

  const disabledSet = useMemo(() => new Set(disabledModules), [disabledModules]);

  const allModules = useMemo(() => {
    const isAll = (effectiveRbac.allowedModules as string[]).includes('ALL');
    const rawIds: ErpSubModuleId[] = isAll
      ? EXECUTIVE_PRIORITY_MODULE_ORDER
      : [
          ...(effectiveRbac.allowedModules as ErpSubModuleId[]),
          ...UNIVERSAL_EMPLOYEE_MODULES,
        ];

    const seen = new Set<ErpSubModuleId>();
    const list: OdooModuleShowcaseSpec[] = [];
    for (const id of rawIds) {
      if (seen.has(id) || disabledSet.has(id)) continue;
      seen.add(id);
      const spec = ODOO_MODULE_SHOWCASE[id];
      if (spec) list.push(spec);
    }

    const q = searchQuery.trim();
    if (!q) return list;
    return list.filter(
      (m) => matchViQuery(q, m.shortLabel, m.title, m.tagline, m.categoryLabel) > 0
    );
  }, [effectiveRbac, disabledSet, searchQuery]);

  const qLower = searchQuery.trim().toLowerCase();
  const showAppsTile =
    !qLower || matchViQuery(qLower, 'ứng dụng app store kho phân hệ cài đặt') > 0;
  const showSettingsTile =
    !qLower || matchViQuery(qLower, 'cài đặt phân quyền rbac hệ thống settings') > 0;

  if (layoutMode === 'folders') {
    return (
      <ErpFolderBrowserView
        roleName={effectiveRbac.roleName}
        modules={allModules}
        searchQuery={searchQuery}
        onOpenModule={onLaunchErpModule}
        showAppsTile={showAppsTile}
        onOpenAppStore={() => (onOpenAppStore ? onOpenAppStore() : onOpenFullRoleDashboard())}
        showSettingsTile={showSettingsTile}
        onOpenSettings={() =>
          onOpenSettings ? onOpenSettings() : onLaunchErpModule('enterprise_suite')
        }
      />
    );
  }

  return (
    <section className="mx-auto w-full max-w-6xl py-2 sm:py-3">
      <div className="grid grid-cols-3 gap-x-2 gap-y-3.5 sm:grid-cols-5 sm:gap-x-2.5 sm:gap-y-4 md:grid-cols-6 lg:grid-cols-8 xl:grid-cols-9">
        {allModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <button
              key={mod.id}
              type="button"
              title={`${mod.title} — ${mod.tagline}`}
              onClick={() => onLaunchErpModule(mod.id)}
              className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
            >
              <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
                <Icon className={`h-6 w-6 sm:h-[26px] sm:w-[26px] ${mod.accentTextClass}`} />
              </div>
              <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-indigo-700 dark:text-slate-200 dark:group-hover:text-indigo-400 line-clamp-1">
                {mod.shortLabel}
              </span>
            </button>
          );
        })}

        {/* Pinned at End of Grid: Ứng dụng (App Store) */}
        {showAppsTile && (
          <button
            type="button"
            title="Kho Ứng dụng — Cài đặt & bật/tắt phân hệ"
            onClick={() => (onOpenAppStore ? onOpenAppStore() : onOpenFullRoleDashboard())}
            className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
          >
            <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-violet-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-violet-700">
              <Blocks className="h-6 w-6 sm:h-[26px] sm:w-[26px] text-violet-600 dark:text-violet-400" />
            </div>
            <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-violet-700 dark:text-slate-200 dark:group-hover:text-violet-400 line-clamp-1">
              Ứng dụng
            </span>
          </button>
        )}

        {/* Pinned at End of Grid: Cài đặt (Settings) */}
        {showSettingsTile && (
          <button
            type="button"
            title="Cài đặt hệ thống & Phân quyền RBAC"
            onClick={() => (onOpenSettings ? onOpenSettings() : onLaunchErpModule('enterprise_suite'))}
            className="group flex flex-col items-center text-center focus:outline-none cursor-pointer"
          >
            <div className="relative flex h-14 w-14 sm:h-[60px] sm:w-[60px] items-center justify-center rounded-xl border border-slate-200/85 bg-white shadow-xs transition-all duration-150 group-hover:-translate-y-0.5 group-hover:border-slate-300 group-hover:shadow-md group-active:scale-[0.97] dark:border-slate-800 dark:bg-slate-900 dark:group-hover:border-slate-700">
              <Settings className="h-6 w-6 sm:h-[26px] sm:w-[26px] text-slate-700 dark:text-slate-300" />
            </div>
            <span className="mt-1.5 max-w-[96px] text-[12px] font-medium leading-tight text-slate-800 transition-colors group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white line-clamp-1">
              Cài đặt
            </span>
          </button>
        )}
      </div>

      {allModules.length === 0 && !showAppsTile && !showSettingsTile && (
        <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
          Không tìm thấy ứng dụng nào khớp từ khóa &ldquo;{searchQuery}&rdquo;.
        </div>
      )}
    </section>
  );
};
