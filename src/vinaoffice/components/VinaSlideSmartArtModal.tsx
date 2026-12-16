import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  GitBranch,
  Layers,
  LayoutGrid,
  Plus,
  Sparkles,
  TrendingDown,
  Triangle,
  X,
} from 'lucide-react';
import type { AppLanguage, SlideElement } from '../types';

export type SmartArtKind = 'process' | 'funnel' | 'timeline' | 'swot' | 'pyramid' | 'orgchart';

interface SmartArtPreset {
  id: SmartArtKind;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
  icon: React.FC<{ className?: string }>;
  defaultItems: string[];
}

const SMARTART_PRESETS: SmartArtPreset[] = [
  {
    id: 'process',
    labelVi: 'Quy trình 4 Bước',
    labelEn: '4-Step Process',
    descVi: 'Luồng công việc ngang với mũi tên chuyển tiếp rõ ràng.',
    descEn: 'Horizontal step-by-step workflow blocks.',
    icon: ArrowRight,
    defaultItems: [
      '01. Khảo sát & Thu thập',
      '02. Thiết kế Giải pháp',
      '03. Triển khai & Đào tạo',
      '04. Nghiệm thu & Tối ưu',
    ],
  },
  {
    id: 'funnel',
    labelVi: 'Phễu Bán hàng (Funnel)',
    labelEn: 'Sales Funnel',
    descVi: 'Biểu diễn tỷ lệ chuyển đổi từ tiếp cận đến chốt hợp đồng.',
    descEn: 'Visualize conversion stages from awareness to close.',
    icon: TrendingDown,
    defaultItems: [
      'Tiếp cận Khách hàng tiềm năng · 10.000 lượt',
      'Quan tâm & Đăng ký Dùng thử · 2.400 khách',
      'Tư vấn Demo & Báo giá · 680 doanh nghiệp',
      'Chốt Hợp đồng & Triển khai · 215 đối tác',
    ],
  },
  {
    id: 'timeline',
    labelVi: 'Lộ trình 4 Mốc (Timeline)',
    labelEn: '4-Milestone Timeline',
    descVi: 'Trục thời gian Quý 1 – Quý 4 trực quan cho kế hoạch năm.',
    descEn: 'Visual Q1–Q4 roadmap milestones.',
    icon: Layers,
    defaultItems: [
      'Q1/2026 · Chuẩn hóa Kho biểu mẫu NĐ 30',
      'Q2/2026 · Tự động hóa Trình ký VinaFlow',
      'Q3/2026 · Mở rộng 5 Chi nhánh toàn quốc',
      'Q4/2026 · Tăng trưởng 220% hiệu suất',
    ],
  },
  {
    id: 'swot',
    labelVi: 'Ma trận SWOT 2×2',
    labelEn: 'SWOT 2×2 Matrix',
    descVi: 'Phân tích Điểm mạnh, Điểm yếu, Cơ hội và Thách thức.',
    descEn: 'Strengths, Weaknesses, Opportunities, Threats grid.',
    icon: LayoutGrid,
    defaultItems: [
      'ĐIỂM MẠNH (S): Hệ sinh thái 7-in-1 thuần Việt, chi phí tối ưu',
      'ĐIỂM YẾU (W): Cần đẩy mạnh truyền thông thương hiệu mới',
      'CƠ HỘI (O): Làn sóng chuyển đổi số SME & hành chính công',
      'THÁCH THỨC (T): Cạnh tranh từ các bộ công cụ nước ngoài',
    ],
  },
  {
    id: 'pyramid',
    labelVi: 'Kim tự tháp Chiến lược',
    labelEn: 'Strategy Pyramid',
    descVi: 'Cấu trúc phân tầng từ Tầm nhìn cốt lõi đến Hành động thực thi.',
    descEn: 'Hierarchical tiers from vision to execution.',
    icon: Triangle,
    defaultItems: [
      'TẦM NHÌN: Dẫn đầu văn phòng đám mây Việt Nam',
      'CHIẾN LƯỢC: Chuẩn hóa AI + Nghị định 30 + Bảo mật',
      'NỀN TẢNG: Tốc độ mượt mà, đa thiết bị, chi phí tối ưu',
    ],
  },
  {
    id: 'orgchart',
    labelVi: 'Sơ đồ Tổ chức 3 Cấp',
    labelEn: '3-Tier Org Chart',
    descVi: 'Ban Giám đốc dẫn dắt các khối phòng ban chức năng.',
    descEn: 'Executive leadership with functional department nodes.',
    icon: GitBranch,
    defaultItems: [
      'BAN GIÁM ĐỐC · Điều hành & Chiến lược',
      'Khối Kinh doanh & Khách hàng',
      'Khối Sản phẩm & Kỹ thuật AI',
      'Khối Tài chính & Hành chính Nhân sự',
    ],
  },
];

