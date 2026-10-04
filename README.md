# Looply homepage visual

The marketplace remains PHP/MySQL. Only the homepage hero mounts React, React Three Fiber and ShaderGradient.

## Build

Use Node 24 (verified), including its native TypeScript support for the tests:

```sh
npm ci
npm run build
npm test
```

Deploy the PHP files and generated `assets/home/` together. No Node server or Next.js migration is needed. `npm run dev` rebuilds the bundle while PHP serves the site. Built assets are included so ordinary PHP hosting can serve the scene.

Run PHP from the parent directory using `php -S 127.0.0.1:8080 -t .` and visit `/Looply/index.php`. The existing MySQL database must be running, and `config/db.php` must match it. Do not re-import the seed into an existing database just to preview the visual.

## Behavior

- PHP renders copy, navigation, real catalog data, CTAs and static SVG immediately.
- A 2.3 KB bootloader waits for proximity to the viewport and browser idle time before importing the scene.
- Procedural jacket, shirt and tote meshes gently float and respond to pointer movement. No models, textures, HDR files, post-processing or shadows are downloaded.
- ShaderGradient is a soft masked atmospheric layer, with its own low-resolution canvas. Frame loops target 30 FPS and DPR is limited to 1 for the shader and 1.5 for the garments.
- Pause keeps the garments still and removes the animated shader canvas. Offscreen/hidden canvases are released. Returning to the hero resumes only when the user has not paused it.
- Reduced motion and data saver skip the GPU bundle. WebGL2 failure, import failure, React errors and context loss retain the static illustration and functioning PHP links. Runtime reduced-motion changes unmount the scene.
- Shared includes and all catalog/account/transaction pages exclude the scene.

See AGENTS.md for architecture, limits and repository rules. This change does not implement the broader marketplace rebuild described in the attached reference document.

## Verification

Production build, TypeScript, PHP syntax and five automated tests pass. Browser checks covered the desktop and 375px mobile layouts, light/dark palettes, pause/resume, offscreen canvas removal, reduced-motion fallback and unavailable WebGL. Browser checks used the real homepage template in a temporary isolated preview, with no fabricated catalog records. MySQL was not running in this environment, so live catalog/database behavior was not verified.

The scene chunk is about 364 KB gzipped and is loaded only after the initial page renders. Vite reports its expected large-chunk warning; the bootloader stays below 5 KB. The existing Tailwind CDN and font delivery remain unchanged. Core Web Vitals have not been measured on a deployed site.
