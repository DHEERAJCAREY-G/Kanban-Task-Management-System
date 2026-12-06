import { z } from 'zod';

export const WORKSPACE_ROLES = ['Admin', 'Member'];

export const createWorkspaceSchema = z.object({
  name: z.string().trim().min(1, 'Workspace name is required').max(100),
  description: z.string().trim().max(500).optional().default(''),
});

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1, 'Workspace name cannot be empty').max(100).optional(),
    description: z.string().trim().max(500).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one workspace field is required',
  });

export const inviteMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email('Valid email is required'),
  role: z.enum(WORKSPACE_ROLES).default('Member'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(WORKSPACE_ROLES),
});
