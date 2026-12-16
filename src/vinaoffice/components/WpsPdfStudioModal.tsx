import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, rgb } from 'pdf-lib';
import { jsPDF } from 'jspdf';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  FileText,
  Highlighter,
  Minimize2,
  PenTool,
  Stamp,
  Trash2,
  Type,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, WordPayload } from '../types';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PdfTool = 'select' | 'highlight' | 'text' | 'signature' | 'stamp';

interface PdfHighlightAnnotation {
  id: string;
  pageIndex: number;
  kind: 'highlight';
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  color: string;
}

interface PdfTextAnnotation {
  id: string;
  pageIndex: number;
  kind: 'text';
  xPct: number;
  yPct: number;
  text: string;
  color: string;
}

interface PdfImageAnnotation {
  id: string;
  pageIndex: number;
  kind: 'signature' | 'stamp';
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  dataUrl: string;
}

type PdfAnnotation = PdfHighlightAnnotation | PdfTextAnnotation | PdfImageAnnotation;

function buildRedStampDataUrl(orgName: string, subtitle: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 280;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const cx = 140;
  const cy = 140;
  ctx.strokeStyle = '#dc2626';
  ctx.fillStyle = '#dc2626';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, 124, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, 114, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();

  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(orgName.toUpperCase().slice(0, 22), cx, 56);
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText(subtitle.toUpperCase().slice(0, 20), cx, 134);
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(new Date().toLocaleDateString('vi-VN'), cx, 158);
  ctx.fillText('★ ★ ★', cx, 234);
  return canvas.toDataURL('image/png');
}

function dataUrlToBytes(dataUrl: string): Uint8Array {
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
  return arr;
}

