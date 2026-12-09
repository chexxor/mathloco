#!/usr/bin/env node
// render-snapshot.mjs — render every route the site serves and write the HTML to an auditable snapshot.
//
//   npm run render:snapshot                            # build first? No: it renders the dist that exists.
//   node scripts/render-snapshot.mjs --today 2027-01-01   # freeze the clock (for the empty-window probe)
//   node scripts/render-snapshot.mjs --at 2026-12-05T19:00:00Z   # freeze the INSTANT (the meeting-day states)
//   node scripts/render-snapshot.mjs --routes /,/dates    # a subset
//   node scripts/render-snapshot.mjs --out .design/rendered
//
// Why this exists (ADR-0012, D512). `/` and `/dates` declare `prerender = false`: their date window is
// computed from the request clock, so the build emits NO file for them. Every one of the **90** scripts in
// `scripts/` and `design/` that read `dist/client` @measured 2026-11-29 by
// `grep -ln "dist/client" scripts/*.mjs design/*.mjs` (302 occurrences) would then audit four pages
// instead of six — MS49 already caught the smaller version of that (two gates counted 5 of 6 pages because
// `/404` is emitted flat as `404.html`, **S128**). A route that silently disappears from every probe is the
// same defect at a larger scale: a gate that audits five of six pages passes by not looking.
//
// The snapshot lives OUTSIDE `dist/client`, deliberately and load-bearingly: `@astrojs/cloudflare`'s
// handler calls `matchStaticAsset(app.manifest, request.url, env)` BEFORE Astro renders
// (`node_modules/@astrojs/cloudflare/dist/fetch.js:61`, `dist/utils/cf-helpers.js:11-17`, @verified
// 2026-11-29 against the installed 14.x). A rendered copy written into the artifact directory would be
// served as a static asset — the photograph comes back wearing a mask, which is the D245 class: parts of
// one artifact disagreeing while every reader of each part stays green.
//
// How it renders: it feeds the built `dist/server/entry.mjs` a Request and an env whose `ASSETS` binding
// reads `dist/client`, which is exactly the shape the Cloudflare adapter expects. `cloudflare:workers`
// does not exist in Node, so a resolver hook stubs it; nothing in `src/` reads it on these routes.
// The stub exports an empty `env` and no `cache` (ADR-0012, D512): the D1 and KV bindings reach the
// handler through the `env` argument, which the instrument passes itself.
//
// The hook is `module.registerHooks()`' synchronous in-thread form. It moved off `module.register()`
// (which took a separate loader module, `scripts/cf-workers-shim.mjs`) because the Node types deprecate
// `register()` in favour of `registerHooks()` (@measured 2026-12-08: astro check flagged the import
// ts6385/ts6387; the stub's bytes and the rendered pages are unchanged - six routes diffed byte-for-byte
// against the register()-rendered snapshot, Linux native, Node 24.22.1).
//
// The freshness rule (D156, the same one `design/dist-fresh.mjs` enforces for dist): a snapshot is only
// audit-grade if it was rendered from the artifact that is on disk right now. The manifest records the
// newest mtime under `dist/client` at render time; `pageFile()` refuses a snapshot whose stamp predates
// the artifact. A stale snapshot is a second calendar the gates audit and the Worker never serves.
import { registerHooks } from 'node:module';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { distState, staleLine } from '../design/dist-fresh.mjs';
import { manifestPageRoutes, emittedRoutes, artifactStamp } from '../design/emitted-routes.mjs';
import { FROZEN_TODAY_FLAG, FROZEN_NOW_FLAG, frozenNow } from '../src/lib/event-window.mjs';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'cloudflare:workers') {
      return { url: 'data:text/javascript,export const env = {}; export const cache = undefined;', shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});

const argv = process.argv.slice(2);
const argOne = (flag, dflt) => {
  const i = argv.indexOf(flag);
  return i < 0 ? dflt : argv[i + 1];
};

const DIST = resolve(argOne('--dist', 'dist/client'));
const OUT = resolve(argOne('--out', '.design/rendered'));
const TODAY = argOne('--today', null);
const AT = argOne('--at', null);
const ROUTES = argOne('--routes', null)?.split(',').map((r) => (r === '' ? '/' : r.startsWith('/') ? r : `/${r}`));
const QUIET = argv.includes('--quiet');

/** The snapshot path a route is written to - the same layout dist/client uses, so pageFile() can
 *  resolve a route the same way whether it was emitted or rendered. */
