#!/usr/bin/env node
/**
 * check:card-size — the hero "Next meeting" card is measured in a browser, not eyeballed.
 *
 *   npm run check:card-size                 # dist/client, route(s) carrying data-event-card, four widths
 *   npm run check:card-size:selftest        # plant each defect in a COPY of dist, require each to FAIL
 *   node scripts/check-card-size.mjs --dist dist/client --routes /
 *
 * Why this gate exists (the operator's walk of 2026-11-28, "the event card is way too big"). MS44 closed on
 * `check:section-scope`, which counts PARAGRAPHS per region and never measures a box. The card's cost was
 * priced on a round-25 SPECIMEN (design/grill/round25/report.json: the card row reads 247px at 640 and 1240),
 * and the artifact that shipped carried three real paragraphs in a column the rail had already eaten:
 * @measured 2026-11-28 by `node design/grill/dist-measure.mjs dist/client / design/grill/card-size-measure.js
 * 1240 1400` (Linux native, Node 24.22.1, Firefox) the card box was **512 x 655** at 640 and 1240, the copy
 * zone **86.8px** wide, the venue line wrapped to **10 lines** at **6-10 characters** each, and the whole
 * block ran off the bottom of a 1240x1400 window. Nothing in the 104-step deploy set or the 10-step browser
 * set could see it. Three rules now hold it:
 *   R1 copy-squeeze        every paragraph in the copy zone that wraps must hold >= 20 characters on its
 *                          longest line, measured with Range rects over words (design/README.md: the band is
 *                          40-75 ch; 20 is the point at which a line stops being prose and becomes a column
 *                          of single words - the phone column at the 320 floor is 244px, ~27 ch, so 20 is
 *                          below every column this site legitimately ships)
 *   R2 card-taller-than-wide  at any width where the card is >= 400px wide it may not be taller than it is
 *                          wide: a block 512 wide and 655 tall is a column, not a card
 *   R3 card-past-fold    at the fold viewport the site's own acceptance test uses (390x844, D340) the card
 *                          and the stack line under it must end above the fold
 * It is a BROWSER gate and deliberately NOT in `npm run verify`: the runner has no Firefox (D123). It runs in
 * `npm run verify:browser` beside check:render:dist, check:space and check:ground.
 * Cost @measured 2026-11-28 by `node scripts/gate-run.mjs --browser check:render:dist check:card-size
 * check:card-size:selftest` (Linux native, Node 24.22.1, Firefox, load 7.2 -> 10.0/16cpu): the gate **6.27s**
 * (5 firefox spawns, one per viewport); the selftest **65.09s** (5 for the shipped control plus 3 per planting).
 * In the full 12-step browser set the same two steps read **6.36s** and **112.71s** at load 8.8 -> 5.3/16cpu
 * @measured 2026-11-28 - a Firefox step's wall time is the machine's moment, so both readings are quoted and only
 * a run that starts and ends at or below 6/16cpu may call a rise a defect (D269). Unscoped plantings ran all five
 * viewports and cost 129.35s - a selftest that costs seven gate runs is one the ritual skips (D282).
 */
