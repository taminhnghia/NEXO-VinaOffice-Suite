import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Calculator,
  CalendarRange,
  Database,
  FileCheck2,
  GitFork,
  Link2,
  Mic,
  Scissors,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import {
  SmartCanvasBlocksPanel,
  SmartTimelineGanttPanel,
} from './VinaUltraSmartCanvasPanels';
import {
  PresenterCoachPanel,
  VinaQueryEtlPanel,
} from './VinaUltraQueryCoachPanels';
import {
  CalcSolverPanel,
  HybridPdfAndStylesPanel,
} from './VinaUltraHybridSolverPanels';
import {
  FocusReaderHighlighterPanel,
  MindMapStudioPanel,
  SheetSplitMergePanel,
} from './VinaUltraSplitReaderPanels';

export type VinaUltraTabId =
  | 'smartcanvas'
  | 'timeline'
  | 'vinaquery'
  | 'coach'
  | 'hybridpdf'
  | 'solver'
  | 'splitmerge'
  | 'focusreader'
  | 'mindmap';

export interface VinaUltraSuiteViewProps {
  lang: AppLanguage;
  initialTab?: VinaUltraTabId;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreatePptDoc: (title: string, payload: PptPayload, folder?: string) => void;
  onUpdateWordDoc: (docId: string, nextPayload: WordPayload) => void;
  onClose?: () => void;
  onShareLink?: (tabId: VinaUltraTabId) => void;
}

const ULTRA_TABS: {
  id: VinaUltraTabId;
  icon: React.FC<{ className?: string }>;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'smartcanvas', icon: Sparkles, labelVi: 'Smart Blocks (@)', labelEn: 'Smart Blocks' },
  { id: 'mindmap', icon: GitFork, labelVi: 'MindMap 2 chiều', labelEn: '2-Way MindMap' },
  { id: 'splitmerge', icon: Scissors, labelVi: 'Tách / Gộp Sheet', labelEn: 'Split / Merge' },
  { id: 'vinaquery', icon: Database, labelVi: 'VinaQuery ETL', labelEn: 'VinaQuery ETL' },
  { id: 'timeline', icon: CalendarRange, labelVi: 'Timeline Gantt', labelEn: 'Timeline Gantt' },
  { id: 'coach', icon: Mic, labelVi: 'Presenter Coach', labelEn: 'Presenter Coach' },
  { id: 'hybridpdf', icon: FileCheck2, labelVi: 'Hybrid PDF & Style', labelEn: 'Hybrid PDF' },
  { id: 'solver', icon: Calculator, labelVi: 'Calc Solver', labelEn: 'Calc Solver' },
  { id: 'focusreader', icon: BookOpen, labelVi: 'Đọc tập trung', labelEn: 'Focus Reader' },
];

export const VinaUltraSuiteView: React.FC<VinaUltraSuiteViewProps> = ({
  lang,
  initialTab = 'smartcanvas',
  allDocs,
  onCreateWordDoc,
  onCreateExcelDoc,
  onCreatePptDoc,
  onUpdateWordDoc,
  onClose,
  onShareLink,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaUltraTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Header & Single-Row Scrollable Tab Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {isVi
                ? 'VinaUltra · Bộ 9 Siêu Công cụ Văn phòng Tiên tiến'
                : 'VinaUltra · 9 Advanced Office Productivity Tools'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isVi
                ? 'Hội tụ 9 bộ công cụ văn phòng tiên tiến nhất — tự động hóa soạn thảo, xử lý bảng tính, sơ đồ tư duy và đọc tập trung ngay trên VinaOffice.'
                : '9 advanced office productivity tools — smart blocks, data ETL, mind mapping, solver, and focus reader built natively into VinaOffice.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {onShareLink && (
              <button
                type="button"
                onClick={() => onShareLink(activeTab)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <Link2 className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Chia sẻ' : 'Share'}</span>
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100"
              >
                <X className="w-3.5 h-3.5" />
                <span>{isVi ? 'Đóng' : 'Close'}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 border-b border-slate-200 dark:border-slate-800">
          {ULTRA_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-emerald-700 text-emerald-800 dark:text-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-slate-800/40'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isVi ? tab.labelVi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Panel */}
      <div>
        {activeTab === 'smartcanvas' && (
          <SmartCanvasBlocksPanel
            lang={lang}
            allDocs={allDocs}
            onCreateWordDoc={onCreateWordDoc}
            onUpdateWordDoc={onUpdateWordDoc}
          />
        )}
        {activeTab === 'timeline' && (
          <SmartTimelineGanttPanel lang={lang} onCreateExcelDoc={onCreateExcelDoc} />
        )}
        {activeTab === 'vinaquery' && (
          <VinaQueryEtlPanel lang={lang} onCreateExcelDoc={onCreateExcelDoc} />
        )}
        {activeTab === 'coach' && (
          <PresenterCoachPanel
            lang={lang}
            allDocs={allDocs}
            onCreateWordDoc={onCreateWordDoc}
          />
        )}
        {activeTab === 'hybridpdf' && (
          <HybridPdfAndStylesPanel
            lang={lang}
            allDocs={allDocs}
            onCreateWordDoc={onCreateWordDoc}
            onCreateExcelDoc={onCreateExcelDoc}
            onUpdateWordDoc={onUpdateWordDoc}
          />
        )}
        {activeTab === 'solver' && (
          <CalcSolverPanel lang={lang} onCreateExcelDoc={onCreateExcelDoc} />
        )}
        {activeTab === 'splitmerge' && (
          <SheetSplitMergePanel
            lang={lang}
            allDocs={allDocs}
            onCreateExcelDoc={onCreateExcelDoc}
          />
        )}
        {activeTab === 'focusreader' && (
          <FocusReaderHighlighterPanel
            lang={lang}
            allDocs={allDocs}
            onCreateWordDoc={onCreateWordDoc}
          />
        )}
        {activeTab === 'mindmap' && (
          <MindMapStudioPanel
            lang={lang}
            allDocs={allDocs}
            onCreateWordDoc={onCreateWordDoc}
            onCreatePptDoc={onCreatePptDoc}
          />
        )}
      </div>
    </div>
  );
};
