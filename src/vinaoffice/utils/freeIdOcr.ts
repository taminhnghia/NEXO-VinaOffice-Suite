import jsQR from 'jsqr';

export interface FreeExtractedIdData {
  docKind: 'cccd' | 'gpkd';
  method: 'qr_free' | 'tesseract_free' | 'ai';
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
  rawText?: string;
}

function formatDdmmyyyy(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 8) {
    return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4, 8)}`;
  }
  return raw.trim();
}

/**
 * Standard Vietnamese Chip-Based CCCD QR format:
 * CCCD_12_DIGITS | OLD_CMND | FULL_NAME | DOB_DDMMYYYY | GENDER | RESIDENCE_ADDRESS | ISSUE_DATE_DDMMYYYY
 */
export function parseCccdQrPayload(raw: string): FreeExtractedIdData | null {
  const cleaned = raw.trim();
  if (!cleaned.includes('|')) return null;
  const parts = cleaned.split('|').map((s) => s.trim());
  if (parts.length < 6) return null;

  const idNumber = parts[0].replace(/\D/g, '');
  if (idNumber.length < 9) return null;

  const oldCmnd = parts[1] || '';
  const fullName = parts[2] || '';
  const dob = formatDdmmyyyy(parts[3] || '');
  const gender = parts[4] || '';
  const address = parts[5] || '';
  const issueDate = formatDdmmyyyy(parts[6] || '');

  return {
    docKind: 'cccd',
    method: 'qr_free',
    fullName,
    idNumber,
    dateOfBirthOrIssue: issueDate ? `${dob} (Cấp: ${issueDate})` : dob,
    issuePlace: [gender ? `Giới tính: ${gender}` : '', oldCmnd ? `CMND cũ: ${oldCmnd}` : '']
      .filter(Boolean)
      .join(' · '),
    address,
    companyName: '',
    taxId: '',
    representative: '',
    position: '',
    charterCapital: '',
    businessLines: '',
    summary: 'Đã đọc chính xác 100% từ mã QR CCCD gắn chip (0đ — xử lý trực tiếp trên máy).',
    rawText: cleaned,
  };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Không thể tải ảnh để xử lý.'));
    img.src = src;
  });
}

function enhanceContrastGrayscale(imageData: ImageData): ImageData {
  const d = imageData.data;
  for (let i = 0; i < d.length; i += 4) {
    const gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    const boosted = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 128));
    d[i] = boosted;
    d[i + 1] = boosted;
    d[i + 2] = boosted;
  }
  return imageData;
}

/**
 * Multi-region QR scanner tailored for Vietnamese CCCD photos (0đ, offline, instant).
 * Scans full frame + top-right quadrant + zoomed top-right crop + high-contrast pass.
 */
export async function scanQrFromImageDataUrl(dataUrl: string): Promise<string | null> {
  const img = await loadImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  if (!w || !h) return null;

  const regions: Array<{ sx: number; sy: number; sw: number; sh: number; scale: number; contrast: boolean }> = [
    // 1. Full image (scaled reasonably)
    { sx: 0, sy: 0, sw: w, sh: h, scale: Math.min(1, 1200 / Math.max(w, h)), contrast: false },
    // 2. Top-right quadrant (where CCCD chip QR sits)
    { sx: Math.floor(w * 0.5), sy: 0, sw: Math.ceil(w * 0.5), sh: Math.ceil(h * 0.55), scale: 1.4, contrast: false },
    // 3. Top-right tighter crop with high contrast
    { sx: Math.floor(w * 0.55), sy: 0, sw: Math.ceil(w * 0.45), sh: Math.ceil(h * 0.5), scale: 1.8, contrast: true },
    // 4. Full image high contrast
    { sx: 0, sy: 0, sw: w, sh: h, scale: Math.min(1, 1400 / Math.max(w, h)), contrast: true },
    // 5. Top-left quadrant (in case card photo is rotated 180 or cropped differently)
    { sx: 0, sy: 0, sw: Math.ceil(w * 0.5), sh: Math.ceil(h * 0.55), scale: 1.4, contrast: true },
  ];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  for (const r of regions) {
    const cw = Math.max(64, Math.min(1800, Math.round(r.sw * r.scale)));
    const ch = Math.max(64, Math.min(1800, Math.round(r.sh * r.scale)));
    canvas.width = cw;
    canvas.height = ch;
    ctx.clearRect(0, 0, cw, ch);
    ctx.drawImage(img, r.sx, r.sy, r.sw, r.sh, 0, 0, cw, ch);
    let imgData = ctx.getImageData(0, 0, cw, ch);
    if (r.contrast) {
      imgData = enhanceContrastGrayscale(imgData);
    }
    const decoded = jsQR(imgData.data, cw, ch, { inversionAttempts: 'attemptBoth' });
    if (decoded?.data) {
      return decoded.data.trim();
    }
  }
  return null;
}

export async function compressImageForUpload(dataUrl: string, maxSide = 1400, quality = 0.82): Promise<string> {
  const img = await loadImage(dataUrl);
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const ratio = Math.min(1, maxSide / Math.max(w, h));
  const cw = Math.max(1, Math.round(w * ratio));
  const ch = Math.max(1, Math.round(h * ratio));
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(img, 0, 0, cw, ch);
  return canvas.toDataURL('image/jpeg', quality);
}

function parseVietnameseOcrText(rawText: string, hintKind: 'auto' | 'cccd' | 'gpkd'): FreeExtractedIdData {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const full = lines.join('\n');

  const isGpkd =
    hintKind === 'gpkd' ||
    (hintKind === 'auto' &&
      /ĐĂNG KÝ DOANH NGHIỆP|MÃ SỐ DOANH NGHIỆP|VỐN ĐIỀU LỆ|CÔNG TY TNHH|CÔNG TY CỔ PHẦN/i.test(full));

  if (isGpkd) {
    const taxMatch =
      full.match(/(?:Mã số doanh nghiệp|Mã số thuế|MST)\s*[:.]?\s*([0-9][0-9\s-]{8,14})/i) ||
      full.match(/\b(0[1-9]\d{8}(?:-\d{3})?)\b/);
    const taxId = taxMatch ? taxMatch[1].replace(/\s+/g, '') : '';

    const companyLine =
      lines.find((l) => /^(?:CÔNG TY|DOANH NGHIỆP TƯ NHÂN|HỢP TÁC XÃ)/i.test(l)) ||
      (full.match(/(?:Tên công ty viết bằng tiếng Việt|Tên doanh nghiệp)\s*[:.]?\s*([^\n]+)/i)?.[1] ?? '');

    const addressMatch = full.match(/(?:Địa chỉ trụ sở chính|Trụ sở chính|Địa chỉ)\s*[:.]?\s*([^\n]+(?:\n[^\n]{4,60})?)/i);
    const repMatch = full.match(/(?:Người đại diện theo pháp luật|Họ và tên)\s*[:.]?\s*([^\n]+)/i);
    const capitalMatch = full.match(/(?:Vốn điều lệ)\s*[:.]?\s*([^\n]+)/i);
    const dateMatch = full.match(/\b(\d{2}\/\d{2}\/\d{4})\b/);

    return {
      docKind: 'gpkd',
      method: 'tesseract_free',
      fullName: '',
      idNumber: '',
      dateOfBirthOrIssue: dateMatch ? dateMatch[1] : '',
      issuePlace: '',
      address: addressMatch ? addressMatch[1].replace(/\n/g, ', ').trim() : '',
      companyName: companyLine.trim(),
      taxId,
      representative: repMatch ? repMatch[1].trim() : '',
      position: /Tổng Giám đốc/i.test(full) ? 'Tổng Giám đốc' : 'Giám đốc',
      charterCapital: capitalMatch ? capitalMatch[1].trim() : '',
      businessLines: '',
      summary: 'Đã trích xuất miễn phí 0đ bằng OCR cục bộ trên trình duyệt (Tesseract Tiếng Việt).',
      rawText: full,
    };
  }

  // CCCD / CMND parser
  const idMatch =
    full.match(/(?:Số\s*\/\s*No\.?|Số CCCD|No\.?)\s*[:.]?\s*(\d{12}|\d{9})/i) ||
    full.match(/\b(0\d{11})\b/) ||
    full.match(/\b(\d{12})\b/);
  const idNumber = idMatch ? idMatch[1] : '';

  const dates = full.match(/\b\d{2}\/\d{2}\/\d{4}\b/g) || [];
  const dob = dates[0] || '';

  // Find Full Name: either on same line after "Họ và tên" or the next uppercase Vietnamese line
  let fullName = '';
  for (let i = 0; i < lines.length; i++) {
    if (/Họ và tên|Full name/i.test(lines[i])) {
      const sameLine = lines[i].replace(/.*?(?:Họ và tên|Full name)\s*[:./]?\s*/i, '').trim();
      if (sameLine.length >= 4 && !/Full name/i.test(sameLine)) {
        fullName = sameLine;
        break;
      }
      if (lines[i + 1] && lines[i + 1].length >= 4) {
        fullName = lines[i + 1].trim();
        break;
      }
    }
  }
  if (!fullName) {
    // Fallback: look for an all-uppercase Vietnamese personal name line (2-5 words)
    const upperLine = lines.find(
      (l) =>
        /^[A-ZÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ\s]{6,40}$/.test(l) &&
        !/CỘNG HÒA|ĐỘC LẬP|CĂN CƯỚC|CÔNG DÂN|SOCIALIST|VIET NAM/i.test(l)
    );
    if (upperLine) fullName = upperLine;
  }

  const originMatch = full.match(/(?:Quê quán|Place of origin)\s*[:./]?\s*([^\n]+)/i);
  const residenceMatch = full.match(/(?:Nơi thường trú|Place of residence)\s*[:./]?\s*([^\n]+(?:\n[^\n]{4,55})?)/i);

  return {
    docKind: 'cccd',
    method: 'tesseract_free',
    fullName,
    idNumber,
    dateOfBirthOrIssue: dob,
    issuePlace: originMatch ? originMatch[1].trim() : '',
    address: residenceMatch ? residenceMatch[1].replace(/\n/g, ', ').trim() : '',
    companyName: '',
    taxId: '',
    representative: '',
    position: '',
    charterCapital: '',
    businessLines: '',
    summary: 'Đã trích xuất miễn phí 0đ bằng OCR cục bộ trên trình duyệt (Tesseract Tiếng Việt).',
    rawText: full,
  };
}

/**
 * 100% Free (0đ) On-Device CCCD / GPKD extractor:
 * Step 1: Try instant QR code decode on CCCD chip card (100% accuracy, ~60ms).
 * Step 2: Fallback to browser-local Tesseract.js Vietnamese OCR (0đ API cost, private on device).
 */
export async function extractIdDocumentFreeOnDevice(
  dataUrl: string,
  docKind: 'auto' | 'cccd' | 'gpkd',
  onStatus?: (message: string) => void
): Promise<FreeExtractedIdData> {
  if (docKind !== 'gpkd') {
    onStatus?.('Đang quét mã QR trên CCCD gắn chip (0đ — tức thì)...');
    try {
      const qrRaw = await scanQrFromImageDataUrl(dataUrl);
      if (qrRaw) {
        const parsedQr = parseCccdQrPayload(qrRaw);
        if (parsedQr) {
          return parsedQr;
        }
      }
    } catch {
      // Continue to local Tesseract OCR fallback
    }
  }

  onStatus?.('Không thấy mã QR rõ — đang chạy OCR tiếng Việt 0đ ngay trên trình duyệt...');
  const preparedUrl = await compressImageForUpload(dataUrl, 1600, 0.9);
  const Tesseract = await import('tesseract.js');
  const result = await Tesseract.recognize(preparedUrl, 'vie+eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onStatus?.(`Đang đọc chữ tiếng Việt tại máy (0đ): ${Math.round(m.progress * 100)}%`);
      } else if (m.status === 'loading language traineddata') {
        onStatus?.('Đang tải bộ từ điển OCR Tiếng Việt (chỉ tải 1 lần, miễn phí 0đ)...');
      }
    },
  });

  const text = (result.data?.text || '').trim();
  return parseVietnameseOcrText(text, docKind);
}
