import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  GitBranch,
  KanbanSquare,
  LayoutGrid,
  Plus,
  Presentation,
  StickyNote,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { AppLanguage, PptPayload, SlideElement, SlideItem } from '../types';
import { getActiveBrandKit } from '../utils/brandKitStore';

interface VinaBoardModalProps {
  lang: AppLanguage;
  onCreatePptDoc: (title: string, payload: PptPayload, folder?: string) => void;
  onOpenVinaTask?: () => void;
  onClose: () => void;
}

type CardColor = 'amber' | 'sky' | 'emerald' | 'rose' | 'violet' | 'slate';

interface BoardNode {
  id: string;
  kind: 'sticky' | 'node';
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  body: string;
  color: CardColor;
  parentId?: string;
}

const BOARD_STORAGE_KEY = 'vinaoffice_vinaboard_v1';
const VINATASK_KEY = 'vinaoffice_vinatask_sprint_v1';

const COLOR_STYLES: Record<
  CardColor,
  { bg: string; border: string; hexBg: string; hexBorder: string; hexText: string }
> = {
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    border: 'border-amber-300 dark:border-amber-700',
    hexBg: '#fef3c7',
    hexBorder: '#f59e0b',
    hexText: '#78350f',
  },
  sky: {
    bg: 'bg-sky-50 dark:bg-sky-950/50',
    border: 'border-sky-300 dark:border-sky-700',
    hexBg: '#e0f2fe',
    hexBorder: '#0284c7',
    hexText: '#0c4a6e',
  },
  emerald: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    border: 'border-emerald-300 dark:border-emerald-700',
    hexBg: '#d1fae5',
    hexBorder: '#059669',
    hexText: '#064e3b',
  },
  rose: {
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    border: 'border-rose-300 dark:border-rose-700',
    hexBg: '#ffe4e6',
    hexBorder: '#e11d48',
    hexText: '#881337',
  },
  violet: {
    bg: 'bg-violet-50 dark:bg-violet-950/50',
    border: 'border-violet-300 dark:border-violet-700',
    hexBg: '#ede9fe',
    hexBorder: '#7c3aed',
    hexText: '#4c1d95',
  },
  slate: {
    bg: 'bg-white dark:bg-slate-800',
    border: 'border-slate-300 dark:border-slate-600',
    hexBg: '#f8fafc',
    hexBorder: '#475569',
    hexText: '#0f172a',
  },
};

const MINDMAP_PRESET: BoardNode[] = [
  {
    id: 'n_root',
    kind: 'node',
    x: 340,
    y: 190,
    w: 220,
    h: 96,
    title: 'Kế hoạch Tăng trưởng Q3',
    body: 'Mục tiêu doanh thu +35% & tự động hóa quy trình',
    color: 'sky',
  },
  {
    id: 'n_b1',
    kind: 'sticky',
    x: 60,
    y: 50,
    w: 210,
    h: 112,
    title: 'Sản phẩm & Trải nghiệm',
    body: 'Ra mắt bộ công cụ tự động hóa & tối ưu tốc độ tải',
    color: 'emerald',
    parentId: 'n_root',
  },
  {
    id: 'n_b2',
    kind: 'sticky',
    x: 630,
    y: 50,
    w: 210,
    h: 112,
    title: 'Kinh doanh B2B',
    body: 'Chốt 25 doanh nghiệp SME dùng gói trọn năm',
    color: 'amber',
    parentId: 'n_root',
  },
  {
    id: 'n_b3',
    kind: 'sticky',
    x: 60,
    y: 330,
    w: 210,
    h: 112,
    title: 'Vận hành & Pháp chế',
    body: 'Chuẩn hóa hợp đồng mẫu & cảnh báo công nợ tự động',
    color: 'violet',
    parentId: 'n_root',
  },
  {
    id: 'n_b4',
    kind: 'sticky',
    x: 630,
    y: 330,
    w: 210,
    h: 112,
    title: 'Truyền thông & CSKH',
    body: 'Tổ chức webinar hướng dẫn 0đ & khảo sát hài lòng',
    color: 'rose',
    parentId: 'n_root',
  },
];

