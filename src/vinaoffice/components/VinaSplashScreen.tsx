import React, { useEffect, useState } from 'react';
import { FileText, Presentation, Table2 } from 'lucide-react';
import { AppLanguage } from '../types';
import { BRAND_LOGO_URL } from '../constants/branding';

interface VinaSplashScreenProps {
  lang: AppLanguage;
  onDone?: () => void;
}

const SPLASH_BOOTED_KEY = 'vinaoffice_booted_v1';

function shouldSkipSplash(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    if (window.sessionStorage.getItem(SPLASH_BOOTED_KEY) === '1') return true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('share') || params.get('poll') || params.get('remote') || params.get('section')) {
      return true;
    }
  } catch {
    // ignore storage errors
  }
  return false;
}

/**
 * Instant-boot branded splash screen (~180ms + 140ms smooth fade-out on cold visit;
 * 0ms skipped on repeat visits within the same browser session or deep links).
 */
export const VinaSplashScreen: React.FC<VinaSplashScreenProps> = ({ lang, onDone }) => {
  const [skipInitial] = useState<boolean>(() => shouldSkipSplash());
  const [progress, setProgress] = useState(skipInitial ? 100 : 42);
  const [fadingOut, setFadingOut] = useState(skipInitial);
  const [hidden, setHidden] = useState(skipInitial);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(SPLASH_BOOTED_KEY, '1');
    } catch {
      // ignore
    }
    if (skipInitial) {
      onDone?.();
      return;
    }
    const t1 = window.setTimeout(() => setProgress(86), 70);
    const t2 = window.setTimeout(() => {
      setProgress(100);
      setFadingOut(true);
    }, 180);
    const t3 = window.setTimeout(() => {
      setHidden(true);
      onDone?.();
    }, 340);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onDone, skipInitial]);

  if (hidden) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 transition-opacity duration-150 select-none ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-label="VinaOffice AI Loading"
    >
      <div className="flex flex-col items-center px-6 max-w-sm w-full">
        {/* Official 1:1 VinaOffice brand logo (locked aspect-square) */}
        <div className="relative mb-5 shrink-0">
          <img
            src={BRAND_LOGO_URL}
            alt="VinaOffice AI"
            className="w-20 h-20 min-w-20 min-h-20 aspect-square shrink-0 object-contain rounded-[22px] shadow-xl shadow-blue-600/20"
          />
        </div>

        {/* Brand wordmark */}
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            VinaOffice <span className="text-blue-600 dark:text-blue-400">AI</span>
          </h1>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'vi'
              ? 'Bộ ứng dụng văn phòng Việt Nam thế hệ mới'
              : 'All-in-One Vietnamese Cloud Office Suite'}
          </p>
        </div>

        {/* 3 Suite module indicators (WPS-style clean icon row) */}
        <div className="mt-6 flex items-center justify-center gap-5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-blue-600/10 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <FileText className="w-3.5 h-3.5" />
            </span>
            <span>VinaDoc</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-emerald-600/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Table2 className="w-3.5 h-3.5" />
            </span>
            <span>VinaSheet</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded-md bg-orange-600/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 flex items-center justify-center">
              <Presentation className="w-3.5 h-3.5" />
            </span>
            <span>VinaSlide</span>
          </div>
        </div>

        {/* Slim loading progress bar */}
        <div className="mt-7 w-56 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-500 to-sky-400 transition-all duration-300 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>

        <p className="mt-3 text-[10px] font-medium text-slate-400 dark:text-slate-500 tabular-nums">
          {lang === 'vi' ? 'Đang khởi động không gian làm việc...' : 'Launching workspace...'}
        </p>
      </div>
    </div>
  );
};
