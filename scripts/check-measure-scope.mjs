#!/usr/bin/env node
// check:measure-scope — N1 (round 13, brief 2026-12-11 §5): the prose measure is a READING rule and
// nothing else. At 1240, every element that is not a reading element (§2's selector: p, h1-h4,
// blockquote, .measure) must carry a computed max-inline-size above 1.5 x `--container-measure`;
// and any non-prose block whose rendered width lands between 0.9 and 1.1 x the measure is the cap
// leaked onto an apparatus element, and is red. Today (pre-fix shape): the round-13 brief counted
// "6+ reds per route"; the survey read 9-18 near-measure blocks per route @measured 2026-12-11 by
// design/fill-survey.mjs.
//
//   npm run check:measure-scope            # every served HTML route at 1240, measured on the built page
//   npm run check:measure-scope:selftest   # plantings + clean controls + threshold pins, no browser
//
// The population is design/fill-measure.js's `scope` report: main's direct children, every
// figure/dl/table, every ul/ol with 4+ items, every element carrying a definite computed
// max-inline-size, and every non-reading block rendering within 0.85-1.15x the measure (the verdict
// re-bounds that superset to the brief's 0.9-1.1). The same element can surface under several
// `why` labels; the verdict de-dupes by (tag, class, width, cap) so one leak is one finding.
//
// It is a BROWSER gate: computed caps and rendered widths only exist once a browser has laid the
// page out, so it rides the verify:browser set over the dist that already exists. The verdict is a
// pure function over measurement reports, so the selftest plants without a browser and without a
// build (the check:axis pattern).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const CAP_RATIO = 1.5; // non-reading caps must EXCEED 1.5 x measure
const NEAR_LO = 0.9; // the brief's leaked-cap band, lower edge (inclusive)
const NEAR_HI = 1.1; // ...upper edge (inclusive)

const dedupe = (scope) => {
  const seen = new Set();
  const out = [];
  for (const s of scope || []) {
    const key = `${s.tag}|${s.cls}|${s.w}|${s.maxW}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
};

/**
 * Pure verdict over `[{route, scope, measurePx, errors}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:axis pattern).
 */
export const measureScopeFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    if (!r.measurePx) {
      fails.push({ rule: 'measure-error', route: r.route, detail: 'the report carried no --container-measure resolution — the rule has no denominator' });
      continue;
    }
    const capBar = CAP_RATIO * r.measurePx;
    for (const s of dedupe(r.scope)) {
      if (s.reading) continue; // the measure is a reading rule; reading elements set it, they do not break it
      const where = `<${s.tag}${s.cls ? `.${s.cls.split(/\s+/)[0]}` : ''}>${s.handles && s.handles.length ? ` [${s.handles.join(',')}]` : ''}`;
      if (s.maxW !== null && s.maxW <= capBar) {
        fails.push({ rule: 'cap-too-tight', route: r.route, detail: `${where} is not reading but carries max-inline-size ${s.maxW}px <= ${Math.round(capBar)}px (1.5 x measure) — an apparatus element under a reading cap; give it none, or a width above the bar` });
      }
      if (s.w >= NEAR_LO * r.measurePx && s.w <= NEAR_HI * r.measurePx) {
        fails.push({ rule: 'near-measure', route: r.route, detail: `${where} renders ${s.w}px, inside 0.9-1.1 x the measure (${Math.round(NEAR_LO * r.measurePx)}-${Math.round(NEAR_HI * r.measurePx)}px) and is not prose — the measure cap leaked onto an apparatus element` });
      }
    }
  }
  return fails;
};

/** Parse the JSON report dist-measure prints: from the first line that is a bare `{` (check-axis's rule). */
export const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = (route) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/fill-measure.js'),
    String(WIDTH), String(HEIGHT),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const entry = (o) => ({ tag: 'div', cls: '', w: 563, maxW: null, reading: false, childOfMain: true, why: 'main-child', handles: [], ...o });
const M = 563.2; // --container-measure at --text-body, the figure the survey read @measured 2026-12-11

