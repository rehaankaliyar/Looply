# Looply: remaining product work

Reviewed against the implemented repository on 2026-10-06 after the redesign. This is a handoff of actual gaps, not a claim that the marketplace is ready for a public production launch. P0 blocks a safe public launch or cash commerce; P1 completes important marketplace workflows; P2 improves growth and polish.

## Implemented baseline

React/Vite/TypeScript, Express/PostgreSQL, tracked migrations, cookie sessions/CSRF/origin enforcement, image processing and ownership, real listing/draft/archive operations, likes/saves, swap offers, reservations, checkout, participant-only orders, both-party completion, and signed/provider-rechecked Midtrans notifications exist. Homepage discovery contains 24 labeled example items and six isolated example seller profiles; these are not authenticated accounts and cannot transact. Account profile/email/preferences/password changes and anonymizing deactivation exist. The redesigned light-only UI retains homepage-only lazy garment/shader enhancement.

Verification: typecheck/build and 22 automated tests passed; local browser review covered search, product detail, mobile registration validation, real login, persisted listing editing/saves/preferences, checkout, missing-provider behavior, cancellation and deletion-dialog focus. Credentials and a live PostgreSQL/Midtrans environment were not provided. Provider tests use an injected transport; local database tests use disk-backed PostgreSQL/PGlite. See docs/redesign-verification.md.

## P0: cash payments and recovery operations

- **Why:** cash purchases and swap additions need a real provider configuration and a recoverable lifecycle.
- **Current state:** `server/payments.mjs` creates hosted Snap payments; missing keys return explicit 503. `server/marketplace.mjs` verifies amount/currency, reservations and event idempotency.
- **Already exists:** signature checks plus provider status lookup, stale-event protection, server-price snapshots, no frontend-paid flag, restrictions on cancellation after provider submission.
- **Missing:** live sandbox credentials/webhook reachability verification, a scheduled reconciliation worker, operational handling of ambiguous timeouts, automatic expiry of unpaid reservations, seller settlement/payout accounting.
- **Frontend work:** retain honest pending states; add recovery guidance and authoritative expiry/settlement details once available.
- **Backend/database work:** durable reconciliation jobs with retries, provider-event audit/alerts, expiry rules based on verified status, settlement ledger and payout idempotency.
- **Dependency/risk:** Midtrans account, HTTPS callback, operator business model; never release an uncertain paid reservation just because a timer elapsed.
- **Priority:** P0.
- **Next step:** configure sandbox in a staging PostgreSQL environment; exercise success, pending, expiry, duplicate and out-of-order callbacks before adding the worker.

## P0: deployment, backups and operational visibility

- **Why:** the verified local build does not establish production durability or availability.
- **Current state:** Express serves the SPA/API/uploads; production validates DATABASE_URL, AUTH_SECRET and HTTPS APP_ORIGIN. Uploads use a local persistent directory; rate limits are process-local.
- **Already exists:** tracked transactional migrations, database adapter, bounded uploads, graceful server shutdown, environment template and deployment README.
- **Missing:** deployed PostgreSQL validation, tested restore, CI/release pipeline, structured request/error logs with correlation IDs, health monitoring and an operator runbook. Multi-instance uploads/rate limits are not supported yet.
- **Frontend work:** none required for one-instance deployment; supply useful support references in service errors once correlation IDs exist.
- **Backend/database work:** backups including uploaded files, restore drill, migration rollout policy, monitoring/redacted logs; shared object storage and distributed limiting before horizontal scaling.
- **Dependency/risk:** hosting topology, TLS proxy and storage lifecycle; PGlite remains single-process development storage.
- **Priority:** P0.
- **Next step:** deploy one staging instance with a real PostgreSQL server and durable upload volume, then perform a restore and rollback exercise.

## P0: moderation, reporting and support access

