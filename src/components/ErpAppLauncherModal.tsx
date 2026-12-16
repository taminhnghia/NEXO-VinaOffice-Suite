import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Banknote,
  BarChart3,
  Blocks,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  Car,
  Check,
  ChefHat,
  ClipboardList,
  Clock,
  Crown,
  Factory,
  FileSignature,
  FileSpreadsheet,
  Film,
  Gamepad2,
  Gift,
  Grid2x2,
  Inbox,
  Mail,
  Megaphone,
  Package,
  QrCode,
  Receipt,
  RotateCcw,
  Scale,
  Search,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Stamp,
  Store,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  UtensilsCrossed,
  Video,
  Volume2,
  Warehouse,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ErpIndustryPreset,
  ErpModulesConfig,
  ErpSubModuleId,
} from '../types/erpTypes';
import { memberAuthFetch } from '../utils/memberAuth';

export interface ErpLauncherTarget {
  tab:
    | 'dashboard'
    | 'leads'
    | 'inbox'
    | 'pos'
    | 'orders'
    | 'inventory'
    | 'tasks'
    | 'operations'
    | 'automation'
    | 'reports'
    | 'games'
    | 'settings'
    | 'erp'
    | 'vinaoffice';
  erpSubModule?: ErpSubModuleId;
  subTab?: string;
}

interface LauncherAppItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColorClass: string;
  target: ErpLauncherTarget;
  toggleKey?: ErpSubModuleId;
}

interface LauncherCategory {
  id: string;
  title: string;
  shortTitle: string;
  accentClass: string;
  apps: LauncherAppItem[];
}

