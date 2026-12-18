import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileArchive,
  GitCompare,
  Layers,
  Loader2,
  Stamp,
  Upload,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import JSZip from 'jszip';
import type { AppLanguage } from '../types';
import { loadCompanyProfile } from '../utils/automationEngine';

interface VinaPdfGiapLaiAndBatchPanelProps {
  lang: AppLanguage;
}

type SubMode = 'giaplai' | 'batch_watermark' | 'visual_diff';

function dataUrlToUint8(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function sanitizeAsciiSlug(name: string): string {
  return (
    name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 42) || 'recipient'
  );
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function renderVietnameseRedSealCanvas(companyName: string, subtitle: string): HTMLCanvasElement {
  const size = 400;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = 'rgba(205, 24, 24, 0.9)';
  ctx.fillStyle = 'rgba(205, 24, 24, 0.9)';

  // Outer & inner rings
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(cx, cy, 184, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 170, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 118, 0, Math.PI * 2);
  ctx.stroke();

  // Arc text for company name
  const upper = (companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE').toUpperCase().slice(0, 38);
  ctx.font = 'bold 21px "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const startAngle = -Math.PI * 0.85;
  const endAngle = Math.PI * 0.15;
  const step = upper.length > 1 ? (endAngle - startAngle) / (upper.length - 1) : 0;
  for (let i = 0; i < upper.length; i++) {
    const a = startAngle + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * 144, cy + Math.sin(a) * 144);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(upper[i], 0, 0);
    ctx.restore();
  }

  // Center text
  ctx.font = 'bold 22px "Times New Roman", serif';
  ctx.fillText('★ DẤU GIÁP LAI ★', cx, cy - 16);
  ctx.font = 'bold 17px "Times New Roman", serif';
  ctx.fillText((subtitle || 'VINAOFFICE').toUpperCase().slice(0, 22), cx, cy + 16);
  ctx.font = '14px "Times New Roman", serif';
  ctx.fillText(new Date().toLocaleDateString('vi-VN'), cx, cy + 44);

  return canvas;
}

function sliceCanvasStrip(source: HTMLCanvasElement, sliceIndex: number, totalSlices: number): Uint8Array {
  const safeTotal = Math.max(2, totalSlices);
  const sliceW = Math.max(16, Math.floor(source.width / safeTotal));
  const sx = Math.min(source.width - sliceW, sliceIndex * sliceW);
  const out = document.createElement('canvas');
  out.width = sliceW;
  out.height = source.height;
  const ctx = out.getContext('2d')!;
  ctx.drawImage(source, sx, 0, sliceW, source.height, 0, 0, sliceW, source.height);
  return dataUrlToUint8(out.toDataURL('image/png'));
}

function renderVietnameseBadgePng(text: string, fontSize = 26, color = '#334155'): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = 420;
  canvas.height = 56;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = `600 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  return dataUrlToUint8(canvas.toDataURL('image/png'));
}

function renderDiagonalWatermarkPng(recipient: string, subText: string, opacity: number): Uint8Array {
  const canvas = document.createElement('canvas');
  canvas.width = 960;
  canvas.height = 960;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(480, 480);
  ctx.rotate((-32 * Math.PI) / 180);
  ctx.fillStyle = `rgba(185, 28, 28, ${opacity})`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 44px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(recipient.slice(0, 40), 0, -24);
  ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillStyle = `rgba(100, 116, 139, ${Math.min(0.6, opacity + 0.1)})`;
  ctx.fillText(subText.slice(0, 56), 0, 28);
  ctx.restore();
  return dataUrlToUint8(canvas.toDataURL('image/png'));
}

export const VinaPdfGiapLaiAndBatchPanel: React.FC<VinaPdfGiapLaiAndBatchPanelProps> = ({ lang }) => {
  const isVi = lang === 'vi';
  const profile = useMemo(() => loadCompanyProfile(), []);
  const [mode, setMode] = useState<SubMode>('giaplai');
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);

  // Giáp lai state
  const [giapLaiFile, setGiapLaiFile] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [sealCompany, setSealCompany] = useState(profile.companyName || 'CÔNG TY CỔ PHẦN VINAOFFICE');
  const [sealSubtitle, setSealSubtitle] = useState(profile.taxCode ? `MST: ${profile.taxCode}` : 'BẢN CHÍNH THỨC');
  const [fanSize, setFanSize] = useState(5);
  const [addPageNumbers, setAddPageNumbers] = useState(true);
  const [pageNumPos, setPageNumPos] = useState<'bottom_right' | 'bottom_center' | 'top_center'>('bottom_right');

  // Batch Watermark state
  const [batchFile, setBatchFile] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [recipientsText, setRecipientsText] = useState(
    'Nguyễn Minh Tuấn - Ban Giám đốc\nTrần Thảo Vy - Phòng Pháp chế\nLê Hoàng Nam - Đối tác Chiến lược'
  );
  const [watermarkSub, setWatermarkSub] = useState('TÀI LIỆU BẢO MẬT · KHÔNG SAO CHÉP');
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [batchProgress, setBatchProgress] = useState('');

  // Visual Pixel Diff state
  const [diffPdfA, setDiffPdfA] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [diffPdfB, setDiffPdfB] = useState<{ name: string; bytes: Uint8Array; pages: number } | null>(null);
  const [diffPage, setDiffPage] = useState(1);
  const [diffResult, setDiffResult] = useState<{
    imgA: string;
    imgB: string;
    diffImg: string;
    changedPct: number;
  } | null>(null);

  const sealPreviewUrl = useMemo(() => {
    if (typeof document === 'undefined') return '';
    return renderVietnameseRedSealCanvas(sealCompany, sealSubtitle).toDataURL('image/png');
  }, [sealCompany, sealSubtitle]);

  const loadPdfFile = async (file: File) => {
    const buf = new Uint8Array(await file.arrayBuffer());
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    return { name: file.name, bytes: buf, pages: doc.getPageCount() };
  };

  const handleExportGiapLai = async () => {
    if (!giapLaiFile) return;
    setBusy(true);
    setStatus('');
    try {
      const pdfDoc = await PDFDocument.load(giapLaiFile.bytes, { ignoreEncryption: true });
      const pages = pdfDoc.getPages();
      const total = pages.length;
      const sealCanvas = renderVietnameseRedSealCanvas(sealCompany, sealSubtitle);

      for (let i = 0; i < total; i++) {
        const page = pages[i];
        const { width, height } = page.getSize();

        // Determine slice index within current fan group (up to fanSize pages per seal)
        const groupStart = Math.floor(i / fanSize) * fanSize;
        const groupCount = Math.min(fanSize, total - groupStart);
        const sliceIdx = i - groupStart;

        if (total >= 2) {
          const stripPng = sliceCanvasStrip(sealCanvas, sliceIdx, Math.max(2, groupCount));
          const embeddedStrip = await pdfDoc.embedPng(stripPng);
          const sealDiameter = 112;
          const stripW = sealDiameter / Math.max(2, groupCount);
          const yPos = height * 0.48 - sealDiameter / 2;
          page.drawImage(embeddedStrip, {
            x: width - stripW - 2,
            y: yPos,
            width: stripW,
            height: sealDiameter,
            opacity: 0.88,
          });
        }

        if (addPageNumbers) {
          const label = isVi ? `Trang ${i + 1} / ${total}` : `Page ${i + 1} / ${total}`;
          const badgePng = renderVietnameseBadgePng(label, 24, '#334155');
          const embeddedBadge = await pdfDoc.embedPng(badgePng);
          const bw = 115;
          const bh = 16;
          const bx =
            pageNumPos === 'bottom_right' ? width - bw - 26 : (width - bw) / 2;
          const by = pageNumPos === 'top_center' ? height - bh - 20 : 18;
          page.drawImage(embeddedBadge, { x: bx, y: by, width: bw, height: bh });
        }
      }

      const outBytes = await pdfDoc.save();
      const outName = giapLaiFile.name.replace(/\.pdf$/i, '') + '_giaplai.pdf';
      triggerBlobDownload(new Blob([new Uint8Array(outBytes)], { type: 'application/pdf' }), outName);
      setStatus(
        isVi
          ? `Đã đóng dấu giáp lai (${total} trang) & xuất tệp "${outName}" thành công!`
          : `Stamped split-edge seal across ${total} pages and exported "${outName}".`
      );
    } catch (err) {
      setStatus(isVi ? `Lỗi xử lý PDF: ${(err as Error).message}` : `PDF Error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const handleExportBatchZip = async () => {
    if (!batchFile) return;
    const recipients = recipientsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (recipients.length === 0) return;

    setBusy(true);
    setStatus('');
    try {
      const zip = new JSZip();
      const baseName = batchFile.name.replace(/\.pdf$/i, '');

      for (let rIdx = 0; rIdx < recipients.length; rIdx++) {
        const rec = recipients[rIdx];
        setBatchProgress(`${rIdx + 1}/${recipients.length}: ${rec}`);
        const pdfDoc = await PDFDocument.load(batchFile.bytes, { ignoreEncryption: true });
        const wmPng = renderDiagonalWatermarkPng(rec, watermarkSub, watermarkOpacity);
        const embeddedWm = await pdfDoc.embedPng(wmPng);

        const pages = pdfDoc.getPages();
        pages.forEach((p) => {
          const { width, height } = p.getSize();
          const dim = Math.min(width, height) * 0.92;
          p.drawImage(embeddedWm, {
            x: (width - dim) / 2,
            y: (height - dim) / 2,
            width: dim,
            height: dim,
          });
        });

        const bytes = await pdfDoc.save();
        zip.file(`${baseName}_${sanitizeAsciiSlug(rec)}.pdf`, bytes);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const zipName = `${baseName}_Watermark_Lo_${recipients.length}_ban.zip`;
      triggerBlobDownload(zipBlob, zipName);
      setStatus(
        isVi
          ? `Đã đóng dấu Watermark cá nhân hóa cho ${recipients.length} người nhận & đóng gói "${zipName}"!`
          : `Generated ${recipients.length} personalized watermarked PDFs in "${zipName}".`
      );
    } catch (err) {
      setStatus(isVi ? `Lỗi xuất lô ZIP: ${(err as Error).message}` : `Batch export error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
      setBatchProgress('');
    }
  };

  const handleRunVisualDiff = async (pageNum = diffPage) => {
    if (!diffPdfA || !diffPdfB) return;
    setBusy(true);
    setStatus('');
    try {
      const renderPageCanvas = async (bytes: Uint8Array, pNo: number) => {
        const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
        const pdf = await loadingTask.promise;
        const clamped = Math.max(1, Math.min(pdf.numPages, pNo));
        const page = await pdf.getPage(clamped);
        const viewport = page.getViewport({ scale: 1.25 });
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext('2d')!;
        await page.render({ canvas, canvasContext: ctx, viewport }).promise;
        return canvas;
      };

      const [cA, cB] = await Promise.all([
        renderPageCanvas(diffPdfA.bytes, pageNum),
        renderPageCanvas(diffPdfB.bytes, pageNum),
      ]);

      const w = Math.max(cA.width, cB.width);
      const h = Math.max(cA.height, cB.height);
      const normA = document.createElement('canvas');
      normA.width = w;
      normA.height = h;
      const ctxA = normA.getContext('2d')!;
      ctxA.fillStyle = '#ffffff';
      ctxA.fillRect(0, 0, w, h);
      ctxA.drawImage(cA, 0, 0);

      const normB = document.createElement('canvas');
      normB.width = w;
      normB.height = h;
      const ctxB = normB.getContext('2d')!;
      ctxB.fillStyle = '#ffffff';
      ctxB.fillRect(0, 0, w, h);
      ctxB.drawImage(cB, 0, 0);

      const dA = ctxA.getImageData(0, 0, w, h).data;
      const dB = ctxB.getImageData(0, 0, w, h).data;

      const diffCanvas = document.createElement('canvas');
      diffCanvas.width = w;
      diffCanvas.height = h;
      const ctxDiff = diffCanvas.getContext('2d')!;
      const outImg = ctxDiff.createImageData(w, h);
      const out = outImg.data;

      let diffPixels = 0;
      const totalPixels = w * h;
      for (let i = 0; i < dA.length; i += 4) {
        const delta = Math.abs(dA[i] - dB[i]) + Math.abs(dA[i + 1] - dB[i + 1]) + Math.abs(dA[i + 2] - dB[i + 2]);
        if (delta > 42) {
          diffPixels++;
          out[i] = 225;
          out[i + 1] = 29;
          out[i + 2] = 72;
          out[i + 3] = 255;
        } else {
          // Softened grayscale backdrop of version B so changes jump out immediately
          const gray = Math.round(dB[i] * 0.299 + dB[i + 1] * 0.587 + dB[i + 2] * 0.114);
          const muted = Math.min(255, Math.round(gray * 0.35 + 165));
          out[i] = muted;
          out[i + 1] = muted;
          out[i + 2] = muted;
          out[i + 3] = 255;
        }
      }
      ctxDiff.putImageData(outImg, 0, 0);
      const changedPct = Number(((diffPixels / Math.max(1, totalPixels)) * 100).toFixed(2));
      setDiffResult({
        imgA: normA.toDataURL('image/png'),
        imgB: normB.toDataURL('image/png'),
        diffImg: diffCanvas.toDataURL('image/png'),
        changedPct,
      });
      setStatus(
        isVi
          ? `Đã quét so sánh trực quan trang ${pageNum}: phát hiện ${changedPct}% điểm ảnh thay đổi.`
          : `Compared page ${pageNum}: ${changedPct}% pixel difference detected.`
      );
    } catch (err) {
      setStatus(isVi ? `Lỗi so sánh PDF: ${(err as Error).message}` : `Diff error: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center gap-2 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800">
        {(
          [
            { id: 'giaplai', icon: Stamp, label: isVi ? 'Đóng dấu Giáp lai & Đánh số trang' : 'Split-Edge Seal & Page Numbers' },
            { id: 'batch_watermark', icon: FileArchive, label: isVi ? 'Watermark Cá nhân hóa Hàng loạt (ZIP)' : 'Personalized Batch Watermark' },
            { id: 'visual_diff', icon: GitCompare, label: isVi ? 'So sánh Pixel Diff trực quan' : 'Pixel-by-Pixel Visual Diff' },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                active
                  ? 'bg-gradient-to-r from-rose-600 to-red-600 text-white shadow-sm'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {status && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{status}</span>
        </div>
      )}

      {/* MODE 1: GIÁP LAI */}
      {mode === 'giaplai' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <Stamp className="w-4 h-4 text-rose-600" />
              <span>{isVi ? 'Đóng dấu Giáp lai tự động chia mép phải + Đánh số trang' : 'Auto Split-Edge Seal & Page Numbering'}</span>
            </h3>

            <label className="block border-2 border-dashed border-rose-200 dark:border-rose-900 rounded-xl p-4 text-center cursor-pointer hover:bg-rose-50/40 dark:hover:bg-rose-950/20 transition-colors">
              <Upload className="w-6 h-6 text-rose-600 mx-auto mb-1.5" />
              <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                {giapLaiFile
                  ? `${giapLaiFile.name} (${giapLaiFile.pages} trang)`
                  : isVi
                    ? 'Chọn tệp PDF hợp đồng / hồ sơ nhiều trang...'
                    : 'Upload multi-page PDF contract...'}
              </div>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setGiapLaiFile(await loadPdfFile(f));
                }}
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Tên đơn vị trên con dấu đỏ' : 'Company Name on Seal'}
                </label>
                <input
                  type="text"
                  value={sealCompany}
                  onChange={(e) => setSealCompany(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Dòng phụ / Mã số thuế' : 'Subtitle / Tax ID'}
                </label>
                <input
                  type="text"
                  value={sealSubtitle}
                  onChange={(e) => setSealSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Số trang chia cho mỗi lần đóng dấu (Chuẩn NĐ30: tối đa 5 trang)' : 'Pages per Seal Fan (max 5)'}
                </label>
                <select
                  value={fanSize}
                  onChange={(e) => setFanSize(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                >
                  {[2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {isVi ? 'trang / 1 con dấu giáp lai' : 'pages / seal'}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={addPageNumbers}
                    onChange={(e) => setAddPageNumbers(e.target.checked)}
                    className="rounded text-rose-600"
                  />
                  <span>{isVi ? 'Tự động đóng số "Trang X / Y"' : 'Stamp "Page X / Y"'}</span>
                </label>
                {addPageNumbers && (
                  <select
                    value={pageNumPos}
                    onChange={(e) => setPageNumPos(e.target.value as 'bottom_right' | 'bottom_center' | 'top_center')}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                  >
                    <option value="bottom_right">{isVi ? 'Chân trang bên phải' : 'Bottom Right'}</option>
                    <option value="bottom_center">{isVi ? 'Chân trang chính giữa' : 'Bottom Center'}</option>
                    <option value="top_center">{isVi ? 'Đầu trang chính giữa (NĐ30)' : 'Top Center'}</option>
                  </select>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!giapLaiFile || busy}
              onClick={handleExportGiapLai}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700 disabled:opacity-50 text-white text-xs font-bold shadow-md"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
              <span>{isVi ? 'Đóng dấu Giáp lai & Tải PDF ngay' : 'Apply Split-Edge Seal & Download PDF'}</span>
            </button>
          </div>

          {/* Preview */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col items-center justify-center space-y-3 text-center">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isVi ? 'Xem trước Con dấu đỏ sẽ chia đều mép phải từng trang' : 'Live Red Seal Preview'}
            </div>
            {sealPreviewUrl && (
              <img
                src={sealPreviewUrl}
                alt="Red seal preview"
                className="w-44 h-44 object-contain drop-shadow-xs"
              />
            )}
            <p className="text-[11px] text-slate-500 dark:text-slate-400 max-w-xs">
              {isVi
                ? `Mỗi ${fanSize} trang liên tiếp sẽ nhận ${fanSize} lát cắt nối liền của con dấu đỏ ở lề phải. Khi in ra và xếp xòe mép trang, con dấu khớp tròn nguyên vẹn chuẩn Nghị định 30.`
                : `Every ${fanSize} consecutive pages receive aligned slices of the circular red seal along the right edge.`}
            </p>
          </div>
        </div>
      )}

      {/* MODE 2: BATCH WATERMARK */}
      {mode === 'batch_watermark' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <FileArchive className="w-4 h-4 text-rose-600" />
                <span>{isVi ? 'Đóng dấu Watermark Cá nhân hóa Hàng loạt (Xuất 1 file ZIP)' : 'Batch Personalized Watermark Exporter (ZIP)'}</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {isVi
                  ? 'Gửi báo giá, tài liệu mật hoặc hồ sơ thầu cho nhiều đối tác: mỗi người nhận 1 bản PDF có in chìm tên riêng để chống rò rỉ.'
                  : 'Generate a separate watermarked PDF for each recipient and download them all in one ZIP.'}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-5 space-y-3">
              <label className="block border-2 border-dashed border-rose-200 dark:border-rose-900 rounded-xl p-4 text-center cursor-pointer hover:bg-rose-50/40 dark:hover:bg-rose-950/20">
                <Upload className="w-6 h-6 text-rose-600 mx-auto mb-1" />
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {batchFile
                    ? `${batchFile.name} (${batchFile.pages} trang)`
                    : isVi
                      ? 'Chọn 1 tệp PDF gốc cần đóng dấu bảo mật...'
                      : 'Upload source PDF...'}
                </div>
                <input
                  type="file"
                  accept="application/pdf"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (f) setBatchFile(await loadPdfFile(f));
                  }}
                />
              </label>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Dòng cảnh báo phụ bên dưới tên người nhận' : 'Secondary Warning Line'}
                </label>
                <input
                  type="text"
                  value={watermarkSub}
                  onChange={(e) => setWatermarkSub(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  <span>{isVi ? 'Độ đậm Watermark' : 'Watermark Opacity'}</span>
                  <span className="tabular-nums">{Math.round(watermarkOpacity * 100)}%</span>
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.45}
                  step={0.02}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-between space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  {isVi ? 'Danh sách người nhận (mỗi dòng 1 người / đối tác)' : 'Recipients List (one per line)'}
                </label>
                <textarea
                  rows={6}
                  value={recipientsText}
                  onChange={(e) => setRecipientsText(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium text-slate-900 dark:text-white leading-relaxed"
                />
              </div>

              <button
                type="button"
                disabled={!batchFile || busy}
                onClick={handleExportBatchZip}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-orange-600 hover:from-rose-700 hover:to-orange-700 disabled:opacity-50 text-white text-xs font-bold shadow-md"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileArchive className="w-4 h-4" />}
                <span>
                  {busy && batchProgress
                    ? `${isVi ? 'Đang tạo' : 'Generating'} ${batchProgress}`
                    : isVi
                      ? 'Xuất trọn bộ PDF Watermark (.ZIP)'
                      : 'Export Personalized PDF Bundle (.ZIP)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: VISUAL PIXEL DIFF */}
      {mode === 'visual_diff' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3.5 text-center cursor-pointer hover:border-rose-400">
              <div className="text-xs font-bold text-slate-800 dark:text-white">
                {diffPdfA ? `Bản gốc (A): ${diffPdfA.name} (${diffPdfA.pages} tr)` : isVi ? '1. Tải PDF Bản gốc (A)' : '1. Upload Original PDF (A)'}
              </div>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setDiffPdfA(await loadPdfFile(f));
                }}
              />
            </label>
            <label className="border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-xl p-3.5 text-center cursor-pointer hover:border-rose-400">
              <div className="text-xs font-bold text-slate-800 dark:text-white">
                {diffPdfB ? `Bản sửa (B): ${diffPdfB.name} (${diffPdfB.pages} tr)` : isVi ? '2. Tải PDF Bản mới / Đối tác sửa (B)' : '2. Upload Revised PDF (B)'}
              </div>
              <input
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setDiffPdfB(await loadPdfFile(f));
                }}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300">{isVi ? 'Trang cần soi:' : 'Page:'}</span>
              <input
                type="number"
                min={1}
                max={Math.max(diffPdfA?.pages || 1, diffPdfB?.pages || 1)}
                value={diffPage}
                onChange={(e) => setDiffPage(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-center"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!diffPdfA || !diffPdfB || busy}
                onClick={() => handleRunVisualDiff(diffPage)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm"
              >
                {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Layers className="w-4 h-4" />}
                <span>{isVi ? 'Soi khác biệt từng điểm ảnh (Heatmap)' : 'Run Visual Pixel Diff'}</span>
              </button>
              {diffResult && (
                <button
                  type="button"
                  onClick={() => {
                    const bytes = dataUrlToUint8(diffResult.diffImg);
                    triggerBlobDownload(new Blob([new Uint8Array(bytes)], { type: 'image/png' }), `VisualDiff_Trang_${diffPage}.png`);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Tải ảnh Diff PNG' : 'Download Diff PNG'}</span>
                </button>
              )}
            </div>
          </div>

          {diffResult && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-slate-700 dark:text-slate-200">
                  {isVi ? 'Vùng tô Đỏ Hồng = Chỗ bị chỉnh sửa / thêm bớt số liệu, chữ ký hoặc điều khoản' : 'Red/Magenta = Modified regions'}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 tabular-nums">
                  {isVi ? `Khác biệt: ${diffResult.changedPct}%` : `Diff: ${diffResult.changedPct}%`}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950">
                  <div className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">Bản gốc (A)</div>
                  <img src={diffResult.imgA} alt="PDF A" className="w-full h-auto" />
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-950">
                  <div className="px-2.5 py-1.5 bg-slate-100 dark:bg-slate-800 text-[11px] font-bold">Bản sửa (B)</div>
                  <img src={diffResult.imgB} alt="PDF B" className="w-full h-auto" />
                </div>
                <div className="rounded-xl border-2 border-rose-500 overflow-hidden bg-slate-50 dark:bg-slate-950">
                  <div className="px-2.5 py-1.5 bg-rose-600 text-white text-[11px] font-bold">Bản đồ Khác biệt (Heatmap)</div>
                  <img src={diffResult.diffImg} alt="Visual Diff" className="w-full h-auto" />
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