- **Why:** real public listings require responses to scams, prohibited goods and harmful content.
- **Current state:** ownership, upload validation and private-order access exist. No report, moderation, admin-role or support-ticket tables/routes exist.
- **Already exists:** archival listing states and preserved financial history; these provide a foundation for reversible moderation.
- **Missing:** item/user reporting, reason taxonomy, evidence, admin authorization, appeal/status handling, abuse review and a real support contact.
- **Frontend work:** contextual report controls, report status and a support entry point; no invented response times or trust promises.
- **Backend/database work:** scoped admin roles, reports/actions/audit trail, safe suspension rules protecting active orders, redacted support access.
- **Dependency/risk:** staff, policy and escalation ownership; do not grant general access to private orders through a public role.
- **Priority:** P0.
- **Next step:** define prohibited-content and incident policies, then implement authenticated reporting and a minimal audited moderation queue.

## P0: formal privacy/legal and retention decisions

- **Why:** current informational guides are not approved legal policies or a complete data-retention process.
- **Current state:** `frontend/pages/Help.tsx` explains real behavior and limitations. Deletion anonymizes users, revokes sessions/favorites, archives listings and blocks active orders.
- **Already exists:** server-side self-authorization, password/typed confirmation, preserved order references, public-profile privacy whitelist.
- **Missing:** operator identity/contact, approved terms/privacy policy, purpose/retention periods, rights request/export workflow, deletion/retention policy for uploaded avatars and historical listing images.
- **Frontend work:** publish approved documents with effective dates; provide support and data-request routes, accurate consent controls if additional tracking is added.
- **Backend/database work:** retention jobs, authenticated export/request auditing and policy-driven uploaded-file cleanup that preserves legally required transaction evidence.
- **Dependency/risk:** legal and business decisions for the operating jurisdiction; retained photos must not silently be described as erased.
- **Priority:** P0.
- **Next step:** get the operator's approved policy/retention schedule, then implement its specific data lifecycle.

## P1: chat and handover coordination

- **Why:** buyer/seller delivery arrangements currently have no in-product communication channel.
- **Current state:** offers contain a single optional message; orders tell participants to arrange handover. There are no conversations or messages endpoints.
- **Already exists:** participant ownership and real item/order/user identities.
- **Missing:** threaded messaging, unread state, attachments, blocking/reporting and order-linked conversations.
- **Frontend work:** accessible conversation list/thread and contextual contact seller action.
- **Backend/database work:** participants/messages tables, authorization on every read/write, cursor pagination, attachment limits, retention and abuse controls; polling can precede realtime.
- **Dependency/risk:** moderation and support; never expose email as a substitute for authorized messaging.
- **Priority:** P1.
- **Next step:** implement text-only conversations restricted to listing/order participants, with report/block handling.

## P1: notifications

- **Why:** offer acceptance, payment changes and confirmations are discovered only by revisiting pages.
- **Current state:** account summaries read real rows; no notification feed, email provider or notification preferences exist.
- **Already exists:** reliable state-changing transaction code and per-user account identity.
- **Missing:** durable events, read/unread feed, delivery retries and consent-aware email notifications.
- **Frontend work:** compact activity feed and real preference controls after channels are implemented.
- **Backend/database work:** transaction outbox, recipient scoping, notification/read state, deduplication and optional delivery jobs.
- **Dependency/risk:** email provider and approved privacy rules; never fabricate a bell badge or delivery success.
- **Priority:** P1.
- **Next step:** add an in-app feed sourced from an outbox in the same transactions as offer/order changes.

## P1: reputation and reviews

- **Why:** shoppers need evidence when choosing a real seller.
- **Current state:** real profiles show completed-transaction count; `is_verified` is a persisted flag. No review system or verification workflow exists. Examples have no ratings/history.
- **Already exists:** completed orders and participant IDs can establish eligibility.
- **Missing:** verified-transaction reviews, duplicate-prevention, reporting, response rules and a defined verification process.
- **Frontend work:** real reviews/count breakdown and clearly qualified verification indicators.
- **Backend/database work:** reviews referencing completed orders, unique reviewer/order constraint, participant eligibility, moderation and aggregate queries.
- **Dependency/risk:** review abuse and operator verification policy.
- **Priority:** P1.
- **Next step:** allow one review per eligible completed participant, then build profile aggregates from those records.

## P1: shipping and delivery