const snapshotPath = (route, out = OUT) => {
  if (route === '/') return join(out, 'index.html');
  const bare = route.replace(/^\//, '');
  // Rendered routes have no directory; the 404 is a flat file. Mirror both shapes.
  return join(out, `${bare}.html`);
};

async function main() {
  if (!existsSync(DIST)) {
    console.error(`render:snapshot: no ${DIST} — run npm run build first`);
    return 1;
  }
  const state = distState(process.cwd());
  if (!state.fresh) { console.error(staleLine(state)); return 1; }

  const routes = ROUTES ?? manifestPageRoutes(resolve('dist/server/entry.mjs')).map((r) => r.route);
  if (!routes.length) { console.error('render:snapshot: no page routes found in dist/server/entry.mjs'); return 1; }

  const entry = (await import(resolve('dist/server/entry.mjs'))).default;
  const env = {
    ASSETS: {
      async fetch(url) {
        const u = new URL(url);
        const p = u.pathname.replace(/^\//, '');
        for (const c of [resolve(DIST, p), resolve(DIST, p, 'index.html'), resolve(DIST, p + '.html')]) {
          try { return new Response(readFileSync(c), { status: 200, headers: { 'content-type': 'text/html' } }); } catch {}
        }
        return new Response('not found', { status: 404 });
      },
    },
    // The routes this repo renders at request time read no binding; the stub keeps a missing one from
    // throwing a binding error that would look like a render failure.
    DB: null, SUMMARY_CACHE: null,
  };
  // The frozen clock (MS50, S130, D514): `src/lib/event-window.mjs`'s `frozenToday()` reads this global, so
  // every `todayIn()` call inside this process answers for --today. It is set on globalThis rather than on the
  // `env` argument because the adapter hands `env` to `Astro.locals.cloudflare`, which `src/lib/` never reads;
  // the manifest records the value so a reader of the snapshot knows which clock painted it.
  if (TODAY) globalThis[FROZEN_TODAY_FLAG] = TODAY;
  // The frozen INSTANT (MS77). `--today` can only freeze the date; a meeting ends at an hour, and the hero card,
  // the nav chip and the first row of `/dates` now answer "has this meeting finished", which no bare date can
  // produce. The value must carry a zone (D188) - `frozenNow()` refuses a bare one, so an unaccepted `--at` is
  // reported here rather than silently rendering with the real clock and leaving a gate to audit a page that is
  // not the one the operator asked for.
  if (AT) {
    globalThis[FROZEN_NOW_FLAG] = AT;
    if (!frozenNow()) {
      console.error(`render:snapshot: --at ${JSON.stringify(AT)} is not an instant with a timezone (use 2026-12-05T19:00:00Z); a bare time would be read as host-local, which is the D188 defect`);
      return 2;
    }
  }

  const ctx = { waitUntil: (p) => Promise.resolve(p) };
  mkdirSync(OUT, { recursive: true });
  const rows = [];
  let failed = 0;
  for (const route of routes) {
    const t = process.hrtime.bigint();
    let res, body;
    try {
      res = await entry.fetch(new Request('https://matheapolis.com' + route), env, ctx);
      body = await res.text();
    } catch (e) {
      rows.push({ route, status: 'error', error: e.message, ms: Number((process.hrtime.bigint() - t) / 1_000_000n) });
      failed++;
      continue;
    }
    const ms = Number((process.hrtime.bigint() - t) / 1_000_000n);   // whole ms, not µs (the first run printed 19198 "ms" for a 19 ms render)
    if (res.status !== 200 || !body.includes('<!doctype html>') && !body.includes('<!DOCTYPE html>')) {
      rows.push({ route, status: res.status, bytes: body.length, ms, error: 'not a rendered page' });
      failed++;
      continue;
    }
    const file = snapshotPath(route);
    writeFileSync(file, body);
    rows.push({ route, status: res.status, bytes: body.length, ms, file: file.replace(process.cwd() + '/', '') });
    if (!QUIET) console.log(`  ${route}: ${res.status}, ${body.length} b, ${ms} ms -> ${file.replace(process.cwd() + '/', '')}`);
  }

  const manifest = {
    instrument: 'scripts/render-snapshot.mjs',
    generatedAt: new Date().toISOString(),
    // The newest byte under dist/client at the moment of rendering: pageFile() compares this against the
    // artifact it is asked about, so a snapshot older than the build is refused rather than trusted.
    artifactStamp: artifactStamp(DIST),
    artifactBuilt: resolve('dist/server/entry.mjs'),
    today: TODAY,
    // The instant every "today / earlier today" on these pages was computed from. A gate that runs an hour after
    // a render must not call a correct "Today" stale (MS77): it reads this, not its own clock.
    renderClock: frozenNow() ?? new Date().toISOString(),
    clockFrozen: Boolean(frozenNow()),
    dist: DIST.replace(process.cwd() + '/', ''),
    out: OUT.replace(process.cwd() + '/', ''),
    routes: rows,
  };
  writeFileSync(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 1) + '\n');

  const emitted = routes.filter((r) => emittedRoutes(DIST).includes(r));
  const rendered = routes.filter((r) => !emittedRoutes(DIST).includes(r));
  console.log(`render:snapshot: ${routes.length} routes — ${emitted.length} emitted, ${rendered.length} rendered (${rendered.join(', ') || 'none'}) -> ${OUT.replace(process.cwd() + '/', '/')}`);
  if (failed) {
    console.error(`render:snapshot: ${failed} route(s) did not render: ${rows.filter((r) => r.error).map((r) => `${r.route} ${r.status} ${r.error ?? ''}`).join('; ')}`);
    return 1;
  }
  return 0;
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  main().then((c) => process.exit(c));
}
