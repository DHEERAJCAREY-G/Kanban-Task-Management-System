import ApiError from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';

export function extractTokenFromRequest(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies?.token) {
    return req.cookies.token;
  }
  return null;
}

export function authenticate(req, _res, next) {
  const token = extractTokenFromRequest(req);
  if (!token) {
    return next(new ApiError(401, 'Authentication token is required'));
  }

  try {
    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) {
      return next(new ApiError(401, 'Invalid authentication token'));
    }
    req.user = {
      id: decoded.userId,
      email: decoded.email,
      name: decoded.name,
    };
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Authentication token has expired'));
    }
    return next(new ApiError(401, 'Invalid authentication token'));
  }
}
