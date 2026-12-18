import { env } from '../config/env.js';

export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details, code = 'BAD_REQUEST') {
    return new AppError(400, code, message, details);
  }
  static unauthorized(message = 'Silakan login terlebih dahulu', code = 'UNAUTHORIZED') {
    return new AppError(401, code, message);
  }
  static forbidden(message = 'Anda tidak punya akses ke fitur ini', code = 'FORBIDDEN') {
    return new AppError(403, code, message);
  }
  static notFound(message = 'Data tidak ditemukan', code = 'NOT_FOUND') {
    return new AppError(404, code, message);
  }
  static conflict(message, details, code = 'CONFLICT') {
    return new AppError(409, code, message, details);
  }
  static unprocessable(message, details, code = 'VALIDATION_ERROR') {
    return new AppError(422, code, message, details);
  }
  static tooMany(message, details, code = 'TOO_MANY_REQUESTS') {
    return new AppError(429, code, message, details);
  }
}

export function notFoundHandler(req, res, next) {
  next(AppError.notFound(`Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`, 'ROUTE_NOT_FOUND'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      error: { code: err.code, message: err.message, details: err.details ?? null },
    });
  }

  // JSON body rusak
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Body JSON tidak valid', details: null } });
  }

  // Error upload (multer)
  if (err?.name === 'MulterError') {
    return res.status(422).json({ error: { code: 'UPLOAD_ERROR', message: err.message, details: null } });
  }

  // Pelanggaran UNIQUE dari DB
  if (err?.name === 'SequelizeUniqueConstraintError') {
    return res.status(409).json({
      error: {
        code: 'DUPLICATE',
        message: 'Data sudah ada',
        details: err.errors?.map((e) => ({ field: e.path, message: e.message })) ?? null,
      },
    });
  }

  if (!env.isTest) console.error('[error]', err);
  return res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: 'Terjadi kesalahan pada server',
      details: env.isProd ? null : String(err?.stack ?? err),
    },
  });
}
