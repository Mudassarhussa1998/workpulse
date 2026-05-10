export interface CompanyAnalytics {
  total_active_employees: number;
  projects_by_status: Record<string, number>;
  overall_task_completion: number;
  total_hours_this_month: number;
  top_employees_by_hours: Array<{ employee_name: string; total_hours: number }>;
}

export interface DepartmentAnalytics {
  total_employees: number;
  active_projects: number;
  avg_task_completion: number;
  hours_per_employee: Array<{ employee_name: string; total_hours: number }>;
}

export interface ProjectAnalytics {
  tasks_by_status: Record<string, number>;
  overall_completion: number;
  total_logged_hours: number;
  overdue_tasks: Array<{ id: string; title: string; due_date: string }>;
}

export interface EmployeeAnalytics {
  total_hours: number;
  tasks_completed: number;
  avg_progress: number;
  blocked_tasks: number;
  productivity_score: number;
}

export interface PlatformAnalytics {
  total_companies: number;
  total_active_users: number;
  tasks_created_last_30_days: number;
  total_logged_hours_last_30_days: number;
}
