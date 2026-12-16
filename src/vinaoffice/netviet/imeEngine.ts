import type { InputMethod, ToneStyle } from './types';

/**
 * Pure-client Vietnamese IME composition engine.
 * Supports Telex, VNI, Simple Telex, and VIQR with:
 * - Full diacritics (â, ê, ô, ă, ơ, ư, ươ, đ)
 * - Automatic uo + w -> ươ (dduowcj, dduwocj, duocwj -> được; nguoiwf -> người)
 *   except after onset "qu" (quow -> quơ)
 * - Free tone placement & automatic tone relocation as coda letters arrive (hóa + n -> hoán)
 * - Modern (oà, uý) vs Traditional (òa, úy) tone placement rules
 * - Double-key undo (aaa -> aa, ass -> as, ddd -> dd, a11 -> a1)
 */

export type BaseVowel = 'a' | 'e' | 'i' | 'o' | 'u' | 'y';
export type VowelShape = 'plain' | 'circumflex' | 'breve' | 'horn';
/** 0: none, 1: sắc, 2: huyền, 3: hỏi, 4: ngã, 5: nặng */
export type ToneIndex = 0 | 1 | 2 | 3 | 4 | 5;

interface VowelMeta {
  base: BaseVowel;
  shape: VowelShape;
  tone: ToneIndex;
  upper: boolean;
}

// ── Complete Vietnamese Vowel Lookup Tables ──────────────────────────────────
// Rows indexed by `${base}:${shape}` -> [plain, sắc, huyền, hỏi, ngã, nặng]
const VOWEL_MATRIX: Record<string, [string, string, string, string, string, string]> = {
  'a:plain':      ['a', 'á', 'à', 'ả', 'ã', 'ạ'],
  'a:circumflex': ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'],
  'a:breve':      ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'],
  'e:plain':      ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'],
  'e:circumflex': ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'],
  'i:plain':      ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'],
  'o:plain':      ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'],
  'o:circumflex': ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'],
  'o:horn':       ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'],
  'u:plain':      ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'],
  'u:horn':       ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'],
  'y:plain':      ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'],
};

const CHAR_TO_META = new Map<string, VowelMeta>();

for (const [key, tones] of Object.entries(VOWEL_MATRIX)) {
  const [base, shape] = key.split(':') as [BaseVowel, VowelShape];
  tones.forEach((lowerCh, toneIdx) => {
    const upperCh = lowerCh.toLocaleUpperCase('vi-VN');
    CHAR_TO_META.set(lowerCh, { base, shape, tone: toneIdx as ToneIndex, upper: false });
    CHAR_TO_META.set(upperCh, { base, shape, tone: toneIdx as ToneIndex, upper: true });
  });
}

export function getVowelMeta(ch: string): VowelMeta | null {
  return CHAR_TO_META.get(ch) ?? null;
}

export function composeVowel(meta: VowelMeta): string {
  const row = VOWEL_MATRIX[`${meta.base}:${meta.shape}`] ?? VOWEL_MATRIX[`${meta.base}:plain`];
  const ch = row[meta.tone] ?? row[0];
  return meta.upper ? ch.toLocaleUpperCase('vi-VN') : ch;
}

export function isVietnameseLetter(ch: string): boolean {
  if (!ch || ch.length !== 1) return false;
  return /^[a-zA-Z]$/.test(ch) || ch === 'đ' || ch === 'Đ' || CHAR_TO_META.has(ch);
}

// ── Syllable Structure Analysis ──────────────────────────────────────────────

interface SyllableParts {
  onsetEnd: number; // exclusive index where onset ends
  vowelIndices: number[]; // indices of rime vowels (excluding 'u' in 'qu' and 'i' in 'gi'+vowel)
  codaStart: number; // index where coda begins (chars.length if no coda)
  hasCoda: boolean;
  isQuOnset: boolean;
}

