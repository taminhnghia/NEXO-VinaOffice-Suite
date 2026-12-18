import React, { useEffect, useState } from 'react';
import {
  ArrowUpCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  GitBranch,
  History,
  Loader2,
  RefreshCw,
  Rocket,
  Save,
  X,
} from 'lucide-react';
import {
  APP_VERSION_INFO,
  applyHardAppUpgrade,
  checkRemoteVersionUpdate,
  type RemoteVersionCheckResult,
} from '../../config/appVersion';

interface ErpVersionCenterModalProps {
  open: boolean;
  onClose: () => void;
  initialCheckResult?: RemoteVersionCheckResult | null;
  onUpdateCheckResult?: (next: RemoteVersionCheckResult) => void;
}

const GITHUB_REPO_STORAGE_KEY = 'nexo_erp_github_repo_override';

function readStoredGithubRepo(): string {
  try {
    return localStorage.getItem(GITHUB_REPO_STORAGE_KEY) || APP_VERSION_INFO.githubRepo || '';
  } catch {
    return APP_VERSION_INFO.githubRepo || '';
  }
}

export const ErpVersionCenterModal: React.FC<ErpVersionCenterModalProps> = ({
  open,
  onClose,
  initialCheckResult,
  onUpdateCheckResult,
}) => {
  const [githubRepo, setGithubRepo] = useState<string>(() => readStoredGithubRepo());
  const [repoSavedMsg, setRepoSavedMsg] = useState<string>('');
  const [checking, setChecking] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [checkResult, setCheckResult] = useState<RemoteVersionCheckResult | null>(
    initialCheckResult || null
  );

  useEffect(() => {
    if (initialCheckResult) {
      setCheckResult(initialCheckResult);
    }
  }, [initialCheckResult]);

  const handleCheckUpdates = async (repoOverride?: string) => {
    setChecking(true);
    try {
      const targetRepo = (repoOverride ?? githubRepo).trim();
      const res = await checkRemoteVersionUpdate(targetRepo || undefined);
      setCheckResult(res);
      onUpdateCheckResult?.(res);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (open && !checkResult) {
      void handleCheckUpdates();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSaveGithubRepo = () => {
    const cleaned = githubRepo
      .trim()
      .replace(/^https?:\/\/github\.com\//i, '')
      .replace(/\.git$/i, '')
      .replace(/^\/+|\/+$/g, '');
    setGithubRepo(cleaned);
    try {
      localStorage.setItem(GITHUB_REPO_STORAGE_KEY, cleaned);
    } catch {
      // ignore storage errors
    }
    setRepoSavedMsg(cleaned ? `Đã lưu kho GitHub: ${cleaned}` : 'Đã xóa cấu hình kho GitHub.');
    setTimeout(() => setRepoSavedMsg(''), 3000);
    if (cleaned) {
      void handleCheckUpdates(cleaned);
    }
  };

  const handleUpgradeNow = async () => {
    setUpgrading(true);
    await applyHardAppUpgrade();
  };

  if (!open) return null;

  const hasUpdate = Boolean(checkResult?.hasUpdate);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Phiên bản và Lịch sử cập nhật NEXO ERP"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Phiên bản &amp; Nâng cấp hệ thống NEXO ERP
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Đang chạy </span>
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                v{APP_VERSION_INFO.version}
              </span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">Build #{APP_VERSION_INFO.buildNumber}</span>
              <span className="mx-1.5" aria-hidden="true">
                ·
              </span>
              <span className="font-mono tabular-nums">{APP_VERSION_INFO.releaseDate}</span>
              {APP_VERSION_INFO.commitSha && (
                <>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span className="font-mono">{APP_VERSION_INFO.commitSha.slice(0, 7)}</span>
                </>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ phiên bản"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Update Status Box */}
          <div
            className={`rounded-xl border p-4 ${
              hasUpdate
                ? 'border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/40'
                : 'border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-900/70'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                  {hasUpdate ? (
                    <>
                      <ArrowUpCircle className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        Có phiên bản mới{' '}
                        <span className="font-mono">v{checkResult?.latestVersion}</span>
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>
                        Hệ thống đang ở phiên bản mới nhất{' '}
                        <span className="font-mono">v{APP_VERSION_INFO.version}</span>
                      </span>
                    </>
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {hasUpdate
                    ? checkResult?.releaseTitle ||
                      'Bản phát hành mới đã sẵn sàng trên máy chủ / GitHub. Bấm Nâng cấp ngay để đồng bộ giao diện và tính năng mới.'
                    : checkResult?.checkedAt
                      ? `Đã kiểm tra lúc ${new Date(checkResult.checkedAt).toLocaleTimeString('vi-VN')} · Nguồn: ${
                          checkResult.source === 'github'
                            ? 'GitHub Releases'
                            : checkResult.source === 'server'
                              ? 'Máy chủ NEXO'
                              : 'Bản cài đặt cục bộ'
                        }`
                      : 'Tự động kiểm tra bản phát hành mới từ Máy chủ và GitHub Releases.'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={checking}
                  onClick={() => handleCheckUpdates()}
                  className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  {checking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5" />
                  )}
                  <span>Kiểm tra bản mới</span>
                </button>

                {hasUpdate && (
                  <button
                    type="button"
                    disabled={upgrading}
                    onClick={handleUpgradeNow}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap cursor-pointer"
                  >
                    {upgrading ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Rocket className="h-3.5 w-3.5" />
                    )}
                    <span>Nâng cấp ngay</span>
                  </button>
                )}
              </div>
            </div>

            {checkResult?.assets && checkResult.assets.length > 0 && (
              <div className="mt-3 border-t border-slate-200/80 pt-3 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Bộ cài đặt đa nền tảng kèm theo bản v{checkResult.latestVersion}:
                </div>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {checkResult.assets.slice(0, 6).map((asset) => (
                    <a
                      key={asset.name}
                      href={asset.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 hover:border-slate-300 hover:text-slate-950 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <span className="truncate font-mono text-[11px]">{asset.name}</span>
                      <Download className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* GitHub Auto-Upgrade Connection */}
          <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                <GitBranch className="h-4 w-4 text-slate-500" />
                <span>Tự động nâng cấp khi tải bản mới lên GitHub</span>
              </div>
              {checkResult?.releaseUrl && (
                <a
                  href={checkResult.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  <span>Mở GitHub Releases</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Mỗi lần đẩy mã nguồn mới lên nhánh <span className="font-mono text-slate-700 dark:text-slate-300">main</span> trên GitHub, quy trình tự động sẽ kiểm tra biên dịch, tự tăng số phiên bản (patch/minor/major), gắn thẻ tag <span className="font-mono text-slate-700 dark:text-slate-300">vX.Y.Z</span> và biên dịch lại trọn bộ cài Windows, macOS, Android, iOS.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                type="text"
                value={githubRepo}
                onChange={(e) => setGithubRepo(e.target.value)}
                placeholder="Nhập kho GitHub theo dạng owner/repo (VD: nexo-vn/nexo-erp)"
                className="h-8.5 flex-1 rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-slate-400 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={handleSaveGithubRepo}
                className="inline-flex h-8.5 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap cursor-pointer dark:border-slate-700 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Lưu kho GitHub</span>
              </button>
            </div>
            {repoSavedMsg && (
              <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                {repoSavedMsg}
              </div>
            )}
          </div>

          {/* Release History / Changelog */}
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
              <History className="h-4 w-4 text-slate-500" />
              <span>Lịch sử các phiên bản phát hành ({APP_VERSION_INFO.history.length})</span>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {APP_VERSION_INFO.history.map((entry, idx) => (
                <div key={entry.version} className="p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900 dark:text-white">
                        v{entry.version}
                      </span>
                      {idx === 0 && (
                        <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                          Phiên bản hiện tại
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                      {entry.date}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    {entry.title}
                  </div>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600 dark:text-slate-400">
                    {entry.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
