import React, { useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  Award,
  Download,
  FileSpreadsheet,
  FileText,
  Loader2,
  Plus,
  RotateCw,
  Scale,
  Scissors,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, CellStyle, ExcelPayload, WordPayload } from '../types';

function escapeHtml(s: string): string {
  return (s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripDiacriticsAscii(input: string): string {
  return (input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function fmtVnd(n: number): string {
  return `${Math.round(n || 0).toLocaleString('vi-VN')} đ`;
}

function buildExcelMatrix(sheetName: string, rows: string[][]): ExcelPayload {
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
        name: sheetName.slice(0, 28) || 'SoSanhBaoGia',
        colCount: Math.max(8, (rows[0]?.length || 6) + 2),
        cells,
        styles,
        colWidths: { A: 200, B: 150, C: 110, D: 160, E: 110, F: 110, G: 110, H: 150 },
        rowHeights: {},
        freezeRow1: true,
      },
    ],
  };
}

// ============================================================================
// 3. 3-VENDOR QUOTE MATRIX & WEIGHTED SCORING (0đ ON-DEVICE)
// ============================================================================
interface VendorQuoteRow {
  id: string;
  name: string;
  subtotal: number;
  vatPct: number;
  deliveryDays: number;
  warrantyMonths: number;
  qualityScore: number; // 1-10
  paymentTerms: string;
}

export const VendorQuoteCompareModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc?: (title: string, payload: ExcelPayload, folder?: string) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [packageTitle, setPackageTitle] = useState('Mua sắm 10 bộ Máy tính xách tay văn phòng & Bản quyền phần mềm');
  const [requesterDept, setRequesterDept] = useState('Phòng Hành chính - CNTT');
  const [vendors, setVendors] = useState<VendorQuoteRow[]>([
    {
      id: 'v1',
      name: 'Công ty TNHH Công nghệ Minh Anh',
      subtotal: 185_000_000,
      vatPct: 8,
      deliveryDays: 5,
      warrantyMonths: 24,
      qualityScore: 9,
      paymentTerms: 'Tạm ứng 30%, 70% sau nghiệm thu',
    },
    {
      id: 'v2',
      name: 'Công ty CP Giải pháp Số Hoàng Hà',
      subtotal: 178_000_000,
      vatPct: 10,
      deliveryDays: 7,
      warrantyMonths: 12,
      qualityScore: 8,
      paymentTerms: 'Thanh toán 100% trong 15 ngày',
    },
    {
      id: 'v3',
      name: 'Công ty TNHH Thương mại Tân Tiến',
      subtotal: 196_000_000,
      vatPct: 8,
      deliveryDays: 3,
      warrantyMonths: 24,
      qualityScore: 8.5,
      paymentTerms: 'Thanh toán sau giao hàng 7 ngày',
    },
  ]);

  const ranked = useMemo(() => {
    const totals = vendors.map((v) => v.subtotal * (1 + v.vatPct / 100));
    const minTotal = Math.min(...totals.filter((x) => x > 0), 1);
    const maxTotal = Math.max(...totals, 1);
    const minDays = Math.min(...vendors.map((v) => Math.max(1, v.deliveryDays)), 1);
    const maxWarranty = Math.max(...vendors.map((v) => Math.max(1, v.warrantyMonths)), 1);

    const scored = vendors.map((v) => {
      const total = v.subtotal * (1 + v.vatPct / 100);
      const priceScore = total > 0 ? Math.min(100, (minTotal / total) * 100) : 0;
      const speedScore = Math.min(100, (minDays / Math.max(1, v.deliveryDays)) * 100);
      const warrantyScore = Math.min(100, (v.warrantyMonths / maxWarranty) * 100);
      const qualityPct = Math.min(100, Math.max(0, v.qualityScore * 10));
      const weighted = Math.round(priceScore * 0.5 + speedScore * 0.2 + warrantyScore * 0.15 + qualityPct * 0.15);
      return {
        ...v,
        vatAmount: v.subtotal * (v.vatPct / 100),
        total,
        weighted,
        isBestPrice: total === minTotal,
        savingVsHighest: Math.max(0, maxTotal - total),
      };
    });
    const bestScore = Math.max(...scored.map((s) => s.weighted), 0);
    return scored.map((s) => ({ ...s, isRecommended: s.weighted === bestScore }));
  }, [vendors]);

  const recommended = ranked.find((r) => r.isRecommended) || ranked[0];

  const updateVendor = (id: string, patch: Partial<VendorQuoteRow>) => {
    setVendors((prev) => prev.map((v) => (v.id === id ? { ...v, ...patch } : v)));
  };

  const addVendor = () => {
    if (vendors.length >= 5) return;
    setVendors((prev) => [
      ...prev,
      {
        id: `v_${Date.now()}`,
        name: `Nhà cung cấp #${prev.length + 1}`,
        subtotal: 180_000_000,
        vatPct: 8,
        deliveryDays: 5,
        warrantyMonths: 12,
        qualityScore: 8,
        paymentTerms: 'Thanh toán sau nghiệm thu',
      },
    ]);
  };

  const buildComparisonTableHtml = () => {
    const rowsHtml = ranked
      .map(
        (v, idx) => `<tr style="${v.isRecommended ? 'background:#ecfdf5;font-weight:600;' : ''}">
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${escapeHtml(v.name)}${v.isRecommended ? ' ★' : ''}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;">${fmtVnd(v.subtotal)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${v.vatPct}%</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:right;font-weight:700;">${fmtVnd(v.total)}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${v.deliveryDays} ngày</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${v.warrantyMonths} tháng</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;font-weight:700;">${v.weighted}/100</td>
        </tr>`
      )
      .join('');

    return `<table style="width:100%;border-collapse:collapse;font-size:11.5pt;margin:10px 0;">
      <thead>
        <tr style="background:#f1f5f9;">
          <th style="border:1px solid #cbd5e1;padding:6px;">STT</th>
          <th style="border:1px solid #cbd5e1;padding:6px;text-align:left;">Nhà cung cấp</th>
          <th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Giá trước VAT</th>
          <th style="border:1px solid #cbd5e1;padding:6px;">VAT</th>
          <th style="border:1px solid #cbd5e1;padding:6px;text-align:right;">Tổng cộng (có VAT)</th>
          <th style="border:1px solid #cbd5e1;padding:6px;">Giao hàng</th>
          <th style="border:1px solid #cbd5e1;padding:6px;">Bảo hành</th>
          <th style="border:1px solid #cbd5e1;padding:6px;">Điểm tổng hợp</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>`;
  };

  const buildProposalWordPayload = (): WordPayload => {
    const today = new Date();
    const dateStr = `ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
    const html = `
      <table style="width:100%;border:none;margin-bottom:12px;">
        <tr>
          <td style="width:45%;text-align:center;vertical-align:top;border:none;">
            <p style="margin:0;font-weight:700;">${escapeHtml(requesterDept.toUpperCase())}</p>
            <p style="margin:4px 0 0 0;font-size:11pt;">Số: ...../${today.getFullYear()}/TTr-MS</p>
          </td>
          <td style="width:55%;text-align:center;vertical-align:top;border:none;">
            <p style="margin:0;font-weight:700;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
            <p style="margin:2px 0;font-weight:700;text-decoration:underline;">Độc lập - Tự do - Hạnh phúc</p>
            <p style="margin:6px 0 0 0;font-style:italic;font-size:11pt;">TP. Hồ Chí Minh, ${dateStr}</p>
          </td>
        </tr>
      </table>
      <h2 style="text-align:center;margin:14px 0 6px 0;">TỜ TRÌNH PHÊ DUYỆT LỰA CHỌN NHÀ CUNG CẤP</h2>
      <p style="text-align:center;font-style:italic;margin-bottom:14px;">V/v: ${escapeHtml(packageTitle)}</p>
      <p><strong>Kính gửi:</strong> Ban Giám đốc Công ty</p>
      <p>Căn cứ nhu cầu thực tế và kế hoạch ngân sách đã được duyệt, ${escapeHtml(requesterDept)} đã tiến hành lấy báo giá từ ${vendors.length} nhà cung cấp độc lập và chấm điểm theo tiêu chí trọng số (Giá 50% · Tiến độ giao hàng 20% · Bảo hành 15% · Chất lượng 15%):</p>
      ${buildComparisonTableHtml()}
      <p><strong>Đề xuất lựa chọn nhà cung cấp:</strong></p>
      <p>Đề nghị Ban Giám đốc phê duyệt chọn đơn vị <strong>${escapeHtml(recommended?.name || '')}</strong> với tổng giá trị đã gồm VAT là <strong>${fmtVnd(recommended?.total || 0)}</strong> (đạt điểm tổng hợp cao nhất <strong>${recommended?.weighted || 0}/100</strong>, tiết kiệm <strong>${fmtVnd(recommended?.savingVsHighest || 0)}</strong> so với báo giá cao nhất; điều khoản thanh toán: ${escapeHtml(recommended?.paymentTerms || '')}).</p>
      <p>Kính trình Ban Giám đốc xem xét và phê duyệt.</p>
      <div style="break-inside:avoid;display:flex;justify-content:space-between;margin-top:24px;text-align:center;">
        <div style="width:45%;"><strong>NGƯỜI LẬP TỜ TRÌNH</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/></div>
        <div style="width:45%;"><strong>PHÊ DUYỆT CỦA BAN GIÁM ĐỐC</strong><br/><em>(Ký, đóng dấu)</em><br/><br/><br/></div>
      </div>
    `;
    return {
      html,
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'vn_official',
      lineSpacing: 1.4,
      headerText: '',
      footerText: '',
      zoom: 100,
    };
  };

  const handleExportExcel = () => {
    if (!onCreateExcelDoc) return;
    const rows: string[][] = [
      ['Nhà cung cấp', 'Giá trước VAT', 'VAT (%)', 'Tổng sau VAT', 'Giao hàng (ngày)', 'Bảo hành (tháng)', 'Điểm tổng hợp', 'Điều khoản thanh toán'],
      ...ranked.map((v) => [
        v.isRecommended ? `${v.name} (ĐỀ XUẤT)` : v.name,
        String(Math.round(v.subtotal)),
        `${v.vatPct}%`,
        String(Math.round(v.total)),
        String(v.deliveryDays),
        String(v.warrantyMonths),
        `${v.weighted}/100`,
        v.paymentTerms,
      ]),
    ];
    onCreateExcelDoc(
      `So sánh Báo giá - ${packageTitle.slice(0, 40)}`,
      buildExcelMatrix('SoSanhBaoGia', rows),
      'Mua sắm & Báo giá'
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Scale className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Bảng So sánh Báo giá 3 Nhà cung cấp & Tờ trình Chọn thầu (0đ)' : '3-Vendor Quote Comparison Matrix & Proposal (0đ)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Chấm điểm tự động (Giá 50% · Giao hàng 20% · Bảo hành 15% · Chất lượng 15%) · Xuất Tờ trình NĐ 30 & VinaSheet'
                  : 'Auto weighted scoring (Price 50% · Delivery 20% · Warranty 15% · Quality 15%) · Instant VinaDoc/VinaSheet export'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isVi ? 'Tên gói mua sắm / Hạng mục báo giá' : 'Procurement Package Title'}
              </label>
              <input
                value={packageTitle}
                onChange={(e) => setPackageTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isVi ? 'Phòng ban đề xuất' : 'Requesting Department'}
              </label>
              <input
                value={requesterDept}
                onChange={(e) => setRequesterDept(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>
          </div>

          {/* Recommendation Summary */}
          {recommended && (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <div className="text-xs">
                  <div className="font-bold text-emerald-900 dark:text-emerald-200">
                    {isVi ? 'Phương án đề xuất tối ưu:' : 'Top Recommended Vendor:'} {recommended.name} ({recommended.weighted}/100)
                  </div>
                  <div className="text-emerald-800/80 dark:text-emerald-300/80">
                    {isVi ? 'Tổng sau VAT:' : 'Total incl. VAT:'} <strong>{fmtVnd(recommended.total)}</strong> ·{' '}
                    {isVi ? 'Tiết kiệm so với báo giá cao nhất:' : 'Savings vs highest:'}{' '}
                    <strong>{fmtVnd(recommended.savingVsHighest)}</strong>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={addVendor}
                disabled={vendors.length >= 5}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isVi ? 'Thêm nhà cung cấp' : 'Add Vendor'}</span>
              </button>
            </div>
          )}

          {/* Editable Vendor Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {ranked.map((v) => (
              <div
                key={v.id}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  v.isRecommended
                    ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-bold text-blue-700 dark:text-blue-400">
                    {v.weighted}/100 {v.isRecommended ? (isVi ? '· TỐT NHẤT' : '· BEST') : ''}
                  </span>
                  {vendors.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setVendors((prev) => prev.filter((item) => item.id !== v.id))}
                      className="p-1 rounded text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <input
                  value={v.name}
                  onChange={(e) => updateVendor(v.id, { name: e.target.value })}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                />

                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">{isVi ? 'Giá trước VAT (đ)' : 'Subtotal'}</label>
                    <input
                      type="number"
                      value={v.subtotal}
                      onChange={(e) => updateVendor(v.id, { subtotal: Number(e.target.value) || 0 })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">VAT (%)</label>
                    <select
                      value={v.vatPct}
                      onChange={(e) => updateVendor(v.id, { vatPct: Number(e.target.value) })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value={0}>0%</option>
                      <option value={5}>5%</option>
                      <option value={8}>8%</option>
                      <option value={10}>10%</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">{isVi ? 'Giao hàng (ngày)' : 'Delivery (days)'}</label>
                    <input
                      type="number"
                      min={1}
                      value={v.deliveryDays}
                      onChange={(e) => updateVendor(v.id, { deliveryDays: Math.max(1, Number(e.target.value) || 1) })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">{isVi ? 'Bảo hành (tháng)' : 'Warranty (mo)'}</label>
                    <input
                      type="number"
                      min={0}
                      value={v.warrantyMonths}
                      onChange={(e) => updateVendor(v.id, { warrantyMonths: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-12 gap-2 items-center">
                  <div className="col-span-5">
                    <label className="block text-[10px] text-slate-500 mb-0.5">{isVi ? 'Chất lượng (1-10)' : 'Quality (1-10)'}</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      step={0.5}
                      value={v.qualityScore}
                      onChange={(e) => updateVendor(v.id, { qualityScore: Math.min(10, Math.max(1, Number(e.target.value) || 1)) })}
                      className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs tabular-nums"
                    />
                  </div>
                  <div className="col-span-7 text-right">
                    <div className="text-[10px] text-slate-500">{isVi ? 'Tổng sau VAT' : 'Total incl. VAT'}</div>
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">{fmtVnd(v.total)}</div>
                  </div>
                </div>

                <input
                  value={v.paymentTerms}
                  onChange={(e) => updateVendor(v.id, { paymentTerms: e.target.value })}
                  placeholder={isVi ? 'Điều khoản thanh toán...' : 'Payment terms...'}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-wrap items-center justify-end gap-2">
          {onInsertHtml && (
            <button
              type="button"
              onClick={() => {
                onInsertHtml(buildComparisonTableHtml());
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
            >
              <span>{isVi ? 'Chèn bảng vào VinaDoc' : 'Insert Table'}</span>
            </button>
          )}
          {onCreateExcelDoc && (
            <button
              type="button"
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-xs font-semibold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất VinaSheet' : 'Export VinaSheet'}</span>
            </button>
          )}
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={() => {
                onCreateWordDoc(`Tờ trình Chọn Nhà cung cấp - ${packageTitle.slice(0, 38)}`, buildProposalWordPayload(), 'Mua sắm & Báo giá');
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất Tờ trình NĐ 30 (VinaDoc)' : 'Create Approval Proposal'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. 0đ ON-DEVICE PDF TOOLKIT: SPLIT / ROTATE / REMOVE / BATCH WATERMARK
// ============================================================================
function parsePageSelection(spec: string, totalPages: number): number[] {
  const result = new Set<number>();
  const parts = spec.split(/[,;\s]+/).filter(Boolean);
  for (const part of parts) {
    const rangeMatch = part.match(/^(\d+)-(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, Math.min(totalPages, Number(rangeMatch[1])));
      const end = Math.max(1, Math.min(totalPages, Number(rangeMatch[2])));
      const lo = Math.min(start, end);
      const hi = Math.max(start, end);
      for (let i = lo; i <= hi; i++) result.add(i - 1);
    } else {
      const single = Number(part);
      if (Number.isInteger(single) && single >= 1 && single <= totalPages) {
        result.add(single - 1);
      }
    }
  }
  return Array.from(result).sort((a, b) => a - b);
}

export const PdfToolkitModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [tab, setTab] = useState<'split' | 'rotate' | 'watermark'>('split');
  const [pageRange, setPageRange] = useState('1-3');
  const [rotateAngle, setRotateAngle] = useState<90 | 180 | 270>(90);
  const [rotateTarget, setRotateTarget] = useState('all');
  const [removeSpec, setRemoveSpec] = useState('');
  const [watermarkText, setWatermarkText] = useState('BAN SAO - CHI DUNG NOI BO');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [watermarkColor, setWatermarkColor] = useState<'red' | 'slate' | 'blue'>('red');
  const [processing, setProcessing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleLoadPdf = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setStatusMsg('');
    try {
      const ab = await file.arrayBuffer();
      const bytes = new Uint8Array(ab);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const count = doc.getPageCount();
      setPdfBytes(bytes);
      setFileName(file.name);
      setPageCount(count);
      setPageRange(count > 1 ? `1-${Math.min(3, count)}` : '1');
    } catch {
      setError(isVi ? 'Không thể đọc tệp PDF này. Vui lòng chọn tệp PDF hợp lệ.' : 'Could not read PDF file.');
    }
  };

  const triggerDownload = (bytes: Uint8Array, outName: string) => {
    const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = outName;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExecute = async () => {
    if (!pdfBytes) {
      setError(isVi ? 'Vui lòng tải lên 1 tệp PDF trước.' : 'Please select a PDF file first.');
      return;
    }
    setProcessing(true);
    setError(null);
    setStatusMsg('');
    try {
      const baseName = fileName.replace(/\.pdf$/i, '') || 'document';
      if (tab === 'split') {
        const src = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const indices = parsePageSelection(pageRange, src.getPageCount());
        if (indices.length === 0) {
          throw new Error(isVi ? 'Khoảng trang không hợp lệ (vd: 1-3, 5).' : 'Invalid page range.');
        }
        const out = await PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        copied.forEach((p) => out.addPage(p));
        const saved = await out.save();
        triggerDownload(saved, `${baseName}_tach_${indices.length}trang.pdf`);
        setStatusMsg(isVi ? `Đã tách ${indices.length} trang thành công!` : `Extracted ${indices.length} pages!`);
      } else if (tab === 'rotate') {
        const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const total = doc.getPageCount();
        const toRotate =
          rotateTarget.trim().toLowerCase() === 'all' || !rotateTarget.trim()
            ? Array.from({ length: total }, (_, i) => i)
            : parsePageSelection(rotateTarget, total);
        toRotate.forEach((idx) => {
          const page = doc.getPage(idx);
          const cur = page.getRotation().angle;
          page.setRotation(degrees((cur + rotateAngle) % 360));
        });
        if (removeSpec.trim()) {
          const toRemove = parsePageSelection(removeSpec, total).reverse();
          toRemove.forEach((idx) => {
            if (doc.getPageCount() > 1) doc.removePage(idx);
          });
        }
        const saved = await doc.save();
        triggerDownload(saved, `${baseName}_chinh_trang.pdf`);
        setStatusMsg(isVi ? 'Đã xoay/xóa trang và tải xuống PDF mới!' : 'Updated pages and downloaded PDF!');
      } else {
        const doc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
        const font = await doc.embedFont(StandardFonts.HelveticaBold);
        const safeText = stripDiacriticsAscii(watermarkText.trim() || 'BAN SAO NOI BO').toUpperCase();
        const colorObj =
          watermarkColor === 'red'
            ? rgb(0.82, 0.12, 0.16)
            : watermarkColor === 'blue'
            ? rgb(0.11, 0.31, 0.85)
            : rgb(0.28, 0.33, 0.41);

        doc.getPages().forEach((page) => {
          const { width, height } = page.getSize();
          const fontSize = Math.max(22, Math.min(44, Math.floor(width / Math.max(10, safeText.length * 0.72))));
          const textWidth = font.widthOfTextAtSize(safeText, fontSize);
          page.drawText(safeText, {
            x: Math.max(30, (width - textWidth * 0.7) / 2),
            y: height * 0.38,
            size: fontSize,
            font,
            color: colorObj,
            opacity: watermarkOpacity,
            rotate: degrees(35),
          });
        });
        const saved = await doc.save();
        triggerDownload(saved, `${baseName}_watermark.pdf`);
        setStatusMsg(isVi ? `Đã đóng dấu chìm lên ${doc.getPageCount()} trang PDF!` : `Watermarked ${doc.getPageCount()} pages!`);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : isVi ? 'Không thể xử lý tệp PDF.' : 'PDF processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-2xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Scissors className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Bộ Xử lý PDF Nhanh: Tách · Xoay · Xóa trang · Đóng dấu chìm (0đ)' : '0đ PDF Toolkit: Split · Rotate · Remove · Watermark'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi ? 'Chạy 100% cục bộ tại trình duyệt · Không tải file mật lên máy chủ' : '100% browser-local pdf-lib processing · Zero server upload'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* File Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 bg-slate-50/70 dark:bg-slate-950/50 p-5 text-center cursor-pointer transition-colors"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => handleLoadPdf(e.target.files?.[0] || null)}
            />
            <Upload className="w-6 h-6 text-blue-600 mx-auto mb-2" />
            {fileName ? (
              <div className="space-y-0.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">{fileName}</div>
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                  {pageCount} {isVi ? 'trang PDF đã sẵn sàng xử lý 0đ tại máy' : 'PDF pages loaded locally'}
                </div>
              </div>
            ) : (
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? 'Nhấn chọn tệp PDF từ máy tính' : 'Click to pick a PDF file'}
                </div>
                <div className="text-[11px] text-slate-500">
                  {isVi ? 'Hỗ trợ tách trang, xoay trang scan bị ngược hoặc đóng dấu chìm hàng loạt' : 'Supports extract, rotate/remove & batch watermark'}
                </div>
              </div>
            )}
          </div>

          {/* Tool Mode Tabs */}
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'split' as const, icon: Scissors, label: isVi ? 'Tách trang PDF' : 'Split / Extract' },
              { id: 'rotate' as const, icon: RotateCw, label: isVi ? 'Xoay & Xóa trang' : 'Rotate / Remove' },
              { id: 'watermark' as const, icon: Stamp, label: isVi ? 'Đóng dấu Chìm' : 'Batch Watermark' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                <t.icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {/* Tab Panel */}
          {tab === 'split' && (
            <div className="space-y-2.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? 'Nhập dãy trang cần rút ra (vd: 1-3, 5, 8-10)' : 'Pages to extract (e.g. 1-3, 5, 8-10)'}
              </label>
              <input
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                placeholder="1-3, 5"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
              />
              {pageCount > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setPageRange('1')}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium"
                  >
                    {isVi ? 'Chỉ trang 1' : 'Page 1 only'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageRange(`1-${Math.ceil(pageCount / 2)}`)}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium"
                  >
                    {isVi ? 'Nửa đầu' : 'First half'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPageRange(`${Math.max(1, Math.ceil(pageCount / 2) + 1)}-${pageCount}`)}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium"
                  >
                    {isVi ? 'Nửa sau' : 'Second half'}
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'rotate' && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? 'Góc xoay' : 'Rotation Angle'}
                  </label>
                  <select
                    value={rotateAngle}
                    onChange={(e) => setRotateAngle(Number(e.target.value) as 90 | 180 | 270)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value={90}>{isVi ? 'Xoay phải 90°' : 'Rotate 90° CW'}</option>
                    <option value={180}>{isVi ? 'Lật ngược 180°' : 'Flip 180°'}</option>
                    <option value={270}>{isVi ? 'Xoay trái 90° (270°)' : 'Rotate 90° CCW'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? 'Áp dụng cho trang (all hoặc 2, 4-5)' : 'Target pages (all or 2, 4-5)'}
                  </label>
                  <input
                    value={rotateTarget}
                    onChange={(e) => setRotateTarget(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Xóa các trang thừa/trang trắng (tùy chọn, vd: 4, 9)' : 'Remove unwanted pages (optional, e.g. 4, 9)'}
                </label>
                <input
                  value={removeSpec}
                  onChange={(e) => setRemoveSpec(e.target.value)}
                  placeholder={isVi ? 'Để trống nếu không xóa trang nào' : 'Leave blank to keep all pages'}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                />
              </div>
            </div>
          )}

          {tab === 'watermark' && (
            <div className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Nội dung dấu chìm (tự chuẩn hóa in hoa rõ nét)' : 'Watermark text'}
                </label>
                <input
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold uppercase"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {['BAN SAO', 'MAT - CONFIDENTIAL', 'CHI DUNG NOI BO', 'DA KIEM DUYET'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setWatermarkText(preset)}
                      className="px-2 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? 'Màu dấu' : 'Color'}
                  </label>
                  <select
                    value={watermarkColor}
                    onChange={(e) => setWatermarkColor(e.target.value as 'red' | 'slate' | 'blue')}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    <option value="red">{isVi ? 'Đỏ dấu công văn' : 'Official Red'}</option>
                    <option value="slate">{isVi ? 'Xám trung tính' : 'Neutral Gray'}</option>
                    <option value="blue">{isVi ? 'Xanh dương' : 'Corporate Blue'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {isVi ? `Độ đậm (${Math.round(watermarkOpacity * 100)}%)` : `Opacity (${Math.round(watermarkOpacity * 100)}%)`}
                  </label>
                  <input
                    type="range"
                    min={0.08}
                    max={0.5}
                    step={0.02}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full accent-blue-600 mt-1.5"
                  />
                </div>
              </div>
            </div>
          )}

          {error && <div className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</div>}
          {statusMsg && <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">{statusMsg}</div>}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleExecute}
            disabled={processing || !pdfBytes}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {processing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{isVi ? 'Xử lý & Tải xuống PDF (0đ)' : 'Process & Download PDF (0đ)'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
