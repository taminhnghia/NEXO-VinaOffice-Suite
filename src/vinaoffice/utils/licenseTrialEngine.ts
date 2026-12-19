import type { UserAccountProfile, UserRolePreset } from '../types';

export const LOCAL_TRIAL_DAYS = 30;
const LOCAL_TRIAL_KEY = 'vinaoffice_local_trial_v1';
const ROLE_PRESET_KEY = 'vinaoffice_role_preset_v1';
const PINNED_TOOLS_KEY = 'vinaoffice_pinned_tools_v1';
const QUICK_TOUR_DONE_KEY = 'vinaoffice_quick_tour_done_v1';

export interface LocalTrialRecord {
  startedAt: number;
  expiresAt: number;
}

export interface EffectiveLicenseStatus {
  mode: 'admin' | 'paid_active' | 'free_account' | 'local_trial' | 'expired_plan' | 'expired_local';
  isExpired: boolean;
  shouldRemind: boolean;
  daysRemaining: number;
  expiresAt: number;
  labelVi: string;
  labelEn: string;
}

export function getOrInitLocalTrial(): LocalTrialRecord {
  const now = Date.now();
  const defaultExp = now + LOCAL_TRIAL_DAYS * 86_400_000;
  try {
    const raw = localStorage.getItem(LOCAL_TRIAL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalTrialRecord>;
      if (
        typeof parsed.startedAt === 'number' &&
        typeof parsed.expiresAt === 'number' &&
        parsed.startedAt > 1_600_000_000_000 &&
        parsed.expiresAt >= parsed.startedAt
      ) {
        return { startedAt: parsed.startedAt, expiresAt: parsed.expiresAt };
      }
    }
    const created: LocalTrialRecord = { startedAt: now, expiresAt: defaultExp };
    localStorage.setItem(LOCAL_TRIAL_KEY, JSON.stringify(created));
    return created;
  } catch {
    return { startedAt: now, expiresAt: defaultExp };
  }
}

export function getEffectiveLicenseStatus(
  userProfile: UserAccountProfile | null,
  isSignedIn: boolean,
  isAdmin: boolean
): EffectiveLicenseStatus {
  const now = Date.now();

  if (isAdmin) {
    return {
      mode: 'admin',
      isExpired: false,
      shouldRemind: false,
      daysRemaining: 9999,
      expiresAt: 0,
      labelVi: 'Quản trị viên Hệ thống (Không giới hạn)',
      labelEn: 'System Administrator (Unlimited)',
    };
  }

  if (isSignedIn && userProfile) {
    const exp = userProfile.planExpiresAt || 0;
    const reminderDays = userProfile.expiryReminderDays || 7;
    if (exp > 0) {
      const diffMs = exp - now;
      const daysRemaining = Math.ceil(diffMs / 86_400_000);
      if (diffMs <= 0) {
        return {
          mode: 'expired_plan',
          isExpired: true,
          shouldRemind: true,
          daysRemaining: 0,
          expiresAt: exp,
          labelVi: 'Gói phần mềm đã hết hạn sử dụng — Vui lòng gia hạn',
          labelEn: 'Subscription expired — Please renew',
        };
      }
      return {
        mode: 'paid_active',
        isExpired: false,
        shouldRemind: daysRemaining <= reminderDays,
        daysRemaining,
        expiresAt: exp,
        labelVi: `Gói thành viên còn ${daysRemaining} ngày sử dụng`,
        labelEn: `Membership valid for ${daysRemaining} more days`,
      };
    }

    return {
      mode: 'free_account',
      isExpired: false,
      shouldRemind: false,
      daysRemaining: 999,
      expiresAt: 0,
      labelVi: 'Tài khoản Google Cloud · Miễn phí HS-SV / Cá nhân',
      labelEn: 'Google Cloud Account · Free Tier',
    };
  }

  // Local / Guest mode: 30-day automatic local trial
  const trial = getOrInitLocalTrial();
  const diffMs = trial.expiresAt - now;
  const daysRemaining = Math.ceil(diffMs / 86_400_000);

  if (diffMs <= 0) {
    return {
      mode: 'expired_local',
      isExpired: true,
      shouldRemind: true,
      daysRemaining: 0,
      expiresAt: trial.expiresAt,
      labelVi: 'Đã hết 30 ngày dùng thử Local — Vui lòng đăng nhập hoặc gia hạn',
      labelEn: '30-day Local Trial ended — Sign in or renew',
    };
  }

  return {
    mode: 'local_trial',
    isExpired: false,
    shouldRemind: daysRemaining <= 7,
    daysRemaining,
    expiresAt: trial.expiresAt,
    labelVi: `Dùng thử Local miễn phí: còn ${daysRemaining}/30 ngày`,
    labelEn: `Free Local Trial: ${daysRemaining}/30 days left`,
  };
}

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
  const daysLeft = Math.ceil(diffMs / 86_400_000);
  return {
    hasExpiry: true,
    daysLeft,
    isExpired: diffMs <= 0,
    isExpiringSoon: diffMs > 0 && daysLeft <= reminderDays,
    reminderDays,
  };
}

