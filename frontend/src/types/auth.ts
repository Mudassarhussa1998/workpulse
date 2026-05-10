export type UserRole = 'super_admin' | 'ceo' | 'manager' | 'team_lead' | 'employee';

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  company_id: string | null;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}
