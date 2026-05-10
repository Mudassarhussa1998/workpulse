import { Navigate } from 'react-router-dom';
import { usePermissions } from '../../hooks/usePermissions';
import type { UserRole } from '../../types/auth';

interface RoleGuardProps {
  roles: UserRole[];
  children: React.ReactNode;
  fallback?: string;
}

export function RoleGuard({ roles, children, fallback = '/dashboard' }: RoleGuardProps) {
  const { hasRole } = usePermissions();
  if (!hasRole(...roles)) return <Navigate to={fallback} replace />;
  return <>{children}</>;
}
