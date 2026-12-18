/**
 * Seed data dasar — T-019, T-020, T-021, T-024, T-025.
 * Idempoten: memakai INSERT IGNORE / cek keberadaan, jadi aman dijalankan
 * ulang dan tidak menimpa perubahan yang dibuat owner dari dashboard.
 */
import bcrypt from 'bcryptjs';
import { execute, selectOne } from '../index.js';
import { env } from '../../config/env.js';
import {
  CAMERA_MODELS,
  CAMERA_PACKAGES,
  CAMERA_UNITS,
  PURPOSE_TAGS,
  PURPOSE_SCORES,
  DEFAULT_SETTINGS,
} from '../seed-data.js';

export async function seedCatalog() {
  for (const m of CAMERA_MODELS) {
    await execute(
      `INSERT IGNORE INTO camera_models
         (id, name, brand, type, resolution_mp, sensor, video_capability, description)
       VALUES (:id, :name, :brand, :type, :resolution_mp, :sensor, :video_capability, :description)`,
      m,
    );
    // T-024: foto utama (hanya jika model belum punya foto). Foto produk asli (.webp) bila ada,
    // selain itu ilustrasi placeholder (.svg).
    const imageUrl = `/images/cameras/${m.slug}.${m.photo ?? 'svg'}`;
    const hasImage = await selectOne('SELECT id FROM camera_images WHERE camera_model_id = :id LIMIT 1', {
      id: m.id,
    });
    if (!hasImage) {
      await execute(
        `INSERT INTO camera_images (camera_model_id, url, is_primary, sort_order)
         VALUES (:id, :url, TRUE, 0)`,
        { id: m.id, url: imageUrl },
      );
    } else if (m.photo) {
      // Ganti placeholder SVG lama dengan foto asli. Foto yang di-upload owner tidak disentuh.
      await execute('UPDATE camera_images SET url = :url WHERE camera_model_id = :id AND url = :old', {
        id: m.id,
        url: imageUrl,
        old: `/images/cameras/${m.slug}.svg`,
      });
    }
  }

  // T-141: isi ml_camera_id hanya bila masih kosong (tidak menimpa ubahan owner)
  for (const m of CAMERA_MODELS) {
    await execute('UPDATE camera_models SET ml_camera_id = :ml WHERE id = :id AND ml_camera_id IS NULL', {
      id: m.id,
      ml: m.ml_camera_id,
    });
  }

  for (const [modelId, code, hours, price] of CAMERA_PACKAGES) {
    await execute(
      `INSERT IGNORE INTO camera_packages (camera_model_id, code, duration_hours, price)
       VALUES (:modelId, :code, :hours, :price)`,
      { modelId, code, hours, price },
    );
  }

  for (const [modelId, unitCode, color] of CAMERA_UNITS) {
    await execute(
      `INSERT IGNORE INTO camera_units (camera_model_id, unit_code, color)
       VALUES (:modelId, :unitCode, :color)`,
      { modelId, unitCode, color },
    );
  }
}

export async function seedTagsAndSettings() {
  for (const tag of PURPOSE_TAGS) {
    await execute('INSERT IGNORE INTO purpose_tags (name, slug) VALUES (:name, :slug)', tag);
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await execute('INSERT IGNORE INTO settings (`key`, `value`) VALUES (:key, :value)', { key, value });
  }
}

export async function seedPurposeScores() {
  for (const [modelId, scores] of Object.entries(PURPOSE_SCORES)) {
    for (let i = 0; i < PURPOSE_TAGS.length; i++) {
      await execute(
        `INSERT IGNORE INTO camera_purpose_scores (camera_model_id, purpose_tag_id, score)
         SELECT :modelId, id, :score FROM purpose_tags WHERE slug = :slug`,
        { modelId: Number(modelId), score: scores[i], slug: PURPOSE_TAGS[i].slug },
      );
    }
  }
}

export async function seedUsers() {
  const accounts = [
    { name: env.seed.ownerName, email: env.seed.ownerEmail, password: env.seed.ownerPassword, role: 'owner' },
    { name: env.seed.staffName, email: env.seed.staffEmail, password: env.seed.staffPassword, role: 'staff' },
  ];
  for (const a of accounts) {
    const exists = await selectOne('SELECT id FROM users WHERE email = :email', { email: a.email });
    if (exists) continue;
    const passwordHash = await bcrypt.hash(a.password, 10);
    await execute(
      `INSERT INTO users (name, email, password_hash, role) VALUES (:name, :email, :passwordHash, :role)`,
      { name: a.name, email: a.email, passwordHash, role: a.role },
    );
  }
}

export async function seedBase() {
  await seedCatalog();
  await seedTagsAndSettings();
  await seedPurposeScores();
  await seedUsers();
}