// ============================================================================
// Shareable Deep-Link URL Helpers for EVERY Module, Tab & Utility
// ============================================================================

export interface DeepLinkTarget {
  section: string;
  tab?: string;
  tool?: string;
  post?: string;
  doc?: string;
}

export function buildToolShareUrl(target: DeepLinkTarget): string {
  const origin =
    typeof window !== 'undefined' && window.location.origin
      ? window.location.origin
      : 'https://www.vinaoffice.asia';
  const url = new URL(origin + (typeof window !== 'undefined' ? window.location.pathname : '/'));
  url.searchParams.set('section', target.section);
  if (target.tab) url.searchParams.set('tab', target.tab);
  if (target.tool) url.searchParams.set('tool', target.tool);
  if (target.post) url.searchParams.set('post', target.post);
  if (target.doc) url.searchParams.set('doc', target.doc);
  return url.toString();
}

export async function copyTextReliably(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Clipboard API may be blocked in sandboxed iframes — fall through to execCommand fallback
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export async function copyToolShareUrl(target: DeepLinkTarget): Promise<string> {
  const link = buildToolShareUrl(target);
  await copyTextReliably(link);
  return link;
}

export function parseDeepLinkFromLocation(): DeepLinkTarget | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const section = params.get('section')?.trim() || '';
  const tab = params.get('tab')?.trim() || undefined;
  const tool = params.get('tool')?.trim() || undefined;
  const post = params.get('post')?.trim() || undefined;
  const doc = params.get('doc')?.trim() || undefined;
  if (!section && !tool && !post && !doc) return null;
  return {
    section: section || (tool ? 'utilities' : post ? 'vinabook' : 'hub'),
    tab,
    tool,
    post,
    doc,
  };
}

export function syncBrowserUrl(target: DeepLinkTarget | null): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete('section');
    url.searchParams.delete('tab');
    url.searchParams.delete('tool');
    url.searchParams.delete('post');
    if (target && target.section && target.section !== 'hub') {
      url.searchParams.set('section', target.section);
      if (target.tab) url.searchParams.set('tab', target.tab);
      if (target.tool) url.searchParams.set('tool', target.tool);
      if (target.post) url.searchParams.set('post', target.post);
    }
    window.history.replaceState({}, '', url.toString());
  } catch {
    // ignore history error inside restricted iframe
  }
}

// ============================================================================
// Role Preset, Top-5 Pinned Favorite Utilities & 3-Step Quick Tour
// ============================================================================

export function getSavedRolePreset(): UserRolePreset {
  try {
    const v = localStorage.getItem(ROLE_PRESET_KEY);
    if (v === 'student' || v === 'office' || v === 'accounting' || v === 'sales' || v === 'manager') return v;
  } catch {
    // ignore
  }
  return 'office';
}

export function setSavedRolePreset(role: UserRolePreset): void {
  try {
    localStorage.setItem(ROLE_PRESET_KEY, role);
  } catch {
    // ignore
  }
}

export const DEFAULT_PINNED_UTILITIES = [
  'vina_invoice',
  'batch_stamp_seal',
  'client_esign_portal',
  'vn_calculators',
  'student_study',
];

export function getPinnedUtilityIds(): string[] {
  try {
    const raw = localStorage.getItem(PINNED_TOOLS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return arr.filter((x): x is string => typeof x === 'string').slice(0, 5);
      }
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_PINNED_UTILITIES];
}

export function togglePinnedUtilityId(toolId: string): { list: string[]; pinned: boolean; limitReached?: boolean } {
  const current = getPinnedUtilityIds();
  if (current.includes(toolId)) {
    const next = current.filter((id) => id !== toolId);
    try {
      localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    return { list: next, pinned: false };
  }
  if (current.length >= 5) {
    return { list: current, pinned: false, limitReached: true };
  }
  const next = [...current, toolId];
  try {
    localStorage.setItem(PINNED_TOOLS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return { list: next, pinned: true };
}

export function isQuickTourDone(): boolean {
  try {
    return localStorage.getItem(QUICK_TOUR_DONE_KEY) === '1';
  } catch {
    return true;
  }
}

export function markQuickTourDone(): void {
  try {
    localStorage.setItem(QUICK_TOUR_DONE_KEY, '1');
  } catch {
    // ignore
  }
}
