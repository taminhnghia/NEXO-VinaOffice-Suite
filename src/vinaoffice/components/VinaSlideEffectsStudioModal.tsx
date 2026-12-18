import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Layers,
  LayoutTemplate,
  Play,
  Plus,
  Shapes,
  Sparkles,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import type {
  AppLanguage,
  PptPayload,
  SlideAnimationEffect,
  SlideBgPattern,
  SlideElement,
  SlideEmphasisEffect,
  SlideImageFilter,
  SlideItem,
  SlideShapeKind,
  SlideTransition,
} from '../types';

export const SLIDE_TRANSITION_CATALOG: {
  id: SlideTransition;
  vi: string;
  en: string;
  group: 'smooth' | '3d' | 'cinema';
}[] = [
  { id: 'morph', vi: 'Morph Pro', en: 'Morph Pro', group: 'smooth' },
  { id: 'fade', vi: 'Mờ dần', en: 'Fade', group: 'smooth' },
  { id: 'slide', vi: 'Trượt ngang', en: 'Slide Left', group: 'smooth' },
  { id: 'slide_up', vi: 'Trượt lên', en: 'Slide Up', group: 'smooth' },
  { id: 'zoom', vi: 'Phóng to', en: 'Zoom', group: 'smooth' },
  { id: 'blur_in', vi: 'Làm mờ mượt', en: 'Blur In', group: 'smooth' },
  { id: 'cube', vi: 'Xoay 3D Cube', en: '3D Cube', group: '3d' },
  { id: 'flip_x', vi: 'Lật 3D ngang', en: '3D Flip X', group: '3d' },
  { id: 'flip_y', vi: 'Lật 3D dọc', en: '3D Flip Y', group: '3d' },
  { id: 'curtain', vi: 'Mở màn sân khấu', en: 'Curtain', group: 'cinema' },
  { id: 'iris', vi: 'Mở ống kính tròn', en: 'Iris Circle', group: 'cinema' },
  { id: 'wipe_right', vi: 'Quét rèm phải', en: 'Wipe Right', group: 'cinema' },
  { id: 'swirl', vi: 'Xoáy điện ảnh', en: 'Cinema Swirl', group: 'cinema' },
  { id: 'drop', vi: 'Rơi trọng lực', en: 'Gravity Drop', group: 'cinema' },
  { id: 'shutter', vi: 'Cửa chớp', en: 'Shutter', group: 'cinema' },
  { id: 'none', vi: 'Không', en: 'None', group: 'smooth' },
];

export const SLIDE_ANIMATION_CATALOG: {
  id: SlideAnimationEffect;
  vi: string;
  en: string;
}[] = [
  { id: 'none', vi: 'Không', en: 'None' },
  { id: 'fade', vi: 'Hiện dần', en: 'Fade' },
  { id: 'fly_up', vi: 'Bay lên', en: 'Fly Up' },
  { id: 'fly_down', vi: 'Thả xuống', en: 'Fly Down' },
  { id: 'fly_left', vi: 'Từ trái', en: 'From Left' },
  { id: 'fly_right', vi: 'Từ phải', en: 'From Right' },
  { id: 'zoom', vi: 'Phóng to', en: 'Zoom' },
  { id: 'pop', vi: 'Bật nảy Pop', en: 'Pop Bounce' },
  { id: 'blur_reveal', vi: 'Sáng nét dần', en: 'Blur Reveal' },
  { id: 'bounce_in', vi: 'Nảy lò xo', en: 'Spring Bounce' },
  { id: 'flip_in', vi: 'Lật thẻ 3D', en: '3D Flip In' },
  { id: 'rotate_in', vi: 'Xoay vào', en: 'Rotate In' },
  { id: 'wipe_reveal', vi: 'Quét lộ chữ', en: 'Wipe Reveal' },
  { id: 'elastic_scale', vi: 'Đàn hồi', en: 'Elastic Scale' },
  { id: 'rise_tilt', vi: 'Nâng Keynote', en: 'Keynote Rise' },
  { id: 'drop_stamp', vi: 'Đóng dấu mạnh', en: 'Stamp Drop' },
];

export const SLIDE_EMPHASIS_CATALOG: {
  id: SlideEmphasisEffect;
  vi: string;
  en: string;
}[] = [
  { id: 'none', vi: 'Tắt lặp', en: 'None' },
  { id: 'pulse', vi: 'Nhịp nhấn', en: 'Pulse' },
  { id: 'float', vi: 'Lơ lửng', en: 'Float' },
  { id: 'glow', vi: 'Phát sáng', en: 'Glow' },
  { id: 'shimmer', vi: 'Ánh sáng nhẹ', en: 'Shimmer' },
  { id: 'wiggle', vi: 'Rung chú ý', en: 'Attention Wiggle' },
];

export const SLIDE_SHAPE_CATALOG: {
  kind: SlideShapeKind;
  vi: string;
  en: string;
  defaultW: number;
  defaultH: number;
  defaultText: string;
}[] = [
  { kind: 'rounded', vi: 'Thẻ bo góc', en: 'Rounded Card', defaultW: 26, defaultH: 20, defaultText: 'Nội dung nổi bật' },
  { kind: 'rect', vi: 'Hình chữ nhật', en: 'Rectangle', defaultW: 26, defaultH: 18, defaultText: '' },
  { kind: 'circle', vi: 'Hình tròn', en: 'Circle', defaultW: 16, defaultH: 28, defaultText: '01' },
  { kind: 'pill', vi: 'Nhãn con nhộng', en: 'Capsule Pill', defaultW: 22, defaultH: 10, defaultText: 'MỤC TIÊU 2026' },
  { kind: 'arrow_right', vi: 'Mũi tên phải', en: 'Right Arrow', defaultW: 22, defaultH: 14, defaultText: 'Bước tiếp' },
  { kind: 'chevron', vi: 'Quy trình Chevron', en: 'Process Chevron', defaultW: 24, defaultH: 16, defaultText: 'Giai đoạn 1' },
  { kind: 'diamond', vi: 'Hình thoi', en: 'Diamond', defaultW: 18, defaultH: 30, defaultText: 'Quyết định' },
  { kind: 'triangle', vi: 'Tam giác', en: 'Triangle', defaultW: 18, defaultH: 26, defaultText: '' },
  { kind: 'hexagon', vi: 'Lục giác', en: 'Hexagon', defaultW: 18, defaultH: 28, defaultText: 'Core' },
  { kind: 'star', vi: 'Ngôi sao', en: 'Star Badge', defaultW: 16, defaultH: 28, defaultText: 'Top' },
  { kind: 'callout', vi: 'Khung hội thoại', en: 'Speech Callout', defaultW: 32, defaultH: 22, defaultText: 'Ghi chú quan trọng cho khán giả' },
  { kind: 'divider', vi: 'Đường kẻ nhấn', en: 'Accent Divider', defaultW: 36, defaultH: 3, defaultText: '' },
];

