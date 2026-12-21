import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { createApi } from './server/api.js';
import vercel from './vercel.json' with { type: 'json' };

// Serves /api from `npm run dev` and `npm run preview`, as Vercel does online.
function localApi(options) {
  const api = createApi(options);
  const use = (server) => {
    server.middlewares.use((req, res, next) => (req.url.startsWith('/api/') ? api(req, res) : next()));
  };
  return { name: 'local-api', configureServer: use, configurePreviewServer: use };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ''); // .env.local, plus real environment variables
  const db = env.DATABASE_URL
    ? { url: env.DATABASE_URL }
    : { file: env.FINANCE_DB || fileURLToPath(new URL('./data/finance.sqlite', import.meta.url)) };
  return {
    plugins: [react(), localApi({ db, passwordHash: env.PASSWORD_HASH, totpSecret: env.TOTP_SECRET })],
    server: { watch: { ignored: ['**/data/**'] } },
    // The same security headers as online, so problems show up here first.
    preview: { headers: Object.fromEntries(vercel.headers[0].headers.filter((h) => h.key !== 'Strict-Transport-Security').map((h) => [h.key, h.value])) },
  };
});
