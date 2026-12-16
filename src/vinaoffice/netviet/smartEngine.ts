import { composeVowel, getVowelMeta, type ToneIndex } from './imeEngine';
import { applyCasePattern, stripVietnameseDiacritics } from './vietnameseCodec';
import type { MacroItem, MemoryEntry, SpellIssue, SuggestionItem } from './types';

// ── Vietnamese Syllable Orthography Validator (Spellchecker) ─────────────────

const VALID_ONSETS = new Set([
  '',
  'b', 'c', 'ch', 'd', 'đ', 'g', 'gh', 'gi', 'h', 'k', 'kh',
  'l', 'm', 'n', 'ng', 'ngh', 'nh', 'p', 'ph', 'qu', 'r', 's',
  't', 'th', 'tr', 'v', 'x',
]);

const VALID_CODAS = new Set(['', 'c', 'ch', 'm', 'n', 'ng', 'nh', 'p', 't']);
const CHECKED_CODAS = new Set(['c', 'ch', 'p', 't']);

// Comprehensive set of valid tone-stripped Vietnamese rhymes (vần) keeping vowel shapes (ă, â, ê, ô, ơ, ư)
const VALID_RHYMES = new Set([
  // a
  'a', 'ac', 'ach', 'ai', 'am', 'an', 'ang', 'anh', 'ao', 'ap', 'at', 'au', 'ay',
  // ă
  'ăc', 'ăm', 'ăn', 'ăng', 'ăp', 'ăt',
  // â
  'âc', 'âm', 'ân', 'âng', 'âp', 'ât', 'âu', 'ây',
  // e
  'e', 'ec', 'em', 'en', 'eng', 'eo', 'ep', 'et',
  // ê
  'ê', 'êch', 'êm', 'ên', 'ênh', 'êp', 'êt', 'êu',
  // i
  'i', 'ia', 'ic', 'ich', 'iêc', 'iêm', 'iên', 'iêng', 'iêp', 'iêt', 'iêu', 'im', 'in', 'inh', 'ip', 'it', 'iu',
  // o
  'o', 'oa', 'oac', 'oach', 'oai', 'oam', 'oan', 'oang', 'oanh', 'oao', 'oap', 'oat', 'oay',
  'oăc', 'oăm', 'oăn', 'oăng', 'oăt',
  'oc', 'oe', 'oem', 'oen', 'oeo', 'oep', 'oet', 'oi', 'om', 'on', 'ong', 'op', 'ot',
  // ô
  'ô', 'ôc', 'ôi', 'ôm', 'ôn', 'ông', 'ôp', 'ôt',
  // ơ
  'ơ', 'ơc', 'ơi', 'ơm', 'ơn', 'ơp', 'ơt',
  // u
  'u', 'ua', 'uac', 'uai', 'uan', 'uang', 'uao', 'uat', 'uay',
  'uăc', 'uăn', 'uăng', 'uăt',
  'uâc', 'uân', 'uâng', 'uât', 'uây',
  'uc', 'ue', 'uen', 'uet',
  'uê', 'uêch', 'uên', 'uênh', 'uêt',
  'ui', 'um', 'un', 'ung',
  'uôc', 'uôi', 'uôm', 'uôn', 'uông', 'uôt',
  'uơ', 'up', 'ut',
  'uy', 'uya', 'uych', 'uyên', 'uyêt', 'uyn', 'uynh', 'uyp', 'uyt',
  // ư
  'ư', 'ưa', 'ưc', 'ưi', 'ưm', 'ưn', 'ưng',
  'ươc', 'ươi', 'ươm', 'ươn', 'ương', 'ươp', 'ươt', 'ươu',
  'ưp', 'ưt', 'ưu',
  // y
  'y', 'ya', 'ych', 'yêm', 'yên', 'yêt', 'yêu', 'yn', 'ynh', 'yt',
]);

// Special short valid syllables / abbreviations that shouldn't trigger false alarms
const ALLOWLIST_SHORT = new Set(['gì', 'gi', 'qu', 'tp', 'vn', 'đ', 'đc', 'ko', 'ok']);

function stripToneOnly(ch: string): { shaped: string; tone: ToneIndex } {
  const m = getVowelMeta(ch);
  if (!m) return { shaped: ch.toLowerCase(), tone: 0 };
  const shaped = composeVowel({ base: m.base, shape: m.shape, tone: 0, upper: false });
  return { shaped, tone: m.tone };
}

