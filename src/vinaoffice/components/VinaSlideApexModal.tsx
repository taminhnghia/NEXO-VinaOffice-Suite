import { memberAuthFetch } from '../../utils/memberAuth';
import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  FileText,
  Film,
  Flame,
  Globe,
  Languages,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Printer,
  Sliders,
  Sparkles,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  ExcelPayload,
  OfficeDocument,
  PptPayload,
  SlideItem,
  WordPayload,
} from '../types';

export type VinaSlideApexTab =
  | 'live_whatif'
  | 'tough_qa'
  | 'adaptive_deck'
  | 'slide_video'
  | 'translate';

interface VinaSlideApexModalProps {
  open: boolean;
  initialTab?: VinaSlideApexTab;
  title: string;
  payload: PptPayload;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  onClose: () => void;
  onChange: (next: PptPayload) => void;
  onCreateWordDoc?: (docTitle: string, wordPayload: WordPayload) => void;
}

interface ToughQaItem {
  question: string;
  slideRef: number;
  difficulty: 'hard' | 'critical';
  suggestedAnswer: string;
  proofPoint: string;
}

interface AdaptiveSlideDraft {
  title: string;
  subtitle: string;
  bullets: string[];
  kpiValue?: string;
  kpiLabel?: string;
  speakerNotes: string;
}