const LAUNCHER_CATEGORIES: LauncherCategory[] = [
  {
    id: 'executive',
    title: 'Điều hành & AI',
    shortTitle: 'Điều hành',
    accentClass: 'text-indigo-700 dark:text-indigo-400',
    apps: [
      {
        id: 'reports_360',
        label: 'Báo cáo 360°',
        hint: '9 trụ cột BI, Excel 10 sheet, PDF A4',
        icon: BarChart3,
        iconColorClass: 'text-teal-700 dark:text-teal-400',
        target: { tab: 'erp', erpSubModule: 'reports_360' },
        toggleKey: 'reports_360',
      },
      {
        id: 'enterprise_suite',
        label: 'Kiểm soát 360°',
        hint: 'Dự báo 90 ngày, hợp nhất P&L',
        icon: Crown,
        iconColorClass: 'text-indigo-600 dark:text-indigo-400',
        target: { tab: 'erp', erpSubModule: 'enterprise_suite' },
        toggleKey: 'enterprise_suite',
      },
      {
        id: 'nexo_tier1_suite',
        label: 'Tier-1 ERP Pro',
        hint: '3-Way, Ngân sách, OEE, API',
        icon: ShieldCheck,
        iconColorClass: 'text-violet-600 dark:text-violet-400',
        target: { tab: 'erp', erpSubModule: 'nexo_tier1_suite' },
        toggleKey: 'nexo_tier1_suite',
      },
      {
        id: 'nexo_frontier_suite',
        label: 'Frontier AI 2026+',
        hint: 'AI Copilot, Mining, Fraud Shield',
        icon: Sparkles,
        iconColorClass: 'text-emerald-600 dark:text-emerald-400',
        target: { tab: 'erp', erpSubModule: 'nexo_frontier_suite' },
        toggleKey: 'nexo_frontier_suite',
      },
      {
        id: 'nexo_apex_suite',
        label: 'Apex AI 2027+',
        hint: 'Voice Agent, AI Pricing, IoT',
        icon: Sparkles,
        iconColorClass: 'text-sky-600 dark:text-sky-400',
        target: { tab: 'erp', erpSubModule: 'nexo_apex_suite' },
        toggleKey: 'nexo_apex_suite',
      },
      {
        id: 'nexo_horizon_suite',
        label: 'Horizon 2028+',
        hint: 'Nhượng quyền, VRP, Cổ đông',
        icon: Award,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'nexo_horizon_suite' },
        toggleKey: 'nexo_horizon_suite',
      },
      {
        id: 'approvals',
        label: 'Phê duyệt Đa cấp',
        hint: 'Luồng duyệt 1–3 cấp & điều chỉnh',
        icon: Stamp,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'approvals' },
        toggleKey: 'approvals',
      },
      {
        id: 'esign',
        label: 'Ký tên điện tử',
        hint: 'Ký cảm ứng & xác thực SHA-256',
        icon: FileSignature,
        iconColorClass: 'text-sky-600 dark:text-sky-400',
        target: { tab: 'erp', erpSubModule: 'esign' },
        toggleKey: 'esign',
      },
      {
        id: 'power_governance',
        label: 'Excel & Khóa sổ',
        hint: 'Import Excel, POS Offline, khóa kỳ',
        icon: ShieldCheck,
        iconColorClass: 'text-slate-700 dark:text-slate-300',
        target: { tab: 'erp', erpSubModule: 'power_governance' },
        toggleKey: 'power_governance',
      },
    ],
  },
  {
    id: 'sales',
    title: 'Bán hàng, POS & Đa kênh',
    shortTitle: 'Bán & POS',
    accentClass: 'text-blue-700 dark:text-blue-400',
    apps: [
      {
        id: 'sales_fmcg_so',
        label: 'Bán hàng SO',
        hint: 'Đơn sỉ FMCG, công nợ 131',
        icon: ShoppingCart,
        iconColorClass: 'text-blue-600 dark:text-blue-400',
        target: { tab: 'erp', erpSubModule: 'sales_fmcg' },
        toggleKey: 'sales_fmcg',
      },
      {
        id: 'pos_retail',
        label: 'POS Cửa hàng',
        hint: 'Thu ngân, in bill & VietQR',
        icon: Store,
        iconColorClass: 'text-pink-600 dark:text-pink-400',
        target: { tab: 'pos' },
      },
      {
        id: 'retail_loyalty',
        label: 'Loyalty & KM',
        hint: 'Tích điểm, voucher, đổi trả',
        icon: Award,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'erp', erpSubModule: 'retail_loyalty' },
        toggleKey: 'retail_loyalty',
      },
      {
        id: 'dms_franchise',
        label: 'DMS & Đại lý',
        hint: 'Tuyến Sales T2–T7 & Royalty',
        icon: Building2,
        iconColorClass: 'text-sky-600 dark:text-sky-400',
        target: { tab: 'erp', erpSubModule: 'dms_franchise' },
        toggleKey: 'dms_franchise',
      },
      {
        id: 'omnichannel_tax',
        label: 'Đa kênh & VAT',
        hint: 'QR bàn, Grab/Shopee & HĐĐT',
        icon: QrCode,
        iconColorClass: 'text-emerald-600 dark:text-emerald-400',
        target: { tab: 'erp', erpSubModule: 'omnichannel_tax' },
        toggleKey: 'omnichannel_tax',
      },
      {
        id: 'chain_ops',
        label: 'Bếp KDS & BoM',
        hint: 'Food Cost %, điều chuyển kho',
        icon: ChefHat,
        iconColorClass: 'text-orange-600 dark:text-orange-400',
        target: { tab: 'erp', erpSubModule: 'chain_ops' },
        toggleKey: 'chain_ops',
      },
      {
        id: 'pos_restaurant',
        label: 'POS F&B',
        hint: 'Sơ đồ bàn, tách/gộp bill',
        icon: UtensilsCrossed,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'pos_restaurant' },
        toggleKey: 'pos_restaurant',
      },
      {
        id: 'crm_leads',
        label: 'Khách hàng CRM',
        hint: 'Quét SĐT & chăm sóc khách',
        icon: TrendingUp,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'leads' },
      },
      {
        id: 'sales_orders',
        label: 'Đơn hàng & COD',
        hint: 'Giao thu & đối soát vận đơn',
        icon: Receipt,
        iconColorClass: 'text-blue-600 dark:text-blue-400',
        target: { tab: 'orders' },
      },
      {
        id: 'omnichannel',
        label: 'Hộp thư Đa kênh',
        hint: 'Zalo, Facebook & tin nhắn',
        icon: Inbox,
        iconColorClass: 'text-sky-600 dark:text-sky-400',
        target: { tab: 'inbox' },
      },
      {
        id: 'mkt_auto',
        label: 'Tự động hóa',
        hint: 'Chiến dịch & chăm sóc tự động',
        icon: Mail,
        iconColorClass: 'text-orange-600 dark:text-orange-400',
        target: { tab: 'automation' },
      },
      {
        id: 'rental',
        label: 'Cho thuê tài sản',
        hint: 'Lịch thuê & quản lý cọc',
        icon: CalendarClock,
        iconColorClass: 'text-teal-600 dark:text-teal-400',
        target: { tab: 'erp', erpSubModule: 'rental' },
        toggleKey: 'rental',
      },
    ],
  },
  {
    id: 'marketing_growth',
    title: 'Marketing, Thương hiệu & Tăng trưởng',
    shortTitle: 'Marketing',
    accentClass: 'text-fuchsia-700 dark:text-fuchsia-400',
    apps: [
      {
        id: 'marketing_campaigns',
        label: 'Chiến dịch MKT',
        hint: 'Ngân sách Ads, Lead & ROAS đa kênh',
        icon: Megaphone,
        iconColorClass: 'text-fuchsia-600 dark:text-fuchsia-400',
        target: { tab: 'erp', erpSubModule: 'marketing_campaigns' },
        toggleKey: 'marketing_campaigns',
      },
      {
        id: 'marketing_trade_promo',
        label: 'Trade & POSM',
        hint: 'Voucher, Rebate NPP & trưng bày',
        icon: Gift,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'marketing_trade_promo' },
        toggleKey: 'marketing_trade_promo',
      },
      {
        id: 'marketing_content_social',
        label: 'Content & Social',
        hint: 'Lịch đăng bài, TikTok & Livestream',
        icon: Film,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'erp', erpSubModule: 'marketing_content_social' },
        toggleKey: 'marketing_content_social',
      },
      {
        id: 'marketing_crm_leads',
        label: 'Lead & Phễu MKT',
        hint: 'Phễu NPP, HORECA, Affiliate & CTV',
        icon: UserPlus,
        iconColorClass: 'text-indigo-600 dark:text-indigo-400',
        target: { tab: 'erp', erpSubModule: 'marketing_crm_leads' },
        toggleKey: 'marketing_crm_leads',
      },
    ],
  },
  {
    id: 'supply_chain',
    title: 'Kho vận, Mua hàng & Sản xuất',
    shortTitle: 'Kho & SX',
    accentClass: 'text-amber-700 dark:text-amber-400',
    apps: [
      {
        id: 'warehouse_wms',
        label: 'Kho vận WMS',
        hint: 'Lô/HSD FEFO, kệ Bin & XNT',
        icon: Warehouse,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'warehouse_wms' },
        toggleKey: 'warehouse_wms',
      },
      {
        id: 'store_ops',
        label: 'Kiểm kê & SOP',
        hint: 'Cycle Count, in tem & ATTP',
        icon: ClipboardList,
        iconColorClass: 'text-teal-600 dark:text-teal-400',
        target: { tab: 'erp', erpSubModule: 'store_ops' },
        toggleKey: 'store_ops',
      },
      {
        id: 'procurement',
        label: 'Mua hàng & PO',
        hint: 'PR, báo giá RFQ & 3-Way Match',
        icon: ShoppingBag,
        iconColorClass: 'text-violet-600 dark:text-violet-400',
        target: { tab: 'erp', erpSubModule: 'procurement_rfq' },
        toggleKey: 'procurement_rfq',
      },
      {
        id: 'mrp',
        label: 'Sản xuất & QC',
        hint: 'Định mức BoM, lệnh SX & QC',
        icon: Factory,
        iconColorClass: 'text-orange-600 dark:text-orange-400',
        target: { tab: 'erp', erpSubModule: 'mrp_qc' },
        toggleKey: 'mrp_qc',
      },
      {
        id: 'maintenance',
        label: 'Bảo dưỡng máy',
        hint: 'Thiết bị & bảo trì định kỳ',
        icon: Wrench,
        iconColorClass: 'text-amber-600 dark:text-amber-400',
        target: { tab: 'erp', erpSubModule: 'maintenance' },
        toggleKey: 'maintenance',
      },
      {
        id: 'fleet',
        label: 'Đội xe giao vận',
        hint: 'Đăng kiểm, bảo hiểm & xăng dầu',
        icon: Car,
        iconColorClass: 'text-sky-600 dark:text-sky-400',
        target: { tab: 'erp', erpSubModule: 'fleet' },
        toggleKey: 'fleet',
      },
      {
        id: 'inventory',
        label: 'Danh mục SKU',
        hint: 'Sản phẩm, giá & mã vạch',
        icon: Package,
        iconColorClass: 'text-slate-600 dark:text-slate-400',
        target: { tab: 'inventory' },
      },
    ],
  },
  {
    id: 'finance',
    title: 'Tài chính, Kế toán & Quỹ',
    shortTitle: 'Tài chính',
    accentClass: 'text-emerald-700 dark:text-emerald-400',
    apps: [
      {
        id: 'accounting_gl',
        label: 'Kế toán 131/331',
        hint: 'Sổ cái TT200, công nợ & 911',
        icon: Scale,
        iconColorClass: 'text-emerald-600 dark:text-emerald-400',
        target: { tab: 'erp', erpSubModule: 'accounting_gl' },
        toggleKey: 'accounting_gl',
      },
      {
        id: 'cash_treasury',
        label: 'Két tiền & Quỹ',
        hint: 'Thu chi, chốt ca & nộp tiền',
        icon: Banknote,
        iconColorClass: 'text-teal-600 dark:text-teal-400',
        target: { tab: 'erp', erpSubModule: 'cash_treasury' },
        toggleKey: 'cash_treasury',
      },
      {
        id: 'chain_finance',
        label: 'P&L Chuỗi',
        hint: 'Lãi lỗ chi nhánh, TSCĐ & Min/Max',
        icon: BarChart3,
        iconColorClass: 'text-indigo-600 dark:text-indigo-400',
        target: { tab: 'erp', erpSubModule: 'chain_finance' },
        toggleKey: 'chain_finance',
      },
      {
        id: 'timesheet_budget',
        label: 'Ngân sách dự án',
        hint: 'Timesheet & hạn mức phòng ban',
        icon: Clock,
        iconColorClass: 'text-cyan-600 dark:text-cyan-400',
        target: { tab: 'erp', erpSubModule: 'timesheet_budget' },
        toggleKey: 'timesheet_budget',
      },
      {
        id: 'reports',
        label: 'Báo cáo & Xuất',
        hint: 'Tổng hợp tài chính, Excel/PDF',
        icon: BarChart3,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'reports' },
      },
    ],
  },
  {
    id: 'people_collab',
    title: 'Nhân sự, Cộng tác & Studio',
    shortTitle: 'Nhân sự',
    accentClass: 'text-violet-700 dark:text-violet-400',
    apps: [
      {
        id: 'hrm_suite',
        label: 'Nhân sự HRM',
        hint: 'Hồ sơ, hợp đồng & đánh giá',
        icon: Users,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'erp', erpSubModule: 'hrm_suite' },
        toggleKey: 'hrm_suite',
      },
      {
        id: 'planning_referrals',
        label: 'Xếp ca & Tuyển',
        hint: 'Lịch ca làm & giới thiệu ứng viên',
        icon: UserCheck,
        iconColorClass: 'text-teal-600 dark:text-teal-400',
        target: { tab: 'erp', erpSubModule: 'planning_referrals' },
        toggleKey: 'planning_referrals',
      },
      {
        id: 'discuss',
        label: 'Thảo luận & Họp',
        hint: 'Chat nội bộ & họp Video nhóm',
        icon: Video,
        iconColorClass: 'text-emerald-600 dark:text-emerald-400',
        target: { tab: 'erp', erpSubModule: 'discuss' },
        toggleKey: 'discuss',
      },
      {
        id: 'docs_sheets_esg',
        label: 'Tài liệu & ESG',
        hint: 'Thư mục số, bảng tính & ESG',
        icon: FileSpreadsheet,
        iconColorClass: 'text-blue-600 dark:text-blue-400',
        target: { tab: 'erp', erpSubModule: 'docs_sheets_esg' },
        toggleKey: 'docs_sheets_esg',
      },
      {
        id: 'vinaoffice_suite',
        label: 'VinaOffice Suite',
        hint: 'Word, Excel, Slide, PDF & đồng bộ ERP',
        icon: FileSpreadsheet,
        iconColorClass: 'text-emerald-600 dark:text-emerald-400',
        target: { tab: 'vinaoffice' },
      },
      {
        id: 'knowledge_lms',
        label: 'Wiki & Đào tạo',
        hint: 'SOP nội bộ & khóa học LMS',
        icon: BookOpen,
        iconColorClass: 'text-violet-600 dark:text-violet-400',
        target: { tab: 'erp', erpSubModule: 'knowledge_lms' },
        toggleKey: 'knowledge_lms',
      },
      {
        id: 'events_surveys',
        label: 'Sự kiện & Khảo sát',
        hint: 'Check-in QR & lấy ý kiến khách',
        icon: CalendarDays,
        iconColorClass: 'text-rose-600 dark:text-rose-400',
        target: { tab: 'erp', erpSubModule: 'events_surveys' },
        toggleKey: 'events_surveys',
      },
      {
        id: 'studio',
        label: 'NEXO Studio',
        hint: 'Tự tạo biểu mẫu không cần code',
        icon: Blocks,
        iconColorClass: 'text-purple-600 dark:text-purple-400',
        target: { tab: 'erp', erpSubModule: 'studio' },
        toggleKey: 'studio',
      },
      {
        id: 'operations',
        label: 'Đội ngũ & OKR',
        hint: 'Lương, hoa hồng & KPI nhóm',
        icon: Briefcase,
        iconColorClass: 'text-indigo-600 dark:text-indigo-400',
        target: { tab: 'operations' },
      },
      {
        id: 'projects',
        label: 'Công việc & Lịch',
        hint: 'Đầu việc & nhắc lịch hàng ngày',
        icon: ClipboardList,
        iconColorClass: 'text-slate-600 dark:text-slate-400',
        target: { tab: 'tasks' },
      },
    ],
  },
  {
    id: 'system',
    title: 'Hệ thống & Tiện ích',
    shortTitle: 'Hệ thống',
    accentClass: 'text-slate-700 dark:text-slate-300',
    apps: [
      {
        id: 'admin_center',
        label: 'Cài đặt & Sao lưu',
        hint: 'Phân quyền, 2FA & Google Drive',
        icon: ShieldCheck,
        iconColorClass: 'text-slate-700 dark:text-slate-300',
        target: { tab: 'settings', subTab: 'members' },
      },
      {
        id: 'studio_voice_settings',
        label: 'Giọng đọc AI',
        hint: '6 giọng tiếng Việt chuẩn Studio',
        icon: Volume2,
        iconColorClass: 'text-indigo-600 dark:text-indigo-400',
        target: { tab: 'settings', subTab: 'experience' },
      },
      {
        id: 'arcade_games',
        label: 'Góc Giải Trí',
        hint: '5 mini-games thư giãn đội ngũ',
        icon: Gamepad2,
        iconColorClass: 'text-pink-600 dark:text-pink-400',
        target: { tab: 'games' },
      },
    ],
  },
];

