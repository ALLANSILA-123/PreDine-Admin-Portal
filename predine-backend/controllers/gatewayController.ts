import type { RequestHandler } from 'express';
import { Store } from '../models/store';

export function createGatewayController(store: Store) {
  const update: RequestHandler = (request, response) => {
    const gateway = store.data.gateways.find((item) => item.id === request.params.id);
    if (!gateway) {
      response.status(404).json({ error: 'Gateway not found.' });
      return;
    }
    Object.assign(gateway, request.body);
    store.save();
    response.json(gateway);
  };

  const test: RequestHandler = (request, response) => {
    const gateway = store.data.gateways.find((item) => item.id === request.params.id);
    if (!gateway) {
      response.status(404).json({ error: 'Gateway not found.' });
      return;
    }
    gateway.lastChecked = new Date().toISOString();
    store.save();
    response.json(gateway);
  };

  return { update, test };
}
