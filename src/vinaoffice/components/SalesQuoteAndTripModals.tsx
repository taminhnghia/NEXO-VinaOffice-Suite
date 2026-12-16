import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  FileSpreadsheet,
  FileText,
  Plane,
  Plus,
  Printer,
  QrCode,
  ReceiptText,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload, WordPayload } from '../types';
import { numberToVietnameseWords } from './PaymentVoucherAndLabelsModals';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

function buildExcelSheetPayload(sheetName: string, rows: string[][]): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: Record<string, CellStyle> = {};
  const colLetter = (idx: number) => {
    let n = idx;
    let out = '';
    while (n >= 0) {
      out = String.fromCharCode(65 + (n % 26)) + out;
      n = Math.floor(n / 26) - 1;
    }
    return out;
  };
  rows.forEach((row, rIdx) => {
    row.forEach((val, cIdx) => {
      const ref = `${colLetter(cIdx)}${rIdx + 1}`;
      cells[ref] = val;
      styles[ref] = {
        bold: rIdx === 0 || rIdx === rows.length - 1,
        bg: rIdx === 0 ? '#e2e8f0' : undefined,
        align: rIdx === 0 ? 'center' : 'left',
      };
    });
  });
  return {
    activeSheetId: 'sheet_1',
    sheets: [
      {
        id: 'sheet_1',
        name: sheetName.slice(0, 28) || 'Sheet1',
        colCount: Math.max(8, (rows[0]?.length || 6) + 2),
        cells,
        styles,
        colWidths: { A: 70, B: 230, C: 90, D: 110, E: 130, F: 110, G: 145 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 1. PROFESSIONAL SALES QUOTATION BUILDER WITH DISCOUNTS, VAT & VIETQR (0đ)
// ============================================================================
interface QuoteLineItem {
  id: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  discountPct: number;
}

const VIETQR_BANKS = [
  { code: 'VCB', name: 'Vietcombank' },
  { code: 'TCB', name: 'Techcombank' },
  { code: 'MB', name: 'MB Bank' },
  { code: 'ACB', name: 'ACB' },
  { code: 'BIDV', name: 'BIDV' },
  { code: 'ICB', name: 'VietinBank' },
  { code: 'VPB', name: 'VPBank' },
  { code: 'TPB', name: 'TPBank' },
];

export const SalesQuotationBuilderModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [quoteNo, setQuoteNo] = useState(`BG-${new Date().getFullYear()}-088`);
  const [sellerName, setSellerName] = useState('CÔNG TY CỔ PHẦN GIẢI PHÁP VINAOFFICE');
  const [sellerInfo, setSellerInfo] = useState('MST: 0317889922 · 128 Nguyễn Thị Minh Khai, Q.3, TP.HCM · ĐT: 028 3899 6688');
  const [customerName, setCustomerName] = useState('CÔNG TY TNHH THƯƠNG MẠI ĐÔNG DƯƠNG');
  const [customerAttn, setCustomerAttn] = useState('Anh Trần Quốc Bảo – Phòng Mua hàng');
  const [validDays, setValidDays] = useState(15);
  const [orderDiscountPct, setOrderDiscountPct] = useState(3);
  const [vatPct, setVatPct] = useState(8);
  const [depositPct, setDepositPct] = useState(50);
  const [includeVietQr, setIncludeVietQr] = useState(true);
  const [bankCode, setBankCode] = useState('VCB');
  const [bankAcc, setBankAcc] = useState('0071001234567');
  const [bankOwner, setBankOwner] = useState('CONG TY CP VINAOFFICE');
  const [deliveryTerms, setDeliveryTerms] = useState('Giao hàng & triển khai trong vòng 05 ngày làm việc kể từ ngày xác nhận đặt cọc. Bảo hành chính hãng 12 tháng.');
  const [items, setItems] = useState<QuoteLineItem[]>([
    { id: 'q1', name: 'Gói bản quyền Phần mềm Văn phòng Doanh nghiệp (50 user/năm)', unit: 'Gói', qty: 1, unitPrice: 24_000_000, discountPct: 5 },
    { id: 'q2', name: 'Thiết bị Máy quét Tài liệu Tốc độ cao 2 mặt A4', unit: 'Chiếc', qty: 2, unitPrice: 6_800_000, discountPct: 0 },
    { id: 'q3', name: 'Dịch vụ Cài đặt, Chuẩn hóa Biểu mẫu NĐ 30 & Đào tạo nhân sự', unit: 'Buổi', qty: 2, unitPrice: 2_500_000, discountPct: 10 },
  ]);

  const calc = useMemo(() => {
    const computedLines = items.map((it) => {
      const gross = (it.qty || 0) * (it.unitPrice || 0);
      const net = gross * (1 - Math.min(100, Math.max(0, it.discountPct || 0)) / 100);
      return { ...it, gross, net };
    });
    const subtotalAfterLineDiscount = computedLines.reduce((s, r) => s + r.net, 0);
    const orderDiscountAmt = subtotalAfterLineDiscount * (Math.min(100, Math.max(0, orderDiscountPct)) / 100);
    const taxable = Math.max(0, subtotalAfterLineDiscount - orderDiscountAmt);
    const vatAmt = taxable * (Math.max(0, vatPct) / 100);
    const grandTotal = Math.round(taxable + vatAmt);
    const depositAmt = Math.round((grandTotal * Math.min(100, Math.max(0, depositPct))) / 100);
    return { computedLines, subtotalAfterLineDiscount, orderDiscountAmt, taxable, vatAmt, grandTotal, depositAmt };
  }, [items, orderDiscountPct, vatPct, depositPct]);

  const vietQrUrl = useMemo(() => {
    const addInfo = encodeURIComponent(`DAT COC ${quoteNo}`);
    const accName = encodeURIComponent(bankOwner || sellerName);
    return `https://img.vietqr.io/image/${bankCode}-${bankAcc.replace(/\s+/g, '')}-compact2.png?amount=${calc.depositAmt}&addInfo=${addInfo}&accountName=${accName}`;
  }, [bankCode, bankAcc, bankOwner, sellerName, quoteNo, calc.depositAmt]);

  const updateLine = (id: string, patch: Partial<QuoteLineItem>) => {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const addLine = () => {
    setItems((prev) => [
      ...prev,
      { id: `q_${Date.now()}`, name: 'Hạng mục hàng hóa / dịch vụ mới', unit: 'Cái', qty: 1, unitPrice: 1_000_000, discountPct: 0 },
    ]);
  };

  const buildQuotationHtml = () => {
    const today = new Date().toLocaleDateString('vi-VN');
    const rowsHtml = calc.computedLines
      .map(
        (it, i) => `
      <tr>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${i + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(it.name)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${escapeHtml(it.unit)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${it.qty}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${Math.round(it.unitPrice).toLocaleString('vi-VN')}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${it.discountPct > 0 ? `${it.discountPct}%` : '—'}</td>
        <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:600;">${Math.round(it.net).toLocaleString('vi-VN')}</td>
      </tr>`
      )
      .join('');

    return `
      <div style="border-bottom:2px solid #1e3a8a;padding-bottom:10px;margin-bottom:14px;display:flex;justify-content:space-between;align-items:flex-start;">
        <div>
          <div style="font-size:13pt;font-weight:700;color:#1e3a8a;">${escapeHtml(sellerName)}</div>
          <div style="font-size:9.5pt;color:#475569;margin-top:3px;">${escapeHtml(sellerInfo)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:15pt;font-weight:800;color:#0f172a;">BẢNG BÁO GIÁ</div>
          <div style="font-size:10pt;color:#475569;">Số: <strong>${escapeHtml(quoteNo)}</strong> · Ngày: ${today}</div>
        </div>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;font-size:11pt;background:#f8fafc;">
        <tr>
          <td style="padding:8px 10px;border:1px solid #e2e8f0;">
            <strong>Kính gửi:</strong> ${escapeHtml(customerName)}<br/>
            <strong>Người liên hệ:</strong> ${escapeHtml(customerAttn)}
          </td>
          <td style="padding:8px 10px;border:1px solid #e2e8f0;width:36%;">
            <strong>Hiệu lực báo giá:</strong> ${validDays} ngày<br/>
            <strong>Thanh toán tạm ứng:</strong> ${depositPct}% khi xác nhận
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin-bottom:12px;">
        <thead>
          <tr style="background:#1e3a8a;color:#ffffff;">
            <th style="border:1px solid #1e3a8a;padding:7px;width:38px;">STT</th>
            <th style="border:1px solid #1e3a8a;padding:7px;text-align:left;">Nội dung hàng hóa / dịch vụ</th>
            <th style="border:1px solid #1e3a8a;padding:7px;width:54px;">ĐVT</th>
            <th style="border:1px solid #1e3a8a;padding:7px;width:50px;">SL</th>
            <th style="border:1px solid #1e3a8a;padding:7px;width:96px;text-align:right;">Đơn giá (đ)</th>
            <th style="border:1px solid #1e3a8a;padding:7px;width:58px;">CK</th>
            <th style="border:1px solid #1e3a8a;padding:7px;width:112px;text-align:right;">Thành tiền (đ)</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
        <tfoot>
          <tr>
            <td colspan="6" style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Cộng tiền hàng (sau chiết khấu dòng):</td>
            <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:600;">${Math.round(calc.subtotalAfterLineDiscount).toLocaleString('vi-VN')} đ</td>
          </tr>
          ${
            orderDiscountPct > 0
              ? `<tr>
                  <td colspan="6" style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Chiết khấu thêm theo đơn hàng (${orderDiscountPct}%):</td>
                  <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;color:#dc2626;">- ${Math.round(calc.orderDiscountAmt).toLocaleString('vi-VN')} đ</td>
                </tr>`
              : ''
          }
          <tr>
            <td colspan="6" style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Thuế GTGT (VAT ${vatPct}%):</td>
            <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${Math.round(calc.vatAmt).toLocaleString('vi-VN')} đ</td>
          </tr>
          <tr style="background:#eff6ff;">
            <td colspan="6" style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-weight:700;font-size:11.5pt;color:#1e3a8a;">TỔNG GIÁ TRỊ THANH TOÁN:</td>
            <td style="border:1px solid #cbd5e1;padding:8px;text-align:right;font-weight:800;font-size:12pt;color:#1e3a8a;">${calc.grandTotal.toLocaleString('vi-VN')} đ</td>
          </tr>
        </tfoot>
      </table>

      <p style="font-size:10.5pt;margin:6px 0 12px 0;"><strong>Bằng chữ:</strong> <em>${escapeHtml(numberToVietnameseWords(calc.grandTotal))}.</em></p>

      <div style="display:flex;gap:14px;align-items:flex-start;margin-bottom:14px;">
        <div style="flex:1;border:1px solid #e2e8f0;border-radius:8px;padding:10px;font-size:10pt;background:#f8fafc;">
          <div style="font-weight:700;margin-bottom:4px;">Điều khoản thương mại &amp; Giao hàng:</div>
          <div>${escapeHtml(deliveryTerms)}</div>
          <div style="margin-top:6px;"><strong>Thông tin chuyển khoản:</strong> ${escapeHtml(bankCode)} – STK: <strong>${escapeHtml(bankAcc)}</strong> – Chủ TK: ${escapeHtml(bankOwner)}</div>
        </div>
        ${
          includeVietQr
            ? `<div style="width:145px;text-align:center;border:1px solid #cbd5e1;border-radius:8px;padding:6px;background:#ffffff;">
                <img src="${vietQrUrl}" alt="VietQR" style="width:125px;height:auto;display:block;margin:0 auto;" />
                <div style="font-size:8.5pt;font-weight:700;color:#0f172a;margin-top:4px;">Đặt cọc ${depositPct}%: ${fmtVnd(calc.depositAmt)}</div>
              </div>`
            : ''
        }
      </div>

      <table style="width:100%;border-collapse:collapse;margin-top:16px;text-align:center;font-size:10.5pt;">
        <tr>
          <td style="width:50%;"><strong>XÁC NHẬN CỦA KHÁCH HÀNG</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/></td>
          <td style="width:50%;"><strong>ĐẠI DIỆN ĐƠN VỊ BÁO GIÁ</strong><br/><em>(Ký, ghi rõ họ tên &amp; đóng dấu)</em><br/><br/><br/><br/></td>
        </tr>
      </table>
    `;
  };

  const handlePrintPdf = () => {
    const win = window.open('', '_blank', 'width=900,height=980');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><meta charset="utf-8"/><title>${escapeHtml(quoteNo)}</title><style>body{font-family:'Times New Roman',serif;padding:20mm;color:#0f172a;}@page{size:A4;margin:12mm;}</style></head><body>${buildQuotationHtml()}<script>window.onload=()=>setTimeout(()=>window.print(),350);</script></body></html>`);
    win.document.close();
  };

  const handleExportExcel = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['STT', 'Hàng hóa / Dịch vụ', 'ĐVT', 'Số lượng', 'Đơn giá', 'Chiết khấu (%)', 'Thành tiền'],
      ...calc.computedLines.map((it, i) => [
        String(i + 1),
        it.name,
        it.unit,
        String(it.qty),
        String(Math.round(it.unitPrice)),
        String(it.discountPct),
        String(Math.round(it.net)),
      ]),
      ['', `Chiết khấu tổng đơn (${orderDiscountPct}%)`, '', '', '', '', String(-Math.round(calc.orderDiscountAmt))],
      ['', `Thuế GTGT (${vatPct}%)`, '', '', '', '', String(Math.round(calc.vatAmt))],
      ['', 'TỔNG CỘNG THANH TOÁN', '', '', '', '', String(calc.grandTotal)],
    ];
    onCreateExcelDoc(`Báo giá ${quoteNo}`, buildExcelSheetPayload(`BaoGia_${quoteNo}`, rows), 'Báo giá Bán hàng');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-5xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <ReceiptText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Tạo Báo giá Bán hàng Chuyên nghiệp (Chiết khấu, VAT & VietQR · 0đ)' : 'Sales Quotation Builder with Discounts, VAT & VietQR (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Tính chiết khấu dòng + đơn, đọc tiền bằng chữ tự động, gắn VietQR đặt cọc & xuất A4 ngay.' : 'Line & order discounts, auto amount-to-words, deposit VietQR & 1-click printable A4.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Số báo giá' : 'Quote No.'}</label>
              <input value={quoteNo} onChange={(e) => setQuoteNo(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Đơn vị bán hàng' : 'Seller Company'}</label>
              <input value={sellerName} onChange={(e) => setSellerName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Khách hàng / Công ty nhận' : 'Customer'}</label>
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div className="md:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Thông tin liên hệ bên bán (MST, địa chỉ, hotline)' : 'Seller contact details'}</label>
              <input value={sellerInfo} onChange={(e) => setSellerInfo(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Người nhận (Attn)' : 'Attention to'}</label>
              <input value={customerAttn} onChange={(e) => setCustomerAttn(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
          </div>

          {/* Line items editor */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/70 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                {isVi ? `Danh mục hàng hóa / dịch vụ (${items.length})` : `Line Items (${items.length})`}
              </span>
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
              >
                <Plus className="w-3 h-3" />
                <span>{isVi ? 'Thêm dòng' : 'Add Item'}</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500">
                    <th className="p-2 text-left">{isVi ? 'Tên hạng mục' : 'Description'}</th>
                    <th className="p-2 w-16">{isVi ? 'ĐVT' : 'Unit'}</th>
                    <th className="p-2 w-16">{isVi ? 'SL' : 'Qty'}</th>
                    <th className="p-2 w-32 text-right">{isVi ? 'Đơn giá (đ)' : 'Unit Price'}</th>
                    <th className="p-2 w-20 text-center">{isVi ? 'CK (%)' : 'Disc %'}</th>
                    <th className="p-2 w-32 text-right">{isVi ? 'Thành tiền' : 'Subtotal'}</th>
                    <th className="p-2 w-9" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {calc.computedLines.map((it) => (
                    <tr key={it.id}>
                      <td className="p-1.5">
                        <input value={it.name} onChange={(e) => updateLine(it.id, { name: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                      </td>
                      <td className="p-1.5">
                        <input value={it.unit} onChange={(e) => updateLine(it.id, { unit: e.target.value })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-center" />
                      </td>
                      <td className="p-1.5">
                        <input type="number" min={1} value={it.qty} onChange={(e) => updateLine(it.id, { qty: Number(e.target.value) || 0 })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-right" />
                      </td>
                      <td className="p-1.5">
                        <input type="number" min={0} step={100000} value={it.unitPrice} onChange={(e) => updateLine(it.id, { unitPrice: Number(e.target.value) || 0 })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-right" />
                      </td>
                      <td className="p-1.5">
                        <input type="number" min={0} max={100} value={it.discountPct} onChange={(e) => updateLine(it.id, { discountPct: Number(e.target.value) || 0 })} className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-center" />
                      </td>
                      <td className="p-1.5 text-right font-semibold text-slate-900 dark:text-white">{fmtVnd(it.net)}</td>
                      <td className="p-1.5 text-center">
                        {items.length > 1 && (
                          <button type="button" onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))} className="p-1 text-slate-400 hover:text-rose-600">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Commercial Terms + Summary + VietQR */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'CK tổng đơn (%)' : 'Order Disc %'}</label>
                  <input type="number" min={0} max={100} value={orderDiscountPct} onChange={(e) => setOrderDiscountPct(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'VAT (%)' : 'VAT %'}</label>
                  <select value={vatPct} onChange={(e) => setVatPct(Number(e.target.value))} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                    <option value={0}>0% (KCT)</option>
                    <option value={5}>5%</option>
                    <option value={8}>8%</option>
                    <option value={10}>10%</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Đặt cọc (%)' : 'Deposit %'}</label>
                  <input type="number" min={0} max={100} value={depositPct} onChange={(e) => setDepositPct(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Hiệu lực (ngày)' : 'Valid (days)'}</label>
                  <input type="number" min={1} value={validDays} onChange={(e) => setValidDays(Number(e.target.value) || 15)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Điều khoản giao hàng & bảo hành' : 'Delivery & Warranty Terms'}</label>
                <textarea rows={2} value={deliveryTerms} onChange={(e) => setDeliveryTerms(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={includeVietQr} onChange={(e) => setIncludeVietQr(e.target.checked)} className="rounded" />
                  <QrCode className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isVi ? 'Gắn mã VietQR chuyển khoản đặt cọc ngay trên Báo giá' : 'Embed live Deposit VietQR on Quotation'}</span>
                </label>
                {includeVietQr && (
                  <div className="grid grid-cols-3 gap-2">
                    <select value={bankCode} onChange={(e) => setBankCode(e.target.value)} className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs">
                      {VIETQR_BANKS.map((b) => (
                        <option key={b.code} value={b.code}>{b.name}</option>
                      ))}
                    </select>
                    <input value={bankAcc} onChange={(e) => setBankAcc(e.target.value)} placeholder="Số tài khoản" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                    <input value={bankOwner} onChange={(e) => setBankOwner(e.target.value)} placeholder="Chủ tài khoản" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-5 p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/20 flex flex-col justify-between gap-3">
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>{isVi ? 'Cộng sau CK dòng:' : 'Subtotal:'}</span>
                  <span className="font-semibold">{fmtVnd(calc.subtotalAfterLineDiscount)}</span>
                </div>
                {orderDiscountPct > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>{isVi ? `CK đơn hàng (${orderDiscountPct}%):` : `Order Discount (${orderDiscountPct}%):`}</span>
                    <span>- {fmtVnd(calc.orderDiscountAmt)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                  <span>{isVi ? `Thuế GTGT (${vatPct}%):` : `VAT (${vatPct}%):`}</span>
                  <span>{fmtVnd(calc.vatAmt)}</span>
                </div>
                <div className="pt-2 border-t border-blue-200 dark:border-blue-800 flex justify-between items-baseline">
                  <span className="font-bold text-slate-900 dark:text-white">{isVi ? 'TỔNG THANH TOÁN:' : 'GRAND TOTAL:'}</span>
                  <span className="text-base font-extrabold text-blue-700 dark:text-blue-400">{fmtVnd(calc.grandTotal)}</span>
                </div>
                <div className="text-[11px] italic text-slate-600 dark:text-slate-400">
                  {numberToVietnameseWords(calc.grandTotal)}
                </div>
              </div>

              {includeVietQr && (
                <div className="flex items-center gap-3 pt-2 border-t border-blue-200/70 dark:border-blue-900">
                  <img src={vietQrUrl} alt="VietQR" className="w-20 h-20 rounded-lg border border-slate-200 bg-white object-contain" />
                  <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                    <div className="font-bold text-slate-900 dark:text-white">{isVi ? `QR Đặt cọc ${depositPct}%` : `${depositPct}% Deposit QR`}</div>
                    <div className="text-blue-700 dark:text-blue-400 font-bold">{fmtVnd(calc.depositAmt)}</div>
                    <div>{bankCode} · {bankAcc}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          <button type="button" onClick={handlePrintPdf} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold hover:bg-slate-100">
            <Printer className="w-3.5 h-3.5" />
            <span>{isVi ? 'In / Lưu PDF 1 chạm' : 'Print / Save PDF'}</span>
          </button>
          {onCreateExcelDoc && (
            <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất VinaSheet' : 'Export VinaSheet'}</span>
            </button>
          )}
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildQuotationHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  `Báo giá ${quoteNo} - ${customerName.slice(0, 32)}`,
                  {
                    html: buildQuotationHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'normal',
                    lineSpacing: 1.35,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Báo giá Bán hàng'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo VinaDoc Báo giá' : 'Create Quotation VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. BUSINESS TRIP ORDER & PER-DIEM BUDGET GENERATOR (DECREE 30 · 0đ)
// ============================================================================
export const BusinessTripOrderModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN VINAOFFICE VIỆT NAM');
  const [decisionNo, setDecisionNo] = useState(`26/QĐ-CT-${new Date().getFullYear()}`);
  const [travelers, setTravelers] = useState('Nguyễn Minh Tuấn (Trưởng phòng Kinh doanh)\nLê Hoàng Nam (Chuyên viên Triển khai)');
  const [travelerCount, setTravelerCount] = useState(2);
  const [destination, setDestination] = useState('TP. Đà Nẵng');
  const [purpose, setPurpose] = useState('Khảo sát thực địa, ký kết hợp đồng và bàn giao hệ thống cho Khách hàng Khu vực Miền Trung');
  const [startDate, setStartDate] = useState(() => new Date(Date.now() + 86400000 * 3).toISOString().slice(0, 10));
  const [days, setDays] = useState(3);
  const [nights, setNights] = useState(2);
  const [flightPerPerson, setFlightPerPerson] = useState(3_400_000);
  const [hotelPerNight, setHotelPerNight] = useState(1_200_000);
  const [perDiemPerDay, setPerDiemPerDay] = useState(400_000);
  const [localTransport, setLocalTransport] = useState(1_500_000);
  const [hospitality, setHospitality] = useState(2_000_000);

  const budget = useMemo(() => {
    const people = Math.max(1, travelerCount);
    const flightTotal = people * Math.max(0, flightPerPerson);
    const hotelTotal = people * Math.max(0, nights) * Math.max(0, hotelPerNight);
    const perDiemTotal = people * Math.max(1, days) * Math.max(0, perDiemPerDay);
    const grandTotal = flightTotal + hotelTotal + perDiemTotal + Math.max(0, localTransport) + Math.max(0, hospitality);
    return { people, flightTotal, hotelTotal, perDiemTotal, grandTotal };
  }, [travelerCount, flightPerPerson, nights, hotelPerNight, days, perDiemPerDay, localTransport, hospitality]);

  const buildOrderAndBudgetHtml = () => {
    const today = new Date();
    const dateLine = `ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
    const staffLines = travelers
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((s, i) => `<li>${i + 1}. ${escapeHtml(s)}</li>`)
      .join('');

    return `
      <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">
        <tr>
          <td style="width:45%;text-align:center;vertical-align:top;font-size:11pt;">
            <strong>${escapeHtml(orgName)}</strong><br/>
            <span style="font-size:10.5pt;">Số: ${escapeHtml(decisionNo)}</span>
          </td>
          <td style="width:55%;text-align:center;vertical-align:top;font-size:11pt;">
            <strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>
            <strong><u>Độc lập - Tự do - Hạnh phúc</u></strong><br/>
            <em style="font-size:10pt;">TP. Hồ Chí Minh, ${dateLine}</em>
          </td>
        </tr>
      </table>

      <h2 style="text-align:center;font-size:14pt;margin:12px 0 4px 0;">QUYẾT ĐỊNH</h2>
      <p style="text-align:center;font-weight:700;margin:0 0 14px 0;">Về việc cử cán bộ, nhân viên đi công tác tại ${escapeHtml(destination)}</p>

      <p><strong>GIÁM ĐỐC ${escapeHtml(orgName)}</strong></p>
      <p style="margin:4px 0;">- Căn cứ chức năng, nhiệm vụ và quy chế công tác phí hiện hành của Công ty;</p>
      <p style="margin:4px 0 10px 0;">- Xét yêu cầu công việc thực tế và đề xuất của Bộ phận chuyên môn,</p>

      <h3 style="text-align:center;font-size:12pt;margin:10px 0;">QUYẾT ĐỊNH:</h3>
      <p><strong>Điều 1.</strong> Cử đoàn công tác gồm <strong>${budget.people} nhân sự</strong> có tên sau đi công tác:</p>
      <ul style="margin:4px 0 8px 18px;padding:0;list-style:none;">${staffLines}</ul>
      <p><strong>Điều 2.</strong> Thông tin chuyến công tác:</p>
      <p style="margin:2px 0;">- Địa điểm công tác: <strong>${escapeHtml(destination)}</strong></p>
      <p style="margin:2px 0;">- Thời gian: <strong>${days} ngày ${nights} đêm</strong> (Bắt đầu từ ngày ${escapeHtml(startDate)})</p>
      <p style="margin:2px 0 10px 0;">- Nội dung / Mục đích: ${escapeHtml(purpose)}</p>

      <p><strong>Điều 3. Dự toán kinh phí công tác (tạm ứng &amp; quyết toán theo hóa đơn thực tế):</strong></p>
      <table style="width:100%;border-collapse:collapse;font-size:10.5pt;margin:8px 0 10px 0;">
        <thead>
          <tr style="background:#f1f5f9;">
            <th style="border:1px solid #94a3b8;padding:6px;width:40px;">STT</th>
            <th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Khoản mục chi phí</th>
            <th style="border:1px solid #94a3b8;padding:6px;text-align:left;">Định mức tính</th>
            <th style="border:1px solid #94a3b8;padding:6px;text-align:right;width:130px;">Thành tiền (đ)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">1</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Vé máy bay / Phương tiện khứ hồi</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${budget.people} người × ${fmtVnd(flightPerPerson)}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${budget.flightTotal.toLocaleString('vi-VN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">2</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Phí lưu trú khách sạn</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${budget.people} người × ${nights} đêm × ${fmtVnd(hotelPerNight)}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${budget.hotelTotal.toLocaleString('vi-VN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">3</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Phụ cấp lưu trú / Công tác phí (Per-diem)</td>
            <td style="border:1px solid #94a3b8;padding:6px;">${budget.people} người × ${days} ngày × ${fmtVnd(perDiemPerDay)}</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${budget.perDiemTotal.toLocaleString('vi-VN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">4</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Di chuyển nội tỉnh / Taxi sân bay</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Dự toán trọn gói</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${Math.round(localTransport).toLocaleString('vi-VN')}</td>
          </tr>
          <tr>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:center;">5</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Chi phí tiếp khách / Dự phòng phát sinh</td>
            <td style="border:1px solid #94a3b8;padding:6px;">Quyết toán theo chứng từ</td>
            <td style="border:1px solid #94a3b8;padding:6px;text-align:right;">${Math.round(hospitality).toLocaleString('vi-VN')}</td>
          </tr>
          <tr style="background:#eff6ff;font-weight:700;">
            <td colspan="3" style="border:1px solid #94a3b8;padding:7px;text-align:right;">TỔNG DỰ TOÁN KINH PHÍ CÔNG TÁC:</td>
            <td style="border:1px solid #94a3b8;padding:7px;text-align:right;color:#1d4ed8;">${budget.grandTotal.toLocaleString('vi-VN')} đ</td>
          </tr>
        </tbody>
      </table>
      <p style="font-size:10.5pt;"><strong>Bằng chữ:</strong> <em>${escapeHtml(numberToVietnameseWords(budget.grandTotal))}.</em></p>
      <p><strong>Điều 4.</strong> Phòng Kế toán, Phòng Hành chính Nhân sự và các Ông/Bà có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này.</p>

      <table style="width:100%;border-collapse:collapse;margin-top:18px;font-size:10.5pt;">
        <tr>
          <td style="width:48%;vertical-align:top;"><em>Nơi nhận:</em><br/>- Như Điều 4;<br/>- Lưu: VT, KT.</td>
          <td style="width:52%;text-align:center;vertical-align:top;"><strong>GIÁM ĐỐC</strong><br/><em>(Ký tên, đóng dấu)</em><br/><br/><br/><br/></td>
        </tr>
      </table>
    `;
  };

  const handleExportExcel = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['STT', 'Khoản mục công tác phí', 'Số người', 'Số lượng (ngày/đêm)', 'Đơn giá', 'Thành tiền (đ)'],
      ['1', 'Vé máy bay / Phương tiện khứ hồi', String(budget.people), '1', String(flightPerPerson), String(budget.flightTotal)],
      ['2', 'Khách sạn / Lưu trú', String(budget.people), String(nights), String(hotelPerNight), String(budget.hotelTotal)],
      ['3', 'Phụ cấp công tác phí (Per-diem)', String(budget.people), String(days), String(perDiemPerDay), String(budget.perDiemTotal)],
      ['4', 'Di chuyển nội tỉnh / Taxi', '1', '1', String(localTransport), String(localTransport)],
      ['5', 'Tiếp khách / Phát sinh', '1', '1', String(hospitality), String(hospitality)],
      ['', 'TỔNG CỘNG DỰ TOÁN', '', '', '', String(budget.grandTotal)],
    ];
    onCreateExcelDoc(`Dự toán Công tác ${destination}`, buildExcelSheetPayload('DuToanCongTac', rows), 'Công tác phí');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <Plane className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Dự toán & Quyết định Cử đi Công tác chuẩn NĐ 30 (0đ)' : 'Business Trip Order & Per-Diem Budget (0đ)'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Tính tự động vé, khách sạn, per-diem & sinh trọn bộ Quyết định + Bảng dự toán.' : 'Auto-calculate travel, hotel & per-diem into formal travel order & sheet.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Đơn vị ban hành' : 'Company'}</label>
              <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Số Quyết định' : 'Order No.'}</label>
              <input value={decisionNo} onChange={(e) => setDecisionNo(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Địa điểm công tác' : 'Destination'}</label>
              <input value={destination} onChange={(e) => setDestination(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Ngày khởi hành' : 'Start Date'}</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Số người' : 'Staff'}</label>
                <input type="number" min={1} value={travelerCount} onChange={(e) => setTravelerCount(Number(e.target.value) || 1)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-center" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Số ngày' : 'Days'}</label>
                <input type="number" min={1} value={days} onChange={(e) => setDays(Number(e.target.value) || 1)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-center" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Số đêm' : 'Nights'}</label>
                <input type="number" min={0} value={nights} onChange={(e) => setNights(Number(e.target.value) || 0)} className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-center" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Danh sách đoàn công tác (mỗi người 1 dòng)' : 'Travelers (one per line)'}</label>
              <textarea rows={3} value={travelers} onChange={(e) => setTravelers(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{isVi ? 'Nội dung / Mục đích chuyến đi' : 'Trip Purpose'}</label>
              <textarea rows={3} value={purpose} onChange={(e) => setPurpose(e.target.value)} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
            </div>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-200">
              <Briefcase className="w-4 h-4 text-sky-600" />
              <span>{isVi ? 'Định mức dự toán chi phí công tác (VNĐ)' : 'Budget Allowances (VND)'}</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isVi ? 'Vé khứ hồi / người' : 'Flight / person'}</label>
                <input type="number" step={100000} value={flightPerPerson} onChange={(e) => setFlightPerPerson(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isVi ? 'Khách sạn / đêm' : 'Hotel / night'}</label>
                <input type="number" step={100000} value={hotelPerNight} onChange={(e) => setHotelPerNight(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isVi ? 'Per-diem / ngày' : 'Per-diem / day'}</label>
                <input type="number" step={50000} value={perDiemPerDay} onChange={(e) => setPerDiemPerDay(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isVi ? 'Taxi / Nội tỉnh' : 'Local transit'}</label>
                <input type="number" step={100000} value={localTransport} onChange={(e) => setLocalTransport(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{isVi ? 'Tiếp khách / Dự phòng' : 'Hospitality'}</label>
                <input type="number" step={100000} value={hospitality} onChange={(e) => setHospitality(Number(e.target.value) || 0)} className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs" />
              </div>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] text-slate-600 dark:text-slate-300">
                Vé: <strong>{fmtVnd(budget.flightTotal)}</strong> · Khách sạn: <strong>{fmtVnd(budget.hotelTotal)}</strong> · Per-diem: <strong>{fmtVnd(budget.perDiemTotal)}</strong>
              </div>
              <div className="text-sm font-extrabold text-sky-700 dark:text-sky-400">
                {isVi ? 'Tổng dự toán:' : 'Total:'} {fmtVnd(budget.grandTotal)}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-2">
          {onCreateExcelDoc && (
            <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100">
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất Bảng Dự toán VinaSheet' : 'Export Budget VinaSheet'}</span>
            </button>
          )}
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildOrderAndBudgetHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(
                  `Quyết định Công tác ${destination} (${decisionNo})`,
                  {
                    html: buildOrderAndBudgetHtml(),
                    fontFamily: 'Times New Roman',
                    pageSize: 'A4',
                    orientation: 'portrait',
                    margins: 'vn_official',
                    lineSpacing: 1.4,
                    headerText: '',
                    footerText: '',
                    zoom: 100,
                  },
                  'Quyết định Công tác'
                );
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Tạo Quyết định + Dự toán VinaDoc' : 'Create Travel Order VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
