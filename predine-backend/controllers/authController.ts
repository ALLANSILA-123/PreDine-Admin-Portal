import type { RequestHandler } from 'express';
import {
  authenticatedOperator,
  clearSessionCookie,
  getSessionOperator,
  publicOperator,
  setSessionCookie,
} from '../middleware/auth';
import {
  isPublicRegistrationEnabled,
} from '../config/config';
import {
  Store,
  createPasswordCredentials,
  verifyPassword,
  type StoredOperator,
} from '../models/store';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createAuthController(store: Store) {
  const register: RequestHandler = async (request, response, next) => {
    try {
    if (!isPublicRegistrationEnabled()) {
      response.status(403).json({ error: 'Public account registration is disabled.' });
      return;
    }
    const name = String(request.body?.name || '').trim();
    const email = String(request.body?.email || '').trim().toLowerCase();
    const password = String(request.body?.password || '');
    if (name.length < 2) {
      response.status(400).json({ error: 'Enter your full name.' });
      return;
    }
    if (!emailPattern.test(email)) {
      response.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password.length < 8) {
      response.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (store.data.operators.some((operator) => operator.email.toLowerCase() === email)) {
      response.status(409).json({ error: 'An account already exists with this email.' });
      return;
    }

    const operator: StoredOperator = {
      name,
      email,
      role: 'Diner Administrator',
      location: 'Main Cafeteria',
      ...await createPasswordCredentials(password),
    };
    store.data.operators.push(operator);
    await store.save();
    setSessionCookie(response, await store.createSession(email));
    response.status(201).json(publicOperator(operator));
    } catch (error) {
      next(error);
    }
  };

  const login: RequestHandler = async (request, response, next) => {
    try {
    const email = String(request.body?.email || '').trim().toLowerCase();
    const password = String(request.body?.password || '');
    const operator = store.data.operators.find((item) => item.email.toLowerCase() === email);
    if (!operator || !await verifyPassword(password, operator)) {
      response.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    setSessionCookie(response, await store.createSession(email));
    response.json(publicOperator(operator));
    } catch (error) {
      next(error);
    }
  };

  const logout: RequestHandler = async (request, response, next) => {
    try {
    const token = request.headers.cookie
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('predine_session='))
      ?.slice('predine_session='.length);
    if (token) await store.deleteSession(decodeURIComponent(token));
    clearSessionCookie(response);
    response.status(204).end();
    } catch (error) {
      next(error);
    }
  };

  const me: RequestHandler = (request, response) => {
    const operator = getSessionOperator(store, request);
    if (!operator) {
      response.status(401).json({ error: 'Please sign in.' });
      return;
    }
    response.json(publicOperator(operator));
  };

  const updateProfile: RequestHandler = async (request, response, next) => {
    try {
    const operator = authenticatedOperator(response);
    const name = String(request.body?.name || '').trim();
    const email = String(request.body?.email || '').trim().toLowerCase();
    const password = request.body?.password ? String(request.body.password) : '';
    if (name.length < 2) {
      response.status(400).json({ error: 'Enter a full name.' });
      return;
    }
    if (!emailPattern.test(email)) {
      response.status(400).json({ error: 'Enter a valid email address.' });
      return;
    }
    if (password && password.length < 8) {
      response.status(400).json({ error: 'Password must be at least 8 characters.' });
      return;
    }
    if (store.data.operators.some((item) => item !== operator && item.email.toLowerCase() === email)) {
      response.status(409).json({ error: 'An account already uses that email.' });
      return;
    }

    const oldEmail = operator.email;
    operator.name = name;
    operator.email = email;
    operator.profileColor = String(request.body?.profileColor || operator.profileColor || '#EEF2F6');
    if (password) Object.assign(operator, await createPasswordCredentials(password));
    await store.updateSessionEmail(oldEmail, email);
    await store.save();
    response.json(publicOperator(operator));
    } catch (error) {
      next(error);
    }
  };

  return { register, login, logout, me, updateProfile };
}
