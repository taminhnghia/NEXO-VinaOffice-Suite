import React, { useEffect, useRef, useState } from 'react';
import { localGenerateSlides } from '../utils/localOfficeEngine';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  EyeOff,
  Focus,
  Gauge,
  GitBranch,
  Grid2x2,
  Hash,
  Image as ImageIcon,
  Italic,
  Layers,
  LayoutGrid,
  Link2,
  List,
  Loader2,
  Lock,
  Maximize2,
  MessageCircleQuestion,
  Mic,
  Minimize2,
  PartyPopper,
  Pin,
  PinOff,
  Play,
  Plus,
  Printer,
  QrCode,
  Redo2,
  RotateCw,
  Shapes,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Square,
  SunMedium,
  Table2,
  Timer,
  Trash2,
  Type as TypeIcon,
  Undo2,
  Unlock,
  Video,
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import QRCode from 'qrcode';
import type {
  AppLanguage,
  DocType,
  OfficeDocument,
  PptPayload,
  SlideAnimationEffect,
  SlideBgPattern,
  SlideElement,
  SlideEmphasisEffect,
  SlideImageFilter,
  SlideItem,
  SlideLinkedChartData,
  SlideShapeKind,
  SlideThemeId,
  SlideTransition,
  WordPayload,
} from '../types';
import { t } from '../i18n';
import { downloadBlob, exportSlidesToPptx, sanitizeFilename } from '../utils/officeIO';
import { SKYLINE_IMAGE, STRATEGY_IMAGE } from '../data/defaultDocs';
import { BackstageTab, OfficeBackstageModal } from './OfficeBackstageModal';
import {
  AudienceQaModal,
  extractLinkedChartFromDoc,
  InsertLinkedSheetChartModal,
  LinkedSlideChartSvg,
  PresenterDrawingControls,
  PresenterDrawingOverlay,
  SlideGridViewModal,
  type PresenterStroke,
} from './GoogleSlidesWorkspaceWidgets';
import {
  convertSlidesToWordPayload,
  SlideHandoutModal,
  SlideLayersPanel,
} from './VinaSlideProModals';
import {
  PresenterStudioOverlay,
  SlideAutoLayoutModal,
} from './VinaSlideProMaxModals';
import { VinaSlideSmartArtModal } from './VinaSlideSmartArtModal';
import { VinaSlideStudioExtraModal } from './VinaSlideStudioExtraModal';
import { VinaSlideApexModal } from './VinaSlideApexModal';
import { VinaSlideUltimateStudioModal, type VinaSlideUltimateTab } from './VinaSlideUltimateStudioModal';
import {
  VinaSlideDiagramsAndDualViewModal,
  type VinaSlideDiagramsDualTab,
} from './VinaSlideDiagramsAndDualViewModal';
import {
  ELEMENT_GRADIENTS,
  getBgPatternOverlayStyle,
  getImageFilterStyle,
  getShapeGeometryStyle,
  IMAGE_FILTER_CATALOG,
  SLIDE_ANIMATION_CATALOG,
  SLIDE_BG_PATTERNS,
  SLIDE_EMPHASIS_CATALOG,
  SLIDE_SHAPE_CATALOG,
  SLIDE_TRANSITION_CATALOG,
  VinaSlideEffectsStudioModal,
} from './VinaSlideEffectsStudioModal';
import type { VinaUltraTabId } from './VinaUltraSuiteView';

interface PowerPointEditorProps {
  title: string;
  payload: PptPayload;
  lang: AppLanguage;
  allDocs?: OfficeDocument[];
  onChange: (next: PptPayload) => void;
  onLocationChange?: (label: string) => void;
  onCreateDoc?: (type: DocType) => void;
  onOpenDoc?: (docId: string) => void;
  onCreateWordDoc?: (title: string, payload: WordPayload) => void;
  onSaveNow?: () => void;
  onSaveAs?: (newTitle: string, folder: string) => void;
  showAiPanel: boolean;
  onCloseAiPanel: () => void;
  onOpenVinaUltra?: (tab?: VinaUltraTabId) => void;
  onClose?: () => void;
  onShareLink?: () => void;
}

const THEMES: Record<
  SlideThemeId,
  {
    nameVi: string;
    nameEn: string;
    bg: string;
    headingColor: string;
    textColor: string;
    accent: string;
    cardBg: string;
  }
> = {
  navy: {
    nameVi: 'Xanh Navy Doanh nghiệp',
    nameEn: 'Executive Navy',
    bg: '#ffffff',
    headingColor: '#0f172a',
    textColor: '#334155',
    accent: '#1d4ed8',
    cardBg: '#1e3a8a',
  },
  minimal: {
    nameVi: 'Tối giản Sáng',
    nameEn: 'Clean Minimal',
    bg: '#f8fafc',
    headingColor: '#0f172a',
    textColor: '#475569',
    accent: '#0f172a',
    cardBg: '#0f172a',
  },
  emerald: {
    nameVi: 'Tài chính Xanh Ngọc',
    nameEn: 'Emerald Finance',
    bg: '#ffffff',
    headingColor: '#064e3b',
    textColor: '#334155',
    accent: '#059669',
    cardBg: '#065f46',
  },
  midnight: {
    nameVi: 'Đêm Công Nghệ',
    nameEn: 'Midnight Tech',
    bg: '#0f172a',
    headingColor: '#f8fafc',
    textColor: '#cbd5e1',
    accent: '#3b82f6',
    cardBg: '#1e293b',
  },
  terracotta: {
    nameVi: 'Sáng tạo Đỏ Son',
    nameEn: 'Editorial Vermilion',
    bg: '#fffbeb',
    headingColor: '#1c1917',
    textColor: '#44403c',
    accent: '#ea580c',
    cardBg: '#9a3412',
  },
  royal: {
    nameVi: 'Hoàng gia Tím',
    nameEn: 'Royal Violet',
    bg: '#1e1b4b',
    headingColor: '#f8fafc',
    textColor: '#c7d2fe',
    accent: '#a78bfa',
    cardBg: '#312e81',
  },
  obsidian: {
    nameVi: 'Đen Vàng Keynote',
    nameEn: 'Obsidian Gold',
    bg: '#09090b',
    headingColor: '#fafafa',
    textColor: '#d4d4d8',
    accent: '#f59e0b',
    cardBg: '#18181b',
  },
  aurora: {
    nameVi: 'Cực Quang Tương Lai',
    nameEn: 'Aurora Neon',
    bg: '#070b1a',
    headingColor: '#f8fafc',
    textColor: '#cbd5e1',
    accent: '#22d3ee',
    cardBg: '#131d3b',
  },
  swiss: {
    nameVi: 'Tạp chí Thụy Sĩ',
    nameEn: 'Swiss Editorial',
    bg: '#ffffff',
    headingColor: '#111827',
    textColor: '#374151',
    accent: '#dc2626',
    cardBg: '#111827',
  },
  botanical: {
    nameVi: 'Thảo Mộc Xanh Dịu',
    nameEn: 'Botanical Sage',
    bg: '#f4f7f2',
    headingColor: '#143326',
    textColor: '#3b5246',
    accent: '#15803d',
    cardBg: '#164e3a',
  },
  cyber_slate: {
    nameVi: 'Thép Xanh Doanh Nghiệp',
    nameEn: 'Cyber Slate Pro',
    bg: '#0b1120',
    headingColor: '#f1f5f9',
    textColor: '#94a3b8',
    accent: '#38bdf8',
    cardBg: '#1e293b',
  },
};

const DARK_SLIDE_THEMES: SlideThemeId[] = ['midnight', 'royal', 'obsidian', 'aurora', 'cyber_slate'];

const CONFETTI_PIECES = Array.from({ length: 32 }, (_, idx) => ({
  id: idx,
  left: ((idx * 31 + 7) % 94) + 3,
  delay: (idx % 8) * 0.14,
  dur: 2.1 + (idx % 5) * 0.28,
  color: ['#f97316', '#facc15', '#22c55e', '#38bdf8', '#a855f7', '#fb7185'][idx % 6],
  size: 7 + (idx % 4) * 2,
}));

const SLIDE_BG_GRADIENTS: { id: string; label: string; value: string }[] = [
  { id: 'none', label: 'Mặc định Theme', value: '' },
  { id: 'navy_glass', label: 'Navy Đêm', value: 'linear-gradient(135deg, #0b132b 0%, #172554 55%, #0f172a 100%)' },
  { id: 'emerald_pro', label: 'Ngọc Lục Bảo', value: 'linear-gradient(135deg, #022c22 0%, #064e3b 55%, #065f46 100%)' },
  { id: 'royal_glow', label: 'Hoàng Gia Tím', value: 'linear-gradient(135deg, #13112c 0%, #1e1b4b 55%, #312e81 100%)' },
  { id: 'obsidian_gold', label: 'Obsidian Vàng', value: 'linear-gradient(135deg, #09090b 0%, #18181b 55%, #27272a 100%)' },
  { id: 'aurora_glow', label: 'Cực Quang Cyan', value: 'linear-gradient(135deg, #050816 0%, #0f172a 48%, #164e63 100%)' },
  { id: 'sunset_pro', label: 'Hoàng Hôn Rực', value: 'linear-gradient(135deg, #431407 0%, #9a3412 52%, #c2410c 100%)' },
  { id: 'warm_studio', label: 'Kem Ấm Studio', value: 'linear-gradient(135deg, #fffbeb 0%, #ffedd5 55%, #fef3c7 100%)' },
  { id: 'clean_ice', label: 'Trắng Băng Sáng', value: 'linear-gradient(135deg, #ffffff 0%, #eff6ff 60%, #f8fafc 100%)' },
];

