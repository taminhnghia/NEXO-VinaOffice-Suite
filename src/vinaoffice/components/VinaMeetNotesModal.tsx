import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  FileText,
  KanbanSquare,
  Loader2,
  Mic,
  Plus,
  Sparkles,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaMeetNotesModalProps {
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onOpenVinaTask?: () => void;
  onClose: () => void;
}

interface ActionItemDraft {
  id: string;
  task: string;
  owner: string;
  deadline: string;
  priority: 'high' | 'medium' | 'low';
}

const VINATASK_STORAGE_KEY = 'vinaoffice_vinatask_sprint_v1';

const SAMPLE_TRANSCRIPT = `[09:00] Minh Quân (Giám đốc): Tuần này chốt kế hoạch ra mắt gói dịch vụ doanh nghiệp mới.
[09:04] Thu Hà (Kế toán): Em sẽ hoàn thiện bảng dự toán chi phí và rà soát công nợ Quý II trước ngày 25/05/2026.
[09:08] Quốc Bảo (Kỹ thuật): Nhóm kỹ thuật sẽ kiểm thử tải hệ thống và bàn giao tài liệu vận hành trước 22/05/2026.
[09:12] Lan Phương (Kinh doanh): Quyết định áp dụng mức chiết khấu 10% cho hợp đồng ký trọn năm; em sẽ gửi bộ báo giá mới cho 15 khách hàng trọng điểm trước 24/05/2026.`;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function normalizeDateToIso(raw: string): string {
  const m = raw.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (m) {
    return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  }
  const iso = raw.match(/\d{4}-\d{2}-\d{2}/);
  if (iso) return iso[0];
  return new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10);
}

function localParseTranscript(text: string): {
  title: string;
  summary: string;
  decisions: string[];
  actionItems: ActionItemDraft[];
} {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const decisions: string[] = [];
  const actionItems: ActionItemDraft[] = [];

  lines.forEach((line, idx) => {
    const speakerMatch = line.match(/^(?:\[[^\]]+\]\s*)?([^:]{2,40}):\s*(.+)$/);
    const speaker = speakerMatch ? speakerMatch[1].replace(/\([^)]*\)/g, '').trim() : 'Phụ trách';
    const content = speakerMatch ? speakerMatch[2].trim() : line;

    if (/quyết định|chốt|thống nhất|phê duyệt|áp dụng/i.test(content)) {
      decisions.push(content);
    }
    if (/sẽ|cần|phụ trách|hoàn thiện|gửi|kiểm thử|bàn giao|trước ngày|deadline|hạn/i.test(content)) {
      const dateMatch = content.match(/\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{4}-\d{2}-\d{2}/);
      actionItems.push({
        id: `ai_local_${Date.now()}_${idx}`,
        task: content.slice(0, 180),
        owner: speaker || 'Chưa phân công',
        deadline: dateMatch ? normalizeDateToIso(dateMatch[0]) : new Date(Date.now() + 4 * 86400_000).toISOString().slice(0, 10),
        priority: /gấp|khẩn|trọng điểm|kiểm thử|chốt/i.test(content) ? 'high' : 'medium',
      });
    }
  });

  if (decisions.length === 0 && lines.length > 0) {
    decisions.push(lines[0].replace(/^(?:\[[^\]]+\]\s*)?[^:]{2,40}:\s*/, '').slice(0, 160));
  }
  if (actionItems.length === 0 && lines.length > 0) {
    actionItems.push({
      id: `ai_fallback_${Date.now()}`,
      task: 'Tổng hợp biên bản và xác nhận phân công đầu việc sau cuộc họp',
      owner: 'Điều phối',
      deadline: new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10),
      priority: 'medium',
    });
  }

  return {
    title: `Biên bản cuộc họp ngày ${new Date().toLocaleDateString('vi-VN')}`,
    summary: `Cuộc họp ghi nhận ${lines.length} phát biểu, thống nhất ${decisions.length} quyết định chính và phân công ${actionItems.length} đầu việc cần theo dõi.`,
    decisions,
    actionItems,
  };
}

