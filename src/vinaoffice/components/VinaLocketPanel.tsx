import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe,
  Grid,
  Image as ImageIcon,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  LocketAudience,
  LocketCaptionTheme,
  LocketMomentItem,
  LocketReactionKey,
} from '../types';
import {
  createLocketMoment,
  deleteLocketMoment,
  reactLocketMoment,
} from '../services/officeStore';

const LOCKET_REACTIONS: { key: LocketReactionKey; emoji: string; label: string }[] = [
  { key: 'heart', emoji: '❤️', label: 'Yêu thích' },
  { key: 'fire', emoji: '🔥', label: 'Cháy quá' },
  { key: 'haha', emoji: '😂', label: 'Haha' },
  { key: 'wow', emoji: '😮', label: 'Wow' },
  { key: 'clap', emoji: '👏', label: 'Tuyệt vời' },
];

const LOCKET_MOOD_PRESETS = [
  '☕ Cà phê sáng',
  '💻 Đang làm việc',
  '🎧 Chill nhạc',
  '🚀 Xong deadline',
  '🌤️ Ngoài trời',
  '🍜 Ăn trưa',
  '📚 Đọc sách',
  '✨ Vui vẻ',
];

const CAPTION_THEME_STYLES: Record<
  LocketCaptionTheme,
  { label: string; badgeClass: string; chipPreview: string }
> = {
  glass: {
    label: 'Kính mờ',
    badgeClass: 'bg-black/60 backdrop-blur-md text-white border border-white/20',
    chipPreview: 'bg-slate-900 text-white',
  },
  sunset: {
    label: 'Hoàng hôn',
    badgeClass: 'bg-gradient-to-r from-amber-500/90 to-rose-500/90 backdrop-blur-md text-white border border-white/25',
    chipPreview: 'bg-gradient-to-r from-amber-500 to-rose-500 text-white',
  },
  neon: {
    label: 'Neon',
    badgeClass: 'bg-gradient-to-r from-indigo-600/90 to-cyan-500/90 backdrop-blur-md text-white border border-cyan-200/30',
    chipPreview: 'bg-gradient-to-r from-indigo-600 to-cyan-500 text-white',
  },
  minimal: {
    label: 'Sáng mịn',
    badgeClass: 'bg-white/90 backdrop-blur-md text-slate-900 border border-slate-200 shadow-sm',
    chipPreview: 'bg-white text-slate-900 border border-slate-300',
  },
};