- **Why:** the current cash total excludes shipping and contains no address or delivery workflow.
- **Current state:** checkout reserves the item at server price; users coordinate handover themselves. There are no address, shipping quote, tracking or delivery-evidence tables.
- **Already exists:** immutable item/amount snapshot and order participants.
- **Missing:** pickup/delivery choice, protected addresses, shipping costs, carrier integration and tracking/receipt rules.
- **Frontend work:** progressive address/method selection and accurate total before committing; pickup flow and delivery tracking.
- **Backend/database work:** order addresses/quotes, server-verified totals and quote expiry, tracking events and access controls; version the payment snapshot.
- **Dependency/risk:** carrier coverage, geographic policy and effect on both-direction swap shipping.
- **Priority:** P1.
- **Next step:** specify pickup versus supported carriers and prototype a server-priced shipping quote before changing payment totals.

## P1: disputes, refunds and settlement

- **Why:** receipt confirmations alone do not resolve damaged/missing goods or payment disagreements.
- **Current state:** payment statuses include refunded, but there is no authorized refund request/admin action or case management. Late paid events after reservation release are rejected rather than automatically resolved.
- **Already exists:** payment-event records, participant checks, preserved orders and provider reconciliation service.
- **Missing:** dispute deadlines/evidence, adjudication, refund initiation/retry, partial refund policy, payout holds and operator handling of late payments.
- **Frontend work:** eligible issue/refund request and case status, based on authoritative server state.
- **Backend/database work:** cases/evidence, audited operator commands, refund idempotency and settlement ledger with provider reconciliation.
- **Dependency/risk:** Midtrans capabilities, legal/business policy and support staffing.
- **Priority:** P1, required before promising buyer protection.
- **Next step:** define supported resolution states and implement an audited manual staging workflow before automation.

## P1: scalable search, recommendations and discovery management

- **Why:** current filtering works for a small catalog, but discovery is not personalized or demand-ranked.
- **Current state:** `server/discovery.mjs` combines examples and available listings with parameterized ILIKE, fashion metadata, price/type filters and pagination. Curated sorting uses stored ranks; the homepage vintage edit is editorial, not fabricated trending activity.
- **Already exists:** separate example records, seller profiles, metadata and reproducible upserts.
- **Missing:** full-text/trigram indexing, relevance ranking, real listing collection membership, real seller discovery endpoint and a curation management workflow. Examples reuse eight photos across 24 illustrative variants.
- **Frontend work:** meaningful search feedback/facets and more varied authorized seller photography; recommendation explanations only when supported.
- **Backend/database work:** indexed search, deterministic cursor ordering, collection membership/admin curation and measured recommendation signals with privacy safeguards.
- **Dependency/risk:** sufficient genuine inventory and rights to product photos; examples must retain labels and transaction isolation.
- **Priority:** P1.
- **Next step:** benchmark a representative PostgreSQL inventory, then add search indexes and a real-seller discovery query before personalization.

## P1: swap matching

- **Why:** manual offers work but do not help users discover reciprocal preferences.
- **Current state:** the product page accepts an owned available listing plus optional cash; acceptance reserves both listings atomically.
- **Already exists:** ownership, eligibility, prices, category/style/size metadata and private offers.
- **Missing:** desired categories/sizes, reciprocal matching, offer expiry and matching explanations.
- **Frontend work:** optional swap preferences and eligible suggestions; make pure swap versus cash explicit.
- **Backend/database work:** validated desired-item preferences, candidate scoring and server-side eligibility rechecks; durable expiry rules if added.
- **Dependency/risk:** small inventory, preference privacy and stale availability.
- **Priority:** P1.
- **Next step:** add explicit desired-category preferences and deterministic matching rather than implied AI recommendations.

## P1: seller and wishlist tools at account scale

- **Why:** private endpoints currently cap returned rows; large accounts cannot access full histories in the redesigned interface.
- **Current state:** listings/offers/orders/profiles use LIMIT 100; saved items return up to 100 real and 100 example records. Listing tabs/search and offer direction filters are client-side. Saves persist but an unsaved card stays visible until the saved list reloads.
- **Already exists:** active/draft/sold/archive states, uploads, edits and favorite toggles.
- **Missing:** server pagination/counts, saved-list refresh/removal, wishlist folders/availability notifications and bulk seller operations.
- **Frontend work:** paginated management/history, authoritative total counts, immediate saved-list reconciliation and carefully scoped bulk actions.
- **Backend/database work:** cursor/filtered queries and count endpoints; folder membership schema only if needed. Keep archived financial references.
- **Dependency/risk:** account summaries currently count returned rows, so counts above the limit would be incomplete.
- **Priority:** P1.
- **Next step:** add server-side totals/pagination before onboarding sellers with more than 100 records.

