import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { ActivityLog } from '../types/task';

export const activityLogsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<ActivityLog[]>>('/activity-logs/', { params }),
};