function analyzeSyllable(chars: string[]): SyllableParts {
  const n = chars.length;
  const lower = chars.map((c) => {
    const m = getVowelMeta(c);
    if (m) return m.base;
    return c.toLowerCase();
  });

  // Detect leading vowel index
  let firstVowel = -1;
  for (let i = 0; i < n; i++) {
    if (getVowelMeta(chars[i])) {
      firstVowel = i;
      break;
    }
  }

  if (firstVowel === -1) {
    return {
      onsetEnd: n,
      vowelIndices: [],
      codaStart: n,
      hasCoda: false,
      isQuOnset: false,
    };
  }

  let onsetEnd = firstVowel;
  let isQuOnset = false;

  // Handle "qu" onset: q + u (plain) + anything (or qu alone where u belongs to qu if followed by vowel)
  if (
    firstVowel >= 1 &&
    lower[firstVowel - 1] === 'q' &&
    lower[firstVowel] === 'u'
  ) {
    const uMeta = getVowelMeta(chars[firstVowel]);
    // Only treat 'u' as part of 'qu' onset when it's plain 'u' and there is another vowel right after it
    if (uMeta && uMeta.shape === 'plain' && firstVowel + 1 < n && getVowelMeta(chars[firstVowel + 1])) {
      onsetEnd = firstVowel + 1;
      isQuOnset = true;
    } else if (uMeta && uMeta.shape === 'plain' && firstVowel + 1 === n) {
      isQuOnset = true;
    }
  }

  // Handle "gi" onset: g + i (plain) + another vowel -> 'i' is part of onset 'gi'
  if (
    !isQuOnset &&
    firstVowel >= 1 &&
    lower[firstVowel - 1] === 'g' &&
    lower[firstVowel] === 'i' &&
    firstVowel + 1 < n &&
    getVowelMeta(chars[firstVowel + 1])
  ) {
    const iMeta = getVowelMeta(chars[firstVowel]);
    if (iMeta && iMeta.shape === 'plain') {
      onsetEnd = firstVowel + 1;
    }
  }

  // Collect contiguous rime vowels starting at onsetEnd
  const vowelIndices: number[] = [];
  let idx = onsetEnd;
  while (idx < n && getVowelMeta(chars[idx])) {
    vowelIndices.push(idx);
    idx++;
  }

  const codaStart = idx;
  const hasCoda = codaStart < n;

  return {
    onsetEnd,
    vowelIndices,
    codaStart,
    hasCoda,
    isQuOnset,
  };
}

// ── Tone Placement Rules (Modern vs Traditional) ─────────────────────────────

function chooseToneTargetIndex(chars: string[], parts: SyllableParts, toneStyle: ToneStyle): number {
  const { vowelIndices, hasCoda } = parts;
  if (vowelIndices.length === 0) return -1;
  if (vowelIndices.length === 1) return vowelIndices[0];

  const metas = vowelIndices.map((i) => getVowelMeta(chars[i])!);

  // Rule 1: Priority to vowels with ê or ơ (e.g., iê, yê, uê, uô, ươ -> ê/ơ/ô)
  // Check specifically for circumflex or horn vowels (ê, ơ, ô, â, ă)
  const specialIdx = metas.findIndex((m) => m.base === 'e' && m.shape === 'circumflex');
  if (specialIdx !== -1) return vowelIndices[specialIdx];

  const hornOIdx = metas.findIndex((m) => m.base === 'o' && m.shape === 'horn');
  if (hornOIdx !== -1) return vowelIndices[hornOIdx];

  const circumflexOIdx = metas.findIndex((m) => m.base === 'o' && m.shape === 'circumflex');
  if (circumflexOIdx !== -1) return vowelIndices[circumflexOIdx];

  const circumflexOrBreveA = metas.findIndex((m) => m.base === 'a' && m.shape !== 'plain');
  if (circumflexOrBreveA !== -1) return vowelIndices[circumflexOrBreveA];

  // Rule 2: 3-vowel clusters (oai, oay, uya, uyê, ươi, ươu, iêu, yêu, uôi...)
  if (vowelIndices.length >= 3) {
    // Middle vowel (index 1) receives the tone in standard Vietnamese (oái, oáy, uyên, iếu...)
    return vowelIndices[1];
  }

  // Rule 3: 2-vowel clusters
  const [m0, m1] = metas;
  const pair = `${m0.base}${m1.base}`;

  // If syllable has a coda consonant (e.g. hoán, toán, loét, chuẩn, huỳnh), ALWAYS put tone on second vowel
  if (hasCoda) {
    return vowelIndices[1];
  }

  // No coda:
  // Classic modern vs traditional pairs: oa, oe, uy
  if (pair === 'oa' || pair === 'oe' || pair === 'uy') {
    return toneStyle === 'modern' ? vowelIndices[1] : vowelIndices[0];
  }

  // Diphthongs with off-glides (ai, ao, au, ay, eo, ia, iu, oi, ua, ui, ưa, ưi, ưu, ya):
  // Tone goes on the nuclear first vowel (mái, báo, sáu, máy, kéo, mía, dịu, nói, múa, núi, mưa, gửi, lưu)
  return vowelIndices[0];
}

