// NétViệt — Pure Client-Side Vietnamese IME Engine & Charset Converter
// Zero external dependencies, zero network calls, O(word_length) keystroke processing.

export type NetVietInputMethod = 'telex' | 'vni' | 'simple_telex' | 'viqr';
export type NetVietCharset = 'unicode' | 'tcvn3' | 'vni_win' | 'unicode_nfd' | 'viqr';
export type NetVietToneStyle = 'modern' | 'traditional';
export type NetVietCaseMode = 'upper' | 'lower' | 'sentence' | 'title';

export type VowelBase = 'a' | 'e' | 'i' | 'o' | 'u' | 'y';
export type VowelMod = '' | '^' | '(' | 'w'; // '' plain, '^' circumflex, '(' breve, 'w' horn
export type ToneIndex = 0 | 1 | 2 | 3 | 4 | 5; // 0:ngang, 1:sắc, 2:huyền, 3:hỏi, 4:ngã, 5:nặng

export interface VowelInfo {
  base: VowelBase;
  mod: VowelMod;
  tone: ToneIndex;
  upper: boolean;
}

export interface NetVietUndoState {
  prevWord: string;
  triggerKey: string;
  kind: 'tone' | 'mod' | 'd' | 'standalone_w' | 'auto_uo';
}

export interface KeystrokeResult {
  word: string;
  transformed: boolean;
  undone: boolean;
  undoState: NetVietUndoState | null;
}

// 12 Vietnamese vowels × 6 tones (lowercase)
const VOWEL_MATRIX: Record<string, readonly [string, string, string, string, string, string]> = {
  'a:': ['a', 'á', 'à', 'ả', 'ã', 'ạ'],
  'a:^': ['â', 'ấ', 'ầ', 'ẩ', 'ẫ', 'ậ'],
  'a:(': ['ă', 'ắ', 'ằ', 'ẳ', 'ẵ', 'ặ'],
  'e:': ['e', 'é', 'è', 'ẻ', 'ẽ', 'ẹ'],
  'e:^': ['ê', 'ế', 'ề', 'ể', 'ễ', 'ệ'],
  'i:': ['i', 'í', 'ì', 'ỉ', 'ĩ', 'ị'],
  'o:': ['o', 'ó', 'ò', 'ỏ', 'õ', 'ọ'],
  'o:^': ['ô', 'ố', 'ồ', 'ổ', 'ỗ', 'ộ'],
  'o:w': ['ơ', 'ớ', 'ờ', 'ở', 'ỡ', 'ợ'],
  'u:': ['u', 'ú', 'ù', 'ủ', 'ũ', 'ụ'],
  'u:w': ['ư', 'ứ', 'ừ', 'ử', 'ữ', 'ự'],
  'y:': ['y', 'ý', 'ỳ', 'ỷ', 'ỹ', 'ỵ'],
};

const CHAR_TO_VOWEL = new Map<string, VowelInfo>();

for (const [key, chars] of Object.entries(VOWEL_MATRIX)) {
  const [base, mod] = key.split(':') as [VowelBase, VowelMod];
  chars.forEach((ch, toneIdx) => {
    const tone = toneIdx as ToneIndex;
    CHAR_TO_VOWEL.set(ch, { base, mod, tone, upper: false });
    const upperCh = ch.toUpperCase();
    CHAR_TO_VOWEL.set(upperCh, { base, mod, tone, upper: true });
  });
}

export function getVowelInfo(ch: string): VowelInfo | null {
  return CHAR_TO_VOWEL.get(ch) ?? null;
}

export function buildVowelChar(info: VowelInfo): string {
  const row = VOWEL_MATRIX[`${info.base}:${info.mod}`];
  if (!row) {
    const fallback = VOWEL_MATRIX[`${info.base}:`][info.tone];
    return info.upper ? fallback.toUpperCase() : fallback;
  }
  const ch = row[info.tone];
  return info.upper ? ch.toUpperCase() : ch;
}

export function isVietnameseLetter(ch: string): boolean {
  if (!ch || ch.length !== 1) return false;
  if (CHAR_TO_VOWEL.has(ch)) return true;
  if (ch === 'đ' || ch === 'Đ') return true;
  return /^[a-zA-Z]$/.test(ch);
}

interface ParsedSyllable {
  chars: string[];
  onsetEnd: number; // index where vowel nucleus starts (after qu/gi adjustment)
  vowelIndices: number[]; // indices in chars belonging to the vowel nucleus
  hasCoda: boolean;
}

function parseSyllableParts(word: string): ParsedSyllable {
  const chars = Array.from(word);
  const n = chars.length;

  // Find first raw vowel index
  let firstRawVowel = -1;
  for (let i = 0; i < n; i++) {
    if (CHAR_TO_VOWEL.has(chars[i])) {
      firstRawVowel = i;
      break;
    }
  }

  if (firstRawVowel === -1) {
    return { chars, onsetEnd: n, vowelIndices: [], hasCoda: false };
  }

  let vowelStart = firstRawVowel;

  // Handle 'qu' onset: 'u' is part of consonant onset if followed by another vowel
  if (
    vowelStart > 0 &&
    chars[vowelStart - 1].toLowerCase() === 'q' &&
    CHAR_TO_VOWEL.get(chars[vowelStart])?.base === 'u' &&
    vowelStart + 1 < n &&
    CHAR_TO_VOWEL.has(chars[vowelStart + 1])
  ) {
    vowelStart += 1;
  }

  // Handle 'gi' onset: 'i' is part of consonant onset if followed by another vowel
  if (
    vowelStart > 0 &&
    chars[vowelStart - 1].toLowerCase() === 'g' &&
    CHAR_TO_VOWEL.get(chars[vowelStart])?.base === 'i' &&
    vowelStart + 1 < n &&
    CHAR_TO_VOWEL.has(chars[vowelStart + 1])
  ) {
    vowelStart += 1;
  }

  const vowelIndices: number[] = [];
  let i = vowelStart;
  while (i < n && CHAR_TO_VOWEL.has(chars[i])) {
    vowelIndices.push(i);
    i++;
  }

  const hasCoda = i < n;
  return { chars, onsetEnd: vowelStart, vowelIndices, hasCoda };
}

