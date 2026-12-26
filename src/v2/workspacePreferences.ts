import { useEffect } from 'react';
import type { ErpSubModuleId } from '../types/erpTypes';
import {
  V2_CATEGORIES,
  V2_ROLE_PRESETS,
  findEquivalentV2RouteForV1,
  getSubModuleById,
  type V2CategoryId,
  type V2LegacyTabId,
  type V2RolePresetId,
} from './moduleRegistry';

export type UiInterfaceVersion = 'v1' | 'v2';
export type V2DisplayMode = 'showcase' | 'list' | 'workspace';
export type V2ComplexityMode = 'simple' | 'advanced';
export type V2DensityMode = 'compact' | 'comfortable';

export interface V2RecentRecord {
  id: string;
  label: string;
  subtitle: string;
  kind: 'customer' | 'order' | 'product' | 'task';
  route: string;
  openedAt: string;
}

export interface V2TodayWidgetConfig {
  kpis: boolean;
  tasks: boolean;
  approvals: boolean;
  alerts: boolean;
  favorites: boolean;
  activity: boolean;
  quickActions: boolean;
}

export interface V2UserPreferences {
  preferredUi: UiInterfaceVersion;
  displayMode: V2DisplayMode;
  complexityMode: V2ComplexityMode;
  density: V2DensityMode;
  rolePresetId: V2RolePresetId;
  categoryOrder: V2CategoryId[];
  favoriteCategories: V2CategoryId[];
  favoriteSubModules: string[];
  recentSubModules: string[];
  recentSearches: string[];
  recentRecords: V2RecentRecord[];
  sidebarCollapsed: boolean;
  widgets: V2TodayWidgetConfig;
}

const PREFS_KEY_PREFIX = 'nexo_v2_prefs_';
const GLOBAL_UI_PREF_KEY = 'nexo_preferred_ui_version';

export const DEFAULT_TODAY_WIDGETS: V2TodayWidgetConfig = {
  kpis: true,
  tasks: true,
  approvals: true,
  alerts: true,
  favorites: true,
  activity: true,
  quickActions: true,
};

export function createDefaultV2Preferences(rolePresetId: V2RolePresetId = 'owner'): V2UserPreferences {
  const preset = V2_ROLE_PRESETS.find((r) => r.id === rolePresetId) ?? V2_ROLE_PRESETS[0];
  return {
    preferredUi: 'v1',
    displayMode: 'showcase',
    complexityMode: preset.defaultMode,
    density: 'comfortable',
    rolePresetId: preset.id,
    categoryOrder: [...preset.defaultCategories],
    favoriteCategories: preset.defaultCategories.slice(0, 6),
    favoriteSubModules: [...preset.defaultFavorites],
    recentSubModules: [],
    recentSearches: [],
    recentRecords: [],
    sidebarCollapsed: false,
    widgets: { ...DEFAULT_TODAY_WIDGETS },
  };
}

export function normalizeVi(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim();
}

