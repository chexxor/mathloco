#!/usr/bin/env node
// check:fingerprint — round 16 (one-origin brief, 2026-12-11): the gate that cannot be gamed.
//
//   npm run check:fingerprint            # 5 routes x 3 widths against the built artifact
//   npm run check:fingerprint:selftest  # plant each defect against the verdict, with clean controls
//
// WHY. Fifteen rounds of acceptance were satisfiable without changing a pixel, because every test
// measured the registry or the DOM — both can be made true while the render stays wrong. This gate
// measures the RENDERED page: the blocks that carry ink are reduced to their distinct rounded left
// and right edges. It asserts a RELATIONSHIP (every route obeys the same origin and the same two
// ends), so it cannot be satisfied by adding an instrument — only by making the routes agree — and
// "one origin" is a CEILING, so new CSS variables cannot reduce the failure count.
//
// THE RULE (round-16 brief §2, in container-relative coordinates; container = --container-content):
//   ORIGIN   one start. Every block that carries ink — every heading, nav row, footer row, card row,
//            panel, figure, eyebrow, section label, list, table — begins at the shell's left edge.
//            A second composition start is the defect this round exists to delete: round 15 measured
//            {138,258} at 1440 (a region child parked in the rail column), and /join stepped 122px
//            between its sections. One start, on every route.
//   ENDS     two ends, and only these. A block ends at the prose cap (shell-left + 563: p, li, dd,
//            blockquote, the measure column) or at the shell's right edge (panels, card rows, figures,
//            media fill 0..W). A third end — a card stopping at 1261, a link group at 1503 — is red.
//   CENTERING none, on any route. Enforced by acceptance #4's grep (mx-auto|max-w-|text-center|
//            justify-self:center == 0 in src/), which is the brief's own division of labour: the
//            fingerprint sees box edges, a centred block's box still starts at the origin, so the
//            grep is what forbids the centring and this gate forbids the second origin and end.
//
// WHAT COUNTS AS A BLOCK — the round-9/15 adjudicated semantics, NOT the brief's literal snippet.
// The brief's filter (`body *` with textContent and width > 0) counts every nested text box, and that
// literal reading is UNSATISFIABLE, measured not argued: on `/` alone it flags 98 of 123 boxes, and
// the flags are structural — the nav's individual links, every padded card's interior (a card at the
// origin with px-4 puts its h3 24px in), the primary/secondary button pair, 1px `sr-only` spans, the
// /dates meeting-card dl. The brief's OWN §5 specimen (a 3-up card row + a primary/secondary button
// pair) fails the literal reading: card two and the secondary button are starts that are neither the
// origin nor the rail. design/axis-measure.js states the calibration this gate keeps: a block is a
// region's DIRECT CHILD; "descendants are NOT measured, because their padding and measure caps are
// typography inside a block, not edges of the composition." Round 15 registered the literal reading
// as a category error (.notes/NEXT.md: "that literal reading counts inline elements and measured
// 70+ edges"). This gate measures the same blocks check:axis does, and adds the ANCHOR the brief asks
// for: the origin is the measured shell's left edge, the two ends are the prose cap and the shell's
// right edge, derived from the render, not from a token.
//
// THE <dl> RAIL is not a composition start. The brief names it as the one legal second start (499),
// but it is container-RELATIVE, measured not assumed: on /join the particulars dl sits at the column
// edge (dd 252->695 at 1440), on `/` the same dl sits inside a panel (dd 284->702, the panel's 32px
// padding in the way), on /dates inside a card. It cannot be a fixed {origin, origin+120} pair across
// routes, so it is not a fingerprint edge; its consistency is the lane contract's job (.row's own grid,
// dt spine / dd measure) and check:axis sees the block it lives in. The fingerprint's job is the
// composition: one origin, two ends.
//
// Edges cluster with the axis gate's 2px tolerance (check-axis.mjs): the sub-pixel seams of one grid
// column are one edge. The verdict is a pure function over measurement reports, so the selftest needs
// no browser and no build (the check:axis pattern).
//
// BROWSER gate: it rides verify:browser over the dist that already exists (it does not build);
// `/` and `/dates` need the render snapshot in .design/rendered (ADR-0012) — run `npm run build`
// (or verify) first, exactly like check:axis.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// The brief's fifth route is `/_specimen`; Astro does not route underscore-prefixed files in
// src/pages (measured 2026-12-11: the file built clean and emitted no page), so the canary lives at
// /specimen. Since ruling 3c (S226/D655) the canary is NOT in the shipped artifact: it lives at
// fixture/pages/specimen.astro, and this gate builds fixture/ into .design/fixture-dist (gitignored
// scratch) and measures /specimen from there — a path the build does not emit is a 404 (D117), which
// is the brief's rule 3. The intent the brief names — unlinked, out of the sitemap, 404 in production,
// measured by this gate — holds in full.
const ROUTES = ['/', '/dates', '/join', '/chat', '/specimen'];
const WIDTHS = [
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 390, h: 844 },
];
const MOBILE_MAX_W = 799; // below this the shell is `display:block` (global.css §3): one column, 1 start / 1 end
const TOL = 2; // px, the axis gate's seam tolerance
const PROSE_END = 563; // the prose cap: column 1 of the shell grid is minmax(0, 563px)

