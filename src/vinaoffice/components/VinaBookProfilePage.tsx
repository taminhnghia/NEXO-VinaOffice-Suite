import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Award,
  Briefcase,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  Edit3,
  Globe,
  Home,
  Image as ImageIcon,
  Layers,
  Link2,
  MapPin,
  MessageCircle,
  Palette,
  Phone,
  Pin,
  Plus,
  QrCode,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import type {
  CommunityTemplateItem,
  SocialPostItem,
} from '../types';
import {
  type LightboxPhotoPayload,
  parseVinaBookContent,
  VinaBookRichText,
} from './VinaBookRichHelpers';
import { buildToolShareUrl } from '../utils/licenseTrialEngine';

export type AvailabilityStatusId = 'available' | 'focus' | 'meeting' | 'away';

export interface MemberPersonalProfileMeta {
  headline: string;
  bio: string;
  work: string;
  location: string;
  hometown: string;
  website: string;
  phone: string;
  skills: string[];
  availability: AvailabilityStatusId;
  pinnedPostId: string;
  coverGradient: string;
  coverImageUrl: string;
}

const AVAILABILITY_OPTIONS: {
  id: AvailabilityStatusId;
  label: string;
  accentText: string;
  dotColor: string;
}[] = [
  { id: 'available', label: 'Sẵn sàng cộng tác', accentText: 'text-emerald-700 dark:text-emerald-400', dotColor: 'bg-emerald-500' },
  { id: 'focus', label: 'Đang tập trung xử lý tài liệu', accentText: 'text-blue-700 dark:text-blue-400', dotColor: 'bg-blue-500' },
  { id: 'meeting', label: 'Đang họp / trao đổi', accentText: 'text-amber-700 dark:text-amber-400', dotColor: 'bg-amber-500' },
  { id: 'away', label: 'Ngoài văn phòng', accentText: 'text-slate-500 dark:text-slate-400', dotColor: 'bg-slate-400' },
];

const COVER_PRESETS: { id: string; label: string; cls: string }[] = [
  { id: 'ocean', label: 'Đại dương', cls: 'bg-gradient-to-r from-slate-900 via-blue-800 to-cyan-700' },
  { id: 'emerald', label: 'Ngọc lục bảo', cls: 'bg-gradient-to-r from-emerald-900 via-teal-700 to-emerald-600' },
  { id: 'sunset', label: 'Hoàng hôn', cls: 'bg-gradient-to-r from-rose-700 via-orange-600 to-amber-500' },
  { id: 'royal', label: 'Tím Hoàng gia', cls: 'bg-gradient-to-r from-indigo-950 via-violet-800 to-purple-700' },
  { id: 'obsidian', label: 'Đêm doanh nhân', cls: 'bg-gradient-to-r from-slate-950 via-slate-800 to-blue-950' },
  { id: 'steel', label: 'Bạch kim tối giản', cls: 'bg-gradient-to-r from-slate-700 via-slate-600 to-slate-500' },
];

const PROFILE_STORAGE_PREFIX = 'vinaoffice_member_profile_v2_';