const PALETTES = [
  { id: 'emerald', label: 'Xanh Ngọc', colors: ['#065f46', '#047857', '#059669', '#0d9488'] },
  { id: 'navy', label: 'Xanh Navy', colors: ['#1e3a8a', '#1d4ed8', '#2563eb', '#0284c7'] },
  { id: 'corporate', label: 'Đa sắc Doanh nghiệp', colors: ['#047857', '#1d4ed8', '#d97706', '#7c3aed'] },
  { id: 'slate', label: 'Tối giản Đen Xám', colors: ['#0f172a', '#1e293b', '#334155', '#475569'] },
];

export interface VinaSlideSmartArtModalProps {
  lang: AppLanguage;
  onClose: () => void;
  onInsertElements: (elements: SlideElement[], diagramTitle: string) => void;
}

export const VinaSlideSmartArtModal: React.FC<VinaSlideSmartArtModalProps> = ({
  lang,
  onClose,
  onInsertElements,
}) => {
  const isVi = lang === 'vi';
  const [kind, setKind] = useState<SmartArtKind>('process');
  const [paletteId, setPaletteId] = useState<string>('emerald');
  const [items, setItems] = useState<string[]>(SMARTART_PRESETS[0].defaultItems);

  const palette = useMemo(
    () => PALETTES.find((p) => p.id === paletteId) || PALETTES[0],
    [paletteId]
  );

  const selectKind = (nextKind: SmartArtKind) => {
    setKind(nextKind);
    const preset = SMARTART_PRESETS.find((p) => p.id === nextKind);
    if (preset) setItems([...preset.defaultItems]);
  };

  const buildElements = (): SlideElement[] => {
    const uid = () => `sa_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const colors = palette.colors;
    const cleanItems = items.map((s) => s.trim()).filter(Boolean);
    const list = cleanItems.length > 0 ? cleanItems : ['Mục 1', 'Mục 2', 'Mục 3'];

    if (kind === 'process') {
      const n = Math.min(list.length, 5);
      const gap = 2.5;
      const totalW = 90;
      const w = (totalW - gap * (n - 1)) / n;
      return list.slice(0, n).map((txt, idx) => ({
        id: uid(),
        type: 'shape',
        x: 5 + idx * (w + gap),
        y: 34,
        w,
        h: 36,
        content: txt,
        fontSize: 15,
        bold: true,
        align: 'center',
        color: '#ffffff',
        bg: colors[idx % colors.length],
        borderRadius: 12,
        shapeKind: 'rounded',
        animation: { effect: 'fly_up', order: idx + 1 },
      }));
    }

    if (kind === 'funnel') {
      const n = Math.min(list.length, 5);
      return list.slice(0, n).map((txt, idx) => {
        const w = 84 - idx * 14;
        const x = (100 - w) / 2;
        const h = Math.min(16, 62 / n - 2);
        return {
          id: uid(),
          type: 'shape',
          x,
          y: 22 + idx * (h + 3),
          w,
          h,
          content: txt,
          fontSize: 14,
          bold: true,
          align: 'center',
          color: '#ffffff',
          bg: colors[idx % colors.length],
          borderRadius: 10,
          shapeKind: 'rounded',
          animation: { effect: 'fade', order: idx + 1 },
        };
      });
    }

    if (kind === 'timeline') {
      const n = Math.min(list.length, 5);
      const gap = 2;
      const w = (90 - gap * (n - 1)) / n;
      const bar: SlideElement = {
        id: uid(),
        type: 'shape',
        x: 5,
        y: 48,
        w: 90,
        h: 3,
        content: '',
        bg: colors[0],
        borderRadius: 99,
      };
      const cards: SlideElement[] = list.slice(0, n).map((txt, idx) => ({
        id: uid(),
        type: 'shape',
        x: 5 + idx * (w + gap),
        y: idx % 2 === 0 ? 22 : 55,
        w,
        h: 22,
        content: txt,
        fontSize: 13,
        bold: true,
        align: 'left',
        color: '#ffffff',
        bg: colors[idx % colors.length],
        borderRadius: 10,
        shapeKind: 'rounded',
        animation: { effect: 'fly_up', order: idx + 1 },
      }));
      return [bar, ...cards];
    }

    if (kind === 'swot') {
      const swotColors = ['#047857', '#d97706', '#1d4ed8', '#be123c'];
      return list.slice(0, 4).map((txt, idx) => ({
        id: uid(),
        type: 'shape',
        x: idx % 2 === 0 ? 6 : 52,
        y: idx < 2 ? 22 : 56,
        w: 42,
        h: 30,
        content: txt,
        fontSize: 14,
        bold: true,
        align: 'left',
        color: '#ffffff',
        bg: swotColors[idx % 4],
        borderRadius: 12,
        shapeKind: 'rounded',
        animation: { effect: 'zoom', order: idx + 1 },
      }));
    }

    if (kind === 'pyramid') {
      const n = Math.min(list.length, 4);
      return list.slice(0, n).map((txt, idx) => {
        const w = 36 + idx * 18;
        const x = (100 - w) / 2;
        const h = Math.min(18, 64 / n - 2.5);
        return {
          id: uid(),
          type: 'shape',
          x,
          y: 22 + idx * (h + 3),
          w,
          h,
          content: txt,
          fontSize: 14,
          bold: true,
          align: 'center',
          color: '#ffffff',
          bg: colors[idx % colors.length],
          borderRadius: 10,
          shapeKind: 'rounded',
          animation: { effect: 'fly_up', order: idx + 1 },
        };
      });
    }

    // orgchart
    const root: SlideElement = {
      id: uid(),
      type: 'shape',
      x: 28,
      y: 20,
      w: 44,
      h: 18,
      content: list[0] || 'BAN GIÁM ĐỐC',
      fontSize: 15,
      bold: true,
      align: 'center',
      color: '#ffffff',
      bg: colors[0],
      borderRadius: 12,
      shapeKind: 'rounded',
      animation: { effect: 'fade', order: 1 },
    };
    const subs = list.slice(1, 5);
    const subCount = Math.max(1, subs.length);
    const gap = 3;
    const w = (88 - gap * (subCount - 1)) / subCount;
    const children: SlideElement[] = subs.map((txt, idx) => ({
      id: uid(),
      type: 'shape',
      x: 6 + idx * (w + gap),
      y: 52,
      w,
      h: 26,
      content: txt,
      fontSize: 13,
      bold: true,
      align: 'center',
      color: '#ffffff',
      bg: colors[(idx + 1) % colors.length],
      borderRadius: 10,
      shapeKind: 'rounded',
      animation: { effect: 'fly_up', order: idx + 2 },
    }));
    return [root, ...children];
  };

  const previewElements = useMemo(buildElements, [kind, items, palette]);
  const activePreset = SMARTART_PRESETS.find((p) => p.id === kind) || SMARTART_PRESETS[0];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Chèn Sơ đồ SmartArt & Quy trình 1-Chạm' : '1-Click SmartArt & Diagram Studio'}
              </h3>
              <p className="text-[11px] text-slate-500 truncate">
                {isVi
                  ? 'Tự động căn đều khoảng cách, gắn hiệu ứng xuất hiện và cho phép sửa từng khối ngay trên Slide.'
                  : 'Auto-aligned, animated native slide blocks you can drag and edit directly.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: SmartArt Type Picker */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isVi ? '1. Chọn kiểu sơ đồ SmartArt' : '1. Choose Diagram Type'}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SMARTART_PRESETS.map((p) => {
                const Icon = p.icon;
                const active = p.id === kind;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => selectKind(p.id)}
                    className={`p-3 rounded-xl border text-left transition-colors ${
                      active
                        ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-950/30 text-orange-900 dark:text-orange-200'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <Icon className={`w-4 h-4 mb-1.5 ${active ? 'text-orange-600' : 'text-slate-500'}`} />
                    <div className="text-xs font-bold leading-snug">{isVi ? p.labelVi : p.labelEn}</div>
                    <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                      {isVi ? p.descVi : p.descEn}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 space-y-2">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                {isVi ? '2. Bảng màu chuyên nghiệp' : '2. Color Palette'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => setPaletteId(pal.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                      paletteId === pal.id
                        ? 'border-slate-900 dark:border-white bg-slate-100 dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="flex -space-x-1">
                      {pal.colors.slice(0, 3).map((c) => (
                        <span key={c} className="w-3 h-3 rounded-full border border-white" style={{ backgroundColor: c }} />
                      ))}
                    </span>
                    <span>{pal.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Live 16:9 Preview + Editable Node Content */}
          <div className="lg:col-span-7 space-y-4">
            <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
              {isVi ? 'Xem trước trực tiếp trên Slide 16:9' : 'Live 16:9 Slide Preview'}
            </div>
            <div className="aspect-[16/9] w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 relative overflow-hidden">
              <div className="absolute top-3 left-5 text-xs font-bold text-slate-700 dark:text-slate-200">
                {isVi ? activePreset.labelVi : activePreset.labelEn}
              </div>
              {previewElements.map((el) => (
                <div
                  key={el.id}
                  style={{
                    left: `${el.x}%`,
                    top: `${el.y}%`,
                    width: `${el.w}%`,
                    height: `${el.h}%`,
                    backgroundColor: el.bg,
                    color: el.color,
                    borderRadius: `${Math.min(10, (el.borderRadius || 8) * 0.7)}px`,
                  }}
                  className="absolute p-2 flex items-center justify-center text-[10px] font-bold leading-tight text-center overflow-hidden shadow-xs"
                >
                  <span className="line-clamp-3">{el.content}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  {isVi ? '3. Chỉnh nhanh nội dung các khối' : '3. Edit Node Labels'}
                </span>
                {items.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setItems((prev) => [...prev, `Mục ${prev.length + 1}`])}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{isVi ? 'Thêm khối' : 'Add node'}</span>
                  </button>
                )}
              </div>
              <div className="space-y-1.5">
                {items.map((txt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <span className="w-5 text-[11px] font-mono text-slate-400 text-right shrink-0">{idx + 1}.</span>
                    <input
                      type="text"
                      value={txt}
                      onChange={(e) =>
                        setItems((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      className="flex-1 h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
                    />
                    {items.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-rose-600"
                        title="Xóa khối"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800"
          >
            {isVi ? 'Hủy' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onInsertElements(buildElements(), isVi ? activePreset.labelVi : activePreset.labelEn);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isVi ? 'Chèn SmartArt vào Slide hiện tại' : 'Insert SmartArt into Slide'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
