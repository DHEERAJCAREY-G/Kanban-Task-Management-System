import ApiError from '../utils/ApiError.js';
import { getPrismaClient } from '../config/prisma.js';
import { requireWorkspaceMembership } from './workspace.service.js';

const TASK_INCLUDE = {
  assignee: { select: { id: true, name: true, email: true } },
  createdBy: { select: { id: true, name: true, email: true } },
  subtasks: { orderBy: { position: 'asc' } },
  comments: {
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'asc' },
  },
  activities: {
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  },
};

function formatDueDate(date) {
  if (!date) return null;
  if (date instanceof Date) return date.toISOString().slice(0, 10);
  return String(date).slice(0, 10);
}

function formatSubtask(subtask) {
  return {
    id: subtask.id,
    taskId: subtask.taskId,
    title: subtask.title,
    isCompleted: subtask.isCompleted,
    done: subtask.isCompleted,
    position: subtask.position,
    createdAt: subtask.createdAt,
    updatedAt: subtask.updatedAt,
  };
}

function formatComment(comment) {
  return {
    id: comment.id,
    taskId: comment.taskId,
    userId: comment.userId,
    authorId: comment.userId,
    content: comment.content,
    text: comment.content,
    user: comment.user || null,
    author: comment.user || null,
    createdAt: comment.createdAt,
    updatedAt: comment.updatedAt,
  };
}

function formatActivity(activity) {
  return {
    id: activity.id,
    workspaceId: activity.workspaceId,
    taskId: activity.taskId,
    userId: activity.userId,
    action: activity.action,
    details: activity.details,
    user: activity.user || null,
    actor: activity.user || null,
    createdAt: activity.createdAt,
  };
}

export function formatTask(task) {
  if (!task) return null;
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    position: task.position,
    order: task.position,
    dueDate: formatDueDate(task.dueDate),
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    workspaceId: task.workspaceId,
    assigneeId: task.assigneeId,
    assignee: task.assignee || null,
    createdById: task.createdById,
    createdBy: task.createdBy || null,
    subtasks: (task.subtasks || []).map(formatSubtask),
    comments: (task.comments || []).map(formatComment),
    activities: (task.activities || []).map(formatActivity),
    createdAt: task.createdAt instanceof Date ? task.createdAt.toISOString() : task.createdAt,
    updatedAt: task.updatedAt instanceof Date ? task.updatedAt.toISOString() : task.updatedAt,
  };
}

function parseDueDate(raw) {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new ApiError(400, 'Invalid dueDate value');
  }
  return parsed;
}

async function verifyAssigneeMember(tx, workspaceId, assigneeId) {
  if (!assigneeId) return;
  const member = await tx.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: assigneeId },
    },
    select: { id: true },
  });
  if (!member) {
    throw new ApiError(400, 'Assignee must be a member of the target workspace');
  }
}

async function getAuthorizedTask(prisma, taskId, userId) {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
  if (!task) {
    throw new ApiError(404, 'Task not found');
  }
  const ctx = await requireWorkspaceMembership(prisma, task.workspaceId, userId);
  return { task, membership: ctx.membership };
}

