#!/usr/bin/env node
// wrap-ogimage.mjs — the post-build seam that makes `og:image` per-host at serve time (D672 pull, ADR-0014).
//
//   npm run build   # runs this right after `astro build`; also runs standalone
//
// WHY THIS EXISTS. One artifact serves every host (production apex, staging.matheapolis.com, per-version
// workers.dev previews), and `src/layouts/Layout.astro` joins `seo.canonical + seo.image` at BUILD time, so
// every page on every host asserts the apex share image. The measured bite (D672, 2026-12-15): the staging
// card's og:image pointed at a production URL that 404s, so the card was broken on staging, not merely
// pointed at another host. A relative og:image is not available (scrapers drop it — ogp.me, retrieved
// 2026-12-15), and per-version preview URLs are not even known before deploy, so the URL must be rewritten
// at SERVE time. D672 priced that as option (b): `assets.run_worker_first` (selective) + an HTMLRewriter
// host swap + a post-build wrapper around the adapter-generated entry. This script is the wrapper step;
// docs/adr/0014 records the decision; scripts/check-ogimage-rewrite.mjs is the gate that the seam survived.
//
// WHAT IT DOES, in the two files `wrangler deploy` actually reads (the deploy config is the GENERATED one —
// `.wrangler/deploy/config.json` redirects to dist/server/wrangler.json; docs/howto/deploy-and-secrets.md,
// measured 2026-10-29):
//
//   1. dist/server/entry.mjs — replaces the generated default-export tail with a wrapper around it: every
//      HTML response leaves with `og:image` naming the REQUEST's origin (scheme + host swapped, the path the
//      artifact asserts kept), on every host except the canonical one, where the artifact ships unchanged.
//      The canonical host is stamped from src/config.json at build time, so the wrapper cannot drift from
//      the one home; the gate fails a wrapper that disagrees with it.
//   2. dist/server/wrangler.json — sets `assets.run_worker_first` to the prerendered routes read from the
//      build manifest (NOT a remembered list): those routes are asset-first by default and would never reach
//      the code that rewrites them (developers.cloudflare.com/workers/static-assets/routing/worker-script,
//      markdown twin, retrieved 2026-12-17 — the docs' own pattern for "transform assets before serving").
//
// WHY A POST-BUILD SEAM AND NOT AN EDIT. The entry is adapter-generated (`main: "entry.mjs"` written by the
// build; `wrangler.toml` has no `main` and no `assets` key), so there is no tracked source file to edit —
// D672's priced finding: "a post-build wrapper around the generated entry is the only seam". The trade is
// stated in the ADR: pipeline surgery with no repo precedent that breaks on adapter updates — and this
// script fails the BUILD loudly when the tail moves, which is the only honest way to pay that cost.
//
// Node has no HTMLRewriter, and scripts/render-snapshot.mjs imports this entry under a `cloudflare:workers`
// stub, so the wrapper passes through there — named in the code, not silent. In workerd the global exists.

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { manifestPageRoutes } from '../design/emitted-routes.mjs';

const root = resolve(new URL('..', import.meta.url).pathname);
const ENTRY = resolve(root, 'dist/server/entry.mjs');
const WRANGLER_JSON = resolve(root, 'dist/server/wrangler.json');
const CONFIG = resolve(root, 'src/config.json');
const MARKER = 'ogimage-serve-rewrite';
const TAIL = 'export { worker_entry_default as default };';

const fail = (msg) => { console.error(`wrap-ogimage: ${msg}`); process.exit(1); };

// The one home for the canonical host: src/config.json's seo.canonical (check:site-host holds the two
// config claims together; this stamps the serve-time seam from the same source).
let canonicalHost;
try {
  const config = JSON.parse(readFileSync(CONFIG, 'utf8'));
  const canonical = String(config.seo?.canonical ?? '').replace(/\/$/, '');
  if (!canonical) fail(`${CONFIG} carries no seo.canonical - the wrapper has nothing to compare against`);
  canonicalHost = new URL(canonical).host;
} catch (e) {
  if (e.code === 'ENOENT') fail(`${CONFIG} is missing`);
  throw e;
}

