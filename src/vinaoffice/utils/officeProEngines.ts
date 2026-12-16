import {
  tcvn3ToUnicode,
  unicodeToTcvn3,
  vniToUnicode,
  normalizeVietnameseTypography,
} from './vietnameseTextUtils';

// ---------------------------------------------------------------------------
// 1. Vietnamese Legacy Encoding (TCVN3 <-> VNI <-> Unicode) & Orthography
// ---------------------------------------------------------------------------
const UNICODE_TO_VNI_MAP: Record<string, string> = {
  à: 'aø', á: 'aù', ả: 'aû', ã: 'aõ', ạ: 'aï',
  ă: 'aê', ằ: 'aè', ắ: 'aé', ẳ: 'aú', ẵ: 'aü', ặ: 'aë',
  â: 'aâ', ầ: 'aà', ấ: 'aá', ẩ: 'aå', ẫ: 'aã', ậ: 'aä',
  À: 'AØ', Á: 'AÙ', Ả: 'AÛ', Ã: 'AÕ', Ạ: 'AÏ',
  Ă: 'AÊ', Ằ: 'AÈ', Ắ: 'AÉ', Ẳ: 'AÚ', Ẵ: 'AÜ', Ặ: 'AË',
  Â: 'AÂ', Ầ: 'AÀ', Ấ: 'AÁ', Ẩ: 'AÅ', Ẫ: 'AÃ', Ậ: 'AÄ',
  è: 'eø', é: 'eù', ẻ: 'eû', ẽ: 'eõ', ẹ: 'eï',
  ê: 'eâ', ề: 'eà', ế: 'eá', ể: 'eå', ễ: 'eã', ệ: 'eä',
  È: 'EØ', É: 'EÙ', Ẻ: 'EÛ', Ẽ: 'EÕ', Ẹ: 'EÏ',
  Ê: 'EÂ', Ề: 'EÀ', Ế: 'EÁ', Ể: 'EÅ', Ễ: 'EÃ', Ệ: 'EÄ',
  ì: 'ì', í: 'í', ỉ: 'æ', ĩ: 'ó', ị: 'ò',
  Ì: 'Ì', Í: 'Í', Ỉ: 'Æ', Ĩ: 'Ó', Ị: 'Ò',
  ò: 'oø', ó: 'où', ỏ: 'oû', õ: 'oõ', ọ: 'oï',
  ô: 'oâ', ồ: 'oà', ố: 'oá', ổ: 'oå', ỗ: 'oã', ộ: 'oä',
  ơ: 'ô', ờ: 'ôø', ớ: 'ôù', ở: 'ôû', ỡ: 'ôõ', ợ: 'ôï',
  Ò: 'OØ', Ó: 'OÙ', Ỏ: 'OÛ', Õ: 'OÕ', Ọ: 'OÏ',
  Ô: 'OÂ', Ồ: 'OÀ', Ố: 'OÁ', Ổ: 'OÅ', Ỗ: 'OÃ', Ộ: 'OÄ',
  Ơ: 'Ô', Ờ: 'ÔØ', Ớ: 'ÔÙ', Ở: 'ÔÛ', Ỡ: 'ÔÕ', Ợ: 'ÔÏ',
  ù: 'uø', ú: 'uù', ủ: 'uû', ũ: 'uõ', ụ: 'uï',
  ư: 'ö', ừ: 'öø', ứ: 'öù', ử: 'öû', ữ: 'öõ', ự: 'öï',
  Ù: 'UØ', Ú: 'UÙ', Ủ: 'UÛ', Ũ: 'UÕ', Ụ: 'UÏ',
  Ư: 'Ö', Ừ: 'ÖØ', Ứ: 'ÖÙ', Ử: 'ÖÛ', Ữ: 'ÖÕ', Ự: 'ÖÏ',
  ỳ: 'yø', ý: 'yù', ỷ: 'yû', ỹ: 'yõ', ỵ: 'yï',
  Ỳ: 'YØ', Ý: 'YÙ', Ỷ: 'YÛ', Ỹ: 'YÕ', Ỵ: 'YÏ',
  đ: 'ñ', Đ: 'Ñ',
};

