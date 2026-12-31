import 'dotenv/config';
import express from 'express';
import { getStorePath, port } from './config/config';
import { createApiRouter } from './routes/api';

const app = express();

async function start() {
  app.use('/api', await createApiRouter(getStorePath()));
  app.listen(port, '0.0.0.0', () => {
    console.log(`PreDine API listening on http://0.0.0.0:${port}`);
  });
}

void start();