const runSelftest = () => {
  const cases = [
    { name: 'clean control: reading sets the cap, main carries the box, apparatus is uncapped', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'p', w: 563, maxW: 563.2, reading: true }),
        entry({ tag: 'div', cls: 'venueKey', w: 1132, maxW: null }),
        entry({ tag: 'dl', w: 1132, maxW: null, why: 'apparatus' }),
      ] },
    ], want: [] },
    { name: 'the round-13 finding: an apparatus section capped AT the measure (/chat, 512px) trips both rules', rep: [
      { route: '/chat', measurePx: M, scope: [
        entry({ tag: 'section', w: 512, maxW: 512 }),
      ] },
    ], want: ['cap-too-tight', 'near-measure'] },
    { name: 'the leak: a non-prose block rendering at the measure with no cap of its own', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'div', w: 563, maxW: null }),
      ] },
    ], want: ['near-measure'] },
    { name: 'a reading block at the measure is NOT a leak (the rule exempts prose by its own text)', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'p', w: 563, maxW: 563.2, reading: true }),
      ] },
    ], want: [] },
    { name: 'the cap bar is pinned from both sides: 844px <= 844.8px bar is red, 846px passes', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'section', w: 844, maxW: 844 }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: '...and the pass side', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'section', w: 1132, maxW: 846 }),
      ] },
    ], want: [] },
    { name: 'the near band is pinned from both sides: 0.89x measure passes, 0.90x is red', rep: [
      { route: '/past', measurePx: M, scope: [
        entry({ tag: 'div', w: Math.round(0.89 * M * 10) / 10, maxW: null }),
      ] },
    ], want: [] },
    { name: '...0.90x is red', rep: [
      { route: '/past', measurePx: M, scope: [
        entry({ tag: 'div', w: Math.round(0.9 * M * 10) / 10, maxW: null }),
      ] },
    ], want: ['near-measure'] },
    { name: '1.10x is red and 1.11x passes (the upper edge)', rep: [
      { route: '/join', measurePx: M, scope: [
        entry({ tag: 'div', w: Math.round(1.1 * M * 10) / 10, maxW: null }),
        entry({ tag: 'div', cls: 'wide', w: Math.round(1.11 * M * 10) / 10, maxW: null }),
      ] },
    ], want: ['near-measure'] },
    { name: 'the same element surfacing under two `why` labels is one finding per rule, not two', rep: [
      { route: '/chat', measurePx: M, scope: [
        entry({ tag: 'section', w: 512, maxW: 512, why: 'apparatus' }),
        entry({ tag: 'section', w: 512, maxW: 512, why: 'capped' }),
      ] },
    ], want: ['cap-too-tight', 'near-measure'] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [
      { route: '/', measurePx: M, scope: [], errors: ['the page never posted'] },
    ], want: ['measure-error'] },
    { name: 'a report with no measure resolution is a failure, not a pass', rep: [
      { route: '/', measurePx: null, scope: [] },
    ], want: ['measure-error'] },
    { name: 'clean control across several routes at once', rep: [
      { route: '/', measurePx: M, scope: [entry({ tag: 'p', w: 563, maxW: 563.2, reading: true }), entry({ tag: 'section', w: 1132, maxW: null })] },
      { route: '/past', measurePx: M, scope: [entry({ tag: 'ul', cls: 'surface', w: 1132, maxW: null, why: 'long-list' })] },
    ], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = measureScopeFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(72)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:measure-scope selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:measure-scope: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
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
  const fails = measureScopeFindings(reports);
  console.log(`check:measure-scope — ${reports.length} route(s) at ${WIDTH}px (the bar is 1.5 x measure; the leak band is 0.9-1.1 x measure), ${skipped} non-document route(s) skipped`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    console.log(`  ${r.route.padEnd(8)} measure ${r.measurePx}px: ${dedupe(r.scope).length} scope element(s), ${fails.filter((f) => f.route === r.route).length} finding(s)`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} measure-scope finding(s).` : '\nNo apparatus element carries a reading cap, and none renders at the measure.');
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();