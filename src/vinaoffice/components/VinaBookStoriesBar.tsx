import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  ExternalLink,
  Film,
  Image as ImageIcon,
  Pause,
  Play,
  Plus,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export interface VinaBookSharedStoryCard {
  postId: string;
  authorName: string;
  authorPhoto?: string;
  excerpt: string;
  mediaType: 'none' | 'image' | 'video_link' | 'audio_link' | 'doc_link';
  mediaUrl?: string;
  mediaDataUrl?: string;
  mediaCaption?: string;
  createdAt?: number;
}

export interface VinaBookStoryItem {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  bgClass: string;
  imageDataUrl?: string;
  videoUrl?: string;
  sharedPost?: VinaBookSharedStoryCard;
  createdAt: number;
  expiresAt: number;
}

const STORY_STORAGE_KEY = 'vinaoffice_vinabook_stories_24h_v1';
const STORY_TTL_MS = 24 * 60 * 60 * 1000;

export const STORY_BG_OPTIONS: { id: string; label: string; cls: string }[] = [
  { id: 'ocean', label: 'Xanh Dương', cls: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500' },
  { id: 'emerald', label: 'Ngọc Lục', cls: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600' },
  { id: 'sunset', label: 'Hoàng Hôn', cls: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400' },
  { id: 'royal', label: 'Tím Khói', cls: 'bg-gradient-to-br from-violet-700 via-purple-600 to-fuchsia-500' },
  { id: 'ruby', label: 'Đỏ Ruby', cls: 'bg-gradient-to-br from-rose-700 via-red-600 to-orange-500' },
  { id: 'slate', label: 'Tối Giản', cls: 'bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950' },
];

export function extractStoryYoutubeId(url?: string): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
}

export function isDirectPlayableVideoUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/api/social/media/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('blob:') ||
    /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(trimmed)
  );
}

function loadActiveStories(): VinaBookStoryItem[] {
  try {
    const raw = localStorage.getItem(STORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as VinaBookStoryItem[];
    const now = Date.now();
    return Array.isArray(parsed) ? parsed.filter((s) => s.expiresAt > now) : [];
  } catch {
    return [];
  }
}

function saveStories(list: VinaBookStoryItem[]): void {
  try {
    localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(list.slice(0, 30)));
    window.dispatchEvent(new Event('vinabook:stories_updated'));
  } catch {
    // Fallback: prune heavy inline images on older stories if localStorage quota is tight
    try {
      const lighter = list.slice(0, 15).map((item, idx) =>
        idx > 3 ? { ...item, imageDataUrl: undefined } : item
      );
      localStorage.setItem(STORY_STORAGE_KEY, JSON.stringify(lighter));
      window.dispatchEvent(new Event('vinabook:stories_updated'));
    } catch {
      // ignore quota
    }
  }
}

export function appendSharedPostStory(params: {
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  bgClass?: string;
  imageDataUrl?: string;
  sharedPost?: VinaBookSharedStoryCard;
}): void {
  const now = Date.now();
  const next: VinaBookStoryItem = {
    id: `story_${now}_${Math.random().toString(36).slice(2, 6)}`,
    authorUid: params.authorUid,
    authorName: params.authorName,
    authorPhoto: params.authorPhoto,
    text: params.text.slice(0, 220),
    bgClass: params.bgClass || STORY_BG_OPTIONS[3].cls,
    imageDataUrl: params.imageDataUrl || undefined,
    sharedPost: params.sharedPost,
    createdAt: now,
    expiresAt: now + STORY_TTL_MS,
  };
  saveStories([next, ...loadActiveStories()]);
}

interface VinaBookStoriesBarProps {
  user: User | null;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
  onJumpToPost?: (postId: string) => void;
}

