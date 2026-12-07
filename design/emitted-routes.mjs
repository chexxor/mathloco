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
import { readdirSync, existsSync, statSync, readFileSync, cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';

// The render snapshot (ADR-0012, D512). `/` and `/dates` declare `prerender = false` so their date window
// is computed from the request clock; the build emits NO file for them, and a probe that enumerates
// `dist/client` would then measure four pages while the Worker serves six. `scripts/render-snapshot.mjs`
// renders every route through the built `dist/server/entry.mjs` and writes the HTML to `.design/rendered/`
// - deliberately OUTSIDE the artifact, because @astrojs/cloudflare's handler matches a static asset before
// Astro renders (fetch.js:61 @verified 2026-11-29 against the installed 14.x), so a rendered copy inside
// dist/client would be served as a file and the photograph would wear a mask (D245).
export const SNAPSHOT_DIR = resolve('.design/rendered');

/** The stamp of the artifact itself.
 *
 * design/dist-fresh.mjs answers "is dist older than the tree" with the newest mtime under dist/, and that
 * is right for a build. It is the wrong stamp for a snapshot: the browser probes write `*.rel.css` copies
 * into `dist/client/_astro` and a `rendered-*.html` copy of the page they measure, so a snapshot rendered
 * seconds ago reads as STALE beside a probe copy written after it (@measured 2026-11-30: snapshot stamped
 * 01:25:11Z rejected against a `_astro/*.rel.css` stamped 01:26:15Z, which is the probe doing its job, not
 * a stale artifact). The build's own server entry is written by `astro build` and by nothing else, so it
 * is the stamp a snapshot can honestly be compared with. */
export const artifactStamp = (distDir = resolve('dist/client')) => {
  const entry = resolve(join(dirname(distDir), 'server', 'entry.mjs'));
  if (existsSync(entry)) return statSync(entry).mtimeMs;
  return newestUnder(distDir);
};

/** Newest mtime under a directory - the fallback stamp, and the shape dist-fresh.mjs uses. */
const newestUnder = (dir, best = 0) => {
  if (!existsSync(dir)) return best;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = join(dir, e.name);
    best = Math.max(best, e.isDirectory() ? newestUnder(p, best) : statSync(p).mtimeMs);
  }
  return best;
};

/** Every page route the BUILD knows about, read off `dist/server/entry.mjs` rather than guessed from a
 *  directory walk. The walk cannot answer "which routes exist" once a route is server-rendered: the
 *  artifact contains no file for it, so the only authoritative list is the manifest the build wrote.
 *  Returns [] when the entry is missing (a fixture dist, or a probe run with no build). */
