import React, { useEffect, useState } from 'react';
import {
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { CheckCircle2, ExternalLink, Loader2, LogIn, ShieldCheck } from 'lucide-react';
import { auth, formatFriendlyCloudError, googleProvider } from '../firebase';
import type { AppLanguage } from '../types';

export interface DesktopAuthParams {
  port: number;
  state: string;
}

const SESSION_KEY = 'vinaoffice_desktop_auth_handoff';

export function readDesktopAuthParams(): DesktopAuthParams | null {
  if (typeof window === 'undefined') return null;
  try {
    const sp = new URLSearchParams(window.location.search);
    const rawPort = sp.get('desktop_auth_port');
    const rawState = sp.get('desktop_auth_state');
    if (rawPort && rawState) {
      const port = Number(rawPort);
      if (Number.isInteger(port) && port >= 1024 && port <= 65535 && /^[a-f0-9]{16,128}$/i.test(rawState)) {
        const params = { port, state: rawState };
        sessionStorage.setItem(SESSION_KEY, JSON.stringify(params));
        return params;
      }
    }
    const saved = sessionStorage.getItem(SESSION_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as Partial<DesktopAuthParams>;
      if (
        typeof parsed.port === 'number' &&
        Number.isInteger(parsed.port) &&
        parsed.port >= 1024 &&
        parsed.port <= 65535 &&
        typeof parsed.state === 'string' &&
        /^[a-f0-9]{16,128}$/i.test(parsed.state)
      ) {
        return { port: parsed.port, state: parsed.state };
      }
    }
  } catch {
    // ignore storage/URL errors
  }
  return null;
}

function submitTokensToDesktopLoopback(
  params: DesktopAuthParams,
  tokens: { idToken?: string; accessToken?: string; error?: string }
) {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
  // Use a top-level POST form submission to 127.0.0.1 so Chrome/Edge never blocks it with CORS or Mixed-Content rules
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = `http://127.0.0.1:${params.port}/auth-callback`;
  form.style.display = 'none';

  const fields: Record<string, string> = {
    state: params.state,
    id_token: tokens.idToken || '',
    access_token: tokens.accessToken || '',
    error: tokens.error || '',
  };
  Object.entries(fields).forEach(([name, value]) => {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.appendChild(input);
  });

  document.body.appendChild(form);
  form.submit();
}

interface Props {
  params: DesktopAuthParams;
  lang: AppLanguage;
  brandLogoUrl: string;
}

export const DesktopAuthHandoffScreen: React.FC<Props> = ({ params, lang, brandLogoUrl }) => {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Complete handoff automatically if returning from signInWithRedirect
  useEffect(() => {
    let active = true;
    getRedirectResult(auth)
      .then((res) => {
        if (!active || !res) return;
        const oauthCred = GoogleAuthProvider.credentialFromResult(res);
        if (oauthCred?.idToken || oauthCred?.accessToken) {
          setDone(true);
          submitTokensToDesktopLoopback(params, {
            idToken: oauthCred.idToken,
            accessToken: oauthCred.accessToken,
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(formatFriendlyCloudError(err, lang));
      });
    return () => {
      active = false;
    };
  }, [params, lang]);

  const handleStartGoogleLogin = async () => {
    setBusy(true);
    setErrorMsg('');
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const oauthCred = GoogleAuthProvider.credentialFromResult(result);
      if (!oauthCred?.idToken && !oauthCred?.accessToken) {
        throw new Error(
          lang === 'vi'
            ? 'Không nhận được mã xác thực Google. Vui lòng thử lại.'
            : 'Missing Google OAuth token. Please try again.'
        );
      }
      setDone(true);
      submitTokensToDesktopLoopback(params, {
        idToken: oauthCred.idToken,
        accessToken: oauthCred.accessToken,
      });
    } catch (err) {
      const raw = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      if (raw.includes('popup-blocked')) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setErrorMsg(formatFriendlyCloudError(redirectErr, lang));
          setBusy(false);
          return;
        }
      }
      setErrorMsg(formatFriendlyCloudError(err, lang));
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xl p-6 sm:p-8 text-center space-y-5">
        <div className="flex flex-col items-center gap-3">
          <img
            src={brandLogoUrl}
            alt="VinaOffice AI"
            referrerPolicy="no-referrer"
            className="w-14 h-14 rounded-2xl object-contain shadow-sm"
          />
          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              {lang === 'vi' ? 'Đăng nhập ứng dụng VinaOffice AI Desktop' : 'Sign in to VinaOffice AI Desktop'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {lang === 'vi'
                ? 'Xác thực an toàn qua trình duyệt hệ thống (Chrome / Edge / Safari) theo chuẩn bảo mật Google, sau đó tự động quay lại ứng dụng.'
                : 'Authenticate securely in your system browser and return automatically to the VinaOffice AI desktop app.'}
            </p>
          </div>
        </div>

        {done ? (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 space-y-1.5">
            <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
            <div className="text-sm font-bold">
              {lang === 'vi' ? 'Đang chuyển tài khoản về ứng dụng VinaOffice AI...' : 'Returning to VinaOffice AI Desktop...'}
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={handleStartGoogleLogin}
            className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold shadow-sm transition-colors"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            <span>
              {busy
                ? lang === 'vi'
                  ? 'Đang mở đăng nhập Google...'
                  : 'Opening Google Sign-In...'
                : lang === 'vi'
                ? 'Tiếp tục với tài khoản Google'
                : 'Continue with Google'}
            </span>
            <ExternalLink className="w-3.5 h-3.5 opacity-80" />
          </button>
        )}

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 text-left">
            {errorMsg}
          </div>
        )}

        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
          <span>
            {lang === 'vi'
              ? 'Kết nối nội bộ 127.0.0.1 mã hóa phiên duy nhất · An toàn tuyệt đối'
              : 'Single-use local loopback handoff · End-to-end verified'}
          </span>
        </div>
      </div>
    </div>
  );
};
