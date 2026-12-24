import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CalendarDays,
  CheckSquare,
  Coins,
  FileSignature,
  KanbanSquare,
  LayoutGrid,
  Loader2,
  Package,
  Send,
  ShieldCheck,
  Users2,
  Wallet,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { memberAuthFetch } from '../../utils/memberAuth';
import type { UnifiedOfficeToolId } from './OfficeUtilitiesDirectory';

interface ErpPulseMetrics {
  overdueArCount: number;
  overdueArVnd: number;
  pendingApprovalsCount: number;
  pendingEsignCount: number;
  nearExpiryLotCount: number;
  unmatchedBankCount: number;
  pendingAppDownloadCount: number;
  expiringSoonLicenses: number;
}

interface TodayCommandCockpitProps {
  lang: AppLanguage;
  onLaunchTool: (toolId: UnifiedOfficeToolId) => void;
  onOpenVcbFx: () => void;
  onNavigateErpSubModule?: (subModule: string) => void;
  onNavigateMainTab?: (tab: string) => void;
  isManager?: boolean;
}

const TASKS_KEY = 'vinaoffice_vinatask_sprint_v1';
const EXPIRY_KEY = 'vinaoffice_expiry_alerts_v1';
const VCB_CACHE_KEY = 'vinaoffice_today_vcb_usd_v1';

