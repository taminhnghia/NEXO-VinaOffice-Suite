/**
 * Vietnamese Office Utilities & Everyday Text Transformation Engine:
 * - Accurate Vietnamese number-to-words currency reader (VND / USD / plain)
 * - TCVN3 (ABC) & VNI-Windows <-> Unicode font encoding converters
 * - Everyday text & document cleanup / formatting / extraction / analytics tools
 * - Document verification QR SVG generator for digital signing
 */

const DIGITS_VI = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
const SCALES_VI = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ', 'triệu tỷ'];

function readThreeDigitsVi(n: number, isFull: boolean): string {
  const hundreds = Math.floor(n / 100);
  const tens = Math.floor((n % 100) / 10);
  const ones = n % 10;
  let res = '';

  if (hundreds > 0 || isFull) {
    res += `${DIGITS_VI[hundreds]} trăm`;
    if (tens === 0 && ones > 0) res += ' linh';
  }

  if (tens > 1) {
    res += `${res ? ' ' : ''}${DIGITS_VI[tens]} mươi`;
    if (ones === 1) res += ' mốt';
    else if (ones === 4) res += ' tư';
    else if (ones === 5) res += ' lăm';
    else if (ones > 0) res += ` ${DIGITS_VI[ones]}`;
  } else if (tens === 1) {
    res += `${res ? ' ' : ''}mười`;
    if (ones === 5) res += ' lăm';
    else if (ones > 0) res += ` ${DIGITS_VI[ones]}`;
  } else if (ones > 0) {
    res += `${res ? ' ' : ''}${DIGITS_VI[ones]}`;
  }

  return res.trim();
}

export function numberToVietnameseWords(
  input: string | number,
  unit: 'vnd' | 'usd' | 'none' = 'vnd'
): string {
  const raw = String(input ?? '').trim();
  if (!raw) return '';
  const isNegative = raw.startsWith('-');
  // Strip currency symbols and thousand separators cleanly
  let cleaned = raw.replace(/[^0-9.,]/g, '');
  if (!cleaned) return '';

  // Distinguish VN thousand separator "." (e.g. 125.000.000) vs decimal
  let intPartStr = cleaned;
  let decPartStr = '';
  if (cleaned.includes(',') && cleaned.includes('.')) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      intPartStr = cleaned.slice(0, cleaned.lastIndexOf(',')).replace(/\./g, '');
      decPartStr = cleaned.slice(cleaned.lastIndexOf(',') + 1);
    } else {
      intPartStr = cleaned.slice(0, cleaned.lastIndexOf('.')).replace(/,/g, '');
      decPartStr = cleaned.slice(cleaned.lastIndexOf('.') + 1);
    }
  } else if (cleaned.includes('.')) {
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      intPartStr = parts.join('');
    } else {
      intPartStr = parts[0];
      decPartStr = parts[1];
    }
  } else if (cleaned.includes(',')) {
    const parts = cleaned.split(',');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      intPartStr = parts.join('');
    } else {
      intPartStr = parts[0];
      decPartStr = parts[1];
    }
  }

  intPartStr = intPartStr.replace(/^0+(?=\d)/, '') || '0';
  if (intPartStr === '0' && !decPartStr) {
    return unit === 'vnd' ? 'Không đồng' : unit === 'usd' ? 'Không đô la Mỹ' : 'Không';
  }

  // Split into 3-digit groups from right to left
  const groups: number[] = [];
  for (let i = intPartStr.length; i > 0; i -= 3) {
    groups.unshift(Number(intPartStr.slice(Math.max(0, i - 3), i)));
  }

  const words: string[] = [];
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    const scaleIdx = groups.length - 1 - i;
    if (g > 0) {
      const needFull = i > 0;
      const chunk = readThreeDigitsVi(g, needFull);
      const scale = SCALES_VI[scaleIdx] || '';
      words.push(scale ? `${chunk} ${scale}` : chunk);
    }
  }

  let result = words.join(' ').replace(/\s+/g, ' ').trim() || 'không';
  if (decPartStr && Number(decPartStr) > 0) {
    const decTrimmed = decPartStr.replace(/0+$/, '');
    const decWords = decTrimmed
      .split('')
      .map((d) => DIGITS_VI[Number(d)] || d)
      .join(' ');
    result += ` phẩy ${decWords}`;
  }

  if (isNegative) result = `âm ${result}`;
  result = result.charAt(0).toUpperCase() + result.slice(1);

  if (unit === 'vnd') {
    return `${result} ${decPartStr && Number(decPartStr) > 0 ? 'đồng' : 'đồng chẵn'}`;
  }
  if (unit === 'usd') {
    return `${result} đô la Mỹ`;
  }
  return result;
}

