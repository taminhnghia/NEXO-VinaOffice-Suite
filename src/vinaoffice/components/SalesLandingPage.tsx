import React, { useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Calculator,
  Check,
  ChevronDown,
  Cloud,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Gift,
  GraduationCap,
  Headphones,
  Home,
  Layers,
  LayoutGrid,
  Loader2,
  Lock,
  LogIn,
  Mail,
  Menu,
  MessageSquare,
  Minus,
  Moon,
  PenTool,
  Phone,
  Presentation,
  QrCode,
  Scale,
  ScanLine,
  Send,
  ShieldCheck,
  Stamp,
  Sun,
  User,
  Users,
  Video,
  Workflow,
  X,
} from 'lucide-react';
import type { AppLanguage, CmsConfigData } from '../types';
import { BRAND_LOGO_URL } from '../constants/branding';
import { PWAInstallButton } from './PwaWidgets';
import { VinaBottomNavBar } from './VinaBottomNavBar';
import { copyTextReliably } from '../utils/licenseTrialEngine';
import {
  ALL_UTILITIES,
  OfficeUtilitiesDirectory,
  type UnifiedOfficeToolId,
  type UtilityCategoryKey,
} from './OfficeUtilitiesDirectory';
import heroBoardroomImg from '../assets/images/vina_sales_hero_1797106056996.jpg';
import tplProfileImg from '../assets/images/vina_template_profile_1797106058013.jpg';
import tplFinanceDeskImg from '../assets/images/vina_template_finance_1797106056958.jpg';
import salesTeamImg from '../assets/images/sales_team_collab_1796910597246.jpg';
import tplStrategyImg from '../assets/images/tpl_strategy_meeting_1796908545732.jpg';
import salesMobileImg from '../assets/images/sales_mobile_office_1796910597641.jpg';
import tplExecutiveImg from '../assets/images/tpl_executive_report_1796908543847.jpg';
import tplFinanceAnalyticsImg from '../assets/images/tpl_finance_analytics_1796908543231.jpg';
import tplTechRoadmapImg from '../assets/images/tpl_tech_roadmap_1796908540004.jpg';
import skylineImg from '../assets/images/slide_vietnam_skyline_1796829448419.jpg';

interface SalesLandingPageProps {
  lang: AppLanguage;
  onChangeLang: (lang: AppLanguage) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  cmsConfig: CmsConfigData;
  initialTrialEmail?: string;
  isSignedIn?: boolean;
  userDisplayName?: string;
  userPhotoUrl?: string;
  onStartTrial: (email: string, templateId?: string) => void;
  onGoogleSignIn: () => Promise<{ ok: boolean; error?: string }>;
  onMemberEmailLogin: (email: string) => void;
  onEnterWorkspace: () => void;
  onLaunchUtility?: (toolId: UnifiedOfficeToolId) => void;
  onPrefetchUtility?: (toolId: UnifiedOfficeToolId) => void;
  disabledToolIds?: string[];
  onSubmitTicket: (
    subject: string,
    message: string,
    priority: 'normal' | 'high' | 'urgent'
  ) => Promise<void>;
}

type ModuleTabId =
  | 'doc'
  | 'sheet'
  | 'slide'
  | 'social'
  | 'pdf'
  | 'flow'
  | 'hub'
  | 'data'
  | 'drive';

type RoleTabId = 'hr' | 'finance' | 'legal' | 'team' | 'student';
type PlanCode = 'student_free' | 'basic' | 'pro' | 'enterprise';

