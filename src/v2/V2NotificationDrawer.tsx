import React, { useMemo, useState } from 'react';
import { Bell, CheckCircle2, Clock, FileCheck2, Inbox, ShieldAlert, X } from 'lucide-react';
import type { NotificationItem, TaskReminder } from '../types';
import { getSubModuleById, type V2SubModule } from './moduleRegistry';

type FilterTab = 'unread' | 'assigned' | 'approvals' | 'completed' | 'overdue' | 'system';

interface V2NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: NotificationItem[];
  tasks: TaskReminder[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigateModule: (mod: V2SubModule) => void;
}

const FILTER_TABS: Array<{ id: FilterTab; labelVi: string }> = [
  { id: 'unread', labelVi: 'Chưa đọc' },
  { id: 'assigned', labelVi: 'Giao cho tôi' },
  { id: 'approvals', labelVi: 'Chờ duyệt' },
  { id: 'overdue', labelVi: 'Quá hạn' },
  { id: 'completed', labelVi: 'Hoàn tất' },
  { id: 'system', labelVi: 'Hệ thống' },
];

export const V2NotificationDrawer: React.FC<V2NotificationDrawerProps> = ({
  open,
  onClose,
  notifications,
  tasks,
  onMarkRead,
  onMarkAllRead,
  onNavigateModule,
}) => {
  const [tab, setTab] = useState<FilterTab>('unread');

  const nowMs = Date.now();

  const items = useMemo(() => {
    const unreadNotifs = notifications.filter((n) => !n.read);
    const openTasks = tasks.filter((t) => !t.completed);
    const completedTasks = tasks.filter((t) => t.completed);
    const overdueTasks = openTasks.filter((t) => {
      if (!t.dueAt) return false;
      const due = Date.parse(t.dueAt);
      return Number.isFinite(due) && due < nowMs;
    });
    const approvalNotifs = notifications.filter((n) =>
      `${n.title} ${n.message}`.toLowerCase().includes('duyệt') ||
      `${n.title} ${n.message}`.toLowerCase().includes('approval')
    );

    if (tab === 'unread') {
      return unreadNotifs.map((n) => ({
        id: `n-${n.id}`,
        title: n.title,
        subtitle: n.message,
        kind: 'notif' as const,
        notifId: n.id,
        unread: true,
        targetModuleId: 'today_dashboard',
      }));
    }
    if (tab === 'assigned') {
      return openTasks.slice(0, 20).map((t) => ({
        id: `t-${t.id}`,
        title: t.title,
        subtitle: t.dueAt ? `Hạn: ${new Date(t.dueAt).toLocaleDateString('vi-VN')}` : 'Chưa đặt hạn',
        kind: 'task' as const,
        unread: false,
        targetModuleId: 'tasks_calendar',
      }));
    }
    if (tab === 'approvals') {
      return approvalNotifs.map((n) => ({
        id: `a-${n.id}`,
        title: n.title,
        subtitle: n.message,
        kind: 'approval' as const,
        notifId: n.id,
        unread: !n.read,
        targetModuleId: 'approvals',
      }));
    }
    if (tab === 'overdue') {
      return overdueTasks.map((t) => ({
        id: `o-${t.id}`,
        title: t.title,
        subtitle: t.dueAt ? `Quá hạn từ ${new Date(t.dueAt).toLocaleDateString('vi-VN')}` : 'Quá hạn',
        kind: 'overdue' as const,
        unread: true,
        targetModuleId: 'tasks_calendar',
      }));
    }
    if (tab === 'completed') {
      return completedTasks.slice(0, 20).map((t) => ({
        id: `c-${t.id}`,
        title: t.title,
        subtitle: 'Đã hoàn thành',
        kind: 'completed' as const,
        unread: false,
        targetModuleId: 'tasks_calendar',
      }));
    }
    return notifications.slice(0, 25).map((n) => ({
      id: `s-${n.id}`,
      title: n.title,
      subtitle: n.message,
      kind: 'system' as const,
      notifId: n.id,
      unread: !n.read,
      targetModuleId: 'system_settings',
    }));
  }, [tab, notifications, tasks, nowMs]);

  if (!open) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="fixed inset-0 z-[85] flex justify-end bg-slate-950/30" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <aside
        className="w-full max-w-md h-full bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 flex flex-col"
        aria-label="Trung tâm thông báo và phê duyệt"
      >
        <div className="flex items-center justify-between px-4 py-3.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-white">
              Thông báo & Phê duyệt
            </h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {unreadCount} chưa đọc · {tasks.filter((t) => !t.completed).length} việc đang mở
            </p>
          </div>
          <div className="flex items-center gap-2">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllRead}
                className="text-xs font-medium text-[#087BFA] hover:underline whitespace-nowrap cursor-pointer"
              >
                Đọc tất cả
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Đóng"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Segmented filter bar */}
        <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 overflow-x-auto no-scrollbar">
          <div className="flex items-center gap-1 min-w-max">
            {FILTER_TABS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#0829BE] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {item.labelVi}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <Inbox className="w-7 h-7 mx-auto text-slate-300 dark:text-slate-600" strokeWidth={1.6} />
              <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                Không có mục nào trong danh sách này
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Mọi cập nhật và yêu cầu duyệt mới sẽ xuất hiện tại đây.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if ('notifId' in item && item.notifId && item.unread) {
                    onMarkRead(item.notifId);
                  }
                  const targetMod = getSubModuleById(item.targetModuleId);
                  if (targetMod) {
                    onNavigateModule(targetMod);
                    onClose();
                  }
                }}
                className="w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer"
              >
                <span className="mt-0.5 text-slate-500 dark:text-slate-400 shrink-0">
                  {item.kind === 'approval' ? (
                    <FileCheck2 className="w-4 h-4 text-[#0829BE]" />
                  ) : item.kind === 'overdue' ? (
                    <ShieldAlert className="w-4 h-4 text-rose-600" />
                  ) : item.kind === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-[#00CC83]" />
                  ) : item.kind === 'task' ? (
                    <Clock className="w-4 h-4 text-[#087BFA]" />
                  ) : (
                    <Bell className="w-4 h-4 text-slate-400" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[#0F172A] dark:text-white leading-snug">
                    {item.title}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {item.subtitle}
                  </div>
                </div>
              </button>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
