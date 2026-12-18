import React, { useEffect, useMemo, useRef, useState } from 'react';
import { localWordCopilot } from '../utils/localOfficeEngine';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns2,
  Download,
  FileCheck2,
  FileText,
  Focus,
  History,
  LayoutGrid,
  ListTree,
  Loader2,
  RotateCcw,
  Save,
  Scale,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  DocumentVersion,
  WordInlineComment,
  WordVersionSnapshot,
} from '../types';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import {
  detectSpeechLanguage,
  downloadSpeechAudioMp3,
  getSpeechLangMeta,
  SmartSpeechPlayer,
  STUDIO_STYLE_OPTIONS,
  STUDIO_VOICE_OPTIONS,
  SUPPORTED_SPEECH_LANGS,
  type SpeechLangCode,
  type SpeechLangMode,
  type StudioStyleId,
  type StudioVoiceId,
} from '../utils/speechReader';

// ===========================================================================
// 5. Focus Mode / Immersive Reader Overlay (Scroll · 2-Page Book · Single Page + Themes + Line Focus + TTS)
// ===========================================================================
type ReaderTheme = 'paper' | 'sepia' | 'sage' | 'dark';
type ReaderLayout = 'scroll' | 'book' | 'single';

function splitHtmlIntoReaderPages(rawHtml: string, charsPerPage = 1650): string[] {
  const safe = sanitizeDocumentHtml(rawHtml || '');
  if (typeof window === 'undefined' || !safe.trim()) {
    return [safe || '<p><em>Tài liệu chưa có nội dung.</em></p>'];
  }
  const doc = new DOMParser().parseFromString(`<div>${safe}</div>`, 'text/html');
  const root = doc.body.firstElementChild;
  if (!root) return [safe];

  const pages: string[] = [];
  let bucket: string[] = [];
  let bucketChars = 0;

  const flush = () => {
    const joined = bucket.join('').trim();
    if (joined) pages.push(joined);
    bucket = [];
    bucketChars = 0;
  };

  Array.from(root.childNodes).forEach((node) => {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      if (el.classList.contains('word-page-break') || el.classList.contains('word-section-break')) {
        flush();
        return;
      }
      const textLen = (el.textContent || '').trim().length;
      const weight = el.tagName === 'TABLE' ? Math.max(textLen, 450) : Math.max(textLen, 40);
      if (bucket.length > 0 && bucketChars + weight > charsPerPage) {
        flush();
      }
      bucket.push(el.outerHTML);
      bucketChars += weight;
    } else if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
      const txt = node.textContent.trim();
      bucket.push(`<p>${txt}</p>`);
      bucketChars += txt.length;
    }
  });
  flush();
  return pages.length > 0 ? pages : ['<p><em>Tài liệu chưa có nội dung.</em></p>'];
}

