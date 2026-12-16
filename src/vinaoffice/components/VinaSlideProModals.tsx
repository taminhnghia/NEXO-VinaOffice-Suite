import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  FileText,
  Layers,
  Printer,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, PptPayload, SlideElement, SlideItem, WordPayload } from '../types';
import { printDocumentReliable } from '../utils/officeIO';
import { WORD_PAGE_BREAK_HTML } from '../utils/automationEngine';

export function convertSlidesToWordPayload(title: string, payload: PptPayload): WordPayload {
  const slides = payload.slides || [];
  const escape = (s: string) =>
    (s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

  const sections = slides.map((s, idx) => {
    const headings = s.elements.filter((e) => e.type === 'heading').map((e) => e.content).filter(Boolean);
    const kpis = s.elements.filter((e) => e.type === 'kpi');
    const texts = s.elements.filter((e) => e.type === 'text' || e.type === 'bullets');
    const kpiHtml =
      kpis.length > 0
        ? `<table style="width:100%;border-collapse:collapse;margin:10px 0;">
            <tr>${kpis
              .map(
                (k) =>
                  `<td style="border:1px solid #cbd5e1;padding:10px;text-align:center;background:#f8fafc;">
                    <div style="font-size:16pt;font-weight:800;color:#1e3a8a;">${escape(k.content)}</div>
                    <div style="font-size:9.5pt;color:#475569;margin-top:3px;">${escape(k.subContent || '')}</div>
                  </td>`
              )
              .join('')}</tr>
          </table>`
        : '';

    const bodyHtml = texts
      .map((el) => {
        if (el.type === 'bullets') {
          const items = (el.content || '')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          return `<ul style="margin:6px 0 10px 20px;">${items
            .map((li) => `<li style="margin-bottom:4px;">${escape(li)}</li>`)
            .join('')}</ul>`;
        }
        return `<p style="text-align:justify;line-height:1.55;">${escape(el.content).replace(/\n/g, '<br/>')}</p>`;
      })
      .join('');

    const notesHtml = s.speakerNotes?.trim()
      ? `<div class="word-callout" style="margin-top:10px;font-size:10.5pt;"><strong>Ghi chú diễn giả (Speaker Notes):</strong> ${escape(
          s.speakerNotes
        )}</div>`
      : '';

    return `
      <div>
        <div style="font-size:9.5pt;font-weight:700;color:#ea580c;letter-spacing:0.06em;text-transform:uppercase;">SLIDE ${
          idx + 1
        } / ${slides.length}</div>
        <h2 style="font-size:15pt;font-weight:800;color:#0f172a;margin:4px 0 10px 0;border-bottom:2px solid #e2e8f0;padding-bottom:4px;">${escape(
          headings[0] || s.title || `Slide ${idx + 1}`
        )}</h2>
        ${kpiHtml}
        ${bodyHtml}
        ${notesHtml}
      </div>
    `;
  });

  const html = `
    <div style="border-bottom:3px solid #ea580c;padding-bottom:10px;margin-bottom:16px;">
      <div style="font-size:9.5pt;font-weight:700;color:#ea580c;letter-spacing:0.08em;">TÀI LIỆU BÁO CÁO CHUYỂN TỪ VINASLIDE</div>
      <h1 style="font-size:19pt;font-weight:800;color:#0f172a;margin:6px 0 4px 0;">${escape(title)}</h1>
      <div style="font-size:10pt;color:#64748b;">Tổng số: ${slides.length} trang trình chiếu · Ngày xuất: ${new Date().toLocaleDateString(
    'vi-VN'
  )}</div>
    </div>
    ${sections.join(WORD_PAGE_BREAK_HTML)}
  `;

  return {
    html,
    pageSize: 'A4',
    orientation: 'portrait',
    margins: 'normal',
    fontFamily: 'Plus Jakarta Sans',
    lineSpacing: 1.5,
    headerText: title,
    footerText: 'VinaSlide → VinaDoc · VinaOffice AI',
    showPageNumbers: true,
    pageNumberPosition: 'footer_right',
    pageNumberFormat: 'page_of_total',
    pageNumberStartAt: 1,
    viewMode: 'print',
    zoom: 100,
  };
}

interface SlideLayersPanelProps {
  lang: AppLanguage;
  slide: SlideItem;
  selectedElId: string | null;
  onSelect: (id: string) => void;
  onMoveOrder: (id: string, delta: -1 | 1) => void;
  onDuplicate: (el: SlideElement) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

export const SlideLayersPanel: React.FC<SlideLayersPanelProps> = ({
  lang,
  slide,
  selectedElId,
  onSelect,
  onMoveOrder,
  onDuplicate,
  onDelete,
  onClose,
}) => {
  const isVi = lang === 'vi';
  // Display top-most layer first (reverse array order)
  const reversed = [...slide.elements].map((el, index) => ({ el, index })).reverse();

  return (
    <aside className="w-60 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0">
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
          <Layers className="w-3.5 h-3.5 text-orange-600" />
          <span>{isVi ? `Quản lý Layer (${slide.elements.length})` : `Layers (${slide.elements.length})`}</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {reversed.length === 0 ? (
          <div className="text-[11px] text-slate-400 text-center py-6">
            {isVi ? 'Slide chưa có đối tượng nào.' : 'No elements on this slide.'}
          </div>
        ) : (
          reversed.map(({ el, index }) => {
            const active = el.id === selectedElId;
            return (
              <div
                key={el.id}
                onClick={() => onSelect(el.id)}
                className={`p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                  active
                    ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                    #{index + 1} · {el.type.toUpperCase()}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      disabled={index === slide.elements.length - 1}
                      onClick={() => onMoveOrder(el.id, 1)}
                      className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title={isVi ? 'Đưa lên trên' : 'Bring Forward'}
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => onMoveOrder(el.id, -1)}
                      className="p-1 rounded hover:bg-white dark:hover:bg-slate-800 disabled:opacity-30"
                      title={isVi ? 'Đưa xuống dưới' : 'Send Backward'}
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDuplicate(el)}
                      className="p-1 rounded hover:bg-white dark:hover:bg-slate-800"
                      title={isVi ? 'Nhân bản' : 'Duplicate'}
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(el.id)}
                      className="p-1 rounded text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                      title={isVi ? 'Xóa' : 'Delete'}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  {el.content || (isVi ? '(Đối tượng đồ họa)' : '(Visual object)')}
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

interface SlideHandoutModalProps {
  lang: AppLanguage;
  title: string;
  payload: PptPayload;
  onExportWord?: () => void;
  onClose: () => void;
}

export const SlideHandoutModal: React.FC<SlideHandoutModalProps> = ({
  lang,
  title,
  payload,
  onExportWord,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [perPage, setPerPage] = useState<2 | 4 | 6>(4);
  const [includeNotes, setIncludeNotes] = useState(true);

  const handlePrintHandout = () => {
    const slides = payload.slides || [];
    const escape = (s: string) =>
      (s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const chunks: SlideItem[][] = [];
    for (let i = 0; i < slides.length; i += perPage) {
      chunks.push(slides.slice(i, i + perPage));
    }

    const pagesHtml = chunks
      .map((group, pIdx) => {
        const cols = perPage === 2 ? 1 : 2;
        const cards = group
          .map((s, localIdx) => {
            const globalNum = pIdx * perPage + localIdx + 1;
            const heading = s.elements.find((e) => e.type === 'heading')?.content || s.title;
            const snippet = s.elements
              .filter((e) => e.type !== 'heading')
              .map((e) => e.content)
              .filter(Boolean)
              .join(' · ')
              .slice(0, 180);
            const notesBlock = includeNotes
              ? `<div style="margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;font-size:10px;color:#475569;">
                  <strong>Ghi chú:</strong> ${escape(s.speakerNotes || '')}
                  <div style="height:14px;border-bottom:1px solid #e2e8f0;margin-top:4px;"></div>
                  <div style="height:14px;border-bottom:1px solid #e2e8f0;margin-top:4px;"></div>
                </div>`
              : '';
            return `
              <div style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;background:#ffffff;break-inside:avoid;">
                <div style="display:flex;justify-content:space-between;font-size:10px;color:#ea580c;font-weight:700;margin-bottom:4px;">
                  <span>SLIDE ${globalNum}</span>
                  <span>${escape(s.layout || 'standard')}</span>
                </div>
                <div style="font-size:13px;font-weight:700;color:#0f172a;margin-bottom:6px;">${escape(heading)}</div>
                <div style="font-size:11px;color:#334155;line-height:1.45;">${escape(snippet)}</div>
                ${notesBlock}
              </div>
            `;
          })
          .join('');

        return `
          <div style="${pIdx > 0 ? 'page-break-before:always;' : ''}padding:4px 0;">
            <div style="display:flex;justify-content:space-between;border-bottom:2px solid #0f172a;padding-bottom:6px;margin-bottom:14px;font-size:11px;color:#334155;">
              <strong>${escape(title)} — Handout (${perPage} Slide/Trang)</strong>
              <span>Trang ${pIdx + 1} / ${chunks.length}</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(${cols}, 1fr);gap:14px;">
              ${cards}
            </div>
          </div>
        `;
      })
      .join('');

    printDocumentReliable({
      title: `${title} - Handout A4`,
      bodyHtml: pagesHtml,
      pageSize: 'A4',
      orientation: 'portrait',
      marginsCm: { top: 1.5, bottom: 1.5, left: 1.5, right: 1.5 },
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="text-sm font-bold text-slate-900 dark:text-white">
            {isVi ? 'Xuất Handout PDF chuẩn A4 & Chuyển sang VinaDoc' : 'Export A4 Handout PDF & VinaDoc'}
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              {isVi ? 'Số lượng Slide trên mỗi trang A4:' : 'Slides per A4 page:'}
            </label>
            <div className="grid grid-cols-3 gap-2">
              {([2, 4, 6] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setPerPage(n)}
                  className={`py-2 rounded-xl border font-bold ${
                    perPage === n
                      ? 'bg-orange-600 border-orange-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {n} Slide / A4
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={includeNotes}
              onChange={(e) => setIncludeNotes(e.target.checked)}
              className="rounded border-slate-300 text-orange-600"
            />
            <span>{isVi ? 'Kèm Ghi chú diễn giả & dòng kẻ ghi chép cho người nghe' : 'Include speaker notes & note lines'}</span>
          </label>
        </div>

        <div className="flex flex-col gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={handlePrintHandout}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
          >
            <Printer className="w-4 h-4" />
            <span>{isVi ? `In / Lưu Handout PDF (${perPage} Slide/trang A4)` : `Print / Save Handout PDF`}</span>
          </button>
          {onExportWord && (
            <button
              type="button"
              onClick={() => {
                onExportWord();
                onClose();
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-xs font-bold hover:bg-blue-100"
            >
              <FileText className="w-4 h-4" />
              <span>{isVi ? 'Chuyển toàn bộ bộ Slide thành tài liệu VinaDoc A4' : 'Convert Deck to VinaDoc Report'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
