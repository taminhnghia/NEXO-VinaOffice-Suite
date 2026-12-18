import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  Film,
  Layers,
  LayoutGrid,
  Lock,
  Mic,
  MicOff,
  Music,
  Palette,
  Play,
  Sparkles,
  Square,
  Trash2,
  Unlock,
  Upload,
  Video,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  PptPayload,
  SlideBrandKit,
  SlideElement,
  SlideItem,
} from '../types';

export type VinaSlideUltimateTab = 'media_voice' | 'morph' | 'layout_brand' | 'video_export';

interface VinaSlideUltimateStudioModalProps {
  lang: AppLanguage;
  deckTitle: string;
  payload: PptPayload;
  activeSlideIndex: number;
  initialTab?: VinaSlideUltimateTab;
  onUpdatePayload: (next: PptPayload) => void;
  onStartPresentation: (fromIndex?: number) => void;
  onClose: () => void;
}

interface BrandPreset {
  id: string;
  name: string;
  kit: SlideBrandKit;
}

const BRAND_KIT_PRESETS: BrandPreset[] = [
  {
    id: 'vina_navy',
    name: 'Vina Corporate Navy',
    kit: {
      brandName: 'VinaCorp Group',
      primaryColor: '#0F172A',
      secondaryColor: '#1E293B',
      accentColor: '#2563EB',
      bgColor: '#0F172A',
      textColor: '#F8FAFC',
      fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
      locked: false,
    },
  },
  {
    id: 'fintech_emerald',
    name: 'Fintech Emerald',
    kit: {
      brandName: 'VinaFin Capital',
      primaryColor: '#064E3B',
      secondaryColor: '#065F46',
      accentColor: '#10B981',
      bgColor: '#F8FAFC',
      textColor: '#0F172A',
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      locked: false,
    },
  },
  {
    id: 'startup_coral',
    name: 'Startup Pitch Coral',
    kit: {
      brandName: 'VinaNext AI',
      primaryColor: '#18181B',
      secondaryColor: '#27272A',
      accentColor: '#EA580C',
      bgColor: '#FFFFFF',
      textColor: '#18181B',
      fontFamily: "'Be Vietnam Pro', system-ui, sans-serif",
      locked: false,
    },
  },
  {
    id: 'luxury_gold',
    name: 'BĐS & Doanh nhân Gold',
    kit: {
      brandName: 'VinaLand Holdings',
      primaryColor: '#1C1917',
      secondaryColor: '#292524',
      accentColor: '#D97706',
      bgColor: '#1C1917',
      textColor: '#FAFAF9',
      fontFamily: "'Merriweather', Georgia, serif",
      locked: false,
    },
  },
  {
    id: 'edu_bright',
    name: 'Giáo dục & Đào tạo Sáng',
    kit: {
      brandName: 'VinaEdu Academy',
      primaryColor: '#1E3A8A',
      secondaryColor: '#EFF6FF',
      accentColor: '#0284C7',
      bgColor: '#F8FAFC',
      textColor: '#0F172A',
      fontFamily: "'Inter', system-ui, sans-serif",
      locked: false,
    },
  },
  {
    id: 'tech_obsidian',
    name: 'Tech Obsidian Dark',
    kit: {
      brandName: 'VinaTech Cloud',
      primaryColor: '#09090B',
      secondaryColor: '#18181B',
      accentColor: '#6366F1',
      bgColor: '#09090B',
      textColor: '#F4F4F5',
      fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
      locked: false,
    },
  },
];

type SmartLayoutKind =
  | 'hero_two_col'
  | 'timeline_4'
  | 'compare_two'
  | 'kpi_4'
  | 'process_3'
  | 'matrix_2x2'
  | 'big_quote'
  | 'showcase_card';

function extractSlideContentSeed(slide: SlideItem): { heading: string; points: string[]; imageUrl?: string } {
  const headingEl = slide.elements.find((e) => e.type === 'heading');
  const heading = (headingEl?.content || slide.title || 'Tiêu đề trọng tâm').trim();
  const points: string[] = [];
  let imageUrl: string | undefined;
  slide.elements.forEach((el) => {
    if (el.type === 'image' && el.imageUrl && !imageUrl) {
      imageUrl = el.imageUrl;
    }
    if (el.id === headingEl?.id) return;
    if (el.type === 'bullets' || el.type === 'text' || el.type === 'kpi') {
      const lines = (el.content || '')
        .split('\n')
        .map((l) => l.replace(/^[-•*\d.)\s]+/, '').trim())
        .filter(Boolean);
      points.push(...lines);
      if (el.subContent) points.push(el.subContent.trim());
    }
  });
  const fallback = [
    'Tối ưu quy trình vận hành & giảm 40% thời gian xử lý',
    'Đồng bộ dữ liệu thời gian thực trên Cloud đa thiết bị',
    'Báo cáo KPI trực quan & cảnh báo tự động theo ngưỡng',
    'Mở rộng linh hoạt cho nhóm từ 10 đến 500 nhân sự',
  ];
  while (points.length < 4) {
    points.push(fallback[points.length % fallback.length]);
  }
  return { heading, points: points.slice(0, 8), imageUrl };
}

