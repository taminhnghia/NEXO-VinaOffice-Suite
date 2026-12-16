import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  FileCheck2,
  HelpCircle,
  Keyboard,
  Play,
  Search,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';

export interface WordHelpActionItem {
  id: string;
  label: string;
  category: string;
  keywords: string;
  run: () => void;
}

interface WordHelpCenterModalProps {
  lang: AppLanguage;
  html: string;
  pageSize: string;
  showPageNumbers: boolean;
  wordCount: number;
  pageCount: number;
  quickActions: WordHelpActionItem[];
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    group: 'Soạn thảo & Lịch sử (Undo / Redo)',
    items: [
      ['Ctrl + Z', 'Hoàn tác thao tác vừa thực hiện (Undo)'],
      ['Ctrl + Y / Ctrl + Shift + Z', 'Làm lại thao tác đã hoàn tác (Redo)'],
      ['Ctrl + S', 'Lưu tài liệu & tự động đồng bộ'],
      ['Ctrl + F / Ctrl + H', 'Tìm kiếm & Thay thế văn bản'],
      ['Ctrl + P', 'Xem trước bản in & In đúng khổ A5/A4/Letter'],
    ],
  },
  {
    group: 'Định dạng chữ & Đoạn văn',
    items: [
      ['Ctrl + B / I / U', 'In đậm / In nghiêng / Gạch chân'],
      ['Ctrl + L / E / R / J', 'Căn trái / Căn giữa / Căn phải / Căn đều 2 bên'],
      ['Ctrl + Shift + C / V', 'Sao chép & Dán định dạng (Format Painter)'],
      ['Ctrl + Space', 'Xóa định dạng chữ đang chọn'],
    ],
  },
  {
    group: 'Ngắt trang, Thước Tab & Bảng biểu',
    items: [
      ['Ctrl + Enter', 'Chèn Ngắt trang tiêu chuẩn (Qua trang mới)'],
      ['Tab (ngoài bảng)', 'Nhảy tới điểm Tab trên Thước cm (kèm dấu chấm ....)'],
      ['Tab (trong bảng)', 'Di chuyển sang ô kế tiếp & tự thêm dòng mới'],
      ['Click trên Thước cm', 'Đặt điểm dừng Tab · Kéo để chỉnh · Kéo xuống để xóa'],
    ],
  },
];