function getVietnameseLunarString(date: Date): string {
  try {
    const fmt = new Intl.DateTimeFormat('vi-VN-u-ca-chinese', {
      day: 'numeric',
      month: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const d = parts.find((p) => p.type === 'day')?.value || '';
    const m = parts.find((p) => p.type === 'month')?.value || '';
    if (d && m) return `${d}/${m.replace(/^Tháng\s*/i, '')} ÂL`;
  } catch {
    // fallback silently
  }
  return '';
}

function getNextVnHoliday(now: Date, isVi: boolean): string {
  const y = now.getFullYear();
  const candidates = [
    { m: 1, d: 1, vi: 'Tết Dương lịch', en: 'New Year' },
    { m: 4, d: 30, vi: '30/4', en: 'Apr 30' },
    { m: 5, d: 1, vi: '1/5', en: 'May Day' },
    { m: 9, d: 2, vi: 'Quốc khánh 2/9', en: 'National Day' },
  ];
  const todayMs = new Date(y, now.getMonth(), now.getDate()).getTime();
  for (const c of candidates) {
    const t = new Date(y, c.m - 1, c.d).getTime();
    const diff = Math.round((t - todayMs) / 86400_000);
    if (diff >= 0 && diff <= 45) {
      return diff === 0
        ? isVi
          ? `Hôm nay: ${c.vi}`
          : `Today: ${c.en}`
        : isVi
          ? `Còn ${diff} ngày đến ${c.vi}`
          : `${diff}d to ${c.en}`;
    }
  }
  const dayOfMonth = now.getDate();
  if (dayOfMonth <= 20) {
    return isVi ? 'Kỳ khai thuế tháng: ngày 20' : 'Monthly tax filing: 20th';
  }
  return isVi ? 'Kỳ báo cáo cuối tháng' : 'Month-end closing';
}

export const TodayCommandCockpit: React.FC<TodayCommandCockpitProps> = ({
  lang,
  onLaunchTool,
  onOpenVcbFx,
  onNavigateErpSubModule,
  onNavigateMainTab,
  isManager = false,
}) => {
  const isVi = lang === 'vi';
  const [usdSell, setUsdSell] = useState<string>(() => {
    try {
      return localStorage.getItem(VCB_CACHE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [erpPulse, setErpPulse] = useState<ErpPulseMetrics | null>(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [digestMsg, setDigestMsg] = useState('');

  const handleDispatchDigest = async () => {
    setSendingDigest(true);
    setDigestMsg('');
    try {
      const res = await memberAuthFetch('/api/erp/pulse/dispatch-digest', {
        method: 'POST',
      });
      const data = (await res.json()) as { ok?: boolean; sentChannels?: string[]; error?: string };
      if (!res.ok || !data.ok) {
        setDigestMsg(data.error || (isVi ? 'Không thể gửi bản tin.' : 'Failed to send digest.'));
      } else {
        const ch = data.sentChannels && data.sentChannels.length > 0 ? data.sentChannels.join(', ') : 'in-app';
        setDigestMsg(isVi ? `Đã gửi bản tin (${ch})` : `Digest sent (${ch})`);
      }
    } catch {
      setDigestMsg(isVi ? 'Lỗi kết nối khi gửi bản tin.' : 'Network error.');
    } finally {
      setSendingDigest(false);
      window.setTimeout(() => setDigestMsg(''), 3500);
    }
  };

  useEffect(() => {
    let cancelled = false;
    memberAuthFetch('/api/vn/vcb-rates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const rates = Array.isArray(data.rates) ? data.rates : Array.isArray(data) ? data : [];
        const usd = rates.find(
          (item: Record<string, unknown>) => String(item.code || item.currencyCode || '').toUpperCase() === 'USD'
        );
        const val = usd?.sell || usd?.transfer || usd?.buy;
        if (val) {
          const num = Number(String(val).replace(/[^\d.]/g, ''));
          const formatted = num ? Math.round(num).toLocaleString('vi-VN') : String(val);
          setUsdSell(formatted);
          try {
            localStorage.setItem(VCB_CACHE_KEY, formatted);
          } catch {
            // ignore
          }
        }
      })
      .catch(() => {
        // silent fallback
      });

    // Fetch live cross-module pulse from NEXO ERP backend
    memberAuthFetch('/api/erp/pulse')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data || !data.ok) return;
        setErpPulse({
          overdueArCount: Number(data.overdueArCount || 0),
          overdueArVnd: Number(data.overdueArVnd || 0),
          pendingApprovalsCount: Number(data.pendingApprovalsCount || 0),
          pendingEsignCount: Number(data.pendingEsignCount || 0),
          nearExpiryLotCount: Number(data.nearExpiryLotCount || 0),
          unmatchedBankCount: Number(data.unmatchedBankCount || 0),
          pendingAppDownloadCount: Number(data.pendingAppDownloadCount || 0),
          expiringSoonLicenses: Number(data.expiringSoonLicenses || 0),
        });
      })
      .catch(() => {
        // silent fallback when unauthenticated
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const summary = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    let tasksOpen = 0;
    let tasksUrgent = 0;
    try {
      const raw = localStorage.getItem(TASKS_KEY);
      const list = raw ? JSON.parse(raw) : [];
      if (Array.isArray(list)) {
        list.forEach((t: Record<string, unknown>) => {
          if (t && t.status !== 'done') {
            tasksOpen++;
            if (t.dueDate && String(t.dueDate) <= todayIso) tasksUrgent++;
          }
        });
      }
    } catch {
      // ignore
    }

    let alertsUrgent = 0;
    try {
      const raw = localStorage.getItem(EXPIRY_KEY);
      const list = raw ? JSON.parse(raw) : [];
      const todayMs = new Date(`${todayIso}T00:00:00`).getTime();
      if (Array.isArray(list)) {
        list.forEach((a: Record<string, unknown>) => {
          if (a && !a.resolved && a.dueDate) {
            const diff = Math.round(
              (new Date(`${String(a.dueDate)}T00:00:00`).getTime() - todayMs) / 86400_000
            );
            if (diff <= 7) alertsUrgent++;
          }
        });
      }
    } catch {
      // ignore
    }

    const now = new Date();
    const solar = now.toLocaleDateString(isVi ? 'vi-VN' : 'en-US', {
      weekday: 'short',
      day: '2-digit',
      month: '2-digit',
    });
    const lunar = getVietnameseLunarString(now);
    const milestone = getNextVnHoliday(now, isVi);

    return { tasksOpen, tasksUrgent, alertsUrgent, solar, lunar, milestone };
  }, [isVi]);

  const hasPulseAlerts =
    erpPulse &&
    (erpPulse.overdueArCount > 0 ||
      erpPulse.pendingApprovalsCount > 0 ||
      erpPulse.pendingEsignCount > 0 ||
      erpPulse.nearExpiryLotCount > 0 ||
      erpPulse.pendingAppDownloadCount > 0 ||
      erpPulse.expiringSoonLicenses > 0);

  return (
    <div className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-2.5 shadow-2xs flex flex-col gap-2">
      {/* Top live metrics strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-slate-800 dark:text-slate-100 font-semibold">
            <CalendarDays className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span>{summary.solar}</span>
            {summary.lunar && (
              <span className="text-slate-500 dark:text-slate-400 font-normal">· {summary.lunar}</span>
            )}
            <span className="hidden xl:inline text-slate-400 dark:text-slate-500 font-normal">
              · {summary.milestone}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onLaunchTool('vina_task_hub')}
            className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer"
          >
            <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span>
              <strong className="text-slate-900 dark:text-white">{summary.tasksOpen}</strong>{' '}
              {isVi ? 'việc đang mở' : 'open tasks'}
              {summary.tasksUrgent > 0 && (
                <span className="text-rose-600 dark:text-rose-400 font-semibold">
                  {' '}
                  ({summary.tasksUrgent} {isVi ? 'đến hạn' : 'due'})
                </span>
              )}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onLaunchTool('vina_expiry_alerts')}
            className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-amber-600 dark:hover:text-amber-400 transition-colors cursor-pointer"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span>
              {summary.alertsUrgent > 0 ? (
                <span className="text-amber-700 dark:text-amber-300 font-semibold">
                  {summary.alertsUrgent} {isVi ? 'hạn HĐ/công nợ ≤7 ngày' : 'alerts ≤7d'}
                </span>
              ) : (
                <span>{isVi ? 'Hạn HĐ & công nợ ổn định' : 'Deadlines clear'}</span>
              )}
            </span>
          </button>

          {usdSell && (
            <button
              type="button"
              onClick={onOpenVcbFx}
              className="hidden sm:inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <Coins className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                USD/VND: <strong className="text-slate-900 dark:text-white">{usdSell}₫</strong>
              </span>
            </button>
          )}
        </div>

        {/* Direct Launchers for Flagship Business & Visual Tools */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onLaunchTool('vina_board')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-blue-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <LayoutGrid className="w-3 h-3 text-blue-600" />
            <span>VinaBoard</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchTool('vina_crm_mini')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-indigo-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Users2 className="w-3 h-3 text-indigo-600" />
            <span>VinaCRM</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchTool('vina_payroll_studio')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <KanbanSquare className="w-3 h-3 text-emerald-600" />
            <span>{isVi ? 'Lương Net/Gross' : 'Payroll'}</span>
          </button>
          <button
            type="button"
            onClick={() => onLaunchTool('vina_cashflow_sme')}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-teal-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <Wallet className="w-3 h-3 text-teal-600" />
            <span>{isVi ? 'Sổ Thu Chi' : 'Cashflow'}</span>
          </button>
        </div>
      </div>

      {/* Live NEXO ERP Cross-Module Pulse Strip */}
      {hasPulseAlerts && erpPulse && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          <span className="font-semibold text-slate-500 dark:text-slate-400">
            {isVi ? 'Tín hiệu trực tiếp NEXO ERP:' : 'Live ERP Pulse:'}
          </span>
          {erpPulse.overdueArCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateErpSubModule?.('accounting_gl')}
              className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>
                {erpPulse.overdueArCount} {isVi ? 'nợ 131 quá hạn' : 'overdue AR'}
                {erpPulse.overdueArVnd > 0
                  ? ` (${Math.round(erpPulse.overdueArVnd / 1_000_000)}tr ₫)`
                  : ''}
              </span>
            </button>
          )}
          {erpPulse.pendingApprovalsCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateErpSubModule?.('approvals')}
              className="inline-flex items-center gap-1 font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              <CheckSquare className="w-3 h-3" />
              <span>
                {erpPulse.pendingApprovalsCount} {isVi ? 'phiếu chờ duyệt' : 'pending approvals'}
              </span>
            </button>
          )}
          {erpPulse.pendingEsignCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateErpSubModule?.('esign')}
              className="inline-flex items-center gap-1 font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
            >
              <FileSignature className="w-3 h-3" />
              <span>
                {erpPulse.pendingEsignCount} {isVi ? 'văn bản chờ ký số' : 'pending eSign'}
              </span>
            </button>
          )}
          {erpPulse.nearExpiryLotCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigateErpSubModule?.('warehouse_wms')}
              className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <Package className="w-3 h-3" />
              <span>
                {erpPulse.nearExpiryLotCount} {isVi ? 'lô cận hạn FEFO' : 'near-expiry lots'}
              </span>
            </button>
          )}
          {erpPulse.pendingAppDownloadCount > 0 && (
            <button
              type="button"
              onClick={() => {
                if (onNavigateMainTab) {
                  onNavigateMainTab('installers');
                } else {
                  window.history.pushState({}, '', '/tai-ung-dung');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }
              }}
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              <ShieldCheck className="w-3 h-3" />
              <span>
                {erpPulse.pendingAppDownloadCount}{' '}
                {isVi ? 'yêu cầu tải app chờ duyệt' : 'app downloads pending'}
              </span>
            </button>
          )}
          {erpPulse.expiringSoonLicenses > 0 && (
            <button
              type="button"
              onClick={() => {
                if (onNavigateMainTab) onNavigateMainTab('installers');
              }}
              className="inline-flex items-center gap-1 font-semibold text-amber-600 dark:text-amber-400 hover:underline cursor-pointer"
            >
              <AlertTriangle className="w-3 h-3" />
              <span>
                {erpPulse.expiringSoonLicenses}{' '}
                {isVi ? 'GP tải app sắp hết hạn (7N)' : 'app licenses expiring soon'}
              </span>
            </button>
          )}
          {isManager && (
            <div className="ml-auto flex items-center gap-2">
              {digestMsg && (
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  {digestMsg}
                </span>
              )}
              <button
                type="button"
                disabled={sendingDigest}
                onClick={() => void handleDispatchDigest()}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-indigo-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
              >
                {sendingDigest ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3 text-indigo-600" />}
                <span>{isVi ? 'Gửi bản tin' : 'Send Digest'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
