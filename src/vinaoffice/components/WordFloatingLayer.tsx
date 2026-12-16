import React, { useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Copy,
  Layers,
  Move,
  RotateCcw,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { AppLanguage, WordFloatingObject } from '../types';
import { resolveFontCss } from '../data/fonts';

interface WordFloatingLayerProps {
  objects: WordFloatingObject[];
  selectedId: string | null;
  pageWidthPx: number;
  lang: AppLanguage;
  onSelect: (id: string | null) => void;
  onUpdate: (id: string, patch: Partial<WordFloatingObject>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
}

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

const HANDLES: { dir: HandleDir; className: string; cursor: string }[] = [
  { dir: 'nw', className: '-top-1.5 -left-1.5', cursor: 'nwse-resize' },
  { dir: 'n', className: '-top-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { dir: 'ne', className: '-top-1.5 -right-1.5', cursor: 'nesw-resize' },
  { dir: 'e', className: 'top-1/2 -right-1.5 -translate-y-1/2', cursor: 'ew-resize' },
  { dir: 'se', className: '-bottom-1.5 -right-1.5', cursor: 'nwse-resize' },
  { dir: 's', className: '-bottom-1.5 left-1/2 -translate-x-1/2', cursor: 'ns-resize' },
  { dir: 'sw', className: '-bottom-1.5 -left-1.5', cursor: 'nesw-resize' },
  { dir: 'w', className: 'top-1/2 -left-1.5 -translate-y-1/2', cursor: 'ew-resize' },
];

const BOX_BG_COLORS = ['transparent', '#ffffff', '#eff6ff', '#fef9c3', '#ecfdf5', '#fef2f2', '#f1f5f9'];
const BOX_BORDER_COLORS = ['#2563eb', '#0f172a', '#dc2626', '#059669', '#d97706', '#94a3b8', 'transparent'];

export const WordFloatingLayer: React.FC<WordFloatingLayerProps> = ({
  objects,
  selectedId,
  pageWidthPx,
  lang,
  onSelect,
  onUpdate,
  onDuplicate,
  onDelete,
}) => {
  const [interaction, setInteraction] = useState<{
    mode: 'move' | 'resize' | 'rotate';
    id: string;
    dir?: HandleDir;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    centerX?: number;
    centerY?: number;
    startAngle?: number;
    origRotate?: number;
  } | null>(null);

  const onUpdateRef = useRef(onUpdate);
  onUpdateRef.current = onUpdate;

  useEffect(() => {
    if (!interaction) return;
    const onMove = (e: MouseEvent) => {
      if (interaction.mode === 'rotate' && interaction.centerX !== undefined && interaction.centerY !== undefined) {
        const curAngle = (Math.atan2(e.clientY - interaction.centerY, e.clientX - interaction.centerX) * 180) / Math.PI;
        let nextDeg = Math.round((interaction.origRotate || 0) + (curAngle - (interaction.startAngle || 0)));
        if (e.shiftKey) nextDeg = Math.round(nextDeg / 15) * 15;
        nextDeg = ((nextDeg + 180) % 360 + 360) % 360 - 180;
        onUpdateRef.current(interaction.id, { rotate: nextDeg });
        return;
      }

      const dx = e.clientX - interaction.startX;
      const dy = e.clientY - interaction.startY;
      if (interaction.mode === 'move') {
        onUpdateRef.current(interaction.id, {
          x: Math.max(0, Math.round(interaction.origX + dx)),
          y: Math.max(0, Math.round(interaction.origY + dy)),
        });
        return;
      }

      let x = interaction.origX;
      let y = interaction.origY;
      let w = interaction.origW;
      let h = interaction.origH;
      const dir = interaction.dir!;

      if (dir.includes('e')) w = Math.max(48, interaction.origW + dx);
      if (dir.includes('s')) h = Math.max(36, interaction.origH + dy);
      if (dir.includes('w')) {
        const nextW = Math.max(48, interaction.origW - dx);
        x = interaction.origX + (interaction.origW - nextW);
        w = nextW;
      }
      if (dir.includes('n')) {
        const nextH = Math.max(36, interaction.origH - dy);
        y = interaction.origY + (interaction.origH - nextH);
        h = nextH;
      }

      onUpdateRef.current(interaction.id, {
        x: Math.max(0, Math.round(x)),
        y: Math.max(0, Math.round(y)),
        w: Math.round(w),
        h: Math.round(h),
      });
    };

    const onUp = () => setInteraction(null);
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [interaction]);

  const startDrag = (e: React.MouseEvent, obj: WordFloatingObject) => {
    e.stopPropagation();
    onSelect(obj.id);
    setInteraction({
      mode: 'move',
      id: obj.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: obj.x,
      origY: obj.y,
      origW: obj.w,
      origH: obj.h,
    });
  };

  const startResize = (e: React.MouseEvent, obj: WordFloatingObject, dir: HandleDir) => {
    e.stopPropagation();
    e.preventDefault();
    onSelect(obj.id);
    setInteraction({
      mode: 'resize',
      id: obj.id,
      dir,
      startX: e.clientX,
      startY: e.clientY,
      origX: obj.x,
      origY: obj.y,
      origW: obj.w,
      origH: obj.h,
    });
  };

  const startRotate = (e: React.MouseEvent, obj: WordFloatingObject) => {
    e.stopPropagation();
    e.preventDefault();
    const boxEl = (e.currentTarget as HTMLElement).parentElement;
    if (!boxEl) return;
    const rect = boxEl.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const startAngle = (Math.atan2(e.clientY - centerY, e.clientX - centerX) * 180) / Math.PI;
    onSelect(obj.id);
    setInteraction({
      mode: 'rotate',
      id: obj.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: obj.x,
      origY: obj.y,
      origW: obj.w,
      origH: obj.h,
      centerX,
      centerY,
      startAngle,
      origRotate: obj.rotate || 0,
    });
  };

  const alignObject = (obj: WordFloatingObject, pos: 'left' | 'center' | 'right') => {
    const pad = 48;
    const x =
      pos === 'left'
        ? pad
        : pos === 'center'
        ? Math.max(0, Math.round((pageWidthPx - obj.w) / 2))
        : Math.max(0, Math.round(pageWidthPx - obj.w - pad));
    onUpdate(obj.id, { x });
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-20 overflow-visible">
      {objects.map((obj) => {
        const isSelected = obj.id === selectedId;
        const isTextual = obj.kind === 'textbox' || obj.kind === 'shape';
        return (
          <div
            key={obj.id}
            style={{
              position: 'absolute',
              left: `${obj.x}px`,
              top: `${obj.y}px`,
              width: `${obj.w}px`,
              height: `${obj.h}px`,
              zIndex: obj.zIndex || (isSelected ? 40 : 25),
              transform: obj.rotate ? `rotate(${obj.rotate}deg)` : undefined,
              opacity: obj.opacity ?? 1,
            }}
            onMouseDown={(e) => {
              e.stopPropagation();
              onSelect(obj.id);
            }}
            className={`pointer-events-auto group select-none ${
              isSelected ? 'ring-2 ring-blue-600 ring-offset-1' : 'hover:ring-1 hover:ring-blue-400/70'
            }`}
          >
            {/* Floating Object Contextual Inspector Toolbar (when selected) */}
            {isSelected && (
              <div
                data-no-export="true"
                onMouseDown={(e) => e.stopPropagation()}
                className="no-print absolute -top-11 left-0 flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-900 text-white shadow-xl border border-slate-700 whitespace-nowrap z-50"
              >
                <button
                  type="button"
                  onMouseDown={(e) => startDrag(e, obj)}
                  className="p-1 rounded hover:bg-slate-700 cursor-grab active:cursor-grabbing text-blue-300"
                  title={lang === 'vi' ? 'Kéo để di chuyển' : 'Drag to move'}
                >
                  <Move className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => alignObject(obj, 'left')}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Canh trái trang' : 'Align Left on Page'}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignObject(obj, 'center')}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Canh giữa trang' : 'Align Center on Page'}
                >
                  <AlignCenter className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => alignObject(obj, 'right')}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Canh phải trang' : 'Align Right on Page'}
                >
                  <AlignRight className="w-3.5 h-3.5" />
                </button>
                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => onUpdate(obj.id, { rotate: ((obj.rotate || 0) - 15) % 360 })}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Xoay trái 15°' : 'Rotate -15°'}
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate(obj.id, { rotate: ((obj.rotate || 0) + 15) % 360 })}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Xoay phải 15°' : 'Rotate +15°'}
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>

                {isTextual ? (
                  <>
                    <div className="w-px h-4 bg-slate-700 mx-0.5" />
                    {BOX_BG_COLORS.slice(0, 5).map((bg) => (
                      <button
                        key={bg}
                        type="button"
                        onClick={() => onUpdate(obj.id, { bg })}
                        className="w-3.5 h-3.5 rounded-sm border border-slate-500"
                        style={{ backgroundColor: bg === 'transparent' ? '#334155' : bg }}
                        title="Background"
                      />
                    ))}
                    <div className="w-px h-4 bg-slate-700 mx-0.5" />
                    {BOX_BORDER_COLORS.slice(0, 4).map((bc) => (
                      <button
                        key={bc}
                        type="button"
                        onClick={() =>
                          onUpdate(obj.id, {
                            borderColor: bc,
                            borderStyle: bc === 'transparent' ? 'none' : 'solid',
                          })
                        }
                        className="w-3.5 h-3.5 rounded-full border border-white/70"
                        style={{ backgroundColor: bc }}
                        title="Border Color"
                      />
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate(obj.id, {
                          borderStyle: obj.borderStyle === 'dashed' ? 'solid' : 'dashed',
                        })
                      }
                      className="px-1.5 py-0.5 text-[10px] rounded bg-slate-800 hover:bg-slate-700"
                      title="Toggle Dashed Border"
                    >
                      ---
                    </button>
                  </>
                ) : (
                  <>
                    <div className="w-px h-4 bg-slate-700 mx-0.5" />
                    <button
                      type="button"
                      onClick={() => onUpdate(obj.id, { rounded: obj.rounded ? 0 : 12 })}
                      className="px-1.5 py-0.5 text-[10px] rounded bg-slate-800 hover:bg-slate-700"
                      title={lang === 'vi' ? 'Bo góc ảnh' : 'Rounded corners'}
                    >
                      {lang === 'vi' ? 'Bo góc' : 'Round'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdate(obj.id, { shadow: !obj.shadow })}
                      className="px-1.5 py-0.5 text-[10px] rounded bg-slate-800 hover:bg-slate-700"
                      title={lang === 'vi' ? 'Đổ bóng' : 'Shadow'}
                    >
                      {lang === 'vi' ? 'Bóng' : 'Shadow'}
                    </button>
                    <input
                      type="range"
                      min={0.2}
                      max={1}
                      step={0.05}
                      value={obj.opacity ?? 1}
                      onChange={(e) => onUpdate(obj.id, { opacity: Number(e.target.value) })}
                      className="w-14 accent-blue-500"
                      title={lang === 'vi' ? 'Độ mờ' : 'Opacity'}
                    />
                  </>
                )}

                <div className="w-px h-4 bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={() => onUpdate(obj.id, { zIndex: (obj.zIndex ?? 25) < 10 ? 35 : 5 })}
                  className={`px-1.5 py-0.5 text-[10px] rounded font-medium ${
                    (obj.zIndex ?? 25) < 10 ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                  title={lang === 'vi' ? 'Wrap Text: Nằm sau chữ (Behind Text) hoặc Đè lên chữ (In Front)' : 'Wrap Text: Behind Text / In Front of Text'}
                >
                  {(obj.zIndex ?? 25) < 10 ? (lang === 'vi' ? 'Sau chữ' : 'Behind') : (lang === 'vi' ? 'Trên chữ' : 'In Front')}
                </button>
                <button
                  type="button"
                  onClick={() => onUpdate(obj.id, { zIndex: (obj.zIndex || 25) + 5 })}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Đưa lên trên' : 'Bring Forward'}
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDuplicate(obj.id)}
                  className="p-1 rounded hover:bg-slate-700"
                  title={lang === 'vi' ? 'Nhân bản' : 'Duplicate'}
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(obj.id)}
                  className="p-1 rounded hover:bg-red-600 text-red-300 hover:text-white"
                  title={lang === 'vi' ? 'Xóa đối tượng' : 'Delete'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Body of Floating Object */}
            {isTextual ? (
              <div
                onMouseDown={(e) => {
                  // Only drag when clicking border/header area or non-textarea
                  if ((e.target as HTMLElement).tagName !== 'TEXTAREA') {
                    startDrag(e, obj);
                  }
                }}
                style={{
                  width: '100%',
                  height: '100%',
                  backgroundColor: obj.bg || '#ffffff',
                  borderColor: obj.borderColor || '#2563eb',
                  borderWidth: obj.borderStyle === 'none' ? 0 : `${obj.borderWidth ?? 1.5}px`,
                  borderStyle: obj.borderStyle || 'solid',
                  borderRadius:
                    obj.shapeKind === 'pill'
                      ? '999px'
                      : `${obj.rounded ?? (obj.shapeKind === 'rounded' ? 12 : 4)}px`,
                }}
                className={`flex flex-col overflow-hidden ${obj.shadow ? 'shadow-md' : ''}`}
              >
                <div
                  data-no-export="true"
                  onMouseDown={(e) => startDrag(e, obj)}
                  className="no-print h-3.5 bg-blue-500/10 hover:bg-blue-500/20 cursor-grab active:cursor-grabbing flex items-center justify-center shrink-0"
                  title={lang === 'vi' ? 'Kéo thanh này để di chuyển Textbox' : 'Drag handle to move Textbox'}
                >
                  <div className="w-7 h-1 rounded-full bg-blue-400/70" />
                </div>
                <textarea
                  value={obj.text || ''}
                  onChange={(e) => onUpdate(obj.id, { text: e.target.value })}
                  placeholder={lang === 'vi' ? 'Nhập nội dung Textbox...' : 'Type inside textbox...'}
                  style={{
                    color: obj.textColor || '#0f172a',
                    fontSize: `${obj.fontSize || 13}px`,
                    fontFamily: resolveFontCss(obj.fontFamily || 'Plus Jakarta Sans'),
                    textAlign: obj.align || 'left',
                  }}
                  className="flex-1 w-full h-full resize-none bg-transparent px-3 py-1.5 focus:outline-none leading-relaxed"
                />
              </div>
            ) : (
              <div
                onMouseDown={(e) => startDrag(e, obj)}
                style={{
                  width: '100%',
                  height: '100%',
                  borderRadius: `${obj.rounded ?? 0}px`,
                  border:
                    obj.borderStyle && obj.borderStyle !== 'none'
                      ? `${obj.borderWidth ?? 2}px ${obj.borderStyle} ${obj.borderColor || '#2563eb'}`
                      : undefined,
                }}
                className={`cursor-move overflow-hidden ${obj.shadow ? 'shadow-lg' : ''}`}
              >
                <img
                  src={obj.imageUrl}
                  alt={obj.kind}
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none select-none"
                />
              </div>
            )}

            {/* Interactive Top Circular Drag-to-Rotate Handle (Microsoft Word style) */}
            {isSelected && (
              <div
                data-no-export="true"
                onMouseDown={(e) => startRotate(e, obj)}
                title={lang === 'vi' ? 'Kéo xoay tự do (giữ Shift để xoay theo bước 15°)' : 'Drag to rotate freely (hold Shift for 15° snap)'}
                className="no-print absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center cursor-grab active:cursor-grabbing z-50"
              >
                <div className="w-5 h-5 rounded-full bg-blue-600 hover:bg-blue-700 text-white border-2 border-white shadow flex items-center justify-center">
                  <RotateCw className="w-2.5 h-2.5" />
                </div>
                <div className="w-0.5 h-3 bg-blue-500" />
              </div>
            )}

            {/* 8 Interactive Corner & Edge Resize Handles */}
            {isSelected &&
              HANDLES.map((h) => (
                <div
                  key={h.dir}
                  data-no-export="true"
                  onMouseDown={(e) => startResize(e, obj, h.dir)}
                  style={{ cursor: h.cursor }}
                  className={`no-print absolute ${h.className} w-3 h-3 bg-white border-2 border-blue-600 rounded-sm shadow z-50 hover:scale-125 transition-transform`}
                />
              ))}

            {/* Live Dimension & Angle Pill while selected */}
            {isSelected && (
              <div
                data-no-export="true"
                className="no-print absolute -bottom-6 right-0 px-1.5 py-0.5 rounded bg-slate-900/90 text-[10px] font-mono text-white pointer-events-none whitespace-nowrap"
              >
                {Math.round(obj.w)} × {Math.round(obj.h)} px{obj.rotate ? ` · ${obj.rotate}°` : ''}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
