#!/usr/bin/env node
// check:fingerprint — round 17 (2026-12-12): measure the LEAVES, publish what the gate saw, assert
// the operator's edges. The round-16 gate is replaced, not tuned.
//
//   npm run check:fingerprint            # 5 routes x 3 widths against the built artifact
//   npm run check:fingerprint:selftest  # plant each defect against the verdict, with clean controls
//
// WHY THIS REWRITE (the critic's round-17 letter, verbatim findings). The round-16 gate measured
// `region.children` — the DIRECT children of header/main/footer — and called them "the blocks that
// carry ink". On `/` that is 4 boxes; on `/dates` it is ONE box. A gate that measures one box per
// route cannot be red: its green verdict was a statement about four wrapper elements, not about the
// page. Meanwhile the page carried thirteen inline-start edges and ~30 inline-end edges measured on
// four renders at 1920. This gate measures the leaves instead.
//
// THE PROBE — a leaf is a block-level element that DIRECTLY owns text (its own text nodes, not its
// children's). The round-16 header called the brief's literal `body *` reading unsatisfiable and it
// was right about one thing: nested inline text and `sr-only` spans are not composition edges. The
// filter below is the specified reading of that objection — it excludes inline and inline-block boxes,
// hidden boxes, and every wrapper whose children are elements, and keeps the heading, the nav link,
// the panel's paragraph, the caption, the dl's dd.
//
// THE COVERAGE FLOOR — `leaves.length < 25` on a route is `probe-underreach`: a gate that measures
// fewer than 25 boxes has found wrappers. `leaves.length` prints for every route at every width on
// every run, because a measurement that hides how much it measured can always be satisfied.
// (Measured on the pre-round-17 build, 2026-12-12, this rig: / 47, /dates 29, /join 51, /chat 58
// leaves — the floor is policy against future wrapper-regressions, and the reds it prints on the
// current build come from the edge rules below, not from the floor.)
//
// THE EDGES — `design/edges.json` is the OPERATOR'S file. The gate reads it and never writes it. At
// the ratified width it asserts, per shipped route, that the measured start set EQUALS `starts` and
// the measured end set EQUALS `ends` within 2px, after removing starts within 2px of an `exempt`
// value. Equality, not subset: a page that carries fewer edges than the ratified set has drifted
// too, and subset equality is the weakening round 16 was accused of. If a route needs a different
// set, that is a request to the operator with a render attached — the box SVGs below are that render.
//
// PER-ROUTE SETS (D660, the operator ruled `a` on 2026-12-12 — "Approved, a"): the file may carry a
// `routes` map — `{ "/dates": { starts: [...], ends: [...], exempt?: {...} } }` — and a route present
// in it is held to ITS OWN sets; a route absent from the map falls back to the top-level sets
// (backward compatible, so the pre-D660 shape still reads). The four shipped routes' content-sized
// leaves carry different wrap endpoints per route, so ONE global set is arithmetically unsatisfiable
// (D660: 20/13/14/6 distinct ends @1920, `nearSet` requires equal counts pairwise); the per-route map
// is the letter's §3 request — "If a route needs a different set, that is a request to the operator
// with a render attached" — answered in the file's own shape, from the gate's own measured output.
// The gate still reads the file and never writes it; the lock re-hash rides the same named commit.
//
// THE BOX SVGs — `design/render/{route}-1920-boxes.svg`: one outlined rectangle per measured leaf
// plus labelled vertical guides at each clustered start and end. When the gate measures 4 boxes on a
// page with 120, the operator sees four rectangles and knows the instrument is broken at a glance.
// The four shipped-route SVGs at the ratified width are tracked evidence; every other route/width
// SVG lands in gitignored `.design/tmp-fingerprint/render/` so the tracked set stays the four files
// acceptance #7 names. NOTE: the gate rewrites these on every run — when the page changes, the
// evidence changes with it, and the changed SVGs belong in the next commit that touches the page's
// measurement story (never silently).
//
// THE LOCK — `design/gate-lock.json` holds the sha256 of this file. The gate hashes itself and fails
// `gate-modified` when the digest differs: changing the instrument then requires editing a second
// file the operator owns. That does not make revision impossible; it makes it visible, named and
// deliberate, which is all a ratchet can be. The gate never writes the lock either.
//
// THE VIEWPORT — the ratified coordinates ("at": 1920) come from renders where 1920 image px = 1920
// CSS px. This rig's headless Firefox reserves a classic scrollbar, so `--window-size=1920` lays out
// at 1908 (measured 2026-12-12: innerWidth 1920, scrollWidth 1908, shell 372->1536 where a true 1920
// viewport centers the 1164px shell at 378->1542). The gate therefore measures each route once, reads
// the scrollbar delta off the page (innerWidth - clientWidth), and re-measures at width + delta so
// the LAYOUT viewport equals the ratified width. The delta is read per run, never hard-coded.
//
// WHAT ROUND 16's RULES BECAME — the one-origin / two-ends / mobile-1-and-1 rules were asserted over
// wrapper boxes; over leaves they describe a composition no page on this site has and the round-17
// brief does not ratify. They are deleted, not relaxed: the ratified composition is `edges.json` at
// the ratified width, and the floor plus overflow plus the published leaf counts are what every width
// still gets. Round-16 semantics return only when the operator ratifies edges for those widths.
//
// BROWSER gate: it rides verify:browser over the dist that already exists (it does not build);
// `/` and `/dates` need the render snapshot in .design/rendered (ADR-0012) — run `npm run build`
// (or verify) first, exactly like check:axis. The /specimen canary is built from fixture/ every run
// (ruling 3c, D655) and is measured but is NOT held to edges.json — it is a canary, not a shipped
// route, and acceptance #7's four files are the four shipped routes.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROUTES = ['/', '/dates', '/join', '/chat', '/specimen'];
const SHIPPED_ROUTES = ['/', '/dates', '/join', '/chat'];
const WIDTHS = [
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 390, h: 844 },
];
const TOL = 2; // px, the axis gate's seam tolerance — the ratified file's own tolerance
const LEAF_FLOOR = 25; // the coverage floor: < 25 leaves on a measurement means wrappers, not page
const EDGES_PATH = 'design/edges.json'; // the operator's file; the gate READS it, never writes it
const LOCK_PATH = 'design/gate-lock.json'; // the operator's file; the gate READS it, never writes it
const GATE_NAME = 'check-fingerprint.mjs';
const SVG_TRACKED_DIR = 'design/render'; // the four shipped-route SVGs at the ratified width
const SVG_SCRATCH_DIR = '.design/tmp-fingerprint/render'; // every other route/width
const CANARY_ROUTE = '/specimen';
const FIXTURE_DIST = resolve('.design/fixture-dist');