function isQuOnset(chars: string[], uIndex: number): boolean {
  return (
    uIndex > 0 &&
    chars[uIndex - 1].toLowerCase() === 'q' &&
    CHAR_TO_VOWEL.get(chars[uIndex])?.base === 'u'
  );
}

/**
 * Determine which index within `vowelIndices` should hold the tone mark.
 */
function pickToneTargetPosition(
  chars: string[],
  vowelIndices: number[],
  hasCoda: boolean,
  toneStyle: NetVietToneStyle
): number {
  const count = vowelIndices.length;
  if (count === 0) return -1;
  if (count === 1) return vowelIndices[0];

  const infos = vowelIndices.map((idx) => CHAR_TO_VOWEL.get(chars[idx])!);

  // Rule 1: Any vowel with ê or ơ always takes the tone (tiến, người, được, thuở, quyết, kiểu)
  for (let k = 0; k < count; k++) {
    if ((infos[k].base === 'e' && infos[k].mod === '^') || (infos[k].base === 'o' && infos[k].mod === 'w')) {
      return vowelIndices[k];
    }
  }

  // Rule 2: Any vowel with â, ă, ô takes the tone when paired (tuấn, hoặc, muộn, bầu, cây)
  for (let k = 0; k < count; k++) {
    if (infos[k].mod === '^' || infos[k].mod === '(') {
      return vowelIndices[k];
    }
  }

  // Rule 3: 3+ vowels (triphthongs: oai, oay, uôi, ươi, iêu, yêu, uya, uyu...) -> middle vowel
  if (count >= 3) {
    return vowelIndices[1];
  }

  // Rule 4: Exactly 2 vowels
  const b0 = infos[0].base;
  const b1 = infos[1].base;
  const pair = b0 + b1;

  // Closed syllable (has coda consonant) -> ALWAYS second vowel (hoán, toán, tuân, hiền, cuốn)
  if (hasCoda) {
    return vowelIndices[1];
  }

  // Open syllable: oa, oe, uy depend on toneStyle (modern: oà/oé/uý vs traditional: òa/óe/úy)
  if (pair === 'oa' || pair === 'oe' || pair === 'uy') {
    return toneStyle === 'modern' ? vowelIndices[1] : vowelIndices[0];
  }

  // Open syllable: ia, ua, ưa -> first vowel (mía, múa, mưa, của)
  if (pair === 'ia' || pair === 'ua') {
    return vowelIndices[0];
  }

  // Intermediate typing diphthongs iê/uô/ươ already handled by Rule 1/2,
  // fallback for uo (before horn/circumflex) or ie -> second vowel if uo/ie? Actually plain uo without mod: index 1 when horn applied, index 0 otherwise
  if (pair === 'uo' && infos[0].mod === 'w') {
    return vowelIndices[1];
  }

  // Offglide diphthongs (ai, ao, au, ay, eo, iu, oi, ui, ưi, ưu...) -> first vowel
  return vowelIndices[0];
}

function getCurrentTone(chars: string[]): { index: number; tone: ToneIndex } {
  for (let i = 0; i < chars.length; i++) {
    const info = CHAR_TO_VOWEL.get(chars[i]);
    if (info && info.tone !== 0) {
      return { index: i, tone: info.tone };
    }
  }
  return { index: -1, tone: 0 };
}

/**
 * Re-place any existing tone in the syllable onto the canonical vowel nucleus
 * (e.g., hóa + n -> hoán, hòa + n -> hoàn).
 */
export function rebalanceSyllableTone(word: string, toneStyle: NetVietToneStyle): string {
  const parsed = parseSyllableParts(word);
  if (parsed.vowelIndices.length === 0) return word;

  const existing = getCurrentTone(parsed.chars);
  if (existing.tone === 0) return word;

  const targetIdx = pickToneTargetPosition(
    parsed.chars,
    parsed.vowelIndices,
    parsed.hasCoda,
    toneStyle
  );
  if (targetIdx === -1 || targetIdx === existing.index) return word;

  const nextChars = [...parsed.chars];
  const oldInfo = CHAR_TO_VOWEL.get(nextChars[existing.index])!;
  nextChars[existing.index] = buildVowelChar({ ...oldInfo, tone: 0 });

  const newInfo = CHAR_TO_VOWEL.get(nextChars[targetIdx])!;
  nextChars[targetIdx] = buildVowelChar({ ...newInfo, tone: existing.tone });

  return nextChars.join('');
}

