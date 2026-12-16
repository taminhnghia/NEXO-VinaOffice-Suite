import React, { useEffect, useMemo, useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellRing,
  CalendarDays,
  Check,
  FileText,
  Pin,
  Plus,
  Search,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';
import type { WorkspaceKeepNote } from './WorkspaceRightSidePanel';

export interface ScheduledReminderItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  note?: string;
  priority: 'normal' | 'high' | 'urgent';
  repeat: 'none' | 'daily' | 'weekly';
  done: boolean;
  notified?: boolean;
  createdAt: number;
}

const REMINDERS_KEY = 'vinaoffice_reminders_v1';
const KEEP_KEY = 'vinaoffice_keep_notes_v1';

function loadJsonSafe<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function playGentleReminderChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.16);
      gain.gain.setValueAtTime(0.001, now + idx * 0.16);
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.16 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.16);
      osc.stop(now + idx * 0.16 + 0.35);
    });
  } catch {
    // ignore audio context block
  }
}

export function useDueRemindersWatcher() {
  const [dueReminder, setDueReminder] = useState<ScheduledReminderItem | null>(null);

  useEffect(() => {
    const checkDue = () => {
      const list = loadJsonSafe<ScheduledReminderItem[]>(REMINDERS_KEY, []);
      const nowMs = Date.now();
      let changed = false;
      const updated = list.map((item) => {
        if (item.done || item.notified) return item;
        const targetMs = new Date(`${item.date}T${item.time || '09:00'}:00`).getTime();
        if (!Number.isNaN(targetMs) && targetMs <= nowMs && nowMs - targetMs < 24 * 60 * 60 * 1000) {
          changed = true;
          setDueReminder(item);
          playGentleReminderChime();
          if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
            try {
              new Notification(`Nhắc lịch VinaOffice: ${item.title}`, {
                body: item.note || `${item.date} ${item.time}`,
              });
            } catch {
              // ignore
            }
          }
          return { ...item, notified: true };
        }
        return item;
      });
      if (changed) {
        try {
          localStorage.setItem(REMINDERS_KEY, JSON.stringify(updated));
        } catch {
          // ignore
        }
      }
    };
    checkDue();
    const id = window.setInterval(checkDue, 20000);
    return () => window.clearInterval(id);
  }, []);

  const dismissDue = () => setDueReminder(null);

  const snoozeDue = (minutes = 10) => {
    if (!dueReminder) return;
    const list = loadJsonSafe<ScheduledReminderItem[]>(REMINDERS_KEY, []);
    const nextDt = new Date(Date.now() + minutes * 60_000);
    const nextDate = nextDt.toISOString().slice(0, 10);
    const nextTime = `${String(nextDt.getHours()).padStart(2, '0')}:${String(nextDt.getMinutes()).padStart(2, '0')}`;
    const updated = list.map((item) =>
      item.id === dueReminder.id ? { ...item, date: nextDate, time: nextTime, notified: false } : item
    );
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(updated));
    } catch {
      // ignore
    }
    setDueReminder(null);
  };

  return { dueReminder, dismissDue, snoozeDue };
}

const NOTE_BG: Record<WorkspaceKeepNote['color'], string> = {
  default: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800',
  yellow: 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
  blue: 'bg-blue-50/90 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900',
  green: 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
  rose: 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900',
};

