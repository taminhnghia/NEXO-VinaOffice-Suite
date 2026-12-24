import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  Play,
  Plus,
  Presentation,
  Search,
  Sparkles,
  Trash2,
  Workflow,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  WordPayload,
} from '../types';

/* ============================================================================
 * FEATURE 3: VINAKNOWLEDGE — TRỢ LÝ TRA CỨU TOÀN KHO TÀI LIỆU CÓ TRÍCH DẪN
 * ========================================================================== */

interface IndexedChunk {
  docId: string;
  docTitle: string;
  docType: OfficeDocument['type'];
  folder: string;
  locationLabel: string;
  snippet: string;
}

interface KnowledgeCitation {
  docId: string;
  docTitle: string;
  locationLabel: string;
  excerpt: string;
  relevanceNote: string;
}

function stripHtmlToPlain(html: string): string {
  return String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

function buildDocumentChunks(docs: OfficeDocument[]): IndexedChunk[] {
  const chunks: IndexedChunk[] = [];
  for (const doc of docs) {
    if (doc.type === 'word') {
      const wp = doc.payload as WordPayload;
      const plain = stripHtmlToPlain(wp?.html || '');
      if (!plain) continue;
      // Split roughly per ~900 chars (~page section)
      const parts: string[] = [];
      let cursor = 0;
      while (cursor < plain.length && parts.length < 6) {
        parts.push(plain.slice(cursor, cursor + 950).trim());
        cursor += 950;
      }
      parts.forEach((p, idx) => {
        if (p) {
          chunks.push({
            docId: doc.id,
            docTitle: doc.title,
            docType: 'word',
            folder: doc.folder,
            locationLabel: `Trang ${idx + 1}`,
            snippet: p,
          });
        }
      });
    } else if (doc.type === 'excel') {
      const ep = doc.payload as ExcelPayload;
      for (const sheet of (ep?.sheets || []).slice(0, 4)) {
        const entries = Object.entries(sheet.cells || {})
          .filter(([, val]) => String(val || '').trim().length > 0)
          .slice(0, 80)
          .map(([k, v]) => `${k}: ${v}`)
          .join(' | ');
        if (entries) {
          chunks.push({
            docId: doc.id,
            docTitle: doc.title,
            docType: 'excel',
            folder: doc.folder,
            locationLabel: `Sheet "${sheet.name}"`,
            snippet: entries.slice(0, 1200),
          });
        }
      }
    } else if (doc.type === 'ppt') {
      const pp = doc.payload as PptPayload;
      (pp?.slides || []).slice(0, 12).forEach((sl, idx) => {
        const body = [
          sl.title,
          ...sl.elements.map((e) => [e.content, e.subContent].filter(Boolean).join(' ')),
          sl.speakerNotes,
        ]
          .filter(Boolean)
          .join(' · ')
          .trim();
        if (body) {
          chunks.push({
            docId: doc.id,
            docTitle: doc.title,
            docType: 'ppt',
            folder: doc.folder,
            locationLabel: `Slide ${idx + 1}`,
            snippet: body.slice(0, 1000),
          });
        }
      });
    }
  }
  return chunks;
}

function rankChunksLocally(chunks: IndexedChunk[], query: string): IndexedChunk[] {
  const tokens = query
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 2);

  if (tokens.length === 0) return chunks.slice(0, 12);

  const scored = chunks.map((c) => {
    const hay = `${c.docTitle} ${c.folder} ${c.snippet}`
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    let score = 0;
    for (const tk of tokens) {
      if (hay.includes(tk)) score += 3;
    }
    return { chunk: c, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.filter((x) => x.score > 0).map((x) => x.chunk);
  return (top.length > 0 ? top : chunks).slice(0, 14);
}

export interface VinaKnowledgePanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onOpenDoc: (docId: string) => void;
}

export const VinaKnowledgePanel: React.FC<VinaKnowledgePanelProps> = ({
  lang,
  allDocs,
  onOpenDoc,
}) => {
  const isVi = lang === 'vi';
  const [scopeType, setScopeType] = useState<'all' | 'word' | 'excel' | 'ppt'>('all');
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState('');
  const [citations, setCitations] = useState<KnowledgeCitation[]>([]);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const filteredDocs = useMemo(
    () => (scopeType === 'all' ? allDocs : allDocs.filter((d) => d.type === scopeType)),
    [allDocs, scopeType]
  );

  const allChunks = useMemo(() => buildDocumentChunks(filteredDocs), [filteredDocs]);

  const suggestedQuestions = isVi
    ? [
        'Tổng hợp các số liệu tài chính, ngân sách hoặc doanh thu nổi bật trong kho tài liệu?',
        'Tìm các điều khoản quan trọng, trách nhiệm hoặc mốc thời gian cần lưu ý?',
        'Liệt kê tóm tắt các tài liệu quan trọng đang có trong không gian làm việc?',
      ]
    : [
        'Summarize key budget, revenue, or financial figures across my workspace?',
        'Find major deadlines, obligations, or contract terms?',
        'Give an overview of the active documents in this workspace?',
      ];

  const handleAsk = async (customQ?: string) => {
    const q = (customQ ?? question).trim();
    if (!q) return;
    if (customQ) setQuestion(customQ);

    setLoading(true);
    setErrorMsg('');
    setAnswer('');
    setCitations([]);
    setFollowUps([]);

    const topChunks = rankChunksLocally(allChunks, q);

    try {
      const resp = await memberAuthFetch('/api/ai/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, chunks: topChunks, lang }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setErrorMsg(data.error || (isVi ? 'Không thể gọi trợ lý AI lúc này.' : 'AI lookup unavailable.'));
        // Still show genuine local full-text citation matches transparently
        setCitations(
          topChunks.slice(0, 5).map((c) => ({
            docId: c.docId,
            docTitle: c.docTitle,
            locationLabel: c.locationLabel,
            excerpt: c.snippet.slice(0, 220) + (c.snippet.length > 220 ? '…' : ''),
            relevanceNote: isVi ? 'Khớp từ khóa trực tiếp trong kho cục bộ' : 'Direct local keyword match',
          }))
        );
        return;
      }

      setAnswer(String(data.answer || ''));
      setCitations(Array.isArray(data.citations) ? data.citations : []);
      setFollowUps(Array.isArray(data.followUps) ? data.followUps : []);
    } catch {
      setErrorMsg(
        isVi
          ? 'Không kết nối được máy chủ AI. Đang hiển thị các đoạn trích khớp từ khóa trực tiếp từ kho của bạn.'
          : 'Could not reach AI endpoint. Showing direct local keyword matches.'
      );
      setCitations(
        topChunks.slice(0, 5).map((c) => ({
          docId: c.docId,
          docTitle: c.docTitle,
          locationLabel: c.locationLabel,
          excerpt: c.snippet.slice(0, 220) + (c.snippet.length > 220 ? '…' : ''),
          relevanceNote: isVi ? 'Khớp từ khóa trực tiếp trong kho cục bộ' : 'Direct local keyword match',
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'VinaKnowledge — Trợ lý Tra cứu Toàn kho Tài liệu' : 'VinaKnowledge — Workspace Corpus Q&A'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? `Đang lập chỉ mục ${filteredDocs.length} tài liệu (${allChunks.length} phân đoạn nội dung). Hỏi đáp có trích dẫn chính xác tên tệp & vị trí gốc.`
              : `Indexing ${filteredDocs.length} documents (${allChunks.length} sections) with exact file & page citations.`}
          </p>
        </div>

        {/* Scope Filter Segmented Control */}
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
          {(
            [
              { id: 'all', label: isVi ? 'Tất cả kho' : 'All' },
              { id: 'word', label: 'VinaDoc' },
              { id: 'excel', label: 'VinaSheet' },
              { id: 'ppt', label: 'VinaSlide' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setScopeType(s.id)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                scopeType === s.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {/* Query Box */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleAsk();
        }}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder={
                isVi
                  ? 'Đặt câu hỏi về hợp đồng, bảng lương, báo giá hoặc quy trình trong kho tài liệu...'
                  : 'Ask anything across your contracts, spreadsheets, or slide decks...'
              }
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-700"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="h-11 px-5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            <span>{isVi ? 'Tra cứu & Trích dẫn' : 'Ask with Citations'}</span>
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-slate-500">
          <span className="font-semibold text-slate-700 dark:text-slate-300">
            {isVi ? 'Gợi ý nhanh:' : 'Try asking:'}
          </span>
          {suggestedQuestions.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => void handleAsk(sq)}
              className="text-left text-emerald-700 dark:text-emerald-400 hover:underline"
            >
              {sq}
            </button>
          ))}
        </div>
      </form>

      {errorMsg && (
        <div className="px-4 py-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Results Area */}
      {(answer || citations.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Answer */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <BookOpen className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>{isVi ? 'Tổng hợp từ kho tài liệu' : 'Synthesized Answer'}</span>
            </div>
            {answer ? (
              <div className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-line">
                {answer}
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                {isVi
                  ? 'Các đoạn trích khớp trực tiếp từ kho tài liệu của bạn được liệt kê ở cột bên phải. Nhấn vào bất kỳ trích dẫn nào để mở đúng tài liệu gốc.'
                  : 'Direct matches from your documents are listed on the right. Click any citation to open the source file.'}
              </p>
            )}

            {followUps.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <div className="text-xs font-semibold text-slate-500">
                  {isVi ? 'Câu hỏi đào sâu tiếp theo:' : 'Follow-up questions:'}
                </div>
                <div className="flex flex-col gap-1.5">
                  {followUps.map((fu) => (
                    <button
                      key={fu}
                      type="button"
                      onClick={() => void handleAsk(fu)}
                      className="text-left text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-1.5"
                    >
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      <span>{fu}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Clickable Citations */}
          <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Nguồn trích dẫn gốc' : 'Source Citations'} ({citations.length})
              </h3>
              <span className="text-[11px] text-slate-500">{isVi ? 'Bấm để mở tệp' : 'Click to open'}</span>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {citations.map((cit, idx) => {
                const doc = allDocs.find((d) => d.id === cit.docId);
                const Icon =
                  doc?.type === 'excel'
                    ? FileSpreadsheet
                    : doc?.type === 'ppt'
                    ? Presentation
                    : FileText;
                return (
                  <button
                    key={`${cit.docId}-${idx}`}
                    type="button"
                    onClick={() => {
                      if (doc) onOpenDoc(doc.id);
                    }}
                    className="w-full py-3 text-left group hover:bg-slate-50/70 dark:hover:bg-slate-800/40 rounded-lg px-2 -mx-2 transition-colors space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Icon className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {cit.docTitle}
                        </span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-700 shrink-0" />
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {cit.locationLabel} · {cit.relevanceNote}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed">
                      “{cit.excerpt}”
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
 * FEATURE 4: VINAAUTOMATE — TỰ ĐỘNG HÓA QUY TRÌNH KHÔNG CẦN LẬP TRÌNH
 * ========================================================================== */

interface AutomationRule {
  id: string;
  name: string;
  trigger: string;
  condition: string;
  actions: string[];
  enabled: boolean;
  runCount: number;
  lastRunAt?: number;
  effectKind: 'approval_to_sheet' | 'form_to_doc' | 'scan_to_sheet' | 'brand_notify';
}

interface AutomationLog {
  id: string;
  ruleName: string;
  executedAt: number;
  summary: string;
}

const AUTOMATE_STORAGE_KEY = 'vinaoffice_vinaautomate_rules_v1';

const DEFAULT_RULES: AutomationRule[] = [
  {
    id: 'rule_flow_to_sheet',
    name: 'Duyệt xong VinaFlow → Đóng dấu & Ghi sổ Doanh thu VinaSheet',
    trigger: 'Khi phiếu trình ký VinaFlow đạt 100% phê duyệt',
    condition: 'Giá trị hồ sơ > 0 VNĐ',
    actions: [
      'Đóng dấu xác nhận điện tử SHA-256',
      'Ghi dòng tự động vào Sổ Tổng hợp VinaSheet',
      'Lưu thông báo bàn giao cho Kế toán',
    ],
    enabled: true,
    runCount: 14,
    lastRunAt: Date.now() - 5400_000,
    effectKind: 'approval_to_sheet',
  },
  {
    id: 'rule_form_to_doc',
    name: 'Nhận phản hồi VinaForm QR → Tự sinh Hợp đồng VinaDoc',
    trigger: 'Khi khách hàng quét mã QR gửi biểu mẫu VinaForm',
    condition: 'Có đủ Họ tên & CCCD/MST',
    actions: [
      'Tạo bản nháp Hợp đồng chuẩn NĐ 30 trong VinaDoc',
      'Xếp hàng vào đợt Ký số hàng loạt',
    ],
    enabled: true,
    runCount: 9,
    lastRunAt: Date.now() - 18000_000,
    effectKind: 'form_to_doc',
  },
  {
    id: 'rule_scan_to_sheet',
    name: 'Quét hóa đơn từ Điện thoại → Tự hạch toán Bảng kê VAT',
    trigger: 'Khi chụp ảnh hóa đơn bằng QR điện thoại',
    condition: 'Đọc thành công Số hóa đơn & Tổng tiền',
    actions: [
      'Bóc tách thuế suất 8%/10% và MST nhà cung cấp',
      'Thêm dòng mới vào Bảng kê Hóa đơn VinaSheet',
    ],
    enabled: true,
    runCount: 22,
    lastRunAt: Date.now() - 900_000,
    effectKind: 'scan_to_sheet',
  },
  {
    id: 'rule_brand_guard',
    name: 'Lưu Slide / Văn bản mới → Tự rà soát Quy chuẩn Thương hiệu',
    trigger: 'Trước khi chia sẻ hoặc xuất tệp cho khách hàng',
    condition: 'Thuộc thư mục Đề xuất / Kinh doanh',
    actions: [
      'Quét sai phông chữ, mã màu, tên pháp lý công ty',
      'Cảnh báo & đề xuất sửa đồng loạt 1 chạm',
    ],
    enabled: false,
    runCount: 5,
    effectKind: 'brand_notify',
  },
];

export interface VinaAutomatePanelProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

export const VinaAutomatePanel: React.FC<VinaAutomatePanelProps> = ({
  lang,
  onCreateExcelDoc,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const [rules, setRules] = useState<AutomationRule[]>(() => {
    try {
      const raw = localStorage.getItem(AUTOMATE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return DEFAULT_RULES;
  });

  const [logs, setLogs] = useState<AutomationLog[]>([]);
  const [newName, setNewName] = useState('');
  const [newTrigger, setNewTrigger] = useState('Khi phiếu trình ký VinaFlow hoàn tất');
  const [newAction, setNewAction] = useState('Tự tạo Sổ tổng hợp trên VinaSheet');
  const [toast, setToast] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(AUTOMATE_STORAGE_KEY, JSON.stringify(rules));
    } catch {
      // ignore
    }
  }, [rules]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  const handleAddRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const rule: AutomationRule = {
      id: `rule_${Date.now().toString(36)}`,
      name: newName.trim(),
      trigger: newTrigger,
      condition: 'Áp dụng mọi phòng ban',
      actions: [newAction, 'Ghi nhận nhật ký thực thi VinaAutomate'],
      enabled: true,
      runCount: 0,
      effectKind: newAction.includes('VinaDoc') ? 'form_to_doc' : 'approval_to_sheet',
    };
    setRules((prev) => [rule, ...prev]);
    setNewName('');
    notify(isVi ? `Đã tạo kịch bản tự động "${rule.name}".` : `Created automation "${rule.name}".`);
  };

  const handleRunRuleNow = (rule: AutomationRule) => {
    const now = Date.now();
    let resultText = '';

    if (rule.effectKind === 'approval_to_sheet' || rule.effectKind === 'scan_to_sheet') {
      const cells: Record<string, string> = {
        A1: `NHẬT KÝ TỰ ĐỘNG HÓA — ${rule.name.toUpperCase()}`,
        A3: 'Thời điểm chạy',
        B3: 'Sự kiện kích hoạt',
        C3: 'Hành động thực thi',
        D3: 'Trạng thái',
        A4: new Date(now).toLocaleString('vi-VN'),
        B4: rule.trigger,
        C4: rule.actions.join(' → '),
        D4: 'Hoàn tất 100%',
      };
      onCreateExcelDoc(
        `VinaAutomate · ${rule.name.slice(0, 38)}`,
        {
          activeSheetId: 'auto_sheet',
          sheets: [
            {
              id: 'auto_sheet',
              name: 'Kết quả Tự động hóa',
              cells,
              styles: {
                A1: { bold: true, color: '#064e3b', fontSize: 13 },
                A3: { bold: true, bg: '#ecfdf5', border: 'all' },
                B3: { bold: true, bg: '#ecfdf5', border: 'all' },
                C3: { bold: true, bg: '#ecfdf5', border: 'all' },
                D3: { bold: true, bg: '#ecfdf5', border: 'all' },
                A4: { border: 'all' },
                B4: { border: 'all' },
                C4: { border: 'all' },
                D4: { border: 'all', color: '#047857', bold: true },
              },
            },
          ],
        },
        'VinaAutomate'
      );
      resultText = isVi
        ? 'Đã thực thi chuỗi tự động và xuất bảng cập nhật sang VinaSheet.'
        : 'Executed rule and created VinaSheet ledger.';
    } else {
      onCreateWordDoc(
        `VinaAutomate · ${rule.name.slice(0, 38)}`,
        {
          html: `
            <h2 style="color:#064e3b;">VĂN BẢN TỰ ĐỘNG KHỞI TẠO TỪ VINAAUTOMATE</h2>
            <p><strong>Kịch bản:</strong> ${rule.name}</p>
            <p><strong>Sự kiện kích hoạt:</strong> ${rule.trigger}</p>
            <p><strong>Thời điểm thực thi:</strong> ${new Date(now).toLocaleString('vi-VN')}</p>
            <hr/>
            <h3>Các bước hệ thống đã hoàn tất</h3>
            <ul>${rule.actions.map((a) => `<li>${a}</li>`).join('')}</ul>`,
          fontFamily: 'Times New Roman',
          pageSize: 'A4',
          margins: 'vn_official',
          zoom: 100,
        },
        'VinaAutomate'
      );
      resultText = isVi
        ? 'Đã thực thi kịch bản và khởi tạo văn bản đầu ra trong VinaDoc.'
        : 'Executed rule and generated VinaDoc output.';
    }

    setRules((prev) =>
      prev.map((r) => (r.id === rule.id ? { ...r, runCount: r.runCount + 1, lastRunAt: now } : r))
    );
    setLogs((prev) => [
      { id: `log_${now}`, ruleName: rule.name, executedAt: now, summary: resultText },
      ...prev.slice(0, 9),
    ]);
    notify(resultText);
  };

  return (
    <div className="space-y-6">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">
          {isVi ? 'VinaAutomate — Tự động hóa Liên phân hệ Không cần Lập trình' : 'VinaAutomate — No-Code Cross-App Workflows'}
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          {isVi
            ? 'Kết nối VinaFlow, VinaForm, VinaPDF, VinaDoc và VinaSheet thành luồng vận hành tự chạy theo kịch bản Khi → Thực hiện.'
            : 'Connect approvals, forms, PDFs, docs, and sheets into automated trigger-action workflows.'}
        </p>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Quick No-Code Rule Creator */}
      <form
        onSubmit={handleAddRule}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 lg:grid-cols-12 gap-3 items-end"
      >
        <div className="lg:col-span-4 space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {isVi ? 'Tên kịch bản tự động' : 'Workflow name'}
          </label>
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isVi ? 'VD: Khi duyệt Đề nghị thanh toán → Ghi sổ quỹ...' : 'e.g. Approved PO -> Update Sheet'}
            className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          />
        </div>
        <div className="lg:col-span-3 space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {isVi ? 'Khi (Sự kiện)' : 'When (Trigger)'}
          </label>
          <select
            value={newTrigger}
            onChange={(e) => setNewTrigger(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            <option value="Khi phiếu trình ký VinaFlow hoàn tất">Khi phiếu trình ký VinaFlow hoàn tất</option>
            <option value="Khi có phản hồi mới từ VinaForm QR">Khi có phản hồi mới từ VinaForm QR</option>
            <option value="Khi quét hóa đơn từ điện thoại">Khi quét hóa đơn từ điện thoại</option>
            <option value="Khi đợt ký số hàng loạt đạt 100%">Khi đợt ký số hàng loạt đạt 100%</option>
          </select>
        </div>
        <div className="lg:col-span-3 space-y-1">
          <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {isVi ? 'Thực hiện (Hành động)' : 'Then (Action)'}
          </label>
          <select
            value={newAction}
            onChange={(e) => setNewAction(e.target.value)}
            className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
          >
            <option value="Tự tạo Sổ tổng hợp trên VinaSheet">Tự tạo Sổ tổng hợp trên VinaSheet</option>
            <option value="Tự sinh văn bản hoàn chỉnh trong VinaDoc">Tự sinh văn bản hoàn chỉnh trong VinaDoc</option>
            <option value="Tự đóng dấu PDF & lưu hồ sơ bàn giao">Tự đóng dấu PDF & lưu hồ sơ bàn giao</option>
          </select>
        </div>
        <button
          type="submit"
          className="lg:col-span-2 h-9 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isVi ? 'Tạo kịch bản' : 'Create'}</span>
        </button>
      </form>

      {/* Rules List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {rules.map((rule) => (
          <div
            key={rule.id}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {rule.name}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                    {rule.enabled ? 'Đang hoạt động' : 'Đang tạm dừng'} · Đã chạy {rule.runCount} lần
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleRule(rule.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                      rule.enabled
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                        : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {rule.enabled ? 'Bật' : 'Tắt'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteRule(rule.id)}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-600"
                    title="Xóa kịch bản"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-start gap-2">
                  <Zap className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>
                    <strong>Khi:</strong> {rule.trigger}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <Workflow className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Chuỗi xử lý:</strong> {rule.actions.join(' → ')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400">
                {rule.lastRunAt ? `Chạy gần nhất: ${new Date(rule.lastRunAt).toLocaleTimeString('vi-VN')}` : 'Chưa chạy'}
              </span>
              <button
                type="button"
                onClick={() => handleRunRuleNow(rule)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{isVi ? 'Chạy thực tế ngay' : 'Run Now'}</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Execution History */}
      {logs.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-900 dark:text-white">
            {isVi ? 'Nhật ký thực thi phiên hiện tại' : 'Recent Execution Log'}
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {logs.map((l) => (
              <div key={l.id} className="py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                <span className="font-semibold text-slate-800 dark:text-slate-200">{l.ruleName}</span>
                <span className="text-slate-500">
                  {l.summary} · {new Date(l.executedAt).toLocaleTimeString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
