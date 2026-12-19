/**
 * Startup file untuk cPanel "Setup Node.js App" (Jagoan Hosting dan sejenisnya).
 *
 * Loader Node di cPanel (Passenger/LiteSpeed) memuat startup file dengan require(), sedangkan
 * backend ini ES module. File CommonJS ini menjembatani:
 *   1. migrasi + seed dasar (idempoten, aman dijalankan tiap start) — matikan dengan AUTO_MIGRATE=false
 *   2. import server ESM (src/server.js); listen() diambil alih loader cPanel
 *
 * Lokal/Docker tetap memakai `npm start` / `npm run start:prod`. Panduan: DOCS/deploy-jagoan.md
 */
const { execFileSync } = require('node:child_process');

process.chdir(__dirname); // .env, uploads/ dan ../frontend/dist dibaca relatif ke folder backend

if (process.env.AUTO_MIGRATE !== 'false') {
  for (const args of [['src/db/migrate.js', 'up'], ['src/db/seed.js']]) {
    try {
      execFileSync(process.execPath, args, { stdio: 'inherit', env: process.env });
    } catch (err) {
      console.error(`[startup] ${args.join(' ')} gagal (cek koneksi DB di .env):`, err.message);
      process.exit(1);
    }
  }
}

import('./src/server.js').catch((err) => {
  console.error('[startup] server gagal start:', err);
  process.exit(1);
});
