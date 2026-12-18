import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  KanbanSquare,
  ListChecks,
  Loader2,
  Plus,
  ScanSearch,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelPayload, OfficeDocument, WordPayload } from '../types';
import { extractDocTasksInWorker } from '../utils/officeWorker';

interface VinaTaskHubModalProps {
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
  onClose: () => void;
}

type TaskStatus = 'todo' | 'doing' | 'review' | 'done';
type TaskPriority = 'high' | 'medium' | 'low';

interface VinaTaskItem {
  id: string;
  title: string;
  assignee: string;
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  priority: TaskPriority;
  sourceDocTitle?: string;
  createdAt: number;
}

const TASKS_STORAGE_KEY = 'vinaoffice_vinatask_sprint_v1';

const STATUS_COLS: { id: TaskStatus; labelVi: string; labelEn: string; accent: string }[] = [
  { id: 'todo', labelVi: 'Cần làm', labelEn: 'To Do', accent: 'text-slate-700 dark:text-slate-200' },
  { id: 'doing', labelVi: 'Đang làm', labelEn: 'In Progress', accent: 'text-blue-700 dark:text-blue-300' },
  { id: 'review', labelVi: 'Chờ duyệt', labelEn: 'In Review', accent: 'text-amber-700 dark:text-amber-300' },
  { id: 'done', labelVi: 'Hoàn thành', labelEn: 'Done', accent: 'text-emerald-700 dark:text-emerald-300' },
];

