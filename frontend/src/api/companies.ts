import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Company } from '../types/user';

export const companiesApi = {
  register: (data: {
    company_name: string;
    full_name: string;
    email: string;
    password: string;
  }) => api.post<ApiResponse<null>>('/companies/register/', data),

  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<Company[]>>('/companies/', { params }),

  get: (id: string) =>
    api.get<ApiResponse<Company>>(`/companies/${id}/`),

  update: (id: string, data: Partial<Company>) =>
    api.patch<ApiResponse<Company>>(`/companies/${id}/`, data),

  activate: (id: string) =>
    api.post<ApiResponse<null>>(`/companies/${id}/activate/`),

  deactivate: (id: string) =>
    api.post<ApiResponse<null>>(`/companies/${id}/deactivate/`),
};
