import type { UserRole } from './auth';

export type UserAccountStatus = 'active' | 'pending' | 'inactive' | 'removed';

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  company_id: string | null;
  department_id: string | null;
  department_name?: string;
  phone?: string;
  phone_number?: string;
  profile_picture?: string;
  employment_start_date?: string;
  is_active: boolean;
  account_status?: UserAccountStatus;
  date_joined: string;
  invite_sent_at?: string;
}

export interface UserSearchResult {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department_name?: string;
  is_active: boolean;
  account_status?: UserAccountStatus;
}

export interface UserSuggestions {
  in_project: UserSearchResult[];
  not_in_project: UserSearchResult[];
}

export interface CompanyPeople {
  ceo: User[];
  manager: User[];
  team_lead: User[];
  employee: User[];
  pending: User[];
  removed: User[];
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  company_id: string;
  manager_id?: string;
  manager_name?: string;
  member_count: number;
  is_active: boolean;
  created_at: string;
}

export interface Company {
  id: string;
  name: string;
  is_active: boolean;
  employee_count: number;
  created_at: string;
  owner_email?: string;
}
