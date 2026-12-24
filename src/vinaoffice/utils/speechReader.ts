import { memberAuthFetch } from '../../utils/memberAuth';
export type SpeechLangCode =
  | 'vi-VN'
  | 'en-US'
  | 'ja-JP'
  | 'ko-KR'
  | 'zh-CN'
  | 'fr-FR'
  | 'de-DE'
  | 'es-ES'
  | 'th-TH'
  | 'ru-RU';

export type SpeechLangMode = 'auto' | SpeechLangCode;

export type StudioVoiceId = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir' | 'device';
export type StudioStyleId = 'studio_anchor' | 'warm_story' | 'executive_brief' | 'calm_audiobook';

export interface StudioVoiceOption {
  id: StudioVoiceId;
  labelVi: string;
  labelEn: string;
  shortLabel: string;
}

export interface StudioStyleOption {
  id: StudioStyleId;
  labelVi: string;
  labelEn: string;
  promptHint: string;
}

export const STUDIO_VOICE_OPTIONS: StudioVoiceOption[] = [
  { id: 'Kore', labelVi: 'Studio · Nữ ấm áp (Kore)', labelEn: 'Studio · Warm Female (Kore)', shortLabel: 'Kore' },
  { id: 'Zephyr', labelVi: 'Studio · Nữ MC trẻ trung (Zephyr)', labelEn: 'Studio · Bright Female (Zephyr)', shortLabel: 'Zephyr' },
  { id: 'Puck', labelVi: 'Studio · Nam năng động (Puck)', labelEn: 'Studio · Dynamic Male (Puck)', shortLabel: 'Puck' },
  { id: 'Charon', labelVi: 'Studio · Nam trầm phát thanh (Charon)', labelEn: 'Studio · Deep Male (Charon)', shortLabel: 'Charon' },
  { id: 'Fenrir', labelVi: 'Studio · Nam thuyết trình (Fenrir)', labelEn: 'Studio · Bold Male (Fenrir)', shortLabel: 'Fenrir' },
  { id: 'device', labelVi: 'Giọng thiết bị (Nhanh / Offline)', labelEn: 'Device Voice (Fast / Offline)', shortLabel: 'Device' },
];

export const STUDIO_STYLE_OPTIONS: StudioStyleOption[] = [
  {
    id: 'studio_anchor',
    labelVi: 'Phát thanh Studio',
    labelEn: 'Studio Broadcast',
    promptHint: 'Clean studio broadcast narrator, crisp articulation, balanced studio pacing, zero background noise.',
  },
  {
    id: 'warm_story',
    labelVi: 'Kể chuyện truyền cảm',
    labelEn: 'Warm Storytelling',
    promptHint: 'Warm, expressive studio audiobook narrator with natural emotional nuance and smooth phrasing.',
  },
  {
    id: 'executive_brief',
    labelVi: 'Thuyết trình chuyên nghiệp',
    labelEn: 'Executive Briefing',
    promptHint: 'Confident, authoritative studio presenter tone suited for business reports and formal documents.',
  },
  {
    id: 'calm_audiobook',
    labelVi: 'Đọc sách thư giãn',
    labelEn: 'Calm Reading',
    promptHint: 'Calm, gentle, relaxing studio reading voice with soft cadence for comfortable long listening.',
  },
];

export interface SpeechLangMeta {
  code: SpeechLangCode;
  labelVi: string;
  labelEn: string;
  shortLabel: string;
  aiStyleHint: string;
}

export const SUPPORTED_SPEECH_LANGS: SpeechLangMeta[] = [
  {
    code: 'vi-VN',
    labelVi: 'Tiếng Việt',
    labelEn: 'Vietnamese',
    shortLabel: 'VI',
    aiStyleHint: 'Read smoothly and naturally in native Vietnamese with accurate Vietnamese tones and clear diction.',
  },
  {
    code: 'en-US',
    labelVi: 'Tiếng Anh (English)',
    labelEn: 'English',
    shortLabel: 'EN',
    aiStyleHint: 'Read clearly and naturally in native standard English pronunciation.',
  },
  {
    code: 'ja-JP',
    labelVi: 'Tiếng Nhật (日本語)',
    labelEn: 'Japanese',
    shortLabel: 'JA',
    aiStyleHint: 'Read clearly and naturally in native Japanese pronunciation.',
  },
  {
    code: 'ko-KR',
    labelVi: 'Tiếng Hàn (한국어)',
    labelEn: 'Korean',
    shortLabel: 'KO',
    aiStyleHint: 'Read clearly and naturally in native Korean pronunciation.',
  },
  {
    code: 'zh-CN',
    labelVi: 'Tiếng Trung (中文)',
    labelEn: 'Chinese',
    shortLabel: 'ZH',
    aiStyleHint: 'Read clearly and naturally in native Mandarin Chinese pronunciation.',
  },
  {
    code: 'fr-FR',
    labelVi: 'Tiếng Pháp (Français)',
    labelEn: 'French',
    shortLabel: 'FR',
    aiStyleHint: 'Read clearly and naturally in native French pronunciation.',
  },
  {
    code: 'de-DE',
    labelVi: 'Tiếng Đức (Deutsch)',
    labelEn: 'German',
    shortLabel: 'DE',
    aiStyleHint: 'Read clearly and naturally in native German pronunciation.',
  },
  {
    code: 'es-ES',
    labelVi: 'Tiếng Tây Ban Nha',
    labelEn: 'Spanish',
    shortLabel: 'ES',
    aiStyleHint: 'Read clearly and naturally in native Spanish pronunciation.',
  },
  {
    code: 'th-TH',
    labelVi: 'Tiếng Thái (ไทย)',
    labelEn: 'Thai',
    shortLabel: 'TH',
    aiStyleHint: 'Read clearly and naturally in native Thai pronunciation.',
  },
  {
    code: 'ru-RU',
    labelVi: 'Tiếng Nga (Русский)',
    labelEn: 'Russian',
    shortLabel: 'RU',
    aiStyleHint: 'Read clearly and naturally in native Russian pronunciation.',
  },
];

