import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Columns2,
  Copy,
  Eraser,
  FileSpreadsheet,
  FileText,
  Highlighter,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { evaluateCell } from '../utils/formulaEngine';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ============================================================================
// 7. SPLIT-SCREEN REFERENCE PANE (0đ SIDE-BY-SIDE VINASHEET / VINADOC / PDF)
// ============================================================================
export const SplitReferencePane: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  currentDocTitle: string;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, docs, currentDocTitle, onInsertHtml, onClose }) => {
  const isVi = lang === 'vi';
  const fileRef = useRef<HTMLInputElement | null>(null);
  const candidates = useMemo(
    () => docs.filter((d) => (d.type === 'excel' || d.type === 'word') && d.title !== currentDocTitle),
    [docs, currentDocTitle]
  );

  const [mode, setMode] = useState<'workspace' | 'upload'>('workspace');
  const [selectedId, setSelectedId] = useState<string>(candidates[0]?.id || '');
  const [uploadedUrl, setUploadedUrl] = useState<string>('');
  const [uploadedName, setUploadedName] = useState<string>('');
  const [uploadedIsPdf, setUploadedIsPdf] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
    };
  }, [uploadedUrl]);

  const selectedDoc = useMemo(() => candidates.find((d) => d.id === selectedId) || candidates[0], [candidates, selectedId]);

  const sheetPreview = useMemo(() => {
    if (!selectedDoc || selectedDoc.type !== 'excel') return null;
    const ep = selectedDoc.payload as ExcelPayload;
    const sheet = ep.sheets.find((s) => s.id === ep.activeSheetId) || ep.sheets[0];
    if (!sheet) return null;
    const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const rowSet = new Set<number>();
    Object.keys(sheet.cells || {}).forEach((k) => {
      const m = k.match(/^[A-Z]+(\d+)$/);
      if (m && String(sheet.cells[k] || '').trim()) rowSet.add(Number(m[1]));
    });
    const rows = Array.from(rowSet).sort((a, b) => a - b).slice(0, 35);
    const activeCols = cols.filter((c) => rows.some((r) => String(sheet.cells[`${c}${r}`] || '').trim()));
    return { sheet, rows, activeCols: activeCols.length > 0 ? activeCols : ['A', 'B', 'C'] };
  }, [selectedDoc]);

  const handleUploadLocal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (uploadedUrl) URL.revokeObjectURL(uploadedUrl);
    const url = URL.createObjectURL(file);
    setUploadedUrl(url);
    setUploadedName(file.name);
    setUploadedIsPdf(file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));
  };

  const handleInsertSheetTable = () => {
    if (!sheetPreview) return;
    const trs = sheetPreview.rows
      .map((r, ri) => {
        const tds = sheetPreview.activeCols
          .map((c) => {
            const raw = sheetPreview.sheet.cells[`${c}${r}`] || '';
            const val = raw.startsWith('=') ? String(evaluateCell(raw, sheetPreview.sheet.cells) ?? raw) : raw;
            return ri === 0
              ? `<th style="padding:6px 8px;border:1px solid #cbd5e1;background:#f1f5f9;">${escapeHtml(val)}</th>`
              : `<td style="padding:6px 8px;border:1px solid #cbd5e1;">${escapeHtml(val)}</td>`;
          })
          .join('');
        return `<tr>${tds}</tr>`;
      })
      .join('');
    onInsertHtml(`<table style="width:100%;border-collapse:collapse;font-size:12px;margin:10px 0;"><tbody>${trs}</tbody></table>`);
  };

  return (
    <aside className="w-[340px] lg:w-[410px] shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Columns2 className="w-4 h-4 text-blue-600 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
            {isVi ? 'Màn hình Tham chiếu Song song' : 'Split-Screen Reference'}
          </span>
        </div>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
        <div className="flex gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px]">
          <button
            type="button"
            onClick={() => setMode('workspace')}
            className={`flex-1 py-1 rounded-md font-semibold ${mode === 'workspace' ? 'bg-white dark:bg-slate-900 shadow-2xs' : 'text-slate-500'}`}
          >
            {isVi ? 'VinaSheet / VinaDoc' : 'Workspace Docs'}
          </button>
          <button
            type="button"
            onClick={() => setMode('upload')}
            className={`flex-1 py-1 rounded-md font-semibold ${mode === 'upload' ? 'bg-white dark:bg-slate-900 shadow-2xs' : 'text-slate-500'}`}
          >
            {isVi ? 'Mở PDF / Ảnh máy tính' : 'Local PDF / Image'}
          </button>
        </div>

        {mode === 'workspace' ? (
          <select
            value={selectedDoc?.id || ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
          >
            {candidates.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.type === 'excel' ? 'VinaSheet' : 'VinaDoc'}] {d.title}
              </option>
            ))}
          </select>
        ) : (
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="w-full py-1.5 px-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:border-blue-500 flex items-center justify-center gap-1.5"
          >
            <input ref={fileRef} type="file" accept=".pdf,image/*" onChange={handleUploadLocal} className="hidden" />
            <Upload className="w-3.5 h-3.5" />
            <span className="truncate">{uploadedName || (isVi ? 'Chọn file PDF / ảnh tham khảo' : 'Open PDF / image')}</span>
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto p-3">
        {mode === 'workspace' && selectedDoc?.type === 'excel' && sheetPreview && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                {isVi ? 'Bấm vào ô để chèn số liệu' : 'Click any cell to insert'}
              </span>
              <button
                type="button"
                onClick={handleInsertSheetTable}
                className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
              >
                {isVi ? 'Chèn cả bảng' : 'Insert Table'}
              </button>
            </div>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
              <table className="w-full text-[11px] border-collapse">
                <tbody>
                  {sheetPreview.rows.map((r, ri) => (
                    <tr key={r} className={ri === 0 ? 'bg-slate-100 dark:bg-slate-800 font-bold' : 'border-t border-slate-100 dark:border-slate-800'}>
                      {sheetPreview.activeCols.map((c) => {
                        const raw = sheetPreview.sheet.cells[`${c}${r}`] || '';
                        const val = raw.startsWith('=') ? String(evaluateCell(raw, sheetPreview.sheet.cells) ?? raw) : raw;
                        return (
                          <td
                            key={c}
                            onClick={() => val && onInsertHtml(`<span>${escapeHtml(val)} </span>`)}
                            title={isVi ? 'Bấm để chèn vào VinaDoc' : 'Click to insert'}
                            className="px-2 py-1.5 border-r border-slate-100 dark:border-slate-800 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/40 font-mono tabular-nums whitespace-nowrap"
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {mode === 'workspace' && selectedDoc?.type === 'word' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                {selectedDoc.title}
              </span>
              <button
                type="button"
                onClick={() => onInsertHtml((selectedDoc.payload as WordPayload).html || '')}
                className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold flex items-center gap-1"
              >
                <Copy className="w-3 h-3" />
                {isVi ? 'Chèn nội dung' : 'Insert All'}
              </button>
            </div>
            <div
              className="prose prose-xs dark:prose-invert max-w-none p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs"
              dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml((selectedDoc.payload as WordPayload).html || '') }}
            />
          </div>
        )}

        {mode === 'upload' && uploadedUrl && (
          uploadedIsPdf ? (
            <iframe src={uploadedUrl} title="Reference PDF" className="w-full h-full min-h-[520px] rounded-lg border border-slate-200 dark:border-slate-800" />
          ) : (
            <img src={uploadedUrl} alt={uploadedName} className="w-full rounded-lg border border-slate-200 dark:border-slate-800 object-contain" />
          )
        )}

        {mode === 'upload' && !uploadedUrl && (
          <div className="py-16 text-center text-xs text-slate-400">
            {isVi ? 'Mở file PDF hoặc ảnh hợp đồng gốc để vừa xem vừa gõ báo cáo bên phải.' : 'Open a local PDF or image to view side-by-side.'}
          </div>
        )}
      </div>
    </aside>
  );
};

// ============================================================================
// 8. QUICK HIGHLIGHT & ACTION REVIEW CHECKLIST DRAWER (0đ)
// ============================================================================
export type ReviewTagKind = 'verify_data' | 'boss_approve' | 'add_appendix' | 'legal_check';

export interface QuickReviewItem {
  id: string;
  tag: ReviewTagKind;
  quote: string;
  note: string;
  done: boolean;
  createdAt: number;
}

const REVIEW_TAGS: Record<ReviewTagKind, { labelVi: string; labelEn: string; bgHex: string; textCls: string }> = {
  verify_data: { labelVi: 'Cần xác nhận số liệu', labelEn: 'Verify Data', bgHex: '#fef08a', textCls: 'text-amber-700 dark:text-amber-400' },
  boss_approve: { labelVi: 'Chờ sếp duyệt', labelEn: 'Needs Approval', bgHex: '#bfdbfe', textCls: 'text-blue-700 dark:text-blue-400' },
  add_appendix: { labelVi: 'Bổ sung phụ lục', labelEn: 'Add Appendix', bgHex: '#e0e7ff', textCls: 'text-indigo-700 dark:text-indigo-400' },
  legal_check: { labelVi: 'Rà soát pháp lý', labelEn: 'Legal Check', bgHex: '#fecdd3', textCls: 'text-rose-700 dark:text-rose-400' },
};

export const QuickReviewChecklistDrawer: React.FC<{
  lang: AppLanguage;
  docKey: string;
  getSelectedText: () => string;
  onHighlightSelection: (markId: string, bgHex: string) => void;
  onJumpToMark: (markId: string) => void;
  onClearAllMarks: () => void;
  onClose: () => void;
}> = ({ lang, docKey, getSelectedText, onHighlightSelection, onJumpToMark, onClearAllMarks, onClose }) => {
  const isVi = lang === 'vi';
  const storageKey = `vinaoffice_quick_review_${docKey.slice(0, 48)}`;
  const [items, setItems] = useState<QuickReviewItem[]>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as QuickReviewItem[]) : [];
    } catch {
      return [];
    }
  });
  const [noteInput, setNoteInput] = useState('');
  const [filter, setFilter] = useState<'all' | 'open' | 'done'>('all');

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items, storageKey]);

  const handleTagSelection = (tag: ReviewTagKind) => {
    const selected = getSelectedText().trim();
    const id = `rv_${Date.now()}`;
    if (selected) {
      onHighlightSelection(id, REVIEW_TAGS[tag].bgHex);
    }
    const quote = selected || noteInput.trim() || (isVi ? 'Ghi chú tại đoạn đang soạn' : 'Inline review note');
    setItems((prev) => [
      {
        id,
        tag,
        quote: quote.slice(0, 140),
        note: noteInput.trim(),
        done: false,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
    setNoteInput('');
  };

  const visibleItems = items.filter((i) => (filter === 'open' ? !i.done : filter === 'done' ? i.done : true));
  const openCount = items.filter((i) => !i.done).length;

  return (
    <aside className="w-[310px] shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col h-full overflow-hidden">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Highlighter className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
            {isVi ? `Đọc soát & Việc tồn đọng (${openCount})` : `Review Checklist (${openCount})`}
          </span>
        </div>
        <button type="button" onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
        <div className="text-[11px] text-slate-500 leading-snug">
          {isVi
            ? 'Bôi đen đoạn văn bản trong VinaDoc rồi bấm 1 nút bên dưới để tô sáng & thêm vào danh sách việc cần xử lý:'
            : 'Highlight text in VinaDoc and tap a tag below to mark & track it:'}
        </div>
        <input
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder={isVi ? 'Ghi chú ngắn kèm theo (tùy chọn)...' : 'Optional note...'}
          className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
        />
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(REVIEW_TAGS) as ReviewTagKind[]).map((tagKey) => (
            <button
              key={tagKey}
              type="button"
              onClick={() => handleTagSelection(tagKey)}
              className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-slate-400 text-[11px] font-semibold text-left flex items-center gap-1.5 bg-white dark:bg-slate-800"
            >
              <Plus className="w-3 h-3 shrink-0" />
              <span className="truncate">{isVi ? REVIEW_TAGS[tagKey].labelVi : REVIEW_TAGS[tagKey].labelEn}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
        <div className="flex gap-1">
          {(['all', 'open', 'done'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-2 py-0.5 rounded font-semibold ${
                filter === f ? 'bg-slate-900 dark:bg-blue-600 text-white' : 'text-slate-500'
              }`}
            >
              {f === 'all' ? (isVi ? 'Tất cả' : 'All') : f === 'open' ? (isVi ? 'Chưa xong' : 'Open') : isVi ? 'Xong' : 'Done'}
            </button>
          ))}
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClearAllMarks}
            className="text-rose-600 hover:underline flex items-center gap-1 font-medium"
            title={isVi ? 'Gỡ toàn bộ màu tô đánh dấu trong tài liệu trước khi in/gửi' : 'Remove highlight marks'}
          >
            <Eraser className="w-3 h-3" />
            {isVi ? 'Gỡ vệt tô' : 'Clear marks'}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {visibleItems.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            {isVi ? 'Chưa có mục đọc soát nào.' : 'No review items yet.'}
          </div>
        ) : (
          visibleItems.map((it) => {
            const meta = REVIEW_TAGS[it.tag];
            return (
              <div
                key={it.id}
                className={`p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1.5 ${
                  it.done ? 'opacity-60 bg-slate-50 dark:bg-slate-900/50' : 'bg-white dark:bg-slate-900'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
                    className="flex items-center gap-1.5 text-[11px] font-bold text-left"
                  >
                    {it.done ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    ) : (
                      <Circle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className={meta.textCls}>{isVi ? meta.labelVi : meta.labelEn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))}
                    className="text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpToMark(it.id)}
                  className="text-left text-xs text-slate-700 dark:text-slate-300 hover:text-blue-600 line-clamp-2 w-full"
                >
                  “{it.quote}”
                </button>
                {it.note && <div className="text-[11px] text-slate-500 italic">{it.note}</div>}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};
