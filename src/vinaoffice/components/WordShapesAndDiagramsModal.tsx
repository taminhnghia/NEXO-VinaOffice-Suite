import React, { useMemo, useState } from 'react';
import {
  GitBranch,
  Layers,
  Plus,
  Shapes,
  Trash2,
  X,
} from 'lucide-react';
import type { AppLanguage } from '../types';

// ===========================================================================
// 1. Microsoft Word Insert Shapes Gallery & Customizer (24+ Shapes)
// ===========================================================================
export type ShapeId =
  | 'rect'
  | 'rounded_rect'
  | 'oval'
  | 'pill'
  | 'diamond'
  | 'triangle'
  | 'pentagon'
  | 'hexagon'
  | 'arrow_right'
  | 'arrow_left'
  | 'arrow_up'
  | 'arrow_down'
  | 'arrow_double'
  | 'chevron'
  | 'callout_speech'
  | 'callout_cloud'
  | 'star5'
  | 'burst'
  | 'ribbon'
  | 'shield'
  | 'line_straight'
  | 'line_arrow'
  | 'line_dashed'
  | 'bracket_box';

interface ShapeDef {
  id: ShapeId;
  label: string;
  category: 'basic' | 'arrows' | 'callouts' | 'lines';
}

const SHAPE_LIBRARY: ShapeDef[] = [
  // Basic
  { id: 'rect', label: 'Hình chữ nhật', category: 'basic' },
  { id: 'rounded_rect', label: 'Bo góc tròn', category: 'basic' },
  { id: 'oval', label: 'Hình tròn / Oval', category: 'basic' },
  { id: 'pill', label: 'Thẻ viên thuốc', category: 'basic' },
  { id: 'diamond', label: 'Hình thoi', category: 'basic' },
  { id: 'triangle', label: 'Tam giác', category: 'basic' },
  { id: 'pentagon', label: 'Ngũ giác', category: 'basic' },
  { id: 'hexagon', label: 'Lục giác', category: 'basic' },
  // Arrows
  { id: 'arrow_right', label: 'Mũi tên phải', category: 'arrows' },
  { id: 'arrow_left', label: 'Mũi tên trái', category: 'arrows' },
  { id: 'arrow_up', label: 'Mũi tên lên', category: 'arrows' },
  { id: 'arrow_down', label: 'Mũi tên xuống', category: 'arrows' },
  { id: 'arrow_double', label: 'Mũi tên 2 chiều', category: 'arrows' },
  { id: 'chevron', label: 'Mũi tên quy trình', category: 'arrows' },
  // Callouts & Stars
  { id: 'callout_speech', label: 'Hộp thoại chú thích', category: 'callouts' },
  { id: 'callout_cloud', label: 'Mây suy nghĩ', category: 'callouts' },
  { id: 'star5', label: 'Ngôi sao 5 cánh', category: 'callouts' },
  { id: 'burst', label: 'Tem nổi bật', category: 'callouts' },
  { id: 'ribbon', label: 'Băng rôn tiêu đề', category: 'callouts' },
  { id: 'shield', label: 'Khiên xác nhận', category: 'callouts' },
  // Lines
  { id: 'line_straight', label: 'Đường kẻ thẳng', category: 'lines' },
  { id: 'line_arrow', label: 'Đường kẻ mũi tên', category: 'lines' },
  { id: 'line_dashed', label: 'Đường nét đứt', category: 'lines' },
  { id: 'bracket_box', label: 'Khung ngoặc nhọn', category: 'lines' },
];

