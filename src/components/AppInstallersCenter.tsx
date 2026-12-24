import React, { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FolderArchive,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  Monitor,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Share,
  ShieldCheck,
  Smartphone,
  Terminal,
  Unlock,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import { usePWAInstall, type DetectedOS } from '../hooks/usePWAInstall';
import { isDemoMode } from '../utils/workspaceMode';
import { APP_VERSION_INFO } from '../config/appVersion';
import { memberAuthFetch } from '../utils/memberAuth';
import { NexoBrandMark } from './ui/NexoBrandMark';

type PlatformTab = 'windows' | 'macos' | 'ios' | 'android' | 'kits';
type InstallerPlatformId = 'windows' | 'macos' | 'ios' | 'electron_kit' | 'mobile_kit';
type CenterMode = 'download' | 'request' | 'admin';

export interface AppInstallersCenterProps {
  lang: Language;
  variant?: 'page' | 'modal' | 'embedded';
  onClose?: () => void;
  onBackToApp?: () => void;
  onOpenLogin?: () => void;
  isAuthenticated?: boolean;
  isManager?: boolean;
  userName?: string;
  userEmail?: string;
}

interface VerifiedLicenseState {
  licenseKey: string;
  maskedKey: string;
  licenseeName: string;
  company: string;
  allowedPlatforms: InstallerPlatformId[];
  expiresAt?: string;
  maxDownloads: number;
  downloadsUsed: number;
  remainingDownloads: number;
}

interface AdminAccessRecord {
  id: string;
  requestCode: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  reason: string;
  requestedPlatforms: InstallerPlatformId[];
  status: 'pending' | 'approved' | 'rejected' | 'revoked';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
  licenseKeyMasked?: string;
  allowedPlatforms?: InstallerPlatformId[];
  expiresAt?: string;
  maxDownloads?: number;
  downloadsUsed: number;
  lastDownloadedAt?: string;
  lastDownloadedPlatform?: InstallerPlatformId;
}

interface AdminDownloadLog {
  id: string;
  at: string;
  platform: InstallerPlatformId;
  mode: 'manager_session' | 'license_token';
  actorName: string;
  email: string;
  licenseKeyMasked?: string;
  requestCode?: string;
  ipMasked: string;
  userAgentSummary: string;
}

const ALL_PLATFORM_META: Array<{ id: InstallerPlatformId; label: string; shortLabel: string }> = [
  { id: 'windows', label: 'Windows (.bat)', shortLabel: 'Win' },
  { id: 'macos', label: 'macOS (.command)', shortLabel: 'Mac' },
  { id: 'ios', label: 'iOS (.mobileconfig)', shortLabel: 'iOS' },
  { id: 'mobile_kit', label: 'Android / iOS Kit (.zip)', shortLabel: 'APK Kit' },
  { id: 'electron_kit', label: 'Desktop EXE/DMG Kit (.zip)', shortLabel: 'EXE Kit' },
];

const PLATFORM_DOWNLOAD_PATH: Record<InstallerPlatformId, { path: string; fileName: string }> = {
  windows: { path: '/api/installers/windows', fileName: 'NEXO-Setup-Windows.bat' },
  macos: { path: '/api/installers/macos', fileName: 'NEXO-Install-macOS.command' },
  ios: { path: '/api/installers/ios-profile', fileName: 'NEXO-iOS-Profile.mobileconfig' },
  electron_kit: { path: '/api/installers/electron-kit', fileName: 'NEXO-Desktop-EXE-DMG-Kit.zip' },
  mobile_kit: { path: '/api/installers/mobile-kit', fileName: 'NEXO-Mobile-Android-iOS-Kit.zip' },
};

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
  isManager = false,
  userName = '',
  userEmail = '',
}) => {
  const isEn = lang === 'en';
  const { isInstallable, isInstalled, os, browser, install } = usePWAInstall();
  const demoActive = isDemoMode();
  const currentVersion = APP_VERSION_INFO.version;

  const [centerMode, setCenterMode] = useState<CenterMode>('download');
  const [activeTab, setActiveTab] = useState<PlatformTab>(() => defaultTabFromOs(os));
  const [targetEnv, setTargetEnv] = useState<'production' | 'demo'>(() =>
    demoActive ? 'demo' : 'production'
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [installingPwa, setInstallingPwa] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [downloadingPlatform, setDownloadingPlatform] = useState<InstallerPlatformId | null>(null);

  // License key unlock state (kept in memory only — never written to URL query!)
  const [licenseInput, setLicenseInput] = useState('');
  const [verifyingKey, setVerifyingKey] = useState(false);
  const [verifiedLicense, setVerifiedLicense] = useState<VerifiedLicenseState | null>(null);

  // Request access form state
  const [reqName, setReqName] = useState(userName);
  const [reqEmail, setReqEmail] = useState(userEmail);
  const [reqPhone, setReqPhone] = useState('');
  const [reqCompany, setReqCompany] = useState('');
  const [reqReason, setReqReason] = useState('');
  const [reqPlatforms, setReqPlatforms] = useState<InstallerPlatformId[]>([
    'windows',
    'macos',
    'ios',
    'mobile_kit',
  ]);
  const [submittingReq, setSubmittingReq] = useState(false);
  const [submittedCode, setSubmittedCode] = useState('');

  // Manager / Admin approval console state
  const [adminRecords, setAdminRecords] = useState<AdminAccessRecord[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminDownloadLog[]>([]);
  const [exportingAuditCsv, setExportingAuditCsv] = useState(false);
  const [adminStats, setAdminStats] = useState({
    total: 0,
    pending: 0,
    approved: 0,
    revoked: 0,
    rejected: 0,
    expiringSoon: 0,
    totalDownloads: 0,
  });
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [adminBusyId, setAdminBusyId] = useState<string | null>(null);
  const [issuedKeyBanner, setIssuedKeyBanner] = useState<{ key: string; name: string } | null>(null);
  const [copiedIssuedKey, setCopiedIssuedKey] = useState(false);
  const [approveDays, setApproveDays] = useState(30);
  const [approveMaxDl, setApproveMaxDl] = useState(5);
  const [directName, setDirectName] = useState('');
  const [directEmail, setDirectEmail] = useState('');
  const [directDays, setDirectDays] = useState(30);
  const [directMaxDl, setDirectMaxDl] = useState(10);
  const [directPlatforms, setDirectPlatforms] = useState<InstallerPlatformId[]>([
    'windows',
    'macos',
    'ios',
    'mobile_kit',
    'electron_kit',
  ]);
  const [canManageFromServer, setCanManageFromServer] = useState(isManager);

  const effectiveCanManage = isManager || canManageFromServer;

  const origin = useMemo(() => {
    if (typeof window === 'undefined') return 'https://nexoerp.asia';
    return window.location.origin;
  }, []);

  const downloadPageUrl = useMemo(() => {
    return targetEnv === 'demo' ? `${origin}/tai-ung-dung?env=demo` : `${origin}/tai-ung-dung`;
  }, [origin, targetEnv]);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(downloadPageUrl, {
      width: 220,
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

  const loadAdminRequests = useCallback(async () => {
    if (!isAuthenticated && !isManager) return;
    setLoadingAdmin(true);
    try {
      const [reqRes, logRes] = await Promise.all([
        memberAuthFetch('/api/installers/access/requests'),
        memberAuthFetch('/api/installers/access/audit-logs'),
      ]);
      if (reqRes.ok) {
        const data = (await reqRes.json()) as {
          stats?: Partial<typeof adminStats>;
          records?: AdminAccessRecord[];
        };
        setCanManageFromServer(true);
        if (data.stats) {
          setAdminStats((prev) => ({
            ...prev,
            ...data.stats,
          }));
        }
        if (Array.isArray(data.records)) setAdminRecords(data.records);
      } else if (reqRes.status === 401 || reqRes.status === 403) {
        setCanManageFromServer(false);
      }
      if (logRes.ok) {
        const logData = (await logRes.json()) as { logs?: AdminDownloadLog[] };
        if (Array.isArray(logData.logs)) setAdminLogs(logData.logs);
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingAdmin(false);
    }
  }, [isAuthenticated, isManager]);

  const handleExportAuditLogsCsv = async () => {
    setExportingAuditCsv(true);
    try {
      const res = await memberAuthFetch('/api/installers/access/audit-logs?format=csv');
      if (!res.ok) throw new Error('Không thể xuất nhật ký tải ứng dụng.');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `NEXO-App-Download-Audit-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Lỗi xuất CSV nhật ký.',
      });
    } finally {
      setExportingAuditCsv(false);
    }
  };

  useEffect(() => {
    if (isManager || isAuthenticated) {
      void loadAdminRequests();
    }
  }, [isManager, isAuthenticated, loadAdminRequests]);

  const isPlatformUnlocked = useCallback(
    (plt: InstallerPlatformId): boolean => {
      if (effectiveCanManage) return true;
      if (!verifiedLicense) return false;
      return (
        verifiedLicense.remainingDownloads > 0 &&
        verifiedLicense.allowedPlatforms.includes(plt)
      );
    },
    [effectiveCanManage, verifiedLicense]
  );

  // Mint short-lived signed download token (10 min TTL) & trigger download without exposing raw key in URL
  const mintTokenAndDownload = async (platform: InstallerPlatformId) => {
    if (!isPlatformUnlocked(platform)) {
      setCenterMode('request');
      setFeedback({
        kind: 'err',
        text: isEn
          ? 'This installer requires Admin approval. Submit a request or unlock with an approved license key.'
          : 'Bộ cài đặt này cần được Admin duyệt & cấp phép. Vui lòng gửi yêu cầu hoặc nhập mã giấy phép hợp lệ.',
      });
      return;
    }

    setDownloadingPlatform(platform);
    setFeedback(null);
    try {
      const bodyPayload: Record<string, unknown> = { platform, env: targetEnv };
      if (!effectiveCanManage && verifiedLicense?.licenseKey) {
        bodyPayload.licenseKey = verifiedLicense.licenseKey;
      }

      const res = await memberAuthFetch('/api/installers/access/issue-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const json = (await res.json()) as { ok?: boolean; token?: string; error?: string; remainingDownloads?: number };
      if (!res.ok || !json.token) {
        throw new Error(json.error || 'Không thể cấp mã tải xuống.');
      }

      const meta = PLATFORM_DOWNLOAD_PATH[platform];
      const params = new URLSearchParams({
        token: json.token,
        origin,
      });
      if (targetEnv === 'demo') params.set('env', 'demo');

      const a = document.createElement('a');
      a.href = `${meta.path}?${params.toString()}`;
      a.download = meta.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      if (verifiedLicense && !effectiveCanManage) {
        setVerifiedLicense((prev) =>
          prev
            ? {
                ...prev,
                downloadsUsed: prev.downloadsUsed + 1,
                remainingDownloads: Math.max(0, prev.remainingDownloads - 1),
              }
            : null
        );
      }

      setFeedback({
        kind: 'ok',
        text: isEn
          ? `Authorized download started (${meta.fileName}).`
          : `Đã xác thực quyền tải! Đang tải về ${meta.fileName}...`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Tải bộ cài thất bại.',
      });
    } finally {
      setDownloadingPlatform(null);
    }
  };

  const handleCopyMacTerminalCmd = async () => {
    if (!isPlatformUnlocked('macos')) {
      setCenterMode('request');
      setFeedback({
        kind: 'err',
        text: isEn
          ? 'Please unlock with an approved license key before copying the macOS Terminal command.'
          : 'Vui lòng mở khóa bằng mã cấp phép trước khi lấy lệnh cài đặt Terminal macOS.',
      });
      return;
    }
    try {
      const bodyPayload: Record<string, unknown> = { platform: 'macos', env: targetEnv };
      if (!effectiveCanManage && verifiedLicense?.licenseKey) {
        bodyPayload.licenseKey = verifiedLicense.licenseKey;
      }
      const res = await memberAuthFetch('/api/installers/access/issue-token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) {
        throw new Error(json.error || 'Không thể tạo token tải macOS.');
      }
      const params = new URLSearchParams({ token: json.token, origin });
      if (targetEnv === 'demo') params.set('env', 'demo');
      const cmd = `curl -fsSL "${origin}/api/installers/macos?${params.toString()}" -o /tmp/install-nexo.command && chmod +x /tmp/install-nexo.command && /tmp/install-nexo.command`;
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(true);
      setFeedback({
        kind: 'ok',
        text: isEn
          ? 'Copied time-limited (10m) Terminal install command.'
          : 'Đã sao chép lệnh Terminal (có hiệu lực bảo mật 10 phút).',
      });
      window.setTimeout(() => setCopiedCmd(false), 2200);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể sao chép lệnh Terminal.',
      });
    }
  };

  const handleVerifyLicense = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = licenseInput.trim().toUpperCase();
    if (!trimmed) return;
    setVerifyingKey(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/installers/access/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ licenseKey: trimmed }),
      });
      const json = (await res.json()) as {
        valid?: boolean;
        expiringSoon?: boolean;
        error?: string;
        licenseeName?: string;
        company?: string;
        licenseKeyMasked?: string;
        allowedPlatforms?: InstallerPlatformId[];
        expiresAt?: string;
        maxDownloads?: number;
        downloadsUsed?: number;
        remainingDownloads?: number;
      };
      if (!res.ok || !json.valid) {
        setVerifiedLicense(null);
        throw new Error(json.error || 'Mã giấy phép không hợp lệ hoặc đã hết hạn.');
      }
      setVerifiedLicense({
        licenseKey: trimmed,
        maskedKey: json.licenseKeyMasked || 'NEXO-LIC-****',
        licenseeName: json.licenseeName || '',
        company: json.company || '',
        allowedPlatforms: json.allowedPlatforms || [],
        expiresAt: json.expiresAt,
        maxDownloads: json.maxDownloads ?? 5,
        downloadsUsed: json.downloadsUsed ?? 0,
        remainingDownloads: json.remainingDownloads ?? 0,
      });
      setCenterMode('download');
      const warnSuffix = json.expiringSoon
        ? isEn
          ? ' (Expires within 7 days!)'
          : ' (Lưu ý: mã sắp hết hạn trong 7 ngày!)'
        : '';
      setFeedback({
        kind: 'ok',
        text: isEn
          ? `License verified for ${json.licenseeName}. ${json.remainingDownloads} downloads remaining.${warnSuffix}`
          : `Mở khóa thành công cho ${json.licenseeName} (${json.remainingDownloads} lượt tải còn lại).${warnSuffix}`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Xác thực mã cấp phép thất bại.',
      });
    } finally {
      setVerifyingKey(false);
    }
  };

  const handleSubmitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/installers/access/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: reqName.trim(),
          email: reqEmail.trim(),
          phone: reqPhone.trim(),
          company: reqCompany.trim(),
          reason: reqReason.trim(),
          platforms: reqPlatforms,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; requestCode?: string; message?: string; error?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.error || 'Gửi yêu cầu thất bại.');
      }
      setSubmittedCode(json.requestCode || '');
      setReqReason('');
      setFeedback({
        kind: 'ok',
        text: json.message || 'Đã gửi yêu cầu cấp phép tải app thành công!',
      });
      if (effectiveCanManage) {
        void loadAdminRequests();
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Không thể gửi yêu cầu.',
      });
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleAdminApprove = async (rec: AdminAccessRecord) => {
    setAdminBusyId(rec.id);
    setFeedback(null);
    try {
      const res = await memberAuthFetch(`/api/installers/access/requests/${rec.id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expiryDays: approveDays,
          maxDownloads: approveMaxDl,
          allowedPlatforms: rec.requestedPlatforms,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; issuedLicenseKey?: string; error?: string };
      if (!res.ok || !json.issuedLicenseKey) {
        throw new Error(json.error || 'Phê duyệt thất bại.');
      }
      setIssuedKeyBanner({ key: json.issuedLicenseKey, name: `${rec.fullName} (${rec.email})` });
      await loadAdminRequests();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Lỗi duyệt yêu cầu.' });
    } finally {
      setAdminBusyId(null);
    }
  };

  const handleAdminReject = async (rec: AdminAccessRecord) => {
    setAdminBusyId(rec.id);
    try {
      const res = await memberAuthFetch(`/api/installers/access/requests/${rec.id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminNote: 'Chưa đủ điều kiện cấp phép tải.' }),
      });
      if (!res.ok) throw new Error('Không thể từ chối yêu cầu.');
      await loadAdminRequests();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Lỗi từ chối.' });
    } finally {
      setAdminBusyId(null);
    }
  };

  const handleAdminRevoke = async (rec: AdminAccessRecord) => {
    setAdminBusyId(rec.id);
    try {
      const res = await memberAuthFetch(`/api/installers/access/requests/${rec.id}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adminNote: 'Thu hồi quyền tải bởi Quản trị viên.' }),
      });
      if (!res.ok) throw new Error('Không thể thu hồi giấy phép.');
      await loadAdminRequests();
      setFeedback({ kind: 'ok', text: `Đã thu hồi giấy phép của ${rec.fullName}.` });
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Lỗi thu hồi.' });
    } finally {
      setAdminBusyId(null);
    }
  };

  const handleDirectIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminBusyId('direct_issue');
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/installers/access/licenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: directName.trim() || 'Thiết bị / Nhân sự nội bộ',
          email: directEmail.trim(),
          expiryDays: directDays,
          maxDownloads: directMaxDl,
          allowedPlatforms: directPlatforms,
        }),
      });
      const json = (await res.json()) as { ok?: boolean; issuedLicenseKey?: string; error?: string };
      if (!res.ok || !json.issuedLicenseKey) {
        throw new Error(json.error || 'Cấp mã thất bại.');
      }
      setIssuedKeyBanner({
        key: json.issuedLicenseKey,
        name: directName.trim() || directEmail.trim() || 'Cấp trực tiếp',
      });
      setDirectName('');
      setDirectEmail('');
      await loadAdminRequests();
    } catch (err) {
      setFeedback({ kind: 'err', text: err instanceof Error ? err.message : 'Lỗi cấp mã.' });
    } finally {
      setAdminBusyId(null);
    }
  };

  const handleInstallPwaNow = async () => {
    if (!effectiveCanManage && !verifiedLicense) {
      setCenterMode('request');
      setFeedback({
        kind: 'err',
        text: isEn
          ? 'Please request approval or enter a license key to install the NEXO app.'
          : 'Vui lòng gửi yêu cầu duyệt hoặc nhập mã giấy phép để cài ứng dụng NEXO.',
      });
      return;
    }
    setInstallingPwa(true);
    setFeedback(null);
    try {
      const accepted = await install();
      if (accepted) {
        setFeedback({
          kind: 'ok',
          text: isEn
            ? 'NEXO has been added to your device.'
            : 'Đã cài đặt NEXO thành công. Bạn có thể mở ngay từ màn hình chính.',
        });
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
      // ignore
    }
  };

  const toggleReqPlatform = (id: InstallerPlatformId) => {
    setReqPlatforms((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const toggleDirectPlatform = (id: InstallerPlatformId) => {
    setDirectPlatforms((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const renderDownloadButton = (plt: InstallerPlatformId, label: string, primary = true) => {
    const unlocked = isPlatformUnlocked(plt);
    const busy = downloadingPlatform === plt;
    return (
      <button
        type="button"
        disabled={busy}
        onClick={() => void mintTokenAndDownload(plt)}
        className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-60 ${
          unlocked
            ? primary
              ? 'bg-slate-950 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white'
              : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-950/70'
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : unlocked ? (
          <Download className="w-3.5 h-3.5" />
        ) : (
          <Lock className="w-3.5 h-3.5" />
        )}
        <span>{unlocked ? label : isEn ? 'Approval Required' : 'Cần duyệt cấp phép'}</span>
      </button>
    );
  };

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
    <div className="space-y-5">
      {/* Top Overview Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Detected device' : 'Thiết bị hiện tại'}:</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {OS_LABEL[os][lang]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">v{currentVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400">
              <ShieldCheck className="w-3.5 h-3.5" />
              {isEn ? 'Approval & License Required' : 'Kiểm duyệt & Cấp phép Bảo mật'}
            </span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-950 dark:text-white text-balance">
            {isEn
              ? 'Authorized NEXO ERP Installers'
              : 'Trung tâm Tải & Cấp phép Ứng dụng NEXO ERP'}
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl leading-relaxed">
            {isEn
              ? 'To protect enterprise systems, installer downloads require Manager approval or a valid license key with expiry and quota controls.'
              : 'Để đảm bảo an toàn hệ thống doanh nghiệp, mọi bộ cài đặt Windows, macOS, iOS & Android đều yêu cầu Quản trị viên duyệt & cấp mã giấy phép.'}
          </p>
        </div>

        {/* Mode Switcher + Environment Switcher */}
        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setCenterMode('download')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                centerMode === 'download'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {isEn ? 'Installers' : 'Bộ cài đặt'}
            </button>
            <button
              type="button"
              onClick={() => setCenterMode('request')}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1 ${
                centerMode === 'request'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{isEn ? 'Request / Unlock' : 'Xin phép / Nhập mã'}</span>
            </button>
            {effectiveCanManage && (
              <button
                type="button"
                onClick={() => {
                  setCenterMode('admin');
                  void loadAdminRequests();
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer inline-flex items-center gap-1.5 ${
                  centerMode === 'admin'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{isEn ? 'Approvals' : 'Duyệt & Cấp phép'}</span>
                {adminStats.pending > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500 text-white text-[10px] font-bold leading-none tabular-nums">
                    {adminStats.pending}
                  </span>
                )}
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label={isEn ? 'Target workspace environment' : 'Môi trường kết nối bộ cài'}
            className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-[11px]"
          >
            <button
              type="button"
              onClick={() => setTargetEnv('production')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                targetEnv === 'production'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              Production
            </button>
            <button
              type="button"
              onClick={() => setTargetEnv('demo')}
              className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                targetEnv === 'demo'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                  : 'text-slate-500'
              }`}
            >
              Demo
            </button>
          </div>
        </div>
      </div>

      {/* Live Authorization Status Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
          effectiveCanManage
            ? 'border-emerald-200 bg-emerald-50/70 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/35 dark:text-emerald-200'
            : verifiedLicense
              ? 'border-indigo-200 bg-indigo-50/70 text-indigo-900 dark:border-indigo-900 dark:bg-indigo-950/35 dark:text-indigo-200'
              : 'border-amber-200 bg-amber-50/80 text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-200'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {effectiveCanManage || verifiedLicense ? (
            <Unlock className="w-4 h-4 shrink-0" />
          ) : (
            <Lock className="w-4 h-4 shrink-0" />
          )}
          <div className="min-w-0">
            {effectiveCanManage ? (
              <span>
                <strong>Quyền Quản trị / Quản lý đang hoạt động:</strong> Bạn được tải trực tiếp mọi bộ cài đặt và duyệt yêu cầu cấp phép cho nhân sự.
              </span>
            ) : verifiedLicense ? (
              <span>
                <strong>Đã mở khóa bằng mã {verifiedLicense.maskedKey}</strong> · Cấp cho <strong>{verifiedLicense.licenseeName}</strong> · Còn <strong>{verifiedLicense.remainingDownloads}/{verifiedLicense.maxDownloads}</strong> lượt tải
                {verifiedLicense.expiresAt ? ` · Hạn đến ${new Date(verifiedLicense.expiresAt).toLocaleDateString('vi-VN')}` : ''}.
              </span>
            ) : (
              <span>
                <strong>Chế độ khóa bảo vệ đang bật:</strong> Bạn cần gửi yêu cầu để Admin duyệt hoặc nhập mã giấy phép (<span className="font-mono">NEXO-LIC-...</span>) để tải file cài đặt.
              </span>
            )}
          </div>
        </div>
        {!effectiveCanManage && !verifiedLicense && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCenterMode('request')}
              className="rounded-lg bg-amber-600 hover:bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer whitespace-nowrap"
            >
              Xin cấp phép / Nhập mã
            </button>
          </div>
        )}
        {verifiedLicense && !effectiveCanManage && (
          <button
            type="button"
            onClick={() => {
              setVerifiedLicense(null);
              setLicenseInput('');
            }}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Khóa lại
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-xs font-medium ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback.text}</span>
        </div>
      )}

      {/* One-time Issued License Key Banner (Admin just approved / generated) */}
      {issuedKeyBanner && (
        <div className="rounded-xl border border-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 dark:border-emerald-700 p-4 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              Mã giấy phép mới cấp cho {issuedKeyBanner.name} (chỉ hiển thị 1 lần để bảo mật)
            </div>
            <button
              type="button"
              onClick={() => setIssuedKeyBanner(null)}
              className="text-emerald-700 dark:text-emerald-300 hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 font-mono text-sm font-bold text-slate-900 dark:text-white tracking-wider">
              {issuedKeyBanner.key}
            </code>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(issuedKeyBanner.key);
                setCopiedIssuedKey(true);
                window.setTimeout(() => setCopiedIssuedKey(false), 2000);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              {copiedIssuedKey ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedIssuedKey ? 'Đã sao chép' : 'Sao chép gửi người dùng'}</span>
            </button>
          </div>
          <p className="text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
            Hệ thống chỉ lưu mã băm bảo mật (SHA-256) trên máy chủ. Hãy sao chép và gửi ngay cho nhân sự/khách hàng được cấp phép.
          </p>
        </div>
      )}

      {/* MODE 1: REQUEST ACCESS & LICENSE UNLOCK */}
      {centerMode === 'request' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Unlock with License Key */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-600" />
                Mở khóa bằng Mã Giấy phép
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nếu Quản trị viên đã duyệt yêu cầu và gửi mã <span className="font-mono">NEXO-LIC-...</span>, hãy nhập vào đây để tải bộ cài tương ứng.
              </p>
            </div>
            <form onSubmit={handleVerifyLicense} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mã giấy phép (License Key)
                </label>
                <input
                  type="text"
                  value={licenseInput}
                  onChange={(e) => setLicenseInput(e.target.value)}
                  placeholder="NEXO-LIC-XXXX-XXXX-XXXX"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-sm uppercase tracking-wider text-slate-900 dark:text-white"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={verifyingKey}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {verifyingKey ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Unlock className="w-3.5 h-3.5" />}
                <span>Xác thực &amp; Mở khóa tải</span>
              </button>
            </form>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 space-y-1">
              <p>• Mã giấy phép được kiểm tra trực tiếp trên máy chủ và chỉ mở các nền tảng được duyệt.</p>
              <p>• Mỗi lần tải sẽ dùng một liên kết bảo mật tạm thời (hiệu lực 10 phút), không lộ mã gốc trên thanh địa chỉ.</p>
            </div>
          </div>

          {/* Right: Request Access Form */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-slate-950 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-emerald-600" />
                Gửi Yêu cầu Xin Duyệt &amp; Cấp phép Tải App
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Yêu cầu sẽ hiển thị ngay trong bảng Quản trị của Admin/Quản lý để xét duyệt và cấp mã tải.
              </p>
            </div>

            {submittedCode && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/35 p-3 text-xs text-emerald-800 dark:text-emerald-200">
                Đã tiếp nhận yêu cầu mã <strong className="font-mono">{submittedCode}</strong>. Vui lòng chờ Quản trị viên duyệt và gửi mã giấy phép qua email/Zalo nội bộ.
              </div>
            )}

            <form onSubmit={handleSubmitRequest} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Họ và tên *
                  </label>
                  <input
                    required
                    value={reqName}
                    onChange={(e) => setReqName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Email công việc *
                  </label>
                  <input
                    required
                    type="email"
                    value={reqEmail}
                    onChange={(e) => setReqEmail(e.target.value)}
                    placeholder="ten@congty.vn"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Số điện thoại / Zalo
                  </label>
                  <input
                    value={reqPhone}
                    onChange={(e) => setReqPhone(e.target.value)}
                    placeholder="090xxxxxxx"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Chi nhánh / Phòng ban / Công ty
                  </label>
                  <input
                    value={reqCompany}
                    onChange={(e) => setReqCompany(e.target.value)}
                    placeholder="Cửa hàng Quận 1 / Kế toán"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Chọn nền tảng đề nghị cấp phép
                </label>
                <div className="flex flex-wrap gap-2">
                  {ALL_PLATFORM_META.map((p) => {
                    const checked = reqPlatforms.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => toggleReqPlatform(p.id)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          checked
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {checked ? '✓ ' : ''}
                        {p.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mục đích / Thiết bị cài đặt *
                </label>
                <textarea
                  required
                  rows={2}
                  value={reqReason}
                  onChange={(e) => setReqReason(e.target.value)}
                  placeholder="Ví dụ: Cài máy tính quầy thu ngân Windows & điện thoại quản lý iOS tại chi nhánh Q1..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReq}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {submittingReq ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                <span>Gửi yêu cầu xin duyệt tải app</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODE 2: MANAGER / ADMIN APPROVAL CONSOLE */}
      {centerMode === 'admin' && effectiveCanManage && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Chờ duyệt</div>
              <div className="text-xl font-bold text-amber-600 tabular-nums">{adminStats.pending}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Đang hiệu lực</div>
              <div className="text-xl font-bold text-emerald-600 tabular-nums">{adminStats.approved}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Sắp hết hạn (7N)</div>
              <div className="text-xl font-bold text-orange-600 tabular-nums">{adminStats.expiringSoon || 0}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Đã thu hồi</div>
              <div className="text-xl font-bold text-rose-600 tabular-nums">{adminStats.revoked}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Tổng lượt tải</div>
              <div className="text-xl font-bold text-indigo-600 tabular-nums">{adminStats.totalDownloads || adminLogs.length}</div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
              <div className="text-slate-500">Tổng hồ sơ</div>
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">{adminStats.total}</div>
            </div>
          </div>

          {/* Direct Issue License Bar */}
          <form
            onSubmit={handleDirectIssue}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between gap-2">
              <h4 className="font-bold text-slate-950 dark:text-white flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-600" />
                Cấp mã Giấy phép Tải App Trực tiếp
              </h4>
              <button
                type="button"
                onClick={() => void loadAdminRequests()}
                className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 hover:text-slate-900 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
                <span>Làm mới</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                value={directName}
                onChange={(e) => setDirectName(e.target.value)}
                placeholder="Tên người / thiết bị nhận"
                className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5"
              />
              <input
                value={directEmail}
                onChange={(e) => setDirectEmail(e.target.value)}
                placeholder="Email (tùy chọn)"
                className="sm:col-span-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-1.5"
              />
              <input
                type="number"
                min={1}
                max={365}
                value={directDays}
                onChange={(e) => setDirectDays(Number(e.target.value) || 30)}
                title="Số ngày hiệu lực"
                className="sm:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center"
              />
              <input
                type="number"
                min={1}
                max={500}
                value={directMaxDl}
                onChange={(e) => setDirectMaxDl(Number(e.target.value) || 10)}
                title="Số lượt tải tối đa"
                className="sm:col-span-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-2 py-1.5 text-center"
              />
              <button
                type="submit"
                disabled={adminBusyId === 'direct_issue'}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3 py-1.5 font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Tạo mã cấp phép</span>
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 mr-1">Nền tảng:</span>
              {ALL_PLATFORM_META.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => toggleDirectPlatform(p.id)}
                  className={`px-2 py-0.5 rounded border font-semibold cursor-pointer ${
                    directPlatforms.includes(p.id)
                      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {p.shortLabel}
                </button>
              ))}
              <span className="text-slate-400 ml-2">
                (Hiệu lực: {directDays} ngày · Tối đa {directMaxDl} lượt tải)
              </span>
            </div>
          </form>

          {/* Approval Requests Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">
                Danh sách Yêu cầu &amp; Giấy phép đã cấp
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <label className="inline-flex items-center gap-1">
                  Hạn mặc định:
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={approveDays}
                    onChange={(e) => setApproveDays(Number(e.target.value) || 30)}
                    className="w-12 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1 py-0.5 text-center"
                  />
                  ngày
                </label>
                <label className="inline-flex items-center gap-1">
                  Lượt tải:
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={approveMaxDl}
                    onChange={(e) => setApproveMaxDl(Number(e.target.value) || 5)}
                    className="w-12 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-1 py-0.5 text-center"
                  />
                </label>
              </div>
            </div>

            {adminRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Chưa có yêu cầu xin tải ứng dụng nào. Khi nhân sự gửi biểu mẫu hoặc bạn tạo mã trực tiếp, danh sách sẽ hiển thị tại đây.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Mã YC / Người đề nghị</th>
                      <th className="px-3 py-2">Nền tảng &amp; Lý do</th>
                      <th className="px-3 py-2">Mã GP / Lượt tải</th>
                      <th className="px-3 py-2">Trạng thái</th>
                      <th className="px-3 py-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {adminRecords.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2.5">
                          <div className="font-mono text-[10px] text-slate-500">{rec.requestCode}</div>
                          <div className="font-semibold text-slate-900 dark:text-white">{rec.fullName}</div>
                          <div className="text-[11px] text-slate-500">
                            {rec.email} {rec.phone ? `· ${rec.phone}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 max-w-[240px]">
                          <div className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                            {(rec.allowedPlatforms || rec.requestedPlatforms).join(', ')}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate" title={rec.reason}>
                            {rec.reason}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          {rec.licenseKeyMasked ? (
                            <>
                              <div className="font-semibold text-slate-800 dark:text-slate-200">
                                {rec.licenseKeyMasked}
                              </div>
                              <div className="text-slate-500">
                                {rec.downloadsUsed}/{rec.maxDownloads ?? 5} lượt
                                {rec.expiresAt ? ` · đến ${new Date(rec.expiresAt).toLocaleDateString('vi-VN')}` : ''}
                              </div>
                            </>
                          ) : (
                            <span className="text-slate-400">Chưa cấp</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`text-[11px] font-bold ${
                              rec.status === 'approved'
                                ? 'text-emerald-600'
                                : rec.status === 'pending'
                                  ? 'text-amber-600'
                                  : rec.status === 'revoked'
                                    ? 'text-rose-600'
                                    : 'text-slate-500'
                            }`}
                          >
                            {rec.status === 'approved'
                              ? 'Đã cấp phép'
                              : rec.status === 'pending'
                                ? 'Chờ duyệt'
                                : rec.status === 'revoked'
                                  ? 'Đã thu hồi'
                                  : 'Từ chối'}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            {rec.status === 'pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={adminBusyId === rec.id}
                                  onClick={() => void handleAdminApprove(rec)}
                                  className="rounded-md bg-emerald-600 hover:bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer disabled:opacity-50"
                                >
                                  Duyệt &amp; Cấp mã
                                </button>
                                <button
                                  type="button"
                                  disabled={adminBusyId === rec.id}
                                  onClick={() => void handleAdminReject(rec)}
                                  className="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  Từ chối
                                </button>
                              </>
                            )}
                            {rec.status === 'approved' && (
                              <button
                                type="button"
                                disabled={adminBusyId === rec.id}
                                onClick={() => void handleAdminRevoke(rec)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-300 dark:border-rose-800 px-2.5 py-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                              >
                                <Ban className="w-3 h-3" />
                                Thu hồi
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Download Audit Log Table */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-xs">
              <div className="font-bold text-slate-900 dark:text-white">
                Nhật ký Lượt tải Bộ cài đặt ({adminLogs.length})
              </div>
              <button
                type="button"
                disabled={exportingAuditCsv || adminLogs.length === 0}
                onClick={() => void handleExportAuditLogsCsv()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
              >
                <Download className="w-3 h-3" />
                <span>{exportingAuditCsv ? 'Đang xuất...' : 'Xuất CSV kiểm toán'}</span>
              </button>
            </div>
            {adminLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                Chưa có lượt tải bộ cài đặt nào được ghi nhận.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-500 sticky top-0">
                    <tr>
                      <th className="px-3 py-2">Thời gian</th>
                      <th className="px-3 py-2">Người tải / Chế độ</th>
                      <th className="px-3 py-2">Nền tảng</th>
                      <th className="px-3 py-2">Mã GP</th>
                      <th className="px-3 py-2">Thiết bị / IP ẩn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {adminLogs.slice(0, 50).map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                        <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap text-slate-500">
                          {new Date(log.at).toLocaleString('vi-VN')}
                        </td>
                        <td className="px-3 py-2">
                          <div className="font-semibold text-slate-900 dark:text-white">{log.actorName}</div>
                          <div className="text-[10px] text-slate-500">
                            {log.mode === 'manager_session' ? 'Phiên Quản lý' : `Mã GP (${log.requestCode || ''})`}
                          </div>
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                          {log.platform}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                          {log.licenseKeyMasked || '—'}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-500 whitespace-nowrap">
                          {log.userAgentSummary} · {log.ipMasked}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODE 3: INSTALLER CARDS & GUIDE */}
      {centerMode === 'download' && (
        <>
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
                  Tự tạo biểu tượng Desktop &amp; Start Menu chạy cửa sổ độc lập không thanh trình duyệt.
                </p>
                <div className="text-[11px] text-slate-500 font-mono">.bat · 64-bit · Edge/Chrome</div>
              </div>
              <div className="flex items-center gap-2">
                {renderDownloadButton('windows', isEn ? 'Download Setup' : 'Tải bộ cài Win')}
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
                  Tạo gói NEXO ERP.app trong Applications kèm biểu tượng Retina, mở bằng Spotlight &amp; Dock.
                </p>
                <div className="text-[11px] text-slate-500 font-mono">.command → .app · M1–M4 / Intel</div>
              </div>
              <div className="flex items-center gap-2">
                {renderDownloadButton('macos', isEn ? 'Download Mac' : 'Tải bộ cài Mac')}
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
                  Hồ sơ Apple (.mobileconfig) hoặc 2 chạm Safari để có ứng dụng toàn màn hình trên iPhone.
                </p>
                <div className="text-[11px] text-slate-500 font-mono">.mobileconfig · iOS 15+ · Safari</div>
              </div>
              <div className="flex items-center gap-2">
                {renderDownloadButton('ios', isEn ? 'iOS Profile' : 'Tải cài iOS')}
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
                  Cài 1 chạm qua Chrome/Samsung Internet, kèm gói đóng gói .APK / .AAB lên Google Play.
                </p>
                <div className="text-[11px] text-slate-500 font-mono">PWA Native · APK Kit · Android 9+</div>
              </div>
              <div className="flex items-center gap-2">
                {renderDownloadButton('mobile_kit', isEn ? 'APK / Mobile Kit' : 'Tải gói APK Kit')}
                <button
                  type="button"
                  onClick={() => setActiveTab('android')}
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  {isEn ? 'Guide' : 'Chi tiết'}
                </button>
              </div>
            </div>
          </div>

          {/* Detail Tabs + QR */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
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
                  <div className="space-y-3">
                    <h4 className="text-base font-bold text-slate-950 dark:text-white">
                      Hướng dẫn cài đặt trên Windows 10 / 11
                    </h4>
                    <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
                      <li>Sau khi được Admin duyệt cấp phép, bấm <strong>Tải bộ cài Win</strong> để nhận tệp <code className="font-mono">NEXO-Setup-Windows.bat</code>.</li>
                      <li>Nhấp đúp tệp vừa tải (nếu SmartScreen hiện, chọn <em>More info → Run anyway</em>).</li>
                      <li>Biểu tượng NEXO ERP tự tạo trên Desktop &amp; Start Menu và khởi chạy độc lập.</li>
                    </ol>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <div className="w-56">{renderDownloadButton('windows', 'Tải NEXO-Setup-Windows.bat', false)}</div>
                      {isInstallable && !isInstalled && (
                        <button
                          type="button"
                          disabled={installingPwa}
                          onClick={() => void handleInstallPwaNow()}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <span>Cài trực tiếp qua Edge / Chrome</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'macos' && (
                  <div className="space-y-3">
                    <h4 className="text-base font-bold text-slate-950 dark:text-white">
                      Hướng dẫn cài đặt trên macOS (Apple Silicon &amp; Intel)
                    </h4>
                    <ol className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 list-decimal pl-5 leading-relaxed">
                      <li><strong>Cách 1:</strong> Tải <code className="font-mono">NEXO-Install-macOS.command</code> sau khi mở khóa giấy phép, chuột phải → Mở (Open).</li>
                      <li><strong>Cách 2 (Safari 14+):</strong> Trên thanh menu Safari chọn <em>Tệp (File) → Thêm vào Dock… (Add to Dock)</em>.</li>
                    </ol>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <div className="w-60">{renderDownloadButton('macos', 'Tải NEXO-Install-macOS.command', false)}</div>
                      <button
                        type="button"
                        onClick={() => void handleCopyMacTerminalCmd()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
                      >
                        {copiedCmd ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Terminal className="w-3.5 h-3.5" />}
                        <span>{copiedCmd ? 'Đã copy lệnh Terminal' : 'Copy lệnh cài 1 dòng (10p)'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {activeTab === 'ios' && (
                  <div className="space-y-3">
                    <h4 className="text-base font-bold text-slate-950 dark:text-white">
                      Hướng dẫn cài đặt trên iPhone &amp; iPad (iOS)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-600 dark:text-slate-300">
                      <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                        <div className="font-bold text-slate-900 dark:text-white">Cách A · Hồ sơ Apple (.mobileconfig)</div>
                        <p>Mở trên Safari sau khi được cấp phép → Tải hồ sơ → Vào Cài đặt iPhone → Đã tải về hồ sơ → Cài đặt.</p>
                      </div>
                      <div className="space-y-1.5 border-t border-slate-200 dark:border-slate-800 pt-2.5">
                        <div className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1">
                          <Share className="w-3.5 h-3.5 text-indigo-600" /> Cách B · Safari 2 chạm
                        </div>
                        <p>Bấm Chia sẻ (thanh dưới Safari) → Chọn <em>Thêm vào MH chính</em> → Bấm <em>Thêm</em>.</p>
                      </div>
                    </div>
                    <div className="w-60 pt-1">{renderDownloadButton('ios', 'Tải hồ sơ iOS (.mobileconfig)', false)}</div>
                  </div>
                )}

                {activeTab === 'android' && (
                  <div className="space-y-3">
                    <h4 className="text-base font-bold text-slate-950 dark:text-white">
                      Hướng dẫn cài đặt trên Android
                    </h4>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Quét mã QR bằng Chrome trên điện thoại Android sau khi được cấp phép để cài WebAPK hoặc tải bộ đóng gói APK/Play Store.
                    </p>
                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <div className="w-60">{renderDownloadButton('mobile_kit', 'Tải gói APK / Mobile Kit (.zip)', false)}</div>
                      {browser === 'chrome' && isInstallable && (
                        <button
                          type="button"
                          onClick={() => void handleInstallPwaNow()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Cài PWA Android ngay</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'kits' && (
                  <div className="space-y-3">
                    <h4 className="text-base font-bold text-slate-950 dark:text-white">
                      Bộ đóng gói doanh nghiệp (.EXE · .DMG · .APK · .AAB · .IPA)
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                        <div className="text-xs font-bold text-slate-950 dark:text-white">Electron Desktop Kit (.EXE &amp; .DMG)</div>
                        <p className="text-xs text-slate-500">Dự án sẵn sàng biên dịch Windows NSIS &amp; macOS Universal DMG.</p>
                        {renderDownloadButton('electron_kit', 'NEXO-Desktop-EXE-DMG-Kit.zip')}
                      </div>
                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                        <div className="text-xs font-bold text-slate-950 dark:text-white">Capacitor &amp; TWA Mobile Kit (.APK / .IPA)</div>
                        <p className="text-xs text-slate-500">Cấu hình sẵn Capacitor 6 &amp; Google Bubblewrap TWA.</p>
                        {renderDownloadButton('mobile_kit', 'NEXO-Mobile-Android-iOS-Kit.zip')}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>Bảo vệ bằng mã giấy phép SHA-256 &amp; token tải xuống hết hạn sau 10 phút.</span>
                </span>
                <span className="font-mono truncate max-w-[240px]">v{currentVersion} · {origin}</span>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col items-center justify-between text-center gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold text-slate-950 dark:text-white">
                  Quét QR mở trang Xin phép &amp; Tải App
                </div>
                <p className="text-xs text-slate-500">
                  Mở Camera trên iPhone hoặc Android để gửi yêu cầu cấp phép hoặc nhập mã tải trên di động.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-3">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR code trang cấp phép và tải ứng dụng NEXO"
                    className="w-40 h-40 object-contain"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-40 h-40 flex items-center justify-center text-slate-400">
                    <QrCode className="w-10 h-10" />
                  </div>
                )}
              </div>
              <div className="w-full space-y-2">
                <div className="text-[11px] font-mono text-slate-500 truncate px-2">
                  {downloadPageUrl}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyDownloadLink()}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Đã copy link' : 'Copy link trang cấp phép'}</span>
                  </button>
                  {variant !== 'page' && (
                    <a
                      href="/tai-ung-dung"
                      className="inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Authorized NEXO Installers' : 'Trung tâm Cấp phép & Tải bộ cài NEXO'}
      >
        <div className="relative w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5 sm:p-6 shadow-2xl">
          <div className="flex items-center justify-between gap-4 pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2.5">
              <NexoBrandMark size="sm" tone="auto" />
              <span className="text-xs text-slate-400">·</span>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                Trung tâm Cấp phép &amp; Tải Ứng dụng
              </span>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Đóng"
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
                  <span>Quay lại hệ thống</span>
                </button>
              ) : (
                <>
                  <a
                    href="/"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Trang chủ</span>
                  </a>
                  {onOpenLogin && (
                    <button
                      type="button"
                      onClick={onOpenLogin}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white whitespace-nowrap cursor-pointer"
                    >
                      <span>Đăng nhập</span>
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
