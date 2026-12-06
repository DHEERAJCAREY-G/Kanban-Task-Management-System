import React, { useEffect, useId, useRef, useState } from 'react';
import { api } from '../api';
import { CloseIcon, TrashIcon } from './Icons';

const STATUSES = ['Pending', 'Processing', 'Done'];
const PRIORITIES = ['Low', 'Medium', 'High'];

function formatDateInput(value) {
  return value ? String(value).slice(0, 10) : '';
}

function formatTimestamp(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString();
}

function initials(nameOrEmail) {
  const raw = String(nameOrEmail || 'T').trim();
  return raw
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function TaskModal({
  open,
  task,
  currentUser,
  workspace,
  members,
  onClose,
  onTaskSaved,
  onNotify,
}) {
  const dialogRef = useRef(null);
  const titleId = useId();
  const fieldPrefix = useId();

  const [activeTab, setActiveTab] = useState('collaboration');
  const [form, setForm] = useState({
    id: task?.id || null,
    title: task?.title || '',
    description: task?.description || '',
    status: task?.status || 'Pending',
    priority: task?.priority || 'Medium',
    dueDate: formatDateInput(task?.dueDate),
    assigneeId: task?.assigneeId ?? task?.assignee?.id ?? '',
    subtasks: task?.subtasks || [],
    comments: task?.comments || [],
    activities: task?.activities || [],
  });
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [commentText, setCommentText] = useState('');
  const [titleError, setTitleError] = useState('');
  const [apiError, setApiError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setActiveTab('collaboration');
    setForm({
      id: task?.id || null,
      title: task?.title || '',
      description: task?.description || '',
      status: task?.status || 'Pending',
      priority: task?.priority || 'Medium',
      dueDate: formatDateInput(task?.dueDate),
      assigneeId: task?.assigneeId ?? task?.assignee?.id ?? '',
      subtasks: task?.subtasks || [],
      comments: task?.comments || [],
      activities: task?.activities || [],
    });
    setSubtaskTitle('');
    setCommentText('');
    setTitleError('');
    setApiError('');
  }, [task]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  if (!open) return null;

  const completedCount = form.subtasks.filter((s) => s.done).length;
  const subtaskPct = form.subtasks.length
    ? Math.round((completedCount / form.subtasks.length) * 100)
    : 0;

  async function handleAddSubtask() {
    const clean = subtaskTitle.trim();
    if (!clean) return;
    setApiError('');

    if (!form.id) {
      setForm((prev) => ({
        ...prev,
        subtasks: [...prev.subtasks, { title: clean, done: false }],
      }));
      setSubtaskTitle('');
      return;
    }

    setBusy(true);
    try {
      const res = await api.addSubtask(form.id, { title: clean });
      const updatedTask = res.task || {
        ...task,
        ...form,
        subtasks: [...form.subtasks, res.subtask || res],
      };
      setForm((prev) => ({
        ...prev,
        subtasks: updatedTask.subtasks || prev.subtasks,
        activities: updatedTask.activities || prev.activities,
      }));
      onTaskSaved(updatedTask);
      setSubtaskTitle('');
      onNotify?.('Subtask added', 'success');
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleSubtask(subtask, index, checked) {
    setApiError('');
    if (!form.id || !subtask.id) {
      setForm((prev) => ({
        ...prev,
        subtasks: prev.subtasks.map((s, idx) => (idx === index ? { ...s, done: checked } : s)),
      }));
      return;
    }

    setBusy(true);
    try {
      const res = await api.toggleSubtask(form.id, subtask.id, checked);
      const updatedTask = res.task || {
        ...task,
        ...form,
        subtasks: form.subtasks.map((s) => (s.id === subtask.id ? { ...s, done: checked } : s)),
      };
      setForm((prev) => ({
        ...prev,
        subtasks: updatedTask.subtasks || prev.subtasks,
        activities: updatedTask.activities || prev.activities,
      }));
      onTaskSaved(updatedTask);
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteSubtask(subtask, index) {
    if (!form.id || !subtask.id) {
      setForm((prev) => ({
        ...prev,
        subtasks: prev.subtasks.filter((_, idx) => idx !== index),
      }));
      return;
    }

    setBusy(true);
    try {
      const res = await api.deleteSubtask(form.id, subtask.id);
      if (res.task) {
        setForm((prev) => ({ ...prev, subtasks: res.task.subtasks || [] }));
        onTaskSaved(res.task);
      }
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleAddComment() {
    const clean = commentText.trim();
    if (!clean) return;
    setApiError('');

    if (!form.id) {
      setForm((prev) => ({
        ...prev,
        comments: [
          ...prev.comments,
          { text: clean, author: currentUser, createdAt: new Date().toISOString() },
        ],
      }));
      setCommentText('');
      return;
    }

    setBusy(true);
    try {
      const res = await api.addComment(form.id, { text: clean });
      const updatedTask = res.task || {
        ...task,
        ...form,
        comments: [...form.comments, res.comment || res],
      };
      setForm((prev) => ({
        ...prev,
        comments: updatedTask.comments || prev.comments,
        activities: updatedTask.activities || prev.activities,
      }));
      onTaskSaved(updatedTask);
      setCommentText('');
      onNotify?.('Comment posted', 'success');
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteComment(comment, index) {
    if (!form.id || !comment.id) {
      setForm((prev) => ({
        ...prev,
        comments: prev.comments.filter((_, idx) => idx !== index),
      }));
      return;
    }

    setBusy(true);
    try {
      const res = await api.deleteComment(form.id, comment.id);
      if (res.task) {
        setForm((prev) => ({ ...prev, comments: res.task.comments || [] }));
        onTaskSaved(res.task);
      }
    } catch (err) {
      setApiError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const cleanTitle = form.title.trim();
    if (!cleanTitle) {
      setTitleError('Task title is required.');
      return;
    }
    if (!workspace?.id) {
      setApiError('Please select a workspace first.');
      return;
    }

    setTitleError('');
    setApiError('');
    setBusy(true);

    try {
      let saved;
      if (form.id) {
        saved = await api.updateTask(form.id, {
          title: cleanTitle,
          description: form.description.trim(),
          status: form.status,
          priority: form.priority,
          dueDate: form.dueDate || null,
          assigneeId: form.assigneeId || null,
        });
        onNotify?.('Task updated', 'success');
      } else {
        saved = await api.createTask({
          workspaceId: workspace.id,
          title: cleanTitle,
          description: form.description.trim(),
          status: form.status,
          priority: form.priority,
          dueDate: form.dueDate || null,
          assigneeId: form.assigneeId || null,
        });
        for (const s of form.subtasks) {
          const res = await api.addSubtask(saved.id, { title: s.title, done: s.done });
          if (res.task) saved = res.task;
        }
        for (const c of form.comments) {
          const res = await api.addComment(saved.id, { text: c.text });
          if (res.task) saved = res.task;
        }
        onNotify?.('Task created', 'success');
      }
      onTaskSaved(saved);
      onClose();
    } catch (err) {
      setApiError(err.message);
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
      className="w-[min(42rem,calc(100%-1.5rem))]"
    >
      <div className="max-h-[90dvh] overflow-y-auto rounded-3xl border border-[#EDE4D6] bg-[#FFFDF9] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#F2EAE0] pb-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#E5DDF8] px-2.5 py-0.5 text-[11px] font-semibold text-[#3E2F6B]">
              {workspace?.name || 'Workspace'}
            </span>
            <h1 id={titleId} className="mt-1.5 text-xl font-bold text-[#29283A]">
              {form.id ? 'Task details' : 'Create new task'}
            </h1>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-[#6B6880] transition hover:bg-[#F5EFE6] hover:text-[#29283A]"
          >
            <CloseIcon />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
          <div>
            <label htmlFor={`${fieldPrefix}-title`} className="block text-sm font-semibold text-[#29283A]">
              Title <span className="text-[#D95D4E]">*</span>
            </label>
            <input
              id={`${fieldPrefix}-title`}
              name="title"
              type="text"
              autoFocus
              required
              value={form.title}
              aria-invalid={Boolean(titleError)}
              aria-describedby={titleError ? `${fieldPrefix}-title-err` : undefined}
              onBlur={() => {
                if (!form.title.trim()) setTitleError('Task title is required.');
              }}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                if (titleError && e.target.value.trim()) setTitleError('');
              }}
              placeholder="e.g., Design onboarding checklist"
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none focus:ring-2 focus:ring-[#C9B8F5]/50"
            />
            {titleError && (
              <p id={`${fieldPrefix}-title-err`} role="alert" className="mt-1 text-xs font-medium text-[#8A2B21]">
                {titleError}
              </p>
            )}
          </div>

          <div>
            <label htmlFor={`${fieldPrefix}-desc`} className="block text-sm font-semibold text-[#29283A]">
              Description
            </label>
            <textarea
              id={`${fieldPrefix}-desc`}
              name="description"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Add clear context, acceptance criteria, or notes…"
              className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none focus:ring-2 focus:ring-[#C9B8F5]/50"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${fieldPrefix}-status`} className="block text-sm font-semibold text-[#29283A]">
                Status
              </label>
              <select
                id={`${fieldPrefix}-status`}
                name="status"
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${fieldPrefix}-priority`} className="block text-sm font-semibold text-[#29283A]">
                Priority
              </label>
              <select
                id={`${fieldPrefix}-priority`}
                name="priority"
                value={form.priority}
                onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor={`${fieldPrefix}-due`} className="block text-sm font-semibold text-[#29283A]">
                Due date
              </label>
              <input
                id={`${fieldPrefix}-due`}
                name="dueDate"
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor={`${fieldPrefix}-assignee`} className="block text-sm font-semibold text-[#29283A]">
                Assignee
              </label>
              <select
                id={`${fieldPrefix}-assignee`}
                name="assigneeId"
                value={form.assigneeId}
                onChange={(e) => setForm((p) => ({ ...p, assigneeId: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-[#E6DCCD] bg-white px-3.5 py-2.5 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name || m.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2 border-b border-[#F2EAE0] pb-2">
            <button
              type="button"
              onClick={() => setActiveTab('collaboration')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'collaboration'
                  ? 'bg-[#E5DDF8] text-[#3E2F6B]'
                  : 'text-[#6B6880] hover:bg-[#FFF3EC]'
              }`}
            >
              Subtasks &amp; Comments ({form.subtasks.length + form.comments.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('activity')}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                activeTab === 'activity'
                  ? 'bg-[#E5DDF8] text-[#3E2F6B]'
                  : 'text-[#6B6880] hover:bg-[#FFF3EC]'
              }`}
            >
              Activity History ({form.activities.length})
            </button>
          </div>

          {activeTab === 'collaboration' ? (
            <div className="space-y-4">
              <section className="rounded-2xl border border-[#EDE4D6] bg-[#FFF9F0] p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#29283A]">Subtasks</h2>
                  {form.subtasks.length > 0 && (
                    <span className="rounded-full bg-[#E5DDF8] px-2.5 py-0.5 text-[11px] font-semibold text-[#3E2F6B] tabular-nums">
                      {completedCount}/{form.subtasks.length} done ({subtaskPct}%)
                    </span>
                  )}
                </div>
                {form.subtasks.length > 0 && (
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white border border-[#EDE4D6]">
                    <div
                      className="h-full rounded-full bg-[#8B73D8] transition-[width] duration-500 ease-out"
                      style={{ width: `${subtaskPct}%` }}
                    />
                  </div>
                )}

                <div className="mt-3 space-y-2">
                  {form.subtasks.length === 0 ? (
                    <p className="text-xs text-[#6B6880]">Break this task down into smaller steps.</p>
                  ) : (
                    form.subtasks.map((s, idx) => (
                      <div
                        key={s.id || idx}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#EDE4D6] bg-white px-3 py-2 transition hover:border-[#C9B8F5]"
                      >
                        <label className="flex flex-1 cursor-pointer items-center gap-2.5 text-sm text-[#29283A]">
                          <input
                            type="checkbox"
                            checked={Boolean(s.done)}
                            onChange={(e) => handleToggleSubtask(s, idx, e.target.checked)}
                            className="h-4 w-4 accent-[#6E56CF]"
                          />
                          <span className={`transition-all ${s.done ? 'line-through text-[#9A96AC]' : ''}`}>
                            {s.title}
                          </span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleDeleteSubtask(s, idx)}
                          aria-label={`Remove subtask ${s.title}`}
                          className="rounded-lg p-1 text-[#9A96AC] hover:bg-[#FFE4DF] hover:text-[#8A2B21]"
                        >
                          <TrashIcon />
                        </button>
                      </div>
                    ))
                  )}
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    aria-label="New subtask title"
                    placeholder="Add a subtask…"
                    value={subtaskTitle}
                    onChange={(e) => setSubtaskTitle(e.target.value)}
                    className="flex-1 rounded-xl border border-[#E6DCCD] bg-white px-3 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !subtaskTitle.trim()}
                    onClick={handleAddSubtask}
                    className="rounded-xl bg-[#29283A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#3F3D56] disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </section>

              <section className="rounded-2xl border border-[#EDE4D6] bg-[#FFF9F0] p-4">
                <h2 className="text-sm font-bold text-[#29283A]">Comments</h2>
                <div className="mt-3 max-h-48 space-y-2.5 overflow-y-auto">
                  {form.comments.length === 0 ? (
                    <p className="text-xs text-[#6B6880]">Start a discussion on this task.</p>
                  ) : (
                    form.comments.map((c, idx) => {
                      const authorName = c.author?.name || c.author?.email || 'Team member';
                      const canDelete =
                        !c.id || String(c.authorId || c.author?.id) === String(currentUser?.id);
                      return (
                        <div
                          key={c.id || idx}
                          className="rounded-xl border border-[#EDE4D6] bg-white p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFD5C2] text-[10px] font-bold text-[#8D3E25]">
                                {initials(authorName)}
                              </span>
                              <span className="truncate text-xs font-bold text-[#29283A]">
                                {authorName}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-[#6B6880]">
                                {formatTimestamp(c.createdAt)}
                              </span>
                              {canDelete && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteComment(c, idx)}
                                  aria-label="Delete comment"
                                  className="rounded p-1 text-[#9A96AC] hover:bg-[#FFE4DF] hover:text-[#8A2B21]"
                                >
                                  <TrashIcon />
                                </button>
                              )}
                            </div>
                          </div>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#29283A] break-words">
                            {c.text}
                          </p>
                        </div>
                      );
                    })
                  )}
                </div>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    aria-label="Write a comment"
                    placeholder="Write a comment…"
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    className="flex-1 rounded-xl border border-[#E6DCCD] bg-white px-3 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={busy || !commentText.trim()}
                    onClick={handleAddComment}
                    className="rounded-xl bg-[#29283A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#3F3D56] disabled:opacity-40"
                  >
                    Post
                  </button>
                </div>
              </section>
            </div>
          ) : (
            <section className="rounded-2xl border border-[#EDE4D6] bg-[#FFF9F0] p-4">
              <h2 className="text-sm font-bold text-[#29283A]">Activity History</h2>
              {form.activities.length === 0 ? (
                <p className="mt-3 text-xs text-[#6B6880]">
                  Activity history will appear here once the task is saved and updated.
                </p>
              ) : (
                <ol className="mt-3 max-h-56 space-y-2.5 overflow-y-auto">
                  {form.activities.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-start justify-between gap-3 rounded-xl border border-[#EDE4D6] bg-white px-3 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-[#29283A]">
                          {a.actor?.name || a.actor?.email || 'System'}
                        </span>{' '}
                        <span className="text-[#6B6880]">— {a.details}</span>
                      </div>
                      <span className="shrink-0 text-[11px] text-[#9A96AC]">
                        {formatTimestamp(a.createdAt)}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {apiError && (
            <div
              role="alert"
              className="rounded-xl border border-[#F5AFA3] bg-[#FFF0EE] px-3.5 py-2.5 text-sm font-medium text-[#8A2B21]"
            >
              {apiError}
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#F2EAE0] pt-4">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="rounded-xl border border-[#EDE4D6] bg-white px-4 py-2 text-sm font-semibold text-[#5A5770] transition hover:bg-[#FFF3EC] active:scale-[0.98]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#6E56CF] px-5 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.98] disabled:opacity-50"
            >
              {busy ? 'Saving…' : form.id ? 'Save changes' : 'Create task'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