const PRESET_DEFINITIONS: Array<{
  id: ErpIndustryPreset;
  label: string;
  desc: string;
  disabledModules: ErpSubModuleId[];
}> = [
  {
    id: 'all',
    label: 'Toàn diện (32 phân hệ)',
    desc: 'Bật toàn bộ ERP FMCG, 360°, Chuỗi F&B, Loyalty & Studio.',
    disabledModules: [],
  },
  {
    id: 'retail_pos',
    label: 'Bán lẻ & FMCG',
    desc: 'Tập trung Bán SO, POS, WMS, Két tiền, P&L & Kế toán.',
    disabledModules: ['mrp_qc', 'pos_restaurant', 'rental', 'timesheet_budget', 'maintenance'],
  },
  {
    id: 'manufacturing',
    label: 'Sản xuất & Phân phối',
    desc: 'Ưu tiên MRP/QC, Kho FEFO, SO, PO, Kế toán & Đội xe.',
    disabledModules: ['pos_restaurant', 'rental'],
  },
  {
    id: 'fnb_restaurant',
    label: 'Chuỗi F&B / Café',
    desc: 'Tối ưu KDS, POS F&B, Loyalty, Điều chuyển, Két & P&L.',
    disabledModules: ['rental', 'fleet', 'timesheet_budget'],
  },
  {
    id: 'service_agency',
    label: 'Dịch vụ & Dự án',
    desc: 'Tập trung Timesheet, Phê duyệt, Ký số, Studio & Họp.',
    disabledModules: ['mrp_qc', 'pos_restaurant', 'maintenance', 'warehouse_wms', 'chain_ops'],
  },
];

