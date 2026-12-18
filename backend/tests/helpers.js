import request from 'supertest';
import { createApp } from '../src/app.js';
import { execute } from '../src/db/index.js';
import { saveSettings } from '../src/services/settings.service.js';
import { DEFAULT_SETTINGS } from '../src/db/seed-data.js';
import { setNowForTesting } from '../src/utils/time.js';

export const app = createApp();
export const api = () => request(app);

/** Kosongkan booking & kembalikan settings/harga ke default sebelum tiap test. */
export async function resetState() {
  setNowForTesting(null);
  await execute('DELETE FROM booking_status_logs');
  await execute('DELETE FROM bookings');
  await execute("UPDATE camera_units SET status = 'active'");
  await execute('UPDATE camera_packages SET is_active = TRUE');
  await execute("UPDATE camera_packages SET price = 45000 WHERE camera_model_id IN (3,4,7) AND code = '24h'");
  await execute("UPDATE camera_packages SET price = 40000 WHERE camera_model_id = 5 AND code = '24h'");
  await execute("UPDATE camera_packages SET price = 50000 WHERE camera_model_id = 6 AND code = '24h'");
  await execute("UPDATE camera_packages SET price = 90000 WHERE camera_model_id IN (1,2) AND code = '24h'");
  await execute("UPDATE camera_packages SET price = 50000 WHERE camera_model_id IN (1,2) AND code = '6h'");
  await execute('UPDATE users SET is_active = TRUE');
  await saveSettings(DEFAULT_SETTINGS);
}

export const MODEL = { M10: 1, XA3: 2, IXUS125: 3, IXUS230: 4, W810: 5, INSTAX: 6, COOLPIX: 7 };
export const UNIT = { M10_PUTIH: 1, M10_HITAM: 2, XA3: 3, IXUS125: 4, IXUS230: 5, W810: 6, INSTAX: 7, COOLPIX: 8 };

let phoneSeq = 1000;
export function nextPhone() {
  phoneSeq += 1;
  return `0812000${String(phoneSeq).padStart(5, '0')}`;
}

export function book(body, { phone } = {}) {
  return api()
    .post('/api/bookings')
    .send({ customer_name: 'Dummy Test', customer_phone: phone ?? nextPhone(), ...body });
}

const tokens = {};
export async function token(role) {
  if (tokens[role]) return tokens[role];
  const cred =
    role === 'owner'
      ? { email: 'owner@oldvibescam.test', password: 'owner12345' }
      : { email: 'karyawan@oldvibescam.test', password: 'karyawan12345' };
  const res = await api().post('/api/auth/login').send(cred);
  tokens[role] = res.body.token;
  return tokens[role];
}

export async function asRole(role) {
  const t = await token(role);
  const wrap = (method) => (url) => api()[method](url).set('Authorization', `Bearer ${t}`);
  return { get: wrap('get'), post: wrap('post'), patch: wrap('patch'), put: wrap('put'), delete: wrap('delete') };
}
