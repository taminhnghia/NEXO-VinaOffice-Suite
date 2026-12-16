import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  AlignCenter,
  AlignLeft,
  Archive,
  Bold,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Cloud,
  CloudDownload,
  CloudUpload,
  Code,
  CornerDownRight,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Film,
  Globe,
  HardDrive,
  Heading2,
  Highlighter,
  Image as ImageIcon,
  Italic,
  Layers,
  Link2,
  List,
  Lock,
  MapPin,
  MessageCircle,
  MessageSquare,
  Mic,
  Music,
  Palette,
  Phone,
  PhoneCall,
  PlusCircle,
  Presentation,
  Quote,
  Radio,
  RefreshCw,
  RotateCcw,
  Send,
  Share2,
  ShieldCheck,
  Smile,
  Square,
  Trash2,
  Underline,
  Upload,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Users,
  Video,
  X,
  ZoomIn,
} from 'lucide-react';
import type {
  AppLanguage,
  ArchivedSocialPostItem,
  CommunityTemplateItem,
  FriendRequestItem,
  OfficeDocument,
  PersonalBackupItem,
  SocialCommentItem,
  SocialPostItem,
  SocialReactionItem,
  SocialReactionType,
  UserAccountProfile,
  VinaChatMessage,
} from '../types';
import {
  addSocialComment,
  buildDmRoomId,
  createSocialPost,
  deleteArchivedSocialPost,
  deletePersonalAccountBackup,
  deleteSocialPost,
  listPersonalAccountBackups,
  removeFriendRequest,
  removeSocialReaction,
  respondFriendRequest,
  saveArchivedSocialPost,
  savePersonalAccountBackup,
  sendFriendRequest,
  sendVinaChatMessage,
  setSocialReaction,
  subscribeArchivedSocialPosts,
  subscribeCommunityChatMessages,
  subscribeCommunityTemplates,
  subscribeDirectChatMessages,
  subscribeFriendRequests,
  subscribePostReactions,
  subscribeSocialComments,
  subscribeSocialPosts,
  toggleLikeSocialPost,
  updateSocialPostContent,
} from '../services/officeStore';
import { formatFriendlyCloudError } from '../firebase';
import { buildToolShareUrl, copyToolShareUrl } from '../utils/licenseTrialEngine';
import { downloadBlob } from '../utils/officeIO';
import {
  applySmartMarkdownFormat,
  AUDIENCE_OPTIONS,
  DEFAULT_VINABOOK_META,
  encodeCommentReply,
  encodeVinaBookContent,
  FacebookReactionButton,
  hasRichMarkdownTokens,
  normalizeCompactLines,
  parseCommentReply,
  parseVinaBookContent,
  ReactionSummaryBadges,
  STATUS_CARD_BACKGROUNDS,
  VinaBookEmojiButton,
  VinaBookPhotoLightbox,
  VinaBookRichText,
  type LightboxPhotoPayload,
  type VinaBookAlign,
  type VinaBookAudience,
  type VinaBookFont,
} from './VinaBookRichHelpers';
import { VinaBookTemplatesTab } from './VinaBookTemplatesTab';
import { VinaBookProfilePage, type ProfileTargetMember } from './VinaBookProfilePage';
import { appendSharedPostStory, VinaBookStoriesBar } from './VinaBookStoriesBar';
import { VinaBookShareModal } from './VinaBookShareModal';
import { VinaBookAddToPostModal, type VinaBookPostExtrasDraft } from './VinaBookAddToPostModal';

const EMPTY_POST_EXTRAS: VinaBookPostExtrasDraft = {
  feeling: '',
  checkin: '',
  taggedUsers: [],
  gifUrl: '',
  ctaMessage: false,
  ctaWhatsApp: '',
  ctaCall: false,
  ctaCallPhone: '',
};

interface OnlinePresenceUser {
  clientId: string;
  userId: string;
  name: string;
  avatar?: string;
  color: string;
  lastSeen: number;
}

interface VinaBookChatViewProps {
  user: User | null;
  userProfile: UserAccountProfile | null;
  lang: AppLanguage;
  officeDocs: OfficeDocument[];
  initialTab?: 'feed' | 'chat' | 'templates' | 'backup';
  initialPostId?: string;
  onRestoreDocs: (docs: OfficeDocument[]) => void;
  onCloneCommunityTemplate?: (tpl: CommunityTemplateItem) => void;
  onStartCall?: (target: { uid: string; name: string; avatar?: string }, mode: 'audio' | 'video') => void;
  onOpenOfficeDoc?: (docId: string) => void;
  onSignIn: () => void;
  onClose?: () => void;
  onShareLink?: () => void;
}

const COMMUNITY_CHANNELS = [
  { id: 'community_general', labelVi: 'Cộng đồng VinaOffice', descVi: 'Trao đổi, chia sẻ mẹo & hỏi đáp chung' },
  { id: 'community_office', labelVi: 'Văn phòng & Kế toán', descVi: 'Công văn NĐ 30, Excel, Hóa đơn, Thuế' },
  { id: 'community_student', labelVi: 'Góc Học sinh – Sinh viên', descVi: 'Luận văn, Slide thuyết trình, học tập' },
];

const POST_CATEGORIES: { id: SocialPostItem['category']; labelVi: string }[] = [
  { id: 'general', labelVi: 'Chia sẻ' },
  { id: 'template_share', labelVi: 'Biểu mẫu hay' },
  { id: 'qa_office', labelVi: 'Hỏi đáp Văn phòng' },
  { id: 'student_corner', labelVi: 'Góc HS – SV' },
  { id: 'announcement', labelVi: 'Thông báo' },
];

const PRIVATE_POSTS_STORAGE_PREFIX = 'vinaoffice_private_posts_';

