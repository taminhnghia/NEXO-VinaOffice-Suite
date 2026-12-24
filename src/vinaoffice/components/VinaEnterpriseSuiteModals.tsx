import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  Receipt,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';

function formatVnd(n: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(n || 0));
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtmlToPlain(html: string): string {
  if (!html) return '';
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ============================================================================
// 1. VAT INVOICE XML / PDF SCANNER & TAX RECONCILIATION -> VINASHEET
// ============================================================================
export interface VatInvoiceRow {
  id: string;
  fileName: string;
  sourceKind: 'xml' | 'pdf_image' | 'manual';
  invoiceSymbol: string;
  invoiceNumber: string;
  issueDate: string;
  sellerName: string;
  sellerTaxCode: string;
  buyerName: string;
  buyerTaxCode: string;
  description: string;
  subtotal: number;
  vatRate: number;
  vatAmount: number;
  totalAmount: number;
  notes: string;
}

function parseVietnameseInvoiceXml(xmlText: string, fileName: string): VatInvoiceRow {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');

  const getTag = (names: string[], scope?: Element | Document): string => {
    const root = scope || doc;
    for (const tag of names) {
      const el = root.getElementsByTagName(tag)[0];
      if (el && el.textContent && el.textContent.trim()) {
        return el.textContent.trim();
      }
    }
    return '';
  };

  const nban = doc.getElementsByTagName('NBan')[0];
  const nmua = doc.getElementsByTagName('NMua')[0];
  const khmshdon = getTag(['KHMSHDon']);
  const khhdon = getTag(['KHHDon']);
  const symbol = `${khmshdon}${khhdon}` || getTag(['KHHDon', 'Symbol']);
  const invNum = getTag(['SHDon', 'InvoiceNumber']);
  const rawDate = getTag(['NLap', 'IssueDate']);
  let issueDate = rawDate;
  if (/^\d{4}-\d{2}-\d{2}/.test(rawDate)) {
    const [y, m, d] = rawDate.slice(0, 10).split('-');
    issueDate = `${d}/${m}/${y}`;
  }

  const sellerName = nban ? getTag(['Ten', 'SellerLegalName'], nban) : getTag(['TenNBan']);
  const sellerTaxCode = nban ? getTag(['MST', 'SellerTaxCode'], nban) : getTag(['MSTNBan']);
  const buyerName = nmua ? getTag(['Ten', 'BuyerLegalName'], nmua) : getTag(['TenNMua']);
  const buyerTaxCode = nmua ? getTag(['MST', 'BuyerTaxCode'], nmua) : getTag(['MSTNMua']);

  const itemNames = Array.from(doc.getElementsByTagName('THHDVu'))
    .map((el) => (el.textContent || '').trim())
    .filter(Boolean);
  const description = itemNames.slice(0, 2).join('; ') || 'Hàng hóa / dịch vụ theo hóa đơn điện tử';

  const subtotal = Number(getTag(['TgTCThue', 'ThTien']).replace(/[^\d.-]/g, '')) || 0;
  const vatAmount = Number(getTag(['TgTThue', 'TThue']).replace(/[^\d.-]/g, '')) || 0;
  const totalAmount = Number(getTag(['TgTTTBSo', 'TotalAmount']).replace(/[^\d.-]/g, '')) || subtotal + vatAmount;

  const rawRate = getTag(['TSuat', 'VATRate']).replace('%', '').trim();
  let vatRate = Number(rawRate.replace(/[^\d.]/g, ''));
  if (!vatRate && subtotal > 0 && vatAmount > 0) {
    vatRate = Math.round((vatAmount / subtotal) * 100);
  }

  return {
    id: `vat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    fileName,
    sourceKind: 'xml',
    invoiceSymbol: symbol || '1C26TAA',
    invoiceNumber: invNum || '00000001',
    issueDate: issueDate || new Date().toLocaleDateString('vi-VN'),
    sellerName: sellerName || 'Đơn vị bán (XML)',
    sellerTaxCode,
    buyerName,
    buyerTaxCode,
    description,
    subtotal,
    vatRate: Number.isFinite(vatRate) ? vatRate : 0,
    vatAmount,
    totalAmount,
    notes: '',
  };
}

function auditVatRow(row: VatInvoiceRow, duplicateKeys: Set<string>): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const expectedVat = Math.round((row.subtotal * row.vatRate) / 100);
  const expectedTotal = Math.round(row.subtotal + row.vatAmount);

  if (row.vatRate > 0 && Math.abs(expectedVat - row.vatAmount) > 100) {
    reasons.push(`Lệch thuế VAT (chuẩn ${formatVnd(expectedVat)}đ)`);
  }
  if (Math.abs(expectedTotal - row.totalAmount) > 100) {
    reasons.push(`Lệch tổng cộng (chuẩn ${formatVnd(expectedTotal)}đ)`);
  }
  if (!row.sellerTaxCode || row.sellerTaxCode.replace(/[^0-9]/g, '').length < 10) {
    reasons.push('Thiếu/sai MST bên bán');
  }
  const dupKey = `${row.invoiceSymbol.trim().toUpperCase()}_${row.invoiceNumber.trim()}_${row.sellerTaxCode.trim()}`;
  if (duplicateKeys.has(dupKey)) {
    reasons.push('Trùng số hóa đơn');
  }
  return { ok: reasons.length === 0, reasons };
}

function buildVatExcelPayload(rows: VatInvoiceRow[]): ExcelPayload {
  const cells: Record<string, string> = {};
  const styles: ExcelPayload['sheets'][0]['styles'] = {};

  cells['A1'] = 'BẢNG KÊ HÓA ĐƠN GIÁ TRỊ GIA TĂNG (GTGT) ĐẦU VÀO - VINAOFFICE AI';
  styles['A1'] = { bold: true, fontSize: 13, color: '#0f172a', bg: '#eff6ff' };

  const headers = [
    'STT',
    'Ký hiệu',
    'Số HĐ',
    'Ngày lập',
    'Tên đơn vị bán',
    'MST Bên bán',
    'Nội dung hàng hóa / dịch vụ',
    'Tiền chưa thuế (VNĐ)',
    'Thuế suất (%)',
    'Tiền thuế GTGT (VNĐ)',
    'Tổng thanh toán (VNĐ)',
    'Đối chiếu thuế',
  ];
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L'];
  headers.forEach((h, i) => {
    const key = `${cols[i]}3`;
    cells[key] = h;
    styles[key] = { bold: true, bg: '#1e293b', color: '#ffffff', align: i >= 7 && i <= 10 ? 'right' : 'center' };
  });

  rows.forEach((r, idx) => {
    const rowNum = 4 + idx;
    cells[`A${rowNum}`] = String(idx + 1);
    cells[`B${rowNum}`] = r.invoiceSymbol;
    cells[`C${rowNum}`] = r.invoiceNumber;
    cells[`D${rowNum}`] = r.issueDate;
    cells[`E${rowNum}`] = r.sellerName;
    cells[`F${rowNum}`] = r.sellerTaxCode;
    cells[`G${rowNum}`] = r.description;
    cells[`H${rowNum}`] = String(Math.round(r.subtotal));
    cells[`I${rowNum}`] = String(r.vatRate);
    cells[`J${rowNum}`] = String(Math.round(r.vatAmount));
    cells[`K${rowNum}`] = String(Math.round(r.totalAmount));
    cells[`L${rowNum}`] = `=IF(ABS(H${rowNum}+J${rowNum}-K${rowNum})>100,"Lệch số","Hợp lệ")`;

    styles[`A${rowNum}`] = { align: 'center' };
    styles[`D${rowNum}`] = { align: 'center' };
    styles[`H${rowNum}`] = { format: 'vnd', align: 'right' };
    styles[`I${rowNum}`] = { align: 'center' };
    styles[`J${rowNum}`] = { format: 'vnd', align: 'right' };
    styles[`K${rowNum}`] = { format: 'vnd', align: 'right', bold: true };
    styles[`L${rowNum}`] = { align: 'center', bold: true };
  });

  const lastRow = 3 + rows.length;
  const totalRow = lastRow + 1;
  cells[`E${totalRow}`] = 'TỔNG CỘNG BẢNG KÊ';
  cells[`H${totalRow}`] = rows.length > 0 ? `=SUM(H4:H${lastRow})` : '0';
  cells[`J${totalRow}`] = rows.length > 0 ? `=SUM(J4:J${lastRow})` : '0';
  cells[`K${totalRow}`] = rows.length > 0 ? `=SUM(K4:K${lastRow})` : '0';
  ['E', 'H', 'J', 'K'].forEach((col) => {
    styles[`${col}${totalRow}`] = {
      bold: true,
      bg: '#ecfdf5',
      color: '#065f46',
      format: col === 'E' ? 'general' : 'vnd',
      align: col === 'E' ? 'left' : 'right',
    };
  });

  return {
    activeSheetId: 'sheet_vat_1',
    sheets: [
      {
        id: 'sheet_vat_1',
        name: 'Bảng kê VAT',
        cells,
        styles,
        colWidths: {
          A: 54,
          B: 96,
          C: 96,
          D: 105,
          E: 240,
          F: 125,
          G: 240,
          H: 150,
          I: 95,
          J: 145,
          K: 155,
          L: 120,
        },
        freezeRow1: true,
      },
    ],
    chartConfig: {
      type: 'bar',
      labelCol: 'E',
      valueCol: 'K',
      startRow: 4,
      endRow: Math.max(4, lastRow),
      title: 'Giá trị Hóa đơn GTGT theo Nhà cung cấp',
    },
  };
}

const SAMPLE_VAT_ROWS: VatInvoiceRow[] = [
  {
    id: 'sample_vat_1',
    fileName: 'HD_0001842_FPTTelecom.xml',
    sourceKind: 'xml',
    invoiceSymbol: '1C26TFP',
    invoiceNumber: '00001842',
    issueDate: '05/04/2026',
    sellerName: 'Công ty Cổ phần Viễn thông FPT',
    sellerTaxCode: '0101778163',
    buyerName: 'Công ty TNHH Giải pháp Số Việt Nam',
    buyerTaxCode: '0316894210',
    description: 'Cước kênh thuê riêng Internet Leased Line tháng 04/2026',
    subtotal: 12500000,
    vatRate: 8,
    vatAmount: 1000000,
    totalAmount: 13500000,
    notes: '',
  },
  {
    id: 'sample_vat_2',
    fileName: 'HD_0004910_ThienLong.pdf',
    sourceKind: 'pdf_image',
    invoiceSymbol: '1C26TTL',
    invoiceNumber: '00004910',
    issueDate: '09/04/2026',
    sellerName: 'Công ty TNHH MTV Thương mại Dịch vụ Thiên Long',
    sellerTaxCode: '0301464830',
    buyerName: 'Công ty TNHH Giải pháp Số Việt Nam',
    buyerTaxCode: '0316894210',
    description: 'Giấy in A4 Double A & Văn phòng phẩm Quý 2',
    subtotal: 8400000,
    vatRate: 10,
    vatAmount: 840000,
    totalAmount: 9240000,
    notes: '',
  },
  {
    id: 'sample_vat_3',
    fileName: 'HD_0000319_BaoTriDienMay.pdf',
    sourceKind: 'pdf_image',
    invoiceSymbol: '1K26TBT',
    invoiceNumber: '00000319',
    issueDate: '12/04/2026',
    sellerName: 'Công ty TNHH Kỹ thuật Cơ điện Miền Nam',
    sellerTaxCode: '0315229184',
    buyerName: 'Công ty TNHH Giải pháp Số Việt Nam',
    buyerTaxCode: '0316894210',
    description: 'Bảo trì hệ thống điều hòa trung tâm văn phòng',
    subtotal: 15000000,
    vatRate: 8,
    vatAmount: 1500000,
    totalAmount: 16500000,
    notes: 'Kiểm tra lại thuế suất 8% hay 10%',
  },
];

export const VatInvoiceLedgerModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onExportToVinaSheet: (title: string, payload: ExcelPayload) => void;
}> = ({ lang, onClose, onExportToVinaSheet }) => {
  const isVi = lang === 'vi';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rows, setRows] = useState<VatInvoiceRow[]>(SAMPLE_VAT_ROWS);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sheetTitle, setSheetTitle] = useState(
    isVi ? 'Bảng kê Hóa đơn GTGT Tháng 04-2026' : 'VAT Invoice Ledger April 2026'
  );

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    rows.forEach((r) => {
      const k = `${r.invoiceSymbol.trim().toUpperCase()}_${r.invoiceNumber.trim()}_${r.sellerTaxCode.trim()}`;
      counts.set(k, (counts.get(k) || 0) + 1);
    });
    const dups = new Set<string>();
    counts.forEach((v, k) => {
      if (v > 1 && k !== '__') dups.add(k);
    });
    return dups;
  }, [rows]);

  const totals = useMemo(() => {
    let subtotal = 0;
    let vatAmount = 0;
    let totalAmount = 0;
    let flaggedCount = 0;
    rows.forEach((r) => {
      subtotal += Number(r.subtotal) || 0;
      vatAmount += Number(r.vatAmount) || 0;
      totalAmount += Number(r.totalAmount) || 0;
      if (!auditVatRow(r, duplicateKeys).ok) flaggedCount += 1;
    });
    return { subtotal, vatAmount, totalAmount, flaggedCount };
  }, [rows, duplicateKeys]);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);
    setScanning(true);
    const files = Array.from(fileList);
    const added: VatInvoiceRow[] = [];

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setScanProgress(
          isVi
            ? `Đang xử lý (${i + 1}/${files.length}): ${file.name}`
            : `Processing (${i + 1}/${files.length}): ${file.name}`
        );

        if (file.name.toLowerCase().endsWith('.xml') || file.type.includes('xml')) {
          const text = await file.text();
          added.push(parseVietnameseInvoiceXml(text, file.name));
        } else {
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Không thể đọc tệp'));
            reader.readAsDataURL(file);
          });
          const res = await memberAuthFetch('/api/ai/vat-invoice-scan', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              fileBase64: base64,
              mimeType: file.type || 'application/pdf',
              fileName: file.name,
              language: lang,
            }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || `Lỗi quét ${file.name}`);
          }
          const inv = data.invoice;
          added.push({
            id: `vat_${Date.now()}_${i}`,
            fileName: file.name,
            sourceKind: 'pdf_image',
            invoiceSymbol: inv.invoiceSymbol || '',
            invoiceNumber: inv.invoiceNumber || '',
            issueDate: inv.issueDate || '',
            sellerName: inv.sellerName || '',
            sellerTaxCode: inv.sellerTaxCode || '',
            buyerName: inv.buyerName || '',
            buyerTaxCode: inv.buyerTaxCode || '',
            description: inv.description || '',
            subtotal: Number(inv.subtotal) || 0,
            vatRate: Number(inv.vatRate) || 0,
            vatAmount: Number(inv.vatAmount) || 0,
            totalAmount: Number(inv.totalAmount) || 0,
            notes: inv.notes || '',
          });
        }
      }
      if (added.length > 0) {
        setRows((prev) => [...added, ...prev]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể quét hóa đơn.');
    } finally {
      setScanning(false);
      setScanProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const updateRow = (id: string, patch: Partial<VatInvoiceRow>) => {
    setRows((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const autoFixMath = (id: string) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const vatAmount = Math.round((r.subtotal * r.vatRate) / 100);
        return { ...r, vatAmount, totalAmount: Math.round(r.subtotal + vatAmount) };
      })
    );
  };

  const handleExport = () => {
    const payload = buildVatExcelPayload(rows);
    onExportToVinaSheet(sheetTitle.trim() || 'Bảng kê Hóa đơn GTGT', payload);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Quét Hóa đơn VAT (XML / PDF / Ảnh) vào VinaSheet'
                  : 'Batch VAT Invoice Scanner (XML / PDF / Image) to VinaSheet'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Bóc tách MST, tiền hàng, thuế GTGT chuẩn Thông tư 78 & tự động đối chiếu sai lệch bảng kê.'
                  : 'Extract Tax IDs, subtotals & VAT amounts with automatic discrepancy auditing.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Upload Bar + Summary KPIs */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div
              onClick={() => !scanning && fileInputRef.current?.click()}
              className="lg:col-span-5 border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 rounded-xl p-4 flex items-center gap-3.5 cursor-pointer bg-slate-50/70 dark:bg-slate-800/40 transition-colors"
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xml,.pdf,image/png,image/jpeg,image/webp"
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
              <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                {scanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Upload className="w-5 h-5" />}
              </div>
              <div className="min-w-0">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">
                  {scanning
                    ? scanProgress
                    : isVi
                      ? 'Chọn hoặc kéo thả nhiều hóa đơn XML, PDF, Ảnh'
                      : 'Upload multiple XML, PDF or image VAT invoices'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isVi
                    ? 'File XML Thông tư 78 đọc tức thì 0.1 giây · File PDF/ảnh bóc tách bằng AI.'
                    : 'XML e-invoices parse instantaneously · PDF/images extracted via AI.'}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isVi ? 'Tiền chưa thuế' : 'Subtotal'}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-slate-900 dark:text-white mt-1">
                  {formatVnd(totals.subtotal)}đ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isVi ? 'Tổng thuế GTGT' : 'Total VAT'}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-1">
                  {formatVnd(totals.vatAmount)}đ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isVi ? 'Tổng thanh toán' : 'Grand Total'}
                </div>
                <div className="text-sm font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
                  {formatVnd(totals.totalAmount)}đ
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isVi ? 'Cảnh báo lệch thuế' : 'Audit Flags'}
                </div>
                <div
                  className={`text-sm font-bold font-mono tabular-nums mt-1 ${
                    totals.flaggedCount > 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {totals.flaggedCount} / {rows.length} {isVi ? 'HĐ' : 'inv'}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Action Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setRows((prev) => [
                    ...prev,
                    {
                      id: `vat_man_${Date.now()}`,
                      fileName: 'Nhập thủ công',
                      sourceKind: 'manual',
                      invoiceSymbol: '1C26TAA',
                      invoiceNumber: String(Math.floor(100000 + Math.random() * 899999)),
                      issueDate: new Date().toLocaleDateString('vi-VN'),
                      sellerName: 'Nhà cung cấp mới',
                      sellerTaxCode: '0100123456',
                      buyerName: '',
                      buyerTaxCode: '',
                      description: 'Dịch vụ văn phòng',
                      subtotal: 5000000,
                      vatRate: 8,
                      vatAmount: 400000,
                      totalAmount: 5400000,
                      notes: '',
                    },
                  ])
                }
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                {isVi ? 'Thêm dòng' : 'Add Row'}
              </button>
              <button
                type="button"
                onClick={() => setRows(SAMPLE_VAT_ROWS)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
              >
                {isVi ? 'Nạp lại 3 hóa đơn mẫu' : 'Load 3 Sample Invoices'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-xs text-slate-500 dark:text-slate-400">
                {isVi ? 'Tên file VinaSheet:' : 'VinaSheet Title:'}
              </label>
              <input
                type="text"
                value={sheetTitle}
                onChange={(e) => setSheetTitle(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white w-60"
              />
            </div>
          </div>

          {/* Invoice Audit Table */}
          <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse min-w-[920px]">
              <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="py-2.5 px-3 font-semibold">{isVi ? 'Ký hiệu / Số HĐ' : 'Invoice No.'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isVi ? 'Ngày lập' : 'Date'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isVi ? 'Đơn vị bán & MST' : 'Seller & Tax ID'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isVi ? 'Tiền hàng' : 'Subtotal'}</th>
                  <th className="py-2.5 px-2 font-semibold text-center">VAT %</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isVi ? 'Tiền thuế' : 'VAT'}</th>
                  <th className="py-2.5 px-3 font-semibold text-right">{isVi ? 'Tổng cộng' : 'Total'}</th>
                  <th className="py-2.5 px-3 font-semibold">{isVi ? 'Đối chiếu thuế' : 'Audit Status'}</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {rows.map((r) => {
                  const audit = auditVatRow(r, duplicateKeys);
                  return (
                    <tr
                      key={r.id}
                      className={
                        audit.ok
                          ? 'hover:bg-slate-50/70 dark:hover:bg-slate-800/40'
                          : 'bg-rose-50/40 dark:bg-rose-950/20 hover:bg-rose-50/70'
                      }
                    >
                      <td className="py-2.5 px-3 align-top">
                        <input
                          value={r.invoiceSymbol}
                          onChange={(e) => updateRow(r.id, { invoiceSymbol: e.target.value })}
                          className="w-24 font-mono font-semibold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-500 outline-none block"
                        />
                        <input
                          value={r.invoiceNumber}
                          onChange={(e) => updateRow(r.id, { invoiceNumber: e.target.value })}
                          className="w-24 font-mono text-[11px] text-slate-500 dark:text-slate-400 bg-transparent border-b border-transparent focus:border-blue-500 outline-none block"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        <input
                          value={r.issueDate}
                          onChange={(e) => updateRow(r.id, { issueDate: e.target.value })}
                          className="w-22 font-mono tabular-nums text-slate-700 dark:text-slate-300 bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top max-w-[230px]">
                        <input
                          value={r.sellerName}
                          onChange={(e) => updateRow(r.id, { sellerName: e.target.value })}
                          className="w-full font-semibold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-500 outline-none truncate"
                        />
                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>MST:</span>
                          <input
                            value={r.sellerTaxCode}
                            onChange={(e) => updateRow(r.id, { sellerTaxCode: e.target.value })}
                            className="w-28 font-mono tabular-nums bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                          />
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top text-right">
                        <input
                          type="number"
                          value={r.subtotal}
                          onChange={(e) => updateRow(r.id, { subtotal: Number(e.target.value) || 0 })}
                          className="w-26 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-2 align-top text-center">
                        <input
                          type="number"
                          value={r.vatRate}
                          onChange={(e) => updateRow(r.id, { vatRate: Number(e.target.value) || 0 })}
                          className="w-12 text-center font-mono tabular-nums text-slate-800 dark:text-slate-200 bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top text-right">
                        <input
                          type="number"
                          value={r.vatAmount}
                          onChange={(e) => updateRow(r.id, { vatAmount: Number(e.target.value) || 0 })}
                          className="w-24 text-right font-mono tabular-nums text-blue-700 dark:text-blue-400 bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top text-right">
                        <input
                          type="number"
                          value={r.totalAmount}
                          onChange={(e) => updateRow(r.id, { totalAmount: Number(e.target.value) || 0 })}
                          className="w-26 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-500 outline-none"
                        />
                      </td>
                      <td className="py-2.5 px-3 align-top">
                        {audit.ok ? (
                          <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>{isVi ? 'Khớp chuẩn' : 'Valid'}</span>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <div className="flex items-start gap-1 text-rose-700 dark:text-rose-400 font-semibold">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span className="leading-snug">{audit.reasons.join(' · ')}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => autoFixMath(r.id)}
                              className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                            >
                              {isVi ? 'Tính lại thuế theo %' : 'Recalculate VAT'}
                            </button>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-2 align-top">
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((item) => item.id !== r.id))}
                          className="p-1 text-slate-400 hover:text-rose-600 rounded"
                          title={isVi ? 'Xóa dòng' : 'Remove'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      {isVi
                        ? 'Chưa có hóa đơn nào. Hãy kéo thả tệp XML/PDF hoặc bấm "Nạp lại 3 hóa đơn mẫu".'
                        : 'No invoices yet. Upload XML/PDF files or load sample invoices.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi
              ? `Tổng ${rows.length} hóa đơn · Xuất sang VinaSheet kèm sẵn công thức SUM & hàm IF kiểm tra lệch thuế.`
              : `${rows.length} invoices ready · Exports to VinaSheet with live SUM & IF audit formulas.`}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800"
            >
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              disabled={rows.length === 0}
              onClick={handleExport}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              {isVi ? 'Xuất Bảng kê Thuế ra VinaSheet' : 'Export Tax Ledger to VinaSheet'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. VIETNAMESE LEGAL CONTRACT RISK AUDITOR
// ============================================================================
interface LegalAuditFinding {
  clauseTitle: string;
  severity: 'high' | 'medium' | 'low';
  legalBasis: string;
  excerpt: string;
  issue: string;
  safeRewrite: string;
}

interface LegalAuditResult {
  overallRiskLevel: 'high' | 'medium' | 'low';
  executiveSummary: string;
  missingClauses: string[];
  findings: LegalAuditFinding[];
}

const SAMPLE_RISKY_CONTRACT = `HỢP ĐỒNG CUNG CẤP DỊCH VỤ PHẦN MỀM SỐ 24/2026/HĐDV

BÊN A (Bên sử dụng dịch vụ): Công ty TNHH Thương mại Minh Phát - Đại diện: Ông Nguyễn Văn An (Trưởng phòng Hành chính ký thay).
BÊN B (Bên cung cấp): Công ty Cổ phần Công nghệ Á Châu.

Điều 1. Phạm vi dịch vụ và Giá trị
Bên B triển khai hệ thống quản lý bán hàng cho Bên A với tổng giá trị trọn gói 320.000.000 VNĐ (chưa bao gồm VAT).

Điều 2. Thanh toán
Bên A thanh toán 100% giá trị hợp đồng trong vòng 02 ngày kể từ ngày ký hợp đồng, trước khi nghiệm thu bàn giao. Nếu chậm thanh toán, Bên A chịu phạt vi phạm 15% tổng giá trị hợp đồng và lãi phạt 1%/ngày.

Điều 3. Nghiệm thu & Bàn giao
Sản phẩm mặc nhiên được coi là đã nghiệm thu hoàn thành sau 24 giờ kể từ khi Bên B gửi email thông báo, bất kể Bên A đã kiểm thử hay chưa.

Điều 4. Chấm dứt hợp đồng
Bên B có quyền đơn phương chấm dứt hợp đồng bất cứ lúc nào mà không cần báo trước và không hoàn trả khoản tiền đã nhận. Bên A chịu toàn bộ trách nhiệm bồi thường mọi thiệt hại phát sinh không giới hạn.`;

export const LegalContractAuditorModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  initialTitle?: string;
  initialContent?: string;
  onClose: () => void;
  onInsertClauseHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({ lang, docs, initialTitle, initialContent, onClose, onInsertClauseHtml, onCreateWordDoc }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => docs.filter((d) => d.type === 'word'), [docs]);

  const [selectedDocId, setSelectedDocId] = useState<string>('');
  const [title, setTitle] = useState<string>(initialTitle || (isVi ? 'Hợp đồng Dịch vụ Phần mềm 24/2026' : 'Software Service Contract'));
  const [content, setContent] = useState<string>(initialContent?.trim() || SAMPLE_RISKY_CONTRACT);
  const [contractType, setContractType] = useState<string>('service');
  const [partyRole, setPartyRole] = useState<string>('buyer');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audit, setAudit] = useState<LegalAuditResult | null>(null);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleSelectDoc = (docId: string) => {
    setSelectedDocId(docId);
    const found = wordDocs.find((d) => d.id === docId);
    if (found) {
      setTitle(found.title);
      const wp = found.payload as WordPayload;
      setContent(stripHtmlToPlain(wp.html || ''));
    }
  };

  const handleRunAudit = async () => {
    if (!content.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await memberAuthFetch('/api/ai/legal-contract-audit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content, contractType, partyRole, language: lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Lỗi thẩm định hợp đồng');
      setAudit(data.audit);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể phân tích hợp đồng lúc này.');
    } finally {
      setLoading(false);
    }
  };

  const handleExportReport = () => {
    if (!audit || !onCreateWordDoc) return;
    const rowsHtml = audit.findings
      .map(
        (f, i) => `
      <tr>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;font-weight:bold;">${i + 1}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;"><strong>${escapeHtml(f.clauseTitle)}</strong><br/><span style="color:#64748b;font-size:12px;">${escapeHtml(f.legalBasis)}</span></td>
        <td style="padding:8px;border:1px solid #cbd5e1;font-weight:bold;color:${f.severity === 'high' ? '#b91c1c' : f.severity === 'medium' ? '#b45309' : '#047857'};">${f.severity === 'high' ? 'Rủi ro CAO' : f.severity === 'medium' ? 'Trung bình' : 'Thấp'}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;">${escapeHtml(f.issue)}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;background:#f0fdf4;">${escapeHtml(f.safeRewrite)}</td>
      </tr>`
      )
      .join('');

    const html = `
      <h1 style="text-align:center;color:#0f172a;">BÁO CÁO THẨM ĐỊNH RỦI RO PHÁP LÝ HỢP ĐỒNG</h1>
      <p style="text-align:center;color:#475569;">Tài liệu thẩm định: <strong>${escapeHtml(title)}</strong> · Ngày lập: ${new Date().toLocaleDateString('vi-VN')}</p>
      <h2>1. Kết luận tổng quan</h2>
      <p>${escapeHtml(audit.executiveSummary)}</p>
      <h2>2. Các điều khoản quan trọng đang thiếu</h2>
      <ul>${audit.missingClauses.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>
      <h2>3. Chi tiết rà soát & Đề xuất câu chữ sửa đổi an toàn</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="background:#1e293b;color:#ffffff;">
            <th style="padding:8px;border:1px solid #334155;">STT</th>
            <th style="padding:8px;border:1px solid #334155;">Điều khoản & Căn cứ luật</th>
            <th style="padding:8px;border:1px solid #334155;">Mức độ</th>
            <th style="padding:8px;border:1px solid #334155;">Phân tích rủi ro</th>
            <th style="padding:8px;border:1px solid #334155;">Đề xuất sửa an toàn</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    `;

    onCreateWordDoc(`Thẩm định Pháp lý - ${title}`, {
      html,
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      margins: 'vn_official',
      zoom: 100,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Trợ lý Pháp lý & Kiểm tra Rủi ro Hợp đồng Việt Nam'
                  : 'Vietnamese Legal Contract Risk Auditor'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Rà soát theo Bộ luật Dân sự 2015, Luật Thương mại 2005 & Bộ luật Lao động 2019 — gợi ý câu chữ sửa an toàn.'
                  : 'Audit clauses against Vietnam Civil Code 2015, Commercial Law 2005 & Labor Code 2019.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body 2-column split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Left Input */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-col gap-3 overflow-y-auto">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? 'Chọn từ VinaDoc có sẵn (tuỳ chọn)' : 'Pick existing VinaDoc (optional)'}
              </label>
              <select
                value={selectedDocId}
                onChange={(e) => handleSelectDoc(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="">{isVi ? '— Nhập hoặc dùng hợp đồng mẫu —' : '— Paste or use sample contract —'}</option>
                {wordDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Loại hợp đồng' : 'Contract Type'}
                </label>
                <select
                  value={contractType}
                  onChange={(e) => setContractType(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                >
                  <option value="service">{isVi ? 'Hợp đồng Dịch vụ' : 'Service Agreement'}</option>
                  <option value="sales">{isVi ? 'Mua bán Hàng hóa' : 'Goods Purchase'}</option>
                  <option value="labor">{isVi ? 'Hợp đồng Lao động' : 'Labor Contract'}</option>
                  <option value="lease">{isVi ? 'Thuê Văn phòng / Mặt bằng' : 'Lease Agreement'}</option>
                  <option value="nda">{isVi ? 'Thỏa thuận Bảo mật (NDA)' : 'NDA'}</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Bảo vệ quyền lợi bên' : 'Protect Party Role'}
                </label>
                <select
                  value={partyRole}
                  onChange={(e) => setPartyRole(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                >
                  <option value="buyer">{isVi ? 'Bên Mua / Khách hàng (Bên A)' : 'Buyer / Client (Party A)'}</option>
                  <option value="seller">{isVi ? 'Bên Bán / Nhà cung cấp (Bên B)' : 'Seller / Vendor (Party B)'}</option>
                  <option value="employer">{isVi ? 'Người sử dụng lao động' : 'Employer'}</option>
                  <option value="employee">{isVi ? 'Người lao động' : 'Employee'}</option>
                </select>
              </div>
            </div>

            <div className="flex-1 flex flex-col gap-1.5 min-h-[220px]">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Nội dung hợp đồng cần kiểm tra' : 'Contract Text to Audit'}
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setTitle('Hợp đồng Dịch vụ Phần mềm 24/2026');
                    setContent(SAMPLE_RISKY_CONTRACT);
                  }}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isVi ? 'Nạp mẫu có bẫy pháp lý' : 'Load Risky Sample'}
                </button>
              </div>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                rows={12}
                placeholder={isVi ? 'Dán toàn văn hoặc các điều khoản hợp đồng vào đây...' : 'Paste contract clauses here...'}
                className="flex-1 w-full p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs text-slate-900 dark:text-slate-100 leading-relaxed resize-none focus:outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              disabled={loading || !content.trim()}
              onClick={handleRunAudit}
              className="w-full py-2.5 px-4 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldAlert className="w-4 h-4" />}
              {loading
                ? isVi
                  ? 'Đang rà soát theo Luật Việt Nam...'
                  : 'Auditing against Vietnam Law...'
                : isVi
                  ? 'Thẩm định Rủi ro Pháp lý ngay'
                  : 'Run Legal Risk Audit'}
            </button>
          </div>

          {/* Right Audit Findings */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {!audit && !loading && (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3">
                  <Scale className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Sẵn sàng rà soát rủi ro hợp đồng' : 'Ready to audit your contract'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mt-1 leading-relaxed">
                  {isVi
                    ? 'Hệ thống kiểm tra trần phạt vi phạm 8% (Luật Thương mại), thẩm quyền ký, điều khoản nghiệm thu, bất khả kháng và soạn sẵn câu chữ sửa an toàn.'
                    : 'Checks penalty caps (8% Commercial Law), signing authority, acceptance terms, force majeure & drafts safe rewrites.'}
                </p>
              </div>
            )}

            {loading && (
              <div className="space-y-3 py-6">
                {[1, 2, 3].map((k) => (
                  <div
                    key={k}
                    className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/70 animate-pulse"
                  />
                ))}
              </div>
            )}

            {audit && !loading && (
              <>
                {/* Executive Summary Banner */}
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {audit.overallRiskLevel === 'high' ? (
                        <ShieldAlert className="w-4 h-4 text-rose-600" />
                      ) : audit.overallRiskLevel === 'medium' ? (
                        <AlertTriangle className="w-4 h-4 text-amber-600" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-emerald-600" />
                      )}
                      <span
                        className={`text-xs font-bold ${
                          audit.overallRiskLevel === 'high'
                            ? 'text-rose-700 dark:text-rose-400'
                            : audit.overallRiskLevel === 'medium'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {audit.overallRiskLevel === 'high'
                          ? isVi
                            ? 'Mức độ rủi ro: CAO — Cần sửa trước khi ký'
                            : 'Overall Risk: HIGH — Revise Before Signing'
                          : audit.overallRiskLevel === 'medium'
                            ? isVi
                              ? 'Mức độ rủi ro: TRUNG BÌNH — Nên bổ sung điều khoản bảo vệ'
                              : 'Overall Risk: MEDIUM — Add Protective Clauses'
                            : isVi
                              ? 'Mức độ rủi ro: THẤP — Tương đối an toàn'
                              : 'Overall Risk: LOW'}
                      </span>
                    </div>
                    {onCreateWordDoc && (
                      <button
                        type="button"
                        onClick={handleExportReport}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {isVi ? 'Xuất Báo cáo ra VinaDoc' : 'Export Memo to VinaDoc'}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {audit.executiveSummary}
                  </p>
                  {audit.missingClauses.length > 0 && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                        {isVi ? 'Điều khoản quan trọng đang thiếu:' : 'Missing Protective Clauses:'}
                      </div>
                      <div className="text-xs text-slate-700 dark:text-slate-300">
                        {audit.missingClauses.join(' · ')}
                      </div>
                    </div>
                  )}
                </div>

                {/* Findings */}
                <div className="space-y-3">
                  {audit.findings.map((f, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-bold text-xs text-slate-900 dark:text-white">
                          {idx + 1}. {f.clauseTitle}
                        </div>
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>{f.legalBasis}</span>
                          <span>·</span>
                          <span
                            className={`font-bold ${
                              f.severity === 'high'
                                ? 'text-rose-600 dark:text-rose-400'
                                : f.severity === 'medium'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {f.severity === 'high'
                              ? isVi
                                ? 'Rủi ro cao'
                                : 'High Risk'
                              : f.severity === 'medium'
                                ? isVi
                                  ? 'Trung bình'
                                  : 'Medium'
                                : isVi
                                  ? 'Thấp'
                                  : 'Low'}
                          </span>
                        </div>
                      </div>

                      {f.excerpt && (
                        <div className="text-[11px] text-rose-800 dark:text-rose-300 bg-rose-50/70 dark:bg-rose-950/30 rounded-lg px-3 py-2">
                          <span className="font-semibold">{isVi ? 'Đoạn rủi ro: ' : 'Flagged text: '}</span>
                          {f.excerpt}
                        </div>
                      )}

                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{f.issue}</p>

                      <div className="bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 rounded-lg p-3 space-y-2">
                        <div className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                          {isVi ? 'Đề xuất câu chữ sửa an toàn:' : 'Recommended Safe Clause:'}
                        </div>
                        <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed">{f.safeRewrite}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(f.safeRewrite);
                              setCopiedIdx(idx);
                              setTimeout(() => setCopiedIdx(null), 1800);
                            }}
                            className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                          >
                            {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                            {copiedIdx === idx ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Chép điều khoản' : 'Copy'}
                          </button>
                          {onInsertClauseHtml && (
                            <button
                              type="button"
                              onClick={() => {
                                onInsertClauseHtml(
                                  `<p><strong>${escapeHtml(f.clauseTitle)} (Đã hiệu chỉnh pháp lý):</strong> ${escapeHtml(f.safeRewrite)}</p>`
                                );
                              }}
                              className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold flex items-center gap-1"
                            >
                              <FileCheck2 className="w-3 h-3" />
                              {isVi ? 'Chèn vào VinaDoc' : 'Insert into VinaDoc'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
