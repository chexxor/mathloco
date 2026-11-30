#!/usr/bin/env node
// check-render-snapshot.mjs — the render snapshot exists, covers the routes the build left to the Worker,
// and was rendered from the artifact that is on disk right now (ADR-0012, D512).
//
//   npm run check:render-snapshot
//   npm run check:render-snapshot:selftest
//
// Why this is a gate and not a habit. `/` and `/dates` declare `prerender = false` so their date window
// comes from the request clock (the whole point of MS50: a visitor must never be shown a date that has
// already passed). The build therefore emits NO file for them. `scripts/render-snapshot.mjs` renders every
// route through the built `dist/server/entry.mjs` into `.design/rendered/` so the ~90 probes that read
// `dist/client` keep auditing the page a visitor actually gets @measured 2026-11-29 by
// `grep -lnc "dist/client" scripts/*.mjs design/*.mjs design/grill/*.mjs` (90 files, 302 occurrences).
// Three ways that instrument silently stops working, none of which any other gate can see:
//   1. nobody ran it — the probes then audit 4 pages and every "every page" rule passes by not looking
//      (the smaller version of this already happened: MS49 found two gates auditing 5 of 6 pages because
//      `/404` is emitted flat as `404.html`, S128);
//   2. it ran against an older artifact — a snapshot is a second calendar, and a stale one is D245 with a
//      new face: gates green, the Worker serving something else;
//   3. the snapshot is written INSIDE `dist/client` — `@astrojs/cloudflare`'s handler matches a static
//      asset before Astro renders (fetch.js:61 @verified 2026-11-29 against the installed 14.x), so the
//      rendered copy would be served as a file and the request-time window would never run. That is a
//      one-way change to what ships, so the gate refuses it outright.
//
// Scheduling (D118's table): it reads `dist/` and `.design/rendered/`, so it waits for `build` and for
// `render:snapshot`; the selftest waits for the gate, because its clean control is the shipped snapshot.
import { existsSync, readFileSync, statSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { manifestPageRoutes, emittedRoutes, snapshotManifest, artifactStamp } from '../design/emitted-routes.mjs';

const DIST = resolve('dist/client');
const OUT = resolve('.design/rendered');
const SERVER_ENTRY = resolve('dist/server/entry.mjs');

/** The newest mtime under a directory - the artifact stamp a snapshot must be at least as new as. */
const newestUnder = (dir, best = 0) => {
  if (!existsSync(dir)) return best;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = join(dir, e.name);
    best = Math.max(best, e.isDirectory() ? newestUnder(p, best) : statSync(p).mtimeMs);
  }
  return best;
};

/** Pure verdict: everything it needs is passed in, so the selftest can plant each defect without a build.
 *  @param {object} d {manifest, manifestError, distStamp, routes, pages, out}
 *  pages: { [route]: {path, bytes, html, status} } - what the snapshot actually holds. */
function verdict(d) {
  const fails = [];
  const out = d.out ?? OUT;

  if (out.includes('dist/client') || out.includes('dist\\client')) {
    fails.push(`render snapshot is written INSIDE the artifact (${out}) - @astrojs/cloudflare matches a static asset before Astro renders, so a page copied into dist/client is served as a file and its request-time window never runs (ADR-0012, D245's class); move it outside dist/`);
    return fails;
  }

  if (!d.manifest) {
    fails.push(`no render snapshot at ${out}/manifest.json${d.manifestError ? ` (${d.manifestError})` : ''} - run \`npm run render:snapshot\` after the build; every probe that reads dist/ is currently auditing ${d.emitted?.length ?? 0} pages while the Worker serves ${d.routes?.length ?? 0}`);
    return fails;
  }

  if (!Array.isArray(d.manifest.routes) || d.manifest.routes.length === 0) {
    fails.push(`snapshot manifest has no routes (${out}/manifest.json) - the instrument wrote a manifest without rendering anything; check manifestRoutes() in scripts/render-snapshot.mjs against dist/server/entry.mjs`);
    return fails;
  }

  // 1. Freshness: the snapshot must have been rendered from THIS artifact.
  const stamp = Number(d.manifest.artifactStamp ?? 0);
  if (stamp < d.distStamp) {
    fails.push(`snapshot is STALE: rendered at ${new Date(stamp).toISOString()} from an artifact stamped ${new Date(d.distStamp).toISOString()} - the newest byte under dist/client is newer than the snapshot. Re-run \`npm run render:snapshot\` after \`npm run build\` (the same rule design/dist-fresh.mjs enforces for dist, D156)`);
  }

  // 2. Coverage: every route the build did NOT emit must have a snapshot page.
  const emitted = new Set(d.emitted ?? []);
  for (const r of d.routes ?? []) {
    if (emitted.has(r.route)) continue;               // the build emitted it; nothing to snapshot
    const page = d.pages?.[r.route];
    if (!page) {
      fails.push(`route ${r.route} is server-rendered (prerender=${Boolean(r.prerender)}) and the build emits no file for it, but there is no snapshot page in ${out} - \`npm run render:snapshot\` must render it, or the gates audit ${emitted.size} of ${d.routes.length} pages (S128's finding at a larger scale)`);
      continue;
    }
    if (Number(page.status) !== 200) {
      fails.push(`snapshot for ${r.route} rendered status ${page.status} - the gate cannot audit a page the Worker would not serve; check the route's bindings (scripts/render-snapshot.mjs supplies a stub ASSETS binding)`);
      continue;
    }
    if (!page.bytes) {
      fails.push(`snapshot for ${r.route} is empty (0 bytes) - the render produced nothing; that is not a page, it is a blank the probes would count as a pass`);
      continue;
    }
    if (!/<!doctype html>/i.test(page.html ?? '') || !/<body/i.test(page.html ?? '')) {
      fails.push(`snapshot for ${r.route} is not a page (no <!doctype html> / <body>) - ${String(page.html ?? '').slice(0, 80)}`);
    }
  }

  // 3. The manifest must agree with the files on disk (a manifest is a claim, the file is the fact).
  for (const r of d.manifest.routes) {
    if (d.pages && !d.pages[r.route] && Number(r.status) === 200) {
      fails.push(`snapshot manifest lists ${r.route} but ${r.file ?? 'its file'} is not readable - a manifest that promises a page the probes cannot open`);
    }
  }

  return fails;
}

