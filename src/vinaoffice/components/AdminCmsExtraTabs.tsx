import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertCircle,
  Bell,
  CheckCircle2,
  Clock,
  Coins,
  Crown,
  Download,
  Eye,
  EyeOff,
  Gift,
  KeyRound,
  Loader2,
  MessageSquareText,
  Plus,
  QrCode,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Sparkles,
  Tag,
  ThumbsUp,
  Ticket,
  ToggleLeft,
  ToggleRight,
  Trash2,
  TrendingUp,
  UserPlus,
  XCircle,
} from 'lucide-react';
import type {
  AdminMemberRecord,
  AdminPermission,
  AdminTier,
  AppLanguage,
  CloudPaymentOrder,
  CmsConfigData,
  FeedbackCategory,
  FeedbackPriority,
  FeedbackStatus,
  MemberFeedbackItem,
  PartnerVoucherItem,
  ReferralRecordItem,
  UserAccountProfile,
  VoucherRedemptionItem,
} from '../types';
import { ALL_UTILITIES } from './OfficeUtilitiesDirectory';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_MODULES,
  FEEDBACK_PRIORITY_META,
  FEEDBACK_STATUS_META,
} from './MemberFeedbackView';
import {
  ADMIN_TIER_PRESETS,
  ALL_ADMIN_PERMISSIONS,
  adminDeleteFeedback,
  adminDeletePartnerVoucher,
  adminReviewPaymentOrder,
  adminRevokeAdminRole,
  adminSaveAdminPermissions,
  adminSavePartnerVoucher,
  adminSeedDefaultPartnerVouchers,
  adminUpdateFeedback,
  adminUpdateRedemptionStatus,
  adminUpdateReferralRecord,
  getPlanDisplayLabel,
  isSuperAdminEmail,
  saveCmsConfig,
  SUPER_ADMIN_EMAILS,
} from '../services/officeStore';
import { formatFriendlyCloudError } from '../firebase';

const CORE_MODULES: { id: string; vi: string; en: string; descVi: string }[] = [
  { id: 'word', vi: 'VinaDoc (Soạn thảo Word NĐ 30)', en: 'VinaDoc Word', descVi: 'Trình soạn thảo văn bản chuẩn hành chính & AI' },
  { id: 'excel', vi: 'VinaSheet (Bảng tính Excel Pro)', en: 'VinaSheet Excel', descVi: 'Bảng tính công thức, Goal Seek, Kịch bản, Biểu đồ' },
  { id: 'ppt', vi: 'VinaSlide (Thuyết trình Pro)', en: 'VinaSlide Slides', descVi: 'Slide Master, Presenter View & chuyển tiếp' },
  { id: 'templates', vi: 'Kho Mẫu Văn bản & Biểu mẫu', en: 'Template Gallery', descVi: 'Thư viện mẫu công văn, hợp đồng, bảng lương' },
  { id: 'converters', vi: 'Trung tâm Chuyển đổi Tệp', en: 'File Converter Hub', descVi: 'Chuyển đổi Word, Excel, PDF, hình ảnh' },
  { id: 'ai_copilot', vi: 'Trợ lý AI Copilot & Rà soát', en: 'AI Copilot Suite', descVi: 'Soạn thảo thông minh, rà soát hợp đồng AI' },
  { id: 'referral', vi: 'Chương trình Giới thiệu & Hoa hồng', en: 'Affiliate Referral', descVi: 'Cho phép thành viên tạo link mời và nhận hoa hồng' },
  { id: 'vouchers', vi: 'Tích điểm & Đổi Voucher Đối tác', en: 'Partner Vouchers', descVi: 'Cho phép thành viên dùng điểm đổi voucher đối tác' },
  { id: 'feedback', vi: 'Cổng Góp ý & Lộ trình Cải thiện', en: 'Feedback & Roadmap', descVi: 'Góp ý tính năng, báo lỗi, nâng cấp và bình chọn cộng đồng' },
];

const PERM_LABELS: Record<AdminPermission, { vi: string; en: string }> = {
  overview: { vi: 'Tổng quan & KPI', en: 'Overview & KPI' },
  users: { vi: 'Thành viên & Gia hạn', en: 'Members & Expiry' },
  features: { vi: 'Bật/Tắt Tính năng & Tiện ích', en: 'Features & Utilities' },
  rewards: { vi: 'Voucher, Điểm & Hoa hồng', en: 'Vouchers & Affiliate' },
  leads: { vi: 'Email Dùng thử & Upsell', en: 'Trial Leads CRM' },
  tickets: { vi: 'Phiếu Hỗ trợ CSKH', en: 'Support Tickets' },
  feedback: { vi: 'Góp ý & Cải thiện Phần mềm', en: 'Member Feedback' },
  pricing: { vi: 'Bảng giá & Banner CMS', en: 'Pricing & Banner' },
  rbac: { vi: 'Phân quyền Admin CMS', en: 'Admin CMS RBAC' },
};

// ============================================================================
// 1. FEATURES & UTILITIES SWITCHBOARD TAB
// ============================================================================

interface AdminFeaturesManagerTabProps {
  user: User;
  lang: AppLanguage;
  cmsConfig: CmsConfigData;
  onCmsConfigSaved: (next: CmsConfigData) => void;
  showToast: (msg: string) => void;
}

