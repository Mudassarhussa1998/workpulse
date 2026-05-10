import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type {
  DailyReportEntry,
  MonthlyReportEntry,
  YearlyReportEntry,
  TeamReportEntry,
  ProjectReportEntry,
} from '../types/task';

export const reportsApi = {
  daily: (params: { employee_id?: string; start_date?: string; end_date?: string }) =>
    api.get<ApiResponse<DailyReportEntry[]>>('/report/daily/', { params }),

  monthly: (params: { employee_id?: string; year?: number }) =>
    api.get<ApiResponse<MonthlyReportEntry[]>>('/report/monthly/', { params }),

  yearly: (params: { employee_id?: string }) =>
    api.get<ApiResponse<YearlyReportEntry[]>>('/report/yearly/', { params }),

  team: (params: { start_date?: string; end_date?: string; department_id?: string }) =>
    api.get<ApiResponse<TeamReportEntry[]>>('/report/team/', { params }),

  project: (params: { project_id?: string; start_date?: string; end_date?: string }) =>
    api.get<ApiResponse<ProjectReportEntry[]>>('/report/project/', { params }),
};
