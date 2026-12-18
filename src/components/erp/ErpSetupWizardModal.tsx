import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Landmark,
  Loader2,
  PackagePlus,
  Plus,
  Rocket,
  Trash2,
  X,
} from 'lucide-react';
import type { ErpSuiteState } from '../../types/erpTypes';
import { memberAuthFetch } from '../../utils/memberAuth';
import { safeReadApiJson } from '../../utils/safeApiJson';

interface ErpSetupWizardModalProps {
  open: boolean;
  onClose: () => void;
  state: ErpSuiteState;
  onStateChange: (next: ErpSuiteState) => void;
  isManager: boolean;
}

interface StarterSkuDraft {
  sku: string;
  name: string;
  unit: string;
  costVnd: string;
  priceVnd: string;
  openingQty: string;
}

const POPULAR_VN_BANKS = [
  { code: 'VCB', label: 'Vietcombank (VCB)' },
  { code: 'TCB', label: 'Techcombank (TCB)' },
  { code: 'MB', label: 'MB Bank (MB)' },
  { code: 'ACB', label: 'ACB' },
  { code: 'BIDV', label: 'BIDV' },
  { code: 'ICB', label: 'VietinBank (ICB)' },
  { code: 'VPB', label: 'VPBank (VPB)' },
  { code: 'TPB', label: 'TPBank (TPB)' },
  { code: 'STB', label: 'Sacombank (STB)' },
];

