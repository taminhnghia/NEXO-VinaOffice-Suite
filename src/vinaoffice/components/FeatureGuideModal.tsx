import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';
import { downloadBlob } from '../utils/officeIO';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';

interface FeatureGuideModalProps {
  lang: AppLanguage;
  onClose: () => void;
  onOpenInVinaDoc: (title: string, payload: WordPayload) => void;
}

interface ParsedSection {
  id: string;
  index: number;
  heading: string;
  bodyLines: string[];
}

type ContentBlock =
  | { kind: 'h3'; text: string }
  | { kind: 'quote'; text: string }
  | { kind: 'list'; ordered: boolean; items: Array<{ prefix: string; text: string }> }
  | { kind: 'table'; headers: string[]; rows: string[][] }
  | { kind: 'paragraph'; text: string };

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeRegExp(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderInlineMarkdown(line: string, highlightQuery = ''): string {
  // Preserve explicit <br> / <br/> inside markdown table cells safely
  const BR_TOKEN = '__VB_BR_TOKEN__';
  const withToken = line.replace(/<br\s*\/?>/gi, BR_TOKEN);
  let html = escapeHtml(withToken)
    .replace(
      /`([^`]+)`/g,
      '<code class="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11.5px] text-slate-800 dark:text-slate-100 border border-slate-200/70 dark:border-slate-700/70">$1</code>'
    )
    .replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-slate-900 dark:text-white">$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(new RegExp(BR_TOKEN, 'g'), '<br />');

  const q = highlightQuery.trim();
  if (q.length >= 2) {
    const re = new RegExp(`(${escapeRegExp(escapeHtml(q))})`, 'gi');
    // Highlight only outside HTML tags
    html = html
      .split(/(<[^>]+>)/g)
      .map((part) =>
        part.startsWith('<')
          ? part
          : part.replace(
              re,
              '<mark class="bg-amber-200/80 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 rounded-xs px-0.5">$1</mark>'
            )
      )
      .join('');
  }
  return html;
}

function parseLinesToBlocks(lines: string[]): ContentBlock[] {
  const blocks: ContentBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed === '---') {
      i += 1;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      blocks.push({ kind: 'h3', text: trimmed.slice(4).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith('> ')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        quoteLines.push(lines[i].trim().slice(2).trim());
        i += 1;
      }
      blocks.push({ kind: 'quote', text: quoteLines.join(' ') });
      continue;
    }

    // Markdown table block
    if (trimmed.startsWith('|')) {
      const rawTableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rawTableLines.push(lines[i].trim());
        i += 1;
      }
      const parsedRows = rawTableLines
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) =>
          l
            .split('|')
            .slice(1, -1)
            .map((c) => c.trim())
        );
      if (parsedRows.length > 0) {
        blocks.push({
          kind: 'table',
          headers: parsedRows[0],
          rows: parsedRows.slice(1),
        });
      }
      continue;
    }

    // List block (unordered or ordered)
    if (/^[-*]\s+/.test(trimmed) || /^\d+\.\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const items: Array<{ prefix: string; text: string }> = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur) break;
        const isBullet = /^[-*]\s+/.test(cur);
        const isNumber = /^\d+\.\s+/.test(cur);
        if (!isBullet && !isNumber) break;
        const prefix = isNumber ? cur.match(/^\d+\./)?.[0] || '•' : '•';
        const text = cur.replace(/^([-*]|\d+\.)\s+/, '');
        items.push({ prefix, text });
        i += 1;
      }
      blocks.push({ kind: 'list', ordered, items });
      continue;
    }

    blocks.push({ kind: 'paragraph', text: trimmed });
    i += 1;
  }

  return blocks;
}

function markdownToPrintableHtml(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line || line === '---') {
      i += 1;
      continue;
    }
    if (line.startsWith('# ')) {
      out.push(`<h1>${renderInlineMarkdown(line.slice(2))}</h1>`);
      i += 1;
    } else if (line.startsWith('## ')) {
      const heading = line.slice(3).trim();
      if (heading.toUpperCase().includes('MỤC LỤC')) {
        i += 1;
        while (i < lines.length && !lines[i].startsWith('## ')) i += 1;
        continue;
      }
      out.push(`<h2>${renderInlineMarkdown(heading)}</h2>`);
      i += 1;
    } else if (line.startsWith('### ')) {
      out.push(`<h3>${renderInlineMarkdown(line.slice(4))}</h3>`);
      i += 1;
    } else if (line.startsWith('> ')) {
      out.push(`<blockquote>${renderInlineMarkdown(line.slice(2))}</blockquote>`);
      i += 1;
    } else if (line.startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i += 1;
      }
      const rows = tableLines
        .filter((l) => !/^\|[\s:|-]+\|$/.test(l))
        .map((l) =>
          l
            .split('|')
            .slice(1, -1)
            .map((c) => renderInlineMarkdown(c.trim()))
        );
      if (rows.length > 0) {
        const thead = `<thead><tr>${rows[0].map((c) => `<th>${c}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows
          .slice(1)
          .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
          .join('')}</tbody>`;
        out.push(`<table>${thead}${tbody}</table>`);
      }
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      const tag = /^\d+\.\s+/.test(line) ? 'ol' : 'ul';
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (!cur || (!/^[-*]\s+/.test(cur) && !/^\d+\.\s+/.test(cur))) break;
        items.push(`<li>${renderInlineMarkdown(cur.replace(/^([-*]|\d+\.)\s+/, ''))}</li>`);
        i += 1;
      }
      out.push(`<${tag}>${items.join('')}</${tag}>`);
    } else {
      out.push(`<p>${renderInlineMarkdown(line)}</p>`);
      i += 1;
    }
  }

  return out.join('\n');
}

