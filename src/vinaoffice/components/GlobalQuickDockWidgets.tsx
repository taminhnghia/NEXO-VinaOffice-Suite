import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ClipboardCopy,
  FileText,
  KanbanSquare,
  Pause,
  Play,
  Plus,
  RotateCcw,
  StickyNote,
  Timer,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import type { AppLanguage, WordPayload } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface GlobalQuickDockWidgetsProps {
  lang: AppLanguage;
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
}

type DockTab = 'focus' | 'snippets' | 'scratchpad';
type SoundKind = 'none' | 'rain' | 'wind' | 'warm';

interface QuickSnippet {
  id: string;
  label: string;
  content: string;
}

const SNIPPETS_KEY = 'vinaoffice_quick_snippets_v1';
const SCRATCHPAD_KEY = 'vinaoffice_floating_scratchpad_v1';
const VINATASK_KEY = 'vinaoffice_vinatask_sprint_v1';

const DEFAULT_SNIPPETS: QuickSnippet[] = [
  {
    id: 'sn_invoice',
    label: 'Thông tin Xuất Hóa đơn VAT',
    content:
      'Đơn vị: CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ VIỆT NAM\nMST: 0109876543\nĐịa chỉ: Tầng 12, Tòa nhà Trung tâm, Quận Cầu Giấy, TP. Hà Nội\nEmail nhận HĐĐT: ketoan@doanhnghiep.vn',
  },
  {
    id: 'sn_bank',
    label: 'Tài khoản Thanh toán Công ty',
    content:
      'Chủ TK: CÔNG TY TNHH GIẢI PHÁP CÔNG NGHỆ VIỆT NAM\nSố TK: 0011004567890 · Ngân hàng Vietcombank (CN Hà Nội)\nNội dung CK: [Mã HĐ/Đơn hàng] - [Tên Công ty]',
  },
  {
    id: 'sn_reply',
    label: 'Mẫu phản hồi gửi Báo giá nhanh',
    content:
      'Kính gửi Quý khách hàng,\nCảm ơn Quý anh/chị đã quan tâm. Em xin gửi đính kèm bảng báo giá chi tiết theo yêu cầu. Nếu cần điều chỉnh hạng mục hoặc tiến độ, anh/chị nhắn lại để em hỗ trợ ngay nhé.\nTrân trọng!',
  },
];

