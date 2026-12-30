import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  Header,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import mammoth from 'mammoth';
import * as XLSX from '../../utils/nexoSpreadsheetEngine';
import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

if (typeof window !== 'undefined' && pdfjsLib.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
}
import type {
  CellStyle,
  ExcelPayload,
  ExcelSheet,
  PptPayload,
  SlideItem,
  WordCustomMargins,
  WordPayload,
} from '../types';
import { colIndexToLetter, evaluateCell } from './formulaEngine';

export function resolveWordMarginsCm(payload: Pick<WordPayload, 'margins' | 'customMargins'>): WordCustomMargins {
  if (payload.margins === 'custom' && payload.customMargins) {
    return {
      top: Math.max(0.5, Math.min(6, Number(payload.customMargins.top) || 2.54)),
      bottom: Math.max(0.5, Math.min(6, Number(payload.customMargins.bottom) || 2.54)),
      left: Math.max(0.5, Math.min(6, Number(payload.customMargins.left) || 2.54)),
      right: Math.max(0.5, Math.min(6, Number(payload.customMargins.right) || 2.54)),
    };
  }
  if (payload.margins === 'vn_official') return { top: 2.0, bottom: 2.0, left: 3.0, right: 1.5 };
  if (payload.margins === 'narrow') return { top: 1.27, bottom: 1.27, left: 1.27, right: 1.27 };
  if (payload.margins === 'wide') return { top: 2.54, bottom: 2.54, left: 4.5, right: 4.5 };
  return { top: 2.54, bottom: 2.54, left: 2.54, right: 2.54 };
}

/**
 * Reliable file download helper that works cleanly inside sandboxed iframes and all browsers.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener noreferrer';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    try {
      document.body.removeChild(a);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(url);
  }, 4000);
}

export function sanitizeFilename(name: string, fallback = 'VinaOffice_Document'): string {
  const cleaned = (name || '')
    .normalize('NFC')
    .replace(/[<>:"/\\|?*]+/g, ' ')
    .replace(/\s+/g, '_')
    .trim();
  return cleaned.slice(0, 80) || fallback;
}

export interface PrintOptions {
  title: string;
  bodyHtml: string;
  extraCss?: string;
  pageSize?: 'A4' | 'Letter' | 'A5';
  orientation?: 'portrait' | 'landscape';
  marginsCm?: WordCustomMargins;
}

/**
 * Synchronous main-document print engine that preserves user gesture activation
 * AND accurately detects whether a sandboxed iframe blocked window.print().
 */
export function printDocumentReliable(opts: PrintOptions): 'printed' | 'sandbox_blocked' {
  const margins = opts.marginsCm || { top: 1.8, bottom: 1.8, left: 2.0, right: 1.8 };
  const pageSize = opts.pageSize || 'A4';
  const orientation = opts.orientation || 'portrait';

  let mount = document.getElementById('vinaoffice-print-mount');
  if (!mount) {
    mount = document.createElement('div');
    mount.id = 'vinaoffice-print-mount';
    document.body.appendChild(mount);
  }

  let styleEl = document.getElementById('vinaoffice-print-page-style') as HTMLStyleElement | null;
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = 'vinaoffice-print-page-style';
    document.head.appendChild(styleEl);
  }

  styleEl.textContent = `
    @page {
      size: ${pageSize} ${orientation};
      margin: ${margins.top}cm ${margins.right}cm ${margins.bottom}cm ${margins.left}cm;
    }
    #vinaoffice-print-mount {
      width: 100%;
      box-sizing: border-box;
      font-size: 11.25pt;
      line-height: 1.65;
      color: #0f172a;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    #vinaoffice-print-mount * { box-sizing: border-box; }
    #vinaoffice-print-mount table.vina-print-table {
      border-collapse: collapse;
      width: 100%;
      margin: 0 !important;
      padding: 0 !important;
      border: none !important;
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    #vinaoffice-print-mount table.vina-print-table > thead > tr > td,
    #vinaoffice-print-mount table.vina-print-table > tbody > tr > td,
    #vinaoffice-print-mount table.vina-print-table > tfoot > tr > td {
      border: none !important;
      padding: 0 !important;
      background: transparent !important;
    }
    #vinaoffice-print-mount table:not(.vina-print-table) { border-collapse: collapse; width: 100%; margin: 10px 0; }
    #vinaoffice-print-mount table:not(.vina-print-table) tr,
    #vinaoffice-print-mount figure,
    #vinaoffice-print-mount .word-chart-figure,
    #vinaoffice-print-mount .word-diagram-block,
    #vinaoffice-print-mount .word-visual-banner,
    #vinaoffice-print-mount .word-kpi-grid { break-inside: avoid; page-break-inside: avoid; }
    #vinaoffice-print-mount h1,
    #vinaoffice-print-mount h2,
    #vinaoffice-print-mount h3 { break-after: avoid; page-break-after: avoid; }
    #vinaoffice-print-mount table:not(.vina-print-table) th,
    #vinaoffice-print-mount table:not(.vina-print-table) td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
    #vinaoffice-print-mount table:not(.vina-print-table) th { background: #f1f5f9; font-weight: 600; }
    #vinaoffice-print-mount img { max-width: 100%; height: auto; }
    #vinaoffice-print-mount .word-page-break,
    #vinaoffice-print-mount .word-section-break { page-break-after: always; break-after: page; height: 1px; margin: 0; padding: 0; border: none; visibility: hidden; }
    #vinaoffice-print-mount .vina-blank-line { min-height: 1em; margin: 0 0 0.55em 0; }
    #vinaoffice-print-mount p { min-height: 1em; margin: 0 0 0.55em 0; }
    #vinaoffice-print-mount p:empty::before { content: "\\00a0"; display: inline-block; }
    #vinaoffice-print-mount .word-callout { padding: 12px 14px; border: 1px solid #bfdbfe; background: #eff6ff; border-radius: 6px; margin: 12px 0; break-inside: avoid; page-break-inside: avoid; }
    ${opts.extraCss || ''}
  `;

  mount.innerHTML = opts.bodyHtml;
  const prevTitle = document.title;
  document.title = opts.title || prevTitle;
  document.body.classList.add('vinaoffice-printing');

  let beforePrintFired = false;
  const onBeforePrint = () => {
    beforePrintFired = true;
  };
  const cleanup = () => {
    document.body.classList.remove('vinaoffice-printing');
    document.title = prevTitle;
    window.removeEventListener('beforeprint', onBeforePrint);
    window.removeEventListener('afterprint', cleanup);
  };

  window.addEventListener('beforeprint', onBeforePrint);
  window.addEventListener('afterprint', cleanup);

  try {
    window.print();
  } catch {
    cleanup();
    return 'sandbox_blocked';
  }

  if (!beforePrintFired) {
    cleanup();
    return 'sandbox_blocked';
  }

  setTimeout(cleanup, 1200);
  return 'printed';
}

/**
 * Legacy-compatible wrapper around printDocumentReliable.
 */
export function printHtmlSafely(title: string, bodyHtml: string, extraCss = ''): boolean {
  const status = printDocumentReliable({ title, bodyHtml, extraCss });
  return status === 'printed';
}

/**
 * Generates a crisp multi-page PDF Blob from any rendered DOM element (for direct download OR embedded print viewer).
 */
export async function buildPdfBlobFromElement(
  element: HTMLElement,
  orientation: 'portrait' | 'landscape' = 'portrait',
  pageSize: 'A4' | 'Letter' | 'A5' = 'A4'
): Promise<Blob> {
  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    ignoreElements: (el) => {
      if (el === element || el.contains(element)) return false;
      return el.classList?.contains('no-print') || el.getAttribute('data-no-export') === 'true';
    },
    onclone: (_doc, clonedEl) => {
      let parent = clonedEl.parentElement;
      while (parent && parent !== _doc.body) {
        if (parent.style.transform && parent.style.transform !== 'none') {
          parent.style.transform = 'none';
        }
        parent = parent.parentElement;
      }
    },
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: pageSize.toLowerCase() as 'a4' | 'letter' | 'a5',
  });

  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;

  let heightLeft = imgH;
  let position = 0;

  pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH, undefined, 'FAST');
  heightLeft -= pageH;

  while (heightLeft > 2) {
    position = heightLeft - imgH;
    pdf.addPage();
    pdf.addImage(imgData, 'JPEG', 0, position, imgW, imgH, undefined, 'FAST');
    heightLeft -= pageH;
  }

  return pdf.output('blob');
}

/**
 * Exports a rendered DOM page element directly to a crisp multi-page PDF file.
 */
