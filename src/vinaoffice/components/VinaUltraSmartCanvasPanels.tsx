import { sanitizeDocumentHtml } from '../utils/sanitizeHtml';
import React, { useMemo, useState } from 'react';
import {
  CalendarRange,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  WordPayload,
} from '../types';

function escapeHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/* ============================================================================
 * 1. SMART CANVAS & @ BUILDING BLOCKS (CHÈN TRỰC TIẾP VÀO VINADOC)
 * ========================================================================== */

type BuildingBlockKind = 'roadmap' | 'meeting' | 'people' | 'countdown' | 'decision';

interface BlockTemplateDef {
  id: BuildingBlockKind;
  command: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  descEn: string;
}

const BUILDING_BLOCKS: BlockTemplateDef[] = [
  {
    id: 'roadmap',
    command: '@roadmap',
    titleVi: 'Lộ trình Dự án (Project Roadmap)',
    titleEn: 'Project Roadmap Block',
    descVi: 'Bảng hạng mục có trạng thái, người phụ trách và hạn bàn giao chuẩn chỉnh.',
    descEn: 'Structured milestone table with owner, status, and target dates.',
  },
  {
    id: 'meeting',
    command: '@meeting',
    titleVi: 'Biên bản Họp & Đầu việc Checkbox',
    titleEn: 'Meeting Notes & Action Items',
    descVi: 'Khối ghi chép cuộc họp kèm danh sách việc cần làm và người chịu trách nhiệm.',
    descEn: 'Meeting agenda block with owners and trackable action checkboxes.',
  },
  {
    id: 'people',
    command: '@people',
    titleVi: 'Thẻ Nhân sự & Tuyến Phê duyệt',
    titleEn: 'People & Approval Chips',
    descVi: 'Liệt kê thành viên dự án, vai trò RACI và thông tin liên hệ nhanh.',
    descEn: 'Team roster block with RACI roles and contact details.',
  },
  {
    id: 'countdown',
    command: '@countdown',
    titleVi: 'Đếm ngược Mốc Bàn giao (Milestone)',
    titleEn: 'Milestone Countdown Banner',
    descVi: 'Khối nhấn mạnh ngày chốt hợp đồng, hạn nộp thầu hoặc ngày ra mắt sản phẩm.',
    descEn: 'Prominent deadline countdown block for launches or contract deliveries.',
  },
  {
    id: 'decision',
    command: '@decision',
    titleVi: 'Bảng Ra Quyết định & Rủi ro',
    titleEn: 'Decision & Risk Matrix',
    descVi: 'So sánh phương án, mức ảnh hưởng, phương án dự phòng và người chốt.',
    descEn: 'Compare options, risk impact, mitigation, and final decision owner.',
  },
];

export interface SmartCanvasBlocksPanelProps {
  lang: AppLanguage;
  allDocs: OfficeDocument[];
  onCreateWordDoc: (title: string, payload: WordPayload, folder?: string) => void;
  onUpdateWordDoc: (docId: string, nextPayload: WordPayload) => void;
}

