import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  EyeOff,
  GitBranch,
  Layers,
  MonitorPlay,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import type { AppLanguage, PptPayload, SlideElement, SlideItem } from '../types';

export type VinaSlideDiagramsDualTab = 'diagrams' | 'presenter';

interface VinaSlideDiagramsAndDualViewModalProps {
  open: boolean;
  initialTab: VinaSlideDiagramsDualTab;
  lang: AppLanguage;
  deckTitle: string;
  payload: PptPayload;
  activeSlideIndex: number;
  themeAccent: string;
  isDarkTheme: boolean;
  onInsertElement: (el: SlideElement) => void;
  onInsertSlide: (slide: SlideItem) => void;
  onUpdatePayload: (next: PptPayload) => void;
  onClose: () => void;
}

type DiagramKind = 'funnel' | 'orgchart' | 'swot' | 'roadmap' | 'flowchart';

function escXml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`;
}

export function buildBusinessDiagramSvg(
  kind: DiagramKind,
  title: string,
  items: Array<{ label: string; sub: string; metric?: string }>,
  accent: string,
  darkMode: boolean
): string {
  const bg = darkMode ? '#0f172a' : '#ffffff';
  const cardBg = darkMode ? '#1e293b' : '#f8fafc';
  const border = darkMode ? '#334155' : '#e2e8f0';
  const textMain = darkMode ? '#f8fafc' : '#0f172a';
  const textSub = darkMode ? '#cbd5e1' : '#475569';
  const palette = [accent || '#2563eb', '#0ea5e9', '#10b981', '#f59e0b', '#8b5cf6'];

  if (kind === 'funnel') {
    const tiers = items.slice(0, 4);
    const widths = [680, 540, 400, 270];
    const bars = tiers
      .map((t, i) => {
        const w = widths[i] || 260;
        const x = (800 - w) / 2;
        const y = 76 + i * 82;
        const col = palette[i % palette.length];
        return `
          <rect x="${x}" y="${y}" width="${w}" height="64" rx="14" fill="${col}" fill-opacity="0.93"/>
          <text x="400" y="${y + 27}" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="16" font-weight="700">${escXml(t.label)}</text>
          <text x="400" y="${y + 49}" text-anchor="middle" fill="#f1f5f9" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12.5">${escXml(t.sub)} ${t.metric ? `· ${escXml(t.metric)}` : ''}</text>
        `;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
      <rect width="800" height="420" rx="20" fill="${bg}" stroke="${border}" stroke-width="2"/>
      <text x="400" y="42" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="20" font-weight="800">${escXml(title)}</text>
      ${bars}
    </svg>`;
  }

  if (kind === 'orgchart') {
    const ceo = items[0] || { label: 'Ban Giám đốc', sub: 'Điều hành chiến lược' };
    const depts = items.slice(1, 4);
    const deptSvg = depts
      .map((d, i) => {
        const cx = 155 + i * 245;
        const col = palette[(i + 1) % palette.length];
        return `
          <line x1="400" y1="168" x2="400" y2="210" stroke="${border}" stroke-width="3"/>
          <line x1="155" y1="210" x2="645" y2="210" stroke="${border}" stroke-width="3"/>
          <line x1="${cx}" y1="210" x2="${cx}" y2="242" stroke="${border}" stroke-width="3"/>
          <rect x="${cx - 104}" y="242" width="208" height="122" rx="16" fill="${cardBg}" stroke="${col}" stroke-width="2.5"/>
          <rect x="${cx - 104}" y="242" width="208" height="10" rx="5" fill="${col}"/>
          <text x="${cx}" y="286" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="15" font-weight="800">${escXml(d.label)}</text>
          <text x="${cx}" y="314" text-anchor="middle" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12.5">${escXml(d.sub)}</text>
          ${d.metric ? `<text x="${cx}" y="344" text-anchor="middle" fill="${col}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12" font-weight="700">${escXml(d.metric)}</text>` : ''}
        `;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
      <rect width="800" height="420" rx="20" fill="${bg}" stroke="${border}" stroke-width="2"/>
      <text x="400" y="42" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="20" font-weight="800">${escXml(title)}</text>
      <rect x="240" y="72" width="320" height="96" rx="18" fill="${palette[0]}"/>
      <text x="400" y="112" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="18" font-weight="800">${escXml(ceo.label)}</text>
      <text x="400" y="140" text-anchor="middle" fill="#e2e8f0" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="13">${escXml(ceo.sub)}</text>
      ${deptSvg}
    </svg>`;
  }

  if (kind === 'swot') {
    const swotColors = ['#10b981', '#f43f5e', '#2563eb', '#f59e0b'];
    const letters = ['S', 'W', 'O', 'T'];
    const cards = items
      .slice(0, 4)
      .map((it, i) => {
        const colIdx = i % 2;
        const rowIdx = Math.floor(i / 2);
        const x = 36 + colIdx * 372;
        const y = 70 + rowIdx * 165;
        const c = swotColors[i];
        return `
          <rect x="${x}" y="${y}" width="356" height="148" rx="16" fill="${cardBg}" stroke="${c}" stroke-width="2.2"/>
          <circle cx="${x + 34}" cy="${y + 38}" r="20" fill="${c}"/>
          <text x="${x + 34}" y="${y + 45}" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="18" font-weight="900">${letters[i]}</text>
          <text x="${x + 66}" y="${y + 43}" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="16" font-weight="800">${escXml(it.label)}</text>
          <text x="${x + 22}" y="${y + 84}" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="13">${escXml(it.sub.slice(0, 46))}</text>
          <text x="${x + 22}" y="${y + 112}" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="13">${escXml(it.metric || it.sub.slice(46, 92))}</text>
        `;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
      <rect width="800" height="420" rx="20" fill="${bg}" stroke="${border}" stroke-width="2"/>
      <text x="400" y="42" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="20" font-weight="800">${escXml(title)}</text>
      ${cards}
    </svg>`;
  }

  if (kind === 'roadmap') {
    const qItems = items.slice(0, 4);
    const nodes = qItems
      .map((q, i) => {
        const cx = 115 + i * 190;
        const col = palette[i % palette.length];
        return `
          <circle cx="${cx}" cy="136" r="24" fill="${col}"/>
          <text x="${cx}" y="142" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="14" font-weight="800">Q${i + 1}</text>
          <rect x="${cx - 82}" y="182" width="164" height="196" rx="14" fill="${cardBg}" stroke="${col}" stroke-width="2"/>
          <text x="${cx}" y="216" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="14" font-weight="800">${escXml(q.label.slice(0, 20))}</text>
          <text x="${cx}" y="252" text-anchor="middle" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12">${escXml(q.sub.slice(0, 24))}</text>
          <text x="${cx}" y="276" text-anchor="middle" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12">${escXml(q.sub.slice(24, 48))}</text>
          ${q.metric ? `<rect x="${cx - 58}" y="324" width="116" height="30" rx="8" fill="${col}" fill-opacity="0.16"/><text x="${cx}" y="344" text-anchor="middle" fill="${col}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="12" font-weight="700">${escXml(q.metric)}</text>` : ''}
        `;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
      <rect width="800" height="420" rx="20" fill="${bg}" stroke="${border}" stroke-width="2"/>
      <text x="400" y="44" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="20" font-weight="800">${escXml(title)}</text>
      <line x1="115" y1="136" x2="685" y2="136" stroke="${border}" stroke-width="6" stroke-linecap="round"/>
      ${nodes}
    </svg>`;
  }

  // Default: 5-step horizontal process flowchart
  const steps = items.slice(0, 5);
  const stepSvg = steps
    .map((s, i) => {
      const x = 30 + i * 150;
      const col = palette[i % palette.length];
      const arrow =
        i < steps.length - 1
          ? `<path d="M ${x + 136} 225 L ${x + 148} 225" stroke="${col}" stroke-width="3" stroke-linecap="round"/><polygon points="${x + 146},219 ${x + 154},225 ${x + 146},231" fill="${col}"/>`
          : '';
      return `
        <rect x="${x}" y="120" width="134" height="214" rx="16" fill="${cardBg}" stroke="${col}" stroke-width="2.2"/>
        <circle cx="${x + 67}" cy="158" r="22" fill="${col}"/>
        <text x="${x + 67}" y="165" text-anchor="middle" fill="#ffffff" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="15" font-weight="800">0${i + 1}</text>
        <text x="${x + 67}" y="210" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="13.5" font-weight="800">${escXml(s.label.slice(0, 16))}</text>
        <text x="${x + 67}" y="242" text-anchor="middle" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="11.5">${escXml(s.sub.slice(0, 19))}</text>
        <text x="${x + 67}" y="262" text-anchor="middle" fill="${textSub}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="11.5">${escXml(s.sub.slice(19, 38))}</text>
        ${s.metric ? `<text x="${x + 67}" y="310" text-anchor="middle" fill="${col}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="11.5" font-weight="700">${escXml(s.metric)}</text>` : ''}
        ${arrow}
      `;
    })
    .join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 420" width="800" height="420">
    <rect width="800" height="420" rx="20" fill="${bg}" stroke="${border}" stroke-width="2"/>
    <text x="400" y="54" text-anchor="middle" fill="${textMain}" font-family="Plus Jakarta Sans,Segoe UI,Arial" font-size="20" font-weight="800">${escXml(title)}</text>
    ${stepSvg}
  </svg>`;
}

const PRESET_DIAGRAMS: Record<
  DiagramKind,
  { name: string; defaultTitle: string; items: Array<{ label: string; sub: string; metric?: string }> }
> = {
  funnel: {
    name: 'Phễu Chuyển đổi',
    defaultTitle: 'Phễu Tăng trưởng & Chuyển đổi Khách hàng',
    items: [
      { label: 'Tiếp cận (Awareness)', sub: 'Chiến dịch Đa kênh & PR', metric: '120.000 lượt' },
      { label: 'Quan tâm (Leads)', sub: 'Đăng ký tư vấn & Tải tài liệu', metric: '18.400 leads' },
      { label: 'Đề xuất (Proposal)', sub: 'Demo sản phẩm & Gửi báo giá', metric: '3.200 DN' },
      { label: 'Chốt hợp đồng (Won)', sub: 'Ký kết & Triển khai thành công', metric: '860 HĐ (26,8%)' },
    ],
  },
  orgchart: {
    name: 'Sơ đồ Tổ chức',
    defaultTitle: 'Cơ cấu Tổ chức & Ban Điều hành Dự án',
    items: [
      { label: 'Ban Giám đốc Điều hành', sub: 'Phê duyệt Chiến lược & Ngân sách' },
      { label: 'Khối Kinh doanh', sub: 'Phát triển thị trường & CSKH', metric: '28 nhân sự' },
      { label: 'Khối Công nghệ', sub: 'Phát triển sản phẩm & AI', metric: '35 nhân sự' },
      { label: 'Khối Vận hành', sub: 'Tài chính, Nhân sự & Pháp chế', metric: '16 nhân sự' },
    ],
  },
  swot: {
    name: 'Ma trận SWOT',
    defaultTitle: 'Phân tích Chiến lược SWOT Toàn diện',
    items: [
      { label: 'Điểm mạnh (Strengths)', sub: 'Công nghệ lõi tự chủ, đội ngũ giàu kinh nghiệm', metric: 'Tỷ lệ giữ chân khách 94%' },
      { label: 'Điểm yếu (Weaknesses)', sub: 'Độ phủ thương hiệu tại khu vực tỉnh còn thấp', metric: 'Cần mở rộng kênh đại lý' },
      { label: 'Cơ hội (Opportunities)', sub: 'Làn sóng chuyển đổi số doanh nghiệp SME', metric: 'Tăng trưởng ngành +32%/năm' },
      { label: 'Thách thức (Threats)', sub: 'Cạnh tranh giá từ các đối thủ nước ngoài', metric: 'Yêu cầu tuân thủ bảo mật cao' },
    ],
  },
  roadmap: {
    name: 'Lộ trình 4 Quý',
    defaultTitle: 'Lộ trình Triển khai Chiến lược 4 Quý',
    items: [
      { label: 'Khởi tạo nền tảng', sub: 'Chuẩn hóa quy trình & Hạ tầng lõi', metric: 'Hoàn thành 100%' },
      { label: 'Mở rộng sản phẩm', sub: 'Ra mắt tính năng AI & Mobile App', metric: '+150% Users' },
      { label: 'Tăng tốc thị trường', sub: 'Phủ 3 miền & Kênh đối tác B2B', metric: 'Doanh thu 18 Tỷ' },
      { label: 'Tối ưu & Quốc tế', sub: 'Tự động hóa vận hành & Mở rộng APAC', metric: 'Biên LN 35%' },
    ],
  },
  flowchart: {
    name: 'Lưu đồ 5 Bước',
    defaultTitle: 'Lưu đồ Quy trình Triển khai Tiêu chuẩn',
    items: [
      { label: 'Khảo sát', sub: 'Thu thập bài toán & mục tiêu', metric: 'Tuần 1' },
      { label: 'Thiết kế', sub: 'Lập kiến trúc & giải pháp', metric: 'Tuần 2-3' },
      { label: 'Triển khai', sub: 'Xây dựng & Tích hợp dữ liệu', metric: 'Tuần 4-6' },
      { label: 'Kiểm thử', sub: 'Nghiệm thu UAT & Đào tạo', metric: 'Tuần 7' },
      { label: 'Vận hành', sub: 'Go-live & Tối ưu KPI', metric: 'Tuần 8+' },
    ],
  },
};

const MiniSlidePreview: React.FC<{ slide: SlideItem | undefined; blanked?: boolean }> = ({ slide, blanked }) => {
  if (blanked) {
    return (
      <div className="w-full aspect-video rounded-xl bg-black border border-slate-700 flex flex-col items-center justify-center text-slate-500">
        <EyeOff className="w-8 h-8 mb-2" />
        <span className="text-xs font-semibold">Màn hình chiếu đang tạm che đen (Blank Screen)</span>
      </div>
    );
  }
  if (!slide) {
    return (
      <div className="w-full aspect-video rounded-xl bg-slate-900 border border-slate-700 flex items-center justify-center text-slate-500 text-xs font-semibold">
        Kết thúc bài trình chiếu
      </div>
    );
  }

  return (
    <div
      className="relative w-full aspect-video rounded-xl overflow-hidden border border-slate-700 shadow-lg select-none"
      style={{
        background: slide.bgGradient || slide.bgOverride || '#ffffff',
      }}
    >
      {slide.elements.map((el) => {
        if (el.type === 'image') {
          return (
            <img
              key={el.id}
              src={el.content}
              alt=""
              className="absolute object-contain"
              style={{
                left: `${el.x}%`,
                top: `${el.y}%`,
                width: `${el.w}%`,
                height: `${el.h}%`,
                borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                opacity: el.opacity ?? 1,
              }}
            />
          );
        }
        return (
          <div
            key={el.id}
            className="absolute overflow-hidden flex items-center"
            style={{
              left: `${el.x}%`,
              top: `${el.y}%`,
              width: `${el.w}%`,
              height: `${el.h}%`,
              backgroundColor: el.bg || 'transparent',
              color: el.color || '#0f172a',
              borderRadius: el.shapeKind === 'circle' ? '9999px' : el.borderRadius ? `${el.borderRadius}px` : undefined,
              opacity: el.opacity ?? 1,
              fontWeight: el.bold ? 700 : 400,
              fontStyle: el.italic ? 'italic' : 'normal',
              textAlign: el.align || 'left',
              justifyContent: el.align === 'center' ? 'center' : el.align === 'right' ? 'flex-end' : 'flex-start',
              fontSize: `clamp(8px, ${(el.fontSize || 16) * 0.065}vw, ${(el.fontSize || 16) * 0.72}px)`,
              lineHeight: 1.25,
              padding: el.bg ? '4px 8px' : '2px',
              whiteSpace: 'pre-wrap',
            }}
          >
            {el.content}
          </div>
        );
      })}
    </div>
  );
};

export const VinaSlideDiagramsAndDualViewModal: React.FC<VinaSlideDiagramsAndDualViewModalProps> = ({
  open,
  initialTab,
  lang,
  deckTitle,
  payload,
  activeSlideIndex,
  themeAccent,
  isDarkTheme,
  onInsertElement,
  onInsertSlide,
  onUpdatePayload,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<VinaSlideDiagramsDualTab>(initialTab);

  // Diagram Studio State
  const [diagramKind, setDiagramKind] = useState<DiagramKind>('funnel');
  const [diagramTitle, setDiagramTitle] = useState(PRESET_DIAGRAMS.funnel.defaultTitle);
  const [diagramItems, setDiagramItems] = useState(PRESET_DIAGRAMS.funnel.items);
  const [diagramDark, setDiagramDark] = useState(isDarkTheme);

  // Dual Presenter Console State
  const [slideIdx, setSlideIdx] = useState(activeSlideIndex);
  const [targetMinutes, setTargetMinutes] = useState(10);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [notesFontSize, setNotesFontSize] = useState(18);
  const [blankScreen, setBlankScreen] = useState(false);
  const [broadcastActive, setBroadcastActive] = useState(true);

  const slides = payload.slides || [];
  const currentSlide = slides[slideIdx] || slides[0];
  const nextSlide = slides[slideIdx + 1];

  useEffect(() => {
    setSlideIdx(activeSlideIndex);
  }, [activeSlideIndex]);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Broadcast live slide index to any secondary audience tab via BroadcastChannel
  useEffect(() => {
    if (!open || activeTab !== 'presenter' || !broadcastActive) return;
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      const ch = new BroadcastChannel('vina_slide_presenter_sync');
      ch.postMessage({
        type: 'SLIDE_SYNC',
        deckTitle,
        slideIndex: slideIdx,
        blankScreen,
        timestamp: Date.now(),
      });
      return () => ch.close();
    } catch {
      return undefined;
    }
  }, [open, activeTab, broadcastActive, deckTitle, slideIdx, blankScreen]);

  // Keyboard shortcuts inside Presenter Console
  useEffect(() => {
    if (!open || activeTab !== 'presenter') return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        setSlideIdx((i) => Math.min(slides.length - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      } else if (e.key.toLowerCase() === 'b') {
        setBlankScreen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, activeTab, slides.length]);

  const diagramSvg = useMemo(
    () => buildBusinessDiagramSvg(diagramKind, diagramTitle, diagramItems, themeAccent, diagramDark),
    [diagramKind, diagramTitle, diagramItems, themeAccent, diagramDark]
  );

  if (!open) return null;

  const handleSelectKind = (k: DiagramKind) => {
    setDiagramKind(k);
    setDiagramTitle(PRESET_DIAGRAMS[k].defaultTitle);
    setDiagramItems(PRESET_DIAGRAMS[k].items.map((x) => ({ ...x })));
  };

  const handleInsertOnCurrentSlide = () => {
    const el: SlideElement = {
      id: `diagram_${Date.now()}`,
      type: 'image',
      x: 8,
      y: 18,
      w: 84,
      h: 72,
      content: svgToDataUri(diagramSvg),
      borderRadius: 12,
      shadow: true,
      animation: { effect: 'zoom', order: 2 },
    };
    onInsertElement(el);
    onClose();
  };

  const handleInsertAsNewSlide = () => {
    const newSlide: SlideItem = {
      id: `slide_diag_${Date.now()}`,
      title: diagramTitle,
      layout: 'blank',
      bgGradient: diagramDark ? 'linear-gradient(135deg, #0f172a 0%, #1e293b 100%)' : undefined,
      bgOverride: diagramDark ? '#0f172a' : '#f8fafc',
      speakerNotes: `${diagramTitle}\n${diagramItems.map((it, idx) => `${idx + 1}. ${it.label}: ${it.sub}`).join('\n')}`,
      elements: [
        {
          id: `title_${Date.now()}`,
          type: 'text',
          x: 6,
          y: 5,
          w: 88,
          h: 11,
          content: diagramTitle,
          fontSize: 24,
          bold: true,
          color: diagramDark ? '#f8fafc' : '#0f172a',
          animation: { effect: 'fly_left', order: 1 },
        },
        {
          id: `img_${Date.now()}`,
          type: 'image',
          x: 6,
          y: 18,
          w: 88,
          h: 76,
          content: svgToDataUri(diagramSvg),
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'zoom', order: 2 },
        },
      ],
    };
    onInsertSlide(newSlide);
    onClose();
  };

  const handleUpdateNotes = (nextNotes: string) => {
    const nextSlides = slides.map((s, idx) => (idx === slideIdx ? { ...s, speakerNotes: nextNotes } : s));
    onUpdatePayload({ ...payload, slides: nextSlides, activeSlideIndex: slideIdx });
  };

  const remainingSec = targetMinutes * 60 - elapsedSeconds;
  const isOvertime = remainingSec < 0;
  const isWarning = !isOvertime && remainingSec <= 120;
  const fmtClock = (totalSec: number) => {
    const abs = Math.abs(totalSec);
    const m = Math.floor(abs / 60);
    const s = abs % 60;
    return `${totalSec < 0 ? '-' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-[125] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4">
      <div className="w-full max-w-6xl h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar */}
        <div className="px-5 py-3 bg-gradient-to-r from-indigo-700 via-violet-700 to-fuchsia-700 text-white flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {activeTab === 'diagrams' ? <GitBranch className="w-5 h-5" /> : <MonitorPlay className="w-5 h-5" />}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isVi
                  ? 'VinaSlide Studio: Sơ đồ Doanh nghiệp & Màn hình Diễn giả 2 Màn hình'
                  : 'VinaSlide Studio: Business Diagrams & Dual Presenter Console'}
              </h2>
              <p className="text-[11.5px] text-indigo-100 truncate">
                {isVi
                  ? 'Phễu chuyển đổi, OrgChart, SWOT, Roadmap, Lưu đồ SVG & Bảng điều khiển diễn giả có đồng hồ đếm ngược'
                  : 'Editable SVG Business Diagrams & Speaker Notes Presenter Console with countdown timer'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center bg-black/25 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setActiveTab('diagrams')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  activeTab === 'diagrams' ? 'bg-white text-indigo-800 shadow-xs' : 'text-indigo-100 hover:text-white'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>{isVi ? 'Sơ đồ & Lưu đồ' : 'Business Diagrams'}</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('presenter')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                  activeTab === 'presenter' ? 'bg-white text-indigo-800 shadow-xs' : 'text-indigo-100 hover:text-white'
                }`}
              >
                <MonitorPlay className="w-3.5 h-3.5" />
                <span>{isVi ? 'Màn hình Diễn giả' : 'Presenter Console'}</span>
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

        {/* Content */}
        {activeTab === 'diagrams' ? (
          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
            {/* Left Controls */}
            <div className="lg:col-span-5 border-r border-slate-200 dark:border-slate-800 overflow-y-auto p-4 space-y-4 bg-slate-50/70 dark:bg-slate-900">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  {isVi ? '1. Chọn loại sơ đồ thông minh' : '1. Choose Diagram Type'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2">
                  {(Object.keys(PRESET_DIAGRAMS) as DiagramKind[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleSelectKind(k)}
                      className={`px-3 py-2 rounded-xl border text-left text-xs font-bold transition-all ${
                        diagramKind === k
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      {PRESET_DIAGRAMS[k].name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {isVi ? '2. Tiêu đề & Nền sơ đồ' : '2. Title & Surface'}
                  </label>
                  <button
                    type="button"
                    onClick={() => setDiagramDark((v) => !v)}
                    className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                  >
                    {diagramDark ? 'Nền tối (Dark)' : 'Nền sáng (Light)'}
                  </button>
                </div>
                <input
                  type="text"
                  value={diagramTitle}
                  onChange={(e) => setDiagramTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-900 dark:text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {isVi ? '3. Chỉnh nội dung từng khối (cập nhật tức thì)' : '3. Edit Nodes'}
                </div>
                <div className="space-y-2">
                  {diagramItems.map((it, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 space-y-1.5"
                    >
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={it.label}
                          onChange={(e) => {
                            const next = [...diagramItems];
                            next[idx] = { ...next[idx], label: e.target.value };
                            setDiagramItems(next);
                          }}
                          className="flex-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold text-slate-900 dark:text-white"
                          placeholder="Tiêu đề khối"
                        />
                        <input
                          type="text"
                          value={it.metric || ''}
                          onChange={(e) => {
                            const next = [...diagramItems];
                            next[idx] = { ...next[idx], metric: e.target.value };
                            setDiagramItems(next);
                          }}
                          className="w-28 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-indigo-700 dark:text-indigo-300 font-semibold"
                          placeholder="Chỉ số / Mốc"
                        />
                      </div>
                      <input
                        type="text"
                        value={it.sub}
                        onChange={(e) => {
                          const next = [...diagramItems];
                          next[idx] = { ...next[idx], sub: e.target.value };
                          setDiagramItems(next);
                        }}
                        className="w-full px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11.5px] text-slate-600 dark:text-slate-300"
                        placeholder="Mô tả ngắn..."
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Live Preview */}
            <div className="lg:col-span-7 flex flex-col justify-between p-5 bg-slate-100 dark:bg-slate-950 overflow-y-auto">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-indigo-500" />
                    <span>{isVi ? 'Xem trước Vector SVG sắc nét (4K)' : 'Live Crisp SVG Preview'}</span>
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {isVi ? 'Tự động khớp màu chủ đạo của bộ Slide' : 'Auto-synced with slide accent color'}
                  </span>
                </div>
                <div className="rounded-2xl overflow-hidden shadow-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2">
                  <img
                    src={svgToDataUri(diagramSvg)}
                    alt={diagramTitle}
                    className="w-full h-auto rounded-xl"
                  />
                </div>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={handleInsertOnCurrentSlide}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 border border-indigo-300 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 text-xs font-bold shadow-xs"
                >
                  <Layers className="w-4 h-4" />
                  <span>{isVi ? 'Chèn vào Slide hiện tại' : 'Insert into Current Slide'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleInsertAsNewSlide}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-xs font-bold shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>{isVi ? 'Tạo Slide mới có Hiệu ứng' : 'Create Animated Slide'}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ================= DUAL-SCREEN PRESENTER CONSOLE ================= */
          <div className="flex-1 bg-slate-950 text-white flex flex-col min-h-0 overflow-hidden">
            {/* Presenter Telemetry Strip */}
            <div className="px-5 py-2.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-300 tabular-nums">
                  Slide {slideIdx + 1} / {slides.length}
                </span>
                <div className="h-4 w-px bg-slate-700" />
                <div className="flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-indigo-400" />
                  <span
                    className={`font-mono text-base font-extrabold tabular-nums px-2 py-0.5 rounded-md ${
                      isOvertime
                        ? 'bg-rose-600/30 text-rose-300 animate-pulse'
                        : isWarning
                          ? 'bg-amber-500/25 text-amber-300'
                          : 'bg-slate-800 text-emerald-300'
                    }`}
                  >
                    {fmtClock(remainingSec)}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    ({isVi ? 'Đã nói' : 'Elapsed'}: {fmtClock(elapsedSeconds)})
                  </span>
                </div>
                <select
                  value={targetMinutes}
                  onChange={(e) => setTargetMinutes(Number(e.target.value))}
                  className="px-2 py-1 rounded-md bg-slate-800 border border-slate-700 text-xs text-slate-200 font-semibold"
                >
                  {[3, 5, 10, 15, 20, 30, 45].map((m) => (
                    <option key={m} value={m}>
                      {m} {isVi ? 'phút' : 'min'}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setTimerRunning((v) => !v)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold"
                >
                  {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{timerRunning ? (isVi ? 'Tạm dừng' : 'Pause') : isVi ? 'Bắt đầu đếm' : 'Start'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTimerRunning(false);
                    setElapsedSeconds(0);
                  }}
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  title="Reset timer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBroadcastActive((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                    broadcastActive
                      ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                      : 'bg-slate-800 border-slate-700 text-slate-400'
                  }`}
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>{broadcastActive ? 'Đồng bộ Màn hình 2: BẬT' : 'Đồng bộ: TẮT'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBlankScreen((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    blankScreen
                      ? 'bg-rose-600 border-rose-500 text-white'
                      : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <EyeOff className="w-3.5 h-3.5" />
                  <span>{isVi ? 'Che đen (B)' : 'Blank (B)'}</span>
                </button>
              </div>
            </div>

            {/* Main 2-Zone Console */}
            <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 min-h-0 overflow-y-auto">
              {/* Left: Current Slide + Nav */}
              <div className="lg:col-span-7 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-slate-400 font-bold uppercase tracking-wider">
                    <span>{isVi ? 'Đang trình chiếu trên màn hình lớn' : 'Live Audience Slide'}</span>
                    <span className="text-indigo-400 truncate max-w-[260px]">
                      {currentSlide?.title || `Slide ${slideIdx + 1}`}
                    </span>
                  </div>
                  <MiniSlidePreview slide={currentSlide} blanked={blankScreen} />
                </div>

                {/* Big Presenter Nav Controls */}
                <div className="flex items-center justify-between gap-3 bg-slate-900 rounded-xl p-3 border border-slate-800">
                  <button
                    type="button"
                    disabled={slideIdx <= 0}
                    onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-bold"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>{isVi ? 'Slide trước (←)' : 'Previous'}</span>
                  </button>

                  <div className="flex items-center gap-1 overflow-x-auto max-w-[260px] py-1">
                    {slides.map((s, i) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSlideIdx(i)}
                        className={`w-7 h-7 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                          i === slideIdx
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {i + 1}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    disabled={slideIdx >= slides.length - 1}
                    onClick={() => setSlideIdx((i) => Math.min(slides.length - 1, i + 1))}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-xs font-bold"
                  >
                    <span>{isVi ? 'Slide kế tiếp (→)' : 'Next'}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Right: Next Slide + Giant Speaker Notes */}
              <div className="lg:col-span-5 flex flex-col gap-3 min-h-0">
                <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 space-y-2 shrink-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
                    <span>{isVi ? 'Slide tiếp theo (Xem trước)' : 'Up Next'}</span>
                    <span className="text-slate-300 truncate max-w-[180px]">
                      {nextSlide ? nextSlide.title || `Slide ${slideIdx + 2}` : isVi ? 'Trang cuối' : 'End'}
                    </span>
                  </div>
                  <div className="max-w-[280px] mx-auto">
                    <MiniSlidePreview slide={nextSlide} />
                  </div>
                </div>

                <div className="flex-1 bg-slate-900 rounded-xl p-3.5 border border-slate-800 flex flex-col min-h-[200px]">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Type className="w-4 h-4" />
                      <span>{isVi ? 'Ghi chú Diễn giả (Speaker Notes)' : 'Speaker Notes'}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setNotesFontSize((s) => Math.max(13, s - 2))}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => setNotesFontSize((s) => Math.min(32, s + 2))}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200"
                      >
                        A+
                      </button>
                    </div>
                  </div>
                  <textarea
                    value={currentSlide?.speakerNotes || ''}
                    onChange={(e) => handleUpdateNotes(e.target.value)}
                    placeholder={
                      isVi
                        ? 'Nhập lời dẫn, số liệu nhắc nhớ hoặc câu chuyển ý cho slide này... (Tự động lưu vào bộ Slide)'
                        : 'Type your speaking cues and key talking points here... (Auto-saved to slide)'
                    }
                    style={{ fontSize: `${notesFontSize}px`, lineHeight: 1.55 }}
                    className="flex-1 w-full bg-slate-950/70 border border-slate-800 rounded-xl p-3 text-slate-100 placeholder:text-slate-600 resize-none focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
