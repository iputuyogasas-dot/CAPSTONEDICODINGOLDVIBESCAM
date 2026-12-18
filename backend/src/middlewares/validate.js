/**
 * T-009 — Middleware validasi Zod.
 * Hasil parse disimpan di req.valid.{body,query,params} (Express 5: req.query read-only).
 */
import { AppError } from './error.js';

function formatIssues(issues, location) {
  return issues.map((i) => ({
    field: [location, ...i.path].join('.'),
    message: i.message,
  }));
}

export function validate(schemas) {
  return (req, res, next) => {
    req.valid = req.valid ?? {};
    const errors = [];
    for (const location of ['params', 'query', 'body']) {
      const schema = schemas[location];
      if (!schema) continue;
      const result = schema.safeParse(req[location] ?? {});
      if (result.success) req.valid[location] = result.data;
      else errors.push(...formatIssues(result.error.issues, location));
    }
    if (errors.length) return next(AppError.unprocessable('Data yang dikirim tidak valid', errors));
    next();
  };
}
