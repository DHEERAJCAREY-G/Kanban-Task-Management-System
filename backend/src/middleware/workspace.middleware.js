import ApiError from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

/**
 * Authorizes that req.user is a member of the workspace identified by resolveWorkspaceId(req).
 * Requires a membershipLookup(workspaceId, userId) implementation backed by Prisma once schema is ready.
 */
export function createWorkspaceMembershipMiddleware(membershipLookup, resolveWorkspaceId) {
  return asyncHandler(async (req, _res, next) => {
    const workspaceId = resolveWorkspaceId(req);
    if (!workspaceId) {
      throw new ApiError(400, 'Workspace ID is required');
    }

    const membership = await membershipLookup(workspaceId, req.user.id);
    if (!membership) {
      throw new ApiError(403, 'You are not a member of this workspace');
    }

    req.workspaceMembership = membership;
    next();
  });
}

export function requireWorkspaceRole(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((r) => String(r).toLowerCase());
  return (req, _res, next) => {
    const role = req.workspaceMembership?.role;
    if (!role || !normalizedAllowed.includes(String(role).toLowerCase())) {
      return next(new ApiError(403, 'Insufficient workspace permissions'));
    }
    return next();
  };
}
