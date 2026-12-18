/**
 * T-026 — Booking dummy untuk demo, dibuat RELATIF terhadap hari ini supaya dashboard
 * selalu "hidup" saat demo: ada jadwal ambil/kembali hari ini, sedang disewa, terlambat,
 * belum bayar lewat jam ambil, booking ke depan, blokir, dan riwayat.
 *
 * Semua booking dibuat lewat service (cek bentrok & log status asli). Semua data customer DUMMY.
 * Hanya berjalan bila tabel bookings masih kosong (pakai `npm run demo:reset` untuk mengulang).
 */
import { selectOne, execute } from '../index.js';
import { allocateAndCreate } from '../../services/booking.service.js';
import { changeStatus, createBlock } from '../../services/adminBooking.service.js';
import * as catalogRepo from '../../repositories/catalog.repo.js';
import { computeEndAt, computePrice, computeExpiresAt } from '../../domain/rules.js';
import { nowWib, toDbDateTime } from '../../utils/time.js';

const M = { M10: 1, XA3: 2, IXUS125: 3, IXUS230: 4, W810: 5, INSTAX: 6, COOLPIX: 7 };

let phoneSeq = 0;
const dummyPhone = () => `6281200009${String(++phoneSeq).padStart(3, '0')}`;

async function users() {
  const owner = await selectOne("SELECT id, name, role FROM users WHERE role = 'owner' ORDER BY id LIMIT 1");
  const staff = await selectOne("SELECT id, name, role FROM users WHERE role = 'staff' ORDER BY id LIMIT 1");
  return { owner, staff: staff ?? owner };
}

/**
 * Buat satu booking lalu jalankan rangkaian aksi status.
 * steps: ['confirm', 'pickup', 'complete'] dsb. Waktu aktual ambil/kembali diatur ulang agar realistis.
 */
async function make({ model, start, q24 = 0, q6 = 0, name, notes = null, source = 'web', steps = [], actor, deposit = 'ktp' }) {
  const pkgs = (await catalogRepo.packagesByModel([model]))[model];
  const price = computePrice(q24, q6, pkgs);
  const end = computeEndAt(start, q24, q6);
  const b = await allocateAndCreate({
    modelId: model,
    startAt: start,
    endAt: end,
    actorId: source === 'manual' ? actor.id : null,
    logNote: source === 'manual' ? 'Booking manual (WA)' : null,
    data: {
      qty_24h: q24,
      qty_6h: q6,
      price_24h_snapshot: price.price_24h_snapshot,
      price_6h_snapshot: price.price_6h_snapshot,
      total_price: price.total_price,
      customer_name: name,
      customer_phone: dummyPhone(),
      notes,
      status: 'MENUNGGU_PEMBAYARAN',
      source,
      expires_at: computeExpiresAt(start),
    },
  });
  for (const action of steps) {
    await changeStatus(Number(b.id), { action, deposit_type: action === 'pickup' ? deposit : undefined }, actor);
  }
  if (steps.includes('pickup')) {
    await execute('UPDATE bookings SET picked_up_at = :t WHERE id = :id', { id: b.id, t: toDbDateTime(start) });
  }
  if (steps.includes('complete')) {
    await execute('UPDATE bookings SET returned_at = :t WHERE id = :id', { id: b.id, t: toDbDateTime(end.subtract(20, 'minute')) });
  }
  return b;
}

