# PreDine backend

The backend is a TypeScript/Express API. Its routes are mounted by the frontend
development/production server, and the same API can also run as a standalone
service.

## Run the standalone API

Install dependencies in both `predine-backend` and `predine-frontend`, then run
`npm run dev` from this folder. The API listens on port `3001` by default.
Set `PORT` to change the port. Configure MySQL with `MYSQL_HOST`, `MYSQL_PORT`,
`MYSQL_USER`, `MYSQL_PASSWORD`, and `MYSQL_DATABASE` (defaults to `127.0.0.1`,
`3306`, `root`, no password, and `predine`).

On first startup, existing JSON data is migrated automatically. The legacy
JSON path can be set with `PREDINE_LEGACY_DATA_FILE` or `PREDINE_DATA_FILE`.
By default, standalone mode reads `predine-backend/data/store.json`.

The frontend server uses the same API routes and continues to use
`predine-frontend/data/store.json`; start it with `npm run dev` from
`predine-frontend`.

When a store file is first created, the demo administrator is
`dana.mercer@predine.ke` with password `PreDine@2026`.

## API

All application endpoints are under `/api`. `/api/health` is public; account
registration, login, logout, and current-session endpoints are under
`/api/auth`. Menu items, gateways, order status, and the authenticated
`/api/bootstrap` endpoint provide the dashboard data and operations.
