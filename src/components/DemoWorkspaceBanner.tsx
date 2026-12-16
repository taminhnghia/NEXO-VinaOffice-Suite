import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  FlaskConical,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import {
  exitDemoMode,
  getDemoShareUrl,
  isDemoMode,
} from '../utils/workspaceMode';
import { memberAuthFetch } from '../utils/memberAuth';

interface DemoWorkspaceBannerProps {
  lang?: 'vi' | 'en';
}

export const DemoWorkspaceBanner: React.FC<DemoWorkspaceBannerProps> = ({ lang = 'vi' }) => {
  const [copied, setCopied] = useState(false);
  const [resetting, setResetting] = useState(false);

  if (!isDemoMode()) return null;

  const demoUrl = getDemoShareUrl();

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(demoUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await memberAuthFetch('/api/demo/reset', { method: 'POST' });
      window.location.reload();
    } catch {
      setResetting(false);
    }
  };

  return (
    <div className="w-full bg-amber-50 dark:bg-amber-950/70 border-b border-amber-300/80 dark:border-amber-800/80 px-3 sm:px-4 py-1.5 text-xs text-amber-950 dark:text-amber-100 flex flex-wrap items-center justify-between gap-2 z-40">
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-[11px] px-2 py-0.5 rounded bg-amber-500 text-slate-950 shrink-0">
          <FlaskConical className="w-3.5 h-3.5" />
          {lang === 'vi' ? 'Bản Demo (Dữ liệu mẫu)' : 'Demo Sandbox'}
        </span>
        <span className="text-amber-900 dark:text-amber-200 truncate">
          {lang === 'vi'
            ? 'Dữ liệu trải nghiệm tách biệt hoàn toàn với Bản Production.'
            : 'Isolated sample workspace — separate from Production data.'}
        </span>
        <code className="hidden md:inline-block px-1.5 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 border border-amber-200 dark:border-amber-800 text-[11px] font-mono text-amber-950 dark:text-amber-200">
          {demoUrl}
        </code>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={handleCopyLink}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60 font-semibold text-[11px] text-amber-950 dark:text-amber-100 transition-colors cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? (lang === 'vi' ? 'Đã chép link' : 'Copied') : (lang === 'vi' ? 'Copy link Demo' : 'Copy Demo URL')}</span>
        </button>

        <button
          type="button"
          onClick={handleResetDemo}
          disabled={resetting}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60 font-semibold text-[11px] text-amber-950 dark:text-amber-100 transition-colors cursor-pointer disabled:opacity-60"
        >
          {resetting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
          <span>{lang === 'vi' ? 'Reset dữ liệu mẫu' : 'Reset Demo'}</span>
        </button>

        <button
          type="button"
          onClick={exitDemoMode}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-semibold text-[11px] transition-colors cursor-pointer"
        >
          <ArrowLeftRight className="w-3.5 h-3.5" />
          <span>{lang === 'vi' ? 'Về Bản Production' : 'Switch to Production'}</span>
        </button>
      </div>
    </div>
  );
};
