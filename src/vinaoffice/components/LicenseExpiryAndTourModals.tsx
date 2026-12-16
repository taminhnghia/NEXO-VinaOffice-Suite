import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  FileText,
  QrCode,
  ShieldCheck,
  Sparkles,
  Star,
  Users,
  X,
} from 'lucide-react';
import type { AppLanguage, CmsConfigData, OfficeDocument } from '../types';
import type { EffectiveLicenseStatus } from '../utils/licenseTrialEngine';
import { createCloudPaymentOrder } from '../services/officeStore';
import { buildVietQrPayload, renderQrPngDataUrl } from '../utils/vietQrAndBarcode';
import { downloadBlob } from '../utils/officeIO';

// ============================================================================
// 1. EXPIRY REMINDER BANNER (Shown when <= 7 days left on Local Trial or Plan)
// ============================================================================
export const LicenseExpiryReminderBanner: React.FC<{
  license: EffectiveLicenseStatus;
  onOpenRenewal: () => void;
  onSignIn: () => void;
  onDismiss: () => void;
}> = ({ license, onOpenRenewal, onSignIn, onDismiss }) => {
  if (!license.shouldRemind || license.isExpired) return null;

  return (
    <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-900 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
      <div className="flex items-center gap-2 min-w-0">
        <Clock className="w-4 h-4 text-amber-600 shrink-0" />
        <span className="font-medium">
          {license.mode === 'local_trial'
            ? `Bản dùng thử Cục bộ (Local 30 ngày) còn ${license.daysRemaining} ngày (hết hạn ${new Date(
                license.expiresAt
              ).toLocaleDateString('vi-VN')}). Đăng nhập Google hoặc gia hạn để tiếp tục không gián đoạn!`
            : `${license.labelVi} (còn ${license.daysRemaining} ngày đến ${new Date(
                license.expiresAt
              ).toLocaleDateString('vi-VN')}). Gia hạn ngay để giữ toàn bộ tính năng nâng cao!`}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {license.mode === 'local_trial' && (
          <button
            type="button"
            onClick={onSignIn}
            className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
          >
            Đăng nhập Google (0đ)
          </button>
        )}
        <button
          type="button"
          onClick={onOpenRenewal}
          className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold"
        >
          Gia hạn VietQR
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="p-1 rounded hover:bg-amber-200/60 dark:hover:bg-amber-900/60"
          title="Ẩn nhắc nhở phiên này"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

// ============================================================================
// 2. AUTO-EXPIRY & VIETQR RENEWAL MODAL (30-Day Local Trial / Plan Expired)
// ============================================================================
interface RenewalPlanSpec {
  id: 'basic' | 'pro' | 'enterprise';
  name: string;
  monthlyVnd: number;
}

export const LicenseRenewalModal: React.FC<{
  open: boolean;
  forceLock: boolean;
  license: EffectiveLicenseStatus;
  user: User | null;
  cmsConfig: CmsConfigData;
  officeDocs: OfficeDocument[];
  onSignIn: () => void;
  onClose: () => void;
}> = ({ open, forceLock, license, user, cmsConfig, officeDocs, onSignIn, onClose }) => {
  const [planId, setPlanId] = useState<'basic' | 'pro' | 'enterprise'>('basic');
  const [cycle, setCycle] = useState<'monthly' | '3m' | '6m' | 'annual'>('annual');
  const [qrUrl, setQrUrl] = useState('');
  const [transferCode, setTransferCode] = useState('');
  const [senderName, setSenderName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [bankRef, setBankRef] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const plans: RenewalPlanSpec[] = [
    { id: 'basic', name: 'Cá nhân / Freelance (Cơ bản)', monthlyVnd: cmsConfig.basicPriceMonthly || 19000 },
    { id: 'pro', name: 'Chuyên nghiệp Pro', monthlyVnd: cmsConfig.proPriceMonthly || 49000 },
    { id: 'enterprise', name: 'Doanh nghiệp SME', monthlyVnd: cmsConfig.enterprisePriceMonthly || 129000 },
  ];

  const selectedPlan = plans.find((p) => p.id === planId) || plans[0];
  const cycleMultiplier = cycle === 'annual' ? 12 : cycle === '6m' ? 6 : cycle === '3m' ? 3 : 1;
  const discountRate = cycle === 'annual' ? 0.25 : cycle === '6m' ? 0.15 : cycle === '3m' ? 0.1 : 0;
  const totalVnd = Math.round(selectedPlan.monthlyVnd * cycleMultiplier * (1 - discountRate));

  useEffect(() => {
    if (!open) return;
    setTransferCode(`GH-${planId.toUpperCase()}-${Date.now().toString(36).toUpperCase().slice(-5)}`);
    setSenderName(user?.displayName || user?.email?.split('@')[0] || '');
    setSubmitted(false);
    setError('');
  }, [open, planId, user]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    const payload = buildVietQrPayload({
      bankBin: '970422',
      accountNo: '0988686868',
      amount: totalVnd,
      description: `${transferCode || 'GIAHAN'} ${cycle}`,
    });
    void renderQrPngDataUrl(payload, 200).then((url) => {
      if (active) setQrUrl(url);
    });
    return () => {
      active = false;
    };
  }, [open, totalVnd, transferCode, cycle]);

  if (!open) return null;

  const handleExportSafeBackup = () => {
    const payload = JSON.stringify(
      {
        version: 'vinaoffice-backup-v1',
        exportedAt: Date.now(),
        accountEmail: user?.email || 'local',
        docs: officeDocs,
      },
      null,
      2
    );
    downloadBlob(
      new Blob([payload], { type: 'application/json;charset=utf-8' }),
      `vinaoffice-backup-antoan-${new Date().toISOString().slice(0, 10)}.vinaoffice-backup.json`
    );
  };

  const handleSubmitRenewal = async () => {
    if (!user) {
      setError('Vui lòng đăng nhập Google trước khi gửi xác thực gia hạn.');
      return;
    }
    if (!senderName.trim() || !bankRef.trim()) {
      setError('Vui lòng nhập Họ tên người chuyển khoản và Mã giao dịch ngân hàng.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await createCloudPaymentOrder(user, {
        orderType: 'plan_renewal',
        targetTierId: planId,
        targetLabel: `Gia hạn ${selectedPlan.name}`,
        billingCycle: cycle,
        amountVnd: totalVnd,
        transferCode,
        bankRef: bankRef.trim(),
        senderName: senderName.trim(),
        phone: phone.trim(),
        receiptImageData: '',
        note: `Yêu cầu gia hạn phần mềm VinaOffice AI (${cycle})`,
      });
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi đơn xác thực gia hạn.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                {license.isExpired
                  ? license.mode === 'expired_local' || license.mode === 'local_trial'
                    ? 'Hết hạn dùng thử Cục bộ 30 ngày — Vui lòng Gia hạn hoặc Đăng nhập'
                    : 'Gói phần mềm VinaOffice AI đã hết hạn — Gia hạn ngay'
                  : 'Gia hạn & Nâng cấp Gói VinaOffice AI (VietQR)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {license.isExpired
                  ? 'Toàn bộ tài liệu của bạn vẫn an toàn. Bạn luôn có thể tải bản sao lưu cục bộ hoặc gia hạn qua VietQR (Admin CMS duyệt nhanh).'
                  : `${license.labelVi} · Còn ${license.daysRemaining} ngày.`}
              </p>
            </div>
          </div>
          {!forceLock && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Always-Available Safe Backup & Student Free Sign-In */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={handleExportSafeBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
          >
            <Download className="w-3.5 h-3.5 text-emerald-600" />
            <span>Tải sao lưu an toàn ({officeDocs.length} tệp .json)</span>
          </button>
          {!user && (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Đăng nhập Google (Học sinh & Sinh viên 0đ)</span>
            </button>
          )}
        </div>

        {/* Plan & Promo Cycle Selector */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {plans.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPlanId(p.id)}
                className={`p-2.5 rounded-xl border text-left transition-colors ${
                  planId === p.id
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                }`}
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                <div className="text-xs font-extrabold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                  {p.monthlyVnd.toLocaleString('vi-VN')} ₫/tháng
                </div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'monthly', label: '1 tháng' },
                { id: '3m', label: '3 tháng (-10%)' },
                { id: '6m', label: '6 tháng (-15%)' },
                { id: 'annual', label: '1 năm (-25%)' },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCycle(c.id)}
                className={`py-1.5 rounded-md text-[11px] font-bold ${
                  cycle === c.id
                    ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                    : 'text-slate-500'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        {/* VietQR Block */}
        {qrUrl && (
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
            <img src={qrUrl} alt="VietQR Gia hạn" className="w-36 h-36 rounded-lg bg-white p-1.5 shadow-xs shrink-0" />
            <div className="text-xs space-y-1.5 flex-1">
              <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {totalVnd.toLocaleString('vi-VN')} ₫
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                MB Bank · STK: <strong className="font-mono">0988686868</strong> · Công ty CP VinaOffice VN
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-500">Nội dung CK:</span>
                <code className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 font-bold text-[11px]">
                  {transferCode}
                </code>
                <button
                  type="button"
                  onClick={() => navigator.clipboard?.writeText(transferCode).catch(() => {})}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Verification Form */}
        {submitted ? (
          <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Đã gửi xác thực gia hạn ({transferCode}) — Chờ Admin CMS duyệt!</span>
            </div>
            <p className="text-[11px]">
              Ngay sau khi Admin đối soát và duyệt đơn trong tab "Duyệt QR Drive & Gia hạn", hạn dùng phần mềm sẽ tự động gia hạn.
            </p>
          </div>
        ) : user ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="Họ tên chủ TK chuyển *"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Số điện thoại / Zalo"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              />
            </div>
            <input
              value={bankRef}
              onChange={(e) => setBankRef(e.target.value)}
              placeholder="Mã giao dịch / Số bút toán ngân hàng *"
              className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
            />
            {error && (
              <div className="px-3 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs">
                {error}
              </div>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmitRenewal()}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>{submitting ? 'Đang gửi xác thực...' : 'Gửi xác thực Gia hạn (Chờ Admin CMS duyệt)'}</span>
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
};

// ============================================================================
// 3. 3-STEP INTERACTIVE QUICK TOUR (30 SECONDS)
// ============================================================================
export const QuickStartTourModal: React.FC<{
  open: boolean;
  onFinish: () => void;
}> = ({ open, onFinish }) => {
  const [step, setStep] = useState(0);
  if (!open) return null;

  const slides = [
    {
      icon: FileText,
      color: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
      badge: 'Bước 1 / 3 · Soạn thảo & In chuẩn 1:1',
      title: 'Ribbon Thu gọn Thông minh & In 1:1 chuẩn A4',
      desc: 'Trong VinaDoc, VinaSheet và VinaSlide, bật "Tự ẩn khi gõ" để thanh công cụ tự thu gọn khi bạn nhập liệu giúp vùng làm việc siêu thoáng. Bản Xem trước in và bản In ra khớp kích thước 1:1.',
      tip: 'Mẹo: Bôi đen bất kỳ đoạn chữ nào trong VinaDoc để hiện thanh định dạng nhanh & trợ lý AI ngay tại chỗ!',
    },
    {
      icon: Star,
      color: 'bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
      badge: 'Bước 2 / 3 · Tối ưu Cá nhân & Chia sẻ Link',
      title: 'Ghim Top 5 Tiện ích & Chia sẻ Link mọi công cụ',
      desc: 'Nhấn biểu tượng Ngôi sao (★) ở bất kỳ tiện ích nào để ghim ngay lên trang chủ. Mọi phân hệ và công cụ (Tỷ giá VCB, Thời tiết, Hóa đơn QR, VinaPDF...) đều có nút Chia sẻ đường dẫn riêng!',
      tip: 'Mẹo: Chọn vai trò Học sinh–Sinh viên / Văn phòng / Kế toán ngay trên Hub để lọc nhanh công cụ hay dùng nhất.',
    },
    {
      icon: Users,
      color: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      badge: 'Bước 3 / 3 · Kết nối & Sao lưu Riêng tư',
      title: 'VinaBook, VinaChat & Sao lưu Tài khoản Google Riêng',
      desc: 'Đăng bài media, nhắn tin trực tiếp với cộng đồng qua VinaBook/VinaChat và tạo bản sao lưu Cloud riêng tư theo từng tài khoản Google (hoặc tải tệp .vinaoffice-backup.json lưu Google Drive).',
      tip: 'Chế độ dùng thử Cục bộ hoạt động miễn phí 30 ngày; đăng nhập Google để đồng bộ dài hạn và miễn phí cho Sinh viên!',
    },
  ];

  const current = slides[step];
  const Icon = current.icon;

  return (
    <div className="fixed inset-0 z-[65] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            {current.badge}
          </span>
          <button
            type="button"
            onClick={onFinish}
            className="text-xs font-semibold text-slate-400 hover:text-slate-600"
          >
            Bỏ qua
          </button>
        </div>

        <div className={`w-12 h-12 rounded-2xl ${current.color} flex items-center justify-center`}>
          <Icon className="w-6 h-6" />
        </div>

        <div className="space-y-2">
          <h3 className="text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
            {current.title}
          </h3>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {current.desc}
          </p>
          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-[11.5px] text-slate-700 dark:text-slate-300 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <span>{current.tip}</span>
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          <div className="flex items-center gap-1.5">
            {slides.map((_, idx) => (
              <span
                key={idx}
                className={`h-1.5 rounded-full transition-all ${
                  idx === step ? 'w-6 bg-blue-600' : 'w-1.5 bg-slate-300 dark:bg-slate-700'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Quay lại
              </button>
            )}
            {step < slides.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s + 1)}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <span>Tiếp theo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onFinish}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <span>Bắt đầu dùng ngay!</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