function applyToneToWord(
  word: string,
  tone: ToneIndex,
  toneStyle: NetVietToneStyle,
  rawKey: string
): KeystrokeResult | null {
  const parsed = parseSyllableParts(word);
  if (parsed.vowelIndices.length === 0) return null;

  const existing = getCurrentTone(parsed.chars);
  const nextChars = [...parsed.chars];

  // Clear tone key (z / 0)
  if (tone === 0) {
    if (existing.tone === 0) return null;
    const oldInfo = CHAR_TO_VOWEL.get(nextChars[existing.index])!;
    nextChars[existing.index] = buildVowelChar({ ...oldInfo, tone: 0 });
    return {
      word: nextChars.join(''),
      transformed: true,
      undone: false,
      undoState: { prevWord: word, triggerKey: rawKey, kind: 'tone' },
    };
  }

  // Same tone pressed again -> double-key undo (ass -> as, a11 -> a1)
  if (existing.tone === tone) {
    const oldInfo = CHAR_TO_VOWEL.get(nextChars[existing.index])!;
    nextChars[existing.index] = buildVowelChar({ ...oldInfo, tone: 0 });
    return {
      word: nextChars.join('') + rawKey,
      transformed: true,
      undone: true,
      undoState: null,
    };
  }

  // Remove old tone if any
  if (existing.index !== -1) {
    const oldInfo = CHAR_TO_VOWEL.get(nextChars[existing.index])!;
    nextChars[existing.index] = buildVowelChar({ ...oldInfo, tone: 0 });
  }

  const targetIdx = pickToneTargetPosition(
    nextChars,
    parsed.vowelIndices,
    parsed.hasCoda,
    toneStyle
  );
  if (targetIdx === -1) return null;

  const targetInfo = CHAR_TO_VOWEL.get(nextChars[targetIdx])!;
  nextChars[targetIdx] = buildVowelChar({ ...targetInfo, tone });

  return {
    word: nextChars.join(''),
    transformed: true,
    undone: false,
    undoState: { prevWord: word, triggerKey: rawKey, kind: 'tone' },
  };
}

function applyDStroke(word: string, rawKey: string): KeystrokeResult | null {
  if (!word) return null;
  const chars = Array.from(word);
  const first = chars[0];
  if (first === 'd' || first === 'D') {
    // Only transform if onset is just 'd' (no invalid cluster like 'bd')
    chars[0] = first === 'D' ? 'Đ' : 'đ';
    return {
      word: chars.join(''),
      transformed: true,
      undone: false,
      undoState: { prevWord: word, triggerKey: rawKey, kind: 'd' },
    };
  }
  if (first === 'đ' || first === 'Đ') {
    // Double-key undo: ddd -> dd, d99 -> d9
    chars[0] = first === 'Đ' ? 'D' : 'd';
    return {
      word: chars.join('') + rawKey,
      transformed: true,
      undone: true,
      undoState: null,
    };
  }
  return null;
}

