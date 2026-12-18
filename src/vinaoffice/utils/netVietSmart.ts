// NétViệt Smart Intelligence — Vietnamese Syllable Spellchecker, English Auto-Restore,
// Office Shorthand Macros, Auto-Accent Dictionary, and Lightweight Word/Bigram Memory.

import {
  applyCasePattern,
  buildVowelChar,
  getVowelInfo,
  stripVietnameseDiacritics,
  type ToneIndex,
} from './netVietEngine';

export interface SpellCheckResult {
  valid: boolean;
  reasonVi?: string;
  reasonEn?: string;
  suggestion?: string;
}

export interface NetVietMacro {
  id: string;
  trigger: string;
  replacement: string;
  enabled: boolean;
  isDefault?: boolean;
}

export interface NetVietMemoryItem {
  id: string;
  phrase: string;
  count: number;
  pinned?: boolean;
  lastUsed: number;
  isBigram: boolean;
}

// Valid Vietnamese onsets (phụ âm đầu)
const VALID_ONSETS = new Set([
  '',
  'b', 'c', 'ch', 'd', 'đ', 'g', 'gh', 'gi', 'h', 'k', 'kh', 'l',
  'm', 'n', 'ng', 'ngh', 'nh', 'p', 'ph', 'qu', 'r', 's', 't', 'th', 'tr', 'v', 'x',
]);

// Comprehensive Vietnamese rhymes (vần — tone-stripped lowercase)
const VALID_RHYMES = new Set([
  // Single vowels
  'a', 'ă', 'â', 'e', 'ê', 'i', 'o', 'ô', 'ơ', 'u', 'ư', 'y',
  // Open diphthongs & triphthongs
  'ai', 'ao', 'au', 'ay', 'âu', 'ây',
  'eo', 'êu',
  'ia', 'iêu', 'iu',
  'oa', 'oai', 'oao', 'oay', 'oe', 'oeo', 'oi', 'ôi', 'ơi',
  'ua', 'uây', 'ui', 'uy', 'uya', 'uyu', 'uôi', 'uô',
  'ưa', 'ưi', 'ươu', 'ươi', 'ưu',
  'yêu',
  // -c / -ch / -p / -t (checked rhymes — ONLY sắc or nặng)
  'ac', 'ăc', 'âc', 'ec', 'ic', 'oc', 'ôc', 'uc', 'ưc',
  'oac', 'oăc', 'uâc', 'uôc', 'ươc', 'iêc', 'yêc',
  'ach', 'êch', 'ich', 'oach', 'uêch', 'uych',
  'ap', 'ăp', 'âp', 'ep', 'êp', 'ip', 'op', 'ôp', 'ơp', 'up',
  'oap', 'uâp', 'uôp', 'ươp', 'iêp', 'yêp', 'uyp',
  'at', 'ăt', 'ât', 'et', 'êt', 'it', 'ot', 'ôt', 'ơt', 'ut', 'ưt', 'yt',
  'oat', 'oăt', 'oet', 'uât', 'uêt', 'uôt', 'ươt', 'iêt', 'yêt', 'uyt',
  // -m / -n / -ng / -nh (sonorant rhymes — all 6 tones)
  'am', 'ăm', 'âm', 'em', 'êm', 'im', 'om', 'ôm', 'ơm', 'um', 'ưm',
  'oam', 'oăm', 'uâm', 'uôm', 'ươm', 'iêm', 'yêm', 'oem',
  'an', 'ăn', 'ân', 'en', 'ên', 'in', 'on', 'ôn', 'ơn', 'un', 'ưn', 'yn',
  'oan', 'oăn', 'oen', 'uân', 'uên', 'uôn', 'ươn', 'iên', 'yên', 'uyn',
  'ang', 'ăng', 'âng', 'eng', 'ong', 'ông', 'ung', 'ưng',
  'oang', 'oăng', 'oeng', 'uâng', 'uông', 'ương', 'iêng', 'yêng',
  'anh', 'ênh', 'inh', 'oanh', 'uênh', 'uynh',
]);

const CHECKED_CODAS = ['ch', 'c', 'p', 't'];
const FRONT_VOWELS_FOR_K_GH_NGH = new Set(['e', 'ê', 'i', 'y']);
const FRONT_VOWELS_FOR_GH_NGH = new Set(['e', 'ê', 'i']);

