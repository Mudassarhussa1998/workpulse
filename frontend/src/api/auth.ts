import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { LoginRequest, LoginResponse } from '../types/auth';

export const authApi = {
  login: (data: LoginRequest) =>
    api.post<ApiResponse<LoginResponse>>('/auth/login/', data),

  logout: (refresh: string) =>
    api.post<ApiResponse<null>>('/auth/logout/', { refresh }),

  refresh: (refresh: string) =>
    api.post<ApiResponse<{ access: string; refresh: string }>>('/auth/refresh/', { refresh }),

  forgotPassword: (email: string) =>
    api.post<ApiResponse<null>>('/auth/password-reset/', { email }),

  resetPassword: (token: string, password: string) =>
    api.post<ApiResponse<null>>('/auth/password-reset/confirm/', { token, password }),

  changePassword: (old_password: string, new_password: string) =>
    api.post<ApiResponse<null>>('/auth/change-password/', { old_password, new_password }),

  acceptInvite: (token: string, full_name: string, password: string) =>
    api.post<ApiResponse<null>>('/auth/accept-invite/', { token, full_name, password }),

  // New people management system endpoint
  acceptInviteNew: (token: string, password: string, confirm_password: string) =>
    api.post<ApiResponse<null>>('/users/accept-invite/', { token, password, confirm_password }),
};