function replacePrefixPreservingCase(word: string, oldLen: number, newPrefix: string): string {
  const originalPrefix = word.slice(0, oldLen);
  const rest = word.slice(oldLen);
  const isAllUpper =
    word.length > 1 && word === word.toLocaleUpperCase('vi-VN') && word !== word.toLocaleLowerCase('vi-VN');
  if (isAllUpper) {
    return newPrefix.toLocaleUpperCase('vi-VN') + rest;
  }
  const firstUpper =
    originalPrefix[0] === originalPrefix[0].toLocaleUpperCase('vi-VN') &&
    originalPrefix[0] !== originalPrefix[0].toLocaleLowerCase('vi-VN');
  if (firstUpper) {
    return newPrefix[0].toLocaleUpperCase('vi-VN') + newPrefix.slice(1) + rest;
  }
  return newPrefix + rest;
}

function applyToneToWord(word: string, tone: ToneIndex): string {
  const chars = Array.from(word);
  let targetIdx = -1;
  for (let i = 0; i < chars.length; i++) {
    const m = getVowelMeta(chars[i]);
    if (m) {
      if (m.tone !== 0) {
        targetIdx = i;
        break;
      }
      targetIdx = i;
    }
  }
  if (targetIdx === -1) return word;
  const m = getVowelMeta(chars[targetIdx])!;
  chars[targetIdx] = composeVowel({ ...m, tone });
  return chars.join('');
}

export interface ValidationResult {
  valid: boolean;
  issue?: SpellIssue;
}

/**
 * Validates a single Vietnamese syllable against standard Vietnamese phonology & orthography.
 */
