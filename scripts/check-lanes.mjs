#!/usr/bin/env node
// check-lanes.mjs — round 18 (2026-12-12): MEASURE CONTAINERS, NAME EVERY LANE.
//
//   node scripts/check-lanes.mjs              # measure: container counts + starts per route per width;
//                                             # asserts against design/lanes.json once the operator's file exists
//   node scripts/check-lanes.mjs --selftest   # plant each defect against the verdict, with clean controls
//
// WHY A NEW INSTRUMENT INSTEAD OF A NEW FILTER ON check:fingerprint. The round-17 gate measured
// LEAVES — every block element that directly owns text — and `design/edges.json` ratified 17 starts
// and 20 ends for `/` taken from that probe's own output. Equality over the page's own output is a
// regression detector, not a composition standard: it passes iff the page is unchanged. The round-18
// letter's ruling on it: "That is fine as one, and it is not a composition standard." `check:fingerprint`
// stays exactly as it is (and stays green); THIS file is the composition standard, and it measures a
// different KIND of thing: containers — the boxes that establish a column — not the text inside them.
// A <nav> of four links is ONE container. A 3-up card row is four (the row, three cards). A <p> is none.
//
// THE PREDICATE is the round-18 letter's §1, verbatim:
//   a container is a block-level element with two or more rendered element children, or an explicit
//   [data-lane] / a direct child of .shell / header / main / footer.
//
// THE OPERATOR'S FILE. `design/lanes.json` — hand-authored by the operator (the delegate may DRAFT
// values from measured container starts; the operator reviews, approves and commits before the gate is
// wired, and the sha256 is frozen thereafter). This gate READS it and never writes it. A measured
// container start that matches no named lane for its route is `unnamed-lane <x> — name this object or
// remove it`: the gate cannot invent a name, which is the anti-tautology device. Until the file exists
// and is approved, this script is measurement-only and exits 0 with the numbers printed (task 1).
//
// The measurement rides the same harness as check:fingerprint: dist-measure.mjs (rewritten relative
// URLs + headless Firefox + loopback POST), and the same scrollbar correction — the ratified width is
// a LAYOUT width, and this rig's Firefox reserves a classic scrollbar, so the delta is read off the
// page and the route re-measured at width + delta. Never hard-coded.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROUTES = ['/', '/dates', '/join', '/chat'];
const WIDTHS = [
  { w: 1440, h: 900 },
  { w: 1920, h: 1080 },
  { w: 390, h: 844 },
];
const TOL = 2; // px — the axis gate's seam tolerance, the same one edges.json uses
const CAP = 10; // lanes per route — the letter’s six, yielded for /join’s seven honest names by S227 (2a, 2026-12-13), yielded again for the full-bleed band’s eighth name on every route by S230 (2026-12-14), yielded a third and fourth time for the stacked exits’ two columns on every route by the operator’s letter 2026-12-17
const LANES_PATH = 'design/lanes.json'; // the operator's file; this gate READS it, never writes it

