import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { User, UserSearchResult, UserSuggestions, CompanyPeople } from '../types/user';
import type { UserRole } from '../types/auth';

export const usersApi = {
  // ── Core CRUD ─────────────────────────────────────────────────────────────
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<User[]>>('/users/', { params }),

  me: () =>
    api.get<ApiResponse<User>>('/users/me/'),

  get: (id: string) =>
    api.get<ApiResponse<User>>(`/users/${id}/`),

  updateMe: (data: Partial<User>) =>
    api.patch<ApiResponse<User>>('/users/me/', data),

  update: (id: string, data: Partial<User>) =>
    api.patch<ApiResponse<User>>(`/users/${id}/`, data),

  // ── People management ─────────────────────────────────────────────────────
  /** Add a single person — creates PENDING account + sends invite email */
  add: (data: {
    email: string;
    full_name: string;
    role: UserRole;
    department_id?: string;
    phone_number?: string;
  }) => {
    // Strip empty optional fields — backend rejects empty strings
    const payload: Record<string, unknown> = {
      email: data.email.trim(),
      full_name: data.full_name.trim(),
      role: data.role,
    };
    if (data.department_id?.trim()) payload.department_id = data.department_id.trim();
    if (data.phone_number?.trim()) payload.phone_number = data.phone_number.trim();
    return api.post<ApiResponse<User>>('/users/add/', payload);
  },

  /** Add multiple people at once */
  addBulk: (people: Array<{
    email: string;
    full_name: string;
    role: UserRole;
    department_id?: string;
  }>) => api.post<ApiResponse<{ created: number; errors: string[] }>>('/users/add/bulk/', { people }),

  /** Resend expired invite */
  resendInvite: (id: string) =>
    api.post<ApiResponse<null>>(`/users/${id}/resend-invite/`),

  /** Remove person — transfers tasks, stops timer, blacklists tokens */
  remove: (id: string, data: { reason: string; transfer_tasks_to?: string }) =>
    api.post<ApiResponse<null>>(`/users/${id}/remove/`, data),

  /** Reactivate a removed person */
  reactivate: (id: string) =>
    api.post<ApiResponse<null>>(`/users/${id}/reactivate/`),

  /** Change role with reason */
  changeRole: (id: string, role: UserRole, reason?: string) =>
    api.patch<ApiResponse<null>>(`/users/${id}/role/`, { role, reason }),

  /** Assign to department */
  assignDepartment: (id: string, department_id: string) =>
    api.post<ApiResponse<null>>(`/users/${id}/assign-department/`, { department_id }),

  // ── Search & suggestions ──────────────────────────────────────────────────
  /** Search by name or email — falls back to list filter if endpoint not available */
  search: (q: string, role?: UserRole) =>
    api.get<ApiResponse<UserSearchResult[]>>('/users/search/', {
      params: { q, ...(role && { role }) },
    }).catch(async (err) => {
      if (err?.response?.status === 404) {
        const res = await api.get<ApiResponse<User[]>>('/users/', {
          params: { search: q, ...(role && { role }), page_size: 20 },
        });
        return {
          data: {
            success: true,
            data: (res.data.data ?? []) as unknown as UserSearchResult[],
            message: '',
            errors: null,
            pagination: null,
          },
        };
      }
      throw err;
    }),

  /** Project member picker — splits into in_project / not_in_project */
  suggestions: (project_id: string) =>
    api.get<ApiResponse<UserSuggestions>>('/users/suggestions/', { params: { project_id } }),

  /** Full company overview grouped by role — falls back gracefully if endpoint not available */
  companyPeople: () =>
    api.get<ApiResponse<CompanyPeople>>('/users/company-people/').catch(async (err) => {
      // If endpoint doesn't exist yet (404), fall back to the regular list
      if (err?.response?.status === 404) {
        const res = await api.get<ApiResponse<User[]>>('/users/', { params: { page_size: 200 } });
        const users: User[] = res.data.data ?? [];
        const grouped: CompanyPeople = {
          ceo: users.filter((u) => u.role === 'ceo'),
          manager: users.filter((u) => u.role === 'manager'),
          team_lead: users.filter((u) => u.role === 'team_lead'),
          employee: users.filter((u) => u.role === 'employee'),
          pending: users.filter((u) => u.account_status === 'pending'),
          removed: users.filter((u) => u.account_status === 'removed' || !u.is_active),
        };
        return { data: { success: true, data: grouped, message: '', errors: null, pagination: null } };
      }
      throw err;
    }),

  // ── Legacy (kept for backward compat) ────────────────────────────────────
  deactivate: (id: string) =>
    api.post<ApiResponse<null>>(`/users/${id}/deactivate/`),

  invite: (data: { email: string; full_name: string; role: UserRole }) =>
    api.post<ApiResponse<null>>('/users/invite/', data),
};
