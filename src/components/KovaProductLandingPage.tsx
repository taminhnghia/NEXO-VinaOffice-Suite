import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Download,
  FileSpreadsheet,
  FileText,
  Globe,
  Keyboard,
  Layers,
  Link2,
  Loader2,
  LogIn,
  Mail,
  Menu,
  Moon,
  Network,
  PackageCheck,
  ReceiptText,
  ShieldCheck,
  ShoppingCart,
  Store,
  Sun,
  Users,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { APP_VERSION_INFO } from '../config/appVersion';
import { enterDemoMode } from '../utils/workspaceMode';
import { NexoBrandMark } from './ui/NexoBrandMark';
import type { PreviewSuiteKey } from './KovaSuiteLivePreview';
import {
  LandingGrowthUpgradeSections,
  LandingTrustStrip,
} from './LandingGrowthUpgradeSections';
import {
  TrialSandboxProvisioningModal,
  type TrialSandboxProvisioningInfo,
} from './TrialSandboxProvisioningModal';
import {
  CASE_STUDIES_EN,
  FAQ_ITEMS_EN,
  PRICING_TIERS_EN,
  formatLandingVnd,
} from '../data/landingShowcaseContent';
import nexoHeroImg from '../assets/images/nexo_flagship_hero_1797142264709.jpg';
import nexoWmsImg from '../assets/images/kova_omnichannel_operations_1796614118011.jpg';
import nexoPosImg from '../assets/images/kova_mobile_smart_utilities_1796615248467.jpg';
import nexoOrgImg from '../assets/images/kova_saas_hero_workspace_1796614117800.jpg';

const LazyKovaSuiteLivePreview = lazy(() =>
  import('./KovaSuiteLivePreview').then((m) => ({ default: m.KovaSuiteLivePreview }))
);

export interface KovaProductLandingPageProps {
  isAuthenticated: boolean;
  lang?: Language;
  theme?: 'light' | 'dark';
  onChangeLang?: (lang: Language) => void;
  onToggleTheme?: () => void;
  onOpenLogin: () => void;
  onOpenWiki?: () => void;
  onOpenInstallers?: () => void;
  onOpenLegal?: (doc: 'terms' | 'privacy' | 'sla') => void;
  onBackToApp?: () => void;
}

type PlanId = 'starter' | 'growth' | 'enterprise';
type DeploymentType = 'saas' | 'tailored';
type RoleShowcaseId = 'ceo' | 'sales' | 'purchasing' | 'warehouse' | 'accounting' | 'hr';

interface PillarItem {
  id: PreviewSuiteKey;
  code: string;
  labelVi: string;
  labelEn: string;
  summaryVi: string;
  summaryEn: string;
  highlightsVi: string[];
  highlightsEn: string[];
}

const PILLAR_ITEMS: PillarItem[] = [
  {
    id: 'erpEnterprise',
    code: '01',
    labelVi: 'ERP 360° & Điều hành CEO',
    labelEn: '360° ERP & Executive Control',
    summaryVi:
      'Tổng Giám đốc nắm trọn bán hàng, mua hàng, tồn kho FEFO, công nợ 131/331, dòng tiền dự báo 90 ngày và sơ đồ tổ chức trên một màn hình.',
    summaryEn:
      'General Directors see sales, purchasing, FEFO inventory, AR/AP, 90-day cashflow forecasts, and organization structure in one view.',
    highlightsVi: ['Kiểm soát chéo 8 chiều', 'Liên thông chứng từ 1 chạm', 'Phê duyệt đa cấp có lịch sử'],
    highlightsEn: ['8-point cross-audit', '1-click record drill-down', 'Multi-tier approvals with audit log'],
  },
  {
    id: 'posSupply',
    code: '02',
    labelVi: 'Kho WMS FEFO & POS Chuỗi',
    labelEn: 'FEFO WMS & Chain POS',
    summaryVi:
      'Kiểm tồn thực tế trước khi xuất kho, chặn xuất lô hết hạn, tự tách Backorder phần thiếu và đồng bộ POS quầy bán hàng + F&B KDS tức thời.',
    summaryEn:
      'Atomic pre-shipment stock verification, expired-lot blocking, automatic backorder splitting, and live retail POS + F&B KDS sync.',
    highlightsVi: ['Nhập danh mục Excel 1 chạm', 'Mã vạch GS1-13 & Đa ĐVT', 'Đóng ca mù & Màn hình khách VietQR'],
    highlightsEn: ['1-click Excel catalog import', 'GS1-13 barcodes & Multi-UOM', 'Blind shift close & VietQR display'],
  },
  {
    id: 'financeTax',
    code: '03',
    labelVi: 'Kế toán TT200 & Công nợ Thực tế',
    labelEn: 'TT200 Accounting & Net AR/AP',
    summaryVi:
      'Thu cọc / trả trước trước hoặc sau giao hàng, hạch toán 511/632/156/1331 đúng theo số lượng thực xuất – thực nhập và tự bù trừ AR 131 / AP 331.',
    summaryEn:
      'Track deposits before or after delivery, post 511/632/156/1331 strictly on actual quantities, and auto-net AR 131 / AP 331.',
    highlightsVi: ['Đối khớp 3 chiều (PO–GRN–AP)', '0 trùng lặp bút toán sổ cái', 'Phát hành HĐĐT chuẩn NĐ123'],
    highlightsEn: ['3-Way Match (PO–GRN–AP)', 'Zero duplicate GL journals', 'Decree 123 VAT e-invoicing'],
  },
  {
    id: 'crm',
    code: '04',
    labelVi: 'CRM Đa kênh & Ký Báo giá',
    labelEn: 'Omnichannel CRM & E-Quotes',
    summaryVi:
      'Gom khách từ Zalo, Facebook, Tổng đài VoIP, tự chia số chống trùng, ký báo giá SHA-256 online và tự chuyển thẳng thành Đơn hàng SO.',
    summaryEn:
      'Unify Zalo, Facebook, and VoIP leads with deduplication, SHA-256 online quote signing, and instant SO conversion.',
    highlightsVi: ['Chấm điểm khách nóng', 'Ký hợp đồng điện tử online', 'Cảnh báo tái mua theo RFM'],
    highlightsEn: ['Automated lead scoring', 'Online SHA-256 contract signing', 'RFM repeat-purchase radar'],
  },
  {
    id: 'dms',
    code: '05',
    labelVi: 'DMS Thị trường & Đại lý Sỉ',
    labelEn: 'Field DMS & B2B Dealers',
    summaryVi:
      'Giám sát tuyến T2–T7 bằng GPS chống giả lập, chụp ảnh trưng bày kệ hàng, khóa trần công nợ đại lý và mở cổng đặt sỉ B2B 24/7.',
    summaryEn:
      'Anti-spoofing GPS visit logs, timestamped shelf audits, automatic dealer credit locks, and a 24/7 B2B ordering portal.',
    highlightsVi: ['Tuyến GPS & Ảnh trưng bày', 'Bảng giá bậc thang & Rebate', 'Cổng đại lý tự đặt hàng'],
    highlightsEn: ['GPS routes & shelf photos', 'Tiered pricing & rebates', '24/7 dealer self-ordering'],
  },
  {
    id: 'workspace',
    code: '06',
    labelVi: 'Nhân sự, Org Chart & Nội bộ',
    labelEn: 'HRM, Org Chart & Workspace',
    summaryVi:
      'Bấm tên bất kỳ nhân sự nào để mở Hồ sơ & Sơ đồ tổ chức trực quan; tích hợp Nghỉ phép, Thảo luận, Sự kiện, Học tập LMS, Wiki và Bảng lương.',
    summaryEn:
      'Click any employee name to inspect their HR profile and interactive Org Chart, alongside Leave, Discussions, Events, LMS, Wiki, and Payroll.',
    highlightsVi: ['Sơ đồ tổ chức trực quan', 'Nghỉ phép, LMS, Wiki & Thảo luận', 'Chấm công QR động & Tính lương'],
    highlightsEn: ['Interactive Org Chart', 'Leave, LMS, Wiki & Discussions', 'Rotating QR attendance & Payroll'],
  },
  {
    id: 'servicePortals',
    code: '07',
    labelVi: 'Dịch vụ Hậu mãi & 10 Cổng Web',
    labelEn: 'After-Sales & 10 Web Portals',
    summaryVi:
      'Gửi link không cần cài app cho khách đặt hàng, tra cứu đơn & công nợ, ký báo giá, đặt lịch, theo dõi bảo hành và đánh giá CSAT.',
    summaryEn:
      'Share zero-install web portals for quick ordering, order/balance lookup, e-signing, booking, warranty tracking, and CSAT.',
    highlightsVi: ['10 cổng mang thương hiệu riêng', 'Mã VietQR động khớp thanh toán', 'Quản lý thẻ liệu trình & Bảo hành'],
    highlightsEn: ['10 branded self-service portals', 'Dynamic VietQR reconciliation', 'Session cards & serial warranty'],
  },
  {
    id: 'vinaOffice',
    code: '08',
    labelVi: 'Văn phòng số VinaOffice & NétViệt',
    labelEn: 'VinaOffice Suite & NétViệt IME',
    summaryVi:
      'Soạn thảo Word, Bảng tính Excel, Trang chiếu Slide, xử lý PDF/OCR Tiếng Việt, ký số SHA-256, đồng bộ 2 chiều dữ liệu NEXO ERP và bộ gõ NétViệt tích hợp sẵn.',
    summaryEn:
      'Web Word, Spreadsheet, Slide, PDF/local Vietnamese OCR, SHA-256 e-sign, two-way NEXO ERP data sync, and built-in NétViệt Vietnamese IME.',
    highlightsVi: ['Word · Excel · Slide · PDF OCR', 'Đồng bộ 2 chiều NEXO ERP', 'Bộ gõ NétViệt (Telex/VNI/Chính tả)'],
    highlightsEn: ['Word · Excel · Slide · PDF OCR', 'Two-way NEXO ERP Sync', 'Built-in NétViệt Vietnamese IME'],
  },
];

interface RoleShowcaseItem {
  id: RoleShowcaseId;
  roleVi: string;
  roleEn: string;
  scopeVi: string;
  scopeEn: string;
  headlineVi: string;
  headlineEn: string;
  modulesVi: string[];
  modulesEn: string[];
  directLinksVi: string[];
  directLinksEn: string[];
  guardrailVi: string;
  guardrailEn: string;
}

