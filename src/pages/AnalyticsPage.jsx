import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { api } from '../api';
import { setAnalytics, setLoadingAnalytics } from '../store';

const STATUS_COLORS = ['#FFD5C2', '#C9B8F5', '#C5E8D5'];
const PRIORITY_COLORS = {
  High: '#F5AFA3',
  Medium: '#F8E7A1',
  Low: '#B8D6C2',
};

const TOOLTIP_STYLE = {
  borderRadius: '14px',
  border: '1px solid #EDE4D6',
  backgroundColor: '#FFFDF9',
  color: '#29283A',
};

export default function AnalyticsPage({ onOpenCreateWorkspace }) {
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const analytics = useSelector((s) => s.analytics);
  const loading = useSelector((s) => s.loadingAnalytics);
  const tasksCount = useSelector((s) => s.tasks.length);
  const dispatch = useDispatch();
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeWorkspaceId) return;
    let active = true;
    dispatch(setLoadingAnalytics(true));
    setError('');

    api
      .analytics(activeWorkspaceId)
      .then((data) => {
        if (active) dispatch(setAnalytics(data));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) dispatch(setLoadingAnalytics(false));
      });

    return () => {
      active = false;
    };
  }, [activeWorkspaceId, tasksCount, dispatch]);

  if (!activeWorkspaceId) {
    return (
      <div className="tf-page-enter rounded-3xl border border-dashed border-[#D9CEBE] bg-white/80 p-10 text-center">
        <h1 className="text-lg font-bold text-[#29283A]">No workspace selected</h1>
        <p className="mt-1 text-sm text-[#6B6880]">Select or create a workspace to view analytics.</p>
        <button
          type="button"
          onClick={onOpenCreateWorkspace}
          className="mt-4 rounded-xl bg-[#6E56CF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E47BE]"
        >
          + Create workspace
        </button>
      </div>
    );
  }

  if (loading && !analytics) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-52 animate-pulse rounded-xl bg-[#EFE6D8]" />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-[#EDE4D6] bg-white" />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-3xl border border-[#EDE4D6] bg-white" />
          <div className="h-72 animate-pulse rounded-3xl border border-[#EDE4D6] bg-white" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="tf-page-enter space-y-4">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A]">Analytics</h1>
        <div role="alert" className="rounded-2xl border border-[#F5AFA3] bg-[#FFF0EE] p-5 text-sm font-medium text-[#8A2B21]">
          {error}
        </div>
      </div>
    );
  }

  const totalTasks = analytics?.totalTasks ?? 0;
  const pendingTasks = analytics?.pendingTasks ?? 0;
  const processingTasks = analytics?.processingTasks ?? 0;
  const completedTasks = analytics?.completedTasks ?? 0;
  const completionPercentage = analytics?.completionPercentage ?? 0;
  const overdueTasks = analytics?.overdueTasks ?? 0;
  const overdueItems = analytics?.overdueTaskItems || [];
  const completedOverTime = analytics?.tasksCompletedOverTime || [];
  const byAssignee = analytics?.taskDistributionByAssignee || [];
  const priorityDistribution = analytics?.priorityDistribution || [
    { name: 'High', count: 0 },
    { name: 'Medium', count: 0 },
    { name: 'Low', count: 0 },
  ];

  const statusDistribution = [
    { name: 'Pending', value: pendingTasks },
    { name: 'Processing', value: processingTasks },
    { name: 'Done', value: completedTasks },
  ];

  return (
    <div className="tf-page-enter space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A]">
          Workspace Analytics
        </h1>
        <p className="text-sm text-[#6B6880]">
          Live PostgreSQL metrics for completion trends, priority mix, workload, and overdue items.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        {[
          { label: 'Total tasks', value: totalTasks, bg: 'bg-[#E5DDF8]/65 border-[#C9B8F5]', tone: 'text-[#3E2F6B]' },
          { label: 'Pending', value: pendingTasks, bg: 'bg-[#FFD5C2]/65 border-[#F5AFA3]', tone: 'text-[#8D3E25]' },
          { label: 'Processing', value: processingTasks, bg: 'bg-[#F0EBFC] border-[#C9B8F5]', tone: 'text-[#4A3780]' },
          { label: 'Completed', value: completedTasks, bg: 'bg-[#C5E8D5]/70 border-[#B8D6C2]', tone: 'text-[#1F5B3F]' },
          { label: 'Productivity', value: `${completionPercentage}%`, bg: 'bg-[#F4CFE0]/65 border-[#EBB5CE]', tone: 'text-[#7A2E54]' },
          { label: 'Overdue', value: overdueTasks, bg: 'bg-[#FFE4DF] border-[#F5AFA3]', tone: 'text-[#8A2B21]' },
        ].map((item) => (
          <div key={item.label} className={`rounded-2xl border p-4 ${item.bg}`}>
            <p className="text-xs font-semibold text-[#5A5770]">{item.label}</p>
            <p className={`mt-2 text-2xl font-extrabold tabular-nums ${item.tone}`}>{item.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="tf-card rounded-3xl p-5">
          <h2 className="text-base font-bold text-[#29283A]">Task completion trend</h2>
          <p className="text-xs text-[#6B6880]">Completed tasks grouped by UTC date</p>
          <div className="mt-4 h-64">
            {completedOverTime.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-2xl bg-[#FFF9F0] text-sm text-[#6B6880]">
                Complete tasks to see the trend over time.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={completedOverTime}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6D8" />
                  <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                  <Line
                    name="Completed"
                    type="monotone"
                    dataKey="count"
                    stroke="#6E56CF"
                    strokeWidth={3}
                    dot={{ fill: '#C9B8F5', stroke: '#6E56CF', strokeWidth: 2, r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="tf-card rounded-3xl p-5">
          <h2 className="text-base font-bold text-[#29283A]">Task status distribution</h2>
          <p className="text-xs text-[#6B6880]">Share of Pending, Processing, and Done tasks</p>
          <div className="mt-4 h-64">
            {totalTasks === 0 ? (
              <div className="flex h-full items-center justify-center rounded-2xl bg-[#FFF9F0] text-sm text-[#6B6880]">
                No tasks in this workspace yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={86}
                    paddingAngle={3}
                    label
                  >
                    {statusDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={STATUS_COLORS[idx]} stroke="#29283A1A" />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="tf-card rounded-3xl p-5">
          <h2 className="text-base font-bold text-[#29283A]">Priority distribution</h2>
          <p className="text-xs text-[#6B6880]">High (Coral), Medium (Butter), and Low (Sage)</p>
          <div className="mt-4 h-64">
            {totalTasks === 0 ? (
              <div className="flex h-full items-center justify-center rounded-2xl bg-[#FFF9F0] text-sm text-[#6B6880]">
                No priority data yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityDistribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6D8" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar name="Tasks" dataKey="count" radius={[10, 10, 0, 0]}>
                    {priorityDistribution.map((entry) => (
                      <Cell key={entry.name} fill={PRIORITY_COLORS[entry.name] || '#C9B8F5'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        <section className="tf-card rounded-3xl p-5">
          <h2 className="text-base font-bold text-[#29283A]">Assignee workload</h2>
          <p className="text-xs text-[#6B6880]">Task distribution across workspace members</p>
          <div className="mt-4 h-64">
            {byAssignee.length === 0 ? (
              <div className="flex h-full items-center justify-center rounded-2xl bg-[#FFF9F0] text-sm text-[#6B6880]">
                No assignee workload data available.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byAssignee}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EFE6D8" />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B6880' }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Legend />
                  <Bar name="Assigned tasks" dataKey="count" fill="#C9B8F5" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>
      </div>

      <section className="tf-card rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-[#29283A]">Overdue tasks</h2>
            <p className="text-xs text-[#6B6880]">Tasks past UTC due date excluding Done</p>
          </div>
          <span className="rounded-full bg-[#FFE4DF] px-3 py-1 text-xs font-bold text-[#8A2B21]">
            {overdueTasks} overdue
          </span>
        </div>

        {overdueItems.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-[#EFFAF3] p-4 text-center text-xs font-semibold text-[#1F5B3F]">
            Zero overdue tasks right now.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {overdueItems.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#F5AFA3] bg-[#FFF5F3] px-4 py-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-bold text-[#29283A]">{item.title}</p>
                  <p className="text-[#8A2B21]">{item.status} · {item.priority}</p>
                </div>
                <span className="shrink-0 font-bold text-[#8A2B21] tabular-nums">
                  {String(item.dueDate).slice(0, 10)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
