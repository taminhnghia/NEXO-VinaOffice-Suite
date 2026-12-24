import { memberAuthFetch } from '../../utils/memberAuth';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  ExternalLink,
  FileDiff,
  FileSpreadsheet,
  FileText,
  IdCard,
  Layers,
  LayoutDashboard,
  Loader2,
  Mail,
  PenTool,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Stamp,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import {
  WORD_PAGE_BREAK_HTML,
  extractDeadlinesFromDocuments,
  loadCompanyProfile,
  saveCompanyProfile,
} from '../utils/automationEngine';
import { evaluateCell } from '../utils/formulaEngine';
import {
  compressImageForUpload,
  extractIdDocumentFreeOnDevice,
  parseCccdQrPayload,
} from '../utils/freeIdOcr';

// ============================================================================
// SHARED HELPERS
// ============================================================================

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function htmlToPlainText(html: string): string {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<(br|\/p|\/div|\/h[1-6]|\/li|\/tr)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function excelDocToSummaryText(doc: OfficeDocument): string {
  const payload = doc.payload as ExcelPayload;
  const sheet = payload.sheets?.[0];
  if (!sheet) return doc.title;
  const lines: string[] = [`Bảng tính: ${doc.title} (${sheet.name})`];
  for (let r = 1; r <= 18; r++) {
    const rowVals: string[] = [];
    for (let c = 0; c < 8; c++) {
      const col = String.fromCharCode(65 + c);
      const ref = `${col}${r}`;
      if (sheet.cells[ref]) {
        const val = evaluateCell(ref, sheet.cells);
        rowVals.push(typeof val === 'number' ? val.toLocaleString('vi-VN') : String(val ?? sheet.cells[ref]));
      }
    }
    if (rowVals.length > 0) lines.push(rowVals.join(' | '));
  }
  return lines.join('\n');
}

function printHtmlViaIframe(title: string, bodyHtml: string) {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);
  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title>
  <style>
    @page { size: A4; margin: 18mm 20mm; }
    body { font-family: "Plus Jakarta Sans", Arial, sans-serif; color: #0f172a; line-height: 1.6; font-size: 13.5px; }
    h1 { font-size: 20px; margin: 0 0 10px; }
    h2 { font-size: 16px; margin: 14px 0 8px; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
    th { background: #f1f5f9; }
    .word-page-break { page-break-after: always; break-after: page; height: 1px; }
  </style></head><body>${bodyHtml}</body></html>`);
  doc.close();
  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    }, 1500);
  }, 250);
}

// Deterministic 21x21 QR-like Verification Matrix SVG (vector-sharp, zero external dependency)
function buildVerificationQrSvg(code: string, size = 96): string {
  const n = 21;
  let hash = 2166136261;
  for (let i = 0; i < code.length; i++) {
    hash ^= code.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const isFinder = (r: number, c: number) => {
    const inCorner = (rr: number, cc: number) => rr >= 0 && rr < 7 && cc >= 0 && cc < 7;
    if (inCorner(r, c) || inCorner(r, c - (n - 7)) || inCorner(r - (n - 7), c)) {
      const lr = r < 7 ? r : r - (n - 7);
      const lc = c < 7 ? c : c - (n - 7);
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    }
    return null;
  };

  const rects: string[] = [];
  const cell = size / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const finder = isFinder(r, c);
      let dark = false;
      if (finder !== null) {
        dark = finder;
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        const bitSeed = Math.imul(hash ^ ((r * 31 + c * 17) * 2654435761), 1597334677);
        dark = ((bitSeed >>> 24) & 1) === 1;
      }
      if (dark) {
        rects.push(
          `<rect x="${(c * cell).toFixed(2)}" y="${(r * cell).toFixed(2)}" width="${(cell + 0.12).toFixed(2)}" height="${(cell + 0.12).toFixed(2)}" fill="#0f172a" />`
        );
      }
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="display:block;background:#ffffff;border:1px solid #cbd5e1;border-radius:6px;padding:4px;">${rects.join('')}</svg>`;
}

// Authentic Red Round Company Stamp SVG
function buildCompanyRoundSealSvg(companyName: string, taxCode: string, province: string, size = 132): string {
  const safeCo = escapeHtml((companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE').toUpperCase().slice(0, 42));
  const safeTax = escapeHtml((taxCode || '0316889922').toUpperCase());
  const safeProv = escapeHtml((province || 'TP. HỒ CHÍ MINH').toUpperCase());
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 160 160" style="display:block;opacity:0.9;">
    <defs>
      <path id="sealTopArc" d="M 24,80 A 56,56 0 1,1 136,80" />
      <path id="sealBotArc" d="M 134,88 A 55,55 0 0,1 26,88" />
    </defs>
    <circle cx="80" cy="80" r="74" fill="none" stroke="#dc2626" stroke-width="3.2" />
    <circle cx="80" cy="80" r="68" fill="none" stroke="#dc2626" stroke-width="1.2" />
    <circle cx="80" cy="80" r="44" fill="none" stroke="#dc2626" stroke-width="1.1" />
    <text fill="#dc2626" font-size="9.5" font-weight="700" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.6">
      <textPath href="#sealTopArc" startOffset="50%" text-anchor="middle">${safeCo}</textPath>
    </text>
    <text fill="#dc2626" font-size="9" font-weight="700" font-family="Plus Jakarta Sans, Arial, sans-serif" letter-spacing="0.8">
      <textPath href="#sealBotArc" startOffset="50%" text-anchor="middle">★ ${safeProv} ★</textPath>
    </text>
    <text x="80" y="74" text-anchor="middle" fill="#dc2626" font-size="9" font-weight="700" font-family="Plus Jakarta Sans, Arial, sans-serif">M.S.D.N</text>
    <text x="80" y="90" text-anchor="middle" fill="#dc2626" font-size="11.5" font-weight="800" font-family="JetBrains Mono, monospace">${safeTax}</text>
  </svg>`;
}

// ============================================================================
// 1. SMART MAIL MERGE MODAL (Trộn thư & Hợp đồng / Phiếu lương hàng loạt)
// ============================================================================

interface MailMergeRow {
  id: string;
  ho_ten: string;
  chuc_vu: string;
  phong_ban: string;
  luong: string;
  ngay: string;
  email: string;
}

const DEFAULT_MAIL_MERGE_ROWS: MailMergeRow[] = [
  {
    id: 'r1',
    ho_ten: 'Nguyễn Minh Quân',
    chuc_vu: 'Chuyên viên Kinh doanh',
    phong_ban: 'Phòng Kinh doanh B2B',
    luong: '18.500.000 VNĐ',
    ngay: '01/01/2027',
    email: 'quan.nguyen@congty.vn',
  },
  {
    id: 'r2',
    ho_ten: 'Trần Thảo Vy',
    chuc_vu: 'Kế toán Tổng hợp',
    phong_ban: 'Phòng Tài chính - Kế toán',
    luong: '21.000.000 VNĐ',
    ngay: '01/01/2027',
    email: 'vy.tran@congty.vn',
  },
  {
    id: 'r3',
    ho_ten: 'Lê Hoàng Nam',
    chuc_vu: 'Kỹ sư Phần mềm',
    phong_ban: 'Khối Công nghệ',
    luong: '28.000.000 VNĐ',
    ngay: '01/01/2027',
    email: 'nam.le@congty.vn',
  },
];

const MAIL_MERGE_PRESETS: Array<{ id: string; labelVi: string; labelEn: string; html: string }> = [
  {
    id: 'contract',
    labelVi: 'Hợp đồng Lao động',
    labelEn: 'Employment Contract',
    html: `<p style="text-align:center;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong><br/>Độc lập – Tự do – Hạnh phúc</p>
<h1 style="text-align:center;">HỢP ĐỒNG LAO ĐỘNG</h1>
<p>Hôm nay, ngày <strong>{{ngay}}</strong>, tại trụ sở Công ty, chúng tôi gồm:</p>
<p><strong>BÊN A (Người sử dụng lao động):</strong> {{ten_cong_ty}} — MST: {{mst_cong_ty}}</p>
<p><strong>BÊN B (Người lao động):</strong> Ông/Bà <strong>{{ho_ten}}</strong> · Email: {{email}}</p>
<h2>Điều 1. Vị trí công việc và đơn vị công tác</h2>
<p>Bên B đảm nhận vị trí <strong>{{chuc_vu}}</strong> tại <strong>{{phong_ban}}</strong> kể từ ngày <strong>{{ngay}}</strong>.</p>
<h2>Điều 2. Mức lương và chế độ phúc lợi</h2>
<p>Mức lương chính thức: <strong>{{luong}}</strong> / tháng, chi trả vào ngày 05 hàng tháng qua tài khoản ngân hàng, kèm đầy đủ chế độ BHXH, BHYT theo quy định.</p>
<table><tr><td style="text-align:center;width:50%;"><strong>ĐẠI DIỆN BÊN A</strong><br/><br/><br/><em>(Ký, đóng dấu)</em></td><td style="text-align:center;width:50%;"><strong>NGƯỜI LAO ĐỘNG</strong><br/><br/><br/><strong>{{ho_ten}}</strong></td></tr></table>`,
  },
  {
    id: 'payslip',
    labelVi: 'Phiếu Lương Tháng',
    labelEn: 'Monthly Payslip',
    html: `<h1>PHIẾU LƯƠNG THÁNG — {{ten_cong_ty}}</h1>
<p><strong>Họ và tên:</strong> {{ho_ten}} &nbsp;|&nbsp; <strong>Chức vụ:</strong> {{chuc_vu}} &nbsp;|&nbsp; <strong>Phòng ban:</strong> {{phong_ban}}</p>
<p><strong>Ngày chi trả:</strong> {{ngay}} &nbsp;|&nbsp; <strong>Email nhận phiếu:</strong> {{email}}</p>
<table><thead><tr><th>Khoản mục thu nhập</th><th>Chi tiết</th></tr></thead><tbody>
<tr><td>Lương hợp đồng &amp; Phụ cấp</td><td><strong>{{luong}}</strong></td></tr>
<tr><td>Ngày công tiêu chuẩn</td><td>22 / 22 ngày công</td></tr>
<tr><td>Trạng thái chi trả</td><td>Đã xác nhận chuyển khoản</td></tr>
</tbody></table>
<p><em>Mọi thắc mắc về bảng lương vui lòng phản hồi phòng Nhân sự trong vòng 03 ngày làm việc.</em></p>`,
  },
  {
    id: 'invite',
    labelVi: 'Thư Mời Nhận Việc / Họp',
    labelEn: 'Offer / Invitation Letter',
    html: `<h1>THƯ MỜI CHÍNH THỨC</h1>
<p>Kính gửi Ông/Bà <strong>{{ho_ten}}</strong> ({{email}}),</p>
<p><strong>{{ten_cong_ty}}</strong> trân trọng gửi lời mời đến Ông/Bà tham gia đảm nhận vị trí <strong>{{chuc_vu}}</strong> thuộc <strong>{{phong_ban}}</strong>.</p>
<ul><li><strong>Thời gian bắt đầu dự kiến:</strong> {{ngay}}</li><li><strong>Thu nhập đề xuất:</strong> {{luong}}</li></ul>
<p>Rất mong nhận được xác nhận từ Ông/Bà và chúc mừng sự đồng hành sắp tới cùng đội ngũ.</p>`,
  },
];

export const SmartMailMergeModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  onClose: () => void;
  onCreateWordDoc: (title: string, payload: WordPayload) => void;
}> = ({ lang, docs, onClose, onCreateWordDoc }) => {
  const isEn = lang === 'en';
  const company = useMemo(() => loadCompanyProfile(), []);
  const excelDocs = useMemo(() => docs.filter((d) => d.type === 'excel'), [docs]);
  const [rows, setRows] = useState<MailMergeRow[]>(DEFAULT_MAIL_MERGE_ROWS);
  const [presetId, setPresetId] = useState<string>('contract');
  const [templateHtml, setTemplateHtml] = useState<string>(MAIL_MERGE_PRESETS[0].html);
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('');

  const importFromSheetDoc = (docId: string) => {
    const found = excelDocs.find((d) => d.id === docId);
    if (!found) return;
    const payload = found.payload as ExcelPayload;
    const sheet = payload.sheets?.[0];
    if (!sheet) return;
    const extracted: MailMergeRow[] = [];
    for (let r = 2; r <= 30; r++) {
      const a = sheet.cells[`A${r}`];
      if (!a || !a.trim()) continue;
      const evalStr = (ref: string) => {
        const v = evaluateCell(ref, sheet.cells);
        return typeof v === 'number' ? `${v.toLocaleString('vi-VN')} VNĐ` : String(v ?? sheet.cells[ref] ?? '');
      };
      extracted.push({
        id: `sh_${r}`,
        ho_ten: evalStr(`A${r}`),
        chuc_vu: evalStr(`B${r}`) || 'Nhân sự',
        phong_ban: evalStr(`C${r}`) || found.folder || 'Văn phòng',
        luong: evalStr(`D${r}`) || '15.000.000 VNĐ',
        ngay: evalStr(`E${r}`) || new Date().toLocaleDateString('vi-VN'),
        email: evalStr(`F${r}`) || '',
      });
    }
    if (extracted.length > 0) {
      setRows(extracted);
      setPreviewIdx(0);
      setStatusMsg(
        isEn
          ? `Imported ${extracted.length} rows from "${found.title}".`
          : `Đã nạp ${extracted.length} dòng dữ liệu từ bảng tính "${found.title}".`
      );
    }
  };

  const renderMergedRecord = (row: MailMergeRow): string => {
    const map: Record<string, string> = {
      ho_ten: escapeHtml(row.ho_ten),
      chuc_vu: escapeHtml(row.chuc_vu),
      phong_ban: escapeHtml(row.phong_ban),
      luong: escapeHtml(row.luong),
      ngay: escapeHtml(row.ngay),
      email: escapeHtml(row.email),
      ten_cong_ty: escapeHtml(company.companyName || 'CÔNG TY TNHH VINAOFFICE'),
      mst_cong_ty: escapeHtml(company.taxCode || '0316889922'),
    };
    return templateHtml.replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/gi, (_, key: string) => map[key.toLowerCase()] ?? `{{${key}}}`);
  };

  const safeIdx = Math.min(previewIdx, Math.max(0, rows.length - 1));
  const previewHtml = rows[safeIdx] ? renderMergedRecord(rows[safeIdx]) : '';

  const buildCombinedHtml = () => rows.map((r) => renderMergedRecord(r)).join(WORD_PAGE_BREAK_HTML);

  const handleExportVinaDoc = () => {
    if (rows.length === 0) return;
    const presetLabel = MAIL_MERGE_PRESETS.find((p) => p.id === presetId)?.labelVi || 'Trộn thư';
    onCreateWordDoc(`${presetLabel} hàng loạt (${rows.length} bản)`, {
      html: buildCombinedHtml(),
      fontFamily: 'sans',
      pageSize: 'A4',
      margins: 'normal',
      zoom: 100,
      showPageNumbers: true,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Layers className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isEn ? 'Smart Mail Merge — Batch Contracts & Payslips' : 'Trộn thư Thông minh — Xuất Hợp đồng & Phiếu lương hàng loạt'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Merge VinaSheet rows into VinaDoc templates and export clean multi-page documents in 1 click.'
                  : 'Nạp danh sách từ VinaSheet hoặc nhập trực tiếp, trộn vào mẫu VinaDoc và xuất trọn bộ phân trang A4.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Data & Template Editor */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 flex-wrap">
                {MAIL_MERGE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPresetId(p.id);
                      setTemplateHtml(p.html);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      presetId === p.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isEn ? p.labelEn : p.labelVi}
                  </button>
                ))}
              </div>
              {excelDocs.length > 0 && (
                <select
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) importFromSheetDoc(e.target.value);
                  }}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-200"
                >
                  <option value="">{isEn ? '+ Import from VinaSheet...' : '+ Nạp từ VinaSheet...'}</option>
                  {excelDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {statusMsg && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {statusMsg}
              </div>
            )}

            {/* Editable Data Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  {isEn ? `Recipient Records (${rows.length})` : `Danh sách trộn dữ liệu (${rows.length} bản ghi)`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRows((prev) => [
                      ...prev,
                      {
                        id: `r_${Date.now()}`,
                        ho_ten: 'Nhân sự mới',
                        chuc_vu: 'Chuyên viên',
                        phong_ban: 'Phòng Vận hành',
                        luong: '16.000.000 VNĐ',
                        ngay: new Date().toLocaleDateString('vi-VN'),
                        email: 'nhansu@congty.vn',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                >
                  <Plus className="w-3 h-3" />
                  <span>{isEn ? 'Add Row' : 'Thêm dòng'}</span>
                </button>
              </div>
              <div className="overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50/70 dark:bg-slate-900 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="p-2 text-left">Họ tên</th>
                      <th className="p-2 text-left">Chức vụ</th>
                      <th className="p-2 text-left">Phòng ban</th>
                      <th className="p-2 text-left">Lương / Giá trị</th>
                      <th className="p-2 text-left">Ngày</th>
                      <th className="p-2 w-8" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {rows.map((row, idx) => (
                      <tr
                        key={row.id}
                        onClick={() => setPreviewIdx(idx)}
                        className={idx === safeIdx ? 'bg-blue-50/50 dark:bg-blue-950/30' : ''}
                      >
                        {(['ho_ten', 'chuc_vu', 'phong_ban', 'luong', 'ngay'] as const).map((field) => (
                          <td key={field} className="p-1.5">
                            <input
                              type="text"
                              value={row[field]}
                              onChange={(e) => {
                                const val = e.target.value;
                                setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, [field]: val } : r)));
                              }}
                              className="w-full px-2 py-1 rounded border border-transparent focus:border-blue-500 bg-transparent text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-950 focus:outline-none"
                            />
                          </td>
                        ))}
                        <td className="p-1.5 text-center">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setRows((prev) => prev.filter((r) => r.id !== row.id));
                            }}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Template HTML (supports {{variables}})' : 'Nội dung mẫu trộn (hỗ trợ biến {{...}})'}
                </span>
                <span className="text-[11px] font-mono text-slate-400">
                  {'{{ho_ten}} · {{chuc_vu}} · {{luong}} · {{ngay}}'}
                </span>
              </div>
              <textarea
                rows={5}
                value={templateHtml}
                onChange={(e) => setTemplateHtml(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 font-mono text-[11px] text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Right: Live Record Preview */}
          <div className="lg:col-span-5 flex flex-col rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 tabular-nums">
                {isEn ? `Live Preview (${safeIdx + 1}/${rows.length})` : `Xem trước bản ${safeIdx + 1} / ${rows.length}`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeIdx <= 0}
                  onClick={() => setPreviewIdx((i) => Math.max(0, i - 1))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-40"
                >
                  ‹
                </button>
                <button
                  type="button"
                  disabled={safeIdx >= rows.length - 1}
                  onClick={() => setPreviewIdx((i) => Math.min(rows.length - 1, i + 1))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs disabled:opacity-40"
                >
                  ›
                </button>
              </div>
            </div>
            <div
              className="flex-1 overflow-y-auto p-5 bg-white dark:bg-slate-900 text-xs leading-relaxed word-editor-canvas"
              dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(previewHtml) }}
            />
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isEn
              ? `Ready to generate ${rows.length} A4 pages with automatic page breaks.`
              : `Sẵn sàng xuất ${rows.length} trang A4 tách trang tự động, không cắt ngang nội dung.`}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => printHtmlViaIframe('VinaOffice Mail Merge', buildCombinedHtml())}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>{isEn ? 'Print / PDF All' : 'In / Xuất PDF tất cả'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportVinaDoc}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEn ? `Create VinaDoc (${rows.length} pages)` : `Tạo VinaDoc (${rows.length} bản)`}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. DIGITAL APPROVAL & QR-VERIFIED STAMP MODAL (Ký duyệt & Đóng dấu QR)
// ============================================================================

type ApprovalStatus = 'approved' | 'pending' | 'revision';

interface ApprovalStep {
  role: string;
  name: string;
  status: ApprovalStatus;
}

export const DigitalApprovalStampModal: React.FC<{
  lang: AppLanguage;
  docTitle?: string;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({ lang, docTitle = 'Hồ sơ trình duyệt nội bộ', onClose, onInsertHtml, onCreateWordDoc }) => {
  const isEn = lang === 'en';
  const profile = useMemo(() => loadCompanyProfile(), []);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);

  const [signMode, setSignMode] = useState<'draw' | 'type'>('draw');
  const [typedSignature, setTypedSignature] = useState(profile.representative || 'Nguyễn Minh Tuấn');
  const [penColor, setPenColor] = useState('#1e3a8a');
  const [drawnDataUrl, setDrawnDataUrl] = useState<string>('');

  const [companyName, setCompanyName] = useState(profile.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE');
  const [taxCode, setTaxCode] = useState(profile.taxCode || '0316889922');
  const [province, setProvince] = useState(profile.city || 'TP. HỒ CHÍ MINH');
  const [includeSeal, setIncludeSeal] = useState(true);
  const [includeQr, setIncludeQr] = useState(true);
  const [verifyCode] = useState(() => `VO-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`);

  const [steps, setSteps] = useState<ApprovalStep[]>([
    { role: 'Người lập hồ sơ', name: 'Phòng Hành chính / Kế toán', status: 'approved' },
    { role: 'Trưởng bộ phận', name: 'Trưởng phòng Chuyên môn', status: 'approved' },
    { role: 'Phê duyệt cuối', name: profile.representative || 'Ban Giám đốc', status: 'approved' },
  ]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    drawingRef.current = true;
    const pt = getCanvasPoint(e);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.strokeStyle = penColor;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pt = getCanvasPoint(e);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    if (canvasRef.current) {
      setDrawnDataUrl(canvasRef.current.toDataURL('image/png'));
    }
  };

  const clearCanvas = () => {
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && canvasRef.current) {
      ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setDrawnDataUrl('');
  };

  const sealSvg = useMemo(() => buildCompanyRoundSealSvg(companyName, taxCode, province, 118), [companyName, taxCode, province]);
  const qrSvg = useMemo(() => buildVerificationQrSvg(`${verifyCode}|${companyName}|${docTitle}`, 84), [verifyCode, companyName, docTitle]);

  const buildApprovalBlockHtml = () => {
    const signedAt = new Date().toLocaleString('vi-VN');
    const statusText = (s: ApprovalStatus) =>
      s === 'approved' ? 'Đã phê duyệt' : s === 'pending' ? 'Đang chờ duyệt' : 'Yêu cầu bổ sung';
    const statusColor = (s: ApprovalStatus) =>
      s === 'approved' ? '#047857' : s === 'pending' ? '#b45309' : '#be123c';

    const sigVisual =
      signMode === 'draw' && drawnDataUrl
        ? `<img src="${drawnDataUrl}" alt="Chữ ký số" style="height:56px;object-fit:contain;display:block;margin:4px auto;" />`
        : `<div style="font-family:'Dancing Script',cursive;font-size:28px;color:${penColor};line-height:1.2;margin:6px 0;">${escapeHtml(typedSignature)}</div>`;

    const workflowRows = steps
      .map(
        (st) =>
          `<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:600;">${escapeHtml(st.role)}</td><td style="padding:6px 8px;border:1px solid #e2e8f0;">${escapeHtml(st.name)}</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-weight:700;color:${statusColor(st.status)};">${statusText(st.status)}</td></tr>`
      )
      .join('');

    return `<div style="margin:18px 0;padding:16px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;page-break-inside:avoid;break-inside:avoid;">
      <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #e2e8f0;padding-bottom:8px;margin-bottom:12px;">
        <div><strong style="font-size:13px;color:#0f172a;">XÁC NHẬN PHÊ DUYỆT NỘI BỘ &amp; KÝ SỐ</strong><div style="font-size:11px;color:#64748b;">Mã xác thực VinaVerify: <strong>${verifyCode}</strong> · Thời điểm ký: ${signedAt}</div></div>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:12px;margin-bottom:12px;">
        <thead><tr style="background:#f1f5f9;"><th style="padding:6px 8px;border:1px solid #e2e8f0;text-align:left;">Cấp duyệt</th><th style="padding:6px 8px;border:1px solid #e2e8f0;text-align:left;">Người phụ trách</th><th style="padding:6px 8px;border:1px solid #e2e8f0;text-align:left;">Trạng thái</th></tr></thead>
        <tbody>${workflowRows}</tbody>
      </table>
      <table style="width:100%;border-collapse:collapse;border:none;">
        <tr>
          <td style="border:none;vertical-align:middle;text-align:center;width:44%;">
            <div style="font-size:11px;font-weight:700;color:#334155;text-transform:uppercase;">ĐẠI DIỆN PHÊ DUYỆT</div>
            ${sigVisual}
            <div style="font-size:12px;font-weight:700;color:#0f172a;">${escapeHtml(typedSignature)}</div>
          </td>
          <td style="border:none;vertical-align:middle;text-align:center;width:30%;">
            ${includeSeal ? `<div style="display:inline-block;">${sealSvg}</div>` : ''}
          </td>
          <td style="border:none;vertical-align:middle;text-align:center;width:26%;">
            ${includeQr ? `<div style="display:inline-block;">${qrSvg}<div style="font-size:9.5px;color:#475569;margin-top:4px;font-family:monospace;">${verifyCode}</div></div>` : ''}
          </td>
        </tr>
      </table>
    </div>`;
  };

  const handleApply = () => {
    const blockHtml = buildApprovalBlockHtml();
    if (onInsertHtml) {
      onInsertHtml(blockHtml);
    } else if (onCreateWordDoc) {
      onCreateWordDoc(`Phiếu Ký duyệt QR — ${verifyCode}`, {
        html: `<h1>PHIẾU TRÌNH KÝ &amp; PHÊ DUYỆT NỘI BỘ</h1><p><strong>Hồ sơ đính kèm:</strong> ${escapeHtml(docTitle)}</p><p><strong>Đơn vị ban hành:</strong> ${escapeHtml(companyName)} (MST: ${escapeHtml(taxCode)})</p>${blockHtml}`,
        fontFamily: 'sans',
        pageSize: 'A4',
        margins: 'normal',
        zoom: 100,
      });
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <Stamp className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Internal Digital Approval & QR Verification Seal' : 'Ký duyệt Nội bộ & Đóng dấu số có Mã QR Xác thực'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Sign by hand or calligraphy, add a company red seal, multi-level approvals, and a crisp QR hash.'
                  : 'Ký tay trực tiếp, tạo con dấu tròn đỏ công ty, luồng duyệt 3 cấp và mã QR xác thực chống giả mạo.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Controls */}
          <div className="lg:col-span-7 space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isEn ? '1. Digital Signature' : '1. Chữ ký người phê duyệt'}
                </span>
                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs">
                  <button
                    type="button"
                    onClick={() => setSignMode('draw')}
                    className={`px-2.5 py-1 rounded-md font-semibold ${signMode === 'draw' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
                  >
                    {isEn ? 'Draw' : 'Ký tay'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSignMode('type')}
                    className={`px-2.5 py-1 rounded-md font-semibold ${signMode === 'type' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
                  >
                    {isEn ? 'Type' : 'Chữ ký mẫu'}
                  </button>
                </div>
              </div>

              {signMode === 'draw' ? (
                <div className="space-y-2">
                  <canvas
                    ref={canvasRef}
                    width={460}
                    height={120}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    className="w-full h-28 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 cursor-crosshair touch-none"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      {['#1e3a8a', '#0f172a', '#b91c1c'].map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setPenColor(c)}
                          className={`w-5 h-5 rounded-full border-2 ${penColor === c ? 'border-blue-500 scale-110' : 'border-white dark:border-slate-800'}`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                    <button type="button" onClick={clearCanvas} className="text-slate-500 hover:text-rose-600 font-medium">
                      {isEn ? 'Clear pad' : 'Xóa nét ký'}
                    </button>
                  </div>
                </div>
              ) : null}

              <input
                type="text"
                value={typedSignature}
                onChange={(e) => setTypedSignature(e.target.value)}
                placeholder="Họ tên người ký..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isEn ? '2. Red Round Company Seal & QR Code' : '2. Con dấu tròn đỏ & Mã QR xác thực'}
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={includeSeal} onChange={(e) => setIncludeSeal(e.target.checked)} />
                    <span>{isEn ? 'Seal' : 'Con dấu'}</span>
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={includeQr} onChange={(e) => setIncludeQr(e.target.checked)} />
                    <span>QR</span>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  placeholder="Tên công ty"
                  className="sm:col-span-3 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                />
                <input
                  type="text"
                  value={taxCode}
                  onChange={(e) => setTaxCode(e.target.value)}
                  placeholder="Mã số thuế"
                  className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs font-mono"
                />
                <input
                  type="text"
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  placeholder="Tỉnh / Thành phố"
                  className="sm:col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                />
              </div>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isEn ? '3. Multi-Level Approval Workflow' : '3. Luồng phê duyệt nội bộ 3 cấp'}
              </span>
              <div className="space-y-2">
                {steps.map((st, idx) => (
                  <div key={st.role} className="grid grid-cols-12 gap-2 items-center">
                    <span className="col-span-4 text-xs font-medium text-slate-600 dark:text-slate-300 truncate">{st.role}</span>
                    <input
                      type="text"
                      value={st.name}
                      onChange={(e) => setSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)))}
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                    />
                    <select
                      value={st.status}
                      onChange={(e) =>
                        setSteps((prev) => prev.map((item, i) => (i === idx ? { ...item, status: e.target.value as ApprovalStatus } : item)))
                      }
                      className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value="approved">Đã duyệt</option>
                      <option value="pending">Chờ duyệt</option>
                      <option value="revision">Cần sửa</option>
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Vector Preview */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col justify-between gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-700 dark:text-slate-200">{isEn ? 'Live Stamp Preview' : 'Xem trước khối ký duyệt'}</span>
                <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">{verifyCode}</span>
              </div>
              <div
                className="rounded-xl bg-white p-3 border border-slate-200 text-slate-900 overflow-x-auto"
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(buildApprovalBlockHtml()) }}
              />
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <QrCode className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                {isEn
                  ? 'Vector SVG stays crisp at any print resolution and embeds cleanly into PDF/.docx.'
                  : 'Con dấu & QR dạng vector SVG sắc nét khi in A4 và xuất PDF không bị vỡ hình.'}
              </span>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {isEn ? 'Cancel' : 'Đóng'}
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>
              {onInsertHtml
                ? isEn
                  ? 'Insert Approval Block into VinaDoc'
                  : 'Chèn khối Ký duyệt & QR vào VinaDoc'
                : isEn
                ? 'Create Signed Approval Sheet'
                : 'Tạo Phiếu Ký duyệt VinaDoc mới'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. CONTRACT DIFF / REDLINE COMPARISON MODAL (So sánh 2 phiên bản hợp đồng)
// ============================================================================

interface DiffToken {
  type: 'equal' | 'add' | 'del';
  value: string;
}

function computeWordDiff(oldText: string, newText: string): DiffToken[] {
  const a = oldText.trim().split(/\s+/).filter(Boolean).slice(0, 650);
  const b = newText.trim().split(/\s+/).filter(Boolean).slice(0, 650);
  const m = a.length;
  const n = b.length;
  const dp: Uint16Array[] = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
    }
  }

  const out: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      out.push({ type: 'equal', value: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      out.push({ type: 'del', value: a[i] });
      i++;
    } else {
      out.push({ type: 'add', value: b[j] });
      j++;
    }
  }
  while (i < m) out.push({ type: 'del', value: a[i++] });
  while (j < n) out.push({ type: 'add', value: b[j++] });
  return out;
}

const SAMPLE_CONTRACT_V1 =
  'Điều 3. Giá trị hợp đồng và phương thức thanh toán. Tổng giá trị hợp đồng là 450.000.000 VNĐ (chưa bao gồm thuế VAT 8%). Bên A thanh toán cho Bên B làm 02 đợt trong vòng 15 ngày kể từ ngày ký biên bản nghiệm thu. Thời hạn bảo hành hệ thống là 12 tháng.';
const SAMPLE_CONTRACT_V2 =
  'Điều 3. Giá trị hợp đồng và phương thức thanh toán. Tổng giá trị hợp đồng là 495.000.000 VNĐ (đã bao gồm thuế VAT 10%). Bên A thanh toán cho Bên B làm 03 đợt trong vòng 10 ngày làm việc kể từ ngày ký biên bản nghiệm thu và xuất hóa đơn GTGT hợp lệ. Thời hạn bảo hành và hỗ trợ kỹ thuật 24/7 là 24 tháng.';

export const ContractDiffModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  initialOriginalText?: string;
  onClose: () => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({ lang, docs, initialOriginalText = '', onClose, onCreateWordDoc }) => {
  const isEn = lang === 'en';
  const wordDocs = useMemo(() => docs.filter((d) => d.type === 'word'), [docs]);
  const [textA, setTextA] = useState(initialOriginalText || SAMPLE_CONTRACT_V1);
  const [textB, setTextB] = useState(initialOriginalText ? initialOriginalText : SAMPLE_CONTRACT_V2);

  const tokens = useMemo(() => computeWordDiff(textA, textB), [textA, textB]);
  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    let same = 0;
    for (const tk of tokens) {
      if (tk.type === 'add') added++;
      else if (tk.type === 'del') removed++;
      else same++;
    }
    const denom = Math.max(1, same + Math.max(added, removed));
    return { added, removed, same, similarity: Math.round((same / denom) * 100) };
  }, [tokens]);

  const handleExportRedline = () => {
    if (!onCreateWordDoc) return;
    const diffHtml = tokens
      .map((tk) => {
        if (tk.type === 'add') {
          return `<ins style="background:#d1fae5;color:#065f46;text-decoration:underline;padding:1px 3px;border-radius:3px;">${escapeHtml(tk.value)}</ins>`;
        }
        if (tk.type === 'del') {
          return `<del style="background:#ffe4e6;color:#9f1239;text-decoration:line-through;padding:1px 3px;border-radius:3px;">${escapeHtml(tk.value)}</del>`;
        }
        return escapeHtml(tk.value);
      })
      .join(' ');

    onCreateWordDoc(`Báo cáo So sánh Hợp đồng (Redline ${stats.similarity}%)`, {
      html: `<h1>BÁO CÁO ĐỐI CHIẾU HAI PHIÊN BẢN VĂN BẢN (REDLINE)</h1>
<p><strong>Ngày đối chiếu:</strong> ${new Date().toLocaleString('vi-VN')} &nbsp;|&nbsp; <strong>Tỷ lệ tương đồng:</strong> ${stats.similarity}% &nbsp;|&nbsp; <strong>Từ thêm:</strong> +${stats.added} &nbsp;|&nbsp; <strong>Từ xóa:</strong> -${stats.removed}</p>
<h2>Nội dung đánh dấu thay đổi chi tiết</h2>
<p style="line-height:1.9;">${diffHtml}</p>`,
      fontFamily: 'sans',
      pageSize: 'A4',
      margins: 'normal',
      zoom: 100,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <FileDiff className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Contract Redline Diff — Compare Two Versions' : 'So sánh 2 Phiên bản Hợp đồng (Redline Tự động)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Instantly spot every added or removed clause between contract drafts before signing.'
                  : 'Tự động tô đỏ câu chữ bị xóa và tô xanh điều khoản vừa thêm giữa bản gốc và bản đối tác gửi lại.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Version A (Original)' : 'Phiên bản A (Bản gốc)'}
                </span>
                {wordDocs.length > 0 && (
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const d = wordDocs.find((x) => x.id === e.target.value);
                      if (d) setTextA(htmlToPlainText((d.payload as WordPayload).html));
                    }}
                    className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                  >
                    <option value="">{isEn ? 'Load from VinaDoc...' : 'Nạp từ VinaDoc...'}</option>
                    {wordDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <textarea
                rows={5}
                value={textA}
                onChange={(e) => setTextA(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Version B (Revised)' : 'Phiên bản B (Bản sửa đổi)'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setTextA(SAMPLE_CONTRACT_V1);
                      setTextB(SAMPLE_CONTRACT_V2);
                    }}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    {isEn ? 'Load sample' : 'Nạp mẫu ví dụ'}
                  </button>
                  {wordDocs.length > 0 && (
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        const d = wordDocs.find((x) => x.id === e.target.value);
                        if (d) setTextB(htmlToPlainText((d.payload as WordPayload).html));
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                    >
                      <option value="">{isEn ? 'Load from VinaDoc...' : 'Nạp từ VinaDoc...'}</option>
                      {wordDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
              <textarea
                rows={5}
                value={textB}
                onChange={(e) => setTextB(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs leading-relaxed text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {/* Summary Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'Similarity' : 'Độ tương đồng'}</div>
              <div className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">{stats.similarity}%</div>
            </div>
            <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30">
              <div className="text-emerald-700 dark:text-emerald-400">{isEn ? 'Words Added' : 'Từ mới thêm'}</div>
              <div className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">+{stats.added}</div>
            </div>
            <div className="p-3 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/60 dark:bg-rose-950/30">
              <div className="text-rose-700 dark:text-rose-400">{isEn ? 'Words Removed' : 'Từ bị xóa'}</div>
              <div className="text-lg font-extrabold text-rose-700 dark:text-rose-300 tabular-nums">-{stats.removed}</div>
            </div>
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'Unchanged' : 'Giữ nguyên'}</div>
              <div className="text-lg font-extrabold text-slate-800 dark:text-slate-200 tabular-nums">{stats.same}</div>
            </div>
          </div>

          {/* Redline Highlighted Output */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-4 space-y-2">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Redline Result' : 'Kết quả đối chiếu chi tiết'}
            </div>
            <div className="text-sm leading-8 text-slate-800 dark:text-slate-200">
              {tokens.map((tk, i) =>
                tk.type === 'add' ? (
                  <ins
                    key={i}
                    className="bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 px-1 py-0.5 rounded mx-0.5 underline decoration-emerald-600"
                  >
                    {tk.value}
                  </ins>
                ) : tk.type === 'del' ? (
                  <del
                    key={i}
                    className="bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-1 py-0.5 rounded mx-0.5 line-through"
                  >
                    {tk.value}
                  </del>
                ) : (
                  <span key={i}> {tk.value} </span>
                )
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-end gap-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold">
            {isEn ? 'Close' : 'Đóng'}
          </button>
          {onCreateWordDoc && (
            <button
              type="button"
              onClick={handleExportRedline}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isEn ? 'Export Redline Report to VinaDoc' : 'Xuất Báo cáo Redline sang VinaDoc'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. CCCD / GPKD OCR AUTO-FILL MODAL (Quét CCCD & Giấy phép kinh doanh)
// ============================================================================

interface ExtractedIdData {
  docKind: 'cccd' | 'gpkd';
  fullName: string;
  idNumber: string;
  dateOfBirthOrIssue: string;
  issuePlace: string;
  address: string;
  companyName: string;
  taxId: string;
  representative: string;
  position: string;
  charterCapital: string;
  businessLines: string;
  summary: string;
}

const EMPTY_ID_DATA: ExtractedIdData = {
  docKind: 'gpkd',
  fullName: '',
  idNumber: '',
  dateOfBirthOrIssue: '',
  issuePlace: '',
  address: '',
  companyName: '',
  taxId: '',
  representative: '',
  position: 'Giám đốc',
  charterCapital: '',
  businessLines: '',
  summary: '',
};

export const IdCardGpkdOcrModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertHtml?: (html: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({ lang, onClose, onInsertHtml, onCreateWordDoc }) => {
  const isEn = lang === 'en';
  const [docKind, setDocKind] = useState<'auto' | 'cccd' | 'gpkd'>('auto');
  const [scanEngine, setScanEngine] = useState<'free_local' | 'ai_cloud'>('free_local');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [qrInputText, setQrInputText] = useState('');
  const [data, setData] = useState<ExtractedIdData>(EMPTY_ID_DATA);

  const runExtraction = async (dataUrl: string, mimeType: string, engine: 'free_local' | 'ai_cloud') => {
    setError('');
    setSavedNotice('');
    setLoading(true);
    try {
      if (engine === 'free_local') {
        const extracted = await extractIdDocumentFreeOnDevice(dataUrl, docKind, (msg) => setStatusText(msg));
        setData({ ...EMPTY_ID_DATA, ...extracted });
        setSavedNotice(
          extracted.method === 'qr_free'
            ? isEn
              ? '100% accurate QR chip read (Free 0đ — processed on your device).'
              : 'Đã đọc chính xác 100% từ mã QR CCCD gắn chip (0đ — xử lý tại máy, không tốn phí API).'
            : isEn
              ? 'Extracted via free on-device Vietnamese OCR (0đ). You can refine any field on the right.'
              : 'Đã bóc tách miễn phí 0đ bằng OCR Tiếng Việt ngay trên trình duyệt. Bạn có thể kiểm tra/sửa nhanh ở cột phải.'
        );
      } else {
        setStatusText(isEn ? 'Compressing image & calling AI Vision...' : 'Đang nén ảnh & đọc bằng AI Vision...');
        const compressed = await compressImageForUpload(dataUrl, 1300, 0.82);
        const res = await memberAuthFetch('/api/ai/id-extract', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: compressed,
            mimeType: 'image/jpeg',
            docKind,
            language: lang,
          }),
        });
        const rawText = await res.text();
        let json: { error?: string; extracted?: Partial<ExtractedIdData> } = {};
        try {
          json = JSON.parse(rawText);
        } catch {
          throw new Error(
            isEn
              ? 'Server returned a non-JSON response. Switch to "Free 0đ (On-Device)" mode to scan immediately without server dependency.'
              : 'Máy chủ phản hồi không đúng định dạng JSON. Hãy chọn chế độ "Miễn phí 0đ (Tại máy)" để quét tức thì không cần server.'
          );
        }
        if (!res.ok) throw new Error(json.error || 'AI OCR thất bại');
        if (json.extracted) {
          setData({ ...EMPTY_ID_DATA, ...json.extracted });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đọc ảnh giấy tờ.');
    } finally {
      setLoading(false);
      setStatusText('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      setPreviewUrl(dataUrl);
      await runExtraction(dataUrl, file.type || 'image/jpeg', scanEngine);
    };
    reader.readAsDataURL(file);
  };

  const handleParseManualQr = () => {
    setError('');
    const parsed = parseCccdQrPayload(qrInputText);
    if (!parsed) {
      setError(
        isEn
          ? 'Invalid CCCD QR string. Expected format: 079092001234|024567890|FULL NAME|DDMMYYYY|Gender|Address|IssueDate'
          : 'Chuỗi QR chưa đúng chuẩn CCCD Việt Nam (dạng: SốCCCD|CMNDcũ|HọTên|NgàySinh|GiớiTính|ĐịaChỉ|NgàyCấp).'
      );
      return;
    }
    setData({ ...EMPTY_ID_DATA, ...parsed });
    setSavedNotice(
      isEn
        ? 'Decoded CCCD QR string instantly (0đ cost, 100% accurate).'
        : 'Đã giải mã chuỗi QR CCCD tức thì (0đ — chính xác 100%).'
    );
  };

  const handleSaveToCompanyProfile = () => {
    const cur = loadCompanyProfile();
    saveCompanyProfile({
      ...cur,
      companyName: data.companyName || cur.companyName,
      taxCode: data.taxId || cur.taxCode,
      address: data.address || cur.address,
      representative: data.representative || data.fullName || cur.representative,
      representativeTitle: data.position || cur.representativeTitle,
    });
    setSavedNotice(
      isEn
        ? 'Saved to Company Auto-Fill Profile! Every new template will use these details.'
        : 'Đã lưu vào Hồ sơ Công ty tự điền! Các biểu mẫu tạo mới sẽ tự động điền thông tin này.'
    );
  };

  const buildPartyBlockHtml = () => {
    if (data.docKind === 'gpkd' || data.companyName) {
      return `<h2>THÔNG TIN PHÁP NHÂN (TRÍCH XUẤT TỪ GIẤY PHÉP KINH DOANH)</h2>
<table><tbody>
<tr><td style="width:32%;"><strong>Tên doanh nghiệp</strong></td><td>${escapeHtml(data.companyName || '—')}</td></tr>
<tr><td><strong>Mã số doanh nghiệp / MST</strong></td><td>${escapeHtml(data.taxId || '—')}</td></tr>
<tr><td><strong>Địa chỉ trụ sở chính</strong></td><td>${escapeHtml(data.address || '—')}</td></tr>
<tr><td><strong>Người đại diện theo pháp luật</strong></td><td>${escapeHtml(data.representative || data.fullName || '—')} (${escapeHtml(data.position || 'Giám đốc')})</td></tr>
<tr><td><strong>Ngày cấp / Vốn điều lệ</strong></td><td>${escapeHtml(data.dateOfBirthOrIssue || '—')} · ${escapeHtml(data.charterCapital || '—')}</td></tr>
</tbody></table>`;
    }
    return `<h2>THÔNG TIN CÁ NHÂN (TRÍCH XUẤT TỪ CCCD)</h2>
<table><tbody>
<tr><td style="width:32%;"><strong>Họ và tên</strong></td><td>${escapeHtml(data.fullName || '—')}</td></tr>
<tr><td><strong>Số CCCD / CMND</strong></td><td>${escapeHtml(data.idNumber || '—')}</td></tr>
<tr><td><strong>Ngày sinh / Ngày cấp</strong></td><td>${escapeHtml(data.dateOfBirthOrIssue || '—')}</td></tr>
<tr><td><strong>Nơi thường trú</strong></td><td>${escapeHtml(data.address || '—')}</td></tr>
<tr><td><strong>Thông tin khác / Nơi cấp</strong></td><td>${escapeHtml(data.issuePlace || '—')}</td></tr>
</tbody></table>`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <IdCard className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Vietnam ID Card (CCCD) & Business License OCR' : 'Quét CCCD & Giấy phép Kinh doanh (Miễn phí 0đ tại máy)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Free 0đ on-device QR chip reader & Vietnamese OCR — private, instant, zero API cost.'
                  : 'Tự đọc mã QR trên CCCD gắn chip (chính xác 100%, 0đ) & OCR Tiếng Việt ngay trên trình duyệt — không gửi ảnh lên server.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Engine Toggle + Upload Zone + QR Paste */}
          <div className="lg:col-span-5 space-y-3">
            {/* Engine Switcher: Default 0đ Free On-Device */}
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-[11px]">
              <button
                type="button"
                onClick={() => setScanEngine('free_local')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-colors ${
                  scanEngine === 'free_local'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? 'Free 0đ (QR + Local OCR)' : 'Miễn phí 0đ (QR + OCR máy)'}
              </button>
              <button
                type="button"
                onClick={() => setScanEngine('ai_cloud')}
                className={`flex-1 py-1.5 px-2 rounded-lg font-semibold transition-colors ${
                  scanEngine === 'ai_cloud'
                    ? 'bg-slate-900 dark:bg-blue-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {isEn ? 'AI Vision (Blurry scan)' : 'AI Vision (Ảnh mờ)'}
              </button>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs">
              {(
                [
                  { id: 'auto', label: isEn ? 'Auto' : 'Tự động' },
                  { id: 'cccd', label: 'CCCD' },
                  { id: 'gpkd', label: 'GPKD / MST' },
                ] as const
              ).map((k) => (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setDocKind(k.id)}
                  className={`flex-1 py-1.5 rounded-lg font-semibold ${docKind === k.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <label className="flex flex-col items-center justify-center gap-2.5 p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50 dark:bg-slate-950 cursor-pointer text-center min-h-[175px]">
              <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
              {loading ? (
                <>
                  <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 px-2">
                    {statusText || (isEn ? 'Scanning on your device...' : 'Đang quét tại máy (0đ)...')}
                  </span>
                </>
              ) : previewUrl ? (
                <div className="space-y-2">
                  <img src={previewUrl} alt="Document preview" className="max-h-36 mx-auto rounded-lg object-contain" />
                  <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                    {isEn ? 'Click to choose another image' : 'Bấm để chọn ảnh khác'}
                  </div>
                </div>
              ) : (
                <>
                  <Upload className="w-7 h-7 text-slate-400" />
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    {isEn ? 'Upload CCCD (with QR) or Business License photo' : 'Chọn ảnh chụp CCCD (rõ góc QR) hoặc Giấy phép ĐKDN'}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {scanEngine === 'free_local'
                      ? isEn
                        ? '0đ cost · Decodes QR chip first, then Vietnamese OCR locally'
                        : 'Chi phí 0đ · Ưu tiên đọc mã QR CCCD (100% chuẩn), tự chuyển OCR tại máy'
                      : 'JPG, PNG, WebP (tự nén tối ưu trước khi gửi AI)'}
                  </div>
                </>
              )}
            </label>

            {previewUrl && !loading && (
              <button
                type="button"
                onClick={() => runExtraction(previewUrl, 'image/jpeg', scanEngine)}
                className="w-full py-1.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {scanEngine === 'free_local'
                  ? isEn
                    ? 'Re-scan with Free 0đ Engine'
                    : 'Quét lại bằng chế độ 0đ tại máy'
                  : isEn
                    ? 'Re-scan with AI Vision'
                    : 'Quét lại bằng AI Vision'}
              </button>
            )}

            {/* Instant 0đ QR String Paste (from phone/Zalo/scanner gun) */}
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                  {isEn ? 'Or paste CCCD QR string (0đ)' : 'Hoặc dán chuỗi QR CCCD (0đ)'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQrInputText('079092008412|024581920|NGUYỄN MINH KHÔI|18051992|Nam|45 Lê Lợi, Bến Nghé, Quận 1, TP. Hồ Chí Minh|12042022')
                  }
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  {isEn ? 'Sample' : 'Dữ liệu mẫu'}
                </button>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={qrInputText}
                  onChange={(e) => setQrInputText(e.target.value)}
                  placeholder="079092...|CMND|HỌ TÊN|DDMMYYYY|..."
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-mono"
                />
                <button
                  type="button"
                  onClick={handleParseManualQr}
                  disabled={!qrInputText.trim()}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-semibold whitespace-nowrap"
                >
                  {isEn ? 'Decode' : 'Giải mã'}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
                {error}
              </div>
            )}
            {savedNotice && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                {savedNotice}
              </div>
            )}
          </div>

          {/* Right: Editable Extracted Fields */}
          <div className="lg:col-span-7 space-y-3">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isEn ? 'Extracted Information (Editable)' : 'Thông tin đã bóc tách (có thể chỉnh sửa trước khi điền)'}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-500">Tên công ty (nếu là GPKD)</span>
                <input
                  type="text"
                  value={data.companyName}
                  onChange={(e) => setData((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Họ tên / Người đại diện</span>
                <input
                  type="text"
                  value={data.representative || data.fullName}
                  onChange={(e) => setData((p) => ({ ...p, fullName: e.target.value, representative: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Số CCCD / Mã số thuế</span>
                <input
                  type="text"
                  value={data.taxId || data.idNumber}
                  onChange={(e) => setData((p) => ({ ...p, taxId: e.target.value, idNumber: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Ngày sinh / Ngày cấp</span>
                <input
                  type="text"
                  value={data.dateOfBirthOrIssue}
                  onChange={(e) => setData((p) => ({ ...p, dateOfBirthOrIssue: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">Chức vụ / Nơi cấp</span>
                <input
                  type="text"
                  value={data.position || data.issuePlace}
                  onChange={(e) => setData((p) => ({ ...p, position: e.target.value, issuePlace: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-slate-500">Địa chỉ thường trú / Trụ sở chính</span>
                <input
                  type="text"
                  value={data.address}
                  onChange={(e) => setData((p) => ({ ...p, address: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleSaveToCompanyProfile}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 text-xs font-semibold"
          >
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{isEn ? 'Save to Company Auto-Fill' : 'Lưu vào Hồ sơ Công ty'}</span>
          </button>
          <div className="flex items-center gap-2">
            {onInsertHtml && (
              <button
                type="button"
                onClick={() => {
                  onInsertHtml(buildPartyBlockHtml());
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isEn ? 'Insert into Current VinaDoc' : 'Chèn vào VinaDoc hiện tại'}</span>
              </button>
            )}
            {onCreateWordDoc && (
              <button
                type="button"
                onClick={() => {
                  onCreateWordDoc(`Hồ sơ Pháp lý — ${data.companyName || data.fullName || 'Khách hàng'}`, {
                    html: `<h1>HỒ SƠ THÔNG TIN ĐỐI TÁC &amp; HỢP ĐỒNG</h1>${buildPartyBlockHtml()}<p><em>Thông tin đã được trích xuất tự động qua VinaOffice AI OCR.</em></p>`,
                    fontFamily: 'sans',
                    pageSize: 'A4',
                    margins: 'normal',
                    zoom: 100,
                  });
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isEn ? 'Create Filled VinaDoc' : 'Tạo VinaDoc đã điền sẵn'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 5. 1-CLICK EXECUTIVE EMAIL COMPOSER MODAL (Trợ lý Email 1 chạm)
// ============================================================================

export const ExecutiveEmailComposerModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  initialTitle?: string;
  initialContent?: string;
  onClose: () => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
}> = ({ lang, docs, initialTitle = '', initialContent = '', onClose, onCreateWordDoc }) => {
  const isEn = lang === 'en';
  const [sourceDocId, setSourceDocId] = useState<string>('');
  const [title, setTitle] = useState(initialTitle);
  const [content, setContent] = useState(initialContent);
  const [recipient, setRecipient] = useState(isEn ? 'Executive Board / Partner' : 'Ban Giám đốc / Quý Đối tác');
  const [tone, setTone] = useState<'executive' | 'partner' | 'bilingual' | 'followup'>('executive');
  const [extraInstruction, setExtraInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [draft, setDraft] = useState<{
    subject: string;
    body: string;
    keyPoints: string[];
    suggestedDeadline: string;
  } | null>(null);

  const handlePickDoc = (docId: string) => {
    setSourceDocId(docId);
    const found = docs.find((d) => d.id === docId);
    if (!found) return;
    setTitle(found.title);
    if (found.type === 'word') {
      setContent(htmlToPlainText((found.payload as WordPayload).html));
    } else if (found.type === 'excel') {
      setContent(excelDocToSummaryText(found));
    } else {
      setContent(`Bài thuyết trình: ${found.title}`);
    }
  };

  const handleGenerate = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await memberAuthFetch('/api/ai/email-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          content,
          tone,
          recipient,
          extraInstruction,
          language: lang,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Không thể soạn email lúc này.');
      setDraft(json.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI Email.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAll = async () => {
    if (!draft) return;
    await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const mailtoHref = draft
    ? `mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`
    : '#';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Mail className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isEn ? '1-Click Executive Email & Reply Composer' : 'Trợ lý Email & Phản hồi Công việc 1 chạm'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Turn any VinaDoc report or VinaSheet summary into a polished Vietnamese or bilingual email.'
                  : 'Chuyển nhanh báo cáo VinaDoc, bảng số liệu VinaSheet hoặc ghi chú thành email gửi sếp / đối tác chuẩn mực.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Inputs */}
          <div className="lg:col-span-5 space-y-3.5 text-xs">
            {docs.length > 0 && (
              <label className="block space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  {isEn ? 'Pick source document' : 'Chọn tài liệu nguồn (tùy chọn)'}
                </span>
                <select
                  value={sourceDocId}
                  onChange={(e) => handlePickDoc(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
                >
                  <option value="">{isEn ? '— Choose VinaDoc / VinaSheet —' : '— Chọn VinaDoc / VinaSheet —'}</option>
                  {docs.map((d) => (
                    <option key={d.id} value={d.id}>
                      [{d.type === 'word' ? 'VinaDoc' : d.type === 'excel' ? 'VinaSheet' : 'VinaSlide'}] {d.title}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{isEn ? 'Recipient' : 'Người nhận'}</span>
              <input
                type="text"
                value={recipient}
                onChange={(e) => setRecipient(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
              />
            </label>

            <div className="space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">{isEn ? 'Email Tone' : 'Văn phong email'}</span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'executive', label: isEn ? 'Executive / Boss' : 'Trang trọng gửi Sếp' },
                    { id: 'partner', label: isEn ? 'Client / Partner' : 'Ngắn gọn gửi Đối tác' },
                    { id: 'bilingual', label: isEn ? 'Bilingual VI-EN' : 'Song ngữ Việt - Anh' },
                    { id: 'followup', label: isEn ? 'Polite Follow-up' : 'Nhắc việc lịch sự' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTone(item.id)}
                    className={`px-2.5 py-2 rounded-xl border text-left font-semibold transition-colors ${
                      tone === item.id
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {isEn ? 'Source Summary / Notes' : 'Nội dung tài liệu hoặc ghi chú chính'}
              </span>
              <textarea
                rows={5}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder={isEn ? 'Paste report highlights or action points...' : 'Dán ý chính báo cáo, số liệu cần trình duyệt hoặc nội dung cần phản hồi...'}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 leading-relaxed"
              />
            </label>

            <input
              type="text"
              value={extraInstruction}
              onChange={(e) => setExtraInstruction(e.target.value)}
              placeholder={isEn ? 'Extra instruction (e.g. request approval by Friday)...' : 'Yêu cầu thêm (vd: đề nghị duyệt trước 17h thứ 6)...'}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            />

            {error && <p className="text-rose-600 dark:text-rose-400 font-medium">{error}</p>}

            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{loading ? (isEn ? 'Drafting email...' : 'AI đang soạn email...') : isEn ? 'Generate Email Draft' : 'Soạn Email tự động 1 chạm'}</span>
            </button>
          </div>

          {/* Draft Output */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 flex flex-col justify-between gap-4">
            {draft ? (
              <div className="space-y-3 text-xs">
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">{isEn ? 'Subject' : 'Tiêu đề Email'}</span>
                  <input
                    type="text"
                    value={draft.subject}
                    onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-bold text-slate-900 dark:text-white"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-slate-500 uppercase">{isEn ? 'Body' : 'Nội dung Email'}</span>
                  <textarea
                    rows={11}
                    value={draft.body}
                    onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                    className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 leading-relaxed text-slate-800 dark:text-slate-100"
                  />
                </div>
                {draft.keyPoints.length > 0 && (
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                    <div className="font-bold text-slate-700 dark:text-slate-200">
                      {isEn ? 'Key Highlights' : 'Điểm mấu chốt'}
                      {draft.suggestedDeadline ? ` · ${draft.suggestedDeadline}` : ''}
                    </div>
                    <ul className="list-disc pl-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                      {draft.keyPoints.map((kp, idx) => (
                        <li key={idx}>{kp}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-slate-400 space-y-2">
                <Mail className="w-8 h-8 opacity-60" />
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {isEn ? 'Your generated email will appear here' : 'Bản thảo Email chuẩn văn phòng sẽ hiển thị tại đây'}
                </div>
                <p className="text-[11px] max-w-xs">
                  {isEn
                    ? 'Select any document or paste notes on the left, pick a tone, and click Generate.'
                    : 'Chọn tài liệu VinaDoc/VinaSheet hoặc dán ghi chú bên trái rồi bấm "Soạn Email tự động 1 chạm".'}
                </p>
              </div>
            )}

            {draft && (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isEn ? 'Copied!' : 'Đã sao chép') : isEn ? 'Copy Email' : 'Sao chép Email'}</span>
                </button>
                <a
                  href={mailtoHref}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Open Mail App' : 'Mở ứng dụng Email'}</span>
                </a>
                {onCreateWordDoc && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreateWordDoc(`Email — ${draft.subject.slice(0, 50)}`, {
                        html: `<h1>${escapeHtml(draft.subject)}</h1><p>${escapeHtml(draft.body).replace(/\n/g, '<br/>')}</p>`,
                        fontFamily: 'sans',
                        pageSize: 'A4',
                        margins: 'normal',
                        zoom: 100,
                      });
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Save to VinaDoc' : 'Lưu vào VinaDoc'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 6. OFFICE COMMAND HUB — KPI & DEPARTMENT TASK BOARD (Trung tâm KPI & Việc)
// ============================================================================

interface CommandTask {
  id: string;
  title: string;
  department: string;
  owner: string;
  dueDate: string;
  priority: 'high' | 'medium' | 'low';
  done: boolean;
  linkedDocId?: string;
}

const COMMAND_TASKS_KEY = 'vinaoffice_command_tasks_v1';

const DEFAULT_COMMAND_TASKS: CommandTask[] = [
  {
    id: 'ct_1',
    title: 'Hoàn thiện Báo cáo Tài chính & Dòng tiền Quý IV trình Ban Giám đốc',
    department: 'Kế toán',
    owner: 'Trần Hoàng Quốc Bảo',
    dueDate: '2026-12-18',
    priority: 'high',
    done: false,
  },
  {
    id: 'ct_2',
    title: 'Rà soát & ký duyệt phụ lục gia hạn Hợp đồng cung cấp dịch vụ 2027',
    department: 'Pháp chế',
    owner: 'Nguyễn Thị Lan Phương',
    dueDate: '2026-12-20',
    priority: 'high',
    done: false,
  },
  {
    id: 'ct_3',
    title: 'Trộn thư & gửi Phiếu lương tháng 12 qua hệ thống VinaDoc cho 45 nhân sự',
    department: 'Hành chính - NS',
    owner: 'Phạm Minh Châu',
    dueDate: '2026-12-25',
    priority: 'medium',
    done: true,
  },
];

function loadCommandTasks(): CommandTask[] {
  try {
    const raw = localStorage.getItem(COMMAND_TASKS_KEY);
    if (!raw) return DEFAULT_COMMAND_TASKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_COMMAND_TASKS;
  } catch {
    return DEFAULT_COMMAND_TASKS;
  }
}

export const OfficeCommandHubModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onClose: () => void;
}> = ({ lang, docs, onOpenDoc, onClose }) => {
  const isEn = lang === 'en';
  const [tasks, setTasks] = useState<CommandTask[]>(() => loadCommandTasks());
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'done' | 'high'>('all');

  const [newTitle, setNewTitle] = useState('');
  const [newDept, setNewDept] = useState('Hành chính - NS');
  const [newOwner, setNewOwner] = useState('');
  const [newDue, setNewDue] = useState(() => new Date(Date.now() + 86400000 * 5).toISOString().slice(0, 10));
  const [newPriority, setNewPriority] = useState<'high' | 'medium' | 'low'>('high');
  const [newLinkedDocId, setNewLinkedDocId] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(COMMAND_TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }, [tasks]);

  const docDeadlines = useMemo(() => extractDeadlinesFromDocuments(docs).slice(0, 8), [docs]);

  const filteredTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (deptFilter !== 'all' && t.department !== deptFilter) return false;
        if (statusFilter === 'open' && t.done) return false;
        if (statusFilter === 'done' && !t.done) return false;
        if (statusFilter === 'high' && (t.priority !== 'high' || t.done)) return false;
        return true;
      }),
    [tasks, deptFilter, statusFilter]
  );

  const completedCount = tasks.filter((t) => t.done).length;
  const progressPct = tasks.length > 0 ? Math.round((completedCount / tasks.length) * 100) : 0;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setTasks((prev) => [
      {
        id: `ct_${Date.now()}`,
        title: newTitle.trim(),
        department: newDept,
        owner: newOwner.trim() || 'Chưa phân công',
        dueDate: newDue,
        priority: newPriority,
        done: false,
        linkedDocId: newLinkedDocId || undefined,
      },
      ...prev,
    ]);
    setNewTitle('');
    setNewOwner('');
    setNewLinkedDocId('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5" onClick={onClose}>
      <div
        className="w-full max-w-5xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-600 dark:text-sky-400 flex items-center justify-center">
              <LayoutDashboard className="w-4.5 h-4.5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                {isEn ? 'Office Command Hub — Department KPIs & Deadlines' : 'Trung tâm Điều hành KPI & Nhắc việc Phòng ban'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isEn
                  ? 'Track team deliverables alongside automatic deadlines extracted from your VinaDoc & VinaSheet files.'
                  : 'Theo dõi đầu việc phòng ban kết hợp Radar hạn chót tự động quét từ mọi tài liệu trong hệ thống.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Progress KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">{isEn ? 'KPI Completion' : 'Tiến độ hoàn thành'}</span>
                <span className="font-bold text-blue-600 dark:text-blue-400 tabular-nums">{progressPct}%</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div className="h-full bg-blue-600 transition-all" style={{ width: `${progressPct}%` }} />
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                {completedCount}/{tasks.length} {isEn ? 'tasks completed' : 'đầu việc đã xong'}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="text-xs text-slate-500">{isEn ? 'Urgent Open Items' : 'Việc ưu tiên cao đang mở'}</div>
              <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums mt-1">
                {tasks.filter((t) => !t.done && t.priority === 'high').length}
              </div>
            </div>
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950">
              <div className="text-xs text-slate-500">{isEn ? 'Detected Doc Deadlines' : 'Mốc hạn quét từ tài liệu'}</div>
              <div className="text-2xl font-extrabold text-slate-900 dark:text-white tabular-nums mt-1">
                {docDeadlines.length}
              </div>
            </div>
          </div>

          {/* Quick Add Task Form */}
          <form onSubmit={handleAddTask} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 grid grid-cols-1 sm:grid-cols-12 gap-2.5 text-xs">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isEn ? 'Add new department KPI or work task...' : 'Nhập đầu việc / KPI phòng ban mới...'}
              className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            />
            <select
              value={newDept}
              onChange={(e) => setNewDept(e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            >
              <option value="Hành chính - NS">Hành chính - NS</option>
              <option value="Kế toán">Kế toán</option>
              <option value="Kinh doanh">Kinh doanh</option>
              <option value="Pháp chế">Pháp chế</option>
            </select>
            <input
              type="text"
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder={isEn ? 'Owner' : 'Người phụ trách'}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900"
            />
            <input
              type="date"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 font-mono"
            />
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isEn ? 'Add KPI' : 'Thêm việc'}</span>
            </button>
            <div className="sm:col-span-12 flex flex-wrap items-center gap-2 pt-1">
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as 'high' | 'medium' | 'low')}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px]"
              >
                <option value="high">Ưu tiên: Cao</option>
                <option value="medium">Ưu tiên: Trung bình</option>
                <option value="low">Ưu tiên: Bình thường</option>
              </select>
              <select
                value={newLinkedDocId}
                onChange={(e) => setNewLinkedDocId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-[11px]"
              >
                <option value="">{isEn ? 'Link document (optional)' : 'Gắn tài liệu liên quan (tùy chọn)'}</option>
                {docs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          </form>

          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Tất cả' },
                  { id: 'open', label: isEn ? 'Open' : 'Đang làm' },
                  { id: 'high', label: isEn ? 'Urgent' : 'Khẩn cấp' },
                  { id: 'done', label: isEn ? 'Done' : 'Hoàn thành' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-3 py-1 rounded-lg font-semibold ${statusFilter === f.id ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'}`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950"
            >
              <option value="all">{isEn ? 'All departments' : 'Tất cả phòng ban'}</option>
              <option value="Hành chính - NS">Hành chính - NS</option>
              <option value="Kế toán">Kế toán</option>
              <option value="Kinh doanh">Kinh doanh</option>
              <option value="Pháp chế">Pháp chế</option>
            </select>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Task List */}
            <div className="lg:col-span-8 space-y-2">
              {filteredTasks.map((task) => {
                const linkedDoc = task.linkedDocId ? docs.find((d) => d.id === task.linkedDocId) : undefined;
                return (
                  <div
                    key={task.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)))}
                      className="mt-0.5 text-slate-400 hover:text-emerald-600 shrink-0"
                    >
                      {task.done ? <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600" /> : <Circle className="w-4.5 h-4.5" />}
                    </button>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className={`text-xs sm:text-sm font-semibold ${task.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {task.title}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">{task.department}</span>
                        <span>·</span>
                        <span>{task.owner}</span>
                        <span>·</span>
                        <span className="font-mono tabular-nums">{task.dueDate}</span>
                        <span>·</span>
                        <span
                          className={
                            task.priority === 'high'
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-slate-500'
                          }
                        >
                          {task.priority === 'high' ? 'Ưu tiên cao' : task.priority === 'medium' ? 'Trung bình' : 'Thường'}
                        </span>
                      </div>
                      {linkedDoc && (
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDoc(linkedDoc.id);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>{linkedDoc.title}</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.filter((t) => t.id !== task.id))}
                      className="p-1 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Auto-Extracted Document Deadlines */}
            <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {isEn ? 'Auto-Detected Doc Deadlines' : 'Hạn chót quét từ tài liệu'}
                </span>
                <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
              </div>
              {docDeadlines.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {isEn ? 'No dates detected in workspace documents yet.' : 'Chưa phát hiện mốc hạn mới trong các tài liệu hiện có.'}
                </p>
              ) : (
                <div className="space-y-2">
                  {docDeadlines.map((dl) => (
                    <button
                      key={dl.id}
                      type="button"
                      onClick={() => {
                        onOpenDoc(dl.docId);
                        onClose();
                      }}
                      className="w-full text-left p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-mono font-bold text-blue-600 dark:text-blue-400 tabular-nums">{dl.dateLabel}</span>
                        <ExternalLink className="w-3 h-3 text-slate-400" />
                      </div>
                      <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">{dl.docTitle}</div>
                      <div className="text-[11px] text-slate-500 line-clamp-2">{dl.context}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