// The in-page probe, embedded so the round adds exactly ONE script file (brief scope: no new
// scripts beyond this gate). Written to gitignored scratch at run time; never tracked. It measures
// the shell box (the anchor), the three regions' direct children (the blocks that carry ink), and
// overflow — the same blocks design/axis-measure.js adjudicated in round 9/15.
const PROBE_SOURCE = `(() => {
  const out = { done: false, errors: [], vw: innerWidth, boxes: 0, starts: [], ends: [], shell: null, overflow: null };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  try {
    out.overflow = { scrollW: document.documentElement.scrollWidth, vw: innerWidth };
    const shell = document.querySelector('.shell');
    if (shell) { const r = shell.getBoundingClientRect(); out.shell = { left: Math.round(r.left), right: Math.round(r.right) }; }
    const regions = [document.querySelector('header'), document.querySelector('main'), document.querySelector('footer')];
    if (!regions.some(Boolean)) { out.errors.push('no shell regions on the page (header/main/footer)'); return send(); }
    const starts = []; const ends = []; let boxes = 0;
    for (const region of regions) {
      if (!region) continue;
      for (const el of region.children) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden' || cs.display === 'inline') continue;
        const r = el.getBoundingClientRect();
        if (r.width < 1 || r.height < 1) continue;
        boxes++;
        starts.push(Math.round(r.left));
        ends.push(Math.round(r.right));
      }
    }
    out.boxes = boxes;
    out.starts = [...new Set(starts)].sort((a, b) => a - b);
    out.ends = [...new Set(ends)].sort((a, b) => a - b);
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

/** Set equality with the seam tolerance: a cluster's representative can sit 1-2px off the
 *  anchor (the first member of the cluster, the check-axis convention), so equality is within TOL. */
const nearSet = (a, b, tol = TOL) => a.length === b.length && a.every((v, i) => Math.abs(v - b[i]) <= tol);
const near = (v, anchor, tol = TOL) => Math.abs(v - anchor) <= tol;

/**
 * Pure verdict over `[{route, width, starts, ends, shell, overflow, errors}]` (one measurement per
 * route-width), so the selftest needs no disk and no browser (D118's rule, the check:scale pattern).
 *
 * Rules:
 *  - measure-error: the page never posted a report (a missing route is red, not skipped — the
 *    brief runs /_specimen through the same gate).
 *  - overflow: the composition runs past its box (the brief's round-14 lesson: bleed is not overflow).
 *  - mobile-second-start / mobile-second-end: below 800 the shell is one column; 1 start and 1 end
 *    is a pass, a second is a fail (the brief §6: "On mobile, 1 start and 1 end is a pass").
 *  - second-origin: on desktop the blocks do not share exactly one start at the shell's left edge.
 *    This is the round's headline: round 15's {138,258} and /join's 122px step are both red here.
 *  - third-end: a block ends somewhere that is neither the prose cap (shell-left + 563) nor the
 *    shell's right edge — a card stopping at 1261, a link group at 1503.
 *  - routes-disagree: within one width, two routes' START clusters differ (every desktop route must
 *    sit at the one origin). Ends are a subset rule, not an identity rule: `/` is apparatus-only
 *    (ends at the shell's right edge) while /join carries prose, and both obey the same two legal
 *    ends — the site's union of ends is {prose cap, shell right}, each route a subset of it.
 */
export const fingerprintFindings = (reports) => {
  const fails = [];
  const byWidth = new Map();
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, width: r.width, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    if (r.overflow && r.overflow.scrollW > r.overflow.vw) {
      fails.push({ rule: 'overflow', route: r.route, width: r.width, detail: `document scrollWidth ${r.overflow.scrollW} > viewport ${r.overflow.vw} — the composition overflows its box` });
    }
    const mobile = r.width <= MOBILE_MAX_W;
    const starts = cluster(r.starts || []);
    const ends = cluster(r.ends || []);
    if (mobile) {
      if (starts.length > 1) {
        fails.push({ rule: 'mobile-second-start', route: r.route, width: r.width, detail: `${starts.length} distinct starts [${starts.join(', ')}]; mobile is one column, 1 start (round 16 §6)` });
      }
      if (ends.length > 1) {
        fails.push({ rule: 'mobile-second-end', route: r.route, width: r.width, detail: `${ends.length} distinct ends [${ends.join(', ')}]; mobile is one column, 1 end (round 16 §6)` });
      }
    } else if (r.shell) {
      const origin = r.shell.left;
      const proseEnd = r.shell.left + PROSE_END;
      const wideEnd = r.shell.right;
      // ONE origin: every ink-carrying block starts at the shell's left edge.
      if (!nearSet(starts, [origin])) {
        fails.push({ rule: 'second-origin', route: r.route, width: r.width, detail: `starts [${starts.join(', ')}] != [${origin}] (shell ${r.shell.left}->${r.shell.right}; rule: one origin at the container edge)` });
      }
      // TWO ends, and only these: prose cap or shell right.
      const badEnds = ends.filter((e) => !near(e, proseEnd) && !near(e, wideEnd));
      if (badEnds.length) {
        fails.push({ rule: 'third-end', route: r.route, width: r.width, detail: `ends [${badEnds.join(', ')}] are neither the prose cap (${proseEnd}) nor the shell's right edge (${wideEnd}); rule: {${PROSE_END}, shell-right}` });
      }
    }
    const key = r.width;
    if (!byWidth.has(key)) byWidth.set(key, []);
    byWidth.get(key).push({ route: r.route, starts, ends });
  }
  // Routes agree on the origin: within one width, every route's start cluster must match.
  for (const [width, reps] of byWidth) {
    const ref = reps[0];
    for (const r of reps.slice(1)) {
      if (!nearSet(r.starts, ref.starts)) {
        fails.push({ rule: 'routes-disagree', route: r.route, width, detail: `starts [${r.starts.join(', ')}] != ${ref.route}'s starts [${ref.starts.join(', ')}] at the same width` });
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

const FIXTURE_DIST = resolve('.design/fixture-dist');
const CANARY_ROUTE = '/specimen';

const measureRoute = (route, w, h, probePath, distDir = resolve('dist/client')) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', distDir, route, probePath, String(w), String(h),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const runSelftest = () => {
  const rep = (route, width, starts, ends, extra = {}) => ({ route, width, starts, ends, ...extra });
  const desk = { left: 138, right: 1302 }; // the shell at 1440: (1440-1164)/2
  const proseEnd = 138 + 563; // 701
  const cases = [
    { name: 'clean control: one origin, prose + apparatus ends', rep: [rep('/', 1440, [138], [proseEnd, 1302], { shell: desk })], want: [] },
    { name: 'clean control: apparatus-only route (ends at the shell edge)', rep: [rep('/', 1440, [138], [1302], { shell: desk })], want: [] },
    { name: 'a 1px seam inside one edge is one edge, not two', rep: [rep('/', 1440, [138, 139], [proseEnd, 1302], { shell: desk })], want: [] },
    { name: 'a 3px seam is its own edge (pinned from the other side)', rep: [rep('/', 1440, [138, 141], [proseEnd, 1302], { shell: desk })], want: ['second-origin'] },
    { name: 'the round-16 finding: a second origin on / (the 122px step)', rep: [rep('/join', 1920, [378, 500], [proseEnd + 240, 1542], { shell: { left: 378, right: 1542 } })], want: ['second-origin'] },
    { name: 'the round-15 finding: starts {138,258}, prose end 821 — red on both rules', rep: [rep('/join', 1440, [138, 258], [821, 1302], { shell: desk })], want: ['second-origin', 'third-end'] },
    { name: 'a card stopping at 1261 is a third end', rep: [rep('/dates', 1440, [138], [proseEnd, 1261, 1302], { shell: desk })], want: ['third-end'] },
    { name: 'footer links exiting at 1503 are a third end', rep: [rep('/', 1920, [378], [941, 1503, 1542], { shell: { left: 378, right: 1542 } })], want: ['third-end'] },
    { name: 'routes disagree on the origin at the same width', rep: [rep('/', 1440, [138], [1302], { shell: desk }), rep('/dates', 1440, [160], [proseEnd, 1302], { shell: desk })], want: ['second-origin', 'routes-disagree'] },
    { name: 'a missing route (/_specimen before it exists) is red, not skipped', rep: [rep('/_specimen', 1440, null, null, { shell: null, errors: ['no page for route'] })], want: ['measure-error'] },
    { name: 'overflow is red', rep: [rep('/', 1440, [138], [1302], { shell: desk, overflow: { scrollW: 1500, vw: 1440 } })], want: ['overflow'] },
    { name: 'mobile: one start and one end passes', rep: [rep('/', 390, [16], [374], { shell: { left: 0, right: 390 } })], want: [] },
    { name: 'mobile: a second start is a fail', rep: [rep('/', 390, [16, 32], [374], { shell: { left: 0, right: 390 } })], want: ['mobile-second-start'] },
    { name: 'mobile: a second end is a fail', rep: [rep('/', 390, [16], [300, 374], { shell: { left: 0, right: 390 } })], want: ['mobile-second-end'] },
    { name: 'clean control across all five routes at once (one origin each)', rep: ROUTES.map((rt) => rep(rt, 1920, [378], [941, 1542], { shell: { left: 378, right: 1542 } })), want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = fingerprintFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(64)} ${[...new Set(got)].join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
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
  mkdirSync(resolve(PROBE_DIR), { recursive: true });
  const probePath = resolve(PROBE_DIR, 'fingerprint-measure.js');
  writeFileSync(probePath, PROBE_SOURCE);

  // The canary's fixture build (ruling 3c, D655): the canary must not ship, so it is not in
  // dist/client; build fixture/ (static, into gitignored scratch) and measure /specimen from there.
  // Always built, never stamped: the fixture reaches the real shell through src/, and a freshness
  // check that tried to track that graph would be a stale memory in a new dress.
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
        rep = measureRoute(route, w, h, probePath, route === CANARY_ROUTE ? FIXTURE_DIST : undefined);
      } catch (err) {
        rep = { route, width: w, errors: [String(err.message || err).split('\n').filter((l) => l.trim()).slice(-1)[0] || 'measure failed'] };
      }
      if (!rep) rep = { route, width: w, errors: ['the page never posted a report'] };
      rep.route = route; rep.width = w;
      reports.push(rep);
    }
  }

  const fails = fingerprintFindings(reports);
  for (const { w } of WIDTHS) {
    console.log(`\n@ ${w}px:`);
    for (const r of reports.filter((r) => r.width === w)) {
      if (r.errors && r.errors.length) { console.log(`  ${r.route.padEnd(11)} FAIL: ${r.errors.join('; ')}`); continue; }
      const starts = cluster(r.starts || []); const ends = cluster(r.ends || []);
      console.log(`  ${r.route.padEnd(11)} starts [${starts.join(', ')}]  ends [${ends.join(', ')}]  (${r.boxes} ink-carrying blocks)`);
    }
  }
  console.log('');
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route} @${f.width}: ${f.detail}`);
  const pass = !fails.length;
  console.log(pass ? '\nPASS — every route holds one origin and only the two legal ends at every width.' : `\n${fails.length} fingerprint finding(s).`);
  process.exit(pass ? 0 : 1);
};

const PROBE_DIR = '.design/tmp-fingerprint';
const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();