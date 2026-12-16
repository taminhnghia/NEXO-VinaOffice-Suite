import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  Download,
  FileText,
  Loader2,
  Mail,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Language, UserRole } from '../types';
import { memberAuthFetch } from '../utils/memberAuth';
import { KovaLogoExportPanel } from './KovaLogoExportPanel';

interface CommercialPlanCatalogItem {
  id: 'starter' | 'growth' | 'enterprise';
  name: string;
  monthlyVnd: number;
  annualMonthlyVnd: number;
  maxUsers: number;
  maxBranches: number;
}

interface CommercialVatProfile {
  companyName: string;
  taxCode: string;
  billingEmail: string;
  address: string;
}

interface CommercialBillingOrder {
  id: string;
  code: string;
  planId: 'starter' | 'growth' | 'enterprise';
  planName: string;
  billingCycle: 'monthly' | 'annual';
  months: number;
  subtotalVnd: number;
  vatVnd: number;
  totalVnd: number;
  transferNote: string;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  requestVatInvoice: boolean;
  status: 'pending' | 'paid' | 'cancelled';
  createdBy: string;
  createdAt: string;
  confirmedAt?: string;
}

interface CommercialSubscriptionState {
  planId: 'starter' | 'growth' | 'enterprise';
  billingCycle: 'monthly' | 'annual';
  status: 'trial' | 'active';
  startedAt: string;
  renewAt: string;
  vatProfile: CommercialVatProfile;
  orders: CommercialBillingOrder[];
}

type TrialUpsellStage =
  | 'trial_active'
  | 'engaged'
  | 'upsell_sent'
  | 'negotiating'
  | 'upgraded'
  | 'churned';

interface StoredTrialLead {
  id: string;
  code: string;
  fullName: string;
  phone: string;
  email: string;
  companyName: string;
  industry: string;
  teamSize: number;
  planId: 'starter' | 'growth' | 'enterprise';
  billingCycle: 'monthly' | 'annual';
  needs: string;
  status: 'new' | 'contacted' | 'demo_scheduled' | 'converted';
  staffNote?: string;
  trialExpiresAt?: string;
  upsellStage?: TrialUpsellStage;
  upsellTargetPlan?: 'starter' | 'growth' | 'enterprise';
  upsellDiscountPct?: number;
  upsellOfferCount?: number;
  upsellOfferSentAt?: string;
  upsellValueVnd?: number;
  sourceLang?: 'vi' | 'en';
  sourceChannel?: string;
  deploymentModel?: 'saas' | 'tailored';
  painPoints?: string[];
  convertedAt?: string;
  updatedAt?: string;
  createdAt: string;
}

interface CommercialCenterPanelProps {
  lang: Language;
  effectiveRole: UserRole;
  isSuperAdmin?: boolean;
}

const PLAN_LABELS: Record<StoredTrialLead['planId'], string> = {
  starter: 'Starter',
  growth: 'Growth',
  enterprise: 'Enterprise',
};

