import { Router } from 'express';
import { nowWib, formatIso } from '../utils/time.js';
import { selectOne } from '../db/index.js';
import { authRouter } from './auth.routes.js';
import { publicRouter } from './public.routes.js';
import { adminRouter } from './admin.routes.js';
import { assistantRouter } from './assistant.routes.js';

export const apiRouter = Router();

// Health check untuk hosting (cek juga koneksi DB & zona waktu sesi DB)
apiRouter.get('/health', async (req, res) => {
  try {
    const db = await selectOne("SELECT @@session.time_zone AS tz, DATE_FORMAT(NOW(), '%Y-%m-%d %H:%i') AS now");
    res.json({
      status: 'ok',
      time: formatIso(nowWib()),
      timezone: 'Asia/Jakarta',
      db: { ok: true, time_zone: db.tz, now: db.now },
    });
  } catch {
    res.status(503).json({ status: 'error', time: formatIso(nowWib()), db: { ok: false } });
  }
});

apiRouter.use('/auth', authRouter);
apiRouter.use('/admin', adminRouter);
apiRouter.use('/assistant', assistantRouter);
apiRouter.use('/', publicRouter);
