/**
 * T-142 — Impor riwayat booking dari data tim DS ke database demo/dev (tanpa menghapus data lain).
 * Idempoten: dilewati bila booking HIS-* sudah ada.
 *   npm run demo:import-ds
 *   DS_DATA_DIR=/path/ke/data-science/data npm run demo:import-ds
 */
import { env } from '../src/config/env.js';
import { seedDsHistory } from '../src/db/seeders/dsHistory.js';
import { sequelize } from '../src/db/index.js';

if (env.isProd && process.env.ALLOW_DEMO_RESET !== 'true') {
  console.error('Menolak impor: NODE_ENV=production. Set ALLOW_DEMO_RESET=true bila memang server demo.');
  process.exit(1);
}

try {
  await seedDsHistory();
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
