// emitted-routes.mjs — which paths the build actually emits, read off the artifact.
//
//   import { emittedRoutes } from './emitted-routes.mjs';
//   emittedRoutes();                       // -> ['/', '/404', '/chat', '/dates']
//   emittedRoutes('dist/client', { include404: false });
//
// Why this is a module and not a line in each probe. Three design tools used to carry their own literal
// list of routes — `['/', '/404', '/chat']` in `render-gate.mjs` and `line-length.mjs`, `['/']` in
// `pixel-ground.mjs` and `whitespace-survey.mjs`. A literal list is a memory, and the day `src/pages/
// schedule.astro` landed it was a wrong memory: the new page was invisible to every numeric rule the render
// gate enforces (control heights, contrast, one dark band, notice grammar, nav fit) until someone
// remembered to edit the probe. `scripts/check-content.mjs` already refused to remember its routes — its
// comment says "a route is a file, so `/chat` is `chat/index.html` and `/404` is `404.html`" — and the
// render probes now read the same artifact the same way.
//
// What a caller still passes explicitly: one route, when debugging one page (`node design/render-gate.mjs
// /schedule`), and the homepage-only probes (`check:space`, `check:ground`) whose question is about the
// landing page's emptiness and painted ground. Those keep a `--routes` argument and default to '/' — they
// are not stale, they are scoped, and each says so in its own header.
import { readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

/** @param {string} distDir @returns {string[]} route paths, '/' first, then alphabetical */
export const emittedRoutes = (distDir = resolve('dist/client')) => {
  if (!existsSync(distDir)) return [];
  const html = readdirSync(distDir, { recursive: true })
    .map((f) => String(f))
    .filter((f) => f.endsWith('.html'));
  const routes = html
    .map((f) => f.replace(/\\/g, '/').replace(/^\//, ''))
    .map((rel) => rel.replace(/\/index\.html$/, '').replace(/\.html$/, ''))
    .map((p) => (p === 'index' || p === '' ? '/' : `/${p}`));
  return [...new Set(routes)].sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
};

/** The file a route was written to, or null when the build did not emit it.
 *
 * Two gates that did not know this each carried their own one-liner, and the two new MS49 gates
 * (`check:cta-duplicates`, `check:freshness`) copied the wrong one: `/404` is emitted as `404.html`, not
 * `404/index.html`, so a path built as `<route>/index.html` silently skips it. `check:freshness` reported
 * "5 page(s)" on an artifact `check:provenance` counts as 6 - a gate that audits every page and audits
 * five is a gate that passes by not looking (@measured 2026-11-29: `node scripts/check-freshness.mjs`
 * 5 pages vs `node scripts/check-provenance.mjs` 6 built pages). A route is a file: `check-content.mjs`
 * says so in its own comment, and this is the one place that says it for everyone. */
export const pageFile = (route, distDir = resolve('dist/client')) => {
  if (route === '/') return existsSync(resolve(distDir, 'index.html')) ? resolve(distDir, 'index.html') : null;
  const bare = route.replace(/^\//, '');
  const asDir = resolve(distDir, `${bare}/index.html`);
  if (existsSync(asDir)) return asDir;
  const flat = resolve(distDir, `${bare}.html`);
  return existsSync(flat) ? flat : null;
};
