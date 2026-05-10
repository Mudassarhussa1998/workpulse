import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { departmentsApi } from '../../api/departments';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { extractApiErrors } from '../../lib/utils';
import { usePermissions } from '../../hooks/usePermissions';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const schema = z.object({
  name: z.string().min(1, 'Required'),
  description: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function DepartmentsPage() {
  const qc = useQueryClient();
  const { isCeo } = usePermissions();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.departments, page],
    queryFn: async () => {
      const res = await departmentsApi.list({ page, page_size: 20 });
      return res.data;
    },
  });

  const {
    register, handleSubmit, reset, setError,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const createDept = useMutation({
    mutationFn: departmentsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.departments });
      toast.success('Department created');
      setShowCreate(false);
      reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const fieldErrors = extractApiErrors(err);
      Object.entries(fieldErrors).forEach(([k, v]) =>
        setError(k as keyof FormData, { message: v })
      );
    },
  });

  const departments = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{pagination?.count ?? 0} departments</p>
        {isCeo && (
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus size={14} /> New Department
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : departments.length === 0 ? (
        <EmptyState icon={<Building2 size={20} />} title="No departments yet" />
      ) : (
        <>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  {['Name', 'Description', 'Manager', 'Members', 'Status'].map((h) => (
                    <th key={h} className="table-th">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {departments.map((d) => (
                  <tr key={d.id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-td font-medium text-gray-900">{d.name}</td>
                    <td className="table-td text-gray-500 max-w-xs truncate">{d.description ?? '—'}</td>
                    <td className="table-td text-gray-500">{d.manager_name ?? '—'}</td>
                    <td className="table-td">{d.member_count}</td>
                    <td className="table-td">
                      <span className={`badge ${d.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                        {d.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
          </div>
        </>
      )}

      <Modal open={showCreate} onClose={() => { setShowCreate(false); reset(); }} title="Create Department">
        <form onSubmit={handleSubmit((d) => createDept.mutate(d))} noValidate className="space-y-4">
          <div>
            <label className="label">Name *</label>
            <input {...register('name')} className="input" placeholder="Engineering" />
            {errors.name && <p className="error-text">{errors.name.message}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea {...register('description')} className="input resize-none" rows={2} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setShowCreate(false); reset(); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Spinner size="sm" /> : 'Create'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
