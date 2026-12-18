/**
 * T-022 — Settings service dengan cache in-memory.
 * Cache di-invalidasi saat settings diubah (PUT /api/admin/settings) sehingga
 * perubahan langsung berlaku tanpa restart.
 */
import { select, execute } from '../db/index.js';
import { DEFAULT_SETTINGS } from '../db/seed-data.js';
import { parseHm } from '../utils/time.js';

const CACHE_TTL_MS = 60_000;
let cache = null;
let cachedAt = 0;

const NUMBER_KEYS = ['buffer_minutes', 'slot_interval_minutes', 'max_unpaid_per_phone', 'max_duration_hours'];

function parse(raw) {
  const s = { ...DEFAULT_SETTINGS, ...raw };
  const out = { ...s };
  for (const k of NUMBER_KEYS) out[k] = Number(s[k]);
  out.open_minutes = parseHm(s.open_time);
  out.close_minutes = parseHm(s.close_time);
  return out;
}

export async function getSettings() {
  if (cache && Date.now() - cachedAt < CACHE_TTL_MS) return cache;
  const rows = await select('SELECT `key`, `value` FROM settings');
  cache = parse(Object.fromEntries(rows.map((r) => [r.key, r.value])));
  cachedAt = Date.now();
  return cache;
}

export async function getSetting(key) {
  return (await getSettings())[key];
}

export function invalidateSettings() {
  cache = null;
}

/** Simpan beberapa key sekaligus (nilai disimpan sebagai string). */
export async function saveSettings(values, transaction) {
  for (const [key, value] of Object.entries(values)) {
    await execute(
      'INSERT INTO settings (`key`, `value`) VALUES (:key, :value) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)',
      { key, value: String(value) },
      transaction,
    );
  }
  invalidateSettings();
  return getSettings();
}

/** Versi publik (tanpa key internal) untuk frontend customer. */
export async function getPublicSettings() {
  const s = await getSettings();
  return {
    buffer_minutes: s.buffer_minutes,
    open_time: s.open_time,
    close_time: s.close_time,
    slot_interval_minutes: s.slot_interval_minutes,
    max_duration_hours: s.max_duration_hours,
    timezone: s.timezone,
    bank_info: s.bank_info,
    ...locationOf(s),
  };
}

/** Lokasi ambil & kembali kamera (dipakai di website & halaman admin). */
export function locationOf(s) {
  return {
    location_name: s.location_name ?? '',
    location_address: s.location_address ?? '',
    location_note: s.location_note ?? '',
    location_maps_url: s.location_maps_url ?? '',
    location_coords: s.location_coords ?? '',
  };
}
