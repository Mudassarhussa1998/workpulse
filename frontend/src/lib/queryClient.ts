import { QueryClient } from '@tanstack/react-query';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 2, // 2 minutes
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

export const QUERY_KEYS = {
  users: ['users'] as const,
  user: (id: string) => ['users', id] as const,
  me: ['users', 'me'] as const,
  companyPeople: ['users', 'company-people'] as const,
  userSearch: (q: string) => ['users', 'search', q] as const,
  departments: ['departments'] as const,
  department: (id: string) => ['departments', id] as const,
  companies: ['companies'] as const,
  company: (id: string) => ['companies', id] as const,
  projects: ['projects'] as const,
  project: (id: string) => ['projects', id] as const,
  tasks: ['tasks'] as const,
  myTasks: ['tasks', 'my-tasks'] as const,
  task: (id: string) => ['tasks', id] as const,
  projectMembers: (id: string) => ['project-members', id] as const,
  projectAssignees: (id: string) => ['assignees', id] as const,
  timeLogs: ['time-logs'] as const,
  activeTimer: ['time-logs', 'active'] as const,
  taskTimerHistory: (taskId: string) => ['time-logs', 'task', taskId] as const,
  workCommits: ['work-commits'] as const,
  notifications: ['notifications'] as const,
  activityLogs: ['activity-logs'] as const,
  reports: {
    daily: ['reports', 'daily'] as const,
    monthly: ['reports', 'monthly'] as const,
    yearly: ['reports', 'yearly'] as const,
    team: ['reports', 'team'] as const,
    project: ['reports', 'project'] as const,
  },
  analytics: {
    company: ['analytics', 'company'] as const,
    platform: ['analytics', 'platform'] as const,
    project: (id: string) => ['analytics', 'project', id] as const,
    employee: (id: string) => ['analytics', 'employee', id] as const,
    department: (id: string) => ['analytics', 'department', id] as const,
  },
};
