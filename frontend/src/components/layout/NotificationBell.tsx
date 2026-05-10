import { useState, useRef, useEffect } from 'react';
import { Bell, Check, CheckCheck } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationsApi } from '../../api/notifications';
import { useNotificationStore } from '../../stores/notificationStore';
import { QUERY_KEYS } from '../../lib/queryClient';
import { timeAgo } from '../../lib/utils';
import { Spinner } from '../ui/Spinner';
import type { Notification } from '../../types/task';

const EVENT_COLORS: Record<string, string> = {
  task_assigned: 'bg-blue-100 text-blue-600',
  task_overdue: 'bg-red-100 text-red-600',
  task_blocked: 'bg-orange-100 text-orange-600',
  timer_auto_stopped: 'bg-yellow-100 text-yellow-600',
  project_deadline_warning: 'bg-orange-100 text-orange-600',
  department_update: 'bg-blue-100 text-blue-600',
  work_commit_reviewed: 'bg-green-100 text-green-600',
};

export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const { unreadCount, setNotifications } = useNotificationStore();

  const { data, isLoading } = useQuery<Notification[]>({
    queryKey: QUERY_KEYS.notifications,
    queryFn: async () => {
      const res = await notificationsApi.list({ page_size: 20 });
      const items = res.data.data ?? [];
      const unread = items.filter((n) => !n.is_read).length;
      setNotifications(items, unread);
      return items;
    },
  });

  const markRead = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
  });

  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
  });

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const notifications: Notification[] = data ?? [];

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
        aria-label="Notifications"
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 w-4 h-4 bg-primary-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-80 bg-white rounded-xl shadow-lg border border-gray-100 z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
            <span className="text-sm font-semibold text-gray-900">Notifications</span>
            {unreadCount > 0 && (
              <button
                onClick={() => markAll.mutate()}
                className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
              >
                <CheckCheck size={12} />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {isLoading ? (
              <div className="flex justify-center py-8">
                <Spinner size="sm" />
              </div>
            ) : notifications.length === 0 ? (
              <p className="text-center text-sm text-gray-400 py-8">No notifications</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 hover:bg-gray-50 transition-colors ${
                    !n.is_read ? 'bg-primary-50/40' : ''
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0 mt-0.5 ${
                      EVENT_COLORS[n.event_type] ?? 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    🔔
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-medium text-gray-800 leading-snug">{n.title ?? n.message}</p>
                    <p className="text-[10px] text-gray-400 mt-0.5">{timeAgo(n.created_at)}</p>
                  </div>
                  {!n.is_read && (
                    <button
                      onClick={() => markRead.mutate(n.id)}
                      className="shrink-0 p-1 text-gray-300 hover:text-primary-500 transition-colors"
                      aria-label="Mark as read"
                    >
                      <Check size={12} />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
