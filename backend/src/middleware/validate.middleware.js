import ApiError from '../utils/ApiError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const field = firstIssue?.path?.length ? `${firstIssue.path.join('.')}: ` : '';
      const message = `${field}${firstIssue?.message || 'Validation failed'}`;
      return next(new ApiError(400, message, result.error.issues));
    }
    req[source] = result.data;
    return next();
  };
}
