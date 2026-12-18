import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  FileSpreadsheet,
  FileText,
  FolderSearch,
  Presentation,
  Search,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  DocType,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { ALL_UTILITIES, type UnifiedOfficeToolId } from './OfficeUtilitiesDirectory';

interface VinaVaultSearchModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onLaunchTool: (toolId: UnifiedOfficeToolId) => void;
  onClose: () => void;
}

const VAULT_TAGS_STORAGE_KEY = 'vinaoffice_vault_tags_v1';

const PRESET_TAGS = ['Hợp đồng', 'Tài chính', 'Nhân sự', 'Khẩn', 'Đã duyệt'];

function foldVietnamese(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

function stripHtml(html: string): string {
  return html
    .replace(/<(br|\/p|\/div|\/li|\/tr|\/h[1-6])[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractDocumentPlainText(doc: OfficeDocument): string {
  if (doc.type === 'word') {
    const wp = doc.payload as WordPayload;
    const tabsText = (wp.docTabs || []).map((t) => `${t.title} ${stripHtml(t.html)}`).join(' ');
    return `${stripHtml(wp.html || '')} ${tabsText}`.trim();
  }
  if (doc.type === 'excel') {
    const ep = doc.payload as ExcelPayload;
    const parts: string[] = [];
    for (const s of ep.sheets || []) {
      parts.push(s.name);
      const vals = Object.values(s.cells || {});
      for (let i = 0; i < Math.min(vals.length, 600); i++) {
        if (vals[i]) parts.push(vals[i]);
      }
    }
    return parts.join(' ').trim();
  }
  const pp = doc.payload as PptPayload;
  const parts: string[] = [];
  for (const slide of pp.slides || []) {
    parts.push(slide.title || '', slide.speakerNotes || '');
    for (const el of slide.elements || []) {
      parts.push(el.content || '', el.subContent || '');
    }
  }
  return parts.join(' ').trim();
}

function loadTagMap(): Record<string, string[]> {
  try {
    const raw = localStorage.getItem(VAULT_TAGS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function saveTagMap(map: Record<string, string[]>): void {
  try {
    localStorage.setItem(VAULT_TAGS_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function buildSnippet(text: string, foldedQuery: string): string {
  if (!text) return '';
  if (!foldedQuery) return text.slice(0, 140) + (text.length > 140 ? '…' : '');
  const foldedText = foldVietnamese(text);
  const idx = foldedText.indexOf(foldedQuery);
  if (idx < 0) return text.slice(0, 140) + (text.length > 140 ? '…' : '');
  const start = Math.max(0, idx - 48);
  const end = Math.min(text.length, idx + foldedQuery.length + 92);
  return `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`;
}

export const VinaVaultSearchModal: React.FC<VinaVaultSearchModalProps> = ({
  lang,
  officeDocs,
  onOpenDoc,
  onLaunchTool,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const inputRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | DocType>('all');
  const [activeTagFilter, setActiveTagFilter] = useState<string>('');
  const [tagMap, setTagMap] = useState<Record<string, string[]>>(() => loadTagMap());
  const [activeIndex, setActiveIndex] = useState(0);
  const [editingTagDocId, setEditingTagDocId] = useState<string | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const indexedDocs = useMemo(() => {
    return officeDocs.map((doc) => {
      const plain = extractDocumentPlainText(doc);
      const tags = tagMap[doc.id] || [];
      return {
        doc,
        plain,
        tags,
        foldedTitle: foldVietnamese(doc.title),
        foldedFolder: foldVietnamese(doc.folder || ''),
        foldedPlain: foldVietnamese(plain),
        foldedTags: foldVietnamese(tags.join(' ')),
      };
    });
  }, [officeDocs, tagMap]);

  const foldedQ = useMemo(() => foldVietnamese(query.trim()), [query]);

  const docResults = useMemo(() => {
    return indexedDocs
      .filter((item) => {
        if (typeFilter !== 'all' && item.doc.type !== typeFilter) return false;
        if (activeTagFilter && !item.tags.includes(activeTagFilter)) return false;
        if (!foldedQ) return true;
        return (
          item.foldedTitle.includes(foldedQ) ||
          item.foldedFolder.includes(foldedQ) ||
          item.foldedTags.includes(foldedQ) ||
          item.foldedPlain.includes(foldedQ)
        );
      })
      .sort((a, b) => {
        if (foldedQ) {
          const aTitle = a.foldedTitle.includes(foldedQ) ? 1 : 0;
          const bTitle = b.foldedTitle.includes(foldedQ) ? 1 : 0;
          if (aTitle !== bTitle) return bTitle - aTitle;
        }
        return (b.doc.updatedAt || 0) - (a.doc.updatedAt || 0);
      });
  }, [indexedDocs, typeFilter, activeTagFilter, foldedQ]);

  const matchedTools = useMemo(() => {
    if (!foldedQ) return [];
    return ALL_UTILITIES.filter((u) => {
      const hay = foldVietnamese(`${u.titleVi} ${u.titleEn} ${u.descVi} ${u.keywords}`);
      return hay.includes(foldedQ);
    }).slice(0, 4);
  }, [foldedQ]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, typeFilter, activeTagFilter]);

  const toggleDocTag = (docId: string, tag: string) => {
    setTagMap((prev) => {
      const existing = prev[docId] || [];
      const next = existing.includes(tag) ? existing.filter((t) => t !== tag) : [...existing, tag];
      const updated = { ...prev, [docId]: next };
      saveTagMap(updated);
      return updated;
    });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => Math.min(Math.max(docResults.length - 1, 0), i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && docResults[activeIndex]) {
      e.preventDefault();
      onOpenDoc(docResults[activeIndex].doc.id);
      onClose();
    }
  };

  const renderDocIcon = (type: DocType) => {
    if (type === 'word') return <FileText className="w-4 h-4 text-blue-600 shrink-0" />;
    if (type === 'excel') return <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />;
    return <Presentation className="w-4 h-4 text-amber-600 shrink-0" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5"
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-4xl max-h-[88vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header & Search */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FolderSearch className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isVi ? 'VinaVault · Két Lưu trữ & Tra cứu Toàn văn' : 'VinaVault · Full-Text Archive Search'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {officeDocs.length} {isVi ? 'tài liệu được lập chỉ mục tức thì · Hỗ trợ tiếng Việt không dấu · Ctrl+Shift+F' : 'indexed documents · Diacritic-insensitive · Ctrl+Shift+F'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                isVi
                  ? 'Tìm nội dung bên trong VinaDoc, ô bảng tính VinaSheet, slide hoặc tên tiện ích (vd: hop dong, doanh thu, thanh toan)...'
                  : 'Search inside VinaDoc, VinaSheet cells, VinaSlide notes, or tools...'
              }
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          {/* Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'all', label: isVi ? 'Tất cả' : 'All' },
                  { id: 'word', label: 'VinaDoc' },
                  { id: 'excel', label: 'VinaSheet' },
                  { id: 'ppt', label: 'VinaSlide' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                    typeFilter === tab.id
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <Tag className="w-3.5 h-3.5 text-slate-400 mr-0.5" />
              {PRESET_TAGS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setActiveTagFilter((prev) => (prev === tag ? '' : tag))}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border transition-colors ${
                    activeTagFilter === tag
                      ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {matchedTools.length > 0 && (
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                {isVi ? 'Tiện ích khớp từ khóa' : 'Matching Utilities'}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {matchedTools.map((tool) => {
                  const Icon = tool.icon;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        onClose();
                        onLaunchTool(tool.id);
                      }}
                      className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-400 dark:hover:border-blue-600 bg-slate-50/70 dark:bg-slate-950/60 text-left transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${tool.iconStyle}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                            {isVi ? tool.titleVi : tool.titleEn}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {isVi ? tool.descVi : tool.descEn}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">
              {isVi ? `Tài liệu trong Két (${docResults.length})` : `Vault Documents (${docResults.length})`}
            </div>
            {docResults.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Không tìm thấy tài liệu nào khớp điều kiện lọc hiện tại.'
                  : 'No matching documents found.'}
              </div>
            ) : (
              <div className="space-y-2">
                {docResults.map((item, idx) => {
                  const isFocused = idx === activeIndex;
                  const snippet = buildSnippet(item.plain, foldedQ);
                  const isEditingTags = editingTagDocId === item.doc.id;
                  return (
                    <div
                      key={item.doc.id}
                      className={`rounded-xl border p-3 transition-colors ${
                        isFocused
                          ? 'border-blue-500 bg-blue-50/40 dark:bg-blue-950/20'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            onOpenDoc(item.doc.id);
                            onClose();
                          }}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="flex items-center gap-2">
                            {renderDocIcon(item.doc.type)}
                            <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                              {item.doc.title}
                            </span>
                            <span className="text-[11px] text-slate-400 shrink-0">
                              · {item.doc.folder || (isVi ? 'Chung' : 'General')} ·{' '}
                              {new Date(item.doc.updatedAt).toLocaleDateString('vi-VN')}
                            </span>
                          </div>
                          {snippet && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                              {snippet}
                            </p>
                          )}
                          {item.tags.length > 0 && (
                            <p className="mt-1.5 text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                              {item.tags.map((t) => `#${t}`).join('  ')}
                            </p>
                          )}
                        </button>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setEditingTagDocId(isEditingTags ? null : item.doc.id)}
                            className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            {isVi ? 'Gắn nhãn' : 'Tags'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onOpenDoc(item.doc.id);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                          >
                            {isVi ? 'Mở' : 'Open'}
                          </button>
                        </div>
                      </div>

                      {isEditingTags && (
                        <div className="mt-2.5 pt-2.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-1.5">
                          <span className="text-[11px] text-slate-500 mr-1">
                            {isVi ? 'Chọn nhãn lưu trữ:' : 'Assign labels:'}
                          </span>
                          {PRESET_TAGS.map((tag) => {
                            const has = item.tags.includes(tag);
                            return (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => toggleDocTag(item.doc.id, tag)}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                  has
                                    ? 'border-blue-600 bg-blue-600 text-white'
                                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                                }`}
                              >
                                {has ? '✓ ' : '+ '}
                                {tag}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between">
          <span>
            {isVi ? 'Phím mũi tên ↑ ↓ để di chuyển · Enter để mở ngay tài liệu' : 'Use ↑ ↓ arrows · Enter to open document'}
          </span>
          <span>VinaVault Local Index · 0đ</span>
        </div>
      </div>
    </div>
  );
};