export function unicodeToVni(input: string): string {
  return Array.from(input.normalize('NFC'))
    .map((ch) => UNICODE_TO_VNI_MAP[ch] ?? ch)
    .join('');
}

const OLD_TO_NEW_TONE_PAIRS: [RegExp, string][] = [
  [/òa\b/g, 'oà'], [/óa\b/g, 'oá'], [/ỏa\b/g, 'oả'], [/õa\b/g, 'oã'], [/ọa\b/g, 'oạ'],
  [/Òa\b/g, 'Oà'], [/Óa\b/g, 'Oá'], [/Ỏa\b/g, 'Oả'], [/Õa\b/g, 'Oã'], [/Ọa\b/g, 'Oạ'],
  [/ÒA\b/g, 'OÀ'], [/ÓA\b/g, 'OÁ'], [/ỎA\b/g, 'OẢ'], [/ÕA\b/g, 'OÃ'], [/ỌA\b/g, 'OẠ'],
  [/òe\b/g, 'oè'], [/óe\b/g, 'oé'], [/ỏe\b/g, 'oẻ'], [/õe\b/g, 'oẽ'], [/ọe\b/g, 'oẹ'],
  [/Òe\b/g, 'Oè'], [/Óe\b/g, 'Oé'], [/Ỏe\b/g, 'Oẻ'], [/Õe\b/g, 'Oẽ'], [/Ọe\b/g, 'Oẹ'],
  [/ùy\b/g, 'uỳ'], [/úy\b/g, 'uý'], [/ủy\b/g, 'uỷ'], [/ũy\b/g, 'uỹ'], [/ụy\b/g, 'uỵ'],
  [/Ùy\b/g, 'Uỳ'], [/Úy\b/g, 'Uý'], [/Ủy\b/g, 'Uỷ'], [/Ũy\b/g, 'Uỹ'], [/Ụy\b/g, 'Uỵ'],
  [/ÙY\b/g, 'UỲ'], [/ÚY\b/g, 'UÝ'], [/ỦY\b/g, 'UỶ'], [/ŨY\b/g, 'UỸ'], [/ỤY\b/g, 'UỴ'],
];

const NEW_TO_OLD_TONE_PAIRS: [RegExp, string][] = [
  [/oà\b/g, 'òa'], [/oá\b/g, 'óa'], [/oả\b/g, 'ỏa'], [/oã\b/g, 'õa'], [/oạ\b/g, 'ọa'],
  [/Oà\b/g, 'Òa'], [/Oá\b/g, 'Óa'], [/Oả\b/g, 'Ỏa'], [/Oã\b/g, 'Õa'], [/Oạ\b/g, 'Ọa'],
  [/OÀ\b/g, 'ÒA'], [/OÁ\b/g, 'ÓA'], [/OẢ\b/g, 'ỎA'], [/OÃ\b/g, 'ÕA'], [/OẠ\b/g, 'ỌA'],
  [/oè\b/g, 'òe'], [/oé\b/g, 'óe'], [/oẻ\b/g, 'ỏe'], [/oẽ\b/g, 'õe'], [/oẹ\b/g, 'ọe'],
  [/uỳ\b/g, 'ùy'], [/uý\b/g, 'úy'], [/uỷ\b/g, 'ủy'], [/uỹ\b/g, 'ũy'], [/uỵ\b/g, 'ụy'],
  [/Uỳ\b/g, 'Ùy'], [/Uý\b/g, 'Úy'], [/Uỷ\b/g, 'Ủy'], [/Uỹ\b/g, 'Ũy'], [/Uỵ\b/g, 'Ụy'],
];