## P1: account recovery and verified account information

- **Why:** users cannot recover forgotten passwords, verify ownership of a new email or review all sessions.
- **Current state:** registration has field/strength/confirmation validation; login is real. Email changes require password; password changes revoke old sessions. No reset-email/verification/MFA/session-management endpoints exist.
- **Already exists:** hashed credentials, opaque session records, CSRF/origin checks, auth and sensitive-operation rate limits.
- **Missing:** one-time reset/verification tokens and expiry, pending email change confirmation, session inventory/individual revocation and optional MFA.
- **Frontend work:** recovery/verification screens, pending-email state and session management; no fake reset emails.
- **Backend/database work:** hashed single-use tokens, delivery/outbox, enumeration-resistant responses and tests for expiration/replay.
- **Dependency/risk:** email provider and anti-abuse design; do not label an email verified today.
- **Priority:** P1.
- **Next step:** configure an email provider and implement verified password recovery first.

## P2: crawlable SEO and analytics

- **Why:** a Vite SPA and generic server HTML limit discovery by crawlers; no product funnel measurements exist.
- **Current state:** route titles/descriptions update in the browser, product titles use actual item names, legacy routes redirect within React. No sitemap, canonical product metadata, structured data or analytics pipeline exists.
- **Already exists:** stable item/profile routes, semantic headings, brand metadata and a valid robots.txt excluding private routes.
- **Missing:** server-rendered/prerendered public metadata and crawler redirects; consent-aware event measurement excluding examples from transaction metrics.
- **Frontend work:** canonical/share metadata and approved analytics events with accessible consent where required.
- **Backend/database work:** public sitemap/metadata generation, HTTP legacy redirects, redacted event handling/retention.
- **Dependency/risk:** hosting capabilities and privacy approval; do not replace the stack just to add metadata.
- **Priority:** P2.
- **Next step:** implement sitemap and server-side public-route metadata, then measure genuine search-to-order conversions.

## P2: performance and comprehensive accessibility validation

- **Why:** responsive spot checks and safeguard tests do not establish Core Web Vitals or full assistive-technology compliance.
- **Current state:** local 375/768/1024/1440 layouts were checked. Local anonymous mobile Lighthouse scores are 93 performance / 100 accessibility / 100 best practices / 100 SEO; LCP is about 3.0 s, TBT 33 ms, CLS 0.006. Registration has linked errors/focused summary, deletion uses a native modal, and focus indicators/44px controls exist. These checks cover the reviewed page/layouts, not full compliance.
- **Already exists:** eager home content, lazy route groups, responsive image derivatives, image/font preloads, reserved loading layouts, public response compression/cache headers, dedicated lazy scene chunk, desktop deferred loading, mobile tap-to-load, 30 FPS budget, limited DPR and pause/offscreen/motion/data/WebGL safeguards.
- **Missing:** staging and field vitals, comprehensive axe/screen-reader/zoom/touch testing, desktop GPU profiling and achievement of the 2.5 s LCP target under the recorded mobile simulation. Build warns about the approximately 1.16 MB uncompressed scene chunk; transaction pages never mount it.
- **Frontend work:** audit tab/summary announcements and remaining non-registration form error associations; profile desktop GPU startup and uploaded-photo delivery, then optimize based on measurements.
- **Backend/database work:** deployed compression/cache verification and query profiling; retain no-store on private API responses.
- **Dependency/risk:** representative mobile GPU/network, assistive technology and staging deployment; local Lighthouse scores do not establish deployed CWV or whole-product accessibility.
- **Priority:** P2.
- **Next step:** run a production staging Lighthouse/axe audit on a real mobile device and record actionable findings with a performance budget.