function extractCurrentTone(chars: string[]): ToneIndex {
  for (let i = 0; i < chars.length; i++) {
    const m = getVowelMeta(chars[i]);
    if (m && m.tone !== 0) return m.tone;
  }
  return 0;
}

function clearAllTones(chars: string[]): void {
  for (let i = 0; i < chars.length; i++) {
    const m = getVowelMeta(chars[i]);
    if (m && m.tone !== 0) {
      chars[i] = composeVowel({ ...m, tone: 0 });
    }
  }
}

export function normalizeWordTonePosition(word: string, toneStyle: ToneStyle): string {
  const chars = Array.from(word);
  const tone = extractCurrentTone(chars);
  if (tone === 0) return word;
  const parts = analyzeSyllable(chars);
  if (parts.vowelIndices.length === 0) return word;
  const target = chooseToneTargetIndex(chars, parts, toneStyle);
  if (target === -1) return word;
  clearAllTones(chars);
  const m = getVowelMeta(chars[target])!;
  chars[target] = composeVowel({ ...m, tone });
  return chars.join('');
}

/**
 * Automatically harmonizes `ư + o` -> `ươ` (e.g. dduwocj -> được, nguwoif -> người)
 * once `ư + o` is followed by a coda consonant or off-glide vowel (i/u),
 * while allowing explicit per-letter VNI/VIQR typing (`u7o7` / `u+o+`) without false undo.
 */
function harmonizeUoCompound(chars: string[], toneStyle: ToneStyle): boolean {
  const parts = analyzeSyllable(chars);
  if (parts.isQuOnset || parts.vowelIndices.length < 2) return false;
  let changed = false;
  for (let k = 0; k < parts.vowelIndices.length - 1; k++) {
    const i0 = parts.vowelIndices[k];
    const i1 = parts.vowelIndices[k + 1];
    // Wait until a following character (coda consonant or off-glide vowel) arrives
    if (i1 >= chars.length - 1) continue;
    const m0 = getVowelMeta(chars[i0])!;
    const m1 = getVowelMeta(chars[i1])!;
    if (m0.base === 'u' && m0.shape === 'horn' && m1.base === 'o' && m1.shape === 'plain') {
      chars[i1] = composeVowel({ ...m1, shape: 'horn' });
      changed = true;
    }
  }
  if (changed) {
    const normalized = normalizeWordTonePosition(chars.join(''), toneStyle);
    const next = Array.from(normalized);
    chars.splice(0, chars.length, ...next);
  }
  return changed;
}

// ── Key Action Classification per Input Method ───────────────────────────────

type KeyAction =
  | { type: 'tone'; tone: ToneIndex }
  | { type: 'remove-tone' }
  | { type: 'circumflex'; base?: 'a' | 'e' | 'o' }
  | { type: 'breve' }
  | { type: 'horn-or-breve'; allowStandaloneU: boolean }
  | { type: 'horn' }
  | { type: 'd-bar' }
  | { type: 'standalone-vowel'; char: 'ơ' | 'ư' };

function getKeyActions(method: InputMethod, key: string): KeyAction[] {
  const lower = key.toLowerCase();

  if (method === 'telex' || method === 'simple-telex') {
    const isSimple = method === 'simple-telex';
    switch (lower) {
      case 's': return [{ type: 'tone', tone: 1 }];
      case 'f': return [{ type: 'tone', tone: 2 }];
      case 'r': return [{ type: 'tone', tone: 3 }];
      case 'x': return [{ type: 'tone', tone: 4 }];
      case 'j': return [{ type: 'tone', tone: 5 }];
      case 'z': return [{ type: 'remove-tone' }];
      case 'a': return [{ type: 'circumflex', base: 'a' }];
      case 'e': return [{ type: 'circumflex', base: 'e' }];
      case 'o': return [{ type: 'circumflex', base: 'o' }];
      case 'd': return [{ type: 'd-bar' }];
      case 'w': return [{ type: 'horn-or-breve', allowStandaloneU: !isSimple }];
      case '[': return isSimple ? [] : [{ type: 'standalone-vowel', char: 'ơ' }];
      case ']': return isSimple ? [] : [{ type: 'standalone-vowel', char: 'ư' }];
      default: return [];
    }
  }

  if (method === 'vni') {
    switch (key) {
      case '1': return [{ type: 'tone', tone: 1 }];
      case '2': return [{ type: 'tone', tone: 2 }];
      case '3': return [{ type: 'tone', tone: 3 }];
      case '4': return [{ type: 'tone', tone: 4 }];
      case '5': return [{ type: 'tone', tone: 5 }];
      case '0': return [{ type: 'remove-tone' }];
      case '6': return [{ type: 'circumflex' }];
      case '7': return [{ type: 'horn' }];
      case '8': return [{ type: 'breve' }];
      case '9': return [{ type: 'd-bar' }];
      default: return [];
    }
  }

  // VIQR
  switch (key) {
    case "'": return [{ type: 'tone', tone: 1 }];
    case '`': return [{ type: 'tone', tone: 2 }];
    case '?': return [{ type: 'tone', tone: 3 }];
    case '~': return [{ type: 'tone', tone: 4 }];
    case '.': return [{ type: 'tone', tone: 5 }];
    case '^': return [{ type: 'circumflex' }];
    case '(': return [{ type: 'breve' }];
    case '+':
    case '*': return [{ type: 'horn' }];
    case 'd':
    case 'D': return [{ type: 'd-bar' }];
    default: return [];
  }
}

