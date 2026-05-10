import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCheck, Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import { notificationsApi } from '../../api/notifications';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { timeAgo } from '../../lib/utils';

export default function NotificationsPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.notifications, page],
    queryFn: async () => {
      const res = await notificationsApi.list({ page, page_size: 20 });
      return res.data;
    },
  });

  const markAll = useMutation({
    mutationFn: notificationsApi.markAllRead,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications });
      toast.success('All notifications marked as read');
    },
  });

  const markOne = useMutation({
    mutationFn: notificationsApi.markRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEYS.notifications }),
  });

  const notifications = data?.data ?? [];
  const pagination = data?.pagination;
  const unread = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="max-w-2xl space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">
          {unread > 0 ? `${unread} unread` : 'All caught up'}
        </p>
        {unread > 0 && (
          <button onClick={() => markAll.mutate()} className="btn-secondary text-xs">
            <CheckCheck size={12} /> Mark all read
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : notifications.length === 0 ? (
        <EmptyState icon={<Bell size={20} />} title="No notifications" />
      ) : (
        <div className="card overflow-hidden">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start gap-3 px-4 py-3 border-b border-gray-50 last:border-0 ${
                !n.is_read ? 'bg-primary-50/30' : ''
              }`}
            >
              <div className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${!n.is_read ? 'bg-primary-500' : 'bg-gray-200'}`} />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800">{n.title ?? n.message}</p>
                {n.title && <p className="text-xs text-gray-500 mt-0.5">{n.message}</p>}
                <p className="text-[10px] text-gray-400 mt-1">{timeAgo(n.created_at)}</p>
              </div>
              {!n.is_read && (
                <button
                  onClick={() => markOne.mutate(n.id)}
                  className="text-xs text-primary-600 hover:text-primary-700 font-medium shrink-0"
                >
                  Mark read
                </button>
              )}
            </div>
          ))}
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}
    </div>
  );
}