import { existsSync, readFileSync, writeFileSync, readdirSync, cpSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const MEASURE = 'design/grill/card-size-measure.js';

// The four widths the rig owns (D114: 320 is the mandatory floor; 640 is the sm flip inside the phone band),
// and the fold viewport at 390 for R3.
const WIDTHS = [320, 390, 640, 1240];
const HEIGHT = { 320: 1400, 390: 1400, 640: 1400, 1240: 1400 };
const FOLD_W = 390, FOLD_H = 844;         // the phone the round-4 brief names (D340)
const MIN_CPL = 20;                       // R1
const WIDE_CARD = 400;                   // R2 applies above this width

function routesWithCards(dist) {
  const out = [];
  const walk = (dir, route) => {
    for (const f of readdirSafe(dir)) {
      const p = join(dir, f);
      if (f === 'index.html' || f.endsWith('.html')) {
        if (readFileSync(p, 'utf8').includes('data-event-card')) out.push(route || '/');
      } else if (existsSync(join(p, 'index.html')) && !f.startsWith('_')) {
        walk(p, route + '/' + f);
      }
    }
  };
  walk(dist, '');
  return out.length ? out : ['/'];
}
function readdirSafe(dir) {
  try { return readdirSync(dir); } catch { return []; }
}

function measure(dist, route, w, h) {
  const raw = execFileSync(process.execPath,
    ['design/grill/dist-measure.mjs', dist, route || '/', MEASURE, String(w), String(h)],
    { encoding: 'utf8' });
  return JSON.parse(raw.slice(raw.indexOf('{')));
}

/** Pure verdict over one report. Every finding names the fix, not just the crime. */
function verdict(r, route, w, h) {
  const f = [];
  if (!r || r.error) { f.push({ rule: 'card-missing', detail: `${route} @${w}: ${r ? r.error : 'no report posted'}` }); return f; }
  const card = r.card?.box;
  if (!card) { f.push({ rule: 'card-missing', detail: `${route} @${w}: no .rounded-card inside [data-event-card]` }); return f; }

  // R1 - the prose column. A rail line that will not wrap (shrink-0) inside a max-w-measure card leaves
  // the copy zone whatever is left; below MIN_CPL characters a "line" is one or two words.
  for (const p of r.paras ?? []) {
    if (p.lines > 1 && p.maxChars < MIN_CPL) {
      f.push({ rule: 'copy-squeeze', detail: `${route} @${w}: copy zone ${r.copy.w}px wide, "${p.text}" wraps to ${p.lines} lines at ${p.maxChars} characters a line (${p.minChars} at the shortest); the rail line needs ${r.rail.neededIfNoWrap}px of a ${card.w - (parseFloat(r.pad) || 0) * 2}px content box. Either stack the zones (flex-col, no shrink-0) or shorten the rail to the leaf's width.` });
    }
  }
  // R2 - a wide card that is taller than it is wide is a column.
  if (card.w >= WIDE_CARD && card.h > card.w) {
    f.push({ rule: 'card-taller-than-wide', detail: `${route} @${w}: card box ${card.w} x ${card.h} - a block wider than ${WIDE_CARD}px must not be taller than it is wide; check how many lines the copy zone is wrapping to (${(r.paras ?? []).map((p) => p.lines).join('/')} lines at ${r.copy.w}px)` });
  }
  // R3 - the fold, measured at the phone viewport the brief names.
  if (w === FOLD_W && r.vh === FOLD_H) {
    if (r.blockBottom > FOLD_H) {
      f.push({ rule: 'card-past-fold', detail: `${route} @${w}x${h}: the meeting block ends at y=${r.blockBottom}, past the ${FOLD_H}px fold (D340) - the card is ${card.h}px tall` });
    }
  }
  return f;
}

function run(dist, routes, widths = WIDTHS, fold = true) {
  const rows = [];
  for (const route of routes) {
    for (const w of widths) {
      rows.push({ route, w, h: HEIGHT[w], report: measure(dist, route, w, HEIGHT[w]) });
    }
    if (fold) rows.push({ route, w: FOLD_W, h: FOLD_H, report: measure(dist, route, FOLD_W, FOLD_H) });
  }
  const findings = rows.flatMap((r) => verdict(r.report, r.route, r.w, r.h));
  return { rows, findings };
}

if (!existsSync(DIST)) { console.error(`check:card-size: no ${DIST} - run npm run build first`); process.exit(2); }

if (!SELFTEST) {
  const routes = args.includes('--routes') ? args[args.indexOf('--routes') + 1].split(',') : routesWithCards(DIST);
  const { rows, findings } = run(DIST, routes);
  console.log(`check:card-size @ ${routes.join(', ')} at ${WIDTHS.join('/')}, Firefox, Linux native`);
  for (const r of rows) {
    const c = r.report.card?.box ?? {};
    const lines = (r.report.paras ?? []).map((p) => `${p.lines}L/${p.maxChars}ch`).join(' ');
    console.log(`  ${r.route} @ ${r.w}x${r.h}: card ${c.w}x${c.h}  rail ${r.report.rail?.w} (${r.report.rail?.chars} chars)  copy ${r.report.copy?.w}  lines ${lines}  stack ${r.report.stack?.h}  block ends y=${r.report.blockBottom}`);
  }
  if (findings.length) {
    console.log(`FAIL ${findings.length} finding(s):`);
    for (const f of findings) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log(`ok - ${rows.length} measurements, 0 findings (R1 >= ${MIN_CPL} ch/line, R2 h <= w above ${WIDE_CARD}px, R3 block above the ${FOLD_H}px fold at ${FOLD_W})`);
  process.exit(0);
}

// ---------------------------------------------------------------- selftest: plant, require the named FAIL
const SCRATCH = resolve('.design/tmp-card-size-selftest');
// MS47 (S125, D508) put the `EventLeaf` back beside the copy at `lg`, so the class list these plantings used
// to edit byte-for-byte is no longer the shipped one. An anchor typed as a literal string goes silent when the
// markup moves, and a silent planting is a rule that stopped being tested (D265) - which is exactly what these
// two were before this commit. The anchors are now regexes over the handles (`data-leaf`, `data-event-rail`,
// `data-copy data-event-copy`), which are the things `check:row-geometry` and `check:section-scope` already
// treat as the contract (D173), so a planting fails loudly by throwing rather than quietly by matching nothing.
const LEAF_RE = /data-leaf data-event-rail class="[^"]*"/;
const COPY_RE = /<div data-copy data-event-copy class="min-w-0 flex-1"/;
const STACK_RE = /class="rounded-card inset-shadow-rule[^"]*"/;
const CASES = [];

