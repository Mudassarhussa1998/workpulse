import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Task, TaskStatus, TimerEligibleTask, TaskMeta } from '../types/task';
import { extractTasks } from '../lib/utils';

export interface TaskListParams {
  page?: number;
  page_size?: number;
  status?: string;
  priority?: string;
  project_id?: string;
  assigned_to_me?: boolean;
  exclude_completed?: boolean;
}

/** Normalised response always has data as Task[] regardless of backend shape */
export interface NormalisedTaskResponse {
  tasks: Task[];
  meta?: TaskMeta;
  pagination: ApiResponse<unknown>['pagination'];
}

function normaliseTaskResponse(res: { data: ApiResponse<unknown> }): NormalisedTaskResponse {
  const raw = res.data.data;
  const tasks = extractTasks<Task>(raw);
  const meta = raw && !Array.isArray(raw)
    ? (raw as Record<string, unknown>).meta as TaskMeta | undefined
    : undefined;
  return { tasks, meta, pagination: res.data.pagination };
}

export const tasksApi = {
  // ── List ─────────────────────────────────────────────────────────────────
  list: async (params?: TaskListParams | Record<string, unknown>): Promise<NormalisedTaskResponse> => {
    const res = await api.get<ApiResponse<unknown>>('/tasks/', { params });
    return normaliseTaskResponse(res);
  },

  // ── My tasks — with 404 fallback ─────────────────────────────────────────
  myTasks: async (params?: TaskListParams | Record<string, unknown>): Promise<NormalisedTaskResponse> => {
    try {
      const res = await api.get<ApiResponse<unknown>>('/tasks/my-tasks/', { params });
      return normaliseTaskResponse(res);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number } };
      if (axiosErr?.response?.status === 404) {
        const res = await api.get<ApiResponse<unknown>>('/tasks/', {
          params: { ...params, assigned_to_me: true },
        });
        return normaliseTaskResponse(res);
      }
      throw err;
    }
  },

  // ── Timer-eligible — with 404 fallback ───────────────────────────────────
  timerEligible: async (): Promise<TimerEligibleTask[]> => {
    try {
      const res = await api.get<ApiResponse<unknown>>('/tasks/timer-eligible/');
      // May return array directly or wrapped in { tasks: [...] }
      return extractTasks<TimerEligibleTask>(res.data.data);
    } catch (err: unknown) {
      const axiosErr = err as { response?: { status?: number } };
      if (axiosErr?.response?.status === 404) {
        const res = await api.get<ApiResponse<unknown>>('/tasks/', {
          params: { assigned_to_me: true, exclude_completed: true, page_size: 100 },
        });
        const tasks = extractTasks<Task>(res.data.data);
        return tasks.map((t) => ({
          id: t.id,
          title: t.title,
          project_id: t.project_id,
          project_name: t.project_name,
          status: t.status,
          priority: t.priority,
          due_date: t.due_date,
          can_start_timer: !['completed', 'blocked'].includes(t.status),
          has_active_timer: !!t.active_timer,
          active_timer: t.active_timer ?? null,
        }));
      }
      throw err;
    }
  },

  get: (id: string) =>
    api.get<ApiResponse<Task>>(`/tasks/${id}/`),

  create: (data: {
    title: string;
    description?: string;
    priority: string;
    estimated_hours: number;
    due_date: string;
    project: string;
  }) => api.post<ApiResponse<Task>>('/tasks/', data),

  update: (id: string, data: Partial<Task>) =>
    api.patch<ApiResponse<Task>>(`/tasks/${id}/`, data),

  assign: (id: string, payload: { employee_id?: string; employee_email?: string }) =>
    api.post<ApiResponse<null>>(`/tasks/${id}/assign/`, payload),

  bulkAssign: (assignments: Array<{ task_id: string; employee_id?: string; employee_email?: string }>) =>
    api.post<ApiResponse<null>>('/tasks/bulk-assign/', { assignments }),

  updateStatus: (id: string, status: TaskStatus) =>
    api.patch<ApiResponse<Task>>(`/tasks/${id}/status/`, { status }),
};