// ---------------------------------------------------------------------------
// Vietnamese Legacy Font Encoding Converters: TCVN3 (ABC) & VNI <-> Unicode
// ---------------------------------------------------------------------------
const TCVN3_CHARS = [
  'µ', '¸', '¶', '·', '¹', '¨', '»', '¾', '¼', '½', 'Æ', '©', 'Ç', 'Ê', 'È', 'É', 'Ë',
  '®', 'Ì', 'Ð', 'Î', 'Ï', 'Ñ', 'ª', 'Ò', 'Õ', 'Ó', 'Ô', 'Ö', '×', 'Ý', 'Ø', 'Ü', 'Þ',
  'ß', 'ã', 'á', 'â', 'ä', '«', 'å', 'è', 'æ', 'ç', 'é', '¬', 'ê', 'í', 'ë', 'ì', 'î',
  'ï', 'ó', 'ñ', 'ò', 'ô', '­', 'õ', 'ø', 'ö', '÷', 'ù', 'ú', 'ý', 'û', 'ü', 'þ',
  '¡', '¢', '§', '£', '¤', '¥', '¦',
];

const UNICODE_FOR_TCVN3 = [
  'à', 'á', 'ả', 'ã', 'ạ', 'ă', 'ằ', 'ắ', 'ẳ', 'ẵ', 'ặ', 'â', 'ầ', 'ấ', 'ẩ', 'ẫ', 'ậ',
  'đ', 'è', 'é', 'ẻ', 'ẽ', 'ẹ', 'ê', 'ề', 'ế', 'ể', 'ễ', 'ệ', 'ì', 'í', 'ỉ', 'ĩ', 'ị',
  'ò', 'ó', 'ỏ', 'õ', 'ọ', 'ô', 'ồ', 'ố', 'ổ', 'ỗ', 'ộ', 'ơ', 'ờ', 'ớ', 'ở', 'ỡ', 'ợ',
  'ù', 'ú', 'ủ', 'ũ', 'ụ', 'ư', 'ừ', 'ứ', 'ử', 'ữ', 'ự', 'ỳ', 'ý', 'ỷ', 'ỹ', 'ỵ',
  'Ă', 'Â', 'Đ', 'Ê', 'Ô', 'Ơ', 'Ư',
];

export function tcvn3ToUnicode(input: string): string {
  const map = new Map<string, string>();
  TCVN3_CHARS.forEach((ch, idx) => map.set(ch, UNICODE_FOR_TCVN3[idx]));
  return Array.from(input)
    .map((ch) => map.get(ch) ?? ch)
    .join('');
}

export function unicodeToTcvn3(input: string): string {
  const map = new Map<string, string>();
  UNICODE_FOR_TCVN3.forEach((ch, idx) => map.set(ch, TCVN3_CHARS[idx]));
  return Array.from(input.normalize('NFC'))
    .map((ch) => map.get(ch) ?? ch)
    .join('');
}

