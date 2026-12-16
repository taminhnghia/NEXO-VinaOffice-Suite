import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { HorizonInvestorSnapshot } from '../types/nexoHorizon';
import { NexoBrandMark } from './ui/NexoBrandMark';

interface PublicInvestorRoomPageProps {
  accessToken: string;
  onExitPreview?: () => void;
}

interface RoomMeta {
  title: string;
  audienceType: string;
  periodLabel: string;
  expiresAt: string;
  organizationName: string;
}

export const PublicInvestorRoomPage: React.FC<PublicInvestorRoomPageProps> = ({
  accessToken,
  onExitPreview,
}) => {
  const [meta, setMeta] = useState<RoomMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState('');
  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [snapshot, setSnapshot] = useState<HorizonInvestorSnapshot | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingMeta(true);
    setMetaError('');
    fetch(`/api/public/investor-room/${encodeURIComponent(accessToken)}/meta`)
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as { meta?: RoomMeta; error?: string };
        if (!active) return;
        if (!res.ok || !data.meta) {
          setMetaError(data.error || 'Liên kết Phòng Báo cáo không tồn tại hoặc đã bị thu hồi.');
        } else {
          setMeta(data.meta);
        }
      })
      .catch(() => {
        if (active) setMetaError('Không thể kết nối máy chủ NEXO.');
      })
      .finally(() => {
        if (active) setLoadingMeta(false);
      });
    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setUnlockError('');
    setUnlocking(true);
    try {
      const res = await fetch(`/api/public/investor-room/${encodeURIComponent(accessToken)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        snapshot?: HorizonInvestorSnapshot;
        error?: string;
      };
      if (!res.ok || !data.snapshot) {
        setUnlockError(data.error || 'Mật khẩu không chính xác.');
      } else {
        setSnapshot(data.snapshot);
      }
    } catch {
      setUnlockError('Lỗi kết nối khi mở khóa phòng báo cáo.');
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#060B14] text-white flex flex-col">
      <header className="border-b border-slate-800/80 bg-[#060B14]/95 backdrop-blur px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <NexoBrandMark size="sm" tone="dark" />
          <span className="hidden sm:inline-block h-4 w-px bg-slate-800" />
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400">
            <Lock className="w-3.5 h-3.5" />
            <span>READ-ONLY INVESTOR &amp; AUDIT ROOM</span>
          </span>
        </div>
        {onExitPreview && (
          <button
            type="button"
            onClick={onExitPreview}
            className="h-9 px-3.5 rounded-xl border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Quay lại ERP</span>
          </button>
        )}
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-10">
        {loadingMeta ? (
          <div className="py-24 flex items-center justify-center gap-3 text-sm text-slate-400">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-400" />
            <span>Đang xác thực liên kết Phòng Báo cáo...</span>
          </div>
        ) : metaError ? (
          <div className="max-w-md mx-auto rounded-2xl border border-rose-800/70 bg-rose-950/30 p-6 text-center space-y-3">
            <Lock className="w-8 h-8 text-rose-400 mx-auto" />
            <h1 className="text-lg font-extrabold">Không thể truy cập Phòng Báo cáo</h1>
            <p className="text-xs text-rose-200 leading-relaxed">{metaError}</p>
          </div>
        ) : !snapshot ? (
          <div className="max-w-md mx-auto rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 space-y-6 shadow-2xl">
            <div className="space-y-2 text-center">
              <div className="w-12 h-12 rounded-2xl bg-indigo-600/20 border border-indigo-500/40 text-indigo-400 flex items-center justify-center mx-auto">
                <KeyRound className="w-6 h-6" />
              </div>
              <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                {meta?.organizationName} · {meta?.periodLabel}
              </div>
              <h1 className="text-xl font-extrabold">{meta?.title}</h1>
              <p className="text-xs text-slate-400 leading-relaxed">
                Phòng báo cáo tài chính chỉ đọc dành cho Cổ đông / Ngân hàng / Kiểm toán. Nhập mật khẩu được cấp để mở khóa số liệu trực tuyến.
              </p>
            </div>

            {unlockError && (
              <div className="rounded-xl border border-rose-800 bg-rose-950/50 px-3.5 py-2.5 text-xs text-rose-200">
                {unlockError}
              </div>
            )}

            <form onSubmit={handleUnlock} className="space-y-4">
              <label className="block space-y-1.5">
                <span className="text-xs font-semibold text-slate-300">Mật khẩu truy cập</span>
                <input
                  type="password"
                  required
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Nhập mật khẩu (VD bản mẫu: NEXO2027)"
                  className="w-full h-11 rounded-xl border border-slate-700 bg-slate-950 px-3.5 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </label>
              <button
                type="submit"
                disabled={unlocking}
                className="w-full h-11 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-sm font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                {unlocking ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                <span>Mở khóa Báo cáo Chỉ đọc</span>
              </button>
            </form>
            <div className="text-center text-[11px] text-slate-500">
              Mã phòng: <span className="font-mono">{accessToken}</span> · Hiệu lực tới {meta?.expiresAt}
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Unlocked Header */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-xs font-mono text-emerald-400 font-bold">
                  <Building2 className="w-4 h-4" />
                  <span>{snapshot.organizationName} · {snapshot.periodLabel}</span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">{meta?.title}</h1>
              </div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
                <CheckCircle2 className="w-4 h-4" />
                <span>Chế độ Chỉ đọc · Dữ liệu Kiểm chứng SHA-256</span>
              </div>
            </div>

            {/* KPI Row */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
                <div className="text-xs text-slate-400">Doanh thu Hợp nhất tháng</div>
                <div className="text-2xl font-mono font-extrabold text-white">
                  {(snapshot.kpis.monthlyRevenueVnd / 1e9).toFixed(2)} tỷ
                </div>
                <div className="text-xs font-bold text-emerald-400 inline-flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" /> +{snapshot.kpis.yoyGrowthPct}% YoY
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
                <div className="text-xs text-slate-400">Biên Lãi Gộp / EBITDA</div>
                <div className="text-2xl font-mono font-extrabold text-emerald-400">
                  {snapshot.kpis.grossMarginPct}% / {snapshot.kpis.ebitdaMarginPct}%
                </div>
                <div className="text-xs text-slate-400">Chuẩn sổ cái TT200</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
                <div className="text-xs text-slate-400">Tiền mặt Ròng &amp; Runway</div>
                <div className="text-2xl font-mono font-extrabold text-cyan-400">
                  {(snapshot.kpis.netCashVnd / 1e9).toFixed(2)} tỷ
                </div>
                <div className="text-xs text-slate-400">{snapshot.kpis.cashRunwayMonths} tháng an toàn</div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 space-y-1">
                <div className="text-xs text-slate-400">Quy mô Chuỗi &amp; OTIF</div>
                <div className="text-2xl font-mono font-extrabold text-indigo-400">
                  {snapshot.kpis.activeStoresCount} cửa hàng
                </div>
                <div className="text-xs text-slate-400">OTIF cung ứng {snapshot.kpis.otifCompliancePct}%</div>
              </div>
            </div>

            {/* Chart + Boardroom Memo */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
                <h2 className="text-sm font-extrabold text-white">
                  Xu hướng Doanh thu &amp; EBITDA 6 tháng gần nhất (triệu đồng)
                </h2>
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={snapshot.monthlySeries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                      <XAxis dataKey="month" stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <YAxis stroke="#94a3b8" tick={{ fontSize: 11 }} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', fontSize: 12 }}
                      />
                      <Area type="monotone" dataKey="revenueM" name="Doanh thu (tr)" stroke="#60a5fa" fill="#3b82f6" fillOpacity={0.2} />
                      <Area type="monotone" dataKey="ebitdaM" name="EBITDA (tr)" stroke="#34d399" fill="#10b981" fillOpacity={0.28} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-4">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                    CFO EXECUTIVE BOARDROOM MEMO
                  </div>
                  <p className="text-sm text-slate-200 leading-relaxed">{snapshot.boardroomMemo}</p>
                </div>
                <div className="pt-3 border-t border-slate-800 space-y-2">
                  <div className="text-xs font-extrabold text-white">Nhật ký Kiểm toán Toàn vẹn SHA-256</div>
                  {snapshot.auditTrail.map((a) => (
                    <div key={a.id} className="rounded-xl bg-slate-950/80 border border-slate-800 p-3 text-xs space-y-1">
                      <div className="flex justify-between font-mono text-[10px]">
                        <span className="text-indigo-400 font-bold">{a.module} · {a.actor}</span>
                        <span className="text-slate-500">{a.sha256.slice(0, 14)}</span>
                      </div>
                      <div className="text-slate-300">{a.event}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

export default PublicInvestorRoomPage;
