import { useState, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Plus, Users, Search, UserPlus, UserMinus, UserCheck,
  RefreshCw, Building2, ChevronDown, ChevronUp, Trash2,
  RotateCcw, Mail, AlertTriangle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { usersApi } from '../../api/users';
import { departmentsApi } from '../../api/departments';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDate, extractApiErrors, getApiMessage } from '../../lib/utils';
import { usePermissions } from '../../hooks/usePermissions';
import type { User, UserAccountStatus } from '../../types/user';
import type { UserRole } from '../../types/auth';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

// ── Constants ─────────────────────────────────────────────────────────────────
const ROLE_BADGE: Record<UserRole, string> = {
  super_admin: 'bg-purple-100 text-purple-700',
  ceo:         'bg-blue-100 text-blue-700',
  manager:     'bg-yellow-100 text-yellow-700',
  team_lead:   'bg-green-100 text-green-700',
  employee:    'bg-gray-100 text-gray-600',
};

const STATUS_BADGE: Record<UserAccountStatus, string> = {
  active:   'bg-green-100 text-green-700',
  pending:  'bg-yellow-100 text-yellow-700',
  inactive: 'bg-gray-100 text-gray-500',
  removed:  'bg-red-100 text-red-600',
};

// ── Zod schemas ───────────────────────────────────────────────────────────────
const addSchema = z.object({
  email:         z.string().email('Invalid email'),
  full_name:     z.string().min(1, 'Required'),
  role:          z.enum(['manager', 'team_lead', 'employee'] as const),
  department_id: z.string().optional(),
  phone_number:  z.string().optional(),
});
type AddForm = z.infer<typeof addSchema>;

const bulkRowSchema = z.object({
  email:     z.string().email('Invalid email'),
  full_name: z.string().min(1, 'Required'),
  role:      z.enum(['manager', 'team_lead', 'employee'] as const),
});
const bulkSchema = z.object({ people: z.array(bulkRowSchema).min(1) });
type BulkForm = z.infer<typeof bulkSchema>;

const roleSchema = z.object({
  role:   z.enum(['manager', 'team_lead', 'employee'] as const),
  reason: z.string().min(1, 'Reason is required'),
});
type RoleForm = z.infer<typeof roleSchema>;

const removeSchema = z.object({
  reason:            z.string().min(1, 'Reason is required'),
  transfer_tasks_to: z.string().optional(),
});
type RemoveForm = z.infer<typeof removeSchema>;

const deptSchema = z.object({ department_id: z.string().min(1, 'Select a department') });
type DeptForm = z.infer<typeof deptSchema>;

// ── Avatar ────────────────────────────────────────────────────────────────────
function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  const s = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-9 h-9 text-xs';
  return (
    <div className={`${s} rounded-full bg-primary-100 text-primary-600 flex items-center justify-center font-semibold shrink-0`}>
      {name.charAt(0).toUpperCase()}
    </div>
  );
}

