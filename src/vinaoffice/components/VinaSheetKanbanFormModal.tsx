import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Columns3,
  GripVertical,
  Plus,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { AppLanguage, ExcelSheet } from '../types';

export type VinaSheetKanbanFormTab = 'kanban' | 'form';

interface VinaSheetKanbanFormModalProps {
  open: boolean;
  initialTab: VinaSheetKanbanFormTab;
  lang: AppLanguage;
  sheet: ExcelSheet;
  evaluatedMap: Record<string, string | number | boolean>;
  onUpdateCells: (updates: Record<string, string>, toast: string) => void;
  onAddSheet: (sheet: ExcelSheet, makeActive?: boolean) => void;
  onClose: () => void;
}

const COL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

interface ColumnMeta {
  col: string;
  header: string;
  uniqueValues: string[];
}

interface RowRecord {
  rowNum: number;
  values: Record<string, string>;
}

const DEFAULT_KANBAN_STAGES = ['Cần làm', 'Đang thực hiện', 'Chờ duyệt', 'Hoàn thành'];

function parseSheetTable(sheet: ExcelSheet, evaluatedMap: Record<string, string | number | boolean>) {
  const cells = sheet.cells || {};
  let maxRow = 1;
  let maxColIdx = 0;

  Object.keys(cells).forEach((ref) => {
    const m = ref.match(/^([A-Z]+)(\d+)$/);
    if (!m) return;
    const colIdx = COL_LETTERS.indexOf(m[1]);
    const r = parseInt(m[2], 10);
    if (colIdx >= 0 && colIdx > maxColIdx) maxColIdx = colIdx;
    if (r > maxRow) maxRow = r;
  });

  const readVal = (ref: string) => {
    const raw = evaluatedMap[ref] ?? cells[ref] ?? '';
    return String(raw).trim();
  };

  const columns: ColumnMeta[] = [];
  for (let c = 0; c <= Math.min(maxColIdx, 15); c++) {
    const col = COL_LETTERS[c];
    const header = readVal(`${col}1`);
    if (!header) continue;
    const uniq = new Set<string>();
    for (let r = 2; r <= maxRow; r++) {
      const val = readVal(`${col}${r}`);
      if (val) uniq.add(val);
    }
    columns.push({
      col,
      header,
      uniqueValues: Array.from(uniq).slice(0, 16),
    });
  }

  const rows: RowRecord[] = [];
  for (let r = 2; r <= maxRow; r++) {
    const values: Record<string, string> = {};
    let hasAny = false;
    columns.forEach((cm) => {
      const val = readVal(`${cm.col}${r}`);
      values[cm.col] = val;
      if (val) hasAny = true;
    });
    if (hasAny) {
      rows.push({ rowNum: r, values });
    }
  }

  return { columns, rows, nextRow: Math.max(2, maxRow + 1) };
}

function guessCol(columns: ColumnMeta[], patterns: RegExp[], fallbackIdx: number): string {
  const hit = columns.find((c) => patterns.some((rx) => rx.test(c.header.toLowerCase())));
  if (hit) return hit.col;
  return columns[fallbackIdx]?.col || columns[0]?.col || 'A';
}

