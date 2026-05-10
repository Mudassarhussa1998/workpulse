import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollText } from 'lucide-react';
import { activityLogsApi } from '../../api/activityLogs';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDateTime } from '../../lib/utils';

export default function ActivityLogsPage() {
  const [page, setPage] = useState(1);
  const [eventType, setEventType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.activityLogs, page, eventType, startDate, endDate],
    queryFn: async () => {
      const res = await activityLogsApi.list({
        page,
        page_size: 50,
        ...(eventType && { event_type: eventType }),
        ...(startDate && { start_date: startDate }),
        ...(endDate && { end_date: endDate }),
      });
      return res.data;
    },
  });

  const logs = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3">
        <div>
          <label className="label">Event Type</label>
          <input
            value={eventType}
            onChange={(e) => { setEventType(e.target.value); setPage(1); }}
            className="input w-44"
            placeholder="e.g. task_created"
          />
        </div>
        <div>
          <label className="label">Start Date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
        </div>
        <div>
          <label className="label">End Date</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : logs.length === 0 ? (
        <EmptyState icon={<ScrollText size={20} />} title="No activity logs" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Timestamp', 'Event Type', 'Actor', 'Resource Type', 'Resource ID', 'IP Address'].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {logs.map((log, idx) => (
                <tr key={log.id ?? idx} className="hover:bg-gray-50 transition-colors">
                  <td className="table-td text-gray-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                  <td className="table-td">
                    <span className="badge bg-gray-100 text-gray-600 font-mono text-[10px]">{log.event_type}</span>
                  </td>
                  <td className="table-td text-gray-700">{log.actor_email}</td>
                  <td className="table-td text-gray-500">{log.target_resource_type}</td>
                  <td className="table-td text-gray-400 font-mono text-xs truncate max-w-[120px]">{log.target_resource_id}</td>
                  <td className="table-td text-gray-400 font-mono text-xs">{log.ip_address}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}
    </div>
  );
}
