import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AdminMemberRecord,
  AdminPermission,
  AdminTier,
  AppLanguage,
  ArchivedSocialPostItem,
  CloudFileCategory,
  CloudFileItem,
  CloudFileShareMode,
  CloudPaymentBillingCycle,
  CloudPaymentOrder,
  CloudPaymentOrderStatus,
  CloudPaymentOrderType,
  CloudStorageTierId,
  CmsConfigData,
  CommunityTemplateCategory,
  CommunityTemplateItem,
  DocumentComment,
  DocumentVersion,
  FeedbackCategory,
  FeedbackModuleArea,
  FeedbackPriority,
  FeedbackStatus,
  FriendRequestItem,
  FriendRequestStatus,
  LocketAudience,
  LocketCaptionTheme,
  LocketMomentItem,
  LocketReactionKey,
  MemberFeedbackItem,
  OfficeDocument,
  PartnerVoucherItem,
  PersonalBackupItem,
  PlanDriveQuotaMap,
  PromoCampaignItem,
  PromoCampaignScope,
  ReferralRecordItem,
  SocialCommentItem,
  SocialPostCategory,
  SocialPostItem,
  SocialPostMediaType,
  SocialReactionItem,
  SocialReactionType,
  StatusLogItem,
  StatusLogTheme,
  SubscriptionPlanId,
  SupportTicketItem,
  TrialLeadItem,
  TrialLeadSource,
  TrialLeadStatus,
  UserAccountProfile,
  UserRole,
  VinaChatMessage,
  VinaDriveTierConfig,
  VoucherRedemptionItem,
} from '../types';

export const SUPER_ADMIN_EMAILS = ['tmn26101980@gmail.com', 'taminhnghia.com@gmail.com'] as const;
export const SUPER_ADMIN_EMAIL = SUPER_ADMIN_EMAILS[0];

export const ALL_ADMIN_PERMISSIONS: AdminPermission[] = [
  'overview',
  'users',
  'features',
  'rewards',
  'leads',
  'tickets',
  'feedback',
  'pricing',
  'rbac',
];

export const ADMIN_TIER_PRESETS: Record<
  AdminTier,
  { labelVi: string; labelEn: string; permissions: AdminPermission[] }
> = {
  super_admin: {
    labelVi: 'Super Admin (Toàn quyền)',
    labelEn: 'Super Admin (Full)',
    permissions: ['overview', 'users', 'features', 'rewards', 'leads', 'tickets', 'feedback', 'pricing', 'rbac'],
  },
  ops_manager: {
    labelVi: 'Quản lý Vận hành & Tính năng',
    labelEn: 'Operations & Features Manager',
    permissions: ['overview', 'users', 'features', 'pricing', 'tickets', 'feedback'],
  },
  finance_admin: {
    labelVi: 'Tài chính, Voucher & Affiliate',
    labelEn: 'Finance, Vouchers & Affiliate',
    permissions: ['overview', 'rewards', 'pricing', 'leads'],
  },
  support_admin: {
    labelVi: 'CSKH, Upsell & Hỗ trợ',
    labelEn: 'Customer Success & Support',
    permissions: ['overview', 'leads', 'tickets', 'feedback'],
  },
};

export function isSuperAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return (SUPER_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}
const MAX_FIRESTORE_PAYLOAD_BYTES = 940_000;

export const DEFAULT_VINADRIVE_TIERS: VinaDriveTierConfig[] = [
  {
    id: 'free_5gb',
    nameVi: 'Miễn phí 5 GB',
    nameEn: 'Free 5 GB',
    quotaGb: 5,
    monthlyVnd: 0,
    annualMonthlyVnd: 0,
    popular: false,
    enabled: true,
    promoTag: '',
  },
  {
    id: 'vn_50gb',
    nameVi: 'VinaDrive 50 GB',
    nameEn: 'VinaDrive 50 GB',
    quotaGb: 50,
    monthlyVnd: 9000,
    annualMonthlyVnd: 7500,
    popular: false,
    enabled: true,
    promoTag: 'Tiết kiệm',
  },
  {
    id: 'vn_200gb',
    nameVi: 'VinaDrive 200 GB',
    nameEn: 'VinaDrive 200 GB',
    quotaGb: 200,
    monthlyVnd: 19000,
    annualMonthlyVnd: 15000,
    popular: true,
    enabled: true,
    promoTag: 'Phổ biến nhất',
  },
  {
    id: 'vn_1tb',
    nameVi: 'VinaDrive 1 TB',
    nameEn: 'VinaDrive 1 TB',
    quotaGb: 1024,
    monthlyVnd: 49000,
    annualMonthlyVnd: 39000,
    popular: false,
    enabled: true,
    promoTag: 'Rẻ hơn 70% Cloud ngoại',
  },
  {
    id: 'vn_5tb',
    nameVi: 'VinaDrive 5 TB',
    nameEn: 'VinaDrive 5 TB',
    quotaGb: 5120,
    monthlyVnd: 149000,
    annualMonthlyVnd: 119000,
    popular: false,
    enabled: true,
    promoTag: 'Doanh nghiệp',
  },
];

export const DEFAULT_PLAN_DRIVE_MAP: PlanDriveQuotaMap = {
  student_free: 'free_5gb',
  basic: 'vn_50gb',
  pro: 'vn_200gb',
  enterprise: 'vn_5tb',
};

export const DEFAULT_PROMO_CAMPAIGNS: PromoCampaignItem[] = [
  {
    id: 'promo_welcome_drive',
    name: 'Ưu đãi Ra mắt VinaDrive Cloud Việt Nam',
    code: 'VINADRIVE20',
    scope: 'vinadrive',
    discountPct: 20,
    bonusGb: 20,
    bonusMonths: 1,
    badgeText: 'Giảm 20% + Tặng 20GB & +1 Tháng',
    description: 'Áp dụng khi nâng cấp gói VinaDrive 50GB – 5TB hoặc gia hạn đồng bộ cùng VinaOffice.',
    startAt: 0,
    endAt: 0,
    active: true,
  },
];

export const DEFAULT_CMS_CONFIG: CmsConfigData = {
  announcementEnabled: false,
  announcementText: '',
  announcementType: 'info',
  studentPriceMonthly: 0,
  basicPriceMonthly: 19000,
  proPriceMonthly: 49000,
  enterprisePriceMonthly: 129000,
  annualDiscountPct: 20,
  supportHotline: '1900 6868 · support@vinaoffice.vn',
  disabledTools: [],
  disabledModules: [],
  commissionRatePct: 15,
  pointsPerReferral: 200,
  driveTiers: DEFAULT_VINADRIVE_TIERS,
  promoCampaigns: DEFAULT_PROMO_CAMPAIGNS,
  planDriveQuotaMap: DEFAULT_PLAN_DRIVE_MAP,
  updatedBy: 'System',
  updatedAt: Date.now(),
};

const VALID_DRIVE_TIER_IDS: CloudStorageTierId[] = ['free_5gb', 'vn_50gb', 'vn_200gb', 'vn_1tb', 'vn_5tb'];

export function getEffectiveDriveTiers(cmsConfig?: CmsConfigData | null): VinaDriveTierConfig[] {
  const customList = Array.isArray(cmsConfig?.driveTiers) ? cmsConfig!.driveTiers! : [];
  return DEFAULT_VINADRIVE_TIERS.map((def) => {
    const override = customList.find((c) => c && c.id === def.id);
    if (!override) return { ...def };
    return {
      id: def.id,
      nameVi: (override.nameVi || def.nameVi).slice(0, 80),
      nameEn: (override.nameEn || def.nameEn).slice(0, 80),
      quotaGb: Math.max(1, Math.min(102400, Number(override.quotaGb) || def.quotaGb)),
      monthlyVnd: Math.max(0, Math.min(50000000, Math.round(Number(override.monthlyVnd ?? def.monthlyVnd)))),
      annualMonthlyVnd: Math.max(
        0,
        Math.min(50000000, Math.round(Number(override.annualMonthlyVnd ?? def.annualMonthlyVnd)))
      ),
      popular: override.popular !== undefined ? Boolean(override.popular) : def.popular,
      enabled: override.enabled !== undefined ? Boolean(override.enabled) : true,
      promoTag: typeof override.promoTag === 'string' ? override.promoTag.slice(0, 60) : def.promoTag || '',
    };
  });
}

export function getEffectivePlanDriveMap(cmsConfig?: CmsConfigData | null): PlanDriveQuotaMap {
  const raw = cmsConfig?.planDriveQuotaMap;
  const pick = (v: unknown, fallback: CloudStorageTierId): CloudStorageTierId =>
    typeof v === 'string' && VALID_DRIVE_TIER_IDS.includes(v as CloudStorageTierId)
      ? (v as CloudStorageTierId)
      : fallback;
  return {
    student_free: pick(raw?.student_free, DEFAULT_PLAN_DRIVE_MAP.student_free),
    basic: pick(raw?.basic, DEFAULT_PLAN_DRIVE_MAP.basic),
    pro: pick(raw?.pro, DEFAULT_PLAN_DRIVE_MAP.pro),
    enterprise: pick(raw?.enterprise, DEFAULT_PLAN_DRIVE_MAP.enterprise),
  };
}

export function getActivePromotions(
  cmsConfig: CmsConfigData | undefined | null,
  scope?: PromoCampaignScope
): PromoCampaignItem[] {
  const now = Date.now();
  const list = Array.isArray(cmsConfig?.promoCampaigns)
    ? cmsConfig!.promoCampaigns!
    : DEFAULT_PROMO_CAMPAIGNS;
  return list.filter((p) => {
    if (!p || !p.active) return false;
    if (p.startAt > 0 && now < p.startAt) return false;
    if (p.endAt > 0 && now > p.endAt) return false;
    if (scope && p.scope !== 'all' && p.scope !== scope) return false;
    return true;
  });
}

export interface EffectiveDriveQuotaInfo {
  effectiveTierId: CloudStorageTierId;
  configuredTierId: CloudStorageTierId;
  tierConfig: VinaDriveTierConfig;
  configuredTierConfig: VinaDriveTierConfig;
  baseQuotaGb: number;
  bonusGb: number;
  totalQuotaGb: number;
  totalQuotaBytes: number;
  isExpired: boolean;
  expiresAt: number;
  daysLeft: number | null;
  syncedFromPlan: boolean;
}

export function resolveEffectiveDriveQuota(
  account: {
    plan?: SubscriptionPlanId;
    driveTier?: CloudStorageTierId;
    driveBonusGb?: number;
    planExpiresAt?: number;
  } | null | undefined,
  cmsConfig?: CmsConfigData | null
): EffectiveDriveQuotaInfo {
  const tiers = getEffectiveDriveTiers(cmsConfig);
  const planMap = getEffectivePlanDriveMap(cmsConfig);
  const normPlan = normalizePlanId(account?.plan);
  const mappedTierId = planMap[normPlan] || 'free_5gb';
  const explicitTierId: CloudStorageTierId =
    account?.driveTier && VALID_DRIVE_TIER_IDS.includes(account.driveTier)
      ? account.driveTier
      : 'free_5gb';

  const mappedTier = tiers.find((t) => t.id === mappedTierId) || tiers[0];
  const explicitTier = tiers.find((t) => t.id === explicitTierId) || tiers[0];
  const freeTier = tiers.find((t) => t.id === 'free_5gb') || tiers[0];

  const syncedFromPlan = mappedTier.quotaGb >= explicitTier.quotaGb && mappedTier.id !== 'free_5gb';
  const configuredTierConfig = mappedTier.quotaGb >= explicitTier.quotaGb ? mappedTier : explicitTier;
  const configuredTierId = configuredTierConfig.id;

  const expiresAt = typeof account?.planExpiresAt === 'number' ? account.planExpiresAt : 0;
  const now = Date.now();
  const isPaidQuota = configuredTierId !== 'free_5gb' || normPlan !== 'student_free';
  const isExpired = isPaidQuota && expiresAt > 0 && expiresAt < now;
  const daysLeft = expiresAt > 0 ? Math.ceil((expiresAt - now) / 86_400_000) : null;

  const bonusGb = isExpired ? 0 : Math.max(0, Math.round(Number(account?.driveBonusGb) || 0));
  const tierConfig = isExpired ? freeTier : configuredTierConfig;
  const baseQuotaGb = tierConfig.quotaGb;
  const totalQuotaGb = baseQuotaGb + bonusGb;
  const totalQuotaBytes = totalQuotaGb * 1024 * 1024 * 1024;

  return {
    effectiveTierId: tierConfig.id,
    configuredTierId,
    tierConfig,
    configuredTierConfig,
    baseQuotaGb,
    bonusGb,
    totalQuotaGb,
    totalQuotaBytes,
    isExpired,
    expiresAt,
    daysLeft,
    syncedFromPlan,
  };
}

export function normalizePlanId(plan?: string): 'student_free' | 'basic' | 'pro' | 'enterprise' {
  if (plan === 'basic') return 'basic';
  if (plan === 'pro' || plan === 'sme') return 'pro';
  if (plan === 'enterprise') return 'enterprise';
  return 'student_free';
}

export function getPlanDisplayLabel(plan: SubscriptionPlanId | undefined, lang: AppLanguage): string {
  const norm = normalizePlanId(plan);
  if (norm === 'basic') return lang === 'vi' ? 'Gói Cơ bản (19k)' : 'Basic Plan';
  if (norm === 'pro') return lang === 'vi' ? 'Gói Pro' : 'Pro Plan';
  if (norm === 'enterprise') return lang === 'vi' ? 'Gói Doanh nghiệp' : 'Enterprise';
  return lang === 'vi' ? 'Miễn phí HS - SV' : 'Pupil & Student Free';
}

function toMillis(ts: unknown): number {
  if (ts instanceof Timestamp) return ts.toMillis();
  if (typeof ts === 'number') return ts;
  return Date.now();
}

function clampString(val: string, max: number, fallback = 'Untitled'): string {
  const s = (val || '').trim();
  if (!s) return fallback.slice(0, max);
  return s.slice(0, max);
}

function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

/**
 * Recursively strips `undefined`, `NaN`, `Infinity`, functions, AND wraps nested arrays
 * (arrays directly inside arrays, such as VinaSlide `tableData: string[][]`) into
 * Firestore-safe `{ __fsNestedArray: true, items: [...] }` maps so `setDoc`/`updateDoc`
 * NEVER throws "Nested arrays are not supported" or "Unsupported field value: undefined".
 */
function sanitizeForFirestore<T>(input: T, insideArray = false): T {
  if (input === null || input === undefined) {
    return null as unknown as T;
  }
  if (typeof input === 'number') {
    return (Number.isFinite(input) ? input : 0) as unknown as T;
  }
  if (typeof input === 'function' || typeof input === 'symbol') {
    return null as unknown as T;
  }
  if (typeof input !== 'object') {
    return input;
  }
  if (input instanceof Timestamp || input instanceof Date) {
    return input;
  }
  if (Array.isArray(input)) {
    const cleanItems = input
      .filter((item) => item !== undefined && typeof item !== 'function')
      .map((item) => sanitizeForFirestore(item, true));
    if (insideArray) {
      return { __fsNestedArray: true, items: cleanItems } as unknown as T;
    }
    return cleanItems as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
    if (v === undefined || typeof v === 'function' || typeof v === 'symbol') continue;
    out[k] = sanitizeForFirestore(v, false);
  }
  return out as T;
}

/**
 * Transparently unwraps `{ __fsNestedArray: true, items: [...] }` maps back into
 * standard JS arrays when reading payloads from Firestore.
 */
function restoreFromFirestore<T>(input: T): T {
  if (input === null || input === undefined || typeof input !== 'object') {
    return input;
  }
  if (input instanceof Timestamp || input instanceof Date) {
    return input;
  }
  if (Array.isArray(input)) {
    return input.map((item) => restoreFromFirestore(item)) as unknown as T;
  }
  const obj = input as Record<string, unknown>;
  if (obj.__fsNestedArray === true && Array.isArray(obj.items)) {
    return obj.items.map((item) => restoreFromFirestore(item)) as unknown as T;
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = restoreFromFirestore(v);
  }
  return out as T;
}

function prepareCleanPayload(payload: OfficeDocument['payload']): Record<string, unknown> {
  const cleaned = sanitizeForFirestore(payload) as unknown as Record<string, unknown>;
  const safeMap = cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned) ? cleaned : {};
  const byteSize = new TextEncoder().encode(JSON.stringify(safeMap)).length;
  if (byteSize > MAX_FIRESTORE_PAYLOAD_BYTES) {
    throw new Error(
      `PAYLOAD_TOO_LARGE: Document payload is ${Math.round(byteSize / 1024)}KB (Firestore limit is 1024KB).`
    );
  }
  return safeMap;
}

function generateReferralCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `VO${(clean + rand).slice(0, 6)}`;
}

