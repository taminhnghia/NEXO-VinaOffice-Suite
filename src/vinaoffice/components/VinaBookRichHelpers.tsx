import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ChevronLeft,
  ChevronRight,
  Download,
  Eraser,
  Globe,
  Highlighter,
  ImagePlus,
  Lock,
  Palette,
  Smile,
  Sparkles,
  ThumbsUp,
  Trash2,
  Type,
  Users,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { SocialReactionItem, SocialReactionType } from '../types';

/* ============================================================================
 * 1. Rich Post Metadata Codec (Audience, Status Card BG, Font, Align, Inline Images)
 * ========================================================================== */

export type VinaBookAudience = 'public' | 'friends' | 'private';
export type VinaBookFont = 'sans' | 'serif' | 'mono';
export type VinaBookAlign = 'left' | 'center';
export type VinaBookInlineImageAlign = 'left' | 'center' | 'right';
export type VinaBookInlineImageSize = 'sm' | 'md' | 'full';

export interface VinaBookInlineImage {
  id: string;
  src: string;
  caption?: string;
  align?: VinaBookInlineImageAlign;
  size?: VinaBookInlineImageSize;
}

export interface VinaBookTaggedPerson {
  uid: string;
  name: string;
}

export interface VinaBookRichMeta {
  audience: VinaBookAudience;
  bg: string;
  font: VinaBookFont;
  align: VinaBookAlign;
  textColor?: string;
  feeling?: string;
  checkin?: string;
  taggedUsers?: VinaBookTaggedPerson[];
  gifUrl?: string;
  ctaMessage?: boolean;
  ctaWhatsApp?: string;
  ctaCall?: boolean;
  ctaCallPhone?: string;
  inlineImages?: Record<string, VinaBookInlineImage>;
  galleryImages?: string[];
  editedAt?: number;
  editCount?: number;
}

export const VINABOOK_MAX_ALBUM_PHOTOS = 20;

export const VINABOOK_TEXT_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#0F172A', label: 'Đen than' },
  { hex: '#334155', label: 'Xám đậm' },
  { hex: '#1E3A8A', label: 'Xanh Navy' },
  { hex: '#2563EB', label: 'Xanh Dương' },
  { hex: '#0284C7', label: 'Xanh Biển' },
  { hex: '#0D9488', label: 'Xanh Cổ Vịt' },
  { hex: '#059669', label: 'Ngọc Lục' },
  { hex: '#16A34A', label: 'Xanh Lá' },
  { hex: '#65A30D', label: 'Xanh Olive' },
  { hex: '#CA8A04', label: 'Vàng Nghệ' },
  { hex: '#D97706', label: 'Hổ Phách' },
  { hex: '#EA580C', label: 'Cam Cháy' },
  { hex: '#DC2626', label: 'Đỏ Son' },
  { hex: '#991B1B', label: 'Đỏ Đô' },
  { hex: '#E11D48', label: 'Hồng Đỏ' },
  { hex: '#DB2777', label: 'Hồng Cánh Sen' },
  { hex: '#9333EA', label: 'Tím Hoàng Gia' },
  { hex: '#4F46E5', label: 'Chàm Indigo' },
  { hex: '#78350F', label: 'Nâu Cà Phê' },
  { hex: '#FFFFFF', label: 'Trắng Sáng' },
];

export const VINABOOK_TEXT_GRADIENTS: Array<{ id: string; label: string; cls: string; previewBg: string }> = [
  {
    id: 'ocean',
    label: 'Biển Xanh',
    cls: 'bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-500',
  },
  {
    id: 'sunset',
    label: 'Hoàng Hôn',
    cls: 'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-rose-600 via-orange-500 to-amber-500',
  },
  {
    id: 'royal',
    label: 'Tím Hoàng Gia',
    cls: 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-500',
  },
  {
    id: 'emerald',
    label: 'Ngọc Lục',
    cls: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-lime-500 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-emerald-600 via-teal-500 to-lime-500',
  },
  {
    id: 'gold',
    label: 'Vàng Kim',
    cls: 'bg-gradient-to-r from-amber-600 via-yellow-500 to-orange-500 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-amber-600 via-yellow-500 to-orange-500',
  },
  {
    id: 'berry',
    label: 'Hồng Ngọc',
    cls: 'bg-gradient-to-r from-pink-600 via-rose-500 to-purple-600 bg-clip-text text-transparent font-extrabold',
    previewBg: 'bg-gradient-to-r from-pink-600 via-rose-500 to-purple-600',
  },
];

export const VINABOOK_HIGHLIGHT_COLORS: Array<{ hex: string; label: string }> = [
  { hex: '#FEF08A', label: 'Vàng chanh' },
  { hex: '#BBF7D0', label: 'Xanh bạc hà' },
  { hex: '#BAE6FD', label: 'Xanh da trời' },
  { hex: '#FBCFE8', label: 'Hồng phấn' },
  { hex: '#E9D5FF', label: 'Tím oải hương' },
  { hex: '#FED7AA', label: 'Cam đào' },
];

const SAFE_HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(val: unknown): val is string {
  return typeof val === 'string' && SAFE_HEX_COLOR_RE.test(val.trim());
}

export const DEFAULT_VINABOOK_META: VinaBookRichMeta = {
  audience: 'public',
  bg: 'none',
  font: 'sans',
  align: 'left',
};

export const VINABOOK_MAX_ENCODED_CHARS = 440_000;
export const INLINE_IMAGE_LINE_RE = /^\[\[img:([a-zA-Z0-9_\-]+)(?:\|([^\]]*))?\]\]$/;
const INLINE_IMAGE_ANY_RE = /\[\[img:([a-zA-Z0-9_\-]+)(?:\|[^\]]*)?\]\]/g;

