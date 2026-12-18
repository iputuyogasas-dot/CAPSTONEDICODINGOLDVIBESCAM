/**
 * T-028 requireAuth & T-029 requireRole.
 */
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { selectOne } from '../db/index.js';
import { AppError } from './error.js';

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwt.secret, { expiresIn: env.jwt.expiresIn });
}

/** Verifikasi token & pastikan user masih aktif. Dipakai juga oleh Socket.IO. */
export async function userFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwt.secret);
  } catch {
    return null;
  }
  const user = await selectOne('SELECT id, name, email, role, is_active FROM users WHERE id = :id', {
    id: payload.sub,
  });
  if (!user || !user.is_active) return null;
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(AppError.unauthorized());
  const user = await userFromToken(token);
  if (!user) return next(AppError.unauthorized('Sesi berakhir, silakan login ulang', 'INVALID_TOKEN'));
  req.user = user;
  next();
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(AppError.unauthorized());
    if (!roles.includes(req.user.role)) return next(AppError.forbidden());
    next();
  };
}

export const requireOwner = requireRole('owner');
