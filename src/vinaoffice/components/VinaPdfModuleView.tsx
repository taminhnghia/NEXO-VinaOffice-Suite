import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eraser,
  EyeOff,
  FileCheck2,
  FileCode2,
  FileDiff,
  FilePlus2,
  FileText,
  GitCompare,
  Image as ImageIcon,
  Layers,
  Link2,
  PenTool,
  Plus,
  RotateCw,
  Scissors,
  Shield,
  Stamp,
  Trash2,
  Type,
  Upload,
  X,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';
import { loadCompanyProfile, WORD_PAGE_BREAK_HTML } from '../utils/automationEngine';
import { VinaPdfFormAndOptimizePanel } from './VinaPdfFormAndOptimizePanel';
import { VinaPdfGiapLaiAndBatchPanel } from './VinaPdfGiapLaiAndBatchPanel';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type VinaPdfTab = 'studio' | 'organize' | 'compare' | 'convert' | 'form_opt' | 'giaplai_batch';
type StudioTool = 'select' | 'redact' | 'text' | 'signature' | 'stamp';

interface PdfOverlayItem {
  id: string;
  pageIndex: number; // 0-based
  kind: 'redact' | 'text' | 'signature' | 'stamp';
  xPct: number; // 0..100
  yPct: number; // 0..100
  wPct: number;
  hPct: number;
  text?: string;
  color?: string;
  imageDataUrl?: string;
}

interface OrganizedPageItem {
  uid: string;
  fileIndex: number;
  fileName: string;
  sourcePageIndex: number;
  rotation: number; // 0, 90, 180, 270
  thumbUrl: string;
}

interface DiffToken {
  type: 'same' | 'add' | 'del';
  text: string;
}

export type VinaPdfTabId = VinaPdfTab;

interface VinaPdfModuleViewProps {
  lang: AppLanguage;
  initialTab?: VinaPdfTab;
  allDocs: OfficeDocument[];
  currentUserName: string;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onClose?: () => void;
  onShareLink?: (tabId: VinaPdfTab) => void;
}

function stripVietnameseForStdFont(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function createRedStampPng(companyName: string, subtitle: string): string {
  const size = 340;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const cx = size / 2;
  const cy = size / 2;
  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = '#dc2626';
  ctx.fillStyle = '#dc2626';

  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 148, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 134, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Draw star in center
  ctx.save();
  ctx.translate(cx, cy - 12);
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a1 = ((i * 72 - 90) * Math.PI) / 180;
    const a2 = (((i * 72 + 36) - 90) * Math.PI) / 180;
    if (i === 0) ctx.moveTo(Math.cos(a1) * 24, Math.sin(a1) * 24);
    else ctx.lineTo(Math.cos(a1) * 24, Math.sin(a1) * 24);
    ctx.lineTo(Math.cos(a2) * 10, Math.sin(a2) * 10);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bottom text inside inner circle
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle.slice(0, 22).toUpperCase(), cx, cy + 44);

  // Curved top company name
  const text = (companyName || 'CONG TY CO PHAN VINAOFFICE').toUpperCase().slice(0, 34);
  ctx.font = 'bold 18px sans-serif';
  const radius = 110;
  const totalArc = Math.min(Math.PI * 1.45, Math.max(Math.PI * 0.65, text.length * 0.12));
  const startAngle = -Math.PI / 2 - totalArc / 2;
  const step = text.length > 1 ? totalArc / (text.length - 1) : 0;
  for (let i = 0; i < text.length; i++) {
    const angle = startAngle + i * step;
    ctx.save();
    ctx.translate(cx + Math.cos(angle) * radius, cy + Math.sin(angle) * radius);
    ctx.rotate(angle + Math.PI / 2);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }

  return canvas.toDataURL('image/png');
}

function createTextOverlayPng(text: string, color: string): string {
  const canvas = document.createElement('canvas');
  canvas.width = 560;
  canvas.height = 120;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.strokeStyle = color || '#dc2626';
  ctx.lineWidth = 4;
  ctx.fillRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.fillStyle = color || '#dc2626';
  ctx.font = 'bold 30px "Plus Jakarta Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 34), 24, canvas.height / 2);
  return canvas.toDataURL('image/png');
}

function computeWordDiff(textA: string, textB: string): DiffToken[] {
  const a = textA.split(/\s+/).filter(Boolean).slice(0, 900);
  const b = textB.split(/\s+/).filter(Boolean).slice(0, 900);
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (a[i] === b[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const tokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      tokens.push({ type: 'same', text: a[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      tokens.push({ type: 'del', text: a[i] });
      i++;
    } else {
      tokens.push({ type: 'add', text: b[j] });
      j++;
    }
  }
  while (i < m) tokens.push({ type: 'del', text: a[i++] });
  while (j < n) tokens.push({ type: 'add', text: b[j++] });
  return tokens;
}

function stripHtmlToPlainText(html: string): string {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.innerText || div.textContent || '').replace(/\s+/g, ' ').trim();
}

async function extractTextFromPdfBytes(bytes: Uint8Array): Promise<string[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pages: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const content = await page.getTextContent();
    const lines = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean)
      .join(' ');
    pages.push(lines.replace(/\s+/g, ' ').trim());
  }
  return pages;
}

async function renderPdfPagesToImages(bytes: Uint8Array, scale = 1.4): Promise<string[]> {
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const urls: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(viewport.width));
    canvas.height = Math.max(1, Math.round(viewport.height));
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      urls.push(canvas.toDataURL('image/png'));
    }
  }
  return urls;
}