export function extractReferencedInlineImageIds(body: string): string[] {
  const ids: string[] = [];
  const seen = new Set<string>();
  const text = String(body || '');
  let m: RegExpExecArray | null;
  const re = new RegExp(INLINE_IMAGE_ANY_RE.source, 'g');
  while ((m = re.exec(text)) !== null) {
    const id = m[1];
    if (id && !seen.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }
  return ids;
}

export function stripInlineImageTokens(body: string): string {
  return String(body || '')
    .replace(INLINE_IMAGE_ANY_RE, '[Hình ảnh]')
    .replace(/\[c:#[0-9a-fA-F]{6}\]([\s\S]*?)\[\/c\]/g, '$1')
    .replace(/\[g:[a-z0-9_]+\]([\s\S]*?)\[\/g\]/gi, '$1')
    .replace(/\[hl:#[0-9a-fA-F]{6}\]([\s\S]*?)\[\/hl\]/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function insertInlineImageToken(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  imageId: string
): { nextValue: string; caretPos: number } {
  const start = Math.max(0, Math.min(selectionStart, value.length));
  const end = Math.max(start, Math.min(selectionEnd, value.length));
  const before = value.slice(0, start);
  const after = value.slice(end);
  const lead = before.length === 0 ? '' : before.endsWith('\n') ? '' : '\n';
  const trail = after.length === 0 ? '\n' : after.startsWith('\n') ? '' : '\n';
  const token = `${lead}[[img:${imageId}]]${trail}`;
  const nextValue = before + token + after;
  return {
    nextValue,
    caretPos: before.length + token.length,
  };
}

export function removeInlineImageToken(value: string, imageId: string): string {
  const safeId = imageId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const lineRe = new RegExp(`(^|\\n)\\[\\[img:${safeId}(?:\\|[^\\]]*)?\\]\\](?=\\n|$)`, 'g');
  return value
    .replace(lineRe, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .replace(/^\n+/, '');
}

const IMAGE_FILE_EXT_RE = /\.(jpe?g|png|gif|webp|bmp|svg|avif|jfif|heic|heif)$/i;

export function isImageFileCandidate(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (file.name && IMAGE_FILE_EXT_RE.test(file.name)) return true;
  return false;
}

export function getUtf8ByteLength(str: string): number {
  try {
    return new TextEncoder().encode(str).length;
  } catch {
    return str.length;
  }
}

async function loadHtmlImageFromFile(file: File): Promise<{ img: HTMLImageElement; cleanup: () => void }> {
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('object_url_failed'));
        el.src = objectUrl;
      });
      return {
        img,
        cleanup: () => {
          try {
            URL.revokeObjectURL(objectUrl);
          } catch {
            // ignore
          }
        },
      };
    } catch {
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {
        // ignore
      }
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const el = new Image();
      el.onload = () => resolve({ img: el, cleanup: () => undefined });
      el.onerror = () =>
        reject(
          new Error(
            /\.heic|\.heif/i.test(file.name || '')
              ? 'Trình duyệt chưa hỗ trợ trực tiếp ảnh HEIC/HEIF. Vui lòng chuyển sang JPG hoặc PNG.'
              : 'Định dạng ảnh không hợp lệ hoặc tệp ảnh bị lỗi.'
          )
        );
      el.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function encodeImageElementToBudget(
  img: HTMLImageElement,
  maxBytes: number,
  initialMaxDim: number,
  minDim = 220
): string {
  const natW = Math.max(1, img.naturalWidth || img.width || 1);
  const natH = Math.max(1, img.naturalHeight || img.height || 1);

  const tryPass = (dimCap: number, startQ: number, minQ: number): string => {
    let w = natW;
    let h = natH;
    if (w > dimCap || h > dimCap) {
      const r = Math.min(dimCap / w, dimCap / h);
      w = Math.max(1, Math.round(w * r));
      h = Math.max(1, Math.round(h * r));
    }
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    let q = startQ;
    let out = canvas.toDataURL('image/jpeg', q);
    while (out.length > maxBytes && q > minQ) {
      q = Number(Math.max(minQ, q - 0.08).toFixed(2));
      out = canvas.toDataURL('image/jpeg', q);
      if (q <= minQ) break;
    }
    return out;
  };

  const dimSteps: number[] = [];
  const candidates = [
    initialMaxDim,
    Math.round(initialMaxDim * 0.78),
    Math.round(initialMaxDim * 0.58),
    Math.round(initialMaxDim * 0.42),
    Math.round(initialMaxDim * 0.3),
    minDim,
  ];
  for (const d of candidates) {
    const clamped = Math.max(minDim, Math.min(initialMaxDim, d));
    if (!dimSteps.includes(clamped)) dimSteps.push(clamped);
  }

  let best = '';
  for (let i = 0; i < dimSteps.length; i++) {
    const dim = dimSteps[i];
    const startQ = i === 0 ? 0.82 : i === 1 ? 0.72 : i === 2 ? 0.62 : 0.52;
    const minQ = i >= dimSteps.length - 1 ? 0.24 : 0.32;
    const out = tryPass(dim, startQ, minQ);
    if (!out) continue;
    best = !best || out.length < best.length ? out : best;
    if (out.length <= maxBytes) return out;
  }
  return best;
}

export async function compressUploadImageFile(
  file: File,
  maxBytes = 260_000,
  maxDim = 1280
): Promise<string> {
  const { img, cleanup } = await loadHtmlImageFromFile(file);
  try {
    const out = encodeImageElementToBudget(img, maxBytes, maxDim, 240);
    if (!out) throw new Error('Không thể xử lý tệp ảnh trên trình duyệt này.');
    return out;
  } finally {
    cleanup();
  }
}

export async function compressInlineArticleImage(file: File, maxBytes = 68_000): Promise<string> {
  const { img, cleanup } = await loadHtmlImageFromFile(file);
  try {
    const out = encodeImageElementToBudget(img, maxBytes, 960, 220);
    if (!out) throw new Error('Không thể xử lý tệp ảnh chèn vào bài.');
    return out;
  } finally {
    cleanup();
  }
}

async function recompressDataUrlToBudget(src: string, maxBytes: number, maxDim: number): Promise<string> {
  if (!src.startsWith('data:image/') || src.length <= maxBytes) return src;
  return new Promise((resolve) => {
    const img = new Image();
    img.onerror = () => resolve(src);
    img.onload = () => {
      const out = encodeImageElementToBudget(img, maxBytes, maxDim, 200);
      resolve(out && out.length < src.length ? out : src);
    };
    img.src = src;
  });
}

export async function optimizeAlbumPhotosForStorage(
  photos: string[],
  maxGalleryRawBudget = 270_000
): Promise<{ primary: string; gallery: string[] }> {
  const valid = photos.filter((p) => isSafeInlineImageSrc(p)).slice(0, VINABOOK_MAX_ALBUM_PHOTOS);
  if (valid.length === 0) return { primary: '', gallery: [] };
  if (valid.length === 1) {
    const primary = await recompressDataUrlToBudget(valid[0], 300_000, 1280);
    return { primary, gallery: [] };
  }
  const extraCount = valid.length - 1;
  // Base64 JSON wrapper expands ~1.34x; budget gallery raw chars so total encoded content stays safely under 440 KB
  const perExtraBudget = Math.max(8_500, Math.min(62_000, Math.floor(maxGalleryRawBudget / extraCount)));
  const extraMaxDim = extraCount >= 14 ? 420 : extraCount >= 10 ? 480 : extraCount >= 6 ? 600 : 760;
  const primaryBudget = extraCount >= 10 ? 130_000 : 210_000;
  const primary = await recompressDataUrlToBudget(valid[0], primaryBudget, 1080);
  const gallery = await Promise.all(
    valid.slice(1).map((src) => recompressDataUrlToBudget(src, perExtraBudget, extraMaxDim))
  );
  return { primary, gallery };
}

export async function fitVinaBookPostPayload(params: {
  meta: VinaBookRichMeta;
  body: string;
  primaryPhoto?: string;
  galleryPhotos?: string[];
  maxEncodedBytes?: number;
  maxPrimaryBytes?: number;
}): Promise<{
  encodedContent: string;
  primaryPhoto: string;
  galleryPhotos: string[] | undefined;
  inlineImages: Record<string, VinaBookInlineImage> | undefined;
  utf8Bytes: number;
}> {
  const maxEncodedBytes = params.maxEncodedBytes ?? 425_000;
  const maxPrimaryBytes = params.maxPrimaryBytes ?? 350_000;

  let primaryPhoto = params.primaryPhoto || '';
  if (primaryPhoto.startsWith('data:image/') && primaryPhoto.length > maxPrimaryBytes) {
    primaryPhoto = await recompressDataUrlToBudget(primaryPhoto, maxPrimaryBytes, 1200);
  }

  let galleryPhotos = params.galleryPhotos ? [...params.galleryPhotos] : undefined;
  let inlineImages = params.meta.inlineImages ? { ...params.meta.inlineImages } : undefined;

  const buildEncoded = () =>
    encodeVinaBookContent(
      {
        ...params.meta,
        inlineImages: inlineImages && Object.keys(inlineImages).length > 0 ? inlineImages : undefined,
        galleryImages: galleryPhotos && galleryPhotos.length > 0 ? galleryPhotos : undefined,
      },
      params.body
    );

  let encodedContent = buildEncoded();
  let utf8Bytes = getUtf8ByteLength(encodedContent);

  const referencedInlineIds = new Set(extractReferencedInlineImageIds(params.body));
  const passFactors = [0.82, 0.62, 0.45, 0.3];

  for (let pass = 0; pass < passFactors.length && utf8Bytes > maxEncodedBytes; pass++) {
    const galleryItems = galleryPhotos || [];
    const inlineKeys = inlineImages
      ? Object.keys(inlineImages).filter((id) => referencedInlineIds.has(id) && inlineImages![id]?.src?.startsWith('data:image/'))
      : [];
    const totalImages = galleryItems.length + inlineKeys.length;
    if (totalImages === 0) break;

    const textBytes = getUtf8ByteLength(params.body) + 1200;
    // Account for ~1.36x base64 JSON wrapper expansion inside [[vbext:...]]
    const targetRawTotal = Math.max(
      totalImages * 4_500,
      Math.floor(((maxEncodedBytes - textBytes) / 1.36) * passFactors[pass])
    );
    const currentRawTotal =
      galleryItems.reduce((sum, s) => sum + s.length, 0) +
      inlineKeys.reduce((sum, k) => sum + (inlineImages?.[k]?.src?.length || 0), 0);

    const ratio = currentRawTotal > 0 ? Math.min(0.9, targetRawTotal / currentRawTotal) : 0.7;
    const dimCap = pass === 0 ? 760 : pass === 1 ? 560 : pass === 2 ? 420 : 320;

    if (galleryItems.length > 0) {
      galleryPhotos = await Promise.all(
        galleryItems.map((src) => {
          if (!src.startsWith('data:image/')) return Promise.resolve(src);
          const itemBudget = Math.max(4_500, Math.floor(src.length * ratio));
          return recompressDataUrlToBudget(src, itemBudget, dimCap);
        })
      );
    }

    if (inlineImages && inlineKeys.length > 0) {
      const nextInline: Record<string, VinaBookInlineImage> = { ...inlineImages };
      await Promise.all(
        inlineKeys.map(async (id) => {
          const cur = nextInline[id];
          if (!cur || !cur.src.startsWith('data:image/')) return;
          const itemBudget = Math.max(5_000, Math.floor(cur.src.length * ratio));
          const shrunk = await recompressDataUrlToBudget(cur.src, itemBudget, dimCap);
          nextInline[id] = { ...cur, src: shrunk };
        })
      );
      inlineImages = nextInline;
    }

    encodedContent = buildEncoded();
    utf8Bytes = getUtf8ByteLength(encodedContent);
  }

  return {
    encodedContent,
    primaryPhoto,
    galleryPhotos: galleryPhotos && galleryPhotos.length > 0 ? galleryPhotos : undefined,
    inlineImages: inlineImages && Object.keys(inlineImages).length > 0 ? inlineImages : undefined,
    utf8Bytes,
  };
}

function isSafeInlineImageSrc(src: unknown): src is string {
  if (typeof src !== 'string') return false;
  const trimmed = src.trim();
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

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
  if (isValidHexColor(meta.textColor)) extObj.textColor = meta.textColor.trim().toUpperCase();
  if (meta.feeling) extObj.feeling = meta.feeling;
  if (meta.checkin) extObj.checkin = meta.checkin;
  if (meta.taggedUsers && meta.taggedUsers.length > 0) extObj.taggedUsers = meta.taggedUsers.slice(0, 15);
  if (meta.gifUrl) extObj.gifUrl = meta.gifUrl;
  if (meta.ctaMessage) extObj.ctaMessage = true;
  if (meta.ctaWhatsApp) extObj.ctaWhatsApp = meta.ctaWhatsApp;
  if (meta.ctaCall) extObj.ctaCall = true;
  if (meta.ctaCallPhone) extObj.ctaCallPhone = meta.ctaCallPhone;

  if (meta.inlineImages && Object.keys(meta.inlineImages).length > 0) {
    const referencedIds = new Set(extractReferencedInlineImageIds(cleanBody));
    const pruned: Record<string, VinaBookInlineImage> = {};
    for (const [id, item] of Object.entries(meta.inlineImages)) {
      if (!referencedIds.has(id) || !item || !isSafeInlineImageSrc(item.src)) continue;
      pruned[id] = {
        id,
        src: item.src,
        ...(item.caption?.trim() ? { caption: item.caption.trim().slice(0, 220) } : {}),
        ...(item.align && item.align !== 'center' ? { align: item.align } : {}),
        ...(item.size && item.size !== 'full' ? { size: item.size } : {}),
      };
    }
    if (Object.keys(pruned).length > 0) {
      extObj.inlineImages = pruned;
    }
  }

  if (Array.isArray(meta.galleryImages) && meta.galleryImages.length > 0) {
    const cleanGallery = meta.galleryImages
      .filter((src) => isSafeInlineImageSrc(src))
      .slice(0, VINABOOK_MAX_ALBUM_PHOTOS - 1);
    if (cleanGallery.length > 0) {
      extObj.galleryImages = cleanGallery;
    }
  }
  if (typeof meta.editedAt === 'number' && Number.isFinite(meta.editedAt) && meta.editedAt > 0) {
    extObj.editedAt = Math.floor(meta.editedAt);
  }
  if (typeof meta.editCount === 'number' && Number.isFinite(meta.editCount) && meta.editCount > 0) {
    extObj.editCount = Math.min(999, Math.floor(meta.editCount));
  }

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
      if (isValidHexColor(parsed.textColor)) meta.textColor = parsed.textColor.trim().toUpperCase();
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
      if (parsed.inlineImages && typeof parsed.inlineImages === 'object') {
        const cleanImages: Record<string, VinaBookInlineImage> = {};
        for (const [id, rawImg] of Object.entries(parsed.inlineImages)) {
          if (!rawImg || typeof rawImg !== 'object' || !isSafeInlineImageSrc(rawImg.src)) continue;
          cleanImages[id] = {
            id,
            src: rawImg.src,
            caption: typeof rawImg.caption === 'string' ? rawImg.caption : undefined,
            align:
              rawImg.align === 'left' || rawImg.align === 'center' || rawImg.align === 'right'
                ? rawImg.align
                : 'center',
            size:
              rawImg.size === 'sm' || rawImg.size === 'md' || rawImg.size === 'full'
                ? rawImg.size
                : 'full',
          };
        }
        if (Object.keys(cleanImages).length > 0) {
          meta.inlineImages = cleanImages;
        }
      }
      if (Array.isArray(parsed.galleryImages)) {
        const cleanGallery = parsed.galleryImages
          .filter((src): src is string => isSafeInlineImageSrc(src))
          .slice(0, VINABOOK_MAX_ALBUM_PHOTOS - 1);
        if (cleanGallery.length > 0) {
          meta.galleryImages = cleanGallery;
        }
      }
      if (typeof parsed.editedAt === 'number' && Number.isFinite(parsed.editedAt) && parsed.editedAt > 0) {
        meta.editedAt = Math.floor(parsed.editedAt);
      }
      if (typeof parsed.editCount === 'number' && Number.isFinite(parsed.editCount) && parsed.editCount > 0) {
        meta.editCount = Math.min(999, Math.floor(parsed.editCount));
      }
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
  return /(\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|`[^`\n]+`|\*[^*\n]+\*|\[c:#[0-9a-fA-F]{6}\][^\n]+\[\/c\]|\[g:[a-z0-9_]+\][^\n]+\[\/g\]|\[hl:#[0-9a-fA-F]{6}\][^\n]+\[\/hl\]|\[\[img:[a-zA-Z0-9_\-]+(?:\|[^\]]*)?\]\]|^##\s+|^-\s+|^>\s+)/m.test(
    text || ''
  );
}

export function applyInlineColorFormat(
  value: string,
  selectionStart: number,
  selectionEnd: number,
  mode: 'color' | 'gradient' | 'highlight' | 'clear',
  tokenVal = ''
): { nextValue: string; selStart: number; selEnd: number } {
  const start = Math.max(0, Math.min(selectionStart, value.length));
  const end = Math.max(start, Math.min(selectionEnd, value.length));
  const selected = value.slice(start, end);

  const stripColorTags = (s: string) =>
    s
      .replace(/\[c:#[0-9a-fA-F]{6}\]([^\n]*?)\[\/c\]/g, '$1')
      .replace(/\[g:[a-z0-9_]+\]([^\n]*?)\[\/g\]/gi, '$1')
      .replace(/\[hl:#[0-9a-fA-F]{6}\]([^\n]*?)\[\/hl\]/g, '$1');

  if (mode === 'clear') {
    const cleaned = stripColorTags(selected);
    const nextValue = value.slice(0, start) + cleaned + value.slice(end);
    return { nextValue, selStart: start, selEnd: start + cleaned.length };
  }

  let prefix = '';
  let suffix = '';
  let placeholder = 'chữ nổi bật';
  if (mode === 'color') {
    if (!isValidHexColor(tokenVal)) return { nextValue: value, selStart: start, selEnd: end };
    prefix = `[c:${tokenVal.trim().toUpperCase()}]`;
    suffix = '[/c]';
    placeholder = 'chữ có màu';
  } else if (mode === 'gradient') {
    const valid = VINABOOK_TEXT_GRADIENTS.find((g) => g.id === tokenVal);
    if (!valid) return { nextValue: value, selStart: start, selEnd: end };
    prefix = `[g:${valid.id}]`;
    suffix = '[/g]';
    placeholder = 'chữ chuyển sắc';
  } else if (mode === 'highlight') {
    if (!isValidHexColor(tokenVal)) return { nextValue: value, selStart: start, selEnd: end };
    prefix = `[hl:${tokenVal.trim().toUpperCase()}]`;
    suffix = '[/hl]';
    placeholder = 'chữ tô nền';
  }

  if (!selected) {
    const nextValue = value.slice(0, start) + prefix + placeholder + suffix + value.slice(end);
    return {
      nextValue,
      selStart: start + prefix.length,
      selEnd: start + prefix.length + placeholder.length,
    };
  }

  // Strip existing tags of the same family (or color/gradient when switching between them) to avoid ugly nesting
  const stripSame = (s: string) => {
    if (mode === 'highlight') {
      return s.replace(/\[hl:#[0-9a-fA-F]{6}\]([^\n]*?)\[\/hl\]/g, '$1');
    }
    return s
      .replace(/\[c:#[0-9a-fA-F]{6}\]([^\n]*?)\[\/c\]/g, '$1')
      .replace(/\[g:[a-z0-9_]+\]([^\n]*?)\[\/g\]/gi, '$1');
  };

  const formatted = selected
    .split('\n')
    .map((ln) => {
      if (!ln.trim()) return ln;
      const lead = (ln.match(/^(\s*)/) || ['', ''])[1];
      const trail = (ln.match(/(\s*)$/) || ['', ''])[1];
      const core = stripSame(ln.slice(lead.length, ln.length - trail.length));
      if (!core) return ln;
      return `${lead}${prefix}${core}${suffix}${trail}`;
    })
    .join('\n');

  const nextValue = value.slice(0, start) + formatted + value.slice(end);
  return {
    nextValue,
    selStart: start,
    selEnd: start + formatted.length,
  };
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
  if (depth > 5) return [line];
  const tokenRegex =
    /(\[c:#[0-9a-fA-F]{6}\][^\n]+?\[\/c\]|\[g:[a-z0-9_]+\][^\n]+?\[\/g\]|\[hl:#[0-9a-fA-F]{6}\][^\n]+?\[\/hl\]|\*\*\*[^*\n]+\*\*\*|\*\*[^*\n]+\*\*|__[^_\n]+__|==[^=\n]+==|`[^`\n]+`|\*[^*\n]+\*|#[A-Za-zÀ-ỹ0-9_]+)/gi;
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
    const colorMatch = token.match(/^\[c:(#[0-9a-fA-F]{6})\]([\s\S]+)\[\/c\]$/i);
    const gradMatch = token.match(/^\[g:([a-z0-9_]+)\]([\s\S]+)\[\/g\]$/i);
    const hlMatch = token.match(/^\[hl:(#[0-9a-fA-F]{6})\]([\s\S]+)\[\/hl\]$/i);

    if (colorMatch) {
      const hex = colorMatch[1].toUpperCase();
      parts.push(
        <span key={k} style={{ color: hex }}>
          {renderInlineRichTokens(colorMatch[2], isOnDarkBg, depth + 1)}
        </span>
      );
    } else if (gradMatch) {
      const gradObj = VINABOOK_TEXT_GRADIENTS.find((g) => g.id === gradMatch[1].toLowerCase());
      if (gradObj) {
        parts.push(
          <span
            key={k}
            className={
              isOnDarkBg
                ? 'px-1.5 py-0.5 rounded bg-white/95 inline-block'
                : undefined
            }
          >
            <span className={gradObj.cls}>
              {renderInlineRichTokens(gradMatch[2], false, depth + 1)}
            </span>
          </span>
        );
      } else {
        parts.push(renderInlineRichTokens(gradMatch[2], isOnDarkBg, depth + 1));
      }
    } else if (hlMatch) {
      const bgHex = hlMatch[1].toUpperCase();
      parts.push(
        <mark
          key={k}
          style={{ backgroundColor: bgHex, color: '#0F172A' }}
          className="px-1.5 py-0.5 rounded font-semibold"
        >
          {renderInlineRichTokens(hlMatch[2], false, depth + 1)}
        </mark>
      );
    } else if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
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
              : 'font-extrabold'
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

function renderInlineArticleFigure(
  img: VinaBookInlineImage,
  captionOverride: string | undefined,
  compact: boolean,
  isOnDarkBg: boolean,
  onOpenImage?: (src: string, caption?: string) => void
) {
  const caption = (captionOverride ?? img.caption ?? '').trim();
  const sizeClass =
    compact
      ? 'max-w-[240px]'
      : img.size === 'sm'
      ? 'max-w-[260px]'
      : img.size === 'md'
      ? 'max-w-[440px]'
      : 'w-full';
  const alignClass =
    img.align === 'left'
      ? 'mr-auto text-left'
      : img.align === 'right'
      ? 'ml-auto text-right'
      : 'mx-auto text-center';

  const imageEl = (
    <img
      src={img.src}
      alt={caption || 'Hình minh họa trong bài viết'}
      loading="lazy"
      className={`block w-full ${
        compact ? 'max-h-44' : 'max-h-[520px]'
      } object-contain rounded-xl border ${
        isOnDarkBg
          ? 'border-white/25 bg-black/20'
          : 'border-slate-200/90 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-950/60'
      }`}
    />
  );

  return (
    <figure className={`my-2 ${sizeClass} ${alignClass}`}>
      {onOpenImage ? (
        <button
          type="button"
          onClick={() => onOpenImage(img.src, caption || undefined)}
          className="group relative block w-full rounded-xl overflow-hidden focus:outline-none focus:ring-2 focus:ring-blue-500"
          title="Nhấn để phóng to hình ảnh"
        >
          {imageEl}
          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2 right-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900/75 text-white text-[10px] font-semibold">
            <ZoomIn className="w-3 h-3" />
            <span>Phóng to</span>
          </span>
        </button>
      ) : (
        <div className="rounded-xl overflow-hidden">{imageEl}</div>
      )}
      {caption && (
        <figcaption
          className={`mt-1 text-[11.5px] italic leading-snug ${
            isOnDarkBg ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

export const VinaBookRichText: React.FC<{
  body: string;
  meta: VinaBookRichMeta;
  compact?: boolean;
  onOpenImage?: (src: string, caption?: string) => void;
}> = ({ body, meta, compact = false, onOpenImage }) => {
  const [expanded, setExpanded] = useState(false);
  const bgOption = STATUS_CARD_BACKGROUNDS.find((b) => b.id === meta.bg) || STATUS_CARD_BACKGROUNDS[0];
  const hasInlineImages = Boolean(meta.inlineImages && Object.keys(meta.inlineImages).length > 0);
  const isCardBg = bgOption.id !== 'none' && !hasInlineImages;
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

  const plainCharCount = useMemo(() => stripInlineImageTokens(body).length, [body]);
  const isLongPost = !compact && (plainCharCount > 1500 || lines.length > 22);
  const displayLines = useMemo(() => {
    if (!isLongPost || expanded) return lines;
    const out: string[] = [];
    let charBudget = 1200;
    for (const ln of lines) {
      if (out.length >= 16 || charBudget <= 0) break;
      const isImgLine = INLINE_IMAGE_LINE_RE.test(ln.trim());
      if (isImgLine) {
        out.push(ln);
        charBudget -= 90;
        continue;
      }
      if (ln.length > charBudget && out.length > 0) {
        out.push(`${ln.slice(0, Math.max(80, charBudget)).trimEnd()}…`);
        break;
      }
      out.push(ln);
      charBudget -= ln.length + 1;
    }
    return out;
  }, [lines, isLongPost, expanded]);

  const postTextColorStyle = isValidHexColor(meta.textColor)
    ? { color: meta.textColor.trim().toUpperCase() }
    : undefined;

  if (isCardBg) {
    return (
      <div
        style={postTextColorStyle}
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
      style={postTextColorStyle}
      className={`${fontClass} ${alignClass} ${
        compact ? 'text-xs' : 'text-[13.5px]'
      } ${postTextColorStyle ? '' : 'text-slate-800 dark:text-slate-100'} space-y-0.5 break-words`}
    >
      {displayLines.map((ln, idx) => {
        if (ln === '') {
          // Compact single paragraph break (6px) — strictly avoids double-line empty gap
          return <div key={idx} className="h-1.5" aria-hidden="true" />;
        }
        const trimmed = ln.trim();
        const imgMatch = trimmed.match(INLINE_IMAGE_LINE_RE);
        if (imgMatch) {
          const imgId = imgMatch[1];
          const captionOverride = imgMatch[2];
          const imgObj = meta.inlineImages?.[imgId];
          if (!imgObj) return null;
          return (
            <React.Fragment key={idx}>
              {renderInlineArticleFigure(imgObj, captionOverride, compact, false, onOpenImage)}
            </React.Fragment>
          );
        }
        const trimStart = ln.trimStart();
        if (trimStart.startsWith('## ')) {
          return (
            <div
              key={idx}
              className={`text-[15px] font-extrabold leading-[1.32] pt-0.5 ${
                postTextColorStyle ? '' : 'text-slate-900 dark:text-white'
              }`}
            >
              {renderInlineRichTokens(trimStart.slice(3), false)}
            </div>
          );
        }
        if (trimStart.startsWith('> ')) {
          return (
            <div
              key={idx}
              className="border-l-2 border-blue-500 pl-2.5 py-0.5 my-0.5 italic text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-slate-800/40 rounded-r leading-[1.4]"
            >
              {renderInlineRichTokens(trimStart.slice(2), false)}
            </div>
          );
        }
        if (/^[-•]\s+/.test(trimStart)) {
          return (
            <div
              key={idx}
              className={`flex items-start gap-1.5 leading-[1.42] ${
                meta.align === 'center' ? 'justify-center' : ''
              }`}
            >
              <span className="text-blue-600 dark:text-blue-400 font-bold select-none">•</span>
              <span>{renderInlineRichTokens(trimStart.replace(/^[-•]\s+/, ''), false)}</span>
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
            : `Xem thêm toàn bộ (${plainCharCount.toLocaleString('vi-VN')} ký tự)…`}
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * 3b. Inline Article Images Inspector Panel (Used in Composer & 24h Edit Flow)
 * ========================================================================== */

export const VinaBookInlineImagesPanel: React.FC<{
  body: string;
  images: Record<string, VinaBookInlineImage>;
  onChangeImage: (id: string, patch: Partial<VinaBookInlineImage>) => void;
  onReinsertToken: (id: string) => void;
  onRemoveImage: (id: string) => void;
  onRequestInsertMore: () => void;
  busy?: boolean;
}> = ({
  body,
  images,
  onChangeImage,
  onReinsertToken,
  onRemoveImage,
  onRequestInsertMore,
  busy = false,
}) => {
  const entries = Object.values(images);
  if (entries.length === 0) return null;

  const referencedSet = new Set(extractReferencedInlineImageIds(body));
  const estimatedBytes = entries.reduce((sum, img) => {
    if (!referencedSet.has(img.id)) return sum;
    return sum + img.src.length + (img.caption?.length || 0) + 120;
  }, body.length);
  const usedKb = Math.max(1, Math.round((estimatedBytes * 1.35) / 1024));
  const maxKb = Math.floor(VINABOOK_MAX_ENCODED_CHARS / 1024);
  const nearLimit = usedKb > maxKb * 0.85;
  const overLimit = usedKb > maxKb;

  return (
    <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-900/70 bg-emerald-50/35 dark:bg-emerald-950/20 p-2.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
          <ImagePlus className="w-3.5 h-3.5 shrink-0" />
          <span>Ảnh chèn trong nội dung ({entries.length})</span>
          <span
            className={`text-[10px] font-semibold tabular-nums ${
              overLimit
                ? 'text-rose-600 dark:text-rose-400'
                : nearLimit
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
            title="Dung lượng bài viết ước tính (tối đa ~429 KB)"
          >
            · {usedKb}/{maxKb} KB
          </span>
        </div>
        <button
          type="button"
          disabled={busy || overLimit}
          onClick={onRequestInsertMore}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[10.5px] font-bold transition-colors whitespace-nowrap"
        >
          <ImagePlus className="w-3 h-3" />
          <span>{busy ? 'Đang nén ảnh...' : 'Chèn thêm ảnh'}</span>
        </button>
      </div>

      <div className="space-y-1.5 max-h-60 overflow-y-auto pr-0.5">
        {entries.map((img, idx) => {
          const isPlaced = referencedSet.has(img.id);
          const currentSize = img.size || 'full';
          const currentAlign = img.align || 'center';
          return (
            <div
              key={img.id}
              className="flex flex-col sm:flex-row sm:items-center gap-2 p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-700/80"
            >
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <div className="relative shrink-0">
                  <img
                    src={img.src}
                    alt={img.caption || `Ảnh ${idx + 1}`}
                    className="w-11 h-11 rounded-md object-cover border border-slate-200 dark:border-slate-700 bg-slate-100"
                  />
                  <span className="absolute -top-1.5 -left-1.5 px-1 py-0.2 rounded bg-slate-900/85 text-white text-[9px] font-bold">
                    #{idx + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <code className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.5 rounded">
                      [[img:{img.id}]]
                    </code>
                    {!isPlaced && (
                      <button
                        type="button"
                        onClick={() => onReinsertToken(img.id)}
                        className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:underline"
                        title="Bạn đã xóa thẻ vị trí ảnh khỏi văn bản — nhấn để chèn lại vào vị trí con trỏ"
                      >
                        Chưa đặt trong chữ · Chèn lại
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={img.caption || ''}
                    onChange={(e) => onChangeImage(img.id, { caption: e.target.value })}
                    placeholder="Chú thích dưới ảnh (tùy chọn)..."
                    className="w-full px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0">
                {/* Size control */}
                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800">
                  {(
                    [
                      { id: 'sm', label: 'Nhỏ' },
                      { id: 'md', label: 'Vừa' },
                      { id: 'full', label: 'Rộng' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeImage(img.id, { size: opt.id })}
                      className={`px-1.5 py-1 text-[10px] font-semibold transition-colors ${
                        currentSize === opt.id
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                      }`}
                      title={`Cỡ ảnh: ${opt.label}`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* Alignment control */}
                <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-800">
                  <button
                    type="button"
                    onClick={() => onChangeImage(img.id, { align: 'left' })}
                    className={`p-1 transition-colors ${
                      currentAlign === 'left'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                    title="Căn trái"
                  >
                    <AlignLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeImage(img.id, { align: 'center' })}
                    className={`p-1 transition-colors ${
                      currentAlign === 'center'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                    title="Căn giữa"
                  >
                    <AlignCenter className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeImage(img.id, { align: 'right' })}
                    className={`p-1 transition-colors ${
                      currentAlign === 'right'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                    title="Căn phải"
                  >
                    <AlignRight className="w-3 h-3" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onRemoveImage(img.id)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                  title="Xóa ảnh này khỏi bài viết"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {overLimit && (
        <div className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
          Dung lượng ảnh trong bài vượt mức lưu trực tuyến ({usedKb}/{maxKb} KB). Hãy xóa bớt 1–2 ảnh để đăng bài mượt mà nhé.
        </div>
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
  gallery?: string[];
  initialIndex?: number;
}

export const VinaBookPhotoAlbumGrid: React.FC<{
  photos: string[];
  caption?: string;
  onOpenIndex: (index: number) => void;
}> = ({ photos, caption, onOpenIndex }) => {
  if (photos.length === 0) return null;

  if (photos.length === 1) {
    return (
      <figure className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
        <button
          type="button"
          onClick={() => onOpenIndex(0)}
          className="group relative block w-full focus:outline-none"
          title="Nhấn để xem ảnh phóng to"
        >
          <img
            src={photos[0]}
            alt={caption || 'Ảnh chia sẻ'}
            referrerPolicy="no-referrer"
            className="w-full max-h-[440px] object-contain bg-slate-900/5 dark:bg-slate-950 transition-transform duration-200 group-hover:scale-[1.01]"
          />
          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-900/75 text-white text-[11px] font-semibold">
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Xem lớn</span>
          </span>
        </button>
        {caption && (
          <figcaption className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200/70 dark:border-slate-800">
            {caption}
          </figcaption>
        )}
      </figure>
    );
  }

  const renderTile = (src: string, idx: number, heightCls: string, extraOverlayCount = 0) => (
    <button
      key={`${idx}_${src.slice(0, 24)}`}
      type="button"
      onClick={() => onOpenIndex(idx)}
      className={`group relative block w-full ${heightCls} overflow-hidden bg-slate-200 dark:bg-slate-900 focus:outline-none`}
      title={`Xem ảnh ${idx + 1}/${photos.length}`}
    >
      <img
        src={src}
        alt={caption ? `${caption} (${idx + 1})` : `Ảnh ${idx + 1}`}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
      {extraOverlayCount > 0 && (
        <div className="absolute inset-0 bg-slate-950/60 flex flex-col items-center justify-center text-white">
          <span className="text-2xl sm:text-3xl font-black tabular-nums">+{extraOverlayCount}</span>
          <span className="text-[11px] font-semibold opacity-90">Xem tất cả {photos.length} ảnh</span>
        </div>
      )}
    </button>
  );

  return (
    <figure className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
      {photos.length === 2 && (
        <div className="grid grid-cols-2 gap-0.5">
          {renderTile(photos[0], 0, 'h-56 sm:h-64')}
          {renderTile(photos[1], 1, 'h-56 sm:h-64')}
        </div>
      )}

      {photos.length === 3 && (
        <div className="grid grid-cols-2 gap-0.5">
          {renderTile(photos[0], 0, 'h-64 sm:h-80')}
          <div className="grid grid-rows-2 gap-0.5">
            {renderTile(photos[1], 1, 'h-[127px] sm:h-[159px]')}
            {renderTile(photos[2], 2, 'h-[127px] sm:h-[159px]')}
          </div>
        </div>
      )}

      {photos.length === 4 && (
        <div className="grid grid-cols-2 gap-0.5">
          {photos.map((src, idx) => renderTile(src, idx, 'h-44 sm:h-52'))}
        </div>
      )}

      {photos.length >= 5 && (
        <div className="space-y-0.5">
          <div className="grid grid-cols-2 gap-0.5">
            {renderTile(photos[0], 0, 'h-48 sm:h-56')}
            {renderTile(photos[1], 1, 'h-48 sm:h-56')}
          </div>
          <div className="grid grid-cols-3 gap-0.5">
            {renderTile(photos[2], 2, 'h-32 sm:h-40')}
            {renderTile(photos[3], 3, 'h-32 sm:h-40')}
            {renderTile(photos[4], 4, 'h-32 sm:h-40', photos.length > 5 ? photos.length - 5 : 0)}
          </div>
        </div>
      )}

      <figcaption className="px-3 py-1.5 text-[11px] text-slate-500 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between gap-2">
        <span className="truncate">{caption || `Album ${photos.length} ảnh`}</span>
        <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
          {photos.length} ảnh
        </span>
      </figcaption>
    </figure>
  );
};

export const VinaBookPhotoLightbox: React.FC<{
  photo: LightboxPhotoPayload | null;
  onClose: () => void;
}> = ({ photo, onClose }) => {
  const [zoom, setZoom] = useState(1);
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo(() => {
    if (!photo) return [];
    if (photo.gallery && photo.gallery.length > 0) return photo.gallery;
    return [photo.src];
  }, [photo]);

  useEffect(() => {
    if (!photo) return;
    setZoom(1);
    const init = photo.initialIndex ?? 0;
    setActiveIndex(Math.max(0, Math.min(init, Math.max(0, items.length - 1))));
  }, [photo, items.length]);

  const currentSrc = items[activeIndex] || photo?.src || '';
  const hasMulti = items.length > 1;

  useEffect(() => {
    if (!photo) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === '+' || e.key === '=') setZoom((z) => Math.min(3, +(z + 0.5).toFixed(1)));
      else if (e.key === '-') setZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)));
      else if (hasMulti && e.key === 'ArrowRight') {
        setZoom(1);
        setActiveIndex((i) => (i + 1) % items.length);
      } else if (hasMulti && e.key === 'ArrowLeft') {
        setZoom(1);
        setActiveIndex((i) => (i - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photo, onClose, hasMulti, items.length]);

  if (!photo) return null;

  const handleDownload = () => {
    const a = document.createElement('a');
    a.href = currentSrc;
    a.download = `vinabook-photo-${activeIndex + 1}-${Date.now()}.jpg`;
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
            <div className="text-xs sm:text-sm font-bold truncate flex items-center gap-2">
              <span>{photo.authorName || 'Ảnh VinaBook'}</span>
              {hasMulti && (
                <span className="text-[11px] font-semibold text-white/75 tabular-nums">
                  · Ảnh {activeIndex + 1} / {items.length}
                </span>
              )}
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

      {/* Main Image Stage with Prev/Next */}
      <div className="relative flex-1 overflow-auto flex items-center justify-center p-4 sm:p-8">
        {hasMulti && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom(1);
              setActiveIndex((i) => (i - 1 + items.length) % items.length);
            }}
            className="fixed left-3 sm:left-5 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/60 hover:bg-white/20 text-white border border-white/15 transition-colors"
            title="Ảnh trước (←)"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
        )}
        <img
          src={currentSrc}
          alt={photo.caption || 'Ảnh VinaBook'}
          onClick={(e) => {
            e.stopPropagation();
            setZoom((z) => (z > 1 ? 1 : 2));
          }}
          style={{ transform: `scale(${zoom})` }}
          className={`max-h-[74vh] max-w-[90vw] object-contain rounded-lg shadow-2xl transition-transform duration-200 select-none ${
            zoom > 1 ? 'cursor-zoom-out' : 'cursor-zoom-in'
          }`}
        />
        {hasMulti && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setZoom(1);
              setActiveIndex((i) => (i + 1) % items.length);
            }}
            className="fixed right-3 sm:right-5 top-1/2 -translate-y-1/2 z-20 p-2.5 rounded-full bg-black/60 hover:bg-white/20 text-white border border-white/15 transition-colors"
            title="Ảnh tiếp theo (→)"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
        )}
      </div>

      {/* Multi-photo Thumbnail Filmstrip */}
      {hasMulti && (
        <div
          className="px-4 py-2 bg-black/75 border-t border-white/10 flex items-center justify-center gap-1.5 overflow-x-auto shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {items.map((src, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setZoom(1);
                setActiveIndex(idx);
              }}
              className={`w-11 h-11 rounded-md overflow-hidden shrink-0 border-2 transition-all ${
                idx === activeIndex
                  ? 'border-blue-500 scale-105 opacity-100'
                  : 'border-transparent opacity-55 hover:opacity-90'
              }`}
              title={`Ảnh ${idx + 1}`}
            >
              <img src={src} alt="" className="w-full h-full object-cover" />
            </button>
          ))}
        </div>
      )}

      {/* Bottom Caption Bar */}
      {photo.caption && (
        <div
          className="px-5 py-2.5 bg-black/75 border-t border-white/10 text-center text-xs sm:text-sm text-white/90 max-h-20 overflow-y-auto shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {photo.caption}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * 7. Multi-Tone Text Color, Gradient & Highlight Picker Popover for VinaBook
 * ========================================================================== */

export const VinaBookTextColorButton: React.FC<{
  postTextColor: string;
  onChangePostTextColor: (hex: string) => void;
  onApplyInlineColor: (
    mode: 'color' | 'gradient' | 'highlight' | 'clear',
    tokenVal?: string
  ) => void;
  compact?: boolean;
}> = ({ postTextColor, onChangePostTextColor, onApplyInlineColor, compact = false }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'solid' | 'gradient' | 'highlight'>('solid');
  const [lastColor, setLastColor] = useState('#DC2626');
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

  const indicatorHex = isValidHexColor(postTextColor) ? postTextColor : lastColor;

  return (
    <div ref={wrapRef} className="relative inline-flex">
      <button
        type="button"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => setOpen((v) => !v)}
        title="Màu chữ, chữ chuyển sắc & tô nền nổi bật (bôi đen chữ rồi chọn màu)"
        className={`inline-flex items-center gap-1 rounded-lg border transition-colors whitespace-nowrap ${
          compact ? 'px-1.5 py-1 text-[11px]' : 'px-2 py-1 text-xs'
        } ${
          open || isValidHexColor(postTextColor)
            ? 'bg-white dark:bg-slate-800 border-blue-400 dark:border-blue-600 text-slate-900 dark:text-white shadow-2xs'
            : 'border-slate-200/80 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/70 hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
        }`}
      >
        <span className="flex flex-col items-center leading-none">
          <span className="font-extrabold text-[12px]">A</span>
          <span
            className="w-3.5 h-[3px] rounded-full mt-0.5"
            style={{ backgroundColor: indicatorHex }}
          />
        </span>
        {!compact && <span className="hidden sm:inline font-semibold">Sắc chữ</span>}
      </button>

      {open && (
        <div
          className="absolute left-0 top-full mt-1.5 z-50 w-72 sm:w-80 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2.5 space-y-2.5"
          onMouseDown={(e) => {
            if ((e.target as HTMLElement).tagName !== 'INPUT') {
              e.preventDefault();
            }
          }}
        >
          {/* Mode Tabs */}
          <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            {(
              [
                { id: 'solid', label: 'Màu chữ', Icon: Palette },
                { id: 'gradient', label: 'Chuyển sắc', Icon: Sparkles },
                { id: 'highlight', label: 'Tô nền', Icon: Highlighter },
              ] as const
            ).map((t) => {
              const Icon = t.Icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 inline-flex items-center justify-center gap-1 py-1 px-1.5 rounded-md text-[11px] font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {tab === 'solid' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-slate-400">
                <span className="font-semibold">Tô màu đoạn chữ đang bôi đen</span>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onApplyInlineColor('clear');
                    setOpen(false);
                  }}
                  className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                  title="Xóa thẻ màu trên đoạn chữ đang chọn"
                >
                  <Eraser className="w-3 h-3" />
                  <span>Xóa màu</span>
                </button>
              </div>
              <div className="grid grid-cols-10 gap-1.5">
                {VINABOOK_TEXT_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setLastColor(c.hex);
                      onApplyInlineColor('color', c.hex);
                      setOpen(false);
                    }}
                    title={c.label}
                    style={{ backgroundColor: c.hex }}
                    className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 ${
                      c.hex === '#FFFFFF'
                        ? 'border-slate-300 dark:border-slate-500'
                        : 'border-black/10 dark:border-white/15'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">
                  <input
                    type="color"
                    value={lastColor}
                    onChange={(e) => {
                      const hex = e.target.value.toUpperCase();
                      setLastColor(hex);
                      onApplyInlineColor('color', hex);
                    }}
                    className="w-6 h-6 rounded border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent p-0"
                  />
                  <span>Tự chọn mã màu bất kỳ</span>
                </label>
                <span className="text-[10px] font-mono text-slate-400 tabular-nums">{lastColor}</span>
              </div>
            </div>
          )}

          {tab === 'gradient' && (
            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Chữ chuyển sắc nổi bật cho tiêu đề &amp; điểm nhấn
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VINABOOK_TEXT_GRADIENTS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onApplyInlineColor('gradient', g.id);
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70 hover:border-blue-400 transition-colors text-left"
                  >
                    <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${g.previewBg}`} />
                    <span className={`text-xs truncate ${g.cls}`}>{g.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'highlight' && (
            <div className="space-y-2">
              <div className="text-[10.5px] font-semibold text-slate-500 dark:text-slate-400">
                Bút dạ quang tô nền nhiều màu (dễ đọc trên mọi màn hình)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VINABOOK_HIGHLIGHT_COLORS.map((h) => (
                  <button
                    key={h.hex}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      onApplyInlineColor('highlight', h.hex);
                      setOpen(false);
                    }}
                    className="flex items-center gap-2 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors text-left"
                  >
                    <span
                      className="px-1.5 py-0.5 rounded text-[11px] font-bold text-slate-900 shrink-0"
                      style={{ backgroundColor: h.hex }}
                    >
                      Aa
                    </span>
                    <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 truncate">
                      {h.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Whole-Post Default Text Color */}
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="inline-flex items-center gap-1 font-bold text-slate-700 dark:text-slate-200">
                <Type className="w-3 h-3 text-blue-600" />
                <span>Màu chữ mặc định cả bài</span>
              </span>
              {isValidHexColor(postTextColor) && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => onChangePostTextColor('')}
                  className="text-[10px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Về mặc định
                </button>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => onChangePostTextColor('')}
                title="Màu mặc định theo giao diện Sáng/Tối"
                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors ${
                  !isValidHexColor(postTextColor)
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                Tự động
              </button>
              {['#1E3A8A', '#DC2626', '#059669', '#7C3AED', '#B45309', '#BE123C', '#0F766E', '#475569'].map(
                (hex) => (
                  <button
                    key={hex}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => onChangePostTextColor(hex)}
                    style={{ backgroundColor: hex }}
                    title={`Đổi màu cả bài: ${hex}`}
                    className={`w-5 h-5 rounded-full border border-black/10 transition-transform hover:scale-110 ${
                      postTextColor.toUpperCase() === hex ? 'ring-2 ring-blue-500 ring-offset-1 scale-110' : ''
                    }`}
                  />
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