// The in-page probe, embedded so the round adds exactly ONE script file. Written to gitignored
// scratch at run time; never tracked. It reports the shell box, the scrollbar geometry, the document
// height (for the box SVG), and every LEAF with its box — the leaf filter is the round-17 brief's §1.
const PROBE_SOURCE = `(() => {
  const out = { done: false, errors: [], vw: innerWidth, layoutW: document.documentElement.clientWidth,
                scrollW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight,
                shell: null, leaves: [] };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  try {
    const shell = document.querySelector('.shell');
    if (shell) { const r = shell.getBoundingClientRect(); out.shell = { left: Math.round(r.left), right: Math.round(r.right) }; }
    const leaves = [...document.querySelectorAll('body *')].filter((el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (cs.display.startsWith('inline')) return false;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return false;
      const r = el.getBoundingClientRect();
      return r.width >= 40 && r.height >= 8;
    });
    out.leaves = leaves.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60),
        left: Math.round(r.left), right: Math.round(r.right),
        top: Math.round(r.top + scrollY), width: Math.round(r.width), height: Math.round(r.height),
      };
    });
  } catch (e) {
    out.errors.push(String(e && e.message ? e.message : e));
  }
  send();
})();
`;

/** Cluster edge values within `tol` px; returns the cluster representatives, ascending (check-axis.mjs). */
export const cluster = (vals, tol = TOL) => {
  const sorted = [...vals].sort((a, b) => a - b);
  const groups = [];
  for (const v of sorted) {
    const g = groups[groups.length - 1];
    if (g && v - g[g.length - 1] <= tol) g.push(v);
    else groups.push([v]);
  }
  return groups.map((g) => g[0]);
};