async function buildSamplePdfFromWordDoc(doc: OfficeDocument): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const payload = doc.payload as WordPayload;
  const plain = stripVietnameseForStdFont(stripHtmlToPlainText(payload?.html || doc.title));
  const words = plain.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    if ((line + ' ' + w).length > 78) {
      lines.push(line.trim());
      line = w;
    } else {
      line += ' ' + w;
    }
  }
  if (line.trim()) lines.push(line.trim());
  if (lines.length === 0) lines.push('VinaOffice PDF Workspace Document');

  const linesPerPage = 34;
  const totalPages = Math.max(1, Math.ceil(lines.length / linesPerPage));
  for (let p = 0; p < totalPages; p++) {
    const page = pdfDoc.addPage([595.28, 841.89]);
    page.drawText(stripVietnameseForStdFont(doc.title).slice(0, 68), {
      x: 50,
      y: 785,
      size: 16,
      font: boldFont,
      color: rgb(0.08, 0.14, 0.28),
    });
    page.drawLine({
      start: { x: 50, y: 774 },
      end: { x: 545, y: 774 },
      thickness: 1,
      color: rgb(0.8, 0.84, 0.9),
    });
    const slice = lines.slice(p * linesPerPage, (p + 1) * linesPerPage);
    slice.forEach((ln, idx) => {
      page.drawText(ln, {
        x: 50,
        y: 745 - idx * 19,
        size: 11,
        font,
        color: rgb(0.12, 0.16, 0.22),
      });
    });
    page.drawText(`VinaPDF · Trang ${p + 1} / ${totalPages}`, {
      x: 420,
      y: 34,
      size: 9.5,
      font,
      color: rgb(0.42, 0.48, 0.56),
    });
  }
  return pdfDoc.save();
}

