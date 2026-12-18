import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  GitBranch,
  Laptop,
  Monitor,
  RefreshCw,
  Share,
  Smartphone,
  WifiOff,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { AppLanguage } from '../types';
import { t } from '../i18n';
import { BRAND_LOGO_URL } from '../constants/branding';
import { downloadBlob } from '../utils/officeIO';
import {
  DEFAULT_APP_URL,
  generateMacInstallerZip,
  generateWindowsInstallerZip,
} from '../utils/appInstallerPackager';

interface PWAInstallButtonProps {
  lang: AppLanguage;
  variant?: 'sidebar' | 'header' | 'landing';
}

type PlatformTab = 'windows' | 'macos' | 'ios' | 'android' | 'autoupdate';

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'sidebar',
}) => {
  const isVi = lang === 'vi';
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<PlatformTab>(() => {
    if (isIOS) return 'ios';
    if (isAndroid) return 'android';
    if (typeof navigator !== 'undefined' && /macintosh|mac os x/i.test(navigator.userAgent)) {
      return 'macos';
    }
    return 'windows';
  });
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [useCurrentOrigin, setUseCurrentOrigin] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState('');

  // Keep button available in header/landing if not standalone, hide when already running standalone
  if (isInstalled) return null;

  const currentOriginUrl =
    typeof window !== 'undefined' ? window.location.origin : DEFAULT_APP_URL;
  const targetAppUrl = useCurrentOrigin ? currentOriginUrl : DEFAULT_APP_URL;

  const handleClick = () => {
    const isMac =
      typeof navigator !== 'undefined' && /macintosh|mac os x/i.test(navigator.userAgent);
    setGuideTab(isIOS ? 'ios' : isAndroid ? 'android' : isMac ? 'macos' : 'windows');
    setStatusMsg('');
    setShowGuide(true);
  };

  const handleDirectPwaInstall = async () => {
    if (!isInstallable) return;
    const accepted = await install();
    if (accepted) {
      setShowGuide(false);
    }
  };

  const handleDownloadWindows = async () => {
    setDownloadingKey('windows');
    setStatusMsg('');
    try {
      const zipBlob = await generateWindowsInstallerZip(targetAppUrl);
      downloadBlob(zipBlob, 'VinaOffice-AI-Windows-Setup.zip');
      setStatusMsg(
        isVi
          ? 'Đã tải gói cài đặt Windows (.ZIP) kèm Icon .ICO và Shortcut Desktop + Start Menu!'
          : 'Downloaded Windows installer (.ZIP) with .ICO icon and Desktop + Start Menu shortcuts!'
      );
    } catch {
      window.location.href = '/installers/VinaOffice-AI-Windows-Setup.zip';
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadMac = async () => {
    setDownloadingKey('macos');
    setStatusMsg('');
    try {
      const zipBlob = await generateMacInstallerZip(targetAppUrl);
      downloadBlob(zipBlob, 'VinaOffice-AI-macOS-Setup.zip');
      setStatusMsg(
        isVi
          ? 'Đã tải gói cài đặt macOS (.ZIP) tạo ứng dụng VinaOffice AI.app kèm Icon và Desktop Shortcut!'
          : 'Downloaded macOS installer (.ZIP) creating VinaOffice AI.app with Icon and Desktop Shortcut!'
      );
    } catch {
      window.location.href = '/installers/VinaOffice-AI-macOS-Setup.zip';
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadIosProfile = () => {
    setDownloadingKey('ios');
    setStatusMsg(
      isVi
        ? 'Đang tải hồ sơ iOS (.mobileconfig)... Sau khi bấm Cho phép, vào Cài đặt → Đã tải về hồ sơ → Cài đặt.'
        : 'Downloading iOS profile (.mobileconfig)... After tapping Allow, open Settings → Profile Downloaded → Install.'
    );
    const endpoint = `/api/installers/ios.mobileconfig?url=${encodeURIComponent(targetAppUrl)}`;
    const link = document.createElement('a');
    link.href = endpoint;
    link.download = 'VinaOffice-AI-iOS.mobileconfig';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => setDownloadingKey(null), 900);
  };

  const buttonClass =
    variant === 'header'
      ? 'inline-flex items-center justify-center gap-1.5 p-2 xl:px-2.5 xl:py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors whitespace-nowrap shrink-0'
      : variant === 'landing'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0'
      : 'w-full flex items-center justify-center gap-1.5 lg:gap-2 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-2 lg:px-3 py-1.5 lg:py-2 text-[11px] lg:text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={buttonClass}
        title={
          isVi
            ? 'Tải bộ cài đặt VinaOffice AI cho Windows, macOS, iOS & Android (có Icon + Shortcut + Tự cập nhật)'
            : 'Download VinaOffice AI Installers for Windows, macOS, iOS & Android'
        }
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        {variant === 'sidebar' ? (
          <>
            <span className="lg:hidden">{isVi ? 'Cài App' : 'Install'}</span>
            <span className="hidden lg:inline">{isVi ? 'Cài phần mềm' : 'Install App'}</span>
          </>
        ) : (
          <span className={variant === 'header' ? 'hidden xl:inline' : ''}>
            {isVi ? 'Cài phần mềm' : 'Install App'}
          </span>
        )}
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-9 h-9 min-w-9 min-h-9 aspect-square rounded-xl object-contain shrink-0 select-none"
                />
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                    {isVi
                      ? 'Tải Bộ Cài Đặt VinaOffice AI Đa Nền Tảng'
                      : 'Download VinaOffice AI Installers'}
                  </h3>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                    {isVi
                      ? 'Windows · macOS · iOS · Android — Có sẵn Icon, Shortcut & Tự cập nhật từ GitHub'
                      : 'Windows · macOS · iOS · Android — Native Icon, Shortcut & GitHub Auto-Update'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                aria-label={isVi ? 'Đóng' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* 1-Click Browser PWA Install Banner (when Chromium supports it) */}
              {isInstallable && (
                <div className="p-3.5 rounded-xl bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/70 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-teal-900 dark:text-teal-200">
                      {isVi
                        ? 'Cài nhanh 1 chạm ngay trên thiết bị này'
                        : '1-Click Instant Install on this device'}
                    </div>
                    <p className="text-[11px] text-teal-700 dark:text-teal-300 mt-0.5">
                      {isVi
                        ? 'Tạo ngay icon trên Desktop/Màn hình chính & tự cập nhật mỗi khi web deploy.'
                        : 'Adds app icon & shortcut immediately with silent auto-updates.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDirectPwaInstall()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-semibold whitespace-nowrap shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Cài đặt ngay' : 'Install Now'}</span>
                  </button>
                </div>
              )}

              {/* Platform Switcher */}
              <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                {(
                  [
                    { id: 'windows', icon: Monitor, label: 'Windows' },
                    { id: 'macos', icon: Laptop, label: 'macOS' },
                    { id: 'ios', icon: Share, label: 'iOS' },
                    { id: 'android', icon: Smartphone, label: 'Android' },
                    { id: 'autoupdate', icon: RefreshCw, label: isVi ? 'Tự Update' : 'Auto-Sync' },
                  ] as const
                ).map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => {
                      setGuideTab(tabItem.id);
                      setStatusMsg('');
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      guideTab === tabItem.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <tabItem.icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tabItem.label}</span>
                  </button>
                ))}
              </div>

              {/* Target URL selector */}
              {guideTab !== 'autoupdate' && guideTab !== 'android' && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-[11px]">
                  <span className="text-slate-600 dark:text-slate-300 truncate">
                    {isVi ? 'Địa chỉ liên kết trong bộ cài:' : 'Target URL inside installer:'}{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">{targetAppUrl}</strong>
                  </span>
                  {currentOriginUrl !== DEFAULT_APP_URL && (
                    <button
                      type="button"
                      onClick={() => setUseCurrentOrigin((v) => !v)}
                      className="text-teal-700 dark:text-teal-400 hover:underline font-semibold shrink-0"
                    >
                      {useCurrentOrigin
                        ? isVi
                          ? 'Dùng tên miền chính vinaoffice.asia'
                          : 'Use vinaoffice.asia'
                        : isVi
                        ? 'Dùng link xem trước hiện tại'
                        : 'Use current preview URL'}
                    </button>
                  )}
                </div>
              )}

              {/* TAB 1: WINDOWS */}
              {guideTab === 'windows' && (
                <div className="space-y-3.5">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <h4 className="text-[13px] font-bold text-slate-900 dark:text-white">
                          {isVi
                            ? 'Bộ cài Windows 10 / 11 (Icon .ICO + Desktop & Start Menu Shortcut)'
                            : 'Windows 10 / 11 Installer (.ICO Icon + Desktop & Start Menu Shortcuts)'}
                        </h4>
                        <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                          {isVi
                            ? 'Bao gồm tệp VinaOffice.ico chuẩn đa độ phân giải, trình cài tự động Cai-Dat-VinaOffice-AI.bat mở cửa sổ ứng dụng độc lập (không thanh địa chỉ) và trình gỡ cài đặt.'
                            : 'Includes multi-resolution VinaOffice.ico, automated shortcut installer for standalone app window mode, and clean uninstaller.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDownloadWindows()}
                        disabled={downloadingKey === 'windows'}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors disabled:opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>
                          {downloadingKey === 'windows'
                            ? isVi
                              ? 'Đang đóng gói...'
                              : 'Packaging...'
                            : isVi
                            ? 'Tải VinaOffice-AI-Windows-Setup.zip'
                            : 'Download Windows Setup (.ZIP)'}
                        </span>
                      </button>
                      <a
                        href="/installers/VinaOffice.ico"
                        download="VinaOffice.ico"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-medium"
                      >
                        <span>{isVi ? 'Tải riêng Icon (.ICO)' : 'Download .ICO'}</span>
                      </a>
                    </div>
                  </div>

                  <ol className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">1.</span>
                      <span>
                        {isVi
                          ? 'Giải nén tệp .ZIP vừa tải → nhấp đúp chạy Cai-Dat-VinaOffice-AI.bat.'
                          : 'Extract the downloaded .ZIP and double-click Cai-Dat-VinaOffice-AI.bat.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">2.</span>
                      <span>
                        {isVi
                          ? 'Biểu tượng VinaOffice AI sẽ tự tạo trên Desktop và Start Menu (chuột phải → Pin to taskbar để ghim thanh tác vụ).'
                          : 'VinaOffice AI shortcut with icon is created on Desktop and Start Menu.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">3.</span>
                      <span>
                        {isVi
                          ? 'Tự động cập nhật 100% mỗi khi cập nhật GitHub — không bao giờ cần cài đặt lại.'
                          : 'Auto-updates automatically on every GitHub web deployment without reinstalling.'}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* TAB 2: MACOS */}
              {guideTab === 'macos' && (
                <div className="space-y-3.5">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
                    <div className="space-y-1">
                      <h4 className="text-[13px] font-bold text-slate-900 dark:text-white">
                        {isVi
                          ? 'Bộ cài macOS Intel & Apple Silicon (.APP + Icon .ICNS + Desktop Shortcut)'
                          : 'macOS Intel & Apple Silicon Installer (.APP + .ICNS Icon + Desktop Shortcut)'}
                      </h4>
                      <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isVi
                          ? 'Tự động tạo ứng dụng thật /Applications/VinaOffice AI.app kèm biểu tượng chuẩn Apple (.icns) và Shortcut ngoài Desktop để kéo thả vào thanh Dock.'
                          : 'Automatically builds /Applications/VinaOffice AI.app with native Apple .icns icon and a Desktop shortcut ready for your Dock.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadMac()}
                      disabled={downloadingKey === 'macos'}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-900 font-semibold transition-colors disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingKey === 'macos'
                          ? isVi
                            ? 'Đang đóng gói...'
                            : 'Packaging...'
                          : isVi
                          ? 'Tải VinaOffice-AI-macOS-Setup.zip'
                          : 'Download macOS Setup (.ZIP)'}
                      </span>
                    </button>
                  </div>

                  <ol className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">1.</span>
                      <span>
                        {isVi
                          ? 'Giải nén tệp .ZIP → chuột phải vào Install-VinaOffice-AI.command → chọn Open (Mở).'
                          : 'Unzip and right-click Install-VinaOffice-AI.command → Open.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">2.</span>
                      <span>
                        {isVi
                          ? 'Ứng dụng VinaOffice AI.app (có icon sắc nét) sẽ xuất hiện trong Applications & Desktop — kéo thẳng vào thanh Dock.'
                          : 'VinaOffice AI.app appears in Applications and Desktop — drag it to your Dock.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">3.</span>
                      <span>
                        {isVi
                          ? 'Hoặc trên macOS Sonoma/Sequoia: mở trang bằng Safari → menu File → Add to Dock.'
                          : 'Or on macOS Sonoma/Sequoia: open in Safari → File → Add to Dock.'}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* TAB 3: IOS / IPADOS */}
              {guideTab === 'ios' && (
                <div className="space-y-3.5">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-3">
                    <div className="space-y-1">
                      <h4 className="text-[13px] font-bold text-slate-900 dark:text-white">
                        {isVi
                          ? 'Hồ sơ Cài đặt iPhone / iPad (.mobileconfig · Kèm Icon Màn hình chính)'
                          : 'iPhone / iPad Configuration Profile (.mobileconfig with Home Screen Icon)'}
                      </h4>
                      <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-relaxed">
                        {isVi
                          ? 'Tệp hồ sơ chuẩn Apple Web Clip đã nhúng sẵn Icon VinaOffice AI độ phân giải cao, mở toàn màn hình không thanh địa chỉ Safari và tự cập nhật mỗi khi GitHub deploy.'
                          : 'Standard Apple Web Clip profile with embedded high-res VinaOffice AI icon, launching full-screen without Safari bars and auto-updating with every web deploy.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadIosProfile}
                      disabled={downloadingKey === 'ios'}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold transition-colors disabled:opacity-60"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {isVi
                          ? 'Tải Hồ sơ iOS (VinaOffice-AI-iOS.mobileconfig)'
                          : 'Download iOS Profile (.mobileconfig)'}
                      </span>
                    </button>
                  </div>

                  <ol className="space-y-1.5 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">1.</span>
                      <span>
                        {isVi
                          ? 'Mở bằng Safari trên iPhone/iPad → bấm nút tải hồ sơ ở trên → chọn Cho phép (Allow).'
                          : 'Open in Safari on iPhone/iPad → tap Download above → tap Allow.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">2.</span>
                      <span>
                        {isVi
                          ? 'Mở ứng dụng Cài đặt (Settings) → chọn Đã tải về hồ sơ (Profile Downloaded) → bấm Cài đặt (Install).'
                          : 'Open Settings → tap Profile Downloaded → tap Install.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">3.</span>
                      <span>
                        {isVi
                          ? 'Cách nhanh không cần hồ sơ: bấm Chia sẻ (Share) trên Safari → Thêm vào Màn hình chính (Add to Home Screen).'
                          : 'Quick alternative: tap Safari Share → Add to Home Screen.'}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* TAB 4: ANDROID */}
              {guideTab === 'android' && (
                <div className="space-y-3">
                  {isInIframe && (
                    <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-blue-900 dark:text-blue-200">
                        {isVi ? 'Mở tab độc lập để cài 1 chạm trên Android:' : 'Open in standalone tab to install:'}
                      </span>
                      <a
                        href={targetAppUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>{isVi ? 'Mở tab riêng' : 'Open Tab'}</span>
                      </a>
                    </div>
                  )}
                  <ol className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">1.</span>
                      <span>
                        {isVi
                          ? 'Mở https://www.vinaoffice.asia bằng Google Chrome trên điện thoại Android.'
                          : 'Open https://www.vinaoffice.asia in Google Chrome on Android.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">2.</span>
                      <span>
                        {isVi
                          ? 'Bấm menu ⋮ góc trên phải → chọn Cài đặt ứng dụng (Install app) → xác nhận Cài đặt.'
                          : 'Tap ⋮ menu → select Install app → confirm.'}
                      </span>
                    </li>
                    <li className="flex gap-2">
                      <span className="font-mono font-bold text-blue-600 tabular-nums">3.</span>
                      <span>
                        {isVi
                          ? 'Ứng dụng tạo biểu tượng gốc trên Màn hình chính & danh sách ứng dụng, tự đồng bộ mọi bản cập nhật từ GitHub.'
                          : 'Creates a native launcher icon and auto-updates from GitHub deployments.'}
                      </span>
                    </li>
                  </ol>
                </div>
              )}

              {/* TAB 5: GITHUB AUTO-UPDATE */}
              {guideTab === 'autoupdate' && (
                <div className="space-y-3 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-900/70 space-y-1.5">
                    <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-200">
                      <GitBranch className="w-4 h-4 shrink-0" />
                      <span>
                        {isVi
                          ? 'Cập nhật 1 lần trên GitHub → Tự động lên bản mới trên mọi máy (Không cần cài lại)'
                          : 'Push once to GitHub → Auto-updates across Windows, macOS & iOS without reinstalling'}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-emerald-800 dark:text-emerald-300">
                      {isVi
                        ? 'Cả 3 bộ cài Windows, macOS và iOS đều chạy kiến trúc Web App độc lập kết hợp PWA Service Worker tự động kiểm tra bản mới mỗi 15 phút và ngay khi mở lại ứng dụng.'
                        : 'All Windows, macOS, and iOS installers wrap the live PWA with automatic background Service Worker update checks every 15 minutes and on app focus.'}
                    </p>
                  </div>

                  <div className="space-y-2 text-[11.5px]">
                    <p>
                      <strong className="text-slate-900 dark:text-white">
                        {isVi ? '1. Cập nhật tính năng & giao diện hàng ngày (0 bước cài lại):' : '1. Daily Feature & UI Updates (Zero Reinstall):'}
                      </strong>{' '}
                      {isVi
                        ? 'Chỉ cần push code lên GitHub để triển khai web (vinaoffice.asia). Tất cả người dùng Windows, macOS, iOS và Android mở ứng dụng lên là tự động nhận phiên bản mới nhất.'
                        : 'Simply push code to GitHub to redeploy vinaoffice.asia. Every installed Windows, macOS, iOS, and Android client receives the update automatically on next launch.'}
                    </p>
                    <p>
                      <strong className="text-slate-900 dark:text-white">
                        {isVi ? '2. Tự động build & nâng cấp file .EXE / .DMG qua GitHub Actions:' : '2. Automatic Native .EXE / .DMG Auto-Updates via GitHub Actions:'}
                      </strong>{' '}
                      {isVi
                        ? 'Mỗi khi bạn đẩy code mới lên nhánh main trên GitHub, quy trình .github/workflows/build-desktop-installers.yml sẽ tự tăng phiên bản (v1.2.x), build bộ cài Windows (.exe + latest.yml) và macOS (.dmg/.zip + latest-mac.yml) rồi phát hành lên GitHub Releases để mọi phần mềm đã cài tự tải và nâng cấp ngầm.'
                        : 'Every push to main automatically increments the version, builds Windows (.exe + latest.yml) and macOS (.dmg/.zip + latest-mac.yml) installers via GitHub Actions, and publishes to GitHub Releases so installed apps auto-update silently.'}
                    </p>
                  </div>
                </div>
              )}

              {statusMsg && (
                <div className="px-3.5 py-2.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 text-[11.5px] font-medium">
                  {statusMsg}
                </div>
              )}

              {/* Footer */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(targetAppUrl).catch(() => {});
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                >
                  {copiedUrl ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedUrl
                      ? isVi
                        ? 'Đã sao chép liên kết!'
                        : 'Link copied!'
                      : isVi
                      ? 'Chép link cài trên ĐT'
                      : 'Copy App Link'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold"
                >
                  {t(lang, 'close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC<{ lang: AppLanguage }> = ({ lang }) => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg max-w-md">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>{t(lang, 'offlineBanner')}</span>
    </div>
  );
};
