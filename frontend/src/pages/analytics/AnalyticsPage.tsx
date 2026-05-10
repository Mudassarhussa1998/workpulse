import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend,
} from 'recharts';
import { RefreshCw } from 'lucide-react';
import { analyticsApi } from '../../api/analytics';
import { QUERY_KEYS, queryClient } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { usePermissions } from '../../hooks/usePermissions';

const COLORS = ['#4fd1c5', '#6c63ff', '#f6ad55', '#fc8181', '#68d391'];

function ScoreCard({ score }: { score: number }) {
  const color =
    score >= 0.7 ? 'text-green-600 bg-green-50' :
    score >= 0.3 ? 'text-yellow-600 bg-yellow-50' :
    'text-red-600 bg-red-50';
  return (
    <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-semibold ${color}`}>
      Productivity Score: {(score * 100).toFixed(0)}%
    </div>
  );
}

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card p-4 text-center">
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-1">{label}</p>
    </div>
  );
}

export default function AnalyticsPage() {
  const { isCeo, isSuperAdmin, isManager } = usePermissions();
  const [empId, setEmpId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const companyQuery = useQuery({
    queryKey: QUERY_KEYS.analytics.company,
    queryFn: async () => (await analyticsApi.company()).data.data,
    enabled: isCeo || isSuperAdmin,
    staleTime: 1000 * 60 * 5,
  });

  const platformQuery = useQuery({
    queryKey: QUERY_KEYS.analytics.platform,
    queryFn: async () => (await analyticsApi.platform()).data.data,
    enabled: isSuperAdmin,
    staleTime: 1000 * 60 * 5,
  });

  const empQuery = useQuery({
    queryKey: [...QUERY_KEYS.analytics.employee(empId), startDate, endDate],
    queryFn: async () =>
      (await analyticsApi.employee(empId, { start_date: startDate || undefined, end_date: endDate || undefined })).data.data,
    enabled: !!empId && isManager,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <div className="space-y-6">
      {/* Platform Analytics — Super Admin */}
      {isSuperAdmin && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Platform Overview</h2>
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.platform })}
              className="btn-secondary text-xs"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          {platformQuery.isLoading ? <Spinner /> : platformQuery.data && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatBox label="Total Companies" value={platformQuery.data.total_companies} />
              <StatBox label="Active Users" value={platformQuery.data.total_active_users} />
              <StatBox label="Tasks (30d)" value={platformQuery.data.tasks_created_last_30_days} />
              <StatBox label="Hours (30d)" value={platformQuery.data.total_logged_hours_last_30_days} />
            </div>
          )}
        </section>
      )}

      {/* Company Analytics — CEO */}
      {(isCeo || isSuperAdmin) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-gray-900">Company Analytics</h2>
            <button
              onClick={() => queryClient.invalidateQueries({ queryKey: QUERY_KEYS.analytics.company })}
              className="btn-secondary text-xs"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>
          {companyQuery.isLoading ? <Spinner /> : companyQuery.data && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatBox label="Active Employees" value={companyQuery.data.total_active_employees} />
                <StatBox label="Task Completion" value={`${companyQuery.data.overall_task_completion ?? 0}%`} />
                <StatBox label="Hours This Month" value={companyQuery.data.total_hours_this_month ?? 0} />
                <StatBox label="Active Projects" value={companyQuery.data.projects_by_status?.active ?? 0} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Projects by status */}
                <div className="card p-4">
                  <p className="text-xs font-semibold text-gray-700 mb-3">Projects by Status</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={Object.entries(companyQuery.data.projects_by_status ?? {}).map(([name, value]) => ({ name, value }))}
                        cx="50%" cy="50%" outerRadius={70}
                        dataKey="value"
                      >
                        {Object.keys(companyQuery.data.projects_by_status ?? {}).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend iconSize={10} wrapperStyle={{ fontSize: '11px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Top employees */}
                <div className="card p-4">
                  <p className="text-xs font-semibold text-gray-700 mb-3">Top Employees by Hours</p>
                  <ResponsiveContainer width="100%" height={180}>
                    <BarChart
                      data={companyQuery.data.top_employees_by_hours ?? []}
                      layout="vertical"
                      margin={{ left: 0, right: 16 }}
                    >
                      <XAxis type="number" tick={{ fontSize: 10 }} />
                      <YAxis type="category" dataKey="employee_name" tick={{ fontSize: 10 }} width={80} />
                      <Tooltip />
                      <Bar dataKey="total_hours" fill="#4fd1c5" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Employee Analytics — Manager+ */}
      {isManager && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-gray-900">Employee Performance</h2>
          <div className="card p-4 space-y-4">
            <div className="flex flex-wrap gap-3">
              <div className="flex-1 min-w-[160px]">
                <label className="label">Employee ID</label>
                <input
                  value={empId}
                  onChange={(e) => setEmpId(e.target.value)}
                  className="input"
                  placeholder="Paste employee UUID"
                />
              </div>
              <div>
                <label className="label">Start Date</label>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
              </div>
              <div>
                <label className="label">End Date</label>
                <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
              </div>
            </div>

            {empQuery.isLoading && <Spinner />}
            {empQuery.data && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <StatBox label="Total Hours" value={empQuery.data.total_hours} />
                  <StatBox label="Tasks Completed" value={empQuery.data.tasks_completed} />
                  <StatBox label="Avg Progress" value={`${empQuery.data.avg_progress ?? 0}%`} />
                  <StatBox label="Blocked Tasks" value={empQuery.data.blocked_tasks} />
                </div>
                <ScoreCard score={empQuery.data.productivity_score} />
              </div>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