function buildDemoKanbanSheet(): ExcelSheet {
  const id = `kanban_${Date.now()}`;
  const cells: Record<string, string> = {
    A1: 'Tên công việc',
    B1: 'Trạng thái',
    C1: 'Phụ trách',
    D1: 'Ưu tiên',
    E1: 'Hạn hoàn thành',
    F1: 'Ghi chú',

    A2: 'Khảo sát nhu cầu khách hàng Quý II',
    B2: 'Hoàn thành',
    C2: 'Nguyễn Minh Tuấn',
    D2: 'Cao',
    E2: '2026-04-08',
    F2: 'Đã gửi báo cáo tổng hợp cho BGĐ',

    A3: 'Thiết kế Landing Page & Bộ nhận diện mới',
    B3: 'Đang thực hiện',
    C3: 'Trần Thảo Vy',
    D3: 'Cao',
    E3: '2026-04-16',
    F3: 'Đang hoàn thiện bản Desktop + Mobile',

    A4: 'Tích hợp cổng thanh toán VietQR tự động',
    B4: 'Chờ duyệt',
    C4: 'Lê Hoàng Nam',
    D4: 'Khẩn cấp',
    E4: '2026-04-14',
    F4: 'Chờ phòng Kế toán kiểm thử đối soát',

    A5: 'Lập kế hoạch ngân sách Truyền thông Q2',
    B5: 'Cần làm',
    C5: 'Phạm Lan Anh',
    D5: 'Trung bình',
    E5: '2026-04-20',
    F5: 'Phối hợp phòng Marketing & Sales',

    A6: 'Đào tạo đội ngũ vận hành quy trình mới',
    B6: 'Cần làm',
    C6: 'Đỗ Quốc Bảo',
    D6: 'Trung bình',
    E6: '2026-04-25',
    F6: '2 buổi trực tuyến + tài liệu hướng dẫn',

    A7: 'Kiểm thử hiệu năng & Bảo mật hệ thống',
    B7: 'Đang thực hiện',
    C7: 'Vũ Quang Huy',
    D7: 'Cao',
    E7: '2026-04-18',
    F7: 'Đạt 99.9% uptime trong bài test tải',
  };

  const styles: ExcelSheet['styles'] = {};
  ['A1', 'B1', 'C1', 'D1', 'E1', 'F1'].forEach((ref) => {
    styles[ref] = { bold: true, bg: '#065f46', color: '#ffffff', align: 'center' };
  });

  return {
    id,
    name: 'Kanban Công việc',
    cells,
    styles,
    colWidths: { A: 260, B: 135, C: 155, D: 105, E: 130, F: 240 },
  };
}

function getStageColor(stage: string, idx: number): { headerBg: string; badge: string; border: string } {
  const s = stage.toLowerCase();
  if (s.includes('hoàn thành') || s.includes('done') || s.includes('xong')) {
    return {
      headerBg: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200',
      badge: 'bg-emerald-600 text-white',
      border: 'border-emerald-200 dark:border-emerald-800',
    };
  }
  if (s.includes('đang') || s.includes('progress') || s.includes('doing')) {
    return {
      headerBg: 'bg-blue-50 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200',
      badge: 'bg-blue-600 text-white',
      border: 'border-blue-200 dark:border-blue-800',
    };
  }
  if (s.includes('duyệt') || s.includes('review') || s.includes('chờ')) {
    return {
      headerBg: 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-200',
      badge: 'bg-amber-500 text-white',
      border: 'border-amber-200 dark:border-amber-800',
    };
  }
  const palette = [
    {
      headerBg: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100',
      badge: 'bg-slate-600 text-white',
      border: 'border-slate-200 dark:border-slate-700',
    },
    {
      headerBg: 'bg-violet-50 dark:bg-violet-950/50 text-violet-800 dark:text-violet-200',
      badge: 'bg-violet-600 text-white',
      border: 'border-violet-200 dark:border-violet-800',
    },
    {
      headerBg: 'bg-rose-50 dark:bg-rose-950/50 text-rose-800 dark:text-rose-200',
      badge: 'bg-rose-600 text-white',
      border: 'border-rose-200 dark:border-rose-800',
    },
  ];
  return palette[idx % palette.length];
}

