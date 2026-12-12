# Looply

Redesign decisions and test evidence are in [docs/redesign-audit.md](docs/redesign-audit.md) and [docs/redesign-verification.md](docs/redesign-verification.md). The prioritized developer handoff is [docs/REMAINING-WORK.md](docs/REMAINING-WORK.md).

React + Vite marketplace with an Express API and PostgreSQL persistence. Buy, Swap and Swap + Cash use real listings, accounts, offers and orders. The existing fashion scene remains exclusive to the homepage.

## Implemented technology stack

| Layer | Technologies |
| --- | --- |
| Runtime/package manager | Node.js 24; npm (verified with 11.6.1); JavaScript ES modules. |
| Frontend | React/React DOM 19.3.0, TypeScript 5.9.3, Vite 7.3.7, React Router DOM 7.18.4. |
| Styling/assets | Native responsive CSS, Poppins through @fontsource/poppins 5.3.0, Phosphor React icons 2.1.10, optimized WebP photographs. |
| Homepage 3D | @react-three/fiber 9.8.1, Three.js 0.186.1, @shadergradient/react 2.4.20; procedural garments and static SVG fallback. |
| HTTP backend | Express 5.2.1, dotenv 18.0.5, cookie-parser 1.4.7; compression 1.8.2 for public build responses. |
| Database | PostgreSQL via pg 8.23.1 in production; disk-backed @electric-sql/pglite 0.5.8 for development/tests; tracked SQL migrations, parameterized queries and transactions. No ORM. |
| Auth/validation | bcryptjs 3.0.3, Zod 4.6.5, persisted opaque cookie sessions, hashed session tokens, server ownership checks, CSRF/origin enforcement. |
| Email/MFA | Nodemailer 10.1.7 durable SMTP outbox; OTPAuth 9.5.2 TOTP/recovery controls. SMTP awaits owner configuration. |
| HTTP protection | Helmet 8.3.0, express-rate-limit 8.7.0; production secure-cookie/HTTPS/proxy configuration. |
| Uploads | Multer 2.4.0 and Sharp 0.35.5; validated, metadata-stripped WebP files on persistent disk. |
| Payments | Midtrans Snap via server-side Node fetch; SHA512 notification verification, independent provider status lookup and transactional order/reservation handling. |
| Legacy import | mysql2 3.24.5 for explicit MySQL import only; preserved SQL dump/JSON import tooling. No MySQL runtime requirement for the deployed app. |
| Testing/auditing | Node built-in test runner and HTTP/database integration tests; TypeScript compiler; Lighthouse 13.5.0 used as a temporary audit utility. |

Deploy the built SPA and API together on a Node 24 host with PostgreSQL, persistent uploads and an HTTPS reverse proxy. Messaging is built in. External SMTP, courier, cloud hosting and seller-disbursement services are not provisioned. Exact dependency versions are locked in package-lock.json.

## Local development

Use Node 24 and npm. Install with `npm ci`, then optionally copy `.env.example` to `.env`. Seed the isolated discovery examples before starting development:

```sh
npm run db:seed
```

```sh
npm run dev
```

Visit **http://127.0.0.1:5173/**. `npm run dev` starts API and Vite together. Vite proxies `/api` and `/uploads` to `127.0.0.1:3001`. Use that exact origin, or update `APP_ORIGIN` when changing the frontend URL. To run separately, use `npm run server` and `npm run dev:frontend`. Restart the combined command after backend edits; the separate server command watches backend files. PHP and XAMPP are no longer required.

Without `DATABASE_URL`, development uses PGlite: actual PostgreSQL running locally with disk storage in `.data/postgres`. Accounts, sessions and marketplace data survive restart. It is single-process development storage, not an array or browser database. A generated local authentication secret persists in `.data/auth-secret`. No demo users or listings are automatically imported. Register and upload listings to begin.

Migrations run transactionally on startup and are tracked in `schema_migrations`. `npm run db:migrate` also applies them; stop the local API first because only one process can open the PGlite directory.

## Discovery and account redesign

`npm run db:seed` upserts 24 illustrative items and six seller profiles in separate `discovery_*` tables. It never creates users, authenticated sessions, real listings, offers, orders, ratings or transaction counts. Run it with the local API stopped, or against the deployment PostgreSQL database as an explicit seed step. Public discovery combines real available listings with examples; real listings appear first. Example item/profile IDs start with `demo-` and cannot enter real integer-ID transaction endpoints. The interface clearly labels them. Likes and saves on examples persist for real signed-in users in dedicated tables.

Eight generated product photographs and one editorial image are optimized into `public/catalog` and `public/editorial`; provenance/prompt specifications are in `docs/image-assets.json`. The light-only palette, reference audit and skill application are recorded in `docs/redesign-audit.md`. Homepage-only React Three Fiber/Three.js/ShaderGradient remain lazy, with reduced-motion, data-saving, WebGL fallback, pause and offscreen suspension.

Account overview uses actual listings/offers/orders/saves. Profile, email (password confirmed), listing preference and password updates persist server-side. Password changes revoke prior sessions. Deletion requires the current password and typed `HAPUS`, blocks active orders, archives listings, cancels pending offers, removes sessions/favorites and anonymizes the account. Financial history and associated listing records remain. Policy approval and the full retention schedule still need an operator decision. Authenticated export and gated orphan-upload cleanup exist; see `docs/OPERATIONS.md`.

