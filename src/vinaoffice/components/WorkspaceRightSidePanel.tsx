import React, { useEffect, useMemo, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckSquare,
  CloudOff,
  CloudUpload,
  FileText,
  Link2,
  Pin,
  Plus,
  RefreshCw,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, PptPayload, WordPayload } from '../types';

export interface WorkspaceKeepNote {
  id: string;
  title: string;
  body: string;
  color: 'default' | 'yellow' | 'blue' | 'green' | 'rose';
  pinned?: boolean;
  updatedAt: number;
}

export interface WorkspaceTaskItem {
  id: string;
  title: string;
  dueDate?: string;
  done: boolean;
  linkedDocId?: string;
  linkedDocTitle?: string;
  createdAt: number;
}

export interface WorkspaceCalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  note?: string;
}

export interface OfflineSyncQueueEntry {
  docId: string;
  docTitle: string;
  queuedAt: number;
}

const KEEP_KEY = 'vinaoffice_keep_notes_v1';
const TASKS_KEY = 'vinaoffice_tasks_v1';
const EVENTS_KEY = 'vinaoffice_calendar_v1';

function loadSafe<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const NOTE_COLORS: Record<WorkspaceKeepNote['color'], string> = {
  default: 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800',
  yellow: 'bg-amber-50/90 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900',
  blue: 'bg-blue-50/90 dark:bg-blue-950/30 border-blue-200 dark:border-blue-900',
  green: 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900',
  rose: 'bg-rose-50/90 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900',
};