export async function exportElementToPdf(
  element: HTMLElement,
  filename: string,
  orientation: 'portrait' | 'landscape' = 'portrait',
  pageSize: 'A4' | 'Letter' | 'A5' = 'A4'
): Promise<void> {
  const pdfBlob = await buildPdfBlobFromElement(element, orientation, pageSize);
  downloadBlob(pdfBlob, `${sanitizeFilename(filename)}.pdf`);
}

/**
 * Exports Word HTML to a standard multi-page PDF that strictly obeys every manual
 * `.word-page-break` and `.word-section-break`, while automatically flowing overflow content
 * across subsequent standard pages with margins, optional header/footer, and page numbers.
 */
export async function exportWordPaginatedPdf(
  title: string,
  payload: WordPayload,
  cssFont: string
): Promise<void> {
  const orientation = payload.orientation || 'portrait';
  const pageSize = payload.pageSize || 'A4';
  const margins = resolveWordMarginsCm(payload);

  const parser = new DOMParser();
  const parsed = parser.parseFromString(payload.html || '<p></p>', 'text/html');
  const sections: string[] = [];
  let bucket: string[] = [];

  Array.from(parsed.body.childNodes).forEach((node) => {
    if (
      node.nodeType === Node.ELEMENT_NODE &&
      ((node as HTMLElement).classList.contains('word-page-break') ||
        (node as HTMLElement).classList.contains('word-section-break'))
    ) {
      sections.push(bucket.join('') || '<p style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
      bucket = [];
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toUpperCase();
      if (tag === 'BR') {
        bucket.push('<p style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
      } else if (
        (tag === 'P' || tag === 'DIV') &&
        !el.querySelector('img, table, hr, svg') &&
        (el.textContent || '').replace(/\u00a0/g, '').trim() === ''
      ) {
        bucket.push('<p style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
      } else {
        bucket.push(el.outerHTML);
      }
    } else if (node.textContent && node.textContent.trim()) {
      bucket.push(`<p>${node.textContent}</p>`);
    }
  });
  if (bucket.length > 0 || sections.length === 0) {
    sections.push(bucket.join('') || '<p style="min-height:1em;margin:0 0 0.55em 0;">&nbsp;</p>');
  }

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: pageSize.toLowerCase() as 'a4' | 'letter' | 'a5',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  const mTopMm = margins.top * 10;
  const mBottomMm = margins.bottom * 10;
  const mLeftMm = margins.left * 10;
  const mRightMm = margins.right * 10;
  const contentWMm = Math.max(40, pdfW - mLeftMm - mRightMm);
  const contentHMm = Math.max(40, pdfH - mTopMm - mBottomMm);

  const renderWidthPx = Math.round((contentWMm / 25.4) * 96);
  const stage = document.createElement('div');
  stage.style.position = 'fixed';
  stage.style.left = '-10000px';
  stage.style.top = '0';
  stage.style.width = `${renderWidthPx}px`;
  stage.style.background = '#ffffff';
  stage.style.color = '#0f172a';
  stage.style.fontFamily = cssFont;
  stage.style.fontSize = '15px';
  stage.style.lineHeight = String(payload.lineSpacing || 1.65);
  stage.className = `word-editor-canvas word-theme-${payload.documentTheme || 'default'}`;
  document.body.appendChild(stage);

  let pageIndex = 0;
  try {
    for (let sIdx = 0; sIdx < sections.length; sIdx++) {
      stage.innerHTML = sections[sIdx];
      const canvas = await html2canvas(stage, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
      });

      const pxPerMm = canvas.width / contentWMm;
      const slicePxH = Math.max(40, Math.floor(contentHMm * pxPerMm));
      let offsetY = 0;

      while (offsetY < canvas.height || (offsetY === 0 && canvas.height === 0)) {
        if (pageIndex > 0) pdf.addPage();
        pageIndex++;

        const sliceH = Math.min(slicePxH, Math.max(1, canvas.height - offsetY));
        const sliceCanvas = document.createElement('canvas');
        sliceCanvas.width = canvas.width;
        sliceCanvas.height = sliceH;
        const ctx = sliceCanvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
        }
        const imgData = sliceCanvas.toDataURL('image/jpeg', 0.94);
        const sliceMmH = sliceH / pxPerMm;
        pdf.addImage(imgData, 'JPEG', mLeftMm, mTopMm, contentWMm, sliceMmH, undefined, 'FAST');

        offsetY += slicePxH;
        if (canvas.height === 0) break;
      }
    }

    // Stamp Header/Footer text & Standard Word Page Numbering at chosen Header/Footer position (Left/Center/Right)
    const toRoman = (num: number): string => {
      const pairs: [number, string][] = [
        [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
        [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
      ];
      let n = Math.max(1, num);
      let res = '';
      for (const [val, sym] of pairs) {
        while (n >= val) { res += sym; n -= val; }
      }
      return res;
    };
    const formatPdfPageNum = (pNum: number, total: number): string => {
      const fmt = payload.pageNumberFormat || 'page_of_total';
      if (fmt === 'arabic') return String(pNum);
      if (fmt === 'roman_lower') return toRoman(pNum).toLowerCase();
      if (fmt === 'roman_upper') return toRoman(pNum);
      return `${pNum} / ${total}`;
    };

    const totalPages = pdf.getNumberOfPages();
    const startNum = Math.max(1, payload.pageNumberStartAt || 1);
    const numPos = payload.pageNumberPosition || 'footer_right';
    const isHeaderNum = numPos.startsWith('header_');
    const numAlign = numPos.endsWith('_left') ? 'left' : numPos.endsWith('_center') ? 'center' : 'right';
    const numX =
      numAlign === 'left'
        ? mLeftMm
        : numAlign === 'center'
        ? pdfW / 2
        : pdfW - mRightMm;

    for (let p = 1; p <= totalPages; p++) {
      const hideOnFirst = Boolean(payload.differentFirstPage) && p === 1;
      if (hideOnFirst) continue;
      pdf.setPage(p);
      pdf.setFontSize(8.5);
      pdf.setTextColor(110, 120, 135);
      const headerY = Math.max(8, mTopMm - 5);
      const footerY = pdfH - Math.max(7, mBottomMm / 2);

      if (payload.headerText) {
        const hdrAlign = isHeaderNum && numAlign === 'left' ? 'right' : 'left';
        const hdrX = hdrAlign === 'right' ? pdfW - mRightMm : mLeftMm;
        pdf.text(payload.headerText.slice(0, 80), hdrX, headerY, { align: hdrAlign });
      }
      if (payload.footerText) {
        const ftrAlign = !isHeaderNum && numAlign === 'left' ? 'right' : 'left';
        const ftrX = ftrAlign === 'right' ? pdfW - mRightMm : mLeftMm;
        pdf.text(payload.footerText.slice(0, 80), ftrX, footerY, { align: ftrAlign });
      }
      if (payload.showPageNumbers ?? true) {
        const displayNum = startNum + p - 1;
        const label = formatPdfPageNum(displayNum, totalPages + startNum - 1);
        pdf.text(label, numX, isHeaderNum ? headerY : footerY, { align: numAlign });
      }
    }
  } finally {
    stage.remove();
  }

  downloadBlob(pdf.output('blob'), `${sanitizeFilename(title, 'VinaOffice_Word')}.pdf`);
}

function encodeUtf8Base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function decodeUtf8Base64(b64: string): string {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

/**
 * LibreOffice-style Hybrid PDF Export:
 * Produces a crisp paginated PDF that ALSO embeds the complete VinaDoc JSON source
 * as a native PDF attachment (`vinaoffice_source.json`) + UTF-8 subject marker,
 * so re-opening the .pdf in VinaOffice restores 100% lossless editable formatting.
 */
export async function exportWordHybridPdf(
  title: string,
  payload: WordPayload,
  cssFont = '"Times New Roman", serif'
): Promise<void> {
  const orientation = payload.orientation || 'portrait';
  const pageSize = payload.pageSize || 'A4';
  const margins = resolveWordMarginsCm(payload);

  const pdf = new jsPDF({
    orientation,
    unit: 'mm',
    format: pageSize.toLowerCase() as 'a4' | 'letter' | 'a5',
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  const mTopMm = margins.top * 10;
  const mBottomMm = margins.bottom * 10;
  const mLeftMm = margins.left * 10;
  const mRightMm = margins.right * 10;
  const contentWMm = Math.max(40, pdfW - mLeftMm - mRightMm);
  const contentHMm = Math.max(40, pdfH - mTopMm - mBottomMm);
  const renderWidthPx = Math.round((contentWMm / 25.4) * 96);

  const stage = document.createElement('div');
  stage.style.position = 'fixed';
  stage.style.left = '-10000px';
  stage.style.top = '0';
  stage.style.width = `${renderWidthPx}px`;
  stage.style.background = '#ffffff';
  stage.style.color = '#0f172a';
  stage.style.fontFamily = cssFont;
  stage.style.fontSize = '15px';
  stage.style.lineHeight = String(payload.lineSpacing || 1.65);
  stage.className = `word-editor-canvas word-theme-${payload.documentTheme || 'default'}`;
  stage.innerHTML = payload.html || '<p>&nbsp;</p>';
  document.body.appendChild(stage);

  try {
    const canvas = await html2canvas(stage, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: '#ffffff',
      logging: false,
    });
    const pxPerMm = canvas.width / contentWMm;
    const slicePxH = Math.max(40, Math.floor(contentHMm * pxPerMm));
    let offsetY = 0;
    let pageIdx = 0;
    while (offsetY < canvas.height || (offsetY === 0 && canvas.height === 0)) {
      if (pageIdx > 0) pdf.addPage();
      pageIdx++;
      const sliceH = Math.min(slicePxH, Math.max(1, canvas.height - offsetY));
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = sliceH;
      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(canvas, 0, offsetY, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      }
      pdf.addImage(sliceCanvas.toDataURL('image/jpeg', 0.94), 'JPEG', mLeftMm, mTopMm, contentWMm, sliceH / pxPerMm, undefined, 'FAST');
      offsetY += slicePxH;
      if (canvas.height === 0) break;
    }
  } finally {
    stage.remove();
  }

  const baseBytes = pdf.output('arraybuffer');
  const pdfDoc = await PDFDocument.load(baseBytes);
  const hybridBundle = JSON.stringify({
    version: 'VINAOFFICE_HYBRID_V1',
    title,
    exportedAt: Date.now(),
    wordPayload: { ...payload, zoom: payload.zoom || 100 },
  });
  const bundleBytes = new TextEncoder().encode(hybridBundle);
  await pdfDoc.attach(bundleBytes, 'vinaoffice_source.json', {
    mimeType: 'application/json',
    description: 'VinaOffice AI Editable Source (Hybrid PDF)',
    creationDate: new Date(),
    modificationDate: new Date(),
  });
  pdfDoc.setTitle(title);
  pdfDoc.setCreator('VinaOffice AI Hybrid PDF Engine');
  pdfDoc.setKeywords(['VINAOFFICE_HYBRID_V1', 'VinaOffice', 'EditablePDF']);
  const encoded = encodeUtf8Base64(hybridBundle);
  if (encoded.length <= 240_000) {
    pdfDoc.setSubject(`VINAOFFICE_HYBRID_B64:${encoded}`);
  }

  const finalBytes = await pdfDoc.save();
  const outBlob = new Blob([finalBytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  downloadBlob(outBlob, `${sanitizeFilename(title, 'VinaOffice_Word')}_Hybrid.pdf`);
}

/**
 * WPS-style Export Long Image for Zalo / Mobile: renders the full document into one crisp vertical PNG/JPEG.
 */
export async function exportWordToLongImage(
  title: string,
  payload: WordPayload,
  options: { includeHeaderFooter?: boolean; quality?: 'standard' | 'hd'; format?: 'png' | 'jpeg' } = {}
): Promise<void> {
  const { includeHeaderFooter = true, quality = 'hd', format = 'png' } = options;
  const stage = document.createElement('div');
  stage.style.position = 'fixed';
  stage.style.left = '-99999px';
  stage.style.top = '0';
  stage.style.width = '794px';
  stage.style.background = payload.pageColor === 'eye_green' ? '#E3EDCD' : '#ffffff';
  stage.style.color = '#0f172a';
  stage.style.fontFamily =
    payload.fontFamily === 'sans'
      ? '"Plus Jakarta Sans", sans-serif'
      : payload.fontFamily === 'serif'
      ? 'Lora, Georgia, serif'
      : payload.fontFamily || '"Times New Roman", serif';
  stage.style.padding = '36px 48px';
  stage.style.boxSizing = 'border-box';
  stage.style.lineHeight = String(payload.lineSpacing || 1.5);

  const safeTitle = title.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const headerHtml = includeHeaderFooter
    ? `<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #cbd5e1;padding-bottom:10px;margin-bottom:20px;font-family:sans-serif;font-size:12px;color:#475569;">
        <strong style="color:#0f172a;font-size:14px;">${safeTitle}</strong>
        <span>VinaOffice AI · ${new Date().toLocaleDateString('vi-VN')}</span>
       </div>`
    : '';
  const footerHtml = includeHeaderFooter
    ? `<div style="margin-top:28px;padding-top:10px;border-top:1px solid #e2e8f0;font-family:sans-serif;font-size:11px;color:#64748b;text-align:center;">
        Xuất ảnh dài tối ưu Zalo/Mobile từ VinaOffice AI
       </div>`
    : '';

  stage.innerHTML = `${headerHtml}<div style="font-size:14px;">${payload.html || '<p></p>'}</div>${footerHtml}`;
  document.body.appendChild(stage);

  try {
    const canvas = await html2canvas(stage, {
      scale: quality === 'hd' ? 2 : 1.4,
      useCORS: true,
      backgroundColor: payload.pageColor === 'eye_green' ? '#E3EDCD' : '#ffffff',
      logging: false,
    });
    const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), mime, format === 'jpeg' ? 0.9 : 1.0)
    );
    if (blob) {
      downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_LongImage')}.${format === 'jpeg' ? 'jpg' : 'png'}`);
    }
  } finally {
    stage.remove();
  }
}

function dataUrlToUint8Array(dataUrl: string): { bytes: Uint8Array; type: 'png' | 'jpg' } | null {
  try {
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) return null;
    const rawType = match[1].toLowerCase();
    const binary = atob(match[2]);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return { bytes, type: rawType === 'png' ? 'png' : 'jpg' };
  } catch {
    return null;
  }
}

function extractInlineRuns(node: Node, inherited: { bold?: boolean; italics?: boolean; underline?: boolean; color?: string } = {}): TextRun[] {
  const runs: TextRun[] = [];
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent || '';
    if (text) {
      runs.push(
        new TextRun({
          text,
          bold: inherited.bold,
          italics: inherited.italics,
          underline: inherited.underline ? {} : undefined,
          color: inherited.color,
        })
      );
    }
    return runs;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return runs;
  const el = node as HTMLElement;
  const tag = el.tagName.toUpperCase();
  if (tag === 'BR') {
    runs.push(new TextRun({ break: 1 }));
    return runs;
  }
  const nextStyle = {
    bold: inherited.bold || tag === 'STRONG' || tag === 'B',
    italics: inherited.italics || tag === 'EM' || tag === 'I',
    underline: inherited.underline || tag === 'U',
    color: inherited.color,
  };
  for (const child of Array.from(el.childNodes)) {
    runs.push(...extractInlineRuns(child, nextStyle));
  }
  return runs;
}

function parseAlign(el: HTMLElement) {
  const textAlign = (el.style?.textAlign || el.getAttribute('align') || '').toLowerCase();
  if (textAlign === 'center') return AlignmentType.CENTER;
  if (textAlign === 'right') return AlignmentType.RIGHT;
  if (textAlign === 'justify') return AlignmentType.JUSTIFIED;
  return AlignmentType.LEFT;
}

/**
 * Generates an authentic Microsoft Word .docx binary file preserving headings,
 * formatting, tables, lists, floating textboxes, signatures, and embedded images.
 */
export async function buildWordDocxBlob(title: string, payload: WordPayload): Promise<Blob> {
  const parser = new DOMParser();
  const parsed = parser.parseFromString(payload.html || '<p></p>', 'text/html');
  const children: (Paragraph | Table)[] = [];

  const processBlock = (el: HTMLElement) => {
    const tag = el.tagName.toUpperCase();

    if (el.classList.contains('word-page-break') || el.classList.contains('word-section-break')) {
      children.push(new Paragraph({ pageBreakBefore: true, children: [] }));
      return;
    }

    if (tag === 'H1' || tag === 'H2' || tag === 'H3') {
      const heading =
        tag === 'H1' ? HeadingLevel.HEADING_1 : tag === 'H2' ? HeadingLevel.HEADING_2 : HeadingLevel.HEADING_3;
      children.push(
        new Paragraph({
          heading,
          alignment: parseAlign(el),
          children: extractInlineRuns(el, { bold: true }),
          spacing: { before: 200, after: 120 },
        })
      );
      return;
    }

    if (tag === 'UL' || tag === 'OL') {
      const items = Array.from(el.querySelectorAll(':scope > li'));
      items.forEach((li, idx) => {
        children.push(
          new Paragraph({
            bullet: tag === 'UL' ? { level: 0 } : undefined,
            children:
              tag === 'OL'
                ? [new TextRun({ text: `${idx + 1}. `, bold: true }), ...extractInlineRuns(li)]
                : extractInlineRuns(li),
            spacing: { after: 80 },
          })
        );
      });
      return;
    }

    if (tag === 'TABLE') {
      const trNodes = Array.from(el.querySelectorAll('tr'));
      if (trNodes.length === 0) return;
      const rows = trNodes.map((tr, rowIdx) => {
        const cells = Array.from(tr.querySelectorAll('th, td')) as HTMLTableCellElement[];
        const isBorderless = cells.every((c) => c.style.border === 'none');
        const isHeaderRow =
          tr.closest('thead') !== null || (rowIdx === 0 && cells.length > 0 && cells.every((c) => c.tagName === 'TH'));
        return new TableRow({
          tableHeader: isHeaderRow,
          children: cells.map((cell) => {
            const bgCss = cell.style.backgroundColor || (cell.tagName === 'TH' && !isBorderless ? '#F1F5F9' : '');
            const fillHex = bgCss ? normalizeHex6(bgCss, '') : '';
            const colSpan = Math.max(1, Number(cell.colSpan || 1));
            const rowSpan = Math.max(1, Number(cell.rowSpan || 1));
            return new TableCell({
              columnSpan: colSpan > 1 ? colSpan : undefined,
              rowSpan: rowSpan > 1 ? rowSpan : undefined,
              shading:
                fillHex && fillHex !== 'FFFFFF'
                  ? { type: ShadingType.CLEAR, color: 'auto', fill: fillHex }
                  : undefined,
              borders: isBorderless
                ? {
                    top: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    bottom: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                    right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
                  }
                : undefined,
              children: [
                new Paragraph({
                  alignment: parseAlign(cell),
                  children: extractInlineRuns(cell, { bold: cell.tagName === 'TH' }),
                }),
              ],
            });
          }),
        });
      });
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        })
      );
      return;
    }

    const img = tag === 'IMG' ? (el as HTMLImageElement) : el.querySelector('img');
    if (img && img.src.startsWith('data:image/')) {
      const decoded = dataUrlToUint8Array(img.src);
      if (decoded) {
        const targetW = Math.min(520, Math.max(120, parseInt(img.style.width || '360', 10) || 360));
        const targetH = Math.round(targetW * 0.65);
        children.push(
          new Paragraph({
            alignment: parseAlign(el),
            children: [
              new ImageRun({
                data: decoded.bytes,
                type: decoded.type,
                transformation: { width: targetW, height: targetH },
              }),
            ],
            spacing: { before: 120, after: 120 },
          })
        );
        return;
      }
    }

    if (tag === 'BR') {
      children.push(new Paragraph({ children: [new TextRun({ text: '' })], spacing: { after: 120 } }));
      return;
    }

    const isBlankBlock =
      (tag === 'P' || tag === 'DIV') &&
      !el.querySelector('img, table, hr, svg') &&
      (el.textContent || '').replace(/\u00a0/g, '').trim() === '';

    if (isBlankBlock) {
      // Preserve every blank Enter line cleanly as a standard empty paragraph in Word (.docx)
      const brCount = Math.max(1, el.querySelectorAll('br').length);
      for (let i = 0; i < brCount; i++) {
        children.push(
          new Paragraph({
            alignment: parseAlign(el),
            children: [new TextRun({ text: '' })],
            spacing: { after: 120 },
          })
        );
      }
      return;
    }

    const runs = extractInlineRuns(el);
    if (runs.length > 0) {
      children.push(
        new Paragraph({
          alignment: parseAlign(el),
          children: runs,
          spacing: { after: 120 },
        })
      );
    }
  };

  for (const node of Array.from(parsed.body.childNodes)) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      processBlock(node as HTMLElement);
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      children.push(new Paragraph({ children: [new TextRun(node.textContent.trim())] }));
    }
  }

  // Append floating objects (Textboxes, Images, Signatures, Stamps) cleanly
  if (payload.objects && payload.objects.length > 0) {
    for (const obj of payload.objects) {
      if ((obj.kind === 'textbox' || obj.kind === 'shape') && obj.text) {
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [new TextRun({ text: obj.text })],
                        spacing: { before: 80, after: 80 },
                      }),
                    ],
                  }),
                ],
              }),
            ],
          })
        );
      } else if (obj.imageUrl && obj.imageUrl.startsWith('data:image/')) {
        const decoded = dataUrlToUint8Array(obj.imageUrl);
        if (decoded) {
          children.push(
            new Paragraph({
              alignment: obj.kind === 'signature' || obj.kind === 'stamp' ? AlignmentType.RIGHT : AlignmentType.CENTER,
              children: [
                new ImageRun({
                  data: decoded.bytes,
                  type: decoded.type,
                  transformation: {
                    width: Math.min(480, Math.max(80, Math.round(obj.w))),
                    height: Math.min(360, Math.max(60, Math.round(obj.h))),
                  },
                }),
              ],
              spacing: { before: 120, after: 120 },
            })
          );
        }
      }
    }
  }

  const marginsCm = resolveWordMarginsCm(payload);
  const cmToTwips = (cm: number) => Math.round(cm * 567);

  // Exact Standard Physical Paper Size for A5 / A4 / Letter (in twips: 1 cm = 567 twips)
  const baseWcm = payload.pageSize === 'A5' ? 14.8 : payload.pageSize === 'Letter' ? 21.59 : 21.0;
  const baseHcm = payload.pageSize === 'A5' ? 21.0 : payload.pageSize === 'Letter' ? 27.94 : 29.7;
  const isLandscape = payload.orientation === 'landscape';

  // Native Word Header & Footer with Page Number positioning (Header/Footer × Left/Center/Right)
  const numPos = payload.pageNumberPosition || 'footer_right';
  const showNums = payload.showPageNumbers ?? true;
  const isHeaderNum = numPos.startsWith('header_');
  const numAlignDocx = numPos.endsWith('_left')
    ? AlignmentType.LEFT
    : numPos.endsWith('_center')
    ? AlignmentType.CENTER
    : AlignmentType.RIGHT;

  const pageNumRuns =
    payload.pageNumberFormat === 'page_of_total' || !payload.pageNumberFormat
      ? [
          new TextRun({ text: 'Trang ', size: 18, color: '64748B' }),
          new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' }),
          new TextRun({ text: ' / ', size: 18, color: '64748B' }),
          new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, color: '64748B' }),
        ]
      : [new TextRun({ children: [PageNumber.CURRENT], size: 18, color: '64748B' })];

  const headerParagraphs: Paragraph[] = [];
  if (payload.headerText) {
    headerParagraphs.push(
      new Paragraph({
        alignment: isHeaderNum && numPos === 'header_left' ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [new TextRun({ text: payload.headerText, size: 18, color: '64748B' })],
      })
    );
  }
  if (showNums && isHeaderNum) {
    headerParagraphs.push(
      new Paragraph({
        alignment: numAlignDocx,
        children: pageNumRuns,
      })
    );
  }

  const footerParagraphs: Paragraph[] = [];
  if (payload.footerText) {
    footerParagraphs.push(
      new Paragraph({
        alignment: !isHeaderNum && numPos === 'footer_left' ? AlignmentType.RIGHT : AlignmentType.LEFT,
        children: [new TextRun({ text: payload.footerText, size: 18, color: '64748B' })],
      })
    );
  }
  if (showNums && !isHeaderNum) {
    footerParagraphs.push(
      new Paragraph({
        alignment: numAlignDocx,
        children: pageNumRuns,
      })
    );
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          titlePage: Boolean(payload.differentFirstPage),
          page: {
            size: {
              width: cmToTwips(isLandscape ? baseHcm : baseWcm),
              height: cmToTwips(isLandscape ? baseWcm : baseHcm),
              orientation: isLandscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT,
            },
            pageNumbers: {
              start: Math.max(1, payload.pageNumberStartAt || 1),
            },
            margin: {
              top: cmToTwips(marginsCm.top),
              right: cmToTwips(marginsCm.right),
              bottom: cmToTwips(marginsCm.bottom),
              left: cmToTwips(marginsCm.left),
            },
          },
        },
        headers: headerParagraphs.length > 0 ? { default: new Header({ children: headerParagraphs }) } : undefined,
        footers: footerParagraphs.length > 0 ? { default: new Footer({ children: footerParagraphs }) } : undefined,
        children: children.length > 0 ? children : [new Paragraph('')],
      },
    ],
  });

  return await Packer.toBlob(doc);
}

