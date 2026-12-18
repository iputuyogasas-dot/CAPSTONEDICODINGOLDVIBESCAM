// T-015 — ERD 3.6, R9
export async function up({ query }) {
  await query(`
    CREATE TABLE purpose_tags (
      id   INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(60) NOT NULL,
      slug VARCHAR(60) NOT NULL UNIQUE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);

  await query(`
    CREATE TABLE camera_purpose_scores (
      camera_model_id INT UNSIGNED NOT NULL,
      purpose_tag_id  INT UNSIGNED NOT NULL,
      score           TINYINT UNSIGNED NOT NULL,
      PRIMARY KEY (camera_model_id, purpose_tag_id),
      CONSTRAINT chk_score CHECK (score BETWEEN 1 AND 5),
      CONSTRAINT fk_scores_model FOREIGN KEY (camera_model_id)
        REFERENCES camera_models(id) ON DELETE CASCADE,
      CONSTRAINT fk_scores_tag FOREIGN KEY (purpose_tag_id)
        REFERENCES purpose_tags(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`);
}

export async function down({ query }) {
  await query('DROP TABLE IF EXISTS camera_purpose_scores');
  await query('DROP TABLE IF EXISTS purpose_tags');
}
