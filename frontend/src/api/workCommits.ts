import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { WorkCommit } from '../types/task';

export const workCommitsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<WorkCommit[]>>('/work-commits/', { params }),

  get: (id: string) =>
    api.get<ApiResponse<WorkCommit>>(`/work-commits/${id}/`),
};
