import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getAutoNotifyStatus,
  handleAutoNotifyRequest,
} from './src/lib/autoNotifyServer.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

for (const envFile of ['.env.local', '.env']) {
  const fullPath = path.resolve(__dirname, envFile);
  if (fs.existsSync(fullPath)) {
    try {
      (process as unknown as { loadEnvFile?: (p: string) => void }).loadEnvFile?.(fullPath);
    } catch {
      // Ignore malformed env file
    }
  }
}

const PORT = Number(process.env.PORT || 3000);
const distDir = path.resolve(__dirname, 'dist');
const forceDev = process.argv.includes('--dev');
const IS_PROD =
  process.env.NODE_ENV === 'production' ||
  (!forceDev && fs.existsSync(path.join(distDir, 'index.html')));

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '256kb' }));
  app.use((err: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === 'object' && 'type' in err && (err as { type?: string }).type === 'entity.too.large') {
      res.status(413).json({ ok: false, error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ ok: false, error: 'Invalid JSON request body.' });
      return;
    }
    next(err);
  });

  app.get('/api/auto-notify/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getAutoNotifyStatus(process.env));
  });

  app.post('/api/auto-notify', async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const result = await handleAutoNotifyRequest({
      authorizationHeader: req.headers.authorization,
      rawBody: req.body,
      env: process.env,
    });
    res.status(result.status).json(result.body);
  });

  const httpServer = http.createServer(app);

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir, { index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Salmikkhang server running on http://0.0.0.0:${PORT}`);
  });
}

void createServer();
