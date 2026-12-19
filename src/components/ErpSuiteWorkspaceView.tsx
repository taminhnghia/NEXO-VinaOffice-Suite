import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpCircle,
  ArrowUpRight,
  Award,
  Banknote,
  BarChart3,
  Bell,
  Blocks,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Car,
  Check,
  ChefHat,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Command,
  Compass,
  Crown,
  Database,
  Factory,
  FileSignature,
  FileSpreadsheet,
  Film,
  Folder,
  Gift,
  Grid2x2,
  Grid3x3,
  HardDrive,
  History,
  Home,
  Link2,
  MapPin,
  Megaphone,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Rocket,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Sparkles,
  Stamp,
  Star,
  Tag,
  Tv,
  Upload,
  UserCheck,
  UserCircle2,
  UserPlus,
  Users,
  UtensilsCrossed,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ErpModulesConfig,
  ErpSubModuleId,
  ErpSuiteState,
} from '../types/erpTypes';
import { memberAuthFetch } from '../utils/memberAuth';
import { safeReadApiJson } from '../utils/safeApiJson';
import { fetchErpCloudSnapshot, saveErpCloudSnapshot } from '../services/erpCloudSync';
import { COMPANY_DEMO_ACCOUNTS } from '../data/erpCompanyOrgMatrix';
import {
  getActiveDemoRoleId,
  isModuleAllowedForRbac,
  resolveEffectiveErpRbac,
  setActiveDemoRoleId,
  subscribeDemoRoleChange,
} from '../utils/erpRbacContext';
import { MobileModulePicker, type MobilePickerGroup } from './ui/CompactTabBar';
const ErpCoreModulesPanel = lazy(() => import('./erp/ErpCoreModulesPanel').then((m) => ({ default: m.ErpCoreModulesPanel })));
const ErpIndustryModulesPanel = lazy(() => import('./erp/ErpIndustryModulesPanel').then((m) => ({ default: m.ErpIndustryModulesPanel })));
const ErpCollabModulesPanel = lazy(() => import('./erp/ErpCollabModulesPanel').then((m) => ({ default: m.ErpCollabModulesPanel })));
const ErpGovernanceModulesPanel = lazy(() => import('./erp/ErpGovernanceModulesPanel').then((m) => ({ default: m.ErpGovernanceModulesPanel })));
const ErpOpsExtendedPanel = lazy(() => import('./erp/ErpOpsExtendedPanel').then((m) => ({ default: m.ErpOpsExtendedPanel })));
const ErpDigitalModulesPanel = lazy(() => import('./erp/ErpDigitalModulesPanel').then((m) => ({ default: m.ErpDigitalModulesPanel })));
const ErpSalesFmcgPanel = lazy(() => import('./erp/ErpSalesFmcgPanel').then((m) => ({ default: m.ErpSalesFmcgPanel })));
const ErpWarehouseWmsPanel = lazy(() => import('./erp/ErpWarehouseWmsPanel').then((m) => ({ default: m.ErpWarehouseWmsPanel })));
const ErpCashTreasuryPanel = lazy(() => import('./erp/ErpCashTreasuryPanel').then((m) => ({ default: m.ErpCashTreasuryPanel })));
const ErpChainOpsPanel = lazy(() => import('./erp/ErpChainOpsPanel').then((m) => ({ default: m.ErpChainOpsPanel })));
const ErpRetailLoyaltyPanel = lazy(() => import('./erp/ErpRetailLoyaltyPanel').then((m) => ({ default: m.ErpRetailLoyaltyPanel })));
const ErpChainFinancePanel = lazy(() => import('./erp/ErpChainFinancePanel').then((m) => ({ default: m.ErpChainFinancePanel })));
const ErpStoreOpsPanel = lazy(() => import('./erp/ErpStoreOpsPanel').then((m) => ({ default: m.ErpStoreOpsPanel })));
const ErpOmnichannelTaxPanel = lazy(() => import('./erp/ErpOmnichannelTaxPanel').then((m) => ({ default: m.ErpOmnichannelTaxPanel })));
const ErpDmsFranchisePanel = lazy(() => import('./erp/ErpDmsFranchisePanel').then((m) => ({ default: m.ErpDmsFranchisePanel })));
const ErpPowerGovernancePanel = lazy(() => import('./erp/ErpPowerGovernancePanel').then((m) => ({ default: m.ErpPowerGovernancePanel })));
const ErpEnterpriseSuitePanel = lazy(() => import('./erp/ErpEnterpriseSuitePanel').then((m) => ({ default: m.ErpEnterpriseSuitePanel })));
const ErpNexoTier1SuitePanel = lazy(() => import('./erp/ErpNexoTier1SuitePanel').then((m) => ({ default: m.ErpNexoTier1SuitePanel })));
const ErpNexoFrontierSuitePanel = lazy(() => import('./erp/ErpNexoFrontierSuitePanel').then((m) => ({ default: m.ErpNexoFrontierSuitePanel })));
const ErpNexoApexSuitePanel = lazy(() => import('./erp/ErpNexoApexSuitePanel').then((m) => ({ default: m.ErpNexoApexSuitePanel })));
const ErpNexoHorizonSuitePanel = lazy(() => import('./erp/ErpNexoHorizonSuitePanel').then((m) => ({ default: m.ErpNexoHorizonSuitePanel })));
const ErpReport360HubPanel = lazy(() => import('./erp/ErpReport360HubPanel').then((m) => ({ default: m.ErpReport360HubPanel })));
const ErpMarketingSuitePanel = lazy(() => import('./erp/ErpMarketingSuitePanel').then((m) => ({ default: m.ErpMarketingSuitePanel })));
const ErpQrGpsAttendancePanel = lazy(() => import('./erp/ErpQrGpsAttendancePanel').then((m) => ({ default: m.ErpQrGpsAttendancePanel })));
import { ERP_QUICK_CREATE_LABEL } from './erp/erpQuickCreateLabels';
import type { ErpDetailTarget } from './erp/ErpRecordDetailDrawer';
import type { AutomationHubTab } from './erp/ErpAutomationHubModal';
const ErpQuickCreateModal = lazy(() =>
  import('./erp/ErpQuickCreateModal').then((m) => ({ default: m.ErpQuickCreateModal }))
);
const ErpCommandPalette = lazy(() =>
  import('./erp/ErpCommandPalette').then((m) => ({ default: m.ErpCommandPalette }))
);
const ErpRecordDetailDrawer = lazy(() =>
  import('./erp/ErpRecordDetailDrawer').then((m) => ({ default: m.ErpRecordDetailDrawer }))
);
const ErpUniversalLookupDrawer = lazy(() =>
  import('./erp/ErpUniversalLookupDrawer').then((m) => ({ default: m.ErpUniversalLookupDrawer }))
);
const ErpExecutiveActionCenterDrawer = lazy(() =>
  import('./erp/ErpExecutiveActionCenterDrawer').then((m) => ({
    default: m.ErpExecutiveActionCenterDrawer,
  }))
);
const ErpDriveBackupModal = lazy(() =>
  import('./erp/ErpDriveBackupModal').then((m) => ({ default: m.ErpDriveBackupModal }))
);
const ErpVersionCenterModal = lazy(() =>
  import('./erp/ErpVersionCenterModal').then((m) => ({ default: m.ErpVersionCenterModal }))
);
const ErpBulkImportModal = lazy(() =>
  import('./erp/ErpBulkImportModal').then((m) => ({ default: m.ErpBulkImportModal }))
);
const ErpSetupWizardModal = lazy(() =>
  import('./erp/ErpSetupWizardModal').then((m) => ({ default: m.ErpSetupWizardModal }))
);
const ErpAutomationHubModal = lazy(() =>
  import('./erp/ErpAutomationHubModal').then((m) => ({ default: m.ErpAutomationHubModal }))
);
import { resolveTargetByCode } from './erp/erpOrderLinkResolver';
import {
  ERP_DIRECT_NAVIGATE_MODULE_EVENT,
  ERP_DIRECT_OPEN_RECORD_EVENT,
  canRbacOpenDetailTarget,
  openErpRecordDirect,
  type ErpDirectRecordRequest,
} from '../utils/erpDirectLink';
const ErpEmployeeProfileModal = lazy(() =>
  import('./erp/ErpEmployeeProfileModal').then((m) => ({ default: m.ErpEmployeeProfileModal }))
);
import { ErpRoleHomeDashboard } from './erp/ErpRoleHomeDashboard';
import { ERP_OPEN_ROLE_HOME_EVENT } from '../data/erpRoleDashboardConfig';
import { ErpModuleDashboard } from './erp/ErpModuleDashboard';
import {
  APP_VERSION_INFO,
  applyHardAppUpgrade,
  checkRemoteVersionUpdate,
  type RemoteVersionCheckResult,
} from '../config/appVersion';
import {
  ErpInterlinkFooterPanel,
  ErpMobileInterlinkSheet,
} from './erp/ErpNavigationAndInterlinkBar';
import {
  ERP_INTERLINK_GRAPH,
  ERP_WORKFLOW_FLOWS,
  pushRecentErpModule,
  readRecentErpModules,
  type WorkspaceNavTarget,
} from './erp/erpInterlinkConfig';
import { ErpQuickNavSidebar } from './erp/ErpQuickNavSidebar';
import {
  SIMPLE_MODE_MODULE_IDS,
  matchViQuery,
  readErpQuickSidebarOpen,
  readErpSimpleMode,
  readPinnedErpModules,
  searchErpUniversal,
  subscribePinnedErpModules,
  togglePinnedErpModule,
  writeErpQuickSidebarOpen,
  writeErpSimpleMode,
} from '../utils/erpSearchEngine';
import { openEmployeeProfileModal } from '../utils/erpEmployeeOrgChart';

type ErpGroupKey = 'governance' | 'core' | 'industry' | 'collab';

