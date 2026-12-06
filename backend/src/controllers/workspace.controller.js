import { asyncHandler } from '../utils/asyncHandler.js';
import * as workspaceService from '../services/workspace.service.js';

export const createWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.createWorkspace(req.user.id, req.body);
  res.status(201).json(workspace);
});

export const listWorkspaces = asyncHandler(async (req, res) => {
  const workspaces = await workspaceService.listUserWorkspaces(req.user.id);
  res.status(200).json(workspaces);
});

export const getWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.getWorkspaceById(req.params.id, req.user.id);
  res.status(200).json(workspace);
});

export const updateWorkspace = asyncHandler(async (req, res) => {
  const workspace = await workspaceService.updateWorkspace(req.params.id, req.user.id, req.body);
  res.status(200).json(workspace);
});

export const deleteWorkspace = asyncHandler(async (req, res) => {
  const result = await workspaceService.deleteWorkspace(req.params.id, req.user.id);
  res.status(200).json(result);
});

export const inviteMember = asyncHandler(async (req, res) => {
  const member = await workspaceService.inviteWorkspaceMember(req.params.id, req.user.id, {
    ...req.body,
    requireAcceptance: false,
  });
  res.status(201).json(member);
});

export const createInvitation = asyncHandler(async (req, res) => {
  const result = await workspaceService.inviteWorkspaceMember(req.params.id, req.user.id, {
    ...req.body,
    requireAcceptance: true,
  });
  res.status(201).json(result);
});

export const listInvitations = asyncHandler(async (req, res) => {
  const invitations = await workspaceService.listUserInvitations(req.user.email);
  res.status(200).json(invitations);
});

export const acceptInvitation = asyncHandler(async (req, res) => {
  const result = await workspaceService.acceptInvitation(req.params.token, req.user.id);
  res.status(200).json(result);
});

export const listMembers = asyncHandler(async (req, res) => {
  const members = await workspaceService.listWorkspaceMembers(req.params.id, req.user.id);
  res.status(200).json(members);
});

export const updateMemberRole = asyncHandler(async (req, res) => {
  const member = await workspaceService.updateMemberRole(
    req.params.id,
    req.params.memberId,
    req.user.id,
    req.body
  );
  res.status(200).json(member);
});

export const removeMember = asyncHandler(async (req, res) => {
  const result = await workspaceService.removeWorkspaceMember(
    req.params.id,
    req.params.memberId,
    req.user.id
  );
  res.status(200).json(result);
});