function stripHtmlToText(html: string): string {
  return html
    .replace(/<(br|\/p|\/li|\/div|\/tr|\/h[1-6])[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ');
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function loadSavedTasks(): VinaTaskItem[] {
  try {
    const raw = localStorage.getItem(TASKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as VinaTaskItem[];
    }
  } catch {
    // ignore
  }
  const today = new Date();
  const d1 = new Date(today.getTime() + 2 * 86400_000).toISOString().slice(0, 10);
  const d2 = new Date(today.getTime() + 5 * 86400_000).toISOString().slice(0, 10);
  return [
    {
      id: 't_seed_1',
      title: 'Rà soát báo cáo tài chính & công nợ cuối tháng',
      assignee: 'Kế toán',
      dueDate: d1,
      status: 'doing',
      priority: 'high',
      createdAt: Date.now() - 3600_000,
    },
    {
      id: 't_seed_2',
      title: 'Chuẩn bị slide tổng kết tuần cho Ban Giám đốc',
      assignee: 'Điều hành',
      dueDate: d2,
      status: 'todo',
      priority: 'medium',
      createdAt: Date.now() - 1800_000,
    },
  ];
}

export const VinaTaskHubModal: React.FC<VinaTaskHubModalProps> = ({
  lang,
  officeDocs,
  onCreateWordDoc,
  onCreateExcelDoc,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [viewMode, setViewMode] = useState<'kanban' | 'list' | 'calendar'>('kanban');
  const [tasks, setTasks] = useState<VinaTaskItem[]>(() => loadSavedTasks());
  const [newTitle, setNewTitle] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [newDue, setNewDue] = useState(() => new Date(Date.now() + 3 * 86400_000).toISOString().slice(0, 10));
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [filterPriority, setFilterPriority] = useState<'all' | TaskPriority>('all');
  const [scanning, setScanning] = useState(false);
  const [notice, setNotice] = useState('');

  // Calendar month cursor
  const [calCursor, setCalCursor] = useState(() => {
    const n = new Date();
    return { year: n.getFullYear(), month: n.getMonth() };
  });

  const persistTasks = (next: VinaTaskItem[]) => {
    setTasks(next);
    try {
      localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    const item: VinaTaskItem = {
      id: `vt_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      title: clean,
      assignee: newAssignee.trim() || (isVi ? 'Cá nhân' : 'Me'),
      dueDate: newDue,
      status: 'todo',
      priority: newPriority,
      createdAt: Date.now(),
    };
    persistTasks([item, ...tasks]);
    setNewTitle('');
  };

  const handleMoveStatus = (id: string, nextStatus: TaskStatus) => {
    persistTasks(tasks.map((t) => (t.id === id ? { ...t, status: nextStatus } : t)));
  };

  const handleDeleteTask = (id: string) => {
    persistTasks(tasks.filter((t) => t.id !== id));
  };

  const handleScanDocsInWorker = async () => {
    setScanning(true);
    setNotice('');
    try {
      const scanInputs = officeDocs
        .filter((d) => d.type === 'word')
        .slice(0, 25)
        .map((d) => ({
          id: d.id,
          title: d.title,
          text: stripHtmlToText((d.payload as WordPayload)?.html || ''),
        }));
      const extracted = await extractDocTasksInWorker(scanInputs);
      if (extracted.length === 0) {
        setNotice(
          isVi
            ? 'Không tìm thấy dòng đầu việc ([ ], Hạn chót, Phụ trách...) trong các tài liệu VinaDoc hiện tại.'
            : 'No checklist or deadline lines detected in your current VinaDoc files.'
        );
        return;
      }
      const existingTitles = new Set(tasks.map((t) => t.title.toLowerCase()));
      const additions: VinaTaskItem[] = [];
      for (const item of extracted) {
        if (existingTitles.has(item.title.toLowerCase())) continue;
        existingTitles.add(item.title.toLowerCase());
        additions.push({
          id: `vt_doc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title: item.title,
          assignee: item.assignee || (isVi ? 'Chưa phân công' : 'Unassigned'),
          dueDate: item.dueDate || newDue,
          status: 'todo',
          priority: item.priority,
          sourceDocTitle: item.sourceDocTitle,
          createdAt: Date.now(),
        });
      }
      if (additions.length === 0) {
        setNotice(isVi ? 'Toàn bộ đầu việc trong tài liệu đã có trong danh sách.' : 'All extracted tasks are already in your board.');
      } else {
        persistTasks([...additions, ...tasks]);
        setNotice(
          isVi
            ? `Đã quét ngầm (Web Worker) và nhập ${additions.length} đầu việc từ tài liệu VinaDoc!`
            : `Imported ${additions.length} action items from VinaDoc!`
        );
      }
    } finally {
      setScanning(false);
    }
  };

  const handleExportWeeklyReportDoc = () => {
    const done = tasks.filter((t) => t.status === 'done');
    const doing = tasks.filter((t) => t.status === 'doing' || t.status === 'review');
    const todo = tasks.filter((t) => t.status === 'todo');
    const pct = tasks.length > 0 ? Math.round((done.length / tasks.length) * 100) : 0;
    const todayStr = new Date().toLocaleDateString('vi-VN');
    const html = `
      <h1 style="color:#1d4ed8;font-size:15pt;margin-bottom:4px;">BÁO CÁO HIỆU SUẤT CÔNG VIỆC TUẦN</h1>
      <p style="color:#475569;margin-top:0;">Ngày lập: ${todayStr} · Tổng số đầu việc: <strong>${tasks.length}</strong> · Tỷ lệ hoàn thành: <strong>${pct}%</strong></p>
      <h3>1. Đã hoàn thành (${done.length})</h3>
      ${done.length ? `<ul>${done.map((t) => `<li><strong>${escapeHtml(t.title)}</strong> — ${escapeHtml(t.assignee)} (${t.dueDate})</li>`).join('')}</ul>` : '<p><em>Chưa có đầu việc hoàn thành.</em></p>'}
      <h3>2. Đang triển khai & Chờ duyệt (${doing.length})</h3>
      ${doing.length ? `<ul>${doing.map((t) => `<li><strong>${escapeHtml(t.title)}</strong> — ${escapeHtml(t.assignee)} · Hạn: ${t.dueDate}</li>`).join('')}</ul>` : '<p><em>Không có.</em></p>'}
      <h3>3. Kế hoạch tuần tới (${todo.length})</h3>
      ${todo.length ? `<ul>${todo.map((t) => `<li>[ ] ${escapeHtml(t.title)} — ${escapeHtml(t.assignee)} · Hạn: ${t.dueDate}</li>`).join('')}</ul>` : '<p><em>Không có.</em></p>'}
    `;
    onCreateWordDoc(
      `Báo cáo hiệu suất tuần (${todayStr})`,
      { html, fontFamily: 'Be Vietnam Pro', pageSize: 'A4', margins: 'normal', zoom: 100 },
      'VinaTask · Báo cáo'
    );
    setNotice(isVi ? 'Đã xuất Báo cáo Hiệu suất Tuần sang VinaDoc!' : 'Exported Weekly Report to VinaDoc!');
  };

  const handleExportTaskSheet = () => {
    const cells: Record<string, string> = {
      A1: 'STT',
      B1: 'Đầu việc',
      C1: 'Phụ trách',
      D1: 'Ưu tiên',
      E1: 'Hạn chót',
      F1: 'Trạng thái',
      G1: 'Nguồn tài liệu',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {};
    ['A1', 'B1', 'C1', 'D1', 'E1', 'F1', 'G1'].forEach((k) => {
      styles[k] = { bold: true, bg: '#1d4ed8', color: '#ffffff', align: 'center' };
    });
    const statusMap: Record<TaskStatus, string> = {
      todo: 'Cần làm',
      doing: 'Đang làm',
      review: 'Chờ duyệt',
      done: 'Hoàn thành',
    };
    const prioMap: Record<TaskPriority, string> = { high: 'Cao', medium: 'Trung bình', low: 'Thấp' };
    tasks.forEach((t, idx) => {
      const r = idx + 2;
      cells[`A${r}`] = String(idx + 1);
      cells[`B${r}`] = t.title;
      cells[`C${r}`] = t.assignee;
      cells[`D${r}`] = prioMap[t.priority];
      cells[`E${r}`] = t.dueDate;
      cells[`F${r}`] = statusMap[t.status];
      cells[`G${r}`] = t.sourceDocTitle || 'VinaTask';
    });
    const payload: ExcelPayload = {
      activeSheetId: 'sh_tasks',
      sheets: [
        {
          id: 'sh_tasks',
          name: 'Sprint & Công việc',
          cells,
          styles,
          colWidths: { A: 50, B: 280, C: 130, D: 95, E: 110, F: 115, G: 160 },
          freezeRow1: true,
        },
      ],
    };
    onCreateExcelDoc('Bảng theo dõi Sprint VinaTask', payload, 'VinaTask · Sprint');
    setNotice(isVi ? 'Đã xuất Bảng theo dõi Sprint sang VinaSheet!' : 'Exported Sprint sheet to VinaSheet!');
  };

  const filteredTasks = useMemo(
    () => (filterPriority === 'all' ? tasks : tasks.filter((t) => t.priority === filterPriority)),
    [tasks, filterPriority]
  );

  const stats = useMemo(() => {
    const done = tasks.filter((t) => t.status === 'done').length;
    const todayIso = new Date().toISOString().slice(0, 10);
    const overdue = tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < todayIso).length;
    return {
      total: tasks.length,
      done,
      overdue,
      pct: tasks.length > 0 ? Math.round((done / tasks.length) * 100) : 0,
    };
  }, [tasks]);

  // Calendar cells for current month
  const calendarDays = useMemo(() => {
    const first = new Date(calCursor.year, calCursor.month, 1);
    const startWeekday = (first.getDay() + 6) % 7; // Mon=0
    const daysInMonth = new Date(calCursor.year, calCursor.month + 1, 0).getDate();
    const cells: { iso: string; day: number | null }[] = [];
    for (let i = 0; i < startWeekday; i++) cells.push({ iso: `pad_${i}`, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${calCursor.year}-${String(calCursor.month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ iso, day: d });
    }
    return cells;
  }, [calCursor]);

  const prioText = (p: TaskPriority) =>
    p === 'high' ? (isVi ? 'Cao' : 'High') : p === 'low' ? (isVi ? 'Thấp' : 'Low') : isVi ? 'Trung bình' : 'Medium';

  const prioColor = (p: TaskPriority) =>
    p === 'high' ? 'text-rose-600 dark:text-rose-400' : p === 'low' ? 'text-slate-400' : 'text-amber-600 dark:text-amber-400';

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <KanbanSquare className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaTask · Quản lý Công việc, Sprint & Lịch biểu' : 'VinaTask · Sprint Board & Team Calendar'}
              </h2>
              <div className="text-[11.5px] text-slate-500 dark:text-slate-400 flex items-center gap-2 tabular-nums">
                <span>{stats.total} {isVi ? 'đầu việc' : 'tasks'}</span>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">{stats.pct}% {isVi ? 'hoàn thành' : 'done'}</span>
                {stats.overdue > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-rose-600 dark:text-rose-400 font-semibold">{stats.overdue} {isVi ? 'quá hạn' : 'overdue'}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              {(
                [
                  { id: 'kanban', icon: KanbanSquare, label: 'Kanban' },
                  { id: 'list', icon: ListChecks, label: isVi ? 'Danh sách' : 'List' },
                  { id: 'calendar', icon: Calendar, label: isVi ? 'Lịch biểu' : 'Calendar' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewMode(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold inline-flex items-center gap-1 transition-colors ${
                    viewMode === tab.id
                      ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              title="Đóng"
              className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 inline-flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Quick Add + Action Toolbar */}
        <div className="px-5 py-3 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5 shrink-0">
          <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder={isVi ? 'Thêm đầu việc mới...' : 'Add a new task...'}
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              value={newAssignee}
              onChange={(e) => setNewAssignee(e.target.value)}
              placeholder={isVi ? 'Phụ trách' : 'Assignee'}
              className="w-32 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <input
              type="date"
              value={newDue}
              onChange={(e) => setNewDue(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-indigo-500"
            />
            <select
              value={newPriority}
              onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            >
              <option value="high">{isVi ? 'Ưu tiên Cao' : 'High'}</option>
              <option value="medium">{isVi ? 'Trung bình' : 'Medium'}</option>
              <option value="low">{isVi ? 'Thấp' : 'Low'}</option>
            </select>
            <button
              type="submit"
              className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isVi ? 'Thêm việc' : 'Add'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={scanning}
                onClick={() => void handleScanDocsInWorker()}
                className="px-2.5 py-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                {scanning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ScanSearch className="w-3.5 h-3.5" />}
                <span>{isVi ? 'Quét đầu việc từ VinaDoc' : 'Scan Tasks from VinaDoc'}</span>
              </button>
              <select
                value={filterPriority}
                onChange={(e) => setFilterPriority(e.target.value as 'all' | TaskPriority)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-700 dark:text-slate-200"
              >
                <option value="all">{isVi ? 'Mọi mức ưu tiên' : 'All priorities'}</option>
                <option value="high">{isVi ? 'Chỉ ưu tiên Cao' : 'High only'}</option>
                <option value="medium">{isVi ? 'Trung bình' : 'Medium'}</option>
                <option value="low">{isVi ? 'Thấp' : 'Low'}</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleExportWeeklyReportDoc}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-blue-700 dark:text-blue-300 inline-flex items-center gap-1.5"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất Báo cáo tuần (VinaDoc)' : 'Weekly Report (Doc)'}</span>
              </button>
              <button
                type="button"
                onClick={handleExportTaskSheet}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                <span>{isVi ? 'Xuất VinaSheet' : 'Export Sheet'}</span>
              </button>
            </div>
          </div>

          {notice && (
            <div className="px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{notice}</span>
            </div>
          )}
        </div>

        {/* Content Views */}
        <div className="flex-1 overflow-y-auto p-5">
          {viewMode === 'kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {STATUS_COLS.map((col) => {
                const colTasks = filteredTasks.filter((t) => t.status === col.id);
                return (
                  <div
                    key={col.id}
                    className="rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col gap-2.5 min-h-[260px]"
                  >
                    <div className="flex items-center justify-between pb-1 border-b border-slate-200/70 dark:border-slate-800">
                      <span className={`text-xs font-bold ${col.accent}`}>{isVi ? col.labelVi : col.labelEn}</span>
                      <span className="text-[11px] font-semibold text-slate-400 tabular-nums">{colTasks.length}</span>
                    </div>
                    <div className="space-y-2 flex-1">
                      {colTasks.map((task) => (
                        <div
                          key={task.id}
                          className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200/90 dark:border-slate-800 p-2.5 space-y-2 shadow-2xs"
                        >
                          <div className="text-xs font-semibold text-slate-900 dark:text-white leading-snug">
                            {task.title}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-1.5">
                            <span>{task.assignee}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{task.dueDate}</span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${prioColor(task.priority)}`}>{prioText(task.priority)}</span>
                          </div>
                          {task.sourceDocTitle && (
                            <div className="text-[10.5px] text-indigo-600 dark:text-indigo-400 truncate">
                              {isVi ? 'Từ:' : 'From:'} {task.sourceDocTitle}
                            </div>
                          )}
                          <div className="flex items-center justify-between pt-1 border-t border-slate-100 dark:border-slate-800">
                            <select
                              value={task.status}
                              onChange={(e) => handleMoveStatus(task.id, e.target.value as TaskStatus)}
                              className="text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-1.5 py-0.5 text-slate-700 dark:text-slate-200"
                            >
                              {STATUS_COLS.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {isVi ? c.labelVi : c.labelEn}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              onClick={() => handleDeleteTask(task.id)}
                              className="text-slate-400 hover:text-rose-500 p-0.5"
                              title="Xóa"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {colTasks.length === 0 && (
                        <div className="text-[11px] text-slate-400 text-center py-6">
                          {isVi ? 'Trống' : 'Empty'}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'list' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 text-left border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="px-3.5 py-2.5 font-semibold">{isVi ? 'Đầu việc' : 'Task'}</th>
                    <th className="px-3 py-2.5 font-semibold">{isVi ? 'Phụ trách' : 'Assignee'}</th>
                    <th className="px-3 py-2.5 font-semibold">{isVi ? 'Hạn chót' : 'Due Date'}</th>
                    <th className="px-3 py-2.5 font-semibold">{isVi ? 'Ưu tiên' : 'Priority'}</th>
                    <th className="px-3 py-2.5 font-semibold">{isVi ? 'Trạng thái' : 'Status'}</th>
                    <th className="px-3 py-2.5 text-right font-semibold">{isVi ? 'Xóa' : 'Del'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
                  {filteredTasks.map((task) => (
                    <tr key={task.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-3.5 py-2.5 font-semibold text-slate-900 dark:text-white">
                        <div>{task.title}</div>
                        {task.sourceDocTitle && (
                          <div className="text-[10.5px] font-normal text-indigo-600 dark:text-indigo-400">
                            {task.sourceDocTitle}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">{task.assignee}</td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600 dark:text-slate-300">{task.dueDate}</td>
                      <td className={`px-3 py-2.5 font-semibold ${prioColor(task.priority)}`}>{prioText(task.priority)}</td>
                      <td className="px-3 py-2.5">
                        <select
                          value={task.status}
                          onChange={(e) => handleMoveStatus(task.id, e.target.value as TaskStatus)}
                          className="text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 text-slate-700 dark:text-slate-200"
                        >
                          {STATUS_COLS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {isVi ? c.labelVi : c.labelEn}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {viewMode === 'calendar' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                  {isVi ? `Tháng ${calCursor.month + 1} / ${calCursor.year}` : `${calCursor.year}-${String(calCursor.month + 1).padStart(2, '0')}`}
                </h3>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() =>
                      setCalCursor((c) =>
                        c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCalCursor((c) =>
                        c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-bold text-slate-500 dark:text-slate-400">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {calendarDays.map((cell) => {
                  const dayTasks = cell.day ? filteredTasks.filter((t) => t.dueDate === cell.iso) : [];
                  return (
                    <div
                      key={cell.iso}
                      className={`min-h-[78px] rounded-xl border p-1.5 text-left ${
                        cell.day
                          ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800'
                          : 'bg-slate-50/40 dark:bg-slate-950/30 border-transparent'
                      }`}
                    >
                      {cell.day && (
                        <>
                          <div className="text-[11px] font-bold text-slate-600 dark:text-slate-400 tabular-nums mb-1">
                            {cell.day}
                          </div>
                          <div className="space-y-1">
                            {dayTasks.slice(0, 3).map((t) => (
                              <div
                                key={t.id}
                                title={`${t.title} (${t.assignee})`}
                                className={`text-[10px] px-1.5 py-0.5 rounded truncate font-medium ${
                                  t.status === 'done'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 line-through'
                                    : t.priority === 'high'
                                    ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                    : 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
                                }`}
                              >
                                {t.title}
                              </div>
                            ))}
                            {dayTasks.length > 3 && (
                              <div className="text-[10px] text-slate-400">+{dayTasks.length - 3}</div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
