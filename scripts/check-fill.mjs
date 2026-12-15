#!/usr/bin/env node
// check:fill — N2 (round 13, brief 2026-12-11 §5): "THIS is the gate the operator's complaint encodes."
// At 1240x900 the document is sliced into 600px bands; in every band the union of ink must cover
// >= 50% of `--container-content`, and no side may hold > 40% of the band width empty for 3
// consecutive bands. Today (pre-fix shape, @measured 2026-12-11 by design/fill-survey.mjs): /chat
// carried 4 of 7 bands under half ink, / one of 6.
//
//   npm run check:fill            # every served HTML route at 1240x900, measured on the built page
//   npm run check:fill:selftest   # plantings + clean controls, no browser (the check:axis pattern)
//
// The ink union is the brief's literal text+image boxes (`cov`) PLUS element boxes whose visible
// fill differs from the page ground (`painted`) — design/fill-measure.js explains why: a tonal band
// or the footer's dark fill IS ink the visitor sees where their text is narrow, and a gate that
// reddened a full-width dark band would be a false positive. The verdict therefore fails a band
// only when the PAINTED union is under half; the text+image number is printed beside it so the
// brief's literal figure stays visible. The same relaxation applies to the side-empty run rule.
//
// It is a BROWSER gate: bands only exist once a browser has laid the page out, so it rides the
// verify:browser set over the dist that already exists (it does not build). The verdict is a pure
// function over measurement reports, so the selftest plants without a browser and without a build.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 900;
const BAND = 600; // the brief's slice
const FILL_MIN = 0.5; // the brief's coverage bar
const SIDE_MAX = 0.4; // the brief's side-empty bar
const SIDE_RUN = 3; // consecutive same-side bands over the bar

// Ruled band exemptions, each naming its authority — the repo's EXEMPT idiom (check-measure-scope's
// handle tables). S235 (operator letter 2026-12-15, overriding the round-13 brief's bar for this band):
// the 50% painted bar yields to S234/D669's paper-band ruling where the operator deleted a section's
// panel fill and the heading carries the section. Keyed `route:section-handle`; a band whose dominant
// section is exempt is skipped by the band-under-fill rule. The side-empty rule still judges it, and the
// entry names the ruling that un-parks it — a band that moves to a non-exempt section reddens again.

const EXEMPT_BANDS = {
  '/:what-we-take-up': 'S235 — the WhyJoinUs band: S234/D669 deleted the panel fill, the heading carries the section; the round-13 50% bar yields to S234 here (operator letter 2026-12-15)',
};

/**
 * Pure verdict over `[{route, bands, overflow, errors, ...}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:axis pattern).
 */
