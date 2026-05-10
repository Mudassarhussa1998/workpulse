import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import { RefreshCw, Download } from 'lucide-react';
import { reportsApi } from '../../api/reports';
import { QUERY_KEYS, queryClient } from '../../lib/queryClient';
import { Spinner } from '../../components/ui/Spinner';
import { departmentsApi } from '../../api/departments';
import { projectsApi } from '../../api/projects';

type ReportTab = 'daily' | 'monthly' | 'yearly' | 'team' | 'project';

const TABS: { key: ReportTab; label: string }[] = [
  { key: 'daily',   label: 'Daily' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly',  label: 'Yearly' },
  { key: 'team',    label: 'Team' },
  { key: 'project', label: 'Project' },
];

function StatBox({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card p-4 text-center">
      <p className="text-xl font-bold text-gray-900">{value}</p>
      <p className="text-xs text-gray-500 mt-0.5">{label}</p>
    </div>
  );
}

export default function ReportsPage() {
  const [tab, setTab] = useState<ReportTab>('daily');

  // Shared filters
  const [employeeId, setEmployeeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [year, setYear] = useState(new Date().getFullYear());
  const [deptId, setDeptId] = useState('');
  const [projectId, setProjectId] = useState('');

  const { data: depts } = useQuery({
    queryKey: QUERY_KEYS.departments,
    queryFn: async () => (await departmentsApi.list({ page_size: 100 })).data.data ?? [],
  });

  const { data: projects } = useQuery({
    queryKey: QUERY_KEYS.projects,
    queryFn: async () => (await projectsApi.list({ page_size: 100 })).data.data ?? [],
  });

  // ── Daily ──────────────────────────────────────────────────────────────
  const dailyQuery = useQuery({
    queryKey: [...QUERY_KEYS.reports.daily, employeeId, startDate, endDate],
    queryFn: async () =>
      (await reportsApi.daily({
        employee_id: employeeId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      })).data.data ?? [],
    enabled: tab === 'daily',
    staleTime: 1000 * 60 * 5,
  });

  // ── Monthly ────────────────────────────────────────────────────────────
  const monthlyQuery = useQuery({
    queryKey: [...QUERY_KEYS.reports.monthly, employeeId, year],
    queryFn: async () =>
      (await reportsApi.monthly({ employee_id: employeeId || undefined, year })).data.data ?? [],
    enabled: tab === 'monthly',
    staleTime: 1000 * 60 * 5,
  });

  // ── Yearly ─────────────────────────────────────────────────────────────
  const yearlyQuery = useQuery({
    queryKey: [...QUERY_KEYS.reports.yearly, employeeId],
    queryFn: async () =>
      (await reportsApi.yearly({ employee_id: employeeId || undefined })).data.data ?? [],
    enabled: tab === 'yearly',
    staleTime: 1000 * 60 * 5,
  });

  // ── Team ───────────────────────────────────────────────────────────────
  const teamQuery = useQuery({
    queryKey: [...QUERY_KEYS.reports.team, startDate, endDate, deptId],
    queryFn: async () =>
      (await reportsApi.team({
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        department_id: deptId || undefined,
      })).data.data ?? [],
    enabled: tab === 'team',
    staleTime: 1000 * 60 * 5,
  });

  // ── Project ────────────────────────────────────────────────────────────
  const projectQuery = useQuery({
    queryKey: [...QUERY_KEYS.reports.project, projectId, startDate, endDate],
    queryFn: async () =>
      (await reportsApi.project({
        project_id: projectId || undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
      })).data.data ?? [],
    enabled: tab === 'project',
    staleTime: 1000 * 60 * 5,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.reports[tab] });
  };

  const isLoading =
    (tab === 'daily'   && dailyQuery.isLoading)   ||
    (tab === 'monthly' && monthlyQuery.isLoading) ||
    (tab === 'yearly'  && yearlyQuery.isLoading)  ||
    (tab === 'team'    && teamQuery.isLoading)     ||
    (tab === 'project' && projectQuery.isLoading);

  return (
    <div className="space-y-4">
      {/* Tab bar */}
      <div className="flex items-center gap-1 bg-gray-100 rounded-xl p-1 w-fit">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`px-4 py-1.5 rounded-lg text-xs font-medium transition-all ${
              tab === t.key
                ? 'bg-white text-gray-900 shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-end">
        {(tab === 'daily' || tab === 'monthly' || tab === 'yearly') && (
          <div>
            <label className="label">Employee ID</label>
            <input
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              className="input w-52"
              placeholder="Paste UUID (leave blank for all)"
            />
          </div>
        )}

        {(tab === 'daily' || tab === 'team' || tab === 'project') && (
          <>
            <div>
              <label className="label">Start Date</label>
              <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">End Date</label>
              <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input" />
            </div>
          </>
        )}

        {tab === 'monthly' && (
          <div>
            <label className="label">Year</label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="input w-24"
              min={2020}
              max={2099}
            />
          </div>
        )}

        {tab === 'team' && (
          <div>
            <label className="label">Department</label>
            <select value={deptId} onChange={(e) => setDeptId(e.target.value)} className="input w-44">
              <option value="">All departments</option>
              {depts?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
        )}

        {tab === 'project' && (
          <div>
            <label className="label">Project</label>
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} className="input w-44">
              <option value="">All projects</option>
              {projects?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}

        <button onClick={invalidate} className="btn-secondary">
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Report content */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Spinner /></div>
      ) : (
        <>
          {/* ── Daily ─────────────────────────────────────────────────── */}
          {tab === 'daily' && (
            <div className="space-y-4">
              {(dailyQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">No data for selected range</p>
              ) : (
                (dailyQuery.data ?? []).map((entry) => (
                  <div key={`${entry.employee_id}-${entry.date}`} className="card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-900">{entry.employee_name}</p>
                        <p className="text-xs text-gray-400">{entry.date}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-primary-600">{entry.net_hours.toFixed(2)}h</p>
                        <p className="text-xs text-gray-400">{entry.session_count} session(s)</p>
                      </div>
                    </div>
                    {entry.tasks.length > 0 && (
                      <div className="space-y-1">
                        {entry.tasks.map((t) => (
                          <div key={t.task_id} className="flex justify-between text-xs text-gray-500">
                            <span className="truncate max-w-xs">{t.task_title}</span>
                            <span className="font-medium text-gray-700 shrink-0 ml-2">{t.net_hours.toFixed(2)}h</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* ── Monthly ───────────────────────────────────────────────── */}
          {tab === 'monthly' && (
            <div className="space-y-4">
              {(monthlyQuery.data ?? []).map((entry) => (
                <div key={`${entry.employee_id}-${entry.month}`} className="card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{entry.employee_name}</p>
                      <p className="text-xs text-gray-400">
                        {new Date(entry.year, entry.month - 1).toLocaleString('default', { month: 'long', year: 'numeric' })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-primary-600">{entry.net_hours.toFixed(2)}h</p>
                      <p className="text-xs text-gray-400">{entry.session_count} sessions</p>
                    </div>
                  </div>
                  {entry.daily_breakdown?.length > 0 && (
                    <ResponsiveContainer width="100%" height={120}>
                      <BarChart data={entry.daily_breakdown} margin={{ left: -20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis dataKey="date" tick={{ fontSize: 9 }} tickFormatter={(v) => v.slice(5)} />
                        <YAxis tick={{ fontSize: 9 }} />
                        <Tooltip formatter={(v) => [`${Number(v).toFixed(2)}h`, 'Net hours']} />
                        <Bar dataKey="net_hours" fill="#4fd1c5" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── Yearly ────────────────────────────────────────────────── */}
          {tab === 'yearly' && (
            <div className="space-y-4">
              {(yearlyQuery.data ?? []).map((entry) => (
                <div key={`${entry.employee_id}-${entry.year}`} className="card p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{entry.employee_name}</p>
                      <p className="text-xs text-gray-400">{entry.year}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-primary-600">{entry.net_hours.toFixed(2)}h</p>
                      <p className="text-xs text-gray-400">{entry.session_count} sessions</p>
                    </div>
                  </div>
                  {entry.monthly_breakdown?.length > 0 && (
                    <ResponsiveContainer width="100%" height={120}>
                      <BarChart data={entry.monthly_breakdown} margin={{ left: -20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                        <XAxis
                          dataKey="month"
                          tick={{ fontSize: 9 }}
                          tickFormatter={(v) => new Date(2000, v - 1).toLocaleString('default', { month: 'short' })}
                        />
                        <YAxis tick={{ fontSize: 9 }} />
                        <Tooltip formatter={(v) => [`${Number(v).toFixed(2)}h`, 'Net hours']} />
                        <Bar dataKey="net_hours" fill="#6c63ff" radius={[3, 3, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* ── Team ──────────────────────────────────────────────────── */}
          {tab === 'team' && (
            <div className="card overflow-hidden">
              {(teamQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">No data</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-4 border-b border-gray-100">
                    <StatBox
                      label="Total Net Hours"
                      value={`${(teamQuery.data ?? []).reduce((s, e) => s + e.net_hours, 0).toFixed(1)}h`}
                    />
                    <StatBox label="Team Members" value={(teamQuery.data ?? []).length} />
                    <StatBox
                      label="Total Sessions"
                      value={(teamQuery.data ?? []).reduce((s, e) => s + e.session_count, 0)}
                    />
                    <StatBox
                      label="Avg Hours/Person"
                      value={`${((teamQuery.data ?? []).reduce((s, e) => s + e.net_hours, 0) / Math.max((teamQuery.data ?? []).length, 1)).toFixed(1)}h`}
                    />
                  </div>
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        {['Employee', 'Net Hours', 'Sessions'].map((h) => (
                          <th key={h} className="table-th">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {(teamQuery.data ?? [])
                        .sort((a, b) => b.net_hours - a.net_hours)
                        .map((e) => (
                          <tr key={e.employee_id} className="hover:bg-gray-50">
                            <td className="table-td font-medium text-gray-900">{e.employee_name}</td>
                            <td className="table-td">
                              <div className="flex items-center gap-2">
                                <div className="w-24 h-1.5 bg-gray-100 rounded-full">
                                  <div
                                    className="h-1.5 bg-primary-400 rounded-full"
                                    style={{
                                      width: `${Math.min(100, (e.net_hours / Math.max(...(teamQuery.data ?? []).map((x) => x.net_hours))) * 100)}%`,
                                    }}
                                  />
                                </div>
                                <span className="font-semibold text-primary-600">{e.net_hours.toFixed(2)}h</span>
                              </div>
                            </td>
                            <td className="table-td text-gray-500">{e.session_count}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </>
              )}
            </div>
          )}

          {/* ── Project ───────────────────────────────────────────────── */}
          {tab === 'project' && (
            <div className="space-y-4">
              {(projectQuery.data ?? []).length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">No data</p>
              ) : (
                (projectQuery.data ?? []).map((entry) => (
                  <div key={entry.project_id} className="card p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold text-gray-900">{entry.project_name}</p>
                      <div className="text-right">
                        <p className="text-lg font-bold text-primary-600">{entry.net_hours.toFixed(2)}h</p>
                        <p className="text-xs text-gray-400">{entry.session_count} sessions</p>
                      </div>
                    </div>
                    {entry.employee_breakdown?.length > 0 && (
                      <div className="space-y-1.5">
                        {entry.employee_breakdown
                          .sort((a, b) => b.net_hours - a.net_hours)
                          .map((e) => (
                            <div key={e.employee_name} className="flex items-center gap-2 text-xs">
                              <span className="w-28 text-gray-600 truncate">{e.employee_name}</span>
                              <div className="flex-1 h-1.5 bg-gray-100 rounded-full">
                                <div
                                  className="h-1.5 bg-primary-400 rounded-full"
                                  style={{
                                    width: `${Math.min(100, (e.net_hours / entry.net_hours) * 100)}%`,
                                  }}
                                />
                              </div>
                              <span className="font-medium text-gray-700 w-12 text-right">
                                {e.net_hours.toFixed(2)}h
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}

      {/* Export hint */}
      <div className="flex items-center gap-2 text-xs text-gray-400">
        <Download size={12} />
        <span>Use browser print (Ctrl+P) to export any report as PDF</span>
      </div>
    </div>
  );
}