export type VnEncodingAction =
  | 'tcvn3_to_unicode'
  | 'vni_to_unicode'
  | 'unicode_to_tcvn3'
  | 'unicode_to_vni'
  | 'tone_new_standard'
  | 'tone_old_standard'
  | 'clean_vn_punctuation';

export function transformVietnameseText(input: string, action: VnEncodingAction): string {
  switch (action) {
    case 'tcvn3_to_unicode':
      return tcvn3ToUnicode(input);
    case 'vni_to_unicode':
      return vniToUnicode(input);
    case 'unicode_to_tcvn3':
      return unicodeToTcvn3(input);
    case 'unicode_to_vni':
      return unicodeToVni(input);
    case 'tone_new_standard': {
      let out = input.normalize('NFC');
      for (const [re, rep] of OLD_TO_NEW_TONE_PAIRS) out = out.replace(re, rep);
      return out;
    }
    case 'tone_old_standard': {
      let out = input.normalize('NFC');
      for (const [re, rep] of NEW_TO_OLD_TONE_PAIRS) out = out.replace(re, rep);
      return out;
    }
    case 'clean_vn_punctuation':
      return normalizeVietnameseTypography(input);
    default:
      return input;
  }
}

/**
 * Safely transforms text inside HTML while leaving tags, attributes, and inline data URLs untouched.
 */
export function transformHtmlTextSafe(html: string, action: VnEncodingAction): string {
  if (!html) return html;
  const segments = html.split(/(<[^>]+>)/g);
  return segments
    .map((seg) => {
      if (!seg || seg.startsWith('<')) return seg;
      return transformVietnameseText(seg, action);
    })
    .join('');
}

// ---------------------------------------------------------------------------
// 2. Electronic Company Round Stamp & Square Office Stamp SVG Generator
// ---------------------------------------------------------------------------
function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface RoundStampConfig {
  companyName: string;
  taxId: string;
  province: string;
  color: string;
  diameter: number;
  tiltDeg: number;
  showStars: boolean;
}

