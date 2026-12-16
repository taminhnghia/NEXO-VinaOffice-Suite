import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  FileStack,
  FileText,
  Heading,
  Image as ImageIcon,
  Layers,
  Link2,
  Plus,
  Search,
  Table2,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, WordPayload } from '../types';

export const MasterDocumentBuilderModal: React.FC<{
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateMasterWordDoc: (title: string, payload: WordPayload) => void;
  onClose: () => void;
}> = ({ lang, allDocs, onCreateMasterWordDoc, onClose }) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    wordDocs.slice(0, Math.min(3, wordDocs.length)).map((d) => d.id)
  );
  const [masterTitle, setMasterTitle] = useState(
    isVi ? 'Hồ sơ Tổng hợp Dự án (Master Document)' : 'Master Compiled Document'
  );
  const [includeCover, setIncludeCover] = useState(true);
  const [includeToc, setIncludeToc] = useState(true);
  const [includeIndexLists, setIncludeIndexLists] = useState(true);
  const [pageBreakBetweenChapters, setPageBreakBetweenChapters] = useState(true);
  const [autoNumberChapters, setAutoNumberChapters] = useState(true);
  const [orgSubtitle, setOrgSubtitle] = useState(
    isVi ? 'BỘ HỒ SƠ TỔNG HỢP CHÍNH THỨC · VINAOFFICE AI' : 'OFFICIAL COMPILED DOSSIER · VINAOFFICE AI'
  );

  const selectedDocs = useMemo(
    () => selectedIds.map((id) => wordDocs.find((d) => d.id === id)).filter(Boolean) as OfficeDocument[],
    [selectedIds, wordDocs]
  );

  const toggleDoc = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const moveDoc = (idx: number, dir: -1 | 1) => {
    const next = idx + dir;
    if (next < 0 || next >= selectedIds.length) return;
    setSelectedIds((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(next, 0, item);
      return copy;
    });
  };

  const stats = useMemo(() => {
    let tables = 0;
    let images = 0;
    let headings = 0;
    const parser = new DOMParser();
    selectedDocs.forEach((doc) => {
      const html = (doc.payload as WordPayload)?.html || '';
      const dom = parser.parseFromString(html, 'text/html');
      tables += dom.querySelectorAll('table').length;
      images += dom.querySelectorAll('img').length;
      headings += dom.querySelectorAll('h1, h2, h3').length;
    });
    return { tables, images, headings };
  }, [selectedDocs]);

  const handleCompile = () => {
    if (selectedDocs.length === 0) return;
    const parser = new DOMParser();
    const parts: string[] = [];
    const tocItems: { label: string; sub: string[] }[] = [];
    const tableLabels: string[] = [];
    const figureLabels: string[] = [];

    selectedDocs.forEach((doc, idx) => {
      const html = (doc.payload as WordPayload)?.html || '';
      const dom = parser.parseFromString(html, 'text/html');
      const subHeadings = Array.from(dom.querySelectorAll('h1, h2'))
        .map((el) => (el.textContent || '').trim())
        .filter(Boolean)
        .slice(0, 6);
      const chapPrefix = autoNumberChapters ? `${isVi ? 'CHƯƠNG' : 'CHAPTER'} ${idx + 1}: ` : '';
      tocItems.push({ label: `${chapPrefix}${doc.title}`, sub: subHeadings });

      dom.querySelectorAll('table').forEach((tbl, tIdx) => {
        const firstCell = (tbl.querySelector('th, td')?.textContent || '').trim().slice(0, 48);
        tableLabels.push(`${isVi ? 'Bảng' : 'Table'} ${idx + 1}.${tIdx + 1} — ${doc.title}${firstCell ? ` (${firstCell})` : ''}`);
      });
      dom.querySelectorAll('img').forEach((img, iIdx) => {
        const alt = (img.getAttribute('alt') || '').trim().slice(0, 48);
        figureLabels.push(`${isVi ? 'Hình' : 'Figure'} ${idx + 1}.${iIdx + 1} — ${alt || doc.title}`);
      });
    });

    if (includeCover) {
      parts.push(`
        <div style="text-align:center;padding:56px 24px 48px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;margin-bottom:24px;">
          <div style="font-size:12px;font-weight:700;letter-spacing:1.4px;color:#1d4ed8;text-transform:uppercase;margin-bottom:16px;">${orgSubtitle}</div>
          <h1 style="font-size:26px;font-weight:800;color:#0f172a;margin:0 0 14px 0;">${masterTitle}</h1>
          <p style="font-size:13.5px;color:#475569;margin:0 0 24px 0;">${
            isVi
              ? `Tổng hợp từ ${selectedDocs.length} tài liệu thành phần · ${stats.headings} tiêu đề · ${stats.tables} bảng biểu · ${stats.images} hình ảnh`
              : `Compiled from ${selectedDocs.length} sub-documents · ${stats.headings} headings · ${stats.tables} tables · ${stats.images} images`
          }</p>
          <div style="font-size:12.5px;color:#64748b;">${isVi ? 'Ngày phát hành' : 'Compiled on'}: ${new Date().toLocaleDateString('vi-VN')}</div>
        </div>
        <div class="word-page-break"></div>
      `);
    }

    if (includeToc) {
      const tocRows = tocItems
        .map(
          (item, i) => `
          <div style="margin:6px 0;">
            <div style="font-weight:700;color:#0f172a;font-size:13.5px;display:flex;justify-content:space-between;border-bottom:1px dotted #cbd5e1;padding-bottom:2px;">
              <span>${item.label}</span>
              <span style="color:#64748b;">${isVi ? `Phần ${i + 1}` : `Sec ${i + 1}`}</span>
            </div>
            ${
              item.sub.length > 0
                ? `<ul style="margin:4px 0 6px 20px;font-size:12.5px;color:#334155;">${item.sub
                    .map((s) => `<li>${s}</li>`)
                    .join('')}</ul>`
                : ''
            }
          </div>`
        )
        .join('');
      parts.push(`
        <h2>${isVi ? 'MỤC LỤC TỔNG HỢP' : 'MASTER TABLE OF CONTENTS'}</h2>
        <div style="padding:12px 16px;border:1px solid #e2e8f0;border-radius:8px;background:#ffffff;margin-bottom:16px;">
          ${tocRows}
        </div>
      `);
    }

    if (includeIndexLists && (tableLabels.length > 0 || figureLabels.length > 0)) {
      parts.push(`
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:16px;">
          ${
            tableLabels.length > 0
              ? `<div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
                  <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;color:#1e3a8a;">${isVi ? 'Danh mục Bảng biểu' : 'List of Tables'} (${tableLabels.length})</div>
                  <ol style="margin:0 0 0 18px;font-size:12px;color:#334155;">${tableLabels.map((t) => `<li>${t}</li>`).join('')}</ol>
                </div>`
              : ''
          }
          ${
            figureLabels.length > 0
              ? `<div style="padding:10px 12px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
                  <div style="font-weight:700;font-size:12.5px;margin-bottom:6px;color:#1e3a8a;">${isVi ? 'Danh mục Hình ảnh' : 'List of Figures'} (${figureLabels.length})</div>
                  <ol style="margin:0 0 0 18px;font-size:12px;color:#334155;">${figureLabels.map((f) => `<li>${f}</li>`).join('')}</ol>
                </div>`
              : ''
          }
        </div>
      `);
    }

    if (includeToc || (includeIndexLists && (tableLabels.length > 0 || figureLabels.length > 0))) {
      parts.push('<div class="word-page-break"></div>');
    }

    selectedDocs.forEach((doc, idx) => {
      const chapPrefix = autoNumberChapters ? `${isVi ? 'CHƯƠNG' : 'CHAPTER'} ${idx + 1}: ` : '';
      const rawHtml = (doc.payload as WordPayload)?.html || '<p></p>';
      parts.push(`
        <section data-master-chapter="${idx + 1}">
          <h1>${chapPrefix}${doc.title}</h1>
          ${rawHtml}
        </section>
      `);
      if (pageBreakBetweenChapters && idx < selectedDocs.length - 1) {
        parts.push('<div class="word-page-break"></div>');
      }
    });

    onCreateMasterWordDoc(masterTitle.trim() || 'Master Document', {
      html: parts.join('\n'),
      fontFamily: 'Times New Roman',
      pageSize: 'A4',
      margins: 'vn_official',
      orientation: 'portrait',
      lineSpacing: 1.5,
      showPageNumbers: true,
      pageNumberFormat: 'page_of_total',
      pageNumberPosition: 'footer_right',
      headerText: masterTitle.trim(),
      zoom: 100,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <FileStack className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Master Document — Ghép Hồ Sơ Nhiều Chương' : 'Master Document Compiler'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi
                  ? 'Gộp nhiều tài liệu VinaDoc thành 1 hồ sơ đồng bộ · Tự tạo trang bìa, Mục lục & Danh mục Bảng/Hình'
                  : 'Combine multiple VinaDocs into one master dossier with Auto-TOC & Table/Figure indexes'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Available VinaDoc library */}
          <div className="lg:col-span-6 space-y-2.5">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-between">
              <span>{isVi ? `Tài liệu VinaDoc hiện có (${wordDocs.length})` : `Available VinaDocs (${wordDocs.length})`}</span>
              <span className="text-[11px] font-medium text-slate-400">{isVi ? 'Chọn để thêm vào hồ sơ' : 'Click to include'}</span>
            </div>
            <div className="space-y-1.5 max-h-[360px] overflow-y-auto pr-1">
              {wordDocs.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500">
                  {isVi ? 'Chưa có tài liệu VinaDoc nào trong không gian làm việc.' : 'No VinaDoc files found.'}
                </div>
              ) : (
                wordDocs.map((doc) => {
                  const chosen = selectedIds.includes(doc.id);
                  const orderIdx = selectedIds.indexOf(doc.id);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() => toggleDoc(doc.id)}
                      className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        chosen
                          ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40'
                          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-bold shrink-0 ${
                            chosen
                              ? 'bg-indigo-600 text-white'
                              : 'border border-slate-300 dark:border-slate-600 text-transparent'
                          }`}
                        >
                          {chosen ? orderIdx + 1 : <Check className="w-3 h-3" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate">{doc.title}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.folder} · {new Date(doc.updatedAt).toLocaleDateString('vi-VN')}
                          </div>
                        </div>
                      </div>
                      <FileText className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Sequence & Settings */}
          <div className="lg:col-span-6 space-y-4">
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                {isVi ? 'Tên Hồ sơ Tổng hợp' : 'Master Document Title'}
              </label>
              <input
                value={masterTitle}
                onChange={(e) => setMasterTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
              />
              <input
                value={orgSubtitle}
                onChange={(e) => setOrgSubtitle(e.target.value)}
                placeholder={isVi ? 'Dòng tiêu đề đơn vị trên trang bìa...' : 'Cover organization header...'}
                className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-[11px] text-slate-700 dark:text-slate-300 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isVi ? `Thứ tự các chương đã chọn (${selectedDocs.length})` : `Chapter Order (${selectedDocs.length})`}
              </div>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {selectedDocs.map((doc, idx) => (
                  <div
                    key={doc.id}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950 flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                      <span className="font-bold text-indigo-600 dark:text-indigo-400 mr-1.5 tabular-nums">
                        {isVi ? `Ch.${idx + 1}` : `#${idx + 1}`}
                      </span>
                      {doc.title}
                    </span>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveDoc(idx, -1)}
                        disabled={idx === 0}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowUp className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveDoc(idx, 1)}
                        disabled={idx === selectedDocs.length - 1}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 disabled:opacity-30"
                      >
                        <ArrowDown className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDoc(doc.id)}
                        className="p-1 rounded text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              {[
                { checked: includeCover, set: setIncludeCover, label: isVi ? 'Tạo Trang bìa tự động' : 'Auto Cover Page' },
                { checked: includeToc, set: setIncludeToc, label: isVi ? 'Mục lục tổng hợp (Auto-TOC)' : 'Master Table of Contents' },
                { checked: includeIndexLists, set: setIncludeIndexLists, label: isVi ? 'Danh mục Bảng & Hình' : 'Table & Figure Lists' },
                { checked: pageBreakBetweenChapters, set: setPageBreakBetweenChapters, label: isVi ? 'Ngắt trang giữa các chương' : 'Page Break per Chapter' },
                { checked: autoNumberChapters, set: setAutoNumberChapters, label: isVi ? 'Đánh số Chương 1, 2, 3...' : 'Auto-number Chapters' },
              ].map((opt) => (
                <label
                  key={opt.label}
                  className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-800 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <input
                    type="checkbox"
                    checked={opt.checked}
                    onChange={(e) => opt.set(e.target.checked)}
                    className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-slate-700 dark:text-slate-200 font-medium">{opt.label}</span>
                </label>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-3 text-slate-600 dark:text-slate-300 tabular-nums">
                <span>
                  <strong className="text-slate-900 dark:text-white">{selectedDocs.length}</strong> {isVi ? 'chương' : 'chapters'}
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">{stats.headings}</strong> {isVi ? 'tiêu đề' : 'headings'}
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">{stats.tables}</strong> {isVi ? 'bảng' : 'tables'}
                </span>
                <span>
                  <strong className="text-slate-900 dark:text-white">{stats.images}</strong> {isVi ? 'ảnh' : 'images'}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
          >
            {isVi ? 'Đóng' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={selectedDocs.length === 0}
            onClick={handleCompile}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{isVi ? 'Xuất thành Master VinaDoc ngay' : 'Compile Master VinaDoc'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface NavTreeItem {
  id: string;
  label: string;
  sublabel?: string;
  selector: string;
  index: number;
}

export const OpenOfficeNavigatorDrawer: React.FC<{
  lang: AppLanguage;
  editorRef: React.RefObject<HTMLDivElement | null>;
  html: string;
  bookmarks?: { id: string; name: string; snippet?: string }[];
  onClose: () => void;
}> = ({ lang, editorRef, html, bookmarks = [], onClose }) => {
  const isVi = lang === 'vi';
  const [search, setSearch] = useState('');
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    headings: true,
    tables: true,
    images: true,
    bookmarks: true,
    links: false,
  });

  const tree = useMemo(() => {
    const parser = new DOMParser();
    const dom = parser.parseFromString(html || '', 'text/html');

    const headings: NavTreeItem[] = Array.from(dom.querySelectorAll('h1, h2, h3')).map((el, idx) => ({
      id: `h_${idx}`,
      label: (el.textContent || '').trim() || `${el.tagName} #${idx + 1}`,
      sublabel: el.tagName,
      selector: 'h1, h2, h3',
      index: idx,
    }));

    const tables: NavTreeItem[] = Array.from(dom.querySelectorAll('table')).map((el, idx) => {
      const rows = el.querySelectorAll('tr').length;
      const firstTxt = (el.querySelector('th, td')?.textContent || '').trim().slice(0, 32);
      return {
        id: `t_${idx}`,
        label: firstTxt || `${isVi ? 'Bảng dữ liệu' : 'Table'} #${idx + 1}`,
        sublabel: `${rows} ${isVi ? 'dòng' : 'rows'}`,
        selector: 'table',
        index: idx,
      };
    });

    const images: NavTreeItem[] = Array.from(dom.querySelectorAll('img')).map((el, idx) => ({
      id: `i_${idx}`,
      label: (el.getAttribute('alt') || '').trim() || `${isVi ? 'Hình ảnh' : 'Image'} #${idx + 1}`,
      sublabel: 'IMG',
      selector: 'img',
      index: idx,
    }));

    const links: NavTreeItem[] = Array.from(dom.querySelectorAll('a[href]')).map((el, idx) => ({
      id: `l_${idx}`,
      label: (el.textContent || '').trim() || el.getAttribute('href') || `Link #${idx + 1}`,
      sublabel: (el.getAttribute('href') || '').slice(0, 26),
      selector: 'a[href]',
      index: idx,
    }));

    const bmItems: NavTreeItem[] = bookmarks.map((b, idx) => ({
      id: `b_${b.id}`,
      label: b.name,
      sublabel: b.snippet?.slice(0, 28),
      selector: `[data-bookmark-id="${b.id}"]`,
      index: idx,
    }));

    return { headings, tables, images, bookmarks: bmItems, links };
  }, [html, bookmarks, isVi]);

  const jumpToElement = (item: NavTreeItem) => {
    const root = editorRef.current;
    if (!root) return;
    let target: HTMLElement | null = null;
    if (item.selector.startsWith('[data-bookmark-id=')) {
      target = root.querySelector(item.selector) as HTMLElement | null;
    } else {
      const all = root.querySelectorAll(item.selector);
      target = (all[item.index] as HTMLElement) || null;
    }
    if (!target) return;
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const prevOutline = target.style.outline;
    const prevBg = target.style.backgroundColor;
    target.style.outline = '2px solid #2563eb';
    target.style.backgroundColor = 'rgba(59, 130, 246, 0.14)';
    setTimeout(() => {
      target!.style.outline = prevOutline;
      target!.style.backgroundColor = prevBg;
    }, 1400);
  };

  const groups = [
    { key: 'headings', icon: Heading, title: isVi ? 'Tiêu đề (H1–H3)' : 'Headings', items: tree.headings },
    { key: 'tables', icon: Table2, title: isVi ? 'Bảng biểu' : 'Tables', items: tree.tables },
    { key: 'images', icon: ImageIcon, title: isVi ? 'Hình ảnh' : 'Images', items: tree.images },
    { key: 'bookmarks', icon: Bookmark, title: isVi ? 'Đánh dấu (Bookmarks)' : 'Bookmarks', items: tree.bookmarks },
    { key: 'links', icon: Link2, title: isVi ? 'Siêu liên kết' : 'Hyperlinks', items: tree.links },
  ];

  const q = search.trim().toLowerCase();

  return (
    <aside className="w-72 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Compass className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
              {isVi ? 'Cây Điều hướng Navigator Pro' : 'Navigator Pro Tree'}
            </div>
            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 truncate">
              {isVi ? 'Bấm bất kỳ mục nào để nhảy tới' : 'Click any object to jump'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 border-b border-slate-100 dark:border-slate-800">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isVi ? 'Lọc tiêu đề, bảng, ảnh...' : 'Filter objects...'}
            className="w-full pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {groups.map((grp) => {
          const filtered = grp.items.filter(
            (it) => !q || it.label.toLowerCase().includes(q) || (it.sublabel || '').toLowerCase().includes(q)
          );
          const isOpen = expanded[grp.key];
          return (
            <div key={grp.key} className="rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden">
              <button
                type="button"
                onClick={() => setExpanded((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))}
                className="w-full px-2.5 py-2 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
              >
                <span className="flex items-center gap-1.5">
                  {isOpen ? <ChevronDown className="w-3.5 h-3.5 text-slate-400" /> : <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                  <grp.icon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>{grp.title}</span>
                </span>
                <span className="text-[11px] font-bold text-slate-500 tabular-nums">{filtered.length}</span>
              </button>
              {isOpen && (
                <div className="p-1 space-y-0.5 bg-white dark:bg-slate-900">
                  {filtered.length === 0 ? (
                    <div className="px-2.5 py-2 text-[11px] text-slate-400">{isVi ? 'Không có mục nào' : 'No items'}</div>
                  ) : (
                    filtered.map((it) => (
                      <button
                        key={it.id}
                        type="button"
                        onClick={() => jumpToElement(it)}
                        className="w-full px-2.5 py-1.5 rounded-lg text-left hover:bg-indigo-50/70 dark:hover:bg-indigo-950/40 flex items-center justify-between gap-2 transition-colors"
                      >
                        <span className="text-xs text-slate-800 dark:text-slate-200 truncate">{it.label}</span>
                        {it.sublabel && (
                          <span className="text-[10px] font-semibold text-slate-400 shrink-0 tabular-nums">{it.sublabel}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="px-3 py-2 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between text-[11px] text-slate-500">
        <span className="inline-flex items-center gap-1">
          <Layers className="w-3.5 h-3.5 text-indigo-500" />
          {isVi ? 'Tổng đối tượng:' : 'Total objects:'}
        </span>
        <span className="font-bold text-slate-800 dark:text-slate-100 tabular-nums">
          {tree.headings.length + tree.tables.length + tree.images.length + tree.bookmarks.length + tree.links.length}
        </span>
      </div>
    </aside>
  );
};
