import React, { useMemo, useState } from 'react';
import {
  localLookupThesaurus,
  localProofreadText,
  localTranslateOfficeText,
} from '../utils/localOfficeEngine';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BookMarked,
  Bookmark,
  CheckCircle2,
  Eye,
  EyeOff,
  FileBarChart2,
  Globe,
  Layers,
  Loader2,
  Mail,
  Plus,
  RotateCw,
  Sparkles,
  SpellCheck,
  Tag,
  Trash2,
  Type,
  Video,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  WordBookmark,
  WordCitationSource,
  WordCitationStyle,
  WordDocProperties,
  WordFloatingObject,
} from '../types';

// ===========================================================================
// 1. Classic Microsoft WordArt Studio Modal (Insert -> WordArt)
// ===========================================================================
const WORDART_STYLES = [
  {
    id: 'blue_3d',
    label: 'Xanh Office 3D',
    previewStyle: {
      color: '#1d4ed8',
      textShadow: '2px 2px 0px #bfdbfe, 4px 4px 8px rgba(30,64,175,0.28)',
      fontWeight: 900,
      letterSpacing: '0.02em',
    },
    htmlStyle:
      'font-size:32px;font-weight:900;color:#1d4ed8;text-shadow:2px 2px 0 #bfdbfe,4px 4px 8px rgba(30,64,175,0.28);letter-spacing:0.02em;text-align:center;margin:16px 0;',
  },
  {
    id: 'gold_emboss',
    label: 'Vàng Kim Nổi',
    previewStyle: {
      color: '#b45309',
      textShadow: '1px 1px 0px #fde68a, 3px 3px 6px rgba(146,64,14,0.32)',
      fontWeight: 900,
      letterSpacing: '0.04em',
    },
    htmlStyle:
      'font-size:32px;font-weight:900;color:#b45309;text-shadow:1px 1px 0 #fde68a,3px 3px 6px rgba(146,64,14,0.32);letter-spacing:0.04em;text-align:center;margin:16px 0;',
  },
  {
    id: 'navy_outline',
    label: 'Viền Xanh Navy',
    previewStyle: {
      color: '#ffffff',
      WebkitTextStroke: '1.5px #1e3a8a',
      textShadow: '3px 3px 0px #93c5fd',
      fontWeight: 900,
    },
    htmlStyle:
      'font-size:34px;font-weight:900;color:#1e3a8a;border-top:3px solid #1e3a8a;border-bottom:3px solid #1e3a8a;padding:8px 0;text-align:center;letter-spacing:0.06em;margin:16px 0;',
  },
  {
    id: 'red_ribbon',
    label: 'Băng Đỏ Trang Trọng',
    previewStyle: {
      color: '#ffffff',
      backgroundColor: '#b91c1c',
      padding: '4px 14px',
      borderRadius: '6px',
      fontWeight: 800,
      letterSpacing: '0.05em',
    },
    htmlStyle:
      'font-size:26px;font-weight:800;color:#ffffff;background:#b91c1c;padding:10px 20px;border-radius:8px;text-align:center;letter-spacing:0.05em;margin:16px 0;',
  },
  {
    id: 'emerald_shadow',
    label: 'Ngọc Lục Bảo',
    previewStyle: {
      color: '#047857',
      textShadow: '2px 3px 6px rgba(4,120,87,0.3)',
      fontWeight: 900,
      fontStyle: 'italic',
    },
    htmlStyle:
      'font-size:32px;font-weight:900;font-style:italic;color:#047857;text-shadow:2px 3px 6px rgba(4,120,87,0.3);text-align:center;margin:16px 0;',
  },
  {
    id: 'violet_gradient',
    label: 'Tím Sáng Tạo',
    previewStyle: {
      color: '#6d28d9',
      textShadow: '2px 2px 0px #ddd6fe, 4px 4px 10px rgba(109,40,217,0.25)',
      fontWeight: 900,
    },
    htmlStyle:
      'font-size:32px;font-weight:900;color:#6d28d9;text-shadow:2px 2px 0 #ddd6fe,4px 4px 10px rgba(109,40,217,0.25);text-align:center;margin:16px 0;',
  },
  {
    id: 'classic_serif',
    label: 'Cổ điển Bằng khen',
    previewStyle: {
      color: '#0f172a',
      fontFamily: '"Playfair Display", Georgia, serif',
      fontWeight: 800,
      letterSpacing: '0.08em',
      textShadow: '1px 2px 3px rgba(15,23,42,0.2)',
    },
    htmlStyle:
      'font-size:30px;font-family:"Playfair Display",Georgia,serif;font-weight:800;color:#0f172a;letter-spacing:0.08em;text-align:center;text-shadow:1px 2px 3px rgba(15,23,42,0.2);margin:16px 0;',
  },
  {
    id: 'slate_banner',
    label: 'Khung Đen Executive',
    previewStyle: {
      color: '#f8fafc',
      backgroundColor: '#0f172a',
      padding: '4px 14px',
      borderRadius: '4px',
      fontWeight: 800,
      letterSpacing: '0.06em',
    },
    htmlStyle:
      'font-size:26px;font-weight:800;color:#f8fafc;background:#0f172a;padding:12px 20px;border-radius:6px;text-align:center;letter-spacing:0.06em;margin:16px 0;',
  },
];