Registration requires `confirm_password`, validates strength and fields server-side, and returns duplicate email/username errors beside the relevant field. Account creation and session insertion share a transaction. Development proxy failures return JSON 503 rather than an opaque invalid-response message.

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
- Unpaid orders can be cancelled before submission to the provider, releasing reservations. After submission, use provider reconciliation. Confirmed or uncertain payments cannot be cancelled by a browser claim. Pickup plans and private conversations are implemented. Courier booking, shipping charges and bank payouts are disabled.

## Midtrans Sandbox

Set `MIDTRANS_SERVER_KEY`, `MIDTRANS_CLIENT_KEY` and leave `MIDTRANS_IS_PRODUCTION=false`. Restart the server after changing keys. No credentials are bundled. Missing configuration returns a clear 503 and leaves orders unpaid. Pure swap still works.

The buyer's payment action submits the backend's order ID/amount to Snap, stores the token/redirect URL, and opens Midtrans's hosted payment page. Configure the Sandbox dashboard notification URL to a publicly reachable HTTPS endpoint:

```text
https://your-origin/api/payments/webhook
```

The endpoint verifies SHA512 signatures, independently retrieves current provider status, checks order ID/currency/amount, and applies idempotent transactional updates. A return URL or browser success message never marks an order paid. Stale events cannot downgrade paid/failed states. Expiry/failure releases unpaid reservations; late settlement after release is rejected for manual provider reconciliation. Refund notifications retain sold/swapped item state. Audited full-refund initiation and durable reconciliation are implemented behind ENABLE_PROVIDER_REFUNDS; real sandbox validation is still required. Bank payout automation remains disabled.

Snap page/payment expiry is 30 minutes from submission. Status lookup can have no payment status until a method is selected; the order stays unpaid. A definite provider validation/auth rejection permits retry/cancellation. Network timeouts or ambiguous failures block duplicate requests and require checking Midtrans before resolution. Abandoned Snap pages without a Core API status also require operator reconciliation; local timers never release uncertain payments.

Integration follows [backend integration](https://docs.midtrans.com/reference/backend-integration), [verified notifications](https://docs.midtrans.com/docs/https-notification-webhooks) and [Snap expiry/status behavior](https://docs.midtrans.com/docs/snap-advanced-feature). Live Sandbox settlement/webhooks require credentials and a public notification URL and have not been verified here. Automated tests stub transport only inside tests to verify the real service/API, signature and database path.

## Homepage 3D

The existing procedural jacket, shirt and tote use React Three Fiber; ShaderGradient adds atmosphere in the brand palette. Static art/text render first. Desktop defers renderer loading until viewport proximity/browser idle; mobile requires tapping "Gerakkan visual". Reduced-motion, data-saver and WebGL2 fallbacks remain. Pause removes the animated shader, loops target 30 FPS, DPR is capped, and hidden/offscreen canvases are released. Route cleanup removes the scene before marketplace pages render. The isolated renderer is about 294 KB gzipped and produces Vite's expected size warning; it is absent from the initial app chunk. Public build responses compress and hashed assets cache immutably; private APIs retain no-store.

## Validation

```sh
npm run typecheck
npm test
npm run build
```

Tests exercise temporary disk PostgreSQL databases, API-registered accounts, uploads/ownership, CSRF/privacy, persistent likes/saves, swap/cash transitions, duplicate checkout, signed/reconciled notifications, stale events, restart persistence and legacy import. Test data is isolated from application data. Browser QA checks Vite/API startup, production SPA routing, responsive screens, login/logout and stored offer acceptance. PostgreSQL server deployment and live payments need environment-specific verification.

Legacy PHP runtime/configuration and obsolete built island bundles were removed after equivalents passed validation. SQL, images and the current visual implementation remain. Old catalog/product/auth/listing PHP URLs redirect within React; logout is an explicit protected POST.

## Product operations and deployment handoff (22 October 2026)

Messaging/private photos, actual notifications, support/moderation/audit roles, completed-transaction reviews, pickup quotes/plans, disputes/holds, refund reconciliation/ledger, session controls/MFA, queued recovery/email verification, paginated account tools/folders, swap matching, real-seller discovery/curation, server metadata/sitemap and consent-gated analytics now have persisted APIs and connected screens. Discovery examples remain isolated from operational workflows. Local pickup is enabled; integrated couriers are deferred by the owner. SMTP is intentionally unconfigured for the owner to set up.

Use [the full technology/deployment inventory](docs/TECH-STACK.md), [operator runbook](docs/OPERATIONS.md), [current remaining work](docs/REMAINING-WORK.md) and [policy drafts](docs/policies/OPERATOR-DRAFT.md). Docker, Compose and PostgreSQL CI definitions are included. No public deployment, paid service, credit purchase or real financial transfer was performed.

Additional commands: `npm run deploy:check`, `npm run admin:role -- --email registered@example.com --role admin --confirm-role-change`, `npm run backup -- --output NEW_DIRECTORY --quiesced`, and `npm run restore -- --input BACKUP --uploads-output NEW_DIRECTORY --confirm-empty-target`. Read the runbook first. Stop the local API before any CLI opens PGlite; PostgreSQL supports separate connections. Backup/restore requires server PostgreSQL client tools.
