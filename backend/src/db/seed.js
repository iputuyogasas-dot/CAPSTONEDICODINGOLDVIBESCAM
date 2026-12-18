/**
 * CLI seed.
 *   node src/db/seed.js         -> seed data dasar (katalog, tag, settings, akun)
 *   node src/db/seed.js demo    -> seed dasar + booking dummy demo
 */
import { sequelize, select } from './index.js';
import { seedBase } from './seeders/base.js';

const mode = process.argv[2] ?? 'base';

try {
  await seedBase();
  if (mode === 'demo') {
    const { seedDemoBookings } = await import('./seeders/demo.js');
    await seedDemoBookings();
  }
  const counts = await select(`
    SELECT
      (SELECT COUNT(*) FROM camera_models)         AS camera_models,
      (SELECT COUNT(*) FROM camera_packages)       AS camera_packages,
      (SELECT COUNT(*) FROM camera_units)          AS camera_units,
      (SELECT COUNT(*) FROM camera_images)         AS camera_images,
      (SELECT COUNT(*) FROM purpose_tags)          AS purpose_tags,
      (SELECT COUNT(*) FROM camera_purpose_scores) AS camera_purpose_scores,
      (SELECT COUNT(*) FROM settings)              AS settings,
      (SELECT COUNT(*) FROM users)                 AS users,
      (SELECT COUNT(*) FROM bookings)              AS bookings`);
  console.log('[seed] selesai:', counts[0]);
} catch (err) {
  console.error(err);
  process.exitCode = 1;
} finally {
  await sequelize.close();
}
