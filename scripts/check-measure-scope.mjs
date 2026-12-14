#!/usr/bin/env node
// check:measure-scope — N1 (round 13, brief 2026-12-11 §5), refined by D639: the prose measure is a
// READING rule and nothing else. At 1240, a NON-reading element that is not a text-only wrapper and
// is not a ruled surface may not carry the reading measure as its computed max-inline-size (a cap
// within 0.9-1.1 x `--container-measure`): that is the measure cap leaked onto an apparatus element,
// and it is red. Pre-fix shape @measured 2026-12-11: the brief counted "6+ reds per route"; the
// first run read 4-18 findings per route, and the task-5 pass removed the leaks it could (the /chat
// thread section's 512px cap, the no-op venue-lane caps, the in-lane CTA block) and named the ruled
// ones below.
//
//   npm run check:measure-scope            # every served HTML route at 1240, measured on the built page
//   npm run check:measure-scope:selftest   # plantings + clean controls + threshold pins, no browser
//
// Three things the brief's literal rule could not survive against this tree (D639 records each):
//
//   1. The brief's 1.5x bar reddened INDEPENDENT ruled widths that are not the reading cap at all —
//      the hero bleed's 672px line-length block (D614), the horizon plate's 698px scan ceiling
//      (the operator's 2026-11-16 letter R2), the /dates row list's 760px composition cap (D636).
//      The gate judges the READING MEASURE as a cap (0.9-1.1 x), which is the defect the brief
//      names; those widths are composition the goal places out of scope.
//   2. The brief's width-band clause (any non-prose block rendering 0.9-1.1 x the measure is red)
//      reddened the ruled 563px prose lane itself — D614's composition puts most content there by
//      design, and clearing the clause would mean moving content out of the lane, which is the
//      broadsheet-vs-dashboard ruling the operator owns, not a gate fix. The clause is retired; the
//      CAP clause catches every real leak (a cap narrows; the lane places).
//   3. Text-only wrappers (every descendant a reading element: the /dates masthead, the footer
//      colophon) carry the measure as the reading band working on a text block — exempt, and the
//      exemption is structural (the report's `textOnly`), not a list.
//
// Ruled surfaces stay exempt by handle, each naming its authority: [data-event-card] (the hero
// card's geometry is owned by check:card-size's fold budget; the cap is the reading band inside the
// ruled D614 bleed), [data-line-art] (the thread figure's hairline budget — the 1.1-unit stroke
// lands at ~2.35px device width at the 512px cap and ~4.79px in the widened lane), and the empty-
// calendar answer zone ([data-answer-block], [data-surface="no-next-meeting"|"calendar-answer"] —
// the measure-width answer block inside a widened section is D636's masthead pattern). A handle
// that paints nothing on a run is printed as a note, not a failure: several of these surfaces are
// conditional states that are not always on the page.
//
// Two exemptions cannot ride a handle (added under the round20-ds-followups goal's operator letter,
// 2026-12-14, decision 3): the particulars `<dl>` on `/` carries no `data-` handle at all, and the
// hero media plate carries `data-slot="PS-1"`, a key fill-measure.js's handle regex does not collect.
// Their ruled widths live in the composition letters, not in the markup, so EXEMPT_ELEMENTS keys them
// on the identity the finding itself prints — route + tag + first class — the only stable identity
// the report carries. The direction of staleness is the safe one: a key that stops matching returns
// the finding LOUDLY the day the markup moves (the stale-planting trap, D265, is the reverse
// direction — a planting that matches nothing passes silently).
//
// The population is design/fill-measure.js's `scope` report. The same element can surface under
// several `why` labels; the verdict de-dupes by (tag, class, width, cap) so one leak is one finding.
//
// It is a BROWSER gate: computed caps only exist once a browser has laid the page out, so it rides
// the verify:browser set over the dist that already exists. The verdict is a pure function over
// measurement reports, so the selftest plants without a browser and without a build (the check:axis
// pattern).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const MEASURE_LO = 0.9; // the reading-measure cap band, lower edge (inclusive)
const MEASURE_HI = 1.1; // ...upper edge (inclusive)

