import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BadgeCheck,
  CheckCircle2,
  Copy,
  Crown,
  Download,
  FileStack,
  Gift,
  HardDrive,
  KeyRound,
  LayoutGrid,
  Loader2,
  Mail,
  Megaphone,
  MessageSquareText,
  QrCode,
  RefreshCw,
  Save,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Ticket,
  Trash2,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';
import type {
  AdminMemberRecord,
  AdminPermission,
  AppLanguage,
  CloudPaymentOrder,
  CloudStorageTierId,
  CmsConfigData,
  MemberFeedbackItem,
  PartnerVoucherItem,
  ReferralRecordItem,
  SubscriptionPlanId,
  SupportTicketItem,
  TrialLeadItem,
  TrialLeadStatus,
  UserAccountProfile,
  UserRole,
  VoucherRedemptionItem,
} from '../types';
import {
  ALL_ADMIN_PERMISSIONS,
  adminCountCloudDocuments,
  adminDeleteTrialLead,
  adminLoadAdminMembers,
  adminLoadAllFeedback,
  adminLoadAllPartnerVouchers,
  adminLoadAllPaymentOrders,
  adminLoadAllReferrals,
  adminLoadAllTickets,
  adminLoadAllTrialLeads,
  adminLoadAllUsers,
  adminLoadAllVoucherRedemptions,
  adminUpdateTicketStatus,
  adminUpdateTrialLead,
  adminUpdateUserAccount,
  getEffectiveDriveTiers,
  getEffectivePlanDriveMap,
  isSuperAdminEmail,
  normalizePlanId,
  resolveEffectiveDriveQuota,
  saveCmsConfig,
} from '../services/officeStore';
import {
  AdminFeaturesManagerTab,
  AdminFeedbackManagerTab,
  AdminPaymentOrdersTab,
  AdminRbacManagerTab,
  AdminRewardsAffiliateTab,
} from './AdminCmsExtraTabs';
import { AdminVinaDrivePromoPanel } from './AdminVinaDrivePromoPanel';

interface AdminCmsViewProps {
  user: User;
  lang: AppLanguage;
  cmsConfig: CmsConfigData;
  onCmsConfigSaved: (next: CmsConfigData) => void;
  adminPermissions?: AdminPermission[];
  isSuperAdmin?: boolean;
}

type AdminTab =
  | 'overview'
  | 'users'
  | 'payments'
  | 'drive_promo'
  | 'features'
  | 'rewards'
  | 'leads'
  | 'pricing_cms'
  | 'tickets'
  | 'feedback'
  | 'rbac';

const PLAN_OPTIONS: { id: 'student_free' | 'basic' | 'pro' | 'enterprise'; vi: string; en: string }[] = [
  { id: 'student_free', vi: 'Miễn phí Sinh viên (0đ)', en: 'Student Free (0đ)' },
  { id: 'basic', vi: 'Cơ bản (19k/tháng)', en: 'Basic (19k/mo)' },
  { id: 'pro', vi: 'Chuyên nghiệp Pro (49k)', en: 'Pro (49k/mo)' },
  { id: 'enterprise', vi: 'Doanh nghiệp (129k)', en: 'Enterprise (129k/mo)' },
];