function loadSnippets(): QuickSnippet[] {
  try {
    const raw = localStorage.getItem(SNIPPETS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEFAULT_SNIPPETS;
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export const GlobalQuickDockWidgets: React.FC<GlobalQuickDockWidgetsProps> = ({
  lang,
  onCreateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<DockTab>('focus');

  // Focus Pomodoro state
  const [durationMin, setDurationMin] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [soundKind, setSoundKind] = useState<SoundKind>('none');
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);

  // Snippets state
  const [snippets, setSnippets] = useState<QuickSnippet[]>(() => loadSnippets());
  const [copiedId, setCopiedId] = useState<string>('');
  const [newLabel, setNewLabel] = useState('');
  const [newContent, setNewContent] = useState('');

  // Scratchpad state
  const [noteText, setNoteText] = useState<string>(() => {
    try {
      return localStorage.getItem(SCRATCHPAD_KEY) || '';
    } catch {
      return '';
    }
  });
  const [noteToast, setNoteToast] = useState('');

  // Countdown interval
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Web Audio API zero-cost offline ambient sound synthesizer
  const stopAmbientAudio = () => {
    try {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
        gainNodeRef.current = null;
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    stopAmbientAudio();
    if (soundKind === 'none') return;
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) return;
      const ctx: AudioContext = new Ctx();
      audioCtxRef.current = ctx;

      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        // Brownian / Pink smoothing for gentle natural sound
        output[i] = (lastOut + 0.03 * white) / 1.03;
        lastOut = output[i];
        output[i] *= soundKind === 'rain' ? 2.4 : soundKind === 'wind' ? 1.8 : 1.5;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = soundKind === 'rain' ? 'bandpass' : 'lowpass';
      filter.frequency.value = soundKind === 'rain' ? 900 : soundKind === 'wind' ? 420 : 240;

      const gain = ctx.createGain();
      gain.gain.value = 0.08;
      gainNodeRef.current = gain;

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
    } catch {
      // ignore autoplay blocks
    }
    return () => stopAmbientAudio();
  }, [soundKind]);

  // Persist scratchpad
  useEffect(() => {
    try {
      localStorage.setItem(SCRATCHPAD_KEY, noteText);
    } catch {
      // ignore
    }
  }, [noteText]);

  const handleSelectDuration = (min: number) => {
    setRunning(false);
    setDurationMin(min);
    setSecondsLeft(min * 60);
  };

  const handleCopySnippet = async (s: QuickSnippet) => {
    try {
      await navigator.clipboard.writeText(s.content);
      setCopiedId(s.id);
      setTimeout(() => setCopiedId((curr) => (curr === s.id ? '' : curr)), 1600);
    } catch {
      // ignore
    }
  };

  const handleAddSnippet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newContent.trim()) return;
    const next = [{ id: `sn_${Date.now()}`, label: newLabel.trim(), content: newContent.trim() }, ...snippets];
    setSnippets(next);
    try {
      localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNewLabel('');
    setNewContent('');
  };

  const handleDeleteSnippet = (id: string) => {
    const next = snippets.filter((s) => s.id !== id);
    setSnippets(next);
    try {
      localStorage.setItem(SNIPPETS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleNoteToVinaDoc = () => {
    if (!noteText.trim()) return;
    const bk = getActiveBrandKit();
    const lines = noteText
      .trim()
      .split(/\r?\n/)
      .map((l) => `<p>${escapeHtml(l) || '&nbsp;'}</p>`)
      .join('');
    onCreateWordDoc(
      `${isVi ? 'Ghi chú nhanh' : 'Quick Note'} ${new Date().toLocaleDateString('vi-VN')}`,
      {
        html: `<h2>${isVi ? 'Ghi chú nhanh' : 'Quick Note'}</h2>${lines}`,
        fontFamily: bk.fontFamily || 'Be Vietnam Pro',
        pageSize: 'A4',
        orientation: 'portrait',
        margins: 'normal',
        zoom: 100,
      },
      'Ghi chú'
    );
    setOpen(false);
  };

  const handleNoteToVinaTask = () => {
    const lines = noteText
      .split(/\r?\n/)
      .map((l) => l.replace(/^[-*•\d.)\s]+/, '').trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    try {
      const raw = localStorage.getItem(VINATASK_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(existing) ? existing : [];
      const now = Date.now();
      const added = lines.slice(0, 12).map((line, idx) => ({
        id: `pad_${now}_${idx}`,
        title: line.slice(0, 160),
        assignee: isVi ? 'Cá nhân' : 'Self',
        dueDate: new Date(now + 2 * 86400_000).toISOString().slice(0, 10),
        status: 'todo',
        priority: 'medium',
        sourceDocTitle: isVi ? 'Sổ tay nổi' : 'Scratchpad',
        createdAt: now + idx,
      }));
      localStorage.setItem(VINATASK_KEY, JSON.stringify([...added, ...arr]));
      setNoteToast(isVi ? `Đã đẩy ${added.length} dòng thành việc trên VinaTask.` : `Pushed ${added.length} items to VinaTask.`);
      setTimeout(() => setNoteToast(''), 2500);
    } catch {
      // ignore
    }
  };

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center justify-center gap-1.5 p-2 xl:px-2.5 xl:py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
          running || soundKind !== 'none'
            ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-blue-400 text-slate-700 dark:text-slate-200'
        }`}
        title={isVi ? 'Góc Tập trung Pomodoro, Két dán nhanh & Sổ tay nổi (0đ)' : 'Focus Pomodoro, Quick Snippets & Scratchpad'}
      >
        {running ? (
          <>
            <Timer className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span className="font-mono">{mm}:{ss}</span>
          </>
        ) : (
          <>
            <Zap className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
            <span className="hidden xl:inline">{isVi ? 'Tập trung & Dán nhanh' : 'Focus & Snippets'}</span>
          </>
        )}
      </button>

      {open && (
        <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-11 z-50 w-[calc(100vw-24px)] sm:w-[370px] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
          {/* Header tabs */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setTab('focus')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  tab === 'focus'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Timer className="w-3 h-3" />
                {isVi ? 'Tập trung' : 'Focus'}
              </button>
              <button
                type="button"
                onClick={() => setTab('snippets')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  tab === 'snippets'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <ClipboardCopy className="w-3 h-3" />
                {isVi ? 'Dán nhanh' : 'Snippets'}
              </button>
              <button
                type="button"
                onClick={() => setTab('scratchpad')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  tab === 'scratchpad'
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <StickyNote className="w-3 h-3" />
                {isVi ? 'Sổ tay' : 'Pad'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tab 1: Focus Pomodoro & Ambient Sounds */}
          {tab === 'focus' && (
            <div className="p-4 space-y-4">
              <div className="text-center space-y-2">
                <div className="flex justify-center gap-1.5">
                  {[15, 25, 50, 5].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => handleSelectDuration(m)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border ${
                        durationMin === m
                          ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {m === 5 ? (isVi ? 'Nghỉ 5p' : '5m Break') : `${m}p`}
                    </button>
                  ))}
                </div>
                <div className="text-4xl font-mono font-bold tracking-wider text-slate-900 dark:text-white py-2">
                  {mm}:{ss}
                </div>
                <div className="flex justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {running ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bắt đầu tập trung' : 'Start Focus'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectDuration(durationMin)}
                    className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    title={isVi ? 'Đặt lại' : 'Reset'}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    {soundKind === 'none' ? <VolumeX className="w-3.5 h-3.5 text-slate-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-600" />}
                    {isVi ? 'Âm thanh tập trung ngoại tuyến (0đ)' : 'Offline Focus Sound (0đ)'}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'none', vi: 'Tắt', en: 'Off' },
                      { id: 'rain', vi: 'Mưa nhẹ', en: 'Rain' },
                      { id: 'wind', vi: 'Gió dịu', en: 'Breeze' },
                      { id: 'warm', vi: 'Sóng ấm', en: 'Warm' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSoundKind(s.id)}
                      className={`py-1.5 rounded-lg text-[11px] font-semibold border transition-colors ${
                        soundKind === s.id
                          ? 'border-emerald-600 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isVi ? s.vi : s.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Quick Snippets Drawer */}
          {tab === 'snippets' && (
            <div className="p-3 space-y-3 max-h-[430px] overflow-y-auto">
              <div className="space-y-2">
                {snippets.map((s) => (
                  <div
                    key={s.id}
                    className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">{s.label}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopySnippet(s)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                        >
                          {copiedId === s.id ? <Check className="w-3 h-3" /> : <ClipboardCopy className="w-3 h-3" />}
                          {copiedId === s.id ? (isVi ? 'Đã chép' : 'Copied') : isVi ? 'Chép' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSnippet(s.id)}
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 whitespace-pre-line line-clamp-3">
                      {s.content}
                    </p>
                  </div>
                ))}
              </div>

              <form onSubmit={handleAddSnippet} className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder={isVi ? 'Tên mẫu mới (vd: Chữ ký email)...' : 'New snippet label...'}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
                <textarea
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  rows={2}
                  placeholder={isVi ? 'Nội dung cần chép nhanh...' : 'Snippet content...'}
                  className="w-full text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  className="w-full inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {isVi ? 'Lưu vào Két dán nhanh' : 'Save Snippet'}
                </button>
              </form>
            </div>
          )}

          {/* Tab 3: Floating Quick Scratchpad */}
          {tab === 'scratchpad' && (
            <div className="p-3 space-y-2.5">
              <textarea
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                rows={8}
                placeholder={
                  isVi
                    ? 'Ghi nhanh ý tưởng, số điện thoại hoặc gạch đầu dòng công việc (tự lưu tức thì)...'
                    : 'Jot quick notes or bullet items (auto-saved)...'
                }
                className="w-full text-xs leading-relaxed rounded-xl border border-slate-200 dark:border-slate-700 bg-amber-50/40 dark:bg-slate-950 p-3 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
              {noteToast && <p className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">{noteToast}</p>}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={!noteText.trim()}
                  onClick={handleNoteToVinaTask}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
                >
                  <KanbanSquare className="w-3.5 h-3.5 text-indigo-600" />
                  {isVi ? 'Đẩy VinaTask' : 'To VinaTask'}
                </button>
                <button
                  type="button"
                  disabled={!noteText.trim()}
                  onClick={handleNoteToVinaDoc}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold disabled:opacity-40"
                >
                  <FileText className="w-3.5 h-3.5" />
                  {isVi ? 'Tạo VinaDoc' : 'To VinaDoc'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
