import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Laptop,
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

interface PWAInstallButtonProps {
  lang: AppLanguage;
  variant?: 'sidebar' | 'header' | 'landing';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  lang,
  variant = 'sidebar',
}) => {
  const isVi = lang === 'vi';
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<'desktop' | 'ios' | 'android'>(() =>
    isIOS ? 'ios' : isAndroid ? 'android' : 'desktop'
  );
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Hide automatically once running as an installed standalone app
  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setGuideTab(isIOS ? 'ios' : isAndroid ? 'android' : 'desktop');
    setShowGuide(true);
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.href : '';

  const buttonClass =
    variant === 'header'
      ? 'inline-flex items-center justify-center gap-1.5 p-2 xl:px-2.5 xl:py-1.5 rounded-lg border border-blue-200 dark:border-blue-800/80 bg-blue-50/80 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-xs font-semibold text-blue-700 dark:text-blue-300 transition-colors whitespace-nowrap shrink-0'
      : variant === 'landing'
      ? 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-400 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0'
      : 'w-full flex items-center justify-center gap-2 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/50 px-3 py-2 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors whitespace-nowrap';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={buttonClass}
        title={isVi ? 'Cài VinaOffice AI làm phần mềm trên Máy tính & Điện thoại' : 'Install VinaOffice AI App'}
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span className={variant === 'header' ? 'hidden xl:inline' : ''}>
          {isVi ? 'Cài phần mềm' : 'Install App'}
        </span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-xs p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={BRAND_LOGO_URL}
                  alt="VinaOffice AI"
                  className="w-8 h-8 min-w-8 min-h-8 aspect-square rounded-lg object-contain shrink-0 flex-none select-none"
                />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Cài đặt VinaOffice AI lên thiết bị' : 'Install VinaOffice AI App'}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isVi
                      ? 'Mở cửa sổ phần mềm riêng, chạy nhanh & hỗ trợ ngoại tuyến'
                      : 'Runs as a standalone desktop & mobile app with offline support'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {isInIframe && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
                  <p className="text-blue-900 dark:text-blue-200 leading-relaxed">
                    {isVi
                      ? 'Bạn đang xem trong khung nhúng. Hãy mở ở tab trình duyệt riêng để trình duyệt bật nút cài phần mềm 1 chạm:'
                      : 'Open in a standalone browser tab to enable 1-click native installation:'}
                  </p>
                  <a
                    href={currentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Mở tab độc lập để cài ngay' : 'Open in New Tab to Install'}</span>
                  </a>
                </div>
              )}

              {/* Platform Switcher */}
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                {[
                  { id: 'desktop' as const, icon: Laptop, label: isVi ? 'Windows / Mac' : 'Desktop' },
                  { id: 'android' as const, icon: Smartphone, label: 'Android' },
                  { id: 'ios' as const, icon: Share, label: 'iPhone / iPad' },
                ].map((tabItem) => (
                  <button
                    key={tabItem.id}
                    type="button"
                    onClick={() => setGuideTab(tabItem.id)}
                    className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold transition-colors ${
                      guideTab === tabItem.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <tabItem.icon className="w-3.5 h-3.5" />
                    <span>{tabItem.label}</span>
                  </button>
                ))}
              </div>

              {guideTab === 'desktop' && (
                <ol className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">1.</span>
                    <span>
                      {isVi ? (
                        <>
                          Trên thanh địa chỉ <strong>Chrome / Edge / Cốc Cốc</strong>, bấm biểu tượng{' '}
                          <strong>Cài đặt ứng dụng (màn hình có mũi tên ↓)</strong> ở góc phải.
                        </>
                      ) : (
                        <>
                          In <strong>Chrome / Edge</strong>, click the <strong>Install icon</strong> on the right side
                          of the address bar.
                        </>
                      )}
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">2.</span>
                    <span>
                      {isVi ? (
                        <>
                          Hoặc mở menu <strong>⋮ → Lưu và chia sẻ → Cài đặt VinaOffice AI</strong> → xác nhận{' '}
                          <strong>Cài đặt (Install)</strong>. Biểu tượng sẽ xuất hiện ngay trên Desktop &amp; Taskbar.
                        </>
                      ) : (
                        <>
                          Or open menu <strong>⋮ → Save and Share → Install VinaOffice AI</strong> and confirm.
                        </>
                      )}
                    </span>
                  </li>
                </ol>
              )}

              {guideTab === 'android' && (
                <ol className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">1.</span>
                    <span>
                      {isVi ? (
                        <>
                          Mở liên kết bằng <strong>Google Chrome</strong> trên điện thoại Android.
                        </>
                      ) : (
                        <>Open this link in <strong>Google Chrome</strong> on Android.</>
                      )}
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">2.</span>
                    <span>
                      {isVi ? (
                        <>
                          Nhấn nút menu <strong>⋮</strong> (góc trên phải) → chọn{' '}
                          <strong>Cài đặt ứng dụng (Install app)</strong> hoặc <strong>Thêm vào MH chính</strong>.
                        </>
                      ) : (
                        <>Tap menu <strong>⋮</strong> → select <strong>Install app</strong>.</>
                      )}
                    </span>
                  </li>
                </ol>
              )}

              {guideTab === 'ios' && (
                <ol className="space-y-2 text-slate-700 dark:text-slate-300 leading-relaxed">
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">1.</span>
                    <span>
                      {isVi ? (
                        <>
                          Mở trang bằng trình duyệt <strong>Safari</strong> trên iPhone / iPad.
                        </>
                      ) : (
                        <>Open this page in <strong>Safari</strong> on iPhone / iPad.</>
                      )}
                    </span>
                  </li>
                  <li className="flex gap-2">
                    <span className="font-mono font-bold text-blue-600">2.</span>
                    <span>
                      {isVi ? (
                        <>
                          Nhấn nút <strong>Chia sẻ (Share)</strong> ở thanh công cụ dưới → cuộn xuống chọn{' '}
                          <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong> → bấm <strong>Thêm</strong>.
                        </>
                      ) : (
                        <>
                          Tap the <strong>Share</strong> button → scroll down and choose{' '}
                          <strong>Add to Home Screen</strong>.
                        </>
                      )}
                    </span>
                  </li>
                </ol>
              )}

              {/* Copy Link for Mobile */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(currentUrl).catch(() => {});
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrl ? (isVi ? 'Đã chép liên kết!' : 'Link copied!') : isVi ? 'Chép link cài trên ĐT' : 'Copy App Link'}</span>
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
