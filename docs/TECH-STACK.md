# Looply technology stack and deployment inventory

Verified against `package.json`/lockfile, 22 October 2026. Use `npm ci` to reproduce the pinned dependency tree. This continues the existing project; it is not a Next.js or PHP deployment.

| Area | Used implementation |
| --- | --- |
| Runtime | Node.js 24; ESM JavaScript backend |
| Frontend | React / React DOM 19.3.0; TypeScript 5.9.3; Vite 7.3.7; React Router DOM 7.18.4 |
| UI | Native CSS, Poppins via `@fontsource/poppins` 5.3.0, Phosphor React icons 2.1.10; light palette #1F4D3F / #5FA37A / #F7F6EF / #1E1E1E |
| Homepage graphics | `@react-three/fiber` 9.8.1, Three.js 0.186.1, `@shadergradient/react` 2.4.20; lazy scene, static fallback, reduced-motion/data/WebGL guards; no 3D in transactions/catalog/profile |
| HTTP/API | Express 5.2.1; same-origin JSON REST; `compression` 1.8.2; `helmet` 8.3.0; `cookie-parser` 1.4.7; `express-rate-limit` 8.7.0 |
| Validation | Zod 4.6.5; server ownership, participant, role and state checks |
| Production database | PostgreSQL via `pg` 8.23.1 connection pool; tracked transactional SQL migrations; PostgreSQL 17 in Compose/CI |
| Local database | `@electric-sql/pglite` 0.5.8; disk `.data/postgres`, single-process development only |
| Authentication | `bcryptjs` 3.0.3; opaque persisted HttpOnly/SameSite cookie sessions; origin checks and session-bound CSRF |
| MFA/crypto | `otpauth` 9.5.2 TOTP; Node crypto AES-256-GCM secrets/pickup plans/token payloads; HMAC token/recovery lookup; replay counters |
| Mail | `nodemailer` 10.1.7 SMTP adapter; durable leased outbox/retries; reset/verification links; SMTP owner-provisioned, currently absent |
| Uploads | `multer` 2.4.0 + `sharp` 0.35.5; decoded metadata-free WebP; public uploads on persistent disk; authorized private photos as PostgreSQL BYTEA |
| Payments | Midtrans Snap hosted page/Core API via native fetch; SHA512 signatures plus independent status lookup; sandbox credentials absent |
| Delivery | Zero-cost pickup quotes, encrypted meeting plans, both-direction swap handover; couriers deferred/disabled |
| Operations | Persisted cursor/polled chat, notifications, support/reports/disputes, scoped staff audit, earned reviews, folders/bulk listings, deterministic matching/curation |
| Background work | Node 60-second worker, PostgreSQL leases/SKIP LOCKED, payment reconciliation/expiry, gated refunds, SMTP outbox, gated orphan cleanup; no Redis dependency |
| Financial accounting | Immutable provider-confirmed completed cash sale/refund entries and dispute holds; bank payouts disabled |
| SEO/measurement | Express canonical/OG/JSON-LD metadata, sitemap, HTTP redirects; explicitly consented first-party minimal events, no external tracker |
| Configuration | `dotenv` 18.0.5, `.env.example`; stable server-only auth/encryption secrets |
| Legacy | `mysql2` 3.24.5 for explicit import only; original SQL/assets retained; no MySQL/PHP runtime dependency |
| Tests/build | Node test runner, TypeScript, Vite; optional explicit localhost looply_test PostgreSQL integration database |
| Packaging | Node 24 multi-stage non-root Dockerfile, Compose/PostgreSQL/persistent volumes, GitHub Actions verification definition |
| Backup | Operator-installed pg_dump/pg_restore; uploads + SHA256 manifest; separate empty looply_restore_* target |

Development: `npm ci`, copy `.env.example` to `.env`, `npm run dev` (API 3001 + Vite 5173). Stop the local API before explicit `npm run db:seed`; it creates isolated discovery examples only.

Deployment: `npm ci`, `npm test`, `npm run build`, configure PostgreSQL/HTTPS/secrets/persistent data, then `npm start`. Express serves dist/API/uploads on one origin. TLS belongs at your host/proxy. Use one API instance until shared storage and distributed limits exist. No host/domain or paid service has been selected or purchased.

See [OPERATIONS.md](OPERATIONS.md) for roles, worker, environment, Midtrans/SMTP, backup/restore and launch checks. Public cash commerce also needs actual seller disbursement and an approved commercial policy.

Only Nodemailer and OTPAuth were added as runtime libraries for this increment. Vite was patched from 7.3.6 to 7.3.7 for [the Windows launch-editor advisory](https://github.com/advisories/GHSA-587h-7wmj-h5pm). React/Three/Express versions were preserved.
