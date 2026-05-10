import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { TimeLog, TaskTimerHistory } from '../types/task';

export interface StopTimerPayload {
  work_commit: {
    work_description: string;
    progress_percentage: number;
    blockers?: string;
    next_work_plan: string;
  };
}

export const timeLogsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<TimeLog[]>>('/time-logs/', { params }),

  getActive: () =>
    api.get<ApiResponse<TimeLog | null>>('/time-logs/active/'),

  // All sessions for a specific task
  getTaskSessions: (taskId: string) =>
    api.get<ApiResponse<TaskTimerHistory>>(`/time-logs/task/${taskId}/`),

  start: (task_id: string) =>
    api.post<ApiResponse<TimeLog>>('/time-logs/start/', { task_id }),

  stop: (payload: StopTimerPayload) =>
    api.post<ApiResponse<TimeLog>>('/time-logs/stop/', payload),

  pause: (reason: 'manual' | 'idle' = 'manual', note?: string) =>
    api.post<ApiResponse<TimeLog>>('/time-logs/pause/', { reason, note }),

  resume: () =>
    api.post<ApiResponse<TimeLog>>('/time-logs/resume/'),

  heartbeat: () =>
    api.post<ApiResponse<null>>('/time-logs/heartbeat/'),
};