const ERP_MODULE_LABELS: Record<ErpSubModuleId, string> = {
  reports_360: 'Trung tâm Báo cáo Tổng hợp 360°',
  enterprise_suite: 'Kiểm soát 360° & Dự báo',
  nexo_tier1_suite: 'NEXO Tier-1 ERP Pro',
  nexo_frontier_suite: 'NEXO Frontier AI 2026+',
  nexo_apex_suite: 'NEXO Apex AI 2027+',
  nexo_horizon_suite: 'NEXO Horizon 2028+',
  approvals: 'Phê duyệt đa cấp',
  esign: 'Ký tên điện tử SHA-256',
  power_governance: 'Nhập Excel, POS Offline & Khóa sổ',
  sales_fmcg: 'Bán hàng FMCG & Đơn SO',
  warehouse_wms: 'Kho vận WMS & Lô FEFO',
  accounting_gl: 'Kế toán kép & Công nợ 131/331',
  cash_treasury: 'Két tiền mặt & Thu chi',
  chain_ops: 'Bếp KDS, Food Cost & Điều chuyển',
  retail_loyalty: 'POS Mã vạch, Loyalty & KM',
  chain_finance: 'P&L Chuỗi, TSCĐ & Min/Max',
  store_ops: 'Kiểm kê Kho, Tem & SOP',
  omnichannel_tax: 'QR Đặt món, Sàn & HĐĐT VAT',
  dms_franchise: 'Tuyến Sales DMS & Nhượng quyền',
  procurement_rfq: 'Mua hàng RFQ & PO',
  mrp_qc: 'Sản xuất (MRP) & QC',
  hrm_suite: 'Nhân sự Toàn diện (HRM)',
  maintenance: 'Bảo dưỡng Thiết bị',
  planning_referrals: 'Xếp ca & Giới thiệu Tuyển dụng',
  docs_sheets_esg: 'Tài liệu, Bảng tính & ESG',
  studio: 'NEXO Studio (No-Code)',
  pos_restaurant: 'POS Nhà hàng / F&B',
  rental: 'Quản lý Cho thuê',
  fleet: 'Quản lý Đội xe',
  timesheet_budget: 'Timesheet & Ngân sách',
  discuss: 'Thảo luận & Họp Video',
  knowledge_lms: 'Kho Kiến thức & Đào tạo LMS',
  events_surveys: 'Sự kiện QR & Khảo sát',
  marketing_campaigns: 'Chiến dịch Marketing & ROAS',
  marketing_trade_promo: 'Trade Marketing, POSM & KM',
  marketing_content_social: 'Nội dung, Social & Livestream',
  marketing_crm_leads: 'Phễu Lead Marketing & CRM',
};

