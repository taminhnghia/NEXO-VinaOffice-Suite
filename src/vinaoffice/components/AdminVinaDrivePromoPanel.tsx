import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarClock,
  CheckCircle2,
  Gift,
  HardDrive,
  Link2,
  Percent,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Tag,
  ToggleLeft,
  ToggleRight,
  Trash2,
} from 'lucide-react';
import type {
  AppLanguage,
  CloudStorageTierId,
  CmsConfigData,
  PlanDriveQuotaMap,
  PromoCampaignItem,
  PromoCampaignScope,
  VinaDriveTierConfig,
} from '../types';
import {
  DEFAULT_PLAN_DRIVE_MAP,
  DEFAULT_VINADRIVE_TIERS,
  getEffectiveDriveTiers,
  getEffectivePlanDriveMap,
  saveCmsConfig,
} from '../services/officeStore';
import { formatFriendlyCloudError } from '../firebase';

interface AdminVinaDrivePromoPanelProps {
  user: User;
  lang: AppLanguage;
  cmsConfig: CmsConfigData;
  onCmsConfigSaved: (next: CmsConfigData) => void;
  showToast: (msg: string) => void;
}

const PLAN_ROWS: { key: keyof PlanDriveQuotaMap; labelVi: string; labelEn: string }[] = [
  { key: 'student_free', labelVi: 'HS - SV Miễn phí (0đ)', labelEn: 'Student Free' },
  { key: 'basic', labelVi: 'VinaOffice Cơ bản', labelEn: 'VinaOffice Basic' },
  { key: 'pro', labelVi: 'VinaOffice Pro', labelEn: 'VinaOffice Pro' },
  { key: 'enterprise', labelVi: 'VinaOffice Doanh nghiệp', labelEn: 'VinaOffice Enterprise' },
];