// Ruled surfaces, each with its authority (D639). Matched against the entry's data- handles or the
// surface values; an entry matching one is exempt from the cap rule. These are NOT exemptions from
// measurement — the entry is still reported, and a handle that paints nothing prints a note.
const EXEMPT = {
  eventCard: 'hero card: geometry owned by check:card-size; cap is the reading band inside the ruled D614 bleed',
  lineArt: 'thread figure: hairline budget — 1.1u stroke lands ~2.35px device at 512px, ~4.79px widened',
  answerBlock: 'empty-calendar answer zone at the measure: D636 masthead pattern; state owned by check:empty-window',
};
const EXEMPT_SURFACES = new Set(['no-next-meeting', 'calendar-answer', 'masthead']);

// Route-scoped element-identity exemptions, each naming its authority (see the header). Keyed
// `${route}:${tag}.${firstClass}` — the same identity the finding line prints — because the two
// elements below carry no handle this gate's probe collects, and the operator's letter of
// 2026-12-14 (decision 3) named both authorities for the exemption.
const EXEMPT_ELEMENTS = {
  '/:dl.mt-4': 'the particulars list: round 18 §4b (S227/4a) puts the fact in the measure lane — the max-w-measure cap IS the ruled lane the letter names, not a leak (operator letter 2026-12-14, decision 3)',
  '/:div.mt-12': 'the hero media plate PS-1: S227/3a rules the 512px sm:max-w-lg cap — the width it wore at 640-1023, the same figure at every width; the reference-image round may re-open the composition (operator letter 2026-12-14, decision 3)',
};

