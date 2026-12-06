import { getPrismaClient } from '../config/prisma.js';
import { computeWorkspaceAnalytics } from '../utils/analytics.js';
import { requireWorkspaceMembership } from './workspace.service.js';

export { computeWorkspaceAnalytics };

export async function getWorkspaceAnalytics(workspaceId, userId) {
  const prisma = getPrismaClient();
  await requireWorkspaceMembership(prisma, workspaceId, userId);

  const tasks = await prisma.task.findMany({
    where: { workspaceId },
    include: {
      assignee: { select: { id: true, name: true, email: true } },
    },
  });

  return computeWorkspaceAnalytics(tasks);
}
