import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Globe,
  Lock,
  Smile,
  ThumbsUp,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SocialReactionItem, SocialReactionType } from '../types';

/* ============================================================================
 * 1. Rich Post Metadata Codec (Audience, Status Card BG, Font, Align)
 * ========================================================================== */

export type VinaBookAudience = 'public' | 'friends' | 'private';
export type VinaBookFont = 'sans' | 'serif' | 'mono';
export type VinaBookAlign = 'left' | 'center';

export interface VinaBookTaggedPerson {
  uid: string;
  name: string;
}

export interface VinaBookRichMeta {
  audience: VinaBookAudience;
  bg: string;
  font: VinaBookFont;
  align: VinaBookAlign;
  feeling?: string;
  checkin?: string;
  taggedUsers?: VinaBookTaggedPerson[];
  gifUrl?: string;
  ctaMessage?: boolean;
  ctaWhatsApp?: string;
  ctaCall?: boolean;
  ctaCallPhone?: string;
}

export const DEFAULT_VINABOOK_META: VinaBookRichMeta = {
  audience: 'public',
  bg: 'none',
  font: 'sans',
  align: 'left',
};

export interface StatusCardBgOption {
  id: string;
  label: string;
  previewClass: string;
  cardClass: string;
}

export const STATUS_CARD_BACKGROUNDS: StatusCardBgOption[] = [
  {
    id: 'none',
    label: 'Mặc định',
    previewClass: 'bg-white border border-slate-300 dark:bg-slate-800 dark:border-slate-600',
    cardClass: '',
  },
  {
    id: 'ocean',
    label: 'Biển xanh',
    previewClass: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500',
    cardClass: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500 text-white',
  },
  {
    id: 'sunset',
    label: 'Hoàng hôn',
    previewClass: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400',
    cardClass: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400 text-white',
  },
  {
    id: 'emerald',
    label: 'Ngọc lục bảo',
    previewClass: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600',
    cardClass: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 text-white',
  },
  {
    id: 'violet',
    label: 'Tím hoàng gia',
    previewClass: 'bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500',
    cardClass: 'bg-gradient-to-br from-violet-600 via-purple-600 to-fuchsia-500 text-white',
  },
  {
    id: 'gold',
    label: 'Vàng năng lượng',
    previewClass: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500',
    cardClass: 'bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-white',
  },
  {
    id: 'midnight',
    label: 'Đêm chuyên nghiệp',
    previewClass: 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900',
    cardClass: 'bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-900 text-white',
  },
];

export const AUDIENCE_OPTIONS: Array<{
  id: VinaBookAudience;
  label: string;
  desc: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'public', label: 'Công khai', desc: 'Mọi thành viên VinaBook đều thấy', Icon: Globe },
  { id: 'friends', label: 'Bạn bè', desc: 'Chỉ bạn bè đã kết bạn đồng ý mới thấy', Icon: Users },
  { id: 'private', label: 'Chỉ mình tôi', desc: 'Lưu riêng tư trên tài khoản của bạn', Icon: Lock },
];

const VB_META_PREFIX_RE = /^\[\[vb:([a-z0-9=;_\-]+)\]\]\n?/i;
const VB_EXT_PREFIX_RE = /^\[\[vbext:([A-Za-z0-9+/=]+)\]\]\n?/;

function encodeUtf8Base64(str: string): string {
  try {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  } catch {
    return '';
  }
}

function decodeUtf8Base64(b64: string): string {
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return '';
  }
}