export const ELEMENT_GRADIENTS: { id: string; label: string; value: string }[] = [
  { id: 'none', label: 'Màu đơn sắc', value: '' },
  { id: 'navy_blue', label: 'Navy Hiện đại', value: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)' },
  { id: 'sunset_orange', label: 'Cam Hoàng Hôn', value: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)' },
  { id: 'emerald_teal', label: 'Xanh Ngọc', value: 'linear-gradient(135deg, #047857 0%, #14b8a6 100%)' },
  { id: 'royal_indigo', label: 'Tím Indigo', value: 'linear-gradient(135deg, #4338ca 0%, #7c3aed 100%)' },
  { id: 'rose_crimson', label: 'Đỏ San Hô', value: 'linear-gradient(135deg, #be123c 0%, #f43f5e 100%)' },
  { id: 'cyan_deep', label: 'Xanh Công Nghệ', value: 'linear-gradient(135deg, #0e7490 0%, #0284c7 100%)' },
  { id: 'obsidian_dark', label: 'Đen Sang Trọng', value: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)' },
];

export const SLIDE_BG_PATTERNS: { id: SlideBgPattern; vi: string; en: string }[] = [
  { id: 'none', vi: 'Trơn sạch', en: 'Clean' },
  { id: 'dots', vi: 'Lưới chấm', en: 'Dot Matrix' },
  { id: 'grid', vi: 'Ô kỹ thuật', en: 'Tech Grid' },
  { id: 'diagonal', vi: 'Sọc chéo', en: 'Diagonal' },
  { id: 'spotlight', vi: 'Quầng sáng', en: 'Spotlight' },
  { id: 'mesh', vi: 'Ánh màu nhẹ', en: 'Soft Mesh' },
];

export const IMAGE_FILTER_CATALOG: { id: SlideImageFilter; vi: string; en: string }[] = [
  { id: 'none', vi: 'Gốc', en: 'Original' },
  { id: 'vivid', vi: 'Rực rỡ', en: 'Vivid' },
  { id: 'cinematic', vi: 'Điện ảnh', en: 'Cinematic' },
  { id: 'warm', vi: 'Ấm Vintage', en: 'Warm' },
  { id: 'grayscale', vi: 'Đen trắng', en: 'B&W' },
  { id: 'circle_frame', vi: 'Khung tròn', en: 'Circle Crop' },
];

export function getShapeGeometryStyle(
  shapeKind: SlideShapeKind | undefined,
  borderRadius?: number
): React.CSSProperties {
  switch (shapeKind) {
    case 'circle':
      return { borderRadius: '9999px' };
    case 'pill':
      return { borderRadius: '9999px' };
    case 'rect':
      return { borderRadius: '0px' };
    case 'diamond':
      return { clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)' };
    case 'triangle':
      return { clipPath: 'polygon(50% 4%, 100% 96%, 0% 96%)' };
    case 'arrow_right':
      return { clipPath: 'polygon(0% 24%, 66% 24%, 66% 4%, 100% 50%, 66% 96%, 66% 76%, 0% 76%)' };
    case 'chevron':
      return { clipPath: 'polygon(0% 0%, 82% 0%, 100% 50%, 82% 100%, 0% 100%, 14% 50%)' };
    case 'hexagon':
      return { clipPath: 'polygon(25% 4%, 75% 4%, 100% 50%, 75% 96%, 25% 96%, 0% 50%)' };
    case 'star':
      return {
        clipPath:
          'polygon(50% 0%, 62% 35%, 98% 35%, 69% 57%, 80% 94%, 50% 72%, 20% 94%, 31% 57%, 2% 35%, 38% 35%)',
      };
    case 'callout':
      return { borderRadius: `${borderRadius ?? 14}px ${borderRadius ?? 14}px ${borderRadius ?? 14}px 2px` };
    case 'divider':
      return { borderRadius: '9999px' };
    default:
      return { borderRadius: `${borderRadius ?? 10}px` };
  }
}

export function getImageFilterStyle(
  filter: SlideImageFilter | undefined,
  borderRadius?: number
): React.CSSProperties {
  switch (filter) {
    case 'grayscale':
      return { filter: 'grayscale(100%) contrast(1.08)', borderRadius: `${borderRadius ?? 10}px` };
    case 'warm':
      return { filter: 'sepia(32%) saturate(1.2) brightness(1.03)', borderRadius: `${borderRadius ?? 10}px` };
    case 'vivid':
      return { filter: 'saturate(1.38) contrast(1.08)', borderRadius: `${borderRadius ?? 10}px` };
    case 'cinematic':
      return { filter: 'contrast(1.18) saturate(0.88) brightness(0.96)', borderRadius: `${borderRadius ?? 10}px` };
    case 'circle_frame':
      return { borderRadius: '9999px' };
    default:
      return { borderRadius: `${borderRadius ?? 10}px` };
  }
}

export function getBgPatternOverlayStyle(
  pattern: SlideBgPattern | undefined,
  isDarkSlide: boolean,
  accent: string
): React.CSSProperties | null {
  if (!pattern || pattern === 'none') return null;
  const lineColor = isDarkSlide ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.065)';
  const dotColor = isDarkSlide ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.12)';
  if (pattern === 'dots') {
    return {
      backgroundImage: `radial-gradient(${dotColor} 1.25px, transparent 1.25px)`,
      backgroundSize: '20px 20px',
    };
  }
  if (pattern === 'grid') {
    return {
      backgroundImage: `linear-gradient(to right, ${lineColor} 1px, transparent 1px), linear-gradient(to bottom, ${lineColor} 1px, transparent 1px)`,
      backgroundSize: '28px 28px',
    };
  }
  if (pattern === 'diagonal') {
    return {
      backgroundImage: `repeating-linear-gradient(135deg, ${lineColor} 0px, ${lineColor} 1px, transparent 1px, transparent 14px)`,
    };
  }
  if (pattern === 'spotlight') {
    return {
      backgroundImage: `radial-gradient(circle at 82% 18%, ${accent}33 0%, transparent 48%), radial-gradient(circle at 12% 88%, ${accent}22 0%, transparent 44%)`,
    };
  }
  if (pattern === 'mesh') {
    return {
      backgroundImage: `radial-gradient(at 15% 15%, ${accent}2b 0px, transparent 45%), radial-gradient(at 88% 82%, #0ea5e926 0px, transparent 50%)`,
    };
  }
  return null;
}

