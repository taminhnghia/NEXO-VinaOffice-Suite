import type { CaseTransformMode, CharsetMode } from './types';

// ── TCVN3 (ABC) Bidirectional Mapping ────────────────────────────────────────
// Standard 1-byte TCVN3 character table (.VnTime / .VnArial)
const UNICODE_TO_TCVN3: Record<string, string> = {
  // Lowercase a, ă, â
  'à': '\u00B5', 'á': '\u00B8', 'ả': '\u00B6', 'ã': '\u00B7', 'ạ': '\u00B9',
  'ă': '\u00A8', 'ằ': '\u00BB', 'ắ': '\u00BE', 'ẳ': '\u00BC', 'ẵ': '\u00BD', 'ặ': '\u00C6',
  'â': '\u00A9', 'ầ': '\u00C7', 'ấ': '\u00CA', 'ẩ': '\u00C8', 'ẫ': '\u00C9', 'ậ': '\u00CB',
  // Lowercase đ
  'đ': '\u00AE',
  // Lowercase e, ê
  'è': '\u00CC', 'é': '\u00D0', 'ẻ': '\u00CE', 'ẽ': '\u00CF', 'ẹ': '\u00D1',
  'ê': '\u00AA', 'ề': '\u00D2', 'ế': '\u00D5', 'ể': '\u00D3', 'ễ': '\u00D4', 'ệ': '\u00D6',
  // Lowercase i
  'ì': '\u00D7', 'í': '\u00DD', 'ỉ': '\u00D8', 'ĩ': '\u00DC', 'ị': '\u00DE',
  // Lowercase o, ô, ơ
  'ò': '\u00DF', 'ó': '\u00E3', 'ỏ': '\u00E1', 'õ': '\u00E2', 'ọ': '\u00E4',
  'ô': '\u00AB', 'ồ': '\u00E5', 'ố': '\u00E8', 'ổ': '\u00E6', 'ỗ': '\u00E7', 'ộ': '\u00E9',
  'ơ': '\u00AC', 'ờ': '\u00EA', 'ớ': '\u00ED', 'ở': '\u00EB', 'ỡ': '\u00EC', 'ợ': '\u00EE',
  // Lowercase u, ư
  'ù': '\u00EF', 'ú': '\u00F3', 'ủ': '\u00F1', 'ũ': '\u00F2', 'ụ': '\u00F4',
  'ư': '\u00AD', 'ừ': '\u00F5', 'ứ': '\u00F8', 'ử': '\u00F6', 'ữ': '\u00F7', 'ự': '\u00F9',
  // Lowercase y
  'ỳ': '\u00FA', 'ý': '\u00FD', 'ỷ': '\u00FB', 'ỹ': '\u00FC', 'ỵ': '\u00FE',

  // Uppercase base vowels with diacritics (native TCVN3 slots)
  'Ă': '\u00A1',
  'Â': '\u00A2',
  'Ê': '\u00A3',
  'Ô': '\u00A4',
  'Ơ': '\u00A5',
  'Ư': '\u00A6',
  'Đ': '\u00A7',

  // Uppercase toned vowels fallback to standard TCVN3 lowercase slots (1-byte TCVN3 spec)
  'À': '\u00B5', 'Á': '\u00B8', 'Ả': '\u00B6', 'Ã': '\u00B7', 'Ạ': '\u00B9',
  'Ằ': '\u00BB', 'Ắ': '\u00BE', 'Ẳ': '\u00BC', 'Ẵ': '\u00BD', 'Ặ': '\u00C6',
  'Ầ': '\u00C7', 'Ấ': '\u00CA', 'Ẩ': '\u00C8', 'Ẫ': '\u00C9', 'Ậ': '\u00CB',
  'È': '\u00CC', 'É': '\u00D0', 'Ẻ': '\u00CE', 'Ẽ': '\u00CF', 'Ẹ': '\u00D1',
  'Ề': '\u00D2', 'Ế': '\u00D5', 'Ể': '\u00D3', 'Ễ': '\u00D4', 'Ệ': '\u00D6',
  'Ì': '\u00D7', 'Í': '\u00DD', 'Ỉ': '\u00D8', 'Ĩ': '\u00DC', 'Ị': '\u00DE',
  'Ò': '\u00DF', 'Ó': '\u00E3', 'Ỏ': '\u00E1', 'Õ': '\u00E2', 'Ọ': '\u00E4',
  'Ồ': '\u00E5', 'Ố': '\u00E8', 'Ổ': '\u00E6', 'Ỗ': '\u00E7', 'Ộ': '\u00E9',
  'Ờ': '\u00EA', 'Ớ': '\u00ED', 'Ở': '\u00EB', 'Ỡ': '\u00EC', 'Ợ': '\u00EE',
  'Ù': '\u00EF', 'Ú': '\u00F3', 'Ủ': '\u00F1', 'Ũ': '\u00F2', 'Ụ': '\u00F4',
  'Ừ': '\u00F5', 'Ứ': '\u00F8', 'Ử': '\u00F6', 'Ữ': '\u00F7', 'Ự': '\u00F9',
  'Ỳ': '\u00FA', 'Ý': '\u00FD', 'Ỷ': '\u00FB', 'Ỹ': '\u00FC', 'Ỵ': '\u00FE',
};