export async function listWorkspaceTasks(workspaceId, userId, filters = {}) {
  const prisma = getPrismaClient();
  await requireWorkspaceMembership(prisma, workspaceId, userId);

  const where = { workspaceId };
  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.assigneeId) where.assigneeId = filters.assigneeId;
  if (filters.search) {
    where.OR = [
      { title: { contains: filters.search, mode: 'insensitive' } },
      { description: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  const tasks = await prisma.task.findMany({
    where,
    include: TASK_INCLUDE,
    orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
  });

  return tasks.map(formatTask);
}

export async function getTaskById(taskId, userId) {
  const prisma = getPrismaClient();
  const { task } = await getAuthorizedTask(prisma, taskId, userId);
  return formatTask(task);
}

export async function createTask(userId, input) {
  const prisma = getPrismaClient();
  const workspaceId = String(input.workspaceId);
  await requireWorkspaceMembership(prisma, workspaceId, userId);

  const status = input.status || 'Pending';
  const dueDate = parseDueDate(input.dueDate);
  const requestedPos = input.order ?? input.position;

  const created = await prisma.$transaction(async (tx) => {
    await verifyAssigneeMember(tx, workspaceId, input.assigneeId);

    const siblings = await tx.task.findMany({
      where: { workspaceId, status },
      orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
      select: { id: true, position: true },
    });

    const targetIndex =
      requestedPos !== undefined
        ? Math.max(0, Math.min(requestedPos, siblings.length))
        : siblings.length;

    if (targetIndex < siblings.length) {
      for (let i = targetIndex; i < siblings.length; i += 1) {
        await tx.task.update({
          where: { id: siblings[i].id },
          data: { position: i + 1 },
        });
      }
    }

    const task = await tx.task.create({
      data: {
        title: input.title.trim(),
        description: (input.description ?? '').trim(),
        status,
        priority: input.priority || 'Medium',
        position: targetIndex,
        dueDate: dueDate ?? null,
        completedAt: status === 'Done' ? new Date() : null,
        workspaceId,
        assigneeId: input.assigneeId || null,
        createdById: userId,
      },
      include: TASK_INCLUDE,
    });

    await tx.activity.create({
      data: {
        action: 'task_created',
        details: `Created task "${task.title}" in ${status}`,
        workspaceId,
        taskId: task.id,
        userId,
      },
    });

    return task;
  });

  return formatTask(created);
}

export async function updateTask(taskId, userId, input) {
  const prisma = getPrismaClient();
  const { task: existing } = await getAuthorizedTask(prisma, taskId, userId);

  const targetStatus = input.status ?? existing.status;
  const requestedPos = input.order ?? input.position;
  const statusChanged = targetStatus !== existing.status;
  const positionChanged = requestedPos !== undefined && requestedPos !== existing.position;

  const updated = await prisma.$transaction(async (tx) => {
    if (input.assigneeId !== undefined) {
      await verifyAssigneeMember(tx, existing.workspaceId, input.assigneeId);
    }

    let nextPosition = existing.position;

    if (statusChanged || positionChanged) {
      const sourceSiblings = await tx.task.findMany({
        where: {
          workspaceId: existing.workspaceId,
          status: existing.status,
          id: { not: existing.id },
        },
        orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
        select: { id: true },
      });

      if (statusChanged) {
        for (let i = 0; i < sourceSiblings.length; i += 1) {
          await tx.task.update({
            where: { id: sourceSiblings[i].id },
            data: { position: i },
          });
        }

        const targetSiblings = await tx.task.findMany({
          where: {
            workspaceId: existing.workspaceId,
            status: targetStatus,
            id: { not: existing.id },
          },
          orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
          select: { id: true },
        });

        nextPosition =
          requestedPos !== undefined
            ? Math.max(0, Math.min(requestedPos, targetSiblings.length))
            : targetSiblings.length;

        const reorderedTarget = [...targetSiblings];
        reorderedTarget.splice(nextPosition, 0, { id: existing.id });

        for (let i = 0; i < reorderedTarget.length; i += 1) {
          if (reorderedTarget[i].id !== existing.id) {
            await tx.task.update({
              where: { id: reorderedTarget[i].id },
              data: { position: i },
            });
          }
        }
      } else {
        nextPosition = Math.max(0, Math.min(requestedPos, sourceSiblings.length));
        const reorderedSame = [...sourceSiblings];
        reorderedSame.splice(nextPosition, 0, { id: existing.id });

        for (let i = 0; i < reorderedSame.length; i += 1) {
          if (reorderedSame[i].id !== existing.id) {
            await tx.task.update({
              where: { id: reorderedSame[i].id },
              data: { position: i },
            });
          }
        }
      }
    }

    let completedAt = existing.completedAt;
    if (statusChanged) {
      completedAt = targetStatus === 'Done' ? new Date() : null;
    }

    const dueDate = input.dueDate !== undefined ? parseDueDate(input.dueDate) : undefined;

    const saved = await tx.task.update({
      where: { id: existing.id },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(input.description !== undefined ? { description: input.description.trim() } : {}),
        status: targetStatus,
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        position: nextPosition,
        ...(dueDate !== undefined ? { dueDate } : {}),
        ...(input.assigneeId !== undefined ? { assigneeId: input.assigneeId || null } : {}),
        completedAt,
      },
      include: TASK_INCLUDE,
    });

    await tx.activity.create({
      data: {
        action: statusChanged ? 'task_moved' : 'task_updated',
        details: statusChanged
          ? `Moved "${saved.title}" from ${existing.status} to ${targetStatus}`
          : `Updated task "${saved.title}"`,
        workspaceId: existing.workspaceId,
        taskId: existing.id,
        userId,
      },
    });

    return saved;
  });

  return formatTask(updated);
}

export async function deleteTask(taskId, userId) {
  const prisma = getPrismaClient();
  const { task: existing } = await getAuthorizedTask(prisma, taskId, userId);

  await prisma.$transaction(async (tx) => {
    await tx.activity.create({
      data: {
        action: 'task_deleted',
        details: `Deleted task "${existing.title}"`,
        workspaceId: existing.workspaceId,
        userId,
      },
    });

    await tx.task.delete({ where: { id: existing.id } });
  });

  return { id: existing.id, workspaceId: existing.workspaceId };
}

export async function listSubtasks(taskId, userId) {
  const prisma = getPrismaClient();
  const { task } = await getAuthorizedTask(prisma, taskId, userId);
  return task.subtasks.map(formatSubtask);
}

export async function createSubtask(taskId, userId, input) {
  const prisma = getPrismaClient();
  const { task: existing } = await getAuthorizedTask(prisma, taskId, userId);
  const completed = Boolean(input.isCompleted ?? input.done ?? false);

  return prisma.$transaction(async (tx) => {
    const count = await tx.subtask.count({ where: { taskId } });
    const subtask = await tx.subtask.create({
      data: {
        title: input.title.trim(),
        isCompleted: completed,
        position: count,
        taskId,
      },
    });

    await tx.activity.create({
      data: {
        action: 'subtask_added',
        details: `Added subtask "${subtask.title}"`,
        workspaceId: existing.workspaceId,
        taskId,
        userId,
      },
    });

    const refreshedTask = await tx.task.findUnique({
      where: { id: taskId },
      include: TASK_INCLUDE,
    });

    return { subtask: formatSubtask(subtask), task: formatTask(refreshedTask) };
  });
}

export async function updateSubtask(taskId, subtaskId, userId, input) {
  const prisma = getPrismaClient();
  const { task: existing } = await getAuthorizedTask(prisma, taskId, userId);

  const subtask = await prisma.subtask.findFirst({
    where: { id: subtaskId, taskId },
  });
  if (!subtask) {
    throw new ApiError(404, 'Subtask not found');
  }

  const nextCompleted =
    input.isCompleted !== undefined
      ? Boolean(input.isCompleted)
      : input.done !== undefined
        ? Boolean(input.done)
        : undefined;

  return prisma.$transaction(async (tx) => {
    const updatedSubtask = await tx.subtask.update({
      where: { id: subtaskId },
      data: {
        ...(input.title !== undefined ? { title: input.title.trim() } : {}),
        ...(nextCompleted !== undefined ? { isCompleted: nextCompleted } : {}),
      },
    });

    if (nextCompleted !== undefined) {
      await tx.activity.create({
        data: {
          action: nextCompleted ? 'subtask_completed' : 'subtask_reopened',
          details: `${nextCompleted ? 'Completed' : 'Reopened'} subtask "${updatedSubtask.title}"`,
          workspaceId: existing.workspaceId,
          taskId,
          userId,
        },
      });
    }

    const refreshedTask = await tx.task.findUnique({
      where: { id: taskId },
      include: TASK_INCLUDE,
    });

    return { subtask: formatSubtask(updatedSubtask), task: formatTask(refreshedTask) };
  });
}

export async function deleteSubtask(taskId, subtaskId, userId) {
  const prisma = getPrismaClient();
  await getAuthorizedTask(prisma, taskId, userId);

  const subtask = await prisma.subtask.findFirst({
    where: { id: subtaskId, taskId },
  });
  if (!subtask) {
    throw new ApiError(404, 'Subtask not found');
  }

  await prisma.subtask.delete({ where: { id: subtaskId } });
  const refreshedTask = await prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });

  return { message: 'Subtask deleted', task: formatTask(refreshedTask) };
}

