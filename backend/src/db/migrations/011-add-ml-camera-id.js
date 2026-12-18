/**
 * T-141 — Kolom ml_camera_id: ID kamera di layanan AI tim AE (ai-service/, kontrak v1.0 bagian 5),
 * mis. 'cam-m10'. Dipakai untuk menerjemahkan available_ids dan hasil rekomendasi/chat.
 * NULL = kamera belum dikenal model AI (kamera baru: kabari tim AE agar model dilatih ulang).
 */
export async function up({ query }) {
  await query(`
    ALTER TABLE camera_models
      ADD COLUMN ml_camera_id VARCHAR(40) NULL AFTER type,
      ADD UNIQUE KEY uq_camera_models_ml_id (ml_camera_id)`);
}

export async function down({ query }) {
  await query('ALTER TABLE camera_models DROP INDEX uq_camera_models_ml_id, DROP COLUMN ml_camera_id');
}
