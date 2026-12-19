import React, { useState } from 'react';
import { CheckCircle2, CloudUpload, Download, Loader2, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import { useOfflineSyncQueue } from '../utils/offlineSyncQueue';
import type { Language } from '../types';
import { getT } from '../i18n';
import { AppInstallersCenter } from './AppInstallersCenter';

import { getActiveMemberUser } from '../utils/memberAuth';

export interface PWAInstallButtonProps {
  lang: Language;
  compact?: boolean;
  isAuthenticated?: boolean;
  isManager?: boolean;
  userName?: string;
  userEmail?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  compact = false,
  isAuthenticated,
  isManager,
  userName,
  userEmail,
}) => {
  const { isInstallable, isInstalled } = usePWAInstall();
  const [modalOpen, setModalOpen] = useState(false);

  if (isInstalled) return null;

  const activeMember = getActiveMemberUser();
  const resolvedAuth = isAuthenticated ?? Boolean(activeMember);
  const resolvedManager =
    isManager ?? Boolean(activeMember && (activeMember.role === 'manager' || activeMember.isSuperAdmin));
  const resolvedName = userName ?? activeMember?.fullName ?? '';
  const resolvedEmail = userEmail ?? activeMember?.email ?? '';

  return (
    <>
      <button
        type="button"
        onClick={() => setModalOpen(true)}
        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isInstallable
            ? 'bg-indigo-600 text-white hover:bg-indigo-700'
            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
        }`}
        title={
          lang === 'vi'
            ? 'Tải bộ cài đặt NEXO cho Windows, macOS, iOS & Android'
            : 'Download NEXO installers for Windows, macOS, iOS & Android'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>
          {compact
            ? lang === 'vi'
              ? 'Tải App'
              : 'Get App'
            : lang === 'vi'
              ? 'Tải App (Win/Mac/iOS/Android)'
              : 'Get App'}
        </span>
      </button>

      {modalOpen && (
        <AppInstallersCenter
          lang={lang}
          variant="modal"
          onClose={() => setModalOpen(false)}
          isAuthenticated={resolvedAuth}
          isManager={resolvedManager}
          userName={resolvedName}
          userEmail={resolvedEmail}
        />
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: Language }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  const { pendingCount, syncing, lastSyncMsg, syncNow } = useOfflineSyncQueue();
  const t = getT(lang);

  if (isOnline && pendingCount === 0 && !lastSyncMsg) return null;

  if (isOnline && lastSyncMsg && pendingCount === 0) {
    return (
      <div
        role="status"
        className="fixed bottom-16 md:bottom-4 left-4 right-4 md:right-auto z-50 flex items-center gap-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/95 px-4 py-2.5 text-xs font-medium text-emerald-900 dark:text-emerald-100 shadow-sm"
      >
        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <span>{lastSyncMsg}</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-4 left-4 right-4 md:right-auto z-50 flex flex-wrap items-center gap-2.5 rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/95 px-4 py-2.5 text-xs font-medium text-amber-900 dark:text-amber-100 shadow-sm"
    >
      {!isOnline ? (
        <WifiOff className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
      ) : (
        <CloudUpload className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
      )}
      <span>
        {!isOnline
          ? `${t.common.offlineBanner}${
              pendingCount > 0
                ? lang === 'vi'
                  ? ` · ${pendingCount} giao dịch chờ đồng bộ`
                  : ` · ${pendingCount} queued`
                : ''
            }`
          : lang === 'vi'
            ? `Có ${pendingCount} giao dịch POS / Check-in ngoại tuyến chờ đồng bộ`
            : `${pendingCount} offline POS / Check-in actions ready to sync`}
      </span>
      {isOnline && pendingCount > 0 && (
        <button
          type="button"
          onClick={() => void syncNow()}
          disabled={syncing}
          className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
        >
          {syncing ? <Loader2 className="w-3 h-3 animate-spin" /> : <CloudUpload className="w-3 h-3" />}
          <span>{lang === 'vi' ? 'Đồng bộ ngay' : 'Sync Now'}</span>
        </button>
      )}
    </div>
  );
};