interface ErpAppLauncherModalProps {
  open: boolean;
  onClose: () => void;
  onSelectTarget: (target: ErpLauncherTarget) => void;
  config: ErpModulesConfig;
  onConfigUpdated: (next: ErpModulesConfig) => void;
  canConfigure: boolean;
  initialManageMode?: boolean;
}

export const ErpAppLauncherModal: React.FC<ErpAppLauncherModalProps> = ({
  open,
  onClose,
  onSelectTarget,
  config,
  onConfigUpdated,
  canConfigure,
  initialManageMode = false,
}) => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const [manageMode, setManageMode] = useState(initialManageMode && canConfigure);
  const [draftPreset, setDraftPreset] = useState<ErpIndustryPreset>(config.preset);
  const [draftDisabled, setDraftDisabled] = useState<string[]>(config.disabledModules);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setSearch('');
      setManageMode(false);
      setFeedback(null);
      return;
    }
    setDraftPreset(config.preset);
    setDraftDisabled([...config.disabledModules]);
    setManageMode(Boolean(initialManageMode && canConfigure));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose, initialManageMode, canConfigure, config.preset, config.disabledModules]);

  const disabledSet = useMemo(
    () => new Set(manageMode ? draftDisabled : config.disabledModules),
    [manageMode, draftDisabled, config.disabledModules]
  );

  const totalEnabledApps = useMemo(
    () =>
      LAUNCHER_CATEGORIES.reduce(
        (sum, cat) =>
          sum +
          cat.apps.filter((app) => !(app.toggleKey && disabledSet.has(app.toggleKey))).length,
        0
      ),
    [disabledSet]
  );

  if (!open) return null;

  const q = search.trim().toLowerCase();

  const handleToggleModule = (modId: string) => {
    setDraftDisabled((prev) =>
      prev.includes(modId) ? prev.filter((x) => x !== modId) : [...prev, modId]
    );
  };

  const handleApplyPreset = (presetId: ErpIndustryPreset) => {
    const def = PRESET_DEFINITIONS.find((p) => p.id === presetId);
    setDraftPreset(presetId);
    setDraftDisabled(def ? [...def.disabledModules] : []);
  };

  const handleSaveConfig = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/erp/modules-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          preset: draftPreset,
          disabledModules: draftDisabled,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(data.error || 'Không thể lưu cấu hình phân hệ.');
        return;
      }
      onConfigUpdated(data.config);
      setManageMode(false);
      setFeedback('Đã lưu cấu hình gói phân hệ ERP.');
    } catch {
      setFeedback('Lỗi kết nối khi lưu cấu hình phân hệ.');
    } finally {
      setSaving(false);
    }
  };

  const openManageMode = () => {
    setDraftPreset(config.preset);
    setDraftDisabled([...config.disabledModules]);
    setFeedback(null);
    setManageMode(true);
  };

  const visibleCategories = LAUNCHER_CATEGORIES.filter(
    (cat) => Boolean(q) || activeCategory === 'all' || cat.id === activeCategory
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-xs p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Kho Ứng dụng NEXO ERP"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86dvh] sm:max-h-[80vh] w-full max-w-4xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl border-t sm:border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950 pb-safe sm:pb-0"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden pt-2 pb-0.5 flex justify-center shrink-0">
          <div className="h-1 w-9 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>

        {/* Compact Top Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 px-3.5 sm:px-4 py-2.5 dark:border-slate-800 shrink-0">
          <div className="flex items-center justify-between gap-2 min-w-0">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white dark:bg-indigo-500">
                <Grid2x2 className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate leading-tight">
                  Kho Ứng dụng NEXO ERP
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono-num tabular-nums">
                  {totalEnabledApps} ứng dụng đang bật · {LAUNCHER_CATEGORIES.length} nhóm
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="sm:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng kho ứng dụng"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={manageMode ? 'Tìm phân hệ để cài / tắt...' : 'Tìm nhanh ứng dụng...'}
                className="h-9 sm:h-8 w-full sm:w-52 rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-7 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Xóa tìm kiếm"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {canConfigure && (
              <button
                type="button"
                onClick={() => (manageMode ? setManageMode(false) : openManageMode())}
                className={`inline-flex h-9 sm:h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  manageMode
                    ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                <Settings2 className="h-3.5 w-3.5" />
                <span>{manageMode ? 'Danh mục mở nhanh' : 'Cài đặt ứng dụng'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="hidden sm:inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label="Đóng kho ứng dụng"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Slim Category Filter Strip (instant 1-click narrowing) */}
        {!manageMode && !q && (
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-100 bg-slate-50/70 px-3.5 sm:px-4 py-1.5 dark:border-slate-800 dark:bg-slate-900/50 shrink-0">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
              }`}
            >
              Tất cả ({totalEnabledApps})
            </button>
            {LAUNCHER_CATEGORIES.map((cat) => {
              const count = cat.apps.filter(
                (a) => !(a.toggleKey && disabledSet.has(a.toggleKey))
              ).length;
              if (count === 0) return null;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`h-7 px-2.5 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-600 text-white font-semibold dark:bg-indigo-500'
                      : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white'
                  }`}
                >
                  {cat.shortTitle} · <span className="font-mono-num tabular-nums">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {feedback && (
          <div className="border-b border-slate-200 bg-emerald-50/70 px-4 py-1.5 text-xs text-emerald-800 dark:border-slate-800 dark:bg-emerald-950/40 dark:text-emerald-300 shrink-0">
            {feedback}
          </div>
        )}

        {/* Compact Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
          {manageMode ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Chọn nhanh theo mô hình doanh nghiệp
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {PRESET_DEFINITIONS.map((preset) => {
                    const active = draftPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleApplyPreset(preset.id)}
                        className={`flex flex-col items-start rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500'
                            : 'border-slate-200 bg-white text-slate-900 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span className="text-[11px] font-semibold leading-tight">{preset.label}</span>
                        <span
                          className={`mt-1 text-[10px] leading-snug line-clamp-2 ${
                            active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {preset.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Kho Ứng dụng — Cài đặt &amp; Bật/Tắt từng Phân hệ
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono-num tabular-nums">
                      Đang bật {Object.keys(ERP_MODULE_LABELS).length - draftDisabled.length} / {Object.keys(ERP_MODULE_LABELS).length} phân hệ · Lưu bền vững lên máy chủ &amp; áp dụng ngay cho trang chủ
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('all')}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-indigo-600 hover:text-indigo-800 dark:text-indigo-400 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Bật tất cả
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {(Object.keys(ERP_MODULE_LABELS) as ErpSubModuleId[])
                    .filter((modId) => {
                      if (!q) return true;
                      const label = ERP_MODULE_LABELS[modId].toLowerCase();
                      const appMeta = LAUNCHER_CATEGORIES.flatMap((c) => c.apps).find(
                        (a) => a.toggleKey === modId
                      );
                      return (
                        label.includes(q) ||
                        modId.toLowerCase().includes(q) ||
                        (appMeta?.hint.toLowerCase().includes(q) ?? false)
                      );
                    })
                    .map((modId) => {
                      const enabled = !draftDisabled.includes(modId);
                      const appMeta = LAUNCHER_CATEGORIES.flatMap((c) => c.apps).find(
                        (a) => a.toggleKey === modId
                      );
                      const ModIcon = appMeta?.icon || Package;
                      return (
                        <div
                          key={modId}
                          className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5 transition-colors ${
                            enabled
                              ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                              : 'border-slate-200/70 bg-slate-50/75 dark:border-slate-800 dark:bg-slate-950/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                                enabled
                                  ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950'
                                  : 'border-slate-200/60 bg-slate-100 opacity-60 dark:border-slate-800 dark:bg-slate-900'
                              }`}
                            >
                              <ModIcon
                                className={`h-4 w-4 ${
                                  enabled
                                    ? appMeta?.iconColorClass || 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-400'
                                }`}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
                                {ERP_MODULE_LABELS[modId]}
                              </div>
                              {appMeta?.hint && (
                                <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                                  {appMeta.hint}
                                </div>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleToggleModule(modId)}
                            className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                              enabled
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                            }`}
                          >
                            {enabled ? (
                              <>
                                <Check className="h-3 w-3" />
                                Đã cài
                              </>
                            ) : (
                              'Cài đặt'
                            )}
                          </button>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mọi thay đổi bật/tắt phân hệ sẽ đồng bộ tức thời lên lưới Trang chủ.
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setManageMode(false)}
                    className="h-8.5 rounded-lg border border-slate-200 px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleSaveConfig}
                    className="h-8.5 rounded-lg bg-indigo-600 px-3.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 dark:bg-indigo-500 dark:hover:bg-indigo-400 cursor-pointer"
                  >
                    {saving ? 'Đang lưu...' : 'Lưu cấu hình Kho Ứng dụng'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {visibleCategories.map((cat) => {
                const visibleApps = cat.apps.filter((app) => {
                  if (app.toggleKey && disabledSet.has(app.toggleKey)) return false;
                  if (!q) return true;
                  return (
                    app.label.toLowerCase().includes(q) ||
                    app.hint.toLowerCase().includes(q) ||
                    cat.title.toLowerCase().includes(q)
                  );
                });
                if (visibleApps.length === 0) return null;

                return (
                  <section key={cat.id}>
                    {(activeCategory === 'all' || Boolean(q)) && (
                      <h3 className={`mb-2 text-[11px] font-semibold ${cat.accentClass}`}>
                        {cat.title}
                      </h3>
                    )}
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4 lg:grid-cols-5">
                      {visibleApps.map((app) => {
                        const Icon = app.icon;
                        return (
                          <button
                            key={app.id}
                            type="button"
                            title={`${app.label} — ${app.hint}`}
                            onClick={() => {
                              onSelectTarget(app.target);
                              onClose();
                            }}
                            className="group flex flex-col sm:flex-row items-center sm:items-center gap-1.5 sm:gap-2 rounded-xl border border-slate-200/80 bg-white px-2 py-2 sm:px-2 sm:py-1.5 text-center sm:text-left transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 active:scale-[0.98] cursor-pointer dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700/80 dark:hover:bg-indigo-950/35"
                          >
                            <div className="flex h-8 w-8 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200/80 bg-slate-50 group-hover:border-indigo-200 group-hover:bg-white dark:border-slate-800 dark:bg-slate-950 dark:group-hover:border-indigo-800">
                              <Icon className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${app.iconColorClass}`} />
                            </div>
                            <div className="min-w-0 w-full sm:flex-1">
                              <div className="truncate text-[11px] font-semibold text-slate-900 dark:text-slate-100 leading-tight">
                                {app.label}
                              </div>
                              <div className="hidden sm:block truncate text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                                {app.hint}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {q &&
                visibleCategories.every(
                  (cat) =>
                    cat.apps.filter(
                      (app) =>
                        !(app.toggleKey && disabledSet.has(app.toggleKey)) &&
                        (app.label.toLowerCase().includes(q) ||
                          app.hint.toLowerCase().includes(q) ||
                          cat.title.toLowerCase().includes(q))
                    ).length === 0
                ) && (
                  <div className="py-8 text-center text-xs text-slate-400">
                    Không tìm thấy ứng dụng phù hợp với &ldquo;{search}&rdquo;.
                  </div>
                )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