function downloadBlob(bytes: Uint8Array, fileName: string, mime = 'application/pdf') {
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export const VinaPdfModuleView: React.FC<VinaPdfModuleViewProps> = ({
  lang,
  initialTab,
  allDocs,
  currentUserName,
  onCreateWordDoc,
  onClose,
  onShareLink,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaPdfTab>(initialTab || 'studio');
  const [statusMsg, setStatusMsg] = useState<string>('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // =========================================================================
  // TAB 1: PDF STUDIO (VIEW · SIGN · RED STAMP · REDACT · WATERMARK)
  // =========================================================================
  const [studioBytes, setStudioBytes] = useState<Uint8Array | null>(null);
  const [studioFileName, setStudioFileName] = useState<string>('');
  const [studioPageImgs, setStudioPageImgs] = useState<string[]>([]);
  const [activePageIdx, setActivePageIdx] = useState<number>(0);
  const [studioTool, setStudioTool] = useState<StudioTool>('signature');
  const [overlays, setOverlays] = useState<PdfOverlayItem[]>([]);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);
  const [textDraft, setTextDraft] = useState<string>(isVi ? 'ĐÃ PHÊ DUYỆT · HỢP LỆ' : 'APPROVED · VERIFIED');
  const [textColor, setTextColor] = useState<string>('#dc2626');
  const [watermarkEnabled, setWatermarkEnabled] = useState<boolean>(false);
  const [watermarkText, setWatermarkText] = useState<string>(
    `${isVi ? 'BẢN SAO LƯU HÀNH NỘI BỘ' : 'INTERNAL CONFIDENTIAL'} · ${currentUserName}`
  );
  const [showSignPad, setShowSignPad] = useState(false);
  const [savedSignatureUrl, setSavedSignatureUrl] = useState<string>('');
  const signCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingSignRef = useRef(false);
  const pdfCanvasBoxRef = useRef<HTMLDivElement | null>(null);
  const [overlayDrag, setOverlayDrag] = useState<{
    id: string;
    mode: 'move' | 'resize';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg((prev) => (prev === msg ? '' : prev)), 4000);
  };

  const loadStudioPdfBytes = useCallback(async (bytes: Uint8Array, name: string) => {
    setBusy(true);
    try {
      const imgs = await renderPdfPagesToImages(bytes, 1.45);
      setStudioBytes(bytes);
      setStudioFileName(name);
      setStudioPageImgs(imgs);
      setActivePageIdx(0);
      setOverlays([]);
      setSelectedOverlayId(null);
      notify(isVi ? `Đã mở "${name}" (${imgs.length} trang PDF)` : `Loaded "${name}" (${imgs.length} pages)`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể đọc tệp PDF này.');
    } finally {
      setBusy(false);
    }
  }, [isVi]);

  const handleUploadStudioPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buf = new Uint8Array(await file.arrayBuffer());
    await loadStudioPdfBytes(buf, file.name);
    e.target.value = '';
  };

  const handleLoadWordDocIntoPdf = async (doc: OfficeDocument) => {
    setBusy(true);
    try {
      const bytes = await buildSamplePdfFromWordDoc(doc);
      await loadStudioPdfBytes(bytes, `${doc.title.replace(/\s+/g, '_')}.pdf`);
    } finally {
      setBusy(false);
    }
  };

  const handleStudioCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!studioBytes || studioTool === 'select') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPct = Math.max(2, Math.min(82, ((e.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(2, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));

    if (studioTool === 'signature') {
      if (!savedSignatureUrl) {
        setShowSignPad(true);
        notify(isVi ? 'Vẽ chữ ký tay trước rồi bấm lên vị trí cần ký.' : 'Draw your signature first.');
        return;
      }
      const item: PdfOverlayItem = {
        id: `ov_${Date.now()}`,
        pageIndex: activePageIdx,
        kind: 'signature',
        xPct,
        yPct,
        wPct: 24,
        hPct: 10,
        imageDataUrl: savedSignatureUrl,
      };
      setOverlays((prev) => [...prev, item]);
      setSelectedOverlayId(item.id);
      return;
    }

    if (studioTool === 'stamp') {
      const profile = loadCompanyProfile();
      const stampUrl = createRedStampPng(
        profile.companyName || 'CONG TY CO PHAN VINAOFFICE',
        new Date().toLocaleDateString('vi-VN')
      );
      const item: PdfOverlayItem = {
        id: `ov_${Date.now()}`,
        pageIndex: activePageIdx,
        kind: 'stamp',
        xPct,
        yPct,
        wPct: 22,
        hPct: 15.5,
        imageDataUrl: stampUrl,
      };
      setOverlays((prev) => [...prev, item]);
      setSelectedOverlayId(item.id);
      return;
    }

    if (studioTool === 'redact') {
      const item: PdfOverlayItem = {
        id: `ov_${Date.now()}`,
        pageIndex: activePageIdx,
        kind: 'redact',
        xPct,
        yPct,
        wPct: 28,
        hPct: 4.2,
      };
      setOverlays((prev) => [...prev, item]);
      setSelectedOverlayId(item.id);
      return;
    }

    if (studioTool === 'text') {
      const imgUrl = createTextOverlayPng(textDraft || 'APPROVED', textColor);
      const item: PdfOverlayItem = {
        id: `ov_${Date.now()}`,
        pageIndex: activePageIdx,
        kind: 'text',
        xPct,
        yPct,
        wPct: 30,
        hPct: 5.5,
        text: textDraft,
        color: textColor,
        imageDataUrl: imgUrl,
      };
      setOverlays((prev) => [...prev, item]);
      setSelectedOverlayId(item.id);
    }
  };

  const handleExportBakedPdf = async () => {
    if (!studioBytes) return;
    setBusy(true);
    try {
      const pdfDoc = await PDFDocument.load(studioBytes.slice());
      const pages = pdfDoc.getPages();
      const stdFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

      for (const ov of overlays) {
        const page = pages[ov.pageIndex];
        if (!page) continue;
        const { width, height } = page.getSize();
        const x = (ov.xPct / 100) * width;
        const w = (ov.wPct / 100) * width;
        const h = (ov.hPct / 100) * height;
        const y = height - (ov.yPct / 100) * height - h;

        if (ov.kind === 'redact') {
          page.drawRectangle({
            x,
            y,
            width: w,
            height: h,
            color: rgb(0.05, 0.05, 0.05),
          });
        } else if (ov.imageDataUrl) {
          const imgBytes = await fetch(ov.imageDataUrl).then((r) => r.arrayBuffer());
          const png = await pdfDoc.embedPng(imgBytes);
          page.drawImage(png, { x, y, width: w, height: h });
        }
      }

      if (watermarkEnabled && watermarkText.trim()) {
        const wmText = stripVietnameseForStdFont(
          `${watermarkText.trim()} - ${new Date().toLocaleString('vi-VN')}`
        );
        pages.forEach((page) => {
          const { width, height } = page.getSize();
          page.drawText(wmText.slice(0, 62), {
            x: width * 0.12,
            y: height * 0.42,
            size: 20,
            font: stdFont,
            color: rgb(0.75, 0.15, 0.15),
            opacity: 0.22,
            rotate: degrees(32),
          });
        });
      }

      const outBytes = await pdfDoc.save();
      const outName = studioFileName.replace(/\.pdf$/i, '') + '_VinaPDF_Signed.pdf';
      downloadBlob(outBytes, outName);
      notify(isVi ? `Đã xuất tệp "${outName}" thành công!` : `Exported "${outName}"!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi xuất PDF.');
    } finally {
      setBusy(false);
    }
  };

  // Signature Pad drawing handlers
  const startSignDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = signCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    isDrawingSignRef.current = true;
    ctx.strokeStyle = '#1e3a8a';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
  };

  const moveSignDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingSignRef.current || !signCanvasRef.current) return;
    const canvas = signCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    ctx.lineTo(((e.clientX - rect.left) / rect.width) * canvas.width, ((e.clientY - rect.top) / rect.height) * canvas.height);
    ctx.stroke();
  };

  const endSignDraw = () => {
    isDrawingSignRef.current = false;
  };

  const saveSignFromPad = () => {
    const canvas = signCanvasRef.current;
    if (!canvas) return;
    setSavedSignatureUrl(canvas.toDataURL('image/png'));
    setShowSignPad(false);
    setStudioTool('signature');
    notify(isVi ? 'Đã lưu chữ ký tay! Bấm vào bất kỳ vị trí nào trên trang PDF để đặt chữ ký.' : 'Signature saved! Click on the PDF page to place it.');
  };

  // =========================================================================
  // TAB 2: PAGE ORGANIZER (MERGE · REORDER · ROTATE · DELETE · SPLIT · PAGE NUMBERS)
  // =========================================================================
  const [sourceFiles, setSourceFiles] = useState<{ name: string; bytes: Uint8Array }[]>([]);
  const [organizedPages, setOrganizedPages] = useState<OrganizedPageItem[]>([]);
  const [addPageNumbersOnExport, setAddPageNumbersOnExport] = useState(true);
  const [splitRangeExpr, setSplitRangeExpr] = useState('1-2');

  const handleAddOrganizerPdfs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const nextFiles = [...sourceFiles];
      const nextPages = [...organizedPages];
      for (const file of files) {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const fileIndex = nextFiles.length;
        nextFiles.push({ name: file.name, bytes });
        const thumbs = await renderPdfPagesToImages(bytes, 0.55);
        thumbs.forEach((thumbUrl, pIdx) => {
          nextPages.push({
            uid: `pg_${fileIndex}_${pIdx}_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            fileIndex,
            fileName: file.name,
            sourcePageIndex: pIdx,
            rotation: 0,
            thumbUrl,
          });
        });
      }
      setSourceFiles(nextFiles);
      setOrganizedPages(nextPages);
      notify(isVi ? `Đã nạp thêm ${files.length} tệp PDF (${nextPages.length} trang tổng).` : `Loaded ${files.length} PDF files.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi đọc PDF.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const moveOrgPage = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= organizedPages.length) return;
    const copy = [...organizedPages];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setOrganizedPages(copy);
  };

  const rotateOrgPage = (uid: string) => {
    setOrganizedPages((prev) =>
      prev.map((p) => (p.uid === uid ? { ...p, rotation: (p.rotation + 90) % 360 } : p))
    );
  };

  const deleteOrgPage = (uid: string) => {
    setOrganizedPages((prev) => prev.filter((p) => p.uid !== uid));
  };

  const exportOrganizedPdf = async (subsetIndices?: number[]) => {
    const items = subsetIndices
      ? organizedPages.filter((_, idx) => subsetIndices.includes(idx + 1))
      : organizedPages;
    if (items.length === 0) {
      notify(isVi ? 'Chưa có trang nào để xuất.' : 'No pages to export.');
      return;
    }
    setBusy(true);
    try {
      const outPdf = await PDFDocument.create();
      const loadedMap = new Map<number, PDFDocument>();
      const font = await outPdf.embedFont(StandardFonts.Helvetica);

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        let srcDoc = loadedMap.get(item.fileIndex);
        if (!srcDoc) {
          srcDoc = await PDFDocument.load(sourceFiles[item.fileIndex].bytes.slice());
          loadedMap.set(item.fileIndex, srcDoc);
        }
        const [copied] = await outPdf.copyPages(srcDoc, [item.sourcePageIndex]);
        if (item.rotation) {
          copied.setRotation(degrees((copied.getRotation().angle + item.rotation) % 360));
        }
        if (addPageNumbersOnExport) {
          const { width } = copied.getSize();
          copied.drawText(`Trang ${i + 1} / ${items.length}`, {
            x: Math.max(24, width - 92),
            y: 22,
            size: 9.5,
            font,
            color: rgb(0.35, 0.4, 0.48),
          });
        }
        outPdf.addPage(copied);
      }

      const bytes = await outPdf.save();
      downloadBlob(bytes, subsetIndices ? `VinaPDF_Split_${splitRangeExpr}.pdf` : `VinaPDF_Merged_${items.length}p.pdf`);
      notify(isVi ? `Đã xuất PDF gồm ${items.length} trang thành công!` : `Exported ${items.length}-page PDF!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi ghép/tách PDF.');
    } finally {
      setBusy(false);
    }
  };

  const handleSplitRangeExport = () => {
    const set = new Set<number>();
    splitRangeExpr.split(',').forEach((part) => {
      const trimmed = part.trim();
      if (trimmed.includes('-')) {
        const [a, b] = trimmed.split('-').map((n) => parseInt(n.trim(), 10));
        if (!Number.isNaN(a) && !Number.isNaN(b)) {
          for (let k = Math.min(a, b); k <= Math.max(a, b); k++) set.add(k);
        }
      } else {
        const n = parseInt(trimmed, 10);
        if (!Number.isNaN(n)) set.add(n);
      }
    });
    const list = Array.from(set).filter((n) => n >= 1 && n <= organizedPages.length);
    if (list.length === 0) {
      notify(isVi ? 'Khoảng trang không hợp lệ (ví dụ: 1-2, 4).' : 'Invalid page range (e.g., 1-2, 4).');
      return;
    }
    void exportOrganizedPdf(list);
  };

  // =========================================================================
  // TAB 3: VISUAL PDF / DOCUMENT DIFF
  // =========================================================================
  const [diffNameA, setDiffNameA] = useState('');
  const [diffTextA, setDiffTextA] = useState('');
  const [diffNameB, setDiffNameB] = useState('');
  const [diffTextB, setDiffTextB] = useState('');

  const handleUploadDiffPdf = async (slot: 'A' | 'B', e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const pages = await extractTextFromPdfBytes(bytes);
      const joined = pages.join('\n\n');
      if (slot === 'A') {
        setDiffNameA(file.name);
        setDiffTextA(joined);
      } else {
        setDiffNameB(file.name);
        setDiffTextB(joined);
      }
      notify(isVi ? `Đã trích xuất nội dung ${file.name} (${pages.length} trang)` : `Extracted ${file.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi đọc PDF so sánh.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const diffTokens = useMemo(() => {
    if (!diffTextA.trim() || !diffTextB.trim()) return [];
    return computeWordDiff(diffTextA, diffTextB);
  }, [diffTextA, diffTextB]);

  const diffStats = useMemo(() => {
    const added = diffTokens.filter((t) => t.type === 'add');
    const deleted = diffTokens.filter((t) => t.type === 'del');
    const numberChanges = [...added, ...deleted].filter((t) => /\d/.test(t.text)).slice(0, 12);
    return { addedCount: added.length, deletedCount: deleted.length, numberChanges };
  }, [diffTokens]);

  // =========================================================================
  // TAB 4: CONVERT PDF ↔ VINADOC / PNG
  // =========================================================================
  const [convertFileName, setConvertFileName] = useState('');
  const [convertPagesText, setConvertPagesText] = useState<string[]>([]);
  const [convertPageImages, setConvertPageImages] = useState<string[]>([]);

  const handleUploadConvertPdf = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const [texts, imgs] = await Promise.all([
        extractTextFromPdfBytes(bytes),
        renderPdfPagesToImages(bytes, 1.3),
      ]);
      setConvertFileName(file.name);
      setConvertPagesText(texts);
      setConvertPageImages(imgs);
      notify(isVi ? `Đã phân tích ${file.name} (${imgs.length} trang) — sẵn sàng chuyển sang VinaDoc hoặc PNG!` : `Parsed ${file.name}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi phân tích PDF.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleConvertToVinaDoc = () => {
    if (convertPagesText.length === 0) return;
    const docTitle = convertFileName.replace(/\.pdf$/i, '') || 'Tài liệu chuyển từ PDF';
    const htmlPages = convertPagesText.map((txt, idx) => {
      const safe = (txt || `[Trang ${idx + 1} — Ảnh scan]`)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
      const paras = safe
        .split(/(?<=\.)\s+(?=[A-ZÀ-Ỹ0-9])/)
        .filter(Boolean)
        .map((p) => `<p style="text-align:justify;line-height:1.55;">${p}</p>`)
        .join('');
      return `<div><h2 style="font-size:13pt;color:#1e3a8a;margin-bottom:8px;">Trang ${idx + 1}</h2>${paras || `<p>${safe}</p>`}</div>`;
    });
    const payload: WordPayload = {
      html: htmlPages.join(WORD_PAGE_BREAK_HTML),
      pageSize: 'A4',
      orientation: 'portrait',
      margins: 'normal',
      fontFamily: 'Times New Roman',
      lineSpacing: 1.45,
      headerText: docTitle,
      footerText: 'Chuyển đổi bởi VinaPDF · VinaOffice AI',
      showPageNumbers: true,
      pageNumberPosition: 'footer_right',
      pageNumberFormat: 'page_of_total',
      pageNumberStartAt: 1,
      viewMode: 'print',
      zoom: 100,
    };
    onCreateWordDoc(docTitle, payload, 'VinaPDF Chuyển đổi');
  };

  useEffect(() => {
    // Keep activePageIdx valid when pages change
    if (activePageIdx >= studioPageImgs.length && studioPageImgs.length > 0) {
      setActivePageIdx(0);
    }
  }, [activePageIdx, studioPageImgs.length]);

  const currentPageOverlays = overlays.filter((o) => o.pageIndex === activePageIdx);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 space-y-4">
      {/* Compact Balanced Header Banner */}
      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-3 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-rose-600 text-white flex items-center justify-center shrink-0">
              <FileCheck2 className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                  VinaPDF Studio
                </h1>
                <span className="text-slate-300 dark:text-slate-700" aria-hidden="true">·</span>
                <span className="text-xs font-medium text-rose-700 dark:text-rose-400">
                  {isVi ? '100% xử lý bảo mật tại máy' : '100% local privacy'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {isVi
                  ? 'Ký tay, đóng dấu mộc đỏ, che mật, gộp/tách trang, so sánh 2 bản PDF & chuyển đổi sang VinaDoc.'
                  : 'Sign, red stamp, redact, merge/split/rotate pages, visually diff PDFs & convert to VinaDoc.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onShareLink && (
              <button
                type="button"
                onClick={() => onShareLink(activeTab)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <Link2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Chia sẻ' : 'Share'}</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isVi ? 'Đóng' : 'Close'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Clean Single-Row Segmented Tab Bar */}
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'studio', icon: PenTool, label: isVi ? 'Ký, Dấu đỏ & Che mật' : 'Sign & Redact' },
              { id: 'organize', icon: Layers, label: isVi ? 'Gộp, Tách & Xoay trang' : 'Organize Pages' },
              { id: 'compare', icon: GitCompare, label: isVi ? 'So sánh 2 bản PDF' : 'Visual Diff' },
              { id: 'giaplai_batch', icon: Stamp, label: isVi ? 'Giáp lai · Watermark lô · Diff' : 'Seal · Batch · Diff' },
              { id: 'convert', icon: FileCode2, label: isVi ? 'PDF ↔ VinaDoc / PNG' : 'Convert PDF' },
              { id: 'form_opt', icon: Shield, label: isVi ? 'Điền mẫu & Nén <2MB' : 'Form & Optimize' },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: PDF STUDIO                                                   */}
      {/* =================================================================== */}
      {activeTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Toolbox */}
          <div className="lg:col-span-4 space-y-3">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                <span>{isVi ? '1. Nạp tệp PDF hoặc chọn từ VinaDoc' : '1. Open PDF or VinaDoc'}</span>
                {studioFileName && (
                  <span className="text-[10.5px] font-mono text-rose-600 truncate max-w-[140px]">
                    {studioFileName}
                  </span>
                )}
              </div>
              <label className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer transition-colors">
                <Upload className="w-4 h-4" />
                <span>{isVi ? 'Tải tệp PDF từ máy tính' : 'Upload local PDF'}</span>
                <input type="file" accept="application/pdf" onChange={handleUploadStudioPdf} className="hidden" />
              </label>

              {wordDocs.length > 0 && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-medium text-slate-500">
                    {isVi ? 'Hoặc mở nhanh từ tài liệu VinaDoc của bạn:' : 'Or open from your VinaDoc files:'}
                  </div>
                  <div className="max-h-32 overflow-y-auto space-y-1 pr-1">
                    {wordDocs.slice(0, 6).map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => handleLoadWordDocIntoPdf(d)}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-rose-400 hover:bg-rose-50/40 dark:hover:bg-rose-950/20 text-xs flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="truncate font-medium text-slate-700 dark:text-slate-200">{d.title}</span>
                        <span className="text-[10px] text-rose-600 font-semibold shrink-0">Mở PDF →</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi ? '2. Công cụ Biên tập, Ký & Che mật' : '2. Sign, Stamp & Redact Tools'}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'signature', icon: PenTool, label: isVi ? 'Ký tay điện tử' : 'Signature' },
                    { id: 'stamp', icon: Stamp, label: isVi ? 'Đóng dấu đỏ' : 'Red Stamp' },
                    { id: 'redact', icon: EyeOff, label: isVi ? 'Che thông tin mật' : 'Redact Box' },
                    { id: 'text', icon: Type, label: isVi ? 'Đóng chữ / Ghi chú' : 'Text Stamp' },
                  ] as const
                ).map((tool) => {
                  const Icon = tool.icon;
                  const active = studioTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setStudioTool(tool.id)}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-rose-50 dark:bg-rose-950/50 border-rose-500 text-rose-700 dark:text-rose-300'
                          : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-rose-300'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{tool.label}</span>
                    </button>
                  );
                })}
              </div>

              {studioTool === 'signature' && (
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                      {savedSignatureUrl
                        ? isVi
                          ? 'Đã có chữ ký tay — bấm lên trang để đặt'
                          : 'Signature ready — click page'
                        : isVi
                        ? 'Chưa tạo chữ ký tay'
                        : 'No signature yet'}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <label className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-[11px] font-semibold cursor-pointer">
                        {isVi ? 'Tải ảnh PNG' : 'Upload PNG'}
                        <input
                          type="file"
                          accept="image/png,image/jpeg"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            const rd = new FileReader();
                            rd.onload = () => {
                              setSavedSignatureUrl(String(rd.result || ''));
                              notify(isVi ? 'Đã nạp ảnh chữ ký — bấm lên trang PDF để đặt & kéo chỉnh vị trí!' : 'Signature image loaded — click page to place!');
                            };
                            rd.readAsDataURL(f);
                            e.target.value = '';
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setShowSignPad(true)}
                        className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                      >
                        {savedSignatureUrl ? (isVi ? 'Ký lại' : 'Redraw') : isVi ? 'Vẽ chữ ký' : 'Draw'}
                      </button>
                    </div>
                  </div>
                  {savedSignatureUrl && (
                    <img
                      src={savedSignatureUrl}
                      alt="Signature preview"
                      className="h-12 object-contain bg-white rounded border border-slate-200 px-2"
                    />
                  )}
                </div>
              )}

              {studioTool === 'text' && (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    placeholder={isVi ? 'Nhập chữ cần đóng lên PDF...' : 'Annotation text...'}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <div className="flex items-center gap-2 text-[11px] text-slate-500">
                    <span>{isVi ? 'Màu mực:' : 'Color:'}</span>
                    {['#dc2626', '#1d4ed8', '#047857', '#0f172a'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setTextColor(c)}
                        className={`w-5 h-5 rounded-full border-2 ${textColor === c ? 'border-slate-900 scale-110' : 'border-white'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Dynamic Watermark Toggle */}
              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={watermarkEnabled}
                    onChange={(e) => setWatermarkEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-rose-600"
                  />
                  <Shield className="w-3.5 h-3.5 text-rose-600" />
                  <span>{isVi ? 'Chèn Watermark bảo mật mọi trang' : 'Dynamic watermark all pages'}</span>
                </label>
                {watermarkEnabled && (
                  <input
                    type="text"
                    value={watermarkText}
                    onChange={(e) => setWatermarkText(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                )}
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={!studioBytes || busy}
                  onClick={handleExportBakedPdf}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90 disabled:opacity-40 transition-opacity"
                >
                  <Download className="w-4 h-4" />
                  <span>{isVi ? 'Xuất tệp PDF hoàn chỉnh' : 'Export Signed PDF'}</span>
                </button>
                {overlays.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setOverlays([])}
                    title={isVi ? 'Xóa toàn bộ lớp đã thêm' : 'Clear all overlays'}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600"
                  >
                    <Eraser className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Right Interactive PDF Page Canvas */}
          <div className="lg:col-span-8 rounded-2xl bg-slate-200/70 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 flex flex-col min-h-[560px]">
            {studioPageImgs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center text-rose-600 shadow-xs">
                  <FileText className="w-7 h-7" />
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Chưa mở tệp PDF nào' : 'No PDF loaded yet'}
                </div>
                <p className="text-xs text-slate-500 max-w-md">
                  {isVi
                    ? 'Tải lên tệp PDF từ máy tính hoặc chọn một tài liệu VinaDoc bên trái để ký tay, đóng dấu đỏ công ty, che thông tin mật và chèn watermark chống rò rỉ.'
                    : 'Upload a local PDF or open a VinaDoc document on the left to sign, stamp, redact, and watermark.'}
                </p>
              </div>
            ) : (
              <>
                {/* Page Switcher Bar */}
                <div className="flex items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-300/80 dark:border-slate-800">
                  <div className="flex items-center gap-1.5 overflow-x-auto">
                    {studioPageImgs.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setActivePageIdx(idx)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${
                          activePageIdx === idx
                            ? 'bg-rose-600 text-white'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        Trang {idx + 1}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 shrink-0">
                    {isVi
                      ? `Bấm trực tiếp lên trang để đặt: ${
                          studioTool === 'signature'
                            ? 'Chữ ký tay'
                            : studioTool === 'stamp'
                            ? 'Dấu đỏ'
                            : studioTool === 'redact'
                            ? 'Ô che mật'
                            : 'Chú thích'
                        }`
                      : 'Click on page to place item'}
                  </span>
                </div>

                {/* Page Canvas with Drag-to-Move & Resize Overlays */}
                <div className="flex-1 overflow-auto flex justify-center">
                  <div
                    ref={pdfCanvasBoxRef}
                    onClick={handleStudioCanvasClick}
                    onPointerMove={(e) => {
                      if (!overlayDrag || !pdfCanvasBoxRef.current) return;
                      const rect = pdfCanvasBoxRef.current.getBoundingClientRect();
                      if (rect.width <= 0 || rect.height <= 0) return;
                      const dxPct = ((e.clientX - overlayDrag.startX) / rect.width) * 100;
                      const dyPct = ((e.clientY - overlayDrag.startY) / rect.height) * 100;
                      setOverlays((prev) =>
                        prev.map((item) => {
                          if (item.id !== overlayDrag.id) return item;
                          if (overlayDrag.mode === 'move') {
                            return {
                              ...item,
                              xPct: Math.max(0, Math.min(100 - item.wPct, Math.round((overlayDrag.origX + dxPct) * 10) / 10)),
                              yPct: Math.max(0, Math.min(100 - item.hPct, Math.round((overlayDrag.origY + dyPct) * 10) / 10)),
                            };
                          }
                          return {
                            ...item,
                            wPct: Math.max(4, Math.min(100 - item.xPct, Math.round((overlayDrag.origW + dxPct) * 10) / 10)),
                            hPct: Math.max(2.5, Math.min(100 - item.yPct, Math.round((overlayDrag.origH + dyPct) * 10) / 10)),
                          };
                        })
                      );
                    }}
                    onPointerUp={() => setOverlayDrag(null)}
                    onPointerLeave={() => setOverlayDrag(null)}
                    className="relative inline-block bg-white shadow-lg ring-1 ring-slate-300 cursor-crosshair select-none max-w-full"
                  >
                    <img
                      src={studioPageImgs[activePageIdx]}
                      alt={`PDF page ${activePageIdx + 1}`}
                      className="block max-w-full h-auto"
                      draggable={false}
                    />
                    {watermarkEnabled && watermarkText.trim() && (
                      <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                        <span className="text-2xl sm:text-3xl font-extrabold tracking-widest text-rose-600/25 -rotate-30 uppercase text-center px-6">
                          {watermarkText}
                        </span>
                      </div>
                    )}
                    {currentPageOverlays.map((ov) => (
                      <div
                        key={ov.id}
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedOverlayId(ov.id);
                        }}
                        onPointerDown={(ev) => {
                          if ((ev.target as HTMLElement).dataset?.pdfResize) return;
                          ev.stopPropagation();
                          setSelectedOverlayId(ov.id);
                          setOverlayDrag({
                            id: ov.id,
                            mode: 'move',
                            startX: ev.clientX,
                            startY: ev.clientY,
                            origX: ov.xPct,
                            origY: ov.yPct,
                            origW: ov.wPct,
                            origH: ov.hPct,
                          });
                        }}
                        style={{
                          left: `${ov.xPct}%`,
                          top: `${ov.yPct}%`,
                          width: `${ov.wPct}%`,
                          height: `${ov.hPct}%`,
                        }}
                        className={`absolute group cursor-move ${
                          selectedOverlayId === ov.id ? 'ring-2 ring-blue-500' : 'hover:ring-1 hover:ring-rose-500'
                        }`}
                      >
                        {ov.kind === 'redact' ? (
                          <div className="w-full h-full bg-slate-950 flex items-center justify-center text-[9px] font-mono text-slate-400">
                            REDACTED
                          </div>
                        ) : (
                          ov.imageDataUrl && (
                            <img src={ov.imageDataUrl} alt={ov.kind} className="w-full h-full object-contain pointer-events-none" />
                          )
                        )}
                        <button
                          type="button"
                          onPointerDown={(ev) => ev.stopPropagation()}
                          onClick={(ev) => {
                            ev.stopPropagation();
                            setOverlays((prev) => prev.filter((item) => item.id !== ov.id));
                          }}
                          className="opacity-0 group-hover:opacity-100 absolute -top-2.5 -right-2.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center shadow"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                        <div
                          data-pdf-resize="se"
                          onPointerDown={(ev) => {
                            ev.stopPropagation();
                            setSelectedOverlayId(ov.id);
                            setOverlayDrag({
                              id: ov.id,
                              mode: 'resize',
                              startX: ev.clientX,
                              startY: ev.clientY,
                              origX: ov.xPct,
                              origY: ov.yPct,
                              origW: ov.wPct,
                              origH: ov.hPct,
                            });
                          }}
                          title={isVi ? 'Kéo góc để phóng to / thu nhỏ' : 'Drag corner to resize'}
                          className="opacity-0 group-hover:opacity-100 absolute -bottom-1.5 -right-1.5 w-3.5 h-3.5 rounded-full bg-blue-600 border-2 border-white cursor-nwse-resize shadow"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: ORGANIZE, MERGE, ROTATE, SPLIT PDF                           */}
      {/* =================================================================== */}
      {activeTab === 'organize' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
                <FilePlus2 className="w-4 h-4" />
                <span>{isVi ? 'Thêm nhiều tệp PDF để gộp / sắp xếp' : 'Add PDF files'}</span>
                <input
                  type="file"
                  accept="application/pdf"
                  multiple
                  onChange={handleAddOrganizerPdfs}
                  className="hidden"
                />
              </label>
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 px-2">
                <input
                  type="checkbox"
                  checked={addPageNumbersOnExport}
                  onChange={(e) => setAddPageNumbersOnExport(e.target.checked)}
                  className="rounded border-slate-300 text-rose-600"
                />
                <span>{isVi ? 'Tự đánh số Trang X / Y' : 'Auto page numbers'}</span>
              </label>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2 py-1 rounded-lg">
                <Scissors className="w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={splitRangeExpr}
                  onChange={(e) => setSplitRangeExpr(e.target.value)}
                  placeholder="1-2, 4"
                  className="w-20 bg-transparent text-xs font-mono focus:outline-none"
                />
                <button
                  type="button"
                  disabled={organizedPages.length === 0 || busy}
                  onClick={handleSplitRangeExport}
                  className="px-2 py-1 rounded bg-white dark:bg-slate-700 text-[11px] font-semibold text-slate-800 dark:text-white shadow-2xs disabled:opacity-40"
                >
                  {isVi ? 'Tách trang' : 'Split'}
                </button>
              </div>
              <button
                type="button"
                disabled={organizedPages.length === 0 || busy}
                onClick={() => exportOrganizedPdf()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold disabled:opacity-40"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isVi ? `Xuất PDF gộp (${organizedPages.length} trang)` : `Export Merged (${organizedPages.length}p)`}</span>
              </button>
            </div>
          </div>

          {organizedPages.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 space-y-2">
              <Layers className="w-8 h-8 mx-auto text-slate-300" />
              <div className="font-semibold text-slate-700 dark:text-slate-200">
                {isVi ? 'Chưa có trang PDF nào trong danh sách' : 'No PDF pages loaded'}
              </div>
              <p>
                {isVi
                  ? 'Chọn 1 hoặc nhiều tệp PDF để gộp lại thành một hồ sơ hoàn chỉnh, xoay trang 90°, đảo thứ tự, xóa trang thừa hoặc tách riêng từng khoảng trang.'
                  : 'Select one or more PDF files to merge, reorder, rotate, delete, or split pages.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
              {organizedPages.map((pg, idx) => (
                <div
                  key={pg.uid}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-2.5 flex flex-col gap-2"
                >
                  <div className="aspect-[3/4] bg-white rounded-lg overflow-hidden border border-slate-200 flex items-center justify-center">
                    <img
                      src={pg.thumbUrl}
                      alt={`Page ${idx + 1}`}
                      style={{ transform: `rotate(${pg.rotation}deg)` }}
                      className="max-w-full max-h-full object-contain transition-transform"
                    />
                  </div>
                  <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between">
                    <span>Trang {idx + 1}</span>
                    <span className="text-[10px] text-slate-400 truncate max-w-[90px]">{pg.fileName}</span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() => moveOrgPage(idx, -1)}
                      disabled={idx === 0}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-white disabled:opacity-30"
                      title="Lên trước"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveOrgPage(idx, 1)}
                      disabled={idx === organizedPages.length - 1}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-white disabled:opacity-30"
                      title="Xuống sau"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => rotateOrgPage(pg.uid)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-white"
                      title="Xoay 90°"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOrgPage(pg.uid)}
                      className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50"
                      title="Xóa trang"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: VISUAL DIFF BETWEEN 2 PDF / WORD VERSIONS                    */}
      {/* =================================================================== */}
      {activeTab === 'compare' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['A', 'B'] as const).map((slot) => {
              const name = slot === 'A' ? diffNameA : diffNameB;
              const txt = slot === 'A' ? diffTextA : diffTextB;
              return (
                <div
                  key={slot}
                  className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {slot === 'A'
                        ? isVi
                          ? 'Phiên bản A (Bản gốc / Bản cũ)'
                          : 'Version A (Original)'
                        : isVi
                        ? 'Phiên bản B (Bản sửa / Đối tác gửi lại)'
                        : 'Version B (Revised)'}
                    </span>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold cursor-pointer">
                      <Upload className="w-3 h-3" />
                      <span>Nạp PDF</span>
                      <input
                        type="file"
                        accept="application/pdf"
                        onChange={(e) => handleUploadDiffPdf(slot, e)}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {wordDocs.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const found = wordDocs.find((d) => d.id === e.target.value);
                        if (!found) return;
                        const plain = stripHtmlToPlainText((found.payload as WordPayload)?.html || '');
                        if (slot === 'A') {
                          setDiffNameA(found.title);
                          setDiffTextA(plain);
                        } else {
                          setDiffNameB(found.title);
                          setDiffTextB(plain);
                        }
                      }}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">
                        {isVi ? '— Hoặc chọn từ tài liệu VinaDoc hiện có —' : '— Or choose from VinaDoc —'}
                      </option>
                      {wordDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title}
                        </option>
                      ))}
                    </select>
                  )}
                  <textarea
                    value={txt}
                    onChange={(e) => (slot === 'A' ? setDiffTextA(e.target.value) : setDiffTextB(e.target.value))}
                    rows={5}
                    placeholder={name || (isVi ? 'Nội dung trích xuất từ PDF hoặc dán văn bản tại đây...' : 'Extracted PDF text or paste text here...')}
                    className="w-full p-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              );
            })}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <FileDiff className="w-4 h-4 text-rose-600" />
                <span>{isVi ? 'Kết quả Đối chiếu Chi tiết (Visual Diff)' : 'Visual Comparison Result'}</span>
              </div>
              <div className="flex items-center gap-3 text-xs font-semibold tabular-nums">
                <span className="text-emerald-700 dark:text-emerald-400">
                  +{diffStats.addedCount} {isVi ? 'từ thêm mới' : 'added'}
                </span>
                <span className="text-rose-700 dark:text-rose-400">
                  -{diffStats.deletedCount} {isVi ? 'từ bị xóa' : 'removed'}
                </span>
              </div>
            </div>

            {diffStats.numberChanges.length > 0 && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
                <strong>{isVi ? 'Cảnh báo thay đổi con số / tiền tệ / ngày tháng:' : 'Numeric/Date changes detected:'}</strong>{' '}
                {diffStats.numberChanges.map((t, i) => (
                  <span
                    key={i}
                    className={`inline-block mx-1 px-1.5 py-0.5 rounded font-mono ${
                      t.type === 'add' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800 line-through'
                    }`}
                  >
                    {t.text}
                  </span>
                ))}
              </div>
            )}

            {diffTokens.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                {isVi
                  ? 'Nạp 2 tệp PDF hoặc chọn 2 phiên bản hợp đồng ở trên để tự động tô màu mọi thay đổi từng từ và số tiền.'
                  : 'Load two PDFs or documents above to highlight every word and numeric change.'}
              </p>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm leading-relaxed max-h-96 overflow-y-auto">
                {diffTokens.map((tk, idx) =>
                  tk.type === 'same' ? (
                    <span key={idx}>{tk.text} </span>
                  ) : tk.type === 'add' ? (
                    <ins
                      key={idx}
                      className="bg-emerald-100 dark:bg-emerald-900/60 text-emerald-900 dark:text-emerald-200 px-1 rounded no-underline font-semibold mr-1"
                    >
                      {tk.text}
                    </ins>
                  ) : (
                    <del
                      key={idx}
                      className="bg-rose-100 dark:bg-rose-900/60 text-rose-800 dark:text-rose-200 px-1 rounded mr-1"
                    >
                      {tk.text}
                    </del>
                  )
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: CONVERT PDF ↔ VINADOC / PNG                                  */}
      {/* =================================================================== */}
      {activeTab === 'convert' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Chuyển đổi PDF sang VinaDoc có thể chỉnh sửa hoặc Ảnh PNG' : 'Convert PDF to Editable VinaDoc or PNG'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isVi
                  ? 'Trích xuất văn bản từng trang PDF kèm ngắt trang A4 tự động để mở ngay trong VinaDoc, hoặc tải ảnh từng trang độ nét cao.'
                  : 'Extract PDF pages with A4 page breaks directly into VinaDoc, or download crisp PNG page renders.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>{isVi ? 'Chọn tệp PDF cần chuyển đổi' : 'Choose PDF'}</span>
              <input type="file" accept="application/pdf" onChange={handleUploadConvertPdf} className="hidden" />
            </label>
          </div>

          {convertPageImages.length > 0 && (
            <div className="space-y-4 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {convertFileName} · {convertPageImages.length} trang
                </div>
                <button
                  type="button"
                  onClick={handleConvertToVinaDoc}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isVi ? 'Mở thành tài liệu VinaDoc chỉnh sửa ngay' : 'Open as Editable VinaDoc'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {convertPageImages.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950 flex flex-col"
                  >
                    <div className="aspect-[3/4] bg-white overflow-hidden border-b border-slate-200">
                      <img src={imgUrl} alt={`Page ${idx + 1}`} className="w-full h-full object-contain" />
                    </div>
                    <div className="p-2.5 flex items-center justify-between text-xs">
                      <span className="font-semibold">Trang {idx + 1}</span>
                      <a
                        href={imgUrl}
                        download={`${convertFileName.replace(/\.pdf$/i, '')}_page_${idx + 1}.png`}
                        className="inline-flex items-center gap-1 text-blue-600 font-semibold hover:underline"
                      >
                        <ImageIcon className="w-3.5 h-3.5" />
                        <span>Tải PNG</span>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Signature Drawing Pad Modal */}
      {showSignPad && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-xl">
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              {isVi ? 'Ký tay điện tử (Dùng chuột hoặc cảm ứng)' : 'Draw Handwritten Signature'}
            </div>
            <canvas
              ref={signCanvasRef}
              width={480}
              height={190}
              onPointerDown={startSignDraw}
              onPointerMove={moveSignDraw}
              onPointerUp={endSignDraw}
              onPointerLeave={endSignDraw}
              className="w-full h-44 bg-slate-50 rounded-xl border-2 border-dashed border-slate-300 cursor-crosshair touch-none"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const ctx = signCanvasRef.current?.getContext('2d');
                  if (ctx && signCanvasRef.current) {
                    ctx.clearRect(0, 0, signCanvasRef.current.width, signCanvasRef.current.height);
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                {isVi ? 'Xóa vẽ lại' : 'Clear'}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowSignPad(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold"
                >
                  {isVi ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={saveSignFromPad}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                >
                  {isVi ? 'Lưu chữ ký' : 'Save Signature'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {activeTab === 'form_opt' && <VinaPdfFormAndOptimizePanel lang={lang} />}
      {activeTab === 'giaplai_batch' && <VinaPdfGiapLaiAndBatchPanel lang={lang} />}
    </div>
  );
};
