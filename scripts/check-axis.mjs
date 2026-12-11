#!/usr/bin/env node
// check:axis — G5 (round 9, composition brief 2026-12-09 §7): per route, the rendered blocks share
// at most 2 distinct inline-start edges and at most 2 distinct inline-end edges. "Today: 4 right
// edges" was the finding this gate opens for; the §3 hanging-label grid is what brings the count to
// two (label lane + prose column on the left; prose column + box on the right).
//
//   npm run check:axis            # every served HTML route at 1240 (the width where the grid is live)
//   npm run check:axis:selftest   # plant each defect against the verdict, with clean controls
//
// It is a BROWSER gate: edges only exist once a browser has laid the page out, so it rides the
// verify:browser set over the dist that already exists (it does not build). Below 800px the shell is
// `display: block` (global.css §3) and every block shares the content box's edges — one edge per
// axis by construction — so 1240 is the width the rule has teeth at, and the gate says so.
//
// ROUND 15 (shell-grid brief, 2026-12-11): the measured root widened from `main` to the shell — the
// direct children of `body`'s three regions (`header`, `main`, `footer`), per design/axis-measure.js.
// The round-9 root could not see the defect it was written for: the nav and the footer sit outside
// `main`, so the two elements that disagreed most were outside the only instrument that could see it,
// and the gate stayed green for six rounds over a page with four left edges (falsification: c2d609b).
//
// The verdict is a pure function over measurement reports (`axisFindings`), so the selftest plants
// without a browser and without a build (the check:scale pattern). The selftest also pins the
// cluster tolerance from both sides: a 1px seam is one edge, a 3px seam is two.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const MAX_EDGES = 2;
const TOL = 2; // px: sub-pixel seams of one grid column are one edge; beyond this they are two.

/** Cluster edge values within `tol` px; returns the cluster representatives, ascending. */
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

/**
 * Pure verdict over `[{route, starts, ends, overflow, errors}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:scale pattern).
 */
export const axisFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    if (r.overflow && r.overflow.scrollW > r.overflow.vw) {
      fails.push({ rule: 'overflow', route: r.route, detail: `document scrollWidth ${r.overflow.scrollW} > viewport ${r.overflow.vw} — the composition overflows its box` });
    }
    const starts = cluster(r.starts || []);
    const ends = cluster(r.ends || []);
    if (starts.length > MAX_EDGES) {
      fails.push({ rule: 'too-many-start-edges', route: r.route, detail: `${starts.length} distinct inline-start edges [${starts.join(', ')}]; max ${MAX_EDGES} (round 9 §7 G5)` });
    }
    if (ends.length > MAX_EDGES) {
      fails.push({ rule: 'too-many-end-edges', route: r.route, detail: `${ends.length} distinct inline-end edges [${ends.join(', ')}]; max ${MAX_EDGES} (round 9 §7 G5)` });
    }
  }
  return fails;
};

/** Parse the JSON report page-measure prints: from the first line that is a bare `{`. */
export const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = (route) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/axis-measure.js'),
    String(WIDTH), String(HEIGHT),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const runSelftest = () => {
  const report = (route, starts, ends, extra = {}) => ({ route, starts, ends, ...extra });
  const cases = [
    { name: 'clean control: the two-axis grid (label+prose starts, prose+box ends)', rep: [report('/', [0, 120], [96, 683])], want: [] },
    { name: 'a 1px seam inside one column is one edge, not two', rep: [report('/chat', [0, 120, 121], [683, 684])], want: [] },
    { name: 'a 3px seam is its own edge, not swallowed by tolerance (pinned from the other side)', rep: [report('/chat', [0, 120, 123], [683])], want: ['too-many-start-edges'] },
    { name: 'the round-9 finding: four right edges', rep: [report('/dates', [0, 120], [96, 560, 620, 683])], want: ['too-many-end-edges'] },
    { name: 'four left edges too', rep: [report('/join', [0, 64, 120, 200], [683])], want: ['too-many-start-edges'] },
    { name: 'overflow is named, not folded into the edge count', rep: [report('/past', [0, 120], [683], { overflow: { scrollW: 1301, vw: 1240 } })], want: ['overflow'] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [report('/', null, null, { errors: ['the page never posted'] })], want: ['measure-error'] },
    { name: 'both axes over the bar report both rules', rep: [report('/', [0, 64, 120, 200], [96, 560, 620, 683])], want: ['too-many-start-edges', 'too-many-end-edges'] },
    { name: 'clean control across several routes at once', rep: [report('/', [0, 120], [96, 683]), report('/dates', [0, 120], [96, 683]), report('/join', [0, 120], [96, 683])], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = axisFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(64)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:axis selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:axis: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
    process.exit(1);
  }
  const routes = servedRoutes(dist);
  const reports = [];
  let skipped = 0;
  for (const route of routes) {
    const page = pageFile(route, dist);
    if (!page) { skipped++; console.log(`  skip ${route}: no HTML page for it (not a document route)`); continue; }
    let rep;
    try {
      rep = measureRoute(route);
    } catch (err) {
      rep = { route, errors: [String(err.message || err).split('\n')[0]] };
    }
    if (!rep) rep = { route, errors: ['the page never posted a report'] };
    else rep.route = route;
    reports.push(rep);
  }
  const fails = axisFindings(reports);
  console.log(`check:axis — ${reports.length} route(s) at ${WIDTH}px (the grid is live at >= 800; below it main is one column by construction), ${skipped} non-document route(s) skipped`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    console.log(`  ${r.route.padEnd(10)} starts [${cluster(r.starts || []).join(', ')}]  ends [${cluster(r.ends || []).join(', ')}]  (${r.blocks} ink-carrying blocks)`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} axis finding(s).` : '\nEvery route holds <= 2 distinct edges per axis.');
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();