function applyCircumflex(
  word: string,
  targetBases: VowelBase[],
  toneStyle: NetVietToneStyle,
  rawKey: string
): KeystrokeResult | null {
  const chars = Array.from(word);
  // Search right-to-left for a matching vowel
  for (let i = chars.length - 1; i >= 0; i--) {
    const info = CHAR_TO_VOWEL.get(chars[i]);
    if (!info || !targetBases.includes(info.base)) continue;

    if (info.mod === '^') {
      // Double-key undo: aaa -> aa, eee -> ee, ooo -> oo, a66 -> a6
      chars[i] = buildVowelChar({ ...info, mod: '' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
        transformed: true,
        undone: true,
        undoState: null,
      };
    }

    chars[i] = buildVowelChar({ ...info, mod: '^' });
    return {
      word: rebalanceSyllableTone(chars.join(''), toneStyle),
      transformed: true,
      undone: false,
      undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
    };
  }
  return null;
}

function applyBreve(
  word: string,
  toneStyle: NetVietToneStyle,
  rawKey: string
): KeystrokeResult | null {
  const chars = Array.from(word);
  for (let i = chars.length - 1; i >= 0; i--) {
    const info = CHAR_TO_VOWEL.get(chars[i]);
    if (!info || info.base !== 'a') continue;

    if (info.mod === '(') {
      chars[i] = buildVowelChar({ ...info, mod: '' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
        transformed: true,
        undone: true,
        undoState: null,
      };
    }

    chars[i] = buildVowelChar({ ...info, mod: '(' });
    return {
      word: rebalanceSyllableTone(chars.join(''), toneStyle),
      transformed: true,
      undone: false,
      undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
    };
  }
  return null;
}

/**
 * Apply horn (ơ, ư, ươ) — and in Telex/Simple Telex also breve (ă) via 'w'.
 * Handles uo + w -> ươ (dduowcj, dduwocj, duocwj -> được; nguoiwf -> người)
 * while respecting qu onset (quow -> quơ, never qươ).
 */
function applyHornOrBreve(
  word: string,
  allowBreveA: boolean,
  allowStandaloneW: boolean,
  toneStyle: NetVietToneStyle,
  rawKey: string,
  lastUndo?: NetVietUndoState | null
): KeystrokeResult | null {
  const chars = Array.from(word);
  const n = chars.length;

  // 1. Check for 'uo' pair (NOT preceded by 'q'!) -> compound 'ươ'
  for (let i = 0; i < n - 1; i++) {
    const infU = CHAR_TO_VOWEL.get(chars[i]);
    const infO = CHAR_TO_VOWEL.get(chars[i + 1]);
    if (infU && infO && infU.base === 'u' && infO.base === 'o' && !isQuOnset(chars, i)) {
      if (infU.mod === 'w' && infO.mod === 'w') {
        // If 'ươ' was just auto-upgraded from 'ư + o' (e.g. VNI d9u7o7, VIQR ddu+o+, Telex dduwow),
        // treat this confirming horn key as keeping 'ươ' (a subsequent horn key will undo).
        if (lastUndo?.kind === 'auto_uo') {
          return {
            word,
            transformed: true,
            undone: false,
            undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
          };
        }
        // Double-key undo: uoww -> uow, uo77 -> uo7
        chars[i] = buildVowelChar({ ...infU, mod: '' });
        chars[i + 1] = buildVowelChar({ ...infO, mod: '' });
        return {
          word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
          transformed: true,
          undone: true,
          undoState: null,
        };
      }
      chars[i] = buildVowelChar({ ...infU, mod: 'w' });
      chars[i + 1] = buildVowelChar({ ...infO, mod: 'w' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle),
        transformed: true,
        undone: false,
        undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
      };
    }
  }

  // 2. Check for 'oa' pair when breve is allowed (hoawcj -> hoặc, xoawn -> xoăn) -> horn/breve goes to 'a' (ă), NOT 'o'
  if (allowBreveA) {
    for (let i = 0; i < n - 1; i++) {
      const infO = CHAR_TO_VOWEL.get(chars[i]);
      const infA = CHAR_TO_VOWEL.get(chars[i + 1]);
      if (infO && infA && infO.base === 'o' && infA.base === 'a') {
        if (infA.mod === '(') {
          chars[i + 1] = buildVowelChar({ ...infA, mod: '' });
          return {
            word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
            transformed: true,
            undone: true,
            undoState: null,
          };
        }
        chars[i + 1] = buildVowelChar({ ...infA, mod: '(' });
        return {
          word: rebalanceSyllableTone(chars.join(''), toneStyle),
          transformed: true,
          undone: false,
          undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
        };
      }
    }
  }

  // 3. Check for 'ua' pair NOT after 'q' (muaw -> mưa, cuaw -> cửa) -> horn 'u' to 'ư'
  for (let i = 0; i < n - 1; i++) {
    const infU = CHAR_TO_VOWEL.get(chars[i]);
    const infA = CHAR_TO_VOWEL.get(chars[i + 1]);
    if (infU && infA && infU.base === 'u' && infA.base === 'a' && !isQuOnset(chars, i)) {
      if (infU.mod === 'w') {
        chars[i] = buildVowelChar({ ...infU, mod: '' });
        return {
          word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
          transformed: true,
          undone: true,
          undoState: null,
        };
      }
      chars[i] = buildVowelChar({ ...infU, mod: 'w' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle),
        transformed: true,
        undone: false,
        undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
      };
    }
  }

  // 4. Single eligible vowel right-to-left: o -> ơ, u -> ư (skip u in qu+vowel), a -> ă (if allowBreveA)
  for (let i = n - 1; i >= 0; i--) {
    const info = CHAR_TO_VOWEL.get(chars[i]);
    if (!info) continue;

    // Skip 'u' if it is part of 'qu' onset followed by another vowel (quow -> quơ, quaw -> quă)
    if (info.base === 'u' && isQuOnset(chars, i) && i + 1 < n && CHAR_TO_VOWEL.has(chars[i + 1])) {
      continue;
    }

    if (info.base === 'o' || info.base === 'u') {
      if (info.mod === 'w') {
        chars[i] = buildVowelChar({ ...info, mod: '' });
        return {
          word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
          transformed: true,
          undone: true,
          undoState: null,
        };
      }
      chars[i] = buildVowelChar({ ...info, mod: 'w' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle),
        transformed: true,
        undone: false,
        undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
      };
    }

    if (allowBreveA && info.base === 'a') {
      if (info.mod === '(') {
        chars[i] = buildVowelChar({ ...info, mod: '' });
        return {
          word: rebalanceSyllableTone(chars.join(''), toneStyle) + rawKey,
          transformed: true,
          undone: true,
          undoState: null,
        };
      }
      chars[i] = buildVowelChar({ ...info, mod: '(' });
      return {
        word: rebalanceSyllableTone(chars.join(''), toneStyle),
        transformed: true,
        undone: false,
        undoState: { prevWord: word, triggerKey: rawKey, kind: 'mod' },
      };
    }
  }

  // 5. Standalone 'w' -> 'ư' (Telex only, not Simple Telex)
  if (allowStandaloneW && (rawKey === 'w' || rawKey === 'W')) {
    // Only allow if word is empty or ends in consonant (not already a vowel)
    const lastChar = chars[n - 1];
    if (!lastChar || !CHAR_TO_VOWEL.has(lastChar)) {
      const hornU = rawKey === 'W' ? 'Ư' : 'ư';
      return {
        word: word + hornU,
        transformed: true,
        undone: false,
        undoState: { prevWord: word, triggerKey: rawKey, kind: 'standalone_w' },
      };
    }
  }

  return null;
}

/**
 * Main incremental keystroke processor for NétViệt IME.
 */
export function processNetVietKeystroke(
  currentWord: string,
  key: string,
  options: {
    method: NetVietInputMethod;
    toneStyle: NetVietToneStyle;
    lastUndo?: NetVietUndoState | null;
  }
): KeystrokeResult {
  const { method, toneStyle, lastUndo } = options;
  const lower = key.toLowerCase();

  // Handle immediate standalone 'w' undo (w -> ư -> ww -> w)
  if (
    lastUndo &&
    lastUndo.kind === 'standalone_w' &&
    lastUndo.triggerKey.toLowerCase() === lower
  ) {
    return {
      word: lastUndo.prevWord + key,
      transformed: true,
      undone: true,
      undoState: null,
    };
  }

  let res: KeystrokeResult | null = null;

  if (method === 'telex' || method === 'simple_telex') {
    const isFullTelex = method === 'telex';

    if (lower === 'd' && currentWord.length > 0) {
      res = applyDStroke(currentWord, key);
    } else if (lower === 'a' || lower === 'e' || lower === 'o') {
      // Only trigger circumflex if that vowel already exists in currentWord
      const hasMatchingVowel = Array.from(currentWord).some((ch) => {
        const info = CHAR_TO_VOWEL.get(ch);
        return info && info.base === lower;
      });
      if (hasMatchingVowel) {
        // Special check: do not transform 'o' into 'ô' if immediately preceded by 'ư' (that's dduwo -> đươ!)
        const lastCh = currentWord.slice(-1);
        const lastInfo = CHAR_TO_VOWEL.get(lastCh);
        if (lower === 'o' && lastInfo && lastInfo.base === 'u' && lastInfo.mod === 'w') {
          res = null;
        } else {
          res = applyCircumflex(currentWord, [lower as VowelBase], toneStyle, key);
        }
      }
    } else if (lower === 'w') {
      res = applyHornOrBreve(currentWord, true, isFullTelex, toneStyle, key, lastUndo);
    } else if (lower === 's') {
      res = applyToneToWord(currentWord, 1, toneStyle, key);
    } else if (lower === 'f') {
      res = applyToneToWord(currentWord, 2, toneStyle, key);
    } else if (lower === 'r') {
      res = applyToneToWord(currentWord, 3, toneStyle, key);
    } else if (lower === 'x') {
      res = applyToneToWord(currentWord, 4, toneStyle, key);
    } else if (lower === 'j') {
      res = applyToneToWord(currentWord, 5, toneStyle, key);
    } else if (lower === 'z') {
      res = applyToneToWord(currentWord, 0, toneStyle, key);
    }
  } else if (method === 'vni') {
    if (key === '9' && currentWord.length > 0) {
      res = applyDStroke(currentWord, key);
    } else if (key === '6') {
      res = applyCircumflex(currentWord, ['a', 'e', 'o'], toneStyle, key);
    } else if (key === '7') {
      res = applyHornOrBreve(currentWord, false, false, toneStyle, key, lastUndo);
    } else if (key === '8') {
      res = applyBreve(currentWord, toneStyle, key);
    } else if (key === '1') {
      res = applyToneToWord(currentWord, 1, toneStyle, key);
    } else if (key === '2') {
      res = applyToneToWord(currentWord, 2, toneStyle, key);
    } else if (key === '3') {
      res = applyToneToWord(currentWord, 3, toneStyle, key);
    } else if (key === '4') {
      res = applyToneToWord(currentWord, 4, toneStyle, key);
    } else if (key === '5') {
      res = applyToneToWord(currentWord, 5, toneStyle, key);
    } else if (key === '0') {
      res = applyToneToWord(currentWord, 0, toneStyle, key);
    }
  } else if (method === 'viqr') {
    if (lower === 'd' && currentWord.length > 0) {
      res = applyDStroke(currentWord, key);
    } else if (key === '^') {
      res = applyCircumflex(currentWord, ['a', 'e', 'o'], toneStyle, key);
    } else if (key === '+') {
      res = applyHornOrBreve(currentWord, false, false, toneStyle, key, lastUndo);
    } else if (key === '(') {
      res = applyBreve(currentWord, toneStyle, key);
    } else if (key === "'") {
      res = applyToneToWord(currentWord, 1, toneStyle, key);
    } else if (key === '`') {
      res = applyToneToWord(currentWord, 2, toneStyle, key);
    } else if (key === '?') {
      res = applyToneToWord(currentWord, 3, toneStyle, key);
    } else if (key === '~') {
      res = applyToneToWord(currentWord, 4, toneStyle, key);
    } else if (key === '.') {
      res = applyToneToWord(currentWord, 5, toneStyle, key);
    }
  }

  if (res) {
    return res;
  }

  // No diacritic rule fired — append character normally
  let appended = currentWord + key;

  // Auto-upgrade 'ư + o' -> 'ươ' (handles dduwocj -> được, nguwowi -> người, tuwong -> tương)
  if (lower === 'o' && currentWord.length > 0) {
    const chars = Array.from(currentWord);
    const lastIdx = chars.length - 1;
    const lastInfo = CHAR_TO_VOWEL.get(chars[lastIdx]);
    if (lastInfo && lastInfo.base === 'u' && lastInfo.mod === 'w' && !isQuOnset(chars, lastIdx)) {
      const hornO = key === 'O' ? 'Ơ' : 'ơ';
      appended = currentWord + hornO;
      const rebalanced = rebalanceSyllableTone(appended, toneStyle);
      return {
        word: rebalanced,
        transformed: true,
        undone: false,
        undoState: { prevWord: currentWord, triggerKey: key, kind: 'auto_uo' },
      };
    }
  }

  // Rebalance existing tone when typing additional letters (e.g., hóa + n -> hoán)
  if (/^[a-zA-Z]$/.test(key)) {
    const rebalanced = rebalanceSyllableTone(appended, toneStyle);
    if (rebalanced !== appended) {
      return {
        word: rebalanced,
        transformed: true,
        undone: false,
        undoState: null,
      };
    }
  }

  return {
    word: appended,
    transformed: false,
    undone: false,
    undoState: null,
  };
}

// ============================================================================
// CHARSET CONVERSION TABLES (Unicode NFC <-> TCVN3 <-> VNI Windows <-> NFD <-> VIQR)
// ============================================================================

const UNICODE_TO_TCVN3: Record<string, string> = {
  // Lowercase
  'à': '\u00B5', 'ả': '\u00B6', 'ã': '\u00B7', 'á': '\u00B8', 'ạ': '\u00B9',
  'ă': '\u00A8', 'ằ': '\u00BB', 'ẳ': '\u00BC', 'ẵ': '\u00BD', 'ắ': '\u00BE', 'ặ': '\u00BF',
  'â': '\u00A9', 'ầ': '\u00C7', 'ẩ': '\u00C8', 'ẫ': '\u00C9', 'ấ': '\u00CA', 'ậ': '\u00CB',
  'đ': '\u00AE',
  'è': '\u00CC', 'ẻ': '\u00CE', 'ẽ': '\u00CF', 'é': '\u00D0', 'ẹ': '\u00D1',
  'ê': '\u00AA', 'ề': '\u00D2', 'ể': '\u00D3', 'ễ': '\u00D4', 'ế': '\u00D5', 'ệ': '\u00D6',
  'ì': '\u00D7', 'ỉ': '\u00D8', 'ĩ': '\u00DC', 'í': '\u00DD', 'ị': '\u00DE',
  'ò': '\u00DF', 'ỏ': '\u00E1', 'õ': '\u00E2', 'ó': '\u00E3', 'ọ': '\u00E4',
  'ô': '\u00AB', 'ồ': '\u00E5', 'ổ': '\u00E6', 'ỗ': '\u00E7', 'ố': '\u00E8', 'ộ': '\u00E9',
  'ơ': '\u00AC', 'ờ': '\u00EA', 'ở': '\u00EB', 'ỡ': '\u00EC', 'ớ': '\u00ED', 'ợ': '\u00EE',
  'ù': '\u00EF', 'ủ': '\u00F1', 'ũ': '\u00F2', 'ú': '\u00F3', 'ụ': '\u00F4',
  'ư': '\u00AD', 'ừ': '\u00F5', 'ử': '\u00F6', 'ữ': '\u00F7', 'ứ': '\u00F8', 'ự': '\u00F9',
  'ỳ': '\u00FA', 'ỷ': '\u00FB', 'ỹ': '\u00FC', 'ý': '\u00FD', 'ỵ': '\u00FE',
  // Uppercase (TCVN3 standard maps uppercase base modified chars, accented uppercase falls back to lowercase slot in ABC fonts)
  'Ă': '\u00A1', 'Â': '\u00A2', 'Ê': '\u00A3', 'Ô': '\u00A4', 'Ơ': '\u00A5', 'Ư': '\u00A6', 'Đ': '\u00A7',
  'À': '\u00B5', 'Ả': '\u00B6', 'Ã': '\u00B7', 'Á': '\u00B8', 'Ạ': '\u00B9',
  'Ằ': '\u00BB', 'Ẳ': '\u00BC', 'Ẵ': '\u00BD', 'Ắ': '\u00BE', 'Ặ': '\u00BF',
  'Ầ': '\u00C7', 'Ẩ': '\u00C8', 'Ẫ': '\u00C9', 'Ấ': '\u00CA', 'Ậ': '\u00CB',
  'È': '\u00CC', 'Ẻ': '\u00CE', 'Ẽ': '\u00CF', 'É': '\u00D0', 'Ẹ': '\u00D1',
  'Ề': '\u00D2', 'Ể': '\u00D3', 'Ễ': '\u00D4', 'Ế': '\u00D5', 'Ệ': '\u00D6',
  'Ì': '\u00D7', 'Ỉ': '\u00D8', 'Ĩ': '\u00DC', 'Í': '\u00DD', 'Ị': '\u00DE',
  'Ò': '\u00DF', 'Ỏ': '\u00E1', 'Õ': '\u00E2', 'Ó': '\u00E3', 'Ọ': '\u00E4',
  'Ồ': '\u00E5', 'Ổ': '\u00E6', 'Ỗ': '\u00E7', 'Ố': '\u00E8', 'Ộ': '\u00E9',
  'Ờ': '\u00EA', 'Ở': '\u00EB', 'Ỡ': '\u00EC', 'Ớ': '\u00ED', 'Ợ': '\u00EE',
  'Ù': '\u00EF', 'Ủ': '\u00F1', 'Ũ': '\u00F2', 'Ú': '\u00F3', 'Ụ': '\u00F4',
  'Ừ': '\u00F5', 'Ử': '\u00F6', 'Ữ': '\u00F7', 'Ứ': '\u00F8', 'Ự': '\u00F9',
  'Ỳ': '\u00FA', 'Ỷ': '\u00FB', 'Ỹ': '\u00FC', 'Ý': '\u00FD', 'Ỵ': '\u00FE',
};

const TCVN3_TO_UNICODE: Record<string, string> = {};
for (const [uni, tcvn] of Object.entries(UNICODE_TO_TCVN3)) {
  if (!TCVN3_TO_UNICODE[tcvn]) {
    TCVN3_TO_UNICODE[tcvn] = uni;
  }
}

const UNICODE_TO_VNI_WIN: Record<string, string> = {
  // a
  'á': 'aù', 'à': 'aø', 'ả': 'aû', 'ã': 'aõ', 'ạ': 'aï',
  'â': 'aâ', 'ấ': 'aá', 'ầ': 'aà', 'ẩ': 'aå', 'ẫ': 'aã', 'ậ': 'aä',
  'ă': 'aê', 'ắ': 'aé', 'ằ': 'aè', 'ẳ': 'aú', 'ẵ': 'aü', 'ặ': 'aë',
  'Á': 'AÙ', 'À': 'AØ', 'Ả': 'AÛ', 'Ã': 'AÕ', 'Ạ': 'AÏ',
  'Â': 'AÂ', 'Ấ': 'AÁ', 'Ầ': 'AÀ', 'Ẩ': 'AÅ', 'Ẫ': 'AÃ', 'Ậ': 'AÄ',
  'Ă': 'AÊ', 'Ắ': 'AÉ', 'Ằ': 'AÈ', 'Ẳ': 'AÚ', 'Ẵ': 'AÜ', 'Ặ': 'AË',
  // e
  'é': 'eù', 'è': 'eø', 'ẻ': 'eû', 'ẽ': 'eõ', 'ẹ': 'eï',
  'ê': 'eâ', 'ế': 'eá', 'ề': 'eà', 'ể': 'eå', 'ễ': 'eã', 'ệ': 'eä',
  'É': 'EÙ', 'È': 'EØ', 'Ẻ': 'EÛ', 'Ẽ': 'EÕ', 'Ẹ': 'EÏ',
  'Ê': 'EÂ', 'Ế': 'EÁ', 'Ề': 'EÀ', 'Ể': 'EÅ', 'Ễ': 'EÃ', 'Ệ': 'EÄ',
  // i
  'í': 'í', 'ì': 'ì', 'ỉ': 'æ', 'ĩ': 'ó', 'ị': 'ò',
  'Í': 'Í', 'Ì': 'Ì', 'Ỉ': 'Æ', 'Ĩ': 'Ó', 'Ị': 'Ò',
  // o
  'ó': 'où', 'ò': 'oø', 'ỏ': 'oû', 'õ': 'oõ', 'ọ': 'oï',
  'ô': 'oâ', 'ố': 'oá', 'ồ': 'oà', 'ổ': 'oå', 'ỗ': 'oã', 'ộ': 'oä',
  'ơ': 'ô', 'ớ': 'ôù', 'ờ': 'ôø', 'ở': 'ôû', 'ỡ': 'ôõ', 'ợ': 'ôï',
  'Ó': 'OÙ', 'Ò': 'OØ', 'Ỏ': 'OÛ', 'Õ': 'OÕ', 'Ọ': 'OÏ',
  'Ô': 'OÂ', 'Ố': 'OÁ', 'Ồ': 'OÀ', 'Ổ': 'OÅ', 'Ỗ': 'OÃ', 'Ộ': 'OÄ',
  'Ơ': 'Ô', 'Ớ': 'ÔÙ', 'Ờ': 'ÔØ', 'Ở': 'ÔÛ', 'Ỡ': 'ÔÕ', 'Ợ': 'ÔÏ',
  // u
  'ú': 'uù', 'ù': 'uø', 'ủ': 'uû', 'ũ': 'uõ', 'ụ': 'uï',
  'ư': 'ö', 'ứ': 'öù', 'ừ': 'öø', 'ử': 'öû', 'ữ': 'öõ', 'ự': 'öï',
  'Ú': 'UÙ', 'Ù': 'UØ', 'Ủ': 'UÛ', 'Ũ': 'UÕ', 'Ụ': 'UÏ',
  'Ư': 'Ö', 'Ứ': 'ÖÙ', 'Ừ': 'ÖØ', 'Ử': 'ÖÛ', 'Ữ': 'ÖÕ', 'Ự': 'ÖÏ',
  // y
  'ý': 'yù', 'ỳ': 'yø', 'ỷ': 'yû', 'ỹ': 'yõ', 'ỵ': 'î',
  'Ý': 'YÙ', 'Ỳ': 'YØ', 'Ỷ': 'YÛ', 'Ỹ': 'YÕ', 'Ỵ': 'Î',
  // d
  'đ': 'ñ', 'Đ': 'Ñ',
};

// Sort VNI keys longest-first for greedy decoding
const VNI_WIN_DECODE_PAIRS: [string, string][] = Object.entries(UNICODE_TO_VNI_WIN)
  .map(([uni, vni]): [string, string] => [vni, uni])
  .sort((a, b) => b[0].length - a[0].length);

const TONE_TO_VIQR = ['', "'", '`', '?', '~', '.'] as const;
const VIQR_TO_TONE: Record<string, ToneIndex> = {
  "'": 1,
  '`': 2,
  '?': 3,
  '~': 4,
  '.': 5,
};

function unicodeToViqr(text: string): string {
  let out = '';
  for (const ch of text.normalize('NFC')) {
    if (ch === 'đ') {
      out += 'dd';
      continue;
    }
    if (ch === 'Đ') {
      out += 'DD';
      continue;
    }
    const info = CHAR_TO_VOWEL.get(ch);
    if (!info) {
      out += ch;
      continue;
    }
    let piece = info.upper ? info.base.toUpperCase() : info.base;
    if (info.mod === '^') piece += '^';
    else if (info.mod === '(') piece += '(';
    else if (info.mod === 'w') piece += '+';
    piece += TONE_TO_VIQR[info.tone];
    out += piece;
  }
  return out;
}

function viqrToUnicode(text: string): string {
  let out = '';
  let i = 0;
  const n = text.length;
  while (i < n) {
    const ch = text[i];
    const next = text[i + 1];

    // dd -> đ, DD -> Đ
    if ((ch === 'd' && next === 'd') || (ch === 'D' && (next === 'D' || next === 'd'))) {
      out += ch === 'D' ? 'Đ' : 'đ';
      i += 2;
      continue;
    }

    const lower = ch.toLowerCase() as VowelBase;
    if (['a', 'e', 'i', 'o', 'u', 'y'].includes(lower)) {
      const upper = ch === ch.toUpperCase();
      let mod: VowelMod = '';
      let tone: ToneIndex = 0;
      let step = 1;

      const c1 = text[i + step];
      if (c1 === '^' && (lower === 'a' || lower === 'e' || lower === 'o')) {
        mod = '^';
        step++;
      } else if (c1 === '(' && lower === 'a') {
        mod = '(';
        step++;
      } else if (c1 === '+' && (lower === 'o' || lower === 'u')) {
        mod = 'w';
        step++;
      }

      const c2 = text[i + step];
      if (c2 && VIQR_TO_TONE[c2]) {
        tone = VIQR_TO_TONE[c2];
        step++;
      }

      if (mod !== '' || tone !== 0) {
        out += buildVowelChar({ base: lower, mod, tone, upper });
        i += step;
        continue;
      }
    }

    out += ch;
    i++;
  }
  return out;
}

function decodeToUnicodeNfc(text: string, from: NetVietCharset): string {
  if (!text) return '';
  if (from === 'unicode') return text.normalize('NFC');
  if (from === 'unicode_nfd') return text.normalize('NFC');
  if (from === 'viqr') return viqrToUnicode(text);
  if (from === 'tcvn3') {
    let out = '';
    for (const ch of text) {
      out += TCVN3_TO_UNICODE[ch] ?? ch;
    }
    return out;
  }
  if (from === 'vni_win') {
    let out = '';
    let i = 0;
    while (i < text.length) {
      let matched = false;
      for (const [vniSeq, uniChar] of VNI_WIN_DECODE_PAIRS) {
        if (text.startsWith(vniSeq, i)) {
          out += uniChar;
          i += vniSeq.length;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out += text[i];
        i++;
      }
    }
    return out;
  }
  return text;
}

export function encodeFromUnicodeNfc(text: string, to: NetVietCharset): string {
  if (!text) return '';
  const nfc = text.normalize('NFC');
  if (to === 'unicode') return nfc;
  if (to === 'unicode_nfd') return nfc.normalize('NFD');
  if (to === 'viqr') return unicodeToViqr(nfc);
  if (to === 'tcvn3') {
    let out = '';
    for (const ch of nfc) {
      out += UNICODE_TO_TCVN3[ch] ?? ch;
    }
    return out;
  }
  if (to === 'vni_win') {
    let out = '';
    for (const ch of nfc) {
      out += UNICODE_TO_VNI_WIN[ch] ?? ch;
    }
    return out;
  }
  return nfc;
}

export function convertCharset(
  text: string,
  from: NetVietCharset,
  to: NetVietCharset
): string {
  if (!text || from === to) return text;
  const uni = decodeToUnicodeNfc(text, from);
  return encodeFromUnicodeNfc(uni, to);
}

export function stripVietnameseDiacritics(text: string): string {
  if (!text) return '';
  let out = '';
  for (const ch of text.normalize('NFC')) {
    if (ch === 'đ') {
      out += 'd';
      continue;
    }
    if (ch === 'Đ') {
      out += 'D';
      continue;
    }
    const info = CHAR_TO_VOWEL.get(ch);
    if (info) {
      out += info.upper ? info.base.toUpperCase() : info.base;
    } else {
      out += ch;
    }
  }
  return out;
}

export function transformTextCase(text: string, mode: NetVietCaseMode): string {
  if (!text) return '';
  if (mode === 'upper') return text.toLocaleUpperCase('vi-VN');
  if (mode === 'lower') return text.toLocaleLowerCase('vi-VN');
  if (mode === 'sentence') {
    const lower = text.toLocaleLowerCase('vi-VN');
    return lower.replace(/(^\s*|[.!?]\s+|\n\s*)(\p{L})/gu, (_, prefix: string, letter: string) => {
      return prefix + letter.toLocaleUpperCase('vi-VN');
    });
  }
  // Title Case
  const lower = text.toLocaleLowerCase('vi-VN');
  return lower.replace(/(^|[\s\-/([{"'.,;:!?])(\p{L})/gu, (_, sep: string, letter: string) => {
    return sep + letter.toLocaleUpperCase('vi-VN');
  });
}

export function applyCasePattern(rawInput: string, target: string): string {
  if (!rawInput || !target) return target;
  const letters = rawInput.replace(/[^a-zA-Z]/g, '');
  if (!letters) return target;

  // ALL CAPS (len >= 2)
  if (letters.length >= 2 && letters === letters.toUpperCase()) {
    return target.toLocaleUpperCase('vi-VN');
  }
  // Capitalized first letter (Ko -> Không)
  if (letters[0] === letters[0].toUpperCase() && letters[0] !== letters[0].toLowerCase()) {
    const first = target.charAt(0).toLocaleUpperCase('vi-VN');
    return first + target.slice(1);
  }
  return target;
}
