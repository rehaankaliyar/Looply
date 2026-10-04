# Looply project notes

## Existing architecture
- PHP server-rendered pages, PHP sessions, PDO MySQL, Tailwind CDN, Poppins, Font Awesome. No React/Next.js/package manager configuration or 3D dependencies existed before this task.
- `index.php` is the homepage. `pages/catalog.php`, `pages/item-detail.php`, `pages/post-item.php` and `auth/*` remain the existing marketplace routes.
- `config/constants.php` defines `/Looply` as BASE_URL. `config/db.php` connects to the existing `looply_db` MySQL database. Never expose credentials in client bundles.
- `database/looply.sql` is a MySQL schema plus development seed, not a production data dump. Tables: users (unique email, password hash, verification flag) and items (user foreign key with cascade delete).
- Item states: Tersedia/Terjual/Ditukar. Listing types: Jual/Tukar/Jual & Tukar. Conditions: Baru/Bekas. Preserve these existing values.
- Authentication uses persisted users, password hashing/verification and PHP session identity. The Post Item page is an unfinished placeholder; real listing creation is not implemented. Catalog/home query real items and sellers.
- No payment provider, order/offer tables, webhooks or deployment/Vercel configuration exists. Do not represent these as implemented. Homepage visual work does not add these services.

## Current task and decisions
- Implement the user's homepage-only 3D fashion experience, not the broader rebuild instructions in the attached reference document.
- Keep PHP/database architecture. Mount a small client React island only inside the homepage hero; Vite bundles the scene without migrating the marketplace to Next.js.
- Compatibility inspected via npm metadata and official docs: React/React DOM 19.3.0, Fiber 9.8.1 (React >=19 <19.4), Three 0.186.1, ShaderGradient React 2.4.20 (React 18/19). Versions are pinned; do not blindly upgrade.
- Heavy scene imports must remain dynamic. Never add scene bundles to shared head/nav or catalog, product, checkout, orders, profile or transaction pages.
- Static SVG fashion composition remains available before loading, without JavaScript, for reduced motion, import errors, context loss or unavailable WebGL. Render text/CTAs in PHP.
- Procedural shirt/jacket/bag meshes avoid external model downloads. ShaderGradient is a restrained atmospheric layer. Low DPR, 30 FPS target, bounded geometry and no shadows/post-processing. Suspend rendering offscreen/hidden. Respect runtime changes to reduced motion and provide pause control.

## Design rules
- Brand: deep green #1F4D3F, soft green #5FA37A, warm off-white #F7F6EF, black #1E1E1E.
- Preserve logo/wordmark, Indonesian language, routes and navigation labels. Homepage hero uses asymmetric editorial typography and generous spacing; no configurator, fake product labels or statistics.
- Homepage-only CSS must be scoped. Other pages keep existing presentation and fast data-focused rendering.
- Touch targets at least 44px, visible focus, real links, accessible animation control, no hover-only actions. Brand tokens adapt to dark mode.

## Commands and verification
- `npm ci`: install the locked homepage build dependencies.
- `npm run build`: TypeScript verification plus production bundle to `assets/home/`.
- `npm run dev`: rebuild the bundle on source changes; PHP still serves the app.
- `npm test`: homepage loading/performance/fallback contract tests.
- `php -l index.php`: PHP syntax verification.
- Local PHP server from the parent directory: `php -S 127.0.0.1:8080 -t .`, then open `/Looply/index.php`. MySQL/XAMPP must be available for real listings.
- Built homepage assets are committed for PHP deployments that lack Node. Run the build after scene edits.
- Existing required configuration: MySQL connection in `config/db.php`, BASE_URL in `config/constants.php`. No new environment variables are required for this visual.
- Never mock authentication, sellers, listings, offers, orders, payments, payment confirmations or transaction history. Do not modify database data/schema for homepage art.