export interface ProcessKeyResult {
  /** Resulting word after applying the key */
  word: string;
  /** Whether the IME intercepted/transformed the word (true) or simply appended the key (false) */
  transformed: boolean;
  /** Whether a double-key undo just occurred */
  undone: boolean;
}

/**
 * Processes a single printable key against the active Vietnamese word buffer.
 * Stateless and pure — works identically in browser DOM and unit tests.
 */
export function processVietnameseKey(
  currentWord: string,
  key: string,
  method: InputMethod,
  toneStyle: ToneStyle,
  recentlyUndoneKey?: string | null
): ProcessKeyResult {
  const actions = getKeyActions(method, key);
  const chars = Array.from(currentWord);

  // If no modifier actions for this key, just append and re-harmonize (uo + tone placement!)
  if (actions.length === 0) {
    const nextChars = [...chars, key];
    harmonizeUoCompound(nextChars, toneStyle);
    const normalized = normalizeWordTonePosition(nextChars.join(''), toneStyle);
    return {
      word: normalized,
      transformed: normalized !== currentWord + key,
      undone: false,
    };
  }

  // Prevent immediate re-trigger on the exact key that was just undone (e.g. aaaa -> aaa)
  const keyNorm = key.toLowerCase();
  if (recentlyUndoneKey && recentlyUndoneKey === keyNorm) {
    const nextChars = [...chars, key];
    const normalized = normalizeWordTonePosition(nextChars.join(''), toneStyle);
    return { word: normalized, transformed: false, undone: false };
  }

  for (const action of actions) {
    // 1. Standalone Telex bracket vowels [ -> ơ, ] -> ư
    if (action.type === 'standalone-vowel') {
      const ch = key === '{' || key === '}' ? action.char.toUpperCase() : action.char;
      const nextChars = [...chars, ch];
      const normalized = normalizeWordTonePosition(nextChars.join(''), toneStyle);
      return { word: normalized, transformed: true, undone: false };
    }

    // 2. d -> đ (and đ + d -> dd double-key undo)
    if (action.type === 'd-bar') {
      // Find a 'd'/'D' or 'đ'/'Đ' in the onset (index 0, or last char for adjacent dd)
      // Check undo first: if there is already a 'đ' / 'Đ'
      const dBarIdx = findLastIndex(chars, (c) => c === 'đ' || c === 'Đ');
      if (dBarIdx !== -1 && (dBarIdx === 0 || dBarIdx === chars.length - 1)) {
        const wasUpper = chars[dBarIdx] === 'Đ';
        chars[dBarIdx] = wasUpper ? 'D' : 'd';
        chars.push(key);
        return { word: chars.join(''), transformed: true, undone: true };
      }

      // Apply d -> đ only when 'd' is at index 0 (valid onset) or immediately preceding char
      const dIdx =
        chars.length > 0 && (chars[0] === 'd' || chars[0] === 'D')
          ? 0
          : chars.length > 0 && (chars[chars.length - 1] === 'd' || chars[chars.length - 1] === 'D')
            ? chars.length - 1
            : -1;

      if (dIdx !== -1) {
        const wasUpper = chars[dIdx] === 'D';
        chars[dIdx] = wasUpper ? 'Đ' : 'đ';
        return { word: chars.join(''), transformed: true, undone: false };
      }
      // No 'd' to transform: fall through to append literal key
      break;
    }

    // 3. Tone marks (sắc, huyền, hỏi, ngã, nặng)
    if (action.type === 'tone') {
      const parts = analyzeSyllable(chars);
      if (parts.vowelIndices.length === 0) {
        break; // No vowels -> append literal key
      }

      const currentTone = extractCurrentTone(chars);
      if (currentTone === action.tone) {
        // Double-key undo! e.g. ass -> as, a11 -> a1
        clearAllTones(chars);
        chars.push(key);
        return { word: chars.join(''), transformed: true, undone: true };
      }

      const targetIdx = chooseToneTargetIndex(chars, parts, toneStyle);
      if (targetIdx === -1) break;

      clearAllTones(chars);
      const m = getVowelMeta(chars[targetIdx])!;
      chars[targetIdx] = composeVowel({ ...m, tone: action.tone });
      return { word: chars.join(''), transformed: true, undone: false };
    }

    // 4. Remove tone (z in Telex, 0 in VNI)
    if (action.type === 'remove-tone') {
      const currentTone = extractCurrentTone(chars);
      if (currentTone !== 0) {
        clearAllTones(chars);
        return { word: chars.join(''), transformed: true, undone: false };
      }
      break; // No tone to remove -> append literal 'z' or '0'
    }

    // 5. Circumflex (aa -> â, ee -> ê, oo -> ô, VNI 6, VIQR ^)
    if (action.type === 'circumflex') {
      const allowedBases: BaseVowel[] = action.base ? [action.base] : ['a', 'e', 'o'];

      // Search rime vowels (or any vowel in word) from right to left for matching base
      const targetIdx = findLastIndex(chars, (c) => {
        const m = getVowelMeta(c);
        return !!m && allowedBases.includes(m.base);
      });

      if (targetIdx !== -1) {
        const m = getVowelMeta(chars[targetIdx])!;
        if (m.shape === 'circumflex') {
          // Double-key undo! aaa -> aa, eee -> ee, ooo -> oo, a66 -> a6
          chars[targetIdx] = composeVowel({ ...m, shape: 'plain' });
          chars.push(key);
          const normalized = normalizeWordTonePosition(chars.join(''), toneStyle);
          return { word: normalized, transformed: true, undone: true };
        }
        chars[targetIdx] = composeVowel({ ...m, shape: 'circumflex' });
        const normalized = normalizeWordTonePosition(chars.join(''), toneStyle);
        return { word: normalized, transformed: true, undone: false };
      }
      break;
    }

    // 6. Breve only (VNI 8, VIQR () -> a -> ă
    if (action.type === 'breve') {
      const targetIdx = findLastIndex(chars, (c) => {
        const m = getVowelMeta(c);
        return !!m && m.base === 'a';
      });
      if (targetIdx !== -1) {
        const m = getVowelMeta(chars[targetIdx])!;
        if (m.shape === 'breve') {
          chars[targetIdx] = composeVowel({ ...m, shape: 'plain' });
          chars.push(key);
          return { word: normalizeWordTonePosition(chars.join(''), toneStyle), transformed: true, undone: true };
        }
        chars[targetIdx] = composeVowel({ ...m, shape: 'breve' });
        return { word: normalizeWordTonePosition(chars.join(''), toneStyle), transformed: true, undone: false };
      }
      break;
    }

    // 7. Horn (VNI 7, VIQR +/*) or Horn/Breve (Telex w, Simple Telex w)
    if (action.type === 'horn' || action.type === 'horn-or-breve') {
      const allowBreve = action.type === 'horn-or-breve';
      const allowStandaloneU = action.type === 'horn-or-breve' && action.allowStandaloneU;
      const parts = analyzeSyllable(chars);

      // Check for uo / ươ cluster (NOT after onset "qu"!)
      if (!parts.isQuOnset && parts.vowelIndices.length >= 2) {
        for (let k = 0; k < parts.vowelIndices.length - 1; k++) {
          const i0 = parts.vowelIndices[k];
          const i1 = parts.vowelIndices[k + 1];
          const m0 = getVowelMeta(chars[i0])!;
          const m1 = getVowelMeta(chars[i1])!;

          if (m0.base === 'u' && m1.base === 'o') {
            // Double-key undo if already ươ
            if (m0.shape === 'horn' && m1.shape === 'horn') {
              chars[i0] = composeVowel({ ...m0, shape: 'plain' });
              chars[i1] = composeVowel({ ...m1, shape: 'plain' });
              chars.push(key);
              return {
                word: normalizeWordTonePosition(chars.join(''), toneStyle),
                transformed: true,
                undone: true,
              };
            }
            // Convert uo -> ươ! (handles dduowcj, duocwj, nguoiwf, etc.)
            chars[i0] = composeVowel({ ...m0, shape: 'horn' });
            chars[i1] = composeVowel({ ...m1, shape: 'horn' });
            return {
              word: normalizeWordTonePosition(chars.join(''), toneStyle),
              transformed: true,
              undone: false,
            };
          }
        }
      }

      // Check rime vowels from right to left for o, u (and a if allowBreve)
      // Note: if isQuOnset is true, `parts.vowelIndices` EXCLUDES the 'u' of 'qu',
      // so `quow` automatically targets 'o' -> `quơ`!
      const candidateIndices = parts.vowelIndices.length > 0
        ? parts.vowelIndices
        : chars.map((_, idx) => idx);

      for (let k = candidateIndices.length - 1; k >= 0; k--) {
        const idx = candidateIndices[k];
        const m = getVowelMeta(chars[idx]);
        if (!m) continue;

        if (m.base === 'o' || m.base === 'u') {
          // If isQuOnset and this is the 'u' of 'qu' (when user typed just 'quw'), skip transforming 'u'
          if (parts.isQuOnset && m.base === 'u' && idx > 0 && chars[idx - 1].toLowerCase() === 'q') {
            continue;
          }

          if (m.shape === 'horn') {
            // Undo horn!
            // Special case: if Telex standalone 'ư' (typed via single 'w') followed by 'w' -> 'w'
            if (allowStandaloneU && chars.length === 1 && m.base === 'u' && m.tone === 0) {
              return { word: m.upper ? 'W' : 'w', transformed: true, undone: true };
            }
            chars[idx] = composeVowel({ ...m, shape: 'plain' });
            chars.push(key);
            return {
              word: normalizeWordTonePosition(chars.join(''), toneStyle),
              transformed: true,
              undone: true,
            };
          }

          chars[idx] = composeVowel({ ...m, shape: 'horn' });
          return {
            word: normalizeWordTonePosition(chars.join(''), toneStyle),
            transformed: true,
            undone: false,
          };
        }

        if (allowBreve && m.base === 'a') {
          if (m.shape === 'breve') {
            chars[idx] = composeVowel({ ...m, shape: 'plain' });
            chars.push(key);
            return {
              word: normalizeWordTonePosition(chars.join(''), toneStyle),
              transformed: true,
              undone: true,
            };
          }
          chars[idx] = composeVowel({ ...m, shape: 'breve' });
          return {
            word: normalizeWordTonePosition(chars.join(''), toneStyle),
            transformed: true,
            undone: false,
          };
        }
      }

      // Standard Telex standalone 'w' -> 'ư' (when no a/o/u target exists)
      if (allowStandaloneU) {
        const isUpper = key === 'W';
        const nextChars = [...chars, isUpper ? 'Ư' : 'ư'];
        return {
          word: normalizeWordTonePosition(nextChars.join(''), toneStyle),
          transformed: true,
          undone: false,
        };
      }
      break;
    }
  }

  // Fallback: append literal key and harmonize uo + tone placement (e.g., hóa + n -> hoán, đư + o -> đươ)
  const nextChars = [...chars, key];
  harmonizeUoCompound(nextChars, toneStyle);
  const normalized = normalizeWordTonePosition(nextChars.join(''), toneStyle);
  return {
    word: normalized,
    transformed: normalized !== currentWord + key,
    undone: false,
  };
}

/**
 * Convenience helper to simulate typing an entire sequence of raw keystrokes.
 */
export function typeSequence(
  keys: string,
  method: InputMethod = 'telex',
  toneStyle: ToneStyle = 'modern'
): string {
  let word = '';
  let lastUndone: string | null = null;
  for (const ch of keys) {
    const res = processVietnameseKey(word, ch, method, toneStyle, lastUndone);
    word = res.word;
    lastUndone = res.undone ? ch.toLowerCase() : null;
  }
  return word;
}

function findLastIndex<T>(arr: T[], pred: (item: T) => boolean): number {
  for (let i = arr.length - 1; i >= 0; i--) {
    if (pred(arr[i])) return i;
  }
  return -1;
}
