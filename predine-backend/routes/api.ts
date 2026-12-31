import express from 'express';
import type { ErrorRequestHandler } from 'express';
import { createAuthController } from '../controllers/authController';
import { createGatewayController } from '../controllers/gatewayController';
import { createMenuController } from '../controllers/menuController';
import { createOrderController } from '../controllers/orderController';
import { requireAuth } from '../middleware/auth';
import { Store } from '../models/store';

export async function createApiRouter(storePath: string): Promise<express.Router> {
  const router = express.Router();
  const store = await Store.create(storePath);
  const auth = createAuthController(store);
  const menu = createMenuController(store);
  const gateways = createGatewayController(store);
  const orders = createOrderController(store);

  router.use(express.json({ limit: '2mb' }));
  router.get('/health', (_request, response) => response.json({ status: 'ok' }));

  router.post('/auth/register', auth.register);
  router.post('/auth/login', auth.login);
  router.post('/auth/logout', auth.logout);
  router.get('/auth/me', auth.me);
  router.put('/auth/profile', requireAuth(store), auth.updateProfile);

  router.get('/bootstrap', requireAuth(store), (_request, response) => {
    response.json({
      menuItems: store.data.menuItems,
      orders: store.data.orders,
      gateways: store.data.gateways,
    });
  });

  router.post('/menu-items', requireAuth(store), menu.create);
  router.put('/menu-items/:id', requireAuth(store), menu.replace);
  router.patch('/menu-items/:id', requireAuth(store), menu.update);
  router.delete('/menu-items/:id', requireAuth(store), menu.remove);

  router.put('/gateways/:id', requireAuth(store), gateways.update);
  router.patch('/gateways/:id/test', requireAuth(store), gateways.test);
  router.patch('/orders/:id/status', requireAuth(store), orders.updateStatus);

  const handleErrors: ErrorRequestHandler = (error, _request, response, _next) => {
    if (error instanceof SyntaxError && 'body' in error) {
      response.status(400).json({ error: 'Request body must be valid JSON.' });
      return;
    }
    console.error('PreDine API error:', error);
    response.status(500).json({ error: 'An unexpected server error occurred.' });
  };
  router.use(handleErrors);

  return router;
}
