import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  EyeOff,
  FileSpreadsheet,
  FolderArchive,
  GitCompare,
  Layers,
  Loader2,
  RotateCcw,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import type { AppLanguage, CellStyle, ExcelPayload } from '../types';
import { downloadBlob } from '../utils/officeIO';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url
).toString();

/* ============================================================================
   1. VINAREDACT PRO — CHE MỜ & ẨN THÔNG TIN MẬT TRÊN ẢNH / PDF (100% TẠI MÁY)
============================================================================ */

interface RedactBox {
  id: string;
  page: number;
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
  mode: 'blackout' | 'blur' | 'pixelate';
}

interface LoadedRedactPage {
  pageNum: number;
  dataUrl: string;
  width: number;
  height: number;
}

export const VinaRedactProModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [pages, setPages] = useState<LoadedRedactPage[]>([]);
  const [sourceName, setSourceName] = useState('');
  const [sourceIsPdf, setSourceIsPdf] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [boxes, setBoxes] = useState<RedactBox[]>([]);
  const [mode, setMode] = useState<'blackout' | 'blur' | 'pixelate'>('pixelate');
  const [watermarkEnabled, setWatermarkEnabled] = useState(true);
  const [watermarkText, setWatermarkText] = useState(
    'CHỈ DÙNG ĐỂ ĐỐI CHIẾU · KHÔNG CÓ GIÁ TRỊ GIAO DỊCH'
  );
  const [watermarkOpacity, setWatermarkOpacity] = useState(0.22);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  // Drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [draftRect, setDraftRect] = useState<{ x: number; y: number; w: number; h: number } | null>(
    null
  );

  const activePageData = pages.find((p) => p.pageNum === currentPage) || null;
  const pageBoxes = useMemo(
    () => boxes.filter((b) => b.page === currentPage),
    [boxes, currentPage]
  );

  const handleLoadFile = async (file: File) => {
    setBusy(true);
    setStatusMsg('');
    setBoxes([]);
    setCurrentPage(1);
    setSourceName(file.name.replace(/\.[^/.]+$/, ''));

    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        setSourceIsPdf(true);
        const buf = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
        const maxPages = Math.min(pdf.numPages, 20);
        const loaded: LoadedRedactPage[] = [];
        for (let i = 1; i <= maxPages; i++) {
          const page = await pdf.getPage(i);
          const viewport = page.getViewport({ scale: 1.6 });
          const off = document.createElement('canvas');
          off.width = Math.round(viewport.width);
          off.height = Math.round(viewport.height);
          const ctx = off.getContext('2d');
          if (ctx) {
            await page.render({ canvasContext: ctx, viewport, canvas: off }).promise;
            loaded.push({
              pageNum: i,
              dataUrl: off.toDataURL('image/png'),
              width: off.width,
              height: off.height,
            });
          }
        }
        setPages(loaded);
        setStatusMsg(
          isVi
            ? `Đã nạp ${loaded.length} trang PDF tại bộ nhớ máy (0% tải lên máy chủ).`
            : `Loaded ${loaded.length} PDF page(s) locally in browser memory.`
        );
      } else {
        setSourceIsPdf(false);
        const url = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const el = new Image();
          el.onload = () => resolve(el);
          el.onerror = reject;
          el.src = url;
        });
        setPages([
          {
            pageNum: 1,
            dataUrl: url,
            width: img.naturalWidth || 1200,
            height: img.naturalHeight || 800,
          },
        ]);
        setStatusMsg(
          isVi
            ? 'Đã nạp ảnh tại trình duyệt. Kéo chuột trực tiếp lên vùng cần che mờ.'
            : 'Image loaded locally. Drag over any sensitive area to redact.'
        );
      }
    } catch {
      setStatusMsg(
        isVi
          ? 'Không thể đọc tệp này. Vui lòng chọn ảnh PNG/JPG/WebP hoặc PDF hợp lệ.'
          : 'Could not read this file. Please select a valid PNG/JPG/WebP image or PDF.'
      );
    } finally {
      setBusy(false);
    }
  };

  const renderPageToCanvas = async (
    targetCanvas: HTMLCanvasElement,
    pageData: LoadedRedactPage,
    pageBoxList: RedactBox[],
    previewDraft?: { x: number; y: number; w: number; h: number } | null
  ) => {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = pageData.dataUrl;
    });

    targetCanvas.width = pageData.width;
    targetCanvas.height = pageData.height;
    const ctx = targetCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
    ctx.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);

    const applyBox = (
      x: number,
      y: number,
      w: number,
      h: number,
      boxMode: 'blackout' | 'blur' | 'pixelate'
    ) => {
      const px = Math.max(0, Math.round(x * targetCanvas.width));
      const py = Math.max(0, Math.round(y * targetCanvas.height));
      const pw = Math.max(4, Math.round(w * targetCanvas.width));
      const ph = Math.max(4, Math.round(h * targetCanvas.height));

      if (boxMode === 'blackout') {
        ctx.save();
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(px, py, pw, ph);
        ctx.restore();
      } else if (boxMode === 'blur') {
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pw, ph);
        ctx.clip();
        ctx.filter = 'blur(14px)';
        ctx.drawImage(img, 0, 0, targetCanvas.width, targetCanvas.height);
        ctx.filter = 'none';
        ctx.fillStyle = 'rgba(15, 23, 42, 0.14)';
        ctx.fillRect(px, py, pw, ph);
        ctx.restore();
      } else {
        // Pixelate Mosaic
        const block = Math.max(8, Math.round(Math.min(pw, ph) / 4));
        const sw = Math.max(2, Math.ceil(pw / block));
        const sh = Math.max(2, Math.ceil(ph / block));
        const tiny = document.createElement('canvas');
        tiny.width = sw;
        tiny.height = sh;
        const tctx = tiny.getContext('2d');
        if (tctx) {
          tctx.drawImage(img, px, py, pw, ph, 0, 0, sw, sh);
          ctx.save();
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(tiny, 0, 0, sw, sh, px, py, pw, ph);
          ctx.restore();
        }
      }
    };

    pageBoxList.forEach((b) => applyBox(b.x, b.y, b.w, b.h, b.mode));

    // Optional anti-misuse diagonal watermark
    if (watermarkEnabled && watermarkText.trim()) {
      ctx.save();
      ctx.translate(targetCanvas.width / 2, targetCanvas.height / 2);
      ctx.rotate(-Math.PI / 6);
      const fontSize = Math.max(16, Math.round(targetCanvas.width * 0.024));
      ctx.font = `700 ${fontSize}px sans-serif`;
      ctx.fillStyle = `rgba(220, 38, 38, ${watermarkOpacity})`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepY = fontSize * 5.2;
      for (let row = -3; row <= 3; row++) {
        ctx.fillText(watermarkText.trim(), 0, row * stepY);
      }
      ctx.restore();
    }

    if (previewDraft) {
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = Math.max(2, Math.round(targetCanvas.width * 0.003));
      ctx.setLineDash([8, 5]);
      ctx.fillStyle = 'rgba(37, 99, 235, 0.18)';
      ctx.fillRect(
        previewDraft.x * targetCanvas.width,
        previewDraft.y * targetCanvas.height,
        previewDraft.w * targetCanvas.width,
        previewDraft.h * targetCanvas.height
      );
      ctx.strokeRect(
        previewDraft.x * targetCanvas.width,
        previewDraft.y * targetCanvas.height,
        previewDraft.w * targetCanvas.width,
        previewDraft.h * targetCanvas.height
      );
      ctx.restore();
    }
  };

  useEffect(() => {
    if (!activePageData || !canvasRef.current) return;
    void renderPageToCanvas(canvasRef.current, activePageData, pageBoxes, draftRect);
  }, [activePageData, pageBoxes, draftRect, watermarkEnabled, watermarkText, watermarkOpacity]);

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activePageData) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getNormalizedCoords(e);
    dragStartRef.current = pt;
    setDraftRect({ x: pt.x, y: pt.y, w: 0, h: 0 });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStartRef.current) return;
    const pt = getNormalizedCoords(e);
    const sx = dragStartRef.current.x;
    const sy = dragStartRef.current.y;
    setDraftRect({
      x: Math.min(sx, pt.x),
      y: Math.min(sy, pt.y),
      w: Math.abs(pt.x - sx),
      h: Math.abs(pt.y - sy),
    });
  };

  const handlePointerUp = () => {
    if (!dragStartRef.current || !draftRect) {
      dragStartRef.current = null;
      setDraftRect(null);
      return;
    }
    if (draftRect.w > 0.01 && draftRect.h > 0.01) {
      setBoxes((prev) => [
        ...prev,
        {
          id: `red_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          page: currentPage,
          x: draftRect.x,
          y: draftRect.y,
          w: draftRect.w,
          h: draftRect.h,
          mode,
        },
      ]);
    }
    dragStartRef.current = null;
    setDraftRect(null);
  };

  const handleExportPng = async () => {
    if (!activePageData) return;
    setBusy(true);
    try {
      const out = document.createElement('canvas');
      await renderPageToCanvas(out, activePageData, pageBoxes, null);
      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'));
      if (blob) {
        downloadBlob(
          blob,
          `${sourceName || 'tai-lieu'}_da-che-mo${pages.length > 1 ? `_trang-${currentPage}` : ''}.png`
        );
        setStatusMsg(
          isVi
            ? 'Đã tải ảnh PNG đã che mờ vĩnh viễn (không thể khôi phục vùng ẩn).'
            : 'Downloaded permanently redacted PNG.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleExportPdf = async () => {
    if (pages.length === 0) return;
    setBusy(true);
    try {
      const pdfDoc = await PDFDocument.create();
      for (const p of pages) {
        const out = document.createElement('canvas');
        const pBoxes = boxes.filter((b) => b.page === p.pageNum);
        await renderPageToCanvas(out, p, pBoxes, null);
        const pngBytes = await fetch(out.toDataURL('image/png')).then((r) => r.arrayBuffer());
        const embedded = await pdfDoc.embedPng(pngBytes);
        const page = pdfDoc.addPage([p.width * 0.6, p.height * 0.6]);
        page.drawImage(embedded, {
          x: 0,
          y: 0,
          width: p.width * 0.6,
          height: p.height * 0.6,
        });
      }
      const bytes = await pdfDoc.save();
      downloadBlob(
        new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' }),
        `${sourceName || 'tai-lieu'}_da-che-mo.pdf`
      );
      setStatusMsg(
        isVi
          ? `Đã xuất file PDF an toàn (${pages.length} trang) với lớp che mờ phẳng vĩnh viễn.`
          : `Exported flattened secure PDF (${pages.length} page(s)).`
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <EyeOff className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaRedact Pro · Che mờ & Ẩn thông tin mật Ảnh/PDF (100% tại máy)'
                  : 'VinaRedact Pro · Local Image & PDF Redaction'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Che số CCCD, STK, SĐT, bảng lương trực tiếp trên trình duyệt · Không tải file lên máy chủ'
                  : 'Hide IDs, bank numbers & salaries locally in browser · Zero server upload'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left Controls */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 space-y-4 overflow-y-auto bg-slate-50/70 dark:bg-slate-950/40">
            <div>
              <label className="w-full h-11 px-4 rounded-xl border border-dashed border-blue-400 dark:border-blue-600 bg-blue-50/60 dark:bg-blue-950/30 hover:bg-blue-100/70 dark:hover:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>{isVi ? 'Chọn ảnh (PNG/JPG) hoặc file PDF' : 'Upload Image (PNG/JPG) or PDF'}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleLoadFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {isVi ? 'Kiểu che thông tin' : 'Redaction Style'}
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800">
                {(
                  [
                    { id: 'pixelate', label: isVi ? 'Ô vuông' : 'Pixelate' },
                    { id: 'blur', label: isVi ? 'Làm mờ' : 'Blur' },
                    { id: 'blackout', label: isVi ? 'Bôi đen' : 'Blackout' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`py-1.5 rounded-lg text-xs font-bold transition-colors ${
                      mode === item.id
                        ? 'bg-white dark:bg-slate-900 text-slate-950 dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Watermark Overlay */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Đóng chữ chéo chống lạm dụng' : 'Anti-misuse diagonal watermark'}
                </span>
                <input
                  type="checkbox"
                  checked={watermarkEnabled}
                  onChange={(e) => setWatermarkEnabled(e.target.checked)}
                  className="rounded accent-blue-600"
                />
              </label>
              {watermarkEnabled && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                    placeholder="CHỈ DÙNG ĐỂ ĐỐI CHIẾU..."
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>{isVi ? 'Độ đậm chữ chéo' : 'Watermark opacity'}</span>
                    <span className="tabular-nums font-semibold">
                      {Math.round(watermarkOpacity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.08}
                    max={0.55}
                    step={0.02}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-full accent-rose-600"
                  />
                </div>
              )}
            </div>

            {/* Regions list */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  {isVi ? `Vùng đã che trang ${currentPage}` : `Redactions on page ${currentPage}`} (
                  <span className="tabular-nums">{pageBoxes.length}</span>)
                </span>
                {pageBoxes.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setBoxes((prev) => prev.filter((b) => b.page !== currentPage))}
                    className="text-[11px] font-semibold text-rose-600 hover:underline inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isVi ? 'Xóa hết trang này' : 'Clear page'}</span>
                  </button>
                )}
              </div>
              {pageBoxes.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Giữ và kéo chuột trên ảnh/PDF bên phải để tạo ô che mờ.'
                    : 'Click and drag on the preview to draw redaction masks.'}
                </p>
              ) : (
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {pageBoxes.map((b, i) => (
                    <div
                      key={b.id}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                    >
                      <span className="text-slate-700 dark:text-slate-200 tabular-nums">
                        #{i + 1} · {b.mode === 'blackout' ? 'Bôi đen' : b.mode === 'blur' ? 'Làm mờ' : 'Ô vuông'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setBoxes((prev) => prev.filter((item) => item.id !== b.id))}
                        className="text-slate-400 hover:text-rose-600"
                        title={isVi ? 'Gỡ ô này' : 'Remove mask'}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Export buttons */}
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={!activePageData || busy}
                onClick={handleExportPng}
                className="w-full h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>{isVi ? 'Tải ảnh PNG đã che mờ' : 'Download Redacted PNG'}</span>
              </button>
              <button
                type="button"
                disabled={pages.length === 0 || busy}
                onClick={handleExportPdf}
                className="w-full h-10 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 disabled:opacity-50 text-white dark:text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors"
              >
                <Shield className="w-4 h-4" />
                <span>
                  {isVi
                    ? `Xuất file PDF phẳng an toàn${sourceIsPdf && pages.length > 1 ? ` (${pages.length} trang)` : ''}`
                    : `Export Flattened Secure PDF`}
                </span>
              </button>
            </div>

            {statusMsg && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {statusMsg}
              </p>
            )}
          </div>

          {/* Right Interactive Canvas */}
          <div className="lg:col-span-8 flex flex-col min-h-[340px] bg-slate-100 dark:bg-slate-950 overflow-hidden">
            {pages.length > 1 && (
              <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
                  {isVi ? `Trang ${currentPage} / ${pages.length}` : `Page ${currentPage} / ${pages.length}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= pages.length}
                    onClick={() => setCurrentPage((p) => Math.min(pages.length, p + 1))}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-auto p-4 flex items-center justify-center">
              {busy ? (
                <div className="flex flex-col items-center gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                  <span>{isVi ? 'Đang xử lý ngay trên trình duyệt...' : 'Processing locally...'}</span>
                </div>
              ) : activePageData ? (
                <canvas
                  ref={canvasRef}
                  onPointerDown={handlePointerDown}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  className="max-w-full max-h-[68vh] object-contain rounded-lg shadow-md border border-slate-300 dark:border-slate-700 cursor-crosshair touch-none select-none bg-white"
                />
              ) : (
                <div className="text-center max-w-md space-y-2.5 p-6">
                  <div className="w-12 h-12 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mx-auto flex items-center justify-center text-slate-400">
                    <Eraser className="w-6 h-6" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-800 dark:text-slate-100">
                    {isVi ? 'Chưa có ảnh hoặc PDF nào được nạp' : 'No image or PDF loaded yet'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {isVi
                      ? 'Chọn ảnh chụp CCCD, sao kê ngân hàng, bảng lương hoặc hợp đồng PDF ở cột bên trái để bắt đầu khoanh vùng che mờ.'
                      : 'Select an ID photo, bank statement, payroll screenshot, or PDF on the left to start redacting.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. VINABANK RECONCILE — ĐỐI SOÁT SAO KÊ NGÂN HÀNG & CÔNG NỢ TỰ ĐỘNG (0Đ)
============================================================================ */

interface ParsedSheetTable {
  fileName: string;
  headers: string[];
  rows: Record<string, string>[];
}

interface ReconcileEntry {
  id: string;
  status: 'matched' | 'diff' | 'unpaid' | 'unknown_bank';
  invoiceRef: string;
  invoiceCustomer: string;
  invoiceAmount: number;
  bankDate: string;
  bankMemo: string;
  bankAmount: number;
  delta: number;
}

function parseVndNumber(raw: string): number {
  if (!raw) return 0;
  const cleaned = String(raw)
    .replace(/[^\d.,-]/g, '')
    .trim();
  if (!cleaned) return 0;
  // Handle Vietnamese thousands separators like 12.500.000 or 12,500,000
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;
  let normalized = cleaned;
  if (dotCount > 1) normalized = normalized.replace(/\./g, '').replace(',', '.');
  else if (commaCount > 1) normalized = normalized.replace(/,/g, '');
  else if (dotCount === 1 && /\.\d{3}$/.test(normalized)) normalized = normalized.replace('.', '');
  else if (commaCount === 1 && /,\d{3}$/.test(normalized)) normalized = normalized.replace(',', '');
  else normalized = normalized.replace(',', '.');
  const val = Number(normalized);
  return Number.isFinite(val) ? Math.round(val) : 0;
}

function normalizeToken(s: string): string {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase();
}

function guessCol(headers: string[], keywords: string[]): string {
  for (const kw of keywords) {
    const found = headers.find((h) => normalizeToken(h).includes(kw));
    if (found) return found;
  }
  return headers[0] || '';
}

async function parseExcelOrCsv(file: File): Promise<ParsedSheetTable> {
  const buf = await file.arrayBuffer();
  const wb = await XLSX.readAsync(buf, { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
  const nonEmpty = matrix.filter(
    (r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== '')
  );
  if (nonEmpty.length === 0) {
    return { fileName: file.name, headers: [], rows: [] };
  }
  const headers = (nonEmpty[0] as unknown[]).map((h, idx) => {
    const label = String(h ?? '').trim();
    return label || `Cột ${idx + 1}`;
  });
  const rows = nonEmpty.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = String((r as unknown[])[idx] ?? '').trim();
    });
    return obj;
  });
  return { fileName: file.name, headers, rows };
}

export const VinaBankReconcileModal: React.FC<{
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}> = ({ lang, onCreateExcelDoc, onClose }) => {
  const isVi = lang === 'vi';
  const [bankTable, setBankTable] = useState<ParsedSheetTable | null>(null);
  const [invoiceTable, setInvoiceTable] = useState<ParsedSheetTable | null>(null);

  const [bankAmountCol, setBankAmountCol] = useState('');
  const [bankMemoCol, setBankMemoCol] = useState('');
  const [bankDateCol, setBankDateCol] = useState('');

  const [invRefCol, setInvRefCol] = useState('');
  const [invCustomerCol, setInvCustomerCol] = useState('');
  const [invAmountCol, setInvAmountCol] = useState('');

  const [tolerance, setTolerance] = useState(5000);
  const [filterTab, setFilterTab] = useState<'all' | 'matched' | 'diff' | 'unpaid' | 'unknown_bank'>('all');
  const [notice, setNotice] = useState('');

  const loadBankFile = async (file: File) => {
    const parsed = await parseExcelOrCsv(file);
    setBankTable(parsed);
    setBankAmountCol(guessCol(parsed.headers, ['TIEN', 'AMOUNT', 'CREDIT', 'CO', 'PSCO', 'GIA']));
    setBankMemoCol(guessCol(parsed.headers, ['NOIDUNG', 'DIENGIAI', 'MEMO', 'DESC', 'REF']));
    setBankDateCol(guessCol(parsed.headers, ['NGAY', 'DATE', 'TIME']));
  };

  const loadInvoiceFile = async (file: File) => {
    const parsed = await parseExcelOrCsv(file);
    setInvoiceTable(parsed);
    setInvRefCol(guessCol(parsed.headers, ['MAHD', 'SOHD', 'MADON', 'INVOICE', 'CODE', 'MA']));
    setInvCustomerCol(guessCol(parsed.headers, ['KHACH', 'CONGTY', 'TEN', 'CUSTOMER', 'CLIENT']));
    setInvAmountCol(guessCol(parsed.headers, ['TONG', 'TIEN', 'AMOUNT', 'CONGNO', 'PHAI']));
  };

  const loadSampleData = () => {
    const sampleBank: ParsedSheetTable = {
      fileName: 'SaoKe_VCB_Thang12.xlsx',
      headers: ['Ngày GD', 'Nội dung chuyển khoản', 'Số tiền ghi có'],
      rows: [
        { 'Ngày GD': '02/12/2026', 'Nội dung chuyển khoản': 'CTY MINH PHAT TT HD2601', 'Số tiền ghi có': '45.000.000' },
        { 'Ngày GD': '04/12/2026', 'Nội dung chuyển khoản': 'NGUYEN HOANG AN THANH TOAN HD2602', 'Số tiền ghi có': '18.450.000' },
        { 'Ngày GD': '07/12/2026', 'Nội dung chuyển khoản': 'CONG TY SAO MAI CHUYEN KHOAN HD2603', 'Số tiền ghi có': '32.000.000' },
        { 'Ngày GD': '09/12/2026', 'Nội dung chuyển khoản': 'TRAN THI LAN DAT COC KHONG RO MA', 'Số tiền ghi có': '5.500.000' },
        { 'Ngày GD': '11/12/2026', 'Nội dung chuyển khoản': 'DELTA LOGISTICS TT HD2605', 'Số tiền ghi có': '27.500.000' },
      ],
    };
    const sampleInv: ParsedSheetTable = {
      fileName: 'BangCongNo_Thang12.xlsx',
      headers: ['Mã hóa đơn', 'Khách hàng', 'Số tiền phải thu'],
      rows: [
        { 'Mã hóa đơn': 'HD2601', 'Khách hàng': 'Công ty TNHH Minh Phát', 'Số tiền phải thu': '45.000.000' },
        { 'Mã hóa đơn': 'HD2602', 'Khách hàng': 'Nguyễn Hoàng An', 'Số tiền phải thu': '18.500.000' },
        { 'Mã hóa đơn': 'HD2603', 'Khách hàng': 'Công ty CP Sao Mai', 'Số tiền phải thu': '32.000.000' },
        { 'Mã hóa đơn': 'HD2604', 'Khách hàng': 'Công ty Xây dựng An Bình', 'Số tiền phải thu': '64.000.000' },
        { 'Mã hóa đơn': 'HD2605', 'Khách hàng': 'Delta Logistics VN', 'Số tiền phải thu': '27.500.000' },
      ],
    };
    setBankTable(sampleBank);
    setInvoiceTable(sampleInv);
    setBankDateCol('Ngày GD');
    setBankMemoCol('Nội dung chuyển khoản');
    setBankAmountCol('Số tiền ghi có');
    setInvRefCol('Mã hóa đơn');
    setInvCustomerCol('Khách hàng');
    setInvAmountCol('Số tiền phải thu');
    setNotice(isVi ? 'Đã nạp dữ liệu mẫu sao kê & công nợ để thử ngay.' : 'Loaded sample bank & invoice data.');
  };

  const results = useMemo<ReconcileEntry[]>(() => {
    if (!bankTable || !invoiceTable) return [];
    const usedBankIdx = new Set<number>();
    const entries: ReconcileEntry[] = [];

    invoiceTable.rows.forEach((inv, idx) => {
      const ref = inv[invRefCol] || `HD-${idx + 1}`;
      const customer = inv[invCustomerCol] || '';
      const invAmt = parseVndNumber(inv[invAmountCol]);
      const refNorm = normalizeToken(ref);

      // 1. Try matching by reference token inside bank memo
      let bestBankIdx = -1;
      for (let b = 0; b < bankTable.rows.length; b++) {
        if (usedBankIdx.has(b)) continue;
        const memoNorm = normalizeToken(bankTable.rows[b][bankMemoCol]);
        if (refNorm.length >= 3 && memoNorm.includes(refNorm)) {
          bestBankIdx = b;
          break;
        }
      }

      // 2. Fallback: exact amount match
      if (bestBankIdx === -1 && invAmt > 0) {
        for (let b = 0; b < bankTable.rows.length; b++) {
          if (usedBankIdx.has(b)) continue;
          const bAmt = parseVndNumber(bankTable.rows[b][bankAmountCol]);
          if (Math.abs(bAmt - invAmt) <= tolerance) {
            bestBankIdx = b;
            break;
          }
        }
      }

      if (bestBankIdx !== -1) {
        usedBankIdx.add(bestBankIdx);
        const brow = bankTable.rows[bestBankIdx];
        const bAmt = parseVndNumber(brow[bankAmountCol]);
        const delta = bAmt - invAmt;
        entries.push({
          id: `rec_inv_${idx}`,
          status: Math.abs(delta) <= tolerance ? 'matched' : 'diff',
          invoiceRef: ref,
          invoiceCustomer: customer,
          invoiceAmount: invAmt,
          bankDate: brow[bankDateCol] || '',
          bankMemo: brow[bankMemoCol] || '',
          bankAmount: bAmt,
          delta,
        });
      } else {
        entries.push({
          id: `rec_unpaid_${idx}`,
          status: 'unpaid',
          invoiceRef: ref,
          invoiceCustomer: customer,
          invoiceAmount: invAmt,
          bankDate: '',
          bankMemo: '',
          bankAmount: 0,
          delta: -invAmt,
        });
      }
    });

    // Remaining bank credits without matching invoice
    bankTable.rows.forEach((brow, bIdx) => {
      if (usedBankIdx.has(bIdx)) return;
      const bAmt = parseVndNumber(brow[bankAmountCol]);
      if (bAmt <= 0) return;
      entries.push({
        id: `rec_bank_${bIdx}`,
        status: 'unknown_bank',
        invoiceRef: '—',
        invoiceCustomer: isVi ? 'Chưa khớp hóa đơn' : 'Unmatched credit',
        invoiceAmount: 0,
        bankDate: brow[bankDateCol] || '',
        bankMemo: brow[bankMemoCol] || '',
        bankAmount: bAmt,
        delta: bAmt,
      });
    });

    return entries;
  }, [
    bankTable,
    invoiceTable,
    bankAmountCol,
    bankMemoCol,
    bankDateCol,
    invRefCol,
    invCustomerCol,
    invAmountCol,
    tolerance,
    isVi,
  ]);

  const counts = useMemo(
    () => ({
      all: results.length,
      matched: results.filter((r) => r.status === 'matched').length,
      diff: results.filter((r) => r.status === 'diff').length,
      unpaid: results.filter((r) => r.status === 'unpaid').length,
      unknown_bank: results.filter((r) => r.status === 'unknown_bank').length,
      totalMatchedVnd: results
        .filter((r) => r.status === 'matched')
        .reduce((sum, r) => sum + r.bankAmount, 0),
      totalUnpaidVnd: results
        .filter((r) => r.status === 'unpaid')
        .reduce((sum, r) => sum + r.invoiceAmount, 0),
    }),
    [results]
  );

  const visibleRows = useMemo(
    () => (filterTab === 'all' ? results : results.filter((r) => r.status === filterTab)),
    [results, filterTab]
  );

  const statusLabel = (s: ReconcileEntry['status']) => {
    if (s === 'matched') return isVi ? 'Đã khớp' : 'Matched';
    if (s === 'diff') return isVi ? 'Chênh lệch' : 'Discrepancy';
    if (s === 'unpaid') return isVi ? 'Chưa thanh toán' : 'Unpaid';
    return isVi ? 'Giao dịch lạ' : 'Unknown credit';
  };

  const handleExportVinaSheet = () => {
    if (results.length === 0) return;
    const cells: Record<string, string> = {
      A1: 'Trạng thái',
      B1: 'Mã hóa đơn',
      C1: 'Khách hàng',
      D1: 'Phải thu (VNĐ)',
      E1: 'Ngày sao kê',
      F1: 'Nội dung CK',
      G1: 'Thực thu NH (VNĐ)',
      H1: 'Chênh lệch (VNĐ)',
    };
    const styles: Record<string, CellStyle> = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1', 'H1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' };
    });

    results.forEach((r, idx) => {
      const row = idx + 2;
      cells[`A${row}`] = statusLabel(r.status);
      cells[`B${row}`] = r.invoiceRef;
      cells[`C${row}`] = r.invoiceCustomer;
      cells[`D${row}`] = String(r.invoiceAmount);
      cells[`E${row}`] = r.bankDate;
      cells[`F${row}`] = r.bankMemo;
      cells[`G${row}`] = String(r.bankAmount);
      cells[`H${row}`] = `=G${row}-D${row}`;

      const bg =
        r.status === 'matched'
          ? '#ecfdf5'
          : r.status === 'diff'
          ? '#fffbeb'
          : r.status === 'unpaid'
          ? '#fef2f2'
          : '#eff6ff';
      styles[`A${row}`] = { bold: true, bg };
      styles[`D${row}`] = { format: 'vnd', align: 'right' };
      styles[`G${row}`] = { format: 'vnd', align: 'right' };
      styles[`H${row}`] = { format: 'vnd', align: 'right', bold: r.delta !== 0 };
    });

    const totalRow = results.length + 2;
    cells[`A${totalRow}`] = 'TỔNG CỘNG';
    cells[`D${totalRow}`] = `=SUM(D2:D${totalRow - 1})`;
    cells[`G${totalRow}`] = `=SUM(G2:G${totalRow - 1})`;
    cells[`H${totalRow}`] = `=SUM(H2:H${totalRow - 1})`;
    styles[`A${totalRow}`] = { bold: true, bg: '#f1f5f9' };
    styles[`D${totalRow}`] = { bold: true, format: 'vnd', align: 'right', bg: '#f1f5f9' };
    styles[`G${totalRow}`] = { bold: true, format: 'vnd', align: 'right', bg: '#f1f5f9' };
    styles[`H${totalRow}`] = { bold: true, format: 'vnd', align: 'right', bg: '#f1f5f9' };

    const payload: ExcelPayload = {
      activeSheetId: 'reconcile_1',
      sheets: [
        {
          id: 'reconcile_1',
          name: 'Đối soát NH',
          cells,
          styles,
          freezeRow1: true,
          colWidths: { A: 140, B: 110, C: 200, D: 135, E: 110, F: 240, G: 135, H: 135 },
        },
      ],
    };

    onCreateExcelDoc(
      `Báo cáo Đối soát Sao kê (${new Date().toLocaleDateString('vi-VN')})`,
      payload,
      'Kế toán & Đối soát'
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <GitCompare className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaBank Reconcile · Đối soát Sao kê Ngân hàng & Công nợ Tự động'
                  : 'VinaBank Reconcile · Automated Bank & Invoice Matching'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Khớp file Excel/CSV sao kê ngân hàng với danh sách hóa đơn · Xuất thẳng VinaSheet'
                  : 'Match Excel/CSV bank statements with invoices and export directly to VinaSheet'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadSampleData}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {isVi ? 'Nạp dữ liệu mẫu' : 'Load sample'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Upload + Column Mapping Bar */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Bank Statement Box */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                1. {isVi ? 'File Sao kê Ngân hàng (.xlsx / .csv)' : 'Bank Statement (.xlsx / .csv)'}
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{bankTable ? (isVi ? 'Đổi file' : 'Replace') : (isVi ? 'Chọn file' : 'Upload')}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void loadBankFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {bankTable ? (
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột số tiền' : 'Amount col'}</span>
                  <select
                    value={bankAmountCol}
                    onChange={(e) => setBankAmountCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {bankTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột nội dung CK' : 'Memo col'}</span>
                  <select
                    value={bankMemoCol}
                    onChange={(e) => setBankMemoCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {bankTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột ngày GD' : 'Date col'}</span>
                  <select
                    value={bankDateCol}
                    onChange={(e) => setBankDateCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {bankTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isVi ? 'Hỗ trợ sao kê VCB, TCB, MB, ACB, BIDV, TPBank...' : 'Supports any bank CSV/Excel export.'}
              </p>
            )}
          </div>

          {/* Invoice Ledger Box */}
          <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-900 dark:text-white">
                2. {isVi ? 'Bảng Hóa đơn / Công nợ (.xlsx / .csv)' : 'Invoices / AR Sheet (.xlsx / .csv)'}
              </span>
              <label className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{invoiceTable ? (isVi ? 'Đổi file' : 'Replace') : (isVi ? 'Chọn file' : 'Upload')}</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void loadInvoiceFile(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            {invoiceTable ? (
              <div className="grid grid-cols-3 gap-2">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột mã HĐ/Đơn' : 'Ref col'}</span>
                  <select
                    value={invRefCol}
                    onChange={(e) => setInvRefCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {invoiceTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột khách hàng' : 'Customer col'}</span>
                  <select
                    value={invCustomerCol}
                    onChange={(e) => setInvCustomerCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {invoiceTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-500">{isVi ? 'Cột tiền phải thu' : 'Due col'}</span>
                  <select
                    value={invAmountCol}
                    onChange={(e) => setInvAmountCol(e.target.value)}
                    className="w-full h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  >
                    {invoiceTable.headers.map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isVi ? 'Tự đối chiếu theo Mã hóa đơn trong nội dung chuyển khoản & số tiền.' : 'Auto-matches by invoice code in memo & amount.'}
              </p>
            )}
          </div>
        </div>

        {/* Summary + Filter Bar */}
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: `${isVi ? 'Tất cả' : 'All'} (${counts.all})` },
                { id: 'matched', label: `${isVi ? 'Đã khớp' : 'Matched'} (${counts.matched})` },
                { id: 'diff', label: `${isVi ? 'Chênh lệch' : 'Diff'} (${counts.diff})` },
                { id: 'unpaid', label: `${isVi ? 'Chưa TT' : 'Unpaid'} (${counts.unpaid})` },
                { id: 'unknown_bank', label: `${isVi ? 'GD lạ' : 'Unknown'} (${counts.unknown_bank})` },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFilterTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold tabular-nums transition-colors ${
                  filterTab === t.id
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
              <span>{isVi ? 'Dung sai phí CK:' : 'Fee tolerance:'}</span>
              <select
                value={tolerance}
                onChange={(e) => setTolerance(Number(e.target.value))}
                className="h-8 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-semibold tabular-nums"
              >
                <option value={0}>0 đ</option>
                <option value={5000}>± 5.000 đ</option>
                <option value={22000}>± 22.000 đ</option>
                <option value={50000}>± 50.000 đ</option>
              </select>
            </label>
            <button
              type="button"
              disabled={results.length === 0}
              onClick={handleExportVinaSheet}
              className="h-8 px-3.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{isVi ? 'Xuất sang VinaSheet' : 'Export to VinaSheet'}</span>
            </button>
          </div>
        </div>

        {/* Results Table */}
        <div className="flex-1 overflow-auto">
          {results.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                {isVi
                  ? 'Tải lên 2 file Excel/CSV hoặc bấm "Nạp dữ liệu mẫu" để chạy đối soát tự động'
                  : 'Upload both files or click "Load sample" to run automatic reconciliation'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Hệ thống khớp mã hóa đơn trong nội dung chuyển khoản và tự lọc khoản chênh lệch hoặc khách chưa thanh toán.'
                  : 'Matches invoice IDs in bank memos and highlights discrepancies or unpaid balances.'}
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="py-2.5 px-3 font-bold">{isVi ? 'Kết quả' : 'Status'}</th>
                  <th className="py-2.5 px-3 font-bold">{isVi ? 'Mã HĐ' : 'Ref'}</th>
                  <th className="py-2.5 px-3 font-bold">{isVi ? 'Khách hàng' : 'Customer'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Phải thu' : 'Invoiced'}</th>
                  <th className="py-2.5 px-3 font-bold">{isVi ? 'Nội dung Sao kê' : 'Bank Memo'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Thực thu NH' : 'Bank Credit'}</th>
                  <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Chênh lệch' : 'Delta'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                {visibleRows.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-2.5 px-3 font-bold whitespace-nowrap">
                      <span
                        className={
                          r.status === 'matched'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : r.status === 'diff'
                            ? 'text-amber-700 dark:text-amber-400'
                            : r.status === 'unpaid'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-blue-700 dark:text-blue-400'
                        }
                      >
                        {statusLabel(r.status)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 dark:text-white">
                      {r.invoiceRef}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                      {r.invoiceCustomer}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium text-slate-800 dark:text-slate-200">
                      {r.invoiceAmount ? `${r.invoiceAmount.toLocaleString('vi-VN')} đ` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 max-w-xs truncate" title={r.bankMemo}>
                      {r.bankDate ? `${r.bankDate} · ` : ''}
                      {r.bankMemo || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-medium text-slate-800 dark:text-slate-200">
                      {r.bankAmount ? `${r.bankAmount.toLocaleString('vi-VN')} đ` : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right tabular-nums font-bold ${
                        r.delta === 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {r.delta === 0
                        ? '0 đ'
                        : `${r.delta > 0 ? '+' : ''}${r.delta.toLocaleString('vi-VN')} đ`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer stats */}
        {results.length > 0 && (
          <div className="px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
            <div>
              {notice && <span className="text-blue-600 dark:text-blue-400 font-medium mr-3">{notice}</span>}
              <span>
                {isVi ? 'Đã thu khớp:' : 'Matched total:'}{' '}
                <strong className="text-emerald-700 dark:text-emerald-400">
                  {counts.totalMatchedVnd.toLocaleString('vi-VN')} đ
                </strong>
              </span>
              <span className="mx-2">·</span>
              <span>
                {isVi ? 'Còn phải thu:' : 'Unpaid total:'}{' '}
                <strong className="text-rose-700 dark:text-rose-400">
                  {counts.totalUnpaidVnd.toLocaleString('vi-VN')} đ
                </strong>
              </span>
            </div>
            <span>100% xử lý tại trình duyệt</span>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   3. VINAEXCEL SPLITTER — TÁCH FILE EXCEL HÀNG LOẠT THEO NHÓM & NÉN ZIP (0Đ)
============================================================================ */

export const VinaExcelSplitterModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
}> = ({ lang, onClose }) => {
  const isVi = lang === 'vi';
  const [table, setTable] = useState<ParsedSheetTable | null>(null);
  const [groupCol, setGroupCol] = useState('');
  const [namePattern, setNamePattern] = useState('BaoCao_{Group}_{Date}');
  const [includeTotalRow, setIncludeTotalRow] = useState(true);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const handleLoadExcel = async (file: File) => {
    const parsed = await parseExcelOrCsv(file);
    setTable(parsed);
    const defaultCol = guessCol(parsed.headers, ['PHONG', 'CHINHANH', 'BO', 'NHOM', 'DEPT', 'BRANCH', 'TEAM']);
    setGroupCol(defaultCol);
    setStatusMsg('');
  };

  const loadSampleMaster = () => {
    const sample: ParsedSheetTable = {
      fileName: 'BangLuong_TongCongTy_T12.xlsx',
      headers: ['Mã NV', 'Họ và tên', 'Phòng ban', 'Lương cơ bản', 'Phụ cấp', 'Thực lĩnh'],
      rows: [
        { 'Mã NV': 'NV01', 'Họ và tên': 'Nguyễn Văn Hùng', 'Phòng ban': 'Kinh doanh', 'Lương cơ bản': '18000000', 'Phụ cấp': '2500000', 'Thực lĩnh': '19200000' },
        { 'Mã NV': 'NV02', 'Họ và tên': 'Trần Thị Mai', 'Phòng ban': 'Kinh doanh', 'Lương cơ bản': '15000000', 'Phụ cấp': '2000000', 'Thực lĩnh': '16100000' },
        { 'Mã NV': 'NV03', 'Họ và tên': 'Lê Minh Tuấn', 'Phòng ban': 'Kỹ thuật', 'Lương cơ bản': '24000000', 'Phụ cấp': '3000000', 'Thực lĩnh': '24800000' },
        { 'Mã NV': 'NV04', 'Họ và tên': 'Phạm Thu Hà', 'Phòng ban': 'Kỹ thuật', 'Lương cơ bản': '22000000', 'Phụ cấp': '2500000', 'Thực lĩnh': '22600000' },
        { 'Mã NV': 'NV05', 'Họ và tên': 'Đỗ Quốc Bảo', 'Phòng ban': 'Kế toán', 'Lương cơ bản': '16500000', 'Phụ cấp': '1800000', 'Thực lĩnh': '17100000' },
        { 'Mã NV': 'NV06', 'Họ và tên': 'Vũ Lan Anh', 'Phòng ban': 'Hành chính NS', 'Lương cơ bản': '14500000', 'Phụ cấp': '1500000', 'Thực lĩnh': '15150000' },
      ],
    };
    setTable(sample);
    setGroupCol('Phòng ban');
    setNamePattern('BangLuong_{Group}_T12');
    setStatusMsg(isVi ? 'Đã nạp bảng lương tổng mẫu (4 phòng ban).' : 'Loaded sample master payroll.');
  };

  const groups = useMemo(() => {
    if (!table || !groupCol) return [];
    const map = new Map<string, Record<string, string>[]>();
    table.rows.forEach((row) => {
      const key = (row[groupCol] || 'Khac').trim() || 'Khac';
      const arr = map.get(key) || [];
      arr.push(row);
      map.set(key, arr);
    });
    const dateStr = new Date().toISOString().slice(0, 10);
    return Array.from(map.entries()).map(([groupName, rows]) => {
      const safeGroup = groupName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/Đ/g, 'D')
        .replace(/[^a-zA-Z0-9_-]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const fileName = `${namePattern
        .replace(/\{Group\}/gi, safeGroup || 'Nhom')
        .replace(/\{Date\}/gi, dateStr)}.xlsx`;
      return { groupName, rows, fileName };
    });
  }, [table, groupCol, namePattern]);

  const buildWorkbookBytes = (headers: string[], rows: Record<string, string>[], sheetName: string) => {
    const aoa: (string | number)[][] = [headers];
    rows.forEach((r) => {
      aoa.push(
        headers.map((h) => {
          const raw = r[h] ?? '';
          const num = Number(String(raw).replace(/,/g, ''));
          return raw !== '' && Number.isFinite(num) && /^-?\d+(\.\d+)?$/.test(String(raw).replace(/,/g, ''))
            ? num
            : raw;
        })
      );
    });

    if (includeTotalRow && rows.length > 0) {
      const totalRow: (string | number)[] = headers.map((h, colIdx) => {
        if (colIdx === 0) return 'TỔNG CỘNG';
        const nums = rows.map((r) => Number(String(r[h] ?? '').replace(/,/g, '')));
        const numericCount = nums.filter((n, idx) => String(rows[idx][h] ?? '').trim() !== '' && Number.isFinite(n)).length;
        if (numericCount >= Math.ceil(rows.length * 0.7)) {
          return nums.reduce((acc, n) => acc + (Number.isFinite(n) ? n : 0), 0);
        }
        return '';
      });
      aoa.push(totalRow);
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 30) || 'Data');
    return XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  };

  const handleDownloadZip = async () => {
    if (!table || groups.length === 0) return;
    setBusy(true);
    try {
      const zip = new JSZip();
      groups.forEach((g) => {
        const bytes = buildWorkbookBytes(table.headers, g.rows, g.groupName);
        zip.file(g.fileName, bytes);
      });
      const blob = await zip.generateAsync({ type: 'blob' });
      downloadBlob(blob, `TachExcel_${groups.length}_File_${new Date().toISOString().slice(0, 10)}.zip`);
      setStatusMsg(
        isVi
          ? `Đã tách thành công ${groups.length} file .xlsx và đóng gói thành 1 file .ZIP!`
          : `Successfully split ${groups.length} .xlsx files into a ZIP archive!`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadSingle = (g: { groupName: string; rows: Record<string, string>[]; fileName: string }) => {
    if (!table) return;
    const bytes = buildWorkbookBytes(table.headers, g.rows, g.groupName);
    downloadBlob(
      new Blob([bytes], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      }),
      g.fileName
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FolderArchive className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-slate-950 dark:text-white truncate">
                {isVi
                  ? 'VinaExcel Splitter · Tách File Excel Hàng loạt theo Nhóm & Nén ZIP'
                  : 'VinaExcel Splitter · Batch Split Excel by Group & ZIP'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Tách 1 file tổng (bảng lương, doanh số chi nhánh) thành hàng chục file .xlsx riêng trong 2 giây'
                  : 'Split 1 master spreadsheet into individual .xlsx files packaged as a single ZIP'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadSampleMaster}
              className="h-8 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              {isVi ? 'Nạp file mẫu' : 'Load sample'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-4">
              <label className="w-full h-10 px-3 rounded-xl border border-dashed border-blue-400 bg-blue-50/60 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer">
                <Upload className="w-4 h-4" />
                <span className="truncate">
                  {table ? table.fileName : isVi ? 'Chọn file Excel tổng (.xlsx/.csv)' : 'Select Master Excel'}
                </span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleLoadExcel(f);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <label className="md:col-span-3 space-y-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isVi ? 'Tách theo cột' : 'Split by column'}
              </span>
              <select
                disabled={!table}
                value={groupCol}
                onChange={(e) => setGroupCol(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                {table?.headers.map((h) => (
                  <option key={h} value={h}>{h}</option>
                ))}
              </select>
            </label>

            <label className="md:col-span-5 space-y-1">
              <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                {isVi ? 'Mẫu tên file ({Group}, {Date})' : 'Filename template ({Group}, {Date})'}
              </span>
              <input
                type="text"
                value={namePattern}
                onChange={(e) => setNamePattern(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={includeTotalRow}
                onChange={(e) => setIncludeTotalRow(e.target.checked)}
                className="rounded accent-blue-600"
              />
              <span>{isVi ? 'Tự chèn dòng TỔNG CỘNG ở cuối mỗi file tách ra' : 'Append automatic TOTAL row to each split file'}</span>
            </label>

            <button
              type="button"
              disabled={groups.length === 0 || busy}
              onClick={handleDownloadZip}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center gap-2 transition-colors"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Archive className="w-4 h-4" />}
              <span>
                {isVi
                  ? `Tách & Tải gói .ZIP (${groups.length} file)`
                  : `Split & Download .ZIP (${groups.length} files)`}
              </span>
            </button>
          </div>

          {statusMsg && (
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          {/* Preview groups */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            {groups.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                {isVi
                  ? 'Tải lên file Excel tổng hoặc bấm "Nạp file mẫu" để xem danh sách các nhóm sẽ được tách.'
                  : 'Upload a master Excel file or click "Load sample" to preview split groups.'}
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="py-2.5 px-3 font-bold">{isVi ? 'Nhóm phân tách' : 'Group'}</th>
                    <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Số dòng' : 'Rows'}</th>
                    <th className="py-2.5 px-3 font-bold">{isVi ? 'Tên file xuất' : 'Output filename'}</th>
                    <th className="py-2.5 px-3 font-bold text-right">{isVi ? 'Tải lẻ' : 'Download'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800">
                  {groups.map((g) => (
                    <tr key={g.groupName} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{g.groupName}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                        {g.rows.length}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                        {g.fileName}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadSingle(g)}
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>.xlsx</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