export function normalizeCompactLines(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function encodeVinaBookContent(meta: VinaBookRichMeta, body: string): string {
  const cleanBody = normalizeCompactLines(body);
  const extObj: Record<string, unknown> = {};
  if (meta.feeling) extObj.feeling = meta.feeling;
  if (meta.checkin) extObj.checkin = meta.checkin;
  if (meta.taggedUsers && meta.taggedUsers.length > 0) extObj.taggedUsers = meta.taggedUsers.slice(0, 15);
  if (meta.gifUrl) extObj.gifUrl = meta.gifUrl;
  if (meta.ctaMessage) extObj.ctaMessage = true;
  if (meta.ctaWhatsApp) extObj.ctaWhatsApp = meta.ctaWhatsApp;
  if (meta.ctaCall) extObj.ctaCall = true;
  if (meta.ctaCallPhone) extObj.ctaCallPhone = meta.ctaCallPhone;

  const hasExt = Object.keys(extObj).length > 0;
  const isDefaultBase =
    meta.audience === 'public' &&
    meta.bg === 'none' &&
    meta.font === 'sans' &&
    meta.align === 'left';

  const prefixes: string[] = [];
  if (!isDefaultBase) {
    prefixes.push(`[[vb:audience=${meta.audience};bg=${meta.bg};font=${meta.font};align=${meta.align}]]`);
  }
  if (hasExt) {
    const encoded = encodeUtf8Base64(JSON.stringify(extObj));
    if (encoded) prefixes.push(`[[vbext:${encoded}]]`);
  }
  if (prefixes.length === 0) return cleanBody;
  return `${prefixes.join('\n')}\n${cleanBody}`;
}

export function parseVinaBookContent(raw: string): { meta: VinaBookRichMeta; body: string } {
  let cursor = String(raw || '');
  const meta: VinaBookRichMeta = { ...DEFAULT_VINABOOK_META };

  const baseMatch = cursor.match(VB_META_PREFIX_RE);
  if (baseMatch) {
    const pairs = baseMatch[1].split(';');
    for (const pair of pairs) {
      const [k, v] = pair.split('=');
      if (k === 'audience' && (v === 'public' || v === 'friends' || v === 'private')) {
        meta.audience = v;
      } else if (k === 'bg' && STATUS_CARD_BACKGROUNDS.some((b) => b.id === v)) {
        meta.bg = v;
      } else if (k === 'font' && (v === 'sans' || v === 'serif' || v === 'mono')) {
        meta.font = v;
      } else if (k === 'align' && (v === 'left' || v === 'center')) {
        meta.align = v;
      }
    }
    cursor = cursor.slice(baseMatch[0].length);
  }

  const extMatch = cursor.match(VB_EXT_PREFIX_RE);
  if (extMatch) {
    try {
      const parsed = JSON.parse(decodeUtf8Base64(extMatch[1])) as Partial<VinaBookRichMeta>;
      if (typeof parsed.feeling === 'string') meta.feeling = parsed.feeling;
      if (typeof parsed.checkin === 'string') meta.checkin = parsed.checkin;
      if (Array.isArray(parsed.taggedUsers)) {
        meta.taggedUsers = parsed.taggedUsers.filter(
          (u): u is VinaBookTaggedPerson => Boolean(u && typeof u.name === 'string')
        );
      }
      if (typeof parsed.gifUrl === 'string') meta.gifUrl = parsed.gifUrl;
      if (parsed.ctaMessage) meta.ctaMessage = true;
      if (typeof parsed.ctaWhatsApp === 'string') meta.ctaWhatsApp = parsed.ctaWhatsApp;
      if (parsed.ctaCall) meta.ctaCall = true;
      if (typeof parsed.ctaCallPhone === 'string') meta.ctaCallPhone = parsed.ctaCallPhone;
    } catch {
      // ignore malformed ext
    }
    cursor = cursor.slice(extMatch[0].length);
  }

  return { meta, body: normalizeCompactLines(cursor) };
}

/* ============================================================================
 * 2. Threaded Comment Reply Codec ([[reply:parentId|parentAuthor]])
 * ========================================================================== */

const REPLY_PREFIX_RE = /^\[\[reply:([a-zA-Z0-9_\-]+)\|([^\]]{1,80})\]\]\s*/;

export function encodeCommentReply(parentId: string, parentAuthor: string, text: string): string {
  const safeAuthor = parentAuthor.replace(/[\[\]|]/g, '').trim().slice(0, 60) || 'Thành viên';
  return `[[reply:${parentId}|${safeAuthor}]] ${text.trim()}`;
}

