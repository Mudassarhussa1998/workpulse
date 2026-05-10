import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, CheckSquare, Timer, GitCommit,
  FolderOpen, Building2, Users, BarChart2,
  Bell, ScrollText, ShieldCheck, Zap, FileText,
} from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import { useNotificationStore } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';

interface NavItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  roles?: string[];
}

const navItems: NavItem[] = [
  { label: 'Dashboard',    to: '/dashboard',    icon: <LayoutDashboard size={16} /> },
  { label: 'Tasks',        to: '/tasks',        icon: <CheckSquare size={16} /> },  // all roles
  { label: 'Timer',        to: '/timer',        icon: <Timer size={16} />,        roles: ['employee', 'team_lead', 'manager'] },
  { label: 'Work Commits', to: '/work-commits', icon: <GitCommit size={16} />,    roles: ['employee', 'team_lead', 'manager'] },
  { label: 'Projects',     to: '/projects',     icon: <FolderOpen size={16} />,   roles: ['team_lead', 'manager', 'ceo', 'super_admin'] },
  { label: 'Departments',  to: '/departments',  icon: <Building2 size={16} />,    roles: ['manager', 'ceo', 'super_admin'] },
  { label: 'Users',        to: '/users',        icon: <Users size={16} />,        roles: ['manager', 'ceo', 'super_admin'] },
  { label: 'Analytics',    to: '/analytics',    icon: <BarChart2 size={16} />,    roles: ['manager', 'ceo', 'super_admin'] },
  { label: 'Reports',      to: '/reports',      icon: <FileText size={16} />,     roles: ['manager', 'ceo', 'super_admin'] },
  { label: 'Notifications',to: '/notifications',icon: <Bell size={16} /> },
  { label: 'Activity Logs',to: '/activity-logs',icon: <ScrollText size={16} />,  roles: ['ceo', 'super_admin'] },
  { label: 'Admin Panel',  to: '/admin-panel',  icon: <ShieldCheck size={16} />, roles: ['super_admin'] },
];

export function Sidebar() {
  const { role } = usePermissions();
  const { unreadCount } = useNotificationStore();
  const { user } = useAuthStore();

  const visible = navItems.filter(
    (item) => !item.roles || (role && item.roles.includes(role))
  );

  return (
    <aside className="w-56 shrink-0 bg-sidebar flex flex-col h-screen sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/10">
        <div className="w-7 h-7 rounded-lg bg-primary-500 flex items-center justify-center">
          <Zap size={14} className="text-white" />
        </div>
        <span className="text-white font-semibold text-sm tracking-tight">WorkPulse</span>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
        {visible.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors relative ${
                isActive
                  ? 'bg-primary-500/15 text-primary-400'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/5'
              }`
            }
          >
            {item.icon}
            <span>{item.label}</span>
            {item.to === '/notifications' && unreadCount > 0 && (
              <span className="ml-auto bg-primary-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* User */}
      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-2.5 px-3 py-2">
          <div className="w-7 h-7 rounded-full bg-primary-500/30 flex items-center justify-center text-primary-400 text-xs font-semibold shrink-0">
            {user?.full_name?.charAt(0) ?? '?'}
          </div>
          <div className="min-w-0">
            <p className="text-white text-xs font-medium truncate">{user?.full_name}</p>
            <p className="text-white/40 text-[10px] capitalize">{user?.role?.replace('_', ' ')}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