interface ErpModuleTabDef {
  id: ErpSubModuleId;
  group: ErpGroupKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ERP_GROUPS: Array<{ key: ErpGroupKey; label: string; shortLabel: string }> = [
  { key: 'governance', label: 'Quản trị & Phê duyệt', shortLabel: 'Quản trị' },
  { key: 'core', label: 'Bán hàng, Kho WMS & Tài chính', shortLabel: 'Lõi FMCG' },
  { key: 'industry', label: 'Vận hành & Ngành', shortLabel: 'Vận hành' },
  { key: 'collab', label: 'Cộng tác & Chuyển đổi số', shortLabel: 'Cộng tác' },
];

type ToolbarAccentKey = 'indigo' | 'blue' | 'emerald' | 'amber' | 'teal' | 'violet' | 'orange' | 'rose' | 'sky';

const TOOLBAR_ACCENT_STYLES: Record<
  ToolbarAccentKey,
  {
    topStripe: string;
    switcherBtn: string;
    iconText: string;
    siblingActive: string;
    siblingHover: string;
    groupText: string;
    dropdownActive: string;
  }
> = {
  indigo: {
    topStripe: 'border-t-2 border-t-indigo-500 dark:border-t-indigo-400',
    switcherBtn:
      'border-indigo-200/90 bg-indigo-50/90 text-indigo-900 hover:bg-indigo-100/80 dark:border-indigo-800/80 dark:bg-indigo-950/60 dark:text-indigo-100 dark:hover:bg-indigo-950',
    iconText: 'text-indigo-600 dark:text-indigo-400',
    siblingActive:
      'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-indigo-50/80 hover:text-indigo-700 dark:text-slate-300 dark:hover:bg-indigo-950/40 dark:hover:text-indigo-300',
    groupText: 'text-indigo-700 dark:text-indigo-300',
    dropdownActive: 'bg-indigo-600 text-white dark:bg-indigo-500 dark:text-white',
  },
  blue: {
    topStripe: 'border-t-2 border-t-blue-500 dark:border-t-blue-400',
    switcherBtn:
      'border-blue-200/90 bg-blue-50/90 text-blue-900 hover:bg-blue-100/80 dark:border-blue-800/80 dark:bg-blue-950/60 dark:text-blue-100 dark:hover:bg-blue-950',
    iconText: 'text-blue-600 dark:text-blue-400',
    siblingActive:
      'bg-blue-600 text-white shadow-xs dark:bg-blue-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-blue-50/80 hover:text-blue-700 dark:text-slate-300 dark:hover:bg-blue-950/40 dark:hover:text-blue-300',
    groupText: 'text-blue-700 dark:text-blue-300',
    dropdownActive: 'bg-blue-600 text-white dark:bg-blue-500 dark:text-white',
  },
  emerald: {
    topStripe: 'border-t-2 border-t-emerald-500 dark:border-t-emerald-400',
    switcherBtn:
      'border-emerald-200/90 bg-emerald-50/90 text-emerald-900 hover:bg-emerald-100/80 dark:border-emerald-800/80 dark:bg-emerald-950/60 dark:text-emerald-100 dark:hover:bg-emerald-950',
    iconText: 'text-emerald-600 dark:text-emerald-400',
    siblingActive:
      'bg-emerald-600 text-white shadow-xs dark:bg-emerald-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-emerald-50/80 hover:text-emerald-700 dark:text-slate-300 dark:hover:bg-emerald-950/40 dark:hover:text-emerald-300',
    groupText: 'text-emerald-700 dark:text-emerald-300',
    dropdownActive: 'bg-emerald-600 text-white dark:bg-emerald-500 dark:text-white',
  },
  amber: {
    topStripe: 'border-t-2 border-t-amber-500 dark:border-t-amber-400',
    switcherBtn:
      'border-amber-200/90 bg-amber-50/90 text-amber-900 hover:bg-amber-100/80 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-100 dark:hover:bg-amber-950',
    iconText: 'text-amber-600 dark:text-amber-400',
    siblingActive:
      'bg-amber-600 text-white shadow-xs dark:bg-amber-500 dark:text-slate-950',
    siblingHover:
      'text-slate-600 hover:bg-amber-50/80 hover:text-amber-800 dark:text-slate-300 dark:hover:bg-amber-950/40 dark:hover:text-amber-300',
    groupText: 'text-amber-700 dark:text-amber-300',
    dropdownActive: 'bg-amber-600 text-white dark:bg-amber-500 dark:text-slate-950',
  },
  teal: {
    topStripe: 'border-t-2 border-t-teal-500 dark:border-t-teal-400',
    switcherBtn:
      'border-teal-200/90 bg-teal-50/90 text-teal-900 hover:bg-teal-100/80 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-100 dark:hover:bg-teal-950',
    iconText: 'text-teal-600 dark:text-teal-400',
    siblingActive:
      'bg-teal-600 text-white shadow-xs dark:bg-teal-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-teal-50/80 hover:text-teal-700 dark:text-slate-300 dark:hover:bg-teal-950/40 dark:hover:text-teal-300',
    groupText: 'text-teal-700 dark:text-teal-300',
    dropdownActive: 'bg-teal-600 text-white dark:bg-teal-500 dark:text-white',
  },
  violet: {
    topStripe: 'border-t-2 border-t-violet-500 dark:border-t-violet-400',
    switcherBtn:
      'border-violet-200/90 bg-violet-50/90 text-violet-900 hover:bg-violet-100/80 dark:border-violet-800/80 dark:bg-violet-950/60 dark:text-violet-100 dark:hover:bg-violet-950',
    iconText: 'text-violet-600 dark:text-violet-400',
    siblingActive:
      'bg-violet-600 text-white shadow-xs dark:bg-violet-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-violet-50/80 hover:text-violet-700 dark:text-slate-300 dark:hover:bg-violet-950/40 dark:hover:text-violet-300',
    groupText: 'text-violet-700 dark:text-violet-300',
    dropdownActive: 'bg-violet-600 text-white dark:bg-violet-500 dark:text-white',
  },
  orange: {
    topStripe: 'border-t-2 border-t-orange-500 dark:border-t-orange-400',
    switcherBtn:
      'border-orange-200/90 bg-orange-50/90 text-orange-900 hover:bg-orange-100/80 dark:border-orange-800/80 dark:bg-orange-950/60 dark:text-orange-100 dark:hover:bg-orange-950',
    iconText: 'text-orange-600 dark:text-orange-400',
    siblingActive:
      'bg-orange-600 text-white shadow-xs dark:bg-orange-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-orange-50/80 hover:text-orange-700 dark:text-slate-300 dark:hover:bg-orange-950/40 dark:hover:text-orange-300',
    groupText: 'text-orange-700 dark:text-orange-300',
    dropdownActive: 'bg-orange-600 text-white dark:bg-orange-500 dark:text-white',
  },
  rose: {
    topStripe: 'border-t-2 border-t-rose-500 dark:border-t-rose-400',
    switcherBtn:
      'border-rose-200/90 bg-rose-50/90 text-rose-900 hover:bg-rose-100/80 dark:border-rose-800/80 dark:bg-rose-950/60 dark:text-rose-100 dark:hover:bg-rose-950',
    iconText: 'text-rose-600 dark:text-rose-400',
    siblingActive:
      'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-rose-50/80 hover:text-rose-700 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-300',
    groupText: 'text-rose-700 dark:text-rose-300',
    dropdownActive: 'bg-rose-600 text-white dark:bg-rose-500 dark:text-white',
  },
  sky: {
    topStripe: 'border-t-2 border-t-sky-500 dark:border-t-sky-400',
    switcherBtn:
      'border-sky-200/90 bg-sky-50/90 text-sky-900 hover:bg-sky-100/80 dark:border-sky-800/80 dark:bg-sky-950/60 dark:text-sky-100 dark:hover:bg-sky-950',
    iconText: 'text-sky-600 dark:text-sky-400',
    siblingActive:
      'bg-sky-600 text-white shadow-xs dark:bg-sky-500 dark:text-white',
    siblingHover:
      'text-slate-600 hover:bg-sky-50/80 hover:text-sky-700 dark:text-slate-300 dark:hover:bg-sky-950/40 dark:hover:text-sky-300',
    groupText: 'text-sky-700 dark:text-sky-300',
    dropdownActive: 'bg-sky-600 text-white dark:bg-sky-500 dark:text-white',
  },
};

const ERP_GROUP_ACCENT: Record<ErpGroupKey, ToolbarAccentKey> = {
  governance: 'indigo',
  core: 'blue',
  industry: 'orange',
  collab: 'sky',
};

const ERP_MODULE_ACCENT: Record<ErpSubModuleId, ToolbarAccentKey> = {
  reports_360: 'teal',
  enterprise_suite: 'indigo',
  nexo_tier1_suite: 'violet',
  nexo_frontier_suite: 'emerald',
  nexo_apex_suite: 'sky',
  nexo_horizon_suite: 'amber',
  approvals: 'amber',
  esign: 'sky',
  planning_referrals: 'teal',
  studio: 'violet',
  power_governance: 'indigo',
  sales_fmcg: 'blue',
  warehouse_wms: 'amber',
  cash_treasury: 'emerald',
  chain_ops: 'orange',
  retail_loyalty: 'rose',
  chain_finance: 'indigo',
  store_ops: 'teal',
  omnichannel_tax: 'sky',
  dms_franchise: 'blue',
  accounting_gl: 'emerald',
  procurement_rfq: 'violet',
  mrp_qc: 'orange',
  hrm_suite: 'rose',
  maintenance: 'amber',
  pos_restaurant: 'orange',
  rental: 'teal',
  fleet: 'sky',
  timesheet_budget: 'indigo',
  discuss: 'emerald',
  docs_sheets_esg: 'blue',
  knowledge_lms: 'violet',
  events_surveys: 'rose',
  marketing_campaigns: 'violet',
  marketing_trade_promo: 'amber',
  marketing_content_social: 'rose',
  marketing_crm_leads: 'indigo',
};

const ERP_MODULES: ErpModuleTabDef[] = [
  {
    id: 'reports_360',
    group: 'governance',
    label: 'Trung tâm Báo cáo Tổng hợp 360°',
    shortLabel: 'Báo cáo 360°',
    subtitle: '9 trụ cột BI dữ liệu sống từ toàn bộ ERP, lọc chéo đa chiều, xuất Excel 10 sheet & PDF A4 CIP ROAR Coffee',
    icon: BarChart3,
  },
  {
    id: 'enterprise_suite',
    group: 'governance',
    label: 'Kiểm soát 360°, Dự báo & Enterprise',
    shortLabel: 'Kiểm soát 360°',
    subtitle: 'Kiểm soát chéo 8 đầu mối, Dự báo What-If 90 ngày, 4 Lưu đồ sống, Hợp nhất P&L, Rebate & RBAC',
    icon: Crown,
  },
  {
    id: 'nexo_tier1_suite',
    group: 'governance',
    label: 'NEXO Tier-1 ERP (3-Way, Ngân sách, No-Code, Xưởng, TMĐT & API)',
    shortLabel: 'Tier-1 ERP Pro',
    subtitle: '6 phân hệ chuẩn Enterprise: 3-Way Match/RFQ/OTIF, Ngân sách/TSCĐ/FX, No-Code Studio, Xưởng OEE, Đối soát TMĐT/API & Hợp đồng Định kỳ/Dự án',
    icon: ShieldCheck,
  },
  {
    id: 'nexo_frontier_suite',
    group: 'governance',
    label: 'NEXO Frontier 2026+ (AI Copilot, Process Mining, What-If, Heat-map, ESG & Fraud Shield)',
    shortLabel: 'Frontier AI 2026+',
    subtitle: '7 hệ thống tối tân: AI Action Copilot & OCR, Process Mining O2C/P2P, Hợp nhất Đa pháp nhân & What-If 13 tuần, Dự báo & Bản đồ nhiệt Kho, QR Passport ESG, Ngân hàng & Fraud Shield',
    icon: Sparkles,
  },
  {
    id: 'nexo_apex_suite',
    group: 'governance',
    label: 'NEXO Apex 2027+ (Voice Multi-Agent, AI Pricing, Vision/IoT, EDI/ASN & Zero-Trust Sandbox)',
    shortLabel: 'Apex AI 2027+',
    subtitle: '5 đột phá thế hệ mới: Phòng Điều hành Giọng nói & Multi-Agent, Định giá Động FEFO, AI Chấm kệ DMS & IoT Dự báo hỏng máy, Cổng EDI/ASN & Thương thảo HĐ, Zero-Trust ABAC & Sandbox 1 chạm',
    icon: Sparkles,
  },
  {
    id: 'nexo_horizon_suite',
    group: 'governance',
    label: 'NEXO Horizon 2028+ (Nhượng quyền Tự động, AI VRP Đội xe, Đấu giá Ngược & Cổng Cổ đông)',
    shortLabel: 'Horizon 2028+',
    subtitle: '4 hệ thống mở rộng chuỗi & vốn: Chia Doanh thu Nhượng quyền & VietQR tự động, AI Định tuyến VRP & Ghép chuyến đội xe, Sàn Đấu giá Ngược NCC & Cổng Cổ đông / Kiểm toán thời gian thực',
    icon: Crown,
  },
  {
    id: 'approvals',
    group: 'governance',
    label: 'Phê duyệt Đa cấp & Điều chỉnh',
    shortLabel: 'Phê duyệt',
    subtitle: 'Trình dựng luồng duyệt 1–3 cấp theo hạn mức, vòng lặp Yêu cầu Điều chỉnh tại chỗ & lịch sử ký',
    icon: Stamp,
  },
  {
    id: 'power_governance',
    group: 'governance',
    label: 'Nhập Excel, POS Offline & Khóa sổ Kỳ',
    shortLabel: 'Khóa sổ & Excel',
    subtitle: 'Nhập Excel hàng loạt có kiểm tra lỗi, Hàng đợi POS Ngoại tuyến, Phân quyền Chi nhánh & Khóa kỳ kế toán',
    icon: ShieldCheck,
  },
  {
    id: 'esign',
    group: 'governance',
    label: 'Ký tên điện tử',
    shortLabel: 'Ký điện tử',
    subtitle: 'Ký tay trên màn hình cảm ứng/chuột & cấp mã kiểm chứng toàn vẹn SHA-256',
    icon: FileSignature,
  },
  {
    id: 'planning_referrals',
    group: 'governance',
    label: 'Ca làm & Giới thiệu',
    shortLabel: 'Ca làm',
    subtitle: 'Xếp ca chống trùng lịch, xuất bản ca & điểm thưởng giới thiệu ứng viên',
    icon: UserCheck,
  },
  {
    id: 'studio',
    group: 'governance',
    label: 'NEXO Studio',
    shortLabel: 'Studio',
    subtitle: 'Tự thiết kế biểu mẫu & ứng dụng quản lý không cần lập trình cho đội ngũ',
    icon: Blocks,
  },
  {
    id: 'sales_fmcg',
    group: 'core',
    label: 'Bán hàng FMCG & Đơn SO',
    shortLabel: 'Bán hàng SO',
    subtitle: 'Báo giá, Bảng giá đa tầng, Đơn SO, Giao từng phần/Backorder, Trả hàng Credit Note & Hoa hồng',
    icon: ShoppingCart,
  },
  {
    id: 'warehouse_wms',
    group: 'core',
    label: 'Kho vận WMS, HSD & XNT',
    shortLabel: 'Kho WMS',
    subtitle: 'Nhập PO / Xuất SO FEFO, Kệ Bin/Zone, Đa ĐVT Xé lẻ, Reserve/Wave Picking, Truy vết 2 chiều & Tuổi tồn',
    icon: Warehouse,
  },
  {
    id: 'cash_treasury',
    group: 'core',
    label: 'Két tiền mặt, Thu chi & Nộp tiền',
    shortLabel: 'Két & Quỹ',
    subtitle: 'Két tiền mặt chuỗi bán lẻ/F&B, Phiếu Thu/Chi công nợ 131/331, Kiểm đếm chốt ca & Nộp tiền về Tổng Cty',
    icon: Banknote,
  },
  {
    id: 'chain_ops',
    group: 'core',
    label: 'Bếp KDS, Định lượng & Điều chuyển',
    shortLabel: 'Chuỗi F&B',
    subtitle: 'Màn hình Bếp KDS & tách bill, Định lượng BoM Food Cost %, Điều chuyển Kho tổng ↔ Chi nhánh & Hủy hàng',
    icon: ChefHat,
  },
  {
    id: 'retail_loyalty',
    group: 'core',
    label: 'POS Bán lẻ, Loyalty & Khuyến mãi',
    shortLabel: 'Bán lẻ POS',
    subtitle: 'Quầy POS quét mã vạch, Đổi/Trả hàng, Thành viên tích điểm, Thẻ quà tặng 3387 & Happy Hour',
    icon: Award,
  },
  {
    id: 'chain_finance',
    group: 'core',
    label: 'P&L Chuỗi, TSCĐ, Min/Max & Đối soát',
    shortLabel: 'P&L Chuỗi',
    subtitle: 'Lãi/Lỗ P&L từng chi nhánh, Tái đặt hàng Min/Max, Khấu hao TSCĐ 211/214, Đối soát sàn & Tự động hóa',
    icon: BarChart3,
  },
  {
    id: 'store_ops',
    group: 'core',
    label: 'Kiểm kê Kho, Tem Mã vạch & SOP Ca',
    shortLabel: 'Kiểm kê & SOP',
    subtitle: 'Kiểm kê kho cân bằng TK 1381/3381, In tem mã vạch/cận date/tem ly F&B & Checklist ATTP',
    icon: ClipboardCheck,
  },
  {
    id: 'omnichannel_tax',
    group: 'core',
    label: 'QR Đặt món, Sàn Giao hàng & HĐĐT VAT',
    shortLabel: 'Đa kênh & VAT',
    subtitle: 'Đặt món QR tại bàn đẩy KDS, Gom đơn Grab/Shopee/Be & Hóa đơn Điện tử VAT (TK 1331/3331)',
    icon: QrCode,
  },
  {
    id: 'dms_franchise',
    group: 'core',
    label: 'Tuyến Sales FMCG (DMS) & Nhượng quyền',
    shortLabel: 'DMS & Đại lý',
    subtitle: 'Tuyến bán hàng T2–T7 check-in lên đơn SO, Khóa hạn mức nợ đại lý, Phí Royalty & Thưởng Rebate',
    icon: MapPin,
  },
  {
    id: 'accounting_gl',
    group: 'core',
    label: 'Kế toán & Công nợ 131/331',
    shortLabel: 'Kế toán',
    subtitle: 'Sổ cái TT200/TT133, Tuổi nợ & Bù trừ 131↔331, Lệnh chi loạt, Phân bổ 242, Tạm ứng 141 & Kết chuyển 911',
    icon: Scale,
  },
  {
    id: 'procurement_rfq',
    group: 'core',
    label: 'Mua hàng RFQ & PO',
    shortLabel: 'Mua hàng',
    subtitle: 'Đề xuất PR & Gom đơn, Giá HĐ NCC, RFQ/PO 3-Way Match, Trả hàng NCC, Landed Cost & Scorecard OTIF',
    icon: ShoppingBag,
  },
  {
    id: 'mrp_qc',
    group: 'core',
    label: 'Sản xuất (MRP) & QC',
    shortLabel: 'Sản xuất',
    subtitle: 'Định mức BoM, lệnh sản xuất tự định khoản & kiểm định chất lượng',
    icon: Factory,
  },
  {
    id: 'hrm_suite',
    group: 'core',
    label: 'Nhân sự (HRM) & Chấm công',
    shortLabel: 'Nhân sự HRM',
    subtitle: '46 vị trí nhân sự đa cấp, chấm công QR & GPS, sơ đồ tổ chức đa tầng, hợp đồng lao động & đánh giá 360°',
    icon: Users,
  },
  {
    id: 'marketing_campaigns',
    group: 'core',
    label: 'Chiến dịch Marketing & ROAS',
    shortLabel: 'Chiến dịch MKT',
    subtitle: 'Quản lý chiến dịch Ads đa kênh, ngân sách chi tiêu, Lead & đo hiệu quả ROAS',
    icon: Megaphone,
  },
  {
    id: 'marketing_trade_promo',
    group: 'core',
    label: 'Trade Marketing, POSM & KM',
    shortLabel: 'Trade & POSM',
    subtitle: 'Chương trình Voucher, chiết khấu bậc thang, trưng bày POSM & Rebate NPP',
    icon: Gift,
  },
  {
    id: 'marketing_content_social',
    group: 'collab',
    label: 'Nội dung, Social & Livestream',
    shortLabel: 'Content & Social',
    subtitle: 'Lịch biên tập TikTok, Facebook, Zalo, Livestream & kiểm duyệt ấn phẩm thương hiệu',
    icon: Film,
  },
  {
    id: 'marketing_crm_leads',
    group: 'core',
    label: 'Phễu Lead Marketing & CRM',
    shortLabel: 'Lead & Phễu MKT',
    subtitle: 'Thu thập & phân bổ Lead NPP, HORECA, Affiliate/CTV và đối tác Dropshipping',
    icon: UserPlus,
  },
  {
    id: 'maintenance',
    group: 'industry',
    label: 'Bảo dưỡng Thiết bị',
    shortLabel: 'Bảo dưỡng',
    subtitle: 'Danh mục máy móc, phiếu sự cố/định kỳ Kanban & đồng bộ trạng thái tài sản',
    icon: Wrench,
  },
  {
    id: 'pos_restaurant',
    group: 'industry',
    label: 'POS Nhà hàng / F&B',
    shortLabel: 'POS F&B',
    subtitle: 'Sơ đồ bàn, gửi phiếu bếp, chuyển/gộp bàn & thanh toán ghi sổ',
    icon: UtensilsCrossed,
  },
  {
    id: 'rental',
    group: 'industry',
    label: 'Cho thuê (Rental)',
    shortLabel: 'Cho thuê',
    subtitle: 'Đặt lịch tài sản chống trùng ngày, quản lý tiền cọc & bàn giao',
    icon: CalendarClock,
  },
  {
    id: 'fleet',
    group: 'industry',
    label: 'Đội xe (Fleet)',
    shortLabel: 'Đội xe',
    subtitle: 'Theo dõi biển số, hạn đăng kiểm/bảo hiểm & chi phí xăng dầu',
    icon: Car,
  },
  {
    id: 'timesheet_budget',
    group: 'industry',
    label: 'Timesheet & Ngân sách',
    shortLabel: 'Ngân sách',
    subtitle: 'Chấm công giờ dự án Billable & cảnh báo vượt ngân sách phòng ban',
    icon: Clock,
  },
  {
    id: 'discuss',
    group: 'collab',
    label: 'Thảo luận & Họp Video',
    shortLabel: 'Thảo luận',
    subtitle: 'Kênh chat phòng ban, gọi thoại & họp Video trực tuyến chia sẻ màn hình',
    icon: MessageSquare,
  },
  {
    id: 'docs_sheets_esg',
    group: 'collab',
    label: 'Tài liệu, Bảng tính & ESG',
    shortLabel: 'Tài liệu',
    subtitle: 'Thư mục tài liệu, bảng tính trực tuyến xuất Excel & theo dõi chỉ số ESG',
    icon: FileSpreadsheet,
  },
  {
    id: 'knowledge_lms',
    group: 'collab',
    label: 'Kiến thức SOP & Học tập (LMS)',
    shortLabel: 'Kiến thức & Học tập',
    subtitle: 'Kho tài liệu SOP nội bộ & khóa học eLearning chấm điểm trắc nghiệm',
    icon: BookOpen,
  },
  {
    id: 'events_surveys',
    group: 'collab',
    label: 'Sự kiện & Khảo sát',
    shortLabel: 'Sự kiện & Khảo sát',
    subtitle: 'Quản lý khách mời, check-in vé QR 1 chạm & thống kê khảo sát',
    icon: CalendarDays,
  },
];

interface ErpSuiteWorkspaceViewProps {
  activeSubModule: ErpSubModuleId;
  onSelectSubModule: (sub: ErpSubModuleId) => void;
  modulesConfig: ErpModulesConfig;
  onOpenAppLauncher: () => void;
  onOpenAppStore?: () => void;
  onOpenSettings?: () => void;
  onOpenTvWarRoom?: () => void;
  isManager: boolean;
  currentUserName?: string;
  autoJoinMeetRoomId?: string | null;
  onClearAutoJoinMeet?: () => void;
  onOpenInvestorRoomPreview?: (accessToken: string) => void;
  onNavigateWorkspaceTab?: (tab: WorkspaceNavTarget) => void;
  mobileInterlinkOpen?: boolean;
  onMobileInterlinkOpenChange?: (open: boolean) => void;
  defaultRoleHomeOpen?: boolean;
}

export const ErpSuiteWorkspaceView: React.FC<ErpSuiteWorkspaceViewProps> = ({
  activeSubModule,
  onSelectSubModule,
  modulesConfig,
  onOpenAppLauncher,
  onOpenAppStore,
  onOpenSettings,
  onOpenTvWarRoom,
  isManager,
  currentUserName = 'Thành viên NEXO',
  autoJoinMeetRoomId,
  onClearAutoJoinMeet,
  onOpenInvestorRoomPreview,
  onNavigateWorkspaceTab,
  mobileInterlinkOpen,
  onMobileInterlinkOpenChange,
  defaultRoleHomeOpen = true,
}) => {
  const [roleHomeOpen, setRoleHomeOpen] = useState<boolean>(defaultRoleHomeOpen);
  const [homeViewMode, setHomeViewMode] = useState<'icons' | 'folders' | 'overview'>(() => {
    if (typeof window === 'undefined') return 'icons';
    try {
      const saved = window.localStorage.getItem('nexo_erp_launcher_layout_v1');
      return saved === 'folders' ? 'folders' : 'icons';
    } catch {
      return 'icons';
    }
  });
  const handleChangeHomeViewMode = (mode: 'icons' | 'folders' | 'overview') => {
    setHomeViewMode(mode);
    if (mode === 'icons' || mode === 'folders') {
      try {
        window.localStorage.setItem('nexo_erp_launcher_layout_v1', mode);
      } catch {
        // ignore storage errors
      }
    }
  };
  const [homeSearch, setHomeSearch] = useState('');
  useEffect(() => {
    setRoleHomeOpen(defaultRoleHomeOpen);
  }, [defaultRoleHomeOpen]);
  const [state, setState] = useState<ErpSuiteState | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [globalQuery, setGlobalQuery] = useState('');
  const [showMobileSearch, setShowMobileSearch] = useState(false);
  const [showActivityLog, setShowActivityLog] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);
  const [alertsBusy, setAlertsBusy] = useState(false);
  const [alertsNotice, setAlertsNotice] = useState<string | null>(null);
  const [desktopMenuOpen, setDesktopMenuOpen] = useState(false);
  const [interlinkMenuOpen, setInterlinkMenuOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [pinnedModules, setPinnedModules] = useState<ErpSubModuleId[]>(() => readPinnedErpModules());
  const [quickSidebarOpen, setQuickSidebarOpen] = useState<boolean>(() => readErpQuickSidebarOpen());
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupInitialQuery, setLookupInitialQuery] = useState('');
  const handleTogglePinModule = useCallback((id: ErpSubModuleId) => {
    setPinnedModules(togglePinnedErpModule(id));
  }, []);
  const handleToggleQuickSidebar = useCallback(() => {
    setQuickSidebarOpen((prev) => {
      const next = !prev;
      writeErpQuickSidebarOpen(next);
      return next;
    });
  }, []);
  useEffect(() => subscribePinnedErpModules(setPinnedModules), []);
  const [subTabsCollapsed, setSubTabsCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem('nexo_erp_subtabs_collapsed_v1') === '1';
    } catch {
      return false;
    }
  });
  const toggleSubTabsCollapsed = () => {
    setSubTabsCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('nexo_erp_subtabs_collapsed_v1', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };
  const [menuQuery, setMenuQuery] = useState('');
  const [quickCreateOpen, setQuickCreateOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [driveBackupOpen, setDriveBackupOpen] = useState(false);
  const [alertCategoryFilter, setAlertCategoryFilter] = useState<
    'all' | 'warehouse' | 'debt' | 'approval' | 'order'
  >('all');
  const [detailTarget, setDetailTarget] = useState<ErpDetailTarget | null>(null);
  const [actionCenterOpen, setActionCenterOpen] = useState(false);
  const [versionCenterOpen, setVersionCenterOpen] = useState(false);
  const [simpleMode, setSimpleMode] = useState<boolean>(() => readErpSimpleMode());
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [setupWizardOpen, setSetupWizardOpen] = useState(false);
  const [automationHubOpen, setAutomationHubOpen] = useState(false);
  const [automationHubTab, setAutomationHubTab] = useState<AutomationHubTab>('vietqr');
  const [remoteVersionCheck, setRemoteVersionCheck] = useState<RemoteVersionCheckResult | null>(null);

  const handleToggleSimpleMode = useCallback(() => {
    setSimpleMode((prev) => {
      const next = !prev;
      writeErpSimpleMode(next);
      return next;
    });
  }, []);

  const openAutomationHub = useCallback((initialTab: AutomationHubTab) => {
    setAutomationHubTab(initialTab);
    setAutomationHubOpen(true);
    setExportMenuOpen(false);
  }, []);
  const [linkPermissionNotice, setLinkPermissionNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const [localInterlinkSheetOpen, setLocalInterlinkSheetOpen] = useState(false);
  const [recentModules, setRecentModules] = useState<ErpSubModuleId[]>(() => readRecentErpModules());
  const [navHistory, setNavHistory] = useState<{ stack: ErpSubModuleId[]; index: number }>({
    stack: [activeSubModule],
    index: 0,
  });
  const skipHistoryPushRef = useRef(false);
  const desktopMenuRef = useRef<HTMLDivElement | null>(null);
  const interlinkMenuRef = useRef<HTMLDivElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);
  const cloudHydratedRef = useRef(false);
  const cloudSaveTimerRef = useRef<number | null>(null);

  const isInterlinkSheetOpen =
    typeof mobileInterlinkOpen === 'boolean' ? mobileInterlinkOpen : localInterlinkSheetOpen;
  const setInterlinkSheetOpen = useCallback(
    (open: boolean) => {
      if (onMobileInterlinkOpenChange) {
        onMobileInterlinkOpenChange(open);
      } else {
        setLocalInterlinkSheetOpen(open);
      }
    },
    [onMobileInterlinkOpenChange]
  );

  const scheduleCloudBackup = useCallback(
    (snapshot: ErpSuiteState) => {
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
      cloudSaveTimerRef.current = window.setTimeout(() => {
        saveErpCloudSnapshot(snapshot, currentUserName).catch(() => {
          // Silent background persistence; never blocks UI
        });
      }, 1800);
    },
    [currentUserName]
  );

  const mergeErpState = useCallback(
    (next: ErpSuiteState) => {
      setState((prev) => {
        const merged = prev ? { ...prev, ...next } : next;
        scheduleCloudBackup(merged);
        return merged;
      });
    },
    [scheduleCloudBackup]
  );

  const hydrateFromCloudIfAvailable = useCallback(async () => {
    if (cloudHydratedRef.current) return;
    cloudHydratedRef.current = true;
    try {
      const cloudSnapshot = await fetchErpCloudSnapshot();
      if (!cloudSnapshot || Object.keys(cloudSnapshot).length === 0) return;
      const hydrateRes = await memberAuthFetch('/api/erp/state/hydrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ snapshot: cloudSnapshot }),
      });
      const parsed = await safeReadApiJson<{ state?: ErpSuiteState }>(hydrateRes);
      if (!parsed.errorText && hydrateRes.ok && parsed.data?.state) {
        setState((prev) => (prev ? { ...prev, ...parsed.data!.state } : parsed.data!.state!));
      }
    } catch {
      // Cloud hydration is optional for unauthenticated or fresh sessions
    }
  }, []);

  const loadState = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await memberAuthFetch('/api/erp/extended/state');
        const { data, errorText } = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(res);
        if (!errorText && res.ok && data?.state) {
          setState((prev) => (prev ? { ...prev, ...data.state } : data.state!));
          void hydrateFromCloudIfAvailable();
          return;
        }

        // Graceful fallback to core ERP state if extended route returned a transient server error
        if (res.status >= 500 || res.status === 404) {
          try {
            const fallbackRes = await memberAuthFetch('/api/erp/state');
            const fb = await safeReadApiJson<{ state?: ErpSuiteState; error?: string }>(fallbackRes);
            if (!fb.errorText && fallbackRes.ok && fb.data?.state) {
              setState((prev) => (prev ? { ...prev, ...fb.data!.state } : fb.data!.state!));
              void hydrateFromCloudIfAvailable();
              return;
            }
          } catch {
            // Ignore secondary fallback failure and display primary error below
          }
        }

        if (!silent) {
          setError(errorText || 'Không tải được dữ liệu Trung tâm ERP.');
        }
      } catch {
        if (!silent) {
          setError('Không thể kết nối máy chủ ERP. Vui lòng kiểm tra kết nối mạng và thử lại.');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [hydrateFromCloudIfAvailable]
  );

  useEffect(() => {
    loadState(false);
  }, [loadState]);

  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      const isEditing =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        Boolean((e.target as HTMLElement | null)?.isContentEditable);
      if (isEditing) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        if (k === 'l') {
          e.preventDefault();
          setLookupInitialQuery('');
          setLookupOpen((v) => !v);
        } else if (k === 'n') {
          e.preventDefault();
          setQuickCreateOpen(true);
        } else if (k === 'h') {
          e.preventDefault();
          setRoleHomeOpen((v) => !v);
        } else if (k === 'b') {
          e.preventDefault();
          handleToggleQuickSidebar();
        } else if (k === 'd') {
          e.preventDefault();
          setActionCenterOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => {
      window.removeEventListener('keydown', onGlobalKeyDown);
      if (cloudSaveTimerRef.current) {
        window.clearTimeout(cloudSaveTimerRef.current);
      }
    };
  }, [handleToggleQuickSidebar]);

  useEffect(() => {
    let active = true;
    const runCheck = async () => {
      let storedRepo = '';
      try {
        storedRepo = localStorage.getItem('nexo_erp_github_repo_override') || '';
      } catch {
        // ignore storage access failure
      }
      const res = await checkRemoteVersionUpdate(storedRepo || undefined);
      if (active) setRemoteVersionCheck(res);
    };
    const initialTimer = window.setTimeout(() => {
      void runCheck();
    }, 3500);
    const interval = window.setInterval(() => {
      void runCheck();
    }, 15 * 60 * 1000);
    return () => {
      active = false;
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    if (!desktopMenuOpen && !interlinkMenuOpen && !exportMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (desktopMenuOpen && desktopMenuRef.current && !desktopMenuRef.current.contains(target)) {
        setDesktopMenuOpen(false);
      }
      if (interlinkMenuOpen && interlinkMenuRef.current && !interlinkMenuRef.current.contains(target)) {
        setInterlinkMenuOpen(false);
      }
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(target)) {
        setExportMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDesktopMenuOpen(false);
        setInterlinkMenuOpen(false);
        setExportMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [desktopMenuOpen, interlinkMenuOpen, exportMenuOpen]);

  const [demoRoleTick, setDemoRoleTick] = useState(0);
  useEffect(() => {
    return subscribeDemoRoleChange(() => {
      setDemoRoleTick((t) => t + 1);
      setRoleHomeOpen(true);
      void loadState(true);
    });
  }, [loadState]);

  useEffect(() => {
    const onOpenRoleHome = (evt: Event) => {
      const detail = (evt as CustomEvent<{ roleId?: string | null }>).detail;
      if (detail && detail.roleId !== undefined) {
        setActiveDemoRoleId(detail.roleId);
      }
      setRoleHomeOpen(true);
    };
    window.addEventListener(ERP_OPEN_ROLE_HOME_EVENT, onOpenRoleHome);
    return () => window.removeEventListener(ERP_OPEN_ROLE_HOME_EVENT, onOpenRoleHome);
  }, []);

  const showLinkNotice = useCallback((msg: string) => {
    setLinkPermissionNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setLinkPermissionNotice(null);
    }, 5500);
  }, []);

  const effectiveRbac = useMemo(
    () => resolveEffectiveErpRbac(state, isManager),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state, isManager, demoRoleTick]
  );

  const hasFullAllAccess = useMemo(
    () =>
      effectiveRbac.roleId === 'ceo' ||
      effectiveRbac.roleId === 'system_admin' ||
      Boolean(effectiveRbac.accountSpec?.isSuperAdmin) ||
      (effectiveRbac.allowedModules as string[]).includes('ALL'),
    [effectiveRbac]
  );

  const handleOpenErpModule = useCallback(
    (sub: ErpSubModuleId): boolean => {
      if (!hasFullAllAccess && !isModuleAllowedForRbac(effectiveRbac, sub)) {
        const modLabel = ERP_MODULES.find((m) => m.id === sub)?.label || sub;
        showLinkNotice(
          `Vai trò "${effectiveRbac.roleName}" chưa được cấp quyền mở phân hệ "${modLabel}". Liên hệ Ban Giám đốc / Quản trị hệ thống để mở quyền.`
        );
        return false;
      }
      setLinkPermissionNotice(null);
      setRoleHomeOpen(false);
      onSelectSubModule(sub);
      return true;
    },
    [effectiveRbac, hasFullAllAccess, onSelectSubModule, showLinkNotice]
  );

  const handleOpenDetailGuarded = useCallback(
    (target: ErpDetailTarget): boolean => {
      const check = canRbacOpenDetailTarget(effectiveRbac, target, state);
      if (!check.allowed) {
        showLinkNotice(
          `Vai trò "${effectiveRbac.roleName}" chưa được cấp quyền xem trực tiếp ${check.requiredLabel}.`
        );
        return false;
      }
      setLinkPermissionNotice(null);
      setDetailTarget(target);
      return true;
    },
    [effectiveRbac, showLinkNotice, state]
  );

  useEffect(() => {
    const onDirectRecord = (evt: Event) => {
      const req = (evt as CustomEvent<ErpDirectRecordRequest>).detail;
      if (!req) return;
      if (req.target) {
        handleOpenDetailGuarded(req.target);
        return;
      }
      if (req.code && state) {
        const resolved = resolveTargetByCode(state, req.code);
        if (resolved?.target) {
          handleOpenDetailGuarded(resolved.target);
          return;
        }
      }
      if (req.fallbackModule) {
        handleOpenErpModule(req.fallbackModule);
        return;
      }
      if (req.code) {
        showLinkNotice(`Không tìm thấy hồ sơ chứng từ "${req.code}" trong dữ liệu ERP hiện tại.`);
      }
    };

    const onDirectModule = (evt: Event) => {
      const detail = (evt as CustomEvent<{ moduleId?: ErpSubModuleId }>).detail;
      if (detail?.moduleId) {
        handleOpenErpModule(detail.moduleId);
      }
    };

    window.addEventListener(ERP_DIRECT_OPEN_RECORD_EVENT, onDirectRecord);
    window.addEventListener(ERP_DIRECT_NAVIGATE_MODULE_EVENT, onDirectModule);
    return () => {
      window.removeEventListener(ERP_DIRECT_OPEN_RECORD_EVENT, onDirectRecord);
      window.removeEventListener(ERP_DIRECT_NAVIGATE_MODULE_EVENT, onDirectModule);
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, [handleOpenDetailGuarded, handleOpenErpModule, showLinkNotice, state]);

  const disabledSet = useMemo(
    () => new Set(modulesConfig.disabledModules || []),
    [modulesConfig.disabledModules]
  );

  const allEnabledModuleIds = useMemo(
    () => ERP_MODULES.filter((m) => !disabledSet.has(m.id)).map((m) => m.id),
    [disabledSet]
  );

  const effectiveIsManager = useMemo(() => {
    if (!effectiveRbac.isDemoImpersonating) return isManager;
    return Boolean(
      effectiveRbac.canApproveOrders ||
        effectiveRbac.canClosePeriod ||
        effectiveRbac.roleId === 'ceo' ||
        effectiveRbac.roleId === 'system_admin' ||
        effectiveRbac.roleId === 'it_admin'
    );
  }, [effectiveRbac, isManager]);

  const visibleModules = useMemo(() => {
    const enabledList = ERP_MODULES.filter((m) => !disabledSet.has(m.id));
    const rbacList = hasFullAllAccess
      ? enabledList.length > 0
        ? enabledList
        : [ERP_MODULES[0]]
      : (() => {
          const filtered = enabledList.filter((m) => {
            if (m.id === 'enterprise_suite' && effectiveRbac.isDemoImpersonating) return true;
            return isModuleAllowedForRbac(effectiveRbac, m.id);
          });
          return filtered.length > 0 ? filtered : enabledList.length > 0 ? enabledList : [ERP_MODULES[0]];
        })();

    if (!simpleMode) return rbacList;
    const simpleSet = new Set<ErpSubModuleId>([
      ...SIMPLE_MODE_MODULE_IDS,
      ...pinnedModules,
      activeSubModule,
    ]);
    const simplified = rbacList.filter((m) => simpleSet.has(m.id));
    return simplified.length > 0 ? simplified : rbacList;
  }, [disabledSet, effectiveRbac, hasFullAllAccess, simpleMode, pinnedModules, activeSubModule]);

  const effectiveActive: ErpSubModuleId = visibleModules.some((m) => m.id === activeSubModule)
    ? activeSubModule
    : visibleModules[0].id;

  const activeDef = ERP_MODULES.find((m) => m.id === effectiveActive) || ERP_MODULES[0];
  const ActiveIcon = activeDef.icon;

  const activeGroupDef =
    ERP_GROUPS.find((g) => g.key === activeDef.group) || ERP_GROUPS[0];

  const siblingModules = useMemo(
    () => visibleModules.filter((m) => m.group === activeDef.group),
    [visibleModules, activeDef.group]
  );

  // Live pending counts per module
  const pendingCounts = useMemo<Partial<Record<ErpSubModuleId, number>>>(() => {
    if (!state) return {};
    const nowMid = new Date();
    nowMid.setHours(0, 0, 0, 0);
    const pendingTransfers = (state.warehouseTransfers || []).filter(
      (t) => t.status === 'pending'
    ).length;
    const expiryAlerts = (state.stockLots || []).filter((l) => {
      if (l.qtyOnHand <= 0 || !l.expiryDate) return false;
      const diffDays = Math.round(
        (new Date(l.expiryDate + 'T00:00:00').getTime() - nowMid.getTime()) / 86400_000
      );
      return diffDays <= 45;
    }).length;
    const openDebts = (state.debtEntries || []).filter((d) => d.status !== 'paid').length;
    const pendingSos = (state.salesOrders || []).filter(
      (s) => s.status === 'confirmed' || s.status === 'draft'
    ).length;
    const pendingRemittances = (state.storeRemittances || []).filter(
      (r) => r.status === 'pending_confirm'
    ).length;
    const activeKdsAndTransfers =
      (state.kdsTickets || []).filter((k) => k.status !== 'served').length +
      (state.branchTransfers || []).filter((t) => t.status === 'requested' || t.status === 'in_transit').length;
    const unmatchedRecons = (state.bankReconciliations || []).filter(
      (r) => r.status === 'unmatched'
    ).length;
    const openStocktakes = (state.stocktakes || []).filter((s) => s.status === 'counting').length;
    const activeDeliveries = (state.deliveryOrders || []).filter(
      (d) => d.status === 'new' || d.status === 'preparing' || d.status === 'driver_pickup'
    ).length;
    const pendingDmsVisits = (state.dmsRoutes || [])
      .flatMap((r) => r.visits)
      .filter((v) => v.status === 'planned').length;

    return {
      sales_fmcg: pendingSos,
      warehouse_wms: pendingTransfers + expiryAlerts,
      cash_treasury: pendingRemittances,
      chain_ops: activeKdsAndTransfers,
      chain_finance: unmatchedRecons,
      store_ops: openStocktakes,
      omnichannel_tax: activeDeliveries,
      dms_franchise: pendingDmsVisits,
      accounting_gl: openDebts,
      approvals: (state.approvals || []).filter(
        (a) =>
          a.status === 'pending_l1' ||
          a.status === 'pending_l2' ||
          a.status === 'pending_l3' ||
          a.status === 'needs_revision'
      ).length,
      esign: (state.esignDocs || []).filter((d) => d.status === 'pending').length,
      mrp_qc: (state.manufacturingOrders || []).filter((m) => m.status !== 'done').length,
      maintenance: (state.maintenanceRequests || []).filter((r) => r.stage !== 'done').length,
      hrm_suite: (state.leaveRequests || []).filter((l) => l.status === 'pending').length,
      planning_referrals: (state.shiftPlans || []).filter((s) => !s.published).length,
    };
  }, [state]);

  // Smart Automated Alerts Center (AR overdue, Expired/Near-Expiry Lots, Low-Stock SKUs, Overdue POs, 3-Way Mismatch)
  const smartAlerts = useMemo(() => {
    if (!state) return [];
    const todayIso = new Date().toISOString().slice(0, 10);
    const nowMid = new Date(`${todayIso}T00:00:00`).getTime();
    const list: Array<{
      id: string;
      severity: 'critical' | 'warning';
      group: 'warehouse' | 'debt' | 'approval' | 'order';
      category: string;
      title: string;
      detail: string;
      moduleId: ErpSubModuleId;
      target?: ErpDetailTarget;
    }> = [];

    // 1. Overdue & Due-Soon AR 131 / AP 331 Debts (1-click drill-in to Debt Drawer)
    for (const d of state.debtEntries || []) {
      if (d.status === 'paid' || d.remainingAmountVnd <= 0) continue;
      const diffDays = Math.floor((nowMid - new Date(`${d.dueDate}T00:00:00`).getTime()) / 86400_000);
      const isAr = d.type === 'receivable';
      if (diffDays > 0) {
        list.push({
          id: `debt_od_${d.id}`,
          severity: diffDays > 15 ? 'critical' : 'warning',
          group: 'debt',
          category: isAr ? 'Quá hạn AR 131' : 'Quá hạn AP 331',
          title: `${d.partnerName} quá hạn ${diffDays} ngày (${d.code})`,
          detail: `${isAr ? 'Còn phải thu' : 'Còn phải trả'} ${Math.round(d.remainingAmountVnd).toLocaleString('vi-VN')} đ · Hạn ${d.dueDate}`,
          moduleId: 'accounting_gl',
          target: { type: 'debt', id: d.id },
        });
      } else if (diffDays >= -3) {
        list.push({
          id: `debt_soon_${d.id}`,
          severity: 'warning',
          group: 'debt',
          category: isAr ? 'Sắp hạn AR 131' : 'Sắp hạn AP 331',
          title: `${d.partnerName} sắp đến hạn (${d.dueDate})`,
          detail: `Dư nợ ${Math.round(d.remainingAmountVnd).toLocaleString('vi-VN')} đ · Chứng từ ${d.sourceDocCode}`,
          moduleId: 'accounting_gl',
          target: { type: 'debt', id: d.id },
        });
      }
    }

    // 2. Expired or Near-Expiry Stock Lots (<= 30 days)
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand <= 0 || !lot.expiryDate) continue;
      const daysLeft = Math.floor((new Date(`${lot.expiryDate}T00:00:00`).getTime() - nowMid) / 86400_000);
      if (daysLeft <= 30) {
        list.push({
          id: `lot_exp_${lot.id}`,
          severity: daysLeft < 0 ? 'critical' : 'warning',
          group: 'warehouse',
          category: 'Cảnh báo HSD',
          title:
            daysLeft < 0
              ? `Lô ${lot.lotNumber} (${lot.sku}) ĐÃ HẾT HẠN ${Math.abs(daysLeft)} ngày`
              : `Lô ${lot.lotNumber} (${lot.sku}) còn ${daysLeft} ngày HSD`,
          detail: `Tồn ${lot.qtyOnHand} ${lot.unit} tại ${lot.warehouseName} · HSD ${lot.expiryDate}`,
          moduleId: 'warehouse_wms',
        });
      }
    }

    // 3. Pending Inbound / Outbound Warehouse Transfers (1-click drill-in)
    for (const tr of state.warehouseTransfers || []) {
      if (tr.status !== 'pending') continue;
      const dirLabel =
        tr.direction === 'inbound_po'
          ? 'Nhập kho PO'
          : tr.direction === 'outbound_so'
            ? 'Xuất kho SO'
            : 'Chuyển kho nội bộ';
      list.push({
        id: `tr_pend_${tr.id}`,
        severity: tr.priority === 'urgent' ? 'critical' : 'warning',
        group: 'warehouse',
        category: dirLabel,
        title: `Phiếu ${tr.code} chờ thủ kho xử lý (${tr.sourceDocCode})`,
        detail: `${tr.partnerName} · Kho ${tr.warehouseName} · Ngày DK ${tr.scheduledDate}`,
        moduleId: 'warehouse_wms',
        target: { type: 'transfer', id: tr.id },
      });
    }

    // 4. Low-Stock SKUs below minStockQty
    const stockBySku = new Map<string, number>();
    for (const lot of state.stockLots || []) {
      if (lot.qtyOnHand > 0 && (!lot.expiryDate || lot.expiryDate >= todayIso)) {
        stockBySku.set(lot.sku, (stockBySku.get(lot.sku) || 0) + lot.qtyOnHand);
      }
    }
    for (const prod of state.productCatalog || []) {
      if (!prod.active || prod.productType === 'service' || prod.minStockQty <= 0) continue;
      const cur = stockBySku.get(prod.sku) || 0;
      if (cur < prod.minStockQty) {
        list.push({
          id: `low_${prod.id}`,
          severity: cur === 0 ? 'critical' : 'warning',
          group: 'warehouse',
          category: 'Tồn tối thiểu',
          title: `${prod.sku} — ${prod.name} dưới định mức`,
          detail: `Khả dụng ${cur} / Định mức ${prod.minStockQty} ${prod.unit} · NCC: ${prod.defaultVendor || 'Chưa gán'}`,
          moduleId: 'procurement_rfq',
        });
      }
    }

    // 5. Pending Multi-Level Approvals (1-click drill-in)
    for (const ap of state.approvals || []) {
      if (ap.status === 'approved' || ap.status === 'rejected') continue;
      list.push({
        id: `ap_pend_${ap.id}`,
        severity: ap.status === 'needs_revision' ? 'warning' : 'critical',
        group: 'approval',
        category: 'Chờ phê duyệt',
        title: `${ap.code} — ${ap.title}`,
        detail: `${ap.requesterName} (${ap.department}) · Giá trị ${Math.round(ap.amountVnd || 0).toLocaleString('vi-VN')} đ`,
        moduleId: 'approvals',
        target: { type: 'approval', id: ap.id },
      });
    }

    // 6. Overdue POs, 3-Way Mismatch & Draft Sales Orders awaiting confirmation
    for (const po of state.rfqs || []) {
      if (po.threeWayStatus === 'discrepancy') {
        list.push({
          id: `po_3w_${po.id}`,
          severity: 'critical',
          group: 'order',
          category: 'Đối chiếu 3 chiều',
          title: `Đơn mua ${po.code} lệch 3 chiều (PO ≠ Nhập kho ≠ Hóa đơn)`,
          detail: `NCC ${po.vendorName || '—'} · Giá trị ${Math.round(po.totalVnd || 0).toLocaleString('vi-VN')} đ`,
          moduleId: 'procurement_rfq',
          target: { type: 'rfq', id: po.id },
        });
      } else if (po.status === 'po_issued' && po.expectedDate && po.expectedDate < todayIso) {
        list.push({
          id: `po_late_${po.id}`,
          severity: 'warning',
          group: 'order',
          category: 'PO trễ giao',
          title: `Đơn mua ${po.code} quá hạn giao dự kiến (${po.expectedDate})`,
          detail: `NCC ${po.vendorName || '—'} · ${po.itemName}`,
          moduleId: 'procurement_rfq',
          target: { type: 'rfq', id: po.id },
        });
      }
    }

    for (const so of state.salesOrders || []) {
      if (so.status === 'draft') {
        list.push({
          id: `so_draft_${so.id}`,
          severity: 'warning',
          group: 'order',
          category: 'Đơn SO Nháp',
          title: `Đơn bán ${so.code} (${so.customerName}) đang ở trạng thái Nháp`,
          detail: `Giá trị ${Math.round(so.totalVnd || 0).toLocaleString('vi-VN')} đ · Kho ${so.warehouseName}`,
          moduleId: 'sales_fmcg',
          target: { type: 'so', id: so.id },
        });
      }
    }

    return list.sort((a, b) => (a.severity === 'critical' ? -1 : 1) - (b.severity === 'critical' ? -1 : 1));
  }, [state]);

  const handleAutoScheduleAlerts = async () => {
    setAlertsBusy(true);
    setAlertsNotice(null);
    try {
      const res = await memberAuthFetch('/api/erp/alerts/auto-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const { data, errorText } = await safeReadApiJson<{
        state?: ErpSuiteState;
        createdCount?: number;
        error?: string;
      }>(res);
      if (errorText || !res.ok) {
        setAlertsNotice(errorText || 'Không thể tự động tạo lịch nhắc việc.');
      } else {
        if (data?.state) mergeErpState(data.state);
        setAlertsNotice(
          data?.createdCount && data.createdCount > 0
            ? `Đã tự động tạo ${data.createdCount} lịch nhắc việc mới cho các cảnh báo quá hạn / sắp hết HSD / thiếu tồn.`
            : 'Tất cả cảnh báo hiện tại đều đã có lịch nhắc việc theo dõi.'
        );
      }
    } catch {
      setAlertsNotice('Lỗi kết nối khi tạo lịch nhắc việc tự động.');
    } finally {
      setAlertsBusy(false);
    }
  };

  // Live Cross-Module Action Queue summary
  const actionQueue = useMemo(() => {
    if (!state) return [];
    const items: Array<{
      id: ErpSubModuleId;
      label: string;
      count: number;
      tone: string;
    }> = [
      {
        id: 'warehouse_wms',
        label: 'Kho PO/SO & HSD',
        count: pendingCounts.warehouse_wms || 0,
        tone: 'text-rose-600 dark:text-rose-400',
      },
      {
        id: 'cash_treasury',
        label: 'Nộp tiền CH',
        count: pendingCounts.cash_treasury || 0,
        tone: 'text-emerald-700 dark:text-emerald-400',
      },
      {
        id: 'chain_ops',
        label: 'KDS & Điều chuyển',
        count: pendingCounts.chain_ops || 0,
        tone: 'text-orange-600 dark:text-orange-400',
      },
      {
        id: 'chain_finance',
        label: 'Đối soát Sàn/NH',
        count: pendingCounts.chain_finance || 0,
        tone: 'text-indigo-600 dark:text-indigo-400',
      },
      {
        id: 'store_ops',
        label: 'Kiểm kê kho',
        count: pendingCounts.store_ops || 0,
        tone: 'text-teal-600 dark:text-teal-400',
      },
      {
        id: 'omnichannel_tax',
        label: 'Đơn Giao hàng',
        count: pendingCounts.omnichannel_tax || 0,
        tone: 'text-emerald-600 dark:text-emerald-400',
      },
      {
        id: 'accounting_gl',
        label: 'Công nợ 131/331',
        count: pendingCounts.accounting_gl || 0,
        tone: 'text-amber-600 dark:text-amber-400',
      },
      {
        id: 'sales_fmcg',
        label: 'SO chờ xuất',
        count: pendingCounts.sales_fmcg || 0,
        tone: 'text-sky-600 dark:text-sky-400',
      },
      {
        id: 'approvals',
        label: 'Chờ duyệt',
        count: pendingCounts.approvals || 0,
        tone: 'text-amber-600 dark:text-amber-400',
      },
      {
        id: 'esign',
        label: 'Chờ ký số',
        count: pendingCounts.esign || 0,
        tone: 'text-sky-600 dark:text-sky-400',
      },
      {
        id: 'mrp_qc',
        label: 'Lệnh SX',
        count: pendingCounts.mrp_qc || 0,
        tone: 'text-indigo-600 dark:text-indigo-400',
      },
    ];
    return items.filter((item) => !disabledSet.has(item.id));
  }, [disabledSet, pendingCounts, state]);

  // Grouped directory for Desktop Popover & Mobile Bottom Sheet
  const pickerGroups = useMemo<Array<MobilePickerGroup<ErpSubModuleId>>>(() => {
    return ERP_GROUPS.map((g) => ({
      key: g.key,
      label: g.label,
      items: visibleModules
        .filter((m) => m.group === g.key)
        .map((m) => ({
          id: m.id,
          label: m.label,
          subtitle: m.subtitle,
          badgeCount: pendingCounts[m.id] || 0,
          icon: m.icon,
        })),
    })).filter((g) => g.items.length > 0);
  }, [visibleModules, pendingCounts]);

  const filteredDesktopGroups = useMemo(() => {
    const q = menuQuery.trim();
    if (!q) return pickerGroups;
    return pickerGroups
      .map((g) => ({
        ...g,
        items: g.items.filter(
          (item) => matchViQuery(q, item.label, item.subtitle, g.label) > 0
        ),
      }))
      .filter((g) => g.items.length > 0);
  }, [pickerGroups, menuQuery]);

  const commandModules = useMemo(() => {
    const groupMap = new Map(ERP_GROUPS.map((g) => [g.key, g.label]));
    return visibleModules.map((m) => ({
      id: m.id,
      label: m.label,
      subtitle: m.subtitle,
      groupLabel: groupMap.get(m.group) || 'ERP NEXO',
    }));
  }, [visibleModules]);

  // Global cross-module ERP search (Vietnamese accent-free across all 14 domains)
  const searchResults = useMemo(() => {
    const q = globalQuery.trim();
    if (!q || !state) return [];
    return searchErpUniversal(state, q, { domain: 'all', limit: 10 });
  }, [globalQuery, state]);

  const activityLogs = state?.activityLogs || [];

  useEffect(() => {
    setRecentModules(pushRecentErpModule(effectiveActive));
    if (skipHistoryPushRef.current) {
      skipHistoryPushRef.current = false;
      return;
    }
    setNavHistory((prev) => {
      const currentHead = prev.stack[prev.index];
      if (currentHead === effectiveActive) return prev;
      const truncated = prev.stack.slice(0, prev.index + 1);
      const nextStack = [...truncated, effectiveActive].slice(-20);
      return { stack: nextStack, index: nextStack.length - 1 };
    });
  }, [effectiveActive]);

  const canGoBack = navHistory.index > 0;
  const canGoForward = navHistory.index < navHistory.stack.length - 1;

  const handleGoBack = useCallback(() => {
    if (navHistory.index <= 0) return;
    const nextIdx = navHistory.index - 1;
    const target = navHistory.stack[nextIdx];
    if (!target) return;
    skipHistoryPushRef.current = true;
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    onSelectSubModule(target);
  }, [navHistory, onSelectSubModule]);

  const handleGoForward = useCallback(() => {
    if (navHistory.index >= navHistory.stack.length - 1) return;
    const nextIdx = navHistory.index + 1;
    const target = navHistory.stack[nextIdx];
    if (!target) return;
    skipHistoryPushRef.current = true;
    setNavHistory((prev) => ({ ...prev, index: nextIdx }));
    onSelectSubModule(target);
  }, [navHistory, onSelectSubModule]);

  const activeAccent = TOOLBAR_ACCENT_STYLES[ERP_MODULE_ACCENT[effectiveActive] || 'blue'];

  return (
    <div className="space-y-3 sm:space-y-4">
      {remoteVersionCheck?.hasUpdate && (
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50/90 px-3.5 py-2 text-xs text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-100">
          <div className="flex items-center gap-2 min-w-0">
            <ArrowUpCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="truncate">
              Đã có phiên bản mới{' '}
              <strong className="font-mono">v{remoteVersionCheck.latestVersion}</strong> (hiện tại{' '}
              <span className="font-mono">v{APP_VERSION_INFO.version}</span>).
              {remoteVersionCheck.releaseTitle ? ` ${remoteVersionCheck.releaseTitle}` : ''}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setVersionCenterOpen(true)}
              className="inline-flex h-7 items-center rounded-md border border-emerald-300 bg-white px-2.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300"
            >
              Xem thay đổi
            </button>
            <button
              type="button"
              onClick={() => void applyHardAppUpgrade()}
              className="inline-flex h-7 items-center rounded-md bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700 whitespace-nowrap cursor-pointer"
            >
              Nâng cấp ngay
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MINIMALIST SINGLE-ROW ODOO HOME TOOLBAR (when on Home Dashboard)      */}
      {/* ===================================================================== */}
      {roleHomeOpen ? (
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2.5 rounded-xl border border-slate-200/85 bg-white px-3 py-2 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          {/* Quick App Search */}
          <div className="relative flex-1 min-w-[180px] sm:max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={homeSearch}
              onChange={(e) => setHomeSearch(e.target.value)}
              placeholder="Tìm ứng dụng (gõ không dấu)..."
              className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50/80 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
            {homeSearch && (
              <button
                type="button"
                onClick={() => setHomeSearch('')}
                aria-label="Xóa tìm kiếm"
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Right Controls: Universal Lookup + Ctrl+K + Role Switcher + Grid / Folder / Overview Toggle + Refresh */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActionCenterOpen(true)}
              title="Trung tâm Điều hành & Phê duyệt 1 chạm (Alt+D)"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/85 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
            >
              <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Điều hành</span>
              {actionQueue.length > 0 && (
                <span className="font-mono text-[11px] font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {actionQueue.reduce((s, a) => s + a.count, 0)}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setLookupInitialQuery(homeSearch);
                setLookupOpen(true);
              }}
              title="Tra cứu chứng từ, khách hàng, SKU & nhân sự toàn ERP (Alt+L)"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Database className="h-3.5 w-3.5 shrink-0" />
              <span>Tra cứu ERP</span>
            </button>

            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              title="Bảng lệnh nhanh (Ctrl+K)"
              className="hidden sm:inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
            >
              <Command className="h-3.5 w-3.5 shrink-0" />
              <span className="font-mono text-[11px]">Ctrl+K</span>
            </button>

            {isManager && (
              <div className="flex items-center gap-1.5">
                <UserCircle2 className="h-4 w-4 text-slate-400 shrink-0 hidden sm:block" />
                <select
                  aria-label="Chuyển vai trò nhân sự"
                  value={effectiveRbac.roleId}
                  onChange={(e) => setActiveDemoRoleId(e.target.value || null)}
                  className="h-8.5 max-w-[205px] rounded-lg border border-slate-200 bg-slate-50/80 px-2.5 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                    <option key={acc.roleId} value={acc.roleId}>
                      {acc.titleVi} — {acc.fullName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex items-center rounded-lg border border-slate-200/80 bg-slate-100/90 p-0.5 dark:border-slate-800 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => handleChangeHomeViewMode('icons')}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  homeViewMode === 'icons'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Grid3x3 className="h-3.5 w-3.5" />
                <span>Lưới</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeHomeViewMode('folders')}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  homeViewMode === 'folders'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <Folder className="h-3.5 w-3.5" />
                <span>Thư mục</span>
              </button>
              <button
                type="button"
                onClick={() => handleChangeHomeViewMode('overview')}
                className={`inline-flex h-7.5 items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                  homeViewMode === 'overview'
                    ? 'bg-slate-900 text-white shadow-xs dark:bg-indigo-600 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                <BarChart3 className="h-3.5 w-3.5" />
                <span>Tổng quan</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleToggleSimpleMode}
              title={
                simpleMode
                  ? 'Đang ở Chế độ Đơn giản (chỉ hiện phân hệ cốt lõi) — Bấm để mở toàn bộ 37+ phân hệ'
                  : 'Đang ở Chế độ Chuyên sâu (37+ phân hệ) — Bấm để rút gọn cho nhân sự mới'
              }
              className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                simpleMode
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
              <span>{simpleMode ? 'Đơn giản' : 'Chuyên sâu'}</span>
            </button>

            <button
              type="button"
              onClick={() => setBulkImportOpen(true)}
              title="Nhập nhanh hàng loạt Sản phẩm, Tồn đầu kỳ, Kho, Nhân sự từ Excel / CSV"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Upload className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>Nhập Excel</span>
            </button>

            <button
              type="button"
              onClick={() => setSetupWizardOpen(true)}
              title="Hướng dẫn Khởi tạo Doanh nghiệp trong 5 phút (Kho · VietQR · SKU)"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <Rocket className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Setup 5 phút</span>
            </button>

            <button
              type="button"
              onClick={() => openAutomationHub('vietqr')}
              title="VietQR thu nợ, Đề xuất đặt hàng tự động, Checklist chốt kỳ & Snapshot khôi phục"
              className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
            >
              <QrCode className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
              <span>Tự động hóa</span>
            </button>

            <button
              type="button"
              onClick={() => setVersionCenterOpen(true)}
              title={`Phiên bản NEXO ERP v${APP_VERSION_INFO.version} — Kiểm tra cập nhật & lịch sử phát hành`}
              className={`inline-flex h-8.5 items-center gap-1 rounded-lg border px-2 font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap cursor-pointer transition-colors ${
                remoteVersionCheck?.hasUpdate
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <Tag className="h-3 w-3 shrink-0" />
              <span>v{APP_VERSION_INFO.version}</span>
            </button>

            <button
              type="button"
              onClick={() => loadState(false)}
              disabled={loading}
              title="Làm mới dữ liệu ERP"
              aria-label="Làm mới dữ liệu ERP"
              className="inline-flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* ===================================================================== */}
          {/* UNIFIED ULTRA-COMPACT FLAT ERP TOOLBAR (MAX 2 SLIM ROWS ON DESKTOP)   */}
          {/* ===================================================================== */}
          <div
            className={`hidden md:block rounded-xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 ${activeAccent.topStripe}`}
          >
            {/* Row 1: Responsive Zero-Overlap Primary Flat Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
              {/* Left Navigation Cluster (wraps cleanly, zero overlap) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleQuickSidebar}
                  title={quickSidebarOpen ? 'Thu gọn thanh phân hệ bên trái (Alt+B)' : 'Mở thanh phân hệ bên trái (Alt+B)'}
                  className="hidden lg:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {quickSidebarOpen ? (
                    <PanelLeftClose className="h-3.5 w-3.5" />
                  ) : (
                    <PanelLeftOpen className="h-3.5 w-3.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={onOpenAppLauncher}
                  title="Kho Ứng dụng ERP"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-colors cursor-pointer dark:bg-indigo-500"
                >
                  <Grid2x2 className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setRoleHomeOpen((v) => !v)}
                  title="Bàn làm việc NEXO theo Vai trò (Alt+H)"
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  <Home className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden xl:inline">Bàn làm việc</span>
                </button>

                {/* Compact History Back / Forward */}
                <div className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950 shrink-0">
                  <button
                    type="button"
                    onClick={handleGoBack}
                    disabled={!canGoBack}
                    title="Quay lại phân hệ trước"
                    className="flex h-7.5 w-6.5 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                  </button>
                  <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-800" />
                  <button
                    type="button"
                    onClick={handleGoForward}
                    disabled={!canGoForward}
                    title="Tiến tới phân hệ sau"
                    className="flex h-7.5 w-6.5 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-30 disabled:cursor-not-allowed dark:text-slate-300 cursor-pointer"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Active App Dropdown Switcher */}
                <div className="relative shrink-0" ref={desktopMenuRef}>
                  <button
                    type="button"
                    title={activeDef.label}
                    onClick={() => {
                      setDesktopMenuOpen((v) => !v);
                      setMenuQuery('');
                    }}
                    className={`inline-flex h-8 max-w-[180px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${activeAccent.switcherBtn}`}
                  >
                    <ActiveIcon className={`h-3.5 w-3.5 shrink-0 ${activeAccent.iconText}`} />
                    <span className="truncate">{activeDef.shortLabel}</span>
                    <ChevronDown
                      className={`h-3 w-3 shrink-0 opacity-70 transition-transform ${
                        desktopMenuOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {desktopMenuOpen && (
                    <div className="absolute left-0 top-10 z-50 w-[680px] max-w-[calc(100vw-3rem)] rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
                      <div className="flex items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                        <div className="relative flex-1">
                          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                          <input
                            type="text"
                            autoFocus
                            value={menuQuery}
                            onChange={(e) => setMenuQuery(e.target.value)}
                            placeholder="Chuyển nhanh phân hệ ERP..."
                            className="h-8.5 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleToggleSimpleMode}
                          className="inline-flex h-8.5 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          <span>{simpleMode ? 'Mở Chuyên sâu' : 'Chế độ Đơn giản'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDesktopMenuOpen(false);
                            onOpenAppLauncher();
                          }}
                          className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap shrink-0 cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
                        >
                          <Grid2x2 className="h-3.5 w-3.5" />
                          Kho ứng dụng
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto">
                        {filteredDesktopGroups.map((group) => {
                          const grpStyle =
                            TOOLBAR_ACCENT_STYLES[
                              ERP_GROUP_ACCENT[(group.key as ErpGroupKey) || 'core'] || 'blue'
                            ];
                          return (
                            <div key={group.key} className="space-y-1">
                              <div className={`px-2 py-1 text-[11px] font-bold ${grpStyle.groupText}`}>
                                {group.label}
                              </div>
                              {group.items.map((item) => {
                                const Icon = item.icon;
                                const isCurrent = item.id === effectiveActive;
                                const modAccent =
                                  TOOLBAR_ACCENT_STYLES[ERP_MODULE_ACCENT[item.id] || 'blue'];
                                return (
                                  <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => {
                                      handleOpenErpModule(item.id);
                                      setDesktopMenuOpen(false);
                                    }}
                                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                                      isCurrent
                                        ? modAccent.dropdownActive
                                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 min-w-0">
                                      {Icon && (
                                        <Icon
                                          className={`h-3.5 w-3.5 shrink-0 ${
                                            isCurrent ? 'text-current' : modAccent.iconText
                                          }`}
                                        />
                                      )}
                                      <span className="font-medium truncate">{item.label}</span>
                                    </div>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      {typeof item.badgeCount === 'number' && item.badgeCount > 0 && (
                                        <span
                                          className={`font-mono-num text-[11px] font-semibold tabular-nums ${
                                            isCurrent
                                              ? 'text-amber-200'
                                              : 'text-amber-600 dark:text-amber-400'
                                          }`}
                                        >
                                          {item.badgeCount}
                                        </span>
                                      )}
                                      {isCurrent && <Check className="h-3.5 w-3.5" />}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Pin / Unpin Active Module to Quick Favorites */}
                <button
                  type="button"
                  onClick={() => handleTogglePinModule(effectiveActive)}
                  title={
                    pinnedModules.includes(effectiveActive)
                      ? 'Bỏ ghim phân hệ này khỏi Truy cập nhanh'
                      : 'Ghim phân hệ này vào Truy cập nhanh'
                  }
                  aria-label="Ghim phân hệ hiện tại"
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                    pinnedModules.includes(effectiveActive)
                      ? 'border-amber-200 bg-amber-50/90 text-amber-600 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-400'
                      : 'border-slate-200 bg-white text-slate-400 hover:text-amber-500 dark:border-slate-700 dark:bg-slate-950'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      pinnedModules.includes(effectiveActive) ? 'fill-current' : ''
                    }`}
                  />
                </button>

                {/* Unified "Liên kết ▾" Popover Menu (Luồng nghiệp vụ + Vừa mở + Việc cần xử lý + NEXO) */}
                <div className="relative shrink-0" ref={interlinkMenuRef}>
                  <button
                    type="button"
                    onClick={() => setInterlinkMenuOpen((v) => !v)}
                    title="Luồng nghiệp vụ liên kết, phân hệ vừa mở & việc cần xử lý"
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      interlinkMenuOpen
                        ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                    }`}
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" />
                    <span className="hidden lg:inline">Liên kết</span>
                    {actionQueue.length > 0 && (
                      <span className="font-mono text-[10px] font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                        {actionQueue.reduce((s, a) => s + a.count, 0)}
                      </span>
                    )}
                    <ChevronDown className="h-3 w-3 opacity-70" />
                  </button>

                  {interlinkMenuOpen && (() => {
                    const meta = ERP_INTERLINK_GRAPH[effectiveActive];
                    const flow = meta ? ERP_WORKFLOW_FLOWS[meta.flowId] : undefined;
                    const visibleById = new Map(visibleModules.map((m) => [m.id, m]));
                    const flowSteps = (flow?.steps || []).filter((s) => visibleById.has(s.moduleId));
                    const recentList = recentModules
                      .filter((id) => id !== effectiveActive && visibleById.has(id))
                      .slice(0, 5)
                      .map((id) => visibleById.get(id)!);
                    return (
                      <div className="absolute left-0 top-10 z-50 w-[440px] max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-3 shadow-xl dark:border-slate-700 dark:bg-slate-900 space-y-3 text-xs">
                        {flowSteps.length > 0 && (
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal-700 dark:text-teal-400 mb-1.5">
                              <Compass className="h-3.5 w-3.5" />
                              <span>Luồng nghiệp vụ: {flow?.title}</span>
                            </div>
                            <div className="flex flex-wrap items-center gap-1">
                              {flowSteps.map((step, idx) => (
                                <React.Fragment key={step.moduleId}>
                                  {idx > 0 && <ChevronRight className="h-3 w-3 text-slate-300" />}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      handleOpenErpModule(step.moduleId);
                                      setInterlinkMenuOpen(false);
                                    }}
                                    className={`rounded-md px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                      step.moduleId === effectiveActive
                                        ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                                        : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800 dark:bg-slate-800 dark:text-slate-200'
                                    }`}
                                  >
                                    {step.label}
                                  </button>
                                </React.Fragment>
                              ))}
                            </div>
                          </div>
                        )}

                        {actionQueue.length > 0 && (
                          <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                              Việc cần xử lý ngay
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              {actionQueue.slice(0, 6).map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() => {
                                    handleOpenErpModule(item.id);
                                    setInterlinkMenuOpen(false);
                                  }}
                                  className="flex items-center justify-between rounded-lg border border-slate-200/80 px-2.5 py-1.5 text-left hover:border-teal-300 hover:bg-teal-50/40 dark:border-slate-800 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <span className="truncate text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                    {item.label}
                                  </span>
                                  <span className={`font-mono text-[11px] font-bold tabular-nums ${item.tone}`}>
                                    {item.count}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {recentList.length > 0 && (
                          <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                            <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1.5">
                              <History className="h-3 w-3" />
                              <span>Phân hệ vừa mở</span>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {recentList.map((rm) => (
                                <button
                                  key={rm.id}
                                  type="button"
                                  onClick={() => {
                                    handleOpenErpModule(rm.id);
                                    setInterlinkMenuOpen(false);
                                  }}
                                  className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                                >
                                  {rm.shortLabel}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {onNavigateWorkspaceTab && (meta?.workspaceLinks || []).length > 0 && (
                          <div className="border-t border-slate-100 pt-2.5 dark:border-slate-800">
                            <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 mb-1">
                              Liên kết ngoài ERP (NEXO)
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {(meta?.workspaceLinks || []).map((ws) => (
                                <button
                                  key={ws.tab}
                                  type="button"
                                  onClick={() => {
                                    onNavigateWorkspaceTab(ws.tab);
                                    setInterlinkMenuOpen(false);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:text-teal-700 dark:border-slate-700 dark:text-slate-200 cursor-pointer"
                                >
                                  <span>{ws.label}</span>
                                  <ArrowUpRight className="h-3 w-3" />
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Right Action & Utilities Cluster (Clean, Spaced, Zero Collision) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {state && (
                  <button
                    type="button"
                    title={ERP_QUICK_CREATE_LABEL[effectiveActive]}
                    onClick={() => setQuickCreateOpen(true)}
                    className="inline-flex h-8 max-w-[160px] items-center gap-1 rounded-lg bg-blue-600 px-2.5 text-xs font-semibold text-white hover:bg-blue-700 whitespace-nowrap shrink-0 cursor-pointer dark:bg-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate hidden xl:inline">{ERP_QUICK_CREATE_LABEL[effectiveActive]}</span>
                    <span className="xl:hidden">Tạo</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setActionCenterOpen(true)}
                  title="Trung tâm Điều hành & Phê duyệt 1 chạm (Alt+D)"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50/80 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 whitespace-nowrap cursor-pointer dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300"
                >
                  <ClipboardCheck className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden lg:inline">Điều hành</span>
                  {actionQueue.length > 0 && (
                    <span className="font-mono text-[10px] font-bold tabular-nums text-rose-600 dark:text-rose-400">
                      {actionQueue.reduce((s, a) => s + a.count, 0)}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setLookupInitialQuery(globalQuery);
                    setLookupOpen(true);
                  }}
                  title="Tra cứu toàn hệ thống ERP & Xuất CSV (Alt+L)"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 whitespace-nowrap cursor-pointer dark:border-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300"
                >
                  <Search className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden lg:inline">Tra cứu</span>
                </button>

                {/* Consolidated "Tiện ích ▾" Popover (Import Excel, Setup 5p, VietQR/Auto-Replenish/Chốt kỳ/Snapshot, Simple Mode, Export, Drive, TV, Version) */}
                {state && (
                  <div className="relative shrink-0" ref={exportMenuRef}>
                    <button
                      type="button"
                      onClick={() => setExportMenuOpen((v) => !v)}
                      title="Tiện ích ERP: Nhập Excel, Setup 5 phút, VietQR, Tự động hóa, Snapshot, Xuất báo cáo & Phiên bản"
                      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                        exportMenuOpen
                          ? 'border-slate-900 bg-slate-900 text-white dark:border-white dark:bg-white dark:text-slate-900'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                      }`}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                      <span>Tiện ích</span>
                      <ChevronDown className="h-3 w-3 opacity-70" />
                    </button>

                    {exportMenuOpen && (
                      <div className="absolute right-0 top-9.5 z-50 w-72 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900 text-xs space-y-0.5">
                        <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Tăng tốc &amp; Trải nghiệm
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            handleToggleSimpleMode();
                            setExportMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <SlidersHorizontal className="h-4 w-4 text-amber-600 shrink-0" />
                            <span>{simpleMode ? 'Chuyển sang Chuyên sâu (37+)' : 'Chế độ Đơn giản (8 cốt lõi)'}</span>
                          </span>
                          <span className="font-mono text-[10px] font-bold text-slate-500">
                            {simpleMode ? 'BẬT' : 'TẮT'}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBulkImportOpen(true);
                            setExportMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-emerald-50 hover:text-emerald-800 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Upload className="h-4 w-4 text-emerald-600 shrink-0" />
                          <div>
                            <div className="font-semibold">Nhập Excel / CSV hàng loạt</div>
                            <div className="text-[10px] text-slate-500">SKU, Tồn FEFO, Kho, Nhân sự (tối đa 500 dòng)</div>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSetupWizardOpen(true);
                            setExportMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-indigo-50 hover:text-indigo-800 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Rocket className="h-4 w-4 text-indigo-600 shrink-0" />
                          <div>
                            <div className="font-semibold">Khởi tạo Doanh nghiệp 5 phút</div>
                            <div className="text-[10px] text-slate-500">Wizard thiết lập Kho, VietQR &amp; SKU đầu kỳ</div>
                          </div>
                        </button>

                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                        <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Tự động hóa &amp; An toàn Dữ liệu
                        </div>
                        <button
                          type="button"
                          onClick={() => openAutomationHub('vietqr')}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <QrCode className="h-4 w-4 text-teal-600 shrink-0" />
                          <span>VietQR động &amp; Tin nhắn Nhắc nợ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAutomationHub('replenish')}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ShoppingCart className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>Đề xuất Đặt hàng Thông minh</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAutomationHub('closing')}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <ClipboardCheck className="h-4 w-4 text-indigo-600 shrink-0" />
                          <span>Checklist Chốt tháng &amp; Khóa kỳ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openAutomationHub('snapshots')}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Database className="h-4 w-4 text-slate-600 dark:text-slate-300 shrink-0" />
                          <span>Snapshot Khôi phục &amp; Offline Sync</span>
                        </button>

                        <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                        <div className="px-2.5 pt-1 pb-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Xuất Báo cáo &amp; Hệ thống
                        </div>
                        <button
                          type="button"
                          disabled={!effectiveRbac.canExportExcel}
                          onClick={async () => {
                            setExportMenuOpen(false);
                            const { computeReport360Metrics, exportReport360Excel10Sheets } = await import(
                              '../utils/erpReport360Export'
                            );
                            const filterOpts = {
                              fromDate: '',
                              toDate: '',
                              branch: 'all',
                              region: 'all',
                              staff: 'all',
                              channel: 'all',
                              search: '',
                            };
                            const ds = computeReport360Metrics(state, filterOpts);
                            exportReport360Excel10Sheets(ds, filterOpts, effectiveRbac);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-emerald-50 hover:text-emerald-800 disabled:opacity-40 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FileSpreadsheet className="h-4 w-4 text-emerald-600 shrink-0" />
                          <span>Xuất Excel 10 Sheet (Báo cáo 360°)</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setExportMenuOpen(false);
                            const { computeReport360Metrics, openReport360PrintPreview } = await import(
                              '../utils/erpReport360Export'
                            );
                            const filterOpts = {
                              fromDate: '',
                              toDate: '',
                              branch: 'all',
                              region: 'all',
                              staff: 'all',
                              channel: 'all',
                              search: '',
                            };
                            const ds = computeReport360Metrics(state, filterOpts);
                            openReport360PrintPreview(ds, filterOpts, effectiveRbac);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Printer className="h-4 w-4 text-teal-700 shrink-0" />
                          <span>In / Xuất PDF A4 Báo cáo 360°</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDriveBackupOpen(true);
                            setExportMenuOpen(false);
                          }}
                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <HardDrive className="h-4 w-4 text-sky-600 shrink-0" />
                          <span>Sao lưu lên Google Drive</span>
                        </button>
                        {onOpenTvWarRoom && (
                          <button
                            type="button"
                            onClick={() => {
                              setExportMenuOpen(false);
                              onOpenTvWarRoom();
                            }}
                            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Tv className="h-4 w-4 text-amber-500 shrink-0" />
                            <span>Mở Màn hình TV War Room</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setVersionCenterOpen(true);
                            setExportMenuOpen(false);
                          }}
                          className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-slate-800 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <Tag className="h-4 w-4 text-slate-500 shrink-0" />
                            <span>Phiên bản &amp; Nâng cấp GitHub</span>
                          </span>
                          <span className="font-mono text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            v{APP_VERSION_INFO.version}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setCommandOpen(true)}
                  title="Bảng lệnh nhanh (Ctrl+K)"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <Command className="h-3.5 w-3.5" />
                </button>

                {/* Smart Alerts */}
                <button
                  type="button"
                  onClick={() => {
                    setShowAlerts((v) => !v);
                    setShowActivityLog(false);
                  }}
                  title="Trung tâm Cảnh báo Thông minh"
                  className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    showAlerts
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : smartAlerts.some((a) => a.severity === 'critical')
                        ? 'border-rose-200 bg-rose-50/85 text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
                        : 'border-amber-200 bg-amber-50/80 text-amber-800 hover:bg-amber-100 dark:border-amber-900/80 dark:bg-amber-950/45 dark:text-amber-300'
                  }`}
                >
                  <Bell className="h-3.5 w-3.5" />
                  <span className="font-mono-num text-[11px] font-bold tabular-nums">
                    {smartAlerts.length}
                  </span>
                </button>

                {/* Module Settings / App Store */}
                <button
                  type="button"
                  onClick={() => (onOpenAppStore ? onOpenAppStore() : onOpenSettings?.())}
                  title="Cài đặt phân hệ ERP & Bật/tắt ứng dụng"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
                >
                  <Settings className="h-3.5 w-3.5" />
                </button>

                {/* Toggle Collapsible Sub-Tab Row (Row 2) */}
                <button
                  type="button"
                  onClick={toggleSubTabsCollapsed}
                  title={subTabsCollapsed ? 'Mở rộng hàng tab phân hệ phụ' : 'Thu gọn hàng tab phụ để tối đa diện tích'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                >
                  {subTabsCollapsed ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronUp className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* Row 2 (Collapsible Slim Sub-Tab Row): 4-Group Fast Switcher + Sibling Tabs + Log + Refresh */}
            {!subTabsCollapsed && (
              <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/70 px-2.5 py-1 dark:border-slate-800/80 dark:bg-slate-950/40 rounded-b-xl">
                <div className="flex items-center gap-1.5 min-w-0 flex-1 overflow-x-auto no-scrollbar">
                  {/* Compact 4-Group Selector */}
                  <div className="flex items-center gap-0.5 rounded-md bg-slate-200/60 p-0.5 shrink-0 dark:bg-slate-800/80">
                    {ERP_GROUPS.map((grp) => {
                      const targetMod = visibleModules.find((m) => m.group === grp.key);
                      if (!targetMod) return null;
                      const isCurGrp = activeGroupDef.key === grp.key;
                      return (
                        <button
                          key={grp.key}
                          type="button"
                          onClick={() => {
                            if (!isCurGrp) handleOpenErpModule(targetMod.id);
                          }}
                          className={`px-2 py-0.5 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                            isCurGrp
                              ? 'bg-white text-slate-900 font-semibold shadow-2xs dark:bg-slate-900 dark:text-white'
                              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                          }`}
                        >
                          {grp.shortLabel}
                        </button>
                      );
                    })}
                  </div>

                  <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-800 shrink-0" />

                  {/* Sibling Modules in Current Group */}
                  <div className="flex items-center gap-1 min-w-0">
                    {siblingModules.map((mod) => {
                      const active = mod.id === effectiveActive;
                      const count = pendingCounts[mod.id] || 0;
                      const ModIcon = mod.icon;
                      const modStyle = TOOLBAR_ACCENT_STYLES[ERP_MODULE_ACCENT[mod.id] || 'blue'];
                      return (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => handleOpenErpModule(mod.id)}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            active ? modStyle.siblingActive : modStyle.siblingHover
                          }`}
                        >
                          <ModIcon
                            className={`h-3 w-3 shrink-0 ${active ? 'text-current' : modStyle.iconText}`}
                          />
                          <span>{mod.shortLabel}</span>
                          {count > 0 && (
                            <span
                              className={`font-mono-num text-[10px] font-semibold tabular-nums ${
                                active ? 'opacity-90' : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Right Slim Actions: Activity Log + Refresh */}
                <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setShowActivityLog((v) => !v);
                      setShowAlerts(false);
                    }}
                    title="Nhật ký hoạt động liên phân hệ"
                    className={`inline-flex h-6.5 items-center gap-1 rounded-md px-2 text-[11px] font-medium transition-colors cursor-pointer ${
                      showActivityLog
                        ? 'bg-teal-600 text-white'
                        : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Activity className="h-3 w-3" />
                    <span className="font-mono-num tabular-nums">{activityLogs.length}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => loadState(false)}
                    disabled={loading}
                    title="Làm mới dữ liệu ERP"
                    className="inline-flex h-6.5 w-6.5 items-center justify-center rounded-md text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>
            )}
          </div>

      {/* ===================================================================== */}
      {/* MOBILE REFINED NATIVE APP BAR + BOTTOM SHEET PICKER                   */}
      {/* ===================================================================== */}
      <div className="md:hidden space-y-2.5">
        {/* Mobile Top Utility Bar */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenAppLauncher}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/90 px-3 text-xs font-semibold text-indigo-700 active:scale-[0.98] transition-transform dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Grid2x2 className="h-4 w-4" />
              <span>Kho ERP</span>
            </button>
            <button
              type="button"
              onClick={() => setRoleHomeOpen((v) => !v)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold active:scale-[0.98] transition-transform ${
                roleHomeOpen
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-200 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Home className="h-4 w-4" />
              <span>Vai trò</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {state && (
              <button
                type="button"
                onClick={() => setQuickCreateOpen(true)}
                className="inline-flex h-10 items-center gap-1 rounded-xl bg-blue-600 px-3 text-xs font-semibold text-white active:scale-[0.98] transition-transform dark:bg-blue-500"
              >
                <Plus className="h-4 w-4" />
                <span>Tạo mới</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMobileSearch((v) => !v)}
              aria-label="Tìm chứng từ ERP"
              className={`flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                showMobileSearch
                  ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500'
                  : 'border-sky-200/90 bg-sky-50/75 text-sky-700 dark:border-sky-900 dark:bg-sky-950/45 dark:text-sky-300'
              }`}
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAlerts((v) => !v);
                setShowActivityLog(false);
              }}
              aria-label="Trung tâm Cảnh báo"
              className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                showAlerts
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : smartAlerts.some((a) => a.severity === 'critical')
                    ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900 dark:bg-rose-950/60 dark:text-rose-300'
                    : 'border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Bell className="h-4 w-4" />
              <span className="font-mono-num text-[11px] font-semibold tabular-nums">
                {smartAlerts.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowActivityLog((v) => !v);
                setShowAlerts(false);
              }}
              aria-label="Nhật ký hoạt động"
              className={`inline-flex h-10 items-center gap-1 rounded-xl border px-2.5 text-xs font-medium transition-colors ${
                showActivityLog
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                  : 'border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
              }`}
            >
              <Activity className="h-4 w-4" />
              <span className="font-mono-num text-[11px] tabular-nums">{activityLogs.length}</span>
            </button>
            {state && (
              <button
                type="button"
                onClick={() => setDriveBackupOpen(true)}
                aria-label="Sao lưu Google Drive"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-sky-50/75 text-sky-700 dark:border-sky-900 dark:bg-sky-950/45 dark:text-sky-300"
              >
                <HardDrive className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => loadState(false)}
              disabled={loading}
              aria-label="Làm mới dữ liệu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200/90 bg-white text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* Expandable Mobile Global Search */}
        {showMobileSearch && (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={globalQuery}
              onChange={(e) => setGlobalQuery(e.target.value)}
              placeholder="Tìm không dấu: mã SO/PO, SKU, nhân sự, chứng từ..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
            {globalQuery && (
              <button
                type="button"
                onClick={() => setGlobalQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
              >
                <X className="h-4 w-4" />
              </button>
            )}
            {searchResults.length > 0 && (
              <div className="mt-1.5 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {searchResults.map((hit) => (
                  <button
                    key={hit.key}
                    type="button"
                    onClick={() => {
                      if (hit.detail) {
                        handleOpenDetailGuarded(hit.detail);
                      } else if (hit.employeeCode) {
                        openEmployeeProfileModal({ employeeCode: hit.employeeCode });
                      } else {
                        handleOpenErpModule(hit.moduleId);
                      }
                      setGlobalQuery('');
                      setShowMobileSearch(false);
                    }}
                    className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <div className="min-w-0">
                      <div className="font-mono-num text-[11px] font-semibold text-slate-500">
                        {hit.code} · {hit.moduleLabel}
                      </div>
                      <div className="truncate font-medium text-slate-900 dark:text-slate-100">
                        {hit.title}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Single-Row Native Mobile Module Selector (Opens Bottom Sheet) */}
        <MobileModulePicker
          activeId={effectiveActive}
          activeLabel={roleHomeOpen ? `Bàn làm việc · ${effectiveRbac.roleName}` : activeDef.label}
          activeGroupLabel={`ERP NEXO · ${activeGroupDef.shortLabel}`}
          activeIcon={ActiveIcon}
          groups={pickerGroups}
          onSelect={handleOpenErpModule}
          title="Chuyển phân hệ ERP NEXO"
          triggerHint="Phân hệ"
        />

        {/* Single-Line Horizontal Pending Queue Strip (replaces 6 stacked KPI boxes) */}
        {state && actionQueue.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {actionQueue.map((item) => {
              const isCurrent = effectiveActive === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleOpenErpModule(item.id)}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs whitespace-nowrap shrink-0 transition-colors ${
                    isCurrent
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200/80 bg-white text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`font-mono-num font-bold tabular-nums ${
                      isCurrent ? 'text-amber-300 dark:text-amber-700' : item.tone
                    }`}
                  >
                    {item.count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Mobile Interlink & Universal Lookup Quick Trigger */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setInterlinkSheetOpen(true)}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/80 px-2.5 text-[11px] font-semibold text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300"
            >
              <Link2 className="h-3.5 w-3.5" />
              <span>Liên kết</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLookupInitialQuery('');
                setLookupOpen(true);
              }}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Database className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>Tra cứu</span>
            </button>
          </div>
          {visibleModules.some((m) => m.id === 'reports_360') && (
            <button
              type="button"
              onClick={() => handleOpenErpModule('reports_360')}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50/80 px-2.5 text-[11px] font-semibold text-teal-800 dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Báo cáo 360°</span>
            </button>
          )}
        </div>
      </div>
        </>
      )}

      {/* Collapsible Smart Automated Action Center */}
      {showAlerts && state && (() => {
        const filteredAlerts =
          alertCategoryFilter === 'all'
            ? smartAlerts
            : smartAlerts.filter((a) => a.group === alertCategoryFilter);
        const countsByGroup = {
          all: smartAlerts.length,
          warehouse: smartAlerts.filter((a) => a.group === 'warehouse').length,
          debt: smartAlerts.filter((a) => a.group === 'debt').length,
          approval: smartAlerts.filter((a) => a.group === 'approval').length,
          order: smartAlerts.filter((a) => a.group === 'order').length,
        };
        return (
          <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2.5 dark:border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Trung tâm Tác vụ & Cảnh báo ERP ({smartAlerts.length} mục cần xử lý)</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={alertsBusy || smartAlerts.length === 0}
                  onClick={handleAutoScheduleAlerts}
                  className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-45 cursor-pointer dark:bg-slate-100 dark:text-slate-900"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  {alertsBusy ? 'Đang tạo lịch...' : 'Tạo lịch nhắc việc tự động'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAlerts(false)}
                  className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                >
                  Thu gọn
                </button>
              </div>
            </div>

            {/* Category Filter Tabs */}
            <div className="mt-2.5 flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'warehouse', label: 'Kho & HSD' },
                  { id: 'debt', label: 'Công nợ 131/331' },
                  { id: 'approval', label: 'Phê duyệt' },
                  { id: 'order', label: 'Đơn hàng' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAlertCategoryFilter(tab.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    alertCategoryFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span className="font-mono-num text-[10px] opacity-80">
                    ({countsByGroup[tab.id]})
                  </span>
                </button>
              ))}
            </div>

            {alertsNotice && (
              <div className="mt-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
                {alertsNotice}
              </div>
            )}

            <div className="mt-2.5 max-h-72 divide-y divide-slate-200 overflow-y-auto text-xs dark:divide-slate-800">
              {filteredAlerts.length === 0 ? (
                <div className="py-5 text-center text-slate-400">
                  Không có cảnh báo hay tác vụ tồn đọng nào trong nhóm này.
                </div>
              ) : (
                filteredAlerts.slice(0, 35).map((al) => (
                  <div
                    key={al.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            al.severity === 'critical'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          [{al.category}]
                        </span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {al.title}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">{al.detail}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        if (al.target) {
                          handleOpenDetailGuarded(al.target);
                        } else {
                          handleOpenErpModule(al.moduleId);
                        }
                        setShowAlerts(false);
                      }}
                      className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
                    >
                      {al.target ? 'Mở phiếu →' : 'Kiểm tra →'}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })()}

      {/* Collapsible Cross-Module Activity Chatter */}
      {showActivityLog && state && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2 dark:border-slate-800">
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Nhật ký Hoạt động Liên phân hệ ERP (Mới nhất)
            </div>
            <button
              type="button"
              onClick={() => setShowActivityLog(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
            >
              Thu gọn
            </button>
          </div>
          <div className="mt-2.5 max-h-52 divide-y divide-slate-200 overflow-y-auto text-xs dark:divide-slate-800">
            {activityLogs.length === 0 ? (
              <div className="py-4 text-center text-slate-400">Chưa có hoạt động nào.</div>
            ) : (
              activityLogs.slice(0, 20).map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() =>
                        openErpRecordDirect({
                          code: log.recordCode,
                          fallbackModule: log.module,
                        })
                      }
                      className="font-mono-num font-semibold text-indigo-700 underline decoration-indigo-300 hover:text-indigo-900 dark:text-indigo-400 cursor-pointer"
                    >
                      {log.recordCode}
                    </button>
                    <span className="ml-1.5 font-medium text-slate-700 dark:text-slate-300">
                      {log.actorName}:
                    </span>{' '}
                    <span className="text-slate-600 dark:text-slate-400">{log.summary}</span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-400">
                    {new Date(log.createdAt).toLocaleString('vi-VN')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Active ERP Module Workspace */}
      {loading && !state ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Đang tải dữ liệu Trung tâm ERP...
        </div>
      ) : error ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => loadState(false)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-semibold text-white hover:bg-rose-800 cursor-pointer dark:bg-rose-600 dark:hover:bg-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Thử kết nối lại
          </button>
        </div>
      ) : state ? (
        <>
          {(effectiveRbac.isDemoImpersonating || state.rbacCostMasked) && (
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/80 px-3.5 py-2 text-xs text-indigo-950 dark:border-indigo-900/70 dark:bg-indigo-950/50 dark:text-indigo-100">
              <div className="flex flex-wrap items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <span className="font-semibold">
                  {effectiveRbac.isDemoImpersonating
                    ? `Đang giả lập vai trò: ${effectiveRbac.roleName}`
                    : `Phân quyền đang áp dụng: ${effectiveRbac.roleName}`}
                </span>
                <span className="text-indigo-700/80 dark:text-indigo-300/80">·</span>
                <span className="text-[11px] text-indigo-800 dark:text-indigo-200">
                  {state.rbacCostMasked || !effectiveRbac.canViewCostAndMargin
                    ? 'Giá vốn & Biên lợi nhuận đang được ẩn bởi máy chủ'
                    : 'Được phép xem Giá vốn & Biên lợi nhuận'}
                </span>
              </div>
              {isManager && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={getActiveDemoRoleId() || ''}
                    onChange={(e) => setActiveDemoRoleId(e.target.value || null)}
                    className="h-7 rounded border border-indigo-200 bg-white px-2 text-[11px] font-medium text-slate-800 dark:border-indigo-800 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Về tài khoản Quản trị gốc (Admin)</option>
                    {COMPANY_DEMO_ACCOUNTS.map((acc) => (
                      <option key={acc.roleId} value={acc.roleId}>
                        {acc.employeeCode} — {acc.titleVi} ({acc.departmentName})
                      </option>
                    ))}
                  </select>
                  {effectiveRbac.isDemoImpersonating && (
                    <button
                      type="button"
                      onClick={() => setActiveDemoRoleId(null)}
                      className="h-7 rounded bg-indigo-600 px-2.5 text-[11px] font-semibold text-white hover:bg-indigo-700 cursor-pointer whitespace-nowrap"
                    >
                      Thoát Demo
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {linkPermissionNotice && (
            <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950 dark:border-amber-800/80 dark:bg-amber-950/60 dark:text-amber-100">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="font-medium">{linkPermissionNotice}</span>
              </div>
              <button
                type="button"
                onClick={() => setLinkPermissionNotice(null)}
                className="shrink-0 rounded p-1 text-amber-700 hover:bg-amber-100 dark:text-amber-300 dark:hover:bg-amber-900/50 cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {roleHomeOpen ? (
            homeViewMode === 'overview' ? (
              <Suspense
                fallback={
                  <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                    Đang tải Trung tâm Báo cáo Tổng hợp 360°...
                  </div>
                }
              >
                <ErpReport360HubPanel
                  state={state}
                  rbac={effectiveRbac}
                  onNavigateModule={handleOpenErpModule}
                />
              </Suspense>
            ) : (
              <ErpRoleHomeDashboard
                rbac={effectiveRbac}
                state={state}
                allModuleIds={allEnabledModuleIds}
                canSwitchRole={isManager}
                onOpenModule={handleOpenErpModule}
                viewMode={homeViewMode}
                searchQuery={homeSearch}
                pinnedModules={pinnedModules}
                recentModules={recentModules}
                onTogglePin={handleTogglePinModule}
                onQuickCreateForModule={(modId) => {
                  if (handleOpenErpModule(modId)) {
                    setQuickCreateOpen(true);
                  }
                }}
                onOpenUniversalLookup={() => {
                  setLookupInitialQuery(homeSearch);
                  setLookupOpen(true);
                }}
                onOpenAppStore={onOpenAppStore || onOpenAppLauncher}
                onOpenSettings={onOpenSettings || (() => handleOpenErpModule('enterprise_suite'))}
              />
            )
          ) : (
            <div className="flex items-start gap-4">
              {quickSidebarOpen && (
                <ErpQuickNavSidebar
                  activeModuleId={effectiveActive}
                  groups={ERP_GROUPS}
                  visibleModules={visibleModules}
                  pinnedModules={pinnedModules}
                  recentModules={recentModules}
                  pendingCounts={pendingCounts}
                  onSelectModule={handleOpenErpModule}
                  onTogglePin={handleTogglePinModule}
                  onOpenLookup={() => {
                    setLookupInitialQuery('');
                    setLookupOpen(true);
                  }}
                  onOpenQuickCreate={() => setQuickCreateOpen(true)}
                />
              )}
              <div className="min-w-0 flex-1 space-y-3 sm:space-y-4">
          {effectiveActive !== 'reports_360' && (
            <ErpModuleDashboard
              activeSubModule={effectiveActive}
              moduleTitle={activeDef.label}
              state={state}
              onNavigateModule={handleOpenErpModule}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          <Suspense
            fallback={
              <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
                Đang tải phân hệ {activeDef.label}...
              </div>
            }
          >
          {effectiveActive === 'reports_360' && (
            <ErpReport360HubPanel
              state={state}
              rbac={effectiveRbac}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'sales_fmcg' && (
            <ErpSalesFmcgPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'warehouse_wms' && (
            <ErpWarehouseWmsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'cash_treasury' && (
            <ErpCashTreasuryPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              currentUserName={currentUserName}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'chain_ops' && (
            <ErpChainOpsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'retail_loyalty' && (
            <ErpRetailLoyaltyPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'chain_finance' && (
            <ErpChainFinancePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={isManager}
              currentUserName={currentUserName}
            />
          )}

          {effectiveActive === 'store_ops' && (
            <ErpStoreOpsPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'omnichannel_tax' && (
            <ErpOmnichannelTaxPanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'dms_franchise' && (
            <ErpDmsFranchisePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'power_governance' && (
            <ErpPowerGovernancePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
            />
          )}

          {effectiveActive === 'enterprise_suite' && (
            <ErpEnterpriseSuitePanel
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'nexo_tier1_suite' && <ErpNexoTier1SuitePanel />}

          {effectiveActive === 'nexo_frontier_suite' && <ErpNexoFrontierSuitePanel />}

          {effectiveActive === 'nexo_apex_suite' && <ErpNexoApexSuitePanel />}

          {effectiveActive === 'nexo_horizon_suite' && (
            <ErpNexoHorizonSuitePanel onPreviewInvestorRoom={onOpenInvestorRoomPreview} />
          )}

          {(effectiveActive === 'marketing_campaigns' ||
            effectiveActive === 'marketing_trade_promo' ||
            effectiveActive === 'marketing_content_social' ||
            effectiveActive === 'marketing_crm_leads') && (
            <ErpMarketingSuitePanel
              mode={effectiveActive}
              state={state}
              currentUserName={currentUserName}
              onStateUpdated={mergeErpState}
            />
          )}

          {(effectiveActive === 'mrp_qc' ||
            effectiveActive === 'accounting_gl' ||
            effectiveActive === 'procurement_rfq' ||
            effectiveActive === 'hrm_suite') && (
            <ErpCoreModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              onNavigateModule={handleOpenErpModule}
              isManager={effectiveIsManager}
              currentUserName={currentUserName}
              canEditConfig={effectiveRbac.canEditSystemConfig}
              canDeleteConfig={effectiveRbac.canDeleteSystemConfig}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {effectiveActive === 'timesheet_budget' && (
            <div className="mb-5">
              <ErpQrGpsAttendancePanel
                state={state}
                isManager={effectiveIsManager}
                canEditConfig={effectiveRbac.canEditSystemConfig}
                canDeleteConfig={effectiveRbac.canDeleteSystemConfig}
                currentUserName={currentUserName}
                onStateUpdated={mergeErpState}
              />
            </div>
          )}

          {(effectiveActive === 'pos_restaurant' ||
            effectiveActive === 'rental' ||
            effectiveActive === 'fleet' ||
            effectiveActive === 'timesheet_budget') && (
            <ErpIndustryModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
            />
          )}

          {(effectiveActive === 'discuss' ||
            effectiveActive === 'knowledge_lms' ||
            effectiveActive === 'events_surveys') && (
            <ErpCollabModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              onRefreshState={() => loadState(true)}
              isManager={isManager}
              currentUserName={currentUserName}
              autoJoinMeetRoomId={autoJoinMeetRoomId}
              onClearAutoJoinMeet={onClearAutoJoinMeet}
            />
          )}

          {(effectiveActive === 'approvals' || effectiveActive === 'esign') && (
            <ErpGovernanceModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
              currentUserName={currentUserName}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {(effectiveActive === 'maintenance' || effectiveActive === 'planning_referrals') && (
            <ErpOpsExtendedPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={isManager}
              onOpenDetail={handleOpenDetailGuarded}
            />
          )}

          {(effectiveActive === 'docs_sheets_esg' || effectiveActive === 'studio') && (
            <ErpDigitalModulesPanel
              activeSubModule={effectiveActive}
              state={state}
              onStateChange={mergeErpState}
              isManager={effectiveIsManager}
            />
          )}
          </Suspense>

          {/* Contextual Cross-Module ERP & Workspace Interlink Footer */}
          <ErpInterlinkFooterPanel
            activeModule={activeDef}
            visibleModules={visibleModules}
            pendingCounts={pendingCounts}
            onSelectModule={handleOpenErpModule}
            onNavigateWorkspace={onNavigateWorkspaceTab}
          />
              </div>
            </div>
          )}

          <Suspense fallback={null}>
            {quickCreateOpen && (
              <ErpQuickCreateModal
                open={quickCreateOpen}
                onClose={() => setQuickCreateOpen(false)}
                activeSubModule={effectiveActive}
                state={state}
                onStateChange={mergeErpState}
                isManager={isManager}
                currentUserName={currentUserName}
              />
            )}

            {detailTarget && (
              <ErpRecordDetailDrawer
                target={detailTarget}
                onClose={() => setDetailTarget(null)}
                onSelectTarget={handleOpenDetailGuarded}
                state={state}
                onStateChange={mergeErpState}
                onNavigateModule={(sub) => {
                  if (handleOpenErpModule(sub)) {
                    setDetailTarget(null);
                  }
                }}
                isManager={isManager}
                currentUserName={currentUserName}
              />
            )}

            {lookupOpen && (
              <ErpUniversalLookupDrawer
                open={lookupOpen}
                onClose={() => setLookupOpen(false)}
                initialQuery={lookupInitialQuery}
                state={state}
                onOpenDetail={handleOpenDetailGuarded}
                onNavigateModule={handleOpenErpModule}
              />
            )}

            {actionCenterOpen && (
              <ErpExecutiveActionCenterDrawer
                open={actionCenterOpen}
                onClose={() => setActionCenterOpen(false)}
                state={state}
                onStateChange={mergeErpState}
                onOpenDetail={handleOpenDetailGuarded}
                onNavigateModule={handleOpenErpModule}
                isManager={effectiveIsManager}
              />
            )}

            {driveBackupOpen && (
              <ErpDriveBackupModal
                open={driveBackupOpen}
                onClose={() => setDriveBackupOpen(false)}
                state={state}
                actorName={currentUserName}
              />
            )}

            {bulkImportOpen && (
              <ErpBulkImportModal
                open={bulkImportOpen}
                onClose={() => setBulkImportOpen(false)}
                onStateChange={mergeErpState}
                isManager={effectiveIsManager}
              />
            )}

            {setupWizardOpen && (
              <ErpSetupWizardModal
                open={setupWizardOpen}
                onClose={() => setSetupWizardOpen(false)}
                state={state}
                onStateChange={mergeErpState}
                isManager={effectiveIsManager}
              />
            )}

            {automationHubOpen && (
              <ErpAutomationHubModal
                open={automationHubOpen}
                onClose={() => setAutomationHubOpen(false)}
                state={state}
                onStateChange={mergeErpState}
                onNavigateModule={handleOpenErpModule}
                isManager={effectiveIsManager}
                initialTab={automationHubTab}
              />
            )}
          </Suspense>

          <Suspense fallback={null}>
            <ErpEmployeeProfileModal
              profiles={state.employeeProfiles || []}
              state={state}
              onNavigateModule={handleOpenErpModule}
            />
          </Suspense>
        </>
      ) : null}

      <Suspense fallback={null}>
        {commandOpen && (
          <ErpCommandPalette
            open={commandOpen}
            onClose={() => setCommandOpen(false)}
            modules={commandModules}
            pinnedModules={pinnedModules}
            state={state}
            onSelectModule={handleOpenErpModule}
            onOpenQuickCreate={(sub) => {
              if (handleOpenErpModule(sub)) {
                setQuickCreateOpen(true);
              }
            }}
            onOpenRecordDetail={(_sub, target) => {
              handleOpenDetailGuarded(target);
            }}
            onOpenUniversalLookup={(q) => {
              setLookupInitialQuery(q);
              setLookupOpen(true);
            }}
          />
        )}

        {versionCenterOpen && (
          <ErpVersionCenterModal
            open={versionCenterOpen}
            onClose={() => setVersionCenterOpen(false)}
            initialCheckResult={remoteVersionCheck}
            onUpdateCheckResult={setRemoteVersionCheck}
          />
        )}
      </Suspense>

      <ErpMobileInterlinkSheet
        open={isInterlinkSheetOpen}
        onClose={() => setInterlinkSheetOpen(false)}
        activeModule={activeDef}
        groups={ERP_GROUPS}
        visibleModules={visibleModules}
        pendingCounts={pendingCounts}
        recentModules={recentModules}
        onSelectModule={handleOpenErpModule}
        onNavigateWorkspace={onNavigateWorkspaceTab}
      />
    </div>
  );
};

export default ErpSuiteWorkspaceView;
