import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Download,
  FileText,
  Printer,
  Search,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';
import { downloadBlob } from '../utils/officeIO';

interface FeatureGuideModalProps {
  lang: AppLanguage;
  onClose: () => void;
  onOpenInVinaDoc: (title: string, payload: WordPayload) => void;
}

interface ParsedSection {
  id: string;
  heading: string;
  bodyLines: string[];
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderInlineMarkdown(line: string): string {
  return escapeHtml(line)
    .replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
}

function markdownToSimpleHtml(md: string): string {
  const lines = md.split('\n');
  const out: string[] = [];
  let inList = false;

  const closeList = () => {
    if (inList) {
      out.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line === '---') {
      closeList();
      continue;
    }
    if (line.startsWith('# ')) {
      closeList();
      out.push(`<h1>${renderInlineMarkdown(line.slice(2))}</h1>`);
    } else if (line.startsWith('## ')) {
      closeList();
      out.push(`<h2>${renderInlineMarkdown(line.slice(3))}</h2>`);
    } else if (line.startsWith('### ')) {
      closeList();
      out.push(`<h3>${renderInlineMarkdown(line.slice(4))}</h3>`);
    } else if (line.startsWith('> ')) {
      closeList();
      out.push(`<p><em>${renderInlineMarkdown(line.slice(2))}</em></p>`);
    } else if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
      if (!inList) {
        out.push('<ul>');
        inList = true;
      }
      const text = line.replace(/^([-*]|\d+\.)\s+/, '');
      out.push(`<li>${renderInlineMarkdown(text)}</li>`);
    } else if (line.startsWith('|')) {
      closeList();
      if (/^\|[\s:|-]+\|$/.test(line)) continue;
      const cols = line
        .split('|')
        .slice(1, -1)
        .map((c) => renderInlineMarkdown(c.trim()));
      out.push(`<p>${cols.join(' — ')}</p>`);
    } else {
      closeList();
      out.push(`<p>${renderInlineMarkdown(line)}</p>`);
    }
  }
  closeList();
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
        current = { id: `sec-${idx}`, heading, bodyLines: [] };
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

  const currentSection =
    filteredSections.find((s) => s.id === activeSecId) || filteredSections[0] || null;

  const handleDownloadMd = () => {
    if (!markdown) return;
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    downloadBlob(blob, 'VinaOffice_AI_Tinh_Nang_Va_Huong_Dan_Su_Dung.md');
  };

  const handleOpenAsVinaDoc = () => {
    if (!markdown) return;
    const html = markdownToSimpleHtml(markdown);
    onOpenInVinaDoc(
      isVi
        ? 'Cẩm nang Tính năng & Hướng dẫn Sử dụng VinaOffice AI'
        : 'VinaOffice AI Features & User Guide',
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
    const htmlBody = markdownToSimpleHtml(markdown);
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
      doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>VinaOffice AI Guide</title><style>
        body { font-family: "Times New Roman", serif; color: #0f172a; line-height: 1.55; padding: 24px 32px; font-size: 13pt; }
        h1 { font-size: 18pt; color: #065f46; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 6px; }
        h2 { font-size: 14pt; color: #1e3a8a; margin-top: 18px; }
        h3 { font-size: 13pt; color: #0f172a; margin-top: 12px; }
        ul { padding-left: 20px; }
        li { margin-bottom: 4px; }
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
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86vh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Cẩm nang Tính năng & Hướng dẫn Sử dụng VinaOffice AI'
                  : 'VinaOffice AI Features & Complete User Guide'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Đầy đủ 4 ứng dụng lõi · VinaDrive · VinaNext · VinaUltra · 12 Chuyển đổi · 51 Tiện ích'
                  : 'All 4 core apps · VinaDrive · VinaNext · VinaUltra · 12 Converters · 51 Utilities'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleOpenAsVinaDoc}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{isVi ? 'Mở trong VinaDoc' : 'Open in VinaDoc'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadMd}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span className="hidden sm:inline">{isVi ? 'Tải file .MD' : 'Download .MD'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrintGuide}
              disabled={!markdown}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold whitespace-nowrap disabled:opacity-50"
              title={isVi ? 'In hoặc Lưu PDF' : 'Print or Save PDF'}
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{isVi ? 'In / PDF' : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body: Left Index + Right Content */}
        <div className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">
          {/* Left Navigation & Search */}
          <aside className="w-full md:w-64 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 flex flex-col shrink-0 max-h-44 md:max-h-none">
            <div className="p-2.5 border-b border-slate-200/80 dark:border-slate-800">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={isVi ? 'Tìm tính năng, tiện ích...' : 'Search features...'}
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
              {filteredSections.map((sec) => {
                const active = currentSection?.id === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSecId(sec.id)}
                    className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
                      active
                        ? 'bg-emerald-600 text-white font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="line-clamp-2 leading-snug">{sec.heading}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Right Reader */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {loading ? (
              <div className="text-xs text-slate-500 py-10 text-center">
                {isVi ? 'Đang tải tài liệu hướng dẫn...' : 'Loading guide...'}
              </div>
            ) : !currentSection ? (
              <div className="text-xs text-slate-500 py-10 text-center">
                {isVi ? 'Không tìm thấy mục phù hợp với từ khóa.' : 'No matching section found.'}
              </div>
            ) : (
              <article className="max-w-3xl space-y-2.5 text-xs sm:text-[13.5px] leading-relaxed text-slate-700 dark:text-slate-200">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white pb-2 border-b border-slate-200 dark:border-slate-800">
                  {currentSection.heading}
                </h3>
                {currentSection.bodyLines.map((rawLine, i) => {
                  const line = rawLine.trim();
                  if (!line || line === '---') return null;
                  if (line.startsWith('### ')) {
                    return (
                      <h4
                        key={i}
                        className="text-sm font-bold text-slate-900 dark:text-white pt-3"
                      >
                        {line.slice(4)}
                      </h4>
                    );
                  }
                  if (line.startsWith('|')) {
                    if (/^\|[\s:|-]+\|$/.test(line)) return null;
                    const cols = line
                      .split('|')
                      .slice(1, -1)
                      .map((c) => c.trim());
                    return (
                      <div
                        key={i}
                        className="grid gap-2 px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800 text-xs"
                        style={{ gridTemplateColumns: `repeat(${Math.max(1, cols.length)}, minmax(0, 1fr))` }}
                      >
                        {cols.map((c, ci) => (
                          <div
                            key={ci}
                            className="min-w-0"
                            dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(c) }}
                          />
                        ))}
                      </div>
                    );
                  }
                  if (/^[-*]\s+/.test(line) || /^\d+\.\s+/.test(line)) {
                    const isNum = /^\d+\.\s+/.test(line);
                    const prefix = isNum ? line.match(/^\d+\./)?.[0] : '•';
                    const content = line.replace(/^([-*]|\d+\.)\s+/, '');
                    return (
                      <div key={i} className="flex items-start gap-2 pl-1">
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400 shrink-0 tabular-nums">
                          {prefix}
                        </span>
                        <span
                          className="min-w-0"
                          dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(content) }}
                        />
                      </div>
                    );
                  }
                  return (
                    <p
                      key={i}
                      dangerouslySetInnerHTML={{ __html: renderInlineMarkdown(line) }}
                    />
                  );
                })}
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