export const SmartCanvasBlocksPanel: React.FC<SmartCanvasBlocksPanelProps> = ({
  lang,
  allDocs,
  onCreateWordDoc,
  onUpdateWordDoc,
}) => {
  const isVi = lang === 'vi';
  const wordDocs = useMemo(() => allDocs.filter((d) => d.type === 'word'), [allDocs]);

  const [commandInput, setCommandInput] = useState('@');
  const [selectedKind, setSelectedKind] = useState<BuildingBlockKind>('roadmap');
  const [targetDocId, setTargetDocId] = useState<string>(wordDocs[0]?.id || '__new__');
  const [blockTitle, setBlockTitle] = useState('Triển khai Hệ thống Chuyển đổi số Q4/2026');
  const [ownerName, setOwnerName] = useState('Nguyễn Minh Anh · Trưởng dự án');
  const [dueDate, setDueDate] = useState('2026-12-30');
  const [notesLine, setNotesLine] = useState(
    'Hoàn tất kiểm thử nghiệm thu; Chốt tài liệu hướng dẫn người dùng; Tổ chức đào tạo toàn công ty'
  );
  const [toast, setToast] = useState('');

  const filteredBlocks = useMemo(() => {
    const q = commandInput.replace(/^@/, '').trim().toLowerCase();
    if (!q) return BUILDING_BLOCKS;
    return BUILDING_BLOCKS.filter(
      (b) =>
        b.command.toLowerCase().includes(q) ||
        b.titleVi.toLowerCase().includes(q) ||
        b.titleEn.toLowerCase().includes(q)
    );
  }, [commandInput]);

  const daysRemaining = useMemo(() => {
    const diff = new Date(dueDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / 86400_000));
  }, [dueDate]);

  const generatedHtml = useMemo(() => {
    const bullets = notesLine
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);

    if (selectedKind === 'roadmap') {
      const rows = (bullets.length > 0 ? bullets : ['Giai đoạn 1', 'Giai đoạn 2'])
        .map(
          (item, i) => `<tr>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;font-weight:600;">${escapeHtml(item)}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;">${escapeHtml(ownerName)}</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;text-align:center;color:${i === 0 ? '#047857' : '#b45309'};font-weight:700;">${
            i === 0 ? 'Đang thực hiện' : 'Chờ triển khai'
          }</td>
            <td style="border:1px solid #cbd5e1;padding:7px 10px;text-align:center;">${escapeHtml(dueDate)}</td>
          </tr>`
        )
        .join('');
      return `<div style="margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
        <h3 style="margin:0 0 8px;color:#065f46;font-size:13.5pt;">LỘ TRÌNH DỰ ÁN: ${escapeHtml(blockTitle)}</h3>
        <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:11.5pt;">
          <thead><tr style="background:#ecfdf5;color:#064e3b;">
            <th style="border:1px solid #cbd5e1;padding:7px 10px;text-align:left;">Hạng mục / Giai đoạn</th>
            <th style="border:1px solid #cbd5e1;padding:7px 10px;text-align:left;">Phụ trách</th>
            <th style="border:1px solid #cbd5e1;padding:7px 10px;">Trạng thái</th>
            <th style="border:1px solid #cbd5e1;padding:7px 10px;">Hạn hoàn thành</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    }

    if (selectedKind === 'meeting') {
      return `<div style="margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;">
        <h3 style="margin:0 0 4px;color:#0f172a;font-size:13.5pt;">BIÊN BẢN HỌP: ${escapeHtml(blockTitle)}</h3>
        <p style="margin:0 0 10px;font-size:11pt;color:#475569;"><strong>Chủ trì:</strong> ${escapeHtml(ownerName)} &nbsp;|&nbsp; <strong>Ngày họp / Hạn xử lý:</strong> ${escapeHtml(dueDate)}</p>
        <p style="margin:0 0 6px;font-weight:700;">Danh sách Đầu việc cần thực hiện:</p>
        <ul style="margin:0;padding-left:20px;line-height:1.7;">
          ${bullets.map((b) => `<li>☐ <strong>${escapeHtml(b)}</strong> — <em>Phụ trách: ${escapeHtml(ownerName)}</em></li>`).join('')}
        </ul>
      </div>`;
    }

    if (selectedKind === 'people') {
      return `<div style="margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:8px;background:#f8fafc;">
        <h3 style="margin:0 0 8px;color:#0f172a;font-size:13pt;">NHÂN SỰ & TUYẾN PHÊ DUYỆT — ${escapeHtml(blockTitle)}</h3>
        <table style="width:100%;border-collapse:collapse;background:#ffffff;font-size:11.5pt;">
          <thead><tr style="background:#f1f5f9;">
            <th style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">Họ và tên / Chức danh</th>
            <th style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">Vai trò (RACI)</th>
            <th style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">Mốc cam kết</th>
          </tr></thead>
          <tbody>
            <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;font-weight:600;">${escapeHtml(ownerName)}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">Chịu trách nhiệm chính (R/A)</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(dueDate)}</td></tr>
            <tr><td style="border:1px solid #cbd5e1;padding:6px 10px;">Ban Giám đốc / Pháp chế</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">Thẩm định & Phê duyệt (C/A)</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(dueDate)}</td></tr>
          </tbody>
        </table>
      </div>`;
    }

    if (selectedKind === 'countdown') {
      return `<div style="margin:14px 0;padding:16px 18px;border:2px solid #065f46;border-radius:10px;background:#ecfdf5;">
        <p style="margin:0;font-size:10.5pt;font-weight:700;color:#065f46;text-transform:uppercase;">MỐC BÀN GIAO QUAN TRỌNG</p>
        <h3 style="margin:4px 0;font-size:15pt;color:#022c22;">${escapeHtml(blockTitle)} — Còn ${daysRemaining} ngày</h3>
        <p style="margin:0;font-size:11.5pt;color:#064e3b;"><strong>Ngày chốt:</strong> ${escapeHtml(dueDate)} &nbsp;|&nbsp; <strong>Đầu mối:</strong> ${escapeHtml(ownerName)}</p>
      </div>`;
    }

    return `<div style="margin:14px 0;padding:14px;border:1px solid #cbd5e1;border-radius:8px;background:#ffffff;">
      <h3 style="margin:0 0 8px;color:#0f172a;font-size:13pt;">MA TRẬN RA QUYẾT ĐỊNH & RỦI RO: ${escapeHtml(blockTitle)}</h3>
      <table style="width:100%;border-collapse:collapse;font-size:11.5pt;">
        <thead><tr style="background:#fef3c7;color:#78350f;">
          <th style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">Nội dung cân nhắc</th>
          <th style="border:1px solid #cbd5e1;padding:6px 10px;">Mức tác động</th>
          <th style="border:1px solid #cbd5e1;padding:6px 10px;text-align:left;">Người chốt</th>
        </tr></thead>
        <tbody>
          ${bullets
            .map(
              (b) => `<tr><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(b)}</td><td style="border:1px solid #cbd5e1;padding:6px 10px;text-align:center;font-weight:600;">Cao</td><td style="border:1px solid #cbd5e1;padding:6px 10px;">${escapeHtml(ownerName)}</td></tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>`;
  }, [selectedKind, blockTitle, ownerName, dueDate, notesLine, daysRemaining]);

  const handleInsertBlock = () => {
    if (targetDocId === '__new__' || !wordDocs.some((d) => d.id === targetDocId)) {
      onCreateWordDoc(
        `Smart Block · ${blockTitle}`,
        {
          html: generatedHtml,
          fontFamily: 'Times New Roman',
          pageSize: 'A4',
          margins: 'vn_official',
          zoom: 100,
        },
        'Smart Canvas'
      );
      setToast(isVi ? 'Đã tạo tài liệu VinaDoc mới với Smart Block!' : 'Created new VinaDoc with Smart Block!');
    } else {
      const target = wordDocs.find((d) => d.id === targetDocId)!;
      const wp = target.payload as WordPayload;
      onUpdateWordDoc(target.id, {
        ...wp,
        html: `${wp.html || ''}\n${generatedHtml}`,
      });
      setToast(
        isVi
          ? `Đã chèn khối thông minh vào cuối tài liệu "${target.title}"!`
          : `Inserted Smart Block into "${target.title}"!`
      );
    }
    setTimeout(() => setToast(''), 3600);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Smart Canvas · Khối Nội dung Thông minh (@ Building Blocks)' : 'Smart Canvas · @ Building Blocks'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Gõ lệnh @ để chọn nhanh Lộ trình dự án, Biên bản họp checkbox, Thẻ nhân sự, Đếm ngược hoặc Ma trận quyết định và chèn thẳng vào VinaDoc.'
              : 'Type @ commands to configure and insert structured project roadmaps, meeting checklists, or decision blocks straight into VinaDoc.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleInsertBlock}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold whitespace-nowrap self-start"
        >
          <Sparkles className="w-4 h-4" />
          <span>{isVi ? 'Chèn khối vào VinaDoc' : 'Insert into VinaDoc'}</span>
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: @ Command Palette & Block Picker */}
        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <label className="block text-xs font-bold text-slate-900 dark:text-white">
              {isVi ? 'Gõ lệnh nhanh @ để lọc khối' : 'Type @ command to filter blocks'}
            </label>
            <input
              type="text"
              value={commandInput}
              onChange={(e) => setCommandInput(e.target.value)}
              placeholder="@roadmap, @meeting, @people, @countdown..."
              className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-mono text-slate-900 dark:text-white"
            />
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredBlocks.map((b) => {
                const active = b.id === selectedKind;
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelectedKind(b.id)}
                    className={`w-full py-2.5 px-2.5 -mx-2.5 rounded-lg text-left transition-colors ${
                      active
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold">{isVi ? b.titleVi : b.titleEn}</span>
                      <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">{b.command}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {isVi ? b.descVi : b.descEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Configurator + Live Preview */}
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tiêu đề khối</label>
                <input
                  type="text"
                  value={blockTitle}
                  onChange={(e) => setBlockTitle(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Tài liệu đích VinaDoc</label>
                <select
                  value={targetDocId}
                  onChange={(e) => setTargetDocId(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                >
                  <option value="__new__">+ Tạo tệp VinaDoc mới</option>
                  {wordDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      Chèn vào: {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Người phụ trách / Chủ trì</label>
                <input
                  type="text"
                  value={ownerName}
                  onChange={(e) => setOwnerName(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">Mốc ngày mục tiêu</label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Các hạng mục / đầu việc (ngăn cách bởi dấu chấm phẩy ;)
              </label>
              <textarea
                rows={2}
                value={notesLine}
                onChange={(e) => setNotesLine(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white p-4 text-slate-900 overflow-x-auto">
            <div className="text-[11px] font-semibold text-slate-500 mb-2">
              {isVi ? 'Xem trước trực tiếp trên trang giấy A4:' : 'Live A4 Document Preview:'}
            </div>
            <div dangerouslySetInnerHTML={{ __html: sanitizeDocumentHtml(generatedHtml) }} />
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. SMART TABLES & TIMELINE GANTT VIEW (CHUYỂN ĐỔI 1 CHẠM TỪ VINASHEET)
 * ========================================================================== */

interface TimelineTaskItem {
  id: string;
  name: string;
  owner: string;
  color: string;
  startDay: number; // 1..30 of current month
  duration: number; // days
  progress: number; // 0..100
}

const OWNER_COLORS = ['#047857', '#2563eb', '#d97706', '#7c3aed', '#be123c'];

const DEFAULT_TIMELINE_TASKS: TimelineTaskItem[] = [
  { id: 't1', name: 'Khảo sát & Chốt phạm vi triển khai', owner: 'Minh Anh', color: '#047857', startDay: 1, duration: 5, progress: 100 },
  { id: 't2', name: 'Chuẩn hóa kho biểu mẫu Nghị định 30', owner: 'Hoàng Nam', color: '#2563eb', startDay: 4, duration: 7, progress: 80 },
  { id: 't3', name: 'Thiết lập luồng trình ký VinaFlow QR', owner: 'Phương Linh', color: '#d97706', startDay: 9, duration: 6, progress: 55 },
  { id: 't4', name: 'Đào tạo bộ phận Kế toán & Nhân sự', owner: 'Minh Anh', color: '#047857', startDay: 14, duration: 5, progress: 25 },
  { id: 't5', name: 'Nghiệm thu & Bàn giao vận hành', owner: 'Quốc Bảo', color: '#7c3aed', startDay: 19, duration: 6, progress: 0 },
];

export interface SmartTimelineGanttPanelProps {
  lang: AppLanguage;
  onCreateExcelDoc: (title: string, payload: ExcelPayload, folder?: string) => void;
}

export const SmartTimelineGanttPanel: React.FC<SmartTimelineGanttPanelProps> = ({
  lang,
  onCreateExcelDoc,
}) => {
  const isVi = lang === 'vi';
  const [tasks, setTasks] = useState<TimelineTaskItem[]>(DEFAULT_TIMELINE_TASKS);
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [newTaskName, setNewTaskName] = useState('');
  const [newOwner, setNewOwner] = useState('Minh Anh');
  const [toast, setToast] = useState('');

  const owners = useMemo(
    () => Array.from(new Set(tasks.map((t) => t.owner))),
    [tasks]
  );

  const visibleTasks = useMemo(
    () => (ownerFilter === 'all' ? tasks : tasks.filter((t) => t.owner === ownerFilter)),
    [tasks, ownerFilter]
  );

  const shiftTask = (id: string, deltaStart: number, deltaDur = 0) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              startDay: Math.max(1, Math.min(26, t.startDay + deltaStart)),
              duration: Math.max(1, Math.min(18, t.duration + deltaDur)),
            }
          : t
      )
    );
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskName.trim()) return;
    const color = OWNER_COLORS[owners.indexOf(newOwner) % OWNER_COLORS.length] || OWNER_COLORS[0];
    setTasks((prev) => [
      ...prev,
      {
        id: `t_${Date.now().toString(36)}`,
        name: newTaskName.trim(),
        owner: newOwner.trim() || 'Thành viên',
        color,
        startDay: 5,
        duration: 5,
        progress: 0,
      },
    ]);
    setNewTaskName('');
  };

  const handleExportToVinaSheet = () => {
    const cells: Record<string, string> = {
      A1: 'LỊCH TRÌNH DỰ ÁN & BIỂU ĐỒ DÒNG THỜI GIAN (TIMELINE GANTT)',
      A3: 'STT',
      B3: 'Hạng mục công việc',
      C3: 'Người phụ trách',
      D3: 'Ngày bắt đầu',
      E3: 'Số ngày',
      F3: 'Ngày kết thúc',
      G3: 'Tiến độ (%)',
    };
    const styles: ExcelPayload['sheets'][0]['styles'] = {
      A1: { bold: true, fontSize: 13, color: '#065f46' },
    };
    ['A3', 'B3', 'C3', 'D3', 'E3', 'F3', 'G3'].forEach((ref) => {
      styles[ref] = { bold: true, bg: '#ecfdf5', color: '#064e3b', border: 'all', align: 'center' };
    });

    tasks.forEach((t, idx) => {
      const r = 4 + idx;
      cells[`A${r}`] = String(idx + 1);
      cells[`B${r}`] = t.name;
      cells[`C${r}`] = t.owner;
      cells[`D${r}`] = `Ngày ${t.startDay}`;
      cells[`E${r}`] = String(t.duration);
      cells[`F${r}`] = `Ngày ${t.startDay + t.duration - 1}`;
      cells[`G${r}`] = String(t.progress / 100);
      ['A', 'B', 'C', 'D', 'E', 'F'].forEach((col) => {
        styles[`${col}${r}`] = { border: 'all' };
      });
      styles[`G${r}`] = { border: 'all', format: 'percent', align: 'right' };
    });

    onCreateExcelDoc(
      'Smart Timeline · Kế hoạch Dự án',
      {
        activeSheetId: 'timeline_sheet',
        sheets: [{ id: 'timeline_sheet', name: 'Timeline Gantt', cells, styles, freezeRows: 3 }],
      },
      'Smart Timeline'
    );
    setToast(isVi ? 'Đã đồng bộ bảng Timeline sang VinaSheet!' : 'Exported Timeline to VinaSheet!');
    setTimeout(() => setToast(''), 3500);
  };

  return (
    <div className="space-y-5">
      <div className="pb-4 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            {isVi ? 'Smart Tables & Dòng thời gian Gantt Trực quan' : 'Smart Tables & Interactive Timeline Gantt'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {isVi
              ? 'Dịch chuyển lịch trình trực tiếp từng ngày, phân màu tự động theo người phụ trách và đồng bộ ngược ra VinaSheet.'
              : 'Shift task dates directly on a color-coded Gantt timeline and sync straight back to VinaSheet.'}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportToVinaSheet}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold whitespace-nowrap self-start"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{isVi ? 'Xuất sang VinaSheet' : 'Export to VinaSheet'}</span>
        </button>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-medium text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* Owner Filter + Quick Add */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setOwnerFilter('all')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
              ownerFilter === 'all'
                ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
            }`}
          >
            {isVi ? `Tất cả (${tasks.length})` : `All (${tasks.length})`}
          </button>
          {owners.map((ow) => (
            <button
              key={ow}
              type="button"
              onClick={() => setOwnerFilter(ow)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border whitespace-nowrap ${
                ownerFilter === ow
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
              }`}
            >
              {ow}
            </button>
          ))}
        </div>

        <form onSubmit={handleAddTask} className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={newTaskName}
            onChange={(e) => setNewTaskName(e.target.value)}
            placeholder={isVi ? 'Tên hạng mục mới...' : 'New task name...'}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-48"
          />
          <input
            type="text"
            value={newOwner}
            onChange={(e) => setNewOwner(e.target.value)}
            placeholder={isVi ? 'Phụ trách' : 'Owner'}
            className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs w-28"
          />
          <button
            type="submit"
            className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thêm' : 'Add'}</span>
          </button>
        </form>
      </div>

      {/* Gantt Grid */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="min-w-[760px]">
          <div className="grid grid-cols-12 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            <div className="col-span-4 px-4 py-2.5">Hạng mục · Phụ trách</div>
            <div className="col-span-2 px-2 py-2.5 text-center">Dịch ngày / Thời lượng</div>
            <div className="col-span-6 px-3 py-2.5 grid grid-cols-6 text-center tabular-nums">
              <span>N1–5</span>
              <span>N6–10</span>
              <span>N11–15</span>
              <span>N16–20</span>
              <span>N21–25</span>
              <span>N26–30</span>
            </div>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleTasks.map((task) => {
              const leftPct = ((task.startDay - 1) / 30) * 100;
              const widthPct = Math.min(100 - leftPct, (task.duration / 30) * 100);
              return (
                <div key={task.id} className="grid grid-cols-12 items-center hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                  <div className="col-span-4 px-4 py-3 min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{task.name}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5 flex items-center gap-2">
                      <span>{task.owner}</span>
                      <span>·</span>
                      <span className="tabular-nums">
                        N{task.startDay}–N{task.startDay + task.duration - 1} ({task.progress}%)
                      </span>
                    </div>
                  </div>
                  <div className="col-span-2 px-2 py-2 flex items-center justify-center gap-1">
                    <button
                      type="button"
                      onClick={() => shiftTask(task.id, -1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Lùi 1 ngày"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftTask(task.id, 1)}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Tiến 1 ngày"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => shiftTask(task.id, 0, 1)}
                      className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-[10px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                      title="Tăng 1 ngày"
                    >
                      +1d
                    </button>
                    <button
                      type="button"
                      onClick={() => setTasks((prev) => prev.filter((x) => x.id !== task.id))}
                      className="p-1 text-slate-400 hover:text-rose-600"
                      title="Xóa"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="col-span-6 px-3 py-3">
                    <div className="relative h-7 rounded-md bg-slate-100/80 dark:bg-slate-800/70 overflow-hidden">
                      <div
                        className="absolute top-1 bottom-1 rounded-md flex items-center px-2 text-[10px] font-bold text-white shadow-xs transition-all duration-150 overflow-hidden"
                        style={{
                          left: `${leftPct}%`,
                          width: `${Math.max(8, widthPct)}%`,
                          backgroundColor: task.color,
                        }}
                      >
                        <span className="truncate">{task.duration} ngày</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
