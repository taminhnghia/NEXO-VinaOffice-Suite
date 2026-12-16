import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Plus,
  QrCode,
  Receipt,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PDFDocument } from 'pdf-lib';
import { AppLanguage, ExcelPayload, WordPayload } from '../types';
import { numberToVietnameseWords } from '../utils/vietnameseTextUtils';

// ---------------------------------------------------------------------------
// Shared Helpers
// ---------------------------------------------------------------------------
const VN_BANKS = [
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'MB', name: 'MB Bank' },
  { code: 'ACB', name: 'ACB' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
  { code: 'STB', name: 'Sacombank' },
  { code: 'VIB', name: 'VIB' },
  { code: 'SHB', name: 'SHB' },
  { code: 'VBA', name: 'Agribank' },
];

const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`;

function downloadBytes(bytes: Uint8Array, filename: string, mime = 'application/pdf') {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// ---------------------------------------------------------------------------
// 1. VinaInvoice Studio Modal — Hóa đơn & Báo giá 1-Chạm (VAT + VietQR)
// ---------------------------------------------------------------------------
interface InvoiceLineItem {
  id: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
}

export const VinaInvoiceStudioModal: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateWordDoc, onCreateExcelDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [docMode, setDocMode] = useState<'quote' | 'invoice'>('quote');
  const [docCode, setDocCode] = useState(`BG-${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}01`);
  const [sellerName, setSellerName] = useState('CÔNG TY TNHH GIẢI PHÁP SỐ VINAOFFICE');
  const [sellerTax, setSellerTax] = useState('0109876543');
  const [sellerAddress, setSellerAddress] = useState('Tầng 12, Tòa nhà Sáng Tạo, Quận Cầu Giấy, Hà Nội');
  const [buyerName, setBuyerName] = useState('CÔNG TY CỔ PHẦN THƯƠNG MẠI AN PHÁT');
  const [buyerTax, setBuyerTax] = useState('0312456789');
  const [buyerContact, setBuyerContact] = useState('Anh Nguyễn Minh Quân — 0912 345 678');
  const [vatRate, setVatRate] = useState<0 | 8 | 10>(8);
  const [discountPct, setDiscountPct] = useState<number>(0);
  const [validDays, setValidDays] = useState<number>(15);

  const [bankCode, setBankCode] = useState('VCB');
  const [bankAcc, setBankAcc] = useState('0011004567890');
  const [bankOwner, setBankOwner] = useState('CONG TY TNHH GIAI PHAP SO VINAOFFICE');
  const [qrFailed, setQrFailed] = useState(false);

  const [items, setItems] = useState<InvoiceLineItem[]>([
    { id: 'i1', name: 'Gói triển khai Hệ thống Văn phòng Số VinaOffice Pro (12 tháng)', unit: 'Gói', qty: 1, unitPrice: 12000000 },
    { id: 'i2', name: 'Đào tạo chuyển giao & Chuẩn hóa biểu mẫu NĐ 30', unit: 'Buổi', qty: 2, unitPrice: 2500000 },
    { id: 'i3', name: 'Hỗ trợ kỹ thuật ưu tiên & Sao lưu đám mây', unit: 'Năm', qty: 1, unitPrice: 3000000 },
  ]);

  const subtotal = useMemo(
    () => items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.unitPrice) || 0), 0),
    [items]
  );
  const discountAmount = Math.round((subtotal * Math.max(0, Math.min(100, discountPct))) / 100);
  const afterDiscount = Math.max(0, subtotal - discountAmount);
  const vatAmount = Math.round((afterDiscount * vatRate) / 100);
  const grandTotal = afterDiscount + vatAmount;
  const amountInWords = useMemo(() => numberToVietnameseWords(grandTotal, 'vnd'), [grandTotal]);

  const transferMemo = `TT ${docCode} ${buyerName.slice(0, 24)}`.replace(/[^a-zA-Z0-9\s-]/g, '').trim();
  const vietQrUrl = `https://img.vietqr.io/image/${encodeURIComponent(bankCode)}-${encodeURIComponent(
    bankAcc.trim()
  )}-compact2.png?amount=${Math.round(grandTotal)}&addInfo=${encodeURIComponent(
    transferMemo
  )}&accountName=${encodeURIComponent(bankOwner)}`;

  useEffect(() => {
    setQrFailed(false);
  }, [vietQrUrl]);

  const addItem = () => {
    setItems((prev) => [
      ...prev,
      { id: `i_${Date.now()}`, name: 'Hạng mục dịch vụ / sản phẩm mới', unit: 'Cái', qty: 1, unitPrice: 1000000 },
    ]);
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.id !== id) : prev));
  };

  const buildInvoiceHtml = () => {
    const titleLabel = docMode === 'quote' ? 'BẢNG BÁO GIÁ DỊCH VỤ & SẢN PHẨM' : 'HÓA ĐƠN BÁN HÀNG & ĐỀ NGHỊ THANH TOÁN';
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const rowsHtml = items
      .map((it, idx) => {
        const lineTotal = (Number(it.qty) || 0) * (Number(it.unitPrice) || 0);
        return `<tr>
          <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:7px;">${it.name}</td>
          <td style="border:1px solid #cbd5e1;padding:7px;text-align:center;">${it.unit}</td>
          <td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">${it.qty}</td>
          <td style="border:1px solid #cbd5e1;padding:7px;text-align:right;">${fmtVnd(it.unitPrice)}</td>
          <td style="border:1px solid #cbd5e1;padding:7px;text-align:right;font-weight:700;">${fmtVnd(lineTotal)}</td>
        </tr>`;
      })
      .join('');

    return `
      <div style="font-family:'Times New Roman',serif;color:#0f172a;line-height:1.5;">
        <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
          <tr>
            <td style="width:65%;vertical-align:top;">
              <div style="font-size:15px;font-weight:700;color:#1e3a8a;text-transform:uppercase;">${sellerName}</div>
              <div style="font-size:12.5px;color:#334155;">MST: <strong>${sellerTax}</strong></div>
              <div style="font-size:12.5px;color:#334155;">Địa chỉ: ${sellerAddress}</div>
            </td>
            <td style="width:35%;vertical-align:top;text-align:right;font-size:12.5px;">
              <div>Số chứng từ: <strong>${docCode}</strong></div>
              <div>Ngày lập: <strong>${todayStr}</strong></div>
              <div>Hiệu lực: <strong>${validDays} ngày</strong></div>
            </td>
          </tr>
        </table>
        <h1 style="text-align:center;font-size:18px;font-weight:700;color:#0f172a;margin:10px 0 14px;letter-spacing:0.4px;">${titleLabel}</h1>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;padding:10px 14px;border-radius:6px;margin-bottom:14px;font-size:13px;">
          <div><strong>Kính gửi Khách hàng:</strong> ${buyerName}</div>
          <div><strong>Mã số thuế:</strong> ${buyerTax} &nbsp;|&nbsp; <strong>Liên hệ:</strong> ${buyerContact}</div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:12px;">
          <thead>
            <tr style="background:#1e3a8a;color:#ffffff;">
              <th style="border:1px solid #1e3a8a;padding:8px;width:44px;">STT</th>
              <th style="border:1px solid #1e3a8a;padding:8px;text-align:left;">Hạng mục hàng hóa / dịch vụ</th>
              <th style="border:1px solid #1e3a8a;padding:8px;width:64px;">ĐVT</th>
              <th style="border:1px solid #1e3a8a;padding:8px;width:64px;text-align:right;">SL</th>
              <th style="border:1px solid #1e3a8a;padding:8px;width:120px;text-align:right;">Đơn giá</th>
              <th style="border:1px solid #1e3a8a;padding:8px;width:130px;text-align:right;">Thành tiền</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <table style="width:100%;border-collapse:collapse;margin-top:8px;">
          <tr>
            <td style="width:52%;vertical-align:top;padding-right:16px;">
              <div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#ffffff;">
                <div style="font-size:12px;font-weight:700;color:#1e3a8a;margin-bottom:6px;">THÔNG TIN THANH TOÁN VIETQR</div>
                <table style="width:100%;border-collapse:collapse;">
                  <tr>
                    <td style="width:110px;vertical-align:top;">
                      <img src="${vietQrUrl}" alt="VietQR" style="width:104px;height:104px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px;" />
                    </td>
                    <td style="vertical-align:top;padding-left:10px;font-size:12px;line-height:1.5;">
                      <div>Ngân hàng: <strong>${bankCode}</strong></div>
                      <div>Số TK: <strong>${bankAcc}</strong></div>
                      <div>Chủ TK: <strong>${bankOwner}</strong></div>
                      <div>Nội dung: <strong>${transferMemo}</strong></div>
                    </td>
                  </tr>
                </table>
              </div>
            </td>
            <td style="width:48%;vertical-align:top;font-size:13px;">
              <table style="width:100%;border-collapse:collapse;">
                <tr><td style="padding:4px 0;">Cộng tiền hàng:</td><td style="text-align:right;font-weight:600;">${fmtVnd(subtotal)}</td></tr>
                ${discountAmount > 0 ? `<tr><td style="padding:4px 0;">Chiết khấu (${discountPct}%):</td><td style="text-align:right;color:#dc2626;">-${fmtVnd(discountAmount)}</td></tr>` : ''}
                <tr><td style="padding:4px 0;">Thuế GTGT (VAT ${vatRate}%):</td><td style="text-align:right;font-weight:600;">${fmtVnd(vatAmount)}</td></tr>
                <tr style="border-top:2px solid #0f172a;"><td style="padding:8px 0;font-weight:700;font-size:14px;">TỔNG THANH TOÁN:</td><td style="text-align:right;font-weight:700;font-size:15px;color:#1d4ed8;">${fmtVnd(grandTotal)}</td></tr>
              </table>
              <p style="margin-top:8px;font-size:12.5px;font-style:italic;"><strong>Số tiền bằng chữ:</strong> ${amountInWords}</p>
            </td>
          </tr>
        </table>
        <table style="width:100%;margin-top:24px;text-align:center;font-size:13px;">
          <tr>
            <td style="width:50%;"><strong>ĐẠI DIỆN KHÁCH HÀNG</strong><br/><span style="font-size:11.5px;color:#64748b;">(Ký, ghi rõ họ tên)</span></td>
            <td style="width:50%;"><strong>ĐẠI DIỆN ĐƠN VỊ LẬP</strong><br/><span style="font-size:11.5px;color:#64748b;">(Ký, đóng dấu)</span></td>
          </tr>
        </table>
      </div>
    `;
  };

  const handleExportToVinaDoc = () => {
    const title = `${docMode === 'quote' ? 'Báo giá' : 'Hóa đơn'} ${docCode} - ${buyerName.slice(0, 32)}`;
    onCreateWordDoc(
      title,
      {
        html: buildInvoiceHtml(),
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'vn_official',
        orientation: 'portrait',
        lineSpacing: 1.35,
        showPageNumbers: false,
        zoom: 100,
      },
      'Báo giá & Hóa đơn'
    );
    onClose();
  };

  const handleExportToVinaSheet = () => {
    const cells: Record<string, string> = {
      A1: `${docMode === 'quote' ? 'BẢNG BÁO GIÁ' : 'HÓA ĐƠN BÁN HÀNG'} - ${docCode}`,
      A2: `Bên bán: ${sellerName} (MST: ${sellerTax})`,
      A3: `Khách hàng: ${buyerName} (MST: ${buyerTax})`,
      A5: 'STT',
      B5: 'Hạng mục hàng hóa / dịch vụ',
      C5: 'ĐVT',
      D5: 'Số lượng',
      E5: 'Đơn giá (VNĐ)',
      F5: 'Thành tiền (VNĐ)',
    };
    items.forEach((it, idx) => {
      const r = 6 + idx;
      cells[`A${r}`] = String(idx + 1);
      cells[`B${r}`] = it.name;
      cells[`C${r}`] = it.unit;
      cells[`D${r}`] = String(it.qty);
      cells[`E${r}`] = String(it.unitPrice);
      cells[`F${r}`] = `=D${r}*E${r}`;
    });
    const lastRow = 5 + items.length;
    const rSub = lastRow + 2;
    cells[`E${rSub}`] = 'Cộng tiền hàng';
    cells[`F${rSub}`] = `=SUM(F6:F${lastRow})`;
    cells[`E${rSub + 1}`] = `Chiết khấu (${discountPct}%)`;
    cells[`F${rSub + 1}`] = `=F${rSub}*${discountPct / 100}`;
    cells[`E${rSub + 2}`] = `Thuế VAT (${vatRate}%)`;
    cells[`F${rSub + 2}`] = `=(F${rSub}-F${rSub + 1})*${vatRate / 100}`;
    cells[`E${rSub + 3}`] = 'TỔNG THANH TOÁN';
    cells[`F${rSub + 3}`] = `=F${rSub}-F${rSub + 1}+F${rSub + 2}`;
    cells[`A${rSub + 4}`] = 'Bằng chữ:';
    cells[`B${rSub + 4}`] = `=DOCSO(F${rSub + 3})`;

    onCreateExcelDoc(
      `${docMode === 'quote' ? 'Báo giá' : 'Hóa đơn'} ${docCode}`,
      {
        activeSheetId: 'sh_invoice',
        sheets: [
          {
            id: 'sh_invoice',
            name: 'BaoGia_HoaDon',
            cells,
            styles: {},
            colWidths: { A: 55, B: 320, C: 75, D: 85, E: 140, F: 155 },
          },
        ],
      },
      'Báo giá & Hóa đơn'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Receipt className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'VinaInvoice Studio — Hóa đơn & Báo giá 1-Chạm (VietQR + VAT)' : 'VinaInvoice Studio — 1-Click Quote & Invoice'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Tự tính VAT 8%–10%, đọc tiền bằng chữ tiếng Việt & sinh mã VietQR điền sẵn số tiền gửi khách ngay'
                  : 'Auto VAT, Vietnamese money-in-words, and live VietQR payment code'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Form (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setDocMode('quote')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    docMode === 'quote'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isVi ? 'Bảng Báo giá' : 'Quotation'}
                </button>
                <button
                  type="button"
                  onClick={() => setDocMode('invoice')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                    docMode === 'invoice'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isVi ? 'Hóa đơn / Đề nghị thanh toán' : 'Invoice'}
                </button>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">Số hiệu:</span>
                <input
                  value={docCode}
                  onChange={(e) => setDocCode(e.target.value)}
                  className="w-36 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono text-xs font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-slate-700 dark:text-slate-300">Đơn vị phát hành (Bên bán)</div>
                <input
                  value={sellerName}
                  onChange={(e) => setSellerName(e.target.value)}
                  placeholder="Tên công ty"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    value={sellerTax}
                    onChange={(e) => setSellerTax(e.target.value)}
                    placeholder="Mã số thuế"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                  <input
                    type="number"
                    min={1}
                    value={validDays}
                    onChange={(e) => setValidDays(Number(e.target.value) || 15)}
                    placeholder="Hiệu lực (ngày)"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 tabular-nums"
                  />
                </div>
                <input
                  value={sellerAddress}
                  onChange={(e) => setSellerAddress(e.target.value)}
                  placeholder="Địa chỉ"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>

              <div className="space-y-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
                <div className="font-semibold text-slate-700 dark:text-slate-300">Khách hàng (Bên mua)</div>
                <input
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  placeholder="Tên khách hàng / Doanh nghiệp"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <input
                  value={buyerTax}
                  onChange={(e) => setBuyerTax(e.target.value)}
                  placeholder="Mã số thuế khách hàng"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                />
                <input
                  value={buyerContact}
                  onChange={(e) => setBuyerContact(e.target.value)}
                  placeholder="Người liên hệ & SĐT"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
              </div>
            </div>

            {/* Items Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-3 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Danh mục hàng hóa / dịch vụ ({items.length})
                </span>
                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                >
                  <Plus className="w-3 h-3" />
                  <span>Thêm dòng</span>
                </button>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {items.map((it, idx) => (
                  <div key={it.id} className="p-2.5 grid grid-cols-12 gap-2 items-center text-xs">
                    <span className="col-span-1 text-center font-mono text-slate-400">{idx + 1}</span>
                    <input
                      value={it.name}
                      onChange={(e) => updateItem(it.id, { name: e.target.value })}
                      className="col-span-5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                    />
                    <input
                      value={it.unit}
                      onChange={(e) => updateItem(it.id, { unit: e.target.value })}
                      className="col-span-1 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-center"
                    />
                    <input
                      type="number"
                      min={1}
                      value={it.qty}
                      onChange={(e) => updateItem(it.id, { qty: Number(e.target.value) || 0 })}
                      className="col-span-1 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-right tabular-nums"
                    />
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={it.unitPrice}
                      onChange={(e) => updateItem(it.id, { unitPrice: Number(e.target.value) || 0 })}
                      className="col-span-3 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-right tabular-nums font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(it.id)}
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Tax & Discount Row */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 text-xs">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Thuế VAT:</span>
                {([0, 8, 10] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setVatRate(r)}
                    className={`px-2.5 py-1 rounded-md font-semibold tabular-nums ${
                      vatRate === r
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {r}%
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Chiết khấu (%):</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value) || 0)}
                  className="w-16 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-right tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Right Live VietQR & Totals (4 cols) */}
          <div className="lg:col-span-4 space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tạm tính</span>
                <span className="font-mono font-semibold tabular-nums">{fmtVnd(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex items-center justify-between text-red-600">
                  <span>Chiết khấu ({discountPct}%)</span>
                  <span className="font-mono font-semibold tabular-nums">-{fmtVnd(discountAmount)}</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Thuế GTGT ({vatRate}%)</span>
                <span className="font-mono font-semibold tabular-nums">{fmtVnd(vatAmount)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">TỔNG CỘNG</span>
                <span className="text-base font-bold font-mono text-blue-600 dark:text-blue-400 tabular-nums">
                  {fmtVnd(grandTotal)}
                </span>
              </div>
              <p className="text-[11px] italic text-slate-600 dark:text-slate-400 leading-relaxed">
                Bằng chữ: {amountInWords}
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
              <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-200">
                <QrCode className="w-4 h-4 text-blue-600" />
                <span>Mã VietQR điền sẵn số tiền</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                >
                  {VN_BANKS.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <input
                  value={bankAcc}
                  onChange={(e) => setBankAcc(e.target.value)}
                  placeholder="Số tài khoản"
                  className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
              </div>
              <input
                value={bankOwner}
                onChange={(e) => setBankOwner(e.target.value)}
                placeholder="Tên chủ tài khoản không dấu"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="flex justify-center p-2.5 rounded-lg bg-white border border-slate-200">
                {!qrFailed ? (
                  <img
                    src={vietQrUrl}
                    alt="Mã thanh toán VietQR"
                    referrerPolicy="no-referrer"
                    onError={() => setQrFailed(true)}
                    className="w-44 h-44 object-contain"
                  />
                ) : (
                  <div className="w-44 h-44 flex flex-col items-center justify-center text-center text-[11px] text-slate-500 p-3">
                    <QrCode className="w-10 h-10 text-slate-300 mb-2" />
                    <span>{bankCode} · {bankAcc}</span>
                    <span className="font-semibold text-slate-700 mt-0.5">{fmtVnd(grandTotal)}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-950">
          <span className="text-xs text-slate-500">
            Xuất trực tiếp sang VinaDoc để in/xuất PDF gửi Zalo hoặc sang VinaSheet có sẵn công thức =SUM() &amp; =DOCSO().
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportToVinaSheet}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Tạo bảng VinaSheet</span>
            </button>
            <button
              type="button"
              onClick={handleExportToVinaDoc}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Xuất sang VinaDoc (Kèm VietQR)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. Batch Stamp & Giáp Lai Seal Studio Modal — Đóng Mộc đỏ & Giáp lai PDF
// ---------------------------------------------------------------------------
function drawCompanySealToCanvas(
  canvas: HTMLCanvasElement,
  companyName: string,
  taxCode: string,
  locationText: string,
  color = '#dc2626'
) {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.45;
  const rInner = size * 0.31;

  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  // Outer double rings
  ctx.lineWidth = size * 0.028;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = size * 0.01;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter - size * 0.025, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = size * 0.012;
  ctx.beginPath();
  ctx.arc(cx, cy, rInner, 0, Math.PI * 2);
  ctx.stroke();

  // Top curved company name
  const upperText = (companyName || 'CÔNG TY VINAOFFICE').toUpperCase().trim();
  const textRadius = (rOuter - size * 0.025 + rInner) / 2;
  ctx.font = `700 ${Math.round(size * 0.068)}px "Times New Roman", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxSpan = Math.PI * 1.28;
  const step = upperText.length > 1 ? Math.min(0.145, maxSpan / upperText.length) : 0;
  const startAngle = -Math.PI / 2 - (step * (upperText.length - 1)) / 2;
  for (let i = 0; i < upperText.length; i++) {
    const angle = startAngle + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * textRadius, cy + Math.sin(angle) * textRadius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(upperText[i], 0, 0);
    ctx.restore();
  }

  // Bottom location text
  const loc = (locationText || 'TP. HÀ NỘI').toUpperCase().trim();
  ctx.font = `700 ${Math.round(size * 0.058)}px "Times New Roman", serif`;
  const locStep = loc.length > 1 ? Math.min(0.12, (Math.PI * 0.55) / loc.length) : 0;
  const locStart = Math.PI / 2 + (locStep * (loc.length - 1)) / 2;
  for (let i = 0; i < loc.length; i++) {
    const angle = locStart - i * locStep;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * textRadius, cy + Math.sin(angle) * textRadius);
    ctx.rotate(angle - Math.PI / 2);
    ctx.fillText(loc[i], 0, 0);
    ctx.restore();
  }

  // Center MST
  ctx.font = `700 ${Math.round(size * 0.062)}px "Times New Roman", serif`;
  ctx.fillText('M.S.D.N:', cx, cy - size * 0.055);
  ctx.font = `700 ${Math.round(size * 0.072)}px "Times New Roman", serif`;
  ctx.fillText(taxCode || '0109876543', cx, cy + size * 0.03);
  ctx.font = `700 ${Math.round(size * 0.048)}px "Times New Roman", serif`;
  ctx.fillText('★', cx, cy + size * 0.13);
}

export const BatchStampAndSealModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [companyName, setCompanyName] = useState('CÔNG TY TNHH GIẢI PHÁP SỐ VINAOFFICE');
  const [taxCode, setTaxCode] = useState('0109876543');
  const [locationText, setLocationText] = useState('TP. HÀ NỘI');
  const [enableGiapLai, setEnableGiapLai] = useState(true);
  const [stampLastPage, setStampLastPage] = useState(true);
  const [signerName, setSignerName] = useState('Nguyễn Văn An');

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pageCount, setPageCount] = useState<number>(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const sealCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [hasSig, setHasSig] = useState(false);

  useEffect(() => {
    if (sealCanvasRef.current) {
      drawCompanySealToCanvas(sealCanvasRef.current, companyName, taxCode, locationText);
    }
  }, [companyName, taxCode, locationText]);

  const handleUploadPdf = async (file: File | undefined) => {
    if (!file) return;
    setNotice('');
    try {
      const buf = await file.arrayBuffer();
      const doc = await PDFDocument.load(buf);
      setPdfFile(file);
      setPageCount(doc.getPageCount());
      setNotice(
        isVi
          ? `Đã nạp "${file.name}" (${doc.getPageCount()} trang) — sẵn sàng đóng mộc đỏ & dấu giáp lai!`
          : `Loaded "${file.name}" (${doc.getPageCount()} pages).`
      );
    } catch {
      setNotice(isVi ? 'Không đọc được tệp PDF này. Vui lòng chọn tệp PDF hợp lệ.' : 'Invalid PDF file.');
    }
  };

  const clearSignature = () => {
    const c = sigCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
    setHasSig(false);
  };

  const getSigPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handleExecuteBatchStamp = async () => {
    if (!pdfFile || !sealCanvasRef.current) return;
    setBusy(true);
    setNotice('');
    try {
      const buf = await pdfFile.arrayBuffer();
      const pdfDoc = await PDFDocument.load(buf);
      const pages = pdfDoc.getPages();
      const n = pages.length;

      const fullSealDataUrl = sealCanvasRef.current.toDataURL('image/png');
      const fullSealImg = await pdfDoc.embedPng(dataUrlToUint8(fullSealDataUrl));

      // 1. Auto Giáp Lai across right margin of all pages (when n >= 2)
      if (enableGiapLai && n >= 2) {
        const srcCanvas = sealCanvasRef.current;
        const sliceCount = n;
        const sliceW = srcCanvas.width / sliceCount;
        const sealDiameterPt = 104; // ~3.67cm standard VN round company seal!

        for (let i = 0; i < n; i++) {
          const sliceCanvas = document.createElement('canvas');
          sliceCanvas.width = Math.max(4, Math.ceil(sliceW));
          sliceCanvas.height = srcCanvas.height;
          const sctx = sliceCanvas.getContext('2d');
          if (sctx) {
            sctx.drawImage(
              srcCanvas,
              i * sliceW,
              0,
              sliceW,
              srcCanvas.height,
              0,
              0,
              sliceCanvas.width,
              sliceCanvas.height
            );
            const slicePng = await pdfDoc.embedPng(dataUrlToUint8(sliceCanvas.toDataURL('image/png')));
            const p = pages[i];
            const { width, height } = p.getSize();
            const drawW = sealDiameterPt / sliceCount;
            p.drawImage(slicePng, {
              x: width - drawW - 2,
              y: height * 0.44,
              width: drawW,
              height: sealDiameterPt,
              opacity: 0.88,
            });
          }
        }
      }

      // 2. Full Round Red Seal + Optional Handwritten Signature on Last Page
      if (stampLastPage && n > 0) {
        const lastPage = pages[n - 1];
        const { width } = lastPage.getSize();
        const sealPt = 104;
        lastPage.drawImage(fullSealImg, {
          x: width - sealPt - 72,
          y: 88,
          width: sealPt,
          height: sealPt,
          opacity: 0.9,
        });

        if (hasSig && sigCanvasRef.current) {
          const sigPng = await pdfDoc.embedPng(dataUrlToUint8(sigCanvasRef.current.toDataURL('image/png')));
          lastPage.drawImage(sigPng, {
            x: width - 196,
            y: 102,
            width: 140,
            height: 62,
          });
        }
      }

      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const base = pdfFile.name.replace(/\.pdf$/i, '');
      downloadBytes(outBytes, `${base}_DaDongDau_GiapLai.pdf`);
      setNotice(
        isVi
          ? `Hoàn tất! Đã đóng mộc đỏ${enableGiapLai && n >= 2 ? ` & dấu giáp lai chia đều ${n} trang` : ''} và tải xuống PDF.`
          : `Done! Stamped ${n} pages and downloaded PDF.`
      );
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Lỗi xử lý đóng dấu PDF.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
              <Stamp className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Đóng dấu Mộc đỏ & Giáp lai Hàng loạt (PDF)' : 'Batch Red Company Seal & Edge Cross-Stamp'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Tự động chia mảnh con dấu giáp lai 3.6cm dọc mép phải xuyên suốt mọi trang PDF + đóng mộc & chữ ký trang cuối'
                  : 'Automatically splits a red official seal across the right margin of every PDF page'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-12 gap-5 text-xs">
          {/* Left Config */}
          <div className="md:col-span-7 space-y-4">
            <label className="block p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-red-500 bg-slate-50/70 dark:bg-slate-950 cursor-pointer text-center space-y-1.5 transition-colors">
              <Upload className="w-6 h-6 text-red-600 mx-auto" />
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {pdfFile ? `${pdfFile.name} (${pageCount} trang)` : 'Chọn tệp PDF hợp đồng / hồ sơ nhiều trang từ máy tính'}
              </div>
              <div className="text-[11px] text-slate-500">Xử lý 100% cục bộ tại trình duyệt — bảo mật tuyệt đối tài liệu mật</div>
              <input
                type="file"
                accept="application/pdf,.pdf"
                onChange={(e) => void handleUploadPdf(e.target.files?.[0])}
                className="hidden"
              />
            </label>

            <div className="space-y-2.5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="font-semibold text-slate-800 dark:text-slate-200">Thông tin khắc mộc tròn công ty</div>
              <input
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Tên doanh nghiệp (vòng trên)"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  placeholder="Mã số doanh nghiệp"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono"
                />
                <input
                  value={locationText}
                  onChange={(e) => setLocationText(e.target.value)}
                  placeholder="Tỉnh / Thành phố (vòng dưới)"
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <input
                value={signerName}
                onChange={(e) => setSignerName(e.target.value)}
                placeholder="Họ tên người đại diện ký"
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <div className="space-y-2 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">Tự động đóng Dấu Giáp Lai xuyên suốt mép phải</div>
                  <div className="text-[11px] text-slate-500">Chia đều con dấu tròn trên từng trang (từ trang 1 đến trang cuối)</div>
                </div>
                <input
                  type="checkbox"
                  checked={enableGiapLai}
                  onChange={(e) => setEnableGiapLai(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer pt-2 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="font-semibold text-slate-800 dark:text-slate-200">Đóng mộc tròn &amp; chữ ký giám đốc ở trang cuối</div>
                  <div className="text-[11px] text-slate-500">Đặt ngay góc ký tên chuẩn thể thức hành chính NĐ 30</div>
                </div>
                <input
                  type="checkbox"
                  checked={stampLastPage}
                  onChange={(e) => setStampLastPage(e.target.checked)}
                  className="w-4 h-4 accent-red-600"
                />
              </label>
            </div>
          </div>

          {/* Right Live Seal Preview + Signature Pad */}
          <div className="md:col-span-5 space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col items-center gap-2 bg-white dark:bg-slate-950">
              <div className="text-[11px] font-semibold text-slate-500">Xem trước con dấu mộc đỏ (3.6 cm)</div>
              <canvas ref={sealCanvasRef} width={280} height={280} className="w-40 h-40" />
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800 dark:text-slate-200">Ký tay đại diện (Tùy chọn)</span>
                <button type="button" onClick={clearSignature} className="text-[11px] text-slate-500 hover:text-red-600">
                  Xóa nét
                </button>
              </div>
              <canvas
                ref={sigCanvasRef}
                width={320}
                height={120}
                onPointerDown={(e) => {
                  drawingRef.current = true;
                  const ctx = e.currentTarget.getContext('2d');
                  if (!ctx) return;
                  const pt = getSigPoint(e);
                  ctx.strokeStyle = '#1e3a8a';
                  ctx.lineWidth = 2.6;
                  ctx.lineCap = 'round';
                  ctx.lineJoin = 'round';
                  ctx.beginPath();
                  ctx.moveTo(pt.x, pt.y);
                  setHasSig(true);
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current) return;
                  const ctx = e.currentTarget.getContext('2d');
                  if (!ctx) return;
                  const pt = getSigPoint(e);
                  ctx.lineTo(pt.x, pt.y);
                  ctx.stroke();
                }}
                onPointerUp={() => {
                  drawingRef.current = false;
                }}
                onPointerLeave={() => {
                  drawingRef.current = false;
                }}
                className="w-full h-24 rounded-lg border border-slate-200 dark:border-slate-700 bg-white touch-none cursor-crosshair"
              />
            </div>

            {notice && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{notice}</span>
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950">
          <span className="text-xs text-slate-500">Hỗ trợ PDF không giới hạn số trang · Giữ nguyên độ sắc nét gốc</span>
          <button
            type="button"
            disabled={!pdfFile || busy}
            onClick={handleExecuteBatchStamp}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{busy ? 'Đang đóng dấu...' : 'Đóng dấu & Tải PDF ngay'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
