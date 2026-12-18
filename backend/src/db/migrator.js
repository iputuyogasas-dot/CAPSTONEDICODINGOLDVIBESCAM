import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Umzug, SequelizeStorage } from 'umzug';
import { sequelize } from './index.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export const migrator = new Umzug({
  migrations: {
    glob: ['migrations/*.js', { cwd: here }],
    resolve: ({ name, path: filePath, context }) => ({
      name,
      up: async () => (await import(pathToFileURL(filePath).href)).up(context),
      down: async () => (await import(pathToFileURL(filePath).href)).down(context),
    }),
  },
  context: {
    sequelize,
    query: (sql) => sequelize.query(sql),
  },
  storage: new SequelizeStorage({ sequelize, tableName: 'schema_migrations' }),
  logger: process.env.NODE_ENV === 'test' ? undefined : console,
});

/** Hapus semua tabel aplikasi lalu migrasi ulang dari awal. */
export async function resetDatabase() {
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
  const [tables] = await sequelize.query(
    'SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE()',
  );
  for (const { t } of tables) await sequelize.query(`DROP TABLE IF EXISTS \`${t}\``);
  await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
  await migrator.up();
}
