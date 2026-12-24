import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  CalendarClock,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Loader2,
  Mic,
  Play,
  Plus,
  Receipt,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Wand2,
  Workflow,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { arrayBufferToBase64, transcodeBlobToCleanWav } from '../utils/audioWavEncoder';
import {
  TEMPLATE_VISUAL_ASSETS,
  WORD_PAGE_BREAK_HTML,
  buildCompanySignatureBlockHtml,
  buildOrgChartSvgHtml,
  buildVisualBannerHtml,
  extractDeadlinesFromDocuments,
  loadCompanyProfile,
  loadDoneDeadlineIds,
  loadWorkflowPresets,
  saveCompanyProfile,
  saveDoneDeadlineIds,
  saveWorkflowPresets,
  type CompanyAutoFillProfile,
  type WorkflowPreset,
  type WorkflowStepId,
} from '../utils/automationEngine';

// ============================================================================
// 1. MEETING MINUTES & ACTION ITEMS MODAL (Audio/Transcript -> Word + Excel)
// ============================================================================

export interface MeetingActionItem {
  task: string;
  owner: string;
  deadline: string;
  priority: string;
}

export const MeetingMinutesModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onInsertIntoWord?: (html: string, title: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
  onCreateExcelTasks?: (title: string, payload: ExcelPayload) => void;
}> = ({ lang, onClose, onInsertIntoWord, onCreateWordDoc, onCreateExcelTasks }) => {
  const [transcript, setTranscript] = useState('');
  const [recording, setRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | null>(null);
  const [audioMime, setAudioMime] = useState('audio/webm');
  const [audioLabel, setAudioLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusNote, setStatusNote] = useState('');
  const [result, setResult] = useState<{
    title: string;
    summary: string;
    decisions: string[];
    actionItems: MeetingActionItem[];
  } | null>(null);

  const mediaRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const toggleRecord = async () => {
    if (recording && mediaRef.current) {
      mediaRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const preferred = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(
        (m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported?.(m)
      );
      const mr = preferred ? new MediaRecorder(stream, { mimeType: preferred }) : new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const mime = (mr.mimeType || preferred || 'audio/webm').split(';')[0];
        const blob = new Blob(chunksRef.current, { type: mime });
        void (async () => {
          const normalized = await transcodeBlobToCleanWav(blob, 180);
          const ab = await normalized.blob.arrayBuffer();
          const b64 = arrayBufferToBase64(ab);
          setAudioDataUrl(`data:${normalized.mimeType};base64,${b64}`);
          setAudioMime(normalized.mimeType);
          setAudioLabel(`Bản ghi cuộc họp (${recordSec}s · ${Math.max(1, Math.round(normalized.blob.size / 1024))} KB)`);
        })();
      };
      mediaRef.current = mr;
      mr.start(300);
      setRecording(true);
      setRecordSec(0);
      timerRef.current = setInterval(() => setRecordSec((s) => s + 1), 1000);
    } catch {
      setStatusNote(
        lang === 'vi'
          ? 'Không thể mở micro trên thiết bị này. Hãy tải file ghi âm hoặc dán ghi chú cuộc họp bên dưới.'
          : 'Microphone unavailable. Upload an audio file or paste meeting notes below.'
      );
    }
  };

  const handleFileUpload = (file: File) => {
    void (async () => {
      const normalized = await transcodeBlobToCleanWav(file, 180);
      const ab = await normalized.blob.arrayBuffer();
      const b64 = arrayBufferToBase64(ab);
      setAudioDataUrl(`data:${normalized.mimeType};base64,${b64}`);
      setAudioMime(normalized.mimeType || file.type || 'audio/wav');
      setAudioLabel(`${file.name} (${Math.max(1, Math.round(normalized.blob.size / 1024))} KB)`);
    })();
  };

  const parseTranscriptLocally = (rawText: string) => {
    const lines = rawText
      .split(/\n+/)
      .map((l) => l.trim())
      .filter(Boolean);
    const now = new Date();
    const defaultDue = `${String(Math.min(28, now.getDate() + 5)).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
    const decisions: string[] = [];
    const actionItems: MeetingActionItem[] = [];

    for (const line of lines) {
      const dateMatch = line.match(/\b(0?[1-9]|[12]\d|3[01])[/-](0?[1-9]|1[0-2])[/-](202\d)\b/);
      if (/(giao|phụ trách|deadline|hạn|hoàn thành|triển khai|gửi|lập|kiểm tra|cập nhật|task|action)/i.test(line)) {
        const ownerMatch = line.match(/(?:anh|chị|phòng|team|bạn)\s+[A-ZÀ-Ỹ][\wÀ-ỹ\s]{1,18}/i);
        actionItems.push({
          task: line.replace(/^[-*•\d.)\s]+/, ''),
          owner: ownerMatch ? ownerMatch[0].trim() : 'Nhóm dự án',
          deadline: dateMatch ? dateMatch[0].replace(/-/g, '/') : defaultDue,
          priority: /(gấp|ưu tiên|khẩn|cao|urgent)/i.test(line) ? 'Cao' : 'Trung bình',
        });
      } else if (line.length > 15) {
        decisions.push(line.replace(/^[-*•\d.)\s]+/, ''));
      }
    }

    if (actionItems.length === 0) {
      actionItems.push({
        task: lines[0] || 'Tổng hợp kết quả cuộc họp và gửi lại các phòng ban liên quan',
        owner: loadCompanyProfile().representative,
        deadline: defaultDue,
        priority: 'Cao',
      });
    }

    return {
      title: `Biên bản Họp & Phân công công việc (${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()})`,
      summary:
        decisions.slice(0, 2).join(' ') ||
        `Cuộc họp thống nhất ${actionItems.length} đầu việc trọng tâm và phân công phụ trách theo mốc thời gian cụ thể.`,
      decisions: decisions.length > 0 ? decisions.slice(0, 6) : ['Thống nhất triển khai các hạng mục đã rà soát trong buổi họp.'],
      actionItems,
    };
  };

  const handleGenerate = async () => {
    if (!transcript.trim() && !audioDataUrl) {
      setStatusNote(lang === 'vi' ? 'Hãy ghi âm, tải file âm thanh hoặc dán nội dung cuộc họp trước.' : 'Record, upload audio, or paste notes first.');
      return;
    }
    setLoading(true);
    setStatusNote('');
    try {
      const res = await memberAuthFetch('/api/ai/meeting-minutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: audioDataUrl || undefined,
          mimeType: audioMime,
          transcript: transcript.trim(),
          language: lang,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        title?: string;
        summary?: string;
        decisions?: string[];
        actionItems?: MeetingActionItem[];
        transcript?: string;
        error?: string;
      };
      if (res.ok && json.title) {
        if (json.transcript && !transcript.trim()) setTranscript(json.transcript);
        setResult({
          title: json.title,
          summary: json.summary || '',
          decisions: json.decisions || [],
          actionItems: json.actionItems || [],
        });
      } else if (transcript.trim()) {
        // Clean local extraction when AI server quota/billing is unavailable
        setResult(parseTranscriptLocally(transcript.trim()));
        setStatusNote(
          lang === 'vi'
            ? 'Đã tự động bóc tách biên bản & bảng đầu việc theo chế độ nội bộ (không cần API trả phí).'
            : 'Structured minutes extracted locally.'
        );
      } else {
        setStatusNote(json.error || `Không thể bóc băng âm thanh (${res.status}). Hãy dán ghi chú văn bản để tạo biên bản ngay.`);
      }
    } catch {
      if (transcript.trim()) {
        setResult(parseTranscriptLocally(transcript.trim()));
      } else {
        setStatusNote('Lỗi kết nối máy chủ chép lời.');
      }
    } finally {
      setLoading(false);
    }
  };

  const buildMinutesHtml = () => {
    if (!result) return '';
    const profile = loadCompanyProfile();
    const decisionsHtml = result.decisions.map((d) => `<li>${d}</li>`).join('');
    const rowsHtml = result.actionItems
      .map(
        (it, idx) =>
          `<tr><td>${idx + 1}</td><td>${it.task}</td><td>${it.owner}</td><td>${it.deadline}</td><td>${it.priority}</td></tr>`
      )
      .join('');
    const owners = Array.from(new Set(result.actionItems.map((i) => i.owner).filter(Boolean))).slice(0, 4);
    const orgDiagram =
      owners.length >= 2
        ? buildOrgChartSvgHtml(
            'Sơ đồ phân công thực thi sau cuộc họp',
            'Chủ trì cuộc họp',
            profile.representative,
            owners.map((o, idx) => ({
              role: o,
              lead: `${result.actionItems.filter((a) => a.owner === o).length} đầu việc`,
              color: ['#1d4ed8', '#0f766e', '#d97706', '#4f46e5'][idx % 4],
            }))
          )
        : '';

    return `
      ${buildVisualBannerHtml(TEMPLATE_VISUAL_ASSETS.strategyMeeting, `${result.title} — ${profile.companyName}`)}
      <h1>${result.title.toUpperCase()}</h1>
      <p><strong>Tóm tắt điều hành:</strong> ${result.summary}</p>
      <h2>1. Các Quyết nghị &amp; Nội dung Thống nhất</h2>
      <ul>${decisionsHtml}</ul>
      ${orgDiagram}
      ${WORD_PAGE_BREAK_HTML}
      <h2>2. Bảng Phân công Đầu việc (Action Items)</h2>
      <table>
        <thead><tr><th>STT</th><th>Đầu việc cụ thể</th><th>Phụ trách</th><th>Hạn chót</th><th>Ưu tiên</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
      ${buildCompanySignatureBlockHtml(profile)}
    `;
  };

  const buildExcelTasksPayload = (): ExcelPayload => {
    const cells: Record<string, string> = {
      A1: 'STT',
      B1: 'Đầu việc cụ thể',
      C1: 'Người phụ trách',
      D1: 'Hạn chót',
      E1: 'Ưu tiên',
      F1: 'Trạng thái',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1e3a8a', color: '#ffffff', align: 'center' };
    });
    (result?.actionItems || []).forEach((it, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = String(idx + 1);
      cells[`B${r}`] = it.task;
      cells[`C${r}`] = it.owner;
      cells[`D${r}`] = it.deadline;
      cells[`E${r}`] = it.priority;
      cells[`F${r}`] = 'Chưa xong';
      styles[`A${r}`] = { align: 'center' };
      styles[`D${r}`] = { align: 'center', bold: true };
    });
    return {
      activeSheetId: 'sheet_tasks',
      sheets: [
        {
          id: 'sheet_tasks',
          name: 'Action Items Họp',
          cells,
          styles,
          colWidths: { A: 60, B: 300, C: 150, D: 120, E: 100, F: 120 },
          freezeRow1: true,
        },
      ],
    };
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {lang === 'vi' ? 'Trợ lý Họp Tự động · Biên bản + Bảng giao việc' : 'AI Meeting Minutes & Action Items'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {lang === 'vi'
                  ? 'Ghi âm, tải file họp hoặc dán ghi chú thô → Tạo biên bản Word & đẩy bảng việc sang Excel'
                  : 'Record, upload audio, or paste notes → Generate Word minutes & Excel task tracker'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* Audio Capture Controls */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleRecord}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                recording
                  ? 'bg-rose-600 hover:bg-rose-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{recording ? `Dừng ghi âm (${recordSec}s)` : 'Ghi âm cuộc họp'}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFileUpload(f);
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Tải file ghi âm</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setTranscript(
                  'Cuộc họp giao ban tuần: Chốt kế hoạch ra mắt gói Doanh nghiệp Pro và tối ưu quy trình chăm sóc khách hàng.\n- Giao anh Hùng (Phòng Kinh doanh) gửi báo giá cho 20 khách hàng ưu tiên trước ngày 18/12/2026 (ưu tiên cao).\n- Giao chị Lan (Phòng Kế toán) tổng hợp bảng kê hóa đơn đầu vào quý 4 hạn chót 20/12/2026.\n- Giao Team Marketing hoàn thiện bộ Slide giới thiệu sản phẩm trước ngày 22/12/2026.'
                )
              }
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline px-2 py-1"
            >
              Dùng ghi chú mẫu
            </button>

            {audioLabel && (
              <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                Đã nạp: {audioLabel}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5">
              Nội dung / Ghi chú nhanh cuộc họp (hoặc để trống nếu đã ghi âm)
            </label>
            <textarea
              rows={4}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Dán nội dung cuộc họp, gạch đầu dòng các quyết định, người phụ trách và hạn hoàn thành..."
              className="w-full px-3 py-2.5 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{statusNote}</p>
            <button
              type="button"
              disabled={loading}
              onClick={handleGenerate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold shrink-0 disabled:opacity-60"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>{loading ? 'Đang tổng hợp...' : 'Tạo Biên bản & Bảng việc'}</span>
            </button>
          </div>

          {result && (
            <div className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800">
              <div>
                <div className="text-sm font-bold text-slate-900 dark:text-white">{result.title}</div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{result.summary}</p>
              </div>

              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Đầu việc</th>
                      <th className="px-3 py-2 font-semibold">Phụ trách</th>
                      <th className="px-3 py-2 font-semibold">Hạn chót</th>
                      <th className="px-3 py-2 font-semibold">Ưu tiên</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {result.actionItems.map((it, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-2 text-slate-800 dark:text-slate-100">{it.task}</td>
                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">{it.owner}</td>
                        <td className="px-3 py-2 font-mono tabular-nums text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {it.deadline}
                        </td>
                        <td className="px-3 py-2 text-slate-700 dark:text-slate-200 whitespace-nowrap">{it.priority}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                {onInsertIntoWord && (
                  <button
                    type="button"
                    onClick={() => {
                      onInsertIntoWord(buildMinutesHtml(), result.title);
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Chèn vào văn bản Word đang mở</span>
                  </button>
                )}
                {onCreateWordDoc && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreateWordDoc(result.title, {
                        html: buildMinutesHtml(),
                        pageSize: 'A4',
                        orientation: 'portrait',
                        margins: 'normal',
                        fontFamily: 'Plus Jakarta Sans',
                        lineSpacing: 1.45,
                        headerText: result.title,
                        footerText: loadCompanyProfile().companyName,
                        showPageNumbers: true,
                        pageNumberPosition: 'footer_right',
                        pageNumberFormat: 'page_of_total',
                        pageNumberStartAt: 1,
                        differentFirstPage: false,
                        viewMode: 'print',
                        zoom: 100,
                      });
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Tạo file Word Biên bản</span>
                  </button>
                )}
                {onCreateExcelTasks && (
                  <button
                    type="button"
                    onClick={() => {
                      onCreateExcelTasks(`Bảng việc · ${result.title.slice(0, 32)}`, buildExcelTasksPayload());
                      onClose();
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Đẩy bảng việc sang Excel</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. BATCH INVOICE OCR MODAL (5-15 Invoices -> Accounting Excel Ledger)
// ============================================================================

export interface ExtractedInvoiceRow {
  fileName: string;
  date: string;
  invoiceNo: string;
  vendor: string;
  taxId: string;
  subtotal: number;
  vat: number;
  total: number;
  category: string;
}

export const BatchInvoiceOcrModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onExportRowsToExcel: (rows: ExtractedInvoiceRow[]) => void;
}> = ({ lang, onClose, onExportRowsToExcel }) => {
  const [files, setFiles] = useState<{ name: string; base64: string; mimeType: string }[]>([]);
  const [rows, setRows] = useState<ExtractedInvoiceRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSelectFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const picked = Array.from(fileList).slice(0, 12);
    const loaded: { name: string; base64: string; mimeType: string }[] = [];
    for (const f of picked) {
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(f);
      });
      loaded.push({ name: f.name, base64: dataUrl, mimeType: f.type || 'image/jpeg' });
    }
    setFiles((prev) => [...prev, ...loaded].slice(0, 12));
  };

  const runBatchScan = async () => {
    if (files.length === 0) return;
    setLoading(true);
    setStatusMsg(lang === 'vi' ? `Đang bóc tách ${files.length} hóa đơn...` : `Scanning ${files.length} invoices...`);
    try {
      const res = await memberAuthFetch('/api/ai/batch-invoice-ocr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ images: files }),
      });
      const json = (await res.json().catch(() => ({}))) as { items?: ExtractedInvoiceRow[]; error?: string };
      if (res.ok && Array.isArray(json.items) && json.items.length > 0) {
        setRows(json.items);
        setStatusMsg(`Đã bóc tách thành công ${json.items.length} hóa đơn!`);
      } else {
        // Fallback: scaffold editable accounting rows for every selected file so user never gets blocked
        const now = new Date();
        const dStr = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
        setRows(
          files.map((f, idx) => ({
            fileName: f.name,
            date: dStr,
            invoiceNo: `HD-${String(idx + 1).padStart(3, '0')}`,
            vendor: f.name.replace(/\.[^.]+$/, ''),
            taxId: '',
            subtotal: 0,
            vat: 0,
            total: 0,
            category: 'Chi phí vận hành',
          }))
        );
        setStatusMsg(
          json.error
            ? `${json.error} — Đã tạo sẵn bảng kê để bạn rà soát & nhập nhanh số tiền.`
            : 'Đã tạo bảng kê hóa đơn sẵn sàng chỉnh sửa.'
        );
      }
    } catch {
      setStatusMsg('Lỗi kết nối khi quét hóa đơn.');
    } finally {
      setLoading(false);
    }
  };

  const loadSampleInvoices = () => {
    const now = new Date();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const yyyy = now.getFullYear();
    setRows([
      { fileName: 'HD_FPT_Internet.jpg', date: `05/${mm}/${yyyy}`, invoiceNo: '0004821', vendor: 'Công ty CP Viễn thông FPT', taxId: '0101778163', subtotal: 1200000, vat: 96000, total: 1296000, category: 'Hạ tầng Internet' },
      { fileName: 'HD_VPP_ThienLong.jpg', date: `08/${mm}/${yyyy}`, invoiceNo: '0012904', vendor: 'Tập đoàn Thiên Long', taxId: '0301464830', subtotal: 2450000, vat: 196000, total: 2646000, category: 'Văn phòng phẩm' },
      { fileName: 'HD_Cloud_Hosting.jpg', date: `10/${mm}/${yyyy}`, invoiceNo: '0009312', vendor: 'Viettel IDC Cloud', taxId: '0102685673', subtotal: 4500000, vat: 450000, total: 4950000, category: 'Máy chủ Cloud' },
    ]);
    setStatusMsg('Đã nạp 3 hóa đơn mẫu để kiểm thử đẩy nhanh vào Excel kế toán.');
  };

  const totalSum = useMemo(() => rows.reduce((s, r) => s + (Number(r.total) || 0), 0), [rows]);

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                Quét Hóa đơn / Chứng từ Hàng loạt (Batch OCR → Excel)
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Chọn 1–12 ảnh hóa đơn cùng lúc → Tự bóc tách Ngày, MST, Nhà cung cấp, Tiền hàng &amp; VAT
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={(e) => void handleSelectFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Chọn nhiều ảnh hóa đơn ({files.length}/12)</span>
            </button>
            <button
              type="button"
              disabled={loading || files.length === 0}
              onClick={runBatchScan}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold disabled:opacity-50"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Quét OCR tất cả</span>
            </button>
            <button
              type="button"
              onClick={loadSampleInvoices}
              className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline px-2 py-1"
            >
              Nạp 3 hóa đơn mẫu
            </button>
          </div>

          {statusMsg && <p className="text-xs text-slate-600 dark:text-slate-300">{statusMsg}</p>}

          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-2.5 py-2 font-semibold">Ngày</th>
                      <th className="px-2.5 py-2 font-semibold">Số HĐ</th>
                      <th className="px-2.5 py-2 font-semibold">Nhà cung cấp</th>
                      <th className="px-2.5 py-2 font-semibold">MST</th>
                      <th className="px-2.5 py-2 font-semibold text-right">Trước thuế</th>
                      <th className="px-2.5 py-2 font-semibold text-right">VAT</th>
                      <th className="px-2.5 py-2 font-semibold text-right">Tổng tiền</th>
                      <th className="px-2 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {rows.map((r, idx) => (
                      <tr key={idx}>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.date}
                            onChange={(e) =>
                              setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, date: e.target.value } : x)))
                            }
                            className="w-24 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.invoiceNo}
                            onChange={(e) =>
                              setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, invoiceNo: e.target.value } : x)))
                            }
                            className="w-20 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.vendor}
                            onChange={(e) =>
                              setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, vendor: e.target.value } : x)))
                            }
                            className="w-44 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent"
                          />
                        </td>
                        <td className="px-2 py-1.5">
                          <input
                            value={r.taxId}
                            onChange={(e) =>
                              setRows((prev) => prev.map((x, i) => (i === idx ? { ...x, taxId: e.target.value } : x)))
                            }
                            className="w-24 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent font-mono"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <input
                            type="number"
                            value={r.subtotal}
                            onChange={(e) => {
                              const sub = Number(e.target.value) || 0;
                              setRows((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, subtotal: sub, total: sub + x.vat } : x))
                              );
                            }}
                            className="w-24 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right">
                          <input
                            type="number"
                            value={r.vat}
                            onChange={(e) => {
                              const v = Number(e.target.value) || 0;
                              setRows((prev) =>
                                prev.map((x, i) => (i === idx ? { ...x, vat: v, total: x.subtotal + v } : x))
                              );
                            }}
                            className="w-20 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-transparent text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                          {r.total.toLocaleString('vi-VN')} đ
                        </td>
                        <td className="px-2 py-1.5">
                          <button
                            type="button"
                            onClick={() => setRows((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                  Tổng cộng {rows.length} hóa đơn: <span className="text-emerald-700 dark:text-emerald-400">{totalSum.toLocaleString('vi-VN')} VNĐ</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onExportRowsToExcel(rows);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Đổ thành Bảng kê Kế toán Excel</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 3. COMPANY AUTO-FILL PROFILE & 1-CLICK WORKFLOW MACROS MODAL
// ============================================================================

const STEP_LABELS: Record<WorkflowStepId, string> = {
  polish_vn: 'Chuẩn hóa văn bản Việt (dấu câu, viết hoa, VNĐ, Điều/Khoản)',
  autofill_company: 'Điền tự động Hồ sơ Doanh nghiệp',
  apply_nd30_margins: 'Áp dụng lề & khổ giấy NĐ 30/2020',
  insert_national_header: 'Chèn Quốc hiệu & Tiêu ngữ đầu trang',
  insert_company_signature: 'Chèn Khối thông tin & Chữ ký công ty cuối trang',
  enable_page_numbers: 'Bật tự động đánh số trang',
  open_reader: 'Chuyển sang Chế độ Đọc nghe âm thanh',
  print_pdf: 'Mở hộp thoại In / Xuất PDF',
};

export const CompanyProfileAndWorkflowModal: React.FC<{
  lang: AppLanguage;
  initialTab?: 'profile' | 'workflows';
  onClose: () => void;
  onApplyProfileToDoc?: (profile: CompanyAutoFillProfile) => void;
  onInsertSignatureBlock?: (profile: CompanyAutoFillProfile) => void;
  onRunWorkflow?: (preset: WorkflowPreset) => void;
}> = ({ lang, initialTab = 'profile', onClose, onApplyProfileToDoc, onInsertSignatureBlock, onRunWorkflow }) => {
  const [tab, setTab] = useState<'profile' | 'workflows'>(initialTab);
  const [profile, setProfile] = useState<CompanyAutoFillProfile>(() => loadCompanyProfile());
  const [savedNotice, setSavedNotice] = useState('');
  const [presets, setPresets] = useState<WorkflowPreset[]>(() => loadWorkflowPresets());
  const [newName, setNewName] = useState('');
  const [newSteps, setNewSteps] = useState<WorkflowStepId[]>(['polish_vn', 'autofill_company']);
  const logoInputRef = useRef<HTMLInputElement>(null);

  const handleSaveProfile = () => {
    saveCompanyProfile(profile);
    setSavedNotice(lang === 'vi' ? 'Đã lưu Hồ sơ Doanh nghiệp! Mọi mẫu mới sẽ tự điền thông tin này.' : 'Company profile saved!');
  };

  const toggleNewStep = (step: WorkflowStepId) => {
    setNewSteps((prev) => (prev.includes(step) ? prev.filter((s) => s !== step) : [...prev, step]));
  };

  const handleAddPreset = () => {
    if (!newName.trim() || newSteps.length === 0) return;
    const item: WorkflowPreset = {
      id: `wf_custom_${Date.now()}`,
      name: newName.trim(),
      description: newSteps.map((s) => STEP_LABELS[s].split(' (')[0]).join(' → '),
      steps: newSteps,
    };
    const next = [item, ...presets];
    setPresets(next);
    saveWorkflowPresets(next);
    setNewName('');
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl max-h-[92vh] overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setTab('profile')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'profile' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Hồ sơ Doanh nghiệp</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('workflows')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === 'workflows' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Workflow className="w-3.5 h-3.5" />
              <span>Quy trình 1 chạm</span>
            </button>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {tab === 'profile' ? (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Lưu thông tin công ty một lần duy nhất — mọi mẫu Hợp đồng, Công văn, Báo giá mới sẽ tự động điền sạch sẽ mà không cần gõ lại.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Tên Công ty / Tổ chức</span>
                  <input
                    value={profile.companyName}
                    onChange={(e) => setProfile({ ...profile, companyName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Mã số thuế (MST)</span>
                  <input
                    value={profile.taxCode}
                    onChange={(e) => setProfile({ ...profile, taxCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Tỉnh / Thành phố</span>
                  <input
                    value={profile.city}
                    onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Người đại diện ký</span>
                  <input
                    value={profile.representative}
                    onChange={(e) => setProfile({ ...profile, representative: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Chức vụ</span>
                  <input
                    value={profile.representativeTitle}
                    onChange={(e) => setProfile({ ...profile, representativeTitle: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1 sm:col-span-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Địa chỉ trụ sở</span>
                  <input
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Số điện thoại</span>
                  <input
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Email liên hệ</span>
                  <input
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Số tài khoản ngân hàng</span>
                  <input
                    value={profile.bankAccount}
                    onChange={(e) => setProfile({ ...profile, bankAccount: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 font-mono"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Ngân hàng &amp; Chi nhánh</span>
                  <input
                    value={profile.bankName}
                    onChange={(e) => setProfile({ ...profile, bankName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      const r = new FileReader();
                      r.onload = () => setProfile({ ...profile, logoDataUrl: String(r.result || '') });
                      r.readAsDataURL(f);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    {profile.logoDataUrl ? 'Đổi Logo công ty' : 'Tải Logo công ty'}
                  </button>
                  {savedNotice && <span className="text-[11px] font-medium text-emerald-600">{savedNotice}</span>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveProfile}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    Lưu Hồ sơ
                  </button>
                  {onApplyProfileToDoc && (
                    <button
                      type="button"
                      onClick={() => {
                        saveCompanyProfile(profile);
                        onApplyProfileToDoc(profile);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>Điền vào tài liệu đang mở</span>
                    </button>
                  )}
                  {onInsertSignatureBlock && (
                    <button
                      type="button"
                      onClick={() => {
                        saveCompanyProfile(profile);
                        onInsertSignatureBlock(profile);
                        onClose();
                      }}
                      className="px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40"
                    >
                      Chèn khối ký
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5">
                {presets.map((p) => (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{p.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{p.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {onRunWorkflow && (
                        <button
                          type="button"
                          onClick={() => {
                            onRunWorkflow(p);
                            onClose();
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                        >
                          <Play className="w-3 h-3" />
                          <span>Chạy ngay</span>
                        </button>
                      )}
                      {p.id.startsWith('wf_custom_') && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = presets.filter((x) => x.id !== p.id);
                            setPresets(next);
                            saveWorkflowPresets(next);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <div className="text-xs font-bold text-slate-900 dark:text-white">Tạo Quy trình 1 chạm mới (No-code)</div>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Tên quy trình (VD: Chuẩn hóa Hợp đồng gửi khách)..."
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {(Object.keys(STEP_LABELS) as WorkflowStepId[]).map((sid) => {
                    const checked = newSteps.includes(sid);
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => toggleNewStep(sid)}
                        className={`text-left px-2.5 py-2 rounded-lg border text-[11px] flex items-center gap-2 transition-colors ${
                          checked
                            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 font-semibold'
                            : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {checked ? <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0" /> : <Circle className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate">{STEP_LABELS[sid]}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={!newName.trim() || newSteps.length === 0}
                  onClick={handleAddPreset}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Lưu Quy trình mới</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. SMART DEADLINES & ACTION CHECKLIST PANEL (Dashboard Hub)
// ============================================================================

export const DeadlinesHubPanel: React.FC<{
  docs: OfficeDocument[];
  lang: AppLanguage;
  onOpenDoc: (docId: string) => void;
}> = ({ docs, lang, onOpenDoc }) => {
  const [doneIds, setDoneIds] = useState<Set<string>>(() => loadDoneDeadlineIds());
  const [filter, setFilter] = useState<'active' | 'soon' | 'done'>('active');

  const items = useMemo(() => extractDeadlinesFromDocuments(docs), [docs]);

  const toggleDone = (id: string) => {
    setDoneIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveDoneDeadlineIds(next);
      return next;
    });
  };

  const filtered = useMemo(() => {
    return items.filter((it) => {
      const isDone = doneIds.has(it.id);
      if (filter === 'done') return isDone;
      if (filter === 'soon') return !isDone && (it.urgency === 'overdue' || it.urgency === 'soon');
      return !isDone;
    });
  }, [items, doneIds, filter]);

  const soonCount = items.filter((i) => !doneIds.has(i.id) && (i.urgency === 'overdue' || i.urgency === 'soon')).length;

  return (
    <section className="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
            <CalendarClock className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
              {lang === 'vi' ? 'Lịch nhắc hạn & Đầu việc tự quét từ tài liệu' : 'Auto-Detected Document Deadlines & Tasks'}
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {items.length} mốc thời hạn phát hiện · {soonCount} mốc cần chú ý trong 7 ngày tới
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
          {(
            [
              { id: 'active', label: `Đang theo dõi (${items.filter((i) => !doneIds.has(i.id)).length})` },
              { id: 'soon', label: `Sắp hạn (${soonCount})` },
              { id: 'done', label: `Đã xong (${items.filter((i) => doneIds.has(i.id)).length})` },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md whitespace-nowrap transition-colors ${
                filter === f.id ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
          {filter === 'done'
            ? 'Chưa có đầu việc nào được đánh dấu hoàn thành.'
            : 'Chưa phát hiện mốc hạn mới. Hãy mở một mẫu Biên bản họp, Dự án hoặc Hợp đồng có ghi ngày DD/MM/YYYY để tự động theo dõi tại đây.'}
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-64 overflow-y-auto">
          {filtered.slice(0, 8).map((it) => {
            const isDone = doneIds.has(it.id);
            const urgencyText =
              it.daysLeft < 0
                ? `Quá hạn ${Math.abs(it.daysLeft)} ngày`
                : it.daysLeft === 0
                ? 'Hôm nay'
                : `Còn ${it.daysLeft} ngày`;
            const urgencyColor =
              it.daysLeft < 0
                ? 'text-rose-600 dark:text-rose-400'
                : it.daysLeft <= 7
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400';

            return (
              <div key={it.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => toggleDone(it.id)}
                    className="mt-0.5 text-slate-400 hover:text-blue-600 shrink-0"
                    title={isDone ? 'Bỏ đánh dấu xong' : 'Đánh dấu hoàn thành'}
                  >
                    {isDone ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4" />}
                  </button>
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-medium leading-snug ${
                        isDone ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {it.context}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {it.dateLabel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${urgencyColor}`}>{urgencyText}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate max-w-[220px]">{it.docTitle}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenDoc(it.docId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-[11px] font-semibold text-slate-700 dark:text-slate-200 shrink-0 whitespace-nowrap"
                >
                  <span>Mở</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
