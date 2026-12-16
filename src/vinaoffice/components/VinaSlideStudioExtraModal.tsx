import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  GitBranch,
  LayoutTemplate,
  MessageCircleQuestion,
  Palette,
  Plus,
  QrCode,
  Radio,
  Sparkles,
  Square,
  ThumbsUp,
  Trash2,
  Video,
  VideoOff,
  X,
} from 'lucide-react';
import type {
  AppLanguage,
  PptPayload,
  SlideElement,
  SlideItem,
  SlideMasterConfig,
  SlideThemeId,
} from '../types';

export interface LivePollOption {
  id: string;
  label: string;
  votes: number;
}

export interface LivePollState {
  id: string;
  question: string;
  options: LivePollOption[];
  closed: boolean;
  totalVotes: number;
}

export interface LiveQaItem {
  id: string;
  author: string;
  text: string;
  votes: number;
  createdAt: number;
}

interface VinaSlideStudioExtraModalProps {
  lang: AppLanguage;
  deckTitle: string;
  payload: PptPayload;
  activeSlideIndex: number;
  onUpdatePayload: (next: PptPayload) => void;
  onInsertSlideOrElements: (elements: SlideElement[], title: string, asNewSlide: boolean) => void;
  onClose: () => void;
}

type StudioTab = 'poll' | 'designer' | 'brand_diagram' | 'recorder';

