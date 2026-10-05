# Looply

React + Vite marketplace with an Express API and PostgreSQL persistence. Buy, Swap and Swap + Cash use real listings, accounts, offers and orders. The existing fashion scene remains exclusive to the homepage.

## Local development

Use Node 24 and npm. Install with `npm ci`, then optionally copy `.env.example` to `.env`. Open two terminals in this directory:

```sh
npm run server
```

```sh
npm run dev
```

Visit **http://127.0.0.1:5173/**. Vite proxies `/api` and `/uploads` to `127.0.0.1:3001`. Use that exact origin, or update `APP_ORIGIN` when changing the frontend URL. `npm run dev` starts the actual frontend server. PHP and XAMPP are no longer required.

Without `DATABASE_URL`, development uses PGlite: actual PostgreSQL running locally with disk storage in `.data/postgres`. Accounts, sessions and marketplace data survive restart. It is single-process development storage, not an array or browser database. A generated local authentication secret persists in `.data/auth-secret`. No demo users or listings are automatically imported. Register and upload listings to begin.

Migrations run transactionally on startup and are tracked in `schema_migrations`. `npm run db:migrate` also applies them; stop the local API first because only one process can open the PGlite directory.

## Deployment

```sh
npm run build
npm start
```

Express serves `dist/`, API and uploads from one origin. Set `NODE_ENV=production`, a real PostgreSQL `DATABASE_URL`, HTTPS `APP_ORIGIN`, and a random `AUTH_SECRET` of at least 32 characters. Production rejects missing server PostgreSQL or an insecure origin. Configure `PG_SSL` and `TRUST_PROXY_HOPS` for your database and exact trusted proxy topology. TLS termination belongs at the proxy. Bind `HOST` for deployment; the default is loopback.

Back up PostgreSQL and `.data/uploads` together. Keep `AUTH_SECRET` stable across restarts/workers. Production currently assumes shared persistent uploads and one API process for in-process rate limits; multiple instances require shared storage and distributed limits. Never put secrets in `VITE_*`. `.env`, local data and builds are ignored by Git. `.env.example` lists all settings.

## Original data and upstream

Original MySQL `database/looply.sql` contains two demo users and four items, without the transaction tables referenced by upstream PHP. It is preserved. `docs/upstream-comparison.md` records the inspected commit, recovered behavior/assets and intentional differences. Upstream was fetched, never merged.

Import existing useful users/items explicitly into an **empty target**:

```sh
npm run db:import -- --dump database/looply.sql
npm run db:import -- path/to/export.json
```

Alternatively set `LEGACY_MYSQL_URL` and run `npm run db:import` with no arguments. The importer reads a consistent snapshot without modifying the source, preserves integer IDs, bcrypt hashes, ownership, prices, states and timestamps, and resequences PostgreSQL identifiers. Legacy accounts receive `legacy_ID` usernames. JSON exports must contain only `users` and `items` arrays using original column names. SQL import supports ordinary literal INSERT values; use JSON for other formats. Sources with additional tables are rejected so history is never silently discarded. Back up and inspect a live source before migration. No running MySQL source was available here; the supplied SQL import is verified.

Copy additional original local images into `public/legacy-assets` before importing. Two upstream uploads are retained there. `/Looply/assets/uploads/name` paths translate to `/legacy-assets/name`; remote HTTPS URLs remain. Imports refuse unsafe paths and conflicting/nonempty targets. Stop PGlite's API before importing. Importing the bundled demo SQL is optional and creates its original accounts; ordinary startup does not do this.

## Marketplace behavior

- Persistent bcrypt authentication, opaque HttpOnly SameSite cookies, session-bound CSRF and origin checks protect private actions. Public profiles exclude private account details.
- Owned listings support uploads, editing, drafts and archive. Uploads decode JPEG/PNG/WebP, reject animated/unsupported files, enforce four files at 5 MB each, and re-encode metadata-free WebP up to 1600px. Archive retains history.
- Catalog search, category, condition, transaction type, price bounds, sorting and pagination query PostgreSQL. Likes and saves persist per account. Profiles/counts use real records.
- Offers reference two real owned listings and optional integer rupiah cash. Recipients accept/reject; offerers can cancel pending offers. Acceptance atomically reserves both items and rejects competing offers. Pure swaps require both participants to confirm receipt.
- Checkout snapshots the server price and atomically reserves an available listing. Repeated checkout returns the same active order. Payment-required orders cannot complete before trusted confirmation. Both participants confirm receipt to finish. History is private to participants.
- Unpaid orders can be cancelled before submission to the provider, releasing reservations. After submission, use provider reconciliation. Confirmed or uncertain payments cannot be cancelled by a browser claim. Pickup/shipping arrangements are handled between participants; automated delivery, shipping charges and seller payouts are outside this implementation.

## Midtrans Sandbox

Set `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` and leave `MIDTRANS_IS_PRODUCTION=false`. Restart the server after changing keys. No credentials are bundled. Missing configuration returns a clear 503 and leaves orders unpaid. Pure swap still works.

The buyer's payment action submits the backend's order ID/amount to Snap, stores the token/redirect URL, and opens Midtrans's hosted payment page. Configure the Sandbox dashboard notification URL to a publicly reachable HTTPS endpoint:

```text
https://your-origin/api/payments/webhook
```

The endpoint verifies SHA512 signatures, independently retrieves current provider status, checks order ID/currency/amount, and applies idempotent transactional updates. A return URL or browser success message never marks an order paid. Stale events cannot downgrade paid/failed states. Expiry/failure releases unpaid reservations; late settlement after release is rejected for manual provider reconciliation. Refund notifications retain sold/swapped item state. Refund initiation and payout automation are not implemented.

Snap page/payment expiry is 30 minutes from submission. Status lookup can have no payment status until a method is selected; the order stays unpaid. A definite provider validation/auth rejection permits retry/cancellation. Network timeouts or ambiguous failures block duplicate requests and require checking Midtrans before resolution. Abandoned Snap pages without a Core API status also require operator reconciliation; local timers never release uncertain payments.

Integration follows [backend integration](https://docs.midtrans.com/reference/backend-integration), [verified notifications](https://docs.midtrans.com/docs/https-notification-webhooks) and [Snap expiry/status behavior](https://docs.midtrans.com/docs/snap-advanced-feature). Live Sandbox settlement/webhooks require credentials and a public notification URL and have not been verified here. Automated tests stub transport only inside tests to verify the real service/API, signature and database path.

## Homepage 3D

The existing procedural jacket, shirt and tote use React Three Fiber; ShaderGradient adds atmosphere in the brand palette. Static art/text render first. The renderer imports after viewport proximity/browser idle with reduced-motion, data-saver and WebGL2 fallbacks. Pause removes the animated shader, loops target 30 FPS, DPR is capped, and hidden/offscreen canvases are released. Route cleanup removes the scene before marketplace pages render. The isolated renderer is about 294 KB gzipped and produces Vite's expected size warning; it is absent from the initial app chunk.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

Tests exercise temporary disk PostgreSQL databases, API-registered accounts, uploads/ownership, CSRF/privacy, persistent likes/saves, swap/cash transitions, duplicate checkout, signed/reconciled notifications, stale events, restart persistence and legacy import. Test data is isolated from application data. Browser QA checks Vite/API startup, production SPA routing, responsive screens, login/logout and stored offer acceptance. PostgreSQL server deployment and live payments need environment-specific verification.

Legacy PHP runtime/configuration and obsolete built island bundles were removed after equivalents passed validation. SQL, images and the current visual implementation remain. Old catalog/product/auth/listing PHP URLs redirect within React; logout is an explicit protected POST.
