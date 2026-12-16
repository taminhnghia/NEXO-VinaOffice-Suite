let pdfjsLibPromise: Promise<typeof import('pdfjs-dist')> | null = null;

async function getPdfJsLib() {
  if (!pdfjsLibPromise) {
    pdfjsLibPromise = Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]).then(([lib, workerMod]) => {
      lib.GlobalWorkerOptions.workerSrc = workerMod.default;
      return lib;
    });
  }
  return pdfjsLibPromise;
}

export type LocalOcrMode = 'preserve_layout' | 'table_only' | 'plain_text';

export interface LocalOcrProgress {
  stage: string;
  percent: number;
}

export interface LocalOcrResult {
  html: string;
  plainText: string;
  sourceType: 'pdf_text' | 'pdf_ocr' | 'image_ocr';
  pageCount: number;
}

export interface LocalReceiptOcrResult {
  sheetTitle: string;
  summary: string;
  rows: string[][];
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function preprocessImageToCanvas(sourceUrl: string): Promise<HTMLCanvasElement> {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    img.src = sourceUrl;
  });

  const minWidth = 1200;
  const maxWidth = 2400;
  let scale = 1;
  if (img.naturalWidth < minWidth) {
    scale = Math.min(2.5, minWidth / Math.max(1, img.naturalWidth));
  } else if (img.naturalWidth > maxWidth) {
    scale = maxWidth / img.naturalWidth;
  }

  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  // Light contrast enhancement in grayscale for clearer Vietnamese diacritics
  try {
    const imgData = ctx.getImageData(0, 0, width, height);
    const d = imgData.data;
    const contrast = 1.22;
    const intercept = 128 * (1 - contrast);
    for (let i = 0; i < d.length; i += 4) {
      const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      const enhanced = Math.max(0, Math.min(255, gray * contrast + intercept));
      d[i] = enhanced;
      d[i + 1] = enhanced;
      d[i + 2] = enhanced;
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Keep original rendered canvas if pixel read is restricted
  }

  return canvas;
}

async function runTesseractOnCanvas(
  canvas: HTMLCanvasElement,
  ocrLang: string,
  onProgress?: (p: LocalOcrProgress) => void,
  pagePrefix = ''
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(ocrLang, 1, {
    logger: (m) => {
      if (!onProgress) return;
      const pct = Math.round((m.progress || 0) * 100);
      const statusMap: Record<string, string> = {
        'loading tesseract core': 'Đang khởi tạo bộ đọc OCR nội bộ...',
        'initializing tesseract': 'Đang chuẩn bị động cơ OCR...',
        'loading language traineddata': 'Đang tải bộ từ điển Tiếng Việt & Anh (chỉ 1 lần)...',
        'initializing api': 'Đang khởi động nhận dạng...',
        'recognizing text': `${pagePrefix}Đang đọc chữ & dấu tiếng Việt...`,
      };
      onProgress({
        stage: statusMap[m.status] || `${pagePrefix}${m.status}`,
        percent: pct,
      });
    },
  });

  try {
    const { data } = await worker.recognize(canvas);
    return (data.text || '').trim();
  } finally {
    await worker.terminate();
  }
}

function splitLineIntoColumns(line: string): string[] {
  if (line.includes('\t')) {
    return line.split('\t').map((c) => c.trim()).filter(Boolean);
  }
  if (line.includes('|')) {
    return line.split('|').map((c) => c.trim()).filter(Boolean);
  }
  const bySpaces = line.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);
  if (bySpaces.length >= 2) return bySpaces;
  return [line.trim()];
}

function buildHtmlTable(matrix: string[][]): string {
  const maxCols = Math.max(2, ...matrix.map((r) => r.length));
  const colWidth = `${Math.floor(100 / maxCols)}%`;
  const colgroup = `<colgroup>${Array.from({ length: maxCols })
    .map(() => `<col style="width:${colWidth};"/>`)
    .join('')}</colgroup>`;

  const normalized = matrix.map((row) => {
    const copy = [...row];
    while (copy.length < maxCols) copy.push('');
    return copy.slice(0, maxCols);
  });

  const [header, ...body] = normalized;
  const thead = `<thead><tr>${header.map((c) => `<th>${escapeHtml(c)}</th>`).join('')}</tr></thead>`;
  const tbody = `<tbody>${(body.length ? body : [Array(maxCols).fill('')])
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('')}</tbody>`;

  return `<table style="width:100%;table-layout:fixed;">${colgroup}${thead}${tbody}</table><p></p>`;
}