export async function exportWordToDocx(title: string, payload: WordPayload): Promise<void> {
  const blob = await buildWordDocxBlob(title, payload);
  downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Word')}.docx`);
}

/**
 * Exports a batch of Mail Merge records as separate .docx files packed into a single .zip archive.
 */
export async function exportMailMergeToZip(
  baseTitle: string,
  basePayload: WordPayload,
  items: { fileName: string; html: string }[]
): Promise<void> {
  const zip = new JSZip();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    const safeName = sanitizeFilename(item.fileName || `Ban_${i + 1}`, `Ban_${i + 1}`);
    const blob = await buildWordDocxBlob(safeName, { ...basePayload, html: item.html });
    zip.file(`${String(i + 1).padStart(2, '0')}_${safeName}.docx`, blob);
  }
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  downloadBlob(zipBlob, `${sanitizeFilename(baseTitle, 'MailMerge')}_Batch_${items.length}_files.zip`);
}

/**
 * Imports a native Microsoft Word .docx file directly into clean HTML via mammoth.
 */
export async function importDocxToHtml(file: File): Promise<string> {
  const arrayBuffer = await file.arrayBuffer();
  const result = await mammoth.convertToHtml({ arrayBuffer });
  return result.value || '<p></p>';
}

/**
 * Exports all sheets of an ExcelPayload into a real multi-sheet .xlsx workbook
 * preserving formulas (=SUM, =IF, =VLOOKUP...), column widths, and merged cells.
 */