export async function seedDemoBookings() {
  const existing = await selectOne('SELECT COUNT(*) AS n FROM bookings');
  if (Number(existing.n) > 0) {
    console.log('[demo] tabel bookings sudah berisi data, seed demo dilewati (pakai npm run demo:reset)');
    return;
  }
  const { owner, staff } = await users();
  const now = nowWib();
  const today = now.startOf('day');
  const at = (dayOffset, hm) => {
    const [h, m] = hm.split(':').map(Number);
    return today.add(dayOffset, 'day').add(h, 'hour').add(m, 'minute');
  };

  // ── Riwayat (selesai, ditolak, kedaluwarsa) ────────────────────────────────
  await make({ model: M.M10, start: at(-6, '08:00'), q6: 1, name: 'Alya Putri (dummy)', notes: 'Foto wisuda kakak', steps: ['confirm', 'pickup', 'complete'], actor: staff, deposit: 'kartu_pelajar' });
  await make({ model: M.INSTAX, start: at(-5, '10:00'), q24: 1, name: 'Bima Saputra (dummy)', notes: 'Ulang tahun', steps: ['confirm', 'pickup', 'complete'], actor: owner, deposit: 'ktm' });
  await make({ model: M.IXUS230, start: at(-4, '09:00'), q24: 1, name: 'Citra Lestari (dummy)', steps: ['confirm', 'pickup', 'complete'], actor: staff });
  await make({ model: M.W810, start: at(-3, '13:00'), q24: 1, name: 'Dimas Pratama (dummy)', steps: ['reject'], actor: owner });
  const expired = await make({ model: M.XA3, start: at(-2, '08:00'), q6: 1, name: 'Eka Ramadhan (dummy)' });
  await changeStatus(Number(expired.id), { action: 'expire', note: 'Belum dibayar sampai 23.59 WIB hari pengambilan' }, null, { system: true });

  // ── Sedang disewa & terlambat ──────────────────────────────────────────────
  // Coolpix: ambil kemarin 08.00, 24 jam -> seharusnya kembali hari ini 08.00 (terlambat bila sudah lewat)
  await make({ model: M.COOLPIX, start: at(-1, '08:00'), q24: 1, name: 'Fajar Nugroho (dummy)', notes: 'Nonton konser', steps: ['confirm', 'pickup'], actor: staff, deposit: 'ktm' });
  // M10 putih: ambil kemarin 16.00, 24 + 6 jam -> kembali hari ini 22.00 (terlambat bila demo malam hari)
  await make({ model: M.M10, start: at(-1, '16:00'), q24: 1, q6: 1, name: 'Gita Maharani (dummy)', notes: 'Wisuda + foto keluarga', steps: ['confirm', 'pickup'], actor: owner, deposit: 'ktp' });

  // ── Hari ini ───────────────────────────────────────────────────────────────
  // Belum bayar padahal jam ambil sudah lewat (muncul di peringatan dashboard bila sekarang > 07.00)
  await make({ model: M.IXUS125, start: at(0, '07:00'), q24: 1, name: 'Hana Safitri (dummy)' });
  // Jadwal ambil hari ini (sudah bayar)
  await make({ model: M.XA3, start: at(0, '15:00'), q6: 1, name: 'Indra Wijaya (dummy)', notes: 'Acara kampus', steps: ['confirm'], actor: staff });
  // Pesanan WA yang dicatat manual untuk sore ini
  await make({ model: M.INSTAX, start: at(0, '17:00'), q24: 1, name: 'Joko Santoso (dummy)', source: 'manual', steps: ['confirm'], actor: staff });

  // ── Ke depan ───────────────────────────────────────────────────────────────
  await make({ model: M.M10, start: at(1, '08:00'), q6: 1, name: 'Kirana Ayu (dummy)', notes: 'Wisuda SMA' });
  await make({ model: M.XA3, start: at(1, '09:00'), q24: 1, name: 'Lukman Hakim (dummy)', steps: ['confirm'], actor: owner });
  await make({ model: M.IXUS230, start: at(2, '10:00'), q24: 2, name: 'Maya Anggraini (dummy)', notes: 'Study tour' });
  await make({ model: M.W810, start: at(3, '08:30'), q24: 1, name: 'Nanda Kurnia (dummy)', steps: ['confirm'], actor: staff });
  await make({ model: M.COOLPIX, start: at(4, '12:00'), q24: 1, name: 'Oki Firmansyah (dummy)' });

  // ── Blokir unit (servis) ───────────────────────────────────────────────────
  const w810 = (await catalogRepo.activeUnitsByModel([M.W810]))[M.W810][0];
  await createBlock(
    { camera_unit_id: w810.id, start_at: at(5, '06:00'), end_at: at(5, '23:00'), notes: 'Servis & bersihkan sensor' },
    owner,
  );

  const n = await selectOne('SELECT COUNT(*) AS n FROM bookings');
  console.log(`[demo] ${n.n} booking dummy dibuat relatif terhadap ${today.format('DD/MM/YYYY')}`);
}
