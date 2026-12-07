export class AppError extends Error {
  constructor(status, code, message, fields = {}) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid JSON request body.',
        fields: {},
      },
    });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'CV file must not exceed 5 MB.',
        fields: {
          cv: 'CV file must not exceed 5 MB.',
        },
      },
    });
  }

  if (err?.name === 'MulterError') {
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: err.message || 'Invalid file upload.',
        fields: {
          cv: err.message || 'Invalid file upload.',
        },
      },
    });
  }

  if (err instanceof AppError) {
    return res.status(err.status).json({
      code: err.code,
      message: err.message,
      fields: err.fields || {},
      error: {
        code: err.code,
        message: err.message,
        fields: err.fields || {},
      },
    });
  }

  console.error('Unhandled server error:', err?.message || err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected server error occurred.',
      fields: {},
    },
  });
}
