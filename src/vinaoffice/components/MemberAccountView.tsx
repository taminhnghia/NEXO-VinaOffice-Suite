import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Award,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Coins,
  Copy,
  Crown,
  Gift,
  HardDrive,
  Link2,
  Loader2,
  RefreshCw,
  Save,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Tag,
  Ticket,
  TrendingUp,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import type {
  AppLanguage,
  CmsConfigData,
  PartnerVoucherItem,
  ReferralRecordItem,
  SubscriptionPlanId,
  UserAccountProfile,
  VoucherRedemptionItem,
} from '../types';
import {
  getPlanDisplayLabel,
  loadActivePartnerVouchers,
  loadUserReferrals,
  loadUserVoucherRedemptions,
  normalizePlanId,
  redeemPartnerVoucher,
  resolveEffectiveDriveQuota,
  submitReferralRecord,
  updateMemberSelfProfile,
} from '../services/officeStore';

interface MemberAccountViewProps {
  user: User;
  lang: AppLanguage;
  profile: UserAccountProfile;
  cmsConfig: CmsConfigData;
  onProfileUpdated: (next: UserAccountProfile) => void;
  onOpenPlans: () => void;
  onRequestRenewTicket?: (subject: string, message: string) => Promise<void>;
}

type AccountTab = 'plan' | 'referral' | 'vouchers' | 'profile';

const VOUCHER_CAT_LABELS: Record<PartnerVoucherItem['category'], { vi: string; en: string }> = {
  coffee_food: { vi: 'Cà phê & Ẩm thực', en: 'Coffee & Food' },
  shopping: { vi: 'Mua sắm', en: 'Shopping' },
  travel: { vi: 'Di chuyển', en: 'Travel & Mobility' },
  tech_office: { vi: 'Công nghệ & Văn phòng', en: 'Tech & Office' },
  education: { vi: 'Sách & Giáo dục', en: 'Books & Learning' },
};

const REF_STATUS_META: Record<
  ReferralRecordItem['status'],
  { vi: string; en: string; cls: string }
> = {
  pending: {
    vi: 'Chờ duyệt',
    en: 'Pending',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
  },
  approved: {
    vi: 'Đã duyệt · Đã cộng thưởng',
    en: 'Approved · Credited',
    cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800',
  },
  paid: {
    vi: 'Đã chi trả hoa hồng',
    en: 'Commission Paid',
    cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
  },
  rejected: {
    vi: 'Không hợp lệ',
    en: 'Rejected',
    cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
  },
};

export function getSubscriptionExpiryStatus(profile: UserAccountProfile | null): {
  hasExpiry: boolean;
  daysLeft: number;
  isExpired: boolean;
  isExpiringSoon: boolean;
  reminderDays: number;
} {
  const reminderDays = profile?.expiryReminderDays || 7;
  const exp = profile?.planExpiresAt || 0;
  if (!exp || exp <= 0) {
    return { hasExpiry: false, daysLeft: 9999, isExpired: false, isExpiringSoon: false, reminderDays };
  }
  const diffMs = exp - Date.now();
  const daysLeft = Math.ceil(diffMs / 86400_000);
  return {
    hasExpiry: true,
    daysLeft,
    isExpired: daysLeft <= 0,
    isExpiringSoon: daysLeft > 0 && daysLeft <= reminderDays,
    reminderDays,
  };
}

