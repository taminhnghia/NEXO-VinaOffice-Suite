import React, { useEffect, useMemo, useState } from 'react';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Loader2,
  QrCode,
  Stamp,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaBatchSignZipModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose: () => void;
}

interface BatchTemplate {
  id: string;
  labelVi: string;
  labelEn: string;
  docTitlePrefix: string;
  bodyTemplate: string;
}

const TEMPLATES: BatchTemplate[] = [
  {
    id: 'labor_decision',
    labelVi: 'Quyết định Nhân sự / Bổ nhiệm',
    labelEn: 'HR Decision / Appointment',
    docTitlePrefix: 'QD_NhanSu',
    bodyTemplate: `<h2 style="text-align:center;margin:12px 0 4px;">QUYẾT ĐỊNH</h2>
<p style="text-align:center;margin:0 0 14px;"><em>V/v: {{NoiDung}} cho Ông/Bà {{HoTen}}</em></p>
<p><strong>Điều 1.</strong> Chấp thuận {{NoiDung}} đối với Ông/Bà <strong>{{HoTen}}</strong> — Chức vụ: <strong>{{ChucVu}}</strong>, Phòng/Ban: <strong>{{PhongBan}}</strong>, Mã hồ sơ: <strong>{{MaHoSo}}</strong>.</p>
<p><strong>Điều 2.</strong> Mức thu nhập / Giá trị áp dụng: <strong>{{SoTien}}</strong> kể từ ngày <strong>{{NgayHieuLuc}}</strong>.</p>
<p><strong>Điều 3.</strong> Các phòng ban liên quan và Ông/Bà {{HoTen}} chịu trách nhiệm thi hành Quyết định này.</p>`,
  },
  {
    id: 'handover_cert',
    labelVi: 'Giấy Xác nhận Công tác / Thu nhập',
    labelEn: 'Employment & Income Confirmation',
    docTitlePrefix: 'GXN_CongTac',
    bodyTemplate: `<h2 style="text-align:center;margin:12px 0 12px;">GIẤY XÁC NHẬN CÔNG TÁC</h2>
<p>Đơn vị xác nhận Ông/Bà <strong>{{HoTen}}</strong> (Mã nhân sự: <strong>{{MaHoSo}}</strong>) hiện đang công tác tại bộ phận <strong>{{PhongBan}}</strong> với chức danh <strong>{{ChucVu}}</strong>.</p>
<p>Thu nhập bình quân / Mức lương hiện tại: <strong>{{SoTien}}</strong>. Thời điểm hiệu lực xác nhận: <strong>{{NgayHieuLuc}}</strong>.</p>
<p>Nội dung bổ sung: {{NoiDung}}. Giấy xác nhận có giá trị phục vụ thủ tục hành chính và giao dịch theo quy định.</p>`,
  },
  {
    id: 'debt_notice',
    labelVi: 'Thông báo Đối chiếu Công nợ / Thanh toán',
    labelEn: 'Payment & Receivable Notice',
    docTitlePrefix: 'TB_CongNo',
    bodyTemplate: `<h2 style="text-align:center;margin:12px 0 12px;">THÔNG BÁO ĐỐI CHIẾU &amp; THANH TOÁN</h2>
<p>Kính gửi: <strong>{{HoTen}}</strong> — {{ChucVu}} ({{PhongBan}})</p>
<p>Căn cứ hợp đồng / mã hồ sơ <strong>{{MaHoSo}}</strong> về việc <em>{{NoiDung}}</em>, chúng tôi trân trọng thông báo số tiền cần thanh toán là <strong>{{SoTien}}</strong>.</p>
<p>Thời hạn thanh toán dự kiến: <strong>{{NgayHieuLuc}}</strong>. Vui lòng đối chiếu mã QR xác thực bên dưới khi thực hiện chuyển khoản hoặc ký xác nhận.</p>`,
  },
];