export function parseCommentReply(raw: string): {
  parentId: string | null;
  parentAuthor: string | null;
  text: string;
} {
  const safeRaw = String(raw || '');
  const m = safeRaw.match(REPLY_PREFIX_RE);
  if (!m) return { parentId: null, parentAuthor: null, text: safeRaw };
  return {
    parentId: m[1],
    parentAuthor: m[2],
    text: safeRaw.slice(m[0].length),
  };
}

/* ============================================================================
 * 3. XSS-Safe Rich Text Renderer (STRICT Single-Line Rhythm — No Double Spacing)
 * ========================================================================== */

export function hasRichMarkdownTokens(text: string): boolean {
  return /(\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|`[^`\n]+`|\*[^*\n]+\*|^##\s+|^-\s+|^>\s+)/m.test(
    text || ''
  );
}

export function applySmartMarkdownFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  prefix: string,
  suffix = '',
  linePrefix = false
): { nextValue: string; selStart: number; selEnd: number } {
  const start = Math.max(0, Math.min(selectionStart, value.length));
  const end = Math.max(start, Math.min(selectionEnd, value.length));
  const selected = value.slice(start, end);

  if (linePrefix) {
    const target = selected || 'Nội dung';
    const lines = target.split('\n');
    const allHavePrefix = lines.every((ln) => !ln.trim() || ln.startsWith(prefix));
    const formatted = lines
      .map((ln) => {
        if (!ln.trim()) return ln;
        return allHavePrefix ? ln.slice(prefix.length) : ln.startsWith(prefix) ? ln : `${prefix}${ln}`;
      })
      .join('\n');
    const nextValue = value.slice(0, start) + formatted + value.slice(end);
    return {
      nextValue,
      selStart: selected ? start : start + prefix.length,
      selEnd: start + formatted.length,
    };
  }

  const placeholderMap: Record<string, string> = {
    '**': 'chữ in đậm',
    '*': 'chữ in nghiêng',
    __: 'chữ gạch chân',
    '==': 'chữ tô sáng',
    '`': 'mã lệnh',
  };

  if (!selected) {
    const placeholder = placeholderMap[prefix] || 'chữ nổi bật';
    const nextValue = value.slice(0, start) + prefix + placeholder + suffix + value.slice(end);
    return {
      nextValue,
      selStart: start + prefix.length,
      selEnd: start + prefix.length + placeholder.length,
    };
  }

  // Case 1: Selected text is immediately surrounded by prefix/suffix outside the selection -> toggle OFF
  if (
    start >= prefix.length &&
    value.slice(start - prefix.length, start) === prefix &&
    value.slice(end, end + suffix.length) === suffix
  ) {
    const nextValue =
      value.slice(0, start - prefix.length) + selected + value.slice(end + suffix.length);
    return {
      nextValue,
      selStart: start - prefix.length,
      selEnd: end - prefix.length,
    };
  }

  // Case 2: Selection itself starts with prefix & ends with suffix -> toggle OFF
  if (
    selected.length > prefix.length + suffix.length &&
    selected.startsWith(prefix) &&
    selected.endsWith(suffix)
  ) {
    const unwrapped = selected.slice(prefix.length, selected.length - suffix.length);
    const nextValue = value.slice(0, start) + unwrapped + value.slice(end);
    return {
      nextValue,
      selStart: start,
      selEnd: start + unwrapped.length,
    };
  }

  // Case 3: Multi-line or single-line wrap — wrap each non-empty line independently keeping outer spaces outside markers
  const wrappedLines = selected.split('\n').map((ln) => {
    if (!ln.trim()) return ln;
    const leadMatch = ln.match(/^(\s*)/);
    const trailMatch = ln.match(/(\s*)$/);
    const lead = leadMatch ? leadMatch[1] : '';
    const trail = trailMatch ? trailMatch[1] : '';
    const core = ln.slice(lead.length, ln.length - trail.length);
    if (
      core.length > prefix.length + suffix.length &&
      core.startsWith(prefix) &&
      core.endsWith(suffix)
    ) {
      return `${lead}${core.slice(prefix.length, core.length - suffix.length)}${trail}`;
    }
    return `${lead}${prefix}${core}${suffix}${trail}`;
  });
  const formatted = wrappedLines.join('\n');
  const nextValue = value.slice(0, start) + formatted + value.slice(end);
  return {
    nextValue,
    selStart: start,
    selEnd: start + formatted.length,
  };
}

