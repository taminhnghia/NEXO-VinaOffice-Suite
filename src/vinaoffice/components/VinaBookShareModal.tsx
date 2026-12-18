import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  Globe,
  Link2,
  Lock,
  Mail,
  MessageSquare,
  Play,
  QrCode,
  Repeat2,
  Send,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type { SocialPostItem } from '../types';
import { buildToolShareUrl, copyTextReliably } from '../utils/licenseTrialEngine';
import { extractStoryYoutubeId, STORY_BG_OPTIONS } from './VinaBookStoriesBar';

export interface ShareFriendTarget {
  uid: string;
  name: string;
  avatar?: string;
  online?: boolean;
}

export interface ShareChannelTarget {
  id: string;
  labelVi: string;
}

export interface ShareToStoryOptions {
  excerpt: string;
  note: string;
  bgClass: string;
}

interface VinaBookShareModalProps {
  post: SocialPostItem;
  postPlainBody: string;
  postPreviewImage?: string;
  user: User | null;
  friends: ShareFriendTarget[];
  communityChannels: ShareChannelTarget[];
  onRepostToFeed: (
    originalPost: SocialPostItem,
    caption: string,
    audience: 'public' | 'friends' | 'private'
  ) => Promise<boolean>;
  onSendToFriendChat: (
    friend: ShareFriendTarget,
    originalPost: SocialPostItem,
    excerpt: string
  ) => Promise<boolean>;
  onSendToCommunityChat: (
    channelId: string,
    channelLabel: string,
    originalPost: SocialPostItem,
    excerpt: string
  ) => Promise<boolean>;
  onShareToStory: (originalPost: SocialPostItem, options: ShareToStoryOptions) => void;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export const VinaBookShareModal: React.FC<VinaBookShareModalProps> = ({
  post,
  postPlainBody,
  postPreviewImage,
  user,
  friends,
  communityChannels,
  onRepostToFeed,
  onSendToFriendChat,
  onSendToCommunityChat,
  onShareToStory,
  onSignIn,
  onNotify,
  onClose,
}) => {
  const [caption, setCaption] = useState('');
  const [audience, setAudience] = useState<'public' | 'friends' | 'private'>('public');
  const [reposting, setReposting] = useState(false);
  const [showStoryStudio, setShowStoryStudio] = useState(false);
  const [storyNote, setStoryNote] = useState('');
  const [storyBgClass, setStoryBgClass] = useState(STORY_BG_OPTIONS[0].cls);
  const [sentIds, setSentIds] = useState<Record<string, boolean>>({});
  const [sendingId, setSendingId] = useState<string>('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedQuote, setCopiedQuote] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const shareUrl = useMemo(
    () => buildToolShareUrl({ section: 'vinabook', tab: 'feed', post: post.id }),
    [post.id]
  );

  const excerpt = useMemo(() => {
    const clean = (postPlainBody || post.mediaCaption || 'Bài viết chia sẻ trên VinaBook')
      .replace(/\s+/g, ' ')
      .trim();
    return clean.length > 160 ? `${clean.slice(0, 157)}...` : clean;
  }, [postPlainBody, post.mediaCaption]);

  const ytId = useMemo(
    () => (post.mediaType === 'video_link' ? extractStoryYoutubeId(post.mediaUrl) : null),
    [post.mediaType, post.mediaUrl]
  );
  const storyCardImg =
    (post.mediaType === 'image' ? post.mediaDataUrl || post.mediaUrl : undefined) ||
    postPreviewImage ||
    (ytId ? `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg` : undefined);

  const quoteCopyText = useMemo(
    () => `📌 ${post.authorName} chia sẻ trên VinaBook:\n"${excerpt}"\n\nXem bài viết: ${shareUrl}`,
    [post.authorName, excerpt, shareUrl]
  );

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!showQr) return;
    let mounted = true;
    QRCode.toDataURL(shareUrl, { width: 220, margin: 1 })
      .then((url) => {
        if (mounted) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, [showQr, shareUrl]);

  const handleCopyLink = async () => {
    const ok = await copyTextReliably(shareUrl);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2400);
    onNotify(
      ok
        ? 'Đã sao chép liên kết bài viết VinaBook!'
        : 'Hãy chọn ô liên kết bên trên và nhấn Ctrl+C để sao chép.'
    );
  };

