import { useQuery } from '@tanstack/react-query';
import { Users, FolderOpen, CheckSquare, Clock } from 'lucide-react';
import { useAuthStore } from '../../stores/authStore';
import { usePermissions } from '../../hooks/usePermissions';
import { analyticsApi } from '../../api/analytics';
import { QUERY_KEYS } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="card p-5 flex items-center gap-4">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${color}`}>
        {icon}
      </div>
      <div>
        <p className="text-xs text-gray-500">{label}</p>
        <p className="text-xl font-semibold text-gray-900 mt-0.5">{value}</p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { user } = useAuthStore();
  const { isCeo, isSuperAdmin } = usePermissions();

  const { data: companyData, isLoading } = useQuery({
    queryKey: QUERY_KEYS.analytics.company,
    queryFn: async () => {
      const res = await analyticsApi.company();
      return res.data.data;
    },
    enabled: isCeo || isSuperAdmin,
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold text-gray-900">
          Welcome back, {user?.full_name?.split(' ')[0]}
        </h2>
        <p className="text-sm text-gray-500 mt-0.5">Here's what's happening today</p>
      </div>

      {isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {companyData && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Active Employees"
            value={companyData.total_active_employees}
            icon={<Users size={18} className="text-blue-600" />}
            color="bg-blue-50"
          />
          <StatCard
            label="Task Completion"
            value={`${companyData.overall_task_completion ?? 0}%`}
            icon={<CheckSquare size={18} className="text-green-600" />}
            color="bg-green-50"
          />
          <StatCard
            label="Hours This Month"
            value={companyData.total_hours_this_month ?? 0}
            icon={<Clock size={18} className="text-orange-600" />}
            color="bg-orange-50"
          />
          <StatCard
            label="Active Projects"
            value={companyData.projects_by_status?.active ?? 0}
            icon={<FolderOpen size={18} className="text-purple-600" />}
            color="bg-purple-50"
          />
        </div>
      )}

      {!isLoading && !companyData && (
        <div className="card p-8 text-center">
          <p className="text-sm text-gray-500">
            Welcome to WorkPulse. Use the sidebar to navigate.
          </p>
        </div>
      )}
    </div>
  );
}
