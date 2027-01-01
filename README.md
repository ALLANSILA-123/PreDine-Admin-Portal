# PreDine Admin

The PreDine backend serves the Admin portal at `/`, its standalone Serving
Counter at `/counter`, and the UniCafe student app at `/cafe/`.

Configure `predine-backend/.env` with the PreDine and UniCafe MySQL settings,
the existing UniCafe `QR_TOKEN_KEY`, and M-Pesa credentials when live payments
are enabled. The Cafe frontend and its legacy uploads are loaded from the
sibling `cafeteria-system` repository by default; set `CAFE_FRONTEND_DIR` or
`LEGACY_CAFE_UPLOADS_DIR` if deployment paths differ.

Run `npm run start:all` from this repository root to build the Admin frontend
and start the unified Node.js server on port `3001`.
