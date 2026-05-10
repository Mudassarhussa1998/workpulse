import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { useWebSocket } from '../../hooks/useWebSocket';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/tasks': 'Tasks',
  '/timer': 'Timer',
  '/work-commits': 'Work Commits',
  '/projects': 'Projects',
  '/departments': 'Departments',
  '/users': 'Users',
  '/analytics': 'Analytics',
  '/reports': 'Reports',
  '/notifications': 'Notifications',
  '/activity-logs': 'Activity Logs',
  '/admin-panel': 'Admin Panel',
  '/profile': 'My Profile',
};

export function DashboardLayout() {
  useWebSocket();
  const { pathname } = useLocation();
  const title = PAGE_TITLES[pathname] ?? 'WorkPulse';

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Header title={title} />
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
