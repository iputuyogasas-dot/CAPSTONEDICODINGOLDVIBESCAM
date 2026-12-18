// T-017 — ERD 3.8, F3.12
export async function up({ query }) {
  await query(`
    CREATE TABLE booking_status_logs (
      id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      booking_id  BIGINT UNSIGNED NOT NULL,
      from_status VARCHAR(30) NULL,
      to_status   VARCHAR(30) NOT NULL,
      note        VARCHAR(255) NULL,
      changed_by  INT UNSIGNED NULL,
      changed_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_logs_booking FOREIGN KEY (booking_id)
        REFERENCES bookings(id) ON DELETE CASCADE,
      CONSTRAINT fk_logs_user FOREIGN KEY (changed_by)
        REFERENCES users(id) ON DELETE SET NULL,
      INDEX idx_logs_booking (booking_id, changed_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS booking_status_logs');
}
