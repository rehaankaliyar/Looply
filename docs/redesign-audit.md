# Looply redesign decisions

Reading this as: a full redesign of an Indonesian resale marketplace for style-conscious shoppers, using editorial photography and dense, useful discovery.

Design variance 7: varied editorial compositions and compact merchandise rails. Motion 3: existing restrained homepage garment scene and short control transitions. Density 7: useful shopping information rather than vacant marketing blocks.

Applied installed design-taste-frontend and UI/UX Pro Max. Ran the latter's product-wide design search, a narrower ecommerce retry, focused error-summary validation search, and React async/lazy-loading search. The returned generic testimonial/feature layouts and suggested palettes are overridden by the explicit brief: only Looply's four colors, Poppins, light theme, no invented testimonials, accounts, activity or ratings. Applied verified guidance on linked inline errors, focus management, async error handling, lazy loading, keyboard targets and responsive composition.

## Audit

- Existing public header is minimal and lacks search/category discovery. Homepage occupies almost the entire first viewport with a three-line heading, then shows an empty latest grid. Footer contains only a wordmark and tagline.
- Current pages share simple boxes and large headings. Account routes exist without a persistent workspace navigation or overview. Registration exposes schema messages but confirmation and duplicate failures are poorly localized. Account preferences, password changes and deletion are absent.
- Existing backend is real: cookie sessions, CSRF/origin checks, upload ownership, persisted favorites, draft privacy, transactional listing reservations, swap acceptance, both-party confirmation, provider-verified payment state. Preserve these operations and IDs.
- Local API and Vite both responded successfully during audit. Invalid registration returned HTTP 400 JSON, not the reported 500. Existing Vite-only dev command can leave API unavailable; implement a combined runner and JSON 503 proxy errors. Do not claim an unknown historical 500 was reproduced.

## Reference application

Depop: search-first two-level navigation and a focused shopping hero. Huntstreet: clean merchandise imagery, category discovery and editorial selection. Vestiaire: compact product metadata and favorites. Preloved: seller merchandise collages and collection discovery. ShopZen: account sidebar, filters and operational tables. No reference logos, proprietary copy or exact layouts are copied.

## Preserve and replace

Preserve current routes, backend, original SQL/assets, existing garment/shader modules and their safeguards. Replace page composition, navigation, forms, account layout and shared CSS. Keep product cards free of 3D. Isolate example sellers/items from users/listings/orders; examples cannot transact. Favorites for example merchandise are still real per-user database records. Extend real listings with optional fashion metadata. Use transparent example labels without fabricated demand or trust signals.

## Asset production

Built-in image generation creates project-owned editorial photography and individual product images. Final optimized assets reside in public/editorial and public/catalog. Product prompts use a full-item 4:5 studio composition on #F7F6EF, natural texture and light, no logo/text/watermark. Editorial prompt depicts two Indonesian adult friends browsing a vintage clothing rail, forest-green/ivory outfits, courtyard daylight, landscape framing. Image provenance is illustrative; no named real seller or endorsement is implied.

## Layout and SEO

Single-line desktop primary header, scrollable secondary categories; mobile search and concise navigation recompose into separate rows. Homepage uses hero, merchandise rail, category row, trend shelf, seller collages, editorial collection mosaic, behavior rows and final CTA. Account sidebar becomes a labeled navigation disclosure on small screens. Retain item/profile deep links and legacy redirects. Route titles and descriptions are improved, but server-rendered metadata remains future work for this Vite SPA.

CSS layers: header 20, dropdown 30, dialogs 40. Product colors may naturally vary in photography; interface tokens use only brand colors and alpha mixtures.

## Measured performance follow-up

Applied the design skill's Lighthouse requirement after the visual rebuild. The first mobile audit exposed a lazy-home layout shift and eager GPU cost. Home now renders with the initial app, other route groups load on demand, product loading reserves image space, and mobile 3D starts on an explicit tap. Desktop retains deferred automatic floating. Added responsive photograph derivatives and hero/font preloads. Published compatibility checks permitted adding only compression 1.8.2 for public build responses; core framework/3D dependencies were not upgraded. The [official middleware documentation](https://github.com/expressjs/compression) describes its response compression behavior. See redesign-verification.md and lighthouse-home.json for actual local results and limitations.