export function generateRoundStampSvg(cfg: RoundStampConfig): string {
  const size = Math.max(140, Math.min(320, cfg.diameter || 200));
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.46;
  const rInner = size * 0.415;
  const rCore = size * 0.27;
  const rTopText = size * 0.335;
  const rBottomText = size * 0.375;
  const color = cfg.color || '#dc2626';
  const topTitle = escapeXml((cfg.companyName || 'CÔNG TY TNHH GIẢI PHÁP SỐ').toUpperCase());
  const taxLine = escapeXml(cfg.taxId ? `M.S.D.N: ${cfg.taxId}` : 'M.S.D.N: 0109876543');
  const bottomTitle = escapeXml((cfg.province || 'TP. HÀ NỘI').toUpperCase());
  const topFontSize = Math.max(9, Math.min(13.5, (size * 0.068) * (24 / Math.max(18, topTitle.length))));

  // Arc path for top text (left to right clockwise)
  const topArcD = `M ${cx - rTopText},${cy} A ${rTopText},${rTopText} 0 1,1 ${cx + rTopText},${cy}`;
  // Arc path for bottom text (left to right counter-clockwise so letters read upright)
  const botArcD = `M ${cx - rBottomText},${cy} A ${rBottomText},${rBottomText} 0 1,0 ${cx + rBottomText},${cy}`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <path id="vo-top-arc" d="${topArcD}" />
    <path id="vo-bot-arc" d="${botArcD}" />
  </defs>
  <g transform="rotate(${cfg.tiltDeg || 0} ${cx} ${cy})" opacity="0.92">
    <circle cx="${cx}" cy="${cy}" r="${rOuter}" fill="none" stroke="${color}" stroke-width="${(size * 0.022).toFixed(1)}" />
    <circle cx="${cx}" cy="${cy}" r="${rInner}" fill="none" stroke="${color}" stroke-width="${(size * 0.009).toFixed(1)}" />
    <circle cx="${cx}" cy="${cy}" r="${rCore}" fill="none" stroke="${color}" stroke-width="${(size * 0.008).toFixed(1)}" />
    <text fill="${color}" font-family="'Times New Roman', Georgia, serif" font-weight="700" font-size="${topFontSize.toFixed(1)}" letter-spacing="0.6">
      <textPath href="#vo-top-arc" startOffset="50%" text-anchor="middle">${topTitle}</textPath>
    </text>
    <text fill="${color}" font-family="'Times New Roman', Georgia, serif" font-weight="700" font-size="${(size * 0.056).toFixed(1)}" letter-spacing="1">
      <textPath href="#vo-bot-arc" startOffset="50%" text-anchor="middle">${bottomTitle}</textPath>
    </text>
    ${
      cfg.showStars
        ? `<text x="${(cx - rTopText * 0.94).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="${color}" font-size="${(size * 0.065).toFixed(1)}" text-anchor="middle">★</text>
           <text x="${(cx + rTopText * 0.94).toFixed(1)}" y="${(cy + 4).toFixed(1)}" fill="${color}" font-size="${(size * 0.065).toFixed(1)}" text-anchor="middle">★</text>`
        : ''
    }
    <text x="${cx}" y="${(cy - size * 0.035).toFixed(1)}" fill="${color}" font-family="'Times New Roman', Georgia, serif" font-weight="700" font-size="${(size * 0.052).toFixed(1)}" text-anchor="middle">${taxLine}</text>
    <line x1="${(cx - rCore * 0.72).toFixed(1)}" y1="${(cy + size * 0.005).toFixed(1)}" x2="${(cx + rCore * 0.72).toFixed(1)}" y2="${(cy + size * 0.005).toFixed(1)}" stroke="${color}" stroke-width="1" />
    <text x="${cx}" y="${(cy + size * 0.085).toFixed(1)}" fill="${color}" font-family="'Times New Roman', Georgia, serif" font-weight="700" font-size="${(size * 0.048).toFixed(1)}" text-anchor="middle">C.T.Y TNHH</text>
  </g>
</svg>`;
}

export interface SquareStampConfig {
  label: string;
  subLabel: string;
  dateStr: string;
  color: string;
  width: number;
  borderStyle: 'double' | 'solid' | 'dashed';
  tiltDeg: number;
}

export function generateSquareStampSvg(cfg: SquareStampConfig): string {
  const w = Math.max(160, Math.min(360, cfg.width || 240));
  const h = Math.round(w * 0.42);
  const pad = 10;
  const color = cfg.color || '#dc2626';
  const label = escapeXml((cfg.label || 'SAO Y BẢN CHÍNH').toUpperCase());
  const sub = escapeXml(cfg.subLabel || '');
  const dateStr = escapeXml(cfg.dateStr || '');
  const dashAttr = cfg.borderStyle === 'dashed' ? 'stroke-dasharray="7 4"' : '';

  const fontSize = Math.max(12, Math.min(21, (w * 0.095) * (15 / Math.max(12, label.length))));
  const hasBottom = Boolean(sub || dateStr);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w + 30}" height="${h + 36}" viewBox="0 0 ${w + 30} ${h + 36}">
  <g transform="translate(15, 18) rotate(${cfg.tiltDeg || -8} ${w / 2} ${h / 2})" opacity="0.92">
    <rect x="2" y="2" width="${w - 4}" height="${h - 4}" rx="6" fill="none" stroke="${color}" stroke-width="3.2" ${dashAttr} />
    ${
      cfg.borderStyle === 'double'
        ? `<rect x="7" y="7" width="${w - 14}" height="${h - 14}" rx="3" fill="none" stroke="${color}" stroke-width="1.2" />`
        : ''
    }
    <text x="${w / 2}" y="${hasBottom ? h * 0.48 : h * 0.57}" fill="${color}" font-family="'Times New Roman', Georgia, serif" font-weight="800" font-size="${fontSize.toFixed(1)}" text-anchor="middle" letter-spacing="1.2">${label}</text>
    ${
      hasBottom
        ? `<line x1="${pad + 8}" y1="${(h * 0.6).toFixed(1)}" x2="${w - pad - 8}" y2="${(h * 0.6).toFixed(1)}" stroke="${color}" stroke-width="1" stroke-dasharray="3 2" />
           <text x="${w / 2}" y="${(h * 0.82).toFixed(1)}" fill="${color}" font-family="Arial, sans-serif" font-weight="600" font-size="11" text-anchor="middle">${escapeXml([sub, dateStr].filter(Boolean).join(' · '))}</text>`
        : ''
    }
  </g>
</svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// ---------------------------------------------------------------------------
// 3. Word-by-Word Redline Diff Engine (LCS)
// ---------------------------------------------------------------------------
export interface DiffToken {
  type: 'same' | 'ins' | 'del';
  text: string;
}

export interface WordDiffResult {
  tokens: DiffToken[];
  addedWords: number;
  deletedWords: number;
  unchangedWords: number;
  similarityPct: number;
  redlineHtml: string;
}

function escapeHtmlBasic(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function computeWordRedlineDiff(oldText: string, newText: string): WordDiffResult {
  // Tokenize into words & line breaks so paragraph structure survives
  const tokenizeWords = (s: string): string[] =>
    s
      .replace(/\r\n/g, '\n')
      .trim()
      .split(/(\n+|\s+)/)
      .filter((t) => t.length > 0 && !/^[ \t]+$/.test(t));

  const a = tokenizeWords(oldText);
  const b = tokenizeWords(newText);

  // Guard huge inputs by capping LCS matrix at 900 tokens per side (line-chunk fallback if huge)
  const MAX_TOK = 900;
  const aSlice = a.slice(0, MAX_TOK);
  const bSlice = b.slice(0, MAX_TOK);
  const n = aSlice.length;
  const m = bSlice.length;

  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (aSlice[i] === bSlice[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = dp[i + 1][j] >= dp[i][j + 1] ? dp[i + 1][j] : dp[i][j + 1];
      }
    }
  }

  const rawTokens: DiffToken[] = [];
  let i = 0;
  let j = 0;
  let addedWords = 0;
  let deletedWords = 0;
  let unchangedWords = 0;

  while (i < n && j < m) {
    if (aSlice[i] === bSlice[j]) {
      rawTokens.push({ type: 'same', text: aSlice[i] });
      if (!aSlice[i].startsWith('\n')) unchangedWords++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      rawTokens.push({ type: 'del', text: aSlice[i] });
      if (!aSlice[i].startsWith('\n')) deletedWords++;
      i++;
    } else {
      rawTokens.push({ type: 'ins', text: bSlice[j] });
      if (!bSlice[j].startsWith('\n')) addedWords++;
      j++;
    }
  }
  while (i < n) {
    rawTokens.push({ type: 'del', text: aSlice[i] });
    if (!aSlice[i].startsWith('\n')) deletedWords++;
    i++;
  }
  while (j < m) {
    rawTokens.push({ type: 'ins', text: bSlice[j] });
    if (!bSlice[j].startsWith('\n')) addedWords++;
    j++;
  }

  // Merge adjacent tokens of the same type for cleaner HTML
  const merged: DiffToken[] = [];
  for (const tok of rawTokens) {
    const prev = merged[merged.length - 1];
    if (prev && prev.type === tok.type && !tok.text.startsWith('\n') && !prev.text.startsWith('\n')) {
      prev.text += ` ${tok.text}`;
    } else {
      merged.push({ ...tok });
    }
  }

  const totalBase = Math.max(1, unchangedWords + Math.max(addedWords, deletedWords));
  const similarityPct = Math.round((unchangedWords / totalBase) * 100);

  const bodyHtml = merged
    .map((tok) => {
      if (tok.text.startsWith('\n')) return '<br/>';
      const safe = escapeHtmlBasic(tok.text);
      if (tok.type === 'ins') {
        return `<ins class="track-ins" style="background:#dcfce7;color:#166534;text-decoration:underline;padding:0 2px;border-radius:2px;">${safe}</ins>`;
      }
      if (tok.type === 'del') {
        return `<del class="track-del" style="background:#fee2e2;color:#991b1b;text-decoration:line-through;padding:0 2px;border-radius:2px;">${safe}</del>`;
      }
      return safe;
    })
    .join(' ');

  const redlineHtml = `<div style="border:1px solid #cbd5e1;border-radius:8px;padding:14px 16px;margin:12px 0;background:#ffffff;">
  <div style="font-size:12px;font-weight:700;color:#1e293b;margin-bottom:8px;padding-bottom:6px;border-bottom:1px solid #e2e8f0;">
    BÁO CÁO ĐỐI CHIẾU VĂN BẢN (REDLINE COMPARE) — Tương đồng: ${similarityPct}% | Thêm: +${addedWords} từ | Xóa: -${deletedWords} từ
  </div>
  <div style="line-height:1.75;font-size:14px;color:#0f172a;">${bodyHtml}</div>
</div><p></p>`;

  return {
    tokens: merged,
    addedWords,
    deletedWords,
    unchangedWords,
    similarityPct,
    redlineHtml,
  };
}

// ---------------------------------------------------------------------------
// 4. Client-Side AES-256-GCM File Encryption (Web Crypto API — 100% Offline)
// ---------------------------------------------------------------------------
function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function deriveAesKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: 200_000,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export interface EncryptedEnvelope {
  format: 'VINAOFFICE-AES256-GCM-V1';
  docType: 'word' | 'excel';
  title: string;
  createdAt: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

export async function encryptDocumentAes256(
  docType: 'word' | 'excel',
  title: string,
  data: unknown,
  password: string
): Promise<string> {
  if (!password || password.length < 4) {
    throw new Error('Mật khẩu cần tối thiểu 4 ký tự.');
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(password, salt);
  const plaintext = new TextEncoder().encode(JSON.stringify(data));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv as BufferSource },
    key,
    plaintext
  );
  const envelope: EncryptedEnvelope = {
    format: 'VINAOFFICE-AES256-GCM-V1',
    docType,
    title,
    createdAt: new Date().toISOString(),
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuf)),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptDocumentAes256<T = unknown>(
  envelopeJson: string,
  password: string
): Promise<{ envelope: EncryptedEnvelope; data: T }> {
  let envelope: EncryptedEnvelope;
  try {
    envelope = JSON.parse(envelopeJson) as EncryptedEnvelope;
  } catch {
    throw new Error('File không đúng định dạng mã hóa VinaOffice (.vina.enc).');
  }
  if (envelope.format !== 'VINAOFFICE-AES256-GCM-V1' || !envelope.salt || !envelope.iv || !envelope.ciphertext) {
    throw new Error('Định dạng gói mã hóa không hợp lệ.');
  }
  try {
    const salt = base64ToBytes(envelope.salt);
    const iv = base64ToBytes(envelope.iv);
    const ciphertext = base64ToBytes(envelope.ciphertext);
    const key = await deriveAesKey(password, salt);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );
    const decoded = new TextDecoder().decode(plainBuf);
    return { envelope, data: JSON.parse(decoded) as T };
  } catch {
    throw new Error('Mật khẩu không chính xác hoặc dữ liệu đã bị thay đổi.');
  }
}

// ---------------------------------------------------------------------------
// 5. Text Expander / Snippets Manager (localStorage)
// ---------------------------------------------------------------------------
export interface TextSnippetItem {
  id: string;
  trigger: string; // e.g. "/quochieu"
  title: string;
  category: string;
  html: string;
  enabled: boolean;
}

const SNIPPETS_STORAGE_KEY = 'vinaoffice_text_snippets_v1';

export const DEFAULT_VN_SNIPPETS: TextSnippetItem[] = [
  {
    id: 'sn-quochieu',
    trigger: '/quochieu',
    title: 'Quốc hiệu & Tiêu ngữ chuẩn NĐ 30',
    category: 'Hành chính',
    html: '<p style="text-align:center;margin:0;"><strong>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</strong></p><p style="text-align:center;margin:0 0 10px 0;"><strong><u>Độc lập - Tự do - Hạnh phúc</u></strong></p>',
    enabled: true,
  },
  {
    id: 'sn-ngaythang',
    trigger: '/ngay',
    title: 'Địa danh & Ngày tháng năm hiện tại',
    category: 'Hành chính',
    html: `<p style="text-align:right;font-style:italic;">Hà Nội, ngày ${new Date().getDate()} tháng ${new Date().getMonth() + 1} năm ${new Date().getFullYear()}</p>`,
    enabled: true,
  },
  {
    id: 'sn-kinhgui',
    trigger: '/kinhgui',
    title: 'Kính gửi trang trọng',
    category: 'Hành chính',
    html: '<p><strong>Kính gửi:</strong> Ban Giám đốc / Quý Cơ quan, Đối tác,</p>',
    enabled: true,
  },
  {
    id: 'sn-chuky',
    trigger: '/chuky',
    title: 'Khối ký tên 2 bên (Đại diện A & B)',
    category: 'Hợp đồng',
    html: '<table style="width:100%;border-collapse:collapse;border:none;margin-top:16px;"><tbody><tr><td style="width:50%;text-align:center;border:none;padding:8px;"><strong>ĐẠI DIỆN BÊN A</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/><br/></td><td style="width:50%;text-align:center;border:none;padding:8px;"><strong>ĐẠI DIỆN BÊN B</strong><br/><em>(Ký, ghi rõ họ tên và đóng dấu)</em><br/><br/><br/><br/></td></tr></tbody></table>',
    enabled: true,
  },
  {
    id: 'sn-stk',
    trigger: '/stk',
    title: 'Thông tin tài khoản thanh toán công ty',
    category: 'Kế toán',
    html: '<p><strong>Thông tin chuyển khoản:</strong> Chủ TK: CÔNG TY TNHH GIẢI PHÁP SỐ VINA · Số TK: <strong>0011004567890</strong> · Ngân hàng: Vietcombank - CN Sở Giao Dịch.</p>',
    enabled: true,
  },
  {
    id: 'sn-camket',
    trigger: '/camket',
    title: 'Điều khoản cam kết bảo mật (NDA ngắn)',
    category: 'Hợp đồng',
    html: '<p><strong>Điều khoản bảo mật:</strong> Hai bên cam kết bảo mật tuyệt đối toàn bộ thông tin, dữ liệu, đơn giá và tài liệu kỹ thuật trao đổi trong quá trình thực hiện hợp đồng này, không tiết lộ cho bên thứ ba khi chưa có sự đồng ý bằng văn bản.</p>',
    enabled: true,
  },
  {
    id: 'sn-noinhan',
    trigger: '/noinhan',
    title: 'Khối Nơi nhận chuẩn NĐ 30',
    category: 'Hành chính',
    html: '<p style="font-size:12px;"><strong><em>Nơi nhận:</em></strong><br/>- Như trên;<br/>- Ban Giám đốc (để b/c);<br/>- Lưu: VT, HCNS.</p>',
    enabled: true,
  },
];

export function loadSnippets(): TextSnippetItem[] {
  try {
    const raw = localStorage.getItem(SNIPPETS_STORAGE_KEY);
    if (!raw) return DEFAULT_VN_SNIPPETS;
    const parsed = JSON.parse(raw) as TextSnippetItem[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_VN_SNIPPETS;
  } catch {
    return DEFAULT_VN_SNIPPETS;
  }
}

export function saveSnippets(items: TextSnippetItem[]): void {
  try {
    localStorage.setItem(SNIPPETS_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota
  }
}