function formatVnd(amount: number, isEn: boolean): string {
  if (amount <= 0) return isEn ? '0 VND' : '0 đ';
  return isEn
    ? `${Math.round(amount).toLocaleString('en-US')} VND`
    : `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

function EditorialImage({
  src,
  alt,
  className = '',
}: {
  src: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-medium px-4 text-center ${className}`}
      >
        <span>{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export const SalesLandingPage: React.FC<SalesLandingPageProps> = ({
  lang,
  onChangeLang,
  darkMode,
  onToggleDarkMode,
  cmsConfig,
  initialTrialEmail = '',
  isSignedIn = false,
  userDisplayName = '',
  userPhotoUrl = '',
  onStartTrial,
  onGoogleSignIn,
  onMemberEmailLogin,
  onEnterWorkspace,
  onLaunchUtility,
  onPrefetchUtility,
  disabledToolIds = [],
  onSubmitTicket,
}) => {
  const isEn = lang === 'en';
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [utilitiesSubMenuOpen, setUtilitiesSubMenuOpen] = useState(false);
  const [landingUtilCategory, setLandingUtilCategory] = useState<UtilityCategoryKey>('featured');
  const [activeMobileTab, setActiveMobileTab] = useState<
    'home' | 'products' | 'pricing' | 'account'
  >('home');
  const [activeModule, setActiveModule] = useState<ModuleTabId>('doc');
  const [activeRole, setActiveRole] = useState<RoleTabId>('hr');
  const [billingCycle, setBillingCycle] = useState<'monthly' | '3m' | '6m' | 'annual'>('annual');
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [copiedShareLink, setCopiedShareLink] = useState(false);

  const visibleUtilityCount = useMemo(() => {
    if (!disabledToolIds || disabledToolIds.length === 0) return ALL_UTILITIES.length;
    const blocked = new Set(disabledToolIds);
    return ALL_UTILITIES.filter((u) => !blocked.has(u.id)).length;
  }, [disabledToolIds]);

  const featuredSubMenuTools = useMemo(() => {
    const blocked = new Set(disabledToolIds || []);
    return ALL_UTILITIES.filter((u) => u.featured && !blocked.has(u.id)).slice(0, 8);
  }, [disabledToolIds]);

  const handleOpenLandingUtility = (toolId: UnifiedOfficeToolId) => {
    setUtilitiesSubMenuOpen(false);
    setMobileNavOpen(false);
    if (onLaunchUtility) {
      onLaunchUtility(toolId);
    } else {
      onEnterWorkspace();
    }
  };

  const handleSelectSubMenuCategory = (cat: UtilityCategoryKey) => {
    setLandingUtilCategory(cat);
    setUtilitiesSubMenuOpen(false);
    scrollToSection('utilities');
  };

  // Interactive ROI Calculator State
  const [roiTeamSeats, setRoiTeamSeats] = useState<number>(35);

  // 1-Tap Email Trial State
  const [heroEmail, setHeroEmail] = useState(initialTrialEmail);
  const [heroEmailError, setHeroEmailError] = useState('');
  const [trialModalOpen, setTrialModalOpen] = useState(false);
  const [trialModalEmail, setTrialModalEmail] = useState(initialTrialEmail);
  const [trialModalError, setTrialModalError] = useState('');
  const [pendingTemplateId, setPendingTemplateId] = useState<string | undefined>(undefined);

  // Returning / Registered Member Sign-In Modal State
  const [memberLoginOpen, setMemberLoginOpen] = useState(false);
  const [memberEmail, setMemberEmail] = useState(initialTrialEmail);
  const [memberEmailError, setMemberEmailError] = useState('');
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const [googleSignInError, setGoogleSignInError] = useState('');

  // Consultation / VAT Quote Form State
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState(initialTrialEmail);
  const [contactCompany, setContactCompany] = useState('');
  const [contactPlan, setContactPlan] = useState<PlanCode>('pro');
  const [contactNote, setContactNote] = useState('');
  const [submittingLead, setSubmittingLead] = useState(false);
  const [leadSubmitted, setLeadSubmitted] = useState(false);
  const [leadError, setLeadError] = useState('');

  const discountRatio = useMemo(() => {
    const annualPct = Math.max(0, Math.min(50, cmsConfig.annualDiscountPct || 20));
    if (billingCycle === 'annual') return 1 - annualPct / 100;
    if (billingCycle === '6m') return 0.9;
    if (billingCycle === '3m') return 0.95;
    return 1;
  }, [billingCycle, cmsConfig.annualDiscountPct]);

  const billingMonths = useMemo(() => {
    if (billingCycle === 'annual') return 12;
    if (billingCycle === '6m') return 6;
    if (billingCycle === '3m') return 3;
    return 1;
  }, [billingCycle]);

  const billingCycleLabel = useMemo(() => {
    if (billingCycle === 'annual') return isEn ? '12 months' : '12 tháng';
    if (billingCycle === '6m') return isEn ? '6 months' : '6 tháng';
    if (billingCycle === '3m') return isEn ? '3 months' : '3 tháng';
    return isEn ? '1 month' : '1 tháng';
  }, [billingCycle, isEn]);

  // Pricing synchronized live with Admin CMS
  const proPriceEffective = Math.round((cmsConfig.proPriceMonthly || 99000) * discountRatio);
  const basicPriceEffective = Math.round((cmsConfig.basicPriceMonthly || 19000) * discountRatio);
  const entPriceEffective = Math.round((cmsConfig.enterprisePriceMonthly || 249000) * discountRatio);
  const studentPriceEffective = Math.max(0, Math.round(cmsConfig.studentPriceMonthly || 0));

  // ROI Calculator vs fragmented foreign office + PDF + e-sign + chat tools (~540,000 VND/seat/month)
  const roiMetrics = useMemo(() => {
    const legacyPerSeatMonth = 540000;
    const vinaPerSeatMonth = Math.round((cmsConfig.proPriceMonthly || 99000) * 0.8);
    const legacyAnnual = legacyPerSeatMonth * roiTeamSeats * 12;
    const vinaAnnual = vinaPerSeatMonth * roiTeamSeats * 12;
    const annualSavings = Math.max(0, legacyAnnual - vinaAnnual);
    const savingsPct = Math.round((annualSavings / Math.max(1, legacyAnnual)) * 100);
    const hoursSavedMonthly = roiTeamSeats * 14;
    return {
      legacyAnnual,
      vinaAnnual,
      annualSavings,
      savingsPct,
      hoursSavedMonthly,
    };
  }, [roiTeamSeats, cmsConfig.proPriceMonthly]);

  const scrollToSection = (sectionId: string) => {
    setMobileNavOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const requestOneTapTrial = (templateId?: string) => {
    if (isSignedIn) {
      if (templateId) {
        onStartTrial(initialTrialEmail || 'member@vinaoffice.vn', templateId);
      } else {
        onEnterWorkspace();
      }
      return;
    }
    const candidate = heroEmail.trim() || trialModalEmail.trim() || initialTrialEmail.trim();
    if (candidate && isValidEmail(candidate)) {
      onStartTrial(candidate, templateId);
      return;
    }
    setPendingTemplateId(templateId);
    setTrialModalError('');
    setTrialModalOpen(true);
  };

  const openMemberLoginModal = () => {
    if (isSignedIn) {
      onEnterWorkspace();
      return;
    }
    setTrialModalOpen(false);
    setMobileNavOpen(false);
    setMemberEmailError('');
    setGoogleSignInError('');
    setMemberLoginOpen(true);
  };

  const handleHeroTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSignedIn) {
      onEnterWorkspace();
      return;
    }
    const cleaned = heroEmail.trim();
    if (!isValidEmail(cleaned)) {
      setHeroEmailError(
        isEn
          ? 'Please enter a valid email address (e.g. name@company.vn).'
          : 'Vui lòng nhập email hợp lệ (ví dụ: ten@congty.vn).'
      );
      return;
    }
    setHeroEmailError('');
    onStartTrial(cleaned);
  };

  const handleModalTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trialModalEmail.trim();
    if (!isValidEmail(cleaned)) {
      setTrialModalError(
        isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập địa chỉ email hợp lệ.'
      );
      return;
    }
    setTrialModalError('');
    setTrialModalOpen(false);
    onStartTrial(cleaned, pendingTemplateId);
    setPendingTemplateId(undefined);
  };

  const handleMemberEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = memberEmail.trim();
    if (!isValidEmail(cleaned)) {
      setMemberEmailError(
        isEn
          ? 'Please enter the email address you previously registered.'
          : 'Vui lòng nhập đúng địa chỉ email đã đăng ký trước đó.'
      );
      return;
    }
    setMemberEmailError('');
    setMemberLoginOpen(false);
    onMemberEmailLogin(cleaned);
  };

  const handleGoogleSignInClick = async () => {
    setGoogleSignInError('');
    setGoogleSigningIn(true);
    try {
      const res = await onGoogleSignIn();
      if (res.ok) {
        setMemberLoginOpen(false);
      } else if (res.error) {
        setGoogleSignInError(res.error);
      }
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const handleCopyShareLink = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : 'https://vinaoffice.vn';
    const ok = await copyTextReliably(url);
    if (ok) {
      setCopiedShareLink(true);
      window.setTimeout(() => setCopiedShareLink(false), 2400);
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) {
      setLeadError(
        isEn
          ? 'Please enter your name and phone number.'
          : 'Vui lòng nhập họ tên và số điện thoại liên hệ.'
      );
      return;
    }
    setLeadError('');
    setSubmittingLead(true);
    try {
      const subject = `[Tư vấn & Báo giá ${contactPlan.toUpperCase()}] ${contactCompany.trim() || contactName.trim()}`;
      const message = [
        `Họ tên: ${contactName.trim()}`,
        `Điện thoại: ${contactPhone.trim()}`,
        `Email: ${contactEmail.trim() || 'Chưa cung cấp'}`,
        `Đơn vị / Công ty: ${contactCompany.trim() || 'Cá nhân'}`,
        `Gói quan tâm: ${contactPlan} (${billingCycleLabel})`,
        `Quy mô ước tính: ${roiTeamSeats} nhân sự`,
        `Nhu cầu chi tiết: ${contactNote.trim() || 'Cần tư vấn triển khai & xuất hóa đơn VAT'}`,
      ].join('\n');
      await onSubmitTicket(subject, message, contactPlan === 'enterprise' ? 'high' : 'normal');
      setLeadSubmitted(true);
      setContactNote('');
    } catch {
      setLeadError(
        isEn
          ? 'Could not send request right now. Please try again.'
          : 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại.'
      );
    } finally {
      setSubmittingLead(false);
    }
  };

  // All 9 core ecosystems with real capabilities implemented in VinaOffice AI
  const modulesData: Record<
    ModuleTabId,
    {
      id: ModuleTabId;
      shortName: string;
      eyebrow: string;
      title: string;
      summary: string;
      icon: React.ComponentType<{ className?: string }>;
      image: string;
      imageCaption: string;
      metrics: Array<{ label: string; value: string }>;
      features: Array<{ title: string; detail: string }>;
      templateId?: string;
      ctaLabel: string;
    }
  > = {
    doc: {
      id: 'doc',
      shortName: 'VinaDoc',
      eyebrow: isEn ? '01 · WORD & DECREE 30' : '01 · SOẠN THẢO CHUẨN NGHỊ ĐỊNH 30',
      title: isEn
        ? 'Decree 30 administrative documents, legal contract radar & bilingual AI studio'
        : 'Văn bản hành chính chuẩn Nghị định 30, Radar Pháp lý & Đọc giọng Studio AI',
      summary: isEn
        ? 'Draft official dispatches, bilingual contracts, and SOP manuals with automated Decree 30/2020 margins, 2-column redline comparison, legal risk audit, and real-time voice-to-text dictation.'
        : 'Soạn công văn, tờ trình, quyết định và hợp đồng thương mại tự động căn lề chuẩn Nghị định 30/2020/NĐ-CP. Tích hợp Radar rà soát rủi ro pháp lý, so sánh 2 phiên bản Redline, đọc số tiền thành chữ song ngữ và đọc văn bản bằng giọng Studio AI.',
      icon: FileText,
      image: tplExecutiveImg,
      imageCaption: isEn
        ? 'Standard Decree 30 header, Times New Roman 13-14pt, and one-click DOCX/PDF export.'
        : 'Tự động căn Quốc hiệu, tiêu ngữ, phông Times New Roman và xuất .DOCX / PDF chuẩn in.',
      metrics: [
        { label: isEn ? 'Formatting speed' : 'Tốc độ chuẩn hóa NĐ30', value: isEn ? '1-click' : '1 chạm' },
        { label: isEn ? 'Compatibility' : 'Định dạng tương thích', value: '.DOCX · PDF' },
        { label: isEn ? 'Legal checks' : 'Tiêu chí Radar Pháp lý', value: isEn ? '18+ checks' : '18+ mục' },
      ],
      features: [
        {
          title: isEn ? '1-Click Decree 30/2020 Formatting' : 'Chuẩn hóa Nghị định 30/2020 tự động',
          detail: isEn
            ? 'Automatic top/bottom/left/right margins, national motto table, document numbering, and signature block.'
            : 'Tự động dựng bảng Quốc hiệu, số ký hiệu, căn lề 2-2-3-1.5cm và khung nơi nhận – chữ ký đúng quy định.',
        },
        {
          title: isEn ? 'Contract Legal Radar & 2-Column Redline' : 'Radar Pháp lý & So sánh Redline 2 cột',
          detail: isEn
            ? 'Flags one-sided penalty clauses, missing jurisdiction, or payment gaps and compares two revisions side by side.'
            : 'Chỉ điểm điều khoản phạt bất lợi, thiếu điều khoản bất khả kháng và đối chiếu từng dòng khác biệt giữa 2 bản hợp đồng.',
        },
        {
          title: isEn ? 'Studio AI Reader & Voice Dictation' : 'Giọng đọc Studio AI & Nói viết thành chữ',
          detail: isEn
            ? 'Proofread long documents by listening or dictate meeting drafts directly in Vietnamese and English.'
            : 'Nghe soát lỗi chính tả bằng giọng đọc tự nhiên hoặc đọc bằng micro để tự động chuyển thành văn bản.',
        },
        {
          title: isEn ? 'Live Sync from VinaSheet' : 'Đồng bộ số liệu sống từ VinaSheet',
          detail: isEn
            ? 'Linked revenue figures and tables update automatically without manual copy-paste errors.'
            : 'Các con số doanh thu, bảng báo giá gắn từ VinaSheet tự động cập nhật đồng loạt khi bảng tính thay đổi.',
        },
      ],
      templateId: 'ws_word_decree30_dispatch',
      ctaLabel: isEn ? 'Try Decree 30 Template' : 'Mở mẫu Công văn Nghị định 30',
    },
    sheet: {
      id: 'sheet',
      shortName: 'VinaSheet',
      eyebrow: isEn ? '02 · AI SPREADSHEET & FINANCE' : '02 · BẢNG TÍNH TÀI CHÍNH & DỰ BÁO AI',
      title: isEn
        ? 'Excel-compatible spreadsheets with AI Forecast, Goal Seek & Vietnamese tax functions'
        : 'Bảng tính chuẩn Excel tích hợp Dự báo AI, 3 Kịch bản tài chính & Hàm thuế Việt Nam',
      summary: isEn
        ? 'Build P&L budgets, payroll, and project ROI models with built-in Vietnamese functions (=THUETNCN, =DOCSO, =XLOOKUP), pivot tables, formula auditing, outlier alerts, and automatic 3-scenario forecasting.'
        : 'Xây dựng bảng lương, dòng tiền và báo cáo ROI nhanh gấp nhiều lần với bộ hàm chuyên biệt Việt Nam (=THUETNCN, =DOCSO, =XLOOKUP), Pivot Table, Kiểm toán công thức phát hiện lỗi/ngoại lai và mô phỏng 3 kịch bản tài chính tự động.',
      icon: FileSpreadsheet,
      image: tplFinanceAnalyticsImg,
      imageCaption: isEn
        ? 'Financial modeling with Pivot tables, Goal Seek, and instant .XLSX import/export.'
        : 'Phân tích tài chính chuyên sâu, biểu đồ động và mở/xuất file .XLSX giữ nguyên công thức.',
      metrics: [
        { label: isEn ? 'VN built-in formulas' : 'Hàm chuyên dụng VN', value: 'THUETNCN · DOCSO' },
        { label: isEn ? 'Forecast models' : 'Kịch bản dự báo', value: isEn ? '3 AI scenarios' : '3 kịch bản AI' },
        { label: isEn ? 'Excel roundtrip' : 'Tương thích Excel', value: '100% .XLSX' },
      ],
      features: [
        {
          title: isEn ? 'AI Forecast & 3-Scenario Planner' : 'Dự báo AI Forecast & 3 Kịch bản',
          detail: isEn
            ? 'Projects conservative, base, and optimistic revenue trends directly from historical rows.'
            : 'Tự tính xu hướng doanh thu theo 3 kịch bản Thận trọng – Cơ sở – Tăng trưởng ngay từ dữ liệu quá khứ.',
        },
        {
          title: isEn ? 'Goal Seek & Formula Audit' : 'Goal Seek tìm mục tiêu & Kiểm toán công thức',
          detail: isEn
            ? 'Reverse-solve target profit inputs and instantly highlight broken formulas or statistical outliers.'
            : 'Tìm ngược doanh số cần đạt để hòa vốn/đạt lãi mục tiêu và khoanh vùng ô lỗi công thức hoặc số liệu bất thường.',
        },
        {
          title: isEn ? 'Vietnamese Data Cleaner & Pivot' : 'Chuẩn hóa dữ liệu VN & Pivot Table',
          detail: isEn
            ? 'Normalizes phone numbers, dates, uppercase names, removes duplicates, and summarizes by department.'
            : 'Tự chuẩn hóa tên riêng, số điện thoại 10 số, lọc trùng và tổng hợp báo cáo chéo chỉ trong vài giây.',
        },
        {
          title: isEn ? 'Smart Tables, Sparklines & Filters' : 'Smart Table, Biểu đồ mini & Khóa vùng ô',
          detail: isEn
            ? 'Protect locked formula ranges, add conditional color scales, dropdown chips, and cell history.'
            : 'Khóa bảo vệ vùng công thức, tô màu điều kiện, danh sách chọn màu và theo dõi lịch sử sửa từng ô.',
        },
      ],
      templateId: 'ws_excel_project_roi',
      ctaLabel: isEn ? 'Try Project ROI Sheet' : 'Mở mẫu Bảng tính ROI Dự án',
    },
    slide: {
      id: 'slide',
      shortName: 'VinaSlide Pro',
      eyebrow: isEn ? '03 · PRESENTATION STUDIO PRO' : '03 · TRÌNH CHIẾU VINASLIDE STUDIO PRO',
      title: isEn
        ? 'Agency-grade slides with SmartArt, Presenter Studio, Live Audience Q&A & Phone Remote'
        : 'Thiết kế slide chuẩn Agency kèm Phòng Diễn giả, Ghi hình, Hỏi đáp QR & Remote điện thoại',
      summary: isEn
        ? 'Go beyond static slide decks: generate SmartArt diagrams and investor pitch decks automatically, polish layouts with one click, present with laser pointer & webcam recording, measure speaking pace via AI Speaker Coach, and let audiences submit live Q&A via QR.'
        : 'Vượt trội hơn phần mềm slide truyền thống: tự tạo sơ đồ SmartArt và Pitch Deck bằng AI, căn chỉnh bố cục 1 chạm, trình chiếu trong Phòng Diễn giả có tia laser, bút vẽ & ghi hình webcam/màn hình, AI Speaker Coach đo tốc độ nói và QR Hỏi đáp khán giả trực tiếp.',
      icon: Presentation,
      image: tplStrategyImg,
      imageCaption: isEn
        ? 'Full Presenter Studio: laser pointer, drawing ink, speaker notes, live Q&A QR, and .PPTX export.'
        : 'Phòng Diễn giả toàn diện: tia laser, bút ghi chú, đồng hồ tốc độ nói, QR Q&A và xuất .PPTX.',
      metrics: [
        { label: isEn ? 'Studio presenter' : 'Phòng Diễn giả', value: isEn ? 'Laser · Record' : 'Laser · Ghi hình' },
        { label: isEn ? 'Audience engagement' : 'Tương tác khán giả', value: 'QR Q&A Live' },
        { label: isEn ? 'Deck export' : 'Xuất file chuẩn', value: '.PPTX · PDF · Video' },
      ],
      features: [
        {
          title: isEn ? 'SmartArt Auto-Diagrams & Agency Layout' : 'SmartArt tự động & Auto-Layout Agency',
          detail: isEn
            ? 'Turn plain bullet points into timelines, funnels, org charts, and balanced executive grids immediately.'
            : 'Biến gạch đầu dòng thành sơ đồ quy trình, phễu tăng trưởng, biểu đồ KPI và lưới trình bày cân đối tức thì.',
        },
        {
          title: isEn ? 'Presenter Studio with Laser & Recording' : 'Phòng Diễn giả: Tia Laser, Bút vẽ & Ghi hình',
          detail: isEn
            ? 'Highlight points with laser ink, view private speaker notes, and record screen + webcam presentations.'
            : 'Chỉ điểm bằng tia laser, vẽ trực tiếp lên slide, xem ghi chú kín và xuất video thuyết trình kèm webcam.',
        },
        {
          title: isEn ? 'AI Speaker Coach & Rehearsal Timer' : 'AI Speaker Coach chấm tốc độ thuyết trình',
          detail: isEn
            ? 'Monitors words-per-minute pace, filler pauses, and slide timing so your pitch finishes right on cue.'
            : 'Đo tốc độ nói theo phút, cảnh báo nói quá nhanh/lặp từ và canh giờ từng slide giúp thuyết trình tự tin.',
        },
        {
          title: isEn ? 'Live Audience QR Q&A & Mobile Remote' : 'QR Hỏi đáp khán giả & Remote điện thoại',
          detail: isEn
            ? 'Display a QR code for live audience questions/polls and control next/previous slides from your phone.'
            : 'Khán giả quét QR gửi câu hỏi/bình chọn lên màn hình; diễn giả điều khiển chuyển slide ngay từ điện thoại.',
        },
      ],
      templateId: 'ws_ppt_investor_pitch_pro',
      ctaLabel: isEn ? 'Try Investor Pitch Deck' : 'Mở mẫu Pitch Deck Studio Pro',
    },
    social: {
      id: 'social',
      shortName: 'VinaBook · Chat · Call',
      eyebrow: isEn ? '04 · INTERNAL SOCIAL, CHAT & WEBRTC CALL' : '04 · MẠNG XÃ HỘI NỘI BỘ, CHAT & GỌI VIDEO',
      title: isEn
        ? 'Company feed, rich posts & videos, private Archive Vault, 1-1 VinaChat & WebRTC VinaCall'
        : 'Bảng tin nội bộ hiện đại, Video & Kho lưu trữ, VinaChat 1-1 và Gọi Video trực tiếp',
      summary: isEn
        ? 'Keep internal communication inside your workspace. Publish formatted posts with bold/highlight/font styles, attach feelings, check-ins, tags, GIFs, live video, or direct Message/Call buttons, edit posts & videos within 24 hours, archive safely instead of losing data, chat offline 1-1 with voice notes, and launch instant voice/video calls.'
        : 'Kết nối toàn bộ đội ngũ ngay trong phần mềm văn phòng: đăng bài viết có định dạng in đậm/tô sáng/đổi kiểu chữ, đăng video trực tiếp, gắn cảm xúc/check-in/gắn thẻ/GIF/nút Nhắn tin-Gọi nhanh, chỉnh sửa bài viết & video trong 24 giờ, xác nhận trước khi xóa kèm Kho lưu trữ riêng tư, nhắn tin 1-1 & gọi Video WebRTC.',
      icon: MessageSquare,
      image: salesTeamImg,
      imageCaption: isEn
        ? 'VinaBook Feed & Profile, 24h Post/Video Editing, Private Archive Vault, VinaChat & VinaCall.'
        : 'VinaBook đa tab, sửa bài/video 24h, Kho lưu trữ riêng tư, VinaChat gửi thẻ tài liệu & VinaCall.',
      metrics: [
        { label: isEn ? 'Post & video edits' : 'Chỉnh sửa bài & video', value: 'Duy trì 24h' },
        { label: isEn ? 'Safe archive vault' : 'An toàn dữ liệu', value: 'Kho lưu trữ riêng' },
        { label: isEn ? 'Realtime comms' : 'Liên lạc trực tiếp', value: 'Chat · Voice · Video' },
      ],
      features: [
        {
          title: isEn ? 'Rich Post Composer, Videos & Smart Attachments' : 'Đăng bài, Video & Gắn tiện ích đa năng',
          detail: isEn
            ? 'Live formatted preview (bold, highlight, serif/mono fonts), direct video upload, Stories 24h, feelings, check-in, tags, GIFs, and CTA buttons (Message & Call).'
            : 'Hỗ trợ xem trước trực tiếp chữ in đậm/tô sáng/font báo chí, đăng video, Stories 24h, gắn cảm xúc, check-in, gắn thẻ, GIF và nút nhận tin nhắn/cuộc gọi.',
        },
        {
          title: isEn ? '24h Editing, Delete Confirmation & Private Archive' : 'Sửa bài/video 24h, Xác nhận xóa & Kho lưu trữ',
          detail: isEn
            ? 'Edit text, formatting, or replace video within 24 hours. Deleting always asks confirmation and lets you move items to your personal Archive Vault to restore anytime.'
            : 'Chỉnh sửa nội dung hoặc thay video trong 24h; mọi thao tác xóa đều hỏi xác nhận và cho phép chuyển vào Kho lưu trữ riêng để khôi phục bất cứ lúc nào.',
        },
        {
          title: isEn ? 'Multi-Channel Sharing & Personal Profiles' : 'Chia sẻ đa kênh & Trang cá nhân chuyên nghiệp',
          detail: isEn
            ? 'Share posts back to Feed, send straight into VinaChat, copy link, or share externally; browse profiles with Posts, About, Friends, and Photos/Videos tabs.'
            : 'Chia sẻ ngay lên Bảng tin, gửi trực tiếp qua VinaChat, sao chép liên kết hoặc chia sẻ ra ngoài; trang cá nhân đủ tab Bài viết, Giới thiệu, Bạn bè, Ảnh/Video.',
        },
        {
          title: isEn ? '1-1 VinaChat & Global WebRTC VinaCall' : 'VinaChat 1-1 & Gọi Thoại/Video toàn cục',
          detail: isEn
            ? 'Send voice messages, office document cards, and reactions even offline; ring colleagues for audio or HD video calls from any screen.'
            : 'Gửi tin nhắn thoại, đính kèm thẻ tài liệu văn phòng để mở duyệt ngay và gọi Thoại/Video WebRTC từ bất kỳ màn hình nào.',
        },
      ],
      ctaLabel: isEn ? 'Open VinaBook & VinaChat' : 'Trải nghiệm VinaBook · Chat · Call',
    },
    pdf: {
      id: 'pdf',
      shortName: 'VinaPDF Pro',
      eyebrow: isEn ? '05 · 100% BROWSER-LOCAL PDF STUDIO' : '05 · XỬ LÝ PDF 100% TẠI MÁY (ZERO UPLOAD)',
      title: isEn
        ? 'Fill PDF forms, stamp 3.6cm red corporate seals & watermark confidential files locally'
        : 'Điền Form PDF, Đóng mộc đỏ 3.6cm & Chống rò rỉ Watermark không tải file lên máy chủ',
      summary: isEn
        ? 'Process sensitive contracts, tax filings, and ID scans completely inside your browser memory. Fill interactive forms, stamp 3.6cm red corporate seals & overlap stamps, apply recipient-specific watermarks, compare two PDFs, and compress under 2MB for public portals.'
        : 'Xử lý hồ sơ mật, hợp đồng giá trị cao ngay trên bộ nhớ trình duyệt mà không cần đẩy file lên server bên thứ ba. Hỗ trợ điền trực tiếp PDF Form, đóng mộc tròn 3.6cm & giáp lai, đóng Watermark định danh người nhận, ký tay, so sánh 2 bản PDF và nén dưới 2MB nộp Cổng Dịch vụ công.',
      icon: Stamp,
      image: tplProfileImg,
      imageCaption: isEn
        ? 'Zero server upload for local PDF tools: fill, stamp, merge, split, compare, and compress.'
        : 'An toàn tuyệt đối tại trình duyệt: điền form, đóng mộc đỏ, gộp/tách trang và nén nộp DVC.',
      metrics: [
        { label: isEn ? 'Server upload' : 'Tải file mật lên mạng', value: '0% (Tại máy)' },
        { label: isEn ? 'Seal standard' : 'Mộc đỏ & Giáp lai', value: '3.6cm chuẩn VN' },
        { label: isEn ? 'Portal compress' : 'Nén nộp Cổng DVC', value: '< 2 MB' },
      ],
      features: [
        {
          title: isEn ? 'Direct PDF Form Filling & Handwritten Signing' : 'Điền trực tiếp Form PDF & Ký tay mượt mà',
          detail: isEn
            ? 'Click any field on scanned or fillable PDFs to type Vietnamese Unicode text and place vector signatures.'
            : 'Gõ tiếng Việt Unicode trực tiếp lên biểu mẫu PDF, chèn chữ ký tay vẽ mượt hoặc ảnh chữ ký tách nền.',
        },
        {
          title: isEn ? '3.6cm Red Seal & Overlapping Page Stamp' : 'Mộc tròn đỏ 3.6cm & Đóng dấu giáp lai',
          detail: isEn
            ? 'Generates compliant Vietnamese corporate red seals and applies consistent margin overlap stamps across multi-page contracts.'
            : 'Tạo mộc đỏ chuẩn kích thước 3.6cm và tự chia đều dấu giáp lai mép trang cho hợp đồng nhiều tờ.',
        },
        {
          title: isEn ? 'Anti-Leak Recipient Watermark' : 'Watermark chống rò rỉ theo từng người nhận',
          detail: isEn
            ? 'Stamp dynamic recipient name, email, and timestamp diagonally across every page before sending.'
            : 'Đóng chìm tên đối tác, email và ngày gửi lên toàn bộ trang PDF để truy vết nếu tài liệu bị lộ.',
        },
        {
          title: isEn ? 'Merge, Split, Reorder, Compare & Compress' : 'Gộp, Tách, So sánh 2 bản PDF & Nén <2MB',
          detail: isEn
            ? 'Rearrange pages visually, inspect changes between two revisions, and shrink heavy scans for instant submission.'
            : 'Kéo thả đảo trang trực quan, so sánh đối chiếu 2 phiên bản PDF và nén file scan nặng xuống dưới 2MB.',
        },
      ],
      ctaLabel: isEn ? 'Launch Local VinaPDF' : 'Mở VinaPDF Pro tại máy',
    },
    flow: {
      id: 'flow',
      shortName: 'VinaFlow',
      eyebrow: isEn ? '06 · E-APPROVAL & CRYPTOGRAPHIC VERIFICATION' : '06 · TRÌNH KÝ ĐA CẤP & NIÊM PHONG SHA-256',
      title: isEn
        ? '4-stage digital approval workflow with SHA-256 integrity seal & anti-counterfeit QR'
        : 'Quy trình trình ký 4 bước kèm niêm phong SHA-256 thật & tem QR chống giả mạo',
      summary: isEn
        ? 'Eliminate printing and chasing paper signatures. Route documents across Drafter, Reviewer, Approver, and Archivist with complete audit logs, real SHA-256 cryptographic hashes, and verifiable QR stamps.'
        : 'Chấm dứt cảnh in giấy chạy xin chữ ký giữa các phòng ban. Điều phối luồng trình ký 4 cấp Soạn thảo → Kiểm duyệt → Phê duyệt → Lưu trữ kèm nhật ký minh bạch, niêm phong mã băm SHA-256 thật và đóng tem QR kiểm tra tính nguyên vẹn bằng điện thoại.',
      icon: Workflow,
      image: skylineImg,
      imageCaption: isEn
        ? 'Every approved record receives a tamper-evident SHA-256 hash and scannable QR stamp.'
        : 'Mỗi văn bản duyệt xong được cấp mã băm SHA-256 chống sửa đổi và tem QR tra cứu tức thì.',
      metrics: [
        { label: isEn ? 'Approval stages' : 'Luồng trình ký', value: '4 bước chuẩn' },
        { label: isEn ? 'Tamper proof' : 'Niêm phong điện tử', value: 'SHA-256 thật' },
        { label: isEn ? 'Verification' : 'Kiểm chứng bản in', value: 'Tem QR tức thì' },
      ],
      features: [
        {
          title: isEn ? 'Structured 4-Step Routing' : 'Luồng duyệt 4 bước rõ trách nhiệm',
          detail: isEn
            ? 'Tracks who drafted, reviewed, requested edits, or gave final sign-off with exact timestamps.'
            : 'Ghi nhận chi tiết ai soạn, ai kiểm tra, ai yêu cầu chỉnh sửa và thời điểm lãnh đạo ký duyệt cuối.',
        },
        {
          title: isEn ? 'Real SHA-256 Cryptographic Seal' : 'Niêm phong hàm băm SHA-256 thực tế',
          detail: isEn
            ? 'Generates a deterministic digest of the approved content so any unauthorized edit is immediately detectable.'
            : 'Sinh mã băm SHA-256 trực tiếp từ nội dung đã duyệt; chỉ cần sửa 1 dấu chấm là phát hiện sai lệch ngay.',
        },
        {
          title: isEn ? 'Anti-Counterfeit QR Stamp on Exports' : 'Tem QR chống giả mạo trên bản xuất',
          detail: isEn
            ? 'Recipients scan the printed QR code to verify document status, signer identity, and approval date.'
            : 'Đối tác quét mã QR trên bản in hoặc file PDF để kiểm chứng văn bản chính chủ và ngày ban hành.',
        },
        {
          title: isEn ? 'Direct Integration with VinaDoc & VinaChat' : 'Gắn liền với VinaDoc & VinaChat',
          detail: isEn
            ? 'Send approval cards straight into team conversations so managers can review and approve in seconds.'
            : 'Đẩy thẳng thẻ tài liệu trình ký sang VinaChat để quản lý mở xem và bấm phê duyệt ngay trên điện thoại.',
        },
      ],
      templateId: 'ws_word_sla_contract',
      ctaLabel: isEn ? 'Try Approval Workflow' : 'Thử quy trình Trình ký VinaFlow',
    },
    hub: {
      id: 'hub',
      shortName: 'VinaHub',
      eyebrow: isEn ? '07 · PROJECT HUB & LIVE DATA SYNC' : '07 · HỒ SƠ DỰ ÁN & ĐỒNG BỘ SỐ LIỆU SỐNG',
      title: isEn
        ? 'Unify project docs, spreadsheets & slides with 1-click Live Sync across every file'
        : 'Gom toàn bộ hồ sơ dự án về một chỗ & Đồng bộ số liệu sống 1-chạm giữa 3 ứng dụng',
      summary: isEn
        ? 'Stop hunting through scattered folders and outdated versions. Group every Word contract, Excel budget, Slide deck, and PDF appendix by project, and sync live KPIs from VinaSheet directly into VinaDoc and VinaSlide with one click.'
        : 'Không còn cảnh tìm file rải rác hay nhầm phiên bản cũ-mới. VinaHub gom toàn bộ Hợp đồng (VinaDoc), Dự toán (VinaSheet), Slide báo cáo (VinaSlide) và Phụ lục PDF theo từng Dự án, đồng thời đồng bộ số liệu sống từ bảng tính sang văn bản & slide chỉ với 1 cú bấm.',
      icon: FolderKanban,
      image: tplTechRoadmapImg,
      imageCaption: isEn
        ? 'One source of truth: update numbers once in VinaSheet and refresh reports everywhere.'
        : 'Một nguồn số liệu duy nhất: sửa 1 lần ở VinaSheet, toàn bộ báo cáo và slide tự cập nhật.',
      metrics: [
        { label: isEn ? 'Cross-app sync' : 'Đồng bộ liên ứng dụng', value: 'Sheet → Doc & Slide' },
        { label: isEn ? 'Project dossier' : 'Quản lý hồ sơ', value: 'Tập trung 1 nơi' },
        { label: isEn ? 'Version errors' : 'Giảm sai lệch số liệu', value: 'Về 0' },
      ],
      features: [
        {
          title: isEn ? 'Centralized Project Dossiers' : 'Hồ sơ Dự án gom đủ mọi loại tệp',
          detail: isEn
            ? 'Organize contracts, budgets, meeting minutes, and decks under a single project timeline.'
            : 'Quản lý hợp đồng, bảng tính chi phí, biên bản họp và slide trình bày chung một không gian theo dự án.',
        },
        {
          title: isEn ? '1-Click Live Metric Synchronization' : 'Đồng bộ số liệu sống 1-chạm (Live Sync)',
          detail: isEn
            ? 'Update a revenue or cost cell in VinaSheet and push the exact figure to all linked paragraphs and slide KPIs.'
            : 'Thay đổi doanh thu hoặc chi phí ở VinaSheet, bấm đồng bộ để mọi đoạn văn báo cáo và thẻ KPI trên slide cập nhật tức thì.',
        },
        {
          title: isEn ? 'Deadline & Owner Visibility' : 'Theo dõi đầu việc & tiến độ rõ ràng',
          detail: isEn
            ? 'Track pending approvals, assigned owners, and upcoming milestones without leaving the office suite.'
            : 'Nhìn rõ tài liệu nào đang chờ duyệt, ai phụ trách và hạn hoàn thành ngay tại màn hình dự án.',
        },
        {
          title: isEn ? 'Ready-Made Corporate Templates' : 'Kho biểu mẫu doanh nghiệp có sẵn',
          detail: isEn
            ? 'Launch complete project kits including SOP handbooks, SLA agreements, and executive reports.'
            : 'Khởi tạo nhanh bộ hồ sơ chuẩn gồm Quy trình SOP, Hợp đồng SLA và Báo cáo quản trị.',
        },
      ],
      templateId: 'ws_word_sop_handbook',
      ctaLabel: isEn ? 'Explore Project Hub' : 'Mở mẫu Hồ sơ Dự án VinaHub',
    },
    data: {
      id: 'data',
      shortName: 'VinaData',
      eyebrow: isEn ? '08 · OCR VAT INVOICES & MEETING MINUTES AI' : '08 · QUÉT OCR HÓA ĐƠN VAT & BIÊN BẢN HỌP AI',
      title: isEn
        ? 'Batch-scan VAT invoices with duplicate guard & auto-draft Decree 30 meeting minutes'
        : 'Quét OCR hóa đơn VAT hàng loạt chống trùng số & Soạn Biên bản Họp NĐ 30 tự động',
      summary: isEn
        ? 'Save hours of manual bookkeeping and note-taking. Extract vendor tax codes, invoice numbers, VAT rates, and totals straight into VinaSheet while automatically flagging duplicate invoices, or convert meeting transcripts into structured Decree 30 minutes with action items.'
        : 'Giải phóng kế toán và thư ký khỏi thao tác nhập tay lặp lại: quét OCR hàng loạt hóa đơn VAT tách mã số thuế, ký hiệu, tiền thuế và tự cảnh báo hóa đơn bị nhập trùng trước khi đẩy sang VinaSheet; kèm Trợ lý Biên bản Họp chuẩn NĐ 30 tự bóc tách đầu việc và hạn chót.',
      icon: ScanLine,
      image: tplFinanceDeskImg,
      imageCaption: isEn
        ? 'Structured VAT table output with duplicate-invoice detection ready for accounting.'
        : 'Bảng kê hóa đơn VAT tự động bóc tách, cảnh báo trùng mã và xuất thẳng ra VinaSheet.',
      metrics: [
        { label: isEn ? 'Duplicate guard' : 'Chống nhập trùng VAT', value: 'Tự động 100%' },
        { label: isEn ? 'Minutes standard' : 'Biên bản họp AI', value: 'Chuẩn NĐ 30' },
        { label: isEn ? 'Direct handoff' : 'Đẩy dữ liệu thẳng', value: 'VinaSheet · VinaDoc' },
      ],
      features: [
        {
          title: isEn ? 'Batch VAT Invoice OCR Extraction' : 'Quét OCR hóa đơn VAT nhiều tờ cùng lúc',
          detail: isEn
            ? 'Reads seller tax ID, invoice series, date, pre-tax subtotal, VAT percentage, and grand total accurately.'
            : 'Tự đọc Mã số thuế người bán, ký hiệu hóa đơn, ngày lập, tiền hàng, thuế suất VAT và tổng thanh toán.',
        },
        {
          title: isEn ? 'Smart Duplicate Invoice Detection' : 'Phát hiện hóa đơn trùng lặp tức thì',
          detail: isEn
            ? 'Prevents double-reimbursement by checking invoice number + tax code combinations automatically.'
            : 'Tự động đối chiếu cặp Mã số thuế + Số hóa đơn để chặn chi trùng trước khi hạch toán.',
        },
        {
          title: isEn ? 'Decree 30 Meeting Minutes Assistant' : 'Trợ lý Biên bản Họp chuẩn Nghị định 30',
          detail: isEn
            ? 'Turns rough meeting notes or voice transcripts into formal minutes with decisions, owners, and deadlines.'
            : 'Chuyển ghi chép nhanh hoặc nội dung cuộc họp thành Biên bản chuẩn hành chính có bảng giao việc rõ ràng.',
        },
        {
          title: isEn ? 'One-Click Export to VinaSheet & VinaDoc' : 'Xuất thẳng sang VinaSheet & VinaDoc',
          detail: isEn
            ? 'No messy CSV cleanup—send clean tables to spreadsheets or formatted minutes to Word immediately.'
            : 'Bấm 1 nút để đổ toàn bộ bảng kê sang VinaSheet hoặc mở biên bản hoàn chỉnh bên VinaDoc để trình ký.',
        },
      ],
      templateId: 'ws_word_bilingual_commercial_contract',
      ctaLabel: isEn ? 'Try VinaData Tools' : 'Dùng thử VinaData OCR & Họp',
    },
    drive: {
      id: 'drive',
      shortName: 'VinaDrive & 65+ Tools',
      eyebrow: isEn ? '09 · PRIVATE CLOUD DRIVE & 65+ FREE UTILITIES' : '09 · Ổ ĐĨA ĐÁM MÂY VINADRIVE & 65+ TIỆN ÍCH 0Đ',
      title: isEn
        ? 'Private per-account Cloud Drive, Google Backup & 65+ everyday Vietnamese office tools'
        : 'Ổ đĩa đám mây riêng tư, Sao lưu Google cá nhân & Kho 65+ tiện ích văn phòng miễn phí',
      summary: isEn
        ? 'Store and organize files securely in VinaDrive with PIN-protected share links, back up your entire workspace to your personal account anytime, and access 65+ built-in utilities: VietQR invoice generator, live Vietcombank exchange rates, PIT/SI/Loan calculators, and format converters.'
        : 'Lưu trữ tài liệu gọn gàng trên VinaDrive có chia sẻ mã PIN an toàn, sao lưu toàn bộ dữ liệu theo tài khoản Google cá nhân, đi kèm hơn 65 tiện ích dùng hàng ngày hoàn toàn 0đ: tạo mã chuyển khoản VietQR, xem tỷ giá Vietcombank trực tiếp, tính thuế TNCN – BHXH – lãi vay và chuyển đổi định dạng.',
      icon: Cloud,
      image: salesMobileImg,
      imageCaption: isEn
        ? 'Desktop & mobile PWA ready: access VinaDrive, backups, and 65+ Vietnamese office utilities anywhere.'
        : 'Cài đặt như ứng dụng di động PWA: mở VinaDrive, sao lưu và 65+ tiện ích mọi lúc mọi nơi.',
      metrics: [
        { label: isEn ? 'Built-in utilities' : 'Kho tiện ích văn phòng', value: '65+ công cụ 0đ' },
        { label: isEn ? 'Cloud sharing' : 'Chia sẻ VinaDrive', value: 'Mã PIN bảo vệ' },
        { label: isEn ? 'Offline PWA' : 'Cài đặt App', value: 'PC · iOS · Android' },
      ],
      features: [
        {
          title: isEn ? 'VinaDrive with Folder & PIN Sharing' : 'VinaDrive phân thư mục & Chia sẻ mã PIN',
          detail: isEn
            ? 'Organize files by department, star important records, and protect external links with custom PIN codes.'
            : 'Phân loại theo thư mục, gắn sao hồ sơ quan trọng, thùng rác khôi phục và đặt mã PIN khi gửi đối tác.',
        },
        {
          title: isEn ? 'Personal Google Account Backup & JSON Export' : 'Sao lưu theo tài khoản Google & Xuất dữ liệu',
          detail: isEn
            ? 'Sync documents across devices automatically and download full portable backups whenever you want.'
            : 'Đồng bộ xuyên suốt máy tính – điện thoại theo tài khoản Google và chủ động tải bản sao lưu bất cứ lúc nào.',
        },
        {
          title: isEn ? 'VietQR Payment, Retail Invoices & Live VCB Rates' : 'Tạo VietQR, Hóa đơn bán lẻ & Tỷ giá VCB live',
          detail: isEn
            ? 'Generate scannable bank transfer VietQR codes, print clean receipts, and convert currencies using live bank rates.'
            : 'Tạo mã QR chuyển khoản chuẩn Napas 247, in phiếu thu/hóa đơn nhanh và quy đổi tỷ giá ngân hàng trực tiếp.',
        },
        {
          title: isEn ? 'PIT, Social Insurance & Loan Calculators' : 'Tính thuế TNCN, BHXH, Lãi vay & Đọc số tiền',
          detail: isEn
            ? 'Up-to-date Vietnamese payroll Gross-to-Net, social insurance, bank loan schedules, and lunar-solar calendar tools.'
            : 'Tính lương Gross-Net chuẩn quy định mới nhất, bảng trả góp ngân hàng, đổi ngày âm dương và xử lý ảnh/QR.',
        },
      ],
      ctaLabel: isEn ? 'Explore VinaDrive & 65+ Tools' : 'Khám phá VinaDrive & 65+ Tiện ích',
    },
  };

  const moduleList: ModuleTabId[] = [
    'doc',
    'sheet',
    'slide',
    'social',
    'pdf',
    'flow',
    'hub',
    'data',
    'drive',
  ];

  const currentModule = modulesData[activeModule];

  // Comparison table rows
  const comparisonRows = useMemo(
    () => [
      {
        criterion: isEn
          ? 'Decree 30/2020 VN document formatting & Legal Radar'
          : 'Soạn thảo chuẩn Nghị định 30/2020 & Radar Pháp lý',
        vina: isEn ? 'Built-in 1-click' : 'Tích hợp sẵn 1 chạm',
        traditional: isEn ? 'Manual setup' : 'Chỉnh tay từng lề',
        fragmented: isEn ? 'Not supported' : 'Không hỗ trợ',
      },
      {
        criterion: isEn
          ? 'Vietnamese Excel formulas (=THUETNCN, =DOCSO) & AI Forecast'
          : 'Hàm bảng tính VN (=THUETNCN, =DOCSO) & Dự báo AI',
        vina: isEn ? 'Native + 3 scenarios' : 'Có sẵn + 3 kịch bản',
        traditional: isEn ? 'Complex macros needed' : 'Phải viết hàm/VBA dài',
        fragmented: isEn ? 'Basic tables only' : 'Chỉ có bảng cơ bản',
      },
      {
        criterion: isEn
          ? 'Presenter Studio (Laser, Record, AI Coach, QR Q&A, Remote)'
          : 'Trình chiếu Studio (Laser, Ghi hình, AI Coach, QR Q&A, Remote)',
        vina: isEn ? 'All-in-one included' : 'Đủ trọn bộ trong app',
        traditional: isEn ? 'No QR Q&A / no remote' : 'Thiếu QR Q&A & Remote',
        fragmented: isEn ? 'Need 3 extra apps' : 'Phải mua thêm 3 app',
      },
      {
        criterion: isEn
          ? 'Local-first PDF (Form Fill, 3.6cm Red Seal, Watermark, <2MB)'
          : 'VinaPDF 100% tại máy (Điền form, Mộc đỏ 3.6cm, Nén <2MB)',
        vina: isEn ? '100% local · Zero upload' : '100% tại máy · Bảo mật',
        traditional: isEn ? 'Paid add-on required' : 'Phải mua thêm bản PDF',
        fragmented: isEn ? 'Uploads files to web' : 'Đẩy file lên server lạ',
      },
      {
        criterion: isEn
          ? 'Internal Social (VinaBook), Archive Vault, 1-1 Chat & Video Call'
          : 'Mạng nội bộ VinaBook, Kho lưu trữ, VinaChat & Gọi Video',
        vina: isEn ? 'Unified in same suite' : 'Tích hợp ngay cùng chỗ',
        traditional: isEn ? 'Separate costly license' : 'Mua riêng gói chat đắt',
        fragmented: isEn ? 'Scattered across Zalo/FB' : 'Trôi file trên app ngoài',
      },
      {
        criterion: isEn
          ? 'Live Data Sync (VinaSheet → VinaDoc & VinaSlide)'
          : 'Đồng bộ số liệu sống 1-chạm (Sheet → Doc & Slide)',
        vina: isEn ? '1-click live refresh' : 'Cập nhật đồng loạt 1 chạm',
        traditional: isEn ? 'Broken links / copy-paste' : 'Copy-paste dễ lệch số',
        fragmented: isEn ? 'Impossible across apps' : 'Không thể đồng bộ',
      },
      {
        criterion: isEn
          ? '4-Step Digital Approval + Real SHA-256 & QR Seal'
          : 'Trình ký 4 bước + Niêm phong SHA-256 & Tem QR chống giả',
        vina: isEn ? 'Included (VinaFlow)' : 'Có sẵn trong VinaFlow',
        traditional: isEn ? 'Not included' : 'Không có sẵn',
        fragmented: isEn ? 'Separate e-sign fee' : 'Tốn phí ký số theo lượt',
      },
      {
        criterion: isEn
          ? 'Batch VAT Invoice OCR + Duplicate Guard + VietQR & 65+ Tools'
          : 'OCR Hóa đơn VAT chống trùng + VietQR & 65+ tiện ích 0đ',
        vina: isEn ? 'Included free' : 'Tích hợp sẵn 0đ',
        traditional: isEn ? 'Not available' : 'Không hỗ trợ',
        fragmented: isEn ? 'Multiple paid subscriptions' : 'Thuê nhiều phần mềm lẻ',
      },
      {
        criterion: isEn
          ? 'Standard Office compatibility (.DOCX / .XLSX / .PPTX / PDF)'
          : 'Đọc & Xuất chuẩn file quốc tế (.DOCX / .XLSX / .PPTX / PDF)',
        vina: isEn ? '100% standard files' : '100% chuẩn quốc tế',
        traditional: isEn ? 'Standard' : 'Chuẩn gốc',
        fragmented: isEn ? 'Layout breaks often' : 'Thường vỡ định dạng',
      },
      {
        criterion: isEn
          ? 'Total cost per user / month (with VAT invoice)'
          : 'Tổng chi phí thực tế / nhân sự / tháng (có xuất VAT)',
        vina: isEn
          ? `From ${formatVnd(basicPriceEffective, true)}`
          : `Từ ${formatVnd(basicPriceEffective, false)} (SV 0đ)`,
        traditional: isEn ? '280,000 – 450,000 VND' : '280.000 – 450.000 đ',
        fragmented: isEn ? '540,000+ VND (4-5 tools)' : '540.000+ đ (4-5 app)',
      },
    ],
    [isEn, basicPriceEffective]
  );

  // Role playbooks
  const rolePlaybooks: Record<
    RoleTabId,
    {
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      title: string;
      timeSaved: string;
      summary: string;
      bullets: string[];
      image: string;
      templateId: string;
      cta: string;
    }
  > = {
    hr: {
      label: isEn ? 'Admin & HR' : 'Hành chính & Nhân sự',
      icon: Building2,
      title: isEn
        ? 'Standardize Decree 30 dispatches, SOPs & internal company culture'
        : 'Chuẩn hóa công văn Nghị định 30, quy trình SOP & truyền thông nội bộ',
      timeSaved: isEn ? 'Save ~12 hrs / week' : 'Tiết kiệm ~12 giờ / tuần',
      summary: isEn
        ? 'Issue compliant decisions and announcements in minutes, route approvals via VinaFlow, and post company news or training videos on VinaBook with Archive Vault safety.'
        : 'Ban hành công văn, quyết định, quy trình SOP đúng chuẩn hành chính chỉ trong vài phút; trình lãnh đạo ký ngay trên VinaFlow và truyền thông nội bộ bằng bài viết, video trên VinaBook.',
      bullets: [
        isEn
          ? 'Auto-formatted Decree 30 dispatches, employment contracts & SOP handbooks.'
          : 'Tự động căn chuẩn Nghị định 30/2020 cho công văn, hợp đồng lao động & sổ tay SOP.',
        isEn
          ? 'Gross-Net payroll & social insurance calculator built right into the suite.'
          : 'Tính lương Gross-Net, thuế TNCN và bảo hiểm xã hội ngay trong VinaSheet & Tiện ích.',
        isEn
          ? 'Company feed, Stories 24h, video announcements & Archive Vault for HR records.'
          : 'Bảng tin VinaBook, Stories 24h, video đào tạo và Kho lưu trữ bảo toàn bài đăng nội bộ.',
      ],
      image: tplExecutiveImg,
      templateId: 'ws_word_decree30_dispatch',
      cta: isEn ? 'Open Decree 30 Dispatch' : 'Mở mẫu Công văn NĐ 30',
    },
    finance: {
      label: isEn ? 'Accounting & Sales' : 'Kế toán & Kinh doanh',
      icon: Calculator,
      title: isEn
        ? 'Batch-scan VAT invoices, forecast revenue & close deals faster with VietQR'
        : 'Quét hóa đơn VAT chống trùng, dự báo dòng tiền & chốt đơn nhanh với VietQR',
      timeSaved: isEn ? 'Save ~16 hrs / week' : 'Tiết kiệm ~16 giờ / tuần',
      summary: isEn
        ? 'Automate VAT data entry with duplicate protection, model 3-scenario P&L in VinaSheet, generate VietQR quotes, and sync live numbers directly into sales pitch decks.'
        : 'Quét OCR hàng loạt hóa đơn đầu vào chặn trùng lặp, chạy dự báo 3 kịch bản dòng tiền trên VinaSheet, tạo báo giá kèm mã VietQR và đồng bộ thẳng số liệu sang slide thuyết trình khách hàng.',
      bullets: [
        isEn
          ? 'Batch VAT OCR to VinaSheet with automatic duplicate tax-code + invoice checks.'
          : 'Quét OCR hóa đơn VAT đổ thẳng sang VinaSheet, tự cảnh báo trùng số hóa đơn.',
        isEn
          ? 'Native =THUETNCN(), =DOCSO(), Goal Seek, Pivot Table & live Vietcombank rates.'
          : 'Hàm =THUETNCN(), =DOCSO(), Goal Seek, Pivot Table và tỷ giá Vietcombank trực tiếp.',
        isEn
          ? '1-click Live Sync updates executive decks and quotes whenever prices change.'
          : 'Đồng bộ 1 chạm giúp báo giá VinaDoc và slide VinaSlide tự cập nhật khi sửa đơn giá.',
      ],
      image: tplFinanceAnalyticsImg,
      templateId: 'ws_excel_project_roi',
      cta: isEn ? 'Open Financial ROI Model' : 'Mở mẫu Bảng tính ROI',
    },
    legal: {
      label: isEn ? 'Legal & Contracts' : 'Pháp chế & Hợp đồng',
      icon: Scale,
      title: isEn
        ? 'Audit contract risk, redline revisions & stamp confidential PDFs locally'
        : 'Rà soát rủi ro hợp đồng, đối chiếu Redline & đóng mộc PDF bảo mật tại máy',
      timeSaved: isEn ? 'Zero server upload risk' : 'Bảo mật 100% tại máy',
      summary: isEn
        ? 'Review bilingual commercial agreements with Legal Radar, compare opposing drafts side by side, apply recipient watermarks & 3.6cm red seals locally, and seal approvals with SHA-256.'
        : 'Kiểm tra điều khoản bất lợi bằng Radar Pháp lý, so sánh đối chiếu 2 cột Redline giữa các vòng đàm phán, đóng Watermark định danh người nhận & mộc đỏ 3.6cm ngay trên máy rồi niêm phong SHA-256.',
      bullets: [
        isEn
          ? 'Bilingual Vietnamese–English commercial & SLA contract templates.'
          : 'Kho mẫu hợp đồng thương mại song ngữ Việt–Anh và hợp đồng dịch vụ SLA.',
        isEn
          ? '100% browser-local VinaPDF guarantees confidential contracts never touch third-party servers.'
          : 'VinaPDF chạy hoàn toàn tại trình duyệt — hợp đồng mật không bao giờ rời khỏi máy bạn.',
        isEn
          ? '4-stage VinaFlow approval with scannable anti-counterfeit QR verification.'
          : 'Trình ký 4 cấp trên VinaFlow kèm mã băm SHA-256 và tem QR kiểm chứng bản in.',
      ],
      image: tplProfileImg,
      templateId: 'ws_word_bilingual_commercial_contract',
      cta: isEn ? 'Open Bilingual Contract' : 'Mở mẫu Hợp đồng Song ngữ',
    },
    team: {
      label: isEn ? 'Teams & Executives' : 'Đội nhóm & Lãnh đạo',
      icon: Users,
      title: isEn
        ? 'Run projects, present like a studio & communicate without switching apps'
        : 'Điều hành dự án, thuyết trình đẳng cấp Studio & trao đổi ngay trên một nền tảng',
      timeSaved: isEn ? '1 workspace replaces 5 apps' : '1 nền tảng thay 5 phần mềm',
      summary: isEn
        ? 'Keep project files in VinaHub, present quarterly reviews with Presenter Studio & live QR Q&A, approve requests in seconds, and collaborate via VinaBook, VinaChat & WebRTC VinaCall.'
        : 'Gom toàn bộ hồ sơ dự án trong VinaHub, họp giao ban bằng Phòng Diễn giả VinaSlide kèm QR Q&A & AI Speaker Coach, phê duyệt nhanh và trao đổi tức thì qua VinaBook, VinaChat & VinaCall.',
      bullets: [
        isEn
          ? 'Presenter Studio with laser ink, screen+webcam recording & phone remote control.'
          : 'Phòng Diễn giả VinaSlide có tia laser, ghi hình webcam/màn hình và Remote điện thoại.',
        isEn
          ? 'AI Meeting Minutes Assistant generates Decree 30 minutes and extracts action items.'
          : 'Trợ lý Biên bản Họp AI tự tổng hợp quyết định và bảng phân công người phụ trách.',
        isEn
          ? 'Built-in 1-1 chat, voice messages, document cards & HD video calls across devices.'
          : 'VinaChat gửi thẻ tài liệu mở duyệt ngay và gọi Thoại/Video WebRTC không cần cài thêm app.',
      ],
      image: salesTeamImg,
      templateId: 'ws_ppt_investor_pitch_pro',
      cta: isEn ? 'Open Executive Pitch Deck' : 'Mở mẫu Slide Báo cáo Điều hành',
    },
    student: {
      label: isEn ? 'Students & Academia' : 'Sinh viên & Học thuật',
      icon: GraduationCap,
      title: isEn
        ? '0 VND tier for thesis writing, defense slides, data tables & PDF submission'
        : 'Gói 0đ cho khóa luận tốt nghiệp, slide bảo vệ đồ án & nén PDF nộp hệ thống trường',
      timeSaved: isEn ? '100% Free for Students' : 'Miễn phí 0đ cho Sinh viên',
      summary: isEn
        ? 'Format theses cleanly, build SmartArt defense decks with AI Speaker Coach rehearsal, analyze survey data in VinaSheet, and merge/compress PDFs under 2MB for university portals.'
        : 'Trình bày luận văn chuẩn mực, dựng slide bảo vệ đồ án có SmartArt & luyện nói với AI Speaker Coach, xử lý số liệu khảo sát bằng VinaSheet và gộp/nén PDF dưới 2MB nộp cổng đào tạo.',
      bullets: [
        isEn
          ? 'Dedicated thesis & capstone presentation templates ready in one tap.'
          : 'Mẫu Slide bảo vệ khóa luận, báo cáo thực tập và nghiên cứu khoa học có sẵn.',
        isEn
          ? 'AI Speaker Coach helps rehearse defense timing and speaking pace.'
          : 'AI Speaker Coach chấm tốc độ nói và canh giờ từng slide trước buổi bảo vệ.',
        isEn
          ? 'Zero-cost PDF merge, split, compress, QR tools & personal cloud backup.'
          : 'Miễn phí trọn bộ gộp/tách/nén PDF tại máy, 65+ tiện ích và sao lưu về tài khoản cá nhân.',
      ],
      image: tplStrategyImg,
      templateId: 'ws_ppt_thesis',
      cta: isEn ? 'Open Thesis Defense Deck' : 'Mở mẫu Slide Khóa luận',
    },
  };

  const currentRole = rolePlaybooks[activeRole];

  // Transparent Pricing Plans (live synced with cmsConfig)
  const plans: Array<{
    code: PlanCode;
    name: string;
    subtitle: string;
    monthlyPrice: number;
    featured?: boolean;
    cta: string;
    highlights: string[];
  }> = [
    {
      code: 'student_free',
      name: isEn ? 'Student & Learner' : 'Học sinh · Sinh viên',
      subtitle: isEn
        ? 'Full essential office suite for study, thesis & group projects.'
        : 'Đầy đủ công cụ học tập, làm khóa luận, thuyết trình và nén PDF nộp bài.',
      monthlyPrice: studentPriceEffective,
      cta: isEn ? 'Start Free Now' : 'Dùng miễn phí ngay',
      highlights: [
        isEn ? 'VinaDoc, VinaSheet & VinaSlide standard export' : 'Soạn VinaDoc, VinaSheet & VinaSlide xuất chuẩn',
        isEn ? '100% local VinaPDF (merge, split, fill, compress <2MB)' : 'VinaPDF 100% tại máy (gộp, tách, điền form, nén <2MB)',
        isEn ? 'All 65+ Vietnamese utilities 0 VND' : 'Toàn bộ 65+ tiện ích văn phòng 0đ',
        isEn ? 'VinaBook, VinaChat 1-1 & Private Archive Vault' : 'VinaBook, VinaChat 1-1 & Kho lưu trữ bài viết',
      ],
    },
    {
      code: 'basic',
      name: isEn ? 'Personal Plus' : 'Cá nhân Linh hoạt',
      subtitle: isEn
        ? 'For freelancers, specialists & daily office productivity.'
        : 'Dành cho nhân viên văn phòng, freelancer & chủ shop làm việc mỗi ngày.',
      monthlyPrice: basicPriceEffective,
      cta: isEn ? 'Try Personal Plan' : 'Đăng ký Cá nhân',
      highlights: [
        isEn ? 'Everything in Student + Decree 30 1-click formatting' : 'Mọi tính năng gói Sinh viên + Chuẩn hóa NĐ 30 1 chạm',
        isEn ? 'VinaSlide SmartArt, Presenter Studio & Laser ink' : 'VinaSlide SmartArt, Phòng Diễn giả & Tia Laser',
        isEn ? 'VinaData VAT OCR & VietQR invoice tools' : 'Quét OCR hóa đơn VAT & tạo hóa đơn VietQR',
        isEn ? 'VinaDrive Cloud + Google Account Backup' : 'Ổ đĩa VinaDrive & Sao lưu tài khoản Google',
      ],
    },
    {
      code: 'pro',
      name: isEn ? 'VinaOffice Pro' : 'VinaOffice Pro Toàn diện',
      subtitle: isEn
        ? 'Complete 9-in-1 AI suite for managers, accountants & fast teams.'
        : 'Trọn bộ 9 phân hệ AI cao cấp nhất cho quản lý, kế toán và đội nhóm tăng tốc.',
      monthlyPrice: proPriceEffective,
      featured: true,
      cta: isEn ? 'Start Pro Free Trial' : 'Dùng thử Pro ngay',
      highlights: [
        isEn ? 'AI Forecast 3 scenarios, Goal Seek & Legal Radar' : 'Dự báo AI 3 kịch bản, Goal Seek & Radar Pháp lý',
        isEn ? 'Live Sync (VinaSheet → VinaDoc & VinaSlide)' : 'Đồng bộ số liệu sống 1-chạm giữa Sheet, Doc & Slide',
        isEn ? 'VinaSlide Recording, AI Speaker Coach, QR Q&A & Remote' : 'Ghi hình Slide, AI Speaker Coach, QR Q&A & Remote',
        isEn ? 'VinaFlow 4-step Approval + Real SHA-256 & QR Seal' : 'Trình ký VinaFlow 4 bước + Niêm phong SHA-256 & Tem QR',
        isEn ? '3.6cm Red Corporate Seal, Anti-leak Watermark & VinaCall' : 'Mộc đỏ 3.6cm, Watermark chống rò rỉ & Gọi Video VinaCall',
      ],
    },
    {
      code: 'enterprise',
      name: isEn ? 'Enterprise & VAT' : 'Doanh nghiệp · VAT',
      subtitle: isEn
        ? 'Multi-department deployment, RBAC permissions & official VAT invoice.'
        : 'Triển khai đa phòng ban, phân quyền quản trị & xuất hóa đơn đỏ VAT đầy đủ.',
      monthlyPrice: entPriceEffective,
      cta: isEn ? 'Request VAT Quote' : 'Nhận báo giá VAT',
      highlights: [
        isEn ? 'All VinaOffice Pro capabilities + dedicated VinaHub space' : 'Toàn bộ tính năng Pro + không gian VinaHub riêng',
        isEn ? 'Role-based admin console & company-wide templates' : 'Quản trị phân quyền phòng ban & kho biểu mẫu công ty',
        isEn ? 'Full e-VAT invoice, SLA contract & onboarding training' : 'Xuất hóa đơn điện tử VAT, hợp đồng SLA & đào tạo đội ngũ',
        isEn ? 'Priority technical hotline & custom workflow setup' : 'Hotline kỹ thuật ưu tiên & cấu hình luồng trình ký riêng',
      ],
    },
  ];

  // Comprehensive FAQ list
  const faqItems = useMemo(
    () => [
      {
        q: isEn
          ? 'Are VinaDoc, VinaSheet, and VinaSlide files 100% compatible with Microsoft Office?'
          : 'File làm trên VinaDoc, VinaSheet, VinaSlide có mở chuẩn trên Microsoft Office không?',
        a: isEn
          ? 'Yes. You can import and export standard .DOCX, .XLSX, .PPTX, and .PDF files directly. Formulas, tables, Decree 30 margins, and slide layouts remain clean when sent to clients, banks, or government agencies.'
          : 'Hoàn toàn chuẩn. Bạn có thể mở trực tiếp và xuất ra file .DOCX, .XLSX, .PPTX và .PDF tiêu chuẩn quốc tế. Công thức bảng tính, lề chuẩn Nghị định 30 và bố cục slide đều được bảo toàn khi gửi đối tác hoặc cơ quan nhà nước.',
      },
      {
        q: isEn
          ? 'Is VinaPDF truly processed locally without uploading confidential contracts?'
          : 'VinaPDF có thật sự xử lý 100% tại máy mà không tải hợp đồng mật lên mạng không?',
        a: isEn
          ? 'Yes. All VinaPDF operations—filling forms, stamping 3.6cm red seals, adding recipient watermarks, merging, splitting, comparing, and compressing under 2MB—run directly inside your browser memory. Zero files leave your device.'
          : 'Đúng vậy. Mọi thao tác trong VinaPDF như điền Form, đóng mộc đỏ 3.6cm, đóng dấu giáp lai, gắn Watermark chống rò rỉ, gộp/tách trang, so sánh và nén dưới 2MB đều chạy trực tiếp trên trình duyệt máy bạn — tuyệt đối không tải file mật lên máy chủ trung gian.',
      },
      {
        q: isEn
          ? 'How do 24-hour editing, delete confirmation, and the Archive Vault work on VinaBook?'
          : 'Tính năng sửa bài/video 24h, xác nhận xóa và Kho lưu trữ trên VinaBook hoạt động thế nào?',
        a: isEn
          ? 'Authors can edit post copy, formatting (bold, highlight, fonts), and even replace attached videos for a full 24 hours after publishing. Whenever you delete a post or video, VinaOffice prompts a confirmation dialog and lets you move it to your private Archive Vault instead—so you can restore it back to the Feed anytime.'
          : 'Tác giả có thể chỉnh sửa nội dung, định dạng in đậm/tô sáng/kiểu chữ và thay cả video đính kèm trong suốt 24 giờ sau khi đăng. Khi bấm xóa bất kỳ bài viết hay video nào, hệ thống luôn hỏi xác nhận trước và cho phép chọn "Chuyển vào Lưu trữ" để cất vào Kho lưu trữ riêng tư, cần là khôi phục lên Bảng tin ngay.',
      },
      {
        q: isEn
          ? 'What makes VinaSlide Studio Pro stand out from traditional presentation tools?'
          : 'VinaSlide Studio Pro có gì vượt trội hơn phần mềm làm slide thông thường?',
        a: isEn
          ? 'Beyond standard slide editing and .PPTX export, VinaSlide includes 1-click SmartArt diagramming, Agency Auto-Layout, a full Presenter Studio (laser pointer, live annotation, screen+webcam recording), AI Speaker Coach pace analysis, live audience QR Q&A, and phone remote control.'
          : 'Ngoài soạn slide và xuất .PPTX, VinaSlide tích hợp sẵn tạo sơ đồ SmartArt tự động, Auto-Layout chuẩn Agency, Phòng Diễn giả có tia laser/bút vẽ/ghi hình webcam kèm màn hình, AI Speaker Coach chấm tốc độ nói, QR Hỏi đáp khán giả trực tiếp và điều khiển chuyển slide bằng điện thoại.',
      },
      {
        q: isEn
          ? 'How does 1-click Live Sync between VinaSheet, VinaDoc, and VinaSlide work?'
          : 'Cơ chế Đồng bộ số liệu sống 1-chạm giữa VinaSheet, VinaDoc và VinaSlide hoạt động ra sao?',
        a: isEn
          ? 'Inside VinaHub, you link key cells or tables from your financial spreadsheet into your Word report and Slide deck. Whenever numbers change in VinaSheet, one click updates every linked figure simultaneously—eliminating manual copy-paste mismatches.'
          : 'Trong VinaHub, bạn gắn các ô số liệu hoặc bảng tổng hợp từ VinaSheet vào báo cáo VinaDoc và trang KPI trên VinaSlide. Khi số liệu kế toán thay đổi, chỉ cần bấm 1 nút là mọi con số trên văn bản và slide tự động cập nhật đồng bộ.',
      },
      {
        q: isEn
          ? 'Can we use VinaOffice on phones and tablets, or install it as an app?'
          : 'Có thể dùng VinaOffice trên điện thoại, máy tính bảng và cài như ứng dụng riêng không?',
        a: isEn
          ? 'Yes. VinaOffice AI is a full Progressive Web App (PWA) with responsive mobile navigation. Tap "Install App" on Windows, macOS, Android, or iOS to pin it to your home screen and open documents, VinaChat, VinaCall, and 65+ utilities instantly.'
          : 'Có. VinaOffice AI hỗ trợ cài đặt chuẩn PWA trên Windows, macOS, iOS và Android với giao diện tối ưu cảm ứng. Bạn chỉ cần bấm nút "Cài ứng dụng" để đưa biểu tượng ra màn hình chính, mở tài liệu, VinaChat, VinaCall và 65+ tiện ích nhanh như app gốc.',
      },
      {
        q: isEn
          ? 'How is my account data backed up and isolated across devices?'
          : 'Dữ liệu tài khoản có được đồng bộ đa thiết bị và bảo vệ riêng tư không?',
        a: isEn
          ? 'Every user workspace, VinaDrive folder, Archive Vault, and approval history is isolated per authenticated account with strict cloud security rules. You can also export full personal backups or sync with your Google account anytime.'
          : 'Toàn bộ tài liệu, thư mục VinaDrive, Kho lưu trữ bài viết và lịch sử trình ký được tách biệt nghiêm ngặt theo từng tài khoản đăng nhập. Bạn có thể đăng nhập Google để đồng bộ mượt giữa máy tính – điện thoại và chủ động xuất bản sao lưu bất cứ lúc nào.',
      },
      {
        q: isEn
          ? 'Do you issue official Vietnamese VAT invoices and support enterprise onboarding?'
          : 'VinaOffice có xuất hóa đơn đỏ VAT và hỗ trợ triển khai cho doanh nghiệp không?',
        a: isEn
          ? 'Yes. All Pro and Enterprise plans support official electronic VAT invoices, formal service contracts, department permission setup, and direct onboarding support via our hotline.'
          : 'Có đầy đủ. Các gói VinaOffice Pro và Doanh nghiệp đều hỗ trợ xuất hóa đơn điện tử VAT hợp lệ, ký hợp đồng dịch vụ, cài đặt phân quyền theo phòng ban và hướng dẫn trực tiếp cho đội ngũ nhân sự.',
      },
    ],
    [isEn]
  );

  const navLinks = [
    { id: 'utilities', label: isEn ? `Utilities (${visibleUtilityCount})` : `Tiện ích (${visibleUtilityCount})` },
    { id: 'ecosystem', label: isEn ? '9 Ecosystems' : '9 Phân hệ' },
    { id: 'compare', label: isEn ? 'Compare' : 'So sánh' },
    { id: 'roles', label: isEn ? 'Use Cases' : 'Ứng dụng' },
    { id: 'pricing', label: isEn ? 'Pricing' : 'Bảng giá' },
  ];

  const subMenuCategories: { id: UtilityCategoryKey; labelVi: string; labelEn: string }[] = [
    { id: 'featured', labelVi: 'Nổi bật', labelEn: 'Featured' },
    { id: 'drafting', labelVi: 'Soạn thảo & Brand Kit', labelEn: 'Drafting & Brand' },
    { id: 'finance', labelVi: 'Tài chính · Lương · Quỹ', labelEn: 'Finance & Payroll' },
    { id: 'legal', labelVi: 'Pháp chế & Ký ZIP', labelEn: 'Legal & eSign' },
    { id: 'pdf_data', labelVi: 'PDF · OCR · Ảnh 0đ', labelEn: 'PDF · OCR · Photo' },
    { id: 'team', labelVi: 'VinaBoard · CRM · Task', labelEn: 'Board · CRM · Team' },
    { id: 'all', labelVi: `Tất cả (${visibleUtilityCount})`, labelEn: `All (${visibleUtilityCount})` },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors selection:bg-blue-600 selection:text-white">
      {/* OPTIONAL ADMIN ANNOUNCEMENT BAR */}
      {cmsConfig.announcementEnabled && cmsConfig.announcementText.trim() && (
        <div
          className={`w-full px-4 py-2 text-center text-xs font-medium border-b ${
            cmsConfig.announcementType === 'warning'
              ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-900/60'
              : cmsConfig.announcementType === 'promo'
              ? 'bg-blue-600 text-white border-blue-700'
              : 'bg-slate-900 text-slate-100 border-slate-800'
          }`}
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-3 flex-wrap">
            <span>{cmsConfig.announcementText}</span>
            <button
              type="button"
              onClick={() => scrollToSection('pricing')}
              className="underline underline-offset-2 font-semibold hover:opacity-80"
            >
              {isEn ? 'View plans' : 'Xem ưu đãi'}
            </button>
          </div>
        </div>
      )}

      {/* STICKY TOP NAVIGATION BAR (3-ZONE CONTRACT, ALWAYS FOLLOWS ON SCROLL) */}
      <header className="sticky top-0 z-50 w-full bg-white/92 dark:bg-slate-950/92 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Identity */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="flex items-center gap-2.5 shrink-0 text-left group"
          >
            <img
              src={BRAND_LOGO_URL}
              alt="VinaOffice AI"
              className="w-9 h-9 min-w-9 min-h-9 aspect-square rounded-xl object-contain shrink-0 select-none"
            />
            <div className="leading-tight">
              <div className="text-base font-extrabold tracking-tight text-slate-950 dark:text-white">
                VinaOffice <span className="text-blue-600 dark:text-blue-400">AI</span>
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hidden sm:block">
                {isEn ? '9-in-1 Vietnamese Office Suite' : 'Hệ sinh thái Văn phòng 9-trong-1'}
              </div>
            </div>
          </button>

          {/* Zone 2: Single-line Primary Nav */}
          <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Controls & Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton lang={lang} variant="header" />
            </div>

            <button
              type="button"
              onClick={() => onChangeLang(isEn ? 'vi' : 'en')}
              className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
              title={isEn ? 'Switch to Vietnamese' : 'Chuyển sang Tiếng Anh'}
            >
              {isEn ? 'VI' : 'EN'}
            </button>

            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label={darkMode ? 'Light mode' : 'Dark mode'}
              className="h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isSignedIn ? (
              <button
                type="button"
                onClick={onEnterWorkspace}
                className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                {userPhotoUrl ? (
                  <img
                    src={userPhotoUrl}
                    alt={userDisplayName || 'Account'}
                    className="w-5 h-5 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <User className="w-4 h-4" />
                )}
                <span>{isEn ? 'Open Workspace' : 'Vào phần mềm'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={openMemberLoginModal}
                  className="hidden sm:inline-flex h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-900 items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Sign In' : 'Đăng nhập'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => requestOneTapTrial()}
                  className="h-9 px-3.5 sm:px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <span>{isEn ? 'Try Free' : 'Dùng thử miễn phí'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label="Toggle menu"
              className="lg:hidden h-9 w-9 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* SECONDARY SUB-MENU BAR: UTILITIES HUB QUICK LAUNCHER */}
        <div className="border-t border-slate-200/70 dark:border-slate-800/70 bg-slate-50/90 dark:bg-slate-900/90 relative">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto no-scrollbar py-1">
              <button
                type="button"
                onClick={() => setUtilitiesSubMenuOpen((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                  utilitiesSubMenuOpen
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-blue-400'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" style={utilitiesSubMenuOpen ? { color: '#fff' } : undefined} />
                <span>{isEn ? `Utilities Menu (${visibleUtilityCount})` : `Menu Tiện ích (${visibleUtilityCount})`}</span>
                <ChevronDown className={`w-3.5 h-3.5 transition-transform ${utilitiesSubMenuOpen ? 'rotate-180' : ''}`} />
              </button>

              <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 shrink-0 mx-0.5" />

              {subMenuCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleSelectSubMenuCategory(cat.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    landingUtilCategory === cat.id
                      ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isEn ? cat.labelEn : cat.labelVi}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => scrollToSection('utilities')}
              className="hidden md:inline-flex items-center gap-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0"
            >
              <span>{isEn ? 'Open all 0đ tools' : 'Mở ngay 0đ'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Interactive Mega Sub-Menu Dropdown */}
          {utilitiesSubMenuOpen && (
            <div className="absolute left-0 right-0 top-full z-50 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {isEn
                        ? 'Launch Top Utilities Instantly (No Sign-in Required)'
                        : 'Mở dùng thử ngay các Siêu Tiện ích 0đ ngay tại Trang giới thiệu'}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Click any utility below to run it directly, or browse all categories below.'
                        : 'Bấm trực tiếp vào bất kỳ công cụ nào bên dưới để chạy ngay hoặc xem đủ 73 công cụ ở mục Trung tâm Tiện ích.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUtilitiesSubMenuOpen(false)}
                    aria-label={isEn ? 'Close' : 'Đóng'}
                    className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {featuredSubMenuTools.map((tool) => {
                    const Icon = tool.icon;
                    return (
                      <button
                        key={tool.id}
                        type="button"
                        onMouseEnter={() => onPrefetchUtility?.(tool.id)}
                        onClick={() => handleOpenLandingUtility(tool.id)}
                        className="flex items-start gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/70 dark:bg-slate-900/70 text-left transition-colors"
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tool.iconStyle}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {isEn ? tool.titleEn : tool.titleVi}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                            {isEn ? tool.descEn : tool.descVi}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {subMenuCategories.map((cat) => (
                      <button
                        key={`dd_${cat.id}`}
                        type="button"
                        onClick={() => handleSelectSubMenuCategory(cat.id)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:border-blue-400 hover:text-blue-600"
                      >
                        {isEn ? cat.labelEn : cat.labelVi}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSelectSubMenuCategory('all')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <span>{isEn ? `Explore all ${visibleUtilityCount} utilities` : `Xem toàn bộ ${visibleUtilityCount} tiện ích`}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Drawer */}
        {mobileNavOpen && (
          <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="px-3 py-2.5 rounded-lg text-left text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => scrollToSection('consultation')}
                className="px-3 py-2.5 rounded-lg text-left text-sm font-semibold text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/40"
              >
                {isEn ? 'Request Quote' : 'Tư vấn & VAT'}
              </button>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {!isSignedIn && (
                <button
                  type="button"
                  onClick={openMemberLoginModal}
                  className="flex-1 h-10 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100"
                >
                  {isEn ? 'Member Sign In' : 'Đăng nhập Thành viên'}
                </button>
              )}
              <PWAInstallButton lang={lang} variant="header" />
            </div>
          </div>
        )}
      </header>

      <main>
        {/* ============================================================
            SECTION 1: EDITORIAL HERO (2-COLUMN SPLIT, ITEMS-STRETCH)
        ============================================================ */}
        <section className="relative pt-6 pb-8 lg:pt-8 lg:pb-10 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
              {/* Left Column: Typography + 1-Tap Launch */}
              <div className="lg:col-span-6 flex flex-col justify-between space-y-5">
                <div className="space-y-3">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                    {isEn
                      ? 'VINAOFFICE AI · VIETNAMESE ALL-IN-ONE OFFICE ECOSYSTEM'
                      : 'VINAOFFICE AI · HỆ SINH THÁI VĂN PHÒNG TOÀN DIỆN CHO NGƯỜI VIỆT'}
                  </p>

                  <h1 className="text-3xl sm:text-4xl lg:text-[46px] font-extrabold tracking-tight leading-[1.1] text-slate-950 dark:text-white">
                    {isEn
                      ? 'Nine office & team systems unified in one workspace.'
                      : 'Một nền tảng hợp nhất 9 phân hệ văn phòng & kết nối đội ngũ.'}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                    {isEn
                      ? 'Draft Decree 30 documents, run AI financial forecasts, present with Studio Pro slides, process confidential PDFs 100% locally, route SHA-256 approvals, scan VAT invoices, and collaborate via VinaBook, VinaChat & VinaCall—without switching apps.'
                      : 'Soạn thảo chuẩn Nghị định 30, dự báo bảng tính AI, thuyết trình VinaSlide Studio Pro, xử lý PDF 100% tại máy, trình ký SHA-256, quét OCR hóa đơn VAT và trao đổi ngay trên VinaBook · VinaChat · VinaCall — không cần mua lẻ 5 phần mềm.'}
                  </p>
                </div>

                {/* 1-Tap Email Trial or Instant Enter */}
                <div className="space-y-2.5 max-w-xl">
                  {isSignedIn ? (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={onEnterWorkspace}
                        className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors shadow-sm"
                      >
                        <span>
                          {isEn ? 'Continue to Your Workspace' : 'Tiếp tục vào Không gian làm việc'}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => scrollToSection('ecosystem')}
                        className="h-12 px-5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                      >
                        {isEn ? 'Explore All 9 Modules' : 'Xem chi tiết 9 phân hệ'}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleHeroTrialSubmit} className="space-y-2.5">
                      <div className="flex flex-col sm:flex-row gap-2.5">
                        <div className="relative flex-1">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="email"
                            value={heroEmail}
                            onChange={(e) => {
                              setHeroEmail(e.target.value);
                              if (heroEmailError) setHeroEmailError('');
                            }}
                            placeholder={
                              isEn
                                ? 'Enter work or student email...'
                                : 'Nhập email công việc hoặc sinh viên...'
                            }
                            className="w-full h-12 pl-10 pr-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-12 px-6 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors shrink-0 shadow-sm"
                        >
                          <span>{isEn ? 'Launch Free Trial' : 'Mở dùng thử ngay'}</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                      {heroEmailError && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {heroEmailError}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                        <span>{isEn ? 'No credit card required' : 'Không cần thẻ tín dụng'}</span>
                        <span>·</span>
                        <span>{isEn ? '0 VND Student tier' : 'Gói Sinh viên 0đ'}</span>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={openMemberLoginModal}
                          className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          {isEn ? 'Already a member? Sign in' : 'Đã có tài khoản? Đăng nhập'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Unboxed inline capability metadata line */}
                <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
                  <span>VinaDoc NĐ 30</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>VinaSheet AI</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>VinaSlide Studio</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>VinaBook · Chat · Call</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>VinaPDF 0% Upload</span>
                  <span className="text-slate-300 dark:text-slate-700">·</span>
                  <span>VinaFlow SHA-256</span>
                </div>
              </div>

              {/* Right Column: Full-bleed Editorial Studio Visual */}
              <div className="lg:col-span-6 flex flex-col">
                <div className="relative flex-1 min-h-[250px] sm:min-h-[300px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
                  <EditorialImage
                    src={heroBoardroomImg}
                    alt={
                      isEn
                        ? 'Vietnamese executive workspace powered by VinaOffice AI'
                        : 'Không gian làm việc chuyên nghiệp cùng hệ sinh thái VinaOffice AI'
                    }
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-transparent p-4 sm:p-5">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 text-white">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-widest text-blue-300">
                          {isEn ? 'BUILT FOR VIETNAMESE WORKFLOWS' : 'THIẾT KẾ RIÊNG CHO QUY TRÌNH VIỆT NAM'}
                        </p>
                        <p className="text-sm sm:text-base font-semibold mt-1">
                          {isEn
                            ? 'Standard .DOCX · .XLSX · .PPTX · Local PDF · Team Social & Calls'
                            : 'Chuẩn .DOCX · .XLSX · .PPTX · PDF tại máy · Mạng nội bộ & Gọi Video'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => scrollToSection('ecosystem')}
                        className="self-start sm:self-auto px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 backdrop-blur-sm border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1.5 transition-colors shrink-0"
                      >
                        <span>{isEn ? 'Explore 9 Modules' : 'Xem 9 Phân hệ'}</span>
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* 4-Column Quantitative Proof Strip */}
            <div className="mt-7 pt-5 border-t border-slate-200/80 dark:border-slate-800/80 grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
              {[
                {
                  value: '09',
                  label: isEn ? 'Unified Office & Team Modules' : 'Phân hệ Văn phòng & Giao tiếp',
                  sub: isEn ? 'Doc, Sheet, Slide, Social, PDF, Flow, Hub, Data, Drive' : 'Doc, Sheet, Slide, Book/Chat/Call, PDF, Flow, Hub, Data, Drive',
                },
                {
                  value: '65+',
                  label: isEn ? 'Free Built-in Utilities' : 'Tiện ích văn phòng 0đ',
                  sub: isEn ? 'VietQR, VCB rates, PIT/SI, PDF local, OCR & converters' : 'VietQR, tỷ giá VCB, thuế TNCN/BHXH, PDF tại máy & đổi định dạng',
                },
                {
                  value: '100%',
                  label: isEn ? 'Standard Office & Local PDF' : 'Tương thích Office & PDF tại máy',
                  sub: isEn ? 'Read/export .DOCX/.XLSX/.PPTX · Zero server PDF upload' : 'Đọc/xuất .DOCX/.XLSX/.PPTX · Không đẩy file mật lên server',
                },
                {
                  value: `${roiMetrics.savingsPct}%`,
                  label: isEn ? 'Average License Cost Saved' : 'Tiết kiệm chi phí bản quyền',
                  sub: isEn ? 'Compared to paying 4–5 separate SaaS office tools' : 'So với mua rời bộ văn phòng, PDF, ký số và phần mềm chat',
                },
              ].map((stat) => (
                <div key={stat.label} className="space-y-1">
                  <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-950 dark:text-white tabular-nums">
                    {stat.value}
                  </div>
                  <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {stat.label}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {stat.sub}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 1.5: LIVE INTERACTIVE UTILITIES HUB (73+ 0Đ TOOLS)
        ============================================================ */}
        <section id="utilities" className="py-9 lg:py-12 scroll-mt-28 bg-white dark:bg-slate-950 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="max-w-3xl space-y-1.5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                  {isEn ? `LIVE UTILITIES HUB · ${visibleUtilityCount} TOOLS` : `TRUNG TÂM TIỆN ÍCH TRỰC TIẾP · ${visibleUtilityCount} CÔNG CỤ 0Đ`}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                  {isEn
                    ? 'Try any office utility directly—no setup, runs locally in your browser.'
                    : 'Dùng trực tiếp ngay mọi tiện ích văn phòng — mở chạy tức thì không cần cài đặt.'}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  {isEn
                    ? 'Use the top sub-menu bar or search below to launch VinaBoard, VinaCRM, Payroll Net/Gross ZIP, SME Cashflow, Batch eSign ZIP, Photo Lab & more.'
                    : 'Dùng thanh Menu phụ phía trên hoặc gõ tìm không dấu bên dưới để mở ngay VinaBoard, VinaCRM, Lương Net/Gross ZIP, Sổ Thu Chi, Ký hàng loạt ZIP, Xưởng Ảnh 0đ…'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => requestOneTapTrial()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold whitespace-nowrap self-start md:self-auto hover:opacity-90 transition-opacity"
              >
                <span>{isEn ? 'Open Full Workspace' : 'Mở toàn bộ Không gian làm việc'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <OfficeUtilitiesDirectory
              lang={lang}
              disabledToolIds={disabledToolIds}
              externalCategory={landingUtilCategory}
              onCategoryChange={setLandingUtilCategory}
              onPrefetchTool={onPrefetchUtility}
              onLaunchTool={handleOpenLandingUtility}
            />
          </div>
        </section>

        {/* ============================================================
            SECTION 2: INTERACTIVE 9-MODULE DEEP-DIVE EXPLORER
        ============================================================ */}
        <section id="ecosystem" className="py-9 lg:py-12 scroll-mt-28 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                {isEn ? 'COMPLETE PRODUCT ARCHITECTURE' : 'TOÀN CẢNH 9 PHÂN HỆ TRONG VINAOFFICE AI'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Every tool your organization runs on—engineered to work as one.'
                  : 'Mọi công cụ doanh nghiệp và cá nhân cần — thiết kế liền mạch trong một phần mềm.'}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Select any module below to inspect its exact capabilities, Vietnamese standards, and launch a live template immediately.'
                  : 'Chọn từng phân hệ bên dưới để xem chi tiết tính năng thực tế, tiêu chuẩn Việt Nam được tích hợp sẵn và mở dùng thử ngay.'}
              </p>
            </div>

            {/* 9-Module Selector Grid */}
            <div
              className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2"
              role="tablist"
              aria-label={isEn ? 'VinaOffice Modules' : 'Các phân hệ VinaOffice'}
            >
              {moduleList.map((modId) => {
                const mod = modulesData[modId];
                const IconComp = mod.icon;
                const active = activeModule === modId;
                return (
                  <button
                    key={modId}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveModule(modId)}
                    className={`px-2.5 py-2 rounded-xl border text-left transition-all flex flex-col gap-1.5 ${
                      active
                        ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950 border-slate-950 dark:border-white shadow-sm'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <IconComp
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-blue-400 dark:text-blue-600' : 'text-blue-600 dark:text-blue-400'
                      }`}
                    />
                    <span className="text-xs font-bold leading-snug">{mod.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Module Deep-Dive Card */}
            <div className="rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
                {/* Left: Deep-Dive Details */}
                <div className="lg:col-span-7 p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-5">
                  <div className="space-y-2.5">
                    <p className="text-xs font-bold uppercase tracking-[0.16em] text-blue-600 dark:text-blue-400">
                      {currentModule.eyebrow}
                    </p>
                    <h3 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-tight">
                      {currentModule.title}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {currentModule.summary}
                    </p>
                  </div>

                  {/* 4 Concrete Capability Blocks */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentModule.features.map((feat) => (
                      <div
                        key={feat.title}
                        className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 space-y-1"
                      >
                        <h4 className="text-xs sm:text-sm font-bold text-slate-950 dark:text-white flex items-start gap-1.5">
                          <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                          <span>{feat.title}</span>
                        </h4>
                        <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed pl-5">
                          {feat.detail}
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Action Row */}
                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <button
                      type="button"
                      onClick={() => requestOneTapTrial(currentModule.templateId)}
                      className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                    >
                      <span>{currentModule.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('compare')}
                      className="text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white transition-colors"
                    >
                      {isEn ? 'Compare with traditional office →' : 'So sánh với bộ văn phòng cũ →'}
                    </button>
                  </div>
                </div>

                {/* Right: Studio Visual + 3 Key Specs */}
                <div className="lg:col-span-5 bg-slate-100 dark:bg-slate-900 border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 flex flex-col justify-between">
                  <div className="relative flex-1 min-h-[210px]">
                    <EditorialImage
                      src={currentModule.image}
                      alt={currentModule.title}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 sm:p-5 bg-white dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {currentModule.imageCaption}
                    </p>
                    <div className="grid grid-cols-3 gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                      {currentModule.metrics.map((m) => (
                        <div key={m.label}>
                          <div className="text-xs sm:text-sm font-extrabold text-slate-950 dark:text-white tabular-nums">
                            {m.value}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-tight">
                            {m.label}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 3: END-TO-END CONNECTED WORKFLOW (01 -> 04)
        ============================================================ */}
        <section id="workflow" className="py-9 lg:py-12 scroll-mt-16 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
              <div className="lg:col-span-7 space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                  {isEn ? 'CONNECTED OFFICE PIPELINE' : 'QUY TRÌNH KHÉP KÍN KHÔNG ĐỨT GÃY'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                  {isEn
                    ? 'From raw invoice scan to boardroom deck and signed archive in one continuous flow.'
                    : 'Từ lúc quét hóa đơn đến khi trình bày slide, ký số và lưu trữ nội bộ — tất cả trên một đường thẳng.'}
                </h2>
              </div>
              <p className="lg:col-span-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {isEn
                  ? 'Instead of copying files between disconnected apps and chat groups, every VinaOffice module shares live numbers, approval status, and cloud archives.'
                  : 'Thay vì tải lên tải xuống qua hàng loạt phần mềm rời rạc và nhóm chat trôi file, mọi phân hệ của VinaOffice chia sẻ chung số liệu sống, trạng thái trình ký và kho lưu trữ bảo mật.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  step: '01.',
                  modules: 'VinaData · VinaSheet',
                  title: isEn ? 'Capture & Forecast Data' : 'Thu thập & Dự báo số liệu',
                  desc: isEn
                    ? 'Batch-scan VAT invoices with duplicate guard into VinaSheet, run =THUETNCN()/Goal Seek, and model 3 financial scenarios.'
                    : 'Quét OCR hóa đơn VAT chống trùng đổ thẳng vào VinaSheet, chạy hàm =THUETNCN(), Goal Seek và mô phỏng 3 kịch bản tài chính.',
                },
                {
                  step: '02.',
                  modules: 'VinaHub · VinaDoc · VinaSlide',
                  title: isEn ? 'Auto-Sync Reports & Pitch Decks' : 'Đồng bộ Báo cáo & Slide 1-chạm',
                  desc: isEn
                    ? 'Push live spreadsheet figures into Decree 30 reports and Agency-styled VinaSlide decks with SmartArt & QR Q&A.'
                    : 'Đẩy số liệu sống từ bảng tính sang văn bản Nghị định 30 và slide thuyết trình có SmartArt, Phòng Diễn giả & QR Q&A.',
                },
                {
                  step: '03.',
                  modules: 'VinaPDF · VinaFlow',
                  title: isEn ? 'Stamp Locally & Seal SHA-256' : 'Đóng mộc tại máy & Trình ký SHA-256',
                  desc: isEn
                    ? 'Apply 3.6cm red seals and anti-leak watermarks 100% in browser, then complete 4-step approval with verifiable QR stamps.'
                    : 'Đóng mộc đỏ 3.6cm, Watermark định danh 100% tại máy rồi hoàn tất trình ký 4 cấp kèm mã băm SHA-256 và tem QR.',
                },
                {
                  step: '04.',
                  modules: 'VinaBook · VinaChat · VinaDrive',
                  title: isEn ? 'Share, Call & Archive Safely' : 'Trao đổi, Gọi Video & Lưu trữ an toàn',
                  desc: isEn
                    ? 'Publish announcements or videos on VinaBook (24h edit + Archive Vault), discuss in VinaChat/VinaCall, and back up in VinaDrive.'
                    : 'Đăng thông báo/video trên VinaBook (sửa 24h + Kho lưu trữ), trao đổi trực tiếp qua VinaChat/VinaCall và lưu gọn trên VinaDrive.',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-2xl font-extrabold tracking-tight text-blue-600 dark:text-blue-400 tabular-nums">
                        {item.step}
                      </span>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        {item.modules}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-slate-950 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 4: DETAILED COMPARISON MATRIX
        ============================================================ */}
        <section id="compare" className="py-9 lg:py-12 scroll-mt-16 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                {isEn ? 'TRANSPARENT COMPARISON' : 'BẢNG SO SÁNH THỰC TẾ'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Why Vietnamese teams replace 5 fragmented subscriptions with VinaOffice AI.'
                  : 'Vì sao đội ngũ Việt Nam chuyển từ 5 phần mềm rời rạc sang VinaOffice AI.'}
              </h2>
            </div>

            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[720px]">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
                      <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 w-[38%]">
                        {isEn ? 'Capability / Criterion' : 'Tiêu chí đánh giá'}
                      </th>
                      <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400 bg-blue-50/70 dark:bg-blue-950/30 w-[22%]">
                        VinaOffice AI
                      </th>
                      <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 w-[20%]">
                        {isEn ? 'Traditional Office' : 'Bộ văn phòng truyền thống'}
                      </th>
                      <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-400 w-[20%]">
                        {isEn ? 'Fragmented SaaS Tools' : 'Mua lẻ nhiều công cụ'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/80 text-xs sm:text-sm">
                    {comparisonRows.map((row) => (
                      <tr
                        key={row.criterion}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-900/40 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {row.criterion}
                        </td>
                        <td className="py-2.5 px-4 font-bold text-blue-700 dark:text-blue-300 bg-blue-50/40 dark:bg-blue-950/20">
                          <span className="inline-flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                            <span>{row.vina}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Minus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>{row.traditional}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-500 dark:text-slate-400">
                          {row.fragmented}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 5: ROLE-BASED PLAYBOOKS (5 REAL PERSONAS)
        ============================================================ */}
        <section id="roles" className="py-9 lg:py-12 scroll-mt-16 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                {isEn ? 'TAILORED BY DEPARTMENT & ROLE' : 'ỨNG DỤNG THỰC TẾ THEO TỪNG VAI TRÒ'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Built for every desk—from accounting and legal to university students.'
                  : 'Tối ưu cho từng vị trí — từ kế toán, pháp chế, quản lý đến sinh viên.'}
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(['hr', 'finance', 'legal', 'team', 'student'] as RoleTabId[]).map((roleId) => {
                const role = rolePlaybooks[roleId];
                const IconComp = role.icon;
                const active = activeRole === roleId;
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => setActiveRole(roleId)}
                    className={`h-9 px-3.5 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 border transition-colors ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <IconComp className="w-3.5 h-3.5 shrink-0" />
                    <span>{role.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-0 lg:gap-6 items-stretch rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 overflow-hidden">
              <div className="lg:col-span-7 p-5 sm:p-6 lg:p-7 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    {currentRole.label} · {currentRole.timeSaved}
                  </div>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-slate-950 dark:text-white leading-tight">
                    {currentRole.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {currentRole.summary}
                  </p>
                  <ul className="space-y-2 pt-1">
                    {currentRole.bullets.map((b) => (
                      <li key={b} className="flex items-start gap-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                        <Check className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial(currentRole.templateId)}
                    className="h-10 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <span>{currentRole.cta}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 min-h-[220px] bg-slate-100 dark:bg-slate-900">
                <EditorialImage
                  src={currentRole.image}
                  alt={currentRole.title}
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 6: INTERACTIVE ROI & SAVINGS CALCULATOR
        ============================================================ */}
        <section id="roi" className="py-9 lg:py-12 scroll-mt-16 bg-slate-950 text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
              <div className="lg:col-span-6 space-y-3.5">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-400">
                  {isEn ? 'INTERACTIVE ROI CALCULATOR' : 'TÍNH TOÁN CHI PHÍ TIẾT KIỆM THỰC TẾ'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
                  {isEn
                    ? 'Calculate how much your team saves each year.'
                    : 'Ước tính ngay ngân sách bản quyền doanh nghiệp tiết kiệm mỗi năm.'}
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  {isEn
                    ? 'Slide to your team size to compare VinaOffice Pro annual pricing against paying separately for traditional office, PDF editor, e-signature, and internal chat tools.'
                    : 'Kéo thanh quy mô nhân sự để so sánh gói VinaOffice Pro năm với chi phí mua lẻ bộ văn phòng ngoại, phần mềm PDF, ký số và ứng dụng chat nội bộ.'}
                </p>

                <div className="pt-2 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-slate-300">
                      {isEn ? 'Team Size' : 'Quy mô nhân sự'}
                    </span>
                    <span className="text-xl font-extrabold text-white tabular-nums">
                      {roiTeamSeats} {isEn ? 'members' : 'nhân sự'}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={500}
                    step={5}
                    value={roiTeamSeats}
                    onChange={(e) => setRoiTeamSeats(Number(e.target.value))}
                    aria-label={isEn ? 'Team size' : 'Quy mô nhân sự'}
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-xs text-slate-400 tabular-nums">
                    <span>5</span>
                    <span>100</span>
                    <span>250</span>
                    <span>500</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 rounded-2xl bg-slate-900 border border-slate-800 p-5 sm:p-6 space-y-4">
                <div className="space-y-1">
                  <div className="text-xs font-bold uppercase tracking-wider text-blue-400">
                    {isEn ? 'Estimated Annual Savings' : 'Tiết kiệm ước tính mỗi năm'}
                  </div>
                  <div className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white tabular-nums">
                    {formatVnd(roiMetrics.annualSavings, isEn)}
                  </div>
                  <p className="text-xs text-emerald-400 font-semibold">
                    {isEn
                      ? `Lower software spend by ~${roiMetrics.savingsPct}% + reclaim ~${roiMetrics.hoursSavedMonthly.toLocaleString('en-US')} work hours/month`
                      : `Giảm ~${roiMetrics.savingsPct}% chi phí bản quyền + tiết kiệm ~${roiMetrics.hoursSavedMonthly.toLocaleString('vi-VN')} giờ làm việc/tháng`}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                  <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="text-xs text-slate-400">
                      {isEn ? 'Fragmented 4–5 tools / year' : 'Mua lẻ 4–5 phần mềm / năm'}
                    </div>
                    <div className="text-base sm:text-lg font-bold text-slate-300 line-through mt-0.5 tabular-nums">
                      {formatVnd(roiMetrics.legacyAnnual, isEn)}
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-blue-600/15 border border-blue-500/30">
                    <div className="text-xs text-blue-300">
                      {isEn ? 'VinaOffice Pro (Annual) / year' : 'VinaOffice Pro (Gói năm) / năm'}
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-white mt-0.5 tabular-nums">
                      {formatVnd(roiMetrics.vinaAnnual, isEn)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => scrollToSection('consultation')}
                    className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors"
                  >
                    <span>{isEn ? 'Get Custom Enterprise Quote' : 'Nhận báo giá theo quy mô này'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => requestOneTapTrial()}
                    className="h-10 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-slate-200 text-sm font-semibold transition-colors"
                  >
                    {isEn ? 'Try Free First' : 'Dùng thử miễn phí trước'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 7: SECURITY, LOCAL-FIRST PRIVACY & ARCHIVE SAFETY
        ============================================================ */}
        <section id="security" className="py-9 lg:py-12 scroll-mt-16 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                {isEn ? 'SECURITY & DATA OWNERSHIP' : 'KIẾN TRÚC BẢO MẬT & CHỦ QUYỀN DỮ LIỆU'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Engineered so confidential files stay under your control.'
                  : 'Thiết kế để tài liệu mật và dữ liệu nội bộ luôn nằm trong tầm kiểm soát của bạn.'}
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  icon: Lock,
                  title: isEn ? '100% Local VinaPDF' : 'VinaPDF 100% tại máy',
                  desc: isEn
                    ? 'Form filling, 3.6cm corporate red seals, watermarks, and compression execute directly inside browser RAM—zero upload to third-party servers.'
                    : 'Điền form, đóng mộc đỏ 3.6cm, Watermark chống rò rỉ và nén file chạy trực tiếp trên trình duyệt — không gửi tài liệu mật ra ngoài.',
                },
                {
                  icon: ShieldCheck,
                  title: isEn ? 'Per-Account Cloud Isolation' : 'Cô lập dữ liệu từng tài khoản',
                  desc: isEn
                    ? 'Strict per-user database rules isolate personal documents, VinaDrive folders, and approval records across every signed-in device.'
                    : 'Quy tắc bảo mật đám mây cô lập chặt chẽ hồ sơ, thư mục VinaDrive và lịch sử duyệt theo đúng tài khoản chính chủ.',
                },
                {
                  icon: Archive,
                  title: isEn ? 'Confirm Before Delete & Archive' : 'Xác nhận xóa & Kho lưu trữ riêng',
                  desc: isEn
                    ? 'Posts, videos, and files require confirmation before removal and support moving to a private Archive Vault with 1-click restoration.'
                    : 'Xóa bài viết hay video luôn hỏi xác nhận hai bước, hỗ trợ cất vào Kho lưu trữ riêng tư để tránh mất dữ liệu ngoài ý muốn.',
                },
                {
                  icon: QrCode,
                  title: isEn ? 'SHA-256 Seal & Zero Lock-in' : 'Niêm phong SHA-256 & Không khóa dữ liệu',
                  desc: isEn
                    ? 'Verify signed documents with real SHA-256 hashes + QR stamps, and export standard .DOCX/.XLSX/.PPTX/.PDF or JSON backups anytime.'
                    : 'Kiểm chứng văn bản bằng mã băm SHA-256 thật & tem QR, đồng thời tự do xuất .DOCX/.XLSX/.PPTX/.PDF hoặc sao lưu JSON bất cứ lúc nào.',
                },
              ].map((pillar) => {
                const IconComp = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 space-y-2"
                  >
                    <div className="w-9 h-9 rounded-xl bg-blue-600/10 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                      <IconComp className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                      {pillar.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 8: TRANSPARENT PRICING (LIVE CMS SYNC)
        ============================================================ */}
        <section id="pricing" className="py-9 lg:py-12 scroll-mt-16 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                  {isEn ? 'SIMPLE, TRANSPARENT PRICING' : 'BẢNG GIÁ MINH BẠCH THEO CHU KỲ'}
                </p>
                <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                  {isEn
                    ? 'Free for students. Predictable pricing for teams.'
                    : 'Miễn phí 0đ cho sinh viên. Tối ưu chi phí cho cá nhân và doanh nghiệp.'}
                </h2>
              </div>

              {/* Billing Cycle Selector */}
              <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start">
                {(
                  [
                    { id: 'monthly', label: isEn ? '1 Mo' : '1 tháng' },
                    { id: '3m', label: isEn ? '3 Mo (-5%)' : '3 tháng (-5%)' },
                    { id: '6m', label: isEn ? '6 Mo (-10%)' : '6 tháng (-10%)' },
                    {
                      id: 'annual',
                      label: isEn
                        ? `12 Mo (-${cmsConfig.annualDiscountPct || 20}%)`
                        : `12 tháng (-${cmsConfig.annualDiscountPct || 20}%)`,
                    },
                  ] as const
                ).map((cycle) => (
                  <button
                    key={cycle.id}
                    type="button"
                    onClick={() => setBillingCycle(cycle.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                      billingCycle === cycle.id
                        ? 'bg-white dark:bg-slate-950 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white'
                    }`}
                  >
                    {cycle.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {plans.map((plan) => {
                const totalCycleAmount = plan.monthlyPrice * billingMonths;
                return (
                  <div
                    key={plan.code}
                    className={`rounded-2xl p-5 flex flex-col justify-between gap-4 border ${
                      plan.featured
                        ? 'bg-slate-950 dark:bg-slate-900 text-white border-blue-500 shadow-lg'
                        : 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-base sm:text-lg font-extrabold">{plan.name}</h3>
                        {plan.featured && (
                          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400">
                            {isEn ? 'Most Popular' : 'Phổ biến nhất'}
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs leading-relaxed ${
                          plan.featured ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {plan.subtitle}
                      </p>

                      <div className="pt-2 border-t border-slate-200/20 dark:border-slate-800">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight tabular-nums">
                            {formatVnd(plan.monthlyPrice, isEn)}
                          </span>
                          <span
                            className={`text-xs ${
                              plan.featured ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            /{isEn ? 'mo' : 'tháng'}
                          </span>
                        </div>
                        <p
                          className={`text-[11px] mt-0.5 tabular-nums ${
                            plan.featured ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {plan.monthlyPrice === 0
                            ? isEn
                              ? 'Free forever for verified students'
                              : 'Miễn phí lâu dài cho học sinh, sinh viên'
                            : isEn
                            ? `Billed ${formatVnd(totalCycleAmount, true)} per ${billingCycleLabel}`
                            : `Thanh toán ${formatVnd(totalCycleAmount, false)} / ${billingCycleLabel}`}
                        </p>
                      </div>

                      <ul className="space-y-1.5 pt-1">
                        {plan.highlights.map((item) => (
                          <li key={item} className="flex items-start gap-2 text-xs leading-relaxed">
                            <Check
                              className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${
                                plan.featured ? 'text-blue-400' : 'text-blue-600 dark:text-blue-400'
                              }`}
                            />
                            <span
                              className={
                                plan.featured
                                  ? 'text-slate-200'
                                  : 'text-slate-700 dark:text-slate-300'
                              }
                            >
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (plan.code === 'enterprise') {
                          setContactPlan('enterprise');
                          scrollToSection('consultation');
                        } else {
                          requestOneTapTrial();
                        }
                      }}
                      className={`w-full h-10 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors ${
                        plan.featured
                          ? 'bg-blue-600 hover:bg-blue-500 text-white'
                          : 'bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950'
                      }`}
                    >
                      <span>{plan.cta}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 9: COMPREHENSIVE FAQ ACCORDION
        ============================================================ */}
        <section id="faq" className="py-9 lg:py-12 scroll-mt-16 border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                {isEn ? 'FREQUENTLY ASKED QUESTIONS' : 'CÂU HỎI THƯỜNG GẶP'}
              </p>
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                {isEn
                  ? 'Clear answers before your team gets started.'
                  : 'Giải đáp chi tiết trước khi đội ngũ bắt đầu sử dụng.'}
              </h2>
            </div>

            <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-b border-slate-200 dark:border-slate-800">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className="py-3">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex items-center justify-between gap-4 text-left py-0.5"
                    >
                      <span className="text-sm sm:text-base font-bold text-slate-950 dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180 text-blue-600 dark:text-blue-400' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed pr-8">
                        {item.a}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ============================================================
            SECTION 10: CONSULTATION, DEMO & VAT QUOTE FORM
        ============================================================ */}
        <section id="consultation" className="py-9 lg:py-12 scroll-mt-16 bg-slate-50/70 dark:bg-slate-900/40">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left info */}
              <div className="lg:col-span-5 space-y-4">
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-blue-400">
                    {isEn ? 'DIRECT ADVISORY & VAT INVOICE' : 'TƯ VẤN TRIỂN KHAI & BÁO GIÁ VAT'}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-950 dark:text-white">
                    {isEn
                      ? 'Need a guided demo or official VAT quotation?'
                      : 'Cần demo trực tiếp cho phòng ban hoặc báo giá hóa đơn đỏ VAT?'}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? 'Leave your contact details and our specialist team will send a tailored proposal, setup plan, and VAT invoice schedule.'
                      : 'Để lại thông tin liên hệ, đội ngũ VinaOffice AI sẽ gửi báo giá theo đúng quy mô nhân sự, lịch hướng dẫn sử dụng và hồ sơ xuất hóa đơn điện tử VAT.'}
                  </p>
                </div>

                <div className="space-y-2 pt-1 text-sm text-slate-700 dark:text-slate-300">
                  <div className="flex items-center gap-3">
                    <Phone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>
                      {isEn ? 'Support Hotline:' : 'Hotline tư vấn:'}{' '}
                      <strong className="text-slate-950 dark:text-white">
                        {cmsConfig.supportHotline || '1900 6868'}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Headphones className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>
                      {isEn
                        ? 'Onboarding & template migration included for teams'
                        : 'Hỗ trợ chuyển đổi biểu mẫu & tập huấn nhân sự trực tuyến'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <FileCheck2 className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span>
                      {isEn
                        ? 'Official e-VAT invoice & formal SLA contract'
                        : 'Đầy đủ hợp đồng SLA & hóa đơn điện tử VAT hợp lệ'}
                    </span>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={handleCopyShareLink}
                    className="h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 inline-flex items-center gap-2 transition-colors"
                  >
                    {copiedShareLink ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-600" />
                        <span>{isEn ? 'Introduction link copied' : 'Đã sao chép link trang giới thiệu'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>{isEn ? 'Copy Introduction Link to Share' : 'Sao chép link giới thiệu cho đồng nghiệp'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Right form */}
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
                {leadSubmitted ? (
                  <div className="py-8 text-center space-y-3">
                    <div className="w-11 h-11 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center">
                      <Check className="w-5 h-5" />
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">
                      {isEn ? 'Request Received!' : 'Đã tiếp nhận yêu cầu tư vấn!'}
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
                      {isEn
                        ? 'Our advisory team will contact you shortly with your tailored quote and onboarding plan.'
                        : 'Đội ngũ chuyên viên VinaOffice AI sẽ liên hệ qua số điện thoại bạn đăng ký trong thời gian sớm nhất.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setLeadSubmitted(false)}
                      className="h-9 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
                    >
                      {isEn ? 'Submit Another Request' : 'Gửi thêm yêu cầu khác'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleLeadSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {isEn ? 'Full Name *' : 'Họ và tên *'}
                        </label>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder={isEn ? 'Nguyen Minh Anh' : 'Nguyễn Minh Anh'}
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {isEn ? 'Phone / Zalo *' : 'Số điện thoại / Zalo *'}
                        </label>
                        <input
                          type="tel"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="09xx xxx xxx"
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {isEn ? 'Work Email' : 'Email công việc'}
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="ten@congty.vn"
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                          {isEn ? 'Company / Organization' : 'Công ty / Đơn vị'}
                        </label>
                        <input
                          type="text"
                          value={contactCompany}
                          onChange={(e) => setContactCompany(e.target.value)}
                          placeholder={isEn ? 'ABC Corporation' : 'Công ty TNHH / Tổ chức...'}
                          className="w-full h-10 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isEn ? 'Interested Plan' : 'Gói dịch vụ quan tâm'}
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(
                          [
                            { code: 'student_free', label: isEn ? 'Student 0 VND' : 'Sinh viên 0đ' },
                            { code: 'basic', label: isEn ? 'Personal' : 'Cá nhân' },
                            { code: 'pro', label: 'VinaOffice Pro' },
                            { code: 'enterprise', label: isEn ? 'Enterprise VAT' : 'Doanh nghiệp VAT' },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.code}
                            type="button"
                            onClick={() => setContactPlan(opt.code)}
                            className={`h-9 px-2.5 rounded-xl text-xs font-bold border transition-colors ${
                              contactPlan === opt.code
                                ? 'bg-blue-600 text-white border-blue-600'
                                : 'bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {isEn ? 'Notes / Deployment Requirements' : 'Ghi chú nhu cầu (tùy chọn)'}
                      </label>
                      <textarea
                        rows={2}
                        value={contactNote}
                        onChange={(e) => setContactNote(e.target.value)}
                        placeholder={
                          isEn
                            ? 'E.g. 50 seats, VAT invoice needed, demo for accounting & legal teams...'
                            : 'Ví dụ: Cần triển khai cho 50 nhân sự, xuất hóa đơn VAT, demo VinaFlow & VinaSheet...'
                        }
                        className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600 resize-none"
                      />
                    </div>

                    {leadError && (
                      <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                        {leadError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submittingLead}
                      className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {submittingLead ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                      <span>
                        {submittingLead
                          ? isEn
                            ? 'Sending...'
                            : 'Đang gửi yêu cầu...'
                          : isEn
                          ? 'Request Advisory & VAT Quote'
                          : 'Gửi yêu cầu tư vấn & báo giá'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 pt-8 pb-20 md:pb-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pb-6 border-b border-slate-200/80 dark:border-slate-800">
            <div className="md:col-span-5 space-y-2.5">
              <div className="flex items-center gap-2.5">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-8 h-8 rounded-lg object-contain"
                />
                <span className="text-base font-extrabold text-slate-950 dark:text-white">
                  VinaOffice <span className="text-blue-600 dark:text-blue-400">AI</span>
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm">
                {isEn
                  ? 'All-in-one Vietnamese office suite uniting VinaDoc, VinaSheet, VinaSlide Studio Pro, VinaBook · VinaChat · VinaCall, Local VinaPDF, VinaFlow, VinaHub, VinaData & VinaDrive.'
                  : 'Hệ sinh thái văn phòng hợp nhất cho người Việt: VinaDoc, VinaSheet, VinaSlide Studio Pro, VinaBook · VinaChat · VinaCall, VinaPDF tại máy, VinaFlow, VinaHub, VinaData và VinaDrive.'}
              </p>
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                {isEn ? 'Ecosystem' : 'Hệ sinh thái'}
              </div>
              <div className="flex flex-col gap-1 text-xs text-slate-500 dark:text-slate-400">
                <button type="button" onClick={() => { setActiveModule('doc'); scrollToSection('ecosystem'); }} className="text-left hover:text-blue-600">VinaDoc · Nghị định 30</button>
                <button type="button" onClick={() => { setActiveModule('sheet'); scrollToSection('ecosystem'); }} className="text-left hover:text-blue-600">VinaSheet · Dự báo AI</button>
                <button type="button" onClick={() => { setActiveModule('slide'); scrollToSection('ecosystem'); }} className="text-left hover:text-blue-600">VinaSlide Studio Pro</button>
                <button type="button" onClick={() => { setActiveModule('social'); scrollToSection('ecosystem'); }} className="text-left hover:text-blue-600">VinaBook · VinaChat · VinaCall</button>
                <button type="button" onClick={() => { setActiveModule('pdf'); scrollToSection('ecosystem'); }} className="text-left hover:text-blue-600">VinaPDF 100% tại máy</button>
              </div>
            </div>

            <div className="md:col-span-4 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                {isEn ? 'Quick Actions' : 'Truy cập nhanh'}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => requestOneTapTrial()}
                  className="h-9 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-colors"
                >
                  {isEn ? 'Start Free Trial' : 'Dùng thử miễn phí'}
                </button>
                <button
                  type="button"
                  onClick={openMemberLoginModal}
                  className="h-9 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors"
                >
                  {isSignedIn
                    ? isEn
                      ? 'Open Workspace'
                      : 'Vào phần mềm'
                    : isEn
                    ? 'Member Sign In'
                    : 'Đăng nhập'}
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                Hotline: {cmsConfig.supportHotline || '1900 6868'}
              </p>
            </div>
          </div>

          <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>© {new Date().getFullYear()} VinaOffice AI. {isEn ? 'All rights reserved.' : 'Bản quyền đã được bảo hộ.'}</span>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => scrollToSection('security')} className="hover:text-slate-900 dark:hover:text-white">
                {isEn ? 'Privacy & Security' : 'Bảo mật & Quyền riêng tư'}
              </button>
              <button type="button" onClick={() => scrollToSection('faq')} className="hover:text-slate-900 dark:hover:text-white">
                FAQ
              </button>
              <button type="button" onClick={() => scrollToSection('consultation')} className="hover:text-slate-900 dark:hover:text-white">
                {isEn ? 'Contact' : 'Liên hệ'}
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* MOBILE BOTTOM NAVIGATION BAR */}
      <VinaBottomNavBar
        items={[
          {
            id: 'home',
            label: isEn ? 'Home' : 'Trang chủ',
            icon: Home,
            active: activeMobileTab === 'home' && !memberLoginOpen && !trialModalOpen,
            onClick: () => {
              setActiveMobileTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            },
          },
          {
            id: 'products',
            label: isEn ? '9 Modules' : '9 Phân hệ',
            icon: LayoutGrid,
            active: activeMobileTab === 'products' && !memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('products');
              scrollToSection('ecosystem');
            },
          },
          {
            id: 'trial',
            label: isEn ? 'Try Free' : 'Dùng thử',
            icon: Gift,
            isCenterHero: true,
            active: trialModalOpen,
            onClick: () => requestOneTapTrial(),
          },
          {
            id: 'pricing',
            label: isEn ? 'Plans' : 'Bảng giá',
            icon: Layers,
            badgeCount: 4,
            active: activeMobileTab === 'pricing' && !memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('pricing');
              scrollToSection('pricing');
            },
          },
          {
            id: 'account',
            label: isSignedIn
              ? isEn
                ? 'Open App'
                : 'Vào App'
              : isEn
              ? 'Sign In'
              : 'Đăng nhập',
            icon: isSignedIn ? User : LogIn,
            active: activeMobileTab === 'account' || memberLoginOpen,
            onClick: () => {
              setActiveMobileTab('account');
              openMemberLoginModal();
            },
          },
        ]}
      />

      {/* RETURNING & REGISTERED MEMBER SIGN-IN MODAL */}
      {memberLoginOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setMemberLoginOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-9 h-9 min-w-9 min-h-9 aspect-square rounded-xl object-contain shrink-0 flex-none select-none"
                />
                <div className="min-w-0">
                  <h3 className="text-lg font-extrabold text-slate-950 dark:text-white leading-tight">
                    {isEn ? 'Member Sign In' : 'Đăng nhập Thành viên'}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {isEn
                      ? 'For members with an existing account or registered email.'
                      : 'Dành cho thành viên đã có tài khoản hoặc đã đăng ký.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMemberLoginOpen(false)}
                aria-label={isEn ? 'Close sign-in dialog' : 'Đóng cửa sổ đăng nhập'}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Option 1: Google Cloud Account Sign-In */}
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={googleSigningIn}
                onClick={handleGoogleSignInClick}
                className="w-full h-11 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 text-sm font-bold inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60 shadow-sm"
              >
                {googleSigningIn ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95Z"
                    />
                  </svg>
                )}
                <span>
                  {googleSigningIn
                    ? isEn
                      ? 'Signing in...'
                      : 'Đang đăng nhập...'
                    : isEn
                    ? 'Continue with Google Account'
                    : 'Đăng nhập bằng tài khoản Google'}
                </span>
              </button>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center">
                {isEn
                  ? 'Syncs cloud documents, Archive Vault, Pro plan & approval history automatically.'
                  : 'Tự động đồng bộ tài liệu đám mây, Kho lưu trữ, gói Pro & lịch sử trình ký.'}
              </p>
              {googleSignInError && (
                <div className="rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-300">
                  {googleSignInError}
                </div>
              )}
            </div>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
              <span className="px-3 text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
                {isEn ? 'Or registered email' : 'Hoặc email đã đăng ký'}
              </span>
              <div className="flex-1 border-t border-slate-200 dark:border-slate-800" />
            </div>

            {/* Option 2: Previously Registered Email Member Access */}
            <form onSubmit={handleMemberEmailSubmit} className="space-y-3">
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={memberEmail}
                  onChange={(e) => {
                    setMemberEmail(e.target.value);
                    if (memberEmailError) setMemberEmailError('');
                  }}
                  placeholder={
                    isEn ? 'Enter your registered email...' : 'Nhập email đã đăng ký (vd: ten@congty.vn)...'
                  }
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
                />
              </div>
              {memberEmailError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{memberEmailError}</p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isEn ? 'Verify & Enter Workspace' : 'Xác nhận & Vào phần mềm'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'New to VinaOffice?' : 'Chưa từng đăng ký VinaOffice?'}{' '}
              <button
                type="button"
                onClick={() => {
                  setMemberLoginOpen(false);
                  setTrialModalOpen(true);
                }}
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {isEn ? 'Start free trial' : 'Dùng thử miễn phí ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 1-TAP TRIAL EMAIL MODAL */}
      {trialModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setTrialModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-extrabold text-slate-950 dark:text-white">
                  {isEn ? 'Launch VinaOffice Workspace' : 'Mở ngay Không gian VinaOffice'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {isEn
                    ? 'Enter your email to open the selected template and save your progress.'
                    : 'Nhập email để mở ngay tài liệu và lưu giữ tiến độ làm việc của bạn.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTrialModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalTrialSubmit} className="space-y-3.5">
              <input
                type="email"
                autoFocus
                required
                value={trialModalEmail}
                onChange={(e) => {
                  setTrialModalEmail(e.target.value);
                  if (trialModalError) setTrialModalError('');
                }}
                placeholder={isEn ? 'name@company.vn' : 'ten@congty.vn hoặc sinhvien@edu.vn'}
                className="w-full h-11 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-blue-600"
              />
              {trialModalError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{trialModalError}</p>
              )}
              <button
                type="submit"
                className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <span>{isEn ? 'Open Workspace Now' : 'Vào làm việc ngay'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEn ? 'Already have an account?' : 'Đã có tài khoản thành viên?'}{' '}
              <button
                type="button"
                onClick={openMemberLoginModal}
                className="font-bold text-blue-600 dark:text-blue-400 hover:underline"
              >
                {isEn ? 'Sign in here' : 'Đăng nhập tại đây'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
