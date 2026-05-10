import { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { queryClient } from './lib/queryClient';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { RoleGuard } from './components/auth/RoleGuard';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { Spinner } from './components/ui/Spinner';

// Auth pages
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));
const AcceptInvitePage = lazy(() => import('./pages/auth/AcceptInvitePage'));

// App pages
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const TasksPage = lazy(() => import('./pages/tasks/TasksPage'));
const TimerPage = lazy(() => import('./pages/timer/TimerPage'));
const WorkCommitsPage = lazy(() => import('./pages/work-commits/WorkCommitsPage'));
const ProjectsPage = lazy(() => import('./pages/projects/ProjectsPage'));
const DepartmentsPage = lazy(() => import('./pages/departments/DepartmentsPage'));
const UsersPage = lazy(() => import('./pages/users/UsersPage'));
const AnalyticsPage = lazy(() => import('./pages/analytics/AnalyticsPage'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage'));
const ActivityLogsPage = lazy(() => import('./pages/activity-logs/ActivityLogsPage'));
const AdminPanelPage = lazy(() => import('./pages/admin/AdminPanelPage'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage'));
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center h-full py-20">
      <Spinner />
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="/accept-invite" element={<AcceptInvitePage />} />

            {/* Protected routes */}
            <Route element={<ProtectedRoute />}>
              <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/tasks" element={<TasksPage />} />
                <Route
                  path="/timer"
                  element={
                    <RoleGuard roles={['employee', 'team_lead', 'manager', 'ceo', 'super_admin']}>
                      <TimerPage />
                    </RoleGuard>
                  }
                />
                <Route path="/work-commits" element={<WorkCommitsPage />} />
                <Route
                  path="/projects"
                  element={
                    <RoleGuard roles={['team_lead', 'manager', 'ceo', 'super_admin']}>
                      <ProjectsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/departments"
                  element={
                    <RoleGuard roles={['manager', 'ceo', 'super_admin']}>
                      <DepartmentsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/users"
                  element={
                    <RoleGuard roles={['manager', 'ceo', 'super_admin']}>
                      <UsersPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/analytics"
                  element={
                    <RoleGuard roles={['manager', 'ceo', 'super_admin']}>
                      <AnalyticsPage />
                    </RoleGuard>
                  }
                />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route
                  path="/reports"
                  element={
                    <RoleGuard roles={['manager', 'ceo', 'super_admin']}>
                      <ReportsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/activity-logs"
                  element={
                    <RoleGuard roles={['ceo', 'super_admin']}>
                      <ActivityLogsPage />
                    </RoleGuard>
                  }
                />
                <Route
                  path="/admin-panel"
                  element={
                    <RoleGuard roles={['super_admin']}>
                      <AdminPanelPage />
                    </RoleGuard>
                  }
                />
                <Route path="/profile" element={<ProfilePage />} />
              </Route>
            </Route>

            {/* Redirects */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>

      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            fontSize: '13px',
            borderRadius: '10px',
            boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
          },
        }}
      />
    </QueryClientProvider>
  );
}
