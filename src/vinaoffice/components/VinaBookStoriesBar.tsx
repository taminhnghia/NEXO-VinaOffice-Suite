import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Image as ImageIcon, Plus, Send, Trash2, X } from 'lucide-react';

export interface VinaBookStoryItem {
  id: string;
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  bgClass: string;
  imageDataUrl?: string;
  createdAt: number;
  expiresAt: number;
}

const STORY_STORAGE_KEY = 'vinaoffice_vinabook_stories_24h_v1';
const STORY_TTL_MS = 24 * 60 * 60 * 1000;

const STORY_BG_OPTIONS: { id: string; label: string; cls: string }[] = [
  { id: 'ocean', label: 'Xanh Dương', cls: 'bg-gradient-to-br from-blue-600 via-indigo-600 to-cyan-500' },
  { id: 'emerald', label: 'Ngọc Lục', cls: 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600' },
  { id: 'sunset', label: 'Hoàng Hôn', cls: 'bg-gradient-to-br from-rose-500 via-orange-500 to-amber-400' },
  { id: 'royal', label: 'Tím Khói', cls: 'bg-gradient-to-br from-violet-700 via-purple-600 to-fuchsia-500' },
  { id: 'slate', label: 'Tối Giản', cls: 'bg-gradient-to-br from-slate-900 via-slate-800 to-blue-950' },
];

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
    // ignore quota
  }
}

export function appendSharedPostStory(params: {
  authorUid: string;
  authorName: string;
  authorPhoto: string;
  text: string;
  imageDataUrl?: string;
}): void {
  const now = Date.now();
  const next: VinaBookStoryItem = {
    id: `story_${now}_${Math.random().toString(36).slice(2, 6)}`,
    authorUid: params.authorUid,
    authorName: params.authorName,
    authorPhoto: params.authorPhoto,
    text: params.text.slice(0, 220),
    bgClass: STORY_BG_OPTIONS[3].cls,
    imageDataUrl: params.imageDataUrl || undefined,
    createdAt: now,
    expiresAt: now + STORY_TTL_MS,
  };
  saveStories([next, ...loadActiveStories()]);
}

interface VinaBookStoriesBarProps {
  user: User | null;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}

export const VinaBookStoriesBar: React.FC<VinaBookStoriesBarProps> = ({
  user,
  onSignIn,
  onNotify,
}) => {
  const [stories, setStories] = useState<VinaBookStoryItem[]>(() => loadActiveStories());
  const [showCreator, setShowCreator] = useState(false);
  const [viewingIndex, setViewingIndex] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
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

  // Auto-advance Story Viewer progress bar
  useEffect(() => {
    if (viewingIndex === null) return;
    setProgress(0);
    const stepMs = 60;
    const totalMs = 5500;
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
  }, [viewingIndex, activeStories.length]);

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

  const activeViewingStory = viewingIndex !== null ? activeStories[viewingIndex] || null : null;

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
          className="shrink-0 w-24 h-32 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-blue-500 hover:bg-blue-50/40 dark:hover:bg-blue-950/20 flex flex-col items-center justify-center gap-1.5 p-2 transition-colors"
        >
          <span className="w-8 h-8 rounded-full bg-blue-600 text-white flex items-center justify-center shadow-xs">
            <Plus className="w-4 h-4" />
          </span>
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight">
            Tạo Tin 24h
          </span>
        </button>

        {/* Active Stories */}
        {activeStories.map((st, idx) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setViewingIndex(idx)}
            className={`relative shrink-0 w-24 h-32 rounded-xl overflow-hidden text-left p-2 flex flex-col justify-between shadow-xs group ${
              st.imageDataUrl ? 'bg-slate-900' : st.bgClass
            }`}
          >
            {st.imageDataUrl && (
              <img
                src={st.imageDataUrl}
                alt={st.authorName}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-black/25 pointer-events-none" />
            <div className="relative z-10 w-7 h-7 rounded-full ring-2 ring-blue-500 bg-white overflow-hidden flex items-center justify-center text-[10px] font-bold text-blue-700">
              {st.authorPhoto ? (
                <img src={st.authorPhoto} alt={st.authorName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
              ) : (
                st.authorName.slice(0, 1).toUpperCase()
              )}
            </div>
            <div className="relative z-10">
              {st.text && (
                <div className="text-[10px] text-white/95 line-clamp-2 leading-tight mb-0.5 font-medium">
                  {st.text}
                </div>
              )}
              <div className="text-[10px] font-bold text-white truncate">{st.authorName}</div>
            </div>
          </button>
        ))}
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

      {/* Full-Screen Story Viewer */}
      {activeViewingStory && (
        <div
          className="fixed inset-0 z-[150] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setViewingIndex(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-sm h-[76vh] max-h-[640px] rounded-2xl overflow-hidden shadow-2xl flex flex-col justify-between p-4 ${
              activeViewingStory.imageDataUrl ? 'bg-slate-950' : activeViewingStory.bgClass
            }`}
          >
            {activeViewingStory.imageDataUrl && (
              <img
                src={activeViewingStory.imageDataUrl}
                alt={activeViewingStory.authorName}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/70 pointer-events-none" />

            {/* Top Progress + Author */}
            <div className="relative z-10 space-y-2.5">
              <div className="h-1 w-full rounded-full bg-white/30 overflow-hidden">
                <div
                  className="h-full bg-white transition-all duration-75"
                  style={{ width: `${Math.min(100, progress)}%` }}
                />
              </div>
              <div className="flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-white/20 overflow-hidden flex items-center justify-center text-xs font-bold shrink-0">
                    {activeViewingStory.authorPhoto ? (
                      <img src={activeViewingStory.authorPhoto} alt={activeViewingStory.authorName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                    ) : (
                      activeViewingStory.authorName.slice(0, 1).toUpperCase()
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{activeViewingStory.authorName}</div>
                    <div className="text-[10px] text-white/75">
                      {new Date(activeViewingStory.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  {user?.uid === activeViewingStory.authorUid && (
                    <button
                      type="button"
                      onClick={() => handleDeleteStory(activeViewingStory.id)}
                      className="p-1.5 rounded-lg bg-black/30 hover:bg-rose-600 text-white"
                      title="Xóa Tin"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setViewingIndex(null)}
                    className="p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Center/Bottom Text */}
            {activeViewingStory.text && (
              <div className="relative z-10 text-center px-3 py-4">
                <p className="text-white text-base font-bold leading-snug drop-shadow">
                  {activeViewingStory.text}
                </p>
              </div>
            )}

            <div className="relative z-10 flex items-center justify-between text-[11px] text-white/80">
              <button
                type="button"
                disabled={viewingIndex === 0}
                onClick={() => setViewingIndex((i) => (i !== null && i > 0 ? i - 1 : i))}
                className="px-2.5 py-1 rounded-lg bg-black/30 disabled:opacity-30"
              >
                ← Trước
              </button>
              <span className="tabular-nums">
                {(viewingIndex ?? 0) + 1} / {activeStories.length}
              </span>
              <button
                type="button"
                onClick={() =>
                  setViewingIndex((i) =>
                    i !== null && i + 1 < activeStories.length ? i + 1 : null
                  )
                }
                className="px-2.5 py-1 rounded-lg bg-black/30"
              >
                Tiếp →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
