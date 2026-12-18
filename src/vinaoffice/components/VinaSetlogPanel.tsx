import React, { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Clock,
  Flame,
  Globe,
  Headphones,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  Radio,
  Sparkles,
  Trash2,
  Users,
} from 'lucide-react';
import type { LocketAudience, StatusLogItem, StatusLogTheme } from '../types';
import {
  createStatusLog,
  deleteStatusLog,
  toggleCheerStatusLog,
} from '../services/officeStore';

export interface SetlogPreset {
  emoji: string;
  moodLabel: string;
  activityTag: string;
  themeColor: StatusLogTheme;
}

export const SETLOG_PRESETS: SetlogPreset[] = [
  { emoji: '💻', moodLabel: 'Đang tập trung', activityTag: 'Deep Work', themeColor: 'indigo' },
  { emoji: '☕', moodLabel: 'Nghỉ cà phê', activityTag: 'Coffee Break', themeColor: 'amber' },
  { emoji: '🎧', moodLabel: 'Chill nghe nhạc', activityTag: 'Vibing', themeColor: 'violet' },
  { emoji: '📚', moodLabel: 'Học tập / Đọc sách', activityTag: 'Study Mode', themeColor: 'sky' },
  { emoji: '🤝', moodLabel: 'Đang họp nhóm', activityTag: 'In Meeting', themeColor: 'emerald' },
  { emoji: '🚀', moodLabel: 'Chạy deadline', activityTag: 'Sprint', themeColor: 'rose' },
  { emoji: '🌙', moodLabel: 'Thư giãn cuối ngày', activityTag: 'Unwind', themeColor: 'violet' },
  { emoji: '✨', moodLabel: 'Tâm trạng cực vui', activityTag: 'Good Vibes', themeColor: 'amber' },
];

const THEME_STYLES: Record<
  StatusLogTheme,
  { card: string; badge: string; dot: string; ring: string }
> = {
  indigo: {
    card: 'from-indigo-50 via-white to-blue-50/70 border-indigo-200/80',
    badge: 'bg-indigo-100 text-indigo-700',
    dot: 'bg-indigo-500',
    ring: 'ring-indigo-400',
  },
  emerald: {
    card: 'from-emerald-50 via-white to-teal-50/70 border-emerald-200/80',
    badge: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    ring: 'ring-emerald-400',
  },
  amber: {
    card: 'from-amber-50 via-white to-orange-50/70 border-amber-200/80',
    badge: 'bg-amber-100 text-amber-800',
    dot: 'bg-amber-500',
    ring: 'ring-amber-400',
  },
  rose: {
    card: 'from-rose-50 via-white to-pink-50/70 border-rose-200/80',
    badge: 'bg-rose-100 text-rose-700',
    dot: 'bg-rose-500',
    ring: 'ring-rose-400',
  },
  sky: {
    card: 'from-sky-50 via-white to-cyan-50/70 border-sky-200/80',
    badge: 'bg-sky-100 text-sky-700',
    dot: 'bg-sky-500',
    ring: 'ring-sky-400',
  },
  violet: {
    card: 'from-violet-50 via-white to-purple-50/70 border-violet-200/80',
    badge: 'bg-violet-100 text-violet-700',
    dot: 'bg-violet-500',
    ring: 'ring-violet-400',
  },
};

export function isStatusLogActive(log: StatusLogItem, now = Date.now()): boolean {
  return !log.expiresAt || log.expiresAt === 0 || log.expiresAt > now;
}

function formatExpiryVi(expiresAt: number, now = Date.now()): string {
  if (!expiresAt || expiresAt === 0) return 'Đang ghim';
  const left = expiresAt - now;
  if (left <= 0) return 'Đã hết hạn';
  const mins = Math.floor(left / 60_000);
  if (mins < 60) return `Còn ${mins}p`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `Còn ${hrs}g ${remMins}p` : `Còn ${hrs} giờ`;
}