export const ErpSetupWizardModal: React.FC<ErpSetupWizardModalProps> = ({
  open,
  onClose,
  state,
  onStateChange,
  isManager,
}) => {
  const existingWh = state.warehouses?.[0];
  const existingBank = (state.cashVaults || []).find((v) => v.accountCode === '112');

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [companyName, setCompanyName] = useState(existingWh?.legalEntityName || '');
  const [taxCode, setTaxCode] = useState(existingWh?.taxCode || '');
  const [warehouseCode, setWarehouseCode] = useState(existingWh?.code || 'KHO-TT');
  const [warehouseName, setWarehouseName] = useState(existingWh?.name || 'Kho Trung tâm');
  const [warehouseAddress, setWarehouseAddress] = useState(existingWh?.address || '');

  const [createCashVault, setCreateCashVault] = useState(true);
  const [cashOpeningVnd, setCashOpeningVnd] = useState('0');
  const [bankName, setBankName] = useState(existingBank?.bankName || 'VCB');
  const [bankAccountNo, setBankAccountNo] = useState(existingBank?.bankAccountNo || '');
  const [bankAccountHolder, setBankAccountHolder] = useState(existingBank?.bankAccountHolder || '');
  const [bankOpeningVnd, setBankOpeningVnd] = useState('0');

  const [starterSkus, setStarterSkus] = useState<StarterSkuDraft[]>([
    { sku: '', name: '', unit: 'Cái', costVnd: '', priceVnd: '', openingQty: '' },
  ]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  if (!open) return null;

  const updateSkuRow = (idx: number, key: keyof StarterSkuDraft, value: string) => {
    setStarterSkus((prev) => prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row)));
  };

  const addSkuRow = () => {
    setStarterSkus((prev) =>
      prev.length >= 20
        ? prev
        : [...prev, { sku: '', name: '', unit: 'Cái', costVnd: '', priceVnd: '', openingQty: '' }]
    );
  };

  const removeSkuRow = (idx: number) => {
    setStarterSkus((prev) => (prev.length <= 1 ? prev : prev.filter((_, i) => i !== idx)));
  };

  const handleFinish = async () => {
    if (!isManager) {
      setError('Chỉ Quản trị viên / Chủ doanh nghiệp mới có quyền chạy Khởi tạo nhanh.');
      return;
    }
    if (!warehouseName.trim()) {
      setError('Vui lòng nhập tên Kho / Chi nhánh chính ở Bước 1.');
      setStep(1);
      return;
    }

    setBusy(true);
    setError(null);
    setDoneMsg(null);
    try {
      const validSkus = starterSkus
        .filter((s) => s.sku.trim() && s.name.trim())
        .map((s) => ({
          sku: s.sku.trim(),
          name: s.name.trim(),
          unit: s.unit.trim() || 'Cái',
          costVnd: Number(s.costVnd) || 0,
          priceVnd: Number(s.priceVnd) || Number(s.costVnd) || 0,
          openingQty: Number(s.openingQty) || 0,
        }));

      const res = await memberAuthFetch('/api/erp/productivity/setup-wizard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: companyName.trim(),
          taxCode: taxCode.trim(),
          warehouseCode: warehouseCode.trim() || 'KHO-TT',
          warehouseName: warehouseName.trim(),
          warehouseAddress: warehouseAddress.trim(),
          createCashVault,
          cashOpeningVnd: Number(cashOpeningVnd) || 0,
          bankName: bankAccountNo.trim() ? bankName : '',
          bankAccountNo: bankAccountNo.trim(),
          bankAccountHolder: bankAccountHolder.trim() || companyName.trim(),
          bankOpeningVnd: Number(bankOpeningVnd) || 0,
          starterSkus: validSkus,
        }),
      });
      const parsed = await safeReadApiJson<{ ok?: boolean; state?: ErpSuiteState; error?: string }>(res);
      if (!res.ok || !parsed.data?.ok) {
        throw new Error(parsed.data?.error || 'Không thể lưu cấu hình khởi tạo.');
      }
      if (parsed.data.state) {
        onStateChange(parsed.data.state);
      }
      setDoneMsg(
        `Đã khởi tạo xong Kho "${warehouseName.trim()}", Quỹ/Ngân hàng VietQR và ${validSkus.length} sản phẩm ban đầu. Bạn có thể bắt đầu lên đơn ngay.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi khi hoàn tất khởi tạo.');
    } finally {
      setBusy(false);
    }
  };

  const STEPS = [
    { num: 1 as const, label: '1. Công ty & Kho chính', icon: Building2 },
    { num: 2 as const, label: '2. Két tiền & VietQR', icon: Landmark },
    { num: 3 as const, label: '3. Sản phẩm & Tồn đầu', icon: PackagePlus },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-3 sm:p-5 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Khởi tạo Doanh nghiệp 5 phút"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-950"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-indigo-600 dark:border-slate-800 dark:bg-slate-900 dark:text-indigo-400">
              <Rocket className="h-4.5 w-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Khởi tạo Doanh nghiệp trong 5 phút (Setup Wizard)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Thiết lập 3 nền tảng cốt lõi để bắt đầu bán hàng, xuất kho và thu tiền ngay lập tức.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Setup Wizard"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-3 border-b border-slate-200 bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900/60">
          {STEPS.map((st) => {
            const Icon = st.icon;
            const active = step === st.num;
            const completed = step > st.num;
            return (
              <button
                key={st.num}
                type="button"
                onClick={() => setStep(st.num)}
                className={`flex items-center justify-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-600 text-indigo-700 bg-white dark:bg-slate-950 dark:text-indigo-400'
                    : completed
                      ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400'
                      : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{st.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          {doneMsg && (
            <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold">Khởi tạo thành công!</p>
                <p>{doneMsg}</p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên Doanh nghiệp / Pháp nhân (in trên hóa đơn &amp; chứng từ)
                </label>
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="VD: Công ty TNHH Thương mại & Phân phối NEXO"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mã số thuế (tuỳ chọn)
                </label>
                <input
                  type="text"
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  placeholder="VD: 0318XXXXXX"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mã Kho / Chi nhánh chính *
                </label>
                <input
                  type="text"
                  value={warehouseCode}
                  onChange={(e) => setWarehouseCode(e.target.value.toUpperCase())}
                  placeholder="VD: KHO-TT"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Tên Kho / Cửa hàng chính *
                </label>
                <input
                  type="text"
                  value={warehouseName}
                  onChange={(e) => setWarehouseName(e.target.value)}
                  placeholder="VD: Kho Tổng TP. Hồ Chí Minh"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Địa chỉ giao nhận hàng
                </label>
                <input
                  type="text"
                  value={warehouseAddress}
                  onChange={(e) => setWarehouseAddress(e.target.value)}
                  placeholder="VD: 123 Nguyễn Huệ, Quận 1, TP. HCM"
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-900/60 space-y-2.5">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createCashVault}
                    onChange={(e) => setCreateCashVault(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600"
                  />
                  <span>Tạo sẵn Két Tiền mặt Trụ sở (TK 111)</span>
                </label>
                {createCashVault && (
                  <div className="max-w-xs">
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Số dư tiền mặt đầu kỳ (VND)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={cashOpeningVnd}
                      onChange={(e) => setCashOpeningVnd(e.target.value)}
                      className="h-8.5 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900/40 space-y-3">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Tài khoản Ngân hàng thu tiền &amp; Tạo mã VietQR tự động (TK 112)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Cấu hình 1 lần để tự động sinh mã VietQR động trên mọi phiếu công nợ &amp; nhắc nợ khách hàng.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Ngân hàng thụ hưởng
                    </label>
                    <select
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    >
                      {POPULAR_VN_BANKS.map((b) => (
                        <option key={b.code} value={b.code}>
                          {b.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số tài khoản
                    </label>
                    <input
                      type="text"
                      value={bankAccountNo}
                      onChange={(e) => setBankAccountNo(e.target.value)}
                      placeholder="VD: 190368686868"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Tên chủ tài khoản
                    </label>
                    <input
                      type="text"
                      value={bankAccountHolder}
                      onChange={(e) => setBankAccountHolder(e.target.value)}
                      placeholder="VD: CONG TY TNHH NEXO"
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Số dư tài khoản đầu kỳ (VND)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={bankOpeningVnd}
                      onChange={(e) => setBankOpeningVnd(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    Khai báo nhanh một vài mặt hàng bán chạy &amp; Tồn đầu kỳ (tuỳ chọn)
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Nếu có nhiều hàng hóa, bạn có thể bỏ qua bước này và dùng tính năng &ldquo;Nhập Excel hàng loạt&rdquo;.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addSkuRow}
                  className="inline-flex h-7.5 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Thêm dòng SKU</span>
                </button>
              </div>

              <div className="space-y-2">
                {starterSkus.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2 dark:border-slate-800 dark:bg-slate-900/50"
                  >
                    <input
                      type="text"
                      value={row.sku}
                      onChange={(e) => updateSkuRow(idx, 'sku', e.target.value.toUpperCase())}
                      placeholder="Mã SKU"
                      className="col-span-4 sm:col-span-2 h-8 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) => updateSkuRow(idx, 'name', e.target.value)}
                      placeholder="Tên sản phẩm"
                      className="col-span-8 sm:col-span-3 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="text"
                      value={row.unit}
                      onChange={(e) => updateSkuRow(idx, 'unit', e.target.value)}
                      placeholder="ĐVT"
                      className="col-span-3 sm:col-span-1 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.costVnd}
                      onChange={(e) => updateSkuRow(idx, 'costVnd', e.target.value)}
                      placeholder="Giá vốn"
                      className="col-span-3 sm:col-span-2 h-8 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.priceVnd}
                      onChange={(e) => updateSkuRow(idx, 'priceVnd', e.target.value)}
                      placeholder="Giá bán"
                      className="col-span-3 sm:col-span-2 h-8 rounded-md border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                    <div className="col-span-3 sm:col-span-2 flex items-center gap-1">
                      <input
                        type="number"
                        min={0}
                        value={row.openingQty}
                        onChange={(e) => updateSkuRow(idx, 'openingQty', e.target.value)}
                        placeholder="SL tồn"
                        className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 font-mono text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      />
                      {starterSkus.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSkuRow(idx)}
                          aria-label="Xóa dòng"
                          className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3 dark:border-slate-800 dark:bg-slate-900/60">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Quay lại</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-8.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              Đóng
            </button>
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
              >
                <span>Tiếp theo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={handleFinish}
                className="inline-flex h-8.5 items-center gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
                <span>Hoàn tất Khởi tạo Doanh nghiệp</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
