/**
 * T-143 — Analitik booking untuk owner (insight dari tim DS, data-science/README.md):
 * tren bulanan, pangsa per kamera, hari ramai, komposisi paket, jarak pemesanan, dan
 * pendapatan. Dihitung langsung dari tabel bookings (booking asli + riwayat impor DS).
 *
 * Pendapatan = total_price booking yang terealisasi (DIKONFIRMASI, SEDANG_DISEWA, SELESAI).
 * Blokir unit tidak dihitung.
 */
import { select, selectOne } from '../db/index.js';
import { nowWib, toDbDateTime, formatIso } from '../utils/time.js';

const REALIZED = "('DIKONFIRMASI','SEDANG_DISEWA','SELESAI')";
const WEEKDAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const LEAD_BUCKETS = [
  { key: 'same_day', label: 'Hari H', max: 0 },
  { key: 'd1_2', label: '1–2 hari', max: 2 },
  { key: 'd3_7', label: '3–7 hari', max: 7 },
  { key: 'd8_plus', label: '> 7 hari', max: Infinity },
];

const n = (v) => Number(v ?? 0);

export async function getAnalytics({ months = 12 } = {}) {
  const now = nowWib();
  const from = now.startOf('month').subtract(months - 1, 'month');
  const to = now.startOf('month').add(1, 'month');
  const p = { from: toDbDateTime(from), to: toDbDateTime(to) };
  const WHERE = "b.source <> 'block' AND b.start_at >= :from AND b.start_at < :to";

  const [totals, monthly, byCamera, byWeekday, byPackage, lead] = await Promise.all([
    selectOne(
      `SELECT COUNT(*) AS bookings,
         SUM(b.status IN ${REALIZED}) AS realized,
         SUM(b.status = 'DIBATALKAN') AS cancelled,
         SUM(b.status IN ('DITOLAK','KEDALUWARSA')) AS rejected_or_expired,
         SUM(CASE WHEN b.status IN ${REALIZED} THEN b.total_price ELSE 0 END) AS revenue,
         AVG(CASE WHEN b.status IN ${REALIZED} THEN TIMESTAMPDIFF(MINUTE, b.start_at, b.end_at) END) AS avg_minutes,
         AVG(CASE WHEN b.status IN ${REALIZED} THEN DATEDIFF(b.start_at, b.created_at) END) AS avg_lead_days,
         COUNT(DISTINCT b.customer_phone) AS customers
       FROM bookings b WHERE ${WHERE}`,
      p,
    ),
    select(
      `SELECT DATE_FORMAT(b.start_at, '%Y-%m') AS month, COUNT(*) AS bookings,
         SUM(b.status IN ${REALIZED}) AS realized,
         SUM(CASE WHEN b.status IN ${REALIZED} THEN b.total_price ELSE 0 END) AS revenue
       FROM bookings b WHERE ${WHERE} GROUP BY month ORDER BY month`,
      p,
    ),
    select(
      `SELECT m.id AS camera_model_id, m.name, COUNT(*) AS bookings,
         SUM(CASE WHEN b.status IN ${REALIZED} THEN b.total_price ELSE 0 END) AS revenue
       FROM bookings b JOIN camera_units u ON u.id = b.camera_unit_id JOIN camera_models m ON m.id = u.camera_model_id
       WHERE ${WHERE} AND b.status IN ${REALIZED}
       GROUP BY m.id, m.name ORDER BY bookings DESC, m.id`,
      p,
    ),
    select(
      `SELECT WEEKDAY(b.start_at) AS wd, COUNT(*) AS bookings
       FROM bookings b WHERE ${WHERE} AND b.status IN ${REALIZED} GROUP BY wd`,
      p,
    ),
    selectOne(
      `SELECT SUM(b.qty_6h > 0 AND b.qty_24h = 0) AS h6,
         SUM(b.qty_24h = 1 AND b.qty_6h = 0) AS d1,
         SUM(b.qty_24h > 1 AND b.qty_6h = 0) AS multi_day,
         SUM(b.qty_24h > 0 AND b.qty_6h > 0) AS mixed
       FROM bookings b WHERE ${WHERE} AND b.status IN ${REALIZED}`,
      p,
    ),
    select(
      `SELECT DATEDIFF(b.start_at, b.created_at) AS d, COUNT(*) AS bookings
       FROM bookings b WHERE ${WHERE} AND b.status IN ${REALIZED} GROUP BY d`,
      p,
    ),
  ]);

  // Bulan tanpa booking tetap ditampilkan (nilai 0) supaya grafik tidak melompat
  const monthMap = Object.fromEntries(monthly.map((r) => [r.month, r]));
  const monthRows = Array.from({ length: months }, (_, i) => {
    const key = from.add(i, 'month').format('YYYY-MM');
    const r = monthMap[key];
    return { month: key, bookings: n(r?.bookings), realized: n(r?.realized), revenue: n(r?.revenue) };
  });

  const realized = n(totals.realized);
  const wdMap = Object.fromEntries(byWeekday.map((r) => [n(r.wd), n(r.bookings)]));
  const leadCounts = LEAD_BUCKETS.map((bk) => ({ key: bk.key, label: bk.label, bookings: 0 }));
  for (const r of lead) {
    const d = Math.max(0, n(r.d));
    const i = LEAD_BUCKETS.findIndex((bk) => d <= bk.max);
    leadCounts[i].bookings += n(r.bookings);
  }

  return {
    generated_at: formatIso(now),
    range: { from: from.format('YYYY-MM-DD'), to: to.subtract(1, 'day').format('YYYY-MM-DD'), months },
    totals: {
      bookings: n(totals.bookings),
      realized,
      cancelled: n(totals.cancelled),
      rejected_or_expired: n(totals.rejected_or_expired),
      cancel_rate: n(totals.bookings) ? n(totals.cancelled) / n(totals.bookings) : 0,
      revenue: n(totals.revenue),
      avg_order_value: realized ? Math.round(n(totals.revenue) / realized) : 0,
      avg_duration_hours:
        totals.avg_minutes === null ? null : Math.round((n(totals.avg_minutes) / 60) * 10) / 10,
      avg_lead_days: totals.avg_lead_days === null ? null : Math.round(n(totals.avg_lead_days) * 10) / 10,
      customers: n(totals.customers),
    },
    monthly: monthRows,
    by_camera: byCamera.map((r) => ({
      camera_model_id: r.camera_model_id,
      name: r.name,
      bookings: n(r.bookings),
      revenue: n(r.revenue),
      share: realized ? n(r.bookings) / realized : 0,
    })),
    by_weekday: WEEKDAYS.map((label, i) => ({ weekday: i, label, bookings: wdMap[i] ?? 0 })),
    by_package: [
      { key: '6h', label: '6 jam', bookings: n(byPackage.h6) },
      { key: '24h', label: '1 hari', bookings: n(byPackage.d1) },
      { key: 'multi_day', label: '> 1 hari', bookings: n(byPackage.multi_day) },
      { key: 'mixed', label: 'Campuran', bookings: n(byPackage.mixed) },
    ],
    lead_time: leadCounts,
  };
}