// Every planting edits a COPY of dist/client, never the artifact (design/README.md: a measurement step must
// not mutate what gets deployed). A planting runs at 640/1240 plus the fold viewport, not all five widths:
// every rule a planting tests fires in that band (R2 needs a card >= 400px wide, R1 fires wherever the copy
// zone is squeezed, R3 is the fold itself), and 3 firefox spawns per case instead of 5 is the difference
// between a selftest that costs one more gate run and one that costs seven @measured 2026-11-28 by
// `node scripts/gate-run.mjs check:card-size check:card-size:selftest` (Linux native, Node 24.22.1, Firefox).
const PLANT_WIDTHS = [640, 1240];
function plant(name, mutator, widths = PLANT_WIDTHS, fold = true) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  cpSync(DIST, dir, { recursive: true });
  const page = join(dir, 'index.html');
  const html = readFileSync(page, 'utf8');
  const next = mutator(html);
  if (next === html) throw new Error(`selftest planting ${name} changed nothing - the anchor it edits is gone from the built page`);
  writeFileSync(page, next);
  const routes = routesWithCards(dir);
  const { findings } = run(dir, routes, widths, fold);
  return findings;
}

const shipped = () => run(DIST, routesWithCards(DIST)).findings;

CASES.push({ id: 'control-shipped-artifact', expect: 'clean', run: () => shipped() });

// 1. the shipped defect, put back: rail beside copy, rail refusing to shrink.
// MS47 put a 112px leaf beside the copy at `lg`, so this planting is the same defect at the width the card
// actually takes: the rail steals the column. It fires R1 and pushes the block past the fold; R2 is pinned
// separately by the threshold pins below, so the expectation names only what the planting produces @measured
// 2026-11-28 by this selftest.
CASES.push({ id: 'rail-beside-copy-shrink-0', expect: ['copy-squeeze'], run: () =>
  // Inline style, not a Tailwind class: Tailwind 4 only emits CSS for classes it saw in the source, so a
  // planted `w-[424px]` is a class with no rule behind it and the planting changes nothing - the same silent
  // planting in a different costume @measured 2026-11-28.
  plant('rail-beside-copy', (h) => h.replace(STACK_RE, 'class="rounded-card inset-shadow-rule" style="display:flex;flex-direction:row;gap:24px;align-items:start"')
    .replace(LEAF_RE, 'data-leaf data-event-rail style="width:424px;flex-shrink:0"')) });

// 2. the same squeeze without the row: an inline width on the copy zone.
CASES.push({ id: 'copy-zone-inline-narrow', expect: ['copy-squeeze'], run: () =>
  plant('copy-narrow', (h) => h.replace(COPY_RE, '<div data-copy data-event-copy class="min-w-0 flex-1" style="width:88px"')) });

// 3. a card inflated past its own width by adding lines (R2, independent of R1's text).
CASES.push({ id: 'card-padded-tall', expect: ['card-taller-than-wide'], run: () =>
  plant('card-tall', (h) => h.replace('</p></div></div><div data-event-stack',
    '</p><div style="height:420px"></div></div></div><div data-event-stack')) });

// 4. the block pushed below the fold.
CASES.push({ id: 'block-pushed-past-fold', expect: ['card-past-fold'], run: () =>
  plant('past-fold', (h) => h.replace('<div data-surface="next-meeting"',
    '<div style="height:520px"></div><div data-surface="next-meeting"')) });

