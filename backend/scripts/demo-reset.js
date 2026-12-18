/**
 * T-135 — Reset database ke kondisi demo: drop semua tabel, migrasi ulang, seed dasar + booking dummy
 * + riwayat booking dari data tim DS (T-142, untuk dashboard analitik).
 * HANYA untuk database demo/dev. Menolak berjalan bila NODE_ENV=production tanpa ALLOW_DEMO_RESET=true.
 *   npm run demo:reset               (dengan riwayat DS)
 *   npm run demo:reset -- --no-ds    (tanpa riwayat DS)
 */
import { env } from '../src/config/env.js';
import { resetDatabase } from '../src/db/migrator.js';
import { seedBase } from '../src/db/seeders/base.js';
import { seedDemoBookings } from '../src/db/seeders/demo.js';
import { seedDsHistory } from '../src/db/seeders/dsHistory.js';
import { sequelize } from '../src/db/index.js';

if (env.isProd && process.env.ALLOW_DEMO_RESET !== 'true') {
  console.error('Menolak reset: NODE_ENV=production. Set ALLOW_DEMO_RESET=true bila memang server demo.');
  process.exit(1);
}

try {
  console.log(`[demo] reset database "${env.db.name}"...`);
  await resetDatabase();
  await seedBase();
  await seedDemoBookings();
  if (!process.argv.includes('--no-ds')) await seedDsHistory();
  console.log('[demo] selesai. Login owner:', env.seed.ownerEmail, '| karyawan:', env.seed.staffEmail);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
