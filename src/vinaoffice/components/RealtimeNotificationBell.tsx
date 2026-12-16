import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bell,
  Check,
  CheckCheck,
  Clock,
  FileSignature,
  Globe,
  MessageSquare,
  UserPlus,
  X,
} from 'lucide-react';
import {
  AppLanguage,
  FriendRequestItem,
  OfficeDocument,
  SocialPostItem,
  VinaChatMessage,
  WordPayload,
} from '../types';
import {
  respondFriendRequest,
  subscribeDirectChatMessages,
  subscribeFriendRequests,
  subscribeSocialPosts,
} from '../services/officeStore';

interface RealtimeNotificationBellProps {
  user: User | null;
  officeDocs: OfficeDocument[];
  lang: AppLanguage;
  onOpenVinaBook: (tab: 'feed' | 'chat' | 'templates' | 'backup', postId?: string) => void;
  onOpenApprovalDoc?: (docId: string) => void;
  onSignIn?: () => void;
}

type NotifKind = 'friend' | 'chat' | 'social' | 'approval';

interface UnifiedNotifItem {
  id: string;
  kind: NotifKind;
  title: string;
  body: string;
  timestamp: number;
  unread: boolean;
  friendRequest?: FriendRequestItem;
  postId?: string;
  docId?: string;
}

const READ_TS_PREFIX = 'vinaoffice_notif_read_ts_';