const TCVN3_TO_UNICODE: Record<string, string> = {};
for (const [uni, tcvn] of Object.entries(UNICODE_TO_TCVN3)) {
  if (!TCVN3_TO_UNICODE[tcvn]) {
    TCVN3_TO_UNICODE[tcvn] = uni;
  }
}

// ── VNI Windows Bidirectional Mapping ────────────────────────────────────────
const UNICODE_TO_VNI: Record<string, string> = {
  // Lowercase a, ă, â
  'á': 'a\u00F9', 'à': 'a\u00F8', 'ả': 'a\u00FB', 'ã': 'a\u00F5', 'ạ': 'a\u00EF',
  'â': 'a\u00E2', 'ấ': 'a\u00E1', 'ầ': 'a\u00E0', 'ẩ': 'a\u00E5', 'ẫ': 'a\u00E3', 'ậ': 'a\u00E4',
  'ă': 'a\u00EA', 'ắ': 'a\u00E9', 'ằ': 'a\u00E8', 'ẳ': 'a\u00FA', 'ẵ': 'a\u00FC', 'ặ': 'a\u00EB',
  // Uppercase A, Ă, Â
  'Á': 'A\u00D9', 'À': 'A\u00D8', 'Ả': 'A\u00DB', 'Ã': 'A\u00D5', 'Ạ': 'A\u00CF',
  'Â': 'A\u00C2', 'Ấ': 'A\u00C1', 'Ầ': 'A\u00C0', 'Ẩ': 'A\u00C5', 'Ẫ': 'A\u00C3', 'Ậ': 'A\u00C4',
  'Ă': 'A\u00CA', 'Ắ': 'A\u00C9', 'Ằ': 'A\u00C8', 'Ẳ': 'A\u00DA', 'Ẵ': 'A\u00DC', 'Ặ': 'A\u00CB',
  // d / đ
  'đ': '\u00F1', 'Đ': '\u00D1',
  // Lowercase e, ê
  'é': 'e\u00F9', 'è': 'e\u00F8', 'ẻ': 'e\u00FB', 'ẽ': 'e\u00F5', 'ẹ': 'e\u00EF',
  'ê': 'e\u00E2', 'ế': 'e\u00E1', 'ề': 'e\u00E0', 'ể': 'e\u00E5', 'ễ': 'e\u00E3', 'ệ': 'e\u00E4',
  // Uppercase E, Ê
  'É': 'E\u00D9', 'È': 'E\u00D8', 'Ẻ': 'E\u00DB', 'Ẽ': 'E\u00D5', 'Ẹ': 'E\u00CF',
  'Ê': 'E\u00C2', 'Ế': 'E\u00C1', 'Ề': 'E\u00C0', 'Ể': 'E\u00C5', 'Ễ': 'E\u00C3', 'Ệ': 'E\u00C4',
  // i / I
  'í': '\u00ED', 'ì': '\u00EC', 'ỉ': '\u00E6', 'ĩ': '\u00F3', 'ị': '\u00F2',
  'Í': '\u00CD', 'Ì': '\u00CC', 'Ỉ': '\u00C6', 'Ĩ': '\u00D3', 'Ị': '\u00D2',
  // Lowercase o, ô, ơ
  'ó': 'o\u00F9', 'ò': 'o\u00F8', 'ỏ': 'o\u00FB', 'õ': 'o\u00F5', 'ọ': 'o\u00EF',
  'ô': 'o\u00E2', 'ố': 'o\u00E1', 'ồ': 'o\u00E0', 'ổ': 'o\u00E5', 'ỗ': 'o\u00E3', 'ộ': 'o\u00E4',
  'ơ': '\u00F4', 'ớ': '\u00F4\u00F9', 'ờ': '\u00F4\u00F8', 'ở': '\u00F4\u00FB', 'ỡ': '\u00F4\u00F5', 'ợ': '\u00F4\u00EF',
  // Uppercase O, Ô, Ơ
  'Ó': 'O\u00D9', 'Ò': 'O\u00D8', 'Ỏ': 'O\u00DB', 'Õ': 'O\u00D5', 'Ọ': 'O\u00CF',
  'Ô': 'O\u00C2', 'Ố': 'O\u00C1', 'Ồ': 'O\u00C0', 'Ổ': 'O\u00C5', 'Ỗ': 'O\u00C3', 'Ộ': 'O\u00C4',
  'Ơ': '\u00D4', 'Ớ': '\u00D4\u00D9', 'Ờ': '\u00D4\u00D8', 'Ở': '\u00D4\u00DB', 'Ỡ': '\u00D4\u00D5', 'Ợ': '\u00D4\u00CF',
  // Lowercase u, ư
  'ú': 'u\u00F9', 'ù': 'u\u00F8', 'ủ': 'u\u00FB', 'ũ': 'u\u00F5', 'ụ': 'u\u00EF',
  'ư': '\u00F6', 'ứ': '\u00F6\u00F9', 'ừ': '\u00F6\u00F8', 'ử': '\u00F6\u00FB', 'ữ': '\u00F6\u00F5', 'ự': '\u00F6\u00EF',
  // Uppercase U, Ư
  'Ú': 'U\u00D9', 'Ù': 'U\u00D8', 'Ủ': 'U\u00DB', 'Ũ': 'U\u00D5', 'Ụ': 'U\u00CF',
  'Ư': '\u00D6', 'Ứ': '\u00D6\u00D9', 'Ừ': '\u00D6\u00D8', 'Ử': '\u00D6\u00DB', 'Ữ': '\u00D6\u00D5', 'Ự': '\u00D6\u00CF',
  // Lowercase y
  'ý': 'y\u00F9', 'ỳ': 'y\u00F8', 'ỷ': 'y\u00FB', 'ỹ': 'y\u00F5', 'ỵ': '\u00EE',
  // Uppercase Y
  'Ý': 'Y\u00D9', 'Ỳ': 'Y\u00D8', 'Ỷ': 'Y\u00DB', 'Ỹ': 'Y\u00D5', 'Ỵ': '\u00CE',
};