function downloadUint8(bytes: Uint8Array, filename: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const WpsPdfStudioModal: React.FC<{
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateWordDoc, onCreateExcelDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [fileName, setFileName] = useState('');
  const [pageCount, setPageCount] = useState(0);
  const [currentPage, setCurrentPage] = useState(0);
  const [activeTab, setActiveTab] = useState<'edit' | 'compress' | 'convert'>('edit');
  const [tool, setTool] = useState<PdfTool>('highlight');
  const [highlightColor, setHighlightColor] = useState('#fde047');
  const [noteInput, setNoteInput] = useState(isVi ? 'Đã kiểm tra & duyệt' : 'Reviewed & Approved');
  const [stampOrg, setStampOrg] = useState('VINAOFFICE CORP');
  const [stampSub, setStampSub] = useState(isVi ? 'ĐÃ PHÊ DUYỆT' : 'APPROVED');
  const [signatureDataUrl, setSignatureDataUrl] = useState('');
  const [annotations, setAnnotations] = useState<PdfAnnotation[]>([]);
  const [dragStart, setDragStart] = useState<{ xPct: number; yPct: number } | null>(null);
  const [dragNow, setDragNow] = useState<{ xPct: number; yPct: number } | null>(null);
  const [busyMsg, setBusyMsg] = useState('');
  const [statusNotice, setStatusNotice] = useState('');
  const [compressPreset, setCompressPreset] = useState<'zalo' | 'balanced' | 'high'>('balanced');
  const [lastCompressedStats, setLastCompressedStats] = useState<{ origKb: number; nextKb: number } | null>(null);

  const pdfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sigDrawingRef = useRef(false);
  const pdfDocRef = useRef<pdfjsLib.PDFDocumentProxy | null>(null);

  const renderPage = async (docProxy: pdfjsLib.PDFDocumentProxy, pageIdx: number) => {
    const page = await docProxy.getPage(pageIdx + 1);
    const viewport = page.getViewport({ scale: 1.45 });
    const canvas = pdfCanvasRef.current;
    if (!canvas) return;
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
  };

  useEffect(() => {
    if (pdfDocRef.current && pageCount > 0) {
      renderPage(pdfDocRef.current, currentPage).catch(() => undefined);
    }
  }, [currentPage, pageCount, activeTab]);

  const handleLoadPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyMsg(isVi ? 'Đang mở tệp PDF...' : 'Loading PDF...');
    setStatusNotice('');
    setLastCompressedStats(null);
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const docProxy = await pdfjsLib.getDocument({ data: buf.slice() }).promise;
      pdfDocRef.current = docProxy;
      setPdfBytes(buf);
      setFileName(file.name);
      setPageCount(docProxy.numPages);
      setCurrentPage(0);
      setAnnotations([]);
      window.setTimeout(() => {
        renderPage(docProxy, 0).catch(() => undefined);
      }, 40);
    } catch (err) {
      console.error('WPS PDF open error:', err);
      setStatusNotice(isVi ? 'Không thể đọc tệp PDF này (có thể bị mã hóa mật khẩu).' : 'Could not open this PDF.');
    } finally {
      setBusyMsg('');
    }
  };

  const getRelativePct = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    return { xPct, yPct };
  };

  const handleOverlayMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pdfBytes) return;
    const pt = getRelativePct(e);
    if (tool === 'highlight') {
      setDragStart(pt);
      setDragNow(pt);
      return;
    }
    if (tool === 'text') {
      if (!noteInput.trim()) return;
      setAnnotations((prev) => [
        ...prev,
        {
          id: `ann_${Date.now()}`,
          pageIndex: currentPage,
          kind: 'text',
          xPct: pt.xPct,
          yPct: pt.yPct,
          text: noteInput.trim(),
          color: '#1d4ed8',
        },
      ]);
      return;
    }
    if (tool === 'signature') {
      if (!signatureDataUrl) {
        setStatusNotice(isVi ? 'Hãy vẽ chữ ký ở bảng bên trái trước khi bấm đặt lên PDF.' : 'Draw a signature on the left first.');
        return;
      }
      setAnnotations((prev) => [
        ...prev,
        {
          id: `ann_${Date.now()}`,
          pageIndex: currentPage,
          kind: 'signature',
          xPct: Math.max(2, pt.xPct - 11),
          yPct: Math.max(2, pt.yPct - 5),
          wPct: 22,
          hPct: 10,
          dataUrl: signatureDataUrl,
        },
      ]);
      return;
    }
    if (tool === 'stamp') {
      const dataUrl = buildRedStampDataUrl(stampOrg || 'VINAOFFICE', stampSub || 'ĐÃ DUYỆT');
      setAnnotations((prev) => [
        ...prev,
        {
          id: `ann_${Date.now()}`,
          pageIndex: currentPage,
          kind: 'stamp',
          xPct: Math.max(2, pt.xPct - 9),
          yPct: Math.max(2, pt.yPct - 9),
          wPct: 18,
          hPct: 18,
          dataUrl,
        },
      ]);
    }
  };

  const handleOverlayMouseUp = () => {
    if (tool === 'highlight' && dragStart && dragNow) {
      const xPct = Math.min(dragStart.xPct, dragNow.xPct);
      const yPct = Math.min(dragStart.yPct, dragNow.yPct);
      const wPct = Math.abs(dragNow.xPct - dragStart.xPct);
      const hPct = Math.abs(dragNow.yPct - dragStart.yPct);
      if (wPct > 1.5 && hPct > 0.8) {
        setAnnotations((prev) => [
          ...prev,
          {
            id: `ann_${Date.now()}`,
            pageIndex: currentPage,
            kind: 'highlight',
            xPct,
            yPct,
            wPct,
            hPct,
            color: highlightColor,
          },
        ]);
      }
    }
    setDragStart(null);
    setDragNow(null);
  };

  const handleExportAnnotatedPdf = async () => {
    if (!pdfBytes) return;
    setBusyMsg(isVi ? 'Đang ghi chú thích, chữ ký & xuất PDF...' : 'Saving annotated PDF...');
    try {
      const pdfDoc = await PDFDocument.load(pdfBytes);
      const pages = pdfDoc.getPages();

      for (const ann of annotations) {
        const page = pages[ann.pageIndex];
        if (!page) continue;
        const { width, height } = page.getSize();

        if (ann.kind === 'highlight') {
          const hex = ann.color.replace('#', '');
          const r = parseInt(hex.slice(0, 2), 16) / 255;
          const g = parseInt(hex.slice(2, 4), 16) / 255;
          const b = parseInt(hex.slice(4, 6), 16) / 255;
          const rectW = (ann.wPct / 100) * width;
          const rectH = (ann.hPct / 100) * height;
          const rectX = (ann.xPct / 100) * width;
          const rectY = height - ((ann.yPct + ann.hPct) / 100) * height;
          page.drawRectangle({
            x: rectX,
            y: rectY,
            width: rectW,
            height: rectH,
            color: rgb(r, g, b),
            opacity: 0.35,
          });
        } else if (ann.kind === 'text') {
          // Render crisp Vietnamese text onto a tiny PNG canvas so Unicode diacritics never break in StandardFonts
          const txtCanvas = document.createElement('canvas');
          txtCanvas.width = 640;
          txtCanvas.height = 72;
          const ctx = txtCanvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = 'rgba(255,255,255,0.88)';
            ctx.fillRect(0, 4, 640, 62);
            ctx.strokeStyle = '#93c5fd';
            ctx.lineWidth = 2;
            ctx.strokeRect(1, 5, 638, 60);
            ctx.fillStyle = '#1e3a8a';
            ctx.font = 'bold 28px sans-serif';
            ctx.fillText(ann.text.slice(0, 42), 14, 44);
            const pngImg = await pdfDoc.embedPng(dataUrlToBytes(txtCanvas.toDataURL('image/png')));
            const w = Math.min(220, width * 0.34);
            const h = w * (72 / 640);
            page.drawImage(pngImg, {
              x: (ann.xPct / 100) * width,
              y: Math.max(8, height - (ann.yPct / 100) * height - h),
              width: w,
              height: h,
            });
          }
        } else if (ann.kind === 'signature' || ann.kind === 'stamp') {
          const pngImg = await pdfDoc.embedPng(dataUrlToBytes(ann.dataUrl));
          const w = (ann.wPct / 100) * width;
          const h = ann.kind === 'stamp' ? w : (ann.hPct / 100) * height;
          page.drawImage(pngImg, {
            x: (ann.xPct / 100) * width,
            y: Math.max(4, height - (ann.yPct / 100) * height - h),
            width: w,
            height: h,
          });
        }
      }

      const outBytes = await pdfDoc.save({ useObjectStreams: true });
      const base = fileName.replace(/\.pdf$/i, '') || 'VinaOffice_PDF';
      downloadUint8(outBytes, `${base}_VinaPDF_Signed.pdf`);
      setStatusNotice(isVi ? 'Đã xuất tệp PDF có đủ highlight, ghi chú & chữ ký!' : 'Exported annotated PDF!');
    } catch (err) {
      console.error('Export PDF error:', err);
      setStatusNotice(isVi ? 'Lỗi khi xuất PDF. Thử lại với tệp khác.' : 'Error exporting PDF.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleCompressPdf = async () => {
    if (!pdfBytes || !pdfDocRef.current) return;
    setBusyMsg(isVi ? 'Đang nén tối ưu dung lượng PDF...' : 'Compressing PDF...');
    try {
      const docProxy = pdfDocRef.current;
      const scale = compressPreset === 'zalo' ? 1.05 : compressPreset === 'balanced' ? 1.35 : 1.7;
      const jpegQ = compressPreset === 'zalo' ? 0.55 : compressPreset === 'balanced' ? 0.72 : 0.86;

      let outPdf: jsPDF | null = null;
      const tempCanvas = document.createElement('canvas');
      const ctx = tempCanvas.getContext('2d');

      for (let p = 1; p <= docProxy.numPages; p += 1) {
        const page = await docProxy.getPage(p);
        const vp = page.getViewport({ scale });
        tempCanvas.width = vp.width;
        tempCanvas.height = vp.height;
        if (!ctx) continue;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, vp.width, vp.height);
        await page.render({ canvasContext: ctx, viewport: vp, canvas: tempCanvas }).promise;
        const imgData = tempCanvas.toDataURL('image/jpeg', jpegQ);
        const ptW = vp.width * 0.75;
        const ptH = vp.height * 0.75;
        const orient = ptW > ptH ? 'l' : 'p';
        if (!outPdf) {
          outPdf = new jsPDF({ orientation: orient, unit: 'pt', format: [ptW, ptH], compress: true });
        } else {
          outPdf.addPage([ptW, ptH], orient);
        }
        outPdf.addImage(imgData, 'JPEG', 0, 0, ptW, ptH, undefined, 'FAST');
      }

      if (outPdf) {
        const ab = outPdf.output('arraybuffer');
        const nextBytes = new Uint8Array(ab);
        setLastCompressedStats({
          origKb: Math.max(1, Math.round(pdfBytes.byteLength / 1024)),
          nextKb: Math.max(1, Math.round(nextBytes.byteLength / 1024)),
        });
        const base = fileName.replace(/\.pdf$/i, '') || 'VinaOffice_PDF';
        downloadUint8(nextBytes, `${base}_Compressed.pdf`);
      }
    } catch (err) {
      console.error('Compress PDF error:', err);
      setStatusNotice(isVi ? 'Không thể nén tệp PDF này.' : 'Compression failed.');
    } finally {
      setBusyMsg('');
    }
  };

  const handleConvertPdfToOffice = async (target: 'word' | 'excel') => {
    if (!pdfDocRef.current) return;
    setBusyMsg(
      target === 'word'
        ? isVi
          ? 'Đang trích xuất PDF sang VinaDoc...'
          : 'Converting PDF to VinaDoc...'
        : isVi
        ? 'Đang trích xuất bảng PDF sang VinaSheet...'
        : 'Converting PDF to VinaSheet...'
    );
    try {
      const docProxy = pdfDocRef.current;
      const baseTitle = (fileName.replace(/\.pdf$/i, '') || 'Tài liệu PDF') + (target === 'word' ? ' (Từ PDF)' : ' (Bảng PDF)');
      const allLines: string[] = [];

      for (let p = 1; p <= Math.min(docProxy.numPages, 30); p += 1) {
        const page = await docProxy.getPage(p);
        const content = await page.getTextContent();
        let lastY: number | null = null;
        let lineBuf = '';
        for (const item of content.items) {
          if (!('str' in item)) continue;
          const y = Math.round(item.transform?.[5] || 0);
          if (lastY !== null && Math.abs(y - lastY) > 6) {
            if (lineBuf.trim()) allLines.push(lineBuf.trim());
            lineBuf = item.str;
          } else {
            lineBuf += (lineBuf ? ' ' : '') + item.str;
          }
          lastY = y;
        }
        if (lineBuf.trim()) allLines.push(lineBuf.trim());
        if (target === 'word' && p < docProxy.numPages) {
          allLines.push('---PAGE_BREAK---');
        }
      }

      if (target === 'word') {
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const html = allLines
          .map((ln) =>
            ln === '---PAGE_BREAK---'
              ? '<div class="word-page-break" style="page-break-after:always;border-top:1px dashed #cbd5e1;margin:16px 0;"></div>'
              : `<p>${esc(ln)}</p>`
          )
          .join('');
        onCreateWordDoc(
          baseTitle,
          {
            html: html || '<p>(Tệp PDF này là ảnh scan — hãy dùng công cụ OCR để trích xuất chữ)</p>',
            fontFamily: 'Times New Roman',
            pageSize: 'A4',
            margins: 'vn_official',
            orientation: 'portrait',
            lineSpacing: 1.5,
            showPageNumbers: true,
            zoom: 100,
          },
          'Chuyển đổi PDF'
        );
        onClose();
      } else {
        const cells: Record<string, string> = {};
        const styles: Record<string, { bold?: boolean; bg?: string }> = {};
        allLines.slice(0, 75).forEach((ln, idx) => {
          const cols = ln.split(/\s{2,}|\t|\|/).filter(Boolean);
          const rowNum = idx + 1;
          (cols.length ? cols : [ln]).slice(0, 12).forEach((val, ci) => {
            const addr = `${String.fromCharCode(65 + ci)}${rowNum}`;
            cells[addr] = val;
            if (rowNum === 1) styles[addr] = { bold: true, bg: '#f1f5f9' };
          });
        });
        const sid = `sheet_pdf_${Date.now()}`;
        onCreateExcelDoc(
          baseTitle,
          {
            sheets: [{ id: sid, name: 'PDF_Extracted', cells, styles, freezeRow1: true }],
            activeSheetId: sid,
          },
          'Chuyển đổi PDF'
        );
        onClose();
      }
    } catch (err) {
      console.error('Convert PDF error:', err);
      setStatusNotice(isVi ? 'Lỗi khi chuyển đổi PDF.' : 'Conversion failed.');
    } finally {
      setBusyMsg('');
    }
  };

  const pageAnnotations = annotations.filter((a) => a.pageIndex === currentPage);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-6xl h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'VinaPDF Studio Pro · Ghi chú · Ký số · Nén · Chuyển đổi (0đ)' : 'VinaPDF Studio Pro · Annotate · Sign · Compress · Convert'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {fileName
                  ? `${fileName} · ${pageCount} ${isVi ? 'trang' : 'pages'}`
                  : isVi
                  ? '100% xử lý cục bộ tại trình duyệt — bảo mật tuyệt đối tài liệu mật'
                  : '100% browser-local PDF processing — private & fast'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{pdfBytes ? (isVi ? 'Đổi tệp PDF' : 'Change PDF') : isVi ? 'Mở tệp PDF' : 'Open PDF'}</span>
              <input type="file" accept="application/pdf,.pdf" onChange={handleLoadPdf} className="hidden" />
            </label>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Tabs */}
        <div className="px-4 py-2 bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'edit', label: isVi ? '1. Ghi chú, Highlight & Ký số PDF' : '1. Annotate & Sign PDF' },
                { id: 'compress', label: isVi ? '2. Nén giảm dung lượng PDF' : '2. Compress PDF' },
                { id: 'convert', label: isVi ? '3. Chuyển PDF → VinaDoc / VinaSheet' : '3. Convert PDF → Office' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-blue-600 dark:text-blue-400 shadow-2xs border border-slate-200 dark:border-slate-700'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {pdfBytes && activeTab === 'edit' && (
            <button
              type="button"
              onClick={handleExportAnnotatedPdf}
              disabled={Boolean(busyMsg)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isVi ? `Lưu PDF đã chỉnh (${annotations.length})` : `Save PDF (${annotations.length})`}</span>
            </button>
          )}
        </div>

        {(busyMsg || statusNotice) && (
          <div className="px-4 py-2 bg-blue-50 dark:bg-blue-950/50 border-b border-blue-200 dark:border-blue-900 text-xs font-medium text-blue-800 dark:text-blue-200 shrink-0">
            {busyMsg || statusNotice}
          </div>
        )}

        {/* Body */}
        {!pdfBytes ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 flex items-center justify-center">
              <Upload className="w-7 h-7" />
            </div>
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Chọn tệp PDF từ máy tính để chỉnh sửa trực tiếp' : 'Select a local PDF file to edit'}
            </div>
            <p className="text-xs text-slate-500 max-w-md">
              {isVi
                ? 'Hỗ trợ quét highlight màu, thêm ghi chú tiếng Việt, ký tay trực tiếp, đóng dấu mộc đỏ công ty, nén PDF gửi Zalo và trích xuất sang VinaDoc/VinaSheet.'
                : 'Highlight, add text notes, draw signatures, place stamps, compress file size, or convert to VinaDoc/VinaSheet.'}
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{isVi ? 'Chọn tệp .PDF ngay' : 'Choose .PDF File'}</span>
              <input type="file" accept="application/pdf,.pdf" onChange={handleLoadPdf} className="hidden" />
            </label>
          </div>
        ) : activeTab === 'compress' ? (
          <div className="flex-1 overflow-y-auto p-6 max-w-xl mx-auto w-full space-y-4">
            <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900 dark:text-white">{fileName}</span>
                <span className="font-mono tabular-nums font-semibold text-slate-600 dark:text-slate-300">
                  {Math.max(1, Math.round(pdfBytes.byteLength / 1024))} KB · {pageCount} {isVi ? 'trang' : 'pages'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'zalo', title: isVi ? 'Siêu nhẹ (Zalo)' : 'Compact', sub: '55% JPEG · 1.05x' },
                    { id: 'balanced', title: isVi ? 'Cân bằng' : 'Balanced', sub: '72% JPEG · 1.35x' },
                    { id: 'high', title: isVi ? 'Rõ nét in ấn' : 'Print Sharp', sub: '86% JPEG · 1.7x' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCompressPreset(p.id)}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      compressPreset === p.id
                        ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="font-bold">{p.title}</div>
                    <div className="text-[10.5px] opacity-75 mt-0.5">{p.sub}</div>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handleCompressPdf}
                disabled={Boolean(busyMsg)}
                className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <Minimize2 className="w-4 h-4" />
                <span>{isVi ? 'Nén & Tải tệp PDF tối ưu ngay' : 'Compress & Download PDF'}</span>
              </button>
              {lastCompressedStats && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 font-semibold tabular-nums">
                  {isVi
                    ? `Hoàn tất! Dung lượng gốc ${lastCompressedStats.origKb} KB → Sau nén ${lastCompressedStats.nextKb} KB.`
                    : `Done! Original ${lastCompressedStats.origKb} KB → Compressed ${lastCompressedStats.nextKb} KB.`}
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'convert' ? (
          <div className="flex-1 overflow-y-auto p-6 max-w-2xl mx-auto w-full grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
            <button
              type="button"
              onClick={() => handleConvertPdfToOffice('word')}
              disabled={Boolean(busyMsg)}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 bg-white dark:bg-slate-900 text-left space-y-2 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 flex items-center justify-center">
                <FileText className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Chuyển PDF → Tài liệu VinaDoc' : 'Convert PDF → VinaDoc'}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isVi
                  ? 'Trích xuất văn bản theo từng trang PDF và mở thẳng trong trình soạn thảo VinaDoc để chỉnh sửa.'
                  : 'Extract PDF pages directly into an editable VinaDoc document.'}
              </p>
            </button>

            <button
              type="button"
              onClick={() => handleConvertPdfToOffice('excel')}
              disabled={Boolean(busyMsg)}
              className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500 bg-white dark:bg-slate-900 text-left space-y-2 transition-colors"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Chuyển PDF → Bảng tính VinaSheet' : 'Convert PDF → VinaSheet'}
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">
                {isVi
                  ? 'Tự tách các dòng/cột dữ liệu trong báo cáo PDF sang trang tính VinaSheet để tính công thức.'
                  : 'Split PDF rows and columns into an editable VinaSheet spreadsheet.'}
              </p>
            </button>
          </div>
        ) : (
          <div className="flex-1 flex min-h-0 overflow-hidden">
            {/* Left Tool Sidebar */}
            <aside className="w-64 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/70 p-3 space-y-3 overflow-y-auto text-xs">
              <div className="font-bold text-slate-700 dark:text-slate-300">
                {isVi ? 'Công cụ chèn lên PDF' : 'PDF Markup Tools'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'highlight', icon: Highlighter, label: 'Highlight' },
                    { id: 'text', icon: Type, label: isVi ? 'Ghi chú chữ' : 'Text Note' },
                    { id: 'signature', icon: PenTool, label: isVi ? 'Ký tay' : 'Signature' },
                    { id: 'stamp', icon: Stamp, label: isVi ? 'Con dấu đỏ' : 'Red Stamp' },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setTool(item.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border font-semibold transition-colors ${
                        tool === item.id
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-blue-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {tool === 'highlight' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? 'Kéo thả chuột trên trang PDF để tô sáng:' : 'Drag across PDF page to highlight:'}
                  </div>
                  <div className="flex items-center gap-2">
                    {['#fde047', '#86efac', '#f9a8d4', '#93c5fd'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setHighlightColor(c)}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full border border-slate-300 ${highlightColor === c ? 'ring-2 ring-blue-600' : ''}`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {tool === 'text' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <label className="font-semibold text-slate-600 dark:text-slate-300 block">
                    {isVi ? 'Nội dung ghi chú (bấm lên trang PDF để đặt):' : 'Note text (click PDF page to place):'}
                  </label>
                  <input
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="w-full px-2 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              {tool === 'signature' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-600 dark:text-slate-300">
                      {isVi ? 'Ký tay bên dưới rồi bấm lên PDF:' : 'Sign below then click PDF:'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const c = sigCanvasRef.current;
                        if (c) c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
                        setSignatureDataUrl('');
                      }}
                      className="text-[10.5px] text-rose-600 hover:underline"
                    >
                      {isVi ? 'Xóa' : 'Clear'}
                    </button>
                  </div>
                  <canvas
                    ref={sigCanvasRef}
                    width={220}
                    height={90}
                    onMouseDown={(e) => {
                      sigDrawingRef.current = true;
                      const c = sigCanvasRef.current;
                      const ctx = c?.getContext('2d');
                      if (!c || !ctx) return;
                      const r = c.getBoundingClientRect();
                      ctx.strokeStyle = '#1e3a8a';
                      ctx.lineWidth = 2.4;
                      ctx.lineCap = 'round';
                      ctx.beginPath();
                      ctx.moveTo(e.clientX - r.left, e.clientY - r.top);
                    }}
                    onMouseMove={(e) => {
                      if (!sigDrawingRef.current) return;
                      const c = sigCanvasRef.current;
                      const ctx = c?.getContext('2d');
                      if (!c || !ctx) return;
                      const r = c.getBoundingClientRect();
                      ctx.lineTo(e.clientX - r.left, e.clientY - r.top);
                      ctx.stroke();
                    }}
                    onMouseUp={() => {
                      sigDrawingRef.current = false;
                      const c = sigCanvasRef.current;
                      if (c) setSignatureDataUrl(c.toDataURL('image/png'));
                    }}
                    onMouseLeave={() => {
                      if (!sigDrawingRef.current) return;
                      sigDrawingRef.current = false;
                      const c = sigCanvasRef.current;
                      if (c) setSignatureDataUrl(c.toDataURL('image/png'));
                    }}
                    className="w-full h-[90px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white cursor-crosshair"
                  />
                </div>
              )}

              {tool === 'stamp' && (
                <div className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                  <div className="font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? 'Nội dung con dấu đỏ (bấm lên PDF để đóng):' : 'Stamp label (click PDF to place):'}
                  </div>
                  <input
                    value={stampOrg}
                    onChange={(e) => setStampOrg(e.target.value)}
                    placeholder="Tên công ty..."
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <input
                    value={stampSub}
                    onChange={(e) => setStampSub(e.target.value)}
                    placeholder="ĐÃ PHÊ DUYỆT"
                    className="w-full px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </div>
              )}

              <div className="flex items-center gap-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setAnnotations((prev) => prev.slice(0, -1))}
                  disabled={annotations.length === 0}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-40"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Hoàn tác' : 'Undo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAnnotations([])}
                  disabled={annotations.length === 0}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 bg-white dark:bg-slate-900 disabled:opacity-40"
                  title={isVi ? 'Xóa hết chú thích' : 'Clear all'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </aside>

            {/* Interactive PDF Page Canvas */}
            <div className="flex-1 flex flex-col bg-slate-200/80 dark:bg-slate-950 overflow-hidden">
              <div className="px-4 py-2 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-center gap-3 text-xs shrink-0">
                <button
                  type="button"
                  disabled={currentPage <= 0}
                  onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono tabular-nums font-semibold">
                  {isVi ? 'Trang' : 'Page'} {currentPage + 1} / {pageCount}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= pageCount - 1}
                  onClick={() => setCurrentPage((p) => Math.min(pageCount - 1, p + 1))}
                  className="p-1 rounded border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-auto p-6 flex justify-center items-start">
                <div
                  className="relative inline-block shadow-xl bg-white select-none cursor-crosshair"
                  onMouseDown={handleOverlayMouseDown}
                  onMouseMove={(e) => {
                    if (dragStart) setDragNow(getRelativePct(e));
                  }}
                  onMouseUp={handleOverlayMouseUp}
                >
                  <canvas ref={pdfCanvasRef} className="block max-w-full h-auto" />

                  {/* Live Highlight Drag Preview */}
                  {dragStart && dragNow && (
                    <div
                      style={{
                        left: `${Math.min(dragStart.xPct, dragNow.xPct)}%`,
                        top: `${Math.min(dragStart.yPct, dragNow.yPct)}%`,
                        width: `${Math.abs(dragNow.xPct - dragStart.xPct)}%`,
                        height: `${Math.abs(dragNow.yPct - dragStart.yPct)}%`,
                        backgroundColor: highlightColor,
                      }}
                      className="absolute opacity-45 pointer-events-none rounded-xs"
                    />
                  )}

                  {/* Placed Annotations on Current Page */}
                  {pageAnnotations.map((ann) => {
                    if (ann.kind === 'highlight') {
                      return (
                        <div
                          key={ann.id}
                          style={{
                            left: `${ann.xPct}%`,
                            top: `${ann.yPct}%`,
                            width: `${ann.wPct}%`,
                            height: `${ann.hPct}%`,
                            backgroundColor: ann.color,
                          }}
                          className="absolute opacity-40 pointer-events-none rounded-xs"
                        />
                      );
                    }
                    if (ann.kind === 'text') {
                      return (
                        <div
                          key={ann.id}
                          style={{ left: `${ann.xPct}%`, top: `${ann.yPct}%` }}
                          className="absolute px-2 py-0.5 rounded bg-white/90 border border-blue-400 text-blue-900 text-xs font-bold shadow-xs pointer-events-none"
                        >
                          {ann.text}
                        </div>
                      );
                    }
                    return (
                      <img
                        key={ann.id}
                        src={ann.dataUrl}
                        alt={ann.kind}
                        style={{
                          left: `${ann.xPct}%`,
                          top: `${ann.yPct}%`,
                          width: `${ann.wPct}%`,
                        }}
                        className="absolute pointer-events-none"
                      />
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