export function getSpeechLangMeta(code: SpeechLangCode): SpeechLangMeta {
  return SUPPORTED_SPEECH_LANGS.find((l) => l.code === code) || SUPPORTED_SPEECH_LANGS[0];
}

// Vietnamese-exclusive characters (letters & tonal combinations that do not occur together in English/French/German)
const VI_EXCLUSIVE_REGEX = /[ăâđêôơưĂÂĐÊÔƠƯạảãằắẳẵặầấẩẫậẹẻẽềếểễệỉĩịọỏõồốổỗộờớởỡợụủũừứửữựỳỷỹỵẠẢÃẰẮẲẴẶẦẤẨẪẬẸẺẼỀẾỂỄỆỈĨỊỌỎÕỒỐỔỖỘỜỚỞỠỢỤỦŨỪỨỬỮỰỲỶỸỴ]/g;
const VI_ANY_DIACRITIC_REGEX = /[àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵÀÁẢÃẠÈÉẺẼẸÌÍỈĨỊÒÓỎÕỌÙÚỦŨỤỲÝỶỸỴ]/g;

const VI_COMMON_WORDS = new Set([
  'không', 'của', 'trong', 'được', 'với', 'những', 'người', 'này', 'việc', 'cho',
  'các', 'một', 'tại', 'theo', 'từ', 'khi', 'như', 'về', 'để', 'có', 'là', 'và',
  'đã', 'sẽ', 'đang', 'nếu', 'nhưng', 'vì', 'hoặc', 'báo', 'cáo', 'tài', 'liệu',
  'hợp', 'đồng', 'kính', 'gửi', 'cộng', 'hòa', 'xã', 'hội', 'việt', 'nam', 'chào',
  'mừng', 'bạn', 'anh', 'chị', 'công', 'ty', 'doanh', 'nghiệp', 'trình', 'bày',
  'học', 'sinh', 'viên', 'nhân', 'sự', 'kế', 'toán', 'thuế', 'tiền', 'hàng', 'ngày',
  'tháng', 'năm', 'quý', 'đầu', 'tư', 'phát', 'triển', 'quản', 'trị', 'thực', 'hiện',
  'chúng', 'tôi', 'tất', 'cả', 'nhiều', 'hơn', 'nhất', 'phần', 'mềm', 'hệ', 'thống',
  'khong', 'cua', 'duoc', 'nhung', 'nguoi', 'viec', 'tai', 'lieu', 'tieng', 'viet',
]);

const EN_COMMON_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'will', 'your', 'you',
  'are', 'was', 'were', 'been', 'being', 'about', 'into', 'which', 'their', 'there',
  'they', 'them', 'what', 'when', 'where', 'while', 'would', 'could', 'should', 'please',
  'document', 'report', 'summary', 'project', 'overview', 'welcome', 'hello', 'thank',
  'thanks', 'company', 'business', 'market', 'data', 'revenue', 'growth', 'team', 'our',
  'can', 'not', 'but', 'all', 'more', 'also', 'than', 'then', 'only', 'over', 'such',
  'each', 'other', 'some', 'many', 'most', 'very', 'just', 'make', 'made', 'using',
  'used', 'use', 'work', 'working', 'office', 'cloud', 'smart', 'auto', 'voice', 'audio',
  'english', 'vietnamese', 'language', 'meeting', 'contract', 'invoice', 'excel', 'word',
  'slides', 'email', 'plan', 'price', 'free', 'student', 'enterprise', 'security', 'how',
  'why', 'who', 'here', 'today', 'next', 'first', 'second', 'third', 'key', 'executive',
  'financial', 'quarterly', 'annual', 'performance', 'strategy', 'roadmap', 'solution',
  'platform', 'software', 'system', 'feature', 'features', 'users', 'customer', 'customers',
  'support', 'service', 'services', 'management', 'analysis', 'table', 'chart', 'page',
]);

const FR_COMMON_WORDS = new Set([
  'le', 'la', 'les', 'des', 'une', 'pour', 'avec', 'dans', 'sur', 'est', 'sont',
  'nous', 'vous', 'bonjour', 'merci', 'rapport', 'entreprise', 'mais', 'être', 'avec',
]);

const DE_COMMON_WORDS = new Set([
  'der', 'die', 'das', 'und', 'ist', 'sind', 'nicht', 'mit', 'für', 'von', 'auf',
  'ein', 'eine', 'wird', 'werden', 'hallo', 'danke', 'bericht', 'unternehmen',
]);

const ES_COMMON_WORDS = new Set([
  'el', 'los', 'las', 'una', 'para', 'con', 'por', 'que', 'del', 'como', 'pero',
  'hola', 'gracias', 'documento', 'informe', 'empresa', 'proyecto', 'sobre',
]);

// Minimal valid 44-byte silent WAV URI used strictly to unlock HTMLAudioElement inside user tap gesture
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

