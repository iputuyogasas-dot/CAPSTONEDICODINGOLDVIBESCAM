/**
 * T-142 — Impor riwayat booking dari data tim DS (data-science/data/synthetic) untuk demo
 * dashboard analitik. HANYA untuk database demo/dev.
 *
 * Aturan (mengikuti data-science/docs/kamus_data.md):
 *  - Baris `skenario_uji` tidak dipakai. Hanya status `selesai` & `dibatalkan` yang diimpor.
 *  - Hanya booking yang selesai sebelum (hari ini − cutoffDays) supaya tidak bertabrakan dengan
 *    booking demo relatif hari ini (seeders/demo.js).
 *  - Satu baris booking_items = satu booking per unit (website menempelkan booking ke unit).
 *  - Paket 6 jam pada kamera tanpa paket 6 jam dihitung 24 jam (tarif_6jam_dipakai di data DS).
 *  - Jam ambil: `jam_mulai` bila ada, selain itu jam deterministik dari booking_id. Bila bentrok
 *    dengan booking lain di unit yang sama (termasuk jeda), digeser per 30 menit di hari yang sama
 *    atau pindah ke unit lain; bila tetap tidak muat, dilewati dan dihitung di laporan.
 *  - Harga dihitung ulang dari paket website (snapshot), kode booking `HIS-YYYYMMDD-NNNN`.
 *  - Nama customer fiktif dari customers_dummy.csv + "(dummy)", nomor HP dummy.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { select, selectOne, execute, withTransaction } from '../index.js';
import * as catalogRepo from '../../repositories/catalog.repo.js';
import { getSettings } from '../../services/settings.service.js';
import { computeEndAt, computePrice, checkOperatingHours, overlapsWithBuffer } from '../../domain/rules.js';
import { nowWib, toWib, toDbDateTime } from '../../utils/time.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DS_DIR = path.resolve(here, '../../../../data-science/data');

const STATUS = { selesai: 'SELESAI', dibatalkan: 'DIBATALKAN' };
const DEFAULT_HOURS = ['08:00', '09:00', '10:00', '11:00', '13:00', '14:00', '16:00', '18:00'];

/** CSV sederhana (mendukung kutip ganda). */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += ch;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...data] = rows.filter((r) => r.length > 1 || r[0]);
  return data.map((r) => Object.fromEntries(header.map((h, i) => [h.replace(/^\uFEFF/, ''), r[i] ?? ''])));
}

const readCsv = (dir, file) => parseCsv(fs.readFileSync(path.join(dir, file), 'utf8'));

function hashIndex(s, n) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h % n;
}

const toInt = (v) => Math.round(Number(v || 0));

/**
 * @returns ringkasan { imported, skipped: { after_cutoff, conflict, unknown_camera, ... } }
 */
