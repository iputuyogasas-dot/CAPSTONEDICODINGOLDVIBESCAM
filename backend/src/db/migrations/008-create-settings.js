// T-018 — ERD 3.9
export async function up({ query }) {
  await query(`
    CREATE TABLE settings (
      \`key\`    VARCHAR(50) PRIMARY KEY,
      \`value\`  VARCHAR(500) NOT NULL,
      updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS settings');
}
