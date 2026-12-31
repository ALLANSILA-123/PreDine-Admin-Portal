# PreDine

PreDine is a TypeScript/Express administrator portal backed by MySQL. The
frontend server hosts the built Vite app and API on the same origin. The API
can also run independently for development.

## Local development

Install dependencies in both project folders, then run `npm run dev` from
`predine-frontend`. The portal is served on port `3000`; the API can be started
separately from `predine-backend` on port `3001`. Local defaults use MySQL at
`127.0.0.1:3306` with the `root` account and no password. These defaults are
for local development only.

On first local startup, the app seeds the demo administrator:
`dana.mercer@predine.ke` / `PreDine@2026`. Do not use this account in production.
Public registration is available in development.

Existing JSON data is imported only when the MySQL `app_state` table is empty.
In development, standalone mode defaults to `predine-backend/data/store.json`
and the frontend server defaults to `predine-frontend/data/store.json`. In
production, no JSON file is imported unless `PREDINE_LEGACY_DATA_FILE` (or
`PREDINE_DATA_FILE`) explicitly names one.

## Production deployment

Use Node.js 22.12 or newer and a managed MySQL instance. Create the database
and a dedicated database user before deploying. Grant that user access only to
the PreDine database, including `SELECT`, `INSERT`, `UPDATE`, `DELETE`,
`CREATE`, `ALTER`, and `INDEX` for startup schema initialization. Do not use
the MySQL `root` account.

Configure these values in the hosting provider's secret/environment settings:

- `NODE_ENV=production`
- `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE`
- `MYSQL_SSL=true`; set `MYSQL_SSL_CA` to the provider's trusted CA bundle path
  when it is not already in the Node.js trust store.
- `INITIAL_ADMIN_NAME`, `INITIAL_ADMIN_EMAIL`, `INITIAL_ADMIN_PASSWORD` for a
  brand-new database. Use a unique password of at least 16 characters. These
  values are only used when initializing the first application state.
- `ALLOW_PUBLIC_REGISTRATION=false` (the production default)
- `TRUST_PROXY_HOPS=1` only when there is exactly one trusted reverse proxy in
  front of the app; otherwise leave it at `0`.
- `VITE_PUBLIC_REGISTRATION_ENABLED=false` at frontend build time. Enable
  public registration only if it is also deliberately enabled in the backend.

Create the frontend production bundle with `npm run build` from
`predine-frontend`. Start the site with `npm start` from that folder, behind an
HTTPS-terminating reverse proxy. The runtime needs both project folders and
their production dependencies. `/api/health` checks MySQL readiness and returns
HTTP 503 if the database is unavailable. Run one app instance: login sessions
and rate-limit counters are currently process-local.

Do not migrate demo credentials or sample data into production. Startup fails
if it detects the known default demo password. Back up the MySQL database
regularly and test restoring those backups before launch.

## Current integration scope

This repository implements the administrator dashboard and its data
management API. It does not currently connect to a student ordering system or
payment-provider APIs; gateway connection checks are intentionally reported as
not implemented rather than shown as successful. Connect and test those
external systems before using the portal for live orders or payment operations.

## API

All application endpoints are under `/api`. `/api/health` is public; account
registration, login, logout, and current-session endpoints are under
`/api/auth`. Menu items, gateways, order status, and the authenticated
`/api/bootstrap` endpoint provide dashboard data and operations.
