import { Router } from 'express';
import * as taskController from '../controllers/task.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createTaskSchema,
  updateTaskSchema,
  createSubtaskSchema,
  updateSubtaskSchema,
  createCommentSchema,
  updateCommentSchema,
} from '../validators/task.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(createTaskSchema), taskController.createTask);
router.get('/:id', taskController.getTask);
router.put('/:id', validate(updateTaskSchema), taskController.updateTask);
router.patch('/:id', validate(updateTaskSchema), taskController.updateTask);
router.delete('/:id', taskController.deleteTask);

router.get('/:id/subtasks', taskController.listSubtasks);
router.post('/:id/subtasks', validate(createSubtaskSchema), taskController.createSubtask);
router.put('/:id/subtasks/:subtaskId', validate(updateSubtaskSchema), taskController.updateSubtask);
router.patch('/:id/subtasks/:subtaskId', validate(updateSubtaskSchema), taskController.updateSubtask);
router.delete('/:id/subtasks/:subtaskId', taskController.deleteSubtask);

router.get('/:id/comments', taskController.listComments);
router.post('/:id/comments', validate(createCommentSchema), taskController.createComment);
router.put('/:id/comments/:commentId', validate(updateCommentSchema), taskController.updateComment);
router.patch('/:id/comments/:commentId', validate(updateCommentSchema), taskController.updateComment);
router.delete('/:id/comments/:commentId', taskController.deleteComment);

export default router;