function formatTimeAgoVi(ts: number): string {
  if (!ts) return 'Vừa xong';
  const diff = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'Vừa xong';
  if (mins < 60) return `${mins} phút trước`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} giờ trước`;
  return new Date(ts).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function computeCheckinStreak(logs: StatusLogItem[], uid: string): number {
  const dayKeys = new Set<string>();
  logs.forEach((l) => {
    if (l.authorId !== uid || !l.createdAt) return;
    const d = new Date(l.createdAt);
    dayKeys.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  });
  if (dayKeys.size === 0) return 0;

  let streak = 0;
  const cursor = new Date();
  // Allow streak starting today or yesterday
  const todayKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
  if (!dayKeys.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (dayKeys.has(key)) {
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/* ============================================================================
 * Compact Live Setlog Status Bar (embedded inside VinaBook Feed & VinaChat!)
 * ========================================================================== */

interface VinaSetlogLiveBarProps {
  logs: StatusLogItem[];
  currentUid?: string | null;
  onOpenSetlog: () => void;
  onMessageAuthor?: (author: { uid: string; name: string; photo?: string }) => void;
}

export const VinaSetlogLiveBar: React.FC<VinaSetlogLiveBarProps> = ({
  logs,
  currentUid,
  onOpenSetlog,
  onMessageAuthor,
}) => {
  const activeLatestPerUser = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, StatusLogItem>();
    for (const log of logs) {
      if (!isStatusLogActive(log, now)) continue;
      if (!map.has(log.authorId)) {
        map.set(log.authorId, log);
      }
    }
    return Array.from(map.values()).slice(0, 12);
  }, [logs]);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 shadow-sm">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Radio className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-800 truncate flex items-center gap-1.5">
              VinaMood
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-indigo-100 text-indigo-700">
                Trạng thái trực tiếp
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 truncate">
              Cập nhật tâm trạng, việc đang làm &amp; nhật ký hoạt động đồng bộ lên VinaChat
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenSetlog}
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 px-2.5 py-1.5 rounded-lg transition-colors shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Check-in ngay
        </button>
      </div>

      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {activeLatestPerUser.length === 0 ? (
          <div className="w-full rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Chưa có ai check-in VinaMood hôm nay. Đặt trạng thái làm việc / tâm trạng ngay!
            </span>
            <button
              type="button"
              onClick={onOpenSetlog}
              className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0"
            >
              Đặt trạng thái
            </button>
          </div>
        ) : (
          activeLatestPerUser.map((log) => {
            const theme = THEME_STYLES[log.themeColor] || THEME_STYLES.indigo;
            const isMe = currentUid === log.authorId;
            return (
              <button
                key={log.id}
                type="button"
                onClick={() => {
                  if (!isMe && onMessageAuthor) {
                    onMessageAuthor({
                      uid: log.authorId,
                      name: log.authorName,
                      photo: log.authorPhoto,
                    });
                  } else {
                    onOpenSetlog();
                  }
                }}
                className={`shrink-0 max-w-[230px] rounded-2xl border bg-gradient-to-br px-3 py-2 text-left transition-all hover:shadow-md ${theme.card}`}
                title={isMe ? 'Mở VinaMood của bạn' : `Nhắn tin VinaChat cho ${log.authorName}`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-lg leading-none">{log.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-slate-900 truncate">
                      {isMe ? 'Bạn' : log.authorName}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-600 truncate">
                      {log.text || log.moodLabel}
                    </p>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * Full VinaSetlog Status, Check-in & Activity Timeline Panel
 * ========================================================================== */

interface VinaSetlogPanelProps {
  user: User | null;
  isAdmin: boolean;
  logs: StatusLogItem[];
  friendUids: Set<string>;
  onMessageAuthor: (author: { uid: string; name: string; photo?: string }) => void;
  onSignIn: () => void;
  onNotify: (msg: string) => void;
}

export const VinaSetlogPanel: React.FC<VinaSetlogPanelProps> = ({
  user,
  isAdmin,
  logs,
  friendUids,
  onMessageAuthor,
  onSignIn,
  onNotify,
}) => {
  const [selectedPresetIdx, setSelectedPresetIdx] = useState(0);
  const [customEmoji, setCustomEmoji] = useState(SETLOG_PRESETS[0].emoji);
  const [moodLabel, setMoodLabel] = useState(SETLOG_PRESETS[0].moodLabel);
  const [text, setText] = useState('');
  const [activityTag, setActivityTag] = useState(SETLOG_PRESETS[0].activityTag);
  const [locationTag, setLocationTag] = useState('');
  const [musicTag, setMusicTag] = useState('');
  const [themeColor, setThemeColor] = useState<StatusLogTheme>(SETLOG_PRESETS[0].themeColor);
  const [audience, setAudience] = useState<LocketAudience>('public');
  const [durationHours, setDurationHours] = useState<number>(8);
  const [submitting, setSubmitting] = useState(false);

  const [timelineFilter, setTimelineFilter] = useState<'active' | 'all' | 'mine'>('active');

  const applyPreset = (idx: number) => {
    const p = SETLOG_PRESETS[idx];
    setSelectedPresetIdx(idx);
    setCustomEmoji(p.emoji);
    setMoodLabel(p.moodLabel);
    setActivityTag(p.activityTag);
    setThemeColor(p.themeColor);
  };

  const visibleLogs = useMemo(() => {
    const now = Date.now();
    return logs.filter((l) => {
      if (l.audience === 'private' && (!user || l.authorId !== user.uid)) return false;
      if (l.audience === 'friends' && (!user || (l.authorId !== user.uid && !friendUids.has(l.authorId) && !isAdmin))) {
        return false;
      }
      if (timelineFilter === 'mine') return user ? l.authorId === user.uid : false;
      if (timelineFilter === 'active') return isStatusLogActive(l, now);
      return true;
    });
  }, [logs, timelineFilter, user, friendUids, isAdmin]);

  const activeFriendsBoard = useMemo(() => {
    const now = Date.now();
    const map = new Map<string, StatusLogItem>();
    for (const l of logs) {
      if (!isStatusLogActive(l, now)) continue;
      if (l.audience === 'private' && (!user || l.authorId !== user.uid)) continue;
      if (l.audience === 'friends' && (!user || (l.authorId !== user.uid && !friendUids.has(l.authorId) && !isAdmin))) {
        continue;
      }
      if (!map.has(l.authorId)) map.set(l.authorId, l);
    }
    return Array.from(map.values());
  }, [logs, user, friendUids, isAdmin]);

  const myStreak = useMemo(() => {
    if (!user) return 0;
    return computeCheckinStreak(logs, user.uid);
  }, [logs, user]);

  const todayCount = useMemo(() => {
    if (!user) return 0;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    return logs.filter((l) => l.authorId === user.uid && l.createdAt >= todayStart.getTime()).length;
  }, [logs, user]);

  const handlePublish = async () => {
    if (!user) {
      onSignIn();
      return;
    }
    setSubmitting(true);
    try {
      await createStatusLog(user, {
        emoji: customEmoji || '✨',
        moodLabel: moodLabel || 'Đang trực tuyến',
        text,
        activityTag,
        locationTag,
        musicTag,
        themeColor,
        audience,
        durationHours,
      });
      setText('');
      setLocationTag('');
      setMusicTag('');
      onNotify('✨ Đã cập nhật trạng thái VinaMood lên VinaBook & VinaChat!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Không cập nhật được trạng thái.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheer = async (log: StatusLogItem) => {
    if (!user) {
      onSignIn();
      return;
    }
    try {
      await toggleCheerStatusLog(log, user.uid);
    } catch {
      onNotify('Không gửi được cổ vũ lúc này.');
    }
  };

  const handleDelete = async (logId: string) => {
    try {
      await deleteStatusLog(logId);
      onNotify('Đã xóa nhật ký trạng thái.');
    } catch {
      onNotify('Không xóa được nhật ký này.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Streak Summary */}
      <div className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 text-white rounded-3xl p-5 shadow-lg flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center border border-white/20 shrink-0">
            <Radio className="w-6 h-6 text-white" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-black flex items-center gap-2">
              VinaMood Live
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-lg bg-white/20">
                {activeFriendsBoard.length} đang hoạt động
              </span>
            </h2>
            <p className="text-xs text-indigo-100 mt-0.5">
              Ghi nhận tâm trạng, trạng thái làm việc, nhạc đang nghe — hiện trực tiếp trên hồ sơ VinaChat của bạn.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-3.5 py-2 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-center">
            <p className="text-[10px] uppercase tracking-wider text-indigo-100 font-bold">Chuỗi Check-in</p>
            <p className="text-base font-black flex items-center justify-center gap-1">
              <Flame className="w-4 h-4 text-amber-300" />
              {myStreak} ngày
            </p>
          </div>
          <div className="px-3.5 py-2 rounded-2xl bg-white/15 backdrop-blur-md border border-white/20 text-center">
            <p className="text-[10px] uppercase tracking-wider text-indigo-100 font-bold">Hôm nay</p>
            <p className="text-base font-black">{todayCount} nhật ký</p>
          </div>
        </div>
      </div>

      {/* Main 2-Column Layout: Composer + Live Board & Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Check-in Composer */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-indigo-600" />
              Check-in trạng thái VinaMood
            </h3>
            <span className="text-[11px] font-semibold text-slate-400">Hiển thị ngay trên VinaChat</span>
          </div>

          {/* 8 Preset Mood Chips */}
          <div className="grid grid-cols-2 gap-2">
            {SETLOG_PRESETS.map((p, idx) => (
              <button
                key={p.moodLabel}
                type="button"
                onClick={() => applyPreset(idx)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all ${
                  selectedPresetIdx === idx
                    ? 'border-indigo-500 bg-indigo-50/80 shadow-sm'
                    : 'border-slate-200 bg-slate-50/60 hover:bg-slate-100'
                }`}
              >
                <span className="text-lg leading-none">{p.emoji}</span>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 truncate">{p.moodLabel}</p>
                  <p className="text-[10px] text-slate-500 truncate">{p.activityTag}</p>
                </div>
              </button>
            ))}
          </div>

          {/* Status Text & Custom Emoji */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={customEmoji}
                onChange={(e) => setCustomEmoji(e.target.value.slice(0, 8))}
                className="w-12 h-10 text-center text-lg rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                title="Biểu tượng cảm xúc"
              />
              <input
                type="text"
                value={moodLabel}
                onChange={(e) => setMoodLabel(e.target.value.slice(0, 48))}
                placeholder="Nhãn trạng thái..."
                className="flex-1 h-10 px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <textarea
              rows={2}
              value={text}
              onChange={(e) => setText(e.target.value.slice(0, 200))}
              placeholder="Bạn đang làm gì, nghĩ gì? (VD: Đang chốt báo cáo quý IV cùng team...)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* Optional Location + Music */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div className="relative">
              <MapPin className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={locationTag}
                onChange={(e) => setLocationTag(e.target.value.slice(0, 80))}
                placeholder="Địa điểm (tùy chọn)"
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="relative">
              <Headphones className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={musicTag}
                onChange={(e) => setMusicTag(e.target.value.slice(0, 100))}
                placeholder="Đang nghe bài gì..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          {/* Color Theme + Duration + Audience */}
          <div className="space-y-2.5 pt-1 border-t border-slate-100">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600">Màu thẻ</span>
              <div className="flex items-center gap-1.5">
                {(Object.keys(THEME_STYLES) as StatusLogTheme[]).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setThemeColor(c)}
                    className={`w-6 h-6 rounded-full ${THEME_STYLES[c].dot} transition-transform ${
                      themeColor === c ? 'ring-2 ring-offset-2 ring-slate-800 scale-110' : 'opacity-70 hover:opacity-100'
                    }`}
                    title={c}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600">Thời hạn</span>
              <div className="flex items-center gap-1">
                {[
                  { hrs: 4, label: '4 giờ' },
                  { hrs: 8, label: '8 giờ' },
                  { hrs: 24, label: '24 giờ' },
                  { hrs: 0, label: 'Ghim' },
                ].map((opt) => (
                  <button
                    key={opt.hrs}
                    type="button"
                    onClick={() => setDurationHours(opt.hrs)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      durationHours === opt.hrs
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-slate-600">Hiển thị</span>
              <div className="flex items-center gap-1">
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
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                      audience === val
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    <Icon className="w-3 h-3" />
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handlePublish}
            className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 disabled:opacity-50 text-white text-xs font-black shadow-md transition-all flex items-center justify-center gap-2"
          >
            <Radio className="w-4 h-4" />
            {submitting ? 'Đang cập nhật VinaMood...' : 'Đăng trạng thái VinaMood ngay'}
          </button>
        </div>

        {/* Right: Active Friends Board + Daily Activity Timeline */}
        <div className="lg:col-span-7 space-y-4">
          {/* Active Friends Status Board */}
          <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-black text-slate-900">
                Bảng trạng thái đang hoạt động ({activeFriendsBoard.length})
              </h3>
              <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Live Sync
              </span>
            </div>

            {activeFriendsBoard.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center bg-slate-50 rounded-2xl">
                Chưa có trạng thái VinaMood nào đang hoạt động. Check-in ở cột bên trái nhé!
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {activeFriendsBoard.map((log) => {
                  const theme = THEME_STYLES[log.themeColor] || THEME_STYLES.indigo;
                  const cheered = user ? log.cheeredByUids.includes(user.uid) : false;
                  const isMe = user?.uid === log.authorId;
                  return (
                    <div
                      key={log.id}
                      className={`rounded-2xl border bg-gradient-to-br p-3.5 flex flex-col justify-between gap-2.5 ${theme.card}`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="relative shrink-0">
                            {log.authorPhoto ? (
                              <img
                                src={log.authorPhoto}
                                alt=""
                                className="w-10 h-10 rounded-full object-cover border-2 border-white shadow-sm"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-slate-800 text-white text-xs font-black flex items-center justify-center">
                                {log.authorName.slice(0, 1).toUpperCase()}
                              </div>
                            )}
                            <span className="absolute -bottom-1 -right-1 text-base leading-none bg-white rounded-full p-0.5 shadow">
                              {log.emoji}
                            </span>
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-black text-slate-900 truncate">
                              {isMe ? `${log.authorName} (Bạn)` : log.authorName}
                            </p>
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-md mt-0.5 ${theme.badge}`}
                            >
                              {log.moodLabel}
                            </span>
                          </div>
                        </div>

                        <span className="text-[10px] font-semibold text-slate-500 flex items-center gap-1 shrink-0">
                          <Clock className="w-3 h-3" />
                          {formatExpiryVi(log.expiresAt)}
                        </span>
                      </div>

                      {log.text && (
                        <p className="text-xs text-slate-700 leading-relaxed bg-white/75 rounded-xl px-3 py-2 border border-white">
                          {log.text}
                        </p>
                      )}

                      {(log.locationTag || log.musicTag) && (
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px] text-slate-600 font-semibold">
                          {log.locationTag && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 border border-slate-200/70">
                              <MapPin className="w-3 h-3 text-rose-500" />
                              {log.locationTag}
                            </span>
                          )}
                          {log.musicTag && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/80 border border-slate-200/70">
                              <Headphones className="w-3 h-3 text-violet-500" />
                              {log.musicTag}
                            </span>
                          )}
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => handleCheer(log)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors ${
                            cheered
                              ? 'bg-amber-500 text-white shadow-sm'
                              : 'bg-white/90 hover:bg-white text-slate-700 border border-slate-200'
                          }`}
                        >
                          <span>🔥</span>
                          <span>Cổ vũ</span>
                          {log.cheersCount > 0 && <span>({log.cheersCount})</span>}
                        </button>

                        {!isMe && (
                          <button
                            type="button"
                            onClick={() =>
                              onMessageAuthor({
                                uid: log.authorId,
                                name: log.authorName,
                                photo: log.authorPhoto,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold transition-colors"
                          >
                            <MessageCircle className="w-3 h-3" />
                            Nhắn VinaChat
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Activity Check-in Timeline */}
          <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 shadow-sm space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black text-slate-900">Nhật ký hoạt động (VinaMood)</h3>
              <div className="inline-flex bg-slate-100 rounded-xl p-0.5 text-[11px] font-bold">
                {(
                  [
                    ['active', 'Đang mở'],
                    ['all', 'Tất cả'],
                    ['mine', 'Của tôi'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setTimelineFilter(k)}
                    className={`px-2.5 py-1 rounded-lg transition-colors ${
                      timelineFilter === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {visibleLogs.length === 0 ? (
              <p className="text-xs text-slate-500 py-5 text-center">
                Chưa có bản ghi nhật ký nào trong bộ lọc này.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {visibleLogs.map((log) => {
                  const theme = THEME_STYLES[log.themeColor] || THEME_STYLES.indigo;
                  const cheered = user ? log.cheeredByUids.includes(user.uid) : false;
                  const canDelete = user && (log.authorId === user.uid || isAdmin);
                  return (
                    <div
                      key={log.id}
                      className="flex items-start gap-3 p-3 rounded-2xl border border-slate-100 hover:border-slate-200 bg-slate-50/50 transition-colors"
                    >
                      <div className="w-9 h-9 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-lg shadow-xs shrink-0">
                        {log.emoji}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-black text-slate-900 truncate">
                              {log.authorName}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${theme.badge}`}>
                              {log.moodLabel}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatTimeAgoVi(log.createdAt)}
                          </span>
                        </div>
                        {log.text && (
                          <p className="text-xs text-slate-700 mt-1 break-words">{log.text}</p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-1.5">
                          {log.locationTag && (
                            <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3" /> {log.locationTag}
                            </span>
                          )}
                          {log.musicTag && (
                            <span className="text-[10px] text-slate-500 inline-flex items-center gap-1">
                              <Headphones className="w-3 h-3" /> {log.musicTag}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCheer(log)}
                            className={`text-[11px] font-bold inline-flex items-center gap-1 px-2 py-0.5 rounded-lg transition-colors ${
                              cheered ? 'bg-amber-100 text-amber-800' : 'text-slate-500 hover:bg-slate-200/70'
                            }`}
                          >
                            🔥 {log.cheersCount}
                          </button>
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => handleDelete(log.id)}
                              className="text-[11px] text-slate-400 hover:text-rose-600 inline-flex items-center gap-0.5 ml-auto"
                              title="Xóa nhật ký"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