const VNI_DECODE_PAIRS: Array<[string, string]> = Object.entries(UNICODE_TO_VNI)
  .map(([uni, vni]): [string, string] => [vni, uni])
  .sort((a, b) => b[0].length - a[0].length);

// ── VIQR Bidirectional Mapping ───────────────────────────────────────────────
const UNICODE_TO_VIQR: Record<string, string> = {
  'á': "a'", 'à': 'a`', 'ả': 'a?', 'ã': 'a~', 'ạ': 'a.',
  'â': 'a^', 'ấ': "a^'", 'ầ': 'a^`', 'ẩ': 'a^?', 'ẫ': 'a^~', 'ậ': 'a^.',
  'ă': 'a(', 'ắ': "a('", 'ằ': 'a(`', 'ẳ': 'a(?', 'ẵ': 'a(~', 'ặ': 'a(.',
  'Á': "A'", 'À': 'A`', 'Ả': 'A?', 'Ã': 'A~', 'Ạ': 'A.',
  'Â': 'A^', 'Ấ': "A^'", 'Ầ': 'A^`', 'Ẩ': 'A^?', 'Ẫ': 'A^~', 'Ậ': 'A^.',
  'Ă': 'A(', 'Ắ': "A('", 'Ằ': 'A(`', 'Ẳ': 'A(?', 'Ẵ': 'A(~', 'Ặ': 'A(.',
  'đ': 'dd', 'Đ': 'DD',
  'é': "e'", 'è': 'e`', 'ẻ': 'e?', 'ẽ': 'e~', 'ẹ': 'e.',
  'ê': 'e^', 'ế': "e^'", 'ề': 'e^`', 'ể': 'e^?', 'ễ': 'e^~', 'ệ': 'e^.',
  'É': "E'", 'È': 'E`', 'Ẻ': 'E?', 'Ẽ': 'E~', 'Ẹ': 'E.',
  'Ê': 'E^', 'Ế': "E^'", 'Ề': 'E^`', 'Ể': 'E^?', 'Ễ': 'E^~', 'Ệ': 'E^.',
  'í': "i'", 'ì': 'i`', 'ỉ': 'i?', 'ĩ': 'i~', 'ị': 'i.',
  'Í': "I'", 'Ì': 'I`', 'Ỉ': 'I?', 'Ĩ': 'I~', 'Ị': 'I.',
  'ó': "o'", 'ò': 'o`', 'ỏ': 'o?', 'õ': 'o~', 'ọ': 'o.',
  'ô': 'o^', 'ố': "o^'", 'ồ': 'o^`', 'ổ': 'o^?', 'ỗ': 'o^~', 'ộ': 'o^.',
  'ơ': 'o+', 'ớ': "o+'", 'ờ': 'o+`', 'ở': 'o+?', 'ỡ': 'o+~', 'ợ': 'o+.',
  'Ó': "O'", 'Ò': 'O`', 'Ỏ': 'O?', 'Õ': 'O~', 'Ọ': 'O.',
  'Ô': 'O^', 'Ố': "O^'", 'Ồ': 'O^`', 'Ổ': 'O^?', 'Ỗ': 'O^~', 'Ộ': 'O^.',
  'Ơ': 'O+', 'Ớ': "O+'", 'Ờ': 'O+`', 'Ở': 'O+?', 'Ỡ': 'O+~', 'Ợ': 'O+.',
  'ú': "u'", 'ù': 'u`', 'ủ': 'u?', 'ũ': 'u~', 'ụ': 'u.',
  'ư': 'u+', 'ứ': "u+'", 'ừ': 'u+`', 'ử': 'u+?', 'ữ': 'u+~', 'ự': 'u+.',
  'Ú': "U'", 'Ù': 'U`', 'Ủ': 'U?', 'Ũ': 'U~', 'Ụ': 'U.',
  'Ư': 'U+', 'Ứ': "U+'", 'Ừ': 'U+`', 'Ử': 'U+?', 'Ữ': 'U+~', 'Ự': 'U+.',
  'ý': "y'", 'ỳ': 'y`', 'ỷ': 'y?', 'ỹ': 'y~', 'ỵ': 'y.',
  'Ý': "Y'", 'Ỳ': 'Y`', 'Ỷ': 'Y?', 'Ỹ': 'Y~', 'Ỵ': 'Y.',
};