// ------------------------------------------------------------------ the real run

function realData() {
  const routes = manifestPageRoutes(SERVER_ENTRY);
  const emitted = emittedRoutes(DIST);
  const manifest = snapshotManifest(OUT);
  const pages = {};
  if (manifest) {
    for (const r of manifest.routes ?? []) {
      // manifest.routes[].file is written cwd-relative by the instrument; resolve() against OUT would put
      // the path twice and every page would read as missing (caught by the clean control on the first run).
      const p = r.file ? resolve(r.file) : join(OUT, r.route === '/' ? 'index.html' : `${r.route.replace(/^\//, '')}.html`);
      if (!existsSync(p)) { pages[r.route] = undefined; continue; }
      const html = readFileSync(p, 'utf8');
      pages[r.route] = { path: p, bytes: html.length, html, status: r.status };
    }
  }
  return { manifest, manifestError: existsSync(join(OUT, 'manifest.json')) ? null : 'file missing', distStamp: artifactStamp(DIST), routes, emitted, pages, out: OUT };
}

if (process.argv.includes('--selftest')) {
  const data = realData();
  let wrong = 0, cases = 0;
  const check = (name, want, got) => {
    cases++;
    const hit = want === null ? got.length === 0 : got.some((f) => f.includes(want));
    if (!hit) { wrong++; console.log(`FAIL ${name}  expected ${want ?? 'no findings'}, got ${got.length}: ${got[0] ?? ''}`); }
    else console.log(`ok   ${name}  ${want === null ? 'clean' : `named: ${got[0].slice(0, 70)}`}`);
  };

  if (!data.manifest) {
    console.error('selftest needs the shipped snapshot as its clean control - run npm run build && npm run render:snapshot first');
    process.exit(1);
  }

  // Clean control: the snapshot this run produced.
  check('control: shipped snapshot', null, verdict(data));

  // 1. a server-rendered route with no snapshot page.
  const noDates = { ...data, pages: Object.fromEntries(Object.entries(data.pages).filter(([k]) => k !== '/dates')), emitted: data.emitted.filter((r) => r !== '/dates') };
  check('plant: server-rendered route with no snapshot', 'no snapshot page', verdict(noDates));

  // 2. the snapshot is older than the artifact.
  check('plant: snapshot older than the artifact', 'STALE', verdict({ ...data, distStamp: data.manifest.artifactStamp + 60000 }));

  // 3. a snapshot file that is not a page.
  const notHtml = { ...data, emitted: data.emitted.filter((r) => r !== '/dates'), pages: { ...data.pages, '/dates': { path: '/x', bytes: 21, html: '<!doctype html><p>partial', status: 200 } } };
  check('plant: snapshot that is not a page', 'not a page', verdict(notHtml));

  // 4. a snapshot file that is empty.
  const empty = { ...data, emitted: data.emitted.filter((r) => r !== '/dates'), pages: { ...data.pages, '/dates': { path: '/x', bytes: 0, html: '', status: 200 } } };
  check('plant: empty snapshot file', 'empty (0 bytes)', verdict(empty));

  // 5. the snapshot written inside the artifact itself.
  check('plant: snapshot inside dist/client', 'INSIDE the artifact', verdict({ ...data, out: resolve('dist/client/rendered') }));

  // 6. a manifest that stopped listing routes.
  check('plant: manifest with no routes', 'no routes', verdict({ ...data, manifest: { ...data.manifest, routes: [] } }));

  // 7. a route the Worker renders but the instrument rendered as a 500.
  const notOk = { ...data, routes: data.routes.map((r) => (r.route === '/dates' ? { ...r, prerender: false } : r)), pages: { ...data.pages, '/dates': { path: '/x', bytes: 100, html: '<!doctype html><body>oops', status: 500 } }, emitted: data.emitted.filter((r) => r !== '/dates') };
  check('plant: route rendered with a non-200', 'status 500', verdict(notOk));

  // 8. a fully static artifact: nothing emitted is missing, snapshot still valid.
  const allEmitted = { ...data, emitted: data.routes.map((r) => r.route) };
  check('control: every route emitted', null, verdict(allEmitted));

  console.log(`\ncheck:render-snapshot:selftest — ${cases} cases, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
}

const data = realData();
const fails = verdict(data);
const rendered = data.routes.filter((r) => !(data.emitted ?? []).includes(r.route));
console.log(`check:render-snapshot — ${data.routes.length} routes, ${data.emitted.length} emitted, ${rendered.length} rendered (${rendered.map((r) => r.route).join(', ') || 'none'}); snapshot ${data.manifest ? `${OUT} (${data.manifest.routes.length} pages, stamped ${new Date(data.manifest.artifactStamp).toISOString()})` : 'MISSING'}`);
for (const f of fails) console.log(`  FAIL ${f}`);
console.log(fails.length ? `\n${fails.length} finding(s).` : '\nThe snapshot covers every route the build left to the Worker.');
process.exit(fails.length ? 1 : 0);