export function validateVietnameseSyllable(rawWord: string): ValidationResult {
  const trimmed = rawWord.trim();
  if (!trimmed || trimmed.length === 0) return { valid: true };
  // Ignore tokens containing digits or symbols (codes, numbers, IDs, emails)
  if (!/^[\p{L}]+$/u.test(trimmed)) return { valid: true };

  const lower = trimmed.toLocaleLowerCase('vi-VN');
  if (ALLOWLIST_SHORT.has(lower)) return { valid: true };

  // 1. Check forbidden foreign consonants f, j, w, z
  const foreignMatch = lower.match(/[fjwz]/);
  if (foreignMatch) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: `Ký tự "${foreignMatch[0]}" không thuộc bảng chữ cái tiếng Việt`,
        reasonEn: `Character "${foreignMatch[0]}" is not in the Vietnamese alphabet`,
      },
    };
  }

  // Decompose into tone-free shaped lowercase characters + detect tone
  const chars = Array.from(trimmed);
  let tone: ToneIndex = 0;
  let toneCount = 0;
  const shapedChars: string[] = [];

  for (const ch of chars) {
    const { shaped, tone: t } = stripToneOnly(ch);
    shapedChars.push(shaped);
    if (t !== 0) {
      tone = t;
      toneCount++;
    }
  }

  if (toneCount > 1) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Âm tiết có nhiều hơn một dấu thanh',
        reasonEn: 'Syllable has multiple tone marks',
      },
    };
  }

  const shapedWord = shapedChars.join('');

  // Extract onset, vowel nucleus, and coda
  let firstVowelIdx = -1;
  for (let i = 0; i < chars.length; i++) {
    if (getVowelMeta(chars[i])) {
      firstVowelIdx = i;
      break;
    }
  }

  if (firstVowelIdx === -1) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Thiếu nguyên âm trong âm tiết',
        reasonEn: 'Syllable is missing a vowel',
      },
    };
  }

  let onsetEnd = firstVowelIdx;
  // Handle "qu" onset
  if (shapedWord.startsWith('qu') && shapedWord.length > 2 && getVowelMeta(chars[2])) {
    onsetEnd = 2;
  } else if (shapedWord.startsWith('gi') && shapedWord.length > 2 && getVowelMeta(chars[2])) {
    onsetEnd = 2;
  }

  const onset = shapedWord.slice(0, onsetEnd);

  if (!VALID_ONSETS.has(onset)) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: `Phụ âm đầu "${onset}" không hợp lệ`,
        reasonEn: `Invalid initial consonant "${onset}"`,
      },
    };
  }

  // Split rime into vowel part + coda
  let codaStart = onsetEnd;
  while (codaStart < chars.length && getVowelMeta(chars[codaStart])) {
    codaStart++;
  }

  const rime = shapedWord.slice(onsetEnd);
  const coda = shapedWord.slice(codaStart);
  const firstRimeVowel = rime[0] ?? '';

  // 2. Check onset spelling rules: c/k, g/gh, ng/ngh, qu
  const isFrontVowel = firstRimeVowel === 'e' || firstRimeVowel === 'ê' || firstRimeVowel === 'i' || firstRimeVowel === 'y';
  const isBackOrCentral = !isFrontVowel && firstRimeVowel !== '';

  if (onset === 'c' && isFrontVowel) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Trước e, ê, i, y cần dùng "k" thay vì "c"',
        reasonEn: 'Use "k" instead of "c" before e, ê, i, y',
        suggestion: replacePrefixPreservingCase(trimmed, 1, 'k'),
      },
    };
  }

  if (onset === 'k' && isBackOrCentral) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Trước a, ă, â, o, ô, ơ, u, ư cần dùng "c" thay vì "k"',
        reasonEn: 'Use "c" instead of "k" before a, o, u vowels',
        suggestion: replacePrefixPreservingCase(trimmed, 1, 'c'),
      },
    };
  }

  if (onset === 'g' && (firstRimeVowel === 'e' || firstRimeVowel === 'ê')) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Trước e, ê cần dùng "gh" thay vì "g"',
        reasonEn: 'Use "gh" instead of "g" before e, ê',
        suggestion: replacePrefixPreservingCase(trimmed, 1, 'gh'),
      },
    };
  }

  if (onset === 'gh' && !(firstRimeVowel === 'e' || firstRimeVowel === 'ê' || firstRimeVowel === 'i')) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: '"gh" chỉ đứng trước e, ê, i — nên dùng "g"',
        reasonEn: '"gh" is only used before e, ê, i — use "g"',
        suggestion: replacePrefixPreservingCase(trimmed, 2, 'g'),
      },
    };
  }

  if (onset === 'ng' && (firstRimeVowel === 'e' || firstRimeVowel === 'ê' || firstRimeVowel === 'i')) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Trước e, ê, i cần dùng "ngh" thay vì "ng"',
        reasonEn: 'Use "ngh" instead of "ng" before e, ê, i',
        suggestion: replacePrefixPreservingCase(trimmed, 2, 'ngh'),
      },
    };
  }

  if (onset === 'ngh' && !(firstRimeVowel === 'e' || firstRimeVowel === 'ê' || firstRimeVowel === 'i')) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: '"ngh" chỉ đứng trước e, ê, i — nên dùng "ng"',
        reasonEn: '"ngh" is only used before e, ê, i — use "ng"',
        suggestion: replacePrefixPreservingCase(trimmed, 3, 'ng'),
      },
    };
  }

  if (onset === 'q') {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: 'Phụ âm "q" luôn phải đi kèm "u" (qu)',
        reasonEn: 'Consonant "q" must always be followed by "u"',
      },
    };
  }

  // 3. Validate coda and rime
  if (!VALID_CODAS.has(coda)) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: `Phụ âm cuối "${coda}" không hợp lệ trong tiếng Việt`,
        reasonEn: `Invalid final consonant "${coda}"`,
      },
    };
  }

  // Special case: "gi" + rime starting with "i" (e.g., gìn -> onset g, rime in; giêng -> onset gi, rime êng)
  const effectiveRime = onset === 'gi' && rime === 'êng' ? 'iêng' : rime;
  const effectiveRime2 = onset === 'gi' && rime === 'êc' ? 'iêc' : effectiveRime;
  const effectiveRime3 = onset === 'gi' && rime === 'êm' ? 'iêm' : effectiveRime2;
  const effectiveRime4 = onset === 'gi' && rime === 'ên' ? 'iên' : effectiveRime3;
  const effectiveRime5 = onset === 'gi' && rime === 'êp' ? 'iêp' : effectiveRime4;
  const effectiveRime6 = onset === 'gi' && rime === 'êt' ? 'iêt' : effectiveRime5;
  const effectiveRime7 = onset === 'gi' && rime === 'êu' ? 'iêu' : effectiveRime6;

  if (!VALID_RHYMES.has(effectiveRime7)) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: `Vần "${rime}" không hợp lệ trong tiếng Việt`,
        reasonEn: `Invalid Vietnamese rhyme "${rime}"`,
      },
    };
  }

  // 4. Checked coda tone restriction: c, ch, p, t only allow sắc (1) or nặng (5)
  if (CHECKED_CODAS.has(coda) && tone !== 1 && tone !== 5) {
    return {
      valid: false,
      issue: {
        word: trimmed,
        reasonVi: `Vần kết thúc bằng "${coda}" chỉ đi với thanh sắc hoặc nặng`,
        reasonEn: `Syllables ending in "${coda}" only take sắc or nặng tone`,
        suggestion: applyToneToWord(trimmed, 1),
      },
    };
  }

  return { valid: true };
}