export const manifestPageRoutes = (serverEntry = resolve('dist/server/entry.mjs')) => {
  if (!existsSync(serverEntry)) return [];
  const src = readFileSync(serverEntry, 'utf8');
  const at = src.indexOf('manifest = deserializeManifest(');
  if (at < 0) return [];
  const start = src.indexOf('{', at);
  let depth = 0, end = -1;
  for (let i = start; i < src.length; i++) {
    const c = src[i];
    if (c === '{') depth++;
    else if (c === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end < 0) return [];
  let man;
  try { man = JSON.parse(src.slice(start, end + 1)); } catch { return []; }
  return (man.routes ?? [])
    .map((r) => r.routeData ?? r)
    .filter((r) => r.type === 'page' && r.origin !== 'internal')
    .map((r) => ({ route: r.route, prerender: Boolean(r.prerender), component: r.component }));
};

// Browser probes copy pages INTO dist to measure them (`rendered-index.390.html`, `.rel.css`). A directory
// walk sees those as routes; the manifest does not. When the manifest is readable the walk is only ever a
// fallback, so the pattern still guards a fixture dist with no server entry.
const PROBE_COPY = /(^|\/)(\.|rendered-|measured-|shot-)[^/]*\.html$/i;

/** @param {string} distDir @returns {string[]} route paths, '/' first, then alphabetical */
export const emittedRoutes = (distDir = resolve('dist/client')) => {
  if (!existsSync(distDir)) return [];
  const html = readdirSync(distDir, { recursive: true })
    .map((f) => String(f))
    .filter((f) => f.endsWith('.html'));
  const routes = html
    .filter((f) => !PROBE_COPY.test(f))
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
export const pageFile = (route, distDir = resolve('dist/client'), out = SNAPSHOT_DIR) => {
  const bare = route.replace(/^\//, '');
  const candidates = route === '/'
    ? [resolve(distDir, 'index.html')]
    : [resolve(distDir, `${bare}/index.html`), resolve(distDir, `${bare}.html`)];
  for (const c of candidates) if (existsSync(c)) return c;
  // Not emitted -> the render snapshot, but only if it was rendered from THIS artifact.
  // A snapshot older than the build is a second calendar the gates audit and the Worker never serves.
  return renderedPage(route, distDir, out);
};

/** The file a snapshot wrote for a route the build did not emit, or null.
 *  null means one of two things, and both are gate-red states, reported by `check:render-snapshot`: */
export const renderedPage = (route, distDir = resolve('dist/client'), out = SNAPSHOT_DIR) => {
  const bare = route.replace(/^\//, '');
  const cand = route === '/' ? join(out, 'index.html') : join(out, `${bare}.html`);
  if (!existsSync(cand)) return null;
  const man = snapshotManifest(out);
  if (!man) return null;
  if (man.artifactStamp < artifactStamp(distDir)) return null;
  return cand;
};

/** {generatedAt, artifactStamp, routes:[{route,prerender}]} or null when there is no snapshot yet. */
export const snapshotManifest = (out = SNAPSHOT_DIR) => {
  const f = join(out, 'manifest.json');
  if (!existsSync(f)) return null;
  try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; }
};

/** Every route the site serves from this artifact: emitted files plus routes the build left to the Worker.
 *  `emittedRoutes` keeps its name for its callers; this is the list a probe should walk when its question
 *  is "every page a visitor can reach". */
export const servedRoutes = (distDir = resolve('dist/client'), out = SNAPSHOT_DIR, serverEntry = resolve(join(dirname(distDir), 'server', 'entry.mjs'))) => {
  const list = manifestPageRoutes(serverEntry).map((r) => r.route);
  for (const r of emittedRoutes(distDir)) if (!list.includes(r)) list.push(r);
  const snap = snapshotManifest(out);
  if (snap && snap.artifactStamp >= artifactStamp(distDir)) {
    for (const r of snap.routes ?? []) {
      if (!r.route || r.status !== 200) continue;
      if (!list.includes(r.route)) list.push(r.route);
    }
  }
  return [...new Set(list)].sort((a, b) => (a === '/' ? -1 : b === '/' ? 1 : a.localeCompare(b)));
};

/** Routes the build did NOT emit - the ones the Worker renders at request time. Empty is the expected
 *  state only for a fully static site; ADR-0012 makes `/` and `/dates` non-empty here, and
 *  `check:render-snapshot` is the gate that proves each of them has a snapshot. */
export const renderedRoutes = (distDir = resolve('dist/client')) =>
  servedRoutes(distDir).filter((r) => !emittedRoutes(distDir).includes(r));

/** Refresh the render snapshot so a fixture copy of dist carries a file for every served route.
 *
 * `/` and `/dates` are rendered at request time (ADR-0012), so `pageFile('/')` answers with the snapshot -
 * and `renderedPage` refuses a snapshot whose stamp predates the artifact on disk. A probe that builds its
 * own fixture straight after `npm run build` therefore gets a copy with NO index.html for `/`: @measured
 * 2026-12-04 by `node design/surface-fit.mjs --idea conduct` throwing ENOENT on
 * `.design/surface-fit/page/index.html` seconds after a fresh build. A specimen missing the home page is a
 * specimen that measures four pages while the Worker serves six, so every instrument that makes its own
 * fixture calls this first. */
export function ensureSnapshot(distDir = resolve('dist/client')) {
  const snap = snapshotManifest();
  if (snap && snap.artifactStamp >= artifactStamp(distDir)) return snap;
  const repoRoot = new URL('..', import.meta.url).pathname;
  execFileSync('node', [join(repoRoot, 'scripts', 'render-snapshot.mjs'), '--quiet'], { stdio: 'inherit' });
  return snapshotManifest();
}

/** A fixture copy of the artifact in which EVERY served page sits at a path the walker can open.
 *  Selftests plant defects by editing a page in a copy of dist; `/` and `/dates` are rendered, so a bare
 *  cpSync leaves those plantings with no file to edit and the selftest throws (or, worse, plants nothing).
 *  The copy is synthetic by definition - it is a scratch artifact, not the thing that ships - so writing
 *  the rendered pages into it as emitted files is honest: nothing outside the fixture is touched, and the
 *  snapshot rule ("no rendered page inside dist/client") is about the deployed artifact, not a scratch dir.
 *  It reads the snapshot, so a caller that runs it straight after a fresh build must refresh that snapshot
 *  first - see `ensureSnapshot` above. */
export function fixtureArtifact(srcDist = resolve('dist/client'), dest) {
  cpSync(srcDist, dest, { recursive: true });
  for (const route of servedRoutes(srcDist)) {
    const f = pageFile(route, srcDist);
    if (!f) continue;
    const bare = route.replace(/^\//, '');
    const outPath = f.startsWith(srcDist)
      ? join(dest, f.slice(srcDist.length))
      : join(dest, route === '/' ? 'index.html' : `${bare}/index.html`);
    if (existsSync(outPath)) continue;
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, readFileSync(f, 'utf8'));
  }
  return dest;
}
