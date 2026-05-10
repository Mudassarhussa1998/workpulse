import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, FolderOpen, Users, UserPlus, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import toast from 'react-hot-toast';
import { projectsApi } from '../../api/projects';
import { departmentsApi } from '../../api/departments';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDate, extractApiErrors, getApiMessage } from '../../lib/utils';
import { usePermissions } from '../../hooks/usePermissions';
import type { ProjectStatus, ProjectMember } from '../../types/task';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const STATUS_BADGE: Record<ProjectStatus, 'gray' | 'info' | 'warning' | 'success' | 'danger'> = {
  planning: 'gray', active: 'info', on_hold: 'warning', completed: 'success', cancelled: 'danger',
};

// ── Create project schema ────────────────────────────────────────────────────
const memberSchema = z.object({
  email: z.string().email('Invalid email'),
  project_role: z.enum(['team_lead', 'member']),
});

const createSchema = z
  .object({
    name: z.string().min(1, 'Required'),
    description: z.string().optional(),
    department: z.string().uuid('Select a department'),
    start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
    end_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
    members: z.array(memberSchema).optional(),
  })
  .refine((d) => d.start_date < d.end_date, {
    message: 'End date must be after start date',
    path: ['end_date'],
  });
type CreateForm = z.infer<typeof createSchema>;

// ── Add member schema ────────────────────────────────────────────────────────
const addMemberSchema = z.object({
  email: z.string().email('Invalid email'),
  project_role: z.enum(['team_lead', 'member']),
});
type AddMemberForm = z.infer<typeof addMemberSchema>;

