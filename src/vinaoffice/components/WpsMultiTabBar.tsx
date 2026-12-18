import React, { useState } from 'react';
import {
  Columns2,
  FileSpreadsheet,
  FileText,
  FolderUp,
  Home,
  Pin,
  PinOff,
  Plus,
  Presentation,
  X,
} from 'lucide-react';
import type { AppLanguage, DocType, OfficeDocument } from '../types';
import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';

export interface WpsMultiTabBarProps {
  lang: AppLanguage;
  openTabs: OfficeDocument[];
  activeDocId: string | null;
  pinnedTabIds: string[];
  splitDocId: string | null;
  onSelectTab: (docId: string) => void;
  onCloseTab: (docId: string) => void;
  onTogglePinTab: (docId: string) => void;
  onToggleSplitView: (docId?: string | null) => void;
  onCreateDoc: (type: DocType) => void;
  onOpenLocalFile: () => void;
  onGoHome: () => void;
}

export const WpsMultiTabBar: React.FC<WpsMultiTabBarProps> = ({
  lang,
  openTabs,
  activeDocId,
  pinnedTabIds,
  splitDocId,
  onSelectTab,
  onCloseTab,
  onTogglePinTab,
  onToggleSplitView,
  onCreateDoc,
  onOpenLocalFile,
  onGoHome,
}) => {
  const isVi = lang === 'vi';
  const [newMenuOpen, setNewMenuOpen] = useState(false);

  const sortedTabs = [...openTabs].sort((a, b) => {
    const aPinned = pinnedTabIds.includes(a.id) ? 0 : 1;
    const bPinned = pinnedTabIds.includes(b.id) ? 0 : 1;
    return aPinned - bPinned;
  });

  const getTabIcon = (type: DocType) => {
    if (type === 'excel') return <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />;
    if (type === 'ppt') return <Presentation className="w-3.5 h-3.5 text-orange-600 dark:text-orange-400 shrink-0" />;
    return <FileText className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />;
  };

  const otherTabs = sortedTabs.filter((d) => d.id !== activeDocId);

  return (
    <div className="no-print h-9 px-2 bg-slate-100/95 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 shrink-0 select-none">
      {/* Home Tab */}
      <button
        type="button"
        onClick={onGoHome}
        title={isVi ? 'Về Không gian làm việc (Hub)' : 'Back to Workspace Hub'}
        className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 transition-colors shrink-0 whitespace-nowrap"
      >
        <Home className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
        <span className="hidden sm:inline">Hub</span>
      </button>

      <div className="w-px h-4 bg-slate-300 dark:bg-slate-700 mx-0.5 shrink-0" />

      {/* Scrollable Multi-Document Tabs */}
      <div className="flex-1 flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
        {sortedTabs.map((doc) => {
          const isActive = doc.id === activeDocId;
          const isPinned = pinnedTabIds.includes(doc.id);
          const isSplit = doc.id === splitDocId;

          return (
            <div
              key={doc.id}
              onClick={() => onSelectTab(doc.id)}
              role="tab"
              aria-selected={isActive}
              title={doc.title}
              className={`group flex items-center gap-1.5 h-7 px-2.5 rounded-t-md border text-xs cursor-pointer transition-colors shrink-0 max-w-[190px] ${
                isActive
                  ? 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 border-b-white dark:border-b-slate-900 text-slate-900 dark:text-white font-semibold shadow-2xs'
                  : 'bg-slate-200/60 dark:bg-slate-900/50 border-transparent hover:bg-white/80 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-400'
              }`}
            >
              {getTabIcon(doc.type)}
              <span className="truncate">{doc.title || (isVi ? 'Không tiêu đề' : 'Untitled')}</span>
              {isSplit && (
                <span className="text-[9.5px] font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                  2P
                </span>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onTogglePinTab(doc.id);
                }}
                title={isPinned ? (isVi ? 'Bỏ ghim tab' : 'Unpin tab') : isVi ? 'Ghim tab lên đầu' : 'Pin tab'}
                className={`p-0.5 rounded transition-opacity ${
                  isPinned
                    ? 'text-blue-600 dark:text-blue-400 opacity-100'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 opacity-0 group-hover:opacity-100'
                }`}
              >
                {isPinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
              </button>
              {!isPinned && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(doc.id);
                  }}
                  title={isVi ? 'Đóng tab' : 'Close tab'}
                  className="p-0.5 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}

        {/* New Tab Dropdown (+) */}
        <div className="relative shrink-0">
          <button
            type="button"
            onClick={() => setNewMenuOpen((v) => !v)}
            title={isVi ? 'Mở tab tài liệu mới' : 'New document tab'}
            className="w-7 h-7 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>

          {newMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setNewMenuOpen(false)} />
              <div className="absolute left-0 top-8 z-50 w-52 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    onCreateDoc('word');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <FileText className="w-3.5 h-3.5 text-blue-600" />
                  <span>{isVi ? 'Tạo tab VinaDoc mới' : 'New VinaDoc Tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    onCreateDoc('excel');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{isVi ? 'Tạo tab VinaSheet mới' : 'New VinaSheet Tab'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    onCreateDoc('ppt');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-slate-800 dark:text-slate-200 font-medium"
                >
                  <Presentation className="w-3.5 h-3.5 text-orange-600" />
                  <span>{isVi ? 'Tạo tab VinaSlide mới' : 'New VinaSlide Tab'}</span>
                </button>
                <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                <button
                  type="button"
                  onClick={() => {
                    setNewMenuOpen(false);
                    onOpenLocalFile();
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold"
                >
                  <FolderUp className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Mở tệp từ máy tính...' : 'Open from PC...'}</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Right Action: Split-View Dual-Document Comparison */}
      <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            if (splitDocId) {
              onToggleSplitView(null);
            } else {
              const candidate = otherTabs[0]?.id || activeDocId;
              onToggleSplitView(candidate);
            }
          }}
          title={
            isVi
              ? 'Chia đôi màn hình để đối chiếu 2 tài liệu cùng lúc (Split-View)'
              : 'Toggle Split-View side-by-side document comparison'
          }
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
            splitDocId
              ? 'bg-indigo-600 text-white'
              : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
          }`}
        >
          <Columns2 className="w-3.5 h-3.5" />
          <span className="hidden md:inline">
            {splitDocId ? (isVi ? 'Đóng chia đôi' : 'Close Split') : isVi ? 'Chia đôi 2 tệp' : 'Split View'}
          </span>
        </button>
      </div>
    </div>
  );
};

export const WpsSplitDocumentPane: React.FC<{
  lang: AppLanguage;
  doc: OfficeDocument;
  allDocs: OfficeDocument[];
  onChangeDoc: (docId: string) => void;
  onPromoteToMain: (docId: string) => void;
  onClose: () => void;
}> = ({ lang, doc, allDocs, onChangeDoc, onPromoteToMain, onClose }) => {
  const isVi = lang === 'vi';

  return (
    <aside className="hidden lg:flex w-[42%] max-w-[560px] min-w-[340px] flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 overflow-hidden">
      <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <Columns2 className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <select
            value={doc.id}
            onChange={(e) => onChangeDoc(e.target.value)}
            className="flex-1 min-w-0 text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md px-2 py-1 text-slate-800 dark:text-slate-200 truncate"
          >
            {allDocs.map((d) => (
              <option key={d.id} value={d.id}>
                [{d.type === 'word' ? 'Doc' : d.type === 'excel' ? 'Sheet' : 'Slide'}] {d.title}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onPromoteToMain(doc.id)}
            className="px-2 py-1 rounded-md text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 whitespace-nowrap"
          >
            {isVi ? 'Chỉnh sửa chính' : 'Edit Main'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            title={isVi ? 'Đóng khung đối chiếu' : 'Close Split Pane'}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 bg-slate-50/70 dark:bg-slate-950/60">
        {doc.type === 'word' && (
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-2xs prose prose-sm dark:prose-invert max-w-none text-[13px] leading-relaxed"
            dangerouslySetInnerHTML={{
              __html: sanitizeDocumentHtml((doc.payload as { html?: string })?.html || '<p></p>'),
            }}
          />
        )}

        {doc.type === 'excel' && (() => {
          const payload = doc.payload as {
            sheets?: { id: string; name: string; cells: Record<string, string> }[];
            activeSheetId?: string;
          };
          const sheet = payload.sheets?.find((s) => s.id === payload.activeSheetId) || payload.sheets?.[0];
          const cols = ['A', 'B', 'C', 'D', 'E', 'F'];
          const rows = Array.from({ length: 24 }, (_, idx) => idx + 1);
          return (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-auto shadow-2xs">
              <div className="px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                {sheet?.name || 'Sheet1'} · {isVi ? 'Chế độ đối chiếu nhanh' : 'Reference View'}
              </div>
              <table className="w-full border-collapse text-[11.5px] font-mono tabular-nums">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-800">
                    <th className="border border-slate-200 dark:border-slate-700 px-1.5 py-1 text-slate-400 w-7">#</th>
                    {cols.map((c) => (
                      <th key={c} className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-600 dark:text-slate-300 font-semibold">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r}>
                      <td className="border border-slate-200 dark:border-slate-700 px-1.5 py-1 text-center text-slate-400 bg-slate-50 dark:bg-slate-950">
                        {r}
                      </td>
                      {cols.map((c) => (
                        <td key={c} className="border border-slate-200 dark:border-slate-700 px-2 py-1 text-slate-800 dark:text-slate-200 max-w-[120px] truncate">
                          {sheet?.cells?.[`${c}${r}`] || ''}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })()}

        {doc.type === 'ppt' && (() => {
          const payload = doc.payload as {
            slides?: { id: string; title: string; elements: { id: string; content: string }[]; speakerNotes?: string }[];
          };
          return (
            <div className="space-y-3">
              {(payload.slides || []).map((s, idx) => (
                <div
                  key={s.id}
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-1.5"
                >
                  <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400 tabular-nums">
                    Slide {idx + 1} · {s.title}
                  </div>
                  <div className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap space-y-1">
                    {s.elements.map((el) => (
                      <p key={el.id} className="leading-snug">
                        {el.content}
                      </p>
                    ))}
                  </div>
                  {s.speakerNotes && (
                    <div className="pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500">
                      {s.speakerNotes}
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })()}
      </div>
    </aside>
  );
};