/** Set equality with the seam tolerance, both directions: same count, pairwise within TOL. */
const nearSet = (a, b, tol = TOL) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);

const edgesMalformed = (edges) => {
  if (!edges || typeof edges !== 'object' || !Array.isArray(edges.starts) || !Array.isArray(edges.ends) ||
      typeof edges.at !== 'number') return true;
  // D660(a): the optional `routes` map — every entry must carry both arrays, or the file is malformed.
  if (edges.routes !== undefined) {
    if (typeof edges.routes !== 'object' || edges.routes === null || Array.isArray(edges.routes)) return true;
    for (const exp of Object.values(edges.routes)) {
      if (!exp || typeof exp !== 'object' || !Array.isArray(exp.starts) || !Array.isArray(exp.ends)) return true;
    }
  }
  return false;
};

/**
 * Pure verdict over `[{route, width, leaves, shell, vw, layoutW, scrollW, errors}]` plus the two
 * operator-owned inputs, so the selftest needs no disk and no browser (the check:axis pattern).
 *
 * Rules:
 *  - measure-error: the page never posted a report (a missing route is red, not skipped).
 *  - probe-underreach: the measurement found fewer than LEAF_FLOOR leaves — wrappers, not page.
 *    This is the floor that round 16's four-boxes-on-/ verdict could not see.
 *  - overflow: the composition runs past its layout box (scrollWidth > clientWidth).
 *  - edges-missing / edges-malformed: the operator's file is absent or unreadable; the gate cannot
 *    assert a composition nobody ratified, and silence is not a pass.
 *  - gate-lock-missing / gate-modified: the lock file is absent, or its digest for this gate differs
 *    from the digest of the gate on disk. Editing the instrument is then a second, named edit.
 *  - starts-mismatch / ends-mismatch: at the ratified width on a shipped route, the measured start
 *    set (minus exempt-absorbed starts) must EQUAL edges.starts, and the measured end set must
 *    EQUAL edges.ends, within TOL. A start within TOL of an exempt value is absorbed by the
 *    exemption and is not required to appear in `starts`.
 *
 * What is NOT here: round 16's one-origin / two-ends / mobile rules. They measured wrapper boxes;
 * over leaves they describe a composition the round-17 brief does not ratify. The ratified
 * composition is edges.json, and the floor + overflow + published counts cover every other width.
 */