interface MotionPreset {
  id: string;
  vi: string;
  en: string;
  descVi: string;
  descEn: string;
  transition: SlideTransition;
  transitionDurationMs: number;
  headingEffect: SlideAnimationEffect;
  bodyEffect: SlideAnimationEffect;
  kpiEffect: SlideAnimationEffect;
  kpiEmphasis: SlideEmphasisEffect;
  mediaEffect: SlideAnimationEffect;
}

const MOTION_PRESETS: MotionPreset[] = [
  {
    id: 'keynote_smooth',
    vi: 'Keynote Mượt Mà',
    en: 'Keynote Smooth',
    descVi: 'Morph Pro + Nâng nghiêng Keynote + Làm nét mượt, chuẩn Apple Keynote',
    descEn: 'Morph Pro + Keynote Rise + Blur Reveal for crisp executive decks',
    transition: 'morph',
    transitionDurationMs: 560,
    headingEffect: 'blur_reveal',
    bodyEffect: 'rise_tilt',
    kpiEffect: 'pop',
    kpiEmphasis: 'none',
    mediaEffect: 'zoom',
  },
  {
    id: 'pitch_dynamic',
    vi: 'Pitch Năng Động',
    en: 'Dynamic Pitch',
    descVi: 'Xoay 3D Cube + Bật nảy đàn hồi + Nhịp nhấn KPI thu hút nhà đầu tư',
    descEn: '3D Cube + Elastic Scale + KPI Pulse built for investor pitches',
    transition: 'cube',
    transitionDurationMs: 560,
    headingEffect: 'wipe_reveal',
    bodyEffect: 'fly_left',
    kpiEffect: 'elastic_scale',
    kpiEmphasis: 'pulse',
    mediaEffect: 'bounce_in',
  },
  {
    id: 'cinema_3d',
    vi: 'Điện Ảnh 3D Sân Khấu',
    en: '3D Cinema Stage',
    descVi: 'Mở màn Curtain + Lật thẻ 3D + Lơ lửng nhẹ, gây ấn tượng hội trường lớn',
    descEn: 'Stage Curtain + 3D Card Flip + Soft Float for auditorium keynotes',
    transition: 'curtain',
    transitionDurationMs: 680,
    headingEffect: 'drop_stamp',
    bodyEffect: 'flip_in',
    kpiEffect: 'flip_in',
    kpiEmphasis: 'float',
    mediaEffect: 'rotate_in',
  },
  {
    id: 'executive_clean',
    vi: 'Doanh Nghiệp Tối Giản',
    en: 'Executive Clean',
    descVi: 'Mờ dần tinh tế + Bay lên nhẹ nhàng, phù hợp báo cáo Ban Giám Đốc',
    descEn: 'Subtle Fade + Gentle Fly Up tailored for boardroom reports',
    transition: 'fade',
    transitionDurationMs: 420,
    headingEffect: 'fade',
    bodyEffect: 'fly_up',
    kpiEffect: 'fly_up',
    kpiEmphasis: 'none',
    mediaEffect: 'fade',
  },
];

interface ProBlueprintDef {
  id: string;
  titleVi: string;
  titleEn: string;
  descVi: string;
  badge: string;
  build: (accent: string, isDark: boolean) => SlideItem;
}

function makeUid(prefix: string) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