export async function listComments(taskId, userId) {
  const prisma = getPrismaClient();
  const { task } = await getAuthorizedTask(prisma, taskId, userId);
  return task.comments.map(formatComment);
}

export async function createComment(taskId, userId, input) {
  const prisma = getPrismaClient();
  const { task: existing } = await getAuthorizedTask(prisma, taskId, userId);
  const bodyText = (input.content ?? input.text ?? '').trim();

  return prisma.$transaction(async (tx) => {
    const comment = await tx.comment.create({
      data: {
        content: bodyText,
        taskId,
        userId,
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    await tx.activity.create({
      data: {
        action: 'comment_added',
        details: `Commented on "${existing.title}"`,
        workspaceId: existing.workspaceId,
        taskId,
        userId,
      },
    });

    const refreshedTask = await tx.task.findUnique({
      where: { id: taskId },
      include: TASK_INCLUDE,
    });

    return { comment: formatComment(comment), task: formatTask(refreshedTask) };
  });
}

export async function updateComment(taskId, commentId, userId, input) {
  const prisma = getPrismaClient();
  await getAuthorizedTask(prisma, taskId, userId);

  const comment = await prisma.comment.findFirst({
    where: { id: commentId, taskId },
  });
  if (!comment) {
    throw new ApiError(404, 'Comment not found');
  }
  if (comment.userId !== userId) {
    throw new ApiError(403, 'You can only edit your own comments');
  }

  const bodyText = (input.content ?? input.text ?? '').trim();

  const updated = await prisma.comment.update({
    where: { id: commentId },
    data: { content: bodyText },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  const refreshedTask = await prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });

  return { comment: formatComment(updated), task: formatTask(refreshedTask) };
}

export async function deleteComment(taskId, commentId, userId) {
  const prisma = getPrismaClient();
  const { membership } = await getAuthorizedTask(prisma, taskId, userId);

  const comment = await prisma.comment.findFirst({
    where: { id: commentId, taskId },
  });
  if (!comment) {
    throw new ApiError(404, 'Comment not found');
  }
  if (comment.userId !== userId && membership.role !== 'Admin') {
    throw new ApiError(403, 'Only the comment author or a workspace Admin can delete this comment');
  }

  await prisma.comment.delete({ where: { id: commentId } });
  const refreshedTask = await prisma.task.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });

  return { message: 'Comment deleted', task: formatTask(refreshedTask) };
}