function stripToneOnly(word: string): { toneless: string; tone: ToneIndex; tonePos: number } {
  const chars = Array.from(word);
  let tone: ToneIndex = 0;
  let tonePos = -1;
  const out = chars.map((ch, idx) => {
    const info = getVowelInfo(ch);
    if (!info) return ch;
    if (info.tone !== 0) {
      tone = info.tone;
      tonePos = idx;
    }
    return buildVowelChar({ ...info, tone: 0 });
  });
  return { toneless: out.join(''), tone, tonePos };
}

function replaceToneInWord(word: string, nextTone: ToneIndex): string {
  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const info = getVowelInfo(chars[i]);
    if (info && info.tone !== 0) {
      chars[i] = buildVowelChar({ ...info, tone: nextTone });
      return chars.join('');
    }
  }
  // If ngang, put tone on first vowel
  for (let i = 0; i < chars.length; i++) {
    const info = getVowelInfo(chars[i]);
    if (info) {
      chars[i] = buildVowelChar({ ...info, tone: nextTone });
      return chars.join('');
    }
  }
  return word;
}

/**
 * Validate whether a single token is a phonotactically valid Vietnamese syllable.
 * Returns structured reason and 1-click quick fix when fixable.
 */
export function validateVietnameseSyllable(rawWord: string): SpellCheckResult {
  const word = rawWord.trim().normalize('NFC');
  if (!word) return { valid: true };

  // Ignore numbers, abbreviations, acronyms, or mixed alphanumeric codes (e.g. Q4, 2026, KPI)
  if (/[^a-zA-ZđĐàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ]/.test(word)) {
    return { valid: true };
  }

  // Single uppercase or ALL CAPS acronyms (2-4 letters without accents like VN, KPI, CRM, PDF)
  if (word.length <= 4 && word === word.toUpperCase() && /^[A-Z]+$/.test(word)) {
    return { valid: true };
  }

  const lower = word.toLocaleLowerCase('vi-VN');

  // 1. Foreign letters f, j, w, z never occur in Vietnamese orthography
  if (/[fjwz]/.test(lower)) {
    return {
      valid: false,
      reasonVi: 'Chứa ký tự không thuộc bảng chữ cái tiếng Việt (f, j, w, z)',
      reasonEn: 'Contains non-Vietnamese letters (f, j, w, z)',
    };
  }

  // 2. Decompose onset + rhyme (preserving vowel diacritics, stripping tone)
  const { toneless, tone } = stripToneOnly(lower);
  const chars = Array.from(toneless);

  let firstVowel = -1;
  for (let i = 0; i < chars.length; i++) {
    if (getVowelInfo(chars[i])) {
      firstVowel = i;
      break;
    }
  }

  if (firstVowel === -1) {
    return {
      valid: false,
      reasonVi: 'Thiếu nguyên âm trong âm tiết',
      reasonEn: 'Syllable has no vowel',
    };
  }

  let onsetEnd = firstVowel;
  // Special onsets: 'qu' and 'gi'
  if (
    onsetEnd === 1 &&
    chars[0] === 'q' &&
    chars[1] === 'u' &&
    chars.length > 2 &&
    getVowelInfo(chars[2])
  ) {
    onsetEnd = 2;
  } else if (
    onsetEnd === 1 &&
    chars[0] === 'g' &&
    chars[1] === 'i' &&
    chars.length > 2 &&
    getVowelInfo(chars[2])
  ) {
    onsetEnd = 2;
  }

  const onset = chars.slice(0, onsetEnd).join('');
  const rhyme = chars.slice(onsetEnd).join('');

  if (!VALID_ONSETS.has(onset)) {
    return {
      valid: false,
      reasonVi: `Phụ âm đầu "${onset}" không hợp lệ`,
      reasonEn: `Invalid onset "${onset}"`,
    };
  }

  // 3. Check onset-vowel orthographic rules (c/k, g/gh, ng/ngh, q/qu)
  const firstRhymeChar = Array.from(rhyme)[0] || '';
  if (onset === 'c' && FRONT_VOWELS_FOR_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'k' + word.slice(1));
    return {
      valid: false,
      reasonVi: 'Trước e, ê, i phải dùng "k" thay vì "c"',
      reasonEn: 'Use "k" instead of "c" before e, ê, i',
      suggestion: fixed,
    };
  }
  if (onset === 'k' && !FRONT_VOWELS_FOR_K_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'c' + word.slice(1));
    return {
      valid: false,
      reasonVi: 'Chỉ dùng "k" trước e, ê, i, y',
      reasonEn: '"k" is only used before e, ê, i, y',
      suggestion: fixed,
    };
  }
  if (onset === 'g' && FRONT_VOWELS_FOR_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'gh' + word.slice(1));
    return {
      valid: false,
      reasonVi: 'Trước e, ê, i phải dùng "gh" thay vì "g"',
      reasonEn: 'Use "gh" instead of "g" before e, ê, i',
      suggestion: fixed,
    };
  }
  if (onset === 'gh' && !FRONT_VOWELS_FOR_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'g' + word.slice(2));
    return {
      valid: false,
      reasonVi: '"gh" chỉ đứng trước e, ê, i',
      reasonEn: '"gh" only precedes e, ê, i',
      suggestion: fixed,
    };
  }
  if (onset === 'ng' && FRONT_VOWELS_FOR_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'ngh' + word.slice(2));
    return {
      valid: false,
      reasonVi: 'Trước e, ê, i phải dùng "ngh" thay vì "ng"',
      reasonEn: 'Use "ngh" instead of "ng" before e, ê, i',
      suggestion: fixed,
    };
  }
  if (onset === 'ngh' && !FRONT_VOWELS_FOR_GH_NGH.has(firstRhymeChar)) {
    const fixed = applyCasePattern(word, 'ng' + word.slice(3));
    return {
      valid: false,
      reasonVi: '"ngh" chỉ đứng trước e, ê, i',
      reasonEn: '"ngh" only precedes e, ê, i',
      suggestion: fixed,
    };
  }

  // 4. Validate rhyme table (handle 'gi' + 'ên' / 'êng' / 'êc' / 'êt' -> giết, giếng, giêng where 'i' was absorbed into onset 'gi')
  let rhymeValid = VALID_RHYMES.has(rhyme);
  if (!rhymeValid && onset === 'gi' && VALID_RHYMES.has('i' + rhyme)) {
    rhymeValid = true;
  }
  if (!rhymeValid && onset === 'qu' && VALID_RHYMES.has('u' + rhyme)) {
    rhymeValid = true;
  }

  if (!rhymeValid) {
    return {
      valid: false,
      reasonVi: `Vần "${rhyme}" không tồn tại trong tiếng Việt`,
      reasonEn: `Rhyme "${rhyme}" is not valid in Vietnamese`,
    };
  }

  // 5. Checked coda tone restriction (-c, -ch, -p, -t ONLY allow sắc (1) or nặng (5))
  const isChecked = CHECKED_CODAS.some((coda) => rhyme.endsWith(coda));
  if (isChecked && tone !== 1 && tone !== 5) {
    const suggestedTone: ToneIndex = tone === 2 || tone === 4 ? 5 : 1;
    return {
      valid: false,
      reasonVi: 'Vần kết thúc bằng c, ch, p, t chỉ nhận thanh sắc hoặc nặng',
      reasonEn: 'Syllables ending in c, ch, p, t only accept sắc or nặng tone',
      suggestion: replaceToneInWord(word, suggestedTone),
    };
  }

  return { valid: true };
}

