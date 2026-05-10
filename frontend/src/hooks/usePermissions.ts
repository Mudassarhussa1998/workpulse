import { useAuthStore } from '../stores/authStore';
import type { UserRole } from '../types/auth';

const ROLE_HIERARCHY: Record<UserRole, number> = {
  super_admin: 5,
  ceo: 4,
  manager: 3,
  team_lead: 2,
  employee: 1,
};

export function usePermissions() {
  const { user } = useAuthStore();
  const role = user?.role;

  const hasRole = (...roles: UserRole[]): boolean => {
    if (!role) return false;
    return roles.includes(role);
  };

  const hasMinRole = (minRole: UserRole): boolean => {
    if (!role) return false;
    return ROLE_HIERARCHY[role] >= ROLE_HIERARCHY[minRole];
  };

  return {
    role,
    hasRole,
    hasMinRole,
    isSuperAdmin: role === 'super_admin',
    isCeo: role === 'ceo',
    isManager: hasMinRole('manager'),
    isTeamLead: hasMinRole('team_lead'),
    isEmployee: role === 'employee',
    canManageUsers: hasMinRole('manager'),
    canManageProjects: hasMinRole('manager'),
    canManageTasks: hasMinRole('team_lead'),
    canViewAnalytics: hasMinRole('manager'),
    canViewActivityLogs: hasRole('ceo', 'super_admin'),
  };
}
