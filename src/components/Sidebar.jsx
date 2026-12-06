import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  AnalyticsIcon,
  BoardIcon,
  CheckUserIcon,
  CloseIcon,
  DashboardIcon,
  LogoIcon,
  LogOutIcon,
  PlusIcon,
  SettingsIcon,
  UsersIcon,
} from './Icons';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: DashboardIcon },
  { to: '/my-tasks', label: 'My Tasks', Icon: CheckUserIcon },
  { to: '/tasks', label: 'Task Board', Icon: BoardIcon },
  { to: '/analytics', label: 'Analytics', Icon: AnalyticsIcon },
  { to: '/team', label: 'Team Members', Icon: UsersIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];

function initialsFor(user) {
  const raw = user?.name || user?.email || 'U';
  return raw
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function Sidebar({
  user,
  workspaces,
  activeWorkspaceId,
  membersCount,
  pendingInvitesCount,
  mobileOpen,
  onCloseMobile,
  onSelectWorkspace,
  onOpenCreateWorkspace,
  onLogout,
}) {
  const content = (
    <div className="flex h-full flex-col bg-[#FFFDF9] text-[#29283A] border-r border-[#EDE4D6]">
      <div className="flex items-center justify-between border-b border-[#F2EAE0] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#C9B8F5] to-[#FFD5C2] text-[#29283A] shadow-xs">
            <LogoIcon />
          </span>
          <div>
            <span className="block text-base font-extrabold tracking-tight text-[#29283A]">
              TaskFlow
            </span>
            <span className="block text-[10px] font-medium uppercase tracking-widest text-[#6B6880]">
              Workspace
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#6B6880] hover:bg-[#F5EFE6] lg:hidden"
        >
          <CloseIcon />
        </button>
      </div>

      <div className="border-b border-[#F2EAE0] px-4 py-4">
        <div className="flex items-center justify-between">
          <label
            htmlFor="workspace-switcher"
            className="text-[11px] font-bold uppercase tracking-wider text-[#6B6880]"
          >
            Active Space
          </label>
          <button
            type="button"
            onClick={onOpenCreateWorkspace}
            className="inline-flex items-center gap-1 rounded-lg bg-[#E5DDF8] px-2.5 py-1 text-xs font-semibold text-[#3E2F6B] transition hover:bg-[#D7CAF5] active:scale-[0.98]"
          >
            <PlusIcon className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        <select
          id="workspace-switcher"
          value={activeWorkspaceId || ''}
          onChange={(e) => onSelectWorkspace(e.target.value)}
          className="mt-2 w-full rounded-xl border border-[#E6DCCD] bg-[#FFF9F0] px-3 py-2 text-sm font-medium text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
        >
          {workspaces.length === 0 ? (
            <option value="">No workspaces yet</option>
          ) : (
            workspaces.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name}
              </option>
            ))
          )}
        </select>

        {activeWorkspaceId && (
          <div className="mt-2.5 flex items-center justify-between rounded-xl bg-[#FFF9F0] px-3 py-2 text-xs text-[#6B6880] border border-[#F2EAE0]">
            <span>Team size</span>
            <span className="rounded-full bg-[#C5E8D5] px-2 py-0.5 text-[11px] font-bold text-[#1F5B3F]">
              {membersCount} {membersCount === 1 ? 'member' : 'members'}
            </span>
          </div>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {NAV_ITEMS.map(({ to, label, Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onCloseMobile}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 ${
                isActive
                  ? 'bg-[#E5DDF8] text-[#3E2F6B] shadow-xs translate-x-0.5'
                  : 'text-[#5A5770] hover:bg-[#FFF3EC] hover:text-[#29283A]'
              }`
            }
          >
            <span className="flex items-center gap-3">
              <Icon />
              <span>{label}</span>
            </span>
            {to === '/team' && pendingInvitesCount > 0 && (
              <span className="rounded-full bg-[#FFD5C2] px-2 py-0.5 text-[11px] font-bold text-[#8D3E25]">
                {pendingInvitesCount}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="border-t border-[#F2EAE0] p-4">
        <div className="flex items-center gap-3 rounded-2xl bg-[#FFF9F0] p-2.5 border border-[#F2EAE0]">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F4CFE0] text-xs font-bold text-[#7A2E54]">
            {initialsFor(user)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#29283A]">{user?.name || 'User'}</p>
            <p className="truncate text-xs text-[#6B6880]">{user?.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-[#EDE4D6] bg-white px-3 py-2 text-xs font-semibold text-[#5A5770] transition hover:bg-[#FFE4DF] hover:border-[#F5AFA3] hover:text-[#8A2B21] active:scale-[0.98]"
        >
          <LogOutIcon />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-68 lg:shrink-0">
        <div className="sticky top-0 h-dvh">{content}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-[#29283A]/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <aside className="relative z-50 h-dvh w-72 max-w-[85%] shadow-2xl">{content}</aside>
        </div>
      )}
    </>
  );
}