  const handleCopyQuote = async () => {
    await copyTextReliably(quoteCopyText);
    setCopiedQuote(true);
    window.setTimeout(() => setCopiedQuote(false), 2400);
    onNotify('Đã sao chép trích dẫn bài viết kèm đường dẫn!');
  };

  const handleNativeShare = async () => {
    if (!canNativeShare) return;
    try {
      await navigator.share({
        title: `${post.authorName} trên VinaBook`,
        text: excerpt,
        url: shareUrl,
      });
      onNotify('Đã mở bảng chia sẻ hệ thống!');
    } catch {
      // user cancelled native share sheet
    }
  };

  const handleRepost = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setReposting(true);
    try {
      const ok = await onRepostToFeed(post, caption.trim(), audience);
      if (ok) {
        onClose();
      }
    } finally {
      setReposting(false);
    }
  };

  const handleSendFriend = async (friend: ShareFriendTarget) => {
    if (!user) {
      onSignIn();
      return;
    }
    setSendingId(`f_${friend.uid}`);
    try {
      const ok = await onSendToFriendChat(friend, post, excerpt);
      if (ok) setSentIds((prev) => ({ ...prev, [`f_${friend.uid}`]: true }));
    } finally {
      setSendingId('');
    }
  };

  const handleSendChannel = async (ch: ShareChannelTarget) => {
    if (!user) {
      onSignIn();
      return;
    }
    setSendingId(`c_${ch.id}`);
    try {
      const ok = await onSendToCommunityChat(ch.id, ch.labelVi, post, excerpt);
      if (ok) setSentIds((prev) => ({ ...prev, [`c_${ch.id}`]: true }));
    } finally {
      setSendingId('');
    }
  };

  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${post.authorName} trên VinaBook: ${excerpt}`);

  const externalChannels = [
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      cls: 'bg-[#1877F2] hover:bg-[#166FE5] text-white',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
      cls: 'bg-[#0088CC] hover:bg-[#0077B5] text-white',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
      cls: 'bg-[#0A66C2] hover:bg-[#004182] text-white',
    },
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
      cls: 'bg-slate-900 hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 text-white',
    },
    {
      id: 'email',
      label: 'Email',
      href: `mailto:?subject=${encodeURIComponent(`Bài viết từ ${post.authorName} trên VinaBook`)}&body=${encodeURIComponent(quoteCopyText)}`,
      cls: 'bg-emerald-600 hover:bg-emerald-700 text-white',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              <Share2 className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Chia sẻ bài viết</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Section 1: Repost to VinaBook Feed (Like Facebook Share Now / Write Post) */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                {user?.photoURL ? (
                  <img src={user.photoURL} alt={user.displayName || ''} className="w-8 h-8 rounded-full object-cover" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center">
                    {(user?.displayName || 'V').slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">
                    {user?.displayName || 'Chia sẻ lên Bảng tin VinaBook'}
                  </div>
                  <div className="flex items-center gap-1 mt-0.5">
                    {(
                      [
                        { id: 'public', label: 'Công khai', Icon: Globe },
                        { id: 'friends', label: 'Bạn bè', Icon: Users },
                        { id: 'private', label: 'Chỉ mình tôi', Icon: Lock },
                      ] as const
                    ).map((opt) => {
                      const Icon = opt.Icon;
                      const active = audience === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAudience(opt.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                            active
                              ? 'bg-blue-600 text-white'
                              : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <Icon className="w-2.5 h-2.5" />
                          <span>{opt.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              placeholder="Hãy nói gì đó về nội dung này... (có thể để trống để chia sẻ nhanh)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />

            {/* Quoted Post Mini Preview */}
            <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-slate-700 dark:text-slate-200">
                <span>Bài gốc của {post.authorName}</span>
                {post.mediaType === 'video_link' && (
                  <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                    Video đính kèm
                  </span>
                )}
                {post.mediaType === 'image' && (
                  <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                    Ảnh đính kèm
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{excerpt}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={reposting}
                onClick={() => void handleRepost()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Repeat2 className="w-3.5 h-3.5" />
                <span>{reposting ? 'Đang chia sẻ...' : 'Chia sẻ ngay lên Bảng tin'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    onSignIn();
                    return;
                  }
                  setShowStoryStudio((v) => !v);
                }}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-colors ${
                  showStoryStudio
                    ? 'bg-violet-700 text-white ring-2 ring-violet-300 dark:ring-violet-700'
                    : 'bg-violet-600 hover:bg-violet-700 text-white'
                }`}
                title="Chia sẻ bài viết hoặc video lên thanh Tin 24h VinaBook"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{showStoryStudio ? 'Ẩn khung Tin 24h' : 'Chia sẻ lên Tin 24h'}</span>
              </button>
            </div>

            {/* Facebook-Style 24h Story Composer Preview (for both Posts & Videos) */}
            {showStoryStudio && (
              <div className="pt-2.5 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>
                      {post.mediaType === 'video_link'
                        ? 'Tùy chỉnh Tin 24h chia sẻ Video (hiển thị 24 giờ)'
                        : 'Tùy chỉnh Tin 24h chia sẻ Bài viết (hiển thị 24 giờ)'}
                    </span>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  {/* Live 9:16 Story Preview */}
                  <div
                    className={`sm:col-span-5 rounded-xl p-2.5 h-56 flex flex-col justify-between overflow-hidden shadow-inner ${storyBgClass}`}
                  >
                    <div className="flex items-center gap-1.5 text-white">
                      <div className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center text-[9px] font-bold overflow-hidden shrink-0">
                        {user?.photoURL ? (
                          <img src={user.photoURL} alt="" className="w-full h-full object-cover" />
                        ) : (
                          (user?.displayName || 'B').slice(0, 1).toUpperCase()
                        )}
                      </div>
                      <span className="text-[9.5px] font-bold truncate">
                        {user?.displayName || 'Tin của bạn'}
                      </span>
                    </div>

                    <div className="space-y-1.5 my-auto">
                      {storyNote.trim() && (
                        <div className="rounded-lg bg-black/45 px-2 py-1 text-center text-[9.5px] font-bold text-white line-clamp-2">
                          {storyNote.trim()}
                        </div>
                      )}
                      <div className="rounded-xl bg-white text-slate-900 shadow-lg overflow-hidden">
                        <div className="px-2 py-1 border-b border-slate-100 flex items-center gap-1">
                          <span className="text-[8.5px] font-extrabold truncate">{post.authorName}</span>
                          {post.mediaType === 'video_link' && (
                            <span className="text-[8px] font-bold text-rose-600 shrink-0">· Video</span>
                          )}
                        </div>
                        {storyCardImg ? (
                          <div className="relative h-20 bg-slate-900">
                            <img
                              src={storyCardImg}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                            {post.mediaType === 'video_link' && (
                              <span className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                <span className="w-7 h-7 rounded-full bg-rose-600 text-white flex items-center justify-center">
                                  <Play className="w-3.5 h-3.5 fill-white ml-0.5" />
                                </span>
                              </span>
                            )}
                          </div>
                        ) : post.mediaType === 'video_link' ? (
                          <div className="h-16 bg-slate-900 text-white flex items-center justify-center gap-1 text-[9px] font-bold">
                            <Film className="w-3.5 h-3.5 text-rose-400" />
                            <span>Video đính kèm</span>
                          </div>
                        ) : null}
                        <div className="px-2 py-1.5 text-[8.5px] text-slate-600 line-clamp-2 leading-tight">
                          {excerpt}
                        </div>
                      </div>
                    </div>

                    <div className="text-center text-[8px] font-bold text-white/85">
                      {post.mediaType === 'video_link' ? 'Xem video gốc ↗' : 'Xem bài viết gốc ↗'}
                    </div>
                  </div>

                  {/* Story Customization Controls */}
                  <div className="sm:col-span-7 space-y-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Lời nhắn hiện trên Tin 24h (tùy chọn):
                      </label>
                      <textarea
                        value={storyNote}
                        onChange={(e) => setStoryNote(e.target.value)}
                        rows={2}
                        maxLength={140}
                        placeholder={
                          post.mediaType === 'video_link'
                            ? 'VD: Video quá hay, cả nhà xem thử nhé! 🔥'
                            : 'VD: Bài viết rất hữu ích, lưu lại ngay ✨'
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-1 focus:ring-violet-500 resize-none"
                      />
                    </div>

                    <div>
                      <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Chọn màu nền Tin 24h:
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {STORY_BG_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setStoryBgClass(opt.cls)}
                            title={opt.label}
                            className={`w-6 h-6 rounded-full ${opt.cls} transition-transform ${
                              storyBgClass === opt.cls
                                ? 'ring-2 ring-violet-600 ring-offset-1 scale-110'
                                : 'opacity-80 hover:opacity-100'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onShareToStory(post, {
                          excerpt,
                          note: storyNote.trim(),
                          bgClass: storyBgClass,
                        });
                        onClose();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold shadow-xs"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {post.mediaType === 'video_link'
                          ? 'Đăng Video lên Tin 24h ngay'
                          : 'Đăng Bài viết lên Tin 24h ngay'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Section 2: Send via VinaChat (Friends + Community Rooms) */}
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
              <span>Gửi qua VinaChat</span>
            </div>
            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {friends.map((f) => {
                const key = `f_${f.uid}`;
                const sent = Boolean(sentIds[key]);
                return (
                  <div
                    key={f.uid}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {f.avatar ? (
                        <img src={f.avatar} alt={f.name} className="w-7 h-7 rounded-full object-cover shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                          {f.name.slice(0, 1).toUpperCase()}
                        </div>
                      )}
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                        {f.name}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={sent || sendingId === key}
                      onClick={() => void handleSendFriend(f)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                        sent
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-blue-600 hover:bg-blue-700 text-white'
                      }`}
                    >
                      {sent ? <Check className="w-3 h-3" /> : <Send className="w-3 h-3" />}
                      <span>{sent ? 'Đã gửi' : sendingId === key ? 'Đang gửi...' : 'Gửi'}</span>
                    </button>
                  </div>
                );
              })}
              {communityChannels.map((ch) => {
                const key = `c_${ch.id}`;
                const sent = Boolean(sentIds[key]);
                return (
                  <div
                    key={ch.id}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
                  >
                    <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate">
                      # {ch.labelVi}
                    </div>
                    <button
                      type="button"
                      disabled={sent || sendingId === key}
                      onClick={() => void handleSendChannel(ch)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold shrink-0 ${
                        sent
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-900 dark:bg-slate-700 hover:bg-slate-800 text-white'
                      }`}
                    >
                      {sent ? <Check className="w-3 h-3" /> : <Send className="w-3 h-3" />}
                      <span>{sent ? 'Đã gửi' : sendingId === key ? 'Đang gửi...' : 'Gửi phòng'}</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 3: Copy Direct Link, Quote, QR & External Platforms */}
          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Chia sẻ liên kết &amp; Mạng xã hội khác</span>
            </div>

            <div className="flex items-center gap-1.5">
              <input
                readOnly
                value={shareUrl}
                onFocus={(e) => e.currentTarget.select()}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-mono text-slate-600 dark:text-slate-300"
              />
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 transition-colors ${
                  copiedLink
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 hover:opacity-90'
                }`}
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Đã chép' : 'Sao chép'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handleCopyQuote()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700"
              >
                {copiedQuote ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedQuote ? 'Đã chép trích dẫn' : 'Chép trích dẫn'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold ${
                  showQr
                    ? 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-300 text-indigo-700 dark:text-indigo-300'
                    : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                <QrCode className="w-3.5 h-3.5" />
                <span>Mã QR bài viết</span>
              </button>

              {canNativeShare && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-blue-700 dark:text-blue-300"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Chia sẻ nhanh (Hệ thống)</span>
                </button>
              )}

              <button
                type="button"
                onClick={async () => {
                  await copyTextReliably(quoteCopyText);
                  onNotify('Đã sao chép nội dung & link — bạn có thể dán thẳng vào Zalo!');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0068FF] hover:bg-[#0057D9] text-white text-[11px] font-bold"
              >
                <span>Zalo (Chép dán)</span>
              </button>

              {externalChannels.map((ch) => (
                <a
                  key={ch.id}
                  href={ch.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold ${ch.cls}`}
                >
                  {ch.id === 'email' ? <Mail className="w-3 h-3" /> : <ExternalLink className="w-3 h-3" />}
                  <span>{ch.label}</span>
                </a>
              ))}
            </div>

            {showQr && qrDataUrl && (
              <div className="flex flex-col items-center gap-2 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                <img src={qrDataUrl} alt="QR bài viết VinaBook" className="w-40 h-40 rounded-lg bg-white p-1.5 border border-slate-200" />
                <a
                  href={qrDataUrl}
                  download={`vinabook-post-${post.id.slice(0, 8)}.png`}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-bold"
                >
                  <Download className="w-3 h-3" />
                  <span>Tải ảnh QR</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
