import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { api } from '../api';
import { pushToast, removeWorkspaceItem, updateWorkspaceItem } from '../store';
import ConfirmDialog from '../components/ConfirmDialog';

export default function SettingsPage({ onOpenCreateWorkspace }) {
  const workspaces = useSelector((s) => s.workspaces);
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const workspaceDetail = useSelector((s) => s.workspaceDetail);
  const dispatch = useDispatch();

  const activeWorkspace =
    workspaceDetail || workspaces.find((w) => String(w.id) === String(activeWorkspaceId));
  const isAdmin = String(activeWorkspace?.role || '').toLowerCase() === 'admin';

  const [name, setName] = useState(activeWorkspace?.name || '');
  const [description, setDescription] = useState(activeWorkspace?.description || '');
  const [busy, setBusy] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    setName(activeWorkspace?.name || '');
    setDescription(activeWorkspace?.description || '');
  }, [activeWorkspace?.id, activeWorkspace?.name, activeWorkspace?.description]);

  if (!activeWorkspaceId) {
    return (
      <div className="tf-page-enter rounded-3xl border border-dashed border-[#D9CEBE] bg-white/80 p-10 text-center">
        <h1 className="text-lg font-bold text-[#29283A]">Workspace Settings</h1>
        <p className="mt-1 text-sm text-[#6B6880]">Create or select a workspace to configure settings.</p>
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

  async function handleSave(e) {
    e.preventDefault();
    if (!name.trim()) {
      dispatch(pushToast({ type: 'error', message: 'Workspace name cannot be empty.' }));
      return;
    }
    setBusy(true);
    try {
      const updated = await api.updateWorkspace(activeWorkspaceId, {
        name: name.trim(),
        description: description.trim(),
      });
      dispatch(updateWorkspaceItem(updated));
      dispatch(pushToast({ type: 'success', message: 'Workspace settings saved' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteWorkspace() {
    setBusy(true);
    try {
      await api.deleteWorkspace(activeWorkspaceId);
      dispatch(removeWorkspaceItem(activeWorkspaceId));
      setDeleteConfirm(false);
      dispatch(pushToast({ type: 'success', message: 'Workspace deleted' }));
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tf-page-enter max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A]">Workspace Settings</h1>
        <p className="text-sm text-[#6B6880]">
          Configure details for <span className="font-semibold text-[#29283A]">{activeWorkspace?.name}</span>.
        </p>
      </div>

      <form onSubmit={handleSave} className="tf-card space-y-4 rounded-3xl p-6">
        <div>
          <label htmlFor="ws-settings-name" className="block text-sm font-semibold text-[#29283A]">
            Workspace name
          </label>
          <input
            id="ws-settings-name"
            type="text"
            disabled={!isAdmin || busy}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#29283A] disabled:opacity-60 focus:border-[#8B73D8] focus:bg-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="ws-settings-desc" className="block text-sm font-semibold text-[#29283A]">
            Description
          </label>
          <textarea
            id="ws-settings-desc"
            rows={3}
            disabled={!isAdmin || busy}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3.5 py-2.5 text-sm text-[#29283A] disabled:opacity-60 focus:border-[#8B73D8] focus:bg-white focus:outline-none"
          />
        </div>

        {isAdmin ? (
          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#6E56CF] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#5E47BE] active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? 'Saving…' : 'Save settings'}
            </button>
          </div>
        ) : (
          <p className="text-xs font-medium text-[#6B6880]">
            Only workspace Admins can edit workspace settings.
          </p>
        )}
      </form>

      {isAdmin && (
        <section className="rounded-3xl border border-[#F5AFA3] bg-[#FFF5F3] p-6">
          <h2 className="text-base font-bold text-[#8A2B21]">Danger Zone</h2>
          <p className="mt-1 text-xs text-[#8A2B21]/80">
            Deleting this workspace permanently removes all its tasks, subtasks, comments, and member links.
          </p>
          <button
            type="button"
            disabled={busy}
            onClick={() => setDeleteConfirm(true)}
            className="mt-4 rounded-xl bg-[#D95D4E] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#C24A3C] active:scale-[0.98]"
          >
            Delete workspace
          </button>
        </section>
      )}

      <ConfirmDialog
        open={deleteConfirm}
        title="Delete workspace permanently?"
        description={`This will permanently delete "${activeWorkspace?.name}" and all tasks inside it.`}
        confirmLabel="Delete workspace"
        busy={busy}
        onCancel={() => setDeleteConfirm(false)}
        onConfirm={handleDeleteWorkspace}
      />
    </div>
  );
}
