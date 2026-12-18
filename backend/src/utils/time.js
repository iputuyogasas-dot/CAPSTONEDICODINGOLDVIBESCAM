/**
 * Util waktu WIB (Asia/Jakarta, UTC+7).
 *
 * WIB tidak punya DST, jadi kita pakai offset tetap +07:00 (dayjs utcOffset)
 * alih-alih plugin timezone. Hasilnya sama persis dan tidak terpengaruh zona
 * waktu OS server (aman walau server berjalan di UTC).
 */
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc.js';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

dayjs.extend(utc);
dayjs.extend(customParseFormat);

export const TZ_NAME = 'Asia/Jakarta';
export const WIB_OFFSET_MINUTES = 7 * 60;

const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i;

/** Waktu sekarang dalam WIB. `override` dipakai test untuk memalsukan waktu. */
let nowOverride = null;
export function setNowForTesting(value) {
  nowOverride = value ? toWib(value) : null;
}
export function nowWib() {
  return nowOverride ? nowOverride : dayjs().utcOffset(WIB_OFFSET_MINUTES);
}

/**
 * Ubah input apa pun (Date, dayjs, string ISO dengan/tanpa offset) menjadi dayjs WIB.
 * String tanpa offset dianggap jam WIB.
 */
export function toWib(input) {
  if (input === null || input === undefined) return null;
  // Catatan: jangan panggil utcOffset() dua kali pada objek yang sama (bug dayjs:
  // waktu bergeser 7 jam). Selalu bangun ulang dari epoch ms.
  if (dayjs.isDayjs(input)) return dayjs(input.valueOf()).utcOffset(WIB_OFFSET_MINUTES);
  if (input instanceof Date) return dayjs(input.getTime()).utcOffset(WIB_OFFSET_MINUTES);
  if (typeof input === 'string') {
    const s = input.trim().replace(' ', 'T');
    const withOffset = HAS_OFFSET.test(s) ? s : `${s}+07:00`;
    const d = dayjs(withOffset);
    return d.isValid() ? dayjs(d.valueOf()).utcOffset(WIB_OFFSET_MINUTES) : d;
  }
  return dayjs(dayjs(input).valueOf()).utcOffset(WIB_OFFSET_MINUTES);
}

/** Tanggal 'YYYY-MM-DD' -> dayjs WIB pukul 00:00. */
export function dateWib(dateStr) {
  return toWib(`${dateStr}T00:00:00`);
}

export function formatIso(d) {
  return toWib(d).format('YYYY-MM-DDTHH:mm:ssZ');
}

/**
 * Format untuk dikirim ke kolom DATETIME MySQL (jam dinding WIB).
 * WAJIB dipakai untuk replacements raw query: Sequelize meng-escape objek Date
 * pada raw query sebagai UTC sehingga jam bergeser 7 jam.
 */
export function toDbDateTime(d) {
  if (d === null || d === undefined) return null;
  return toWib(d).format('YYYY-MM-DD HH:mm:ss');
}

export function formatDate(d) {
  return toWib(d).format('YYYY-MM-DD');
}

export function formatDisplay(d) {
  return toWib(d).format('DD/MM/YYYY HH:mm');
}

export function startOfDayWib(d) {
  return toWib(d).startOf('day');
}

export function endOfDayWib(d) {
  return toWib(d).endOf('day').millisecond(0);
}

/** Menit sejak 00:00 WIB pada hari tersebut. */
export function minutesOfDay(d) {
  const w = toWib(d);
  return w.hour() * 60 + w.minute();
}

/** 'HH:mm' -> menit. '24:00' -> 1440. */
export function parseHm(hm) {
  const [h, m] = String(hm).split(':').map(Number);
  return h * 60 + (m || 0);
}

export function isValidDateStr(s) {
  return dayjs(s, 'YYYY-MM-DD', true).isValid();
}

export { dayjs };
