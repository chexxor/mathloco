#!/usr/bin/env node
// check:registers — G1 of the round-9 composition brief (2026-12-09 §1/§7): per route, at most 4 distinct
// type steps in the rendered headings+body, the H1 at least 1.5x the body, and the H1 carrying a claim
// rather than a nav label word. "Today: 4 reds (every H1 is a label)" was the finding this gate opens for;
// round 9 §1's kicker/headline/lede mastheads and the role rule R1-R4 are what bring the count down, and
// this gate is what keeps a fifth step or a label-word H1 from creeping back.
//
//   npm run check:registers            # every served route at 1240, in the browser set
//   npm run check:registers:selftest   # plant each defect against the verdict, with clean controls
//
// It is a BROWSER gate for the same reason check:axis is: a "step" is a rendered size, and it only exists
// once a browser has laid the page out. It rides the verify:browser set over the dist that already exists
// (it does not build). The verdict is a pure function over measurement reports (`registerFindings`), so
// the selftest plants without a browser and without a build (the check:axis pattern).
//
// What counts as a step: the distinct computed font sizes of rendered h1-h6 and p/li elements that paint
// words of their own, chrome registers (uppercase label/micro at <= 14px) excluded — §1 puts those in R4,
// a different register from the headings+body this rule counts. The nav labels are read off the page's own
// <nav> elements, so the "H1 is not a label word" comparison is against the map the page ships, never
// against a list typed here (round 9 §1: nav labels stay exactly as they are).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const MAX_STEPS = 4;
const H1_RATIO = 1.5;
const RATIO_TOL = 0.05; // px: the computed sizes are rounded to 0.1px; a ratio is compared with room for that.

/**
 * Pure verdict over `[{route, sizes, body, h1, navLabels, errors}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:axis pattern).
 */
export const registerFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    const sizes = r.sizes || [];
    if (sizes.length > MAX_STEPS) {
      fails.push({ rule: 'too-many-steps', route: r.route, detail: `${sizes.length} distinct type steps in headings+body [${sizes.join(', ')}px]; max ${MAX_STEPS} (round 9 §1 G1: the role rule R1-R4 assigns each register a step, and a page that spends five is a page with no hierarchy)` });
    }
    if (!r.h1) {
      fails.push({ rule: 'h1-missing', route: r.route, detail: "the route paints no h1 — the §1 masthead (kicker/headline/lede) needs one to hang on" });
      continue;
    }
    if (r.body > 0 && r.h1.size < H1_RATIO * r.body - RATIO_TOL) {
      fails.push({ rule: 'h1-under-scaled', route: r.route, detail: `the h1 is ${r.h1.size}px against a ${r.body}px body — ${(r.h1.size / r.body).toFixed(2)}x; §1 requires >= ${H1_RATIO}x ("Dates" and "Join the club" at heading/body = 1.73x were still too small for a masthead — the display steps exist for this)` });
    }
    const h1Text = String(r.h1.text || '').trim().toLowerCase();
    for (const label of r.navLabels || []) {
      const l = String(label).trim().toLowerCase();
      if (l && l === h1Text && !/\s/.test(l)) {
        fails.push({ rule: 'h1-is-nav-label', route: r.route, detail: `the h1 reads "${r.h1.text}" — the nav’s own word for the page. §1: the nav is a map, the page’s headline is a message; the H1 slot carries a claim (kicker micro-caps / display headline / lede structure), not a category word` });
        break;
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
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/registers-measure.js'),
    String(WIDTH), String(HEIGHT),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const runSelftest = () => {
  const report = (route, sizes, body, h1, navLabels = ['Dates', 'Chat', 'Join'], extra = {}) => ({ route, sizes, body, h1, navLabels, ...extra });
  const cases = [
    { name: 'clean control: four steps, a display h1, a claim', rep: [report('/', [11.1, 17.6, 21.1, 62.9], 17.6, { size: 62.9, text: 'Two dates left this year, and what happens at each' })], want: [] },
    { name: 'a fifth step is a finding', rep: [report('/dates', [11.1, 17.6, 21.1, 25.3, 62.9], 17.6, { size: 62.9, text: 'A claim, not a label' })], want: ['too-many-steps'] },
    { name: 'the h1 under 1.5x the body is under-scaled (1.4x)', rep: [report('/join', [11.1, 17.6, 25.3], 17.6, { size: 24.6, text: 'A claim, not a label' })], want: ['h1-under-scaled'] },
    { name: 'exactly 1.5x passes (the bar is "at least")', rep: [report('/chat', [11.1, 17.6, 26.4], 17.6, { size: 26.4, text: 'A claim, not a label' })], want: [] },
    { name: 'the round-9 finding: the h1 is the nav label word', rep: [report('/dates', [11.1, 17.6, 62.9], 17.6, { size: 62.9, text: 'Dates' })], want: ['h1-is-nav-label'] },
    { name: 'the nav match is case-insensitive', rep: [report('/dates', [11.1, 17.6, 62.9], 17.6, { size: 62.9, text: 'dates' })], want: ['h1-is-nav-label'] },
    { name: 'a claim CONTAINING a nav word is not the label word', rep: [report('/', [11.1, 17.6, 62.9], 17.6, { size: 62.9, text: 'Join the club, one date at a time' })], want: [] },
    { name: 'a page with no h1 is named, not passed', rep: [report('/past', [11.1, 17.6], 17.6, null)], want: ['h1-missing'] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [report('/', null, null, null, [], { errors: ['the page never posted'] })], want: ['measure-error'] },
    { name: 'clean control across several routes at once', rep: [report('/', [11.1, 17.6, 62.9], 17.6, { size: 62.9, text: 'A claim' }), report('/dates', [11.1, 17.6, 62.9], 17.6, { size: 62.9, text: 'Another claim' })], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = registerFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(64)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:registers selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:registers: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
    process.exit(1);
  }
  const routes = servedRoutes(dist);
  const reports = [];
  const missing = [];
  for (const route of routes) {
    const page = pageFile(route, dist);
    // Instrument-blind is a failure, not a skip (the check:tonal-mass contract): `/` and `/dates` are
    // Worker-rendered (ADR-0012), so after a fresh build their HTML only exists in the render snapshot,
    // and a snapshot older than the artifact is refused. A gate that silently skips those two audits the
    // two routes the brief is written for and calls the run green.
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
    console.error(`check:registers: instrument-blind - no readable page for ${missing.join(', ')} (run \`npm run render:snapshot\`; / and /dates are Worker-rendered, ADR-0012)`);
    process.exit(2);
  }
  const fails = registerFindings(reports);
  console.log(`check:registers — ${reports.length} route(s) at ${WIDTH}px, all served routes read`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    console.log(`  ${r.route.padEnd(10)} ${(r.sizes || []).length} step(s) [${(r.sizes || []).join(', ')}px]  h1 ${r.h1 ? `${r.h1.size}px "${r.h1.text}"` : 'NONE'}  body ${r.body}px`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} register finding(s).` : '\nEvery route holds <= 4 steps, a scaled claim-carrying H1.');
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();