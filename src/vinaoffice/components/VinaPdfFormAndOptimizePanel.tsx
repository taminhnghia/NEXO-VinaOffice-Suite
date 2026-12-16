import React, { useMemo, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  CheckCircle2,
  CheckSquare,
  Download,
  FileDown,
  FileText,
  Gauge,
  Loader2,
  Shield,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface FormFieldItem {
  id: string;
  pageIndex: number;
  kind: 'text' | 'checkbox' | 'date';
  xPct: number;
  yPct: number;
  value: string;
  checked?: boolean;
  fontSize: number;
}

interface VinaPdfFormAndOptimizePanelProps {
  lang: AppLanguage;
}

function stripVi(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ');
}

export const VinaPdfFormAndOptimizePanel: React.FC<VinaPdfFormAndOptimizePanelProps> = ({ lang }) => {
  const isVi = lang === 'vi';
  const company = useMemo(() => loadCompanyProfile(), []);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [originalSizeKb, setOriginalSizeKb] = useState(0);
  const [pagePreviews, setPagePreviews] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Form Filler state
  const [activeTool, setActiveTool] = useState<'text' | 'checkbox' | 'date'>('text');
  const [fields, setFields] = useState<FormFieldItem[]>([]);
  const [selectedFieldId, setSelectedFieldId] = useState<string>('');

  // Optimizer & Anti-Leak state
  const [compressPreset, setCompressPreset] = useState<'gov2mb' | 'email5mb' | 'print_hd'>('gov2mb');
  const [antiLeakRecipient, setAntiLeakRecipient] = useState('');
  const [addCoverPage, setAddCoverPage] = useState(false);
  const [coverTitle, setCoverTitle] = useState(isVi ? 'HỒ SƠ NỘP CỔNG DỊCH VỤ CÔNG' : 'OFFICIAL SUBMISSION PACKET');
  const [lastCompressedKb, setLastCompressedKb] = useState<number | null>(null);

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3500);
  };

  const handleLoadPdf = async (file: File | null) => {
    if (!file) return;
    setBusy(true);
    setLastCompressedKb(null);
    try {
      const arr = new Uint8Array(await file.arrayBuffer());
      setPdfBytes(arr);
      setFileName(file.name);
      setOriginalSizeKb(Math.max(1, Math.round(arr.byteLength / 1024)));
      setFields([]);
      setCurrentPage(0);

      const doc = await pdfjsLib.getDocument({ data: arr.slice() }).promise;
      const urls: string[] = [];
      const maxPages = Math.min(doc.numPages, 12);
      for (let i = 1; i <= maxPages; i++) {
        const page = await doc.getPage(i);
        const vp = page.getViewport({ scale: 1.25 });
        const canvas = document.createElement('canvas');
        canvas.width = vp.width;
        canvas.height = vp.height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          urls.push(canvas.toDataURL('image/jpeg', 0.85));
        }
      }
      setPagePreviews(urls);
      notify(isVi ? `Đã tải "${file.name}" (${doc.numPages} trang · ${Math.round(arr.byteLength / 1024)} KB).` : `Loaded "${file.name}".`);
    } catch {
      notify(isVi ? 'Không đọc được tệp PDF này.' : 'Could not read this PDF file.');
    } finally {
      setBusy(false);
    }
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pdfBytes) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(2, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(2, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    const id = `ff_${Date.now()}`;
    const next: FormFieldItem = {
      id,
      pageIndex: currentPage,
      kind: activeTool,
      xPct,
      yPct,
      value:
        activeTool === 'date'
          ? new Date().toLocaleDateString('vi-VN')
          : activeTool === 'checkbox'
          ? 'X'
          : isVi
          ? 'Nhập nội dung...'
          : 'Enter text...',
      checked: activeTool === 'checkbox',
      fontSize: 12,
    };
    setFields((prev) => [...prev, next]);
    setSelectedFieldId(id);
  };

  const handleQuickFillCompany = (val: string) => {
    if (selectedFieldId) {
      setFields((prev) => prev.map((f) => (f.id === selectedFieldId ? { ...f, value: val } : f)));
    } else if (pdfBytes) {
      const id = `ff_${Date.now()}`;
      setFields((prev) => [
        ...prev,
        { id, pageIndex: currentPage, kind: 'text', xPct: 18, yPct: 24 + (prev.length % 8) * 6, value: val, fontSize: 12 },
      ]);
      setSelectedFieldId(id);
    }
  };

  const handleExportFilledOrCompressedPdf = async (mode: 'fill' | 'compress') => {
    if (!pdfBytes) return;
    setBusy(true);
    try {
      let outBytes: Uint8Array;

      if (mode === 'fill') {
        const pdfDoc = await PDFDocument.load(pdfBytes);
        const font = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const pages = pdfDoc.getPages();

        // Bake form fields onto pages
        fields.forEach((f) => {
          const p = pages[f.pageIndex];
          if (!p) return;
          const { width, height } = p.getSize();
          const x = (f.xPct / 100) * width;
          const y = height - (f.yPct / 100) * height - f.fontSize;
          const txt = f.kind === 'checkbox' ? (f.checked ? 'X' : '') : stripVi(f.value);
          if (txt) {
            p.drawText(txt, {
              x,
              y,
              size: f.fontSize,
              font,
              color: rgb(0.08, 0.2, 0.55),
            });
          }
        });

        // Optional Anti-Leak Watermark
        if (antiLeakRecipient.trim()) {
          const wmText = stripVi(`NOI BO - GUI: ${antiLeakRecipient.trim()} - ${new Date().toLocaleDateString('vi-VN')}`);
          pages.forEach((p) => {
            const { width, height } = p.getSize();
            p.drawText(wmText, {
              x: width * 0.14,
              y: height * 0.45,
              size: 16,
              font,
              color: rgb(0.75, 0.12, 0.12),
              opacity: 0.2,
              rotate: degrees(32),
            });
          });
        }

        outBytes = await pdfDoc.save();
      } else {
        // Smart Re-Compression for Public Service Portal (<2MB / <5MB)
        const scale = compressPreset === 'gov2mb' ? 1.05 : compressPreset === 'email5mb' ? 1.35 : 1.75;
        const jpegQ = compressPreset === 'gov2mb' ? 0.58 : compressPreset === 'email5mb' ? 0.74 : 0.88;

        const srcDoc = await pdfjsLib.getDocument({ data: pdfBytes.slice() }).promise;
        const outDoc = await PDFDocument.create();
        const font = await outDoc.embedFont(StandardFonts.HelveticaBold);

        if (addCoverPage) {
          const cov = outDoc.addPage([595.28, 841.89]);
          cov.drawRectangle({ x: 36, y: 36, width: 523, height: 770, borderColor: rgb(0.12, 0.25, 0.55), borderWidth: 2 });
          cov.drawText(stripVi(company.companyName || 'VINAOFFICE ENTERPRISE'), {
            x: 68,
            y: 740,
            size: 13,
            font,
            color: rgb(0.12, 0.25, 0.55),
          });
          cov.drawText(stripVi(coverTitle || 'HO SO DIEN TU'), {
            x: 68,
            y: 520,
            size: 22,
            font,
            color: rgb(0.06, 0.09, 0.16),
          });
          cov.drawText(
            stripVi(`Tep goc: ${fileName} | So trang: ${srcDoc.numPages} | Ngay xuat: ${new Date().toLocaleDateString('vi-VN')}`),
            {
              x: 68,
              y: 480,
              size: 11,
              font,
              color: rgb(0.35, 0.42, 0.52),
            }
          );
        }

        for (let i = 1; i <= srcDoc.numPages; i++) {
          const page = await srcDoc.getPage(i);
          const vp = page.getViewport({ scale });
          const canvas = document.createElement('canvas');
          canvas.width = vp.width;
          canvas.height = vp.height;
          const ctx = canvas.getContext('2d');
          if (!ctx) continue;
          await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
          const dataUrl = canvas.toDataURL('image/jpeg', jpegQ);
          const jpgBytes = await fetch(dataUrl).then((r) => r.arrayBuffer());
          const img = await outDoc.embedJpg(jpgBytes);
          const origVp = page.getViewport({ scale: 1 });
          const outPage = outDoc.addPage([origVp.width, origVp.height]);
          outPage.drawImage(img, { x: 0, y: 0, width: origVp.width, height: origVp.height });

          if (antiLeakRecipient.trim()) {
            const wmText = stripVi(`CHONG RO RI - ${antiLeakRecipient.trim()} - ${new Date().toLocaleDateString('vi-VN')}`);
            outPage.drawText(wmText, {
              x: origVp.width * 0.14,
              y: origVp.height * 0.45,
              size: 15,
              font,
              color: rgb(0.75, 0.12, 0.12),
              opacity: 0.22,
              rotate: degrees(32),
            });
          }
        }
        outBytes = await outDoc.save({ useObjectStreams: true });
      }

      const outKb = Math.max(1, Math.round(outBytes.byteLength / 1024));
      setLastCompressedKb(outKb);
      const blob = new Blob([outBytes as unknown as BlobPart], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${fileName.replace(/\.pdf$/i, '')}_${mode === 'fill' ? 'dien_mau' : 'toi_uu'}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      notify(
        mode === 'fill'
          ? isVi
            ? `Đã xuất PDF điền biểu mẫu hoàn chỉnh (${outKb} KB)!`
            : `Exported filled PDF (${outKb} KB)!`
          : isVi
          ? `Đã tối ưu nén PDF: ${originalSizeKb} KB → ${outKb} KB!`
          : `Optimized PDF: ${originalSizeKb} KB → ${outKb} KB!`
      );
    } catch {
      notify(isVi ? 'Xuất PDF thất bại, vui lòng thử lại.' : 'PDF export failed.');
    } finally {
      setBusy(false);
    }
  };

  const pageFields = fields.filter((f) => f.pageIndex === currentPage);

  return (
    <div className="space-y-4">
      {toastMsg && (
        <div className="px-4 py-2.5 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Upload & Quick Status Strip */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {isVi ? 'Điền Biểu mẫu PDF Tương tác & Nén Chuẩn Cổng Dịch vụ công' : 'Interactive PDF Form Filler & Public-Portal Optimizer'}
          </div>
          <div className="text-xs text-slate-500">
            {fileName
              ? `${fileName} · ${pagePreviews.length} trang · Gốc: ${originalSizeKb} KB${lastCompressedKb ? ` → Sau nén: ${lastCompressedKb} KB` : ''}`
              : isVi
              ? 'Tải lên đơn từ hành chính hoặc hợp đồng PDF để gõ chữ trực tiếp, tích chọn checkbox và nén nhẹ <2MB.'
              : 'Upload any PDF form to type directly, add checkboxes, watermark, and optimize file size.'}
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          className="hidden"
          onChange={(e) => void handleLoadPdf(e.target.files?.[0] || null)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold whitespace-nowrap"
        >
          <Upload className="w-4 h-4" />
          <span>{isVi ? 'Tải tệp PDF lên' : 'Load PDF File'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Interactive Form Canvas */}
        <div className="lg:col-span-8 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'text', icon: Type, label: isVi ? 'Ô gõ chữ' : 'Text Field' },
                  { id: 'checkbox', icon: CheckSquare, label: 'Checkbox (✓)' },
                  { id: 'date', icon: FileText, label: isVi ? 'Ô Ngày' : 'Date' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTool(t.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border ${
                    activeTool === t.id
                      ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <t.icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              ))}
            </div>

            {pagePreviews.length > 1 && (
              <div className="flex items-center gap-1.5 text-xs">
                <button
                  type="button"
                  disabled={currentPage === 0}
                  onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  ←
                </button>
                <span className="font-mono tabular-nums">
                  {currentPage + 1}/{pagePreviews.length}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= pagePreviews.length - 1}
                  onClick={() => setCurrentPage((p) => Math.min(pagePreviews.length - 1, p + 1))}
                  className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  →
                </button>
              </div>
            )}
          </div>

          {pagePreviews[currentPage] ? (
            <div
              onClick={handleCanvasClick}
              className="relative w-full border border-slate-300 dark:border-slate-700 rounded-lg overflow-hidden cursor-crosshair bg-slate-100"
            >
              <img src={pagePreviews[currentPage]} alt="PDF Form Page" className="w-full block select-none pointer-events-none" />
              {pageFields.map((f) => (
                <div
                  key={f.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFieldId(f.id);
                  }}
                  style={{ left: `${f.xPct}%`, top: `${f.yPct}%` }}
                  className={`absolute z-10 flex items-center gap-1 rounded px-1.5 py-0.5 bg-blue-50/90 border ${
                    selectedFieldId === f.id ? 'border-blue-600 ring-2 ring-blue-400/40' : 'border-blue-400/70'
                  }`}
                >
                  {f.kind === 'checkbox' ? (
                    <input
                      type="checkbox"
                      checked={Boolean(f.checked)}
                      onChange={(e) =>
                        setFields((prev) => prev.map((x) => (x.id === f.id ? { ...x, checked: e.target.checked } : x)))
                      }
                      className="w-4 h-4 accent-blue-700"
                    />
                  ) : (
                    <input
                      value={f.value}
                      onChange={(e) =>
                        setFields((prev) => prev.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)))
                      }
                      className="bg-transparent text-xs font-semibold text-blue-950 outline-none min-w-[90px]"
                    />
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFields((prev) => prev.filter((x) => x.id !== f.id));
                    }}
                    className="text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="h-72 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center text-xs text-slate-500 gap-2">
              <FileDown className="w-7 h-7 text-slate-400" />
              <span>{isVi ? 'Bấm "Tải tệp PDF lên" rồi click trực tiếp vào dòng trống trên trang để điền biểu mẫu.' : 'Upload a PDF and click anywhere to drop form fields.'}</span>
            </div>
          )}

          {/* Quick Autofill from Company Profile */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
            <span className="text-slate-500 font-medium">{isVi ? 'Điền nhanh hồ sơ:' : 'Quick Fill:'}</span>
            {[
              { lbl: 'Tên công ty', val: company.companyName || 'CÔNG TY CP VINAOFFICE' },
              { lbl: 'MST', val: company.taxCode || '0316894210' },
              { lbl: 'Người đại diện', val: company.representative || 'Nguyễn Minh Tuấn' },
              { lbl: 'Ngày hôm nay', val: new Date().toLocaleDateString('vi-VN') },
            ].map((q) => (
              <button
                key={q.lbl}
                type="button"
                onClick={() => handleQuickFillCompany(q.val)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-slate-700 dark:text-slate-200"
              >
                + {q.lbl}
              </button>
            ))}
          </div>
        </div>

        {/* Right Controls: Export Filled + Public Portal Optimizer + Anti-Leak */}
        <div className="lg:col-span-4 space-y-4">
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-rose-600" />
              <span>{isVi ? 'Đóng dấu Chống rò rỉ (Anti-Leak Watermark)' : 'Anti-Leak Recipient Watermark'}</span>
            </div>
            <input
              value={antiLeakRecipient}
              onChange={(e) => setAntiLeakRecipient(e.target.value)}
              placeholder={isVi ? 'VD: Gui anh Tuan - Phong Phap Che' : 'Recipient name / email...'}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
            />
            <button
              type="button"
              disabled={!pdfBytes || busy}
              onClick={() => void handleExportFilledOrCompressedPdf('fill')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isVi ? `Xuất PDF đã điền mẫu (${fields.length} ô)` : `Export Filled PDF (${fields.length})`}</span>
            </button>
          </div>

          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Gauge className="w-4 h-4 text-emerald-600" />
              <span>{isVi ? 'Nén PDF Chuẩn Cổng Dịch vụ công' : 'Smart PDF Size Optimizer'}</span>
            </div>
            <div className="space-y-1.5">
              {(
                [
                  { id: 'gov2mb', label: 'Siêu nhẹ < 2 MB (Cổng Dịch vụ công)' },
                  { id: 'email5mb', label: 'Cân bằng < 5 MB (Gửi Email nhanh)' },
                  { id: 'print_hd', label: 'Nét cao (Lưu trữ & In ấn)' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setCompressPreset(p.id)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-medium ${
                    compressPreset === p.id
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={addCoverPage}
                onChange={(e) => setAddCoverPage(e.target.checked)}
                className="rounded accent-emerald-600"
              />
              <span>{isVi ? 'Tự động ghép Trang bìa hồ sơ' : 'Auto-prepend Cover Page'}</span>
            </label>
            {addCoverPage && (
              <input
                value={coverTitle}
                onChange={(e) => setCoverTitle(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            )}

            <button
              type="button"
              disabled={!pdfBytes || busy}
              onClick={() => void handleExportFilledOrCompressedPdf('compress')}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              <span>{isVi ? 'Nén & Tải PDF tối ưu' : 'Compress & Download PDF'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
