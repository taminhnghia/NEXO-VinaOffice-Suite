import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  FileSignature,
  Link2,
  Palette,
  QrCode,
  Smartphone,
  Workflow,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';
import { VinaBulkSignPanel, VinaFormQrPanel } from './VinaFormAndBulkSignPanels';
import { VinaAutomatePanel, VinaKnowledgePanel } from './VinaKnowledgeAndAutomatePanels';
import { VinaBrandAuditPanel, VinaPhoneScanPanel } from './VinaPhoneScanAndBrandAuditPanels';

export type VinaNextTabId =
  | 'vinaform'
  | 'bulksign'
  | 'knowledge'
  | 'automate'
  | 'phonescan'
  | 'brandaudit';

interface VinaNextSuiteViewProps {
  lang: AppLanguage;
  initialTab?: VinaNextTabId;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
  onClose?: () => void;
  onShareLink?: (tabId: VinaNextTabId) => void;
}

export const VinaNextSuiteView: React.FC<VinaNextSuiteViewProps> = ({
  lang,
  initialTab = 'vinaform',
  allDocs,
  onOpenDoc,
  onCreateWordDoc,
  onCreateExcelDoc,
  onUpdateDocPayload,
  onClose,
  onShareLink,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaNextTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const tabs: { id: VinaNextTabId; icon: React.ComponentType<{ className?: string }>; label: string; short: string }[] = [
    {
      id: 'vinaform',
      icon: QrCode,
      label: isVi ? 'VinaForm & QR' : 'VinaForm QR',
      short: isVi ? 'Thu thập QR' : 'QR Intake',
    },
    {
      id: 'bulksign',
      icon: FileSignature,
      label: isVi ? 'Ký số hàng loạt' : 'Bulk e-Sign',
      short: isVi ? 'Ký hàng loạt' : 'Bulk Sign',
    },
    {
      id: 'knowledge',
      icon: BookOpen,
      label: isVi ? 'VinaKnowledge AI' : 'VinaKnowledge',
      short: isVi ? 'Tra cứu kho' : 'Corpus Q&A',
    },
    {
      id: 'automate',
      icon: Workflow,
      label: isVi ? 'VinaAutomate' : 'VinaAutomate',
      short: isVi ? 'Tự động hóa' : 'Automations',
    },
    {
      id: 'phonescan',
      icon: Smartphone,
      label: isVi ? 'Quét ĐT → Máy tính' : 'Phone QR Scan',
      short: isVi ? 'Quét ĐT' : 'Phone Scan',
    },
    {
      id: 'brandaudit',
      icon: Palette,
      label: isVi ? 'Kiểm định Thương hiệu' : 'Brand Auditor',
      short: isVi ? 'Chuẩn thương hiệu' : 'Brand Guard',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 pb-24 lg:pb-8 space-y-5">
      {/* Header & Horizontal Segmented Module Tabs */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {isVi ? 'Hệ sinh thái Đột phá VinaNext Pro' : 'VinaNext Pro Breakthrough Suite'}
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5">
              {isVi
                ? '6 Công cụ Tự động hóa & AI Toàn diện cho Văn phòng Hiện đại'
                : '6 Enterprise Automation & AI Modules'}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span className="text-xs text-slate-500 tabular-nums">
              {allDocs.length} {isVi ? 'tài liệu đang liên kết' : 'linked workspace documents'}
            </span>
            {onShareLink && (
              <button
                type="button"
                onClick={() => onShareLink(activeTab)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
                title="Sao chép link công cụ này"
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

        {/* Clean Single-Line Scrollable Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 min-h-[42px] rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 border ${
                  active
                    ? 'bg-emerald-800 dark:bg-emerald-600 text-white border-emerald-800 dark:border-emerald-600 shadow-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Feature Workspace */}
      <div>
        {activeTab === 'vinaform' && (
          <VinaFormQrPanel
            lang={lang}
            onCreateExcelDoc={onCreateExcelDoc}
            onCreateWordDoc={onCreateWordDoc}
          />
        )}
        {activeTab === 'bulksign' && (
          <VinaBulkSignPanel
            lang={lang}
            allDocs={allDocs}
            onCreateExcelDoc={onCreateExcelDoc}
            onCreateWordDoc={onCreateWordDoc}
          />
        )}
        {activeTab === 'knowledge' && (
          <VinaKnowledgePanel
            lang={lang}
            allDocs={allDocs}
            onOpenDoc={onOpenDoc}
          />
        )}
        {activeTab === 'automate' && (
          <VinaAutomatePanel
            lang={lang}
            onCreateExcelDoc={onCreateExcelDoc}
            onCreateWordDoc={onCreateWordDoc}
          />
        )}
        {activeTab === 'phonescan' && (
          <VinaPhoneScanPanel
            lang={lang}
            onCreateWordDoc={onCreateWordDoc}
            onCreateExcelDoc={onCreateExcelDoc}
          />
        )}
        {activeTab === 'brandaudit' && (
          <VinaBrandAuditPanel
            lang={lang}
            allDocs={allDocs}
            onOpenDoc={onOpenDoc}
            onUpdateDocPayload={onUpdateDocPayload}
          />
        )}
      </div>
    </div>
  );
};
