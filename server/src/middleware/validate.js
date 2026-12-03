import { AppError } from './errorHandler.js';

function formatIssuePath(pathSegments) {
  if (!pathSegments || pathSegments.length === 0) {
    return 'body';
  }
  return pathSegments.reduce((acc, segment, index) => {
    if (typeof segment === 'number') {
      return `${acc}[${segment}]`;
    }
    return index === 0 ? String(segment) : `${acc}.${String(segment)}`;
  }, '');
}

export function zodErrorsToFields(zodError) {
  const fields = {};
  for (const issue of zodError.issues) {
    const key = formatIssuePath(issue.path);
    if (!fields[key]) {
      fields[key] = issue.message;
    }
  }
  return fields;
}

export function parseWithSchema(schema, data, message = 'Validation failed.') {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new AppError(400, 'VALIDATION_ERROR', message, zodErrorsToFields(result.error));
  }
  return result.data;
}

export function validateBody(schema, message = 'Validation failed.') {
  return (req, _res, next) => {
    try {
      req.body = parseWithSchema(schema, req.body ?? {}, message);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function validateQuery(schema, message = 'Invalid query parameters.') {
  return (req, _res, next) => {
    try {
      req.validatedQuery = parseWithSchema(schema, req.query ?? {}, message);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function validateParams(schema, message = 'Invalid path parameters.') {
  return (req, _res, next) => {
    try {
      req.params = parseWithSchema(schema, req.params ?? {}, message);
      next();
    } catch (err) {
      next(err);
    }
  };
}