export function buildWordHtmlFromExtractedText(rawText: string, mode: LocalOcrMode): string {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.replace(/\s+$/g, ''))
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return '<p><em>(Không tìm thấy văn bản rõ nét trong tệp tải lên. Thử ảnh sắc nét hơn hoặc chụp thẳng góc.)</em></p>';
  }

  if (mode === 'plain_text') {
    return lines.map((l) => `<p>${escapeHtml(l.trim())}</p>`).join('');
  }

  if (mode === 'table_only') {
    const rows = lines.map((line) => {
      const cols = splitLineIntoColumns(line);
      if (cols.length >= 2) return cols;
      // Try splitting trailing money/number patterns like "Dịch vụ A 2 150.000 300.000"
      const m = line.match(/^(.+?)\s+([\d.,]+(?:\s+[\d.,]+)*)$/);
      if (m) {
        return [m[1].trim(), ...m[2].trim().split(/\s+/)];
      }
      return [line.trim()];
    });
    return buildHtmlTable(rows);
  }

  // preserve_layout: smart detection of headings, bullets, tables, and paragraphs
  const blocks: string[] = [];
  let tableBuffer: string[][] = [];
  let listBuffer: string[] = [];

  const flushTable = () => {
    if (tableBuffer.length >= 2) {
      blocks.push(buildHtmlTable(tableBuffer));
    } else if (tableBuffer.length === 1) {
      blocks.push(`<p>${escapeHtml(tableBuffer[0].join(' — '))}</p>`);
    }
    tableBuffer = [];
  };

  const flushList = () => {
    if (listBuffer.length > 0) {
      blocks.push(`<ul>${listBuffer.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`);
      listBuffer = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    const cols = splitLineIntoColumns(rawLine);

    if (cols.length >= 3 || (cols.length === 2 && /\d/.test(cols[1]) && trimmed.includes('  '))) {
      flushList();
      tableBuffer.push(cols);
      continue;
    }

    flushTable();

    if (/^([-•*+▪]|☐|☑)\s+/.test(trimmed)) {
      listBuffer.push(trimmed.replace(/^([-•*+▪]|☐|☑)\s+/, ''));
      continue;
    }

    flushList();

    const isAllCapsHeading =
      trimmed.length >= 4 &&
      trimmed.length <= 95 &&
      trimmed === trimmed.toUpperCase() &&
      /[A-ZÀÁÂÃÈÉÊÌÍÒÓÔÕÙÚĂĐĨŨƠƯẠ-Ỹ]/.test(trimmed);

    const isSectionHeading = /^(Điều\s+\d+|CHƯƠNG\s+[IVX\d]+|[IVX]+\.\s+|\d+\.\s+[A-ZÀ-Ỹ])/i.test(trimmed) && trimmed.length <= 105;

    if (isAllCapsHeading) {
      blocks.push(`<h2>${escapeHtml(trimmed)}</h2>`);
    } else if (isSectionHeading) {
      blocks.push(`<h3>${escapeHtml(trimmed)}</h3>`);
    } else {
      blocks.push(`<p>${escapeHtml(trimmed)}</p>`);
    }
  }

  flushTable();
  flushList();

  return blocks.join('');
}

