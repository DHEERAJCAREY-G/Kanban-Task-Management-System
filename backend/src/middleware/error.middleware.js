import ApiError from '../utils/ApiError.js';
import { getEnv } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.name === 'ZodError') {
    statusCode = 400;
    const issue = err.issues?.[0];
    message = issue ? `${issue.path?.join('.') || 'input'}: ${issue.message}` : 'Validation failed';
  } else if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Invalid or expired authentication token';
  } else if (err.code === 'P2002') {
    statusCode = 409;
    message = 'A record with this unique value already exists';
  } else if (err.code === 'P2025') {
    statusCode = 404;
    message = 'Requested resource was not found';
  } else if (err.code === 'P2003') {
    statusCode = 400;
    message = 'Referenced record does not exist';
  }

  const payload = { message };
  if (getEnv().nodeEnv === 'development' && statusCode >= 500 && err.stack) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}