function renderInlineRichTokens(
  line: string,
  isOnDarkBg: boolean,
  depth = 0
): React.ReactNode[] {
  if (depth > 4) return [line];
  const tokenRegex =
    /(\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|`[^`\n]+`|\*[^*\n]+\*|#[A-Za-zÀ-ỹ0-9_]+)/g;
  const parts: React.ReactNode[] = [];
  let lastIdx = 0;
  let match: RegExpExecArray | null;
  let keyIdx = 0;

  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIdx) {
      parts.push(line.slice(lastIdx, match.index));
    }
    const token = match[0];
    const k = `rt_${depth}_${keyIdx++}`;
    if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
      parts.push(
        <strong key={k} className="font-extrabold italic">
          {renderInlineRichTokens(token.slice(3, -3), isOnDarkBg, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      parts.push(
        <strong
          key={k}
          className={
            isOnDarkBg
              ? 'font-black tracking-tight underline decoration-white/30 underline-offset-4'
              : 'font-extrabold text-slate-950 dark:text-white'
          }
        >
          {renderInlineRichTokens(token.slice(2, -2), isOnDarkBg, depth + 1)}
        </strong>
      );
    } else if (token.startsWith('__') && token.endsWith('__') && token.length > 4) {
      parts.push(
        <span key={k} className="underline decoration-2 underline-offset-2">
          {renderInlineRichTokens(token.slice(2, -2), isOnDarkBg, depth + 1)}
        </span>
      );
    } else if (token.startsWith('==') && token.endsWith('==') && token.length > 4) {
      parts.push(
        <mark
          key={k}
          className={
            isOnDarkBg
              ? 'px-1.5 py-0.5 rounded bg-amber-300/90 text-slate-950 font-bold'
              : 'px-1.5 py-0.5 rounded bg-amber-200 dark:bg-amber-400/40 text-slate-950 dark:text-amber-50 font-semibold'
          }
        >
          {renderInlineRichTokens(token.slice(2, -2), isOnDarkBg, depth + 1)}
        </mark>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      parts.push(
        <code
          key={k}
          className={
            isOnDarkBg
              ? 'px-1.5 py-0.5 rounded bg-black/25 font-mono text-[12px]'
              : 'px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[12px] text-rose-600 dark:text-rose-300'
          }
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      parts.push(
        <em key={k} className="italic">
          {renderInlineRichTokens(token.slice(1, -1), isOnDarkBg, depth + 1)}
        </em>
      );
    } else if (token.startsWith('#')) {
      parts.push(
        <span
          key={k}
          className={
            isOnDarkBg
              ? 'font-semibold underline decoration-white/60'
              : 'font-semibold text-blue-600 dark:text-blue-400'
          }
        >
          {token}
        </span>
      );
    } else {
      parts.push(token);
    }
    lastIdx = tokenRegex.lastIndex;
  }

  if (lastIdx < line.length) {
    parts.push(line.slice(lastIdx));
  }
  return parts;
}

export const VinaBookRichText: React.FC<{
  body: string;
  meta: VinaBookRichMeta;
  compact?: boolean;
}> = ({ body, meta, compact = false }) => {
  const [expanded, setExpanded] = useState(false);
  const bgOption = STATUS_CARD_BACKGROUNDS.find((b) => b.id === meta.bg) || STATUS_CARD_BACKGROUNDS[0];
  const isCardBg = bgOption.id !== 'none';
  const fontClass =
    meta.font === 'serif' ? 'font-serif' : meta.font === 'mono' ? 'font-mono' : 'font-sans';
  const alignClass = meta.align === 'center' || isCardBg ? 'text-center' : 'text-left';

  // Split by single newline and collapse any double blank gaps so line rhythm stays tight (zero double spacing).
  const rawLines = normalizeCompactLines(body).split('\n');
  const lines: string[] = [];
  for (const ln of rawLines) {
    const trimmed = ln.trim();
    if (trimmed === '') {
      if (lines.length > 0 && lines[lines.length - 1] !== '') {
        lines.push('');
      }
    } else {
      lines.push(ln);
    }
  }

  const isLongPost = !compact && (body.length > 1500 || lines.length > 18);
  const displayLines = useMemo(() => {
    if (!isLongPost || expanded) return lines;
    const out: string[] = [];
    let charBudget = 1200;
    for (const ln of lines) {
      if (out.length >= 14 || charBudget <= 0) break;
      if (ln.length > charBudget && out.length > 0) {
        out.push(`${ln.slice(0, Math.max(80, charBudget)).trimEnd()}…`);
        break;
      }
      out.push(ln);
      charBudget -= ln.length + 1;
    }
    return out;
  }, [lines, isLongPost, expanded]);

  if (isCardBg) {
    return (
      <div
        className={`rounded-xl px-5 py-7 sm:py-9 shadow-sm ${bgOption.cardClass} ${fontClass} ${alignClass} space-y-1`}
      >
        {displayLines.map((ln, idx) =>
          ln === '' ? (
            <div key={idx} className="h-1.5" />
          ) : (
            <div key={idx} className="text-base sm:text-lg font-medium leading-[1.38] break-words">
              {renderInlineRichTokens(ln.replace(/^##\s+/, ''), true)}
            </div>
          )
        )}
        {isLongPost && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="mt-2 inline-block text-xs font-bold underline underline-offset-2 opacity-90 hover:opacity-100"
          >
            {expanded ? 'Thu gọn' : 'Xem toàn bộ bài viết'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`${fontClass} ${alignClass} ${
        compact ? 'text-xs' : 'text-[13.5px]'
      } text-slate-800 dark:text-slate-100 space-y-0.5 break-words`}
    >
      {displayLines.map((ln, idx) => {
        if (ln === '') {
          // Compact single paragraph break (6px) — strictly avoids double-line empty gap
          return <div key={idx} className="h-1.5" aria-hidden="true" />;
        }
        const trimmed = ln.trimStart();
        if (trimmed.startsWith('## ')) {
          return (
            <div
              key={idx}
              className="text-[15px] font-extrabold leading-[1.32] text-slate-900 dark:text-white pt-0.5"
            >
              {renderInlineRichTokens(trimmed.slice(3), false)}
            </div>
          );
        }
        if (trimmed.startsWith('> ')) {
          return (
            <div
              key={idx}
              className="border-l-2 border-blue-500 pl-2.5 py-0.5 my-0.5 italic text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/40 rounded-r leading-[1.4]"
            >
              {renderInlineRichTokens(trimmed.slice(2), false)}
            </div>
          );
        }
        if (/^[-•]\s+/.test(trimmed)) {
          return (
            <div
              key={idx}
              className={`flex items-start gap-1.5 leading-[1.42] ${
                meta.align === 'center' ? 'justify-center' : ''
              }`}
            >
              <span className="text-blue-600 dark:text-blue-400 font-bold select-none">•</span>
              <span>{renderInlineRichTokens(trimmed.replace(/^[-•]\s+/, ''), false)}</span>
            </div>
          );
        }
        return (
          <div key={idx} className="leading-[1.42]">
            {renderInlineRichTokens(ln, false)}
          </div>
        );
      })}
      {isLongPost && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="pt-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
        >
          {expanded
            ? 'Thu gọn bài viết'
            : `Xem thêm toàn bộ (${body.length.toLocaleString('vi-VN')} ký tự)…`}
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * 4. Categorized Emoji Picker Popover (Post Composer, Comments & VinaChat)
 * ========================================================================== */

export const EMOJI_CATEGORIES: Array<{ id: string; label: string; icon: string; emojis: string[] }> = [
  {
    id: 'faces',
    label: 'Cảm xúc',
    icon: '😊',
    emojis: [
      '😀', '😄', '😁', '😂', '🤣', '😊', '🥰', '😍',
      '🤩', '😎', '🥳', '🤔', '😮', '😢', '😭', '😡',
      '🤯', '🙏', '👍', '👎', '👏', '🙌', '🤝', '💪',
    ],
  },
  {
    id: 'office',
    label: 'Văn phòng',
    icon: '💼',
    emojis: [
      '💼', '📄', '📊', '📈', '📉', '📑', '📌', '📎',
      '✅', '⚡', '🔥', '🚀', '🎯', '💡', '📅', '⏰',
      '💻', '📱', '✍️', '📢', '🔔', '🏆', '🎓', '📚',
    ],
  },
  {
    id: 'hearts',
    label: 'Khen ngợi',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '💖', '💯',
      '✨', '🌟', '🎉', '🎊', '🎁', '🥇', '👑', '💎',
      '🌈', '☀️', '🍀', '🌸', '☕', '🍵', '🍜', '🇻🇳',
    ],
  },
  {
    id: 'symbols',
    label: 'Biểu tượng',
    icon: '✨',
    emojis: [
      '👉', '👈', '👇', '☝️', '✔️', '❌', '⚠️', 'ℹ️',
      '❓', '❗', '💬', '🔒', '🔓', '🔗', '📥', '📤',
      '🗂️', '🧾', '💰', '🏦', '🌍', '📍', '🛡️', '⭐',
    ],
  },
];

export const VinaBookEmojiButton: React.FC<{
  onSelect: (emoji: string) => void;
  position?: 'top' | 'bottom';
  align?: 'left' | 'right';
  size?: 'sm' | 'xs';
  title?: string;
}> = ({ onSelect, position = 'bottom', align = 'left', size = 'sm', title = 'Chèn Emoji' }) => {
  const [open, setOpen] = useState(false);
  const [catId, setCatId] = useState(EMOJI_CATEGORIES[0].id);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const activeCat = EMOJI_CATEGORIES.find((c) => c.id === catId) || EMOJI_CATEGORIES[0];

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        title={title}
        className={
          size === 'xs'
            ? 'p-1.5 rounded-lg text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors'
            : 'inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition-colors'
        }
      >
        <Smile className={size === 'xs' ? 'w-3.5 h-3.5' : 'w-4 h-4 text-amber-500'} />
        {size === 'sm' && <span className="hidden sm:inline">Emoji</span>}
      </button>

      {open && (
        <div
          className={`absolute z-50 w-64 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2 ${
            position === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
          } ${align === 'right' ? 'right-0' : 'left-0'}`}
        >
          <div className="flex items-center gap-1 pb-1.5 mb-1.5 border-b border-slate-100 dark:border-slate-800">
            {EMOJI_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCatId(c.id)}
                className={`flex-1 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  c.id === catId
                    ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                    : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={c.label}
              >
                {c.icon}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-8 gap-0.5 max-h-36 overflow-y-auto">
            {activeCat.emojis.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSelect(em);
                  setOpen(false);
                }}
                className="w-7 h-7 flex items-center justify-center rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-base transition-transform hover:scale-125"
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 5. Facebook-Style 6 Reactions Picker & Summary Badges (Posts & Comments)
 * ========================================================================== */