export function exportExcelToXlsx(title: string, payload: ExcelPayload): void {
  const wb = XLSX.utils.book_new();

  for (const sheet of payload.sheets) {
    const ws: XLSX.WorkSheet = {};
    let maxR = 0;
    let maxC = 0;

    for (const [key, rawVal] of Object.entries(sheet.cells)) {
      const m = key.match(/^([A-Z]+)(\d+)$/);
      if (!m) continue;
      const colIdx = XLSX.utils.decode_col(m[1]);
      const rowIdx = parseInt(m[2], 10) - 1;
      maxR = Math.max(maxR, rowIdx);
      maxC = Math.max(maxC, colIdx);

      const evaluated = evaluateCell(key, sheet.cells);
      const cellStyle = sheet.styles?.[key];
      const numFmt =
        cellStyle?.format === 'vnd'
          ? '#,##0 "₫"'
          : cellStyle?.format === 'percent'
          ? '0.0%'
          : cellStyle?.format === 'number'
          ? '#,##0.##'
          : undefined;
      let cellObj: XLSX.CellObject;
      if (rawVal.startsWith('=')) {
        cellObj = {
          t: typeof evaluated === 'number' ? 'n' : 's',
          f: rawVal.slice(1),
          v: evaluated,
          ...(numFmt && typeof evaluated === 'number' ? { z: numFmt } : {}),
        };
      } else if (rawVal !== '' && !Number.isNaN(Number(rawVal))) {
        cellObj = {
          t: 'n',
          v: Number(rawVal),
          ...(numFmt ? { z: numFmt } : {}),
        };
      } else {
        cellObj = { t: 's', v: rawVal };
      }
      const noteText = sheet.notes?.[key];
      if (noteText) {
        cellObj.c = [{ a: 'VinaSheet', t: noteText }];
      }
      ws[key] = cellObj;
    }

    ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(1, maxR), c: Math.max(1, maxC) } });

    if (sheet.colWidths) {
      const cols: XLSX.ColInfo[] = [];
      for (let c = 0; c <= Math.max(13, maxC); c++) {
        const letter = colIndexToLetter(c);
        const px = sheet.colWidths[letter];
        cols.push(px ? { wpx: px } : { wch: 16 });
      }
      ws['!cols'] = cols;
    }

    if (sheet.rowHeights) {
      const rows: XLSX.RowInfo[] = [];
      for (let r = 0; r <= Math.max(1, maxR); r++) {
        const hpx = sheet.rowHeights[r + 1];
        rows.push(hpx ? { hpx } : {});
      }
      ws['!rows'] = rows;
    }

    if (sheet.merges && sheet.merges.length > 0) {
      ws['!merges'] = sheet.merges.map((mg) => XLSX.utils.decode_range(`${mg.start}:${mg.end}`));
    }

    const safeSheetName = (sheet.name || 'Sheet').replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Sheet';
    XLSX.utils.book_append_sheet(wb, ws, safeSheetName);
  }

  const arrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Excel')}.xlsx`);
}

