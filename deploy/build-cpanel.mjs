/**
 * Membuat paket siap upload untuk Jagoan Hosting (cPanel "Setup Node.js App").
 *
 *   node deploy/build-cpanel.mjs
 *
 * Hasil: deploy/dist/oldvibescam-cpanel.zip berisi
 *   oldvibescam/backend/             -> Application root di cPanel (startup file: app.cjs)
 *   oldvibescam/frontend/dist/       -> website hasil build Vite (disajikan oleh backend)
 *   oldvibescam/data-science/data/synthetic/  -> riwayat booking dummy untuk demo Analitik (opsional)
 *
 * Tidak ikut: node_modules (diinstal di server), .env (berisi rahasia), tests, foto upload lokal.
 * Panduan lengkap: DOCS/deploy-jagoan.md
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'deploy', 'dist');
const STAGE = path.join(OUT, 'oldvibescam');
const ZIP = path.join(OUT, 'oldvibescam-cpanel.zip');

const SKIP_BACKEND = new Set(['node_modules', 'tests', 'coverage', 'uploads', '.env', 'vitest.config.js']);

function copyDir(src, dest, skip = () => false) {
  fs.mkdirSync(dest, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, e.name);
    if (skip(e.name, from)) continue;
    const to = path.join(dest, e.name);
    if (e.isDirectory()) copyDir(from, to, skip);
    else fs.copyFileSync(from, to);
  }
}

function step(msg) {
  console.log(`\n▶ ${msg}`);
}

step('Build frontend (API & real-time di domain yang sama)');
execSync('npm run build', {
  cwd: path.join(ROOT, 'frontend'),
  stdio: 'inherit',
  env: { ...process.env, VITE_API_URL: '/api', VITE_SOCKET_URL: '' },
});

step('Menyusun folder paket');
fs.rmSync(OUT, { recursive: true, force: true });
copyDir(path.join(ROOT, 'backend'), path.join(STAGE, 'backend'), (name, from) => {
  const top = path.relative(path.join(ROOT, 'backend'), from).split(path.sep)[0];
  // .env asli tidak ikut; template (.env.example, .env.cpanel.example) ikut
  return SKIP_BACKEND.has(top) || (/^\.env(\.|$)/.test(name) && !name.endsWith('.example'));
});
fs.mkdirSync(path.join(STAGE, 'backend', 'uploads', 'cameras'), { recursive: true });
fs.writeFileSync(path.join(STAGE, 'backend', 'uploads', '.gitkeep'), '');
copyDir(path.join(ROOT, 'frontend', 'dist'), path.join(STAGE, 'frontend', 'dist'));
copyDir(
  path.join(ROOT, 'data-science', 'data', 'synthetic'),
  path.join(STAGE, 'data-science', 'data', 'synthetic'),
  (name) => !name.endsWith('.csv'),
);

step('Membuat ZIP');
if (process.platform === 'win32') {
  // tar bawaan Windows (bsdtar) bisa menulis zip; tar milik Git Bash tidak
  const tar = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe');
  execSync(`"${tar}" -a -c -f "${ZIP}" -C "${OUT}" oldvibescam`, { stdio: 'inherit' });
} else {
  execSync(`zip -qr "${ZIP}" oldvibescam`, { cwd: OUT, stdio: 'inherit' });
}

const mb = (fs.statSync(ZIP).size / 1024 / 1024).toFixed(1);
console.log(`\n✔ Selesai: ${path.relative(ROOT, ZIP)} (${mb} MB)`);
console.log('  Upload ke File Manager cPanel, extract di folder home, lalu ikuti DOCS/deploy-jagoan.md');
