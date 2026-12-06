import React, { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api';
import { CloseIcon } from './Icons';

export function CreateWorkspaceModal({ open, onClose, onCreated, onNotify }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const inputId = useId();
  const descId = useId();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName('');
      setDescription('');
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const clean = name.trim();
    if (!clean) {
      setError('Workspace name is required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const ws = await api.createWorkspace({ name: clean, description: description.trim() });
      onCreated(ws);
      onNotify?.(`Workspace "${ws.name}" created`, 'success');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="w-[min(27rem,calc(100%-1.5rem))]"
    >
      <div className="rounded-3xl border border-[#EDE4D6] bg-[#FFFDF9] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F2EAE0] pb-3">
          <h1 id={titleId} className="text-lg font-bold text-[#29283A]">
            Create workspace
          </h1>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-[#6B6880] hover:bg-[#F5EFE6]"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label htmlFor={inputId} className="block text-sm font-semibold text-[#29283A]">
              Workspace name <span className="text-[#D95D4E]">*</span>
            </label>
            <input
              id={inputId}
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              placeholder="e.g., Design Sprint"
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={descId} className="block text-sm font-semibold text-[#29283A]">
              Description
            </label>
            <textarea
              id={descId}
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is this workspace focused on?"
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-[#F5AFA3] bg-[#FFF0EE] px-3 py-2 text-xs font-medium text-[#8A2B21]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-[#EDE4D6] bg-white px-4 py-2 text-sm font-semibold text-[#5A5770] hover:bg-[#FFF3EC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#6E56CF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E47BE] active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? 'Creating…' : 'Create space'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}

export function InviteMemberModal({ open, workspace, onClose, onInvited, onNotify }) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const emailId = useId();
  const roleId = useId();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Member');
  const [sendInviteOnly, setSendInviteOnly] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setEmail('');
      setRole('Member');
      setSendInviteOnly(false);
      setError('');
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!workspace?.id) {
      setError('Select a workspace first.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      if (sendInviteOnly) {
        await api.sendInvitation(workspace.id, { email: cleanEmail, role });
        onNotify?.(`Invitation sent to ${cleanEmail}`, 'success');
      } else {
        await api.inviteMember(workspace.id, { email: cleanEmail, role });
        onNotify?.(`Added or invited ${cleanEmail} as ${role}`, 'success');
      }
      onInvited?.();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
      className="w-[min(27rem,calc(100%-1.5rem))]"
    >
      <div className="rounded-3xl border border-[#EDE4D6] bg-[#FFFDF9] p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F2EAE0] pb-3">
          <div>
            <h1 id={titleId} className="text-lg font-bold text-[#29283A]">
              Invite teammate
            </h1>
            <p className="text-xs text-[#6B6880]">{workspace?.name}</p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-1.5 text-[#6B6880] hover:bg-[#F5EFE6]"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
          <div>
            <label htmlFor={emailId} className="block text-sm font-semibold text-[#29283A]">
              Email address <span className="text-[#D95D4E]">*</span>
            </label>
            <input
              id={emailId}
              type="email"
              autoFocus
              required
              spellCheck={false}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError('');
              }}
              placeholder="teammate@company.com"
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor={roleId} className="block text-sm font-semibold text-[#29283A]">
              Workspace role
            </label>
            <select
              id={roleId}
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
            >
              <option value="Member">Member — manage tasks &amp; collaborate</option>
              <option value="Admin">Admin — full workspace &amp; team control</option>
            </select>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#EDE4D6] bg-[#FFF9F0] px-3 py-2.5 text-xs font-medium text-[#29283A]">
            <input
              type="checkbox"
              checked={sendInviteOnly}
              onChange={(e) => setSendInviteOnly(e.target.checked)}
              className="h-4 w-4 accent-[#6E56CF]"
            />
            <span>Require explicit invitation acceptance before joining</span>
          </label>

          {error && (
            <p role="alert" className="rounded-xl border border-[#F5AFA3] bg-[#FFF0EE] px-3 py-2 text-xs font-medium text-[#8A2B21]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-[#EDE4D6] bg-white px-4 py-2 text-sm font-semibold text-[#5A5770] hover:bg-[#FFF3EC]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#6E56CF] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5E47BE] active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? 'Sending…' : 'Send invite'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
