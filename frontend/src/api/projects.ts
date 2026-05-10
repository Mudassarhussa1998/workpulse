import api from '../lib/axios';
import type { ApiResponse } from '../types/api';
import type { Project, ProjectStatus, ProjectMember } from '../types/task';
import type { User } from '../types/user';

export const projectsApi = {
  list: (params?: Record<string, unknown>) =>
    api.get<ApiResponse<Project[]>>('/projects/', { params }),

  get: (id: string) =>
    api.get<ApiResponse<Project>>(`/projects/${id}/`),

  create: (data: {
    name: string;
    description?: string;
    department: string;
    start_date: string;
    end_date: string;
    members?: Array<{ email: string; project_role: 'team_lead' | 'member' }>;
  }) => api.post<ApiResponse<Project>>('/projects/', data),

  update: (id: string, data: Partial<Project>) =>
    api.patch<ApiResponse<Project>>(`/projects/${id}/`, data),

  delete: (id: string) =>
    api.delete<ApiResponse<null>>(`/projects/${id}/`),

  updateStatus: (id: string, status: ProjectStatus) =>
    api.patch<ApiResponse<Project>>(`/projects/${id}/status/`, { status }),

  // Members
  getMembers: (id: string) =>
    api.get<ApiResponse<ProjectMember[]>>(`/projects/${id}/members/`),

  addMember: (id: string, data: { email: string; project_role: 'team_lead' | 'member' }) =>
    api.post<ApiResponse<ProjectMember>>(`/projects/${id}/members/`, data),

  removeMember: (projectId: string, userId: string) =>
    api.delete<ApiResponse<null>>(`/projects/${projectId}/members/${userId}/`),

  // Assignees & team leads
  getAvailableAssignees: (id: string) =>
    api.get<ApiResponse<User[]>>(`/projects/${id}/available-assignees/`),

  getTeamLeads: (id: string) =>
    api.get<ApiResponse<ProjectMember[]>>(`/projects/${id}/team-leads/`),

  // Employee's tasks in this project
  getMyTasks: (id: string) =>
    api.get<ApiResponse<import('../types/task').Task[]>>(`/projects/${id}/my-tasks/`),
};
