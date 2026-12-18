/**
 * Siapkan DB test sekali sebelum semua test: buat database, migrasi ulang dari nol, seed dasar.
 */
export default async function setup() {
  process.env.NODE_ENV = 'test';
  process.env.DB_NAME = process.env.DB_NAME || 'oldvibescam_test';
  if (!/test/i.test(process.env.DB_NAME)) {
    throw new Error(`Menolak menjalankan test pada database "${process.env.DB_NAME}" (nama harus mengandung "test")`);
  }

  // Buat database bila belum ada (koneksi tanpa memilih database)
  const { default: mysql } = await import('mysql2/promise');
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: Number(process.env.DB_PORT ?? 3306),
    user: process.env.DB_USER ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  });
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${process.env.DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await conn.end();

  const { resetDatabase } = await import('../src/db/migrator.js');
  const { seedBase } = await import('../src/db/seeders/base.js');
  const { sequelize } = await import('../src/db/index.js');
  await resetDatabase();
  await seedBase();
  await sequelize.close();
}