export const MemberAccountView: React.FC<MemberAccountViewProps> = ({
  user,
  lang,
  profile,
  cmsConfig,
  onProfileUpdated,
  onOpenPlans,
  onRequestRenewTicket,
}) => {
  const disabledModules = cmsConfig.disabledModules || [];
  const referralDisabled = disabledModules.includes('referral');
  const vouchersDisabled = disabledModules.includes('vouchers');

  const [tab, setTab] = useState<AccountTab>('plan');
  const [loadingRewards, setLoadingRewards] = useState(false);
  const [vouchers, setVouchers] = useState<PartnerVoucherItem[]>([]);
  const [redemptions, setRedemptions] = useState<VoucherRedemptionItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecordItem[]>([]);
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Profile & Reminder settings form
  const [orgName, setOrgName] = useState(profile.orgName || '');
  const [reminderDays, setReminderDays] = useState(profile.expiryReminderDays || 7);
  const [referredByCode, setReferredByCode] = useState(profile.referredByCode || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [requestingRenew, setRequestingRenew] = useState(false);

  // Referral submission form
  const [refereeName, setRefereeName] = useState('');
  const [refereeEmail, setRefereeEmail] = useState('');
  const [refereePlan, setRefereePlan] = useState<SubscriptionPlanId>('pro');
  const [refereeNote, setRefereeNote] = useState('');
  const [submittingRef, setSubmittingRef] = useState(false);

  // Voucher store filters & confirm
  const [voucherCat, setVoucherCat] = useState<'all' | PartnerVoucherItem['category']>('all');
  const [confirmRedeemId, setConfirmRedeemId] = useState<string | null>(null);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  useEffect(() => {
    setOrgName(profile.orgName || '');
    setReminderDays(profile.expiryReminderDays || 7);
    setReferredByCode(profile.referredByCode || '');
  }, [profile.orgName, profile.expiryReminderDays, profile.referredByCode]);

  const showToast = (msg: string) => {
    setErrorMsg('');
    setToast(msg);
    setTimeout(() => setToast((c) => (c === msg ? '' : c)), 3600);
  };

  const refreshMemberData = async () => {
    setLoadingRewards(true);
    try {
      const [vList, rdmList, refList] = await Promise.all([
        loadActivePartnerVouchers().catch(() => [] as PartnerVoucherItem[]),
        loadUserVoucherRedemptions(user).catch(() => [] as VoucherRedemptionItem[]),
        loadUserReferrals(user).catch(() => [] as ReferralRecordItem[]),
      ]);
      setVouchers(vList);
      setRedemptions(rdmList);
      setReferrals(refList);
    } finally {
      setLoadingRewards(false);
    }
  };

  useEffect(() => {
    void refreshMemberData();
  }, [user.uid]);

  const expiry = useMemo(() => getSubscriptionExpiryStatus(profile), [profile]);
  const normPlan = normalizePlanId(profile.plan);
  const refCode = profile.referralCode || `VO${user.uid.slice(0, 6).toUpperCase()}`;
  const inviteUrl = useMemo(() => {
    try {
      return `${window.location.origin}/?ref=${encodeURIComponent(refCode)}`;
    } catch {
      return `https://vinaoffice.vn/?ref=${refCode}`;
    }
  }, [refCode]);

  const commissionRate = cmsConfig.commissionRatePct ?? 15;
  const pointsPerRef = cmsConfig.pointsPerReferral ?? 200;
  const currentPoints = profile.loyaltyPoints || 0;
  const commissionBalance = profile.commissionBalance || 0;
  const commissionTotal = profile.commissionTotalEarned || 0;

  const filteredVouchers = useMemo(() => {
    return vouchers.filter((v) => (voucherCat === 'all' ? true : v.category === voucherCat));
  }, [vouchers, voucherCat]);

  const handleCopyText = (txt: string, label: string) => {
    navigator.clipboard?.writeText(txt).catch(() => {});
    showToast(lang === 'vi' ? `Đã sao chép ${label}!` : `Copied ${label}!`);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setErrorMsg('');
    try {
      await updateMemberSelfProfile(user, {
        orgName,
        expiryReminderDays: reminderDays,
        referredByCode,
      });
      onProfileUpdated({
        ...profile,
        orgName: orgName.trim() || undefined,
        expiryReminderDays: reminderDays,
        referredByCode: referredByCode.trim().toUpperCase() || undefined,
        updatedAt: Date.now(),
      });
      showToast(
        lang === 'vi'
          ? 'Đã lưu cài đặt nhắc gia hạn và hồ sơ thành viên!'
          : 'Saved renewal reminder & member settings!'
      );
    } catch {
      setErrorMsg(
        lang === 'vi' ? 'Không thể lưu thay đổi lúc này. Vui lòng thử lại.' : 'Failed to save changes.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRequestRenewal = async () => {
    if (!onRequestRenewTicket) {
      onOpenPlans();
      return;
    }
    setRequestingRenew(true);
    try {
      const expStr = profile.planExpiresAt
        ? new Date(profile.planExpiresAt).toLocaleDateString('vi-VN')
        : 'Chưa thiết lập';
      await onRequestRenewTicket(
        `Yêu cầu gia hạn / nâng cấp gói (${getPlanDisplayLabel(profile.plan, 'vi')})`,
        `Thành viên: ${profile.displayName} (${profile.email})\nGói hiện tại: ${getPlanDisplayLabel(
          profile.plan,
          'vi'
        )}\nNgày hết hạn: ${expStr}\nĐơn vị: ${profile.orgName || 'Cá nhân'}\nVui lòng hỗ trợ gia hạn hoặc gửi thông tin thanh toán chuyển khoản / xuất hóa đơn VAT.`
      );
      showToast(
        lang === 'vi'
          ? 'Đã gửi yêu cầu gia hạn đến bộ phận CSKH! Bạn sẽ nhận phản hồi sớm nhất.'
          : 'Renewal request sent to support!'
      );
    } catch {
      setErrorMsg(lang === 'vi' ? 'Không thể gửi yêu cầu gia hạn.' : 'Failed to submit renewal request.');
    } finally {
      setRequestingRenew(false);
    }
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refereeName.trim() || !refereeEmail.trim().includes('@')) {
      setErrorMsg(lang === 'vi' ? 'Vui lòng nhập đầy đủ tên và email hợp lệ của bạn bè.' : 'Enter valid name and email.');
      return;
    }
    if (refereeEmail.trim().toLowerCase() === profile.email.trim().toLowerCase()) {
      setErrorMsg(lang === 'vi' ? 'Không thể tự giới thiệu chính email của bạn.' : 'Cannot refer your own email.');
      return;
    }
    setSubmittingRef(true);
    setErrorMsg('');
    try {
      const created = await submitReferralRecord(user, profile, cmsConfig, {
        refereeName: refereeName.trim(),
        refereeEmail: refereeEmail.trim(),
        planPurchased: refereePlan,
        note: refereeNote.trim(),
      });
      setReferrals((prev) => [created, ...prev]);
      setRefereeName('');
      setRefereeEmail('');
      setRefereeNote('');
      showToast(
        lang === 'vi'
          ? 'Đã ghi nhận lời giới thiệu! Khi Admin xác nhận nâng gói, hoa hồng và điểm sẽ tự động cộng vào ví.'
          : 'Referral submitted! Commission & points will be credited upon approval.'
      );
    } catch {
      setErrorMsg(lang === 'vi' ? 'Không thể gửi thông tin giới thiệu.' : 'Failed to submit referral.');
    } finally {
      setSubmittingRef(false);
    }
  };

  const handleRedeemVoucher = async (voucher: PartnerVoucherItem) => {
    if (currentPoints < voucher.pointsCost) {
      setErrorMsg(
        lang === 'vi'
          ? `Bạn cần thêm ${(voucher.pointsCost - currentPoints).toLocaleString('vi-VN')} điểm để đổi ưu đãi này.`
          : 'Not enough loyalty points.'
      );
      return;
    }
    setRedeemingId(voucher.id);
    setErrorMsg('');
    try {
      const { redemption, nextPoints } = await redeemPartnerVoucher(user, profile, voucher);
      setRedemptions((prev) => [redemption, ...prev]);
      onProfileUpdated({ ...profile, loyaltyPoints: nextPoints, updatedAt: Date.now() });
      setConfirmRedeemId(null);
      showToast(
        lang === 'vi'
          ? `Đổi thành công! Mã voucher ${voucher.partnerName}: ${redemption.voucherCode}`
          : `Redeemed! Code: ${redemption.voucherCode}`
      );
    } catch {
      setErrorMsg(lang === 'vi' ? 'Không thể đổi voucher lúc này. Vui lòng thử lại.' : 'Failed to redeem voucher.');
    } finally {
      setRedeemingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 mb-1">
            <UserCheck className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'QUẢN TRỊ TÀI KHOẢN THÀNH VIÊN' : 'MEMBER ACCOUNT PORTAL'}</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            {lang === 'vi' ? 'Gói cước, Giới thiệu Hoa hồng & Điểm thưởng' : 'Subscription, Affiliate & Partner Rewards'}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'vi'
              ? 'Theo dõi thời hạn sử dụng, cài đặt nhắc gia hạn tự động, giới thiệu bạn bè nhận hoa hồng và đổi điểm lấy Voucher đối tác.'
              : 'Manage plan expiry reminders, track referral commissions, and redeem loyalty points for partner vouchers.'}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start">
          <button
            type="button"
            onClick={refreshMemberData}
            disabled={loadingRewards}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingRewards ? 'animate-spin' : ''}`} />
            <span>{lang === 'vi' ? 'Đồng bộ' : 'Sync'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenPlans}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xem bảng giá gói' : 'View Plans'}</span>
          </button>
        </div>
      </div>

      {/* Expiry Warning Banner inside Account View */}
      {(expiry.isExpired || expiry.isExpiringSoon) && (
        <div
          className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            expiry.isExpired
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-900 dark:text-red-200'
              : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">
                {expiry.isExpired
                  ? lang === 'vi'
                    ? 'Gói cước của bạn đã hết hạn sử dụng!'
                    : 'Your subscription plan has expired!'
                  : lang === 'vi'
                  ? `Gói ${getPlanDisplayLabel(profile.plan, 'vi')} sắp hết hạn trong ${expiry.daysLeft} ngày nữa!`
                  : `Your plan expires in ${expiry.daysLeft} days!`}
              </div>
              <div className="opacity-85 mt-0.5">
                {lang === 'vi'
                  ? `Ngày hết hạn: ${new Date(profile.planExpiresAt || 0).toLocaleDateString('vi-VN')}. Gia hạn ngay để giữ liền mạch lưu trữ Cloud và toàn bộ tiện ích Pro.`
                  : `Expiry date: ${new Date(profile.planExpiresAt || 0).toLocaleDateString('en-US')}. Renew now to avoid interruption.`}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={requestingRenew}
            onClick={handleRequestRenewal}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold shrink-0 text-white ${
              expiry.isExpired ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-600 hover:bg-amber-700'
            }`}
          >
            {requestingRenew
              ? '...'
              : lang === 'vi'
              ? 'Gửi yêu cầu gia hạn ngay'
              : 'Request Renewal'}
          </button>
        </div>
      )}

      {/* Alerts */}
      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-xs font-medium text-red-800 dark:text-red-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Gói dịch vụ hiện tại' : 'Current Plan'}</span>
            <Crown className="w-4 h-4 text-amber-500" />
          </div>
          <div className="text-lg font-bold text-slate-900 dark:text-white mt-2 truncate">
            {getPlanDisplayLabel(profile.plan, lang)}
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {expiry.hasExpiry
              ? expiry.isExpired
                ? lang === 'vi'
                  ? 'Đã quá hạn'
                  : 'Expired'
                : `${lang === 'vi' ? 'Còn' : 'Left'} ${expiry.daysLeft} ${lang === 'vi' ? 'ngày' : 'days'} (${new Date(
                    profile.planExpiresAt || 0
                  ).toLocaleDateString('vi-VN')})`
              : normPlan === 'student_free'
              ? lang === 'vi'
                ? 'Miễn phí trọn đời'
                : 'Lifetime Free'
              : lang === 'vi'
              ? 'Đang hoạt động'
              : 'Active'}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Điểm thưởng tích lũy' : 'Loyalty Points'}</span>
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-2 font-mono tabular-nums">
            {currentPoints.toLocaleString('vi-VN')} <span className="text-xs font-sans font-semibold">điểm</span>
          </div>
          <button
            type="button"
            onClick={() => setTab('vouchers')}
            className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline mt-1"
          >
            {lang === 'vi' ? 'Đổi Voucher đối tác →' : 'Redeem Vouchers →'}
          </button>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Ví Hoa hồng khả dụng' : 'Commission Wallet'}</span>
            <Wallet className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-2 font-mono tabular-nums">
            {commissionBalance.toLocaleString('vi-VN')} ₫
          </div>
          <div className="text-xs text-slate-500 mt-1 tabular-nums">
            {lang === 'vi' ? 'Tổng tích lũy:' : 'Lifetime:'} {commissionTotal.toLocaleString('vi-VN')} ₫
          </div>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>{lang === 'vi' ? 'Bạn bè đã giới thiệu' : 'Referred Friends'}</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-2 font-mono tabular-nums">
            {profile.referredCount || 0}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
            <span>{lang === 'vi' ? 'Mã:' : 'Code:'}</span>
            <span className="font-mono font-bold text-slate-700 dark:text-slate-200">{refCode}</span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            { id: 'plan', icon: CalendarClock, label: lang === 'vi' ? 'Gói cước & Nhắc gia hạn' : 'Plan & Expiry' },
            ...(!referralDisabled
              ? [
                  {
                    id: 'referral' as const,
                    icon: Share2,
                    label: lang === 'vi' ? `Giới thiệu & Hoa hồng (${commissionRate}%)` : `Affiliate (${commissionRate}%)`,
                  },
                ]
              : []),
            ...(!vouchersDisabled
              ? [
                  {
                    id: 'vouchers' as const,
                    icon: Gift,
                    label: lang === 'vi' ? `Đổi Voucher Đối tác (${vouchers.length})` : `Partner Vouchers (${vouchers.length})`,
                  },
                ]
              : []),
            { id: 'profile', icon: ShieldCheck, label: lang === 'vi' ? 'Hồ sơ & Quyền lợi' : 'Profile & Benefits' },
          ] as const
        ).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: PLAN & EXPIRY REMINDER */}
      {tab === 'plan' && (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <div className="lg:col-span-3 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <Crown className="w-4 h-4 text-amber-500" />
                  <span>{lang === 'vi' ? 'Thông tin Gói cước & Thời hạn sử dụng' : 'Subscription & Validity'}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {lang === 'vi'
                    ? 'Tự động cảnh báo trên thanh công cụ khi sắp hết hạn để không gián đoạn công việc.'
                    : 'Automatic workspace alerts before expiry.'}
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold">
                {getPlanDisplayLabel(profile.plan, lang)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-slate-500">{lang === 'vi' ? 'Trạng thái' : 'Status'}</div>
                <div className="font-bold text-slate-900 dark:text-white mt-1">
                  {profile.accountStatus === 'suspended'
                    ? lang === 'vi'
                      ? 'Đang tạm khóa'
                      : 'Suspended'
                    : expiry.isExpired
                    ? lang === 'vi'
                      ? 'Cần gia hạn'
                      : 'Needs Renewal'
                    : lang === 'vi'
                    ? 'Đang hoạt động'
                    : 'Active'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-slate-500">{lang === 'vi' ? 'Ngày hết hạn' : 'Expiration Date'}</div>
                <div className="font-bold font-mono text-slate-900 dark:text-white mt-1 tabular-nums">
                  {expiry.hasExpiry
                    ? new Date(profile.planExpiresAt || 0).toLocaleDateString('vi-VN')
                    : lang === 'vi'
                    ? 'Không giới hạn'
                    : 'No Expiry'}
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                <div className="text-slate-500">{lang === 'vi' ? 'Nhắc trước hạn' : 'Reminder Lead Time'}</div>
                <div className="font-bold text-blue-600 dark:text-blue-400 mt-1 tabular-nums">
                  {reminderDays} {lang === 'vi' ? 'ngày' : 'days'}
                </div>
              </div>
            </div>

            {(() => {
              const driveQuota = resolveEffectiveDriveQuota(profile, cmsConfig);
              return (
                <div
                  className={`p-3.5 rounded-lg border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                    driveQuota.isExpired
                      ? 'bg-red-50/70 dark:bg-red-950/30 border-red-200 dark:border-red-900'
                      : 'bg-indigo-50/60 dark:bg-indigo-950/25 border-indigo-200 dark:border-indigo-900/70'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <HardDrive
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        driveQuota.isExpired ? 'text-red-600' : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    />
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white flex flex-wrap items-center gap-1.5">
                        <span>
                          {lang === 'vi' ? 'Dung lượng VinaDrive đồng bộ:' : 'Synced VinaDrive Quota:'}
                        </span>
                        <span className="font-mono text-indigo-700 dark:text-indigo-300">
                          {driveQuota.totalQuotaGb >= 1024
                            ? `${(driveQuota.totalQuotaGb / 1024).toFixed(driveQuota.totalQuotaGb % 1024 === 0 ? 0 : 1)} TB`
                            : `${driveQuota.totalQuotaGb} GB`}
                        </span>
                        {driveQuota.bonusGb > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                            +{driveQuota.bonusGb} GB KM
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                        {driveQuota.isExpired
                          ? lang === 'vi'
                            ? `Gói VinaOffice đã hết hạn nên dung lượng tạm hạ về 5 GB. Gia hạn để khôi phục ngay ${driveQuota.configuredTierConfig.quotaGb} GB.`
                            : `VinaOffice plan expired; storage temporarily reverted to 5 GB. Renew to restore ${driveQuota.configuredTierConfig.quotaGb} GB.`
                          : lang === 'vi'
                          ? `Gói ${driveQuota.tierConfig.nameVi} · Đồng bộ tự động theo tài khoản & hạn gói VinaOffice.`
                          : `${driveQuota.tierConfig.nameEn} · Automatically synchronized with your VinaOffice plan validity.`}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {expiry.hasExpiry && (
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>{lang === 'vi' ? 'Thời lượng còn lại (chu kỳ 365 ngày)' : 'Remaining Cycle'}</span>
                  <span className="font-mono tabular-nums">
                    {expiry.isExpired ? '0 ngày' : `${expiry.daysLeft} ngày`}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      expiry.isExpired
                        ? 'bg-red-600'
                        : expiry.isExpiringSoon
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, Math.round((Math.max(0, expiry.daysLeft) / 365) * 100)))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={handleRequestRenewal}
                disabled={requestingRenew}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {requestingRenew
                    ? '...'
                    : lang === 'vi'
                    ? 'Yêu cầu Gia hạn / Nâng gói ngay'
                    : 'Request Renewal / Upgrade'}
                </span>
              </button>
              <button
                type="button"
                onClick={onOpenPlans}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>{lang === 'vi' ? 'So sánh 4 gói cước' : 'Compare Plans'}</span>
              </button>
            </div>
          </div>

          {/* Reminder & Org Settings Form */}
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <BellRing className="w-4 h-4 text-blue-600" />
              <span>{lang === 'vi' ? 'Cài đặt Nhắc hạn & Đơn vị' : 'Reminder & Organization'}</span>
            </h2>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Nhắc tôi trước khi gói hết hạn' : 'Remind me before expiry'}
                </label>
                <select
                  value={reminderDays}
                  onChange={(e) => setReminderDays(Number(e.target.value) || 7)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value={3}>3 {lang === 'vi' ? 'ngày trước khi hết hạn' : 'days before'}</option>
                  <option value={7}>7 {lang === 'vi' ? 'ngày trước khi hết hạn (Khuyên dùng)' : 'days before (Recommended)'}</option>
                  <option value={14}>14 {lang === 'vi' ? 'ngày trước khi hết hạn' : 'days before'}</option>
                  <option value={30}>30 {lang === 'vi' ? 'ngày trước khi hết hạn' : 'days before'}</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Tên công ty / Tổ chức (hiện trên hóa đơn)' : 'Organization Name'}
                </label>
                <input
                  maxLength={120}
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  placeholder="Vd: Công ty TNHH Thương mại ABC"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Mã người giới thiệu (nếu có)' : 'Referred By Code'}
                </label>
                <input
                  maxLength={32}
                  value={referredByCode}
                  onChange={(e) => setReferredByCode(e.target.value.toUpperCase())}
                  placeholder="Vd: VO8A9B2C"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono uppercase"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingProfile ? '...' : lang === 'vi' ? 'Lưu cài đặt' : 'Save Settings'}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: AFFILIATE & REFERRAL */}
      {tab === 'referral' && !referralDisabled && (
        <div className="space-y-5">
          {/* Invite Box */}
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                  <span>
                    {lang === 'vi'
                      ? `Chương trình Giới thiệu Nhận ${commissionRate}% Hoa hồng + ${pointsPerRef} Điểm thưởng`
                      : `Referral Program: Earn ${commissionRate}% Commission + ${pointsPerRef} Points`}
                  </span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                  {lang === 'vi'
                    ? 'Chia sẻ liên kết giới thiệu cá nhân cho đồng nghiệp hoặc doanh nghiệp. Mỗi tài khoản nâng gói thành công sẽ cộng thẳng hoa hồng VNĐ và điểm đổi Voucher vào ví của bạn.'
                    : 'Share your personal invite link. Every verified paid upgrade credits VND commission and reward points to your wallet.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <div className="px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 font-mono text-sm font-bold text-slate-900 dark:text-white tracking-wider">
                  {refCode}
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(refCode, lang === 'vi' ? 'mã giới thiệu' : 'referral code')}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Chép mã' : 'Copy'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-200 overflow-x-auto">
                <Link2 className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                <span className="truncate">{inviteUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => handleCopyText(inviteUrl, lang === 'vi' ? 'link giới thiệu' : 'invite link')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shrink-0"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Sao chép Link mời' : 'Copy Invite Link'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
            {/* Register Referred Friend Form */}
            <form
              onSubmit={handleSubmitReferral}
              className="lg:col-span-2 p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3.5"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-blue-600" />
                <span>{lang === 'vi' ? 'Ghi nhận người bạn vừa giới thiệu' : 'Submit Referred Contact'}</span>
              </h3>
              <p className="text-[11px] text-slate-500">
                {lang === 'vi'
                  ? 'Nhập thông tin bạn bè/công ty bạn giới thiệu để hệ thống đối soát nhanh và cộng hoa hồng ngay khi thanh toán.'
                  : 'Register contacts you referred for fast commission verification.'}
              </p>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Họ tên / Tên công ty' : 'Contact / Company Name'}
                  </label>
                  <input
                    required
                    maxLength={100}
                    value={refereeName}
                    onChange={(e) => setRefereeName(e.target.value)}
                    placeholder="Vd: Nguyễn Minh Anh"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Email đăng ký của người được giới thiệu' : 'Referee Email'}
                  </label>
                  <input
                    required
                    type="email"
                    maxLength={160}
                    value={refereeEmail}
                    onChange={(e) => setRefereeEmail(e.target.value)}
                    placeholder="minhanh@congty.vn"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Gói cước dự kiến nâng cấp' : 'Expected Plan'}
                  </label>
                  <select
                    value={refereePlan}
                    onChange={(e) => setRefereePlan(e.target.value as SubscriptionPlanId)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="basic">
                      Gói Cơ bản ({cmsConfig.basicPriceMonthly.toLocaleString('vi-VN')}đ/tháng)
                    </option>
                    <option value="pro">
                      Gói Pro ({cmsConfig.proPriceMonthly.toLocaleString('vi-VN')}đ/tháng)
                    </option>
                    <option value="enterprise">
                      Gói Doanh nghiệp ({cmsConfig.enterprisePriceMonthly.toLocaleString('vi-VN')}đ/tháng)
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Ghi chú (không bắt buộc)' : 'Note (optional)'}
                  </label>
                  <input
                    maxLength={300}
                    value={refereeNote}
                    onChange={(e) => setRefereeNote(e.target.value)}
                    placeholder="Vd: Phòng kế toán 5 người"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submittingRef}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{submittingRef ? '...' : lang === 'vi' ? 'Gửi ghi nhận giới thiệu' : 'Submit Referral'}</span>
              </button>
            </form>

            {/* Referral History Table */}
            <div className="lg:col-span-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'vi' ? `Lịch sử giới thiệu (${referrals.length})` : `Referral History (${referrals.length})`}
                </h3>
                <span className="text-[11px] text-slate-500">
                  {lang === 'vi' ? 'Hoa hồng ước tính tính theo gói 12 tháng' : 'Est. on annual plan'}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">{lang === 'vi' ? 'Người được mời' : 'Referee'}</th>
                      <th className="px-4 py-2.5 font-medium">{lang === 'vi' ? 'Gói' : 'Plan'}</th>
                      <th className="px-4 py-2.5 font-medium text-right">{lang === 'vi' ? 'Hoa hồng / Điểm' : 'Reward'}</th>
                      <th className="px-4 py-2.5 font-medium">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {referrals.map((r) => {
                      const st = REF_STATUS_META[r.status] || REF_STATUS_META.pending;
                      return (
                        <tr key={r.id}>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{r.refereeName}</div>
                            <div className="text-[11px] text-slate-500">{r.refereeEmail}</div>
                          </td>
                          <td className="px-4 py-3 text-slate-700 dark:text-slate-300">
                            {getPlanDisplayLabel(r.planPurchased, lang)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">
                            <div className="font-bold text-emerald-700 dark:text-emerald-400">
                              +{r.commissionVnd.toLocaleString('vi-VN')} ₫
                            </div>
                            <div className="text-[11px] text-amber-600 dark:text-amber-400">
                              +{r.pointsAwarded} điểm
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${st.cls}`}>
                              {lang === 'vi' ? st.vi : st.en}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                    {referrals.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-4 py-10 text-center text-slate-400">
                          {lang === 'vi'
                            ? 'Chưa có lượt giới thiệu nào. Chia sẻ mã mời hoặc nhập thông tin bên trái để bắt đầu nhận hoa hồng!'
                            : 'No referrals yet. Share your link to start earning commissions!'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LOYALTY POINTS & PARTNER VOUCHERS */}
      {tab === 'vouchers' && !vouchersDisabled && (
        <div className="space-y-6">
          {/* Category Filter + Balance */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setVoucherCat('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  voucherCat === 'all'
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {lang === 'vi' ? 'Tất cả ưu đãi' : 'All'}
              </button>
              {(Object.keys(VOUCHER_CAT_LABELS) as PartnerVoucherItem['category'][]).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setVoucherCat(cat)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                    voucherCat === cat
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {lang === 'vi' ? VOUCHER_CAT_LABELS[cat].vi : VOUCHER_CAT_LABELS[cat].en}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300 font-mono tabular-nums">
              <Coins className="w-3.5 h-3.5" />
              <span>
                {lang === 'vi' ? 'Số dư:' : 'Balance:'} {currentPoints.toLocaleString('vi-VN')} điểm
              </span>
            </div>
          </div>

          {loadingRewards ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>{lang === 'vi' ? 'Đang tải kho Voucher đối tác...' : 'Loading partner vouchers...'}</span>
            </div>
          ) : filteredVouchers.length === 0 ? (
            <div className="p-10 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center space-y-2">
              <Gift className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                {lang === 'vi' ? 'Kho Voucher đối tác đang được cập nhật' : 'Partner voucher catalog is being updated'}
              </div>
              <p className="text-xs text-slate-500">
                {lang === 'vi'
                  ? 'Quản trị viên có thể khởi tạo hoặc thêm Voucher mới trong Admin CMS → Voucher & Hoa hồng.'
                  : 'Admins can publish partner vouchers in Admin CMS.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredVouchers.map((v) => {
                const canAfford = currentPoints >= v.pointsCost;
                const isConfirming = confirmRedeemId === v.id;
                const isBusy = redeemingId === v.id;
                return (
                  <div
                    key={v.id}
                    className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[11px] font-bold">
                          <Tag className="w-3 h-3" />
                          {v.partnerName}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {lang === 'vi' ? VOUCHER_CAT_LABELS[v.category].vi : VOUCHER_CAT_LABELS[v.category].en}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">{v.title}</h3>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">{v.description}</p>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                          {v.pointsCost.toLocaleString('vi-VN')} điểm
                        </span>
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {lang === 'vi' ? 'Trị giá:' : 'Value:'} {v.faceValueVnd.toLocaleString('vi-VN')} ₫
                        </span>
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleRedeemVoucher(v)}
                            className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
                          >
                            {isBusy ? '...' : lang === 'vi' ? 'Xác nhận trừ điểm' : 'Confirm Redeem'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRedeemId(null)}
                            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                          >
                            {lang === 'vi' ? 'Hủy' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canAfford || v.stock <= 0}
                          onClick={() => setConfirmRedeemId(v.id)}
                          className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                            canAfford && v.stock > 0
                              ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {v.stock <= 0
                            ? lang === 'vi'
                              ? 'Tạm hết voucher'
                              : 'Out of stock'
                            : canAfford
                            ? lang === 'vi'
                              ? 'Đổi Voucher ngay'
                              : 'Redeem Now'
                            : lang === 'vi'
                            ? `Cần thêm ${(v.pointsCost - currentPoints).toLocaleString('vi-VN')} điểm`
                            : `Need ${(v.pointsCost - currentPoints).toLocaleString('vi-VN')} more pts`}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* My Redeemed Vouchers */}
          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Ticket className="w-4 h-4 text-blue-600" />
                <span>
                  {lang === 'vi'
                    ? `Ví Voucher đã đổi của tôi (${redemptions.length})`
                    : `My Redeemed Vouchers (${redemptions.length})`}
                </span>
              </h3>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {redemptions.map((rdm) => (
                <div key={rdm.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {rdm.partnerName} · {rdm.voucherTitle}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {new Date(rdm.createdAt).toLocaleString('vi-VN')} · -{rdm.pointsCost} điểm
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono font-bold text-slate-900 dark:text-white tracking-wider">
                      {rdm.voucherCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopyText(rdm.voucherCode, 'mã voucher')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{lang === 'vi' ? 'Chép mã' : 'Copy'}</span>
                    </button>
                    <span
                      className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                        rdm.status === 'used'
                          ? 'bg-slate-100 text-slate-500 dark:bg-slate-800'
                          : rdm.status === 'cancelled'
                          ? 'bg-red-50 text-red-600 dark:bg-red-950/40'
                          : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {rdm.status === 'used'
                        ? 'Đã dùng'
                        : rdm.status === 'cancelled'
                        ? 'Đã hủy'
                        : 'Sẵn sàng'}
                    </span>
                  </div>
                </div>
              ))}
              {redemptions.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  {lang === 'vi'
                    ? 'Bạn chưa đổi voucher nào. Tích điểm bằng cách giới thiệu đồng nghiệp để đổi cà phê Highlands, Grab, Shopee miễn phí!'
                    : 'No redeemed vouchers yet.'}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: PROFILE & BENEFITS */}
      {tab === 'profile' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-blue-600" />
              <span>{lang === 'vi' ? 'Thông tin Định danh Tài khoản' : 'Account Identity'}</span>
            </h3>
            <div className="flex items-center gap-3">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-full border border-slate-200 dark:border-slate-700"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-blue-600 text-white font-bold flex items-center justify-center">
                  {profile.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{profile.displayName}</div>
                <div className="text-xs text-slate-500">{profile.email}</div>
              </div>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">UID</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">{profile.uid.slice(0, 14)}…</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">{lang === 'vi' ? 'Vai trò hệ thống' : 'Role'}</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {profile.role === 'admin' ? 'Admin CMS' : lang === 'vi' ? 'Thành viên' : 'Member'}
                </span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">{lang === 'vi' ? 'Đơn vị / Công ty' : 'Organization'}</span>
                <span className="font-medium text-slate-900 dark:text-white">{profile.orgName || '—'}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-slate-500">{lang === 'vi' ? 'Ngày tham gia' : 'Member Since'}</span>
                <span className="font-mono text-slate-700 dark:text-slate-300">
                  {new Date(profile.createdAt).toLocaleDateString('vi-VN')}
                </span>
              </div>
            </div>
          </div>

          <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>{lang === 'vi' ? 'Quyền lợi đang kích hoạt' : 'Active Plan Benefits'}</span>
            </h3>
            <ul className="space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Bộ 3 trình soạn thảo VinaDoc (NĐ 30), VinaSheet Pro (Goal Seek / Kịch bản) & VinaSlide Pro (Slide Master / Presenter).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Hơn 35 tiện ích văn phòng 0đ: Chuyển mã TCVN3/VNI, Thư viện Điều khoản, Gantt, VietQR công nợ, Đọc số tiền song ngữ.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Đồng bộ Cloud Firestore bảo mật, lịch sử phiên bản và chia sẻ phân quyền cộng tác viên.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>Hưởng {commissionRate}% hoa hồng giới thiệu và +{pointsPerRef} điểm thưởng đổi Voucher Highlands, Grab, Shopee, Fahasa.</span>
              </li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