export const ImmersiveReaderOverlay: React.FC<{
  title: string;
  html: string;
  lang: AppLanguage;
  onClose: () => void;
}> = ({ title, html, lang, onClose }) => {
  const [theme, setTheme] = useState<ReaderTheme>('paper');
  const [layout, setLayout] = useState<ReaderLayout>('scroll');
  const [fontSize, setFontSize] = useState(17);
  const [colWidth, setColWidth] = useState<'narrow' | 'standard' | 'wide'>('standard');
  const [wideSpacing, setWideSpacing] = useState(false);
  const [rulerLines, setRulerLines] = useState<0 | 1 | 3>(0);
  const [rulerY, setRulerY] = useState(300);
  const [showToc, setShowToc] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [speechLoading, setSpeechLoading] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1);
  const [speechLangMode, setSpeechLangMode] = useState<SpeechLangMode>('auto');
  const [studioVoice, setStudioVoice] = useState<StudioVoiceId>('Kore');
  const [studioStyle, setStudioStyle] = useState<StudioStyleId>('studio_anchor');
  const [activeSpeechLang, setActiveSpeechLang] = useState<SpeechLangCode>('vi-VN');
  const [activeVoiceLabel, setActiveVoiceLabel] = useState('');
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [savedBlockIdx, setSavedBlockIdx] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(`vinaoffice_readpos_${title}`);
      return saved ? Math.max(0, Number(saved) || 0) : 0;
    } catch {
      return 0;
    }
  });
  const [downloadingMp3, setDownloadingMp3] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [pageIdx, setPageIdx] = useState(0);
  const [headerHeight, setHeaderHeight] = useState(56);

  const headerRef = useRef<HTMLDivElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const speechPlayerRef = useRef<SmartSpeechPlayer | null>(null);
  if (!speechPlayerRef.current) {
    speechPlayerRef.current = new SmartSpeechPlayer();
  }

  const sanitizedHtml = useMemo(() => {
    const clean = sanitizeDocumentHtml(html || '');
    return clean.trim() ? clean : '<p style="opacity:0.65;font-style:italic;">Tài liệu hiện đang trống. Quay lại trình soạn thảo để nhập nội dung.</p>';
  }, [html]);

  const { plainText, speechText, speechBlocks, detectedDocLang, wordCount, readMinutes, headings, anchoredHtml } = useMemo(() => {
    if (typeof window === 'undefined') {
      return {
        plainText: '',
        speechText: '',
        speechBlocks: [] as { blockIndex: number; text: string }[],
        detectedDocLang: 'vi-VN' as SpeechLangCode,
        wordCount: 0,
        readMinutes: 1,
        headings: [] as { id: string; text: string; level: number }[],
        anchoredHtml: sanitizedHtml,
      };
    }
    const parsed = new DOMParser().parseFromString(sanitizedHtml, 'text/html');
    const txt = (parsed.body.textContent || '').replace(/\s+/g, ' ').trim();
    const blockList: { blockIndex: number; text: string }[] = [];
    Array.from(parsed.body.children).forEach((el) => {
      // Skip pure decorative SVG/image figures without meaningful prose
      const tag = el.tagName.toUpperCase();
      if (tag === 'FIGURE') return;
      const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (t) {
        const idx = blockList.length;
        el.setAttribute('data-reader-block', String(idx));
        blockList.push({ blockIndex: idx, text: t });
      }
    });
    const structuredSpeech = blockList.length > 0 ? blockList.map((b) => b.text).join('\n') : txt;
    const detected = detectSpeechLanguage(structuredSpeech, lang === 'en' ? 'en-US' : 'vi-VN');
    const words = txt ? txt.split(/\s+/).filter(Boolean).length : 0;
    const hList: { id: string; text: string; level: number }[] = [];
    parsed.body.querySelectorAll('h1, h2, h3').forEach((el, idx) => {
      const t = (el.textContent || '').trim();
      if (t) {
        el.setAttribute('data-reader-heading', `reader-h-${idx}`);
        hList.push({
          id: `reader-h-${idx}`,
          text: t,
          level: Number(el.tagName.replace('H', '')) || 1,
        });
      }
    });
    return {
      plainText: txt,
      speechText: structuredSpeech,
      speechBlocks: blockList,
      detectedDocLang: detected,
      wordCount: words,
      readMinutes: Math.max(1, Math.ceil(words / 220)),
      headings: hList,
      anchoredHtml: parsed.body.innerHTML,
    };
  }, [sanitizedHtml, lang]);

  const readerPages = useMemo(
    () => splitHtmlIntoReaderPages(sanitizedHtml, layout === 'book' ? 1450 : 1850),
    [sanitizedHtml, layout]
  );

  const pageStep = layout === 'book' ? 2 : 1;
  const safePageIdx = Math.min(pageIdx, Math.max(0, readerPages.length - 1));

  useEffect(() => {
    const updateH = () => {
      if (headerRef.current) setHeaderHeight(headerRef.current.offsetHeight);
    };
    updateH();
    window.addEventListener('resize', updateH);
    return () => window.removeEventListener('resize', updateH);
  }, []);

  // Stop speech playback cleanly on unmount
  useEffect(() => {
    return () => {
      speechPlayerRef.current?.stop();
    };
  }, []);

  // Update playback rate dynamically while reading
  useEffect(() => {
    speechPlayerRef.current?.setRate(speechRate);
  }, [speechRate]);

  // Keyboard shortcuts: Escape closes, Left/Right flips pages in Book / Single mode
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        speechPlayerRef.current?.stop();
        onClose();
      } else if (layout !== 'scroll' && e.key === 'ArrowRight') {
        setPageIdx((p) => Math.min(Math.max(0, readerPages.length - 1), p + pageStep));
      } else if (layout !== 'scroll' && e.key === 'ArrowLeft') {
        setPageIdx((p) => Math.max(0, p - pageStep));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, layout, readerPages.length, pageStep]);

  const themeStyle = {
    paper: {
      shell: 'bg-[#f1f5f9] text-slate-900',
      paper: 'bg-white text-slate-900 border-slate-200/90 shadow-lg',
      bar: 'bg-white/95 text-slate-800 border-slate-200',
      select: 'bg-white text-slate-800 border-slate-300',
      muted: 'text-slate-500',
    },
    sepia: {
      shell: 'bg-[#ebe1ce] text-[#3b2e1e]',
      paper: 'bg-[#faf4e8] text-[#3b2e1e] border-[#dfd1b8] shadow-lg',
      bar: 'bg-[#f4ebd9] text-[#3b2e1e] border-[#dfd1b8]',
      select: 'bg-[#faf4e8] text-[#3b2e1e] border-[#cdb999]',
      muted: 'text-[#745d42]',
    },
    sage: {
      shell: 'bg-[#dcebe1] text-[#1b3326]',
      paper: 'bg-[#eef7f1] text-[#1b3326] border-[#c4decb] shadow-lg',
      bar: 'bg-[#e4f2e8] text-[#1b3326] border-[#c4decb]',
      select: 'bg-[#eef7f1] text-[#1b3326] border-[#a8ccb4]',
      muted: 'text-[#426652]',
    },
    dark: {
      shell: 'bg-[#090f1d] text-slate-100',
      paper: 'bg-[#111c32] text-slate-100 border-slate-700/80 shadow-2xl',
      bar: 'bg-[#0f172a] text-slate-100 border-slate-800',
      select: 'bg-slate-800 text-slate-100 border-slate-700',
      muted: 'text-slate-400',
    },
  }[theme];

  const widthClass = {
    narrow: 'max-w-2xl',
    standard: 'max-w-4xl',
    wide: 'max-w-6xl',
  }[colWidth];

  // Follow-along highlight & smooth auto-scroll on the active spoken paragraph
  useEffect(() => {
    const container = scrollAreaRef.current;
    if (!container) return;
    container.querySelectorAll('[data-reader-block]').forEach((node) => {
      const el = node as HTMLElement;
      const idx = Number(el.getAttribute('data-reader-block'));
      if (speaking && activeBlockIdx !== null && idx === activeBlockIdx) {
        el.style.backgroundColor = theme === 'dark' ? 'rgba(59,130,246,0.22)' : 'rgba(219,234,254,0.75)';
        el.style.borderRadius = '8px';
        el.style.padding = '4px 8px';
        el.style.transition = 'background-color 180ms ease';
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else {
        el.style.backgroundColor = '';
        el.style.padding = '';
      }
    });
  }, [activeBlockIdx, speaking, theme]);

  const startReadingFrom = (
    blockIdx: number,
    overrides?: { voice?: StudioVoiceId; style?: StudioStyleId; langMode?: SpeechLangMode }
  ) => {
    const textToRead = (speechText || plainText).trim();
    if (!textToRead) return;
    const nextVoice = overrides?.voice ?? studioVoice;
    const nextStyle = overrides?.style ?? studioStyle;
    const nextLangMode = overrides?.langMode ?? speechLangMode;
    const safeStart = Math.max(0, Math.min(Math.max(0, speechBlocks.length - 1), blockIdx));
    setSpeaking(true);
    setActiveBlockIdx(safeStart);
    setActiveSpeechLang(nextLangMode === 'auto' ? detectedDocLang : nextLangMode);
    void speechPlayerRef.current?.start(textToRead, {
      langMode: nextLangMode,
      fallbackLang: detectedDocLang,
      rate: speechRate,
      voiceId: nextVoice,
      studioStyle: nextStyle,
      blocks: speechBlocks,
      startFromBlockIndex: safeStart,
      onStatus: (st) => {
        setSpeaking(st.speaking);
        setSpeechLoading(st.loading);
        setActiveSpeechLang(st.activeLang);
        setActiveVoiceLabel(st.voiceLabel);
        if (typeof st.blockIndex === 'number') {
          setActiveBlockIdx(st.blockIndex);
          setSavedBlockIdx(st.blockIndex);
          try {
            localStorage.setItem(`vinaoffice_readpos_${title}`, String(st.blockIndex));
          } catch {
            // ignore
          }
        } else if (!st.speaking) {
          setActiveBlockIdx(null);
        }
      },
    });
  };

  const toggleReadAloud = () => {
    if (speaking) {
      speechPlayerRef.current?.stop();
      setSpeaking(false);
      setSpeechLoading(false);
      return;
    }
    startReadingFrom(savedBlockIdx > 0 && savedBlockIdx < speechBlocks.length ? savedBlockIdx : 0);
  };

  const handleDownloadMp3 = async () => {
    const textToRead = (speechText || plainText).trim();
    if (!textToRead || downloadingMp3) return;
    setDownloadingMp3(true);
    try {
      const slug = title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 36) || 'vinaoffice';
      await downloadSpeechAudioMp3(textToRead, speechLangMode, studioVoice, `${slug}.mp3`);
    } finally {
      setDownloadingMp3(false);
    }
  };

  const jumpToHeading = (headingId: string) => {
    setLayout('scroll');
    setTimeout(() => {
      const target = scrollAreaRef.current?.querySelector(`[data-reader-heading="${headingId}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 30);
  };

  const bandHeight = rulerLines === 1 ? fontSize * 2.2 : fontSize * 5.2;
  const effectiveRulerTop = Math.max(0, rulerY - headerHeight - bandHeight / 2);

  return (
    <div
      className={`fixed inset-0 z-[95] flex flex-col ${themeStyle.shell} transition-colors`}
      onMouseMove={(e) => {
        if (rulerLines > 0) setRulerY(e.clientY);
      }}
    >
      {/* Scoped Reader Typography & Theme Safety CSS */}
      <style>{`
        .immersive-reader-content {
          font-size: ${fontSize}px !important;
          line-height: ${wideSpacing ? 2.05 : 1.72} !important;
          letter-spacing: ${wideSpacing ? '0.04em' : 'normal'} !important;
          word-spacing: ${wideSpacing ? '0.14em' : 'normal'} !important;
        }
        .immersive-reader-content p,
        .immersive-reader-content li,
        .immersive-reader-content td,
        .immersive-reader-content th,
        .immersive-reader-content blockquote,
        .immersive-reader-content span {
          font-size: inherit;
          line-height: inherit;
        }
        .immersive-reader-content img {
          max-width: 100%;
          height: auto;
          border-radius: 6px;
        }
        .immersive-reader-content table {
          width: 100% !important;
          border-collapse: collapse;
        }
        .immersive-reader-content .word-page-break,
        .immersive-reader-content .word-section-break {
          height: 1px !important;
          margin: 28px 0 !important;
          border: none !important;
          border-top: 1px dashed rgba(148, 163, 184, 0.55) !important;
          background: transparent !important;
          box-shadow: none !important;
        }
        .immersive-reader-content .word-page-break::before,
        .immersive-reader-content .word-section-break::before {
          display: none !important;
          content: none !important;
        }
        ${
          theme === 'dark'
            ? `
          .immersive-reader-content,
          .immersive-reader-content p,
          .immersive-reader-content div,
          .immersive-reader-content span,
          .immersive-reader-content li,
          .immersive-reader-content h1,
          .immersive-reader-content h2,
          .immersive-reader-content h3,
          .immersive-reader-content h4,
          .immersive-reader-content td,
          .immersive-reader-content th,
          .immersive-reader-content strong,
          .immersive-reader-content em {
            color: #e2e8f0 !important;
            background-color: transparent !important;
            border-color: #334155 !important;
          }
          .immersive-reader-content th {
            background-color: rgba(51, 65, 85, 0.45) !important;
          }
          .immersive-reader-content a {
            color: #60a5fa !important;
          }
        `
            : theme === 'sepia'
            ? `
          .immersive-reader-content,
          .immersive-reader-content p,
          .immersive-reader-content li,
          .immersive-reader-content span {
            color: #3b2e1e !important;
          }
        `
            : theme === 'sage'
            ? `
          .immersive-reader-content,
          .immersive-reader-content p,
          .immersive-reader-content li,
          .immersive-reader-content span {
            color: #1b3326 !important;
          }
        `
            : ''
        }
      `}</style>

      {/* Top Reader Controls Bar */}
      <div
        ref={headerRef}
        className={`relative z-30 px-4 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${themeStyle.bar}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <BookOpen className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="font-bold text-sm truncate max-w-[200px] sm:max-w-xs">{title}</span>
          <span className={`hidden md:inline text-[11px] font-medium ${themeStyle.muted}`}>
            · {wordCount.toLocaleString('vi-VN')} từ · ~{readMinutes} phút đọc
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          {/* Layout Mode Switcher */}
          <div className="flex items-center rounded-lg border border-black/15 dark:border-white/15 overflow-hidden">
            {(
              [
                { id: 'scroll', label: 'Cuộn trang' },
                { id: 'book', label: 'Sách 2 trang' },
                { id: 'single', label: 'Từng trang' },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setLayout(m.id);
                  setPageIdx(0);
                }}
                className={`px-2 py-1 text-[11px] font-semibold transition-colors ${
                  layout === m.id ? 'bg-blue-600 text-white' : 'hover:bg-black/5 dark:hover:bg-white/10'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* TOC Drawer Toggle */}
          {headings.length > 0 && (
            <button
              type="button"
              onClick={() => setShowToc((v) => !v)}
              className={`flex items-center gap-1 px-2 py-1 rounded-md border text-[11px] font-semibold ${
                showToc ? 'bg-blue-600 text-white border-blue-600' : 'border-black/15 dark:border-white/15'
              }`}
              title="Mục lục tài liệu"
            >
              <ListTree className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Mục lục</span>
            </button>
          )}

          {/* Paper Themes */}
          <div className="flex items-center gap-1 px-1">
            {(
              [
                { id: 'paper', label: 'Trắng', dot: '#ffffff' },
                { id: 'sepia', label: 'Sepia', dot: '#f3e5c7' },
                { id: 'sage', label: 'Xanh dịu', dot: '#d8eedf' },
                { id: 'dark', label: 'Tối', dot: '#0f172a' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTheme(t.id)}
                title={`Nền ${t.label}`}
                className={`flex items-center gap-1 px-1.5 py-1 rounded-md border text-[11px] ${
                  theme === t.id
                    ? 'border-blue-600 ring-1 ring-blue-600 font-semibold'
                    : 'border-black/15 dark:border-white/15'
                }`}
              >
                <span className="w-3 h-3 rounded-full border border-black/25 shrink-0" style={{ backgroundColor: t.dot }} />
                <span className="hidden lg:inline">{t.label}</span>
              </button>
            ))}
          </div>

          {/* Font Size Controls */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(13, s - 2))}
              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 font-bold hover:bg-black/5"
              title="Thu nhỏ cỡ chữ"
            >
              A−
            </button>
            <span className="font-mono text-[11px] w-9 text-center tabular-nums">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(30, s + 2))}
              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 font-bold hover:bg-black/5"
              title="Phóng to cỡ chữ"
            >
              A+
            </button>
          </div>

          {/* Column Width (Scroll mode) */}
          {layout === 'scroll' && (
            <select
              value={colWidth}
              onChange={(e) => setColWidth(e.target.value as 'narrow' | 'standard' | 'wide')}
              className={`px-2 py-1 rounded border text-[11px] ${themeStyle.select}`}
              title="Độ rộng khung đọc"
            >
              <option value="narrow">Cột hẹp</option>
              <option value="standard">Cột chuẩn</option>
              <option value="wide">Cột rộng</option>
            </select>
          )}

          {/* Spacing & Line Focus Ruler */}
          <button
            type="button"
            onClick={() => setWideSpacing((v) => !v)}
            className={`px-2 py-1 rounded border text-[11px] font-medium ${
              wideSpacing ? 'bg-blue-600 text-white border-blue-600' : 'border-black/15 dark:border-white/15'
            }`}
          >
            Giãn dòng
          </button>

          <select
            value={rulerLines}
            onChange={(e) => setRulerLines(Number(e.target.value) as 0 | 1 | 3)}
            className={`px-2 py-1 rounded border text-[11px] ${themeStyle.select}`}
            title="Thước tập trung dòng đọc"
          >
            <option value={0}>Thước đọc: Tắt</option>
            <option value={1}>Tập trung 1 dòng</option>
            <option value={3}>Tập trung 3 dòng</option>
          </select>

          {/* Read Aloud (Auto-Detect Language + Matching Voice) */}
          <button
            type="button"
            onClick={toggleReadAloud}
            className={`flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-semibold whitespace-nowrap ${
              speaking ? 'bg-rose-600 text-white border-rose-600' : 'border-black/15 dark:border-white/15'
            }`}
            title={
              speaking && activeVoiceLabel
                ? `Đang đọc (${getSpeechLangMeta(activeSpeechLang).labelVi} · ${activeVoiceLabel})`
                : `Đọc to tự động nhận diện ngôn ngữ (${getSpeechLangMeta(detectedDocLang).labelVi})`
            }
          >
            {speechLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : speaking ? (
              <VolumeX className="w-3.5 h-3.5" />
            ) : (
              <Volume2 className="w-3.5 h-3.5" />
            )}
            <span>
              {speechLoading
                ? 'Đang chuẩn bị...'
                : speaking
                ? `Dừng · ${getSpeechLangMeta(activeSpeechLang).shortLabel}`
                : 'Đọc to'}
            </span>
          </button>

          <select
            value={studioVoice}
            onChange={(e) => {
              const nextVoice = e.target.value as StudioVoiceId;
              setStudioVoice(nextVoice);
              startReadingFrom(activeBlockIdx ?? savedBlockIdx ?? 0, { voice: nextVoice });
            }}
            className={`px-1.5 py-1 rounded border text-[11px] max-w-[165px] ${themeStyle.select}`}
            title="Chọn giọng đọc Studio AI (Kore, Zephyr, Puck, Charon, Fenrir) hoặc giọng thiết bị"
          >
            {STUDIO_VOICE_OPTIONS.map((v) => (
              <option key={v.id} value={v.id}>
                {lang === 'vi' ? v.labelVi : v.labelEn}
              </option>
            ))}
          </select>

          {studioVoice !== 'device' && (
            <select
              value={studioStyle}
              onChange={(e) => {
                const nextStyle = e.target.value as StudioStyleId;
                setStudioStyle(nextStyle);
                startReadingFrom(activeBlockIdx ?? savedBlockIdx ?? 0, { style: nextStyle });
              }}
              className={`px-1.5 py-1 rounded border text-[11px] max-w-[145px] ${themeStyle.select}`}
              title="Phong cách đọc Studio"
            >
              {STUDIO_STYLE_OPTIONS.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'vi' ? s.labelVi : s.labelEn}
                </option>
              ))}
            </select>
          )}

          <select
            value={speechLangMode}
            onChange={(e) => {
              const nextMode = e.target.value as SpeechLangMode;
              setSpeechLangMode(nextMode);
              startReadingFrom(activeBlockIdx ?? savedBlockIdx ?? 0, { langMode: nextMode });
            }}
            className={`px-1.5 py-1 rounded border text-[11px] max-w-[155px] ${themeStyle.select}`}
            title="Ngôn ngữ giọng đọc (mặc định tự phát hiện ngôn ngữ từng đoạn văn)"
          >
            <option value="auto">
              {`Tự động (${getSpeechLangMeta(detectedDocLang).labelVi})`}
            </option>
            {SUPPORTED_SPEECH_LANGS.map((l) => (
              <option key={l.code} value={l.code}>
                {l.labelVi}
              </option>
            ))}
          </select>

          <select
            value={speechRate}
            onChange={(e) => setSpeechRate(Number(e.target.value))}
            className={`px-1.5 py-1 rounded border text-[11px] ${themeStyle.select}`}
            title="Tốc độ đọc to"
          >
            <option value={0.85}>0.85x</option>
            <option value={1}>1.0x</option>
            <option value={1.25}>1.25x</option>
            <option value={1.5}>1.5x</option>
            <option value={1.75}>1.75x</option>
            <option value={2}>2.0x</option>
            <option value={2.5}>2.5x</option>
            <option value={3}>3.0x</option>
          </select>

          {speechBlocks.length > 1 && (
            <div className="flex items-center rounded border border-black/15 dark:border-white/15 overflow-hidden">
              <button
                type="button"
                onClick={() => startReadingFrom(Math.max(0, (activeBlockIdx ?? savedBlockIdx) - 1))}
                className="px-1.5 py-1 hover:bg-black/5 dark:hover:bg-white/10"
                title="Lùi 1 đoạn"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => startReadingFrom(Math.min(speechBlocks.length - 1, (activeBlockIdx ?? savedBlockIdx) + 1))}
                className="px-1.5 py-1 border-l border-black/15 dark:border-white/15 hover:bg-black/5 dark:hover:bg-white/10"
                title="Qua đoạn tiếp"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {savedBlockIdx > 0 && !speaking && savedBlockIdx < speechBlocks.length && (
            <button
              type="button"
              onClick={() => {
                setSavedBlockIdx(0);
                try {
                  localStorage.removeItem(`vinaoffice_readpos_${title}`);
                } catch {
                  // ignore
                }
                startReadingFrom(0);
              }}
              className="px-2 py-1 rounded border border-black/15 dark:border-white/15 text-[11px] font-medium hover:bg-black/5 whitespace-nowrap"
              title="Đọc lại từ đầu (đang lưu vị trí đoạn trước)"
            >
              Từ đầu
            </button>
          )}

          <button
            type="button"
            disabled={downloadingMp3}
            onClick={handleDownloadMp3}
            className="flex items-center gap-1 px-2 py-1 rounded border border-black/15 dark:border-white/15 text-[11px] font-medium hover:bg-black/5 whitespace-nowrap disabled:opacity-50"
            title="Tải file âm thanh MP3 nghe offline"
          >
            {downloadingMp3 ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">MP3</span>
          </button>

          <button
            type="button"
            onClick={() => {
              speechPlayerRef.current?.stop();
              onClose();
            }}
            className="flex items-center gap-1 px-3 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold"
            title="Thoát Chế độ Đọc (Esc)"
          >
            <X className="w-3.5 h-3.5" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Reading Progress Indicator */}
      <div className="h-1 w-full bg-black/10 shrink-0 relative z-20">
        <div
          className="h-full bg-blue-600 transition-all duration-150"
          style={{
            width: `${
              layout === 'scroll'
                ? scrollProgress
                : Math.min(100, Math.round(((safePageIdx + pageStep) / Math.max(1, readerPages.length)) * 100))
            }%`,
          }}
        />
      </div>

      {/* Optional Line Focus Spotlight Mask (dynamically aligned below actual header) */}
      {rulerLines > 0 && (
        <div
          className="pointer-events-none fixed inset-x-0 bottom-0 z-20"
          style={{ top: headerHeight }}
        >
          <div
            className="absolute inset-x-0 top-0 bg-black/35 transition-[height] duration-75"
            style={{ height: effectiveRulerTop }}
          />
          <div
            className="absolute inset-x-0 border-y-2 border-blue-500/60"
            style={{ top: effectiveRulerTop, height: bandHeight }}
          />
          <div
            className="absolute inset-x-0 bottom-0 bg-black/35 transition-[top] duration-75"
            style={{ top: effectiveRulerTop + bandHeight }}
          />
        </div>
      )}

      {/* Main Reading Stage */}
      <div className="flex-1 min-h-0 flex overflow-hidden relative">
        {/* Optional TOC Sidebar */}
        {showToc && headings.length > 0 && (
          <aside className={`w-64 shrink-0 border-r overflow-y-auto p-4 space-y-1.5 z-10 ${themeStyle.bar}`}>
            <div className="text-xs font-bold uppercase tracking-wider opacity-70 mb-2">Mục lục tài liệu</div>
            {headings.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => jumpToHeading(h.id)}
                style={{ paddingLeft: `${(h.level - 1) * 12 + 8}px` }}
                className="w-full text-left py-1.5 pr-2 rounded-md text-xs hover:bg-blue-600/15 hover:text-blue-600 transition-colors truncate"
              >
                {h.text}
              </button>
            ))}
          </aside>
        )}

        {/* Content Viewport */}
        {layout === 'scroll' ? (
          <div
            ref={scrollAreaRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              const maxScroll = el.scrollHeight - el.clientHeight;
              setScrollProgress(maxScroll > 0 ? Math.round((el.scrollTop / maxScroll) * 100) : 100);
            }}
            className="flex-1 overflow-y-auto px-4 sm:px-8 py-8 sm:py-10"
          >
            <article className={`mx-auto ${widthClass} rounded-xl border p-8 sm:p-12 md:p-16 ${themeStyle.paper}`}>
              <div
                className="word-editor-canvas immersive-reader-content"
                dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(anchoredHtml) }}
              />
            </article>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 flex items-start justify-center">
              {layout === 'book' ? (
                <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
                  {[0, 1].map((offset) => {
                    const idx = safePageIdx + offset;
                    const content = readerPages[idx];
                    return (
                      <article
                        key={idx}
                        className={`rounded-xl border p-8 sm:p-10 min-h-[70vh] flex flex-col justify-between ${themeStyle.paper} ${
                          !content ? 'opacity-40' : ''
                        }`}
                      >
                        {content ? (
                          <div
                            className="word-editor-canvas immersive-reader-content flex-1"
                            dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(content) }}
                          />
                        ) : (
                          <div className="flex-1 flex items-center justify-center text-xs opacity-60 italic">
                            Hết tài liệu
                          </div>
                        )}
                        <div className={`pt-4 mt-6 border-t border-black/10 text-[11px] flex items-center justify-between ${themeStyle.muted}`}>
                          <span className="truncate max-w-[65%]">{title}</span>
                          <span className="font-mono">
                            Trang {idx + 1} / {readerPages.length}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <article className={`w-full max-w-3xl rounded-xl border p-8 sm:p-12 min-h-[72vh] flex flex-col justify-between ${themeStyle.paper}`}>
                  <div
                    className="word-editor-canvas immersive-reader-content flex-1"
                    dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(readerPages[safePageIdx] || '') }}
                  />
                  <div className={`pt-4 mt-6 border-t border-black/10 text-[11px] flex items-center justify-between ${themeStyle.muted}`}>
                    <span className="truncate max-w-[65%]">{title}</span>
                    <span className="font-mono">
                      Trang {safePageIdx + 1} / {readerPages.length}
                    </span>
                  </div>
                </article>
              )}
            </div>

            {/* Book / Single Page Navigation Footer */}
            <div className={`px-6 py-2.5 border-t flex items-center justify-center gap-4 text-xs shrink-0 ${themeStyle.bar}`}>
              <button
                type="button"
                disabled={safePageIdx <= 0}
                onClick={() => setPageIdx((p) => Math.max(0, p - pageStep))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-semibold disabled:opacity-35 hover:bg-blue-600/10"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Trang trước</span>
              </button>
              <span className="font-mono text-xs tabular-nums flex items-center gap-1.5">
                <Columns2 className="w-3.5 h-3.5 text-blue-600" />
                {layout === 'book'
                  ? `Trang ${safePageIdx + 1}–${Math.min(readerPages.length, safePageIdx + 2)} / ${readerPages.length}`
                  : `Trang ${safePageIdx + 1} / ${readerPages.length}`}
              </span>
              <button
                type="button"
                disabled={safePageIdx + pageStep >= readerPages.length}
                onClick={() => setPageIdx((p) => Math.min(Math.max(0, readerPages.length - 1), p + pageStep))}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-black/15 dark:border-white/15 font-semibold disabled:opacity-35 hover:bg-blue-600/10"
              >
                <span>Trang sau</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ===========================================================================
// 11. Version History Modal (Snapshots + Preview + 1-Click Restore)
// ===========================================================================
export const VersionHistoryModal: React.FC<{
  lang: AppLanguage;
  currentHtml: string;
  localVersions: WordVersionSnapshot[];
  cloudVersions?: DocumentVersion[];
  onCaptureSnapshot: (label: string) => void;
  onRestoreHtml: (html: string, label: string) => void;
  onClose: () => void;
}> = ({ lang, currentHtml, localVersions, cloudVersions = [], onCaptureSnapshot, onRestoreHtml, onClose }) => {
  const [label, setLabel] = useState('');
  const allItems = useMemo(() => {
    const merged: WordVersionSnapshot[] = [...localVersions];
    for (const cv of cloudVersions) {
      const p = cv.payload as { html?: string };
      if (typeof p?.html === 'string' && !merged.some((m) => m.id === cv.id)) {
        const words = p.html.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length;
        merged.push({
          id: cv.id,
          label: `${cv.label} (Cloud)`,
          html: p.html,
          wordCount: words,
          timestamp: cv.createdAt,
        });
      }
    }
    return merged.sort((a, b) => b.timestamp - a.timestamp);
  }, [localVersions, cloudVersions]);

  const [selectedId, setSelectedId] = useState<string>(allItems[0]?.id || '');
  const selected = allItems.find((v) => v.id === selectedId) || allItems[0];

  const currentWords = useMemo(
    () => currentHtml.replace(/<[^>]+>/g, ' ').trim().split(/\s+/).filter(Boolean).length,
    [currentHtml]
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl h-[82vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <History className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Lịch sử Phiên bản Tài liệu (Version History)' : 'Document Version History'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex flex-wrap items-center gap-2 shrink-0 text-xs">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Đặt tên mốc lưu (VD: Bản trình Sếp lần 1)..."
            className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
          />
          <button
            type="button"
            onClick={() => {
              onCaptureSnapshot(label.trim() || `Bản lưu lúc ${new Date().toLocaleTimeString('vi-VN')}`);
              setLabel('');
            }}
            className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Chụp mốc Phiên bản ngay ({currentWords} từ)</span>
          </button>
        </div>

        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          <div className="w-full md:w-72 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-3 space-y-2 shrink-0">
            {allItems.length === 0 ? (
              <div className="text-xs text-slate-400 text-center py-8">
                Chưa có mốc phiên bản nào. Hãy bấm <strong>Chụp mốc Phiên bản ngay</strong> hoặc nhấn Ctrl+S để lưu tự động.
              </div>
            ) : (
              allItems.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedId(v.id)}
                  className={`w-full text-left p-2.5 rounded-lg border text-xs transition-colors ${
                    selected?.id === v.id
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="font-semibold text-slate-900 dark:text-white truncate">{v.label}</div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1">
                    <span className="flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {new Date(v.timestamp).toLocaleString('vi-VN')}
                    </span>
                    <span className="font-mono">{v.wordCount} từ</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden bg-slate-100/60 dark:bg-slate-950">
            {selected ? (
              <>
                <div className="px-4 py-2.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs shrink-0">
                  <div>
                    <span className="font-bold">{selected.label}</span>
                    <span className="text-slate-500 ml-2">
                      ({selected.wordCount} từ · chênh {selected.wordCount - currentWords >= 0 ? '+' : ''}
                      {selected.wordCount - currentWords} từ so với bản hiện tại)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onRestoreHtml(selected.html, selected.label);
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Khôi phục bản này</span>
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-6">
                  <div
                    className="word-editor-canvas bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 p-8 rounded-lg shadow-sm border border-slate-200 dark:border-slate-800 max-w-3xl mx-auto"
                    dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(selected.html) }}
                  />
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-xs text-slate-400">
                Chọn một phiên bản bên trái để xem trước và khôi phục.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 13. 3-in-1 Word 365 Navigation Pane (Headings Reorder · Page Thumbnails · Search)
// ===========================================================================
export const Word365NavigationPane: React.FC<{
  lang: AppLanguage;
  html: string;
  outline: { text: string; tag: string; idx: number }[];
  onJumpToHeading: (idx: number) => void;
  onMoveHeadingSection: (idx: number, direction: 'up' | 'down') => void;
  onJumpToTextMatch: (snippet: string) => void;
  onScrollToPercent: (pct: number) => void;
  onClose: () => void;
}> = ({
  lang,
  html,
  outline,
  onJumpToHeading,
  onMoveHeadingSection,
  onJumpToTextMatch,
  onScrollToPercent,
  onClose,
}) => {
  const [navTab, setNavTab] = useState<'headings' | 'pages' | 'results'>('headings');
  const [searchQ, setSearchQ] = useState('');

  const pageChunks = useMemo(() => {
    const raw = (html || '').split(/<div[^>]*word-(?:page|section)-break[^>]*>[\s\S]*?<\/div>/i);
    if (raw.length > 1) return raw;
    // Estimate visual pages by character length (~1800 chars/page)
    const plain = (html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const count = Math.max(1, Math.min(12, Math.ceil(plain.length / 1800)));
    return Array.from({ length: count }, (_, i) => plain.slice(i * 1800, (i + 1) * 1800));
  }, [html]);

  const searchMatches = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q || typeof window === 'undefined') return [];
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    const hits: string[] = [];
    doc.querySelectorAll('p, h1, h2, h3, li, td').forEach((el) => {
      const txt = el.textContent?.trim() || '';
      if (txt.toLowerCase().includes(q)) hits.push(txt.slice(0, 120));
    });
    return hits.slice(0, 30);
  }, [html, searchQ]);

  return (
    <aside className="hidden lg:flex w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex-col shrink-0">
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
          {lang === 'vi' ? 'Điều hướng VinaDoc Pro' : 'Navigation Pane'}
        </span>
        <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-700">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* 3-in-1 Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold">
        <button
          type="button"
          onClick={() => setNavTab('headings')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'headings' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <ListTree className="w-3 h-3" /> Đề mục
        </button>
        <button
          type="button"
          onClick={() => setNavTab('pages')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'pages' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <LayoutGrid className="w-3 h-3" /> Trang
        </button>
        <button
          type="button"
          onClick={() => setNavTab('results')}
          className={`py-2 flex items-center justify-center gap-1 border-b-2 ${
            navTab === 'results' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500'
          }`}
        >
          <Search className="w-3 h-3" /> Tìm
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
        {navTab === 'headings' && (
          <>
            {outline.length === 0 ? (
              <p className="text-[11px] text-slate-400 p-2 leading-relaxed">
                Dùng Heading 1–3 để xem cây đề mục và sắp xếp nhanh thứ tự các chương.
              </p>
            ) : (
              outline.map((item, i) => (
                <div
                  key={`${item.idx}-${i}`}
                  className={`group flex items-center justify-between gap-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 pr-1 ${
                    item.tag === 'H1' ? 'font-semibold text-slate-900 dark:text-slate-100' : item.tag === 'H2' ? 'pl-2.5 text-slate-700 dark:text-slate-300' : 'pl-5 text-slate-500'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onJumpToHeading(item.idx)}
                    className="flex-1 text-left text-xs px-2 py-1.5 truncate"
                    title={item.text}
                  >
                    {item.text}
                  </button>
                  <div className="opacity-0 group-hover:opacity-100 flex items-center shrink-0">
                    <button
                      type="button"
                      disabled={i === 0}
                      onClick={() => onMoveHeadingSection(item.idx, 'up')}
                      className="p-0.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"
                      title="Đẩy mục này lên trên"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={i === outline.length - 1}
                      onClick={() => onMoveHeadingSection(item.idx, 'down')}
                      className="p-0.5 text-slate-400 hover:text-blue-600 disabled:opacity-30"
                      title="Đẩy mục này xuống dưới"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </>
        )}

        {navTab === 'pages' && (
          <div className="space-y-2.5">
            {pageChunks.map((chunk, i) => {
              const snippet = chunk.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onScrollToPercent(pageChunks.length <= 1 ? 0 : i / (pageChunks.length - 1))}
                  className="w-full text-left group"
                >
                  <div className="aspect-[210/270] w-full rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 overflow-hidden shadow-xs group-hover:border-blue-500 group-hover:ring-2 group-hover:ring-blue-500/20 transition-all">
                    <div className="text-[7px] leading-[1.45] text-slate-500 dark:text-slate-400 line-clamp-[16]">
                      {snippet || '(Trang trống)'}
                    </div>
                  </div>
                  <div className="text-[11px] text-center font-semibold text-slate-500 mt-1 group-hover:text-blue-600">
                    Trang {i + 1}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {navTab === 'results' && (
          <div className="space-y-2">
            <input
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Gõ từ khóa cần tìm..."
              className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
            />
            {searchQ.trim() && (
              <div className="text-[11px] text-slate-500">
                Tìm thấy <strong>{searchMatches.length}</strong> kết quả
              </div>
            )}
            <div className="space-y-1.5">
              {searchMatches.map((m, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => onJumpToTextMatch(m.slice(0, 35))}
                  className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-400 hover:bg-blue-50/50 text-[11px] text-slate-700 dark:text-slate-300 line-clamp-3"
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

// ===========================================================================
// 14. Word 365 AI Copilot Suite Modal (NĐ 30 · Contract Inline Audit · Executive Summary)
// ===========================================================================
export const Word365CopilotModal: React.FC<{
  title: string;
  html: string;
  lang: AppLanguage;
  onApplyNd30Html: (formattedHtml: string) => void;
  onInsertExecutiveSummary: (boxHtml: string) => void;
  onAddAiComments: (comments: WordInlineComment[]) => void;
  onClose: () => void;
}> = ({ title, html, lang, onApplyNd30Html, onInsertExecutiveSummary, onAddAiComments, onClose }) => {
  const [loadingMode, setLoadingMode] = useState<'nd30' | 'executive_summary' | 'contract_comments' | null>(null);
  const [error, setError] = useState('');
  const [resultMsg, setResultMsg] = useState('');

  const runCopilot = async (mode: 'nd30' | 'executive_summary' | 'contract_comments') => {
    setLoadingMode(mode);
    setError('');
    setResultMsg('');
    try {
      const data = localWordCopilot(mode, title, html, lang === 'en' ? 'en' : 'vi') as {
        html?: string;
        bullets?: string[];
        boxTitle?: string;
        headline?: string;
        overview?: string;
        annotations?: Array<{ quote: string; severity: string; comment: string }>;
      };

      if (mode === 'nd30' && data.html) {
        onApplyNd30Html(sanitizeDocumentHtml(data.html));
        setResultMsg(
          `Đã chuẩn hóa toàn bộ văn bản theo Nghị định 30/2020/NĐ-CP (kèm font Times New Roman & lề hành chính chuẩn)!`
        );
      } else if (mode === 'executive_summary') {
        const bullets = Array.isArray(data.bullets) ? data.bullets : [];
        const boxHtml = `<div class="word-exec-summary">
          <div style="font-size:12px;font-weight:800;color:#1d4ed8;text-transform:uppercase;letter-spacing:0.04em;margin-bottom:4px;">✨ ${String(data.boxTitle || 'TÓM TẮT ĐIỀU HÀNH (EXECUTIVE BRIEF)').replace(/</g, '&lt;')}</div>
          <p style="font-weight:700;margin:0 0 8px;">${String(data.headline || '').replace(/</g, '&lt;')}</p>
          <ul style="margin:0;padding-left:18px;">${bullets
            .map((b: string) => `<li style="margin-bottom:4px;">${String(b).replace(/</g, '&lt;')}</li>`)
            .join('')}</ul>
        </div><p></p>`;
        onInsertExecutiveSummary(boxHtml);
        setResultMsg('Đã chèn Hộp Tóm tắt Điều hành 5 điểm nổi bật ngay đầu trang tài liệu!');
      } else if (mode === 'contract_comments') {
        const anns = Array.isArray(data.annotations) ? data.annotations : [];
        const comments: WordInlineComment[] = anns.map(
          (a: { quote: string; severity: string; comment: string }, idx: number) => ({
            id: `ai_cmt_${Date.now()}_${idx}`,
            quote: a.quote || 'Điều khoản cần lưu ý',
            author: `AI Luật sư [${a.severity || 'Cảnh báo'}]`,
            text: a.comment || '',
            mentions: ['@PhápChế'],
            resolved: false,
            timestamp: Date.now() + idx,
            replies: [],
          })
        );
        onAddAiComments(comments);
        setResultMsg(
          `${data.overview || 'Hoàn tất rà soát.'} Đã gắn ${comments.length} bình luận cảnh báo pháp lý vào thanh Bình luận bên lề!`
        );
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối AI Copilot');
    } finally {
      setLoadingMode(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Sparkles className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trợ lý AI VinaDoc Chuyên sâu' : 'VinaDoc Specialized AI Assistant'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 gap-3">
            {/* 1. Executive Summary */}
            <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-blue-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4 text-blue-600" />
                  <span>AI Tóm tắt Điều hành (Executive Summary Box)</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Đọc toàn bộ tài liệu dài và tự chèn khung Tóm tắt 5 gạch đầu dòng cốt lõi ngay đầu trang 1.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('executive_summary')}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'executive_summary' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>Tóm tắt ngay</span>
              </button>
            </div>

            {/* 2. ND 30 Formatter */}
            <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/40 dark:bg-emerald-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <FileCheck2 className="w-4 h-4 text-emerald-600" />
                  <span>AI Chuẩn hóa Văn bản Hành chính (Nghị định 30/2020/NĐ-CP)</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Tự động chuyển nội dung hiện tại sang đúng thể thức Quốc hiệu, Tiêu ngữ, Số ký hiệu, Căn cứ, Nơi nhận, font Times New Roman & lề chuẩn 2–2–3–1.5cm.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('nd30')}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'nd30' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                <span>Chuẩn hóa NĐ 30</span>
              </button>
            </div>

            {/* 3. Contract Risk Inline Comments */}
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/40 dark:bg-amber-950/20 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Scale className="w-4 h-4 text-amber-600" />
                  <span>AI Rà soát Hợp đồng & Gắn Bình luận Cảnh báo bên lề</span>
                </div>
                <p className="text-slate-600 dark:text-slate-300 mt-1">
                  Quét điều khoản rủi ro, thiếu ngày hiệu lực, phạt vi phạm, bảo mật và tự động gắn bình luận @PhápChế ngay thanh bình luận bên phải.
                </p>
              </div>
              <button
                type="button"
                disabled={loadingMode !== null}
                onClick={() => runCopilot('contract_comments')}
                className="px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold shrink-0 flex items-center gap-1.5"
              >
                {loadingMode === 'contract_comments' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Scale className="w-3.5 h-3.5" />}
                <span>Gắn Bình luận AI</span>
              </button>
            </div>
          </div>

          {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 border border-red-200">{error}</div>}
          {resultMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-medium flex items-center justify-between gap-2">
              <span>✅ {resultMsg}</span>
              <button type="button" onClick={onClose} className="px-3 py-1 rounded bg-emerald-600 text-white font-semibold shrink-0">
                Xem kết quả
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
