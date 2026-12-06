import { Router } from 'express';
import * as workspaceController from '../controllers/workspace.controller.js';
import * as taskController from '../controllers/task.controller.js';
import * as analyticsController from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  createWorkspaceSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
  updateWorkspaceSchema,
} from '../validators/workspace.validator.js';

const router = Router();

router.use(authenticate);

router.post('/', validate(createWorkspaceSchema), workspaceController.createWorkspace);
router.get('/', workspaceController.listWorkspaces);
router.get('/:id', workspaceController.getWorkspace);
router.put('/:id', validate(updateWorkspaceSchema), workspaceController.updateWorkspace);
router.patch('/:id', validate(updateWorkspaceSchema), workspaceController.updateWorkspace);
router.delete('/:id', workspaceController.deleteWorkspace);

router.get('/:id/members', workspaceController.listMembers);
router.post('/:id/members', validate(inviteMemberSchema), workspaceController.inviteMember);
router.post('/:id/invitations', validate(inviteMemberSchema), workspaceController.createInvitation);
router.patch(
  '/:id/members/:memberId',
  validate(updateMemberRoleSchema),
  workspaceController.updateMemberRole
);
router.delete('/:id/members/:memberId', workspaceController.removeMember);

router.get('/:workspaceId/tasks', taskController.listWorkspaceTasks);
router.get('/:id/analytics', analyticsController.getWorkspaceAnalytics);

export default router;
