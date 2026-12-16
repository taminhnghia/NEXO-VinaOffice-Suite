import React, { useState } from 'react';
import { localSupportReply } from '../utils/localOfficeEngine';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  Lock,
  Send,
  Shield,
  ShieldCheck,
  Ticket,
} from 'lucide-react';
import type { AppLanguage, AuditEvent, OfficeDocument, SupportTicketItem } from '../types';
import { t } from '../i18n';

interface SecurityCenterViewProps {
  docs: OfficeDocument[];
  auditEvents: AuditEvent[];
  lang: AppLanguage;
  onToggleConfidential: (docId: string) => void;
  onOpenDoc: (docId: string) => void;
}

export const SecurityCenterView: React.FC<SecurityCenterViewProps> = ({
  docs,
  auditEvents,
  lang,
  onToggleConfidential,
  onOpenDoc,
}) => {
  const confidentialCount = docs.filter((d) => d.confidential).length;
  const sharedCount = docs.filter((d) => d.shareMode !== 'private' || d.collaboratorEmails.length > 0).length;

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {t(lang, 'securityTitle')}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          {t(lang, 'securitySubtitle')}
        </p>
      </div>

      {/* Security Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tài liệu được bảo vệ mật' : 'Confidential Documents'}
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {confidentialCount} / {docs.length}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Watermark nội bộ & khóa phân quyền' : 'Internal watermark & access lock'}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tài liệu đang chia sẻ nhóm' : 'Team Shared Documents'}
          </div>
          <div className="text-3xl font-bold text-slate-900 dark:text-white mt-2 tabular-nums">
            {sharedCount}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Kiểm soát quyền theo Firestore RBAC' : 'Enforced via Firestore RBAC rules'}
          </div>
        </div>
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi' ? 'Tiêu chuẩn tuân thủ' : 'Compliance Framework'}
          </div>
          <div className="text-lg font-bold text-emerald-700 dark:text-emerald-400 mt-2">
            ISO 27001 · NĐ 13/2023/NĐ-CP
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {lang === 'vi' ? 'Mã hóa TLS 1.3 & cô lập PII người dùng' : 'TLS 1.3 encryption & strict PII isolation'}
          </div>
        </div>
      </div>

      {/* Document Classification & Access Control Table */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'vi' ? 'Quản trị phân loại & bảo mật tài liệu' : 'Document Classification & Access Governance'}
            </h2>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left">
              <tr>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Tên tài liệu' : 'Document'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Loại' : 'Type'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Chính sách chia sẻ' : 'Share Policy'}</th>
                <th className="px-5 py-3 font-medium">{lang === 'vi' ? 'Dấu mật nội bộ' : 'Confidential Lock'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100">
                    <button type="button" onClick={() => onOpenDoc(d.id)} className="hover:text-blue-600 text-left">
                      {d.title}
                    </button>
                  </td>
                  <td className="px-5 py-3 uppercase text-slate-500 font-mono">{d.type}</td>
                  <td className="px-5 py-3 text-slate-600 dark:text-slate-300">
                    {d.shareMode === 'private'
                      ? lang === 'vi'
                        ? 'Riêng tư'
                        : 'Private'
                      : d.shareMode === 'team_view'
                      ? lang === 'vi'
                        ? 'Nhóm chỉ xem'
                        : 'Team View'
                      : lang === 'vi'
                      ? 'Nhóm chỉnh sửa'
                      : 'Team Edit'}
                  </td>
                  <td className="px-5 py-3">
                    <button
                      type="button"
                      onClick={() => onToggleConfidential(d.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium border transition-colors ${
                        d.confidential
                          ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <Lock className="w-3 h-3" />
                      <span>{d.confidential ? (lang === 'vi' ? 'Đang bật mật' : 'Confidential') : lang === 'vi' ? 'Tiêu chuẩn' : 'Standard'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Real Activity Audit Log */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {lang === 'vi' ? 'Nhật ký hoạt động bảo mật (Audit Log)' : 'Security Activity Audit Log'}
          </h2>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {auditEvents.length === 0 ? (
            <div className="px-5 py-6 text-xs text-slate-500">
              {lang === 'vi'
                ? 'Mọi thao tác tạo, chỉnh sửa, chia sẻ và khôi phục tài liệu sẽ được ghi nhận tự động tại đây.'
                : 'Document creations, edits, sharing updates, and version restores are recorded here.'}
            </div>
          ) : (
            auditEvents.slice(0, 12).map((ev) => (
              <div key={ev.id} className="px-5 py-3 flex items-center justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">{ev.actor}</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="text-slate-700 dark:text-slate-300">{ev.action}</span>
                  <span className="text-slate-500 mx-1.5">·</span>
                  <span className="font-medium text-blue-600 dark:text-blue-400 truncate">{ev.docTitle}</span>
                </div>
                <span className="text-slate-400 font-mono tabular-nums shrink-0">
                  {new Date(ev.timestamp).toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

interface PlansAndSupportViewProps {
  lang: AppLanguage;
  tickets: SupportTicketItem[];
  currentPlan?: string;
  isAdmin?: boolean;
  cmsConfig?: {
    studentPriceMonthly: number;
    basicPriceMonthly: number;
    proPriceMonthly: number;
    enterprisePriceMonthly: number;
    annualDiscountPct: number;
    supportHotline: string;
  };
  onSubmitTicket: (subject: string, message: string, priority: 'normal' | 'high' | 'urgent') => Promise<void>;
}

export const PlansAndSupportView: React.FC<PlansAndSupportViewProps> = ({
  lang,
  tickets,
  currentPlan = 'student_free',
  isAdmin = false,
  cmsConfig,
  onSubmitTicket,
}) => {
  const [billing, setBilling] = useState<'monthly' | '3m' | '6m' | 'annual'>('annual');
  const [chatHistory, setChatHistory] = useState<{ role: 'user' | 'assistant'; text: string }[]>([
    {
      role: 'assistant',
      text:
        lang === 'vi'
          ? 'Xin chào! Tôi là chuyên viên hỗ trợ kỹ thuật 24/7 của VinaOffice AI. Bạn cần tư vấn Gói Học sinh & Sinh viên 0đ, Gói Cá nhân & Freelancer từ 19.000đ/tháng (KM 3 tháng · 6 tháng · 1 năm), hay gói Pro / Doanh nghiệp?'
          : 'Hello! I am the VinaOffice 24/7 Technical Specialist. How can I assist you with Student Free (0đ), Individual & Freelancer (from 19k/mo with 3m/6m/1yr promo), or Pro/Enterprise plans?',
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [priority, setPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [ticketSubmitting, setTicketSubmitting] = useState(false);
  const [ticketSaved, setTicketSaved] = useState(false);

  const discount = billing === '3m' ? 10 : billing === '6m' ? 18 : billing === 'annual' ? 28 : 0;
  const cycleMonths = billing === '3m' ? 3 : billing === '6m' ? 6 : billing === 'annual' ? 12 : 1;
  const studentMo = cmsConfig?.studentPriceMonthly ?? 0;
  const basicMo = cmsConfig?.basicPriceMonthly ?? 19000;
  const proMo = cmsConfig?.proPriceMonthly ?? 49000;
  const entMo = cmsConfig?.enterprisePriceMonthly ?? 129000;

  const formatPrice = (monthlyVnd: number) => {
    if (monthlyVnd <= 0) return '0 ₫';
    const eff = discount > 0 ? Math.round(((monthlyVnd * (100 - discount)) / 100) / 500) * 500 : monthlyVnd;
    return `${eff.toLocaleString('vi-VN')} ₫`;
  };

  const formatCycleTotal = (monthlyVnd: number) => {
    if (monthlyVnd <= 0 || cycleMonths <= 1) return '';
    const total = Math.round(((monthlyVnd * cycleMonths * (100 - discount)) / 100) / 1000) * 1000;
    return lang === 'vi'
      ? `Trọn gói ${cycleMonths} tháng: ${total.toLocaleString('vi-VN')} ₫ (-${discount}%)`
      : `${cycleMonths}-mo bundle: ${total.toLocaleString('vi-VN')} ₫ (-${discount}%)`;
  };

  const normalizedCurrent =
    currentPlan === 'basic'
      ? 'basic'
      : currentPlan === 'pro' || currentPlan === 'sme'
      ? 'pro'
      : currentPlan === 'enterprise'
      ? 'enterprise'
      : 'student_free';

  const requestPlanUpgrade = (planName: string, priceStr: string, customCycleNote?: string) => {
    const cycleText =
      customCycleNote ||
      (billing === '3m'
        ? 'gói KM 3 tháng (-10%)'
        : billing === '6m'
        ? 'gói KM 6 tháng (-18%)'
        : billing === 'annual'
        ? 'gói KM 1 năm (-28%)'
        : 'theo tháng');
    setSubject(
      lang === 'vi' ? `Đăng ký nâng cấp ${planName}` : `Upgrade request: ${planName}`
    );
    setMessage(
      lang === 'vi'
        ? `Xin chào Admin, tôi muốn nâng cấp tài khoản lên ${planName} (${priceStr} — ${cycleText}). Vui lòng kích hoạt giúp tôi.`
        : `Hello Admin, I would like to upgrade my account to ${planName} (${priceStr} — ${cycleText}). Please activate.`
    );
    setPriority('high');
  };

  const sendSupportMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const userMsg = chatInput.trim();
    const nextHistory = [...chatHistory, { role: 'user' as const, text: userMsg }];
    setChatHistory(nextHistory);
    setChatInput('');
    setChatLoading(true);
    try {
      const reply = localSupportReply(userMsg, lang === 'en' ? 'en' : 'vi');
      setChatHistory((prev) => [...prev, { role: 'assistant', text: reply }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleTicketSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setTicketSubmitting(true);
    try {
      await onSubmitTicket(subject.trim(), message.trim(), priority);
      setSubject('');
      setMessage('');
      setTicketSaved(true);
      setTimeout(() => setTicketSaved(false), 3500);
    } finally {
      setTicketSubmitting(false);
    }
  };

  const plans = [
    {
      id: 'student_free' as const,
      name: lang === 'vi' ? 'Học sinh & Sinh viên' : 'Pupils & Students',
      badge: lang === 'vi' ? 'Trọn đời 0đ' : 'Free Forever',
      audience: lang === 'vi' ? 'Dành riêng cho học sinh & sinh viên học tập' : 'Exclusively for pupils & university students',
      price: formatPrice(studentMo),
      cadence: lang === 'vi' ? '/ tháng' : '/ month',
      storage: '10 GB Cloud',
      features:
        lang === 'vi'
          ? [
              'VinaDoc, VinaSheet & VinaSlide chuẩn A4/16:9',
              'Chỉnh kích thước ô/hàng/cột linh hoạt',
              '100% tiện ích văn phòng chạy Offline không cần API',
              'Cộng tác tối đa 3 người / tài liệu',
            ]
          : [
              'Full VinaDoc, VinaSheet & VinaSlide editors',
              'Flexible cell/row/column resizing',
              '100% offline utilities, zero API key required',
              'Up to 3 collaborators per document',
            ],
      highlight: false,
    },
    {
      id: 'basic' as const,
      name: lang === 'vi' ? 'Cá nhân & Freelancer' : 'Individual & Freelancer',
      badge: lang === 'vi' ? 'Bắt đầu 19k/tháng · KM 3/6/12T' : 'From 19k/mo · Promo',
      audience: lang === 'vi' ? 'Cá nhân đi làm, Freelancer & kinh doanh tự do' : 'Working pros & freelancers',
      price: formatPrice(basicMo),
      totalNote: formatCycleTotal(basicMo),
      cadence: lang === 'vi' ? '/ tháng' : '/ month',
      storage: '100 GB Cloud',
      features:
        lang === 'vi'
          ? [
              'Toàn bộ tính năng Gói HS - SV + không giới hạn tệp Cloud',
              'Full mẫu hành chính NĐ 30, Báo giá, Hợp đồng & VietQR',
              'KM 3 tháng 51k (-10%) · 6 tháng 93k (-18%) · 1 năm 164k (-28%)',
              'Lịch sử phiên bản 30 ngày & cộng tác 10 người',
            ]
          : [
              'Everything in Student Free + unlimited cloud docs',
              'VN official templates, Invoices & VietQR Studio',
              'Promo bundles: 3m 51k (-10%) · 6m 93k (-18%) · 1yr 164k (-28%)',
              '30-day version history & 10 collaborators',
            ],
      highlight: false,
    },
    {
      id: 'pro' as const,
      name: lang === 'vi' ? 'Chuyên nghiệp Pro' : 'Pro',
      badge: lang === 'vi' ? 'Phổ biến nhất' : 'Most Popular',
      audience: lang === 'vi' ? 'Kế toán, quản lý & đội nhóm SME' : 'Accountants, managers & SME teams',
      price: formatPrice(proMo),
      cadence: lang === 'vi' ? '/ tháng' : '/ month',
      storage: '500 GB Cloud',
      features:
        lang === 'vi'
          ? [
              'Excel Pro: Pivot, Goal Seek, Sparkline, AutoFill, Gom nhiều Sheet',
              'Word Pro: So sánh Redline, Con dấu điện tử, Tab Leader, Text Expander',
              'Tính lương BHXH/TNCN, Khấu hao TSCĐ, Lãi vay, OCR ngoại tuyến',
              'Lịch sử 180 ngày, 25 cộng tác viên & hỗ trợ ưu tiên',
            ]
          : [
              'Excel Pro: Pivot, Goal Seek, Sparklines, AutoFill & Consolidator',
              'Word Pro: Redline Compare, E-Stamp Studio, Tab Leaders & Snippets',
              'VN Payroll/Tax/Loan Calculators & Offline OCR',
              '180-day history, 25 collaborators & priority support',
            ],
      highlight: true,
    },
    {
      id: 'enterprise' as const,
      name: lang === 'vi' ? 'Doanh nghiệp' : 'Enterprise',
      badge: lang === 'vi' ? 'Admin CMS & Bảo mật' : 'Admin CMS & DLP',
      audience: lang === 'vi' ? 'Công ty & tổ chức cần phân quyền tập trung' : 'Organizations needing centralized RBAC',
      price: formatPrice(entMo),
      cadence: lang === 'vi' ? '/ user / tháng' : '/ user / month',
      storage: '5 TB Cloud',
      features:
        lang === 'vi'
          ? [
              'Admin CMS phân quyền thành viên, khóa tài khoản & quản trị gói',
              'Che dữ liệu nhạy cảm NĐ 13/2023, Khóa két sắt AES-256-GCM',
              'Watermark bảo mật, Audit Log toàn hệ thống & hóa đơn VAT điện tử',
              'Hỗ trợ kỹ thuật SLA 24/7 & triển khai theo yêu cầu',
            ]
          : [
              'Admin CMS with member RBAC, suspension & live plan management',
              'PII Redaction, AES-256-GCM File Vault & Confidential Watermark',
              'Full Security Audit Log & e-VAT invoicing',
              '24/7 SLA technical support & dedicated onboarding',
            ],
      highlight: false,
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-10">
      {/* Header + Current Role/Plan Pill + Billing Toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isAdmin
                ? 'Admin CMS'
                : lang === 'vi'
                ? 'Tài khoản Thành viên'
                : 'Member Account'}
            </span>
            <span className="text-xs text-slate-500">
              {lang === 'vi' ? 'Gói hiện tại:' : 'Active tier:'}{' '}
              <strong className="text-slate-800 dark:text-slate-100">
                {plans.find((p) => p.id === normalizedCurrent)?.name}
              </strong>
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            {lang === 'vi' ? 'Bảng giá linh hoạt từ Học sinh & Sinh viên 0đ, Cơ bản 19k/tháng' : t(lang, 'plansTitle')}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'vi'
              ? `Đầy đủ Word · Excel Pro · Slides. Hotline hỗ trợ: ${cmsConfig?.supportHotline || '1900 6868 · support@vinaoffice.vn'}`
              : t(lang, 'plansSubtitle')}
          </p>
        </div>

        <div className="inline-flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg self-start">
          {(
            [
              { id: 'monthly', vi: '1 tháng', en: '1 mo' },
              { id: '3m', vi: '3 tháng (-10%)', en: '3 mo (-10%)' },
              { id: '6m', vi: '6 tháng (-18%)', en: '6 mo (-18%)' },
              { id: 'annual', vi: '1 năm (-28%)', en: '1 yr (-28%)' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setBilling(opt.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap transition-colors ${
                billing === opt.id
                  ? opt.id === 'annual'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {lang === 'vi' ? opt.vi : opt.en}
            </button>
          ))}
        </div>
      </div>

      {/* Individual & Freelancer Promo Banner (3m / 6m / 1yr) */}
      <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            {lang === 'vi'
              ? 'ƯU ĐÃI CÁ NHÂN ĐI LÀM & FREELANCER — CHỈ TỪ 19.000đ/THÁNG'
              : 'INDIVIDUAL & FREELANCER PROMO — FROM 19,000đ/MO'}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
            {lang === 'vi'
              ? 'Học sinh & Sinh viên luôn 0đ. Cá nhân đi làm & Freelancer nhận ngay ưu đãi giảm sâu khi đăng ký gói 3 tháng, 6 tháng hoặc 1 năm:'
              : 'Students & Pupils are 0đ forever. Working individuals & freelancers save more on 3-month, 6-month, or 1-year bundles:'}
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 shrink-0">
          {[
            { id: '3m' as const, label: '3 tháng (-10%)', total: '51.000đ', sub: '17k/tháng' },
            { id: '6m' as const, label: '6 tháng (-18%)', total: '93.000đ', sub: '15,5k/tháng' },
            { id: 'annual' as const, label: '1 năm (-28%)', total: '164.000đ', sub: '13,6k/tháng' },
          ].map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => {
                setBilling(b.id);
                requestPlanUpgrade('Cá nhân & Freelancer', b.total, `Khuyến mãi ${b.label}`);
              }}
              className={`px-3 py-2 rounded-lg border text-left transition-all ${
                billing === b.id
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800 hover:border-emerald-400 text-slate-900 dark:text-white'
              }`}
            >
              <div className={`text-[10px] font-bold ${billing === b.id ? 'text-emerald-100' : 'text-emerald-700 dark:text-emerald-400'}`}>
                {b.label}
              </div>
              <div className="text-sm font-extrabold tabular-nums">{b.total}</div>
              <div className={`text-[10px] ${billing === b.id ? 'text-white/90' : 'text-slate-500'}`}>{b.sub}</div>
            </button>
          ))}
        </div>
      </div>

      {/* 4-Tier Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {plans.map((p) => {
          const isCurrent = p.id === normalizedCurrent;
          return (
            <div
              key={p.id}
              className={`p-5 rounded-xl bg-white dark:bg-slate-900 border flex flex-col justify-between transition-shadow ${
                p.highlight
                  ? 'border-blue-600 ring-1 ring-blue-600 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                      p.highlight
                        ? 'bg-blue-600 text-white'
                        : p.id === 'basic'
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {p.badge}
                  </span>
                  {isCurrent && (
                    <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                      ✓ {lang === 'vi' ? 'Đang dùng' : 'Current'}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-3">{p.name}</h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 min-h-[32px]">{p.audience}</div>

                <div className="mt-4 flex items-baseline gap-1">
                  <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums">{p.price}</span>
                  <span className="text-xs text-slate-500">{p.cadence}</span>
                </div>
                {p.id !== 'student_free' && cycleMonths > 1 && (
                  <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatCycleTotal(p.id === 'basic' ? basicMo : p.id === 'pro' ? proMo : entMo)}
                  </div>
                )}

                <div className="mt-3 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  ☁️ {p.storage}
                </div>

                <ul className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                  {p.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <button
                  type="button"
                  disabled={isCurrent}
                  onClick={() => requestPlanUpgrade(p.name, p.price)}
                  className={`w-full py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                    isCurrent
                      ? 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-default'
                      : p.highlight
                      ? 'bg-blue-600 hover:bg-blue-700 text-white'
                      : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90'
                  }`}
                >
                  {isCurrent
                    ? lang === 'vi'
                      ? 'Gói hiện tại của bạn'
                      : 'Active Plan'
                    : p.id === 'student_free'
                    ? lang === 'vi'
                      ? 'Dùng miễn phí ngay'
                      : 'Start Free'
                    : lang === 'vi'
                    ? `Chọn ${p.name}`
                    : `Select ${p.name}`}
                </button>
                <div className="text-[11px] text-center text-slate-400">
                  {lang === 'vi' ? 'VietQR · Hóa đơn VAT điện tử' : 'VietQR · e-VAT Invoice'}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 24/7 Support Split: Live AI Technical Support + Priority Ticket Submission */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Live 24/7 Technical Chat */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col min-h-[420px]">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'supportChatTitle')}
              </h2>
            </div>
            <span className="text-xs text-slate-500">Việt / English</span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3 max-h-[300px]">
            {chatHistory.map((m, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-lg text-xs leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white ml-8'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 mr-8 border border-slate-200 dark:border-slate-700'
                }`}
              >
                {m.text}
              </div>
            ))}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-slate-400 px-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{lang === 'vi' ? 'Chuyên viên đang phản hồi...' : 'Specialist is typing...'}</span>
              </div>
            )}
          </div>

          <form onSubmit={sendSupportMessage} className="p-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
            <input
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={t(lang, 'supportPlaceholder')}
              className="flex-1 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>

        {/* Priority Ticket Form & Ticket History */}
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Ticket className="w-4 h-4 text-blue-600" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'supportTicketTitle')}
              </h2>
            </div>

            <form onSubmit={handleTicketSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Tiêu đề yêu cầu' : 'Subject'}
                </label>
                <input
                  required
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={lang === 'vi' ? 'Vd: Tư vấn triển khai SSO cho 120 nhân sự' : 'e.g. Enterprise SSO onboarding for 120 seats'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Mức độ ưu tiên' : 'Priority'}
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as 'normal' | 'high' | 'urgent')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                >
                  <option value="normal">{lang === 'vi' ? 'Tiêu chuẩn' : 'Normal'}</option>
                  <option value="high">{lang === 'vi' ? 'Cao (Doanh nghiệp)' : 'High (Business)'}</option>
                  <option value="urgent">{lang === 'vi' ? 'Khẩn cấp (24/7 SLA)' : 'Urgent (24/7 SLA)'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Nội dung chi tiết' : 'Details'}
                </label>
                <textarea
                  required
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={lang === 'vi' ? 'Mô tả vấn đề hoặc yêu cầu hỗ trợ của bạn...' : 'Describe your question or technical request...'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="submit"
                  disabled={ticketSubmitting}
                  className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  {ticketSubmitting ? '...' : t(lang, 'submitTicket')}
                </button>
                {ticketSaved && (
                  <span className="inline-flex items-center gap-1 text-emerald-600 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {lang === 'vi' ? 'Đã tiếp nhận phiếu!' : 'Ticket recorded!'}
                  </span>
                )}
              </div>
            </form>
          </div>

          {tickets.length > 0 && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                {lang === 'vi' ? 'Yêu cầu đã gửi gần đây' : 'Recent Submitted Tickets'}
              </div>
              <div className="space-y-1.5 max-h-28 overflow-y-auto">
                {tickets.slice(0, 4).map((tk) => (
                  <div key={tk.id} className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-slate-50 dark:bg-slate-800">
                    <span className="truncate font-medium text-slate-800 dark:text-slate-200">{tk.subject}</span>
                    <span className="text-slate-500 shrink-0 ml-2">
                      {tk.status === 'resolved'
                        ? lang === 'vi'
                          ? 'Đã xử lý'
                          : 'Resolved'
                        : lang === 'vi'
                        ? 'Đang tiếp nhận'
                        : 'Open'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