const ROLE_SHOWCASES: RoleShowcaseItem[] = [
  {
    id: 'ceo',
    roleVi: 'Tổng Giám đốc',
    roleEn: 'General Director',
    scopeVi: 'Toàn quyền mọi phân hệ',
    scopeEn: 'Full cross-module visibility',
    headlineVi: 'Xem trực tiếp Bán hàng, Mua hàng, Kho, Tài chính, Nhân sự và phê duyệt 1 chạm.',
    headlineEn: 'Direct oversight across Sales, Purchasing, Warehouse, Finance, HR, and 1-tap approvals.',
    modulesVi: [
      'Bàn làm việc 360° & Báo cáo P&L theo ngày',
      'Xem toàn bộ Đơn bán (SO), Đơn mua (PO), Công nợ 131/331',
      'Phê duyệt đa cấp, Ký số SHA-256 & Sơ đồ tổ chức',
      'Nghỉ phép, Thảo luận, Sự kiện, Học tập & Kho kiến thức',
    ],
    modulesEn: [
      '360° Executive Cockpit & Daily P&L statements',
      'Full drill-down into all SOs, POs, AR 131 & AP 331',
      'Multi-tier Approvals, SHA-256 E-Sign & Org Chart',
      'Leave, Discussions, Events, LMS & Company Wiki',
    ],
    directLinksVi: ['Mở thẳng mọi SO / PO', 'Xem sổ quỹ & Công nợ', 'Bấm tên mở Hồ sơ & Org Chart'],
    directLinksEn: ['Open any SO / PO directly', 'Inspect Cashbook & AR/AP', 'Click names for HR Org Chart'],
    guardrailVi: 'Tự động cảnh báo đơn vượt hạn mức, tồn kho âm, lô cận hạn và chênh lệch đối khớp 3 chiều.',
    guardrailEn: 'Instant alerts for credit breaches, short stock, expiring lots, and 3-way match variances.',
  },
  {
    id: 'sales',
    roleVi: 'Kinh doanh & CRM',
    roleEn: 'Sales & CRM',
    scopeVi: 'Bán hàng · Báo giá · Đại lý',
    scopeEn: 'Orders · Quotes · Dealers',
    headlineVi: 'Lên đơn SO nhanh, thu cọc 30%/50%/100% và theo dõi trạng thái xuất kho theo thời gian thực.',
    headlineEn: 'Create SOs rapidly, collect 30%/50%/100% deposits, and track warehouse dispatch live.',
    modulesVi: [
      'Phễu CRM 360°, chia số tự động & báo giá ký online',
      'Đơn bán hàng SO đa ĐVT, bảng giá tầng & chiết khấu',
      'Thu tiền cọc / thanh toán trước qua VietQR động',
      'Tuyến thị trường DMS GPS & Cổng đại lý B2B',
    ],
    modulesEn: [
      'CRM 360° pipeline, auto-routing & e-sign quotes',
      'Multi-UOM sales orders, tiered pricing & rebates',
      'Prepayment & deposit capture via dynamic VietQR',
      'Field DMS GPS routes & B2B dealer portal',
    ],
    directLinksVi: ['Xem tồn khả dụng trước khi chốt', 'Mở phiếu xuất kho từ SO', 'Theo dõi AR 131 theo khách'],
    directLinksEn: ['Check available stock live', 'Open dispatch slip from SO', 'Track customer AR 131'],
    guardrailVi: 'Ẩn giá vốn theo phân quyền; tự khóa đơn khi đại lý vượt trần công nợ được cấp.',
    guardrailEn: 'Cost prices hidden by role; automatic order hold when dealer exceeds credit limit.',
  },
  {
    id: 'purchasing',
    roleVi: 'Mua hàng & NCC',
    roleEn: 'Purchasing & Vendors',
    scopeVi: 'Đề xuất mua · PO · Tạm ứng NCC',
    scopeEn: 'Requisitions · PO · Vendor Deposits',
    headlineVi: 'Tạo PO từ cảnh báo thiếu hàng, quản lý tạm ứng nhà cung cấp và đối chiếu thực nhập.',
    headlineEn: 'Raise POs from stockout alerts, manage vendor prepayments, and verify actual receipts.',
    modulesVi: [
      'Đề xuất mua hàng PR & Đơn mua hàng PO đa kho',
      'Ghi nhận tiền cọc / trả trước cho nhà cung cấp',
      'So sánh báo giá NCC & Phân bổ chi phí mua (Landed Cost)',
      'Theo dõi tiến độ nhập kho từng đợt & Backorder PO',
    ],
    modulesEn: [
      'Purchase requisitions & multi-warehouse POs',
      'Vendor deposit & advance payment tracking',
      'Vendor quote comparison & Landed Cost allocation',
      'Partial GRN tracking & PO backorder status',
    ],
    directLinksVi: ['Mở thẳng Phiếu nhập GRN từ PO', 'Xem công nợ Phải trả AP 331', 'Đối khớp 3 chiều PO–GRN–Hóa đơn'],
    directLinksEn: ['Open GRN slip from PO', 'Inspect AP 331 payables', '3-Way Match PO–GRN–Bill'],
    guardrailVi: 'Chỉ thanh toán phần còn lại sau khi kho xác nhận thực nhập và tự bù trừ khoản đã tạm ứng.',
    guardrailEn: 'Remaining payable calculates strictly on received qty minus prior vendor prepayments.',
  },
  {
    id: 'warehouse',
    roleVi: 'Kho vận WMS',
    roleEn: 'Warehouse WMS',
    scopeVi: 'Nhập xuất · FEFO · Kiểm kê',
    scopeEn: 'Receiving · FEFO · Stocktakes',
    headlineVi: 'Quét mã vạch xuất nhập kho theo lô FEFO, kiểm tồn tự động và tách đơn thiếu không sai lệch.',
    headlineEn: 'Scan barcodes for FEFO lot dispatch, verify stock atomically, and split short orders cleanly.',
    modulesVi: [
      'Phiếu xuất kho SO & Phiếu nhập kho PO theo thực tế',
      'Quản lý Lô / Hạn sử dụng (FEFO), mã GS1-13 & đa ĐVT',
      'Nhập danh mục hàng loạt bằng file Excel chuẩn kiểm lỗi',
      'Điều chuyển liên kho 2 chiều, đóng gói & kiểm kê định kỳ',
    ],
    modulesEn: [
      'Actual-quantity SO dispatch & PO receiving slips',
      'FEFO lot/expiry control, GS1-13 barcodes & Multi-UOM',
      'Bulk Excel SKU & stock import with schema checks',
      'Two-way branch transfers, scan-to-pack & cycle counts',
    ],
    directLinksVi: ['Mở đơn SO / PO gốc từ phiếu kho', 'Tra lịch sử thẻ kho theo mã lô', 'In tem mã vạch & phiếu giao'],
    directLinksEn: ['Open source SO / PO from slip', 'Trace stock card by lot code', 'Print barcode & handover slips'],
    guardrailVi: 'Chặn tuyệt đối xuất vượt tồn thực tế hoặc lô đã hết hạn; tự động sinh Backorder cho phần giao sau.',
    guardrailEn: 'Hard-blocks overshipping or expired lots; auto-generates backorders for remaining qty.',
  },
  {
    id: 'accounting',
    roleVi: 'Kế toán & Tài chính',
    roleEn: 'Accounting & Finance',
    scopeVi: 'Sổ cái TT200 · AR/AP · HĐĐT',
    scopeEn: 'TT200 Ledger · AR/AP · E-Invoice',
    headlineVi: 'Tự động sinh bút toán chuẩn TT200 từ thực xuất/thực nhập, tự bù trừ cọc và chốt kỳ không lệch.',
    headlineEn: 'Auto-post TT200 journals from actual stock moves, auto-net deposits, and close periods cleanly.',
    modulesVi: [
      'Tự hạch toán Doanh thu 511/3331 & Giá vốn 632/156 khi thực xuất',
      'Tự hạch toán Hàng nhập 156/1331/331 khi thực nhập kho',
      'Quản lý Công nợ AR 131 / AP 331, tự bù trừ cọc & báo hoàn thừa',
      'Phát hành HĐĐT chuẩn NĐ123, đối soát ngân hàng & chốt kỳ',
    ],
    modulesEn: [
      'Auto Revenue 511/3331 & COGS 632/156 on actual dispatch',
      'Auto Inventory 156 + VAT 1331 / AP 331 on actual receipt',
      'AR 131 & AP 331 ledgers with deposit netting & credit alerts',
      'Decree 123 VAT e-invoicing, bank match & period close',
    ],
    directLinksVi: ['Bấm bút toán mở ngay SO / PO / Kho', 'Xem lịch sử cọc & thanh toán từng đợt', 'Xuất sổ cái Excel kiểm toán'],
    directLinksEn: ['Click journal to open SO / PO / GRN', 'Audit installment & deposit trail', 'Export audit-ready Excel ledger'],
    guardrailVi: 'Kiểm tra chống trùng lặp bút toán trên mọi chứng từ; cảnh báo ngay nếu tiền cọc vượt giá trị thực giao.',
    guardrailEn: 'Idempotent journal locking prevents duplicate GL entries and flags overpaid credits instantly.',
  },
  {
    id: 'hr',
    roleVi: 'Nhân sự & Nội bộ',
    roleEn: 'HR & Workplace',
    scopeVi: 'Hồ sơ · Org Chart · LMS · Nghỉ phép',
    scopeEn: 'Profiles · Org Chart · LMS · Leave',
    headlineVi: 'Quản trị hồ sơ nhân sự, sơ đồ tổ chức trực quan và toàn bộ ứng dụng làm việc chung toàn công ty.',
    headlineEn: 'Run employee profiles, interactive Org Charts, and company-wide collaboration apps in one place.',
    modulesVi: [
      'Hồ sơ nhân sự chi tiết & Sơ đồ tổ chức (Org Chart) bấm trực tiếp',
      'Đơn nghỉ phép, chấm công QR động, lịch ca & tính lương tự động',
      'Thảo luận nội bộ, Sự kiện công ty, Học tập (LMS) & Wiki SOP',
      'Ký số tài liệu nội bộ SHA-256 & Luồng phê duyệt đa cấp',
    ],
    modulesEn: [
      'Employee profiles & clickable interactive Org Chart',
      'Leave requests, rotating QR attendance, shifts & payroll',
      'Internal Discussions, Company Events, LMS & SOP Wiki',
      'Internal SHA-256 e-signing & multi-tier approval flows',
    ],
    directLinksVi: ['Bấm tên nhân sự mở Hồ sơ từ mọi trang', 'Xem tuyến báo cáo & đồng đội', 'Mở đơn nghỉ phép & phiếu lương'],
    directLinksEn: ['Click any name for HR profile', 'Inspect manager & team tree', 'Open leave slips & payslips'],
    guardrailVi: 'Phân quyền chặt thông tin lương và hồ sơ nhạy cảm; nhân viên tự tra cứu phép năm và SOP mọi lúc.',
    guardrailEn: 'Sensitive salary records locked by HR role; employees self-serve leave balances and SOPs.',
  },
];