// 5. the two controls that must stay silent.
CASES.push({ id: 'control-stacked-short-copy', expect: 'clean', run: () =>
  plant('short-copy', (h) => h.replace('Angel Food Bakery, 8100 Minnetonka Boulevard, Saint Louis Park, Minnesota', 'Angel Food Bakery')
    .replace('Saturdays at noon for a social, Wednesdays at 6 pm for a study session.', 'Noons on Saturdays.')) });
CASES.push({ id: 'control-wide-short-card', expect: 'clean', run: () =>
  plant('wide-short', (h) => h.replace(/(data-event-card class="mt-6 sm:mt-8) max-w-measure"/, '$1"')) });

// The thresholds, pinned from BOTH sides (D471, the pitfall register's "a selftest that stays green when a
// threshold constant is mutated"): the plantings above are all far below the bars, so nothing in them proves
// where the line actually is. These six assertions run verdict() over a synthetic report - no firefox - and each
// pair straddles one constant: MIN_CPL, WIDE_CARD, FOLD_H.
const rep = (o) => ({ vw: 1240, vh: 1400, copy: { w: 480 }, rail: { neededIfNoWrap: 369 }, pad: '16px', paras: [], ...o });
const PINS = [];
PINS.push(['R1: a line at exactly the bar', rep({ card: { box: { w: 512, h: 208.7 } }, paras: [{ lines: 2, maxChars: MIN_CPL, minChars: 4, text: 'a line exactly at the bar' }] }), 640, false]);
PINS.push(['R1: one character under it', rep({ card: { box: { w: 512, h: 208.7 } }, paras: [{ lines: 2, maxChars: MIN_CPL - 1, minChars: 4, text: 'a line just under the bar' }] }), 640, true]);
PINS.push(['R2: a square card at the bar', rep({ card: { box: { w: WIDE_CARD, h: WIDE_CARD } } }), 640, false]);
PINS.push(['R2: one pixel taller than wide', rep({ card: { box: { w: WIDE_CARD, h: WIDE_CARD + 1 } } }), 640, true]);
PINS.push(['R3: block ending exactly at the fold', rep({ card: { box: { w: 346, h: 305 } }, blockBottom: FOLD_H, vh: FOLD_H }), FOLD_W, false]);
PINS.push(['R3: one pixel past the fold', rep({ card: { box: { w: 346, h: 305 } }, blockBottom: FOLD_H + 1, vh: FOLD_H }), FOLD_W, true]);

/** Print each pin's verdict, return how many are wrong. `--pins-only` runs this alone, no firefox, so the
 * mutation test the pitfall register demands - change a constant, demand a named failure - costs milliseconds. */
function checkPins() {
  let bad = 0;
  for (const [name, report, w, shouldFire] of PINS) {
    const fired = verdict(report, '/', w).some((f) => f.rule !== 'card-missing');
    const ok = fired === shouldFire;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} pin ${name}: verdict ${fired ? 'fires' : 'silent'}, expected ${shouldFire ? 'fires' : 'silent'}`);
    if (!ok) bad++;
  }
  return bad;
}
if (args.includes('--pins-only')) {
  const bad = checkPins();
  console.log(bad ? `FAIL ${bad} of ${PINS.length} threshold pins wrong` : `ok - ${PINS.length} threshold pins, both sides of every bar`);
  process.exit(bad ? 1 : 0);
}

let wrong = 0;
console.log(`check:card-size selftest - ${CASES.length} cases, planted in copies of ${DIST}`);
for (const c of CASES) {
  let findings;
  try { findings = c.run(); } catch (e) { console.log(`  ERROR ${c.id}: ${e.message}`); wrong++; continue; }
  if (c.expect === 'clean') {
    const ok = findings.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${c.id}: expected clean, got ${findings.map((f) => f.rule).join(', ') || 'none'}`);
    if (!ok) wrong++;
  } else {
    const got = new Set(findings.map((f) => f.rule));
    const missing = c.expect.filter((r) => !got.has(r));
    const ok = missing.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${c.id}: expected ${c.expect.join(', ')}, got ${[...got].join(', ') || 'nothing'}`);
    if (!ok) wrong++;
  }
}
wrong += checkPins();
rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + PINS.length} cases wrong` : `ok - ${CASES.length} cases, ${PINS.length} threshold pins, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
