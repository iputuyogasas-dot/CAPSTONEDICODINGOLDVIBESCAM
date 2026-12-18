import http from 'node:http';
import { env } from './config/env.js';
import { createApp } from './app.js';
import { attachSocket } from './realtime/socket.js';
import { startJobs } from './jobs/index.js';
import { sequelize } from './db/index.js';

const app = createApp();
const server = http.createServer(app);
const io = attachSocket(server);
const jobs = env.cronEnabled ? startJobs() : null;

server.listen(env.port, () => {
  console.log(`[server] berjalan di http://localhost:${env.port} (${env.nodeEnv})`);
  if (jobs) console.log('[cron] penjadwal aktif (tiap 5 menit, Asia/Jakarta)');
});

function shutdown(signal) {
  console.log(`[server] ${signal} diterima, mematikan server...`);
  jobs?.stop();
  io.close();
  server.close(async () => {
    await sequelize.close().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