function toDateInputVal(ms: number): string {
  if (!ms || ms <= 0) return '';
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function fromDateInputVal(val: string, endOfDay = false): number {
  if (!val) return 0;
  const parsed = new Date(`${val}T${endOfDay ? '23:59:59' : '00:00:00'}`).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}

export const AdminVinaDrivePromoPanel: React.FC<AdminVinaDrivePromoPanelProps> = ({
  user,
  lang,
  cmsConfig,
  onCmsConfigSaved,
  showToast,
}) => {
  const isVi = lang === 'vi';
  const [tiers, setTiers] = useState<VinaDriveTierConfig[]>(() => getEffectiveDriveTiers(cmsConfig));
  const [planMap, setPlanMap] = useState<PlanDriveQuotaMap>(() => getEffectivePlanDriveMap(cmsConfig));
  const [promos, setPromos] = useState<PromoCampaignItem[]>(() =>
    Array.isArray(cmsConfig.promoCampaigns) ? cmsConfig.promoCampaigns : []
  );
  const [saving, setSaving] = useState(false);

  // New / Edit Promo form
  const [editingPromoId, setEditingPromoId] = useState<string | null>(null);
  const [pName, setPName] = useState('');
  const [pCode, setPCode] = useState('');
  const [pScope, setPScope] = useState<PromoCampaignScope>('vinadrive');
  const [pDiscount, setPDiscount] = useState(20);
  const [pBonusGb, setPBonusGb] = useState(20);
  const [pBonusMonths, setPBonusMonths] = useState(1);
  const [pBadge, setPBadge] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pStartDate, setPStartDate] = useState('');
  const [pEndDate, setPEndDate] = useState('');
  const [pActive, setPActive] = useState(true);

  useEffect(() => {
    setTiers(getEffectiveDriveTiers(cmsConfig));
    setPlanMap(getEffectivePlanDriveMap(cmsConfig));
    setPromos(Array.isArray(cmsConfig.promoCampaigns) ? cmsConfig.promoCampaigns : []);
  }, [cmsConfig]);

  const persistAll = async (
    nextTiers: VinaDriveTierConfig[],
    nextPlanMap: PlanDriveQuotaMap,
    nextPromos: PromoCampaignItem[],
    successMsg: string
  ) => {
    setSaving(true);
    try {
      const nextConfig: CmsConfigData = {
        ...cmsConfig,
        driveTiers: nextTiers,
        planDriveQuotaMap: nextPlanMap,
        promoCampaigns: nextPromos,
        updatedBy: user.displayName || user.email || 'Admin',
        updatedAt: Date.now(),
      };
      await saveCmsConfig(user, nextConfig);
      onCmsConfigSaved(nextConfig);
      showToast(successMsg);
    } catch (err) {
      showToast(
        isVi
          ? `Không thể lưu cấu hình VinaDrive: ${formatFriendlyCloudError(err, lang)}`
          : `Failed to save VinaDrive config: ${formatFriendlyCloudError(err, lang)}`
      );
    } finally {
      setSaving(false);
    }
  };

  const updateTier = (id: CloudStorageTierId, patch: Partial<VinaDriveTierConfig>) => {
    setTiers((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  };

  const handleResetTiers = () => {
    setTiers(DEFAULT_VINADRIVE_TIERS.map((t) => ({ ...t })));
    setPlanMap({ ...DEFAULT_PLAN_DRIVE_MAP });
  };

  const resetPromoForm = () => {
    setEditingPromoId(null);
    setPName('');
    setPCode('');
    setPScope('vinadrive');
    setPDiscount(20);
    setPBonusGb(20);
    setPBonusMonths(1);
    setPBadge('');
    setPDesc('');
    setPStartDate('');
    setPEndDate('');
    setPActive(true);
  };

  const applyQuickTemplate = (tpl: 'flash30' | 'annual3m' | 'bonus50gb') => {
    setEditingPromoId(null);
    if (tpl === 'flash30') {
      setPName('Flash Sale VinaDrive -30%');
      setPCode('DRIVE30');
      setPScope('vinadrive');
      setPDiscount(30);
      setPBonusGb(10);
      setPBonusMonths(0);
      setPBadge('Giảm 30% + Tặng 10GB');
      setPDesc('Ưu đãi giảm trực tiếp 30% phí nâng cấp dung lượng VinaDrive + tặng thêm 10GB Cloud.');
      setPActive(true);
    } else if (tpl === 'annual3m') {
      setPName('Mua 1 Năm Tặng +3 Tháng VinaOffice & Drive');
      setPCode('NAMTANG3T');
      setPScope('all');
      setPDiscount(15);
      setPBonusGb(30);
      setPBonusMonths(3);
      setPBadge('Giảm 15% + Tặng 3 Tháng & 30GB');
      setPDesc('Gia hạn gói VinaOffice hoặc VinaDrive theo năm được cộng tự động +3 tháng hạn dùng và +30GB.');
      setPActive(true);
    } else {
      setPName('Tặng +50GB Cloud Tri ân Thành viên');
      setPCode('TANG50GB');
      setPScope('vinadrive');
      setPDiscount(0);
      setPBonusGb(50);
      setPBonusMonths(1);
      setPBadge('Tặng +50GB & +1 Tháng');
      setPDesc('Cộng thêm 50GB dung lượng lưu trữ VinaDrive và +1 tháng sử dụng khi duyệt đơn QR.');
      setPActive(true);
    }
  };

  const handleEditPromo = (p: PromoCampaignItem) => {
    setEditingPromoId(p.id);
    setPName(p.name);
    setPCode(p.code);
    setPScope(p.scope);
    setPDiscount(p.discountPct);
    setPBonusGb(p.bonusGb);
    setPBonusMonths(p.bonusMonths);
    setPBadge(p.badgeText);
    setPDesc(p.description);
    setPStartDate(toDateInputVal(p.startAt));
    setPEndDate(toDateInputVal(p.endAt));
    setPActive(p.active);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = pName.trim();
    const cleanCode = pCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!cleanName || !cleanCode) {
      showToast(isVi ? 'Vui lòng nhập tên chương trình và mã khuyến mãi.' : 'Enter campaign name and code.');
      return;
    }
    const autoBadge =
      pBadge.trim() ||
      [
        pDiscount > 0 ? `Giảm ${pDiscount}%` : '',
        pBonusGb > 0 ? `+${pBonusGb}GB` : '',
        pBonusMonths > 0 ? `+${pBonusMonths} tháng` : '',
      ]
        .filter(Boolean)
        .join(' · ') ||
      'Ưu đãi đặc biệt';

    const item: PromoCampaignItem = {
      id: editingPromoId || `promo_${Date.now()}`,
      name: cleanName.slice(0, 120),
      code: cleanCode.slice(0, 24),
      scope: pScope,
      discountPct: Math.max(0, Math.min(90, Math.round(Number(pDiscount) || 0))),
      bonusGb: Math.max(0, Math.min(10240, Math.round(Number(pBonusGb) || 0))),
      bonusMonths: Math.max(0, Math.min(24, Math.round(Number(pBonusMonths) || 0))),
      badgeText: autoBadge.slice(0, 80),
      description: pDesc.trim().slice(0, 300),
      startAt: fromDateInputVal(pStartDate, false),
      endAt: fromDateInputVal(pEndDate, true),
      active: pActive,
    };

    const nextPromos = editingPromoId
      ? promos.map((x) => (x.id === editingPromoId ? item : x))
      : [item, ...promos].slice(0, 20);

    setPromos(nextPromos);
    resetPromoForm();
    await persistAll(
      tiers,
      planMap,
      nextPromos,
      isVi
        ? `Đã lưu chương trình khuyến mãi "${item.name}" (${item.code})!`
        : `Saved promotion "${item.name}" (${item.code})!`
    );
  };

  const handleTogglePromo = async (id: string) => {
    const nextPromos = promos.map((p) => (p.id === id ? { ...p, active: !p.active } : p));
    setPromos(nextPromos);
    await persistAll(
      tiers,
      planMap,
      nextPromos,
      isVi ? 'Đã cập nhật trạng thái khuyến mãi!' : 'Updated promotion status!'
    );
  };

  const handleDeletePromo = async (id: string) => {
    const nextPromos = promos.filter((p) => p.id !== id);
    setPromos(nextPromos);
    if (editingPromoId === id) resetPromoForm();
    await persistAll(
      tiers,
      planMap,
      nextPromos,
      isVi ? 'Đã xóa chương trình khuyến mãi.' : 'Deleted promotion campaign.'
    );
  };

  return (
    <div className="space-y-6">
      {/* SECTION 1: VINADRIVE STORAGE TIERS CONFIGURATION */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-blue-600" />
              <span>
                {isVi
                  ? '1. Quản lý Bảng giá & Dung lượng Gói VinaDrive Cloud'
                  : '1. VinaDrive Cloud Tier Pricing & Quota Management'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isVi
                ? 'Tùy chỉnh tên gói, hạn mức GB, giá tháng/năm, nhãn ưu đãi và bật/tắt hiển thị trên trang VinaDrive.'
                : 'Customize tier names, GB quotas, monthly/annual prices, promo labels, and visibility.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleResetTiers}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{isVi ? 'Mặc định' : 'Reset'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void persistAll(
                  tiers,
                  planMap,
                  promos,
                  isVi
                    ? 'Đã lưu cấu hình gói VinaDrive & đồng bộ dung lượng!'
                    : 'Saved VinaDrive tiers & plan quota mapping!'
                )
              }
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? '...' : isVi ? 'Lưu cấu hình Drive' : 'Save Drive Tiers'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase tracking-wider text-slate-500">
                <th className="py-2 pr-3">Mã gói</th>
                <th className="py-2 px-2">Tên hiển thị (VN)</th>
                <th className="py-2 px-2">Dung lượng (GB)</th>
                <th className="py-2 px-2">Giá tháng (VNĐ)</th>
                <th className="py-2 px-2">Giá năm / tháng</th>
                <th className="py-2 px-2">Nhãn khuyến mãi</th>
                <th className="py-2 px-2 text-center">Nổi bật</th>
                <th className="py-2 pl-2 text-center">Hiển thị</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {tiers.map((tier) => (
                <tr key={tier.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 pr-3 font-mono font-semibold text-slate-700 dark:text-slate-300">
                    {tier.id}
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      value={tier.nameVi}
                      onChange={(e) => updateTier(tier.id, { nameVi: e.target.value })}
                      className="w-36 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={1}
                      max={102400}
                      value={tier.quotaGb}
                      onChange={(e) => updateTier(tier.id, { quotaGb: Number(e.target.value) || 1 })}
                      className="w-24 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      disabled={tier.id === 'free_5gb'}
                      value={tier.monthlyVnd}
                      onChange={(e) => updateTier(tier.id, { monthlyVnd: Number(e.target.value) || 0 })}
                      className="w-28 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono disabled:opacity-50"
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      type="number"
                      min={0}
                      step={500}
                      disabled={tier.id === 'free_5gb'}
                      value={tier.annualMonthlyVnd}
                      onChange={(e) => updateTier(tier.id, { annualMonthlyVnd: Number(e.target.value) || 0 })}
                      className="w-28 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono disabled:opacity-50"
                    />
                  </td>
                  <td className="py-2.5 px-2">
                    <input
                      value={tier.promoTag || ''}
                      onChange={(e) => updateTier(tier.id, { promoTag: e.target.value })}
                      placeholder="VD: Hot -20%"
                      className="w-36 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                    />
                  </td>
                  <td className="py-2.5 px-2 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(tier.popular)}
                      onChange={(e) => updateTier(tier.id, { popular: e.target.checked })}
                      className="rounded border-slate-300 text-blue-600"
                    />
                  </td>
                  <td className="py-2.5 pl-2 text-center">
                    <button
                      type="button"
                      disabled={tier.id === 'free_5gb'}
                      onClick={() => updateTier(tier.id, { enabled: tier.enabled === false })}
                      className="disabled:opacity-40"
                    >
                      {tier.enabled !== false ? (
                        <ToggleRight className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-5 h-5 text-slate-400" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: SYNC VINADRIVE GB WITH VINAOFFICE PLAN & EXPIRY */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Link2 className="w-4 h-4 text-indigo-600" />
              <span>
                {isVi
                  ? '2. Đồng bộ Dung lượng GB theo Gói VinaOffice & Hạn sử dụng'
                  : '2. Synchronize Storage GB with VinaOffice Plans & Expiry'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isVi
                ? 'Mỗi gói VinaOffice sẽ tự động mở khóa gói VinaDrive tương ứng. Khi tài khoản hết hạn VinaOffice, dung lượng trả phí tự động tạm chuyển về mức Miễn phí 5 GB cho đến khi gia hạn.'
                : 'Each VinaOffice plan automatically unlocks its linked VinaDrive tier. Expired paid subscriptions revert to Free 5 GB until renewed.'}
            </p>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() =>
              void persistAll(
                tiers,
                planMap,
                promos,
                isVi
                  ? 'Đã lưu quy tắc đồng bộ GB với gói VinaOffice!'
                  : 'Saved plan-to-storage synchronization map!'
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold disabled:opacity-50 shrink-0"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isVi ? 'Lưu đồng bộ' : 'Save Sync Map'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {PLAN_ROWS.map((row) => {
            const linkedTier = tiers.find((t) => t.id === planMap[row.key]);
            return (
              <div
                key={row.key}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
              >
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {isVi ? row.labelVi : row.labelEn}
                </div>
                <select
                  value={planMap[row.key]}
                  onChange={(e) =>
                    setPlanMap((prev) => ({
                      ...prev,
                      [row.key]: e.target.value as CloudStorageTierId,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {tiers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.nameVi} ({t.quotaGb >= 1024 ? `${(t.quotaGb / 1024).toFixed(0)} TB` : `${t.quotaGb} GB`})
                    </option>
                  ))}
                </select>
                <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-medium flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isVi ? 'Dung lượng đồng bộ:' : 'Synced quota:'}{' '}
                    <strong>
                      {linkedTier
                        ? linkedTier.quotaGb >= 1024
                          ? `${(linkedTier.quotaGb / 1024).toFixed(0)} TB (${linkedTier.quotaGb} GB)`
                          : `${linkedTier.quotaGb} GB`
                        : '5 GB'}
                    </strong>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 3: PROMOTION CAMPAIGNS MANAGER */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Gift className="w-4 h-4 text-rose-600" />
              <span>
                {isVi
                  ? '3. Chương trình Khuyến mãi VinaDrive & VinaOffice'
                  : '3. VinaDrive & VinaOffice Promotion Campaigns'}
              </span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isVi
                ? 'Khuyến mãi đang bật sẽ tự động hiện banner trên VinaDrive, giảm trực tiếp giá QR chuyển khoản, và tự động cộng thêm +GB / +Tháng khi Admin duyệt đơn.'
                : 'Active promotions display banners on VinaDrive, discount QR checkout amounts, and auto-grant bonus GB & months upon approval.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyQuickTemplate('flash30')}
              className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
            >
              + Mẫu Flash Sale -30%
            </button>
            <button
              type="button"
              onClick={() => applyQuickTemplate('annual3m')}
              className="px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100"
            >
              + Mẫu Tặng 3 Tháng
            </button>
            <button
              type="button"
              onClick={() => applyQuickTemplate('bonus50gb')}
              className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100"
            >
              + Mẫu Tặng +50GB
            </button>
          </div>
        </div>

        {/* Create / Edit Promo Form */}
        <form
          onSubmit={handleSavePromo}
          className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              {editingPromoId
                ? isVi
                  ? 'Chỉnh sửa chương trình khuyến mãi'
                  : 'Edit Promotion Campaign'
                : isVi
                ? 'Tạo chương trình khuyến mãi mới'
                : 'Create New Promotion Campaign'}
            </span>
            {editingPromoId && (
              <button
                type="button"
                onClick={resetPromoForm}
                className="text-[11px] text-slate-500 hover:text-slate-700 underline"
              >
                {isVi ? 'Hủy chỉnh sửa' : 'Cancel edit'}
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tên chương trình *
              </label>
              <input
                required
                maxLength={120}
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="VD: Ưu đãi Mùa Tựu trường - Giảm 25% VinaDrive"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Mã ưu đãi (Code) *
              </label>
              <input
                required
                maxLength={24}
                value={pCode}
                onChange={(e) => setPCode(e.target.value.toUpperCase())}
                placeholder="VINADRIVE25"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono uppercase"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Phạm vi áp dụng
              </label>
              <select
                value={pScope}
                onChange={(e) => setPScope(e.target.value as PromoCampaignScope)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="vinadrive">Chỉ gói VinaDrive Cloud</option>
                <option value="vinaoffice">Chỉ gói VinaOffice</option>
                <option value="all">Tất cả (VinaDrive & VinaOffice)</option>
              </select>
            </div>

            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Giảm giá (%)
              </label>
              <input
                type="number"
                min={0}
                max={90}
                value={pDiscount}
                onChange={(e) => setPDiscount(Number(e.target.value) || 0)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tặng thêm dung lượng (+GB)
              </label>
              <input
                type="number"
                min={0}
                max={10240}
                value={pBonusGb}
                onChange={(e) => setPBonusGb(Number(e.target.value) || 0)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Tặng thêm thời hạn (+Tháng)
              </label>
              <input
                type="number"
                min={0}
                max={24}
                value={pBonusMonths}
                onChange={(e) => setPBonusMonths(Number(e.target.value) || 0)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Nhãn nổi bật (Badge)
              </label>
              <input
                maxLength={80}
                value={pBadge}
                onChange={(e) => setPBadge(e.target.value)}
                placeholder="Giảm 20% + Tặng 20GB"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ngày bắt đầu (để trống = ngay)
              </label>
              <input
                type="date"
                value={pStartDate}
                onChange={(e) => setPStartDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Ngày kết thúc (để trống = không hạn)
              </label>
              <input
                type="date"
                value={pEndDate}
                onChange={(e) => setPEndDate(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">
                Mô tả chi tiết điều kiện
              </label>
              <input
                maxLength={300}
                value={pDesc}
                onChange={(e) => setPDesc(e.target.value)}
                placeholder="Mô tả hiển thị trên banner khuyến mãi VinaDrive..."
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={pActive}
                onChange={(e) => setPActive(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              <span>Kích hoạt áp dụng ngay</span>
            </label>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {editingPromoId
                  ? isVi
                    ? 'Cập nhật khuyến mãi'
                    : 'Update Campaign'
                  : isVi
                  ? 'Thêm & Xuất bản Khuyến mãi'
                  : 'Add & Publish Campaign'}
              </span>
            </button>
          </div>
        </form>

        {/* Active / Saved Promotions List */}
        <div className="space-y-2.5">
          {promos.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-400">
              {isVi
                ? 'Chưa có chương trình khuyến mãi nào. Chọn mẫu nhanh hoặc tạo mới ở trên.'
                : 'No promotion campaigns configured yet.'}
            </div>
          ) : (
            promos.map((p) => {
              const now = Date.now();
              const isExpiredPromo = p.endAt > 0 && now > p.endAt;
              const isScheduled = p.startAt > 0 && now < p.startAt;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    p.active && !isExpiredPromo
                      ? 'border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/40 dark:bg-emerald-950/20'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 opacity-80'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-mono text-[10px] font-bold">
                        <Tag className="w-2.5 h-2.5" />
                        {p.code}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                        {p.scope === 'vinadrive'
                          ? 'VinaDrive'
                          : p.scope === 'vinaoffice'
                          ? 'VinaOffice'
                          : 'Toàn hệ thống'}
                      </span>
                      {isExpiredPromo ? (
                        <span className="text-[10px] font-semibold text-red-600">Đã hết hạn</span>
                      ) : isScheduled ? (
                        <span className="text-[10px] font-semibold text-amber-600">Sắp diễn ra</span>
                      ) : p.active ? (
                        <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Đang chạy
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold text-slate-500">Đang tạm dừng</span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      {p.discountPct > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <Percent className="w-3 h-3" /> Giảm {p.discountPct}%
                        </span>
                      )}
                      {p.bonusGb > 0 && <span>+{p.bonusGb} GB Cloud</span>}
                      {p.bonusMonths > 0 && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="w-3 h-3" /> +{p.bonusMonths} tháng hạn gói
                        </span>
                      )}
                      {(p.startAt > 0 || p.endAt > 0) && (
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          ({p.startAt > 0 ? new Date(p.startAt).toLocaleDateString('vi-VN') : 'Ngay'} →{' '}
                          {p.endAt > 0 ? new Date(p.endAt).toLocaleDateString('vi-VN') : 'Vô hạn'})
                        </span>
                      )}
                    </div>
                    {p.description && (
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{p.description}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleEditPromo(p)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-800"
                    >
                      Sửa
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleTogglePromo(p.id)}
                      className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-white dark:hover:bg-slate-800"
                      title={p.active ? 'Tạm dừng' : 'Kích hoạt'}
                    >
                      {p.active ? (
                        <ToggleRight className="w-4 h-4 text-emerald-600" />
                      ) : (
                        <ToggleLeft className="w-4 h-4 text-slate-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleDeletePromo(p.id)}
                      className="p-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                      title="Xóa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