const UPSELL_STAGE_OPTIONS: Array<{
  id: TrialUpsellStage;
  labelVi: string;
  labelEn: string;
  badgeClass: string;
}> = [
  {
    id: 'trial_active',
    labelVi: 'Đang dùng thử',
    labelEn: 'Trial Active',
    badgeClass: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  {
    id: 'engaged',
    labelVi: 'Đang tương tác',
    labelEn: 'Engaged',
    badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  },
  {
    id: 'upsell_sent',
    labelVi: 'Đã gửi Upsell',
    labelEn: 'Upsell Sent',
    badgeClass: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  {
    id: 'negotiating',
    labelVi: 'Đang thương lượng',
    labelEn: 'Negotiating',
    badgeClass: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  {
    id: 'upgraded',
    labelVi: 'Đã nâng cấp trả phí',
    labelEn: 'Upgraded Paid',
    badgeClass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  {
    id: 'churned',
    labelVi: 'Tạm dừng / Rời bỏ',
    labelEn: 'Churned',
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400',
  },
];

function formatVnd(amount: number, lang: Language = 'vi'): string {
  const num = Math.round(amount).toLocaleString('vi-VN');
  return lang === 'en' ? `${num} VND` : `${num}đ`;
}

function formatDate(iso: string | undefined, lang: Language = 'vi'): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(lang === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function getTrialDaysLeft(lead: StoredTrialLead): number {
  const expMs = Date.parse(lead.trialExpiresAt || '');
  if (Number.isNaN(expMs)) {
    const createdMs = Date.parse(lead.createdAt) || Date.now();
    return Math.ceil((createdMs + 14 * 86400000 - Date.now()) / 86400000);
  }
  return Math.ceil((expMs - Date.now()) / 86400000);
}

function getSourceChannelLabel(channel: string | undefined, isEn: boolean): string {
  if (channel === 'hero_1tap') return isEn ? 'Hero 1-Tap' : 'Hero 1 chạm';
  if (channel === 'landing_1tap') return isEn ? 'Landing 1-Tap' : 'Form 1 chạm';
  if (channel === 'pain_diagnostic') return isEn ? 'Industry Blueprint' : 'Cấu hình Ngành NEXO';
  if (channel === 'admin_cms') return 'Admin CMS';
  return isEn ? 'Showcase' : 'Trang giới thiệu';
}

function buildUpsellEmailDraft(lead: StoredTrialLead): { subject: string; body: string } {
  const targetPlan = PLAN_LABELS[lead.upsellTargetPlan || 'growth'];
  const currentPlan = PLAN_LABELS[lead.planId];
  const discount = lead.upsellDiscountPct ?? 20;
  const daysLeft = getTrialDaysLeft(lead);
  const useEn = lead.sourceLang === 'en';

  if (useEn) {
    const subject = `[NEXO] Exclusive ${discount}% Upgrade Offer to ${targetPlan} (${lead.code})`;
    const body = [
      `Hi ${lead.fullName || lead.email},`,
      '',
      `Thanks for trying NEXO (${currentPlan} trial · Code: ${lead.code}).`,
      daysLeft > 0
        ? `Your 14-day free trial has ${daysLeft} day(s) remaining.`
        : `Your 14-day trial window has ended, and your workspace data is safely preserved.`,
      '',
      `Upgrade to NEXO ${targetPlan} today with ${discount}% off when billing annually (${formatVnd(
        lead.upsellValueVnd || 1290000,
        'en'
      )}/month standard rate) — unlocking full multi-branch ERP, POS, DMS, OKR & 10 public portals with zero downtime.`,
      '',
      'Reply to this email and our team will activate your workspace immediately.',
      '',
      'Best regards,',
      'NEXO Customer Success Team',
    ].join('\n');
    return { subject, body };
  }

  const subject = `[NEXO] Ưu đãi nâng cấp gói ${targetPlan} giảm ${discount}% cho mã ${lead.code}`;
  const body = [
    `Chào ${lead.fullName || lead.email},`,
    '',
    `Cảm ơn bạn đã trải nghiệm NEXO (Gói dùng thử ${currentPlan} · Mã: ${lead.code}).`,
    daysLeft > 0
      ? `Thời hạn dùng thử 14 ngày của bạn còn ${daysLeft} ngày.`
      : `Thời hạn dùng thử 14 ngày đã kết thúc, toàn bộ dữ liệu của bạn vẫn được giữ nguyên an toàn.`,
    '',
    `NEXO gửi riêng ưu đãi giảm ${discount}% khi nâng cấp lên gói ${targetPlan} (mức niêm yết ${formatVnd(
      lead.upsellValueVnd || 1290000,
      'vi'
    )}/tháng) — mở khóa trọn bộ ERP đa chi nhánh, POS, DMS, OKR và 10 cổng công khai không gián đoạn dữ liệu.`,
    '',
    'Bạn chỉ cần phản hồi email này để đội ngũ NEXO kích hoạt ngay trong 5 phút.',
    '',
    'Trân trọng,',
    'Đội ngũ NEXO',
  ].join('\n');
  return { subject, body };
}

export const CommercialCenterPanel: React.FC<CommercialCenterPanelProps> = ({
  lang,
  effectiveRole,
  isSuperAdmin = false,
}) => {
  const canManage = isSuperAdmin || effectiveRole === 'manager';
  const isEn = lang === 'en';

  const [activeTab, setActiveTab] = useState<'billing' | 'leads' | 'brand'>('leads');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Subscription state
  const [subscription, setSubscription] = useState<CommercialSubscriptionState | null>(null);
  const [usage, setUsage] = useState({ activeMembers: 1, branchCount: 1 });
  const [plans, setPlans] = useState<CommercialPlanCatalogItem[]>([]);

  // Upgrade / Renewal form
  const [selectedPlan, setSelectedPlan] = useState<'starter' | 'growth' | 'enterprise'>('growth');
  const [selectedCycle, setSelectedCycle] = useState<'monthly' | 'annual'>('annual');
  const [requestVat, setRequestVat] = useState(true);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [activeQrOrder, setActiveQrOrder] = useState<CommercialBillingOrder | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedCode, setCopiedCode] = useState('');
  const [confirmingOrderId, setConfirmingOrderId] = useState('');

  // VAT Profile form
  const [vatCompany, setVatCompany] = useState('');
  const [vatTaxCode, setVatTaxCode] = useState('');
  const [vatEmail, setVatEmail] = useState('');
  const [vatAddress, setVatAddress] = useState('');
  const [savingVat, setSavingVat] = useState(false);

  // Trial & Upsell CMS
  const [trialLeads, setTrialLeads] = useState<StoredTrialLead[]>([]);
  const [stageFilter, setStageFilter] = useState<'all' | 'expiring' | TrialUpsellStage>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingLeadId, setUpdatingLeadId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  // 1-Touch Quick Add Trial Email
  const [quickEmail, setQuickEmail] = useState('');
  const [quickPlan, setQuickPlan] = useState<'starter' | 'growth' | 'enterprise'>('growth');
  const [addingQuick, setAddingQuick] = useState(false);

  // Inline note drafts keyed by leadId
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const subRes = await memberAuthFetch('/api/commercial/subscription');
      if (subRes.ok) {
        const subData = await subRes.json();
        setSubscription(subData.subscription);
        setUsage(subData.usage || { activeMembers: 1, branchCount: 1 });
        setPlans(subData.plans || []);
        if (subData.subscription) {
          setSelectedPlan(subData.subscription.planId);
          setSelectedCycle(subData.subscription.billingCycle);
          setVatCompany(subData.subscription.vatProfile?.companyName || '');
          setVatTaxCode(subData.subscription.vatProfile?.taxCode || '');
          setVatEmail(subData.subscription.vatProfile?.billingEmail || '');
          setVatAddress(subData.subscription.vatProfile?.address || '');
          const latestPending = (subData.subscription.orders || []).find(
            (o: CommercialBillingOrder) => o.status === 'pending'
          );
          if (latestPending) setActiveQrOrder(latestPending);
        }
      }

      if (canManage) {
        const leadsRes = await memberAuthFetch('/api/trial-requests');
        if (leadsRes.ok) {
          const leadsData = await leadsRes.json();
          const items: StoredTrialLead[] = Array.isArray(leadsData.items) ? leadsData.items : [];
          setTrialLeads(items);
          setNoteDrafts((prev) => {
            const next = { ...prev };
            for (const item of items) {
              if (next[item.id] === undefined) {
                next[item.id] = item.staffNote || '';
              }
            }
            return next;
          });
        }
      }
    } catch {
      setError(
        isEn
          ? 'Unable to load commercial & trial data right now.'
          : 'Không thể tải dữ liệu thương mại và khách dùng thử lúc này.'
      );
    } finally {
      setLoading(false);
    }
  }, [canManage, isEn]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Generate local scannable QR code whenever activeQrOrder changes
  useEffect(() => {
    if (!activeQrOrder) {
      setQrDataUrl('');
      return;
    }
    const payload = [
      `BANK:${activeQrOrder.bankCode}`,
      `ACC:${activeQrOrder.accountNumber}`,
      `NAME:${activeQrOrder.accountName}`,
      `AMT:${activeQrOrder.totalVnd}`,
      `NOTE:${activeQrOrder.transferNote}`,
    ].join('|');
    QRCode.toDataURL(payload, { width: 200, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [activeQrOrder]);

  const metrics = useMemo(() => {
    const total = trialLeads.length;
    const upgraded = trialLeads.filter((l) => l.upsellStage === 'upgraded');
    const activeTrials = trialLeads.filter(
      (l) => l.upsellStage !== 'upgraded' && l.upsellStage !== 'churned'
    );
    const expiringSoon = activeTrials.filter((l) => getTrialDaysLeft(l) <= 3);
    const offersSentLeads = trialLeads.filter(
      (l) =>
        (l.upsellOfferCount || 0) > 0 ||
        l.upsellStage === 'upsell_sent' ||
        l.upsellStage === 'negotiating'
    );
    const totalOffers = trialLeads.reduce((acc, l) => acc + (l.upsellOfferCount || 0), 0);
    const convertedMrr = upgraded.reduce((acc, l) => acc + (l.upsellValueVnd || 0), 0);
    const pipelineMrr = activeTrials.reduce((acc, l) => acc + (l.upsellValueVnd || 0), 0);
    const convRate = total > 0 ? Math.round((upgraded.length / total) * 100) : 0;

    return {
      total,
      activeCount: activeTrials.length,
      expiringCount: expiringSoon.length,
      offersSentCount: offersSentLeads.length,
      totalOffers,
      upgradedCount: upgraded.length,
      convertedMrr,
      pipelineMrr,
      convRate,
    };
  }, [trialLeads]);

  const filteredLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return trialLeads.filter((lead) => {
      if (stageFilter === 'expiring') {
        if (
          lead.upsellStage === 'upgraded' ||
          lead.upsellStage === 'churned' ||
          getTrialDaysLeft(lead) > 3
        ) {
          return false;
        }
      } else if (stageFilter !== 'all') {
        if ((lead.upsellStage || 'trial_active') !== stageFilter) return false;
      }

      if (!q) return true;
      return (
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.code || '').toLowerCase().includes(q) ||
        (lead.fullName || '').toLowerCase().includes(q) ||
        (lead.companyName || '').toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q)
      );
    });
  }, [trialLeads, stageFilter, searchQuery]);

  if (!canManage) return null;

  const currentPlanInfo =
    plans.find((p) => p.id === (subscription?.planId || 'growth')) || plans[1];
  const chosenPlanInfo = plans.find((p) => p.id === selectedPlan) || currentPlanInfo;

  const previewMonths = selectedCycle === 'annual' ? 12 : 1;
  const previewUnit = chosenPlanInfo
    ? selectedCycle === 'annual'
      ? chosenPlanInfo.annualMonthlyVnd
      : chosenPlanInfo.monthlyVnd
    : 0;
  const previewSubtotal = previewUnit * previewMonths;
  const previewVat = requestVat ? Math.round(previewSubtotal * 0.08) : 0;
  const previewTotal = previewSubtotal + previewVat;

  const handleCopyText = (key: string, text: string) => {
    if (!navigator.clipboard?.writeText) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedCode(key);
      window.setTimeout(() => setCopiedCode(''), 2200);
    });
  };

  const handleSaveVat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingVat(true);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch('/api/commercial/subscription/vat', {
        method: 'PATCH',
        body: JSON.stringify({
          companyName: vatCompany,
          taxCode: vatTaxCode,
          billingEmail: vatEmail,
          address: vatAddress,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể lưu thông tin xuất hóa đơn VAT.');
        return;
      }
      setNotice(
        isEn
          ? 'Saved VAT e-invoice legal profile.'
          : 'Đã lưu thông tin pháp nhân xuất Hóa đơn điện tử ND123.'
      );
    } catch {
      setError(
        isEn
          ? 'Connection interrupted while saving VAT profile.'
          : 'Kết nối máy chủ bị gián đoạn khi lưu thông tin VAT.'
      );
    } finally {
      setSavingVat(false);
    }
  };

  const handleCreateBillingOrder = async () => {
    setCreatingOrder(true);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch('/api/commercial/subscription/orders', {
        method: 'POST',
        body: JSON.stringify({
          planId: selectedPlan,
          billingCycle: selectedCycle,
          requestVatInvoice: requestVat,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể tạo lệnh thanh toán gia hạn.');
        return;
      }
      setSubscription(data.subscription);
      setActiveQrOrder(data.order);
      setNotice(
        isEn
          ? `Created payment order ${data.order.code}. Scan VietQR or transfer using the reference below.`
          : `Đã tạo lệnh thanh toán ${data.order.code}. Quét mã QR hoặc chuyển khoản theo đúng nội dung bên dưới.`
      );
    } catch {
      setError('Không thể kết nối máy chủ để tạo lệnh thanh toán.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleConfirmOrder = async (orderId: string) => {
    setConfirmingOrderId(orderId);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch(`/api/commercial/subscription/orders/${orderId}/confirm`, {
        method: 'PATCH',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể xác nhận thanh toán.');
        return;
      }
      setSubscription(data.subscription);
      setActiveQrOrder(null);
      setNotice(
        isEn
          ? 'Payment confirmed and new plan activated.'
          : 'Đã xác nhận thanh toán và kích hoạt gói dịch vụ mới thành công.'
      );
    } catch {
      setError('Lỗi kết nối khi xác nhận thanh toán.');
    } finally {
      setConfirmingOrderId('');
    }
  };

  const handleQuickAddEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = quickEmail.trim().toLowerCase();
    if (!cleaned || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setError(
        isEn ? 'Please enter a valid email address.' : 'Vui lòng nhập địa chỉ email hợp lệ.'
      );
      return;
    }
    setAddingQuick(true);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch('/api/trial-requests', {
        method: 'POST',
        body: JSON.stringify({
          email: cleaned,
          planId: quickPlan,
          sourceLang: lang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể thêm email dùng thử.');
        return;
      }
      setTrialLeads((prev) => [data.item, ...prev]);
      setNoteDrafts((prev) => ({ ...prev, [data.item.id]: data.item.staffNote || '' }));
      setQuickEmail('');
      setNotice(
        isEn
          ? `Added 14-day trial for ${cleaned} (${data.item.code}).`
          : `Đã thêm khách dùng thử 14 ngày cho ${cleaned} (${data.item.code}).`
      );
    } catch {
      setError(isEn ? 'Server connection failed.' : 'Không thể kết nối máy chủ.');
    } finally {
      setAddingQuick(false);
    }
  };

  const patchTrialLead = async (
    leadId: string,
    payload: Record<string, unknown>,
    successMsg?: string
  ) => {
    setUpdatingLeadId(leadId);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch(`/api/trial-requests/${leadId}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể cập nhật hồ sơ dùng thử.');
        return null;
      }
      setTrialLeads((prev) => prev.map((item) => (item.id === leadId ? data.item : item)));
      if (successMsg) setNotice(successMsg);
      return data.item as StoredTrialLead;
    } catch {
      setError(
        isEn ? 'Failed to update trial lead.' : 'Không thể cập nhật trạng thái khách dùng thử.'
      );
      return null;
    } finally {
      setUpdatingLeadId('');
    }
  };

  const handleOneTapUpsell = async (lead: StoredTrialLead) => {
    const draft = buildUpsellEmailDraft(lead);
    const fullPitch = `${draft.subject}\n\n${draft.body}`;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(fullPitch).catch(() => {});
    }
    await patchTrialLead(
      lead.id,
      { logUpsellOffer: true },
      isEn
        ? `Logged upsell offer for ${lead.email} & copied ready-to-send email pitch!`
        : `Đã ghi nhận gửi ưu đãi Upsell cho ${lead.email} và sao chép sẵn nội dung email!`
    );
  };

  const handleDeleteLead = async (leadId: string) => {
    setUpdatingLeadId(leadId);
    setError('');
    setNotice('');
    try {
      const res = await memberAuthFetch(`/api/trial-requests/${leadId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Không thể xóa hồ sơ dùng thử.');
        return;
      }
      setTrialLeads((prev) => prev.filter((item) => item.id !== leadId));
      setConfirmDeleteId('');
      setNotice(isEn ? 'Removed trial record.' : 'Đã xóa hồ sơ khách dùng thử.');
    } catch {
      setError(isEn ? 'Unable to delete trial record.' : 'Lỗi kết nối khi xóa hồ sơ.');
    } finally {
      setUpdatingLeadId('');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Code',
      'Email',
      'Name',
      'Phone',
      'Company',
      'Trial Plan',
      'Upsell Target',
      'Discount %',
      'Upsell Stage',
      'Days Left',
      'Offers Sent',
      'Est MRR (VND)',
      'Lang',
      'Channel',
      'Deployment',
      'Pain Points',
      'Created At',
      'Note',
    ];
    const escapeCell = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filteredLeads.map((l) => [
      l.code,
      l.email,
      l.fullName,
      l.phone,
      l.companyName,
      l.planId,
      l.upsellTargetPlan || 'growth',
      l.upsellDiscountPct ?? 20,
      l.upsellStage || 'trial_active',
      getTrialDaysLeft(l),
      l.upsellOfferCount || 0,
      l.upsellValueVnd || 0,
      l.sourceLang || 'vi',
      l.sourceChannel || 'landing',
      l.deploymentModel === 'tailored' ? 'Private Cloud / Tailored' : 'SaaS Cloud',
      (l.painPoints || []).join(' | '),
      formatDate(l.createdAt, 'vi'),
      l.staffNote || '',
    ]);
    const csv = '\uFEFF' + [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nexo-trial-upsell-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-start gap-3">
          <CreditCard className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
          <div>
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {isEn
                ? 'Commercial Center · Trial Upsell CMS & VietQR Billing'
                : 'Trung tâm Thương mại · CMS Dùng thử Upsell & Gói dịch vụ'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isEn
                ? 'Track 1-tap email trial signups, trigger 1-click upsell offers, monitor conversion MRR, and manage VietQR plan renewals.'
                : 'Theo dõi khách đăng ký dùng thử 1 chạm (chỉ cần email), gửi ưu đãi upsell 1 chạm, kiểm soát hạn 14 ngày & doanh thu chuyển đổi.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('leads')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'leads'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? 'Trial & Upsell CMS' : 'Dùng thử & Upsell'} ({metrics.total}
              {metrics.expiringCount > 0
                ? isEn
                  ? ` · ${metrics.expiringCount} expiring`
                  : ` · ${metrics.expiringCount} sắp hết hạn`
                : ''}
              )
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('billing')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'billing'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? 'Plans & VietQR' : 'Gói dịch vụ & VietQR'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('brand')}
              className={`px-3 py-1.5 rounded-md font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'brand'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isEn ? 'NEXO Logo (PNG)' : 'Logo NEXO (PNG)'}
            </button>
          </div>
          <button
            type="button"
            onClick={loadData}
            aria-label={isEn ? 'Refresh commercial data' : 'Làm mới dữ liệu thương mại'}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {loading && !subscription && trialLeads.length === 0 ? (
        <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
          <span>{isEn ? 'Loading commercial data...' : 'Đang tải dữ liệu thương mại...'}</span>
        </div>
      ) : activeTab === 'brand' ? (
        <KovaLogoExportPanel lang={lang} />
      ) : activeTab === 'billing' ? (
        <div className="space-y-6">
          {/* Active Subscription Summary & Quota */}
          {subscription && currentPlanInfo && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {isEn ? 'Current plan' : 'Gói hiện tại'}
                </div>
                <div className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                  {currentPlanInfo.name}
                </div>
                <div className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  {subscription.status === 'active'
                    ? isEn
                      ? 'Active paid subscription'
                      : 'Đang kích hoạt trả phí'
                    : isEn
                    ? '14-day free trial'
                    : 'Đang dùng thử 14 ngày'}{' '}
                  · {isEn ? 'Renews' : 'Gia hạn'}:{' '}
                  <span className="font-mono-num tabular-nums">
                    {formatDate(subscription.renewAt, lang)}
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> {isEn ? 'Team seats' : 'Tài khoản nhân sự'}
                  </span>
                  <span className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                    {usage.activeMembers} / {currentPlanInfo.maxUsers}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((usage.activeMembers / currentPlanInfo.maxUsers) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn
                    ? 'Includes all 7 pillars & 10 public portals'
                    : 'Bao gồm trọn bộ 7 trụ cột và 10 cổng công khai'}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5" />{' '}
                    {isEn ? 'Branches / Warehouses' : 'Chi nhánh / Kho hàng'}
                  </span>
                  <span className="font-mono-num tabular-nums font-bold text-slate-900 dark:text-white">
                    {usage.branchCount} / {currentPlanInfo.maxBranches}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 rounded-full"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((usage.branchCount / currentPlanInfo.maxBranches) * 100)
                      )}%`,
                    }}
                  />
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isEn ? 'Daily automated backups · 99.9% SLA' : 'Sao lưu tự động hằng ngày · SLA 99,9%'}
                </div>
              </div>
            </div>
          )}

          {/* Plan Upgrade & VietQR Checkout Builder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isEn ? 'Upgrade or Renew Subscription' : 'Nâng cấp hoặc Gia hạn gói dịch vụ'}
                </h3>
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedCycle('monthly')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      selectedCycle === 'monthly'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {isEn ? 'Monthly' : 'Theo tháng'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedCycle('annual')}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      selectedCycle === 'annual'
                        ? 'bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 shadow-xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {isEn ? 'Annual (-20%)' : 'Theo năm (-20%)'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {plans.map((p) => {
                  const chosen = selectedPlan === p.id;
                  const unit = selectedCycle === 'annual' ? p.annualMonthlyVnd : p.monthlyVnd;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlan(p.id)}
                      className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer ${
                        chosen
                          ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">
                        {p.name}
                      </div>
                      <div className="mt-1 font-mono-num tabular-nums text-base font-extrabold text-indigo-600 dark:text-indigo-400">
                        {formatVnd(unit, lang)}
                        <span className="text-[11px] font-normal text-slate-500">
                          {isEn ? '/mo' : '/th'}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {isEn
                          ? `Up to ${p.maxUsers} users · ${p.maxBranches} branches`
                          : `Tối đa ${p.maxUsers} nhân sự · ${p.maxBranches} chi nhánh`}
                      </div>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={requestVat}
                  onChange={(e) => setRequestVat(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>
                  {isEn
                    ? 'Issue Decree 123 VAT e-invoice (8% VAT)'
                    : 'Yêu cầu xuất Hóa đơn GTGT điện tử chuẩn Nghị định 123 (VAT 8%)'}
                </span>
              </label>

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>
                    {chosenPlanInfo?.name} × {previewMonths} {isEn ? 'month(s)' : 'tháng'}
                  </span>
                  <span className="font-mono-num tabular-nums font-semibold">
                    {formatVnd(previewSubtotal, lang)}
                  </span>
                </div>
                {requestVat && (
                  <div className="flex justify-between text-slate-600 dark:text-slate-300">
                    <span>{isEn ? 'VAT (8%)' : 'Thuế GTGT (8%)'}</span>
                    <span className="font-mono-num tabular-nums font-semibold">
                      {formatVnd(previewVat, lang)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex justify-between text-sm font-bold text-slate-900 dark:text-white">
                  <span>{isEn ? 'Total due' : 'Tổng thanh toán'}</span>
                  <span className="font-mono-num tabular-nums text-indigo-600 dark:text-indigo-400">
                    {formatVnd(previewTotal, lang)}
                  </span>
                </div>
              </div>

              <button
                type="button"
                disabled={creatingOrder}
                onClick={handleCreateBillingOrder}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {creatingOrder ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <QrCode className="w-4 h-4" />
                )}
                <span>
                  {isEn ? 'Generate VietQR Transfer Order' : 'Tạo lệnh chuyển khoản VietQR'}
                </span>
              </button>
            </div>

            {/* Active VietQR Payment Slip or VAT Profile */}
            <div className="lg:col-span-5 space-y-4">
              {activeQrOrder ? (
                <div className="rounded-xl border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/40 dark:bg-indigo-950/25 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      {isEn ? 'Payment slip' : 'Phiếu thanh toán'} {activeQrOrder.code}
                    </span>
                    <span className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                      {isEn ? 'Awaiting transfer' : 'Chờ chuyển khoản'}
                    </span>
                  </div>

                  <div className="flex items-center gap-3.5">
                    {qrDataUrl && (
                      <img
                        src={qrDataUrl}
                        alt={`QR ${activeQrOrder.code}`}
                        className="w-28 h-28 rounded-lg border border-slate-200 bg-white p-1 shrink-0"
                      />
                    )}
                    <div className="text-xs space-y-1.5 min-w-0">
                      <div>
                        <span className="text-slate-500">{isEn ? 'Bank:' : 'Ngân hàng:'}</span>{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {activeQrOrder.bankCode}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">{isEn ? 'Account:' : 'Số TK:'}</span>{' '}
                        <strong className="font-mono-num text-slate-900 dark:text-white">
                          {activeQrOrder.accountNumber}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500">{isEn ? 'Amount:' : 'Số tiền:'}</span>{' '}
                        <strong className="font-mono-num text-indigo-600 dark:text-indigo-400">
                          {formatVnd(activeQrOrder.totalVnd, lang)}
                        </strong>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(activeQrOrder.code, activeQrOrder.transferNote)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                      >
                        {copiedCode === activeQrOrder.code ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span>{isEn ? 'Copied note' : 'Đã chép nội dung CK'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>
                              {isEn ? 'Copy:' : 'Chép:'} {activeQrOrder.transferNote}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {isSuperAdmin && (
                    <button
                      type="button"
                      disabled={confirmingOrderId === activeQrOrder.id}
                      onClick={() => handleConfirmOrder(activeQrOrder.id)}
                      className="w-full h-9 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {confirmingOrderId === activeQrOrder.id
                          ? isEn
                            ? 'Activating...'
                            : 'Đang kích hoạt...'
                          : isEn
                          ? 'Confirm Payment & Activate Plan'
                          : 'Xác nhận đã nhận tiền & Kích hoạt gói'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-4 text-xs text-slate-600 dark:text-slate-400 space-y-1.5">
                  <div className="font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>
                      {isEn ? 'Zero-downtime plan upgrade' : 'An toàn nâng cấp không gián đoạn'}
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    {isEn
                      ? 'Choose a plan and generate a VietQR order for automated reconciliation. All existing CRM, POS, and ERP records remain 100% intact.'
                      : 'Chọn gói và bấm "Tạo lệnh chuyển khoản VietQR" để nhận mã đối soát tự động. Mọi dữ liệu khách hàng, đơn hàng và kho hiện có được giữ nguyên 100%.'}
                  </p>
                </div>
              )}

              {/* VAT Invoice Legal Profile */}
              <form
                onSubmit={handleSaveVat}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                  <FileText className="w-3.5 h-3.5 text-indigo-600" />
                  <span>
                    {isEn ? 'VAT E-Invoice Legal Profile' : 'Thông tin xuất Hóa đơn GTGT (ND123)'}
                  </span>
                </div>
                <input
                  type="text"
                  value={vatCompany}
                  onChange={(e) => setVatCompany(e.target.value)}
                  placeholder={isEn ? 'Registered company name' : 'Tên công ty trên giấy phép ĐKKD'}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={vatTaxCode}
                    onChange={(e) => setVatTaxCode(e.target.value)}
                    placeholder={isEn ? 'Tax ID' : 'Mã số thuế'}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num text-slate-900 dark:text-white"
                  />
                  <input
                    type="email"
                    value={vatEmail}
                    onChange={(e) => setVatEmail(e.target.value)}
                    placeholder={isEn ? 'Billing email' : 'Email nhận HĐĐT'}
                    className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                  />
                </div>
                <input
                  type="text"
                  value={vatAddress}
                  onChange={(e) => setVatAddress(e.target.value)}
                  placeholder={isEn ? 'Billing address' : 'Địa chỉ xuất hóa đơn'}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={savingVat}
                  className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {savingVat
                    ? isEn
                      ? 'Saving...'
                      : 'Đang lưu...'
                    : isEn
                    ? 'Save VAT Profile'
                    : 'Lưu thông tin VAT'}
                </button>
              </form>
            </div>
          </div>

          {/* Billing Order History */}
          {subscription && subscription.orders.length > 0 && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400">
                {isEn ? 'Subscription Payment History' : 'Lịch sử lệnh thanh toán gói dịch vụ'}
              </h3>
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left border-collapse text-xs min-w-[540px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Order' : 'Mã lệnh'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Plan & Cycle' : 'Gói & Chu kỳ'}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{isEn ? 'Total' : 'Tổng tiền'}</th>
                      <th className="py-2.5 px-3 font-semibold">{isEn ? 'Status' : 'Trạng thái'}</th>
                      <th className="py-2.5 px-3 font-semibold text-right">{isEn ? 'Action' : 'Thao tác'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {subscription.orders.slice(0, 8).map((order) => (
                      <tr key={order.id}>
                        <td className="py-2.5 px-3 font-mono-num font-semibold text-slate-900 dark:text-white">
                          {order.code}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                          {order.planName} ({order.months} {isEn ? 'mo' : 'tháng'})
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-num tabular-nums font-semibold text-slate-900 dark:text-white">
                          {formatVnd(order.totalVnd, lang)}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`font-semibold ${
                              order.status === 'paid'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {order.status === 'paid'
                              ? isEn
                                ? 'Activated'
                                : 'Đã kích hoạt'
                              : isEn
                              ? 'Pending'
                              : 'Chờ chuyển khoản'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {order.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => setActiveQrOrder(order)}
                              className="font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              {isEn ? 'Open QR' : 'Mở mã QR'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: ADMIN CMS — 1-TOUCH TRIAL SIGNUPS & UPSELL TRACKER */
        <div className="space-y-5">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Total Trial Signups' : 'Tổng đăng ký dùng thử'}</span>
                <Mail className="w-3.5 h-3.5 text-indigo-500" />
              </div>
              <div className="mt-1 font-mono-num tabular-nums text-xl font-extrabold text-slate-900 dark:text-white">
                {metrics.total}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isEn
                  ? `${metrics.activeCount} active trials in funnel`
                  : `${metrics.activeCount} tài khoản đang dùng thử`}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/40 dark:bg-amber-950/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-amber-700 dark:text-amber-400">
                <span>{isEn ? 'Expiring ≤ 3 Days' : 'Sắp hết hạn ≤ 3 ngày'}</span>
                <Clock className="w-3.5 h-3.5 text-amber-600" />
              </div>
              <div className="mt-1 font-mono-num tabular-nums text-xl font-extrabold text-amber-700 dark:text-amber-300">
                {metrics.expiringCount}
              </div>
              <div className="text-[11px] text-amber-700/80 dark:text-amber-400/80 mt-0.5">
                {isEn ? 'Prime window for upsell pitch' : 'Thời điểm vàng để gửi Upsell'}
              </div>
            </div>

            <div className="rounded-xl border border-violet-200/80 dark:border-violet-900/50 bg-violet-50/40 dark:bg-violet-950/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-violet-700 dark:text-violet-400">
                <span>{isEn ? 'Upsell Offers Sent' : 'Đã gửi Ưu đãi Upsell'}</span>
                <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              </div>
              <div className="mt-1 font-mono-num tabular-nums text-xl font-extrabold text-violet-700 dark:text-violet-300">
                {metrics.offersSentCount}
              </div>
              <div className="text-[11px] text-violet-700/80 dark:text-violet-400/80 mt-0.5">
                {isEn
                  ? `${metrics.totalOffers} total touches logged`
                  : `Tổng ${metrics.totalOffers} lượt gửi ưu đãi`}
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/50 bg-emerald-50/40 dark:bg-emerald-950/20 p-3.5">
              <div className="flex items-center justify-between text-[11px] text-emerald-700 dark:text-emerald-400">
                <span>{isEn ? 'Upgraded & MRR' : 'Chốt Nâng cấp & MRR'}</span>
                <TrendingUp className="w-3.5 h-3.5 text-emerald-600" />
              </div>
              <div className="mt-1 font-mono-num tabular-nums text-xl font-extrabold text-emerald-700 dark:text-emerald-300">
                {metrics.upgradedCount}{' '}
                <span className="text-xs font-semibold">({metrics.convRate}%)</span>
              </div>
              <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 font-mono-num tabular-nums truncate">
                {isEn ? 'MRR:' : 'MRR:'} {formatVnd(metrics.convertedMrr, lang)} ·{' '}
                {isEn ? 'Pipe:' : 'Tiềm năng:'} {formatVnd(metrics.pipelineMrr, lang)}
              </div>
            </div>
          </div>

          {/* 1-Touch Quick Add Email Bar */}
          <form
            onSubmit={handleQuickAddEmail}
            className="rounded-xl border border-indigo-200/70 dark:border-indigo-900/60 bg-indigo-50/35 dark:bg-indigo-950/20 p-3.5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          >
            <div className="flex-1 relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                required
                value={quickEmail}
                onChange={(e) => setQuickEmail(e.target.value)}
                placeholder={
                  isEn
                    ? '1-tap add trial email (e.g. founder@company.com)...'
                    : 'Thêm nhanh email khách dùng thử 1 chạm (vd: ceo@congty.vn)...'
                }
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500"
              />
            </div>
            <select
              aria-label={isEn ? 'Trial plan' : 'Gói dùng thử'}
              value={quickPlan}
              onChange={(e) => setQuickPlan(e.target.value as StoredTrialLead['planId'])}
              className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
            >
              <option value="starter">Starter</option>
              <option value="growth">Growth</option>
              <option value="enterprise">Enterprise</option>
            </select>
            <button
              type="submit"
              disabled={addingQuick}
              className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {addingQuick ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{isEn ? '1-Tap Add Trial' : 'Thêm 1 chạm'}</span>
            </button>
          </form>

          {/* Search, Stage Filters & CSV Export */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[220px] max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    isEn
                      ? 'Search email, trial code, company...'
                      : 'Tìm theo email, mã dùng thử, công ty...'
                  }
                  className="w-full h-8.5 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="button"
                disabled={filteredLeads.length === 0}
                onClick={handleExportCsv}
                className="h-8.5 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Export CSV' : 'Xuất CSV'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStageFilter('all')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  stageFilter === 'all'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? 'All' : 'Tất cả'} ({trialLeads.length})
              </button>
              <button
                type="button"
                onClick={() => setStageFilter('expiring')}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                  stageFilter === 'expiring'
                    ? 'bg-amber-600 text-white'
                    : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                }`}
              >
                {isEn ? 'Expiring ≤3d' : 'Sắp hết hạn ≤3d'} ({metrics.expiringCount})
              </button>
              {UPSELL_STAGE_OPTIONS.map((opt) => {
                const count = trialLeads.filter(
                  (l) => (l.upsellStage || 'trial_active') === opt.id
                ).length;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStageFilter(opt.id)}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      stageFilter === opt.id
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {isEn ? opt.labelEn : opt.labelVi} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Trial & Upsell Cards */}
          {filteredLeads.length === 0 ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEn
                ? 'No trial signups match this filter. Any 1-tap email signup from the NEXO landing page appears here automatically.'
                : 'Chưa có khách dùng thử nào trong mục này. Khi khách nhập email 1 chạm trên Trang giới thiệu NEXO, hồ sơ sẽ tự động đổ về đây để theo dõi và upsell.'}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLeads.map((lead) => {
                const stage = lead.upsellStage || 'trial_active';
                const stageMeta =
                  UPSELL_STAGE_OPTIONS.find((s) => s.id === stage) || UPSELL_STAGE_OPTIONS[0];
                const daysLeft = getTrialDaysLeft(lead);
                const isUpgraded = stage === 'upgraded';
                const isBusy = updatingLeadId === lead.id;
                const targetPlan = lead.upsellTargetPlan || 'growth';
                const discountPct = lead.upsellDiscountPct ?? 20;
                const draft = buildUpsellEmailDraft(lead);
                const mailtoHref = `mailto:${encodeURIComponent(lead.email)}?subject=${encodeURIComponent(
                  draft.subject
                )}&body=${encodeURIComponent(draft.body)}`;
                const noteValue = noteDrafts[lead.id] ?? lead.staffNote ?? '';
                const noteDirty = noteValue.trim() !== (lead.staffNote || '').trim();

                return (
                  <div
                    key={lead.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                  >
                    {/* Row 1: Identity, Email, Countdown */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-indigo-600 dark:text-indigo-400">
                            {lead.code}
                          </span>
                          <span className="text-sm font-bold text-slate-900 dark:text-white break-all">
                            {lead.email || lead.phone}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {(lead.sourceLang || 'vi').toUpperCase()}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {getSourceChannelLabel(lead.sourceChannel, isEn)}
                          </span>
                          {lead.deploymentModel && (
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                lead.deploymentModel === 'tailored'
                                  ? 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300'
                                  : 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300'
                              }`}
                            >
                              {lead.deploymentModel === 'tailored'
                                ? isEn
                                  ? 'Private Cloud'
                                  : 'May đo Private Cloud'
                                : 'SaaS Cloud'}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          {lead.fullName && lead.fullName !== lead.email.split('@')[0] && (
                            <span className="font-medium text-slate-700 dark:text-slate-200">
                              {lead.fullName}
                            </span>
                          )}
                          {lead.companyName && <span>{lead.companyName}</span>}
                          {lead.phone && (
                            <span className="font-mono-num text-slate-600 dark:text-slate-300">
                              {lead.phone}
                            </span>
                          )}
                          <span>
                            {isEn ? 'Signed up:' : 'Đăng ký:'} {formatDate(lead.createdAt, lang)}
                          </span>
                          {(lead.upsellOfferCount || 0) > 0 && (
                            <span className="text-violet-600 dark:text-violet-400 font-medium">
                              {isEn
                                ? `${lead.upsellOfferCount} offer(s) sent`
                                : `Đã gửi ${lead.upsellOfferCount} ưu đãi`}
                              {lead.upsellOfferSentAt
                                ? ` · ${formatDate(lead.upsellOfferSentAt, lang)}`
                                : ''}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-semibold ${stageMeta.badgeClass}`}
                        >
                          {isEn ? stageMeta.labelEn : stageMeta.labelVi}
                        </span>
                        {!isUpgraded && (
                          <span
                            className={`px-2 py-0.5 rounded-md text-[11px] font-mono-num font-semibold ${
                              daysLeft <= 0
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                                : daysLeft <= 3
                                ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {daysLeft <= 0
                              ? isEn
                                ? 'Trial expired'
                                : 'Hết hạn dùng thử'
                              : isEn
                              ? `${daysLeft}d left`
                              : `Còn ${daysLeft} ngày`}
                          </span>
                        )}
                      </div>
                    </div>

                    {lead.painPoints && lead.painPoints.length > 0 && (
                      <div className="rounded-lg border border-indigo-100 dark:border-indigo-900/60 bg-indigo-50/40 dark:bg-indigo-950/25 px-3 py-2 space-y-1">
                        <div className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
                          {isEn
                            ? `Selected NEXO blueprint modules (${lead.painPoints.length})`
                            : `Phân hệ NEXO khách hàng đã chọn (${lead.painPoints.length})`}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {lead.painPoints.map((pt) => (
                            <span
                              key={pt}
                              className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-indigo-200/70 dark:border-indigo-800/70 text-[11px] text-slate-700 dark:text-slate-300"
                            >
                              {pt}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Row 2: Upsell Plan Path, Discount, MRR & Stage Selector */}
                    <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1">
                        <span className="text-slate-500">{isEn ? 'Trial:' : 'Đang thử:'}</span>
                        <strong className="text-slate-900 dark:text-white">
                          {PLAN_LABELS[lead.planId]}
                        </strong>
                        <ArrowRight className="w-3 h-3 text-slate-400" />
                        <span className="text-slate-500">{isEn ? 'Upsell:' : 'Mục tiêu:'}</span>
                        <select
                          aria-label={`Target upsell plan for ${lead.email}`}
                          value={targetPlan}
                          disabled={isBusy}
                          onChange={(e) =>
                            patchTrialLead(lead.id, {
                              upsellTargetPlan: e.target.value as StoredTrialLead['planId'],
                            })
                          }
                          className="bg-transparent font-bold text-indigo-600 dark:text-indigo-400 focus:outline-none cursor-pointer"
                        >
                          <option value="starter">Starter</option>
                          <option value="growth">Growth</option>
                          <option value="enterprise">Enterprise</option>
                        </select>
                      </div>

                      <div className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 px-2.5 py-1">
                        <span className="text-slate-500">{isEn ? 'Offer:' : 'Ưu đãi:'}</span>
                        <select
                          aria-label={`Discount for ${lead.email}`}
                          value={discountPct}
                          disabled={isBusy}
                          onChange={(e) =>
                            patchTrialLead(lead.id, {
                              upsellDiscountPct: Number(e.target.value),
                            })
                          }
                          className="bg-transparent font-mono-num font-bold text-slate-900 dark:text-white focus:outline-none cursor-pointer"
                        >
                          <option value={0}>0%</option>
                          <option value={10}>-10%</option>
                          <option value={15}>-15%</option>
                          <option value={20}>-20%</option>
                          <option value={30}>-30%</option>
                        </select>
                        <span className="text-slate-300 dark:text-slate-700">|</span>
                        <span className="font-mono-num tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {formatVnd(lead.upsellValueVnd || 0, lang)}
                          {isEn ? '/mo' : '/th'}
                        </span>
                      </div>

                      <select
                        aria-label={`Upsell stage for ${lead.email}`}
                        value={stage}
                        disabled={isBusy}
                        onChange={(e) =>
                          patchTrialLead(lead.id, {
                            upsellStage: e.target.value as TrialUpsellStage,
                          })
                        }
                        className="h-7.5 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
                      >
                        {UPSELL_STAGE_OPTIONS.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {isEn ? opt.labelEn : opt.labelVi}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Row 3: 1-Touch Action Buttons + Inline Note */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOneTapUpsell(lead)}
                          className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3 h-3" />
                          <span>{isEn ? '1-Tap Upsell' : 'Gửi Upsell 1 chạm'}</span>
                        </button>

                        {lead.email && (
                          <a
                            href={mailtoHref}
                            className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5"
                          >
                            <Mail className="w-3 h-3 text-indigo-500" />
                            <span>{isEn ? 'Open Email' : 'Mở Email'}</span>
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => handleCopyText(`email_${lead.id}`, lead.email || lead.phone)}
                          className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedCode === `email_${lead.id}` ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>{isEn ? 'Copied' : 'Đã chép'}</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>{isEn ? 'Copy Email' : 'Chép Email'}</span>
                            </>
                          )}
                        </button>

                        {!isUpgraded && (
                          <>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                patchTrialLead(
                                  lead.id,
                                  { extendDays: 7 },
                                  isEn
                                    ? `Extended ${lead.email} trial by +7 days.`
                                    : `Đã gia hạn dùng thử +7 ngày cho ${lead.email}.`
                                )
                              }
                              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CalendarPlus className="w-3 h-3" />
                              <span>{isEn ? '+7d' : '+7 ngày'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                patchTrialLead(
                                  lead.id,
                                  { upsellStage: 'upgraded' },
                                  isEn
                                    ? `Marked ${lead.email} as Upgraded Paid!`
                                    : `Đã chốt nâng cấp trả phí cho ${lead.email}!`
                                )
                              }
                              className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>{isEn ? 'Mark Upgraded' : 'Chốt Nâng cấp'}</span>
                            </button>
                          </>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-1 lg:max-w-sm">
                        <input
                          type="text"
                          value={noteValue}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({ ...prev, [lead.id]: e.target.value }))
                          }
                          placeholder={
                            isEn ? 'Add follow-up note...' : 'Ghi chú chăm sóc / lịch gọi...'
                          }
                          className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
                        />
                        {noteDirty && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              patchTrialLead(
                                lead.id,
                                { staffNote: noteValue },
                                isEn ? 'Saved note.' : 'Đã lưu ghi chú chăm sóc.'
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                          >
                            {isEn ? 'Save' : 'Lưu'}
                          </button>
                        )}
                        {confirmDeleteId === lead.id ? (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleDeleteLead(lead.id)}
                            className="h-8 px-2 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {isEn ? 'Confirm' : 'Xóa?'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={isEn ? 'Delete trial lead' : 'Xóa hồ sơ dùng thử'}
                            onClick={() => setConfirmDeleteId(lead.id)}
                            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-900 inline-flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
};

export default CommercialCenterPanel;
