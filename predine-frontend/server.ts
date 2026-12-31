import 'dotenv/config';
import path from 'node:path';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { createApiRouter } from '../predine-backend/routes/api';

const app = express();
const port = Number(process.env.PORT || 3000);
const projectRoot = process.cwd();
const storePath = path.join(projectRoot, 'data', 'store.json');

async function start() {
  app.use('/api', await createApiRouter(storePath));
  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(path.join(projectRoot, 'dist')));
    app.get('*', (_request, response) => {
      response.sendFile(path.join(projectRoot, 'dist', 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      root: projectRoot,
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`PreDine server listening on http://0.0.0.0:${port}`);
  });
}

void start();
