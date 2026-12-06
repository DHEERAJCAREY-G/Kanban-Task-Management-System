import { asyncHandler } from '../utils/asyncHandler.js';
import * as analyticsService from '../services/analytics.service.js';

export const getWorkspaceAnalytics = asyncHandler(async (req, res) => {
  const analytics = await analyticsService.getWorkspaceAnalytics(req.params.id, req.user.id);
  res.status(200).json(analytics);
});
