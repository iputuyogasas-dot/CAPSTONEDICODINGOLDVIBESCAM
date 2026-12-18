/**
 * CLI migrasi.
 *   node src/db/migrate.js up       -> jalankan migrasi yang belum
 *   node src/db/migrate.js down     -> rollback 1 migrasi terakhir
 *   node src/db/migrate.js reset    -> drop semua tabel lalu migrasi ulang
 *   node src/db/migrate.js status   -> daftar migrasi
 */
import { migrator, resetDatabase } from './migrator.js';
import { sequelize } from './index.js';

const cmd = process.argv[2] ?? 'up';

try {
  if (cmd === 'up') await migrator.up();
  else if (cmd === 'down') await migrator.down();
  else if (cmd === 'reset') await resetDatabase();
  else if (cmd === 'status') {
    const executed = (await migrator.executed()).map((m) => m.name);
    const pending = (await migrator.pending()).map((m) => m.name);
    console.log({ executed, pending });
  } else {
    console.error(`Perintah tidak dikenal: ${cmd}`);
    process.exitCode = 1;
  }
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
