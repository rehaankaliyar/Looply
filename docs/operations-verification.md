# Operations implementation verification

22 October 2026. Continues the approved redesign/current repository. Normal database data was preserved; a stopped-process local snapshot was taken at ignored `tmp/pre-operations-main-RMSWli/data` before applying migrations 004 and 005. No operational QA fixtures were inserted into the normal `.data` database. Isolated QA preview used `tmp/qa-operations-*`; API integration tests create and remove their own temporary databases. The QA service is stopped; the normal API/Vite app remains available at localhost:3001/5173.

## Automated evidence

- `npm test`: **33/33 passed**, covering existing discovery isolation, auth/CSRF/origin, persistent account lifecycle, uploads/ownership, reservations/swaps/orders/payments/import and homepage safeguards plus the new operations suite.
- New operations coverage: unrelated-user message/photo/case/session denial; message idempotency and unread/read state; blocking; scoped reported evidence without general staff-chat access; audited moderation without changing reservation states; actual notifications; pickup plan encryption/both swap directions; dispute hold/internal-note privacy; earned review/duplicate prevention; pagination beyond 100 records/folders/bulk actions; matching; quote pricing/expiry and ambiguous provider recovery; cumulative partial/full refund accounting; original-key refund retry after timeout; policy-gated orphan cleanup/reference preservation; one-use mail tokens/reset/session revocation/MFA replay; complete NDJSON export with no secret fields; metadata escaping/sitemap/308 redirects and real curation isolation. The 11-test operations group was rerun successfully after the final streaming/disconnect export guard.
- `npm run build`: typecheck and production build pass on Node 24/Vite 7.3.7. The existing separately lazy scene remains about 1.165 MB uncompressed / 294 KB gzip and triggers Vite's large-chunk advisory. Other routes never mount it; it is not a render-blocking homepage dependency.
- `npm audit` and `npm audit --omit=dev`: **0 vulnerabilities** at verification time. Only OTPAuth/Nodemailer runtime additions and the Vite 7.3.7 security patch were made; no core framework/3D major upgrade.
- `docker compose config --quiet`: passes with explicit temporary validation-only values. Dockerfile/CI are source deliverables; no claim of a Docker image build or hosted CI execution is made. Docker Linux engine connection failed and server PostgreSQL client tools were unavailable locally.
- `git diff --check`: clean after whitespace correction. New backup/admin/readiness modules pass Node syntax checking.

Tests call injected provider/SMTP transports and persisted local PostgreSQL/PGlite. `TEST_DATABASE_URL` enables the operations test against an explicitly named localhost `looply_test` database in an isolated schema; its CI service is PostgreSQL 17. That server-database branch was not run locally. These tests do not prove real Midtrans/mail delivery, bank payout or server-database concurrent-load behavior.

## Browser/design checks

Applied the installed design-taste-frontend and UI/UX Pro Max skills within their relevant scope. Preserved the approved light palette, Poppins, infinity mark, editorial photography and native CSS. Followed the existing redesign audit/design dials (variance 7, motion 3, density 7); operational forms/lists follow UX/accessibility guidance rather than introducing a new marketing theme. Re-read the taste pre-flight matrix: keep the approved homepage/reference exceptions and current architecture; check scoped contrast, typography, spacing, single-line desktop primary navigation, mobile collapse, labels, feedback, real data and copy. No new image generation/credits were needed for this workflow increment.

Production-bundle QA used an isolated database with explicitly named QA participants/items and no external providers. Manual UI login and message sending persisted. Screenshots were visually inspected for desktop messaging/order details and 375px checkout/listing layout. Mobile footer spacing was corrected and re-inspected. API tests exercise actual mutations without purchasing anything in a browser.

Automated browser/axe run: **40 route/width combinations** (Home, catalog, own listings, message thread, pure-swap order, checkout, support ticket, security, privacy, staff; 375/768/1024/1440 px). No reported WCAG A/AA/2.1 AA axe violations, document overflow or uncaught page errors in this scope. Native keyboard controls, labels, focus indicators and reduced-motion protections remain. This is not comprehensive screen-reader, high-zoom, touch-device or compliance certification. A cached browser page encountered deleted lazy chunks during a local rebuild; hard reload resolved it and a route-error recovery boundary is implemented. Deployment must use atomic releases and retain old hashed assets as described in the runbook.

Screenshots and raw reports remain ignored under `tmp/operations-qa/`; compact repeatable results are in [operations-audit.json](operations-audit.json). The report's authenticated QA data is illustrative testing data, not production seller activity.

## Local performance

Lighthouse 13.5.0, anonymous mobile default simulation, local production bundle: **95 performance / 100 accessibility / 100 best practices / 100 SEO**. FCP 1.7 s, LCP 2.8 s, TBT 90 ms, CLS 0.006. Prior run during this increment scored 94 with LCP 2.9 s. Seller avatars now use existing responsive derivatives/lazy decoding. These are lab measurements; they do not establish deployed Core Web Vitals. LCP is still above the 2.5 s target. Actual mobile GPU startup, field data, deployed image/cache behavior and server query/load benchmarks remain.

The optional experimental Lighthouse agentic-browsing category scored 50 and is not included in the four standard category claims. `llms.txt`/AI catalog recommendations were not treated as marketplace product requirements. No third-party analytics was added to chase a score.

## External readiness and money constraints

`npm run deploy:check` correctly reported `ready:false`: development PGlite/local HTTP, no approved policies/SMTP/real administrator-with-MFA, and no running normal worker at the instant of the pre-start CLI check. The app was subsequently restarted; health/API/frontend return 200 and the ordinary worker is enabled. Support metadata is Looply / Indonesia / vincentlee2555@gmail.com. The checklist does not claim provider validation or approve policy on the owner's behalf.

Midtrans keys, SMTP and server PostgreSQL were absent. No real mail, payment, refund, bank disbursement, credit purchase, paid subscription or public deployment occurred. Pickup is enabled; couriers are explicitly deferred. Bank disbursement, provider sandbox/HTTPS drills, deployed PostgreSQL restore, approved policies and real staffing remain recorded in [REMAINING-WORK.md](REMAINING-WORK.md). Read [OPERATIONS.md](OPERATIONS.md) and [TECH-STACK.md](TECH-STACK.md) before deployment.