export async function seedDsHistory({
  dataDir = process.env.DS_DATA_DIR || DEFAULT_DS_DIR,
  cutoffDays = 7,
} = {}) {
  const already = await selectOne("SELECT COUNT(*) AS n FROM bookings WHERE booking_code LIKE 'HIS-%'");
  if (Number(already.n) > 0) {
    console.log(`[ds] riwayat DS sudah diimpor (${already.n} booking), dilewati`);
    return { imported: 0, skipped: { already_imported: Number(already.n) } };
  }
  const synthDir = path.join(dataDir, 'synthetic');
  if (!fs.existsSync(path.join(synthDir, 'bookings.csv'))) {
    console.warn(`[ds] ${synthDir}/bookings.csv tidak ditemukan, impor riwayat dilewati`);
    return { imported: 0, skipped: { missing_data: 1 } };
  }

  const bookings = readCsv(synthDir, 'bookings.csv');
  const items = readCsv(synthDir, 'booking_items.csv');
  const customers = Object.fromEntries(
    readCsv(synthDir, 'customers_dummy.csv').map((c) => [c.customer_id, c]),
  );
  const itemsByBooking = new Map();
  for (const it of items) {
    if (!itemsByBooking.has(it.booking_id)) itemsByBooking.set(it.booking_id, []);
    itemsByBooking.get(it.booking_id).push(it);
  }

  const settings = await getSettings();
  const buffer = settings.buffer_minutes;
  const cutoff = nowWib().startOf('day').subtract(cutoffDays, 'day');
  const owner = await selectOne("SELECT id FROM users WHERE role = 'owner' ORDER BY id LIMIT 1");

  const models = await catalogRepo.listModels({ includeInactive: true });
  const ids = models.map((m) => m.id);
  const [pkgs, units] = await Promise.all([
    catalogRepo.packagesByModel(ids),
    catalogRepo.activeUnitsByModel(ids),
  ]);
  // CAM-01..CAM-07 di data DS berurutan sama dengan id model 1..7 (lihat seed-data.js)
  const modelOf = (camId) => {
    const id = Number(/^CAM-(\d+)$/.exec(camId)?.[1]);
    return units[id]?.length && pkgs[id]?.length ? id : null;
  };

  // Jadwal per unit yang sudah terisi (booking yang ada di DB sebelum cutoff + yang diimpor)
  const busy = new Map();
  const existing = await select(
    "SELECT camera_unit_id, start_at, end_at FROM bookings WHERE start_at < :cutoff AND status NOT IN ('DITOLAK','DIBATALKAN','KEDALUWARSA')",
    { cutoff: toDbDateTime(cutoff) },
  );
  for (const b of existing) {
    if (!busy.has(b.camera_unit_id)) busy.set(b.camera_unit_id, []);
    busy.get(b.camera_unit_id).push({ start: toWib(b.start_at), end: toWib(b.end_at) });
  }
  const isFree = (unitId, start, end) =>
    !(busy.get(unitId) ?? []).some((o) => overlapsWithBuffer(start, end, o.start, o.end, buffer));

  const skipped = { status_or_test: 0, after_cutoff: 0, unknown_camera: 0, no_package: 0, conflict: 0 };
  const rows = [];

  const ordered = bookings
    .filter((b) => {
      const ok = !b.skenario_uji && STATUS[b.status] && /^\d{4}-\d{2}-\d{2}$/.test(b.tgl_mulai);
      if (!ok) skipped.status_or_test++;
      return ok;
    })
    .sort(
      (a, b) =>
        a.tgl_mulai.localeCompare(b.tgl_mulai) || (a.jam_mulai || '').localeCompare(b.jam_mulai || ''),
    );

  for (const b of ordered) {
    const status = STATUS[b.status];
    for (const it of itemsByBooking.get(b.booking_id) ?? []) {
      const modelId = modelOf(it.camera_id);
      if (!modelId) {
        skipped.unknown_camera++;
        continue;
      }
      let q24 = toInt(b.durasi_hari);
      let q6 = toInt(b.jumlah_paket_6jam);
      if (q6 > 0 && !pkgs[modelId].some((p) => p.code === '6h')) {
        q24 += Math.ceil((q6 * 6) / 24);
        q6 = 0;
      }
      if (q24 + q6 < 1) {
        skipped.no_package++;
        continue;
      }

      const hm = b.jam_mulai || DEFAULT_HOURS[hashIndex(b.booking_id, DEFAULT_HOURS.length)];
      const day = toWib(`${b.tgl_mulai}T00:00:00`);
      const desired = day.add(Number(hm.slice(0, 2)), 'hour').add(Number(hm.slice(3, 5)), 'minute');
      if (computeEndAt(desired, q24, q6).isAfter(cutoff)) {
        skipped.after_cutoff++;
        continue;
      }

      // Cari slot: jam yang diminta, lalu geser per 30 menit di hari yang sama, di setiap unit
      let placed = null;
      for (let shift = 0; !placed && shift < 48; shift++) {
        const start = desired.add(shift * 30, 'minute');
        if (!start.isSame(desired, 'day')) break;
        const end = computeEndAt(start, q24, q6);
        if (!checkOperatingHours(start, end, settings, { allowPast: true }).ok) continue;
        // Booking batal tidak menahan unit, cukup pakai unit pertama
        const unit =
          status === 'DIBATALKAN' ? units[modelId][0] : units[modelId].find((u) => isFree(u.id, start, end));
        if (unit) placed = { unit, start, end };
      }
      if (!placed) {
        skipped.conflict++;
        continue;
      }
      if (status !== 'DIBATALKAN') {
        if (!busy.has(placed.unit.id)) busy.set(placed.unit.id, []);
        busy.get(placed.unit.id).push({ start: placed.start, end: placed.end });
      }

      const price = computePrice(q24, q6, pkgs[modelId]);
      let created = toWib(b.created_at.replace(' ', 'T'));
      if (!created.isValid() || !created.isBefore(placed.start)) created = placed.start.subtract(1, 'day');
      const cust = customers[b.customer_id];
      const num = (/(\d+)$/.exec(b.customer_id)?.[1] ?? '0').padStart(6, '0');
      rows.push({
        ds_id: b.booking_id,
        unit_id: placed.unit.id,
        q24,
        q6,
        price,
        name: `${cust?.nama_dummy ?? 'Customer'} (dummy)`,
        phone: `628139${num}`,
        start: placed.start,
        end: placed.end,
        created,
        status,
      });
    }
  }

  const seqByDay = new Map();
  await withTransaction(async (t) => {
    for (const r of rows) {
      const dayKey = r.start.format('YYYYMMDD');
      const seq = (seqByDay.get(dayKey) ?? 0) + 1;
      seqByDay.set(dayKey, seq);
      const done = r.status === 'SELESAI';
      const { insertId } = await execute(
        `INSERT INTO bookings (booking_code, camera_unit_id, qty_24h, qty_6h, price_24h_snapshot, price_6h_snapshot,
           total_price, customer_name, customer_phone, notes, start_at, end_at, status, source, deposit_type,
           picked_up_at, returned_at, created_by, created_at, updated_at)
         VALUES (:code, :unit, :q24, :q6, :p24, :p6, :total, :name, :phone, :notes, :start, :end, :status, 'manual',
           :deposit, :picked, :returned, :by, :created, :updated)`,
        {
          code: `HIS-${dayKey}-${String(seq).padStart(4, '0')}`,
          unit: r.unit_id,
          q24: r.q24,
          q6: r.q6,
          p24: r.price.price_24h_snapshot,
          p6: r.price.price_6h_snapshot,
          total: r.price.total_price,
          name: r.name,
          phone: r.phone,
          notes: `Riwayat dari data DS (${r.ds_id})`,
          start: toDbDateTime(r.start),
          end: toDbDateTime(r.end),
          status: r.status,
          deposit: done ? 'ktp' : null,
          picked: done ? toDbDateTime(r.start) : null,
          returned: done ? toDbDateTime(r.end.subtract(20, 'minute')) : null,
          by: owner?.id ?? null,
          created: toDbDateTime(r.created),
          updated: toDbDateTime(done ? r.end : r.created.add(1, 'hour')),
        },
        t,
      );
      const logs = done
        ? [
            [null, 'MENUNGGU_PEMBAYARAN', r.created, 'Impor riwayat DS'],
            ['MENUNGGU_PEMBAYARAN', 'DIKONFIRMASI', r.created.add(1, 'hour'), null],
            ['DIKONFIRMASI', 'SEDANG_DISEWA', r.start, null],
            ['SEDANG_DISEWA', 'SELESAI', r.end.subtract(20, 'minute'), null],
          ]
        : [
            [null, 'MENUNGGU_PEMBAYARAN', r.created, 'Impor riwayat DS'],
            ['MENUNGGU_PEMBAYARAN', 'DIBATALKAN', r.created.add(1, 'hour'), 'Dibatalkan customer'],
          ];
      for (const [from, to, at, note] of logs) {
        await execute(
          `INSERT INTO booking_status_logs (booking_id, from_status, to_status, note, changed_by, changed_at)
           VALUES (:id, :from, :to, :note, :by, :at)`,
          { id: insertId, from, to, note, by: owner?.id ?? null, at: toDbDateTime(at) },
          t,
        );
      }
    }
  });

  console.log(`[ds] ${rows.length} booking riwayat diimpor dari data DS. Dilewati:`, skipped);
  return { imported: rows.length, skipped };
}
