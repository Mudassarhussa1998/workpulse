import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Notification } from '../types/task';

export const notificationsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<Notification[]>>('/notifications/', { params }),

  markRead: (id: string) =>
    api.post<ApiResponse<null>>(`/notifications/${id}/read/`),

  markAllRead: () =>
    api.post<ApiResponse<null>>('/notifications/read-all/'),
};
