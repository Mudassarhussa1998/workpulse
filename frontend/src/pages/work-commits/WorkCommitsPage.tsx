import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, ChevronUp, GitCommit } from 'lucide-react';
import { workCommitsApi } from '../../api/workCommits';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDateTime, formatSeconds } from '../../lib/utils';

export default function WorkCommitsPage() {
  const [page, setPage] = useState(1);
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.workCommits, page],
    queryFn: async () => {
      const res = await workCommitsApi.list({ page, page_size: 20 });
      return res.data;
    },
  });

  const commits = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : commits.length === 0 ? (
        <EmptyState icon={<GitCommit size={20} />} title="No work commits yet" description="Work commits are created when you stop a timer" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Date', 'Task', 'Employee', 'Progress', 'Duration', ''].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {commits.map((c) => (
                <React.Fragment key={c.id}>
                  <tr
                    className="border-b border-gray-50 hover:bg-gray-50 transition-colors cursor-pointer"
                    onClick={() => setExpanded(expanded === c.id ? null : c.id)}
                  >
                    <td className="table-td text-gray-500">{formatDateTime(c.created_at)}</td>
                    <td className="table-td font-medium text-gray-900">{c.task_title ?? '—'}</td>
                    <td className="table-td text-gray-500">{c.employee_name ?? '—'}</td>
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-gray-100 rounded-full">
                          <div
                            className="h-1.5 bg-primary-400 rounded-full"
                            style={{ width: `${c.progress_percentage}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500">{c.progress_percentage}%</span>
                      </div>
                    </td>
                    <td className="table-td text-gray-500">
                      {c.duration_seconds ? formatSeconds(c.duration_seconds) : '—'}
                    </td>
                    <td className="table-td text-gray-400">
                      {expanded === c.id ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </td>
                  </tr>
                  {expanded === c.id && (
                    <tr className="bg-gray-50 border-b border-gray-100">
                      <td colSpan={6} className="px-4 py-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-gray-600 mb-1">Work Description</p>
                          <p className="text-xs text-gray-700 whitespace-pre-wrap">{c.work_description}</p>
                        </div>
                        {c.blockers && (
                          <div>
                            <p className="text-xs font-semibold text-orange-600 mb-1">Blockers</p>
                            <p className="text-xs text-gray-700 whitespace-pre-wrap">{c.blockers}</p>
                          </div>
                        )}
                        <div>
                          <p className="text-xs font-semibold text-gray-600 mb-1">Next Work Plan</p>
                          <p className="text-xs text-gray-700 whitespace-pre-wrap">{c.next_work_plan}</p>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}
    </div>
  );
}
