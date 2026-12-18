/**
 * Util waktu WIB untuk frontend (sama dengan backend/src/utils/time.js).
 * WIB = UTC+7 tanpa DST, jadi dipakai offset tetap agar tidak tergantung
 * zona waktu perangkat customer.
 */
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import 'dayjs/locale/id'

dayjs.extend(utc)
dayjs.locale('id')

const OFFSET = 7 * 60
const HAS_OFFSET = /(Z|[+-]\d{2}:?\d{2})$/i

export function toWib(input) {
  if (input === null || input === undefined || input === '') return null
  if (dayjs.isDayjs(input)) return dayjs(input.valueOf()).utcOffset(OFFSET)
  if (typeof input === 'string') {
    const s = input.trim().replace(' ', 'T')
    const d = dayjs(HAS_OFFSET.test(s) ? s : `${s}+07:00`)
    return d.isValid() ? dayjs(d.valueOf()).utcOffset(OFFSET) : d
  }
  return dayjs(dayjs(input).valueOf()).utcOffset(OFFSET)
}

export const nowWib = () => dayjs().utcOffset(OFFSET)
/** 'YYYY-MM-DD' -> dayjs WIB pukul 00:00 */
export const dateWib = (date) => toWib(`${date}T00:00:00`)
export const todayStr = () => nowWib().format('YYYY-MM-DD')

/** 'YYYY-MM-DD' + 'HH:mm' -> ISO dengan offset +07:00. */
export function combineIso(date, hm) {
  return `${date}T${hm}:00+07:00`
}

export const fmtIso = (d) => toWib(d)?.format('YYYY-MM-DDTHH:mm:ssZ')
export const fmtDate = (d) => toWib(d)?.format('ddd, D MMM YYYY')
export const fmtDateShort = (d) => toWib(d)?.format('D MMM')
export const fmtTime = (d) => toWib(d)?.format('HH.mm')
export const fmtDateTime = (d) => (d ? `${fmtDate(d)} · ${fmtTime(d)} WIB` : '-')
export const fmtDateTimeShort = (d) => (d ? `${toWib(d).format('D MMM, HH.mm')}` : '-')

/** Jam kembali; 00.00 ditampilkan sebagai 24.00 pada hari sebelumnya. */
export function fmtEnd(d) {
  const e = toWib(d)
  if (!e) return '-'
  if (e.hour() === 0 && e.minute() === 0) return `${e.subtract(1, 'day').format('ddd, D MMM YYYY')} · 24.00`
  return `${e.format('ddd, D MMM YYYY')} · ${fmtTime(e)}`
}

/** Rentang singkat: "Sen, 20 Des 08.00 → Sel, 21 Des 14.00". */
export function fmtRange(start, end) {
  const s = toWib(start)
  const e = toWib(end)
  if (!s || !e) return '-'
  const sameDay = s.format('YYYY-MM-DD') === e.format('YYYY-MM-DD')
  const endsMidnight = e.hour() === 0 && e.minute() === 0 && e.subtract(1, 'minute').isSame(s, 'day')
  if (sameDay) return `${s.format('ddd, D MMM')} · ${fmtTime(s)}–${fmtTime(e)} WIB`
  if (endsMidnight) return `${s.format('ddd, D MMM')} · ${fmtTime(s)}–24.00 WIB`
  return `${s.format('ddd, D MMM HH.mm')} → ${e.format('ddd, D MMM HH.mm')} WIB`
}

export { dayjs }