const SAMPLE_CSV = `MaHoSo,HoTen,ChucVu,PhongBan,SoTien,NgayHieuLuc,NoiDung
HS-2026-01,Nguyễn Minh Anh,Trưởng nhóm Kinh doanh,Khối Thương mại,28.500.000 VNĐ,01/05/2026,Điều chỉnh thu nhập định kỳ Quý II
HS-2026-02,Trần Quốc Bảo,Kỹ sư Phần mềm,Khối Công nghệ,34.000.000 VNĐ,01/05/2026,Bổ nhiệm Trưởng nhóm Kỹ thuật
HS-2026-03,Lê Thị Thu Hà,Chuyên viên Kế toán,Phòng Tài chính,21.000.000 VNĐ,05/05/2026,Xác nhận công tác & thu nhập`;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function sanitizeFilename(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, (m) => (m === 'đ' ? 'd' : 'D'))
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'ho_so';
}

function parseDelimitedText(raw: string): { headers: string[]; rows: Record<string, string>[] } {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { headers: [], rows: [] };
  const delimiter = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : ',';
  const splitLine = (line: string) =>
    line.split(delimiter).map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
  const headers = splitLine(lines[0]).filter(Boolean);
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    if (cols.every((c) => !c)) continue;
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function extractRowsFromSheetDoc(doc: OfficeDocument): { headers: string[]; rows: Record<string, string>[] } {
  if (doc.type !== 'excel') return { headers: [], rows: [] };
  const payload = doc.payload as ExcelPayload;
  const sheet = payload.sheets.find((s) => s.id === payload.activeSheetId) || payload.sheets[0];
  if (!sheet) return { headers: [], rows: [] };

  const colLetters = new Set<string>();
  let maxRow = 1;
  Object.keys(sheet.cells).forEach((key) => {
    const m = key.match(/^([A-Z]+)(\d+)$/);
    if (!m) return;
    colLetters.add(m[1]);
    const r = Number(m[2]);
    if (r > maxRow) maxRow = r;
  });

  const sortedCols = Array.from(colLetters).sort((a, b) =>
    a.length !== b.length ? a.length - b.length : a.localeCompare(b)
  );
  const headers = sortedCols
    .map((col, idx) => (sheet.cells[`${col}1`] || `Cot${idx + 1}`).trim())
    .filter(Boolean);

  const rows: Record<string, string>[] = [];
  for (let r = 2; r <= Math.min(maxRow, 500); r++) {
    const rowObj: Record<string, string> = {};
    let hasValue = false;
    sortedCols.forEach((col, idx) => {
      const h = headers[idx] || `Cot${idx + 1}`;
      const val = (sheet.cells[`${col}${r}`] || '').trim();
      if (val) hasValue = true;
      rowObj[h] = val;
    });
    if (hasValue) rows.push(rowObj);
  }
  return { headers, rows };
}

function buildRedSealSvg(topLine: string, bottomLine: string, centerCode: string): string {
  const safeTop = escapeHtml(topLine.slice(0, 34).toUpperCase());
  const safeBottom = escapeHtml(bottomLine.slice(0, 28).toUpperCase());
  const safeCode = escapeHtml(centerCode.slice(0, 18));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" style="display:inline-block;opacity:0.92;transform:rotate(-8deg);">
  <circle cx="64" cy="64" r="59" fill="none" stroke="#c81e1e" stroke-width="3.2"/>
  <circle cx="64" cy="64" r="53" fill="none" stroke="#c81e1e" stroke-width="1.2"/>
  <circle cx="64" cy="64" r="37" fill="none" stroke="#c81e1e" stroke-width="1"/>
  <defs>
    <path id="topArc" d="M 20,64 A 44,44 0 1,1 108,64"/>
    <path id="botArc" d="M 108,64 A 44,44 0 1,1 20,64"/>
  </defs>
  <text fill="#c81e1e" font-size="7.4" font-weight="700" font-family="sans-serif" letter-spacing="0.5">
    <textPath href="#topArc" startOffset="50%" text-anchor="middle">${safeTop}</textPath>
  </text>
  <text fill="#c81e1e" font-size="6.8" font-weight="700" font-family="sans-serif" letter-spacing="0.4">
    <textPath href="#botArc" startOffset="50%" text-anchor="middle">${safeBottom}</textPath>
  </text>
  <text x="64" y="61" text-anchor="middle" fill="#c81e1e" font-size="9.5" font-weight="800" font-family="sans-serif">ĐÃ KÝ SỐ</text>
  <text x="64" y="74" text-anchor="middle" fill="#c81e1e" font-size="7.5" font-weight="600" font-family="monospace">${safeCode}</text>
</svg>`;
}

export const VinaBatchSignZipModal: React.FC<VinaBatchSignZipModalProps> = ({
  lang,
  officeDocs,
  onCreateWordDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = useMemo(() => getActiveBrandKit(), []);
  const excelDocs = useMemo(() => officeDocs.filter((d) => d.type === 'excel'), [officeDocs]);

  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(TEMPLATES[0].id);
  const [bodyTemplate, setBodyTemplate] = useState<string>(TEMPLATES[0].bodyTemplate);
  const [rawDataText, setRawDataText] = useState<string>(SAMPLE_CSV);
  const [selectedSheetDocId, setSelectedSheetDocId] = useState<string>('');
  const [includeSeal, setIncludeSeal] = useState<boolean>(true);
  const [includeQr, setIncludeQr] = useState<boolean>(true);
  const [sealTop, setSealTop] = useState<string>(brandKit.sealLineTop || brandKit.companyName);
  const [sealBottom, setSealBottom] = useState<string>(brandKit.sealLineBottom || `MST: ${brandKit.taxCode}`);
  const [signerName, setSignerName] = useState<string>(brandKit.representative);
  const [signerTitle, setSignerTitle] = useState<string>(brandKit.representativeTitle);
  const [previewIdx, setPreviewIdx] = useState<number>(0);
  const [previewQrDataUrl, setPreviewQrDataUrl] = useState<string>('');
  const [isExportingZip, setIsExportingZip] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const parsed = useMemo(() => parseDelimitedText(rawDataText), [rawDataText]);
  const safeIndex = parsed.rows.length > 0 ? Math.min(previewIdx, parsed.rows.length - 1) : 0;
  const activeRow = parsed.rows[safeIndex] || null;
  const activeTemplate = TEMPLATES.find((t) => t.id === selectedTemplateId) || TEMPLATES[0];

  useEffect(() => {
    let cancelled = false;
    if (!includeQr || !activeRow) {
      setPreviewQrDataUrl('');
      return;
    }
    const verifyText = `VINAOFFICE-VERIFY|${brandKit.taxCode}|${activeRow.MaHoSo || safeIndex + 1}|${activeRow.HoTen || ''}|${new Date().toISOString().slice(0, 10)}`;
    QRCode.toDataURL(verifyText, { width: 112, margin: 1 })
      .then((url) => {
        if (!cancelled) setPreviewQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPreviewQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [includeQr, activeRow, brandKit.taxCode, safeIndex]);

  const handleLoadFromSheet = (docId: string) => {
    setSelectedSheetDocId(docId);
    const doc = excelDocs.find((d) => d.id === docId);
    if (!doc) return;
    const extracted = extractRowsFromSheetDoc(doc);
    if (extracted.headers.length === 0 || extracted.rows.length === 0) {
      setStatusMessage(
        isVi ? 'Bảng tính chưa có dữ liệu dòng (hàng 1 là tiêu đề, từ hàng 2 là bản ghi).' : 'Selected sheet has no data rows.'
      );
      return;
    }
    const csvLines = [
      extracted.headers.join(','),
      ...extracted.rows.map((r) => extracted.headers.map((h) => (r[h] || '').replace(/,/g, ' ')).join(',')),
    ];
    setRawDataText(csvLines.join('\n'));
    setPreviewIdx(0);
    setStatusMessage(
      isVi
        ? `Đã nạp ${extracted.rows.length} bản ghi từ "${doc.title}".`
        : `Loaded ${extracted.rows.length} rows from "${doc.title}".`
    );
  };

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawDataText(reader.result);
        setPreviewIdx(0);
        setStatusMessage(isVi ? `Đã nạp tệp ${file.name}.` : `Imported ${file.name}.`);
      }
    };
    reader.readAsText(file, 'utf-8');
  };

  const renderRecordHtml = (row: Record<string, string>, idx: number, qrUrl: string): string => {
    let body = bodyTemplate;
    Object.entries(row).forEach(([key, val]) => {
      const re = new RegExp(`{{\\s*${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*}}`, 'g');
      body = body.replace(re, escapeHtml(val || ''));
    });
    body = body.replace(/{{[^}]+}}/g, '...');

    const code = row.MaHoSo || row[parsed.headers[0]] || `HS-${String(idx + 1).padStart(3, '0')}`;
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const sealSvg = includeSeal ? buildRedSealSvg(sealTop, sealBottom, code) : '';
    const qrBlock =
      includeQr && qrUrl
        ? `<div style="display:flex;align-items:center;gap:10px;border:1px solid #e2e8f0;padding:8px 10px;border-radius:6px;background:#f8fafc;">
            <img src="${qrUrl}" alt="QR" style="width:68px;height:68px;display:block;"/>
            <div style="font-size:11px;line-height:1.4;color:#475569;">
              <div style="font-weight:700;color:#0f172a;">Mã xác thực hồ sơ</div>
              <div>Mã: <strong>${escapeHtml(code)}</strong></div>
              <div>MST: ${escapeHtml(brandKit.taxCode)}</div>
              <div>Ngày ký: ${todayStr}</div>
            </div>
          </div>`
        : '';

    return `<div style="font-family:'${escapeHtml(brandKit.fontFamily)}',Arial,sans-serif;color:#0f172a;max-width:740px;margin:0 auto;padding:28px 32px;background:#ffffff;border:1px solid #e2e8f0;">
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:12px;margin-bottom:18px;">
    <div style="display:flex;align-items:center;gap:12px;">
      ${brandKit.logoDataUrl ? `<img src="${brandKit.logoDataUrl}" alt="Logo" style="height:40px;max-width:110px;object-fit:contain;"/>` : ''}
      <div>
        <div style="font-size:13px;font-weight:800;color:${escapeHtml(brandKit.primaryColor)};text-transform:uppercase;">${escapeHtml(brandKit.companyName)}</div>
        <div style="font-size:11px;color:#475569;">MST: ${escapeHtml(brandKit.taxCode)} · ${escapeHtml(brandKit.address)}</div>
      </div>
    </div>
    <div style="text-align:right;font-size:11px;color:#475569;">
      <div>Số: <strong>${escapeHtml(code)}</strong></div>
      <div>Ngày ${todayStr}</div>
    </div>
  </div>
  <div style="font-size:14px;line-height:1.7;">${body}</div>
  <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:28px;gap:16px;">
    <div>${qrBlock}</div>
    <div style="text-align:center;min-width:210px;">
      <div style="font-size:12px;font-weight:700;text-transform:uppercase;">${escapeHtml(signerTitle)}</div>
      <div style="margin:6px 0;min-height:92px;display:flex;align-items:center;justify-content:center;">${sealSvg}</div>
      <div style="font-size:13px;font-weight:700;">${escapeHtml(signerName)}</div>
    </div>
  </div>
  <div style="margin-top:20px;padding-top:8px;border-top:1px solid #e2e8f0;font-size:10.5px;color:#64748b;display:flex;justify-content:space-between;">
    <span>${escapeHtml(brandKit.footerText)}</span>
    <span>${escapeHtml(brandKit.website)} · ${escapeHtml(brandKit.phone)}</span>
  </div>
</div>`;
  };

  const handleExportZip = async () => {
    if (parsed.rows.length === 0) return;
    setIsExportingZip(true);
    setStatusMessage('');
    try {
      const zip = new JSZip();
      const indexRows: string[] = [];

      for (let i = 0; i < parsed.rows.length; i++) {
        const row = parsed.rows[i];
        const code = row.MaHoSo || row[parsed.headers[0]] || `HS-${String(i + 1).padStart(3, '0')}`;
        const person = row.HoTen || row[parsed.headers[1]] || `BanGhi_${i + 1}`;
        let qrUrl = '';
        if (includeQr) {
          const verifyText = `VINAOFFICE-VERIFY|${brandKit.taxCode}|${code}|${person}|${new Date().toISOString().slice(0, 10)}`;
          qrUrl = await QRCode.toDataURL(verifyText, { width: 120, margin: 1 });
        }
        const docFragment = renderRecordHtml(row, i, qrUrl);
        const fullHtml = `<!DOCTYPE html><html lang="vi"><head><meta charset="utf-8"/><title>${escapeHtml(code)} - ${escapeHtml(person)}</title><style>@page{size:A4;margin:12mm;}body{margin:0;background:#f8fafc;padding:16px;}@media print{body{background:#fff;padding:0;}}</style></head><body>${docFragment}</body></html>`;
        const fileName = `${String(i + 1).padStart(2, '0')}_${activeTemplate.docTitlePrefix}_${sanitizeFilename(code)}_${sanitizeFilename(person)}.html`;
        zip.file(fileName, fullHtml);
        indexRows.push(`${i + 1},${code},"${person.replace(/"/g, '""')}",${fileName}`);
      }

      zip.file('00_Danh_Sach_Ho_So.csv', `\uFEFFSTT,MaHoSo,DoiTuong,TenTep\n${indexRows.join('\n')}`);
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `VinaSign_${activeTemplate.docTitlePrefix}_${parsed.rows.length}_HoSo.zip`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);

      setStatusMessage(
        isVi
          ? `Đã đóng gói ${parsed.rows.length} hồ sơ có dấu mộc & QR vào tệp ZIP sẵn sàng in PDF.`
          : `Exported ${parsed.rows.length} stamped & QR-verified documents to ZIP.`
      );
    } catch {
      setStatusMessage(isVi ? 'Không thể đóng gói ZIP, vui lòng kiểm tra lại dữ liệu.' : 'ZIP export failed.');
    } finally {
      setIsExportingZip(false);
    }
  };

  const handleExportMergedVinaDoc = async () => {
    if (parsed.rows.length === 0) return;
    const chunks: string[] = [];
    for (let i = 0; i < parsed.rows.length; i++) {
      const row = parsed.rows[i];
      const code = row.MaHoSo || row[parsed.headers[0]] || `HS-${i + 1}`;
      const qrUrl = includeQr
        ? await QRCode.toDataURL(`VINAOFFICE-VERIFY|${brandKit.taxCode}|${code}`, { width: 100, margin: 1 })
        : '';
      chunks.push(renderRecordHtml(row, i, qrUrl));
      if (i < parsed.rows.length - 1) {
        chunks.push('<div style="page-break-after:always;height:20px;"></div>');
      }
    }
    const payload: WordPayload = {
      html: chunks.join('\n'),
      fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'vn_official',
      zoom: 100,
      headerText: brandKit.headerText,
      footerText: brandKit.footerText,
    };
    onCreateWordDoc(
      `${isVi ? 'Bộ hồ sơ ký hàng loạt' : 'Batch Signed Pack'} (${parsed.rows.length} bản)`,
      payload,
      'VinaSign'
    );
    onClose();
  };

  const previewHtml = activeRow ? renderRecordHtml(activeRow, safeIndex, previewQrDataUrl) : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <FileArchive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaSign Hàng loạt & Đóng gói Hồ sơ ZIP' : 'VinaSign Batch Stamp & ZIP Packager'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {brandKit.companyName} · {parsed.rows.length} {isVi ? 'bản ghi sẵn sàng' : 'records ready'} · 0đ
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isVi ? 'Đóng' : 'Close'}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Config */}
          <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-4 space-y-4">
            {/* Template */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isVi ? '1. Chọn mẫu hồ sơ trộn dữ liệu' : '1. Document Template'}
              </label>
              <div className="grid grid-cols-1 gap-1.5">
                {TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplateId(tpl.id);
                      setBodyTemplate(tpl.bodyTemplate);
                    }}
                    className={`text-left px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                      selectedTemplateId === tpl.id
                        ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    {isVi ? tpl.labelVi : tpl.labelEn}
                  </button>
                ))}
              </div>
            </div>

            {/* Data source */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? '2. Nguồn danh sách (VinaSheet hoặc CSV)' : '2. Data Source (VinaSheet or CSV)'}
                </label>
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer hover:underline">
                  <Upload className="w-3.5 h-3.5" />
                  {isVi ? 'Nạp CSV' : 'Upload CSV'}
                  <input type="file" accept=".csv,.tsv,.txt" onChange={handleCsvUpload} className="hidden" />
                </label>
              </div>
              {excelDocs.length > 0 && (
                <div className="flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                  <select
                    value={selectedSheetDocId}
                    onChange={(e) => handleLoadFromSheet(e.target.value)}
                    className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-800 dark:text-slate-200"
                  >
                    <option value="">
                      {isVi ? '-- Hoặc chọn bảng VinaSheet trong không gian làm việc --' : '-- Or pick a workspace VinaSheet --'}
                    </option>
                    {excelDocs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <textarea
                value={rawDataText}
                onChange={(e) => {
                  setRawDataText(e.target.value);
                  setPreviewIdx(0);
                }}
                rows={5}
                className="w-full font-mono text-[11px] leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2.5 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {parsed.headers.length > 0 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {isVi ? 'Biến khả dụng:' : 'Merge tokens:'}{' '}
                  {parsed.headers.map((h) => `{{${h}}}`).join(' · ')}
                </p>
              )}
            </div>

            {/* Stamp & QR controls */}
            <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Stamp className="w-3.5 h-3.5 text-rose-600" />
                  {isVi ? '3. Dấu mộc đỏ & Mã QR xác thực' : '3. Company Seal & Verification QR'}
                </span>
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeSeal}
                      onChange={(e) => setIncludeSeal(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    {isVi ? 'Đóng dấu' : 'Seal'}
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={includeQr}
                      onChange={(e) => setIncludeQr(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    QR
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder={isVi ? 'Người ký' : 'Signer name'}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={signerTitle}
                  onChange={(e) => setSignerTitle(e.target.value)}
                  placeholder={isVi ? 'Chức danh' : 'Title'}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={sealTop}
                  onChange={(e) => setSealTop(e.target.value)}
                  placeholder={isVi ? 'Vành trên con dấu' : 'Seal top arc'}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                />
                <input
                  type="text"
                  value={sealBottom}
                  onChange={(e) => setSealBottom(e.target.value)}
                  placeholder={isVi ? 'Vành dưới con dấu' : 'Seal bottom arc'}
                  className="text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-slate-800 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Editable HTML Body */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isVi ? '4. Tùy chỉnh nội dung mẫu (hỗ trợ biến {{...}})' : '4. Template Body'}
              </label>
              <textarea
                value={bodyTemplate}
                onChange={(e) => setBodyTemplate(e.target.value)}
                rows={4}
                className="w-full font-mono text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-2 text-slate-800 dark:text-slate-200"
              />
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="lg:col-span-7 flex flex-col min-h-0 bg-slate-100/80 dark:bg-slate-950">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-xs text-slate-600 dark:text-slate-300 font-medium flex items-center gap-2">
                <QrCode className="w-3.5 h-3.5 text-blue-600" />
                {isVi ? 'Xem trước hồ sơ trước khi xuất' : 'Live Document Preview'}
                {parsed.rows.length > 0 && (
                  <span className="text-slate-400">
                    · {safeIndex + 1} / {parsed.rows.length}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={safeIndex <= 0}
                  onClick={() => setPreviewIdx((p) => Math.max(0, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={safeIndex >= parsed.rows.length - 1}
                  onClick={() => setPreviewIdx((p) => Math.min(parsed.rows.length - 1, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 sm:p-6">
              {activeRow ? (
                <div
                  className="shadow-sm rounded-lg overflow-hidden"
                  dangerouslySetInnerHTML={{ __html: previewHtml }}
                />
              ) : (
                <div className="h-full flex items-center justify-center text-sm text-slate-500">
                  {isVi ? 'Nhập ít nhất 1 dòng tiêu đề và 1 dòng dữ liệu để xem trước.' : 'Enter header and data rows to preview.'}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-emerald-700 dark:text-emerald-400 font-medium min-h-[16px]">
            {statusMessage}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={parsed.rows.length === 0}
              onClick={handleExportMergedVinaDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              {isVi ? 'Gộp mở bằng VinaDoc' : 'Open Merged VinaDoc'}
            </button>
            <button
              type="button"
              disabled={parsed.rows.length === 0 || isExportingZip}
              onClick={handleExportZip}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
            >
              {isExportingZip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              {isVi ? `Xuất trọn bộ ZIP (${parsed.rows.length} hồ sơ)` : `Download ZIP (${parsed.rows.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