export interface SocialReactionMeta {
  type: SocialReactionType;
  emoji: string;
  label: string;
  colorClass: string;
  bgClass: string;
}

export const SOCIAL_REACTIONS: SocialReactionMeta[] = [
  {
    type: 'like',
    emoji: '👍',
    label: 'Thích',
    colorClass: 'text-blue-600 dark:text-blue-400',
    bgClass: 'bg-blue-500',
  },
  {
    type: 'love',
    emoji: '❤️',
    label: 'Yêu thích',
    colorClass: 'text-rose-600 dark:text-rose-400',
    bgClass: 'bg-rose-500',
  },
  {
    type: 'haha',
    emoji: '😂',
    label: 'Haha',
    colorClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-400',
  },
  {
    type: 'wow',
    emoji: '😮',
    label: 'Wow',
    colorClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-400',
  },
  {
    type: 'sad',
    emoji: '😢',
    label: 'Buồn',
    colorClass: 'text-amber-600 dark:text-amber-400',
    bgClass: 'bg-amber-500',
  },
  {
    type: 'angry',
    emoji: '😡',
    label: 'Phẫn nộ',
    colorClass: 'text-orange-600 dark:text-orange-400',
    bgClass: 'bg-orange-600',
  },
];

export function getReactionMeta(type: SocialReactionType): SocialReactionMeta {
  return SOCIAL_REACTIONS.find((r) => r.type === type) || SOCIAL_REACTIONS[0];
}

