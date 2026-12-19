/**
 * Lightweight browser helpers to save bandwidth on slow/metered networks
 * and pause background polling intervals while the browser tab is hidden.
 */

interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export function canPrefetchComfortably(): boolean {
  if (typeof navigator === 'undefined') return false;
  const conn = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (!conn) return true;
  if (conn.saveData) return false;
  if (conn.effectiveType === '2g' || conn.effectiveType === 'slow-2g') return false;
  return true;
}

export function startVisibilityAwareInterval(
  callback: () => void,
  intervalMs: number,
  runOnResume = false
): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }
  let timerId: number | null = null;

  const stop = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const start = () => {
    if (timerId !== null || document.visibilityState === 'hidden') return;
    timerId = window.setInterval(callback, intervalMs);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      stop();
    } else {
      if (runOnResume) callback();
      start();
    }
  };

  start();
  document.addEventListener('visibilitychange', onVisibilityChange);

  return () => {
    stop();
    document.removeEventListener('visibilitychange', onVisibilityChange);
  };
}
