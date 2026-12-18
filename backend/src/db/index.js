/**
 * Koneksi database (Sequelize + mysql2).
 *
 * Keputusan ORM (T-006 / analysis A-04): Sequelize, bukan Prisma.
 * Prisma selalu menyimpan DateTime sebagai UTC, sedangkan NF7 mewajibkan DB
 * menyimpan jam WIB. Sequelize dengan `timezone: '+07:00'` menjalankan
 * `SET time_zone = '+07:00'` per koneksi dan mengonversi Date <-> DATETIME
 * dalam WIB, jadi kolom DATETIME berisi jam dinding WIB.
 */
import { Sequelize, QueryTypes, Transaction } from 'sequelize';
import { env } from '../config/env.js';

export const sequelize = new Sequelize(env.db.name, env.db.user, env.db.password, {
  host: env.db.host,
  port: env.db.port,
  dialect: 'mysql',
  timezone: '+07:00',
  logging: env.db.logging ? (sql) => console.log('[sql]', sql) : false,
  pool: { max: 10, min: 0, acquire: 30_000, idle: 10_000 },
  define: { underscored: true, freezeTableName: true },
  dialectOptions: { charset: 'utf8mb4' },
});

/**
 * Jalankan fn di dalam transaksi (READ COMMITTED agar SELECT ... FOR UPDATE
 * membaca data terbaru yang sudah di-commit transaksi lain).
 */
export async function withTransaction(fn, { retries = 4 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await sequelize.transaction(
        { isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED },
        (t) => fn(t),
      );
    } catch (err) {
      // InnoDB: "Deadlock found ... try restarting transaction" -> ulangi seluruh transaksi.
      // Aman karena transaksi yang gagal sudah di-rollback dan event afterCommit tidak terkirim.
      if (!isDeadlock(err) || attempt >= retries) throw err;
      await new Promise((r) => setTimeout(r, 15 + Math.random() * 60 * (attempt + 1)));
    }
  }
}

export function isDeadlock(err) {
  const code = err?.parent?.code ?? err?.original?.code ?? err?.code;
  return code === 'ER_LOCK_DEADLOCK';
}

/** Helper raw query SELECT -> array of rows. */
export function select(sql, replacements = {}, transaction) {
  return sequelize.query(sql, { replacements, type: QueryTypes.SELECT, transaction });
}

export async function selectOne(sql, replacements = {}, transaction) {
  const rows = await select(sql, replacements, transaction);
  return rows[0] ?? null;
}

/** Raw query INSERT/UPDATE/DELETE -> { insertId, affectedRows }. */
export async function execute(sql, replacements = {}, transaction) {
  const [first, second] = await sequelize.query(sql, { replacements, transaction });
  // INSERT -> [insertId, affectedRows]; UPDATE/DELETE -> [ResultSetHeader, ResultSetHeader]
  if (typeof first === 'number') return { insertId: first, affectedRows: Number(second ?? 0) };
  return { insertId: first?.insertId, affectedRows: first?.affectedRows ?? 0 };
}

export { QueryTypes };
