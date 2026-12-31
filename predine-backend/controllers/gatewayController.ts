import type { RequestHandler } from 'express';
import { Store } from '../models/store';

export function createGatewayController(store: Store) {
  const update: RequestHandler = async (request, response, next) => {
    try {
    const gateway = store.data.gateways.find((item) => item.id === request.params.id);
    if (!gateway) {
      response.status(404).json({ error: 'Gateway not found.' });
      return;
    }
    Object.assign(gateway, request.body);
    await store.save();
    response.json(gateway);
    } catch (error) {
      next(error);
    }
  };

  const test: RequestHandler = async (request, response, next) => {
    try {
    const gateway = store.data.gateways.find((item) => item.id === request.params.id);
    if (!gateway) {
      response.status(404).json({ error: 'Gateway not found.' });
      return;
    }
    gateway.lastChecked = new Date().toISOString();
    await store.save();
    response.json(gateway);
    } catch (error) {
      next(error);
    }
  };

  return { update, test };
}