/**
 * Determines whether an active word should be auto-restored to its raw ASCII keystrokes
 * when the user commits the word (Space / Enter / punctuation).
 * Example: typing "software", "windows", "excel", "firefox" in Telex produces invalid
 * Vietnamese syllables and gets seamlessly restored to the original English word.
 */
export function shouldAutoRestoreEnglish(transformedWord: string, rawAscii: string): boolean {
  if (!rawAscii || rawAscii.length < 2) return false;
  if (transformedWord === rawAscii) return false;
  // Never restore if rawAscii is purely non-ASCII or contains spaces
  if (!/^[A-Za-z0-9'^`?~.+*()\[\]]+$/.test(rawAscii)) return false;

  const check = validateVietnameseSyllable(transformedWord);
  if (check.valid) return false;

  // If the word is invalid Vietnamese AND the raw ASCII contains characters typical of English
  // or is clearly a non-Vietnamese token (invalid rhyme/coda/foreign letter), restore it.
  // Keep obvious Vietnamese orthographic typos like "kà", "ngi", "tảc" from being restored
  // if the raw input had Vietnamese tone/mark keys intended for Vietnamese?
  // Wait: "ngi" has transformed === raw ("ngi"), so transformed !== raw already filters it out!
  // For "kà" (raw "kaf") or "tảc" (raw "tarc"):
  // If rawAscii is a plausible English word (contains only letters/digits and has foreign letters,
  // consonant clusters, or invalid Vietnamese rhyme), restore it!
  const issue = check.issue;
  if (!issue) return false;

  // If the only error is a pure Vietnamese orthography fix (c/k, g/gh, ng/ngh, or checked-coda tone)
  // AND rawAscii does NOT look like a real English word (e.g. rawAscii ends in f/r/x/j/s after a vowel
  // in a 3-letter word like "kaf" or "tarc"), let spellcheck catch it unless raw looks English!
  const looksLikeIntentionalViTypo =
    Boolean(issue.suggestion) &&
    rawAscii.length <= 5 &&
    !/^(for|bar|car|far|jar|war|fox|box|fix|six|tax|wax|max|mix|fax|row|cow|now|how|low|new|few|saw|law|raw|key|sky|fly|try|dry|buy|guy|day|way|say|may|pay|lay|yes|yet|set|get|let|met|net|pet|wet|web|app|api|pdf|csv|doc|xls|ppt|erp|crm|pos|hr|it|ui|ux|ai|ml|sql|css|tsx|jsx|npm|git|ssh|url|dns|vpn|lan|wan|ram|cpu|gpu|ssd|hdd|usb|led|lcd|iso|png|jpg|svg|gif|mp3|mp4|zip|rar|exe|dmg|apk|ios|mac|win|pro|dev|ops|qa|pm|ceo|cfo|cto|coo|kpi|roi|sla|b2b|b2c|vat|fob|cif|sku|po|so|pr|mr|ms)$/i.test(
      rawAscii
    );

  if (looksLikeIntentionalViTypo) {
    return false;
  }

  return true;
}

// ── Default Office Macros & Auto-Diacritic Expansion ─────────────────────────

export const DEFAULT_MACROS: MacroItem[] = [
  { id: 'm-ko', trigger: 'ko', replacement: 'không', enabled: true, isDefault: true },
  { id: 'm-dc', trigger: 'dc', replacement: 'được', enabled: true, isDefault: true },
  { id: 'm-vn', trigger: 'vn', replacement: 'Việt Nam', enabled: true, isDefault: true },
  { id: 'm-tphcm', trigger: 'tphcm', replacement: 'TP. Hồ Chí Minh', enabled: true, isDefault: true },
  { id: 'm-cty', trigger: 'cty', replacement: 'công ty', enabled: true, isDefault: true },
  { id: 'm-nv', trigger: 'nv', replacement: 'nhân viên', enabled: true, isDefault: true },
  { id: 'm-kh', trigger: 'kh', replacement: 'khách hàng', enabled: true, isDefault: true },
  { id: 'm-bc', trigger: 'bc', replacement: 'báo cáo', enabled: true, isDefault: true },
  { id: 'm-tb', trigger: 'tb', replacement: 'thông báo', enabled: true, isDefault: true },
  { id: 'm-sdt', trigger: 'sdt', replacement: 'số điện thoại', enabled: true, isDefault: true },
  { id: 'm-ck', trigger: 'ck', replacement: 'chuyển khoản', enabled: true, isDefault: true },
  { id: 'm-hd', trigger: 'hd', replacement: 'hợp đồng', enabled: true, isDefault: true },
  { id: 'm-bg', trigger: 'bg', replacement: 'báo giá', enabled: true, isDefault: true },
  { id: 'm-tt', trigger: 'tt', replacement: 'thanh toán', enabled: true, isDefault: true },
  { id: 'm-cv', trigger: 'cv', replacement: 'công việc', enabled: true, isDefault: true },
  { id: 'm-da', trigger: 'da', replacement: 'dự án', enabled: true, isDefault: true },
];

export const AUTO_DIACRITIC_SHORTHANDS: Record<string, string> = {
  camon: 'cảm ơn',
  xinchao: 'xin chào',
  baocao: 'báo cáo',
  hopdong: 'hợp đồng',
  kehoach: 'kế hoạch',
  trantrong: 'trân trọng',
  thongbao: 'thông báo',
  khachhang: 'khách hàng',
  nhanvien: 'nhân viên',
  congty: 'công ty',
  thanhtoan: 'thanh toán',
  duan: 'dự án',
  tailieu: 'tài liệu',
  bienban: 'biên bản',
  pheduyet: 'phê duyệt',
  kinhgui: 'kính gửi',
  denghi: 'đề nghị',
  xacnhan: 'xác nhận',
  hoanthanh: 'hoàn thành',
  tiendo: 'tiến độ',
  ngansach: 'ngân sách',
  doanhthu: 'doanh thu',
  loinhuan: 'lợi nhuận',
  baogia: 'báo giá',
  hoadon: 'hóa đơn',
  nhansu: 'nhân sự',
  lichhop: 'lịch họp',
  chuyenkhoan: 'chuyển khoản',
  congviec: 'công việc',
  vanphong: 'văn phòng',
  kienthuc: 'kiến thức',
  taichinh: 'tài chính',
  ketoan: 'kế toán',
};

/**
 * Checks whether the typed word matches an active macro or auto-diacritic shorthand,
 * preserving the capitalization pattern of the user's input (`Ko → Không`, `KO → KHÔNG`).
 */
export function resolveMacroExpansion(
  rawAscii: string,
  transformedWord: string,
  macros: MacroItem[],
  macrosEnabled: boolean,
  autoDiacriticEnabled: boolean
): string | null {
  if (!macrosEnabled && !autoDiacriticEnabled) return null;

  const rawLower = rawAscii.toLocaleLowerCase('vi-VN');
  const transLower = transformedWord.toLocaleLowerCase('vi-VN');

  if (macrosEnabled) {
    const matched = macros.find((m) => {
      if (!m.enabled) return false;
      const trig = m.trigger.trim().toLocaleLowerCase('vi-VN');
      return trig.length > 0 && (trig === rawLower || trig === transLower);
    });
    if (matched) {
      return applyCasePattern(matched.replacement, rawAscii || transformedWord);
    }
  }

  if (autoDiacriticEnabled) {
    const replacement = AUTO_DIACRITIC_SHORTHANDS[rawLower] ?? AUTO_DIACRITIC_SHORTHANDS[transLower];
    if (replacement) {
      return applyCasePattern(replacement, rawAscii || transformedWord);
    }
  }

  return null;
}

// ── Word & 2-Word Phrase Memory Store ────────────────────────────────────────

export const MAX_MEMORY_ENTRIES = 150;

export const DEFAULT_MEMORY_ENTRIES: MemoryEntry[] = [
  {
    id: 'mem-pin-1',
    text: 'Trân trọng kính chào,',
    kind: 'phrase',
    count: 10,
    pinned: true,
    lastUsed: Date.now() - 4000,
  },
  {
    id: 'mem-pin-2',
    text: 'Kính gửi Anh/Chị,',
    kind: 'phrase',
    count: 9,
    pinned: true,
    lastUsed: Date.now() - 3000,
  },
  {
    id: 'mem-pin-3',
    text: 'Đề nghị phê duyệt',
    kind: 'phrase',
    count: 8,
    pinned: true,
    lastUsed: Date.now() - 2000,
  },
  {
    id: 'mem-pin-4',
    text: 'Báo cáo tiến độ',
    kind: 'phrase',
    count: 7,
    pinned: true,
    lastUsed: Date.now() - 1000,
  },
];

export function learnWordOrPhrase(
  entries: MemoryEntry[],
  word: string,
  prevWord: string | null
): MemoryEntry[] {
  const cleanWord = word.trim();
  if (cleanWord.length < 2 || !/^[\p{L}]+$/u.test(cleanWord)) return entries;
  if (!validateVietnameseSyllable(cleanWord).valid) return entries;

  const now = Date.now();
  const next = [...entries];

  const upsert = (text: string, kind: 'word' | 'phrase') => {
    const key = text.toLocaleLowerCase('vi-VN');
    const idx = next.findIndex((e) => e.text.toLocaleLowerCase('vi-VN') === key);
    if (idx !== -1) {
      next[idx] = {
        ...next[idx],
        count: next[idx].count + 1,
        lastUsed: now,
      };
    } else {
      next.push({
        id: `mem-${now}-${Math.random().toString(36).slice(2, 7)}`,
        text,
        kind,
        count: 1,
        pinned: false,
        lastUsed: now,
      });
    }
  };

  upsert(cleanWord, 'word');

  if (prevWord) {
    const cleanPrev = prevWord.trim();
    if (cleanPrev.length >= 2 && /^[\p{L}]+$/u.test(cleanPrev) && validateVietnameseSyllable(cleanPrev).valid) {
      upsert(`${cleanPrev} ${cleanWord}`, 'phrase');
    }
  }

  // Enforce lightweight ~150 entry cap (preserve pinned entries first, then highest count + recency)
  if (next.length > MAX_MEMORY_ENTRIES) {
    const pinned = next.filter((e) => e.pinned);
    const unpinned = next
      .filter((e) => !e.pinned)
      .sort((a, b) => b.count * 10 + b.lastUsed / 1e12 - (a.count * 10 + a.lastUsed / 1e12));
    const allowedUnpinned = Math.max(0, MAX_MEMORY_ENTRIES - pinned.length);
    return [...pinned, ...unpinned.slice(0, allowedUnpinned)];
  }

  return next;
}

/**
 * Returns up to `limit` (default 4) smart autocomplete suggestions when user has typed >= 2 chars.
 */
export function getMemorySuggestions(
  entries: MemoryEntry[],
  currentWord: string,
  prevWord: string | null,
  limit = 4
): SuggestionItem[] {
  const prefix = currentWord.trim();
  if (prefix.length < 2) return [];

  const prefixLower = prefix.toLocaleLowerCase('vi-VN');
  const prefixAscii = stripVietnameseDiacritics(prefixLower);
  const combinedLower = prevWord ? `${prevWord.toLocaleLowerCase('vi-VN')} ${prefixLower}` : null;
  const combinedAscii = combinedLower ? stripVietnameseDiacritics(combinedLower) : null;

  const scored: Array<{ item: SuggestionItem; score: number }> = [];

  for (const entry of entries) {
    const textLower = entry.text.toLocaleLowerCase('vi-VN');
    const textAscii = stripVietnameseDiacritics(textLower);

    // 1. Check 2-word continuation match (prevWord + currentWord)
    if (combinedLower && combinedAscii && entry.kind === 'phrase') {
      const exactCombined = textLower.startsWith(combinedLower) && textLower !== combinedLower;
      const asciiCombined = !exactCombined && textAscii.startsWith(combinedAscii) && textAscii !== combinedAscii;
      if (exactCombined || asciiCombined) {
        scored.push({
          item: {
            id: entry.id,
            text: entry.text,
            kind: entry.kind,
            pinned: entry.pinned,
            count: entry.count,
            replaceMode: 'prev-and-current',
          },
          score: (entry.pinned ? 1000 : 200) + (exactCombined ? 150 : 80) + entry.count * 5,
        });
        continue;
      }
    }

    // 2. Check current word prefix match (exact diacritics or unmarked ASCII prefix)
    const exactMatch = textLower.startsWith(prefixLower) && textLower !== prefixLower;
    const asciiMatch = !exactMatch && textAscii.startsWith(prefixAscii) && textLower !== prefixLower;
    if (exactMatch || asciiMatch) {
      scored.push({
        item: {
          id: entry.id,
          text: entry.text,
          kind: entry.kind,
          pinned: entry.pinned,
          count: entry.count,
          replaceMode: 'current-word',
        },
        score: (entry.pinned ? 900 : 100) + (exactMatch ? 120 : 60) + entry.count * 4,
      });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.item);
}
