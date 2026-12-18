/**
 * T-136 — Hasil foto dari customer per model kamera (contoh hasil jepretan).
 * Terpisah dari camera_images (foto produk). Hanya yang is_published tampil ke publik.
 * Foto & kredit customer hanya diunggah dengan persetujuan customer.
 */
export async function up({ query }) {
  await query(`
    CREATE TABLE camera_sample_photos (
      id              INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      camera_model_id INT UNSIGNED NOT NULL,
      url             VARCHAR(500) NOT NULL,
      caption         VARCHAR(200) NULL,
      credit          VARCHAR(100) NULL,
      is_published    BOOLEAN NOT NULL DEFAULT TRUE,
      sort_order      INT NOT NULL DEFAULT 0,
      created_by      INT UNSIGNED NULL,
      created_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_samples_model FOREIGN KEY (camera_model_id)
        REFERENCES camera_models(id) ON DELETE CASCADE,
      CONSTRAINT fk_samples_user FOREIGN KEY (created_by)
        REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_samples_model (camera_model_id, is_published, sort_order)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS camera_sample_photos');
}