function mapUserProfile(id: string, data: Record<string, unknown>): UserAccountProfile {
  const email = String(data.email || '');
  const isSuper = isSuperAdminEmail(email);
  return {
    uid: String(data.uid || id),
    displayName: String(data.displayName || email || 'Thành viên'),
    email,
    photoURL: data.photoURL ? String(data.photoURL) : undefined,
    preferredLang: data.preferredLang === 'en' ? 'en' : 'vi',
    plan: (data.plan as SubscriptionPlanId) || 'student_free',
    driveTier: (['free_5gb', 'vn_50gb', 'vn_200gb', 'vn_1tb', 'vn_5tb'].includes(String(data.driveTier || ''))
      ? (data.driveTier as CloudStorageTierId)
      : 'free_5gb'),
    driveBonusGb: typeof data.driveBonusGb === 'number' && Number.isFinite(data.driveBonusGb) ? Math.max(0, Math.round(data.driveBonusGb)) : 0,
    planExpiresAt: typeof data.planExpiresAt === 'number' ? data.planExpiresAt : 0,
    expiryReminderDays: typeof data.expiryReminderDays === 'number' ? data.expiryReminderDays : 7,
    referralCode: data.referralCode ? String(data.referralCode) : undefined,
    referredByCode: data.referredByCode ? String(data.referredByCode) : undefined,
    referredCount: typeof data.referredCount === 'number' ? data.referredCount : 0,
    commissionBalance: typeof data.commissionBalance === 'number' ? data.commissionBalance : 0,
    commissionTotalEarned: typeof data.commissionTotalEarned === 'number' ? data.commissionTotalEarned : 0,
    loyaltyPoints: typeof data.loyaltyPoints === 'number' ? data.loyaltyPoints : 0,
    role: isSuper ? 'admin' : data.role === 'admin' ? 'admin' : 'member',
    accountStatus: data.accountStatus === 'suspended' ? 'suspended' : 'active',
    orgName: data.orgName ? String(data.orgName) : undefined,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export interface AdminAccessInfo {
  isAdmin: boolean;
  isSuperAdmin: boolean;
  tier: AdminTier;
  permissions: AdminPermission[];
}

export async function getCurrentAdminAccess(user: User): Promise<AdminAccessInfo> {
  if (user.emailVerified && isSuperAdminEmail(user.email)) {
    return {
      isAdmin: true,
      isSuperAdmin: true,
      tier: 'super_admin',
      permissions: [...ALL_ADMIN_PERMISSIONS],
    };
  }
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    if (!snap.exists()) {
      return { isAdmin: false, isSuperAdmin: false, tier: 'support_admin', permissions: [] };
    }
    const data = snap.data() as Record<string, unknown>;
    const tier = (data.adminTier as AdminTier) || 'ops_manager';
    const rawPerms = Array.isArray(data.permissions)
      ? (data.permissions.filter((p) =>
          ALL_ADMIN_PERMISSIONS.includes(p as AdminPermission)
        ) as AdminPermission[])
      : [...ALL_ADMIN_PERMISSIONS];
    return {
      isAdmin: true,
      isSuperAdmin: false,
      tier,
      permissions: rawPerms.length > 0 ? rawPerms : ['overview'],
    };
  } catch {
    return { isAdmin: false, isSuperAdmin: false, tier: 'support_admin', permissions: [] };
  }
}

export async function checkUserIsAdmin(user: User): Promise<boolean> {
  const info = await getCurrentAdminAccess(user);
  return info.isAdmin;
}

export async function ensureUserProfile(
  user: User,
  preferredLang: AppLanguage,
  capturedRefCode?: string
): Promise<UserAccountProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    const nextDisplayName = clampString(user.displayName || user.email || 'Người dùng', 100);
    const nextEmail = clampString(user.email || 'user@vinaoffice.vn', 160);
    const nextPhoto = (user.photoURL || '').slice(0, 500);
    const cleanRefBy = (capturedRefCode || '').trim().toUpperCase().slice(0, 32);

    if (!snap.exists()) {
      const refCode = generateReferralCode(user.uid);
      await setDoc(ref, {
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        photoURL: nextPhoto,
        preferredLang,
        plan: 'student_free',
        planExpiresAt: 0,
        expiryReminderDays: 7,
        referralCode: refCode,
        referredByCode: cleanRefBy,
        referredCount: 0,
        commissionBalance: 0,
        commissionTotalEarned: 0,
        loyaltyPoints: 0,
        role: 'member',
        accountStatus: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return {
        uid: user.uid,
        displayName: nextDisplayName,
        email: nextEmail,
        photoURL: nextPhoto || undefined,
        preferredLang,
        plan: 'student_free',
        planExpiresAt: 0,
        expiryReminderDays: 7,
        referralCode: refCode,
        referredByCode: cleanRefBy || undefined,
        referredCount: 0,
        commissionBalance: 0,
        commissionTotalEarned: 0,
        loyaltyPoints: 0,
        role: isSuperAdminEmail(user.email) ? 'admin' : 'member',
        accountStatus: 'active',
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    } else {
      const existingData = snap.data() as Record<string, unknown>;
      const missingRefCode = !existingData.referralCode;
      const generatedCode = missingRefCode ? generateReferralCode(user.uid) : String(existingData.referralCode);
      const needsSync =
        existingData.displayName !== nextDisplayName ||
        (existingData.photoURL || '') !== nextPhoto ||
        existingData.preferredLang !== preferredLang ||
        missingRefCode ||
        (!existingData.referredByCode && Boolean(cleanRefBy));
      if (needsSync) {
        try {
          const patch: Record<string, unknown> = {
            displayName: nextDisplayName,
            photoURL: nextPhoto,
            preferredLang,
            updatedAt: serverTimestamp(),
          };
          if (missingRefCode) patch.referralCode = generatedCode;
          if (!existingData.referredByCode && cleanRefBy) patch.referredByCode = cleanRefBy;
          await updateDoc(ref, patch);
          existingData.referralCode = generatedCode;
          if (!existingData.referredByCode && cleanRefBy) existingData.referredByCode = cleanRefBy;
        } catch (updateErr) {
          console.warn('Profile metadata refresh skipped:', updateErr);
        }
      }
      return mapUserProfile(snap.id, existingData);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateMemberSelfProfile(
  user: User,
  patch: {
    orgName?: string;
    expiryReminderDays?: number;
    referredByCode?: string;
    referralCode?: string;
  }
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const updatePayload: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (patch.orgName !== undefined) updatePayload.orgName = patch.orgName.trim().slice(0, 120);
    if (patch.expiryReminderDays !== undefined) {
      updatePayload.expiryReminderDays = Math.max(1, Math.min(90, Math.round(patch.expiryReminderDays)));
    }
    if (patch.referredByCode !== undefined) {
      updatePayload.referredByCode = patch.referredByCode.trim().toUpperCase().slice(0, 32);
    }
    if (patch.referralCode !== undefined && patch.referralCode.trim().length >= 3) {
      updatePayload.referralCode = patch.referralCode.trim().toUpperCase().slice(0, 32);
    }
    await updateDoc(doc(db, 'users', user.uid), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadCmsConfig(): Promise<CmsConfigData> {
  try {
    const snap = await getDoc(doc(db, 'cmsConfig', 'global'));
    if (!snap.exists()) return DEFAULT_CMS_CONFIG;
    const d = snap.data() as Record<string, unknown>;
    const rawTiers = Array.isArray(d.driveTiers) ? (d.driveTiers as VinaDriveTierConfig[]) : undefined;
    const rawPromos = Array.isArray(d.promoCampaigns)
      ? (d.promoCampaigns as Record<string, unknown>[]).slice(0, 20).map((p, idx) => ({
          id: String(p.id || `promo_${idx}`),
          name: String(p.name || 'Chương trình khuyến mãi'),
          code: String(p.code || '').toUpperCase(),
          scope: (['all', 'vinadrive', 'vinaoffice'].includes(String(p.scope))
            ? String(p.scope)
            : 'all') as PromoCampaignScope,
          discountPct: Math.max(0, Math.min(90, Math.round(Number(p.discountPct) || 0))),
          bonusGb: Math.max(0, Math.min(10240, Math.round(Number(p.bonusGb) || 0))),
          bonusMonths: Math.max(0, Math.min(24, Math.round(Number(p.bonusMonths) || 0))),
          badgeText: String(p.badgeText || ''),
          description: String(p.description || ''),
          startAt: typeof p.startAt === 'number' ? p.startAt : 0,
          endAt: typeof p.endAt === 'number' ? p.endAt : 0,
          active: Boolean(p.active),
        }))
      : DEFAULT_PROMO_CAMPAIGNS;
    const rawMap =
      d.planDriveQuotaMap && typeof d.planDriveQuotaMap === 'object'
        ? (d.planDriveQuotaMap as PlanDriveQuotaMap)
        : undefined;

    const merged: CmsConfigData = {
      announcementEnabled: Boolean(d.announcementEnabled),
      announcementText: String(d.announcementText || ''),
      announcementType:
        d.announcementType === 'promo' || d.announcementType === 'warning' ? d.announcementType : 'info',
      studentPriceMonthly: typeof d.studentPriceMonthly === 'number' ? d.studentPriceMonthly : 0,
      basicPriceMonthly: typeof d.basicPriceMonthly === 'number' ? d.basicPriceMonthly : 19000,
      proPriceMonthly: typeof d.proPriceMonthly === 'number' ? d.proPriceMonthly : 49000,
      enterprisePriceMonthly: typeof d.enterprisePriceMonthly === 'number' ? d.enterprisePriceMonthly : 129000,
      annualDiscountPct: typeof d.annualDiscountPct === 'number' ? d.annualDiscountPct : 20,
      supportHotline: String(d.supportHotline || DEFAULT_CMS_CONFIG.supportHotline),
      disabledTools: Array.isArray(d.disabledTools) ? (d.disabledTools as string[]).slice(0, 120) : [],
      disabledModules: Array.isArray(d.disabledModules) ? (d.disabledModules as string[]).slice(0, 30) : [],
      commissionRatePct: typeof d.commissionRatePct === 'number' ? d.commissionRatePct : 15,
      pointsPerReferral: typeof d.pointsPerReferral === 'number' ? d.pointsPerReferral : 200,
      driveTiers: getEffectiveDriveTiers({ ...DEFAULT_CMS_CONFIG, driveTiers: rawTiers }),
      promoCampaigns: rawPromos,
      planDriveQuotaMap: getEffectivePlanDriveMap({ ...DEFAULT_CMS_CONFIG, planDriveQuotaMap: rawMap }),
      updatedBy: String(d.updatedBy || 'Admin'),
      updatedAt: toMillis(d.updatedAt),
    };
    return merged;
  } catch {
    return DEFAULT_CMS_CONFIG;
  }
}

export async function saveCmsConfig(user: User, config: CmsConfigData): Promise<void> {
  const path = 'cmsConfig/global';
  try {
    const cleanDisabledTools = Array.from(
      new Set((config.disabledTools || []).map((t) => t.trim().slice(0, 64)).filter(Boolean))
    ).slice(0, 120);
    const cleanDisabledModules = Array.from(
      new Set((config.disabledModules || []).map((m) => m.trim().slice(0, 40)).filter(Boolean))
    ).slice(0, 30);
    const cleanDriveTiers = getEffectiveDriveTiers(config).slice(0, 8).map((t) => ({
      id: t.id,
      nameVi: (t.nameVi || '').trim().slice(0, 80) || t.id,
      nameEn: (t.nameEn || '').trim().slice(0, 80) || t.id,
      quotaGb: Math.max(1, Math.min(102400, Math.round(Number(t.quotaGb) || 5))),
      monthlyVnd: Math.max(0, Math.min(50000000, Math.round(Number(t.monthlyVnd) || 0))),
      annualMonthlyVnd: Math.max(0, Math.min(50000000, Math.round(Number(t.annualMonthlyVnd) || 0))),
      popular: Boolean(t.popular),
      enabled: t.enabled !== false,
      promoTag: (t.promoTag || '').trim().slice(0, 60),
    }));
    const cleanPromos = (Array.isArray(config.promoCampaigns) ? config.promoCampaigns : DEFAULT_PROMO_CAMPAIGNS)
      .slice(0, 20)
      .map((p, idx) => ({
        id: sanitizeId(p.id || `promo_${Date.now()}_${idx}`),
        name: (p.name || 'Khuyến mãi VinaOffice').trim().slice(0, 120),
        code: (p.code || 'VINA20').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24),
        scope: (['all', 'vinadrive', 'vinaoffice'].includes(p.scope) ? p.scope : 'all') as PromoCampaignScope,
        discountPct: Math.max(0, Math.min(90, Math.round(Number(p.discountPct) || 0))),
        bonusGb: Math.max(0, Math.min(10240, Math.round(Number(p.bonusGb) || 0))),
        bonusMonths: Math.max(0, Math.min(24, Math.round(Number(p.bonusMonths) || 0))),
        badgeText: (p.badgeText || '').trim().slice(0, 80),
        description: (p.description || '').trim().slice(0, 300),
        startAt: Math.max(0, Math.round(Number(p.startAt) || 0)),
        endAt: Math.max(0, Math.round(Number(p.endAt) || 0)),
        active: Boolean(p.active),
      }));
    const cleanPlanMap = getEffectivePlanDriveMap(config);

    await setDoc(doc(db, 'cmsConfig', 'global'), {
      announcementEnabled: Boolean(config.announcementEnabled),
      announcementText: (config.announcementText || '').trim().slice(0, 300),
      announcementType: config.announcementType,
      studentPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.studentPriceMonthly) || 0))),
      basicPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.basicPriceMonthly) || 0))),
      proPriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.proPriceMonthly) || 0))),
      enterprisePriceMonthly: Math.max(0, Math.min(10000000, Math.round(Number(config.enterprisePriceMonthly) || 0))),
      annualDiscountPct: Math.max(0, Math.min(60, Math.round(Number(config.annualDiscountPct) || 0))),
      supportHotline: (config.supportHotline || '').trim().slice(0, 120),
      disabledTools: cleanDisabledTools,
      disabledModules: cleanDisabledModules,
      commissionRatePct: Math.max(0, Math.min(50, Math.round(Number(config.commissionRatePct ?? 15)))),
      pointsPerReferral: Math.max(0, Math.min(100000, Math.round(Number(config.pointsPerReferral ?? 200)))),
      driveTiers: cleanDriveTiers,
      promoCampaigns: cleanPromos,
      planDriveQuotaMap: cleanPlanMap,
      updatedBy: clampString(user.displayName || user.email || 'Admin', 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminLoadAllUsers(): Promise<UserAccountProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(100)));
    const list: UserAccountProfile[] = [];
    snap.forEach((d) => list.push(mapUserProfile(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

export async function adminLoadAdminMembers(): Promise<AdminMemberRecord[]> {
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    const list: AdminMemberRecord[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        uid: String(data.uid || d.id),
        email: String(data.email || ''),
        displayName: String(data.displayName || 'Admin'),
        grantedBy: String(data.grantedBy || ''),
        adminTier: (data.adminTier as AdminTier) || 'ops_manager',
        permissions: Array.isArray(data.permissions)
          ? (data.permissions as AdminPermission[])
          : [...ALL_ADMIN_PERMISSIONS],
        createdAt: toMillis(data.createdAt),
      });
    });
    return list;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admins');
  }
}