/**
 * Determine if an English/non-Vietnamese word should be restored from raw ASCII keystrokes
 * when the user finishes typing the word (Space/Enter/punctuation).
 */
export function shouldAutoRestoreEnglish(currentWord: string, rawAscii: string): boolean {
  if (!rawAscii || rawAscii.length < 2) return false;
  if (currentWord === rawAscii) return false;
  // Must have only ASCII letters/digits/apostrophe in raw buffer
  if (!/^[a-zA-Z0-9']+$/.test(rawAscii)) return false;

  // If the transformed word is NOT valid Vietnamese, restore raw English!
  const check = validateVietnameseSyllable(currentWord);
  if (!check.valid) return true;

  // Common English tech/office words that accidentally form valid-looking syllables or got mangled
  const lowerRaw = rawAscii.toLowerCase();
  if (COMMON_ENGLISH_PROTECTED.has(lowerRaw)) return true;

  return false;
}

const COMMON_ENGLISH_PROTECTED = new Set([
  'software', 'windows', 'excel', 'firefox', 'word', 'powerpoint', 'office', 'email',
  'google', 'chrome', 'safari', 'github', 'server', 'client', 'cloud', 'export', 'import',
  'update', 'upgrade', 'login', 'logout', 'password', 'username', 'admin', 'system',
  'design', 'layout', 'template', 'slide', 'sheet', 'chart', 'table', 'formula',
  'project', 'report', 'meeting', 'schedule', 'deadline', 'review', 'feedback',
  'version', 'backup', 'format', 'filter', 'search', 'select', 'delete', 'cancel',
  'submit', 'confirm', 'profile', 'setting', 'settings', 'account', 'billing', 'invoice',
  'workflow', 'network', 'browser', 'desktop', 'mobile', 'screen', 'window', 'folder',
  'document', 'message', 'comment', 'channel', 'thread', 'status', 'online', 'offline',
  'script', 'module', 'plugin', 'widget', 'button', 'header', 'footer', 'sidebar',
  'border', 'margin', 'padding', 'shadow', 'render', 'upload', 'download', 'share',
]);

// ============================================================================
// DEFAULT OFFICE MACROS & AUTO-ACCENT DICTIONARY
// ============================================================================

export const DEFAULT_OFFICE_MACROS: NetVietMacro[] = [
  { id: 'm_ko', trigger: 'ko', replacement: 'không', enabled: true, isDefault: true },
  { id: 'm_dc', trigger: 'dc', replacement: 'được', enabled: true, isDefault: true },
  { id: 'm_vn', trigger: 'vn', replacement: 'Việt Nam', enabled: true, isDefault: true },
  { id: 'm_tphcm', trigger: 'tphcm', replacement: 'TP. Hồ Chí Minh', enabled: true, isDefault: true },
  { id: 'm_cty', trigger: 'cty', replacement: 'công ty', enabled: true, isDefault: true },
  { id: 'm_nv', trigger: 'nv', replacement: 'nhân viên', enabled: true, isDefault: true },
  { id: 'm_kh', trigger: 'kh', replacement: 'khách hàng', enabled: true, isDefault: true },
  { id: 'm_bc', trigger: 'bc', replacement: 'báo cáo', enabled: true, isDefault: true },
  { id: 'm_tb', trigger: 'tb', replacement: 'thông báo', enabled: true, isDefault: true },
  { id: 'm_sdt', trigger: 'sdt', replacement: 'số điện thoại', enabled: true, isDefault: true },
  { id: 'm_ck', trigger: 'ck', replacement: 'chuyển khoản', enabled: true, isDefault: true },
  { id: 'm_hd', trigger: 'hd', replacement: 'hợp đồng', enabled: true, isDefault: true },
  { id: 'm_bgd', trigger: 'bgd', replacement: 'Ban Giám đốc', enabled: true, isDefault: true },
  { id: 'm_hcns', trigger: 'hcns', replacement: 'Hành chính Nhân sự', enabled: true, isDefault: true },
  { id: 'm_tt', trigger: 'tt', replacement: 'thanh toán', enabled: true, isDefault: true },
  { id: 'm_cv', trigger: 'cv', replacement: 'công việc', enabled: true, isDefault: true },
  { id: 'm_sp', trigger: 'sp', replacement: 'sản phẩm', enabled: true, isDefault: true },
  { id: 'm_dv', trigger: 'dv', replacement: 'dịch vụ', enabled: true, isDefault: true },
  { id: 'm_dt', trigger: 'dt', replacement: 'doanh thu', enabled: true, isDefault: true },
  { id: 'm_ch', trigger: 'ch', replacement: 'cửa hàng', enabled: true, isDefault: true },
];

export const AUTO_ACCENT_SHORTHANDS: Record<string, string> = {
  camon: 'cảm ơn',
  xinchao: 'xin chào',
  baocao: 'báo cáo',
  hopdong: 'hợp đồng',
  kehoach: 'kế hoạch',
  trantrong: 'trân trọng',
  thongbao: 'thông báo',
  congtac: 'công tác',
  congty: 'công ty',
  nhanvien: 'nhân viên',
  khachhang: 'khách hàng',
  chuyenkhoan: 'chuyển khoản',
  thanhtoan: 'thanh toán',
  doanhnghiep: 'doanh nghiệp',
  vanban: 'văn bản',
  giayto: 'giấy tờ',
  bienban: 'biên bản',
  quyetdinh: 'quyết định',
  dexuat: 'đề xuất',
  pheduyet: 'phê duyệt',
  taichinh: 'tài chính',
  ketoan: 'kế toán',
  kinhgui: 'kính gửi',
  kinhchao: 'kính chào',
  chucmung: 'chúc mừng',
  thuchien: 'thực hiện',
  hoanthanh: 'hoàn thành',
  trienkhai: 'triển khai',
  ngaymai: 'ngày mai',
  homnay: 'hôm nay',
  tuanmoi: 'tuần mới',
  xacnhan: 'xác nhận',
  lienhe: 'liên hệ',
  hotro: 'hỗ trợ',
  tiendo: 'tiến độ',
  chatluong: 'chất lượng',
};

export function resolveDynamicSlashMacro(token: string): string | null {
  const lower = token.trim().toLowerCase();
  if (!lower.startsWith('/')) return null;
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = String(now.getFullYear());
  const hh = String(now.getHours()).padStart(2, '0');
  const min = String(now.getMinutes()).padStart(2, '0');
  const vnDays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

  switch (lower) {
    case '/ngay':
    case '/today':
      return `${dd}/${mm}/${yyyy}`;
    case '/gio':
    case '/time':
      return `${hh}:${min}`;
    case '/ngaygio':
    case '/now':
      return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
    case '/thang':
      return `${mm}/${yyyy}`;
    case '/nam':
      return yyyy;
    case '/thu':
      return `${vnDays[now.getDay()]}, ngày ${dd} tháng ${mm} năm ${yyyy}`;
    case '/ngayvn':
      return `ngày ${dd} tháng ${mm} năm ${yyyy}`;
    case '/chuky':
      return 'Trân trọng cảm ơn,';
    default:
      return null;
  }
}

export function resolveMacroOrAutoAccent(
  word: string,
  rawAscii: string,
  macros: NetVietMacro[],
  macrosEnabled: boolean,
  autoAccentEnabled: boolean
): string | null {
  const candidates = [word, rawAscii].filter(Boolean);

  if (macrosEnabled) {
    for (const cand of candidates) {
      const dyn = resolveDynamicSlashMacro(cand);
      if (dyn) return dyn;
      const lower = cand.toLowerCase();
      const hit = macros.find((m) => m.enabled && m.trigger.toLowerCase() === lower);
      if (hit) {
        return applyCasePattern(cand, hit.replacement);
      }
    }
  }

  if (autoAccentEnabled) {
    for (const cand of candidates) {
      const lower = cand.toLowerCase();
      const auto = AUTO_ACCENT_SHORTHANDS[lower];
      if (auto) {
        return applyCasePattern(cand, auto);
      }
    }
  }

  return null;
}

// ============================================================================
// LIGHTWEIGHT WORD & 2-WORD PHRASE MEMORY (capped at 150 items in localStorage)
// ============================================================================

export const MAX_MEMORY_ITEMS = 150;

export const DEFAULT_PINNED_MEMORY: NetVietMemoryItem[] = [
  {
    id: 'pin_1',
    phrase: 'Trân trọng cảm ơn,',
    count: 10,
    pinned: true,
    lastUsed: Date.now(),
    isBigram: true,
  },
  {
    id: 'pin_2',
    phrase: 'Kính gửi Anh/Chị,',
    count: 10,
    pinned: true,
    lastUsed: Date.now() - 1000,
    isBigram: true,
  },
  {
    id: 'pin_3',
    phrase: 'báo cáo tiến độ',
    count: 8,
    pinned: true,
    lastUsed: Date.now() - 2000,
    isBigram: true,
  },
  {
    id: 'pin_4',
    phrase: 'Vui lòng xem file đính kèm.',
    count: 6,
    pinned: true,
    lastUsed: Date.now() - 3000,
    isBigram: true,
  },
];

function normalizeForMatch(s: string): string {
  return stripVietnameseDiacritics(s).toLowerCase().trim();
}

export function learnWordIntoMemory(
  items: NetVietMemoryItem[],
  word: string,
  prevWord: string | null
): NetVietMemoryItem[] {
  const cleanWord = word.trim();
  if (cleanWord.length < 2 || cleanWord.length > 36) return items;
  if (/^\d+$/.test(cleanWord)) return items;

  const now = Date.now();
  const next = [...items];

  const upsert = (phrase: string, isBigram: boolean) => {
    const key = phrase.toLocaleLowerCase('vi-VN');
    const idx = next.findIndex((it) => it.phrase.toLocaleLowerCase('vi-VN') === key);
    if (idx !== -1) {
      next[idx] = {
        ...next[idx],
        count: next[idx].count + 1,
        lastUsed: now,
      };
    } else {
      next.push({
        id: `mem_${now.toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        phrase,
        count: 1,
        pinned: false,
        lastUsed: now,
        isBigram,
      });
    }
  };

  // Learn single word (only if Vietnamese or meaningful word >= 3 chars)
  if (cleanWord.length >= 3) {
    upsert(cleanWord, false);
  }

  // Learn 2-word bigram phrase
  if (prevWord && prevWord.trim().length >= 2 && prevWord.trim().length <= 24) {
    const bigram = `${prevWord.trim()} ${cleanWord}`;
    if (bigram.length <= 48) {
      upsert(bigram, true);
    }
  }

  // Prune to MAX_MEMORY_ITEMS keeping pinned items + highest score (frequency + recency)
  if (next.length > MAX_MEMORY_ITEMS) {
    const pinned = next.filter((it) => it.pinned);
    const unpinned = next
      .filter((it) => !it.pinned)
      .sort((a, b) => b.count * 3 + b.lastUsed / 1e11 - (a.count * 3 + a.lastUsed / 1e11));
    const budget = Math.max(0, MAX_MEMORY_ITEMS - pinned.length);
    return [...pinned, ...unpinned.slice(0, budget)];
  }

  return next;
}

export interface SuggestionMatch {
  id: string;
  phrase: string;
  pinned?: boolean;
  isBigram: boolean;
  replacesPrevWord?: boolean;
}

/**
 * Return up to 4 fast autocomplete suggestions when typing >= 2 characters.
 */
export function getMemorySuggestions(
  currentPrefix: string,
  prevWord: string | null,
  memory: NetVietMemoryItem[],
  macros: NetVietMacro[],
  macrosEnabled: boolean
): SuggestionMatch[] {
  const trimmed = currentPrefix.trim();
  if (trimmed.length < 2) return [];

  const normPrefix = normalizeForMatch(trimmed);
  const exactPrefixLower = trimmed.toLocaleLowerCase('vi-VN');
  const prevCombined = prevWord ? normalizeForMatch(`${prevWord} ${trimmed}`) : '';

  const scored: { match: SuggestionMatch; score: number }[] = [];
  const seen = new Set<string>();

  // 1. Check learned & pinned memory phrases
  for (const item of memory) {
    const lowerPhrase = item.phrase.toLocaleLowerCase('vi-VN');
    if (lowerPhrase === exactPrefixLower) continue;

    const normPhrase = normalizeForMatch(item.phrase);

    // Match bigram with prevWord + currentPrefix
    if (prevCombined && item.isBigram && normPhrase.startsWith(prevCombined) && normPhrase !== prevCombined) {
      const key = lowerPhrase;
      if (!seen.has(key)) {
        seen.add(key);
        scored.push({
          match: {
            id: item.id,
            phrase: item.phrase,
            pinned: item.pinned,
            isBigram: true,
            replacesPrevWord: true,
          },
          score: (item.pinned ? 120 : 60) + item.count * 4,
        });
      }
      continue;
    }

    // Match prefix of phrase (either accent-aware or unaccented)
    if (lowerPhrase.startsWith(exactPrefixLower) || normPhrase.startsWith(normPrefix)) {
      const key = lowerPhrase;
      if (!seen.has(key)) {
        seen.add(key);
        const exactBonus = lowerPhrase.startsWith(exactPrefixLower) ? 25 : 0;
        scored.push({
          match: {
            id: item.id,
            phrase: item.phrase,
            pinned: item.pinned,
            isBigram: item.isBigram,
            replacesPrevWord: false,
          },
          score: (item.pinned ? 100 : 20) + exactBonus + item.count * 3,
        });
      }
    }
  }

  // 2. Also surface exact macro preview if user typed >= 2 chars matching a macro trigger
  if (macrosEnabled) {
    for (const m of macros) {
      if (!m.enabled) continue;
      if (m.trigger.toLowerCase() === normPrefix && m.replacement.toLowerCase() !== exactPrefixLower) {
        const key = m.replacement.toLocaleLowerCase('vi-VN');
        if (!seen.has(key)) {
          seen.add(key);
          scored.push({
            match: {
              id: `mac_${m.id}`,
              phrase: applyCasePattern(trimmed, m.replacement),
              pinned: false,
              isBigram: m.replacement.includes(' '),
              replacesPrevWord: false,
            },
            score: 140,
          });
        }
      }
    }
  }

  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((s) => s.match);
}
