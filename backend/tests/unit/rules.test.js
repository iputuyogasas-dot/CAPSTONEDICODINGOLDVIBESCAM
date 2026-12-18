/**
 * T-122 — Unit test util waktu, jam operasional, paket, harga, kedaluwarsa.
 * Berjalan dengan TZ=UTC (lihat vitest.config.js) untuk memastikan hasil tetap WIB.
 */
import { describe, it, expect, afterEach } from 'vitest';
import {
  computeEndAt,
  durationHours,
  checkOperatingHours,
  validatePackages,
  computePrice,
  computeExpiresAt,
  overlapsWithBuffer,
  isHolding,
} from '../../src/domain/rules.js';
import { toWib, formatIso, setNowForTesting, nowWib, toDbDateTime, minutesOfDay } from '../../src/utils/time.js';
import { normalizePhone, phoneLast4, maskPhone } from '../../src/utils/phone.js';
import { resolveTransition, allowedActions } from '../../src/domain/statusMachine.js';

const SETTINGS = {
  open_time: '06:00',
  close_time: '24:00',
  open_minutes: 360,
  close_minutes: 1440,
  slot_interval_minutes: 30,
  buffer_minutes: 60,
  max_duration_hours: 168,
};
const PKG_M10 = [
  { code: '6h', price: 50000, is_active: true },
  { code: '24h', price: 90000, is_active: true },
];
const PKG_IXUS = [{ code: '24h', price: 45000, is_active: true }];

afterEach(() => setNowForTesting(null));

describe('zona waktu WIB (server UTC)', () => {
  it('process berjalan di UTC', () => {
    expect(new Date('2027-01-01T00:00:00Z').getHours()).toBe(0);
  });
  it('string tanpa offset dianggap WIB', () => {
    expect(formatIso('2027-01-10T08:00')).toBe('2027-01-10T08:00:00+07:00');
    expect(formatIso('2027-01-10 08:00:00')).toBe('2027-01-10T08:00:00+07:00');
  });
  it('string UTC dikonversi ke WIB', () => {
    expect(formatIso('2027-01-10T01:00:00Z')).toBe('2027-01-10T08:00:00+07:00');
  });
  it('format DB adalah jam dinding WIB', () => {
    expect(toDbDateTime('2027-01-10T01:00:00Z')).toBe('2027-01-10 08:00:00');
  });
  it('toWib berulang tidak menggeser jam (bug utcOffset ganda dayjs)', () => {
    const d = toWib('2027-01-10T08:00');
    expect(formatIso(toWib(toWib(d)))).toBe('2027-01-10T08:00:00+07:00');
  });
  it('minutesOfDay memakai WIB', () => {
    expect(minutesOfDay('2027-01-10T23:30')).toBe(1410);
  });
});

describe('T-033 durasi & jam kembali', () => {
  it.each([
    [0, 1, '2027-01-10T08:00', '2027-01-10T14:00:00+07:00'],
    [1, 0, '2027-01-10T08:00', '2027-01-11T08:00:00+07:00'],
    [1, 1, '2027-01-10T08:00', '2027-01-11T14:00:00+07:00'],
    [2, 0, '2027-01-10T08:00', '2027-01-12T08:00:00+07:00'],
    [2, 1, '2027-01-10T08:00', '2027-01-12T14:00:00+07:00'],
    [0, 1, '2027-01-10T18:00', '2027-01-11T00:00:00+07:00'],
  ])('%i×24 + %i×6 dari %s -> %s', (q24, q6, start, end) => {
    expect(formatIso(computeEndAt(start, q24, q6))).toBe(end);
  });
  it('durasi jam', () => {
    expect(durationHours(2, 1)).toBe(54);
  });
});

