import type { MemberSessionUser } from '../types';
import { auth } from '../firebase';
import { getActiveDemoRoleId } from './erpRbacContext';
import { isDemoMode } from './workspaceMode';

// Session tokens are held strictly in JavaScript memory (never in localStorage/sessionStorage).
let memberToken: string | null = null;
let bridgeManagerToken: string | null = null;
let currentMemberUser: MemberSessionUser | null = null;
let pendingBridgePromise: Promise<boolean> | null = null;
let activeOrgScope: { tenantId?: string; companyId?: string; branchId?: string } = {};

const workspaceRefreshListeners = new Set<() => void>();
const orgContextResetListeners = new Set<() => void>();

export function getActiveOrgContext() {
  return { ...activeOrgScope };
}

export function setActiveOrgContext(next: { tenantId?: string; companyId?: string; branchId?: string }): void {
  const changed =
    next.tenantId !== activeOrgScope.tenantId ||
    next.companyId !== activeOrgScope.companyId ||
    next.branchId !== activeOrgScope.branchId;
  activeOrgScope = { ...next };
  if (changed) {
    for (const fn of orgContextResetListeners) {
      try { fn(); } catch { /* ignore listener error */ }
    }
  }
}

export function onOrgContextReset(listener: () => void): () => void {
  orgContextResetListeners.add(listener);
  return () => orgContextResetListeners.delete(listener);
}

export function getMemberToken(): string | null {
  return memberToken || bridgeManagerToken;
}

export function isMemberOnlyMode(): boolean {
  return Boolean(memberToken);
}

export function getActiveMemberUser(): MemberSessionUser | null {
  return currentMemberUser;
}

export function setMemberSession(token: string, member: MemberSessionUser): void {
  memberToken = token;
  bridgeManagerToken = null;
  currentMemberUser = member;
}

export function updateActiveMemberUser(partial: Partial<MemberSessionUser>): void {
  if (!currentMemberUser) return;
  currentMemberUser = { ...currentMemberUser, ...partial };
}

export function setBridgeManagerToken(token: string | null): void {
  bridgeManagerToken = token;
}

export async function bridgeFirebaseManagerToken(idToken: string): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/firebase-bridge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    const ct = res.headers.get('content-type') || '';
    if (!res.ok || !ct.includes('application/json')) {
      bridgeManagerToken = null;
      return false;
    }
    const data = (await res.json()) as { token?: string };
    if (data.token) {
      bridgeManagerToken = data.token;
      return true;
    }
    return false;
  } catch {
    bridgeManagerToken = null;
    return false;
  }
}

async function ensureFirebaseBridgeToken(forceRefresh = false): Promise<boolean> {
  if (isMemberOnlyMode()) return true;
  if (!forceRefresh && bridgeManagerToken) return true;
  const fbUser = auth.currentUser;
  if (!fbUser) return false;

  if (!pendingBridgePromise || forceRefresh) {
    pendingBridgePromise = fbUser
      .getIdToken(forceRefresh)
      .then((idToken) => bridgeFirebaseManagerToken(idToken))
      .catch(() => false)
      .finally(() => {
        pendingBridgePromise = null;
      });
  }
  return pendingBridgePromise;
}

export async function clearMemberSession(): Promise<void> {
  const tokenToRevoke = memberToken || bridgeManagerToken;
  memberToken = null;
  bridgeManagerToken = null;
  currentMemberUser = null;
  setActiveOrgContext({});
  if (tokenToRevoke) {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokenToRevoke}` },
      });
    } catch {
      // ignore network errors on logout
    }
  }
}

export async function memberAuthFetch(input: string, init: RequestInit = {}): Promise<Response> {
  if (!getMemberToken() && auth.currentUser) {
    await ensureFirebaseBridgeToken(false);
  }

  const runFetch = () => {
    const token = getMemberToken();
    const headers = new Headers(init.headers || {});
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
    const demoRole = getActiveDemoRoleId();
    if (demoRole && !headers.has('X-Erp-Active-Role')) {
      headers.set('X-Erp-Active-Role', demoRole);
    }
    if (isDemoMode() && !headers.has('X-Nexo-Workspace-Mode')) {
      headers.set('X-Nexo-Workspace-Mode', 'demo');
    }
    if (activeOrgScope.tenantId && !headers.has('X-Tenant-Id')) {
      headers.set('X-Tenant-Id', activeOrgScope.tenantId);
    }
    if (activeOrgScope.companyId && !headers.has('X-Company-Id')) {
      headers.set('X-Company-Id', activeOrgScope.companyId);
    }
    if (activeOrgScope.branchId && !headers.has('X-Branch-Id')) {
      headers.set('X-Branch-Id', activeOrgScope.branchId);
    }
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, { ...init, headers });
  };

  let res = await runFetch();
  if (res.status === 401 && !isMemberOnlyMode() && auth.currentUser) {
    const refreshed = await ensureFirebaseBridgeToken(true);
    if (refreshed) {
      res = await runFetch();
    }
  }
  return res;
}

export function notifyWorkspaceCrmChanged(): void {
  workspaceRefreshListeners.forEach((fn) => {
    try {
      fn();
    } catch {
      // ignore listener errors
    }
  });
}

export function subscribeWorkspaceCrmRefresh(listener: () => void): () => void {
  workspaceRefreshListeners.add(listener);
  return () => {
    workspaceRefreshListeners.delete(listener);
  };
}