export async function adminSaveAdminPermissions(
  actor: User,
  target: { uid: string; email: string; displayName: string },
  adminTier: AdminTier,
  permissions: AdminPermission[]
): Promise<void> {
  const safeUid = sanitizeId(target.uid);
  const path = `admins/${safeUid}`;
  const cleanPerms = Array.from(
    new Set(permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p)))
  );
  const finalPerms: AdminPermission[] = cleanPerms.length > 0 ? cleanPerms : ['overview'];
  try {
    const ref = doc(db, 'admins', safeUid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        email: clampString(target.email, 160, 'admin@vinaoffice.vn'),
        displayName: clampString(target.displayName, 100, 'Admin'),
        grantedBy: clampString(actor.email || actor.displayName || 'Super Admin', 160),
        adminTier,
        permissions: finalPerms,
      });
    } else {
      await setDoc(ref, {
        uid: safeUid,
        email: clampString(target.email, 160, 'admin@vinaoffice.vn'),
        displayName: clampString(target.displayName, 100, 'Admin'),
        grantedBy: clampString(actor.email || actor.displayName || 'Super Admin', 160),
        adminTier,
        permissions: finalPerms,
        createdAt: serverTimestamp(),
      });
    }
    // Keep /users/{uid}.role aligned if user doc exists
    await updateDoc(doc(db, 'users', safeUid), {
      role: 'admin',
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminRevokeAdminRole(targetUid: string, targetEmail?: string): Promise<void> {
  if (isSuperAdminEmail(targetEmail)) return;
  const safeUid = sanitizeId(targetUid);
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
    await updateDoc(doc(db, 'users', safeUid), {
      role: 'member',
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adminUpdateUserAccount(
  actor: User,
  targetUser: UserAccountProfile,
  patch: {
    plan?: SubscriptionPlanId;
    driveTier?: CloudStorageTierId;
    driveBonusGb?: number;
    planExpiresAt?: number;
    loyaltyPoints?: number;
    commissionBalance?: number;
    commissionTotalEarned?: number;
    referredCount?: number;
    role?: UserRole;
    accountStatus?: 'active' | 'suspended';
    orgName?: string;
    adminTier?: AdminTier;
    permissions?: AdminPermission[];
  }
): Promise<void> {
  const safeUid = sanitizeId(targetUser.uid);
  const path = `users/${safeUid}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.plan !== undefined) updatePayload.plan = patch.plan;
    if (patch.driveTier !== undefined) updatePayload.driveTier = patch.driveTier;
    if (patch.driveBonusGb !== undefined) {
      updatePayload.driveBonusGb = Math.max(0, Math.min(102400, Math.round(patch.driveBonusGb)));
    }
    if (patch.planExpiresAt !== undefined) {
      updatePayload.planExpiresAt = Math.max(0, Math.round(patch.planExpiresAt));
    }
    if (patch.loyaltyPoints !== undefined) {
      updatePayload.loyaltyPoints = Math.max(0, Math.min(100000000, Math.round(patch.loyaltyPoints)));
    }
    if (patch.commissionBalance !== undefined) {
      updatePayload.commissionBalance = Math.max(0, Math.round(patch.commissionBalance));
    }
    if (patch.commissionTotalEarned !== undefined) {
      updatePayload.commissionTotalEarned = Math.max(0, Math.round(patch.commissionTotalEarned));
    }
    if (patch.referredCount !== undefined) {
      updatePayload.referredCount = Math.max(0, Math.round(patch.referredCount));
    }
    if (patch.role !== undefined) updatePayload.role = patch.role;
    if (patch.accountStatus !== undefined) updatePayload.accountStatus = patch.accountStatus;
    if (patch.orgName !== undefined) updatePayload.orgName = patch.orgName.trim().slice(0, 120);

    await updateDoc(doc(db, 'users', safeUid), updatePayload);

    // Keep /admins/{uid} allowlist synchronized with RBAC role changes
    if (patch.role === 'admin') {
      const tier = patch.adminTier || 'ops_manager';
      const perms = patch.permissions || ADMIN_TIER_PRESETS[tier].permissions;
      await adminSaveAdminPermissions(
        actor,
        { uid: safeUid, email: targetUser.email, displayName: targetUser.displayName },
        tier,
        perms
      );
    } else if (patch.role === 'member' && !isSuperAdminEmail(targetUser.email)) {
      await deleteDoc(doc(db, 'admins', safeUid)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminLoadAllTickets(): Promise<SupportTicketItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'supportTickets'), limit(100)));
    const list: SupportTicketItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        userId: String(data.userId || ''),
        userName: String(data.userName || 'Thành viên'),
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        priority: (data.priority as SupportTicketItem['priority']) || 'normal',
        status: (data.status as SupportTicketItem['status']) || 'open',
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'supportTickets');
  }
}

export async function adminUpdateTicketStatus(
  ticketId: string,
  status: 'open' | 'resolved'
): Promise<void> {
  const safeId = sanitizeId(ticketId);
  const path = `supportTickets/${safeId}`;
  try {
    await updateDoc(doc(db, 'supportTickets', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminCountCloudDocuments(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'documents'), limit(100)));
    return snap.size;
  } catch {
    return 0;
  }
}

export function subscribeUserDocuments(
  user: User,
  onDocs: (docs: OfficeDocument[]) => void,
  onSyncError?: (error: unknown) => void
): () => void {
  const ownedMap = new Map<string, OfficeDocument>();
  const sharedMap = new Map<string, OfficeDocument>();

  const emitMerged = () => {
    const merged = new Map<string, OfficeDocument>();
    for (const [k, v] of sharedMap) merged.set(k, v);
    for (const [k, v] of ownedMap) merged.set(k, v);
    const sorted = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    onDocs(sorted);
  };

  const mapSnap = (id: string, data: Record<string, unknown>): OfficeDocument => ({
    id,
    ownerId: String(data.ownerId || ''),
    ownerName: String(data.ownerName || 'Chủ sở hữu'),
    title: String(data.title || 'Tài liệu'),
    type: (data.type as OfficeDocument['type']) || 'word',
    folder: String(data.folder || 'Chung'),
    starred: Boolean(data.starred),
    confidential: Boolean(data.confidential),
    shareMode: (data.shareMode as OfficeDocument['shareMode']) || 'private',
    collaboratorEmails: Array.isArray(data.collaboratorEmails)
      ? (data.collaboratorEmails as string[]).slice(0, 20)
      : [],
    payload: restoreFromFirestore(data.payload) as OfficeDocument['payload'],
    lastEditedBy: String(data.lastEditedBy || ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    isCloudSynced: true,
  });

  const qOwned = query(
    collection(db, 'documents'),
    where('ownerId', '==', user.uid),
    limit(50)
  );
  const unsubOwned = onSnapshot(
    qOwned,
    (snap) => {
      ownedMap.clear();
      snap.forEach((d) => ownedMap.set(d.id, mapSnap(d.id, d.data() as Record<string, unknown>)));
      emitMerged();
    },
    (error) => {
      console.error('Firestore LIST owned documents failed:', error);
      onSyncError?.(error);
    }
  );

  let unsubShared: (() => void) | null = null;
  if (user.email && user.emailVerified) {
    // Match exact `request.auth.token.email` value so Firestore Query-Based Rules Evaluator passes
    const qShared = query(
      collection(db, 'documents'),
      where('collaboratorEmails', 'array-contains', user.email),
      limit(40)
    );
    unsubShared = onSnapshot(
      qShared,
      (snap) => {
        sharedMap.clear();
        snap.forEach((d) => sharedMap.set(d.id, mapSnap(d.id, d.data() as Record<string, unknown>)));
        emitMerged();
      },
      (error) => {
        // Non-fatal: do not disrupt owned documents if shared query is unavailable
        console.warn('Firestore LIST shared documents skipped:', error);
      }
    );
  }

  return () => {
    unsubOwned();
    unsubShared?.();
  };
}

export async function fetchSharedDocumentById(docId: string): Promise<OfficeDocument | null> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}`;
  try {
    const snap = await getDoc(doc(db, 'documents', safeId));
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      id: snap.id,
      ownerId: String(data.ownerId || ''),
      ownerName: String(data.ownerName || 'Chủ sở hữu'),
      title: String(data.title || 'Tài liệu'),
      type: (data.type as OfficeDocument['type']) || 'word',
      folder: String(data.folder || 'Chung'),
      starred: Boolean(data.starred),
      confidential: Boolean(data.confidential),
      shareMode: (data.shareMode as OfficeDocument['shareMode']) || 'private',
      collaboratorEmails: Array.isArray(data.collaboratorEmails)
        ? (data.collaboratorEmails as string[]).slice(0, 20)
        : [],
      payload: restoreFromFirestore(data.payload) as OfficeDocument['payload'],
      lastEditedBy: String(data.lastEditedBy || ''),
      createdAt: toMillis(data.createdAt),
      updatedAt: toMillis(data.updatedAt),
      isCloudSynced: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createCloudDocument(docItem: OfficeDocument, user: User): Promise<void> {
  const safeId = sanitizeId(docItem.id);
  const path = `documents/${safeId}`;
  try {
    const cleanPayload = prepareCleanPayload(docItem.payload);
    await setDoc(doc(db, 'documents', safeId), {
      ownerId: user.uid,
      ownerName: clampString(user.displayName || user.email || 'Người dùng', 100),
      title: clampString(docItem.title, 200, 'Tài liệu mới'),
      type: docItem.type,
      folder: clampString(docItem.folder || 'Chung', 60, 'Chung'),
      starred: Boolean(docItem.starred),
      confidential: Boolean(docItem.confidential),
      shareMode: docItem.shareMode || 'private',
      collaboratorEmails: (docItem.collaboratorEmails || [])
        .map((e) => e.trim().toLowerCase().slice(0, 160))
        .filter((e) => e.length >= 3)
        .slice(0, 20),
      payload: cleanPayload,
      lastEditedBy: clampString(user.displayName || user.email || 'Người dùng', 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudDocument(
  docItem: OfficeDocument,
  user: User,
  isOwner: boolean
): Promise<void> {
  const safeId = sanitizeId(docItem.id);
  const path = `documents/${safeId}`;
  try {
    const cleanPayload = prepareCleanPayload(docItem.payload);
    const ref = doc(db, 'documents', safeId);
    if (isOwner) {
      try {
        await updateDoc(ref, {
          title: clampString(docItem.title, 200, 'Tài liệu'),
          folder: clampString(docItem.folder || 'Chung', 60, 'Chung'),
          starred: Boolean(docItem.starred),
          confidential: Boolean(docItem.confidential),
          shareMode: docItem.shareMode || 'private',
          collaboratorEmails: (docItem.collaboratorEmails || [])
            .map((e) => e.trim().toLowerCase().slice(0, 160))
            .filter((e) => e.length >= 3)
            .slice(0, 20),
          payload: cleanPayload,
          lastEditedBy: clampString(user.displayName || user.email || 'Người dùng', 100),
          updatedAt: serverTimestamp(),
        });
      } catch (innerErr) {
        const msg = innerErr instanceof Error ? innerErr.message.toLowerCase() : '';
        if (msg.includes('no document to update') || msg.includes('not-found')) {
          await createCloudDocument({ ...docItem, id: safeId }, user);
          return;
        }
        throw innerErr;
      }
    } else {
      // Tier 2 Collaborator content-only update matching Firestore Security Rules
      await updateDoc(ref, {
        title: clampString(docItem.title, 200, 'Tài liệu'),
        payload: cleanPayload,
        lastEditedBy: clampString(user.displayName || user.email || 'Cộng tác viên', 100),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudDocument(docId: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}`;
  try {
    await deleteDoc(doc(db, 'documents', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeDocComments(
  docId: string,
  onComments: (comments: DocumentComment[]) => void
): () => void {
  const safeId = sanitizeId(docId);
  const q = query(collection(db, 'documents', safeId, 'comments'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: DocumentComment[] = [];
      snap.forEach((d) => {
        const data = d.data() as Record<string, unknown>;
        list.push({
          id: d.id,
          docId: safeId,
          authorId: String(data.authorId || ''),
          authorName: String(data.authorName || ''),
          text: String(data.text || ''),
          resolved: Boolean(data.resolved),
          createdAt: toMillis(data.createdAt),
        });
      });
      list.sort((a, b) => b.createdAt - a.createdAt);
      onComments(list);
    },
    (error) => {
      console.warn('Comments subscription error:', error);
    }
  );
}

export async function addCloudComment(docId: string, user: User, text: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const cid = `cmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const path = `documents/${safeId}/comments/${cid}`;
  try {
    await setDoc(doc(db, 'documents', safeId, 'comments', cid), {
      docId: safeId,
      authorId: user.uid,
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      text: clampString(text, 2000),
      resolved: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCloudComment(docId: string, commentId: string, resolved: boolean): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'documents', safeId, 'comments', commentId), { resolved });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudComment(docId: string, commentId: string): Promise<void> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'documents', safeId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function loadCloudVersions(docId: string): Promise<DocumentVersion[]> {
  const safeId = sanitizeId(docId);
  const path = `documents/${safeId}/versions`;
  try {
    const snap = await getDocs(query(collection(db, 'documents', safeId, 'versions'), limit(30)));
    const list: DocumentVersion[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        docId: safeId,
        authorId: String(data.authorId || ''),
        authorName: String(data.authorName || ''),
        label: String(data.label || ''),
        payload: restoreFromFirestore(data.payload) as DocumentVersion['payload'],
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCloudVersion(
  docId: string,
  user: User,
  label: string,
  payload: OfficeDocument['payload']
): Promise<void> {
  const safeId = sanitizeId(docId);
  const vid = `ver_${Date.now()}`;
  const path = `documents/${safeId}/versions/${vid}`;
  try {
    const cleanPayload = prepareCleanPayload(payload);
    await setDoc(doc(db, 'documents', safeId, 'versions', vid), {
      docId: safeId,
      authorId: user.uid,
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      label: clampString(label, 120, 'Snapshot'),
      payload: cleanPayload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createCloudSupportTicket(
  user: User,
  subject: string,
  message: string,
  priority: 'normal' | 'high' | 'urgent'
): Promise<SupportTicketItem> {
  const tid = `tkt_${Date.now()}`;
  const path = `supportTickets/${tid}`;
  try {
    await setDoc(doc(db, 'supportTickets', tid), {
      userId: user.uid,
      userName: clampString(user.displayName || user.email || 'Khách hàng', 100),
      subject: clampString(subject, 200),
      message: clampString(message, 4000),
      priority,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      id: tid,
      subject,
      message,
      priority,
      status: 'open',
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudSupportTickets(user: User): Promise<SupportTicketItem[]> {
  const path = 'supportTickets';
  try {
    const snap = await getDocs(
      query(collection(db, 'supportTickets'), where('userId', '==', user.uid), limit(20))
    );
    const list: SupportTicketItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        subject: String(data.subject || ''),
        message: String(data.message || ''),
        priority: (data.priority as SupportTicketItem['priority']) || 'normal',
        status: (data.status as SupportTicketItem['status']) || 'open',
        createdAt: toMillis(data.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ============================================================================
// Trial Leads & Upsell CRM (/trialLeads/{leadId})
// ============================================================================

const EMAIL_LEAD_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function recordTrialLead(input: {
  email: string;
  source?: TrialLeadSource;
  templateId?: string;
  lang?: AppLanguage;
}): Promise<boolean> {
  const email = (input.email || '').trim().toLowerCase().slice(0, 160);
  if (email.length < 5 || !EMAIL_LEAD_REGEX.test(email)) return false;

  const source: TrialLeadSource = input.source || 'landing_hero';
  const templateId = (input.templateId || 'hub').trim().slice(0, 80);
  const lang: AppLanguage = input.lang === 'en' ? 'en' : 'vi';
  let utmSource = 'direct';
  try {
    const params = new URLSearchParams(window.location.search);
    const utm = params.get('utm_source') || params.get('ref') || document.referrer || '';
    if (utm.trim()) {
      utmSource = utm.trim().slice(0, 120);
    }
  } catch {
    utmSource = 'direct';
  }

  const leadId = sanitizeId(`lead_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const path = `trialLeads/${leadId}`;
  try {
    await setDoc(doc(db, 'trialLeads', leadId), {
      email,
      source,
      templateId,
      lang,
      status: 'new',
      note: '',
      utmSource,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    console.warn(`recordTrialLead(${path}) skipped:`, error);
    return false;
  }
}

export async function adminLoadAllTrialLeads(): Promise<TrialLeadItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'trialLeads'), limit(200)));
    const list: TrialLeadItem[] = [];
    snap.forEach((d) => {
      const data = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        email: String(data.email || ''),
        source: (data.source as TrialLeadSource) || 'landing_hero',
        templateId: String(data.templateId || 'hub'),
        lang: data.lang === 'en' ? 'en' : 'vi',
        status: (data.status as TrialLeadStatus) || 'new',
        note: String(data.note || ''),
        utmSource: String(data.utmSource || 'direct'),
        createdAt: toMillis(data.createdAt),
        updatedAt: toMillis(data.updatedAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'trialLeads');
  }
}

export async function adminUpdateTrialLead(
  leadId: string,
  patch: { status?: TrialLeadStatus; note?: string }
): Promise<void> {
  const safeId = sanitizeId(leadId);
  const path = `trialLeads/${safeId}`;
  try {
    const updatePayload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (patch.status !== undefined) updatePayload.status = patch.status;
    if (patch.note !== undefined) updatePayload.note = patch.note.trim().slice(0, 500);
    await updateDoc(doc(db, 'trialLeads', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteTrialLead(leadId: string): Promise<void> {
  const safeId = sanitizeId(leadId);
  const path = `trialLeads/${safeId}`;
  try {
    await deleteDoc(doc(db, 'trialLeads', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Partner Vouchers, Loyalty Points Redemptions & Affiliate Referrals
// ============================================================================

function mapPartnerVoucher(id: string, data: Record<string, unknown>): PartnerVoucherItem {
  const cat = String(data.category || 'shopping');
  const validCat = (['coffee_food', 'shopping', 'travel', 'tech_office', 'education'].includes(cat)
    ? cat
    : 'shopping') as PartnerVoucherItem['category'];
  return {
    id,
    partnerName: String(data.partnerName || 'Đối tác'),
    title: String(data.title || 'Ưu đãi thành viên'),
    description: String(data.description || ''),
    category: validCat,
    pointsCost: typeof data.pointsCost === 'number' ? data.pointsCost : 100,
    faceValueVnd: typeof data.faceValueVnd === 'number' ? data.faceValueVnd : 50000,
    codePrefix: String(data.codePrefix || 'VINA'),
    stock: typeof data.stock === 'number' ? data.stock : 0,
    active: Boolean(data.active),
    expiresAt: typeof data.expiresAt === 'number' ? data.expiresAt : Date.now() + 90 * 86400_000,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function loadActivePartnerVouchers(): Promise<PartnerVoucherItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'partnerVouchers'), limit(60)));
    const list: PartnerVoucherItem[] = [];
    snap.forEach((d) => {
      const item = mapPartnerVoucher(d.id, d.data() as Record<string, unknown>);
      if (item.active) list.push(item);
    });
    return list.sort((a, b) => a.pointsCost - b.pointsCost);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'partnerVouchers');
  }
}

export async function adminLoadAllPartnerVouchers(): Promise<PartnerVoucherItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'partnerVouchers'), limit(80)));
    const list: PartnerVoucherItem[] = [];
    snap.forEach((d) => list.push(mapPartnerVoucher(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.updatedAt - a.updatedAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'partnerVouchers');
  }
}

export async function adminSavePartnerVoucher(
  input: Omit<PartnerVoucherItem, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PartnerVoucherItem> {
  const isNew = !input.id;
  const safeId = input.id
    ? sanitizeId(input.id)
    : sanitizeId(`vch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `partnerVouchers/${safeId}`;
  const cleanData = {
    partnerName: clampString(input.partnerName, 80, 'Đối tác'),
    title: clampString(input.title, 140, 'Ưu đãi đối tác'),
    description: (input.description || '').trim().slice(0, 400),
    category: input.category,
    pointsCost: Math.max(1, Math.min(1000000, Math.round(Number(input.pointsCost) || 100))),
    faceValueVnd: Math.max(0, Math.min(50000000, Math.round(Number(input.faceValueVnd) || 0))),
    codePrefix: clampString(input.codePrefix.toUpperCase().replace(/[^A-Z0-9]/g, ''), 16, 'VINA'),
    stock: Math.max(0, Math.min(100000, Math.round(Number(input.stock) || 0))),
    active: Boolean(input.active),
    expiresAt: Math.max(0, Math.round(Number(input.expiresAt) || Date.now() + 180 * 86400_000)),
  };
  try {
    const ref = doc(db, 'partnerVouchers', safeId);
    if (isNew) {
      await setDoc(ref, {
        ...cleanData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...cleanData,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      id: safeId,
      ...cleanData,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function adminDeletePartnerVoucher(voucherId: string): Promise<void> {
  const safeId = sanitizeId(voucherId);
  try {
    await deleteDoc(doc(db, 'partnerVouchers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `partnerVouchers/${safeId}`);
  }
}

export async function adminSeedDefaultPartnerVouchers(): Promise<PartnerVoucherItem[]> {
  const expiry = Date.now() + 180 * 86400_000;
  const presets: Array<Omit<PartnerVoucherItem, 'id' | 'createdAt' | 'updatedAt'>> = [
    {
      partnerName: 'Highlands Coffee',
      title: 'E-Voucher Highlands Coffee 50.000đ',
      description: 'Áp dụng cho toàn bộ đồ uống và bánh tại hệ thống Highlands Coffee toàn quốc.',
      category: 'coffee_food',
      pointsCost: 250,
      faceValueVnd: 50000,
      codePrefix: 'HL50K',
      stock: 100,
      active: true,
      expiresAt: expiry,
    },
    {
      partnerName: 'Grab Việt Nam',
      title: 'Mã ưu đãi GrabCar / GrabFood 50.000đ',
      description: 'Giảm trực tiếp 50.000đ cho chuyến xe đi làm hoặc đơn đặt cơm trưa văn phòng.',
      category: 'travel',
      pointsCost: 250,
      faceValueVnd: 50000,
      codePrefix: 'GRAB50',
      stock: 100,
      active: true,
      expiresAt: expiry,
    },
    {
      partnerName: 'Shopee',
      title: 'Voucher mua sắm Shopee 100.000đ',
      description: 'Áp dụng đơn hàng từ 200.000đ cho ngành hàng Thiết bị văn phòng & Công nghệ.',
      category: 'shopping',
      pointsCost: 480,
      faceValueVnd: 100000,
      codePrefix: 'SHP100',
      stock: 80,
      active: true,
      expiresAt: expiry,
    },
    {
      partnerName: 'Fahasa',
      title: 'Phiếu mua sách & văn phòng phẩm Fahasa 100.000đ',
      description: 'Đổi sách kỹ năng, sổ tay và dụng cụ văn phòng tại Fahasa.com hoặc nhà sách.',
      category: 'education',
      pointsCost: 450,
      faceValueVnd: 100000,
      codePrefix: 'FHS100',
      stock: 80,
      active: true,
      expiresAt: expiry,
    },
    {
      partnerName: 'Xanh SM',
      title: 'Thẻ đi taxi điện Xanh SM 50.000đ',
      description: 'Di chuyển xanh, êm ái đi họp gặp đối tác không phụ thu giờ cao điểm.',
      category: 'travel',
      pointsCost: 240,
      faceValueVnd: 50000,
      codePrefix: 'XSM50',
      stock: 100,
      active: true,
      expiresAt: expiry,
    },
    {
      partnerName: 'VinaOffice Cloud',
      title: 'Gia hạn +1 Tháng Gói Pro miễn phí',
      description: 'Đổi điểm thưởng trực tiếp thành 30 ngày sử dụng Gói Pro không giới hạn AI.',
      category: 'tech_office',
      pointsCost: 300,
      faceValueVnd: 49000,
      codePrefix: 'VOPRO',
      stock: 500,
      active: true,
      expiresAt: expiry,
    },
  ];

  const created: PartnerVoucherItem[] = [];
  for (const preset of presets) {
    const saved = await adminSavePartnerVoucher(preset);
    created.push(saved);
  }
  return created;
}

export async function redeemPartnerVoucher(
  user: User,
  profile: UserAccountProfile,
  voucher: PartnerVoucherItem
): Promise<{ redemption: VoucherRedemptionItem; nextPoints: number }> {
  const currentPts = Math.max(0, Math.round(profile.loyaltyPoints || 0));
  if (currentPts < voucher.pointsCost) {
    throw new Error('INSUFFICIENT_POINTS');
  }
  const nextPoints = currentPts - voucher.pointsCost;
  const rid = sanitizeId(`rdm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const randomSuffix = Math.random().toString(36).slice(2, 8).toUpperCase();
  const voucherCode = `${voucher.codePrefix.toUpperCase()}-${randomSuffix}`.slice(0, 48);

  const redemptionData = {
    userId: user.uid,
    userEmail: clampString(user.email || profile.email, 160, 'member@vinaoffice.vn'),
    userName: clampString(profile.displayName || user.displayName || 'Thành viên', 100),
    voucherId: sanitizeId(voucher.id),
    partnerName: clampString(voucher.partnerName, 80, 'Đối tác'),
    voucherTitle: clampString(voucher.title, 140, 'Voucher'),
    pointsCost: voucher.pointsCost,
    voucherCode,
    status: 'issued' as const,
    createdAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'voucherRedemptions', rid), redemptionData);
    batch.update(doc(db, 'users', user.uid), {
      loyaltyPoints: nextPoints,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return {
      redemption: {
        id: rid,
        userId: user.uid,
        userEmail: redemptionData.userEmail,
        userName: redemptionData.userName,
        voucherId: redemptionData.voucherId,
        partnerName: redemptionData.partnerName,
        voucherTitle: redemptionData.voucherTitle,
        pointsCost: redemptionData.pointsCost,
        voucherCode,
        status: 'issued',
        createdAt: Date.now(),
      },
      nextPoints,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `voucherRedemptions/${rid}`);
  }
}

function mapRedemption(id: string, data: Record<string, unknown>): VoucherRedemptionItem {
  return {
    id,
    userId: String(data.userId || ''),
    userEmail: String(data.userEmail || ''),
    userName: String(data.userName || 'Thành viên'),
    voucherId: String(data.voucherId || ''),
    partnerName: String(data.partnerName || ''),
    voucherTitle: String(data.voucherTitle || ''),
    pointsCost: typeof data.pointsCost === 'number' ? data.pointsCost : 0,
    voucherCode: String(data.voucherCode || ''),
    status: (data.status === 'used' || data.status === 'cancelled'
      ? data.status
      : 'issued') as VoucherRedemptionItem['status'],
    createdAt: toMillis(data.createdAt),
  };
}

export async function loadUserVoucherRedemptions(user: User): Promise<VoucherRedemptionItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'voucherRedemptions'), where('userId', '==', user.uid), limit(50))
    );
    const list: VoucherRedemptionItem[] = [];
    snap.forEach((d) => list.push(mapRedemption(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'voucherRedemptions');
  }
}

export async function adminLoadAllVoucherRedemptions(): Promise<VoucherRedemptionItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'voucherRedemptions'), limit(120)));
    const list: VoucherRedemptionItem[] = [];
    snap.forEach((d) => list.push(mapRedemption(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'voucherRedemptions');
  }
}

export async function adminUpdateRedemptionStatus(
  redemptionId: string,
  status: VoucherRedemptionItem['status']
): Promise<void> {
  const safeId = sanitizeId(redemptionId);
  try {
    await updateDoc(doc(db, 'voucherRedemptions', safeId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `voucherRedemptions/${safeId}`);
  }
}

function mapReferral(id: string, data: Record<string, unknown>): ReferralRecordItem {
  return {
    id,
    referrerUid: String(data.referrerUid || ''),
    referrerEmail: String(data.referrerEmail || ''),
    referralCode: String(data.referralCode || ''),
    refereeEmail: String(data.refereeEmail || ''),
    refereeName: String(data.refereeName || ''),
    planPurchased: (data.planPurchased as SubscriptionPlanId) || 'basic',
    commissionVnd: typeof data.commissionVnd === 'number' ? data.commissionVnd : 0,
    pointsAwarded: typeof data.pointsAwarded === 'number' ? data.pointsAwarded : 0,
    status: (['pending', 'approved', 'paid', 'rejected'].includes(String(data.status))
      ? data.status
      : 'pending') as ReferralRecordItem['status'],
    note: String(data.note || ''),
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function submitReferralRecord(
  user: User,
  profile: UserAccountProfile,
  cmsConfig: CmsConfigData,
  input: {
    refereeName: string;
    refereeEmail: string;
    planPurchased: SubscriptionPlanId;
    note?: string;
  }
): Promise<ReferralRecordItem> {
  const eid = sanitizeId(`ref_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const normPlan = normalizePlanId(input.planPurchased);
  const monthlyPrice =
    normPlan === 'enterprise'
      ? cmsConfig.enterprisePriceMonthly
      : normPlan === 'pro'
      ? cmsConfig.proPriceMonthly
      : normPlan === 'basic'
      ? cmsConfig.basicPriceMonthly
      : 0;
  const rate = Math.max(0, Math.min(50, cmsConfig.commissionRatePct ?? 15));
  const estCommission = Math.round((monthlyPrice * 12 * rate) / 100);
  const estPoints = Math.max(0, Math.round(cmsConfig.pointsPerReferral ?? 200));
  const refCode = profile.referralCode || generateReferralCode(user.uid);

  const payload = {
    referrerUid: user.uid,
    referrerEmail: clampString(user.email || profile.email, 160, 'member@vinaoffice.vn'),
    referralCode: clampString(refCode, 32, 'VINA'),
    refereeEmail: clampString(input.refereeEmail.trim().toLowerCase(), 160, 'friend@company.vn'),
    refereeName: clampString(input.refereeName, 100, 'Khách giới thiệu'),
    planPurchased: normPlan,
    commissionVnd: estCommission,
    pointsAwarded: estPoints,
    status: 'pending' as const,
    note: (input.note || '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'referralEvents', eid), payload);
    return {
      id: eid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `referralEvents/${eid}`);
  }
}

export async function loadUserReferrals(user: User): Promise<ReferralRecordItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'referralEvents'), where('referrerUid', '==', user.uid), limit(50))
    );
    const list: ReferralRecordItem[] = [];
    snap.forEach((d) => list.push(mapReferral(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referralEvents');
  }
}

export async function adminLoadAllReferrals(): Promise<ReferralRecordItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'referralEvents'), limit(120)));
    const list: ReferralRecordItem[] = [];
    snap.forEach((d) => list.push(mapReferral(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'referralEvents');
  }
}

export async function adminUpdateReferralRecord(
  record: ReferralRecordItem,
  patch: {
    status?: ReferralRecordItem['status'];
    commissionVnd?: number;
    pointsAwarded?: number;
    note?: string;
  },
  creditReferrerNow = false
): Promise<void> {
  const safeId = sanitizeId(record.id);
  const nextCommission =
    patch.commissionVnd !== undefined ? Math.max(0, Math.round(patch.commissionVnd)) : record.commissionVnd;
  const nextPoints =
    patch.pointsAwarded !== undefined ? Math.max(0, Math.round(patch.pointsAwarded)) : record.pointsAwarded;
  const nextStatus = patch.status ?? record.status;

  try {
    await updateDoc(doc(db, 'referralEvents', safeId), {
      status: nextStatus,
      commissionVnd: nextCommission,
      pointsAwarded: nextPoints,
      note: (patch.note ?? record.note).trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });

    if (creditReferrerNow && record.referrerUid) {
      const userRef = doc(db, 'users', sanitizeId(record.referrerUid));
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        const uData = userSnap.data() as Record<string, unknown>;
        const curBal = typeof uData.commissionBalance === 'number' ? uData.commissionBalance : 0;
        const curTotal = typeof uData.commissionTotalEarned === 'number' ? uData.commissionTotalEarned : 0;
        const curPts = typeof uData.loyaltyPoints === 'number' ? uData.loyaltyPoints : 0;
        const curRefs = typeof uData.referredCount === 'number' ? uData.referredCount : 0;
        await updateDoc(userRef, {
          commissionBalance: curBal + nextCommission,
          commissionTotalEarned: curTotal + nextCommission,
          loyaltyPoints: curPts + nextPoints,
          referredCount: curRefs + 1,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `referralEvents/${safeId}`);
  }
}

// ============================================================================
// Member Feedback, Issue Reports, Upgrade Requests & Improvement Roadmap
// ============================================================================

function mapMemberFeedback(id: string, data: Record<string, unknown>): MemberFeedbackItem {
  const validCategories: FeedbackCategory[] = [
    'feature_request',
    'bug_report',
    'upgrade_request',
    'suggestion',
    'other',
  ];
  const validModules: FeedbackModuleArea[] = [
    'vinadoc',
    'vinasheet',
    'vinaslide',
    'utilities',
    'account_billing',
    'system',
  ];
  const validPriorities: FeedbackPriority[] = ['low', 'normal', 'high', 'critical'];
  const validStatuses: FeedbackStatus[] = [
    'new',
    'reviewing',
    'planned',
    'in_progress',
    'shipped',
    'closed',
  ];
  const cat = validCategories.includes(data.category as FeedbackCategory)
    ? (data.category as FeedbackCategory)
    : 'suggestion';
  const mod = validModules.includes(data.moduleArea as FeedbackModuleArea)
    ? (data.moduleArea as FeedbackModuleArea)
    : 'system';
  const prio = validPriorities.includes(data.priority as FeedbackPriority)
    ? (data.priority as FeedbackPriority)
    : 'normal';
  const st = validStatuses.includes(data.status as FeedbackStatus)
    ? (data.status as FeedbackStatus)
    : 'new';

  return {
    id,
    userId: String(data.userId || ''),
    authorName: String(data.authorName || 'Thành viên'),
    category: cat,
    moduleArea: mod,
    priority: prio,
    title: String(data.title || ''),
    description: String(data.description || ''),
    envNote: String(data.envNote || ''),
    status: st,
    isPublic: Boolean(data.isPublic),
    subscribeUpdates: Boolean(data.subscribeUpdates),
    upvotes: typeof data.upvotes === 'number' ? data.upvotes : 0,
    upvoterUids: Array.isArray(data.upvoterUids)
      ? (data.upvoterUids as string[]).slice(0, 200)
      : [],
    adminReply: String(data.adminReply || ''),
    adminRepliedBy: String(data.adminRepliedBy || ''),
    adminRepliedAt: typeof data.adminRepliedAt === 'number' ? data.adminRepliedAt : 0,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
  };
}

export async function submitMemberFeedback(
  user: User,
  input: {
    category: FeedbackCategory;
    moduleArea: FeedbackModuleArea;
    priority: FeedbackPriority;
    title: string;
    description: string;
    envNote?: string;
    isPublic: boolean;
    subscribeUpdates: boolean;
  }
): Promise<MemberFeedbackItem> {
  const fid = sanitizeId(`fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `memberFeedback/${fid}`;
  const cleanTitle = clampString(input.title, 180, 'Góp ý cải thiện');
  const cleanDesc = clampString(input.description, 4000, 'Nội dung góp ý của thành viên.');
  const cleanEnv = (input.envNote || '').trim().slice(0, 200);
  const authorName = clampString(user.displayName || 'Thành viên VinaOffice', 100, 'Thành viên');

  const payload = {
    userId: user.uid,
    authorName,
    category: input.category,
    moduleArea: input.moduleArea,
    priority: input.priority,
    title: cleanTitle.length < 3 ? `${cleanTitle}   `.slice(0, 3) : cleanTitle,
    description: cleanDesc.length < 5 ? `${cleanDesc}     `.slice(0, 5) : cleanDesc,
    envNote: cleanEnv,
    status: 'new' as const,
    isPublic: Boolean(input.isPublic),
    subscribeUpdates: Boolean(input.subscribeUpdates),
    upvotes: 0,
    upvoterUids: [] as string[],
    adminReply: '',
    adminRepliedBy: '',
    adminRepliedAt: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'memberFeedback', fid), payload);
    return {
      id: fid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadMyFeedback(user: User): Promise<MemberFeedbackItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'memberFeedback'), where('userId', '==', user.uid), limit(60))
    );
    const list: MemberFeedbackItem[] = [];
    snap.forEach((d) => list.push(mapMemberFeedback(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberFeedback');
  }
}

export async function loadPublicFeedbackBoard(): Promise<MemberFeedbackItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'memberFeedback'), where('isPublic', '==', true), limit(80))
    );
    const list: MemberFeedbackItem[] = [];
    snap.forEach((d) => list.push(mapMemberFeedback(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.upvotes - a.upvotes || b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberFeedback');
  }
}

export async function toggleFeedbackUpvote(
  user: User,
  item: MemberFeedbackItem
): Promise<{ upvotes: number; upvoterUids: string[] }> {
  const safeId = sanitizeId(item.id);
  const path = `memberFeedback/${safeId}`;
  const already = item.upvoterUids.includes(user.uid);
  if (!already && item.upvoterUids.length >= 200) {
    return { upvotes: item.upvotes, upvoterUids: item.upvoterUids };
  }
  const nextUids = already
    ? item.upvoterUids.filter((id) => id !== user.uid)
    : [...item.upvoterUids, user.uid];
  const nextCount = already ? Math.max(0, item.upvotes - 1) : item.upvotes + 1;

  try {
    await updateDoc(doc(db, 'memberFeedback', safeId), {
      upvotes: nextCount,
      upvoterUids: nextUids,
      updatedAt: serverTimestamp(),
    });
    return { upvotes: nextCount, upvoterUids: nextUids };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleFeedbackSubscribeUpdates(
  feedbackId: string,
  subscribeUpdates: boolean
): Promise<void> {
  const safeId = sanitizeId(feedbackId);
  try {
    await updateDoc(doc(db, 'memberFeedback', safeId), {
      subscribeUpdates: Boolean(subscribeUpdates),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `memberFeedback/${safeId}`);
  }
}

export async function adminLoadAllFeedback(): Promise<MemberFeedbackItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'memberFeedback'), limit(150)));
    const list: MemberFeedbackItem[] = [];
    snap.forEach((d) => list.push(mapMemberFeedback(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'memberFeedback');
  }
}

export async function adminUpdateFeedback(
  actor: User,
  feedbackId: string,
  patch: {
    status?: FeedbackStatus;
    priority?: FeedbackPriority;
    isPublic?: boolean;
    adminReply?: string;
  }
): Promise<void> {
  const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(feedbackId) ? feedbackId : sanitizeId(feedbackId);
  const path = `memberFeedback/${safeId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.status !== undefined) updatePayload.status = patch.status;
  if (patch.priority !== undefined) updatePayload.priority = patch.priority;
  if (patch.isPublic !== undefined) updatePayload.isPublic = Boolean(patch.isPublic);
  if (patch.adminReply !== undefined) {
    const cleanReply = patch.adminReply.trim().slice(0, 2000);
    updatePayload.adminReply = cleanReply;
    updatePayload.adminRepliedBy = cleanReply
      ? clampString(actor.displayName || actor.email || 'Admin CMS', 100)
      : '';
    updatePayload.adminRepliedAt = cleanReply ? Date.now() : 0;
  }
  try {
    await updateDoc(doc(db, 'memberFeedback', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminDeleteFeedback(feedbackId: string): Promise<void> {
  const safeId = sanitizeId(feedbackId);
  try {
    await deleteDoc(doc(db, 'memberFeedback', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `memberFeedback/${safeId}`);
  }
}

/* ============================================================================
 * VinaDrive Cloud Storage (/cloudFiles/{fileId})
 * ========================================================================== */

function mapCloudFile(id: string, raw: Record<string, unknown>): CloudFileItem {
  const validCategories: CloudFileCategory[] = [
    'document',
    'spreadsheet',
    'presentation',
    'pdf',
    'image',
    'archive',
    'other',
  ];
  const validShareModes: CloudFileShareMode[] = ['private', 'link_view', 'team_edit'];
  const validTiers: CloudStorageTierId[] = ['free_5gb', 'vn_50gb', 'vn_200gb', 'vn_1tb', 'vn_5tb'];
  const cat = validCategories.includes(raw.category as CloudFileCategory)
    ? (raw.category as CloudFileCategory)
    : 'other';
  const share = validShareModes.includes(raw.shareMode as CloudFileShareMode)
    ? (raw.shareMode as CloudFileShareMode)
    : 'private';
  const tier = validTiers.includes(raw.storageTier as CloudStorageTierId)
    ? (raw.storageTier as CloudStorageTierId)
    : 'free_5gb';

  return {
    id,
    ownerId: String(raw.ownerId || ''),
    ownerName: String(raw.ownerName || 'Người dùng VinaOffice'),
    name: String(raw.name || 'Tệp không tên'),
    folder: String(raw.folder || 'Tài liệu chung'),
    mimeType: String(raw.mimeType || 'application/octet-stream'),
    extension: String(raw.extension || ''),
    category: cat,
    sizeBytes: typeof raw.sizeBytes === 'number' && Number.isFinite(raw.sizeBytes) ? raw.sizeBytes : 0,
    starred: Boolean(raw.starred),
    trashed: Boolean(raw.trashed),
    shareMode: share,
    shareCode: String(raw.shareCode || ''),
    sharePin: String(raw.sharePin || ''),
    storageTier: tier,
    linkedDocId: String(raw.linkedDocId || ''),
    previewText: String(raw.previewText || ''),
    inlineData: String(raw.inlineData || ''),
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeCloudFiles(
  uid: string,
  onData: (files: CloudFileItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(uid);
  const q = query(collection(db, 'cloudFiles'), where('ownerId', '==', safeUid), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudFileItem[] = [];
      snap.forEach((d) => list.push(mapCloudFile(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      onData(list);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'cloudFiles');
    }
  );
}

export async function createCloudFile(
  user: User,
  input: {
    name: string;
    folder?: string;
    mimeType?: string;
    extension?: string;
    category: CloudFileCategory;
    sizeBytes: number;
    storageTier?: CloudStorageTierId;
    linkedDocId?: string;
    previewText?: string;
    inlineData?: string;
  }
): Promise<string> {
  const id = sanitizeId(`cf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `cloudFiles/${id}`;
  const inlineSafe = (input.inlineData || '').slice(0, 580_000);
  const payload = {
    ownerId: sanitizeId(user.uid),
    ownerName: clampString(user.displayName || user.email || 'Thành viên VinaOffice', 100),
    name: clampString(input.name, 200, 'Tệp mới'),
    folder: (input.folder || 'Tài liệu chung').trim().slice(0, 80),
    mimeType: clampString(input.mimeType || 'application/octet-stream', 120, 'application/octet-stream'),
    extension: (input.extension || '').trim().toLowerCase().slice(0, 20),
    category: input.category,
    sizeBytes: Math.max(0, Math.min(5_368_709_120, Math.round(input.sizeBytes || 0))),
    starred: false,
    trashed: false,
    shareMode: 'private' as CloudFileShareMode,
    shareCode: `VN${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
    sharePin: '',
    storageTier: input.storageTier || ('free_5gb' as CloudStorageTierId),
    linkedDocId: (input.linkedDocId || '').trim().slice(0, 128),
    previewText: (input.previewText || '').trim().slice(0, 4000),
    inlineData: inlineSafe,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'cloudFiles', id), payload);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCloudFile(
  fileId: string,
  patch: Partial<
    Pick<
      CloudFileItem,
      | 'name'
      | 'folder'
      | 'starred'
      | 'trashed'
      | 'shareMode'
      | 'shareCode'
      | 'sharePin'
      | 'storageTier'
      | 'previewText'
      | 'inlineData'
      | 'sizeBytes'
    >
  >
): Promise<void> {
  const safeId = sanitizeId(fileId);
  const path = `cloudFiles/${safeId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.name !== undefined) updatePayload.name = clampString(patch.name, 200, 'Tệp không tên');
  if (patch.folder !== undefined) updatePayload.folder = patch.folder.trim().slice(0, 80);
  if (patch.starred !== undefined) updatePayload.starred = Boolean(patch.starred);
  if (patch.trashed !== undefined) updatePayload.trashed = Boolean(patch.trashed);
  if (patch.shareMode !== undefined) updatePayload.shareMode = patch.shareMode;
  if (patch.shareCode !== undefined) updatePayload.shareCode = patch.shareCode.trim().slice(0, 32);
  if (patch.sharePin !== undefined) updatePayload.sharePin = patch.sharePin.trim().slice(0, 12);
  if (patch.storageTier !== undefined) updatePayload.storageTier = patch.storageTier;
  if (patch.previewText !== undefined) updatePayload.previewText = patch.previewText.trim().slice(0, 4000);
  if (patch.inlineData !== undefined) updatePayload.inlineData = patch.inlineData.slice(0, 580_000);
  if (patch.sizeBytes !== undefined) {
    updatePayload.sizeBytes = Math.max(0, Math.min(5_368_709_120, Math.round(patch.sizeBytes)));
  }
  try {
    await updateDoc(doc(db, 'cloudFiles', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudFile(fileId: string): Promise<void> {
  const safeId = sanitizeId(fileId);
  try {
    await deleteDoc(doc(db, 'cloudFiles', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `cloudFiles/${safeId}`);
  }
}

/* ============================================================================
 * Cloud Payment Orders (/cloudPaymentOrders/{orderId})
 * VietQR Transfer Verification + Manual Admin CMS Approval
 * ========================================================================== */

function mapCloudPaymentOrder(id: string, raw: Record<string, unknown>): CloudPaymentOrder {
  const orderType: CloudPaymentOrderType =
    raw.orderType === 'plan_renewal' ? 'plan_renewal' : 'vinadrive_tier';
  const validCycles: CloudPaymentBillingCycle[] = ['monthly', '3m', '6m', 'annual'];
  const billingCycle = validCycles.includes(raw.billingCycle as CloudPaymentBillingCycle)
    ? (raw.billingCycle as CloudPaymentBillingCycle)
    : 'monthly';
  const validStatus: CloudPaymentOrderStatus[] = ['pending', 'approved', 'rejected'];
  const status = validStatus.includes(raw.status as CloudPaymentOrderStatus)
    ? (raw.status as CloudPaymentOrderStatus)
    : 'pending';

  return {
    id,
    userId: String(raw.userId || ''),
    userEmail: String(raw.userEmail || ''),
    userName: String(raw.userName || 'Thành viên'),
    orderType,
    targetTierId: String(raw.targetTierId || ''),
    targetLabel: String(raw.targetLabel || ''),
    billingCycle,
    amountVnd: typeof raw.amountVnd === 'number' ? raw.amountVnd : 0,
    transferCode: String(raw.transferCode || ''),
    bankRef: String(raw.bankRef || ''),
    senderName: String(raw.senderName || ''),
    phone: String(raw.phone || ''),
    receiptImageData: String(raw.receiptImageData || ''),
    note: String(raw.note || ''),
    status,
    adminNote: String(raw.adminNote || ''),
    reviewedBy: String(raw.reviewedBy || ''),
    reviewedAt: typeof raw.reviewedAt === 'number' ? raw.reviewedAt : 0,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export async function createCloudPaymentOrder(
  user: User,
  input: {
    orderType: CloudPaymentOrderType;
    targetTierId: string;
    targetLabel: string;
    billingCycle: CloudPaymentBillingCycle;
    amountVnd: number;
    transferCode: string;
    bankRef?: string;
    senderName: string;
    phone?: string;
    receiptImageData?: string;
    note?: string;
  }
): Promise<CloudPaymentOrder> {
  const oid = sanitizeId(`ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `cloudPaymentOrders/${oid}`;
  const cleanTransferCode = clampString(input.transferCode, 80, `VO${Date.now()}`);
  const payload = {
    userId: sanitizeId(user.uid),
    userEmail: clampString(user.email || 'user@vinaoffice.vn', 160, 'user@vinaoffice.vn'),
    userName: clampString(user.displayName || user.email || 'Thành viên', 100, 'Thành viên'),
    orderType: input.orderType,
    targetTierId: clampString(input.targetTierId, 40, 'vn_50gb'),
    targetLabel: clampString(input.targetLabel, 120, 'Gói dịch vụ VinaOffice'),
    billingCycle: input.billingCycle,
    amountVnd: Math.max(0, Math.min(500_000_000, Math.round(Number(input.amountVnd) || 0))),
    transferCode: cleanTransferCode.length < 3 ? `VO_${cleanTransferCode}` : cleanTransferCode,
    bankRef: (input.bankRef || '').trim().slice(0, 120),
    senderName: clampString(input.senderName, 120, user.displayName || 'Người chuyển khoản'),
    phone: (input.phone || '').trim().slice(0, 32),
    receiptImageData: (input.receiptImageData || '').slice(0, 440_000),
    note: (input.note || '').trim().slice(0, 500),
    status: 'pending' as CloudPaymentOrderStatus,
    adminNote: '',
    reviewedBy: '',
    reviewedAt: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'cloudPaymentOrders', oid), payload);
    return {
      id: oid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserPaymentOrders(
  uid: string,
  onOrders: (orders: CloudPaymentOrder[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(uid);
  const q = query(
    collection(db, 'cloudPaymentOrders'),
    where('userId', '==', safeUid),
    limit(40)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: CloudPaymentOrder[] = [];
      snap.forEach((d) => list.push(mapCloudPaymentOrder(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => b.createdAt - a.createdAt);
      onOrders(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeUserPaymentOrders error:', err);
    }
  );
}

export async function adminLoadAllPaymentOrders(): Promise<CloudPaymentOrder[]> {
  try {
    const snap = await getDocs(query(collection(db, 'cloudPaymentOrders'), limit(120)));
    const list: CloudPaymentOrder[] = [];
    snap.forEach((d) => list.push(mapCloudPaymentOrder(d.id, d.data() as Record<string, unknown>)));
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cloudPaymentOrders');
  }
}

export async function adminReviewPaymentOrder(
  actor: User,
  order: CloudPaymentOrder,
  decision: 'approved' | 'rejected',
  adminNote: string
): Promise<void> {
  const safeId = sanitizeId(order.id);
  const path = `cloudPaymentOrders/${safeId}`;
  const reviewedBy = clampString(actor.displayName || actor.email || 'Admin CMS', 120);
  const now = Date.now();
  try {
    await updateDoc(doc(db, 'cloudPaymentOrders', safeId), {
      status: decision,
      adminNote: (adminNote || '').trim().slice(0, 500),
      reviewedBy,
      reviewedAt: now,
      updatedAt: serverTimestamp(),
    });

    if (decision === 'approved') {
      const targetUid = sanitizeId(order.userId);
      const cmsCfg = await loadCmsConfig().catch(() => DEFAULT_CMS_CONFIG);
      const scope: PromoCampaignScope = order.orderType === 'vinadrive_tier' ? 'vinadrive' : 'vinaoffice';
      const activePromos = getActivePromotions(cmsCfg, scope);
      const matchedPromo =
        activePromos.find((p) => p.code && (order.note || '').toUpperCase().includes(p.code.toUpperCase())) ||
        activePromos[0];

      const cycleMonths =
        order.billingCycle === 'annual'
          ? 12
          : order.billingCycle === '6m'
          ? 6
          : order.billingCycle === '3m'
          ? 3
          : 1;
      const bonusMonths = matchedPromo ? Math.max(0, Math.min(24, matchedPromo.bonusMonths || 0)) : 0;
      const bonusGb = matchedPromo ? Math.max(0, Math.min(10240, matchedPromo.bonusGb || 0)) : 0;
      const addMs = (cycleMonths + bonusMonths) * 30 * 86_400_000;

      const userRef = doc(db, 'users', targetUid);
      const userSnap = await getDoc(userRef);
      const existingData = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};
      const existingExp = typeof existingData.planExpiresAt === 'number' ? existingData.planExpiresAt : 0;
      const existingBonusGb = typeof existingData.driveBonusGb === 'number' ? existingData.driveBonusGb : 0;
      const existingTier = VALID_DRIVE_TIER_IDS.includes(String(existingData.driveTier || '') as CloudStorageTierId)
        ? (existingData.driveTier as CloudStorageTierId)
        : 'free_5gb';
      const baseTime = existingExp > now ? existingExp : now;
      const tiers = getEffectiveDriveTiers(cmsCfg);
      const planMap = getEffectivePlanDriveMap(cmsCfg);

      if (order.orderType === 'vinadrive_tier') {
        const nextTier: CloudStorageTierId = VALID_DRIVE_TIER_IDS.includes(order.targetTierId as CloudStorageTierId)
          ? (order.targetTierId as CloudStorageTierId)
          : 'vn_50gb';
        await updateDoc(userRef, {
          driveTier: nextTier,
          driveBonusGb: Math.min(102400, existingBonusGb + bonusGb),
          planExpiresAt: baseTime + addMs,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else {
        const validPlans: SubscriptionPlanId[] = ['student_free', 'basic', 'pro', 'enterprise'];
        const nextPlan: SubscriptionPlanId = validPlans.includes(order.targetTierId as SubscriptionPlanId)
          ? (order.targetTierId as SubscriptionPlanId)
          : 'basic';
        const mappedTierId = planMap[normalizePlanId(nextPlan)] || 'free_5gb';
        const existingQuota = tiers.find((t) => t.id === existingTier)?.quotaGb || 5;
        const mappedQuota = tiers.find((t) => t.id === mappedTierId)?.quotaGb || 5;
        const syncedTier: CloudStorageTierId = mappedQuota >= existingQuota ? mappedTierId : existingTier;
        await updateDoc(userRef, {
          plan: nextPlan,
          driveTier: syncedTier,
          driveBonusGb: Math.min(102400, existingBonusGb + bonusGb),
          planExpiresAt: baseTime + addMs,
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ============================================================================
 * VinaBook Social Feed (/socialPosts/{postId} + /comments/{commentId})
 * ========================================================================== */

function mapSocialPost(id: string, raw: Record<string, unknown>): SocialPostItem {
  const validCats: SocialPostCategory[] = [
    'general',
    'template_share',
    'qa_office',
    'student_corner',
    'announcement',
  ];
  const validMedia: SocialPostMediaType[] = ['none', 'image', 'video_link', 'audio_link', 'doc_link'];
  return {
    id,
    authorId: String(raw.authorId || ''),
    authorName: String(raw.authorName || 'Thành viên VinaOffice'),
    authorPhoto: String(raw.authorPhoto || ''),
    category: validCats.includes(raw.category as SocialPostCategory)
      ? (raw.category as SocialPostCategory)
      : 'general',
    content: String(raw.content || ''),
    mediaType: validMedia.includes(raw.mediaType as SocialPostMediaType)
      ? (raw.mediaType as SocialPostMediaType)
      : 'none',
    mediaUrl: String(raw.mediaUrl || ''),
    mediaDataUrl: String(raw.mediaDataUrl || ''),
    mediaCaption: String(raw.mediaCaption || ''),
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
    likedByUids: Array.isArray(raw.likedByUids) ? (raw.likedByUids as string[]).slice(0, 200) : [],
    commentsCount: typeof raw.commentsCount === 'number' ? raw.commentsCount : 0,
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeSocialPosts(
  onPosts: (posts: SocialPostItem[]) => void,
  onError?: (err: unknown) => void,
  maxLimit = 20
): () => void {
  const safeLimit = Math.min(120, Math.max(10, Math.round(maxLimit)));
  const q = query(collection(db, 'socialPosts'), limit(safeLimit));
  return onSnapshot(
    q,
    (snap) => {
      const list: SocialPostItem[] = [];
      snap.forEach((d) => list.push(mapSocialPost(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => b.createdAt - a.createdAt);
      onPosts(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeSocialPosts error:', err);
    }
  );
}

export async function createSocialPost(
  user: User,
  input: {
    category: SocialPostCategory;
    content: string;
    mediaType: SocialPostMediaType;
    mediaUrl?: string;
    mediaDataUrl?: string;
    mediaCaption?: string;
  }
): Promise<SocialPostItem> {
  const pid = sanitizeId(`post_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `socialPosts/${pid}`;
  const rawMediaDataUrl = input.mediaType === 'image' ? (input.mediaDataUrl || '').trim() : '';
  if (rawMediaDataUrl.length > 445_000) {
    throw new Error('Ảnh đính kèm vượt quá dung lượng cho phép sau khi nén. Vui lòng chọn ảnh nhẹ hơn.');
  }
  const safeContent = clampString(input.content, 450_000, 'Chia sẻ mới trên VinaBook');
  const contentBytes =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(safeContent).length : safeContent.length;
  if (contentBytes > 448_000) {
    throw new Error('Nội dung bài viết kèm ảnh vượt quá giới hạn 448 KB của Firestore. Vui lòng giảm bớt ảnh.');
  }
  const payload = {
    authorId: sanitizeId(user.uid),
    authorName: clampString(user.displayName || user.email || 'Thành viên VinaOffice', 100),
    authorPhoto: (user.photoURL || '').slice(0, 500),
    category: input.category,
    content: safeContent,
    mediaType: input.mediaType,
    mediaUrl: input.mediaType === 'image' ? '' : (input.mediaUrl || '').trim().slice(0, 800),
    mediaDataUrl: rawMediaDataUrl,
    mediaCaption: (input.mediaCaption || '').trim().slice(0, 240),
    likesCount: 0,
    likedByUids: [] as string[],
    commentsCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'socialPosts', pid), payload);
    return {
      id: pid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleLikeSocialPost(
  user: User,
  post: SocialPostItem
): Promise<void> {
  const safeId = sanitizeId(post.id);
  const path = `socialPosts/${safeId}`;
  const already = post.likedByUids.includes(user.uid);
  if (!already && post.likedByUids.length >= 200) return;
  const nextUids = already
    ? post.likedByUids.filter((u) => u !== user.uid)
    : [...post.likedByUids, user.uid];
  const nextCount = already ? Math.max(0, post.likesCount - 1) : post.likesCount + 1;
  try {
    await updateDoc(doc(db, 'socialPosts', safeId), {
      likesCount: nextCount,
      likedByUids: nextUids,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSocialPostContent(
  postId: string,
  content: string,
  mediaPatch?: {
    mediaType: SocialPostItem['mediaType'];
    mediaUrl: string;
    mediaDataUrl: string;
    mediaCaption: string;
  }
): Promise<void> {
  const safeId = sanitizeId(postId);
  const path = `socialPosts/${safeId}`;
  const safeContent = clampString(content, 450_000, 'Chia sẻ trên VinaBook');
  const contentBytes =
    typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(safeContent).length : safeContent.length;
  if (contentBytes > 448_000) {
    throw new Error('Nội dung bài viết kèm ảnh vượt quá giới hạn 448 KB của Firestore. Vui lòng giảm bớt ảnh.');
  }
  const updatePayload: Record<string, unknown> = {
    content: safeContent,
    updatedAt: serverTimestamp(),
  };
  if (mediaPatch) {
    const rawMediaDataUrl = mediaPatch.mediaType === 'image' ? (mediaPatch.mediaDataUrl || '').trim() : '';
    if (rawMediaDataUrl.length > 445_000) {
      throw new Error('Ảnh đính kèm vượt quá dung lượng cho phép sau khi nén. Vui lòng chọn ảnh nhẹ hơn.');
    }
    updatePayload.mediaType = mediaPatch.mediaType;
    updatePayload.mediaUrl = mediaPatch.mediaType === 'image' ? '' : (mediaPatch.mediaUrl || '').trim().slice(0, 800);
    updatePayload.mediaDataUrl = rawMediaDataUrl;
    updatePayload.mediaCaption = (mediaPatch.mediaCaption || '').trim().slice(0, 240);
  }
  try {
    await updateDoc(doc(db, 'socialPosts', safeId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSocialPost(postId: string): Promise<void> {
  const safeId = sanitizeId(postId);
  try {
    await deleteDoc(doc(db, 'socialPosts', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `socialPosts/${safeId}`);
  }
}

/* ============================================================================
 * VinaBook Post & Comment Reactions (/socialPosts/{postId}/reactions/{reactionId})
 * ========================================================================== */

const VALID_REACTIONS: SocialReactionType[] = ['like', 'love', 'haha', 'wow', 'sad', 'angry'];

export function subscribePostReactions(
  postId: string,
  onReactions: (reactions: SocialReactionItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safePostId = sanitizeId(postId);
  const q = query(collection(db, 'socialPosts', safePostId, 'reactions'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const list: SocialReactionItem[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        const rType = VALID_REACTIONS.includes(raw.reactionType as SocialReactionType)
          ? (raw.reactionType as SocialReactionType)
          : 'like';
        list.push({
          id: d.id,
          postId: safePostId,
          targetId: String(raw.targetId || 'post'),
          userId: String(raw.userId || ''),
          userName: String(raw.userName || 'Thành viên'),
          reactionType: rType,
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      onReactions(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribePostReactions error:', err);
    }
  );
}

export async function setSocialReaction(
  user: User,
  postId: string,
  targetId: string,
  reactionType: SocialReactionType
): Promise<void> {
  const safePostId = sanitizeId(postId);
  const safeTargetId = sanitizeId(targetId || 'post');
  const safeUid = sanitizeId(user.uid);
  const reactionId = sanitizeId(`${safeTargetId}__${safeUid}`).slice(0, 128);
  const path = `socialPosts/${safePostId}/reactions/${reactionId}`;
  try {
    await setDoc(doc(db, 'socialPosts', safePostId, 'reactions', reactionId), {
      postId: safePostId,
      targetId: safeTargetId,
      userId: safeUid,
      userName: clampString(user.displayName || user.email || 'Thành viên', 100),
      reactionType: VALID_REACTIONS.includes(reactionType) ? reactionType : 'like',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function removeSocialReaction(
  user: User,
  postId: string,
  targetId: string
): Promise<void> {
  const safePostId = sanitizeId(postId);
  const safeTargetId = sanitizeId(targetId || 'post');
  const safeUid = sanitizeId(user.uid);
  const reactionId = sanitizeId(`${safeTargetId}__${safeUid}`).slice(0, 128);
  const path = `socialPosts/${safePostId}/reactions/${reactionId}`;
  try {
    await deleteDoc(doc(db, 'socialPosts', safePostId, 'reactions', reactionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ============================================================================
 * VinaBook & VinaChat Mutual Friend Requests (/friendRequests/{reqId})
 * ========================================================================== */

export function buildFriendRequestId(uidA: string, uidB: string): string {
  const sorted = [sanitizeId(uidA), sanitizeId(uidB)].sort();
  return sanitizeId(`fr_${sorted[0]}__${sorted[1]}`).slice(0, 128);
}

function mapFriendRequest(id: string, raw: Record<string, unknown>): FriendRequestItem {
  const validStatuses: FriendRequestStatus[] = ['pending', 'accepted', 'rejected'];
  return {
    id,
    fromUid: String(raw.fromUid || ''),
    fromName: String(raw.fromName || 'Thành viên'),
    fromPhoto: String(raw.fromPhoto || ''),
    toUid: String(raw.toUid || ''),
    toName: String(raw.toName || 'Thành viên'),
    toPhoto: String(raw.toPhoto || ''),
    status: validStatuses.includes(raw.status as FriendRequestStatus)
      ? (raw.status as FriendRequestStatus)
      : 'pending',
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeFriendRequests(
  currentUid: string,
  onRequests: (items: FriendRequestItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(currentUid);
  const sentMap = new Map<string, FriendRequestItem>();
  const recvMap = new Map<string, FriendRequestItem>();

  const emit = () => {
    const merged = new Map<string, FriendRequestItem>();
    for (const [k, v] of sentMap) merged.set(k, v);
    for (const [k, v] of recvMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.updatedAt - a.updatedAt);
    onRequests(list);
  };

  const qSent = query(collection(db, 'friendRequests'), where('fromUid', '==', safeUid), limit(100));
  const qRecv = query(collection(db, 'friendRequests'), where('toUid', '==', safeUid), limit(100));

  const unsubSent = onSnapshot(
    qSent,
    (snap) => {
      sentMap.clear();
      snap.forEach((d) => sentMap.set(d.id, mapFriendRequest(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeFriendRequests sent error:', err))
  );

  const unsubRecv = onSnapshot(
    qRecv,
    (snap) => {
      recvMap.clear();
      snap.forEach((d) => recvMap.set(d.id, mapFriendRequest(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeFriendRequests recv error:', err))
  );

  return () => {
    unsubSent();
    unsubRecv();
  };
}

export async function sendFriendRequest(
  user: User,
  target: { uid: string; name: string; photo?: string }
): Promise<FriendRequestItem | null> {
  const safeFrom = sanitizeId(user.uid);
  const safeTo = sanitizeId(target.uid);
  if (!safeTo || safeFrom === safeTo) return null;
  const reqId = buildFriendRequestId(safeFrom, safeTo);
  const ref = doc(db, 'friendRequests', reqId);
  const path = `friendRequests/${reqId}`;

  try {
    const existingSnap = await getDoc(ref).catch(() => null);
    if (existingSnap && existingSnap.exists()) {
      const ex = mapFriendRequest(existingSnap.id, existingSnap.data() as Record<string, unknown>);
      if (ex.status === 'accepted') return ex;
      if (ex.status === 'pending') {
        if (ex.toUid === safeFrom) {
          await updateDoc(ref, { status: 'accepted', updatedAt: serverTimestamp() });
          return { ...ex, status: 'accepted', updatedAt: Date.now() };
        }
        return ex;
      }
      if (ex.status === 'rejected') {
        if (ex.fromUid === safeFrom) {
          await updateDoc(ref, { status: 'pending', updatedAt: serverTimestamp() });
          return { ...ex, status: 'pending', updatedAt: Date.now() };
        }
        await deleteDoc(ref);
      }
    }

    const payload = {
      fromUid: safeFrom,
      fromName: clampString(user.displayName || user.email || 'Thành viên', 100),
      fromPhoto: (user.photoURL || '').slice(0, 500),
      toUid: safeTo,
      toName: clampString(target.name || 'Thành viên', 100),
      toPhoto: (target.photo || '').slice(0, 500),
      status: 'pending' as FriendRequestStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload);
    return {
      id: reqId,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function respondFriendRequest(
  reqId: string,
  status: 'accepted' | 'rejected'
): Promise<void> {
  const safeId = sanitizeId(reqId);
  const path = `friendRequests/${safeId}`;
  try {
    await updateDoc(doc(db, 'friendRequests', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeFriendRequest(reqId: string): Promise<void> {
  const safeId = sanitizeId(reqId);
  const path = `friendRequests/${safeId}`;
  try {
    await deleteDoc(doc(db, 'friendRequests', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeSocialComments(
  postId: string,
  onComments: (comments: SocialCommentItem[]) => void
): () => void {
  const safeId = sanitizeId(postId);
  const q = query(collection(db, 'socialPosts', safeId, 'comments'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list: SocialCommentItem[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        list.push({
          id: d.id,
          postId: safeId,
          authorId: String(raw.authorId || ''),
          authorName: String(raw.authorName || 'Thành viên'),
          authorPhoto: String(raw.authorPhoto || ''),
          text: String(raw.text || ''),
          createdAt: toMillis(raw.createdAt),
        });
      });
      list.sort((a, b) => a.createdAt - b.createdAt);
      onComments(list);
    },
    (err) => {
      console.warn('subscribeSocialComments error:', err);
    }
  );
}

export async function addSocialComment(
  user: User,
  post: SocialPostItem,
  text: string
): Promise<void> {
  const safePostId = sanitizeId(post.id);
  const cid = sanitizeId(`scmt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `socialPosts/${safePostId}/comments/${cid}`;
  try {
    await setDoc(doc(db, 'socialPosts', safePostId, 'comments', cid), {
      postId: safePostId,
      authorId: sanitizeId(user.uid),
      authorName: clampString(user.displayName || user.email || 'Thành viên', 100),
      authorPhoto: (user.photoURL || '').slice(0, 500),
      text: clampString(text, 1500),
      createdAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'socialPosts', safePostId), {
      commentsCount: post.commentsCount + 1,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/* ============================================================================
 * VinaChat Real-Time Messaging (/chatMessages/{msgId})
 * ========================================================================== */

export function buildDmRoomId(uidA: string, uidB: string): string {
  const sorted = [sanitizeId(uidA), sanitizeId(uidB)].sort();
  return `dm_${sorted[0]}__${sorted[1]}`.slice(0, 160);
}

function mapChatMessage(id: string, raw: Record<string, unknown>): VinaChatMessage {
  return {
    id,
    roomId: String(raw.roomId || 'community_general'),
    roomType: raw.roomType === 'dm' ? 'dm' : 'community',
    senderId: String(raw.senderId || ''),
    senderName: String(raw.senderName || 'Thành viên'),
    senderPhoto: String(raw.senderPhoto || ''),
    recipientId: String(raw.recipientId || ''),
    recipientName: String(raw.recipientName || ''),
    text: String(raw.text || ''),
    mediaDataUrl: String(raw.mediaDataUrl || ''),
    sharedUrl: String(raw.sharedUrl || ''),
    replyToSender: typeof raw.replyToSender === 'string' ? raw.replyToSender : undefined,
    replyToText: typeof raw.replyToText === 'string' ? raw.replyToText : undefined,
    reactionsJson: typeof raw.reactionsJson === 'string' ? raw.reactionsJson : undefined,
    pinned: raw.pinned === true,
    createdAt: toMillis(raw.createdAt),
  };
}

export function subscribeCommunityChatMessages(
  roomId: string,
  onMessages: (msgs: VinaChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(
    collection(db, 'chatMessages'),
    where('roomType', '==', 'community'),
    where('roomId', '==', roomId),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: VinaChatMessage[] = [];
      snap.forEach((d) => list.push(mapChatMessage(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => a.createdAt - b.createdAt);
      onMessages(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeCommunityChatMessages error:', err);
    }
  );
}

export function subscribeDirectChatMessages(
  currentUid: string,
  onMessages: (msgs: VinaChatMessage[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(currentUid);
  const sentMap = new Map<string, VinaChatMessage>();
  const recvMap = new Map<string, VinaChatMessage>();

  const emit = () => {
    const merged = new Map<string, VinaChatMessage>();
    for (const [k, v] of sentMap) merged.set(k, v);
    for (const [k, v] of recvMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => a.createdAt - b.createdAt);
    onMessages(list);
  };

  const qSent = query(
    collection(db, 'chatMessages'),
    where('senderId', '==', safeUid),
    limit(80)
  );
  const qRecv = query(
    collection(db, 'chatMessages'),
    where('recipientId', '==', safeUid),
    limit(80)
  );

  const unsubSent = onSnapshot(
    qSent,
    (snap) => {
      sentMap.clear();
      snap.forEach((d) => {
        const msg = mapChatMessage(d.id, d.data() as Record<string, unknown>);
        if (msg.roomType === 'dm') sentMap.set(d.id, msg);
      });
      emit();
    },
    (err) => onError?.(err)
  );

  const unsubRecv = onSnapshot(
    qRecv,
    (snap) => {
      recvMap.clear();
      snap.forEach((d) => {
        const msg = mapChatMessage(d.id, d.data() as Record<string, unknown>);
        if (msg.roomType === 'dm') recvMap.set(d.id, msg);
      });
      emit();
    },
    (err) => onError?.(err)
  );

  return () => {
    unsubSent();
    unsubRecv();
  };
}

export async function sendVinaChatMessage(
  user: User,
  input: {
    roomId: string;
    roomType: 'community' | 'dm';
    recipientId?: string;
    recipientName?: string;
    text?: string;
    mediaDataUrl?: string;
    sharedUrl?: string;
    replyToSender?: string;
    replyToText?: string;
  }
): Promise<VinaChatMessage> {
  const mid = sanitizeId(`msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `chatMessages/${mid}`;
  const basePayload: Record<string, unknown> = {
    roomId: clampString(input.roomId, 160, 'community_general'),
    roomType: input.roomType,
    senderId: sanitizeId(user.uid),
    senderName: clampString(user.displayName || user.email || 'Thành viên', 100),
    senderPhoto: (user.photoURL || '').slice(0, 500),
    recipientId: input.roomType === 'dm' ? sanitizeId(input.recipientId || '') : '',
    recipientName: input.roomType === 'dm' ? clampString(input.recipientName || 'Thành viên', 100) : '',
    text: (input.text || '').trim().slice(0, 3000),
    mediaDataUrl: (input.mediaDataUrl || '').slice(0, 340_000),
    sharedUrl: (input.sharedUrl || '').trim().slice(0, 500),
    createdAt: serverTimestamp(),
  };
  if (input.replyToSender && input.replyToText) {
    basePayload.replyToSender = input.replyToSender.trim().slice(0, 100);
    basePayload.replyToText = input.replyToText.trim().slice(0, 300);
  }
  try {
    await setDoc(doc(db, 'chatMessages', mid), basePayload);
    return {
      id: mid,
      roomId: String(basePayload.roomId),
      roomType: input.roomType,
      senderId: String(basePayload.senderId),
      senderName: String(basePayload.senderName),
      senderPhoto: String(basePayload.senderPhoto),
      recipientId: String(basePayload.recipientId),
      recipientName: String(basePayload.recipientName),
      text: String(basePayload.text),
      mediaDataUrl: String(basePayload.mediaDataUrl),
      sharedUrl: String(basePayload.sharedUrl),
      replyToSender: typeof basePayload.replyToSender === 'string' ? basePayload.replyToSender : undefined,
      replyToText: typeof basePayload.replyToText === 'string' ? basePayload.replyToText : undefined,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleChatMessageReaction(
  msg: VinaChatMessage,
  userId: string,
  emoji: string
): Promise<void> {
  const safeId = sanitizeId(msg.id);
  const path = `chatMessages/${safeId}`;
  let map: Record<string, string[]> = {};
  try {
    if (msg.reactionsJson) {
      const parsed = JSON.parse(msg.reactionsJson);
      if (parsed && typeof parsed === 'object') map = parsed;
    }
  } catch {
    map = {};
  }
  const current = Array.isArray(map[emoji]) ? map[emoji] : [];
  const hasReacted = current.includes(userId);
  const nextArr = hasReacted ? current.filter((u) => u !== userId) : [...current.slice(0, 49), userId];
  if (nextArr.length === 0) delete map[emoji];
  else map[emoji] = nextArr;
  const serialized = JSON.stringify(map).slice(0, 3900);
  try {
    await updateDoc(doc(db, 'chatMessages', safeId), { reactionsJson: serialized });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleChatMessagePin(msg: VinaChatMessage): Promise<void> {
  const safeId = sanitizeId(msg.id);
  const path = `chatMessages/${safeId}`;
  try {
    await updateDoc(doc(db, 'chatMessages', safeId), { pinned: !msg.pinned });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/* ============================================================================
 * Per-Google-Account Personal Backups (/users/{userId}/personalBackups/{backupId})
 * Strictly owner-isolated per signed-in Google account
 * ========================================================================== */

export async function savePersonalAccountBackup(
  user: User,
  input: {
    label: string;
    docCount: number;
    snapshotJson: string;
  }
): Promise<PersonalBackupItem> {
  const safeUid = sanitizeId(user.uid);
  const bid = sanitizeId(`bkp_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`);
  const path = `users/${safeUid}/personalBackups/${bid}`;
  const safeJson = input.snapshotJson.slice(0, 640_000);
  const sizeBytes = new TextEncoder().encode(safeJson).length;
  const payload = {
    ownerId: safeUid,
    ownerEmail: clampString(user.email || 'user@vinaoffice.vn', 160, 'user@vinaoffice.vn'),
    label: clampString(input.label, 120, `Sao lưu ${new Date().toLocaleDateString('vi-VN')}`),
    docCount: Math.max(0, Math.min(5000, Math.round(input.docCount))),
    sizeBytes: Math.max(0, Math.min(50_000_000, sizeBytes)),
    snapshotJson: safeJson,
    createdAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', safeUid, 'personalBackups', bid), payload);
    return {
      id: bid,
      ...payload,
      createdAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listPersonalAccountBackups(user: User): Promise<PersonalBackupItem[]> {
  const safeUid = sanitizeId(user.uid);
  const path = `users/${safeUid}/personalBackups`;
  try {
    const snap = await getDocs(query(collection(db, 'users', safeUid, 'personalBackups'), limit(20)));
    const list: PersonalBackupItem[] = [];
    snap.forEach((d) => {
      const raw = d.data() as Record<string, unknown>;
      list.push({
        id: d.id,
        ownerId: String(raw.ownerId || safeUid),
        ownerEmail: String(raw.ownerEmail || user.email || ''),
        label: String(raw.label || 'Bản sao lưu'),
        docCount: typeof raw.docCount === 'number' ? raw.docCount : 0,
        sizeBytes: typeof raw.sizeBytes === 'number' ? raw.sizeBytes : 0,
        snapshotJson: String(raw.snapshotJson || '{}'),
        createdAt: toMillis(raw.createdAt),
      });
    });
    return list.sort((a, b) => b.createdAt - a.createdAt);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deletePersonalAccountBackup(user: User, backupId: string): Promise<void> {
  const safeUid = sanitizeId(user.uid);
  const safeBid = sanitizeId(backupId);
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'personalBackups', safeBid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/personalBackups/${safeBid}`);
  }
}

/* ============================================================================
 * VinaBook Private Post & Video Archive Vault (/users/{userId}/archivedPosts)
 * Strictly owner-isolated per signed-in Google account
 * ========================================================================== */

export function subscribeArchivedSocialPosts(
  userId: string,
  onItems: (items: ArchivedSocialPostItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(userId);
  const q = query(collection(db, 'users', safeUid, 'archivedPosts'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list: ArchivedSocialPostItem[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        list.push({
          id: d.id,
          ownerId: String(raw.ownerId || safeUid),
          originalPostId: String(raw.originalPostId || d.id),
          authorName: String(raw.authorName || 'Bạn'),
          authorPhoto: String(raw.authorPhoto || ''),
          category: (raw.category as SocialPostCategory) || 'general',
          content: String(raw.content || ''),
          mediaType: (raw.mediaType as SocialPostMediaType) || 'none',
          mediaUrl: String(raw.mediaUrl || ''),
          mediaDataUrl: String(raw.mediaDataUrl || ''),
          mediaCaption: String(raw.mediaCaption || ''),
          originalCreatedAt: typeof raw.originalCreatedAt === 'number' ? raw.originalCreatedAt : Date.now(),
          archivedAt: toMillis(raw.archivedAt),
        });
      });
      list.sort((a, b) => b.archivedAt - a.archivedAt);
      onItems(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeArchivedSocialPosts error:', err);
    }
  );
}

export async function saveArchivedSocialPost(
  user: User,
  post: SocialPostItem
): Promise<ArchivedSocialPostItem> {
  const safeUid = sanitizeId(user.uid);
  const aid = sanitizeId(`arch_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `users/${safeUid}/archivedPosts/${aid}`;
  const payload = {
    ownerId: safeUid,
    originalPostId: clampString(post.id, 128, aid),
    authorName: clampString(post.authorName || user.displayName || user.email || 'Bạn', 100),
    authorPhoto: (post.authorPhoto || user.photoURL || '').slice(0, 500),
    category: post.category || 'general',
    content: clampString(post.content || 'Bài viết đã lưu trữ', 450_000, 'Bài viết đã lưu trữ'),
    mediaType: post.mediaType || 'none',
    mediaUrl: clampString(post.mediaUrl || '', 800),
    mediaDataUrl: clampString(post.mediaDataUrl || '', 450_000),
    mediaCaption: clampString(post.mediaCaption || '', 240),
    originalCreatedAt: Math.max(0, Number(post.createdAt || Date.now())),
    archivedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'users', safeUid, 'archivedPosts', aid), payload);
    return {
      id: aid,
      ...payload,
      archivedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteArchivedSocialPost(user: User, archiveId: string): Promise<void> {
  const safeUid = sanitizeId(user.uid);
  const safeAid = sanitizeId(archiveId);
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'archivedPosts', safeAid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}/archivedPosts/${safeAid}`);
  }
}

/* ============================================================================
 * VinaBook 1-Click Community Templates (/communityTemplates/{templateId})
 * ========================================================================== */

const VALID_TEMPLATE_CATEGORIES: CommunityTemplateCategory[] = [
  'office',
  'accounting',
  'student',
  'hr',
  'sales',
  'design',
];

function mapCommunityTemplate(id: string, raw: Record<string, unknown>): CommunityTemplateItem {
  const docType =
    raw.docType === 'excel' || raw.docType === 'ppt' ? raw.docType : 'word';
  const category = VALID_TEMPLATE_CATEGORIES.includes(raw.category as CommunityTemplateCategory)
    ? (raw.category as CommunityTemplateCategory)
    : 'office';
  return {
    id,
    authorId: String(raw.authorId || ''),
    authorName: String(raw.authorName || 'Thành viên VinaOffice'),
    authorPhoto: String(raw.authorPhoto || ''),
    title: String(raw.title || 'Mẫu tài liệu VinaOffice'),
    description: String(raw.description || ''),
    docType,
    category,
    tags: Array.isArray(raw.tags)
      ? (raw.tags as unknown[]).map((t) => String(t).slice(0, 32)).filter(Boolean).slice(0, 6)
      : [],
    payloadJson: String(raw.payloadJson || '{}'),
    cloneCount: typeof raw.cloneCount === 'number' ? raw.cloneCount : 0,
    likesCount: typeof raw.likesCount === 'number' ? raw.likesCount : 0,
    likedByUids: Array.isArray(raw.likedByUids) ? (raw.likedByUids as string[]).slice(0, 200) : [],
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeCommunityTemplates(
  onTemplates: (items: CommunityTemplateItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const q = query(collection(db, 'communityTemplates'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: CommunityTemplateItem[] = [];
      snap.forEach((d) => list.push(mapCommunityTemplate(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => b.createdAt - a.createdAt);
      onTemplates(list);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeCommunityTemplates error:', err);
    }
  );
}

export async function publishCommunityTemplate(
  user: User,
  input: {
    title: string;
    description: string;
    docType: 'word' | 'excel' | 'ppt';
    category: CommunityTemplateCategory;
    tags: string[];
    payloadJson: string;
  }
): Promise<CommunityTemplateItem> {
  const tid = sanitizeId(`ctpl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `communityTemplates/${tid}`;
  const cleanTags = input.tags
    .map((t) => t.trim().slice(0, 28))
    .filter(Boolean)
    .slice(0, 6);
  const safePayload = input.payloadJson.slice(0, 445_000);
  const payload = {
    authorId: sanitizeId(user.uid),
    authorName: clampString(user.displayName || user.email || 'Thành viên VinaOffice', 100),
    authorPhoto: (user.photoURL || '').slice(0, 500),
    title: clampString(input.title, 160, 'Mẫu tài liệu cộng đồng'),
    description: input.description.trim().slice(0, 600),
    docType: input.docType,
    category: VALID_TEMPLATE_CATEGORIES.includes(input.category) ? input.category : 'office',
    tags: cleanTags,
    payloadJson: safePayload.length >= 2 ? safePayload : '{}',
    cloneCount: 0,
    likesCount: 0,
    likedByUids: [] as string[],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'communityTemplates', tid), payload);
    return {
      id: tid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementCommunityTemplateClone(tpl: CommunityTemplateItem): Promise<void> {
  const safeId = sanitizeId(tpl.id);
  const path = `communityTemplates/${safeId}`;
  try {
    await updateDoc(doc(db, 'communityTemplates', safeId), {
      cloneCount: tpl.cloneCount + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    console.warn('incrementCommunityTemplateClone skipped:', path, error);
  }
}

export async function toggleLikeCommunityTemplate(
  user: User,
  tpl: CommunityTemplateItem
): Promise<void> {
  const safeId = sanitizeId(tpl.id);
  const path = `communityTemplates/${safeId}`;
  const already = tpl.likedByUids.includes(user.uid);
  if (!already && tpl.likedByUids.length >= 200) return;
  const nextUids = already
    ? tpl.likedByUids.filter((u) => u !== user.uid)
    : [...tpl.likedByUids, user.uid];
  const nextCount = already ? Math.max(0, tpl.likesCount - 1) : tpl.likesCount + 1;
  try {
    await updateDoc(doc(db, 'communityTemplates', safeId), {
      likesCount: nextCount,
      likedByUids: nextUids,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCommunityTemplate(templateId: string): Promise<void> {
  const safeId = sanitizeId(templateId);
  try {
    await deleteDoc(doc(db, 'communityTemplates', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `communityTemplates/${safeId}`);
  }
}

/* ============================================================================
 * VinaFlow Real-Time Cloud Sync (/approvalDossiers/{dossierId})
 * ========================================================================== */

export interface CloudApprovalDossierDoc {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  priority: 'normal' | 'urgent';
  deadline: string;
  status: 'pending' | 'approved' | 'rejected';
  payloadJson: string;
  createdAt: number;
  updatedAt: number;
}

export function subscribeApprovalDossiers(
  ownerUid: string,
  onChange: (items: CloudApprovalDossierDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(ownerUid);
  const q = query(
    collection(db, 'approvalDossiers'),
    where('ownerId', '==', safeUid),
    limit(60)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudApprovalDossierDoc[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        items.push({
          id: d.id,
          ownerId: String(raw.ownerId || ''),
          code: String(raw.code || ''),
          title: String(raw.title || ''),
          priority: raw.priority === 'urgent' ? 'urgent' : 'normal',
          deadline: String(raw.deadline || ''),
          status:
            raw.status === 'approved' || raw.status === 'rejected' ? raw.status : 'pending',
          payloadJson: String(raw.payloadJson || '{}'),
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onChange(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeApprovalDossiers error:', err);
    }
  );
}

export async function upsertApprovalDossierCloud(
  ownerUid: string,
  input: {
    id: string;
    code: string;
    title: string;
    priority: 'normal' | 'urgent';
    deadline: string;
    status: 'pending' | 'approved' | 'rejected';
    payloadJson: string;
  }
): Promise<void> {
  const safeId = sanitizeId(input.id);
  const path = `approvalDossiers/${safeId}`;
  const ref = doc(db, 'approvalDossiers', safeId);
  const safePayload = input.payloadJson.slice(0, 158_000);
  const common = {
    title: clampString(input.title, 200, 'Hồ sơ trình ký'),
    priority: input.priority === 'urgent' ? 'urgent' : 'normal',
    deadline: (input.deadline || '').slice(0, 32),
    status: input.status,
    payloadJson: safePayload.length >= 2 ? safePayload : '{}',
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ownerId: sanitizeId(ownerUid),
        code: clampString(input.code, 64, 'VF-001'),
        ...common,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteApprovalDossierCloud(dossierId: string): Promise<void> {
  const safeId = sanitizeId(dossierId);
  try {
    await deleteDoc(doc(db, 'approvalDossiers', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `approvalDossiers/${safeId}`);
  }
}

/* ============================================================================
 * VinaHub Real-Time Cloud Sync (/projectHubItems/{itemId})
 * ========================================================================== */

export interface CloudProjectHubDoc {
  id: string;
  ownerId: string;
  kind: 'project' | 'binding';
  title: string;
  status: 'active' | 'review' | 'completed';
  payloadJson: string;
  createdAt: number;
  updatedAt: number;
}

export function subscribeProjectHubItems(
  ownerUid: string,
  onChange: (items: CloudProjectHubDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(ownerUid);
  const q = query(
    collection(db, 'projectHubItems'),
    where('ownerId', '==', safeUid),
    limit(80)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudProjectHubDoc[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        items.push({
          id: d.id,
          ownerId: String(raw.ownerId || ''),
          kind: raw.kind === 'binding' ? 'binding' : 'project',
          title: String(raw.title || ''),
          status:
            raw.status === 'review' || raw.status === 'completed' ? raw.status : 'active',
          payloadJson: String(raw.payloadJson || '{}'),
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onChange(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeProjectHubItems error:', err);
    }
  );
}

export async function upsertProjectHubItemCloud(
  ownerUid: string,
  input: {
    id: string;
    kind: 'project' | 'binding';
    title: string;
    status: 'active' | 'review' | 'completed';
    payloadJson: string;
  }
): Promise<void> {
  const safeId = sanitizeId(input.id);
  const path = `projectHubItems/${safeId}`;
  const ref = doc(db, 'projectHubItems', safeId);
  const safePayload = input.payloadJson.slice(0, 118_000);
  const common = {
    title: clampString(input.title, 200, 'Dự án VinaHub'),
    status: input.status,
    payloadJson: safePayload.length >= 2 ? safePayload : '{}',
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ownerId: sanitizeId(ownerUid),
        kind: input.kind,
        ...common,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteProjectHubItemCloud(itemId: string): Promise<void> {
  const safeId = sanitizeId(itemId);
  try {
    await deleteDoc(doc(db, 'projectHubItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `projectHubItems/${safeId}`);
  }
}

/* ============================================================================
 * VinaData Real-Time Cloud Sync (/dataIntakeRecords/{recordId})
 * ========================================================================== */

export interface CloudDataIntakeDoc {
  id: string;
  ownerId: string;
  kind: 'invoice' | 'meeting';
  title: string;
  payloadJson: string;
  createdAt: number;
  updatedAt: number;
}

export function subscribeDataIntakeRecords(
  ownerUid: string,
  onChange: (items: CloudDataIntakeDoc[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(ownerUid);
  const q = query(
    collection(db, 'dataIntakeRecords'),
    where('ownerId', '==', safeUid),
    limit(120)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: CloudDataIntakeDoc[] = [];
      snap.forEach((d) => {
        const raw = d.data() as Record<string, unknown>;
        items.push({
          id: d.id,
          ownerId: String(raw.ownerId || ''),
          kind: raw.kind === 'meeting' ? 'meeting' : 'invoice',
          title: String(raw.title || ''),
          payloadJson: String(raw.payloadJson || '{}'),
          createdAt: toMillis(raw.createdAt),
          updatedAt: toMillis(raw.updatedAt),
        });
      });
      items.sort((a, b) => b.updatedAt - a.updatedAt);
      onChange(items);
    },
    (err) => {
      if (onError) onError(err);
      else console.warn('subscribeDataIntakeRecords error:', err);
    }
  );
}

export async function upsertDataIntakeRecordCloud(
  ownerUid: string,
  input: {
    id: string;
    kind: 'invoice' | 'meeting';
    title: string;
    payloadJson: string;
  }
): Promise<void> {
  const safeId = sanitizeId(input.id);
  const path = `dataIntakeRecords/${safeId}`;
  const ref = doc(db, 'dataIntakeRecords', safeId);
  const safePayload = input.payloadJson.slice(0, 118_000);
  const common = {
    title: clampString(input.title, 200, 'Bản ghi VinaData'),
    payloadJson: safePayload.length >= 2 ? safePayload : '{}',
    updatedAt: serverTimestamp(),
  };
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, common);
    } else {
      await setDoc(ref, {
        ownerId: sanitizeId(ownerUid),
        kind: input.kind,
        ...common,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteDataIntakeRecordCloud(recordId: string): Promise<void> {
  const safeId = sanitizeId(recordId);
  try {
    await deleteDoc(doc(db, 'dataIntakeRecords', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dataIntakeRecords/${safeId}`);
  }
}

/* ============================================================================
 * VinaLocket Live Photo Moments (/locketMoments/{momentId})
 * ========================================================================== */

const VALID_LOCKET_THEMES: LocketCaptionTheme[] = ['glass', 'sunset', 'neon', 'minimal'];
const VALID_LOCKET_AUDIENCES: LocketAudience[] = ['public', 'friends', 'private'];

function mapLocketMoment(id: string, raw: Record<string, unknown>): LocketMomentItem {
  const rc = (raw.reactionCounts && typeof raw.reactionCounts === 'object'
    ? (raw.reactionCounts as Record<string, unknown>)
    : {}) as Record<string, unknown>;
  const safeCount = (k: LocketReactionKey) => {
    const n = Number(rc[k]);
    return Number.isFinite(n) && n >= 0 ? Math.min(1_000_000, Math.round(n)) : 0;
  };
  return {
    id,
    authorId: String(raw.authorId || ''),
    authorName: String(raw.authorName || 'Thành viên'),
    authorPhoto: String(raw.authorPhoto || ''),
    imageDataUrl: String(raw.imageDataUrl || ''),
    caption: String(raw.caption || ''),
    captionTheme: VALID_LOCKET_THEMES.includes(raw.captionTheme as LocketCaptionTheme)
      ? (raw.captionTheme as LocketCaptionTheme)
      : 'glass',
    moodTag: String(raw.moodTag || ''),
    locationTag: String(raw.locationTag || ''),
    audience: VALID_LOCKET_AUDIENCES.includes(raw.audience as LocketAudience)
      ? (raw.audience as LocketAudience)
      : 'public',
    reactionCounts: {
      heart: safeCount('heart'),
      fire: safeCount('fire'),
      haha: safeCount('haha'),
      wow: safeCount('wow'),
      clap: safeCount('clap'),
    },
    reactedByUids: Array.isArray(raw.reactedByUids)
      ? (raw.reactedByUids as unknown[]).map((u) => String(u)).filter(Boolean).slice(0, 200)
      : [],
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeLocketMoments(
  currentUid: string,
  onMoments: (items: LocketMomentItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(currentUid);
  const sharedMap = new Map<string, LocketMomentItem>();
  const ownMap = new Map<string, LocketMomentItem>();

  const emit = () => {
    const merged = new Map<string, LocketMomentItem>();
    for (const [k, v] of sharedMap) merged.set(k, v);
    for (const [k, v] of ownMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
    onMoments(list);
  };

  const qShared = query(
    collection(db, 'locketMoments'),
    where('audience', 'in', ['public', 'friends']),
    limit(60)
  );
  const qOwn = query(
    collection(db, 'locketMoments'),
    where('authorId', '==', safeUid),
    limit(40)
  );

  const unsubShared = onSnapshot(
    qShared,
    (snap) => {
      sharedMap.clear();
      snap.forEach((d) => sharedMap.set(d.id, mapLocketMoment(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeLocketMoments shared error:', err))
  );

  const unsubOwn = onSnapshot(
    qOwn,
    (snap) => {
      ownMap.clear();
      snap.forEach((d) => ownMap.set(d.id, mapLocketMoment(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeLocketMoments own error:', err))
  );

  return () => {
    unsubShared();
    unsubOwn();
  };
}

export async function createLocketMoment(
  user: User,
  input: {
    imageDataUrl: string;
    caption?: string;
    captionTheme?: LocketCaptionTheme;
    moodTag?: string;
    locationTag?: string;
    audience?: LocketAudience;
  }
): Promise<LocketMomentItem> {
  const mid = sanitizeId(`lkt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `locketMoments/${mid}`;
  const cleanImg = (input.imageDataUrl || '').slice(0, 355_000);
  if (cleanImg.length < 10) {
    throw new Error('Ảnh VinaSnap chưa hợp lệ hoặc bị trống.');
  }
  const captionTheme: LocketCaptionTheme = VALID_LOCKET_THEMES.includes(input.captionTheme as LocketCaptionTheme)
    ? (input.captionTheme as LocketCaptionTheme)
    : 'glass';
  const audience: LocketAudience = VALID_LOCKET_AUDIENCES.includes(input.audience as LocketAudience)
    ? (input.audience as LocketAudience)
    : 'public';

  const payload = {
    authorId: sanitizeId(user.uid),
    authorName: clampString(user.displayName || user.email || 'Thành viên VinaOffice', 100),
    authorPhoto: (user.photoURL || '').slice(0, 500),
    imageDataUrl: cleanImg,
    caption: (input.caption || '').trim().slice(0, 160),
    captionTheme,
    moodTag: (input.moodTag || '').trim().slice(0, 48),
    locationTag: (input.locationTag || '').trim().slice(0, 80),
    audience,
    reactionCounts: {
      heart: 0,
      fire: 0,
      haha: 0,
      wow: 0,
      clap: 0,
    },
    reactedByUids: [] as string[],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'locketMoments', mid), payload);
    return {
      id: mid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function reactLocketMoment(
  moment: LocketMomentItem,
  uid: string,
  reactionKey: LocketReactionKey
): Promise<void> {
  const safeId = sanitizeId(moment.id);
  const safeUid = sanitizeId(uid);
  const path = `locketMoments/${safeId}`;
  const nextCounts: Record<LocketReactionKey, number> = {
    heart: Math.max(0, Math.min(1_000_000, moment.reactionCounts.heart || 0)),
    fire: Math.max(0, Math.min(1_000_000, moment.reactionCounts.fire || 0)),
    haha: Math.max(0, Math.min(1_000_000, moment.reactionCounts.haha || 0)),
    wow: Math.max(0, Math.min(1_000_000, moment.reactionCounts.wow || 0)),
    clap: Math.max(0, Math.min(1_000_000, moment.reactionCounts.clap || 0)),
  };
  nextCounts[reactionKey] = Math.min(1_000_000, nextCounts[reactionKey] + 1);

  const nextUids = moment.reactedByUids.includes(safeUid)
    ? moment.reactedByUids.slice(0, 200)
    : [...moment.reactedByUids, safeUid].slice(0, 200);

  try {
    await updateDoc(doc(db, 'locketMoments', safeId), {
      reactionCounts: nextCounts,
      reactedByUids: nextUids,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteLocketMoment(momentId: string): Promise<void> {
  const safeId = sanitizeId(momentId);
  try {
    await deleteDoc(doc(db, 'locketMoments', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `locketMoments/${safeId}`);
  }
}

/* ============================================================================
 * VinaSetlog Live Status, Mood & Activity Timeline (/statusLogs/{logId})
 * ========================================================================== */

const VALID_SETLOG_THEMES: StatusLogTheme[] = ['indigo', 'emerald', 'amber', 'rose', 'sky', 'violet'];

function mapStatusLog(id: string, raw: Record<string, unknown>): StatusLogItem {
  return {
    id,
    authorId: String(raw.authorId || ''),
    authorName: String(raw.authorName || 'Thành viên'),
    authorPhoto: String(raw.authorPhoto || ''),
    emoji: String(raw.emoji || '✨'),
    moodLabel: String(raw.moodLabel || 'Đang trực tuyến'),
    text: String(raw.text || ''),
    activityTag: String(raw.activityTag || ''),
    locationTag: String(raw.locationTag || ''),
    musicTag: String(raw.musicTag || ''),
    themeColor: VALID_SETLOG_THEMES.includes(raw.themeColor as StatusLogTheme)
      ? (raw.themeColor as StatusLogTheme)
      : 'indigo',
    audience: VALID_LOCKET_AUDIENCES.includes(raw.audience as LocketAudience)
      ? (raw.audience as LocketAudience)
      : 'public',
    expiresAt: typeof raw.expiresAt === 'number' ? raw.expiresAt : 0,
    cheersCount: typeof raw.cheersCount === 'number' ? Math.max(0, raw.cheersCount) : 0,
    cheeredByUids: Array.isArray(raw.cheeredByUids)
      ? (raw.cheeredByUids as unknown[]).map((u) => String(u)).filter(Boolean).slice(0, 200)
      : [],
    createdAt: toMillis(raw.createdAt),
    updatedAt: toMillis(raw.updatedAt),
  };
}

export function subscribeStatusLogs(
  currentUid: string,
  onLogs: (items: StatusLogItem[]) => void,
  onError?: (err: unknown) => void
): () => void {
  const safeUid = sanitizeId(currentUid);
  const sharedMap = new Map<string, StatusLogItem>();
  const ownMap = new Map<string, StatusLogItem>();

  const emit = () => {
    const merged = new Map<string, StatusLogItem>();
    for (const [k, v] of sharedMap) merged.set(k, v);
    for (const [k, v] of ownMap) merged.set(k, v);
    const list = Array.from(merged.values()).sort((a, b) => b.createdAt - a.createdAt);
    onLogs(list);
  };

  const qShared = query(
    collection(db, 'statusLogs'),
    where('audience', 'in', ['public', 'friends']),
    limit(60)
  );
  const qOwn = query(
    collection(db, 'statusLogs'),
    where('authorId', '==', safeUid),
    limit(40)
  );

  const unsubShared = onSnapshot(
    qShared,
    (snap) => {
      sharedMap.clear();
      snap.forEach((d) => sharedMap.set(d.id, mapStatusLog(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeStatusLogs shared error:', err))
  );

  const unsubOwn = onSnapshot(
    qOwn,
    (snap) => {
      ownMap.clear();
      snap.forEach((d) => ownMap.set(d.id, mapStatusLog(d.id, d.data() as Record<string, unknown>)));
      emit();
    },
    (err) => (onError ? onError(err) : console.warn('subscribeStatusLogs own error:', err))
  );

  return () => {
    unsubShared();
    unsubOwn();
  };
}

export async function createStatusLog(
  user: User,
  input: {
    emoji: string;
    moodLabel: string;
    text?: string;
    activityTag?: string;
    locationTag?: string;
    musicTag?: string;
    themeColor?: StatusLogTheme;
    audience?: LocketAudience;
    durationHours?: number; // 0 = pinned / no expiry
  }
): Promise<StatusLogItem> {
  const lid = sanitizeId(`slog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  const path = `statusLogs/${lid}`;
  const themeColor: StatusLogTheme = VALID_SETLOG_THEMES.includes(input.themeColor as StatusLogTheme)
    ? (input.themeColor as StatusLogTheme)
    : 'indigo';
  const audience: LocketAudience = VALID_LOCKET_AUDIENCES.includes(input.audience as LocketAudience)
    ? (input.audience as LocketAudience)
    : 'public';
  const hrs = typeof input.durationHours === 'number' && input.durationHours > 0 ? input.durationHours : 0;
  const expiresAt = hrs > 0 ? Date.now() + hrs * 3_600_000 : 0;

  const payload = {
    authorId: sanitizeId(user.uid),
    authorName: clampString(user.displayName || user.email || 'Thành viên VinaOffice', 100),
    authorPhoto: (user.photoURL || '').slice(0, 500),
    emoji: clampString(input.emoji, 16, '✨'),
    moodLabel: clampString(input.moodLabel, 48, 'Đang hoạt động'),
    text: (input.text || '').trim().slice(0, 200),
    activityTag: (input.activityTag || '').trim().slice(0, 64),
    locationTag: (input.locationTag || '').trim().slice(0, 80),
    musicTag: (input.musicTag || '').trim().slice(0, 100),
    themeColor,
    audience,
    expiresAt,
    cheersCount: 0,
    cheeredByUids: [] as string[],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'statusLogs', lid), payload);
    return {
      id: lid,
      ...payload,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function toggleCheerStatusLog(
  log: StatusLogItem,
  uid: string
): Promise<void> {
  const safeId = sanitizeId(log.id);
  const safeUid = sanitizeId(uid);
  const path = `statusLogs/${safeId}`;
  const already = log.cheeredByUids.includes(safeUid);
  if (!already && log.cheeredByUids.length >= 200) return;
  const nextUids = already
    ? log.cheeredByUids.filter((u) => u !== safeUid)
    : [...log.cheeredByUids, safeUid];
  const nextCount = already ? Math.max(0, log.cheersCount - 1) : log.cheersCount + 1;
  try {
    await updateDoc(doc(db, 'statusLogs', safeId), {
      cheersCount: nextCount,
      cheeredByUids: nextUids,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStatusLog(logId: string): Promise<void> {
  const safeId = sanitizeId(logId);
  try {
    await deleteDoc(doc(db, 'statusLogs', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `statusLogs/${safeId}`);
  }
}