/**
 * Imports a real .xlsx / .xls / .csv file into VinaOffice ExcelSheet[] preserving formulas & merges.
 */
export async function importXlsxFile(file: File): Promise<ExcelSheet[]> {
  const buf = await file.arrayBuffer();
  const wb = await XLSX.readAsync(buf, { type: 'array', cellFormula: true });
  const sheets: ExcelSheet[] = [];

  wb.SheetNames.forEach((name, idx) => {
    const ws = wb.Sheets[name];
    if (!ws) return;
    const cells: Record<string, string> = {};
    const styles: Record<string, CellStyle> = {};
    const ref = ws['!ref'];
    if (ref) {
      const range = XLSX.utils.decode_range(ref);
      const maxR = Math.min(range.e.r, 79);
      const maxC = Math.min(range.e.c, 13);
      for (let r = range.s.r; r <= maxR; r++) {
        for (let c = range.s.c; c <= maxC; c++) {
          const addr = XLSX.utils.encode_cell({ r, c });
          const cell = ws[addr] as XLSX.CellObject | undefined;
          if (!cell) continue;
          if (cell.f) {
            cells[addr] = `=${cell.f}`;
          } else if (cell.v !== undefined && cell.v !== null) {
            cells[addr] = String(cell.v);
          }
          if (r === 0) {
            styles[addr] = { bold: true, bg: '#f1f5f9' };
          } else if (typeof cell.v === 'number') {
            styles[addr] = { align: 'right', format: Math.abs(cell.v) >= 10000 ? 'vnd' : 'number' };
          }
        }
      }
    }

    const merges = (ws['!merges'] || []).map((m) => ({
      start: XLSX.utils.encode_cell(m.s),
      end: XLSX.utils.encode_cell(m.e),
    }));

    sheets.push({
      id: `sheet_imp_${Date.now()}_${idx}`,
      name: name.slice(0, 28),
      cells,
      styles,
      merges: merges.length ? merges : undefined,
      freezeRow1: true,
    });
  });

  return sheets;
}

/**
 * Extracts slides from a real PowerPoint .pptx archive using JSZip & XML parsing.
 */
export async function importPptxToSlides(file: File): Promise<{ slides: SlideItem[] }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideFiles = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)\.xml$/i)?.[1] || '0', 10);
      const nb = parseInt(b.match(/slide(\d+)\.xml$/i)?.[1] || '0', 10);
      return na - nb;
    });

  const parser = new DOMParser();
  const slides: SlideItem[] = [];

  for (let i = 0; i < slideFiles.length; i += 1) {
    const xmlStr = await zip.files[slideFiles[i]].async('string');
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const paragraphs: string[] = [];
    const pNodes = Array.from(xmlDoc.getElementsByTagName('a:p'));
    for (const p of pNodes) {
      const tNodes = Array.from(p.getElementsByTagName('a:t'));
      const line = tNodes.map((t) => t.textContent || '').join('').trim();
      if (line) paragraphs.push(line);
    }

    const titleLine = paragraphs[0] || `Slide ${i + 1}`;
    const bodyLines = paragraphs.slice(1).join('\n');

    slides.push({
      id: `slide_imp_${Date.now()}_${i}`,
      title: titleLine.slice(0, 64),
      layout: i === 0 ? 'title' : 'bullets',
      speakerNotes: '',
      elements: [
        {
          id: `el_title_${Date.now()}_${i}`,
          type: 'heading',
          x: 6,
          y: 10,
          w: 88,
          h: 16,
          content: titleLine,
          fontSize: 30,
          bold: true,
          align: 'left',
        },
        ...(bodyLines
          ? [
              {
                id: `el_body_${Date.now()}_${i}`,
                type: 'text' as const,
                x: 6,
                y: 30,
                w: 88,
                h: 56,
                content: bodyLines,
                fontSize: 16,
                bold: false,
                align: 'left' as const,
              },
            ]
          : []),
      ],
    });
  }

  if (slides.length === 0) {
    const fallbackTitle = file.name.replace(/\.[^.]+$/, '');
    slides.push({
      id: `slide_imp_${Date.now()}_0`,
      title: fallbackTitle.slice(0, 64) || 'Slide 1',
      layout: 'title',
      speakerNotes: '',
      elements: [
        {
          id: `el_empty_${Date.now()}`,
          type: 'heading',
          x: 10,
          y: 36,
          w: 80,
          h: 22,
          content: fallbackTitle,
          fontSize: 32,
          bold: true,
          align: 'center',
        },
      ],
    });
  }

  return { slides };
}