/**
 * High-accuracy client-side language detection for Read Aloud.
 * Reliably distinguishes Vietnamese vs English (even sentence-by-sentence inside bilingual docs),
 * as well as Japanese, Korean, Chinese, Thai, Russian, French, German, and Spanish.
 */
export function detectSpeechLanguage(
  rawText: string,
  fallbackLang: SpeechLangCode = 'vi-VN'
): SpeechLangCode {
  const text = (rawText || '').trim();
  if (!text) return fallbackLang;

  // 1. Non-Latin script detection (instant & exact)
  if ((text.match(/[\u3040-\u309F\u30A0-\u30FF]/g) || []).length >= 2) return 'ja-JP';
  if ((text.match(/[\uAC00-\uD7AF\u1100-\u11FF]/g) || []).length >= 2) return 'ko-KR';
  if ((text.match(/[\u0E00-\u0E7F]/g) || []).length >= 2) return 'th-TH';
  if ((text.match(/[\u0400-\u04FF]/g) || []).length >= 3) return 'ru-RU';
  if ((text.match(/[\u4E00-\u9FFF]/g) || []).length >= 2) return 'zh-CN';

  // 2. Latin-script scoring (Vietnamese vs English vs French/German/Spanish)
  const viExclusiveHits = (text.match(VI_EXCLUSIVE_REGEX) || []).length;
  const viAnyDiacriticHits = (text.match(VI_ANY_DIACRITIC_REGEX) || []).length;
  const words = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);

  if (words.length === 0) return fallbackLang;

  let viScore = viExclusiveHits * 3.0 + viAnyDiacriticHits * 0.7;
  let enScore = 0;
  let frScore = (text.match(/[çœæÇŒÆ]/g) || []).length * 4;
  let deScore = (text.match(/[ßäöüÄÖÜ]/g) || []).length * 4;
  let esScore = (text.match(/[ñÑ¿¡]/g) || []).length * 5;

  let pureAsciiWords = 0;
  for (const w of words) {
    if (/^[a-z'-]+$/.test(w)) pureAsciiWords += 1;
    if (VI_COMMON_WORDS.has(w)) viScore += 2.6;
    if (EN_COMMON_WORDS.has(w)) enScore += 2.8;
    if (/^[a-z]+(tion|ment|ing|ness|ity|ive|ous|able|ible|ful|less|ship|ware|ized|ised|ed|ly)$/i.test(w) && w.length >= 5) {
      enScore += 1.8;
    }
    if (/[a-z]+('s|n't|'re|'ve|'ll|'m)$/i.test(w)) {
      enScore += 2.2;
    }
    if (FR_COMMON_WORDS.has(w)) frScore += 1.8;
    if (DE_COMMON_WORDS.has(w)) deScore += 1.8;
    if (ES_COMMON_WORDS.has(w)) esScore += 1.8;
  }

  // Zero Vietnamese diacritics at all -> strongly check for English even inside a Vietnamese document!
  if (viExclusiveHits === 0 && viAnyDiacriticHits === 0) {
    if (enScore >= 1.8 && enScore >= viScore && enScore >= frScore && enScore >= deScore && enScore >= esScore) {
      return 'en-US';
    }
    // Pure ASCII multi-word phrase with zero Vietnamese common words (e.g. "Executive Summary Q3", "Revenue Forecast")
    if (viScore < 2 && frScore < 2 && deScore < 2 && esScore < 2 && pureAsciiWords >= 2) {
      return 'en-US';
    }
  }

  // Compare all language scores head-to-head so an English sentence mentioning "Việt Nam" still speaks English!
  const candidates: { code: SpeechLangCode; score: number }[] = [
    { code: 'vi-VN', score: viScore },
    { code: 'en-US', score: enScore },
    { code: 'fr-FR', score: frScore },
    { code: 'de-DE', score: deScore },
    { code: 'es-ES', score: esScore },
  ];
  candidates.sort((a, b) => b.score - a.score);

  if (candidates[0].score < 1.5) {
    return fallbackLang;
  }

  return candidates[0].code;
}

/**
 * Splits long text into natural sentence-aligned chunks (~140-175 chars).
 * Keeps sentences of different languages (e.g. Vietnamese sentence followed by English sentence)
 * in separate chunks so auto-detection switches voices cleanly sentence by sentence!
 */
export function splitIntoSpeechChunks(rawText: string, maxChars = 170): string[] {
  const cleaned = (rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .trim();
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  for (const para of paragraphs) {
    const sentences = para.match(/[^.!?。！？]+[.!?。！？]*\s*/g) || [para];
    let buf = '';
    let bufLang: SpeechLangCode | null = null;

    for (const sent of sentences) {
      const s = sent.trim();
      if (!s) continue;
      const sLang = detectSpeechLanguage(s, bufLang || 'vi-VN');

      // Flush buffer immediately if language changes (VI <-> EN) or length exceeds maxChars
      if (buf && ((bufLang && sLang !== bufLang) || buf.length + 1 + s.length > maxChars)) {
        chunks.push(buf);
        buf = s;
        bufLang = sLang;
      } else {
        buf = buf ? `${buf} ${s}` : s;
        bufLang = bufLang || sLang;
      }

      // Guard ultra-long sentence without punctuation
      while (buf.length > maxChars * 1.25) {
        let cutIdx = buf.lastIndexOf(', ', maxChars);
        if (cutIdx < 40) cutIdx = buf.lastIndexOf(' ', maxChars);
        const splitAt = cutIdx > 40 ? cutIdx : maxChars;
        chunks.push(buf.slice(0, splitAt).trim());
        buf = buf.slice(splitAt).trim();
      }
    }
    if (buf) chunks.push(buf);
  }
  return chunks;
}

/**
 * Reliably retrieves browser voices (waiting briefly for Chrome/Edge async `voiceschanged`).
 */
export function getBrowserVoicesAsync(timeoutMs = 700): Promise<SpeechSynthesisVoice[]> {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return Promise.resolve([]);
  }
  const existing = window.speechSynthesis.getVoices();
  if (existing && existing.length > 0) {
    return Promise.resolve(existing);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.removeEventListener?.('voiceschanged', onVoices);
      resolve(window.speechSynthesis.getVoices() || []);
    };
    const onVoices = () => finish();
    window.speechSynthesis.addEventListener?.('voiceschanged', onVoices);
    setTimeout(finish, timeoutMs);
  });
}