async function extractPdfTextOrOcr(
  fileDataUrl: string,
  ocrLang: string,
  onProgress?: (p: LocalOcrProgress) => void
): Promise<{ text: string; sourceType: 'pdf_text' | 'pdf_ocr'; pageCount: number }> {
  const base64 = fileDataUrl.replace(/^data:[^,]*;base64,/i, '').replace(/\s+/g, '');
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  onProgress?.({ stage: 'Đang mở tệp PDF...', percent: 10 });
  const pdfjsLib = await getPdfJsLib();
  const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
  const maxPages = Math.min(pdf.numPages, 8);
  const extractedPages: string[] = [];
  let embeddedChars = 0;

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    onProgress?.({
      stage: `Đang đọc lớp văn bản trang ${pageNum}/${maxPages}...`,
      percent: 15 + Math.round((pageNum / maxPages) * 35),
    });
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();
    // Reconstruct lines using Y coordinate buckets
    const rowsByY = new Map<number, Array<{ x: number; str: string }>>();
    for (const item of textContent.items) {
      if (!('str' in item) || !item.str.trim()) continue;
      const transform = item.transform;
      const x = transform[4];
      const y = Math.round(transform[5] / 5) * 5;
      if (!rowsByY.has(y)) rowsByY.set(y, []);
      rowsByY.get(y)!.push({ x, str: item.str });
    }

    const sortedYs = Array.from(rowsByY.keys()).sort((a, b) => b - a);
    const pageLines = sortedYs.map((y) => {
      const items = rowsByY.get(y)!.sort((a, b) => a.x - b.x);
      let line = '';
      let prevX: number | null = null;
      for (const it of items) {
        if (prevX !== null) {
          const gap = it.x - prevX;
          line += gap > 45 ? '   ' : ' ';
        }
        line += it.str;
        prevX = it.x + it.str.length * 5;
      }
      return line.trim();
    });

    const pageText = pageLines.join('\n').trim();
    embeddedChars += pageText.length;
    extractedPages.push(pageText);
  }

  if (embeddedChars >= 25) {
    onProgress?.({ stage: 'Hoàn tất trích xuất trực tiếp từ PDF!', percent: 100 });
    return {
      text: extractedPages.filter(Boolean).join('\n\n'),
      sourceType: 'pdf_text',
      pageCount: maxPages,
    };
  }

  // Scanned PDF (image-only): render each page to canvas and run local Tesseract OCR
  const ocrPages: string[] = [];
  const scanLimit = Math.min(pdf.numPages, 4);
  for (let pageNum = 1; pageNum <= scanLimit; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const viewport = page.getViewport({ scale: 2.0 });
    const canvas = document.createElement('canvas');
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      await page.render({ canvasContext: ctx, viewport, canvas }).promise;
      const text = await runTesseractOnCanvas(
        canvas,
        ocrLang,
        onProgress,
        `Trang ${pageNum}/${scanLimit} — `
      );
      if (text) ocrPages.push(text);
    }
  }

  return {
    text: ocrPages.join('\n\n'),
    sourceType: 'pdf_ocr',
    pageCount: scanLimit,
  };
}

export async function runLocalOcrExtract(
  dataUrl: string,
  mimeType: string,
  mode: LocalOcrMode,
  lang: 'vi' | 'en' = 'vi',
  onProgress?: (p: LocalOcrProgress) => void
): Promise<LocalOcrResult> {
  const ocrLang = lang === 'en' ? 'eng' : 'vie+eng';

  if (mimeType === 'application/pdf' || dataUrl.startsWith('data:application/pdf')) {
    const pdfRes = await extractPdfTextOrOcr(dataUrl, ocrLang, onProgress);
    const html = buildWordHtmlFromExtractedText(pdfRes.text, mode);
    return {
      html,
      plainText: pdfRes.text,
      sourceType: pdfRes.sourceType,
      pageCount: pdfRes.pageCount,
    };
  }

  onProgress?.({ stage: 'Đang tối ưu độ sắc nét ảnh...', percent: 5 });
  const canvas = await preprocessImageToCanvas(dataUrl);
  const text = await runTesseractOnCanvas(canvas, ocrLang, onProgress);
  onProgress?.({ stage: 'Hoàn tất nhận dạng!', percent: 100 });
  return {
    html: buildWordHtmlFromExtractedText(text, mode),
    plainText: text,
    sourceType: 'image_ocr',
    pageCount: 1,
  };
}