function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function markdownToSimpleHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  return lines
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return '<p><br></p>';
      if (trimmed.startsWith('### ')) return `<h3>${escapeHtmlBasic(trimmed.slice(4))}</h3>`;
      if (trimmed.startsWith('## ')) return `<h2>${escapeHtmlBasic(trimmed.slice(3))}</h2>`;
      if (trimmed.startsWith('# ')) return `<h1>${escapeHtmlBasic(trimmed.slice(2))}</h1>`;
      if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
        return `<p>• ${escapeHtmlBasic(trimmed.slice(2))}</p>`;
      }
      const formatted = escapeHtmlBasic(trimmed)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>');
      return `<p>${formatted}</p>`;
    })
    .join('');
}

export interface ImportedLocalDocResult {
  type: 'word' | 'excel' | 'ppt';
  title: string;
  wordPayload?: WordPayload;
  excelPayload?: ExcelPayload;
  pptPayload?: PptPayload;
}

/**
 * Opens any local Office/text file from the user's computer (.docx, .doc, .html, .md, .txt, .xlsx, .xls, .csv, .pptx, .json)
 * and converts it into a ready-to-edit VinaOffice document payload.
 */
export async function importLocalFileToDocument(file: File): Promise<ImportedLocalDocResult> {
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  const baseTitle = file.name.replace(/\.[^.]+$/, '').trim() || 'Tài liệu nhập từ máy tính';

  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
    const sheets = await importXlsxFile(file);
    return {
      type: 'excel',
      title: baseTitle,
      excelPayload: {
        sheets: sheets.length
          ? sheets
          : [{ id: `sheet_${Date.now()}`, name: 'Sheet1', cells: {}, styles: {} }],
        activeSheetId: sheets[0]?.id || `sheet_${Date.now()}`,
      },
    };
  }

  if (ext === 'pptx') {
    const { slides } = await importPptxToSlides(file);
    return {
      type: 'ppt',
      title: baseTitle,
      pptPayload: {
        theme: 'navy',
        transition: 'fade',
        activeSlideIndex: 0,
        slides,
      },
    };
  }

  if (ext === 'pdf') {
    const arrayBuffer = await file.arrayBuffer();
    try {
      const pdfDoc = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
      const subject = pdfDoc.getSubject() || '';
      if (subject.startsWith('VINAOFFICE_HYBRID_B64:')) {
        const jsonStr = decodeUtf8Base64(subject.slice('VINAOFFICE_HYBRID_B64:'.length));
        const parsed = JSON.parse(jsonStr);
        if (parsed?.wordPayload?.html) {
          return {
            type: 'word',
            title: parsed.title || baseTitle.replace(/_Hybrid$/i, ''),
            wordPayload: {
              ...parsed.wordPayload,
              zoom: parsed.wordPayload.zoom || 100,
            },
          };
        }
      }
    } catch {
      // Not a Hybrid PDF or unreadable metadata; fall back to pdfjs text extraction
    }

    const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
    const pdf = await loadingTask.promise;
    const pageHtmlParts: string[] = [];
    const maxPages = Math.min(pdf.numPages, 40);
    for (let p = 1; p <= maxPages; p++) {
      const page = await pdf.getPage(p);
      const textContent = await page.getTextContent();
      const lines: string[] = [];
      let currentLine = '';
      let lastY: number | null = null;
      for (const item of textContent.items) {
        if (!('str' in item)) continue;
        const y = Array.isArray(item.transform) ? Math.round(item.transform[5]) : 0;
        if (lastY !== null && Math.abs(y - lastY) > 6 && currentLine.trim()) {
          lines.push(currentLine.trim());
          currentLine = '';
        }
        currentLine += item.str + (item.hasEOL ? '\n' : ' ');
        lastY = y;
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
      if (lines.length > 0) {
        pageHtmlParts.push(
          lines.map((ln) => `<p>${escapeHtmlBasic(ln)}</p>`).join('') +
            (p < maxPages ? '<div class="word-page-break"></div>' : '')
        );
      }
    }

    return {
      type: 'word',
      title: baseTitle,
      wordPayload: {
        html: pageHtmlParts.join('') || `<p>${escapeHtmlBasic(baseTitle)}</p>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'normal',
        orientation: 'portrait',
        lineSpacing: 1.5,
        showPageNumbers: true,
        zoom: 100,
      },
    };
  }

  if (ext === 'docx') {
    const html = await importDocxToHtml(file);
    return {
      type: 'word',
      title: baseTitle,
      wordPayload: {
        html,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'normal',
        orientation: 'portrait',
        lineSpacing: 1.5,
        showPageNumbers: true,
        zoom: 100,
      },
    };
  }

  if (ext === 'json') {
    const text = await file.text();
    try {
      const parsed = JSON.parse(text);
      if (parsed?.type === 'word' && parsed?.wordPayload?.html) {
        return { type: 'word', title: parsed.title || baseTitle, wordPayload: parsed.wordPayload };
      }
      if (parsed?.type === 'excel' && Array.isArray(parsed?.excelPayload?.sheets)) {
        return { type: 'excel', title: parsed.title || baseTitle, excelPayload: parsed.excelPayload };
      }
      if (parsed?.type === 'ppt' && Array.isArray(parsed?.pptPayload?.slides)) {
        return { type: 'ppt', title: parsed.title || baseTitle, pptPayload: parsed.pptPayload };
      }
    } catch {
      // fall through as formatted text
    }
    return {
      type: 'word',
      title: baseTitle,
      wordPayload: {
        html: `<pre style="white-space:pre-wrap;font-family:monospace;font-size:13px;">${escapeHtmlBasic(text)}</pre>`,
        fontFamily: 'Times New Roman',
        pageSize: 'A4',
        margins: 'normal',
        zoom: 100,
      },
    };
  }

  const rawText = await file.text();
  let html = '<p></p>';
  if (ext === 'html' || ext === 'htm' || ext === 'doc') {
    const parser = new DOMParser();
    const parsed = parser.parseFromString(rawText, 'text/html');
    const bodyHtml = parsed.body?.innerHTML?.trim();
    html = bodyHtml && /<[a-z][\s\S]*>/i.test(bodyHtml)
      ? bodyHtml
      : rawText
          .replace(/\r\n/g, '\n')
          .split('\n')
          .map((line) => (line.trim() ? `<p>${escapeHtmlBasic(line)}</p>` : '<p><br></p>'))
          .join('');
  } else if (ext === 'md' || ext === 'markdown') {
    html = markdownToSimpleHtml(rawText);
  } else {
    html = rawText
      .replace(/\r\n/g, '\n')
      .split('\n')
      .map((line) => (line.trim() ? `<p>${escapeHtmlBasic(line)}</p>` : '<p><br></p>'))
      .join('');
  }

  return {
    type: 'word',
    title: baseTitle,
    wordPayload: {
      html,
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      margins: 'normal',
      orientation: 'portrait',
      lineSpacing: 1.5,
      showPageNumbers: true,
      zoom: 100,
    },
  };
}

function escapeXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeHex6(color?: string, fallback = '1E293B'): string {
  if (!color) return fallback;
  const trimmed = color.trim();
  const hexMatch = trimmed.match(/#([0-9a-fA-F]{6})/);
  if (hexMatch) return hexMatch[1].toUpperCase();
  const hex3 = trimmed.match(/^#([0-9a-fA-F]{3})$/);
  if (hex3) {
    const [r, g, b] = hex3[1].split('');
    return `${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  const rgbMatch = trimmed.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (rgbMatch) {
    const toHex = (n: string) => Math.max(0, Math.min(255, Number(n))).toString(16).padStart(2, '0');
    return `${toHex(rgbMatch[1])}${toHex(rgbMatch[2])}${toHex(rgbMatch[3])}`.toUpperCase();
  }
  return fallback;
}

export interface PptxExportThemeInfo {
  bg?: string;
  headingColor?: string;
  textColor?: string;
  accent?: string;
  cardBg?: string;
}

/**
 * Generates a standards-compliant 16:9 OOXML .pptx presentation Blob using JSZip.
 * Supports text, headings, bullets, shapes, KPI cards, progress bars, tables,
 * embedded base64 images, linked chart tables, and speaker notes.
 */
export async function buildSlidesPptxBlob(
  title: string,
  payload: PptPayload,
  themeInfo?: PptxExportThemeInfo
): Promise<Blob> {
  const zip = new JSZip();
  const SLIDE_W = 12192000; // 13.333 in (16:9 widescreen) in EMUs
  const SLIDE_H = 6858000; // 7.5 in in EMUs
  const slides = payload.slides && payload.slides.length > 0 ? payload.slides : [];

  const defaultBgHex = normalizeHex6(themeInfo?.bg, 'FFFFFF');
  const defaultHeadingHex = normalizeHex6(themeInfo?.headingColor, '0F172A');
  const defaultTextHex = normalizeHex6(themeInfo?.textColor, '334155');
  const defaultAccentHex = normalizeHex6(payload.master?.accentColor || themeInfo?.accent, 'EA580C');
  const defaultCardHex = normalizeHex6(themeInfo?.cardBg, 'F1F5F9');

  const contentTypeOverrides: string[] = [
    '<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>',
    '<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>',
    '<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>',
    '<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>',
  ];
  const mediaExts = new Set<string>();
  const presSlideRefs: string[] = [];
  const presRels: string[] = [
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="slideMasters/slideMaster1.xml"/>',
  ];

  let mediaCounter = 1;

  const mapAlign = (align?: 'left' | 'center' | 'right') =>
    align === 'center' ? 'ctr' : align === 'right' ? 'r' : 'l';

  const makeParagraphsXml = (
    lines: string[],
    opts: {
      fontSizePt: number;
      colorHex: string;
      bold?: boolean;
      italic?: boolean;
      align?: 'left' | 'center' | 'right';
      bullet?: boolean;
      fontFace?: string;
    }
  ) => {
    const sz = Math.max(900, Math.min(9600, Math.round(opts.fontSizePt * 100)));
    const algn = mapAlign(opts.align);
    const face = escapeXml(opts.fontFace || payload.master?.fontFamily || 'Calibri');
    const safeLines = lines.length > 0 ? lines : [''];
    return safeLines
      .map((line) => {
        const clean = line.replace(/^[•\-*]\s+/, '');
        const bulletXml = opts.bullet ? '<a:buChar char="•"/>' : '<a:buNone/>';
        return `<a:p><a:pPr algn="${algn}"${opts.bullet ? ' marL="228600" indent="-171450"' : ''}>${bulletXml}</a:pPr><a:r><a:rPr lang="vi-VN" sz="${sz}" b="${opts.bold ? '1' : '0'}" i="${opts.italic ? '1' : '0'}" dirty="0"><a:solidFill><a:srgbClr val="${opts.colorHex}"/></a:solidFill><a:latin typeface="${face}"/><a:cs typeface="${face}"/></a:rPr><a:t>${escapeXml(clean)}</a:t></a:r></a:p>`;
      })
      .join('');
  };

  for (let sIdx = 0; sIdx < slides.length; sIdx++) {
    const slide = slides[sIdx];
    const slideNum = sIdx + 1;
    const relId = `rId${slideNum + 1}`;
    presSlideRefs.push(`<p:sldId id="${256 + slideNum}" r:id="${relId}"/>`);
    presRels.push(
      `<Relationship Id="${relId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="slides/slide${slideNum}.xml"/>`
    );
    contentTypeOverrides.push(
      `<Override PartName="/ppt/slides/slide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );

    const slideRels: string[] = [
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>',
    ];
    let slideRelCounter = 2;
    let shapeIdCounter = 2;
    const shapesXml: string[] = [];

    // Subtle top accent bar matching VinaSlide theme
    shapesXml.push(
      `<p:sp><p:nvSpPr><p:cNvPr id="${shapeIdCounter++}" name="AccentBar"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${SLIDE_W}" cy="76200"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${defaultAccentHex}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`
    );

    for (const el of slide.elements || []) {
      const safeX = Number.isFinite(el.x) ? el.x : 5;
      const safeY = Number.isFinite(el.y) ? el.y : 10;
      const safeW = Number.isFinite(el.w) ? el.w : 35;
      const safeH = Number.isFinite(el.h) ? el.h : 15;
      const x = Math.max(0, Math.round((safeX / 100) * SLIDE_W));
      const y = Math.max(0, Math.round((safeY / 100) * SLIDE_H));
      const cx = Math.max(457200, Math.round((safeW / 100) * SLIDE_W));
      const cy = Math.max(274320, Math.round((safeH / 100) * SLIDE_H));
      const rotAttr = el.rotation && Number.isFinite(el.rotation) ? ` rot="${Math.round(el.rotation * 60000)}"` : '';
      const spId = shapeIdCounter++;

      // 1. Embedded Image
      if (el.type === 'image' && el.imageUrl && el.imageUrl.startsWith('data:image/')) {
        const match = el.imageUrl.match(/^data:image\/(png|jpeg|jpg|gif|webp);base64,(.+)$/i);
        if (match) {
          let ext = match[1].toLowerCase();
          if (ext === 'jpg') ext = 'jpeg';
          mediaExts.add(ext);
          const imgName = `image${mediaCounter++}.${ext}`;
          zip.file(`ppt/media/${imgName}`, match[2], { base64: true });
          const imgRelId = `rId${slideRelCounter++}`;
          slideRels.push(
            `<Relationship Id="${imgRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${imgName}"/>`
          );
          shapesXml.push(
            `<p:pic><p:nvPicPr><p:cNvPr id="${spId}" name="Image ${spId}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr><p:blipFill><a:blip r:embed="${imgRelId}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill><p:spPr><a:xfrm${rotAttr}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="${el.borderRadius && el.borderRadius > 40 ? 'ellipse' : 'roundRect'}"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
          );
          continue;
        }
      }

      // 2. Native Table (<a:tbl>)
      if (el.type === 'table' && Array.isArray(el.tableData) && el.tableData.length > 0) {
        const rows = el.tableData;
        const colCount = Math.max(1, ...rows.map((r) => r.length));
        const colW = Math.max(457200, Math.floor(cx / colCount));
        const rowH = Math.max(274320, Math.floor(cy / rows.length));
        const gridCols = Array.from({ length: colCount })
          .map(() => `<a:gridCol w="${colW}"/>`)
          .join('');
        const trXml = rows
          .map((row, rIdx) => {
            const cellsXml = Array.from({ length: colCount })
              .map((_, cIdx) => {
                const cellVal = row[cIdx] ?? '';
                const isHeader = rIdx === 0;
                const fillHex = isHeader ? '0F172A' : rIdx % 2 === 1 ? 'FFFFFF' : 'F8FAFC';
                const txtHex = isHeader ? 'FFFFFF' : '1E293B';
                return `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${makeParagraphsXml([cellVal], {
                  fontSizePt: 11,
                  colorHex: txtHex,
                  bold: isHeader,
                  align: 'left',
                })}</a:txBody><a:tcPr><a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill></a:tcPr></a:tc>`;
              })
              .join('');
            return `<a:tr h="${rowH}">${cellsXml}</a:tr>`;
          })
          .join('');
        shapesXml.push(
          `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${spId}" name="Table ${spId}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${gridCols}</a:tblGrid>${trXml}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
        );
        continue;
      }

      // 3. Linked Chart fallback -> clean structured table
      if (el.type === 'chart' && el.linkedChart && el.linkedChart.labels.length > 0) {
        const rows = [
          [el.content || el.linkedChart.sheetName || 'Chỉ số', 'Giá trị'],
          ...el.linkedChart.labels.slice(0, 10).map((lbl, idx) => [lbl, String(el.linkedChart?.values[idx] ?? 0)]),
        ];
        const colW = Math.floor(cx / 2);
        const rowH = Math.max(274320, Math.floor(cy / rows.length));
        const trXml = rows
          .map((row, rIdx) => {
            const fillHex = rIdx === 0 ? defaultAccentHex : rIdx % 2 === 1 ? 'FFFFFF' : 'F8FAFC';
            const txtHex = rIdx === 0 ? 'FFFFFF' : '1E293B';
            return `<a:tr h="${rowH}">${row
              .map(
                (v) =>
                  `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${makeParagraphsXml([v], {
                    fontSizePt: 11,
                    colorHex: txtHex,
                    bold: rIdx === 0,
                  })}</a:txBody><a:tcPr><a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill></a:tcPr></a:tc>`
              )
              .join('')}</a:tr>`;
          })
          .join('');
        shapesXml.push(
          `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${spId}" name="ChartTable ${spId}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid><a:gridCol w="${colW}"/><a:gridCol w="${colW}"/></a:tblGrid>${trXml}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`
        );
        continue;
      }

      // 4. Progress bar -> background track + filled bar + label
      if (el.type === 'progress') {
        const pct = Math.max(0, Math.min(100, el.progressValue ?? 75));
        const fillHex = normalizeHex6(el.bg, defaultAccentHex);
        const txtHex = normalizeHex6(el.color, defaultTextHex);
        const barH = Math.max(140000, Math.round(cy * 0.35));
        const barY = y + Math.round(cy * 0.55);
        const filledW = Math.max(100000, Math.round((cx * pct) / 100));
        shapesXml.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${spId}" name="ProgressLabel ${spId}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${Math.round(cy * 0.5)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"/><a:lstStyle/>${makeParagraphsXml(
            [`${el.content || 'Tiến độ'} (${pct}%)`],
            { fontSizePt: el.fontSize || 13, colorHex: txtHex, bold: true }
          )}</p:txBody></p:sp>`
        );
        shapesXml.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${shapeIdCounter++}" name="ProgressTrack"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${barY}"/><a:ext cx="${cx}" cy="${barH}"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="E2E8F0"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`
        );
        shapesXml.push(
          `<p:sp><p:nvSpPr><p:cNvPr id="${shapeIdCounter++}" name="ProgressFill"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${barY}"/><a:ext cx="${filledW}" cy="${barH}"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${fillHex}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`
        );
        continue;
      }

      // 5. KPI Card, Shape, Heading, Bullets, Text
      const isKpi = el.type === 'kpi';
      const isShape = el.type === 'shape';
      const isHeading = el.type === 'heading';
      const isBullets = el.type === 'bullets';

      const prstGeom =
        isShape && el.shapeKind === 'circle'
          ? 'ellipse'
          : isShape && el.shapeKind === 'diamond'
          ? 'diamond'
          : isShape && el.shapeKind === 'triangle'
          ? 'triangle'
          : isShape && el.shapeKind === 'arrow_right'
          ? 'rightArrow'
          : isShape && el.shapeKind === 'star'
          ? 'star5'
          : isKpi || isShape || el.bg
          ? 'roundRect'
          : 'rect';

      const fillXml =
        isKpi || isShape || el.bg
          ? `<a:solidFill><a:srgbClr val="${normalizeHex6(el.bg, isKpi ? defaultAccentHex : defaultCardHex)}"/></a:solidFill>`
          : '<a:noFill/>';
      const lnXml = el.borderColor
        ? `<a:ln w="${Math.max(12700, (el.borderWidth || 1) * 12700)}"><a:solidFill><a:srgbClr val="${normalizeHex6(el.borderColor, 'CBD5E1')}"/></a:solidFill></a:ln>`
        : '<a:ln><a:noFill/></a:ln>';

      const txtColor = normalizeHex6(
        el.color,
        isKpi ? 'FFFFFF' : isHeading ? defaultHeadingHex : defaultTextHex
      );
      const basePt = el.fontSize ? Math.max(10, Math.round(el.fontSize * 0.78)) : isHeading ? 26 : isKpi ? 24 : 14;

      let bodyParagraphs = '';
      if (isKpi) {
        bodyParagraphs =
          makeParagraphsXml([el.content || '0'], {
            fontSizePt: Math.max(20, basePt),
            colorHex: txtColor,
            bold: true,
            align: el.align || 'center',
          }) +
          (el.subContent
            ? makeParagraphsXml([el.subContent], {
                fontSizePt: 11,
                colorHex: txtColor,
                bold: false,
                align: el.align || 'center',
              })
            : '');
      } else {
        const lines = (el.content || '').split('\n');
        bodyParagraphs = makeParagraphsXml(lines, {
          fontSizePt: basePt,
          colorHex: txtColor,
          bold: el.bold ?? isHeading,
          italic: el.italic,
          align: el.align || 'left',
          bullet: isBullets,
        });
      }

      shapesXml.push(
        `<p:sp><p:nvSpPr><p:cNvPr id="${spId}" name="Element ${spId}"/><p:cNvSpPr${!isShape && !isKpi ? ' txBox="1"' : ''}/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm${rotAttr}><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="${prstGeom}"><a:avLst/></a:prstGeom>${fillXml}${lnXml}</p:spPr><p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="68580" rIns="91440" bIns="68580" anchor="${isKpi || isShape ? 'ctr' : 't'}"/><a:lstStyle/>${bodyParagraphs}</p:txBody></p:sp>`
      );
    }

    // Optional speaker notes
    if (slide.speakerNotes && slide.speakerNotes.trim()) {
      const noteRelId = `rId${slideRelCounter++}`;
      slideRels.push(
        `<Relationship Id="${noteRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/notesSlide" Target="../notesSlides/notesSlide${slideNum}.xml"/>`
      );
      contentTypeOverrides.push(
        `<Override PartName="/ppt/notesSlides/notesSlide${slideNum}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`
      );
      zip.file(
        `ppt/notesSlides/notesSlide${slideNum}.xml`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:notes xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Notes"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${makeParagraphsXml(
          slide.speakerNotes.split('\n'),
          { fontSizePt: 12, colorHex: '334155' }
        )}</p:txBody></p:sp></p:spTree></p:cSld></p:notes>`
      );
      zip.file(
        `ppt/notesSlides/_rels/notesSlide${slideNum}.xml.rels`,
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slide" Target="../slides/slide${slideNum}.xml"/></Relationships>`
      );
    }

    const slideBgHex = normalizeHex6(slide.bgOverride || slide.bgGradient, defaultBgHex);
    const slideXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${slideBgHex}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapesXml.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;

    zip.file(`ppt/slides/slide${slideNum}.xml`, slideXml);
    zip.file(
      `ppt/slides/_rels/slide${slideNum}.xml.rels`,
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${slideRels.join('')}</Relationships>`
    );
  }

  const extraMediaDefaults = Array.from(mediaExts)
    .map((ext) => `<Default Extension="${ext}" ContentType="image/${ext}"/>`)
    .join('');

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${extraMediaDefaults}${contentTypeOverrides.join('')}</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/></Relationships>`
  );

  zip.file(
    'ppt/presentation.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${presSlideRefs.join('')}</p:sldIdLst><p:sldSz cx="${SLIDE_W}" cy="${SLIDE_H}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`
  );

  zip.file(
    'ppt/_rels/presentation.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${presRels.join('')}</Relationships>`
  );

  zip.file(
    'ppt/slideMasters/slideMaster1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldMaster xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`
  );

  zip.file(
    'ppt/slideMasters/_rels/slideMaster1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="../theme/theme1.xml"/></Relationships>`
  );

  zip.file(
    'ppt/slideLayouts/slideLayout1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sldLayout xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" type="blank"><p:cSld name="Blank"><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree></p:cSld></p:sldLayout>`
  );

  zip.file(
    'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`
  );

  zip.file(
    'ppt/theme/theme1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="${escapeXml(title || 'VinaSlide Theme')}"><a:themeElements><a:clrScheme name="VinaSlide"><a:dk1><a:srgbClr val="0F172A"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="334155"/></a:dk2><a:lt2><a:srgbClr val="F1F5F9"/></a:lt2><a:accent1><a:srgbClr val="${defaultAccentHex}"/></a:accent1><a:accent2><a:srgbClr val="0F766E"/></a:accent2><a:accent3><a:srgbClr val="2563EB"/></a:accent3><a:accent4><a:srgbClr val="7C3AED"/></a:accent4><a:accent5><a:srgbClr val="16A34A"/></a:accent5><a:accent6><a:srgbClr val="E11D48"/></a:accent6><a:hlink><a:srgbClr val="2563EB"/></a:hlink><a:folHlink><a:srgbClr val="7C3AED"/></a:folHlink></a:clrScheme><a:fontScheme name="VinaSlide"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="VinaSlide"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="9525"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
  );

  return zip.generateAsync({
    type: 'blob',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
}

export async function exportSlidesToPptx(
  title: string,
  payload: PptPayload,
  themeInfo?: PptxExportThemeInfo
): Promise<void> {
  const blob = await buildSlidesPptxBlob(title, payload, themeInfo);
  downloadBlob(blob, `${sanitizeFilename(title, 'VinaSlide')}.pptx`);
}