function loadPrivatePosts(uid: string): SocialPostItem[] {
  try {
    const raw = localStorage.getItem(`${PRIVATE_POSTS_STORAGE_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SocialPostItem[]) : [];
  } catch {
    return [];
  }
}

function savePrivatePosts(uid: string, list: SocialPostItem[]): void {
  try {
    localStorage.setItem(`${PRIVATE_POSTS_STORAGE_PREFIX}${uid}`, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

async function compressUploadImage(file: File, maxBytes = 280_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        const maxDim = 1280;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          const r = Math.min(maxDim / w, maxDim / h);
          w = Math.round(w * r);
          h = Math.round(h * r);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result || '').slice(0, maxBytes));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        let q = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', q);
        while (dataUrl.length > maxBytes && q > 0.35) {
          q -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

function getYoutubeEmbedUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be' && u.pathname.length > 1) {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
  } catch {
    // ignore
  }
  return null;
}

/* ============================================================================
 * Post Comments Box: Threaded Replies + Facebook 6 Reactions on Every Comment
 * ========================================================================== */

const PostCommentsBox: React.FC<{
  post: SocialPostItem;
  user: User | null;
  reactions: SocialReactionItem[];
  onReactComment: (commentId: string, type: SocialReactionType | null) => Promise<void>;
  onSignIn: () => void;
}> = ({ post, user, reactions, onReactComment, onSignIn }) => {
  const [comments, setComments] = useState<SocialCommentItem[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [replyTarget, setReplyTarget] = useState<{ rootId: string; authorName: string } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const unsub = subscribeSocialComments(post.id, setComments);
    return () => unsub();
  }, [post.id]);

  // Group comments into roots + nested replies
  const { rootComments, repliesByRoot } = useMemo(() => {
    const parsedList = comments.map((c) => ({
      item: c,
      parsed: parseCommentReply(c.text),
    }));
    const idSet = new Set(comments.map((c) => c.id));
    const roots: typeof parsedList = [];
    const repliesMap = new Map<string, typeof parsedList>();

    for (const entry of parsedList) {
      const pid = entry.parsed.parentId;
      if (pid && idSet.has(pid)) {
        const arr = repliesMap.get(pid) || [];
        arr.push(entry);
        repliesMap.set(pid, arr);
      } else {
        roots.push(entry);
      }
    }
    return { rootComments: roots, repliesByRoot: repliesMap };
  }, [comments]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !draft.trim()) return;
    setSending(true);
    try {
      const payload = replyTarget
        ? encodeCommentReply(replyTarget.rootId, replyTarget.authorName, draft.trim())
        : draft.trim();
      await addSocialComment(user, post, payload);
      setDraft('');
      setReplyTarget(null);
    } finally {
      setSending(false);
    }
  };

  const renderSingleComment = (
    c: SocialCommentItem,
    parsedText: string,
    replyAuthorTag: string | null,
    rootIdForReply: string,
    isReply: boolean
  ) => {
    const cReactions = reactions.filter((r) => r.targetId === c.id);
    const myReaction = user
      ? cReactions.find((r) => r.userId === user.uid)?.reactionType || null
      : null;

    return (
      <div key={c.id} className="flex items-start gap-2 text-xs">
        {c.authorPhoto ? (
          <img
            src={c.authorPhoto}
            alt={c.authorName}
            className={`${isReply ? 'w-5 h-5' : 'w-6 h-6'} rounded-full object-cover shrink-0 mt-0.5`}
          />
        ) : (
          <div
            className={`${
              isReply ? 'w-5 h-5 text-[9px]' : 'w-6 h-6 text-[10px]'
            } rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold flex items-center justify-center shrink-0 mt-0.5`}
          >
            {c.authorName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="relative inline-block max-w-full rounded-2xl bg-slate-100 dark:bg-slate-800/85 px-3 py-1.5">
            <div className="font-bold text-slate-900 dark:text-slate-100 text-[11px] leading-snug">
              {c.authorName}
            </div>
            <p className="text-slate-700 dark:text-slate-200 leading-[1.38] whitespace-pre-wrap break-words mt-0.5">
              {replyAuthorTag && (
                <span className="inline-block mr-1 px-1.5 py-0 rounded bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 font-semibold text-[11px]">
                  @{replyAuthorTag}
                </span>
              )}
              {parsedText}
            </p>
            {cReactions.length > 0 && (
              <div className="absolute -bottom-2.5 right-2">
                <ReactionSummaryBadges reactions={cReactions} compact />
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1 pl-2 text-[11px] text-slate-500 dark:text-slate-400">
            <FacebookReactionButton
              size="xs"
              currentReaction={myReaction}
              onSelect={(type) => {
                if (!user) {
                  onSignIn();
                  return;
                }
                void onReactComment(c.id, type);
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  onSignIn();
                  return;
                }
                setReplyTarget({ rootId: rootIdForReply, authorName: c.authorName });
                window.setTimeout(() => inputRef.current?.focus(), 40);
              }}
              className="font-bold hover:underline hover:text-blue-600 dark:hover:text-blue-400"
            >
              Trả lời
            </button>
            <span className="text-[10px] text-slate-400">
              {new Date(c.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="pt-3 mt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
      {rootComments.length === 0 ? (
        <div className="text-[11px] text-slate-400">Chưa có bình luận nào. Hãy là người đầu tiên trao đổi!</div>
      ) : (
        <div className="space-y-3 max-h-72 overflow-y-auto pr-1 pt-1">
          {rootComments.map(({ item, parsed }) => {
            const replies = repliesByRoot.get(item.id) || [];
            return (
              <div key={item.id} className="space-y-2">
                {renderSingleComment(item, parsed.text, parsed.parentAuthor, item.id, false)}
                {replies.length > 0 && (
                  <div className="ml-6 pl-3 border-l-2 border-slate-200 dark:border-slate-700 space-y-2">
                    {replies.map((rep) =>
                      renderSingleComment(
                        rep.item,
                        rep.parsed.text,
                        rep.parsed.parentAuthor,
                        item.id,
                        true
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {user ? (
        <div className="space-y-1.5 pt-1">
          {replyTarget && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200/80 dark:border-blue-900 text-[11px] text-blue-700 dark:text-blue-300">
              <span className="inline-flex items-center gap-1 truncate">
                <CornerDownRight className="w-3 h-3 shrink-0" />
                <span>
                  Đang trả lời <strong>@{replyTarget.authorName}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={() => setReplyTarget(null)}
                className="p-0.5 rounded hover:bg-blue-100 dark:hover:bg-blue-900"
                title="Hủy trả lời"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          )}
          <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-1.5">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={1400}
              placeholder={
                replyTarget
                  ? `Trả lời @${replyTarget.authorName}...`
                  : 'Viết bình luận...'
              }
              className="flex-1 px-3 py-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
            <VinaBookEmojiButton
              size="xs"
              position="top"
              align="right"
              title="Chèn Emoji bình luận"
              onSelect={(em) => setDraft((prev) => `${prev}${em}`)}
            />
            <button
              type="submit"
              disabled={sending || !draft.trim()}
              className="px-3 py-1.5 rounded-full bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1"
            >
              <Send className="w-3 h-3" />
              <span>Gửi</span>
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSignIn}
          className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
        >
          Đăng nhập Google để thả cảm xúc & bình luận →
        </button>
      )}
    </div>
  );
};

/* ============================================================================
 * Single Post Card (Subscribes to Reactions for Post + All Its Comments)
 * ========================================================================== */

type FriendRelStatus = 'friends' | 'pending_out' | 'pending_in' | 'none';

const POST_EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 giờ kể từ lúc đăng & chỉ khi chưa có bình luận

const VinaBookPostCard: React.FC<{
  post: SocialPostItem;
  isPrivateLocal: boolean;
  user: User | null;
  highlighted: boolean;
  commentsOpen: boolean;
  friendStatus: FriendRelStatus;
  friendReqId?: string;
  onToggleComments: () => void;
  onOpenLightbox: (payload: LightboxPhotoPayload) => void;
  onOpenProfile: (member: ProfileTargetMember) => void;
  onStartDm: (target: { uid: string; name: string; avatar?: string }) => void;
  onStartCall?: (target: { uid: string; name: string; avatar?: string }, mode: 'audio' | 'video') => void;
  onSendFriendReq: (target: { uid: string; name: string; photo?: string }) => void;
  onRespondFriendReq: (reqId: string, status: 'accepted' | 'rejected') => void;
  onCancelFriendReq: (reqId: string) => void;
  onChangeAudience: (post: SocialPostItem, isPrivateLocal: boolean, nextAudience: VinaBookAudience) => void;
  onEditPost: (
    post: SocialPostItem,
    isPrivateLocal: boolean,
    nextBody: string,
    nextMeta?: { bg: string; font: VinaBookFont; align: VinaBookAlign },
    nextMedia?: {
      mediaType: SocialPostItem['mediaType'];
      mediaUrl: string;
      mediaDataUrl: string;
      mediaCaption: string;
    }
  ) => Promise<boolean>;
  onArchivePost?: (post: SocialPostItem, isPrivateLocal: boolean) => void;
  onDeletePost: (post: SocialPostItem, isPrivateLocal: boolean) => void;
  onSharePost: (post: SocialPostItem) => void;
  onJumpToPost?: (postId: string) => void;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}> = ({
  post,
  isPrivateLocal,
  user,
  highlighted,
  commentsOpen,
  friendStatus,
  friendReqId,
  onToggleComments,
  onOpenLightbox,
  onOpenProfile,
  onStartDm,
  onStartCall,
  onSendFriendReq,
  onRespondFriendReq,
  onCancelFriendReq,
  onChangeAudience,
  onEditPost,
  onArchivePost,
  onDeletePost,
  onSharePost,
  onJumpToPost,
  onSignIn,
  onNotify,
}) => {
  const { meta, body } = useMemo(() => parseVinaBookContent(post.content), [post.content]);
  const [reactions, setReactions] = useState<SocialReactionItem[]>([]);
  const [localPrivateReaction, setLocalPrivateReaction] = useState<SocialReactionType | null>(null);
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editDraft, setEditDraft] = useState('');
  const [editFont, setEditFont] = useState<VinaBookFont>(meta.font);
  const [editAlign, setEditAlign] = useState<VinaBookAlign>(meta.align);
  const [editBg, setEditBg] = useState<string>(meta.bg);
  const [confirmRemoveEditMedia, setConfirmRemoveEditMedia] = useState(false);
  const [editPreview, setEditPreview] = useState(false);
  const [editMediaType, setEditMediaType] = useState<SocialPostItem['mediaType']>(post.mediaType);
  const [editMediaUrl, setEditMediaUrl] = useState(post.mediaUrl || '');
  const [editMediaDataUrl, setEditMediaDataUrl] = useState(post.mediaDataUrl || '');
  const [editMediaCaption, setEditMediaCaption] = useState(post.mediaCaption || '');
  const [editUploadingVideo, setEditUploadingVideo] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const editTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const editVideoInputRef = useRef<HTMLInputElement | null>(null);
  const editImageInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isPrivateLocal) return;
    const unsub = subscribePostReactions(post.id, setReactions);
    return () => unsub();
  }, [post.id, isPrivateLocal]);

  const postReactions = useMemo(
    () => reactions.filter((r) => r.targetId === 'post'),
    [reactions]
  );

  const myPostReaction: SocialReactionType | null = useMemo(() => {
    if (isPrivateLocal) return localPrivateReaction;
    if (!user) return null;
    const found = postReactions.find((r) => r.userId === user.uid);
    if (found) return found.reactionType;
    return post.likedByUids.includes(user.uid) ? 'like' : null;
  }, [isPrivateLocal, localPrivateReaction, user, postReactions, post.likedByUids]);

  const handleReactTarget = async (targetId: string, nextType: SocialReactionType | null) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (isPrivateLocal) {
      if (targetId === 'post') setLocalPrivateReaction(nextType);
      return;
    }
    try {
      if (nextType) {
        await setSocialReaction(user, post.id, targetId, nextType);
        if (targetId === 'post' && !post.likedByUids.includes(user.uid)) {
          await toggleLikeSocialPost(user, post).catch(() => {});
        }
      } else {
        await removeSocialReaction(user, post.id, targetId);
        if (targetId === 'post' && post.likedByUids.includes(user.uid)) {
          await toggleLikeSocialPost(user, post).catch(() => {});
        }
      }
    } catch (err) {
      onNotify(formatFriendlyCloudError(err, 'vi'));
    }
  };

  const isMine = user?.uid === post.authorId || isPrivateLocal;
  const ageMs = Date.now() - post.createdAt;
  const editLockedByComments = !isPrivateLocal && post.commentsCount > 0;
  const editLockedByTime = !isPrivateLocal && ageMs >= POST_EDIT_WINDOW_MS;
  const canEditPost = isMine && (isPrivateLocal || (!editLockedByComments && !editLockedByTime));
  const remainingEditMins = Math.max(1, Math.ceil((POST_EDIT_WINDOW_MS - ageMs) / 60_000));
  const remainingEditLabel =
    remainingEditMins >= 60
      ? `${Math.floor(remainingEditMins / 60)} giờ ${remainingEditMins % 60 > 0 ? `${remainingEditMins % 60} phút` : ''}`.trim()
      : `${remainingEditMins} phút`;
  const isEdited = !isPrivateLocal && post.updatedAt - post.createdAt > 10_000 && post.commentsCount === 0;

  const applyEditFormat = (prefix: string, suffix = '', linePrefix = false) => {
    const ta = editTextareaRef.current;
    const start = ta?.selectionStart ?? editDraft.length;
    const end = ta?.selectionEnd ?? editDraft.length;
    const { nextValue, selStart, selEnd } = applySmartMarkdownFormat(
      editDraft,
      start,
      end,
      prefix,
      suffix,
      linePrefix
    );
    setEditDraft(nextValue);
    window.setTimeout(() => {
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(selStart, selEnd);
    }, 10);
  };

  const insertEditEmoji = (emoji: string) => {
    const ta = editTextareaRef.current;
    if (!ta) {
      setEditDraft((prev) => `${prev}${emoji}`);
      return;
    }
    const start = ta.selectionStart ?? editDraft.length;
    const end = ta.selectionEnd ?? editDraft.length;
    const nextValue = editDraft.slice(0, start) + emoji + editDraft.slice(end);
    setEditDraft(nextValue);
    window.setTimeout(() => {
      ta.focus();
      const pos = start + emoji.length;
      ta.setSelectionRange(pos, pos);
    }, 10);
  };

  const handleEditVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      onNotify('Vui lòng chọn tệp video hợp lệ (MP4, WebM, MOV).');
      e.target.value = '';
      return;
    }
    if (file.size > 26 * 1024 * 1024) {
      onNotify('Video vượt quá 26MB. Hãy cắt ngắn hoặc nén nhẹ hơn.');
      e.target.value = '';
      return;
    }
    setEditUploadingVideo(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không thể đọc tệp video.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/social/upload-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, mimeType: file.type, filename: file.name }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.url) throw new Error(data?.error || 'Tải video thất bại.');
      setEditMediaType('video_link');
      setEditMediaUrl(String(data.url));
      setEditMediaDataUrl('');
      setEditMediaCaption(file.name);
      setEditBg('none');
      onNotify('Đã thay đổi video! Nhấn "Lưu chỉnh sửa" để cập nhật bài viết.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể tải video lên.');
    } finally {
      setEditUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handleEditImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUploadImage(file, 280_000);
      setEditMediaType('image');
      setEditMediaDataUrl(compressed);
      setEditMediaUrl('');
      setEditMediaCaption(file.name);
      setEditBg('none');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    }
    e.target.value = '';
  };

  const handleSaveEdit = async () => {
    setSavingEdit(true);
    try {
      const hasEditMedia =
        editMediaType === 'image'
          ? Boolean(editMediaDataUrl || editMediaUrl.trim())
          : editMediaType !== 'none' && Boolean(editMediaUrl.trim());
      const finalMediaType: SocialPostItem['mediaType'] = hasEditMedia ? editMediaType : 'none';
      const ok = await onEditPost(
        post,
        isPrivateLocal,
        editDraft,
        {
          bg: finalMediaType === 'none' ? editBg : 'none',
          font: editFont,
          align: editAlign,
        },
        {
          mediaType: finalMediaType,
          mediaUrl: finalMediaType === 'image' ? '' : editMediaUrl.trim(),
          mediaDataUrl: finalMediaType === 'image' ? editMediaDataUrl : '',
          mediaCaption: finalMediaType === 'none' ? '' : editMediaCaption.trim(),
        }
      );
      if (ok) {
        setIsEditingPost(false);
        setEditPreview(false);
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const ytEmbed = post.mediaType === 'video_link' && post.mediaUrl ? getYoutubeEmbedUrl(post.mediaUrl) : null;
  const imgSrc = post.mediaDataUrl || post.mediaUrl;
  const effectiveAudience: VinaBookAudience = isPrivateLocal ? 'private' : meta.audience;
  const AudienceMeta = AUDIENCE_OPTIONS.find((a) => a.id === effectiveAudience) || AUDIENCE_OPTIONS[0];
  const AudienceIcon = AudienceMeta.Icon;

  const syntheticPrivateReactions: SocialReactionItem[] =
    isPrivateLocal && localPrivateReaction
      ? [
          {
            id: 'local_me',
            postId: post.id,
            targetId: 'post',
            userId: user?.uid || 'me',
            userName: user?.displayName || 'Bạn',
            reactionType: localPrivateReaction,
            updatedAt: Date.now(),
          },
        ]
      : postReactions;

  const openAuthorProfile = () =>
    onOpenProfile({
      uid: post.authorId,
      name: post.authorName,
      photo: post.authorPhoto || '',
    });

  return (
    <article
      id={`vinabook-post-${post.id}`}
      className={`rounded-2xl bg-white dark:bg-slate-900 border p-4 space-y-2.5 ${
        highlighted
          ? 'border-blue-400 ring-2 ring-blue-500/20'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      {/* Author + Audience + Friend/DM/Edit Controls */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={openAuthorProfile}
            className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
            title={`Xem trang cá nhân của ${post.authorName}`}
          >
            {post.authorPhoto ? (
              <img
                src={post.authorPhoto}
                alt={post.authorName}
                className="w-9 h-9 rounded-full object-cover"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-xs flex items-center justify-center">
                {post.authorName.slice(0, 1).toUpperCase()}
              </div>
            )}
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap leading-snug">
              <button
                type="button"
                onClick={openAuthorProfile}
                className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate hover:underline text-left"
              >
                {post.authorName}
              </button>
              {meta.feeling && (
                <span className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                  {meta.feeling}
                </span>
              )}
              {meta.taggedUsers && meta.taggedUsers.length > 0 && (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  cùng với{' '}
                  {meta.taggedUsers.map((tagged, idx) => (
                    <React.Fragment key={tagged.uid}>
                      {idx > 0 && (idx === meta.taggedUsers!.length - 1 ? ' và ' : ', ')}
                      {!tagged.uid.startsWith('tag_') ? (
                        <button
                          type="button"
                          onClick={() =>
                            onOpenProfile({ uid: tagged.uid, name: tagged.name, photo: '' })
                          }
                          className="font-bold text-slate-900 dark:text-white hover:underline"
                        >
                          {tagged.name}
                        </button>
                      ) : (
                        <strong className="font-bold text-slate-900 dark:text-white">
                          {tagged.name}
                        </strong>
                      )}
                    </React.Fragment>
                  ))}
                </span>
              )}
              {meta.checkin && (
                <span className="inline-flex items-center gap-0.5 text-xs text-slate-600 dark:text-slate-300">
                  <span>tại</span>
                  <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                  <strong className="font-bold text-slate-800 dark:text-slate-100">
                    {meta.checkin}
                  </strong>
                </span>
              )}
              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                {POST_CATEGORIES.find((c) => c.id === post.category)?.labelVi || 'Chia sẻ'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 flex-wrap">
              <span>{new Date(post.createdAt).toLocaleString('vi-VN')}</span>
              {isEdited && (
                <>
                  <span>·</span>
                  <span className="text-slate-400 italic">Đã chỉnh sửa</span>
                </>
              )}
              <span>·</span>
              {isMine ? (
                <select
                  value={effectiveAudience}
                  onChange={(e) =>
                    onChangeAudience(post, isPrivateLocal, e.target.value as VinaBookAudience)
                  }
                  className="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 rounded px-1.5 py-0.5 text-[10px] font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                  title="Đổi quyền riêng tư bài viết"
                >
                  <option value="public">🌐 Công khai</option>
                  <option value="friends">👥 Bạn bè</option>
                  <option value="private">🔒 Chỉ mình tôi</option>
                </select>
              ) : (
                <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400 font-medium">
                  <AudienceIcon className="w-3 h-3" />
                  <span>{AudienceMeta.label}</span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
          {!isMine && (
            <>
              {friendStatus === 'none' && (
                <button
                  type="button"
                  onClick={() =>
                    onSendFriendReq({
                      uid: post.authorId,
                      name: post.authorName,
                      photo: post.authorPhoto,
                    })
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                  title="Gửi lời mời kết bạn để nhắn tin kể cả khi offline"
                >
                  <UserPlus className="w-3 h-3" />
                  <span>Kết bạn</span>
                </button>
              )}
              {friendStatus === 'pending_out' && friendReqId && (
                <button
                  type="button"
                  onClick={() => onCancelFriendReq(friendReqId)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-semibold hover:bg-amber-100"
                  title="Nhấn để hủy lời mời kết bạn"
                >
                  <Clock className="w-3 h-3" />
                  <span>Đã gửi</span>
                </button>
              )}
              {friendStatus === 'pending_in' && friendReqId && (
                <button
                  type="button"
                  onClick={() => onRespondFriendReq(friendReqId, 'accepted')}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold"
                >
                  <Check className="w-3 h-3" />
                  <span>Đồng ý KB</span>
                </button>
              )}
              {friendStatus === 'friends' && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold">
                  <UserCheck className="w-3 h-3" />
                  <span>Bạn bè</span>
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  onStartDm({
                    uid: post.authorId,
                    name: post.authorName,
                    avatar: post.authorPhoto,
                  })
                }
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:text-blue-700"
              >
                <MessageCircle className="w-3 h-3" />
                <span>Nhắn tin</span>
              </button>
            </>
          )}
          {isMine && (
            <>
              {canEditPost ? (
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingPost) {
                      setIsEditingPost(false);
                      setEditPreview(false);
                    } else {
                      setEditDraft(body);
                      setEditFont(meta.font);
                      setEditAlign(meta.align);
                      setEditBg(meta.bg);
                      setEditMediaType(post.mediaType);
                      setEditMediaUrl(post.mediaUrl || '');
                      setEditMediaDataUrl(post.mediaDataUrl || '');
                      setEditMediaCaption(post.mediaCaption || '');
                      setEditPreview(false);
                      setIsEditingPost(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                    isEditingPost
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40'
                  }`}
                  title={
                    isPrivateLocal
                      ? 'Chỉnh sửa bài viết riêng tư'
                      : `Chỉnh sửa bài viết (còn ~${remainingEditLabel} · tự khóa khi có bình luận)`
                  }
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isEditingPost ? 'Đóng sửa' : 'Sửa'}</span>
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 text-[10px] font-medium text-slate-400 cursor-not-allowed"
                  title={
                    editLockedByComments
                      ? 'Bài viết đã có bình luận nên đã khóa chỉnh sửa — chỉ có thể xóa bài'
                      : 'Đã quá thời hạn 24 giờ chỉnh sửa — chỉ có thể xóa bài'
                  }
                >
                  <Lock className="w-3 h-3" />
                  <span className="hidden sm:inline">Khóa sửa</span>
                </span>
              )}
              {onArchivePost && (
                <button
                  type="button"
                  onClick={() => onArchivePost(post, isPrivateLocal)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  title="Chuyển bài viết / video vào Kho lưu trữ riêng tư (ẩn khỏi Bảng tin nhưng có thể khôi phục bất cứ lúc nào)"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Lưu trữ</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onDeletePost(post, isPrivateLocal)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                title="Xóa bài đăng (sẽ hỏi xác nhận trước khi xóa)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Inline Full Rich-Text Edit Mode OR Rich Post Content */}
      {isEditingPost ? (
        <div className="rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50/40 dark:bg-blue-950/20 p-3 space-y-2.5">
          {/* Full Rich Formatting Toolbar inside Post Editor */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80">
            <div className="flex flex-wrap items-center gap-0.5">
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('**', '**')}
                title="In đậm (bôi đen chữ rồi bấm, hoặc bấm để chèn chữ đậm)"
                className="inline-flex items-center gap-0.5 px-1.5 py-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
              >
                <Bold className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('*', '*')}
                title="In nghiêng"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Italic className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('__', '__')}
                title="Gạch chân"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Underline className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('==', '==')}
                title="Tô sáng nổi bật"
                className="p-1.5 rounded hover:bg-amber-50 dark:hover:bg-amber-950/50 text-amber-600 dark:text-amber-400"
              >
                <Highlighter className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('## ', '', true)}
                title="Tiêu đề lớn"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Heading2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('- ', '', true)}
                title="Danh sách gạch đầu dòng"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('> ', '', true)}
                title="Trích dẫn"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Quote className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => applyEditFormat('`', '`')}
                title="Mã / Công thức"
                className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200"
              >
                <Code className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
              <select
                value={editFont}
                onChange={(e) => setEditFont(e.target.value as VinaBookFont)}
                className="px-1.5 py-1 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                title="Kiểu chữ"
              >
                <option value="sans">Hiện đại (Sans)</option>
                <option value="serif">Báo chí (Serif)</option>
                <option value="mono">Kỹ thuật (Mono)</option>
              </select>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setEditAlign((a) => (a === 'left' ? 'center' : 'left'))}
                title="Căn trái / giữa"
                className={`p-1.5 rounded ${editAlign === 'center' ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700' : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'}`}
              >
                {editAlign === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignLeft className="w-3.5 h-3.5" />}
              </button>
              <VinaBookEmojiButton size="sm" position="bottom" align="left" onSelect={insertEditEmoji} />
            </div>
            <button
              type="button"
              onClick={() => setEditPreview((v) => !v)}
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold ${
                editPreview
                  ? 'bg-blue-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Eye className="w-3 h-3" />
              <span>{editPreview ? 'Sửa tiếp' : 'Xem toàn màn'}</span>
            </button>
          </div>

          {editPreview ? (
            <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-white dark:bg-slate-900 p-3 min-h-[84px]">
              <VinaBookRichText
                body={editDraft}
                meta={{
                  audience: meta.audience,
                  bg: editMediaType === 'none' ? editBg : 'none',
                  font: editFont,
                  align: editAlign,
                }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <textarea
                ref={editTextareaRef}
                value={editDraft}
                onChange={(e) => setEditDraft(e.target.value)}
                rows={4}
                placeholder="Bôi đen đoạn chữ rồi bấm nút B (đậm), Tô sáng, Nghiêng, Gạch chân hoặc đổi kiểu chữ..."
                className={`w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[13.5px] leading-[1.42] focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${
                  editFont === 'serif' ? 'font-serif' : editFont === 'mono' ? 'font-mono' : 'font-sans'
                } ${editAlign === 'center' ? 'text-center' : 'text-left'}`}
              />
              {editDraft.trim() &&
                (hasRichMarkdownTokens(editDraft) ||
                  editFont !== 'sans' ||
                  editAlign !== 'left' ||
                  (editMediaType === 'none' && editBg !== 'none')) && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 space-y-1">
                    <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                      Hiển thị trực tiếp khi lưu:
                    </div>
                    <VinaBookRichText
                      body={editDraft}
                      meta={{
                        audience: meta.audience,
                        bg: editMediaType === 'none' ? editBg : 'none',
                        font: editFont,
                        align: editAlign,
                      }}
                    />
                  </div>
                )}
            </div>
          )}

          {editMediaType === 'none' && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold text-slate-500 mr-1">Nền màu:</span>
              {STATUS_CARD_BACKGROUNDS.map((bg) => (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => setEditBg(bg.id)}
                  title={bg.label}
                  className={`w-5 h-5 rounded-md transition-transform ${bg.previewClass} ${
                    editBg === bg.id ? 'ring-2 ring-blue-600 ring-offset-1 scale-110' : 'opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          )}

          {/* Video & Media Editing inside 24h Post Editor */}
          <div className="space-y-2 pt-1.5 border-t border-blue-200/60 dark:border-blue-900/60">
            <input
              ref={editVideoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              className="hidden"
              onChange={(e) => void handleEditVideoUpload(e)}
            />
            <input
              ref={editImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handleEditImageUpload(e)}
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={editUploadingVideo}
                onClick={() => editVideoInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-[11px] font-bold"
              >
                <Film className="w-3.5 h-3.5" />
                <span>{editUploadingVideo ? 'Đang tải video...' : editMediaType === 'video_link' ? 'Đổi video khác' : 'Thêm video trực tiếp'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditMediaType('video_link');
                  setEditBg('none');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <Link2 className="w-3 h-3 text-rose-500" />
                <span>Link Video</span>
              </button>
              <button
                type="button"
                onClick={() => editImageInputRef.current?.click()}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50"
              >
                <ImageIcon className="w-3 h-3 text-emerald-600" />
                <span>{editMediaType === 'image' ? 'Đổi ảnh' : 'Thêm ảnh'}</span>
              </button>
              {editMediaType !== 'none' && !confirmRemoveEditMedia && (
                <button
                  type="button"
                  onClick={() => setConfirmRemoveEditMedia(true)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  <X className="w-3 h-3" />
                  <span>{editMediaType === 'video_link' ? 'Gỡ video' : 'Gỡ media'}</span>
                </button>
              )}
            </div>

            {confirmRemoveEditMedia && editMediaType !== 'none' && (
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    Bạn có chắc muốn gỡ {editMediaType === 'video_link' ? 'video' : 'tệp đính kèm'} khỏi bài viết này?
                  </span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveEditMedia(false)}
                    className="px-2.5 py-1 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Giữ lại
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditMediaType('none');
                      setEditMediaUrl('');
                      setEditMediaDataUrl('');
                      setEditMediaCaption('');
                      setConfirmRemoveEditMedia(false);
                    }}
                    className="px-2.5 py-1 rounded-md bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold"
                  >
                    Xác nhận gỡ
                  </button>
                </div>
              </div>
            )}

            {editMediaType === 'video_link' && (
              <div className="space-y-1.5">
                {editMediaUrl.startsWith('/api/social/media/') ? (
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    src={editMediaUrl}
                    className="w-full max-h-56 rounded-lg bg-black border border-slate-200 dark:border-slate-700"
                  />
                ) : (
                  <input
                    value={editMediaUrl}
                    onChange={(e) => setEditMediaUrl(e.target.value)}
                    placeholder="Dán link YouTube hoặc MP4 mới..."
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                )}
                <input
                  value={editMediaCaption}
                  onChange={(e) => setEditMediaCaption(e.target.value)}
                  placeholder="Chú thích / tên video (tùy chọn)"
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
            )}

            {editMediaType === 'image' && (editMediaDataUrl || editMediaUrl) && (
              <img
                src={editMediaDataUrl || editMediaUrl}
                alt="Ảnh đang sửa"
                className="max-h-48 rounded-lg object-contain border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
              {!isPrivateLocal
                ? `Còn ~${remainingEditLabel} chỉnh sửa · Tự khóa ngay khi có bình luận`
                : 'Bài viết riêng tư — chỉnh sửa bất cứ lúc nào'}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setIsEditingPost(false);
                  setEditPreview(false);
                }}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => void handleSaveEdit()}
                className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{savingEdit ? 'Đang lưu...' : 'Lưu chỉnh sửa'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        (() => {
          const repostMatch = body.match(/\[\[VINA_REPOST:([^|\]]+)\|([^|\]]+)\|([^\]]*)\]\]/);
          const mainBody = repostMatch ? body.replace(repostMatch[0], '').trim() : body;
          return (
            <div className="space-y-2.5">
              {mainBody && <VinaBookRichText body={mainBody} meta={meta} />}
              {repostMatch && (
                <button
                  type="button"
                  onClick={() => onJumpToPost?.(repostMatch[1])}
                  className="block w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 hover:border-blue-400 transition-colors space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                    <span>Chia sẻ lại từ {repostMatch[2]}</span>
                    <span className="text-[10px] font-semibold text-slate-400">Xem bài gốc →</span>
                  </div>
                  {repostMatch[3] && (
                    <p className="text-xs text-slate-700 dark:text-slate-200 line-clamp-3 leading-relaxed">
                      {repostMatch[3]}
                    </p>
                  )}
                </button>
              )}
            </div>
          );
        })()
      )}

      {/* Clickable Facebook-Style Photo Viewer */}
      {post.mediaType === 'image' && imgSrc && (
        <button
          type="button"
          onClick={() =>
            onOpenLightbox({
              src: imgSrc,
              caption: post.mediaCaption || body.slice(0, 180),
              authorName: post.authorName,
              authorPhoto: post.authorPhoto,
              createdAt: post.createdAt,
            })
          }
          className="group relative block w-full rounded-xl overflow-hidden border border-slate-100 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 text-left focus:outline-none focus:ring-2 focus:ring-blue-500"
          title="Nhấn để xem ảnh phóng to"
        >
          <img
            src={imgSrc}
            alt={post.mediaCaption || 'Ảnh VinaBook'}
            className="max-h-[420px] w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
          />
          <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 text-white text-[11px] font-semibold">
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Xem ảnh lớn</span>
          </span>
        </button>
      )}

      {post.mediaType === 'video_link' && post.mediaUrl && (
        ytEmbed ? (
          <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
            <iframe
              src={ytEmbed}
              title={post.mediaCaption || 'Video VinaBook'}
              className="w-full h-full"
              allowFullScreen
            />
          </div>
        ) : (
          <video
            controls
            playsInline
            preload="metadata"
            src={post.mediaUrl}
            className="w-full max-h-[460px] rounded-xl border border-slate-200 dark:border-slate-800 bg-black"
          />
        )
      )}

      {post.mediaType === 'audio_link' && post.mediaUrl && (
        <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-1.5">
          {post.mediaCaption && (
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">{post.mediaCaption}</div>
          )}
          <audio controls src={post.mediaUrl} className="w-full" />
        </div>
      )}

      {post.mediaType === 'doc_link' && post.mediaUrl && (
        <a
          href={post.mediaUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/70"
        >
          <span className="flex items-center gap-2 truncate">
            <FileText className="w-4 h-4 shrink-0" />
            <span className="truncate">{post.mediaCaption || post.mediaUrl}</span>
          </span>
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
        </a>
      )}

      {/* Attached GIF */}
      {meta.gifUrl && (
        <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
          <img
            src={meta.gifUrl}
            alt="Ảnh GIF VinaBook"
            className="max-h-80 w-full object-contain"
          />
          <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-black tracking-wider">
            GIF
          </span>
        </div>
      )}

      {/* Facebook-Style Action CTAs (Nhận tin nhắn / WhatsApp / Cuộc gọi) */}
      {(meta.ctaMessage || meta.ctaWhatsApp || meta.ctaCall) && (
        <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
          {meta.ctaMessage && (
            <button
              type="button"
              onClick={() =>
                onStartDm({
                  uid: post.authorId,
                  name: post.authorName,
                  avatar: post.authorPhoto,
                })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-2xs"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Nhắn tin VinaChat</span>
            </button>
          )}
          {meta.ctaWhatsApp && (() => {
            const rawDigits = meta.ctaWhatsApp.replace(/[^0-9]/g, '');
            const intlDigits = rawDigits.startsWith('0') ? `84${rawDigits.slice(1)}` : rawDigits;
            return (
              <>
                <a
                  href={`https://wa.me/${intlDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href={`https://zalo.me/${rawDigits}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-2xs"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Zalo</span>
                </a>
              </>
            );
          })()}
          {meta.ctaCall && (
            <>
              {meta.ctaCallPhone && (
                <a
                  href={`tel:${meta.ctaCallPhone.replace(/[^0-9+]/g, '')}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-2xs"
                >
                  <PhoneCall className="w-3.5 h-3.5" />
                  <span>Gọi {meta.ctaCallPhone}</span>
                </a>
              )}
              {onStartCall && user?.uid !== post.authorId && (
                <button
                  type="button"
                  onClick={() =>
                    onStartCall(
                      {
                        uid: post.authorId,
                        name: post.authorName,
                        avatar: post.authorPhoto,
                      },
                      'audio'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Gọi VinaCall</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* Reaction Summary Strip */}
      {(syntheticPrivateReactions.length > 0 || post.likesCount > 0 || post.commentsCount > 0) && (
        <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <div>
            <ReactionSummaryBadges
              reactions={syntheticPrivateReactions}
              legacyLikeCount={isPrivateLocal ? 0 : post.likesCount}
            />
          </div>
          {!isPrivateLocal && post.commentsCount > 0 && (
            <button
              type="button"
              onClick={onToggleComments}
              className="hover:underline"
            >
              {post.commentsCount} bình luận
            </button>
          )}
        </div>
      )}

      {/* Actions Row */}
      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
        <div className="flex items-center gap-1.5">
          <FacebookReactionButton
            currentReaction={myPostReaction}
            onSelect={(type) => void handleReactTarget('post', type)}
          />
          {!isPrivateLocal && (
            <button
              type="button"
              onClick={onToggleComments}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Bình luận</span>
            </button>
          )}
        </div>
        {!isPrivateLocal ? (
          <button
            type="button"
            onClick={() => onSharePost(post)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>Chia sẻ</span>
          </button>
        ) : (
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 font-medium">
              <Lock className="w-3 h-3" />
              <span>Chỉ mình tôi</span>
            </span>
          </div>
        )}
      </div>

      {!isPrivateLocal && commentsOpen && (
        <PostCommentsBox
          post={post}
          user={user}
          reactions={reactions}
          onReactComment={(cid, type) => handleReactTarget(cid, type)}
          onSignIn={onSignIn}
        />
      )}
    </article>
  );
};

/* ============================================================================
 * Main VinaBook & VinaChat View
 * ========================================================================== */

export const VinaBookChatView: React.FC<VinaBookChatViewProps> = ({
  user,
  userProfile,
  lang,
  officeDocs,
  initialTab = 'feed',
  initialPostId = '',
  onRestoreDocs,
  onCloneCommunityTemplate,
  onSignIn,
  onClose,
  onShareLink,
  onStartCall,
  onOpenOfficeDoc,
}) => {
  const isVi = lang === 'vi';
  const [activeTab, setActiveTab] = useState<'feed' | 'profile' | 'chat' | 'templates' | 'backup'>(initialTab);
  const [profileTarget, setProfileTarget] = useState<ProfileTargetMember | null>(null);
  const [composerExpanded, setComposerExpanded] = useState(false);
  const [communityTemplatesForProfile, setCommunityTemplatesForProfile] = useState<CommunityTemplateItem[]>([]);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);
  const [toast, setToast] = useState('');
  const [lightboxPhoto, setLightboxPhoto] = useState<LightboxPhotoPayload | null>(null);
  const [sharingPost, setSharingPost] = useState<SocialPostItem | null>(null);
  const [focusedPostId, setFocusedPostId] = useState<string>(initialPostId);

  useEffect(() => {
    if (initialPostId) {
      setFocusedPostId(initialPostId);
    }
  }, [initialPostId]);

  // ---- TAB 1: VINABOOK SOCIAL FEED + RICH COMPOSER + ARCHIVE VAULT ----
  const [posts, setPosts] = useState<SocialPostItem[]>([]);
  const [privatePosts, setPrivatePosts] = useState<SocialPostItem[]>([]);
  const [archivedPosts, setArchivedPosts] = useState<ArchivedSocialPostItem[]>([]);
  const [confirmAction, setConfirmAction] = useState<
    | { kind: 'delete_post'; post: SocialPostItem; isPrivateLocal: boolean }
    | { kind: 'delete_archived'; item: ArchivedSocialPostItem }
    | { kind: 'remove_composer_video' }
    | null
  >(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  useEffect(() => {
    if (!focusedPostId || activeTab !== 'feed') return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(`vinabook-post-${focusedPostId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [focusedPostId, activeTab, posts.length]);
  const [categoryFilter, setCategoryFilter] = useState<'all' | SocialPostItem['category']>('all');
  const [audienceFilter, setAudienceFilter] = useState<'all' | VinaBookAudience | 'archived'>('all');

  const [postContent, setPostContent] = useState('');
  const [postCategory, setPostCategory] = useState<SocialPostItem['category']>('general');
  const [postAudience, setPostAudience] = useState<VinaBookAudience>('public');
  const [postBg, setPostBg] = useState<string>('none');
  const [postFont, setPostFont] = useState<VinaBookFont>('sans');
  const [postAlign, setPostAlign] = useState<VinaBookAlign>('left');
  const [showPreview, setShowPreview] = useState(false);

  const [mediaType, setMediaType] = useState<SocialPostItem['mediaType']>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [mediaDataUrl, setMediaDataUrl] = useState('');
  const [mediaCaption, setMediaCaption] = useState('');
  const [postExtras, setPostExtras] = useState<VinaBookPostExtrasDraft>(EMPTY_POST_EXTRAS);
  const [showAddToPostModal, setShowAddToPostModal] = useState(false);
  const [posting, setPosting] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>(() =>
    initialPostId ? { [initialPostId]: true } : {}
  );
  const postImageInputRef = useRef<HTMLInputElement | null>(null);
  const postVideoInputRef = useRef<HTMLInputElement | null>(null);
  const composerTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  // ---- MUTUAL FRIEND REQUESTS (/friendRequests) ----
  const [friendRequests, setFriendRequests] = useState<FriendRequestItem[]>([]);

  // ---- TAB 2: VINACHAT REALTIME + OFFLINE FRIEND DM + VOICE + LIVE DOCS ----
  const [chatRoomMode, setChatRoomMode] = useState<'community' | 'dm'>('community');
  const [communityRoomId, setCommunityRoomId] = useState<string>('community_general');
  const [dmTarget, setDmTarget] = useState<{ uid: string; name: string; avatar?: string } | null>(null);
  const [chatMessages, setChatMessages] = useState<VinaChatMessage[]>([]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMediaUrl, setChatMediaUrl] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<OnlinePresenceUser[]>([]);
  const [typingUsers, setTypingUsers] = useState<Record<string, { name: string; at: number }>>({});
  const [peerReadAt, setPeerReadAt] = useState<Record<string, number>>({});
  const [recordingVoice, setRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [showChatDocPicker, setShowChatDocPicker] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatImgInputRef = useRef<HTMLInputElement | null>(null);
  const vinaChatWsRef = useRef<WebSocket | null>(null);
  const lastTypingSentRef = useRef<number>(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const voiceChunksRef = useRef<BlobPart[]>([]);
  const voiceStartedAtRef = useRef<number>(0);

  // ---- TAB 3: PERSONAL GOOGLE ACCOUNT BACKUP ----
  const [backups, setBackups] = useState<PersonalBackupItem[]>([]);
  const [backupLabel, setBackupLabel] = useState('');
  const [backupBusy, setBackupBusy] = useState(false);
  const restoreFileInputRef = useRef<HTMLInputElement | null>(null);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? '' : cur)), 3400);
  };

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // Load owner-isolated private local posts
  useEffect(() => {
    if (!user) {
      setPrivatePosts([]);
      return;
    }
    setPrivatePosts(loadPrivatePosts(user.uid));
  }, [user]);

  // Subscribe to VinaBook posts in real time
  useEffect(() => {
    const unsub = subscribeSocialPosts(
      (list) => setPosts(list),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [lang]);

  // Subscribe to owner-private Archived Posts (/users/{uid}/archivedPosts)
  useEffect(() => {
    if (!user) {
      setArchivedPosts([]);
      return;
    }
    const unsub = subscribeArchivedSocialPosts(
      user.uid,
      (list) => setArchivedPosts(list),
      () => {}
    );
    return () => unsub();
  }, [user]);

  // Subscribe to Mutual Friend Requests in real time
  useEffect(() => {
    if (!user) {
      setFriendRequests([]);
      return;
    }
    const unsub = subscribeFriendRequests(
      user.uid,
      (items) => setFriendRequests(items),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [user, lang]);

  // Real-time WebSocket online presence for VinaChat (/ws/collab room: vinachat:global)
  useEffect(() => {
    const clientId = `vc_${Math.random().toString(36).slice(2, 9)}`;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(`${proto}//${window.location.host}/ws/collab`);
      vinaChatWsRef.current = ws;
      ws.onopen = () => {
        ws?.send(
          JSON.stringify({
            type: 'room:join',
            docId: 'vinachat:global',
            clientId,
            userId: user?.uid || `guest_${clientId}`,
            name: user?.displayName || user?.email?.split('@')[0] || 'Khách VinaOffice',
            avatar: user?.photoURL || '',
            color: '#2563EB',
            locationLabel: 'VinaChat',
          })
        );
      };
      ws.onmessage = (evt) => {
        try {
          const payload = JSON.parse(String(evt.data));
          if (payload.type === 'presence:update' && Array.isArray(payload.users)) {
            const dedup = new Map<string, OnlinePresenceUser>();
            for (const u of payload.users as OnlinePresenceUser[]) {
              if (u.userId && !dedup.has(u.userId)) {
                dedup.set(u.userId, u);
              }
            }
            setOnlineUsers(Array.from(dedup.values()));
          } else if (payload.type === 'chat:typing' && payload.roomId && payload.fromUserId) {
            if (payload.fromUserId !== user?.uid) {
              const key = `${payload.roomId}:${payload.fromUserId}`;
              setTypingUsers((prev) => ({
                ...prev,
                [key]: { name: String(payload.fromName || 'Ai đó'), at: Date.now() },
              }));
            }
          } else if (payload.type === 'chat:read' && payload.roomId && payload.fromUserId) {
            if (payload.fromUserId !== user?.uid) {
              setPeerReadAt((prev) => ({
                ...prev,
                [String(payload.roomId)]: Number(payload.readAt || Date.now()),
              }));
            }
          }
        } catch {
          // ignore
        }
      };
    } catch {
      // ignore offline WS
    }
    return () => {
      vinaChatWsRef.current = null;
      try {
        ws?.close();
      } catch {
        // ignore
      }
    };
  }, [user]);

  // Clear stale typing indicators every 1.5s
  useEffect(() => {
    const id = window.setInterval(() => {
      const now = Date.now();
      setTypingUsers((prev) => {
        let changed = false;
        const next: Record<string, { name: string; at: number }> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (now - v.at < 3500) {
            next[k] = v;
          } else {
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1500);
    return () => window.clearInterval(id);
  }, []);

  // Voice recording elapsed seconds
  useEffect(() => {
    if (!recordingVoice) {
      setVoiceSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setVoiceSeconds(Math.max(1, Math.floor((Date.now() - voiceStartedAtRef.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [recordingVoice]);

  // Emit real-time read receipt when opening/receiving messages in DM
  useEffect(() => {
    if (activeTab !== 'chat' || chatRoomMode !== 'dm' || !user || !dmTarget || chatMessages.length === 0) return;
    const last = chatMessages[chatMessages.length - 1];
    if (last.senderId !== user.uid && vinaChatWsRef.current?.readyState === WebSocket.OPEN) {
      vinaChatWsRef.current.send(
        JSON.stringify({
          type: 'chat:read',
          roomId: buildDmRoomId(user.uid, dmTarget.uid),
          targetUserId: dmTarget.uid,
          readAt: Date.now(),
        })
      );
    }
  }, [activeTab, chatRoomMode, dmTarget, chatMessages, user]);

  // Subscribe to active VinaChat room (Community OR Direct 1-1 DM — works offline too!)
  useEffect(() => {
    if (chatRoomMode === 'dm') {
      if (!user || !dmTarget) {
        setChatMessages([]);
        return;
      }
      const dmRoomId = buildDmRoomId(user.uid, dmTarget.uid);
      const unsub = subscribeDirectChatMessages(
        user.uid,
        (msgs) => setChatMessages(msgs.filter((m) => m.roomId === dmRoomId)),
        (err) => notify(formatFriendlyCloudError(err, lang))
      );
      return () => unsub();
    }
    const unsub = subscribeCommunityChatMessages(
      communityRoomId,
      (msgs) => setChatMessages(msgs),
      (err) => notify(formatFriendlyCloudError(err, lang))
    );
    return () => unsub();
  }, [chatRoomMode, communityRoomId, dmTarget, user, lang]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages.length, chatRoomMode, communityRoomId, dmTarget]);

  // Load personal backups when entering Backup tab
  const loadBackups = async () => {
    if (!user) {
      setBackups([]);
      return;
    }
    setBackupBusy(true);
    try {
      const list = await listPersonalAccountBackups(user);
      setBackups(list);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'backup' && user) {
      void loadBackups();
    }
  }, [activeTab, user]);

  // Subscribe to Community Templates only while viewing a member's Profile Page
  useEffect(() => {
    if (activeTab !== 'profile') return;
    const unsub = subscribeCommunityTemplates(
      (list) => setCommunityTemplatesForProfile(list),
      () => {}
    );
    return () => unsub();
  }, [activeTab]);

  // ---- FRIEND RELATIONSHIP COMPUTATIONS ----
  const onlineUidSet = useMemo(() => new Set(onlineUsers.map((u) => u.userId)), [onlineUsers]);

  const incomingFriendRequests = useMemo(() => {
    if (!user) return [];
    return friendRequests.filter((r) => r.status === 'pending' && r.toUid === user.uid);
  }, [friendRequests, user]);

  const acceptedFriends = useMemo(() => {
    if (!user) return [];
    return friendRequests
      .filter((r) => r.status === 'accepted')
      .map((r) => {
        const isSender = r.fromUid === user.uid;
        const uid = isSender ? r.toUid : r.fromUid;
        const name = isSender ? r.toName : r.fromName;
        const avatar = isSender ? r.toPhoto : r.fromPhoto;
        return {
          reqId: r.id,
          uid,
          name,
          avatar,
          online: onlineUidSet.has(uid),
        };
      });
  }, [friendRequests, user, onlineUidSet]);

  const acceptedFriendUidSet = useMemo(
    () => new Set(acceptedFriends.map((f) => f.uid)),
    [acceptedFriends]
  );

  const getFriendRelation = (
    targetUid: string
  ): { status: FriendRelStatus; reqId?: string } => {
    if (!user || !targetUid || targetUid === user.uid) return { status: 'none' };
    const found = friendRequests.find(
      (r) =>
        (r.fromUid === user.uid && r.toUid === targetUid) ||
        (r.toUid === user.uid && r.fromUid === targetUid)
    );
    if (!found || found.status === 'rejected') return { status: 'none' };
    if (found.status === 'accepted') return { status: 'friends', reqId: found.id };
    if (found.fromUid === user.uid) return { status: 'pending_out', reqId: found.id };
    return { status: 'pending_in', reqId: found.id };
  };

  // Known directory of real users (excluding already-accepted friends so lists stay crisp)
  const knownMembers = useMemo(() => {
    const map = new Map<string, { uid: string; name: string; avatar?: string; online: boolean }>();
    onlineUsers.forEach((u) => {
      if (!u.userId.startsWith('guest_') && u.userId !== user?.uid) {
        map.set(u.userId, { uid: u.userId, name: u.name, avatar: u.avatar, online: true });
      }
    });
    posts.forEach((p) => {
      if (p.authorId && p.authorId !== user?.uid && !map.has(p.authorId)) {
        map.set(p.authorId, { uid: p.authorId, name: p.authorName, avatar: p.authorPhoto, online: false });
      }
    });
    return Array.from(map.values());
  }, [onlineUsers, posts, user]);

  // All posts accessible to the current viewer (used by both Feed and Personal Profile Page)
  const allAccessibleEntries = useMemo(() => {
    const cloudEntries = posts
      .map((p) => ({ post: p, isPrivateLocal: false, meta: parseVinaBookContent(p.content).meta }))
      .filter(({ post, meta }) => {
        if (meta.audience === 'public') return true;
        if (meta.audience === 'friends') {
          if (!user) return false;
          return post.authorId === user.uid || acceptedFriendUidSet.has(post.authorId);
        }
        return user?.uid === post.authorId;
      });

    const localEntries = privatePosts.map((p) => ({
      post: p,
      isPrivateLocal: true,
      meta: { ...parseVinaBookContent(p.content).meta, audience: 'private' as VinaBookAudience },
    }));

    return [...localEntries, ...cloudEntries].sort(
      (a, b) => b.post.createdAt - a.post.createdAt
    );
  }, [posts, privatePosts, user, acceptedFriendUidSet]);

  // Combined visible posts with audience & category filters
  const visibleFeedEntries = useMemo(() => {
    let merged = [...allAccessibleEntries];

    if (audienceFilter !== 'all') {
      merged = merged.filter((e) => e.meta.audience === audienceFilter);
    }
    if (categoryFilter !== 'all') {
      merged = merged.filter((e) => e.post.category === categoryFilter);
    }
    if (initialPostId) {
      const idx = merged.findIndex((e) => e.post.id === initialPostId);
      if (idx > 0) {
        const [hl] = merged.splice(idx, 1);
        merged.unshift(hl);
      }
    }
    return merged;
  }, [allAccessibleEntries, audienceFilter, categoryFilter, initialPostId]);

  // ---- COMPOSER FORMATTING HELPERS ----
  const applyTextFormat = (prefix: string, suffix = '', linePrefix = false) => {
    const ta = composerTextareaRef.current;
    const start = ta?.selectionStart ?? postContent.length;
    const end = ta?.selectionEnd ?? postContent.length;
    const { nextValue, selStart, selEnd } = applySmartMarkdownFormat(
      postContent,
      start,
      end,
      prefix,
      suffix,
      linePrefix
    );
    setPostContent(nextValue);
    window.setTimeout(() => {
      if (!ta) return;
      ta.focus();
      ta.setSelectionRange(selStart, selEnd);
    }, 10);
  };

  const insertComposerEmoji = (emoji: string) => {
    const ta = composerTextareaRef.current;
    if (!ta) {
      setPostContent((prev) => `${prev}${emoji}`);
      return;
    }
    const start = ta.selectionStart ?? postContent.length;
    const end = ta.selectionEnd ?? postContent.length;
    const nextValue = postContent.slice(0, start) + emoji + postContent.slice(end);
    setPostContent(nextValue);
    window.setTimeout(() => {
      ta.focus();
      const pos = start + emoji.length;
      ta.setSelectionRange(pos, pos);
    }, 10);
  };

  // ---- HANDLERS ----
  const handlePostImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUploadImage(file, 280_000);
      setMediaType('image');
      setMediaDataUrl(compressed);
      setMediaUrl('');
      setMediaCaption(file.name);
      setPostBg('none');
      setComposerExpanded(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    }
    e.target.value = '';
  };

  const handlePostVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      notify('Vui lòng chọn tệp video hợp lệ (MP4, WebM, MOV).');
      e.target.value = '';
      return;
    }
    if (file.size > 26 * 1024 * 1024) {
      notify('Video vượt quá 26MB. Hãy cắt ngắn hoặc nén nhẹ hơn để tải lên nhanh.');
      e.target.value = '';
      return;
    }
    setComposerExpanded(true);
    setUploadingVideo(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Không thể đọc tệp video.'));
        reader.readAsDataURL(file);
      });
      const resp = await fetch('/api/social/upload-media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dataUrl, mimeType: file.type, filename: file.name }),
      });
      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data?.url) {
        throw new Error(data?.error || 'Tải video lên thất bại.');
      }
      setMediaType('video_link');
      setMediaUrl(String(data.url));
      setMediaDataUrl('');
      setMediaCaption(file.name);
      setPostBg('none');
      notify('Đã tải video trực tiếp thành công! Nhấn Đăng bài để chia sẻ.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tải video lên.');
    } finally {
      setUploadingVideo(false);
      e.target.value = '';
    }
  };

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    const hasMedia = mediaType === 'image' ? Boolean(mediaDataUrl) : Boolean(mediaUrl.trim());
    const hasExtras = Boolean(
      postExtras.gifUrl ||
        postExtras.checkin ||
        postExtras.feeling ||
        postExtras.taggedUsers.length > 0 ||
        postExtras.ctaMessage ||
        postExtras.ctaWhatsApp ||
        postExtras.ctaCall
    );
    const cleanText = normalizeCompactLines(postContent);
    if (!cleanText && !hasMedia && !hasExtras) {
      notify('Vui lòng nhập nội dung hoặc đính kèm ảnh/video/cảm xúc/check-in.');
      return;
    }

    const encodedContent = encodeVinaBookContent(
      {
        audience: postAudience,
        bg: hasMedia || postExtras.gifUrl ? 'none' : postBg,
        font: postFont,
        align: postAlign,
        feeling: postExtras.feeling || undefined,
        checkin: postExtras.checkin || undefined,
        taggedUsers: postExtras.taggedUsers.length > 0 ? postExtras.taggedUsers : undefined,
        gifUrl: postExtras.gifUrl || undefined,
        ctaMessage: postExtras.ctaMessage || undefined,
        ctaWhatsApp: postExtras.ctaWhatsApp || undefined,
        ctaCall: postExtras.ctaCall || undefined,
        ctaCallPhone: postExtras.ctaCallPhone || undefined,
      },
      cleanText
    );

    setPosting(true);
    try {
      if (postAudience === 'private') {
        const localItem: SocialPostItem = {
          id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          authorId: user.uid,
          authorName: user.displayName || user.email || 'Bạn',
          authorPhoto: user.photoURL || '',
          category: postCategory,
          content: encodedContent,
          mediaType: hasMedia ? mediaType : 'none',
          mediaUrl: mediaType !== 'image' ? mediaUrl.trim() : '',
          mediaDataUrl: mediaType === 'image' ? mediaDataUrl : '',
          mediaCaption: mediaCaption.trim(),
          likesCount: 0,
          likedByUids: [],
          commentsCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        const nextList = [localItem, ...privatePosts];
        setPrivatePosts(nextList);
        savePrivatePosts(user.uid, nextList);
        notify('Đã lưu bài viết ở chế độ riêng tư (Chỉ mình tôi)!');
      } else {
        await createSocialPost(user, {
          content: encodedContent,
          category: postCategory,
          mediaType: hasMedia ? mediaType : 'none',
          mediaUrl: mediaType !== 'image' ? mediaUrl.trim() : '',
          mediaDataUrl: mediaType === 'image' ? mediaDataUrl : '',
          mediaCaption: mediaCaption.trim(),
        });
        notify(
          postAudience === 'friends'
            ? 'Đã đăng bài viết dành riêng cho Bạn bè trên VinaBook!'
            : 'Đã đăng bài Công khai lên cộng đồng VinaBook!'
        );
      }

      setPostContent('');
      setMediaType('none');
      setMediaUrl('');
      setMediaDataUrl('');
      setMediaCaption('');
      setPostExtras(EMPTY_POST_EXTRAS);
      setPostBg('none');
      setShowPreview(false);
      setComposerExpanded(false);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setPosting(false);
    }
  };

  const handleEditPostContent = async (
    post: SocialPostItem,
    isPrivateLocal: boolean,
    nextBody: string,
    nextMeta?: { bg: string; font: VinaBookFont; align: VinaBookAlign },
    nextMedia?: {
      mediaType: SocialPostItem['mediaType'];
      mediaUrl: string;
      mediaDataUrl: string;
      mediaCaption: string;
    }
  ): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }
    const cleanText = normalizeCompactLines(nextBody);
    const effectiveMediaType = nextMedia ? nextMedia.mediaType : post.mediaType;
    if (!cleanText && effectiveMediaType === 'none') {
      notify('Nội dung bài viết không được để trống.');
      return false;
    }
    const { meta } = parseVinaBookContent(post.content);
    const mergedMeta = nextMeta ? { ...meta, ...nextMeta } : meta;
    const updatedContent = encodeVinaBookContent(mergedMeta, cleanText);

    if (isPrivateLocal) {
      const nextList = privatePosts.map((p) =>
        p.id === post.id
          ? {
              ...p,
              content: updatedContent,
              ...(nextMedia || {}),
              updatedAt: Date.now(),
            }
          : p
      );
      setPrivatePosts(nextList);
      savePrivatePosts(user.uid, nextList);
      notify('Đã lưu chỉnh sửa bài viết riêng tư!');
      return true;
    }

    if (post.commentsCount > 0) {
      notify('Bài viết đã có bình luận nên đã khóa chỉnh sửa — bạn chỉ có thể xóa bài viết.');
      return false;
    }
    if (Date.now() - post.createdAt >= POST_EDIT_WINDOW_MS) {
      notify('Đã quá thời hạn 24 giờ kể từ lúc đăng — bạn chỉ có thể xóa bài viết.');
      return false;
    }

    try {
      await updateSocialPostContent(post.id, updatedContent, nextMedia);
      notify('Đã lưu chỉnh sửa bài viết & video VinaBook!');
      return true;
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
      return false;
    }
  };

  const openMemberProfile = (target: ProfileTargetMember) => {
    setProfileTarget(target);
    setActiveTab('profile');
  };

  const openMyProfile = () => {
    if (!user) {
      onSignIn();
      return;
    }
    openMemberProfile({
      uid: user.uid,
      name: user.displayName || user.email?.split('@')[0] || 'Thành viên VinaOffice',
      photo: user.photoURL || '',
      email: user.email || undefined,
      planLabel: userProfile?.plan ? `Gói ${userProfile.plan.toUpperCase()}` : undefined,
    });
  };

  const handleChangePostAudience = async (
    post: SocialPostItem,
    isPrivateLocal: boolean,
    nextAudience: VinaBookAudience
  ) => {
    if (!user) return;
    const { meta, body } = parseVinaBookContent(post.content);
    const updatedContent = encodeVinaBookContent({ ...meta, audience: nextAudience }, body);

    try {
      if (isPrivateLocal && nextAudience !== 'private') {
        await createSocialPost(user, {
          content: updatedContent,
          category: post.category,
          mediaType: post.mediaType,
          mediaUrl: post.mediaUrl,
          mediaDataUrl: post.mediaDataUrl,
          mediaCaption: post.mediaCaption,
        });
        const remaining = privatePosts.filter((p) => p.id !== post.id);
        setPrivatePosts(remaining);
        savePrivatePosts(user.uid, remaining);
        notify(`Đã chuyển bài viết sang chế độ ${nextAudience === 'friends' ? 'Bạn bè' : 'Công khai'}!`);
      } else if (!isPrivateLocal && nextAudience === 'private') {
        const localCopy: SocialPostItem = {
          ...post,
          id: `priv_${Date.now()}`,
          content: updatedContent,
          updatedAt: Date.now(),
        };
        const nextPrivate = [localCopy, ...privatePosts];
        setPrivatePosts(nextPrivate);
        savePrivatePosts(user.uid, nextPrivate);
        await deleteSocialPost(post.id);
        notify('Đã chuyển bài viết sang chế độ riêng tư (Chỉ mình tôi)!');
      } else if (!isPrivateLocal) {
        await updateSocialPostContent(post.id, updatedContent);
        notify(`Đã cập nhật quyền riêng tư: ${nextAudience === 'friends' ? 'Bạn bè' : 'Công khai'}!`);
      }
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const requestDeletePost = (post: SocialPostItem, isPrivateLocal: boolean) => {
    setConfirmAction({ kind: 'delete_post', post, isPrivateLocal });
  };

  const executeDeletePost = async (post: SocialPostItem, isPrivateLocal: boolean) => {
    if (isPrivateLocal && user) {
      const remaining = privatePosts.filter((p) => p.id !== post.id);
      setPrivatePosts(remaining);
      savePrivatePosts(user.uid, remaining);
      notify('Đã xóa vĩnh viễn bài viết riêng tư.');
      return;
    }
    try {
      await deleteSocialPost(post.id);
      notify(post.mediaType === 'video_link' ? 'Đã xóa vĩnh viễn bài đăng video.' : 'Đã xóa vĩnh viễn bài đăng.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleArchivePost = async (post: SocialPostItem, isPrivateLocal: boolean) => {
    if (!user) {
      onSignIn();
      return;
    }
    try {
      await saveArchivedSocialPost(user, post);
      if (isPrivateLocal) {
        const remaining = privatePosts.filter((p) => p.id !== post.id);
        setPrivatePosts(remaining);
        savePrivatePosts(user.uid, remaining);
      } else {
        await deleteSocialPost(post.id);
      }
      notify('Đã chuyển bài viết vào Kho lưu trữ riêng tư! Bạn có thể khôi phục bất cứ lúc nào.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleRestoreArchivedPost = async (
    item: ArchivedSocialPostItem,
    targetAudience: VinaBookAudience
  ) => {
    if (!user) {
      onSignIn();
      return;
    }
    const { meta, body } = parseVinaBookContent(item.content);
    const restoredContent = encodeVinaBookContent({ ...meta, audience: targetAudience }, body);
    try {
      if (targetAudience === 'private') {
        const localItem: SocialPostItem = {
          id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          authorId: user.uid,
          authorName: item.authorName || user.displayName || 'Bạn',
          authorPhoto: item.authorPhoto || user.photoURL || '',
          category: item.category,
          content: restoredContent,
          mediaType: item.mediaType,
          mediaUrl: item.mediaUrl,
          mediaDataUrl: item.mediaDataUrl,
          mediaCaption: item.mediaCaption,
          likesCount: 0,
          likedByUids: [],
          commentsCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        const nextList = [localItem, ...privatePosts];
        setPrivatePosts(nextList);
        savePrivatePosts(user.uid, nextList);
      } else {
        await createSocialPost(user, {
          content: restoredContent,
          category: item.category,
          mediaType: item.mediaType,
          mediaUrl: item.mediaUrl,
          mediaDataUrl: item.mediaDataUrl,
          mediaCaption: item.mediaCaption,
        });
      }
      await deleteArchivedSocialPost(user, item.id);
      notify(
        `Đã khôi phục bài viết từ Kho lưu trữ (${
          targetAudience === 'public' ? 'Công khai' : targetAudience === 'friends' ? 'Bạn bè' : 'Chỉ mình tôi'
        })!`
      );
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const executeDeleteArchivedPost = async (item: ArchivedSocialPostItem) => {
    if (!user) return;
    try {
      await deleteArchivedSocialPost(user, item.id);
      notify('Đã xóa vĩnh viễn bài viết khỏi Kho lưu trữ.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleSharePost = (post: SocialPostItem) => {
    setSharingPost(post);
  };

  const handleJumpToPost = (postId: string) => {
    setActiveTab('feed');
    setCategoryFilter('all');
    setAudienceFilter('all');
    setFocusedPostId(postId);
    setExpandedComments((prev) => ({ ...prev, [postId]: true }));
  };

  const handleRepostToFeed = async (
    originalPost: SocialPostItem,
    caption: string,
    audience: VinaBookAudience
  ): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }
    const { body: origBody } = parseVinaBookContent(originalPost.content);
    const cleanOrig = (origBody || originalPost.mediaCaption || 'Bài viết trên VinaBook')
      .replace(/\[\[VINA_REPOST:[^\]]+\]\]/g, '')
      .replace(/[|\]]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 180);
    const safeAuthor = (originalPost.authorName || 'Thành viên').replace(/[|\]]/g, ' ').trim();
    const repostTag = `[[VINA_REPOST:${originalPost.id}|${safeAuthor}|${cleanOrig}]]`;
    const combinedBody = caption ? `${caption}\n${repostTag}` : repostTag;
    const encoded = encodeVinaBookContent(
      { audience, bg: 'none', font: 'sans', align: 'left' },
      combinedBody
    );

    try {
      if (audience === 'private') {
        const localItem: SocialPostItem = {
          id: `priv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          authorId: user.uid,
          authorName: user.displayName || user.email || 'Bạn',
          authorPhoto: user.photoURL || '',
          category: originalPost.category,
          content: encoded,
          mediaType: originalPost.mediaType,
          mediaUrl: originalPost.mediaUrl || '',
          mediaDataUrl: originalPost.mediaDataUrl || '',
          mediaCaption: originalPost.mediaCaption || '',
          likesCount: 0,
          likedByUids: [],
          commentsCount: 0,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        const nextList = [localItem, ...privatePosts];
        setPrivatePosts(nextList);
        savePrivatePosts(user.uid, nextList);
        notify('Đã lưu bài chia sẻ vào mục Riêng tư của bạn!');
      } else {
        await createSocialPost(user, {
          content: encoded,
          category: originalPost.category,
          mediaType: originalPost.mediaType,
          mediaUrl: originalPost.mediaUrl || '',
          mediaDataUrl: originalPost.mediaDataUrl || '',
          mediaCaption: originalPost.mediaCaption || '',
        });
        notify('Đã chia sẻ bài viết lên Bảng tin VinaBook của bạn!');
      }
      return true;
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
      return false;
    }
  };

  const handleSendPostToFriendChat = async (
    friend: { uid: string; name: string; avatar?: string },
    originalPost: SocialPostItem,
    excerpt: string
  ): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }
    try {
      const safeAuthor = (originalPost.authorName || 'Thành viên').replace(/[|\]]/g, ' ').trim();
      const safeExcerpt = excerpt.replace(/[|\]]/g, ' ').trim().slice(0, 140);
      await sendVinaChatMessage(user, {
        roomId: buildDmRoomId(user.uid, friend.uid),
        roomType: 'dm',
        recipientId: friend.uid,
        recipientName: friend.name,
        text: `[[VINA_POST:${originalPost.id}|${safeAuthor}|${safeExcerpt}]]`,
        mediaDataUrl: '',
      });
      notify(`Đã gửi bài viết tới ${friend.name} qua VinaChat!`);
      return true;
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
      return false;
    }
  };

  const handleSendPostToCommunityChat = async (
    channelId: string,
    channelLabel: string,
    originalPost: SocialPostItem,
    excerpt: string
  ): Promise<boolean> => {
    if (!user) {
      onSignIn();
      return false;
    }
    try {
      const safeAuthor = (originalPost.authorName || 'Thành viên').replace(/[|\]]/g, ' ').trim();
      const safeExcerpt = excerpt.replace(/[|\]]/g, ' ').trim().slice(0, 140);
      await sendVinaChatMessage(user, {
        roomId: channelId,
        roomType: 'community',
        text: `[[VINA_POST:${originalPost.id}|${safeAuthor}|${safeExcerpt}]]`,
        mediaDataUrl: '',
      });
      notify(`Đã chia sẻ bài viết vào phòng #${channelLabel}!`);
      return true;
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
      return false;
    }
  };

  const handleSharePostToStory = (originalPost: SocialPostItem, excerpt: string) => {
    if (!user) {
      onSignIn();
      return;
    }
    appendSharedPostStory({
      authorUid: user.uid,
      authorName: user.displayName || user.email?.split('@')[0] || 'Thành viên VinaOffice',
      authorPhoto: user.photoURL || '',
      text: `🔁 ${originalPost.authorName}: "${excerpt}"`,
      imageDataUrl: originalPost.mediaType === 'image' ? originalPost.mediaDataUrl || originalPost.mediaUrl : undefined,
    });
    notify('Đã chia sẻ bài viết lên thanh Tin 24h VinaBook!');
  };

  const handleSendFriendRequest = async (target: { uid: string; name: string; photo?: string }) => {
    if (!user) {
      onSignIn();
      return;
    }
    try {
      const res = await sendFriendRequest(user, target);
      if (res?.status === 'accepted') {
        notify(`Bạn và ${target.name} đã trở thành bạn bè! Có thể nhắn tin kể cả khi offline.`);
      } else {
        notify(`Đã gửi lời mời kết bạn tới ${target.name}!`);
      }
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleRespondFriendRequest = async (reqId: string, status: 'accepted' | 'rejected') => {
    try {
      await respondFriendRequest(reqId, status);
      notify(
        status === 'accepted'
          ? 'Đã đồng ý kết bạn! Giờ 2 bạn có thể nhắn tin offline bất cứ lúc nào.'
          : 'Đã từ chối lời mời kết bạn.'
      );
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleCancelFriendRequest = async (reqId: string) => {
    try {
      await removeFriendRequest(reqId);
      notify('Đã hủy lời mời kết bạn.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    }
  };

  const handleStartDm = (target: { uid: string; name: string; avatar?: string }) => {
    if (!user) {
      onSignIn();
      return;
    }
    if (target.uid === user.uid) return;
    setDmTarget(target);
    setChatRoomMode('dm');
    setActiveTab('chat');
  };

  const handleChatImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressUploadImage(file, 240_000);
      setChatMediaUrl(compressed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể nén ảnh.');
    }
    e.target.value = '';
  };

  const sendChatTextDirect = async (textPayload: string) => {
    if (!user) {
      onSignIn();
      return;
    }
    setChatSending(true);
    try {
      if (chatRoomMode === 'dm' && dmTarget) {
        await sendVinaChatMessage(user, {
          roomId: buildDmRoomId(user.uid, dmTarget.uid),
          roomType: 'dm',
          recipientId: dmTarget.uid,
          recipientName: dmTarget.name,
          text: textPayload,
          mediaDataUrl: '',
        });
      } else {
        await sendVinaChatMessage(user, {
          roomId: communityRoomId,
          roomType: 'community',
          text: textPayload,
          mediaDataUrl: '',
        });
      }
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setChatSending(false);
    }
  };

  const emitTypingSignal = () => {
    if (!user || vinaChatWsRef.current?.readyState !== WebSocket.OPEN) return;
    const now = Date.now();
    if (now - lastTypingSentRef.current < 1600) return;
    lastTypingSentRef.current = now;
    const activeRoomId =
      chatRoomMode === 'dm' && dmTarget ? buildDmRoomId(user.uid, dmTarget.uid) : communityRoomId;
    vinaChatWsRef.current.send(
      JSON.stringify({
        type: 'chat:typing',
        roomId: activeRoomId,
        targetUserId: chatRoomMode === 'dm' && dmTarget ? dmTarget.uid : undefined,
        fromName: user.displayName || user.email?.split('@')[0] || 'Thành viên',
      })
    );
  };

  const toggleVoiceRecord = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    if (recordingVoice && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecordingVoice(false);
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      notify('Trình duyệt của bạn không hỗ trợ ghi âm trực tiếp.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/ogg';
      const rec = new MediaRecorder(stream, { mimeType });
      voiceChunksRef.current = [];
      voiceStartedAtRef.current = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) voiceChunksRef.current.push(ev.data);
      };
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const secs = Math.max(1, Math.round((Date.now() - voiceStartedAtRef.current) / 1000));
        const blob = new Blob(voiceChunksRef.current, { type: mimeType });
        if (blob.size < 400) return;
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ''));
            reader.onerror = () => reject(new Error('Lỗi đọc ghi âm'));
            reader.readAsDataURL(blob);
          });
          const resp = await fetch('/api/social/upload-media', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ dataUrl, mimeType, filename: `voice-${Date.now()}.webm` }),
          });
          const data = await resp.json().catch(() => ({}));
          if (!resp.ok || !data?.url) throw new Error(data?.error || 'Tải ghi âm thất bại.');
          await sendChatTextDirect(`[[VINA_AUDIO:${data.url}|${secs}]]`);
          notify('Đã gửi tin nhắn thoại!');
        } catch (err) {
          notify(err instanceof Error ? err.message : 'Không thể gửi tin nhắn thoại.');
        }
      };
      mediaRecorderRef.current = rec;
      rec.start();
      setRecordingVoice(true);
    } catch {
      notify('Vui lòng cấp quyền Micro để gửi tin nhắn thoại.');
    }
  };

  const handleSendDocCard = async (doc: OfficeDocument) => {
    setShowChatDocPicker(false);
    const safeTitle = (doc.title || 'Tài liệu VinaOffice').replace(/\|/g, ' - ').slice(0, 120);
    await sendChatTextDirect(`[[VINA_DOC:${doc.id}|${doc.type}|${safeTitle}]]`);
    notify(`Đã gửi thẻ tài liệu "${safeTitle}" vào VinaChat!`);
  };

  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    if (!chatDraft.trim() && !chatMediaUrl) return;
    setChatSending(true);
    try {
      if (chatRoomMode === 'dm' && dmTarget) {
        await sendVinaChatMessage(user, {
          roomId: buildDmRoomId(user.uid, dmTarget.uid),
          roomType: 'dm',
          recipientId: dmTarget.uid,
          recipientName: dmTarget.name,
          text: chatDraft.trim(),
          mediaDataUrl: chatMediaUrl,
        });
      } else {
        await sendVinaChatMessage(user, {
          roomId: communityRoomId,
          roomType: 'community',
          text: chatDraft.trim(),
          mediaDataUrl: chatMediaUrl,
        });
      }
      setChatDraft('');
      setChatMediaUrl('');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setChatSending(false);
    }
  };

  const handleCreateCloudBackup = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setBackupBusy(true);
    try {
      const label =
        backupLabel.trim() ||
        `Sao lưu ${new Date().toLocaleDateString('vi-VN')} ${new Date().toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
      const payload = JSON.stringify({
        version: 'vinaoffice-backup-v1',
        exportedAt: Date.now(),
        accountEmail: user.email || '',
        docs: officeDocs,
      });
      await savePersonalAccountBackup(user, {
        label,
        docCount: officeDocs.length,
        snapshotJson: payload,
      });
      setBackupLabel('');
      await loadBackups();
      notify(`Đã sao lưu riêng ${officeDocs.length} tài liệu lên tài khoản Google (${user.email})!`);
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  const handleDownloadBackupFile = (docsToExport: OfficeDocument[], filenamePrefix = 'vinaoffice-backup') => {
    const payload = JSON.stringify(
      {
        version: 'vinaoffice-backup-v1',
        exportedAt: Date.now(),
        accountEmail: user?.email || 'local',
        docs: docsToExport,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.vinaoffice-backup.json`);
    notify('Đã tải tệp .vinaoffice-backup.json — bạn có thể lưu vào Google Drive cá nhân!');
  };

  const handleRestoreSnapshot = (item: PersonalBackupItem) => {
    try {
      const parsed = JSON.parse(item.snapshotJson);
      const docs = Array.isArray(parsed?.docs) ? (parsed.docs as OfficeDocument[]) : [];
      if (docs.length === 0) {
        notify('Bản sao lưu không có tài liệu hợp lệ.');
        return;
      }
      onRestoreDocs(docs);
      notify(`Đã khôi phục ${docs.length} tài liệu từ bản sao lưu "${item.label}"!`);
    } catch {
      notify('Không thể đọc dữ liệu bản sao lưu này.');
    }
  };

  const handleRestoreFromLocalFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const docs = Array.isArray(parsed?.docs) ? (parsed.docs as OfficeDocument[]) : [];
      if (docs.length === 0) {
        notify('Tệp không đúng định dạng bản sao lưu VinaOffice.');
      } else {
        onRestoreDocs(docs);
        notify(`Đã khôi phục thành công ${docs.length} tài liệu từ tệp backup!`);
      }
    } catch {
      notify('Lỗi đọc tệp sao lưu JSON.');
    }
    e.target.value = '';
  };

  const handleDeleteSnapshot = async (id: string) => {
    if (!user) return;
    setBackupBusy(true);
    try {
      await deletePersonalAccountBackup(user, id);
      setBackups((prev) => prev.filter((b) => b.id !== id));
      notify('Đã xóa bản sao lưu cá nhân.');
    } catch (err) {
      notify(formatFriendlyCloudError(err, lang));
    } finally {
      setBackupBusy(false);
    }
  };

  const composerHasMedia =
    (mediaType === 'image' ? Boolean(mediaDataUrl) : Boolean(mediaUrl.trim())) ||
    Boolean(postExtras.gifUrl);
  const activeDmIsFriend = dmTarget ? acceptedFriendUidSet.has(dmTarget.uid) : false;
  const activeDmIsOnline = dmTarget ? onlineUidSet.has(dmTarget.uid) : false;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Clean Single-Row Compact Header (Zero Text Squish) */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80 dark:border-slate-800">
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
            <Users className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-slate-900 dark:text-white whitespace-nowrap leading-tight">
              {isVi ? 'VinaBook & VinaChat' : 'VinaBook & VinaChat'}
            </h1>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {isVi ? 'Bảng tin · Gọi Video · Chat đội nhóm' : 'Social Feed · Video Call · Team Chat'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 min-w-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('feed')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'feed'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Bảng tin</span>
              {incomingFriendRequests.length > 0 && (
                <span className="px-1.5 py-0 rounded-full bg-rose-500 text-white text-[10px] font-bold tabular-nums">
                  {incomingFriendRequests.length}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={openMyProfile}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'profile'
                  ? 'bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
              title="Mở trang cá nhân VinaBook của bạn"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Cá nhân</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'chat'
                  ? 'bg-white dark:bg-slate-700 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                VinaChat ({acceptedFriends.length > 0 ? acceptedFriends.length : onlineUsers.length})
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('templates')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'templates'
                  ? 'bg-white dark:bg-slate-700 text-violet-700 dark:text-violet-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Kho Mẫu</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('backup')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === 'backup'
                  ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-2xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Sao lưu</span>
            </button>
          </div>

          {onShareLink && (
            <button
              type="button"
              onClick={onShareLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Link2 className="w-3.5 h-3.5 text-blue-600" />
              <span className="hidden sm:inline">Chia sẻ</span>
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-xs font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Đóng</span>
            </button>
          )}
        </div>
      </div>

      {toast && (
        <div className="px-4 py-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* ===================== TAB 1: VINABOOK MEDIA FEED ===================== */}
      {activeTab === 'feed' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Feed Column */}
          <div className="lg:col-span-8 space-y-4">
            {/* 24h VinaBook Stories Bar */}
            <VinaBookStoriesBar user={user} onSignIn={onSignIn} onNotify={notify} />

            {/* Hidden Image & Direct Video Inputs shared between Compact Trigger Bar & Expanded Composer */}
            <input
              ref={postImageInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => void handlePostImageUpload(e)}
            />
            <input
              ref={postVideoInputRef}
              type="file"
              accept="video/mp4,video/webm,video/quicktime,video/*"
              className="hidden"
              onChange={(e) => void handlePostVideoUpload(e)}
            />

            {/* Compact Collapsible Composer */}
            {!composerExpanded ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2.5 shadow-2xs">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={openMyProfile}
                    className="shrink-0 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500"
                    title="Mở trang cá nhân của bạn"
                  >
                    {user?.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || ''}
                        className="w-9 h-9 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center">
                        {(user?.displayName || 'V').slice(0, 1).toUpperCase()}
                      </div>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
                    }}
                    className="flex-1 text-left px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700/80 text-xs sm:text-[13px] text-slate-500 dark:text-slate-400 transition-colors truncate"
                  >
                    {user
                      ? `${user.displayName || 'Bạn'} ơi, bạn đang nghĩ gì thế?`
                      : 'Đăng nhập để chia sẻ bài viết lên VinaBook...'}
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      postImageInputRef.current?.click();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-emerald-600" />
                    <span>Ảnh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      postVideoInputRef.current?.click();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <Film className="w-4 h-4 text-rose-600" />
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPostBg(postBg === 'none' ? 'ocean' : postBg);
                      setComposerExpanded(true);
                      window.setTimeout(() => composerTextareaRef.current?.focus(), 60);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <Palette className="w-4 h-4 text-violet-600" />
                    <span>Nền màu</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerExpanded(true);
                      setShowAddToPostModal(true);
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 transition-colors"
                  >
                    <PlusCircle className="w-4 h-4 text-amber-500" />
                    <span>Thêm vào bài</span>
                  </button>
                </div>
              </div>
            ) : (
            <form
              onSubmit={(e) => void handlePublishPost(e)}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-blue-200/80 dark:border-blue-900/70 p-4 space-y-3 shadow-xs"
            >
              {/* Top Row: User + Audience Selector + Collapse */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2.5">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || ''}
                      className="w-9 h-9 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold text-sm flex items-center justify-center shrink-0">
                      {(user?.displayName || 'V').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white">
                      {user?.displayName || user?.email?.split('@')[0] || 'Thành viên VinaBook'}
                    </div>
                    <div className="flex items-center gap-1 mt-0.5">
                      {AUDIENCE_OPTIONS.map((opt) => {
                        const Icon = opt.Icon;
                        const active = postAudience === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPostAudience(opt.id)}
                            title={opt.desc}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                              active
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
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

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowPreview((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors ${
                      showPreview
                        ? 'bg-blue-50 dark:bg-blue-950/50 border-blue-300 dark:border-blue-800 text-blue-700 dark:text-blue-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{showPreview ? 'Đang xem trước' : 'Xem trước'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setComposerExpanded(false)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                    title="Thu gọn khung soạn bài"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Thu gọn</span>
                  </button>
                </div>
              </div>

              {/* Rich Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1 p-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('**', '**')}
                  title="Chữ đậm (bôi đen chữ rồi bấm)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Bold className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('*', '*')}
                  title="Chữ nghiêng (bôi đen chữ rồi bấm)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Italic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('__', '__')}
                  title="Gạch chân (bôi đen chữ rồi bấm)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Underline className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('==', '==')}
                  title="Tô sáng nổi bật (bôi đen chữ rồi bấm)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-amber-600 dark:text-amber-400"
                >
                  <Highlighter className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('## ', '', true)}
                  title="Tiêu đề (## )"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Heading2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('- ', '', true)}
                  title="Danh sách gạch đầu dòng"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('> ', '', true)}
                  title="Trích dẫn"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Quote className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => applyTextFormat('`', '`')}
                  title="Đoạn mã / công thức (`code`)"
                  className="p-1.5 rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200"
                >
                  <Code className="w-3.5 h-3.5" />
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <select
                  value={postFont}
                  onChange={(e) => setPostFont(e.target.value as VinaBookFont)}
                  className="px-1.5 py-1 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200"
                  title="Kiểu chữ bài đăng"
                >
                  <option value="sans">Chữ Hiện đại (Sans)</option>
                  <option value="serif">Chữ Báo chí (Serif)</option>
                  <option value="mono">Chữ Kỹ thuật (Mono)</option>
                </select>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setPostAlign((a) => (a === 'left' ? 'center' : 'left'))}
                  title={postAlign === 'left' ? 'Đang căn trái — bấm để căn giữa' : 'Đang căn giữa — bấm để căn trái'}
                  className={`p-1.5 rounded-lg ${
                    postAlign === 'center'
                      ? 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300'
                      : 'hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  {postAlign === 'center' ? <AlignCenter className="w-3.5 h-3.5" /> : <AlignLeft className="w-3.5 h-3.5" />}
                </button>
                <span className="w-px h-4 bg-slate-200 dark:bg-slate-700 mx-0.5" />
                <VinaBookEmojiButton
                  size="sm"
                  position="bottom"
                  align="left"
                  onSelect={insertComposerEmoji}
                />
              </div>

              {/* Textarea OR Live Rich Preview */}
              {showPreview ? (
                <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-slate-50/70 dark:bg-slate-950/40 p-3.5 min-h-[88px]">
                  {postContent.trim() ? (
                    <VinaBookRichText
                      body={postContent}
                      meta={{
                        audience: postAudience,
                        bg: composerHasMedia ? 'none' : postBg,
                        font: postFont,
                        align: postAlign,
                      }}
                    />
                  ) : (
                    <div className="text-xs text-slate-400">Nhập nội dung để xem trước kiểu hiển thị...</div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <textarea
                    ref={composerTextareaRef}
                    value={postContent}
                    onChange={(e) => setPostContent(e.target.value)}
                    rows={4}
                    placeholder={
                      user
                        ? `${user.displayName || 'Bạn'} ơi, bôi đen chữ rồi bấm B (đậm), Tô sáng, Nghiêng, Gạch chân hoặc đổi kiểu chữ...`
                        : 'Đăng nhập Google để đăng bài chia sẻ ảnh, video, tài liệu lên VinaBook...'
                    }
                    className={`w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[13.5px] leading-[1.42] focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y ${
                      postFont === 'serif' ? 'font-serif' : postFont === 'mono' ? 'font-mono' : 'font-sans'
                    } ${postAlign === 'center' ? 'text-center' : 'text-left'}`}
                  />
                  {postContent.trim() &&
                    (hasRichMarkdownTokens(postContent) ||
                      postFont !== 'sans' ||
                      postAlign !== 'left' ||
                      (!composerHasMedia && postBg !== 'none')) && (
                      <div className="rounded-xl border border-blue-100 dark:border-blue-900/70 bg-blue-50/30 dark:bg-slate-950/50 p-3 space-y-1">
                        <div className="text-[10px] font-bold text-blue-600 dark:text-blue-400">
                          Xem trước trực tiếp định dạng bài viết:
                        </div>
                        <VinaBookRichText
                          body={postContent}
                          meta={{
                            audience: postAudience,
                            bg: composerHasMedia ? 'none' : postBg,
                            font: postFont,
                            align: postAlign,
                          }}
                        />
                      </div>
                    )}
                </div>
              )}

              {/* Colored Status Card Background Picker (when no media attached) */}
              {!composerHasMedia && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                    Nền bài viết:
                  </span>
                  {STATUS_CARD_BACKGROUNDS.map((bg) => (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setPostBg(bg.id)}
                      title={bg.label}
                      className={`w-6 h-6 rounded-lg transition-transform ${bg.previewClass} ${
                        postBg === bg.id
                          ? 'ring-2 ring-blue-600 ring-offset-1 scale-110'
                          : 'hover:scale-105 opacity-85'
                      }`}
                    />
                  ))}
                </div>
              )}

              {/* Media Attachment Preview / Link Input */}
              {mediaType === 'image' && mediaDataUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                  <img src={mediaDataUrl} alt="Ảnh đính kèm" className="max-h-72 w-full object-contain" />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('none');
                      setMediaDataUrl('');
                      setMediaCaption('');
                    }}
                    className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {uploadingVideo && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-2">
                  <Film className="w-4 h-4 animate-bounce" />
                  <span>Đang tải video trực tiếp lên VinaBook... Vui lòng chờ giây lát.</span>
                </div>
              )}

              {mediaType === 'video_link' && mediaUrl.startsWith('/api/social/media/') && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-black">
                  <video controls playsInline preload="metadata" src={mediaUrl} className="max-h-80 w-full" />
                  <button
                    type="button"
                    onClick={() => setConfirmAction({ kind: 'remove_composer_video' })}
                    className="absolute top-2 right-2 p-1.5 rounded-full bg-slate-900/80 text-white hover:bg-rose-600 transition-colors"
                    title="Gỡ video (sẽ hỏi xác nhận)"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {(mediaType === 'video_link' || mediaType === 'audio_link' || mediaType === 'doc_link') &&
                !(mediaType === 'video_link' && mediaUrl.startsWith('/api/social/media/')) && (
                <div className="flex flex-col sm:flex-row gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                  {mediaType === 'video_link' && (
                    <button
                      type="button"
                      disabled={uploadingVideo}
                      onClick={() => postVideoInputRef.current?.click()}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shrink-0 whitespace-nowrap"
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Tải video từ máy</span>
                    </button>
                  )}
                  <input
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder={
                      mediaType === 'video_link'
                        ? 'Hoặc dán link YouTube / MP4...'
                        : mediaType === 'audio_link'
                        ? 'Dán link file Audio MP3/WAV...'
                        : 'Dán link tài liệu VinaOffice hoặc công cụ...'
                    }
                    className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <input
                    value={mediaCaption}
                    onChange={(e) => setMediaCaption(e.target.value)}
                    placeholder="Tên hiển thị (tùy chọn)"
                    className="sm:w-44 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('none');
                      setMediaUrl('');
                      setMediaCaption('');
                    }}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Attached Facebook-Style Extras Summary Chips + GIF Preview */}
              {(postExtras.feeling ||
                postExtras.checkin ||
                postExtras.taggedUsers.length > 0 ||
                postExtras.ctaMessage ||
                postExtras.ctaWhatsApp ||
                postExtras.ctaCall) && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {postExtras.feeling && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                      <span>{postExtras.feeling}</span>
                      <button
                        type="button"
                        onClick={() => setPostExtras((prev) => ({ ...prev, feeling: '' }))}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {postExtras.taggedUsers.length > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      <UserPlus className="w-3 h-3" />
                      <span>
                        cùng với {postExtras.taggedUsers.map((u) => u.name).join(', ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPostExtras((prev) => ({ ...prev, taggedUsers: [] }))}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {postExtras.checkin && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                      <MapPin className="w-3 h-3" />
                      <span>tại {postExtras.checkin}</span>
                      <button
                        type="button"
                        onClick={() => setPostExtras((prev) => ({ ...prev, checkin: '' }))}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {postExtras.ctaMessage && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                      <MessageCircle className="w-3 h-3" />
                      <span>Nút Nhận tin nhắn VinaChat</span>
                      <button
                        type="button"
                        onClick={() => setPostExtras((prev) => ({ ...prev, ctaMessage: false }))}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {postExtras.ctaWhatsApp && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <MessageSquare className="w-3 h-3" />
                      <span>WhatsApp / Zalo: {postExtras.ctaWhatsApp}</span>
                      <button
                        type="button"
                        onClick={() => setPostExtras((prev) => ({ ...prev, ctaWhatsApp: '' }))}
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {postExtras.ctaCall && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      <PhoneCall className="w-3 h-3" />
                      <span>
                        Nhận cuộc gọi{postExtras.ctaCallPhone ? ` (${postExtras.ctaCallPhone})` : ' VinaCall'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPostExtras((prev) => ({ ...prev, ctaCall: false, ctaCallPhone: '' }))
                        }
                        className="hover:text-rose-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}

              {postExtras.gifUrl && (
                <div className="relative rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                  <img
                    src={postExtras.gifUrl}
                    alt="GIF đính kèm"
                    className="max-h-64 w-full object-contain"
                  />
                  <span className="absolute bottom-2 left-2 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-black">
                    GIF
                  </span>
                  <button
                    type="button"
                    onClick={() => setPostExtras((prev) => ({ ...prev, gifUrl: '' }))}
                    className="absolute top-2 right-2 p-1 rounded-full bg-slate-900/75 text-white hover:bg-slate-900"
                    title="Gỡ ảnh GIF"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Facebook-Style "Thêm vào bài viết của bạn" Interactive Bar */}
              <button
                type="button"
                onClick={() => setShowAddToPostModal(true)}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:bg-blue-50/60 dark:hover:bg-blue-950/30 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
              >
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Thêm vào bài viết của bạn
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="p-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600" title="Ảnh/video">
                    <ImageIcon className="w-3.5 h-3.5" />
                  </span>
                  <span className="p-1 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600" title="Gắn thẻ người khác">
                    <UserPlus className="w-3.5 h-3.5" />
                  </span>
                  <span className="p-1 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-600" title="Video trực tiếp">
                    <Radio className="w-3.5 h-3.5" />
                  </span>
                  <span className="p-1 rounded-lg bg-orange-50 dark:bg-orange-950/50 text-rose-500" title="Check in">
                    <MapPin className="w-3.5 h-3.5" />
                  </span>
                  <span className="p-1 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-500" title="Cảm xúc/hoạt động">
                    <Smile className="w-3.5 h-3.5" />
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950/50 text-teal-600 text-[9px] font-black" title="Ảnh GIF">
                    GIF
                  </span>
                  <span className="p-1 rounded-lg bg-sky-50 dark:bg-sky-950/50 text-sky-600 hidden sm:inline-flex" title="Nhận tin nhắn / WhatsApp / Gọi">
                    <PhoneCall className="w-3.5 h-3.5" />
                  </span>
                </span>
              </button>

              {/* Bottom Media & Publish Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => postImageInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Ảnh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('video_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Film className="w-3.5 h-3.5 text-rose-600" />
                    <span>Video</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('audio_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <Music className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaType('doc_link');
                      setPostBg('none');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    <FileText className="w-3.5 h-3.5 text-blue-600" />
                    <span>Link Tài liệu</span>
                  </button>
                  <select
                    value={postCategory}
                    onChange={(e) => setPostCategory(e.target.value as SocialPostItem['category'])}
                    className="px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold"
                  >
                    {POST_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.labelVi}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  disabled={posting}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{user ? (posting ? 'Đang đăng...' : 'Đăng bài') : 'Đăng nhập để đăng'}</span>
                </button>
              </div>
            </form>
            )}

            {/* Audience + Archive Vault + Category Filter Strip */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Mọi quyền xem' },
                    { id: 'public', label: '🌐 Công khai' },
                    { id: 'friends', label: '👥 Bạn bè' },
                    { id: 'private', label: `🔒 Riêng tư (${privatePosts.length})` },
                    { id: 'archived', label: `📦 Kho lưu trữ (${archivedPosts.length})` },
                  ] as const
                ).map((af) => (
                  <button
                    key={af.id}
                    type="button"
                    onClick={() => setAudienceFilter(af.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                      audienceFilter === af.id
                        ? af.id === 'archived'
                          ? 'bg-amber-600 text-white'
                          : 'bg-blue-600 text-white'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {af.label}
                  </button>
                ))}
              </div>

              {audienceFilter !== 'archived' && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                      categoryFilter === 'all'
                        ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                        : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    Tất cả ({visibleFeedEntries.length})
                  </button>
                  {POST_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryFilter(cat.id)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                        categoryFilter === cat.id
                          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {cat.labelVi}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Archive Vault View OR Active Posts Stream */}
            {audienceFilter === 'archived' ? (
              <div className="space-y-3">
                <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <Archive className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        Kho lưu trữ bài viết & video riêng tư ({archivedPosts.length})
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                        Chỉ mình bạn xem được các bài viết và video đã lưu trữ. Bạn có thể khôi phục lại lên Bảng tin bất cứ lúc nào.
                      </p>
                    </div>
                  </div>
                </div>

                {archivedPosts.length === 0 ? (
                  <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                    <Archive className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                    <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      Kho lưu trữ của bạn đang trống
                    </div>
                    <p className="text-xs text-slate-500">
                      Nhấn nút <strong>Lưu trữ</strong> trên bất kỳ bài viết hoặc video nào của bạn để ẩn khỏi Bảng tin mà không bị mất dữ liệu.
                    </p>
                  </div>
                ) : (
                  archivedPosts.map((item) => {
                    const parsedArch = parseVinaBookContent(item.content);
                    const ytArch =
                      item.mediaType === 'video_link' && item.mediaUrl
                        ? getYoutubeEmbedUrl(item.mediaUrl)
                        : null;
                    const archImg = item.mediaDataUrl || item.mediaUrl;
                    return (
                      <article
                        key={item.id}
                        className="rounded-2xl bg-white dark:bg-slate-900 border border-amber-200/80 dark:border-amber-900/60 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <Archive className="w-3.5 h-3.5 text-amber-600" />
                              <span>{item.authorName}</span>
                              {item.mediaType === 'video_link' && (
                                <span className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  · Có video
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              Đăng lúc {new Date(item.originalCreatedAt).toLocaleString('vi-VN')} · Lưu trữ lúc{' '}
                              {new Date(item.archivedAt).toLocaleString('vi-VN')}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => void handleRestoreArchivedPost(item, 'public')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>Khôi phục Công khai</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleRestoreArchivedPost(item, 'friends')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] font-semibold"
                            >
                              <Users className="w-3 h-3" />
                              <span>Bạn bè</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ kind: 'delete_archived', item })}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] font-semibold"
                              title="Xóa vĩnh viễn khỏi Kho lưu trữ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Xóa</span>
                            </button>
                          </div>
                        </div>

                        {parsedArch.body && (
                          <VinaBookRichText body={parsedArch.body} meta={parsedArch.meta} />
                        )}

                        {item.mediaType === 'image' && archImg && (
                          <img
                            src={archImg}
                            alt={item.mediaCaption || 'Ảnh đã lưu trữ'}
                            className="max-h-72 w-full object-contain rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
                          />
                        )}

                        {item.mediaType === 'video_link' && item.mediaUrl && (
                          ytArch ? (
                            <div className="aspect-video rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">
                              <iframe src={ytArch} title="Video đã lưu trữ" className="w-full h-full" allowFullScreen />
                            </div>
                          ) : (
                            <video
                              controls
                              playsInline
                              preload="metadata"
                              src={item.mediaUrl}
                              className="w-full max-h-80 rounded-xl border border-slate-200 dark:border-slate-800 bg-black"
                            />
                          )
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            ) : visibleFeedEntries.length === 0 ? (
              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center space-y-2">
                <Globe className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                  Chưa có bài đăng nào trong mục này
                </div>
                <p className="text-xs text-slate-500">
                  Hãy đăng bài chia sẻ hình ảnh, biểu mẫu, mẹo văn phòng hoặc chuyển bộ lọc để xem thêm!
                </p>
              </div>
            ) : (
              visibleFeedEntries.map(({ post, isPrivateLocal }) => {
                const rel = getFriendRelation(post.authorId);
                return (
                  <VinaBookPostCard
                    key={post.id}
                    post={post}
                    isPrivateLocal={isPrivateLocal}
                    user={user}
                    highlighted={focusedPostId === post.id}
                    commentsOpen={Boolean(expandedComments[post.id])}
                    friendStatus={rel.status}
                    friendReqId={rel.reqId}
                    onToggleComments={() =>
                      setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                    }
                    onOpenLightbox={setLightboxPhoto}
                    onOpenProfile={openMemberProfile}
                    onStartDm={handleStartDm}
                    onStartCall={onStartCall}
                    onSendFriendReq={(t) => void handleSendFriendRequest(t)}
                    onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
                    onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
                    onChangeAudience={(p, priv, next) => void handleChangePostAudience(p, priv, next)}
                    onEditPost={(p, priv, nextBody, nextMeta, nextMedia) =>
                      handleEditPostContent(p, priv, nextBody, nextMeta, nextMedia)
                    }
                    onArchivePost={(p, priv) => void handleArchivePost(p, priv)}
                    onDeletePost={(p, priv) => requestDeletePost(p, priv)}
                    onSharePost={(p) => handleSharePost(p)}
                    onJumpToPost={handleJumpToPost}
                    onSignIn={onSignIn}
                    onNotify={notify}
                  />
                );
              })
            )}
          </div>

          {/* Right Sidebar: Incoming Friend Requests, Friends (Offline Chat), Members & Backup */}
          <aside className="lg:col-span-4 space-y-4">
            {/* Incoming Friend Requests */}
            {incomingFriendRequests.length > 0 && (
              <div className="rounded-2xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-900 p-4 space-y-2.5">
                <h2 className="text-xs font-bold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-amber-600" />
                  <span>Lời mời kết bạn ({incomingFriendRequests.length})</span>
                </h2>
                <div className="space-y-2">
                  {incomingFriendRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200/70 dark:border-amber-900/60"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {req.fromPhoto ? (
                          <img src={req.fromPhoto} alt={req.fromName} className="w-7 h-7 rounded-full object-cover shrink-0" />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-amber-100 text-amber-700 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {req.fromName.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                          {req.fromName}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleRespondFriendRequest(req.id, 'accepted')}
                          className="px-2 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                        >
                          Đồng ý
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleRespondFriendRequest(req.id, 'rejected')}
                          className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold hover:bg-slate-200"
                        >
                          Từ chối
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Accepted Friends List (Persistent Offline Chat) */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-emerald-600" />
                  <span>Bạn bè VinaBook ({acceptedFriends.length})</span>
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('chat')}
                  className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                >
                  Mở VinaChat →
                </button>
              </div>
              {acceptedFriends.length === 0 ? (
                <p className="text-xs text-slate-400 leading-relaxed">
                  Kết bạn với đồng nghiệp trên VinaBook để nhắn tin riêng tư 1-1 kể cả khi đối phương đang offline.
                </p>
              ) : (
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {acceptedFriends.map((f) => (
                    <div key={f.uid} className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openMemberProfile({ uid: f.uid, name: f.name, photo: f.avatar || '' })}
                        className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                        title={`Xem trang cá nhân của ${f.name}`}
                      >
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.name} className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center">
                              {f.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5 ${
                              f.online ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate hover:underline">
                            {f.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {f.online ? 'Đang trực tuyến' : 'Offline · Nhận tin lưu trữ'}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleStartDm({ uid: f.uid, name: f.name, avatar: f.avatar })}
                        className="px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold hover:bg-emerald-100 shrink-0"
                      >
                        Chat
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Community Members Directory */}
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Thành viên cộng đồng ({knownMembers.length})</span>
                </h2>
              </div>
              {knownMembers.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Mời đồng nghiệp hoặc bạn bè truy cập VinaOffice để kết bạn và nhắn tin ngay tại đây.
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {knownMembers.slice(0, 10).map((m) => {
                    const rel = getFriendRelation(m.uid);
                    return (
                      <div key={m.uid} className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => openMemberProfile({ uid: m.uid, name: m.name, photo: m.avatar || '' })}
                          className="flex items-center gap-2 min-w-0 text-left hover:opacity-85"
                          title={`Xem trang cá nhân của ${m.name}`}
                        >
                          <div className="relative shrink-0">
                            {m.avatar ? (
                              <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-full object-cover" />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 font-bold text-[10px] flex items-center justify-center">
                                {m.name.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            {m.online && (
                              <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5" />
                            )}
                          </div>
                          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate hover:underline">
                            {m.name}
                          </span>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          {rel.status === 'none' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendFriendRequest({ uid: m.uid, name: m.name, photo: m.avatar })
                              }
                              className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold hover:bg-blue-100"
                            >
                              Kết bạn
                            </button>
                          )}
                          {rel.status === 'pending_out' && rel.reqId && (
                            <button
                              type="button"
                              onClick={() => void handleCancelFriendRequest(rel.reqId!)}
                              className="px-2 py-1 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[10px] font-semibold"
                            >
                              Đã gửi
                            </button>
                          )}
                          {rel.status === 'pending_in' && rel.reqId && (
                            <button
                              type="button"
                              onClick={() => void handleRespondFriendRequest(rel.reqId!, 'accepted')}
                              className="px-2 py-1 rounded-md bg-emerald-600 text-white text-[10px] font-bold"
                            >
                              Đồng ý
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleStartDm(m)}
                            className="px-2 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                          >
                            Chat
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 p-4 space-y-2.5">
              <div className="text-xs font-bold text-indigo-900 dark:text-indigo-200 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                <span>Sao lưu Tài khoản Google Riêng biệt</span>
              </div>
              <p className="text-[11px] text-indigo-800/80 dark:text-indigo-300/90 leading-relaxed">
                Mỗi tài khoản Google có kho sao lưu riêng tư tuyệt đối (chỉ chủ tài khoản đọc/khôi phục) và hỗ trợ tải tệp <code>.vinaoffice-backup.json</code> về Google Drive cá nhân.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('backup')}
                className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Mở Kho Sao lưu Cá nhân →
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ===================== TAB 1.5: FACEBOOK-STYLE PERSONAL PROFILE PAGE ===================== */}
      {activeTab === 'profile' && profileTarget && (
        <VinaBookProfilePage
          member={profileTarget}
          currentUser={user}
          posts={allAccessibleEntries.map(({ post, isPrivateLocal }) => ({ post, isPrivateLocal }))}
          friends={acceptedFriends.map((f) => ({
            uid: f.uid,
            name: f.name,
            photo: f.avatar || '',
          }))}
          templates={communityTemplatesForProfile}
          friendStatus={getFriendRelation(profileTarget.uid).status}
          friendReqId={getFriendRelation(profileTarget.uid).reqId}
          onBackToFeed={() => setActiveTab('feed')}
          onOpenComposerOnFeed={() => {
            setActiveTab('feed');
            setComposerExpanded(true);
            window.setTimeout(() => composerTextareaRef.current?.focus(), 80);
          }}
          onSendFriendReq={(t) => void handleSendFriendRequest(t)}
          onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
          onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
          onStartDm={handleStartDm}
          onStartCall={onStartCall}
          onSelectProfile={openMemberProfile}
          onOpenLightbox={setLightboxPhoto}
          onCloneTemplate={onCloneCommunityTemplate}
          renderPostCard={({ post, isPrivateLocal }) => {
            const rel = getFriendRelation(post.authorId);
            return (
              <VinaBookPostCard
                key={post.id}
                post={post}
                isPrivateLocal={isPrivateLocal}
                user={user}
                highlighted={focusedPostId === post.id}
                commentsOpen={Boolean(expandedComments[post.id])}
                friendStatus={rel.status}
                friendReqId={rel.reqId}
                onToggleComments={() =>
                  setExpandedComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                }
                onOpenLightbox={setLightboxPhoto}
                onOpenProfile={openMemberProfile}
                onStartDm={handleStartDm}
                onStartCall={onStartCall}
                onSendFriendReq={(t) => void handleSendFriendRequest(t)}
                onRespondFriendReq={(id, st) => void handleRespondFriendRequest(id, st)}
                onCancelFriendReq={(id) => void handleCancelFriendRequest(id)}
                onChangeAudience={(p, priv, next) => void handleChangePostAudience(p, priv, next)}
                onEditPost={(p, priv, nextBody, nextMeta, nextMedia) =>
                  handleEditPostContent(p, priv, nextBody, nextMeta, nextMedia)
                }
                onArchivePost={(p, priv) => void handleArchivePost(p, priv)}
                onDeletePost={(p, priv) => requestDeletePost(p, priv)}
                onSharePost={(p) => handleSharePost(p)}
                onJumpToPost={handleJumpToPost}
                onSignIn={onSignIn}
                onNotify={notify}
              />
            );
          }}
          onNotify={notify}
        />
      )}

      {/* ===================== TAB 2: VINACHAT REALTIME & OFFLINE DM ===================== */}
      {activeTab === 'chat' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[560px]">
          {/* Left Rooms, Friends (Offline DM) & Requests */}
          <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-4 overflow-y-auto max-h-[600px]">
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2">
                Phòng Chat Cộng đồng
              </div>
              {COMMUNITY_CHANNELS.map((ch) => {
                const active = chatRoomMode === 'community' && communityRoomId === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setChatRoomMode('community');
                      setCommunityRoomId(ch.id);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl transition-colors ${
                      active
                        ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-bold"># {ch.labelVi}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{ch.descVi}</div>
                  </button>
                );
              })}
            </div>

            {/* Incoming Friend Requests in VinaChat */}
            {incomingFriendRequests.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 px-2">
                  Lời mời kết bạn ({incomingFriendRequests.length})
                </div>
                {incomingFriendRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900"
                  >
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                      {req.fromName}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleRespondFriendRequest(req.id, 'accepted')}
                        className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold"
                      >
                        Đồng ý
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRespondFriendRequest(req.id, 'rejected')}
                        className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-[10px] font-semibold"
                      >
                        Bỏ qua
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Accepted Friends — Persistent Offline 1-on-1 Chat */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 flex items-center justify-between">
                <span>Bạn bè · Chat 1-1 & Offline ({acceptedFriends.length})</span>
                <span className="text-emerald-600">
                  {acceptedFriends.filter((f) => f.online).length} online
                </span>
              </div>
              {acceptedFriends.length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-slate-400">
                  Khi đồng ý kết bạn, danh sách bạn bè sẽ lưu vĩnh viễn tại đây để bạn nhắn tin bất cứ lúc nào (kể cả khi đối phương offline).
                </div>
              ) : (
                <div className="space-y-1">
                  {acceptedFriends.map((f) => {
                    const active = chatRoomMode === 'dm' && dmTarget?.uid === f.uid;
                    return (
                      <button
                        key={f.uid}
                        type="button"
                        onClick={() => handleStartDm({ uid: f.uid, name: f.name, avatar: f.avatar })}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-colors ${
                          active
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="relative shrink-0">
                          {f.avatar ? (
                            <img src={f.avatar} alt={f.name} className="w-7 h-7 rounded-full object-cover" />
                          ) : (
                            <div className="w-7 h-7 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] flex items-center justify-center">
                              {f.name.slice(0, 1).toUpperCase()}
                            </div>
                          )}
                          <span
                            className={`w-2 h-2 rounded-full ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5 ${
                              f.online ? 'bg-emerald-500' : 'bg-slate-400'
                            }`}
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                            {f.name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {f.online ? 'Đang hoạt động' : 'Đang offline · Nhắn tin lưu trữ'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Other Members */}
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 px-2 flex items-center justify-between">
                <span>Thành viên khác ({knownMembers.filter((m) => !acceptedFriendUidSet.has(m.uid)).length})</span>
              </div>
              {knownMembers.filter((m) => !acceptedFriendUidSet.has(m.uid)).length === 0 ? (
                <div className="px-2 py-2 text-[11px] text-slate-400">
                  Khi có thành viên khác online hoặc đăng bài trên VinaBook, bạn có thể gửi kết bạn hoặc nhắn tin ngay.
                </div>
              ) : (
                <div className="space-y-1">
                  {knownMembers
                    .filter((m) => !acceptedFriendUidSet.has(m.uid))
                    .map((m) => {
                      const active = chatRoomMode === 'dm' && dmTarget?.uid === m.uid;
                      const rel = getFriendRelation(m.uid);
                      return (
                        <div
                          key={m.uid}
                          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl transition-colors ${
                            active
                              ? 'bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => handleStartDm(m)}
                            className="flex items-center gap-2 min-w-0 flex-1 text-left"
                          >
                            <div className="relative shrink-0">
                              {m.avatar ? (
                                <img src={m.avatar} alt={m.name} className="w-7 h-7 rounded-full object-cover" />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center justify-center">
                                  {m.name.slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              {m.online && (
                                <span className="w-2 h-2 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 absolute -bottom-0.5 -right-0.5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {m.name}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {m.online ? 'Đang hoạt động' : 'Thành viên VinaBook'}
                              </div>
                            </div>
                          </button>
                          {rel.status === 'none' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleSendFriendRequest({ uid: m.uid, name: m.name, photo: m.avatar })
                              }
                              className="px-2 py-1 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold shrink-0"
                            >
                              + KB
                            </button>
                          )}
                          {rel.status === 'pending_out' && (
                            <span className="text-[10px] text-amber-600 font-semibold shrink-0">Chờ duyệt</span>
                          )}
                        </div>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          {/* Right Message Stream */}
          <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden h-[580px]">
            {/* Chat Header */}
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-slate-900">
              <div className="min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate flex items-center gap-2">
                  <span>
                    {chatRoomMode === 'dm' && dmTarget
                      ? dmTarget.name
                      : `# ${COMMUNITY_CHANNELS.find((c) => c.id === communityRoomId)?.labelVi || 'Cộng đồng'}`}
                  </span>
                  {chatRoomMode === 'dm' && dmTarget && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                        activeDmIsOnline
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {activeDmIsOnline ? 'Đang online' : 'Offline · Nhận tin lưu trữ'}
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500">
                  {chatRoomMode === 'dm' && dmTarget
                    ? activeDmIsFriend
                      ? 'Bạn bè VinaBook · Tin nhắn được lưu an toàn kể cả khi đối phương ngoại tuyến'
                      : 'Hội thoại riêng tư 2 chiều (kết bạn để giữ danh bạ chat offline lâu dài)'
                    : 'Tin nhắn đồng bộ thời gian thực cho toàn bộ thành viên VinaOffice'}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {chatRoomMode === 'dm' && dmTarget && onStartCall && (
                  <>
                    <button
                      type="button"
                      onClick={() => onStartCall(dmTarget, 'audio')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold whitespace-nowrap"
                      title="Gọi thoại trực tiếp"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Gọi thoại</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartCall(dmTarget, 'video')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold whitespace-nowrap"
                      title="Gọi Video & chia sẻ màn hình"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Video</span>
                    </button>
                  </>
                )}
                {chatRoomMode === 'dm' && dmTarget && !activeDmIsFriend && (
                  <button
                    type="button"
                    onClick={() =>
                      void handleSendFriendRequest({
                        uid: dmTarget.uid,
                        name: dmTarget.name,
                        photo: dmTarget.avatar,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-[11px] font-semibold"
                  >
                    <UserPlus className="w-3 h-3" />
                    <span>Kết bạn</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    const url = buildToolShareUrl({ section: 'vinabook', tab: 'chat' });
                    await navigator.clipboard?.writeText(url).catch(() => {});
                    notify('Đã sao chép link mời vào VinaChat!');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Share2 className="w-3 h-3" />
                  <span className="hidden sm:inline">Mời chat</span>
                </button>
              </div>
            </div>

            {/* Messages */}
            <div ref={chatScrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
              {chatMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-slate-400 space-y-1.5">
                  <MessageSquare className="w-7 h-7 opacity-40" />
                  <p>
                    {chatRoomMode === 'dm' && dmTarget
                      ? `Hãy gửi tin nhắn đầu tiên tới ${dmTarget.name} (lưu lại kể cả khi đang offline)!`
                      : 'Chưa có tin nhắn nào trong phòng này. Hãy gửi lời chào đầu tiên!'}
                  </p>
                </div>
              ) : (
                chatMessages.map((msg) => {
                  const isMe = user?.uid === msg.senderId;
                  return (
                    <div key={msg.id} className={`flex items-end gap-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                      {!isMe &&
                        (msg.senderPhoto ? (
                          <img
                            src={msg.senderPhoto}
                            alt={msg.senderName}
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {msg.senderName.slice(0, 1).toUpperCase()}
                          </div>
                        ))}
                      <div className={`max-w-[78%] space-y-1 ${isMe ? 'items-end flex flex-col' : ''}`}>
                        {!isMe && (
                          <div className="text-[10px] font-semibold text-slate-500 px-1">{msg.senderName}</div>
                        )}
                        <div
                          className={`rounded-2xl px-3.5 py-2 text-xs leading-[1.42] shadow-2xs ${
                            isMe
                              ? 'bg-blue-600 text-white rounded-br-sm'
                              : 'bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
                          }`}
                        >
                          {msg.mediaDataUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setLightboxPhoto({
                                  src: msg.mediaDataUrl,
                                  caption: msg.text || 'Ảnh VinaChat',
                                  authorName: msg.senderName,
                                  authorPhoto: msg.senderPhoto,
                                  createdAt: msg.createdAt,
                                })
                              }
                              className="block mb-1.5 rounded-lg overflow-hidden focus:outline-none"
                              title="Nhấn để phóng to ảnh"
                            >
                              <img
                                src={msg.mediaDataUrl}
                                alt="Ảnh chat"
                                className="max-h-56 rounded-lg object-contain bg-black/5 hover:opacity-95 transition-opacity"
                              />
                            </button>
                          )}
                          {(() => {
                            const txt = msg.text || '';
                            const audioMatch = txt.match(/^\[\[VINA_AUDIO:([^|\]]+)\|(\d+)\]\]$/);
                            if (audioMatch) {
                              return (
                                <div className="space-y-1 min-w-[210px]">
                                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold opacity-90">
                                    <Mic className="w-3.5 h-3.5" />
                                    <span className="tabular-nums">Tin nhắn thoại · {audioMatch[2]}s</span>
                                  </div>
                                  <audio controls playsInline src={audioMatch[1]} className="w-full h-8" />
                                </div>
                              );
                            }
                            const docMatch = txt.match(/^\[\[VINA_DOC:([^|\]]+)\|([^|\]]+)\|([^\]]+)\]\]$/);
                            if (docMatch) {
                              const [, dId, dType, dTitle] = docMatch;
                              const isSheet = dType === 'excel' || dType === 'sheet';
                              const isSlide = dType === 'powerpoint' || dType === 'slide';
                              return (
                                <button
                                  type="button"
                                  onClick={() => onOpenOfficeDoc?.(dId)}
                                  className={`flex items-center gap-2.5 p-2 rounded-xl text-left w-full min-w-[200px] transition-colors ${
                                    isMe
                                      ? 'bg-white/15 hover:bg-white/25 text-white'
                                      : 'bg-slate-50 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <span className="w-8 h-8 rounded-lg bg-white/20 flex items-center justify-center shrink-0">
                                    {isSheet ? (
                                      <FileSpreadsheet className="w-4 h-4" />
                                    ) : isSlide ? (
                                      <Presentation className="w-4 h-4" />
                                    ) : (
                                      <FileText className="w-4 h-4" />
                                    )}
                                  </span>
                                  <span className="min-w-0 flex-1">
                                    <span className="block text-xs font-bold truncate">{dTitle}</span>
                                    <span className="block text-[10px] opacity-80">Nhấn để mở trực tiếp trong VinaOffice →</span>
                                  </span>
                                </button>
                              );
                            }
                            const postMatch = txt.match(/^\[\[VINA_POST:([^|\]]+)\|([^|\]]+)\|([^\]]*)\]\]$/);
                            if (postMatch) {
                              const [, pId, pAuthor, pExcerpt] = postMatch;
                              return (
                                <button
                                  type="button"
                                  onClick={() => handleJumpToPost(pId)}
                                  className={`block text-left p-2.5 rounded-xl w-full min-w-[210px] space-y-1 transition-colors ${
                                    isMe
                                      ? 'bg-white/15 hover:bg-white/25 text-white'
                                      : 'bg-slate-50 dark:bg-slate-900 hover:bg-blue-50 dark:hover:bg-slate-700 text-slate-900 dark:text-white border border-slate-200 dark:border-slate-700'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 text-[10.5px] font-bold opacity-90">
                                    <Share2 className="w-3 h-3 shrink-0" />
                                    <span className="truncate">Bài viết VinaBook · {pAuthor}</span>
                                  </div>
                                  {pExcerpt && <div className="text-xs line-clamp-2 opacity-90">{pExcerpt}</div>}
                                  <div className="text-[10px] font-semibold underline opacity-85">
                                    Nhấn để xem bài viết →
                                  </div>
                                </button>
                              );
                            }
                            return txt ? <p className="whitespace-pre-wrap break-words">{txt}</p> : null;
                          })()}
                        </div>
                        <div className="text-[10px] text-slate-400 px-1 inline-flex items-center gap-1 tabular-nums">
                          <span>
                            {new Date(msg.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {isMe &&
                            chatRoomMode === 'dm' &&
                            dmTarget &&
                            user &&
                            (peerReadAt[buildDmRoomId(user.uid, dmTarget.uid)] || 0) >= msg.createdAt && (
                              <span className="inline-flex items-center gap-0.5 text-blue-500 font-semibold">
                                <CheckCheck className="w-3 h-3" />
                                <span>Đã xem</span>
                              </span>
                            )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Real-time Typing Indicator */}
            {(() => {
              const activeRoomId =
                chatRoomMode === 'dm' && dmTarget && user
                  ? buildDmRoomId(user.uid, dmTarget.uid)
                  : communityRoomId;
              const activeTypers = Object.entries(typingUsers)
                .filter(([k]) => k.startsWith(`${activeRoomId}:`))
                .map(([, v]) => v.name);
              if (activeTypers.length === 0) return null;
              return (
                <div className="px-4 py-1 text-[11px] text-blue-600 dark:text-blue-400 bg-slate-50/70 dark:bg-slate-900/70 border-t border-slate-100 dark:border-slate-800">
                  {activeTypers.join(', ')} đang nhập...
                </div>
              );
            })()}

            {/* Chat Input with Image + Voice Note + Live Doc Card + Emoji */}
            <form
              onSubmit={(e) => void handleSendChat(e)}
              className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2 relative"
            >
              {showChatDocPicker && (
                <div className="absolute bottom-full left-3 mb-2 w-72 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2 space-y-1 z-30">
                  <div className="flex items-center justify-between px-2 py-1 text-[11px] font-bold text-slate-500">
                    <span>Gửi thẻ tài liệu VinaOffice</span>
                    <button type="button" onClick={() => setShowChatDocPicker(false)}>
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {officeDocs.length === 0 ? (
                    <div className="px-2 py-2 text-xs text-slate-400">Chưa có tài liệu nào trong không gian làm việc.</div>
                  ) : (
                    <div className="max-h-48 overflow-y-auto space-y-1">
                      {officeDocs.slice(0, 10).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => void handleSendDocCard(d)}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2 truncate"
                        >
                          {d.type === 'excel' ? (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : d.type === 'ppt' ? (
                            <Presentation className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          )}
                          <span className="truncate">{d.title || 'Tài liệu chưa đặt tên'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {chatMediaUrl && (
                <div className="relative inline-block">
                  <img
                    src={chatMediaUrl}
                    alt="Ảnh gửi"
                    className="h-16 rounded-lg border border-slate-200 dark:border-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => setChatMediaUrl('')}
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {!user ? (
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                  <span>Đăng nhập tài khoản Google để tham gia nhắn tin VinaChat.</span>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                  >
                    Đăng nhập Google
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <input
                    ref={chatImgInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleChatImageUpload(e)}
                  />
                  <button
                    type="button"
                    onClick={() => chatImgInputRef.current?.click()}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                    title="Gửi ảnh"
                  >
                    <ImageIcon className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowChatDocPicker((v) => !v)}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-blue-600 dark:text-blue-400"
                    title="Gửi thẻ tài liệu VinaOffice"
                  >
                    <FileText className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void toggleVoiceRecord()}
                    className={`inline-flex items-center gap-1 p-2 rounded-lg border transition-colors ${
                      recordingVoice
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                    title={recordingVoice ? 'Nhấn để dừng và gửi ghi âm' : 'Gửi tin nhắn thoại'}
                  >
                    {recordingVoice ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    {recordingVoice && <span className="text-[11px] font-bold tabular-nums">{voiceSeconds}s</span>}
                  </button>
                  <VinaBookEmojiButton
                    size="sm"
                    position="top"
                    align="left"
                    title="Chèn Emoji vào tin nhắn"
                    onSelect={(em) => setChatDraft((prev) => `${prev}${em}`)}
                  />
                  <input
                    value={chatDraft}
                    onChange={(e) => {
                      setChatDraft(e.target.value);
                      emitTypingSignal();
                    }}
                    maxLength={2000}
                    placeholder={
                      recordingVoice
                        ? 'Đang ghi âm tin nhắn thoại...'
                        : chatRoomMode === 'dm' && dmTarget
                        ? `Nhắn tin tới ${dmTarget.name}...`
                        : 'Nhập tin nhắn VinaChat...'
                    }
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs focus:outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    disabled={chatSending || (!chatDraft.trim() && !chatMediaUrl)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Gửi</span>
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      {/* ===================== TAB 3: PERSONAL GOOGLE ACCOUNT BACKUP ===================== */}
      {activeTab === 'backup' && (
        <div className="space-y-5">
          {/* Account Ownership Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                    Kho Sao lưu Tài khoản Google Riêng biệt
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {user ? (
                      <>
                        Đang gắn bảo mật riêng cho tài khoản:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">{user.email}</strong> (UID riêng, cô lập hoàn toàn khỏi người dùng khác).
                      </>
                    ) : (
                      'Đăng nhập tài khoản Google để tạo bản sao lưu Cloud riêng tư & đồng bộ mọi thiết bị.'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadBackupFile(officeDocs, 'vinaoffice-personal')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Tải tệp .json lưu Google Drive</span>
                </button>
                <input
                  ref={restoreFileInputRef}
                  type="file"
                  accept=".json,.vinaoffice-backup.json"
                  className="hidden"
                  onChange={(e) => void handleRestoreFromLocalFile(e)}
                />
                <button
                  type="button"
                  onClick={() => restoreFileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <Upload className="w-3.5 h-3.5 text-blue-600" />
                  <span>Khôi phục từ tệp</span>
                </button>
              </div>
            </div>

            {!user ? (
              <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-amber-900 dark:text-amber-200">
                  <strong>Đang ở chế độ Máy cục bộ (Local):</strong> Bạn vẫn có thể tải tệp{' '}
                  <code>.vinaoffice-backup.json</code> ở trên, hoặc đăng nhập Google để lưu trực tiếp các bản chụp Cloud riêng theo tài khoản.
                </div>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shrink-0"
                >
                  Đăng nhập Google ngay
                </button>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <input
                  value={backupLabel}
                  onChange={(e) => setBackupLabel(e.target.value)}
                  placeholder={`Tên bản sao lưu (VD: Hồ sơ Q4 - ${officeDocs.length} tài liệu)...`}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                />
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void handleCreateCloudBackup()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold whitespace-nowrap"
                >
                  <CloudUpload className="w-4 h-4" />
                  <span>
                    {backupBusy
                      ? 'Đang sao lưu...'
                      : `Tạo bản sao lưu Cloud riêng (${officeDocs.length} tệp)`}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={backupBusy}
                  onClick={() => void loadBackups()}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${backupBusy ? 'animate-spin' : ''}`} />
                </button>
              </div>
            )}
          </div>

          {/* Saved Cloud Snapshots List */}
          {user && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                <span className="flex items-center gap-1.5">
                  <HardDrive className="w-4 h-4 text-indigo-600" />
                  <span>Lịch sử Bản sao lưu Riêng ({backups.length})</span>
                </span>
                <span className="text-[11px] font-normal text-slate-500">
                  {userProfile?.email || user.email}
                </span>
              </div>

              {backups.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  Chưa có bản sao lưu Cloud riêng nào. Nhấn <strong>"Tạo bản sao lưu Cloud riêng"</strong> để chụp nhanh toàn bộ tài liệu VinaDoc, VinaSheet, VinaSlide của bạn!
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {backups.map((b) => (
                    <div
                      key={b.id}
                      className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                          {b.label}
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5">
                          <span>{b.docCount} tài liệu</span>
                          <span>{(b.sizeBytes / 1024).toFixed(1)} KB</span>
                          <span>{new Date(b.createdAt).toLocaleString('vi-VN')}</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium flex items-center gap-0.5">
                            <Check className="w-3 h-3" /> Riêng tư ({b.ownerEmail})
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRestoreSnapshot(b)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          <CloudDownload className="w-3.5 h-3.5" />
                          <span>Khôi phục</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const blob = new Blob([b.snapshotJson], { type: 'application/json;charset=utf-8' });
                            downloadBlob(blob, `${b.label.replace(/[^a-zA-Z0-9_-]+/g, '_')}.vinaoffice-backup.json`);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title="Tải về máy / Google Drive"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteSnapshot(b.id)}
                          className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                          title="Xóa bản sao lưu"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ===================== TAB: KHO MẪU CỘNG ĐỒNG 1 CHẠM ===================== */}
      {activeTab === 'templates' && (
        <VinaBookTemplatesTab
          user={user}
          lang={lang}
          officeDocs={officeDocs}
          onSignIn={onSignIn}
          onCloneTemplate={(tpl) => {
            if (onCloneCommunityTemplate) {
              onCloneCommunityTemplate(tpl);
            } else {
              notify(`Đã chọn mẫu "${tpl.title}"!`);
            }
          }}
          onNotify={notify}
        />
      )}

      {/* Facebook-Style Multi-Channel Share Modal */}
      {sharingPost && (
        <VinaBookShareModal
          post={sharingPost}
          postPlainBody={parseVinaBookContent(sharingPost.content).body.replace(
            /\[\[VINA_REPOST:[^\]]+\]\]/g,
            ''
          )}
          user={user}
          friends={acceptedFriends}
          communityChannels={COMMUNITY_CHANNELS.map((c) => ({ id: c.id, labelVi: c.labelVi }))}
          onRepostToFeed={handleRepostToFeed}
          onSendToFriendChat={handleSendPostToFriendChat}
          onSendToCommunityChat={handleSendPostToCommunityChat}
          onShareToStory={handleSharePostToStory}
          onSignIn={onSignIn}
          onNotify={notify}
          onClose={() => setSharingPost(null)}
        />
      )}

      {/* Facebook-Style "Thêm vào bài viết của bạn" Modal */}
      {showAddToPostModal && (
        <VinaBookAddToPostModal
          draft={postExtras}
          members={[
            ...acceptedFriends.map((f) => ({ uid: f.uid, name: f.name, avatar: f.avatar })),
            ...knownMembers
              .filter((m) => !acceptedFriendUidSet.has(m.uid))
              .map((m) => ({ uid: m.uid, name: m.name, avatar: m.avatar })),
          ]}
          onChangeDraft={(next) => {
            setPostExtras(next);
            if (next.gifUrl) setPostBg('none');
          }}
          onTriggerImageUpload={() => {
            setComposerExpanded(true);
            postImageInputRef.current?.click();
          }}
          onTriggerVideoUpload={() => {
            setComposerExpanded(true);
            postVideoInputRef.current?.click();
          }}
          onLiveVideoRecorded={(videoUrl, caption) => {
            setComposerExpanded(true);
            setMediaType('video_link');
            setMediaUrl(videoUrl);
            setMediaDataUrl('');
            setMediaCaption(caption);
            setPostBg('none');
            notify('Đã gắn video quay trực tiếp vào bài viết!');
          }}
          onNotify={notify}
          onClose={() => setShowAddToPostModal(false)}
        />
      )}

      {/* Confirm Delete Modal (with Archive Alternative) */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => !confirmBusy && setConfirmAction(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                  {confirmAction.kind === 'remove_composer_video'
                    ? 'Xác nhận gỡ video khỏi bài viết?'
                    : confirmAction.kind === 'delete_archived'
                    ? 'Xóa vĩnh viễn khỏi Kho lưu trữ?'
                    : confirmAction.post.mediaType === 'video_link'
                    ? 'Xác nhận xóa bài đăng video?'
                    : 'Xác nhận xóa bài viết?'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {confirmAction.kind === 'remove_composer_video'
                    ? 'Video bạn vừa tải lên sẽ bị gỡ khỏi khung soạn bài hiện tại.'
                    : confirmAction.kind === 'delete_archived'
                    ? 'Bài viết / video này sẽ bị xóa vĩnh viễn khỏi Kho lưu trữ và không thể khôi phục.'
                    : 'Hành động xóa vĩnh viễn không thể hoàn tác. Nếu chỉ muốn ẩn khỏi Bảng tin và giữ lại để xem sau, hãy chọn Chuyển vào Kho lưu trữ.'}
                </p>
              </div>
            </div>

            {confirmAction.kind === 'delete_post' && (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-700 dark:text-slate-200 space-y-1">
                {confirmAction.post.mediaType === 'video_link' && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                    <Film className="w-3.5 h-3.5" />
                    <span>Có đính kèm Video{confirmAction.post.mediaCaption ? `: ${confirmAction.post.mediaCaption}` : ''}</span>
                  </div>
                )}
                {confirmAction.post.mediaType === 'image' && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>Có đính kèm Hình ảnh</span>
                  </div>
                )}
                <p className="line-clamp-2 text-slate-600 dark:text-slate-300">
                  {parseVinaBookContent(confirmAction.post.content).body || 'Bài đăng có đính kèm media'}
                </p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={confirmBusy}
                onClick={() => setConfirmAction(null)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Hủy
              </button>

              {confirmAction.kind === 'delete_post' && user && (
                <button
                  type="button"
                  disabled={confirmBusy}
                  onClick={async () => {
                    setConfirmBusy(true);
                    try {
                      await handleArchivePost(confirmAction.post, confirmAction.isPrivateLocal);
                      setConfirmAction(null);
                    } finally {
                      setConfirmBusy(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Chuyển vào Lưu trữ</span>
                </button>
              )}

              <button
                type="button"
                disabled={confirmBusy}
                onClick={async () => {
                  setConfirmBusy(true);
                  try {
                    if (confirmAction.kind === 'remove_composer_video') {
                      setMediaType('none');
                      setMediaUrl('');
                      setMediaCaption('');
                      notify('Đã gỡ video khỏi khung soạn bài.');
                    } else if (confirmAction.kind === 'delete_post') {
                      await executeDeletePost(confirmAction.post, confirmAction.isPrivateLocal);
                    } else if (confirmAction.kind === 'delete_archived') {
                      await executeDeleteArchivedPost(confirmAction.item);
                    }
                    setConfirmAction(null);
                  } finally {
                    setConfirmBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {confirmBusy
                    ? 'Đang xử lý...'
                    : confirmAction.kind === 'remove_composer_video'
                    ? 'Xác nhận gỡ video'
                    : 'Xóa vĩnh viễn'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Facebook-Style Full-Screen Photo Lightbox */}
      <VinaBookPhotoLightbox photo={lightboxPhoto} onClose={() => setLightboxPhoto(null)} />
    </div>
  );
};