// ── Members panel ────────────────────────────────────────────────────────────
function MembersPanel({ projectId }: { projectId: string }) {
  const qc = useQueryClient();
  const [showAdd, setShowAdd] = useState(false);

  const { data: members, isLoading } = useQuery<ProjectMember[]>({
    queryKey: ['project-members', projectId],
    queryFn: async () => {
      const res = await projectsApi.getMembers(projectId);
      return res.data.data ?? [];
    },
  });

  const {
    register, handleSubmit, reset,
    formState: { errors, isSubmitting },
  } = useForm<AddMemberForm>({ resolver: zodResolver(addMemberSchema) });

  const addMember = useMutation({
    mutationFn: (data: AddMemberForm) => projectsApi.addMember(projectId, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] });
      toast.success('Member added');
      setShowAdd(false);
      reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) =>
      toast.error(getApiMessage(err)),
  });

  const removeMember = useMutation({
    mutationFn: (userId: string) => projectsApi.removeMember(projectId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['project-members', projectId] });
      toast.success('Member removed');
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) =>
      toast.error(getApiMessage(err)),
  });

  return (
    <div className="mt-3 border-t border-gray-100 pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-gray-500 flex items-center gap-1">
          <Users size={12} /> Members ({members?.length ?? 0})
        </span>
        <button
          onClick={() => setShowAdd(!showAdd)}
          className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
        >
          <UserPlus size={12} /> Add
        </button>
      </div>

      {/* Add member inline form */}
      {showAdd && (
        <form
          onSubmit={handleSubmit((d) => addMember.mutate(d))}
          className="flex gap-2 items-start"
          noValidate
        >
          <div className="flex-1">
            <input
              {...register('email')}
              className="input text-xs py-1.5"
              placeholder="email@company.com"
            />
            {errors.email && <p className="error-text">{errors.email.message}</p>}
          </div>
          <select {...register('project_role')} className="input text-xs py-1.5 w-28">
            <option value="member">Member</option>
            <option value="team_lead">Team Lead</option>
          </select>
          <button type="submit" disabled={isSubmitting} className="btn-primary py-1.5 text-xs">
            {isSubmitting ? <Spinner size="sm" /> : 'Add'}
          </button>
        </form>
      )}

      {/* Member list */}
      {isLoading ? (
        <Spinner size="sm" />
      ) : members && members.length > 0 ? (
        <div className="space-y-1">
          {members.map((m) => (
            <div key={m.user_id} className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-5 h-5 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-[9px] font-bold shrink-0">
                  {m.full_name.charAt(0)}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-gray-800 truncate">{m.full_name}</p>
                  <p className="text-[10px] text-gray-400 truncate">{m.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`badge text-[10px] ${m.project_role === 'team_lead' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-500'}`}>
                  {m.project_role === 'team_lead' ? 'Lead' : 'Member'}
                </span>
                <button
                  onClick={() => removeMember.mutate(m.user_id)}
                  className="text-gray-300 hover:text-red-500 transition-colors"
                  aria-label="Remove member"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-gray-400">No members yet</p>
      )}
    </div>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────
export default function ProjectsPage() {
  const qc = useQueryClient();
  const { canManageProjects } = usePermissions();
  const [page, setPage] = useState(1);
  const [showCreate, setShowCreate] = useState(false);
  const [expandedMembers, setExpandedMembers] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.projects, page],
    queryFn: async () => {
      const res = await projectsApi.list({ page, page_size: 20 });
      return res.data;
    },
  });

  const { data: depts } = useQuery({
    queryKey: QUERY_KEYS.departments,
    queryFn: async () => {
      const res = await departmentsApi.list({ page_size: 100 });
      return res.data.data ?? [];
    },
  });

  const {
    register, handleSubmit, reset, setError, control,
    formState: { errors, isSubmitting },
  } = useForm<CreateForm>({ resolver: zodResolver(createSchema) });

  const { fields, append, remove } = useFieldArray({ control, name: 'members' });

  const createProject = useMutation({
    mutationFn: projectsApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.projects });
      toast.success('Project created');
      setShowCreate(false);
      reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const fieldErrors = extractApiErrors(err);
      if (Object.keys(fieldErrors).length) {
        Object.entries(fieldErrors).forEach(([k, v]) =>
          setError(k as keyof CreateForm, { message: v })
        );
      } else {
        toast.error(getApiMessage(err));
      }
    },
  });

  const projects = data?.data ?? [];
  const pagination = data?.pagination;

  const handleClose = () => { setShowCreate(false); reset(); };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{pagination?.count ?? 0} projects</p>
        {canManageProjects && (
          <button onClick={() => setShowCreate(true)} className="btn-primary">
            <Plus size={14} /> New Project
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : projects.length === 0 ? (
        <EmptyState icon={<FolderOpen size={20} />} title="No projects yet" />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {projects.map((p) => (
              <div key={p.id} className="card p-4 space-y-3 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-900">{p.name}</p>
                  <Badge variant={STATUS_BADGE[p.status]}>{p.status.replace('_', ' ')}</Badge>
                </div>

                {p.description && (
                  <p className="text-xs text-gray-500 line-clamp-2">{p.description}</p>
                )}

                <div className="space-y-1">
                  <div className="flex justify-between text-xs text-gray-400">
                    <span>Progress</span>
                    <span>{p.completion_percentage}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-gray-100 rounded-full">
                    <div
                      className="h-1.5 bg-primary-400 rounded-full"
                      style={{ width: `${p.completion_percentage}%` }}
                    />
                  </div>
                </div>

                <div className="flex justify-between text-xs text-gray-400">
                  <span>{formatDate(p.start_date)}</span>
                  <span>{formatDate(p.end_date)}</span>
                </div>

                {/* Toggle members panel */}
                <button
                  onClick={() => setExpandedMembers(expandedMembers === p.id ? null : p.id)}
                  className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors w-full"
                >
                  <Users size={12} />
                  <span>Members</span>
                  {expandedMembers === p.id ? <ChevronUp size={12} className="ml-auto" /> : <ChevronDown size={12} className="ml-auto" />}
                </button>

                {expandedMembers === p.id && <MembersPanel projectId={p.id} />}
              </div>
            ))}
          </div>
          {pagination && <div className="card"><Pagination pagination={pagination} onPageChange={setPage} /></div>}
        </>
      )}

      {/* Create Project Modal */}
      <Modal open={showCreate} onClose={handleClose} title="Create Project" size="lg">
        <form onSubmit={handleSubmit((d) => createProject.mutate(d))} noValidate className="space-y-4">
          <div>
            <label className="label">Name *</label>
            <input {...register('name')} className="input" placeholder="Project name" />
            {errors.name && <p className="error-text">{errors.name.message}</p>}
          </div>

          <div>
            <label className="label">Description</label>
            <textarea {...register('description')} className="input resize-none" rows={2} />
          </div>

          <div>
            <label className="label">Department *</label>
            <select {...register('department')} className="input">
              <option value="">Select department</option>
              {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            {errors.department && <p className="error-text">{errors.department.message}</p>}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Start Date *</label>
              <input {...register('start_date')} type="date" className="input" />
              {errors.start_date && <p className="error-text">{errors.start_date.message}</p>}
            </div>
            <div>
              <label className="label">End Date *</label>
              <input {...register('end_date')} type="date" className="input" />
              {errors.end_date && <p className="error-text">{errors.end_date.message}</p>}
            </div>
          </div>

          {/* Members section */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">Members</label>
              <button
                type="button"
                onClick={() => append({ email: '', project_role: 'member' })}
                className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium"
              >
                <UserPlus size={12} /> Add member
              </button>
            </div>

            {fields.length === 0 && (
              <p className="text-xs text-gray-400 py-2">
                No members added — you can add them after creation too.
              </p>
            )}

            <div className="space-y-2">
              {fields.map((field, index) => (
                <div key={field.id} className="flex gap-2 items-start">
                  <div className="flex-1">
                    <input
                      {...register(`members.${index}.email`)}
                      className="input text-xs py-1.5"
                      placeholder="email@company.com"
                    />
                    {errors.members?.[index]?.email && (
                      <p className="error-text">{errors.members[index]?.email?.message}</p>
                    )}
                  </div>
                  <select
                    {...register(`members.${index}.project_role`)}
                    className="input text-xs py-1.5 w-28"
                  >
                    <option value="member">Member</option>
                    <option value="team_lead">Team Lead</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="mt-1.5 text-gray-300 hover:text-red-500 transition-colors"
                    aria-label="Remove"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
            <button type="button" onClick={handleClose} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Spinner size="sm" /> : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