const VIQR_DECODE_PAIRS: Array<[string, string]> = Object.entries(UNICODE_TO_VIQR)
  .map(([uni, viqr]): [string, string] => [viqr, uni])
  .concat([['Dd', 'Đ']])
  .sort((a, b) => b[0].length - a[0].length);

// ── Encode / Decode Helpers ──────────────────────────────────────────────────

export function unicodeToTcvn3(input: string): string {
  const nfc = input.normalize('NFC');
  let out = '';
  for (let i = 0; i < nfc.length; i++) {
    const ch = nfc[i];
    out += UNICODE_TO_TCVN3[ch] ?? ch;
  }
  return out;
}

export function tcvn3ToUnicode(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    out += TCVN3_TO_UNICODE[ch] ?? ch;
  }
  return out.normalize('NFC');
}

export function unicodeToVniWin(input: string): string {
  const nfc = input.normalize('NFC');
  let out = '';
  for (let i = 0; i < nfc.length; i++) {
    const ch = nfc[i];
    out += UNICODE_TO_VNI[ch] ?? ch;
  }
  return out;
}

export function vniWinToUnicode(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    let matched = false;
    for (const [vni, uni] of VNI_DECODE_PAIRS) {
      if (input.startsWith(vni, i)) {
        out += uni;
        i += vni.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += input[i];
      i++;
    }
  }
  return out.normalize('NFC');
}

export function unicodeToViqr(input: string): string {
  const nfc = input.normalize('NFC');
  let out = '';
  for (let i = 0; i < nfc.length; i++) {
    const ch = nfc[i];
    out += UNICODE_TO_VIQR[ch] ?? ch;
  }
  return out;
}

