# Looply redesign verification

Verified locally on 6 October 2026. This records implemented behavior and the limits of the checks; deployment and live provider approval are still required.

## Build and automated checks

- `npm run typecheck`: passed. The final `npm run build` also executes `tsc --noEmit` before bundling.
- `npm test`: 22 passed, zero failed/skipped. Integration fixtures use isolated disk-backed PGlite PostgreSQL databases and actual HTTP endpoints.
- `npm run build`: passed. Public home content renders immediately; other page groups are separate lazy chunks. The main bundle is approximately 338 KB / 105 KB gzip. The existing GPU chunk is approximately 1.16 MB / 294 KB gzip and still triggers Vite's size warning.
- React 19.3.0, React DOM 19.3.0, Vite 7.3.6, Express 5.2.1, React Three Fiber 9.8.1, Three 0.186.1 and ShaderGradient 2.4.20 remain unchanged.
- One required runtime dependency was added: `compression@1.8.2`, after checking its published Node requirement against Node 24.11.0 and measuring uncompressed asset transfers. The lockfile changes contain only this package and its required dependencies. Lighthouse 13.5.0 was run from a temporary npm cache, not added to the project.

## Backend coverage

Existing auth, ownership, upload validation, persisted favorites, draft privacy, reservations, offer acceptance, pure swap confirmations, checkout, cancellation and payment integrity tests pass. Midtrans configuration/signature/status tests use a controlled provider transport; they are not live Midtrans tests.

New coverage verifies:

- required registration fields, username/email rules, strength, mandatory matching confirmation and duplicate field errors;
- idempotent discovery seeding without creating operational users, sessions, listings, offers or orders;
- combined browsing filters and escaped search; examples cannot enter real checkout/offers;
- actual per-user example likes/saves and privacy;
- preference persistence and password-required email updates;
- password rotation and revocation of previous sessions;
- own-account deletion authorization, current password, typed confirmation, active-order block, archival, pending-offer cancellation, session revocation and anonymized historical relationships;
- rejection of checkout/offer mutations involving an inactive account;
- legacy import integrity and homepage reduced-motion, data-saving, WebGL fallback and route-isolation safeguards.

Public hashed assets return `Content-Encoding: gzip`, `Vary: Accept-Encoding` and a one-year immutable cache policy when requested with gzip. The session endpoint remains uncompressed with `Cache-Control: no-store`. Fixed-name public images have a one-day cache policy; HTML requires revalidation.

## Browser review

The production SPA was reviewed on localhost using a separate temporary database. QA accounts registered through the real API, photos passed through the actual upload pipeline, and listing/offer/order records were created through real endpoints. These fixtures did not populate the main application's operational tables.

| Area | Observed behavior |
| --- | --- |
| Homepage | Editorial image, populated merchandise rail, categories, vintage shelf, example seller collages, collection mosaic, behavior rows, final CTA and grouped footer. |
| Catalog | Populated real/example browsing, search/category/price/swap filters, sorting and pagination; examples visibly labeled. |
| Product | Gallery, metadata, persisted save state and related items; example merchandise explains why transactions are unavailable. |
| Registration | Empty submission produces five inline errors and a focused linked summary; password visibility and confirmation work. Server validation/duplicates are covered by HTTP tests. |
| Login/logout | Actual cookie session login and revocation; protected account routes use server session state. |
| Listing | Uploaded QA photo and real listing creation; editing the listing title persisted and appeared on its product page. |
| Offers | Actual outgoing QA offer appears with both linked items, direction filter, current status and cancellation action. Swap/cash state transitions are covered by integration tests. |
| Checkout/payment | Real unpaid order created; missing credentials return an explicit error. Cancellation updates status and releases the listing; competing pending offers are rejected by reservation logic. |
| Saved | Saving an example product persists through its API and appears in the account's saved list. |
| Account/settings | Summaries derive from actual records; profile/settings/security routes render, and a listing preference saves successfully. |
| Deletion | Native confirmation dialog enters modal state, moves focus to its form and can be cancelled. Actual deactivation and active-order safeguards are exercised by isolated HTTP tests. |
| Responsive | Homepage, catalog, product, registration, seller and account/form/transaction layouts checked at 375, 768, 1024 or 1440 px as appropriate; no page overflow or broken loaded images found. |
| 3D | Desktop creates the existing fashion/shader canvases after deferred loading. Mobile initially has zero canvases; tapping "Gerakkan visual" mounts them. Pause updates `aria-pressed`; navigating to catalog removes the scene. |

The main development API was briefly stopped to verify the actual Vite proxy failure: HTTP 503, JSON content type, and the message "Layanan Looply belum terhubung. Coba lagi sebentar." The API was restarted and restored. Initial audit requests did not reproduce the historical registration 500; no claim is made about its unknown historical cause. Signup/session creation is now atomic, development starts both services, and non-JSON errors no longer display "Respons server tidak valid."

## Lighthouse

Lighthouse 13.5.0 audited the anonymous homepage against the local production build with default mobile simulation in headless Chrome. Final scores: **performance 93, accessibility 100, best practices 100, SEO 100**. Metrics: FCP approximately 1.7 s, LCP 3.0 s, TBT 33 ms, CLS 0.006. Compact results are saved in `docs/lighthouse-home.json`; full local reports are in ignored `tmp/lighthouse-home-compressed.report.{html,json}`.

The initial measured layout shift (0.632) came mainly from a short lazy-home placeholder exposing the footer before the full page arrived. Home now renders eagerly, merchandise loading reserves space, other routes load on demand, hero/font resources preload, photographs have responsive variants, mobile GPU work is opt-in, and public assets compress. The final measured shift is 0.006.

These scores cover this local anonymous page, not the entire product or deployed Core Web Vitals. LCP remains above the design skill's 2.5 s target under this simulated run. A staging/mobile-device audit, desktop GPU measurements, full axe/screen-reader/zoom checks and field monitoring remain documented work. SEO 100 does not mean public routes have server-rendered product metadata or a sitemap.

## Review artifacts

- `docs/redesign-homepage.png`: desktop homepage preview.
- `tmp/redesign-homepage-full.png` and `tmp/redesign-home-mobile.png`: full-page local previews.
- `docs/redesign-audit.md`: reference application and applied skill decisions.
- `docs/image-assets.json`: source/provenance for nine generated illustrative photographs; responsive files are derivatives of those subjects.
- `docs/REMAINING-WORK.md`: repository-grounded handoff with priorities, existing implementation, missing work and next steps.