/**
 * Picks the highest-quality native SpeechSynthesisVoice strictly matching the target language.
 * Returns null if the OS/browser has NO voice installed for that language (never falls back to wrong accent!).
 */
export function pickBestNativeVoice(
  voices: SpeechSynthesisVoice[],
  langCode: SpeechLangCode
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const targetFull = langCode.toLowerCase().replace('_', '-');
  const targetPrefix = targetFull.split('-')[0];

  const matching = voices.filter((v) => {
    const vLang = (v.lang || '').toLowerCase().replace('_', '-');
    const vName = (v.name || '').toLowerCase();
    if (vLang === targetFull || vLang.startsWith(`${targetPrefix}-`) || vLang === targetPrefix) {
      return true;
    }
    if (
      targetPrefix === 'vi' &&
      (vName.includes('vietnam') || vName.includes('tiếng việt') || vName.includes('hoaimy') || vName.includes('namminh'))
    ) {
      return true;
    }
    return false;
  });

  if (matching.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    let score = 0;
    const name = (v.name || '').toLowerCase();
    const vLang = (v.lang || '').toLowerCase().replace('_', '-');
    if (vLang === targetFull) score += 20;
    if (name.includes('natural') || name.includes('neural')) score += 45;
    if (name.includes('online')) score += 25;
    if (name.includes('google')) score += 22;
    if (
      targetPrefix === 'vi' &&
      (name.includes('hoaimy') || name.includes('namminh') || name.includes('linh') || name.includes('tiếng việt') || name.includes('vietnam'))
    ) {
      score += 35;
    }
    if (targetPrefix === 'en' && (name.includes('aria') || name.includes('jenny') || name.includes('samantha') || name.includes('us english'))) {
      score += 20;
    }
    if (!v.localService) score += 8;
    return score;
  };

  return [...matching].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

export interface SmartSpeechStatus {
  speaking: boolean;
  loading: boolean;
  activeLang: SpeechLangCode;
  voiceLabel: string;
  usingAiVoice: boolean;
  chunkIndex: number;
  totalChunks: number;
  blockIndex?: number;
  errorMessage?: string;
}

export interface SmartSpeechOptions {
  langMode?: SpeechLangMode;
  fallbackLang?: SpeechLangCode;
  rate?: number;
  pitch?: number;
  voiceId?: StudioVoiceId;
  deviceVoiceURI?: string;
  studioStyle?: StudioStyleId;
  preferAiVoice?: boolean;
  blocks?: { blockIndex: number; text: string }[];
  startFromBlockIndex?: number;
  onStatus?: (status: SmartSpeechStatus) => void;
}

export async function downloadSpeechAudioMp3(
  rawText: string,
  langCode: SpeechLangCode | 'auto',
  voiceName: StudioVoiceId = 'Kore',
  fileName = 'vinaoffice-audio.mp3'
): Promise<boolean> {
  const chunks = splitIntoSpeechChunks(rawText.slice(0, 6000), 165);
  if (chunks.length === 0) return false;
  const safeVoice = voiceName === 'device' ? 'Kore' : voiceName;
  const fallback = langCode === 'auto' ? detectSpeechLanguage(rawText, 'vi-VN') : langCode;
  const parts: BlobPart[] = [];
  for (const ch of chunks) {
    const chunkLang = langCode === 'auto' ? detectSpeechLanguage(ch, fallback) : langCode;
    const params = new URLSearchParams({
      text: ch,
      lang: chunkLang,
      voice: safeVoice,
    });
    const res = await memberAuthFetch(`/api/vinaoffice/ai/tts-stream?${params.toString()}`);
    if (!res.ok) continue;
    const buf = await res.arrayBuffer();
    if (buf.byteLength > 200) parts.push(buf);
  }
  if (parts.length === 0) return false;
  const blob = new Blob(parts, { type: 'audio/mpeg' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.mp3') ? fileName : `${fileName}.mp3`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}

interface PrefetchedCloudChunk {
  blobUrl: string;
  engine: string;
  resolvedLang: SpeechLangCode;
}

/**
 * Smart multi-language Cloud Read Aloud controller:
 * - Auto-detects language per sentence (Vietnamese -> VI voice, English -> EN voice, etc.)
 * - Unlocks HTMLAudioElement synchronously on click with a silent WAV (no stale audio.load() onerror race!)
 * - Fetches verified Cloud TTS MP3/WAV blobs with background prefetching for gapless playback
 * - Supports speeds 0.85x to 3.0x and never silently falls back to wrong-language browser speechSynthesis
 */
export class SmartSpeechPlayer {
  private runId = 0;
  private sharedAudio: HTMLAudioElement | null = null;
  private activeAbort: AbortController | null = null;
  private activeBlobUrls = new Set<string>();
  private currentRate = 1;
  private currentPitch = 1;
  private isRunning = false;

  private ensureSharedAudio(): HTMLAudioElement {
    if (!this.sharedAudio) {
      const audio = new Audio();
      audio.preload = 'auto';
      (audio as HTMLAudioElement & { playsInline?: boolean }).playsInline = true;
      audio.setAttribute('playsinline', '');
      this.sharedAudio = audio;
    }
    return this.sharedAudio;
  }

  private revokeBlobUrl(url: string | null | undefined): void {
    if (!url) return;
    if (this.activeBlobUrls.has(url)) {
      this.activeBlobUrls.delete(url);
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
  }

  private revokeAllBlobUrls(): void {
    for (const url of this.activeBlobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // ignore
      }
    }
    this.activeBlobUrls.clear();
  }

  public stop(): void {
    this.runId += 1;
    this.isRunning = false;
    if (this.activeAbort) {
      try {
        this.activeAbort.abort();
      } catch {
        // ignore
      }
      this.activeAbort = null;
    }
    if (this.sharedAudio) {
      try {
        this.sharedAudio.onended = null;
        this.sharedAudio.onerror = null;
        this.sharedAudio.onplaying = null;
        this.sharedAudio.pause();
        this.sharedAudio.currentTime = 0;
      } catch {
        // ignore
      }
    }
    this.revokeAllBlobUrls();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  public setRate(rate: number): void {
    this.currentRate = Math.max(0.6, Math.min(3, rate || 1));
    if (this.sharedAudio) {
      try {
        this.sharedAudio.playbackRate = this.currentRate;
      } catch {
        // ignore
      }
    }
  }

  public setPitch(pitch: number): void {
    this.currentPitch = Math.max(0.65, Math.min(1.5, pitch || 1));
  }

  private buildStreamUrl(
    text: string,
    langCode: SpeechLangCode,
    voiceName: Exclude<StudioVoiceId, 'device'>,
    studioStyle: StudioStyleId
  ): string {
    const meta = getSpeechLangMeta(langCode);
    const styleObj = STUDIO_STYLE_OPTIONS.find((s) => s.id === studioStyle) || STUDIO_STYLE_OPTIONS[0];
    const params = new URLSearchParams({
      text,
      lang: langCode,
      voice: voiceName,
      style: `${meta.aiStyleHint} ${styleObj.promptHint}`,
    });
    return `/api/vinaoffice/ai/tts-stream?${params.toString()}`;
  }

  private async fetchCloudAudioBlob(
    text: string,
    langCode: SpeechLangCode,
    voiceName: Exclude<StudioVoiceId, 'device'>,
    studioStyle: StudioStyleId,
    signal: AbortSignal
  ): Promise<PrefetchedCloudChunk | null> {
    const url = this.buildStreamUrl(text, langCode, voiceName, studioStyle);
    // Attempt 1: Fast binary GET /api/vinaoffice/ai/tts-stream (20s timeout so Gemini Studio voices never abort mid-synthesis)
    {
      if (signal.aborted) return null;
      const reqCtrl = new AbortController();
      const onParentAbort = () => reqCtrl.abort();
      signal.addEventListener('abort', onParentAbort, { once: true });
      const timeoutId = window.setTimeout(() => reqCtrl.abort(), 20000);
      try {
        const res = await fetch(url, { signal: reqCtrl.signal, cache: 'default' });
        window.clearTimeout(timeoutId);
        signal.removeEventListener('abort', onParentAbort);
        if (res.ok) {
          const ctype = (res.headers.get('content-type') || '').toLowerCase();
          if (!ctype || ctype.includes('audio') || ctype.includes('octet-stream')) {
            const blob = await res.blob();
            if (blob.size >= 200 && !signal.aborted) {
              const blobUrl = URL.createObjectURL(blob);
              this.activeBlobUrls.add(blobUrl);
              const headerLang = (res.headers.get('X-TTS-Lang') || langCode) as SpeechLangCode;
              const engine = res.headers.get('X-TTS-Engine') || 'cloud_native';
              return {
                blobUrl,
                engine,
                resolvedLang: SUPPORTED_SPEECH_LANGS.some((l) => l.code === headerLang) ? headerLang : langCode,
              };
            }
          }
        }
      } catch {
        window.clearTimeout(timeoutId);
        signal.removeEventListener('abort', onParentAbort);
        if (signal.aborted) return null;
      }
    }

    // Attempt 2: POST /api/ai/tts JSON base64 fallback (bypasses CDN/proxy query-string UTF-8 issues on custom domains)
    if (!signal.aborted) {
      const reqCtrl = new AbortController();
      const onParentAbort = () => reqCtrl.abort();
      signal.addEventListener('abort', onParentAbort, { once: true });
      const timeoutId = window.setTimeout(() => reqCtrl.abort(), 20000);
      try {
        const meta = getSpeechLangMeta(langCode);
        const styleObj = STUDIO_STYLE_OPTIONS.find((s) => s.id === studioStyle) || STUDIO_STYLE_OPTIONS[0];
        const postRes = await memberAuthFetch('/api/vinaoffice/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: reqCtrl.signal,
          body: JSON.stringify({
            text,
            langCode,
            voiceName,
            styleHint: `${meta.aiStyleHint} ${styleObj.promptHint}`,
          }),
        });
        window.clearTimeout(timeoutId);
        signal.removeEventListener('abort', onParentAbort);
        if (postRes.ok) {
          const json = (await postRes.json().catch(() => ({}))) as {
            audioBase64?: string;
            mimeType?: string;
            engine?: string;
            lang?: string;
          };
          if (json.audioBase64 && !signal.aborted) {
            const binaryStr = atob(json.audioBase64);
            const bytes = new Uint8Array(binaryStr.length);
            for (let b = 0; b < binaryStr.length; b += 1) {
              bytes[b] = binaryStr.charCodeAt(b);
            }
            const blob = new Blob([bytes], { type: json.mimeType || 'audio/wav' });
            if (blob.size >= 200) {
              const blobUrl = URL.createObjectURL(blob);
              this.activeBlobUrls.add(blobUrl);
              const resolved = (json.lang || langCode) as SpeechLangCode;
              return {
                blobUrl,
                engine: json.engine || 'cloud_native',
                resolvedLang: SUPPORTED_SPEECH_LANGS.some((l) => l.code === resolved) ? resolved : langCode,
              };
            }
          }
        }
      } catch {
        window.clearTimeout(timeoutId);
        signal.removeEventListener('abort', onParentAbort);
      }
    }

    return null;
  }

  private mapLangToTl(langCode: SpeechLangCode): string {
    const lc = langCode.toLowerCase();
    if (lc.startsWith('vi')) return 'vi';
    if (lc.startsWith('en')) return 'en';
    if (lc.startsWith('ja')) return 'ja';
    if (lc.startsWith('ko')) return 'ko';
    if (lc.startsWith('zh')) return 'zh-CN';
    if (lc.startsWith('fr')) return 'fr';
    if (lc.startsWith('de')) return 'de';
    if (lc.startsWith('es')) return 'es';
    if (lc.startsWith('th')) return 'th';
    if (lc.startsWith('ru')) return 'ru';
    return 'vi';
  }

  /**
   * Direct client-side no-referrer Cloud TTS playback (works even on pure static CDN / Vercel domains
   * when /api/vinaoffice/ai/tts-stream is unavailable, because HTMLAudioElement loads opaque audio without CORS).
   */
  private async playDirectCloudAudio(
    text: string,
    langCode: SpeechLangCode,
    myRunId: number,
    onPlaying?: () => void
  ): Promise<boolean> {
    if (this.runId !== myRunId || typeof window === 'undefined') return false;
    const tl = this.mapLangToTl(langCode);
    const urls = [
      `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text.slice(0, 180))}`,
      `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text.slice(0, 180))}`,
    ];

    const audio = this.ensureSharedAudio();
    audio.setAttribute('referrerpolicy', 'no-referrer');
    try {
      (audio as HTMLAudioElement & { referrerPolicy?: string }).referrerPolicy = 'no-referrer';
    } catch {
      // ignore
    }

    for (const directUrl of urls) {
      if (this.runId !== myRunId) return false;
      const ok = await new Promise<boolean>((resolve) => {
        let settled = false;
        const safety = window.setTimeout(() => finish(false), 7500);
        const finish = (res: boolean) => {
          if (settled) return;
          settled = true;
          window.clearTimeout(safety);
          audio.onended = null;
          audio.onerror = null;
          audio.onplaying = null;
          resolve(res);
        };
        audio.onplaying = () => {
          window.clearTimeout(safety);
          if (this.runId !== myRunId) {
            finish(false);
            return;
          }
          try {
            audio.playbackRate = this.currentRate;
          } catch {
            // ignore
          }
          onPlaying?.();
        };
        audio.onended = () => finish(true);
        audio.onerror = () => finish(false);
        audio.src = directUrl;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => finish(false));
        }
      });
      if (ok) return true;
    }
    return false;
  }

  private playBlobUrl(
    blobUrl: string,
    myRunId: number,
    onPlaying?: () => void
  ): Promise<boolean> {
    if (this.runId !== myRunId || typeof window === 'undefined') {
      return Promise.resolve(false);
    }
    const audio = this.ensureSharedAudio();
    return new Promise<boolean>((resolve) => {
      let settled = false;
      let retriedOnce = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        resolve(ok);
      };

      audio.onplaying = () => {
        if (this.runId !== myRunId) {
          finish(false);
          return;
        }
        try {
          audio.playbackRate = this.currentRate;
        } catch {
          // ignore
        }
        onPlaying?.();
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);

      try {
        audio.pause();
      } catch {
        // ignore
      }
      audio.src = blobUrl;
      try {
        audio.load();
        audio.playbackRate = this.currentRate;
      } catch {
        // ignore
      }

      const attemptPlay = () => {
        if (this.runId !== myRunId || settled) {
          finish(false);
          return;
        }
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch((err: unknown) => {
            if (this.runId !== myRunId || settled) {
              finish(false);
              return;
            }
            const errName = (err as { name?: string })?.name || '';
            if (!retriedOnce && (errName === 'AbortError' || errName === 'NotAllowedError')) {
              retriedOnce = true;
              window.setTimeout(attemptPlay, 90);
              return;
            }
            finish(false);
          });
        }
      };
      attemptPlay();
    });
  }

  private speakStrictNativeVoice(
    text: string,
    langCode: SpeechLangCode,
    voice: SpeechSynthesisVoice | null,
    myRunId: number
  ): Promise<boolean> {
    return new Promise((resolve) => {
      if (this.runId !== myRunId || typeof window === 'undefined' || !('speechSynthesis' in window)) {
        resolve(false);
        return;
      }
      let finished = false;
      let keepAlive: number | null = null;
      let safetyTimeout: number | null = null;

      const done = (ok: boolean) => {
        if (finished) return;
        finished = true;
        if (keepAlive !== null) window.clearInterval(keepAlive);
        if (safetyTimeout !== null) window.clearTimeout(safetyTimeout);
        resolve(ok);
      };

      // Chrome silently drops speak() if called synchronously right after speechSynthesis.cancel().
      // Waiting 65ms avoids the silent-cancel race when switching device voices!
      window.setTimeout(() => {
        if (this.runId !== myRunId || finished) {
          done(false);
          return;
        }
        try {
          window.speechSynthesis.resume();
        } catch {
          // ignore
        }
        const utter = new SpeechSynthesisUtterance(text);
        if (voice) {
          utter.voice = voice;
          utter.lang = voice.lang || langCode;
        } else {
          utter.lang = langCode;
        }
        utter.rate = Math.max(0.5, Math.min(2.5, this.currentRate));
        utter.pitch = Math.max(0.65, Math.min(1.5, this.currentPitch));

        keepAlive = window.setInterval(() => {
          if (this.runId !== myRunId || finished) {
            if (keepAlive !== null) window.clearInterval(keepAlive);
            return;
          }
          try {
            if (window.speechSynthesis.paused) {
              window.speechSynthesis.resume();
            }
          } catch {
            // ignore
          }
        }, 4000);

        safetyTimeout = window.setTimeout(() => done(true), Math.max(12000, text.length * 140));
        utter.onend = () => done(true);
        utter.onerror = () => done(false);
        window.speechSynthesis.speak(utter);
      }, 65);
    });
  }

  public start(rawText: string, options: SmartSpeechOptions = {}): Promise<void> {
    this.stop();
    const myRunId = this.runId;
    const abortController = new AbortController();
    this.activeAbort = abortController;
    this.currentRate = Math.max(0.6, Math.min(3, options.rate || 1));
    this.currentPitch = Math.max(0.65, Math.min(1.5, options.pitch || 1));

    const selectedVoice: StudioVoiceId = options.voiceId || (options.preferAiVoice === false ? 'device' : 'Kore');
    const customDeviceVoiceURI = (options.deviceVoiceURI || '').trim();
    const studioStyle: StudioStyleId = options.studioStyle || 'studio_anchor';
    const wantCloudVoice = selectedVoice !== 'device';
    const aiVoiceName: Exclude<StudioVoiceId, 'device'> =
      selectedVoice === 'device' ? 'Kore' : selectedVoice;

    // Build sentence-aligned chunk entries (compact 135-char chunks keep Studio TTS response crisp at ~1.5-2.5s)
    const rawEntries: { text: string; blockIndex?: number }[] = [];
    if (options.blocks && options.blocks.length > 0) {
      const startBlk = Math.max(0, options.startFromBlockIndex || 0);
      for (const blk of options.blocks) {
        if (blk.blockIndex < startBlk) continue;
        const subChunks = splitIntoSpeechChunks(blk.text, 135);
        for (const ch of subChunks) {
          rawEntries.push({ text: ch, blockIndex: blk.blockIndex });
        }
      }
    } else {
      const chunks = splitIntoSpeechChunks(rawText.slice(0, 12000), 135);
      for (const ch of chunks) {
        rawEntries.push({ text: ch });
      }
    }

    if (rawEntries.length === 0) return Promise.resolve();

    const langMode: SpeechLangMode = options.langMode || 'auto';
    const docLang =
      langMode === 'auto'
        ? detectSpeechLanguage(rawText, options.fallbackLang || 'vi-VN')
        : langMode;

    const plan = rawEntries.map(({ text, blockIndex }) => {
      const chunkLang = langMode === 'auto' ? detectSpeechLanguage(text, docLang) : langMode;
      return { text, blockIndex, chunkLang };
    });

    this.isRunning = true;
    const voiceMeta = STUDIO_VOICE_OPTIONS.find((v) => v.id === aiVoiceName) || STUDIO_VOICE_OPTIONS[0];

    // Synchronously unlock sharedAudio inside the user click gesture using a valid silent WAV
    if (wantCloudVoice && typeof window !== 'undefined') {
      const audio = this.ensureSharedAudio();
      try {
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        audio.src = SILENT_WAV_DATA_URI;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            // ignore silent unlock errors
          });
        }
      } catch {
        // ignore
      }
    }

    const firstMeta = getSpeechLangMeta(plan[0].chunkLang);
    options.onStatus?.({
      speaking: true,
      loading: wantCloudVoice,
      activeLang: plan[0].chunkLang,
      voiceLabel: wantCloudVoice
        ? `Cloud ${voiceMeta.shortLabel} · ${firstMeta.labelVi}`
        : firstMeta.labelVi,
      usingAiVoice: wantCloudVoice,
      chunkIndex: 0,
      totalChunks: plan.length,
      blockIndex: plan[0].blockIndex,
    });

    return (async () => {
      try {
        const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
        let useCloud = wantCloudVoice && !offline;
        let browserVoices = await getBrowserVoicesAsync(500);

        let prefetchedNext: Promise<PrefetchedCloudChunk | null> | null = useCloud
          ? this.fetchCloudAudioBlob(plan[0].text, plan[0].chunkLang, aiVoiceName, studioStyle, abortController.signal)
          : null;

        for (let i = 0; i < plan.length; i += 1) {
          if (this.runId !== myRunId || !this.isRunning) break;
          const step = plan[i];
          const meta = getSpeechLangMeta(step.chunkLang);

          if (useCloud) {
            options.onStatus?.({
              speaking: true,
              loading: true,
              activeLang: step.chunkLang,
              voiceLabel: `Cloud ${voiceMeta.shortLabel} · ${meta.labelVi}`,
              usingAiVoice: true,
              chunkIndex: i,
              totalChunks: plan.length,
              blockIndex: step.blockIndex,
            });

            const fetched = prefetchedNext
              ? await prefetchedNext
              : await this.fetchCloudAudioBlob(step.text, step.chunkLang, aiVoiceName, studioStyle, abortController.signal);
            prefetchedNext = null;

            if (this.runId !== myRunId || !this.isRunning) {
              this.revokeBlobUrl(fetched?.blobUrl);
              break;
            }

            if (fetched) {
              // Start prefetching chunk i+1 in parallel while chunk i plays
              if (i + 1 < plan.length) {
                const nextStep = plan[i + 1];
                prefetchedNext = this.fetchCloudAudioBlob(
                  nextStep.text,
                  nextStep.chunkLang,
                  aiVoiceName,
                  studioStyle,
                  abortController.signal
                );
              }
              const resolvedMeta = getSpeechLangMeta(fetched.resolvedLang);
              const engineTag = fetched.engine === 'gemini_studio' ? `Studio ${voiceMeta.shortLabel}` : 'Cloud Neural';
              const played = await this.playBlobUrl(fetched.blobUrl, myRunId, () => {
                options.onStatus?.({
                  speaking: true,
                  loading: false,
                  activeLang: fetched.resolvedLang,
                  voiceLabel: `${engineTag} · ${resolvedMeta.labelVi}`,
                  usingAiVoice: true,
                  chunkIndex: i,
                  totalChunks: plan.length,
                  blockIndex: step.blockIndex,
                });
              });
              this.revokeBlobUrl(fetched.blobUrl);
              if (played) continue;
            } else {
              // Attempt 3: Direct no-referrer Cloud Vietnamese MP3 (works even on pure static Vercel builds!)
              const directOk = await this.playDirectCloudAudio(step.text, step.chunkLang, myRunId, () => {
                options.onStatus?.({
                  speaking: true,
                  loading: false,
                  activeLang: step.chunkLang,
                  voiceLabel: `Cloud Direct · ${meta.labelVi}`,
                  usingAiVoice: true,
                  chunkIndex: i,
                  totalChunks: plan.length,
                  blockIndex: step.blockIndex,
                });
              });
              if (directOk) continue;

              // Only switch to Device TTS if BOTH /api/ai/tts* AND direct Cloud audio failed
              useCloud = false;
            }

            // Guaranteed Device TTS Fallback (works offline)
            if (this.runId === myRunId && this.isRunning) {
              if (!browserVoices.length) browserVoices = await getBrowserVoicesAsync(500);
              const strictVoice =
                (customDeviceVoiceURI
                  ? browserVoices.find((v) => v.voiceURI === customDeviceVoiceURI || v.name === customDeviceVoiceURI) || null
                  : null) || pickBestNativeVoice(browserVoices, step.chunkLang);
              const fallbackLabel = strictVoice
                ? `${strictVoice.name} (${meta.shortLabel})`
                : step.chunkLang === 'vi-VN'
                ? 'Thiết bị thiếu giọng VI (hãy bật mạng để dùng Cloud Việt)'
                : `Giọng thiết bị (${meta.shortLabel})`;
              options.onStatus?.({
                speaking: true,
                loading: false,
                activeLang: step.chunkLang,
                voiceLabel: fallbackLabel,
                usingAiVoice: false,
                chunkIndex: i,
                totalChunks: plan.length,
                blockIndex: step.blockIndex,
              });
              await this.speakStrictNativeVoice(step.text, step.chunkLang, strictVoice, myRunId);
            }
          } else {
            if (!browserVoices.length) browserVoices = await getBrowserVoicesAsync(500);
            const strictVoice =
              (customDeviceVoiceURI
                ? browserVoices.find((v) => v.voiceURI === customDeviceVoiceURI || v.name === customDeviceVoiceURI) || null
                : null) || pickBestNativeVoice(browserVoices, step.chunkLang);
            const fallbackLabel = strictVoice
              ? strictVoice.name
              : step.chunkLang === 'vi-VN'
              ? 'Thiết bị thiếu gói giọng Tiếng Việt — hãy chọn giọng Cloud (Kore)'
              : `Giọng thiết bị (${meta.shortLabel})`;
            options.onStatus?.({
              speaking: true,
              loading: false,
              activeLang: step.chunkLang,
              voiceLabel: fallbackLabel,
              usingAiVoice: false,
              chunkIndex: i,
              totalChunks: plan.length,
              blockIndex: step.blockIndex,
            });
            await this.speakStrictNativeVoice(step.text, step.chunkLang, strictVoice, myRunId);
          }
        }
      } finally {
        if (this.runId === myRunId) {
          this.isRunning = false;
          this.revokeAllBlobUrls();
          options.onStatus?.({
            speaking: false,
            loading: false,
            activeLang: docLang,
            voiceLabel: '',
            usingAiVoice: false,
            chunkIndex: 0,
            totalChunks: 0,
            blockIndex: undefined,
          });
        }
      }
    })();
  }
}
