import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Geliştirmede Vercel fonksiyonu yok; /api/schedule'ı aynı handler ile yerelde servis et.
const devApi = {
  name: 'dev-api',
  configureServer(server) {
    server.middlewares.use('/api/schedule', async (req, res) => {
      const { default: handler } = await server.ssrLoadModule('/api/schedule.js');
      req.url = '/api/schedule' + req.url; // middleware öneki keser
      handler(req, res);
    });
  },
};

export default defineConfig({ plugins: [react(), tailwindcss(), devApi] });
