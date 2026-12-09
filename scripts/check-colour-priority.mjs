#!/usr/bin/env node
// check:colour-priority — G3 of the round-9 composition brief: colour carries priority, not identity.
//
//   npm run check:colour-priority            # every served route at 1240, in the browser set
//   npm run check:colour-priority:selftest  # plant each defect against the verdict, with clean controls
//
// The brief (§5/§7): "per 800px band: at most one element with an accent or accent-strong fill; zero
// elements with `--color-path-*` as `color` on text. Today: red on /dates (3 hue-coloured links per
// row)." The thesis behind it: four reserved hues at equal weight is no priority at all — the accent is
// the page's one shout, and a path hue is an identifier, so the accent fills exactly one element per
// viewport band and a path hue never paints the words. The words moved back to ink in round 9 §5 (the two
// "Add to a calendar" anchors now carry an 8px hue dot instead of a hue-coloured label); this gate is what
// keeps the page from drifting back.
//
// It is a BROWSER gate for the same reason check:axis is: "per 800px band" only exists once a browser has
// laid the page out, and it rides the verify:browser set over the dist that already exists (it does not
// build). The verdict is a pure function over measurement reports (`colourFindings`), so the selftest
// plants without a browser and without a build (the check:axis pattern).
//
// What is counted, and what is not:
//   - fills: elements whose AT-REST background matches `--color-accent` or `--color-accent-strong` (the
//     bytes are read off the page's own :root and compared through the canvas, the render-measure.js
//     device, at a 3-per-channel tolerance). A hover fill is a state a visitor drives, not a composition
//     the page ships; the band's `[data-control="primary"]` fill is `--color-accent-on-ink` — a different
//     token §4 owns and check:tonal-mass holds — so neither is counted here.
//   - pathText: elements whose computed `color` matches ANY `--color-path-*` token (base, `-on-ink`,
//     `-tint`) and that paint words of their own. An SVG glyph painted in a path hue is not text colour,
//     and a dot or keyline carrying the hue is the treatment §5 asks for, not a violation.
//
// Bands are the document's, 800px from the top (the brief's own band size): band = floor(top / 800).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const BAND = 800; // px: the brief's viewport band

/**
 * Pure verdict over `[{route, fills, pathText, tokens, errors}]` (one measurement report per route),
 * so the selftest needs no disk and no browser (D118's rule, the check:axis pattern).
 */
export const colourFindings = (reports) => {
  const fails = [];
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    // The band census: at most one accent-family fill per 800px band.
    const bands = new Map();
    for (const f of r.fills || []) {
      const g = bands.get(f.band) || [];
      g.push(f);
      bands.set(f.band, g);
    }
    for (const [band, g] of [...bands].sort((a, b) => a[0] - b[0])) {
      if (g.length > 1) {
        fails.push({
          rule: 'accent-fill-overload', route: r.route,
          detail: `band ${band} (${band * BAND}–${(band + 1) * BAND - 1}px) carries ${g.length} accent fills: ${g.map((f) => `<${f.tag} class="${f.cls}">`).join(' | ')} — §5: the --color-accent fill appears on exactly ONE element per viewport band; the accent is the page's one shout, and two shouts are a decoration.`,
        });
      }
    }
    // The identity rule: zero path-hue text colours.
    for (const p of r.pathText || []) {
      fails.push({
        rule: 'path-hue-text', route: r.route,
        detail: `<${p.tag} class="${p.cls}"> paints its words (${JSON.stringify(p.text)}) in a --color-path-* hue — §5: hue identifies, ink carries the words. Give the words text-ink and the hue an 8px dot or a keyline (the "Add to a calendar" anchors' treatment).`,
      });
    }
    // An instrument-blind report is a failure, not a pass: a page whose stylesheet never read zero path
    // tokens cannot promise the census above.
    if (!(r.tokens > 0)) {
      fails.push({ rule: 'measure-error', route: r.route, detail: `the page read ${(r.tokens ?? 0)} --color-path-* tokens — a report that reads no tokens measures no path hues and cannot be trusted green` });
    }
  }
  return fails;
};

/** Parse the JSON report dist-measure prints: from the first line that is a bare `{`. */
export const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = (route) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/colour-measure.js'),
    String(WIDTH), String(HEIGHT),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const runSelftest = () => {
  const report = (route, fills = [], pathText = [], extra = {}) => ({ route, fills, pathText, tokens: 12, ...extra });
  const fill = (band, cls = 'bg-accent') => ({ band, tag: 'a', cls, top: band * BAND });
  const cases = [
    { name: 'clean control: one accent fill, no path text (the shipped shape)', rep: [report('/', [fill(0)], [])], want: [] },
    { name: 'two accent fills in one 800px band', rep: [report('/dates', [fill(1, 'bg-accent'), fill(1, 'bg-accent-strong')])], want: ['accent-fill-overload'] },
    { name: 'one fill per band across three bands is clean', rep: [report('/', [fill(0), fill(1), fill(2)])], want: [] },
    { name: 'the round-9 finding: hue-coloured link text', rep: [report('/dates', [], [{ tag: 'a', cls: 'text-path-calendar', text: 'Add to a calendar' }])], want: ['path-hue-text'] },
    { name: 'three path-hue links on one route report three findings', rep: [report('/dates', [], [1, 2, 3].map((i) => ({ tag: 'a', cls: 'text-path-meetup', text: `link ${i}` })))], want: ['path-hue-text', 'path-hue-text', 'path-hue-text'] },
    { name: 'a page that never posted its report is a failure, not a pass', rep: [report('/', null, null, { errors: ['the page never posted'] })], want: ['measure-error'] },
    { name: 'a report that read no path tokens is instrument-blind', rep: [report('/chat', [], [], { tokens: 0 })], want: ['measure-error'] },
    { name: 'a band edge: fills at 799 and 800 are different bands', rep: [report('/', [{ ...fill(0), top: 799 }, { ...fill(1), top: 800 }])], want: [] },
    { name: 'clean control across several routes at once', rep: [report('/', [fill(0)], []), report('/dates', [fill(0)], []), report('/join', [], [])], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = colourFindings(c.rep).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(64)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck:colour-priority selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check:colour-priority: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact, and the browser set never builds.');
    process.exit(1);
  }
  const routes = servedRoutes(dist);
  const reports = [];
  let skipped = 0;
  for (const route of routes) {
    const page = pageFile(route, dist);
    if (!page) { skipped++; console.log(`  skip ${route}: no HTML page for it (not a document route)`); continue; }
    const rep = measureRoute(route);
    if (!rep) { console.error(`  ${route}: the page never posted a report`); reports.push({ route, errors: ['no report posted'] }); continue; }
    rep.route = route;
    reports.push(rep);
  }
  const fails = colourFindings(reports);
  for (const r of reports) {
    console.log(`  ${r.route}: ${(r.fills || []).length} accent fill(s) in ${(new Set((r.fills || []).map((f) => f.band))).size} band(s), ${(r.pathText || []).length} path-hue text element(s), ${r.tokens} path token(s) read`);
  }
  if (fails.length) {
    console.error(`check:colour-priority: ${fails.length} problem(s)`);
    for (const f of fails) console.error(`  - [${f.rule}] ${f.route}: ${f.detail}`);
    process.exit(1);
  }
  console.log(`check:colour-priority: ok — ${reports.length} routes at ${WIDTH}px: at most one accent fill per ${BAND}px band, zero path-hue text colours`);
  process.exit(0);
};

if (process.argv.includes('--selftest')) runSelftest();
else runReal();