function escapeXml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildShapeSvg(opts: {
  shape: ShapeId;
  width: number;
  height: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  opacity: number;
  label: string;
  textColor: string;
  fontSize: number;
  isPreview?: boolean;
}): string {
  const { shape, width: w, height: h, fill, stroke, strokeWidth: sw, opacity, label, textColor, fontSize } = opts;
  const pad = Math.max(4, sw + 2);
  const iw = w - pad * 2;
  const ih = h - pad * 2;
  const cx = w / 2;
  const cy = h / 2;

  let body = '';
  switch (shape) {
    case 'rect':
      body = `<rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'rounded_rect':
      body = `<rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" rx="16" ry="16" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'oval':
      body = `<ellipse cx="${cx}" cy="${cy}" rx="${iw / 2}" ry="${ih / 2}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'pill':
      body = `<rect x="${pad}" y="${pad}" width="${iw}" height="${ih}" rx="${ih / 2}" ry="${ih / 2}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'diamond':
      body = `<polygon points="${cx},${pad} ${w - pad},${cy} ${cx},${h - pad} ${pad},${cy}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'triangle':
      body = `<polygon points="${cx},${pad} ${w - pad},${h - pad} ${pad},${h - pad}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'pentagon':
      body = `<polygon points="${cx},${pad} ${w - pad},${pad + ih * 0.38} ${pad + iw * 0.82},${h - pad} ${pad + iw * 0.18},${h - pad} ${pad},${pad + ih * 0.38}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'hexagon':
      body = `<polygon points="${pad + iw * 0.25},${pad} ${pad + iw * 0.75},${pad} ${w - pad},${cy} ${pad + iw * 0.75},${h - pad} ${pad + iw * 0.25},${h - pad} ${pad},${cy}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'arrow_right':
      body = `<polygon points="${pad},${pad + ih * 0.25} ${pad + iw * 0.65},${pad + ih * 0.25} ${pad + iw * 0.65},${pad} ${w - pad},${cy} ${pad + iw * 0.65},${h - pad} ${pad + iw * 0.65},${pad + ih * 0.75} ${pad},${pad + ih * 0.75}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'arrow_left':
      body = `<polygon points="${w - pad},${pad + ih * 0.25} ${pad + iw * 0.35},${pad + ih * 0.25} ${pad + iw * 0.35},${pad} ${pad},${cy} ${pad + iw * 0.35},${h - pad} ${pad + iw * 0.35},${pad + ih * 0.75} ${w - pad},${pad + ih * 0.75}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'arrow_up':
      body = `<polygon points="${cx},${pad} ${w - pad},${pad + ih * 0.4} ${pad + iw * 0.72},${pad + ih * 0.4} ${pad + iw * 0.72},${h - pad} ${pad + iw * 0.28},${h - pad} ${pad + iw * 0.28},${pad + ih * 0.4} ${pad},${pad + ih * 0.4}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'arrow_down':
      body = `<polygon points="${pad + iw * 0.28},${pad} ${pad + iw * 0.72},${pad} ${pad + iw * 0.72},${pad + ih * 0.6} ${w - pad},${pad + ih * 0.6} ${cx},${h - pad} ${pad},${pad + ih * 0.6} ${pad + iw * 0.28},${pad + ih * 0.6}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'arrow_double':
      body = `<polygon points="${pad},${cy} ${pad + iw * 0.22},${pad} ${pad + iw * 0.22},${pad + ih * 0.26} ${pad + iw * 0.78},${pad + ih * 0.26} ${pad + iw * 0.78},${pad} ${w - pad},${cy} ${pad + iw * 0.78},${h - pad} ${pad + iw * 0.78},${pad + ih * 0.74} ${pad + iw * 0.22},${pad + ih * 0.74} ${pad + iw * 0.22},${h - pad}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'chevron':
      body = `<polygon points="${pad},${pad} ${pad + iw * 0.8},${pad} ${w - pad},${cy} ${pad + iw * 0.8},${h - pad} ${pad},${h - pad} ${pad + iw * 0.18},${cy}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'callout_speech':
      body = `<path d="M ${pad + 14} ${pad} H ${w - pad - 14} Q ${w - pad} ${pad} ${w - pad} ${pad + 14} V ${pad + ih * 0.72 - 12} Q ${w - pad} ${pad + ih * 0.72} ${w - pad - 14} ${pad + ih * 0.72} H ${pad + iw * 0.36} L ${pad + iw * 0.16} ${h - pad} L ${pad + iw * 0.22} ${pad + ih * 0.72} H ${pad + 14} Q ${pad} ${pad + ih * 0.72} ${pad} ${pad + ih * 0.72 - 12} V ${pad + 14} Q ${pad} ${pad} ${pad + 14} ${pad} Z" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'callout_cloud':
      body = `<path d="M ${pad + iw * 0.26} ${pad + ih * 0.74} C ${pad + iw * 0.08} ${pad + ih * 0.74}, ${pad + iw * 0.04} ${pad + ih * 0.45}, ${pad + iw * 0.2} ${pad + ih * 0.36} C ${pad + iw * 0.22} ${pad + ih * 0.12}, ${pad + iw * 0.52} ${pad + ih * 0.06}, ${pad + iw * 0.64} ${pad + ih * 0.22} C ${pad + iw * 0.85} ${pad + ih * 0.14}, ${w - pad} ${pad + ih * 0.4}, ${pad + iw * 0.86} ${pad + ih * 0.6} C ${pad + iw * 0.92} ${pad + ih * 0.78}, ${pad + iw * 0.7} ${pad + ih * 0.82}, ${pad + iw * 0.56} ${pad + ih * 0.76} Z" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/><circle cx="${pad + iw * 0.22}" cy="${pad + ih * 0.88}" r="5" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/><circle cx="${pad + iw * 0.14}" cy="${h - pad - 2}" r="3" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`;
      break;
    case 'star5': {
      const pts: string[] = [];
      const outerR = Math.min(iw, ih) / 2;
      const innerR = outerR * 0.44;
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
      }
      body = `<polygon points="${pts.join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    }
    case 'burst': {
      const pts: string[] = [];
      const outerR = Math.min(iw, ih) / 2;
      const innerR = outerR * 0.76;
      for (let i = 0; i < 24; i++) {
        const angle = (Math.PI / 12) * i;
        const r = i % 2 === 0 ? outerR : innerR;
        pts.push(`${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`);
      }
      body = `<polygon points="${pts.join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    }
    case 'ribbon':
      body = `<polygon points="${pad},${pad + ih * 0.16} ${w - pad},${pad + ih * 0.16} ${w - pad - iw * 0.08},${cy} ${w - pad},${h - pad - ih * 0.16} ${pad},${h - pad - ih * 0.16} ${pad + iw * 0.08},${cy}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'shield':
      body = `<path d="M ${cx} ${pad} L ${w - pad} ${pad + ih * 0.18} V ${pad + ih * 0.56} C ${w - pad} ${pad + ih * 0.8} ${cx} ${h - pad} ${cx} ${h - pad} C ${cx} ${h - pad} ${pad} ${pad + ih * 0.8} ${pad} ${pad + ih * 0.56} V ${pad + ih * 0.18} Z" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
      break;
    case 'line_straight':
      body = `<line x1="${pad}" y1="${cy}" x2="${w - pad}" y2="${cy}" stroke="${stroke}" stroke-width="${Math.max(2, sw + 1)}" stroke-linecap="round"/>`;
      break;
    case 'line_arrow':
      body = `<line x1="${pad}" y1="${cy}" x2="${w - pad - 12}" y2="${cy}" stroke="${stroke}" stroke-width="${Math.max(2, sw + 1)}" stroke-linecap="round"/><polygon points="${w - pad},${cy} ${w - pad - 14},${cy - 8} ${w - pad - 14},${cy + 8}" fill="${stroke}"/>`;
      break;
    case 'line_dashed':
      body = `<line x1="${pad}" y1="${cy}" x2="${w - pad}" y2="${cy}" stroke="${stroke}" stroke-width="${Math.max(2, sw + 1)}" stroke-dasharray="10 6" stroke-linecap="round"/>`;
      break;
    case 'bracket_box':
      body = `<rect x="${pad + 8}" y="${pad}" width="${iw - 16}" height="${ih}" rx="6" fill="${fill}" fill-opacity="${opacity}"/><path d="M ${pad + 18} ${pad} H ${pad + 6} V ${h - pad} H ${pad + 18} M ${w - pad - 18} ${pad} H ${w - pad - 6} V ${h - pad} H ${w - pad - 18}" fill="none" stroke="${stroke}" stroke-width="${Math.max(2, sw + 1)}" stroke-linecap="round"/>`;
      break;
  }

  const textY = shape === 'callout_speech' ? pad + ih * 0.38 : shape === 'triangle' ? pad + ih * 0.66 : cy;
  const textSvg =
    label.trim() && !shape.startsWith('line_')
      ? `<text x="${cx}" y="${textY}" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="${fontSize}" font-weight="700" fill="${textColor}">${escapeXml(label.trim())}</text>`
      : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}${textSvg}</svg>`;
}

export const ShapesInsertModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onInsertFloatingShape?: (dataUrl: string, width: number, height: number) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onInsertFloatingShape, onClose }) => {
  const [selected, setSelected] = useState<ShapeId>('rounded_rect');
  const [label, setLabel] = useState('Điểm nhấn quan trọng');
  const [fill, setFill] = useState('#dbeafe');
  const [stroke, setStroke] = useState('#2563eb');
  const [textColor, setTextColor] = useState('#1e3a8a');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [opacity, setOpacity] = useState(1);
  const [width, setWidth] = useState(280);
  const [height, setHeight] = useState(110);
  const [fontSize, setFontSize] = useState(15);
  const [align, setAlign] = useState<'left' | 'center' | 'right'>('center');

  const previewSvg = useMemo(
    () =>
      buildShapeSvg({
        shape: selected,
        width,
        height,
        fill,
        stroke,
        strokeWidth,
        opacity,
        label,
        textColor,
        fontSize,
      }),
    [selected, width, height, fill, stroke, strokeWidth, opacity, label, textColor, fontSize]
  );

  const handleInsert = () => {
    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`;
    const html = `<p style="text-align:${align};margin:10px 0;"><img src="${dataUrl}" alt="${escapeXml(label || selected)}" style="width:${width}px;max-width:100%;height:auto;display:inline-block;" /></p><p></p>`;
    onInsertHtml(html);
    onClose();
  };

  const categories: Array<{ id: ShapeDef['category']; title: string }> = [
    { id: 'basic', title: 'Hình khối Cơ bản' },
    { id: 'arrows', title: 'Mũi tên Khối & Quy trình' },
    { id: 'callouts', title: 'Chú thích, Ngôi sao & Tem' },
    { id: 'lines', title: 'Đường kẻ & Khung nhấn' },
  ];

  const colorPresets = [
    { name: 'Xanh Office', fill: '#dbeafe', stroke: '#2563eb', text: '#1e3a8a' },
    { name: 'Xanh Lá', fill: '#dcfce7', stroke: '#16a34a', text: '#14532d' },
    { name: 'Vàng Cam', fill: '#fef3c7', stroke: '#d97706', text: '#78350f' },
    { name: 'Đỏ Nhấn', fill: '#fee2e2', stroke: '#dc2626', text: '#7f1d1d' },
    { name: 'Tím Sang', fill: '#f3e8ff', stroke: '#7c3aed', text: '#4c1d95' },
    { name: 'Đậm Nền Xanh', fill: '#1d4ed8', stroke: '#1e40af', text: '#ffffff' },
    { name: 'Trắng Viền Đen', fill: '#ffffff', stroke: '#0f172a', text: '#0f172a' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <Shapes className="w-4 h-4 text-blue-600" />
            <span>{lang === 'vi' ? 'Chèn Hình khối & Sơ đồ (Insert Shapes)' : 'Insert Shapes Gallery'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 flex-1 overflow-hidden">
          {/* Shape gallery */}
          <div className="md:col-span-7 p-4 overflow-y-auto border-r border-slate-200 dark:border-slate-800 space-y-4">
            {categories.map((cat) => (
              <div key={cat.id}>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">{cat.title}</div>
                <div className="grid grid-cols-4 gap-2">
                  {SHAPE_LIBRARY.filter((s) => s.category === cat.id).map((s) => {
                    const miniSvg = buildShapeSvg({
                      shape: s.id,
                      width: 68,
                      height: 44,
                      fill: selected === s.id ? '#bfdbfe' : '#f1f5f9',
                      stroke: selected === s.id ? '#2563eb' : '#475569',
                      strokeWidth: 2,
                      opacity: 1,
                      label: '',
                      textColor: '#0f172a',
                      fontSize: 10,
                    });
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelected(s.id);
                          if (s.category === 'lines') {
                            setWidth(460);
                            setHeight(36);
                          } else if (s.id === 'oval' || s.id === 'star5' || s.id === 'burst' || s.id === 'shield') {
                            setWidth(160);
                            setHeight(150);
                          } else {
                            setWidth(280);
                            setHeight(110);
                          }
                        }}
                        className={`p-2 rounded-lg border flex flex-col items-center gap-1 transition-all ${
                          selected === s.id
                            ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 ring-1 ring-blue-600'
                            : 'border-slate-200 dark:border-slate-700 hover:border-blue-400'
                        }`}
                      >
                        <img
                          src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(miniSvg)}`}
                          alt={s.label}
                          className="w-14 h-9 object-contain"
                        />
                        <span className="text-[10px] font-medium text-slate-700 dark:text-slate-300 text-center leading-tight">
                          {s.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Live customizer */}
          <div className="md:col-span-5 p-4 overflow-y-auto flex flex-col gap-3 text-xs">
            <div className="font-bold text-slate-800 dark:text-slate-100">Xem trước &amp; Tùy chỉnh Hình khối</div>

            <div className="min-h-[140px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-3 overflow-auto">
              <img
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`}
                alt="Shape preview"
                className="max-w-full max-h-40 object-contain"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Bộ màu nhanh</label>
              <div className="flex flex-wrap gap-1.5">
                {colorPresets.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => {
                      setFill(p.fill);
                      setStroke(p.stroke);
                      setTextColor(p.text);
                    }}
                    className="px-2 py-1 rounded border text-[10px] font-semibold"
                    style={{ backgroundColor: p.fill, borderColor: p.stroke, color: p.text }}
                  >
                    {p.name}
                  </button>
                ))}
              </div>
            </div>

            {!selected.startsWith('line_') && (
              <div>
                <label className="block font-medium text-slate-600 dark:text-slate-300 mb-1">Chữ bên trong hình</label>
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Nhập nhãn hiển thị trong hình..."
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Màu nền</span>
                <input type="color" value={fill} onChange={(e) => setFill(e.target.value)} className="h-8 w-full rounded border cursor-pointer" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Màu viền</span>
                <input type="color" value={stroke} onChange={(e) => setStroke(e.target.value)} className="h-8 w-full rounded border cursor-pointer" />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Màu chữ</span>
                <input type="color" value={textColor} onChange={(e) => setTextColor(e.target.value)} className="h-8 w-full rounded border cursor-pointer" />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Chiều rộng (px): {width}</span>
                <input type="range" min={80} max={620} value={width} onChange={(e) => setWidth(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Chiều cao (px): {height}</span>
                <input type="range" min={24} max={320} value={height} onChange={(e) => setHeight(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Độ dày viền: {strokeWidth}px</span>
                <input type="range" min={0} max={8} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-500">Cỡ chữ: {fontSize}px</span>
                <input type="range" min={10} max={28} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value))} />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-slate-500">Độ mờ nền: {Math.round(opacity * 100)}%</span>
              <input type="range" min={0.1} max={1} step={0.1} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-32" />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-500">Căn lề:</span>
              {(['left', 'center', 'right'] as const).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAlign(a)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-medium ${
                    align === a ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 dark:border-slate-700'
                  }`}
                >
                  {a === 'left' ? 'Trái' : a === 'center' ? 'Giữa' : 'Phải'}
                </button>
              ))}
            </div>

            <div className="mt-auto pt-2 flex flex-wrap justify-end gap-2">
              <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700">
                Hủy
              </button>
              {onInsertFloatingShape && (
                <button
                  type="button"
                  onClick={() => {
                    const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(previewSvg)}`;
                    onInsertFloatingShape(dataUrl, width, height);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
                  title="Chèn dạng nổi để kéo thả, thay đổi kích thước 8 điểm và xoay tự do trên trang"
                >
                  Chèn nổi (Kéo thả & Xoay)
                </button>
              )}
              <button
                type="button"
                onClick={handleInsert}
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
              >
                Chèn vào dòng chữ
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ===========================================================================
// 2. Org Chart & Flowchart Diagram Studio (Crisp Vector SVG into Word)
// ===========================================================================
interface OrgNode {
  id: string;
  title: string;
  subtitle: string;
}

interface FlowStep {
  id: string;
  label: string;
  kind: 'start' | 'process' | 'decision' | 'end';
}

export const DiagramBuilderModal: React.FC<{
  lang: AppLanguage;
  onInsertHtml: (html: string) => void;
  onClose: () => void;
}> = ({ lang, onInsertHtml, onClose }) => {
  const [tab, setTab] = useState<'org' | 'flow'>('org');
  const [themeColor, setThemeColor] = useState<'blue' | 'emerald' | 'indigo' | 'amber'>('blue');

  // Org Chart State
  const [ceoTitle, setCeoTitle] = useState('TỔNG GIÁM ĐỐC');
  const [ceoName, setCeoName] = useState('Nguyễn Minh Quân');
  const [departments, setDepartments] = useState<OrgNode[]>([
    { id: 'd1', title: 'Phòng Kinh doanh', subtitle: 'Trưởng phòng • 12 NV' },
    { id: 'd2', title: 'Phòng Kế toán - TC', subtitle: 'Kế toán trưởng • 6 NV' },
    { id: 'd3', title: 'Phòng Nhân sự - HC', subtitle: 'Trưởng phòng • 5 NV' },
    { id: 'd4', title: 'Phòng Kỹ thuật - IT', subtitle: 'Giám đốc KT • 10 NV' },
  ]);

  // Flowchart State
  const [flowOrientation, setFlowOrientation] = useState<'horizontal' | 'vertical'>('horizontal');
  const [steps, setSteps] = useState<FlowStep[]>([
    { id: 's1', label: 'Tiếp nhận đề nghị', kind: 'start' },
    { id: 's2', label: 'Thẩm định hồ sơ', kind: 'process' },
    { id: 's3', label: 'Đạt yêu cầu?', kind: 'decision' },
    { id: 's4', label: 'Ban Giám đốc duyệt', kind: 'process' },
    { id: 's5', label: 'Ban hành & Lưu trữ', kind: 'end' },
  ]);

  const palette = {
    blue: { primary: '#1d4ed8', light: '#eff6ff', border: '#3b82f6', text: '#1e3a8a' },
    emerald: { primary: '#047857', light: '#ecfdf5', border: '#10b981', text: '#064e3b' },
    indigo: { primary: '#4338ca', light: '#eef2ff', border: '#6366f1', text: '#312e81' },
    amber: { primary: '#b45309', light: '#fffbeb', border: '#f59e0b', text: '#78350f' },
  }[themeColor];

  const diagramSvg = useMemo(() => {
    if (tab === 'org') {
      const count = Math.max(1, departments.length);
      const boxW = 152;
      const gap = 16;
      const totalW = Math.max(460, count * boxW + (count - 1) * gap + 48);
      const totalH = 230;
      const ceoW = 210;
      const ceoX = (totalW - ceoW) / 2;

      const startX = (totalW - (count * boxW + (count - 1) * gap)) / 2;
      const centers = departments.map((_, i) => startX + i * (boxW + gap) + boxW / 2);
      const leftX = centers[0] ?? totalW / 2;
      const rightX = centers[centers.length - 1] ?? totalW / 2;

      const connectors = `
        <line x1="${totalW / 2}" y1="78" x2="${totalW / 2}" y2="108" stroke="${palette.border}" stroke-width="2.5"/>
        <line x1="${leftX}" y1="108" x2="${rightX}" y2="108" stroke="${palette.border}" stroke-width="2.5"/>
        ${centers.map((cx) => `<line x1="${cx}" y1="108" x2="${cx}" y2="132" stroke="${palette.border}" stroke-width="2.5"/>`).join('')}
      `;

      const deptBoxes = departments
        .map((d, i) => {
          const x = startX + i * (boxW + gap);
          return `
            <rect x="${x}" y="132" width="${boxW}" height="74" rx="10" fill="${palette.light}" stroke="${palette.border}" stroke-width="2"/>
            <text x="${x + boxW / 2}" y="160" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="${palette.text}">${escapeXml(d.title)}</text>
            <text x="${x + boxW / 2}" y="182" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="10.5" fill="#475569">${escapeXml(d.subtitle)}</text>
          `;
        })
        .join('');

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}">
        <rect width="100%" height="100%" rx="12" fill="#ffffff" stroke="#e2e8f0"/>
        <rect x="${ceoX}" y="16" width="${ceoW}" height="62" rx="10" fill="${palette.primary}"/>
        <text x="${totalW / 2}" y="41" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="13" font-weight="800" fill="#ffffff">${escapeXml(ceoTitle)}</text>
        <text x="${totalW / 2}" y="61" text-anchor="middle" font-family="Inter, Arial, sans-serif" font-size="11" fill="#e2e8f0">${escapeXml(ceoName)}</text>
        ${connectors}
        ${deptBoxes}
      </svg>`;
    }

    // Flowchart SVG
    const n = Math.max(1, steps.length);
    if (flowOrientation === 'horizontal') {
      const boxW = 132;
      const boxH = 62;
      const gap = 36;
      const totalW = n * boxW + (n - 1) * gap + 40;
      const totalH = 128;
      const cy = totalH / 2;

      const items = steps
        .map((st, i) => {
          const x = 20 + i * (boxW + gap);
          const y = cy - boxH / 2;
          const isStartEnd = st.kind === 'start' || st.kind === 'end';
          const isDecision = st.kind === 'decision';
          const shape = isDecision
            ? `<polygon points="${x + boxW / 2},${y - 8} ${x + boxW},${cy} ${x + boxW / 2},${y + boxH + 8} ${x},${cy}" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>`
            : `<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="${isStartEnd ? 31 : 8}" fill="${isStartEnd ? palette.primary : palette.light}" stroke="${palette.border}" stroke-width="2"/>`;
          const textFill = isStartEnd ? '#ffffff' : isDecision ? '#78350f' : palette.text;
          const arrow =
            i < n - 1
              ? `<line x1="${x + boxW + 2}" y1="${cy}" x2="${x + boxW + gap - 10}" y2="${cy}" stroke="${palette.border}" stroke-width="2.5"/><polygon points="${x + boxW + gap - 2},${cy} ${x + boxW + gap - 12},${cy - 6} ${x + boxW + gap - 12},${cy + 6}" fill="${palette.border}"/>`
              : '';
          return `${shape}<text x="${x + boxW / 2}" y="${cy}" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="11" font-weight="700" fill="${textFill}">${escapeXml(st.label)}</text>${arrow}`;
        })
        .join('');

      return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}"><rect width="100%" height="100%" rx="12" fill="#ffffff" stroke="#e2e8f0"/>${items}</svg>`;
    }

    // Vertical Flowchart
    const boxW = 260;
    const boxH = 48;
    const gap = 28;
    const totalW = 340;
    const totalH = n * boxH + (n - 1) * gap + 40;
    const cx = totalW / 2;

    const items = steps
      .map((st, i) => {
        const x = cx - boxW / 2;
        const y = 20 + i * (boxH + gap);
        const isStartEnd = st.kind === 'start' || st.kind === 'end';
        const isDecision = st.kind === 'decision';
        const shape = isDecision
          ? `<polygon points="${cx},${y - 4} ${x + boxW},${y + boxH / 2} ${cx},${y + boxH + 4} ${x},${y + boxH / 2}" fill="#fef3c7" stroke="#d97706" stroke-width="2"/>`
          : `<rect x="${x}" y="${y}" width="${boxW}" height="${boxH}" rx="${isStartEnd ? 24 : 8}" fill="${isStartEnd ? palette.primary : palette.light}" stroke="${palette.border}" stroke-width="2"/>`;
        const textFill = isStartEnd ? '#ffffff' : isDecision ? '#78350f' : palette.text;
        const arrow =
          i < n - 1
            ? `<line x1="${cx}" y1="${y + boxH + 2}" x2="${cx}" y2="${y + boxH + gap - 10}" stroke="${palette.border}" stroke-width="2.5"/><polygon points="${cx},${y + boxH + gap - 2} ${cx - 6},${y + boxH + gap - 12} ${cx + 6},${y + boxH + gap - 12}" fill="${palette.border}"/>`
            : '';
        return `${shape}<text x="${cx}" y="${y + boxH / 2}" text-anchor="middle" dominant-baseline="central" font-family="Inter, Arial, sans-serif" font-size="12" font-weight="700" fill="${textFill}">${escapeXml(st.label)}</text>${arrow}`;
      })
      .join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW}" height="${totalH}" viewBox="0 0 ${totalW} ${totalH}"><rect width="100%" height="100%" rx="12" fill="#ffffff" stroke="#e2e8f0"/>${items}</svg>`;
  }, [tab, ceoTitle, ceoName, departments, steps, flowOrientation, palette]);

  const handleInsert = () => {
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(diagramSvg)}`;
    const caption = tab === 'org' ? 'Sơ đồ Cơ cấu Tổ chức' : 'Lưu đồ Quy trình Thực hiện';
    onInsertHtml(
      `<p style="text-align:center;margin:12px 0;"><img src="${url}" alt="${caption}" style="max-width:100%;height:auto;display:inline-block;" /><br/><em style="font-size:11pt;color:#475569;">${caption}</em></p><p></p>`
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm text-slate-900 dark:text-white">
            <GitBranch className="w-4 h-4 text-indigo-600" />
            <span>{lang === 'vi' ? 'Trình vẽ Sơ đồ Tổ chức (Org Chart) & Lưu đồ Quy trình (Flowchart)' : 'Org Chart & Flowchart Builder'}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setTab('org')}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                tab === 'org' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Sơ đồ Tổ chức (Org Chart)
            </button>
            <button
              type="button"
              onClick={() => setTab('flow')}
              className={`px-3 py-1.5 rounded-lg font-semibold ${
                tab === 'flow' ? 'bg-indigo-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              Lưu đồ Quy trình (Flowchart)
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500">Màu chủ đề:</span>
            {(['blue', 'emerald', 'indigo', 'amber'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setThemeColor(c)}
                className={`w-5 h-5 rounded-full border-2 ${themeColor === c ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
                style={{ backgroundColor: c === 'blue' ? '#2563eb' : c === 'emerald' ? '#10b981' : c === 'indigo' ? '#6366f1' : '#f59e0b' }}
              />
            ))}
          </div>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 text-xs">
          <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 flex justify-center overflow-auto">
            <img
              src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(diagramSvg)}`}
              alt="Diagram preview"
              className="max-w-full max-h-64 object-contain"
            />
          </div>

          {tab === 'org' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={ceoTitle}
                  onChange={(e) => setCeoTitle(e.target.value)}
                  placeholder="Chức danh cấp cao nhất"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold"
                />
                <input
                  value={ceoName}
                  onChange={(e) => setCeoName(e.target.value)}
                  placeholder="Họ tên lãnh đạo"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Các phòng ban / đơn vị trực thuộc ({departments.length})</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDepartments((prev) => [
                        ...prev,
                        { id: `d_${Date.now()}`, title: `Phòng ban ${prev.length + 1}`, subtitle: 'Phụ trách • 4 NV' },
                      ])
                    }
                    className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100"
                  >
                    <Plus className="w-3.5 h-3.5" /> Thêm phòng ban
                  </button>
                </div>
                {departments.map((d) => (
                  <div key={d.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={d.title}
                      onChange={(e) =>
                        setDepartments((prev) => prev.map((x) => (x.id === d.id ? { ...x, title: e.target.value } : x)))
                      }
                      className="col-span-5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                    <input
                      value={d.subtitle}
                      onChange={(e) =>
                        setDepartments((prev) => prev.map((x) => (x.id === d.id ? { ...x, subtitle: e.target.value } : x)))
                      }
                      className="col-span-6 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                    <button
                      type="button"
                      disabled={departments.length <= 1}
                      onClick={() => setDepartments((prev) => prev.filter((x) => x.id !== d.id))}
                      className="col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded disabled:opacity-30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">Hướng lưu đồ:</span>
                  <button
                    type="button"
                    onClick={() => setFlowOrientation('horizontal')}
                    className={`px-2.5 py-1 rounded border ${flowOrientation === 'horizontal' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300'}`}
                  >
                    Ngang (→)
                  </button>
                  <button
                    type="button"
                    onClick={() => setFlowOrientation('vertical')}
                    className={`px-2.5 py-1 rounded border ${flowOrientation === 'vertical' ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300'}`}
                  >
                    Dọc (↓)
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSteps((prev) => [
                      ...prev,
                      { id: `s_${Date.now()}`, label: `Bước ${prev.length + 1}`, kind: 'process' },
                    ])
                  }
                  className="flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-50 text-indigo-700 font-semibold hover:bg-indigo-100"
                >
                  <Plus className="w-3.5 h-3.5" /> Thêm bước
                </button>
              </div>
              {steps.map((st, idx) => (
                <div key={st.id} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-1 text-center font-bold text-slate-400">{idx + 1}</span>
                  <input
                    value={st.label}
                    onChange={(e) =>
                      setSteps((prev) => prev.map((x) => (x.id === st.id ? { ...x, label: e.target.value } : x)))
                    }
                    className="col-span-7 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <select
                    value={st.kind}
                    onChange={(e) =>
                      setSteps((prev) =>
                        prev.map((x) => (x.id === st.id ? { ...x, kind: e.target.value as FlowStep['kind'] } : x))
                      )
                    }
                    className="col-span-3 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="start">Bắt đầu</option>
                    <option value="process">Xử lý</option>
                    <option value="decision">Điều kiện (Thoi)</option>
                    <option value="end">Kết thúc</option>
                  </select>
                  <button
                    type="button"
                    disabled={steps.length <= 2}
                    onClick={() => setSteps((prev) => prev.filter((x) => x.id !== st.id))}
                    className="col-span-1 p-1.5 text-red-500 hover:bg-red-50 rounded disabled:opacity-30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button type="button" onClick={onClose} className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700">
              Hủy
            </button>
            <button
              type="button"
              onClick={handleInsert}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
            >
              <Layers className="w-3.5 h-3.5" />
              Chèn Sơ đồ vào Word
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