const PRO_BLUEPRINTS: ProBlueprintDef[] = [
  {
    id: 'keynote_cover',
    titleVi: 'Trang Bìa Keynote 3D',
    titleEn: 'Keynote Cover',
    descVi: 'Bìa mở đầu sang trọng với nhãn chuyên mục, tiêu đề lớn và đường nhấn',
    badge: 'Bìa mở đầu',
    build: (accent) => ({
      id: makeUid('sl'),
      title: 'Bìa Keynote 3D',
      layout: 'title',
      bgGradient: 'linear-gradient(135deg, #0b132b 0%, #172554 55%, #0f172a 100%)',
      bgPattern: 'spotlight',
      transitionOverride: 'iris',
      speakerNotes: 'Chào mừng quý đại biểu đến với buổi trình bày hôm nay.',
      elements: [
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'pill',
          x: 8,
          y: 16,
          w: 24,
          h: 8,
          content: 'CHIẾN LƯỢC 2026',
          bg: accent,
          color: '#ffffff',
          fontSize: 12,
          bold: true,
          animation: { effect: 'wipe_reveal', order: 1, durationMs: 480 },
        },
        {
          id: makeUid('el'),
          type: 'heading',
          x: 8,
          y: 28,
          w: 84,
          h: 26,
          content: 'Tăng Tốc Chuyển Đổi Số & Tăng Trưởng Bền Vững',
          fontSize: 40,
          bold: true,
          color: '#ffffff',
          animation: { effect: 'rise_tilt', order: 2, durationMs: 580 },
        },
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'divider',
          x: 8,
          y: 57,
          w: 18,
          h: 1.5,
          content: '',
          bg: '#f59e0b',
          animation: { effect: 'wipe_reveal', order: 3, durationMs: 420 },
        },
        {
          id: makeUid('el'),
          type: 'text',
          x: 8,
          y: 63,
          w: 76,
          h: 14,
          content: 'Báo cáo điều hành Ban Giám Đốc · Q4/2026 · Trình bày bởi Ban Chiến Lược',
          fontSize: 16,
          color: '#cbd5e1',
          animation: { effect: 'fade', order: 4, durationMs: 480 },
        },
      ],
    }),
  },
  {
    id: 'chevron_roadmap',
    titleVi: 'Lộ Trình 4 Bước Chevron',
    titleEn: '4-Step Chevron Roadmap',
    descVi: 'Chuỗi 4 mũi tên quy trình ngang kèm mô tả và hiệu ứng xuất hiện tuần tự',
    badge: 'Quy trình',
    build: () => ({
      id: makeUid('sl'),
      title: 'Lộ trình 4 Giai đoạn',
      layout: 'blank',
      bgPattern: 'dots',
      transitionOverride: 'slide',
      speakerNotes: 'Đi qua từng giai đoạn từ khảo sát đến mở rộng quy mô.',
      elements: [
        {
          id: makeUid('el'),
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 12,
          content: 'Lộ Trình Thực Thi 4 Giai Đoạn Trọng Tâm',
          fontSize: 28,
          bold: true,
          animation: { effect: 'blur_reveal', order: 1 },
        },
        ...[
          { n: '01 · Khảo sát', desc: 'Đánh giá hiện trạng & xác định điểm nghẽn vận hành', grad: 'linear-gradient(135deg,#1e3a8a,#2563eb)', x: 5 },
          { n: '02 · Thiết kế', desc: 'Chuẩn hóa quy trình, biểu mẫu & KPI đo lường', grad: 'linear-gradient(135deg,#047857,#14b8a6)', x: 28 },
          { n: '03 · Triển khai', desc: 'Áp dụng thí điểm nhóm nòng cốt & đào tạo', grad: 'linear-gradient(135deg,#ea580c,#f59e0b)', x: 51 },
          { n: '04 · Mở rộng', desc: 'Nhân rộng toàn doanh nghiệp & tối ưu tự động', grad: 'linear-gradient(135deg,#4338ca,#7c3aed)', x: 74 },
        ].flatMap((step, i): SlideElement[] => [
          {
            id: makeUid('el'),
            type: 'shape',
            shapeKind: 'chevron',
            x: step.x,
            y: 28,
            w: 22,
            h: 16,
            content: step.n,
            bgGradient: step.grad,
            color: '#ffffff',
            fontSize: 15,
            bold: true,
            shadow: true,
            animation: { effect: 'fly_left', order: i + 2, durationMs: 480 },
          },
          {
            id: makeUid('el'),
            type: 'text',
            x: step.x + 1,
            y: 49,
            w: 20,
            h: 30,
            content: step.desc,
            fontSize: 14,
            animation: { effect: 'fly_up', order: i + 2, durationMs: 520 },
          },
        ]),
      ],
    }),
  },
  {
    id: 'swot_matrix',
    titleVi: 'Ma Trận SWOT 2×2',
    titleEn: 'SWOT 2x2 Matrix',
    descVi: 'Phân tích Điểm mạnh, Điểm yếu, Cơ hội và Thách thức dạng 4 thẻ trực quan',
    badge: 'Phân tích',
    build: () => ({
      id: makeUid('sl'),
      title: 'Phân tích SWOT',
      layout: 'blank',
      bgPattern: 'grid',
      transitionOverride: 'morph',
      speakerNotes: 'Tổng hợp 4 yếu tố nội tại và thị trường bên ngoài.',
      elements: [
        {
          id: makeUid('el'),
          type: 'heading',
          x: 6,
          y: 6,
          w: 88,
          h: 11,
          content: 'Phân Tích Chiến Lược SWOT',
          fontSize: 28,
          bold: true,
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 6,
          y: 21,
          w: 42,
          h: 34,
          content: 'S · Điểm mạnh',
          subContent: '• Đội ngũ giàu kinh nghiệm triển khai\n• Sản phẩm nội địa hóa tối ưu chi phí',
          bgGradient: 'linear-gradient(135deg,#047857,#059669)',
          color: '#ffffff',
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'flip_in', order: 2 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 52,
          y: 21,
          w: 42,
          h: 34,
          content: 'W · Điểm yếu',
          subContent: '• Độ phủ nhận diện thương hiệu miền Bắc còn thấp\n• Nguồn lực CSKH cao điểm còn hạn chế',
          bgGradient: 'linear-gradient(135deg,#b45309,#d97706)',
          color: '#ffffff',
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'flip_in', order: 3 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 6,
          y: 59,
          w: 42,
          h: 34,
          content: 'O · Cơ hội',
          subContent: '• Xu hướng chuyển đổi số SME tăng 42%/năm\n• Hợp tác đại lý & đối tác phân phối khu vực',
          bgGradient: 'linear-gradient(135deg,#1d4ed8,#2563eb)',
          color: '#ffffff',
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'flip_in', order: 4 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 52,
          y: 59,
          w: 42,
          h: 34,
          content: 'T · Thách thức',
          subContent: '• Cạnh tranh giá từ các nền tảng nước ngoài\n• Yêu cầu bảo mật dữ liệu ngày càng khắt khe',
          bgGradient: 'linear-gradient(135deg,#be123c,#e11d48)',
          color: '#ffffff',
          borderRadius: 14,
          shadow: true,
          animation: { effect: 'flip_in', order: 5 },
        },
      ],
    }),
  },
  {
    id: 'kpi_progress_dashboard',
    titleVi: 'KPI & Thanh Tiến Độ Mục Tiêu',
    titleEn: 'KPI & Goal Progress',
    descVi: 'Kết hợp 2 thẻ KPI lớn + 3 thanh tiến độ mục tiêu trực quan dạng Dashboard',
    badge: 'Báo cáo số',
    build: () => ({
      id: makeUid('sl'),
      title: 'Tiến độ Mục tiêu KPI',
      layout: 'kpi',
      bgPattern: 'mesh',
      transitionOverride: 'zoom',
      speakerNotes: 'Cập nhật tiến độ thực tế so với kế hoạch quý.',
      elements: [
        {
          id: makeUid('el'),
          type: 'heading',
          x: 6,
          y: 7,
          w: 88,
          h: 12,
          content: 'Kết Quả Kinh Doanh & Tiến Độ Mục Tiêu Q4',
          fontSize: 28,
          bold: true,
          animation: { effect: 'blur_reveal', order: 1 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 6,
          y: 23,
          w: 36,
          h: 30,
          content: '18.6 Tỷ',
          subContent: 'Doanh thu lũy kế (+44% so với cùng kỳ)',
          bgGradient: 'linear-gradient(135deg,#1e3a8a,#2563eb)',
          color: '#ffffff',
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'elastic_scale', order: 2, emphasis: 'pulse' },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 6,
          y: 57,
          w: 36,
          h: 30,
          content: '96.4%',
          subContent: 'Tỷ lệ khách hàng hài lòng & gia hạn',
          bgGradient: 'linear-gradient(135deg,#047857,#14b8a6)',
          color: '#ffffff',
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'elastic_scale', order: 3 },
        },
        {
          id: makeUid('el'),
          type: 'progress',
          x: 47,
          y: 25,
          w: 47,
          h: 16,
          content: 'Hoàn thành kế hoạch doanh thu năm',
          progressValue: 88,
          bg: '#2563eb',
          animation: { effect: 'wipe_reveal', order: 4 },
        },
        {
          id: makeUid('el'),
          type: 'progress',
          x: 47,
          y: 46,
          w: 47,
          h: 16,
          content: 'Tỷ lệ triển khai chuyển đổi số nội bộ',
          progressValue: 76,
          bg: '#059669',
          animation: { effect: 'wipe_reveal', order: 5 },
        },
        {
          id: makeUid('el'),
          type: 'progress',
          x: 47,
          y: 67,
          w: 47,
          h: 16,
          content: 'Mở rộng đối tác đại lý toàn quốc',
          progressValue: 92,
          bg: '#ea580c',
          animation: { effect: 'wipe_reveal', order: 6 },
        },
      ],
    }),
  },
  {
    id: 'before_after_compare',
    titleVi: 'So Sánh Trước & Sau',
    titleEn: 'Before vs After',
    descVi: 'Đối chiếu rõ ràng hiện trạng cũ và hiệu quả sau khi áp dụng giải pháp',
    badge: 'So sánh',
    build: () => ({
      id: makeUid('sl'),
      title: 'So sánh Trước & Sau',
      layout: 'two-column',
      bgPattern: 'dots',
      transitionOverride: 'curtain',
      speakerNotes: 'Nhấn mạnh sự khác biệt về thời gian xử lý và độ chính xác.',
      elements: [
        {
          id: makeUid('el'),
          type: 'heading',
          x: 6,
          y: 7,
          w: 88,
          h: 11,
          content: 'Hiệu Quả Thay Đổi Trước & Sau Triển Khai',
          fontSize: 28,
          bold: true,
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'pill',
          x: 6,
          y: 22,
          w: 22,
          h: 8,
          content: 'TRƯỚC ĐÂY',
          bg: '#64748b',
          color: '#ffffff',
          fontSize: 12,
          bold: true,
          animation: { effect: 'fly_left', order: 2 },
        },
        {
          id: makeUid('el'),
          type: 'bullets',
          x: 6,
          y: 34,
          w: 39,
          h: 52,
          content: 'Xử lý báo cáo thủ công mất 4–6 giờ mỗi tuần\nDữ liệu phân mảnh trên nhiều file rời rạc\nKhó kiểm soát phiên bản khi nhiều người sửa\nPhản hồi khách hàng chậm vào giờ cao điểm',
          fontSize: 16,
          animation: { effect: 'fly_left', order: 2 },
        },
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'arrow_right',
          x: 46,
          y: 48,
          w: 8,
          h: 12,
          content: '',
          bg: '#ea580c',
          animation: { effect: 'pop', order: 3, emphasis: 'pulse' },
        },
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'pill',
          x: 56,
          y: 22,
          w: 24,
          h: 8,
          content: 'SAU TRIỂN KHAI',
          bgGradient: 'linear-gradient(135deg,#047857,#14b8a6)',
          color: '#ffffff',
          fontSize: 12,
          bold: true,
          animation: { effect: 'fly_right', order: 4 },
        },
        {
          id: makeUid('el'),
          type: 'bullets',
          x: 56,
          y: 34,
          w: 39,
          h: 52,
          content: 'Tự động tổng hợp báo cáo chỉ trong 5 phút\nĐồng bộ 1 nguồn dữ liệu duy nhất toàn công ty\nTheo dõi lịch sử & phê duyệt minh bạch 100%\nTăng 2.4x tốc độ chốt đơn và chăm sóc khách hàng',
          fontSize: 16,
          animation: { effect: 'fly_right', order: 4 },
        },
      ],
    }),
  },
  {
    id: 'pricing_3_tiers',
    titleVi: 'Bảng Gói Dịch Vụ 3 Cấp',
    titleEn: '3-Tier Pricing',
    descVi: '3 thẻ gói Cơ bản, Chuyên nghiệp (nổi bật) và Doanh nghiệp kèm hiệu ứng bậc thang',
    badge: 'Bán hàng',
    build: () => ({
      id: makeUid('sl'),
      title: 'Gói dịch vụ đề xuất',
      layout: 'kpi',
      bgPattern: 'spotlight',
      transitionOverride: 'slide_up',
      speakerNotes: 'Khuyến nghị gói Chuyên nghiệp tối ưu chi phí/hiệu quả nhất.',
      elements: [
        {
          id: makeUid('el'),
          type: 'heading',
          x: 6,
          y: 6,
          w: 88,
          h: 12,
          content: 'Đề Xuất 3 Gói Triển Khai Linh Hoạt',
          fontSize: 28,
          bold: true,
          align: 'center',
          animation: { effect: 'fade', order: 1 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 6,
          y: 24,
          w: 27,
          h: 62,
          content: 'Cơ bản\n2.5tr/tháng',
          subContent: '• Tối đa 10 tài khoản\n• Đầy đủ VinaDoc, Sheet, Slide\n• Hỗ trợ giờ hành chính',
          bg: '#334155',
          color: '#ffffff',
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'rise_tilt', order: 2 },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 36.5,
          y: 19,
          w: 27,
          h: 69,
          content: 'Pro · Phổ biến\n5.9tr/tháng',
          subContent: '• Tối đa 50 tài khoản\n• Tự động hóa & Báo cáo BI\n• Hỗ trợ ưu tiên 24/7 + Đào tạo',
          bgGradient: 'linear-gradient(135deg,#ea580c,#f59e0b)',
          color: '#ffffff',
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'pop', order: 3, emphasis: 'glow' },
        },
        {
          id: makeUid('el'),
          type: 'kpi',
          x: 67,
          y: 24,
          w: 27,
          h: 62,
          content: 'Enterprise\nLiên hệ',
          subContent: '• Không giới hạn người dùng\n• Triển khai Private Cloud\n• Tùy biến quy trình riêng',
          bgGradient: 'linear-gradient(135deg,#1e3a8a,#2563eb)',
          color: '#ffffff',
          borderRadius: 16,
          shadow: true,
          animation: { effect: 'rise_tilt', order: 4 },
        },
      ],
    }),
  },
  {
    id: 'closing_thankyou',
    titleVi: 'Trang Kết & Lời Cảm Ơn',
    titleEn: 'Thank You & Contact',
    descVi: 'Slide kết thúc ấn tượng với hiệu ứng đóng dấu & thông tin liên hệ rõ ràng',
    badge: 'Kết thúc',
    build: () => ({
      id: makeUid('sl'),
      title: 'Cảm ơn & Q&A',
      layout: 'title',
      bgGradient: 'linear-gradient(135deg, #09090b 0%, #18181b 55%, #27272a 100%)',
      bgPattern: 'mesh',
      transitionOverride: 'swirl',
      speakerNotes: 'Cảm ơn anh chị đã lắng nghe. Rất hân hạnh giải đáp các câu hỏi!',
      elements: [
        {
          id: makeUid('el'),
          type: 'shape',
          shapeKind: 'star',
          x: 44,
          y: 13,
          w: 12,
          h: 21,
          content: '★',
          bgGradient: 'linear-gradient(135deg,#f59e0b,#ea580c)',
          color: '#ffffff',
          fontSize: 22,
          bold: true,
          animation: { effect: 'bounce_in', order: 1, emphasis: 'float' },
        },
        {
          id: makeUid('el'),
          type: 'heading',
          x: 10,
          y: 38,
          w: 80,
          h: 18,
          content: 'Trân Trọng Cảm Ơn!',
          fontSize: 44,
          bold: true,
          align: 'center',
          color: '#ffffff',
          animation: { effect: 'drop_stamp', order: 2 },
        },
        {
          id: makeUid('el'),
          type: 'text',
          x: 15,
          y: 59,
          w: 70,
          h: 14,
          content: 'Mời Quý Đại Biểu Đặt Câu Hỏi (Q&A)\nLiên hệ: contact@vinaoffice.vn · Hotline: 1900 6868',
          fontSize: 16,
          align: 'center',
          color: '#d4d4d8',
          animation: { effect: 'fade', order: 3 },
        },
      ],
    }),
  },
];