export function loadV2Preferences(uid?: string | null): V2UserPreferences {
  const fallback = createDefaultV2Preferences('owner');
  if (typeof window === 'undefined') return fallback;
  try {
    const key = `${PREFS_KEY_PREFIX}${uid || 'default'}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      const globalUi = window.localStorage.getItem(GLOBAL_UI_PREF_KEY);
      if (globalUi === 'v2' || globalUi === 'v1') {
        fallback.preferredUi = globalUi;
      }
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<V2UserPreferences>;
    const validCatIds = new Set(V2_CATEGORIES.map((c) => c.id));
    const savedOrder = Array.isArray(parsed.categoryOrder)
      ? parsed.categoryOrder.filter((id): id is V2CategoryId => validCatIds.has(id))
      : [];
    const missing = V2_CATEGORIES.map((c) => c.id).filter((id) => !savedOrder.includes(id));

    return {
      ...fallback,
      ...parsed,
      preferredUi: parsed.preferredUi === 'v2' ? 'v2' : 'v1',
      displayMode:
        parsed.displayMode === 'list' || parsed.displayMode === 'workspace'
          ? parsed.displayMode
          : 'showcase',
      complexityMode: parsed.complexityMode === 'simple' ? 'simple' : 'advanced',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      categoryOrder: [...savedOrder, ...missing],
      favoriteCategories: Array.isArray(parsed.favoriteCategories)
        ? parsed.favoriteCategories.filter((id): id is V2CategoryId => validCatIds.has(id))
        : fallback.favoriteCategories,
      favoriteSubModules: Array.isArray(parsed.favoriteSubModules)
        ? parsed.favoriteSubModules.filter((id) => Boolean(getSubModuleById(id)))
        : fallback.favoriteSubModules,
      recentSubModules: Array.isArray(parsed.recentSubModules)
        ? parsed.recentSubModules.slice(0, 12)
        : [],
      recentSearches: Array.isArray(parsed.recentSearches)
        ? parsed.recentSearches.slice(0, 10)
        : [],
      recentRecords: Array.isArray(parsed.recentRecords)
        ? parsed.recentRecords.slice(0, 12)
        : [],
      sidebarCollapsed: Boolean(parsed.sidebarCollapsed),
      widgets: {
        ...DEFAULT_TODAY_WIDGETS,
        ...(parsed.widgets || {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveV2Preferences(uid: string | null | undefined, prefs: V2UserPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    const key = `${PREFS_KEY_PREFIX}${uid || 'default'}`;
    window.localStorage.setItem(key, JSON.stringify(prefs));
    window.localStorage.setItem(GLOBAL_UI_PREF_KEY, prefs.preferredUi);
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function getPreferredUiVersion(): UiInterfaceVersion {
  if (typeof window === 'undefined') return 'v1';
  try {
    return window.localStorage.getItem(GLOBAL_UI_PREF_KEY) === 'v2' ? 'v2' : 'v1';
  } catch {
    return 'v1';
  }
}

/**
 * Fetch cross-device workspace preferences from the authenticated server API (MEGA 1040).
 * Falls back cleanly to localStorage if unauthenticated or offline.
 */
export async function syncV2PreferencesFromServer(
  uid: string | null | undefined,
  authFetch: (input: string, init?: RequestInit) => Promise<Response>
): Promise<V2UserPreferences | null> {
  if (typeof window === 'undefined') return null;
  try {
    const res = await authFetch('/api/v2/workspace/preferences', { method: 'GET' });
    if (!res.ok) return null;
    const data = (await res.json()) as { ok?: boolean; preferences?: Partial<V2UserPreferences> | null };
    if (!data?.ok || !data.preferences) return null;
    const current = loadV2Preferences(uid);
    const validCatIds = new Set(V2_CATEGORIES.map((c) => c.id));
    const remote = data.preferences;
    const merged: V2UserPreferences = {
      ...current,
      preferredUi: remote.preferredUi === 'v1' ? 'v1' : 'v2',
      displayMode:
        remote.displayMode === 'list' || remote.displayMode === 'workspace' ? remote.displayMode : current.displayMode,
      complexityMode: remote.complexityMode === 'simple' ? 'simple' : 'advanced',
      density: remote.density === 'compact' ? 'compact' : 'comfortable',
      rolePresetId:
        V2_ROLE_PRESETS.some((r) => r.id === remote.rolePresetId)
          ? (remote.rolePresetId as V2RolePresetId)
          : current.rolePresetId,
      categoryOrder:
        Array.isArray(remote.categoryOrder) && remote.categoryOrder.length > 0
          ? Array.from(
              new Set([
                ...remote.categoryOrder.filter((id): id is V2CategoryId => validCatIds.has(id)),
                ...V2_CATEGORIES.map((c) => c.id),
              ])
            )
          : current.categoryOrder,
      favoriteCategories: Array.isArray(remote.favoriteCategories)
        ? remote.favoriteCategories.filter((id): id is V2CategoryId => validCatIds.has(id))
        : current.favoriteCategories,
      favoriteSubModules: Array.isArray(remote.favoriteSubModules)
        ? remote.favoriteSubModules.filter((id) => Boolean(getSubModuleById(id)))
        : current.favoriteSubModules,
      recentSubModules: Array.isArray(remote.recentSubModules)
        ? remote.recentSubModules.slice(0, 12)
        : current.recentSubModules,
      recentSearches: Array.isArray(remote.recentSearches)
        ? remote.recentSearches.slice(0, 10)
        : current.recentSearches,
      sidebarCollapsed: typeof remote.sidebarCollapsed === 'boolean' ? remote.sidebarCollapsed : current.sidebarCollapsed,
      widgets: {
        ...current.widgets,
        ...(remote.widgets || {}),
      },
    };
    saveV2Preferences(uid, merged);
    return merged;
  } catch {
    return null;
  }
}

export async function pushV2PreferencesToServer(
  prefs: V2UserPreferences,
  authFetch: (input: string, init?: RequestInit) => Promise<Response>
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  try {
    const res = await authFetch('/api/v2/workspace/preferences', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        preferredUi: prefs.preferredUi,
        displayMode: prefs.displayMode,
        complexityMode: prefs.complexityMode,
        density: prefs.density,
        rolePresetId: prefs.rolePresetId,
        categoryOrder: prefs.categoryOrder,
        favoriteCategories: prefs.favoriteCategories,
        favoriteSubModules: prefs.favoriteSubModules,
        recentSubModules: prefs.recentSubModules,
        recentSearches: prefs.recentSearches,
        sidebarCollapsed: prefs.sidebarCollapsed,
        widgets: prefs.widgets,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface ParsedV2Route {
  surface: 'v2' | 'v1' | 'root';
  categoryId: V2CategoryId | null;
  subModuleId: string | null;
  recordId: string | null;
}

export function parseAppRoute(pathname: string): ParsedV2Route {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/v1' || clean.startsWith('/v1/')) {
    return { surface: 'v1', categoryId: null, subModuleId: null, recordId: null };
  }
  if (clean === '/v2' || clean.startsWith('/v2/')) {
    const parts = clean.split('/').filter(Boolean); // ['v2', category?, sub?, record?]
    const rawCat = parts[1] || null;
    const validCat = V2_CATEGORIES.find((c) => c.id === rawCat)?.id ?? null;
    const rawSub = parts[2] || null;
    const rawRecord = parts[3] ? decodeURIComponent(parts[3]) : null;
    return {
      surface: 'v2',
      categoryId: validCat,
      subModuleId: rawSub,
      recordId: rawRecord,
    };
  }
  return { surface: 'root', categoryId: null, subModuleId: null, recordId: null };
}

export function buildV2Url(
  categoryId?: V2CategoryId | null,
  subModuleId?: string | null,
  recordId?: string | null
): string {
  const search = typeof window !== 'undefined' ? window.location.search : '';
  const path = !categoryId
    ? '/v2'
    : !subModuleId
      ? `/v2/${categoryId}`
      : !recordId
        ? `/v2/${categoryId}/${subModuleId}`
        : `/v2/${categoryId}/${subModuleId}/${encodeURIComponent(recordId)}`;
  return `${path}${search}`;
}

export function buildV1UrlFromCurrent(preserveQuery = true): string {
  if (typeof window === 'undefined') return '/v1';
  const params = new URLSearchParams(preserveQuery ? window.location.search : '');
  params.set('app', '1');
  const qs = params.toString();
  return `/v1${qs ? `?${qs}` : ''}`;
}

export function buildV2UrlFromV1Context(
  activeTab: V2LegacyTabId,
  erpSubModule?: ErpSubModuleId
): string {
  const basePath = findEquivalentV2RouteForV1(activeTab, erpSubModule);
  if (typeof window === 'undefined') return basePath;
  const params = new URLSearchParams(window.location.search);
  params.delete('app');
  params.delete('landing');
  params.delete('product');
  const qs = params.toString();
  return `${basePath}${qs ? `?${qs}` : ''}`;
}

// --- Unsaved Changes Guard Registry ---
type UnsavedCheckFn = () => boolean;
const unsavedChecks = new Set<UnsavedCheckFn>();

export function registerUnsavedChangesCheck(fn: UnsavedCheckFn): () => void {
  unsavedChecks.add(fn);
  return () => {
    unsavedChecks.delete(fn);
  };
}

export function hasUnsavedChanges(): boolean {
  for (const fn of unsavedChecks) {
    try {
      if (fn()) return true;
    } catch {
      // ignore faulty guard
    }
  }
  return false;
}

export function useUnsavedChangesGuard(isDirty: boolean): void {
  useEffect(() => {
    if (!isDirty) return;
    const unregister = registerUnsavedChangesCheck(() => true);
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      unregister();
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, [isDirty]);
}
