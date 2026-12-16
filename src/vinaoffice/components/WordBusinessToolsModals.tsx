import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDiff,
  Languages,
  Plus,
  Receipt,
  Stamp,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';
import { buildVietQrPayload, renderQrPngDataUrl, VN_BANKS } from '../utils/vietQrAndBarcode';
import {
  computeWordRedlineDiff,
  generateRoundStampSvg,
  generateSquareStampSvg,
  svgToDataUrl,
  transformHtmlTextSafe,
  transformVietnameseText,
  type VnEncodingAction,
} from '../utils/officeProEngines';

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

// ============================================================================
// 1. INVOICE / QUOTATION / RECEIPT BUILDER + AUTO VIETNAMESE MONEY-IN-WORDS + VIETQR
// ============================================================================
interface InvoiceItemRow {
  id: string;
  name: string;
  unit: string;
  qty: number;
  price: number;
  discountPct: number;
}

export const InvoiceQuotationModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [docKind, setDocKind] = useState<'baogia' | 'hoadon' | 'phieuthu' | 'phieuchi'>('baogia');
  const [docNumber, setDocNumber] = useState(`BG-${new Date().getFullYear()}-001`);
  const [sellerName, setSellerName] = useState('CÔNG TY TNHH GIẢI PHÁP SỐ VINA');
  const [sellerTax, setSellerTax] = useState('0109876543');
  const [sellerAddr, setSellerAddr] = useState('Tầng 8, Tòa nhà Keangnam, Nam Từ Liêm, Hà Nội');
  const [buyerName, setBuyerName] = useState('CÔNG TY CỔ PHẦN THƯƠNG MẠI AN PHÁT');
  const [buyerTax, setBuyerTax] = useState('0314567890');
  const [buyerAddr, setBuyerAddr] = useState('128 Nguyễn Thị Minh Khai, Quận 3, TP. Hồ Chí Minh');
  const [vatRate, setVatRate] = useState<number>(8);
  const [note, setNote] = useState('Báo giá có hiệu lực trong vòng 15 ngày kể từ ngày phát hành. Thanh toán 50% khi ký hợp đồng, 50% sau nghiệm thu.');
  const [includeVietQr, setIncludeVietQr] = useState(true);
  const [bankBin, setBankBin] = useState(VN_BANKS[0].bin);
  const [accountNo, setAccountNo] = useState('0011004567890');
  const [items, setItems] = useState<InvoiceItemRow[]>([
    { id: '1', name: 'Gói thiết kế & triển khai phần mềm văn phòng số', unit: 'Gói', qty: 1, price: 15000000, discountPct: 0 },
    { id: '2', name: 'Đào tạo chuyển giao & cấu hình biểu mẫu hành chính', unit: 'Buổi', qty: 2, price: 2500000, discountPct: 10 },
  ]);
  const [busy, setBusy] = useState(false);

  const calc = useMemo(() => {
    const rows = items.map((it) => {
      const gross = it.qty * it.price;
      const net = gross * (1 - (it.discountPct || 0) / 100);
      return { ...it, net };
    });
    const subtotal = rows.reduce((acc, r) => acc + r.net, 0);
    const vatAmount = Math.round((subtotal * vatRate) / 100);
    const grandTotal = Math.round(subtotal + vatAmount);
    const words = numberToVietnameseWords(grandTotal, 'vnd');
    return { rows, subtotal, vatAmount, grandTotal, words };
  }, [items, vatRate]);

  const docTitleMap = {
    baogia: 'BẢNG BÁO GIÁ DỊCH VỤ / HÀNG HÓA',
    hoadon: 'HÓA ĐƠN BÁN HÀNG / ĐỀ NGHỊ THANH TOÁN',
    phieuthu: 'PHIẾU THU TIỀN',
    phieuchi: 'PHIẾU CHI TIỀN',
  };

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `${Date.now()}`, name: 'Hạng mục mới', unit: 'Cái', qty: 1, price: 1000000, discountPct: 0 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<InvoiceItemRow>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const handleInsert = async () => {
    setBusy(true);
    try {
      let qrBlock = '';
      if (includeVietQr && accountNo.trim()) {
        const bank = VN_BANKS.find((b) => b.bin === bankBin) || VN_BANKS[0];
        const qrPayload = buildVietQrPayload({
          bankBin,
          accountNo: accountNo.trim(),
          amount: calc.grandTotal,
          description: `TT ${docNumber}`,
        });
        const qrDataUrl = await renderQrPngDataUrl(qrPayload, 220);
        qrBlock = `<td style="width:155px;border:1px solid #cbd5e1;padding:8px;text-align:center;vertical-align:middle;background:#f8fafc;">
          <img src="${qrDataUrl}" alt="VietQR" style="width:120px;height:120px;display:block;margin:0 auto;" />
          <div style="font-size:10px;font-weight:700;color:#1e40af;margin-top:4px;">QUÉT VIETQR THANH TOÁN</div>
          <div style="font-size:9px;color:#475569;">${bank.shortName} · ${accountNo.trim()}</div>
        </td>`;
      }

      const today = new Date();
      const dateLine = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
      const rowsHtml = calc.rows
        .map(
          (r, i) => `<tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${i + 1}</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${r.name}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${r.unit}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${r.qty}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${r.price.toLocaleString('vi-VN')}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">${r.discountPct || 0}%</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;font-weight:600;">${Math.round(r.net).toLocaleString('vi-VN')}</td>
          </tr>`
        )
        .join('');

      const html = `<div style="border:1px solid #cbd5e1;border-radius:10px;padding:18px;margin:12px 0;background:#ffffff;">
        <table style="width:100%;border-collapse:collapse;border:none;margin-bottom:10px;">
          <tbody><tr>
            <td style="border:none;padding:0;vertical-align:top;">
              <div style="font-size:14px;font-weight:800;color:#1e3a8a;">${sellerName}</div>
              <div style="font-size:11px;color:#475569;">MST: ${sellerTax} · ĐC: ${sellerAddr}</div>
            </td>
            <td style="border:none;padding:0;text-align:right;vertical-align:top;">
              <div style="font-size:11px;font-weight:700;color:#334155;">Số: ${docNumber}</div>
              <div style="font-size:11px;font-style:italic;color:#64748b;">${dateLine}</div>
            </td>
          </tr></tbody>
        </table>
        <h2 style="text-align:center;color:#0f172a;margin:8px 0 12px 0;font-size:18px;letter-spacing:0.5px;">${docTitleMap[docKind]}</h2>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;padding:10px 12px;margin-bottom:12px;font-size:12px;">
          <div><strong>Khách hàng / Đơn vị nhận:</strong> ${buyerName}</div>
          <div><strong>Mã số thuế:</strong> ${buyerTax} &nbsp;|&nbsp; <strong>Địa chỉ:</strong> ${buyerAddr}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:12px;">
          <thead>
            <tr style="background:#1e3a8a;color:#ffffff;">
              <th style="border:1px solid #1e3a8a;padding:7px;width:40px;">STT</th>
              <th style="border:1px solid #1e3a8a;padding:7px;text-align:left;">Tên hàng hóa / Dịch vụ</th>
              <th style="border:1px solid #1e3a8a;padding:7px;width:55px;">ĐVT</th>
              <th style="border:1px solid #1e3a8a;padding:7px;width:50px;">SL</th>
              <th style="border:1px solid #1e3a8a;padding:7px;width:105px;">Đơn giá (đ)</th>
              <th style="border:1px solid #1e3a8a;padding:7px;width:65px;">CK (%)</th>
              <th style="border:1px solid #1e3a8a;padding:7px;width:120px;">Thành tiền (đ)</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;margin-top:10px;font-size:12px;">
          <tbody><tr>
            <td style="border:1px solid #cbd5e1;padding:10px;vertical-align:top;">
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Cộng tiền hàng (trước thuế):</span><strong>${fmtVnd(calc.subtotal)}</strong></div>
              <div style="display:flex;justify-content:space-between;margin-bottom:4px;"><span>Thuế GTGT (VAT ${vatRate}%):</span><strong>${fmtVnd(calc.vatAmount)}</strong></div>
              <div style="display:flex;justify-content:space-between;font-size:14px;color:#b91c1c;border-top:1px dashed #cbd5e1;padding-top:6px;margin-top:6px;">
                <span><strong>TỔNG CỘNG THANH TOÁN:</strong></span><strong>${fmtVnd(calc.grandTotal)}</strong>
              </div>
              <div style="margin-top:8px;font-style:italic;color:#1e293b;"><strong>Bằng chữ:</strong> ${calc.words}.</div>
              ${note ? `<div style="margin-top:6px;font-size:11px;color:#475569;"><em>Ghi chú: ${note}</em></div>` : ''}
            </td>
            ${qrBlock}
          </tr></tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;border:none;margin-top:16px;font-size:12px;">
          <tbody><tr>
            <td style="width:33%;text-align:center;border:none;padding:6px;"><strong>NGƯỜI LẬP BIỂU</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/></td>
            <td style="width:33%;text-align:center;border:none;padding:6px;"><strong>KẾ TOÁN TRƯỞNG</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/></td>
            <td style="width:34%;text-align:center;border:none;padding:6px;"><strong>ĐẠI DIỆN ĐƠN VỊ</strong><br/><em>(Ký, đóng dấu)</em><br/><br/><br/></td>
          </tr></tbody>
        </table>
      </div><p></p>`;

      onInsertHtml(html);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Receipt className="w-4 h-4 text-emerald-600" />
            <span>{lang === 'vi' ? 'Tạo Báo giá / Hóa đơn / Phiếu thu-chi tự động (+ Đọc số tiền & VietQR)' : 'Invoice & Quotation Builder'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['baogia', 'Báo giá'],
                ['hoadon', 'Hóa đơn / Đề nghị TT'],
                ['phieuthu', 'Phiếu thu'],
                ['phieuchi', 'Phiếu chi'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setDocKind(k)}
                className={`px-3 py-1.5 rounded-lg font-semibold border ${
                  docKind === k
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700'
                }`}
              >
                {lbl}
              </button>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <span className="text-slate-500">Số chứng từ:</span>
              <input
                value={docNumber}
                onChange={(e) => setDocNumber(e.target.value)}
                className="w-36 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-200">Bên phát hành (Đơn vị mình)</div>
              <input value={sellerName} onChange={(e) => setSellerName(e.target.value)} placeholder="Tên công ty" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <div className="grid grid-cols-3 gap-2">
                <input value={sellerTax} onChange={(e) => setSellerTax(e.target.value)} placeholder="MST" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={sellerAddr} onChange={(e) => setSellerAddr(e.target.value)} placeholder="Địa chỉ" className="col-span-2 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
            </div>
            <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
              <div className="font-bold text-slate-700 dark:text-slate-200">Khách hàng / Đối tác nhận</div>
              <input value={buyerName} onChange={(e) => setBuyerName(e.target.value)} placeholder="Tên khách hàng" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              <div className="grid grid-cols-3 gap-2">
                <input value={buyerTax} onChange={(e) => setBuyerTax(e.target.value)} placeholder="MST" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
                <input value={buyerAddr} onChange={(e) => setBuyerAddr(e.target.value)} placeholder="Địa chỉ" className="col-span-2 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900" />
              </div>
            </div>
          </div>

          {/* Line items */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="p-2 text-left">Tên hàng hóa / Dịch vụ</th>
                  <th className="p-2 w-16">ĐVT</th>
                  <th className="p-2 w-16">SL</th>
                  <th className="p-2 w-28">Đơn giá (đ)</th>
                  <th className="p-2 w-16">CK %</th>
                  <th className="p-2 w-28 text-right">Thành tiền</th>
                  <th className="p-2 w-9" />
                </tr>
              </thead>
              <tbody>
                {calc.rows.map((it) => (
                  <tr key={it.id} className="border-t border-slate-200 dark:border-slate-800">
                    <td className="p-1.5">
                      <input
                        value={it.name}
                        onChange={(e) => updateItem(it.id, { name: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        value={it.unit}
                        onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                        className="w-full px-2 py-1 text-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        min={1}
                        value={it.qty}
                        onChange={(e) => updateItem(it.id, { qty: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1 text-right rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        step={50000}
                        value={it.price}
                        onChange={(e) => updateItem(it.id, { price: Math.max(0, Number(e.target.value)) })}
                        className="w-full px-2 py-1 text-right rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </td>
                    <td className="p-1.5">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        value={it.discountPct}
                        onChange={(e) => updateItem(it.id, { discountPct: Math.min(100, Math.max(0, Number(e.target.value))) })}
                        className="w-full px-2 py-1 text-center rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                    </td>
                    <td className="p-1.5 text-right font-semibold font-mono">{fmtVnd(it.net)}</td>
                    <td className="p-1.5 text-center">
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((x) => x.id !== it.id))}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-2 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={addItem}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-emerald-50 font-semibold text-emerald-700"
              >
                <Plus className="w-3.5 h-3.5" /> Thêm dòng hàng hóa
              </button>
              <div className="flex items-center gap-2">
                <span className="text-slate-500">Thuế GTGT (VAT):</span>
                {[0, 5, 8, 10].map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVatRate(v)}
                    className={`px-2 py-0.5 rounded border font-semibold ${
                      vatRate === v ? 'bg-blue-600 text-white border-blue-600' : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Summary & VietQR */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-7 p-3 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 space-y-1.5">
              <div className="flex justify-between"><span>Tiền hàng trước thuế:</span><strong className="font-mono">{fmtVnd(calc.subtotal)}</strong></div>
              <div className="flex justify-between"><span>Thuế GTGT ({vatRate}%):</span><strong className="font-mono">{fmtVnd(calc.vatAmount)}</strong></div>
              <div className="flex justify-between text-sm text-rose-700 dark:text-rose-400 font-bold border-t border-emerald-200 pt-1.5">
                <span>TỔNG THANH TOÁN:</span><span className="font-mono">{fmtVnd(calc.grandTotal)}</span>
              </div>
              <div className="text-[11px] italic text-slate-700 dark:text-slate-300 pt-1">
                <strong>Đọc bằng chữ:</strong> {calc.words}.
              </div>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ghi chú điều khoản thanh toán..."
                className="w-full mt-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
              />
            </div>

            <div className="md:col-span-5 p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
              <label className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
                <input type="checkbox" checked={includeVietQr} onChange={(e) => setIncludeVietQr(e.target.checked)} />
                <span>Tự động gắn mã VietQR thanh toán đúng số tiền</span>
              </label>
              {includeVietQr && (
                <div className="space-y-2">
                  <select
                    value={bankBin}
                    onChange={(e) => setBankBin(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    {VN_BANKS.map((b) => (
                      <option key={b.bin} value={b.bin}>{b.shortName} — {b.name}</option>
                    ))}
                  </select>
                  <input
                    value={accountNo}
                    onChange={(e) => setAccountNo(e.target.value)}
                    placeholder="Số tài khoản nhận tiền"
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
                  />
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Đóng</button>
          <button
            type="button"
            disabled={busy || items.length === 0}
            onClick={handleInsert}
            className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold disabled:opacity-50"
          >
            {busy ? 'Đang tạo VietQR...' : 'Chèn Chứng từ hoàn chỉnh vào Word'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. VIETNAMESE ENCODING (TCVN3 / VNI <-> UNICODE) & ORTHOGRAPHY STUDIO
// ============================================================================
export const VnEncodingModal: React.FC<{
  lang: AppLanguage;
  currentHtml?: string;
  onApplyDocumentHtml?: (nextHtml: string) => void;
  onApplyExcelSheet?: (action: VnEncodingAction) => number;
  onClose: () => void;
}> = ({ lang, currentHtml, onApplyDocumentHtml, onApplyExcelSheet, onClose }) => {
  const [action, setAction] = useState<VnEncodingAction>('tcvn3_to_unicode');
  const [sampleInput, setSampleInput] = useState('Céng hßa x· héi chñ nghÜa ViÖt Nam - §éc lËp - Tù do - H¹nh phóc');
  const [copied, setCopied] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const actions: { id: VnEncodingAction; label: string; desc: string }[] = [
    { id: 'tcvn3_to_unicode', label: 'TCVN3 (.VnTime / ABC) → Unicode', desc: 'Sửa lỗi font văn bản cơ quan cũ dạng "Céng hßa..." về Unicode chuẩn' },
    { id: 'vni_to_unicode', label: 'VNI-Windows → Unicode', desc: 'Chuyển văn bản font VNI-Times ("Coäng hoøa...") về Unicode chuẩn' },
    { id: 'unicode_to_tcvn3', label: 'Unicode → TCVN3 (ABC)', desc: 'Xuất bảng mã TCVN3 cho phần mềm kế toán/biểu mẫu cũ' },
    { id: 'unicode_to_vni', label: 'Unicode → VNI-Windows', desc: 'Xuất bảng mã VNI-Windows tương thích font VNI cũ' },
    { id: 'tone_new_standard', label: 'Chuẩn dấu kiểu mới (oà, oé, uỳ)', desc: 'Quy chuẩn vị trí dấu thanh: hòa → hoà, thúy → thuý, khỏe → khoẻ' },
    { id: 'tone_old_standard', label: 'Chuẩn dấu kiểu cũ (òa, óe, ùy)', desc: 'Quy chuẩn vị trí dấu thanh kiểu cũ: hoà → hòa, thuý → thúy, khoẻ → khỏe' },
    { id: 'clean_vn_punctuation', label: 'Chuẩn hóa dấu câu & khoảng trắng', desc: 'Xóa khoảng trắng thừa trước dấu phẩy/chấm, thêm khoảng trắng sau dấu câu' },
  ];

  const sampleOutput = useMemo(() => transformVietnameseText(sampleInput, action), [sampleInput, action]);

  const handleApplyToDoc = () => {
    if (onApplyDocumentHtml && currentHtml !== undefined) {
      const next = transformHtmlTextSafe(currentHtml, action);
      onApplyDocumentHtml(next);
      setStatusMsg('Đã chuyển đổi & chuẩn hóa toàn bộ tài liệu Word thành công!');
    } else if (onApplyExcelSheet) {
      const count = onApplyExcelSheet(action);
      setStatusMsg(`Đã chuyển đổi thành công ${count} ô dữ liệu trong Sheet hiện tại!`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Languages className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chuyển mã Tiếng Việt (TCVN3 / VNI ↔ Unicode) & Chuẩn hóa dấu' : 'Vietnamese Encoding & Orthography Converter'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {actions.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setAction(a.id)}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  action === a.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-blue-300'
                }`}
              >
                <div className="font-semibold text-slate-900 dark:text-white">{a.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{a.desc}</div>
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="font-semibold text-slate-600 dark:text-slate-300 mb-1">Thử nhanh / Dán đoạn chữ cần chuyển:</div>
              <textarea
                rows={4}
                value={sampleInput}
                onChange={(e) => setSampleInput(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">Kết quả xem trước:</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(sampleOutput);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px]"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                  {copied ? 'Đã copy' : 'Copy'}
                </button>
              </div>
              <textarea
                rows={4}
                readOnly
                value={sampleOutput}
                className="w-full p-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/20 text-xs"
              />
            </div>
          </div>

          {statusMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 text-emerald-700 dark:text-emerald-300 font-medium">
              {statusMsg}
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Đóng</button>
          <button
            type="button"
            onClick={handleApplyToDoc}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
          >
            {onApplyExcelSheet ? 'Áp dụng cho toàn bộ Sheet Excel' : 'Áp dụng cho toàn bộ văn bản Word'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. ELECTRONIC COMPANY ROUND STAMP & SQUARE OFFICE STAMP STUDIO
// ============================================================================
export const ElectronicStampModal: React.FC<{
  lang: AppLanguage;
  onInsertFloatingStamp?: (dataUrl: string, width: number, height: number) => void;
  onInsertInlineHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertFloatingStamp, onInsertInlineHtml, onClose }) => {
  const [tab, setTab] = useState<'round' | 'square'>('round');
  // Round state
  const [companyName, setCompanyName] = useState('CÔNG TY TNHH GIẢI PHÁP SỐ VINA');
  const [taxId, setTaxId] = useState('0109876543');
  const [province, setProvince] = useState('TP. HÀ NỘI');
  const [diameter, setDiameter] = useState(190);
  const [roundColor, setRoundColor] = useState('#dc2626');
  const [roundTilt, setRoundTilt] = useState(-10);
  const [showStars, setShowStars] = useState(true);
  // Square state
  const [sqLabel, setSqLabel] = useState('SAO Y BẢN CHÍNH');
  const [sqSub, setSqSub] = useState('Văn thư lưu trữ');
  const [sqDate, setSqDate] = useState(new Date().toLocaleDateString('vi-VN'));
  const [sqColor, setSqColor] = useState('#dc2626');
  const [sqBorder, setSqBorder] = useState<'double' | 'solid' | 'dashed'>('double');
  const [sqTilt, setSqTilt] = useState(-12);

  const squarePresets = [
    { label: 'SAO Y BẢN CHÍNH', sub: 'Xác thực văn thư', color: '#dc2626' },
    { label: 'ĐÃ THU TIỀN', sub: 'Phòng Kế toán', color: '#dc2626' },
    { label: 'ĐÃ THANH TOÁN', sub: 'PAID / Kế toán', color: '#059669' },
    { label: 'KHẨN', sub: 'Ưu tiên xử lý ngay', color: '#dc2626' },
    { label: 'TÀI LIỆU MẬT', sub: 'Không sao chép', color: '#b91c1c' },
    { label: 'BẢN NHÁP', sub: 'DRAFT - Chưa ban hành', color: '#2563eb' },
    { label: 'ĐÃ DUYỆT', sub: 'Ban Giám đốc', color: '#059669' },
  ];

  const svg = useMemo(
    () =>
      tab === 'round'
        ? generateRoundStampSvg({ companyName, taxId, province, color: roundColor, diameter, tiltDeg: roundTilt, showStars })
        : generateSquareStampSvg({ label: sqLabel, subLabel: sqSub, dateStr: sqDate, color: sqColor, width: 240, borderStyle: sqBorder, tiltDeg: sqTilt }),
    [tab, companyName, taxId, province, roundColor, diameter, roundTilt, showStars, sqLabel, sqSub, sqDate, sqColor, sqBorder, sqTilt]
  );

  const dataUrl = useMemo(() => svgToDataUrl(svg), [svg]);
  const w = tab === 'round' ? diameter : 250;
  const h = tab === 'round' ? diameter : 120;

  const downloadSvg = () => {
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `con-dau-${tab}-${Date.now()}.svg`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Stamp className="w-4 h-4 text-rose-600" />
            <span>{lang === 'vi' ? 'Xưởng tạo Con dấu điện tử (Dấu tròn Công ty & Dấu vuông đỏ)' : 'Electronic Stamp Studio'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto grid grid-cols-1 md:grid-cols-12 gap-4 text-xs flex-1">
          <div className="md:col-span-7 space-y-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setTab('round')}
                className={`flex-1 py-2 rounded-lg font-semibold border ${
                  tab === 'round' ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Con dấu Tròn Doanh nghiệp
              </button>
              <button
                type="button"
                onClick={() => setTab('square')}
                className={`flex-1 py-2 rounded-lg font-semibold border ${
                  tab === 'square' ? 'bg-rose-600 text-white border-rose-600' : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                Dấu Vuông (Sao y / Đã thu / Khẩn)
              </button>
            </div>

            {tab === 'round' ? (
              <div className="space-y-2.5">
                <label className="block">
                  <span className="text-slate-500">Tên công ty / cơ quan (vòng cung trên):</span>
                  <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-slate-500">Mã số doanh nghiệp (giữa):</span>
                    <input value={taxId} onChange={(e) => setTaxId(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
                  </label>
                  <label className="block">
                    <span className="text-slate-500">Tỉnh / Thành phố (vòng dưới):</span>
                    <input value={province} onChange={(e) => setProvince(e.target.value)} className="mt-1 w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-slate-500">Đường kính: {diameter}px</span>
                    <input type="range" min={140} max={260} value={diameter} onChange={(e) => setDiameter(Number(e.target.value))} className="w-full" />
                  </label>
                  <label className="block">
                    <span className="text-slate-500">Góc nghiêng: {roundTilt}°</span>
                    <input type="range" min={-35} max={35} value={roundTilt} onChange={(e) => setRoundTilt(Number(e.target.value))} className="w-full" />
                  </label>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">Màu mực:</span>
                    {['#dc2626', '#b91c1c', '#1d4ed8', '#0f766e'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setRoundColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-5 h-5 rounded-full border-2 ${roundColor === c ? 'border-slate-900 scale-110' : 'border-white'}`}
                      />
                    ))}
                  </div>
                  <label className="flex items-center gap-1.5">
                    <input type="checkbox" checked={showStars} onChange={(e) => setShowStars(e.target.checked)} />
                    <span>Hiện ngôi sao ★</span>
                  </label>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {squarePresets.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => {
                        setSqLabel(p.label);
                        setSqSub(p.sub);
                        setSqColor(p.color);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-rose-400 bg-slate-50 dark:bg-slate-800 text-[11px] font-semibold"
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
                <input value={sqLabel} onChange={(e) => setSqLabel(e.target.value)} placeholder="Nội dung dấu chính" className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold" />
                <div className="grid grid-cols-2 gap-2">
                  <input value={sqSub} onChange={(e) => setSqSub(e.target.value)} placeholder="Dòng phụ (tùy chọn)" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                  <input value={sqDate} onChange={(e) => setSqDate(e.target.value)} placeholder="Ngày đóng dấu" className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['double', 'solid', 'dashed'] as const).map((b) => (
                      <button
                        key={b}
                        type="button"
                        onClick={() => setSqBorder(b)}
                        className={`px-2 py-1 rounded border text-[11px] ${sqBorder === b ? 'bg-slate-900 text-white' : 'border-slate-300 dark:border-slate-700'}`}
                      >
                        {b === 'double' ? 'Viền đôi' : b === 'solid' ? 'Viền đơn' : 'Nét đứt'}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-500">Nghiêng {sqTilt}°</span>
                    <input type="range" min={-30} max={30} value={sqTilt} onChange={(e) => setSqTilt(Number(e.target.value))} className="w-24" />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="md:col-span-5 flex flex-col items-center justify-between p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/40">
            <div className="text-[11px] font-semibold text-slate-500">Xem trước con dấu (nền trong suốt)</div>
            <div className="my-4 flex items-center justify-center min-h-[190px]">
              <img src={dataUrl} alt="Stamp Preview" style={{ maxWidth: 230, maxHeight: 210 }} />
            </div>
            <button
              type="button"
              onClick={downloadSvg}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-[11px] font-medium"
            >
              <Download className="w-3.5 h-3.5" /> Tải file dấu SVG trong suốt
            </button>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Đóng</button>
          <button
            type="button"
            onClick={() => {
              onInsertInlineHtml(`<p style="text-align:right;margin:6px 0;"><img src="${dataUrl}" alt="Con dấu điện tử" style="width:${w}px;height:auto;display:inline-block;" /></p><p></p>`);
              onClose();
            }}
            className="px-3.5 py-2 rounded-lg border border-rose-300 text-rose-700 dark:text-rose-300 hover:bg-rose-50 font-semibold"
          >
            Chèn tại con trỏ
          </button>
          {onInsertFloatingStamp && (
            <button
              type="button"
              onClick={() => {
                onInsertFloatingStamp(dataUrl, w, h);
                onClose();
              }}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Đóng dấu nổi tự do (Kéo thả lên chữ ký)
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. WORD REDLINE COMPARE MODAL (SIDE-BY-SIDE CONTRACT / DOCUMENT DIFF)
// ============================================================================
export const WordRedlineCompareModal: React.FC<{
  lang: AppLanguage;
  currentPlainText: string;
  onInsertRedlineHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, currentPlainText, onInsertRedlineHtml, onClose }) => {
  const [textA, setTextA] = useState(
    currentPlainText.trim() ||
      'Điều 1: Giá trị hợp đồng là 120.000.000 đồng. Thời gian bàn giao là 30 ngày kể từ ngày ký. Thanh toán chia làm 2 đợt.'
  );
  const [textB, setTextB] = useState(
    'Điều 1: Giá trị hợp đồng là 135.000.000 đồng (đã bao gồm VAT 8%). Thời gian bàn giao là 45 ngày làm việc kể từ ngày nhận tạm ứng. Thanh toán chia làm 3 đợt.'
  );

  const diff = useMemo(() => computeWordRedlineDiff(textA, textB), [textA, textB]);

  const handleLoadFile = async (e: React.ChangeEvent<HTMLInputElement>, target: 'A' | 'B') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    if (target === 'A') setTextA(text);
    else setTextB(text);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <FileDiff className="w-4 h-4 text-indigo-600" />
            <span>{lang === 'vi' ? 'So sánh 2 phiên bản văn bản Word (Redline Compare)' : 'Word Redline Document Compare'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 text-xs flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-slate-700 dark:text-slate-200">Bản gốc (Văn bản A — Hiện tại)</span>
                <label className="text-[11px] text-blue-600 cursor-pointer hover:underline">
                  Nạp file .txt
                  <input type="file" accept=".txt,.md,.csv" className="hidden" onChange={(e) => handleLoadFile(e, 'A')} />
                </label>
              </div>
              <textarea
                rows={6}
                value={textA}
                onChange={(e) => setTextA(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 leading-relaxed"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-bold text-indigo-700 dark:text-indigo-300">Bản chỉnh sửa / Đối tác gửi lại (Văn bản B)</span>
                <label className="text-[11px] text-blue-600 cursor-pointer hover:underline">
                  Nạp file .txt
                  <input type="file" accept=".txt,.md,.csv" className="hidden" onChange={(e) => handleLoadFile(e, 'B')} />
                </label>
              </div>
              <textarea
                rows={6}
                value={textB}
                onChange={(e) => setTextB(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-indigo-300 dark:border-indigo-800 bg-white dark:bg-slate-800 leading-relaxed"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
            <span className="font-semibold text-slate-700 dark:text-slate-200">Độ tương đồng: <strong>{diff.similarityPct}%</strong></span>
            <span className="text-emerald-700 dark:text-emerald-400 font-semibold">+ Thêm mới: {diff.addedWords} từ</span>
            <span className="text-rose-700 dark:text-rose-400 font-semibold">- Bị xóa: {diff.deletedWords} từ</span>
            <span className="text-slate-500">Giữ nguyên: {diff.unchangedWords} từ</span>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 max-h-60 overflow-y-auto leading-7 text-sm">
            {diff.tokens.map((tok, idx) =>
              tok.text.startsWith('\n') ? (
                <br key={idx} />
              ) : tok.type === 'ins' ? (
                <ins key={idx} className="bg-emerald-100 text-emerald-900 dark:bg-emerald-900/50 dark:text-emerald-200 underline px-0.5 rounded mx-0.5">
                  {tok.text}
                </ins>
              ) : tok.type === 'del' ? (
                <del key={idx} className="bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200 line-through px-0.5 rounded mx-0.5">
                  {tok.text}
                </del>
              ) : (
                <span key={idx} className="mx-0.5 text-slate-800 dark:text-slate-200">
                  {tok.text}
                </span>
              )
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 text-xs">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700">Đóng</button>
          <button
            type="button"
            onClick={() => {
              onInsertRedlineHtml(diff.redlineHtml);
              onClose();
            }}
            className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
          >
            Chèn Báo cáo đối chiếu Redline vào Word
          </button>
        </div>
      </div>
    </div>
  );
};
