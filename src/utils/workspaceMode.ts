export type WorkspaceMode = 'production' | 'demo';

const SESSION_MODE_KEY = 'nexo_workspace_mode_v1';

function detectInitialMode(): WorkspaceMode {
  if (typeof window === 'undefined') return 'production';
  try {
    const pathname = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const queryMode = (params.get('mode') || '').trim().toLowerCase();

    if (queryMode === 'production' || queryMode === 'prod') {
      window.sessionStorage.removeItem(SESSION_MODE_KEY);
      // Clean ?mode=production from URL without reloading
      params.delete('mode');
      const nextSearch = params.toString();
      const cleanUrl = `${pathname === '/demo' || pathname.startsWith('/demo/') ? '/' : window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', cleanUrl);
      return 'production';
    }

    if (
      pathname === '/demo' ||
      pathname.startsWith('/demo/') ||
      queryMode === 'demo'
    ) {
      window.sessionStorage.setItem(SESSION_MODE_KEY, 'demo');
      return 'demo';
    }

    if (window.sessionStorage.getItem(SESSION_MODE_KEY) === 'demo') {
      return 'demo';
    }
  } catch {
    // ignore storage errors in restricted iframes
  }
  return 'production';
}

let activeWorkspaceMode: WorkspaceMode = detectInitialMode();

export function getWorkspaceMode(): WorkspaceMode {
  return activeWorkspaceMode;
}

export function isDemoMode(): boolean {
  return activeWorkspaceMode === 'demo';
}

export function getDemoShareUrl(): string {
  if (typeof window === 'undefined') return '/demo';
  return `${window.location.origin}/demo`;
}

export function getProductionShareUrl(): string {
  if (typeof window === 'undefined') return '/';
  return `${window.location.origin}/`;
}

export function enterDemoMode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(SESSION_MODE_KEY, 'demo');
  } catch {
    // ignore
  }
  activeWorkspaceMode = 'demo';
  window.location.assign('/demo');
}

export function exitDemoMode(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(SESSION_MODE_KEY);
  } catch {
    // ignore
  }
  activeWorkspaceMode = 'production';
  window.location.assign('/?mode=production');
}

export function installWorkspaceModeFetchInterceptor(): void {
  if (typeof window === 'undefined') return;
  const win = window as unknown as { __nexoWorkspaceFetchPatched?: boolean };
  if (win.__nexoWorkspaceFetchPatched) return;
  win.__nexoWorkspaceFetchPatched = true;

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (!isDemoMode()) {
      return originalFetch(input, init);
    }
    const urlStr =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;

    const isSameOriginApi =
      urlStr.startsWith('/api/') ||
      urlStr.startsWith(`${window.location.origin}/api/`);

    if (!isSameOriginApi) {
      return originalFetch(input, init);
    }

    const baseHeaders =
      init?.headers ??
      (typeof input !== 'string' && !(input instanceof URL) ? input.headers : undefined);
    const headers = new Headers(baseHeaders);
    if (!headers.has('X-Nexo-Workspace-Mode')) {
      headers.set('X-Nexo-Workspace-Mode', 'demo');
    }
    return originalFetch(input, { ...init, headers });
  };
}
