# Upstream inspection

Reference: https://github.com/rekal-hub/Looply, fetched 2026-10-04, default `main`, commit `822cc98241ec6bcaeb1b4758aa829dc2b0bf7472`. Fork HEAD before migration: `a44775c`. Upstream was added and fetched, never merged.

| Area | Upstream | Current before migration | Decision |
| --- | --- | --- | --- |
| Brand/color/type | Green/cream palette, Poppins, infinity wordmark | Same brand and type | Preserve; self-host font and CSS in Vite |
| Hero/layout/spacing | Split dark hero, patterned infinity art, moving ribbon | Adaptive editorial hero and floating 3D garments | Preserve current composition/3D, omit ribbon/noise |
| Navigation | Home/Catalog/Post Item, account dropdown/My Listings | Same links, simpler login/logout | Recover account/listing access; add mobile navigation |
| Homepage | Latest database items, Buy/Sell/Swap explanation | Same data intent, new hero copy | Keep real home/catalog connections |
| Catalog/cards | Search/category, price, seller, condition/type/verification | Same queries, Indonesian labels; fewer card details | Keep Indonesian copy, complete information; add filters/sort/pagination |
| Product detail | Buy/offer/swap dialogs with PHP handlers | Buttons without handlers | Persist API flows; never copy immediate unpaid purchase success |
| Listings | Authenticated create/edit/delete, uploads and My Listings | Creation placeholder; edit/My Listings absent | Recover ownership/state checks and CRUD; archive to retain history |
| Auth | PDO users/password hashes + PHP sessions | Same behavior/schema | bcrypt-compatible hashes and database-backed opaque sessions |
| Backend | PHP queries/form handlers | Same runtime | Express owns authorization/state transitions |
| Database | MySQL users/items schema and demo inserts | Identical SQL file | Preserve source; PostgreSQL migrations + explicit import; no automatic demo users |
| Transactions | Code references transactions/offers/swap_requests absent from SQL; buy marks sold before payment | None | Relational offers/orders/payment records, atomic reservations and verified notifications |
| Assets | Two uploaded item images | Missing in fork | Recover as legacy assets; no fabricated listings |
| Frontend/components | Templates, Tailwind/font/icon CDN | Same plus typed React 3D island | React/Vite app; reuse scene/palette; remove PHP after verification |
| Deployment | No deployment config | None | Express serves production build; Vite proxies API/uploads in development |

The source schema is small demo data, not evidence of a substantial production database. No running MySQL service was found. Explicit migration preserves source IDs, hashes, listings and ownership. No live database is modified or deleted.