function summarizeDeckForAi(title: string, payload: PptPayload): string {
  return [
    `DECK TITLE: ${title}`,
    `TOTAL SLIDES: ${payload.slides.length}`,
    ...payload.slides.map((sl, idx) => {
      const texts = sl.elements
        .map((e) => [e.content, e.subContent].filter(Boolean).join(' — '))
        .filter(Boolean)
        .join(' | ');
      return `Slide #${idx + 1} [${sl.title}]: ${texts}${sl.speakerNotes ? ` (Notes: ${sl.speakerNotes})` : ''}`;
    }),
  ].join('\n');
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.replace(/\r/g, '').split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

export const VinaSlideApexModal: React.FC<VinaSlideApexModalProps> = ({
  open,
  initialTab = 'live_whatif',
  title,
  payload,
  lang,
  allDocs = [],
  onClose,
  onChange,
  onCreateWordDoc,
}) => {
  const isEn = lang === 'en';
  const [activeTab, setActiveTab] = useState<VinaSlideApexTab>(initialTab);
  const [toastMsg, setToastMsg] = useState('');

  // Tab 1: Live What-If Interactive Slide Simulator
  const [baseRevenueM, setBaseRevenueM] = useState<number>(1200); // triệu VNĐ / quý
  const [baseCostM, setBaseCostM] = useState<number>(780);
  const [growthPct, setGrowthPct] = useState<number>(18);
  const [discountPct, setDiscountPct] = useState<number>(5);
  const [costOptPct, setCostOptPct] = useState<number>(8);
  const [whatIfFullscreen, setWhatIfFullscreen] = useState(false);

  // Tab 2: Tough Q&A Simulator
  const [qaPersona, setQaPersona] = useState('Ban Giám đốc (CEO / CFO)');
  const [qaLoading, setQaLoading] = useState(false);
  const [qaError, setQaError] = useState('');
  const [qaList, setQaList] = useState<ToughQaItem[]>([]);

  // Tab 3: Adaptive Deck (3-min Pitch & Handout)
  const [pitchLoading, setPitchLoading] = useState(false);
  const [pitchError, setPitchError] = useState('');
  const [pitchDrafts, setPitchDrafts] = useState<AdaptiveSlideDraft[]>([]);

  // Tab 4: Slide-to-Video Renderer
  const [secPerSlide, setSecPerSlide] = useState(4);
  const [enableVoice, setEnableVoice] = useState(true);
  const [enableSubtitles, setEnableSubtitles] = useState(true);
  const [bilingualSubHint, setBilingualSubHint] = useState('VinaOffice AI · Bilingual Subtitle Ready');
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stopVideoRef = useRef(false);

  // Tab 5: Bilingual Slide Mirror
  const [targetLang, setTargetLang] = useState<'en' | 'vi' | 'ja' | 'ko' | 'zh'>('en');
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState('');
  const [translatedItems, setTranslatedItems] = useState<Record<string, string>>({});
  const [translatedCount, setTranslatedCount] = useState(0);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(''), 2800);
  };

  // Excel sources for pulling real baseline numbers into What-If slide
  const excelDocs = useMemo(
    () =>
      allDocs.filter(
        (d) => d.type === 'excel' && (d.payload as ExcelPayload | undefined)?.sheets?.length
      ),
    [allDocs]
  );

  // What-If Live Projections (4 Quarters)
  const whatIfQuarters = useMemo(() => {
    const quarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    return quarters.map((q, idx) => {
      const growthFactor = Math.pow(1 + growthPct / 100, idx);
      const netRev = Math.round(baseRevenueM * growthFactor * (1 - discountPct / 100));
      const netCost = Math.round(baseCostM * Math.pow(1 + (growthPct * 0.45) / 100, idx) * (1 - costOptPct / 100));
      const profit = netRev - netCost;
      const margin = netRev > 0 ? Math.round((profit / netRev) * 100) : 0;
      return { q, netRev, netCost, profit, margin };
    });
  }, [baseRevenueM, baseCostM, growthPct, discountPct, costOptPct]);

  const whatIfTotals = useMemo(() => {
    const rev = whatIfQuarters.reduce((s, q) => s + q.netRev, 0);
    const cost = whatIfQuarters.reduce((s, q) => s + q.netCost, 0);
    const profit = rev - cost;
    const margin = rev > 0 ? Math.round((profit / rev) * 100) : 0;
    const maxVal = Math.max(100, ...whatIfQuarters.map((q) => Math.max(q.netRev, q.netCost, Math.abs(q.profit))));
    return { rev, cost, profit, margin, maxVal };
  }, [whatIfQuarters]);

  if (!open) return null;

  const handleImportBaselineFromSheet = (docId: string) => {
    const doc = excelDocs.find((d) => d.id === docId);
    const xl = doc?.payload as ExcelPayload | undefined;
    if (!xl?.sheets?.[0]) return;
    const cells = xl.sheets[0].cells;
    const nums: number[] = [];
    Object.values(cells).forEach((v) => {
      const n = Number(String(v || '').replace(/[^\d.-]/g, ''));
      if (Number.isFinite(n) && n > 100000) nums.push(n);
    });
    if (nums.length > 0) {
      const sumM = Math.max(100, Math.round(nums.reduce((a, b) => a + b, 0) / 1_000_000));
      setBaseRevenueM(sumM);
      setBaseCostM(Math.round(sumM * 0.65));
      showToast(`Đã nạp số liệu gốc (${sumM.toLocaleString('vi-VN')} triệu) từ "${doc?.title || ''}"!`);
    }
  };

  const handleInsertWhatIfSlide = () => {
    const newSlide: SlideItem = {
      id: `sl_whatif_${Date.now()}`,
      title: isEn ? 'Interactive Financial Scenario Projection' : 'Mô phỏng Kịch bản Tài chính Sống (What-If)',
      layout: 'kpi',
      speakerNotes: `Kịch bản trình chiếu: Tăng trưởng +${growthPct}%, Chiết khấu ${discountPct}%, Tối ưu chi phí -${costOptPct}%. Tổng doanh thu năm ${whatIfTotals.rev.toLocaleString('vi-VN')} triệu, Lợi nhuận ${whatIfTotals.profit.toLocaleString('vi-VN')} triệu (Biên ${whatIfTotals.margin}%).`,
      elements: [
        {
          id: `wi_h_${Date.now()}`,
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 12,
          content: isEn
            ? `Scenario Forecast (+${growthPct}% Growth · -${costOptPct}% Cost)`
            : `Kịch bản Tài chính (Tăng trưởng +${growthPct}% · Tối ưu CP -${costOptPct}%)`,
          fontSize: 22,
          bold: true,
          color: '#0f172a',
        },
        {
          id: `wi_k1_${Date.now()}`,
          type: 'kpi',
          x: 6,
          y: 25,
          w: 28,
          h: 28,
          content: `${whatIfTotals.rev.toLocaleString('vi-VN')} Tr`,
          subContent: isEn ? 'Projected Annual Revenue' : 'Tổng Doanh thu Năm (Triệu đ)',
          fontSize: 24,
          bold: true,
          color: '#1d4ed8',
          bg: '#eff6ff',
          borderRadius: 12,
        },
        {
          id: `wi_k2_${Date.now()}`,
          type: 'kpi',
          x: 36,
          y: 25,
          w: 28,
          h: 28,
          content: `${whatIfTotals.profit.toLocaleString('vi-VN')} Tr`,
          subContent: isEn ? 'Projected Net Profit' : 'Lợi nhuận Dự kiến (Triệu đ)',
          fontSize: 24,
          bold: true,
          color: '#047857',
          bg: '#ecfdf5',
          borderRadius: 12,
        },
        {
          id: `wi_k3_${Date.now()}`,
          type: 'kpi',
          x: 66,
          y: 25,
          w: 28,
          h: 28,
          content: `${whatIfTotals.margin}%`,
          subContent: isEn ? 'Net Profit Margin' : 'Biên Lợi nhuận Ròng',
          fontSize: 24,
          bold: true,
          color: '#7c3aed',
          bg: '#f5f3ff',
          borderRadius: 12,
        },
        {
          id: `wi_tbl_${Date.now()}`,
          type: 'table',
          x: 6,
          y: 58,
          w: 88,
          h: 34,
          content: 'Quarterly What-If Table',
          tableData: [
            ['Quý', 'Doanh thu (Tr)', 'Chi phí (Tr)', 'Lợi nhuận (Tr)', 'Biên LN'],
            ...whatIfQuarters.map((q) => [
              q.q,
              q.netRev.toLocaleString('vi-VN'),
              q.netCost.toLocaleString('vi-VN'),
              q.profit.toLocaleString('vi-VN'),
              `${q.margin}%`,
            ]),
          ],
        },
      ],
    };
    const nextSlides = [...payload.slides, newSlide];
    onChange({ ...payload, slides: nextSlides, activeSlideIndex: nextSlides.length - 1 });
    showToast(isEn ? 'Inserted What-If Scenario slide into deck!' : 'Đã chèn Slide Kịch bản Tài chính vào bộ slide!');
  };

  const handleRunToughQa = async () => {
    if (qaLoading) return;
    setQaLoading(true);
    setQaError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/slide-apex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'tough_qa',
          persona: qaPersona,
          deckSummary: summarizeDeckForAi(title, payload),
          lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setQaError(data.error || 'Không thể chạy giả lập phản biện.');
      } else {
        setQaList(data.questions || []);
      }
    } catch {
      setQaError('Lỗi kết nối máy chủ AI.');
    } finally {
      setQaLoading(false);
    }
  };

  const handleInsertQaBackupSlide = () => {
    if (qaList.length === 0) return;
    const top4 = qaList.slice(0, 4);
    const newSlide: SlideItem = {
      id: `sl_qa_backup_${Date.now()}`,
      title: isEn ? 'Appendix: Prepared Q&A Brief' : 'Phụ lục: Giải đáp Phản biện Trọng yếu (Q&A)',
      layout: 'bullets',
      speakerNotes: top4.map((q, i) => `Q${i + 1}: ${q.question}\nA: ${q.suggestedAnswer}`).join('\n\n'),
      elements: [
        {
          id: `qab_h_${Date.now()}`,
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 12,
          content: isEn ? `Q&A Appendix · ${qaPersona}` : `Phụ lục Phản biện · ${qaPersona}`,
          fontSize: 22,
          bold: true,
          color: '#0f172a',
        },
        {
          id: `qab_b_${Date.now()}`,
          type: 'bullets',
          x: 6,
          y: 24,
          w: 88,
          h: 68,
          content: top4
            .map((q, i) => `${i + 1}. [Slide #${q.slideRef}] ${q.question}\n   → ${q.suggestedAnswer}`)
            .join('\n\n'),
          fontSize: 13,
          color: '#334155',
        },
      ],
    };
    const nextSlides = [...payload.slides, newSlide];
    onChange({ ...payload, slides: nextSlides, activeSlideIndex: nextSlides.length - 1 });
    showToast('Đã chèn Slide Phụ lục Q&A vào cuối bài thuyết trình!');
  };

  const handleGenerate3MinPitch = async () => {
    if (pitchLoading) return;
    setPitchLoading(true);
    setPitchError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/slide-apex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'adaptive_pitch',
          deckSummary: summarizeDeckForAi(title, payload),
          lang,
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setPitchError(data.error || 'Không thể nén bộ slide 3 phút.');
      } else {
        setPitchDrafts(data.slides || []);
      }
    } catch {
      setPitchError('Lỗi kết nối máy chủ AI.');
    } finally {
      setPitchLoading(false);
    }
  };

  const handleApply3MinPitch = (replaceDeck: boolean) => {
    if (pitchDrafts.length === 0) return;
    const generatedSlides: SlideItem[] = pitchDrafts.map((s, idx) => ({
      id: `sl_3min_${idx}_${Date.now()}`,
      title: s.title,
      layout: idx === 0 ? 'title' : s.kpiValue ? 'kpi' : 'bullets',
      speakerNotes: s.speakerNotes,
      elements: [
        {
          id: `p3_h_${idx}`,
          type: 'heading',
          x: 7,
          y: 10,
          w: 86,
          h: 14,
          content: s.title,
          fontSize: idx === 0 ? 32 : 24,
          bold: true,
          color: idx === 0 ? '#ffffff' : '#0f172a',
        },
        {
          id: `p3_sub_${idx}`,
          type: 'text',
          x: 7,
          y: 25,
          w: 86,
          h: 10,
          content: s.subtitle,
          fontSize: 15,
          color: idx === 0 ? '#cbd5e1' : '#475569',
        },
        {
          id: `p3_b_${idx}`,
          type: 'bullets',
          x: 7,
          y: 38,
          w: s.kpiValue ? 54 : 86,
          h: 52,
          content: (s.bullets || []).map((b) => `• ${b}`).join('\n'),
          fontSize: 15,
          color: idx === 0 ? '#f8fafc' : '#1e293b',
        },
        ...(s.kpiValue
          ? [
              {
                id: `p3_kpi_${idx}`,
                type: 'kpi' as const,
                x: 65,
                y: 38,
                w: 28,
                h: 36,
                content: s.kpiValue,
                subContent: s.kpiLabel || 'KPI Trọng tâm',
                fontSize: 24,
                bold: true,
                color: '#1d4ed8',
                bg: '#eff6ff',
                borderRadius: 14,
              },
            ]
          : []),
      ],
    }));

    const nextSlides = replaceDeck ? generatedSlides : [...generatedSlides, ...payload.slides];
    onChange({ ...payload, slides: nextSlides, activeSlideIndex: 0 });
    showToast(
      replaceDeck
        ? 'Đã chuyển sang Bản Pitch 3 phút (6 slide tinh gọn)!'
        : 'Đã chèn 6 slide Tóm tắt 3 phút vào đầu bộ slide!'
    );
  };

  const handlePrintHandoutPdf = () => {
    const blocks = payload.slides
      .map((sl, idx) => {
        const body = sl.elements
          .map((e) => `<div style="margin:4px 0;">${e.content}${e.subContent ? ` — <em>${e.subContent}</em>` : ''}</div>`)
          .join('');
        return `<div style="border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:16px;page-break-inside:avoid;">
          <div style="font-size:11px;font-weight:700;color:#2563eb;">SLIDE #${idx + 1}</div>
          <h3 style="margin:4px 0 8px;font-size:16px;">${sl.title}</h3>
          <div style="font-size:13px;color:#1e293b;background:#f8fafc;padding:10px;border-radius:8px;margin-bottom:8px;">${body}</div>
          <div style="font-size:12px;color:#475569;"><strong>Ghi chú diễn giả & Giải thích:</strong> ${sl.speakerNotes || 'Chưa có ghi chú.'}</div>
        </div>`;
      })
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return;
    doc.open();
    doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>${title} — Handout</title></head><body style="font-family:sans-serif;padding:20px;"><h1>${title} — Bản Handout Đọc Trước</h1>${blocks}</body></html>`);
    doc.close();
    window.setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      window.setTimeout(() => document.body.removeChild(iframe), 1200);
    }, 250);
  };

  // Real Canvas + MediaRecorder Slide-to-Video Engine
  const handleRenderSlideVideo = async () => {
    const canvas = canvasRef.current;
    if (!canvas || recordingVideo) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    stopVideoRef.current = false;
    setRecordingVideo(true);
    setRecordedVideoUrl('');
    setVideoProgress(0);

    const stream = canvas.captureStream(30);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm';
    const recorder = new MediaRecorder(stream, { mimeType: mime });
    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };

    const donePromise = new Promise<string>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        resolve(URL.createObjectURL(blob));
      };
    });

    recorder.start();

    const slides = payload.slides.filter((s) => !s.skipped);
    const totalSlides = Math.max(1, slides.length);
    const W = canvas.width;
    const H = canvas.height;

    const drawSlideFrame = (sl: SlideItem, idx: number, alpha: number) => {
      ctx.save();
      ctx.globalAlpha = 1;
      // Background
      const isDarkSlide = idx === 0 || sl.layout === 'title';
      const grad = ctx.createLinearGradient(0, 0, W, H);
      if (isDarkSlide) {
        grad.addColorStop(0, '#0f172a');
        grad.addColorStop(1, '#1e3a8a');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(1, '#f1f5f9');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      ctx.globalAlpha = alpha;
      // Top accent line
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(0, 0, W, 8);

      // Slide badge
      ctx.fillStyle = isDarkSlide ? '#93c5fd' : '#2563eb';
      ctx.font = 'bold 18px Inter, sans-serif';
      ctx.fillText(`VINAOFFICE STUDIO · SLIDE ${idx + 1}/${totalSlides}`, 56, 54);

      // Slide title
      ctx.fillStyle = isDarkSlide ? '#ffffff' : '#0f172a';
      ctx.font = 'bold 42px Inter, sans-serif';
      const titleLines = wrapCanvasText(ctx, sl.title || `Slide ${idx + 1}`, W - 112);
      titleLines.slice(0, 2).forEach((ln, li) => {
        ctx.fillText(ln, 56, 114 + li * 50);
      });

      // Slide elements content
      let cursorY = 114 + Math.min(2, titleLines.length) * 50 + 28;
      ctx.font = '24px Inter, sans-serif';
      ctx.fillStyle = isDarkSlide ? '#e2e8f0' : '#334155';
      for (const el of sl.elements) {
        if (el.content === sl.title) continue;
        const rawLines = String(el.content || '').split('\n');
        for (const rl of rawLines) {
          const wrapped = wrapCanvasText(ctx, rl.trim(), W - 120);
          for (const wl of wrapped) {
            if (cursorY > H - 150) break;
            ctx.fillText(wl, 56, cursorY);
            cursorY += 34;
          }
        }
        cursorY += 10;
      }

      // Bilingual Subtitle Bar at bottom
      if (enableSubtitles) {
        const subText = (sl.speakerNotes || sl.title || '').replace(/\s+/g, ' ').trim();
        ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
        ctx.fillRect(36, H - 116, W - 72, 86);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px Inter, sans-serif';
        const subLines = wrapCanvasText(ctx, subText.slice(0, 180), W - 110);
        ctx.fillText(subLines[0] || '', 56, H - 80);
        ctx.fillStyle = '#93c5fd';
        ctx.font = '16px Inter, sans-serif';
        ctx.fillText(subLines[1] || bilingualSubHint, 56, H - 48);
      }

      ctx.restore();
    };

    try {
      for (let i = 0; i < slides.length; i += 1) {
        if (stopVideoRef.current) break;
        const sl = slides[i];
        if (enableVoice && typeof window !== 'undefined' && 'speechSynthesis' in window) {
          try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(sl.speakerNotes || sl.title);
            utter.lang = isEn ? 'en-US' : 'vi-VN';
            utter.rate = 1.02;
            window.speechSynthesis.speak(utter);
          } catch {
            // ignore speech error
          }
        }
        const totalFrames = Math.max(20, secPerSlide * 15);
        for (let f = 0; f < totalFrames; f += 1) {
          if (stopVideoRef.current) break;
          const alpha = Math.min(1, f / 6);
          drawSlideFrame(sl, i, alpha);
          setVideoProgress(Math.round(((i + f / totalFrames) / totalSlides) * 100));
          await new Promise((r) => window.setTimeout(r, 66));
        }
      }
    } finally {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recorder.stop();
      const url = await donePromise;
      setRecordedVideoUrl(url);
      setVideoProgress(100);
      setRecordingVideo(false);
      showToast('Đã xuất xong Video Thuyết trình (.webm) kèm phụ đề!');
    }
  };

  const handleTranslateDeck = async () => {
    if (translating) return;
    const entries: Array<{ id: string; text: string }> = [];
    payload.slides.forEach((sl, sIdx) => {
      if (sl.title?.trim()) entries.push({ id: `s:${sIdx}:title`, text: sl.title });
      if (sl.speakerNotes?.trim()) entries.push({ id: `s:${sIdx}:notes`, text: sl.speakerNotes });
      sl.elements.forEach((el, eIdx) => {
        if (el.content?.trim()) entries.push({ id: `s:${sIdx}:e:${eIdx}:c`, text: el.content });
        if (el.subContent?.trim()) entries.push({ id: `s:${sIdx}:e:${eIdx}:sc`, text: el.subContent });
      });
    });
    if (entries.length === 0) return;

    setTranslating(true);
    setTranslateError('');
    try {
      const resp = await memberAuthFetch('/api/ai/apex/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'slide', targetLang, payload: entries }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setTranslateError(data.error || 'Dịch bộ slide thất bại.');
      } else {
        const map: Record<string, string> = {};
        (data.items || []).forEach((it: { id: string; text: string }) => {
          map[it.id] = it.text;
        });
        setTranslatedItems(map);
        setTranslatedCount(Object.keys(map).length);
      }
    } catch {
      setTranslateError('Lỗi kết nối máy chủ dịch.');
    } finally {
      setTranslating(false);
    }
  };

  const handleApplyDeckTranslation = () => {
    const nextSlides = payload.slides.map((sl, sIdx) => ({
      ...sl,
      title: translatedItems[`s:${sIdx}:title`] || sl.title,
      speakerNotes: translatedItems[`s:${sIdx}:notes`] || sl.speakerNotes,
      elements: sl.elements.map((el, eIdx) => ({
        ...el,
        content: translatedItems[`s:${sIdx}:e:${eIdx}:c`] || el.content,
        subContent: translatedItems[`s:${sIdx}:e:${eIdx}:sc`] || el.subContent,
      })),
    }));
    onChange({ ...payload, slides: nextSlides });
    showToast('Đã áp dụng bản dịch toàn bộ Deck (giữ nguyên 100% bố cục & tọa độ)!');
  };

  const tabs: Array<{ id: VinaSlideApexTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'live_whatif', label: isEn ? 'Live What-If Slide' : 'Slide Kịch bản Sống', icon: Sliders },
    { id: 'tough_qa', label: isEn ? 'AI Tough Q&A' : 'Phản biện AI Trước giờ G', icon: Flame },
    { id: 'adaptive_deck', label: isEn ? '3-Min Pitch & Handout' : 'Bản 3 Phút & Handout', icon: Layers },
    { id: 'slide_video', label: isEn ? 'Slide → Video + Sub' : 'Xuất Video + Giọng AI', icon: Film },
    { id: 'translate', label: isEn ? 'Bilingual Deck Mirror' : 'Dịch Giữ Bố cục', icon: Languages },
  ];

  const langLabels: Record<string, string> = {
    en: 'Tiếng Anh (EN)',
    vi: 'Tiếng Việt (VI)',
    ja: 'Tiếng Nhật (JA)',
    ko: 'Tiếng Hàn (KO)',
    zh: 'Tiếng Trung (ZH)',
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div
        className={`${
          whatIfFullscreen ? 'w-screen h-screen rounded-none' : 'w-full max-w-6xl max-h-[92vh] rounded-2xl'
        } bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50 dark:bg-slate-900">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-slate-950 dark:text-white truncate">
                VinaSlide Apex Studio — {title}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Live What-If Interactive Slide · Tough Q&A Simulator · 3-Min Pitch & Handout · Slide-to-Video · Bilingual Mirror'
                  : 'Slide Kịch bản Sống · Phản biện AI · Bản Pitch 3 phút & Handout · Xuất Video kèm giọng đọc & Dịch giữ bố cục'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {toastMsg && (
          <div className="px-5 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMsg}</span>
          </div>
        )}

        {/* Tab Bar */}
        {!whatIfFullscreen && (
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bg-white dark:bg-slate-950">
            {tabs.map((t) => {
              const IconComp = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-slate-950 dark:bg-white text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TAB 1: LIVE WHAT-IF INTERACTIVE SLIDE */}
          {activeTab === 'live_whatif' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
              {/* Left Sliders */}
              <div className="lg:col-span-4 p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                    {isEn ? 'Live Scenario Controls' : 'Thanh trượt Kịch bản Sống'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setWhatIfFullscreen((p) => !p)}
                    className="h-8 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1"
                  >
                    {whatIfFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    <span>{whatIfFullscreen ? 'Thu gọn' : 'Chiếu lớn'}</span>
                  </button>
                </div>

                {excelDocs.length > 0 && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Nạp số liệu gốc từ VinaSheet:</label>
                    <select
                      defaultValue=""
                      onChange={(e) => {
                        if (e.target.value) handleImportBaselineFromSheet(e.target.value);
                      }}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                    >
                      <option value="">-- Chọn bảng tính VinaSheet --</option>
                      {excelDocs.map((d) => (
                        <option key={d.id} value={d.id}>{d.title}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Doanh thu Q1 (Tr)</label>
                    <input
                      type="number"
                      value={baseRevenueM}
                      onChange={(e) => setBaseRevenueM(Math.max(10, Number(e.target.value)))}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-bold text-slate-500">Chi phí Q1 (Tr)</label>
                    <input
                      type="number"
                      value={baseCostM}
                      onChange={(e) => setBaseCostM(Math.max(10, Number(e.target.value)))}
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span>Tăng trưởng Khách hàng / Quý</span>
                      <span className="text-blue-600 tabular-nums">+{growthPct}%</span>
                    </div>
                    <input type="range" min={-10} max={50} value={growthPct} onChange={(e) => setGrowthPct(Number(e.target.value))} className="w-full accent-blue-600" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span>Tỷ lệ Chiết khấu / Ưu đãi</span>
                      <span className="text-amber-600 tabular-nums">{discountPct}%</span>
                    </div>
                    <input type="range" min={0} max={30} value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="w-full accent-amber-500" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-bold mb-1">
                      <span>Tối ưu Chi phí Vận hành</span>
                      <span className="text-emerald-600 tabular-nums">-{costOptPct}%</span>
                    </div>
                    <input type="range" min={0} max={35} value={costOptPct} onChange={(e) => setCostOptPct(Number(e.target.value))} className="w-full accent-emerald-600" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleInsertWhatIfSlide}
                  className="w-full h-10 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Chèn kịch bản này thành Slide mới</span>
                </button>
              </div>

              {/* Right Live Interactive Stage */}
              <div className="lg:col-span-8 p-6 rounded-2xl bg-slate-950 text-white border border-slate-800 flex flex-col justify-between gap-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-widest text-blue-400">
                      LIVE INTERACTIVE BOARDROOM WIDGET
                    </div>
                    <h3 className="text-xl font-extrabold mt-0.5">
                      Mô phỏng Doanh thu & Lợi nhuận 4 Quý trực tiếp
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] text-slate-400">Biên Lợi nhuận Ròng</div>
                    <div className={`text-2xl font-extrabold tabular-nums ${whatIfTotals.margin >= 20 ? 'text-emerald-400' : whatIfTotals.margin >= 0 ? 'text-amber-400' : 'text-rose-400'}`}>
                      {whatIfTotals.margin}%
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">Tổng Doanh thu năm</div>
                    <div className="text-xl sm:text-2xl font-extrabold text-blue-400 tabular-nums mt-0.5">
                      {whatIfTotals.rev.toLocaleString('vi-VN')} Tr
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">Tổng Chi phí năm</div>
                    <div className="text-xl sm:text-2xl font-extrabold text-slate-200 tabular-nums mt-0.5">
                      {whatIfTotals.cost.toLocaleString('vi-VN')} Tr
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                    <div className="text-[11px] text-slate-400">Lợi nhuận ròng dự kiến</div>
                    <div className={`text-xl sm:text-2xl font-extrabold tabular-nums mt-0.5 ${whatIfTotals.profit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {whatIfTotals.profit.toLocaleString('vi-VN')} Tr
                    </div>
                  </div>
                </div>

                {/* Live 4-Quarter Bar Chart */}
                <div className="grid grid-cols-4 gap-4 items-end h-48 pt-4 border-t border-slate-800">
                  {whatIfQuarters.map((q) => {
                    const revH = Math.max(8, Math.round((q.netRev / whatIfTotals.maxVal) * 140));
                    const profH = Math.max(8, Math.round((Math.max(0, q.profit) / whatIfTotals.maxVal) * 140));
                    return (
                      <div key={q.q} className="flex flex-col items-center gap-2">
                        <div className="w-full flex items-end justify-center gap-2 h-36">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[10px] font-bold text-blue-300 tabular-nums">{q.netRev}</span>
                            <div
                              className="w-7 sm:w-9 rounded-t-lg bg-blue-500 transition-all duration-150"
                              style={{ height: `${revH}px` }}
                            />
                          </div>
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-[10px] font-bold text-emerald-300 tabular-nums">{q.profit}</span>
                            <div
                              className={`w-7 sm:w-9 rounded-t-lg transition-all duration-150 ${q.profit >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                              style={{ height: `${profH}px` }}
                            />
                          </div>
                        </div>
                        <div className="text-xs font-extrabold text-slate-300">{q.q} · {q.margin}%</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: AI TOUGH Q&A SIMULATOR */}
          {activeTab === 'tough_qa' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-slate-600 dark:text-slate-300">Hội đồng Phản biện:</span>
                  {[
                    'Ban Giám đốc (CEO / CFO)',
                    'Nhà đầu tư VC / Quỹ đầu tư',
                    'Hội đồng Bảo vệ Khóa luận',
                    'Khách hàng Doanh nghiệp khó tính',
                  ].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setQaPersona(p)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold border ${
                        qaPersona === p
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={qaLoading}
                    onClick={handleRunToughQa}
                    className="h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {qaLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Flame className="w-4 h-4" />}
                    <span>{qaLoading ? 'Đang tạo câu hỏi hóc búa...' : 'Bắt đầu Thử lửa 8 câu hỏi'}</span>
                  </button>
                  {qaList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleInsertQaBackupSlide}
                      className="h-9 px-3.5 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold"
                    >
                      Chèn Slide Q&A Dự phòng
                    </button>
                  )}
                </div>
              </div>

              {qaError && <p className="text-xs font-medium text-rose-600">{qaError}</p>}

              {qaList.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {qaList.map((item, idx) => (
                    <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-indigo-600 dark:text-indigo-400">
                          Câu #{idx + 1} · Dẫn chứng Slide #{item.slideRef}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                            item.difficulty === 'critical'
                              ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                          }`}
                        >
                          {item.difficulty === 'critical' ? 'Rất gắt' : 'Hóc búa'}
                        </span>
                      </div>
                      <h4 className="text-sm font-extrabold text-slate-950 dark:text-white leading-snug">
                        “{item.question}”
                      </h4>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed bg-emerald-50/70 dark:bg-emerald-950/30 p-2.5 rounded-lg">
                        <strong>Gợi ý trả lời chuẩn:</strong> {item.suggestedAnswer}
                      </p>
                      <p className="text-[11px] text-slate-500">📌 Điểm nhấn cần nêu: {item.proofPoint}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 space-y-2">
                  <Flame className="w-9 h-9 text-rose-500 mx-auto" />
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    Chọn hội đồng phản biện và bấm "Bắt đầu Thử lửa" để nhận 8 câu hỏi khó nhất trước giờ thuyết trình
                  </p>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: ADAPTIVE DECK (3-MIN PITCH + HANDOUT PDF) */}
          {activeTab === 'adaptive_deck' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
                  <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                    1. Bản Pitch 3 Phút (6 Slide Tinh gọn)
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Tự động rút gọn toàn bộ {payload.slides.length} slide hiện tại thành đúng 6 trang đắt giá nhất (30 giây/slide) để báo cáo nhanh cho Lãnh đạo hoặc Nhà đầu tư.
                  </p>
                  <button
                    type="button"
                    disabled={pitchLoading}
                    onClick={handleGenerate3MinPitch}
                    className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    {pitchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    <span>{pitchLoading ? 'Đang chắt lọc 6 slide...' : 'Tạo Bản Pitch 3 phút ngay'}</span>
                  </button>
                  {pitchError && <p className="text-xs text-rose-600">{pitchError}</p>}
                </div>

                <div className="p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 space-y-3">
                  <h3 className="text-base font-extrabold text-slate-950 dark:text-white">
                    2. Bản Handout PDF Đầy đủ Ghi chú Diễn giả
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    Ghép từng trang slide cùng toàn bộ Ghi chú Diễn giả thành tài liệu đọc trước gọn đẹp để gửi email khách hàng hoặc hội đồng trước buổi họp.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handlePrintHandoutPdf}
                      className="h-10 px-4 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Printer className="w-4 h-4" />
                      <span>In / Lưu Handout PDF</span>
                    </button>
                    {onCreateWordDoc && (
                      <button
                        type="button"
                        onClick={() => {
                          const html =
                            `<h1>${title} — Tài liệu Handout</h1>` +
                            payload.slides
                              .map(
                                (sl, idx) =>
                                  `<h2>Slide ${idx + 1}: ${sl.title}</h2><ul>${sl.elements
                                    .map((e) => `<li>${e.content}</li>`)
                                    .join('')}</ul><p><em>Ghi chú diễn giả: ${sl.speakerNotes || '—'}</em></p>`
                              )
                              .join('');
                          onCreateWordDoc(`${title} — Handout`, {
                            html,
                            fontFamily: 'Times New Roman',
                            pageSize: 'A4',
                            margins: 'normal',
                            zoom: 100,
                          });
                          showToast('Đã tạo tài liệu Handout trong VinaDoc!');
                        }}
                        className="h-10 px-4 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-4 h-4" />
                        <span>Xuất sang VinaDoc</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {pitchDrafts.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-sm font-extrabold text-slate-950 dark:text-white">
                      Xem trước Bản Pitch 3 phút ({pitchDrafts.length} slide)
                    </h4>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleApply3MinPitch(false)}
                        className="h-9 px-3.5 rounded-xl bg-blue-600 text-white text-xs font-bold"
                      >
                        Chèn 6 Slide tóm tắt lên đầu Deck
                      </button>
                      <button
                        type="button"
                        onClick={() => handleApply3MinPitch(true)}
                        className="h-9 px-3.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-bold"
                      >
                        Thay toàn bộ bằng bản 3 phút
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {pitchDrafts.map((s, idx) => (
                      <div key={idx} className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2">
                        <div className="text-[10px] font-bold text-indigo-600 uppercase">Slide {idx + 1} · ~30 giây</div>
                        <div className="text-sm font-extrabold text-slate-950 dark:text-white">{s.title}</div>
                        <div className="text-xs text-slate-500">{s.subtitle}</div>
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                          {(s.bullets || []).map((b, bi) => (
                            <li key={bi}>• {b}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SLIDE-TO-VIDEO STUDIO */}
          {activeTab === 'slide_video' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-5 p-5 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-4">
                <h3 className="text-sm font-extrabold text-slate-950 dark:text-white">
                  Cấu hình Xuất Video Thuyết trình (.WEBM)
                </h3>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-bold">
                    <span>Thời lượng mỗi slide</span>
                    <span className="text-indigo-600">{secPerSlide} giây</span>
                  </div>
                  <input type="range" min={2} max={10} value={secPerSlide} onChange={(e) => setSecPerSlide(Number(e.target.value))} className="w-full accent-indigo-600" />
                </div>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <span className="inline-flex items-center gap-2"><Volume2 className="w-4 h-4 text-blue-600" /> Đọc thuyết minh tự động từ Ghi chú</span>
                  <input type="checkbox" checked={enableVoice} onChange={(e) => setEnableVoice(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                </label>
                <label className="flex items-center justify-between p-2.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-semibold cursor-pointer">
                  <span>Gắn thanh Phụ đề song ngữ trên Video</span>
                  <input type="checkbox" checked={enableSubtitles} onChange={(e) => setEnableSubtitles(e.target.checked)} className="w-4 h-4 accent-indigo-600" />
                </label>
                {enableSubtitles && (
                  <input
                    type="text"
                    value={bilingualSubHint}
                    onChange={(e) => setBilingualSubHint(e.target.value)}
                    placeholder="Dòng phụ đề phụ / chú thích thương hiệu..."
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                )}

                <div className="flex gap-2">
                  {!recordingVideo ? (
                    <button
                      type="button"
                      onClick={handleRenderSlideVideo}
                      className="flex-1 h-11 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                    >
                      <Play className="w-4 h-4" />
                      <span>Bắt đầu Xuất Video ({payload.slides.length} slide)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        stopVideoRef.current = true;
                      }}
                      className="flex-1 h-11 rounded-xl bg-rose-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                    >
                      <Square className="w-4 h-4" />
                      <span>Dừng & Hoàn tất ({videoProgress}%)</span>
                    </button>
                  )}
                </div>

                {recordedVideoUrl && (
                  <a
                    href={recordedVideoUrl}
                    download={`${title.replace(/[^a-zA-Z0-9_-]/g, '_')}_VinaSlide.webm`}
                    className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center justify-center gap-2"
                  >
                    <Download className="w-4 h-4" />
                    <span>Tải về file Video Thuyết trình (.WEBM)</span>
                  </a>
                )}
              </div>

              <div className="lg:col-span-7 space-y-3">
                <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-950 aspect-video relative">
                  <canvas ref={canvasRef} width={1280} height={720} className="w-full h-full object-contain" />
                  {!recordingVideo && !recordedVideoUrl && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-slate-300 p-6 text-center">
                      <Film className="w-10 h-10 text-indigo-400 mb-2" />
                      <p className="text-sm font-bold">Màn hình kết xuất Video HD 1280×720</p>
                      <p className="text-xs text-slate-400 mt-1">Bấm "Bắt đầu Xuất Video" để ghép tự động từng slide, hiệu ứng chuyển cảnh và phụ đề.</p>
                    </div>
                  )}
                </div>
                {recordedVideoUrl && (
                  <video src={recordedVideoUrl} controls className="w-full rounded-xl border border-slate-200 dark:border-slate-800" />
                )}
              </div>
            </div>
          )}

          {/* TAB 5: BILINGUAL DECK TRANSLATION */}
          {activeTab === 'translate' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe className="w-4 h-4 text-indigo-600" />
                  {(['en', 'vi', 'ja', 'ko', 'zh'] as const).map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setTargetLang(code)}
                      className={`h-8 px-3 rounded-lg text-xs font-bold border ${
                        targetLang === code
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      {langLabels[code]}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  disabled={translating}
                  onClick={handleTranslateDeck}
                  className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  {translating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Languages className="w-4 h-4" />}
                  <span>{translating ? 'Đang dịch toàn bộ bộ slide...' : 'Dịch giữ nguyên 100% bố cục slide'}</span>
                </button>
              </div>
              {translateError && <p className="text-xs text-rose-600">{translateError}</p>}

              {translatedCount > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-600">
                      Đã dịch xong {translatedCount} khối nội dung trên {payload.slides.length} slide!
                    </span>
                    <button
                      type="button"
                      onClick={handleApplyDeckTranslation}
                      className="h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Áp dụng bản dịch vào Deck hiện tại</span>
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-[360px] overflow-y-auto">
                    {payload.slides.map((sl, sIdx) => (
                      <div key={sl.id} className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs">
                        <div>
                          <div className="text-[10px] font-bold text-slate-400">SLIDE #{sIdx + 1} GỐC</div>
                          <div className="font-bold text-slate-900 dark:text-white mt-0.5">{sl.title}</div>
                        </div>
                        <div>
                          <div className="text-[10px] font-bold text-indigo-500">{langLabels[targetLang]}</div>
                          <div className="font-bold text-indigo-700 dark:text-indigo-300 mt-0.5">
                            {translatedItems[`s:${sIdx}:title`] || sl.title}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