export const fingerprintFindings = (reports, { edges, lock, gateDigest } = {}) => {
  const fails = [];
  // The instrument's own lock first: a modified gate's verdicts are not evidence about anything.
  if (!lock || !lock.present) {
    fails.push({ rule: 'gate-lock-missing', route: '*', width: '*', detail: `${LOCK_PATH} is absent — the instrument is unowned; the operator's lock file must exist` });
  } else if (lock.digest !== gateDigest) {
    fails.push({ rule: 'gate-modified', route: '*', width: '*', detail: `${LOCK_PATH} records ${String(lock.digest).slice(0, 12)}… for ${GATE_NAME}; the gate on disk hashes to ${String(gateDigest).slice(0, 12)}… — the instrument changed; editing the lock is the operator's deliberate act, not the gate's` });
  }
  if (edgesMalformed(edges)) {
    fails.push({ rule: edges ? 'edges-malformed' : 'edges-missing', route: '*', width: '*', detail: edges ? `${EDGES_PATH} is not readable as { at:number, starts:number[], ends:number[], routes?: { <route>: { starts:number[], ends:number[] } } }` : `${EDGES_PATH} is absent — the gate reads the operator's ratified edges and never writes them` });
  }
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, width: r.width, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    const leaves = r.leaves || [];
    if (leaves.length < LEAF_FLOOR) {
      fails.push({ rule: 'probe-underreach', route: r.route, width: r.width, detail: `the page has ${leaves.length} leaves; a gate that measures < ${LEAF_FLOOR} boxes on a route has found wrappers` });
    }
    if (typeof r.scrollW === 'number' && typeof r.layoutW === 'number' && r.scrollW > r.layoutW) {
      fails.push({ rule: 'overflow', route: r.route, width: r.width, detail: `document scrollWidth ${r.scrollW} > layout viewport ${r.layoutW} — the composition overflows its box` });
    }
    if (!edgesMalformed(edges) && r.width === edges.at && SHIPPED_ROUTES.includes(r.route)) {
      const starts = cluster(leaves.map((l) => l.left));
      const ends = cluster(leaves.map((l) => l.right));
      // D660(a): a route named in the file's `routes` map is held to its OWN sets; absent, fall back
      // to the top-level sets. A per-route `exempt` overrides; otherwise the top-level exempt applies.
      const exp = (edges.routes && edges.routes[r.route]) || edges;
      const exemptVals = Object.values(exp.exempt || edges.exempt || {});
      const required = starts.filter((s) => !exemptVals.some((e) => Math.abs(s - e) <= TOL));
      if (!nearSet(required, [...exp.starts].sort((a, b) => a - b))) {
        fails.push({ rule: 'starts-mismatch', route: r.route, width: r.width, detail: `measured starts [${starts.join(', ')}] (required after exemptions [${required.join(', ')}]) != ratified [${exp.starts.join(', ')}] — request an amendment to ${EDGES_PATH} with the box SVG attached; do not edit the gate` });
      }
      if (!nearSet(ends, [...exp.ends].sort((a, b) => a - b))) {
        fails.push({ rule: 'ends-mismatch', route: r.route, width: r.width, detail: `measured ends [${ends.join(', ')}] != ratified [${exp.ends.join(', ')}] — request an amendment to ${EDGES_PATH} with the box SVG attached; do not edit the gate` });
      }
    }
  }
  return fails;
};

/** Parse the JSON report page-measure prints: from the first line that is a bare `{` (check-axis.mjs). */
export const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The picture of the measurement: one outlined rectangle per leaf, labelled vertical guides at each
 * clustered start and end. Not a diagram of the design — evidence about the gate. Four rectangles on
 * a 120-box page is self-evidently broken and nobody has to be persuaded.
 */
export const boxesSvg = (rep, { route, width, corrected }) => {
  const w = rep.layoutW || rep.vw || width;
  const h = Math.max(rep.docH || 0, ...(rep.leaves || []).map((l) => l.top + l.height + 40), 200);
  const starts = cluster((rep.leaves || []).map((l) => l.left));
  const ends = cluster((rep.leaves || []).map((l) => l.right));
  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" font-family="monospace" font-size="11">`);
  parts.push(`<rect width="${w}" height="${h}" fill="#faf9f6"/>`);
  parts.push(`<text x="8" y="16" fill="#333">check:fingerprint box evidence — ${esc(route)} @${width}${corrected ? ` (layout viewport corrected from --window-size ${corrected})` : ''} — ${(rep.leaves || []).length} leaves, shell ${rep.shell ? `${rep.shell.left}-&gt;${rep.shell.right}` : 'none'}</text>`);
  for (const l of rep.leaves || []) {
    parts.push(`<rect x="${l.left}" y="${l.top}" width="${l.width}" height="${l.height}" fill="none" stroke="#1d4ed8" stroke-width="1"><title>${esc(`${l.tag}: ${l.text} [${l.left}-${l.right}]`)}</title></rect>`);
  }
  for (const s of starts) {
    parts.push(`<line x1="${s}" y1="24" x2="${s}" y2="${h}" stroke="#dc2626" stroke-width="1" stroke-dasharray="4 3"/><text x="${s + 3}" y="36" fill="#dc2626">start ${s}</text>`);
  }
  for (const e of ends) {
    parts.push(`<line x1="${e}" y1="24" x2="${e}" y2="${h}" stroke="#059669" stroke-width="1" stroke-dasharray="1 3"/><text x="${e - 3}" y="${h - 8}" fill="#059669" text-anchor="end">end ${e}</text>`);
  }
  parts.push('</svg>');
  return parts.join('\n');
};