export const VinaBookStoriesBar: React.FC<VinaBookStoriesBarProps> = ({
  user,
  onSignIn,
  onNotify,
  onJumpToPost,
}) => {
  const [stories, setStories] = useState<VinaBookStoryItem[]>(() => loadActiveStories());
  const [showCreator, setShowCreator] = useState(false);
  const [viewingIndex, setViewingIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playingYoutube, setPlayingYoutube] = useState(false);
  const [storyText, setStoryText] = useState('');
  const [storyBg, setStoryBg] = useState(STORY_BG_OPTIONS[0].cls);
  const [storyImg, setStoryImg] = useState('');
  const imgInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const sync = () => setStories(loadActiveStories());
    window.addEventListener('vinabook:stories_updated', sync);
    return () => window.removeEventListener('vinabook:stories_updated', sync);
  }, []);

  const activeStories = useMemo(
    () => stories.filter((s) => s.expiresAt > Date.now()),
    [stories]
  );

  const activeViewingStory = viewingIndex !== null ? activeStories[viewingIndex] || null : null;

  useEffect(() => {
    setProgress(0);
    setPaused(false);
    setPlayingYoutube(false);
  }, [viewingIndex]);

  // Auto-advance Story Viewer progress bar
  useEffect(() => {
    if (viewingIndex === null || !activeViewingStory || paused || playingYoutube) return;
    const isVideoStory =
      Boolean(activeViewingStory.videoUrl) ||
      activeViewingStory.sharedPost?.mediaType === 'video_link';
    const isSharedStory = Boolean(activeViewingStory.sharedPost);
    const totalMs = isVideoStory ? 15000 : isSharedStory ? 8000 : 5500;
    const stepMs = 60;
    const timer = window.setInterval(() => {
      setProgress((prev) => {
        const next = prev + (stepMs / totalMs) * 100;
        if (next >= 100) {
          setViewingIndex((cur) => {
            if (cur === null) return null;
            return cur + 1 < activeStories.length ? cur + 1 : null;
          });
          return 0;
        }
        return next;
      });
    }, stepMs);
    return () => window.clearInterval(timer);
  }, [viewingIndex, activeViewingStory, activeStories.length, paused, playingYoutube]);

  const handleUploadStoryImg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 720;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d')?.drawImage(img, 0, 0, w, h);
        setStoryImg(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handlePublishStory = () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (!storyText.trim() && !storyImg) {
      onNotify('Hãy nhập dòng trạng thái hoặc chọn ảnh cho Tin 24h.');
      return;
    }
    const now = Date.now();
    const item: VinaBookStoryItem = {
      id: `st_${now}_${Math.random().toString(36).slice(2, 6)}`,
      authorUid: user.uid,
      authorName: user.displayName || user.email?.split('@')[0] || 'Bạn',
      authorPhoto: user.photoURL || '',
      text: storyText.trim().slice(0, 220),
      bgClass: storyBg,
      imageDataUrl: storyImg || undefined,
      createdAt: now,
      expiresAt: now + STORY_TTL_MS,
    };
    const next = [item, ...activeStories];
    setStories(next);
    saveStories(next);
    setStoryText('');
    setStoryImg('');
    setShowCreator(false);
    onNotify('Đã đăng Tin 24h lên VinaBook! (Tự ẩn sau 24 giờ)');
  };

  const handleDeleteStory = (id: string) => {
    const next = activeStories.filter((s) => s.id !== id);
    setStories(next);
    saveStories(next);
    setViewingIndex(null);
    onNotify('Đã xóa Tin 24h.');
  };

  return (
    <>
      <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
        {/* Create Story Card */}
        <button
          type="button"
          onClick={() => {
            if (!user) {
              onSignIn();
              return;
            }
            setShowCreator(true);
          }}
          className="shrink-0 w-24 h-36 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors"
        >
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Plus className="w-4 h-4" />
          </span>
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight">
            Tạo Tin 24h
          </span>
        </button>

        {/* Active Stories */}
        {activeStories.map((st, idx) => {
          const sp = st.sharedPost;
          const spYtId = sp?.mediaType === 'video_link' ? extractStoryYoutubeId(sp.mediaUrl) : null;
          const spPreviewImg =
            st.imageDataUrl ||
            (sp?.mediaType === 'image' ? sp.mediaDataUrl || sp.mediaUrl : undefined) ||
            (spYtId ? `https://i.ytimg.com/vi/${spYtId}/hqdefault.jpg` : undefined);
          const isVideoCard = sp?.mediaType === 'video_link' || Boolean(st.videoUrl);

          return (
            <button
              key={st.id}
              type="button"
              onClick={() => setViewingIndex(idx)}
              className={`relative shrink-0 w-24 h-36 rounded-xl overflow-hidden text-left p-2 flex flex-col justify-between shadow-xs group ${
                !sp && spPreviewImg ? 'bg-slate-900' : st.bgClass
              }`}
            >
              {!sp && spPreviewImg && (
                <img
                  src={spPreviewImg}
                  alt={st.authorName}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />

              {/* Top Avatar + Video indicator */}
              <div className="relative z-10 flex items-center justify-between gap-1">
                <div className="w-7 h-7 rounded-full ring-2 ring-blue-500 bg-white overflow-hidden flex items-center justify-center text-[10px] font-bold text-blue-700 shrink-0">
                  {st.authorPhoto ? (
                    <img
                      src={st.authorPhoto}
                      alt={st.authorName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    st.authorName.slice(0, 1).toUpperCase()
                  )}
                </div>
                {isVideoCard && (
                  <span className="w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center">
                    <Play className="w-2.5 h-2.5 fill-white ml-0.5" />
                  </span>
                )}
              </div>

              {/* Miniature Facebook-style Shared Post / Video Card inside Story Tile */}
              {sp && (
                <div className="relative z-10 my-auto rounded-lg bg-white/95 text-slate-900 p-1 shadow-md overflow-hidden">
                  {spPreviewImg ? (
                    <div className="relative h-11 rounded overflow-hidden bg-slate-900 mb-0.5">
                      <img
                        src={spPreviewImg}
                        alt={sp.authorName}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      {isVideoCard && (
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                          <Play className="w-3.5 h-3.5 text-white fill-white" />
                        </span>
                      )}
                    </div>
                  ) : isVideoCard ? (
                    <div className="h-10 rounded bg-slate-900 text-white flex items-center justify-center gap-1 mb-0.5">
                      <Film className="w-3 h-3 text-rose-400" />
                      <span className="text-[8.5px] font-bold">Video</span>
                    </div>
                  ) : null}
                  <div className="text-[8px] font-extrabold truncate text-slate-800">{sp.authorName}</div>
                  {sp.excerpt && (
                    <div className="text-[7.5px] text-slate-600 line-clamp-2 leading-tight">{sp.excerpt}</div>
                  )}
                </div>
              )}

              <div className="relative z-10">
                {!sp && st.text && (
                  <div className="text-[10px] text-white/95 line-clamp-2 leading-tight mb-0.5 font-medium">
                    {st.text}
                  </div>
                )}
                <div className="text-[10px] font-bold text-white truncate">{st.authorName}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Create Story Modal */}
      {showCreator && (
        <div className="fixed inset-0 z-[140] bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-slate-800">
              <span className="text-xs font-bold text-slate-900 dark:text-white">Tạo Tin nhanh 24h</span>
              <button type="button" onClick={() => setShowCreator(false)} className="text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div
                className={`relative h-64 rounded-xl overflow-hidden flex items-center justify-center p-5 text-center ${
                  storyImg ? 'bg-slate-950' : storyBg
                }`}
              >
                {storyImg && (
                  <img src={storyImg} alt="Xem trước Tin" className="absolute inset-0 w-full h-full object-cover" />
                )}
                <div className="absolute inset-0 bg-black/25 pointer-events-none" />
                <textarea
                  value={storyText}
                  onChange={(e) => setStoryText(e.target.value)}
                  rows={3}
                  maxLength={220}
                  placeholder="Viết khoảnh khắc công việc hoặc thông báo nhanh (ẩn sau 24h)..."
                  className="relative z-10 w-full bg-transparent text-white placeholder-white/75 text-center text-sm font-bold focus:outline-none resize-none drop-shadow"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  {STORY_BG_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setStoryBg(opt.cls);
                        setStoryImg('');
                      }}
                      className={`w-6 h-6 rounded-full ${opt.cls} ${
                        !storyImg && storyBg === opt.cls ? 'ring-2 ring-blue-600 ring-offset-1' : ''
                      }`}
                      title={opt.label}
                    />
                  ))}
                </div>
                <input ref={imgInputRef} type="file" accept="image/*" className="hidden" onChange={handleUploadStoryImg} />
                <button
                  type="button"
                  onClick={() => imgInputRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Chọn ảnh</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handlePublishStory}
                className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Đăng Tin 24h</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Screen 9:16 Facebook-Style Story Viewer */}
      {activeViewingStory && (() => {
        const sp = activeViewingStory.sharedPost;
        const ytId = sp?.mediaType === 'video_link' ? extractStoryYoutubeId(sp.mediaUrl) : null;
        const directVideo = sp?.mediaType === 'video_link' && isDirectPlayableVideoUrl(sp.mediaUrl);
        const cardPhoto =
          (sp?.mediaType === 'image' ? sp.mediaDataUrl || sp.mediaUrl : undefined) ||
          (sp ? activeViewingStory.imageDataUrl : undefined);

        return (
          <div
            className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
            onClick={() => setViewingIndex(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`relative w-full max-w-sm h-[82vh] max-h-[680px] rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between p-4 ${
                !sp && activeViewingStory.imageDataUrl ? 'bg-slate-950' : activeViewingStory.bgClass
              }`}
            >
              {!sp && activeViewingStory.imageDataUrl && (
                <img
                  src={activeViewingStory.imageDataUrl}
                  alt={activeViewingStory.authorName}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/70 pointer-events-none" />

              {/* Top Segmented Progress Bar + Author Header */}
              <div className="relative z-10 space-y-2.5">
                <div className="flex items-center gap-1">
                  {activeStories.map((st, idx) => (
                    <div key={st.id} className="h-1 flex-1 rounded-full bg-white/30 overflow-hidden">
                      <div
                        className="h-full bg-white transition-all duration-75"
                        style={{
                          width:
                            idx < (viewingIndex ?? 0)
                              ? '100%'
                              : idx === viewingIndex
                              ? `${Math.min(100, progress)}%`
                              : '0%',
                        }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between gap-2 text-white">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-8 h-8 rounded-full bg-white/20 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0">
                      {activeViewingStory.authorPhoto ? (
                        <img
                          src={activeViewingStory.authorPhoto}
                          alt={activeViewingStory.authorName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        activeViewingStory.authorName.slice(0, 1).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{activeViewingStory.authorName}</div>
                      <div className="text-[10px] text-white/80 truncate">
                        {sp
                          ? sp.mediaType === 'video_link'
                            ? 'Đã chia sẻ video · '
                            : 'Đã chia sẻ bài viết · '
                          : ''}
                        {new Date(activeViewingStory.createdAt).toLocaleTimeString('vi-VN', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    {directVideo && (
                      <button
                        type="button"
                        onClick={() => setMuted((m) => !m)}
                        className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white"
                        title={muted ? 'Bật âm thanh video' : 'Tắt tiếng'}
                      >
                        {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setPaused((p) => !p)}
                      className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white"
                      title={paused ? 'Tiếp tục chạy Tin' : 'Tạm dừng Tin'}
                    >
                      {paused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                    </button>
                    {user?.uid === activeViewingStory.authorUid && (
                      <button
                        type="button"
                        onClick={() => handleDeleteStory(activeViewingStory.id)}
                        className="p-1.5 rounded-lg bg-black/35 hover:bg-rose-600 text-white"
                        title="Xóa Tin"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setViewingIndex(null)}
                      className="p-1.5 rounded-lg bg-black/35 hover:bg-black/55 text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Center Stage: Facebook-style Shared Post/Video Card OR Standard Story Text */}
              {sp ? (
                <div className="relative z-10 my-auto space-y-2.5 px-1">
                  {activeViewingStory.text && (
                    <div className="mx-auto max-w-[94%] rounded-xl bg-black/45 backdrop-blur-xs px-3 py-2 text-center text-xs sm:text-[13px] font-bold text-white shadow-sm">
                      {activeViewingStory.text}
                    </div>
                  )}

                  {/* Floating Shared Post / Video Card */}
                  <div className="rounded-2xl bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden border border-white/30">
                    {/* Original Author Row */}
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2 min-w-0">
                        {sp.authorPhoto ? (
                          <img
                            src={sp.authorPhoto}
                            alt={sp.authorName}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                            {sp.authorName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold truncate">{sp.authorName}</div>
                          <div className="text-[9.5px] text-slate-500 dark:text-slate-400">
                            {sp.mediaType === 'video_link' ? 'Video trên VinaBook' : 'Bài viết trên VinaBook'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Media Preview (Direct Video / YouTube Video / Photo) */}
                    {sp.mediaType === 'video_link' && sp.mediaUrl && (
                      <div className="bg-black relative">
                        {directVideo ? (
                          <video
                            src={sp.mediaUrl}
                            autoPlay
                            loop
                            muted={muted}
                            playsInline
                            controls
                            onPlay={() => setPaused(false)}
                            className="w-full max-h-56 object-contain bg-black"
                          />
                        ) : ytId ? (
                          playingYoutube ? (
                            <div className="aspect-video w-full">
                              <iframe
                                src={`https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0`}
                                title={sp.mediaCaption || 'Video VinaBook'}
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                allowFullScreen
                                className="w-full h-full border-0"
                              />
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setPlayingYoutube(true);
                                setPaused(true);
                              }}
                              className="relative block w-full aspect-video overflow-hidden group"
                              title="Nhấn để phát video ngay trong Tin 24h"
                            >
                              <img
                                src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`}
                                alt={sp.mediaCaption || 'Video YouTube'}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                              />
                              <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                <span className="w-12 h-12 rounded-full bg-rose-600/95 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                                  <Play className="w-5 h-5 fill-white ml-0.5" />
                                </span>
                              </span>
                            </button>
                          )
                        ) : (
                          <div className="p-5 flex flex-col items-center justify-center gap-2 text-white text-center bg-slate-900">
                            <Film className="w-7 h-7 text-rose-400" />
                            <div className="text-xs font-bold line-clamp-1">
                              {sp.mediaCaption || 'Video chia sẻ từ VinaBook'}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {sp.mediaType !== 'video_link' && cardPhoto && (
                      <div className="bg-slate-100 dark:bg-slate-950">
                        <img
                          src={cardPhoto}
                          alt={sp.mediaCaption || sp.authorName}
                          referrerPolicy="no-referrer"
                          className="w-full max-h-52 object-cover"
                        />
                      </div>
                    )}

                    {/* Post Excerpt */}
                    {(sp.excerpt || sp.mediaCaption) && (
                      <div className="px-3 py-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed line-clamp-4">
                        {sp.excerpt || sp.mediaCaption}
                      </div>
                    )}
                  </div>

                  {/* Jump to Original Post / Video CTA */}
                  {onJumpToPost && sp.postId && (
                    <div className="flex justify-center">
                      <button
                        type="button"
                        onClick={() => {
                          setViewingIndex(null);
                          onJumpToPost(sp.postId);
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white text-slate-900 hover:bg-blue-50 text-xs font-extrabold shadow-lg transition-transform hover:scale-105"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                        <span>{sp.mediaType === 'video_link' ? 'Xem video gốc' : 'Xem bài viết gốc'}</span>
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                activeViewingStory.text && (
                  <div className="relative z-10 text-center px-3 py-4">
                    <p className="text-white text-base font-bold leading-snug drop-shadow">
                      {activeViewingStory.text}
                    </p>
                  </div>
                )
              )}

              {/* Bottom Navigation Controls */}
              <div className="relative z-10 flex items-center justify-between text-[11px] text-white/85">
                <button
                  type="button"
                  disabled={viewingIndex === 0}
                  onClick={() => setViewingIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                  className="px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/55 disabled:opacity-30"
                >
                  ← Trước
                </button>
                <span className="tabular-nums font-semibold">
                  {(viewingIndex ?? 0) + 1} / {activeStories.length}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setViewingIndex((i) =>
                      i !== null && i + 1 < activeStories.length ? i + 1 : null
                    )
                  }
                  className="px-2.5 py-1 rounded-lg bg-black/35 hover:bg-black/55"
                >
                  Tiếp →
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </>
  );
};
