import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  Check,
  CheckCircle2,
  Copy,
  DatabaseBackup,
  Download,
  History,
  Loader2,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
  ShoppingCart,
  Unlock,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { ErpSubModuleId, ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';
import { readOfflinePosQueue } from '../../utils/offlinePosQueue';
import { getOfflineQueue } from '../../utils/offlineSyncQueue';

export type AutomationHubTab = 'vietqr' | 'replenish' | 'closing' | 'snapshots';

interface ErpAutomationHubModalProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  onNavigateModule: (sub: ErpSubModuleId) => void;
  isManager: boolean;
  initialTab?: AutomationHubTab;
}

interface SnapshotFileItem {
  filename: string;
  sizeBytes?: number;
  createdAt?: string;
  reason?: string;
}

const fmtVnd = (n: number) => `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;

export const ErpAutomationHubModal: React.FC<ErpAutomationHubModalProps> = ({
  open,
  onClose,
  state,
  onStateChange,
  onNavigateModule,
  isManager,
  initialTab = 'vietqr',
}) => {
  const [tab, setTab] = useState<AutomationHubTab>(initialTab);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  // Tab 1: VietQR & Debt Reminder
  const bankVaults = useMemo(
    () => (state.cashVaults || []).filter((v) => v.bankName && v.bankAccountNo),
    [state.cashVaults]
  );
  const openReceivables = useMemo(
    () =>
      (state.debtEntries || []).filter(
        (d) => d.type === 'receivable' && (d.remainingAmountVnd || 0) > 0
      ),
    [state.debtEntries]
  );

  const [selectedBankId, setSelectedBankId] = useState('');
  const [selectedDebtId, setSelectedDebtId] = useState('');
  const [customBankCode, setCustomBankCode] = useState('VCB');
  const [customBankAcc, setCustomBankAcc] = useState('');
  const [customBankHolder, setCustomBankHolder] = useState('');
  const [customAmount, setCustomAmount] = useState('');
  const [customMemo, setCustomMemo] = useState('');
  const [copiedMsg, setCopiedMsg] = useState(false);

  // Tab 2: Smart Auto-Replenishment
  const [replenishQtys, setReplenishQtys] = useState<Record<string, number>>({});
  const [selectedSkus, setSelectedSkus] = useState<string[]>([]);

  // Tab 3: Month-End Closing
  const [closingPeriod, setClosingPeriod] = useState(() => new Date().toISOString().slice(0, 7));

  // Tab 4: Snapshots & Offline Queue
  const [snapshots, setSnapshots] = useState<SnapshotFileItem[]>([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [confirmRestoreFile, setConfirmRestoreFile] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setToast(null);
      setConfirmRestoreFile(null);
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onNet = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', onNet);
    window.addEventListener('offline', onNet);
    return () => {
      window.removeEventListener('online', onNet);
      window.removeEventListener('offline', onNet);
    };
  }, [open]);

  const activeBank = useMemo(() => {
    if (selectedBankId) {
      return bankVaults.find((v) => v.id === selectedBankId) || bankVaults[0];
    }
    return bankVaults[0];
  }, [bankVaults, selectedBankId]);

  const activeDebt = useMemo(() => {
    if (selectedDebtId) {
      return openReceivables.find((d) => d.id === selectedDebtId) || null;
    }
    return openReceivables[0] || null;
  }, [openReceivables, selectedDebtId]);

  const qrBankCode = (activeBank?.bankName || customBankCode || 'VCB').trim();
  const qrBankAcc = (activeBank?.bankAccountNo || customBankAcc || '').trim();
  const qrAccountHolder = (activeBank?.bankAccountHolder || customBankHolder || '').trim();
  const qrAmount =
    customAmount !== '' ? Math.max(0, Number(customAmount) || 0) : activeDebt?.remainingAmountVnd || 0;
  const qrMemo =
    customMemo.trim() ||
    (activeDebt ? `TT ${activeDebt.code} ${activeDebt.partnerName}` : 'Thanh toan don hang NEXO');

  const vietQrUrl = useMemo(() => {
    if (!qrBankCode || !qrBankAcc) return '';
    const params = new URLSearchParams();
    if (qrAmount > 0) params.set('amount', String(Math.round(qrAmount)));
    if (qrMemo) params.set('addInfo', qrMemo.slice(0, 60));
    if (qrAccountHolder) params.set('accountName', qrAccountHolder);
    return `https://img.vietqr.io/image/${encodeURIComponent(qrBankCode)}-${encodeURIComponent(qrBankAcc)}-compact2.png?${params.toString()}`;
  }, [qrBankCode, qrBankAcc, qrAmount, qrMemo, qrAccountHolder]);

  const reminderMessage = useMemo(() => {
    const partner = activeDebt?.partnerName || 'Quý khách hàng';
    const docRef = activeDebt ? `chứng từ ${activeDebt.code} (đến hạn ${activeDebt.dueDate})` : 'đơn hàng';
    const bankLine = qrBankAcc
      ? `\n- Ngân hàng: ${qrBankCode} · STK: ${qrBankAcc}${qrAccountHolder ? ` (${qrAccountHolder})` : ''}\n- Nội dung CK: ${qrMemo}`
      : '';
    return `Kính gửi ${partner},\nChúng tôi xin gửi thông báo đối chiếu & thanh toán ${docRef} với số tiền còn lại là ${fmtVnd(qrAmount)}.${bankLine}\nQuý khách có thể quét mã VietQR đính kèm để thanh toán nhanh chóng. Trân trọng cảm ơn!`;
  }, [activeDebt, qrAmount, qrBankCode, qrBankAcc, qrAccountHolder, qrMemo]);

  // Low-stock replenishment suggestions
  const replenishSuggestions = useMemo(() => {
    const stockBySku = new Map<
      string,
      { sku: string; productName: string; unit: string; onHand: number; minQty: number; unitCostVnd: number; supplierName: string }
    >();

    for (const prod of state.productCatalog || []) {
      const key = prod.sku.toUpperCase();
      stockBySku.set(key, {
        sku: prod.sku,
        productName: prod.name,
        unit: prod.unit || 'Cái',
        onHand: 0,
        minQty: prod.minStockQty || 10,
        unitCostVnd: prod.standardCostVnd || 0,
        supplierName: prod.defaultVendor || 'NCC Đề xuất',
      });
    }

    for (const lot of state.stockLots || []) {
      const key = lot.sku.toUpperCase();
      const existing = stockBySku.get(key);
      if (existing) {
        existing.onHand += Math.max(0, lot.qtyOnHand || 0);
        if (lot.minStockQty > existing.minQty) existing.minQty = lot.minStockQty;
        if (!existing.unitCostVnd && lot.unitCostVnd) existing.unitCostVnd = lot.unitCostVnd;
      } else {
        stockBySku.set(key, {
          sku: lot.sku,
          productName: lot.productName,
          unit: lot.unit || 'Cái',
          onHand: Math.max(0, lot.qtyOnHand || 0),
          minQty: lot.minStockQty || 10,
          unitCostVnd: lot.unitCostVnd || 0,
          supplierName: 'NCC Đề xuất',
        });
      }
    }

    return Array.from(stockBySku.values())
      .filter((item) => item.minQty > 0 && item.onHand <= item.minQty)
      .map((item) => ({
        ...item,
        suggestedQty: Math.max(item.minQty * 2 - item.onHand, 10),
      }))
      .sort((a, b) => a.onHand - b.onHand);
  }, [state.productCatalog, state.stockLots]);

  // Month-End Closing Diagnostics
  const closingChecks = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const pendingApprovals = (state.approvals || []).filter(
      (a) => a.status === 'pending_l1' || a.status === 'pending_l2' || a.status === 'pending_l3'
    );
    const pendingTransfers = (state.warehouseTransfers || []).filter((t) => t.status === 'pending');
    const pendingRemittances = (state.storeRemittances || []).filter(
      (r) => r.status === 'pending_confirm'
    );
    const openShifts = (state.cashShifts || []).filter((s) => s.status === 'open');
    const overdueDebts = (state.debtEntries || []).filter(
      (d) => d.remainingAmountVnd > 0 && (d.status === 'overdue' || (d.dueDate && d.dueDate < todayIso))
    );

    const periodRecord = (state.accountingPeriods || []).find((p) => p.period === closingPeriod);

    return {
      isLocked: periodRecord?.status === 'locked',
      lockedBy: periodRecord?.lockedBy,
      lockedAt: periodRecord?.lockedAt,
      items: [
        {
          id: 'chk_appr',
          label: 'Phiếu phê duyệt chi phí / thanh toán còn treo',
          count: pendingApprovals.length,
          ok: pendingApprovals.length === 0,
          moduleId: 'approvals' as ErpSubModuleId,
        },
        {
          id: 'chk_wms',
          label: 'Phiếu nhập / xuất kho WMS chưa xác nhận hoàn tất',
          count: pendingTransfers.length,
          ok: pendingTransfers.length === 0,
          moduleId: 'warehouse_wms' as ErpSubModuleId,
        },
        {
          id: 'chk_rem',
          label: 'Phiếu nộp tiền từ cửa hàng chưa xác nhận về quỹ tổng',
          count: pendingRemittances.length,
          ok: pendingRemittances.length === 0,
          moduleId: 'cash_treasury' as ErpSubModuleId,
        },
        {
          id: 'chk_shift',
          label: 'Ca thu ngân (Cash Shift) chưa chốt số dư cuối ca',
          count: openShifts.length,
          ok: openShifts.length === 0,
          moduleId: 'cash_treasury' as ErpSubModuleId,
        },
        {
          id: 'chk_debt',
          label: 'Công nợ quá hạn cần đối chiếu trích lập / nhắc nợ',
          count: overdueDebts.length,
          ok: overdueDebts.length === 0,
          moduleId: 'accounting_gl' as ErpSubModuleId,
        },
      ],
    };
  }, [state, closingPeriod]);

  const loadSnapshots = async () => {
    setSnapshotsLoading(true);
    try {
      const res = await memberAuthFetch('/api/admin/snapshots');
      const parsed = await safeReadApiJson<{ snapshots?: SnapshotFileItem[]; error?: string }>(res);
      if (res.ok && Array.isArray(parsed.data?.snapshots)) {
        setSnapshots(parsed.data.snapshots);
      } else {
        setSnapshots([]);
      }
    } catch {
      setSnapshots([]);
    } finally {
      setSnapshotsLoading(false);
    }
  };

  useEffect(() => {
    if (open && tab === 'snapshots' && isManager) {
      void loadSnapshots();
    }
  }, [open, tab, isManager]);

  const handleCopyReminder = async () => {
    try {
      await navigator.clipboard.writeText(reminderMessage);
      setCopiedMsg(true);
      setTimeout(() => setCopiedMsg(false), 2000);
    } catch {
      setToast({ tone: 'err', text: 'Trình duyệt không cho phép sao chép tự động.' });
    }
  };

  const handleAutoReplenish = async () => {
    const targets = replenishSuggestions.filter(
      (s) => selectedSkus.length === 0 || selectedSkus.includes(s.sku)
    );
    if (targets.length === 0) return;
    setBusy(true);
    setToast(null);
    try {
      const res = await memberAuthFetch('/api/erp/productivity/auto-replenish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: targets.map((t) => ({
            sku: t.sku,
            productName: t.productName,
            unit: t.unit,
            qty: replenishQtys[t.sku] ?? t.suggestedQty,
            unitCostVnd: t.unitCostVnd,
            supplierName: t.supplierName,
          })),
        }),
      });
      const parsed = await safeReadApiJson<{
        ok?: boolean;
        createdCodes?: string[];
        state?: ErpSuiteState;
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data?.ok) {
        throw new Error(parsed.data?.error || 'Không thể sinh phiếu RFQ tự động.');
      }
      if (parsed.data.state) onStateChange(parsed.data.state);
      setSelectedSkus([]);
      setToast({
        tone: 'ok',
        text: `Đã tạo tự động ${parsed.data.createdCodes?.length || targets.length} phiếu RFQ đặt bổ sung hàng trong phân hệ Mua hàng.`,
      });
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof Error ? err.message : 'Lỗi tạo RFQ tự động.' });
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePeriodLock = async (lock: boolean) => {
    if (!isManager) {
      setToast({ tone: 'err', text: 'Chỉ Quản trị viên / Kế toán trưởng mới có quyền khóa/mở kỳ.' });
      return;
    }
    setBusy(true);
    setToast(null);
    try {
      const res = await memberAuthFetch('/api/erp/productivity/close-period', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ period: closingPeriod, lock }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !parsed.data?.ok) {
        throw new Error(parsed.data?.error || 'Không thể cập nhật trạng thái kỳ kế toán.');
      }
      if (parsed.data.state) onStateChange(parsed.data.state);
      setToast({
        tone: 'ok',
        text: lock
          ? `Đã khóa sổ kỳ kế toán ${closingPeriod}. Mọi chỉnh sửa ngược kỳ sẽ bị chặn.`
          : `Đã mở khóa kỳ kế toán ${closingPeriod}.`,
      });
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof Error ? err.message : 'Lỗi cập nhật kỳ kế toán.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateSnapshot = async () => {
    if (!isManager) return;
    setBusy(true);
    setToast(null);
    try {
      const res = await memberAuthFetch('/api/admin/snapshots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Manual ERP Snapshot' }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(parsed.data?.error || 'Không thể tạo bản sao lưu.');
      setToast({ tone: 'ok', text: 'Đã tạo bản sao lưu Snapshot dữ liệu mới nhất trên máy chủ.' });
      await loadSnapshots();
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof Error ? err.message : 'Lỗi tạo Snapshot.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreSnapshot = async (filename: string) => {
    if (!isManager) return;
    setBusy(true);
    setToast(null);
    try {
      const res = await memberAuthFetch(
        `/api/admin/snapshots/${encodeURIComponent(filename)}/restore`,
        { method: 'POST' }
      );
      const parsed = await safeReadApiJson<{ ok?: boolean; error?: string }>(res);
      if (!res.ok) throw new Error(parsed.data?.error || 'Không thể khôi phục Snapshot.');
      // Refresh ERP state after restore
      const stateRes = await memberAuthFetch('/api/erp/state');
      const stateParsed = await safeReadApiJson<{ state?: ErpSuiteState }>(stateRes);
      if (stateParsed.data?.state) onStateChange(stateParsed.data.state);
      setConfirmRestoreFile(null);
      setToast({
        tone: 'ok',
        text: `Đã khôi phục toàn bộ dữ liệu từ bản Snapshot ${filename}.`,
      });
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof Error ? err.message : 'Lỗi khôi phục Snapshot.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadJsonBackup = async () => {
    setBusy(true);
    try {
      const res = await memberAuthFetch('/api/admin/backup');
      if (!res.ok) throw new Error('Bạn cần quyền Quản trị để tải file sao lưu JSON.');
      const text = await res.text();
      const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `nexo-erp-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setToast({ tone: 'ok', text: 'Đã tải xuống file sao lưu dữ liệu đầy đủ (.json).' });
    } catch (err) {
      setToast({ tone: 'err', text: err instanceof Error ? err.message : 'Không thể tải file backup.' });
    } finally {
      setBusy(false);
    }
  };

  if (!open) return null;

  const offlinePosPending = readOfflinePosQueue().length;
  const offlineErpPending = getOfflineQueue().length;

  const TABS: Array<{ id: AutomationHubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'vietqr', label: 'VietQR & Nhắc nợ', icon: QrCode },
    { id: 'replenish', label: `Tái đặt hàng (${replenishSuggestions.length})`, icon: ShoppingCart },
    { id: 'closing', label: 'Chốt tháng Kế toán', icon: CalendarCheck2 },
    { id: 'snapshots', label: 'Snapshot & Offline', icon: DatabaseBackup },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Trung tâm Tự động hóa & An toàn Dữ liệu ERP"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
              Trung tâm Tự động hóa &amp; An toàn Dữ liệu ERP
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
              VietQR thu nợ tự động · Gợi ý đặt hàng thông minh · Checklist chốt kỳ · Sao lưu &amp; Khôi phục Snapshot.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Trung tâm Tự động hóa"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar border-b border-slate-200 bg-slate-50/80 px-5 py-2 dark:border-slate-800 dark:bg-slate-900/60">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setToast(null);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {toast && (
            <div
              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                toast.tone === 'ok'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300'
                  : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300'
              }`}
            >
              <span>{toast.text}</span>
              <button type="button" onClick={() => setToast(null)} className="opacity-70 hover:opacity-100 cursor-pointer">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* TAB 1: VIETQR & DEBT REMINDER */}
          {tab === 'vietqr' && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-7 space-y-3">
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-900/50 space-y-3">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    1. Chọn Khoản Phải thu (TK 131) hoặc nhập số tiền cần tạo QR
                  </div>
                  {openReceivables.length > 0 ? (
                    <select
                      value={activeDebt?.id || ''}
                      onChange={(e) => {
                        setSelectedDebtId(e.target.value);
                        setCustomAmount('');
                        setCustomMemo('');
                      }}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {openReceivables.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.code} · {d.partnerName} · Còn nợ {fmtVnd(d.remainingAmountVnd)} (Hạn {d.dueDate})
                        </option>
                      ))}
                    </select>
                  ) : (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Hiện chưa có công nợ phải thu mở. Bạn vẫn có thể nhập số tiền &amp; nội dung bên dưới để tạo mã VietQR nhanh.
                    </p>
                  )}

                  {bankVaults.length > 0 ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Tài khoản ngân hàng thụ hưởng (từ Sổ quỹ)
                      </label>
                      <select
                        value={activeBank?.id || ''}
                        onChange={(e) => setSelectedBankId(e.target.value)}
                        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      >
                        {bankVaults.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.bankName} · {v.bankAccountNo} · {v.bankAccountHolder || v.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={customBankCode}
                        onChange={(e) => setCustomBankCode(e.target.value.toUpperCase())}
                        placeholder="Mã NH (VD: VCB)"
                        className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="text"
                        value={customBankAcc}
                        onChange={(e) => setCustomBankAcc(e.target.value)}
                        placeholder="Số tài khoản *"
                        className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      <input
                        type="text"
                        value={customBankHolder}
                        onChange={(e) => setCustomBankHolder(e.target.value)}
                        placeholder="Tên chủ TK"
                        className="h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Số tiền VietQR (VND)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={customAmount !== '' ? customAmount : String(qrAmount)}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                        Nội dung chuyển khoản
                      </label>
                      <input
                        type="text"
                        value={customMemo || qrMemo}
                        onChange={(e) => setCustomMemo(e.target.value)}
                        className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                {/* Ready-to-copy Debt Reminder Composer */}
                <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/50 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      2. Mẫu tin nhắn Nhắc nợ / Yêu cầu thanh toán (Zalo · Email)
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyReminder}
                      className="inline-flex h-7.5 items-center gap-1.5 rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-white dark:text-slate-900"
                    >
                      {copiedMsg ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{copiedMsg ? 'Đã sao chép!' : 'Sao chép tin nhắn'}</span>
                    </button>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-sans text-xs leading-relaxed text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                    {reminderMessage}
                  </pre>
                </div>
              </div>

              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center dark:border-slate-800 dark:bg-slate-900/60">
                {vietQrUrl ? (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm">
                      <img
                        src={vietQrUrl}
                        alt="Mã VietQR thanh toán công nợ"
                        className="h-60 w-auto object-contain"
                      />
                    </div>
                    <div className="mt-3 space-y-0.5 text-xs">
                      <div className="font-mono font-bold text-slate-900 dark:text-white">
                        {qrBankCode} · {qrBankAcc}
                      </div>
                      {qrAccountHolder && (
                        <div className="text-slate-600 dark:text-slate-300">{qrAccountHolder}</div>
                      )}
                      <div className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {fmtVnd(qrAmount)}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="space-y-2 py-8">
                    <QrCode className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-700" />
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Chưa có số tài khoản ngân hàng
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Nhập mã ngân hàng &amp; số tài khoản bên trái hoặc cấu hình trong Setup Wizard 5 phút để tạo mã VietQR tự động.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: SMART AUTO-REPLENISHMENT */}
          {tab === 'replenish' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                    Danh sách SKU dưới định mức an toàn (Tự tính số lượng cần đặt bổ sung)
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Công thức gợi ý: Đặt bổ sung lên gấp 2 lần định mức Min để tránh đứt gãy bán hàng.
                  </p>
                </div>
                {replenishSuggestions.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleAutoReplenish}
                    className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShoppingCart className="h-3.5 w-3.5" />}
                    <span>
                      Tạo {selectedSkus.length > 0 ? selectedSkus.length : replenishSuggestions.length} phiếu RFQ tự động
                    </span>
                  </button>
                )}
              </div>

              {replenishSuggestions.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-10 text-center dark:border-slate-800">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400 mb-2" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Không có mặt hàng nào dưới định mức tồn tối thiểu
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Khi tồn kho của SKU giảm xuống bằng hoặc dưới định mức Min, hệ thống sẽ tự đề xuất đơn mua tại đây.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 dark:bg-slate-900 dark:text-slate-300">
                      <tr>
                        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 w-8" />
                        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-800">SKU &amp; Sản phẩm</th>
                        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-right">Tồn / Min</th>
                        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-right">SL đặt gợi ý</th>
                        <th className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 text-right">Ước tính chi phí</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {replenishSuggestions.map((item) => {
                        const qty = replenishQtys[item.sku] ?? item.suggestedQty;
                        const checked = selectedSkus.includes(item.sku);
                        return (
                          <tr key={item.sku} className="bg-white dark:bg-slate-950">
                            <td className="px-3 py-2">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedSkus((prev) =>
                                    prev.includes(item.sku)
                                      ? prev.filter((x) => x !== item.sku)
                                      : [...prev, item.sku]
                                  )
                                }
                                className="h-4 w-4 rounded border-slate-300 text-emerald-600 cursor-pointer"
                              />
                            </td>
                            <td className="px-3 py-2">
                              <div className="font-semibold text-slate-900 dark:text-white">{item.productName}</div>
                              <div className="font-mono text-[11px] text-slate-500">{item.sku} · {item.supplierName}</div>
                            </td>
                            <td className="px-3 py-2 text-right font-mono tabular-nums">
                              <span className={item.onHand === 0 ? 'font-bold text-rose-600' : 'font-semibold text-amber-600'}>
                                {item.onHand}
                              </span>
                              <span className="text-slate-400"> / {item.minQty} {item.unit}</span>
                            </td>
                            <td className="px-3 py-2 text-right">
                              <input
                                type="number"
                                min={1}
                                value={qty}
                                onChange={(e) =>
                                  setReplenishQtys((prev) => ({
                                    ...prev,
                                    [item.sku]: Math.max(1, Number(e.target.value) || 1),
                                  }))
                                }
                                className="h-7.5 w-20 rounded-md border border-slate-200 bg-slate-50 px-2 text-right font-mono text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                              />
                            </td>
                            <td className="px-3 py-2 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                              {fmtVnd(qty * item.unitCostVnd)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MONTH-END ACCOUNTING CLOSING CHECKLIST */}
          {tab === 'closing' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-center gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Chọn kỳ kế toán (YYYY-MM)
                    </label>
                    <input
                      type="month"
                      value={closingPeriod}
                      onChange={(e) => setClosingPeriod(e.target.value)}
                      className="mt-0.5 h-8.5 rounded-lg border border-slate-200 bg-white px-2.5 font-mono text-xs font-semibold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Trạng thái:{' '}
                      <span className={closingChecks.isLocked ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                        {closingChecks.isLocked ? 'Đã khóa sổ' : 'Đang mở ghi sổ'}
                      </span>
                    </div>
                    {closingChecks.isLocked && closingChecks.lockedBy && (
                      <div className="text-[11px] text-slate-500">
                        Khóa bởi {closingChecks.lockedBy}
                      </div>
                    )}
                  </div>
                </div>

                {isManager && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleTogglePeriodLock(!closingChecks.isLocked)}
                    className={`inline-flex h-8.5 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold text-white disabled:opacity-50 cursor-pointer ${
                      closingChecks.isLocked
                        ? 'bg-slate-700 hover:bg-slate-800'
                        : 'bg-rose-600 hover:bg-rose-700'
                    }`}
                  >
                    {busy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : closingChecks.isLocked ? (
                      <Unlock className="h-3.5 w-3.5" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    <span>{closingChecks.isLocked ? 'Mở khóa kỳ kế toán' : `Khóa sổ kỳ ${closingPeriod}`}</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
                {closingChecks.items.map((chk) => (
                  <div
                    key={chk.id}
                    className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {chk.ok ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                      )}
                      <span className="font-medium text-slate-800 dark:text-slate-200">{chk.label}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          chk.ok
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {chk.ok ? 'Sạch (0)' : `${chk.count} tồn đọng`}
                      </span>
                      {!chk.ok && (
                        <button
                          type="button"
                          onClick={() => {
                            onNavigateModule(chk.moduleId);
                            onClose();
                          }}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          Xử lý ngay →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: DAILY SNAPSHOTS & OFFLINE SYNC STATUS */}
          {tab === 'snapshots' && (
            <div className="space-y-4">
              {/* Offline & Network Resilience Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60">
                <div className="flex items-center gap-2.5">
                  {isOnline ? (
                    <Wifi className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  ) : (
                    <WifiOff className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  )}
                  <div className="text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Kết nối &amp; Hàng đợi đồng bộ Offline:{' '}
                      <span className={isOnline ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-600'}>
                        {isOnline ? 'Trực tuyến' : 'Ngoại tuyến (lưu tạm cục bộ)'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Hàng đợi POS Offline: <strong className="font-mono">{offlinePosPending}</strong> · Hàng đợi ERP Offline:{' '}
                      <strong className="font-mono">{offlineErpPending}</strong>
                    </div>
                  </div>
                </div>

                {isManager && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleDownloadJsonBackup}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải Backup JSON</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleCreateSnapshot}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer dark:bg-white dark:text-slate-900"
                    >
                      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <DatabaseBackup className="h-3.5 w-3.5" />}
                      <span>Tạo Snapshot ngay</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Snapshots List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                    <History className="h-4 w-4 text-slate-500" />
                    <span>Danh sách Điểm khôi phục (Server Snapshots)</span>
                  </div>
                  {isManager && (
                    <button
                      type="button"
                      onClick={loadSnapshots}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer dark:text-slate-400 dark:hover:text-white"
                    >
                      <RefreshCw className={`h-3.5 w-3.5 ${snapshotsLoading ? 'animate-spin' : ''}`} />
                      <span>Làm mới</span>
                    </button>
                  )}
                </div>

                {!isManager ? (
                  <div className="rounded-xl border border-slate-200 p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Chỉ Quản trị viên hệ thống mới có quyền xem và khôi phục bản Snapshot máy chủ.
                  </div>
                ) : snapshotsLoading ? (
                  <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Đang tải danh sách điểm sao lưu...
                  </div>
                ) : snapshots.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Chưa có điểm Snapshot nào. Bấm &ldquo;Tạo Snapshot ngay&rdquo; để lưu điểm khôi phục an toàn đầu tiên.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900/50">
                    {snapshots.map((snap) => {
                      const confirming = confirmRestoreFile === snap.filename;
                      return (
                        <div
                          key={snap.filename}
                          className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-mono font-semibold text-slate-900 dark:text-white truncate">
                              {snap.filename}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {snap.createdAt ? new Date(snap.createdAt).toLocaleString('vi-VN') : 'Snapshot máy chủ'}
                              {typeof snap.sizeBytes === 'number' &&
                                ` · ${(snap.sizeBytes / 1024).toFixed(1)} KB`}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {confirming ? (
                              <>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleRestoreSnapshot(snap.filename)}
                                  className="inline-flex h-7.5 items-center gap-1 rounded-md bg-rose-600 px-2.5 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                                >
                                  {busy && <Loader2 className="h-3 w-3 animate-spin" />}
                                  <span>Xác nhận khôi phục</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRestoreFile(null)}
                                  className="h-7.5 rounded-md border border-slate-200 px-2 text-[11px] font-medium text-slate-600 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-300"
                                >
                                  Hủy
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRestoreFile(snap.filename)}
                                className="inline-flex h-7.5 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Khôi phục</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
