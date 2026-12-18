/**
 * T-141 — Pemetaan kontrak website <-> layanan AI tim AE.
 */
import { describe, it, expect } from 'vitest';
import {
  toAiKebutuhan,
  toAiDurasi,
  toAiGaya,
  fromAiDurasi,
  fromAiKebutuhan,
  durationForModel,
  PURPOSE_TO_ACARA,
} from '../../src/domain/aiMapping.js';
import { PURPOSE_TAGS } from '../../src/db/seed-data.js';

describe('website -> AI', () => {
  it('semua tag kebutuhan bawaan punya padanan acara AI', () => {
    const acara = ['wisuda', 'acara_sekolah', 'konser', 'liburan', 'konten', 'sehari_hari'];
    for (const t of PURPOSE_TAGS) expect(acara).toContain(PURPOSE_TO_ACARA[t.slug]);
  });

  it('durasi: 6 jam, 1–3 hari, lebih dari 3 hari dikirim 3_hari', () => {
    expect(toAiDurasi(0, 1)).toBe('6_jam');
    expect(toAiDurasi(0, 2)).toBe('1_hari');
    expect(toAiDurasi(1, 0)).toBe('1_hari');
    expect(toAiDurasi(1, 1)).toBe('2_hari');
    expect(toAiDurasi(2, 0)).toBe('2_hari');
    expect(toAiDurasi(7, 0)).toBe('3_hari');
  });

  it('gaya dari tag + preferensi tipe', () => {
    expect(toAiGaya('foto-instan', {})).toBe('instan');
    expect(toAiGaya('wisuda', { type: 'instant' })).toBe('instan');
    expect(toAiGaya('vintage', {})).toBe('vintage');
    expect(toAiGaya('konser', { type: 'digicam' })).toBe('vintage');
    expect(toAiGaya('wisuda', { type: 'any' })).toBe('jernih');
  });

  it('request lengkap, budget dijepit ke batas kontrak AI', () => {
    expect(
      toAiKebutuhan({
        purpose: 'travel',
        budget: 5000,
        duration: { qty_24h: 2, qty_6h: 0 },
        preferences: { type: 'any', beginner_friendly: true },
      }),
    ).toEqual({ acara: 'liburan', gaya: 'jernih', pengalaman: 'pemula', durasi: '2_hari', budget: 10000 });
    expect(
      toAiKebutuhan({ purpose: 'tag-baru', budget: 9e6, duration: { qty_24h: 1, qty_6h: 0 } }),
    ).toMatchObject({
      acara: 'sehari_hari',
      pengalaman: 'menengah',
      budget: 5_000_000,
    });
  });
});

describe('AI -> website', () => {
  it('durasi', () => {
    expect(fromAiDurasi('6_jam')).toEqual({ qty_24h: 0, qty_6h: 1 });
    expect(fromAiDurasi('3_hari')).toEqual({ qty_24h: 3, qty_6h: 0 });
    expect(fromAiDurasi(null)).toBeNull();
  });

  it('kamera tanpa paket 6 jam dihitung 24 jam', () => {
    expect(durationForModel('6_jam', [{ code: '6h' }, { code: '24h' }])).toEqual({ qty_24h: 0, qty_6h: 1 });
    expect(durationForModel('6_jam', [{ code: '24h' }])).toEqual({ qty_24h: 1, qty_6h: 0 });
    expect(durationForModel(null, [{ code: '24h' }])).toEqual({ qty_24h: 1, qty_6h: 0 });
  });

  it('hasil parse-need -> isian form (field kosong tetap null)', () => {
    expect(
      fromAiKebutuhan({
        acara: 'wisuda',
        gaya: 'vintage',
        pengalaman: 'pemula',
        durasi: '1_hari',
        budget: 100000,
      }),
    ).toEqual({
      purpose: 'wisuda',
      type: 'digicam',
      beginner_friendly: true,
      duration: { qty_24h: 1, qty_6h: 0 },
      budget: 100000,
    });
    expect(fromAiKebutuhan({ gaya: 'instan' })).toMatchObject({
      purpose: 'foto-instan',
      type: 'instant',
      budget: null,
    });
    expect(fromAiKebutuhan({ acara: 'liburan', pengalaman: 'mahir' })).toMatchObject({
      purpose: 'travel',
      type: null,
      beginner_friendly: false,
      duration: null,
    });
  });
});
