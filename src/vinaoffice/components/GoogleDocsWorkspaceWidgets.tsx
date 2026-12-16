import React, { useMemo, useState } from 'react';
import {
  AtSign,
  Calendar,
  Check,
  CheckSquare,
  ChevronRight,
  Copy,
  Edit3,
  FilePlus2,
  FileText,
  FolderKanban,
  ListChecks,
  Mail,
  MessageSquarePlus,
  Plus,
  Search,
  Smile,
  Tag,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { AppLanguage, WordDocTab, WordInlineSuggestion } from '../types';

const QUICK_EMOJIS = [
  '✅', '⭐', '📌', '🔥', '⚡', '⚠️', '📊', '📈', '📎', '🗓️', '🎯', '💡',
  '✍️', '📑', '🏢', '🇻🇳', '👍', '👏', '🤝', '🔒', '🚀', '💬', '📞', '✔️',
];

const STATUS_CHIP_PRESETS = [
  { label: 'Chưa làm', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
  { label: 'Đang xử lý', bg: '#dbeafe', color: '#1d4ed8', border: '#93c5fd' },
  { label: 'Chờ duyệt', bg: '#fef3c7', color: '#b45309', border: '#fcd34d' },
  { label: 'Hoàn thành', bg: '#dcfce7', color: '#15803d', border: '#86efac' },
  { label: 'Cần gấp', bg: '#fee2e2', color: '#b91c1c', border: '#fca5a5' },
];

export const SmartChipsAtMenuModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const isVi = lang === 'vi';
  const [query, setQuery] = useState('');
  const [personName, setPersonName] = useState(isVi ? 'Nguyễn Minh Anh' : 'Alex Nguyen');
  const [dateVal, setDateVal] = useState(() => new Date().toISOString().slice(0, 10));
  const [tab, setTab] = useState<'chips' | 'blocks' | 'emoji'>('chips');

  const formatDateVi = (iso: string) => {
    const parts = iso.split('-');
    return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : iso;
  };

  const insertDateChip = () => {
    const formatted = formatDateVi(dateVal);
    onInsertHtml(
      `&nbsp;<span data-vina-chip="date" contenteditable="false" style="display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:6px;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;font-size:12px;font-weight:600;vertical-align:baseline;">📅 ${formatted}</span>&nbsp;`
    );
    onClose();
  };

  const insertPersonChip = () => {
    const name = personName.trim() || (isVi ? 'Thành viên' : 'Team Member');
    onInsertHtml(
      `&nbsp;<span data-vina-chip="person" contenteditable="false" style="display:inline-flex;align-items:center;gap:4px;padding:1px 8px;border-radius:6px;background:#f1f5f9;color:#0f172a;border:1px solid #cbd5e1;font-size:12px;font-weight:600;vertical-align:baseline;">@${name}</span>&nbsp;`
    );
    onClose();
  };

  const insertStatusChip = (preset: (typeof STATUS_CHIP_PRESETS)[number]) => {
    onInsertHtml(
      `&nbsp;<span data-vina-chip="status" data-status-index="${STATUS_CHIP_PRESETS.indexOf(preset)}" contenteditable="false" title="${
        isVi ? 'Bấm để chuyển trạng thái' : 'Click to cycle status'
      }" style="display:inline-flex;align-items:center;gap:4px;padding:1px 9px;border-radius:6px;background:${preset.bg};color:${preset.color};border:1px solid ${preset.border};font-size:12px;font-weight:700;cursor:pointer;user-select:none;vertical-align:baseline;">${preset.label} ▾</span>&nbsp;`
    );
    onClose();
  };

  const insertInteractiveChecklist = () => {
    const today = formatDateVi(dateVal);
    onInsertHtml(`
      <div data-vina-checklist="true" style="margin:10px 0;padding:10px 14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;">
        <div style="font-size:12px;font-weight:700;color:#334155;margin-bottom:6px;">${
          isVi ? 'Danh sách công việc (Bấm vào ô vuông để đánh dấu hoàn thành)' : 'Interactive Checklist (Click box to toggle)'
        }</div>
        <div data-vina-check-item="false" style="display:flex;align-items:center;gap:8px;padding:4px 0;cursor:pointer;">
          <span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #2563eb;border-radius:4px;font-size:11px;font-weight:700;color:#2563eb;background:#fff;flex-shrink:0;"></span>
          <span>${isVi ? 'Rà soát nội dung & thống nhất số liệu trước ngày ' : 'Review content & confirm numbers by '}${today}</span>
        </div>
        <div data-vina-check-item="false" style="display:flex;align-items:center;gap:8px;padding:4px 0;cursor:pointer;">
          <span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;border:1.5px solid #2563eb;border-radius:4px;font-size:11px;font-weight:700;color:#2563eb;background:#fff;flex-shrink:0;"></span>
          <span>${isVi ? 'Gửi bản dự thảo cho trưởng bộ phận duyệt ký' : 'Send draft for department manager sign-off'}</span>
        </div>
      </div><p><br/></p>
    `);
    onClose();
  };

  const buildingBlocks = useMemo(
    () => [
      {
        id: 'meeting_notes',
        icon: Calendar,
        title: isVi ? 'Khối Ghi chú Cuộc họp (Meeting Notes)' : 'Meeting Notes Block',
        desc: isVi ? 'Ngày họp, Thành phần tham dự, Nội dung chính & Đầu việc cần làm' : 'Date, attendees, agenda & action items',
        html: `
          <div style="margin:12px 0;padding:14px 16px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;">
            <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:6px;">📋 ${
              isVi ? 'Ghi chú Cuộc họp' : 'Meeting Notes'
            } — ${formatDateVi(dateVal)}</div>
            <p style="margin:4px 0;font-size:13px;"><strong>${isVi ? 'Thành phần tham dự' : 'Attendees'}:</strong> <span data-vina-chip="person" contenteditable="false" style="padding:1px 7px;border-radius:5px;background:#e2e8f0;font-size:12px;font-weight:600;">@${personName}</span> &nbsp;<span data-vina-chip="person" contenteditable="false" style="padding:1px 7px;border-radius:5px;background:#e2e8f0;font-size:12px;font-weight:600;">@Phòng Kinh doanh</span></p>
            <p style="margin:8px 0 4px;font-size:13px;"><strong>${isVi ? 'Nội dung trao đổi' : 'Key Notes'}:</strong></p>
            <ul style="margin:0 0 8px 18px;font-size:13px;"><li>${isVi ? 'Cập nhật tiến độ triển khai tuần này.' : 'Weekly implementation status update.'}</li><li>${isVi ? 'Các vướng mắc cần hỗ trợ từ Ban Giám đốc.' : 'Blockers requiring leadership decision.'}</li></ul>
            <p style="margin:6px 0 4px;font-size:13px;"><strong>${isVi ? 'Đầu việc hành động (Action Items)' : 'Action Items'}:</strong></p>
            <div data-vina-check-item="false" style="display:flex;align-items:center;gap:8px;padding:3px 0;cursor:pointer;"><span data-vina-check-box="true" contenteditable="false" style="display:inline-flex;align-items:center;justify-content:center;width:15px;height:15px;border:1.5px solid #2563eb;border-radius:3px;background:#fff;"></span><span>${isVi ? 'Hoàn thiện báo cáo tổng hợp và gửi lại trước 17:00.' : 'Finalize summary report before 5:00 PM.'}</span></div>
          </div><p><br/></p>
        `,
      },
      {
        id: 'project_roadmap',
        icon: FolderKanban,
        title: isVi ? 'Bảng Theo dõi Dự án (Project Roadmap)' : 'Project Roadmap Table',
        desc: isVi ? 'Bảng 4 cột có sẵn thẻ trạng thái Dropdown bấm đổi màu được' : '4-column tracker with clickable status chips',
        html: `
          <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">
            <thead>
              <tr style="background:#1e3a8a;color:#ffffff;">
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">${isVi ? 'Hạng mục công việc' : 'Milestone / Task'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">${isVi ? 'Phụ trách' : 'Owner'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${isVi ? 'Trạng thái' : 'Status'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${isVi ? 'Hạn chót' : 'Due Date'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #cbd5e1;padding:8px;">${isVi ? 'Khảo sát & Chốt yêu cầu nghiệp vụ' : 'Discovery & Requirements Sign-off'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;">@${personName}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;"><span data-vina-chip="status" data-status-index="3" contenteditable="false" style="padding:2px 8px;border-radius:6px;background:#dcfce7;color:#15803d;border:1px solid #86efac;font-size:11.5px;font-weight:700;cursor:pointer;">Hoàn thành ▾</span></td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${formatDateVi(dateVal)}</td>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1;padding:8px;">${isVi ? 'Triển khai & Kiểm thử nội bộ' : 'Execution & Internal QA'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;">@Nhóm Dự án</td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;"><span data-vina-chip="status" data-status-index="1" contenteditable="false" style="padding:2px 8px;border-radius:6px;background:#dbeafe;color:#1d4ed8;border:1px solid #93c5fd;font-size:11.5px;font-weight:700;cursor:pointer;">Đang xử lý ▾</span></td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">+7 ngày</td>
              </tr>
              <tr>
                <td style="border:1px solid #cbd5e1;padding:8px;">${isVi ? 'Nghiệm thu & Bàn giao khách hàng' : 'Client Acceptance & Handover'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;">@Ban Giám đốc</td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;"><span data-vina-chip="status" data-status-index="2" contenteditable="false" style="padding:2px 8px;border-radius:6px;background:#fef3c7;color:#b45309;border:1px solid #fcd34d;font-size:11.5px;font-weight:700;cursor:pointer;">Chờ duyệt ▾</span></td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;">+14 ngày</td>
              </tr>
            </tbody>
          </table><p><br/></p>
        `,
      },
      {
        id: 'review_tracker',
        icon: ListChecks,
        title: isVi ? 'Khối Đánh giá & Phê duyệt (Review Tracker)' : 'Review & Approval Block',
        desc: isVi ? 'Bảng ghi nhận người duyệt, trạng thái và ghi chú pháp lý/kỹ thuật' : 'Reviewer sign-off matrix with notes',
        html: `
          <table style="width:100%;border-collapse:collapse;margin:12px 0;font-size:13px;">
            <thead>
              <tr style="background:#f1f5f9;color:#0f172a;">
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">${isVi ? 'Người duyệt' : 'Reviewer'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">${isVi ? 'Phòng ban' : 'Department'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:center;">${isVi ? 'Kết quả' : 'Status'}</th>
                <th style="border:1px solid #cbd5e1;padding:8px;text-align:left;">${isVi ? 'Ý kiến nhận xét' : 'Notes'}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style="border:1px solid #cbd5e1;padding:8px;">@${personName}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;">${isVi ? 'Pháp chế / Tài chính' : 'Legal / Finance'}</td>
                <td style="border:1px solid #cbd5e1;padding:8px;text-align:center;"><span data-vina-chip="status" data-status-index="2" contenteditable="false" style="padding:2px 8px;border-radius:6px;background:#fef3c7;color:#b45309;border:1px solid #fcd34d;font-size:11.5px;font-weight:700;cursor:pointer;">Chờ duyệt ▾</span></td>
                <td style="border:1px solid #cbd5e1;padding:8px;">${isVi ? 'Đề nghị kiểm tra điều khoản thanh toán.' : 'Please verify payment schedule.'}</td>
              </tr>
            </tbody>
          </table><p><br/></p>
        `,
      },
      {
        id: 'email_draft',
        icon: Mail,
        title: isVi ? 'Khối Bản thảo Email (Email Draft)' : 'Email Draft Building Block',
        desc: isVi ? 'Khung soạn thảo Người nhận / CC / Tiêu đề / Nội dung ngay trong Doc' : 'Compose To / CC / Subject / Body inside Docs',
        html: `
          <div style="margin:12px 0;border:1px solid #cbd5e1;border-radius:10px;overflow:hidden;background:#ffffff;">
            <div style="background:#f8fafc;padding:8px 14px;border-bottom:1px solid #e2e8f0;font-size:12.5px;">
              <div><strong>${isVi ? 'Đến (To)' : 'To'}:</strong> khachhang@congty.vn</div>
              <div><strong>CC:</strong> ${personName}</div>
              <div><strong>${isVi ? 'Tiêu đề' : 'Subject'}:</strong> ${isVi ? 'Gửi dự thảo hồ sơ & lịch làm việc tuần tới' : 'Draft proposal & next week schedule'}</div>
            </div>
            <div style="padding:12px 14px;font-size:13px;">
              <p>${isVi ? 'Kính gửi Quý Đối tác,' : 'Dear Partner,'}</p>
              <p>${isVi ? 'Chúng tôi xin gửi đính kèm tài liệu đã cập nhật theo trao đổi gần nhất. Rất mong nhận được phản hồi của Quý vị trước ngày ' : 'Please find attached the updated document per our discussion. Kindly review before '}${formatDateVi(dateVal)}.</p>
              <p>${isVi ? 'Trân trọng,' : 'Best regards,'}<br/><strong>${personName}</strong></p>
            </div>
          </div><p><br/></p>
        `,
      },
    ],
    [isVi, dateVal, personName]
  );

  const filteredBlocks = buildingBlocks.filter(
    (b) => !query.trim() || `${b.title} ${b.desc}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <AtSign className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isVi ? 'Menu @ Smart Chips & Khối dựng sẵn' : '@ Smart Chips & Building Blocks'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isVi ? 'Gõ @ ngay trong văn bản hoặc chọn chèn tức thì các khối thông minh' : 'Insert interactive chips, checklists & blocks at cursor'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter Tabs + Search */}
        <div className="px-4 pt-3 pb-2 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800/80">
          <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
            {[
              { id: 'chips' as const, label: isVi ? 'Thẻ thông minh & Checklist' : 'Smart Chips' },
              { id: 'blocks' as const, label: isVi ? 'Khối dựng sẵn (4)' : 'Building Blocks' },
              { id: 'emoji' as const, label: isVi ? 'Emoji & Ký hiệu' : 'Emoji' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="relative w-44">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isVi ? 'Tìm nhanh...' : 'Quick filter...'}
              className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-blue-500"
            />
          </div>
        </div>

        <div className="p-4 max-h-[65vh] overflow-y-auto space-y-4">
          {tab === 'chips' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <Calendar className="w-3.5 h-3.5 text-blue-600" />
                    <span>{isVi ? 'Thẻ Ngày (@today)' : 'Date Chip (@today)'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={dateVal}
                      onChange={(e) => setDateVal(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={insertDateChip}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {isVi ? 'Chèn' : 'Insert'}
                    </button>
                  </div>
                </div>

                <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <UserCheck className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    <span>{isVi ? 'Thẻ Người phụ trách (@Tên)' : 'Person Chip (@Name)'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      value={personName}
                      onChange={(e) => setPersonName(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
                    />
                    <button
                      type="button"
                      onClick={insertPersonChip}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {isVi ? 'Chèn' : 'Insert'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <Tag className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isVi ? 'Thẻ Dropdown Trạng thái (Bấm trong Doc để đổi trạng thái)' : 'Interactive Status Dropdown Chips'}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {STATUS_CHIP_PRESETS.map((st) => (
                    <button
                      key={st.label}
                      type="button"
                      onClick={() => insertStatusChip(st)}
                      style={{ backgroundColor: st.bg, color: st.color, borderColor: st.border }}
                      className="px-2.5 py-1 rounded-md border text-xs font-bold hover:opacity-90 transition-opacity"
                    >
                      {st.label} ▾
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={insertInteractiveChecklist}
                className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 flex items-center justify-between gap-3 text-left transition-colors"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <CheckSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {isVi ? 'Chèn Danh sách Checklist tương tác (Tự gạch ngang khi tick)' : 'Insert Interactive Checklist (Auto-strikethrough)'}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {isVi ? 'Bấm trực tiếp vào ô vuông trong văn bản để đánh dấu hoàn thành' : 'Click checkboxes right inside the document'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </button>
            </>
          )}

          {tab === 'blocks' && (
            <div className="space-y-2.5">
              {filteredBlocks.map((blk) => (
                <button
                  key={blk.id}
                  type="button"
                  onClick={() => {
                    onInsertHtml(blk.html);
                    onClose();
                  }}
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <blk.icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">{blk.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{blk.desc}</div>
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-blue-600 shrink-0" />
                </button>
              ))}
            </div>
          )}

          {tab === 'emoji' && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                <Smile className="w-3.5 h-3.5 text-amber-500" />
                <span>{isVi ? 'Bấm để chèn Emoji & Ký hiệu văn phòng vào vị trí con trỏ' : 'Click to insert emoji at cursor'}</span>
              </div>
              <div className="grid grid-cols-8 gap-1.5">
                {QUICK_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => {
                      onInsertHtml(`${em} `);
                      onClose();
                    }}
                    className="h-10 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-lg flex items-center justify-center transition-colors"
                  >
                    {em}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const TAB_ICONS = ['📄', '📋', '📊', '📌', '⚖️', '💼', '🎯', '✅', '💡', '📁'];

export const DocumentTabsSidebar: React.FC<{
  lang: AppLanguage;
  tabs: WordDocTab[];
  activeTabId: string;
  summary?: string;
  onChangeSummary?: (summary: string) => void;
  onSelectTab: (tabId: string) => void;
  onAddTab: (parentId?: string) => void;
  onRenameTab: (tabId: string, newTitle: string) => void;
  onChangeTabIcon?: (tabId: string, icon: string) => void;
  onDuplicateTab: (tabId: string) => void;
  onDeleteTab: (tabId: string) => void;
  onClose: () => void;
}> = ({
  lang,
  tabs,
  activeTabId,
  summary = '',
  onChangeSummary,
  onSelectTab,
  onAddTab,
  onRenameTab,
  onChangeTabIcon,
  onDuplicateTab,
  onDeleteTab,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [iconPickerTabId, setIconPickerTabId] = useState<string | null>(null);
  const [summaryOpen, setSummaryOpen] = useState(true);

  const rootTabs = useMemo(() => tabs.filter((t) => !t.parentId || !tabs.some((p) => p.id === t.parentId)), [tabs]);
  const getChildren = (parentId: string) => tabs.filter((t) => t.parentId === parentId);

  const renderTabNode = (tab: WordDocTab, labelPrefix: string, depth: number) => {
    const active = tab.id === activeTabId;
    const isEditing = editingId === tab.id;
    const children = getChildren(tab.id);

    return (
      <div key={tab.id} className="space-y-0.5">
        <div
          style={{ paddingLeft: depth > 0 ? `${Math.min(depth, 3) * 14}px` : undefined }}
          className={`group rounded-lg border transition-colors ${
            active
              ? 'border-blue-500/60 bg-blue-50/70 dark:bg-blue-950/40'
              : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          {isEditing ? (
            <div className="p-1.5 flex items-center gap-1">
              <input
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && draftTitle.trim()) {
                    onRenameTab(tab.id, draftTitle.trim());
                    setEditingId(null);
                  } else if (e.key === 'Escape') {
                    setEditingId(null);
                  }
                }}
                autoFocus
                className="w-full px-1.5 py-0.5 text-xs rounded border border-blue-500 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  if (draftTitle.trim()) onRenameTab(tab.id, draftTitle.trim());
                  setEditingId(null);
                }}
                className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-1 px-2 py-1.5">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => setIconPickerTabId((prev) => (prev === tab.id ? null : tab.id))}
                  className="text-xs leading-none shrink-0 hover:scale-110 transition-transform"
                  title={isVi ? 'Đổi biểu tượng tab' : 'Change tab icon'}
                >
                  {tab.icon || (depth > 0 ? '↳' : '📄')}
                </button>
                <button
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span
                    className={`text-xs truncate block ${
                      active
                        ? 'font-semibold text-blue-900 dark:text-blue-200'
                        : 'font-medium text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {labelPrefix} {tab.title}
                  </span>
                </button>
              </div>
              <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                {depth < 2 && (
                  <button
                    type="button"
                    onClick={() => onAddTab(tab.id)}
                    className="p-1 rounded text-slate-400 hover:text-blue-600"
                    title={isVi ? 'Thêm Sub-tab con' : 'Add Sub-tab'}
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(tab.id);
                    setDraftTitle(tab.title);
                  }}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  title={isVi ? 'Đổi tên tab' : 'Rename tab'}
                >
                  <Edit3 className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicateTab(tab.id)}
                  className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                  title={isVi ? 'Nhân bản tab' : 'Duplicate tab'}
                >
                  <Copy className="w-3 h-3" />
                </button>
                {tabs.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onDeleteTab(tab.id)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600"
                    title={isVi ? 'Xóa tab' : 'Delete tab'}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}
          {iconPickerTabId === tab.id && onChangeTabIcon && (
            <div className="px-2 pb-1.5 flex flex-wrap gap-1">
              {TAB_ICONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => {
                    onChangeTabIcon(tab.id, ic);
                    setIconPickerTabId(null);
                  }}
                  className="w-6 h-6 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-xs flex items-center justify-center"
                >
                  {ic}
                </button>
              ))}
            </div>
          )}
        </div>
        {children.map((ch, cIdx) => renderTabNode(ch, `${labelPrefix}.${cIdx + 1}`, depth + 1))}
      </div>
    );
  };

  return (
    <aside className="w-60 shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
          {isVi ? `Tab đa cấp (${tabs.length})` : `Document Tabs (${tabs.length})`}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onAddTab(undefined)}
            className="p-1 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
            title={isVi ? 'Thêm tab tài liệu chính' : 'Add document tab'}
          >
            <FilePlus2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Pinned Document Summary Card (Google Docs Summary) */}
      {onChangeSummary && (
        <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => setSummaryOpen((p) => !p)}
            className="w-full flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1"
          >
            <span>{isVi ? 'Tóm tắt tài liệu (Summary)' : 'Document Summary'}</span>
            <span className="text-[10px] text-slate-400">{summaryOpen ? '▾' : '▸'}</span>
          </button>
          {summaryOpen && (
            <textarea
              rows={3}
              value={summary}
              onChange={(e) => onChangeSummary(e.target.value)}
              placeholder={
                isVi
                  ? 'Ghi 2-3 dòng tóm tắt ý chính để sếp nắm nhanh toàn bộ văn bản...'
                  : 'Add a quick 2-3 line summary...'
              }
              className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11.5px] text-slate-800 dark:text-slate-100 resize-none focus:outline-none focus:border-blue-500"
            />
          )}
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {rootTabs.map((tab, idx) => renderTabNode(tab, `${idx + 1}`, 0))}
      </div>

      <div className="p-2 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onAddTab(undefined)}
          className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 hover:border-blue-500 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{isVi ? 'Thêm tab mới' : 'Add Tab'}</span>
        </button>
      </div>
    </aside>
  );
};

export const SuggestingModeDrawer: React.FC<{
  lang: AppLanguage;
  suggestingMode: boolean;
  onToggleMode: (enabled: boolean) => void;
  suggestions: WordInlineSuggestion[];
  selectedText: string;
  onAddSuggestion: (type: 'insert' | 'delete' | 'replace', originalText: string, suggestedText: string) => void;
  onAcceptSuggestion: (id: string) => void;
  onRejectSuggestion: (id: string) => void;
  onClose: () => void;
}> = ({
  lang,
  suggestingMode,
  onToggleMode,
  suggestions,
  selectedText,
  onAddSuggestion,
  onAcceptSuggestion,
  onRejectSuggestion,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [originalInput, setOriginalInput] = useState(selectedText);
  const [suggestedInput, setSuggestedInput] = useState('');
  const [modeType, setModeType] = useState<'replace' | 'insert' | 'delete'>(selectedText ? 'replace' : 'insert');

  const pendingList = suggestions.filter((s) => s.status === 'pending');

  const handlePropose = () => {
    const orig = originalInput.trim();
    const sugg = suggestedInput.trim();
    if (modeType === 'insert' && !sugg) return;
    if (modeType === 'delete' && !orig) return;
    if (modeType === 'replace' && (!orig || !sugg)) return;
    onAddSuggestion(modeType, orig, sugg);
    setSuggestedInput('');
  };

  return (
    <aside className="w-80 shrink-0 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
      <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MessageSquarePlus className="w-4 h-4 text-emerald-600" />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {isVi ? 'Chế độ Đề xuất chỉnh sửa' : 'Suggesting Mode'}
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => onToggleMode(false)}
            className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
              !suggestingMode
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isVi ? 'Soạn thảo trực tiếp' : 'Editing'}
          </button>
          <button
            type="button"
            onClick={() => onToggleMode(true)}
            className={`py-1.5 rounded-md text-xs font-semibold transition-colors ${
              suggestingMode
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {isVi ? 'Đề xuất sửa (Suggest)' : 'Suggesting'}
          </button>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'replace' as const, label: isVi ? 'Thay thế' : 'Replace' },
                { id: 'insert' as const, label: isVi ? 'Chèn thêm' : 'Insert' },
                { id: 'delete' as const, label: isVi ? 'Đề xuất xóa' : 'Delete' },
              ]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setModeType(opt.id)}
                className={`flex-1 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                  modeType === opt.id
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {modeType !== 'insert' && (
            <textarea
              rows={2}
              value={originalInput}
              onChange={(e) => setOriginalInput(e.target.value)}
              placeholder={isVi ? 'Đoạn chữ gốc trong văn bản cần sửa/xóa...' : 'Original text to replace/delete...'}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          )}
          {modeType !== 'delete' && (
            <textarea
              rows={2}
              value={suggestedInput}
              onChange={(e) => setSuggestedInput(e.target.value)}
              placeholder={isVi ? 'Nội dung đề xuất mới...' : 'Suggested replacement or insertion...'}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          )}
          <button
            type="button"
            onClick={handlePropose}
            className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
          >
            {isVi ? '+ Tạo đề xuất sửa để duyệt' : '+ Add Suggestion'}
          </button>
        </div>
      </div>

      {/* Pending Suggestions List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {isVi ? `Đề xuất chờ duyệt (${pendingList.length})` : `Pending Suggestions (${pendingList.length})`}
        </div>
        {pendingList.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            {isVi
              ? 'Chưa có đề xuất nào đang chờ duyệt. Bôi đen chữ rồi tạo đề xuất để sếp bấm Chấp nhận / Từ chối.'
              : 'No pending suggestions yet.'}
          </div>
        ) : (
          pendingList.map((item) => (
            <div
              key={item.id}
              className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700 dark:text-slate-200">{item.author}</span>
                <span>{new Date(item.timestamp).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="text-xs space-y-1">
                {item.originalText && (
                  <div className="line-through text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 px-2 py-1 rounded">
                    {item.originalText}
                  </div>
                )}
                {item.suggestedText && (
                  <div className="underline decoration-emerald-500 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-1 rounded font-medium">
                    {item.suggestedText}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onAcceptSuggestion(item.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Chấp nhận' : 'Accept'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRejectSuggestion(item.id)}
                  className="flex-1 inline-flex items-center justify-center gap-1 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 text-[11px] font-semibold"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Từ chối' : 'Reject'}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </aside>
  );
};

export function cycleStatusChipElement(target: HTMLElement): boolean {
  const chip = target.closest('[data-vina-chip="status"]') as HTMLElement | null;
  if (!chip) return false;
  const currentIdx = parseInt(chip.getAttribute('data-status-index') || '0', 10) || 0;
  const nextIdx = (currentIdx + 1) % STATUS_CHIP_PRESETS.length;
  const next = STATUS_CHIP_PRESETS[nextIdx];
  chip.setAttribute('data-status-index', String(nextIdx));
  chip.style.background = next.bg;
  chip.style.color = next.color;
  chip.style.borderColor = next.border;
  chip.textContent = `${next.label} ▾`;
  return true;
}

export function toggleChecklistItemElement(target: HTMLElement): boolean {
  const box = target.closest('[data-vina-check-box="true"]') as HTMLElement | null;
  if (!box) return false;
  const row = box.closest('[data-vina-check-item]') as HTMLElement | null;
  if (!row) return false;
  const checked = row.getAttribute('data-vina-check-item') === 'true';
  const next = !checked;
  row.setAttribute('data-vina-check-item', String(next));
  box.textContent = next ? '✓' : '';
  box.style.background = next ? '#2563eb' : '#ffffff';
  box.style.color = next ? '#ffffff' : '#2563eb';
  const textSpan = row.querySelector('span:not([data-vina-check-box])') as HTMLElement | null;
  if (textSpan) {
    textSpan.style.textDecoration = next ? 'line-through' : 'none';
    textSpan.style.color = next ? '#94a3b8' : 'inherit';
  }
  return true;
}
