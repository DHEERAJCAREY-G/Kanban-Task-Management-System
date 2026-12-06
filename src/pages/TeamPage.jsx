import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api';
import { pushToast } from '../store';
import ConfirmDialog from '../components/ConfirmDialog';
import { PlusIcon, TrashIcon, UsersIcon } from '../components/Icons';

export default function TeamPage({
  onOpenInviteMember,
  onOpenCreateWorkspace,
  onRefreshWorkspace,
  onRefreshInvitations,
}) {
  const user = useSelector((s) => s.user);
  const workspaces = useSelector((s) => s.workspaces);
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const members = useSelector((s) => s.workspaceMembers);
  const invitations = useSelector((s) => s.invitations);
  const workspaceDetail = useSelector((s) => s.workspaceDetail);
  const dispatch = useDispatch();

  const [busyId, setBusyId] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);

  const activeWorkspace = workspaces.find((w) => String(w.id) === String(activeWorkspaceId));
  const myRole = workspaceDetail?.role || activeWorkspace?.role || 'Member';
  const isAdmin = String(myRole).toLowerCase() === 'admin';

  async function handleAcceptInvite(inv) {
    setBusyId(inv.id);
    try {
      await api.acceptInvitation(inv.token || inv.id);
      dispatch(pushToast({ type: 'success', message: `Joined ${inv.workspace?.name}` }));
      await onRefreshInvitations?.();
      await onRefreshWorkspace?.();
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(member, nextRole) {
    if (!activeWorkspaceId) return;
    setBusyId(member.id);
    try {
      await api.updateMemberRole(activeWorkspaceId, member.id, nextRole);
      dispatch(pushToast({ type: 'success', message: `Updated ${member.name}'s role to ${nextRole}` }));
      await onRefreshWorkspace?.();
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemoveMember() {
    if (!removeTarget || !activeWorkspaceId) return;
    setBusyId(removeTarget.id);
    try {
      await api.removeMember(activeWorkspaceId, removeTarget.id);
      dispatch(pushToast({ type: 'success', message: `Removed ${removeTarget.name || removeTarget.email}` }));
      setRemoveTarget(null);
      await onRefreshWorkspace?.();
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="tf-page-enter space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A]">Team Members</h1>
          <p className="text-sm text-[#6B6880]">
            Manage workspace collaborators, Admin/Member roles, and pending invitations.
          </p>
        </div>
        {activeWorkspaceId && (
          <button
            type="button"
            onClick={onOpenInviteMember}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#6E56CF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.98]"
          >
            <PlusIcon />
            Invite teammate
          </button>
        )}
      </div>

      {invitations.length > 0 && (
        <section className="rounded-3xl border border-[#FFD5C2] bg-[#FFF3EC] p-5">
          <h2 className="text-sm font-bold text-[#8D3E25]">Your pending invitations</h2>
          <div className="mt-3 space-y-2.5">
            {invitations.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#FFD5C2] bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-bold text-[#29283A]">{inv.workspace?.name}</p>
                  <p className="text-xs text-[#6B6880]">
                    Invited by {inv.invitedBy?.name || inv.invitedBy?.email} · Role: {inv.role}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === inv.id}
                  onClick={() => handleAcceptInvite(inv)}
                  className="rounded-xl bg-[#C5E8D5] px-4 py-1.5 text-xs font-bold text-[#1F5B3F] transition hover:bg-[#B4E0C8]"
                >
                  {busyId === inv.id ? 'Joining…' : 'Accept invitation'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {!activeWorkspaceId ? (
        <div className="rounded-3xl border border-dashed border-[#D9CEBE] bg-white/80 p-10 text-center">
          <p className="text-sm text-[#6B6880]">Create or select a workspace to manage its members.</p>
          <button
            type="button"
            onClick={onOpenCreateWorkspace}
            className="mt-4 rounded-xl bg-[#6E56CF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E47BE]"
          >
            + Create workspace
          </button>
        </div>
      ) : (
        <section className="tf-card rounded-3xl">
          <div className="flex items-center justify-between border-b border-[#F2EAE0] px-5 py-4">
            <div className="flex items-center gap-2">
              <UsersIcon className="w-4 h-4 text-[#6E56CF]" />
              <h2 className="text-base font-bold text-[#29283A]">
                {activeWorkspace?.name} ({members.length})
              </h2>
            </div>
            <span className="rounded-full bg-[#E5DDF8] px-3 py-0.5 text-xs font-bold text-[#3E2F6B]">
              Your role: {myRole}
            </span>
          </div>

          <div className="divide-y divide-[#F4EDE2]">
            {members.map((m) => {
              const isSelf = String(m.id) === String(user?.id);
              return (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-[#29283A]">
                      {m.name || m.email} {isSelf ? <span className="text-xs text-[#6B6880]">(You)</span> : null}
                    </p>
                    <p className="truncate text-xs text-[#6B6880]">{m.email}</p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    {isAdmin ? (
                      <select
                        aria-label={`Role for ${m.name || m.email}`}
                        disabled={busyId === m.id}
                        value={m.role}
                        onChange={(e) => handleRoleChange(m, e.target.value)}
                        className="rounded-xl border border-[#E6DCCD] bg-[#FFF9F0] px-3 py-1.5 text-xs font-semibold text-[#29283A] focus:outline-none"
                      >
                        <option value="Member">Member</option>
                        <option value="Admin">Admin</option>
                      </select>
                    ) : (
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          String(m.role).toLowerCase() === 'admin'
                            ? 'bg-[#E5DDF8] text-[#3E2F6B]'
                            : 'bg-[#C5E8D5] text-[#1F5B3F]'
                        }`}
                      >
                        {m.role}
                      </span>
                    )}

                    {(isAdmin || isSelf) && (
                      <button
                        type="button"
                        disabled={busyId === m.id}
                        onClick={() => setRemoveTarget(m)}
                        aria-label={`Remove ${m.name || m.email}`}
                        className="rounded-xl p-2 text-[#6B6880] transition hover:bg-[#FFE4DF] hover:text-[#8A2B21]"
                      >
                        <TrashIcon />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={Boolean(removeTarget)}
        title="Remove workspace member?"
        description={`${removeTarget?.name || removeTarget?.email || 'This user'} will lose access to ${activeWorkspace?.name}.`}
        confirmLabel="Remove"
        busy={Boolean(busyId)}
        onCancel={() => setRemoveTarget(null)}
        onConfirm={handleRemoveMember}
      />
    </div>
  );
}
