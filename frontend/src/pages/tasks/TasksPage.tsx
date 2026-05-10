import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, LayoutGrid, List, AlertCircle, UserCheck, Users, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import { tasksApi } from '../../api/tasks';
import { projectsApi } from '../../api/projects';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Pagination } from '../../components/ui/Pagination';
import { formatDate, extractApiErrors, getApiMessage } from '../../lib/utils';
import { usePermissions } from '../../hooks/usePermissions';
import type { Task, TaskStatus, TaskPriority } from '../../types/task';
import type { AxiosError } from 'axios';
import type { ApiResponse } from '../../types/api';

const PRIORITY_BADGE: Record<TaskPriority, 'gray' | 'info' | 'warning' | 'danger'> = {
  low: 'gray', medium: 'info', high: 'warning', critical: 'danger',
};

const STATUS_COLS: TaskStatus[] = ['assigned', 'in_progress', 'under_review', 'completed', 'blocked'];
const STATUS_LABELS: Record<TaskStatus, string> = {
  assigned: 'Assigned', in_progress: 'In Progress', under_review: 'Under Review',
  completed: 'Completed', blocked: 'Blocked',
};

// ── Schemas ───────────────────────────────────────────────────────────────────
const taskSchema = z.object({
  title: z.string().min(1, 'Required').max(200),
  description: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']),
  estimated_hours: z.number({ message: 'Enter a valid number' }).positive('Must be a positive number'),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  project: z.string().uuid('Select a project'),
});
type TaskForm = z.infer<typeof taskSchema>;

const assignSchema = z.object({
  employee_email: z.string().email('Invalid email'),
});
type AssignForm = z.infer<typeof assignSchema>;

