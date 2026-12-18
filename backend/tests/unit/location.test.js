import { describe, it, expect } from 'vitest';
import { coordsFromUrl, resolveMapsCoords } from '../../src/services/location.service.js';

describe('koordinat dari link Google Maps', () => {
  it('membaca berbagai format link panjang', () => {
    expect(coordsFromUrl('https://www.google.com/maps/search/-2.236874,+113.896944/data=!18m1')).toBe('-2.236874,113.896944');
    expect(coordsFromUrl('https://www.google.com/maps/place/X/@-8.6725,115.2297,17z')).toBe('-8.6725,115.2297');
    expect(coordsFromUrl('https://www.google.com/maps/place/X/@-8.1,115.1,17z/data=!3d-8.6725!4d115.2297')).toBe('-8.6725,115.2297');
    expect(coordsFromUrl('https://www.google.com/maps/search/?api=1&query=-2.23,113.89')).toBe('-2.23,113.89');
    expect(coordsFromUrl('https://maps.app.goo.gl/abc')).toBeNull();
    expect(coordsFromUrl('')).toBeNull();
  });

  it('link pendek diikuti redirect-nya', async () => {
    const fetchImpl = async () => ({
      headers: new Headers({ location: 'https://www.google.com/maps/search/-2.236874,+113.896944/data=!18m1' }),
    });
    expect(await resolveMapsCoords('https://maps.app.goo.gl/k6hF', { fetchImpl })).toBe('-2.236874,113.896944');
  });

  it('gagal/offline atau host lain -> null (peta pakai alamat)', async () => {
    const boom = async () => {
      throw new Error('offline');
    };
    expect(await resolveMapsCoords('https://maps.app.goo.gl/k6hF', { fetchImpl: boom })).toBeNull();
    expect(await resolveMapsCoords('https://contoh.com/peta', { fetchImpl: boom })).toBeNull();
  });
});