export function loadMemberProfileMeta(uid: string): MemberPersonalProfileMeta {
  const defaults: MemberPersonalProfileMeta = {
    headline: 'Chuyên gia Văn phòng số · VinaOffice AI',
    bio: 'Chia sẻ biểu mẫu thực chiến, mẹo bảng tính & kết nối cộng tác chuyên nghiệp trên VinaBook.',
    work: 'VinaOffice AI Workspace',
    location: 'Việt Nam',
    hometown: '',
    website: 'https://www.vinaoffice.asia/',
    phone: '',
    skills: ['Soạn thảo Công văn & Hợp đồng', 'Phân tích Dữ liệu Bảng tính', 'Thuyết trình Điều hành'],
    availability: 'available',
    pinnedPostId: '',
    coverGradient: 'ocean',
    coverImageUrl: '',
  };
  try {
    const raw =
      localStorage.getItem(`${PROFILE_STORAGE_PREFIX}${uid}`) ||
      localStorage.getItem(`vinaoffice_member_profile_v1_${uid}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<MemberPersonalProfileMeta>;
    return {
      ...defaults,
      ...parsed,
      skills: Array.isArray(parsed.skills) ? parsed.skills : defaults.skills,
    };
  } catch {
    return defaults;
  }
}

export function saveMemberProfileMeta(uid: string, meta: MemberPersonalProfileMeta): void {
  try {
    localStorage.setItem(`${PROFILE_STORAGE_PREFIX}${uid}`, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export interface ProfileTargetMember {
  uid: string;
  name: string;
  photo: string;
  email?: string;
  planLabel?: string;
}

interface VinaBookProfilePageProps {
  member: ProfileTargetMember;
  currentUser: User | null;
  posts: { post: SocialPostItem; isPrivateLocal: boolean }[];
  friends: { uid: string; name: string; photo: string }[];
  templates: CommunityTemplateItem[];
  friendStatus: 'none' | 'pending_out' | 'pending_in' | 'friends';
  friendReqId?: string;
  onBackToFeed: () => void;
  onOpenComposerOnFeed: () => void;
  onSendFriendReq: (target: { uid: string; name: string; photo: string }) => void;
  onCancelFriendReq: (reqId: string) => void;
  onRespondFriendReq: (reqId: string, decision: 'accepted' | 'rejected') => void;
  onStartDm: (target: { uid: string; name: string; avatar?: string }) => void;
  onStartCall?: (target: { uid: string; name: string; avatar?: string }, mode: 'audio' | 'video') => void;
  onSelectProfile: (target: ProfileTargetMember) => void;
  onOpenLightbox: (photo: LightboxPhotoPayload) => void;
  onCloneTemplate?: (tpl: CommunityTemplateItem) => void;
  renderPostCard: (entry: { post: SocialPostItem; isPrivateLocal: boolean }) => React.ReactNode;
  onNotify: (msg: string) => void;
}

export const VinaBookProfilePage: React.FC<VinaBookProfilePageProps> = ({
  member,
  currentUser,
  posts,
  friends,
  templates,
  friendStatus,
  friendReqId,
  onBackToFeed,
  onOpenComposerOnFeed,
  onSendFriendReq,
  onCancelFriendReq,
  onRespondFriendReq,
  onStartDm,
  onStartCall,
  onSelectProfile,
  onOpenLightbox,
  onCloneTemplate,
  renderPostCard,
  onNotify,
}) => {
  const isMe = Boolean(currentUser && currentUser.uid === member.uid);
  const [subTab, setSubTab] = useState<'posts' | 'about' | 'friends' | 'photos' | 'templates'>('posts');
  const [meta, setMeta] = useState<MemberPersonalProfileMeta>(() => loadMemberProfileMeta(member.uid));
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCoverPicker, setShowCoverPicker] = useState(false);
  const [showQrCardModal, setShowQrCardModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [draftMeta, setDraftMeta] = useState<MemberPersonalProfileMeta>(meta);
  const [newSkillText, setNewSkillText] = useState('');
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const loaded = loadMemberProfileMeta(member.uid);
    setMeta(loaded);
    setDraftMeta(loaded);
    setSubTab('posts');
  }, [member.uid]);

  const profileShareUrl = useMemo(() => {
    const base = buildToolShareUrl({ section: 'vinabook', tab: 'feed' });
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}profile=${encodeURIComponent(member.uid)}`;
  }, [member.uid]);

  useEffect(() => {
    if (!showQrCardModal) return;
    let active = true;
    QRCode.toDataURL(profileShareUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showQrCardModal, profileShareUrl]);

  const memberPosts = useMemo(
    () => posts.filter((e) => e.post.authorId === member.uid),
    [posts, member.uid]
  );

  const pinnedEntry = useMemo(
    () => memberPosts.find((e) => e.post.id === meta.pinnedPostId) || null,
    [memberPosts, meta.pinnedPostId]
  );

  const regularMemberPosts = useMemo(
    () => memberPosts.filter((e) => e.post.id !== meta.pinnedPostId),
    [memberPosts, meta.pinnedPostId]
  );

  const totalReactionsReceived = useMemo(
    () => memberPosts.reduce((sum, e) => sum + (e.post.likesCount || 0), 0),
    [memberPosts]
  );

  const memberPhotos = useMemo(() => {
    const list: LightboxPhotoPayload[] = [];
    memberPosts.forEach(({ post }) => {
      const parsed = parseVinaBookContent(post.content);
      const src = post.mediaDataUrl || (post.mediaType === 'image' ? post.mediaUrl : '');
      if (post.mediaType === 'image' && src) {
        list.push({
          src,
          caption: post.mediaCaption || parsed.body.slice(0, 120),
          authorName: post.authorName,
          authorPhoto: post.authorPhoto,
          createdAt: post.createdAt,
        });
      }
      if (parsed.meta.inlineImages) {
        Object.values(parsed.meta.inlineImages).forEach((img) => {
          if (img?.src) {
            list.push({
              src: img.src,
              caption: img.caption || post.mediaCaption || 'Ảnh trong bài viết VinaBook',
              authorName: post.authorName,
              authorPhoto: post.authorPhoto,
              createdAt: post.createdAt,
            });
          }
        });
      }
    });
    return list;
  }, [memberPosts]);

  const memberTemplates = useMemo(
    () => templates.filter((t) => t.authorId === member.uid),
    [templates, member.uid]
  );

  const coverPreset = COVER_PRESETS.find((c) => c.id === meta.coverGradient) || COVER_PRESETS[0];
  const currentAvail =
    AVAILABILITY_OPTIONS.find((a) => a.id === meta.availability) || AVAILABILITY_OPTIONS[0];

  const updateMeta = (next: MemberPersonalProfileMeta) => {
    setMeta(next);
    setDraftMeta(next);
    saveMemberProfileMeta(member.uid, next);
  };

  const handleSaveProfile = () => {
    updateMeta(draftMeta);
    setShowEditModal(false);
    onNotify('Đã lưu thông tin Trang cá nhân & Hồ sơ năng lực!');
  };

  const handleTogglePinPost = (postId: string) => {
    if (!isMe) return;
    const nextPinned = meta.pinnedPostId === postId ? '' : postId;
    updateMeta({ ...meta, pinnedPostId: nextPinned });
    onNotify(nextPinned ? 'Đã ghim bài viết nổi bật lên đầu Trang cá nhân!' : 'Đã bỏ ghim bài viết.');
  };

  const handleCopyProfileLink = async () => {
    try {
      await navigator.clipboard.writeText(profileShareUrl);
      onNotify('Đã sao chép đường dẫn Trang cá nhân VinaBook!');
    } catch {
      onNotify(profileShareUrl);
    }
  };

  const handleDownloadVCard = () => {
    const lines = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${member.name}`,
      meta.work ? `ORG:${meta.work}` : '',
      meta.headline ? `TITLE:${meta.headline}` : '',
      member.email ? `EMAIL:${member.email}` : '',
      meta.phone ? `TEL:${meta.phone}` : '',
      meta.website ? `URL:${meta.website}` : '',
      `NOTE:${meta.bio}`,
      'END:VCARD',
    ]
      .filter(Boolean)
      .join('\r\n');
    const blob = new Blob([lines], { type: 'text/vcard;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${member.name.replace(/\s+/g, '_')}_VinaOffice.vcf`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Đã tải danh thiếp điện tử (.vcf) — mở bằng danh bạ điện thoại để lưu ngay!');
  };

  const handleUploadCover = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 1440;
        let w = img.width;
        let h = img.height;
        if (w > maxW) {
          h = Math.round((h * maxW) / w);
          w = maxW;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        updateMeta({ ...meta, coverImageUrl: dataUrl });
        setShowCoverPicker(false);
        onNotify('Đã cập nhật ảnh bìa mới cho Trang cá nhân!');
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Clean Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Quay lại Bảng tin VinaBook</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQrCardModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Danh thiếp QR</span>
          </button>
          <button
            type="button"
            onClick={() => void handleCopyProfileLink()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sao chép link</span>
          </button>
        </div>
      </div>

      {/* Next-Gen Profile Hero Card — Zero Cover/Text Overlap */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        {/* 1. Cover Photo Area */}
        <div
          className={`relative h-40 sm:h-52 w-full ${meta.coverImageUrl ? 'bg-slate-900' : coverPreset.cls}`}
        >
          {meta.coverImageUrl && (
            <img
              src={meta.coverImageUrl}
              alt="Ảnh bìa trang cá nhân"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/45 via-transparent to-transparent pointer-events-none" />

          {isMe && (
            <div className="absolute right-4 bottom-3.5 flex items-center gap-2 z-20">
              <button
                type="button"
                onClick={() => setShowCoverPicker((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-900 text-xs font-semibold shadow-sm transition-colors"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Đổi ảnh bìa</span>
              </button>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadCover}
                className="hidden"
              />
            </div>
          )}

          {isMe && showCoverPicker && (
            <div className="absolute right-4 bottom-14 z-30 p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl w-64 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-800 dark:text-white">
                <span className="flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-blue-600" />
                  Chọn nền ảnh bìa
                </span>
                <button type="button" onClick={() => setShowCoverPicker(false)} className="text-slate-400 hover:text-slate-600">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {COVER_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      updateMeta({ ...meta, coverGradient: p.id, coverImageUrl: '' });
                      setShowCoverPicker(false);
                    }}
                    className={`h-9 rounded-lg ${p.cls} ${
                      !meta.coverImageUrl && meta.coverGradient === p.id
                        ? 'ring-2 ring-blue-600 ring-offset-1'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                    title={p.label}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="w-full py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center justify-center gap-1.5"
              >
                <ImageIcon className="w-3.5 h-3.5" />
                <span>Tải ảnh bìa từ máy</span>
              </button>
            </div>
          )}
        </div>

        {/* 2. Identity & Action Surface — Strictly Below Cover (Never Collides!) */}
        <div className="px-5 sm:px-7 pb-5">
          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
            {/* Left: Overlapping Avatar ONLY + Crisp Text Column Below Cover */}
            <div className="flex flex-col sm:flex-row sm:items-start gap-4 min-w-0">
              <div className="-mt-12 sm:-mt-16 relative z-10 w-24 h-24 sm:w-32 sm:h-32 rounded-full ring-4 ring-white dark:ring-slate-900 bg-blue-100 dark:bg-blue-950 overflow-hidden shadow-md shrink-0 flex items-center justify-center">
                {member.photo ? (
                  <img
                    src={member.photo}
                    alt={member.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-3xl sm:text-4xl font-extrabold text-blue-700 dark:text-blue-300">
                    {member.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
              </div>

              <div className="pt-1 sm:pt-3 min-w-0 space-y-1.5">
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white leading-tight">
                    {member.name}
                  </h2>
                  {member.planLabel && (
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                      · {member.planLabel}
                    </span>
                  )}
                </div>

                {meta.headline && (
                  <div className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200">
                    {meta.headline}
                  </div>
                )}

                <p className="text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 max-w-2xl leading-relaxed">
                  {meta.bio}
                </p>

                {/* Availability Status + Quantitative Profile Metrics (Unboxed Typographic Discipline) */}
                <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 pt-1 flex-wrap tabular-nums">
                  {isMe ? (
                    <select
                      value={meta.availability}
                      onChange={(e) =>
                        updateMeta({
                          ...meta,
                          availability: e.target.value as AvailabilityStatusId,
                        })
                      }
                      aria-label="Trạng thái làm việc"
                      className={`bg-transparent font-semibold cursor-pointer focus:outline-none ${currentAvail.accentText}`}
                    >
                      {AVAILABILITY_OPTIONS.map((opt) => (
                        <option key={opt.id} value={opt.id} className="text-slate-900 bg-white">
                          ● {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className={`font-semibold ${currentAvail.accentText}`}>
                      {currentAvail.label}
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{memberPosts.length}</strong> bài viết
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">
                      {isMe ? friends.length : Math.max(friends.length, 1)}
                    </strong>{' '}
                    bạn bè
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{memberPhotos.length}</strong> ảnh
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-slate-800 dark:text-slate-100">{totalReactionsReceived}</strong> tương tác
                  </span>
                  {memberTemplates.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>
                        <strong className="text-slate-800 dark:text-slate-100">{memberTemplates.length}</strong> mẫu chia sẻ
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Right: Clean Single-Line Action Buttons Seated Strictly Below Cover */}
            <div className="flex items-center gap-2 flex-wrap pt-1 sm:pt-3 shrink-0">
              {isMe ? (
                <>
                  <button
                    type="button"
                    onClick={onOpenComposerOnFeed}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Đăng bài mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMeta(meta);
                      setShowEditModal(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold transition-colors whitespace-nowrap"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Chỉnh sửa hồ sơ</span>
                  </button>
                </>
              ) : (
                <>
                  {friendStatus === 'none' && (
                    <button
                      type="button"
                      onClick={() =>
                        onSendFriendReq({ uid: member.uid, name: member.name, photo: member.photo })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>Thêm bạn bè</span>
                    </button>
                  )}
                  {friendStatus === 'pending_out' && friendReqId && (
                    <button
                      type="button"
                      onClick={() => onCancelFriendReq(friendReqId)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-xs font-semibold whitespace-nowrap"
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>Đã gửi lời mời</span>
                    </button>
                  )}
                  {friendStatus === 'pending_in' && friendReqId && (
                    <button
                      type="button"
                      onClick={() => onRespondFriendReq(friendReqId, 'accepted')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Đồng ý kết bạn</span>
                    </button>
                  )}
                  {friendStatus === 'friends' && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-semibold whitespace-nowrap">
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Bạn bè</span>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onStartDm({ uid: member.uid, name: member.name, avatar: member.photo })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold whitespace-nowrap"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-blue-600" />
                    <span>Nhắn tin</span>
                  </button>
                  {onStartCall && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          onStartCall({ uid: member.uid, name: member.name, avatar: member.photo }, 'audio')
                        }
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400"
                        title={`Gọi thoại với ${member.name}`}
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onStartCall({ uid: member.uid, name: member.name, avatar: member.photo }, 'video')
                        }
                        className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-blue-600 dark:text-blue-400"
                        title={`Gọi Video với ${member.name}`}
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>

          {/* 3. Navigation Tabs Strip */}
          <div className="mt-5 pt-2 border-t border-slate-200/80 dark:border-slate-800 flex items-center gap-1 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'posts', label: `Bài viết (${memberPosts.length})` },
                { id: 'about', label: 'Giới thiệu & Kỹ năng' },
                { id: 'friends', label: `Bạn bè (${isMe ? friends.length : Math.max(friends.length, 1)})` },
                { id: 'photos', label: `Ảnh (${memberPhotos.length})` },
                { id: 'templates', label: `Kho Mẫu (${memberTemplates.length})` },
              ] as const
            ).map((tab) => {
              const active = subTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubTab(tab.id)}
                  className={`px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition-colors relative shrink-0 ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                  {active && (
                    <span className="absolute left-3 right-3 bottom-0 h-0.5 rounded-full bg-blue-600 dark:bg-blue-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================== SUB-TAB: BÀI VIẾT (2-COLUMN EXECUTIVE TIMELINE) ===================== */}
      {subTab === 'posts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Intro + Skills + Photos + Friends */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Hồ sơ & Giới thiệu</h3>
                {isMe && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftMeta(meta);
                      setShowEditModal(true);
                    }}
                    className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Chỉnh sửa
                  </button>
                )}
              </div>

              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300">
                {meta.work && (
                  <div className="flex items-start gap-2">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      Làm việc tại <strong className="text-slate-900 dark:text-white">{meta.work}</strong>
                    </span>
                  </div>
                )}
                {meta.location && (
                  <div className="flex items-start gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      Sống tại <strong className="text-slate-900 dark:text-white">{meta.location}</strong>
                    </span>
                  </div>
                )}
                {meta.hometown && (
                  <div className="flex items-start gap-2">
                    <Home className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      Đến từ <strong className="text-slate-900 dark:text-white">{meta.hometown}</strong>
                    </span>
                  </div>
                )}
                {meta.website && (
                  <div className="flex items-start gap-2">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                    <a
                      href={meta.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:underline truncate"
                    >
                      {meta.website.replace(/^https?:\/\//, '')}
                    </a>
                  </div>
                )}
              </div>

              {meta.skills.length > 0 && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-200">
                    <Award className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Kỹ năng chuyên môn</span>
                  </div>
                  <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {meta.skills.join(' · ')}
                  </div>
                </div>
              )}
            </div>

            {/* Photos Grid Preview */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Ảnh nổi bật</h3>
                <button
                  type="button"
                  onClick={() => setSubTab('photos')}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Xem tất cả
                </button>
              </div>
              {memberPhotos.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có ảnh nào được chia sẻ.</p>
              ) : (
                <div className="grid grid-cols-3 gap-1.5 rounded-xl overflow-hidden">
                  {memberPhotos.slice(0, 9).map((ph, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => onOpenLightbox(ph)}
                      className="aspect-square bg-slate-100 dark:bg-slate-800 overflow-hidden group"
                    >
                      <img
                        src={ph.src}
                        alt={ph.caption || 'Ảnh thành viên'}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Friends Preview (Compact) */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                  Bạn bè ({friends.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setSubTab('friends')}
                  className="text-[11.5px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Xem tất cả
                </button>
              </div>
              {friends.length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có danh sách bạn bè công khai.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
                  {friends.slice(0, 6).map((f) => (
                    <div
                      key={f.uid}
                      className="flex items-center justify-between gap-2 p-1.5 rounded-xl border border-slate-100 dark:border-slate-800/80 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectProfile({ uid: f.uid, name: f.name, photo: f.photo })}
                        className="flex items-center gap-2 min-w-0 text-left group flex-1"
                      >
                        <div className="w-9 h-9 rounded-lg bg-slate-100 dark:bg-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                          {f.photo ? (
                            <img
                              src={f.photo}
                              alt={f.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">
                              {f.name.slice(0, 1).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate group-hover:text-blue-600">
                          {f.name}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onStartDm({ uid: f.uid, name: f.name, avatar: f.photo })}
                        title={`Nhắn tin cho ${f.name}`}
                        aria-label={`Nhắn tin cho ${f.name}`}
                        className="w-7 h-7 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 inline-flex items-center justify-center shrink-0 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Pinned Post + Timeline Feed */}
          <div className="lg:col-span-8 space-y-4">
            {isMe && (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 overflow-hidden shrink-0 flex items-center justify-center">
                  {member.photo ? (
                    <img src={member.photo} alt={member.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-blue-700">{member.name.slice(0, 1).toUpperCase()}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onOpenComposerOnFeed}
                  className="flex-1 text-left px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 text-xs text-slate-500 dark:text-slate-400 transition-colors"
                >
                  {member.name} ơi, chia sẻ cập nhật mới lên dòng thời gian...
                </button>
              </div>
            )}

            {/* Pinned Featured Post */}
            {pinnedEntry && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1 text-xs font-semibold text-blue-600 dark:text-blue-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Pin className="w-3.5 h-3.5" />
                    <span>Bài viết đã ghim nổi bật</span>
                  </span>
                  {isMe && (
                    <button
                      type="button"
                      onClick={() => handleTogglePinPost(pinnedEntry.post.id)}
                      className="text-slate-400 hover:text-rose-600 text-[11px] font-semibold"
                    >
                      Bỏ ghim
                    </button>
                  )}
                </div>
                {renderPostCard(pinnedEntry)}
              </div>
            )}

            {/* Regular Timeline Posts */}
            {memberPosts.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2.5">
                <Globe className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {isMe ? 'Dòng thời gian của bạn chưa có bài viết nào' : `${member.name} chưa đăng bài công khai`}
                </div>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {isMe
                    ? 'Đăng bài chia sẻ kiến thức văn phòng, video, hình ảnh hoặc biểu mẫu hay để xây dựng thương hiệu cá nhân trên VinaBook.'
                    : 'Hãy kết bạn hoặc nhắn tin trực tiếp qua VinaChat để trao đổi công việc.'}
                </p>
                {isMe && (
                  <button
                    type="button"
                    onClick={onOpenComposerOnFeed}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold mt-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Viết bài đầu tiên</span>
                  </button>
                )}
              </div>
            ) : (
              regularMemberPosts.map((entry) => (
                <div key={entry.post.id} className="space-y-1">
                  {isMe && (
                    <div className="flex justify-end px-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePinPost(entry.post.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                      >
                        <Pin className="w-3 h-3" />
                        <span>Ghim lên đầu Trang cá nhân</span>
                      </button>
                    </div>
                  )}
                  {renderPostCard(entry)}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB: GIỚI THIỆU & KỸ NĂNG ===================== */}
      {subTab === 'about' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Giới thiệu & Hồ sơ Năng lực — {member.name}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">{meta.headline}</p>
            </div>
            {isMe && (
              <button
                type="button"
                onClick={() => {
                  setDraftMeta(meta);
                  setShowEditModal(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Chỉnh sửa</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-500">Thông tin cơ bản</div>
              <div className="space-y-2.5 text-xs text-slate-700 dark:text-slate-200">
                <div className="flex items-start gap-2.5">
                  <Briefcase className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Đơn vị công tác: <strong>{meta.work || 'Chưa cập nhật'}</strong>
                  </span>
                </div>
                <div className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <span>
                    Nơi làm việc: <strong>{meta.location || 'Việt Nam'}</strong>
                  </span>
                </div>
                {meta.hometown && (
                  <div className="flex items-start gap-2.5">
                    <Home className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <span>
                      Quê quán: <strong>{meta.hometown}</strong>
                    </span>
                  </div>
                )}
                {meta.website && (
                  <div className="flex items-start gap-2.5">
                    <Link2 className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                    <a
                      href={meta.website}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 dark:text-blue-400 hover:underline break-all"
                    >
                      {meta.website}
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-500">Tiểu sử & Kỹ năng nổi bật</div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{meta.bio}</p>
              {meta.skills.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">Chuyên môn chính</div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-disc pl-4">
                    {meta.skills.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================== SUB-TAB: BẠN BÈ ===================== */}
      {subTab === 'friends' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Danh sách Bạn bè ({friends.length})</span>
          </h3>
          {friends.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có bạn bè nào được kết nối.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {friends.map((f) => (
                <div
                  key={f.uid}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProfile({ uid: f.uid, name: f.name, photo: f.photo })}
                    className="flex items-center gap-2 min-w-0 text-left"
                  >
                    <div className="w-9 h-9 rounded-lg bg-blue-100 dark:bg-blue-950 overflow-hidden shrink-0 flex items-center justify-center">
                      {f.photo ? (
                        <img src={f.photo} alt={f.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xs font-bold text-blue-700">{f.name.slice(0, 1).toUpperCase()}</span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate hover:underline">
                      {f.name}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onStartDm({ uid: f.uid, name: f.name, avatar: f.photo })}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-blue-700 shrink-0"
                  >
                    Nhắn tin
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== SUB-TAB: ẢNH ===================== */}
      {subTab === 'photos' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-emerald-600" />
            <span>Thư viện Ảnh ({memberPhotos.length})</span>
          </h3>
          {memberPhotos.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có ảnh nào trong các bài đăng.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {memberPhotos.map((ph, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onOpenLightbox(ph)}
                  className="aspect-square rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-800 group"
                >
                  <img
                    src={ph.src}
                    alt={ph.caption || 'Ảnh thành viên'}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== SUB-TAB: KHO MẪU ===================== */}
      {subTab === 'templates' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-violet-600" />
            <span>Kho Mẫu đã chia sẻ ({memberTemplates.length})</span>
          </h3>
          {memberTemplates.length === 0 ? (
            <p className="text-xs text-slate-500">Chưa có biểu mẫu nào được chia sẻ lên cộng đồng.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {memberTemplates.map((tpl) => (
                <div
                  key={tpl.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">{tpl.title}</div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                      {tpl.description}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                    <span>{tpl.cloneCount || 0} lượt dùng</span>
                    {onCloneTemplate && (
                      <button
                        type="button"
                        onClick={() => onCloneTemplate(tpl)}
                        className="px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                      >
                        Dùng mẫu này
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================== MODAL: DANH THIẾP SỐ & MÃ QR ===================== */}
      {showQrCardModal && (
        <div className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className={`h-20 relative ${coverPreset.cls}`}>
              <button
                type="button"
                onClick={() => setShowQrCardModal(false)}
                className="absolute top-3 right-3 p-1.5 rounded-lg bg-black/30 hover:bg-black/50 text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="px-6 pb-6 text-center space-y-4">
              <div className="-mt-10 mx-auto w-20 h-20 rounded-full ring-4 ring-white dark:ring-slate-900 bg-blue-100 overflow-hidden shadow-md flex items-center justify-center">
                {member.photo ? (
                  <img src={member.photo} alt={member.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <span className="text-2xl font-bold text-blue-700">{member.name.slice(0, 1).toUpperCase()}</span>
                )}
              </div>
              <div>
                <h4 className="text-lg font-bold text-slate-900 dark:text-white">{member.name}</h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{meta.headline}</p>
                {meta.work && (
                  <p className="text-[11px] text-slate-400 mt-0.5">{meta.work} · {meta.location}</p>
                )}
              </div>

              {qrDataUrl && (
                <div className="inline-block p-3 rounded-xl bg-white border border-slate-200 shadow-xs">
                  <img src={qrDataUrl} alt="Mã QR Trang cá nhân" className="w-44 h-44" />
                </div>
              )}

              <p className="text-[11px] text-slate-500">
                Quét mã QR bằng camera điện thoại để mở Trang cá nhân VinaBook & kết nối ngay.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => void handleCopyProfileLink()}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép Link</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadVCard}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Tải Danh bạ (.vcf)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: CHỈNH SỬA HỒ SƠ CÁ NHÂN ===================== */}
      {showEditModal && isMe && (
        <div className="fixed inset-0 z-[130] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl p-5 space-y-4 max-h-[88vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Chỉnh sửa Trang cá nhân & Hồ sơ Năng lực
              </h3>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Chức danh / Dòng tiêu đề nghề nghiệp
                </label>
                <input
                  value={draftMeta.headline}
                  onChange={(e) => setDraftMeta({ ...draftMeta, headline: e.target.value })}
                  placeholder="VD: Giám đốc Vận hành · Kế toán Trưởng · Chuyên gia Pháp chế"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Giới thiệu ngắn (Bio)
                </label>
                <textarea
                  rows={3}
                  value={draftMeta.bio}
                  onChange={(e) => setDraftMeta({ ...draftMeta, bio: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Nơi làm việc / Công ty
                  </label>
                  <input
                    value={draftMeta.work}
                    onChange={(e) => setDraftMeta({ ...draftMeta, work: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Thành phố đang sống
                  </label>
                  <input
                    value={draftMeta.location}
                    onChange={(e) => setDraftMeta({ ...draftMeta, location: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Quê quán
                  </label>
                  <input
                    value={draftMeta.hometown}
                    onChange={(e) => setDraftMeta({ ...draftMeta, hometown: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                    Số điện thoại (cho danh thiếp .vcf)
                  </label>
                  <input
                    value={draftMeta.phone}
                    onChange={(e) => setDraftMeta({ ...draftMeta, phone: e.target.value })}
                    placeholder="09xx xxx xxx"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-200 mb-1">
                  Website / Portfolio
                </label>
                <input
                  value={draftMeta.website}
                  onChange={(e) => setDraftMeta({ ...draftMeta, website: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
              </div>

              {/* Editable Skills List */}
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-200">
                  Kỹ năng chuyên môn ({draftMeta.skills.length})
                </label>
                <div className="flex gap-1.5">
                  <input
                    value={newSkillText}
                    onChange={(e) => setNewSkillText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newSkillText.trim()) {
                        e.preventDefault();
                        setDraftMeta({
                          ...draftMeta,
                          skills: [...draftMeta.skills, newSkillText.trim()].slice(0, 12),
                        });
                        setNewSkillText('');
                      }
                    }}
                    placeholder="Nhập kỹ năng rồi nhấn Thêm..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSkillText.trim()) return;
                      setDraftMeta({
                        ...draftMeta,
                        skills: [...draftMeta.skills, newSkillText.trim()].slice(0, 12),
                      });
                      setNewSkillText('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold"
                  >
                    Thêm
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draftMeta.skills.map((sk, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px]"
                    >
                      <span>{sk}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setDraftMeta({
                            ...draftMeta,
                            skills: draftMeta.skills.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleSaveProfile}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
              >
                Lưu Trang cá nhân
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
