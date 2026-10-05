# Migration verification

Verified locally 2026-10-05 with Node 24, React 19.3, Vite 7.3.6 and the locked dependencies.

| Check | Result |
| --- | --- |
| `npm run build` | TypeScript and production bundle pass; expected isolated 3D chunk warning |
| `npm run typecheck` | Pass |
| `npm test` | 17 passed; real temporary disk PostgreSQL databases; all cleaned after tests |
| `npm audit --omit=dev` | 0 known vulnerabilities |
| `npm run server` | Starts at 127.0.0.1:3001, applies migrations, disk PostgreSQL health query passes |
| `npm run dev` | Vite starts at 127.0.0.1:5173; API proxy works |
| Normal application data | No QA users/listings imported into `.data`; catalog starts empty |
| Production SPA | Express serves the build and nested routes without PHP |
| Browser interaction | API-registered QA accounts login/logout; search filters; save; create cash offer; recipient accepts; unpaid state is explicit |
| Browser listing workflow | Upload decodes through the real API; form creates persisted owned draft; management/edit routes display it |
| Responsive layout | Desktop, 375px mobile and 820px tablet; profile, listing form, catalog and cash order layouts fit; marketplace canvas count is zero |
| Original import | SQL import preserves IDs/hashes/ownership, handles quoted separators/whitespace/escapes, and rejects overwrite/additional tables |
| Security/business rules | Origin/CSRF checks including malformed Unicode; ownership/draft privacy; private orders; safe uploads; atomic reservations; both-party confirmation; price/currency checks; idempotent provider reconciliation |

Browser QA used a separate `tmp/browser-qa` data directory. Accounts were registered and listings uploaded through the actual API; no production code supplies fake users, sessions, offers or payments. The temporary server is stopped after QA. The application database is untouched by those fixtures.

Payment tests inject a transport stub inside tests only. They verify the actual Snap request with backend amount/ID, Basic authentication, definite rejection recovery, hosted redirect persistence, buyer authorization, signature rejection, independent provider status lookup, ID mismatch rejection, idempotent paid state and stale/late event handling. This is not live provider verification.

Still environment-dependent: a deployed PostgreSQL server connection, a live source MySQL database, real Midtrans Sandbox settlement, public webhook delivery, deployed Core Web Vitals and production infrastructure/storage. No provider credentials were available. Unconfigured cash orders remain unpaid and show an explicit error. Operational handling of abandoned/ambiguous provider payments and payouts is documented in README.

Legacy PHP files and obsolete compiled island assets were removed only after their React/Express equivalents passed validation. The original SQL, recovered images, procedural garments, shader and static fallback remain.
