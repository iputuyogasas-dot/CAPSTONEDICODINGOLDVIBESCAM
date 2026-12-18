/**
 * T-027 POST /api/auth/login, T-030 GET /api/auth/me
 */
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from '../utils/schemas.js';
import { validate } from '../middlewares/validate.js';
import { requireAuth, signToken } from '../middlewares/auth.js';
import { AppError } from '../middlewares/error.js';
import { selectOne } from '../db/index.js';
import { loginLimiter } from '../middlewares/rateLimit.js';

export const authRouter = Router();

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Format email tidak valid'),
  password: z.string().min(1, 'Password wajib diisi'),
});

// Hash dummy agar waktu respons sama walau email tidak terdaftar
const DUMMY_HASH = bcrypt.hashSync('dummy-password-tidak-dipakai', 10);

authRouter.post('/login', loginLimiter, validate({ body: loginSchema }), async (req, res) => {
  const { email, password } = req.valid.body;
  const user = await selectOne(
    'SELECT id, name, email, role, is_active, password_hash FROM users WHERE email = :email',
    { email },
  );
  const ok = await bcrypt.compare(password, user?.password_hash ?? DUMMY_HASH);
  if (!user || !ok) throw AppError.unauthorized('Email atau password salah', 'INVALID_CREDENTIALS');
  if (!user.is_active) throw AppError.unauthorized('Akun ini sudah dinonaktifkan', 'ACCOUNT_INACTIVE');

  res.json({
    token: signToken(user),
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
