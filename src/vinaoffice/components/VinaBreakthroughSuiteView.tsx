import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Building2,
  Database,
  Link2,
  Mic,
  ShieldCheck,
  Users,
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
  LiveMultiCursorCollabPanel,
  SpeakerDiarizationPanel,
  VietnamLegalESignPanel,
} from './VinaBreakthroughPanelsA';
import {
  LiveSheetDataLinkPanel,
  OfflineVaultSyncPanel,
  VietnamTaxLookupPanel,
} from './VinaBreakthroughPanelsB';

export type VinaBreakthroughTabId =
  | 'live_collab'
  | 'legal_esign'
  | 'speaker_diarize'
  | 'live_link'
  | 'tax_lookup'
  | 'offline_vault';

interface VinaBreakthroughSuiteViewProps {
  lang: AppLanguage;
  user: User | null;
  initialTab?: VinaBreakthroughTabId;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onUpdateDocPayload: (docId: string, nextPayload: WordPayload | ExcelPayload | PptPayload) => void;
  onClose?: () => void;
  onShareLink?: (tabId: VinaBreakthroughTabId) => void;
}

const TABS: {
  id: VinaBreakthroughTabId;
  icon: React.FC<{ className?: string }>;
  labelVi: string;
  labelEn: string;
}[] = [
  { id: 'live_collab', icon: Users, labelVi: 'Cộng tác Đa con trỏ', labelEn: 'Live Collab' },
  { id: 'legal_esign', icon: ShieldCheck, labelVi: 'Ký số SmartCA · USB', labelEn: 'Legal e-Sign' },
  { id: 'speaker_diarize', icon: Mic, labelVi: 'Bóc băng Tách người nói', labelEn: 'Speaker Diarize' },
  { id: 'live_link', icon: Link2, labelVi: 'Liên kết Dữ liệu Sống', labelEn: 'Live Data Link' },
  { id: 'tax_lookup', icon: Building2, labelVi: 'Tra cứu MST Doanh nghiệp', labelEn: 'VN Tax Lookup' },
  { id: 'offline_vault', icon: Database, labelVi: 'Ngoại tuyến IndexedDB', labelEn: 'Offline Vault' },
];

export const VinaBreakthroughSuiteView: React.FC<VinaBreakthroughSuiteViewProps> = ({
  lang,
  user,
  initialTab = 'live_collab',
  allDocs,
  onOpenDoc,
  onCreateWordDoc,
  onCreateExcelDoc,
  onUpdateDocPayload,
  onClose,
  onShareLink,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaBreakthroughTabId>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 pb-24 lg:pb-8 space-y-5">
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              {isVi ? 'Trung tâm Công nghệ Thế hệ Mới · VinaOffice' : 'Next-Gen Capabilities · VinaOffice'}
            </div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white mt-0.5">
              {isVi
                ? '6 Công nghệ Vượt trội — Cộng tác · Ký số Pháp lý · Phân tách Giọng · Dữ liệu Sống'
                : '6 Breakthrough Modules — Live Collab · Legal e-Sign · Diarization · Live Links'}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <span className="text-xs text-slate-500 tabular-nums">
              {allDocs.length} {isVi ? 'tài liệu sẵn sàng kết nối' : 'connected documents'}
            </span>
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
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-t-lg text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-blue-600 text-blue-700 dark:text-blue-300 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{isVi ? tab.labelVi : tab.labelEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {activeTab === 'live_collab' && (
        <LiveMultiCursorCollabPanel
          lang={lang}
          user={user}
          allDocs={allDocs}
          onOpenDoc={onOpenDoc}
          onUpdateDocPayload={onUpdateDocPayload}
        />
      )}
      {activeTab === 'legal_esign' && (
        <VietnamLegalESignPanel
          lang={lang}
          allDocs={allDocs}
          onUpdateDocPayload={onUpdateDocPayload}
          onOpenDoc={onOpenDoc}
        />
      )}
      {activeTab === 'speaker_diarize' && (
        <SpeakerDiarizationPanel
          lang={lang}
          onCreateWordDoc={onCreateWordDoc}
          onCreateExcelDoc={onCreateExcelDoc}
        />
      )}
      {activeTab === 'live_link' && (
        <LiveSheetDataLinkPanel
          lang={lang}
          allDocs={allDocs}
          onOpenDoc={onOpenDoc}
          onUpdateDocPayload={onUpdateDocPayload}
        />
      )}
      {activeTab === 'tax_lookup' && (
        <VietnamTaxLookupPanel lang={lang} onCreateWordDoc={onCreateWordDoc} />
      )}
      {activeTab === 'offline_vault' && (
        <OfflineVaultSyncPanel lang={lang} allDocs={allDocs} onOpenDoc={onOpenDoc} />
      )}
    </div>
  );
};
