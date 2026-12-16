import React, { useMemo, useRef, useState } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  Calculator,
  CheckCircle2,
  Download,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Layers,
  Play,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  WordPayload,
} from '../types';

function utf8ToBase64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToUtf8(b64: string): string {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function stripVietnameseForStdPdfFont(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E\n]/g, ' ');
}

function stripHtmlPlain(html: string): string {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

/* ============================================================================
 * 5. HYBRID PDF (2 CHIỀU) & HỆ THỐNG STYLE KẾ THỪA PHÂN CẤP
 * ========================================================================== */

export interface HybridPdfAndStylesPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onUpdateWordDoc: (docId: string, nextPayload: WordPayload) => void;
}

export const HybridPdfAndStylesPanel: React.FC<HybridPdfAndStylesPanelProps> = ({
  lang,
  allDocs,
  onCreateWordDoc,
  onCreateExcelDoc,
  onUpdateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const [subTab, setSubTab] = useState<'hybrid' | 'styles'>('hybrid');
  const pdfImportRef = useRef<HTMLInputElement>(null);

  const exportableDocs = useMemo(
    () => allDocs.filter((d) => d.type === 'word' || d.type === 'excel'),
    [allDocs]
  );
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);

  const [selectedDocId, setSelectedDocId] = useState<string>(exportableDocs[0]?.id || '');
  const [styleTargetId, setStyleTargetId] = useState<string>(wordDocs[0]?.id || '');
  const [masterFont, setMasterFont] = useState('Times New Roman');
  const [baseSizePt, setBaseSizePt] = useState(13);
  const [lineHeight, setLineHeight] = useState(1.45);
  const [headingColor, setHeadingColor] = useState('#065f46');
  const [toast, setToast] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    setErrorMsg('');
    setTimeout(() => setToast(''), 4000);
  };

  const handleExportHybridPdf = async () => {
    const doc = exportableDocs.find((d) => d.id === selectedDocId) || exportableDocs[0];
    if (!doc) {
      setErrorMsg(isVi ? 'Chưa có tài liệu VinaDoc/VinaSheet nào để xuất.' : 'No document available to export.');
      return;
    }

    try {
      const pdfDoc = await PDFDocument.create();
      const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
      const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      const page = pdfDoc.addPage([595.28, 841.89]); // A4
      const safeTitle = stripVietnameseForStdPdfFont(doc.title || 'VinaOffice Document');
      page.drawText(safeTitle.slice(0, 72), {
        x: 48,
        y: 785,
        size: 16,
        font: fontBold,
        color: rgb(0.02, 0.37, 0.27),
      });
      page.drawText('VinaOffice Hybrid PDF — Editable Source Embedded Inside This PDF', {
        x: 48,
        y: 765,
        size: 9.5,
        font,
        color: rgb(0.35, 0.42, 0.48),
      });

      const bodyText =
        doc.type === 'word'
          ? stripHtmlPlain((doc.payload as WordPayload).html || '')
          : Object.entries((doc.payload as ExcelPayload).sheets?.[0]?.cells || {})
              .slice(0, 40)
              .map(([k, v]) => `${k}: ${v}`)
              .join('  |  ');

      const safeLines = stripVietnameseForStdPdfFont(bodyText)
        .split('\n')
        .flatMap((line) => {
          const out: string[] = [];
          let cur = line.trim();
          while (cur.length > 82) {
            out.push(cur.slice(0, 82));
            cur = cur.slice(82);
          }
          if (cur) out.push(cur);
          return out;
        })
        .slice(0, 42);

      let y = 735;
      for (const ln of safeLines) {
        page.drawText(ln, { x: 48, y, size: 10.5, font, color: rgb(0.12, 0.16, 0.22) });
        y -= 15.5;
        if (y < 60) break;
      }

      // Embed full original editable JSON inside both EmbeddedFile Attachment & PDF Metadata Marker
      const sourceEnvelope = JSON.stringify({
        vinaHybridVersion: 1,
        type: doc.type,
        title: doc.title,
        payload: doc.payload,
      });
      const encoded = utf8ToBase64(sourceEnvelope);
      await pdfDoc.attach(new TextEncoder().encode(sourceEnvelope), 'vinaoffice-source.json', {
        mimeType: 'application/json',
        description: 'VinaOffice Editable Source Payload',
      });
      pdfDoc.setTitle(safeTitle);
      pdfDoc.setAuthor('VinaOffice AI Hybrid Engine');
      pdfDoc.setSubject(`VINA_HYBRID_B64:${encoded}`);

      const pdfBytes = await pdfDoc.save();
      const blob = new Blob([pdfBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${doc.title.replace(/[^\w\s-]/g, '').trim() || 'vinaoffice'}-hybrid.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      notify(
        isVi
          ? `Đã xuất Hybrid PDF cho "${doc.title}" — xem bằng mọi trình đọc PDF và mở sửa lại nguyên vẹn trong VinaOffice!`
          : `Exported Hybrid PDF for "${doc.title}"!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi tạo Hybrid PDF.');
    }
  };

  const handleImportHybridPdf = async (file: File | undefined) => {
    if (!file) return;
    try {
      const bytes = await file.arrayBuffer();
      const pdfDoc = await PDFDocument.load(bytes);
      const subject = pdfDoc.getSubject() || '';
      if (!subject.startsWith('VINA_HYBRID_B64:')) {
        setErrorMsg(
          isVi
            ? 'Tệp PDF này là PDF thường (chưa nhúng lõi Hybrid của VinaOffice). Hãy dùng phân hệ VinaPDF để chuyển đổi.'
            : 'This PDF does not contain an embedded VinaOffice Hybrid source.'
        );
        return;
      }
      const jsonStr = base64ToUtf8(subject.slice('VINA_HYBRID_B64:'.length));
      const parsed = JSON.parse(jsonStr) as {
        type: 'word' | 'excel';
        title: string;
        payload: WordPayload | ExcelPayload;
      };
      if (parsed.type === 'excel') {
        onCreateExcelDoc(`${parsed.title} (Mở từ Hybrid PDF)`, parsed.payload as ExcelPayload, 'Hybrid PDF');
      } else {
        onCreateWordDoc(`${parsed.title} (Mở từ Hybrid PDF)`, parsed.payload as WordPayload, 'Hybrid PDF');
      }
      notify(
        isVi
          ? `Đã bung nguyên vẹn bố cục gốc "${parsed.title}" từ Hybrid PDF để chỉnh sửa tiếp!`
          : `Restored original editable "${parsed.title}" from Hybrid PDF!`
      );
    } catch {
      setErrorMsg(isVi ? 'Không đọc được dữ liệu Hybrid từ tệp PDF này.' : 'Could not parse Hybrid PDF.');
    }
  };

  const cascadedSizes = useMemo(
    () => ({
      h1: Math.round(baseSizePt * 1.55),
      h2: Math.round(baseSizePt * 1.3),
      h3: Math.round(baseSizePt * 1.12),
      body: baseSizePt,
      caption: Math.max(9, Math.round(baseSizePt * 0.86)),
    }),
    [baseSizePt]
  );

  const handleApplyHierarchicalStyles = () => {
    const target = wordDocs.find((d) => d.id === styleTargetId) || wordDocs[0];
    if (!target) {
      setErrorMsg(isVi ? 'Chưa có tài liệu VinaDoc nào để áp dụng Style.' : 'No VinaDoc found.');
      return;
    }
    const wp = target.payload as WordPayload;
    const styleBlock = `<style data-vina-hierarchy="1">
      .vina-doc-body, p, li, td { font-family: '${masterFont}', serif; font-size: ${cascadedSizes.body}pt; line-height: ${lineHeight}; }
      h1 { font-family: '${masterFont}', serif; font-size: ${cascadedSizes.h1}pt; color: ${headingColor}; font-weight: 700; }
      h2 { font-family: '${masterFont}', serif; font-size: ${cascadedSizes.h2}pt; color: ${headingColor}; font-weight: 700; }
      h3 { font-family: '${masterFont}', serif; font-size: ${cascadedSizes.h3}pt; color: ${headingColor}; font-weight: 600; }
    </style>`;
    const cleanedHtml = (wp.html || '').replace(/<style data-vina-hierarchy="1">[\s\S]*?<\/style>/gi, '').trim();
    onUpdateWordDoc(target.id, {
      ...wp,
      fontFamily: masterFont,
      lineSpacing: lineHeight,
      html: `${styleBlock}\n${cleanedHtml}`,
    });
    notify(
      isVi
        ? `Đã đồng bộ hệ thống Style phân cấp (${masterFont} ${baseSizePt}pt → H1 ${cascadedSizes.h1}pt) cho "${target.title}"!`
        : `Applied hierarchical styles to "${target.title}"!`
    );
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Hybrid PDF 2 Chiều & Bộ Style Kế thừa Phân cấp' : 'Two-Way Hybrid PDF & Hierarchical Master Styles'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Xuất PDF nhúng ngầm tệp gốc để sửa lại 100% không vỡ định dạng, và cập nhật đồng loạt phông/cỡ chữ toàn tài liệu từ 1 Style cha.'
              : 'Embed editable source payloads inside standard PDFs and cascade master typography styles across documents.'}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
          <button
            type="button"
            onClick={() => setSubTab('hybrid')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              subTab === 'hybrid'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Hybrid PDF (2 chiều)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('styles')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
              subTab === 'styles'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Style Kế thừa Phân cấp
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-2.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs font-medium text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {subTab === 'hybrid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Export Hybrid PDF */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <FileCheck2 className="w-4 h-4 text-emerald-700" />
              <span>1. Xuất Hybrid PDF (Nhúng dữ liệu gốc)</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Tệp PDF tạo ra xem và in ấn bình thường trên mọi máy tính/điện thoại, đồng thời mang theo nguyên bản dữ liệu VinaDoc/VinaSheet bên trong.
            </p>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            >
              {exportableDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  [{d.type === 'word' ? 'VinaDoc' : 'VinaSheet'}] {d.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => void handleExportHybridPdf()}
              className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              <span>Xuất tệp Hybrid PDF ngay</span>
            </button>
          </div>

          {/* Open Hybrid PDF */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Upload className="w-4 h-4 text-blue-600" />
              <span>2. Mở lại Hybrid PDF để sửa tiếp (Không vỡ định dạng)</span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Chọn tệp `.pdf` đã xuất bằng Hybrid PDF của VinaOffice để khôi phục 100% văn bản, bảng biểu và công thức gốc.
            </p>
            <input
              ref={pdfImportRef}
              type="file"
              accept=".pdf"
              className="hidden"
              onChange={(e) => {
                void handleImportHybridPdf(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => pdfImportRef.current?.click()}
              className="w-full h-24 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-600 flex flex-col items-center justify-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
            >
              <Upload className="w-5 h-5 text-emerald-700" />
              <span>Chọn tệp Hybrid PDF (.pdf) từ máy</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <Type className="w-4 h-4 text-emerald-700" />
              <span>Thiết lập Style Cha (Master Parent)</span>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tài liệu VinaDoc áp dụng</label>
              <select
                value={styleTargetId}
                onChange={(e) => setStyleTargetId(e.target.value)}
                className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                {wordDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Phông chữ cha</label>
                <select
                  value={masterFont}
                  onChange={(e) => setMasterFont(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                >
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                  <option value="Be Vietnam Pro">Be Vietnam Pro</option>
                  <option value="Georgia">Georgia</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Cỡ chữ gốc (pt)</label>
                <input
                  type="number"
                  min={10}
                  max={18}
                  value={baseSizePt}
                  onChange={(e) => setBaseSizePt(Math.max(10, Math.min(18, Number(e.target.value) || 13)))}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Giãn dòng</label>
                <input
                  type="number"
                  step={0.05}
                  min={1.1}
                  max={2.2}
                  value={lineHeight}
                  onChange={(e) => setLineHeight(Number(e.target.value) || 1.45)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Màu tiêu đề</label>
                <input
                  type="color"
                  value={headingColor}
                  onChange={(e) => setHeadingColor(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleApplyHierarchicalStyles}
              className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Cập nhật đồng loạt cho VinaDoc</span>
            </button>
          </div>

          {/* Live Cascade Tree Preview */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-500">
              <Layers className="w-4 h-4 text-emerald-700" />
              <span>Cây Kế thừa Tự động (Cascade Preview)</span>
            </div>
            <div
              className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white text-slate-900 space-y-2.5"
              style={{ fontFamily: masterFont, lineHeight }}
            >
              <div style={{ fontSize: `${cascadedSizes.h1}pt`, color: headingColor, fontWeight: 700 }}>
                Tiêu đề cấp 1 ({cascadedSizes.h1}pt · 1.55×)
              </div>
              <div style={{ fontSize: `${cascadedSizes.h2}pt`, color: headingColor, fontWeight: 700 }}>
                1.1. Tiêu đề cấp 2 ({cascadedSizes.h2}pt · 1.30×)
              </div>
              <div style={{ fontSize: `${cascadedSizes.h3}pt`, color: headingColor, fontWeight: 600 }}>
                1.1.1. Tiêu đề cấp 3 ({cascadedSizes.h3}pt · 1.12×)
              </div>
              <p style={{ fontSize: `${cascadedSizes.body}pt` }}>
                Đoạn văn bản nội dung chính ({cascadedSizes.body}pt · giãn dòng {lineHeight}). Khi thay đổi phông hoặc cỡ chữ của Style cha, toàn bộ các cấp tiêu đề và chú thích trong văn bản tự động căn tỷ lệ hài hòa.
              </p>
              <div style={{ fontSize: `${cascadedSizes.caption}pt`, color: '#64748b', fontStyle: 'italic' }}>
                Chú thích bảng biểu & nguồn trích dẫn ({cascadedSizes.caption}pt · 0.86×)
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 6. CALC SOLVER — TRÌNH GIẢI TỐI ƯU HÓA ĐA RÀNG BUỘC
 * ========================================================================== */

interface SolverVar {
  id: string;
  name: string;
  profitPerUnit: number;
  minQty: number;
  maxQty: number;
  resA: number; // e.g. Vốn (triệu đ)
  resB: number; // e.g. Giờ máy / Nhân công
}

export interface CalcSolverPanelProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}

export const CalcSolverPanel: React.FC<CalcSolverPanelProps> = ({ lang, onCreateExcelDoc }) => {
  const isVi = lang === 'vi';
  const [objective, setObjective] = useState<'max' | 'min'>('max');
  const [capAName, setCapAName] = useState('Ngân sách vốn tối đa (Triệu đ)');
  const [capALimit, setCapALimit] = useState(240);
  const [capBName, setCapBName] = useState('Tổng giờ công tối đa (Giờ)');
  const [capBLimit, setCapBLimit] = useState(180);

  const [vars, setVars] = useState<SolverVar[]>([
    { id: 'x1', name: 'Gói Doanh nghiệp Pro', profitPerUnit: 12, minQty: 2, maxQty: 25, resA: 8, resB: 6 },
    { id: 'x2', name: 'Gói Đào tạo & Triển khai', profitPerUnit: 18, minQty: 1, maxQty: 15, resA: 14, resB: 10 },
    { id: 'x3', name: 'Gói Chuyển đổi Số Trọn gói', profitPerUnit: 25, minQty: 0, maxQty: 12, resA: 22, resB: 14 },
  ]);

  const [solution, setSolution] = useState<{
    quantities: number[];
    bestObjective: number;
    usedA: number;
    usedB: number;
    feasible: boolean;
  } | null>(null);
  const [toast, setToast] = useState('');

  const handleSolve = () => {
    const [v0, v1, v2] = vars;
    let bestVal = objective === 'max' ? -Infinity : Infinity;
    let bestQ: number[] = [0, 0, 0];
    let bestA = 0;
    let bestB = 0;
    let found = false;

    const min0 = Math.max(0, Math.floor(v0.minQty));
    const max0 = Math.min(80, Math.max(min0, Math.floor(v0.maxQty)));
    const min1 = Math.max(0, Math.floor(v1.minQty));
    const max1 = Math.min(80, Math.max(min1, Math.floor(v1.maxQty)));
    const min2 = Math.max(0, Math.floor(v2.minQty));
    const max2 = Math.min(80, Math.max(min2, Math.floor(v2.maxQty)));

    for (let q0 = min0; q0 <= max0; q0 += 1) {
      const a0 = q0 * v0.resA;
      const b0 = q0 * v0.resB;
      if (a0 > capALimit || b0 > capBLimit) continue;
      for (let q1 = min1; q1 <= max1; q1 += 1) {
        const a01 = a0 + q1 * v1.resA;
        const b01 = b0 + q1 * v1.resB;
        if (a01 > capALimit || b01 > capBLimit) continue;
        for (let q2 = min2; q2 <= max2; q2 += 1) {
          const usedA = a01 + q2 * v2.resA;
          const usedB = b01 + q2 * v2.resB;
          if (usedA <= capALimit && usedB <= capBLimit) {
            const val = q0 * v0.profitPerUnit + q1 * v1.profitPerUnit + q2 * v2.profitPerUnit;
            const isBetter = objective === 'max' ? val > bestVal : val < bestVal;
            if (isBetter) {
              bestVal = val;
              bestQ = [q0, q1, q2];
              bestA = usedA;
              bestB = usedB;
              found = true;
            }
          }
        }
      }
    }

    setSolution({
      quantities: bestQ,
      bestObjective: found ? bestVal : 0,
      usedA: bestA,
      usedB: bestB,
      feasible: found,
    });
  };

  const handleExportSolverSheet = () => {
    const q = solution?.quantities || [0, 0, 0];
    const cells: Record<string, string> = {
      A1: 'MÔ HÌNH TỐI ƯU HÓA ĐA RÀNG BUỘC (CALC SOLVER)',
      A3: 'Biến quyết định',
      B3: 'Lợi nhuận / ĐV',
      C3: 'Số lượng Tối ưu',
      D3: 'Tiêu hao Ràng buộc 1',
      E3: 'Tiêu hao Ràng buộc 2',
      F3: 'Thành tiền Lợi nhuận',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {
      A1: { bold: true, fontSize: 13, color: '#065f46' },
    };
    ['A3', 'B3', 'C3', 'D3', 'E3', 'F3'].forEach((ref) => {
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#064e3b', border: 'all' };
    });

    vars.forEach((v, i) => {
      const r = 4 + i;
      cells[`A${r}`] = v.name;
      cells[`B${r}`] = String(v.profitPerUnit);
      cells[`C${r}`] = String(q[i] ?? 0);
      cells[`D${r}`] = String(v.resA);
      cells[`E${r}`] = String(v.resB);
      cells[`F${r}`] = `=B${r}*C${r}`;
      ['A', 'B', 'C', 'D', 'E', 'F'].forEach((c) => {
        styles[`${c}${r}`] = { border: 'all', align: c === 'A' ? 'left' : 'right' };
      });
    });

    cells['A8'] = 'TỔNG LỢI NHUẬN TỐI ƯU';
    cells['F8'] = '=SUM(F4:F6)';
    styles['A8'] = { bold: true, bg: '#f8fafc', border: 'all' };
    styles['F8'] = { bold: true, bg: '#ecfdf5', color: '#065f46', border: 'all', align: 'right' };

    onCreateExcelDoc(
      'Calc Solver · Phương án Tối ưu Lợi nhuận',
      {
        activeSheetId: 'solver_sheet',
        sheets: [{ id: 'solver_sheet', name: 'Calc Solver', cells, styles }],
      },
      'Calc Solver'
    );
    setToast(isVi ? 'Đã xuất mô hình tối ưu kèm công thức sang VinaSheet!' : 'Exported Solver model to VinaSheet!');
    setTimeout(() => setToast(''), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Calc Solver · Trình Giải Tối ưu Hóa Đa Ràng buộc' : 'Calc Solver · Multi-Constraint Optimizer'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Tìm chính xác cơ cấu sản lượng/ngân sách tối ưu hóa lợi nhuận hoặc tối thiểu chi phí thỏa mãn đồng thời nhiều giới hạn nguồn lực.'
              : 'Find exact optimal resource allocations maximizing profit or minimizing cost across multiple constraints.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSolve}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold"
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isVi ? 'Giải Tối ưu ngay (Solve)' : 'Run Solver'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportSolverSheet}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>Xuất VinaSheet</span>
          </button>
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Constraints & Objective Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5">
          <label className="text-[11px] font-semibold text-slate-500">Hàm mục tiêu</label>
          <select
            value={objective}
            onChange={(e) => setObjective(e.target.value as 'max' | 'min')}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
          >
            <option value="max">Tối đa hóa Tổng Lợi nhuận (Maximize)</option>
            <option value="min">Tối thiểu hóa Tổng Chi phí (Minimize)</option>
          </select>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5">
          <input
            type="text"
            value={capAName}
            onChange={(e) => setCapAName(e.target.value)}
            className="w-full text-[11px] font-semibold text-slate-500 bg-transparent focus:outline-none"
          />
          <input
            type="number"
            value={capALimit}
            onChange={(e) => setCapALimit(Math.max(1, Number(e.target.value) || 0))}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
          />
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-1.5">
          <input
            type="text"
            value={capBName}
            onChange={(e) => setCapBName(e.target.value)}
            className="w-full text-[11px] font-semibold text-slate-500 bg-transparent focus:outline-none"
          />
          <input
            type="number"
            value={capBLimit}
            onChange={(e) => setCapBLimit(Math.max(1, Number(e.target.value) || 0))}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold tabular-nums"
          />
        </div>
      </div>

      {/* Variables Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <th className="py-2.5 px-4 font-semibold">Hạng mục / Biến quyết định</th>
              <th className="py-2.5 px-3 font-semibold">Lợi nhuận / ĐV</th>
              <th className="py-2.5 px-3 font-semibold">Tối thiểu</th>
              <th className="py-2.5 px-3 font-semibold">Tối đa</th>
              <th className="py-2.5 px-3 font-semibold">Tiêu hao Ràng buộc 1</th>
              <th className="py-2.5 px-3 font-semibold">Tiêu hao Ràng buộc 2</th>
              <th className="py-2.5 px-4 font-semibold text-right text-emerald-700 dark:text-emerald-400">Số lượng tối ưu</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {vars.map((v, idx) => (
              <tr key={v.id}>
                <td className="py-2.5 px-4">
                  <input
                    type="text"
                    value={v.name}
                    onChange={(e) =>
                      setVars((prev) => prev.map((x, i) => (i === idx ? { ...x, name: e.target.value } : x)))
                    }
                    className="w-full h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold"
                  />
                </td>
                {(
                  [
                    ['profitPerUnit', v.profitPerUnit],
                    ['minQty', v.minQty],
                    ['maxQty', v.maxQty],
                    ['resA', v.resA],
                    ['resB', v.resB],
                  ] as const
                ).map(([field, val]) => (
                  <td key={field} className="py-2.5 px-3">
                    <input
                      type="number"
                      value={val}
                      onChange={(e) =>
                        setVars((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, [field]: Number(e.target.value) || 0 } : x))
                        )
                      }
                      className="w-20 h-8 px-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 tabular-nums"
                    />
                  </td>
                ))}
                <td className="py-2.5 px-4 text-right font-extrabold text-sm tabular-nums text-emerald-700 dark:text-emerald-400">
                  {solution?.feasible ? solution.quantities[idx] : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Optimal Result Summary */}
      {solution && (
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
          {solution.feasible ? (
            <>
              <div>
                <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                  Giá trị Mục tiêu Tối ưu
                </div>
                <div className="text-2xl font-extrabold text-emerald-950 dark:text-white tabular-nums mt-0.5">
                  {solution.bestObjective.toLocaleString('vi-VN')} <span className="text-xs font-medium">triệu đ</span>
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{capAName}</div>
                <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {solution.usedA} / {capALimit} ({Math.round((solution.usedA / Math.max(1, capALimit)) * 100)}%)
                </div>
              </div>
              <div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">{capBName}</div>
                <div className="text-base font-bold text-slate-900 dark:text-white tabular-nums mt-1">
                  {solution.usedB} / {capBLimit} ({Math.round((solution.usedB / Math.max(1, capBLimit)) * 100)}%)
                </div>
              </div>
            </>
          ) : (
            <div className="sm:col-span-3 text-xs font-semibold text-rose-700 dark:text-rose-400">
              Không tìm thấy nghiệm khả thi thỏa mãn đồng thời các ràng buộc. Hãy nới rộng giới hạn vốn/giờ công hoặc giảm mức tối thiểu.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
