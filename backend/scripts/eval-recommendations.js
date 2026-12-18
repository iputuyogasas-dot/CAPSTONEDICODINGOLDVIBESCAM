/**
 * T-113 — Evaluasi relevansi rekomendasi pada 10 skenario uji (PRD 4.3: >= 8/10 relevan).
 * Menjalankan engine v1 terhadap DB, mengecek harapan tim secara otomatis, lalu menulis
 * DOCS/evaluasi-rekomendasi.md dengan kolom "Penilaian owner" untuk diisi saat uji bersama UMKM.
 *   node scripts/eval-recommendations.js
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sequelize } from '../src/db/index.js';
import { recommend } from '../src/services/recommendation.service.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.resolve(here, '../../DOCS/evaluasi-rekomendasi.md');

const P = (o = {}) => ({ type: 'any', needs_video: false, beginner_friendly: false, ...o });
const D = (qty24, qty6) => ({ qty_24h: qty24, qty_6h: qty6 });

// expect: daftar nama yang boleh jadi #1 (top1) atau harus ada di top-3 (top3)
const SCENARIOS = [
  { label: 'Foto instan, Rp50rb, 24 jam (PRD 15)', req: { purpose: 'foto-instan', budget: 50000, duration: D(1, 0), preferences: P() }, top1: ['Fujifilm Instax Mini Evo'] },
  { label: 'Wisuda, Rp60rb, 6 jam, pemula (contoh PRD)', req: { purpose: 'wisuda', budget: 60000, duration: D(0, 1), preferences: P({ beginner_friendly: true }) }, top1: ['Canon EOS M10', 'Fujifilm X-A3'] },
  { label: 'Wisuda, Rp100rb, 24 jam', req: { purpose: 'wisuda', budget: 100000, duration: D(1, 0), preferences: P() }, top1: ['Canon EOS M10', 'Fujifilm X-A3'] },
  { label: 'Daily / vintage, Rp45rb, 24 jam', req: { purpose: 'vintage', budget: 45000, duration: D(1, 0), preferences: P() }, top1: ['Canon IXUS 125 HS', 'Canon IXUS 230 HS', 'Sony Cyber-shot DSC-W810', 'Nikon Coolpix S6400'] },
  { label: 'Konser, Rp50rb, 24 jam', req: { purpose: 'konser', budget: 50000, duration: D(1, 0), preferences: P() }, top1: ['Nikon Coolpix S6400'] },
  { label: 'Konten / vlog, Rp90rb, 24 jam, butuh video', req: { purpose: 'konten-vlog', budget: 90000, duration: D(1, 0), preferences: P({ needs_video: true }) }, top1: ['Canon EOS M10', 'Fujifilm X-A3'] },
  { label: 'Acara sekolah, Rp45rb, 24 jam, pemula', req: { purpose: 'acara-sekolah', budget: 45000, duration: D(1, 0), preferences: P({ beginner_friendly: true }) }, top1: ['Canon IXUS 125 HS', 'Canon IXUS 230 HS', 'Sony Cyber-shot DSC-W810', 'Nikon Coolpix S6400'] },
  { label: 'Travel, Rp100rb, 2 × 24 jam', req: { purpose: 'travel', budget: 100000, duration: D(2, 0), preferences: P() }, top3: ['Nikon Coolpix S6400'] },
  { label: 'Kegiatan kampus, Rp40rb, 24 jam (budget minim)', req: { purpose: 'kegiatan-kampus', budget: 40000, duration: D(1, 0), preferences: P() }, top3: ['Sony Cyber-shot DSC-W810'] },
  { label: 'Wisuda, Rp140rb, 24 + 6 jam (kombinasi)', req: { purpose: 'wisuda', budget: 140000, duration: D(1, 1), preferences: P() }, top1: ['Canon EOS M10', 'Fujifilm X-A3'] },
];

try {
  const rows = [];
  let pass = 0;
  for (const [i, s] of SCENARIOS.entries()) {
    const r = await recommend(s.req, { engine: 'v1' });
    const names = r.results.map((x) => x.name);
    const ok = s.top1 ? s.top1.includes(names[0]) : s.top3.every((n) => names.includes(n));
    if (ok) pass++;
    rows.push({
      no: i + 1,
      label: s.label,
      top: names.length ? names.map((n, k) => `${k + 1}. ${n} (${r.results[k].score})`).join('<br>') : `_(kosong)_ ${r.suggestions.map((x) => x.message).join('; ')}`,
      expect: s.top1 ? `#1 ∈ {${s.top1.join(', ')}}` : `top-3 memuat ${s.top3.join(', ')}`,
      ok,
    });
    console.log(`${ok ? '✓' : '✗'} ${i + 1}. ${s.label} -> ${names.join(', ') || '(kosong)'}`);
  }
  console.log(`\nCek otomatis: ${pass}/${SCENARIOS.length} sesuai harapan tim`);

  const md = [
    '# Evaluasi Relevansi Rekomendasi (T-113)',
    '',
    `> Dibuat otomatis oleh \`backend/scripts/eval-recommendations.js\` pada ${new Date().toISOString().slice(0, 10)} (engine v1).`,
    '> Target PRD 4.3: **≥ 8 dari 10** skenario dinilai relevan oleh owner.',
    '> Kolom "Penilaian owner" diisi saat uji bersama UMKM (minggu 4).',
    '',
    `**Cek otomatis terhadap harapan tim: ${pass}/${SCENARIOS.length}**`,
    '',
    '| # | Skenario | Top-3 hasil (skor) | Harapan tim | Cek otomatis | Penilaian owner (Relevan / Tidak) | Catatan owner |',
    '|---|---|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.no} | ${r.label} | ${r.top} | ${r.expect} | ${r.ok ? '✅' : '❌'} |  |  |`),
    '',
    'Total dinilai relevan oleh owner: ___ / 10',
    '',
  ].join('\n');
  fs.writeFileSync(OUT, md);
  console.log(`-> ${OUT}`);
  process.exitCode = pass >= 8 ? 0 : 1;
} finally {
  await sequelize.close();
}
