import type { RequestHandler } from 'express';
import type { MenuItem } from '../../predine-frontend/src/types';
import { Store } from '../models/store';

export function createMenuController(store: Store) {
  const create: RequestHandler = async (request, response, next) => {
    try {
    const item = request.body as MenuItem;
    if (!item || typeof item.id !== 'string' || !item.id || typeof item.name !== 'string' || !item.name.trim()) {
      response.status(400).json({ error: 'A menu item ID and name are required.' });
      return;
    }
    if (store.data.menuItems.some((existing) => existing.id === item.id)) {
      response.status(409).json({ error: 'A menu item already exists with this ID.' });
      return;
    }
    const saved = { ...item, hall: 'Main Cafeteria' as const };
    store.data.menuItems.unshift(saved);
    await store.save();
    response.status(201).json(saved);
    } catch (error) {
      next(error);
    }
  };

  const replace: RequestHandler = async (request, response, next) => {
    try {
    const index = store.data.menuItems.findIndex((item) => item.id === request.params.id);
    if (index === -1) {
      response.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const item = request.body as MenuItem;
    if (!item || typeof item.name !== 'string' || !item.name.trim()) {
      response.status(400).json({ error: 'A menu item name is required.' });
      return;
    }
    store.data.menuItems[index] = {
      ...item,
      id: request.params.id,
      hall: 'Main Cafeteria',
    };
    await store.save();
    response.json(store.data.menuItems[index]);
    } catch (error) {
      next(error);
    }
  };

  const update: RequestHandler = async (request, response, next) => {
    try {
    const item = store.data.menuItems.find((entry) => entry.id === request.params.id);
    if (!item) {
      response.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const updates: unknown = request.body;
    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      response.status(400).json({ error: 'Menu item changes must be an object.' });
      return;
    }
    const fields = Object.keys(updates);
    if (
      fields.length === 0
      || fields.some((field) => !['available', 'stock'].includes(field))
    ) {
      response.status(400).json({ error: 'Only availability and stock can be changed here.' });
      return;
    }
    const patch = updates as Record<string, unknown>;
    if ('available' in patch && typeof patch.available !== 'boolean') {
      response.status(400).json({ error: 'available must be a boolean.' });
      return;
    }
    if (
      'stock' in patch
      && (typeof patch.stock !== 'number' || !Number.isInteger(patch.stock) || patch.stock < 0)
    ) {
      response.status(400).json({ error: 'stock must be a non-negative integer.' });
      return;
    }
    Object.assign(item, patch);
    item.hall = 'Main Cafeteria';
    await store.save();
    response.json(item);
    } catch (error) {
      next(error);
    }
  };

  const remove: RequestHandler = async (request, response, next) => {
    try {
    const index = store.data.menuItems.findIndex((item) => item.id === request.params.id);
    if (index === -1) {
      response.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    const [removed] = store.data.menuItems.splice(index, 1);
    await store.save();
    response.json(removed);
    } catch (error) {
      next(error);
    }
  };

  return { create, replace, update, remove };
}
