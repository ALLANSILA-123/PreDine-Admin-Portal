import type { RequestHandler } from 'express';
import type { OrderStatus } from '../../predine-frontend/src/types';
import { Store } from '../models/store';

const orderStatuses: OrderStatus[] = [
  'pending',
  'preparing',
  'ready',
  'completed',
  'cancelled',
];

export function createOrderController(store: Store) {
  const updateStatus: RequestHandler = async (request, response, next) => {
    try {
    const order = store.data.orders.find((item) => item.id === request.params.id);
    if (!order) {
      response.status(404).json({ error: 'Order not found.' });
      return;
    }
    const status = request.body?.status;
    if (!orderStatuses.includes(status)) {
      response.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    order.status = status;
    await store.save();
    response.json(order);
    } catch (error) {
      next(error);
    }
  };

  return { updateStatus };
}