export const VinaMeetNotesModal: React.FC<VinaMeetNotesModalProps> = ({
  lang,
  onCreateWordDoc,
  onOpenVinaTask,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = getActiveBrandKit();

  const [transcript, setTranscript] = useState<string>(SAMPLE_TRANSCRIPT);
  const [audioBase64, setAudioBase64] = useState<string>('');
  const [audioMimeType, setAudioMimeType] = useState<string>('');
  const [audioFileName, setAudioFileName] = useState<string>('');

  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [meetingTitle, setMeetingTitle] = useState<string>(
    isVi ? `Biên bản Họp giao ban ${new Date().toLocaleDateString('vi-VN')}` : `Meeting Minutes ${new Date().toLocaleDateString('en-US')}`
  );
  const [summary, setSummary] = useState<string>('');
  const [decisions, setDecisions] = useState<string[]>([]);
  const [actionItems, setActionItems] = useState<ActionItemDraft[]>([]);
  const [statusNote, setStatusNote] = useState<string>('');
  const [pushedCount, setPushedCount] = useState<number>(0);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const startRecording = async () => {
    setStatusNote('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : result;
          setAudioBase64(base64);
          setAudioMimeType(blob.type || 'audio/webm');
          setAudioFileName(`ghi_am_hop_${Math.max(1, recordSeconds)}s.webm`);
          setStatusNote(
            isVi ? 'Đã lưu đoạn ghi âm. Bấm "Phân tích & Tách đầu việc" để bóc băng.' : 'Recording saved. Click Analyze to transcribe.'
          );
        };
        reader.readAsDataURL(blob);
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setStatusNote(
        isVi
          ? 'Trình duyệt chưa cấp quyền micro. Bạn có thể tải tệp âm thanh hoặc dán nội dung cuộc họp bên dưới.'
          : 'Microphone access denied. Upload audio or paste transcript below.'
      );
    }
  };

  const stopRecording = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setAudioBase64(base64);
      setAudioMimeType(file.type || 'audio/mpeg');
      setAudioFileName(file.name);
      setStatusNote(isVi ? `Đã chọn tệp ghi âm: ${file.name}` : `Loaded audio file: ${file.name}`);
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!audioBase64 && !transcript.trim()) return;
    setIsAnalyzing(true);
    setStatusNote('');
    setPushedCount(0);

    try {
      const res = await memberAuthFetch('/api/ai/meeting-minutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64: audioBase64 || undefined,
          mimeType: audioMimeType || undefined,
          transcript: transcript.trim() || undefined,
          language: lang,
        }),
      });
      if (!res.ok) throw new Error('API error');
      const data = await res.json();
      if (data.transcript && !transcript.trim()) {
        setTranscript(data.transcript);
      }
      setMeetingTitle(data.title || meetingTitle);
      setSummary(data.summary || '');
      setDecisions(Array.isArray(data.decisions) ? data.decisions : []);
      const items: ActionItemDraft[] = Array.isArray(data.actionItems)
        ? data.actionItems.map((it: any, idx: number) => ({
            id: `ai_srv_${Date.now()}_${idx}`,
            task: String(it.task || '').trim(),
            owner: String(it.owner || 'Chưa phân công').trim(),
            deadline: normalizeDateToIso(String(it.deadline || '')),
            priority: it.priority === 'high' || it.priority === 'low' ? it.priority : 'medium',
          }))
        : [];
      setActionItems(items);
      setStatusNote(
        isVi
          ? `AI đã tách ${items.length} đầu việc và ${Array.isArray(data.decisions) ? data.decisions.length : 0} quyết định.`
          : `Extracted ${items.length} action items.`
      );
    } catch {
      const fallback = localParseTranscript(transcript || 'Nội dung ghi âm cuộc họp');
      setMeetingTitle(fallback.title);
      setSummary(fallback.summary);
      setDecisions(fallback.decisions);
      setActionItems(fallback.actionItems);
      setStatusNote(
        isVi
          ? 'Đã phân tích nhanh trực tiếp trên máy (chế độ 0đ). Bạn có thể chỉnh sửa trước khi đẩy sang VinaTask.'
          : 'Analyzed locally in 0đ mode. Review and push to VinaTask.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handlePushToVinaTask = () => {
    const valid = actionItems.filter((a) => a.task.trim());
    if (valid.length === 0) return;
    try {
      const raw = localStorage.getItem(VINATASK_STORAGE_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const currentList = Array.isArray(existing) ? existing : [];
      const now = Date.now();
      const newTasks = valid.map((a, i) => ({
        id: `meet_${now}_${i}`,
        title: a.task.trim(),
        assignee: a.owner.trim() || 'Chưa phân công',
        dueDate: a.deadline || new Date(now + 5 * 86400_000).toISOString().slice(0, 10),
        status: 'todo' as const,
        priority: a.priority,
        sourceDocTitle: meetingTitle,
        createdAt: now + i,
      }));
      localStorage.setItem(VINATASK_STORAGE_KEY, JSON.stringify([...newTasks, ...currentList]));
      setPushedCount(newTasks.length);
      setStatusNote(
        isVi
          ? `Đã đẩy thành công ${newTasks.length} đầu việc vào bảng Kanban VinaTask!`
          : `Pushed ${newTasks.length} action items to VinaTask Kanban!`
      );
    } catch {
      setStatusNote(isVi ? 'Không thể lưu sang VinaTask.' : 'Could not save tasks.');
    }
  };

  const handleCreateMinutesDoc = () => {
    const html = `<div style="font-family:'${escapeHtml(brandKit.fontFamily)}',Arial,sans-serif;line-height:1.65;color:#0f172a;">
  <div style="border-bottom:2px solid ${escapeHtml(brandKit.primaryColor)};padding-bottom:10px;margin-bottom:16px;">
    <div style="font-size:12px;font-weight:700;color:${escapeHtml(brandKit.primaryColor)};text-transform:uppercase;">${escapeHtml(brandKit.companyName)}</div>
    <h1 style="margin:6px 0 2px;font-size:20px;">${escapeHtml(meetingTitle)}</h1>
    <div style="font-size:12px;color:#64748b;">Ngày lập: ${new Date().toLocaleDateString('vi-VN')}</div>
  </div>
  <h3>1. Tóm tắt nội dung</h3>
  <p>${escapeHtml(summary || 'Đã tổng hợp từ ghi âm và nội dung trao đổi trong cuộc họp.')}</p>
  <h3>2. Các quyết định đã thống nhất</h3>
  <ul>${(decisions.length ? decisions : ['Thống nhất triển khai theo phân công bên dưới.']).map((d) => `<li>${escapeHtml(d)}</li>`).join('')}</ul>
  <h3>3. Bảng phân công đầu việc (Action Items)</h3>
  <table style="width:100%;border-collapse:collapse;font-size:13px;">
    <thead>
      <tr style="background:#f1f5f9;">
        <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Đầu việc</th>
        <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Người phụ trách</th>
        <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Hạn hoàn thành</th>
        <th style="border:1px solid #cbd5e1;padding:6px 8px;text-align:left;">Ưu tiên</th>
      </tr>
    </thead>
    <tbody>
      ${actionItems
        .map(
          (a) => `<tr>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(a.task)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(a.owner)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(a.deadline)}</td>
        <td style="border:1px solid #cbd5e1;padding:6px 8px;">${a.priority === 'high' ? 'Cao' : a.priority === 'low' ? 'Thấp' : 'Trung bình'}</td>
      </tr>`
        )
        .join('')}
    </tbody>
  </table>
  ${transcript.trim() ? `<h3>4. Ghi chú / Bóc băng cuộc họp</h3><pre style="white-space:pre-wrap;font-family:inherit;background:#f8fafc;padding:10px;border-radius:6px;border:1px solid #e2e8f0;">${escapeHtml(transcript.trim())}</pre>` : ''}
</div>`;

    onCreateWordDoc(
      meetingTitle,
      {
        html,
        fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'vn_official',
        zoom: 100,
        headerText: brandKit.headerText,
        footerText: brandKit.footerText,
      },
      'Biên bản họp'
    );
    onClose();
  };

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Mic className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaMeet Notes · Ghi âm Họp → Tự đẩy sang VinaTask' : 'VinaMeet Notes · Record & Auto-Push to VinaTask'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Ghi âm trực tiếp hoặc tải tệp audio · Tách người nói, quyết định & đầu việc 1 chạm'
                  : 'Record mic or upload audio · Extract speakers, decisions & Kanban action items'}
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

        {/* Content */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: Recorder & Transcript */}
          <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 p-4 overflow-y-auto space-y-4">
            <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? '1. Thu âm cuộc họp hoặc tải audio' : '1. Record or Upload Audio'}
                </span>
                {isRecording && (
                  <span className="text-xs font-mono font-bold text-rose-600">
                    ● {formatTimer(recordSeconds)}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                  >
                    <Mic className="w-3.5 h-3.5" />
                    {isVi ? 'Bắt đầu ghi âm' : 'Start Recording'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
                  >
                    <Square className="w-3.5 h-3.5" />
                    {isVi ? 'Dừng ghi âm' : 'Stop'}
                  </button>
                )}

                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  {isVi ? 'Tải MP3 / WAV / M4A' : 'Upload Audio'}
                  <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
                </label>
              </div>
              {audioFileName && (
                <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                  <span className="truncate">Audio: {audioFileName}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAudioBase64('');
                      setAudioMimeType('');
                      setAudioFileName('');
                    }}
                    className="text-slate-400 hover:text-rose-500 ml-2"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isVi ? '2. Hoặc dán nhanh ghi chép / bóc băng cuộc họp' : '2. Or Paste Meeting Notes / Transcript'}
              </label>
              <textarea
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                rows={10}
                placeholder={isVi ? 'Dán nội dung trao đổi có tên người nói...' : 'Paste speaker notes...'}
                className="w-full text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <button
              type="button"
              disabled={isAnalyzing || (!audioBase64 && !transcript.trim())}
              onClick={handleAnalyze}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
            >
              {isAnalyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {isVi ? 'Phân tích, Tách người nói & Đầu việc' : 'Analyze & Extract Action Items'}
            </button>
          </div>

          {/* Right: Structured Output & VinaTask Push */}
          <div className="lg:col-span-7 p-4 overflow-y-auto space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isVi ? 'Tiêu đề Biên bản' : 'Minutes Title'}
              </label>
              <input
                type="text"
                value={meetingTitle}
                onChange={(e) => setMeetingTitle(e.target.value)}
                className="w-full text-sm font-semibold rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-slate-900 dark:text-white"
              />
            </div>

            {summary && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? 'Tóm tắt nhanh' : 'Executive Summary'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{summary}</p>
                {decisions.length > 0 && (
                  <ul className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                    {decisions.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  {isVi ? `Đầu việc cần đẩy sang VinaTask (${actionItems.length})` : `Action Items for VinaTask (${actionItems.length})`}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setActionItems((prev) => [
                      ...prev,
                      {
                        id: `manual_${Date.now()}`,
                        task: '',
                        owner: 'Phụ trách',
                        deadline: new Date(Date.now() + 5 * 86400_000).toISOString().slice(0, 10),
                        priority: 'medium',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isVi ? 'Thêm việc' : 'Add Item'}
                </button>
              </div>

              {actionItems.length === 0 ? (
                <div className="py-10 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                  {isVi
                    ? 'Bấm "Phân tích, Tách người nói & Đầu việc" ở cột trái để tự động bóc tách danh sách công việc.'
                    : 'Click Analyze on the left to extract action items.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {actionItems.map((item) => (
                    <div
                      key={item.id}
                      className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 space-y-2"
                    >
                      <div className="flex items-start gap-2">
                        <input
                          type="text"
                          value={item.task}
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) => (a.id === item.id ? { ...a, task: e.target.value } : a))
                            )
                          }
                          placeholder={isVi ? 'Nội dung đầu việc...' : 'Task title...'}
                          className="flex-1 text-xs font-medium bg-transparent border-b border-transparent focus:border-indigo-500 focus:outline-none text-slate-900 dark:text-white py-0.5"
                        />
                        <button
                          type="button"
                          onClick={() => setActionItems((prev) => prev.filter((a) => a.id !== item.id))}
                          className="text-slate-400 hover:text-rose-500 p-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={item.owner}
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) => (a.id === item.id ? { ...a, owner: e.target.value } : a))
                            )
                          }
                          className="text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-slate-700 dark:text-slate-200"
                        />
                        <input
                          type="date"
                          value={item.deadline}
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) => (a.id === item.id ? { ...a, deadline: e.target.value } : a))
                            )
                          }
                          className="text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-slate-700 dark:text-slate-200"
                        />
                        <select
                          value={item.priority}
                          onChange={(e) =>
                            setActionItems((prev) =>
                              prev.map((a) =>
                                a.id === item.id ? { ...a, priority: e.target.value as ActionItemDraft['priority'] } : a
                              )
                            )
                          }
                          className="text-[11px] rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-2 py-1 text-slate-700 dark:text-slate-200"
                        >
                          <option value="high">{isVi ? 'Ưu tiên Cao' : 'High'}</option>
                          <option value="medium">{isVi ? 'Trung bình' : 'Medium'}</option>
                          <option value="low">{isVi ? 'Thấp' : 'Low'}</option>
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
            {pushedCount > 0 && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
            <span>{statusNote}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {pushedCount > 0 && onOpenVinaTask && (
              <button
                type="button"
                onClick={onOpenVinaTask}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
              >
                <KanbanSquare className="w-3.5 h-3.5" />
                {isVi ? 'Mở bảng VinaTask' : 'Open VinaTask'}
              </button>
            )}
            <button
              type="button"
              disabled={actionItems.length === 0 && !summary}
              onClick={handleCreateMinutesDoc}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              {isVi ? 'Xuất Biên bản VinaDoc' : 'Create Minutes VinaDoc'}
            </button>
            <button
              type="button"
              disabled={actionItems.length === 0}
              onClick={handlePushToVinaTask}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm disabled:opacity-40"
            >
              <KanbanSquare className="w-3.5 h-3.5" />
              {isVi ? `Đẩy ${actionItems.length} việc sang VinaTask` : `Push ${actionItems.length} to VinaTask`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