function uid(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function buildSmartDesignerVariants(slide: SlideItem, accentColor: string): Array<{
  id: string;
  name: string;
  subtitle: string;
  elements: SlideElement[];
  bgOverride?: string;
}> {
  const headingEl = slide.elements.find((e) => e.type === 'heading');
  const titleText = (headingEl?.content || slide.title || 'Tiêu đề trình bày nổi bật').trim();
  const bodyLines = slide.elements
    .filter((e) => e.id !== headingEl?.id && (e.type === 'text' || e.type === 'bullets' || e.type === 'kpi'))
    .flatMap((e) =>
      `${e.content || ''}${e.subContent ? `\n${e.subContent}` : ''}`
        .split('\n')
        .map((ln) => ln.replace(/^[•\-*]\s*/, '').trim())
        .filter(Boolean)
    );
  const points =
    bodyLines.length > 0
      ? bodyLines.slice(0, 6)
      : [
          'Mục tiêu trọng tâm và chỉ số tăng trưởng quý này',
          'Giải pháp tối ưu vận hành & tự động hóa quy trình',
          'Lộ trình triển khai thực tế kèm mốc kiểm soát rõ ràng',
          'Kỳ vọng kết quả và nguồn lực phối hợp liên phòng ban',
        ];

  const half = Math.ceil(points.length / 2);
  const leftPoints = points.slice(0, half);
  const rightPoints = points.slice(half).length > 0 ? points.slice(half) : points.slice(0, 2);

  // Variant 1: Executive Minimalist
  const v1: SlideElement[] = [
    {
      id: uid('sd_bar'),
      type: 'shape',
      x: 6,
      y: 12,
      w: 1.2,
      h: 16,
      content: '',
      bg: accentColor,
      borderRadius: 4,
      shapeKind: 'rect',
    },
    {
      id: uid('sd_h1'),
      type: 'heading',
      x: 9,
      y: 10,
      w: 84,
      h: 18,
      content: titleText,
      fontSize: 34,
      bold: true,
      color: '#0f172a',
      align: 'left',
    },
    {
      id: uid('sd_b1'),
      type: 'bullets',
      x: 9,
      y: 34,
      w: 82,
      h: 54,
      content: points.map((p) => `• ${p}`).join('\n'),
      fontSize: 18,
      color: '#334155',
      align: 'left',
    },
  ];

  // Variant 2: Two-Column Contrast Accent
  const v2: SlideElement[] = [
    {
      id: uid('sd_leftbg'),
      type: 'shape',
      x: 0,
      y: 0,
      w: 36,
      h: 100,
      content: '',
      bg: accentColor,
      shapeKind: 'rect',
    },
    {
      id: uid('sd_h2'),
      type: 'heading',
      x: 4,
      y: 22,
      w: 28,
      h: 44,
      content: titleText,
      fontSize: 28,
      bold: true,
      color: '#ffffff',
      align: 'left',
    },
    {
      id: uid('sd_c1'),
      type: 'shape',
      x: 41,
      y: 14,
      w: 53,
      h: 34,
      content: leftPoints.map((p) => `• ${p}`).join('\n'),
      fontSize: 15,
      color: '#0f172a',
      bg: '#f8fafc',
      borderRadius: 14,
      shapeKind: 'rounded',
    },
    {
      id: uid('sd_c2'),
      type: 'shape',
      x: 41,
      y: 54,
      w: 53,
      h: 34,
      content: rightPoints.map((p) => `• ${p}`).join('\n'),
      fontSize: 15,
      color: '#0f172a',
      bg: '#eff6ff',
      borderRadius: 14,
      shapeKind: 'rounded',
    },
  ];

  // Variant 3: KPI Visual Cards
  const kpiCards: SlideElement[] = [0, 1, 2].map((idx) => ({
    id: uid(`sd_kpi_${idx}`),
    type: 'kpi',
    x: 6 + idx * 30,
    y: 34,
    w: 27,
    h: 48,
    content: `0${idx + 1}`,
    subContent: points[idx] || `Trụ cột chiến lược ${idx + 1}`,
    fontSize: 32,
    bold: true,
    color: '#ffffff',
    bg: idx === 0 ? accentColor : idx === 1 ? '#0f172a' : '#059669',
    borderRadius: 16,
    align: 'center',
  }));

  const v3: SlideElement[] = [
    {
      id: uid('sd_h3'),
      type: 'heading',
      x: 6,
      y: 10,
      w: 88,
      h: 16,
      content: titleText,
      fontSize: 30,
      bold: true,
      color: '#0f172a',
      align: 'center',
    },
    ...kpiCards,
  ];

  return [
    {
      id: 'exec_minimal',
      name: 'Executive Tối giản',
      subtitle: 'Thanh nhấn dọc + phân cấp chữ rõ ràng cho họp lãnh đạo',
      elements: v1,
      bgOverride: '#ffffff',
    },
    {
      id: 'split_contrast',
      name: 'Chia 2 cột Điểm nhấn',
      subtitle: 'Mảng màu thương hiệu bên trái + 2 khối nội dung đối xứng',
      elements: v2,
      bgOverride: '#ffffff',
    },
    {
      id: 'kpi_cards',
      name: 'Thẻ KPI Trực quan',
      subtitle: '3 thẻ cột trụ nổi bật dễ theo dõi từ xa trong hội trường',
      elements: v3,
      bgOverride: '#f8fafc',
    },
  ];
}

function buildSmartDiagram(
  kind: 'process' | 'swot' | 'timeline' | 'compare',
  accentColor: string
): { title: string; elements: SlideElement[] } {
  if (kind === 'process') {
    const steps = [
      { n: 'Bước 1', t: 'Khảo sát & Thu thập' },
      { n: 'Bước 2', t: 'Phân tích & Đề xuất' },
      { n: 'Bước 3', t: 'Triển khai thực tế' },
      { n: 'Bước 4', t: 'Đo lường & Tối ưu' },
    ];
    return {
      title: 'Quy trình triển khai 4 bước',
      elements: [
        {
          id: uid('dg_h'),
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 13,
          content: 'Quy trình triển khai 4 bước',
          fontSize: 28,
          bold: true,
          color: '#0f172a',
        },
        ...steps.map((st, idx): SlideElement => ({
          id: uid(`dg_p_${idx}`),
          type: 'kpi',
          x: 5 + idx * 23,
          y: 32,
          w: 21,
          h: 46,
          content: st.n,
          subContent: st.t,
          fontSize: 22,
          bold: true,
          color: '#ffffff',
          bg: idx % 2 === 0 ? accentColor : '#1e293b',
          borderRadius: 14,
          align: 'center',
        })),
      ],
    };
  }

  if (kind === 'swot') {
    const quads = [
      { x: 6, y: 24, bg: '#059669', title: 'S · Điểm mạnh', desc: 'Lợi thế nội tại, đội ngũ & công nghệ chủ lực' },
      { x: 51, y: 24, bg: '#d97706', title: 'W · Điểm yếu', desc: 'Điểm nghẽn nguồn lực cần khắc phục ngay' },
      { x: 6, y: 59, bg: '#2563eb', title: 'O · Cơ hội', desc: 'Xu hướng thị trường & phân khúc mở rộng mới' },
      { x: 51, y: 59, bg: '#e11d48', title: 'T · Thách thức', desc: 'Rủi ro cạnh tranh & biến động chi phí' },
    ];
    return {
      title: 'Phân tích Ma trận SWOT',
      elements: [
        {
          id: uid('dg_h'),
          type: 'heading',
          x: 6,
          y: 6,
          w: 88,
          h: 13,
          content: 'Phân tích Ma trận SWOT',
          fontSize: 28,
          bold: true,
          color: '#0f172a',
        },
        ...quads.map((q, idx): SlideElement => ({
          id: uid(`dg_sw_${idx}`),
          type: 'kpi',
          x: q.x,
          y: q.y,
          w: 43,
          h: 31,
          content: q.title,
          subContent: q.desc,
          fontSize: 20,
          bold: true,
          color: '#ffffff',
          bg: q.bg,
          borderRadius: 14,
          align: 'left',
        })),
      ],
    };
  }

  if (kind === 'timeline') {
    const milestones = [
      { q: 'Quý 1', d: 'Khởi động & Chuẩn hóa' },
      { q: 'Quý 2', d: 'Tăng tốc & Mở rộng' },
      { q: 'Quý 3', d: 'Tối ưu doanh thu' },
      { q: 'Quý 4', d: 'Tổng kết & Nhân rộng' },
    ];
    return {
      title: 'Lộ trình triển khai 4 quý',
      elements: [
        {
          id: uid('dg_h'),
          type: 'heading',
          x: 6,
          y: 8,
          w: 88,
          h: 13,
          content: 'Lộ trình triển khai 4 quý',
          fontSize: 28,
          bold: true,
          color: '#0f172a',
        },
        {
          id: uid('dg_line'),
          type: 'shape',
          x: 8,
          y: 49,
          w: 84,
          h: 2,
          content: '',
          bg: accentColor,
          shapeKind: 'rect',
        },
        ...milestones.map((m, idx): SlideElement => ({
          id: uid(`dg_tl_${idx}`),
          type: 'kpi',
          x: 6 + idx * 22.5,
          y: idx % 2 === 0 ? 24 : 56,
          w: 20.5,
          h: 22,
          content: m.q,
          subContent: m.d,
          fontSize: 18,
          bold: true,
          color: '#ffffff',
          bg: idx % 2 === 0 ? accentColor : '#0f172a',
          borderRadius: 12,
          align: 'center',
        })),
      ],
    };
  }

  return {
    title: 'So sánh 2 phương án triển khai',
    elements: [
      {
        id: uid('dg_h'),
        type: 'heading',
        x: 6,
        y: 8,
        w: 88,
        h: 13,
        content: 'So sánh 2 phương án triển khai',
        fontSize: 28,
        bold: true,
        color: '#0f172a',
      },
      {
        id: uid('dg_cmp_a'),
        type: 'shape',
        x: 6,
        y: 26,
        w: 42,
        h: 62,
        content: 'PHƯƠNG ÁN A · Tiêu chuẩn\n\n• Chi phí đầu tư ban đầu thấp\n• Thời gian triển khai 2 tuần\n• Phù hợp đội nhóm vừa & nhỏ',
        fontSize: 16,
        color: '#0f172a',
        bg: '#f1f5f9',
        borderRadius: 16,
        shapeKind: 'rounded',
      },
      {
        id: uid('dg_cmp_b'),
        type: 'shape',
        x: 52,
        y: 26,
        w: 42,
        h: 62,
        content: 'PHƯƠNG ÁN B · Đề xuất tối ưu\n\n• Tự động hóa toàn trình AI\n• Hiệu suất tăng +45% sau 1 tháng\n• Dễ mở rộng toàn doanh nghiệp',
        fontSize: 16,
        color: '#ffffff',
        bg: accentColor,
        borderRadius: 16,
        shapeKind: 'rounded',
      },
    ],
  };
}

export const VinaSlideStudioExtraModal: React.FC<VinaSlideStudioExtraModalProps> = ({
  lang,
  deckTitle,
  payload,
  activeSlideIndex,
  onUpdatePayload,
  onInsertSlideOrElements,
  onClose,
}) => {
  const isVi = lang === 'vi';
  const [tab, setTab] = useState<StudioTab>('poll');
  const [toast, setToast] = useState('');

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((c) => (c === msg ? '' : c)), 3200);
  };

  // ---- TAB 1: LIVE POLL & Q&A QR ----
  const [roomId] = useState(() => `poll_${Math.random().toString(36).slice(2, 8).toUpperCase()}`);
  const [pollQuestion, setPollQuestion] = useState('Bạn đánh giá phần trình bày hôm nay thế nào?');
  const [pollOptionsDraft, setPollOptionsDraft] = useState<string[]>([
    'Rất rõ ràng & thực tế',
    'Cần thêm ví dụ minh họa',
    'Muốn trao đổi sâu hơn ở phần Q&A',
  ]);
  const [livePoll, setLivePoll] = useState<LivePollState | null>(null);
  const [liveQa, setLiveQa] = useState<LiveQaItem[]>([]);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  const audienceUrl = useMemo(() => {
    const url = new URL(window.location.href);
    url.search = '';
    url.searchParams.set('section', 'slide_poll');
    url.searchParams.set('room', roomId);
    return url.toString();
  }, [roomId]);

  useEffect(() => {
    QRCode.toDataURL(audienceUrl, { width: 200, margin: 1 })
      .then((url) => setQrDataUrl(url))
      .catch(() => {});
  }, [audienceUrl]);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
    wsRef.current = ws;
    ws.onopen = () => {
      setWsConnected(true);
      ws.send(
        JSON.stringify({
          type: 'room:join',
          docId: `slidepoll:${roomId}`,
          clientId: `host_${Math.random().toString(36).slice(2, 7)}`,
          userId: 'presenter',
          name: 'Diễn giả VinaSlide',
          color: '#2563EB',
        })
      );
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'slide:poll_sync') {
          setLivePoll(msg.poll || null);
          if (Array.isArray(msg.qa)) setLiveQa(msg.qa);
        }
      } catch {
        // ignore
      }
    };
    ws.onclose = () => setWsConnected(false);
    return () => {
      wsRef.current = null;
      try {
        ws.close();
      } catch {
        // ignore
      }
    };
  }, [roomId]);

  const launchPoll = () => {
    const cleanOpts = pollOptionsDraft.map((o) => o.trim()).filter(Boolean);
    if (!pollQuestion.trim() || cleanOpts.length < 2) {
      notify('Vui lòng nhập câu hỏi và ít nhất 2 lựa chọn.');
      return;
    }
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      notify('Đang kết nối máy chủ thời gian thực, vui lòng thử lại sau 1 giây.');
      return;
    }
    wsRef.current.send(
      JSON.stringify({
        type: 'slide:poll_create',
        roomId,
        question: pollQuestion.trim(),
        options: cleanOpts,
      })
    );
    notify('Đã mở bình chọn trực tiếp! Khán giả có thể quét QR để bầu chọn ngay.');
  };

  const closePoll = () => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'slide:poll_close', roomId }));
    }
  };

  // ---- TAB 2: SMART DESIGNER ----
  const activeSlide = payload.slides[activeSlideIndex] || payload.slides[0];
  const currentAccent = payload.master?.accentColor || '#2563eb';
  const designerVariants = useMemo(
    () => (activeSlide ? buildSmartDesignerVariants(activeSlide, currentAccent) : []),
    [activeSlide, currentAccent]
  );

  // ---- TAB 3: BRAND KIT & SMART DIAGRAMS ----
  const [brandName, setBrandName] = useState(payload.master?.brandName || 'VinaOffice');
  const [brandAccent, setBrandAccent] = useState(payload.master?.accentColor || '#2563eb');
  const [brandFooter, setBrandFooter] = useState(payload.master?.footerText || deckTitle);
  const [brandTheme, setBrandTheme] = useState<SlideThemeId>(payload.theme || 'navy');
  const [showSlideNumbers, setShowSlideNumbers] = useState(payload.master?.showSlideNumbers ?? true);
  const [diagramAsNewSlide, setDiagramAsNewSlide] = useState(true);

  const applyBrandKit = () => {
    const nextMaster: SlideMasterConfig = {
      ...(payload.master || {}),
      brandName: brandName.trim(),
      accentColor: brandAccent,
      footerText: brandFooter.trim(),
      showSlideNumbers,
    };
    onUpdatePayload({
      ...payload,
      theme: brandTheme,
      master: nextMaster,
    });
    notify('Đã đồng bộ Brand Kit cho toàn bộ bộ Slide!');
  };

  // ---- TAB 4: PRESENTATION RECORDER WITH WEBCAM PIP ----
  const [includeWebcam, setIncludeWebcam] = useState(true);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [recordedUrl, setRecordedUrl] = useState('');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recStreamsRef = useRef<MediaStream[]>([]);
  const recChunksRef = useRef<BlobPart[]>([]);
  const recStartRef = useRef<number>(0);
  const camPreviewRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecSeconds(Math.max(1, Math.floor((Date.now() - recStartRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      recStreamsRef.current.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    };
  }, []);

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getDisplayMedia) {
      notify('Trình duyệt không hỗ trợ ghi hình màn hình.');
      return;
    }
    try {
      setRecordedUrl('');
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      const streams: MediaStream[] = [screenStream];
      const tracks: MediaStreamTrack[] = [...screenStream.getVideoTracks()];

      try {
        const userMedia = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: includeWebcam ? { width: 320, height: 240 } : false,
        });
        streams.push(userMedia);
        userMedia.getAudioTracks().forEach((t) => tracks.push(t));
        if (includeWebcam && camPreviewRef.current) {
          camPreviewRef.current.srcObject = userMedia;
        }
      } catch {
        // continue with screen only if mic/cam denied
      }

      recStreamsRef.current = streams;
      const combined = new MediaStream(tracks);
      const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
        ? 'video/webm;codecs=vp9,opus'
        : 'video/webm';
      const rec = new MediaRecorder(combined, { mimeType: mime });
      recChunksRef.current = [];
      recStartRef.current = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
        recStreamsRef.current = [];
        const blob = new Blob(recChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedUrl(url);
        setIsRecording(false);
        notify('Đã hoàn tất ghi hình thuyết trình! Nhấn Tải video .webm để lưu lại.');
      };
      screenStream.getVideoTracks()[0].onended = () => {
        if (rec.state !== 'inactive') rec.stop();
      };
      recorderRef.current = rec;
      rec.start();
      setIsRecording(true);
      setRecSeconds(0);
    } catch {
      notify('Đã hủy hoặc không được cấp quyền ghi hình màn hình.');
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[90vh] bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {isVi ? 'VinaSlide Studio Pro' : 'VinaSlide Studio Pro'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Poll &amp; Q&amp;A QR trực tiếp · Smart Designer · Brand Kit &amp; Sơ đồ · Ghi hình Thuyết trình
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Strip */}
        <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/40 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'poll' as const, label: 'Poll & Q&A QR', Icon: QrCode },
            { id: 'designer' as const, label: 'Smart Designer', Icon: LayoutTemplate },
            { id: 'brand_diagram' as const, label: 'Brand Kit & Sơ đồ', Icon: Palette },
            { id: 'recorder' as const, label: 'Ghi hình Webcam PiP', Icon: Video },
          ].map((item) => {
            const Icon = item.Icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {toast && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === 'poll' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-7 space-y-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <BarChart3 className="w-4 h-4 text-indigo-600" />
                      <span>Tạo bình chọn tương tác trực tiếp</span>
                    </h3>
                    <span className="text-[11px] font-semibold text-slate-500">
                      {wsConnected ? `Phòng ${roomId} · Sẵn sàng` : 'Đang kết nối...'}
                    </span>
                  </div>
                  <input
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    placeholder="Nhập câu hỏi bình chọn cho khán giả..."
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  />
                  <div className="space-y-1.5">
                    {pollOptionsDraft.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-1.5">
                        <input
                          value={opt}
                          onChange={(e) =>
                            setPollOptionsDraft((prev) =>
                              prev.map((p, i) => (i === idx ? e.target.value : p))
                            )
                          }
                          placeholder={`Lựa chọn ${idx + 1}`}
                          className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        {pollOptionsDraft.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPollOptionsDraft((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                    {pollOptionsDraft.length < 5 && (
                      <button
                        type="button"
                        onClick={() => setPollOptionsDraft((prev) => [...prev, ''])}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Thêm lựa chọn</span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={launchPoll}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                    >
                      <Radio className="w-3.5 h-3.5" />
                      <span>{livePoll ? 'Cập nhật bình chọn' : 'Phát bình chọn trực tiếp'}</span>
                    </button>
                    {livePoll && !livePoll.closed && (
                      <button
                        type="button"
                        onClick={closePoll}
                        className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        Đóng bình chọn
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Results */}
                {livePoll && (
                  <div className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-indigo-950/20 p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{livePoll.question}</div>
                      <span className="text-[11px] font-bold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        {livePoll.totalVotes} lượt chọn
                      </span>
                    </div>
                    <div className="space-y-2">
                      {livePoll.options.map((opt) => {
                        const pct =
                          livePoll.totalVotes > 0 ? Math.round((opt.votes / livePoll.totalVotes) * 100) : 0;
                        return (
                          <div key={opt.id} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-medium text-slate-800 dark:text-slate-200">{opt.label}</span>
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {opt.votes} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-indigo-600 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Live Audience Q&A */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <MessageCircleQuestion className="w-4 h-4 text-emerald-600" />
                    <span>Hỏi đáp từ khán giả ({liveQa.length})</span>
                  </h3>
                  {liveQa.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Khi khán giả quét mã QR và gửi câu hỏi, câu hỏi sẽ hiện trực tiếp tại đây theo lượt bình chọn cao nhất.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-48 overflow-y-auto">
                      {[...liveQa]
                        .sort((a, b) => b.votes - a.votes)
                        .map((q) => (
                          <div
                            key={q.id}
                            className="flex items-start justify-between gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                                {q.author}
                              </div>
                              <div className="text-xs text-slate-900 dark:text-white">{q.text}</div>
                            </div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold shrink-0 tabular-nums">
                              <ThumbsUp className="w-3 h-3" />
                              {q.votes}
                            </span>
                          </div>
                        ))}
                    </div>
                  )}
                </div>
              </div>

              {/* QR Side Panel */}
              <div className="md:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-5 text-center space-y-3">
                <div className="text-xs font-bold text-slate-900 dark:text-white">
                  Quét mã QR bằng điện thoại để tham gia
                </div>
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt="QR Poll VinaSlide"
                    className="w-44 h-44 rounded-xl bg-white p-2 border border-slate-200 shadow-xs"
                  />
                )}
                <div className="text-[11px] text-slate-500 break-all px-2">{audienceUrl}</div>
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard?.writeText(audienceUrl).catch(() => {});
                    notify('Đã sao chép đường dẫn phòng Poll & Q&A!');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép link khán giả</span>
                </button>
              </div>
            </div>
          )}

          {tab === 'designer' && activeSlide && (
            <div className="space-y-4">
              <div className="text-xs text-slate-600 dark:text-slate-300">
                Smart Designer tự động tái cấu trúc nội dung của <strong>Slide #{activeSlideIndex + 1}</strong> thành 3 bố cục chuyên nghiệp chỉ với 1 chạm:
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {designerVariants.map((variant) => (
                  <div
                    key={variant.id}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 overflow-hidden flex flex-col justify-between"
                  >
                    <div
                      className="relative aspect-video border-b border-slate-200 dark:border-slate-800 overflow-hidden"
                      style={{ backgroundColor: variant.bgOverride || '#ffffff' }}
                    >
                      {variant.elements.map((el) => (
                        <div
                          key={el.id}
                          style={{
                            position: 'absolute',
                            left: `${el.x}%`,
                            top: `${el.y}%`,
                            width: `${el.w}%`,
                            height: `${el.h}%`,
                            backgroundColor: el.bg || 'transparent',
                            color: el.color || '#0f172a',
                            borderRadius: el.borderRadius ? `${Math.max(2, el.borderRadius / 3)}px` : undefined,
                            fontSize: el.type === 'heading' ? '8px' : '5.5px',
                            fontWeight: el.bold ? 700 : 400,
                            padding: el.bg ? '3px' : '1px',
                            overflow: 'hidden',
                            lineHeight: 1.2,
                            textAlign: el.align || 'left',
                          }}
                        >
                          {el.content}
                        </div>
                      ))}
                    </div>
                    <div className="p-3.5 space-y-2">
                      <div>
                        <div className="text-xs font-bold text-slate-900 dark:text-white">{variant.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{variant.subtitle}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const nextSlides = payload.slides.map((s, idx) =>
                            idx === activeSlideIndex
                              ? { ...s, elements: variant.elements, bgOverride: variant.bgOverride }
                              : s
                          );
                          onUpdatePayload({ ...payload, slides: nextSlides });
                          notify(`Đã áp dụng bố cục "${variant.name}" cho Slide #${activeSlideIndex + 1}!`);
                        }}
                        className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                      >
                        Áp dụng bố cục này
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'brand_diagram' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Brand Kit 1-Click */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Palette className="w-4 h-4 text-indigo-600" />
                  <span>Brand Kit · Slide Master 1 chạm</span>
                </h3>
                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Tên thương hiệu / Công ty</label>
                    <input
                      value={brandName}
                      onChange={(e) => setBrandName(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-500 mb-1">Chân trang toàn bộ Slide</label>
                    <input
                      value={brandFooter}
                      onChange={(e) => setBrandFooter(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Màu chủ đạo</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={brandAccent}
                          onChange={(e) => setBrandAccent(e.target.value)}
                          className="w-9 h-8 rounded cursor-pointer border border-slate-200"
                        />
                        <span className="font-mono text-[11px]">{brandAccent}</span>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">Chủ đề nền</label>
                      <select
                        value={brandTheme}
                        onChange={(e) => setBrandTheme(e.target.value as SlideThemeId)}
                        className="w-full px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                      >
                        <option value="navy">Navy Doanh nghiệp</option>
                        <option value="minimal">Tối giản Sáng</option>
                        <option value="emerald">Tài chính Xanh Ngọc</option>
                        <option value="midnight">Đêm Công Nghệ</option>
                        <option value="terracotta">Đỏ Son Sáng tạo</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showSlideNumbers}
                      onChange={(e) => setShowSlideNumbers(e.target.checked)}
                    />
                    <span>Hiển thị số trang tự động trên tất cả slide</span>
                  </label>
                  <button
                    type="button"
                    onClick={applyBrandKit}
                    className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
                  >
                    Đồng bộ Brand Kit cho toàn bộ Slide
                  </button>
                </div>
              </div>

              {/* Smart Diagram Builder */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-emerald-600" />
                    <span>Sơ đồ thông minh (Smart Diagram)</span>
                  </h3>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                    <input
                      type="checkbox"
                      checked={diagramAsNewSlide}
                      onChange={(e) => setDiagramAsNewSlide(e.target.checked)}
                    />
                    <span>Chèn thành Slide mới</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {[
                    { id: 'process' as const, title: 'Quy trình 4 bước', desc: 'Chuỗi bước triển khai tuần tự rõ ràng' },
                    { id: 'swot' as const, title: 'Ma trận SWOT', desc: '4 ô Điểm mạnh · Yếu · Cơ hội · Thách thức' },
                    { id: 'timeline' as const, title: 'Lộ trình Timeline', desc: 'Mốc chiến lược 4 quý cân đối' },
                    { id: 'compare' as const, title: 'So sánh 2 phương án', desc: 'Đối chiếu trực diện Phương án A vs B' },
                  ].map((dg) => (
                    <button
                      key={dg.id}
                      type="button"
                      onClick={() => {
                        const built = buildSmartDiagram(dg.id, brandAccent);
                        onInsertSlideOrElements(built.elements, built.title, diagramAsNewSlide);
                        notify(`Đã chèn sơ đồ "${dg.title}"!`);
                      }}
                      className="text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-400 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/30 transition-colors space-y-1"
                    >
                      <div className="text-xs font-bold text-slate-900 dark:text-white">{dg.title}</div>
                      <div className="text-[11px] text-slate-500">{dg.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'recorder' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Ghi hình Bài thuyết trình (Màn hình + Micro + Webcam PiP)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ghi lại toàn bộ buổi trình chiếu và xuất trực tiếp thành tệp video <code>.webm</code> chuẩn HD.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIncludeWebcam((v) => !v)}
                    disabled={isRecording}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
                      includeWebcam
                        ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-500'
                    }`}
                  >
                    {includeWebcam ? <Video className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
                    <span>{includeWebcam ? 'Bật khung Webcam' : 'Tắt Webcam'}</span>
                  </button>
                </div>

                {includeWebcam && (
                  <div className="relative w-48 aspect-video rounded-xl overflow-hidden bg-slate-900 border border-slate-700">
                    <video ref={camPreviewRef} autoPlay muted playsInline className="w-full h-full object-cover" />
                    {!isRecording && (
                      <div className="absolute inset-0 flex items-center justify-center text-[11px] text-slate-400">
                        Khung Webcam PiP
                      </div>
                    )}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  {!isRecording ? (
                    <button
                      type="button"
                      onClick={() => void startRecording()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
                    >
                      <Video className="w-4 h-4" />
                      <span>Bắt đầu ghi hình thuyết trình</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold tabular-nums"
                    >
                      <Square className="w-4 h-4 text-rose-500 fill-current" />
                      <span>Dừng ghi ({recSeconds}s)</span>
                    </button>
                  )}

                  {recordedUrl && (
                    <a
                      href={recordedUrl}
                      download={`${(deckTitle || 'vinaslide-video').replace(/[^a-zA-Z0-9_-]/g, '_')}.webm`}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                    >
                      <Download className="w-4 h-4" />
                      <span>Tải video .webm</span>
                    </a>
                  )}
                </div>

                {recordedUrl && (
                  <video controls playsInline src={recordedUrl} className="w-full rounded-xl bg-black max-h-72" />
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * Standalone Mobile Audience View (?section=slide_poll&room=...)
 * ========================================================================== */

export const VinaSlideAudiencePollPage: React.FC<{ roomId: string; onExit: () => void }> = ({
  roomId,
  onExit,
}) => {
  const [poll, setPoll] = useState<LivePollState | null>(null);
  const [qa, setQa] = useState<LiveQaItem[]>([]);
  const [votedPollId, setVotedPollId] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [qaDraft, setQaDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const voterIdRef = useRef(`aud_${Math.random().toString(36).slice(2, 9)}`);

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
    wsRef.current = ws;
    ws.onopen = () => {
      setConnected(true);
      ws.send(
        JSON.stringify({
          type: 'room:join',
          docId: `slidepoll:${roomId}`,
          clientId: voterIdRef.current,
          userId: voterIdRef.current,
          name: 'Khán giả',
          color: '#10B981',
        })
      );
    };
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data));
        if (msg.type === 'slide:poll_sync') {
          setPoll(msg.poll || null);
          if (Array.isArray(msg.qa)) setQa(msg.qa);
        }
      } catch {
        // ignore
      }
    };
    ws.onclose = () => setConnected(false);
    return () => {
      try {
        ws.close();
      } catch {
        // ignore
      }
    };
  }, [roomId]);

  const voteOption = (optionId: string) => {
    if (!poll || poll.closed || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'slide:poll_vote',
        roomId,
        optionId,
        voterId: voterIdRef.current,
      })
    );
    setVotedPollId(poll.id);
  };

  const submitQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qaDraft.trim() || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'slide:qa_submit',
        roomId,
        author: authorName.trim() || 'Khán giả ẩn danh',
        text: qaDraft.trim(),
      })
    );
    setQaDraft('');
  };

  const upvoteQuestion = (qaId: string) => {
    if (wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'slide:qa_upvote',
        roomId,
        qaId,
      })
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white px-4 py-6">
      <div className="max-w-lg mx-auto space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold">VinaSlide Live · Phòng {roomId}</h1>
            <p className="text-xs text-slate-500">
              {connected ? 'Đã kết nối thời gian thực với diễn giả' : 'Đang kết nối...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold"
          >
            Vào VinaOffice
          </button>
        </div>

        {/* Active Poll */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-indigo-600">Bình chọn trực tiếp</div>
          {!poll ? (
            <p className="text-xs text-slate-500">Đang chờ diễn giả mở câu hỏi bình chọn...</p>
          ) : (
            <>
              <div className="text-sm font-bold">{poll.question}</div>
              <div className="space-y-2">
                {poll.options.map((opt) => {
                  const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={poll.closed}
                      onClick={() => voteOption(opt.id)}
                      className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-indigo-500 transition-colors space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{opt.label}</span>
                        <span className="tabular-nums text-indigo-600">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div className="h-full bg-indigo-600 rounded-full transition-all" style={{ width: `${pct}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
              {votedPollId === poll.id && (
                <div className="text-[11px] text-emerald-600 font-semibold">
                  ✓ Đã ghi nhận bình chọn của bạn ({poll.totalVotes} lượt).
                </div>
              )}
            </>
          )}
        </div>

        {/* Audience Q&A */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-2xs">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Đặt câu hỏi cho diễn giả</div>
          <form onSubmit={submitQuestion} className="space-y-2">
            <input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Tên của bạn (tùy chọn)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
            <div className="flex gap-2">
              <input
                value={qaDraft}
                onChange={(e) => setQaDraft(e.target.value)}
                placeholder="Nhập câu hỏi bạn muốn diễn giả giải đáp..."
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Gửi
              </button>
            </div>
          </form>
          {qa.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              {[...qa]
                .sort((a, b) => b.votes - a.votes)
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex items-start justify-between gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/70"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-slate-500">{item.author}</div>
                      <div className="text-xs">{item.text}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => upvoteQuestion(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold tabular-nums hover:border-emerald-500"
                    >
                      <ThumbsUp className="w-3 h-3 text-emerald-600" />
                      <span>{item.votes}</span>
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