const measureRoute = (route, w, h, probePath, distDir = resolve('dist/client')) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', distDir, route, probePath, String(w), String(h),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

/**
 * Measure with the scrollbar correction: one pass at `w` reads the delta (innerWidth - clientWidth),
 * and if the scrollbar ate into the layout viewport the route is re-measured at `w + delta` so the
 * LAYOUT viewport equals the ratified width. The delta is read from the page, never hard-coded; a
 * page with no scrollbar measures once.
 */
const measureRouteCorrected = (route, w, h, probePath, distDir) => {
  let rep = measureRoute(route, w, h, probePath, distDir);
  if (rep && !(rep.errors && rep.errors.length) && typeof rep.vw === 'number' && typeof rep.layoutW === 'number') {
    const delta = rep.vw - rep.layoutW;
    if (delta > 0) {
      const rep2 = measureRoute(route, w + delta, h, probePath, distDir);
      if (rep2 && !(rep2.errors && rep2.errors.length)) {
        rep2.correctedFrom = w;
        rep2.scrollbarDelta = delta;
        rep = rep2;
      }
    }
  }
  return rep;
};

const routeSlug = (route) => (route === '/' ? 'index' : route.replace(/^\//, '').replace(/\//g, '-'));

const runSelftest = () => {
  // A synthetic report: n leaves, all starting at `start`, alternating ends, at `width`.
  const mk = (route, width, n, start = 380, ends = [943, 1543], extra = {}) => ({
    route, width,
    leaves: Array.from({ length: n }, (_, i) => ({
      tag: 'p', text: `leaf ${i}`, left: start, right: ends[i % ends.length],
      top: 40 + i * 24, width: ends[i % ends.length] - start, height: 20,
    })),
    shell: { left: 378, right: 1542 }, vw: width, layoutW: width, scrollW: width, docH: 40 + n * 24,
    ...extra,
  });
  const EDGES = { ratified: '2026-12-12', at: 1920, starts: [380], ends: [943, 1543], exempt: { 'nav-wordmark': 396 } };
  const DIGEST = 'a'.repeat(64);
  const base = { edges: EDGES, lock: { present: true, digest: DIGEST }, gateDigest: DIGEST };
  const withLeaf = (rep, leaf) => ({ ...rep, leaves: [...rep.leaves, leaf] });
  const cases = [
    { name: 'clean control: 47 leaves, ratified starts and ends at 1920', opts: base, rep: [mk('/', 1920, 47)], want: [] },
    { name: 'clean control: the exempt wordmark start is absorbed, not required', opts: base, rep: [withLeaf(mk('/', 1920, 30), { tag: 'a', text: 'Matheapolis', left: 396, right: 943, top: 16, width: 547, height: 24 })], want: [] },
    { name: 'probe-underreach: 4 leaves is a wrapper count, not a page', opts: base, rep: [mk('/', 1920, 4)], want: ['probe-underreach'] },
    { name: 'probe-underreach boundary: 24 leaves fails, 25 passes', opts: base, rep: [mk('/dates', 1920, 24), mk('/dates', 1920, 25, 380, [943, 1543], { route: '/dates2' })], want: ['probe-underreach'] },
    { name: 'a start that is neither ratified nor exempt is a starts-mismatch', opts: base, rep: [withLeaf(mk('/dates', 1920, 30), { tag: 'dt', text: 'x', left: 455, right: 943, top: 100, width: 488, height: 20 })], want: ['starts-mismatch'] },
    { name: 'an exempt-adjacent start 4px off the exempt value is NOT absorbed', opts: base, rep: [withLeaf(mk('/join', 1920, 30), { tag: 'a', text: 'x', left: 400, right: 943, top: 16, width: 543, height: 24 })], want: ['starts-mismatch'] },
    { name: 'the origin missing entirely is a starts-mismatch', opts: base, rep: [mk('/chat', 1920, 30, 455, [943, 1543])], want: ['starts-mismatch'] },
    { name: 'an end that is not ratified is an ends-mismatch', opts: base, rep: [withLeaf(mk('/', 1920, 30), { tag: 'p', text: 'x', left: 380, right: 1200, top: 100, width: 820, height: 20 })], want: ['ends-mismatch'] },
    { name: 'a missing route (never posted) is red, not skipped', opts: base, rep: [{ route: '/specimen', width: 1920, errors: ['no page for route'] }], want: ['measure-error'] },
    { name: 'overflow is red: scrollWidth past the layout viewport', opts: base, rep: [mk('/', 1920, 30, 380, [943, 1543], { scrollW: 2000 })], want: ['overflow'] },
    { name: 'the lock absent: the instrument is unowned', opts: { ...base, lock: null }, rep: [mk('/', 1920, 30)], want: ['gate-lock-missing'] },
    { name: 'gate-modified: the digest on disk is not the digest the lock records', opts: { ...base, gateDigest: 'b'.repeat(64) }, rep: [mk('/', 1920, 30)], want: ['gate-modified'] },
    { name: 'edges-missing: no ratified composition, the gate cannot assert — silence is not a pass', opts: { ...base, edges: null }, rep: [mk('/', 1920, 30)], want: ['edges-missing'] },
    { name: 'edges-malformed: starts is not an array', opts: { ...base, edges: { at: 1920, starts: '380', ends: [] } }, rep: [mk('/', 1920, 30)], want: ['edges-malformed'] },
    { name: 'a width the file does not ratify gets the floor, not the edge rules', opts: base, rep: [mk('/', 1440, 30, 132, [701, 1296])], want: [] },
    { name: 'the canary route is measured but not held to the shipped edges', opts: base, rep: [mk('/specimen', 1920, 30, 100, [500, 900])], want: [] },
    // D660(a): the per-route `routes` map — override, fallback, malformed entry, exempt inheritance.
    { name: 'per-route sets override the top-level for their route (D660a)', opts: { ...base, edges: { ...EDGES, starts: [999], ends: [999], routes: { '/dates': { starts: [380], ends: [943, 1543] } } } }, rep: [mk('/dates', 1920, 30)], want: [] },
    { name: 'a route absent from the routes map falls back to the top-level sets (D660a)', opts: { ...base, edges: { ...EDGES, starts: [999], ends: [999], routes: { '/dates': { starts: [380], ends: [943, 1543] } } } }, rep: [mk('/join', 1920, 30)], want: ['starts-mismatch', 'ends-mismatch'] },
    { name: 'a per-route entry without both arrays is edges-malformed (D660a)', opts: { ...base, edges: { ...EDGES, routes: { '/': { starts: '380' } } } }, rep: [mk('/', 1920, 30)], want: ['edges-malformed'] },
    { name: 'a per-route entry inherits the top-level exempt (D660a)', opts: { ...base, edges: { ...EDGES, routes: { '/chat': { starts: [380], ends: [943, 1543] } } } }, rep: [withLeaf(mk('/chat', 1920, 30), { tag: 'a', text: 'wordmark-ish', left: 396, right: 943, top: 16, width: 547, height: 24 })], want: [] },
    { name: 'a per-route exempt overrides the top-level one (D660a)', opts: { ...base, edges: { ...EDGES, routes: { '/dates': { starts: [380], ends: [943, 1543], exempt: { 'nav-wordmark': 500 } } } } }, rep: [withLeaf(mk('/dates', 1920, 30), { tag: 'a', text: 'x', left: 500, right: 943, top: 16, width: 443, height: 24 })], want: [] },
    { name: 'clean control across all five routes at three widths (edge rules bind only at the ratified width on shipped routes)', opts: base, rep: WIDTHS.flatMap(({ w }) => ROUTES.map((rt) => mk(rt, w, 30, 380, [943, 1543]))), want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = fingerprintFindings(c.rep, c.opts).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(72)} ${[...new Set(got)].join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:fingerprint selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:fingerprint: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
    process.exit(1);
  }
  const probeDir = resolve('.design/tmp-fingerprint');
  mkdirSync(probeDir, { recursive: true });
  const probePath = resolve(probeDir, 'fingerprint-measure.js');
  writeFileSync(probePath, PROBE_SOURCE);

  // The operator's two files, read and never written.
  let edges = null;
  try { edges = JSON.parse(readFileSync(resolve(EDGES_PATH), 'utf8')); } catch { edges = null; }
  let lock = null;
  try {
    const parsed = JSON.parse(readFileSync(resolve(LOCK_PATH), 'utf8'));
    lock = { present: true, digest: parsed && parsed[GATE_NAME] };
  } catch { lock = { present: false, digest: null }; }
  const gateDigest = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex');

  // The canary's fixture build (ruling 3c, D655): always built, never stamped.
  try {
    execFileSync(resolve('node_modules/.bin/astro'), ['build', '--config', 'fixture/astro.config.mjs'],
      { stdio: 'ignore', timeout: 180_000 });
  } catch (err) {
    console.error('check:fingerprint: the canary fixture build failed — `node_modules/.bin/astro build --config fixture/astro.config.mjs`');
    console.error(String(err.message || err).split('\n').filter((l) => l.trim()).slice(-5).join('\n'));
    process.exit(1);
  }

  const reports = [];
  for (const { w, h } of WIDTHS) {
    for (const route of ROUTES) {
      let rep;
      try {
        rep = measureRouteCorrected(route, w, h, probePath, route === CANARY_ROUTE ? FIXTURE_DIST : undefined);
      } catch (err) {
        rep = { route, width: w, errors: [String(err.message || err).split('\n').filter((l) => l.trim()).slice(-1)[0] || 'measure failed'] };
      }
      if (!rep) rep = { route, width: w, errors: ['the page never posted a report'] };
      rep.route = route; rep.width = w;
      reports.push(rep);

      // The box SVG: tracked for the four shipped routes at the ratified width, scratch for the rest.
      if (!rep.errors || !rep.errors.length) {
        const ratified = !edgesMalformed(edges) && w === edges.at;
        const tracked = ratified && SHIPPED_ROUTES.includes(route);
        const dir = tracked ? resolve(SVG_TRACKED_DIR) : resolve(SVG_SCRATCH_DIR);
        mkdirSync(dir, { recursive: true });
        const file = resolve(dir, `${routeSlug(route)}-${w}-boxes.svg`);
        writeFileSync(file, boxesSvg(rep, { route, width: w, corrected: rep.correctedFrom }));
      }
    }
  }

  const fails = fingerprintFindings(reports, { edges, lock, gateDigest });
  for (const { w } of WIDTHS) {
    console.log(`\n@ ${w}px:`);
    for (const r of reports.filter((r) => r.width === w)) {
      if (r.errors && r.errors.length) { console.log(`  ${r.route.padEnd(11)} FAIL: ${r.errors.join('; ')}`); continue; }
      const leaves = r.leaves || [];
      const starts = cluster(leaves.map((l) => l.left));
      const ends = cluster(leaves.map((l) => l.right));
      const corr = r.correctedFrom ? ` (window ${r.correctedFrom}+${r.scrollbarDelta} scrollbar)` : '';
      console.log(`  ${r.route.padEnd(11)} leaves=${String(leaves.length).padStart(3)}  starts [${starts.join(', ')}]  ends [${ends.join(', ')}]${corr}`);
    }
  }
  console.log('');
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route} @${f.width}: ${f.detail}`);
  const pass = !fails.length;
  console.log(pass ? `\nPASS — every route holds its ratified edges at ${edges && edges.at}px (per-route where the file names one) and measures at least ${LEAF_FLOOR} leaves everywhere.` : `\n${fails.length} fingerprint finding(s).`);
  process.exit(pass ? 0 : 1);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();