export const ScheduleReminderNotesModal: React.FC<{
  lang: AppLanguage;
  onExportToWord?: (title: string, html: string) => void;
  onClose: () => void;
}> = ({ lang, onExportToWord, onClose }) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<'reminders' | 'notes'>('reminders');
  const [search, setSearch] = useState('');

  const [reminders, setReminders] = useState<ScheduledReminderItem[]>(() =>
    loadJsonSafe<ScheduledReminderItem[]>(REMINDERS_KEY, [
      {
        id: 'rem_demo_1',
        title: isVi ? 'Gửi báo cáo tiến độ tuần & chốt lịch họp khách hàng' : 'Send weekly progress report & confirm client meeting',
        date: new Date().toISOString().slice(0, 10),
        time: '16:30',
        note: isVi ? 'Đính kèm bản VinaDoc đã duyệt ký và bảng số liệu VinaSheet.' : 'Attach approved VinaDoc & VinaSheet numbers.',
        priority: 'high',
        repeat: 'weekly',
        done: false,
        notified: false,
        createdAt: Date.now(),
      },
    ])
  );

  const [notes, setNotes] = useState<WorkspaceKeepNote[]>(() =>
    loadJsonSafe<WorkspaceKeepNote[]>(KEEP_KEY, [
      {
        id: 'note_demo_1',
        title: isVi ? 'Ghi chú đầu việc quan trọng' : 'Key Action Notes',
        body: isVi
          ? '1. Kiểm tra lại báo giá VAT 8% trước khi gửi.\n2. Xác nhận lịch ký hợp đồng thứ Sáu 14:00.'
          : '1. Double-check 8% VAT quotation.\n2. Confirm Friday 2:00 PM contract signing.',
        color: 'yellow',
        pinned: true,
        updatedAt: Date.now(),
      },
    ])
  );

  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [remTime, setRemTime] = useState('09:00');
  const [remNote, setRemNote] = useState('');
  const [remPriority, setRemPriority] = useState<'normal' | 'high' | 'urgent'>('normal');
  const [remRepeat, setRemRepeat] = useState<'none' | 'daily' | 'weekly'>('none');

  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteColor, setNoteColor] = useState<WorkspaceKeepNote['color']>('yellow');
  const [notifPerm, setNotifPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    try {
      localStorage.setItem(REMINDERS_KEY, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(KEEP_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const requestBrowserNotif = async () => {
    if (typeof Notification === 'undefined') return;
    try {
      const p = await Notification.requestPermission();
      setNotifPerm(p);
    } catch {
      // ignore
    }
  };

  const filteredReminders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...reminders]
      .filter((r) => !q || `${r.title} ${r.note || ''}`.toLowerCase().includes(q))
      .sort((a, b) => Number(a.done) - Number(b.done) || `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [reminders, search]);

  const filteredNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...notes]
      .filter((n) => !q || `${n.title} ${n.body}`.toLowerCase().includes(q))
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt);
  }, [notes, search]);

  const handleExportWord = () => {
    if (!onExportToWord) return;
    const html = `
      <h1>${isVi ? 'LỊCH NHẮC VIỆC & GHI CHÚ CÁ NHÂN' : 'SCHEDULE REMINDERS & NOTES'}</h1>
      <p><em>${isVi ? 'Xuất từ VinaOffice AI ngày' : 'Exported on'} ${new Date().toLocaleDateString('vi-VN')}</em></p>
      <h2>${isVi ? '1. Danh sách Nhắc lịch' : '1. Scheduled Reminders'}</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead><tr style="background:#0f172a;color:#fff;"><th style="border:1px solid #cbd5e1;padding:6px;">${
          isVi ? 'Ngày giờ' : 'Date & Time'
        }</th><th style="border:1px solid #cbd5e1;padding:6px;">${isVi ? 'Nội dung nhắc' : 'Reminder'}</th><th style="border:1px solid #cbd5e1;padding:6px;">${
      isVi ? 'Trạng thái' : 'Status'
    }</th></tr></thead>
        <tbody>
          ${reminders
            .map(
              (r) =>
                `<tr><td style="border:1px solid #cbd5e1;padding:6px;">${r.date} ${r.time}</td><td style="border:1px solid #cbd5e1;padding:6px;"><strong>${r.title}</strong>${
                  r.note ? `<br/><span style="color:#475569;">${r.note}</span>` : ''
                }</td><td style="border:1px solid #cbd5e1;padding:6px;">${r.done ? 'Đã xong' : 'Đang hẹn'}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
      <h2>${isVi ? '2. Ghi chú nhanh (Notes)' : '2. Quick Notes'}</h2>
      ${notes
        .map(
          (n) =>
            `<div style="margin:8px 0;padding:10px;border:1px solid #cbd5e1;border-radius:6px;"><strong>${n.title}</strong><p style="white-space:pre-wrap;margin:4px 0 0;">${n.body}</p></div>`
        )
        .join('')}
    `;
    onExportToWord(isVi ? 'Lịch nhắc việc & Ghi chú cá nhân' : 'Schedule Reminders & Notes', html);
    onClose();
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
    >
      <div className="w-full max-w-4xl max-h-[88vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header with Pinned Top-Right Close Button */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
              <AlarmClock className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                {isVi ? 'Nhắc lịch Thông minh & Ghi chú Văn phòng' : 'Smart Schedule Reminders & Office Notes'}
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                {isVi
                  ? 'Hẹn giờ báo chuông tự động, ghim ghi chú màu và đồng bộ sẵn với thanh bên phải Workspace'
                  : 'Timed chime alerts, color-coded notes & synced with Workspace Side Panel'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {notifPerm !== 'granted' && notifPerm !== 'unsupported' && (
              <button
                type="button"
                onClick={requestBrowserNotif}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs font-semibold whitespace-nowrap"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{isVi ? 'Bật thông báo' : 'Notifications'}</span>
              </button>
            )}
            {onExportToWord && (
              <button
                type="button"
                onClick={handleExportWord}
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-blue-500 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Xuất VinaDoc' : 'Export Doc'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng cửa sổ nhắc lịch' : 'Close reminders'}
              className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-slate-700 flex items-center justify-center shrink-0 transition-colors"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>
        </div>

        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('reminders')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold ${
                tab === 'reminders'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5 text-emerald-600" />
              <span>
                {isVi ? `Nhắc lịch (${reminders.filter((r) => !r.done).length})` : `Reminders (${reminders.filter((r) => !r.done).length})`}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTab('notes')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold ${
                tab === 'notes'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-500'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5 text-amber-600" />
              <span>{isVi ? `Ghi chú (${notes.length})` : `Notes (${notes.length})`}</span>
            </button>
          </div>

          <div className="relative w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isVi ? 'Tìm lịch hẹn / ghi chú...' : 'Search reminders or notes...'}
              className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {tab === 'reminders' ? (
            <>
              <div className="lg:col-span-5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-2.5 h-fit">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Tạo lịch nhắc mới' : 'Create Reminder'}
                </div>
                <input
                  value={remTitle}
                  onChange={(e) => setRemTitle(e.target.value)}
                  placeholder={isVi ? 'VD: Nộp tờ khai thuế Quý / Họp khách hàng...' : 'e.g., Client call / Submit report...'}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={remDate}
                    onChange={(e) => setRemDate(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <input
                    type="time"
                    value={remTime}
                    onChange={(e) => setRemTime(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <select
                    value={remPriority}
                    onChange={(e) => setRemPriority(e.target.value as 'normal' | 'high' | 'urgent')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="normal">{isVi ? 'Ưu tiên: Bình thường' : 'Priority: Normal'}</option>
                    <option value="high">{isVi ? 'Ưu tiên: Quan trọng' : 'Priority: High'}</option>
                    <option value="urgent">{isVi ? 'Ưu tiên: Khẩn cấp' : 'Priority: Urgent'}</option>
                  </select>
                  <select
                    value={remRepeat}
                    onChange={(e) => setRemRepeat(e.target.value as 'none' | 'daily' | 'weekly')}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="none">{isVi ? 'Lặp: 1 lần' : 'Repeat: Once'}</option>
                    <option value="daily">{isVi ? 'Lặp: Hàng ngày' : 'Repeat: Daily'}</option>
                    <option value="weekly">{isVi ? 'Lặp: Hàng tuần' : 'Repeat: Weekly'}</option>
                  </select>
                </div>
                <textarea
                  rows={2}
                  value={remNote}
                  onChange={(e) => setRemNote(e.target.value)}
                  placeholder={isVi ? 'Ghi chú đính kèm (địa điểm, link họp, tài liệu)...' : 'Optional notes / meeting link...'}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!remTitle.trim()) return;
                    setReminders((prev) => [
                      {
                        id: `rem_${Date.now()}`,
                        title: remTitle.trim(),
                        date: remDate,
                        time: remTime,
                        note: remNote.trim() || undefined,
                        priority: remPriority,
                        repeat: remRepeat,
                        done: false,
                        notified: false,
                        createdAt: Date.now(),
                      },
                      ...prev,
                    ]);
                    setRemTitle('');
                    setRemNote('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Đặt lịch nhắc' : 'Schedule Reminder'}</span>
                </button>
              </div>

              <div className="lg:col-span-7 space-y-2">
                {filteredReminders.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
                    {isVi ? 'Chưa có lịch nhắc nào. Tạo lịch hẹn đầu tiên ở khung bên trái.' : 'No reminders scheduled yet.'}
                  </div>
                ) : (
                  filteredReminders.map((r) => (
                    <div
                      key={r.id}
                      className={`p-3 rounded-xl border flex items-start gap-2.5 ${
                        r.done
                          ? 'border-slate-200/70 dark:border-slate-800/70 opacity-60'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setReminders((prev) => prev.map((x) => (x.id === r.id ? { ...x, done: !x.done } : x)))
                        }
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          r.done ? 'bg-emerald-600 border-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {r.done && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`text-xs font-bold ${r.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                            {r.title}
                          </span>
                          <span
                            className={`text-[10.5px] font-semibold shrink-0 ${
                              r.priority === 'urgent'
                                ? 'text-rose-600'
                                : r.priority === 'high'
                                ? 'text-amber-600'
                                : 'text-slate-500'
                            }`}
                          >
                            {r.priority === 'urgent' ? (isVi ? 'Khẩn' : 'Urgent') : r.priority === 'high' ? (isVi ? 'Quan trọng' : 'High') : isVi ? 'Thường' : 'Normal'}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                          {r.date} · {r.time}
                          {r.repeat !== 'none' && (
                            <span className="font-sans text-slate-500 ml-1.5">
                              · {r.repeat === 'daily' ? (isVi ? 'Hàng ngày' : 'Daily') : isVi ? 'Hàng tuần' : 'Weekly'}
                            </span>
                          )}
                        </div>
                        {r.note && <p className="text-[11px] text-slate-500 dark:text-slate-400">{r.note}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => setReminders((prev) => prev.filter((x) => x.id !== r.id))}
                        className="p-1 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          ) : (
            <>
              <div className="lg:col-span-5 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/60 space-y-2.5 h-fit">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Viết ghi chú mới' : 'Create Quick Note'}
                </div>
                <input
                  value={noteTitle}
                  onChange={(e) => setNoteTitle(e.target.value)}
                  placeholder={isVi ? 'Tiêu đề ghi chú...' : 'Note title...'}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                />
                <textarea
                  rows={4}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder={isVi ? 'Nội dung ghi chú, checklist, số liệu nhanh...' : 'Write note content...'}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    {(['yellow', 'blue', 'green', 'rose', 'default'] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNoteColor(c)}
                        className={`w-5 h-5 rounded-full border ${
                          c === 'yellow'
                            ? 'bg-amber-200 border-amber-400'
                            : c === 'blue'
                            ? 'bg-blue-200 border-blue-400'
                            : c === 'green'
                            ? 'bg-emerald-200 border-emerald-400'
                            : c === 'rose'
                            ? 'bg-rose-200 border-rose-400'
                            : 'bg-white border-slate-300'
                        } ${noteColor === c ? 'ring-2 ring-blue-600' : ''}`}
                      />
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!noteTitle.trim() && !noteBody.trim()) return;
                      setNotes((prev) => [
                        {
                          id: `note_${Date.now()}`,
                          title: noteTitle.trim() || (isVi ? 'Ghi chú nhanh' : 'Quick Note'),
                          body: noteBody.trim(),
                          color: noteColor,
                          pinned: false,
                          updatedAt: Date.now(),
                        },
                        ...prev,
                      ]);
                      setNoteTitle('');
                      setNoteBody('');
                    }}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-xs font-semibold"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Lưu ghi chú' : 'Save Note'}</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 content-start">
                {filteredNotes.map((n) => (
                  <div key={n.id} className={`p-3 rounded-xl border ${NOTE_BG[n.color]} space-y-1.5`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setNotes((prev) => prev.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))}
                          className={`p-1 rounded ${n.pinned ? 'text-amber-600' : 'text-slate-400 hover:text-slate-700'}`}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotes((prev) => prev.filter((x) => x.id !== n.id))}
                          className="p-1 rounded text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">{n.body}</p>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Clean Footer Bar with Mobile Export + Clear Close Action */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            {onExportToWord && (
              <button
                type="button"
                onClick={handleExportWord}
                className="sm:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200"
              >
                <FileText className="w-3.5 h-3.5 text-blue-600" />
                <span>{isVi ? 'Xuất VinaDoc' : 'Export Doc'}</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isVi ? 'Đóng' : 'Close'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const DueReminderToastBanner: React.FC<{
  lang: AppLanguage;
  reminder: ScheduledReminderItem;
  onSnooze: () => void;
  onDismiss: () => void;
}> = ({ lang, reminder, onSnooze, onDismiss }) => {
  const isVi = lang === 'vi';
  return (
    <div className="fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-xl border border-amber-400 bg-white dark:bg-slate-900 shadow-2xl p-3.5 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400">
          <BellRing className="w-4 h-4 shrink-0" />
          <span className="text-xs font-bold">{isVi ? 'Đến giờ nhắc lịch!' : 'Reminder Due!'}</span>
        </div>
        <button type="button" onClick={onDismiss} className="text-slate-400 hover:text-slate-600">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="text-xs font-semibold text-slate-900 dark:text-white">{reminder.title}</div>
      {reminder.note && <p className="text-[11px] text-slate-500">{reminder.note}</p>}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={onSnooze}
          className="flex-1 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          {isVi ? 'Nhắc lại sau 10p' : 'Snooze 10m'}
        </button>
        <button
          type="button"
          onClick={onDismiss}
          className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
        >
          {isVi ? 'Đã hiểu' : 'Dismiss'}
        </button>
      </div>
    </div>
  );
};
