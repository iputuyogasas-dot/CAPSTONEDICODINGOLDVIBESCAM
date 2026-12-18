import { select, selectOne } from '../db/index.js';

const MODEL_COLUMNS = `m.id, m.name, m.brand, m.type, m.ml_camera_id, m.resolution_mp, m.sensor, m.video_capability,
  m.description, m.is_active, m.created_at, m.updated_at`;

function castModel(m) {
  return {
    ...m,
    resolution_mp: m.resolution_mp === null ? null : Number(m.resolution_mp),
    is_active: Boolean(m.is_active),
  };
}

export async function listModels({ includeInactive = false, ids = null } = {}) {
  const where = [];
  if (!includeInactive) where.push('m.is_active = TRUE');
  if (ids) where.push(ids.length ? 'm.id IN (:ids)' : '1 = 0');
  const rows = await select(
    `SELECT ${MODEL_COLUMNS} FROM camera_models m
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
     ORDER BY m.id`,
    { ids },
  );
  return rows.map(castModel);
}

export async function getModel(id, { includeInactive = false } = {}) {
  const m = await selectOne(
    `SELECT ${MODEL_COLUMNS} FROM camera_models m WHERE m.id = :id ${includeInactive ? '' : 'AND m.is_active = TRUE'}`,
    { id },
  );
  return m ? castModel(m) : null;
}

/** Paket per model: { [modelId]: [{ id, code, duration_hours, price, is_active }] } */
export async function packagesByModel(modelIds, { activeOnly = true } = {}) {
  if (!modelIds.length) return {};
  const rows = await select(
    `SELECT id, camera_model_id, code, duration_hours, price, is_active
     FROM camera_packages WHERE camera_model_id IN (:modelIds) ${activeOnly ? 'AND is_active = TRUE' : ''}
     ORDER BY duration_hours`,
    { modelIds },
  );
  const out = Object.fromEntries(modelIds.map((id) => [id, []]));
  for (const r of rows) out[r.camera_model_id]?.push({ ...r, is_active: Boolean(r.is_active) });
  return out;
}

export async function imagesByModel(modelIds) {
  if (!modelIds.length) return {};
  const rows = await select(
    `SELECT id, camera_model_id, url, is_primary, sort_order FROM camera_images
     WHERE camera_model_id IN (:modelIds) ORDER BY is_primary DESC, sort_order, id`,
    { modelIds },
  );
  const out = Object.fromEntries(modelIds.map((id) => [id, []]));
  for (const r of rows) out[r.camera_model_id]?.push({ ...r, is_primary: Boolean(r.is_primary) });
  return out;
}

/** Unit aktif per model (status = 'active'), urut id agar penguncian konsisten. */
export async function activeUnitsByModel(modelIds) {
  if (!modelIds.length) return {};
  const rows = await select(
    `SELECT id, camera_model_id, unit_code, color FROM camera_units
     WHERE camera_model_id IN (:modelIds) AND status = 'active' ORDER BY id`,
    { modelIds },
  );
  const out = Object.fromEntries(modelIds.map((id) => [id, []]));
  for (const r of rows) out[r.camera_model_id]?.push(r);
  return out;
}

export async function getUnit(id, transaction) {
  return selectOne(
    `SELECT u.id, u.camera_model_id, u.unit_code, u.color, u.condition_note, u.status, m.name AS model_name
     FROM camera_units u JOIN camera_models m ON m.id = u.camera_model_id WHERE u.id = :id`,
    { id },
    transaction,
  );
}

export async function purposeScoresByModel(modelIds) {
  if (!modelIds.length) return {};
  const rows = await select(
    `SELECT s.camera_model_id, t.slug, t.name, s.score
     FROM camera_purpose_scores s JOIN purpose_tags t ON t.id = s.purpose_tag_id
     WHERE s.camera_model_id IN (:modelIds)`,
    { modelIds },
  );
  const out = Object.fromEntries(modelIds.map((id) => [id, {}]));
  for (const r of rows) out[r.camera_model_id][r.slug] = r.score;
  return out;
}

export async function listPurposeTags() {
  return select('SELECT id, name, slug FROM purpose_tags ORDER BY id');
}
