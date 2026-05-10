export type TaskStatus = 'assigned' | 'in_progress' | 'under_review' | 'completed' | 'blocked';
export type TaskPriority = 'low' | 'medium' | 'high' | 'critical';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled';
export type ProjectRole = 'team_lead' | 'member';
export type TimerStatus = 'running' | 'paused' | 'stopped';
export type PauseReason = 'manual' | 'idle' | 'manager_removed';

export interface ProjectMember {
  user_id: string;
  email: string;
  full_name: string;
  project_role: ProjectRole;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  department_id: string;
  department_name?: string;
  status: ProjectStatus;
  start_date: string;
  end_date: string;
  completion_percentage: number;
  created_at: string;
  members?: ProjectMember[];
}

export interface ActiveTimerInfo {
  time_log_id: string;
  is_paused: boolean;
  elapsed_seconds: number;
}

export interface Task {
  id: string;
  title: string;
  description?: string;
  project_id: string;
  project_name?: string;
  assigned_to?: string;
  assigned_to_name?: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimated_hours: number;
  due_date: string;
  completion_percentage: number;
  created_at: string;
  active_timer?: ActiveTimerInfo | null;
}

export interface TaskMeta {
  total: number;
  total_by_status: Partial<Record<TaskStatus, number>>;
  empty_reason?: 'no_tasks_assigned' | 'all_filtered_out' | null;
}

export interface TaskListResponse {
  tasks: Task[];
  meta?: TaskMeta;
}

export interface TimerEligibleTask {
  id: string;
  title: string;
  project_id: string;
  project_name?: string;
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string;
  can_start_timer: boolean;
  has_active_timer: boolean;
  active_timer?: ActiveTimerInfo | null;
}

export interface TimerPause {
  id: string;
  time_log_id: string;
  reason: PauseReason;
  note?: string;
  paused_at: string;
  resumed_at?: string;
  duration_seconds?: number;
}

export interface TimeLog {
  id: string;
  task_id: string;
  task_title?: string;
  employee_id: string;
  employee_name?: string;
  start_time: string;
  end_time?: string;
  duration_seconds?: number;
  net_seconds?: number;        // wall clock minus total paused time
  total_paused_seconds?: number;
  is_active: boolean;
  status?: TimerStatus;
  pauses?: TimerPause[];
}

export interface TaskTimerHistory {
  task_id: string;
  task_title: string;
  sessions: TimeLog[];
  total_net_hours: number;
}

export interface WorkCommit {
  id: string;
  time_log_id: string;
  task_id: string;
  task_title?: string;
  employee_id: string;
  employee_name?: string;
  work_description: string;
  progress_percentage: number;
  blockers?: string;
  next_work_plan: string;
  created_at: string;
  duration_seconds?: number;
}

export interface Notification {
  id: string;
  event_type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
  related_resource_type?: string;
  related_resource_id?: string;
}

export interface ActivityLog {
  id: string;
  event_type: string;
  actor_email: string;
  target_resource_type: string;
  target_resource_id: string;
  ip_address: string;
  created_at: string;
  company_id?: string;
}

// ── Report types ─────────────────────────────────────────────────────────────
export interface DailyReportEntry {
  employee_id: string;
  employee_name: string;
  date: string;
  net_hours: number;
  session_count: number;
  tasks: Array<{ task_id: string; task_title: string; net_hours: number }>;
}

export interface MonthlyReportEntry {
  employee_id: string;
  employee_name: string;
  month: number;
  year: number;
  net_hours: number;
  session_count: number;
  daily_breakdown: Array<{ date: string; net_hours: number }>;
}

export interface YearlyReportEntry {
  employee_id: string;
  employee_name: string;
  year: number;
  net_hours: number;
  session_count: number;
  monthly_breakdown: Array<{ month: number; net_hours: number }>;
}

export interface TeamReportEntry {
  employee_id: string;
  employee_name: string;
  net_hours: number;
  session_count: number;
}

export interface ProjectReportEntry {
  project_id: string;
  project_name: string;
  net_hours: number;
  session_count: number;
  employee_breakdown: Array<{ employee_name: string; net_hours: number }>;
}