export const WordHelpCenterModal: React.FC<WordHelpCenterModalProps> = ({
  lang,
  html,
  pageSize,
  showPageNumbers,
  wordCount,
  pageCount,
  quickActions,
  onClose,
}) => {
  const [tab, setTab] = useState<'guides' | 'shortcuts' | 'commands' | 'diagnostics'>('guides');
  const [query, setQuery] = useState('');

  const filteredActions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return quickActions;
    return quickActions.filter((a) => `${a.label} ${a.category} ${a.keywords}`.toLowerCase().includes(q));
  }, [quickActions, query]);

  const diagnostics = useMemo(() => {
    const hasHeading = /<h[1-3][^>]*>/i.test(html);
    const hasToc = /word-toc|mục lục/i.test(html);
    const imgMatches = html.match(/<img\b[^>]*>/gi) || [];
    const missingAlt = imgMatches.filter((t) => !/alt=["'][^"']+["']/i.test(t)).length;
    const hasDoubleSpaces = /&nbsp;\s*&nbsp;|\s{3,}/.test(html);
    return [
      {
        ok: wordCount >= 10,
        title: `Độ dài tài liệu: ${wordCount.toLocaleString('vi-VN')} từ (~${pageCount} trang khổ ${pageSize})`,
        tip: wordCount < 10 ? 'Bạn có thể mở Kho 80 Biểu mẫu để khởi tạo nội dung nhanh.' : 'Cấu trúc độ dài ổn định, sẵn sàng xuất PDF/DOCX.',
        actionId: wordCount < 10 ? 'open_templates' : undefined,
      },
      {
        ok: hasHeading,
        title: hasHeading ? 'Đã có cấu trúc Đề mục (Heading 1–3)' : 'Chưa có Heading (H1/H2/H3)',
        tip: hasHeading
          ? 'Tài liệu đã sẵn sàng tạo Mục lục tự động & Điều hướng.'
          : 'Dùng kiểu Heading 1/2 ở tab Trang đầu để tự động tạo Mục lục.',
        actionId: hasHeading && !hasToc ? 'insert_toc' : undefined,
      },
      {
        ok: showPageNumbers,
        title: showPageNumbers ? 'Đã bật Đánh số trang Header/Footer' : 'Chưa bật Đánh số trang tự động',
        tip: showPageNumbers
          ? 'Số trang sẽ đồng bộ chuẩn khi xem, in PDF và xuất DOCX.'
          : 'Bật đánh số trang ở tab Chèn → Số trang (Page Number).',
        actionId: !showPageNumbers ? 'enable_page_numbers' : undefined,
      },
      {
        ok: missingAlt === 0,
        title: missingAlt === 0 ? 'Hình ảnh đạt chuẩn trợ năng' : `Có ${missingAlt} hình ảnh thiếu mô tả (Alt text)`,
        tip: missingAlt === 0 ? 'Không phát hiện lỗi mô tả hình ảnh.' : 'Mở Công cụ Kiểm tra tài liệu để tự động bổ sung.',
        actionId: missingAlt > 0 ? 'open_inspector' : undefined,
      },
      {
        ok: !hasDoubleSpaces,
        title: !hasDoubleSpaces ? 'Khoảng trắng & dấu câu sạch đẹp' : 'Phát hiện khoảng trắng thừa trong văn bản',
        tip: !hasDoubleSpaces ? 'Văn bản gọn gàng.' : 'Chạy dọn khoảng trắng 1 chạm để văn bản sắc nét hơn.',
        actionId: hasDoubleSpaces ? 'cleanup_whitespace' : undefined,
      },
    ];
  }, [html, wordCount, pageCount, pageSize, showPageNumbers]);

  const runActionById = (id?: string) => {
    if (!id) return;
    const found = quickActions.find((a) => a.id === id);
    if (found) {
      found.run();
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 font-bold text-sm text-slate-900 dark:text-white">
            <HelpCircle className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Trung tâm Trợ giúp, Hướng dẫn & Tìm lệnh nhanh' : 'Help Center & Command Finder'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-wrap gap-1.5 shrink-0">
          {(
            [
              { id: 'guides', icon: BookOpen, label: 'Hướng dẫn thực hành' },
              { id: 'commands', icon: Search, label: 'Tìm & Chạy lệnh nhanh' },
              { id: 'shortcuts', icon: Keyboard, label: 'Phím tắt Word' },
              { id: 'diagnostics', icon: FileCheck2, label: 'Chẩn đoán Tài liệu' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                tab === t.id
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {tab === 'guides' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {[
                {
                  title: '1. Soạn Công văn chuẩn Nghị định 30/2020',
                  steps: [
                    'Mở Kho 80 Biểu mẫu → Chọn mục Hành chính NĐ 30 và điền nhanh tên đơn vị, số ký hiệu.',
                    'Vào tab Thiết kế → Chọn bộ Giao diện "Hành chính NĐ 30" (Times New Roman 13pt, lề 3–2–2–1.5cm).',
                    'Xuất thẳng file .DOCX hoặc .PDF giữ nguyên Quốc hiệu & khối chữ ký.',
                  ],
                  actionId: 'open_templates',
                  actionLabel: 'Mở Kho 80 Biểu mẫu ngay',
                },
                {
                  title: '2. Ngắt trang tiêu chuẩn A5 / A4 / Letter & Số trang',
                  steps: [
                    'Chọn khổ giấy A5, A4 hoặc Letter ở tab Bố cục hoặc thanh trạng thái góc dưới.',
                    'Nhấn Ctrl + Enter để ngắt hết 1 trang vật lý chuẩn và qua trang mới.',
                    'Vào tab Chèn → Số trang (Page Number) để đặt số trang ở Đầu trang / Chân trang (Trái · Giữa · Phải) và bật "Trang đầu khác".',
                  ],
                  actionId: 'insert_page_break',
                  actionLabel: 'Thử Chèn Ngắt trang ngay',
                },
                {
                  title: '3. Tạo Tab trên Thước cm (L · ⊥ · ⅃ · Leader chấm ....)',
                  steps: [
                    'Bật Thước cm ở tab Xem → Chọn loại Tab ở góc trái thước (L trái, ⊥ giữa, ⅃ phải, ⟘ thập phân, | vạch).',
                    'Click trực tiếp lên thước để đặt mốc Tab, kéo trái/phải để tinh chỉnh, kéo xuống dưới thước để gỡ bỏ.',
                    'Bấm nút "Tabs" trên thước để chọn đường dẫn dấu chấm (......) rồi bấm phím Tab trong văn bản!',
                  ],
                  actionId: 'toggle_ruler',
                  actionLabel: 'Bật / Kiểm tra Thước cm',
                },
                {
                  title: '4. Làm Khóa luận / Báo cáo với Tham chiếu chuyên sâu',
                  steps: [
                    'Dùng Heading 1–3 cho các Chương/Mục → Vào tab Tham chiếu → Chèn Mục lục tự động.',
                    'Dùng nút "Danh mục Bảng/Hình" và "Danh mục Từ viết tắt" để quét tự động toàn văn bản.',
                    'Thêm Trích dẫn APA/IEEE/TCVN, Footnote/Endnote và kiểm tra sức khỏe tài liệu trước khi nộp.',
                  ],
                  actionId: 'open_student_pack',
                  actionLabel: 'Mở Gói Sinh viên & Luận văn',
                },
              ].map((g) => (
                <div
                  key={g.title}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <h4 className="font-bold text-xs text-slate-900 dark:text-white">{g.title}</h4>
                    <ol className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-4 leading-relaxed">
                      {g.steps.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ol>
                  </div>
                  <button
                    type="button"
                    onClick={() => runActionById(g.actionId)}
                    className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    <Play className="w-3 h-3" />
                    <span>{g.actionLabel}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {tab === 'commands' && (
            <div className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  autoFocus
                  placeholder="Nhập tính năng cần tìm: mục lục, số trang, ngắt trang, viền trang, trích dẫn, đọc sách, pdf..."
                  className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredActions.map((act) => (
                  <button
                    key={act.id}
                    type="button"
                    onClick={() => {
                      act.run();
                      onClose();
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 text-left flex items-center justify-between gap-2 transition-colors"
                  >
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{act.label}</div>
                      <div className="text-[11px] text-slate-500">{act.category}</div>
                    </div>
                    <Sparkles className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  </button>
                ))}
                {filteredActions.length === 0 && (
                  <div className="col-span-full py-8 text-center text-xs text-slate-400">
                    Không tìm thấy lệnh phù hợp với từ khóa "{query}".
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'shortcuts' && (
            <div className="space-y-4">
              {SHORTCUT_GROUPS.map((grp) => (
                <div key={grp.group} className="space-y-2">
                  <h4 className="text-xs font-bold text-blue-700 dark:text-blue-400 uppercase tracking-wide">
                    {grp.group}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {grp.items.map(([keyCombo, desc]) => (
                      <div
                        key={keyCombo}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-600 dark:text-slate-300">{desc}</span>
                        <kbd className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono text-[11px] font-bold text-slate-800 dark:text-slate-100 shrink-0">
                          {keyCombo}
                        </kbd>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'diagnostics' && (
            <div className="space-y-2.5">
              {diagnostics.map((d) => (
                <div
                  key={d.title}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-2.5">
                    <CheckCircle2
                      className={`w-4 h-4 mt-0.5 shrink-0 ${d.ok ? 'text-emerald-600' : 'text-amber-500'}`}
                    />
                    <div>
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{d.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{d.tip}</div>
                    </div>
                  </div>
                  {d.actionId && (
                    <button
                      type="button"
                      onClick={() => runActionById(d.actionId)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
                    >
                      <Wrench className="w-3 h-3" />
                      <span>Xử lý ngay</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
