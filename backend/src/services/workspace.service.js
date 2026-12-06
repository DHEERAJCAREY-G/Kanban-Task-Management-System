import ApiError from '../utils/ApiError.js';
import { getPrismaClient } from '../config/prisma.js';

export async function requireWorkspaceMembership(prisma, workspaceId, userId) {
  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    select: { id: true, name: true, description: true, ownerId: true, createdAt: true, updatedAt: true },
  });
  if (!workspace) {
    throw new ApiError(404, 'Workspace not found');
  }

  const membership = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId },
    },
  });
  if (!membership) {
    throw new ApiError(403, 'You are not a member of this workspace');
  }

  return { workspace, membership };
}

export async function requireWorkspaceAdmin(prisma, workspaceId, userId) {
  const ctx = await requireWorkspaceMembership(prisma, workspaceId, userId);
  if (ctx.membership.role !== 'Admin') {
    throw new ApiError(403, 'Workspace Admin permission is required for this action');
  }
  return ctx;
}

function formatMembers(members = []) {
  return members.map((m) => ({
    id: m.user.id,
    memberId: m.id,
    name: m.user.name,
    email: m.user.email,
    role: m.role,
    joinedAt: m.joinedAt,
  }));
}

function formatActivities(activities = []) {
  return activities.map((a) => ({
    id: a.id,
    workspaceId: a.workspaceId,
    taskId: a.taskId,
    userId: a.userId,
    action: a.action,
    details: a.details,
    actor: a.user || null,
    user: a.user || null,
    createdAt: a.createdAt,
  }));
}

export async function createWorkspace(userId, { name, description = '' }) {
  const prisma = getPrismaClient();

  return prisma.$transaction(async (tx) => {
    const workspace = await tx.workspace.create({
      data: {
        name: name.trim(),
        description: description.trim(),
        ownerId: userId,
        members: {
          create: {
            userId,
            role: 'Admin',
          },
        },
      },
      include: {
        members: {
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
      },
    });

    await tx.activity.create({
      data: {
        action: 'workspace_created',
        details: `Created workspace "${workspace.name}"`,
        workspaceId: workspace.id,
        userId,
      },
    });

    return {
      id: workspace.id,
      name: workspace.name,
      description: workspace.description,
      ownerId: workspace.ownerId,
      role: 'Admin',
      members: formatMembers(workspace.members),
      createdAt: workspace.createdAt,
      updatedAt: workspace.updatedAt,
    };
  });
}

export async function listUserWorkspaces(userId) {
  const prisma = getPrismaClient();
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId },
    include: {
      workspace: {
        include: {
          _count: { select: { members: true, tasks: true } },
        },
      },
    },
    orderBy: { joinedAt: 'asc' },
  });

  return memberships.map((m) => ({
    id: m.workspace.id,
    name: m.workspace.name,
    description: m.workspace.description,
    ownerId: m.workspace.ownerId,
    role: m.role,
    memberCount: m.workspace._count.members,
    taskCount: m.workspace._count.tasks,
    createdAt: m.workspace.createdAt,
    updatedAt: m.workspace.updatedAt,
  }));
}

export async function getWorkspaceById(workspaceId, userId) {
  const prisma = getPrismaClient();
  const { membership } = await requireWorkspaceMembership(prisma, workspaceId, userId);

  const workspace = await prisma.workspace.findUnique({
    where: { id: workspaceId },
    include: {
      members: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { joinedAt: 'asc' },
      },
      invitations:
        membership.role === 'Admin'
          ? {
              where: { status: 'Pending' },
              orderBy: { createdAt: 'desc' },
            }
          : false,
      activities: {
        include: { user: { select: { id: true, name: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        take: 15,
      },
    },
  });

  return {
    id: workspace.id,
    name: workspace.name,
    description: workspace.description,
    ownerId: workspace.ownerId,
    role: membership.role,
    members: formatMembers(workspace.members),
    invitations: workspace.invitations || [],
    activities: formatActivities(workspace.activities || []),
    createdAt: workspace.createdAt,
    updatedAt: workspace.updatedAt,
  };
}

export async function updateWorkspace(workspaceId, userId, input) {
  const prisma = getPrismaClient();
  await requireWorkspaceAdmin(prisma, workspaceId, userId);

  const updated = await prisma.workspace.update({
    where: { id: workspaceId },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
    },
  });

  await prisma.activity.create({
    data: {
      action: 'workspace_updated',
      details: `Updated workspace "${updated.name}"`,
      workspaceId,
      userId,
    },
  });

  return updated;
}

export async function deleteWorkspace(workspaceId, userId) {
  const prisma = getPrismaClient();
  await requireWorkspaceAdmin(prisma, workspaceId, userId);
  await prisma.workspace.delete({ where: { id: workspaceId } });
  return { message: 'Workspace deleted', id: workspaceId };
}

export async function listWorkspaceMembers(workspaceId, userId) {
  const prisma = getPrismaClient();
  await requireWorkspaceMembership(prisma, workspaceId, userId);

  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId },
    include: { user: { select: { id: true, name: true, email: true } } },
    orderBy: { joinedAt: 'asc' },
  });

  return formatMembers(members);
}

