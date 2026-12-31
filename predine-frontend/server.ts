import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { createServer as createViteServer } from 'vite';
import { getPort, getStorePath, getTrustProxyHops } from '../predine-backend/config/config';
import { createApi } from '../predine-backend/routes/api';

const app = express();
const port = getPort(3000);
const projectRoot = process.cwd();
const storePath = getStorePath();

async function start() {
  const api = await createApi(storePath);
  app.set('trust proxy', getTrustProxyHops());
  app.use(helmet({
    contentSecurityPolicy: process.env.NODE_ENV === 'production' ? undefined : false,
  }));
  app.use('/api', api.router);
  let vite: Awaited<ReturnType<typeof createViteServer>> | undefined;
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(projectRoot, 'dist')));
    app.get('*', (_request, response) => {
      response.sendFile(path.join(projectRoot, 'dist', 'index.html'));
    });
  } else {
    vite = await createViteServer({
      root: projectRoot,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`PreDine server listening on http://0.0.0.0:${port}`);
  });

  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    server.close((error) => {
      if (error) console.error('PreDine server shutdown error:', error);
      void (async () => {
        await vite?.close();
        await api.close();
      })().catch((closeError: unknown) => {
        console.error('PreDine shutdown error:', closeError);
        process.exitCode = 1;
      });
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

void start().catch((error: unknown) => {
  console.error('PreDine server failed to start:', error);
  process.exitCode = 1;
});
