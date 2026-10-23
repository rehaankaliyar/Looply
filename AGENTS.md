# Looply

## Architecture
- Continue existing work; never merge upstream wholesale. See docs/upstream-comparison.md (upstream/main 822cc98). Brand, Indonesian copy, garment scene and palette remain current direction.
- React 19.3 + Vite 7 + TypeScript + React Router; Node 24 + Express 5 API. No PHP runtime/frontend dependency. Legacy URLs redirect to React equivalents.
- PostgreSQL: DATABASE_URL uses pg pool for deployment; development uses real disk-backed PGlite under .data/, never browser/in-memory persistence. Production requires DATABASE_URL. Transactional tracked SQL migrations. Preserve database/looply.sql; explicit import preserves identifiers/hashes/relationships, never silently imports demo accounts.
- Legacy user/listing IDs stay integers; offers/orders UUIDs. Existing condition/type names preserved; item states add Draft/Dipesan/Diarsipkan. Never fabricate users, sessions, likes, saves, offers, orders, payment status or history.
- Auth: bcrypt-compatible passwords, opaque HttpOnly SameSite cookies, persisted sessions, session-bound CSRF header, origin checks, rate limits and server ownership checks. Public profiles exclude email/password/session data.
- Payments: isolated Midtrans Snap service, env credentials, SHA512 notification signatures plus provider status lookup. Missing config fails explicitly. Only trusted provider confirmation marks cash orders paid. Both participants confirm pure-swap completion.
- Checkout/accepted offers atomically reserve listings; acquire listing locks in ascending ID order. Enforce state/amount checks server-side. Clients cannot cancel paid/completed orders. Archive listings to retain financial history.
- Uploads: decode JPEG/PNG/WebP, strip metadata/re-encode WebP, bounded sizes/dimensions and per-account rate limits, generated filenames in .data/uploads. No executable/SVG uploads. API responses use no-store.

## Design/3D
- Approved redesign is LIGHT ONLY. Apply installed design-taste-frontend and UI/UX Pro Max; explicit palette/reference requirements override skill defaults. See docs/redesign-audit.md.
- Example sellers/items use isolated discovery tables (npm run db:seed); they cannot enter real checkout/offers/orders. Example favorites persist per real user. Never fabricate authenticated users or activity.
- Own-account deletion deactivates/anonymizes, revokes sessions/favorites, archives listings and cancels pending offers. Active orders block deletion; financial history is retained.
- Palette #1F4D3F / #5FA37A / #F7F6EF / #1E1E1E; Poppins and infinity wordmark; editorial/social commerce. No invented trust/ratings/counts.
- Only Home mounts the existing dynamic scene. Desktop defers automatic loading; mobile requires an explicit tap. Keep static art, reduced-motion/data-saver/WebGL fallback, pause, 30 FPS target, limited DPR and offscreen suspension. Never import scene into catalog/product/checkout/profile/orders.
- Responsive keyboard navigation, 44px targets, focus indicators, labeled forms, errors/loading/empty states. Marketplace pages stay scannable.

## Commands/configuration
- npm ci; npm run db:seed explicitly adds isolated discovery examples. npm run dev starts both API localhost:3001 and Vite localhost:5173; Vite proxies API/uploads. For backend watch mode, use npm run server with npm run dev:frontend in separate terminals.
- npm run build typechecks/builds production SPA; npm start serves API/build; npm test verifies persistence, authorization, swaps/orders/payments and homepage safeguards.
- npm run db:migrate; npm run db:import imports an explicitly configured legacy MySQL source, original SQL dump or exported JSON snapshot. Read README first; never silently overwrite identifiers.
- .env.example documents PORT/HOST/APP_ORIGIN/DATABASE_URL/PG_SSL/DATA_DIR/AUTH_SECRET/COOKIE_SECURE/MIDTRANS_SERVER_KEY/MIDTRANS_CLIENT_KEY/MIDTRANS_IS_PRODUCTION/LEGACY_MYSQL_URL. Production requires secrets/secure origin; local auth secret generated on disk and ignored by Git.
- Never commit/log secrets or trust frontend authorization/payment success. Delete PHP only after equivalent features are tested. Preserve useful original SQL/assets and comparison docs.

## Product operations
- Local pickup only is approved. Courier booking/tracking is explicitly deferred. SMTP provisioning belongs to the owner; no purchases/credits or real financial transfers are authorized by the current implementation run.
- Messaging/photos, notifications, support, reports, reviews, disputes, audit/roles, MFA/session controls, recovery/outbox, folders/curation/matching and paginated account tools are persisted. Scope every private read/write to participants/owners or audited staff evidence. Public registration/profile updates never grant roles.
- Provider worker leases/retries must preserve uncertain reservations; refund retries retain the original provider key and require admin reauthentication (production MFA). Ledger entries are accounting only, never a payout claim. Bank disbursement stays disabled until provider and commercial policy exist.
- Stable DATA_ENCRYPTION_KEY protects MFA, pending mail tokens and pickup details. Never rotate it without a re-encryption plan. Retention/analytics require explicit policy flags and user consent where applicable; historical evidence must remain referenced.
- Read docs/OPERATIONS.md before deployment/role changes/backups. Run npm run deploy:check for the external prerequisites, not as proof of live provider validation. Isolated operations tests optionally use TEST_DATABASE_URL (localhost looply_test only).
