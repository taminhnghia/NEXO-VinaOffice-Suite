import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Eraser,
  LayoutGrid,
  MousePointer2,
  PenTool,
  Play,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AppLanguage, OfficeDocument, SlideElement, SlideItem, WordPayload } from '../types';

// ============================================================================
// 1. SMART AUTO-LAYOUT DESIGNER (TIMELINE / SWOT / FUNNEL / 2-COL / KPI)
// ============================================================================
interface SlideAutoLayoutModalProps {
  lang: AppLanguage;
  wordDocs?: OfficeDocument[];
  onApplyLayoutSlide: (slide: SlideItem, mode: 'replace' | 'append') => void;
  onClose: () => void;
}

type AgencyLayoutType = 'timeline' | 'swot' | 'funnel' | 'compare' | 'kpi';

export const SlideAutoLayoutModal: React.FC<SlideAutoLayoutModalProps> = ({
  lang,
  wordDocs = [],
  onApplyLayoutSlide,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [layoutType, setLayoutType] = useState<AgencyLayoutType>('timeline');
  const [slideTitle, setSlideTitle] = useState(
    isVi ? 'Lộ trình Triển khai Chuyển đổi Số 4 Quý' : '4-Quarter Digital Transformation Roadmap'
  );
  const [rawPoints, setRawPoints] = useState(
    isVi
      ? 'Q1: Chuẩn hóa dữ liệu & triển khai VinaDoc NĐ 30\nQ2: Tự động hóa báo cáo KPI trên VinaSheet\nQ3: Đồng bộ phê duyệt VinaFlow & ký số SHA-256\nQ4: Tối ưu năng suất toàn doanh nghiệp tăng 45%'
      : 'Q1: Standardize documents & templates\nQ2: Automate KPI spreadsheets\nQ3: Roll out multi-level approval flows\nQ4: Scale enterprise productivity +45%'
  );

  const parsedLines = useMemo(
    () =>
      rawPoints
        .split(/\n+/)
        .map((l) => l.replace(/^[\-\*\•\d\.\)\s]+/, '').trim())
        .filter(Boolean)
        .slice(0, 6),
    [rawPoints]
  );

  const importFromWordDoc = (docId: string) => {
    const d = wordDocs.find((x) => x.id === docId);
    if (!d) return;
    setSlideTitle(d.title);
    const div = document.createElement('div');
    div.innerHTML = (d.payload as WordPayload)?.html || '';
    const items = Array.from(div.querySelectorAll('h2,h3,li,p'))
      .map((el) => (el.textContent || '').replace(/\s+/g, ' ').trim())
      .filter((s) => s.length > 8 && s.length < 140)
      .slice(0, 4);
    if (items.length > 0) setRawPoints(items.join('\n'));
  };

  const buildDesignedSlide = (): SlideItem => {
    const pts = parsedLines.length > 0 ? parsedLines : ['Mục 1', 'Mục 2', 'Mục 3', 'Mục 4'];
    const uid = `al_${Date.now()}`;
    const elements: SlideElement[] = [
      {
        id: `${uid}_h`,
        type: 'heading',
        x: 6,
        y: 6,
        w: 88,
        h: 12,
        content: slideTitle.trim() || 'Slide Thiết kế Tự động',
        fontSize: 28,
        bold: true,
        align: 'left',
      },
    ];

    if (layoutType === 'timeline') {
      const n = Math.min(4, Math.max(2, pts.length));
      const cardW = Math.floor(84 / n);
      const colors = ['#1d4ed8', '#0284c7', '#059669', '#d97706'];
      for (let i = 0; i < n; i++) {
        elements.push({
          id: `${uid}_t_${i}`,
          type: 'shape',
          shapeKind: 'rounded',
          x: 6 + i * (cardW + 1.5),
          y: 26,
          w: cardW,
          h: 56,
          content: `0${i + 1}\n${pts[i] || ''}`,
          bg: colors[i % colors.length],
          color: '#ffffff',
          fontSize: 15,
          bold: true,
          align: 'left',
          borderRadius: 12,
        });
      }
    } else if (layoutType === 'swot') {
      const labels = ['S · Điểm mạnh (Strengths)', 'W · Điểm yếu (Weaknesses)', 'O · Cơ hội (Opportunities)', 'T · Thách thức (Threats)'];
      const bgs = ['#059669', '#d97706', '#2563eb', '#dc2626'];
      const coords = [
        { x: 6, y: 22 },
        { x: 51, y: 22 },
        { x: 6, y: 56 },
        { x: 51, y: 56 },
      ];
      coords.forEach((c, i) => {
        elements.push({
          id: `${uid}_sw_${i}`,
          type: 'shape',
          shapeKind: 'rounded',
          x: c.x,
          y: c.y,
          w: 43,
          h: 31,
          content: `${labels[i]}\n${pts[i] || 'Bổ sung phân tích chi tiết...'}`,
          bg: bgs[i],
          color: '#ffffff',
          fontSize: 14,
          bold: true,
          align: 'left',
          borderRadius: 10,
        });
      });
    } else if (layoutType === 'funnel') {
      const n = Math.min(4, Math.max(3, pts.length));
      const bgs = ['#1e3a8a', '#1d4ed8', '#0284c7', '#059669'];
      for (let i = 0; i < n; i++) {
        const w = 82 - i * 14;
        const x = 9 + i * 7;
        elements.push({
          id: `${uid}_fn_${i}`,
          type: 'shape',
          shapeKind: 'rounded',
          x,
          y: 23 + i * 16.5,
          w,
          h: 14,
          content: `Tầng ${i + 1}: ${pts[i] || ''}`,
          bg: bgs[i % bgs.length],
          color: '#ffffff',
          fontSize: 15,
          bold: true,
          align: 'center',
          borderRadius: 8,
        });
      }
    } else if (layoutType === 'compare') {
      const half = Math.ceil(pts.length / 2);
      const leftPts = pts.slice(0, half);
      const rightPts = pts.slice(half);
      elements.push(
        {
          id: `${uid}_c1`,
          type: 'shape',
          shapeKind: 'rounded',
          x: 6,
          y: 23,
          w: 42,
          h: 64,
          content: `PHƯƠNG ÁN A / HIỆN TRẠNG\n• ${leftPts.join('\n• ')}`,
          bg: '#1e293b',
          color: '#ffffff',
          fontSize: 15,
          align: 'left',
          borderRadius: 12,
        },
        {
          id: `${uid}_c2`,
          type: 'shape',
          shapeKind: 'rounded',
          x: 52,
          y: 23,
          w: 42,
          h: 64,
          content: `PHƯƠNG ÁN B / ĐỀ XUẤT MỚI\n• ${(rightPts.length ? rightPts : leftPts).join('\n• ')}`,
          bg: '#047857',
          color: '#ffffff',
          fontSize: 15,
          align: 'left',
          borderRadius: 12,
        }
      );
    } else {
      // KPI 3 cards + takeaway
      const kpis = pts.slice(0, 3);
      kpis.forEach((line, i) => {
        const parts = line.split(/[:\-–]/);
        elements.push({
          id: `${uid}_kp_${i}`,
          type: 'kpi',
          x: 6 + i * 30,
          y: 24,
          w: 28,
          h: 34,
          content: parts.length > 1 ? parts[0].trim() : `KPI #${i + 1}`,
          subContent: parts.length > 1 ? parts.slice(1).join(' ').trim() : line,
          fontSize: 28,
          bold: true,
          align: 'center',
        });
      });
      elements.push({
        id: `${uid}_kp_note`,
        type: 'text',
        x: 6,
        y: 65,
        w: 88,
        h: 20,
        content: pts[3] || (isVi ? 'Kết luận điều hành: Tập trung nguồn lực hoàn thành mục tiêu trọng tâm.' : 'Executive takeaway.'),
        fontSize: 16,
        align: 'left',
      });
    }

    return {
      id: `slide_${Date.now()}`,
      title: slideTitle.trim() || 'Auto-Layout Slide',
      layout: layoutType === 'kpi' ? 'kpi' : layoutType === 'compare' ? 'two-column' : 'blank',
      speakerNotes: `Kịch bản thuyết trình cho "${slideTitle}":\n${pts.map((p, i) => `${i + 1}. Nhấn mạnh: ${p}`).join('\n')}`,
      elements,
    };
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-[11px] font-semibold text-orange-600 dark:text-orange-400">VinaSlide Auto-Layout Agency</div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {isVi ? 'Tự động Dàn trang Đồ họa Chuyên nghiệp 1 Chạm' : '1-Click Agency Slide Auto-Layout'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-900 dark:hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Layout Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {(
              [
                { id: 'timeline', label: 'Timeline 4 mốc' },
                { id: 'swot', label: 'Ma trận SWOT' },
                { id: 'funnel', label: 'Phễu Funnel' },
                { id: 'compare', label: 'So sánh 2 cột' },
                { id: 'kpi', label: 'Thẻ KPI 3 cột' },
              ] as const
            ).map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => setLayoutType(it.id)}
                className={`px-2.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors ${
                  layoutType === it.id
                    ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:border-slate-300'
                }`}
              >
                <LayoutGrid className="w-4 h-4 mx-auto mb-1 opacity-80" />
                <div className="truncate">{it.label}</div>
              </button>
            ))}
          </div>

          {wordDocs.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500 font-medium">{isVi ? 'Hoặc kéo nội dung từ VinaDoc:' : 'Pull from VinaDoc:'}</span>
              <select
                defaultValue=""
                onChange={(e) => e.target.value && importFromWordDoc(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="">-- {isVi ? 'Chọn tài liệu VinaDoc' : 'Select VinaDoc'} --</option>
                {wordDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Tiêu đề Slide' : 'Slide Heading'}
              </label>
              <input
                value={slideTitle}
                onChange={(e) => setSlideTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                {isVi ? 'Các ý chính (mỗi dòng 1 ý — tối đa 4–6 ý)' : 'Key Points (one per line)'}
              </label>
              <textarea
                rows={5}
                value={rawPoints}
                onChange={(e) => setRawPoints(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white leading-relaxed"
              />
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex flex-wrap justify-end gap-2 bg-slate-50/70 dark:bg-slate-950/30">
          <button
            type="button"
            onClick={() => {
              onApplyLayoutSlide(buildDesignedSlide(), 'replace');
              onClose();
            }}
            className="px-3.5 py-2 rounded-lg border border-orange-300 dark:border-orange-800 text-orange-700 dark:text-orange-300 hover:bg-orange-50 text-xs font-semibold"
          >
            {isVi ? 'Áp dụng lên Slide hiện tại' : 'Replace Current Slide'}
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyLayoutSlide(buildDesignedSlide(), 'append');
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
          >
            <Wand2 className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thêm thành Slide mới' : 'Add as New Slide'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 2. PRESENTER STUDIO (LASER POINTER + LIVE HIGHLIGHTER + TIMER + TALKING SCRIPT)
// ============================================================================
interface PresenterStudioOverlayProps {
  lang: AppLanguage;
  deckTitle: string;
  slides: SlideItem[];
  initialSlideIndex: number;
  themeBgClass: string;
  themeTextClass: string;
  onUpdateSpeakerNotes: (slideIndex: number, notes: string) => void;
  onClose: () => void;
}

export const PresenterStudioOverlay: React.FC<PresenterStudioOverlayProps> = ({
  lang,
  deckTitle,
  slides,
  initialSlideIndex,
  themeBgClass,
  themeTextClass,
  onUpdateSpeakerNotes,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [idx, setIdx] = useState(Math.max(0, Math.min(slides.length - 1, initialSlideIndex)));
  const [tool, setTool] = useState<'laser' | 'pen'>('laser');
  const [penColor, setPenColor] = useState('#ef4444');
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);
  const [targetMinutes, setTargetMinutes] = useState(10);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);

  const drawCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' || e.key === ' ') setIdx((i) => Math.min(slides.length - 1, i + 1));
      else if (e.key === 'ArrowLeft') setIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [slides.length, onClose]);

  const clearDrawing = () => {
    const c = drawCanvasRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    ctx?.clearRect(0, 0, c.width, c.height);
  };

  useEffect(() => {
    clearDrawing();
  }, [idx]);

  const slide = slides[idx];
  const nextSlide = slides[idx + 1];
  const remainingSec = Math.max(0, targetMinutes * 60 - elapsedSec);
  const fmtClock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleGenerateScript = () => {
    if (!slide) return;
    const texts = (slide.elements || [])
      .map((el) => [el.content, el.subContent].filter(Boolean).join(' — '))
      .filter(Boolean);
    const script = isVi
      ? `Mở đầu (15 giây): Kính thưa Quý vị, trên slide số ${idx + 1} "${slide.title}", tôi xin nhấn mạnh các điểm trọng tâm sau:\n${texts
          .map((t, i) => `• Ý ${i + 1}: ${t.replace(/\n/g, ' ')}`)
          .join('\n')}\nChuyển tiếp: ${nextSlide ? `Tiếp theo chúng ta cùng đi vào phần "${nextSlide.title}".` : 'Xin cảm ơn Quý vị đã lắng nghe và mời đặt câu hỏi.'}`
      : `Opening (15s): On slide ${idx + 1} "${slide.title}", let's highlight these key takeaways:\n${texts
          .map((t, i) => `• Point ${i + 1}: ${t.replace(/\n/g, ' ')}`)
          .join('\n')}`;
    onUpdateSpeakerNotes(idx, script);
  };

  const getRelPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
      pctX: ((e.clientX - rect.left) / rect.width) * 100,
      pctY: ((e.clientY - rect.top) / rect.height) * 100,
    };
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950 text-white flex flex-col">
      {/* Top Studio Bar */}
      <div className="px-4 py-2.5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-900">
        <div className="flex items-center gap-3">
          <span className="text-xs font-bold text-orange-400">Presenter Studio</span>
          <span className="text-xs text-slate-300 truncate max-w-[260px]">{deckTitle}</span>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            Slide {idx + 1} / {slides.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Laser vs Pen */}
          <div className="flex items-center rounded-lg border border-slate-700 overflow-hidden text-xs">
            <button
              type="button"
              onClick={() => setTool('laser')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold ${
                tool === 'laser' ? 'bg-rose-600 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <MousePointer2 className="w-3.5 h-3.5" />
              <span>Laser</span>
            </button>
            <button
              type="button"
              onClick={() => setTool('pen')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold ${
                tool === 'pen' ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>{isVi ? 'Bút vẽ' : 'Pen'}</span>
            </button>
          </div>

          {tool === 'pen' && (
            <div className="flex items-center gap-1">
              {['#ef4444', '#facc15', '#22c55e', '#38bdf8'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setPenColor(c)}
                  className={`w-5 h-5 rounded-full border-2 ${penColor === c ? 'border-white scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
              <button
                type="button"
                onClick={clearDrawing}
                className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                title={isVi ? 'Xóa nét vẽ' : 'Clear Ink'}
              >
                <Eraser className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Countdown Timer */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono tabular-nums">
            <Clock className={`w-3.5 h-3.5 ${remainingSec < 60 ? 'text-rose-400' : 'text-emerald-400'}`} />
            <span className={remainingSec < 60 ? 'text-rose-400 font-bold' : 'text-white'}>{fmtClock(remainingSec)}</span>
            <select
              value={targetMinutes}
              onChange={(e) => {
                setTargetMinutes(Number(e.target.value));
                setElapsedSec(0);
              }}
              className="bg-transparent text-slate-300 text-[11px] outline-none"
            >
              <option value={5} className="bg-slate-900">5m</option>
              <option value={10} className="bg-slate-900">10m</option>
              <option value={15} className="bg-slate-900">15m</option>
              <option value={30} className="bg-slate-900">30m</option>
            </select>
            <button type="button" onClick={() => setTimerRunning((v) => !v)} className="text-slate-300 hover:text-white">
              <Play className="w-3 h-3" />
            </button>
            <button type="button" onClick={() => setElapsedSec(0)} className="text-slate-300 hover:text-white">
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
          >
            <X className="w-3.5 h-3.5" />
            <span>{isVi ? 'Thoát (Esc)' : 'Exit'}</span>
          </button>
        </div>
      </div>

      {/* Main Presenter Split */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4">
        {/* Live Slide Stage with Laser & Ink */}
        <div className="lg:col-span-8 flex flex-col justify-center items-center gap-3 min-h-0">
          <div className={`relative w-full aspect-video max-h-[68vh] rounded-xl overflow-hidden shadow-2xl border border-slate-700 ${themeBgClass} ${themeTextClass}`}>
            {slide?.elements?.map((el) => (
              <div
                key={el.id}
                style={{
                  position: 'absolute',
                  left: `${el.x}%`,
                  top: `${el.y}%`,
                  width: `${el.w}%`,
                  height: `${el.h}%`,
                  backgroundColor: el.bg || undefined,
                  color: el.color || undefined,
                  borderRadius: el.borderRadius ? `${el.borderRadius}px` : undefined,
                  textAlign: el.align || 'left',
                  fontSize: `${Math.max(12, Math.round((el.fontSize || 16) * 0.9))}px`,
                  fontWeight: el.bold ? 700 : 400,
                }}
                className="p-2 overflow-hidden whitespace-pre-wrap leading-snug"
              >
                {el.type === 'kpi' ? (
                  <div className="h-full flex flex-col items-center justify-center rounded-xl bg-white/10 border border-white/20 p-2">
                    <div className="text-2xl font-extrabold tabular-nums">{el.content}</div>
                    {el.subContent && <div className="text-xs opacity-85 mt-1">{el.subContent}</div>}
                  </div>
                ) : (
                  <div>{el.content}</div>
                )}
              </div>
            ))}

            {/* Interactive Drawing & Laser Canvas Layer */}
            <canvas
              ref={drawCanvasRef}
              width={1280}
              height={720}
              onPointerDown={(e) => {
                if (tool !== 'pen') return;
                isDrawingRef.current = true;
                const pt = getRelPoint(e);
                const ctx = e.currentTarget.getContext('2d');
                if (ctx) {
                  ctx.strokeStyle = penColor;
                  ctx.lineWidth = 5;
                  ctx.lineCap = 'round';
                  ctx.beginPath();
                  ctx.moveTo(pt.x, pt.y);
                }
              }}
              onPointerMove={(e) => {
                const pt = getRelPoint(e);
                if (tool === 'laser') {
                  setLaserPos({ x: pt.pctX, y: pt.pctY });
                  return;
                }
                if (!isDrawingRef.current) return;
                const ctx = e.currentTarget.getContext('2d');
                if (ctx) {
                  ctx.lineTo(pt.x, pt.y);
                  ctx.stroke();
                }
              }}
              onPointerUp={() => {
                isDrawingRef.current = false;
              }}
              onPointerLeave={() => {
                isDrawingRef.current = false;
                setLaserPos(null);
              }}
              className="absolute inset-0 w-full h-full z-20 cursor-crosshair touch-none"
            />

            {/* Glowing Red Virtual Laser Dot */}
            {tool === 'laser' && laserPos && (
              <div
                style={{ left: `${laserPos.x}%`, top: `${laserPos.y}%` }}
                className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 w-4 h-4 rounded-full bg-red-500 shadow-[0_0_16px_6px_rgba(239,68,68,0.85)] ring-2 ring-white/80"
              />
            )}
          </div>

          {/* Slide Navigation Controls */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIdx((i) => Math.max(0, i - 1))}
              disabled={idx === 0}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>{isVi ? 'Slide trước' : 'Previous'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIdx((i) => Math.min(slides.length - 1, i + 1))}
              disabled={idx >= slides.length - 1}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-xs font-semibold"
            >
              <span>{isVi ? 'Slide tiếp theo' : 'Next Slide'}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Speaker Notes & Next Slide Column */}
        <div className="lg:col-span-4 flex flex-col gap-3 min-h-0">
          <div className="flex-1 rounded-xl border border-slate-800 bg-slate-900 p-4 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="text-xs font-bold text-slate-200">
                {isVi ? 'Ghi chú & Kịch bản Diễn giả' : 'Speaker Notes & Script'}
              </span>
              <button
                type="button"
                onClick={handleGenerateScript}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-600/20 border border-orange-500/40 text-orange-300 hover:bg-orange-600/30 text-[11px] font-semibold"
              >
                <Sparkles className="w-3 h-3" />
                <span>{isVi ? 'Tự tạo lời thoại' : 'Auto Script'}</span>
              </button>
            </div>
            <textarea
              value={slide?.speakerNotes || ''}
              onChange={(e) => onUpdateSpeakerNotes(idx, e.target.value)}
              placeholder={isVi ? 'Nhập lời thoại thuyết trình hoặc bấm "Tự tạo lời thoại"...' : 'Speaker notes...'}
              className="flex-1 w-full bg-slate-950/60 border border-slate-800 rounded-lg p-3 text-sm leading-relaxed text-slate-100 outline-none resize-none"
            />
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900 p-3.5">
            <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
              {isVi ? 'Tiếp theo (Next Slide Preview)' : 'Up Next'}
            </div>
            {nextSlide ? (
              <div className="text-xs font-bold text-white truncate">
                #{idx + 2}. {nextSlide.title}
              </div>
            ) : (
              <div className="text-xs text-slate-500">{isVi ? 'Đây là trang cuối cùng của bài thuyết trình.' : 'End of presentation.'}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