describe('T-034 jam operasional 06.00–24.00 (A-03)', () => {
  const check = (start, q24, q6) => checkOperatingHours(start, computeEndAt(start, q24, q6), SETTINGS, { allowPast: true });

  it('06.00 tepat diterima', () => expect(check('2027-01-10T06:00', 1, 0).ok).toBe(true));
  it('05.30 ditolak (sebelum buka)', () => expect(check('2027-01-10T05:30', 1, 0).code).toBe('PICKUP_OUTSIDE_HOURS'));
  it('24 jam mulai 05.00 ditolak (PRD 15)', () => expect(check('2027-01-10T05:00', 1, 0).ok).toBe(false));
  it('6 jam mulai 18.00 -> kembali 24.00 diterima', () => expect(check('2027-01-10T18:00', 0, 1).ok).toBe(true));
  it('6 jam mulai 18.30 -> kembali 00.30 ditolak', () =>
    expect(check('2027-01-10T18:30', 0, 1).code).toBe('RETURN_OUTSIDE_HOURS'));
  it('6 jam mulai 19.00 -> kembali 01.00 ditolak (PRD 15)', () => expect(check('2027-01-10T19:00', 0, 1).ok).toBe(false));
  it('6 jam mulai 20.00 -> kembali 02.00 ditolak (PRD F2.4)', () => expect(check('2027-01-10T20:00', 0, 1).ok).toBe(false));
  it('24 jam mulai 23.30 -> kembali 23.30 besok diterima', () => expect(check('2027-01-10T23:30', 1, 0).ok).toBe(true));
  it('mulai 24.00 (00.00) ditolak', () => expect(check('2027-01-11T00:00', 1, 0).ok).toBe(false));
  it('bukan kelipatan 30 menit ditolak', () => expect(check('2027-01-10T08:15', 1, 0).code).toBe('INVALID_SLOT'));

  it('jam ambil yang sudah lewat ditolak', () => {
    setNowForTesting('2027-01-10T09:00');
    const start = toWib('2027-01-10T08:30');
    expect(checkOperatingHours(start, computeEndAt(start, 1, 0), SETTINGS).code).toBe('PICKUP_IN_PAST');
  });
  it('nowWib bisa dipalsukan untuk test', () => {
    setNowForTesting('2027-01-10T09:00');
    expect(formatIso(nowWib())).toBe('2027-01-10T09:00:00+07:00');
  });
});

describe('T-035 validasi paket', () => {
  it('minimal 1 paket', () => expect(validatePackages(0, 0, PKG_M10, SETTINGS).code).toBe('NO_PACKAGE'));
  it('paket 6 jam untuk IXUS ditolak', () =>
    expect(validatePackages(0, 1, PKG_IXUS, SETTINGS).code).toBe('PACKAGE_6H_UNAVAILABLE'));
  it('kombinasi 24+6 untuk M10 diterima', () => expect(validatePackages(1, 1, PKG_M10, SETTINGS).ok).toBe(true));
  it('paket nonaktif ditolak', () =>
    expect(validatePackages(1, 0, [{ code: '24h', price: 1, is_active: false }], SETTINGS).ok).toBe(false));
  it('lebih dari batas durasi ditolak', () =>
    expect(validatePackages(8, 0, PKG_M10, SETTINGS).code).toBe('DURATION_TOO_LONG'));
});

describe('T-036 harga & saran hemat', () => {
  it('M10 24+6 jam = Rp140.000 (PRD F2.5)', () => {
    const p = computePrice(1, 1, PKG_M10);
    expect(p.total_price).toBe(140000);
    expect(p.price_24h_snapshot).toBe(90000);
    expect(p.price_6h_snapshot).toBe(50000);
    expect(p.cheaper_alternative).toBeNull();
  });
  it('IXUS 2×24 jam = Rp90.000', () => expect(computePrice(2, 0, PKG_IXUS).total_price).toBe(90000));
  it('snapshot paket yang tidak dipakai = null', () => expect(computePrice(1, 0, PKG_M10).price_6h_snapshot).toBeNull());
  it('2×6 jam (Rp100rb) -> saran 24 jam Rp90rb', () => {
    const alt = computePrice(0, 2, PKG_M10).cheaper_alternative;
    expect(alt).toMatchObject({ qty_24h: 1, qty_6h: 0, total_price: 90000, saving: 10000 });
  });
  it('1×6 jam tidak memunculkan saran', () => expect(computePrice(0, 1, PKG_M10).cheaper_alternative).toBeNull());
});

