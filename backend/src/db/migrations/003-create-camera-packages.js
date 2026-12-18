// T-013 — ERD 3.4, R7
export async function up({ query }) {
  await query(`
    CREATE TABLE camera_packages (
      id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      camera_model_id INT UNSIGNED NOT NULL,
      code            ENUM('6h','24h') NOT NULL,
      duration_hours  TINYINT UNSIGNED NOT NULL,
      price           INT UNSIGNED NOT NULL,
      is_active       BOOLEAN NOT NULL DEFAULT TRUE,
      UNIQUE KEY uq_model_code (camera_model_id, code),
      CONSTRAINT fk_packages_model FOREIGN KEY (camera_model_id)
        REFERENCES camera_models(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS camera_packages');
}