const PRICING_TIERS_VI = [
  {
    id: 'starter' as PlanId,
    name: 'NEXO Starter',
    badge: 'Khởi động chuẩn',
    tagline: 'Dành cho cửa hàng và đội ngũ kinh doanh chuẩn hóa đơn hàng, POS, kho và công nợ cơ bản.',
    monthlyPriceVnd: 610000,
    annualMonthlyPriceVnd: 490000,
    userRange: 'Tối đa 10 người dùng · 1 chi nhánh',
    cta: 'Dùng thử Starter 14 ngày',
    features: [
      'Dashboard theo vai trò & ứng dụng chung (Nghỉ phép, Thảo luận, Sự kiện, Phê duyệt)',
      'POS quét mã vạch, màn hình khách VietQR & Nhập danh mục bằng file Excel',
      'Đơn bán hàng SO, thu cọc trước/sau & kiểm tồn thực tế trước khi xuất kho',
      'Kho đa ĐVT, sổ quỹ thu chi và công nợ phải thu/phải trả cơ bản',
      'Văn phòng số VinaOffice (Word, Excel, Slide) & Bộ gõ tiếng Việt NétViệt tích hợp',
      '4 cổng khách hàng: đặt hàng nhanh, đặt lịch, danh thiếp số & form tư vấn',
    ],
  },
  {
    id: 'growth' as PlanId,
    name: 'NEXO Growth',
    badge: 'Phổ biến nhất',
    highlighted: true,
    tagline: 'Trọn bộ ERP khép kín O2C – P2P, kho FEFO đa chi nhánh, POS chuỗi, DMS, VinaOffice và Kế toán TT200.',
    monthlyPriceVnd: 1590000,
    annualMonthlyPriceVnd: 1290000,
    userRange: 'Tối đa 35 người dùng · 5 chi nhánh / kho',
    cta: 'Dùng thử Growth 14 ngày',
    features: [
      'Khép kín O2C & P2P: cọc/trả trước tự bù trừ AR 131 / AP 331 đúng theo thực xuất – thực nhập',
      'Kho WMS FEFO theo lô/HSD, kiểm tồn tức thì, tự tách Backorder & đối khớp 3 chiều',
      'Trọn bộ VinaOffice (Word/Excel/Slide/PDF OCR/Ký số) đồng bộ ERP 2 chiều & Bộ gõ NétViệt',
      'Đầy đủ CRM 360°, DMS tuyến GPS, OKR, LMS, Wiki, Sơ đồ tổ chức & Phê duyệt đa cấp',
      'Báo cáo P&L theo ngày, Kế toán TT200, HĐĐT chuẩn NĐ123 & đủ 10 cổng khách hàng',
    ],
  },
  {
    id: 'enterprise' as PlanId,
    name: 'NEXO Enterprise',
    badge: 'Doanh nghiệp lớn',
    tagline: 'Dành cho chuỗi bán lẻ, nhà phân phối và doanh nghiệp nhiều pháp nhân cần triển khai chuyên sâu.',
    monthlyPriceVnd: 3690000,
    annualMonthlyPriceVnd: 2990000,
    userRange: 'Không giới hạn người dùng & chi nhánh',
    cta: 'Đăng ký tư vấn Enterprise',
    features: [
      'Toàn quyền điều hành CEO 360° + VinaOffice không giới hạn nhân sự, tài liệu & kho bãi',
      'Sản xuất MRP/BOM, Kiểm định QC, Phân bổ Landed Cost, Rebate & Hàng rào kiểm soát rủi ro',
      'Tên miền riêng, API/Webhook mở kết nối ngân hàng, HĐĐT, vận chuyển & sàn TMĐT',
      'Kỹ sư triển khai 1:1 hỗ trợ chuyển dữ liệu Excel, phân quyền & đào tạo đội ngũ',
      'Cam kết SLA 99.95%, nhật ký kiểm toán đầy đủ & sao lưu mã hóa hằng ngày',
    ],
  },
];

const CASE_STUDIES_VI = [
  {
    metric: 'Tiết kiệm 24 tr/tháng',
    metricNote: 'Rút ngắn chốt sổ cuối tháng từ 5 ngày xuống 1 ngày khi hợp nhất O2C – P2P – Kho',
    company: 'Cà phê Rang xay & Phân phối Nam Việt · TP.HCM',
    quote:
      'Trước đây tiền cọc khách sỉ, xuất kho nhiều đợt theo hạn sử dụng và tạm ứng nhà cung cấp phải theo dõi bằng 4 file bảng tính riêng. Từ khi chạy NEXO, kho xuất đến đâu hệ thống kiểm tồn FEFO, ghi nhận doanh thu – giá vốn thực xuất và tự bù trừ tiền cọc vào công nợ 131 ngay lập tức.',
    author: 'Ông Lê Hoàng Tuấn — Giám đốc Vận hành',
  },
  {
    metric: '+42% doanh số tái mua',
    metricNote: 'Độ phủ tuyến 18 sales thị trường đạt 94% mỗi tuần sau 90 ngày triển khai',
    company: 'Tập đoàn Thương mại An Phát · Hà Nội',
    quote:
      'Mỗi bộ phận đăng nhập vào đúng màn hình công việc của mình: kinh doanh xem phễu và hạn mức đại lý, kho quét mã lô FEFO, còn Tổng Giám đốc bấm trực tiếp từ cảnh báo vào thẳng đơn SO, PO hay hồ sơ nhân sự trên sơ đồ tổ chức chỉ trong một chạm.',
    author: 'Ông Nguyễn Minh Khang — Giám đốc Kinh doanh',
  },
  {
    metric: 'Giảm 68% chênh lệch kho',
    metricNote: 'Đồng bộ 6 điểm bán POS, kho trung tâm và kế toán TT200 trong cùng một dữ liệu',
    company: 'Chuỗi Bán lẻ & F&B Thảo Mộc · Đà Nẵng',
    quote:
      'Chúng tôi nhập 1.200 mã sản phẩm từ file Excel trong vài phút, nối quầy POS với kho tổng và cho kế toán đối khớp 3 chiều tự động mỗi khi nhập hàng. Đóng ca cuối ngày và xuất hóa đơn NĐ123 giờ hoàn tất trước khi cửa hàng khóa cửa.',
    author: 'Bà Trần Thu Hà — Giám đốc Tài chính',
  },
];

const FAQ_ITEMS_VI = [
  {
    q: 'NEXO xử lý tiền cọc, giao hàng nhiều đợt và hạch toán thực xuất – thực nhập như thế nào?',
    a: 'Khách hàng hoặc nhà cung cấp có thể thanh toán cọc (30%, 50%, 100%) trước hoặc sau giao hàng. Trước khi xuất kho, hệ thống tự kiểm tra tồn vật lý và hạn sử dụng FEFO, chỉ ghi nhận doanh thu (511/3331), giá vốn (632/156) hoặc hàng nhập (156/1331) theo đúng số lượng thực xuất/thực nhập, tự tách Backorder cho phần còn thiếu và bù trừ tự động khoản cọc đã thu/đã trả vào công nợ AR 131 / AP 331.',
  },
  {
    q: 'Mỗi vai trò nhân sự khi đăng nhập có thấy dashboard riêng theo phân quyền không?',
    a: 'Có. Hệ thống cung cấp dashboard riêng cho từng vai trò (Tổng Giám đốc, Kinh doanh, Mua hàng, Kho vận, Kế toán, Nhân sự, Quản trị). Tổng Giám đốc xem được toàn bộ mọi phân hệ kể cả mua hàng và tài chính; nhân viên chỉ thấy đúng màn hình được cấp quyền cùng các công cụ chung như Nghỉ phép, Thảo luận, Sự kiện, Học tập LMS, Kho kiến thức Wiki, Ký số và Phê duyệt.',
  },
  {
    q: 'Có thể bấm link mở trực tiếp đơn hàng, công nợ, phiếu kho và sơ đồ tổ chức từ mọi màn hình không?',
    a: 'Có. Mọi mã đơn bán (SO), đơn mua (PO), công nợ 131/331, phiếu kho và tên nhân sự đều là đường dẫn trực tiếp có kiểm tra phân quyền. Khi bấm vào tên nhân sự ở bất kỳ màn hình nào, hệ thống mở ngay Hồ sơ chi tiết và vị trí của người đó trên Sơ đồ tổ chức (Org Chart).',
  },
  {
    q: 'Doanh nghiệp đang dùng file Excel có thể nhập dữ liệu lên nhanh không?',
    a: 'Rất nhanh. NEXO tích hợp sẵn công cụ nhập file Excel thông minh kèm kiểm tra cấu trúc tự động cho danh mục sản phẩm (mã SKU, barcode GS1-13, đa ĐVT, giá vốn/giá bán, tồn đầu kỳ), khách hàng và nhà cung cấp. Đội ngũ dưới 25 người thường vận hành chính thức sau 3–5 ngày.',
  },
  {
    q: 'Quầy POS và nhân viên đi thị trường có làm việc được khi mạng yếu hoặc mất kết nối không?',
    a: 'Có. NEXO cài đặt trực tiếp như ứng dụng di động và máy tính (PWA) có bộ nhớ đệm ngoại tuyến, cho phép quét mã vạch, tạo đơn bán và ghi nhận viếng thăm khi mất sóng, sau đó tự đồng bộ ngay khi có mạng trở lại.',
  },
  {
    q: 'Văn phòng số VinaOffice và bộ gõ NétViệt có tích hợp sẵn trong NEXO ERP không?',
    a: 'Có. VinaOffice được tích hợp nguyên bản ngay trong NEXO ERP giúp nhân sự soạn thảo văn bản Word, bảng tính Excel, trang chiếu Slide, xử lý PDF/OCR Tiếng Việt và ký số SHA-256 trực tiếp trên trình duyệt — đồng bộ 2 chiều dữ liệu Nhân sự, Kế toán, Hợp đồng từ ERP. Bộ gõ tiếng Việt NétViệt (Telex/VNI/VIQR, kiểm tra chính tả, gõ tắt & chuyển mã) cũng chạy thuần client hoàn toàn miễn phí.',
  },
  {
    q: 'Dữ liệu tài chính, giá vốn và phân quyền giữa các chi nhánh được bảo mật ra sao?',
    a: 'Hệ thống áp dụng phân quyền chi tiết theo vai trò và chi nhánh, cho phép ẩn giá vốn hoặc khóa sửa chứng từ sau chốt kỳ. Mọi thao tác phê duyệt, điều chỉnh kho và hạch toán đều lưu nhật ký kiểm toán (Audit Log) và sao lưu mã hóa mỗi ngày.',
  },
];

const RevealBlock: React.FC<{
  children: React.ReactNode;
  delay?: number;
  className?: string;
}> = ({ children, delay = 0, className = '' }) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.12 });
  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 18 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
      transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

const EditorialMediaFrame: React.FC<{
  src: string;
  alt: string;
  aspectClass: string;
  fallbackLabel: string;
  priority?: boolean;
}> = ({ src, alt, aspectClass, fallbackLabel, priority = false }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 ${aspectClass}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding={priority ? 'sync' : 'async'}
          onError={() => setFailed(true)}
          className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-[1.02]"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-900 dark:to-slate-800">
          <Layers className="w-8 h-8 text-slate-400 dark:text-slate-500 mb-2" />
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {fallbackLabel}
          </span>
        </div>
      )}
    </div>
  );
};