// ── Task card ─────────────────────────────────────────────────────────────────
function TaskCard({ task, onAssign }: { task: Task; onAssign?: (task: Task) => void }) {
  const isOverdue = new Date(task.due_date) < new Date() && task.status !== 'completed';
  return (
    <div className="card p-3 space-y-2 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-gray-800 leading-snug">{task.title}</p>
        <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
      </div>

      {/* Always show assigned name + assign/reassign button for managers */}
      <div className="flex items-center justify-between gap-1">
        <p className="text-[10px] text-gray-400 truncate">
          {task.assigned_to_name ?? <span className="text-orange-400 font-medium">Unassigned</span>}
        </p>
        {onAssign && (
          <button
            onClick={() => onAssign(task)}
            className="flex items-center gap-0.5 text-[10px] text-primary-600 hover:text-primary-700 font-medium shrink-0"
          >
            <UserCheck size={10} />
            {task.assigned_to_name ? 'Reassign' : 'Assign'}
          </button>
        )}
      </div>

      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-medium ${isOverdue ? 'text-red-500' : 'text-gray-400'}`}>
          {isOverdue && <AlertCircle size={10} className="inline mr-0.5" />}
          {formatDate(task.due_date)}
        </span>
        <span className="text-[10px] text-gray-400">{task.completion_percentage}%</span>
      </div>
      <div className="w-full h-1 bg-gray-100 rounded-full">
        <div className="h-1 bg-primary-400 rounded-full" style={{ width: `${task.completion_percentage}%` }} />
      </div>
    </div>
  );
}

// ── Assign modal ──────────────────────────────────────────────────────────────
function AssignModal({ task, onClose }: { task: Task | null; onClose: () => void }) {
  const qc = useQueryClient();

  const { data: assignees, isLoading: loadingAssignees } = useQuery({
    queryKey: ['assignees', task?.project_id],
    queryFn: async () => {
      const res = await projectsApi.getAvailableAssignees(task!.project_id);
      return res.data.data ?? [];
    },
    enabled: !!task?.project_id,
  });

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } =
    useForm<AssignForm>({ resolver: zodResolver(assignSchema) });

  const assign = useMutation({
    mutationFn: (data: AssignForm) =>
      tasksApi.assign(task!.id, { employee_email: data.employee_email }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.tasks });
      toast.success('Task assigned');
      reset();
      onClose();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => toast.error(getApiMessage(err)),
  });

  return (
    <Modal open={!!task} onClose={onClose} title={task?.assigned_to_name ? 'Reassign Task' : 'Assign Task'} size="sm">
      {task && (
        <div className="space-y-4">
          {/* Task info */}
          <div className="p-3 bg-gray-50 rounded-lg space-y-1">
            <p className="text-xs font-semibold text-gray-800">{task.title}</p>
            <div className="flex items-center gap-2">
              <Badge variant={PRIORITY_BADGE[task.priority]}>{task.priority}</Badge>
              <span className="text-[10px] text-gray-400">{STATUS_LABELS[task.status]}</span>
            </div>
            {task.assigned_to_name && (
              <p className="text-[10px] text-gray-500">
                Currently assigned to: <span className="font-medium text-gray-700">{task.assigned_to_name}</span>
              </p>
            )}
          </div>

          {/* Project members quick-pick */}
          {loadingAssignees ? (
            <div className="flex justify-center py-4"><Spinner size="sm" /></div>
          ) : assignees && assignees.length > 0 ? (
            <div>
              <label className="label">Select from project members</label>
              <div className="space-y-1 max-h-48 overflow-y-auto border border-gray-100 rounded-lg">
                {assignees.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      assign.mutate({ employee_email: a.email });
                    }}
                    disabled={assign.isPending}
                    className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-primary-50 text-left transition-colors border-b border-gray-50 last:border-0"
                  >
                    <div className="w-7 h-7 rounded-full bg-primary-100 text-primary-600 flex items-center justify-center text-xs font-bold shrink-0">
                      {a.full_name.charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-800">{a.full_name}</p>
                      <p className="text-[10px] text-gray-400">{a.email}</p>
                    </div>
                    {task.assigned_to === a.id && (
                      <span className="text-[10px] text-primary-500 font-medium shrink-0">Current</span>
                    )}
                    {assign.isPending && <Spinner size="sm" />}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2 my-3">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="text-[10px] text-gray-400">or type email manually</span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>
            </div>
          ) : (
            <div className="p-3 bg-orange-50 border border-orange-100 rounded-lg text-xs text-orange-700">
              No project members found. Add members to the project first, then assign tasks.
            </div>
          )}

          {/* Manual email fallback */}
          <form onSubmit={handleSubmit((d) => assign.mutate(d))} noValidate className="space-y-3">
            <div>
              <label className="label">Employee email</label>
              <input
                {...register('employee_email')}
                className="input"
                placeholder="employee@company.com"
                autoComplete="off"
              />
              {errors.employee_email && <p className="error-text">{errors.employee_email.message}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="btn-secondary">Cancel</button>
              <button type="submit" disabled={isSubmitting || assign.isPending} className="btn-primary">
                {isSubmitting || assign.isPending ? <Spinner size="sm" /> : 'Assign by email'}
              </button>
            </div>
          </form>
        </div>
      )}
    </Modal>
  );
}

// ── Bulk assign modal ─────────────────────────────────────────────────────────
function BulkAssignModal({ tasks, open, onClose }: { tasks: Task[]; open: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const unassigned = tasks.filter((t) => !t.assigned_to);

  const handleSubmit = async () => {
    const payload = Object.entries(assignments)
      .filter(([, email]) => email.trim())
      .map(([task_id, employee_email]) => ({ task_id, employee_email }));
    if (!payload.length) { toast.error('No assignments to submit'); return; }
    setLoading(true);
    try {
      await tasksApi.bulkAssign(payload);
      qc.invalidateQueries({ queryKey: QUERY_KEYS.tasks });
      toast.success(`${payload.length} task(s) assigned`);
      onClose();
    } catch (err) {
      toast.error(getApiMessage(err as AxiosError<ApiResponse<unknown>>));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Bulk Assign Tasks" size="lg">
      <div className="space-y-4">
        <p className="text-xs text-gray-500">Enter an email for each unassigned task. Leave blank to skip.</p>
        {unassigned.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">All tasks are already assigned.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto">
            {unassigned.map((t) => (
              <div key={t.id} className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-gray-800 truncate">{t.title}</p>
                  <Badge variant={PRIORITY_BADGE[t.priority]} className="mt-0.5">{t.priority}</Badge>
                </div>
                <input
                  type="email"
                  className="input text-xs py-1.5 w-52"
                  placeholder="email@company.com"
                  value={assignments[t.id] ?? ''}
                  onChange={(e) => setAssignments((prev) => ({ ...prev, [t.id]: e.target.value }))}
                />
              </div>
            ))}
          </div>
        )}
        <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={handleSubmit} disabled={loading || unassigned.length === 0} className="btn-primary">
            {loading ? <Spinner size="sm" /> : <><Users size={14} /> Assign All</>}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function TasksPage() {
  const qc = useQueryClient();
  const { canManageTasks, isEmployee } = usePermissions();
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState('');
  const [projectFilter, setProjectFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [assignTask, setAssignTask] = useState<Task | null>(null);
  const [showBulkAssign, setShowBulkAssign] = useState(false);

  // Fetch projects for filter dropdown (managers/team leads only)
  const { data: projectsData } = useQuery({
    queryKey: QUERY_KEYS.projects,
    queryFn: async () => {
      const res = await projectsApi.list({ page_size: 100 });
      return res.data.data ?? [];
    },
  });

  // Employees use my-tasks; managers/team leads use the full list with project filter
  const { data, isLoading } = useQuery({
    queryKey: [...QUERY_KEYS.tasks, page, isEmployee ? 'mine' : 'all', statusFilter, projectFilter],
    queryFn: async () => {
      const params: Record<string, unknown> = {
        page,
        page_size: 50,
        ...(statusFilter && { status: statusFilter }),
        ...(projectFilter && { project_id: projectFilter }),
      };
      return isEmployee
        ? await tasksApi.myTasks(params)
        : await tasksApi.list(params);
    },
  });

  const {
    register, handleSubmit, reset, setError,
    formState: { errors, isSubmitting },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<TaskForm>({ resolver: zodResolver(taskSchema) as any });

  const createTask = useMutation({
    mutationFn: tasksApi.create,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: QUERY_KEYS.tasks });
      toast.success('Task created');
      setShowCreate(false);
      reset();
    },
    onError: (err: AxiosError<ApiResponse<unknown>>) => {
      const fieldErrors = extractApiErrors(err);
      Object.entries(fieldErrors).forEach(([k, v]) =>
        setError(k as keyof TaskForm, { message: v })
      );
    },
  });

  const tasks: Task[] = data?.tasks ?? [];
  const pagination = data?.pagination;
  const meta = data?.meta;

  const byStatus = STATUS_COLS.reduce<Record<TaskStatus, Task[]>>((acc, s) => {
    acc[s] = tasks.filter((t) => t.status === s);
    return acc;
  }, {} as Record<TaskStatus, Task[]>);

  const columnCount = (status: TaskStatus): number =>
    meta?.total_by_status?.[status] ?? byStatus[status].length;

  const emptyDescription = (): string => {
    if (meta?.empty_reason === 'no_tasks_assigned')
      return 'Once a team lead assigns you a task in a project you belong to, it will appear here.';
    if (meta?.empty_reason === 'all_filtered_out')
      return 'No tasks match the current filter. Try clearing the filters.';
    if (isEmployee)
      return 'Once a team lead assigns you a task in a project you belong to, it will appear here.';
    if (projectFilter)
      return 'No tasks in this project yet. Create one using the button above.';
    if (statusFilter)
      return `No tasks with status "${STATUS_LABELS[statusFilter as TaskStatus]}"`;
    return 'Create a task to get started';
  };

  const unassignedCount = tasks.filter((t) => !t.assigned_to).length;

  return (
    <div className="space-y-4">
      {/* ── Toolbar ──────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          {/* View toggle */}
          <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setView('kanban')}
              className={`p-1.5 rounded-md transition-colors ${view === 'kanban' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
              aria-label="Kanban view"
            >
              <LayoutGrid size={15} />
            </button>
            <button
              onClick={() => setView('table')}
              className={`p-1.5 rounded-md transition-colors ${view === 'table' ? 'bg-white text-primary-600 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
              aria-label="Table view"
            >
              <List size={15} />
            </button>
          </div>

          {/* Project filter — managers/team leads only */}
          {canManageTasks && (
            <select
              value={projectFilter}
              onChange={(e) => { setProjectFilter(e.target.value); setPage(1); }}
              className="input w-44 text-xs py-1.5"
              aria-label="Filter by project"
            >
              <option value="">All projects</option>
              {projectsData?.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}

          {/* Status filter */}
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
            className="input w-36 text-xs py-1.5"
            aria-label="Filter by status"
          >
            <option value="">All statuses</option>
            {STATUS_COLS.map((s) => (
              <option key={s} value={s}>{STATUS_LABELS[s]}</option>
            ))}
          </select>

          {/* Active filter indicator */}
          {(projectFilter || statusFilter) && (
            <button
              onClick={() => { setProjectFilter(''); setStatusFilter(''); setPage(1); }}
              className="flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600"
            >
              <Filter size={12} /> Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Bulk assign — only when there are unassigned tasks */}
          {canManageTasks && unassignedCount > 0 && (
            <button onClick={() => setShowBulkAssign(true)} className="btn-secondary">
              <Users size={14} /> Bulk Assign ({unassignedCount})
            </button>
          )}
          {canManageTasks && (
            <button onClick={() => setShowCreate(true)} className="btn-primary">
              <Plus size={14} /> New Task
            </button>
          )}
        </div>
      </div>

      {/* ── Hint for managers with no project selected ────────────────────── */}
      {canManageTasks && !projectFilter && !isLoading && tasks.length === 0 && (
        <div className="card p-4 flex items-start gap-3 bg-blue-50 border-blue-100">
          <Filter size={14} className="text-blue-500 mt-0.5 shrink-0" />
          <p className="text-xs text-blue-700">
            <span className="font-semibold">Tip:</span> Select a project from the filter above to see and assign tasks for that project.
          </p>
        </div>
      )}

      {/* ── Content ──────────────────────────────────────────────────────── */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : tasks.length === 0 ? (
        <EmptyState
          title={isEmployee ? 'No tasks assigned to you yet' : 'No tasks found'}
          description={emptyDescription()}
          action={canManageTasks && projectFilter ? (
            <button onClick={() => setShowCreate(true)} className="btn-primary">
              <Plus size={14} /> Create First Task
            </button>
          ) : undefined}
        />
      ) : view === 'kanban' ? (
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          {STATUS_COLS.map((status) => (
            <div key={status} className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-600">{STATUS_LABELS[status]}</span>
                <span className="text-[10px] bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded-full">
                  {columnCount(status)}
                </span>
              </div>
              <div className="space-y-2 min-h-[80px]">
                {byStatus[status].map((t) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    onAssign={canManageTasks ? setAssignTask : undefined}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Title', 'Project', 'Priority', 'Status', 'Assigned To', 'Due Date', 'Progress',
                  ...(canManageTasks ? ['Action'] : [])].map((h) => (
                  <th key={h} className="table-th">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {tasks.map((t) => {
                const isOverdue = new Date(t.due_date) < new Date() && t.status !== 'completed';
                return (
                  <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                    <td className="table-td font-medium text-gray-900 max-w-[180px] truncate">{t.title}</td>
                    <td className="table-td text-gray-400 text-xs">{t.project_name ?? '—'}</td>
                    <td className="table-td"><Badge variant={PRIORITY_BADGE[t.priority]}>{t.priority}</Badge></td>
                    <td className="table-td"><Badge>{STATUS_LABELS[t.status]}</Badge></td>
                    <td className="table-td">
                      {t.assigned_to_name ? (
                        <span className="text-gray-700">{t.assigned_to_name}</span>
                      ) : (
                        <span className="text-orange-400 text-xs font-medium">Unassigned</span>
                      )}
                    </td>
                    <td className={`table-td ${isOverdue ? 'text-red-500 font-medium' : ''}`}>
                      {formatDate(t.due_date)}
                    </td>
                    <td className="table-td">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-gray-100 rounded-full min-w-[40px]">
                          <div className="h-1.5 bg-primary-400 rounded-full" style={{ width: `${t.completion_percentage}%` }} />
                        </div>
                        <span className="text-xs text-gray-400 w-8">{t.completion_percentage}%</span>
                      </div>
                    </td>
                    {canManageTasks && (
                      <td className="table-td">
                        <button
                          onClick={() => setAssignTask(t)}
                          className="flex items-center gap-1 text-xs text-primary-600 hover:text-primary-700 font-medium whitespace-nowrap"
                        >
                          <UserCheck size={12} />
                          {t.assigned_to_name ? 'Reassign' : 'Assign'}
                        </button>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {pagination && <Pagination pagination={pagination} onPageChange={setPage} />}
        </div>
      )}

      {/* ── Create Task Modal ─────────────────────────────────────────────── */}
      <Modal open={showCreate} onClose={() => { setShowCreate(false); reset(); }} title="Create Task">
        <form
          onSubmit={handleSubmit((d) => createTask.mutate(d as Parameters<typeof tasksApi.create>[0]))}
          noValidate className="space-y-4"
        >
          <div>
            <label className="label">Title *</label>
            <input {...register('title')} className="input" placeholder="Task title" />
            {errors.title && <p className="error-text">{errors.title.message}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea {...register('description')} className="input resize-none" rows={2} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Priority *</label>
              <select {...register('priority')} className="input">
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
            <div>
              <label className="label">Estimated Hours *</label>
              <input {...register('estimated_hours', { valueAsNumber: true })} type="number" step="0.5" min="0.5" className="input" placeholder="8" />
              {errors.estimated_hours && <p className="error-text">{errors.estimated_hours.message}</p>}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Due Date *</label>
              <input {...register('due_date')} type="date" className="input" />
              {errors.due_date && <p className="error-text">{errors.due_date.message}</p>}
            </div>
            <div>
              <label className="label">Project *</label>
              <select {...register('project')} className="input" defaultValue={projectFilter}>
                <option value="">Select project</option>
                {projectsData?.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {errors.project && <p className="error-text">{errors.project.message}</p>}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => { setShowCreate(false); reset(); }} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={isSubmitting} className="btn-primary">
              {isSubmitting ? <Spinner size="sm" /> : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>

      <AssignModal task={assignTask} onClose={() => setAssignTask(null)} />
      <BulkAssignModal tasks={tasks} open={showBulkAssign} onClose={() => setShowBulkAssign(false)} />
    </div>
  );
}
