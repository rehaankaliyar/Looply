# Looply remaining work — 22 October 2026

This replaces the obsolete 6 October inventory. Implementation preserves the light redesign, Indonesian copy, palette and homepage-only garment/shader scene. No public deployment, purchases, credits, subscriptions or real financial transfers occurred.

Owner decisions: operator **Looply**, country **Indonesia**, support **vincentlee2555@gmail.com**. **Local pickup now; integrated couriers later and disabled. SMTP provisioning is left to the owner.** That contact receives no automatic privileges.

| Previous gap | Implemented and connected | Remaining dependency |
| --- | --- | --- |
| Payment recovery | Durable reconciliation leases/backoff, safe unsubmitted expiry, uncertain-provider issues, cumulative partial-refund mapping | Actual sandbox keys, HTTPS webhook and provider drills |
| Deployment | Docker/Compose, PostgreSQL CI definition, redacted correlated logs, health/worker status, readiness CLI, guarded backup/restore/runbook | Actual PostgreSQL/container run, host/TLS/domain, monitored restore and offsite backup |
| Moderation/support | Reports/status, scoped staff evidence, audited hide/restore/suspension, ticket threads/status/contact | Real operator role/MFA, staffing, approved content/appeal policies |
| Privacy/lifecycle | Reauthenticated NDJSON export, consent, anonymizing deactivation, locked policy-gated orphan cleanup, policy drafts | Approved/published text/effective dates and full evidence/financial/log/backup retention schedule |
| Chat | Participant-only conversations, cursor history, private photos, actual unread/read, block/report, order contact | Abuse staffing/retention; current polling needs no external realtime service |
| Notifications | Transaction-derived durable feed, unread badge, preferences, verified opt-in mail outbox | SMTP/DNS/test-inbox delivery, owner-handled |
| Reputation | Completed-order participant reviews, actual summary, response/report/moderation, verification-policy gate | Approved verification policy/human review; email confirmation is not seller verification |
| Delivery | Server price-snapshot pickup quotes, zero shipping total, private meeting plans, both swap directions/receipt | Courier quote/booking/tracking deferred by owner |
| Disputes/refunds | Cases/evidence/internal notes, completion hold, audited resolution, gated full refund, original-key retry/provider confirmation | Provider capability/activation/drills; approved windows and partial-refund initiation policy |
| Settlement | Immutable sale/refund ledger, deltas, case holds; historical completed-paid backfill | **Bank payout integration/provider, destination, fees/schedule and reconciliation before public cash commerce.** Ledger is not transferred money |
| Search/discovery | Text/facet indexes, relevance query, genuine seller shelves, real collections/admin curation, own-save style recommendations | Server-PostgreSQL load benchmark and genuine inventory |
| Swap matching | Declared category/size/style preferences, reciprocal metadata suggestions/reasons, expiring offers | Genuine inventory; suggestion never implies acceptance |
| Account scale | Server counts/pagination/filtering for listings/saves/offers/orders/profiles, folders, unsave refresh, bulk archive/publish | Production load profiling; no known remaining cap-100 UI gap |
| Recovery/security | Queued encrypted one-use reset/verification/pending-email tokens, session controls, MFA/recovery codes | Owner SMTP. Settings requests confirmation when mail is available; fallback direct changes clear verification |
| SEO/analytics | Server metadata/escaping, sitemap, 308 redirects, private noindex, consent-gated minimal events and actual staff counts | Policy approval/opt-in; tracking off by default |
| Performance/accessibility | Responsive production-bundle browser/axe checks, labels, keyboard targets, route-load recovery, Home safeguards | Real mobile GPU/assistive-tech/zoom/touch/field checks; local LCP still above 2.5 s |

## Public launch dependencies

1. Supply server PostgreSQL, hosting/TLS and a durable volume. Execute container builds and PostgreSQL/uploads restore drills. The installed Docker CLI's Linux engine was unavailable; no actual server-PostgreSQL restore was performed. The CI source has not been run on GitHub.
2. Register the real operator, explicitly assign a role, enable MFA and establish support/incident ownership. Test fixtures never enter the normal application database.
3. Review and publish policies/retention decisions. Approval flags remain false. No automatic historical evidence deletion or default analytics is enabled.
4. Owner supplies SMTP. No real email is claimed sent/delivered; tests use an injected transport.
5. Configure and exercise Midtrans sandbox callbacks/recovery/refunds. No credentials or live provider transactions were used. Keep public cash commerce disabled until seller payout integration and commercial policy exist.

Courier integration, partial-refund initiation, bank disbursement, multi-instance storage/limits and policy-specific historical data deletion remain explicit future work. They are not simulated success screens.

See [TECH-STACK.md](TECH-STACK.md), [OPERATIONS.md](OPERATIONS.md), [operations-verification.md](operations-verification.md) and [policy drafts](policies/OPERATOR-DRAFT.md). Earlier redesign evidence is historical.