function buildSmartLayoutElements(
  kind: SmartLayoutKind,
  slide: SlideItem,
  accent: string,
  textColor: string,
  isDark: boolean
): SlideElement[] {
  const { heading, points, imageUrl } = extractSlideContentSeed(slide);
  const cardBg = isDark ? 'rgba(255,255,255,0.08)' : '#F8FAFC';
  const cardBorder = isDark ? 'rgba(255,255,255,0.16)' : '#E2E8F0';
  const uid = (suffix: string) => `sl_auto_${Date.now().toString(36)}_${suffix}`;

  const headerEl: SlideElement = {
    id: uid('h'),
    morphId: 'morph_title',
    type: 'heading',
    x: 6,
    y: 7,
    w: 88,
    h: 14,
    content: heading,
    fontSize: 30,
    bold: true,
    color: textColor,
    align: 'left',
  };

  if (kind === 'hero_two_col') {
    return [
      headerEl,
      {
        id: uid('left'),
        morphId: 'morph_c1',
        type: 'bullets',
        x: 6,
        y: 25,
        w: 48,
        h: 62,
        content: points.slice(0, 4).map((p) => `• ${p}`).join('\n'),
        fontSize: 16,
        color: textColor,
        bg: cardBg,
        borderColor: cardBorder,
        borderWidth: 1,
        borderRadius: 14,
      },
      {
        id: uid('right'),
        morphId: 'morph_c2',
        type: 'kpi',
        x: 58,
        y: 25,
        w: 36,
        h: 62,
        content: '+148%',
        subContent: points[0] || 'Hiệu suất tăng trưởng dự kiến',
        fontSize: 42,
        bold: true,
        color: '#FFFFFF',
        bg: accent,
        borderRadius: 16,
        align: 'center',
      },
    ];
  }

  if (kind === 'timeline_4') {
    const steps = points.slice(0, 4);
    return [
      headerEl,
      {
        id: uid('line'),
        morphId: 'morph_line',
        type: 'shape',
        shapeKind: 'divider',
        x: 8,
        y: 44,
        w: 84,
        h: 2,
        content: '',
        bg: accent,
      },
      ...steps.map<SlideElement>((txt, idx) => ({
        id: uid(`t${idx}`),
        morphId: `morph_c${idx + 1}`,
        type: 'text',
        x: 6 + idx * 22.5,
        y: 30,
        w: 20.5,
        h: 52,
        content: `Giai đoạn 0${idx + 1}\n\n${txt}`,
        fontSize: 13,
        color: textColor,
        bg: cardBg,
        borderColor: idx === 0 ? accent : cardBorder,
        borderWidth: idx === 0 ? 2 : 1,
        borderRadius: 12,
      })),
    ];
  }

  if (kind === 'compare_two') {
    return [
      headerEl,
      {
        id: uid('cmp_a'),
        morphId: 'morph_c1',
        type: 'bullets',
        x: 6,
        y: 25,
        w: 42,
        h: 64,
        content: `Hiện trạng / Thách thức\n• ${points[0]}\n• ${points[1]}`,
        fontSize: 15,
        color: textColor,
        bg: isDark ? 'rgba(244,63,94,0.14)' : '#FFF1F2',
        borderColor: '#FDA4AF',
        borderWidth: 1,
        borderRadius: 14,
      },
      {
        id: uid('cmp_b'),
        morphId: 'morph_c2',
        type: 'bullets',
        x: 52,
        y: 25,
        w: 42,
        h: 64,
        content: `Giải pháp & Kết quả mới\n• ${points[2]}\n• ${points[3]}`,
        fontSize: 15,
        color: textColor,
        bg: isDark ? 'rgba(16,185,129,0.14)' : '#ECFDF5',
        borderColor: '#6EE7B7',
        borderWidth: 1,
        borderRadius: 14,
      },
    ];
  }

  if (kind === 'kpi_4') {
    const metrics = ['+42%', '99.9%', '3.2x', '24/7'];
    return [
      headerEl,
      ...points.slice(0, 4).map<SlideElement>((txt, idx) => ({
        id: uid(`kpi_${idx}`),
        morphId: `morph_c${idx + 1}`,
        type: 'kpi',
        x: 6 + idx * 22.5,
        y: 30,
        w: 20.5,
        h: 50,
        content: metrics[idx],
        subContent: txt,
        fontSize: 32,
        bold: true,
        color: idx === 0 ? '#FFFFFF' : textColor,
        bg: idx === 0 ? accent : cardBg,
        borderColor: cardBorder,
        borderWidth: 1,
        borderRadius: 14,
        align: 'center',
      })),
    ];
  }

  if (kind === 'process_3') {
    return [
      headerEl,
      ...points.slice(0, 3).map<SlideElement>((txt, idx) => ({
        id: uid(`p_${idx}`),
        morphId: `morph_c${idx + 1}`,
        type: 'text',
        x: 6 + idx * 30,
        y: 28,
        w: 27,
        h: 56,
        content: `0${idx + 1}. Bước ${idx + 1}\n\n${txt}`,
        fontSize: 15,
        color: textColor,
        bg: cardBg,
        borderColor: accent,
        borderWidth: 1,
        borderRadius: 14,
      })),
    ];
  }

  if (kind === 'matrix_2x2') {
    return [
      headerEl,
      ...points.slice(0, 4).map<SlideElement>((txt, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        return {
          id: uid(`m_${idx}`),
          morphId: `morph_c${idx + 1}`,
          type: 'text',
          x: 6 + col * 45,
          y: 25 + row * 33,
          w: 43,
          h: 29,
          content: `Trụ cột ${idx + 1}\n${txt}`,
          fontSize: 14,
          color: textColor,
          bg: cardBg,
          borderColor: idx === 0 ? accent : cardBorder,
          borderWidth: 1,
          borderRadius: 12,
        };
      }),
    ];
  }

  if (kind === 'big_quote') {
    return [
      {
        id: uid('q_bar'),
        morphId: 'morph_line',
        type: 'shape',
        shapeKind: 'rounded',
        x: 10,
        y: 22,
        w: 1.5,
        h: 50,
        content: '',
        bg: accent,
        borderRadius: 8,
      },
      {
        id: uid('q_txt'),
        morphId: 'morph_title',
        type: 'heading',
        x: 15,
        y: 24,
        w: 75,
        h: 36,
        content: `“${points[0] || heading}”`,
        fontSize: 32,
        italic: true,
        bold: true,
        color: textColor,
      },
      {
        id: uid('q_sub'),
        morphId: 'morph_c1',
        type: 'text',
        x: 15,
        y: 64,
        w: 70,
        h: 14,
        content: `— ${heading}`,
        fontSize: 16,
        color: accent,
        bold: true,
      },
    ];
  }

  // showcase_card
  return [
    headerEl,
    imageUrl
      ? {
          id: uid('img'),
          morphId: 'morph_c1',
          type: 'image',
          x: 6,
          y: 25,
          w: 44,
          h: 62,
          content: '',
          imageUrl,
          borderRadius: 14,
        }
      : {
          id: uid('card_hero'),
          morphId: 'morph_c1',
          type: 'kpi',
          x: 6,
          y: 25,
          w: 44,
          h: 62,
          content: 'VinaSlide',
          subContent: heading,
          fontSize: 34,
          bold: true,
          color: '#FFFFFF',
          bg: accent,
          borderRadius: 16,
          align: 'center',
        },
    {
      id: uid('card_pts'),
      morphId: 'morph_c2',
      type: 'bullets',
      x: 54,
      y: 25,
      w: 40,
      h: 62,
      content: points.slice(0, 4).map((p) => `• ${p}`).join('\n'),
      fontSize: 15,
      color: textColor,
      bg: cardBg,
      borderColor: cardBorder,
      borderWidth: 1,
      borderRadius: 14,
    },
  ];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number
) {
  const paragraphs = (text || '').split('\n');
  let curY = y;
  let rendered = 0;
  for (const para of paragraphs) {
    const words = para.split(/\s+/);
    let line = '';
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        if (rendered >= maxLines) return;
        ctx.fillText(line, x, curY);
        curY += lineHeight;
        rendered++;
        line = word;
      } else {
        line = test;
      }
    }
    if (line && rendered < maxLines) {
      ctx.fillText(line, x, curY);
      curY += lineHeight;
      rendered++;
    }
  }
}