export const FeatureGuideModal: React.FC<FeatureGuideModalProps> = ({
  lang,
  onClose,
  onOpenInVinaDoc,
}) => {
  const isVi = lang === 'vi';
  const [markdown, setMarkdown] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [query, setQuery] = useState<string>('');
  const [activeSecId, setActiveSecId] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const readerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/VINAOFFICE_AI_TINH_NANG_VA_HUONG_DAN_SU_DUNG.md')
      .then((res) => (res.ok ? res.text() : ''))
      .then((text) => {
        if (!active) return;
        setMarkdown(text);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const sections = useMemo<ParsedSection[]>(() => {
    if (!markdown) return [];
    const lines = markdown.split('\n');
    const result: ParsedSection[] = [];
    let current: ParsedSection | null = null;
    let idx = 0;

    for (const line of lines) {
      if (line.startsWith('## ')) {
        const heading = line.slice(3).trim();
        if (heading.toUpperCase().includes('MỤC LỤC')) {
          current = null;
          continue;
        }
        idx += 1;
        current = { id: `sec-${idx}`, index: idx, heading, bodyLines: [] };
        result.push(current);
      } else if (current) {
        current.bodyLines.push(line);
      }
    }
    return result;
  }, [markdown]);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sections;
    return sections.filter(
      (s) =>
        s.heading.toLowerCase().includes(q) ||
        s.bodyLines.some((l) => l.toLowerCase().includes(q))
    );
  }, [sections, query]);

  useEffect(() => {
    if (filteredSections.length > 0 && !filteredSections.some((s) => s.id === activeSecId)) {
      setActiveSecId(filteredSections[0].id);
    }
  }, [filteredSections, activeSecId]);

  const currentIdx = filteredSections.findIndex((s) => s.id === activeSecId);
  const resolvedIdx = currentIdx >= 0 ? currentIdx : 0;
  const currentSection = filteredSections[resolvedIdx] || null;
  const prevSection = resolvedIdx > 0 ? filteredSections[resolvedIdx - 1] : null;
  const nextSection =
    resolvedIdx >= 0 && resolvedIdx < filteredSections.length - 1
      ? filteredSections[resolvedIdx + 1]
      : null;

  const parsedBlocks = useMemo(
    () => (currentSection ? parseLinesToBlocks(currentSection.bodyLines) : []),
    [currentSection]
  );

  const selectSection = (id: string) => {
    setActiveSecId(id);
    if (readerRef.current) {
      readerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCopyMd = async () => {
    if (!markdown) return;
    try {
      await navigator.clipboard.writeText(markdown);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadMd = () => {
    if (!markdown) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, 'Cam_Nang_VinaOffice_AI_Tinh_Nang_Va_Huong_Dan_Su_Dung.md');
  };

  const handleOpenAsVinaDoc = () => {
    if (!markdown) return;
    const html = markdownToPrintableHtml(markdown);
    onOpenInVinaDoc(
      isVi
        ? 'Cẩm nang Tính năng & Hướng dẫn Sử dụng VinaOffice AI'
        : 'VinaOffice AI Features & Complete User Guide',
      {
        html,
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'normal',
        fontFamily: 'Times New Roman',
        zoom: 100,
      }
    );
    onClose();
  };

  const handlePrintGuide = () => {
    if (!markdown) return;
    const htmlBody = markdownToPrintableHtml(markdown);
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Cẩm nang VinaOffice AI</title><style>
        body { font-family: "Times New Roman", serif; color: #0f172a; line-height: 1.55; padding: 24px 32px; font-size: 12.5pt; }
        h1 { font-size: 17pt; color: #0f766e; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 6px; margin-bottom: 10px; }
        h2 { font-size: 13.5pt; color: #1e3a8a; margin-top: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
        h3 { font-size: 12.5pt; color: #0f172a; margin-top: 12px; }
        blockquote { margin: 8px 0; padding: 8px 12px; background: #f8fafc; border: 1px solid #e2e8f0; color: #334155; font-style: italic; }
        ul, ol { padding-left: 20px; margin: 6px 0; }
        li { margin-bottom: 4px; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 11pt; }
        th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
        th { background: #f1f5f9; font-weight: 700; }
        code { font-family: monospace; background: #f1f5f9; padding: 1px 4px; border-radius: 3px; font-size: 10.5pt; }
      </style></head><body>${htmlBody}</body></html>`);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => iframe.remove(), 1200);
      }, 250);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={
        isVi
          ? 'Cẩm nang Tính năng & Hướng dẫn Sử dụng VinaOffice AI'
          : 'VinaOffice AI Features & Complete User Guide'
      }
    >
      <div
        className="w-full max-w-6xl h-[88vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <header className="px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-400 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center shrink-0">
              <BookOpen className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate tracking-tight">
                {isVi
                  ? 'Cẩm nang Tính năng & Hướng dẫn Sử dụng VinaOffice AI'
                  : 'VinaOffice AI Features & Complete User Guide'}
              </h2>
              <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                <span>{isVi ? '4 Ứng dụng lõi' : '4 Core Apps'}</span>
                <span aria-hidden="true">·</span>
                <span>{isVi ? 'Bộ gõ NétViệt' : 'NétViệt IME'}</span>
                <span aria-hidden="true">·</span>
                <span>VinaBook &amp; VinaDrive</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {isVi ? '14 Chuyển đổi · 57 Tiện ích 0đ' : '14 Converters · 57 Free Utilities'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenAsVinaDoc}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Mở trong VinaDoc' : 'Open in VinaDoc'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleCopyMd()}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              title={isVi ? 'Sao chép toàn bộ nội dung Markdown' : 'Copy full Markdown'}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              )}
              <span className="hidden lg:inline">
                {copied ? (isVi ? 'Đã sao chép' : 'Copied') : isVi ? 'Sao chép' : 'Copy'}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span className="hidden sm:inline">{isVi ? 'Tải .MD' : 'Download .MD'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintGuide}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
              title={isVi ? 'In hoặc Lưu PDF' : 'Print or Save PDF'}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isVi ? 'In / PDF' : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 transition-colors shrink-0"
              aria-label={isVi ? 'Đóng' : 'Close'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body: Sidebar TOC + Main Reader */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Navigation & Instant Search */}
          <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 flex flex-col shrink-0 max-h-48 md:max-h-none">
            <div className="p-3 border-b border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    isVi ? 'Tìm NétViệt, VinaSlide, Story, QR...' : 'Search NétViệt, VinaSlide, Story, QR...'
                  }
                  className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 transition-colors"
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    aria-label={isVi ? 'Xóa tìm kiếm' : 'Clear search'}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 px-0.5 tabular-nums">
                <span>
                  {query.trim()
                    ? isVi
                      ? `Tìm thấy ${filteredSections.length} / ${sections.length} chương`
                      : `Matched ${filteredSections.length} / ${sections.length} chapters`
                    : isVi
                    ? `Mục lục (${sections.length} chương)`
                    : `Contents (${sections.length} chapters)`}
                </span>
                {currentSection && (
                  <span>
                    {resolvedIdx + 1}/{filteredSections.length}
                  </span>
                )}
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {filteredSections.map((sec) => {
                const active = currentSection?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => selectSection(sec.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-xs transition-colors ${
                      active
                        ? 'bg-teal-700 text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span className="line-clamp-2 leading-snug">{sec.heading}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Reader Surface */}
          <div ref={readerRef} className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 bg-white dark:bg-slate-900">
            {loading ? (
              <div className="max-w-3xl space-y-3 py-6">
                <div className="h-6 w-2/3 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-full rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
                <div className="h-4 w-4/5 rounded bg-slate-100 dark:bg-slate-800 animate-pulse" />
              </div>
            ) : !currentSection ? (
              <div className="max-w-md mx-auto text-center py-16 space-y-2.5">
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">
                  {isVi ? 'Không tìm thấy nội dung phù hợp' : 'No matching handbook chapter found'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Thử tìm bằng từ khóa ngắn hơn như "NétViệt", "VinaSlide", "Story", "VietQR" hoặc "PDF".'
                    : 'Try a shorter keyword such as "NétViệt", "VinaSlide", "Story", "VietQR", or "PDF".'}
                </p>
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
                  >
                    {isVi ? 'Xem toàn bộ mục lục' : 'Show all chapters'}
                  </button>
                )}
              </div>
            ) : (
              <article className="max-w-3xl space-y-4 text-[13.5px] sm:text-[14px] leading-relaxed text-slate-700 dark:text-slate-200">
                <div className="pb-3.5 border-b border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="text-[11.5px] font-medium text-teal-700 dark:text-teal-400 tabular-nums">
                    {isVi
                      ? `Chương ${currentSection.index} / ${sections.length} · Cẩm nang VinaOffice AI`
                      : `Chapter ${currentSection.index} of ${sections.length} · VinaOffice AI Handbook`}
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
                    {currentSection.heading}
                  </h3>
                </div>

                {parsedBlocks.map((block, bIdx) => {
                  if (block.kind === 'h3') {
                    return (
                      <h4
                        key={bIdx}
                        className="text-[14.5px] sm:text-[15px] font-bold text-slate-900 dark:text-white pt-3 pb-0.5"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeDocumentHtml(renderInlineMarkdown(block.text, query)),
                        }}
                      />
                    );
                  }

                  if (block.kind === 'quote') {
                    return (
                      <div
                        key={bIdx}
                        className="px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs sm:text-[13px] text-slate-600 dark:text-slate-300"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeDocumentHtml(renderInlineMarkdown(block.text, query)),
                        }}
                      />
                    );
                  }

                  if (block.kind === 'table') {
                    return (
                      <div
                        key={bIdx}
                        className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 my-2"
                      >
                        <table className="w-full text-left border-collapse text-xs sm:text-[13px] tabular-nums">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                              {block.headers.map((h, hi) => (
                                <th
                                  key={hi}
                                  className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white whitespace-nowrap"
                                  dangerouslySetInnerHTML={{
                                    __html: sanitizeDocumentHtml(renderInlineMarkdown(h, query)),
                                  }}
                                />
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                            {block.rows.map((row, ri) => (
                              <tr
                                key={ri}
                                className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                              >
                                {row.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="px-3.5 py-2.5 align-top text-slate-700 dark:text-slate-200"
                                    dangerouslySetInnerHTML={{
                                      __html: sanitizeDocumentHtml(renderInlineMarkdown(cell, query)),
                                    }}
                                  />
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  }

                  if (block.kind === 'list') {
                    return (
                      <div key={bIdx} className="space-y-1.5 pl-0.5">
                        {block.items.map((item, ii) => (
                          <div key={ii} className="flex items-start gap-2.5">
                            <span className="font-semibold text-teal-700 dark:text-teal-400 shrink-0 tabular-nums min-w-[16px]">
                              {item.prefix}
                            </span>
                            <span
                              className="min-w-0"
                              dangerouslySetInnerHTML={{
                                __html: sanitizeDocumentHtml(renderInlineMarkdown(item.text, query)),
                              }}
                            />
                          </div>
                        ))}
                      </div>
                    );
                  }

                  return (
                    <p
                      key={bIdx}
                      dangerouslySetInnerHTML={{
                        __html: sanitizeDocumentHtml(renderInlineMarkdown(block.text, query)),
                      }}
                    />
                  );
                })}

                {/* Chapter Prev / Next Footer Navigation */}
                <div className="pt-6 mt-6 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  {prevSection ? (
                    <button
                      type="button"
                      onClick={() => selectSection(prevSection.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 max-w-[46%] transition-colors"
                    >
                      <ChevronLeft className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{prevSection.heading}</span>
                    </button>
                  ) : (
                    <div />
                  )}

                  {nextSection ? (
                    <button
                      type="button"
                      onClick={() => selectSection(nextSection.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold max-w-[46%] transition-colors"
                    >
                      <span className="truncate">{nextSection.heading}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ) : (
                    <span className="text-xs text-slate-400">
                      {isVi ? 'Hết cẩm nang · vinaoffice.asia' : 'End of handbook · vinaoffice.asia'}
                    </span>
                  )}
                </div>
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
