#!/usr/bin/env node
// check:macro-space — G2 of the round-9 composition brief (2026-12-09 §2/§7): per route, the gap between
// sections is at least 3x the largest gap within a section, and every section gap is one of {96, 128, 160}
// — the macro steps `--space-section`, `--space-chapter` and their midpoint. "Today: red on all four
// (ceiling 64)" was the finding this gate opens for: the 4px ladder's ceiling is a COMPONENT constraint,
// and page rhythm is a different job (§2). The tokens landed with task 1; this gate is what keeps a
// 48px section break from creeping back.
//
//   npm run check:macro-space            # every served route at 1240, in the browser set
//   npm run check:macro-space:selftest   # plant each defect against the verdict, with clean controls
//
// It is a BROWSER gate for the same reason check:axis is: a gap is a distance between painted boxes, and
// it only exists once a browser has laid the page out. It rides the verify:browser set over the dist that
// already exists (it does not build). The verdict is a pure function over measurement reports
// (`macroFindings`), so the selftest plants without a browser and without a build (the check:axis pattern).
//
// `between` is the gap between consecutive visible top-level children of <main> (the page's section
// breaks); `within` is the largest sibling gap anywhere inside them (the section's own rhythm). Both are
// read by design/macro-space-measure.js; the verdict owns the rules.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const SCALE = [96, 128, 160]; // px: §2's section gaps — --space-section, the midpoint, --space-chapter
const RATIO = 3; // §2: between-section gap >= 3 x within-section gap
const TOL = 2; // px: rounded rects; a gap of 95.5 reads as 96. Beyond this it is a different number.

/**
 * Pure verdict over `[{route, between, within, errors}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:axis pattern).
 */
export const macroFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    const between = r.between || [];
    for (const g of between) {
      if (!SCALE.some((s) => Math.abs(g - s) <= TOL)) {
        fails.push({ rule: 'gap-off-scale', route: r.route, detail: `a section break reads ${g}px — not one of {${SCALE.join(', ')}} (§2: the macro steps are the page's rhythm; a 4px-ladder number at a section break is a ceiling worn as a rule. "Today: red on all four (ceiling 64)" was this finding)` });
      }
    }
    if (between.length) {
      const minBetween = Math.min(...between);
      const within = r.within || 0;
      if (minBetween < RATIO * within - TOL) {
        fails.push({ rule: 'gap-under-3x', route: r.route, detail: `the tightest section break is ${minBetween}px against a ${within}px within-section gap — ${within ? (minBetween / within).toFixed(2) : 'inf'}x; §2 requires >= ${RATIO}x, else the break does not read as a break` });
      }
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
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/macro-space-measure.js'),
    String(WIDTH), String(HEIGHT),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const runSelftest = () => {
  const report = (route, between, within, extra = {}) => ({ route, between, within, ...extra });
  const cases = [
    { name: 'clean control: section and chapter breaks over a 24px rhythm', rep: [report('/', [96, 160], 24)], want: [] },
    { name: 'the round-9 finding: a 64px ceiling at the section break (off-scale AND under 3x of 24)', rep: [report('/dates', [64, 64], 24)], want: ['gap-off-scale', 'gap-off-scale', 'gap-under-3x'] },
    { name: 'a 48px break is off-scale even though the ratio holds', rep: [report('/join', [48], 12)], want: ['gap-off-scale'] },
    { name: 'the ratio rule: 96 over a 64px within-section gap is under 3x', rep: [report('/chat', [96], 64)], want: ['gap-under-3x'] },
    { name: 'exactly 3x passes (96 over 32)', rep: [report('/', [96], 32)], want: [] },
    { name: 'the tolerance edge: 95 reads as 96, 93 does not', rep: [report('/', [95, 93], 24)], want: ['gap-off-scale'] },
    { name: 'one bad break among clean ones names the bad one (and the ratio it breaks)', rep: [report('/', [96, 48, 160], 12)], want: ['gap-off-scale'] },
    { name: 'a single-block route (no breaks) is vacuously clean', rep: [report('/past', [], 24)], want: [] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [report('/', null, null, { errors: ['the page never posted'] })], want: ['measure-error'] },
    { name: 'clean control across several routes at once', rep: [report('/', [96, 96], 24), report('/dates', [128], 32), report('/join', [96, 160], 24)], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = macroFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(64)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:macro-space selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:macro-space: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
    process.exit(1);
  }
  const routes = servedRoutes(dist);
  const reports = [];
  const missing = [];
  for (const route of routes) {
    const page = pageFile(route, dist);
    // Instrument-blind is a failure, not a skip (the check:tonal-mass contract): `/` and `/dates` are
    // Worker-rendered (ADR-0012), so a run whose snapshot predates the artifact would otherwise audit
    // the four static routes and call green while the two routes the brief is written for go unread.
    if (!page) { missing.push(route); continue; }
    let rep;
    try {
      rep = measureRoute(route);
    } catch (err) {
      rep = { route, errors: [String(err.message || err).split('\n')[0]] };
    }
    if (rep) rep.route = route;
    else rep = { route, errors: ['the page never posted a report'] };
    reports.push(rep);
  }
  if (missing.length) {
    console.error(`check:macro-space: instrument-blind - no readable page for ${missing.join(', ')} (run \`npm run render:snapshot\`; / and /dates are Worker-rendered, ADR-0012)`);
    process.exit(2);
  }
  const fails = macroFindings(reports);
  console.log(`check:macro-space — ${reports.length} route(s) at ${WIDTH}px, section gaps must be in {${SCALE.join(', ')}} and >= ${RATIO}x the within-section rhythm, all served routes read`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    console.log(`  ${r.route.padEnd(10)} breaks [${(r.between || []).join(', ')}]px  within-section max ${r.within}px`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} macro-space finding(s).` : `\nEvery route's breaks are macro steps over a quieter rhythm.`);
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();