export const PowerPointEditor: React.FC<PowerPointEditorProps> = ({
  title,
  payload,
  lang,
  allDocs = [],
  onChange,
  onLocationChange,
  onCreateDoc,
  onOpenDoc,
  onCreateWordDoc,
  onSaveNow,
  onSaveAs,
  showAiPanel,
  onCloseAiPanel,
  onOpenVinaUltra,
  onClose,
  onShareLink,
}) => {
  const [selectedElId, setSelectedElId] = useState<string | null>(null);
  const [selectedElIds, setSelectedElIds] = useState<string[]>([]);
  const [exportingPptx, setExportingPptx] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [showPresenterNotes, setShowPresenterNotes] = useState(false);
  const [presenterViewMode, setPresenterViewMode] = useState(false);
  const [laserEnabled, setLaserEnabled] = useState(false);
  const [laserPos, setLaserPos] = useState<{ x: number; y: number } | null>(null);
  const [presenterSeconds, setPresenterSeconds] = useState(0);
  const [showGridView, setShowGridView] = useState(false);
  const [showQaModal, setShowQaModal] = useState(false);
  const [showLinkedChartModal, setShowLinkedChartModal] = useState(false);
  const [showLayersPanel, setShowLayersPanel] = useState(false);
  const [showHandoutModal, setShowHandoutModal] = useState(false);
  const [showAutoLayoutModal, setShowAutoLayoutModal] = useState(false);
  const [showSmartArtModal, setShowSmartArtModal] = useState(false);
  const [showPresenterStudio, setShowPresenterStudio] = useState(false);
  const [showStudioExtraModal, setShowStudioExtraModal] = useState(false);
  const [showSlideApexModal, setShowSlideApexModal] = useState(false);
  const [ultimateStudioTab, setUltimateStudioTab] = useState<VinaSlideUltimateTab | null>(null);
  const [diagramsDualTab, setDiagramsDualTab] = useState<VinaSlideDiagramsDualTab | null>(null);
  const [recordingLiveDeck, setRecordingLiveDeck] = useState(false);
  const [liveRecSeconds, setLiveRecSeconds] = useState(0);
  const liveRecRef = useRef<MediaRecorder | null>(null);
  const liveRecStreamRef = useRef<MediaStream | null>(null);
  const liveRecTimerRef = useRef<number | null>(null);
  const prevPresentSlideElsRef = useRef<Map<string, SlideElement>>(new Map());
  const lastPresentSlideIdRef = useRef<string>('');
  const [morphFromMap, setMorphFromMap] = useState<Map<string, SlideElement>>(new Map());
  const [morphSettled, setMorphSettled] = useState(true);
  const [effectsStudioTab, setEffectsStudioTab] = useState<'shapes' | 'blueprints' | 'timeline' | null>(null);
  const [screenCurtain, setScreenCurtain] = useState<'none' | 'black' | 'white'>('none');
  const [spotlightMode, setSpotlightMode] = useState(false);
  const [confettiBurstKey, setConfettiBurstKey] = useState(0);
  const [showSlideJumpBar, setShowSlideJumpBar] = useState(false);
  const [autoPlayPaused, setAutoPlayPaused] = useState(false);
  const [spotlightQaId, setSpotlightQaId] = useState<string | null>(null);
  const [drawMode, setDrawMode] = useState(false);
  const [drawColor, setDrawColor] = useState('#facc15');
  const [strokesBySlide, setStrokesBySlide] = useState<Record<string, PresenterStroke[]>>({});
  const [revealStep, setRevealStep] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [countdownTargetMin, setCountdownTargetMin] = useState<number>(10);
  const [remoteRoomCode] = useState<string>(() => `VS${Math.random().toString(36).slice(2, 6).toUpperCase()}`);
  const [remoteQrDataUrl, setRemoteQrDataUrl] = useState<string>('');
  const [showQrRemoteCard, setShowQrRemoteCard] = useState<boolean>(false);
  const [remoteConnectedCount, setRemoteConnectedCount] = useState<number>(0);
  const [remoteLaserPing, setRemoteLaserPing] = useState<boolean>(false);
  const [remoteLinkCopied, setRemoteLinkCopied] = useState<boolean>(false);
  const remoteWsRef = useRef<WebSocket | null>(null);
  const remoteBcRef = useRef<BroadcastChannel | null>(null);
  const advanceRef = useRef<() => void>(() => {});
  const retreatRef = useRef<() => void>(() => {});
  const slidesRef = useRef(payload.slides);
  const payloadRef = useRef(payload);
  slidesRef.current = payload.slides;
  payloadRef.current = payload;
  const [showMasterModal, setShowMasterModal] = useState(false);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [snapGuideY, setSnapGuideY] = useState<number | null>(null);
  const [backstageTab, setBackstageTab] = useState<BackstageTab | null>(null);
  const [activeRibbonTab, setActiveRibbonTab] = useState<
    'home' | 'insert' | 'design' | 'transitions' | 'animations' | 'slideshow' | 'view_ai'
  >('home');
  const [ribbonCollapsed, setRibbonCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinaslide_ribbon_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [ribbonPinned, setRibbonPinned] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vinaslide_ribbon_pinned') === '1';
    } catch {
      return false;
    }
  });
  const [ribbonHoverOpen, setRibbonHoverOpen] = useState(false);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const [autoCollapseRibbon, setAutoCollapseRibbon] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('vinaslide_ribbon_autocollapse');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [showLayoutPicker, setShowLayoutPicker] = useState(false);
  const [stageAnimKey, setStageAnimKey] = useState(0);
  const [previewAnimPulse, setPreviewAnimPulse] = useState(false);
  const [resizing, setResizing] = useState<{
    id: string;
    handle: 'se' | 'e' | 's' | 'sw' | 'ne';
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);

  const openRibbonOnHover = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    if (ribbonCollapsed) setRibbonHoverOpen(true);
  };

  const scheduleCloseRibbonHover = () => {
    if (ribbonPinned) return;
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setRibbonHoverOpen(false);
    }, 180);
  };

  const toggleManualRibbonCollapse = () => {
    setRibbonHoverOpen(false);
    setRibbonCollapsed((prev) => {
      const next = !prev;
      if (next) {
        setRibbonPinned(false);
        try {
          localStorage.setItem('vinaslide_ribbon_pinned', '0');
        } catch {
          // ignore
        }
      }
      try {
        localStorage.setItem('vinaslide_ribbon_collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const togglePinRibbon = () => {
    setRibbonPinned((prev) => {
      const next = !prev;
      if (next) {
        setRibbonCollapsed(false);
        setRibbonHoverOpen(false);
      }
      try {
        localStorage.setItem('vinaslide_ribbon_pinned', next ? '1' : '0');
        if (next) localStorage.setItem('vinaslide_ribbon_collapsed', '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleAutoCollapseRibbon = () => {
    setAutoCollapseRibbon((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vinaslide_ribbon_autocollapse', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const triggerStagePreview = () => {
    setStageAnimKey((k) => k + 1);
    setPreviewAnimPulse(true);
    window.setTimeout(() => setPreviewAnimPulse(false), 1400);
  };

  const isRibbonBodyVisible = !ribbonCollapsed || ribbonHoverOpen || ribbonPinned;
  const isRibbonHoverOverlay = ribbonCollapsed && ribbonHoverOpen && !ribbonPinned;

  const [dragging, setDragging] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    group?: Array<{ id: string; origX: number; origY: number }>;
  } | null>(null);

  useEffect(() => {
    if (!presenting) {
      setPresenterSeconds(0);
      setLaserPos(null);
      prevPresentSlideElsRef.current = new Map();
      lastPresentSlideIdRef.current = '';
      setMorphFromMap(new Map());
      setMorphSettled(true);
      if (liveRecRef.current && liveRecRef.current.state !== 'inactive') {
        try {
          liveRecRef.current.stop();
        } catch {
          // ignore
        }
      }
      return;
    }
    if (!timerRunning) return;
    const id = window.setInterval(() => setPresenterSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [presenting, timerRunning]);

  // Real FLIP Morph transition between adjacent slides when transition === 'morph'
  const presentCurSlide = payload.slides[Math.min(payload.activeSlideIndex, Math.max(0, payload.slides.length - 1))];
  useEffect(() => {
    if (!presenting || !presentCurSlide) return;
    if (lastPresentSlideIdRef.current === presentCurSlide.id) return;
    const prevMap = prevPresentSlideElsRef.current;
    lastPresentSlideIdRef.current = presentCurSlide.id;

    const nextStored = new Map<string, SlideElement>();
    presentCurSlide.elements.forEach((el) => {
      if (el.morphId) nextStored.set(el.morphId, { ...el });
    });
    prevPresentSlideElsRef.current = nextStored;

    if (payload.transition !== 'morph' || prevMap.size === 0) {
      setMorphFromMap(new Map());
      setMorphSettled(true);
      return;
    }

    const matchedMap = new Map<string, SlideElement>();
    presentCurSlide.elements.forEach((el) => {
      if (el.morphId && prevMap.has(el.morphId)) {
        const prevEl = prevMap.get(el.morphId);
        if (prevEl) matchedMap.set(el.morphId, prevEl);
      }
    });

    if (matchedMap.size === 0) {
      setMorphFromMap(new Map());
      setMorphSettled(true);
      return;
    }

    setMorphFromMap(matchedMap);
    setMorphSettled(false);
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setMorphSettled(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [presenting, presentCurSlide?.id, payload.transition]);

  const handleToggleLiveDeckRecord = async () => {
    if (recordingLiveDeck) {
      if (liveRecRef.current && liveRecRef.current.state !== 'inactive') {
        liveRecRef.current.stop();
      }
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30 },
        audio: true,
      });
      let combinedStream = displayStream;
      try {
        const micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        combinedStream = new MediaStream([
          ...displayStream.getVideoTracks(),
          ...displayStream.getAudioTracks(),
          ...micStream.getAudioTracks(),
        ]);
      } catch {
        // mic optional — proceed with display stream
      }
      liveRecStreamRef.current = combinedStream;
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : MediaRecorder.isTypeSupported('video/webm;codecs=vp8')
        ? 'video/webm;codecs=vp8'
        : 'video/webm';
      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(combinedStream, { mimeType });
      liveRecRef.current = recorder;
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = () => {
        if (liveRecTimerRef.current) {
          window.clearInterval(liveRecTimerRef.current);
          liveRecTimerRef.current = null;
        }
        liveRecStreamRef.current?.getTracks().forEach((tr) => tr.stop());
        liveRecStreamRef.current = null;
        setRecordingLiveDeck(false);
        if (chunks.length > 0) {
          const blob = new Blob(chunks, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${(title || 'VinaSlide').replace(/[^\p{L}\p{N}_-]+/gu, '_')}_presentation.webm`;
          document.body.appendChild(a);
          a.click();
          a.remove();
          window.setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
      };
      displayStream.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (recorder.state !== 'inactive') recorder.stop();
      });
      recorder.start(250);
      setRecordingLiveDeck(true);
      setLiveRecSeconds(0);
      liveRecTimerRef.current = window.setInterval(() => {
        setLiveRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      // User cancelled or screen capture not permitted
    }
  };
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const undoStackRef = useRef<PptPayload[]>([]);
  const redoStackRef = useRef<PptPayload[]>([]);
  const [, setHistoryTick] = useState(0);

  const commitChange = (next: PptPayload) => {
    undoStackRef.current = [...undoStackRef.current.slice(-39), payload];
    redoStackRef.current = [];
    setHistoryTick((n) => n + 1);
    onChange(next);
  };

  const handleUndo = () => {
    if (undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current[undoStackRef.current.length - 1];
    undoStackRef.current = undoStackRef.current.slice(0, -1);
    redoStackRef.current = [...redoStackRef.current.slice(-39), payload];
    setHistoryTick((n) => n + 1);
    onChange(prev);
  };

  const handleRedo = () => {
    if (redoStackRef.current.length === 0) return;
    const next = redoStackRef.current[redoStackRef.current.length - 1];
    redoStackRef.current = redoStackRef.current.slice(0, -1);
    undoStackRef.current = [...undoStackRef.current.slice(-39), payload];
    setHistoryTick((n) => n + 1);
    onChange(next);
  };

  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      const targetTag = ((e.target as HTMLElement)?.tagName || '').toUpperCase();
      const isForm = targetTag === 'INPUT' || targetTag === 'TEXTAREA' || targetTag === 'SELECT';
      if ((e.ctrlKey || e.metaKey) && e.key === 'F1') {
        e.preventDefault();
        toggleManualRibbonCollapse();
        return;
      }
      if (!isForm && !presenting && activeSlide) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
          e.preventDefault();
          const unlockedIds = activeSlide.elements.filter((item) => !item.locked).map((item) => item.id);
          setSelectedElIds(unlockedIds);
          setSelectedElId(unlockedIds[0] || null);
          return;
        }
        const activeSelection = selectedElIds.length > 0 ? selectedElIds : selectedElId ? [selectedElId] : [];
        if (activeSelection.length > 0) {
          if (e.key === 'Escape') {
            setSelectedElId(null);
            setSelectedElIds([]);
            return;
          }
          const unlockedSel = activeSelection.filter((id) => {
            const found = activeSlide.elements.find((item) => item.id === id);
            return Boolean(found && !found.locked);
          });
          if (unlockedSel.length > 0) {
            if (e.key === 'Delete' || e.key === 'Backspace') {
              e.preventDefault();
              updateSlide(activeIdx, (s) => ({
                ...s,
                elements: s.elements.filter((item) => !unlockedSel.includes(item.id)),
              }));
              setSelectedElId(null);
              setSelectedElIds([]);
              return;
            }
            const step = e.shiftKey ? 2 : 0.5;
            if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
              e.preventDefault();
              const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
              const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
              updateSlide(activeIdx, (s) => ({
                ...s,
                elements: s.elements.map((item) =>
                  unlockedSel.includes(item.id)
                    ? {
                        ...item,
                        x: Math.max(0, Math.min(95, Math.round((item.x + dx) * 10) / 10)),
                        y: Math.max(0, Math.min(95, Math.round((item.y + dy) * 10) / 10)),
                      }
                    : item
                ),
              }));
              return;
            }
          }
        }
      }
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !isForm) {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if (k === 'y' && !isForm) {
        e.preventDefault();
        handleRedo();
      } else if (k === 's') {
        e.preventDefault();
        onSaveNow?.();
      } else if (k === 'p') {
        e.preventDefault();
        setBackstageTab('print');
      } else if (k === 'd' && !isForm) {
        e.preventDefault();
        duplicateSelectedElement();
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [onSaveNow, payload, selectedElId, presenting]);

  // AI & Responsive Mobile Stage State
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiSlideCount, setAiSlideCount] = useState(5);
  const [aiLang, setAiLang] = useState<'vi' | 'en' | 'bilingual'>(lang);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [mobileToolsOpen, setMobileToolsOpen] = useState(false);
  const [mobileNotesOpen, setMobileNotesOpen] = useState(false);
  const stageWrapRef = useRef<HTMLDivElement | null>(null);
  const [stageScale, setStageScale] = useState(1);

  const slides = payload.slides.length ? payload.slides : [];
  const activeIdx = Math.min(Math.max(0, payload.activeSlideIndex || 0), Math.max(0, slides.length - 1));
  const activeSlide = slides[activeIdx];
  const theme = THEMES[payload.theme] || THEMES.navy;

  // Compute exact 16:9 stage scale so 920x517.5 desktop slides fit any mobile viewport with zero clipped text
  useEffect(() => {
    const wrap = stageWrapRef.current;
    if (!wrap) return;
    const recalc = () => {
      const availW = Math.max(240, wrap.clientWidth - 16);
      const availH = Math.max(160, wrap.clientHeight - 16);
      const scaleW = availW / 920;
      const scaleH = availH / 517.5;
      setStageScale(Math.max(0.28, Math.min(1, scaleW, scaleH)));
    };
    recalc();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(recalc);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [showAiPanel, mobileToolsOpen, mobileNotesOpen]);

  useEffect(() => {
    if (activeSlide) {
      onLocationChange?.(`Slide ${activeIdx + 1}/${slides.length}`);
    }
  }, [activeIdx, slides.length]);

  // Presentation keyboard navigation
  const maxAnimationStepOnActive = (activeSlide?.elements || []).reduce((mx, el) => {
    if (el.animation && el.animation.effect !== 'none') {
      return Math.max(mx, el.animation.order || 1);
    }
    return mx;
  }, 0);

  const findNextVisibleSlideIndex = (fromIdx: number, dir: 1 | -1): number => {
    let cursor = fromIdx + dir;
    while (cursor >= 0 && cursor < slides.length) {
      if (!slides[cursor]?.skipped) return cursor;
      cursor += dir;
    }
    return fromIdx;
  };

  const advancePresentation = () => {
    if (revealStep < maxAnimationStepOnActive) {
      setRevealStep((s) => s + 1);
      return;
    }
    const nextIdx = findNextVisibleSlideIndex(activeIdx, 1);
    if (nextIdx !== activeIdx) {
      setRevealStep(0);
      onChange({ ...payload, activeSlideIndex: nextIdx });
    }
  };

  const retreatPresentation = () => {
    const prevIdx = findNextVisibleSlideIndex(activeIdx, -1);
    if (prevIdx !== activeIdx) {
      setRevealStep(0);
      onChange({ ...payload, activeSlideIndex: prevIdx });
    }
  };

  advanceRef.current = advancePresentation;
  retreatRef.current = retreatPresentation;

  const remoteUrl = `${typeof window !== 'undefined' ? window.location.origin : ''}/?slideRemote=${remoteRoomCode}`;

  useEffect(() => {
    if (!presenting) return;
    QRCode.toDataURL(remoteUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => setRemoteQrDataUrl(url))
      .catch(() => {});
  }, [presenting, remoteUrl]);

  const broadcastSlideState = () => {
    const curSlides = slidesRef.current;
    const idx = Math.max(0, Math.min(curSlides.length - 1, payloadRef.current.activeSlideIndex || 0));
    const curSlide = curSlides[idx];
    const nextSlide = curSlides[idx + 1];
    const statePayload = {
      type: 'slide:state',
      docTitle: title || 'VinaSlide',
      currentIndex: idx,
      totalSlides: curSlides.length,
      currentTitle:
        curSlide?.elements.find((e) => e.type === 'heading')?.content || curSlide?.title || '',
      nextTitle:
        nextSlide?.elements.find((e) => e.type === 'heading')?.content || nextSlide?.title || '',
      notes: curSlide?.speakerNotes || '',
      elapsedSec: presenterSeconds,
      timerRunning,
    };
    if (remoteWsRef.current && remoteWsRef.current.readyState === WebSocket.OPEN) {
      remoteWsRef.current.send(JSON.stringify(statePayload));
    }
    try {
      remoteBcRef.current?.postMessage(statePayload);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (!presenting) {
      setRemoteConnectedCount(0);
      return;
    }
    const channelId = `slide_remote:${remoteRoomCode}`;
    const hostClientId = `host_${Math.random().toString(36).slice(2, 7)}`;

    const handleControlAction = (action: string) => {
      if (action === 'next') {
        advanceRef.current();
      } else if (action === 'prev') {
        retreatRef.current();
      } else if (action === 'first') {
        setRevealStep(0);
        onChange({ ...payloadRef.current, activeSlideIndex: 0 });
      } else if (action === 'last') {
        setRevealStep(0);
        onChange({
          ...payloadRef.current,
          activeSlideIndex: Math.max(0, slidesRef.current.length - 1),
        });
      } else if (action === 'laser_ping') {
        setRemoteLaserPing(true);
        window.setTimeout(() => setRemoteLaserPing(false), 2200);
      } else if (action === 'timer_toggle') {
        setTimerRunning((v) => !v);
      } else if (action === 'sync_request') {
        broadcastSlideState();
      }
    };

    try {
      const bc = new BroadcastChannel(channelId);
      remoteBcRef.current = bc;
      bc.onmessage = (evt) => {
        if (evt.data?.type === 'slide:control') {
          setRemoteConnectedCount((c) => Math.max(1, c));
          handleControlAction(String(evt.data.action || ''));
        }
      };
    } catch {
      // ignore
    }

    try {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
      remoteWsRef.current = ws;
      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            type: 'room:join',
            docId: channelId,
            clientId: hostClientId,
            userId: hostClientId,
            name: 'Máy trình chiếu',
            color: '#2563EB',
            locationLabel: 'Presenter',
          })
        );
        broadcastSlideState();
      };
      ws.onmessage = (evt) => {
        try {
          const msg = JSON.parse(String(evt.data));
          if (msg.type === 'presence:update' && Array.isArray(msg.users)) {
            const remotes = (msg.users as Array<{ clientId?: string }>).filter(
              (u) => u.clientId !== hostClientId
            );
            setRemoteConnectedCount(remotes.length);
            if (remotes.length > 0) broadcastSlideState();
          } else if (msg.type === 'slide:control') {
            handleControlAction(String(msg.action || ''));
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore offline WS
    }

    return () => {
      try {
        remoteWsRef.current?.close();
      } catch {
        // ignore
      }
      remoteWsRef.current = null;
      try {
        remoteBcRef.current?.close();
      } catch {
        // ignore
      }
      remoteBcRef.current = null;
    };
  }, [presenting, remoteRoomCode]);

  useEffect(() => {
    if (!presenting) return;
    broadcastSlideState();
  }, [presenting, activeIdx, slides.length, activeSlide?.speakerNotes, timerRunning, Math.floor(presenterSeconds / 3)]);

  useEffect(() => {
    if (!presenting) {
      setRevealStep(0);
      setScreenCurtain('none');
      setSpotlightMode(false);
      setShowSlideJumpBar(false);
      setConfettiBurstKey(0);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT')) return;
      if (e.key === 'Escape') {
        if (screenCurtain !== 'none') {
          setScreenCurtain('none');
        } else if (showSlideJumpBar) {
          setShowSlideJumpBar(false);
        } else {
          setPresenting(false);
        }
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') {
        e.preventDefault();
        setScreenCurtain('none');
        advancePresentation();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setScreenCurtain('none');
        retreatPresentation();
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        setScreenCurtain((cur) => (cur === 'black' ? 'none' : 'black'));
      } else if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        setScreenCurtain((cur) => (cur === 'white' ? 'none' : 'white'));
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        setConfettiBurstKey((k) => k + 1);
      } else if (e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        setShowSlideJumpBar((v) => !v);
      } else if (e.key === 's' || e.key === 'S') {
        e.preventDefault();
        setSpotlightMode((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, activeIdx, slides.length, payload, onChange, revealStep, maxAnimationStepOnActive, screenCurtain, showSlideJumpBar]);

  useEffect(() => {
    const sec = payload.autoAdvanceSec || 0;
    if (!presenting || sec <= 0 || autoPlayPaused || screenCurtain !== 'none') return;
    const timer = window.setInterval(() => {
      if (activeIdx >= slides.length - 1 && revealStep >= maxAnimationStepOnActive) {
        setRevealStep(0);
        onChange({ ...payloadRef.current, activeSlideIndex: 0 });
      } else {
        advanceRef.current();
      }
    }, sec * 1000);
    return () => window.clearInterval(timer);
  }, [presenting, payload.autoAdvanceSec, autoPlayPaused, screenCurtain, activeIdx, slides.length, revealStep, maxAnimationStepOnActive, onChange]);

  useEffect(() => {
    if (confettiBurstKey === 0) return;
    const tmr = window.setTimeout(() => setConfettiBurstKey(0), 3400);
    return () => window.clearTimeout(tmr);
  }, [confettiBurstKey]);

  const updateSlide = (slideIdx: number, updater: (s: SlideItem) => SlideItem) => {
    const nextSlides = slides.map((s, i) => (i === slideIdx ? updater(s) : s));
    commitChange({ ...payload, slides: nextSlides });
  };

  const updateElement = (elId: string, patch: Partial<SlideElement>) => {
    updateSlide(activeIdx, (s) => ({
      ...s,
      elements: s.elements.map((el) => (el.id === elId ? { ...el, ...patch } : el)),
    }));
  };

  const addElement = (type: SlideElement['type']) => {
    const id = `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const defaults: Record<SlideElement['type'], SlideElement> = {
      heading: {
        id,
        type: 'heading',
        x: 8,
        y: 12,
        w: 75,
        h: 16,
        content: lang === 'vi' ? 'Tiêu đề phần trình bày' : 'Section Heading',
        fontSize: 30,
        bold: true,
        align: 'left',
      },
      text: {
        id,
        type: 'text',
        x: 10,
        y: 34,
        w: 60,
        h: 18,
        content: lang === 'vi' ? 'Nhập nội dung mô tả ngắn gọn tại đây...' : 'Enter concise supporting copy here...',
        fontSize: 16,
        align: 'left',
      },
      bullets: {
        id,
        type: 'bullets',
        x: 8,
        y: 30,
        w: 70,
        h: 44,
        content:
          lang === 'vi'
            ? 'Điểm nhấn chiến lược thứ nhất\nĐiểm nhấn vận hành thứ hai\nMục tiêu đo lường rõ ràng'
            : 'First strategic takeaway\nSecond operational milestone\nMeasurable target outcome',
        fontSize: 16,
        align: 'left',
      },
      kpi: {
        id,
        type: 'kpi',
        x: 12,
        y: 30,
        w: 28,
        h: 42,
        content: '+38%',
        subContent: lang === 'vi' ? 'Tăng trưởng năng suất đội ngũ' : 'Team productivity lift',
        bg: theme.cardBg,
        color: '#ffffff',
        borderRadius: 12,
      },
      shape: {
        id,
        type: 'shape',
        x: 20,
        y: 25,
        w: 24,
        h: 24,
        content: '',
        bg: theme.accent,
        borderRadius: 12,
        shapeKind: 'rounded',
      },
      image: {
        id,
        type: 'image',
        x: 52,
        y: 20,
        w: 40,
        h: 56,
        content: 'Visual slide illustration',
        imageUrl: activeIdx % 2 === 0 ? STRATEGY_IMAGE : SKYLINE_IMAGE,
        borderRadius: 12,
      },
      table: {
        id,
        type: 'table',
        x: 10,
        y: 28,
        w: 80,
        h: 48,
        content: lang === 'vi' ? 'Bảng dữ liệu' : 'Data Table',
        tableData: [
          [lang === 'vi' ? 'Hạng mục' : 'Metric', 'Q1', 'Q2', 'Q3'],
          [lang === 'vi' ? 'Doanh thu' : 'Revenue', '1.2 tỷ', '1.6 tỷ', '2.1 tỷ'],
          [lang === 'vi' ? 'Lợi nhuận' : 'Profit', '310 tr', '420 tr', '580 tr'],
        ],
      },
      chart: {
        id,
        type: 'chart',
        x: 12,
        y: 24,
        w: 76,
        h: 58,
        content: lang === 'vi' ? 'Biểu đồ liên kết VinaSheet' : 'Linked VinaSheet Chart',
        linkedChart: {
          sourceDocId: '',
          sourceDocTitle: lang === 'vi' ? 'Báo cáo Doanh thu 4 Quý' : 'Quarterly Revenue Report',
          sheetId: '',
          sheetName: 'Sheet1',
          labelCol: 'A',
          valueCol: 'B',
          startRow: 2,
          endRow: 5,
          chartType: 'bar',
          labels: ['Q1', 'Q2', 'Q3', 'Q4'],
          values: [120, 165, 210, 260],
          lastSyncedAt: Date.now(),
        },
      },
      embed: {
        id,
        type: 'embed',
        x: 18,
        y: 22,
        w: 64,
        h: 56,
        content: lang === 'vi' ? 'Video / Trang nhúng' : 'Embedded Video / Media',
        embedUrl: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
        borderRadius: 12,
      },
      progress: {
        id,
        type: 'progress',
        x: 10,
        y: 52,
        w: 76,
        h: 12,
        content: lang === 'vi' ? 'Tiến độ hoàn thành mục tiêu KPI Q4' : 'Q4 KPI Goal Completion',
        progressValue: 78,
        bg: theme.accent,
        color: theme.headingColor,
        borderRadius: 999,
        animation: { effect: 'wipe_reveal', order: 1, durationMs: 560 },
      },
      media: {
        id,
        type: 'media',
        x: 16,
        y: 22,
        w: 68,
        h: 54,
        content: lang === 'vi' ? 'Video / Âm thanh trình chiếu' : 'Presentation Video / Audio',
        mediaKind: 'video',
        mediaUrl: '',
        borderRadius: 12,
      },
    };
    updateSlide(activeIdx, (s) => ({
      ...s,
      elements: [...s.elements, defaults[type]],
    }));
    setSelectedElId(id);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxW = 720;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const id = `el_img_${Date.now()}`;
        updateSlide(activeIdx, (s) => ({
          ...s,
          elements: [
            ...s.elements,
            {
              id,
              type: 'image',
              x: 48,
              y: 18,
              w: 44,
              h: 60,
              content: file.name,
              imageUrl: dataUrl,
              borderRadius: 12,
            },
          ],
        }));
        setSelectedElId(id);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const deleteElement = (elId: string) => {
    const target = activeSlide?.elements.find((e) => e.id === elId);
    if (target?.locked) return;
    updateSlide(activeIdx, (s) => ({
      ...s,
      elements: s.elements.filter((e) => e.id !== elId),
    }));
    if (selectedElId === elId) setSelectedElId(null);
    setSelectedElIds((prev) => prev.filter((id) => id !== elId));
  };

  const alignSelectedGroup = (mode: 'left' | 'center' | 'top' | 'lock' | 'unlock' | 'delete') => {
    if (!activeSlide || selectedElIds.length < 2) return;
    const targets = activeSlide.elements.filter((el) => selectedElIds.includes(el.id));
    if (targets.length === 0) return;
    if (mode === 'lock' || mode === 'unlock') {
      const nextLocked = mode === 'lock';
      updateSlide(activeIdx, (s) => ({
        ...s,
        elements: s.elements.map((el) => (selectedElIds.includes(el.id) ? { ...el, locked: nextLocked } : el)),
      }));
      return;
    }
    if (mode === 'delete') {
      updateSlide(activeIdx, (s) => ({
        ...s,
        elements: s.elements.filter((el) => !(selectedElIds.includes(el.id) && !el.locked)),
      }));
      setSelectedElId(null);
      setSelectedElIds([]);
      return;
    }
    const unlocked = targets.filter((t) => !t.locked);
    if (unlocked.length === 0) return;
    const minX = Math.min(...unlocked.map((t) => t.x));
    const minY = Math.min(...unlocked.map((t) => t.y));
    const avgCenterX = unlocked.reduce((acc, t) => acc + t.x + t.w / 2, 0) / unlocked.length;
    updateSlide(activeIdx, (s) => ({
      ...s,
      elements: s.elements.map((el) => {
        if (!selectedElIds.includes(el.id) || el.locked) return el;
        if (mode === 'left') return { ...el, x: Math.round(minX * 10) / 10 };
        if (mode === 'top') return { ...el, y: Math.round(minY * 10) / 10 };
        return { ...el, x: Math.max(0, Math.min(95, Math.round((avgCenterX - el.w / 2) * 10) / 10)) };
      }),
    }));
  };

  const deleteSelectedElement = () => {
    if (!selectedElId) return;
    deleteElement(selectedElId);
  };

  const autoAnimateElements = (elements: SlideElement[]): SlideElement[] => {
    let step = 1;
    return elements.map((el) => {
      if (el.type === 'shape' && !el.content && (el.opacity ?? 1) < 0.35) {
        return el;
      }
      const effect: SlideAnimationEffect =
        el.type === 'heading'
          ? 'blur_reveal'
          : el.type === 'kpi'
          ? 'pop'
          : el.type === 'image'
          ? 'zoom'
          : el.type === 'bullets'
          ? 'fly_left'
          : el.type === 'table'
          ? 'fly_up'
          : 'fade';
      const nextOrder = Math.min(9, step++);
      return { ...el, animation: { effect, order: nextOrder } };
    });
  };

  const autoAnimateCurrentSlide = () => {
    if (!activeSlide) return;
    updateSlide(activeIdx, (s) => ({ ...s, elements: autoAnimateElements(s.elements) }));
    triggerStagePreview();
  };

  const autoAnimateWholeDeck = () => {
    const nextSlides = slides.map((s) => ({ ...s, elements: autoAnimateElements(s.elements) }));
    commitChange({
      ...payload,
      transition: payload.transition && payload.transition !== 'none' ? payload.transition : 'morph',
      slides: nextSlides,
    });
    triggerStagePreview();
  };

  const addSlide = () => {
    const id = `slide_${Date.now()}`;
    const newSlide: SlideItem = {
      id,
      title: `Slide ${slides.length + 1}`,
      layout: 'bullets',
      speakerNotes: '',
      elements: [
        {
          id: `${id}_h`,
          type: 'heading',
          x: 7,
          y: 10,
          w: 86,
          h: 15,
          content: lang === 'vi' ? `Tiêu đề Slide ${slides.length + 1}` : `Slide ${slides.length + 1} Title`,
          fontSize: 30,
          bold: true,
          align: 'left',
        },
        {
          id: `${id}_b`,
          type: 'bullets',
          x: 7,
          y: 30,
          w: 82,
          h: 52,
          content:
            lang === 'vi'
              ? 'Nội dung trọng tâm thứ nhất\nNội dung trọng tâm thứ hai\nHành động tiếp theo đề xuất'
              : 'Key point one\nKey point two\nRecommended next action',
          fontSize: 18,
          align: 'left',
        },
      ],
    };
    onChange({
      ...payload,
      slides: [...slides, newSlide],
      activeSlideIndex: slides.length,
    });
    setSelectedElId(null);
  };

  const duplicateSlide = () => {
    if (!activeSlide) return;
    const copy: SlideItem = {
      ...activeSlide,
      id: `slide_${Date.now()}`,
      title: `${activeSlide.title} (Copy)`,
      elements: activeSlide.elements.map((el) => ({
        ...el,
        id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      })),
    };
    const nextSlides = [...slides];
    nextSlides.splice(activeIdx + 1, 0, copy);
    onChange({ ...payload, slides: nextSlides, activeSlideIndex: activeIdx + 1 });
  };

  const moveSlide = (delta: -1 | 1) => {
    const target = activeIdx + delta;
    if (target < 0 || target >= slides.length) return;
    const nextSlides = [...slides];
    const [removed] = nextSlides.splice(activeIdx, 1);
    nextSlides.splice(target, 0, removed);
    onChange({ ...payload, slides: nextSlides, activeSlideIndex: target });
  };

  const deleteSlide = (idx: number) => {
    if (slides.length <= 1) return;
    const nextSlides = slides.filter((_, i) => i !== idx);
    onChange({
      ...payload,
      slides: nextSlides,
      activeSlideIndex: Math.min(activeIdx, nextSlides.length - 1),
    });
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (resizing && canvasRef.current && activeSlide) {
      const rect = canvasRef.current.getBoundingClientRect();
      const dxPct = ((e.clientX - resizing.startX) / rect.width) * 100;
      const dyPct = ((e.clientY - resizing.startY) / rect.height) * 100;
      let nextX = resizing.origX;
      let nextY = resizing.origY;
      let nextW = resizing.origW;
      let nextH = resizing.origH;
      if (resizing.handle === 'se' || resizing.handle === 'e' || resizing.handle === 'ne') {
        nextW = Math.max(6, Math.min(98 - resizing.origX, Math.round((resizing.origW + dxPct) * 10) / 10));
      }
      if (resizing.handle === 'se' || resizing.handle === 's' || resizing.handle === 'sw') {
        nextH = Math.max(5, Math.min(98 - resizing.origY, Math.round((resizing.origH + dyPct) * 10) / 10));
      }
      if (resizing.handle === 'sw') {
        const clampedDx = Math.min(resizing.origW - 6, Math.max(-resizing.origX, dxPct));
        nextX = Math.round((resizing.origX + clampedDx) * 10) / 10;
        nextW = Math.round((resizing.origW - clampedDx) * 10) / 10;
      }
      if (resizing.handle === 'ne') {
        const clampedDy = Math.min(resizing.origH - 5, Math.max(-resizing.origY, dyPct));
        nextY = Math.round((resizing.origY + clampedDy) * 10) / 10;
        nextH = Math.round((resizing.origH - clampedDy) * 10) / 10;
      }
      updateElement(resizing.id, { x: nextX, y: nextY, w: nextW, h: nextH });
      return;
    }
    if (!dragging || !canvasRef.current || !activeSlide) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragging.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragging.startY) / rect.height) * 100;
    let nextX = Math.max(0, Math.min(90, Math.round((dragging.origX + dxPct) * 10) / 10));
    let nextY = Math.max(0, Math.min(90, Math.round((dragging.origY + dyPct) * 10) / 10));

    // Smart magnetic snap guides (canvas center + sibling alignment within 1.5%)
    const currentEl = activeSlide.elements.find((el) => el.id === dragging.id);
    let gX: number | null = null;
    let gY: number | null = null;
    if (currentEl) {
      const centerX = nextX + currentEl.w / 2;
      const centerY = nextY + currentEl.h / 2;
      if (Math.abs(centerX - 50) <= 1.5) {
        nextX = Math.round((50 - currentEl.w / 2) * 10) / 10;
        gX = 50;
      }
      if (Math.abs(centerY - 50) <= 1.5) {
        nextY = Math.round((50 - currentEl.h / 2) * 10) / 10;
        gY = 50;
      }
      for (const sib of activeSlide.elements) {
        if (sib.id === currentEl.id) continue;
        if (gX === null && Math.abs(nextX - sib.x) <= 1.2) {
          nextX = sib.x;
          gX = sib.x;
        }
        if (gY === null && Math.abs(nextY - sib.y) <= 1.2) {
          nextY = sib.y;
          gY = sib.y;
        }
      }
    }
    setSnapGuideX(gX);
    setSnapGuideY(gY);
    if (dragging.group && dragging.group.length > 1) {
      const snappedDx = nextX - dragging.origX;
      const snappedDy = nextY - dragging.origY;
      const groupMap = new Map(dragging.group.map((g) => [g.id, g]));
      updateSlide(activeIdx, (s) => ({
        ...s,
        elements: s.elements.map((el) => {
          const orig = groupMap.get(el.id);
          if (!orig || el.locked) return el;
          return {
            ...el,
            x: Math.max(0, Math.min(94, Math.round((orig.origX + snappedDx) * 10) / 10)),
            y: Math.max(0, Math.min(94, Math.round((orig.origY + snappedDy) * 10) / 10)),
          };
        }),
      }));
    } else {
      updateElement(dragging.id, { x: nextX, y: nextY });
    }
  };

  const distributeElements = (axis: 'horizontal' | 'vertical') => {
    if (!activeSlide || activeSlide.elements.length < 3) return;
    const sorted = [...activeSlide.elements].sort((a, b) => (axis === 'horizontal' ? a.x - b.x : a.y - b.y));
    const first = sorted[0];
    const last = sorted[sorted.length - 1];
    const start = axis === 'horizontal' ? first.x : first.y;
    const end = axis === 'horizontal' ? last.x : last.y;
    const step = (end - start) / (sorted.length - 1);
    const posMap = new Map<string, number>();
    sorted.forEach((el, i) => posMap.set(el.id, Math.round((start + step * i) * 10) / 10));
    updateSlide(activeIdx, (s) => ({
      ...s,
      elements: s.elements.map((el) =>
        axis === 'horizontal'
          ? { ...el, x: posMap.get(el.id) ?? el.x }
          : { ...el, y: posMap.get(el.id) ?? el.y }
      ),
    }));
  };

  const buildSlidesInnerHtml = () =>
    slides
      .map(
        (s, idx) => `
      <section style="position:relative;width:100%;aspect-ratio:16/9;background:${s.bgGradient || s.bgOverride || theme.bg};color:${theme.textColor};border:1px solid #cbd5e1;border-radius:8px;overflow:hidden;margin-bottom:18px;page-break-inside:avoid;">
        <div style="position:absolute;top:0;left:0;right:0;height:4px;background:${theme.accent};"></div>
        <div style="position:absolute;bottom:8px;right:12px;font-size:11px;opacity:0.55;">${idx + 1} / ${slides.length}</div>
        ${s.elements
          .map((el) => {
            const rot = el.rotation ? `transform:rotate(${el.rotation}deg);` : '';
            const base = `position:absolute;left:${el.x}%;top:${el.y}%;width:${el.w}%;height:${el.h}%;${rot}`;
            if (el.type === 'image' && el.imageUrl) {
              return `<img src="${el.imageUrl}" alt="${el.content}" style="${base}object-fit:cover;border-radius:${el.borderRadius || 8}px;" />`;
            }
            if (el.type === 'kpi') {
              return `<div style="${base}background:${el.bgGradient || el.bg || theme.cardBg};color:${el.color || '#fff'};border-radius:${el.borderRadius || 12}px;padding:16px;display:flex;flex-direction:column;justify-content:center;"><div style="font-size:28px;font-weight:700">${el.content}</div><div style="font-size:12px;opacity:0.9;margin-top:6px">${el.subContent || ''}</div></div>`;
            }
            if (el.type === 'shape') {
              return `<div style="${base}background:${el.bgGradient || el.bg || theme.accent};color:${el.color || '#fff'};border-radius:${el.shapeKind === 'circle' || el.shapeKind === 'pill' ? '9999px' : `${el.borderRadius ?? 10}px`};display:flex;align-items:center;justify-content:center;font-weight:${el.bold ? 700 : 500};font-size:${el.fontSize || 14}px;">${el.content || ''}</div>`;
            }
            if (el.type === 'progress') {
              const pct = Math.max(0, Math.min(100, el.progressValue ?? 75));
              return `<div style="${base}display:flex;flex-direction:column;justify-content:center;gap:6px;"><div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;color:${el.color || theme.headingColor}"><span>${el.content}</span><span>${pct}%</span></div><div style="width:100%;height:12px;border-radius:999px;background:rgba(148,163,184,0.28);overflow:hidden;"><div style="width:${pct}%;height:100%;border-radius:999px;background:${el.bgGradient || el.bg || theme.accent};"></div></div></div>`;
            }
            if (el.type === 'bullets') {
              const items = el.content
                .split('\n')
                .filter(Boolean)
                .map((b) => `<li style="margin-bottom:6px">${b}</li>`)
                .join('');
              return `<ul style="${base}font-size:${Math.max(12, Math.round((el.fontSize || 18) * 0.78))}px;padding-left:20px;color:${el.color || theme.textColor}">${items}</ul>`;
            }
            return `<div style="${base}font-size:${Math.max(12, Math.round((el.fontSize || 20) * 0.78))}px;font-weight:${el.bold ? 700 : 400};text-align:${el.align || 'left'};color:${el.color || (el.type === 'heading' ? theme.headingColor : theme.textColor)}">${el.content}</div>`;
          })
          .join('')}
      </section>`
      )
      .join('');

  const exportPresentationHtml = () => {
    const html = `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><title>${title}</title><style>body{margin:0;background:#0f172a;font-family:system-ui,sans-serif;padding:24px;max-width:960px;margin:0 auto;}</style></head><body>${buildSlidesInnerHtml()}</body></html>`;
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    downloadBlob(blob, `${sanitizeFilename(title, 'VinaOffice_Deck')}.html`);
  };

  const exportPresentationPptx = async () => {
    if (exportingPptx) return;
    setExportingPptx(true);
    try {
      await exportSlidesToPptx(title, payload, {
        bg: theme.bg,
        headingColor: theme.headingColor,
        textColor: theme.textColor,
        accent: payload.master?.accentColor || theme.accent,
        cardBg: theme.cardBg,
      });
    } finally {
      setExportingPptx(false);
    }
  };

  const runSlideAi = async () => {
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const data = localGenerateSlides(aiPrompt, aiSlideCount, aiLang === 'en' ? 'en' : 'vi');

      const generatedSlides: SlideItem[] = (data.slides || []).map(
        (
          s: {
            layout: SlideItem['layout'];
            title: string;
            subtitle?: string;
            bullets?: string[];
            rightColumnTitle?: string;
            rightColumnBullets?: string[];
            kpiValue?: string;
            kpiLabel?: string;
            speakerNotes?: string;
          },
          idx: number
        ) => {
          const sid = `ai_slide_${Date.now()}_${idx}`;
          const elements: SlideElement[] = [];

          if (s.layout === 'title') {
            elements.push(
              {
                id: `${sid}_h`,
                type: 'heading',
                x: 7,
                y: 24,
                w: 46,
                h: 30,
                content: s.title,
                fontSize: 36,
                bold: true,
                align: 'left',
              },
              {
                id: `${sid}_sub`,
                type: 'text',
                x: 7,
                y: 56,
                w: 44,
                h: 20,
                content: s.subtitle || (s.bullets || []).join(' · '),
                fontSize: 16,
                align: 'left',
              },
              {
                id: `${sid}_img`,
                type: 'image',
                x: 56,
                y: 12,
                w: 38,
                h: 76,
                content: s.title,
                imageUrl: idx % 2 === 0 ? SKYLINE_IMAGE : STRATEGY_IMAGE,
                borderRadius: 12,
              }
            );
          } else if (s.layout === 'kpi') {
            elements.push(
              {
                id: `${sid}_h`,
                type: 'heading',
                x: 7,
                y: 10,
                w: 86,
                h: 14,
                content: s.title,
                fontSize: 28,
                bold: true,
                align: 'left',
              },
              {
                id: `${sid}_k`,
                type: 'kpi',
                x: 7,
                y: 28,
                w: 32,
                h: 52,
                content: s.kpiValue || '+45%',
                subContent: s.kpiLabel || s.subtitle || '',
                bg: theme.cardBg,
                color: '#ffffff',
                borderRadius: 12,
              },
              {
                id: `${sid}_b`,
                type: 'bullets',
                x: 44,
                y: 30,
                w: 49,
                h: 52,
                content: (s.bullets || []).join('\n'),
                fontSize: 16,
                align: 'left',
              }
            );
          } else if (s.layout === 'two-column') {
            elements.push(
              {
                id: `${sid}_h`,
                type: 'heading',
                x: 7,
                y: 10,
                w: 86,
                h: 14,
                content: s.title,
                fontSize: 28,
                bold: true,
                align: 'left',
              },
              {
                id: `${sid}_l`,
                type: 'bullets',
                x: 7,
                y: 28,
                w: 41,
                h: 56,
                content: (s.bullets || []).join('\n'),
                fontSize: 15,
                align: 'left',
              },
              {
                id: `${sid}_rt`,
                type: 'heading',
                x: 53,
                y: 28,
                w: 40,
                h: 10,
                content: s.rightColumnTitle || (lang === 'vi' ? 'Điểm trọng tâm' : 'Key Priorities'),
                fontSize: 18,
                bold: true,
                align: 'left',
                color: theme.accent,
              },
              {
                id: `${sid}_rb`,
                type: 'bullets',
                x: 53,
                y: 40,
                w: 40,
                h: 46,
                content: (s.rightColumnBullets || s.bullets || []).join('\n'),
                fontSize: 15,
                align: 'left',
              }
            );
          } else if (s.layout === 'quote') {
            elements.push(
              {
                id: `${sid}_q`,
                type: 'heading',
                x: 12,
                y: 26,
                w: 76,
                h: 34,
                content: `“${s.title}”`,
                fontSize: 30,
                bold: true,
                align: 'center',
              },
              {
                id: `${sid}_s`,
                type: 'text',
                x: 16,
                y: 64,
                w: 68,
                h: 16,
                content: s.subtitle || (s.bullets || [])[0] || '',
                fontSize: 16,
                align: 'center',
                color: theme.accent,
              }
            );
          } else {
            elements.push(
              {
                id: `${sid}_h`,
                type: 'heading',
                x: 7,
                y: 10,
                w: 86,
                h: 14,
                content: s.title,
                fontSize: 28,
                bold: true,
                align: 'left',
              },
              {
                id: `${sid}_b`,
                type: 'bullets',
                x: 7,
                y: 28,
                w: 84,
                h: 58,
                content: (s.bullets || []).join('\n'),
                fontSize: 17,
                align: 'left',
              }
            );
          }

          return {
            id: sid,
            title: s.title,
            layout: s.layout || 'bullets',
            speakerNotes: s.speakerNotes || '',
            elements,
          };
        }
      );

      if (generatedSlides.length > 0) {
        onChange({
          ...payload,
          slides: generatedSlides,
          activeSlideIndex: 0,
        });
        setSelectedElId(null);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Lỗi thiết kế slide AI');
    } finally {
      setAiLoading(false);
    }
  };

  const duplicateSelectedElement = (explicitEl?: SlideElement) => {
    if (!activeSlide) return;
    const target = explicitEl || activeSlide.elements.find((e) => e.id === selectedElId);
    if (!target) return;
    const copyId = `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
    const cloned: SlideElement = {
      ...target,
      id: copyId,
      x: Math.min(82, target.x + 3),
      y: Math.min(80, target.y + 4),
    };
    const nextSlides = slides.map((s, i) =>
      i === activeIdx ? { ...s, elements: [...s.elements, cloned] } : s
    );
    commitChange({ ...payload, slides: nextSlides });
    setSelectedElId(copyId);
  };

  const reorderSelectedElement = (direction: 'front' | 'back') => {
    if (!activeSlide || !selectedElId) return;
    const idx = activeSlide.elements.findIndex((e) => e.id === selectedElId);
    if (idx === -1) return;
    const arr = [...activeSlide.elements];
    const [item] = arr.splice(idx, 1);
    if (direction === 'front') arr.push(item);
    else arr.unshift(item);
    const nextSlides = slides.map((s, i) =>
      i === activeIdx ? { ...s, elements: arr } : s
    );
    commitChange({ ...payload, slides: nextSlides });
  };

  const addSlideFromPreset = (preset: 'title' | 'content' | 'two_col' | 'kpi3' | 'quote' | 'process3' | 'blank') => {
    const uid = () => `el_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    let layout: SlideItem['layout'] = 'bullets';
    let slideTitle = 'Trang trình bày mới';
    let elements: SlideElement[] = [];

    if (preset === 'title') {
      layout = 'title';
      slideTitle = 'Trang bìa thuyết trình';
      elements = [
        { id: uid(), type: 'shape', x: 6, y: 18, w: 10, h: 2, content: '', bg: theme.accent, borderRadius: 4 },
        { id: uid(), type: 'heading', x: 6, y: 24, w: 88, h: 20, content: 'TIÊU ĐỀ BÀI THUYẾT TRÌNH', fontSize: 38, bold: true, align: 'left' },
        { id: uid(), type: 'text', x: 6, y: 48, w: 72, h: 14, content: 'Phụ đề ngắn gọn · Báo cáo tổng kết & Đề xuất chiến lược 2026', fontSize: 18, align: 'left' },
        { id: uid(), type: 'text', x: 6, y: 74, w: 50, h: 10, content: 'Người trình bày: Nhóm Dự án · VinaOffice AI', fontSize: 13, align: 'left' },
      ];
    } else if (preset === 'two_col') {
      layout = 'two-column';
      slideTitle = 'So sánh 2 phương án';
      elements = [
        { id: uid(), type: 'heading', x: 6, y: 7, w: 88, h: 12, content: 'So sánh 2 Phương án Triển khai', fontSize: 28, bold: true },
        { id: uid(), type: 'shape', x: 6, y: 24, w: 42, h: 64, content: '', bg: '#eff6ff', borderRadius: 12 },
        { id: uid(), type: 'bullets', x: 8, y: 27, w: 38, h: 58, content: '• Phương án A — Tối ưu tốc độ\n• Triển khai ngay trong 2 tuần\n• Chi phí khởi điểm thấp\n• Phù hợp nhóm 5–20 người', fontSize: 15 },
        { id: uid(), type: 'shape', x: 52, y: 24, w: 42, h: 64, content: '', bg: '#ecfdf5', borderRadius: 12 },
        { id: uid(), type: 'bullets', x: 54, y: 27, w: 38, h: 58, content: '• Phương án B — Mở rộng toàn diện\n• Tự động hóa & Báo cáo thời gian thực\n• Tích hợp kho lưu trữ Cloud\n• Phù hợp quy mô Doanh nghiệp', fontSize: 15 },
      ];
    } else if (preset === 'kpi3') {
      layout = 'kpi';
      slideTitle = '3 Chỉ số KPI Nổi bật';
      elements = [
        { id: uid(), type: 'heading', x: 6, y: 8, w: 88, h: 12, content: 'Kết quả Kinh doanh & KPI Quý', fontSize: 28, bold: true },
        { id: uid(), type: 'kpi', x: 6, y: 28, w: 27, h: 36, content: '+42,8%', subContent: 'Tăng trưởng Doanh thu', bg: '#1e3a8a', color: '#ffffff', borderRadius: 12 },
        { id: uid(), type: 'kpi', x: 36.5, y: 28, w: 27, h: 36, content: '12.450', subContent: 'Khách hàng Hoạt động', bg: '#065f46', color: '#ffffff', borderRadius: 12 },
        { id: uid(), type: 'kpi', x: 67, y: 28, w: 27, h: 36, content: '98,4%', subContent: 'Mức độ Hài lòng (CSAT)', bg: '#9a3412', color: '#ffffff', borderRadius: 12 },
        { id: uid(), type: 'text', x: 6, y: 72, w: 88, h: 14, content: 'Nhận định: Tất cả 3 chỉ tiêu trọng tâm đều vượt kế hoạch đề ra từ 12% – 18%.', fontSize: 15 },
      ];
    } else if (preset === 'quote') {
      layout = 'quote';
      slideTitle = 'Trích dẫn & Thông điệp';
      elements = [
        { id: uid(), type: 'shape', x: 8, y: 22, w: 1.5, h: 48, content: '', bg: theme.accent, borderRadius: 4 },
        { id: uid(), type: 'heading', x: 13, y: 24, w: 78, h: 34, content: '“Đơn giản hóa quy trình làm việc là cách nhanh nhất để nhân đôi hiệu suất của cả đội ngũ.”', fontSize: 28, bold: true, align: 'left' },
        { id: uid(), type: 'text', x: 13, y: 62, w: 60, h: 10, content: '— Ban Lãnh đạo Dự án · Định hướng 2026', fontSize: 15, align: 'left' },
      ];
    } else if (preset === 'process3') {
      layout = 'bullets';
      slideTitle = 'Lộ trình 3 Bước';
      elements = [
        { id: uid(), type: 'heading', x: 6, y: 8, w: 88, h: 12, content: 'Lộ trình Triển khai 3 Giai đoạn', fontSize: 28, bold: true },
        { id: uid(), type: 'kpi', x: 6, y: 28, w: 27, h: 52, content: '01', subContent: 'Khảo sát & Chuẩn hóa biểu mẫu tuần 1–2', bg: '#1d4ed8', color: '#ffffff', borderRadius: 14 },
        { id: uid(), type: 'kpi', x: 36.5, y: 28, w: 27, h: 52, content: '02', subContent: 'Triển khai thử nghiệm & Đào tạo đội ngũ', bg: '#0f766e', color: '#ffffff', borderRadius: 14 },
        { id: uid(), type: 'kpi', x: 67, y: 28, w: 27, h: 52, content: '03', subContent: 'Vận hành chính thức & Đo lường KPI', bg: '#b45309', color: '#ffffff', borderRadius: 14 },
      ];
    } else if (preset === 'blank') {
      layout = 'blank';
      slideTitle = 'Trang trắng';
      elements = [];
    } else {
      layout = 'bullets';
      slideTitle = 'Nội dung & Ý chính';
      elements = [
        { id: uid(), type: 'heading', x: 6, y: 8, w: 88, h: 12, content: 'Nội dung trọng tâm & Đề xuất', fontSize: 28, bold: true },
        { id: uid(), type: 'bullets', x: 6, y: 25, w: 88, h: 62, content: '• Điểm nhấn 1: Tóm tắt bối cảnh và mục tiêu cần đạt\n• Điểm nhấn 2: Giải pháp thực thi và phân bổ nguồn lực\n• Điểm nhấn 3: Các mốc thời gian quan trọng & rủi ro cần kiểm soát', fontSize: 18 },
      ];
    }

    const newSlide: SlideItem = {
      id: `slide_${Date.now()}`,
      title: slideTitle,
      layout,
      speakerNotes: '',
      elements,
    };
    const nextSlides = [...slides];
    nextSlides.splice(activeIdx + 1, 0, newSlide);
    commitChange({ ...payload, slides: nextSlides, activeSlideIndex: activeIdx + 1 });
    setSelectedElId(null);
    setShowLayoutPicker(false);
  };

  const selectedEl = activeSlide?.elements.find((e) => e.id === selectedElId) || null;

  const activeTransition: SlideTransition = activeSlide?.transitionOverride || payload.transition || 'fade';
  const transitionDurationMs = payload.transitionDurationMs || 520;
  const isDarkSlide = Boolean(
    (activeSlide?.bgGradient && /#0[0-9a-f]|#1[0-9a-f]|#2[0-9a-f]|#431407/i.test(activeSlide.bgGradient)) ||
      (!activeSlide?.bgGradient && DARK_SLIDE_THEMES.includes(payload.theme))
  );

  const renderSlideElement = (el: SlideElement, interactive: boolean) => {
    const isPrimarySelected = interactive && selectedElId === el.id;
    const isSelected = interactive && (selectedElId === el.id || selectedElIds.includes(el.id));
    const elDurMs = el.animation?.durationMs || 520;
    const morphPrev = !interactive && el.morphId ? morphFromMap.get(el.morphId) : undefined;
    const useMorphStart = Boolean(morphPrev && !morphSettled);
    const effX = useMorphStart && morphPrev ? morphPrev.x : el.x;
    const effY = useMorphStart && morphPrev ? morphPrev.y : el.y;
    const effW = useMorphStart && morphPrev ? morphPrev.w : el.w;
    const effH = useMorphStart && morphPrev ? morphPrev.h : el.h;
    const style: React.CSSProperties & Record<string, string | number | undefined> = {
      left: `${effX}%`,
      top: `${effY}%`,
      width: `${effW}%`,
      height: `${effH}%`,
      opacity: typeof el.opacity === 'number' ? Math.max(0.15, Math.min(1, el.opacity)) : 1,
      '--vs-el-dur': `${elDurMs}ms`,
      ...(morphPrev && morphSettled
        ? {
            transition: `left ${transitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), top ${transitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), width ${transitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), height ${transitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1), transform ${transitionDurationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }
        : {}),
    };

    const commonProps = interactive
      ? {
          onPointerDown: (e: React.PointerEvent) => {
            if ((e.target as HTMLElement).dataset?.resizeHandle) return;
            if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') {
              setSelectedElId(el.id);
              setSelectedElIds([el.id]);
              if (autoCollapseRibbon && !ribbonPinned) {
                setRibbonCollapsed(true);
                setRibbonHoverOpen(false);
              }
              return;
            }
            e.stopPropagation();
            if (e.shiftKey) {
              setSelectedElIds((prev) => {
                const base = prev.length > 0 ? prev : selectedElId ? [selectedElId] : [];
                const next = base.includes(el.id) ? base.filter((id) => id !== el.id) : [...base, el.id];
                setSelectedElId(next[next.length - 1] || null);
                return next;
              });
              return;
            }
            const nextGroupIds = selectedElIds.includes(el.id) && selectedElIds.length > 1 ? selectedElIds : [el.id];
            setSelectedElId(el.id);
            setSelectedElIds(nextGroupIds);
            if (el.locked) return;
            const groupOrigins = (activeSlide?.elements || [])
              .filter((item) => nextGroupIds.includes(item.id) && !item.locked)
              .map((item) => ({ id: item.id, origX: item.x, origY: item.y }));
            setDragging({
              id: el.id,
              startX: e.clientX,
              startY: e.clientY,
              origX: el.x,
              origY: el.y,
              group: groupOrigins.length > 1 ? groupOrigins : undefined,
            });
          },
        }
      : {};

    const animEffect = el.animation?.effect || 'none';
    const emphasisEffect = el.animation?.emphasis || 'none';
    const isAnimated = !interactive && animEffect !== 'none';
    const animOrder = el.animation?.order || 1;
    const isHiddenBeforeReveal = isAnimated && revealStep < animOrder;
    const isJustRevealedInPresent = isAnimated && revealStep >= animOrder;
    const entranceAnimClass =
      (interactive && previewAnimPulse && animEffect !== 'none') || isJustRevealedInPresent
        ? `vs-anim-preview-${animEffect}`
        : '';
    const emphasisClass =
      !isHiddenBeforeReveal && emphasisEffect !== 'none' ? `vs-emphasis-${emphasisEffect}` : '';

    const startResize = (handle: 'se' | 'e' | 's' | 'sw' | 'ne') => (e: React.PointerEvent) => {
      e.stopPropagation();
      if (el.locked) return;
      setSelectedElId(el.id);
      setSelectedElIds([el.id]);
      setResizing({
        id: el.id,
        handle,
        startX: e.clientX,
        startY: e.clientY,
        origX: el.x,
        origY: el.y,
        origW: el.w,
        origH: el.h,
      });
    };

    const shapeGeo = el.type === 'shape' ? getShapeGeometryStyle(el.shapeKind, el.borderRadius) : {};
    const imgFilterStyle = el.type === 'image' ? getImageFilterStyle(el.imageFilter, el.borderRadius) : {};
    const progressPct = Math.max(0, Math.min(100, el.progressValue ?? 75));

    return (
      <div
        key={`${el.id}_${interactive ? (previewAnimPulse ? stageAnimKey : 0) : isJustRevealedInPresent ? 'rev' : 'hid'}`}
        style={{
          ...style,
          animationDelay:
            interactive && previewAnimPulse && animEffect !== 'none'
              ? `${Math.max(0, animOrder - 1) * 110 + (el.animation?.delayMs || 0)}ms`
              : el.animation?.delayMs
              ? `${el.animation.delayMs}ms`
              : undefined,
        }}
        {...commonProps}
        className={`absolute ${
          isHiddenBeforeReveal ? 'opacity-0 pointer-events-none' : ''
        } ${entranceAnimClass} ${interactive ? (el.locked ? 'cursor-not-allowed' : 'cursor-move') : ''} ${
          isSelected
            ? el.locked
              ? 'ring-2 ring-amber-500 ring-offset-1 rounded z-30'
              : 'ring-2 ring-orange-500 ring-offset-1 rounded z-30'
            : ''
        }`}
      >
        {interactive && el.locked && (
          <span className="absolute -top-2.5 right-1 z-20 px-1 py-0.5 rounded bg-amber-500 text-white text-[9px] font-bold shadow-xs pointer-events-none flex items-center gap-0.5">
            <Lock className="w-2.5 h-2.5" />
          </span>
        )}
        {interactive && (animEffect !== 'none' || emphasisEffect !== 'none') && (
          <span className="absolute -top-2.5 -left-2.5 z-20 px-1.5 py-0.5 rounded bg-orange-600 text-white text-[9px] font-bold tabular-nums shadow-xs pointer-events-none flex items-center gap-0.5">
            {animEffect !== 'none' ? `#${animOrder}` : 'FX'}
            {emphasisEffect !== 'none' ? ' · ✦' : ''}
          </span>
        )}
        {interactive && isPrimarySelected && selectedElIds.length <= 1 && (
          <>
            {/* Floating Quick Action Bar */}
            <div
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute -top-9 right-0 z-40 flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-slate-900/95 text-white shadow-lg border border-slate-700 text-[10px]"
            >
              <button
                type="button"
                onClick={() => updateElement(el.id, { locked: !el.locked })}
                className={`px-1.5 py-0.5 rounded hover:bg-slate-700 ${el.locked ? 'text-amber-400' : 'text-slate-300'}`}
                title={el.locked ? (lang === 'vi' ? 'Mở khóa lớp' : 'Unlock layer') : (lang === 'vi' ? 'Khóa vị trí lớp' : 'Lock layer')}
              >
                {el.locked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
              </button>
              {!el.locked && (
                <>
                  <button
                    type="button"
                    onClick={() => updateElement(el.id, { rotation: ((el.rotation || 0) + 15) % 360 })}
                    className="px-1.5 py-0.5 rounded hover:bg-slate-700"
                    title="Xoay +15°"
                  >
                    <RotateCw className="w-3 h-3 text-sky-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateSelectedElement(el)}
                    className="px-1.5 py-0.5 rounded hover:bg-slate-700 flex items-center gap-0.5"
                    title="Nhân bản (Ctrl+D)"
                  >
                    <Copy className="w-3 h-3 text-orange-400" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorderSelectedElement('front')}
                    className="px-1 py-0.5 rounded hover:bg-slate-700"
                    title="Lên lớp trên cùng"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => reorderSelectedElement('back')}
                    className="px-1 py-0.5 rounded hover:bg-slate-700"
                    title="Xuống lớp dưới cùng"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteElement(el.id)}
                    className="px-1 py-0.5 rounded hover:bg-rose-600 text-rose-300 hover:text-white"
                    title="Xóa đối tượng (Delete)"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </>
              )}
            </div>
            {/* 5 Direct Resize Handles */}
            {!el.locked && (
              <>
                <div data-resize-handle="se" onPointerDown={startResize('se')} className="absolute -right-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-orange-600 cursor-nwse-resize z-40 shadow-xs" />
                <div data-resize-handle="sw" onPointerDown={startResize('sw')} className="absolute -left-1.5 -bottom-1.5 w-3 h-3 rounded-full bg-white border-2 border-orange-600 cursor-nesw-resize z-40 shadow-xs" />
                <div data-resize-handle="ne" onPointerDown={startResize('ne')} className="absolute -right-1.5 -top-1.5 w-3 h-3 rounded-full bg-white border-2 border-orange-600 cursor-nesw-resize z-40 shadow-xs" />
                <div data-resize-handle="e" onPointerDown={startResize('e')} className="absolute -right-1 top-1/2 -translate-y-1/2 w-2 h-5 rounded-full bg-orange-500 cursor-ew-resize z-40 shadow-xs" />
                <div data-resize-handle="s" onPointerDown={startResize('s')} className="absolute bottom-[-4px] left-1/2 -translate-x-1/2 h-2 w-5 rounded-full bg-orange-500 cursor-ns-resize z-40 shadow-xs" />
              </>
            )}
          </>
        )}

        {/* Inner Rotation + Emphasis Layer */}
        <div
          className="w-full h-full"
          style={el.rotation ? { transform: `rotate(${el.rotation}deg)` } : undefined}
        >
          <div className={`w-full h-full ${emphasisClass}`}>
            {el.type === 'table' && el.tableData ? (
              <div className="w-full h-full bg-white/95 rounded-lg border border-slate-300 overflow-hidden shadow-xs">
                <table className="w-full h-full border-collapse text-xs text-slate-800">
                  <tbody>
                    {el.tableData.map((row, rIdx) => (
                      <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-900 text-white font-bold' : rIdx % 2 === 1 ? 'bg-white' : 'bg-slate-50'}>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="border border-slate-200 px-2 py-1 align-middle">
                            {interactive && isSelected ? (
                              <input
                                value={cell}
                                onChange={(e) => {
                                  const nextData = (el.tableData || []).map((r, ri) =>
                                    ri === rIdx ? r.map((v, ci) => (ci === cIdx ? e.target.value : v)) : r
                                  );
                                  updateElement(el.id, { tableData: nextData });
                                }}
                                className="w-full bg-transparent text-xs focus:outline-none"
                              />
                            ) : (
                              <span>{cell}</span>
                            )}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : el.type === 'chart' && el.linkedChart ? (
              <LinkedSlideChartSvg
                chart={el.linkedChart}
                accent={payload.master?.accentColor || theme.accent}
                lang={lang}
                presenting={!interactive}
                onSync={() => {
                  const lc = el.linkedChart;
                  if (!lc?.sourceDocId) return;
                  const srcDoc = allDocs.find((d) => d.id === lc.sourceDocId);
                  if (!srcDoc) return;
                  const refreshed = extractLinkedChartFromDoc(
                    srcDoc,
                    lc.sheetId,
                    lc.labelCol,
                    lc.valueCol,
                    lc.startRow,
                    lc.endRow,
                    lc.chartType
                  );
                  if (refreshed) {
                    updateElement(el.id, { linkedChart: refreshed });
                  }
                }}
              />
            ) : el.type === 'media' ? (
              <div
                className="w-full h-full flex flex-col justify-center rounded-xl overflow-hidden border border-slate-300/80 dark:border-slate-700 bg-slate-950 text-white shadow-sm"
                style={{ borderRadius: el.borderRadius ?? 12 }}
              >
                {el.mediaKind === 'audio' ? (
                  <div className="p-3 flex flex-col gap-1.5 w-full">
                    <div className="text-[11px] font-bold text-orange-300 truncate">
                      {el.content || 'Âm thanh thuyết trình'}
                    </div>
                    {el.mediaUrl ? (
                      <audio
                        controls
                        src={el.mediaUrl}
                        autoPlay={!interactive && Boolean(el.mediaAutoPlay)}
                        loop={Boolean(el.mediaLoop)}
                        className="w-full h-8"
                      />
                    ) : (
                      <div className="text-[10px] text-slate-400">Chưa có tệp âm thanh</div>
                    )}
                  </div>
                ) : el.mediaUrl ? (
                  <video
                    controls
                    src={el.mediaUrl}
                    autoPlay={!interactive && Boolean(el.mediaAutoPlay)}
                    loop={Boolean(el.mediaLoop)}
                    playsInline
                    className="w-full h-full object-contain bg-black"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center h-full text-xs text-slate-400 p-3">
                    <Video className="w-6 h-6 mb-1 text-orange-400" />
                    <span>{el.content || 'Chưa có nguồn Video'}</span>
                  </div>
                )}
              </div>
            ) : el.type === 'embed' ? (
              <div className="w-full h-full flex flex-col rounded-lg overflow-hidden border border-slate-300 bg-slate-950 text-white shadow-xs">
                {interactive && isSelected && (
                  <div className="px-2 py-1 bg-slate-900 border-b border-slate-800 flex items-center gap-1.5">
                    <Video className="w-3 h-3 text-orange-400 shrink-0" />
                    <input
                      value={el.embedUrl || ''}
                      onChange={(e) => updateElement(el.id, { embedUrl: e.target.value })}
                      placeholder="https://www.youtube.com/embed/..."
                      className="flex-1 bg-slate-800 px-2 py-0.5 rounded text-[10px] text-white focus:outline-none"
                    />
                  </div>
                )}
                {el.embedUrl && /^https:\/\//i.test(el.embedUrl) ? (
                  <iframe
                    src={el.embedUrl}
                    title={el.content || 'Embedded Media'}
                    className="w-full flex-1 border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-xs text-slate-400">
                    <Video className="w-8 h-8 mb-2 text-orange-400" />
                    <span>{lang === 'vi' ? 'Nhập liên kết HTTPS YouTube/Vimeo để nhúng video' : 'Enter an HTTPS YouTube/Vimeo embed URL'}</span>
                  </div>
                )}
              </div>
            ) : el.type === 'progress' ? (
              <div className="w-full h-full flex flex-col justify-center gap-1.5 px-2 py-1">
                <div className="flex items-center justify-between gap-2 text-xs font-bold" style={{ color: el.color || theme.headingColor }}>
                  {interactive && isSelected ? (
                    <input
                      value={el.content}
                      onChange={(e) => updateElement(el.id, { content: e.target.value })}
                      className="flex-1 bg-transparent focus:outline-none border-b border-orange-400/60"
                    />
                  ) : (
                    <span className="truncate">{el.content}</span>
                  )}
                  <span className="font-mono tabular-nums shrink-0">{progressPct}%</span>
                </div>
                <div
                  className="w-full h-3.5 overflow-hidden bg-slate-300/45 dark:bg-slate-700/60"
                  style={{ borderRadius: `${el.borderRadius ?? 999}px` }}
                >
                  <div
                    className="h-full transition-all duration-700 ease-out"
                    style={{
                      width: `${progressPct}%`,
                      background: el.bgGradient || el.bg || theme.accent,
                      borderRadius: `${el.borderRadius ?? 999}px`,
                    }}
                  />
                </div>
                {interactive && isSelected && (
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={progressPct}
                    onChange={(e) => updateElement(el.id, { progressValue: Number(e.target.value) })}
                    className="w-full h-1.5 accent-orange-600 cursor-pointer"
                  />
                )}
              </div>
            ) : el.type === 'image' && el.imageUrl ? (
              <img
                src={el.imageUrl}
                alt={el.content}
                referrerPolicy="no-referrer"
                draggable={false}
                className={`w-full h-full object-cover ${el.shadow ? 'shadow-2xl' : 'shadow-sm'}`}
                style={{
                  ...imgFilterStyle,
                  border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#ffffff'}` : undefined,
                }}
              />
            ) : el.type === 'shape' ? (
              <div
                className={`w-full h-full flex items-center justify-center px-3 ${
                  el.shadow ? 'shadow-xl' : ''
                } ${el.glass ? 'backdrop-blur-md border border-white/25' : ''}`}
                style={{
                  background: el.glass
                    ? el.bgGradient || 'rgba(255,255,255,0.14)'
                    : el.bgGradient || el.bg || theme.accent,
                  color: el.color || '#ffffff',
                  fontSize: el.fontSize ? `${el.fontSize}px` : undefined,
                  fontWeight: el.bold ? 700 : 500,
                  fontStyle: el.italic ? 'italic' : undefined,
                  textAlign: el.align || 'center',
                  border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#ffffff'}` : undefined,
                  ...shapeGeo,
                }}
              >
                {interactive && isSelected ? (
                  <input
                    value={el.content}
                    onChange={(e) => updateElement(el.id, { content: e.target.value })}
                    placeholder={lang === 'vi' ? 'Nhãn hình khối...' : 'Shape text...'}
                    className="w-full bg-transparent text-center focus:outline-none placeholder:text-white/50"
                    style={{ color: el.color || '#ffffff', fontWeight: el.bold ? 700 : 500 }}
                  />
                ) : el.content ? (
                  <span className="truncate">{el.content}</span>
                ) : null}
              </div>
            ) : el.type === 'kpi' ? (
              <div
                className={`w-full h-full p-4 flex flex-col justify-center ${
                  el.shadow ? 'shadow-2xl' : 'shadow-sm'
                } ${el.glass ? 'backdrop-blur-md border border-white/20' : ''}`}
                style={{
                  background: el.glass
                    ? el.bgGradient || 'rgba(15,23,42,0.48)'
                    : el.bgGradient || el.bg || theme.cardBg,
                  color: el.color || '#ffffff',
                  borderRadius: `${el.borderRadius ?? 12}px`,
                  border: el.borderWidth ? `${el.borderWidth}px solid ${el.borderColor || '#ffffff'}` : undefined,
                }}
              >
                {interactive && isSelected ? (
                  <>
                    <input
                      value={el.content}
                      onChange={(e) => updateElement(el.id, { content: e.target.value })}
                      className="bg-transparent font-bold text-3xl tabular-nums focus:outline-none w-full"
                    />
                    <textarea
                      value={el.subContent || ''}
                      onChange={(e) => updateElement(el.id, { subContent: e.target.value })}
                      rows={2}
                      className="bg-transparent text-xs opacity-90 mt-2 focus:outline-none resize-none w-full"
                    />
                  </>
                ) : (
                  <>
                    <div className="font-bold text-2xl sm:text-3xl tabular-nums leading-tight whitespace-pre-line">{el.content}</div>
                    <div className="text-xs sm:text-sm opacity-90 mt-2 leading-snug whitespace-pre-line">{el.subContent}</div>
                  </>
                )}
              </div>
            ) : el.type === 'bullets' ? (
              interactive && isSelected ? (
                <textarea
                  value={el.content}
                  onChange={(e) => updateElement(el.id, { content: e.target.value })}
                  style={{
                    fontSize: `${el.fontSize || 16}px`,
                    fontStyle: el.italic ? 'italic' : undefined,
                    color: el.color || theme.textColor,
                  }}
                  className="w-full h-full bg-transparent resize-none focus:outline-none leading-relaxed"
                />
              ) : (
                <ul
                  className="list-disc pl-5 space-y-2 leading-relaxed overflow-hidden"
                  style={{
                    fontSize: `${el.fontSize || 16}px`,
                    fontStyle: el.italic ? 'italic' : undefined,
                    color: el.color || theme.textColor,
                  }}
                >
                  {el.content
                    .split('\n')
                    .filter(Boolean)
                    .map((line, i) => (
                      <li key={i}>{line}</li>
                    ))}
                </ul>
              )
            ) : interactive && isSelected ? (
              <textarea
                value={el.content}
                onChange={(e) => updateElement(el.id, { content: e.target.value })}
                style={{
                  fontSize: `${el.fontSize || (el.type === 'heading' ? 32 : 16)}px`,
                  fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? 'italic' : undefined,
                  textAlign: el.align || 'left',
                  color: el.color || (el.type === 'heading' ? theme.headingColor : theme.textColor),
                }}
                className="w-full h-full bg-transparent resize-none focus:outline-none leading-tight"
              />
            ) : (
              <div
                className="w-full h-full leading-tight overflow-hidden whitespace-pre-wrap"
                style={{
                  fontSize: `${el.fontSize || (el.type === 'heading' ? 32 : 16)}px`,
                  fontWeight: el.bold ? 700 : 400,
                  fontStyle: el.italic ? 'italic' : undefined,
                  textAlign: el.align || 'left',
                  color: el.color || (el.type === 'heading' ? theme.headingColor : theme.textColor),
                }}
              >
                {el.content}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full max-w-full overflow-x-hidden bg-slate-100 dark:bg-slate-950">
      {/* Compact Single-Row Mobile Action Header (< md) */}
      <div className="md:hidden flex items-center justify-between gap-1.5 px-2.5 py-1.5 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setBackstageTab('new')}
            className="px-2.5 py-1.5 rounded-lg bg-[#B7472A] text-white text-xs font-bold whitespace-nowrap shrink-0"
          >
            {lang === 'vi' ? 'Tệp' : 'File'}
          </button>
          <button
            type="button"
            onClick={addSlide}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 text-xs font-semibold whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Slide</span>
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={undoStackRef.current.length === 0}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
            title="Hoàn tác"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={redoStackRef.current.length === 0}
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
            title="Làm lại"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setMobileToolsOpen((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
              mobileToolsOpen
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-white dark:text-slate-900'
                : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
            }`}
          >
            {mobileToolsOpen ? 'Ẩn' : 'Công cụ'}
          </button>
          <button
            type="button"
            onClick={() => setPresenting(true)}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Chiếu</span>
          </button>
        </div>
      </div>

      {/* VinaSlide Compact Hover/Pin/Auto-Hide Office Ribbon */}
      <div
        onMouseEnter={openRibbonOnHover}
        onMouseLeave={scheduleCloseRibbonHover}
        className={`${
          mobileToolsOpen ? 'flex' : 'hidden md:flex'
        } relative z-30 flex-col bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 shrink-0 select-none`}
      >
        {/* Row 1: Classic Presentation Menu Tabs + Always-On Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 sm:px-3 pt-1 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/60">
          <div className="flex items-center gap-0.5 flex-wrap">
            <button
              type="button"
              onClick={() => setBackstageTab('new')}
              className="hidden md:inline-flex items-center px-2.5 py-1 mr-1 mb-1 rounded-md bg-[#B7472A] hover:bg-[#993920] text-white text-[11px] font-bold whitespace-nowrap transition-colors"
            >
              {lang === 'vi' ? 'Tệp' : 'File'}
            </button>
            {(
              [
                { id: 'home', vi: 'Trang đầu', en: 'Home' },
                { id: 'insert', vi: 'Chèn', en: 'Insert' },
                { id: 'design', vi: 'Thiết kế', en: 'Design' },
                { id: 'transitions', vi: 'Chuyển tiếp', en: 'Transitions' },
                { id: 'animations', vi: 'Hiệu ứng', en: 'Animations' },
                { id: 'slideshow', vi: 'Trình chiếu', en: 'Slide Show' },
                { id: 'view_ai', vi: 'Xem & AI', en: 'View & AI' },
              ] as const
            ).map((tab) => {
              const active = activeRibbonTab === tab.id && isRibbonBodyVisible;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onMouseEnter={() => {
                    if (ribbonCollapsed) {
                      setActiveRibbonTab(tab.id);
                      openRibbonOnHover();
                    }
                  }}
                  onClick={() => {
                    if (activeRibbonTab === tab.id && !ribbonCollapsed) {
                      return;
                    }
                    setActiveRibbonTab(tab.id);
                    setRibbonCollapsed(false);
                    setRibbonHoverOpen(false);
                  }}
                  className={`px-2 sm:px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap border-b-2 transition-colors ${
                    active
                      ? 'border-[#C2410C] text-[#B7472A] dark:text-orange-400 bg-white dark:bg-slate-900 rounded-t-md'
                      : 'border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800/60 rounded-t-md'
                  }`}
                >
                  {lang === 'vi' ? tab.vi : tab.en}
                </button>
              );
            })}
          </div>

          {/* Right Quick Access Strip */}
          <div className="hidden md:flex items-center gap-1 pb-1 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={undoStackRef.current.length === 0}
              className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
              title={lang === 'vi' ? 'Hoàn tác (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStackRef.current.length === 0}
              className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
              title={lang === 'vi' ? 'Làm lại (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
            <div className="h-4 w-px bg-slate-200 dark:bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={triggerStagePreview}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 whitespace-nowrap"
              title={lang === 'vi' ? 'Xem thử chuyển tiếp & hiệu ứng ngay trên sân khấu' : 'Live preview transition & animations'}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Xem thử' : 'Preview'}</span>
            </button>
            <button
              type="button"
              onClick={() => setUltimateStudioTab('media_voice')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-gradient-to-r from-orange-600 to-rose-600 hover:from-orange-700 hover:to-rose-700 text-white text-[11px] font-bold whitespace-nowrap shadow-2xs shrink-0"
              title={
                lang === 'vi'
                  ? 'Media & Thuyết minh từng Slide, Morph Keynote, 8 Smart Layout + Brand Kit Khóa màu & Xuất Video HD (.webm)'
                  : 'Media & Voiceover, Morph Transition, Smart Layout & Brand Kit, HD Video Export'
              }
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'vi' ? 'Media · Morph · Video' : 'Media · Morph'}</span>
            </button>
            <button
              type="button"
              onClick={() => setDiagramsDualTab('diagrams')}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-violet-600 hover:bg-violet-700 text-white text-[11px] font-bold whitespace-nowrap shadow-2xs shrink-0"
              title={
                lang === 'vi'
                  ? 'Sơ đồ Doanh nghiệp SVG (Phễu, OrgChart, SWOT, Roadmap, Lưu đồ) & Màn hình Diễn giả 2 Màn hình'
                  : 'Business Diagrams Studio & Dual-Screen Presenter Console'
              }
            >
              <GitBranch className="w-3.5 h-3.5 shrink-0" />
              <span>{lang === 'vi' ? 'Sơ đồ · Diễn giả' : 'Diagrams · Presenter'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowStudioExtraModal(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold whitespace-nowrap shadow-2xs"
              title={lang === 'vi' ? 'Poll & Q&A QR trực tiếp, AI Smart Designer 3 bố cục, Brand Kit, Sơ đồ & Ghi hình Webcam PiP' : 'VinaSlide Studio Pro: Live Poll QR, Smart Designer, Brand Kit & Video Recorder'}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Studio Pro</span>
            </button>
            <button
              type="button"
              onClick={() => setShowSlideApexModal(true)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold whitespace-nowrap shadow-2xs shrink-0"
              title={
                lang === 'vi'
                  ? 'VinaSlide Apex: Slide Kịch bản Sống What-If, Phản biện AI, Pitch 3 phút & Handout, Xuất Video + Giọng AI & Dịch giữ bố cục'
                  : 'VinaSlide Apex: Live What-If Slide, AI Tough Q&A, 3-Min Pitch & Handout, Slide-to-Video & Bilingual Mirror'
              }
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="xl:hidden">Apex</span>
              <span className="hidden xl:inline">Apex AI</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPresenting(true);
                setPresenterViewMode(true);
                setShowQrRemoteCard(true);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white text-white dark:text-slate-900 text-[11px] font-semibold whitespace-nowrap shadow-2xs"
              title={lang === 'vi' ? 'Mở Presenter Studio: Ghi chú diễn giả, Đồng hồ đếm ngược, Laser & Điều khiển QR bằng điện thoại' : 'Open Presenter Studio with QR Phone Remote'}
            >
              <QrCode className="w-3.5 h-3.5 text-orange-400 dark:text-orange-600" />
              <span>Presenter Studio</span>
            </button>
            <button
              type="button"
              onClick={() => setPresenting(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#C2410C] hover:bg-[#9A3412] text-white text-[11px] font-semibold whitespace-nowrap shadow-2xs"
              title={lang === 'vi' ? 'Bắt đầu trình chiếu toàn màn hình' : 'Start Slide Show'}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{t(lang, 'pptPresent')}</span>
            </button>
            <div className="inline-flex items-center p-0.5 rounded-md bg-slate-200/75 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 shrink-0">
              <button
                type="button"
                onClick={togglePinRibbon}
                className={`p-1 rounded transition-colors ${
                  ribbonPinned
                    ? 'bg-orange-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700'
                }`}
                title={ribbonPinned ? 'Đang neo thanh công cụ (bấm để bỏ neo)' : 'Neo cố định thanh công cụ khi sử dụng'}
                aria-label={ribbonPinned ? 'Bỏ neo thanh công cụ' : 'Neo thanh công cụ'}
              >
                {ribbonPinned ? <Pin className="w-3.5 h-3.5" /> : <PinOff className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={toggleAutoCollapseRibbon}
                className={`p-1 rounded transition-colors ${
                  autoCollapseRibbon
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700'
                }`}
                title={lang === 'vi' ? 'Tự ẩn thanh công cụ khi gõ nội dung (rê chuột để hiện lại)' : 'Auto-hide ribbon while typing'}
                aria-label={lang === 'vi' ? 'Tự ẩn thanh công cụ khi gõ' : 'Auto-hide ribbon while typing'}
              >
                <Focus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleManualRibbonCollapse}
                className={`p-1 rounded transition-colors ${
                  ribbonCollapsed
                    ? 'bg-amber-400 text-slate-950 shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700'
                }`}
                title={ribbonCollapsed ? 'Mở rộng thanh công cụ (Ctrl+F1)' : 'Thu gọn thanh công cụ (Ctrl+F1)'}
                aria-label={ribbonCollapsed ? 'Mở rộng thanh công cụ' : 'Thu gọn thanh công cụ'}
              >
                {ribbonCollapsed ? <ArrowDown className="w-3.5 h-3.5" /> : <ArrowUp className="w-3.5 h-3.5" />}
              </button>
            </div>
            {onShareLink && (
              <button
                type="button"
                onClick={onShareLink}
                className="p-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                title={lang === 'vi' ? 'Sao chép đường dẫn chia sẻ VinaSlide' : 'Copy share link'}
              >
                <Link2 className="w-3.5 h-3.5 text-[#B7472A]" />
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center p-1.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white shrink-0 transition-colors"
                title={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
                aria-label={lang === 'vi' ? 'Đóng tài liệu đang mở' : 'Close current document'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Row 2: Compact Wrapping Ribbon Tray (All controls visible, floating overlay on hover when collapsed) */}
        {isRibbonBodyVisible && (
          <div
            className={`${
              isRibbonHoverOverlay
                ? 'md:absolute md:top-full md:left-0 md:right-0 md:z-40 md:shadow-2xl md:border-b md:border-slate-300 dark:md:border-slate-700'
                : ''
            } flex flex-nowrap md:flex-wrap items-stretch gap-2 px-2.5 sm:px-3 py-1 bg-white dark:bg-slate-900 overflow-x-auto md:overflow-visible no-scrollbar min-h-[50px]`}
          >
            {/* TAB 1: TRANG ĐẦU (HOME) */}
            {activeRibbonTab === 'home' && (
              <>
                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={addSlide}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 text-[#B7472A] dark:text-orange-300 text-xs font-bold whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{t(lang, 'pptAddSlide')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLayoutPicker((v) => !v)}
                      className={`flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border ${
                        showLayoutPicker
                          ? 'bg-[#C2410C] text-white border-[#C2410C]'
                          : 'border-orange-200 dark:border-orange-900 bg-white dark:bg-slate-800 text-orange-700 dark:text-orange-300 hover:bg-orange-50'
                      }`}
                      title={lang === 'vi' ? 'Thêm Slide từ 7 Bố cục chuẩn (Trang bìa, So sánh 2 cột, 3 KPI, Quy trình...)' : 'Insert Slide from Layout Presets'}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Mẫu Bố cục' : 'Layouts'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={duplicateSlide}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                      title={t(lang, 'pptDuplicate')}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Nhân bản' : 'Duplicate'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSlide(activeIdx)}
                      disabled={slides.length <= 1}
                      className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-500 hover:text-rose-600 disabled:opacity-30"
                      title={lang === 'vi' ? 'Xóa slide hiện tại' : 'Delete slide'}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Trang chiếu' : 'Slides'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => addElement('heading')}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <TypeIcon className="w-3.5 h-3.5 text-[#B7472A]" />
                      <span>{t(lang, 'pptInsertHeading')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addElement('text')}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <span>{t(lang, 'pptInsertText')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addElement('bullets')}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <List className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                      <span>{t(lang, 'pptInsertBullets')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => addElement('shape')}
                      className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Square className="w-3.5 h-3.5 text-blue-600" />
                      <span>{t(lang, 'pptInsertShape')}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Thêm nhanh' : 'Quick Insert'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => selectedEl && updateElement(selectedEl.id, { bold: !selectedEl.bold })}
                      className={`p-1.5 rounded-md disabled:opacity-35 ${
                        selectedEl?.bold
                          ? 'bg-orange-100 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                      title={lang === 'vi' ? 'In đậm' : 'Bold'}
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => selectedEl && updateElement(selectedEl.id, { align: 'left' })}
                      className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                      title="Căn trái"
                    >
                      <AlignLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => selectedEl && updateElement(selectedEl.id, { align: 'center' })}
                      className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                      title="Căn giữa"
                    >
                      <AlignCenter className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!selectedEl}
                      onClick={() => selectedEl && updateElement(selectedEl.id, { align: 'right' })}
                      className="p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 disabled:opacity-35"
                      title="Căn phải"
                    >
                      <AlignRight className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => distributeElements('horizontal')}
                      className="px-2 py-1 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                      title="Dàn đều khoảng cách ngang"
                    >
                      {lang === 'vi' ? 'Dàn đều' : 'Distribute'}
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Đoạn văn & Căn chỉnh' : 'Paragraph & Align'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowSmartArtModal(true)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 text-orange-700 dark:text-orange-300 text-xs font-semibold whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>SmartArt</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAutoLayoutModal(true)}
                      className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Tự dàn trang' : 'Auto-Layout'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLayersPanel((v) => !v)}
                      className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                        showLayersPanel
                          ? 'border-orange-500 bg-orange-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Layers</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Bố cục & Lớp' : 'Layout & Arrange'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 2: CHÈN (INSERT) */}
            {activeRibbonTab === 'insert' && (
              <>
                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => addElement('heading')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <TypeIcon className="w-3.5 h-3.5 text-[#B7472A]" />
                      <span>{t(lang, 'pptInsertHeading')}</span>
                    </button>
                    <button type="button" onClick={() => addElement('text')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <span>{t(lang, 'pptInsertText')}</span>
                    </button>
                    <button type="button" onClick={() => addElement('bullets')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <List className="w-3.5 h-3.5" />
                      <span>{t(lang, 'pptInsertBullets')}</span>
                    </button>
                    <button type="button" onClick={() => addElement('kpi')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <Hash className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t(lang, 'pptInsertKpi')}</span>
                    </button>
                    <button type="button" onClick={() => addElement('progress')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <Gauge className="w-3.5 h-3.5 text-sky-600" />
                      <span>{lang === 'vi' ? 'Thanh tiến độ' : 'Progress Bar'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Văn bản, KPI & Tiến độ' : 'Text, KPI & Progress'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    <label className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-semibold cursor-pointer whitespace-nowrap">
                      <ImageIcon className="w-3.5 h-3.5" />
                      <span>{t(lang, 'pptInsertImage')}</span>
                      <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                    </label>
                    <button type="button" onClick={() => setEffectsStudioTab('shapes')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-xs font-semibold whitespace-nowrap">
                      <Shapes className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? '12 Hình khối Pro' : '12 Vector Shapes'}</span>
                    </button>
                    <button type="button" onClick={() => setEffectsStudioTab('blueprints')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold whitespace-nowrap">
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? '7 Mẫu Slide Pro' : '7 Pro Blueprints'}</span>
                    </button>
                    <button type="button" onClick={() => setShowSmartArtModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 text-orange-700 dark:text-orange-300 text-xs font-semibold whitespace-nowrap">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'SmartArt' : 'SmartArt'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Hình khối, Ảnh & Mẫu Slide' : 'Shapes, Media & Blueprints'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1">
                    <button type="button" onClick={() => addElement('table')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <Table2 className="w-3.5 h-3.5 text-blue-600" />
                      <span>{lang === 'vi' ? 'Bảng biểu' : 'Table'}</span>
                    </button>
                    <button type="button" onClick={() => setShowLinkedChartModal(true)} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap">
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Biểu đồ sống' : 'Live Chart'}</span>
                    </button>
                    <button type="button" onClick={() => addElement('embed')} className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                      <Video className="w-3.5 h-3.5 text-rose-600" />
                      <span>{lang === 'vi' ? 'Video / Nhúng' : 'Video / Embed'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Bảng, Biểu đồ & Media' : 'Tables, Charts & Media'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 3: THIẾT KẾ (DESIGN — 11 THEMES + GRADIENTS + 6 PATTERNS) */}
            {activeRibbonTab === 'design' && (
              <>
                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0 max-w-[560px]">
                  <div className="flex flex-wrap items-center gap-1">
                    {(Object.keys(THEMES) as SlideThemeId[]).map((tid) => {
                      const th = THEMES[tid];
                      const active = payload.theme === tid;
                      return (
                        <button
                          key={tid}
                          type="button"
                          onClick={() => commitChange({ ...payload, theme: tid })}
                          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition-all whitespace-nowrap ${
                            active
                              ? 'border-[#C2410C] ring-1 ring-[#C2410C] bg-orange-50/70 dark:bg-orange-950/40 text-slate-900 dark:text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-400'
                          }`}
                        >
                          <span
                            className="w-3.5 h-3.5 rounded-sm border border-black/15 shrink-0 flex items-center justify-center"
                            style={{ background: th.bg }}
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ background: th.accent }} />
                          </span>
                          <span>{lang === 'vi' ? th.nameVi : th.nameEn}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? '11 Chủ đề thiết kế (Theme)' : '11 Designer Themes'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1">
                    {SLIDE_BG_GRADIENTS.map((gr) => {
                      const active = (activeSlide?.bgGradient || '') === gr.value;
                      return (
                        <button
                          key={gr.id}
                          type="button"
                          onClick={() => updateSlide(activeIdx, (s) => ({ ...s, bgGradient: gr.value || undefined }))}
                          title={gr.label}
                          className={`w-6 h-6 rounded-md border transition-transform hover:scale-110 ${
                            active ? 'ring-2 ring-orange-500 border-white' : 'border-slate-300 dark:border-slate-600'
                          }`}
                          style={{ background: gr.value || theme.bg }}
                        />
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Nền Gradient Slide' : 'Slide Gradient'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex flex-wrap items-center gap-1">
                    {SLIDE_BG_PATTERNS.map((pat) => {
                      const active = (activeSlide?.bgPattern || 'none') === pat.id;
                      return (
                        <button
                          key={pat.id}
                          type="button"
                          onClick={() =>
                            updateSlide(activeIdx, (s) => ({
                              ...s,
                              bgPattern: pat.id === 'none' ? undefined : pat.id,
                            }))
                          }
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                            active
                              ? 'border-indigo-600 bg-indigo-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          {lang === 'vi' ? pat.vi : pat.en}
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? '6 Họa tiết nền nghệ thuật' : '6 Background Patterns'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowMasterModal(true)}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/40 text-[11px] font-semibold text-orange-700 dark:text-orange-300 hover:bg-orange-100 whitespace-nowrap"
                    >
                      <span>Slide Master</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAutoLayoutModal(true)}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Dàn trang AI' : 'Auto-Layout'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Thương hiệu & Bố cục' : 'Brand & Layout'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 4: CHUYỂN TIẾP (16 GPU 60FPS TRANSITIONS + PER-SLIDE + SPEED + KIOSK) */}
            {activeRibbonTab === 'transitions' && (
              <>
                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0 max-w-[640px]">
                  <div className="flex flex-wrap items-center gap-1">
                    {SLIDE_TRANSITION_CATALOG.map((tr) => {
                      const active = activeTransition === tr.id;
                      return (
                        <button
                          key={tr.id}
                          type="button"
                          onClick={() => {
                            updateSlide(activeIdx, (s) => ({ ...s, transitionOverride: tr.id }));
                            triggerStagePreview();
                          }}
                          className={`px-2 py-1 rounded-lg border text-[11px] font-semibold transition-all whitespace-nowrap ${
                            active
                              ? 'border-[#C2410C] bg-[#C2410C] text-white shadow-2xs'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                          }`}
                        >
                          {lang === 'vi' ? tr.vi : tr.en}
                        </button>
                      );
                    })}
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi'
                      ? '16 Hiệu ứng chuyển cảnh 60fps (Riêng từng Slide)'
                      : '16 GPU 60fps Transitions (Per-Slide)'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <div className="flex items-center gap-0.5 rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800">
                      {[
                        { ms: 350, label: lang === 'vi' ? 'Nhanh' : 'Fast' },
                        { ms: 520, label: lang === 'vi' ? 'Chuẩn' : 'Std' },
                        { ms: 850, label: lang === 'vi' ? 'Điện ảnh' : 'Cinema' },
                      ].map((spd) => (
                        <button
                          key={spd.ms}
                          type="button"
                          onClick={() => {
                            commitChange({ ...payload, transitionDurationMs: spd.ms });
                            triggerStagePreview();
                          }}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap ${
                            transitionDurationMs === spd.ms
                              ? 'bg-slate-900 text-white dark:bg-orange-600'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700'
                          }`}
                        >
                          {spd.label}
                        </button>
                      ))}
                    </div>
                    <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      <Timer className="w-3.5 h-3.5 text-orange-600" />
                      <select
                        value={payload.autoAdvanceSec || 0}
                        onChange={(e) => commitChange({ ...payload, autoAdvanceSec: Number(e.target.value) })}
                        className="px-1.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold"
                        title="Tự động chuyển slide khi trình chiếu (Chế độ Kiosk)"
                      >
                        <option value={0}>{lang === 'vi' ? 'Tự chạy: Tắt' : 'Auto: Off'}</option>
                        <option value={3}>3s / slide</option>
                        <option value={5}>5s / slide</option>
                        <option value={8}>8s / slide</option>
                        <option value={12}>12s / slide</option>
                      </select>
                    </label>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Tốc độ & Chế độ Kiosk' : 'Speed & Auto-Play Kiosk'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        commitChange({
                          ...payload,
                          transition: activeTransition,
                          slides: slides.map((s) => ({ ...s, transitionOverride: undefined })),
                        });
                        triggerStagePreview();
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      {lang === 'vi' ? 'Áp dụng tất cả' : 'Apply All'}
                    </button>
                    <button
                      type="button"
                      onClick={triggerStagePreview}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Chạy thử' : 'Preview'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresenting(true)}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Trình chiếu' : 'Present'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Đồng bộ & Xem trước' : 'Sync & Preview'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 5: HIỆU ỨNG (16 ENTRANCE + 6 EMPHASIS LOOPS + TIMELINE CHOREOGRAPHER) */}
            {activeRibbonTab === 'animations' && (
              <>
                <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0 max-w-[650px]">
                  <div className="flex flex-wrap items-center gap-1">
                    {selectedEl ? (
                      <>
                        {SLIDE_ANIMATION_CATALOG.map((animOpt) => {
                          const active = (selectedEl.animation?.effect || 'none') === animOpt.id;
                          return (
                            <button
                              key={animOpt.id}
                              type="button"
                              onClick={() => {
                                updateElement(selectedEl.id, {
                                  animation:
                                    animOpt.id === 'none' && (!selectedEl.animation?.emphasis || selectedEl.animation.emphasis === 'none')
                                      ? undefined
                                      : {
                                          ...selectedEl.animation,
                                          effect: animOpt.id,
                                          order: selectedEl.animation?.order || 1,
                                        },
                                });
                                triggerStagePreview();
                              }}
                              className={`px-2 py-0.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${
                                active
                                  ? 'border-emerald-600 bg-emerald-600 text-white'
                                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              {lang === 'vi' ? animOpt.vi : animOpt.en}
                            </button>
                          );
                        })}
                      </>
                    ) : (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 px-2 py-1">
                        {lang === 'vi'
                          ? 'Chọn 1 khối trên Slide để gán 16 hiệu ứng xuất hiện & 6 hiệu ứng nhấn mạnh, hoặc mở Timeline bên phải.'
                          : 'Select an element to apply 16 entrance & 6 emphasis effects, or open Timeline on the right.'}
                      </span>
                    )}
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? '16 Hiệu ứng xuất hiện đối tượng' : '16 Object Entrance Animations'}
                  </div>
                </div>

                {selectedEl && (
                  <div className="flex flex-col justify-between pr-2.5 border-r border-slate-200 dark:border-slate-800 shrink-0">
                    <div className="flex items-center gap-1.5">
                      <select
                        value={selectedEl.animation?.emphasis || 'none'}
                        onChange={(e) => {
                          const emph = e.target.value as SlideEmphasisEffect;
                          updateElement(selectedEl.id, {
                            animation: {
                              ...selectedEl.animation,
                              effect: selectedEl.animation?.effect || 'none',
                              order: selectedEl.animation?.order || 1,
                              emphasis: emph,
                            },
                          });
                        }}
                        className="px-2 py-1 rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/70 dark:bg-violet-950/40 text-violet-800 dark:text-violet-200 text-[11px] font-semibold"
                        title="Hiệu ứng nhấn mạnh lặp liên tục"
                      >
                        {SLIDE_EMPHASIS_CATALOG.map((em) => (
                          <option key={em.id} value={em.id}>
                            ✦ {lang === 'vi' ? em.vi : em.en}
                          </option>
                        ))}
                      </select>
                      <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300">
                        <span>#</span>
                        <input
                          type="number"
                          min={1}
                          max={9}
                          value={selectedEl.animation?.order || 1}
                          onChange={(e) =>
                            updateElement(selectedEl.id, {
                              animation: {
                                ...selectedEl.animation,
                                effect: selectedEl.animation?.effect || 'fade',
                                order: Math.max(1, Math.min(9, Number(e.target.value) || 1)),
                              },
                            })
                          }
                          className="w-10 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
                        />
                      </label>
                      <select
                        value={selectedEl.animation?.durationMs || 520}
                        onChange={(e) =>
                          updateElement(selectedEl.id, {
                            animation: {
                              ...selectedEl.animation,
                              effect: selectedEl.animation?.effect || 'fade',
                              order: selectedEl.animation?.order || 1,
                              durationMs: Number(e.target.value),
                            },
                          })
                        }
                        className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-mono"
                        title="Tốc độ đối tượng"
                      >
                        <option value={320}>0.32s</option>
                        <option value={520}>0.52s</option>
                        <option value={800}>0.80s</option>
                      </select>
                    </div>
                    <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                      {lang === 'vi' ? 'Nhấn mạnh lặp, Thứ tự & Tốc độ' : 'Emphasis, Order & Speed'}
                    </div>
                  </div>
                )}

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setEffectsStudioTab('timeline')}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Timeline & Kịch bản' : 'Motion Timeline'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={triggerStagePreview}
                      className="flex items-center gap-1 px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Play className="w-3 h-3" />
                      <span>{lang === 'vi' ? 'Chạy thử' : 'Test'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={autoAnimateCurrentSlide}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Tự tạo Slide' : 'Auto Slide'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={autoAnimateWholeDeck}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-[11px] font-semibold whitespace-nowrap"
                    >
                      <Zap className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Cả bộ Slide' : 'All Slides'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Đạo diễn chuyển động 1 chạm' : '1-Click Motion Choreographer'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 6: TRÌNH CHIẾU (SLIDE SHOW) */}
            {activeRibbonTab === 'slideshow' && (
              <>
                <div className="flex flex-col justify-between pr-3 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ ...payload, activeSlideIndex: 0 });
                        setPresenting(true);
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-bold whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>{lang === 'vi' ? 'Chiếu từ đầu' : 'From Beginning'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPresenting(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 hover:bg-orange-100 text-[#B7472A] dark:text-orange-300 text-xs font-semibold whitespace-nowrap"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Từ slide hiện tại' : 'From Current'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPresenterStudio(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                      title="Màn hình Diễn giả: Đèn Laser ảo, Bút vẽ trực tiếp, Đồng hồ đếm ngược & Kịch bản"
                    >
                      <Play className="w-3.5 h-3.5 text-rose-600" />
                      <span>{lang === 'vi' ? 'Diễn giả Studio (Laser)' : 'Presenter Studio'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Bắt đầu trình chiếu' : 'Start Slide Show'}
                  </div>
                </div>

                <div className="flex flex-col justify-between pr-3 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => (onOpenVinaUltra ? onOpenVinaUltra('coach') : setShowPresenterStudio(true))}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap"
                    >
                      <Mic className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Tập thuyết trình (Coach)' : 'Presenter Coach'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowQaModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-orange-50 dark:hover:bg-orange-950/30 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <MessageCircleQuestion className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Hỏi đáp QR (Q&A)' : 'Audience Q&A'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Tương tác & Luyện tập' : 'Rehearse & Audience'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowHandoutModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Handout PDF / Doc' : 'Handout / Doc'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBackstageTab('print')}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-orange-200 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/40 text-xs font-semibold text-orange-700 dark:text-orange-300 hover:bg-orange-100 whitespace-nowrap"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Xem trước & In' : 'Print'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportPresentationPptx}
                      disabled={exportingPptx}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-xs font-semibold text-white whitespace-nowrap shadow-xs disabled:opacity-60"
                      title={lang === 'vi' ? 'Xuất tệp PowerPoint chuẩn (.pptx)' : 'Export native PowerPoint (.pptx)'}
                    >
                      {exportingPptx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      <span>{lang === 'vi' ? 'Xuất .pptx' : 'Export .pptx'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={exportPresentationHtml}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t(lang, 'pptExportHtml')}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Xuất bản & In ấn' : 'Export & Print'}
                  </div>
                </div>
              </>
            )}

            {/* TAB 7: XEM & AI (VIEW & AI STUDIO) */}
            {activeRibbonTab === 'view_ai' && (
              <>
                <div className="flex flex-col justify-between pr-3 border-r border-slate-200 dark:border-slate-800 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowGridView(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Grid2x2 className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Lưới toàn bộ Slide' : 'Slide Sorter Grid'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLayersPanel((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                        showLayersPanel
                          ? 'border-orange-500 bg-orange-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Bảng Layers' : 'Layers Panel'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPresenterNotes((v) => !v)}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                        showPresenterNotes
                          ? 'border-blue-500 bg-blue-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span>{lang === 'vi' ? 'Ghi chú Diễn giả' : 'Speaker Notes'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Chế độ xem' : 'Presentation Views'}
                  </div>
                </div>

                <div className="flex flex-col justify-between shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowAutoLayoutModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-orange-50 dark:bg-orange-950/50 hover:bg-orange-100 text-orange-700 dark:text-orange-300 text-xs font-semibold whitespace-nowrap"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>{lang === 'vi' ? 'Tự dàn trang AI' : 'AI Auto-Layout'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSmartArtModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                      <span>{lang === 'vi' ? 'Sơ đồ SmartArt' : 'SmartArt'}</span>
                    </button>
                    {onOpenVinaUltra && (
                      <button
                        type="button"
                        onClick={() => onOpenVinaUltra('mindmap')}
                        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap"
                      >
                        <GitBranch className="w-3.5 h-3.5" />
                        <span>MindMap → Slide</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowHandoutModal(true)}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5 text-blue-600" />
                      <span>{lang === 'vi' ? 'Chuyển Slide → VinaDoc' : 'Slides → VinaDoc'}</span>
                    </button>
                  </div>
                  <div className="text-[10px] text-center text-slate-400 font-medium mt-0.5">
                    {lang === 'vi' ? 'Công cụ thông minh vượt trội' : 'Smart Studio Tools'}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
        {showLayoutPicker && !ribbonCollapsed && (
          <div className="flex items-center gap-2 px-3 py-2 bg-orange-50/70 dark:bg-slate-950 border-t border-orange-200/70 dark:border-slate-800 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold text-[#B7472A] dark:text-orange-400 whitespace-nowrap shrink-0">
              {lang === 'vi' ? 'Thêm nhanh Slide theo Bố cục 1 chạm:' : '1-Click Slide Layouts:'}
            </span>
            {(
              [
                { id: 'title', vi: 'Trang bìa', en: 'Title Cover' },
                { id: 'content', vi: 'Tiêu đề & Ý chính', en: 'Title & Bullets' },
                { id: 'two_col', vi: 'So sánh 2 cột', en: '2-Column Compare' },
                { id: 'kpi3', vi: '3 Thẻ KPI', en: '3 KPI Cards' },
                { id: 'process3', vi: 'Quy trình 3 bước', en: '3-Step Roadmap' },
                { id: 'quote', vi: 'Trích dẫn nổi bật', en: 'Highlight Quote' },
                { id: 'blank', vi: 'Trang trắng', en: 'Blank Slide' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => addSlideFromPreset(preset.id)}
                className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-orange-200 dark:border-slate-700 hover:border-[#C2410C] hover:bg-orange-100/60 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap shrink-0 transition-colors"
              >
                + {lang === 'vi' ? preset.vi : preset.en}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setShowLayoutPicker(false)}
              className="ml-auto p-1 rounded hover:bg-orange-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Selected Element Property Bar */}
      {selectedEl && (
        <div className="flex flex-wrap items-center gap-2 px-4 py-1.5 bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-xs">
          <span className="font-semibold text-slate-600 dark:text-slate-300 capitalize">{selectedEl.type}</span>
          {(selectedEl.type === 'heading' || selectedEl.type === 'text' || selectedEl.type === 'bullets' || selectedEl.type === 'shape') && (
            <>
              <input
                type="number"
                min={10}
                max={64}
                value={selectedEl.fontSize || (selectedEl.type === 'shape' ? 14 : 18)}
                onChange={(e) => updateElement(selectedEl.id, { fontSize: Number(e.target.value) })}
                className="w-14 px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
              <button
                type="button"
                onClick={() => updateElement(selectedEl.id, { bold: !selectedEl.bold })}
                className={`p-1.5 rounded ${selectedEl.bold ? 'bg-orange-100 text-orange-700' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                title="In đậm"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => updateElement(selectedEl.id, { italic: !selectedEl.italic })}
                className={`p-1.5 rounded ${selectedEl.italic ? 'bg-orange-100 text-orange-700' : 'hover:bg-slate-200 dark:hover:bg-slate-800'}`}
                title="In nghiêng"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => updateElement(selectedEl.id, { align: 'left' })} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800">
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => updateElement(selectedEl.id, { align: 'center' })} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800">
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button type="button" onClick={() => updateElement(selectedEl.id, { align: 'right' })} className="p-1.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800">
                <AlignRight className="w-3.5 h-3.5" />
              </button>
              <label className="flex items-center gap-1 text-slate-500">
                <span>{lang === 'vi' ? 'Chữ' : 'Text'}</span>
                <input
                  type="color"
                  value={selectedEl.color || (selectedEl.type === 'shape' ? '#ffffff' : theme.headingColor)}
                  onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                  className="w-6 h-6 rounded border-0 cursor-pointer"
                />
              </label>
            </>
          )}
          {selectedEl.type === 'shape' && (
            <select
              value={selectedEl.shapeKind || 'rounded'}
              onChange={(e) => updateElement(selectedEl.id, { shapeKind: e.target.value as SlideShapeKind })}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
              title="Kiểu hình khối Vector"
            >
              {SLIDE_SHAPE_CATALOG.map((sh) => (
                <option key={sh.kind} value={sh.kind}>
                  {lang === 'vi' ? sh.vi : sh.en}
                </option>
              ))}
            </select>
          )}
          {selectedEl.type === 'progress' && (
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-mono">
              <span>{selectedEl.progressValue ?? 75}%</span>
              <input
                type="range"
                min={0}
                max={100}
                value={selectedEl.progressValue ?? 75}
                onChange={(e) => updateElement(selectedEl.id, { progressValue: Number(e.target.value) })}
                className="w-20 accent-orange-600"
              />
            </label>
          )}
          {(selectedEl.type === 'shape' || selectedEl.type === 'kpi' || selectedEl.type === 'progress') && (
            <div className="flex items-center gap-1.5">
              <label className="flex items-center gap-1 text-slate-500">
                <span>{lang === 'vi' ? 'Nền' : 'Fill'}</span>
                <input
                  type="color"
                  value={selectedEl.bg || theme.cardBg}
                  onChange={(e) => updateElement(selectedEl.id, { bg: e.target.value, bgGradient: undefined })}
                  className="w-6 h-6 rounded border-0 cursor-pointer"
                />
              </label>
              <div className="flex items-center gap-0.5" title="Màu Gradient nhanh">
                {ELEMENT_GRADIENTS.map((gr) => (
                  <button
                    key={gr.id}
                    type="button"
                    onClick={() => updateElement(selectedEl.id, { bgGradient: gr.value || undefined })}
                    title={gr.label}
                    className={`w-4 h-4 rounded-sm border ${
                      (selectedEl.bgGradient || '') === gr.value
                        ? 'ring-2 ring-orange-500 border-white'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                    style={{ background: gr.value || selectedEl.bg || theme.accent }}
                  />
                ))}
              </div>
              {selectedEl.type !== 'progress' && (
                <button
                  type="button"
                  onClick={() => updateElement(selectedEl.id, { glass: !selectedEl.glass })}
                  className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold ${
                    selectedEl.glass
                      ? 'border-sky-500 bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                  title="Hiệu ứng kính mờ Glassmorphism"
                >
                  {lang === 'vi' ? 'Kính mờ' : 'Glass'}
                </button>
              )}
            </div>
          )}
          {selectedEl.type === 'image' && (
            <select
              value={selectedEl.imageFilter || 'none'}
              onChange={(e) => updateElement(selectedEl.id, { imageFilter: e.target.value as SlideImageFilter })}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium"
              title="Bộ lọc màu ảnh"
            >
              {IMAGE_FILTER_CATALOG.map((flt) => (
                <option key={flt.id} value={flt.id}>
                  {lang === 'vi' ? flt.vi : flt.en}
                </option>
              ))}
            </select>
          )}
          {(selectedEl.type === 'shape' || selectedEl.type === 'kpi' || selectedEl.type === 'image') && (
            <button
              type="button"
              onClick={() => updateElement(selectedEl.id, { shadow: !selectedEl.shadow })}
              className={`px-1.5 py-0.5 rounded border text-[11px] font-semibold ${
                selectedEl.shadow
                  ? 'border-slate-900 bg-slate-900 text-white dark:border-orange-500 dark:bg-orange-600'
                  : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
              title="Bật/tắt đổ bóng chiều sâu"
            >
              {lang === 'vi' ? 'Đổ bóng' : 'Shadow'}
            </button>
          )}
          <label className="flex items-center gap-1 text-slate-500" title="Góc xoay đối tượng (độ)">
            <RotateCw className="w-3 h-3" />
            <input
              type="number"
              min={-180}
              max={180}
              step={5}
              value={selectedEl.rotation || 0}
              onChange={(e) => updateElement(selectedEl.id, { rotation: Number(e.target.value) || 0 })}
              className="w-12 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-500">
            <span>W%</span>
            <input
              type="number"
              min={10}
              max={96}
              value={Math.round(selectedEl.w)}
              onChange={(e) => updateElement(selectedEl.id, { w: Math.max(10, Math.min(96, Number(e.target.value))) })}
              className="w-12 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </label>
          <label className="flex items-center gap-1 text-slate-500">
            <span>H%</span>
            <input
              type="number"
              min={6}
              max={92}
              value={Math.round(selectedEl.h)}
              onChange={(e) => updateElement(selectedEl.id, { h: Math.max(6, Math.min(92, Number(e.target.value))) })}
              className="w-12 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </label>
          <div className="flex items-center gap-1 pl-2 border-l border-slate-200 dark:border-slate-700">
            <button type="button" onClick={() => updateElement(selectedEl.id, { x: 4 })} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Căn mép trái Slide' : 'Align Left'}>{lang === 'vi' ? 'Trái' : 'Left'}</button>
            <button type="button" onClick={() => updateElement(selectedEl.id, { x: Math.max(0, Math.round((50 - selectedEl.w / 2) * 10) / 10) })} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Căn giữa ngang Slide' : 'Center Horizontally'}>{lang === 'vi' ? 'Giữa H' : 'Mid H'}</button>
            <button type="button" onClick={() => updateElement(selectedEl.id, { x: Math.max(0, Math.round((96 - selectedEl.w) * 10) / 10) })} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Căn mép phải Slide' : 'Align Right'}>{lang === 'vi' ? 'Phải' : 'Right'}</button>
            <button type="button" onClick={() => updateElement(selectedEl.id, { y: Math.max(0, Math.round((50 - selectedEl.h / 2) * 10) / 10) })} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Căn giữa dọc Slide' : 'Center Vertically'}>{lang === 'vi' ? 'Giữa V' : 'Mid V'}</button>
            <button type="button" onClick={() => distributeElements('horizontal')} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Dàn đều khoảng cách ngang (3+ đối tượng)' : 'Distribute Horizontally'}>{lang === 'vi' ? 'Dàn H' : 'Dist H'}</button>
            <button type="button" onClick={() => distributeElements('vertical')} className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" title={lang === 'vi' ? 'Dàn đều khoảng cách dọc (3+ đối tượng)' : 'Distribute Vertically'}>{lang === 'vi' ? 'Dàn V' : 'Dist V'}</button>
          </div>
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
            <span className="text-[10.5px] font-semibold text-slate-500">{lang === 'vi' ? 'Hiệu ứng:' : 'Anim:'}</span>
            <select
              value={selectedEl.animation?.effect || 'none'}
              onChange={(e) => {
                const eff = e.target.value as SlideAnimationEffect;
                updateElement(selectedEl.id, {
                  animation:
                    eff === 'none' && (!selectedEl.animation?.emphasis || selectedEl.animation.emphasis === 'none')
                      ? undefined
                      : { ...selectedEl.animation, effect: eff, order: selectedEl.animation?.order || 1 },
                });
                triggerStagePreview();
              }}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
            >
              {SLIDE_ANIMATION_CATALOG.map((an) => (
                <option key={an.id} value={an.id}>
                  {lang === 'vi' ? an.vi : an.en}
                </option>
              ))}
            </select>
            <select
              value={selectedEl.animation?.emphasis || 'none'}
              onChange={(e) => {
                const emph = e.target.value as SlideEmphasisEffect;
                updateElement(selectedEl.id, {
                  animation: {
                    ...selectedEl.animation,
                    effect: selectedEl.animation?.effect || 'none',
                    order: selectedEl.animation?.order || 1,
                    emphasis: emph,
                  },
                });
              }}
              title="Hiệu ứng nhấn mạnh liên tục"
              className="px-1.5 py-0.5 rounded border border-violet-200 dark:border-violet-800 bg-white dark:bg-slate-800 text-xs"
            >
              {SLIDE_EMPHASIS_CATALOG.map((em) => (
                <option key={em.id} value={em.id}>
                  ✦ {lang === 'vi' ? em.vi : em.en}
                </option>
              ))}
            </select>
            {selectedEl.animation && selectedEl.animation.effect !== 'none' && (
              <input
                type="number"
                min={1}
                max={9}
                value={selectedEl.animation.order || 1}
                onChange={(e) =>
                  updateElement(selectedEl.id, {
                    animation: {
                      ...selectedEl.animation,
                      effect: selectedEl.animation?.effect || 'fade',
                      order: Math.max(1, Math.min(9, Number(e.target.value) || 1)),
                    },
                  })
                }
                title={lang === 'vi' ? 'Thứ tự xuất hiện khi bấm chuột trình chiếu' : 'Click reveal order'}
                className="w-10 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs"
              />
            )}
          </div>
          <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-700">
            <label className="flex items-center gap-1 text-slate-500" title="Độ mờ (Opacity)">
              <span>{lang === 'vi' ? 'Mờ' : 'Op'}</span>
              <input
                type="range"
                min={20}
                max={100}
                value={Math.round((selectedEl.opacity ?? 1) * 100)}
                onChange={(e) => updateElement(selectedEl.id, { opacity: Number(e.target.value) / 100 })}
                className="w-14 accent-orange-600"
              />
            </label>
            {(selectedEl.type === 'shape' || selectedEl.type === 'kpi' || selectedEl.type === 'image') && (
              <label className="flex items-center gap-1 text-slate-500" title="Bo góc (px)">
                <span>{lang === 'vi' ? 'Bo' : 'R'}</span>
                <input
                  type="number"
                  min={0}
                  max={48}
                  value={selectedEl.borderRadius ?? 8}
                  onChange={(e) => updateElement(selectedEl.id, { borderRadius: Math.max(0, Math.min(48, Number(e.target.value) || 0)) })}
                  className="w-11 px-1 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </label>
            )}
            <button
              type="button"
              onClick={() => reorderSelectedElement('front')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Đưa lên lớp trên cùng"
            >
              {lang === 'vi' ? 'Lên trên' : 'Front'}
            </button>
            <button
              type="button"
              onClick={() => reorderSelectedElement('back')}
              className="px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Đưa xuống lớp dưới cùng"
            >
              {lang === 'vi' ? 'Xuống dưới' : 'Back'}
            </button>
            <button
              type="button"
              onClick={() => duplicateSelectedElement()}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-50 dark:bg-orange-950/50 text-orange-700 dark:text-orange-300 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 font-semibold"
              title="Nhân bản đối tượng (Ctrl+D)"
            >
              <Copy className="w-3 h-3" />
              <span>{lang === 'vi' ? 'Nhân bản' : 'Dup'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={deleteSelectedElement}
            className="ml-auto flex items-center gap-1 px-2 py-1 rounded text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Xóa đối tượng' : 'Delete'}</span>
          </button>
        </div>
      )}

      {/* Main Split: Left Filmstrip + Center 16:9 Stage + Right AI Panel */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left Slide Filmstrip */}
        <aside className="hidden md:flex flex-col w-56 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 overflow-y-auto gap-2.5 shrink-0">
          {slides.map((s, idx) => {
            const isActive = idx === activeIdx;
            return (
              <div
                key={s.id}
                onClick={() => {
                  onChange({ ...payload, activeSlideIndex: idx });
                  setSelectedElId(null);
                }}
                className={`group relative rounded-lg border p-2 cursor-pointer transition-colors ${
                  isActive
                    ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5 text-[11px]">
                  <span className="font-mono font-semibold text-slate-500 tabular-nums">{idx + 1}</span>
                  <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange({ ...payload, activeSlideIndex: idx });
                        moveSlide(-1);
                      }}
                      className="p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <ArrowUp className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onChange({ ...payload, activeSlideIndex: idx });
                        moveSlide(1);
                      }}
                      className="p-0.5 text-slate-400 hover:text-slate-700"
                    >
                      <ArrowDown className="w-3 h-3" />
                    </button>
                    {slides.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteSlide(idx);
                        }}
                        className="p-0.5 text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <div
                  className="relative w-full aspect-video rounded border border-slate-200 dark:border-slate-700 overflow-hidden"
                  style={{ background: s.bgGradient || s.bgOverride || theme.bg }}
                >
                  <div
                    className="absolute top-0 inset-x-0 h-0.5"
                    style={{ backgroundColor: payload.master?.accentColor || theme.accent }}
                  />
                  {s.elements.slice(0, 7).map((el) => (
                    <div
                      key={el.id}
                      className="absolute overflow-hidden pointer-events-none"
                      style={{
                        left: `${el.x}%`,
                        top: `${el.y}%`,
                        width: `${el.w}%`,
                        height: `${el.h}%`,
                        opacity: el.opacity ?? 1,
                        backgroundColor:
                          el.type === 'shape' || el.type === 'kpi'
                            ? el.bg || theme.cardBg
                            : el.type === 'table'
                            ? 'rgba(255,255,255,0.9)'
                            : undefined,
                        borderRadius: el.shapeKind === 'circle' ? '9999px' : '2px',
                      }}
                    >
                      {el.type === 'image' && el.imageUrl ? (
                        <img src={el.imageUrl} alt="" className="w-full h-full object-cover" />
                      ) : el.type === 'heading' ? (
                        <div
                          className="text-[6px] font-bold leading-tight line-clamp-2"
                          style={{ color: el.color || theme.headingColor }}
                        >
                          {el.content}
                        </div>
                      ) : el.type === 'kpi' ? (
                        <div className="p-0.5 text-[6px] font-bold truncate" style={{ color: el.color || '#ffffff' }}>
                          {el.content}
                        </div>
                      ) : el.type === 'text' || el.type === 'bullets' ? (
                        <div
                          className="text-[4.5px] leading-tight line-clamp-2 opacity-80"
                          style={{ color: el.color || theme.textColor }}
                        >
                          {el.content}
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </aside>

        {/* Center Slide Canvas & Speaker Notes (Proportional 16:9 Fit-to-Screen Scaling) */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div
            ref={stageWrapRef}
            className="flex-1 overflow-hidden p-2 sm:p-6 flex items-center justify-center relative"
            onClick={() => {
              setSelectedElId(null);
              setSelectedElIds([]);
            }}
            onPointerMove={handlePointerMove}
            onPointerUp={() => {
              setDragging(null);
              setResizing(null);
              setSnapGuideX(null);
              setSnapGuideY(null);
            }}
          >
            {selectedElIds.length > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900/95 text-white shadow-xl border border-slate-700 text-xs"
              >
                <span className="font-semibold text-orange-400 mr-1">
                  {selectedElIds.length} {lang === 'vi' ? 'đối tượng (Shift+Click)' : 'selected'}
                </span>
                <button type="button" onClick={() => alignSelectedGroup('left')} className="px-2 py-0.5 rounded hover:bg-slate-700">
                  {lang === 'vi' ? 'Căn trái' : 'Align Left'}
                </button>
                <button type="button" onClick={() => alignSelectedGroup('center')} className="px-2 py-0.5 rounded hover:bg-slate-700">
                  {lang === 'vi' ? 'Căn giữa' : 'Center'}
                </button>
                <button type="button" onClick={() => alignSelectedGroup('top')} className="px-2 py-0.5 rounded hover:bg-slate-700">
                  {lang === 'vi' ? 'Căn trên' : 'Align Top'}
                </button>
                <button type="button" onClick={() => alignSelectedGroup('lock')} className="px-2 py-0.5 rounded hover:bg-slate-700 text-amber-300 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> {lang === 'vi' ? 'Khóa' : 'Lock'}
                </button>
                <button type="button" onClick={() => alignSelectedGroup('unlock')} className="px-2 py-0.5 rounded hover:bg-slate-700 text-emerald-300 flex items-center gap-1">
                  <Unlock className="w-3 h-3" /> {lang === 'vi' ? 'Mở khóa' : 'Unlock'}
                </button>
                <button type="button" onClick={() => alignSelectedGroup('delete')} className="px-2 py-0.5 rounded hover:bg-rose-600 text-rose-300 hover:text-white flex items-center gap-1">
                  <Trash2 className="w-3 h-3" /> {lang === 'vi' ? 'Xóa' : 'Delete'}
                </button>
              </div>
            )}
            {activeSlide && (
              <div
                style={{
                  width: `${Math.round(920 * stageScale)}px`,
                  height: `${Math.round(517.5 * stageScale)}px`,
                }}
                className="relative shrink-0"
              >
                <div
                  key={`${activeSlide.id}_${stageAnimKey}`}
                  ref={canvasRef}
                  data-no-autotranslate="true"
                  className={`relative rounded-lg border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden select-none origin-top-left vs-trans-${activeTransition}`}
                  style={
                    {
                      width: '920px',
                      height: '517.5px',
                      transform: `scale(${stageScale})`,
                      background: activeSlide.bgGradient || activeSlide.bgOverride || theme.bg,
                      fontFamily: payload.master?.fontFamily || undefined,
                      '--vs-trans-dur': `${transitionDurationMs}ms`,
                    } as React.CSSProperties
                  }
                >
                  {/* Decorative Background Pattern Overlay */}
                  {(() => {
                    const patStyle = getBgPatternOverlayStyle(
                      activeSlide.bgPattern,
                      isDarkSlide,
                      payload.master?.accentColor || theme.accent
                    );
                    return patStyle ? (
                      <div className="absolute inset-0 pointer-events-none" style={patStyle} />
                    ) : null;
                  })()}

                  {/* Top subtle brand bar (Slide Master accent override) */}
                  <div
                    className="absolute top-0 inset-x-0 h-1.5"
                    style={{ backgroundColor: payload.master?.accentColor || theme.accent }}
                  />

                  {/* Slide Master Header Brand / Logo */}
                  {(payload.master?.logoUrl || payload.master?.brandName) && (
                    <div className="absolute top-3 right-4 flex items-center gap-2 pointer-events-none opacity-85">
                      {payload.master.logoUrl && (
                        <img
                          src={payload.master.logoUrl}
                          alt="Brand logo"
                          referrerPolicy="no-referrer"
                          className="h-6 max-w-[96px] object-contain"
                        />
                      )}
                      {payload.master.brandName && (
                        <span className="text-[11px] font-bold tracking-wide" style={{ color: payload.master.accentColor || theme.headingColor }}>
                          {payload.master.brandName}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Magnetic Smart Alignment Guides */}
                  {snapGuideX !== null && (
                    <div
                      className="absolute top-0 bottom-0 w-px bg-orange-500/90 pointer-events-none z-40"
                      style={{ left: `${snapGuideX}%` }}
                    />
                  )}
                  {snapGuideY !== null && (
                    <div
                      className="absolute left-0 right-0 h-px bg-orange-500/90 pointer-events-none z-40"
                      style={{ top: `${snapGuideY}%` }}
                    />
                  )}

                  {activeSlide.elements.map((el) => renderSlideElement(el, true))}

                  {payload.master?.footerText && (
                    <div
                      className="absolute bottom-2.5 left-4 text-[11px] opacity-60 pointer-events-none"
                      style={{ color: theme.textColor }}
                    >
                      {payload.master.footerText}
                    </div>
                  )}

                  {(payload.master?.showSlideNumbers ?? true) && (
                    <div
                      className="absolute bottom-2.5 right-4 text-[12px] font-mono tabular-nums opacity-55 pointer-events-none"
                      style={{ color: theme.textColor }}
                    >
                      {activeIdx + 1} / {slides.length}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mobile Collapsible Speaker Notes + Compact Slide Stepper */}
          <div className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-3 py-2 sm:p-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileNotesOpen((v) => !v)}
                className="text-xs font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
              >
                <span>{t(lang, 'pptSpeakerNotes')}</span>
                <span className="md:hidden text-[10px] font-medium text-orange-600 dark:text-orange-400">
                  {mobileNotesOpen ? 'Thu gọn' : 'Mở rộng'}
                </span>
              </button>
              <div className="flex items-center gap-1.5 md:hidden shrink-0">
                <button
                  type="button"
                  onClick={() => onChange({ ...payload, activeSlideIndex: Math.max(0, activeIdx - 1) })}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono tabular-nums">
                  {activeIdx + 1}/{slides.length}
                </span>
                <button
                  type="button"
                  onClick={() => onChange({ ...payload, activeSlideIndex: Math.min(slides.length - 1, activeIdx + 1) })}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <textarea
              rows={2}
              value={activeSlide?.speakerNotes || ''}
              onChange={(e) =>
                updateSlide(activeIdx, (s) => ({ ...s, speakerNotes: e.target.value }))
              }
              placeholder={
                lang === 'vi'
                  ? 'Ghi chú thuyết trình cho diễn giả (chỉ hiển thị khi trình chiếu)...'
                  : 'Add speaker notes for this slide...'
              }
              className={`${
                mobileNotesOpen ? 'block mt-2' : 'hidden md:block md:mt-1.5'
              } w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-orange-500 resize-none`}
            />
          </div>

          {/* Mobile Horizontal Slide Filmstrip (< md) */}
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 px-2.5 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
            {slides.map((s, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    onChange({ ...payload, activeSlideIndex: idx });
                    setSelectedElId(null);
                  }}
                  className={`shrink-0 w-24 rounded-lg border p-1.5 text-left transition-all ${
                    isActive
                      ? 'border-orange-500 ring-1 ring-orange-400/60 bg-orange-50/50 dark:bg-orange-950/30'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-500 mb-0.5">
                    <span>#{idx + 1}</span>
                  </div>
                  <div className="text-[10px] font-semibold text-slate-800 dark:text-slate-200 truncate">
                    {s.title || `Slide ${idx + 1}`}
                  </div>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => addSlide()}
              className="shrink-0 h-11 px-3 rounded-lg border border-dashed border-orange-400 text-orange-600 dark:text-orange-400 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Slide</span>
            </button>
          </div>
        </div>

        {/* Right AI Smart Slide Designer Drawer */}
        {showAiPanel && (
          <aside className="w-full sm:w-96 border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col shrink-0">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-orange-600" />
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {t(lang, 'pptAiTitle')}
                </h3>
              </div>
              <button type="button" onClick={onCloseAiPanel} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  {lang === 'vi' ? 'Chủ đề bài thuyết trình' : 'Presentation Topic'}
                </label>
                <textarea
                  rows={4}
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={t(lang, 'pptPromptPlaceholder')}
                  className="w-full p-2.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Số lượng slide' : 'Slide Count'}
                  </label>
                  <select
                    value={aiSlideCount}
                    onChange={(e) => setAiSlideCount(Number(e.target.value))}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                  >
                    {[3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={n}>
                        {n} slides
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    {lang === 'vi' ? 'Ngôn ngữ' : 'Language'}
                  </label>
                  <select
                    value={aiLang}
                    onChange={(e) => setAiLang(e.target.value as 'vi' | 'en' | 'bilingual')}
                    className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
                  >
                    <option value="vi">Tiếng Việt</option>
                    <option value="en">English</option>
                    <option value="bilingual">{lang === 'vi' ? 'Song ngữ VI/EN' : 'Bilingual VI/EN'}</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                disabled={aiLoading || !aiPrompt.trim()}
                onClick={runSlideAi}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors"
              >
                {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                <span>{t(lang, 'pptGenerateDeck')}</span>
              </button>

              {aiError && (
                <div className="p-3 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 text-xs text-red-700 dark:text-red-300">
                  {aiError}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {lang === 'vi' ? 'Gợi ý mẫu nhanh' : 'Quick executive prompts'}
                </div>
                {[
                  lang === 'vi'
                    ? 'Kế hoạch mở rộng thị trường B2B tại TP.HCM và Hà Nội năm 2027'
                    : '2027 B2B Market Expansion Plan across Vietnam',
                  lang === 'vi'
                    ? 'Báo cáo hiệu quả chuyển đổi số & ứng dụng AI trong vận hành doanh nghiệp'
                    : 'Enterprise AI Digital Transformation Impact Report',
                  lang === 'vi'
                    ? 'Pitch Deck gọi vốn Series A cho nền tảng thương mại điện tử'
                    : 'Series A Fundraising Pitch Deck for SaaS Platform',
                ].map((sample, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setAiPrompt(sample)}
                    className="w-full text-left p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs text-slate-700 dark:text-slate-300 transition-colors"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Fullscreen Presentation & Presenter View Pro Overlay */}
      {presenting && activeSlide && (
        <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col items-center justify-center p-4 sm:p-6">
          <div className={`w-full max-w-[1360px] flex-1 min-h-0 flex flex-col ${presenterViewMode ? 'lg:flex-row gap-5 items-center' : 'items-center justify-center'}`}>
            <div
              key={`present_${activeSlide.id}`}
              data-no-autotranslate="true"
              onMouseMove={(e) => {
                if (!laserEnabled && !spotlightMode) return;
                const r = e.currentTarget.getBoundingClientRect();
                setLaserPos({
                  x: ((e.clientX - r.left) / r.width) * 100,
                  y: ((e.clientY - r.top) / r.height) * 100,
                });
              }}
              onMouseLeave={() => setLaserPos(null)}
              className={`relative w-full ${presenterViewMode ? 'lg:flex-1' : 'max-w-[1200px]'} aspect-video rounded-lg shadow-2xl overflow-hidden vs-trans-${activeTransition} ${laserEnabled ? 'cursor-none' : ''}`}
              style={
                {
                  background: activeSlide.bgGradient || activeSlide.bgOverride || theme.bg,
                  fontFamily: payload.master?.fontFamily || undefined,
                  '--vs-trans-dur': `${transitionDurationMs}ms`,
                } as React.CSSProperties
              }
            >
              {/* Decorative Background Pattern */}
              {(() => {
                const patStyle = getBgPatternOverlayStyle(
                  activeSlide.bgPattern,
                  isDarkSlide,
                  payload.master?.accentColor || theme.accent
                );
                return patStyle ? (
                  <div className="absolute inset-0 pointer-events-none" style={patStyle} />
                ) : null;
              })()}
              <div className="absolute top-0 inset-x-0 h-1.5" style={{ backgroundColor: payload.master?.accentColor || theme.accent }} />
              {payload.master?.brandName && (
                <div className="absolute top-3 right-4 text-xs font-bold opacity-80" style={{ color: payload.master.accentColor || theme.headingColor }}>
                  {payload.master.brandName}
                </div>
              )}
              {activeSlide.elements.map((el) => renderSlideElement(el, false))}
              {payload.master?.footerText && (
                <div className="absolute bottom-2.5 left-4 text-xs opacity-60" style={{ color: theme.textColor }}>
                  {payload.master.footerText}
                </div>
              )}
              {activeSlide.narrationAudioUrl && (
                <audio
                  key={`narr_${activeSlide.id}`}
                  src={activeSlide.narrationAudioUrl}
                  autoPlay={activeSlide.narrationAutoPlay ?? true}
                  className="hidden"
                />
              )}
              {(payload.master?.showSlideNumbers ?? true) && (
                <div className="absolute bottom-2.5 right-4 text-xs font-mono tabular-nums opacity-60" style={{ color: theme.textColor }}>
                  {activeIdx + 1} / {slides.length}
                </div>
              )}
              {/* Auto-Play Kiosk Indicator Bar */}
              {(payload.autoAdvanceSec || 0) > 0 && !autoPlayPaused && screenCurtain === 'none' && (
                <div className="absolute bottom-0 inset-x-0 h-1 bg-black/25 z-40 pointer-events-none">
                  <div
                    key={`kiosk_${activeSlide.id}_${revealStep}`}
                    className="h-full bg-orange-500 transition-all"
                    style={{
                      width: '100%',
                      animation: `vsWipeReveal ${payload.autoAdvanceSec}s linear forwards`,
                    }}
                  />
                </div>
              )}
              {/* Spotlight Cursor Dimmer */}
              {spotlightMode && laserPos && (
                <div
                  className="pointer-events-none absolute inset-0 z-40"
                  style={{
                    background: `radial-gradient(circle 145px at ${laserPos.x}% ${laserPos.y}%, transparent 0%, rgba(2,6,23,0.78) 100%)`,
                  }}
                />
              )}
              {laserEnabled && laserPos && (
                <div
                  className="pointer-events-none absolute w-4 h-4 -ml-2 -mt-2 rounded-full bg-red-500 shadow-[0_0_16px_4px_rgba(239,68,68,0.9)] z-50"
                  style={{ left: `${laserPos.x}%`, top: `${laserPos.y}%` }}
                />
              )}
              {remoteLaserPing && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-50">
                  <div className="w-16 h-16 rounded-full border-4 border-red-500 bg-red-500/20 animate-ping" />
                  <div className="absolute w-5 h-5 rounded-full bg-red-500 shadow-[0_0_24px_8px_rgba(239,68,68,0.95)]" />
                </div>
              )}
              {/* Celebration Confetti Burst */}
              {confettiBurstKey > 0 && (
                <div key={confettiBurstKey} className="pointer-events-none absolute inset-0 overflow-hidden z-50">
                  {CONFETTI_PIECES.map((c) => (
                    <span
                      key={c.id}
                      className="vs-confetti-piece"
                      style={{
                        left: `${c.left}%`,
                        width: `${c.size}px`,
                        height: `${Math.round(c.size * 0.55)}px`,
                        backgroundColor: c.color,
                        animationDelay: `${c.delay}s`,
                        animationDuration: `${c.dur}s`,
                      }}
                    />
                  ))}
                </div>
              )}
              {/* Blackout / Whiteout Screen Curtain */}
              {screenCurtain !== 'none' && (
                <button
                  type="button"
                  onClick={() => setScreenCurtain('none')}
                  className={`absolute inset-0 z-50 flex flex-col items-center justify-center gap-2 transition-opacity ${
                    screenCurtain === 'black' ? 'bg-black text-slate-400' : 'bg-white text-slate-500'
                  }`}
                >
                  <span className="text-xs font-semibold opacity-70">
                    {screenCurtain === 'black'
                      ? lang === 'vi'
                        ? 'Màn hình đen tạm nghỉ · Bấm chuột hoặc phím B / ESC để tiếp tục'
                        : 'Blackout Curtain · Click or press B / ESC to resume'
                      : lang === 'vi'
                      ? 'Màn hình trắng tạm nghỉ · Bấm chuột hoặc phím W / ESC để tiếp tục'
                      : 'Whiteout Curtain · Click or press W / ESC to resume'}
                  </span>
                </button>
              )}
              <PresenterDrawingOverlay
                active={drawMode}
                color={drawColor}
                strokes={strokesBySlide[activeSlide.id] || []}
                onAddStroke={(st) =>
                  setStrokesBySlide((prev) => ({
                    ...prev,
                    [activeSlide.id]: [...(prev[activeSlide.id] || []), st],
                  }))
                }
              />
              {spotlightQaId && (() => {
                const q = (payload.qaQuestions || []).find((item) => item.id === spotlightQaId);
                if (!q) return null;
                return (
                  <div className="absolute inset-x-8 bottom-10 z-40 rounded-2xl bg-slate-950/92 border border-orange-500/60 px-6 py-4 text-white shadow-2xl backdrop-blur-sm">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-orange-400">
                        {lang === 'vi' ? `Câu hỏi khán giả · ${q.author}` : `Audience Question · ${q.author}`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSpotlightQaId(null)}
                        className="text-slate-400 hover:text-white text-xs"
                      >
                        ✕
                      </button>
                    </div>
                    <p className="text-lg font-semibold leading-snug">{q.text}</p>
                  </div>
                );
              })()}
            </div>

            {presenterViewMode && (() => {
              const targetTotalSec = countdownTargetMin * 60;
              const remainingSec = targetTotalSec > 0 ? targetTotalSec - presenterSeconds : presenterSeconds;
              const isOvertime = targetTotalSec > 0 && remainingSec < 0;
              const absSec = Math.abs(remainingSec);
              const timerText = `${isOvertime ? '-' : ''}${String(Math.floor(absSec / 60)).padStart(2, '0')}:${String(absSec % 60).padStart(2, '0')}`;
              const progressPct =
                targetTotalSec > 0 ? Math.min(100, Math.round((presenterSeconds / targetTotalSec) * 100)) : 0;

              return (
                <div className="w-full lg:w-[340px] shrink-0 flex flex-col gap-3 bg-slate-900 border border-slate-800 rounded-xl p-4 text-slate-200 max-h-full overflow-y-auto">
                  {/* Presenter Studio Header + Countdown Timer */}
                  <div className="space-y-2 border-b border-slate-800 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-orange-400 flex items-center gap-1.5">
                        <Smartphone className="w-3.5 h-3.5" />
                        <span>Presenter Studio</span>
                      </span>
                      <div className="flex items-center gap-1">
                        <span
                          className={`font-mono tabular-nums text-sm font-extrabold px-2 py-0.5 rounded ${
                            isOvertime
                              ? 'bg-rose-600/30 text-rose-300 animate-pulse'
                              : targetTotalSec > 0 && remainingSec <= 60
                              ? 'bg-amber-600/30 text-amber-300'
                              : 'bg-slate-800 text-white'
                          }`}
                        >
                          {timerText}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTimerRunning((v) => !v)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] hover:bg-slate-700"
                        >
                          {timerRunning ? (lang === 'vi' ? 'Dừng' : 'Pause') : (lang === 'vi' ? 'Chạy' : 'Start')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPresenterSeconds(0)}
                          className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] hover:bg-slate-700"
                        >
                          Reset
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-1 text-[10px]">
                      <span className="text-slate-400">Đếm ngược:</span>
                      <div className="flex items-center gap-1">
                        {[5, 10, 15, 30, 0].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => {
                              setCountdownTargetMin(m);
                              setPresenterSeconds(0);
                            }}
                            className={`px-1.5 py-0.5 rounded font-semibold ${
                              countdownTargetMin === m
                                ? 'bg-orange-600 text-white'
                                : 'bg-slate-800 text-slate-400 hover:text-white'
                            }`}
                          >
                            {m === 0 ? 'Tự do' : `${m}p`}
                          </button>
                        ))}
                      </div>
                    </div>
                    {targetTotalSec > 0 && (
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isOvertime ? 'bg-rose-500' : progressPct > 80 ? 'bg-amber-400' : 'bg-emerald-500'
                          }`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  {/* QR Phone Remote Card */}
                  {showQrRemoteCard && (
                    <div className="rounded-xl bg-slate-950 border border-orange-500/40 p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-orange-300 flex items-center gap-1">
                          <QrCode className="w-3.5 h-3.5" />
                          <span>Điều khiển bằng Điện thoại</span>
                        </span>
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                            remoteConnectedCount > 0
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-slate-800 text-slate-400'
                          }`}
                        >
                          {remoteConnectedCount > 0 ? `${remoteConnectedCount} thiết bị` : `Mã ${remoteRoomCode}`}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        {remoteQrDataUrl ? (
                          <img
                            src={remoteQrDataUrl}
                            alt="QR Remote VinaSlide"
                            className="w-24 h-24 rounded-lg bg-white p-1 shrink-0"
                          />
                        ) : (
                          <div className="w-24 h-24 rounded-lg bg-slate-800 animate-pulse shrink-0" />
                        )}
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-[11px] text-slate-300 leading-snug">
                            Quét mã QR bằng camera điện thoại để chuyển slide, xem ghi chú & bật tia Laser từ xa.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard?.writeText(remoteUrl).catch(() => {});
                              setRemoteLinkCopied(true);
                              window.setTimeout(() => setRemoteLinkCopied(false), 2000);
                            }}
                            className="w-full px-2 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold"
                          >
                            {remoteLinkCopied ? '✓ Đã sao chép link Remote' : 'Sao chép link Remote'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Next Slide Preview */}
                  <div>
                    <div className="text-[11px] font-semibold text-slate-400 mb-1.5">
                      {lang === 'vi' ? 'Slide tiếp theo' : 'Next slide'}
                    </div>
                    {slides[activeIdx + 1] ? (
                      <div
                        className="w-full aspect-video rounded-lg border border-slate-700 p-3 flex flex-col justify-center overflow-hidden"
                        style={{
                          background: slides[activeIdx + 1].bgGradient || slides[activeIdx + 1].bgOverride || theme.bg,
                        }}
                      >
                        <div className="text-xs font-bold line-clamp-2" style={{ color: theme.headingColor }}>
                          {slides[activeIdx + 1].elements.find((e) => e.type === 'heading')?.content || slides[activeIdx + 1].title}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-lg border border-dashed border-slate-700 text-center text-xs text-slate-500">
                        {lang === 'vi' ? 'Đây là slide cuối cùng' : 'End of presentation'}
                      </div>
                    )}
                  </div>

                  {/* Live Editable Speaker Notes */}
                  <div className="flex-1 flex flex-col min-h-[110px]">
                    <div className="text-[11px] font-semibold text-slate-400 mb-1 flex items-center justify-between">
                      <span>{t(lang, 'pptSpeakerNotes')}</span>
                      <span className="text-[10px] text-slate-500">Đồng bộ về điện thoại</span>
                    </div>
                    <textarea
                      value={activeSlide.speakerNotes || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        onChange({
                          ...payload,
                          slides: slides.map((s) =>
                            s.id === activeSlide.id ? { ...s, speakerNotes: val } : s
                          ),
                        });
                      }}
                      placeholder={
                        lang === 'vi'
                          ? 'Gõ ghi chú lời nói cho trang này (tự hiện trên Remote điện thoại)...'
                          : 'Type speaker notes here...'
                      }
                      className="flex-1 w-full p-2.5 rounded-lg bg-slate-950 border border-slate-800 text-xs leading-relaxed text-slate-100 min-h-[100px] resize-none focus:outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              );
            })()}
          </div>

          {!presenterViewMode && showPresenterNotes && activeSlide.speakerNotes && (
            <div className="mt-3 max-w-[960px] w-full p-3 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200">
              <span className="font-semibold text-orange-400 mr-2">{t(lang, 'pptSpeakerNotes')}:</span>
              {activeSlide.speakerNotes}
            </div>
          )}

          {/* Quick Slide Jump Filmstrip (Press G) */}
          {showSlideJumpBar && (
            <div className="mt-2.5 max-w-[1160px] w-full flex items-center gap-2 overflow-x-auto no-scrollbar bg-slate-900/95 border border-slate-700 rounded-xl p-2">
              {slides.map((sl, sIdx) => (
                <button
                  key={sl.id}
                  type="button"
                  onClick={() => {
                    setRevealStep(0);
                    onChange({ ...payload, activeSlideIndex: sIdx });
                    setShowSlideJumpBar(false);
                  }}
                  className={`shrink-0 w-32 rounded-lg border p-2 text-left transition-all ${
                    sIdx === activeIdx
                      ? 'border-orange-500 bg-orange-600/20 text-white'
                      : 'border-slate-700 bg-slate-950 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <div className="text-[10px] font-mono font-bold text-orange-400">#{sIdx + 1}</div>
                  <div className="text-[11px] font-semibold truncate">{sl.title || `Slide ${sIdx + 1}`}</div>
                </button>
              ))}
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 bg-slate-900/95 border border-slate-700 px-3.5 py-2 rounded-xl text-white text-xs">
            <button
              type="button"
              onClick={retreatPresentation}
              disabled={activeIdx === 0}
              className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowSlideJumpBar((v) => !v)}
              className={`font-mono tabular-nums px-2 py-1 rounded ${
                showSlideJumpBar ? 'bg-orange-600 text-white' : 'hover:bg-slate-800'
              }`}
              title="Mở danh sách nhảy nhanh Slide (Phím G)"
            >
              {activeIdx + 1} / {slides.length}
              {maxAnimationStepOnActive > 0 ? ` · #${revealStep}/${maxAnimationStepOnActive}` : ''}
            </button>
            <button
              type="button"
              onClick={advancePresentation}
              disabled={activeIdx === slides.length - 1 && revealStep >= maxAnimationStepOnActive}
              className="p-1.5 rounded hover:bg-slate-800 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <div className="h-4 w-px bg-slate-700 mx-0.5" />
            <button
              type="button"
              onClick={() => setPresenterViewMode((v) => !v)}
              className={`px-2 py-1 rounded font-semibold whitespace-nowrap ${presenterViewMode ? 'bg-orange-600 text-white' : 'hover:bg-slate-800'}`}
            >
              Studio
            </button>
            <button
              type="button"
              onClick={() => {
                setPresenterViewMode(true);
                setShowQrRemoteCard((v) => !v);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold whitespace-nowrap ${
                showQrRemoteCard && presenterViewMode ? 'bg-emerald-600 text-white' : 'hover:bg-slate-800'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>{remoteConnectedCount > 0 ? `QR (${remoteConnectedCount})` : 'QR'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLaserEnabled((v) => !v);
                if (!laserEnabled) setDrawMode(false);
              }}
              className={`px-2 py-1 rounded font-semibold whitespace-nowrap ${laserEnabled ? 'bg-red-600 text-white' : 'hover:bg-slate-800'}`}
            >
              {lang === 'vi' ? 'Laser' : 'Laser'}
            </button>
            <button
              type="button"
              onClick={() => setSpotlightMode((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold whitespace-nowrap ${
                spotlightMode ? 'bg-amber-500 text-slate-950' : 'hover:bg-slate-800'
              }`}
              title="Đèn rọi tiêu điểm theo chuột (Phím S)"
            >
              <SunMedium className="w-3.5 h-3.5" />
              <span>Spotlight</span>
            </button>
            <button
              type="button"
              onClick={() => setScreenCurtain((c) => (c === 'black' ? 'none' : 'black'))}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold whitespace-nowrap ${
                screenCurtain === 'black' ? 'bg-slate-700 text-white ring-1 ring-white/50' : 'hover:bg-slate-800'
              }`}
              title="Che màn hình đen (Phím B) / Màn trắng (Phím W)"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Màn đen' : 'Black'}</span>
            </button>
            <button
              type="button"
              onClick={() => setConfettiBurstKey((k) => k + 1)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded hover:bg-pink-600/80 text-pink-300 hover:text-white font-semibold whitespace-nowrap"
              title="Bắn pháo giấy chúc mừng (Phím C)"
            >
              <PartyPopper className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Pháo giấy' : 'Confetti'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if ((payload.autoAdvanceSec || 0) === 0) {
                  onChange({ ...payload, autoAdvanceSec: 5 });
                  setAutoPlayPaused(false);
                } else {
                  setAutoPlayPaused((p) => !p);
                }
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded font-semibold whitespace-nowrap ${
                (payload.autoAdvanceSec || 0) > 0 && !autoPlayPaused
                  ? 'bg-emerald-600 text-white'
                  : 'hover:bg-slate-800'
              }`}
              title="Chế độ Tự động chạy Kiosk"
            >
              <Timer className="w-3.5 h-3.5" />
              <span>
                {(payload.autoAdvanceSec || 0) > 0
                  ? autoPlayPaused
                    ? `${payload.autoAdvanceSec}s (Tạm dừng)`
                    : `Auto ${payload.autoAdvanceSec}s`
                  : 'Auto'}
              </span>
            </button>
            <PresenterDrawingControls
              lang={lang}
              drawMode={drawMode}
              drawColor={drawColor}
              strokeCount={(strokesBySlide[activeSlide.id] || []).length}
              onToggleDraw={() => {
                setDrawMode((v) => !v);
                if (!drawMode) setLaserEnabled(false);
              }}
              onChangeColor={setDrawColor}
              onUndoStroke={() =>
                setStrokesBySlide((prev) => ({
                  ...prev,
                  [activeSlide.id]: (prev[activeSlide.id] || []).slice(0, -1),
                }))
              }
              onClearStrokes={() =>
                setStrokesBySlide((prev) => ({
                  ...prev,
                  [activeSlide.id]: [],
                }))
              }
            />
            <button
              type="button"
              onClick={() => {
                setDrawMode(true);
                setLaserEnabled(false);
                setDrawColor('rgba(250, 204, 21, 0.45)');
              }}
              className={`px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                drawMode && drawColor.startsWith('rgba(')
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300'
              }`}
              title={lang === 'vi' ? 'Bút Highlight bán trong suốt' : 'Highlighter Pen'}
            >
              Highlight
            </button>
            <button
              type="button"
              onClick={() => void handleToggleLiveDeckRecord()}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold whitespace-nowrap ${
                recordingLiveDeck
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'bg-slate-800 hover:bg-rose-700 text-rose-300 hover:text-white'
              }`}
              title={lang === 'vi' ? 'Quay Video thuyết trình (.webm) kèm bút vẽ & giọng nói' : 'Record Presentation (.webm)'}
            >
              <Video className="w-3.5 h-3.5" />
              <span>
                {recordingLiveDeck
                  ? `REC ${String(Math.floor(liveRecSeconds / 60)).padStart(2, '0')}:${String(liveRecSeconds % 60).padStart(2, '0')}`
                  : lang === 'vi'
                  ? 'Quay .webm'
                  : 'Rec .webm'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowQaModal(true)}
              className="px-2 py-1 rounded bg-slate-800 hover:bg-orange-600 font-semibold whitespace-nowrap"
            >
              Q&A ({(payload.qaQuestions || []).length})
            </button>
            <button
              type="button"
              onClick={() => setShowPresenterNotes((v) => !v)}
              className="px-2 py-1 rounded hover:bg-slate-800 whitespace-nowrap"
            >
              {showPresenterNotes ? <Minimize2 className="w-3.5 h-3.5 inline mr-1" /> : <Maximize2 className="w-3.5 h-3.5 inline mr-1" />}
              {t(lang, 'pptSpeakerNotes')}
            </button>
            <button
              type="button"
              onClick={() => setPresenting(false)}
              className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 font-medium whitespace-nowrap"
            >
              ESC · {t(lang, 'close')}
            </button>
          </div>
        </div>
      )}

      {/* Slide Master & Brand Kit Modal */}
      {showMasterModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'vi' ? 'Slide Master & Bộ nhận diện Thương hiệu' : 'Slide Master & Brand Kit'}
                </h3>
                <p className="text-xs text-slate-500">
                  {lang === 'vi' ? 'Áp dụng đồng bộ lên toàn bộ slide trong bài thuyết trình' : 'Sync branding across every slide in this deck'}
                </p>
              </div>
              <button type="button" onClick={() => setShowMasterModal(false)} className="p-1 text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{lang === 'vi' ? 'Tên thương hiệu / Công ty (Góc phải trên)' : 'Brand Name'}</span>
                <input
                  type="text"
                  value={payload.master?.brandName || ''}
                  onChange={(e) => onChange({ ...payload, master: { ...(payload.master || {}), brandName: e.target.value } })}
                  placeholder="VD: VINAOFFICE CORP"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-slate-600 dark:text-slate-300">{lang === 'vi' ? 'Chân trang cố định (Footer)' : 'Slide Footer'}</span>
                <input
                  type="text"
                  value={payload.master?.footerText || ''}
                  onChange={(e) => onChange({ ...payload, master: { ...(payload.master || {}), footerText: e.target.value } })}
                  placeholder="VD: Tài liệu lưu hành nội bộ © 2026"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{lang === 'vi' ? 'Màu nhấn thương hiệu' : 'Brand Accent'}</span>
                  <input
                    type="color"
                    value={payload.master?.accentColor || theme.accent}
                    onChange={(e) => onChange({ ...payload, master: { ...(payload.master || {}), accentColor: e.target.value } })}
                    className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-slate-600 dark:text-slate-300">{lang === 'vi' ? 'Phông chữ toàn bộ Slide' : 'Global Font'}</span>
                  <select
                    value={payload.master?.fontFamily || ''}
                    onChange={(e) => onChange({ ...payload, master: { ...(payload.master || {}), fontFamily: e.target.value || undefined } })}
                    className="w-full h-9 px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  >
                    <option value="">Mặc định giao diện</option>
                    <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta Sans</option>
                    <option value="'Be Vietnam Pro', sans-serif">Be Vietnam Pro</option>
                    <option value="'Times New Roman', serif">Times New Roman</option>
                    <option value="'Merriweather', serif">Merriweather</option>
                  </select>
                </label>
              </div>
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={payload.master?.showSlideNumbers ?? true}
                  onChange={(e) => onChange({ ...payload, master: { ...(payload.master || {}), showSlideNumbers: e.target.checked } })}
                  className="rounded border-slate-300 text-orange-600"
                />
                <span>{lang === 'vi' ? 'Hiển thị số thứ tự trang ở góc phải dưới' : 'Show slide numbers in bottom-right'}</span>
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
              <button
                type="button"
                onClick={() => setShowMasterModal(false)}
                className="px-4 py-2 rounded-lg bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
              >
                {lang === 'vi' ? 'Xong' : 'Done'}
              </button>
            </div>
          </div>
        </div>
      )}
      {backstageTab && (
        <OfficeBackstageModal
          docType="ppt"
          title={title}
          lang={lang}
          initialTab={backstageTab}
          allDocs={allDocs}
          printHtml={buildSlidesInnerHtml()}
          onNewBlank={(type) => onCreateDoc?.(type)}
          onOpenDoc={(id) => onOpenDoc?.(id)}
          onSaveNow={() => onSaveNow?.()}
          onSaveAs={(newTitle, folder) => onSaveAs?.(newTitle, folder)}
          onExportFormat={(fmt) => {
            if (fmt === 'html') exportPresentationHtml();
            if (fmt === 'pptx') void exportPresentationPptx();
          }}
          onClose={() => setBackstageTab(null)}
        />
      )}

      {showGridView && (
        <SlideGridViewModal
          lang={lang}
          slides={slides}
          activeIdx={activeIdx}
          themeBg={theme.bg}
          themeAccent={payload.master?.accentColor || theme.accent}
          onSelectSlide={(idx) => onChange({ ...payload, activeSlideIndex: idx })}
          onMoveSlide={(fromIdx, toIdx) => {
            if (toIdx < 0 || toIdx >= slides.length) return;
            const next = [...slides];
            const [moved] = next.splice(fromIdx, 1);
            next.splice(toIdx, 0, moved);
            commitChange({ ...payload, slides: next, activeSlideIndex: toIdx });
          }}
          onToggleSkip={(idx) => {
            updateSlide(idx, (s) => ({ ...s, skipped: !s.skipped }));
          }}
          onDuplicateSlide={(idx) => {
            const src = slides[idx];
            if (!src) return;
            const clone: SlideItem = {
              ...src,
              id: `sl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              title: `${src.title} (Copy)`,
              elements: src.elements.map((el) => ({
                ...el,
                id: `el_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              })),
            };
            const next = [...slides];
            next.splice(idx + 1, 0, clone);
            commitChange({ ...payload, slides: next, activeSlideIndex: idx + 1 });
          }}
          onDeleteSlide={(idx) => {
            if (slides.length <= 1) return;
            const next = slides.filter((_, i) => i !== idx);
            commitChange({
              ...payload,
              slides: next,
              activeSlideIndex: Math.max(0, Math.min(activeIdx, next.length - 1)),
            });
          }}
          onClose={() => setShowGridView(false)}
        />
      )}

      {showQaModal && (
        <AudienceQaModal
          lang={lang}
          deckTitle={title}
          questions={payload.qaQuestions || []}
          spotlightQuestionId={spotlightQaId}
          onAddQuestion={(author, text) => {
            const newQ = {
              id: `qa_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              author,
              text,
              votes: 1,
              answered: false,
              createdAt: Date.now(),
            };
            onChange({ ...payload, qaQuestions: [newQ, ...(payload.qaQuestions || [])] });
          }}
          onUpvote={(id) => {
            onChange({
              ...payload,
              qaQuestions: (payload.qaQuestions || []).map((q) => (q.id === id ? { ...q, votes: q.votes + 1 } : q)),
            });
          }}
          onToggleSpotlight={(id) => setSpotlightQaId(id)}
          onToggleAnswered={(id) => {
            onChange({
              ...payload,
              qaQuestions: (payload.qaQuestions || []).map((q) => (q.id === id ? { ...q, answered: !q.answered } : q)),
            });
          }}
          onClose={() => setShowQaModal(false)}
        />
      )}

      {showLinkedChartModal && (
        <InsertLinkedSheetChartModal
          lang={lang}
          allDocs={allDocs}
          onInsertChart={(chartData: SlideLinkedChartData) => {
            const id = `el_chart_${Date.now()}`;
            updateSlide(activeIdx, (s) => ({
              ...s,
              elements: [
                ...s.elements,
                {
                  id,
                  type: 'chart',
                  x: 12,
                  y: 22,
                  w: 76,
                  h: 58,
                  content: chartData.sourceDocTitle,
                  linkedChart: chartData,
                },
              ],
            }));
            setSelectedElId(id);
          }}
          onClose={() => setShowLinkedChartModal(false)}
        />
      )}

      {showLayersPanel && activeSlide && (
        <div className="fixed right-3 top-28 bottom-6 z-40 shadow-2xl rounded-2xl overflow-hidden flex">
          <SlideLayersPanel
            lang={lang}
            slide={activeSlide}
            selectedElId={selectedElId}
            onSelect={(id) => setSelectedElId(id)}
            onMoveOrder={(id, delta) => {
              updateSlide(activeIdx, (s) => {
                const idx = s.elements.findIndex((e) => e.id === id);
                const target = idx + delta;
                if (idx < 0 || target < 0 || target >= s.elements.length) return s;
                const copy = [...s.elements];
                const [moved] = copy.splice(idx, 1);
                copy.splice(target, 0, moved);
                return { ...s, elements: copy };
              });
            }}
            onDuplicate={(el) => {
              const dupId = `el_dup_${Date.now()}`;
              updateSlide(activeIdx, (s) => ({
                ...s,
                elements: [
                  ...s.elements,
                  {
                    ...el,
                    id: dupId,
                    x: Math.min(88, el.x + 3),
                    y: Math.min(86, el.y + 3),
                  },
                ],
              }));
              setSelectedElId(dupId);
            }}
            onDelete={(id) => {
              updateSlide(activeIdx, (s) => ({
                ...s,
                elements: s.elements.filter((e) => e.id !== id),
              }));
              if (selectedElId === id) setSelectedElId(null);
            }}
            onClose={() => setShowLayersPanel(false)}
          />
        </div>
      )}

      {showHandoutModal && (
        <SlideHandoutModal
          lang={lang}
          title={title}
          payload={payload}
          onExportWord={
            onCreateWordDoc
              ? () => {
                  const wordPayload = convertSlidesToWordPayload(title, payload);
                  onCreateWordDoc(`${title} (Báo cáo VinaDoc)`, wordPayload);
                }
              : undefined
          }
          onClose={() => setShowHandoutModal(false)}
        />
      )}
      {showAutoLayoutModal && (
        <SlideAutoLayoutModal
          lang={lang}
          wordDocs={(allDocs || []).filter((d) => d.type === 'word')}
          onApplyLayoutSlide={(designedSlide, mode) => {
            if (mode === 'replace') {
              const nextSlides = payload.slides.map((s, i) => (i === activeIdx ? designedSlide : s));
              onChange({ ...payload, slides: nextSlides });
            } else {
              const nextSlides = [...payload.slides, designedSlide];
              onChange({ ...payload, slides: nextSlides, activeSlideIndex: nextSlides.length - 1 });
            }
          }}
          onClose={() => setShowAutoLayoutModal(false)}
        />
      )}

      {showSmartArtModal && (
        <VinaSlideSmartArtModal
          lang={lang}
          onClose={() => setShowSmartArtModal(false)}
          onInsertElements={(newEls, diagramTitle) => {
            updateSlide(activeIdx, (s) => ({
              ...s,
              title: s.title || diagramTitle,
              elements: [...s.elements, ...newEls],
            }));
          }}
        />
      )}

      {showPresenterStudio && (
        <PresenterStudioOverlay
          lang={lang}
          deckTitle={title}
          slides={payload.slides}
          initialSlideIndex={activeIdx}
          themeBgClass={payload.theme === 'midnight' ? 'bg-slate-900' : 'bg-white'}
          themeTextClass={payload.theme === 'midnight' ? 'text-white' : 'text-slate-900'}
          onUpdateSpeakerNotes={(slideIdx, notes) => {
            updateSlide(slideIdx, (s) => ({ ...s, speakerNotes: notes }));
          }}
          onClose={() => setShowPresenterStudio(false)}
        />
      )}

      {showStudioExtraModal && (
        <VinaSlideStudioExtraModal
          lang={lang}
          deckTitle={title}
          payload={payload}
          activeSlideIndex={activeIdx}
          onUpdatePayload={(next) => onChange(next)}
          onInsertSlideOrElements={(elements, diagramTitle, asNewSlide) => {
            if (asNewSlide) {
              const newSlide: SlideItem = {
                id: `sl_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                title: diagramTitle,
                layout: 'blank',
                speakerNotes: '',
                elements,
              };
              const nextSlides = [...payload.slides, newSlide];
              onChange({ ...payload, slides: nextSlides, activeSlideIndex: nextSlides.length - 1 });
            } else {
              updateSlide(activeIdx, (s) => ({
                ...s,
                title: s.title || diagramTitle,
                elements: [...s.elements, ...elements],
              }));
            }
          }}
          onClose={() => setShowStudioExtraModal(false)}
        />
      )}

      {showSlideApexModal && (
        <VinaSlideApexModal
          open={showSlideApexModal}
          title={title}
          payload={payload}
          lang={lang}
          allDocs={allDocs}
          onClose={() => setShowSlideApexModal(false)}
          onChange={(next) => onChange(next)}
          onCreateWordDoc={onCreateWordDoc}
        />
      )}

      {ultimateStudioTab && (
        <VinaSlideUltimateStudioModal
          lang={lang}
          deckTitle={title}
          payload={payload}
          activeSlideIndex={activeIdx}
          initialTab={ultimateStudioTab}
          onUpdatePayload={(next) => onChange(next)}
          onStartPresentation={(fromIndex) => {
            if (typeof fromIndex === 'number' && fromIndex >= 0 && fromIndex < slides.length) {
              onChange({ ...payload, activeSlideIndex: fromIndex });
            }
            setPresenting(true);
          }}
          onClose={() => setUltimateStudioTab(null)}
        />
      )}

      {effectsStudioTab && (
        <VinaSlideEffectsStudioModal
          lang={lang}
          initialTab={effectsStudioTab}
          payload={payload}
          activeSlideIndex={activeIdx}
          themeAccent={payload.master?.accentColor || theme.accent}
          isDarkTheme={isDarkSlide}
          onInsertElement={(el) => {
            updateSlide(activeIdx, (s) => ({
              ...s,
              elements: [...s.elements, el],
            }));
            setSelectedElId(el.id);
          }}
          onInsertBlueprintSlide={(slide, mode) => {
            if (mode === 'replace') {
              const nextSlides = slides.map((s, i) => (i === activeIdx ? slide : s));
              commitChange({ ...payload, slides: nextSlides });
            } else {
              const nextSlides = [...slides];
              nextSlides.splice(activeIdx + 1, 0, slide);
              commitChange({ ...payload, slides: nextSlides, activeSlideIndex: activeIdx + 1 });
            }
            setSelectedElId(null);
            triggerStagePreview();
          }}
          onUpdatePayload={(next) => commitChange(next)}
          onPreviewStage={triggerStagePreview}
          onClose={() => setEffectsStudioTab(null)}
        />
      )}

      {diagramsDualTab && (
        <VinaSlideDiagramsAndDualViewModal
          open={Boolean(diagramsDualTab)}
          initialTab={diagramsDualTab}
          lang={lang}
          deckTitle={title}
          payload={payload}
          activeSlideIndex={activeIdx}
          themeAccent={payload.master?.accentColor || theme.accent}
          isDarkTheme={isDarkSlide}
          onInsertElement={(el) => {
            updateSlide(activeIdx, (s) => ({
              ...s,
              elements: [...s.elements, el],
            }));
            setSelectedElId(el.id);
            triggerStagePreview();
          }}
          onInsertSlide={(newSlide) => {
            const nextSlides = [...slides];
            nextSlides.splice(activeIdx + 1, 0, newSlide);
            commitChange({ ...payload, slides: nextSlides, activeSlideIndex: activeIdx + 1 });
            setSelectedElId(null);
            triggerStagePreview();
          }}
          onUpdatePayload={(next) => commitChange(next)}
          onClose={() => setDiagramsDualTab(null)}
        />
      )}
    </div>
  );
};
