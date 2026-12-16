import React, { useEffect, useState } from 'react';
import { signInWithPopup, signInWithRedirect } from 'firebase/auth';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Layers,
  Lock,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { auth, FIREBASE_PROJECT_ID, googleProvider } from '../firebase';
import { getT } from '../i18n';
import type { Language, MemberSessionUser, ThemeMode } from '../types';
import { verifyTotpCode } from '../utils/totpUtils';
import { NexoBrandMark } from './ui/NexoBrandMark';

interface AuthGateProps {
  mode: 'login' | 'twofa';
  lang: Language;
  theme: ThemeMode;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  twoFactorSecret?: string;
  userEmail?: string;
  onTwoFactorSuccess?: () => void;
  onMemberLoginSuccess?: (token: string, member: MemberSessionUser) => void;
  onSignOut?: () => void;
  onOpenLanding?: () => void;
  onOpenWiki?: () => void;
}

type AuthTab = 'member' | 'google';
type MemberSubMode = 'login' | 'register';

export const AuthGate: React.FC<AuthGateProps> = ({
  mode,
  lang,
  theme,
  onToggleLang,
  onToggleTheme,
  twoFactorSecret = '',
  userEmail = '',
  onTwoFactorSuccess,
  onMemberLoginSuccess,
  onSignOut,
  onOpenLanding,
  onOpenWiki,
}) => {
  const t = getT(lang);
  const isEn = lang === 'en';
  const [authTab, setAuthTab] = useState<AuthTab>('member');
  const [subMode, setSubMode] = useState<MemberSubMode>('login');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [statusLoaded, setStatusLoaded] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [googleDomainBlocked, setGoogleDomainBlocked] = useState(false);
  const [domainCopied, setDomainCopied] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';

  const copyCurrentHost = () => {
    if (!currentHost || typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard
      .writeText(currentHost)
      .then(() => {
        setDomainCopied(true);
        setTimeout(() => setDomainCopied(false), 2000);
      })
      .catch(() => {});
  };

  // Member login / setup / registration fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    if (mode !== 'login') return;
    let active = true;
    fetch('/api/auth/status')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('AUTH_API_UNAVAILABLE');
        }
        return (await res.json()) as { needsSetup?: boolean };
      })
      .then((data) => {
        if (!active) return;
        setBackendUnavailable(false);
        if (data && typeof data.needsSetup === 'boolean') {
          setNeedsSetup(data.needsSetup);
        }
      })
      .catch(() => {
        if (!active) return;
        setBackendUnavailable(true);
      })
      .finally(() => {
        if (active) setStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [mode]);

  const firebaseAuthorizedDomainsUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleDomainBlocked(false);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      const rawMsg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setError(
          isEn
            ? 'Google sign-in window was closed before completing. Please click again to continue.'
            : 'Cửa sổ đăng nhập Google vừa đóng trước khi hoàn tất. Vui lòng bấm lại để tiếp tục.'
        );
      } else if (code === 'auth/popup-blocked') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          const rMsg = redirectErr instanceof Error ? redirectErr.message : rawMsg;
          if (rMsg.includes('unauthorized-domain')) {
            setGoogleDomainBlocked(true);
          }
          setError(
            isEn
              ? 'Browser blocked the Google sign-in popup. Please allow popups for this site or use NEXO Member Account.'
              : 'Trình duyệt đang chặn cửa sổ bật lên Google. Vui lòng cho phép popup hoặc đăng nhập bằng Thành viên NEXO.'
          );
        }
      } else if (
        code === 'auth/unauthorized-domain' ||
        rawMsg.includes('unauthorized-domain')
      ) {
        setGoogleDomainBlocked(true);
        setError(
          isEn
            ? 'This domain is not yet authorized in Firebase Authentication for Google SSO. Add it in 1 click below or sign in with a NEXO Member Account.'
            : 'Tên miền hiện tại chưa được cấp phép Google SSO trên Firebase Auth. Bạn hãy bấm "Mở Firebase Console" bên dưới để dán tên miền này (hiệu lực sau vài giây) hoặc đăng nhập ngay bằng "Thành viên NEXO".'
        );
      } else {
        setError(rawMsg);
      }
    } finally {
      setLoading(false);
    }
  };

  const parseJsonResponse = async (res: Response): Promise<Record<string, unknown> | null> => {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return null;
    try {
      return (await res.json()) as Record<string, unknown>;
    } catch {
      return null;
    }
  };

  const handleMemberBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/bootstrap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });
      const data = await parseJsonResponse(res);
      if (!data) {
        setBackendUnavailable(true);
        setError(
          'Máy chủ xác thực chưa sẵn sàng trên tên miền này. Vui lòng thử lại hoặc chuyển sang đăng nhập bằng Google.'
        );
        return;
      }
      if (!res.ok) {
        setError(String(data.error || 'Không thể khởi tạo tài khoản Quản trị viên.'));
        return;
      }
      if (typeof data.token === 'string' && data.member) {
        onMemberLoginSuccess?.(data.token, data.member as MemberSessionUser);
      }
    } catch {
      setBackendUnavailable(true);
      setError('Không thể kết nối máy chủ xác thực.');
    } finally {
      setLoading(false);
    }
  };

  const handleMemberLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await parseJsonResponse(res);
      if (!data) {
        setBackendUnavailable(true);
        setError(
          'Máy chủ xác thực chưa sẵn sàng trên tên miền này. Vui lòng thử lại hoặc chuyển sang đăng nhập bằng Google.'
        );
        return;
      }
      if (!res.ok) {
        setError(String(data.error || 'Tên đăng nhập hoặc mật khẩu không đúng.'));
        return;
      }
      if (typeof data.token === 'string' && data.member) {
        onMemberLoginSuccess?.(data.token, data.member as MemberSessionUser);
      }
    } catch {
      setBackendUnavailable(true);
      setError('Không thể kết nối máy chủ xác thực.');
    } finally {
      setLoading(false);
    }
  };

  const handleMemberRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          username: username.trim(),
          email: email.trim(),
          phone: phone.trim(),
          password,
        }),
      });
      const data = await parseJsonResponse(res);
      if (!data) {
        setBackendUnavailable(true);
        setError(
          'Máy chủ xác thực chưa sẵn sàng trên tên miền này. Vui lòng thử lại hoặc chuyển sang đăng nhập bằng Google.'
        );
        return;
      }
      if (!res.ok) {
        setError(String(data.error || 'Không thể đăng ký tài khoản.'));
        return;
      }
      if (typeof data.token === 'string' && data.member) {
        onMemberLoginSuccess?.(data.token, data.member as MemberSessionUser);
      }
    } catch {
      setBackendUnavailable(true);
      setError('Không thể kết nối máy chủ xác thực.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify2FA = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (verifyTotpCode(twoFactorSecret, userEmail, totpCode)) {
      onTwoFactorSuccess?.();
    } else {
      setError(t.auth.twoFaInvalid);
    }
  };

  const featureHighlights = isEn
    ? [
        {
          code: '01',
          title: 'Automated Omni-Channel CRM',
          desc: 'Zalo, Facebook & Instagram lead capture, voice-to-order, automated follow-up/upsell playbooks, VietQR & NFC e-Cards.',
        },
        {
          code: '02',
          title: 'Automated Field DMS & B2B Portal',
          desc: 'Mon–Sat GPS field routes, shelf-display photo audit, 24/7 B2B dealer ordering, credit-limit lock & auto rebates.',
        },
        {
          code: '03',
          title: 'Chain POS, F&B KDS & 3PL WMS',
          desc: 'Multi-station KDS, 86’d lock, 2D warehouse slotting heat-map, FEFO waves & TT200 accounting / e-Invoicing.',
        },
        {
          code: '04',
          title: 'Tier-1 ERP & Frontier 2026+ AI',
          desc: 'AI Action Copilot, Vision VAT OCR, Process Mining, 3-Way Match, 13-week What-If & real-time Fraud Shield.',
        },
      ]
    : [
        {
          code: '01',
          title: 'CRM Đa kênh & Chăm sóc Tự động',
          desc: 'Tìm & gom khách Zalo/FB/IG, đọc giọng nói tạo đơn, chuỗi kịch bản bám đuổi & upsell tự động, VietQR & danh thiếp NFC.',
        },
        {
          code: '02',
          title: 'DMS Thị trường & Đặt sỉ B2B Tự động',
          desc: 'Check-in tuyến GPS T2–T7, chụp ảnh kệ hàng & kiểm kê, cổng đại lý đặt sỉ 24/7, khóa nợ tự động & tính Rebate.',
        },
        {
          code: '03',
          title: 'POS Chuỗi, Bếp KDS & Kho 3PL FEFO',
          desc: 'Đa trạm KDS, khóa món 86’d, bản đồ nhiệt kho 2D, Wave Picking FEFO & Kế toán TT200 / HĐĐT NĐ123.',
        },
        {
          code: '04',
          title: 'Tier-1 ERP & NEXO Frontier 2026+',
          desc: 'AI Action Copilot, quét hóa đơn Vision OCR, Process Mining, 3-Way Match, giả lập 13 tuần & Fraud Shield.',
        },
      ];

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* LEFT OBSIDIAN ARCHITECTURAL BRAND COLUMN */}
      <aside className="relative lg:col-span-6 bg-[#060B14] text-white overflow-hidden flex flex-col justify-between p-6 sm:p-10 lg:p-14 border-b lg:border-b-0 lg:border-r border-slate-800/80">
        {/* Architectural Grid + Subtle Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.15] [background-image:linear-gradient(to_right,#1e293b_1px,transparent_1px),linear-gradient(to_bottom,#1e293b_1px,transparent_1px)] [background-size:64px_64px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -right-24 w-[420px] h-[360px] rounded-full bg-indigo-600/20 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-[340px] h-[280px] rounded-full bg-emerald-500/12 blur-[110px]"
        />

        {/* Brand Top */}
        <div className="relative flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={onOpenLanding}
            className="text-left cursor-pointer group"
          >
            <NexoBrandMark size="lg" tone="dark" />
          </button>

          {onOpenLanding && (
            <button
              type="button"
              onClick={onOpenLanding}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900/70 text-xs font-semibold text-slate-300 hover:text-white hover:border-slate-700 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>{isEn ? 'Overview' : 'Trang giới thiệu'}</span>
            </button>
          )}
        </div>

        {/* Center Flagship Messaging */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
          className="relative my-10 lg:my-0 space-y-7 max-w-xl"
        >
          <div className="inline-flex items-center gap-2 text-[11px] font-mono-num font-bold uppercase tracking-[0.16em] text-emerald-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>NEXO CRM · DMS · ERP FRONTIER 2026+</span>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-white leading-[1.08] [text-wrap:balance]">
              {isEn
                ? 'Automated CRM, Field DMS, Chain POS & Enterprise ERP in one command center.'
                : 'CRM Đa kênh Tự động, DMS Thị trường, POS Chuỗi & ERP Hợp nhất.'}
            </h1>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">
              {t.auth.signInSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {featureHighlights.map((item) => (
              <div
                key={item.code}
                className="rounded-xl border border-slate-800/90 bg-slate-900/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono-num">
                  <span className="font-bold text-indigo-400">{item.code}</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-xs font-bold text-white leading-snug">{item.title}</div>
                <p className="text-[11px] text-slate-400 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Bottom Enterprise SLA Footer */}
        <div className="relative pt-6 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono-num text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              99.95% SLA
            </span>
            <span>·</span>
            <span>TT200 / NĐ123</span>
            <span>·</span>
            <span>2FA &amp; SHA-256</span>
          </div>
          <span>sales@nexoerp.asia</span>
        </div>
      </aside>

      {/* RIGHT EXECUTIVE AUTH WORKSPACE COLUMN */}
      <section className="lg:col-span-6 flex flex-col justify-between p-5 sm:p-8 lg:p-12">
        {/* Top Utility Controls */}
        <header className="w-full max-w-md mx-auto lg:max-w-lg flex items-center justify-end gap-2">
          {onOpenWiki && (
            <button
              type="button"
              onClick={onOpenWiki}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span>{isEn ? 'Docs' : 'Hướng dẫn'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleLang}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{isEn ? 'EN' : 'VI'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleTheme}
            className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Đổi giao diện sáng tối"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </header>

        {/* Auth Card */}
        <main className="flex-1 flex items-center justify-center py-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-md lg:max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 shadow-xl shadow-slate-900/5 dark:shadow-black/40 space-y-6"
          >
            {mode === 'login' ? (
              <>
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-2 text-[11px] font-mono-num font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                    <Layers className="w-3.5 h-3.5" />
                    <span>NEXO WORKSPACE ACCESS</span>
                  </div>
                  <h2 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                    {t.auth.signInTitle}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {isEn
                      ? 'Choose your NEXO Member Account or Enterprise Google SSO to continue.'
                      : 'Chọn tài khoản Thành viên NEXO nội bộ hoặc đăng nhập nhanh bằng Google.'}
                  </p>
                </div>

                {/* Auth Mode Switcher */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('member');
                      setError('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                      authTab === 'member'
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{isEn ? 'NEXO Member' : 'Thành viên NEXO'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('google');
                      setError('');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
                      authTab === 'google'
                        ? 'bg-slate-900 dark:bg-indigo-600 text-white shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Google SSO' : 'Tài khoản Google'}</span>
                  </button>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-4 py-3 text-xs text-rose-700 dark:text-rose-300 space-y-2.5">
                    <p className="leading-relaxed">{error}</p>
                    {googleDomainBlocked && authTab === 'google' && (
                      <div className="space-y-2.5 pt-2 border-t border-rose-200/70 dark:border-rose-900/50">
                        {currentHost && (
                          <div className="rounded-lg bg-white/90 dark:bg-slate-900/80 border border-rose-200/80 dark:border-rose-900/50 px-3 py-2.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-num text-[11px] font-semibold text-slate-800 dark:text-slate-100 break-all">
                                {currentHost}
                              </span>
                              <button
                                type="button"
                                onClick={copyCurrentHost}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 shrink-0 cursor-pointer"
                              >
                                {domainCopied ? (
                                  <Check className="w-3 h-3 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3 h-3" />
                                )}
                                <span>{domainCopied ? (isEn ? 'Copied' : 'Đã chép') : (isEn ? 'Copy domain' : 'Chép tên miền')}</span>
                              </button>
                            </div>
                            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                              {isEn
                                ? `Open Firebase Console → Project ${FIREBASE_PROJECT_ID} → Authentication → Settings → Authorized domains → Add domain → paste the host above.`
                                : `Mở Firebase Console → Dự án ${FIREBASE_PROJECT_ID} → Authentication → Settings → Authorized domains → Add domain → dán tên miền trên (hiệu lực ngay sau vài giây).`}
                            </p>
                            <div className="flex flex-wrap items-center gap-2 pt-0.5">
                              <a
                                href={firebaseAuthorizedDomainsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-[11px] font-semibold text-white transition-colors"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>{isEn ? 'Open Firebase Console' : 'Mở Firebase Console'}</span>
                              </a>
                              <button
                                type="button"
                                onClick={handleGoogleSignIn}
                                disabled={loading}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 cursor-pointer"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>{isEn ? 'Retry Google SSO' : 'Thử lại Google SSO'}</span>
                              </button>
                            </div>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setAuthTab('member');
                            setError('');
                            setGoogleDomainBlocked(false);
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>
                            {isEn
                              ? 'Use NEXO Member Account Now'
                              : 'Dùng tài khoản Thành viên NEXO ngay'}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {authTab === 'member' ? (
                  !statusLoaded ? (
                    <div className="py-10 text-center text-xs text-slate-500">
                      {t.common.loading}
                    </div>
                  ) : (
                    <>
                      {backendUnavailable && (
                        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/40 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300 leading-relaxed">
                          Hệ thống chưa kết nối được máy chủ xác thực tại{' '}
                          <span className="font-mono-num font-semibold">/api/auth</span>. Bạn có thể
                          chuyển sang tab Tài khoản Google hoặc kiểm tra lại kết nối máy chủ.
                        </div>
                      )}

                      {needsSetup ? (
                        <form onSubmit={handleMemberBootstrap} className="space-y-4">
                          <div className="space-y-1">
                            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                              <ShieldCheck className="w-4 h-4" />
                              <span>
                                {isEn ? 'First-Run Admin Setup' : 'Khởi tạo Quản trị viên NEXO lần đầu'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {isEn
                                ? 'Create the primary administrator account once. Afterwards, admins can provision team accounts in Settings.'
                                : 'Thiết lập tài khoản Quản trị viên đầu tiên (chỉ thực hiện 1 lần). Sau đó Quản trị viên có thể cấp tài khoản cho từng chi nhánh & phòng ban.'}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Full Name *' : 'Họ và tên *'}
                              </span>
                              <input
                                type="text"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Nguyễn Văn A"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Username *' : 'Tên đăng nhập *'}
                              </span>
                              <input
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="admin"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Email
                              </span>
                              <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="admin@nexoerp.asia"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Phone' : 'Số điện thoại'}
                              </span>
                              <input
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0909 123 456"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {isEn
                                ? 'Admin Password (min 8 chars) *'
                                : 'Mật khẩu Quản trị (tối thiểu 8 ký tự) *'}
                            </span>
                            <div className="relative">
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                minLength={8}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                aria-label="Toggle password"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </label>

                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-bold text-white transition-colors cursor-pointer"
                          >
                            <ShieldCheck className="w-4 h-4" />
                            <span>
                              {loading
                                ? t.common.loading
                                : isEn
                                ? 'Create Admin & Enter NEXO'
                                : 'Khởi tạo Quản trị viên & Vào NEXO'}
                            </span>
                          </button>
                        </form>
                      ) : subMode === 'login' ? (
                        <form onSubmit={handleMemberLogin} className="space-y-4">
                          <label className="block space-y-1.5">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {isEn ? 'Username / Work Email / Phone' : 'Tên đăng nhập / Email / SĐT'}
                            </span>
                            <input
                              type="text"
                              required
                              autoComplete="username"
                              value={identifier}
                              onChange={(e) => setIdentifier(e.target.value)}
                              placeholder="admin hoặc sale01@nexoerp.asia"
                              className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </label>

                          <label className="block space-y-1.5">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {isEn ? 'Password' : 'Mật khẩu'}
                            </span>
                            <div className="relative">
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                aria-label="Toggle password"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </label>

                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[#060B14] dark:bg-blue-600 hover:opacity-95 disabled:opacity-60 text-sm font-bold text-white transition-all cursor-pointer shadow-lg shadow-slate-900/15"
                          >
                            <UserCheck className="w-4 h-4" />
                            <span>
                              {loading
                                ? t.common.loading
                                : isEn
                                ? 'Sign In to NEXO'
                                : 'Đăng nhập vào NEXO'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>

                          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                            <span className="text-slate-500 dark:text-slate-400">
                              {isEn ? 'New team member?' : 'Nhân viên mới chưa có tài khoản?'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSubMode('register');
                                setError('');
                              }}
                              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              {isEn ? 'Register NEXO account' : 'Đăng ký thành viên'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <form onSubmit={handleMemberRegister} className="space-y-3.5">
                          <div className="space-y-1">
                            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
                              {isEn ? 'Create NEXO Member Account' : 'Đăng ký Thành viên NEXO'}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {isEn
                                ? 'Self-registered accounts start with Staff permissions. Admins can adjust roles & branches in Settings.'
                                : 'Tài khoản đăng ký mới mặc định là Nhân viên. Quản trị viên có thể phân quyền & chi nhánh trong Cài đặt.'}
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Full Name *' : 'Họ và tên *'}
                              </span>
                              <input
                                type="text"
                                required
                                value={fullName}
                                onChange={(e) => setFullName(e.target.value)}
                                placeholder="Trần Minh Anh"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Username *' : 'Tên đăng nhập *'}
                              </span>
                              <input
                                type="text"
                                required
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                placeholder="minhanh.nexo"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                Email
                              </span>
                              <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="sale@nexoerp.asia"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                            <label className="block space-y-1">
                              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                {isEn ? 'Phone' : 'Số điện thoại'}
                              </span>
                              <input
                                type="tel"
                                value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="0909 234 891"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </label>
                          </div>

                          <label className="block space-y-1">
                            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                              {isEn ? 'Password (min 6 chars) *' : 'Mật khẩu (tối thiểu 6 ký tự) *'}
                            </span>
                            <div className="relative">
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 pr-10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((v) => !v)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                                aria-label="Toggle password"
                              >
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                            </div>
                          </label>

                          <button
                            type="submit"
                            disabled={loading}
                            className="w-full h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-sm font-bold text-white transition-colors cursor-pointer"
                          >
                            <UserPlus className="w-4 h-4" />
                            <span>
                              {loading
                                ? t.common.loading
                                : isEn
                                ? 'Register & Enter NEXO'
                                : 'Tạo tài khoản & Đăng nhập'}
                            </span>
                          </button>

                          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                            <span className="text-slate-500 dark:text-slate-400">
                              {isEn ? 'Already have an account?' : 'Đã có tài khoản thành viên?'}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSubMode('login');
                                setError('');
                              }}
                              className="font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              {isEn ? 'Back to Sign In' : 'Quay lại đăng nhập'}
                            </button>
                          </div>
                        </form>
                      )}
                    </>
                  )
                ) : (
                  /* Google SSO Tab — Clean NEXO Identity */
                  <div className="space-y-5 py-1">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 flex items-start gap-3.5">
                      <div className="shrink-0">
                        <NexoBrandMark size="sm" showDomain={false} tone="auto" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {isEn ? 'NEXO Enterprise Google SSO' : 'Xác thực Google SSO trên NEXO'}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {t.auth.securityNote}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={loading}
                      className="w-full h-12 inline-flex items-center justify-center gap-3 rounded-xl bg-[#060B14] dark:bg-blue-600 hover:opacity-95 disabled:opacity-60 text-sm font-bold text-white transition-all cursor-pointer shadow-lg shadow-slate-900/15"
                    >
                      <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="currentColor"
                          d="M21.35 11.1h-9.18v2.92h5.27c-.23 1.48-1.69 4.34-5.27 4.34-3.17 0-5.76-2.63-5.76-5.86s2.59-5.86 5.76-5.86c1.81 0 3.02.77 3.71 1.43l2.53-2.44C16.79 4.1 14.69 3.1 12.17 3.1 7.06 3.1 2.92 7.24 2.92 12.5s4.14 9.4 9.25 9.4c5.34 0 8.88-3.75 8.88-9.03 0-.61-.07-1.08-.15-1.77z"
                        />
                      </svg>
                      <span>{loading ? t.common.loading : t.auth.signInGoogle}</span>
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* 2FA TOTP Verification View */
              <form onSubmit={handleVerify2FA} className="space-y-5">
                <div className="space-y-2">
                  <div className="w-11 h-11 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                    {t.auth.twoFaTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {t.auth.twoFaSubtitle}
                  </p>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300">
                    {error}
                  </div>
                )}

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder={t.auth.twoFaPlaceholder}
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-3.5 text-center font-mono-num text-xl tracking-[0.35em] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />

                <button
                  type="submit"
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-500 text-sm font-bold text-white transition-colors cursor-pointer"
                >
                  {t.auth.twoFaVerify}
                </button>

                {onSignOut && (
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="w-full text-center text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {t.auth.signOut}
                  </button>
                )}
              </form>
            )}
          </motion.div>
        </main>

        {/* Bottom Copyright */}
        <footer className="w-full max-w-md mx-auto lg:max-w-lg text-center text-[11px] text-slate-500 dark:text-slate-400">
          © {new Date().getFullYear()} NEXO Enterprise Suite · nexoerp.asia
        </footer>
      </section>
    </div>
  );
};