export const VinaSlideUltimateStudioModal: React.FC<VinaSlideUltimateStudioModalProps> = ({
  lang,
  deckTitle,
  payload,
  activeSlideIndex,
  initialTab = 'media_voice',
  onUpdatePayload,
  onStartPresentation,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<VinaSlideUltimateTab>(initialTab);
  const [toast, setToast] = useState('');

  const slides = payload.slides || [];
  const activeSlide = slides[activeSlideIndex] || slides[0];

  // 1. Voiceover Recording State
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const recTimerRef = useRef<number | null>(null);

  // Media Insert State
  const [mediaKind, setMediaKind] = useState<'video' | 'audio'>('video');
  const [mediaUrlInput, setMediaUrlInput] = useState('');
  const [mediaAutoPlay, setMediaAutoPlay] = useState(false);
  const [mediaLoop, setMediaLoop] = useState(false);
  const [mediaLabel, setMediaLabel] = useState('');

  // 3. Brand Kit State
  const [brandDraft, setBrandDraft] = useState<SlideBrandKit>(() => ({
    brandName: payload.brandKit?.brandName || payload.master?.brandName || 'VinaOffice AI',
    primaryColor: payload.brandKit?.primaryColor || '#0F172A',
    secondaryColor: payload.brandKit?.secondaryColor || '#1E293B',
    accentColor: payload.brandKit?.accentColor || payload.master?.accentColor || '#2563EB',
    bgColor: payload.brandKit?.bgColor || '#FFFFFF',
    textColor: payload.brandKit?.textColor || '#0F172A',
    fontFamily: payload.brandKit?.fontFamily || payload.master?.fontFamily || "'Be Vietnam Pro', system-ui, sans-serif",
    logoUrl: payload.brandKit?.logoUrl || payload.master?.logoUrl || '',
    locked: Boolean(payload.brandKit?.locked),
  }));

  // 4. Video Export State
  const [secPerSlide, setSecPerSlide] = useState(4);
  const [exportHd, setExportHd] = useState<'720p' | '1080p'>('720p');
  const [exportingVideo, setExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3400);
  };

  useEffect(() => {
    return () => {
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const updateActiveSlide = (updater: (s: SlideItem) => SlideItem) => {
    const nextSlides = slides.map((s, i) => (i === activeSlideIndex ? updater(s) : s));
    onUpdatePayload({ ...payload, slides: nextSlides });
  };

  // --- TAB 1: VOICEOVER RECORDING ---
  const handleStartNarration = async () => {
    if (!activeSlide) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      flash(isVi ? 'Trình duyệt không hỗ trợ ghi âm micro.' : 'Browser does not support microphone recording.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
        ? 'audio/webm;codecs=opus'
        : MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : '';
      const rec = new MediaRecorder(stream, mimeType ? { mimeType, audioBitsPerSecond: 32000 } : undefined);
      mediaRecRef.current = rec;
      const startedAt = Date.now();

      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        const durSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const blob = new Blob(chunksRef.current, { type: mimeType || 'audio/webm' });
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;

        if (blob.size <= 220_000) {
          const reader = new FileReader();
          reader.onload = () => {
            const dataUrl = String(reader.result || '');
            updateActiveSlide((s) => ({
              ...s,
              narrationAudioUrl: dataUrl,
              narrationDurationSec: durSec,
              narrationAutoPlay: true,
            }));
            flash(
              isVi
                ? `Đã lưu giọng thuyết minh ${durSec}s cho Slide ${activeSlideIndex + 1} (đồng bộ Cloud)!`
                : `Saved ${durSec}s voiceover for Slide ${activeSlideIndex + 1}!`
            );
          };
          reader.readAsDataURL(blob);
        } else {
          const objUrl = URL.createObjectURL(blob);
          updateActiveSlide((s) => ({
            ...s,
            narrationAudioUrl: objUrl,
            narrationDurationSec: durSec,
            narrationAutoPlay: true,
          }));
          flash(
            isVi
              ? `Đã ghi ${durSec}s (file lớn, lưu phiên hiện tại — nên tải về .webm để lưu lâu dài).`
              : `Recorded ${durSec}s session audio.`
          );
        }
      };

      rec.start();
      setRecording(true);
      setRecSeconds(0);
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      flash(isVi ? 'Vui lòng cấp quyền Micro để ghi âm thuyết minh.' : 'Please allow microphone access.');
    }
  };

  const handleStopNarration = () => {
    if (recTimerRef.current) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setRecording(false);
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
  };

  const handleUploadLocalMedia = (file: File | null) => {
    if (!file) return;
    const isAudio = file.type.startsWith('audio/');
    setMediaKind(isAudio ? 'audio' : 'video');
    if (!mediaLabel) setMediaLabel(file.name.replace(/\.[^.]+$/, ''));
    // Small audio <= 220KB can be stored inline; larger videos use session object URL cleanly
    if (file.size <= 220_000) {
      const reader = new FileReader();
      reader.onload = () => setMediaUrlInput(String(reader.result || ''));
      reader.readAsDataURL(file);
    } else {
      setMediaUrlInput(URL.createObjectURL(file));
      flash(
        isVi
          ? 'Đã nạp file media cục bộ (chạy mượt khi trình chiếu & xuất video trên thiết bị này).'
          : 'Loaded local media file for live presentation.'
      );
    }
  };

  const handleInsertMediaElement = () => {
    const cleanUrl = mediaUrlInput.trim();
    if (!cleanUrl || !activeSlide) {
      flash(isVi ? 'Vui lòng nhập link Video/Audio hoặc chọn tệp từ máy.' : 'Please provide a media URL or file.');
      return;
    }
    const newEl: SlideElement = {
      id: `el_media_${Date.now().toString(36)}`,
      morphId: `morph_media_${Date.now().toString(36)}`,
      type: 'media',
      mediaKind,
      mediaUrl: cleanUrl,
      mediaAutoPlay,
      mediaLoop,
      x: mediaKind === 'video' ? 18 : 22,
      y: mediaKind === 'video' ? 24 : 74,
      w: mediaKind === 'video' ? 64 : 56,
      h: mediaKind === 'video' ? 54 : 16,
      content: mediaLabel.trim() || (mediaKind === 'video' ? 'Video thuyết trình' : 'Âm thanh minh họa'),
      borderRadius: 12,
      bg: '#0F172A',
      color: '#FFFFFF',
    };
    updateActiveSlide((s) => ({
      ...s,
      elements: [...s.elements, newEl],
    }));
    setMediaUrlInput('');
    setMediaLabel('');
    flash(
      isVi
        ? `Đã chèn ${mediaKind === 'video' ? 'Video' : 'Âm thanh'} lên Slide ${activeSlideIndex + 1}!`
        : `Inserted ${mediaKind} onto Slide ${activeSlideIndex + 1}!`
    );
  };

  // --- TAB 2: MORPH TRANSITION STUDIO ---
  const nextSlide = slides[activeSlideIndex + 1];
  const morphPairs = useMemo(() => {
    if (!activeSlide || !nextSlide) return [];
    const nextByMorph = new Map<string, SlideElement>();
    nextSlide.elements.forEach((el) => {
      if (el.morphId) nextByMorph.set(el.morphId, el);
    });
    return activeSlide.elements
      .filter((el) => el.morphId && nextByMorph.has(el.morphId))
      .map((fromEl) => ({
        morphId: fromEl.morphId!,
        fromEl,
        toEl: nextByMorph.get(fromEl.morphId!)!,
      }));
  }, [activeSlide, nextSlide]);

  const handleCreateMorphNextSlide = () => {
    if (!activeSlide) return;
    // Ensure every element on current slide has a stable morphId
    const linkedCurrentEls = activeSlide.elements.map((el, idx) => ({
      ...el,
      morphId: el.morphId || `morph_${activeSlide.id}_${idx + 1}`,
    }));
    // Clone next slide with slightly shifted/emphasized geometry so user immediately sees Morph in action
    const clonedNextEls = linkedCurrentEls.map((el, idx) => ({
      ...el,
      id: `el_m_${Date.now().toString(36)}_${idx}`,
      x: Math.min(82, Math.max(2, el.x + (idx % 2 === 0 ? 4 : -4))),
      y: Math.min(80, Math.max(4, el.y + (idx === 0 ? -2 : 3))),
    }));
    const newMorphSlide: SlideItem = {
      ...activeSlide,
      id: `sl_morph_${Date.now().toString(36)}`,
      title: `${activeSlide.title} (Morph)`,
      transitionOverride: 'morph',
      elements: clonedNextEls,
      narrationAudioUrl: undefined,
      narrationDurationSec: undefined,
    };
    const nextSlides = [...slides];
    nextSlides[activeSlideIndex] = { ...activeSlide, elements: linkedCurrentEls };
    nextSlides.splice(activeSlideIndex + 1, 0, newMorphSlide);
    onUpdatePayload({
      ...payload,
      transition: 'morph',
      transitionDurationMs: payload.transitionDurationMs || 700,
      slides: nextSlides,
      activeSlideIndex: activeSlideIndex + 1,
    });
    flash(
      isVi
        ? `Đã tạo Slide ${activeSlideIndex + 2} liên kết Morph! Hãy di chuyển hoặc phóng to vật thể rồi bấm Trình chiếu để xem hiệu ứng mượt.`
        : `Created Morph slide ${activeSlideIndex + 2}! Move or resize elements and present to see smooth interpolation.`
    );
  };

  const handleAutoLinkMorphPair = () => {
    if (!activeSlide || !nextSlide) return;
    const nextSlides = [...slides];
    const updatedCurrEls = activeSlide.elements.map((el, idx) => ({
      ...el,
      morphId: el.morphId || `morph_pair_${idx + 1}`,
    }));
    const updatedNextEls = nextSlide.elements.map((el, idx) => {
      const match = updatedCurrEls[idx];
      return {
        ...el,
        morphId: el.morphId || (match ? match.morphId : `morph_pair_${idx + 1}`),
      };
    });
    nextSlides[activeSlideIndex] = { ...activeSlide, elements: updatedCurrEls };
    nextSlides[activeSlideIndex + 1] = {
      ...nextSlide,
      transitionOverride: 'morph',
      elements: updatedNextEls,
    };
    onUpdatePayload({
      ...payload,
      transition: 'morph',
      slides: nextSlides,
    });
    flash(isVi ? 'Đã tự động liên kết mã Morph giữa 2 slide liên tiếp!' : 'Auto-linked Morph IDs between both slides!');
  };

  // --- TAB 3: SMART LAYOUT & BRAND KIT ---
  const handleApplySmartLayout = (kind: SmartLayoutKind) => {
    if (!activeSlide) return;
    const bgHex = brandDraft.bgColor || activeSlide.bgOverride || '#FFFFFF';
    const isDark = /^#(0|1|2|3)/i.test(bgHex.trim());
    const nextEls = buildSmartLayoutElements(
      kind,
      activeSlide,
      brandDraft.accentColor || payload.master?.accentColor || '#2563EB',
      isDark ? '#F8FAFC' : '#0F172A',
      isDark
    );
    updateActiveSlide((s) => ({
      ...s,
      elements: nextEls,
    }));
    flash(isVi ? 'Đã sắp xếp lại bố cục Smart Layout 1 chạm!' : 'Applied Smart Layout!');
  };

  const handleApplyBrandKitAllSlides = () => {
    const isDarkBg = /^#(0|1|2|3)/i.test((brandDraft.bgColor || '#FFFFFF').trim());
    const syncedSlides = slides.map((sl) => ({
      ...sl,
      bgOverride: brandDraft.bgColor,
      bgGradient: undefined,
      elements: sl.elements.map((el) => {
        if (el.type === 'heading') {
          return { ...el, color: isDarkBg ? '#FFFFFF' : brandDraft.primaryColor };
        }
        if (el.type === 'text' || el.type === 'bullets') {
          return { ...el, color: brandDraft.textColor };
        }
        if (el.type === 'shape' && el.shapeKind === 'divider') {
          return { ...el, bg: brandDraft.accentColor };
        }
        return el;
      }),
    }));
    onUpdatePayload({
      ...payload,
      brandKit: brandDraft,
      master: {
        ...(payload.master || {}),
        brandName: brandDraft.brandName,
        logoUrl: brandDraft.logoUrl,
        accentColor: brandDraft.accentColor,
        fontFamily: brandDraft.fontFamily,
        showSlideNumbers: payload.master?.showSlideNumbers ?? true,
      },
      slides: syncedSlides,
    });
    flash(
      isVi
        ? `Đã áp dụng Brand Kit "${brandDraft.brandName}" lên toàn bộ ${slides.length} slide!`
        : `Applied Brand Kit across all ${slides.length} slides!`
    );
  };

  // --- TAB 4: CANVAS HD SLIDE-TO-VIDEO (.WEBM) EXPORTER ---
  const handleExportDeckVideo = async () => {
    if (slides.length === 0 || exportingVideo) return;
    if (typeof MediaRecorder === 'undefined') {
      flash(isVi ? 'Trình duyệt không hỗ trợ xuất video MediaRecorder.' : 'MediaRecorder not supported.');
      return;
    }
    setExportingVideo(true);
    setExportProgress(isVi ? 'Đang khởi tạo bộ dựng Video HD...' : 'Initializing HD Video renderer...');
    try {
      const width = exportHd === '1080p' ? 1920 : 1280;
      const height = exportHd === '1080p' ? 1080 : 720;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : MediaRecorder.isTypeSupported('video/webm')
        ? 'video/webm'
        : '';
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 3_500_000 } : undefined);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };

      const donePromise = new Promise<Blob>((resolve) => {
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType || 'video/webm' }));
      });

      const renderSlideToCanvas = (sl: SlideItem, idx: number, alpha = 1) => {
        ctx.save();
        ctx.globalAlpha = alpha;
        const bg = sl.bgOverride || payload.brandKit?.bgColor || '#0F172A';
        ctx.fillStyle = bg.startsWith('#') ? bg : '#0F172A';
        ctx.fillRect(0, 0, width, height);

        const accent = payload.master?.accentColor || payload.brandKit?.accentColor || '#2563EB';
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, width, Math.round(height * 0.012));

        // Brand name & slide number
        const isDark = /^#(0|1|2|3)/i.test(bg);
        const defaultText = isDark ? '#F8FAFC' : '#0F172A';
        ctx.fillStyle = accent;
        ctx.font = `700 ${Math.round(height * 0.024)}px "Be Vietnam Pro", system-ui, sans-serif`;
        if (payload.master?.brandName) {
          ctx.textAlign = 'right';
          ctx.fillText(payload.master.brandName, width - 36, 44);
        }
        ctx.textAlign = 'left';

        for (const el of sl.elements) {
          const ex = (el.x / 100) * width;
          const ey = (el.y / 100) * height;
          const ew = (el.w / 100) * width;
          const eh = (el.h / 100) * height;

          if (el.bg && el.bg !== 'transparent') {
            ctx.fillStyle = el.bg;
            drawRoundedRect(ctx, ex, ey, ew, eh, (el.borderRadius || 12) * (width / 1280));
            ctx.fill();
          }
          if (el.borderColor && el.borderWidth) {
            ctx.strokeStyle = el.borderColor;
            ctx.lineWidth = el.borderWidth * (width / 1280);
            drawRoundedRect(ctx, ex, ey, ew, eh, (el.borderRadius || 12) * (width / 1280));
            ctx.stroke();
          }

          if (el.type === 'kpi') {
            ctx.fillStyle = el.color || defaultText;
            ctx.textAlign = 'center';
            const kpiSize = Math.round((el.fontSize || 34) * (height / 540));
            ctx.font = `800 ${kpiSize}px "Be Vietnam Pro", system-ui, sans-serif`;
            ctx.fillText(el.content || '', ex + ew / 2, ey + eh * 0.48, ew - 24);
            if (el.subContent) {
              ctx.font = `500 ${Math.round(14 * (height / 540))}px "Be Vietnam Pro", system-ui, sans-serif`;
              wrapCanvasText(ctx, el.subContent, ex + ew / 2, ey + eh * 0.68, ew - 28, Math.round(20 * (height / 540)), 3);
            }
            ctx.textAlign = 'left';
          } else if (el.type === 'heading' || el.type === 'text' || el.type === 'bullets') {
            ctx.fillStyle = el.color || defaultText;
            const fs = Math.round((el.fontSize || (el.type === 'heading' ? 28 : 16)) * (height / 540));
            ctx.font = `${el.bold || el.type === 'heading' ? '700' : '500'} ${fs}px "Be Vietnam Pro", system-ui, sans-serif`;
            const pad = el.bg ? 18 : 6;
            wrapCanvasText(ctx, el.content || '', ex + pad, ey + pad + fs, ew - pad * 2, Math.round(fs * 1.38), 12);
          } else if (el.type === 'table' && Array.isArray(el.tableData) && el.tableData.length > 0) {
            const rows = el.tableData;
            const rowH = eh / rows.length;
            const colCount = Math.max(1, rows[0]?.length || 1);
            const colW = ew / colCount;
            rows.forEach((r, ri) => {
              r.forEach((cell, ci) => {
                ctx.fillStyle = ri === 0 ? accent : isDark ? 'rgba(255,255,255,0.06)' : '#F8FAFC';
                ctx.fillRect(ex + ci * colW, ey + ri * rowH, colW - 1, rowH - 1);
                ctx.fillStyle = ri === 0 ? '#FFFFFF' : defaultText;
                ctx.font = `${ri === 0 ? '700' : '500'} ${Math.round(13 * (height / 540))}px "Be Vietnam Pro", system-ui, sans-serif`;
                ctx.fillText(String(cell || ''), ex + ci * colW + 8, ey + ri * rowH + rowH * 0.62, colW - 14);
              });
            });
          }
        }

        // Slide number footer
        ctx.fillStyle = isDark ? 'rgba(248,250,252,0.55)' : 'rgba(15,23,42,0.5)';
        ctx.font = `600 ${Math.round(height * 0.02)}px monospace`;
        ctx.textAlign = 'right';
        ctx.fillText(`${idx + 1} / ${slides.length}`, width - 32, height - 24);
        ctx.textAlign = 'left';
        ctx.restore();
      };

      recorder.start();
      const fps = 30;
      const framesPerSlide = Math.max(30, Math.round(secPerSlide * fps));
      const fadeFrames = 12;

      for (let i = 0; i < slides.length; i++) {
        setExportProgress(
          isVi
            ? `Đang dựng Video Slide ${i + 1} / ${slides.length}...`
            : `Rendering Slide ${i + 1} / ${slides.length}...`
        );
        for (let f = 0; f < framesPerSlide; f++) {
          if (i > 0 && f < fadeFrames) {
            renderSlideToCanvas(slides[i - 1], i - 1, 1);
            renderSlideToCanvas(slides[i], i, (f + 1) / fadeFrames);
          } else {
            renderSlideToCanvas(slides[i], i, 1);
          }
          await new Promise((r) => window.setTimeout(r, Math.round(1000 / fps)));
        }
      }

      recorder.stop();
      const videoBlob = await donePromise;
      const url = URL.createObjectURL(videoBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${(deckTitle || 'VinaSlide').replace(/[^\p{L}\p{N}_-]+/gu, '_')}_${exportHd}.webm`;
      a.click();
      URL.revokeObjectURL(url);
      flash(isVi ? `Đã xuất Video ${exportHd} (.webm) gồm ${slides.length} slide thành công!` : 'Exported HD Video (.webm)!');
    } catch (err) {
      console.error(err);
      flash(isVi ? 'Không thể xuất video trên trình duyệt này.' : 'Video export failed.');
    } finally {
      setExportingVideo(false);
      setExportProgress('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-orange-50 dark:bg-orange-950/60 border border-orange-200 dark:border-orange-900 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-orange-600 dark:text-orange-400" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaSlide Ultimate Studio' : 'VinaSlide Ultimate Studio'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isVi
                  ? 'Media & Thuyết minh · Morph Keynote · Smart Layout & Brand Kit · Xuất Video HD'
                  : 'Media & Voiceover · Keynote Morph · Smart Layout & Brand Kit · HD Video Export'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-3 sm:px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              { id: 'media_voice', icon: Mic, label: isVi ? 'Video & Thuyết minh' : 'Media & Voiceover' },
              { id: 'morph', icon: Layers, label: isVi ? 'Morph Transition' : 'Morph Transition' },
              { id: 'layout_brand', icon: Palette, label: isVi ? 'Smart Layout & Brand Kit' : 'Smart Layout & Brand Kit' },
              { id: 'video_export', icon: Film, label: isVi ? 'Xuất Video HD (.webm)' : 'Export HD Video' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                tab === item.id
                  ? 'bg-orange-600 text-white shadow-2xs'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <item.icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {toast && (
          <div className="mx-4 mt-3 px-3 py-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* TAB 1: MEDIA & VOICEOVER */}
          {tab === 'media_voice' && activeSlide && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Voiceover Recorder for Active Slide */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Mic className="w-4 h-4 text-rose-600" />
                    <span>
                      {isVi
                        ? `Ghi âm thuyết minh — Slide ${activeSlideIndex + 1}`
                        : `Slide ${activeSlideIndex + 1} Voice Narration`}
                    </span>
                  </h3>
                  {activeSlide.narrationDurationSec && (
                    <span className="text-[11px] font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {activeSlide.narrationDurationSec}s
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isVi
                    ? 'Thu âm giọng giảng/thuyết trình gắn trực tiếp vào slide này. Khi trình chiếu, giọng nói sẽ tự động phát.'
                    : 'Record narration for this slide. It plays automatically during Presentation mode.'}
                </p>

                <div className="flex items-center gap-2">
                  {!recording ? (
                    <button
                      type="button"
                      onClick={handleStartNarration}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Bắt đầu ghi âm' : 'Start Recording'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopNarration}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold animate-pulse"
                    >
                      <Square className="w-3.5 h-3.5 fill-current text-rose-500" />
                      <span>
                        {isVi ? 'Dừng ghi' : 'Stop'} ({recSeconds}s)
                      </span>
                    </button>
                  )}

                  {activeSlide.narrationAudioUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateActiveSlide((s) => ({
                          ...s,
                          narrationAudioUrl: undefined,
                          narrationDurationSec: undefined,
                        }))
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 text-xs font-semibold hover:bg-rose-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isVi ? 'Xóa' : 'Remove'}</span>
                    </button>
                  )}
                </div>

                {activeSlide.narrationAudioUrl ? (
                  <div className="p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <audio controls src={activeSlide.narrationAudioUrl} className="w-full h-9" />
                    <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={activeSlide.narrationAutoPlay ?? true}
                        onChange={(e) =>
                          updateActiveSlide((s) => ({ ...s, narrationAutoPlay: e.target.checked }))
                        }
                        className="rounded accent-orange-600"
                      />
                      <span>{isVi ? 'Tự động phát giọng nói khi chuyển sang Slide này' : 'Auto-play when entering slide'}</span>
                    </label>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400 flex items-center gap-2">
                    <MicOff className="w-4 h-4 shrink-0" />
                    <span>{isVi ? 'Chưa có bản ghi âm cho slide này.' : 'No narration recorded yet.'}</span>
                  </div>
                )}
              </div>

              {/* Insert Video / Audio Clip onto Canvas */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-blue-600" />
                  <span>{isVi ? 'Chèn Video / Âm thanh lên Slide' : 'Insert Video / Audio Element'}</span>
                </h3>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMediaKind('video')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border ${
                      mediaKind === 'video'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>Video (.mp4/.webm)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMediaKind('audio')}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 border ${
                      mediaKind === 'audio'
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <Music className="w-3.5 h-3.5" />
                    <span>Âm thanh (.mp3/.wav)</span>
                  </button>
                </div>

                <div className="space-y-2">
                  <input
                    type="text"
                    value={mediaLabel}
                    onChange={(e) => setMediaLabel(e.target.value)}
                    placeholder={isVi ? 'Tên tiêu đề clip (vd: Demo sản phẩm 30s)...' : 'Clip title...'}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={mediaUrlInput}
                      onChange={(e) => setMediaUrlInput(e.target.value)}
                      placeholder="https://... (.mp4, .webm, .mp3)"
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold cursor-pointer hover:bg-slate-50 shrink-0">
                      <Upload className="w-3.5 h-3.5 text-blue-600" />
                      <span>{isVi ? 'Chọn tệp' : 'File'}</span>
                      <input
                        type="file"
                        accept="video/*,audio/*"
                        className="hidden"
                        onChange={(e) => handleUploadLocalMedia(e.target.files?.[0] || null)}
                      />
                    </label>
                  </div>
                  <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mediaAutoPlay}
                        onChange={(e) => setMediaAutoPlay(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      <span>{isVi ? 'Tự chạy khi chiếu' : 'Auto-play'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mediaLoop}
                        onChange={(e) => setMediaLoop(e.target.checked)}
                        className="rounded accent-blue-600"
                      />
                      <span>{isVi ? 'Lặp vô hạn' : 'Loop'}</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={handleInsertMediaElement}
                    className="w-full py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    {isVi ? '+ Chèn vào Slide hiện tại' : '+ Insert onto Slide'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MORPH TRANSITION STUDIO */}
          {tab === 'morph' && activeSlide && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/60 dark:bg-indigo-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <span>{isVi ? 'Chuyển cảnh Morph mượt kiểu Keynote / PowerPoint 365' : 'Keynote-Grade Morph Transition'}</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {isVi
                      ? 'Các phần tử chung mã Morph giữa 2 slide liền kề sẽ tự nội suy vị trí (X/Y), kích thước (W/H) và góc xoay mượt mà khi trình chiếu.'
                      : 'Objects sharing a Morph ID smoothly animate position, scale, and rotation between adjacent slides.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCreateMorphNextSlide}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    <span>{isVi ? '+ Tạo Slide Morph kế tiếp' : '+ Duplicate as Morph Slide'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartPresentation(activeSlideIndex);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{isVi ? 'Xem thử Morph' : 'Test Morph'}</span>
                  </button>
                </div>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                    {nextSlide
                      ? isVi
                        ? `Liên kết Morph: Slide ${activeSlideIndex + 1} → Slide ${activeSlideIndex + 2} (${morphPairs.length} cặp phần tử khớp)`
                        : `Morph Links: Slide ${activeSlideIndex + 1} → Slide ${activeSlideIndex + 2} (${morphPairs.length} matched)`
                      : isVi
                      ? 'Đây là slide cuối — hãy bấm "+ Tạo Slide Morph kế tiếp" ở trên.'
                      : 'Last slide — click "+ Duplicate as Morph Slide" above.'}
                  </div>
                  {nextSlide && (
                    <button
                      type="button"
                      onClick={handleAutoLinkMorphPair}
                      className="px-2.5 py-1 rounded-lg border border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                    >
                      {isVi ? 'Tự ghép mã Morph 2 slide này' : 'Auto-link pair'}
                    </button>
                  )}
                </div>

                {morphPairs.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {morphPairs.map((pair) => (
                      <div
                        key={pair.morphId}
                        className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-xs flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {pair.fromEl.content || pair.fromEl.type}
                          </div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            ({Math.round(pair.fromEl.x)}%, {Math.round(pair.fromEl.y)}%) → ({Math.round(pair.toEl.x)}%, {Math.round(pair.toEl.y)}%)
                          </div>
                        </div>
                        <span className="text-[10px] font-mono font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                          {pair.morphId.slice(0, 14)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: SMART LAYOUT & BRAND KIT */}
          {tab === 'layout_brand' && activeSlide && (
            <div className="space-y-5">
              {/* Smart Layout 8 Instant Reflows */}
              <div className="space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <LayoutGrid className="w-4 h-4 text-orange-600" />
                  <span>{isVi ? 'Smart Layout — Đổi bố cục Slide hiện tại trong 1 chạm' : '1-Click Smart Layout Switcher'}</span>
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'hero_two_col', title: 'Hero 2 Cột', desc: 'Nội dung + KPI nổi bật' },
                      { id: 'timeline_4', title: 'Timeline 4 Bước', desc: 'Lộ trình triển khai ngang' },
                      { id: 'compare_two', title: 'So sánh 2 Bên', desc: 'Thách thức ↔ Giải pháp' },
                      { id: 'kpi_4', title: 'KPI 4 Ô', desc: '4 chỉ số Executive lớn' },
                      { id: 'process_3', title: 'Quy trình 3 Bước', desc: '3 cột trọng tâm rõ ràng' },
                      { id: 'matrix_2x2', title: 'Ma trận 2×2', desc: '4 trụ cột chiến lược' },
                      { id: 'big_quote', title: 'Trích dẫn Lớn', desc: 'Thông điệp nhấn mạnh' },
                      { id: 'showcase_card', title: 'Showcase Ảnh', desc: 'Khối hình + điểm chính' },
                    ] as const
                  ).map((lay) => (
                    <button
                      key={lay.id}
                      type="button"
                      onClick={() => handleApplySmartLayout(lay.id)}
                      className="text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 hover:border-orange-500 hover:bg-orange-50/40 dark:hover:bg-orange-950/20 transition-colors"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{lay.title}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{lay.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Brand Kit 1-Click Lock */}
              <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Palette className="w-4 h-4 text-blue-600" />
                    <span>{isVi ? 'Brand Kit Thương hiệu — Khóa màu & Font toàn bộ bài' : '1-Click Brand Kit Lock'}</span>
                  </h3>
                  <button
                    type="button"
                    onClick={() => setBrandDraft((b) => ({ ...b, locked: !b.locked }))}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      brandDraft.locked
                        ? 'bg-amber-100 dark:bg-amber-950/60 border-amber-300 text-amber-800 dark:text-amber-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {brandDraft.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                    <span>{brandDraft.locked ? 'Đã khóa Brand Kit' : 'Mở khóa tùy chỉnh'}</span>
                  </button>
                </div>

                {/* 6 Presets */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {BRAND_KIT_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setBrandDraft({ ...p.kit, brandName: brandDraft.brandName || p.kit.brandName, locked: brandDraft.locked })}
                      className="flex items-center gap-2 p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 text-left"
                    >
                      <div className="flex -space-x-1 shrink-0">
                        <span className="w-4 h-4 rounded-full border border-white" style={{ backgroundColor: p.kit.bgColor }} />
                        <span className="w-4 h-4 rounded-full border border-white" style={{ backgroundColor: p.kit.accentColor }} />
                        <span className="w-4 h-4 rounded-full border border-white" style={{ backgroundColor: p.kit.primaryColor }} />
                      </div>
                      <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                        {p.name}
                      </span>
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-xs">
                  <label className="space-y-1 sm:col-span-2">
                    <span className="text-[11px] font-semibold text-slate-500">{isVi ? 'Tên Thương hiệu' : 'Brand Name'}</span>
                    <input
                      type="text"
                      value={brandDraft.brandName}
                      onChange={(e) => setBrandDraft((b) => ({ ...b, brandName: e.target.value }))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500">{isVi ? 'Màu nền Slide' : 'Slide BG'}</span>
                    <input
                      type="color"
                      value={brandDraft.bgColor}
                      onChange={(e) => setBrandDraft((b) => ({ ...b, bgColor: e.target.value }))}
                      className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500">{isVi ? 'Màu nhấn Accent' : 'Accent'}</span>
                    <input
                      type="color"
                      value={brandDraft.accentColor}
                      onChange={(e) => setBrandDraft((b) => ({ ...b, accentColor: e.target.value }))}
                      className="w-full h-8 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                    />
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handleApplyBrandKitAllSlides}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold hover:opacity-90"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isVi ? `Áp dụng Brand Kit cho toàn bộ ${slides.length} slide` : `Sync Brand Kit to all ${slides.length} slides`}</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: HD VIDEO EXPORT (.WEBM) */}
          {tab === 'video_export' && (
            <div className="p-4 sm:p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-orange-600" />
                    <span>{isVi ? 'Xuất toàn bộ bài thuyết trình thành Video HD (.webm)' : 'Export Presentation to HD Video (.webm)'}</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {isVi
                      ? 'Dựng trực tiếp trên trình duyệt ở tốc độ 30fps với hiệu ứng chuyển cảnh mượt — gửi thẳng qua Zalo, YouTube hoặc khách hàng mà không cần cài phần mềm quay màn hình.'
                      : 'Renders every slide directly in-browser at 30fps with smooth crossfades into a ready-to-share .webm video.'}
                  </p>
                </div>
                <span className="text-xs font-mono font-bold text-slate-700 dark:text-slate-300 shrink-0">
                  {slides.length} slides · ~{slides.length * secPerSlide}s
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {isVi ? `Thời lượng mỗi slide: ${secPerSlide} giây` : `Seconds per slide: ${secPerSlide}s`}
                  </span>
                  <input
                    type="range"
                    min={2}
                    max={10}
                    value={secPerSlide}
                    onChange={(e) => setSecPerSlide(Number(e.target.value))}
                    className="w-full accent-orange-600"
                  />
                </label>
                <div className="space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{isVi ? 'Độ phân giải' : 'Resolution'}</span>
                  <div className="flex gap-2">
                    {(['720p', '1080p'] as const).map((res) => (
                      <button
                        key={res}
                        type="button"
                        onClick={() => setExportHd(res)}
                        className={`flex-1 py-1.5 rounded-lg border text-xs font-bold ${
                          exportHd === res
                            ? 'bg-orange-600 border-orange-600 text-white'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {res === '720p' ? 'HD 720p (Nhanh)' : 'Full HD 1080p'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={exportingVideo}
                  onClick={() => void handleExportDeckVideo()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {exportingVideo
                      ? exportProgress || 'Đang xuất video...'
                      : isVi
                      ? 'Xuất Video Tự động (.webm)'
                      : 'Export Auto Video (.webm)'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartPresentation(0);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50"
                >
                  <Volume2 className="w-4 h-4 text-rose-600" />
                  <span>{isVi ? 'Mở Trình chiếu + Ghi hình trực tiếp (Laser & Bút vẽ)' : 'Live Present & Record Screen'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
