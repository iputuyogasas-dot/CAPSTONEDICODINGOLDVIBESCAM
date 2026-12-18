// T-014 — ERD 3.5
export async function up({ query }) {
  await query(`
    CREATE TABLE camera_units (
      id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      camera_model_id INT UNSIGNED NOT NULL,
      unit_code       VARCHAR(30) NOT NULL UNIQUE,
      color           VARCHAR(30) NULL,
      condition_note  VARCHAR(255) NULL,
      status          ENUM('active','maintenance','inactive') NOT NULL DEFAULT 'active',
      CONSTRAINT fk_units_model FOREIGN KEY (camera_model_id)
        REFERENCES camera_models(id) ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS camera_units');
}