const SWOT_PRESET: BoardNode[] = [
  { id: 'sw_s', kind: 'sticky', x: 70, y: 50, w: 360, h: 170, title: 'Điểm mạnh (Strengths)', body: 'Tích hợp 70+ tiện ích 0đ, chạy mượt tiếng Việt, bảo mật dữ liệu nội bộ.', color: 'emerald' },
  { id: 'sw_w', kind: 'sticky', x: 470, y: 50, w: 360, h: 170, title: 'Điểm yếu (Weaknesses)', body: 'Người mới cần gợi ý theo nghề nghiệp để làm quen nhanh hơn.', color: 'rose' },
  { id: 'sw_o', kind: 'sticky', x: 70, y: 260, w: 360, h: 170, title: 'Cơ hội (Opportunities)', body: 'Doanh nghiệp SME đẩy mạnh chuyển đổi số, tối ưu chi phí phần mềm.', color: 'sky' },
  { id: 'sw_t', kind: 'sticky', x: 470, y: 260, w: 360, h: 170, title: 'Thách thức (Threats)', body: 'Thói quen sử dụng công cụ cũ của nhân sự truyền thống.', color: 'amber' },
];

const ROADMAP_PRESET: BoardNode[] = [
  { id: 'rm_1', kind: 'node', x: 40, y: 150, w: 190, h: 140, title: 'Quý I · Khởi tạo', body: 'Chuẩn hóa Brand Kit, kho mẫu công văn & bảng tính.', color: 'sky' },
  { id: 'rm_2', kind: 'node', x: 265, y: 150, w: 190, h: 140, title: 'Quý II · Tăng tốc', body: 'Triển khai VinaCRM & ký số hàng loạt cho khách hàng.', color: 'emerald', parentId: 'rm_1' },
  { id: 'rm_3', kind: 'node', x: 490, y: 150, w: 190, h: 140, title: 'Quý III · Tự động', body: 'Kết nối báo cáo tài chính → Slide họp Ban Giám đốc.', color: 'amber', parentId: 'rm_2' },
  { id: 'rm_4', kind: 'node', x: 715, y: 150, w: 190, h: 140, title: 'Quý IV · Mở rộng', body: 'Mở rộng đội ngũ & kiểm soát dòng tiền theo thời gian thực.', color: 'violet', parentId: 'rm_3' },
];