export const WorkspaceRightSidePanel: React.FC<{
  lang: AppLanguage;
  isOnline: boolean;
  allDocs: OfficeDocument[];
  activeDoc: OfficeDocument | null;
  offlineQueue: OfflineSyncQueueEntry[];
  onFlushOfflineQueue: () => void;
  onOpenDoc: (docId: string) => void;
  onSyncAllCrossLinks: () => number;
  onCreateMeetingMinutes?: () => void;
}> = ({
  lang,
  isOnline,
  allDocs,
  activeDoc,
  offlineQueue,
  onFlushOfflineQueue,
  onOpenDoc,
  onSyncAllCrossLinks,
  onCreateMeetingMinutes,
}) => {
  const isVi = lang === 'vi';
  const [openTab, setOpenTab] = useState<'keep' | 'tasks' | 'calendar' | 'sync' | null>(null);

  const [notes, setNotes] = useState<WorkspaceKeepNote[]>(() =>
    loadSafe<WorkspaceKeepNote[]>(KEEP_KEY, [
      {
        id: 'note_welcome',
        title: isVi ? 'Ghi chú nhanh công việc' : 'Quick Work Notes',
        body: isVi
          ? 'Ghi lại ý tưởng, số tài khoản, đầu mục cần đối chiếu khi đang soạn Doc/Sheet/Slide.'
          : 'Capture quick notes while drafting documents, sheets, or slides.',
        color: 'yellow',
        pinned: true,
        updatedAt: Date.now(),
      },
    ])
  );
  const [tasks, setTasks] = useState<WorkspaceTaskItem[]>(() =>
    loadSafe<WorkspaceTaskItem[]>(TASKS_KEY, [
      {
        id: 'task_welcome',
        title: isVi ? 'Kiểm tra & gửi báo cáo tuần cho Ban Giám đốc' : 'Review & send weekly executive report',
        dueDate: new Date().toISOString().slice(0, 10),
        done: false,
        createdAt: Date.now(),
      },
    ])
  );
  const [events, setEvents] = useState<WorkspaceCalendarEvent[]>(() =>
    loadSafe<WorkspaceCalendarEvent[]>(EVENTS_KEY, [
      {
        id: 'ev_welcome',
        title: isVi ? 'Họp giao ban đầu tuần & chốt KPI' : 'Weekly Standup & KPI Review',
        date: new Date().toISOString().slice(0, 10),
        time: '09:00',
        note: isVi ? 'Chuẩn bị VinaSlide Pitch Deck & bảng dòng tiền' : 'Prepare VinaSlide deck & cashflow sheet',
      },
    ])
  );

  // Draft inputs
  const [noteTitle, setNoteTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [noteColor, setNoteColor] = useState<WorkspaceKeepNote['color']>('yellow');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState('14:00');
  const [syncNotice, setSyncNotice] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(KEEP_KEY, JSON.stringify(notes));
    } catch {
      // ignore
    }
  }, [notes]);

  useEffect(() => {
    try {
      localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch {
      // ignore
    }
  }, [tasks]);

  useEffect(() => {
    try {
      localStorage.setItem(EVENTS_KEY, JSON.stringify(events));
    } catch {
      // ignore
    }
  }, [events]);

  // Discover cross-app links across allDocs (VinaSheet ↔ VinaDoc / VinaSlide)
  const crossLinks = useMemo(() => {
    const items: Array<{ targetDocId: string; targetTitle: string; targetType: 'word' | 'ppt'; sourceLabel: string }> = [];
    for (const d of allDocs) {
      if (d.type === 'word') {
        const wp = d.payload as WordPayload;
        (wp.liveExcelLinks || []).forEach((lk) => {
          items.push({
            targetDocId: d.id,
            targetTitle: d.title,
            targetType: 'word',
            sourceLabel: `${lk.title} (${lk.range})`,
          });
        });
      } else if (d.type === 'ppt') {
        const pp = d.payload as PptPayload;
        pp.slides.forEach((sl) => {
          sl.elements.forEach((el) => {
            if (el.linkedChart) {
              items.push({
                targetDocId: d.id,
                targetTitle: d.title,
                targetType: 'ppt',
                sourceLabel: `${el.linkedChart.sourceDocTitle} · ${el.linkedChart.sheetName}`,
              });
            }
          });
        });
      }
    }
    return items;
  }, [allDocs]);

  const sheetCount = useMemo(() => allDocs.filter((d) => d.type === 'excel').length, [allDocs]);
  const pendingTasksCount = tasks.filter((t) => !t.done).length;

  const railButtons = [
    {
      id: 'keep' as const,
      icon: StickyNote,
      label: isVi ? 'Ghi chú Keep' : 'Keep Notes',
      color: 'text-amber-600 dark:text-amber-400',
      badge: 0,
    },
    {
      id: 'tasks' as const,
      icon: CheckSquare,
      label: isVi ? 'Việc cần làm (Tasks)' : 'Tasks',
      color: 'text-blue-600 dark:text-blue-400',
      badge: pendingTasksCount,
    },
    {
      id: 'calendar' as const,
      icon: CalendarDays,
      label: isVi ? 'Lịch họp (Calendar)' : 'Calendar',
      color: 'text-emerald-600 dark:text-emerald-400',
      badge: events.length,
    },
    {
      id: 'sync' as const,
      icon: offlineQueue.length > 0 ? CloudOff : Link2,
      label: isVi ? 'Liên kết chéo & Ngoại tuyến' : 'Cross-Sync & Offline',
      color: offlineQueue.length > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-indigo-600 dark:text-indigo-400',
      badge: offlineQueue.length || crossLinks.length,
    },
  ];

  return (
    <div className="hidden lg:flex shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
      {/* Expanded Drawer */}
      {openTab && (
        <div className="w-72 border-r border-slate-200 dark:border-slate-800 flex flex-col bg-slate-50/40 dark:bg-slate-950/40">
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {railButtons.find((b) => b.id === openTab)?.label}
            </span>
            <button
              type="button"
              onClick={() => setOpenTab(null)}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-3">
            {/* TAB 1: KEEP NOTES */}
            {openTab === 'keep' && (
              <>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <input
                    value={noteTitle}
                    onChange={(e) => setNoteTitle(e.target.value)}
                    placeholder={isVi ? 'Tiêu đề ghi chú...' : 'Note title...'}
                    className="w-full px-2 py-1 text-xs font-semibold bg-transparent focus:outline-none text-slate-900 dark:text-white"
                  />
                  <textarea
                    rows={2}
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder={isVi ? 'Ghi chú nhanh (số liệu, ý tưởng, đầu mục)...' : 'Take a quick note...'}
                    className="w-full px-2 py-1 text-xs bg-transparent focus:outline-none text-slate-700 dark:text-slate-200 resize-none"
                  />
                  <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1">
                      {(['yellow', 'blue', 'green', 'rose', 'default'] as const).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNoteColor(c)}
                          className={`w-4 h-4 rounded-full border ${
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
                      className="px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-[11px] font-semibold"
                    >
                      {isVi ? 'Lưu' : 'Save'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {[...notes]
                    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)))
                    .map((n) => (
                      <div key={n.id} className={`p-2.5 rounded-xl border ${NOTE_COLORS[n.color]} space-y-1`}>
                        <div className="flex items-start justify-between gap-1">
                          <div className="text-xs font-bold text-slate-900 dark:text-white">{n.title}</div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                setNotes((prev) => prev.map((x) => (x.id === n.id ? { ...x, pinned: !x.pinned } : x)))
                              }
                              className={`p-1 rounded ${n.pinned ? 'text-amber-600' : 'text-slate-400 hover:text-slate-700'}`}
                            >
                              <Pin className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setNotes((prev) => prev.filter((x) => x.id !== n.id))}
                              className="p-1 rounded text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                        {n.body && (
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                            {n.body}
                          </p>
                        )}
                      </div>
                    ))}
                </div>
              </>
            )}

            {/* TAB 2: TASKS */}
            {openTab === 'tasks' && (
              <>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <input
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && taskTitle.trim()) {
                        setTasks((prev) => [
                          {
                            id: `tsk_${Date.now()}`,
                            title: taskTitle.trim(),
                            dueDate: taskDue,
                            done: false,
                            linkedDocId: activeDoc?.id,
                            linkedDocTitle: activeDoc?.title,
                            createdAt: Date.now(),
                          },
                          ...prev,
                        ]);
                        setTaskTitle('');
                      }
                    }}
                    placeholder={isVi ? 'Thêm đầu việc cần làm...' : 'Add a task...'}
                    className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="date"
                      value={taskDue}
                      onChange={(e) => setTaskDue(e.target.value)}
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!taskTitle.trim()) return;
                        setTasks((prev) => [
                          {
                            id: `tsk_${Date.now()}`,
                            title: taskTitle.trim(),
                            dueDate: taskDue,
                            done: false,
                            linkedDocId: activeDoc?.id,
                            linkedDocTitle: activeDoc?.title,
                            createdAt: Date.now(),
                          },
                          ...prev,
                        ]);
                        setTaskTitle('');
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isVi ? 'Thêm' : 'Add'}</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  {tasks.map((tk) => (
                    <div
                      key={tk.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start gap-2"
                    >
                      <button
                        type="button"
                        onClick={() => setTasks((prev) => prev.map((x) => (x.id === tk.id ? { ...x, done: !x.done } : x)))}
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          tk.done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {tk.done && <Check className="w-3 h-3" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className={`text-xs font-medium ${tk.done ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {tk.title}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5 text-[10.5px] text-slate-500">
                          {tk.dueDate && <span>Hạn: {tk.dueDate}</span>}
                          {tk.linkedDocId && tk.linkedDocTitle && (
                            <button
                              type="button"
                              onClick={() => onOpenDoc(tk.linkedDocId!)}
                              className="inline-flex items-center gap-0.5 text-blue-600 hover:underline truncate max-w-[140px]"
                            >
                              <FileText className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate">{tk.linkedDocTitle}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTasks((prev) => prev.filter((x) => x.id !== tk.id))}
                        className="p-0.5 text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* TAB 3: CALENDAR */}
            {openTab === 'calendar' && (
              <>
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <input
                    value={evTitle}
                    onChange={(e) => setEvTitle(e.target.value)}
                    placeholder={isVi ? 'Tên lịch họp / hạn chót...' : 'Meeting or deadline title...'}
                    className="w-full px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  />
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      type="date"
                      value={evDate}
                      onChange={(e) => setEvDate(e.target.value)}
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                    <input
                      type="time"
                      value={evTime}
                      onChange={(e) => setEvTime(e.target.value)}
                      className="px-2 py-1 text-[11px] rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    {onCreateMeetingMinutes && (
                      <button
                        type="button"
                        onClick={onCreateMeetingMinutes}
                        className="text-[11px] font-semibold text-blue-600 hover:underline"
                      >
                        {isVi ? '+ Tạo biên bản họp' : '+ Meeting notes'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        if (!evTitle.trim()) return;
                        setEvents((prev) => [
                          { id: `ev_${Date.now()}`, title: evTitle.trim(), date: evDate, time: evTime },
                          ...prev,
                        ]);
                        setEvTitle('');
                      }}
                      className="ml-auto px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                    >
                      {isVi ? 'Thêm lịch' : 'Add'}
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {events.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                          {ev.date} · {ev.time}
                        </span>
                        <button
                          type="button"
                          onClick={() => setEvents((prev) => prev.filter((x) => x.id !== ev.id))}
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">{ev.title}</div>
                      {ev.note && <div className="text-[11px] text-slate-500">{ev.note}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}

            {/* TAB 4: CROSS-APP SYNC & OFFLINE SYNC QUEUE */}
            {openTab === 'sync' && (
              <div className="space-y-3">
                {/* Offline Sync Queue Card */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <CloudUpload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{isVi ? 'Hàng đợi Ngoại tuyến' : 'Offline Sync Queue'}</span>
                    </div>
                    <span
                      className={`text-[10.5px] font-semibold ${
                        isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600'
                      }`}
                    >
                      {isOnline ? (isVi ? 'Trực tuyến' : 'Online') : isVi ? 'Đang mất mạng' : 'Offline'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {offlineQueue.length === 0
                      ? isVi
                        ? 'Mọi thay đổi đã đồng bộ an toàn. Khi mất mạng, bản sửa sẽ tự lưu vào bộ nhớ máy và đẩy lên Cloud ngay khi có mạng lại.'
                        : 'All edits synced. Offline edits queue locally and auto-sync upon reconnection.'
                      : isVi
                      ? `Có ${offlineQueue.length} tài liệu đang chờ đẩy lên Cloud.`
                      : `${offlineQueue.length} document(s) pending cloud sync.`}
                  </p>
                  {offlineQueue.length > 0 && (
                    <div className="space-y-1">
                      {offlineQueue.map((q) => (
                        <div key={q.docId} className="text-[11px] px-2 py-1 rounded bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 truncate">
                          • {q.docTitle}
                        </div>
                      ))}
                      <button
                        type="button"
                        disabled={!isOnline}
                        onClick={onFlushOfflineQueue}
                        className="w-full py-1.5 rounded-lg bg-blue-600 disabled:opacity-50 hover:bg-blue-700 text-white text-xs font-semibold"
                      >
                        {isVi ? 'Đẩy lên Cloud ngay' : 'Sync Pending Now'}
                      </button>
                    </div>
                  )}
                </div>

                {/* Cross-App Linked Sync (VinaSheet ↔ VinaDoc / VinaSlide) */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{isVi ? 'Liên kết chéo VinaSheet' : 'Linked Sheet Charts'}</span>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">{crossLinks.length}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    {isVi
                      ? `Đang có ${sheetCount} bảng tính VinaSheet sẵn sàng nhúng sang VinaDoc & VinaSlide.`
                      : `${sheetCount} VinaSheet workbooks available to link into Docs & Slides.`}
                  </p>
                  {crossLinks.length > 0 && (
                    <div className="space-y-1.5">
                      {crossLinks.map((lk, idx) => (
                        <button
                          key={`${lk.targetDocId}_${idx}`}
                          type="button"
                          onClick={() => onOpenDoc(lk.targetDocId)}
                          className="w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-emerald-500 text-[11px]"
                        >
                          <div className="font-semibold text-slate-900 dark:text-white truncate">{lk.targetTitle}</div>
                          <div className="text-[10px] text-slate-500 truncate">← {lk.sourceLabel}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const updated = onSyncAllCrossLinks();
                      setSyncNotice(
                        isVi
                          ? updated > 0
                            ? `Đã cập nhật đồng bộ ${updated} biểu đồ liên kết từ VinaSheet!`
                            : 'Tất cả biểu đồ liên kết đã ở phiên bản mới nhất.'
                          : updated > 0
                          ? `Synced ${updated} linked chart(s)!`
                          : 'All linked charts are up to date.'
                      );
                      setTimeout(() => setSyncNotice(''), 3000);
                    }}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isVi ? 'Cập nhật đồng bộ tất cả' : 'Sync All Linked Data'}</span>
                  </button>
                  {syncNotice && (
                    <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">{syncNotice}</div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Compact 44px Right Icon Rail */}
      <div className="w-11 flex flex-col items-center py-3 gap-2">
        {railButtons.map((btn) => {
          const active = openTab === btn.id;
          return (
            <button
              key={btn.id}
              type="button"
              onClick={() => setOpenTab((curr) => (curr === btn.id ? null : btn.id))}
              title={btn.label}
              className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                active
                  ? 'bg-slate-100 dark:bg-slate-800 ring-1 ring-slate-300 dark:ring-slate-700'
                  : 'hover:bg-slate-100 dark:hover:bg-slate-800/70'
              }`}
            >
              <btn.icon className={`w-4 h-4 ${btn.color}`} />
              {btn.badge > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-slate-900 dark:bg-blue-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                  {btn.badge > 9 ? '9+' : btn.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
