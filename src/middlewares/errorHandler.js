import { logger } from '../utils/logger.js';

export const notFound = (req, res) => res.status(404).json({
  success: false,
  message: 'Route not found.',
  error: { code: 'NOT_FOUND' }
});

export const errorHandler = (error, req, res, next) => {
  if (res.headersSent) return next(error);
  let status = error.status ?? 500;
  let message = error.message ?? 'An unexpected error occurred.';
  let code = error.code ?? 'INTERNAL_ERROR';
  if (error.name === 'ValidationError') { status = 400; message = 'Some fields are invalid.'; code = 'VALIDATION_ERROR'; }
  if (error.code === 11000) { status = 409; message = 'A record with that value already exists.'; code = 'DUPLICATE_RECORD'; }
  if (error.name === 'CastError') { status = 400; message = 'Invalid identifier or value.'; code = 'INVALID_VALUE'; }
  if (error.type === 'entity.parse.failed') { status = 400; message = 'Request body contains invalid JSON.'; code = 'INVALID_JSON'; }
  if (error.type === 'entity.too.large') { status = 413; message = 'Request body is too large.'; code = 'PAYLOAD_TOO_LARGE'; }
  if (status >= 500) logger.error('Request failed', { method: req.method, path: req.path, error: error.message });
  const body = { success: false, message, error: { code } };
  if (error.details) body.error.details = error.details;
  return res.status(status).json(body);
};
