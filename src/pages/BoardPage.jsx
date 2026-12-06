import React, { useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';
import { api } from '../api';
import { pushToast, remove, setTasks, upsert } from '../store';
import TaskCard from '../components/TaskCard';
import ConfirmDialog from '../components/ConfirmDialog';
import { PlusIcon, SearchIcon } from '../components/Icons';

const COLUMNS = [
  {
    id: 'Pending',
    label: 'PENDING',
    surface: 'bg-[#FFF3EC] border-[#FFD5C2]',
    badge: 'bg-[#FFD5C2] text-[#8D3E25]',
    dot: 'bg-[#F59E7A]',
  },
  {
    id: 'Processing',
    label: 'PROCESSING',
    surface: 'bg-[#F5F1FE] border-[#DFD4FA]',
    badge: 'bg-[#E5DDF8] text-[#3E2F6B]',
    dot: 'bg-[#8B73D8]',
  },
  {
    id: 'Done',
    label: 'DONE',
    surface: 'bg-[#EFFAF3] border-[#C5E8D5]',
    badge: 'bg-[#C5E8D5] text-[#1F5B3F]',
    dot: 'bg-[#48A878]',
  },
];

const PRIORITY_RANK = { High: 0, Medium: 1, Low: 2 };

export default function BoardPage({
  myTasksOnly = false,
  onOpenNewTask,
  onEditTask,
  onOpenCreateWorkspace,
}) {
  const user = useSelector((s) => s.user);
  const activeWorkspaceId = useSelector((s) => s.activeWorkspaceId);
  const members = useSelector((s) => s.workspaceMembers);
  const tasks = useSelector((s) => s.tasks);
  const loadingTasks = useSelector((s) => s.loadingTasks);
  const dispatch = useDispatch();

  const [query, setQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [assigneeFilter, setAssigneeFilter] = useState('All');
  const [sortBy, setSortBy] = useState('order');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filteredTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter((t) => {
      if (myTasksOnly && String(t.assigneeId ?? t.assignee?.id ?? '') !== String(user?.id)) {
        return false;
      }
      if (priorityFilter !== 'All' && t.priority !== priorityFilter) {
        return false;
      }
      if (assigneeFilter === 'Unassigned' && (t.assigneeId || t.assignee?.id)) {
        return false;
      }
      if (
        assigneeFilter !== 'All' &&
        assigneeFilter !== 'Unassigned' &&
        String(t.assigneeId ?? t.assignee?.id ?? '') !== String(assigneeFilter)
      ) {
        return false;
      }
      if (q) {
        const hay = `${t.title || ''} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'dueDate') {
      return [...list].sort((a, b) =>
        String(a.dueDate || '9999-12-31').localeCompare(String(b.dueDate || '9999-12-31'))
      );
    }
    if (sortBy === 'priority') {
      return [...list].sort(
        (a, b) => (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9)
      );
    }
    return list;
  }, [tasks, myTasksOnly, user?.id, priorityFilter, assigneeFilter, query, sortBy]);

  async function handleDragEnd(result) {
    if (!result.destination) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId && source.index === destination.index) {
      return;
    }

    const dragged = tasks.find((t) => String(t.id) === draggableId);
    if (!dragged) return;

    const targetStatus = destination.droppableId;
    const targetCol = tasks.filter(
      (t) => t.status === targetStatus && String(t.id) !== draggableId
    );
    const filteredTargetCol = filteredTasks.filter(
      (t) => t.status === targetStatus && String(t.id) !== draggableId
    );
    let insertIndex = destination.index;
    if (filteredTargetCol.length !== targetCol.length) {
      const anchor = filteredTargetCol[destination.index];
      insertIndex = anchor
        ? Math.max(0, targetCol.findIndex((t) => String(t.id) === String(anchor.id)))
        : targetCol.length;
    }
    insertIndex = Math.max(0, Math.min(insertIndex, targetCol.length));
    targetCol.splice(insertIndex, 0, { ...dragged, status: targetStatus });

    const previous = tasks;
    const reindexed = targetCol.map((item, idx) => ({ ...item, order: idx, position: idx }));
    const others = tasks.filter(
      (t) => t.status !== targetStatus && String(t.id) !== draggableId
    );
    dispatch(setTasks([...others, ...reindexed]));

    try {
      const updated = await api.updateTask(dragged.id, {
        status: targetStatus,
        order: insertIndex,
      });
      if (updated) dispatch(upsert(updated));
      const refreshed = await api.tasks(activeWorkspaceId);
      dispatch(setTasks(refreshed));
    } catch (err) {
      dispatch(setTasks(previous));
      dispatch(pushToast({ type: 'error', message: err.message }));
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.remove(deleteTarget.id);
      dispatch(remove(deleteTarget.id));
      dispatch(pushToast({ type: 'success', message: 'Task deleted' }));
      setDeleteTarget(null);
    } catch (err) {
      dispatch(pushToast({ type: 'error', message: err.message }));
    } finally {
      setDeleting(false);
    }
  }

  if (!activeWorkspaceId) {
    return (
      <div className="tf-page-enter rounded-3xl border border-dashed border-[#D9CEBE] bg-white/80 p-10 text-center">
        <div className="tf-float mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFD5C2] text-2xl">
          📋
        </div>
        <h1 className="mt-4 text-lg font-bold text-[#29283A]">No workspace selected</h1>
        <p className="mt-1 text-sm text-[#6B6880]">
          Create or select a workspace to start organizing Kanban cards.
        </p>
        <button
          type="button"
          onClick={onOpenCreateWorkspace}
          className="mt-5 rounded-xl bg-[#6E56CF] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#5E47BE] active:scale-[0.98]"
        >
          + Create workspace
        </button>
      </div>
    );
  }

  return (
    <div className="tf-page-enter space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#29283A]">
            {myTasksOnly ? 'My Tasks' : 'Kanban Board'}
          </h1>
          <p className="text-sm text-[#6B6880]">
            {myTasksOnly
              ? 'Focused view of tasks assigned directly to you.'
              : 'Drag cards smoothly between Pending, Processing, and Done.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenNewTask('Pending')}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#6E56CF] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#5E47BE] active:scale-[0.98]"
        >
          <PlusIcon />
          New task
        </button>
      </div>

      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="tf-card grid grid-cols-1 gap-3 rounded-2xl p-3.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="relative">
            <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-[#6B6880]">
              <SearchIcon />
            </span>
            <input
              type="search"
              aria-label="Search tasks"
              placeholder="Search tasks…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] py-2 pl-9 pr-3 text-sm text-[#29283A] focus:border-[#8B73D8] focus:bg-white focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
          >
            <option value="All">All priorities</option>
            <option value="High">High priority</option>
            <option value="Medium">Medium priority</option>
            <option value="Low">Low priority</option>
          </select>

          {!myTasksOnly && (
            <select
              aria-label="Filter by assignee"
              value={assigneeFilter}
              onChange={(e) => setAssigneeFilter(e.target.value)}
              className="rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
            >
              <option value="All">All assignees</option>
              <option value="Unassigned">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name || m.email}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Sort tasks"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="rounded-xl border border-[#E6DCCD] bg-[#FFFDF9] px-3 py-2 text-sm text-[#29283A] focus:border-[#8B73D8] focus:outline-none"
          >
            <option value="order">Board order</option>
            <option value="dueDate">Due date</option>
            <option value="priority">Priority (High → Low)</option>
          </select>
        </form>
      </search>

      {loadingTasks ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {COLUMNS.map((c) => (
            <div
              key={c.id}
              className={`h-88 animate-pulse rounded-3xl border p-4 ${c.surface}`}
            />
          ))}
        </div>
      ) : (
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {COLUMNS.map((col) => {
              const colTasks = filteredTasks.filter((t) => t.status === col.id);
              return (
                <Droppable key={col.id} droppableId={col.id}>
                  {(provided, snapshot) => (
                    <section
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`flex min-h-96 flex-col rounded-3xl border p-4 transition-all duration-200 ${
                        col.surface
                      } ${snapshot.isDraggingOver ? 'ring-2 ring-[#C9B8F5] shadow-lg' : ''}`}
                    >
                      <div className="mb-3.5 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 rounded-full ${col.dot}`} aria-hidden="true" />
                          <h2 className="text-xs font-extrabold tracking-wider text-[#29283A]">
                            {col.label}
                          </h2>
                          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${col.badge}`}>
                            {colTasks.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenNewTask(col.id)}
                          aria-label={`Add task to ${col.label}`}
                          className="rounded-xl bg-white/80 p-1.5 text-[#5A5770] transition hover:bg-white hover:text-[#29283A] active:scale-95"
                        >
                          <PlusIcon />
                        </button>
                      </div>

                      <div className="flex flex-1 flex-col gap-3">
                        {colTasks.length === 0 ? (
                          <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#D8CFC1] bg-white/55 p-6 text-center">
                            <p className="text-xs font-semibold text-[#6B6880]">
                              No tasks in {col.label.toLowerCase()}
                            </p>
                            <button
                              type="button"
                              onClick={() => onOpenNewTask(col.id)}
                              className="mt-2 text-xs font-bold text-[#6E56CF] hover:underline"
                            >
                              + Add a task
                            </button>
                          </div>
                        ) : null}

                        {colTasks.map((task, index) => (
                          <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                            {(dragProvided, dragSnapshot) => (
                              <TaskCard
                                task={task}
                                isDragging={dragSnapshot.isDragging}
                                innerRef={dragProvided.innerRef}
                                dragProps={dragProvided.draggableProps}
                                dragHandleProps={dragProvided.dragHandleProps}
                                onEdit={onEditTask}
                                onDelete={setDeleteTarget}
                              />
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </div>
                    </section>
                  )}
                </Droppable>
              );
            })}
          </div>
        </DragDropContext>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this task?"
        description={`"${deleteTarget?.title || ''}" and its subtasks and comments will be permanently removed.`}
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