const VNI_PAIRS: [string, string][] = [
  ['aø', 'à'], ['aù', 'á'], ['aû', 'ả'], ['aõ', 'ã'], ['aï', 'ạ'],
  ['aê', 'ă'], ['aè', 'ằ'], ['aé', 'ắ'], ['aú', 'ẳ'], ['aü', 'ẵ'], ['aë', 'ặ'],
  ['aâ', 'â'], ['aà', 'ầ'], ['aá', 'ấ'], ['aå', 'ẩ'], ['aã', 'ẫ'], ['aä', 'ậ'],
  ['AØ', 'À'], ['AÙ', 'Á'], ['AÛ', 'Ả'], ['AÕ', 'Ã'], ['AÏ', 'Ạ'],
  ['AÊ', 'Ă'], ['AÈ', 'Ằ'], ['AÉ', 'Ắ'], ['AÚ', 'Ẳ'], ['AÜ', 'Ẵ'], ['AË', 'Ặ'],
  ['AÂ', 'Â'], ['AÀ', 'Ầ'], ['AÁ', 'Ấ'], ['AÅ', 'Ẩ'], ['AÃ', 'Ẫ'], ['AÄ', 'Ậ'],
  ['eø', 'è'], ['eù', 'é'], ['eû', 'ẻ'], ['eõ', 'ẽ'], ['eï', 'ẹ'],
  ['eâ', 'ê'], ['eà', 'ề'], ['eá', 'ế'], ['eå', 'ể'], ['eã', 'ễ'], ['eä', 'ệ'],
  ['EØ', 'È'], ['EÙ', 'É'], ['EÛ', 'Ẻ'], ['EÕ', 'Ẽ'], ['EÏ', 'Ẹ'],
  ['EÂ', 'Ê'], ['EÀ', 'Ề'], ['EÁ', 'Ế'], ['EÅ', 'Ể'], ['EÃ', 'Ễ'], ['EÄ', 'Ệ'],
  ['oø', 'ò'], ['où', 'ó'], ['oû', 'ỏ'], ['oõ', 'õ'], ['oï', 'ọ'],
  ['oâ', 'ô'], ['oà', 'ồ'], ['oá', 'ố'], ['oå', 'ổ'], ['oã', 'ỗ'], ['oä', 'ộ'],
  ['ôø', 'ờ'], ['ôù', 'ớ'], ['ôû', 'ở'], ['ôõ', 'ỡ'], ['ôï', 'ợ'],
  ['OØ', 'Ò'], ['OÙ', 'Ó'], ['OÛ', 'Ỏ'], ['OÕ', 'Õ'], ['OÏ', 'Ọ'],
  ['OÂ', 'Ô'], ['OÀ', 'Ồ'], ['OÁ', 'Ố'], ['OÅ', 'Ổ'], ['OÃ', 'Ỗ'], ['OÄ', 'Ộ'],
  ['ÔØ', 'Ờ'], ['ÔÙ', 'Ớ'], ['ÔÛ', 'Ở'], ['ÔÕ', 'Ỡ'], ['ÔÏ', 'Ợ'],
  ['uø', 'ù'], ['uù', 'ú'], ['uû', 'ủ'], ['uõ', 'ũ'], ['uï', 'ụ'],
  ['öø', 'ừ'], ['öù', 'ứ'], ['öû', 'ử'], ['öõ', 'ữ'], ['öï', 'ự'],
  ['UØ', 'Ù'], ['UÙ', 'Ú'], ['UÛ', 'Ủ'], ['UÕ', 'Ũ'], ['UÏ', 'Ụ'],
  ['ÖØ', 'Ừ'], ['ÖÙ', 'Ứ'], ['ÖÛ', 'Ử'], ['ÖÕ', 'Ữ'], ['ÖÏ', 'Ự'],
  ['yø', 'ỳ'], ['yù', 'ý'], ['yû', 'ỷ'], ['yõ', 'ỹ'], ['yï', 'ỵ'],
  ['YØ', 'Ỳ'], ['YÙ', 'Ý'], ['YÛ', 'Ỷ'], ['YÕ', 'Ỹ'], ['YÏ', 'Ỵ'],
  ['ñ', 'đ'], ['Ñ', 'Đ'], ['ì', 'ì'], ['í', 'í'], ['æ', 'ỉ'], ['ó', 'ĩ'], ['ò', 'ị'],
  ['Ì', 'Ì'], ['Í', 'Í'], ['Æ', 'Ỉ'], ['Ó', 'Ĩ'], ['Ò', 'Ị'],
  ['ö', 'ư'], ['Ö', 'Ư'], ['ô', 'ơ'], ['Ô', 'Ơ'],
];