const exempted = (s, route) => {
  for (const h of s.handles || []) {
    if (EXEMPT[h]) return EXEMPT[h];
    if (h === 'surface' && EXEMPT_SURFACES.has(s.surfaceValue)) return `ruled surface "${s.surfaceValue}" (D639)`;
  }
  const first = (s.cls || '').split(/\s+/)[0];
  if (first) {
    const key = `${route}:${s.tag}.${first}`;
    if (EXEMPT_ELEMENTS[key]) return EXEMPT_ELEMENTS[key];
  }
  return null;
};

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
    const lo = MEASURE_LO * r.measurePx;
    const hi = MEASURE_HI * r.measurePx;
    for (const s of dedupe(r.scope)) {
      if (s.reading) continue; // the measure is a reading rule; reading elements set it, they do not break it
      if (s.maxW === null || s.maxW < lo || s.maxW > hi) continue; // no cap, or not the reading measure
      if (s.textOnly) continue; // a text-only wrapper: the measure is the reading band working (D639)
      const why = exempted(s, r.route);
      if (why) continue; // a ruled surface keeps its width (D639 names each authority)
      const where = `<${s.tag}${s.cls ? `.${s.cls.split(/\s+/)[0]}` : ''}>${s.handles && s.handles.length ? ` [${s.handles.join(',')}]` : ''}`;
      fails.push({ rule: 'cap-too-tight', route: r.route, detail: `${where} is not reading but carries the reading measure as its cap (${s.maxW}px, inside ${Math.round(lo)}-${Math.round(hi)}px = 0.9-1.1 x ${r.measurePx}px) — the measure leaked onto an apparatus element; give it no cap, or move the cap onto its reading children` });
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
    { name: 'the round-13 finding: an apparatus section capped AT the measure (/chat, 512px) is red', rep: [
      { route: '/chat', measurePx: M, scope: [
        entry({ tag: 'section', w: 512, maxW: 512 }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'the retired width-band clause: a non-prose block RENDERING at the measure with no cap is clean (D639 retires it — the lane places, the cap leaks)', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'div', w: 563, maxW: null }),
      ] },
    ], want: [] },
    { name: 'a reading block at the measure is NOT a leak (the rule exempts prose by its own text)', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'p', w: 563, maxW: 563.2, reading: true }),
      ] },
    ], want: [] },
    { name: 'a text-only wrapper carrying the measure is exempt: the reading band working, not leaking (D639)', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'div', cls: 'masthead', w: 1044, maxW: 563.2, textOnly: true }),
      ] },
    ], want: [] },
    { name: 'ruled surfaces stay exempt by handle, each naming its authority (D639)', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'div', cls: 'eventCard', w: 672, maxW: 563.2, handles: ['eventCard'] }),
        entry({ tag: 'figure', w: 512, maxW: 512, handles: ['lineArt'] }),
        entry({ tag: 'div', w: 563, maxW: 563.2, handles: ['answerBlock'] }),
        entry({ tag: 'section', w: 563, maxW: 563.2, handles: ['surface'], surfaceValue: 'no-next-meeting' }),
      ] },
    ], want: [] },
    { name: 'a handle that is not in the exemption table does NOT exempt', rep: [
      { route: '/chat', measurePx: M, scope: [
        entry({ tag: 'section', w: 512, maxW: 512, handles: ['thread'] }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'the two element-identity exemptions hold: the particulars dl and the PS-1 plate are exempt by their named authorities (letter 2026-12-14, decision 3)', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'dl', cls: 'mt-4 max-w-measure space-y-3 text-body', w: 563, maxW: 563.2, why: 'apparatus' }),
        entry({ tag: 'div', cls: 'mt-12 relative sm:max-w-lg', w: 512, maxW: 512 }),
      ] },
    ], want: [] },
    { name: 'the element-identity exemptions are route-scoped: the same dl shape on another route is still red', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'dl', cls: 'mt-4 max-w-measure space-y-3 text-body', w: 563, maxW: 563.2, why: 'apparatus' }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'the element-identity exemption is identity-scoped: a different first class on the same route is still red', rep: [
      { route: '/', measurePx: M, scope: [
        entry({ tag: 'dl', cls: 'mt-6 max-w-measure space-y-3 text-body', w: 563, maxW: 563.2, why: 'apparatus' }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'the cap band is pinned from both sides: a 0.89x-measure cap passes, a 0.90x-measure cap is red', rep: [
      { route: '/past', measurePx: M, scope: [
        entry({ tag: 'div', w: 501, maxW: Math.round(0.89 * M * 10) / 10 }),
      ] },
      { route: '/join', measurePx: M, scope: [
        entry({ tag: 'div', w: 507, maxW: Math.round(0.9 * M * 10) / 10 }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'the upper edge: a 1.10x-measure cap is red and 1.11x passes', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'section', w: 620, maxW: Math.round(1.1 * M * 10) / 10 }),
      ] },
      { route: '/join', measurePx: M, scope: [
        entry({ tag: 'section', w: 626, maxW: Math.round(1.11 * M * 10) / 10 }),
      ] },
    ], want: ['cap-too-tight'] },
    { name: 'an independent composition cap above the band is not the reading measure (D636\'s 760px row cap, the horizon plate\'s 698px): clean', rep: [
      { route: '/dates', measurePx: M, scope: [
        entry({ tag: 'ol', cls: 'rowList', w: 760, maxW: 760, why: 'long-list' }),
      ] },
    ], want: [] },
    { name: 'the same element surfacing under two `why` labels is one finding, not two', rep: [
      { route: '/chat', measurePx: M, scope: [
        entry({ tag: 'section', w: 512, maxW: 512, why: 'apparatus' }),
        entry({ tag: 'section', w: 512, maxW: 512, why: 'capped' }),
      ] },
    ], want: ['cap-too-tight'] },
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
  console.log(`check:measure-scope — ${reports.length} route(s) at ${WIDTH}px (a non-reading cap inside 0.9-1.1 x the measure is the leak, D639), ${skipped} non-document route(s) skipped`);
  for (const r of reports) {
    if (r.errors && r.errors.length) { console.log(`  FAIL ${r.route}: ${r.errors.join('; ')}`); continue; }
    console.log(`  ${r.route.padEnd(8)} measure ${r.measurePx}px: ${dedupe(r.scope).length} scope element(s), ${fails.filter((f) => f.route === r.route).length} finding(s)`);
  }
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} measure-scope finding(s).` : '\nNo apparatus element carries the reading measure as its cap.');
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();