const LEAD_STATUS_OPTIONS: { id: TrialLeadStatus; vi: string; en: string; cls: string }[] = [
  { id: 'new', vi: 'Mới (Chưa liên hệ)', en: 'New', cls: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800' },
  { id: 'contacted', vi: 'Đã gửi Upsell', en: 'Contacted', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' },
  { id: 'converted', vi: 'Đã nâng gói', en: 'Converted', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' },
  { id: 'unsubscribed', vi: 'Không nhu cầu', en: 'Unsubscribed', cls: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700' },
];

export const AdminCmsView: React.FC<AdminCmsViewProps> = ({
  user,
  lang,
  cmsConfig,
  onCmsConfigSaved,
  adminPermissions,
  isSuperAdmin = false,
}) => {
  const effectivePerms = useMemo<AdminPermission[]>(
    () => (isSuperAdmin || !adminPermissions ? [...ALL_ADMIN_PERMISSIONS] : adminPermissions),
    [adminPermissions, isSuperAdmin]
  );
  const can = (perm: AdminPermission) => isSuperAdmin || effectivePerms.includes(perm);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState<UserAccountProfile[]>([]);
  const [admins, setAdmins] = useState<AdminMemberRecord[]>([]);
  const [tickets, setTickets] = useState<SupportTicketItem[]>([]);
  const [leads, setLeads] = useState<TrialLeadItem[]>([]);
  const [vouchers, setVouchers] = useState<PartnerVoucherItem[]>([]);
  const [referrals, setReferrals] = useState<ReferralRecordItem[]>([]);
  const [redemptions, setRedemptions] = useState<VoucherRedemptionItem[]>([]);
  const [feedbackItems, setFeedbackItems] = useState<MemberFeedbackItem[]>([]);
  const [paymentOrders, setPaymentOrders] = useState<CloudPaymentOrder[]>([]);
  const [cloudDocsCount, setCloudDocsCount] = useState(0);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [busyTicketId, setBusyTicketId] = useState<string | null>(null);
  const [busyLeadId, setBusyLeadId] = useState<string | null>(null);
  const [leadNoteDrafts, setLeadNoteDrafts] = useState<Record<string, string>>({});
  const [toast, setToast] = useState('');

  // Filters
  const [userSearch, setUserSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'admin' | 'member'>('all');
  const [planFilter, setPlanFilter] = useState<'all' | 'student_free' | 'basic' | 'pro' | 'enterprise'>('all');
  const [ticketFilter, setTicketFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'all' | TrialLeadStatus>('all');

  // CMS Config Draft
  const [draftConfig, setDraftConfig] = useState<CmsConfigData>(cmsConfig);
  const [savingConfig, setSavingConfig] = useState(false);
  const [mobileTabsExpanded, setMobileTabsExpanded] = useState(false);

  useEffect(() => {
    setDraftConfig(cmsConfig);
  }, [cmsConfig]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? '' : curr)), 3200);
  };

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [uList, aList, tList, lList, docCount, vList, refList, rdmList, fbList, payList] = await Promise.all([
        can('users') || can('overview') || can('rbac') || can('rewards')
          ? adminLoadAllUsers().catch(() => [] as UserAccountProfile[])
          : Promise.resolve([] as UserAccountProfile[]),
        adminLoadAdminMembers().catch(() => [] as AdminMemberRecord[]),
        can('tickets') || can('overview')
          ? adminLoadAllTickets().catch(() => [] as SupportTicketItem[])
          : Promise.resolve([] as SupportTicketItem[]),
        can('leads') || can('overview')
          ? adminLoadAllTrialLeads().catch(() => [] as TrialLeadItem[])
          : Promise.resolve([] as TrialLeadItem[]),
        adminCountCloudDocuments(),
        can('rewards')
          ? adminLoadAllPartnerVouchers().catch(() => [] as PartnerVoucherItem[])
          : Promise.resolve([] as PartnerVoucherItem[]),
        can('rewards')
          ? adminLoadAllReferrals().catch(() => [] as ReferralRecordItem[])
          : Promise.resolve([] as ReferralRecordItem[]),
        can('rewards')
          ? adminLoadAllVoucherRedemptions().catch(() => [] as VoucherRedemptionItem[])
          : Promise.resolve([] as VoucherRedemptionItem[]),
        can('feedback') || can('tickets') || can('overview')
          ? adminLoadAllFeedback().catch(() => [] as MemberFeedbackItem[])
          : Promise.resolve([] as MemberFeedbackItem[]),
        can('users') || can('pricing') || can('rewards') || can('overview')
          ? adminLoadAllPaymentOrders().catch(() => [] as CloudPaymentOrder[])
          : Promise.resolve([] as CloudPaymentOrder[]),
      ]);
      const adminUidSet = new Set(aList.map((a) => a.uid));
      const mergedUsers = uList.map((u) => ({
        ...u,
        role: (isSuperAdminEmail(u.email) || adminUidSet.has(u.uid) || u.role === 'admin'
          ? 'admin'
          : 'member') as UserRole,
      }));
      setUsers(mergedUsers);
      setAdmins(aList);
      setTickets(tList);
      setLeads(lList);
      setVouchers(vList);
      setReferrals(refList);
      setRedemptions(rdmList);
      setFeedbackItems(fbList);
      setPaymentOrders(payList);
      const nextDrafts: Record<string, string> = {};
      lList.forEach((l) => {
        nextDrafts[l.id] = l.note;
      });
      setLeadNoteDrafts(nextDrafts);
      setCloudDocsCount(docCount);
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể tải dữ liệu quản trị từ Firestore.' : 'Failed to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, [user.uid]);

  const metrics = useMemo(() => {
    const planCounts = { student_free: 0, basic: 0, pro: 0, enterprise: 0 };
    let adminCount = 0;
    let suspendedCount = 0;
    users.forEach((u) => {
      const p = normalizePlanId(u.plan);
      planCounts[p] += 1;
      if (u.role === 'admin') adminCount += 1;
      if (u.accountStatus === 'suspended') suspendedCount += 1;
    });
    const mrr =
      planCounts.basic * cmsConfig.basicPriceMonthly +
      planCounts.pro * cmsConfig.proPriceMonthly +
      planCounts.enterprise * cmsConfig.enterprisePriceMonthly;
    const paidUsers = planCounts.basic + planCounts.pro + planCounts.enterprise;
    const openTickets = tickets.filter((t) => t.status === 'open').length;
    const newLeads = leads.filter((l) => l.status === 'new').length;
    const convertedLeads = leads.filter((l) => l.status === 'converted').length;
    return { planCounts, adminCount, suspendedCount, mrr, paidUsers, openTickets, newLeads, convertedLeads };
  }, [users, tickets, leads, cmsConfig]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (planFilter !== 'all' && normalizePlanId(u.plan) !== planFilter) return false;
      if (userSearch.trim()) {
        const q = userSearch.toLowerCase();
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.orgName || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, planFilter, userSearch]);

  const filteredTickets = useMemo(() => {
    return tickets.filter((tk) => (ticketFilter === 'all' ? true : tk.status === ticketFilter));
  }, [tickets, ticketFilter]);

  const filteredLeads = useMemo(() => {
    return leads.filter((l) => {
      if (leadStatusFilter !== 'all' && l.status !== leadStatusFilter) return false;
      if (leadSearch.trim()) {
        const q = leadSearch.toLowerCase();
        return (
          l.email.toLowerCase().includes(q) ||
          l.templateId.toLowerCase().includes(q) ||
          l.utmSource.toLowerCase().includes(q) ||
          l.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [leads, leadStatusFilter, leadSearch]);

  const handleUpdateLead = async (lead: TrialLeadItem, patch: { status?: TrialLeadStatus; note?: string }) => {
    setBusyLeadId(lead.id);
    try {
      await adminUpdateTrialLead(lead.id, patch);
      setLeads((prev) =>
        prev.map((item) =>
          item.id === lead.id
            ? {
                ...item,
                ...(patch.status !== undefined ? { status: patch.status } : {}),
                ...(patch.note !== undefined ? { note: patch.note } : {}),
                updatedAt: Date.now(),
              }
            : item
        )
      );
      showToast(lang === 'vi' ? `Đã cập nhật lead ${lead.email}` : `Updated lead ${lead.email}`);
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể cập nhật lead.' : 'Failed to update lead.');
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleDeleteLead = async (lead: TrialLeadItem) => {
    setBusyLeadId(lead.id);
    try {
      await adminDeleteTrialLead(lead.id);
      setLeads((prev) => prev.filter((item) => item.id !== lead.id));
      showToast(lang === 'vi' ? `Đã xóa ${lead.email}` : `Deleted ${lead.email}`);
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể xóa lead.' : 'Failed to delete lead.');
    } finally {
      setBusyLeadId(null);
    }
  };

  const handleExportLeadsCsv = () => {
    const header = ['Email', 'Trạng thái', 'Nguồn', 'Mẫu khởi tạo', 'UTM / Referrer', 'Ghi chú Upsell', 'Thời gian đăng ký'];
    const rows = filteredLeads.map((l) => [
      l.email,
      LEAD_STATUS_OPTIONS.find((s) => s.id === l.status)?.vi || l.status,
      l.source,
      l.templateId,
      l.utmSource,
      l.note,
      new Date(l.createdAt).toLocaleString('vi-VN'),
    ]);
    const csv =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) => cols.map((c) => `"${String(c || '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `VinaOffice_Email_DungThu_Upsell_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(lang === 'vi' ? `Đã xuất ${filteredLeads.length} email ra file CSV!` : `Exported ${filteredLeads.length} leads to CSV!`);
  };

  const handleCopyAllLeadEmails = () => {
    const unique = Array.from(new Set(filteredLeads.map((l) => l.email)));
    if (unique.length === 0) return;
    navigator.clipboard?.writeText(unique.join(', ')).catch(() => {});
    showToast(lang === 'vi' ? `Đã sao chép ${unique.length} email để gửi Upsell!` : `Copied ${unique.length} emails!`);
  };

  const handleUpdateUser = async (
    target: UserAccountProfile,
    patch: {
      plan?: SubscriptionPlanId;
      driveTier?: CloudStorageTierId;
      driveBonusGb?: number;
      planExpiresAt?: number;
      loyaltyPoints?: number;
      commissionBalance?: number;
      role?: UserRole;
      accountStatus?: 'active' | 'suspended';
    }
  ) => {
    if (patch.role === 'member' && isSuperAdminEmail(target.email)) {
      showToast(lang === 'vi' ? 'Không thể hạ quyền Super Admin hệ thống.' : 'Cannot demote system Super Admin.');
      return;
    }
    const finalPatch = { ...patch };
    if (finalPatch.plan !== undefined && finalPatch.driveTier === undefined) {
      const planMap = getEffectivePlanDriveMap(cmsConfig);
      finalPatch.driveTier = planMap[normalizePlanId(finalPatch.plan)] || 'free_5gb';
    }
    setBusyUid(target.uid);
    try {
      await adminUpdateUserAccount(user, target, finalPatch);
      setUsers((prev) =>
        prev.map((u) =>
          u.uid === target.uid
            ? {
                ...u,
                ...(finalPatch.plan !== undefined ? { plan: finalPatch.plan } : {}),
                ...(finalPatch.driveTier !== undefined ? { driveTier: finalPatch.driveTier } : {}),
                ...(finalPatch.driveBonusGb !== undefined ? { driveBonusGb: finalPatch.driveBonusGb } : {}),
                ...(finalPatch.planExpiresAt !== undefined ? { planExpiresAt: finalPatch.planExpiresAt } : {}),
                ...(finalPatch.loyaltyPoints !== undefined ? { loyaltyPoints: finalPatch.loyaltyPoints } : {}),
                ...(finalPatch.commissionBalance !== undefined ? { commissionBalance: finalPatch.commissionBalance } : {}),
                ...(finalPatch.role !== undefined ? { role: finalPatch.role } : {}),
                ...(finalPatch.accountStatus !== undefined ? { accountStatus: finalPatch.accountStatus } : {}),
                updatedAt: Date.now(),
              }
            : u
        )
      );
      showToast(
        lang === 'vi'
          ? `Đã cập nhật tài khoản & đồng bộ dung lượng cho ${target.displayName}`
          : `Updated account & synced storage for ${target.displayName}`
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Lỗi phân quyền khi lưu thay đổi.' : 'Permission error updating user.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      await saveCmsConfig(user, draftConfig);
      const saved: CmsConfigData = {
        ...draftConfig,
        updatedBy: user.displayName || user.email || 'Admin',
        updatedAt: Date.now(),
      };
      onCmsConfigSaved(saved);
      showToast(
        lang === 'vi'
          ? 'Đã xuất bản cấu hình bảng giá & thông báo CMS lên toàn hệ thống!'
          : 'Published CMS pricing & announcement live!'
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể lưu cấu hình CMS.' : 'Failed to save CMS config.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleTicket = async (tk: SupportTicketItem) => {
    const nextStatus = tk.status === 'open' ? 'resolved' : 'open';
    setBusyTicketId(tk.id);
    try {
      await adminUpdateTicketStatus(tk.id, nextStatus);
      setTickets((prev) => prev.map((item) => (item.id === tk.id ? { ...item, status: nextStatus } : item)));
      showToast(
        nextStatus === 'resolved'
          ? lang === 'vi'
            ? 'Đã đánh dấu phiếu hỗ trợ hoàn tất.'
            : 'Marked ticket resolved.'
          : lang === 'vi'
          ? 'Đã mở lại phiếu hỗ trợ.'
          : 'Reopened support ticket.'
      );
    } catch (err) {
      console.error(err);
      showToast(lang === 'vi' ? 'Không thể cập nhật phiếu hỗ trợ.' : 'Failed to update ticket.');
    } finally {
      setBusyTicketId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-2.5 sm:px-6 py-2.5 sm:py-6 space-y-2.5 sm:space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="min-w-0">
          <div className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
            <Crown className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'QUẢN TRỊ HỆ THỐNG · ADMIN CMS' : 'SYSTEM GOVERNANCE · ADMIN CMS'}</span>
          </div>
          <h1 className="text-sm sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-1.5 sm:block truncate">
            <Crown className="w-4 h-4 text-amber-600 shrink-0 sm:hidden" />
            <span className="sm:hidden truncate">
              {lang === 'vi' ? 'Quản trị Admin CMS' : 'Admin CMS Console'}
            </span>
            <span className="hidden sm:inline">
              {lang === 'vi' ? 'Trung tâm Quản trị & Phân quyền Thành viên' : 'Admin CMS & Member RBAC Console'}
            </span>
          </h1>
          <p className="hidden sm:block text-sm text-slate-600 dark:text-slate-400 mt-1">
            {lang === 'vi'
              ? 'Quản lý tài khoản thành viên, phân quyền Admin CMS, cấu hình gói cước (Sinh viên 0đ · Cơ bản 19k · Pro · Enterprise) và phiếu hỗ trợ.'
              : 'Manage member roles, subscription tiers, live pricing/announcement CMS, and support tickets.'}
          </p>
        </div>

        <button
          type="button"
          onClick={refreshAll}
          disabled={loading}
          className="inline-flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span className="sm:hidden">{lang === 'vi' ? 'Làm mới' : 'Refresh'}</span>
          <span className="hidden sm:inline">{lang === 'vi' ? 'Làm mới dữ liệu' : 'Refresh Data'}</span>
        </button>
      </div>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold flex items-center gap-2.5 ${
            toast.toLowerCase().includes('không thể') || toast.toLowerCase().includes('lỗi') || toast.toLowerCase().includes('failed')
              ? 'bg-red-50 dark:bg-red-950 border-red-300 dark:border-red-800 text-red-800 dark:text-red-200'
              : 'bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Admin CMS Tab Navigation (Single-Row Swipeable on Mobile with Grid Toggle, Full Wrap on Desktop) */}
      <div className="flex items-start gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-2 sm:pb-3">
        <div
          className={`flex-1 min-w-0 ${
            mobileTabsExpanded
              ? 'grid grid-cols-2 sm:grid-cols-3 md:flex md:flex-wrap gap-1.5'
              : 'flex flex-nowrap md:flex-wrap overflow-x-auto no-scrollbar gap-1.5'
          }`}
        >
          {(
            [
              { id: 'overview' as const, perm: 'overview' as const, icon: ShieldCheck, label: lang === 'vi' ? 'Tổng quan' : 'Overview', shortLabel: lang === 'vi' ? 'Tổng quan' : 'Overview' },
              {
                id: 'users' as const,
                perm: 'users' as const,
                icon: Users,
                label: `${lang === 'vi' ? 'Thành viên & Hạn gói' : 'Members'} (${users.length})`,
                shortLabel: `${lang === 'vi' ? 'Thành viên' : 'Members'} (${users.length})`,
              },
              {
                id: 'payments' as const,
                perm: 'users' as const,
                icon: QrCode,
                label: `${lang === 'vi' ? 'Duyệt QR Drive & Gia hạn' : 'QR Approvals'} (${paymentOrders.filter((o) => o.status === 'pending').length})`,
                shortLabel: `Duyệt QR (${paymentOrders.filter((o) => o.status === 'pending').length})`,
              },
              {
                id: 'drive_promo' as const,
                perm: 'pricing' as const,
                icon: HardDrive,
                label: `${lang === 'vi' ? 'Gói VinaDrive & Khuyến mãi' : 'VinaDrive & Promos'} (${(cmsConfig.promoCampaigns || []).filter((p) => p.active).length})`,
                shortLabel: lang === 'vi' ? 'VinaDrive & KM' : 'Drive & Promo',
              },
              {
                id: 'features' as const,
                perm: 'features' as const,
                icon: Sliders,
                label: lang === 'vi' ? 'Tính năng & Tiện ích' : 'Features & Tools',
                shortLabel: lang === 'vi' ? 'Tính năng' : 'Features',
              },
              {
                id: 'rewards' as const,
                perm: 'rewards' as const,
                icon: Gift,
                label: `${lang === 'vi' ? 'Voucher & Hoa hồng' : 'Rewards & Affiliate'} (${referrals.filter((r) => r.status === 'pending').length})`,
                shortLabel: `Voucher (${referrals.filter((r) => r.status === 'pending').length})`,
              },
              {
                id: 'leads' as const,
                perm: 'leads' as const,
                icon: UserPlus,
                label: `${lang === 'vi' ? 'Email Dùng thử' : 'Leads'} (${leads.length})`,
                shortLabel: `Dùng thử (${leads.length})`,
              },
              { id: 'pricing_cms' as const, perm: 'pricing' as const, icon: Settings2, label: lang === 'vi' ? 'Bảng giá & Banner' : 'Pricing & CMS', shortLabel: lang === 'vi' ? 'Bảng giá' : 'Pricing' },
              {
                id: 'tickets' as const,
                perm: 'tickets' as const,
                icon: Ticket,
                label: `${lang === 'vi' ? 'Hỗ trợ' : 'Tickets'} (${metrics.openTickets})`,
                shortLabel: `Hỗ trợ (${metrics.openTickets})`,
              },
              {
                id: 'feedback' as const,
                perm: 'feedback' as const,
                icon: MessageSquareText,
                label: `${lang === 'vi' ? 'Góp ý & Cải thiện' : 'Feedback'} (${feedbackItems.filter((f) => f.status === 'new').length})`,
                shortLabel: `Góp ý (${feedbackItems.filter((f) => f.status === 'new').length})`,
              },
              {
                id: 'rbac' as const,
                perm: 'rbac' as const,
                icon: KeyRound,
                label: `${lang === 'vi' ? 'Phân quyền Admin' : 'Admin RBAC'} (${admins.length})`,
                shortLabel: `Phân quyền (${admins.length})`,
              },
            ]
          )
            .filter((item) => can(item.perm))
            .map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setMobileTabsExpanded(false);
                  }}
                  className={`inline-flex items-center gap-1 md:gap-1.5 px-2.5 md:px-3 py-1.5 md:py-2 rounded-lg text-[11px] md:text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <item.icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="md:hidden truncate">{item.shortLabel}</span>
                  <span className="hidden md:inline">{item.label}</span>
                </button>
              );
            })}
        </div>
        <button
          type="button"
          onClick={() => setMobileTabsExpanded((prev) => !prev)}
          className={`md:hidden inline-flex items-center justify-center p-1.5 rounded-lg border shrink-0 transition-colors ${
            mobileTabsExpanded
              ? 'bg-slate-900 border-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
          title={mobileTabsExpanded ? 'Thu gọn 1 hàng' : 'Mở tất cả mục quản trị'}
          aria-expanded={mobileTabsExpanded}
        >
          <LayoutGrid className="w-3.5 h-3.5" />
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-xs sm:text-sm text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>{lang === 'vi' ? 'Đang đồng bộ dữ liệu Firestore CMS...' : 'Loading Firestore CMS data...'}</span>
        </div>
      ) : (
        <>
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-3 sm:space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-4">
                <div className="p-2.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500">
                    <span className="truncate">{lang === 'vi' ? 'Tổng thành viên' : 'Total Members'}</span>
                    <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600 shrink-0" />
                  </div>
                  <div className="text-xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 sm:mt-2 tabular-nums">
                    {users.length}
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {metrics.adminCount} Admin · {users.length - metrics.adminCount}{' '}
                    {lang === 'vi' ? 'TV' : 'Mem'}
                  </div>
                </div>

                <div className="p-2.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500">
                    <span className="truncate">{lang === 'vi' ? 'Doanh thu / tháng' : 'Est. Monthly MRR'}</span>
                    <BadgeCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-600 shrink-0" />
                  </div>
                  <div className="text-lg sm:text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 sm:mt-2 tabular-nums truncate">
                    {metrics.mrr.toLocaleString('vi-VN')} ₫
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 truncate">
                    {metrics.paidUsers} {lang === 'vi' ? 'tài khoản trả phí' : 'paid accounts'}
                  </div>
                </div>

                <div className="p-2.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500">
                    <span className="truncate">{lang === 'vi' ? 'Tài liệu Cloud' : 'Cloud Documents'}</span>
                    <FileStack className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-indigo-600 shrink-0" />
                  </div>
                  <div className="text-xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 sm:mt-2 tabular-nums">
                    {cloudDocsCount}
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 truncate">
                    Doc · Sheet · Slide
                  </div>
                </div>

                <div className="p-2.5 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 min-w-0">
                  <div className="flex items-center justify-between gap-1 text-[11px] sm:text-xs text-slate-500">
                    <span className="truncate">{lang === 'vi' ? 'Email Dùng thử' : 'Trial Leads'}</span>
                    <UserPlus className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-blue-600 shrink-0" />
                  </div>
                  <div className="text-xl sm:text-3xl font-bold text-blue-700 dark:text-blue-400 mt-1 sm:mt-2 tabular-nums">
                    {leads.length}
                  </div>
                  <div className="text-[10.5px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 flex items-center justify-between gap-1">
                    <span className="truncate">
                      {metrics.newLeads} {lang === 'vi' ? 'mới' : 'new'} · {metrics.convertedLeads}{' '}
                      {lang === 'vi' ? 'nâng' : 'conv'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTab('leads')}
                      className="text-blue-600 dark:text-blue-400 font-semibold hover:underline shrink-0"
                    >
                      CRM →
                    </button>
                  </div>
                </div>
              </div>

              {/* Subscription Distribution + RBAC Matrix */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-5">
                <div className="p-3 sm:p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 sm:space-y-4">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'vi' ? 'Phân bổ thành viên theo 4 gói cước' : 'Member Distribution by Plan'}
                  </h2>
                  <div className="space-y-3 text-xs">
                    {[
                      {
                        label: lang === 'vi' ? 'Miễn phí Sinh viên (0đ)' : 'Student Free',
                        count: metrics.planCounts.student_free,
                        bar: 'bg-slate-500',
                      },
                      {
                        label: lang === 'vi' ? `Gói Cơ bản (${cmsConfig.basicPriceMonthly.toLocaleString('vi-VN')}đ)` : 'Basic',
                        count: metrics.planCounts.basic,
                        bar: 'bg-blue-600',
                      },
                      {
                        label: lang === 'vi' ? `Gói Pro (${cmsConfig.proPriceMonthly.toLocaleString('vi-VN')}đ)` : 'Pro',
                        count: metrics.planCounts.pro,
                        bar: 'bg-emerald-600',
                      },
                      {
                        label:
                          lang === 'vi'
                            ? `Gói Doanh nghiệp (${cmsConfig.enterprisePriceMonthly.toLocaleString('vi-VN')}đ)`
                            : 'Enterprise',
                        count: metrics.planCounts.enterprise,
                        bar: 'bg-amber-600',
                      },
                    ].map((row) => {
                      const pct = users.length > 0 ? Math.round((row.count / users.length) * 100) : 0;
                      return (
                        <div key={row.label} className="space-y-1">
                          <div className="flex justify-between font-medium text-slate-700 dark:text-slate-300">
                            <span>{row.label}</span>
                            <span className="tabular-nums">
                              {row.count} ({pct}%)
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                    <UserCog className="w-4 h-4 text-blue-600" />
                    <span>{lang === 'vi' ? 'Ma trận phân quyền RBAC (Firestore Enforced)' : 'RBAC Permission Matrix'}</span>
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-left text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="py-2 pr-3 font-medium">{lang === 'vi' ? 'Quyền hạn' : 'Capability'}</th>
                          <th className="py-2 px-2 font-medium text-center">Admin CMS</th>
                          <th className="py-2 pl-2 font-medium text-center">{lang === 'vi' ? 'Thành viên' : 'Member'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                        {[
                          [lang === 'vi' ? 'Soạn Word / Excel Pro / Slides' : 'Word / Excel Pro / Slides', true, true],
                          [lang === 'vi' ? 'Chia sẻ & cộng tác tài liệu của mình' : 'Share own documents', true, true],
                          [lang === 'vi' ? 'Gửi & theo dõi phiếu hỗ trợ cá nhân' : 'Submit own support tickets', true, true],
                          [lang === 'vi' ? 'Xem danh sách & nâng gói thành viên' : 'Manage users & plans', true, false],
                          [lang === 'vi' ? 'Cấp / thu hồi quyền Admin CMS' : 'Grant / revoke Admin role', true, false],
                          [lang === 'vi' ? 'Chỉnh bảng giá & Banner thông báo CMS' : 'Edit CMS pricing & banner', true, false],
                          [lang === 'vi' ? 'Xử lý tất cả phiếu hỗ trợ khách hàng' : 'Resolve all tickets', true, false],
                        ].map(([cap, adm, mem]) => (
                          <tr key={String(cap)}>
                            <td className="py-2 pr-3">{cap}</td>
                            <td className="py-2 px-2 text-center font-semibold text-emerald-600">
                              {adm ? '✓' : '—'}
                            </td>
                            <td className="py-2 pl-2 text-center font-semibold text-slate-500">
                              {mem ? '✓' : '—'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="text-[11px] text-slate-500 pt-1">
                    {lang === 'vi'
                      ? `Admin được xác thực trực tiếp qua Firestore Security Rules (${admins.length + 1} tài khoản có quyền).`
                      : `Roles are strictly enforced at the Firestore Security Rules layer.`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 1.5: TRIAL LEADS & UPSELL CRM */}
          {tab === 'leads' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                      <UserPlus className="w-4 h-4 text-blue-600" />
                      <span>
                        {lang === 'vi'
                          ? 'Kho Email Dùng thử 1 chạm (Firestore /trialLeads)'
                          : '1-Tap Trial Email Leads (Firestore /trialLeads)'}
                      </span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === 'vi'
                        ? 'Mọi email khách nhập ở trang giới thiệu để dùng thử 1 chạm đều tự động lưu bảo mật tại đây để chăm sóc & Upsell gói Cơ bản / Pro / Doanh nghiệp.'
                        : 'Every email submitted for 1-tap free trial is saved here automatically for upsell outreach.'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyAllLeadEmails}
                      disabled={filteredLeads.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40"
                    >
                      <Copy className="w-3.5 h-3.5 text-blue-600" />
                      <span>{lang === 'vi' ? 'Chép danh sách Email' : 'Copy Emails'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportLeadsCsv}
                      disabled={filteredLeads.length === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Xuất Excel (.CSV)' : 'Export CSV'}</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={leadSearch}
                      onChange={(e) => setLeadSearch(e.target.value)}
                      placeholder={lang === 'vi' ? 'Tìm email, mẫu văn bản, nguồn UTM, ghi chú...' : 'Search email, template, note...'}
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <select
                    value={leadStatusFilter}
                    onChange={(e) => setLeadStatusFilter(e.target.value as typeof leadStatusFilter)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="all">{lang === 'vi' ? `Tất cả trạng thái (${leads.length})` : `All (${leads.length})`}</option>
                    {LEAD_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {lang === 'vi' ? opt.vi : opt.en}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium">Email khách dùng thử</th>
                      <th className="px-4 py-3 font-medium">Nguồn &amp; Thời gian</th>
                      <th className="px-4 py-3 font-medium">Trạng thái Upsell</th>
                      <th className="px-4 py-3 font-medium">Ghi chú CSKH</th>
                      <th className="px-4 py-3 font-medium text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredLeads.map((lead) => {
                      const isBusy = busyLeadId === lead.id;
                      const stMeta = LEAD_STATUS_OPTIONS.find((s) => s.id === lead.status) || LEAD_STATUS_OPTIONS[0];
                      const mailSubject = encodeURIComponent('Ưu đãi nâng cấp VinaOffice AI — Tặng ưu đãi gói Cơ bản 19k & Pro');
                      const mailBody = encodeURIComponent(
                        `Chào bạn,\n\nCảm ơn bạn đã trải nghiệm dùng thử VinaOffice AI (VinaDoc · VinaSheet · VinaSlide).\nHiện hệ thống đang có ưu đãi đặc biệt khi nâng cấp lên Gói Cơ bản (${cmsConfig.basicPriceMonthly.toLocaleString('vi-VN')}đ/tháng) hoặc Gói Pro (${cmsConfig.proPriceMonthly.toLocaleString('vi-VN')}đ/tháng) — mở khóa lưu trữ Cloud, đồng bộ đa thiết bị và toàn bộ trợ lý AI văn phòng.\n\nBạn cần hỗ trợ kích hoạt hoặc xuất hóa đơn VAT, hãy phản hồi ngay email này nhé!\n\nTrân trọng,\nĐội ngũ VinaOffice AI`
                      );
                      return (
                        <tr key={lead.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white">{lead.email}</div>
                            <div className="text-[11px] text-slate-500">
                              Mẫu: <span className="font-mono">{lead.templateId || 'hub'}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[11px] text-slate-600 dark:text-slate-300">
                            <div className="font-medium">
                              {lead.source === 'landing_template'
                                ? 'Bấm dùng thử Mẫu'
                                : lead.source === 'landing_modal'
                                ? 'Popup Dùng thử'
                                : 'Ô Email 1 chạm'}
                            </div>
                            <div className="text-slate-400">
                              {new Date(lead.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')} · {lead.utmSource}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isBusy}
                              value={lead.status}
                              onChange={(e) => handleUpdateLead(lead, { status: e.target.value as TrialLeadStatus })}
                              className={`px-2 py-1 rounded border text-xs font-semibold ${stMeta.cls}`}
                            >
                              {LEAD_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                  {lang === 'vi' ? opt.vi : opt.en}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 min-w-[180px]">
                            <input
                              value={leadNoteDrafts[lead.id] ?? lead.note}
                              onChange={(e) =>
                                setLeadNoteDrafts((prev) => ({ ...prev, [lead.id]: e.target.value }))
                              }
                              onBlur={() => {
                                const draft = (leadNoteDrafts[lead.id] ?? lead.note).trim();
                                if (draft !== lead.note) {
                                  void handleUpdateLead(lead, { note: draft });
                                }
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  (e.target as HTMLInputElement).blur();
                                }
                              }}
                              maxLength={500}
                              placeholder="Nhập ghi chú tư vấn (Enter lưu)..."
                              className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                            />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1">
                              <a
                                href={`mailto:${lead.email}?subject=${mailSubject}&body=${mailBody}`}
                                onClick={() => {
                                  if (lead.status === 'new') {
                                    void handleUpdateLead(lead, { status: 'contacted' });
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                                title="Mở trình gửi Email với mẫu Upsell soạn sẵn"
                              >
                                <Mail className="w-3 h-3" />
                                <span>Upsell</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(lead.email).catch(() => {});
                                  showToast(`Đã chép ${lead.email}`);
                                }}
                                className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                                title="Sao chép email"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleDeleteLead(lead)}
                                className="p-1.5 rounded border border-red-200 dark:border-red-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-red-600"
                                title="Xóa lead"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredLeads.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-slate-400">
                          {lang === 'vi'
                            ? 'Chưa có email dùng thử nào được ghi nhận. Khi khách nhập email dùng thử 1 chạm ở trang chủ, hệ thống sẽ tự động lưu tại đây.'
                            : 'No trial email leads yet.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: USERS & RBAC */}
          {tab === 'users' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tìm tên hoặc email thành viên...' : 'Search name or email...'}
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                </div>
                <select
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value as typeof roleFilter)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="all">{lang === 'vi' ? 'Tất cả vai trò' : 'All Roles'}</option>
                  <option value="admin">Admin CMS</option>
                  <option value="member">{lang === 'vi' ? 'Thành viên' : 'Member'}</option>
                </select>
                <select
                  value={planFilter}
                  onChange={(e) => setPlanFilter(e.target.value as typeof planFilter)}
                  className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="all">{lang === 'vi' ? 'Tất cả gói' : 'All Plans'}</option>
                  {PLAN_OPTIONS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'vi' ? p.vi : p.en}
                    </option>
                  ))}
                </select>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Thành viên' : 'Member'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Vai trò' : 'Role'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Gói VinaOffice & Hạn dùng' : 'Plan & Expiry'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Dung lượng VinaDrive (GB)' : 'VinaDrive Quota'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Điểm & Hoa hồng' : 'Points & Comm.'}</th>
                      <th className="px-4 py-3 font-medium">{lang === 'vi' ? 'Trạng thái' : 'Status'}</th>
                      <th className="px-4 py-3 font-medium text-right">{lang === 'vi' ? 'Thao tác' : 'Actions'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {filteredUsers.map((u) => {
                      const isSuper = isSuperAdminEmail(u.email);
                      const isBusy = busyUid === u.uid;
                      const baseExp = u.planExpiresAt && u.planExpiresAt > Date.now() ? u.planExpiresAt : Date.now();
                      const quotaInfo = resolveEffectiveDriveQuota(u, cmsConfig);
                      const driveTierList = getEffectiveDriveTiers(cmsConfig);
                      return (
                        <tr key={u.uid} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              {u.photoURL ? (
                                <img
                                  src={u.photoURL}
                                  alt={u.displayName}
                                  referrerPolicy="no-referrer"
                                  className="w-7 h-7 rounded-full shrink-0"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                                  {u.displayName.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                                  <span className="truncate">{u.displayName}</span>
                                  {isSuper && (
                                    <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                                      Super Admin
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              disabled={isBusy || isSuper || !can('rbac')}
                              value={u.role}
                              onChange={(e) => handleUpdateUser(u, { role: e.target.value as UserRole })}
                              className={`px-2 py-1 rounded border text-xs font-medium ${
                                u.role === 'admin'
                                  ? 'border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                              }`}
                            >
                              <option value="member">{lang === 'vi' ? 'Thành viên' : 'Member'}</option>
                              <option value="admin">Admin CMS</option>
                            </select>
                          </td>
                          <td className="px-4 py-3 space-y-1.5">
                            <select
                              disabled={isBusy}
                              value={normalizePlanId(u.plan)}
                              onChange={(e) =>
                                handleUpdateUser(u, { plan: e.target.value as SubscriptionPlanId })
                              }
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100"
                            >
                              {PLAN_OPTIONS.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {lang === 'vi' ? p.vi : p.en}
                                </option>
                              ))}
                            </select>
                            <div className="flex flex-wrap items-center gap-1 text-[10px]">
                              <span
                                className={`font-mono ${
                                  quotaInfo.isExpired
                                    ? 'text-red-600 dark:text-red-400 font-bold'
                                    : 'text-slate-500'
                                }`}
                              >
                                {u.planExpiresAt && u.planExpiresAt > 0
                                  ? `${quotaInfo.isExpired ? 'Hết hạn:' : 'HSD:'} ${new Date(u.planExpiresAt).toLocaleDateString('vi-VN')}`
                                  : 'Không giới hạn'}
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, { planExpiresAt: baseExp + 30 * 86400_000 })
                                }
                                className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100"
                              >
                                +30n
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, { planExpiresAt: baseExp + 365 * 86400_000 })
                                }
                                className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-semibold hover:bg-emerald-100"
                              >
                                +1 năm
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 space-y-1.5">
                            <select
                              disabled={isBusy}
                              value={u.driveTier || quotaInfo.configuredTierId}
                              onChange={(e) =>
                                handleUpdateUser(u, { driveTier: e.target.value as CloudStorageTierId })
                              }
                              className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-100"
                            >
                              {driveTierList.map((dt) => (
                                <option key={dt.id} value={dt.id}>
                                  {dt.nameVi} ({dt.quotaGb} GB)
                                </option>
                              ))}
                            </select>
                            <div className="flex flex-wrap items-center gap-1 text-[10px]">
                              <span
                                className={`font-mono font-bold ${
                                  quotaInfo.isExpired
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-indigo-700 dark:text-indigo-300'
                                }`}
                                title={
                                  quotaInfo.isExpired
                                    ? 'Gói VinaOffice đã hết hạn, tạm hạ về 5GB'
                                    : `Gốc ${quotaInfo.baseQuotaGb}GB + Thưởng ${quotaInfo.bonusGb}GB`
                                }
                              >
                                {quotaInfo.totalQuotaGb >= 1024
                                  ? `${(quotaInfo.totalQuotaGb / 1024).toFixed(1)} TB`
                                  : `${quotaInfo.totalQuotaGb} GB`}
                                {quotaInfo.bonusGb > 0 ? ` (+${quotaInfo.bonusGb}GB)` : ''}
                                {quotaInfo.isExpired ? ' · Hết hạn' : ''}
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, { driveBonusGb: (u.driveBonusGb || 0) + 20 })
                                }
                                className="px-1.5 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-semibold hover:bg-indigo-100"
                                title="Tặng thêm +20GB Cloud"
                              >
                                +20GB
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, { driveBonusGb: (u.driveBonusGb || 0) + 50 })
                                }
                                className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100"
                                title="Tặng thêm +50GB Cloud"
                              >
                                +50GB
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums text-[11px]">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-amber-600 dark:text-amber-400">
                                {(u.loyaltyPoints || 0).toLocaleString('vi-VN')} điểm
                              </span>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, { loyaltyPoints: (u.loyaltyPoints || 0) + 100 })
                                }
                                className="px-1.5 py-0.5 rounded bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 font-sans font-bold text-[10px] hover:bg-amber-100"
                                title="Thưởng nhanh +100 điểm"
                              >
                                +100
                              </button>
                            </div>
                            <div className="text-emerald-700 dark:text-emerald-400">
                              {(u.commissionBalance || 0).toLocaleString('vi-VN')} ₫
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                                u.accountStatus === 'suspended'
                                  ? 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                                  : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {u.accountStatus === 'suspended'
                                ? lang === 'vi'
                                  ? 'Tạm khóa'
                                  : 'Suspended'
                                : lang === 'vi'
                                ? 'Hoạt động'
                                : 'Active'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            {!isSuper && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() =>
                                  handleUpdateUser(u, {
                                    accountStatus: u.accountStatus === 'suspended' ? 'active' : 'suspended',
                                  })
                                }
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-medium ${
                                  u.accountStatus === 'suspended'
                                    ? 'border-emerald-300 text-emerald-700 hover:bg-emerald-50'
                                    : 'border-red-200 text-red-600 hover:bg-red-50'
                                }`}
                              >
                                {u.accountStatus === 'suspended' ? (
                                  <>
                                    <UserCheck className="w-3 h-3" />
                                    <span>{lang === 'vi' ? 'Mở khóa' : 'Activate'}</span>
                                  </>
                                ) : (
                                  <>
                                    <UserX className="w-3 h-3" />
                                    <span>{lang === 'vi' ? 'Tạm khóa' : 'Suspend'}</span>
                                  </>
                                )}
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {filteredUsers.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                          {lang === 'vi' ? 'Không có thành viên phù hợp bộ lọc.' : 'No matching members.'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PRICING & CMS BANNER */}
          {tab === 'pricing_cms' && (
            <form onSubmit={handleSaveConfig} className="space-y-5">
              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {lang === 'vi' ? 'Thông báo toàn hệ thống (CMS Banner)' : 'Global Announcement Banner'}
                  </h2>
                </div>

                <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftConfig.announcementEnabled}
                    onChange={(e) =>
                      setDraftConfig((c) => ({ ...c, announcementEnabled: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  <span>
                    {lang === 'vi'
                      ? 'Hiển thị thanh thông báo CMS trên đầu không gian làm việc của mọi thành viên'
                      : 'Show announcement bar across all member workspaces'}
                  </span>
                </label>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Loại thông báo' : 'Banner Style'}
                    </label>
                    <select
                      value={draftConfig.announcementType}
                      onChange={(e) =>
                        setDraftConfig((c) => ({
                          ...c,
                          announcementType: e.target.value as CmsConfigData['announcementType'],
                        }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="info">{lang === 'vi' ? 'Thông tin (Xanh dương)' : 'Info (Blue)'}</option>
                      <option value="promo">{lang === 'vi' ? 'Khuyến mãi (Xanh lá)' : 'Promo (Emerald)'}</option>
                      <option value="warning">{lang === 'vi' ? 'Bảo trì / Lưu ý (Vàng)' : 'Notice (Amber)'}</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Nội dung thông báo' : 'Announcement Text'}
                    </label>
                    <input
                      maxLength={300}
                      value={draftConfig.announcementText}
                      onChange={(e) => setDraftConfig((c) => ({ ...c, announcementText: e.target.value }))}
                      placeholder={
                        lang === 'vi'
                          ? 'Vd: Khai mở Gói Cơ bản chỉ từ 19.000đ/tháng & Gói Sinh viên miễn phí trọn đời!'
                          : 'e.g. Basic Plan now starts at 19,000 VND/month!'
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Cấu hình Bảng giá 4 Gói (VNĐ / tháng)' : '4-Tier Monthly Pricing Config (VND)'}
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Miễn phí Sinh viên' : 'Student Free'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.studentPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, studentPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Cơ bản (Mặc định 19.000đ)' : 'Basic (Default 19k)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.basicPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, basicPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Chuyên nghiệp Pro' : 'Pro Plan'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.proPriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, proPriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Gói Doanh nghiệp Enterprise' : 'Enterprise Plan'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={draftConfig.enterprisePriceMonthly}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, enterprisePriceMonthly: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Ưu đãi thanh toán năm (%)' : 'Annual Discount (%)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={draftConfig.annualDiscountPct}
                      onChange={(e) =>
                        setDraftConfig((c) => ({ ...c, annualDiscountPct: Number(e.target.value) || 0 }))
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                      {lang === 'vi' ? 'Hotline / Email chăm sóc khách hàng' : 'Support Hotline / Email'}
                    </label>
                    <input
                      maxLength={120}
                      value={draftConfig.supportHotline}
                      onChange={(e) => setDraftConfig((c) => ({ ...c, supportHotline: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                </div>

                <div className="pt-3 flex items-center justify-between border-t border-slate-200 dark:border-slate-800">
                  <span className="text-[11px] text-slate-500">
                    {lang === 'vi' ? 'Cập nhật gần nhất bởi:' : 'Last updated by:'}{' '}
                    <strong>{cmsConfig.updatedBy}</strong>
                  </span>
                  <button
                    type="submit"
                    disabled={savingConfig}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>
                      {savingConfig
                        ? '...'
                        : lang === 'vi'
                        ? 'Lưu & Xuất bản lên CMS'
                        : 'Save & Publish CMS'}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* TAB 4: SUPPORT TICKETS */}
          {tab === 'tickets' && (
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Quản lý Phiếu Hỗ trợ Thành viên' : 'All Member Support Tickets'}
                </h2>
                <div className="flex items-center gap-1.5 text-xs">
                  {(['all', 'open', 'resolved'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setTicketFilter(f)}
                      className={`px-2.5 py-1 rounded-md font-medium ${
                        ticketFilter === f
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {f === 'all'
                        ? lang === 'vi'
                          ? 'Tất cả'
                          : 'All'
                        : f === 'open'
                        ? lang === 'vi'
                          ? 'Đang mở'
                          : 'Open'
                        : lang === 'vi'
                        ? 'Đã xử lý'
                        : 'Resolved'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredTickets.map((tk) => (
                  <div key={tk.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-white">
                          {tk.subject}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                            tk.priority === 'urgent'
                              ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                              : tk.priority === 'high'
                              ? 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {tk.priority}
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            tk.status === 'resolved'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                          }`}
                        >
                          {tk.status === 'resolved'
                            ? lang === 'vi'
                              ? 'Đã xử lý'
                              : 'Resolved'
                            : lang === 'vi'
                            ? 'Chờ xử lý'
                            : 'Open'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap">
                        {tk.message}
                      </p>
                      <div className="text-[11px] text-slate-400">
                        {tk.userName || 'Thành viên'} ·{' '}
                        {new Date(tk.createdAt).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US')}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busyTicketId === tk.id}
                      onClick={() => handleToggleTicket(tk)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 border ${
                        tk.status === 'open'
                          ? 'bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {tk.status === 'open'
                        ? lang === 'vi'
                          ? 'Đánh dấu đã xử lý'
                          : 'Mark Resolved'
                        : lang === 'vi'
                        ? 'Mở lại phiếu'
                        : 'Reopen'}
                    </button>
                  </div>
                ))}
                {filteredTickets.length === 0 && (
                  <div className="p-8 text-center text-xs text-slate-400 flex flex-col items-center gap-2">
                    <AlertTriangle className="w-5 h-5 text-slate-300" />
                    <span>{lang === 'vi' ? 'Chưa có phiếu hỗ trợ nào.' : 'No support tickets found.'}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: VIETQR DRIVE & PLAN RENEWAL MANUAL APPROVAL */}
          {tab === 'payments' && (can('users') || can('pricing') || can('rewards')) && (
            <AdminPaymentOrdersTab
              actor={user}
              lang={lang}
              orders={paymentOrders}
              onOrdersChanged={setPaymentOrders}
              onUserUpgraded={() => void refreshAll()}
              showToast={showToast}
            />
          )}

          {/* TAB: VINADRIVE STORAGE PLANS & PROMOTION CAMPAIGNS */}
          {tab === 'drive_promo' && can('pricing') && (
            <AdminVinaDrivePromoPanel
              user={user}
              lang={lang}
              cmsConfig={cmsConfig}
              onCmsConfigSaved={onCmsConfigSaved}
              showToast={showToast}
            />
          )}

          {/* TAB 5: FEATURES & UTILITIES SWITCHBOARD */}
          {tab === 'features' && can('features') && (
            <AdminFeaturesManagerTab
              user={user}
              lang={lang}
              cmsConfig={cmsConfig}
              onCmsConfigSaved={onCmsConfigSaved}
              showToast={showToast}
            />
          )}

          {/* TAB 6: PARTNER VOUCHERS, LOYALTY POINTS & AFFILIATE */}
          {tab === 'rewards' && can('rewards') && (
            <AdminRewardsAffiliateTab
              user={user}
              lang={lang}
              cmsConfig={cmsConfig}
              vouchers={vouchers}
              referrals={referrals}
              redemptions={redemptions}
              onVouchersChanged={setVouchers}
              onReferralsChanged={setReferrals}
              onRedemptionsChanged={setRedemptions}
              onCmsConfigSaved={onCmsConfigSaved}
              showToast={showToast}
            />
          )}

          {/* TAB 7: MEMBER FEEDBACK & PRODUCT IMPROVEMENT TRIAGE */}
          {tab === 'feedback' && (can('feedback') || can('tickets')) && (
            <AdminFeedbackManagerTab
              actor={user}
              lang={lang}
              feedbackItems={feedbackItems}
              users={users}
              onFeedbackChanged={setFeedbackItems}
              showToast={showToast}
            />
          )}

          {/* TAB 8: GRANULAR ADMIN CMS RBAC */}
          {tab === 'rbac' && can('rbac') && (
            <AdminRbacManagerTab
              actor={user}
              lang={lang}
              users={users}
              admins={admins}
              onAdminsChanged={setAdmins}
              showToast={showToast}
            />
          )}
        </>
      )}

      {/* Suspended Account Notice Helper for Admins */}
      {metrics.suspendedCount > 0 && (
        <div className="p-3.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            {lang === 'vi'
              ? `Hiện có ${metrics.suspendedCount} tài khoản đang ở trạng thái tạm khóa.`
              : `There are currently ${metrics.suspendedCount} suspended member accounts.`}
          </span>
        </div>
      )}
    </div>
  );
};