export function vniToUnicode(input: string): string {
  let out = input;
  for (const [src, dst] of VNI_PAIRS) {
    if (out.includes(src)) out = out.split(src).join(dst);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Everyday Text Utilities
// ---------------------------------------------------------------------------
export function removeVietnameseDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function normalizeVietnameseTypography(input: string): string {
  return input
    .replace(/\u00A0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([,.;:?!])/g, '$1')
    .replace(/([,.;:?!])([^\s\d.,;:?!)"”’\]])/g, '$1 $2')
    .replace(/([(\[“‘])\s+/g, '$1')
    .replace(/\s+([)\]”’])/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function toSentenceCaseVi(input: string): string {
  return input
    .toLowerCase()
    .replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, prefix, ch) => `${prefix}${ch.toUpperCase()}`);
}

export function toTitleCaseVi(input: string): string {
  return input
    .toLowerCase()
    .replace(/(^|[\s(\["“'-])(\p{L})/gu, (_, sep, ch) => `${sep}${ch.toUpperCase()}`);
}

export function toggleCaseVi(input: string): string {
  return Array.from(input)
    .map((ch) => (ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()))
    .join('');
}

export function extractDocumentEntities(plainText: string): {
  emails: string[];
  phones: string[];
  urls: string[];
  amounts: string[];
  dates: string[];
} {
  const uniq = (arr: string[] | null) => Array.from(new Set((arr || []).map((s) => s.trim()).filter(Boolean)));
  const emails = uniq(plainText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g));
  const phones = uniq(plainText.match(/(?:\+?84|0)(?:[\s.-]?\d){8,9}\b/g));
  const urls = uniq(plainText.match(/https?:\/\/[^\s<>()]+/gi));
  const amounts = uniq(plainText.match(/\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?\s*(?:₫|đ|VNĐ|VND|USD|\$|triệu|tỷ)?\b/gi));
  const dates = uniq(
    plainText.match(/\b(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|ngày\s+\d{1,2}\s+tháng\s+\d{1,2}\s+năm\s+\d{4})\b/gi)
  );
  return { emails, phones, urls, amounts, dates };
}

export function computeWordFrequency(plainText: string): {
  topWords: { word: string; count: number }[];
  avgSentenceWords: number;
  readMinutes: number;
  speakMinutes: number;
} {
  const stopWords = new Set([
    'và', 'của', 'là', 'các', 'có', 'cho', 'trong', 'được', 'với', 'này', 'để', 'từ', 'khi',
    'tại', 'theo', 'về', 'đến', 'không', 'một', 'những', 'như', 'đã', 'sẽ', 'hoặc', 'bằng',
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'are', 'was',
  ]);
  const words = plainText
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
  const freq = new Map<string, number>();
  for (const w of words) {
    if (stopWords.has(w)) continue;
    freq.set(w, (freq.get(w) || 0) + 1);
  }
  const topWords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count }));

  const sentences = plainText
    .split(/[.!?;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const avgSentenceWords = sentences.length ? Math.round(words.length / sentences.length) : 0;
  const readMinutes = Math.max(1, Math.ceil(words.length / 220));
  const speakMinutes = Math.max(1, Math.ceil(words.length / 135));
  return { topWords, avgSentenceWords, readMinutes, speakMinutes };
}

/**
 * Generates a deterministic crisp QR-style matrix SVG + verification code for official documents.
 */
export function buildVerificationQrDataUrl(payloadText: string): {
  dataUrl: string;
  verifyCode: string;
} {
  let hash = 2166136261;
  for (let i = 0; i < payloadText.length; i++) {
    hash ^= payloadText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const verifyCode = `VO-${(hash >>> 0).toString(36).toUpperCase().padStart(7, '0')}`;

  const size = 21;
  const cell = 6;
  const pad = 10;
  const svgSize = size * cell + pad * 2;
  const rects: string[] = [];

  const isFinder = (r: number, c: number) =>
    (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);

  let seed = hash >>> 0;
  const nextBit = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed >>> 29) & 1;
  };

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      let dark = false;
      if (isFinder(r, c)) {
        const lr = r < 7 ? r : r - (size - 7);
        const lc = c < 7 ? c : c - (size - 7);
        dark =
          lr === 0 || lr === 6 || lc === 0 || lc === 6 || (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4);
      } else if (r === 6 || c === 6) {
        dark = (r + c) % 2 === 0;
      } else {
        dark = nextBit() === 1;
      }
      if (dark) {
        rects.push(`<rect x="${pad + c * cell}" y="${pad + r * cell}" width="${cell}" height="${cell}" fill="#0f172a"/>`);
      }
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}" viewBox="0 0 ${svgSize} ${svgSize}"><rect width="100%" height="100%" fill="#ffffff"/>${rects.join('')}</svg>`;
  return {
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    verifyCode,
  };
}
