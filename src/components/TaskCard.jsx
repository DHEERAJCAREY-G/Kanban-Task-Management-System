import React from 'react';
import { CalendarIcon, CommentIcon, EditIcon, SubtaskIcon, TrashIcon } from './Icons';

const PRIORITY_BADGE = {
  High: 'bg-[#FFE4DF] text-[#8A2B21] border border-[#F5AFA3]',
  Medium: 'bg-[#FEF7D6] text-[#72560A] border border-[#F8E7A1]',
  Low: 'bg-[#EAF5EE] text-[#255238] border border-[#B8D6C2]',
};

const AVATAR_TONES = [
  'bg-[#E5DDF8] text-[#43307A]',
  'bg-[#FFD5C2] text-[#8D3E25]',
  'bg-[#C5E8D5] text-[#1F5B3F]',
  'bg-[#F4CFE0] text-[#7A2E54]',
];

const todayUtc = () => new Date().toISOString().slice(0, 10);

function getInitials(nameOrEmail) {
  const str = String(nameOrEmail || '?').trim();
  const parts = str.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return str.slice(0, 2).toUpperCase();
}

function avatarTone(nameOrEmail) {
  let sum = 0;
  for (const ch of String(nameOrEmail || '')) sum += ch.charCodeAt(0);
  return AVATAR_TONES[sum % AVATAR_TONES.length];
}

export default function TaskCard({
  task,
  isDragging = false,
  onEdit,
  onDelete,
  dragProps,
  dragHandleProps,
  innerRef,
}) {
  const dueStr = task.dueDate ? String(task.dueDate).slice(0, 10) : '';
  const overdue = task.status !== 'Done' && dueStr && dueStr < todayUtc();
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const completedSubtasks = subtasks.filter((s) => s.done).length;
  const subtaskPct = subtasks.length ? Math.round((completedSubtasks / subtasks.length) * 100) : 0;
  const commentsCount = Array.isArray(task.comments) ? task.comments.length : 0;
  const assigneeLabel = task.assignee?.name || task.assignee?.email || '';

  return (
    <article
      ref={innerRef}
      {...dragProps}
      {...dragHandleProps}
      className={`group rounded-2xl border bg-white p-4 transition-all duration-200 ${
        isDragging
          ? 'scale-[1.02] border-[#C9B8F5] shadow-xl ring-2 ring-[#C9B8F5]/60'
          : 'border-[#EDE4D6] shadow-[0_2px_10px_-3px_rgba(41,40,58,0.06)] hover:-translate-y-0.5 hover:border-[#D9CEBE] hover:shadow-[0_10px_22px_-8px_rgba(41,40,58,0.12)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
            PRIORITY_BADGE[task.priority] || PRIORITY_BADGE.Medium
          }`}
        >
          {task.priority || 'Medium'}
        </span>
        <div className="flex items-center gap-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity duration-150">
          <button
            type="button"
            onClick={() => onEdit(task)}
            aria-label={`Edit ${task.title}`}
            className="rounded-lg p-1.5 text-[#6B6880] transition hover:bg-[#E5DDF8]/60 hover:text-[#29283A] active:scale-95"
          >
            <EditIcon />
          </button>
          <button
            type="button"
            onClick={() => onDelete(task)}
            aria-label={`Delete ${task.title}`}
            className="rounded-lg p-1.5 text-[#6B6880] transition hover:bg-[#FFE4DF] hover:text-[#8A2B21] active:scale-95"
          >
            <TrashIcon />
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onEdit(task)}
        className="mt-2.5 block w-full text-left focus-visible:outline-2 focus-visible:outline-[#4A3780] rounded-md"
      >
        <h4 className="text-sm font-bold leading-snug text-[#29283A] break-words group-hover:text-[#4A3780] transition-colors">
          {task.title}
        </h4>
      </button>

      {task.description ? (
        <p className="mt-1.5 text-xs leading-relaxed text-[#6B6880] line-clamp-2 break-words">
          {task.description}
        </p>
      ) : null}

      {subtasks.length > 0 && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-[11px] font-medium text-[#6B6880]">
            <span className="inline-flex items-center gap-1">
              <SubtaskIcon />
              Subtasks
            </span>
            <span className="tabular-nums">
              {completedSubtasks}/{subtasks.length}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F5EFE6]">
            <div
              className="h-full rounded-full bg-[#8B73D8] transition-[width] duration-500 ease-out"
              style={{ width: `${subtaskPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F4EDE2] pt-2.5 text-xs text-[#6B6880]">
        <div className="flex items-center gap-2">
          {dueStr && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                overdue
                  ? 'bg-[#FFE4DF] text-[#8A2B21] border border-[#F5AFA3]'
                  : 'bg-[#FFF9F0] text-[#6B6880] border border-[#EDE4D6]'
              }`}
            >
              <CalendarIcon />
              {dueStr}
              {overdue ? ' · Overdue' : ''}
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[11px] font-medium" title="Comments">
            <CommentIcon />
            {commentsCount}
          </span>
        </div>

        {assigneeLabel ? (
          <span
            title={assigneeLabel}
            className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold ${avatarTone(
              assigneeLabel
            )}`}
          >
            {getInitials(assigneeLabel)}
          </span>
        ) : (
          <span className="text-[11px] text-[#9A96AC]">Unassigned</span>
        )}
      </div>
    </article>
  );
}