export function viqrToUnicode(input: string): string {
  let out = '';
  let i = 0;
  while (i < input.length) {
    // Support backslash escape in VIQR (e.g. \. or \?)
    if (input[i] === '\\' && i + 1 < input.length) {
      out += input[i + 1];
      i += 2;
      continue;
    }
    let matched = false;
    for (const [viqr, uni] of VIQR_DECODE_PAIRS) {
      if (input.startsWith(viqr, i)) {
        out += uni;
        i += viqr.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      out += input[i];
      i++;
    }
  }
  return out.normalize('NFC');
}

export function toUnicodeNfc(text: string, from: CharsetMode): string {
  if (!text) return '';
  switch (from) {
    case 'unicode-nfc':
      return text.normalize('NFC');
    case 'unicode-nfd':
      return text.normalize('NFC');
    case 'tcvn3':
      return tcvn3ToUnicode(text);
    case 'vni-win':
      return vniWinToUnicode(text);
    case 'viqr':
      return viqrToUnicode(text);
  }
}

export function fromUnicodeNfc(text: string, to: CharsetMode): string {
  if (!text) return '';
  const nfc = text.normalize('NFC');
  switch (to) {
    case 'unicode-nfc':
      return nfc;
    case 'unicode-nfd':
      return nfc.normalize('NFD');
    case 'tcvn3':
      return unicodeToTcvn3(nfc);
    case 'vni-win':
      return unicodeToVniWin(nfc);
    case 'viqr':
      return unicodeToViqr(nfc);
  }
}

export function convertEncoding(text: string, from: CharsetMode, to: CharsetMode): string {
  if (!text) return '';
  if (from === to) {
    if (to === 'unicode-nfc') return text.normalize('NFC');
    if (to === 'unicode-nfd') return text.normalize('NFD');
    return text;
  }
  const uni = toUnicodeNfc(text, from);
  return fromUnicodeNfc(uni, to);
}

// ── Diacritic Stripping & Case Transforms ────────────────────────────────────

export function stripVietnameseDiacritics(input: string): string {
  if (!input) return '';
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFC');
}

export function transformCase(text: string, mode: CaseTransformMode): string {
  if (!text) return '';
  switch (mode) {
    case 'upper':
      return text.toLocaleUpperCase('vi-VN');
    case 'lower':
      return text.toLocaleLowerCase('vi-VN');
    case 'sentence': {
      const lowered = text.toLocaleLowerCase('vi-VN');
      return lowered.replace(/(^|[.!?…\n]+\s*)(\p{L})/gu, (_m, prefix: string, letter: string) => {
        return prefix + letter.toLocaleUpperCase('vi-VN');
      });
    }
    case 'title': {
      const lowered = text.toLocaleLowerCase('vi-VN');
      return lowered.replace(/(^|[\s\-\/(\["'“”‘’]+)(\p{L})/gu, (_m, sep: string, letter: string) => {
        return sep + letter.toLocaleUpperCase('vi-VN');
      });
    }
  }
}

/**
 * Applies the capitalization style of `source` (what the user typed) to `target`
 * (the macro or auto-diacritic expansion):
 * - "KO" -> "KHÔNG"
 * - "Ko" -> "Không"
 * - "ko" -> "không" (or preserves intentional proper noun caps like "Việt Nam", "TP. Hồ Chí Minh")
 */
export function applyCasePattern(target: string, source: string): string {
  if (!target || !source) return target;
  const letters = source.match(/\p{L}/gu);
  if (!letters || letters.length === 0) return target;

  const isAllUpper =
    letters.length >= 2
      ? letters.every((ch) => ch === ch.toLocaleUpperCase('vi-VN') && ch !== ch.toLocaleLowerCase('vi-VN'))
      : false;

  if (isAllUpper) {
    return target.toLocaleUpperCase('vi-VN');
  }

  const first = letters[0];
  const isFirstUpper =
    first === first.toLocaleUpperCase('vi-VN') && first !== first.toLocaleLowerCase('vi-VN');

  if (isFirstUpper) {
    return target.replace(/^(\s*)(\p{L})/u, (_m, ws: string, ch: string) => ws + ch.toLocaleUpperCase('vi-VN'));
  }

  return target;
}