function loadBoardNodes(): BoardNode[] {
  try {
    const raw = localStorage.getItem(BOARD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return MINDMAP_PRESET;
}

export const VinaBoardModal: React.FC<VinaBoardModalProps> = ({
  lang,
  onCreatePptDoc,
  onOpenVinaTask,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const brandKit = getActiveBrandKit();

  const [boardTitle, setBoardTitle] = useState(
    isVi ? 'Bảng trắng Tư duy & Sơ đồ Kế hoạch' : 'VinaBoard Strategy & Mindmap'
  );
  const [nodes, setNodes] = useState<BoardNode[]>(() => loadBoardNodes());
  const [selectedId, setSelectedId] = useState<string | null>(nodes[0]?.id || null);
  const [zoom, setZoom] = useState(1);
  const [statusMsg, setStatusMsg] = useState('');

  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BOARD_STORAGE_KEY, JSON.stringify(nodes));
    } catch {
      // ignore
    }
  }, [nodes]);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      const dx = (e.clientX - d.startX) / zoom;
      const dy = (e.clientY - d.startY) / zoom;
      setNodes((prev) =>
        prev.map((n) =>
          n.id === d.id ? { ...n, x: Math.max(12, Math.round(d.origX + dx)), y: Math.max(12, Math.round(d.origY + dy)) } : n
        )
      );
    };
    const onUp = () => {
      dragRef.current = null;
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [zoom]);

  const addCard = (kind: 'sticky' | 'node', connectToSelected = false) => {
    const parent = connectToSelected ? nodes.find((n) => n.id === selectedId) : undefined;
    const colors: CardColor[] = ['amber', 'sky', 'emerald', 'violet', 'rose'];
    const nextColor = colors[nodes.length % colors.length];
    const newNode: BoardNode = {
      id: `vb_${Date.now()}`,
      kind,
      x: parent ? Math.min(820, parent.x + 240) : 120 + (nodes.length % 4) * 55,
      y: parent ? Math.max(30, parent.y + (nodes.length % 2 === 0 ? -90 : 90)) : 80 + (nodes.length % 4) * 45,
      w: 215,
      h: 116,
      title: kind === 'sticky' ? (isVi ? 'Ý tưởng mới' : 'New Sticky') : isVi ? 'Nhánh mới' : 'New Branch',
      body: isVi ? 'Nhập nội dung chi tiết...' : 'Add details...',
      color: nextColor,
      parentId: parent?.id,
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedId(newNode.id);
  };

  const handleExportPng = () => {
    const canvas = document.createElement('canvas');
    const maxX = Math.max(980, ...nodes.map((n) => n.x + n.w + 60));
    const maxY = Math.max(580, ...nodes.map((n) => n.y + n.h + 60));
    canvas.width = maxX;
    canvas.height = maxY;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, maxX, maxY);

    // Subtle dot grid
    ctx.fillStyle = '#cbd5e1';
    for (let x = 24; x < maxX; x += 28) {
      for (let y = 24; y < maxY; y += 28) {
        ctx.fillRect(x, y, 1.5, 1.5);
      }
    }

    // Connectors
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    nodes.forEach((n) => {
      if (!n.parentId) return;
      const p = nodes.find((x) => x.id === n.parentId);
      if (!p) return;
      ctx.beginPath();
      ctx.moveTo(p.x + p.w / 2, p.y + p.h / 2);
      ctx.lineTo(n.x + n.w / 2, n.y + n.h / 2);
      ctx.stroke();
    });

    // Cards
    nodes.forEach((n) => {
      const style = COLOR_STYLES[n.color];
      ctx.fillStyle = style.hexBg;
      ctx.strokeStyle = style.hexBorder;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(n.x, n.y, n.w, n.h, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = style.hexText;
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText(n.title.slice(0, 32), n.x + 12, n.y + 26);

      ctx.fillStyle = '#334155';
      ctx.font = '12px sans-serif';
      const words = n.body.split(' ');
      let line = '';
      let y = n.y + 48;
      for (const w of words) {
        const test = line ? `${line} ${w}` : w;
        if (test.length > 28) {
          ctx.fillText(line, n.x + 12, y);
          line = w;
          y += 17;
          if (y > n.y + n.h - 10) break;
        } else {
          line = test;
        }
      }
      if (line && y <= n.y + n.h - 10) ctx.fillText(line, n.x + 12, y);
    });

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `VinaBoard_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setStatusMsg(isVi ? 'Đã xuất bảng trắng thành ảnh PNG độ nét cao.' : 'Exported whiteboard PNG.');
  };

  const handleExportSlide = () => {
    const maxX = Math.max(960, ...nodes.map((n) => n.x + n.w + 40));
    const maxY = Math.max(540, ...nodes.map((n) => n.y + n.h + 40));

    const elements: SlideElement[] = [
      {
        id: 'vb_slide_title',
        type: 'heading',
        x: 4,
        y: 4,
        w: 92,
        h: 10,
        content: boardTitle,
        fontSize: 24,
        bold: true,
        color: brandKit.primaryColor || '#1d4ed8',
      },
      ...nodes.map((n, idx): SlideElement => {
        const st = COLOR_STYLES[n.color];
        return {
          id: `vb_el_${idx}`,
          type: 'text',
          x: Math.max(3, Math.min(76, Math.round((n.x / maxX) * 92 + 3))),
          y: Math.max(16, Math.min(76, Math.round((n.y / maxY) * 76 + 16))),
          w: Math.max(18, Math.min(36, Math.round((n.w / maxX) * 92))),
          h: Math.max(14, Math.min(28, Math.round((n.h / maxY) * 76))),
          content: `${n.title}\n${n.body}`,
          fontSize: 12,
          bg: st.hexBg,
          color: st.hexText,
          borderColor: st.hexBorder,
          borderWidth: 1,
          borderRadius: 10,
        };
      }),
    ];

    const slide: SlideItem = {
      id: `vb_s1_${Date.now()}`,
      title: boardTitle,
      layout: 'blank',
      speakerNotes: nodes.map((n) => `- ${n.title}: ${n.body}`).join('\n'),
      elements,
    };

    onCreatePptDoc(
      boardTitle,
      {
        theme: 'minimal',
        transition: 'slide',
        slides: [slide],
        activeSlideIndex: 0,
        master: {
          brandName: brandKit.companyName,
          accentColor: brandKit.primaryColor,
          fontFamily: brandKit.fontFamily || 'Be Vietnam Pro',
          footerText: brandKit.footerText,
          showSlideNumbers: true,
        },
      },
      'VinaBoard'
    );
    onClose();
  };

  const handlePushToVinaTask = () => {
    if (nodes.length === 0) return;
    try {
      const raw = localStorage.getItem(VINATASK_KEY);
      const existing = raw ? JSON.parse(raw) : [];
      const arr = Array.isArray(existing) ? existing : [];
      const now = Date.now();
      const added = nodes.map((n, i) => ({
        id: `board_${now}_${i}`,
        title: `${n.title}${n.body ? ` — ${n.body.slice(0, 80)}` : ''}`,
        assignee: isVi ? 'Nhóm dự án' : 'Team',
        dueDate: new Date(now + (i + 3) * 86400_000).toISOString().slice(0, 10),
        status: 'todo',
        priority: n.color === 'rose' ? 'high' : 'medium',
        sourceDocTitle: boardTitle,
        createdAt: now + i,
      }));
      localStorage.setItem(VINATASK_KEY, JSON.stringify([...added, ...arr]));
      setStatusMsg(
        isVi ? `Đã đẩy ${added.length} thẻ ý tưởng sang bảng Kanban VinaTask!` : `Pushed ${added.length} cards to VinaTask!`
      );
    } catch {
      // ignore
    }
  };

  const selectedNode = nodes.find((n) => n.id === selectedId) || null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-2 sm:p-4">
      <div className="w-full max-w-6xl h-[92vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </div>
            <input
              type="text"
              value={boardTitle}
              onChange={(e) => setBoardTitle(e.target.value)}
              className="text-sm font-bold text-slate-900 dark:text-white bg-transparent border-b border-transparent focus:border-blue-500 focus:outline-none w-56 sm:w-72"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setNodes(MINDMAP_PRESET)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Mindmap
            </button>
            <button
              type="button"
              onClick={() => setNodes(SWOT_PRESET)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              SWOT
            </button>
            <button
              type="button"
              onClick={() => setNodes(ROADMAP_PRESET)}
              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {isVi ? 'Lộ trình 4Q' : 'Roadmap'}
            </button>
            <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-1" />
            <button
              type="button"
              onClick={() => addCard('sticky', false)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-semibold"
            >
              <StickyNote className="w-3 h-3" />
              {isVi ? '+ Thẻ dán' : '+ Sticky'}
            </button>
            <button
              type="button"
              onClick={() => addCard('node', true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold"
            >
              <GitBranch className="w-3 h-3" />
              {isVi ? '+ Nhánh nối' : '+ Branch'}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(1)))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              title="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.4, +(z + 0.1).toFixed(1)))}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              title="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isVi ? 'Đóng' : 'Close'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Workspace Canvas */}
        <div
          className="flex-1 relative overflow-auto bg-slate-50 dark:bg-slate-950"
          style={{
            backgroundImage: 'radial-gradient(circle, rgba(148,163,184,0.35) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          <div
            className="relative min-w-[1040px] min-h-[580px] origin-top-left"
            style={{ transform: `scale(${zoom})` }}
          >
            {/* SVG Connector Lines */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none" width="1200" height="720">
              {nodes.map((n) => {
                if (!n.parentId) return null;
                const p = nodes.find((x) => x.id === n.parentId);
                if (!p) return null;
                const x1 = p.x + p.w / 2;
                const y1 = p.y + p.h / 2;
                const x2 = n.x + n.w / 2;
                const y2 = n.y + n.h / 2;
                const mx = (x1 + x2) / 2;
                return (
                  <path
                    key={`edge_${n.id}`}
                    d={`M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke="#64748b"
                    strokeWidth="2"
                    strokeDasharray={n.kind === 'sticky' ? '4 4' : undefined}
                  />
                );
              })}
            </svg>

            {/* Draggable Cards */}
            {nodes.map((node) => {
              const st = COLOR_STYLES[node.color];
              const isSelected = node.id === selectedId;
              return (
                <div
                  key={node.id}
                  style={{ left: node.x, top: node.y, width: node.w, minHeight: node.h }}
                  onPointerDown={(e) => {
                    if ((e.target as HTMLElement).tagName === 'INPUT' || (e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'BUTTON') {
                      setSelectedId(node.id);
                      return;
                    }
                    setSelectedId(node.id);
                    dragRef.current = {
                      id: node.id,
                      startX: e.clientX,
                      startY: e.clientY,
                      origX: node.x,
                      origY: node.y,
                    };
                  }}
                  className={`absolute rounded-xl border-2 p-2.5 shadow-sm cursor-grab active:cursor-grabbing select-none transition-shadow ${st.bg} ${st.border} ${
                    isSelected ? 'ring-2 ring-blue-500 shadow-md z-10' : 'z-0'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <input
                      type="text"
                      value={node.title}
                      onChange={(e) =>
                        setNodes((prev) => prev.map((x) => (x.id === node.id ? { ...x, title: e.target.value } : x)))
                      }
                      className="w-full text-xs font-bold bg-transparent text-slate-900 dark:text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setNodes((prev) => prev.filter((x) => x.id !== node.id))}
                      className="text-slate-400 hover:text-rose-600 p-0.5 shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <textarea
                    value={node.body}
                    onChange={(e) =>
                      setNodes((prev) => prev.map((x) => (x.id === node.id ? { ...x, body: e.target.value } : x)))
                    }
                    rows={3}
                    className="w-full text-[11px] leading-snug bg-transparent text-slate-700 dark:text-slate-200 resize-none focus:outline-none"
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Bottom Action & Color Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="flex items-center gap-2 text-xs">
            {selectedNode && (
              <div className="flex items-center gap-1">
                <span className="text-[11px] text-slate-500 mr-1">{isVi ? 'Màu thẻ:' : 'Color:'}</span>
                {(['amber', 'sky', 'emerald', 'violet', 'rose', 'slate'] as CardColor[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() =>
                      setNodes((prev) => prev.map((x) => (x.id === selectedNode.id ? { ...x, color: c } : x)))
                    }
                    style={{ backgroundColor: COLOR_STYLES[c].hexBorder }}
                    className={`w-4 h-4 rounded-full ${selectedNode.color === c ? 'ring-2 ring-offset-1 ring-slate-900 dark:ring-white' : ''}`}
                  />
                ))}
              </div>
            )}
            {statusMsg && <span className="text-emerald-700 dark:text-emerald-400 font-medium">{statusMsg}</span>}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenVinaTask && statusMsg.includes('VinaTask') && (
              <button
                type="button"
                onClick={onOpenVinaTask}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 text-xs font-semibold"
              >
                <Plus className="w-3.5 h-3.5" />
                {isVi ? 'Mở VinaTask' : 'Open VinaTask'}
              </button>
            )}
            <button
              type="button"
              onClick={handlePushToVinaTask}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <KanbanSquare className="w-3.5 h-3.5 text-indigo-600" />
              {isVi ? 'Đẩy sang VinaTask' : 'Push to VinaTask'}
            </button>
            <button
              type="button"
              onClick={handleExportPng}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5 text-teal-600" />
              {isVi ? 'Tải PNG HD' : 'Export PNG'}
            </button>
            <button
              type="button"
              onClick={handleExportSlide}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm"
            >
              <Presentation className="w-3.5 h-3.5" />
              {isVi ? 'Chuyển sang VinaSlide' : 'Send to VinaSlide'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