interface VinaSlideEffectsStudioModalProps {
  lang: AppLanguage;
  initialTab?: 'shapes' | 'blueprints' | 'timeline';
  payload: PptPayload;
  activeSlideIndex: number;
  themeAccent: string;
  isDarkTheme: boolean;
  onInsertElement: (el: SlideElement) => void;
  onInsertBlueprintSlide: (slide: SlideItem, mode: 'add' | 'replace') => void;
  onUpdatePayload: (next: PptPayload) => void;
  onPreviewStage: () => void;
  onClose: () => void;
}

export const VinaSlideEffectsStudioModal: React.FC<VinaSlideEffectsStudioModalProps> = ({
  lang,
  initialTab = 'shapes',
  payload,
  activeSlideIndex,
  themeAccent,
  isDarkTheme,
  onInsertElement,
  onInsertBlueprintSlide,
  onUpdatePayload,
  onPreviewStage,
  onClose,
}) => {
  const [tab, setTab] = useState<'shapes' | 'blueprints' | 'timeline'>(initialTab);
  const [blueprintMode, setBlueprintMode] = useState<'add' | 'replace'>('add');
  const activeSlide = payload.slides[activeSlideIndex];

  const updateActiveSlideElements = (updater: (els: SlideElement[]) => SlideElement[]) => {
    const nextSlides = payload.slides.map((s, i) =>
      i === activeSlideIndex ? { ...s, elements: updater(s.elements) } : s
    );
    onUpdatePayload({ ...payload, slides: nextSlides });
  };

  const applyMotionPreset = (preset: MotionPreset, scope: 'slide' | 'deck') => {
    const choreograph = (elements: SlideElement[]): SlideElement[] => {
      let step = 1;
      return elements.map((el) => {
        if (el.type === 'shape' && !el.content && (el.opacity ?? 1) < 0.35) return el;
        const order = Math.min(9, step++);
        if (el.type === 'heading') {
          return {
            ...el,
            animation: { effect: preset.headingEffect, order, durationMs: 520, emphasis: 'none' },
          };
        }
        if (el.type === 'kpi' || el.type === 'progress') {
          return {
            ...el,
            animation: {
              effect: preset.kpiEffect,
              order,
              durationMs: 560,
              emphasis: preset.kpiEmphasis,
            },
          };
        }
        if (el.type === 'image' || el.type === 'chart' || el.type === 'embed') {
          return {
            ...el,
            animation: { effect: preset.mediaEffect, order, durationMs: 560, emphasis: 'none' },
          };
        }
        return {
          ...el,
          animation: { effect: preset.bodyEffect, order, durationMs: 500, emphasis: 'none' },
        };
      });
    };

    const nextSlides = payload.slides.map((s, idx) => {
      if (scope === 'slide' && idx !== activeSlideIndex) return s;
      return {
        ...s,
        transitionOverride: scope === 'slide' ? preset.transition : undefined,
        elements: choreograph(s.elements),
      };
    });

    onUpdatePayload({
      ...payload,
      transition: scope === 'deck' ? preset.transition : payload.transition,
      transitionDurationMs: preset.transitionDurationMs,
      slides: nextSlides,
    });
    onPreviewStage();
  };

  const insertShapeFromCatalog = (item: (typeof SLIDE_SHAPE_CATALOG)[number]) => {
    const el: SlideElement = {
      id: makeUid('shape'),
      type: 'shape',
      shapeKind: item.kind,
      x: 34,
      y: 32,
      w: item.defaultW,
      h: item.defaultH,
      content: item.defaultText,
      bg: themeAccent,
      bgGradient:
        item.kind === 'chevron' || item.kind === 'pill' || item.kind === 'star'
          ? 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)'
          : undefined,
      color: '#ffffff',
      fontSize: item.kind === 'pill' ? 12 : 15,
      bold: true,
      shadow: item.kind !== 'divider',
      borderRadius: 12,
      animation: { effect: 'pop', order: (activeSlide?.elements.length || 0) + 1, durationMs: 520 },
    };
    onInsertElement(el);
    onClose();
  };

  const insertSpecialBlock = (kind: 'progress' | 'glass_kpi' | 'quote_callout' | 'step_badge') => {
    const order = Math.min(9, (activeSlide?.elements.length || 0) + 1);
    if (kind === 'progress') {
      onInsertElement({
        id: makeUid('prog'),
        type: 'progress',
        x: 16,
        y: 42,
        w: 52,
        h: 15,
        content: lang === 'vi' ? 'Tiến độ hoàn thành mục tiêu Q4' : 'Q4 Goal Completion',
        progressValue: 78,
        bg: themeAccent,
        animation: { effect: 'wipe_reveal', order, durationMs: 560 },
      });
    } else if (kind === 'glass_kpi') {
      onInsertElement({
        id: makeUid('gkpi'),
        type: 'kpi',
        x: 32,
        y: 28,
        w: 32,
        h: 36,
        content: '+148%',
        subContent: lang === 'vi' ? 'Tốc độ tăng trưởng doanh thu thực tế' : 'Actual revenue growth',
        bg: isDarkTheme ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.82)',
        color: '#ffffff',
        glass: true,
        shadow: true,
        borderColor: 'rgba(255,255,255,0.28)',
        borderWidth: 1,
        borderRadius: 18,
        animation: { effect: 'rise_tilt', order, durationMs: 560, emphasis: 'float' },
      });
    } else if (kind === 'quote_callout') {
      onInsertElement({
        id: makeUid('quote'),
        type: 'shape',
        shapeKind: 'callout',
        x: 14,
        y: 32,
        w: 62,
        h: 24,
        content:
          lang === 'vi'
            ? '“Chất lượng trình bày quyết định 70% sức thuyết phục trước khách hàng.”'
            : '“Clarity in presentation drives executive conviction.”',
        bgGradient: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 100%)',
        color: '#ffffff',
        fontSize: 17,
        italic: true,
        shadow: true,
        borderRadius: 16,
        animation: { effect: 'blur_reveal', order, durationMs: 560 },
      });
    } else {
      onInsertElement({
        id: makeUid('badge'),
        type: 'shape',
        shapeKind: 'circle',
        x: 10,
        y: 26,
        w: 11,
        h: 19,
        content: '01',
        bgGradient: 'linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)',
        color: '#ffffff',
        fontSize: 22,
        bold: true,
        shadow: true,
        animation: { effect: 'elastic_scale', order, durationMs: 600, emphasis: 'pulse' },
      });
    }
    onClose();
  };

  const sortedTimelineElements = [...(activeSlide?.elements || [])].sort(
    (a, b) => (a.animation?.order ?? 99) - (b.animation?.order ?? 99)
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {lang === 'vi'
                  ? 'VinaSlide Effects & Design Studio'
                  : 'VinaSlide Effects & Design Studio'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {lang === 'vi'
                  ? 'Kho 12 hình khối đồ họa, 7 mẫu Slide chuyên nghiệp & Dòng thời gian hiệu ứng 60fps'
                  : '12 vector shapes, pro animated slide blueprints & 60fps motion timeline'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex items-center gap-1.5 px-5 py-2.5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 overflow-x-auto shrink-0">
          {(
            [
              { id: 'shapes', icon: Shapes, label: lang === 'vi' ? 'Hình khối & Khối Đồ Họa (16)' : 'Shapes & Blocks' },
              { id: 'blueprints', icon: LayoutTemplate, label: lang === 'vi' ? 'Mẫu Slide Hiệu Ứng Sẵn (7)' : 'Animated Blueprints' },
              { id: 'timeline', icon: Layers, label: lang === 'vi' ? 'Dòng Thời Gian Hiệu Ứng' : 'Motion Timeline' },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-orange-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === 'shapes' && (
            <>
              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'vi' ? 'Khối Đồ Họa Nâng Cao (Chèn 1 chạm)' : 'Interactive Visual Blocks'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => insertSpecialBlock('progress')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 bg-slate-50 dark:bg-slate-800/70 text-left space-y-2 transition-colors"
                  >
                    <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div className="h-full w-3/4 rounded-full bg-blue-600" />
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{lang === 'vi' ? 'Thanh Tiến Độ KPI' : 'KPI Progress Bar'}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'vi' ? 'Tùy chỉnh 0–100% trực tiếp trên slide' : 'Adjust 0–100% live on canvas'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSpecialBlock('glass_kpi')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 bg-gradient-to-br from-slate-900 to-indigo-950 text-left space-y-1.5 transition-colors"
                  >
                    <div className="text-lg font-extrabold text-white tabular-nums">+148%</div>
                    <div className="text-xs font-bold text-orange-300">{lang === 'vi' ? 'Thẻ KPI Kính Mờ' : 'Frosted Glass KPI'}</div>
                    <div className="text-[11px] text-slate-300">{lang === 'vi' ? 'Glassmorphism + hiệu ứng lơ lửng' : 'Glassmorphism + soft float'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSpecialBlock('quote_callout')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 bg-blue-50/70 dark:bg-blue-950/30 text-left space-y-1.5 transition-colors"
                  >
                    <div className="text-sm font-bold text-blue-700 dark:text-blue-300">{lang === 'vi' ? '“Trích dẫn”' : '“Quote”'}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{lang === 'vi' ? 'Khung Nhấn Trích Dẫn' : 'Quote Callout Box'}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'vi' ? 'Gradient đẹp mắt + làm nét dần' : 'Gradient card + blur reveal'}</div>
                  </button>
                  <button
                    type="button"
                    onClick={() => insertSpecialBlock('step_badge')}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 bg-orange-50/60 dark:bg-orange-950/30 text-left space-y-1.5 transition-colors"
                  >
                    <div className="w-7 h-7 rounded-full bg-orange-600 text-white text-xs font-extrabold flex items-center justify-center">
                      01
                    </div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{lang === 'vi' ? 'Huy Hiệu Bước Đếm' : 'Step Counter Badge'}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{lang === 'vi' ? 'Đánh số 01–05 kèm nhịp nhấn Pulse' : 'Numbered 01–05 with pulse'}</div>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'vi' ? '12 Hình Khối Vector Đa Dạng' : '12 Vector Shapes'}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {SLIDE_SHAPE_CATALOG.map((item) => (
                    <button
                      key={item.kind}
                      type="button"
                      onClick={() => insertShapeFromCatalog(item)}
                      className="flex flex-col items-center justify-center gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-orange-500 hover:bg-orange-50/40 dark:hover:bg-orange-950/20 transition-colors"
                    >
                      <div className="w-16 h-10 flex items-center justify-center">
                        <div
                          className={item.kind === 'divider' ? 'w-14 h-1.5' : 'w-12 h-8'}
                          style={{
                            background: themeAccent,
                            ...getShapeGeometryStyle(item.kind, 8),
                          }}
                        />
                      </div>
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {lang === 'vi' ? item.vi : item.en}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {tab === 'blueprints' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {lang === 'vi'
                    ? 'Mỗi mẫu đã cài sẵn bố cục chuẩn 16:9, nền họa tiết và hiệu ứng xuất hiện tuần tự.'
                    : 'Each blueprint includes 16:9 layout, pattern backdrop, and staggered entrance animations.'}
                </span>
                <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => setBlueprintMode('add')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                      blueprintMode === 'add'
                        ? 'bg-white dark:bg-slate-900 text-orange-600 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {lang === 'vi' ? '+ Thêm thành Slide mới' : '+ Add as New Slide'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBlueprintMode('replace')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                      blueprintMode === 'replace'
                        ? 'bg-white dark:bg-slate-900 text-orange-600 shadow-2xs'
                        : 'text-slate-500'
                    }`}
                  >
                    {lang === 'vi' ? 'Thay Slide hiện tại' : 'Replace Current Slide'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {PRO_BLUEPRINTS.map((bp) => (
                  <div
                    key={bp.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 p-3.5 flex flex-col justify-between gap-3 hover:border-orange-400 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-orange-600 dark:text-orange-400">
                        {bp.badge}
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {lang === 'vi' ? bp.titleVi : bp.titleEn}
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                        {bp.descVi}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onInsertBlueprintSlide(bp.build(themeAccent, isDarkTheme), blueprintMode);
                        onPreviewStage();
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>
                        {blueprintMode === 'add'
                          ? lang === 'vi'
                            ? 'Chèn Slide này'
                            : 'Insert Slide'
                          : lang === 'vi'
                          ? 'Áp dụng lên Slide này'
                          : 'Apply to Current Slide'}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'timeline' && (
            <div className="space-y-5">
              {/* 4 1-Click Motion Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {lang === 'vi' ? '4 Bộ Kịch Bản Chuyển Động 1 Chạm' : '4 Motion Presets'}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onPreviewStage();
                      onClose();
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{lang === 'vi' ? 'Chạy thử trên Slide' : 'Preview on Slide'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {MOTION_PRESETS.map((preset) => (
                    <div
                      key={preset.id}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 p-3 bg-slate-50/70 dark:bg-slate-800/50 space-y-2"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <Wand2 className="w-3.5 h-3.5 text-orange-600" />
                          <span>{lang === 'vi' ? preset.vi : preset.en}</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {lang === 'vi' ? preset.descVi : preset.descEn}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyMotionPreset(preset, 'slide')}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-500 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                        >
                          {lang === 'vi' ? 'Áp dụng Slide này' : 'This Slide'}
                        </button>
                        <button
                          type="button"
                          onClick={() => applyMotionPreset(preset, 'deck')}
                          className="flex-1 inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-bold"
                        >
                          <Zap className="w-3 h-3" />
                          <span>{lang === 'vi' ? 'Cả bộ Slide' : 'Entire Deck'}</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Element Animation Timeline */}
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  {lang === 'vi'
                    ? `Dòng thời gian các đối tượng trên Slide ${activeSlideIndex + 1} (${sortedTimelineElements.length})`
                    : `Slide ${activeSlideIndex + 1} Animation Timeline (${sortedTimelineElements.length})`}
                </div>
                {sortedTimelineElements.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
                    {lang === 'vi' ? 'Slide này chưa có đối tượng nào.' : 'This slide has no elements yet.'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {sortedTimelineElements.map((el, idx) => {
                      const eff = el.animation?.effect || 'none';
                      const order = el.animation?.order || idx + 1;
                      const dur = el.animation?.durationMs || 520;
                      const emph = el.animation?.emphasis || 'none';
                      return (
                        <div
                          key={el.id}
                          className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 text-xs"
                        >
                          <span className="w-7 h-7 rounded-lg bg-orange-600 text-white font-mono font-bold text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                            #{eff === 'none' ? '—' : order}
                          </span>
                          <div className="min-w-[120px] flex-1">
                            <div className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {el.content || el.type}
                            </div>
                            <div className="text-[10px] text-slate-400">{el.type}</div>
                          </div>

                          <select
                            value={eff}
                            onChange={(e) => {
                              const nextEff = e.target.value as SlideAnimationEffect;
                              updateActiveSlideElements((els) =>
                                els.map((item) =>
                                  item.id === el.id
                                    ? {
                                        ...item,
                                        animation:
                                          nextEff === 'none'
                                            ? undefined
                                            : {
                                                effect: nextEff,
                                                order: item.animation?.order || idx + 1,
                                                durationMs: item.animation?.durationMs || 520,
                                                emphasis: item.animation?.emphasis || 'none',
                                              },
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                            title="Hiệu ứng xuất hiện"
                          >
                            {SLIDE_ANIMATION_CATALOG.map((a) => (
                              <option key={a.id} value={a.id}>
                                {lang === 'vi' ? a.vi : a.en}
                              </option>
                            ))}
                          </select>

                          <select
                            value={emph}
                            onChange={(e) => {
                              const nextEmph = e.target.value as SlideEmphasisEffect;
                              updateActiveSlideElements((els) =>
                                els.map((item) =>
                                  item.id === el.id
                                    ? {
                                        ...item,
                                        animation: {
                                          effect: item.animation?.effect || 'fade',
                                          order: item.animation?.order || idx + 1,
                                          durationMs: item.animation?.durationMs || 520,
                                          emphasis: nextEmph,
                                        },
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                            title="Hiệu ứng nhấn mạnh lặp"
                          >
                            {SLIDE_EMPHASIS_CATALOG.map((em) => (
                              <option key={em.id} value={em.id}>
                                {lang === 'vi' ? em.vi : em.en}
                              </option>
                            ))}
                          </select>

                          <select
                            value={dur}
                            onChange={(e) => {
                              const nextDur = Number(e.target.value) || 520;
                              updateActiveSlideElements((els) =>
                                els.map((item) =>
                                  item.id === el.id
                                    ? {
                                        ...item,
                                        animation: {
                                          effect: item.animation?.effect || 'fade',
                                          order: item.animation?.order || idx + 1,
                                          durationMs: nextDur,
                                          emphasis: item.animation?.emphasis || 'none',
                                        },
                                      }
                                    : item
                                )
                              );
                            }}
                            className="px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-mono tabular-nums"
                            title="Tốc độ hiệu ứng"
                          >
                            <option value={320}>{lang === 'vi' ? 'Nhanh 0.3s' : 'Fast 0.3s'}</option>
                            <option value={520}>{lang === 'vi' ? 'Chuẩn 0.5s' : 'Normal 0.5s'}</option>
                            <option value={800}>{lang === 'vi' ? 'Mượt 0.8s' : 'Smooth 0.8s'}</option>
                            <option value={1150}>{lang === 'vi' ? 'Chậm 1.2s' : 'Slow 1.2s'}</option>
                          </select>

                          {eff !== 'none' && (
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveSlideElements((els) =>
                                    els.map((item) =>
                                      item.id === el.id && item.animation
                                        ? {
                                            ...item,
                                            animation: {
                                              ...item.animation,
                                              order: Math.max(1, (item.animation.order || 1) - 1),
                                            },
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Xuất hiện sớm hơn"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  updateActiveSlideElements((els) =>
                                    els.map((item) =>
                                      item.id === el.id && item.animation
                                        ? {
                                            ...item,
                                            animation: {
                                              ...item.animation,
                                              order: Math.min(9, (item.animation.order || 1) + 1),
                                            },
                                          }
                                        : item
                                    )
                                  )
                                }
                                className="p-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Xuất hiện sau hơn"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