export const KovaProductLandingPage: React.FC<KovaProductLandingPageProps> = ({
  isAuthenticated,
  lang = 'vi',
  theme = 'light',
  onChangeLang,
  onToggleTheme,
  onOpenLogin,
  onOpenWiki,
  onOpenInstallers,
  onOpenLegal,
  onBackToApp,
}) => {
  const [localLang, setLocalLang] = useState<Language>(lang);
  const activeLang = onChangeLang ? lang : localLang;
  const isEn = activeLang === 'en';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSectionId, setActiveSectionId] = useState<string>('tinh-nang');
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [activeRole, setActiveRole] = useState<RoleShowcaseId>('ceo');
  const [activeSuite, setActiveSuite] = useState<PreviewSuiteKey>('erpEnterprise');
  const [billingCycle, setBillingCycle] = useState<'annual' | 'monthly'>('annual');
  const [teamSize, setTeamSize] = useState<number>(25);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);

  // Instant Trial Form state
  const [heroEmail, setHeroEmail] = useState('');
  const [heroSubmitting, setHeroSubmitting] = useState(false);
  const [heroError, setHeroError] = useState('');

  const [selectedPlan, setSelectedPlan] = useState<PlanId>('growth');
  const [selectedDeployment, setSelectedDeployment] = useState<DeploymentType>('saas');
  const [email, setEmail] = useState('');
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [needs, setNeeds] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [provisioningInfo, setProvisioningInfo] = useState<TrialSandboxProvisioningInfo | null>(
    null
  );

  const handleSwitchLang = (next: Language) => {
    if (onChangeLang) onChangeLang(next);
    else setLocalLang(next);
  };

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    setActiveSectionId(id);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    const sectionIds = [
      'tinh-nang',
      'kien-truc-nganh',
      'phan-quyen',
      'trai-nghiem',
      'bang-gia',
      'hoi-dap',
      'dang-ky',
    ];

    const handleScroll = () => {
      const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
      const docHeight =
        (document.documentElement.scrollHeight || 0) - (window.innerHeight || 1);
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setScrollProgress(pct);
      setShowBackToTop(scrollTop > 520);

      let current = sectionIds[0];
      const threshold = 140;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= threshold) {
          current = id;
        }
      }
      setActiveSectionId(current);
    };

    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleSelectPlan = (plan: PlanId, deployment: DeploymentType = 'saas') => {
    setSelectedPlan(plan);
    setSelectedDeployment(deployment);
    scrollToSection('dang-ky');
  };

  const formatPrice = (amount: number) => formatLandingVnd(amount, activeLang);

  const navLinks = useMemo(
    () =>
      isEn
        ? [
            { id: 'tinh-nang', label: 'Capabilities' },
            { id: 'kien-truc-nganh', label: 'Industries' },
            { id: 'phan-quyen', label: 'Roles' },
            { id: 'trai-nghiem', label: 'Preview' },
            { id: 'bang-gia', label: 'Pricing' },
            { id: 'hoi-dap', label: 'FAQ' },
          ]
        : [
            { id: 'tinh-nang', label: 'Tính năng' },
            { id: 'kien-truc-nganh', label: 'Ngành hàng' },
            { id: 'phan-quyen', label: 'Phân quyền' },
            { id: 'trai-nghiem', label: 'Trải nghiệm' },
            { id: 'bang-gia', label: 'Bảng giá' },
            { id: 'hoi-dap', label: 'Hỏi đáp' },
          ],
    [isEn]
  );

  const pricingTiers = isEn ? PRICING_TIERS_EN : PRICING_TIERS_VI;
  const caseStudies = isEn ? CASE_STUDIES_EN : CASE_STUDIES_VI;
  const faqItems = isEn ? FAQ_ITEMS_EN : FAQ_ITEMS_VI;

  const activeRoleItem = useMemo(
    () => ROLE_SHOWCASES.find((r) => r.id === activeRole) || ROLE_SHOWCASES[0],
    [activeRole]
  );

  const activePillar = useMemo(
    () => PILLAR_ITEMS.find((p) => p.id === activeSuite) || PILLAR_ITEMS[0],
    [activeSuite]
  );

  const estimator = useMemo(() => {
    const planId: PlanId = teamSize <= 10 ? 'starter' : teamSize <= 35 ? 'growth' : 'enterprise';
    const tier = pricingTiers.find((t) => t.id === planId) || pricingTiers[1];
    const monthlyCost =
      billingCycle === 'annual' ? tier.annualMonthlyPriceVnd : tier.monthlyPriceVnd;
    const fragmentedCost = Math.round(teamSize * 380000);
    const savings = Math.max(0, fragmentedCost - monthlyCost);
    return {
      tierName: tier.name,
      monthlyCost,
      perUser: Math.round(monthlyCost / Math.max(1, teamSize)),
      savings,
    };
  }, [teamSize, billingCycle, pricingTiers]);

  const submitTrialPayload = async (
    targetEmail: string,
    plan: PlanId,
    deployment: DeploymentType,
    extra?: { fullName?: string; phone?: string; companyName?: string; needs?: string }
  ) => {
    const cleanedEmail = targetEmail.trim().toLowerCase();
    const derivedName =
      extra?.fullName?.trim() ||
      cleanedEmail
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());

    const res = await fetch('/api/public/trial-requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: derivedName,
        email: cleanedEmail,
        phone: extra?.phone?.trim() || undefined,
        companyName: extra?.companyName?.trim() || undefined,
        selectedPlan: plan,
        deploymentType: deployment,
        teamSize,
        needs: extra?.needs?.trim() || undefined,
        lang: activeLang,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(
        data?.error ||
          (isEn
            ? 'Could not start trial workspace. Please verify your email.'
            : 'Không thể khởi tạo dùng thử. Vui lòng kiểm tra lại email.')
      );
    }
    return {
      code: data?.code || data?.requestCode || data?.id || `NX-${Date.now().toString().slice(-6)}`,
      email: cleanedEmail,
      planId: plan,
      deploymentModel: deployment,
      alreadyRegistered: Boolean(data?.alreadyRegistered),
    } as TrialSandboxProvisioningInfo;
  };

  const handleHeroInstantTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setHeroError('');
    if (!heroEmail.trim() || !heroEmail.includes('@')) {
      setHeroError(isEn ? 'Please enter a valid work email.' : 'Vui lòng nhập email công việc hợp lệ.');
      return;
    }
    setHeroSubmitting(true);
    try {
      const info = await submitTrialPayload(heroEmail, 'growth', 'saas');
      setProvisioningInfo(info);
      setHeroEmail('');
    } catch (err) {
      setHeroError(err instanceof Error ? err.message : 'Error');
    } finally {
      setHeroSubmitting(false);
    }
  };

  const handleSubmitTrial = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError('');
    if (!email.trim() || !email.includes('@')) {
      setSubmitError(isEn ? 'Please enter a valid work email.' : 'Vui lòng nhập email công việc hợp lệ.');
      return;
    }
    setSubmitting(true);
    try {
      const info = await submitTrialPayload(email, selectedPlan, selectedDeployment, {
        fullName,
        phone,
        companyName,
        needs,
      });
      setProvisioningInfo(info);
      setEmail('');
      setFullName('');
      setPhone('');
      setCompanyName('');
      setNeeds('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#070B14] text-slate-900 dark:text-slate-100 antialiased selection:bg-indigo-600 selection:text-white">
      {/* STICKY EDITORIAL NAVIGATION BAR WITH LIVE SCROLLSPY & PROGRESS */}
      <header className="sticky top-0 z-50 border-b border-slate-200/85 dark:border-slate-800/85 bg-[#FAFAFA]/95 dark:bg-[#070B14]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="whitespace-nowrap shrink-0 cursor-pointer focus:outline-none"
            aria-label="NEXO ERP"
          >
            <NexoBrandMark size="md" tone="auto" />
          </button>

          {/* Zone 2: Single-Line Navigation Links with Active Underline */}
          <nav
            aria-label={isEn ? 'Primary navigation' : 'Điều hướng chính'}
            className="hidden md:flex items-center gap-5 lg:gap-6 h-full"
          >
            {navLinks.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative h-full inline-flex items-center whitespace-nowrap shrink-0 text-[13px] lg:text-sm font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-indigo-600 dark:bg-indigo-400"
                    />
                  )}
                </button>
              );
            })}
            {onOpenWiki && (
              <button
                type="button"
                onClick={onOpenWiki}
                className="hidden xl:inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{isEn ? 'Docs' : 'Tài liệu'}</span>
              </button>
            )}
            {onOpenInstallers && (
              <button
                type="button"
                onClick={onOpenInstallers}
                className="hidden lg:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 text-[13px] lg:text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Download App' : 'Tải App'}</span>
              </button>
            )}
          </nav>

          {/* Zone 3: Quick Actions (Lang / Theme / Login / Primary CTA / Mobile Menu) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleSwitchLang(isEn ? 'vi' : 'en')}
              title={isEn ? 'Chuyển sang Tiếng Việt' : 'Switch to English'}
              className="hidden sm:inline-flex h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5 text-slate-500" />
              <span>{isEn ? 'VI' : 'EN'}</span>
            </button>

            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={isEn ? 'Toggle theme' : 'Đổi giao diện sáng tối'}
                className="hidden sm:inline-flex h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}

            {!isAuthenticated && (
              <button
                type="button"
                onClick={onOpenLogin}
                className="hidden sm:inline-flex h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs lg:text-sm font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{isEn ? 'Sign In' : 'Đăng nhập'}</span>
              </button>
            )}

            {isAuthenticated && onBackToApp ? (
              <button
                type="button"
                onClick={onBackToApp}
                className="whitespace-nowrap shrink-0 h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{isEn ? 'Open Workspace' : 'Vào hệ thống'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => scrollToSection('dang-ky')}
                className="whitespace-nowrap shrink-0 h-9 sm:h-10 px-3.5 sm:px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{isEn ? '14-Day Trial' : 'Dùng thử 14 ngày'}</span>
                <ArrowRight className="w-3.5 h-3.5 hidden sm:inline" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={isEn ? 'Toggle menu' : 'Mở danh mục'}
              className="md:hidden min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Narrow-Screen Single-Line Quick Section Bar */}
        <div className="md:hidden border-t border-slate-200/70 dark:border-slate-800/70 bg-white/95 dark:bg-[#0A101D]/95">
          <nav
            aria-label={isEn ? 'Quick section navigation' : 'Điều hướng nhanh các mục'}
            className="flex items-center gap-4 overflow-x-auto no-scrollbar px-4 h-10"
          >
            {navLinks.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`relative h-full inline-flex items-center whitespace-nowrap shrink-0 text-xs font-medium transition-colors cursor-pointer ${
                    isActive
                      ? 'text-indigo-600 dark:text-indigo-400 font-semibold'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-[2px] bg-indigo-600 dark:bg-indigo-400"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Subtle 2px Reading Progress Indicator */}
        <div className="h-[2px] w-full bg-transparent overflow-hidden" aria-hidden="true">
          <div
            className="h-full bg-indigo-600 dark:bg-indigo-400 transition-[width] duration-150 ease-out"
            style={{ width: `${scrollProgress}%` }}
          />
        </div>

        {/* Accessible Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0A101D] px-4 py-4 space-y-2">
            {navLinks.map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className={`w-full min-h-[44px] px-3 rounded-xl text-left text-sm font-semibold flex items-center justify-between cursor-pointer ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span>{item.label}</span>
                  <ArrowUpRight className="w-4 h-4 text-slate-400" />
                </button>
              );
            })}

            {onOpenWiki && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenWiki();
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-sm font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>{isEn ? 'Documentation (Wiki)' : 'Tài liệu hướng dẫn (Wiki)'}</span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-slate-400" />
              </button>
            )}

            {onOpenInstallers && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenInstallers();
                }}
                className="w-full min-h-[44px] px-3 rounded-xl text-left text-sm font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100/80 dark:hover:bg-indigo-950/70 flex items-center justify-between cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Download className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <span>
                    {isEn
                      ? 'Download App (Win · Mac · iOS · Android)'
                      : 'Tải bộ cài đặt (Win · Mac · iOS · Android)'}
                  </span>
                </span>
                <ArrowUpRight className="w-4 h-4 text-indigo-500" />
              </button>
            )}

            <div className="pt-3 mt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  enterDemoMode();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 text-sm font-semibold text-amber-900 dark:text-amber-200 cursor-pointer"
              >
                {isEn ? 'Live Demo (/demo)' : 'Bản Demo (/demo)'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  if (isAuthenticated && onBackToApp) onBackToApp();
                  else onOpenLogin();
                }}
                className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
              >
                {isAuthenticated
                  ? isEn
                    ? 'Open Workspace'
                    : 'Vào hệ thống'
                  : isEn
                    ? 'Sign In'
                    : 'Đăng nhập'}
              </button>

              <button
                type="button"
                onClick={() => handleSwitchLang(isEn ? 'vi' : 'en')}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>{isEn ? 'VI' : 'EN'}</span>
              </button>

              {onToggleTheme && (
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={isEn ? 'Toggle theme' : 'Đổi giao diện sáng tối'}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      <main>
        {/* SECTION 1: FLAGSHIP HERO & ARCHITECTURAL PROOF STRIP */}
        <section className="relative border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#070B14]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-14 lg:pb-20 space-y-10 lg:space-y-14">
            {/* Quiet Non-Sticky Utility Eyebrow Line */}
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div className="font-medium tracking-wide">
                {isEn
                  ? 'NEXO ERP × VinaOffice · Closed-Loop O2C & P2P · FEFO WMS · TT200 · NétViệt IME'
                  : 'NEXO ERP × VinaOffice · Khép kín O2C/P2P · Kho FEFO · Văn phòng số & Bộ gõ NétViệt · TT200'}
              </div>

              <div className="hidden sm:flex items-center gap-4">
                <a
                  href="/demo"
                  onClick={(e) => {
                    e.preventDefault();
                    enterDemoMode();
                  }}
                  className="font-semibold text-amber-700 dark:text-amber-400 hover:underline transition-colors cursor-pointer"
                >
                  {isEn ? 'Open Demo (/demo)' : 'Xem Bản Demo có dữ liệu mẫu (/demo)'}
                </a>
                {!isAuthenticated && (
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="font-semibold text-slate-800 dark:text-slate-200 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
                  >
                    {isEn ? 'Sign in to workspace' : 'Đăng nhập tài khoản'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleSwitchLang(isEn ? 'vi' : 'en')}
                  className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Tiếng Việt' : 'English'}</span>
                </button>
                {onToggleTheme && (
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                    <span>{theme === 'dark' ? (isEn ? 'Light' : 'Sáng') : isEn ? 'Dark' : 'Tối'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Split 12-Col Hero Composition */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <h1 className="font-display font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.08] [text-wrap:balance] text-[clamp(2.25rem,4vw,3.5rem)]">
                  {isEn
                    ? 'One closed-loop ERP & digital office — from orders and FEFO stock to VinaOffice.'
                    : 'Một nền tảng ERP & Văn phòng số khép kín — từ đơn hàng, kho FEFO đến VinaOffice.'}
                </h1>

                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  {isEn
                    ? 'Unite role-based ERP dashboards, sales/vendor deposits, FEFO warehouse stock, TT200 accounting, and the built-in VinaOffice suite (Word, Excel, Slide, PDF OCR, SHA-256 e-sign & NétViệt Vietnamese IME) in one synchronized workspace.'
                    : 'Mỗi vai trò nhân sự đăng nhập vào đúng dashboard theo phân quyền, đồng bộ xuyên suốt từ POS chuỗi, DMS, kho FEFO, hạch toán TT200 đến bộ văn phòng số VinaOffice (Word, Excel, Slide, PDF OCR, Ký số SHA-256 & Bộ gõ tiếng Việt NétViệt).'}
                </p>

                {/* Primary 1-Tap Instant Trial Conversion Form */}
                <form onSubmit={handleHeroInstantTrial} className="space-y-3 max-w-xl">
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        required
                        value={heroEmail}
                        onChange={(e) => setHeroEmail(e.target.value)}
                        placeholder={
                          isEn ? 'Enter work email (ceo@company.com)' : 'Nhập email công việc (ceo@congty.vn)'
                        }
                        className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-600 dark:focus:border-indigo-400"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={heroSubmitting}
                      className="h-12 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      {heroSubmitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <span>{isEn ? 'Launch 14-Day Trial' : 'Mở bản dùng thử 14 ngày'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </>
                      )}
                    </button>
                  </div>

                  {heroError && (
                    <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{heroError}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {isEn
                        ? 'No credit card required · Ready in 30 seconds'
                        : 'Không cần thẻ tín dụng · Khởi tạo sẵn dữ liệu mẫu sau 30 giây'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        if (isAuthenticated && onBackToApp) onBackToApp();
                        else onOpenLogin();
                      }}
                      className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>
                        {isAuthenticated
                          ? isEn
                            ? 'Return to active workspace'
                            : 'Quay lại không gian làm việc'
                          : isEn
                            ? 'Sign in with existing account'
                            : 'Đăng nhập tài khoản hiện có'}
                      </span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                    <a
                      href="/demo"
                      onClick={(e) => {
                        e.preventDefault();
                        enterDemoMode();
                      }}
                      className="font-semibold text-amber-700 dark:text-amber-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{isEn ? 'Open Demo Sandbox (/demo)' : 'Mở Bản Demo có dữ liệu mẫu (/demo)'}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </form>
              </div>

              {/* Right 6 cols: Dominant 16:9 Flagship Architectural Visual */}
              <div className="lg:col-span-6 group space-y-3">
                <EditorialMediaFrame
                  src={nexoHeroImg}
                  alt={
                    isEn
                      ? 'NEXO ERP executive workspace showing live financial and inventory dashboards'
                      : 'Không gian điều hành NEXO ERP hiển thị báo cáo tài chính và tồn kho trực quan'
                  }
                  aspectClass="aspect-[16/10]"
                  fallbackLabel="NEXO ERP Executive Command Workspace"
                  priority
                />
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1">
                  <span>
                    {isEn
                      ? 'Unified operational workspace · Web, Tablet POS & Mobile PWA'
                      : 'Giao diện vận hành hợp nhất · Web, POS tại quầy & Ứng dụng di động PWA'}
                  </span>
                  <span className="font-mono-num tabular-nums font-medium text-slate-700 dark:text-slate-300">
                    nexoerp.asia
                  </span>
                </div>
              </div>
            </div>

            {/* Full-Width 4-Column Quantified Architectural Proof Strip */}
            <div className="pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
              {(isEn
                ? [
                    {
                      value: '07 Roles',
                      label: 'Tailored Login Dashboards',
                      detail: 'General Director sees all modules · Scoped views per team',
                    },
                    {
                      value: '100%',
                      label: 'Actual-Qty O2C & P2P',
                      detail: 'Deposits auto-netted into AR 131 & AP 331 on real moves',
                    },
                    {
                      value: '1-Click',
                      label: 'Direct Record Links',
                      detail: 'Open SO, PO, WMS slips, AR/AP & HR Org Chart anywhere',
                    },
                    {
                      value: 'TT200',
                      label: 'Zero-Duplicate Ledger',
                      detail: '3-Way Match, FEFO lot guardrails & Decree 123 e-invoices',
                    },
                  ]
                : [
                    {
                      value: '07 Vai trò',
                      label: 'Dashboard riêng theo phân quyền',
                      detail: 'Tổng Giám đốc xem toàn bộ · Mỗi bộ phận đúng màn hình việc',
                    },
                    {
                      value: '100%',
                      label: 'Chuẩn Thực xuất – Thực nhập',
                      detail: 'Cọc & trả trước tự bù trừ AR 131 / AP 331 theo giao nhận thật',
                    },
                    {
                      value: '1 Chạm',
                      label: 'Liên thông Chứng từ Mọi nơi',
                      detail: 'Mở thẳng SO, PO, Phiếu kho, Công nợ & Sơ đồ tổ chức',
                    },
                    {
                      value: 'TT200',
                      label: 'Sổ cái Không trùng Bút toán',
                      detail: 'Đối khớp 3 chiều, chặn xuất âm/hết hạn & HĐĐT NĐ123',
                    },
                  ]
              ).map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="font-display font-mono-num tabular-nums text-2xl sm:text-3xl font-extrabold text-slate-950 dark:text-white">
                    {stat.value}
                  </div>
                  <div className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                    {stat.label}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {stat.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* TRUST & ARCHITECTURE STRIP */}
        <LandingTrustStrip lang={activeLang} />

        {/* SECTION 2: ASYMMETRIC BENTO CORE CAPABILITIES */}
        <section
          id="tinh-nang"
          className="scroll-mt-24 py-16 lg:py-24 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#FAFAFA] dark:bg-[#070B14]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
            <RevealBlock className="max-w-3xl space-y-3">
              <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                {isEn ? 'Closed-Loop ERP Architecture' : 'Kiến trúc Vận hành Khép kín'}
              </div>
              <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                {isEn
                  ? 'Every order, stock movement, deposit, and journal entry stays reconciled at the source.'
                  : 'Mọi đơn hàng, phiếu kho, khoản cọc và bút toán kế toán khớp nhau ngay từ nguồn.'}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 leading-relaxed">
                {isEn
                  ? 'Eliminate spreadsheet handoffs between sales, purchasing, warehouse, and finance. Built around real operational discipline.'
                  : 'Loại bỏ hoàn toàn cảnh mỗi phòng ban một file Excel rời rạc. Mọi nghiệp vụ cốt lõi được thiết kế liền mạch theo chuẩn thực tế tại doanh nghiệp.'}
              </p>
            </RevealBlock>

            {/* Asymmetric 12-Column Bento Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* 01. O2C Actual-Shipped & Deposit Accounting (7 cols) */}
              <RevealBlock className="lg:col-span-7 flex">
                <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        01. {isEn ? 'Order-to-Cash (O2C)' : 'Bán hàng, Cọc & Thực xuất – Thực thu'}
                      </span>
                      <ShoppingCart className="w-4 h-4 text-slate-400" />
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                      {isEn
                        ? 'Pre-shipment stock verification, flexible customer deposits, and actual-shipped revenue.'
                        : 'Kiểm tồn trước khi xuất, thu cọc linh hoạt và hạch toán đúng số lượng thực giao.'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Collect 30%, 50%, or 100% customer prepayments before or after delivery. Before dispatch, NEXO atomically checks physical FEFO stock, blocks expired batches, splits short quantities into backorders, posts Revenue 511/3331 and COGS 632/156 strictly on shipped units, and nets deposits into AR 131.'
                        : 'Thu tiền cọc 30% / 50% / 100% trước hoặc sau giao hàng. Trước khi xuất kho, hệ thống kiểm tồn vật lý và hạn dùng FEFO, chặn lô hết hạn, tự tách Backorder phần giao thiếu, hạch toán Doanh thu 511/3331 & Giá vốn 632/156 đúng thực xuất và tự bù trừ tiền cọc vào công nợ AR 131.'}
                    </p>
                  </div>

                  {/* Structured 4-Stage Closed-Loop Ledger Proof Strip */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                    {(isEn
                      ? [
                          { step: 'Step 1', title: 'SO & Deposit', sub: '30% / 50% / 100% paid' },
                          { step: 'Step 2', title: 'Stock & FEFO Check', sub: 'Blocks short/expired' },
                          { step: 'Step 3', title: 'Actual Dispatch', sub: 'Auto Backorder split' },
                          { step: 'Step 4', title: 'Net AR 131', sub: '511/632 minus deposit' },
                        ]
                      : [
                          { step: 'Bước 1', title: 'Đơn SO & Cọc', sub: 'Thu cọc 30/50/100%' },
                          { step: 'Bước 2', title: 'Kiểm tồn FEFO', sub: 'Chặn âm & lô hết hạn' },
                          { step: 'Bước 3', title: 'Thực xuất kho', sub: 'Tự tách Backorder' },
                          { step: 'Bước 4', title: 'Bù trừ AR 131', sub: 'Ghi 511/632 trừ cọc' },
                        ]
                    ).map((s) => (
                      <div
                        key={s.step}
                        className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-3 space-y-1"
                      >
                        <div className="font-mono-num text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                          {s.step}
                        </div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {s.title}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {s.sub}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </RevealBlock>

              {/* 02. P2P Vendor Prepayments & 3-Way Match (5 cols) */}
              <RevealBlock delay={0.06} className="lg:col-span-5 flex">
                <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        02. {isEn ? 'Procure-to-Pay (P2P)' : 'Mua hàng, Tạm ứng & Thực nhập'}
                      </span>
                      <ReceiptText className="w-4 h-4 text-slate-400" />
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                      {isEn
                        ? 'Supplier deposits, actual-received inventory, and 3-Way Match with zero duplicates.'
                        : 'Tạm ứng nhà cung cấp, nhập kho thực tế và đối khớp 3 chiều không trùng bút toán.'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Record vendor advances before goods arrive. When warehouse receives stock against a PO, Inventory 156 and Input VAT 1331 post strictly on received quantities while AP 331 auto-nets earlier prepayments and flags any overpaid credit.'
                        : 'Ghi nhận trả trước hoặc đặt cọc nhà cung cấp ngay khi chốt PO. Khi kho xác nhận thực nhập (GRN), hệ thống tự định khoản Kho 156 + VAT đầu vào 1331 / Phải trả 331 theo số lượng thực nhận, tự trừ phần đã tạm ứng và cảnh báo nếu trả thừa.'}
                    </p>
                  </div>

                  <ul className="space-y-2.5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {(isEn
                      ? [
                          'Auto-nets supplier prepayments into remaining AP 331 balance',
                          'Verifies PO quantity, GRN receipt, and invoice totals (3-Way Match)',
                          'Prevents duplicate GL entries across partial receipts and installments',
                        ]
                      : [
                          'Tự động bù trừ khoản tạm ứng NCC vào số phải trả AP 331 còn lại',
                          'Đối khớp 3 chiều tự động: Đơn mua PO – Phiếu nhập GRN – Hóa đơn',
                          'Khóa trùng lặp sổ cái khi nhập nhiều đợt hoặc thanh toán nhiều kỳ',
                        ]
                    ).map((line) => (
                      <li key={line} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </RevealBlock>

              {/* 03. FEFO Warehouse WMS & Excel Import (6 cols with 4:3 Photography) */}
              <RevealBlock className="lg:col-span-6 flex">
                <div className="group w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-7 flex flex-col justify-between space-y-5">
                  <div className="space-y-5">
                    <EditorialMediaFrame
                      src={nexoWmsImg}
                      alt={
                        isEn
                          ? 'Modern coffee and FMCG fulfillment warehouse with barcode FEFO batch scanning'
                          : 'Kho hàng FMCG và cà phê chuyên nghiệp quét mã vạch quản lý lô hạn sử dụng FEFO'
                      }
                      aspectClass="aspect-[4/3]"
                      fallbackLabel="FEFO Warehouse & Barcode Fulfillment"
                    />
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                          03. {isEn ? 'WMS FEFO & Bulk Excel Import' : 'Kho WMS FEFO & Nhập Excel Hàng loạt'}
                        </span>
                        <PackageCheck className="w-4 h-4 text-slate-400" />
                      </div>
                      <h3 className="font-display text-xl font-extrabold text-slate-950 dark:text-white">
                        {isEn
                          ? 'Batch expiry tracking, GS1-13 barcodes, multi-UOM, and instant Excel catalog upload.'
                          : 'Quản lý lô hạn dùng FEFO, mã vạch GS1-13, đa ĐVT và nhập danh mục Excel 1 chạm.'}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isEn
                          ? 'Import hundreds of SKUs, barcodes, and opening balances from Excel with instant validation. Track box-to-unit conversions, shelf zones, inter-warehouse transfers, and expiry alerts before write-offs happen.'
                          : 'Tải trực tiếp danh mục hàng trăm SKU, mã vạch GS1-13, quy đổi thùng/gói và tồn đầu kỳ từ file Excel có kiểm lỗi tự động. Theo dõi hạn sử dụng theo lô, điều chuyển liên kho 2 chiều và cảnh báo cận hạn trước khi phát sinh hủy hàng.'}
                      </p>
                    </div>
                  </div>
                </div>
              </RevealBlock>

              {/* 04. Chain POS, F&B & Field DMS (6 cols with 4:3 Photography) */}
              <RevealBlock delay={0.06} className="lg:col-span-6 flex">
                <div className="group w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-7 flex flex-col justify-between space-y-5">
                  <div className="space-y-5">
                    <EditorialMediaFrame
                      src={nexoPosImg}
                      alt={
                        isEn
                          ? 'Specialty coffee bar counter with sleek tablet POS terminal and customer display'
                          : 'Quầy cà phê và bán lẻ hiện đại sử dụng máy POS cảm ứng và màn hình hiển thị cho khách'
                      }
                      aspectClass="aspect-[4/3]"
                      fallbackLabel="Chain Retail POS, F&B KDS & Field DMS"
                    />
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                          04. {isEn ? 'Retail POS, F&B & Field DMS' : 'POS Chuỗi, F&B & DMS Thị trường'}
                        </span>
                        <Store className="w-4 h-4 text-slate-400" />
                      </div>
                      <h3 className="font-display text-xl font-extrabold text-slate-950 dark:text-white">
                        {isEn
                          ? '15-second counter checkout, F&B kitchen displays, and GPS dealer routes.'
                          : 'Bán hàng tại quầy 15 giây, màn hình bếp KDS và giám sát tuyến đại lý GPS.'}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isEn
                          ? 'Scan barcodes with any camera, display dynamic VietQR on a second customer screen, enforce blind shift closing, and connect field reps checking in at retail outlets directly to central warehouse stock.'
                          : 'Quét mã vạch bằng camera, hiển thị VietQR động trên màn hình khách, khóa kiểm kê ca mù chống thất thoát và kết nối trực tiếp nhân viên đi tuyến GPS, chụp ảnh trưng bày với kho tổng theo thời gian thực.'}
                      </p>
                    </div>
                  </div>
                </div>
              </RevealBlock>

              {/* 05. Role-Based Dashboards, HR Profiles & Org Chart (7 cols with 4:3 Photography) */}
              <RevealBlock className="lg:col-span-7 flex">
                <div className="group w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                    <div className="md:col-span-6 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        <Network className="w-4 h-4" />
                        <span>05. {isEn ? 'Roles, HR & Org Chart' : 'Phân quyền, Nhân sự & Org Chart'}</span>
                      </div>
                      <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                        {isEn
                          ? 'Dedicated role dashboards, clickable Org Chart, and everyday company apps.'
                          : 'Dashboard riêng theo vai trò, Sơ đồ tổ chức trực quan và bộ ứng dụng nội bộ đầy đủ.'}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isEn
                          ? 'Click any employee name anywhere in the platform to inspect their HR profile and live Org Chart reporting line. Every team member also has Leave, Discussions, Events, LMS Training, Wiki SOPs, SHA-256 E-Sign, and Multi-Tier Approvals built in.'
                          : 'Bấm vào tên nhân sự ở bất kỳ đâu để mở ngay Hồ sơ chi tiết và vị trí trên Sơ đồ tổ chức (Org Chart). Tích hợp sẵn các phân hệ dùng chung hằng ngày: Nghỉ phép, Thảo luận, Sự kiện, Học tập (LMS), Kho kiến thức (Wiki), Ký số SHA-256 và Phê duyệt.'}
                      </p>
                    </div>
                    <div className="md:col-span-6">
                      <EditorialMediaFrame
                        src={nexoOrgImg}
                        alt={
                          isEn
                            ? 'Leadership team reviewing organizational structure and quarterly performance'
                            : 'Đội ngũ lãnh đạo doanh nghiệp trao đổi kế hoạch vận hành và tài chính'
                        }
                        aspectClass="aspect-[4/3]"
                        fallbackLabel="Leadership & Organization Chart Governance"
                      />
                    </div>
                  </div>
                </div>
              </RevealBlock>

              {/* 06. Universal Direct Links, Excel & 10 Branded Portals (5 cols) */}
              <RevealBlock delay={0.06} className="lg:col-span-5 flex">
                <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 sm:p-8 flex flex-col justify-between space-y-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        06. {isEn ? 'Direct Links & 10 Portals' : 'Liên thông Link Trực tiếp & 10 Cổng Web'}
                      </span>
                      <Link2 className="w-4 h-4 text-slate-400" />
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                      {isEn
                        ? 'Open any order, ledger, or warehouse slip from anywhere — plus 10 client portals.'
                        : 'Mở thẳng chứng từ từ mọi màn hình theo phân quyền và 10 cổng khách hàng tự phục vụ.'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'No hunting through menus. Every SO, PO, AR 131, AP 331, warehouse slip, and journal reference opens directly in a slide-over record drawer if your role is authorized. Share 10 zero-install portals for online ordering, e-signing, bookings, and dealer restocks.'
                        : 'Không cần tìm kiếm vòng vo qua nhiều menu. Mọi mã SO, PO, công nợ 131/331, phiếu kho và bút toán đều bấm mở trực tiếp ngay tại chỗ nếu được cấp quyền. Kèm 10 cổng web thương hiệu riêng cho khách đặt hàng, ký báo giá, đặt lịch và đại lý đặt sỉ.'}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                      <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      {isEn ? 'Excel Import & Audit Export' : 'Nhập Excel & Xuất sổ kiểm toán'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-800 dark:text-slate-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      {isEn ? 'Decree 123 E-Invoicing' : 'Hóa đơn điện tử chuẩn NĐ123'}
                    </span>
                  </div>
                </div>
              </RevealBlock>

              {/* 07. Full-Width VinaOffice Digital Suite & NétViệt IME Spotlight (12 cols) */}
              <RevealBlock className="lg:col-span-12 flex">
                <div className="w-full rounded-2xl border border-teal-200/90 dark:border-teal-900/70 bg-white dark:bg-slate-900/90 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                  <div className="lg:col-span-6 space-y-3.5">
                    <div className="flex items-center gap-2 text-xs font-mono-num font-bold text-teal-700 dark:text-teal-400">
                      <FileText className="w-4 h-4" />
                      <span>
                        07.{' '}
                        {isEn
                          ? 'VinaOffice Digital Suite × NétViệt IME'
                          : 'Văn phòng số VinaOffice × Bộ gõ NétViệt'}
                      </span>
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                      {isEn
                        ? 'Full web office suite — Word, Excel, Slide, PDF OCR & Vietnamese IME synced directly with NEXO ERP.'
                        : 'Soạn thảo Word, Bảng tính Excel, Slide, PDF/OCR & Bộ gõ tiếng Việt NétViệt đồng bộ thẳng hệ thống ERP.'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Draft contracts, run spreadsheets, sign PDFs with SHA-256, and scan Vietnamese documents locally via OCR without switching apps. Pull live HR records and TT200 accounting entries straight from NEXO ERP into VinaOffice and sync finished documents back in one click.'
                        : 'Soạn thảo hợp đồng, làm bảng tính báo cáo, ký số PDF chuẩn SHA-256 và quét OCR Tiếng Việt tại máy mà không cần rời trình duyệt. Kéo trực tiếp dữ liệu Nhân sự, Bút toán Kế toán từ NEXO ERP sang VinaOffice và đồng bộ ngược tài liệu hoàn thiện chỉ với 1 chạm.'}
                    </p>
                  </div>

                  <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(isEn
                      ? [
                          {
                            icon: FileText,
                            title: 'Word · Excel · Slide',
                            desc: 'Native DOCX, XLSX & PPTX editing with Vietnamese office templates.',
                          },
                          {
                            icon: ShieldCheck,
                            title: 'PDF Studio · OCR · SHA-256',
                            desc: 'Merge, watermark, local Vietnamese OCR & tamper-evident e-signatures.',
                          },
                          {
                            icon: Link2,
                            title: 'Two-Way ERP Bridge',
                            desc: 'Sync HR rosters, accounting ledgers & confidential files automatically.',
                          },
                          {
                            icon: Keyboard,
                            title: 'Built-in NétViệt IME',
                            desc: 'Pure-client Telex/VNI/VIQR, 1-click spellcheck, macros & TCVN3 converter.',
                          },
                        ]
                      : [
                          {
                            icon: FileText,
                            title: 'Word · Excel · Slide thuần Web',
                            desc: 'Mở, chỉnh sửa và xuất file DOCX, XLSX, PPTX kèm kho biểu mẫu chuẩn Việt.',
                          },
                          {
                            icon: ShieldCheck,
                            title: 'PDF · OCR Tiếng Việt · Ký số',
                            desc: 'Gộp/tách/đóng dấu PDF, quét OCR chữ Việt tại máy & ký điện tử SHA-256.',
                          },
                          {
                            icon: Link2,
                            title: 'Đồng bộ ERP 2 chiều tức thì',
                            desc: 'Kéo danh sách nhân sự, sổ bút toán TT200 vào tài liệu & lưu ngược về ERP.',
                          },
                          {
                            icon: Keyboard,
                            title: 'Bộ gõ tiếng Việt NétViệt',
                            desc: 'Telex/VNI/VIQR thuần client, sửa chính tả 1 chạm, gõ tắt & chuyển mã nhanh.',
                          },
                        ]
                    ).map((card) => {
                      const CardIcon = card.icon;
                      return (
                        <div
                          key={card.title}
                          className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/60 p-3.5 space-y-1"
                        >
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                            <CardIcon className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                            <span>{card.title}</span>
                          </div>
                          <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                            {card.desc}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </RevealBlock>
            </div>
          </div>
        </section>

        {/* SECTION 2B: INDUSTRY BLUEPRINTS (INCLUDING VINAOFFICE), CONTROL TOWER & 14-DAY GO-LIVE */}
        <LandingGrowthUpgradeSections
          lang={activeLang}
          onSelectPlanAndScroll={handleSelectPlan}
          onTrialProvisioned={(info) => setProvisioningInfo(info)}
        />

        {/* SECTION 3: INTERACTIVE ROLE DASHBOARD EXPLORER & LIVE WORKSPACE PREVIEW */}
        <section
          id="phan-quyen"
          className="scroll-mt-24 py-16 lg:py-24 border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#090F1C]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
            {/* Part A: Interactive Role Cockpit Switcher */}
            <div className="space-y-8">
              <RevealBlock className="max-w-3xl space-y-3">
                <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Role-Based Experience' : 'Trải nghiệm Theo từng Phân quyền'}
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                  {isEn
                    ? 'Every role logs into a clear, focused cockpit built for their exact responsibilities.'
                    : 'Mỗi vị trí nhân sự đăng nhập vào đúng bàn làm việc trực quan theo quyền hạn được cấp.'}
                </h2>
              </RevealBlock>

              {/* Horizontal Clean Role Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                {ROLE_SHOWCASES.map((item) => {
                  const active = item.id === activeRole;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveRole(item.id)}
                      className={`whitespace-nowrap shrink-0 h-11 px-4 rounded-xl text-sm font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-950 dark:bg-indigo-600 text-white border-slate-950 dark:border-indigo-500'
                          : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                      }`}
                    >
                      {isEn ? item.roleEn : item.roleVi}
                    </button>
                  );
                })}
              </div>

              {/* Active Role Blueprint Card */}
              <motion.div
                key={activeRoleItem.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-[#FAFAFA] dark:bg-slate-900/80 p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                <div className="lg:col-span-5 space-y-4">
                  <div className="text-xs font-mono-num font-semibold text-indigo-600 dark:text-indigo-400">
                    {isEn ? activeRoleItem.scopeEn : activeRoleItem.scopeVi}
                  </div>
                  <h3 className="font-display text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-snug">
                    {isEn ? activeRoleItem.headlineEn : activeRoleItem.headlineVi}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-semibold text-slate-900 dark:text-white">
                      {isEn ? 'Built-in guardrail: ' : 'Cơ chế kiểm soát tự động: '}
                    </span>
                    {isEn ? activeRoleItem.guardrailEn : activeRoleItem.guardrailVi}
                  </p>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {isEn ? 'Core Screens on Login' : 'Màn hình chính khi đăng nhập'}
                    </div>
                    <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-200">
                      {(isEn ? activeRoleItem.modulesEn : activeRoleItem.modulesVi).map((m) => (
                        <li key={m} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
                          <span>{m}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="space-y-3">
                    <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {isEn ? 'Authorized 1-Click Direct Links' : 'Liên kết mở trực tiếp theo quyền'}
                    </div>
                    <ul className="space-y-2.5 text-sm text-slate-800 dark:text-slate-200">
                      {(isEn ? activeRoleItem.directLinksEn : activeRoleItem.directLinksVi).map((dl) => (
                        <li
                          key={dl}
                          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm font-medium"
                        >
                          <span>{dl}</span>
                          <ArrowUpRight className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Part B: Interactive 8-Pillar Live Workspace Preview */}
            <div id="trai-nghiem" className="scroll-mt-24 pt-8 border-t border-slate-200 dark:border-slate-800 space-y-8">
              <RevealBlock className="max-w-3xl space-y-2.5">
                <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Interactive Workspace Preview' : 'Xem trước Giao diện Điều hành'}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                  {isEn
                    ? 'Inspect live-modeled NEXO & VinaOffice screens across all 8 operational pillars.'
                    : 'Trải nghiệm nhanh bố cục 8 trụ cột vận hành (gồm VinaOffice) trước khi khởi tạo bản dùng thử.'}
                </h2>
              </RevealBlock>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 4 cols: Pillar Selector Rail */}
                <div className="lg:col-span-4 space-y-2">
                  {PILLAR_ITEMS.map((pillar) => {
                    const active = pillar.id === activeSuite;
                    return (
                      <button
                        key={pillar.id}
                        type="button"
                        onClick={() => setActiveSuite(pillar.id)}
                        className={`w-full text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                          active
                            ? 'border-slate-950 bg-slate-950 text-white dark:border-indigo-500 dark:bg-indigo-600'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm font-bold">
                            {isEn ? pillar.labelEn : pillar.labelVi}
                          </span>
                          <span
                            className={`font-mono-num text-xs font-semibold ${
                              active ? 'text-indigo-200' : 'text-slate-400'
                            }`}
                          >
                            {pillar.code}
                          </span>
                        </div>
                        {active && (
                          <p className="mt-1.5 text-xs text-slate-300 dark:text-indigo-100 leading-relaxed">
                            {isEn ? pillar.summaryEn : pillar.summaryVi}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Right 8 cols: Interactive Workspace Frame */}
                <div className="lg:col-span-8 space-y-4">
                  <motion.div
                    key={activeSuite}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25 }}
                  >
                    <Suspense
                      fallback={
                        <div className="h-[360px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-center text-sm text-slate-500">
                          <Loader2 className="w-5 h-5 animate-spin mr-2" />
                          {isEn ? 'Loading workspace preview...' : 'Đang tải giao diện mẫu...'}
                        </div>
                      }
                    >
                      <LazyKovaSuiteLivePreview suite={activeSuite} lang={activeLang} />
                    </Suspense>
                  </motion.div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {(isEn ? activePillar.highlightsEn : activePillar.highlightsVi).map((h) => (
                      <div
                        key={h}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FAFAFA] dark:bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: QUANTIFIED PROOF, TRANSPARENT PRICING & FAQ */}
        <section
          id="bang-gia"
          className="scroll-mt-24 py-16 lg:py-24 border-b border-slate-200/80 dark:border-slate-800/80 bg-[#FAFAFA] dark:bg-[#070B14]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20">
            {/* Attributable Customer Outcomes */}
            <div className="space-y-8">
              <RevealBlock className="max-w-2xl space-y-2.5">
                <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Measurable Operational Proof' : 'Hiệu quả Đo lường Thực tế'}
                </div>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                  {isEn
                    ? 'Discipline from counter and warehouse all the way to financial close.'
                    : 'Kỷ luật vận hành xuyên suốt từ cửa hàng, kho bãi đến chốt sổ kế toán.'}
                </h2>
              </RevealBlock>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {caseStudies.map((cs, idx) => (
                  <RevealBlock key={idx} delay={idx * 0.06} className="flex">
                    <div className="w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/90 p-6 flex flex-col justify-between space-y-5">
                      <div className="space-y-3">
                        <div className="font-display font-mono-num tabular-nums text-xl font-extrabold text-indigo-600 dark:text-indigo-400">
                          {cs.metric}
                        </div>
                        <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {cs.metricNote}
                        </div>
                        <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed pt-1">
                          “{'quote' in cs ? cs.quote : cs.summary}”
                        </p>
                      </div>
                      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs space-y-0.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {'author' in cs ? cs.author : `${cs.person} — ${cs.role}`}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400">
                          {'company' in cs ? cs.company : cs.segment}
                        </div>
                      </div>
                    </div>
                  </RevealBlock>
                ))}
              </div>
            </div>

            {/* Transparent Pricing & Team Size ROI Estimator */}
            <div className="space-y-8">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
                <div className="max-w-2xl space-y-2.5">
                  <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                    {isEn ? 'Transparent All-Inclusive Pricing' : 'Bảng giá Minh bạch · Không phí ẩn'}
                  </div>
                  <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white [text-wrap:balance]">
                    {isEn
                      ? 'Replace disconnected software subscriptions with one predictable NEXO plan.'
                      : 'Thay thế nhiều phần mềm rời rạc bằng một gói NEXO trọn gói rõ ràng.'}
                  </h2>
                </div>

                <div className="inline-flex p-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs self-start lg:self-end">
                  <button
                    type="button"
                    onClick={() => setBillingCycle('monthly')}
                    className={`px-4 py-2 rounded-lg font-semibold cursor-pointer transition-colors ${
                      billingCycle === 'monthly'
                        ? 'bg-slate-950 dark:bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {isEn ? 'Monthly' : 'Thanh toán Tháng'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle('annual')}
                    className={`px-4 py-2 rounded-lg font-semibold cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                      billingCycle === 'annual'
                        ? 'bg-slate-950 dark:bg-indigo-600 text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <span>{isEn ? 'Annual' : 'Thanh toán Năm'}</span>
                    <span className="font-mono-num text-emerald-400">-20%</span>
                  </button>
                </div>
              </div>

              {/* Team Size ROI Estimator Bar */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-6 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                      {isEn ? 'Your team size' : 'Quy mô nhân sự sử dụng hệ thống'}
                    </span>
                    <span className="font-mono-num text-indigo-600 dark:text-indigo-400 text-sm">
                      {teamSize} {isEn ? 'users' : 'người dùng'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    step={5}
                    value={teamSize}
                    onChange={(e) => setTeamSize(Number(e.target.value))}
                    aria-label={isEn ? 'Team size' : 'Quy mô nhân sự'}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono-num text-[11px] text-slate-400">
                    <span>5</span>
                    <span>25</span>
                    <span>50</span>
                    <span>100+</span>
                  </div>
                </div>

                <div className="lg:col-span-6 grid grid-cols-3 gap-3 lg:border-l lg:border-slate-200 dark:lg:border-slate-800 lg:pl-6 text-xs">
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {isEn ? 'Recommended' : 'Gói đề xuất'}
                    </div>
                    <div className="font-display font-bold text-slate-950 dark:text-white text-sm sm:text-base mt-0.5">
                      {estimator.tierName}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {isEn ? 'Cost / user' : 'Bình quân / người'}
                    </div>
                    <div className="font-display font-mono-num tabular-nums font-bold text-indigo-600 dark:text-indigo-400 text-sm sm:text-base mt-0.5">
                      {formatPrice(estimator.perUser)}
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-500 dark:text-slate-400">
                      {isEn ? 'Est. savings/mo' : 'Tiết kiệm / tháng'}
                    </div>
                    <div className="font-display font-mono-num tabular-nums font-bold text-emerald-600 dark:text-emerald-400 text-sm sm:text-base mt-0.5">
                      ~{formatPrice(estimator.savings)}
                    </div>
                  </div>
                </div>
              </div>

              {/* 3 Pricing Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
                {pricingTiers.map((tier, idx) => {
                  const price =
                    billingCycle === 'annual' ? tier.annualMonthlyPriceVnd : tier.monthlyPriceVnd;
                  const isFeatured = Boolean(tier.highlighted);
                  return (
                    <RevealBlock key={tier.id} delay={idx * 0.06} className="flex">
                      <div
                        className={`w-full rounded-2xl border p-6 sm:p-7 flex flex-col justify-between space-y-6 ${
                          isFeatured
                            ? 'border-slate-950 bg-[#0B1220] text-white shadow-xl'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-950 dark:text-white'
                        }`}
                      >
                        <div className="space-y-5">
                          <div className="flex items-baseline justify-between gap-2">
                            <h3 className="font-display text-xl font-extrabold">{tier.name}</h3>
                            <span
                              className={`text-xs font-semibold ${
                                isFeatured
                                  ? 'text-indigo-300'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {'badge' in tier
                                ? tier.badge
                                : tier.highlighted
                                  ? 'Most Popular'
                                  : tier.id === 'enterprise'
                                    ? 'Dedicated'
                                    : 'Core Cloud'}
                            </span>
                          </div>

                          <p
                            className={`text-sm leading-relaxed ${
                              isFeatured ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {tier.tagline}
                          </p>

                          <div
                            className={`pt-4 border-t ${
                              isFeatured
                                ? 'border-slate-800'
                                : 'border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            <div className="flex items-baseline gap-1.5">
                              <span className="font-display font-mono-num tabular-nums text-3xl sm:text-4xl font-extrabold">
                                {formatPrice(price)}
                              </span>
                              <span
                                className={`text-xs ${
                                  isFeatured ? 'text-slate-400' : 'text-slate-500'
                                }`}
                              >
                                /{isEn ? 'month' : 'tháng'}
                              </span>
                            </div>
                            <div
                              className={`text-xs mt-1.5 ${
                                isFeatured ? 'text-slate-400' : 'text-slate-500'
                              }`}
                            >
                              {'userRange' in tier
                                ? tier.userRange
                                : `${tier.userLimit} · ${tier.branchLimit}`}
                            </div>
                          </div>

                          <ul className="space-y-2.5 pt-1">
                            {tier.features.map((feat) => (
                              <li key={feat} className="flex items-start gap-2.5 text-sm">
                                <Check
                                  className={`w-4 h-4 shrink-0 mt-0.5 ${
                                    isFeatured
                                      ? 'text-emerald-400'
                                      : 'text-indigo-600 dark:text-indigo-400'
                                  }`}
                                />
                                <span
                                  className={
                                    isFeatured
                                      ? 'text-slate-200'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }
                                >
                                  {feat}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleSelectPlan(
                              tier.id as PlanId,
                              tier.id === 'enterprise' ? 'tailored' : 'saas'
                            )
                          }
                          className={`w-full h-11 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                            isFeatured
                              ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                              : 'bg-slate-950 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white'
                          }`}
                        >
                          <span>{'cta' in tier ? tier.cta : tier.ctaLabel}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </RevealBlock>
                  );
                })}
              </div>
            </div>

            {/* Concise Implementation FAQ */}
            <div
              id="hoi-dap"
              className="scroll-mt-24 pt-12 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
            >
              <div className="lg:col-span-4 space-y-2.5">
                <div className="text-xs font-semibold tracking-wide text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Questions & Answers' : 'Câu hỏi Thường gặp'}
                </div>
                <h3 className="font-display text-2xl font-extrabold text-slate-950 dark:text-white">
                  {isEn ? 'Implementation & accounting clarity' : 'Rõ ràng trước khi triển khai'}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {isEn
                    ? 'Need an architectural walkthrough for your finance or operations team? Write to sales@nexoerp.asia.'
                    : 'Cần buổi trình bày chi tiết cho Ban Giám đốc hoặc Kế toán trưởng? Liên hệ trực tiếp sales@nexoerp.asia.'}
                </p>
              </div>

              <div className="lg:col-span-8 divide-y divide-slate-200 dark:divide-slate-800 border-y border-slate-200 dark:border-slate-800">
                {faqItems.map((item, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={item.q} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                        className="w-full flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <span className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                          {item.q}
                        </span>
                        <ChevronDown
                          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                            isOpen ? 'rotate-180 text-indigo-600 dark:text-indigo-400' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <motion.p
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.2 }}
                          className="mt-2.5 text-sm text-slate-600 dark:text-slate-400 leading-relaxed pr-6"
                        >
                          {item.a}
                        </motion.p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: MINIMALIST 14-DAY TRIAL STUDIO */}
        <section id="dang-ky" className="scroll-mt-24 py-16 lg:py-24 bg-[#070B14] text-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl border border-slate-800 bg-slate-900/70 p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6 space-y-4">
                <div className="text-xs font-mono-num font-semibold text-indigo-400">
                  {isEn ? 'NEXOERP.ASIA · 14-DAY TRIAL WORKSPACE' : 'NEXOERP.ASIA · BẢN DÙNG THỬ 14 NGÀY'}
                </div>
                <h2 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight leading-tight [text-wrap:balance]">
                  {isEn
                    ? 'Launch your complete NEXO workspace in 30 seconds.'
                    : 'Khởi tạo không gian dùng thử NEXO đầy đủ dữ liệu mẫu sau 30 giây.'}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Enter your work email to provision an isolated 14-day workspace with role dashboards, sample SKUs, FEFO stock, O2C/P2P deposits, and TT200 ledgers ready to test.'
                    : 'Nhập email công việc để nhận ngay hệ thống dùng thử 14 ngày kèm đầy đủ dashboard phân quyền, danh mục sản phẩm mẫu, kho FEFO, quy trình cọc O2C/P2P và sổ kế toán TT200.'}
                </p>
                <div className="flex items-center gap-3 pt-1 text-xs text-slate-400">
                  <Building2 className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>
                    {isEn
                      ? 'Supports Cloud SaaS or Dedicated On-Premise deployment'
                      : 'Hỗ trợ triển khai Cloud SaaS hoặc Máy chủ riêng (Dedicated / On-Prem)'}
                  </span>
                </div>
              </div>

              <form onSubmit={handleSubmitTrial} className="lg:col-span-6 space-y-3">
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedDeployment('saas')}
                    className={`h-10 rounded-xl border font-semibold cursor-pointer transition-colors ${
                      selectedDeployment === 'saas'
                        ? 'border-indigo-500 bg-indigo-600/20 text-white'
                        : 'border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    NEXO Cloud
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDeployment('tailored')}
                    className={`h-10 rounded-xl border font-semibold cursor-pointer transition-colors ${
                      selectedDeployment === 'tailored'
                        ? 'border-emerald-500 bg-emerald-600/20 text-white'
                        : 'border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Dedicated / On-Prem
                  </button>
                </div>

                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      isEn ? 'Work email (e.g. ceo@company.com)' : 'Email công việc (VD: ceo@congty.vn)'
                    }
                    className="w-full h-11 pl-10 pr-4 rounded-xl border border-slate-700 bg-slate-950 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setShowOptionalDetails((v) => !v)}
                  className="text-xs font-medium text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  {showOptionalDetails
                    ? isEn
                      ? '− Hide optional company details'
                      : '− Ẩn thông tin bổ sung'
                    : isEn
                      ? '+ Add company name, phone, or notes (optional)'
                      : '+ Bổ sung tên công ty, SĐT hoặc yêu cầu riêng (không bắt buộc)'}
                </button>

                {showOptionalDetails && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <input
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isEn ? 'Full name' : 'Họ và tên'}
                      className="h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder={isEn ? 'Phone / Zalo' : 'Số điện thoại / Zalo'}
                      className="h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
                    />
                    <input
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder={isEn ? 'Company name' : 'Tên doanh nghiệp / chuỗi'}
                      className="h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 sm:col-span-2"
                    />
                    <input
                      value={needs}
                      onChange={(e) => setNeeds(e.target.value)}
                      placeholder={
                        isEn ? 'Priority modules or integrations' : 'Phân hệ hoặc tích hợp ưu tiên'
                      }
                      className="h-10 rounded-xl border border-slate-700 bg-slate-950 px-3 text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 sm:col-span-2"
                    />
                  </div>
                )}

                {submitError && <div className="text-xs text-rose-400">{submitError}</div>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <span>
                        {isEn
                          ? `Provision ${selectedPlan.toUpperCase()} 14-Day Trial`
                          : `Khởi tạo bản dùng thử ${selectedPlan.toUpperCase()} 14 ngày`}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET ARCHITECTURAL FOOTER */}
      <footer className="bg-[#050810] text-slate-400 border-t border-slate-900 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
          <div className="flex flex-col sm:flex-row items-center gap-4">
            <NexoBrandMark size="sm" tone="dark" />
            <span className="text-slate-500">
              {isEn
                ? 'Unified ERP for Retail, Distribution & Finance'
                : 'Nền tảng ERP Hợp nhất cho Bán lẻ, Phân phối & Tài chính'}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            {onOpenWiki && (
              <button
                type="button"
                onClick={onOpenWiki}
                className="hover:text-white transition-colors cursor-pointer"
              >
                {isEn ? 'Docs (Wiki)' : 'Tài liệu (Wiki)'}
              </button>
            )}
            {onOpenLegal && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isEn ? 'Terms' : 'Điều khoản'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  {isEn ? 'Privacy' : 'Bảo mật'}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenLegal('sla')}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  SLA 99.95%
                </button>
              </>
            )}
            <a
              href="mailto:sales@nexoerp.asia"
              className="hover:text-white font-mono-num transition-colors"
            >
              sales@nexoerp.asia
            </a>
            <button
              type="button"
              onClick={() => handleSwitchLang(isEn ? 'vi' : 'en')}
              className="text-indigo-400 hover:text-indigo-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isEn ? 'Tiếng Việt' : 'English'}</span>
            </button>
            {onToggleTheme && (
              <button
                type="button"
                onClick={onToggleTheme}
                className="hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? (isEn ? 'Light' : 'Sáng') : isEn ? 'Dark' : 'Tối'}</span>
              </button>
            )}
            <span className="font-mono tabular-nums text-slate-400">
              {isEn ? 'Version' : 'Phiên bản'} v{APP_VERSION_INFO.version} (Build #{APP_VERSION_INFO.buildNumber})
            </span>
            <span className="text-slate-500">© 2026 NEXO · nexoerp.asia</span>
          </div>
        </div>
      </footer>

      {showBackToTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label={isEn ? 'Back to top' : 'Lên đầu trang'}
          title={isEn ? 'Back to top' : 'Lên đầu trang'}
          className="fixed bottom-5 right-5 z-40 h-10 w-10 rounded-xl border border-slate-300/90 dark:border-slate-700 bg-white/95 dark:bg-slate-900/95 text-slate-700 dark:text-slate-200 shadow-lg hover:border-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center justify-center transition-colors cursor-pointer backdrop-blur-sm"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      <TrialSandboxProvisioningModal
        info={provisioningInfo}
        lang={activeLang}
        isAuthenticated={isAuthenticated}
        onClose={() => setProvisioningInfo(null)}
        onEnterWorkspace={() => {
          if (isAuthenticated && onBackToApp) {
            onBackToApp();
          } else {
            onOpenLogin();
          }
        }}
      />
    </div>
  );
};

export default KovaProductLandingPage;
