import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  Laptop,
  Monitor,
  QrCode,
  Share,
  ShieldCheck,
  Smartphone,
  Terminal,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { usePWAInstall, type DetectedOS } from '../hooks/usePWAInstall';
import { isDemoMode } from '../utils/workspaceMode';
import { NexoBrandMark } from './ui/NexoBrandMark';

type PlatformTab = 'windows' | 'macos' | 'ios' | 'android' | 'kits';

export interface AppInstallersCenterProps {
  lang: Language;
  variant?: 'page' | 'modal' | 'embedded';
  onClose?: () => void;
  onBackToApp?: () => void;
  onOpenLogin?: () => void;
  isAuthenticated?: boolean;
}

const OS_LABEL: Record<DetectedOS, { vi: string; en: string }> = {
  windows: { vi: 'Windows', en: 'Windows' },
  macos: { vi: 'macOS', en: 'macOS' },
  ios: { vi: 'iPhone / iPad (iOS)', en: 'iPhone / iPad (iOS)' },
  android: { vi: 'Android', en: 'Android' },
  linux: { vi: 'Linux', en: 'Linux' },
  unknown: { vi: 'Thiết bị của bạn', en: 'Your device' },
};

function defaultTabFromOs(os: DetectedOS): PlatformTab {
  if (os === 'windows' || os === 'macos' || os === 'ios' || os === 'android') {
    return os;
  }
  return 'windows';
}

