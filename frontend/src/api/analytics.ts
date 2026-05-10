import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type {
  CompanyAnalytics,
  DepartmentAnalytics,
  ProjectAnalytics,
  EmployeeAnalytics,
  PlatformAnalytics,
} from '../types/analytics';

export const analyticsApi = {
  company: () =>
    api.get<ApiResponse<CompanyAnalytics>>('/analytics/company/'),

  department: (id: string) =>
    api.get<ApiResponse<DepartmentAnalytics>>(`/analytics/department/${id}/`),

  project: (id: string) =>
    api.get<ApiResponse<ProjectAnalytics>>(`/analytics/project/${id}/`),

  employee: (id: string, params?: { start_date?: string; end_date?: string }) =>
    api.get<ApiResponse<EmployeeAnalytics>>(`/analytics/employee/${id}/`, { params }),

  platform: () =>
    api.get<ApiResponse<PlatformAnalytics>>('/analytics/platform/'),
};
