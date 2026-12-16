import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Eye, Pause, Play, RotateCcw, X } from 'lucide-react';
import type { AppLanguage } from '../types';
import { playGentleReminderChime } from './ScheduleReminderNotesModal';

const EYE_CARE_KEY = 'vinaoffice_eye_care_v1';

export function useEyeCareMode() {
  const [eyeCareOn, setEyeCareOn] = useState<boolean>(() => {
    try {
      return localStorage.getItem(EYE_CARE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [timerActive, setTimerActive] = useState(false);
  const [intervalMins, setIntervalMins] = useState<20 | 45>(20);
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [breakDue, setBreakDue] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(EYE_CARE_KEY, eyeCareOn ? '1' : '0');
    } catch {
      // ignore
    }
  }, [eyeCareOn]);

  useEffect(() => {
    if (!timerActive || breakDue) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setBreakDue(true);
          playGentleReminderChime();
          return intervalMins * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerActive, breakDue, intervalMins]);

  const toggleEyeCare = () => {
    setEyeCareOn((v) => {
      const next = !v;
      if (next && !timerActive) {
        setTimerActive(true);
      } else if (!next && timerActive) {
        setTimerActive(false);
      }
      return next;
    });
  };

  const changeInterval = (mins: 20 | 45) => {
    setIntervalMins(mins);
    setSecondsLeft(mins * 60);
    setBreakDue(false);
  };

  const resetTimer = () => {
    setSecondsLeft(intervalMins * 60);
    setBreakDue(false);
  };

  return {
    eyeCareOn,
    toggleEyeCare,
    timerActive,
    setTimerActive,
    intervalMins,
    changeInterval,
    secondsLeft,
    breakDue,
    dismissBreak: () => {
      setBreakDue(false);
      setSecondsLeft(intervalMins * 60);
    },
    resetTimer,
  };
}

/**
 * Non-blocking global blue-light optical filter overlay so Eye Protection Mode
 * works unmistakably across every module (VinaDoc, VinaSheet, VinaSlide, VinaPDF, Dashboard)
 * in both light and dark themes.
 */
export const EyeCareScreenOverlay: React.FC<{ active: boolean }> = ({ active }) => {
  if (!active || typeof document === 'undefined') return null;
  return createPortal(
    <div
      aria-hidden="true"
      className="no-print pointer-events-none fixed inset-0 z-[9970] transition-opacity duration-300 bg-[#cfe5a8]/22 dark:bg-[#f59e0b]/[0.08] mix-blend-multiply dark:mix-blend-normal"
    />,
    document.body
  );
};

export const WpsEyeCareControl: React.FC<{
  lang: AppLanguage;
  eyeCareOn: boolean;
  timerActive: boolean;
  intervalMins: 20 | 45;
  secondsLeft: number;
  onToggleEyeCare: () => void;
  onToggleTimer: () => void;
  onChangeInterval: (mins: 20 | 45) => void;
  onResetTimer: () => void;
}> = ({
  lang,
  eyeCareOn,
  timerActive,
  intervalMins,
  secondsLeft,
  onToggleEyeCare,
  onToggleTimer,
  onChangeInterval,
  onResetTimer,
}) => {
  const isVi = lang === 'vi';
  const [openMenu, setOpenMenu] = useState(false);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number; width: number }>({
    top: 60,
    left: 12,
    width: 288,
  });

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  const updateMenuPosition = () => {
    const el = anchorRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 12;
    const width = Math.min(304, vw - margin * 2);
    // Center horizontally on narrow mobile screens; right-align to trigger on larger screens with strict clamping
    const left =
      vw < 640
        ? Math.round((vw - width) / 2)
        : Math.max(margin, Math.min(rect.right - width, vw - width - margin));
    const top = Math.max(margin, Math.min(vh - 280, rect.bottom + 8));
    setMenuPos({ top, left, width });
  };

  useEffect(() => {
    if (!openMenu) return;
    updateMenuPosition();
    const onResize = () => updateMenuPosition();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(false);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [openMenu]);

  return (
    <div ref={anchorRef} className="relative inline-flex items-stretch rounded-lg border overflow-hidden shrink-0 transition-colors"
      style={{
        borderColor: eyeCareOn ? '#4ade80' : undefined,
      }}
    >
      {/* Direct 1-click Eye Protection ON/OFF toggle */}
      <button
        type="button"
        onClick={onToggleEyeCare}
        aria-pressed={eyeCareOn}
        title={
          isVi
            ? eyeCareOn
              ? 'Đang BẬT Bảo vệ mắt — bấm để tắt ngay'
              : 'Bấm để BẬT nhanh Chế độ Bảo vệ mắt (giảm ánh sáng xanh)'
            : eyeCareOn
            ? 'Eye Protection ON — click to turn off'
            : 'Click to enable Eye Protection Mode'
        }
        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
          eyeCareOn
            ? 'bg-[#DFF0C8] dark:bg-emerald-900/70 text-emerald-950 dark:text-emerald-100 hover:bg-[#d3e8b5]'
            : 'bg-white dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-emerald-50/70 dark:hover:bg-slate-800'
        }`}
      >
        <Eye className={`w-3.5 h-3.5 ${eyeCareOn ? 'text-emerald-700 dark:text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`} />
        <span className="hidden xl:inline">{isVi ? 'Bảo vệ mắt' : 'Eye Care'}</span>
        {eyeCareOn && (
          <span className="text-[10px] font-bold uppercase tracking-wide px-1 py-0.5 rounded bg-emerald-700 text-white leading-none">
            {isVi ? 'Bật' : 'ON'}
          </span>
        )}
        {timerActive && (
          <span className="font-mono tabular-nums text-[10.5px] opacity-85">
            {mm}:{ss}
          </span>
        )}
      </button>

      {/* Settings / Timer Popover Caret */}
      <button
        type="button"
        onClick={() => {
          updateMenuPosition();
          setOpenMenu((v) => !v);
        }}
        title={isVi ? 'Tùy chỉnh chế độ Bảo vệ mắt & bộ đếm 20-20-20' : 'Eye Protection & Rest Timer settings'}
        className={`inline-flex items-center justify-center px-1.5 border-l transition-colors ${
          eyeCareOn
            ? 'border-emerald-300 dark:border-emerald-800 bg-[#DFF0C8] dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-100 hover:bg-[#d3e8b5]'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700'
        }`}
      >
        <ChevronDown className="w-3.5 h-3.5" />
      </button>

      {openMenu &&
        typeof document !== 'undefined' &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-[9990] bg-slate-950/25 sm:bg-transparent"
              onClick={() => setOpenMenu(false)}
            />
            <div
              style={{ top: `${menuPos.top}px`, left: `${menuPos.left}px`, width: `${menuPos.width}px` }}
              className="fixed z-[9995] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-4 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white min-w-0">
                  <Eye className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{isVi ? 'Bảo vệ mắt (Eye Care)' : 'Eye Protection'}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setOpenMenu(false)}
                  aria-label={isVi ? 'Đóng' : 'Close'}
                  className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#E3EDCD]/70 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {isVi ? 'Lọc ánh sáng xanh dịu mắt' : 'Soft Bean-Green Filter'}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400">
                    {isVi ? 'Dịu mắt toàn bộ giao diện & trang giấy' : 'Reduces blue-light glare across workspace'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onToggleEyeCare}
                  className={`shrink-0 px-2.5 py-1.5 rounded-md text-[11px] font-bold transition-colors ${
                    eyeCareOn
                      ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                      : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                  }`}
                >
                  {eyeCareOn ? (isVi ? 'Đang bật' : 'ON') : isVi ? 'Đang tắt' : 'OFF'}
                </button>
              </div>

              <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {isVi ? 'Bộ đếm nhắc nghỉ mắt' : 'Eye-Rest Countdown'}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 text-sm">
                    {mm}:{ss}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {([20, 45] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onChangeInterval(m)}
                      className={`flex-1 py-1 rounded-md border text-[11px] font-semibold ${
                        intervalMins === m
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m} {isVi ? 'phút' : 'min'}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onToggleTimer}
                    className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 dark:bg-emerald-600 text-white font-semibold"
                  >
                    {timerActive ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{timerActive ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bắt đầu đếm' : 'Start Timer'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetTimer}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    title={isVi ? 'Đặt lại bộ đếm' : 'Reset'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}
    </div>
  );
};

export const EyeRestBreakBanner: React.FC<{
  lang: AppLanguage;
  onDismiss: () => void;
}> = ({ lang, onDismiss }) => {
  const isVi = lang === 'vi';
  return (
    <div className="fixed bottom-4 right-4 z-[9996] w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-emerald-400 bg-[#F2F8E8] dark:bg-emerald-950 shadow-2xl p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-emerald-800 dark:text-emerald-300">
        <div className="flex items-center gap-1.5 font-bold text-xs">
          <Eye className="w-4 h-4 shrink-0" />
          <span>{isVi ? 'Đến lúc cho mắt nghỉ 20 giây!' : 'Time for a 20-Second Eye Rest!'}</span>
        </div>
        <button type="button" onClick={onDismiss} className="text-emerald-700 dark:text-emerald-400">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[11.5px] text-emerald-900/90 dark:text-emerald-200 leading-relaxed">
        {isVi
          ? 'Quy tắc 20-20-20: Hãy nhìn ra xa khoảng 6 mét trong 20 giây và chớp mắt nhẹ để chống khô mỏi mắt.'
          : '20-20-20 Rule: Look 20 feet away for 20 seconds and blink gently to relax eye strain.'}
      </p>
      <button
        type="button"
        onClick={onDismiss}
        className="w-full py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
      >
        {isVi ? 'Đã nghỉ xong · Tiếp tục làm việc' : 'Done Resting · Resume'}
      </button>
    </div>
  );
};