export const AppInstallersCenter: React.FC<AppInstallersCenterProps> = ({
  lang,
  variant = 'embedded',
  onClose,
  onBackToApp,
  onOpenLogin,
  isAuthenticated = false,
}) => {
  const isEn = lang === 'en';
  const { isInstallable, isInstalled, os, browser, install } = usePWAInstall();
  const demoActive = isDemoMode();
  const [activeTab, setActiveTab] = useState<PlatformTab>(() => defaultTabFromOs(os));
  const [targetEnv, setTargetEnv] = useState<'production' | 'demo'>(() =>
    demoActive ? 'demo' : 'production'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [installingPwa, setInstallingPwa] = useState(false);
  const [pwaFeedback, setPwaFeedback] = useState<string>('');

  const origin = useMemo(() => {
    if (typeof window === 'undefined') return 'https://nexoerp.asia';
    return window.location.origin;
  }, []);

  const querySuffix = useMemo(() => {
    const params = new URLSearchParams();
    params.set('origin', origin);
    if (targetEnv === 'demo') params.set('env', 'demo');
    return `?${params.toString()}`;
  }, [origin, targetEnv]);

  const downloadPageUrl = useMemo(() => {
    return targetEnv === 'demo' ? `${origin}/tai-ung-dung?env=demo` : `${origin}/tai-ung-dung`;
  }, [origin, targetEnv]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(downloadPageUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [downloadPageUrl]);

  const handleInstallPwaNow = async () => {
    setInstallingPwa(true);
    setPwaFeedback('');
    try {
      const accepted = await install();
      if (accepted) {
        setPwaFeedback(
          isEn
            ? 'NEXO has been added to your device. You can launch it directly from your desktop or home screen.'
            : 'Đã cài đặt NEXO thành công. Bạn có thể mở ngay từ màn hình chính hoặc thanh ứng dụng.'
        );
      }
    } finally {
      setInstallingPwa(false);
    }
  };

  const handleCopyDownloadLink = async () => {
    try {
      await navigator.clipboard.writeText(downloadPageUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyMacTerminalCmd = async () => {
    const cmd = `curl -fsSL "${origin}/api/installers/macos${querySuffix}" -o /tmp/install-nexo.command && chmod +x /tmp/install-nexo.command && /tmp/install-nexo.command`;
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      window.setTimeout(() => setCopiedCmd(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const windowsUrl = `/api/installers/windows${querySuffix}`;
  const macosUrl = `/api/installers/macos${querySuffix}`;
  const iosProfileUrl = `/api/installers/ios-profile${querySuffix}`;
  const electronKitUrl = `/api/installers/electron-kit${querySuffix}`;
  const mobileKitUrl = `/api/installers/mobile-kit${querySuffix}`;

  const tabs: Array<{ id: PlatformTab; label: string; icon: React.ReactNode }> = [
    { id: 'windows', label: 'Windows', icon: <Monitor className="w-4 h-4" /> },
    { id: 'macos', label: 'macOS', icon: <Laptop className="w-4 h-4" /> },
    { id: 'ios', label: 'iPhone / iPad', icon: <Smartphone className="w-4 h-4" /> },
    { id: 'android', label: 'Android', icon: <Smartphone className="w-4 h-4" /> },
    {
      id: 'kits',
      label: isEn ? 'EXE / DMG / APK Kit' : 'Đóng gói EXE · DMG · APK',
      icon: <FolderArchive className="w-4 h-4" />,
    },
  ];

  const renderContent = () => (
    <div className="space-y-6">
      {/* Top Overview Bar: Detected Device + Environment Target */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Detected device' : 'Thiết bị hiện tại'}:</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {OS_LABEL[os][lang]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v2.6.0</span>
            <span aria-hidden="true">·</span>
            <span>
              {isInstalled
                ? isEn
                  ? 'Running as installed app'
                  : 'Đang chạy dạng ứng dụng đã cài'
                : isEn
                  ? 'Windows · macOS · iOS · Android'
                  : 'Hỗ trợ Windows · macOS · iOS · Android'}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
            {isEn
              ? 'Install NEXO ERP on Desktop & Mobile'
              : 'Bộ cài đặt NEXO ERP cho Windows, macOS, iOS & Android'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {isEn
              ? 'Install NEXO as a standalone borderless application with offline POS caching, real-time cloud sync, and instant desktop or home screen launch.'
              : 'Cài NEXO thành ứng dụng độc lập có biểu tượng ngoài màn hình, hỗ trợ bán hàng POS ngoại tuyến, tự động cập nhật bản mới và đồng bộ tức thì.'}
          </p>
        </div>

        {/* Target Environment Switcher (Production vs Demo) */}
        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <div
            role="group"
            aria-label={isEn ? 'Target workspace environment' : 'Môi trường kết nối bộ cài'}
            className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700"
          >
            <button
              type="button"
              onClick={() => setTargetEnv('production')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                targetEnv === 'production'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isEn ? 'Production App' : 'Bản Production'}
            </button>
            <button
              type="button"
              onClick={() => setTargetEnv('demo')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                targetEnv === 'demo'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isEn ? 'Demo Sandbox' : 'Bản Demo (/demo)'}
            </button>
          </div>
          {isInstallable && !isInstalled && (
            <button
              type="button"
              disabled={installingPwa}
              onClick={handleInstallPwaNow}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>
                {installingPwa
                  ? isEn
                    ? 'Installing...'
                    : 'Đang cài đặt...'
                  : isEn
                    ? 'Instant 1-Click Install'
                    : 'Cài ngay 1 chạm trên máy này'}
              </span>
            </button>
          )}
        </div>
      </div>

      {pwaFeedback && (
        <div className="flex items-center gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 px-4 py-3 text-xs font-medium text-emerald-800 dark:text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <span>{pwaFeedback}</span>
        </div>
      )}

      {/* Quick 4-Platform Download Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Windows Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
            activeTab === 'windows'
              ? 'border-indigo-500 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Monitor className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">Windows 10 / 11</h3>
              </div>
              {os === 'windows' && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Recommended' : 'Máy này'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Creates Desktop & Start Menu shortcuts with crisp NEXO icon and standalone window.'
                : 'Tự tạo biểu tượng Desktop & Start Menu chạy cửa sổ độc lập không thanh trình duyệt.'}
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
              .bat · 64-bit · Edge/Chrome
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={windowsUrl}
              download
              onClick={() => setActiveTab('windows')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'Download Setup' : 'Tải bộ cài Win'}</span>
            </a>
            <button
              type="button"
              onClick={() => setActiveTab('windows')}
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Guide' : 'Chi tiết'}
            </button>
          </div>
        </div>

        {/* macOS Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
            activeTab === 'macos'
              ? 'border-indigo-500 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Laptop className="w-4 h-4 text-slate-800 dark:text-slate-200 shrink-0" />
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">macOS</h3>
              </div>
              {os === 'macos' && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Recommended' : 'Máy này'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Installs NEXO ERP.app into Applications with Retina icon for Spotlight & Dock.'
                : 'Tạo gói NEXO ERP.app trong Applications kèm biểu tượng Retina, mở bằng Spotlight & Dock.'}
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
              .command → .app · M1–M4 / Intel
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={macosUrl}
              download
              onClick={() => setActiveTab('macos')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'Download Mac' : 'Tải bộ cài Mac'}</span>
            </a>
            <button
              type="button"
              onClick={() => setActiveTab('macos')}
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Guide' : 'Chi tiết'}
            </button>
          </div>
        </div>

        {/* iOS Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
            activeTab === 'ios'
              ? 'border-indigo-500 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-slate-900 dark:text-white shrink-0" />
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">iOS / iPadOS</h3>
              </div>
              {os === 'ios' && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Recommended' : 'Máy này'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Apple Configuration Profile (.mobileconfig) installs a full-screen NEXO app icon on iPhone & iPad.'
                : 'Cài qua hồ sơ Apple (.mobileconfig) hoặc 2 chạm Safari để có ứng dụng toàn màn hình trên iPhone.'}
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
              .mobileconfig · iOS 15+ · Safari
            </div>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={iosProfileUrl}
              onClick={() => setActiveTab('ios')}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isEn ? 'iOS Profile' : 'Tải cài iOS'}</span>
            </a>
            <button
              type="button"
              onClick={() => setActiveTab('ios')}
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              {isEn ? 'Guide' : 'Chi tiết'}
            </button>
          </div>
        </div>

        {/* Android Card */}
        <div
          className={`rounded-xl border p-4 flex flex-col justify-between gap-4 transition-colors ${
            activeTab === 'android'
              ? 'border-indigo-500 bg-indigo-50/40 dark:border-indigo-500 dark:bg-indigo-950/20'
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <h3 className="text-sm font-bold text-slate-950 dark:text-white">Android</h3>
              </div>
              {os === 'android' && (
                <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
                  {isEn ? 'Recommended' : 'Máy này'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? '1-tap native install via Chrome/Samsung Internet into App Drawer, plus APK/Play Store packaging kit.'
                : 'Cài 1 chạm vào ngăn ứng dụng qua Chrome/Samsung Internet, kèm gói đóng gói .APK/.AAB.'}
            </p>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums pt-0.5">
              PWA Native · APK/AAB Kit · Android 9+
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isInstallable && os === 'android' ? (
              <button
                type="button"
                disabled={installingPwa}
                onClick={handleInstallPwaNow}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isEn ? 'Install Now' : 'Cài ngay Android'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('android')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors cursor-pointer"
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>{isEn ? 'Install Android' : 'Cài trên Android'}</span>
              </button>
            )}
            <a
              href={mobileKitUrl}
              download
              className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              title={isEn ? 'Download APK / Play Store packaging kit' : 'Tải gói đóng gói APK / Google Play'}
            >
              APK Kit
            </a>
          </div>
        </div>
      </div>

      {/* Detailed Platform Instructions + Mobile QR Side-by-Side */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left 8 Cols: Interactive Tab Detail */}
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto no-scrollbar">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            {activeTab === 'windows' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {isEn ? 'Windows 10 / 11 Installation Guide' : 'Hướng dẫn cài đặt trên Windows 10 / 11'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {isEn
                      ? 'Choose instant 1-click installer (.bat) or install directly from Microsoft Edge / Google Chrome.'
                      : 'Chạy 1 tệp cài đặt duy nhất để tự động tạo lối tắt Desktop, Start Menu và công cụ gỡ cài đặt.'}
                  </p>
                </div>
                <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
                  <li>
                    {isEn ? 'Click ' : 'Bấm '}
                    <strong>{isEn ? 'Download Setup' : 'Tải bộ cài Win'}</strong>
                    {isEn
                      ? ' to save NEXO-Setup-Windows.bat.'
                      : ' để tải tệp NEXO-Setup-Windows.bat về máy.'}
                  </li>
                  <li>
                    {isEn
                      ? 'Double-click the file (if Windows SmartScreen appears, click "More info" → "Run anyway").'
                      : 'Nhấp đúp để chạy tệp (nếu hiện cảnh báo SmartScreen, bấm "Thông tin thêm / More info" → "Vẫn chạy / Run anyway").'}
                  </li>
                  <li>
                    {isEn
                      ? 'NEXO ERP icon is automatically added to Desktop & Start Menu and launches immediately in standalone mode.'
                      : 'Biểu tượng NEXO ERP sẽ tự xuất hiện trên màn hình Desktop & Start Menu và tự động mở ngay dạng phần mềm độc lập.'}
                  </li>
                </ol>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={windowsUrl}
                    download
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Download NEXO-Setup-Windows.bat' : 'Tải NEXO-Setup-Windows.bat'}</span>
                  </a>
                  {isInstallable && (
                    <button
                      type="button"
                      onClick={handleInstallPwaNow}
                      className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                    >
                      <span>{isEn ? 'Install via Browser' : 'Cài trực tiếp qua Edge / Chrome'}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'macos' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {isEn ? 'macOS Installation Guide (Apple Silicon & Intel)' : 'Hướng dẫn cài đặt trên macOS (M1–M4 & Intel)'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {isEn
                      ? 'Creates a native NEXO ERP.app bundle inside /Applications with Retina icon and Dock support.'
                      : 'Tạo ứng dụng chuẩn NEXO ERP.app trong thư mục Applications hoặc thêm thẳng vào thanh Dock qua Safari.'}
                  </p>
                </div>
                <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
                  <li>
                    <strong>{isEn ? 'Option 1 (Native .app Installer):' : 'Cách 1 (Bộ cài tạo NEXO ERP.app):'}</strong>{' '}
                    {isEn
                      ? 'Download NEXO-Install-macOS.command, right-click → Open (or paste the Terminal command below).'
                      : 'Tải NEXO-Install-macOS.command, nhấn chuột phải → Mở (Open), hoặc dán lệnh nhanh vào Terminal bên dưới.'}
                  </li>
                  <li>
                    <strong>{isEn ? 'Option 2 (Safari Sonoma/Sequoia):' : 'Cách 2 (Safari macOS 14+ không cần tải file):'}</strong>{' '}
                    {isEn
                      ? 'In Safari menu bar, choose File → Add to Dock… → Add.'
                      : 'Trên thanh menu Safari chọn Tệp (File) → Thêm vào Dock… (Add to Dock) → Thêm.'}
                  </li>
                </ol>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={macosUrl}
                    download
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Download NEXO-Install-macOS.command' : 'Tải NEXO-Install-macOS.command'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyMacTerminalCmd}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                  >
                    {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Terminal className="w-3.5 h-3.5" />}
                    <span>
                      {copiedCmd
                        ? isEn
                          ? 'Copied Terminal command'
                          : 'Đã copy lệnh Terminal'
                        : isEn
                          ? 'Copy 1-Line Terminal Install'
                          : 'Copy lệnh cài 1 dòng Terminal'}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'ios' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {isEn ? 'iPhone & iPad (iOS / iPadOS) Installation' : 'Hướng dẫn cài đặt trên iPhone & iPad (iOS)'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {isEn
                      ? 'Use Safari on your iPhone/iPad (or scan the QR code on the right) to install NEXO full-screen.'
                      : 'Mở bằng Safari trên iPhone/iPad (hoặc quét mã QR bên phải) để cài biểu tượng toàn màn hình.'}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {isEn ? 'Method A · Apple Profile (.mobileconfig)' : 'Cách A · Hồ sơ cài đặt Apple (.mobileconfig)'}
                    </div>
                    <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                      <li>{isEn ? 'Open this page in Safari and tap "Download iOS Profile" → Allow.' : 'Mở trên Safari, bấm "Tải hồ sơ iOS (.mobileconfig)" → Cho phép.'}</li>
                      <li>{isEn ? 'Open iPhone Settings → Profile Downloaded → Install.' : 'Vào Cài đặt iPhone → Đã tải về hồ sơ → Cài đặt (nhập mật khẩu máy).'}</li>
                      <li>{isEn ? 'NEXO ERP app appears directly on your Home Screen.' : 'Ứng dụng NEXO ERP xuất hiện ngay trên Màn hình chính.'}</li>
                    </ol>
                  </div>
                  <div className="space-y-2 border-t border-slate-200 dark:border-slate-800 pt-3">
                    <div className="text-xs font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <Share className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>{isEn ? 'Method B · Safari 2-Tap Home Screen' : 'Cách B · Cài nhanh 2 chạm trên Safari'}</span>
                    </div>
                    <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                      <li>{isEn ? 'Tap the Share icon at the bottom bar of Safari.' : 'Bấm biểu tượng Chia sẻ (ô vuông có mũi tên lên) ở thanh dưới Safari.'}</li>
                      <li>{isEn ? 'Scroll down and tap "Add to Home Screen".' : 'Cuộn xuống chọn "Thêm vào MH chính" (Add to Home Screen).'}</li>
                      <li>{isEn ? 'Tap "Add" to launch full-screen with offline support.' : 'Bấm "Thêm" để mở toàn màn hình như app gốc.'}</li>
                    </ol>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <a
                    href={iosProfileUrl}
                    className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Download iOS Profile (.mobileconfig)' : 'Tải hồ sơ iOS (.mobileconfig)'}</span>
                  </a>
                </div>
              </div>
            )}

            {activeTab === 'android' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {isEn ? 'Android Installation (Samsung, Xiaomi, Oppo, Pixel...)' : 'Hướng dẫn cài đặt trên Android (Samsung, Xiaomi, Oppo...)'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                    {isEn
                      ? 'Installs natively as a WebAPK into your Android App Drawer with push notifications and offline POS.'
                      : 'Android hỗ trợ cài NEXO trực tiếp thành ứng dụng chuẩn WebAPK trong ngăn ứng dụng, nhận thông báo đẩy và bán hàng ngoại tuyến.'}
                  </p>
                </div>
                <ol className="space-y-2 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
                  <li>
                    {isEn
                      ? 'Scan the QR code on the right with your Android phone and open with Google Chrome.'
                      : 'Dùng camera điện thoại Android quét mã QR bên phải để mở bằng trình duyệt Chrome.'}
                  </li>
                  <li>
                    {isEn
                      ? 'Tap "Install NEXO App" below (or tap Chrome ⋮ menu → "Install app" / "Add to Home screen").'
                      : 'Bấm nút "Cài ứng dụng ngay" (hoặc bấm dấu ⋮ góc phải trên Chrome → "Cài đặt ứng dụng").'}
                  </li>
                  <li>
                    {isEn
                      ? 'Wait 3 seconds for Android to package and place the NEXO icon directly in your App Drawer.'
                      : 'Chờ 3 giây để Android tự đóng gói và đưa biểu tượng NEXO vào danh sách ứng dụng.'}
                  </li>
                </ol>
                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {isInstallable ? (
                    <button
                      type="button"
                      disabled={installingPwa}
                      onClick={handleInstallPwaNow}
                      className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Install Android App Now' : 'Cài ứng dụng Android ngay'}</span>
                    </button>
                  ) : (
                    <a
                      href={mobileKitUrl}
                      download
                      className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                    >
                      <FolderArchive className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Download Android APK / Play Store Kit (.zip)' : 'Tải gói đóng gói .APK / Google Play (.zip)'}</span>
                    </a>
                  )}
                  {browser === 'chrome' && os === 'android' && !isInstallable && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {isEn
                        ? 'Tip: Tap Chrome ⋮ menu → "Install app"'
                        : 'Mẹo: Bấm dấu ⋮ ở góc phải trên Chrome → "Cài đặt ứng dụng"'}
                    </span>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'kits' && (
              <div className="space-y-3.5">
                <div>
                  <h4 className="text-base font-bold text-slate-950 dark:text-white">
                    {isEn
                      ? 'Enterprise Store Packaging Kits (.EXE · .DMG · .APK · .AAB · .IPA)'
                      : 'Bộ đóng gói doanh nghiệp xuất file .EXE · .DMG · .APK · .AAB · .IPA'}
                  </h4>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                    {isEn
                      ? 'Pre-configured Electron (Windows/macOS) and Capacitor + TWA (Android/iOS) project archives pointing directly to your live NEXO URL with branded app icons included.'
                      : 'Gói dự án đã cấu hình sẵn địa chỉ máy chủ và biểu tượng thương hiệu NEXO để đội IT xuất file cài đặt gốc nộp lên Google Play, Apple App Store hoặc triển khai nội bộ.'}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-slate-950 dark:text-white">
                      Electron Desktop Kit (.EXE & .DMG)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Includes main.js, preload.js, electron-builder config & 512px icon. Run npm run build:win or build:mac.'
                        : 'Gồm sẵn main.js, preload.js, cấu hình NSIS (.exe) & Universal DMG (.dmg) kèm icon 512px. Chạy npm run build:win hoặc build:mac.'}
                    </p>
                    <a
                      href={electronKitUrl}
                      download
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>NEXO-Desktop-EXE-DMG-Kit.zip</span>
                    </a>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                    <div className="text-xs font-bold text-slate-950 dark:text-white">
                      Capacitor & TWA Mobile Kit (.APK / .AAB / .IPA)
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Includes capacitor.config.ts, Google Bubblewrap twa-manifest.json & app icons ready for Android Studio and Xcode.'
                        : 'Gồm sẵn capacitor.config.ts, twa-manifest.json và bộ icon chuẩn để xuất .apk / .aab trên Android Studio và .ipa trên Xcode.'}
                    </p>
                    <a
                      href={mobileKitUrl}
                      download
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap transition-colors"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>NEXO-Mobile-Android-iOS-Kit.zip</span>
                    </a>
                  </div>
                </div>

                <div className="rounded-lg border border-indigo-200 dark:border-indigo-900/70 bg-indigo-50/50 dark:bg-indigo-950/25 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="text-xs font-bold text-slate-950 dark:text-white">
                      {isEn
                        ? 'GitHub Actions Cloud Auto-Build (.EXE · .DMG · .APK · .AAB · .IPA)'
                        : 'Tự động biên dịch trên GitHub Actions (.EXE · .DMG · .APK · .AAB · .IPA)'}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {isEn
                        ? 'Workflow .github/workflows/build-installers.yml is ready in this repo. Push to GitHub → Actions → Run workflow (or push tag v2.6.0) to auto-build all 4 platforms and attach binaries to GitHub Releases.'
                        : 'Workflow .github/workflows/build-installers.yml đã tích hợp sẵn trong mã nguồn. Đẩy lên GitHub → mở tab Actions → bấm "Run workflow" (hoặc đẩy tag v2.6.0) để tự động biên dịch cả 4 hệ điều hành và xuất GitHub Release.'}
                    </p>
                  </div>
                  {import.meta.env.VITE_GITHUB_RELEASES_URL && (
                    <a
                      href={import.meta.env.VITE_GITHUB_RELEASES_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap shrink-0 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{isEn ? 'Open GitHub Releases' : 'Mở GitHub Releases'}</span>
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                {isEn
                  ? 'Zero manual updates — desktop & mobile apps stay synced automatically.'
                  : 'Tự động đồng bộ phiên bản mới nhất — không cần gỡ cài lại mỗi lần nâng cấp.'}
              </span>
            </span>
            <span className="font-mono tabular-nums truncate max-w-[260px]">{origin}</span>
          </div>
        </div>

        {/* Right 4 Cols: Live Mobile QR Code Card */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center justify-between text-center gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-950 dark:text-white">
              {isEn ? 'Scan QR to Install on Phone' : 'Quét mã QR để cài trên Điện thoại'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isEn
                ? 'Point your iPhone or Android camera here to open the installer page immediately.'
                : 'Mở Camera trên iPhone hoặc Android quét mã bên dưới để tải bộ cài cho điện thoại.'}
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3">
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={isEn ? 'QR code to download NEXO mobile app' : 'Mã QR tải ứng dụng NEXO trên điện thoại'}
                className="w-44 h-44 object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-44 h-44 flex items-center justify-center text-slate-400">
                <QrCode className="w-10 h-10" />
              </div>
            )}
          </div>

          <div className="w-full space-y-2">
            <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate px-2">
              {downloadPageUrl}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyDownloadLink}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copiedLink
                    ? isEn
                      ? 'Link copied'
                      : 'Đã copy link'
                    : isEn
                      ? 'Copy install link'
                      : 'Copy link gửi nhân viên'}
                </span>
              </button>
              {variant !== 'page' && (
                <a
                  href="/tai-ung-dung"
                  className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  title={isEn ? 'Open standalone download page' : 'Mở trang tải ứng dụng riêng'}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Download NEXO Installers' : 'Tải bộ cài đặt NEXO'}
      >
        <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 sm:p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <NexoBrandMark size="sm" tone="auto" />
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Multi-Platform Installers' : 'Trung tâm Cài đặt Đa nền tảng'}
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                aria-label={isEn ? 'Close' : 'Đóng'}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          {renderContent()}
        </div>
      </div>
    );
  }

  if (variant === 'page') {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        <header className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-950/95 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
            <a href="/" className="whitespace-nowrap shrink-0">
              <NexoBrandMark size="md" tone="auto" />
            </a>
            <div className="flex items-center gap-2.5 shrink-0">
              {isAuthenticated && onBackToApp ? (
                <button
                  type="button"
                  onClick={onBackToApp}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Back to Workspace' : 'Quay lại hệ thống'}</span>
                </button>
              ) : (
                <>
                  <a
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Home' : 'Trang chủ'}</span>
                  </a>
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      <span>{isEn ? 'Sign In' : 'Đăng nhập'}</span>
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-10">
          {renderContent()}
        </main>
      </div>
    );
  }

  return (
    <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
      {renderContent()}
    </section>
  );
};