export const fillFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    if (!r.bands || !r.bands.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: 'the report carried no bands — the slice found no document height' });
      continue;
    }
    if (r.overflow && r.overflow.scrollW > r.overflow.vw + 1) {
      fails.push({ rule: 'overflow', route: r.route, detail: `document scrollWidth ${r.overflow.scrollW} > viewport ${r.overflow.vw} at the measured width — the fill question is moot while the page runs sideways` });
    }
    // the brief's rule 1: every band >= 50% ink, judged on the painted union (header above).
    // A band whose dominant section carries a ruled exemption (EXEMPT_BANDS, S235) is skipped here.
    for (const b of r.bands) {
      if (b.painted < FILL_MIN && !EXEMPT_BANDS[`${r.route}:${b.section}`]) {
        fails.push({ rule: 'band-under-fill', route: r.route, detail: `band @${b.y}: painted ink ${Math.round(b.painted * 100)}% of the box (text+image ${Math.round(b.cov * 100)}%), bar ${FILL_MIN * 100}% — widen what this band carries or what it composes` });
      }
    }
    // the brief's rule 2: no side > 40% empty for 3 consecutive bands, painted union
    let run = null;
    for (let i = 0; i < r.bands.length; i++) {
      const b = r.bands[i];
      if (b.pSidePct > SIDE_MAX) {
        if (run && run.side === b.pSide) run.len++;
        else run = { side: b.pSide, len: 1, from: i };
        if (run.len >= SIDE_RUN) {
          fails.push({ rule: 'same-side-run', route: r.route, detail: `${run.len} consecutive bands ${run.side}-empty over ${Math.round(SIDE_MAX * 100)}% (from band @${run.from * BAND}) — the composition leans on one edge` });
          break;
        }
      } else run = null;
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

const band = (y, cov, painted, side, sidePct, pSide, pSidePct, section = null) => ({ y, h: BAND, cov, painted, side, sidePct, pSide, pSidePct, section });

const runSelftest = () => {
  const cases = [
    { name: 'clean control: every band over the bar, sides alternating', rep: [
      { route: '/', bands: [band(0, 0.6, 0.7, 'right', 0.4, 'right', 0.3), band(600, 0.8, 0.9, 'left', 0.2, 'left', 0.1), band(1200, 0.55, 0.6, 'right', 0.45, 'right', 0.2)] },
    ], want: [] },
    { name: 'the round-13 finding: a band under half ink (/chat @1800, painted 30%)', rep: [
      { route: '/chat', bands: [band(0, 0.6, 0.6, 'right', 0.4, 'right', 0.4), band(600, 0.3, 0.3, 'right', 0.6, 'right', 0.6)] },
    ], want: ['band-under-fill'] },
    { name: 'the relaxation is pinned: cov under half but the band is painted is NOT red', rep: [
      { route: '/', bands: [band(1800, 0.3, 1.0, 'right', 0.6, 'right', 0.0)] },
    ], want: [] },
    { name: 'the bar itself: exactly 50% painted passes, 40% does not (pinned from both sides)', rep: [
      { route: '/dates', bands: [band(0, 0.5, 0.5, 'right', 0.5, 'right', 0.5)] },
    ], want: [] },
    { name: '...and 49% is red', rep: [
      { route: '/dates', bands: [band(0, 0.4, 0.49, 'right', 0.5, 'right', 0.5)] },
    ], want: ['band-under-fill'] },
    { name: 'the second rule: three consecutive same-side bands over 40% empty', rep: [
      { route: '/chat', bands: [
        band(0, 0.6, 0.6, 'right', 0.4, 'right', 0.4),
        band(600, 0.55, 0.55, 'right', 0.5, 'right', 0.55),
        band(1200, 0.55, 0.55, 'right', 0.45, 'right', 0.6),
        band(1800, 0.55, 0.55, 'right', 0.45, 'right', 0.5),
      ] },
    ], want: ['same-side-run'] },
    { name: 'two over-bar bands then a clean one is not a run (the count is pinned)', rep: [
      { route: '/past', bands: [
        band(0, 0.6, 0.6, 'right', 0.5, 'right', 0.55),
        band(600, 0.6, 0.6, 'right', 0.5, 'right', 0.55),
        band(1200, 0.6, 0.6, 'left', 0.3, 'left', 0.2),
      ] },
    ], want: [] },
    { name: 'sides alternating over the bar is not a run', rep: [
      { route: '/join', bands: [
        band(0, 0.55, 0.55, 'right', 0.5, 'right', 0.5),
        band(600, 0.55, 0.55, 'left', 0.5, 'left', 0.5),
        band(1200, 0.55, 0.55, 'right', 0.5, 'right', 0.5),
      ] },
    ], want: [] },
    { name: 'overflow is named, not folded into the fill verdict', rep: [
      { route: '/past', bands: [band(0, 0.6, 0.6, 'right', 0.4, 'right', 0.4)], overflow: { scrollW: 1301, vw: 1240 } },
    ], want: ['overflow'] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [
      { route: '/', bands: null, errors: ['the page never posted'] },
    ], want: ['measure-error'] },
    { name: 'a report with no bands is a failure, not a pass', rep: [
      { route: '/', bands: [] },
    ], want: ['measure-error'] },
    { name: 'clean control across several routes at once', rep: [
      { route: '/', bands: [band(0, 0.6, 0.7, 'right', 0.4, 'right', 0.3), band(600, 0.8, 0.9, 'left', 0.2, 'left', 0.1)] },
      { route: '/past', bands: [band(0, 0.7, 0.7, 'right', 0.3, 'right', 0.3)] },
    ], want: [] },
    { name: 'S235: the ruled band is skipped — the exempt section paints 40% but the ruling carries it', rep: [
      { route: '/', bands: [band(1200, 0.4, 0.4, 'right', 0.5, 'right', 0.3, 'what-we-take-up')] },
    ], want: [] },
    { name: 'the bar still holds where no ruling exempts: a 40% band in a non-exempt section is red', rep: [
      { route: '/', bands: [band(1200, 0.4, 0.4, 'right', 0.5, 'right', 0.3, 'some-other-section')] },
    ], want: ['band-under-fill'] },
    { name: 'the exemption is route-scoped: the same section handle on another route is red', rep: [
      { route: '/dates', bands: [band(1200, 0.4, 0.4, 'right', 0.5, 'right', 0.3, 'what-we-take-up')] },
    ], want: ['band-under-fill'] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = fillFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(72)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:fill selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:fill: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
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
  const fails = fillFindings(reports);
  console.log(`check:fill — ${reports.length} route(s) at ${WIDTH}x${HEIGHT}, ${skipped} non-document route(s) skipped`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    const under = (r.bands || []).filter((b) => b.painted < FILL_MIN);
    const underText = (r.bands || []).filter((b) => b.cov < FILL_MIN);
    console.log(`  ${r.route.padEnd(8)} ${r.bands.length} band(s): painted under ${FILL_MIN * 100}%: ${under.length}; text+image under: ${underText.length} (brief's literal figure)`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} fill finding(s).` : '\nEvery band carries its half; no side leans for three bands.');
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();