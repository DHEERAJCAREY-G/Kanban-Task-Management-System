import { asyncHandler } from '../utils/asyncHandler.js';
import { emitToWorkspace } from '../config/socket.js';
import * as taskService from '../services/task.service.js';

export const listWorkspaceTasks = asyncHandler(async (req, res) => {
  const tasks = await taskService.listWorkspaceTasks(req.params.workspaceId, req.user.id, {
    status: req.query.status,
    priority: req.query.priority,
    assigneeId: req.query.assigneeId,
    search: req.query.search,
  });
  res.status(200).json(tasks);
});

export const getTask = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user.id);
  res.status(200).json(task);
});

export const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.user.id, req.body);
  emitToWorkspace(task.workspaceId, 'task_created', task);
  res.status(201).json(task);
});

export const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.user.id, req.body);
  emitToWorkspace(task.workspaceId, 'task_updated', task);
  res.status(200).json(task);
});

export const deleteTask = asyncHandler(async (req, res) => {
  const deleted = await taskService.deleteTask(req.params.id, req.user.id);
  emitToWorkspace(deleted.workspaceId, 'task_deleted', {
    id: deleted.id,
    workspaceId: deleted.workspaceId,
  });
  res.status(200).json({ message: 'Task deleted', id: deleted.id });
});

export const listSubtasks = asyncHandler(async (req, res) => {
  const subtasks = await taskService.listSubtasks(req.params.id, req.user.id);
  res.status(200).json(subtasks);
});

export const createSubtask = asyncHandler(async (req, res) => {
  const result = await taskService.createSubtask(req.params.id, req.user.id, req.body);
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
  }
  res.status(201).json(result);
});

export const updateSubtask = asyncHandler(async (req, res) => {
  const result = await taskService.updateSubtask(
    req.params.id,
    req.params.subtaskId,
    req.user.id,
    req.body
  );
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
  }
  res.status(200).json(result);
});

export const deleteSubtask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteSubtask(req.params.id, req.params.subtaskId, req.user.id);
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
  }
  res.status(200).json(result);
});

export const listComments = asyncHandler(async (req, res) => {
  const comments = await taskService.listComments(req.params.id, req.user.id);
  res.status(200).json(comments);
});

export const createComment = asyncHandler(async (req, res) => {
  const result = await taskService.createComment(req.params.id, req.user.id, req.body);
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
    emitToWorkspace(result.task.workspaceId, 'comment_created', {
      taskId: result.task.id,
      workspaceId: result.task.workspaceId,
      comment: result.comment,
    });
  }
  res.status(201).json(result);
});

export const updateComment = asyncHandler(async (req, res) => {
  const result = await taskService.updateComment(
    req.params.id,
    req.params.commentId,
    req.user.id,
    req.body
  );
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
  }
  res.status(200).json(result);
});

export const deleteComment = asyncHandler(async (req, res) => {
  const result = await taskService.deleteComment(req.params.id, req.params.commentId, req.user.id);
  if (result.task?.workspaceId) {
    emitToWorkspace(result.task.workspaceId, 'task_updated', result.task);
  }
  res.status(200).json(result);
});