// The prerendered routes, read from the build manifest - the same read render-snapshot and the parity gate
// make. A route the build did not emit cannot be listed; a route ADDED prerendered later is covered by the
// next build automatically, and check-ogimage-rewrite demands the coverage on every artifact.
let prerendered;
try {
  prerendered = manifestPageRoutes(resolve(root, 'dist/server/entry.mjs'))
    .filter((r) => r.prerender)
    .map((r) => r.route);
} catch {
  prerendered = [];
}
if (!prerendered.length) fail('no prerendered routes found in dist/server/entry.mjs - is the build missing? (run npm run build)');
// Both slash forms, explicitly: the array is route patterns, and guessing whether "/chat" also matches
// "/chat/" is how a route slips past the seam unrewritten. Unknown paths need no entry: with no asset match
// the platform invokes fetch() anyway (same doc), so the 404 page is rewritten without run_worker_first.
const workerFirst = prerendered.flatMap((route) => [route, `${route.replace(/\/$/, '')}/`]);

const entry = readFileSync(ENTRY, 'utf8');
if (entry.includes(MARKER)) {
  console.log(`wrap-ogimage: entry already carries the ${MARKER} seam; leaving it alone (idempotent).`);
} else {
  const at = entry.indexOf(TAIL);
  if (at === -1) fail(`the generated entry does not end with "${TAIL}" - the adapter moved the tail. The wrapper is the only seam (D672), so the build fails here rather than shipping a host-hardcoded card. Look at dist/server/entry.mjs and move the seam with it.`);
  if (entry.includes(TAIL, at + TAIL.length)) fail('the generated entry carries the default-export tail more than once - the seam is ambiguous; not guessing.');
  const wrapper = `
// >>> ${MARKER} (scripts/wrap-ogimage.mjs) >>>
// Serve-time og:image rewrite (D672 pull, ADR-0014): every HTML response leaves with og:image naming the
// REQUEST's origin, so a card shared from staging points at staging's own image. The artifact keeps the
// canonical URL (check:site-host's invariant reads dist/); this seam changes only what a NON-canonical host
// asserts about its own share image. The canonical host below is stamped from src/config.json at build
// time; check-ogimage-rewrite fails a wrapper that disagrees with it.
const __OGIMAGE_CANONICAL_HOST = ${JSON.stringify(canonicalHost)};
const __OGIMAGE_APP = worker_entry_default;
export default {
  async fetch(request, env, context) {
    const response = await __OGIMAGE_APP.fetch(request, env, context);
    // Node has no HTMLRewriter; scripts/render-snapshot.mjs imports this entry under a cloudflare:workers
    // stub. Pass through there, named rather than silent - the rewrite is proven in workerd, not here.
    if (typeof HTMLRewriter !== 'function') return response;
    const url = new URL(request.url);
    if (url.host === __OGIMAGE_CANONICAL_HOST) return response;
    const type = response.headers.get('content-type') || '';
    if (!type.includes('text/html')) return response;
    const origin = url.origin;
    return new HTMLRewriter()
      .on('meta[property="og:image"]', {
        element(el) {
          const content = el.getAttribute('content');
          if (!content) return;
          let u;
          try { u = new URL(content); } catch { return; }
          // Swap scheme + host; keep the path and query the artifact asserts: one image file, named per host.
          el.setAttribute('content', origin + u.pathname + u.search);
        },
      })
      .transform(response);
  },
};
// <<< ${MARKER} <<<
`;
  writeFileSync(ENTRY, entry.slice(0, at) + wrapper.trimStart() + entry.slice(at + TAIL.length));
  console.log(`wrap-ogimage: entry wrapped - og:image names the request origin on every host but ${canonicalHost}.`);
}

// The generated config is what `wrangler deploy` reads (the .wrangler/deploy/config.json redirect), so the
// run_worker_first list belongs here. Idempotent by overwrite: the list is DERIVED from the manifest every
// build, never accumulated.
let cfg;
try { cfg = JSON.parse(readFileSync(WRANGLER_JSON, 'utf8')); } catch { fail(`${WRANGLER_JSON} does not parse as JSON - the generated config moved or the build was interrupted; the seam cannot land.`); }
if (!cfg.assets) fail(`${WRANGLER_JSON} carries no assets key - the generated config moved; the seam cannot land. Update this script with the adapter.`);
cfg.assets.run_worker_first = workerFirst;
writeFileSync(WRANGLER_JSON, JSON.stringify(cfg, null, 2));
console.log(`wrap-ogimage: run_worker_first set to ${workerFirst.length} patterns (prerendered: ${prerendered.join(' ')}).`);