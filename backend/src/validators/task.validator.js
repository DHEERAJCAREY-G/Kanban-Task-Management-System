import { z } from 'zod';

export const TASK_STATUSES = ['Pending', 'Processing', 'Done'];
export const TASK_PRIORITIES = ['Low', 'Medium', 'High'];

const idSchema = z.union([z.string().trim().min(1), z.number().int().positive()]);

const optionalDateSchema = z
  .union([z.string().trim(), z.null()])
  .optional()
  .refine(
    (val) => {
      if (val === undefined || val === null || val === '') return true;
      return /^\d{4}-\d{2}-\d{2}/.test(val) || !Number.isNaN(Date.parse(val));
    },
    { message: 'dueDate must be a valid date string (YYYY-MM-DD or ISO)' }
  );

export const createTaskSchema = z.object({
  workspaceId: idSchema,
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().max(5000).optional().default(''),
  status: z.enum(TASK_STATUSES).optional().default('Pending'),
  priority: z.enum(TASK_PRIORITIES).optional().default('Medium'),
  dueDate: optionalDateSchema,
  assigneeId: z.union([idSchema, z.null()]).optional(),
  order: z.number().int().min(0).optional(),
  position: z.number().int().min(0).optional(),
});

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1, 'Task title cannot be empty').max(200).optional(),
    description: z.string().max(5000).optional(),
    status: z.enum(TASK_STATUSES).optional(),
    priority: z.enum(TASK_PRIORITIES).optional(),
    dueDate: optionalDateSchema,
    assigneeId: z.union([idSchema, z.null()]).optional(),
    order: z.number().int().min(0).optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });

export const createSubtaskSchema = z.object({
  title: z.string().trim().min(1, 'Subtask title is required').max(200),
  done: z.boolean().optional(),
  isCompleted: z.boolean().optional(),
});

export const updateSubtaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    done: z.boolean().optional(),
    isCompleted: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one subtask field is required',
  });

export const createCommentSchema = z
  .object({
    text: z.string().trim().min(1, 'Comment text is required').max(2000).optional(),
    content: z.string().trim().min(1, 'Comment content is required').max(2000).optional(),
  })
  .refine((d) => Boolean(d.text || d.content), {
    message: 'Comment text is required',
  });

export const updateCommentSchema = z
  .object({
    text: z.string().trim().min(1, 'Comment text is required').max(2000).optional(),
    content: z.string().trim().min(1, 'Comment content is required').max(2000).optional(),
  })
  .refine((d) => Boolean(d.text || d.content), {
    message: 'Comment text is required',
  });
