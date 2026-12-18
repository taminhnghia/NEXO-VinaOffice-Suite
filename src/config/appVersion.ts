import versionManifest from '../../version.json';

export interface AppReleaseHistoryEntry {
  version: string;
  date: string;
  title: string;
  highlights: string[];
}

export interface AppVersionManifest {
  appName: string;
  version: string;
  buildNumber: number;
  releaseDate: string;
  channel: string;
  appUrl: string;
  githubRepo: string;
  commitSha: string;
  releaseUrl: string;
  history: AppReleaseHistoryEntry[];
}

export interface RemoteVersionCheckResult {
  checkedAt: string;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  source: 'server' | 'github' | 'static' | 'local';
  releaseDate?: string;
  releaseUrl?: string;
  releaseTitle?: string;
  notes?: string[];
  commitSha?: string;
  githubRepo?: string;
  assets?: Array<{ name: string; url: string; sizeBytes?: number }>;
}

export const APP_VERSION_INFO: AppVersionManifest = versionManifest as AppVersionManifest;

/**
 * Compare two semantic versions (e.g. "2.7.0" vs "2.8.1").
 * Returns > 0 if a > b, < 0 if a < b, 0 if equal.
 */
export function compareSemver(a: string, b: string): number {
  const clean = (v: string) =>
    String(v || '0.0.0')
      .trim()
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((part) => Number.parseInt(part, 10) || 0);
  const pa = clean(a);
  const pb = clean(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da !== db) return da - db;
  }
  return 0;
}

/**
 * Check for a newer version from:
 * 1) Live backend `/api/version` (instant detection after GitHub deploy)
 * 2) Static `/version.json` (cache-busted)
 * 3) Optional GitHub Releases API when `githubRepo` is configured
 */
export async function checkRemoteVersionUpdate(
  explicitGithubRepo?: string
): Promise<RemoteVersionCheckResult> {
  const checkedAt = new Date().toISOString();
  const currentVersion = APP_VERSION_INFO.version;
  let best: RemoteVersionCheckResult = {
    checkedAt,
    currentVersion,
    latestVersion: currentVersion,
    hasUpdate: false,
    source: 'local',
    releaseDate: APP_VERSION_INFO.releaseDate,
    releaseUrl: APP_VERSION_INFO.releaseUrl,
    commitSha: APP_VERSION_INFO.commitSha,
    githubRepo: explicitGithubRepo || APP_VERSION_INFO.githubRepo,
  };

  let detectedRepo = (explicitGithubRepo || APP_VERSION_INFO.githubRepo || '').trim();

  // 1. Live server `/api/version`
  try {
    const res = await fetch(`/api/version?t=${Date.now()}`, { cache: 'no-store' });
    if (res.ok) {
      const data = (await res.json()) as Partial<AppVersionManifest>;
      if (data.githubRepo && !detectedRepo) detectedRepo = data.githubRepo.trim();
      if (data.version && compareSemver(data.version, best.latestVersion) >= 0) {
        const isNewer = compareSemver(data.version, currentVersion) > 0;
        const topHist = Array.isArray(data.history) ? data.history[0] : undefined;
        best = {
          checkedAt,
          currentVersion,
          latestVersion: data.version,
          hasUpdate: isNewer,
          source: 'server',
          releaseDate: data.releaseDate || best.releaseDate,
          releaseUrl: data.releaseUrl || best.releaseUrl,
          releaseTitle: topHist?.title,
          notes: topHist?.highlights,
          commitSha: data.commitSha || best.commitSha,
          githubRepo: detectedRepo,
        };
      }
    }
  } catch {
    // Fallback to static /version.json
  }

  // 2. Cache-busted static `/version.json`
  if (best.source === 'local') {
    try {
      const res = await fetch(`/version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (res.ok) {
        const data = (await res.json()) as Partial<AppVersionManifest>;
        if (data.githubRepo && !detectedRepo) detectedRepo = data.githubRepo.trim();
        if (data.version && compareSemver(data.version, best.latestVersion) >= 0) {
          const isNewer = compareSemver(data.version, currentVersion) > 0;
          const topHist = Array.isArray(data.history) ? data.history[0] : undefined;
          best = {
            checkedAt,
            currentVersion,
            latestVersion: data.version,
            hasUpdate: isNewer,
            source: 'static',
            releaseDate: data.releaseDate || best.releaseDate,
            releaseUrl: data.releaseUrl || best.releaseUrl,
            releaseTitle: topHist?.title,
            notes: topHist?.highlights,
            commitSha: data.commitSha || best.commitSha,
            githubRepo: detectedRepo,
          };
        }
      }
    } catch {
      // Ignore network errors offline
    }
  }

  // 3. GitHub Releases API (if repo is configured like "owner/repo")
  if (detectedRepo && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(detectedRepo)) {
    try {
      const ghRes = await fetch(`https://api.github.com/repos/${detectedRepo}/releases/latest`, {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (ghRes.ok) {
        const gh = (await ghRes.json()) as {
          tag_name?: string;
          name?: string;
          html_url?: string;
          published_at?: string;
          body?: string;
          assets?: Array<{ name: string; browser_download_url: string; size?: number }>;
        };
        const ghVer = String(gh.tag_name || '').replace(/^v/i, '').trim();
        if (ghVer && compareSemver(ghVer, best.latestVersion) >= 0) {
          const isNewer = compareSemver(ghVer, currentVersion) > 0;
          const assets = (gh.assets || []).map((a) => ({
            name: a.name,
            url: a.browser_download_url,
            sizeBytes: a.size,
          }));
          best = {
            ...best,
            checkedAt,
            latestVersion: ghVer,
            hasUpdate: isNewer || best.hasUpdate,
            source: isNewer ? 'github' : best.source,
            releaseDate: gh.published_at ? gh.published_at.slice(0, 10) : best.releaseDate,
            releaseUrl: gh.html_url || best.releaseUrl,
            releaseTitle: gh.name || best.releaseTitle,
            githubRepo: detectedRepo,
            assets: assets.length > 0 ? assets : best.assets,
          };
        }
      }
    } catch {
      // Ignore GitHub rate limit / offline errors
    }
  }

  return best;
}

/**
 * Flush PWA caches + service workers and reload cleanly to activate the newest release.
 */
export async function applyHardAppUpgrade(): Promise<void> {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(
        regs.map(async (reg) => {
          try {
            await reg.update();
            if (reg.waiting) {
              reg.waiting.postMessage({ type: 'SKIP_WAITING' });
            }
          } catch {
            // ignore
          }
        })
      );
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    // ignore cache flush errors
  }
  window.location.reload();
}