export const VinaSheetKanbanFormModal: React.FC<VinaSheetKanbanFormModalProps> = ({
  open,
  initialTab,
  lang,
  sheet,
  evaluatedMap,
  onUpdateCells,
  onAddSheet,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaSheetKanbanFormTab>(initialTab);

  const table = useMemo(() => parseSheetTable(sheet, evaluatedMap), [sheet, evaluatedMap]);

  const [titleColOverride, setTitleColOverride] = useState<string>('');
  const [statusColOverride, setStatusColOverride] = useState<string>('');
  const [ownerColOverride, setOwnerColOverride] = useState<string>('');
  const [dueColOverride, setDueColOverride] = useState<string>('');

  const titleCol =
    titleColOverride && table.columns.some((c) => c.col === titleColOverride)
      ? titleColOverride
      : guessCol(table.columns, [/tên/, /công việc/, /hạng mục/, /nhiệm vụ/, /task/, /title/, /nội dung/], 0);

  const statusCol =
    statusColOverride && table.columns.some((c) => c.col === statusColOverride)
      ? statusColOverride
      : guessCol(table.columns, [/trạng thái/, /status/, /tiến độ/, /giai đoạn/, /stage/, /tình trạng/], Math.min(1, table.columns.length - 1));

  const ownerCol =
    ownerColOverride && table.columns.some((c) => c.col === ownerColOverride)
      ? ownerColOverride
      : guessCol(table.columns, [/phụ trách/, /người/, /owner/, /assignee/, /nhân sự/], Math.min(2, table.columns.length - 1));

  const dueCol =
    dueColOverride && table.columns.some((c) => c.col === dueColOverride)
      ? dueColOverride
      : guessCol(table.columns, [/hạn/, /ngày/, /deadline/, /due/, /thời gian/], Math.min(4, table.columns.length - 1));

  const priorityCol = guessCol(table.columns, [/ưu tiên/, /priority/, /mức độ/], -1);

  const [dragRowNum, setDragRowNum] = useState<number | null>(null);
  const [dragOverStage, setDragOverStage] = useState<string | null>(null);
  const [quickAddStage, setQuickAddStage] = useState<string | null>(null);
  const [quickAddTitle, setQuickAddTitle] = useState('');
  const [quickAddOwner, setQuickAddOwner] = useState('');

  // Form state
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [submittedCount, setSubmittedCount] = useState(0);
  const [recentEntries, setRecentEntries] = useState<Array<{ rowNum: number; summary: string }>>([]);

  const kanbanStages = useMemo(() => {
    const colMeta = table.columns.find((c) => c.col === statusCol);
    const found = colMeta?.uniqueValues || [];
    if (found.length >= 2 && found.length <= 8) {
      return found;
    }
    const merged = Array.from(new Set([...DEFAULT_KANBAN_STAGES, ...found])).slice(0, 6);
    return merged;
  }, [table.columns, statusCol]);

  if (!open) return null;

  const moveRowToStage = (rowNum: number, targetStage: string) => {
    const cellRef = `${statusCol}${rowNum}`;
    onUpdateCells(
      { [cellRef]: targetStage },
      isVi ? `Đã chuyển dòng ${rowNum} sang "${targetStage}".` : `Moved row ${rowNum} to "${targetStage}".`
    );
  };

  const handleQuickAddCard = (stage: string) => {
    const trimmed = quickAddTitle.trim();
    if (!trimmed) return;
    const r = table.nextRow;
    const updates: Record<string, string> = {
      [`${titleCol}${r}`]: trimmed,
      [`${statusCol}${r}`]: stage,
    };
    if (ownerCol && ownerCol !== titleCol && ownerCol !== statusCol && quickAddOwner.trim()) {
      updates[`${ownerCol}${r}`] = quickAddOwner.trim();
    }
    onUpdateCells(
      updates,
      isVi ? `Đã thêm thẻ "${trimmed}" vào cột "${stage}" (dòng ${r}).` : `Added "${trimmed}" to row ${r}.`
    );
    setQuickAddTitle('');
    setQuickAddOwner('');
    setQuickAddStage(null);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (table.columns.length === 0) return;
    const r = table.nextRow;
    const updates: Record<string, string> = {};
    let hasValue = false;
    table.columns.forEach((cm) => {
      const val = (formValues[cm.col] || '').trim();
      if (val) {
        updates[`${cm.col}${r}`] = val;
        hasValue = true;
      }
    });
    if (!hasValue) return;
    onUpdateCells(
      updates,
      isVi ? `Đã ghi bản ghi mới vào dòng ${r} của sheet "${sheet.name}".` : `Saved new entry to row ${r}.`
    );
    const summary = table.columns
      .slice(0, 3)
      .map((cm) => formValues[cm.col] || '')
      .filter(Boolean)
      .join(' · ');
    setSubmittedCount((c) => c + 1);
    setRecentEntries((prev) => [{ rowNum: r, summary: summary || `Dòng ${r}` }, ...prev].slice(0, 6));
    setFormValues({});
  };

  const handleCreateDemoSheet = () => {
    const demo = buildDemoKanbanSheet();
    onAddSheet(demo, true);
    setTitleColOverride('');
    setStatusColOverride('');
    setOwnerColOverride('');
    setDueColOverride('');
  };

  const inferInputKind = (cm: ColumnMeta): 'select' | 'date' | 'number' | 'textarea' | 'text' => {
    const h = cm.header.toLowerCase();
    if (/ghi chú|mô tả|chi tiết|note|description/.test(h)) return 'textarea';
    if (/ngày|hạn|deadline|date/.test(h)) return 'date';
    if (/số lượng|đơn giá|thành tiền|tiền|doanh thu|ngân sách|amount|price|qty|tỷ lệ|%/.test(h)) return 'number';
    if (
      (/trạng thái|status|ưu tiên|priority|phòng ban|loại|nhóm|kênh/.test(h) && cm.uniqueValues.length > 0) ||
      (cm.uniqueValues.length >= 2 && cm.uniqueValues.length <= 6 && table.rows.length >= 3)
    ) {
      return 'select';
    }
    return 'text';
  };

  return (
    <div className="fixed inset-0 z-[120] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-700 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {activeTab === 'kanban' ? <Columns3 className="w-5 h-5" /> : <ClipboardList className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isVi
                  ? `VinaSheet Kanban & Biểu mẫu nhập liệu · ${sheet.name}`
                  : `VinaSheet Kanban & Data Entry Form · ${sheet.name}`}
              </h2>
              <p className="text-[11.5px] text-emerald-100 truncate">
                {isVi
                  ? 'Kéo-thả thẻ tự cập nhật ô bảng tính · Form sinh tự động từ tiêu đề dòng 1'
                  : 'Drag cards to update cells live · Auto-generated entry form from Row 1 headers'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-black/20 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('kanban')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  activeTab === 'kanban'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-emerald-100 hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>{isVi ? 'Bảng Kanban' : 'Kanban Board'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('form')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  activeTab === 'form'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-emerald-100 hover:text-white'
                }`}
              >
                <ClipboardList className="w-3.5 h-3.5" />
                <span>{isVi ? 'Form nhập liệu' : 'Entry Form'}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Empty header guard */}
        {table.columns.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 flex items-center justify-center">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="max-w-md space-y-1.5">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                {isVi ? 'Sheet hiện tại chưa có hàng tiêu đề (Dòng 1)' : 'Current sheet has no Row 1 headers yet'}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {isVi
                  ? 'Hãy tạo nhanh 1 Sheet Kanban mẫu chuẩn doanh nghiệp (Tên việc · Trạng thái · Phụ trách · Ưu tiên · Hạn) để trải nghiệm kéo-thả và nhập liệu ngay!'
                  : 'Create a ready-to-use Kanban task sheet in 1 click to start dragging cards and submitting form entries.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCreateDemoSheet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md"
            >
              <Sparkles className="w-4 h-4" />
              <span>{isVi ? 'Tạo Sheet Kanban Mẫu (1 chạm)' : 'Create Demo Kanban Sheet'}</span>
            </button>
          </div>
        ) : activeTab === 'kanban' ? (
          /* ================= KANBAN TAB ================= */
          <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
            {/* Column mapping toolbar */}
            <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <span>{isVi ? 'Tiêu đề thẻ:' : 'Card Title:'}</span>
                  <select
                    value={titleCol}
                    onChange={(e) => setTitleColOverride(e.target.value)}
                    className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold"
                  >
                    {table.columns.map((c) => (
                      <option key={c.col} value={c.col}>
                        {c.col}: {c.header}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <span>{isVi ? 'Cột Trạng thái:' : 'Status Column:'}</span>
                  <select
                    value={statusCol}
                    onChange={(e) => setStatusColOverride(e.target.value)}
                    className="px-2 py-1 rounded-md border border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-200 text-xs font-bold"
                  >
                    {table.columns.map((c) => (
                      <option key={c.col} value={c.col}>
                        {c.col}: {c.header}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
                  <span>{isVi ? 'Phụ trách:' : 'Owner:'}</span>
                  <select
                    value={ownerCol}
                    onChange={(e) => setOwnerColOverride(e.target.value)}
                    className="px-2 py-1 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-xs font-semibold"
                  >
                    {table.columns.map((c) => (
                      <option key={c.col} value={c.col}>
                        {c.col}: {c.header}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <button
                type="button"
                onClick={handleCreateDemoSheet}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 text-[11px] font-bold"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{isVi ? '+ Sheet Kanban Mẫu' : '+ Demo Kanban Sheet'}</span>
              </button>
            </div>

            {/* Kanban Columns */}
            <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 bg-slate-100/70 dark:bg-slate-950/40">
              <div className="flex gap-3.5 h-full min-h-[420px]">
                {kanbanStages.map((stage, stageIdx) => {
                  const stageRows = table.rows.filter((r) => {
                    const val = r.values[statusCol] || '';
                    if (stageIdx === 0 && !val) return true;
                    return val === stage;
                  });
                  const style = getStageColor(stage, stageIdx);
                  const isDropTarget = dragOverStage === stage;

                  return (
                    <div
                      key={stage}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverStage !== stage) setDragOverStage(stage);
                      }}
                      onDragLeave={() => {
                        if (dragOverStage === stage) setDragOverStage(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setDragOverStage(null);
                        if (dragRowNum !== null) {
                          moveRowToStage(dragRowNum, stage);
                          setDragRowNum(null);
                        }
                      }}
                      className={`w-72 shrink-0 flex flex-col rounded-xl border bg-white dark:bg-slate-900 shadow-xs transition-all ${
                        isDropTarget
                          ? 'border-emerald-500 ring-2 ring-emerald-400/40 scale-[1.01]'
                          : style.border
                      }`}
                    >
                      {/* Column Header */}
                      <div className={`px-3 py-2.5 rounded-t-xl flex items-center justify-between ${style.headerBg}`}>
                        <span className="text-xs font-extrabold truncate">{stage}</span>
                        <span className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${style.badge}`}>
                          {stageRows.length}
                        </span>
                      </div>

                      {/* Cards */}
                      <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                        {stageRows.map((row) => {
                          const titleText = row.values[titleCol] || `Dòng ${row.rowNum}`;
                          const ownerText = ownerCol !== titleCol ? row.values[ownerCol] : '';
                          const dueText = dueCol !== titleCol && dueCol !== statusCol ? row.values[dueCol] : '';
                          const prioText =
                            priorityCol && priorityCol !== titleCol && priorityCol !== statusCol
                              ? row.values[priorityCol]
                              : '';
                          const nextStage = kanbanStages[(stageIdx + 1) % kanbanStages.length];

                          return (
                            <div
                              key={row.rowNum}
                              draggable
                              onDragStart={() => setDragRowNum(row.rowNum)}
                              onDragEnd={() => {
                                setDragRowNum(null);
                                setDragOverStage(null);
                              }}
                              className="group p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/80 hover:border-emerald-400 hover:shadow-md cursor-grab active:cursor-grabbing transition-all space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-1.5 min-w-0">
                                  <GripVertical className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                  <p className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                                    {titleText}
                                  </p>
                                </div>
                                <span className="text-[10px] font-mono text-slate-400 shrink-0">
                                  #{row.rowNum}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                                {prioText && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded font-bold ${
                                      /khẩn|cao|high|urgent/i.test(prioText)
                                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                                        : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    {prioText}
                                  </span>
                                )}
                                {ownerText && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-700/70 text-slate-700 dark:text-slate-200 font-medium">
                                    <User className="w-2.5 h-2.5" />
                                    <span className="truncate max-w-[115px]">{ownerText}</span>
                                  </span>
                                )}
                                {dueText && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium">
                                    <Calendar className="w-2.5 h-2.5" />
                                    <span>{dueText}</span>
                                  </span>
                                )}
                              </div>

                              <div className="pt-1 border-t border-slate-100 dark:border-slate-700/60 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => moveRowToStage(row.rowNum, nextStage)}
                                  className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300 hover:underline"
                                >
                                  <span>{isVi ? `Chuyển → ${nextStage}` : `Move → ${nextStage}`}</span>
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          );
                        })}

                        {stageRows.length === 0 && (
                          <div className="py-8 text-center text-[11px] text-slate-400 border border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                            {isVi ? 'Kéo thẻ vào cột này' : 'Drop a card here'}
                          </div>
                        )}
                      </div>

                      {/* Quick Add Footer */}
                      <div className="p-2.5 border-t border-slate-100 dark:border-slate-800">
                        {quickAddStage === stage ? (
                          <div className="space-y-1.5">
                            <input
                              type="text"
                              value={quickAddTitle}
                              onChange={(e) => setQuickAddTitle(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') handleQuickAddCard(stage);
                                if (e.key === 'Escape') setQuickAddStage(null);
                              }}
                              placeholder={isVi ? 'Nhập tên công việc...' : 'Task title...'}
                              autoFocus
                              className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-400 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                            />
                            <input
                              type="text"
                              value={quickAddOwner}
                              onChange={(e) => setQuickAddOwner(e.target.value)}
                              placeholder={isVi ? 'Người phụ trách (tùy chọn)...' : 'Owner (optional)...'}
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:outline-none"
                            />
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleQuickAddCard(stage)}
                                className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                              >
                                {isVi ? 'Thêm vào bảng' : 'Add Card'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setQuickAddStage(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold"
                              >
                                {isVi ? 'Hủy' : 'Cancel'}
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setQuickAddStage(stage);
                              setQuickAddTitle('');
                              setQuickAddOwner('');
                            }}
                            className="w-full py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center justify-center gap-1 transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isVi ? 'Thêm thẻ mới' : 'Add card'}</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* ================= SHEET-TO-FORM TAB ================= */
          <div className="flex-1 overflow-y-auto p-5 bg-slate-50/70 dark:bg-slate-950/30">
            <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Auto-generated Form */}
              <form
                onSubmit={handleSubmitForm}
                className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
              >
                <div className="h-2 bg-gradient-to-r from-emerald-600 to-teal-500" />
                <div className="p-5 space-y-4">
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                        {isVi ? `Biểu mẫu nhập liệu · ${sheet.name}` : `Data Entry Form · ${sheet.name}`}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {isVi
                          ? `Tự động tạo ${table.columns.length} trường từ dòng tiêu đề 1. Mỗi lần gửi sẽ ghi vào dòng ${table.nextRow}.`
                          : `Auto-generated ${table.columns.length} fields from Row 1. Next submission writes to Row ${table.nextRow}.`}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold tabular-nums shrink-0">
                      {isVi ? `Dòng kế tiếp: #${table.nextRow}` : `Next: Row #${table.nextRow}`}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    {table.columns.map((cm) => {
                      const kind = inferInputKind(cm);
                      const val = formValues[cm.col] || '';
                      return (
                        <div key={cm.col} className={kind === 'textarea' ? 'sm:col-span-2' : ''}>
                          <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                            {cm.header}{' '}
                            <span className="text-[10px] font-mono font-normal text-slate-400">
                              ({cm.col})
                            </span>
                          </label>
                          {kind === 'select' ? (
                            <select
                              value={val}
                              onChange={(e) => setFormValues((prev) => ({ ...prev, [cm.col]: e.target.value }))}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                            >
                              <option value="">{isVi ? '-- Chọn giá trị --' : '-- Select --'}</option>
                              {cm.uniqueValues.map((opt) => (
                                <option key={opt} value={opt}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          ) : kind === 'textarea' ? (
                            <textarea
                              rows={2}
                              value={val}
                              onChange={(e) => setFormValues((prev) => ({ ...prev, [cm.col]: e.target.value }))}
                              placeholder={isVi ? `Nhập ${cm.header.toLowerCase()}...` : `Enter ${cm.header}...`}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                            />
                          ) : (
                            <input
                              type={kind}
                              value={val}
                              onChange={(e) => setFormValues((prev) => ({ ...prev, [cm.col]: e.target.value }))}
                              placeholder={isVi ? `Nhập ${cm.header.toLowerCase()}...` : `Enter ${cm.header}...`}
                              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500 outline-none"
                            />
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-2 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => setFormValues({})}
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {isVi ? 'Xóa trắng form' : 'Reset'}
                    </button>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold shadow-md"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{isVi ? `Ghi vào dòng ${table.nextRow} của Sheet` : `Append to Row ${table.nextRow}`}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Right Sidebar: Live Summary */}
              <div className="lg:col-span-4 space-y-3">
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
                    <span>{isVi ? 'Trạng thái phiên nhập liệu' : 'Session Stats'}</span>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
                      +{submittedCount}
                    </span>
                  </div>
                  <p className="text-[11.5px] text-slate-500 dark:text-slate-400">
                    {isVi
                      ? `Tổng cộng sheet đang có ${table.rows.length} dòng dữ liệu. Dùng form giúp nhân viên nhập nhanh không lo lệch cột hay xóa nhầm công thức.`
                      : `Sheet currently holds ${table.rows.length} rows. Form mode prevents misaligned columns or broken formulas.`}
                  </p>
                </div>

                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {isVi ? 'Bản ghi vừa thêm trong phiên' : 'Recently Added'}
                  </div>
                  {recentEntries.length === 0 ? (
                    <p className="text-[11px] text-slate-400 italic">
                      {isVi ? 'Chưa có bản ghi nào mới gửi.' : 'No entries submitted yet.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {recentEntries.map((item) => (
                        <div
                          key={`${item.rowNum}-${item.summary}`}
                          className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-2"
                        >
                          <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300 shrink-0">
                            #{item.rowNum}
                          </span>
                          <span className="truncate">{item.summary}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
