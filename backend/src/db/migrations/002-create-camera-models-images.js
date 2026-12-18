// T-012 — ERD 3.2 & 3.3
export async function up({ query }) {
  await query(`
    CREATE TABLE camera_models (
      id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name             VARCHAR(100) NOT NULL UNIQUE,
      brand            VARCHAR(50)  NOT NULL,
      type             ENUM('mirrorless','digicam','instant') NOT NULL,
      resolution_mp    DECIMAL(4,1) NULL,
      sensor           VARCHAR(100) NULL,
      video_capability VARCHAR(100) NULL,
      description      TEXT NULL,
      is_active        BOOLEAN NOT NULL DEFAULT TRUE,
      created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await query(`
    CREATE TABLE camera_images (
      id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      camera_model_id INT UNSIGNED NOT NULL,
      url             VARCHAR(500) NOT NULL,
      is_primary      BOOLEAN NOT NULL DEFAULT FALSE,
      sort_order      INT NOT NULL DEFAULT 0,
      CONSTRAINT fk_images_model FOREIGN KEY (camera_model_id)
        REFERENCES camera_models(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS camera_images');
  await query('DROP TABLE IF EXISTS camera_models');
}