function formatRelativeVi(ts: number): string {
  if (!ts) return 'Vừa xong';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days} ngày trước`;
  return new Date(ts).toLocaleDateString('vi-VN');
}

function cropAndCompressSquareImage(
  source: HTMLVideoElement | HTMLImageElement,
  targetSize = 720,
  quality = 0.78
): string {
  const sw =
    source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth || source.width;
  const sh =
    source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight || source.height;
  if (!sw || !sh) return '';
  const side = Math.min(sw, sh);
  const sx = Math.floor((sw - side) / 2);
  const sy = Math.floor((sh - side) / 2);

  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.drawImage(source, sx, sy, side, side, 0, 0, targetSize, targetSize);

  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  if (dataUrl.length > 330_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.62);
  }
  if (dataUrl.length > 345_000) {
    const smaller = document.createElement('canvas');
    smaller.width = 560;
    smaller.height = 560;
    const sctx = smaller.getContext('2d');
    if (sctx) {
      sctx.drawImage(canvas, 0, 0, 560, 560);
      dataUrl = smaller.toDataURL('image/jpeg', 0.65);
    }
  }
  return dataUrl;
}

/* ============================================================================
 * Compact Locket Widget Strip (embedded right inside VinaBook Feed!)
 * ========================================================================== */

interface VinaLocketFeedStripProps {
  moments: LocketMomentItem[];
  onOpenLocketHub: (focusMomentId?: string, startCapture?: boolean) => void;
}

export const VinaLocketFeedStrip: React.FC<VinaLocketFeedStripProps> = ({
  moments,
  onOpenLocketHub,
}) => {
  const recent = moments.slice(0, 10);
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-800 truncate flex items-center gap-1.5">
              VinaSnap
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-700">
                Khoảnh khắc sống
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 truncate">
              Chụp ảnh trực tiếp gửi thẳng cho bạn bè trên VinaBook &amp; VinaChat
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onOpenLocketHub(undefined, false)}
          className="text-xs font-bold text-amber-600 hover:text-amber-700 hover:bg-amber-50 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
        >
          Mở VinaSnap ({moments.length})
        </button>
      </div>

      <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => onOpenLocketHub(undefined, true)}
          className="w-24 h-28 shrink-0 rounded-2xl border-2 border-dashed border-amber-300 bg-gradient-to-b from-amber-50 to-orange-50/70 hover:border-amber-400 hover:shadow-sm flex flex-col items-center justify-center gap-1.5 p-2 text-center transition-all group"
        >
          <span className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center shadow group-hover:scale-105 transition-transform">
            <Plus className="w-5 h-5" />
          </span>
          <span className="text-[11px] font-bold text-amber-800 leading-tight">
            Chụp nhanh
          </span>
        </button>

        {recent.length === 0 ? (
          <div className="flex-1 min-w-[200px] rounded-2xl bg-slate-50 border border-slate-100 px-4 py-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-slate-700">Chưa có khoảnh khắc VinaSnap nào</p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Hãy là người đầu tiên chụp khoảnh khắc hôm nay gửi bạn bè!
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenLocketHub(undefined, true)}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shrink-0 transition-colors"
            >
              Chụp ngay
            </button>
          </div>
        ) : (
          recent.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onOpenLocketHub(m.id, false)}
              className="relative w-24 h-28 shrink-0 rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md hover:scale-[1.02] transition-all text-left group bg-slate-900"
            >
              <img
                src={m.imageDataUrl}
                alt={m.caption || m.authorName}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                loading="lazy"
              />
              <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
              <div className="absolute top-1.5 left-1.5 flex items-center gap-1">
                {m.authorPhoto ? (
                  <img
                    src={m.authorPhoto}
                    alt=""
                    className="w-5 h-5 rounded-full object-cover border border-white/80"
                  />
                ) : (
                  <span className="w-5 h-5 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center border border-white/80">
                    {m.authorName.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="absolute inset-x-1.5 bottom-1.5">
                <p className="text-[10px] font-bold text-white truncate">{m.authorName}</p>
                <p className="text-[9px] text-amber-200/90 truncate">
                  {m.caption || m.moodTag || formatRelativeVi(m.createdAt)}
                </p>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * Full VinaLocket Studio & Interactive Viewer Panel
 * ========================================================================== */

interface VinaLocketPanelProps {
  user: User | null;
  isAdmin: boolean;
  moments: LocketMomentItem[];
  friendUids: Set<string>;
  initialFocusId?: string | null;
  initialCaptureOpen?: boolean;
  onReplyToVinaChat: (moment: LocketMomentItem, replyText: string) => Promise<void>;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}

export const VinaLocketPanel: React.FC<VinaLocketPanelProps> = ({
  user,
  isAdmin,
  moments,
  friendUids,
  initialFocusId,
  initialCaptureOpen,
  onReplyToVinaChat,
  onSignIn,
  onNotify,
}) => {
  const [filterScope, setFilterScope] = useState<'all' | 'friends' | 'mine'>('all');
  const [viewMode, setViewMode] = useState<'card' | 'grid'>('card');
  const [selectedId, setSelectedId] = useState<string | null>(initialFocusId || null);

  // Composer / Camera state
  const [composerOpen, setComposerOpen] = useState<boolean>(Boolean(initialCaptureOpen));
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string>('');
  const [caption, setCaption] = useState('');
  const [captionTheme, setCaptionTheme] = useState<LocketCaptionTheme>('glass');
  const [moodTag, setMoodTag] = useState('');
  const [locationTag, setLocationTag] = useState('');
  const [audience, setAudience] = useState<LocketAudience>('public');
  const [submitting, setSubmitting] = useState(false);

  // Viewer reply + floating burst animation
  const [replyInput, setReplyInput] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [burstEmoji, setBurstEmoji] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialFocusId) {
      setSelectedId(initialFocusId);
      setViewMode('card');
    }
  }, [initialFocusId]);

  useEffect(() => {
    if (initialCaptureOpen) {
      setComposerOpen(true);
    }
  }, [initialCaptureOpen]);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const startCamera = async (mode: 'user' | 'environment' = facingMode) => {
    setCameraError(null);
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError('Trình duyệt không hỗ trợ Camera trực tiếp. Hãy chọn tải ảnh từ máy nhé!');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: mode, width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setCapturedImage('');
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError('Không mở được Camera (chưa cấp quyền hoặc không có webcam). Bạn có thể chọn ảnh từ thư viện!');
    }
  };

  const handleSnapFromCamera = () => {
    if (!videoRef.current) return;
    const dataUrl = cropAndCompressSquareImage(videoRef.current, 720, 0.78);
    if (!dataUrl) {
      onNotify('Chưa chụp được khung hình, vui lòng thử lại.');
      return;
    }
    setCapturedImage(dataUrl);
    stopCamera();
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('Vui lòng chọn tệp hình ảnh (JPG, PNG, WebP).');
      return;
    }
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const compressed = cropAndCompressSquareImage(img, 720, 0.78);
        if (compressed) {
          setCapturedImage(compressed);
        } else {
          onNotify('Không xử lý được ảnh đã chọn.');
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handlePublishMoment = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!capturedImage) {
      onNotify('Hãy chụp ảnh hoặc tải 1 bức ảnh trước khi đăng VinaSnap!');
      return;
    }
    setSubmitting(true);
    try {
      const created = await createLocketMoment(user, {
        imageDataUrl: capturedImage,
        caption,
        captionTheme,
        moodTag,
        locationTag,
        audience,
      });
      setCapturedImage('');
      setCaption('');
      setMoodTag('');
      setLocationTag('');
      setComposerOpen(false);
      setSelectedId(created.id);
      setViewMode('card');
      onNotify('📸 Đã gửi khoảnh khắc VinaSnap thành công!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể đăng VinaSnap lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const visibleMoments = useMemo(() => {
    return moments.filter((m) => {
      if (filterScope === 'mine') return user && m.authorId === user.uid;
      if (filterScope === 'friends') {
        if (!user) return false;
        return m.authorId === user.uid || friendUids.has(m.authorId);
      }
      // 'all': show public, own, or friends' moments
      if (m.audience === 'private') return user ? m.authorId === user.uid : false;
      if (m.audience === 'friends') {
        return user ? m.authorId === user.uid || friendUids.has(m.authorId) || isAdmin : false;
      }
      return true;
    });
  }, [moments, filterScope, user, friendUids, isAdmin]);

  const activeIndex = useMemo(() => {
    if (visibleMoments.length === 0) return -1;
    if (!selectedId) return 0;
    const idx = visibleMoments.findIndex((m) => m.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [visibleMoments, selectedId]);

  const activeMoment = activeIndex >= 0 ? visibleMoments[activeIndex] : null;

  const handleStep = (delta: number) => {
    if (visibleMoments.length <= 1) return;
    const nextIdx = (activeIndex + delta + visibleMoments.length) % visibleMoments.length;
    setSelectedId(visibleMoments[nextIdx].id);
  };

  const handleReact = async (moment: LocketMomentItem, key: LocketReactionKey, emoji: string) => {
    if (!user) {
      onSignIn();
      return;
    }
    setBurstEmoji(emoji);
    window.setTimeout(() => setBurstEmoji(null), 650);
    try {
      await reactLocketMoment(moment, user.uid, key);
    } catch {
      onNotify('Không gửi được cảm xúc, vui lòng thử lại.');
    }
  };

  const handleSendChatReply = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!activeMoment || !replyInput.trim()) return;
    setSendingReply(true);
    try {
      await onReplyToVinaChat(activeMoment, replyInput.trim());
      setReplyInput('');
    } finally {
      setSendingReply(false);
    }
  };

  const handleDeleteMoment = async (moment: LocketMomentItem) => {
    try {
      await deleteLocketMoment(moment.id);
      onNotify('Đã xóa khoảnh khắc VinaSnap.');
    } catch {
      onNotify('Không xóa được khoảnh khắc này.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 text-white flex items-center justify-center shadow-md shrink-0">
            <Camera className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
              VinaSnap Studio
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800">
                {visibleMoments.length} khoảnh khắc
              </span>
            </h2>
            <p className="text-xs text-slate-500">
              Chụp ảnh 1:1 trực tiếp, dán nhãn cảm xúc &amp; thả tim trả lời thẳng sang VinaChat
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 rounded-xl p-1 text-xs font-bold">
            {(
              [
                ['all', 'Tất cả'],
                ['friends', 'Bạn bè'],
                ['mine', 'Của tôi'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilterScope(k)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  filterScope === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'card' ? 'grid' : 'card')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors"
          >
            <Grid className="w-3.5 h-3.5" />
            {viewMode === 'card' ? 'Xem lưới lịch sử' : 'Xem khung ảnh'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (!user) {
                onSignIn();
                return;
              }
              setComposerOpen((prev) => {
                if (prev) stopCamera();
                return !prev;
              });
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white text-xs font-bold shadow-sm transition-all"
          >
            {composerOpen ? <X className="w-4 h-4" /> : <Camera className="w-4 h-4" />}
            {composerOpen ? 'Đóng máy ảnh' : 'Chụp khoảnh khắc'}
          </button>
        </div>
      </div>

      {/* Capture / Composer Studio */}
      {composerOpen && (
        <div className="bg-slate-950 text-white rounded-3xl p-5 shadow-xl border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Square 1:1 Viewfinder */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full max-w-[320px] aspect-square rounded-[28px] overflow-hidden bg-slate-900 border-2 border-amber-400/40 shadow-2xl flex items-center justify-center">
              {capturedImage ? (
                <img src={capturedImage} alt="Preview" className="w-full h-full object-cover" />
              ) : cameraActive ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`w-full h-full object-cover ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                />
              ) : (
                <div className="text-center p-6 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Camera className="w-7 h-7" />
                  </div>
                  <p className="text-sm font-bold text-slate-200">Khung chụp VinaSnap 1:1</p>
                  <p className="text-xs text-slate-400">
                    Bật Camera trực tiếp hoặc chọn ảnh từ thư viện máy để gửi ngay.
                  </p>
                </div>
              )}

              {/* Live Floating Caption Preview */}
              {(caption.trim() || moodTag) && (
                <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-1.5 pointer-events-none">
                  {moodTag && (
                    <span className="px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-bold text-amber-200 border border-white/15">
                      {moodTag}
                    </span>
                  )}
                  {caption.trim() && (
                    <div
                      className={`px-3.5 py-1.5 rounded-2xl text-xs font-bold text-center max-w-full break-words ${CAPTION_THEME_STYLES[captionTheme].badgeClass}`}
                    >
                      {caption}
                    </div>
                  )}
                </div>
              )}

              {locationTag.trim() && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-white flex items-center gap-1 border border-white/15">
                  <MapPin className="w-3 h-3 text-amber-400" />
                  <span className="truncate max-w-[160px]">{locationTag}</span>
                </div>
              )}
            </div>

            {cameraError && (
              <p className="text-xs text-amber-300 mt-2.5 text-center max-w-xs">{cameraError}</p>
            )}

            {/* Shutter & Camera Controls */}
            <div className="flex items-center justify-center gap-3 mt-4">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-colors"
                >
                  <Camera className="w-4 h-4" />
                  Mở Camera
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'user' ? 'environment' : 'user';
                      setFacingMode(next);
                      startCamera(next);
                    }}
                    className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                    title="Đổi camera trước/sau"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleSnapFromCamera}
                    className="w-14 h-14 rounded-full border-4 border-amber-400 bg-white hover:scale-95 active:scale-90 transition-transform shadow-lg"
                    title="Chụp ảnh ngay"
                  />
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="p-2.5 rounded-full bg-slate-800 hover:bg-slate-700 text-white transition-colors"
                    title="Tắt camera"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold border border-slate-700 transition-colors"
              >
                <ImageIcon className="w-4 h-4 text-amber-400" />
                Chọn ảnh
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="hidden"
              />
            </div>
          </div>

          {/* Caption, Theme, Mood, Audience Controls */}
          <div className="lg:col-span-7 space-y-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Chú thích nổi trên ảnh (tối đa 160 ký tự)
              </label>
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value.slice(0, 160))}
                placeholder="VD: Cà phê sáng trước giờ họp team..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Kiểu thẻ chú thích
              </label>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(CAPTION_THEME_STYLES) as LocketCaptionTheme[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setCaptionTheme(t)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                      CAPTION_THEME_STYLES[t].chipPreview
                    } ${captionTheme === t ? 'ring-2 ring-amber-400 ring-offset-2 ring-offset-slate-950' : 'opacity-75 hover:opacity-100'}`}
                  >
                    {CAPTION_THEME_STYLES[t].label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Nhãn khoảnh khắc nhanh
              </label>
              <div className="flex flex-wrap gap-1.5">
                {LOCKET_MOOD_PRESETS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setMoodTag((prev) => (prev === tag ? '' : tag))}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      moodTag === tag
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Vị trí (tùy chọn)
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={locationTag}
                    onChange={(e) => setLocationTag(e.target.value.slice(0, 80))}
                    placeholder="Hà Nội, TP.HCM, Văn phòng..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Chia sẻ với
                </label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      ['public', 'Mọi người', Globe],
                      ['friends', 'Bạn bè', Users],
                      ['private', 'Riêng tư', Lock],
                    ] as const
                  ).map(([val, label, Icon]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAudience(val)}
                      className={`flex items-center justify-center gap-1 py-2 rounded-xl text-[11px] font-bold border transition-colors ${
                        audience === val
                          ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                          : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setCapturedImage('');
                  setComposerOpen(false);
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={!capturedImage || submitting}
                onClick={handlePublishMoment}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 hover:from-amber-500 hover:to-orange-600 disabled:opacity-50 text-slate-950 text-xs font-black shadow-lg transition-all"
              >
                <Sparkles className="w-4 h-4" />
                {submitting ? 'Đang gửi VinaSnap...' : 'Gửi khoảnh khắc ngay'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content: Empty / VinaSnap Card Viewer / History Grid */}
      {visibleMoments.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center space-y-3 shadow-sm">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-amber-50 text-amber-500 flex items-center justify-center">
            <Camera className="w-8 h-8" />
          </div>
          <h3 className="text-base font-black text-slate-800">
            Chưa có khoảnh khắc VinaSnap nào
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Chụp nhanh 1 khoảnh khắc trong ngày, thêm dòng chú thích đẹp mắt để xuất hiện ngay cùng bạn bè trên VinaBook.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!user) {
                onSignIn();
                return;
              }
              setComposerOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition-colors"
          >
            <Camera className="w-4 h-4" />
            Chụp VinaSnap đầu tiên
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {visibleMoments.map((m) => {
            const totalReacts = Object.values(m.reactionCounts).reduce((a, b) => a + b, 0);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setViewMode('card');
                }}
                className="group relative aspect-square rounded-2xl overflow-hidden border border-slate-200 bg-slate-900 shadow-sm hover:shadow-lg transition-all text-left"
              >
                <img
                  src={m.imageDataUrl}
                  alt={m.caption || m.authorName}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
                <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1">
                  <span className="px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-md text-[10px] font-bold text-white truncate max-w-[120px]">
                    {m.authorName}
                  </span>
                  {totalReacts > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-rose-500/90 text-[10px] font-bold text-white">
                      ❤️ {totalReacts}
                    </span>
                  )}
                </div>
                <div className="absolute inset-x-2.5 bottom-2">
                  {m.caption && (
                    <p className="text-[11px] font-bold text-white line-clamp-2 leading-snug">
                      {m.caption}
                    </p>
                  )}
                  <p className="text-[10px] text-amber-200/90 mt-0.5">
                    {formatRelativeVi(m.createdAt)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        activeMoment && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Big Interactive Locket Card */}
            <div className="lg:col-span-7 bg-slate-950 rounded-[32px] p-5 text-white shadow-xl border border-slate-800 flex flex-col items-center">
              {/* Author bar */}
              <div className="w-full max-w-[400px] flex items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {activeMoment.authorPhoto ? (
                    <img
                      src={activeMoment.authorPhoto}
                      alt=""
                      className="w-9 h-9 rounded-full object-cover border-2 border-amber-400"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-amber-400 to-orange-500 text-slate-950 font-black text-xs flex items-center justify-center">
                      {activeMoment.authorName.slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">
                      {activeMoment.authorName}
                    </p>
                    <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3 h-3" />
                      {formatRelativeVi(activeMoment.createdAt)}
                      <span>•</span>
                      {activeMoment.audience === 'private'
                        ? 'Riêng tư'
                        : activeMoment.audience === 'friends'
                        ? 'Bạn bè'
                        : 'Công khai'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-400 px-2 py-1 rounded-lg bg-slate-900">
                    {activeIndex + 1} / {visibleMoments.length}
                  </span>
                  {user && (activeMoment.authorId === user.uid || isAdmin) && (
                    <button
                      type="button"
                      onClick={() => handleDeleteMoment(activeMoment)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-900 transition-colors"
                      title="Xóa khoảnh khắc này"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* 1:1 Photo Frame + Prev/Next Controls */}
              <div className="relative w-full max-w-[400px] aspect-square rounded-[28px] overflow-hidden bg-slate-900 shadow-2xl border border-white/10">
                <img
                  src={activeMoment.imageDataUrl}
                  alt={activeMoment.caption || activeMoment.authorName}
                  className="w-full h-full object-cover"
                />

                {activeMoment.locationTag && (
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-white flex items-center gap-1 border border-white/15">
                    <MapPin className="w-3 h-3 text-amber-400" />
                    {activeMoment.locationTag}
                  </div>
                )}

                {burstEmoji && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="text-7xl animate-bounce drop-shadow-2xl">{burstEmoji}</span>
                  </div>
                )}

                {(activeMoment.caption || activeMoment.moodTag) && (
                  <div className="absolute inset-x-4 bottom-4 flex flex-col items-center gap-1.5">
                    {activeMoment.moodTag && (
                      <span className="px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[11px] font-bold text-amber-200 border border-white/15">
                        {activeMoment.moodTag}
                      </span>
                    )}
                    {activeMoment.caption && (
                      <div
                        className={`px-4 py-2 rounded-2xl text-xs font-bold text-center max-w-full break-words shadow-lg ${
                          CAPTION_THEME_STYLES[activeMoment.captionTheme]?.badgeClass ||
                          CAPTION_THEME_STYLES.glass.badgeClass
                        }`}
                      >
                        {activeMoment.caption}
                      </div>
                    )}
                  </div>
                )}

                {visibleMoments.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStep(-1)}
                      className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center transition-colors"
                      title="Khoảnh khắc trước"
                    >
                      <ChevronLeft className="w-5 h-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStep(1)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-black/45 hover:bg-black/70 backdrop-blur-md text-white flex items-center justify-center transition-colors"
                      title="Khoảnh khắc tiếp theo"
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </>
                )}
              </div>

              {/* Instant Emoji Reactions Bar */}
              <div className="w-full max-w-[400px] mt-4 flex items-center justify-between gap-1.5 bg-slate-900 border border-slate-800 rounded-2xl p-2">
                {LOCKET_REACTIONS.map((r) => {
                  const count = activeMoment.reactionCounts[r.key] || 0;
                  return (
                    <button
                      key={r.key}
                      type="button"
                      onClick={() => handleReact(activeMoment, r.key, r.emoji)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-xl hover:bg-slate-800 active:scale-95 transition-all"
                      title={r.label}
                    >
                      <span className="text-lg">{r.emoji}</span>
                      {count > 0 && (
                        <span className="text-xs font-bold text-amber-300">{count}</span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* 1-Click Reply directly into VinaChat */}
              <div className="w-full max-w-[400px] mt-3 flex items-center gap-2">
                <div className="relative flex-1">
                  <MessageCircle className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={replyInput}
                    onChange={(e) => setReplyInput(e.target.value.slice(0, 300))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSendChatReply();
                      }
                    }}
                    placeholder={`Gửi tin nhắn VinaChat cho ${activeMoment.authorName}...`}
                    className="w-full pl-9 pr-3 py-2.5 rounded-2xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                  />
                </div>
                <button
                  type="button"
                  disabled={!replyInput.trim() || sendingReply}
                  onClick={handleSendChatReply}
                  className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-500 disabled:opacity-40 text-slate-950 text-xs font-black flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                  Gửi
                </button>
              </div>
            </div>

            {/* Right Column: Recent Locket Reel Thumbnails */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-800">Dòng khoảnh khắc gần đây</h3>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className="text-xs font-bold text-amber-600 hover:underline"
                >
                  Xem toàn bộ
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2.5 max-h-[490px] overflow-y-auto pr-0.5">
                {visibleMoments.map((m) => {
                  const isActive = m.id === activeMoment.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedId(m.id)}
                      className={`relative aspect-square rounded-2xl overflow-hidden border-2 transition-all bg-slate-900 ${
                        isActive
                          ? 'border-amber-500 ring-2 ring-amber-200 scale-[0.98]'
                          : 'border-transparent hover:border-slate-300'
                      }`}
                    >
                      <img
                        src={m.imageDataUrl}
                        alt={m.caption || m.authorName}
                        className="w-full h-full object-cover"
                        loading="lazy"
                      />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                        <p className="text-[10px] font-bold text-white truncate">{m.authorName}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )
      )}
    </div>
  );
};