export const FacebookReactionButton: React.FC<{
  currentReaction: SocialReactionType | null;
  onSelect: (type: SocialReactionType | null) => void;
  size?: 'md' | 'xs';
  disabled?: boolean;
}> = ({ currentReaction, onSelect, size = 'md', disabled = false }) => {
  const [trayOpen, setTrayOpen] = useState(false);
  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (openTimerRef.current) window.clearTimeout(openTimerRef.current);
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (disabled) return;
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    openTimerRef.current = window.setTimeout(() => setTrayOpen(true), 120);
  };

  const handleMouseLeave = () => {
    if (openTimerRef.current) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    closeTimerRef.current = window.setTimeout(() => setTrayOpen(false), 240);
  };

  const activeMeta = currentReaction ? getReactionMeta(currentReaction) : null;

  return (
    <div
      className="relative inline-flex items-center"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {trayOpen && (
        <div
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
          className="absolute bottom-full left-0 mb-1.5 z-50 flex items-center gap-1 px-2 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl"
        >
          {SOCIAL_REACTIONS.map((r) => (
            <button
              key={r.type}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(currentReaction === r.type ? null : r.type);
                setTrayOpen(false);
              }}
              title={r.label}
              className={`group relative flex items-center justify-center w-8 h-8 rounded-full transition-transform duration-150 hover:scale-125 hover:-translate-y-1 ${
                currentReaction === r.type ? 'bg-blue-50 dark:bg-blue-950/60 ring-2 ring-blue-400' : ''
              }`}
            >
              <span className="text-xl leading-none select-none">{r.emoji}</span>
              <span className="pointer-events-none opacity-0 group-hover:opacity-100 absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap px-1.5 py-0.5 rounded bg-slate-900 text-white text-[10px] font-semibold transition-opacity">
                {r.label}
              </span>
            </button>
          ))}
        </div>
      )}

      {size === 'xs' ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelect(currentReaction ? null : 'like')}
          onContextMenu={(e) => {
            e.preventDefault();
            setTrayOpen((v) => !v);
          }}
          className={`inline-flex items-center gap-1 text-[11px] font-bold hover:underline transition-colors ${
            activeMeta ? activeMeta.colorClass : 'text-slate-500 dark:text-slate-400 hover:text-blue-600'
          }`}
        >
          {activeMeta ? (
            <>
              <span>{activeMeta.emoji}</span>
              <span>{activeMeta.label}</span>
            </>
          ) : (
            <span>Thích</span>
          )}
        </button>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => onSelect(currentReaction ? null : 'like')}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
            activeMeta
              ? `${activeMeta.colorClass} bg-slate-100/90 dark:bg-slate-800`
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          {activeMeta ? (
            <span className="text-base leading-none">{activeMeta.emoji}</span>
          ) : (
            <ThumbsUp className="w-3.5 h-3.5" />
          )}
          <span>{activeMeta ? activeMeta.label : 'Thích'}</span>
        </button>
      )}
    </div>
  );
};

