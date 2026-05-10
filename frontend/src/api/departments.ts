import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Department } from '../types/user';

export const departmentsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<Department[]>>('/departments/', { params }),

  get: (id: string) =>
    api.get<ApiResponse<Department>>(`/departments/${id}/`),

  create: (data: { name: string; description?: string }) =>
    api.post<ApiResponse<Department>>('/departments/', data),

  update: (id: string, data: Partial<Department>) =>
    api.patch<ApiResponse<Department>>(`/departments/${id}/`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/departments/${id}/`),

  assignManager: (id: string, manager_id: string) =>
    api.post<ApiResponse<null>>(`/departments/${id}/assign-manager/`, { manager_id }),
};