export const WordArtModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [text, setText] = useState('BÁO CÁO TỔNG KẾT NĂM 2026');
  const [selectedId, setSelectedId] = useState(WORDART_STYLES[0].id);

  const activeStyle = WORDART_STYLES.find((s) => s.id === selectedId) || WORDART_STYLES[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Type className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chữ Nghệ thuật (WordArt Studio)' : 'WordArt Gallery'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Nội dung Chữ nghệ thuật</label>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold"
              placeholder="Nhập tiêu đề WordArt..."
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {WORDART_STYLES.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setSelectedId(st.id)}
                className={`p-3 rounded-lg border text-center transition-all ${
                  selectedId === st.id
                    ? 'border-blue-600 ring-2 ring-blue-600/20 bg-blue-50/40 dark:bg-blue-950/30'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="text-xl mb-1 truncate" style={st.previewStyle}>
                  Aa
                </div>
                <div className="text-[10px] text-slate-500 font-medium">{st.label}</div>
              </button>
            ))}
          </div>

          <div className="p-5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-center overflow-hidden">
            <div className="text-2xl break-words" style={activeStyle.previewStyle}>
              {text || 'WordArt'}
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 font-medium">
              Hủy
            </button>
            <button
              type="button"
              disabled={!text.trim()}
              onClick={() => {
                const safe = text.trim().replace(/</g, '&lt;');
                onInsertHtml(`<div class="word-wordart" style="${activeStyle.htmlStyle}">${safe}</div><p></p>`);
                onClose();
              }}
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold"
            >
              Chèn WordArt vào trang
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 2. Bookmark Manager Modal (Insert -> Links -> Bookmark)
// ===========================================================================
export const BookmarkManagerModal: React.FC<{
  lang: AppLanguage;
  bookmarks: WordBookmark[];
  selectedText: string;
  onAddBookmark: (name: string) => void;
  onJumpToBookmark: (name: string) => void;
  onDeleteBookmark: (id: string, name: string) => void;
  onClose: () => void;
}> = ({ lang, bookmarks, selectedText, onAddBookmark, onJumpToBookmark, onDeleteBookmark, onClose }) => {
  const [name, setName] = useState(
    selectedText ? selectedText.replace(/[^A-Za-z0-9_\u00C0-\u1EF9]+/g, '_').slice(0, 28) : ''
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Bookmark className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Đánh dấu vị trí (Bookmark)' : 'Bookmarks'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="flex gap-2">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Tên Bookmark (VD: Dieu_Khoan_Thanh_Toan)..."
              className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono"
            />
            <button
              type="button"
              disabled={!name.trim()}
              onClick={() => {
                onAddBookmark(name.trim());
                setName('');
              }}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold shrink-0"
            >
              + Thêm tại con trỏ
            </button>
          </div>

          <div className="space-y-1.5 max-h-64 overflow-y-auto">
            {bookmarks.length === 0 ? (
              <div className="text-center text-slate-400 py-8">
                Chưa có Bookmark nào. Đặt con trỏ vào vị trí quan trọng rồi thêm Bookmark để nhảy nhanh về sau!
              </div>
            ) : (
              bookmarks.map((bm) => (
                <div
                  key={bm.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"
                >
                  <div className="min-w-0">
                    <div className="font-mono font-bold text-blue-700 dark:text-blue-300 truncate">#{bm.name}</div>
                    {bm.snippet && <div className="text-[11px] text-slate-500 truncate">{bm.snippet}</div>}
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToBookmark(bm.name);
                        onClose();
                      }}
                      className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                    >
                      Đi tới
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id, bm.name)}
                      className="p-1 text-slate-400 hover:text-red-500"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 3. Online Video / Media Card Modal (Insert -> Media -> Online Videos)
// ===========================================================================
export const OnlineMediaModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [url, setUrl] = useState('https://www.youtube.com/watch?v=');
  const [mediaTitle, setMediaTitle] = useState('Video minh họa / Hướng dẫn thực hiện');
  const [caption, setCaption] = useState('Bấm vào liên kết để mở video trực tuyến');

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Video className="w-4 h-4 text-rose-600" />
            <span>{lang === 'vi' ? 'Chèn Thẻ Video Trực tuyến (Online Video)' : 'Insert Online Video'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Đường dẫn Video (YouTube / Vimeo / Drive)</label>
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Tiêu đề Video</label>
            <input
              value={mediaTitle}
              onChange={(e) => setMediaTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Mô tả ngắn</label>
            <input
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700">
              Hủy
            </button>
            <button
              type="button"
              disabled={!url.trim()}
              onClick={() => {
                const safeUrl = url.trim().replace(/"/g, '&quot;');
                const safeTitle = (mediaTitle.trim() || 'Online Video').replace(/</g, '&lt;');
                const safeCap = caption.trim().replace(/</g, '&lt;');
                onInsertHtml(
                  `<div class="word-video-card"><div style="font-weight:700;color:#1d4ed8;margin-bottom:4px;">▶ VIDEO: ${safeTitle}</div><div style="font-size:12px;color:#475569;margin-bottom:6px;">${safeCap}</div><a href="${safeUrl}" style="font-size:12px;color:#2563eb;word-break:break-all;">${safeUrl}</a></div><p></p>`
                );
                onClose();
              }}
              className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold"
            >
              Chèn Thẻ Video
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 4. Citations & Bibliography Manager Modal (References -> Citations & Bibliography)
// ===========================================================================
function formatInTextCitation(src: WordCitationSource, index: number, style: WordCitationStyle): string {
  const shortAuthor = src.author.split(',')[0].trim() || src.author;
  if (style === 'IEEE') return `[${index + 1}]`;
  if (style === 'MLA') return `(${shortAuthor})`;
  return `(${shortAuthor}, ${src.year || 'n.d.'})`;
}

function formatBibliographyEntry(src: WordCitationSource, index: number, style: WordCitationStyle): string {
  const author = src.author.replace(/</g, '&lt;');
  const title = src.title.replace(/</g, '&lt;');
  const year = (src.year || '2026').replace(/</g, '&lt;');
  const pub = (src.publisher || '').replace(/</g, '&lt;');
  const url = (src.url || '').replace(/</g, '&lt;');

  if (style === 'IEEE') {
    return `[${index + 1}] ${author}, <em>${title}</em>${pub ? `, ${pub}` : ''}, ${year}.${url ? ` [Trực tuyến]: ${url}` : ''}`;
  }
  if (style === 'TCVN') {
    return `${index + 1}. ${author} (${year}), <em>${title}</em>${pub ? `, ${pub}` : ''}.${url ? ` Nguồn: ${url}` : ''}`;
  }
  if (style === 'MLA') {
    return `${author}. <em>${title}</em>. ${pub ? `${pub}, ` : ''}${year}.${url ? ` ${url}` : ''}`;
  }
  // APA 7th
  return `${author} (${year}). <em>${title}</em>.${pub ? ` ${pub}.` : ''}${url ? ` ${url}` : ''}`;
}

export const CitationBibliographyModal: React.FC<{
  lang: AppLanguage;
  sources: WordCitationSource[];
  style: WordCitationStyle;
  onChangeStyle: (next: WordCitationStyle) => void;
  onUpdateSources: (next: WordCitationSource[]) => void;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, sources, style, onChangeStyle, onUpdateSources, onInsertHtml, onClose }) => {
  const [srcType, setSrcType] = useState<WordCitationSource['type']>('book');
  const [author, setAuthor] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('2026');
  const [publisher, setPublisher] = useState('');
  const [url, setUrl] = useState('');

  const addSource = () => {
    if (!author.trim() || !title.trim()) return;
    const item: WordCitationSource = {
      id: `cit_${Date.now()}`,
      type: srcType,
      author: author.trim(),
      title: title.trim(),
      year: year.trim() || '2026',
      publisher: publisher.trim() || undefined,
      url: url.trim() || undefined,
    };
    onUpdateSources([...sources, item]);
    setAuthor('');
    setTitle('');
    setPublisher('');
    setUrl('');
  };

  const insertBibliography = () => {
    if (sources.length === 0) return;
    const sorted =
      style === 'IEEE'
        ? sources
        : [...sources].sort((a, b) => a.author.localeCompare(b.author, 'vi'));
    const rows = sorted
      .map((s, idx) => `<p style="padding-left:24px;text-indent:-24px;margin-bottom:6px;">${formatBibliographyEntry(s, idx, style)}</p>`)
      .join('');
    onInsertHtml(
      `<div class="word-bibliography" style="margin-top:24px;padding-top:12px;border-top:2px solid #1e293b;"><h2>${
        lang === 'vi' ? `DANH MỤC TÀI LIỆU THAM KHẢO (Chuẩn ${style})` : `REFERENCES / BIBLIOGRAPHY (${style})`
      }</h2>${rows}</div><p></p>`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <BookMarked className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trích dẫn & Danh mục Tài liệu tham khảo (Citations & Bibliography)' : 'Citations & Bibliography'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 max-h-[78vh] overflow-y-auto text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-300">Chuẩn trích dẫn (Style):</span>
              {(['TCVN', 'APA', 'IEEE', 'MLA'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChangeStyle(st)}
                  className={`px-2.5 py-1 rounded-md font-bold border ${
                    style === st
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <button
              type="button"
              disabled={sources.length === 0}
              onClick={insertBibliography}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold"
            >
              Chèn Danh mục Tài liệu tham khảo ({sources.length})
            </button>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 space-y-2.5">
            <div className="font-semibold text-slate-700 dark:text-slate-200">Thêm nguồn tài liệu mới (Manage Sources)</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={srcType}
                onChange={(e) => setSrcType(e.target.value as WordCitationSource['type'])}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="book">Sách / Giáo trình</option>
                <option value="legal">Văn bản Pháp luật / NĐ</option>
                <option value="journal">Bài báo Khoa học</option>
                <option value="website">Trang Web / Báo cáo</option>
              </select>
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Tác giả / Cơ quan ban hành (VD: Chính phủ VN)"
                className="sm:col-span-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên sách / Nghị định / Bài viết..."
                className="sm:col-span-3 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="Năm (2026)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="Nhà xuất bản / Tạp chí (tùy chọn)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="URL / Số hiệu văn bản (tùy chọn)"
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </div>
            <button
              type="button"
              disabled={!author.trim() || !title.trim()}
              onClick={addSource}
              className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" /> Lưu nguồn trích dẫn
            </button>
          </div>

          <div className="space-y-1.5">
            {sources.length === 0 ? (
              <div className="text-center text-slate-400 py-4">Chưa có nguồn tham khảo nào. Hãy thêm nguồn ở khung trên.</div>
            ) : (
              sources.map((s, idx) => {
                const inText = formatInTextCitation(s, idx, style);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-white truncate">
                        {s.author} ({s.year}) — {s.title}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        Chèn trong đoạn: <code className="text-blue-600 font-bold">{inText}</code>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onInsertHtml(`<span class="word-citation" data-citation-id="${s.id}">${inText}</span> `);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      >
                        Chèn {inText}
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSources(sources.filter((x) => x.id !== s.id))}
                        className="p-1 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 5. Envelopes & Labels Generator Modal (Mailings -> Create -> Envelopes & Labels)
// ===========================================================================
export const EnvelopeLabelModal: React.FC<{
  lang: AppLanguage;
  initialTab?: 'envelope' | 'labels';
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, initialTab = 'envelope', onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'envelope' | 'labels'>(initialTab);
  const [sender, setSender] = useState('CÔNG TY CỔ PHẦN VINAOFFICE\nTầng 12, Số 45 Lê Duẩn, Quận 1, TP. HCM\nĐT: 028 3822 9999');
  const [recipient, setRecipient] = useState('Kính gửi: Ông Nguyễn Văn An — Giám đốc Tài chính\nCông ty TNHH Thương mại ABC\n120 Nguyễn Chí Thanh, Đống Đa, Hà Nội');
  const [labelCols, setLabelCols] = useState<2 | 3>(2);
  const [labelsRaw, setLabelsRaw] = useState(
    'Nguyễn Minh Tuấn - Phòng Kinh doanh - TP.HCM\nTrần Thu Hà - Phòng Kế toán - Hà Nội\nLê Hoàng Nam - Khối Công nghệ - Đà Nẵng\nPhạm Thị Lan - Ban Giám đốc - TP.HCM'
  );

  const insertEnvelope = () => {
    const sHtml = sender.replace(/</g, '&lt;').replace(/\n/g, '<br/>');
    const rHtml = recipient.replace(/</g, '&lt;').replace(/\n/g, '<br/>');
    onInsertHtml(
      `<div class="word-envelope"><div style="font-size:12px;color:#334155;max-width:60%;margin-bottom:44px;"><strong>NGƯỜI GỬI:</strong><br/>${sHtml}</div><div style="margin-left:36%;font-size:14px;line-height:1.6;"><strong>NGƯỜI NHẬN:</strong><br/>${rHtml}</div></div><p></p>`
    );
    onClose();
  };

  const insertLabels = () => {
    const items = labelsRaw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    const rows: string[] = [];
    for (let i = 0; i < items.length; i += labelCols) {
      const cells = Array.from({ length: labelCols }, (_, c) => {
        const txt = (items[i + c] || '').replace(/</g, '&lt;');
        return `<td style="border:1px dashed #94a3b8;padding:12px;vertical-align:top;width:${Math.floor(100 / labelCols)}%;">${
          txt ? `<strong>NHÃN GỬI HÀNG / THƯ</strong><br/>${txt}` : '&nbsp;'
        }</td>`;
      }).join('');
      rows.push(`<tr>${cells}</tr>`);
    }
    onInsertHtml(`<table class="word-labels-grid"><tbody>${rows.join('')}</tbody></table><p></p>`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Mail className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Tạo Phong bì (Envelopes) & Nhãn dán (Labels)' : 'Envelopes & Labels'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setTab('envelope')}
            className={`px-3 py-2 font-semibold border-b-2 ${tab === 'envelope' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}
          >
            In Phong bì (Envelope)
          </button>
          <button
            type="button"
            onClick={() => setTab('labels')}
            className={`px-3 py-2 font-semibold border-b-2 ${tab === 'labels' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}
          >
            Bảng Nhãn dán (Labels)
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          {tab === 'envelope' ? (
            <>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Địa chỉ Người gửi (Góc trên bên trái)</label>
                <textarea rows={3} value={sender} onChange={(e) => setSender(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Địa chỉ Người nhận (Giữa phong bì)</label>
                <textarea rows={3} value={recipient} onChange={(e) => setRecipient(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <button type="button" onClick={insertEnvelope} className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold">
                Chèn Khung Phong bì chuẩn in vào tài liệu
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <span className="font-semibold">Bố cục tem nhãn:</span>
                <button type="button" onClick={() => setLabelCols(2)} className={`px-2.5 py-1 rounded border ${labelCols === 2 ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200'}`}>2 cột nhãn</button>
                <button type="button" onClick={() => setLabelCols(3)} className={`px-2.5 py-1 rounded border ${labelCols === 3 ? 'bg-emerald-600 text-white border-emerald-600' : 'border-slate-200'}`}>3 cột nhãn</button>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Danh sách nhãn (mỗi dòng 1 tem nhãn)</label>
                <textarea rows={5} value={labelsRaw} onChange={(e) => setLabelsRaw(e.target.value)} className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              </div>
              <button type="button" onClick={insertLabels} className="w-full py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold">
                Chèn Trang Nhãn dán (Labels Sheet)
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 6. Spelling & Grammar + Thesaurus + Quick Translate Modal (Review -> Proofing & Language)
// ===========================================================================
interface ProofingIssue {
  wrong: string;
  suggestion: string;
  reason: string;
  category: string;
}

export const ProofingThesaurusModal: React.FC<{
  lang: AppLanguage;
  initialTab?: 'proofing' | 'thesaurus' | 'translate';
  docHtml: string;
  selectedText: string;
  onReplaceTextInDoc: (from: string, to: string) => void;
  onInsertTranslatedText: (text: string) => void;
  onClose: () => void;
}> = ({ lang, initialTab = 'proofing', docHtml, selectedText, onReplaceTextInDoc, onInsertTranslatedText, onClose }) => {
  const [tab, setTab] = useState<'proofing' | 'thesaurus' | 'translate'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Proofing state
  const [proofSummary, setProofSummary] = useState('');
  const [proofScore, setProofScore] = useState<number | null>(null);
  const [issues, setIssues] = useState<ProofingIssue[]>([]);

  // Thesaurus state
  const [wordQuery, setWordQuery] = useState(selectedText.slice(0, 60));
  const [thesaurusRes, setThesaurusRes] = useState<{
    word: string;
    synonyms: string[];
    formalAlternatives: string[];
    antonyms: string[];
    example: string;
  } | null>(null);

  // Translate state
  const [targetLang, setTargetLang] = useState('en');
  const [translateInput, setTranslateInput] = useState(
    selectedText || docHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 3000)
  );
  const [translatedOut, setTranslatedOut] = useState('');

  const runProofing = async () => {
    setLoading(true);
    setError('');
    try {
      const data = localProofreadText(selectedText || docHtml);
      setProofSummary(data.summary || '');
      setProofScore(typeof data.score === 'number' ? data.score : null);
      setIssues(Array.isArray(data.issues) ? data.issues : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi kiểm tra chính tả');
    } finally {
      setLoading(false);
    }
  };

  const runThesaurus = async () => {
    if (!wordQuery.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = localLookupThesaurus(wordQuery.trim(), lang === 'en' ? 'en' : 'vi');
      setThesaurusRes(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi tra từ điển đồng nghĩa');
    } finally {
      setLoading(false);
    }
  };

  const runTranslate = async () => {
    if (!translateInput.trim()) return;
    setLoading(true);
    setError('');
    try {
      const translatedText = localTranslateOfficeText(translateInput, targetLang);
      setTranslatedOut(translatedText);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Lỗi dịch văn bản');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <SpellCheck className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chính tả & Ngữ pháp · Từ điển Đồng nghĩa · Dịch nhanh' : 'Spelling, Thesaurus & Translate'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex border-b border-slate-200 dark:border-slate-800 px-4 pt-2 gap-2 text-xs">
          <button type="button" onClick={() => setTab('proofing')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'proofing' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'}`}>
            Chính tả & Ngữ pháp
          </button>
          <button type="button" onClick={() => setTab('thesaurus')} className={`px-3 py-2 font-semibold border-b-2 ${tab === 'thesaurus' ? 'border-indigo-600 text-indigo-700' : 'border-transparent text-slate-500'}`}>
            Từ điển Đồng nghĩa (Thesaurus)
          </button>
          <button type="button" onClick={() => setTab('translate')} className={`px-3 py-2 font-semibold border-b-2 flex items-center gap-1 ${tab === 'translate' ? 'border-emerald-600 text-emerald-700' : 'border-transparent text-slate-500'}`}>
            <Globe className="w-3.5 h-3.5" /> Dịch nhanh
          </button>
        </div>

        <div className="p-5 space-y-3 max-h-[75vh] overflow-y-auto text-xs">
          {error && <div className="p-2.5 rounded-lg bg-red-50 text-red-700 border border-red-200">{error}</div>}

          {tab === 'proofing' && (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-slate-500">Quét toàn bộ tài liệu (hoặc đoạn đang bôi đen) để phát hiện lỗi chính tả tiếng Việt/Anh, lặp từ và câu rườm rà.</p>
                <button
                  type="button"
                  disabled={loading}
                  onClick={runProofing}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5 shrink-0"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>Quét Chính tả ngay</span>
                </button>
              </div>

              {proofSummary && (
                <div className="p-3 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 flex items-center justify-between gap-2">
                  <span>{proofSummary}</span>
                  {proofScore !== null && (
                    <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white font-bold shrink-0">{proofScore}/100</span>
                  )}
                </div>
              )}

              {issues.length > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        issues.forEach((it) => onReplaceTextInDoc(it.wrong, it.suggestion));
                        setIssues([]);
                      }}
                      className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-semibold"
                    >
                      Sửa tất cả ({issues.length})
                    </button>
                  </div>
                  {issues.map((it, idx) => (
                    <div key={idx} className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">{it.category}</span>
                        <div>
                          <span className="line-through text-red-600 mr-2">{it.wrong}</span>
                          <span className="font-bold text-emerald-700">→ {it.suggestion}</span>
                        </div>
                        <div className="text-slate-500">{it.reason}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onReplaceTextInDoc(it.wrong, it.suggestion);
                          setIssues((prev) => prev.filter((_, i) => i !== idx));
                        }}
                        className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-semibold shrink-0"
                      >
                        Sửa ngay
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {proofSummary && issues.length === 0 && (
                <div className="py-6 text-center text-emerald-600 font-semibold flex flex-col items-center gap-1">
                  <CheckCircle2 className="w-7 h-7" />
                  <span>Không còn lỗi chính tả hay ngữ pháp nào!</span>
                </div>
              )}
            </>
          )}

          {tab === 'thesaurus' && (
            <>
              <div className="flex gap-2">
                <input
                  value={wordQuery}
                  onChange={(e) => setWordQuery(e.target.value)}
                  placeholder="Nhập từ cần tìm từ đồng nghĩa (VD: triển khai, giải quyết, đề xuất)..."
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button
                  type="button"
                  disabled={loading || !wordQuery.trim()}
                  onClick={runThesaurus}
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Tag className="w-3.5 h-3.5" />}
                  <span>Tra cứu</span>
                </button>
              </div>

              {thesaurusRes && (
                <div className="space-y-3 pt-2">
                  <div>
                    <div className="font-bold text-slate-700 dark:text-slate-200 mb-1.5">Từ đồng nghĩa phổ biến (bấm để thay thế trong bài):</div>
                    <div className="flex flex-wrap gap-1.5">
                      {thesaurusRes.synonyms.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (wordQuery.trim()) onReplaceTextInDoc(wordQuery.trim(), s);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-full bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 font-medium"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="font-bold text-slate-700 dark:text-slate-200 mb-1.5">Cách diễn đạt Trang trọng (Công văn / Hợp đồng):</div>
                    <div className="flex flex-wrap gap-1.5">
                      {thesaurusRes.formalAlternatives.map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            if (wordQuery.trim()) onReplaceTextInDoc(wordQuery.trim(), s);
                            onClose();
                          }}
                          className="px-2.5 py-1 rounded-full bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-800 font-semibold"
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  {thesaurusRes.antonyms.length > 0 && (
                    <div>
                      <div className="font-bold text-slate-500 mb-1">Từ trái nghĩa:</div>
                      <div className="flex flex-wrap gap-1.5">
                        {thesaurusRes.antonyms.map((a) => (
                          <span key={a} className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {a}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 italic text-slate-600 dark:text-slate-300">
                    Ví dụ: {thesaurusRes.example}
                  </div>
                </div>
              )}
            </>
          )}

          {tab === 'translate' && (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">Dịch sang:</span>
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-medium"
                >
                  <option value="en">Tiếng Anh (Business English)</option>
                  <option value="vi">Tiếng Việt (Chuẩn văn phòng)</option>
                  <option value="ja">Tiếng Nhật (Keigo)</option>
                  <option value="ko">Tiếng Hàn (Korean)</option>
                  <option value="zh">Tiếng Trung (Giản thể)</option>
                  <option value="fr">Tiếng Pháp (French)</option>
                </select>
                <button
                  type="button"
                  disabled={loading || !translateInput.trim()}
                  onClick={runTranslate}
                  className="ml-auto px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold flex items-center gap-1.5"
                >
                  {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                  <span>Dịch ngay</span>
                </button>
              </div>
              <textarea
                rows={4}
                value={translateInput}
                onChange={(e) => setTranslateInput(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              {translatedOut && (
                <div className="space-y-2">
                  <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 whitespace-pre-wrap leading-relaxed">
                    {translatedOut}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onInsertTranslatedText(translatedOut);
                      onClose();
                    }}
                    className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                  >
                    Chèn bản dịch vào văn bản
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 7. Selection Pane Drawer (Layout -> Arrange -> Selection Pane)
// ===========================================================================
export const SelectionPaneDrawer: React.FC<{
  lang: AppLanguage;
  objects: WordFloatingObject[];
  selectedId: string | null;
  pageWidthPx: number;
  onSelect: (id: string) => void;
  onUpdate: (id: string, patch: Partial<WordFloatingObject>) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}> = ({ lang, objects, selectedId, pageWidthPx, onSelect, onUpdate, onDelete, onClose }) => {
  return (
    <aside className="no-print w-64 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0 z-20">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
          <Layers className="w-3.5 h-3.5 text-blue-600" />
          <span>{lang === 'vi' ? 'Quản lý Lớp (Selection Pane)' : 'Selection Pane'}</span>
        </div>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2 text-xs">
        {objects.length === 0 ? (
          <div className="text-center text-slate-400 py-8 px-2 leading-relaxed">
            Chưa có đối tượng nổi (Textbox, Hình ảnh 8-handle, Chữ ký, Dấu mộc) nào trên trang.
          </div>
        ) : (
          objects.map((o, idx) => {
            const hidden = (o.opacity ?? 1) === 0;
            const kindLabel =
              o.kind === 'textbox'
                ? 'Textbox'
                : o.kind === 'shape'
                ? 'Hình khối'
                : o.kind === 'signature'
                ? 'Chữ ký tay'
                : o.kind === 'stamp'
                ? 'Dấu mộc đỏ'
                : 'Hình ảnh';
            return (
              <div
                key={o.id}
                onClick={() => onSelect(o.id)}
                className={`p-2.5 rounded-lg border cursor-pointer space-y-2 ${
                  selectedId === o.id
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold truncate">
                    #{idx + 1} · {kindLabel}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { opacity: hidden ? 1 : 0 });
                      }}
                      className="p-1 text-slate-500 hover:text-blue-600"
                      title={hidden ? 'Hiện đối tượng' : 'Ẩn đối tượng'}
                    >
                      {hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(o.id);
                      }}
                      className="p-1 text-slate-400 hover:text-red-600"
                      title="Xóa đối tượng"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1 text-[10px]">
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { zIndex: (o.zIndex || 20) + 5 });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Đưa lên trên (Bring Forward)"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { zIndex: Math.max(5, (o.zIndex || 20) - 5) });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Đẩy xuống dưới (Send Backward)"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { rotate: ((o.rotate || 0) + 90) % 360 });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Xoay 90°"
                    >
                      <RotateCw className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { x: 40 });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Canh trái trang"
                    >
                      <AlignLeft className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { x: Math.max(20, Math.round((pageWidthPx - o.w) / 2)) });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Canh giữa trang"
                    >
                      <AlignCenter className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdate(o.id, { x: Math.max(20, pageWidthPx - o.w - 40) });
                      }}
                      className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-blue-100"
                      title="Canh phải trang"
                    >
                      <AlignRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

// ===========================================================================
// 8. Word Count & Document Properties Modal (Review -> Word Count / View -> Properties)
// ===========================================================================
export const WordCountPropertiesModal: React.FC<{
  lang: AppLanguage;
  title: string;
  html: string;
  properties: WordDocProperties;
  onSaveProperties: (next: WordDocProperties) => void;
  onClose: () => void;
}> = ({ lang, title, html, properties, onSaveProperties, onClose }) => {
  const [author, setAuthor] = useState(properties.author || '');
  const [org, setOrg] = useState(properties.organization || '');
  const [subject, setSubject] = useState(properties.subject || '');
  const [keywords, setKeywords] = useState(properties.keywords || '');

  const detail = useMemo(() => {
    const plain = (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const words = plain ? plain.split(' ').length : 0;
    const charsWithSpaces = plain.length;
    const charsNoSpaces = plain.replace(/\s+/g, '').length;
    const paragraphs = Math.max(1, (html.match(/<(p|h[1-4]|li|blockquote)/gi) || []).length);
    const lines = Math.max(1, Math.ceil(charsWithSpaces / 78));
    const pages = Math.max(1, Math.ceil(words / 420));
    const readMin = Math.max(1, Math.ceil(words / 210));
    const speakMin = Math.max(1, Math.ceil(words / 135));
    return { words, charsWithSpaces, charsNoSpaces, paragraphs, lines, pages, readMin, speakMin };
  }, [html]);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <FileBarChart2 className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Thống kê từ (Word Count) & Thuộc tính tệp' : 'Word Count & Document Properties'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-2">
            {[
              { lbl: 'Số trang (ước tính)', val: detail.pages },
              { lbl: 'Số từ (Words)', val: detail.words.toLocaleString('vi-VN') },
              { lbl: 'Ký tự (không khoảng trắng)', val: detail.charsNoSpaces.toLocaleString('vi-VN') },
              { lbl: 'Ký tự (có khoảng trắng)', val: detail.charsWithSpaces.toLocaleString('vi-VN') },
              { lbl: 'Số đoạn văn (Paragraphs)', val: detail.paragraphs },
              { lbl: 'Số dòng (Lines)', val: detail.lines },
              { lbl: 'Thời gian đọc thầm', val: `~${detail.readMin} phút` },
              { lbl: 'Thời gian thuyết trình', val: `~${detail.speakMin} phút` },
            ].map((row) => (
              <div key={row.lbl} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                <span className="text-slate-500">{row.lbl}</span>
                <strong className="font-mono text-slate-900 dark:text-white">{row.val}</strong>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <div className="font-bold text-slate-700 dark:text-slate-200">Thuộc tính văn bản ({title})</div>
            <div className="grid grid-cols-2 gap-2">
              <input value={author} onChange={(e) => setAuthor(e.target.value)} placeholder="Tác giả (Author)" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input value={org} onChange={(e) => setOrg(e.target.value)} placeholder="Đơn vị / Công ty" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Chủ đề (Subject)" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
              <input value={keywords} onChange={(e) => setKeywords(e.target.value)} placeholder="Từ khóa (Keywords)" className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800" />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={onClose} className="px-4 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">Đóng</button>
              <button
                type="button"
                onClick={() => {
                  onSaveProperties({ author, organization: org, subject, keywords });
                  onClose();
                }}
                className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Lưu Thuộc tính
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
