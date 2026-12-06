import React from 'react';
import { Link } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { setActiveWorkspaceId } from '../store';
import { CalendarIcon } from '../components/Icons';

const todayUtc = () => new Date().toISOString().slice(0, 10);

export default function DashboardPage({ onOpenCreateWorkspace, onOpenNewTask, onEditTask }) {
  const user = useSelector((s) => s.user);
  const workspaces = useSelector((s) => s.workspaces);
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const workspaceDetail = useSelector((s) => s.workspaceDetail);
  const tasks = useSelector((s) => s.tasks);
  const loadingTasks = useSelector((s) => s.loadingTasks);
  const dispatch = useDispatch();

  const activeWorkspace = workspaces.find((w) => String(w.id) === String(activeWorkspaceId));
  const total = tasks.length;
  const pending = tasks.filter((t) => t.status === 'Pending').length;
  const processing = tasks.filter((t) => t.status === 'Processing').length;
  const completed = tasks.filter((t) => t.status === 'Done').length;
  const completion = total ? Math.round((completed / total) * 100) : 0;

  const myTasks = tasks.filter(
    (t) => String(t.assigneeId ?? t.assignee?.id ?? '') === String(user?.id) && t.status !== 'Done'
  );

  const overviewData = [
    { name: 'Pending', count: pending, color: '#FFD5C2' },
    { name: 'Processing', count: processing, color: '#C9B8F5' },
    { name: 'Done', count: completed, color: '#C5E8D5' },
  ];

  const today = todayUtc();
  const overdueCount = tasks.filter((t) => t.status !== 'Done' && t.dueDate && String(t.dueDate).slice(0, 10) < today).length;

  const upcomingDeadlines = [...tasks]
    .filter((t) => t.status !== 'Done' && t.dueDate)
    .sort((a, b) => String(a.dueDate).localeCompare(String(b.dueDate)))
    .slice(0, 5);

  const activities = workspaceDetail?.activities || [];

  if (!activeWorkspaceId) {
    return (
      <div className="tf-page-enter rounded-3xl border border-dashed border-[#D9CEBE] bg-white/80 p-10 text-center">
        <div className="tf-float mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E5DDF8] text-2xl">
          ✨
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-[#29283A]">
          Welcome, {user?.name || user?.email}
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#6B6880]">
          Create your first pastel workspace to organize boards, invite teammates, and track live analytics.
        </p>
        <button
          type="button"
          onClick={onOpenCreateWorkspace}
          className="mt-6 rounded-xl bg-[#6E56CF] px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.98]"
        >
          + Create workspace
        </button>
      </div>
    );
  }

  return (
    <div className="tf-page-enter space-y-6">
      <section className="rounded-3xl border border-[#EDE4D6] bg-gradient-to-r from-[#E5DDF8]/60 via-[#FFF3EC]/70 to-[#C5E8D5]/55 p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/90 px-3 py-0.5 text-xs font-bold text-[#3E2F6B] border border-[#E5DDF8]">
                {activeWorkspace?.name || 'Workspace'}
              </span>
              {workspaces.length > 1 && (
                <select
                  aria-label="Quick workspace selector"
                  value={activeWorkspaceId}
                  onChange={(e) => dispatch(setActiveWorkspaceId(e.target.value))}
                  className="rounded-full border border-[#E6DCCD] bg-white/90 px-3 py-0.5 text-xs font-semibold text-[#29283A] focus:outline-none"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>
                      Switch: {w.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A] sm:text-3xl">
              Good to see you, {user?.name || user?.email}
            </h1>
            <p className="text-sm text-[#5A5770]">
              {overdueCount > 0
                ? `${overdueCount} overdue ${overdueCount === 1 ? 'task needs' : 'tasks need'} attention today.`
                : 'Everything in this workspace is on track.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/tasks"
              className="rounded-xl border border-[#E6DCCD] bg-white px-4 py-2 text-sm font-semibold text-[#29283A] transition hover:bg-[#FFF9F0] active:scale-[0.98]"
            >
              Open board
            </Link>
            <button
              type="button"
              onClick={() => onOpenNewTask('Pending')}
              className="rounded-xl bg-[#6E56CF] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.98]"
            >
              + New task
            </button>
          </div>
        </div>

        <div className="mt-5">
          <div className="flex items-center justify-between text-xs font-semibold text-[#4E4B63]">
            <span>Workspace completion progress</span>
            <span className="tabular-nums">{completion}% ({completed}/{total})</span>
          </div>
          <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/80">
            <div
              className="h-full rounded-full bg-[#6E56CF] transition-[width] duration-700 ease-out"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
      </section>

      {loadingTasks ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl border border-[#EDE4D6] bg-white p-4" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Total tasks', value: total, bg: 'bg-[#E5DDF8]/65 border-[#C9B8F5]', ink: 'text-[#3E2F6B]' },
            { label: 'Pending', value: pending, bg: 'bg-[#FFD5C2]/65 border-[#F5AFA3]', ink: 'text-[#8D3E25]' },
            { label: 'Processing', value: processing, bg: 'bg-[#F0EBFC] border-[#C9B8F5]', ink: 'text-[#4A3780]' },
            { label: 'Completed', value: completed, bg: 'bg-[#C5E8D5]/70 border-[#B8D6C2]', ink: 'text-[#1F5B3F]' },
            { label: 'Completion', value: `${completion}%`, bg: 'bg-[#F4CFE0]/65 border-[#EBB5CE]', ink: 'text-[#7A2E54]' },
          ].map((stat) => (
            <div
              key={stat.label}
              className={`rounded-2xl border p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${stat.bg}`}
            >
              <p className="text-xs font-semibold text-[#5A5770]">{stat.label}</p>
              <p className={`mt-2 text-3xl font-extrabold tabular-nums ${stat.ink}`}>{stat.value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="tf-card rounded-3xl p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#29283A]">Analytics preview</h2>
              <p className="text-xs text-[#6B6880]">Task balance across workflow columns</p>
            </div>
            <Link to="/analytics" className="text-xs font-bold text-[#6E56CF] hover:underline">
              Full analytics →
            </Link>
          </div>
          <div className="mt-4 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overviewData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#EFE6D8" />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6B6880' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#6B6880' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '14px',
                    border: '1px solid #EDE4D6',
                    backgroundColor: '#FFFDF9',
                  }}
                />
                <Bar dataKey="count" radius={[10, 10, 0, 0]}>
                  {overviewData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="tf-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#29283A]">Upcoming deadlines</h2>
            <span className="rounded-full bg-[#FEF7D6] px-2.5 py-0.5 text-xs font-bold text-[#72560A]">
              {upcomingDeadlines.length}
            </span>
          </div>
          <div className="mt-4 space-y-2.5">
            {upcomingDeadlines.length === 0 ? (
              <p className="rounded-2xl bg-[#FFF9F0] p-4 text-center text-xs text-[#6B6880]">
                No upcoming deadlines scheduled.
              </p>
            ) : (
              upcomingDeadlines.map((t) => {
                const dueStr = String(t.dueDate).slice(0, 10);
                const overdue = dueStr < today;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onEditTask(t)}
                    className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F2EAE0] bg-[#FFFDF9] px-3.5 py-2.5 text-left transition hover:border-[#C9B8F5] hover:bg-[#F8F5FE]"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#29283A]">{t.title}</p>
                      <p className="text-xs text-[#6B6880]">{t.status}</p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                        overdue
                          ? 'bg-[#FFE4DF] text-[#8A2B21]'
                          : 'bg-[#E5DDF8] text-[#3E2F6B]'
                      }`}
                    >
                      <CalendarIcon />
                      {dueStr}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="tf-card rounded-3xl p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#29283A]">Assigned to me</h2>
            <Link to="/my-tasks" className="text-xs font-bold text-[#6E56CF] hover:underline">
              View all →
            </Link>
          </div>
          <div className="mt-3 space-y-2">
            {myTasks.length === 0 ? (
              <p className="rounded-2xl bg-[#FFF9F0] p-4 text-center text-xs text-[#6B6880]">
                You have no open tasks assigned in this workspace.
              </p>
            ) : (
              myTasks.slice(0, 5).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onEditTask(t)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#F2EAE0] bg-[#FFFDF9] px-3.5 py-2.5 text-left transition hover:border-[#C9B8F5]"
                >
                  <span className="truncate text-sm font-semibold text-[#29283A]">{t.title}</span>
                  <span className="rounded-full bg-[#E5DDF8] px-2.5 py-0.5 text-[11px] font-semibold text-[#3E2F6B]">
                    {t.status}
                  </span>
                </button>
              ))
            )}
          </div>
        </section>

        <section className="tf-card rounded-3xl p-5">
          <h2 className="text-base font-bold text-[#29283A]">Recent activity timeline</h2>
          <div className="mt-3 space-y-2.5">
            {activities.length === 0 ? (
              <p className="rounded-2xl bg-[#FFF9F0] p-4 text-center text-xs text-[#6B6880]">
                Workspace activity will appear here as tasks and comments update.
              </p>
            ) : (
              activities.slice(0, 6).map((act) => (
                <div
                  key={act.id}
                  className="flex items-start justify-between gap-3 rounded-2xl border border-[#F2EAE0] bg-[#FFFDF9] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-[#29283A]">
                      {act.actor?.name || act.actor?.email || 'Member'}
                    </span>{' '}
                    <span className="text-[#6B6880]">{act.details}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-[#9A96AC]">
                    {act.createdAt ? new Date(act.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
