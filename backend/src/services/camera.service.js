/**
 * T-048/T-049 katalog + filter ketersediaan, T-050 detail kamera.
 */
import * as catalogRepo from '../repositories/catalog.repo.js';
import { availabilityByModel } from './availability.service.js';
import { getSettings } from './settings.service.js';
import { validatePackages, computePrice, computeEndAt, checkOperatingHours } from '../domain/rules.js';
import { nowWib, formatIso } from '../utils/time.js';
import { AppError } from '../middlewares/error.js';
import { listPublic as listSamplePhotos } from './samplePhoto.service.js';

function packageSummary(pkgs) {
  return pkgs.map((p) => ({ code: p.code, duration_hours: p.duration_hours, price: p.price }));
}

/**
 * Harga pembanding untuk filter harga (analysis A-08):
 * total untuk durasi yang diminta bila qty diisi, selain itu harga paket termurah.
 */
function comparablePrice(pkgs, qty24h, qty6h) {
  if (qty24h + qty6h > 0) return computePrice(qty24h, qty6h, pkgs).total_price;
  return pkgs.length ? Math.min(...pkgs.map((p) => p.price)) : null;
}

export async function listCatalog(filters = {}) {
  const { type, q, min_price: minPrice, max_price: maxPrice, start_at: startAt, include_unavailable: includeUnavailable } = filters;
  const qty24h = filters.qty_24h ?? 0;
  const qty6h = filters.qty_6h ?? 0;
  const hasDuration = qty24h + qty6h > 0;

  let models = await catalogRepo.listModels();
  if (type) models = models.filter((m) => m.type === type);
  if (q) {
    const needle = q.toLowerCase();
    models = models.filter((m) => `${m.name} ${m.brand}`.toLowerCase().includes(needle));
  }

  const ids = models.map((m) => m.id);
  const [pkgs, images] = await Promise.all([catalogRepo.packagesByModel(ids), catalogRepo.imagesByModel(ids)]);
  const settings = await getSettings();

  // Durasi diminta -> buang model yang tidak punya paketnya (mis. 6 jam hanya M10 & X-A3)
  if (hasDuration) models = models.filter((m) => validatePackages(qty24h, qty6h, pkgs[m.id], settings).ok);

  // Filter harga
  models = models.filter((m) => {
    const price = comparablePrice(pkgs[m.id], qty24h, qty6h);
    if (price === null) return false;
    if (maxPrice !== undefined && price > maxPrice) return false;
    if (minPrice !== undefined && price < minPrice) return false;
    return true;
  });

  // Ketersediaan
  let availability = {};
  let schedule = null;
  const modelIds = models.map((m) => m.id);
  if (startAt && hasDuration) {
    const end = computeEndAt(startAt, qty24h, qty6h);
    const hours = checkOperatingHours(startAt, end, settings);
    if (!hours.ok) throw AppError.unprocessable(hours.message, null, hours.code);
    availability = await availabilityByModel(modelIds, startAt, end);
    schedule = { start_at: formatIso(startAt), end_at: formatIso(end) };
  } else {
    // Label default: apakah ada unit yang bisa diambil sekarang
    const now = nowWib();
    availability = await availabilityByModel(modelIds, now, now.add(1, 'minute'));
  }

  let items = models.map((m) => {
    const a = availability[m.id] ?? { free_unit_count: 0, total_units: 0 };
    return {
      id: m.id,
      name: m.name,
      brand: m.brand,
      type: m.type,
      resolution_mp: m.resolution_mp,
      video_capability: m.video_capability,
      image_url: images[m.id]?.[0]?.url ?? null,
      packages: packageSummary(pkgs[m.id]),
      total_price: hasDuration ? computePrice(qty24h, qty6h, pkgs[m.id]).total_price : null,
      available: a.free_unit_count > 0,
      free_units: a.free_unit_count,
      total_units: a.total_units,
      availability_scope: schedule ? 'schedule' : 'now',
    };
  });

  if (schedule && !includeUnavailable) items = items.filter((i) => i.available);
  return { items, schedule };
}

export async function getCameraDetail(id) {
  const model = await catalogRepo.getModel(id);
  if (!model) throw AppError.notFound('Kamera tidak ditemukan', 'CAMERA_NOT_FOUND');
  const [pkgs, images, units, scores, tags, samples] = await Promise.all([
    catalogRepo.packagesByModel([id]),
    catalogRepo.imagesByModel([id]),
    catalogRepo.activeUnitsByModel([id]),
    catalogRepo.purposeScoresByModel([id]),
    catalogRepo.listPurposeTags(),
    listSamplePhotos({ cameraModelId: id, limit: 12 }),
  ]);
  const goodFor = tags
    .filter((t) => (scores[id][t.slug] ?? 0) >= 4)
    .sort((a, b) => scores[id][b.slug] - scores[id][a.slug])
    .map((t) => ({ slug: t.slug, name: t.name, score: scores[id][t.slug] }));

  return {
    id: model.id,
    name: model.name,
    brand: model.brand,
    type: model.type,
    resolution_mp: model.resolution_mp,
    sensor: model.sensor,
    video_capability: model.video_capability,
    description: model.description,
    images: images[id].map((i) => ({ id: i.id, url: i.url, is_primary: i.is_primary })),
    packages: packageSummary(pkgs[id]),
    // Customer tidak memilih warna/unit (F1.5): hanya jumlah unit
    total_units: units[id].length,
    good_for: goodFor,
    // T-137 — hasil foto dari customer (maks 12 terbaru yang ditampilkan)
    sample_photos: samples.items.map((p) => ({ id: p.id, url: p.url, caption: p.caption, credit: p.credit })),
    sample_photos_total: samples.total,
  };
}