describe('T-040 batas bayar', () => {
  it('23.59.59 WIB di tanggal ambil', () => {
    expect(formatIso(computeExpiresAt('2027-01-10T20:00'))).toBe('2027-01-10T23:59:59+07:00');
    expect(formatIso(computeExpiresAt('2027-01-10T06:00'))).toBe('2027-01-10T23:59:59+07:00');
  });
  it('booking belum bayar berhenti menahan unit setelah kedaluwarsa (A-02)', () => {
    const b = { status: 'MENUNGGU_PEMBAYARAN', expires_at: '2027-01-10T23:59:59' };
    expect(isHolding(b, toWib('2027-01-10T23:59:00'))).toBe(true);
    expect(isHolding(b, toWib('2027-01-11T00:00:00'))).toBe(false);
  });
});

describe('aturan bentrok + jeda (R6) di memori', () => {
  const OLD = ['2027-01-10T08:00', '2027-01-10T14:00'];
  it.each([
    ['2027-01-10T14:30', '2027-01-10T20:30', true],
    ['2027-01-10T15:00', '2027-01-10T21:00', false],
    ['2027-01-10T06:00', '2027-01-10T07:30', true],
    ['2027-01-10T06:00', '2027-01-10T07:00', false],
  ])('baru %s–%s bentrok=%s', (s, e, expected) => {
    expect(overlapsWithBuffer(s, e, OLD[0], OLD[1], 60)).toBe(expected);
  });
});

describe('T-041 nomor WhatsApp', () => {
  it.each(['0812-3456-7890', '+62 812 3456 7890', '6281234567890', '81234567890'])('%s -> 6281234567890', (p) =>
    expect(normalizePhone(p)).toBe('6281234567890'),
  );
  it('nomor tidak valid -> null', () => {
    expect(normalizePhone('12345')).toBeNull();
    expect(normalizePhone('0212345678')).toBeNull();
  });
  it('last4 & mask', () => {
    expect(phoneLast4('6281234567890')).toBe('7890');
    expect(maskPhone('6281234567890')).toBe('0812****7890');
  });
});

describe('T-066 state machine', () => {
  it('alur normal', () => {
    expect(resolveTransition('MENUNGGU_PEMBAYARAN', 'confirm').to).toBe('DIKONFIRMASI');
    expect(resolveTransition('DIKONFIRMASI', 'pickup').to).toBe('SEDANG_DISEWA');
    expect(resolveTransition('SEDANG_DISEWA', 'complete').to).toBe('SELESAI');
  });
  it('transisi tidak valid ditolak', () => {
    expect(resolveTransition('SELESAI', 'confirm').ok).toBe(false);
    expect(resolveTransition('MENUNGGU_PEMBAYARAN', 'pickup').ok).toBe(false);
    expect(resolveTransition('SEDANG_DISEWA', 'cancel').ok).toBe(false);
  });
  it('expire hanya oleh sistem', () => {
    expect(resolveTransition('MENUNGGU_PEMBAYARAN', 'expire').ok).toBe(false);
    expect(resolveTransition('MENUNGGU_PEMBAYARAN', 'expire', { system: true }).to).toBe('KEDALUWARSA');
  });
  it('aksi yang tampil per status', () => {
    expect(allowedActions('MENUNGGU_PEMBAYARAN')).toEqual(['confirm', 'reject', 'cancel']);
    expect(allowedActions('BLOKIR')).toEqual(['cancel']);
    expect(allowedActions('KEDALUWARSA')).toEqual([]);
  });
});