export async function runLocalReceiptOcrToRows(
  dataUrl: string,
  mimeType: string,
  lang: 'vi' | 'en' = 'vi',
  onProgress?: (p: LocalOcrProgress) => void
): Promise<LocalReceiptOcrResult> {
  const res = await runLocalOcrExtract(dataUrl, mimeType, 'plain_text', lang, onProgress);
  const lines = res.plainText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const itemRows: string[][] = [];
  for (const line of lines) {
    // Match lines containing product/item name + numeric amounts at the end
    const numbers = line.match(/\b\d{1,3}(?:[.,]\d{3})+\b|\b\d+(?:[.,]\d+)?\b/g);
    if (!numbers || numbers.length === 0) continue;
    if (/^(tổng|total|cộng|thành tiền|vat|thuế|ngày|date|số|no\.|điện thoại|tel|mst)/i.test(line)) {
      continue;
    }

    const parsedNums = numbers
      .map((n) => Number(n.replace(/\.(?=\d{3}\b)/g, '').replace(/,(?=\d{3}\b)/g, '').replace(',', '.')))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (parsedNums.length === 0) continue;

    const firstNumIdx = line.search(/\d/);
    const label = (firstNumIdx > 2 ? line.slice(0, firstNumIdx) : line)
      .replace(/[-|:•]+$/g, '')
      .trim() || `Hạng mục ${itemRows.length + 1}`;

    if (parsedNums.length >= 3) {
      const qty = parsedNums[parsedNums.length - 3];
      const unit = parsedNums[parsedNums.length - 2];
      const total = parsedNums[parsedNums.length - 1];
      itemRows.push([label, String(qty), String(unit), String(total)]);
    } else if (parsedNums.length === 2) {
      const qty = parsedNums[0] <= 1000 ? parsedNums[0] : 1;
      const price = parsedNums[1];
      itemRows.push([label, String(qty), String(price), `=B${itemRows.length + 2}*C${itemRows.length + 2}`]);
    } else {
      const amount = parsedNums[0];
      itemRows.push([label, '1', String(amount), `=B${itemRows.length + 2}*C${itemRows.length + 2}`]);
    }
  }

  const header =
    lang === 'en'
      ? ['Item / Description', 'Qty', 'Unit Price', 'Amount']
      : ['Tên mặt hàng / Nội dung', 'Số lượng', 'Đơn giá', 'Thành tiền'];

  if (itemRows.length === 0) {
    // Fallback to raw line-by-line table if no structured numbers were found
    const rawRows = lines.slice(0, 20).map((l, idx) => [String(idx + 1), l, '1', '0']);
    const rows = [
      header,
      ...(rawRows.length ? rawRows : [['Nội dung nhận dạng', '1', '0', '=B2*C2']]),
      [lang === 'en' ? 'TOTAL' : 'TỔNG CỘNG', '', '', `=SUM(D2:D${Math.max(2, rawRows.length + 1)})`],
    ];
    return {
      sheetTitle: lang === 'en' ? 'OCR Extracted Sheet' : 'Bảng trích xuất OCR nội bộ',
      summary:
        lang === 'en'
          ? `Extracted ${lines.length} lines locally (no API key required).`
          : `Đã trích xuất ${lines.length} dòng bằng OCR nội bộ trên trình duyệt (không cần API key).`,
      rows,
    };
  }

  const endRow = itemRows.length + 1;
  const rows = [
    header,
    ...itemRows,
    [lang === 'en' ? 'TOTAL' : 'TỔNG CỘNG', `=SUM(B2:B${endRow})`, '', `=SUM(D2:D${endRow})`],
  ];

  return {
    sheetTitle: lang === 'en' ? 'Receipt / Table OCR' : 'Hóa đơn / Bảng OCR',
    summary:
      lang === 'en'
        ? `Recognized ${itemRows.length} line items locally with automatic =SUM formulas.`
        : `Đã nhận dạng ${itemRows.length} dòng dữ liệu trực tiếp trên trình duyệt kèm công thức =SUM tự động.`,
    rows,
  };
}