export const AdminFeaturesManagerTab: React.FC<AdminFeaturesManagerTabProps> = ({
  user,
  lang,
  cmsConfig,
  onCmsConfigSaved,
  showToast,
}) => {
  const [disabledModules, setDisabledModules] = useState<string[]>(cmsConfig.disabledModules || []);
  const [disabledTools, setDisabledTools] = useState<string[]>(cmsConfig.disabledTools || []);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<string>('all');
  const [saving, setSaving] = useState(false);

  const toggleModule = (modId: string) => {
    setDisabledModules((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
    );
  };

  const toggleTool = (toolId: string) => {
    setDisabledTools((prev) =>
      prev.includes(toolId) ? prev.filter((t) => t !== toolId) : [...prev, toolId]
    );
  };

  const filteredTools = useMemo(() => {
    return ALL_UTILITIES.filter((u) => {
      if (catFilter !== 'all' && u.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          u.titleVi.toLowerCase().includes(q) ||
          u.descVi.toLowerCase().includes(q) ||
          u.id.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, catFilter]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const next: CmsConfigData = {
        ...cmsConfig,
        disabledModules,
        disabledTools,
        updatedBy: user.displayName || user.email || 'Admin',
        updatedAt: Date.now(),
      };
      await saveCmsConfig(user, next);
      onCmsConfigSaved(next);
      showToast(
        lang === 'vi'
          ? `Đã lưu cấu hình! Đang bật ${CORE_MODULES.length - disabledModules.length}/${CORE_MODULES.length} phân hệ và ${
              ALL_UTILITIES.length - disabledTools.length
            }/${ALL_UTILITIES.length} tiện ích.`
          : 'Saved feature & utility toggles!'
      );
    } catch {
      showToast(lang === 'vi' ? 'Không thể lưu cấu hình tính năng.' : 'Failed to save feature flags.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Save Bar */}
      <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <span>
              {lang === 'vi'
                ? 'Quản trị Bật / Tắt Toàn bộ Tính năng & Tiện ích Hệ thống'
                : 'Global Feature & Utility Switchboard'}
            </span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {lang === 'vi'
              ? `Đang kích hoạt ${CORE_MODULES.length - disabledModules.length}/${CORE_MODULES.length} phân hệ chính và ${
                  ALL_UTILITIES.length - disabledTools.length
                }/${ALL_UTILITIES.length} tiện ích văn phòng. Thay đổi có hiệu lực ngay cho toàn bộ thành viên.`
              : 'Toggle core modules and all office utilities live across member workspaces.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDisabledModules([]);
              setDisabledTools([]);
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {lang === 'vi' ? 'Bật tất cả' : 'Enable All'}
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? '...' : lang === 'vi' ? 'Lưu & Áp dụng ngay' : 'Save & Publish'}</span>
          </button>
        </div>
      </div>

      {/* Core Modules */}
      <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
          {lang === 'vi' ? '1. Phân hệ chính của hệ thống (8 phân hệ)' : '1. Core Application Modules'}
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {CORE_MODULES.map((mod) => {
            const enabled = !disabledModules.includes(mod.id);
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => toggleModule(mod.id)}
                className={`p-3.5 rounded-xl border text-left transition-colors ${
                  enabled
                    ? 'bg-white dark:bg-slate-900 border-emerald-200 dark:border-emerald-800/70'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-65'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                    {lang === 'vi' ? mod.vi : mod.en}
                  </span>
                  {enabled ? (
                    <ToggleRight className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-slate-400 shrink-0" />
                  )}
                </div>
                <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">{mod.descVi}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* All 39 Office Utilities */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            {lang === 'vi'
              ? `2. Kho Tiện ích Văn phòng (${ALL_UTILITIES.length} tiện ích)`
              : `2. Office Utilities Directory (${ALL_UTILITIES.length})`}
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm tên tiện ích..."
                className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">Tất cả danh mục ({ALL_UTILITIES.length})</option>
              <option value="drafting">Soạn thảo &amp; Văn thư</option>
              <option value="finance">Tài chính &amp; Kế toán</option>
              <option value="legal">Pháp lý &amp; Hợp đồng</option>
              <option value="pdf_data">PDF, OCR &amp; Dữ liệu</option>
              <option value="team">Điều hành &amp; Dự án</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 p-4 max-h-[520px] overflow-y-auto">
          {filteredTools.map((tool) => {
            const enabled = !disabledTools.includes(tool.id);
            return (
              <div
                key={tool.id}
                onClick={() => toggleTool(tool.id)}
                className={`p-3 rounded-lg border cursor-pointer transition-colors flex items-start justify-between gap-2.5 ${
                  enabled
                    ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-blue-400'
                    : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 opacity-60'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                    {tool.titleVi}
                  </div>
                  <div className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{tool.descVi}</div>
                  <div className="flex items-center gap-1.5 mt-1">
                    <span className="font-mono text-[10px] text-slate-400">{tool.id}</span>
                    {tool.pricing === '0đ' && (
                      <span className="px-1 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                        0đ
                      </span>
                    )}
                  </div>
                </div>
                <button type="button" className="shrink-0 mt-0.5" aria-label="Toggle">
                  {enabled ? (
                    <ToggleRight className="w-5 h-5 text-emerald-600" />
                  ) : (
                    <ToggleLeft className="w-5 h-5 text-slate-400" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. PARTNER VOUCHERS, LOYALTY POINTS & AFFILIATE MANAGER TAB
// ============================================================================

interface AdminRewardsAffiliateTabProps {
  user: User;
  lang: AppLanguage;
  cmsConfig: CmsConfigData;
  vouchers: PartnerVoucherItem[];
  referrals: ReferralRecordItem[];
  redemptions: VoucherRedemptionItem[];
  onVouchersChanged: (next: PartnerVoucherItem[]) => void;
  onReferralsChanged: (next: ReferralRecordItem[]) => void;
  onRedemptionsChanged: (next: VoucherRedemptionItem[]) => void;
  onCmsConfigSaved: (next: CmsConfigData) => void;
  showToast: (msg: string) => void;
}

export const AdminRewardsAffiliateTab: React.FC<AdminRewardsAffiliateTabProps> = ({
  user,
  lang,
  cmsConfig,
  vouchers,
  referrals,
  redemptions,
  onVouchersChanged,
  onReferralsChanged,
  onRedemptionsChanged,
  onCmsConfigSaved,
  showToast,
}) => {
  const [subTab, setSubTab] = useState<'vouchers' | 'referrals' | 'redemptions'>('vouchers');
  const [seeding, setSeeding] = useState(false);
  const [savingVoucher, setSavingVoucher] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Commission settings draft
  const [commRate, setCommRate] = useState(cmsConfig.commissionRatePct ?? 15);
  const [ptsPerRef, setPtsPerRef] = useState(cmsConfig.pointsPerReferral ?? 200);
  const [savingRate, setSavingRate] = useState(false);

  // Create Voucher Form
  const [partnerName, setPartnerName] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<PartnerVoucherItem['category']>('coffee_food');
  const [pointsCost, setPointsCost] = useState(250);
  const [faceValueVnd, setFaceValueVnd] = useState(50000);
  const [codePrefix, setCodePrefix] = useState('VINA50');
  const [stock, setStock] = useState(100);

  const handleSeedVouchers = async () => {
    setSeeding(true);
    try {
      const created = await adminSeedDefaultPartnerVouchers();
      onVouchersChanged([...created, ...vouchers]);
      showToast('Đã khởi tạo 6 Voucher đối tác Việt Nam (Highlands, Grab, Shopee, Fahasa, Xanh SM, VinaOffice)!');
    } catch {
      showToast('Không thể khởi tạo voucher mẫu.');
    } finally {
      setSeeding(false);
    }
  };

  const handleCreateVoucher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerName.trim() || !title.trim()) return;
    setSavingVoucher(true);
    try {
      const saved = await adminSavePartnerVoucher({
        partnerName: partnerName.trim(),
        title: title.trim(),
        description: description.trim() || `Ưu đãi chính hãng từ đối tác ${partnerName.trim()}`,
        category,
        pointsCost,
        faceValueVnd,
        codePrefix: codePrefix.trim() || 'VINA',
        stock,
        active: true,
        expiresAt: Date.now() + 180 * 86400_000,
      });
      onVouchersChanged([saved, ...vouchers]);
      setPartnerName('');
      setTitle('');
      setDescription('');
      showToast(`Đã thêm Voucher "${saved.title}" lên kho đổi điểm!`);
    } catch {
      showToast('Không thể lưu Voucher mới.');
    } finally {
      setSavingVoucher(false);
    }
  };

  const handleToggleVoucherActive = async (v: PartnerVoucherItem) => {
    setBusyId(v.id);
    try {
      const updated = await adminSavePartnerVoucher({ ...v, active: !v.active });
      onVouchersChanged(vouchers.map((item) => (item.id === v.id ? { ...v, active: updated.active } : item)));
      showToast(updated.active ? `Đã mở hiển thị "${v.title}"` : `Đã ẩn "${v.title}"`);
    } catch {
      showToast('Lỗi cập nhật trạng thái voucher.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteVoucher = async (v: PartnerVoucherItem) => {
    setBusyId(v.id);
    try {
      await adminDeletePartnerVoucher(v.id);
      onVouchersChanged(vouchers.filter((item) => item.id !== v.id));
      showToast(`Đã xóa voucher "${v.title}"`);
    } catch {
      showToast('Không thể xóa voucher.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveAffiliateRates = async () => {
    setSavingRate(true);
    try {
      const next: CmsConfigData = {
        ...cmsConfig,
        commissionRatePct: Math.max(0, Math.min(50, Math.round(commRate))),
        pointsPerReferral: Math.max(0, Math.min(100000, Math.round(ptsPerRef))),
        updatedBy: user.displayName || user.email || 'Admin',
        updatedAt: Date.now(),
      };
      await saveCmsConfig(user, next);
      onCmsConfigSaved(next);
      showToast(`Đã cập nhật tỷ lệ hoa hồng ${next.commissionRatePct}% & +${next.pointsPerReferral} điểm/lượt!`);
    } catch {
      showToast('Không thể lưu tỷ lệ hoa hồng.');
    } finally {
      setSavingRate(false);
    }
  };

  const handleReferralAction = async (
    rec: ReferralRecordItem,
    nextStatus: ReferralRecordItem['status'],
    creditNow: boolean
  ) => {
    setBusyId(rec.id);
    try {
      await adminUpdateReferralRecord(rec, { status: nextStatus }, creditNow);
      onReferralsChanged(
        referrals.map((r) => (r.id === rec.id ? { ...r, status: nextStatus, updatedAt: Date.now() } : r))
      );
      showToast(
        creditNow
          ? `Đã duyệt & cộng +${rec.commissionVnd.toLocaleString('vi-VN')}đ + ${rec.pointsAwarded} điểm cho ${rec.referrerEmail}!`
          : `Đã chuyển trạng thái giới thiệu sang "${nextStatus}".`
      );
    } catch {
      showToast('Lỗi xử lý duyệt hoa hồng.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRedemptionStatus = async (rdm: VoucherRedemptionItem, status: VoucherRedemptionItem['status']) => {
    setBusyId(rdm.id);
    try {
      await adminUpdateRedemptionStatus(rdm.id, status);
      onRedemptionsChanged(redemptions.map((x) => (x.id === rdm.id ? { ...x, status } : x)));
      showToast(`Đã cập nhật mã ${rdm.voucherCode} → ${status}`);
    } catch {
      showToast('Lỗi cập nhật mã voucher.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'vouchers', icon: Gift, label: `Kho Voucher Đối tác (${vouchers.length})` },
            { id: 'referrals', icon: TrendingUp, label: `Duyệt Giới thiệu & Hoa hồng (${referrals.filter((r) => r.status === 'pending').length} chờ)` },
            { id: 'redemptions', icon: Ticket, label: `Lịch sử Đổi Voucher (${redemptions.length})` },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSubTab(s.id as typeof subTab)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                subTab === s.id
                  ? 'bg-blue-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <s.icon className="w-3.5 h-3.5" />
              <span>{s.label}</span>
            </button>
          ))}
        </div>

        {subTab === 'vouchers' && (
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedVouchers}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{seeding ? 'Đang tạo...' : 'Khởi tạo 6 Voucher Đối tác VN mẫu'}</span>
          </button>
        )}
      </div>

      {/* SUBTAB A: PARTNER VOUCHERS */}
      {subTab === 'vouchers' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleCreateVoucher}
            className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 text-xs"
          >
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Plus className="w-4 h-4 text-blue-600" />
              <span>Thêm Voucher Đối tác mới</span>
            </h3>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Tên đối tác</label>
              <input
                required
                maxLength={80}
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Vd: Highlands Coffee, Grab, Shopee..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Tiêu đề ưu đãi</label>
              <input
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Vd: E-Voucher Highlands 50.000đ"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Mô tả điều kiện</label>
              <textarea
                rows={2}
                maxLength={400}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Áp dụng toàn quốc..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Danh mục</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as PartnerVoucherItem['category'])}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="coffee_food">Cà phê & Ẩm thực</option>
                  <option value="shopping">Mua sắm</option>
                  <option value="travel">Di chuyển</option>
                  <option value="tech_office">Công nghệ & VP</option>
                  <option value="education">Sách & Giáo dục</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Tiền tố mã</label>
                <input
                  required
                  maxLength={16}
                  value={codePrefix}
                  onChange={(e) => setCodePrefix(e.target.value.toUpperCase())}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono uppercase"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Điểm đổi</label>
                <input
                  type="number"
                  min={1}
                  value={pointsCost}
                  onChange={(e) => setPointsCost(Number(e.target.value) || 100)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Trị giá (₫)</label>
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={faceValueVnd}
                  onChange={(e) => setFaceValueVnd(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">Số lượng</label>
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Number(e.target.value) || 0)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingVoucher}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              {savingVoucher ? '...' : 'Xuất bản Voucher Đối tác'}
            </button>
          </form>

          <div className="lg:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Danh sách Voucher đang quản lý ({vouchers.length})
              </h3>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 max-h-[460px] overflow-y-auto">
              {vouchers.map((v) => (
                <div key={v.id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-bold text-[11px]">
                        <Tag className="w-3 h-3" />
                        {v.partnerName}
                      </span>
                      <span className="font-bold text-slate-900 dark:text-white truncate">{v.title}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
                      {v.pointsCost} điểm · Trị giá {v.faceValueVnd.toLocaleString('vi-VN')}đ · Kho: {v.stock} · Prefix:{' '}
                      {v.codePrefix}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() => handleToggleVoucherActive(v)}
                      className={`px-2.5 py-1 rounded border text-[11px] font-semibold ${
                        v.active
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'border-slate-300 bg-slate-100 text-slate-500 dark:bg-slate-800'
                      }`}
                    >
                      {v.active ? 'Đang mở' : 'Đang ẩn'}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === v.id}
                      onClick={() => handleDeleteVoucher(v)}
                      className="p-1.5 rounded border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
              {vouchers.length === 0 && (
                <div className="p-8 text-center text-xs text-slate-400">
                  Chưa có voucher nào. Bấm nút "Khởi tạo 6 Voucher Đối tác VN mẫu" ở góc phải để tạo ngay!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB B: AFFILIATE APPROVALS & COMMISSION CONFIG */}
      {subTab === 'referrals' && (
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-end gap-4 text-xs">
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Tỷ lệ Hoa hồng giới thiệu (%)
              </label>
              <input
                type="number"
                min={0}
                max={50}
                value={commRate}
                onChange={(e) => setCommRate(Number(e.target.value) || 0)}
                className="w-36 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
                Điểm thưởng mỗi lượt duyệt thành công
              </label>
              <input
                type="number"
                min={0}
                max={100000}
                step={50}
                value={ptsPerRef}
                onChange={(e) => setPtsPerRef(Number(e.target.value) || 0)}
                className="w-44 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
              />
            </div>
            <button
              type="button"
              disabled={savingRate}
              onClick={handleSaveAffiliateRates}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingRate ? '...' : 'Lưu chính sách Affiliate'}</span>
            </button>
          </div>

          <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Người giới thiệu</th>
                    <th className="px-4 py-3 font-medium">Khách được mời</th>
                    <th className="px-4 py-3 font-medium">Gói & Thưởng</th>
                    <th className="px-4 py-3 font-medium">Trạng thái</th>
                    <th className="px-4 py-3 font-medium text-right">Duyệt & Cộng ví</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {referrals.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 dark:text-white">{r.referrerEmail}</div>
                        <div className="text-[11px] font-mono text-slate-400">Mã: {r.referralCode}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{r.refereeName}</div>
                        <div className="text-[11px] text-slate-500">{r.refereeEmail}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        <div className="font-sans text-[11px] text-slate-600 dark:text-slate-300">
                          {getPlanDisplayLabel(r.planPurchased, lang)}
                        </div>
                        <div className="font-bold text-emerald-700 dark:text-emerald-400">
                          +{r.commissionVnd.toLocaleString('vi-VN')} ₫ · +{r.pointsAwarded} điểm
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold text-[11px]">
                          {r.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {r.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() => handleReferralAction(r, 'approved', true)}
                                className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                              >
                                Duyệt & Cộng thưởng
                              </button>
                              <button
                                type="button"
                                disabled={busyId === r.id}
                                onClick={() => handleReferralAction(r, 'rejected', false)}
                                className="px-2 py-1 rounded border border-red-200 text-red-600 text-[11px] font-semibold"
                              >
                                Từ chối
                              </button>
                            </>
                          )}
                          {r.status === 'approved' && (
                            <button
                              type="button"
                              disabled={busyId === r.id}
                              onClick={() => handleReferralAction(r, 'paid', false)}
                              className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                            >
                              Đánh dấu đã chi trả
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                  {referrals.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                        Chưa có yêu cầu giới thiệu thành viên nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB C: VOUCHER REDEMPTIONS HISTORY */}
      {subTab === 'redemptions' && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Thành viên</th>
                  <th className="px-4 py-3 font-medium">Voucher Đối tác</th>
                  <th className="px-4 py-3 font-medium">Mã E-Voucher</th>
                  <th className="px-4 py-3 font-medium text-right">Điểm trừ</th>
                  <th className="px-4 py-3 font-medium text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {redemptions.map((rdm) => (
                  <tr key={rdm.id}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{rdm.userName}</div>
                      <div className="text-[11px] text-slate-500">{rdm.userEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{rdm.partnerName}</div>
                      <div className="text-[11px] text-slate-500">{rdm.voucherTitle}</div>
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-slate-900 dark:text-white">{rdm.voucherCode}</td>
                    <td className="px-4 py-3 text-right font-mono text-amber-600 font-bold">-{rdm.pointsCost}</td>
                    <td className="px-4 py-3 text-right">
                      <select
                        disabled={busyId === rdm.id}
                        value={rdm.status}
                        onChange={(e) =>
                          handleRedemptionStatus(rdm, e.target.value as VoucherRedemptionItem['status'])
                        }
                        className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        <option value="issued">Đã phát hành</option>
                        <option value="used">Đã sử dụng</option>
                        <option value="cancelled">Đã hủy</option>
                      </select>
                    </td>
                  </tr>
                ))}
                {redemptions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                      Chưa có lịch sử đổi voucher nào từ thành viên.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================================================
// 3. GRANULAR ADMIN CMS RBAC MANAGER TAB
// ============================================================================

interface AdminRbacManagerTabProps {
  actor: User;
  lang: AppLanguage;
  users: UserAccountProfile[];
  admins: AdminMemberRecord[];
  onAdminsChanged: (next: AdminMemberRecord[]) => void;
  showToast: (msg: string) => void;
}

export const AdminRbacManagerTab: React.FC<AdminRbacManagerTabProps> = ({
  actor,
  lang,
  users,
  admins,
  onAdminsChanged,
  showToast,
}) => {
  const [selectedUid, setSelectedUid] = useState('');
  const [newTier, setNewTier] = useState<AdminTier>('ops_manager');
  const [newPerms, setNewPerms] = useState<AdminPermission[]>(ADMIN_TIER_PRESETS.ops_manager.permissions);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  const nonAdminCandidates = useMemo(() => {
    const adminIds = new Set(admins.map((a) => a.uid));
    return users.filter((u) => !adminIds.has(u.uid) && !isSuperAdminEmail(u.email));
  }, [users, admins]);

  const handleApplyTier = (tier: AdminTier) => {
    setNewTier(tier);
    setNewPerms([...ADMIN_TIER_PRESETS[tier].permissions]);
  };

  const toggleNewPerm = (perm: AdminPermission) => {
    setNewPerms((prev) => (prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]));
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = users.find((u) => u.uid === selectedUid);
    if (!candidate) return;
    setBusyUid(candidate.uid);
    try {
      await adminSaveAdminPermissions(
        actor,
        { uid: candidate.uid, email: candidate.email, displayName: candidate.displayName },
        newTier,
        newPerms
      );
      const nextRec: AdminMemberRecord = {
        uid: candidate.uid,
        email: candidate.email,
        displayName: candidate.displayName,
        grantedBy: actor.email || actor.displayName || 'Super Admin',
        adminTier: newTier,
        permissions: newPerms.length > 0 ? newPerms : ['overview'],
        createdAt: Date.now(),
      };
      onAdminsChanged([nextRec, ...admins.filter((a) => a.uid !== candidate.uid)]);
      setSelectedUid('');
      showToast(`Đã cấp quyền Admin CMS (${ADMIN_TIER_PRESETS[newTier].labelVi}) cho ${candidate.email}!`);
    } catch {
      showToast('Không thể cấp quyền Admin. Kiểm tra quyền RBAC của tài khoản.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleUpdateExistingAdmin = async (
    adm: AdminMemberRecord,
    tier: AdminTier,
    perms: AdminPermission[]
  ) => {
    setBusyUid(adm.uid);
    try {
      await adminSaveAdminPermissions(
        actor,
        { uid: adm.uid, email: adm.email, displayName: adm.displayName },
        tier,
        perms
      );
      onAdminsChanged(
        admins.map((a) => (a.uid === adm.uid ? { ...a, adminTier: tier, permissions: perms } : a))
      );
      showToast(`Đã cập nhật quyền CMS cho ${adm.email}`);
    } catch {
      showToast('Không thể cập nhật quyền Admin.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRevoke = async (adm: AdminMemberRecord) => {
    setBusyUid(adm.uid);
    try {
      await adminRevokeAdminRole(adm.uid, adm.email);
      onAdminsChanged(admins.filter((a) => a.uid !== adm.uid));
      showToast(`Đã thu hồi quyền Admin CMS của ${adm.email}`);
    } catch {
      showToast('Không thể thu hồi quyền Admin.');
    } finally {
      setBusyUid(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Super Admins Fixed Card */}
      <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <Crown className="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            <span className="font-bold">Super Admin Hệ thống (Toàn quyền &amp; Không thể thu hồi): </span>
            <span className="font-mono">{SUPER_ADMIN_EMAILS.join(' · ')}</span>
          </div>
        </div>
        <span className="px-2 py-0.5 rounded bg-amber-200/70 dark:bg-amber-900 text-amber-900 dark:text-amber-200 font-bold text-[11px]">
          Firestore Enforced
        </span>
      </div>

      {/* Add Sub-Admin Form */}
      <form
        onSubmit={handleAddAdmin}
        className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4 text-xs"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-blue-600" />
          <span>{lang === 'vi' ? 'Cấp quyền Quản trị Admin CMS theo vai trò chi tiết' : 'Grant Scoped Admin Access'}</span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
              Chọn thành viên cần cấp quyền Admin
            </label>
            <select
              required
              value={selectedUid}
              onChange={(e) => setSelectedUid(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              <option value="">-- Chọn tài khoản thành viên ({nonAdminCandidates.length}) --</option>
              {nonAdminCandidates.map((u) => (
                <option key={u.uid} value={u.uid}>
                  {u.displayName} ({u.email})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-medium text-slate-600 dark:text-slate-400 mb-1">
              Nhóm vai trò mẫu (Admin Tier)
            </label>
            <select
              value={newTier}
              onChange={(e) => handleApplyTier(e.target.value as AdminTier)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            >
              {(Object.keys(ADMIN_TIER_PRESETS) as AdminTier[]).map((tierKey) => (
                <option key={tierKey} value={tierKey}>
                  {lang === 'vi' ? ADMIN_TIER_PRESETS[tierKey].labelVi : ADMIN_TIER_PRESETS[tierKey].labelEn}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block font-medium text-slate-600 dark:text-slate-400 mb-2">
            Tùy chỉnh quyền truy cập từng phân hệ CMS (được bảo vệ trực tiếp trong Firestore Rules):
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ALL_ADMIN_PERMISSIONS.map((perm) => {
              const checked = newPerms.includes(perm);
              return (
                <label
                  key={perm}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer ${
                    checked
                      ? 'border-blue-300 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200 font-semibold'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleNewPerm(perm)}
                    className="rounded border-slate-300"
                  />
                  <span>{lang === 'vi' ? PERM_LABELS[perm].vi : PERM_LABELS[perm].en}</span>
                </label>
              );
            })}
          </div>
        </div>

        <button
          type="submit"
          disabled={!selectedUid || busyUid !== null}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold disabled:opacity-40"
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>Lưu &amp; Cấp quyền Admin CMS</span>
        </button>
      </form>

      {/* Active Delegated Admins List */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Danh sách Quản trị viên được phân quyền ({admins.length})</span>
          </h3>
        </div>
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {admins.map((adm) => {
            const currentTier = adm.adminTier || 'ops_manager';
            const currentPerms = adm.permissions || ALL_ADMIN_PERMISSIONS;
            const isSuper = isSuperAdminEmail(adm.email);
            return (
              <div key={adm.uid} className="p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <span>{adm.displayName}</span>
                      <span className="font-normal text-slate-500">({adm.email})</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Cấp bởi: {adm.grantedBy || 'Super Admin'} · {new Date(adm.createdAt).toLocaleDateString('vi-VN')}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      disabled={isSuper || busyUid === adm.uid}
                      value={currentTier}
                      onChange={(e) => {
                        const t = e.target.value as AdminTier;
                        void handleUpdateExistingAdmin(adm, t, [...ADMIN_TIER_PRESETS[t].permissions]);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                    >
                      {(Object.keys(ADMIN_TIER_PRESETS) as AdminTier[]).map((tk) => (
                        <option key={tk} value={tk}>
                          {ADMIN_TIER_PRESETS[tk].labelVi}
                        </option>
                      ))}
                    </select>
                    {!isSuper && (
                      <button
                        type="button"
                        disabled={busyUid === adm.uid}
                        onClick={() => handleRevoke(adm)}
                        className="px-2.5 py-1 rounded border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 font-semibold"
                      >
                        Thu hồi
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {ALL_ADMIN_PERMISSIONS.map((perm) => {
                    const active = currentPerms.includes(perm);
                    return (
                      <button
                        key={perm}
                        type="button"
                        disabled={isSuper || busyUid === adm.uid}
                        onClick={() => {
                          const nextPerms = active
                            ? currentPerms.filter((p) => p !== perm)
                            : [...currentPerms, perm];
                          void handleUpdateExistingAdmin(
                            adm,
                            currentTier,
                            nextPerms.length > 0 ? nextPerms : ['overview']
                          );
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300'
                            : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400'
                        }`}
                      >
                        {active && <CheckCircle2 className="w-3 h-3" />}
                        <span>{PERM_LABELS[perm].vi}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
          {admins.length === 0 && (
            <div className="p-8 text-center text-xs text-slate-400">
              Chưa có quản trị viên phụ nào. Chọn thành viên ở biểu mẫu phía trên để phân quyền vận hành CMS.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. ADMIN FEEDBACK TRIAGE & PRODUCT IMPROVEMENT RESPONSE TAB
// ============================================================================

interface AdminFeedbackManagerTabProps {
  actor: User;
  lang: AppLanguage;
  feedbackItems: MemberFeedbackItem[];
  users: UserAccountProfile[];
  onFeedbackChanged: (next: MemberFeedbackItem[]) => void;
  showToast: (msg: string) => void;
}

export const AdminFeedbackManagerTab: React.FC<AdminFeedbackManagerTabProps> = ({
  actor,
  lang,
  feedbackItems,
  users,
  onFeedbackChanged,
  showToast,
}) => {
  const isVi = lang === 'vi';
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | FeedbackCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | FeedbackStatus>('all');
  const [onlySubscribers, setOnlySubscribers] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [errorById, setErrorById] = useState<Record<string, string>>({});

  const userEmailByUid = useMemo(() => {
    const map = new Map<string, string>();
    users.forEach((u) => map.set(u.uid, u.email));
    return map;
  }, [users]);

  const summary = useMemo(() => {
    const total = feedbackItems.length;
    const newCount = feedbackItems.filter((f) => f.status === 'new').length;
    const bugsCount = feedbackItems.filter((f) => f.category === 'bug_report' && f.status !== 'shipped' && f.status !== 'closed').length;
    const shippedCount = feedbackItems.filter((f) => f.status === 'shipped').length;
    const subscribersCount = feedbackItems.filter((f) => f.subscribeUpdates).length;
    return { total, newCount, bugsCount, shippedCount, subscribersCount };
  }, [feedbackItems]);

  const filtered = useMemo(() => {
    return feedbackItems.filter((item) => {
      if (catFilter !== 'all' && item.category !== catFilter) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (onlySubscribers && !item.subscribeUpdates) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const email = (userEmailByUid.get(item.userId) || '').toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.authorName.toLowerCase().includes(q) ||
          email.includes(q)
        );
      }
      return true;
    });
  }, [feedbackItems, catFilter, statusFilter, onlySubscribers, search, userEmailByUid]);

  const handlePatch = async (
    item: MemberFeedbackItem,
    patch: {
      status?: FeedbackStatus;
      priority?: FeedbackPriority;
      isPublic?: boolean;
      adminReply?: string;
    },
    successMsg: string
  ) => {
    setBusyId(item.id);
    setErrorById((prev) => {
      if (!prev[item.id]) return prev;
      const next = { ...prev };
      delete next[item.id];
      return next;
    });
    try {
      await adminUpdateFeedback(actor, item.id, patch);
      const nextReply = patch.adminReply !== undefined ? patch.adminReply.trim() : undefined;
      onFeedbackChanged(
        feedbackItems.map((f) =>
          f.id === item.id
            ? {
                ...f,
                ...(patch.status !== undefined ? { status: patch.status } : {}),
                ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
                ...(patch.isPublic !== undefined ? { isPublic: patch.isPublic } : {}),
                ...(nextReply !== undefined
                  ? {
                      adminReply: nextReply,
                      adminRepliedBy: nextReply
                        ? actor.displayName || actor.email || 'Admin CMS'
                        : '',
                      adminRepliedAt: nextReply ? Date.now() : 0,
                    }
                  : {}),
                updatedAt: Date.now(),
              }
            : f
        )
      );
      if (nextReply !== undefined) {
        setReplyDrafts((prev) => ({ ...prev, [item.id]: nextReply }));
      }
      setSavedId(item.id);
      window.setTimeout(() => {
        setSavedId((curr) => (curr === item.id ? null : curr));
      }, 4000);
      showToast(successMsg);
    } catch (err) {
      const friendly = formatFriendlyCloudError(err, lang);
      const msg = isVi
        ? `Không thể cập nhật góp ý: ${friendly}`
        : `Failed to update feedback: ${friendly}`;
      setErrorById((prev) => ({ ...prev, [item.id]: msg }));
      showToast(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: MemberFeedbackItem) => {
    setBusyId(item.id);
    try {
      await adminDeleteFeedback(item.id);
      onFeedbackChanged(feedbackItems.filter((f) => f.id !== item.id));
      showToast(isVi ? `Đã xóa góp ý "${item.title}"` : `Deleted "${item.title}"`);
    } catch {
      showToast(isVi ? 'Không thể xóa góp ý.' : 'Failed to delete feedback.');
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'Tiêu đề',
      'Loại',
      'Phân hệ',
      'Ưu tiên',
      'Trạng thái',
      'Người gửi',
      'Email thành viên',
      'Nhận tin cải thiện',
      'Công khai Roadmap',
      'Bình chọn (+1)',
      'Nội dung',
      'Phản hồi Admin',
      'Ngày gửi',
    ];
    const rows = filtered.map((f) => [
      f.title,
      FEEDBACK_CATEGORIES.find((c) => c.id === f.category)?.vi || f.category,
      FEEDBACK_MODULES.find((m) => m.id === f.moduleArea)?.vi || f.moduleArea,
      FEEDBACK_PRIORITY_META[f.priority].vi,
      FEEDBACK_STATUS_META[f.status].vi,
      f.authorName,
      userEmailByUid.get(f.userId) || '',
      f.subscribeUpdates ? 'Có' : 'Không',
      f.isPublic ? 'Công khai' : 'Nội bộ',
      String(f.upvotes),
      f.description,
      f.adminReply,
      new Date(f.createdAt).toLocaleString('vi-VN'),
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
    a.download = `VinaOffice_GopY_CaiThien_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(isVi ? `Đã xuất ${filtered.length} góp ý ra file CSV!` : `Exported ${filtered.length} items!`);
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Tổng góp ý</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
            {summary.total}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Mới chưa xử lý</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400 mt-1">
            {summary.newCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Sự cố đang mở</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-red-600 dark:text-red-400 mt-1">
            {summary.bugsCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="text-[11px] text-slate-500">Đã cải thiện</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            {summary.shippedCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 col-span-2 lg:col-span-1">
          <div className="text-[11px] text-slate-500">Đăng ký nhận tin cải thiện</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-indigo-600 dark:text-indigo-400 mt-1">
            {summary.subscribersCount}
          </div>
        </div>
      </div>

      {/* Filters & Export Bar */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <MessageSquareText className="w-4 h-4 text-blue-600" />
                <span>
                  {isVi
                    ? 'Tiếp nhận Góp ý, Sự cố, Nâng cấp & Phản hồi Cải thiện'
                    : 'Member Feedback & Product Triage'}
                </span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isVi
                  ? 'Cập nhật trạng thái lộ trình, bật hiển thị công khai và gửi phản hồi chính thức trực tiếp về mục "Góp ý của tôi" của thành viên.'
                  : 'Update roadmap status, moderate public board items, and reply directly to members.'}
              </p>
            </div>
            <button
              type="button"
              disabled={filtered.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất danh sách (.CSV)' : 'Export CSV'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isVi ? 'Tìm tiêu đề, nội dung, tên hoặc email thành viên...' : 'Search title, content, member...'}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
            </div>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value as 'all' | FeedbackCategory)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">Tất cả loại ({feedbackItems.length})</option>
              {FEEDBACK_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.vi}
                </option>
              ))}
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | FeedbackStatus)}
              className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            >
              <option value="all">Tất cả trạng thái</option>
              {(Object.keys(FEEDBACK_STATUS_META) as FeedbackStatus[]).map((st) => (
                <option key={st} value={st}>
                  {FEEDBACK_STATUS_META[st].vi}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={onlySubscribers}
                onChange={(e) => setOnlySubscribers(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Chỉ người nhận tin cải thiện</span>
            </label>
          </div>
        </div>

        {/* Feedback Items List */}
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {filtered.map((item) => {
            const email = userEmailByUid.get(item.userId) || '';
            const draftReply = replyDrafts[item.id] ?? item.adminReply;
            const catObj = FEEDBACK_CATEGORIES.find((c) => c.id === item.category);
            const modObj = FEEDBACK_MODULES.find((m) => m.id === item.moduleArea);
            const isBusy = busyId === item.id;

            return (
              <div key={item.id} className="p-4 sm:p-5 space-y-3">
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      <span className={`font-semibold ${FEEDBACK_STATUS_META[item.status].textCls}`}>
                        {FEEDBACK_STATUS_META[item.status].vi}
                      </span>
                      <span>·</span>
                      <span className="font-medium text-slate-700 dark:text-slate-300">
                        {catObj?.vi || item.category}
                      </span>
                      <span>·</span>
                      <span>{modObj?.vi || item.moduleArea}</span>
                      <span>·</span>
                      <span className={FEEDBACK_PRIORITY_META[item.priority].textCls}>
                        {FEEDBACK_PRIORITY_META[item.priority].vi}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <ThumbsUp className="w-3 h-3" /> {item.upvotes}
                      </span>
                      {item.subscribeUpdates && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-medium">
                            <Bell className="w-3 h-3" /> Nhận tin cải thiện
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{item.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                      {item.description}
                    </p>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2">
                      <span>
                        Thành viên: <strong className="text-slate-700 dark:text-slate-200">{item.authorName}</strong>
                        {email ? ` (${email})` : ''}
                      </span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </span>
                      {item.envNote && (
                        <>
                          <span>·</span>
                          <span>Ghi chú: {item.envNote}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Quick Triage Controls */}
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <select
                      disabled={isBusy}
                      value={item.status}
                      onChange={(e) =>
                        void handlePatch(
                          item,
                          { status: e.target.value as FeedbackStatus },
                          `Đã chuyển trạng thái "${item.title}"`
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                    >
                      {(Object.keys(FEEDBACK_STATUS_META) as FeedbackStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {FEEDBACK_STATUS_META[st].vi}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() =>
                        void handlePatch(
                          item,
                          { isPublic: !item.isPublic },
                          item.isPublic ? 'Đã chuyển sang chế độ Nội bộ' : 'Đã hiển thị lên Bảng Lộ trình công khai'
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                        item.isPublic
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                      title="Bật/tắt hiển thị trên Bảng Đề xuất Cộng đồng"
                    >
                      {item.isPublic ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{item.isPublic ? 'Công khai' : 'Nội bộ'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDelete(item)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Xóa góp ý"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Saved Admin Reply Preview */}
                {item.adminReply.trim().length > 0 && (
                  <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/70 px-3 py-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 mb-0.5">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {isVi ? 'Phản hồi đã gửi:' : 'Published Reply:'}{' '}
                          {item.adminRepliedBy || 'Admin CMS'}
                        </span>
                      </span>
                      {item.adminRepliedAt > 0 && (
                        <span className="font-mono text-[10px] text-emerald-700/80 dark:text-emerald-400/80">
                          {new Date(item.adminRepliedAt).toLocaleString(isVi ? 'vi-VN' : 'en-US')}
                        </span>
                      )}
                    </div>
                    <p className="text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                      {item.adminReply}
                    </p>
                  </div>
                )}

                {/* Admin Reply Composer */}
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (isBusy) return;
                      void handlePatch(
                        item,
                        { adminReply: draftReply },
                        isVi ? 'Đã cập nhật phản hồi gửi tới thành viên!' : 'Feedback reply saved!'
                      );
                    }}
                    className="flex flex-col sm:flex-row gap-2"
                  >
                    <input
                      value={draftReply}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      maxLength={2000}
                      placeholder="Nhập phản hồi chính thức hoặc thông báo bản cải thiện cho thành viên..."
                      className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={isBusy}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50 whitespace-nowrap"
                    >
                      {isBusy ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isBusy
                          ? isVi
                            ? 'Đang lưu...'
                            : 'Saving...'
                          : item.adminReply
                          ? 'Cập nhật phản hồi'
                          : 'Gửi phản hồi'}
                      </span>
                    </button>
                  </form>

                  {savedId === item.id && (
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>
                        {isVi
                          ? 'Đã lưu phản hồi thành công lên hệ thống!'
                          : 'Reply saved to Firestore!'}
                      </span>
                    </div>
                  )}

                  {errorById[item.id] && (
                    <div className="flex items-start gap-1.5 rounded-lg bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-800 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-300">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>{errorById[item.id]}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="p-10 text-center text-xs text-slate-400">
              {isVi
                ? 'Chưa có góp ý hoặc yêu cầu cải thiện nào khớp bộ lọc.'
                : 'No member feedback matches this filter.'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// TAB 9: VIETQR PAYMENT VERIFICATION & MANUAL APPROVAL (VINADRIVE & RENEWALS)
// ============================================================================
interface AdminPaymentOrdersTabProps {
  actor: User;
  lang: AppLanguage;
  orders: CloudPaymentOrder[];
  onOrdersChanged: (next: CloudPaymentOrder[]) => void;
  onUserUpgraded?: () => void;
  showToast: (msg: string) => void;
}

export const AdminPaymentOrdersTab: React.FC<AdminPaymentOrdersTabProps> = ({
  actor,
  lang,
  orders,
  onOrdersChanged,
  onUserUpgraded,
  showToast,
}) => {
  const isVi = lang === 'vi';
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending');
  const [search, setSearch] = useState('');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<string>('');

  const stats = useMemo(() => {
    const pending = orders.filter((o) => o.status === 'pending').length;
    const approved = orders.filter((o) => o.status === 'approved');
    const rejected = orders.filter((o) => o.status === 'rejected').length;
    const totalApprovedVnd = approved.reduce((sum, o) => sum + (Number(o.amountVnd) || 0), 0);
    return { pending, approvedCount: approved.length, rejected, totalApprovedVnd };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.userName.toLowerCase().includes(q) ||
        o.userEmail.toLowerCase().includes(q) ||
        o.transferCode.toLowerCase().includes(q) ||
        o.bankRef.toLowerCase().includes(q) ||
        o.senderName.toLowerCase().includes(q) ||
        o.targetLabel.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, search]);

  const handleReview = async (order: CloudPaymentOrder, decision: 'approved' | 'rejected') => {
    setBusyId(order.id);
    const adminNote = (noteDrafts[order.id] ?? order.adminNote ?? '').trim();
    try {
      await adminReviewPaymentOrder(actor, order, decision, adminNote);
      onOrdersChanged(
        orders.map((o) =>
          o.id === order.id
            ? {
                ...o,
                status: decision,
                adminNote,
                reviewedBy: actor.displayName || actor.email || 'Admin',
                reviewedAt: Date.now(),
                updatedAt: Date.now(),
              }
            : o
        )
      );
      if (decision === 'approved' && onUserUpgraded) {
        onUserUpgraded();
      }
      showToast(
        decision === 'approved'
          ? isVi
            ? `Đã duyệt đơn ${order.transferCode} & tự động kích hoạt ${order.targetLabel} cho ${order.userName}!`
            : `Approved ${order.transferCode} and activated ${order.targetLabel}!`
          : isVi
          ? `Đã từ chối đơn ${order.transferCode}.`
          : `Rejected order ${order.transferCode}.`
      );
    } catch (err) {
      console.error(err);
      showToast(
        isVi
          ? 'Lỗi khi duyệt đơn thanh toán VietQR. Vui lòng kiểm tra quyền Admin.'
          : 'Failed to review payment order.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
          <div className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            <span>{isVi ? 'Chờ duyệt VietQR' : 'Pending Verification'}</span>
          </div>
          <div className="text-2xl font-extrabold text-amber-900 dark:text-amber-200 mt-1 tabular-nums">
            {stats.pending}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
          <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>{isVi ? 'Đã duyệt & Kích hoạt' : 'Approved Orders'}</span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-900 dark:text-emerald-200 mt-1 tabular-nums">
            {stats.approvedCount}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
          <div className="text-[11px] font-semibold text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
            <XCircle className="w-3.5 h-3.5" />
            <span>{isVi ? 'Từ chối' : 'Rejected'}</span>
          </div>
          <div className="text-2xl font-extrabold text-rose-900 dark:text-rose-200 mt-1 tabular-nums">
            {stats.rejected}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900">
          <div className="text-[11px] font-semibold text-blue-800 dark:text-blue-300 flex items-center gap-1.5">
            <QrCode className="w-3.5 h-3.5" />
            <span>{isVi ? 'Doanh thu QR đã duyệt' : 'Verified QR Revenue'}</span>
          </div>
          <div className="text-xl font-extrabold text-blue-900 dark:text-blue-200 mt-1 tabular-nums">
            {stats.totalApprovedVnd.toLocaleString('vi-VN')} ₫
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'pending', label: `${isVi ? 'Chờ duyệt' : 'Pending'} (${stats.pending})` },
                { id: 'approved', label: `${isVi ? 'Đã duyệt' : 'Approved'} (${stats.approvedCount})` },
                { id: 'rejected', label: `${isVi ? 'Từ chối' : 'Rejected'} (${stats.rejected})` },
                { id: 'all', label: `${isVi ? 'Tất cả' : 'All'} (${orders.length})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                  statusFilter === f.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isVi ? 'Tìm mã CK, email, mã bút toán...' : 'Search code, email, bank ref...'}
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
        </div>

        {/* Orders List */}
        <div className="space-y-3">
          {filtered.map((ord) => {
            const isBusy = busyId === ord.id;
            const draftNote = noteDrafts[ord.id] ?? ord.adminNote ?? '';
            return (
              <div
                key={ord.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60 space-y-3"
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${
                          ord.orderType === 'vinadrive_tier'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300'
                            : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                        }`}
                      >
                        {ord.orderType === 'vinadrive_tier' ? 'VinaDrive Cloud' : 'Gia hạn Gói VinaOffice'}
                      </span>
                      <span className="text-sm font-bold text-slate-900 dark:text-white">
                        {ord.targetLabel}
                      </span>
                      <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {ord.amountVnd.toLocaleString('vi-VN')} ₫
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-[10px] font-semibold text-slate-700 dark:text-slate-300">
                        {ord.billingCycle === 'annual'
                          ? '12 tháng'
                          : ord.billingCycle === '6m'
                          ? '6 tháng'
                          : ord.billingCycle === '3m'
                          ? '3 tháng'
                          : '1 tháng'}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Tài khoản: <strong>{ord.userName}</strong> ({ord.userEmail})
                      </span>
                      <span>
                        Chủ TK chuyển: <strong>{ord.senderName}</strong>
                        {ord.phone ? ` · SĐT: ${ord.phone}` : ''}
                      </span>
                    </div>

                    <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap gap-x-4 gap-y-1">
                      <span>
                        Mã nội dung CK:{' '}
                        <code className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold">
                          {ord.transferCode}
                        </code>
                      </span>
                      {ord.bankRef && (
                        <span>
                          Mã GD Ngân hàng: <strong className="font-mono">{ord.bankRef}</strong>
                        </span>
                      )}
                      <span className="text-slate-400">
                        Gửi lúc: {new Date(ord.createdAt).toLocaleString('vi-VN')}
                      </span>
                    </div>

                    {ord.note && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Ghi chú khách: {ord.note}
                      </div>
                    )}

                    {ord.reviewedBy && (
                      <div className="text-[11px] text-slate-500">
                        Người duyệt: <strong>{ord.reviewedBy}</strong> ·{' '}
                        {ord.reviewedAt ? new Date(ord.reviewedAt).toLocaleString('vi-VN') : ''}
                      </div>
                    )}
                  </div>

                  {/* Receipt Preview + Status Badge */}
                  <div className="flex items-center gap-3 shrink-0">
                    {ord.receiptImageData && (
                      <button
                        type="button"
                        onClick={() => setPreviewReceipt(ord.receiptImageData)}
                        className="group relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700"
                        title="Xem ảnh biên lai chuyển khoản"
                      >
                        <img
                          src={ord.receiptImageData}
                          alt="Biên lai CK"
                          className="w-16 h-16 object-cover group-hover:scale-105 transition-transform"
                        />
                        <span className="absolute bottom-0 inset-x-0 bg-slate-900/75 text-white text-[9px] text-center py-0.5 font-semibold">
                          Xem biên lai
                        </span>
                      </button>
                    )}

                    <span
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold ${
                        ord.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : ord.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {ord.status === 'approved'
                        ? isVi
                          ? 'Đã duyệt'
                          : 'Approved'
                        : ord.status === 'rejected'
                        ? isVi
                          ? 'Đã từ chối'
                          : 'Rejected'
                        : isVi
                        ? 'Chờ duyệt'
                        : 'Pending'}
                    </span>
                  </div>
                </div>

                {/* Admin Decision Controls */}
                <div className="pt-2.5 border-t border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row gap-2">
                  <input
                    value={draftNote}
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                    }
                    placeholder={
                      isVi
                        ? 'Ghi chú đối soát của Admin (VD: Đã nhận tiền MB Bank lúc 14:20)...'
                        : 'Admin reconciliation note...'
                    }
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={isBusy || ord.status === 'approved'}
                      onClick={() => void handleReview(ord, 'approved')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold whitespace-nowrap"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Duyệt & Kích hoạt' : 'Approve & Activate'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy || ord.status === 'rejected'}
                      onClick={() => void handleReview(ord, 'rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 disabled:opacity-40 text-rose-700 dark:text-rose-300 text-xs font-semibold whitespace-nowrap"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Từ chối' : 'Reject'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          {filtered.length === 0 && (
            <div className="p-10 text-center text-xs text-slate-400">
              {isVi
                ? 'Không có đơn thanh toán VietQR nào trong mục này.'
                : 'No VietQR payment orders in this filter.'}
            </div>
          )}
        </div>
      </div>

      {/* Receipt Lightbox Modal */}
      {previewReceipt && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewReceipt('')}
        >
          <div
            className="max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl p-3 shadow-2xl space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Ảnh biên lai chuyển khoản VietQR
              </span>
              <button
                type="button"
                onClick={() => setPreviewReceipt('')}
                className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-semibold"
              >
                Đóng
              </button>
            </div>
            <img
              src={previewReceipt}
              alt="Biên lai chuyển khoản"
              className="max-h-[78vh] rounded-xl object-contain mx-auto"
            />
          </div>
        </div>
      )}
    </div>
  );
};


