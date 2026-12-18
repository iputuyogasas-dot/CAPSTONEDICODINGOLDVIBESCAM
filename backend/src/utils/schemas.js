/** Potongan schema Zod yang dipakai berulang. */
import { z } from 'zod';
import { toWib, isValidDateStr } from './time.js';

// Pesan error Zod dalam Bahasa Indonesia
z.config(z.locales.id());

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export const qtySchema = z.coerce.number().int().min(0).max(50);

/** ISO datetime (dengan/tanpa offset; tanpa offset = WIB) -> dayjs WIB. */
export const wibDateTime = z
  .string({ error: 'Wajib diisi' })
  .trim()
  .refine((s) => toWib(s).isValid(), { message: 'Format tanggal/jam tidak valid' })
  .transform((s) => toWib(s));

export const dateStr = z
  .string()
  .trim()
  .refine(isValidDateStr, { message: 'Format tanggal harus YYYY-MM-DD' });

/**
 * Teks opsional: string kosong / null -> null (mengosongkan kolom),
 * field yang TIDAK dikirim tetap undefined (kolom tidak diubah pada PATCH).
 */
export const optionalString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v === undefined ? undefined : v || null));

/** Query string boolean: 'true'/'1' -> true. */
export const boolQuery = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((v) => v === true || v === 'true' || v === '1');

export { z };