// The in-page probe, embedded so the round adds exactly ONE script file (the check:fingerprint pattern).
// Written to gitignored scratch at run time; never tracked. It reports the shell box, the scrollbar
// geometry, and every CONTAINER with its box — the predicate is the round-18 letter's §1, verbatim.
const PROBE_SOURCE = `(() => {
  const out = { done: false, errors: [], vw: innerWidth, layoutW: document.documentElement.clientWidth,
                scrollW: document.documentElement.scrollWidth, docH: document.documentElement.scrollHeight,
                shell: null, containers: [] };
  const send = () => {
    out.done = true;
    fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {});
  };
  try {
    const shell = document.querySelector('.shell');
    if (shell) { const r = shell.getBoundingClientRect(); out.shell = { left: Math.round(r.left), right: Math.round(r.right) }; }
    const isContainer = (el) => {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (cs.display === 'contents') return false;
      if (cs.display.startsWith('inline')) return false;
      if (el.matches('[data-lane], .shell > *, header, main, footer')) return true;
      const kids = [...el.children].filter((k) => {
        const ks = getComputedStyle(k);
        return ks.display !== 'none' && ks.display !== 'contents';
      });
      return kids.length >= 2;
    };
    const boxes = [...document.querySelectorAll('body *')].filter(isContainer);
    out.containers = boxes.map((el) => {
      const r = el.getBoundingClientRect();
      const kids = [...el.children].filter((k) => {
        const ks = getComputedStyle(k);
        return ks.display !== 'none' && ks.display !== 'contents';
      }).length;
      return {
        tag: el.tagName.toLowerCase(),
        lane: el.getAttribute('data-lane') || null,
        cls: (el.className && el.className.baseVal !== undefined ? el.className.baseVal : String(el.className || '')).trim().replace(/\\s+/g, ' ').slice(0, 80),
        text: (el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60),
        kids,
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

/** Cluster edge values within `tol` px; returns the cluster representatives, ascending (check-fingerprint.mjs). */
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

/** Parse the JSON report page-measure prints: from the first line that is a bare `{` (check-fingerprint.mjs). */
export const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = (route, w, h, probePath, distDir = resolve('dist/client')) => {
  const out = execFileSync('node', [
    'design/grill/dist-measure.mjs', distDir, route, probePath, String(w), String(h),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

/** Scrollbar correction: read the delta off the page, re-measure at width + delta so the LAYOUT viewport equals `w`. */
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

const runReal = () => {
  const dist = resolve('dist/client');
  if (!existsSync(resolve(dist, '_astro'))) {
    console.error('check-lanes: no dist/client/_astro — run `npm run build` (or `npm run verify`) first; this gate measures the artifact.');
    process.exit(1);
  }
  const probeDir = resolve('.design/tmp-lanes');
  mkdirSync(probeDir, { recursive: true });
  const probePath = resolve(probeDir, 'lanes-measure.js');
  writeFileSync(probePath, PROBE_SOURCE);

  const reports = [];
  for (const { w, h } of WIDTHS) {
    for (const route of ROUTES) {
      let rep;
      try {
        rep = measureRouteCorrected(route, w, h, probePath);
      } catch (err) {
        rep = { route, width: w, errors: [String(err.message || err).split('\n').filter((l) => l.trim()).slice(-1)[0] || 'measure failed'] };
      }
      if (!rep) rep = { route, width: w, errors: ['the page never posted a report'] };
      rep.route = route; rep.width = w;
      reports.push(rep);
    }
  }

  // Publish the measurement — every route, every width, every run: a measurement that hides how much
  // it measured can always be satisfied (the round-16 lesson, carried over from round 17).
  for (const { w } of WIDTHS) {
    console.log(`\n@ ${w}px:`);
    for (const r of reports.filter((r) => r.width === w)) {
      if (r.errors && r.errors.length) { console.log(`  ${r.route.padEnd(9)} FAIL: ${r.errors.join('; ')}`); continue; }
      const cs = r.containers || [];
      const starts = cluster(cs.map((c) => c.left));
      const ends = cluster(cs.map((c) => c.right));
      const corr = r.correctedFrom ? ` (window ${r.correctedFrom}+${r.scrollbarDelta} scrollbar)` : '';
      console.log(`  ${r.route.padEnd(9)} containers=${String(cs.length).padStart(2)}  starts [${starts.join(', ')}]  ends [${ends.join(', ')}]${corr}`);
    }
  }

  // The detail dump at the ratified width: every container with its label, so a lane name is a
  // description of an object in words, not a guess at a number.
  console.log('\ncontainer detail @ 1920 (label = tag[data-lane].classes — "text"):');
  for (const r of reports.filter((r) => r.width === 1920 && !(r.errors && r.errors.length))) {
    console.log(`  ${r.route}:`);
    for (const c of r.containers || []) {
      const label = `${c.tag}${c.lane ? `[data-lane="${c.lane}"]` : ''}${c.cls ? `.${c.cls.split(' ').slice(0, 2).join('.')}` : ''} (${c.kids} kids) [${c.left}-${c.right}]`;
      console.log(`    ${label} — "${c.text}"`);
    }
  }

  // lanes.json is the operator's file. Until it exists and is approved this script measures and
  // publishes, and does not assert. When it does, the verdict rules below take over (task 3).
  let lanes = null;
  try { lanes = JSON.parse(readFileSync(resolve(LANES_PATH), 'utf8')); } catch { lanes = null; }
  if (!lanes) {
    console.log(`\nMEASURE-ONLY — ${LANES_PATH} does not exist (or is unreadable). The gate asserts nothing until the operator's lanes file exists; the numbers above are the measurement.`);
    process.exit(0);
  }
  const fails = laneFindings(reports, lanes);
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.route} @${f.width}: ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} lane finding(s).` : '\nPASS — every measured container start is a named lane.');
  process.exit(fails.length ? 1 : 0);
};

/**
 * Pure verdict over `[{route, width, containers, errors}]` plus the operator's lanes file, so the
 * selftest needs no disk and no browser (the check:fingerprint pattern).
 *
 * Rules (round-18 letter §2):
 *  - measure-error: the page never posted a report (a missing route is red, not skipped).
 *  - overflow: the composition runs past its layout box (scrollWidth > clientWidth).
 *  - lanes-missing / lanes-malformed: the operator's file is absent or unreadable.
 *  - unnamed-lane: at the ratified width on a named route, a measured container start that matches no
 *    value named for that route within TOL is a failure — `unnamed-lane 530 — name this object or
 *    remove it`. The gate cannot invent a name.
 *  - lane-cap: a route names more than CAP lanes. The letter’s cap was six; operator ruling S227
 *    (2a, 2026-12-13) yields it for /join’s seven honest names; round-19’s full-bleed band adds an
 *    eighth honest name on every route (operator ruling S230, 2026-12-14); the stacked exits add two more on every route (the operator’s letter 2026-12-17, option (a) of the 2026-12-16 lanes ratify request), so the constant is 10 — a
 *    composition that needs more names than that is not a composition.
 */
export const laneFindings = (reports, lanes) => {
  const fails = [];
  if (!lanes || typeof lanes !== 'object' || typeof lanes.at !== 'number' || typeof lanes.lanes !== 'object' || typeof lanes.routes !== 'object') {
    fails.push({ rule: lanes ? 'lanes-malformed' : 'lanes-missing', route: '*', width: '*', detail: `${LANES_PATH} must be { at:number, lanes:{ <name>: <px> }, routes:{ <route>: [<name>, …] } }` });
    return fails;
  }
  for (const route of Object.keys(lanes.routes)) {
    if (!Array.isArray(lanes.routes[route]) || lanes.routes[route].length > CAP) {
      fails.push({ rule: 'lane-cap', route, width: lanes.at, detail: `route names ${Array.isArray(lanes.routes[route]) ? lanes.routes[route].length : 'a non-array'} lanes; the gate caps a route at ${CAP} (the letter’s six, yielded for /join by S227/2a, for the band by S230, for the stacked exits’ columns by the operator’s 2026-12-17 letter)` });
    }
    for (const name of Array.isArray(lanes.routes[route]) ? lanes.routes[route] : []) {
      if (typeof lanes.lanes[name] !== 'number') {
        fails.push({ rule: 'lanes-malformed', route, width: lanes.at, detail: `route ${route} names lane "${name}", which design/lanes.json does not define a px value for` });
      }
    }
  }
  for (const r of reports) {
    if (r.errors && r.errors.length) {
      fails.push({ rule: 'measure-error', route: r.route, width: r.width, detail: `the page never measured: ${r.errors.join('; ')}` });
      continue;
    }
    if (typeof r.scrollW === 'number' && typeof r.layoutW === 'number' && r.scrollW > r.layoutW) {
      fails.push({ rule: 'overflow', route: r.route, width: r.width, detail: `document scrollWidth ${r.scrollW} > layout viewport ${r.layoutW} — the composition overflows its box` });
    }
    if (r.width === lanes.at && Array.isArray(lanes.routes[r.route])) {
      const named = lanes.routes[r.route].map((n) => lanes.lanes[n]).filter((v) => typeof v === 'number');
      const measured = cluster((r.containers || []).map((c) => c.left));
      for (const s of measured) {
        if (!named.some((v) => Math.abs(s - v) <= TOL)) {
          fails.push({ rule: 'unnamed-lane', route: r.route, width: r.width, detail: `unnamed-lane ${s} — name this object or remove it` });
        }
      }
    }
  }
  return fails;
};

const runSelftest = () => {
  // The operator's file shape the verdict reads, and synthetic reports over it: the selftest needs no
  // disk and no browser (the check:fingerprint pattern).
  const LANES = {
    at: 1920,
    lanes: { origin: 378, rail: 498, 'prose-end': 941 },
    routes: { '/': ['origin', 'rail', 'prose-end'], '/join': ['origin', 'rail'] },
  };
  const mk = (route, width, starts, extra = {}) => ({
    route, width,
    containers: starts.map((s, i) => ({
      tag: 'div', lane: null, cls: '', text: `container ${i}`, kids: 2,
      left: s, right: s + 563, top: 40 + i * 60, width: 563, height: 40,
    })),
    shell: { left: 378, right: 1542 }, vw: width, layoutW: width, scrollW: width,
    docH: 40 + starts.length * 60, ...extra,
  });
  const cases = [
    { name: 'clean control: every measured start is a named lane at the ratified width', lanes: LANES, rep: [mk('/', 1920, [378, 498, 941])], want: [] },
    { name: 'clean control: all four routes x three widths (the assertion binds only at lanes.at on named routes)', lanes: LANES, rep: ['/', '/dates', '/join', '/chat', '/specimen'].flatMap((rt) => [1440, 1920, 390].map((w) => mk(rt, w, rt === '/join' ? [378, 498] : [378, 498, 941]))), want: [] },
    { name: 'clean control: a named lane the page does not use is not a failure', lanes: LANES, rep: [mk('/', 1920, [378, 941])], want: [] },
    { name: 'unnamed-lane: a start no lane names is the letter\u2019s confession, with its number', lanes: LANES, rep: [mk('/', 1920, [378, 530])], want: ['unnamed-lane'] },
    { name: 'the tolerance is pinned from both sides: +2px passes, +3px is unnamed', lanes: LANES, rep: [mk('/', 1920, [380]), mk('/join', 1920, [500])], want: [] },
    { name: 'the tolerance is pinned from both sides: +3px fails on both routes', lanes: LANES, rep: [mk('/', 1920, [381]), mk('/join', 1920, [501])], want: ['unnamed-lane'] },
    { name: 'clean control: a seven-name route is the shape S227 ratified for /join, not a defect', lanes: { ...LANES, routes: { '/': ['origin', 'rail', 'prose-end', 'a', 'b', 'c', 'd'], '/join': ['origin', 'rail'] }, lanes: { ...LANES.lanes, a: 1, b: 2, c: 3, d: 4 } }, rep: [mk('/', 1920, [378])], want: [] },
    { name: 'clean control: a ten-name route is the shape the operator\u2019s 2026-12-17 letter ratified for /join, not a defect', lanes: { ...LANES, routes: { '/': ['origin', 'rail', 'prose-end', 'a', 'b', 'c', 'd', 'e', 'f', 'g'], '/join': ['origin', 'rail'] }, lanes: { ...LANES.lanes, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7 } }, rep: [mk('/', 1920, [378])], want: [] },
    { name: 'lane-cap: a route naming eleven lanes is the file\u2019s defect, not the page\u2019s (the cap after the operator\u2019s 2026-12-17 letter)', lanes: { ...LANES, routes: { '/': ['origin', 'rail', 'prose-end', 'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], '/join': ['origin', 'rail'] }, lanes: { ...LANES.lanes, a: 1, b: 2, c: 3, d: 4, e: 5, f: 6, g: 7, h: 8 } }, rep: [mk('/', 1920, [378])], want: ['lane-cap'] },
    { name: 'a route whose value is not an array is lane-cap (the shape is wrong before the page is)', lanes: { ...LANES, routes: { '/': 'origin', '/join': ['origin', 'rail'] } }, rep: [], want: ['lane-cap'] },
    { name: 'a route naming a lane the file does not define is lanes-malformed', lanes: { ...LANES, routes: { '/': ['origin', 'ghost'], '/join': ['origin', 'rail'] } }, rep: [], want: ['lanes-malformed'] },
    { name: 'a file without `at` is lanes-malformed', lanes: { lanes: LANES.lanes, routes: LANES.routes }, rep: [], want: ['lanes-malformed'] },
    { name: 'lanes-missing: no operator file, the gate asserts nothing and says so', lanes: null, rep: [mk('/', 1920, [378, 530])], want: ['lanes-missing'] },
    { name: 'a page that never posted is red, not skipped', lanes: LANES, rep: [{ route: '/chat', width: 1920, errors: ['no page for route'] }], want: ['measure-error'] },
    { name: 'overflow is red: scrollWidth past the layout viewport', lanes: LANES, rep: [mk('/', 1920, [378], { scrollW: 2000 })], want: ['overflow'] },
    { name: 'a width the file does not ratify gets no unnamed-lane assertion', lanes: LANES, rep: [mk('/', 1440, [999])], want: [] },
    { name: 'a route the file does not name is measured but not held (the canary shape)', lanes: LANES, rep: [mk('/specimen', 1920, [999])], want: [] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = laneFindings(c.rep, c.lanes).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(84)} ${[...new Set(got)].join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  console.log(`\ncheck-lanes selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (process.argv.includes('--selftest') ? runSelftest : runReal)();
