import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type DetectedOS = 'windows' | 'macos' | 'ios' | 'android' | 'linux' | 'unknown';
export type DetectedBrowser = 'chrome' | 'edge' | 'safari' | 'firefox' | 'samsung' | 'other';

function detectClientPlatform(): { os: DetectedOS; browser: DetectedBrowser } {
  if (typeof navigator === 'undefined') {
    return { os: 'unknown', browser: 'other' };
  }
  const ua = navigator.userAgent || '';
  const uaLower = ua.toLowerCase();
  const platform = (navigator.platform || '').toLowerCase();

  // iPadOS 13+ often reports MacIntel with touch points
  const isIPadOS =
    platform === 'macintel' && typeof navigator.maxTouchPoints === 'number' && navigator.maxTouchPoints > 1;

  let os: DetectedOS = 'unknown';
  if (/iphone|ipad|ipod/.test(uaLower) || isIPadOS) {
    os = 'ios';
  } else if (/android/.test(uaLower)) {
    os = 'android';
  } else if (/win/.test(platform) || /windows/.test(uaLower)) {
    os = 'windows';
  } else if (/mac/.test(platform) || /macintosh|mac os x/.test(uaLower)) {
    os = 'macos';
  } else if (/linux/.test(platform) || /linux/.test(uaLower)) {
    os = 'linux';
  }

  let browser: DetectedBrowser = 'other';
  if (/edg\//.test(uaLower) || /edga|edgios/.test(uaLower)) {
    browser = 'edge';
  } else if (/samsungbrowser/.test(uaLower)) {
    browser = 'samsung';
  } else if (/firefox|fxios/.test(uaLower)) {
    browser = 'firefox';
  } else if (/chrome|crios/.test(uaLower)) {
    browser = 'chrome';
  } else if (/safari/.test(uaLower)) {
    browser = 'safari';
  }

  return { os, browser };
}

// Keep a module-level reference so opening modals/pages later still has the captured prompt
let globalDeferredPrompt: BeforeInstallPromptEvent | null = null;
const promptListeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    globalDeferredPrompt = e as BeforeInstallPromptEvent;
    promptListeners.forEach((cb) => cb());
  });
  window.addEventListener('appinstalled', () => {
    globalDeferredPrompt = null;
    promptListeners.forEach((cb) => cb());
  });
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(
    () => globalDeferredPrompt
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [{ os, browser }] = useState(() => detectClientPlatform());

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const syncPrompt = () => {
      setDeferredPrompt(globalDeferredPrompt);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    promptListeners.add(syncPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      promptListeners.delete(syncPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async () => {
    const promptObj = deferredPrompt || globalDeferredPrompt;
    if (!promptObj) return false;
    await promptObj.prompt();
    const { outcome } = await promptObj.userChoice;
    if (outcome === 'accepted') {
      globalDeferredPrompt = null;
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS: os === 'ios',
    isAndroid: os === 'android',
    os,
    browser,
    install,
  };
}

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
