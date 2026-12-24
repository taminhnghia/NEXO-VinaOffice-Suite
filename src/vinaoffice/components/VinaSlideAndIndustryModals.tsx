import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  FileStack,
  GraduationCap,
  HardHat,
  Landmark,
  Layers,
  Loader2,
  Presentation,
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  SlideElement,
  SlideItem,
  SlideThemeId,
  WordPayload,
} from '../types';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(html: string): string {
  return (html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<\/(p|div|h1|h2|h3|h4|li|tr)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function serializeExcelToText(payload: ExcelPayload): string {
  const sheet = payload.sheets.find((s) => s.id === payload.activeSheetId) || payload.sheets[0];
  if (!sheet) return '';
  const rows = new Map<number, Array<{ col: string; val: string }>>();
  Object.entries(sheet.cells || {}).forEach(([cellKey, val]) => {
    const m = cellKey.match(/^([A-Z]+)(\d+)$/);
    if (!m || !String(val || '').trim()) return;
    const r = Number(m[2]);
    if (!rows.has(r)) rows.set(r, []);
    rows.get(r)!.push({ col: m[1], val: String(val) });
  });
  return Array.from(rows.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(0, 45)
    .map(([, cols]) =>
      cols
        .sort((a, b) => a.col.localeCompare(b.col))
        .map((c) => c.val)
        .join(' | ')
    )
    .join('\n');
}

// ============================================================================
// 3. DOC / SHEET -> VINASLIDE 1-CLICK CONVERTER
// ============================================================================
interface GeneratedSlideDraft {
  title: string;
  subtitle?: string;
  layout?: string;
  bullets?: string[];
  kpis?: Array<{ label: string; value: string; delta?: string }>;
  leftHeading?: string;
  leftBullets?: string[];
  rightHeading?: string;
  rightBullets?: string[];
  speakerNotes?: string;
}

const THEME_PALETTES: Record<SlideThemeId, { label: string; bg: string; accent: string; text: string; muted: string; cardBg: string }> = {
  navy: { label: 'Executive Navy', bg: '#0f172a', accent: '#38bdf8', text: '#ffffff', muted: '#cbd5e1', cardBg: '#1e293b' },
  minimal: { label: 'Clean Editorial', bg: '#ffffff', accent: '#2563eb', text: '#0f172a', muted: '#475569', cardBg: '#f1f5f9' },
  emerald: { label: 'Emerald Growth', bg: '#064e3b', accent: '#34d399', text: '#ffffff', muted: '#d1fae5', cardBg: '#065f46' },
  midnight: { label: 'Midnight Slate', bg: '#111827', accent: '#818cf8', text: '#f9fafb', muted: '#9ca3af', cardBg: '#1f2937' },
  terracotta: { label: 'Warm Studio', bg: '#fffbeb', accent: '#c2410c', text: '#1c1917', muted: '#57534e', cardBg: '#fef3c7' },
  royal: { label: 'Royal Violet', bg: '#1e1b4b', accent: '#a78bfa', text: '#f8fafc', muted: '#c7d2fe', cardBg: '#312e81' },
  obsidian: { label: 'Obsidian Gold', bg: '#09090b', accent: '#f59e0b', text: '#fafafa', muted: '#a1a1aa', cardBg: '#18181b' },
  aurora: { label: 'Aurora Modern', bg: '#0f172a', accent: '#14b8a6', text: '#f8fafc', muted: '#99f6e4', cardBg: '#134e4a' },
  swiss: { label: 'Swiss Editorial', bg: '#ffffff', accent: '#dc2626', text: '#111827', muted: '#4b5563', cardBg: '#111827' },
  botanical: { label: 'Botanical Sage', bg: '#f7fee7', accent: '#15803d', text: '#14532d', muted: '#3f6212', cardBg: '#166534' },
  cyber_slate: { label: 'Executive Cyan', bg: '#020617', accent: '#06b6d4', text: '#f8fafc', muted: '#94a3b8', cardBg: '#0f172a' },
};

function convertDraftsToPptPayload(drafts: GeneratedSlideDraft[], theme: SlideThemeId): PptPayload {
  const pal = THEME_PALETTES[theme] || THEME_PALETTES.navy;
  const slides: SlideItem[] = drafts.map((d, idx) => {
    const id = `sl_${Date.now()}_${idx}`;
    const elements: SlideElement[] = [];
    const layoutNorm =
      d.layout === 'title' || d.layout === 'kpi' || d.layout === 'two-column' || d.layout === 'quote'
        ? d.layout
        : idx === 0
          ? 'title'
          : 'bullets';

    if (layoutNorm === 'title') {
      elements.push(
        {
          id: `${id}_h`,
          type: 'heading',
          x: 8,
          y: 26,
          w: 84,
          h: 22,
          content: d.title || 'Báo cáo Tổng hợp',
          fontSize: 38,
          bold: true,
          color: pal.text,
          align: 'left',
        },
        {
          id: `${id}_sub`,
          type: 'text',
          x: 8,
          y: 52,
          w: 78,
          h: 16,
          content: d.subtitle || 'Tổng hợp & trình bày bởi VinaOffice AI',
          fontSize: 18,
          color: pal.muted,
          align: 'left',
        }
      );
    } else if (layoutNorm === 'kpi' && Array.isArray(d.kpis) && d.kpis.length > 0) {
      elements.push({
        id: `${id}_h`,
        type: 'heading',
        x: 6,
        y: 8,
        w: 88,
        h: 13,
        content: d.title,
        fontSize: 28,
        bold: true,
        color: pal.text,
      });
      const kpis = d.kpis.slice(0, 3);
      const colW = Math.floor(84 / kpis.length) - 2;
      kpis.forEach((k, kIdx) => {
        elements.push({
          id: `${id}_kpi_${kIdx}`,
          type: 'kpi',
          x: 6 + kIdx * (colW + 3),
          y: 28,
          w: colW,
          h: 44,
          content: k.value || '—',
          subContent: `${k.label}${k.delta ? ` (${k.delta})` : ''}`,
          bg: pal.cardBg,
          color: pal.accent,
          borderRadius: 14,
          fontSize: 30,
          bold: true,
          align: 'left',
        });
      });
    } else if (layoutNorm === 'two-column') {
      elements.push(
        {
          id: `${id}_h`,
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 13,
          content: d.title,
          fontSize: 28,
          bold: true,
          color: pal.text,
        },
        {
          id: `${id}_lh`,
          type: 'text',
          x: 6,
          y: 24,
          w: 41,
          h: 9,
          content: d.leftHeading || 'Điểm nổi bật',
          fontSize: 18,
          bold: true,
          color: pal.accent,
        },
        {
          id: `${id}_lb`,
          type: 'bullets',
          x: 6,
          y: 35,
          w: 41,
          h: 52,
          content: (d.leftBullets || d.bullets?.slice(0, 3) || []).join('\n'),
          fontSize: 15,
          color: pal.text,
          bg: pal.cardBg,
          borderRadius: 12,
        },
        {
          id: `${id}_rh`,
          type: 'text',
          x: 52,
          y: 24,
          w: 42,
          h: 9,
          content: d.rightHeading || 'Hành động đề xuất',
          fontSize: 18,
          bold: true,
          color: pal.accent,
        },
        {
          id: `${id}_rb`,
          type: 'bullets',
          x: 52,
          y: 35,
          w: 42,
          h: 52,
          content: (d.rightBullets || d.bullets?.slice(3) || []).join('\n'),
          fontSize: 15,
          color: pal.text,
          bg: pal.cardBg,
          borderRadius: 12,
        }
      );
    } else if (layoutNorm === 'quote') {
      elements.push(
        {
          id: `${id}_h`,
          type: 'heading',
          x: 10,
          y: 22,
          w: 80,
          h: 18,
          content: d.title,
          fontSize: 30,
          bold: true,
          color: pal.accent,
          align: 'center',
        },
        {
          id: `${id}_q`,
          type: 'text',
          x: 12,
          y: 44,
          w: 76,
          h: 30,
          content: d.subtitle || (d.bullets || []).join(' · '),
          fontSize: 19,
          color: pal.text,
          align: 'center',
        }
      );
    } else {
      elements.push(
        {
          id: `${id}_h`,
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 14,
          content: d.title,
          fontSize: 28,
          bold: true,
          color: pal.text,
        },
        {
          id: `${id}_b`,
          type: 'bullets',
          x: 6,
          y: 26,
          w: 88,
          h: 62,
          content: (d.bullets || [d.subtitle || 'Nội dung trình bày chính']).join('\n'),
          fontSize: 17,
          color: pal.text,
        }
      );
    }

    return {
      id,
      title: d.title || `Slide ${idx + 1}`,
      layout: layoutNorm,
      speakerNotes: d.speakerNotes || '',
      elements,
    };
  });

  return {
    theme,
    transition: 'fade',
    slides,
    activeSlideIndex: 0,
  };
}

function buildLocalInstantSlides(title: string, rawText: string, slideCount: number): GeneratedSlideDraft[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 3);
  const slides: GeneratedSlideDraft[] = [
    {
      title: title || 'Bài thuyết trình Tổng hợp',
      subtitle: `Trích xuất nhanh từ tài liệu · ${new Date().toLocaleDateString('vi-VN')}`,
      layout: 'title',
      speakerNotes: `Chào mừng Anh/Chị đến với phần trình bày "${title || 'Tổng hợp'}".`,
    },
  ];
  const chunkSize = Math.max(3, Math.ceil(lines.length / Math.max(1, slideCount - 2)));
  for (let i = 0; i < lines.length && slides.length < slideCount - 1; i += chunkSize) {
    const chunk = lines.slice(i, i + chunkSize);
    slides.push({
      title: chunk[0].slice(0, 68),
      layout: slides.length === 2 ? 'two-column' : 'bullets',
      bullets: chunk.slice(0, 5),
      leftHeading: 'Thông tin chính',
      leftBullets: chunk.slice(0, 2),
      rightHeading: 'Ghi chú triển khai',
      rightBullets: chunk.slice(2, 4),
      speakerNotes: `Điểm trọng tâm của mục này là: ${chunk[0]}.`,
    });
  }
  slides.push({
    title: 'Kết luận & Bước tiếp theo',
    subtitle: 'Thống nhất kế hoạch thực hiện, phân công đầu mối phụ trách và mốc kiểm soát.',
    layout: 'quote',
    speakerNotes: 'Xin cảm ơn Ban lãnh đạo và Anh/Chị đã lắng nghe. Rất mong nhận được góp ý.',
  });
  return slides;
}

export const DocToVinaSlideModal: React.FC<{
  lang: AppLanguage;
  docs: OfficeDocument[];
  initialDocId?: string;
  onClose: () => void;
  onCreatePptDoc: (title: string, payload: PptPayload) => void;
}> = ({ lang, docs, initialDocId, onClose, onCreatePptDoc }) => {
  const isVi = lang === 'vi';
  const eligibleDocs = useMemo(() => docs.filter((d) => d.type === 'word' || d.type === 'excel'), [docs]);

  const initialDoc = eligibleDocs.find((d) => d.id === initialDocId) || eligibleDocs[0];
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDoc?.id || '');
  const [deckTitle, setDeckTitle] = useState<string>(
    initialDoc ? `Slide - ${initialDoc.title}` : isVi ? 'Bài thuyết trình Báo cáo Q2' : 'Q2 Executive Presentation'
  );
  const [sourceContent, setSourceContent] = useState<string>(() => {
    if (!initialDoc) return '';
    return initialDoc.type === 'word'
      ? stripHtml((initialDoc.payload as WordPayload).html)
      : serializeExcelToText(initialDoc.payload as ExcelPayload);
  });
  const [slideCount, setSlideCount] = useState<number>(6);
  const [theme, setTheme] = useState<SlideThemeId>('navy');
  const [audience, setAudience] = useState<string>(isVi ? 'Ban Giám đốc' : 'Executive Board');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<GeneratedSlideDraft[]>([]);

  const handleDocPick = (id: string) => {
    setSelectedDocId(id);
    const found = eligibleDocs.find((d) => d.id === id);
    if (!found) return;
    setDeckTitle(`Slide - ${found.title}`);
    setSourceContent(
      found.type === 'word'
        ? stripHtml((found.payload as WordPayload).html)
        : serializeExcelToText(found.payload as ExcelPayload)
    );
  };

  const handleGenerateAi = async () => {
    if (!sourceContent.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const selected = eligibleDocs.find((d) => d.id === selectedDocId);
      const res = await memberAuthFetch('/api/ai/doc-to-slides', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: deckTitle,
          content: sourceContent,
          sourceType: selected?.type || 'text',
          slideCount,
          audience,
          language: lang,
        }),
      });
      const raw = await res.text();
      let data: { error?: string; deckTitle?: string; slides?: GeneratedSlideDraft[] } = {};
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(isVi ? 'Máy chủ đang bận — bạn có thể dùng nút "Dàn nhanh 0đ tại máy".' : 'Server busy — try Instant Local Build.');
      }
      if (!res.ok) throw new Error(data.error || 'Không thể tạo slide bằng AI.');
      if (data.deckTitle) setDeckTitle(data.deckTitle);
      setDrafts(Array.isArray(data.slides) ? data.slides : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lỗi tạo slide.');
    } finally {
      setLoading(false);
    }
  };

  const handleInstantLocal = () => {
    setError(null);
    setDrafts(buildLocalInstantSlides(deckTitle, sourceContent, slideCount));
  };

  const handleCreateDeck = () => {
    if (drafts.length === 0) return;
    const payload = convertDraftsToPptPayload(drafts, theme);
    onCreatePptDoc(deckTitle.trim() || 'VinaSlide Mới', payload);
    onClose();
  };

  const pal = THEME_PALETTES[theme];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
              <Presentation className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'Biến VinaDoc / VinaSheet thành VinaSlide 1 chạm' : '1-Click VinaDoc / VinaSheet to VinaSlide'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Tự trích KPI, bố cục 2 cột, gạch đầu dòng súc tích & lời dẫn thuyết trình từ báo cáo có sẵn.'
                  : 'Convert reports or spreadsheets into structured slides with KPI cards & speaker notes.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0 overflow-hidden">
          {/* Left Controls */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 overflow-y-auto">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? 'Chọn tài liệu nguồn (VinaDoc / VinaSheet)' : 'Source Document (VinaDoc / VinaSheet)'}
              </label>
              <select
                value={selectedDocId}
                onChange={(e) => handleDocPick(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              >
                <option value="">{isVi ? '— Nhập nội dung trực tiếp —' : '— Paste text manually —'}</option>
                {eligibleDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.type === 'word' ? 'VinaDoc' : 'VinaSheet'}] {d.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Số lượng slide' : 'Slide Count'}
                </label>
                <select
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                >
                  {[5, 6, 7, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} slides
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                  {isVi ? 'Khán giả mục tiêu' : 'Audience'}
                </label>
                <input
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                {isVi ? 'Giao diện màu VinaSlide' : 'VinaSlide Theme'}
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {(Object.keys(THEME_PALETTES) as SlideThemeId[]).map((tId) => {
                  const p = THEME_PALETTES[tId];
                  return (
                    <button
                      key={tId}
                      type="button"
                      onClick={() => setTheme(tId)}
                      className={`p-2 rounded-lg border text-left transition-all ${
                        theme === tId ? 'border-blue-600 ring-2 ring-blue-500/20' : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="h-5 rounded flex overflow-hidden border border-slate-300/30">
                        <div className="w-2/3" style={{ backgroundColor: p.bg }} />
                        <div className="w-1/3" style={{ backgroundColor: p.accent }} />
                      </div>
                      <div className="text-[10px] font-medium text-slate-600 dark:text-slate-300 mt-1 truncate">
                        {p.label.split(' ')[0]}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {isVi ? 'Nội dung nguồn (có thể chỉnh sửa)' : 'Source Text'}
              </label>
              <textarea
                value={sourceContent}
                onChange={(e) => setSourceContent(e.target.value)}
                rows={7}
                className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 text-xs leading-relaxed resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={loading || !sourceContent.trim()}
                onClick={handleGenerateAi}
                className="py-2.5 px-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                {isVi ? 'Dàn Slide bằng AI' : 'Generate via AI'}
              </button>
              <button
                type="button"
                disabled={!sourceContent.trim()}
                onClick={handleInstantLocal}
                className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
              >
                <Layers className="w-4 h-4" />
                {isVi ? 'Dàn nhanh 0đ tại máy' : 'Instant Local (0đ)'}
              </button>
            </div>
          </div>

          {/* Right Slide Deck Preview */}
          <div className="lg:col-span-7 p-4 sm:p-5 overflow-y-auto bg-slate-50/50 dark:bg-slate-950/30 space-y-3">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {drafts.length === 0 && !loading && (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 px-6">
                <Presentation className="w-10 h-10 text-orange-500/70 mb-3" />
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  {isVi ? 'Xem trước cấu trúc bộ Slide tại đây' : 'Preview generated slides here'}
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mt-1">
                  {isVi
                    ? 'Chọn tài liệu VinaDoc hoặc bảng tính VinaSheet bên trái, sau đó bấm "Dàn Slide bằng AI" hoặc "Dàn nhanh 0đ".'
                    : 'Pick a VinaDoc or VinaSheet on the left and generate a structured slide deck in one click.'}
                </p>
              </div>
            )}

            {loading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2, 3, 4].map((k) => (
                  <div key={k} className="aspect-video rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
                ))}
              </div>
            )}

            {drafts.length > 0 && !loading && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {drafts.map((sl, i) => (
                  <div
                    key={i}
                    className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col"
                  >
                    <div
                      className="aspect-video p-4 flex flex-col justify-between"
                      style={{ backgroundColor: pal.bg, color: pal.text }}
                    >
                      <div className="flex items-center justify-between text-[10px] opacity-75">
                        <span>Slide {i + 1}</span>
                        <span>{sl.layout || 'bullets'}</span>
                      </div>
                      <div className="space-y-1.5 my-auto">
                        <div className="text-sm font-bold leading-snug line-clamp-2">{sl.title}</div>
                        {sl.kpis && sl.kpis.length > 0 ? (
                          <div className="grid grid-cols-3 gap-1.5 pt-1">
                            {sl.kpis.slice(0, 3).map((k, ki) => (
                              <div
                                key={ki}
                                className="p-1.5 rounded-md"
                                style={{ backgroundColor: pal.cardBg }}
                              >
                                <div className="text-xs font-bold font-mono" style={{ color: pal.accent }}>
                                  {k.value}
                                </div>
                                <div className="text-[9px] truncate opacity-80">{k.label}</div>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <ul className="text-[11px] space-y-0.5 opacity-90 list-disc pl-4">
                            {(sl.bullets || sl.leftBullets || [sl.subtitle || '']).slice(0, 3).map((b, bi) => (
                              <li key={bi} className="line-clamp-1">
                                {b}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                    {sl.speakerNotes && (
                      <div className="p-2.5 text-[11px] text-slate-600 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 line-clamp-2">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">Ghi chú diễn giả: </span>
                        {sl.speakerNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {drafts.length > 0
              ? isVi
                ? `Đã sẵn sàng ${drafts.length} slide kèm ghi chú diễn giả.`
                : `${drafts.length} slides ready with speaker notes.`
              : isVi
                ? 'Hỗ trợ cả chế độ AI và Dàn nhanh 0đ tại máy.'
                : 'Supports both AI and instant 0đ local layout.'}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              disabled={drafts.length === 0}
              onClick={handleCreateDeck}
              className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Presentation className="w-4 h-4" />
              {isVi ? 'Tạo & Mở trong VinaSlide' : 'Create & Open in VinaSlide'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 4. SMART INDUSTRY BUNDLES (NGHỊ ĐỊNH 30 LINKED MULTI-DOC PACKS)
// ============================================================================
function vndToVietnameseWords(amount: number): string {
  const n = Math.floor(Math.abs(amount || 0));
  if (n === 0) return 'Không đồng';
  const digits = ['không', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín'];
  const units = ['', 'nghìn', 'triệu', 'tỷ', 'nghìn tỷ'];
  const readTriple = (num: number, full: boolean): string => {
    const h = Math.floor(num / 100);
    const t = Math.floor((num % 100) / 10);
    const o = num % 10;
    let out = '';
    if (h > 0 || full) {
      out += `${digits[h]} trăm `;
      if (t === 0 && o > 0) out += 'lẻ ';
    }
    if (t > 1) {
      out += `${digits[t]} mươi `;
      if (o === 1) out += 'mốt';
      else if (o === 5) out += 'lăm';
      else if (o > 0) out += digits[o];
    } else if (t === 1) {
      out += 'mười ';
      if (o === 5) out += 'lăm';
      else if (o > 0) out += digits[o];
    } else if (o > 0) {
      out += digits[o];
    }
    return out.trim();
  };
  const groups: number[] = [];
  let tmp = n;
  while (tmp > 0) {
    groups.push(tmp % 1000);
    tmp = Math.floor(tmp / 1000);
  }
  const parts: string[] = [];
  for (let i = groups.length - 1; i >= 0; i--) {
    if (groups[i] > 0) {
      parts.push(`${readTriple(groups[i], i < groups.length - 1)} ${units[i] || ''}`.trim());
    }
  }
  const joined = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${joined.charAt(0).toUpperCase()}${joined.slice(1)} đồng chẵn`;
}

interface IndustryBundleDef {
  id: string;
  nameVi: string;
  nameEn: string;
  icon: React.ComponentType<{ className?: string }>;
  folder: string;
  docs: Array<{ codePrefix: string; titlePrefix: string; kind: 'totrinh' | 'quyetdinh' | 'hopdong' | 'nghiemthu' }>;
}

const INDUSTRY_BUNDLES: IndustryBundleDef[] = [
  {
    id: 'construction',
    nameVi: 'Xây dựng & Thi công',
    nameEn: 'Construction & Contracting',
    icon: HardHat,
    folder: 'Hồ sơ Xây dựng',
    docs: [
      { codePrefix: 'TTr-XD', titlePrefix: 'Tờ trình phê duyệt dự toán thi công', kind: 'totrinh' },
      { codePrefix: 'QĐ-XD', titlePrefix: 'Quyết định chỉ định thầu & giao thi công', kind: 'quyetdinh' },
      { codePrefix: 'HĐTC', titlePrefix: 'Hợp đồng thi công xây dựng công trình', kind: 'hopdong' },
      { codePrefix: 'BBNT', titlePrefix: 'Biên bản nghiệm thu khối lượng hoàn thành', kind: 'nghiemthu' },
    ],
  },
  {
    id: 'realestate',
    nameVi: 'Bất động sản & Môi giới',
    nameEn: 'Real Estate & Brokerage',
    icon: Building2,
    folder: 'Hồ sơ Bất động sản',
    docs: [
      { codePrefix: 'TTr-BĐS', titlePrefix: 'Phiếu đề xuất & xác nhận đặt cọc', kind: 'totrinh' },
      { codePrefix: 'HĐMG', titlePrefix: 'Hợp đồng dịch vụ môi giới / chuyển nhượng', kind: 'hopdong' },
      { codePrefix: 'BBBG', titlePrefix: 'Biên bản bàn giao tài sản & hồ sơ pháp lý', kind: 'nghiemthu' },
    ],
  },
  {
    id: 'logistics',
    nameVi: 'Logistics & Xuất nhập khẩu',
    nameEn: 'Logistics & Freight',
    icon: Truck,
    folder: 'Hồ sơ Logistics',
    docs: [
      { codePrefix: 'TTr-LOG', titlePrefix: 'Tờ trình phê duyệt phương án vận chuyển', kind: 'totrinh' },
      { codePrefix: 'HĐVT', titlePrefix: 'Hợp đồng dịch vụ vận tải & khai báo hải quan', kind: 'hopdong' },
      { codePrefix: 'POD', titlePrefix: 'Biên bản giao nhận hàng hóa (POD)', kind: 'nghiemthu' },
    ],
  },
  {
    id: 'accounting',
    nameVi: 'Kế toán & Ngân sách',
    nameEn: 'Accounting & Budget',
    icon: Landmark,
    folder: 'Hồ sơ Kế toán',
    docs: [
      { codePrefix: 'TTr-TC', titlePrefix: 'Tờ trình phê duyệt thanh quyết toán kinh phí', kind: 'totrinh' },
      { codePrefix: 'QĐ-TC', titlePrefix: 'Quyết định duyệt chi ngân sách triển khai', kind: 'quyetdinh' },
      { codePrefix: 'BBĐC', titlePrefix: 'Biên bản đối chiếu & xác nhận công nợ', kind: 'nghiemthu' },
    ],
  },
  {
    id: 'hr',
    nameVi: 'Nhân sự & Tuyển dụng',
    nameEn: 'HR & Onboarding',
    icon: Users,
    folder: 'Hồ sơ Nhân sự',
    docs: [
      { codePrefix: 'TTr-NS', titlePrefix: 'Tờ trình tuyển dụng & Thư mời nhận việc', kind: 'totrinh' },
      { codePrefix: 'QĐ-NS', titlePrefix: 'Quyết định tiếp nhận & bổ nhiệm nhân sự', kind: 'quyetdinh' },
      { codePrefix: 'HĐLĐ', titlePrefix: 'Hợp đồng lao động xác định thời hạn', kind: 'hopdong' },
      { codePrefix: 'BBTS', titlePrefix: 'Biên bản bàn giao máy tính & tài sản', kind: 'nghiemthu' },
    ],
  },
  {
    id: 'education',
    nameVi: 'Trường học & Đào tạo',
    nameEn: 'Education & Training',
    icon: GraduationCap,
    folder: 'Hồ sơ Đào tạo',
    docs: [
      { codePrefix: 'KH-ĐT', titlePrefix: 'Kế hoạch & Tờ trình tổ chức chương trình đào tạo', kind: 'totrinh' },
      { codePrefix: 'QĐ-ĐT', titlePrefix: 'Quyết định thành lập Ban tổ chức & duyệt kinh phí', kind: 'quyetdinh' },
      { codePrefix: 'BBNT-ĐT', titlePrefix: 'Biên bản nghiệm thu & tổng kết khóa học', kind: 'nghiemthu' },
    ],
  },
];

function buildNd30HeaderHtml(orgName: string, docCode: string, city: string, dateStr: string): string {
  return `<table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
    <tr>
      <td style="width:45%;text-align:center;vertical-align:top;">
        <div style="font-weight:bold;text-transform:uppercase;">${escapeHtml(orgName)}</div>
        <div style="margin-top:4px;">Số: ${escapeHtml(docCode)}</div>
      </td>
      <td style="width:55%;text-align:center;vertical-align:top;">
        <div style="font-weight:bold;">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</div>
        <div style="font-weight:bold;text-decoration:underline;">Độc lập - Tự do - Hạnh phúc</div>
        <div style="font-style:italic;margin-top:6px;">${escapeHtml(city)}, ${escapeHtml(dateStr)}</div>
      </td>
    </tr>
  </table>`;
}

export const SmartIndustryBundlesModal: React.FC<{
  lang: AppLanguage;
  onClose: () => void;
  onCreateWordDocsBatch: (items: Array<{ title: string; payload: WordPayload; folder: string }>) => void;
}> = ({ lang, onClose, onCreateWordDocsBatch }) => {
  const isVi = lang === 'vi';
  const [industryId, setIndustryId] = useState<string>('construction');
  const [orgName, setOrgName] = useState('CÔNG TY CỔ PHẦN ĐẦU TƯ PHÁT TRIỂN AN PHÚ');
  const [projectName, setProjectName] = useState('Cải tạo Văn phòng Trụ sở Chính Tầng 6');
  const [partnerName, setPartnerName] = useState('Công ty TNHH Xây dựng & Nội thất Hoàng Gia');
  const [amountVnd, setAmountVnd] = useState<number>(485000000);
  const [city, setCity] = useState('TP. Hồ Chí Minh');
  const [signerName, setSignerName] = useState('Nguyễn Quốc Huy');
  const [signerTitle, setSignerTitle] = useState('Tổng Giám đốc');
  const [baseNum, setBaseNum] = useState('18/2026');
  const [createdCount, setCreatedCount] = useState<number | null>(null);

  const selectedBundle = useMemo(
    () => INDUSTRY_BUNDLES.find((b) => b.id === industryId) || INDUSTRY_BUNDLES[0],
    [industryId]
  );
  const amountFormatted = new Intl.NumberFormat('vi-VN').format(amountVnd || 0);
  const amountWords = useMemo(() => vndToVietnameseWords(amountVnd), [amountVnd]);

  const handleGenerateBundle = () => {
    const now = new Date();
    const dateStr = `ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}`;
    const generated = selectedBundle.docs.map((docDef, idx) => {
      const code = `${baseNum}/${docDef.codePrefix}`;
      const header = buildNd30HeaderHtml(orgName, code, city, dateStr);
      let body = '';

      if (docDef.kind === 'totrinh') {
        body = `
          <h1 style="text-align:center;text-transform:uppercase;">${escapeHtml(docDef.titlePrefix)}</h1>
          <p style="text-align:center;"><em>V/v: ${escapeHtml(projectName)}</em></p>
          <p><strong>Kính gửi:</strong> Ban Lãnh đạo ${escapeHtml(orgName)}</p>
          <p>Căn cứ kế hoạch hoạt động năm ${now.getFullYear()} và nhu cầu thực tế triển khai hạng mục <strong>${escapeHtml(projectName)}</strong>, Bộ phận Chuyên môn kính trình Ban Lãnh đạo xem xét phê duyệt nội dung sau:</p>
          <ol>
            <li><strong>Tên hạng mục / gói việc:</strong> ${escapeHtml(projectName)}.</li>
            <li><strong>Đơn vị phối hợp / đối tác đề xuất:</strong> ${escapeHtml(partnerName)}.</li>
            <li><strong>Tổng kinh phí dự kiến:</strong> ${amountFormatted} VNĐ <em>(Bằng chữ: ${escapeHtml(amountWords)})</em>.</li>
            <li><strong>Hồ sơ liên kết kèm theo:</strong> Dự thảo Quyết định số ${baseNum}/${selectedBundle.docs[1]?.codePrefix || 'QĐ'} và Hợp đồng triển khai đồng bộ.</li>
          </ol>
          <p>Kính trình Ban Lãnh đạo phê duyệt để triển khai đúng tiến độ.</p>
        `;
      } else if (docDef.kind === 'quyetdinh') {
        body = `
          <h1 style="text-align:center;text-transform:uppercase;">${escapeHtml(docDef.titlePrefix)}</h1>
          <p style="text-align:center;font-weight:bold;">${escapeHtml(signerTitle.toUpperCase())} ${escapeHtml(orgName)}</p>
          <p><em>Căn cứ Điều lệ tổ chức và hoạt động của ${escapeHtml(orgName)};</em></p>
          <p><em>Xét Tờ trình số ${baseNum}/${selectedBundle.docs[0].codePrefix} về việc ${escapeHtml(projectName)};</em></p>
          <h2 style="text-align:center;">QUYẾT ĐỊNH:</h2>
          <p><strong>Điều 1.</strong> Phê duyệt chủ trương và kinh phí triển khai hạng mục <strong>${escapeHtml(projectName)}</strong> phối hợp thực hiện cùng <strong>${escapeHtml(partnerName)}</strong>.</p>
          <p><strong>Điều 2.</strong> Tổng mức kinh phí được duyệt: <strong>${amountFormatted} VNĐ</strong> <em>(${escapeHtml(amountWords)})</em>.</p>
          <p><strong>Điều 3.</strong> Các phòng ban liên quan, Bộ phận Kế toán và ${escapeHtml(partnerName)} chịu trách nhiệm thi hành Quyết định này kể từ ngày ký.</p>
        `;
      } else if (docDef.kind === 'hopdong') {
        body = `
          <h1 style="text-align:center;text-transform:uppercase;">${escapeHtml(docDef.titlePrefix)}</h1>
          <p style="text-align:center;">Số: ${escapeHtml(code)}</p>
          <p><strong>BÊN A (Bên giao việc / Chủ đầu tư):</strong> ${escapeHtml(orgName)} — Đại diện: Ông/Bà ${escapeHtml(signerName)} (${escapeHtml(signerTitle)}).</p>
          <p><strong>BÊN B (Bên thực hiện / Đối tác):</strong> ${escapeHtml(partnerName)}.</p>
          <p><strong>Điều 1. Nội dung công việc:</strong> Bên B thực hiện trọn gói hạng mục <strong>${escapeHtml(projectName)}</strong> đảm bảo chất lượng, tiến độ theo hồ sơ kỹ thuật đính kèm.</p>
          <p><strong>Điều 2. Giá trị & Thanh toán:</strong> Tổng giá trị hợp đồng là <strong>${amountFormatted} VNĐ</strong> <em>(Bằng chữ: ${escapeHtml(amountWords)})</em>. Thanh toán chuyển khoản sau khi hai bên ký Biên bản nghiệm thu số ${baseNum}/${selectedBundle.docs[selectedBundle.docs.length - 1].codePrefix}.</p>
          <p><strong>Điều 3. Hiệu lực:</strong> Hợp đồng lập thành 02 bản có giá trị pháp lý như nhau, mỗi bên giữ 01 bản.</p>
        `;
      } else {
        body = `
          <h1 style="text-align:center;text-transform:uppercase;">${escapeHtml(docDef.titlePrefix)}</h1>
          <p style="text-align:center;"><em>(Kèm theo hồ sơ số ${escapeHtml(baseNum)})</em></p>
          <p>Hôm nay, ${escapeHtml(dateStr)}, tại ${escapeHtml(city)}, chúng tôi gồm:</p>
          <p><strong>1. Đại diện ${escapeHtml(orgName)}:</strong> Ông/Bà ${escapeHtml(signerName)} — ${escapeHtml(signerTitle)}.</p>
          <p><strong>2. Đại diện ${escapeHtml(partnerName)}:</strong> Đại diện có thẩm quyền thực hiện hạng mục.</p>
          <p>Hai bên thống nhất nghiệm thu hoàn thành hạng mục <strong>${escapeHtml(projectName)}</strong> đạt yêu cầu chất lượng, làm cơ sở quyết toán giá trị <strong>${amountFormatted} VNĐ</strong> <em>(${escapeHtml(amountWords)})</em>.</p>
        `;
      }

      const signature = `
        <table style="width:100%;border-collapse:collapse;margin-top:28px;">
          <tr>
            <td style="width:50%;text-align:center;vertical-align:top;">
              <strong>ĐẠI DIỆN ĐƠN VỊ PHỐI HỢP</strong><br/><em>(Ký, ghi rõ họ tên)</em><br/><br/><br/><br/>
              <strong>${escapeHtml(partnerName)}</strong>
            </td>
            <td style="width:50%;text-align:center;vertical-align:top;">
              <strong>${escapeHtml(signerTitle.toUpperCase())}</strong><br/><em>(Ký tên, đóng dấu)</em><br/><br/><br/><br/>
              <strong>${escapeHtml(signerName)}</strong>
            </td>
          </tr>
        </table>
      `;

      return {
        title: `${idx + 1}. ${docDef.titlePrefix} - ${projectName.slice(0, 36)}`,
        folder: selectedBundle.folder,
        payload: {
          html: `${header}${body}${signature}`,
          fontFamily: 'Times New Roman',
          pageSize: 'A4' as const,
          margins: 'vn_official' as const,
          zoom: 100,
        },
      };
    });

    onCreateWordDocsBatch(generated);
    setCreatedCount(generated.length);
    setTimeout(() => onClose(), 450);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileStack className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi
                  ? 'Kho Mẫu theo Ngành nghề & Nghị định 30 Liên kết Thông minh'
                  : 'Smart Industry Multi-Document Bundles (Decree 30 Standard)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Nhập 1 biểu mẫu duy nhất → sinh trọn bộ 3–4 hồ sơ liên kết (Tờ trình + Quyết định + Hợp đồng + Nghiệm thu).'
                  : 'Fill 1 smart form to generate 3–4 linked, cross-referenced official VinaDoc files at once.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-5">
          {/* 6 Industry Selector */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {INDUSTRY_BUNDLES.map((ind) => {
              const Icon = ind.icon;
              const active = ind.id === industryId;
              return (
                <button
                  key={ind.id}
                  type="button"
                  onClick={() => setIndustryId(ind.id)}
                  className={`p-3 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-4 h-4 mb-1.5" />
                  <div className="text-xs font-bold leading-snug">{isVi ? ind.nameVi : ind.nameEn}</div>
                  <div className="text-[11px] opacity-70 mt-0.5">{ind.docs.length} văn bản</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Smart Form */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Tên đơn vị / Công ty / Trường học' : 'Organization Name'}
                </span>
                <input
                  value={orgName}
                  onChange={(e) => setOrgName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Tên dự án / Gói việc / Vị trí / Khóa học' : 'Project / Matter Name'}
                </span>
                <input
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Đối tác / Nhà thầu / Ứng viên liên quan' : 'Counterparty / Partner / Person'}
                </span>
                <input
                  value={partnerName}
                  onChange={(e) => setPartnerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Giá trị / Kinh phí (VNĐ)' : 'Value (VND)'}
                </span>
                <input
                  type="number"
                  value={amountVnd}
                  onChange={(e) => setAmountVnd(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono tabular-nums"
                />
                <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  {amountFormatted} VNĐ · {amountWords}
                </div>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Số hiệu gốc & Địa danh' : 'Base Reference & City'}
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    value={baseNum}
                    onChange={(e) => setBaseNum(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Người ký đại diện' : 'Signer Name'}
                </span>
                <input
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {isVi ? 'Chức danh người ký' : 'Signer Title'}
                </span>
                <input
                  value={signerTitle}
                  onChange={(e) => setSignerTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </label>
            </div>

            {/* Linked Documents Preview */}
            <div className="lg:col-span-5 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 space-y-3">
              <div className="text-xs font-bold text-slate-900 dark:text-white">
                {isVi
                  ? `Bộ hồ sơ sẽ sinh tự động (${selectedBundle.docs.length} file VinaDoc chuẩn NĐ 30)`
                  : `Bundle Preview (${selectedBundle.docs.length} linked VinaDoc files)`}
              </div>
              <div className="space-y-2">
                {selectedBundle.docs.map((d, i) => (
                  <div
                    key={d.codePrefix}
                    className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 flex items-start gap-2.5"
                  >
                    <div className="w-6 h-6 rounded-md bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {i + 1}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">{d.titlePrefix}</div>
                      <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        Số: {baseNum}/{d.codePrefix} · Thư mục: {selectedBundle.folder}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              {createdCount !== null && (
                <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Đã sinh trọn bộ {createdCount} văn bản liên kết vào Workspace!
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {isVi
              ? 'Miễn phí 0đ · Tự động căn lề chuẩn Nghị định 30/2020/NĐ-CP & đọc số tiền thành chữ.'
              : 'Free 0đ · Decree 30/2020/NĐ-CP layout & automated VND word conversion.'}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300">
              {isVi ? 'Đóng' : 'Close'}
            </button>
            <button
              type="button"
              onClick={handleGenerateBundle}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileStack className="w-4 h-4" />
              {isVi ? `Sinh trọn bộ ${selectedBundle.docs.length} hồ sơ ngay` : `Generate ${selectedBundle.docs.length}-Doc Bundle`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
