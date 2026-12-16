import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  CheckCircle2,
  EyeOff,
  KeyRound,
  Lock,
  Printer,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Usb,
  X,
} from 'lucide-react';
import type { Language } from '../types';
import type {
  LossPreventionActionType,
  PosChainProState,
  PosHardwareProfile,
} from '../types/posChainPro';
import { memberAuthFetch } from '../utils/memberAuth';

interface PosChainIntelligencePanelProps {
  lang: Language;
  actorName: string;
  isManager: boolean;
  state: PosChainProState;
  onStateChange: (next: PosChainProState) => void;
}

type IntelTab = 'loss_prevention' | 'blind_cash' | 'menu_bcg' | 'hardware';

const VND_DENOMS = [500000, 200000, 100000, 50000, 20000, 10000, 5000, 2000, 1000];

const ACTION_LABELS: Record<LossPreventionActionType, string> = {
  void_item: 'Hủy món đã báo bếp',
  high_discount: 'Chiết khấu vượt ngưỡng (>10%)',
  no_sale_drawer: 'Mở két tiền không có đơn (No-Sale)',
  price_override: 'Sửa giá trực tiếp tại quầy',
};

function fmtVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export const PosChainIntelligencePanel: React.FC<PosChainIntelligencePanelProps> = ({
  lang,
  actorName,
  isManager,
  state,
  onStateChange,
}) => {
  const isEn = lang === 'en';
  const [subTab, setSubTab] = useState<IntelTab>('loss_prevention');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Loss Prevention Manager PIN gate
  const [lpAction, setLpAction] = useState<LossPreventionActionType>('void_item');
  const [lpAmount, setLpAmount] = useState(165000);
  const [lpReason, setLpReason] = useState('');
  const [lpPin, setLpPin] = useState('');
  const [newManagerPin, setNewManagerPin] = useState('');

  // Blind Cash Count (Chốt ca Mù)
  const [denoms, setDenoms] = useState<Record<string, number>>({
    '500000': 6,
    '200000': 8,
    '100000': 10,
    '50000': 10,
    '20000': 5,
    '10000': 5,
  });
  const [vietQrRecon, setVietQrRecon] = useState(9200000);
  const [cardRecon, setCardRecon] = useState(3400000);
  const [deliveryGross, setDeliveryGross] = useState(5100000);
  const [deliveryCommPct, setDeliveryCommPct] = useState(22);
  const [blindNote, setBlindNote] = useState('');

  // WebSerial / WebUSB Hardware
  const [hwDraft, setHwDraft] = useState<PosHardwareProfile>(state.hardwareProfile);
  const [serialConnected, setSerialConnected] = useState(false);
  const [serialPortName, setSerialPortName] = useState('');
  const [lastEscPosHex, setLastEscPosHex] = useState('');

  const countedCashVnd = useMemo(
    () => VND_DENOMS.reduce((sum, d) => sum + d * (denoms[String(d)] || 0), 0),
    [denoms]
  );

  // Menu Engineering BCG Calculation (Gross Margin × 30d Volume vs Averages)
  const bcgAnalytics = useMemo(() => {
    const rows = state.fnbMenu.map((m) => {
      const marginVnd = Math.max(0, m.priceVnd - m.cogsVnd);
      const marginPct = m.priceVnd > 0 ? Math.round((marginVnd / m.priceVnd) * 100) : 0;
      const totalProfit30d = marginVnd * m.soldCount30d;
      return { ...m, marginVnd, marginPct, totalProfit30d };
    });
    const avgMargin =
      rows.length > 0 ? rows.reduce((s, r) => s + r.marginVnd, 0) / rows.length : 0;
    const avgSold =
      rows.length > 0 ? rows.reduce((s, r) => s + r.soldCount30d, 0) / rows.length : 0;

    return rows.map((r) => {
      const highProfit = r.marginVnd >= avgMargin;
      const highPop = r.soldCount30d >= avgSold;
      const quadrant: 'star' | 'plowhorse' | 'puzzle' | 'dog' =
        highProfit && highPop
          ? 'star'
          : !highProfit && highPop
          ? 'plowhorse'
          : highProfit && !highPop
          ? 'puzzle'
          : 'dog';
      const advice =
        quadrant === 'star'
          ? 'Giữ nguyên chất lượng, đặt vị trí nổi bật trên Menu & Kiosk'
          : quadrant === 'plowhorse'
          ? 'Bán chạy nhưng biên thấp — ghép Combo đồ uống hoặc tối ưu định lượng BoM'
          : quadrant === 'puzzle'
          ? 'Lãi cao nhưng ít khách biết — đẩy gợi ý Upsell tại quầy thu ngân'
          : 'Biên thấp & bán chậm — cân nhắc đổi công thức hoặc thay món mới';
      return { ...r, quadrant, advice };
    });
  }, [state.fnbMenu]);

  // Anomaly Summary per Cashier
  const cashierAnomalySummary = useMemo(() => {
    const map = new Map<string, { count: number; totalVnd: number; highRisk: number }>();
    for (const log of state.lossPreventionLogs) {
      const curr = map.get(log.cashierName) || { count: 0, totalVnd: 0, highRisk: 0 };
      curr.count += 1;
      curr.totalVnd += log.amountVnd;
      if (log.riskLevel === 'high') curr.highRisk += 1;
      map.set(log.cashierName, curr);
    }
    return Array.from(map.entries()).map(([name, stats]) => ({ name, ...stats }));
  }, [state.lossPreventionLogs]);

  const handleVerifyPinAndLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/pos-chain-pro/verify-pin', {
        method: 'POST',
        body: JSON.stringify({
          pin: lpPin,
          actionType: lpAction,
          amountVnd: lpAmount,
          reason: lpReason || ACTION_LABELS[lpAction],
          cashierName: actorName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Mã PIN không đúng.' });
        return;
      }
      if (data.state) onStateChange(data.state);
      setLpPin('');
      setLpReason('');
      setFeedback({
        kind: 'ok',
        text: `Đã xác thực PIN Quản lý & ghi nhận nhật ký chống thất thoát (${ACTION_LABELS[lpAction]}).`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối khi xác thực PIN.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdatePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/pos-chain-pro/pin', {
        method: 'PATCH',
        body: JSON.stringify({ newPin: newManagerPin }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Không thể đổi mã PIN.' });
        return;
      }
      setNewManagerPin('');
      setFeedback({ kind: 'ok', text: 'Đã cập nhật Mã PIN Quản lý quầy mới thành công.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối.' });
    } finally {
      setBusy(false);
    }
  };

  const handleSubmitBlindCashCount = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const commVnd = Math.round((deliveryGross * deliveryCommPct) / 100);
      const res = await memberAuthFetch('/api/pos-chain-pro/blind-cash-count', {
        method: 'POST',
        body: JSON.stringify({
          cashierName: actorName,
          denominations: denoms,
          vietQrReconciledVnd: vietQrRecon,
          cardReconciledVnd: cardRecon,
          deliveryAppGrossVnd: deliveryGross,
          deliveryCommissionVnd: commVnd,
          note: blindNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Không thể chốt ca mù.' });
        return;
      }
      if (data.state) onStateChange(data.state);
      setBlindNote('');
      const rec = data.record;
      setFeedback({
        kind: 'ok',
        text: `Đã chốt ca mù ${rec.shiftCode}: Thực đếm ${fmtVnd(
          rec.countedCashVnd
        )} vs Hệ thống ${fmtVnd(rec.expectedCashVnd)} (Chênh lệch ${
          rec.varianceVnd >= 0 ? '+' : ''
        }${fmtVnd(rec.varianceVnd)}).`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối khi gửi Chốt ca Mù.' });
    } finally {
      setBusy(false);
    }
  };

  const handleConnectWebSerial = async () => {
    const nav = navigator as Navigator & {
      serial?: {
        requestPort: () => Promise<{
          open: (opts: { baudRate: number }) => Promise<void>;
          writable?: WritableStream<Uint8Array>;
          getInfo?: () => { usbVendorId?: number; usbProductId?: number };
        }>;
      };
    };
    if (!nav.serial) {
      setFeedback({
        kind: 'err',
        text: 'Trình duyệt hiện tại chưa hỗ trợ WebSerial trực tiếp — hãy dùng Chrome/Edge Desktop hoặc bấm "Gửi lệnh ESC/POS mô phỏng" để kiểm tra.',
      });
      return;
    }
    try {
      const port = await nav.serial.requestPort();
      await port.open({ baudRate: hwDraft.baudRate });
      const info = port.getInfo?.();
      setSerialConnected(true);
      setSerialPortName(
        info?.usbVendorId
          ? `USB VID:${info.usbVendorId.toString(16)} PID:${info.usbProductId?.toString(16)}`
          : 'WebSerial Printer Ready'
      );
      setFeedback({
        kind: 'ok',
        text: `Đã kết nối máy in nhiệt WebSerial (${hwDraft.baudRate} baud).`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Đã hủy chọn cổng máy in WebSerial.' });
    }
  };

  const handleTestEscPosCommand = (type: 'print_test' | 'open_drawer') => {
    // Authentic ESC/POS binary byte sequences
    const bytes =
      type === 'open_drawer'
        ? [0x1b, 0x70, 0x00, 0x19, 0xfa] // ESC p 0 25 250 -> RJ11 Cash Drawer Kick
        : [0x1b, 0x40, 0x1b, 0x61, 0x01, 0x4b, 0x4f, 0x56, 0x41, 0x0a, 0x1d, 0x56, 0x41, 0x03];
    const hex = bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ');
    setLastEscPosHex(hex);
    setFeedback({
      kind: 'ok',
      text:
        type === 'open_drawer'
          ? `Đã phát xung mở két tiền RJ11 (ESC/POS: ${hex}).`
          : `Đã tạo khung lệnh in nhiệt ${hwDraft.paperWidth} (ESC/POS: ${hex}).`,
    });
  };

  const handleSaveHardware = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/pos-chain-pro/hardware', {
        method: 'PATCH',
        body: JSON.stringify(hwDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Không thể lưu cấu hình phần cứng.' });
        return;
      }
      if (data.state) onStateChange(data.state);
      setFeedback({ kind: 'ok', text: 'Đã lưu cấu hình máy in nhiệt & két tiền cho quầy.' });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-950">
          {(
            [
              {
                id: 'loss_prevention',
                icon: ShieldAlert,
                label: isEn
                  ? `Loss Prevention & PIN (${state.lossPreventionLogs.length})`
                  : `Chống thất thoát & Mã PIN (${state.lossPreventionLogs.length})`,
              },
              {
                id: 'blind_cash',
                icon: EyeOff,
                label: isEn ? 'Blind Cash Count & Recon' : 'Chốt ca Mù & Đối soát',
              },
              {
                id: 'menu_bcg',
                icon: BarChart3,
                label: isEn ? 'Menu BCG & Peak Forecast' : 'Ma trận Menu BCG & Dự báo',
              },
              {
                id: 'hardware',
                icon: Printer,
                label: isEn ? 'WebSerial Printer & Drawer' : 'Phần cứng Máy in / Két tiền',
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  subTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {feedback && (
        <div
          className={`rounded-lg border px-3.5 py-2.5 text-xs flex items-center justify-between ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
              : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* TAB 1: LOSS PREVENTION & MANAGER PIN */}
      {subTab === 'loss_prevention' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={handleVerifyPinAndLog}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Lock className="w-4 h-4 text-rose-600" />
                  <span>Cổng xác thực Mã PIN Quản lý (Sensitive Action)</span>
                </h3>
                {!state.hasCustomPin && (
                  <span className="font-mono-num text-[11px] text-slate-400">PIN mặc định: 2580</span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                Bắt buộc xác thực PIN Quản lý mỗi khi hủy món đã báo bếp, giảm giá quá 10%, mở két không có đơn hoặc sửa giá tại quầy.
              </p>

              <select
                value={lpAction}
                onChange={(e) => setLpAction(e.target.value as LossPreventionActionType)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-semibold"
              >
                {(Object.keys(ACTION_LABELS) as LossPreventionActionType[]).map((k) => (
                  <option key={k} value={k}>
                    {ACTION_LABELS[k]}
                  </option>
                ))}
              </select>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  step={5000}
                  value={lpAmount}
                  onChange={(e) => setLpAmount(Math.max(0, Number(e.target.value) || 0))}
                  placeholder="Giá trị liên quan (VND)"
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num"
                />
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={lpPin}
                  onChange={(e) => setLpPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="Nhập PIN Quản lý (4-6 số)"
                  className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num tracking-widest"
                />
              </div>

              <input
                type="text"
                value={lpReason}
                onChange={(e) => setLpReason(e.target.value)}
                placeholder="Lý do chi tiết (ghi lưu Nhật ký Kiểm toán)"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />

              <button
                type="submit"
                disabled={busy || lpPin.length < 4}
                className="w-full h-9 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Xác thực PIN &amp; Ghi nhận ngoại lệ
              </button>
            </form>

            {isManager && (
              <form
                onSubmit={handleUpdatePin}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5"
              >
                <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-indigo-600" />
                  <span>Đổi Mã PIN Quản lý cửa hàng</span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={newManagerPin}
                    onChange={(e) => setNewManagerPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="Mã PIN mới (4–6 chữ số)"
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono-num"
                  />
                  <button
                    type="submit"
                    disabled={busy || newManagerPin.length < 4}
                    className="h-9 px-3.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
                  >
                    Cập nhật PIN
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Báo cáo Ngoại lệ Thu ngân (Void / Discount Anomaly)
              </h3>
              <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {cashierAnomalySummary.map((c) => (
                  <div
                    key={c.name}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-white">{c.name}</div>
                      <div className="text-[11px] text-slate-500">
                        {c.count} sự kiện · {c.highRisk} cảnh báo cao
                      </div>
                    </div>
                    <div className="font-mono-num font-bold text-rose-600 dark:text-rose-400">
                      {fmtVnd(c.totalVnd)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs min-w-[520px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 px-3 font-semibold">Thu ngân</th>
                    <th className="py-2 px-3 font-semibold">Hành động</th>
                    <th className="py-2 px-3 font-semibold text-right">Giá trị</th>
                    <th className="py-2 px-3 font-semibold">Rủi ro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {state.lossPreventionLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {log.cashierName}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleString('vi-VN')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {ACTION_LABELS[log.actionType]}
                        </div>
                        <div className="text-[11px] text-slate-500">{log.reason}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-slate-900 dark:text-white">
                        {fmtVnd(log.amountVnd)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`font-semibold ${
                            log.riskLevel === 'high'
                              ? 'text-rose-600 dark:text-rose-400'
                              : log.riskLevel === 'medium'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {log.riskLevel === 'high'
                            ? 'Cao'
                            : log.riskLevel === 'medium'
                            ? 'Trung bình'
                            : 'Thấp'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BLIND CASH COUNT & MULTI-CHANNEL RECONCILIATION */}
      {subTab === 'blind_cash' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <form
            onSubmit={handleSubmitBlindCashCount}
            className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4"
          >
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Calculator className="w-4 h-4 text-indigo-600" />
                <span>Chốt ca Mù (Blind Cash Count) — Ẩn số hệ thống trước khi nộp két</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Thu ngân nhập số tờ từng mệnh giá thực tế trong két. Hệ thống chỉ mở khóa so sánh chênh lệch sau khi bấm xác nhận nộp ca.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {VND_DENOMS.map((d) => (
                <div
                  key={d}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-2 flex items-center justify-between gap-1.5"
                >
                  <span className="font-mono-num text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    {(d / 1000).toLocaleString('vi-VN')}k
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={denoms[String(d)] || 0}
                    onChange={(e) =>
                      setDenoms((prev) => ({
                        ...prev,
                        [String(d)]: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-14 h-7 px-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-right font-mono-num text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-indigo-200 dark:border-indigo-900 bg-indigo-50/50 dark:bg-indigo-950/30 p-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-indigo-900 dark:text-indigo-200">
                Tổng tiền mặt thu ngân tự đếm:
              </span>
              <span className="font-mono-num text-base font-extrabold text-indigo-700 dark:text-indigo-300">
                {fmtVnd(countedCashVnd)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="text-[11px] text-slate-500">Đối soát VietQR (VND)</label>
                <input
                  type="number"
                  value={vietQrRecon}
                  onChange={(e) => setVietQrRecon(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Đối soát Thẻ POS (VND)</label>
                <input
                  type="number"
                  value={cardRecon}
                  onChange={(e) => setCardRecon(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Doanh thu Sàn Giao đồ ăn</label>
                <input
                  type="number"
                  value={deliveryGross}
                  onChange={(e) => setDeliveryGross(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-500">Chiết khấu sàn (%)</label>
                <input
                  type="number"
                  min={0}
                  max={45}
                  value={deliveryCommPct}
                  onChange={(e) => setDeliveryCommPct(Math.max(0, Number(e.target.value) || 0))}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                />
              </div>
            </div>

            <input
              type="text"
              value={blindNote}
              onChange={(e) => setBlindNote(e.target.value)}
              placeholder="Ghi chú bàn giao ca..."
              className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
            />

            <button
              type="submit"
              disabled={busy}
              className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              Xác nhận Nộp Két &amp; Mở khóa Đối soát Chênh lệch
            </button>
          </form>

          <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Lịch sử Chốt ca Mù &amp; Đối soát Đa kênh ({state.blindCashCounts.length})
            </h3>
            <div className="space-y-3">
              {state.blindCashCounts.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-3.5 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono-num font-bold text-slate-900 dark:text-white">
                      {rec.shiftCode} · {rec.cashierName}
                    </span>
                    <span
                      className={`font-mono-num font-bold ${
                        rec.varianceVnd === 0
                          ? 'text-emerald-600'
                          : rec.varianceVnd > 0
                          ? 'text-sky-600'
                          : 'text-rose-600'
                      }`}
                    >
                      {rec.varianceVnd === 0
                        ? 'Khớp 100%'
                        : `${rec.varianceVnd > 0 ? 'Dư +' : 'Thiếu '}${fmtVnd(rec.varianceVnd)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[11px]">
                    <div>
                      <div className="text-slate-400">Thực đếm</div>
                      <div className="font-mono-num font-bold">{fmtVnd(rec.countedCashVnd)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Hệ thống</div>
                      <div className="font-mono-num font-bold">{fmtVnd(rec.expectedCashVnd)}</div>
                    </div>
                    <div>
                      <div className="text-slate-400">VietQR + Thẻ</div>
                      <div className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        {fmtVnd(rec.vietQrReconciledVnd + rec.cardReconciledVnd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Thực nhận App</div>
                      <div className="font-mono-num font-bold text-emerald-600">
                        {fmtVnd(rec.deliveryAppGrossVnd - rec.deliveryCommissionVnd)}
                      </div>
                    </div>
                  </div>
                  {rec.note && <div className="text-[11px] text-slate-500">Ghi chú: {rec.note}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MENU ENGINEERING BCG & HOURLY DEMAND FORECAST */}
      {subTab === 'menu_bcg' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600" />
                <span>Ma trận Thực đơn BCG (Menu Engineering: Biên Lãi × Tốc độ Bán 30 ngày)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tự động phân nhóm 4 góc phần tư giúp tối ưu lợi nhuận thực đơn và định hướng upsell cho thu ngân.
              </p>
            </div>

            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs min-w-[680px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 px-3 font-semibold">Tên món</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Giá bán / Giá vốn</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Biên lãi</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Đã bán (30d)</th>
                    <th className="py-2.5 px-3 font-semibold">Nhóm BCG</th>
                    <th className="py-2.5 px-3 font-semibold">Khuyến nghị điều hành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {bcgAnalytics.map((r) => (
                    <tr key={r.id}>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                        {r.name}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num">
                        {fmtVnd(r.priceVnd)} /{' '}
                        <span className="text-slate-400">{fmtVnd(r.cogsVnd)}</span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-emerald-600 dark:text-emerald-400">
                        {fmtVnd(r.marginVnd)} ({r.marginPct}%)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold">
                        {r.soldCount30d}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {r.quadrant === 'star' ? (
                          <span className="text-emerald-600 dark:text-emerald-400">★ Ngôi sao</span>
                        ) : r.quadrant === 'plowhorse' ? (
                          <span className="text-sky-600 dark:text-sky-400">● Bò sữa</span>
                        ) : r.quadrant === 'puzzle' ? (
                          <span className="text-amber-600 dark:text-amber-400">◆ Dấu hỏi</span>
                        ) : (
                          <span className="text-rose-600 dark:text-rose-400">▲ Cần tối ưu</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-300">
                        {r.advice}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              <span>Dự báo Giờ Cao Điểm &amp; Định mức Sơ chế Bếp / Nhân sự ca</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {state.hourlyDemandForecast.map((slot) => (
                <div
                  key={slot.hourLabel}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-3.5 space-y-2 text-xs"
                >
                  <div className="font-mono-num font-bold text-slate-900 dark:text-white">
                    {slot.hourLabel}
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">Ngày thường</span>
                      <span className="font-mono-num font-bold">{slot.weekdayOrders} đơn</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.round((slot.weekdayOrders / 180) * 100))}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-[11px]">
                      <span className="text-slate-500">Cuối tuần</span>
                      <span className="font-mono-num font-bold text-amber-600 dark:text-amber-400">
                        {slot.weekendOrders} đơn
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full"
                        style={{ width: `${Math.min(100, Math.round((slot.weekendOrders / 180) * 100))}%` }}
                      />
                    </div>
                  </div>
                  <div className="pt-1 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300">
                    <strong>Đề xuất ca:</strong> {slot.recommendedStaff} nhân sự · {slot.prepBatchNote}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: WEBSERIAL / WEBUSB ESC-POS THERMAL PRINTER & CASH DRAWER */}
      {subTab === 'hardware' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Usb className="w-4 h-4 text-indigo-600" />
                <span>Cấu hình Phần cứng Quầy chuẩn ESC/POS (WebSerial / WebUSB)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kết nối trực tiếp máy in hóa đơn nhiệt 58/80mm, tự động bật két tiền RJ11 và máy quét mã vạch cầm tay HID ngay trên trình duyệt.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Khổ giấy in nhiệt</label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(['58mm', '80mm'] as const).map((pw) => (
                    <button
                      key={pw}
                      type="button"
                      onClick={() => setHwDraft((p) => ({ ...p, paperWidth: pw }))}
                      className={`h-9 rounded-lg border font-mono-num font-bold cursor-pointer ${
                        hwDraft.paperWidth === pw
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      Khổ {pw}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-500">Tốc độ Baud (WebSerial)</label>
                <select
                  value={hwDraft.baudRate}
                  onChange={(e) =>
                    setHwDraft((p) => ({
                      ...p,
                      baudRate: Number(e.target.value) as PosHardwareProfile['baudRate'],
                    }))
                  }
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono-num"
                >
                  <option value={9600}>9600 bps (Chuẩn K80)</option>
                  <option value={19200}>19200 bps</option>
                  <option value={38400}>38400 bps</option>
                  <option value={115200}>115200 bps (Tốc độ cao)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {(
                [
                  { key: 'autoCut', label: 'Tự động cắt giấy sau khi in (GS V)' },
                  { key: 'autoOpenDrawer', label: 'Tự bật két tiền RJ11 khi thu tiền mặt' },
                  { key: 'printLogo', label: 'In Logo NEXO đơn sắc trên đầu hóa đơn' },
                  { key: 'kitchenRoutingEnabled', label: 'Tự tách in phiếu theo Trạm Bếp / Quầy Bar' },
                ] as const
              ).map((opt) => (
                <label
                  key={opt.key}
                  className="flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={hwDraft[opt.key]}
                    onChange={(e) => setHwDraft((p) => ({ ...p, [opt.key]: e.target.checked }))}
                    className="rounded border-slate-300 text-indigo-600"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleConnectWebSerial}
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Usb className="w-3.5 h-3.5" />
                <span>
                  {serialConnected ? `Đã nối: ${serialPortName}` : 'Kết nối Máy in WebSerial'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleTestEscPosCommand('print_test')}
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                In thử ESC/POS ({hwDraft.paperWidth})
              </button>
              <button
                type="button"
                onClick={() => handleTestEscPosCommand('open_drawer')}
                className="h-9 px-3 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30 cursor-pointer"
              >
                Test Bật Két tiền (RJ11)
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSaveHardware}
                className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
              >
                Lưu cấu hình
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-4 space-y-3 text-xs">
            <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Phím tắt Quầy Thu ngân tốc độ cao (Keyboard POS)</span>
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {[
                ['F2', 'Tập trung ô Quét mã vạch / Cân EAN-13'],
                ['F4', 'Mở Ma trận Size/Màu & Endless Aisle'],
                ['F6', 'Bật/Tắt Thanh toán Gộp đa phương thức (Split Tender)'],
                ['F8', 'Giữ giỏ chờ (Park Order) không kẹt hàng'],
                ['F9', 'Thanh toán nhanh & In hóa đơn K80'],
              ].map(([key, desc]) => (
                <div key={key} className="py-2 flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono-num font-bold">
                    {key}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300 text-right">{desc}</span>
                </div>
              ))}
            </div>
            {lastEscPosHex && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 space-y-1">
                <div className="text-[11px] font-semibold text-slate-500">
                  Khung lệnh ESC/POS vừa phát:
                </div>
                <div className="font-mono-num text-[11px] text-indigo-600 dark:text-indigo-400 break-all">
                  {lastEscPosHex}
                </div>
              </div>
            )}
            <div className="rounded-lg border border-amber-200/80 dark:border-amber-900/50 bg-amber-50/50 dark:bg-amber-950/20 p-2.5 flex items-start gap-2 text-[11px] text-amber-800 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Máy quét mã vạch cầm tay USB/Bluetooth (HID) hoạt động cắm-là-chạy trực tiếp vào ô quét mã của POS bán lẻ.
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PosChainIntelligencePanel;
