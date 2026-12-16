import React, { useState } from 'react';
import { Building2, CheckCircle2, Layers, PackageCheck, ShoppingCart, Truck, X } from 'lucide-react';
import type { Language } from '../types';
import type { PosChainProState, RetailMatrixProduct, RetailMatrixVariant } from '../types/posChainPro';
import { memberAuthFetch } from '../utils/memberAuth';

interface PosRetailEndlessAisleModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  state: PosChainProState;
  onStateChange: (next: PosChainProState) => void;
  onAddLocalVariantToCart: (product: RetailMatrixProduct, variant: RetailMatrixVariant) => void;
}

function fmtVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export const PosRetailEndlessAisleModal: React.FC<PosRetailEndlessAisleModalProps> = ({
  open,
  onClose,
  lang,
  state,
  onStateChange,
  onAddLocalVariantToCart,
}) => {
  const isEn = lang === 'en';
  const [selectedProdId, setSelectedProdId] = useState(state.retailMatrixProducts[0]?.id || '');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryType, setDeliveryType] = useState<'ship_to_customer' | 'transfer_to_store'>(
    'ship_to_customer'
  );
  const [busySku, setBusySku] = useState('');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  if (!open) return null;

  const activeProd =
    state.retailMatrixProducts.find((p) => p.id === selectedProdId) ||
    state.retailMatrixProducts[0];

  const handleCreateEndlessAisle = async (
    prod: RetailMatrixProduct,
    variant: RetailMatrixVariant,
    fromBranch: string
  ) => {
    setBusySku(`${variant.variantSku}:${fromBranch}`);
    setFeedback(null);
    try {
      const res = await memberAuthFetch('/api/pos-chain-pro/endless-aisle', {
        method: 'POST',
        body: JSON.stringify({
          productId: prod.id,
          variantSku: variant.variantSku,
          fromBranch,
          qty: 1,
          customerName: customerName.trim() || 'Khách tại quầy',
          customerPhone: customerPhone.trim(),
          deliveryType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ kind: 'err', text: data.error || 'Không thể tạo đơn Endless Aisle.' });
        return;
      }
      if (data.state) onStateChange(data.state);
      setFeedback({
        kind: 'ok',
        text: `Đã chốt đơn Endless Aisle ${data.order.code}: Xuất Size ${variant.size} (${variant.color}) từ ${fromBranch}!`,
      });
    } catch {
      setFeedback({ kind: 'err', text: 'Lỗi kết nối máy chủ.' });
    } finally {
      setBusySku('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-4">
      <div className="w-full max-w-4xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>
                {isEn
                  ? 'Size / Color Matrix & Cross-Branch Endless Aisle'
                  : 'Ma trận Biến thể Size / Màu & Đặt giao Chi nhánh khác (Endless Aisle)'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chi nhánh hiện tại: <strong>{state.activeBranch}</strong> — Khi hết size tại quầy, bấm 1 chạm để đặt xuất hàng từ chi nhánh lân cận.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                feedback.kind === 'ok'
                  ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200'
                  : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Product Picker & Customer Info for Endless Aisle */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-5 flex flex-wrap gap-1.5">
              {state.retailMatrixProducts.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProdId(p.id)}
                  className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer ${
                    activeProd?.id === p.id
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                      : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div>{p.name}</div>
                  <div className="font-mono-num text-[11px] opacity-75">{fmtVnd(p.basePriceVnd)}</div>
                </button>
              ))}
            </div>

            <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Tên khách nhận hàng"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
              />
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="SĐT khách"
                className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-mono-num"
              />
              <select
                value={deliveryType}
                onChange={(e) =>
                  setDeliveryType(e.target.value as 'ship_to_customer' | 'transfer_to_store')
                }
                className="h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs font-semibold"
              >
                <option value="ship_to_customer">Giao thẳng nhà khách</option>
                <option value="transfer_to_store">Điều chuyển về shop</option>
              </select>
            </div>
          </div>

          {/* Matrix Table */}
          {activeProd && (
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2.5 px-3 font-semibold">Biến thể (Size / Màu)</th>
                    {state.branches.map((br) => (
                      <th key={br} className="py-2.5 px-3 font-semibold text-center">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3 h-3" /> {br}
                        </span>
                      </th>
                    ))}
                    <th className="py-2.5 px-3 font-semibold text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {activeProd.variants.map((v) => {
                    const localStock = v.branchStocks[state.activeBranch] || 0;
                    const altBranches = state.branches.filter(
                      (br) => br !== state.activeBranch && (v.branchStocks[br] || 0) > 0
                    );
                    return (
                      <tr key={v.variantSku}>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 dark:text-white">
                            Size {v.size} · {v.color}
                          </div>
                          <div className="font-mono-num text-[10px] text-slate-400">
                            {v.variantSku}
                          </div>
                        </td>
                        {state.branches.map((br) => {
                          const qty = v.branchStocks[br] || 0;
                          return (
                            <td key={br} className="py-2.5 px-3 text-center font-mono-num font-bold">
                              <span
                                className={
                                  qty === 0
                                    ? 'text-rose-500'
                                    : qty <= 3
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                                }
                              >
                                {qty === 0 ? 'Hết (0)' : qty}
                              </span>
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right">
                          {localStock > 0 ? (
                            <button
                              type="button"
                              onClick={() => {
                                onAddLocalVariantToCart(activeProd, v);
                                onClose();
                              }}
                              className="h-8 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ShoppingCart className="w-3 h-3" /> Thêm vào giỏ
                            </button>
                          ) : altBranches.length > 0 ? (
                            <button
                              type="button"
                              disabled={busySku === `${v.variantSku}:${altBranches[0]}`}
                              onClick={() =>
                                handleCreateEndlessAisle(activeProd, v, altBranches[0])
                              }
                              className="h-8 px-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Truck className="w-3 h-3" /> Đặt từ {altBranches[0].split(' ')[1] || altBranches[0]}
                            </button>
                          ) : (
                            <span className="text-[11px] text-slate-400">Hết toàn chuỗi</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Recent Endless Aisle Orders */}
          {state.endlessAisleOrders.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <PackageCheck className="w-4 h-4 text-emerald-600" />
                <span>Đơn Endless Aisle vừa đặt ({state.endlessAisleOrders.length})</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {state.endlessAisleOrders.slice(0, 4).map((o) => (
                  <div
                    key={o.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 p-2.5 text-xs flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-mono-num font-bold text-indigo-600 dark:text-indigo-400">
                        {o.code} · {o.productName} ({o.size}/{o.color})
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Xuất từ {o.fromBranch} → {o.customerName}
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PosRetailEndlessAisleModal;