export const ReactionSummaryBadges: React.FC<{
  reactions: SocialReactionItem[];
  legacyLikeCount?: number;
  compact?: boolean;
}> = ({ reactions, legacyLikeCount = 0, compact = false }) => {
  const counts = new Map<SocialReactionType, number>();
  for (const r of reactions) {
    counts.set(r.reactionType, (counts.get(r.reactionType) || 0) + 1);
  }
  const total = Math.max(reactions.length, legacyLikeCount);
  if (total <= 0) return null;

  const sortedTypes = Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([t]) => t);

  const topTypes: SocialReactionType[] =
    sortedTypes.length > 0 ? sortedTypes.slice(0, 3) : ['like'];

  const tooltip =
    sortedTypes.length > 0
      ? sortedTypes
          .map((t) => {
            const m = getReactionMeta(t);
            return `${m.emoji} ${m.label}: ${counts.get(t)}`;
          })
          .join(' · ')
      : `👍 Thích: ${total}`;

  return (
    <span
      title={tooltip}
      className={`inline-flex items-center gap-1 ${
        compact
          ? 'px-1.5 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xs text-[10px]'
          : 'text-[11px]'
      } text-slate-600 dark:text-slate-300 font-semibold`}
    >
      <span className="inline-flex items-center -space-x-1">
        {topTypes.map((t) => {
          const m = getReactionMeta(t);
          return (
            <span
              key={t}
              className={`inline-flex items-center justify-center rounded-full ring-1 ring-white dark:ring-slate-900 ${
                compact ? 'w-3.5 h-3.5 text-[10px]' : 'w-4 h-4 text-[11px]'
              }`}
            >
              {m.emoji}
            </span>
          );
        })}
      </span>
      <span>{total}</span>
    </span>
  );
};