export async function inviteWorkspaceMember(
  workspaceId,
  actorUserId,
  { email, role = 'Member', requireAcceptance = false }
) {
  const prisma = getPrismaClient();
  await requireWorkspaceAdmin(prisma, workspaceId, actorUserId);

  const normalizedEmail = email.trim().toLowerCase();
  const targetUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, name: true, email: true },
  });

  if (targetUser) {
    const existingMember = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId: targetUser.id },
      },
    });
    if (existingMember) {
      throw new ApiError(409, 'User is already a member of this workspace');
    }

    if (!requireAcceptance) {
      return prisma.$transaction(async (tx) => {
        const member = await tx.workspaceMember.create({
          data: {
            workspaceId,
            userId: targetUser.id,
            role,
          },
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
        });

        await tx.invitation.updateMany({
          where: { workspaceId, email: normalizedEmail, status: 'Pending' },
          data: { status: 'Accepted', acceptedAt: new Date() },
        });

        await tx.activity.create({
          data: {
            action: 'member_added',
            details: `Added ${targetUser.email} as ${role}`,
            workspaceId,
            userId: actorUserId,
          },
        });

        return {
          id: member.user.id,
          memberId: member.id,
          name: member.user.name,
          email: member.user.email,
          role: member.role,
          joinedAt: member.joinedAt,
        };
      });
    }
  }

  const existingInvite = await prisma.invitation.findFirst({
    where: { workspaceId, email: normalizedEmail, status: 'Pending' },
  });
  if (existingInvite) {
    throw new ApiError(409, 'A pending invitation already exists for this email');
  }

  const invitation = await prisma.invitation.create({
    data: {
      workspaceId,
      email: normalizedEmail,
      role,
      invitedById: actorUserId,
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
    include: {
      workspace: { select: { id: true, name: true } },
    },
  });

  await prisma.activity.create({
    data: {
      action: 'member_invited',
      details: `Invited ${normalizedEmail} as ${role}`,
      workspaceId,
      userId: actorUserId,
    },
  });

  return { pending: true, invitation };
}

export async function listUserInvitations(userEmail) {
  const prisma = getPrismaClient();
  return prisma.invitation.findMany({
    where: {
      email: userEmail.toLowerCase(),
      status: 'Pending',
      expiresAt: { gt: new Date() },
    },
    include: {
      workspace: { select: { id: true, name: true } },
      invitedBy: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function acceptInvitation(tokenOrId, userId) {
  const prisma = getPrismaClient();
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true },
  });
  if (!user) {
    throw new ApiError(401, 'User not found');
  }

  const invitation = await prisma.invitation.findFirst({
    where: {
      OR: [{ token: tokenOrId }, { id: tokenOrId }],
    },
    include: { workspace: true },
  });
  if (!invitation) {
    throw new ApiError(404, 'Invitation not found');
  }
  if (invitation.status !== 'Pending') {
    throw new ApiError(400, `Invitation has already been ${invitation.status.toLowerCase()}`);
  }
  if (invitation.expiresAt < new Date()) {
    await prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: 'Expired' },
    });
    throw new ApiError(400, 'Invitation has expired');
  }
  if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
    throw new ApiError(403, 'This invitation was sent to a different email address');
  }

  return prisma.$transaction(async (tx) => {
    const existing = await tx.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId: invitation.workspaceId, userId },
      },
    });
    const membership =
      existing ||
      (await tx.workspaceMember.create({
        data: {
          workspaceId: invitation.workspaceId,
          userId,
          role: invitation.role,
        },
      }));

    await tx.invitation.update({
      where: { id: invitation.id },
      data: { status: 'Accepted', acceptedAt: new Date() },
    });

    await tx.activity.create({
      data: {
        action: 'member_joined',
        details: `${user.name} joined the workspace`,
        workspaceId: invitation.workspaceId,
        userId,
      },
    });

    return {
      workspace: invitation.workspace,
      role: membership.role,
    };
  });
}

export async function updateMemberRole(workspaceId, targetUserId, actorUserId, { role }) {
  const prisma = getPrismaClient();
  await requireWorkspaceAdmin(prisma, workspaceId, actorUserId);

  const target = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: targetUserId },
    },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!target) {
    throw new ApiError(404, 'Workspace member not found');
  }

  if (target.role === 'Admin' && role !== 'Admin') {
    const adminCount = await prisma.workspaceMember.count({
      where: { workspaceId, role: 'Admin' },
    });
    if (adminCount <= 1) {
      throw new ApiError(400, 'Workspace must retain at least one Admin');
    }
  }

  const updated = await prisma.workspaceMember.update({
    where: { id: target.id },
    data: { role },
    include: { user: { select: { id: true, name: true, email: true } } },
  });

  return {
    id: updated.user.id,
    memberId: updated.id,
    name: updated.user.name,
    email: updated.user.email,
    role: updated.role,
    joinedAt: updated.joinedAt,
  };
}

export async function removeWorkspaceMember(workspaceId, targetUserId, actorUserId) {
  const prisma = getPrismaClient();
  if (targetUserId !== actorUserId) {
    await requireWorkspaceAdmin(prisma, workspaceId, actorUserId);
  } else {
    await requireWorkspaceMembership(prisma, workspaceId, actorUserId);
  }

  const target = await prisma.workspaceMember.findUnique({
    where: {
      workspaceId_userId: { workspaceId, userId: targetUserId },
    },
  });
  if (!target) {
    throw new ApiError(404, 'Workspace member not found');
  }

  if (target.role === 'Admin') {
    const adminCount = await prisma.workspaceMember.count({
      where: { workspaceId, role: 'Admin' },
    });
    if (adminCount <= 1) {
      throw new ApiError(400, 'Cannot remove the last Admin of the workspace');
    }
  }

  await prisma.workspaceMember.delete({ where: { id: target.id } });
  return { message: 'Member removed', userId: targetUserId };
}

export async function checkWorkspaceMembership(workspaceId, userId) {
  try {
    const prisma = getPrismaClient();
    const membership = await prisma.workspaceMember.findUnique({
      where: {
        workspaceId_userId: { workspaceId, userId },
      },
      select: { id: true },
    });
    return Boolean(membership);
  } catch {
    return false;
  }
}
