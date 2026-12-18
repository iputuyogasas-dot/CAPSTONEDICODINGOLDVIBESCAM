/**
 * Ekspor snapshot katalog (model, paket, skor tag) ke recommender/data/catalog.json
 * untuk dipakai tim DS/AE (T-112 data sintetis, T-114 model v2).
 *   node scripts/export-catalog.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sequelize } from '../src/db/index.js';
import * as catalogRepo from '../src/repositories/catalog.repo.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../recommender/data/catalog.json');

try {
  const models = await catalogRepo.listModels();
  const ids = models.map((m) => m.id);
  const [pkgs, scores, tags] = await Promise.all([
    catalogRepo.packagesByModel(ids),
    catalogRepo.purposeScoresByModel(ids),
    catalogRepo.listPurposeTags(),
  ]);
  const data = {
    exported_at: new Date().toISOString(),
    purpose_tags: tags.map((t) => ({ slug: t.slug, name: t.name })),
    models: models.map((m) => ({
      id: m.id,
      name: m.name,
      type: m.type,
      video_capability: m.video_capability,
      packages: Object.fromEntries(pkgs[m.id].map((p) => [p.code, p.price])),
      scores: scores[m.id],
    })),
  };
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify(data, null, 2) + '\n');
  console.log(`[export] ${data.models.length} model -> ${out}`);
} finally {
  await sequelize.close();
}
