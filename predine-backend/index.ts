import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import { getStorePath, getTrustProxyHops, port } from './config/config';
import { createApi } from './routes/api';

const app = express();

async function start() {
  const api = await createApi(getStorePath());
  app.set('trust proxy', getTrustProxyHops());
  app.use(helmet());
  app.use('/api', api.router);
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`PreDine API listening on http://0.0.0.0:${port}`);
  });

  let stopping = false;
  const shutdown = () => {
    if (stopping) return;
    stopping = true;
    server.close((error) => {
      if (error) console.error('PreDine API shutdown error:', error);
      void api.close().catch((closeError: unknown) => {
        console.error('PreDine database shutdown error:', closeError);
        process.exitCode = 1;
      });
    });
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

void start().catch((error: unknown) => {
  console.error('PreDine API failed to start:', error);
  process.exitCode = 1;
});
