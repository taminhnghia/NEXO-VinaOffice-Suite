import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Globe,
  Loader2,
  Mail,
  Server,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { Language } from '../types';

export interface TrialSandboxProvisioningInfo {
  code: string;
  email: string;
  planId: 'starter' | 'growth' | 'enterprise';
  deploymentModel?: 'saas' | 'tailored';
  modules?: string[];
  alreadyRegistered?: boolean;
}

interface TrialSandboxProvisioningModalProps {
  info: TrialSandboxProvisioningInfo | null;
  lang: Language;
  isAuthenticated: boolean;
  onClose: () => void;
  onEnterWorkspace: () => void;
}

const PLAN_LABELS: Record<'starter' | 'growth' | 'enterprise', string> = {
  starter: 'NEXO Starter',
  growth: 'NEXO Growth',
  enterprise: 'NEXO Enterprise',
};

export const TrialSandboxProvisioningModal: React.FC<TrialSandboxProvisioningModalProps> = ({
  info,
  lang,
  isAuthenticated,
  onClose,
  onEnterWorkspace,
}) => {
  const isEn = lang === 'en';
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    if (!info) return;
    setProgress(18);
    const timers: number[] = [
      window.setTimeout(() => setProgress(46), 420),
      window.setTimeout(() => setProgress(78), 1080),
      window.setTimeout(() => setProgress(95), 1720),
      window.setTimeout(() => setProgress(100), 2300),
    ];
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [info]);

  if (!info) return null;

  const isReady = progress >= 100;
  const isTailored = info.deploymentModel === 'tailored';
  const slug = info.code.toLowerCase().replace(/[^a-z0-9-]/g, '');

  const steps = isEn
    ? [
        { threshold: 25, label: 'Allocating isolated NEXO tenant & encrypted workspace storage' },
        { threshold: 55, label: `Configuring ${PLAN_LABELS[info.planId]} permissions & branch structure` },
        { threshold: 85, label: 'Seeding live retail, F&B KDS, 3PL WMS & TT200 sample datasets' },
        { threshold: 100, label: 'Workspace live — 14-day evaluation access activated' },
      ]
    : [
        { threshold: 25, label: 'Cấp phát không gian NEXO độc lập & mã hóa cơ sở dữ liệu' },
        { threshold: 55, label: `Thiết lập phân quyền & cấu trúc chi nhánh gói ${PLAN_LABELS[info.planId]}` },
        { threshold: 85, label: 'Nạp dữ liệu mẫu POS bán lẻ, F&B KDS, Kho 3PL & Sổ cái TT200' },
        { threshold: 100, label: 'Hoàn tất — Tài khoản trải nghiệm 14 ngày đã sẵn sàng' },
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nexo-sandbox-heading"
    >
      <div className="relative w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-2xl">
        {/* Top Navy Header Strip — Signature NEXO Identity */}
        <div className="bg-slate-950 px-6 py-4 flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/nexo-logo.png"
              alt="NEXO Logo"
              className="w-7 h-7 rounded-lg object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-extrabold tracking-tight text-white text-sm">
                  NEXO WORKSPACE PROVISIONER
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wide">
                  {isReady ? (isEn ? 'Active' : 'Sẵn sàng') : isEn ? 'Initializing' : 'Đang khởi tạo'}
                </span>
              </div>
              <div className="text-[11px] font-mono-num text-slate-400 flex items-center gap-1.5 mt-0.5">
                <Globe className="w-3 h-3 text-blue-400" />
                <span>nexoerp.asia/trial/{slug}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close dialog' : 'Đóng cửa sổ'}
            className="w-8 h-8 rounded-lg border border-slate-800 flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-900 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {/* Headline & Context */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold">
                {PLAN_LABELS[info.planId]}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                {isTailored ? <Server className="w-3 h-3" /> : <Cloud className="w-3 h-3" />}
                {isTailored
                  ? isEn
                    ? 'Dedicated / On-Premise'
                    : 'Dedicated / On-Premise'
                  : 'NEXO Cloud'}
              </span>
              <span className="font-mono-num text-slate-500 dark:text-slate-400">
                #{info.code}
              </span>
            </div>

            <h2
              id="nexo-sandbox-heading"
              className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-tight [text-wrap:balance]"
            >
              {isReady
                ? isEn
                  ? 'Your NEXO workspace is live and ready.'
                  : 'Không gian điều hành NEXO đã sẵn sàng.'
                : isEn
                ? 'Assembling your NEXO trial environment...'
                : 'Đang dựng môi trường vận hành NEXO cho bạn...'}
            </h2>

            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {isReady
                ? isEn
                  ? `Evaluation workspace registered for ${info.email}. Launch immediately with pre-loaded sample branches, FEFO inventory, and POS terminals.`
                  : `Hồ sơ trải nghiệm 14 ngày đã gắn với ${info.email}. Bạn có thể mở ngay hệ thống với dữ liệu mẫu đa chi nhánh, kho FEFO và quầy POS.`
                : isEn
                ? `Provisioning isolated modules and sample datasets for ${info.email} on nexoerp.asia.`
                : `Hệ thống nexoerp.asia đang khởi tạo các phân hệ và bộ dữ liệu mẫu cho ${info.email}.`}
            </p>
          </div>

          {/* NEXO Royal-Blue -> Emerald Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-300 inline-flex items-center gap-1.5">
                {isReady ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Loader2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400 animate-spin" />
                )}
                {isReady
                  ? isEn
                    ? 'All modules verified & online'
                    : 'Toàn bộ phân hệ đã kích hoạt thành công'
                  : isEn
                  ? 'Configuring workspace services...'
                  : 'Đang cấu hình phân hệ & dữ liệu đầu kỳ...'}
              </span>
              <span className="font-mono-num tabular-nums text-slate-900 dark:text-white">
                {progress}%
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-600 via-indigo-600 to-emerald-500 transition-all duration-500 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>

          {/* Live Checklist */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 space-y-2">
            {steps.map((step) => {
              const done = progress >= step.threshold;
              return (
                <div
                  key={step.label}
                  className={`flex items-center gap-2.5 text-xs transition-opacity ${
                    done
                      ? 'text-slate-900 dark:text-slate-100 font-medium opacity-100'
                      : 'text-slate-400 dark:text-slate-500 opacity-75'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-700 shrink-0" />
                  )}
                  <span>{step.label}</span>
                </div>
              );
            })}

            {info.modules && info.modules.length > 0 && (
              <div className="pt-2.5 mt-2 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap gap-1.5">
                {info.modules.slice(0, 4).map((m) => (
                  <span
                    key={m}
                    className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                  >
                    {m}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterWorkspace();
              }}
              className="flex-1 h-11 px-5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-colors"
            >
              <span>
                {isAuthenticated
                  ? isEn
                    ? 'Open NEXO Workspace'
                    : 'Mở không gian NEXO ngay'
                  : isReady
                  ? isEn
                    ? 'Enter NEXO Trial Now'
                    : 'Vào không gian dùng thử NEXO'
                  : isEn
                  ? 'Continue to NEXO'
                  : 'Tiếp tục vào NEXO'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <a
              href={`mailto:sales@nexoerp.asia?subject=${encodeURIComponent(
                `[${info.code}] Tư vấn triển khai ${PLAN_LABELS[info.planId]} — nexoerp.asia`
              )}`}
              className="h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Mail className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>sales@nexoerp.asia</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TrialSandboxProvisioningModal;
