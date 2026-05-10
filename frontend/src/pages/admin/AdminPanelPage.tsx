import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { companiesApi } from '../../api/companies';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDate, getApiMessage } from '../../lib/utils';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

export default function AdminPanelPage() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.companies, page],
    queryFn: async () => {
      const res = await companiesApi.list({ page, page_size: 20 });
      return res.data;
    },
  });

  const activate = useMutation({
    mutationFn: companiesApi.activate,
    onSuccess: () => { qc.invalidateQueries({ queryKey: QUERY_KEYS.companies }); toast.success('Company activated'); },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  const deactivate = useMutation({
    mutationFn: companiesApi.deactivate,
    onSuccess: () => { qc.invalidateQueries({ queryKey: QUERY_KEYS.companies }); toast.success('Company deactivated'); },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  const companies = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="card p-4 flex items-center gap-3 bg-amber-50 border-amber-200">
        <ShieldCheck size={16} className="text-amber-600" />
        <p className="text-xs text-amber-700 font-medium">Super Admin — Platform Management</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : companies.length === 0 ? (
        <EmptyState title="No companies registered" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Company', 'Owner', 'Employees', 'Registered', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {companies.map((c) => (
                <tr key={c.id} className="hover:bg-gray-50 transition-colors">
                  <td className="table-td font-medium text-gray-900">{c.name}</td>
                  <td className="table-td text-gray-500">{c.owner_email ?? '—'}</td>
                  <td className="table-td">{c.employee_count}</td>
                  <td className="table-td text-gray-500">{formatDate(c.created_at)}</td>
                  <td className="table-td">
                    <span className={`badge ${c.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="table-td">
                    {c.is_active ? (
                      <button
                        onClick={() => deactivate.mutate(c.id)}
                        className="text-xs text-red-500 hover:text-red-700 font-medium"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        onClick={() => activate.mutate(c.id)}
                        className="text-xs text-green-600 hover:text-green-700 font-medium"
                      >
                        Activate
                      </button>
                    )}
                  </td>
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