function loadLastReadTs(uid: string): number {
  try {
    const raw = localStorage.getItem(`${READ_TS_PREFIX}${uid}`);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveLastReadTs(uid: string, ts: number): void {
  try {
    localStorage.setItem(`${READ_TS_PREFIX}${uid}`, String(ts));
  } catch {
    // ignore storage errors
  }
}

function formatRelativeTime(ts: number): string {
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return `${days} ngày trước`;
}

export const RealtimeNotificationBell: React.FC<RealtimeNotificationBellProps> = ({
  user,
  officeDocs,
  lang,
  onOpenVinaBook,
  onOpenApprovalDoc,
  onSignIn,
}) => {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | NotifKind>('all');
  const [friendRequests, setFriendRequests] = useState<FriendRequestItem[]>([]);
  const [dmMessages, setDmMessages] = useState<VinaChatMessage[]>([]);
  const [socialPosts, setSocialPosts] = useState<SocialPostItem[]>([]);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [lastReadAt, setLastReadAt] = useState<number>(() => (user ? loadLastReadTs(user.uid) : 0));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setLastReadAt(user ? loadLastReadTs(user.uid) : 0);
  }, [user?.uid]);

  useEffect(() => {
    if (!user) {
      setFriendRequests([]);
      setDmMessages([]);
      setSocialPosts([]);
      return;
    }
    const unsubFriends = subscribeFriendRequests(user.uid, (list) => setFriendRequests(list));
    const unsubDms = subscribeDirectChatMessages(user.uid, (msgs) => setDmMessages(msgs));
    const unsubPosts = subscribeSocialPosts((posts) => setSocialPosts(posts));
    return () => {
      unsubFriends();
      unsubDms();
      unsubPosts();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, [open]);

  const notifications = useMemo<UnifiedNotifItem[]>(() => {
    const items: UnifiedNotifItem[] = [];

    if (user) {
      // 1. Incoming pending friend requests
      friendRequests
        .filter((r) => r.status === 'pending' && r.toUid === user.uid)
        .forEach((r) => {
          items.push({
            id: `fr_${r.id}`,
            kind: 'friend',
            title: `${r.fromName} gửi lời mời kết bạn`,
            body: 'Đồng ý kết bạn để nhắn tin VinaChat 1-1 kể cả khi offline.',
            timestamp: r.updatedAt || r.createdAt || Date.now(),
            unread: true, // pending friend requests stay highlighted until handled
            friendRequest: r,
          });
        });

      // 2. Latest incoming direct chat message per sender
      const latestBySender = new Map<string, VinaChatMessage>();
      dmMessages
        .filter((m) => m.recipientId === user.uid && m.senderId !== user.uid)
        .forEach((m) => {
          const prev = latestBySender.get(m.senderId);
          if (!prev || m.createdAt > prev.createdAt) {
            latestBySender.set(m.senderId, m);
          }
        });
      latestBySender.forEach((m) => {
        const preview = m.text?.trim() || (m.mediaDataUrl ? '📷 Đã gửi một hình ảnh' : 'Tin nhắn mới');
        items.push({
          id: `dm_${m.id}`,
          kind: 'chat',
          title: `Tin nhắn từ ${m.senderName}`,
          body: preview.length > 90 ? `${preview.slice(0, 90)}…` : preview,
          timestamp: m.createdAt,
          unread: m.createdAt > lastReadAt,
        });
      });

      // 3. Interactions (likes / comments) on user's own VinaBook posts
      socialPosts
        .filter((p) => p.authorId === user.uid && (p.likesCount > 0 || p.commentsCount > 0))
        .slice(0, 8)
        .forEach((p) => {
          const ts = p.updatedAt || p.createdAt;
          items.push({
            id: `post_${p.id}_${p.likesCount}_${p.commentsCount}`,
            kind: 'social',
            title: `Tương tác mới trên bài viết VinaBook`,
            body: `${p.likesCount} cảm xúc · ${p.commentsCount} bình luận — "${p.content.replace(/\[\[VB:[^\]]+\]\]/g, '').trim().slice(0, 65)}…"`,
            timestamp: ts,
            unread: ts > lastReadAt,
            postId: p.id,
          });
        });
    }

    // 4. Local / Cloud VinaFlow pending approvals & pending Track Changes
    officeDocs.forEach((doc) => {
      if (doc.type !== 'word') return;
      const wp = doc.payload as WordPayload;
      const wf = wp?.approvalWorkflow;
      if (wf && wf.enabled) {
        const pendingSigners = (wf.signers || []).filter((s) => s.status === 'pending').length;
        if (pendingSigners > 0) {
          items.push({
            id: `wf_${doc.id}`,
            kind: 'approval',
            title: `Chờ trình ký: ${doc.title}`,
            body: `Còn ${pendingSigners} người ký phê duyệt VinaFlow đang chờ xử lý.`,
            timestamp: doc.updatedAt,
            unread: doc.updatedAt > lastReadAt,
            docId: doc.id,
          });
        }
      }
      const pendingTracks = (wp?.trackedChanges || []).filter((c) => c.status === 'pending').length;
      if (pendingTracks > 0) {
        items.push({
          id: `tc_${doc.id}_${pendingTracks}`,
          kind: 'approval',
          title: `${pendingTracks} sửa đổi chờ duyệt · ${doc.title}`,
          body: 'Mở VinaDoc để Chấp nhận hoặc Từ chối các thay đổi Track Changes.',
          timestamp: doc.updatedAt,
          unread: doc.updatedAt > lastReadAt,
          docId: doc.id,
        });
      }
    });

    return items.sort((a, b) => b.timestamp - a.timestamp).slice(0, 30);
  }, [user, friendRequests, dmMessages, socialPosts, officeDocs, lastReadAt]);

  const unreadCount = useMemo(
    () => notifications.filter((n) => n.unread).length,
    [notifications]
  );

  const visibleNotifs = useMemo(
    () => (filter === 'all' ? notifications : notifications.filter((n) => n.kind === filter)),
    [notifications, filter]
  );

  const handleMarkAllRead = () => {
    const now = Date.now();
    setLastReadAt(now);
    if (user) saveLastReadTs(user.uid, now);
  };

  const handleFriendAction = async (req: FriendRequestItem, decision: 'accepted' | 'rejected') => {
    if (!user) return;
    setBusyReqId(req.id);
    try {
      await respondFriendRequest(req.id, decision);
    } finally {
      setBusyReqId(null);
    }
  };

  const iconFor = (kind: NotifKind) => {
    if (kind === 'friend') return <UserPlus className="w-4 h-4 text-blue-600" />;
    if (kind === 'chat') return <MessageSquare className="w-4 h-4 text-emerald-600" />;
    if (kind === 'social') return <Globe className="w-4 h-4 text-indigo-600" />;
    return <FileSignature className="w-4 h-4 text-amber-600" />;
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-200 transition"
        title={lang === 'vi' ? 'Trung tâm Thông báo Realtime' : 'Realtime Notification Center'}
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-extrabold flex items-center justify-center shadow-sm animate-pulse">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-[340px] sm:w-[390px] max-w-[92vw] rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl z-50 overflow-hidden flex flex-col max-h-[75vh]">
          {/* Header */}
          <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/80 dark:bg-slate-950/60">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-600" />
              <span className="text-xs font-extrabold text-slate-900 dark:text-white">
                {lang === 'vi' ? 'Trung tâm Thông báo' : 'Notifications'}
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                  {unreadCount} mới
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-semibold text-blue-600 hover:underline flex items-center gap-1"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Đã đọc</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center gap-1 overflow-x-auto text-[11px]">
            {([
              ['all', 'Tất cả'],
              ['friend', 'Kết bạn'],
              ['chat', 'VinaChat'],
              ['social', 'VinaBook'],
              ['approval', 'Duyệt & Hạn'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded-lg font-semibold whitespace-nowrap transition ${
                  filter === key
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Notification List */}
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
            {!user && visibleNotifs.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <Bell className="w-8 h-8 text-slate-300 mx-auto" />
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Đăng nhập Google để nhận thông báo Realtime
                </div>
                <p className="text-[11px] text-slate-400">
                  Lời mời kết bạn, tin nhắn VinaChat offline, bình luận VinaBook và trình ký sẽ hiện tức thì tại đây.
                </p>
                {onSignIn && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onSignIn();
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
                  >
                    Đăng nhập ngay
                  </button>
                )}
              </div>
            ) : visibleNotifs.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Chưa có thông báo nào trong mục này.
              </div>
            ) : (
              visibleNotifs.map((n) => (
                <div
                  key={n.id}
                  onClick={() => {
                    if (n.kind === 'chat') {
                      onOpenVinaBook('chat');
                      setOpen(false);
                    } else if (n.kind === 'social' || n.kind === 'friend') {
                      onOpenVinaBook('feed', n.postId);
                      setOpen(false);
                    } else if (n.kind === 'approval' && n.docId && onOpenApprovalDoc) {
                      onOpenApprovalDoc(n.docId);
                      setOpen(false);
                    }
                  }}
                  className={`p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 transition flex items-start gap-3 ${
                    n.unread ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                  }`}
                >
                  <div className="w-8 h-8 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0 mt-0.5 shadow-2xs">
                    {iconFor(n.kind)}
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white leading-snug">
                        {n.title}
                      </span>
                      {n.unread && <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0 mt-1" />}
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                      {n.body}
                    </p>
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <Clock className="w-3 h-3" />
                      <span>{formatRelativeTime(n.timestamp)}</span>
                    </div>

                    {n.friendRequest && (
                      <div className="flex items-center gap-1.5 pt-1" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          disabled={busyReqId === n.friendRequest.id}
                          onClick={() => void handleFriendAction(n.friendRequest!, 'accepted')}
                          className="px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <Check className="w-3 h-3" />
                          <span>Đồng ý</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyReqId === n.friendRequest.id}
                          onClick={() => void handleFriendAction(n.friendRequest!, 'rejected')}
                          className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-rose-100 hover:text-rose-700 text-[11px] font-semibold disabled:opacity-50"
                        >
                          Từ chối
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