// ── Add Single Person Modal ───────────────────────────────────────────────────
function AddPersonModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: depts } = useQuery({
    queryKey: QUERY_KEYS.departments,
    queryFn: async () => (await departmentsApi.list({ page_size: 100 })).data.data ?? [],
  });

  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } =
    useForm<AddForm>({ resolver: zodResolver(addSchema) });

  const add = useMutation({
    mutationFn: usersApi.add,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      toast.success('Person added — invite email sent');
      onClose(); reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const fe = extractApiErrors(err);
      if (Object.keys(fe).length) {
        Object.entries(fe).forEach(([k, v]) => setError(k as keyof AddForm, { message: v }));
      } else toast.error(getApiMessage(err));
    },
  });

  return (
    <Modal open={open} onClose={() => { onClose(); reset(); }} title="Add Person">
      <form onSubmit={handleSubmit((d) => add.mutate(d))} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Full Name *</label>
            <input {...register('full_name')} className="input" placeholder="John Smith" />
            {errors.full_name && <p className="error-text">{errors.full_name.message}</p>}
          </div>
          <div>
            <label className="label">Email *</label>
            <input {...register('email')} type="email" className="input" placeholder="john@company.com" />
            {errors.email && <p className="error-text">{errors.email.message}</p>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Role *</label>
            <select {...register('role')} className="input">
              <option value="employee">Employee</option>
              <option value="team_lead">Team Lead</option>
              <option value="manager">Manager</option>
            </select>
          </div>
          <div>
            <label className="label">Phone</label>
            <input {...register('phone_number')} className="input" placeholder="+1 555 000 0000" />
          </div>
        </div>
        <div>
          <label className="label">Department</label>
          <select {...register('department_id')} className="input">
            <option value="">Assign later</option>
            {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
        </div>
        <p className="text-xs text-gray-400 flex items-center gap-1">
          <Mail size={11} /> An invite email will be sent so they can set their password.
        </p>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={() => { onClose(); reset(); }} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? <Spinner size="sm" /> : <><UserPlus size={13} /> Add Person</>}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Bulk Add Modal ────────────────────────────────────────────────────────────
function BulkAddModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, control, reset, formState: { errors, isSubmitting } } =
    useForm<BulkForm>({
      defaultValues: { people: [{ email: '', full_name: '', role: 'employee' }] },
    });
  const { fields, append, remove } = useFieldArray({ control, name: 'people' });

  const bulk = useMutation({
    mutationFn: (d: BulkForm) => usersApi.addBulk(d.people),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      const created = res.data.data?.created ?? 0;
      const errs = res.data.data?.errors ?? [];
      toast.success(`${created} person(s) added`);
      if (errs.length) toast.error(`${errs.length} failed: ${errs[0]}`);
      onClose(); reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  return (
    <Modal open={open} onClose={() => { onClose(); reset(); }} title="Bulk Add People" size="lg">
      <form onSubmit={handleSubmit((d) => bulk.mutate(d))} noValidate className="space-y-3">
        <p className="text-xs text-gray-500">Add multiple people at once. Each will receive an invite email.</p>
        <div className="space-y-2 max-h-72 overflow-y-auto">
          {fields.map((field, i) => (
            <div key={field.id} className="flex gap-2 items-start">
              <div className="flex-1">
                <input {...register(`people.${i}.full_name`)} className="input text-xs py-1.5" placeholder="Full name" />
                {errors.people?.[i]?.full_name && <p className="error-text">{errors.people[i]?.full_name?.message}</p>}
              </div>
              <div className="flex-1">
                <input {...register(`people.${i}.email`)} type="email" className="input text-xs py-1.5" placeholder="email@company.com" />
                {errors.people?.[i]?.email && <p className="error-text">{errors.people[i]?.email?.message}</p>}
              </div>
              <select {...register(`people.${i}.role`)} className="input text-xs py-1.5 w-28">
                <option value="employee">Employee</option>
                <option value="team_lead">Team Lead</option>
                <option value="manager">Manager</option>
              </select>
              <button type="button" onClick={() => remove(i)} className="mt-1.5 text-gray-300 hover:text-red-500 transition-colors">
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => append({ email: '', full_name: '', role: 'employee' })}
          className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
        >
          <Plus size={12} /> Add row
        </button>
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <button type="button" onClick={() => { onClose(); reset(); }} className="btn-secondary">Cancel</button>
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting ? <Spinner size="sm" /> : `Add ${fields.length} People`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ── Change Role Modal ─────────────────────────────────────────────────────────
function ChangeRoleModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<RoleForm>({ resolver: zodResolver(roleSchema) });

  const changeRole = useMutation({
    mutationFn: (d: RoleForm) => usersApi.changeRole(user!.id, d.role, d.reason),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      toast.success('Role updated — notification sent');
      onClose(); reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  return (
    <Modal open={!!user} onClose={() => { onClose(); reset(); }} title="Change Role" size="sm">
      {user && (
        <form onSubmit={handleSubmit((d) => changeRole.mutate(d))} noValidate className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <Avatar name={user.full_name} size="md" />
            <div>
              <p className="text-sm font-medium text-gray-900">{user.full_name}</p>
              <p className="text-xs text-gray-400">{user.email}</p>
            </div>
          </div>
          <div>
            <label className="label">New Role *</label>
            <select {...register('role')} className="input" defaultValue={user.role}>
              <option value="employee">Employee</option>
              <option value="team_lead">Team Lead</option>
              <option value="manager">Manager</option>
            </select>
          </div>
          <div>
            <label className="label">Reason *</label>
            <input {...register('reason')} className="input" placeholder="e.g. Promoted to team lead" />
            {errors.reason && <p className="error-text">{errors.reason.message}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { onClose(); reset(); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Spinner size="sm" /> : 'Update Role'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// ── Remove Person Modal ───────────────────────────────────────────────────────
function RemovePersonModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [searchQ, setSearchQ] = useState('');

  const { data: searchResults } = useQuery({
    queryKey: QUERY_KEYS.userSearch(searchQ),
    queryFn: async () => (await usersApi.search(searchQ)).data.data ?? [],
    enabled: searchQ.length >= 2,
  });

  const { register, handleSubmit, reset, setValue, watch, formState: { errors, isSubmitting } } =
    useForm<RemoveForm>({ resolver: zodResolver(removeSchema) });

  const transferTo = watch('transfer_tasks_to');

  const remove = useMutation({
    mutationFn: (d: RemoveForm) => usersApi.remove(user!.id, {
      reason: d.reason,
      transfer_tasks_to: d.transfer_tasks_to || undefined,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      toast.success('Person removed — tasks transferred, timer stopped');
      onClose(); reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  return (
    <Modal open={!!user} onClose={() => { onClose(); reset(); }} title="Remove Person" size="md">
      {user && (
        <form onSubmit={handleSubmit((d) => remove.mutate(d))} noValidate className="space-y-4">
          <div className="flex items-center gap-3 p-3 bg-red-50 border border-red-100 rounded-lg">
            <AlertTriangle size={16} className="text-red-500 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-red-700">This will:</p>
              <ul className="text-xs text-red-600 mt-0.5 space-y-0.5 list-disc list-inside">
                <li>Stop any running timer</li>
                <li>Remove from all projects</li>
                <li>Blacklist all tokens (immediate logout)</li>
                <li>Deactivate the account</li>
              </ul>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
            <Avatar name={user.full_name} size="md" />
            <div>
              <p className="text-sm font-medium text-gray-900">{user.full_name}</p>
              <p className="text-xs text-gray-400">{user.email}</p>
            </div>
          </div>

          <div>
            <label className="label">Reason *</label>
            <input {...register('reason')} className="input" placeholder="e.g. Contract ended" />
            {errors.reason && <p className="error-text">{errors.reason.message}</p>}
          </div>

          <div>
            <label className="label">Transfer open tasks to (optional)</label>
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                className="input pl-8"
                placeholder="Search by name or email..."
              />
            </div>
            {searchResults && searchResults.length > 0 && (
              <div className="mt-1 border border-gray-100 rounded-lg overflow-hidden shadow-sm">
                {searchResults
                  .filter((u) => u.id !== user.id)
                  .slice(0, 5)
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => { setValue('transfer_tasks_to', u.id); setSearchQ(u.full_name); }}
                      className={`w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-gray-50 transition-colors text-xs ${transferTo === u.id ? 'bg-primary-50' : ''}`}
                    >
                      <Avatar name={u.full_name} />
                      <div>
                        <p className="font-medium text-gray-800">{u.full_name}</p>
                        <p className="text-gray-400">{u.email}</p>
                      </div>
                      {transferTo === u.id && <UserCheck size={12} className="ml-auto text-primary-500" />}
                    </button>
                  ))}
              </div>
            )}
            <input type="hidden" {...register('transfer_tasks_to')} />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button type="button" onClick={() => { onClose(); reset(); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-danger">
              {isSubmitting ? <Spinner size="sm" /> : <><UserMinus size={13} /> Remove Person</>}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// ── Assign Department Modal ───────────────────────────────────────────────────
function AssignDeptModal({ user, onClose }: { user: User | null; onClose: () => void }) {
  const qc = useQueryClient();
  const { data: depts } = useQuery({
    queryKey: QUERY_KEYS.departments,
    queryFn: async () => (await departmentsApi.list({ page_size: 100 })).data.data ?? [],
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<DeptForm>({ resolver: zodResolver(deptSchema) });

  const assign = useMutation({
    mutationFn: (d: DeptForm) => usersApi.assignDepartment(user!.id, d.department_id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      toast.success('Department assigned');
      onClose(); reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  return (
    <Modal open={!!user} onClose={() => { onClose(); reset(); }} title="Assign Department" size="sm">
      {user && (
        <form onSubmit={handleSubmit((d) => assign.mutate(d))} noValidate className="space-y-4">
          <p className="text-xs text-gray-500">
            Assigning department for <span className="font-medium text-gray-800">{user.full_name}</span>
          </p>
          <div>
            <label className="label">Department *</label>
            <select {...register('department_id')} className="input">
              <option value="">Select department</option>
              {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {errors.department_id && <p className="error-text">{errors.department_id.message}</p>}
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { onClose(); reset(); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Spinner size="sm" /> : 'Assign'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

// ── Company People Overview ───────────────────────────────────────────────────
function CompanyPeopleView({
  onChangeRole,
  onRemove,
  onAssignDept,
  onResendInvite,
  onReactivate,
}: {
  onChangeRole: (u: User) => void;
  onRemove: (u: User) => void;
  onAssignDept: (u: User) => void;
  onResendInvite: (id: string) => void;
  onReactivate: (id: string) => void;
}) {
  const [expanded, setExpanded] = useState<string[]>(['employee', 'team_lead', 'manager', 'pending']);

  const { data, isLoading } = useQuery({
    queryKey: QUERY_KEYS.companyPeople,
    queryFn: async () => (await usersApi.companyPeople()).data.data,
  });

  const toggle = (key: string) =>
    setExpanded((prev) => prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]);

  if (isLoading) return <div className="flex justify-center py-12"><Spinner /></div>;
  if (!data) return null;

  const groups: Array<{ key: string; label: string; users: User[]; color: string }> = [
    { key: 'manager',   label: 'Managers',   users: data.manager ?? [],   color: 'text-yellow-600' },
    { key: 'team_lead', label: 'Team Leads', users: data.team_lead ?? [], color: 'text-green-600' },
    { key: 'employee',  label: 'Employees',  users: data.employee ?? [],  color: 'text-gray-600' },
    { key: 'pending',   label: 'Pending Invite', users: data.pending ?? [], color: 'text-orange-500' },
    { key: 'removed',   label: 'Removed',    users: data.removed ?? [],   color: 'text-red-500' },
  ];

  return (
    <div className="space-y-3">
      {groups.map(({ key, label, users, color }) => {
        if (users.length === 0) return null;
        const open = expanded.includes(key);
        return (
          <div key={key} className="card overflow-hidden">
            <button
              onClick={() => toggle(key)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-gray-50 transition-colors"
            >
              <div className="flex items-center gap-2">
                <span className={`text-xs font-semibold ${color}`}>{label}</span>
                <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">{users.length}</span>
              </div>
              {open ? <ChevronUp size={14} className="text-gray-400" /> : <ChevronDown size={14} className="text-gray-400" />}
            </button>

            {open && (
              <table className="w-full text-sm border-t border-gray-100">
                <thead className="bg-gray-50">
                  <tr>
                    {['Person', 'Department', 'Status', 'Joined', 'Actions'].map((h) => (
                      <th key={h} className="table-th">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {users.map((u) => {
                    const status: UserAccountStatus = u.account_status ?? (u.is_active ? 'active' : 'inactive');
                    return (
                      <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                        <td className="table-td">
                          <div className="flex items-center gap-2">
                            <Avatar name={u.full_name} />
                            <div>
                              <p className="font-medium text-gray-900 text-xs">{u.full_name}</p>
                              <p className="text-[10px] text-gray-400">{u.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="table-td text-gray-500 text-xs">{u.department_name ?? '—'}</td>
                        <td className="table-td">
                          <span className={`badge text-[10px] ${STATUS_BADGE[status]}`}>
                            {status}
                          </span>
                        </td>
                        <td className="table-td text-gray-400 text-xs">{formatDate(u.date_joined)}</td>
                        <td className="table-td">
                          <div className="flex items-center gap-2 flex-wrap">
                            {status === 'active' && (
                              <>
                                <button onClick={() => onChangeRole(u)} className="text-[10px] text-blue-500 hover:text-blue-700 font-medium">Role</button>
                                <button onClick={() => onAssignDept(u)} className="text-[10px] text-gray-500 hover:text-gray-700 font-medium">Dept</button>
                                <button onClick={() => onRemove(u)} className="text-[10px] text-red-500 hover:text-red-700 font-medium">Remove</button>
                              </>
                            )}
                            {status === 'pending' && (
                              <button onClick={() => onResendInvite(u.id)} className="text-[10px] text-orange-500 hover:text-orange-700 font-medium flex items-center gap-0.5">
                                <Mail size={10} /> Resend
                              </button>
                            )}
                            {status === 'removed' && (
                              <button onClick={() => onReactivate(u.id)} className="text-[10px] text-green-600 hover:text-green-700 font-medium flex items-center gap-0.5">
                                <RotateCcw size={10} /> Reactivate
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Search View ───────────────────────────────────────────────────────────────
function SearchView({
  onChangeRole,
  onRemove,
  onAssignDept,
}: {
  onChangeRole: (u: User) => void;
  onRemove: (u: User) => void;
  onAssignDept: (u: User) => void;
}) {
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');

  const { data, isLoading } = useQuery({
    queryKey: QUERY_KEYS.userSearch(q + roleFilter),
    queryFn: async () =>
      (await usersApi.search(q, roleFilter as UserRole || undefined)).data.data ?? [],
    enabled: q.length >= 1,
  });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="input pl-8"
            placeholder="Search by name or email..."
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as UserRole | '')}
          className="input w-36"
        >
          <option value="">All roles</option>
          <option value="manager">Manager</option>
          <option value="team_lead">Team Lead</option>
          <option value="employee">Employee</option>
        </select>
      </div>

      {q.length < 1 ? (
        <p className="text-xs text-gray-400 text-center py-8">Type to search people</p>
      ) : isLoading ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : !data || data.length === 0 ? (
        <EmptyState title="No results" description={`No people found for "${q}"`} />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Person', 'Role', 'Department', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {data.map((u) => {
                const status: UserAccountStatus = u.account_status ?? (u.is_active ? 'active' : 'inactive');
                return (
                  <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <Avatar name={u.full_name} />
                        <div>
                          <p className="font-medium text-gray-900 text-xs">{u.full_name}</p>
                          <p className="text-[10px] text-gray-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className={`badge text-[10px] ${ROLE_BADGE[u.role]}`}>
                        {u.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="table-td text-gray-500 text-xs">{u.department_name ?? '—'}</td>
                    <td className="table-td">
                      <span className={`badge text-[10px] ${STATUS_BADGE[status]}`}>{status}</span>
                    </td>
                    <td className="table-td">
                      {status === 'active' && (
                        <div className="flex items-center gap-2">
                          <button onClick={() => onChangeRole(u as User)} className="text-[10px] text-blue-500 hover:text-blue-700 font-medium">Role</button>
                          <button onClick={() => onAssignDept(u as User)} className="text-[10px] text-gray-500 hover:text-gray-700 font-medium">Dept</button>
                          <button onClick={() => onRemove(u as User)} className="text-[10px] text-red-500 hover:text-red-700 font-medium">Remove</button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ── List View (paginated) ─────────────────────────────────────────────────────
function ListView({
  onChangeRole,
  onRemove,
  onAssignDept,
  onResendInvite,
  onReactivate,
}: {
  onChangeRole: (u: User) => void;
  onRemove: (u: User) => void;
  onAssignDept: (u: User) => void;
  onResendInvite: (id: string) => void;
  onReactivate: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.users, page, roleFilter],
    queryFn: async () => {
      const res = await usersApi.list({ page, page_size: 20, ...(roleFilter && { role: roleFilter }) });
      return res.data;
    },
  });

  const users = data?.data ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <select
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
          className="input w-36"
          aria-label="Filter by role"
        >
          <option value="">All roles</option>
          <option value="ceo">CEO</option>
          <option value="manager">Manager</option>
          <option value="team_lead">Team Lead</option>
          <option value="employee">Employee</option>
        </select>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : users.length === 0 ? (
        <EmptyState icon={<Users size={20} />} title="No users found" />
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Person', 'Role', 'Department', 'Joined', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {users.map((u) => {
                const status: UserAccountStatus = u.account_status ?? (u.is_active ? 'active' : 'inactive');
                return (
                  <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <Avatar name={u.full_name} />
                        <div>
                          <p className="font-medium text-gray-900 text-xs">{u.full_name}</p>
                          <p className="text-[10px] text-gray-400">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="table-td">
                      <span className={`badge text-[10px] ${ROLE_BADGE[u.role]}`}>
                        {u.role.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="table-td text-gray-500 text-xs">{u.department_name ?? '—'}</td>
                    <td className="table-td text-gray-400 text-xs">{formatDate(u.date_joined)}</td>
                    <td className="table-td">
                      <span className={`badge text-[10px] ${STATUS_BADGE[status]}`}>{status}</span>
                    </td>
                    <td className="table-td">
                      <div className="flex items-center gap-2 flex-wrap">
                        {status === 'active' && (
                          <>
                            <button onClick={() => onChangeRole(u)} className="text-[10px] text-blue-500 hover:text-blue-700 font-medium">Role</button>
                            <button onClick={() => onAssignDept(u)} className="text-[10px] text-gray-500 hover:text-gray-700 font-medium">
                              <Building2 size={10} className="inline mr-0.5" />Dept
                            </button>
                            <button onClick={() => onRemove(u)} className="text-[10px] text-red-500 hover:text-red-700 font-medium">Remove</button>
                          </>
                        )}
                        {status === 'pending' && (
                          <button onClick={() => onResendInvite(u.id)} className="text-[10px] text-orange-500 hover:text-orange-700 font-medium flex items-center gap-0.5">
                            <Mail size={10} /> Resend
                          </button>
                        )}
                        {status === 'removed' && (
                          <button onClick={() => onReactivate(u.id)} className="text-[10px] text-green-600 hover:text-green-700 font-medium flex items-center gap-0.5">
                            <RotateCcw size={10} /> Reactivate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function UsersPage() {
  const qc = useQueryClient();
  const { isCeo, canManageUsers } = usePermissions();

  // Active view tab
  const [viewTab, setViewTab] = useState<'overview' | 'list' | 'search'>('overview');

  // Modal state
  const [showAdd, setShowAdd] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [roleTarget, setRoleTarget] = useState<User | null>(null);
  const [removeTarget, setRemoveTarget] = useState<User | null>(null);
  const [deptTarget, setDeptTarget] = useState<User | null>(null);

  const resendInvite = useMutation({
    mutationFn: usersApi.resendInvite,
    onSuccess: () => toast.success('Invite resent'),
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  const reactivate = useMutation({
    mutationFn: usersApi.reactivate,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.users });
      qc.invalidateQueries({ queryKey: QUERY_KEYS.companyPeople });
      toast.success('Person reactivated');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  const handleResend = useCallback((id: string) => resendInvite.mutate(id), [resendInvite]);
  const handleReactivate = useCallback((id: string) => reactivate.mutate(id), [reactivate]);

  const TABS = [
    { key: 'overview', label: 'Overview', icon: <Users size={13} /> },
    { key: 'list',     label: 'All People', icon: <UserCheck size={13} /> },
    { key: 'search',   label: 'Search', icon: <Search size={13} /> },
  ] as const;

  return (
    <div className="space-y-4">
      {/* ── Header ─────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        {/* Tab bar */}
        <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setViewTab(t.key)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                viewTab === t.key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t.icon}{t.label}
            </button>
          ))}
        </div>

        {/* Action buttons */}
        {canManageUsers && (
          <div className="flex items-center gap-2">
            {isCeo && (
              <button onClick={() => setShowBulk(true)} className="btn-secondary">
                <Users size={13} /> Bulk Add
              </button>
            )}
            <button onClick={() => setShowAdd(true)} className="btn-primary">
              <UserPlus size={13} /> Add Person
            </button>
          </div>
        )}
      </div>

      {/* ── View content ───────────────────────────────────────────────── */}
      {viewTab === 'overview' && (
        <CompanyPeopleView
          onChangeRole={setRoleTarget}
          onRemove={setRemoveTarget}
          onAssignDept={setDeptTarget}
          onResendInvite={handleResend}
          onReactivate={handleReactivate}
        />
      )}

      {viewTab === 'list' && (
        <ListView
          onChangeRole={setRoleTarget}
          onRemove={setRemoveTarget}
          onAssignDept={setDeptTarget}
          onResendInvite={handleResend}
          onReactivate={handleReactivate}
        />
      )}

      {viewTab === 'search' && (
        <SearchView
          onChangeRole={setRoleTarget}
          onRemove={setRemoveTarget}
          onAssignDept={setDeptTarget}
        />
      )}

      {/* ── Modals ─────────────────────────────────────────────────────── */}
      <AddPersonModal open={showAdd} onClose={() => setShowAdd(false)} />
      <BulkAddModal   open={showBulk} onClose={() => setShowBulk(false)} />
      <ChangeRoleModal  user={roleTarget}   onClose={() => setRoleTarget(null)} />
      <RemovePersonModal user={removeTarget} onClose={() => setRemoveTarget(null)} />
      <AssignDeptModal  user={deptTarget}   onClose={() => setDeptTarget(null)} />
    </div>
  );
}
