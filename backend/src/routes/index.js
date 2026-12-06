import { Router } from 'express';
import authRoutes from './auth.routes.js';
import workspaceRoutes from './workspace.routes.js';
import taskRoutes from './task.routes.js';
import * as workspaceController from '../controllers/workspace.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { checkDatabaseHealth } from '../config/prisma.js';

const router = Router();

router.get('/health', async (_req, res) => {
  const health = await checkDatabaseHealth();
  const timestamp = new Date().toISOString();

  if (!health.connected) {
    return res.status(503).json({
      status: 'error',
      database: health.database,
      reason: health.reason,
      timestamp,
    });
  }

  return res.status(200).json({
    status: 'ok',
    database: health.database,
    timestamp,
  });
});

router.use('/auth', authRoutes);
router.use('/workspaces', workspaceRoutes);
router.use('/tasks', taskRoutes);

router.get('/invitations', authenticate, workspaceController.listInvitations);
router.post('/invitations/:token/accept', authenticate, workspaceController.acceptInvitation);

export default router;