/* ============================================================================
 * 6. Facebook-Style Full-Screen Photo Lightbox Viewer
 * ========================================================================== */

export interface LightboxPhotoPayload {
  src: string;
  caption?: string;
  authorName?: string;
  authorPhoto?: string;
  createdAt?: number;
}

export const VinaBookPhotoLightbox: React.FC<{
  photo: LightboxPhotoPayload | null;
  onClose: () => void;
}> = ({ photo, onClose }) => {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setZoom(1);
  }, [photo?.src]);

  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)));
      else if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose]);

  if (!photo) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = photo.src;
    a.download = `vinabook-photo-${Date.now()}.jpg`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-black/92 backdrop-blur-sm flex flex-col"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh kích thước lớn"
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 bg-black/60 border-b border-white/10 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {photo.authorPhoto ? (
            <img
              src={photo.authorPhoto}
              alt={photo.authorName || 'Thành viên'}
              className="w-8 h-8 rounded-full object-cover ring-1 ring-white/20 shrink-0"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
              {(photo.authorName || 'V').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-bold truncate">
              {photo.authorName || 'Ảnh VinaBook'}
            </div>
            {photo.createdAt && (
              <div className="text-[11px] text-white/60">
                {new Date(photo.createdAt).toLocaleString('vi-VN')}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
            disabled={zoom <= 1}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white transition-colors"
            title="Thu nhỏ (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold tabular-nums w-11 text-center text-white/90">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)))}
            disabled={zoom >= 3}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 disabled:opacity-35 text-white transition-colors"
            title="Phóng to (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="p-2 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors"
            title="Tải ảnh xuống"
          >
            <Download className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full bg-white/15 hover:bg-rose-600 text-white transition-colors ml-1"
            title="Đóng (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Image Stage */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
        <img
          src={photo.src}
          alt={photo.caption || 'Ảnh VinaBook'}
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => (z > 1 ? 1 : 2));
          }}
          style={{ transform: `scale(${zoom})` }}
          className={`max-h-[80vh] max-w-[92vw] object-contain rounded-lg shadow-2xl transition-transform duration-200 select-none ${
            zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
          }`}
        />
      </div>

      {/* Bottom Caption Bar */}
      {photo.caption && (
        <div
          className="px-5 py-3 bg-black/70 border-t border-white/10 text-center text-xs sm:text-sm text-white/90 max-h-24 overflow-y-auto shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {photo.caption}
        </div>
      )}
    </div>
  );
};
