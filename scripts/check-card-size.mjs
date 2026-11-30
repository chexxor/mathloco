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
 *   R3 answer-zone-fold  at BOTH fold viewports the rig owns (320x844, the mandatory floor D114, and 390x844,
 *                          the phone the round-4 brief names D340) the ANSWERS must end at least FOLD_HEADROOM
 *                          px above the fold: the visible date (the leaf), the hour sentence and the title
 *                          (data-head), the venue name and the venue address - the round-4 brief's acceptance
 *                          test (D-A: when / where / what is this club called) reduced to one number.
 *                          MS49 (S128, D511) re-derived R3 from "the whole block ends above the bar" to this.
 *                          The operator's walk of 2026-11-29 put the street address, the map exit and the
 *                          Meetup+Facebook exits on the hero card, and the identical artifact ends at 920.7px
 *                          @320x844 @measured 2026-11-29 by this probe - 116.7px inside the old 804px bar - while
 *                          every answer the fold is meant to carry sits above it. A rule the shipped artifact
 *                          cannot satisfy without deleting content the operator asked for is a rule that gets
 *                          bypassed (D479), so the TARGET moved and the BOUND stayed.
 *   R4 fold-overrun      the same two viewports: the card plus its stack line may run past the fold, but by no
 *                          more than a sixth of the fold viewport (141px at 844 - about four of the card's
 *                          min-h-8 exit lines). Measured detail below the fold at the floor is 76.7px, 54% of
 *                          that budget @measured 2026-11-29 by this probe. R3 protects what is visible; R4 is
 *                          what stops a card growing off the first screen unnoticed.
 * It is a BROWSER gate and deliberately NOT in `npm run verify`: the runner has no Firefox (D123). It runs in
 * `npm run verify:browser` beside check:render:dist, check:space and check:ground.
 * Cost @measured 2026-11-28 by `node scripts/gate-run.mjs --browser check:render:dist check:card-size
 * check:card-size:selftest` (Linux native, Node 24.22.1, Firefox, load 4.8 -> 1.6/16cpu): the gate **18.47s**
 * (6 firefox spawns: the four widths plus the two fold viewports); the selftest **138.22s** run alone, and
 * **30.76s / 92.76s** inside the full 12-step `verify:browser` set at load 6.1 -> 7.7/16cpu @measured 2026-11-28
 * by `npm run verify:browser`. Before the plantings were scoped to the rule they test, the same pair read
 * **30.81s** and **169.70s** (load 4.3 -> 3.9), and before MS48 added the second fold **6.27s** and **65.09s**
 * (load 7.2 -> 10.0). A Firefox step's wall time is the machine's moment, so the load is quoted with it and only
 * a run that starts and ends at or below 6/16cpu may call a rise a defect (D269). Unscoped plantings ran all five
 * viewports and cost 129.35s @measured 2026-11-28 - a selftest that costs seven gate runs is one the ritual skips
 * (D282).
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const MEASURE = 'design/grill/card-size-measure.js';

// The four widths the rig owns (D114: 320 is the mandatory floor; 640 is the sm flip inside the phone band),
// and the fold viewport at 390 for R3.
const WIDTHS = [320, 390, 640, 1240];
const HEIGHT = { 320: 1400, 390: 1400, 640: 1400, 1240: 1400 };
// Two folds, not one: 320 is the floor the rig owns (D114) and 390 the phone the round-4 brief names (D340).
// A block that clears 844 at 390 can still be past it at 320, because the copy wraps to an extra line at the
// narrower width - @measured 2026-11-28 the meeting block ends at 840.9 at 320 and 807.1 at 390 with the
// identical artifact, so a single-viewport fold rule was already blind to the width that fails.
const FOLDS = [{ w: 320, h: 844 }, { w: 390, h: 844 }];
const FOLD_HEADROOM = 40;                // R3's bar: px of clear space left under the ANSWERS at each fold
const OVERRUN_DIVISOR = 6;               // R4: the block may cross the fold by at most 1/6 of the viewport
const MIN_CPL = 20;                       // R1
const WIDE_CARD = 400;                   // R2 applies above this width

function routesWithCards(dist) {
  // Read every route the site serves, not every file the walk can find: since ADR-0012 `/` is
  // server-rendered and has no file under dist/client, so a directory walk would call the homepage card-free
  // and this gate would pass by never looking at the page it exists to measure.
  const out = servedRoutes(dist).filter((r) => {
    const f = pageFile(r, dist);
    return f && readFileSync(f, 'utf8').includes('data-event-card');
  });
  return out.length ? out : ['/'];
}

function measure(dist, route, w, h) {
  const raw = execFileSync(process.execPath,
    ['design/grill/dist-measure.mjs', dist, route || '/', MEASURE, String(w), String(h)],
    { encoding: 'utf8' });
  return JSON.parse(raw.slice(raw.indexOf('{')));
}

/** Pure verdict over one report. Every finding names the fix, not just the crime. */
function verdict(r, route, w) {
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
  // R3 and R4 - the fold, at every fold viewport this rig owns.
  const fold = FOLDS.find((fd) => fd.w === w);
  if (fold && r.vh === fold.h) {
    const maxBelow = fold.h + Math.round(fold.h / OVERRUN_DIVISOR);   // R4's ceiling
    if (r.answerBottom == null) {
      f.push({ rule: 'answer-zone-missing', detail: `${route} @${w}x${fold.h}: the probe found no [data-leaf], [data-head], [data-venue-name] or [data-venue-address] inside the card, so R3 has nothing to measure - a card whose answers are not declared handles is a card no gate can check (D173)` });
    } else {
      const bar = fold.h - FOLD_HEADROOM;
      if (r.answerBottom > bar) {
        f.push({ rule: 'answer-zone-past-fold', detail: `${route} @${w}x${fold.h}: the answers end at y=${r.answerBottom}, inside the ${bar}px answer bar (${FOLD_HEADROOM}px of clear space under the fold's ${fold.h}px line) - the date leaf ends at ${r.leaf?.bottom ?? 'n/a'}, the head at ${r.head?.bottom ?? 'n/a'}, the address at ${r.venueAddress?.bottom ?? 'n/a'}; the card is ${card.h}px tall and the detail below the answers (map exit + exits band) is ${(r.exits?.bottom ?? card.bottom) - r.answerBottom}px, so the cheapest fix is the shortest detail line, not a deleted answer (S128, D511)` });
      }
      if (r.blockBottom > maxBelow) {
        f.push({ rule: 'fold-overrun', detail: `${route} @${w}x${fold.h}: the meeting block ends at y=${r.blockBottom}, ${r.blockBottom - fold.h}px past the fold - R4 allows ${Math.round(fold.h / OVERRUN_DIVISOR)}px, a sixth of the ${fold.h}px viewport (D511); the card is ${card.h}px tall and the stack line adds ${r.stack?.h ?? 0}px` });
      }
    }
  }
  return f;
}

function run(dist, routes, widths = WIDTHS, folds = FOLDS) {
  const rows = [];
  for (const route of routes) {
    for (const w of widths) {
      rows.push({ route, w, h: HEIGHT[w], report: measure(dist, route, w, HEIGHT[w]) });
    }
    for (const fd of folds) rows.push({ route, w: fd.w, h: fd.h, report: measure(dist, route, fd.w, fd.h) });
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
    console.log(`  ${r.route} @ ${r.w}x${r.h}: card ${c.w}x${c.h}  rail ${r.report.rail?.w} (${r.report.rail?.chars} chars)  copy ${r.report.copy?.w}  lines ${lines}  stack ${r.report.stack?.h}  answers end y=${r.report.answerBottom}  block ends y=${r.report.blockBottom}`);
  }
  if (findings.length) {
    console.log(`FAIL ${findings.length} finding(s):`);
    for (const f of findings) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log(`ok - ${rows.length} measurements, 0 findings (R1 >= ${MIN_CPL} ch/line, R2 h <= w above ${WIDE_CARD}px, R3 the answers end at least ${FOLD_HEADROOM}px above the fold at ${FOLDS.map((f) => f.w + 'x' + f.h).join(' and ')}, R4 the block crosses the fold by at most ${Math.round(FOLDS[0].h / OVERRUN_DIVISOR)}px)`);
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
// The card's exits band, matched on its own declaration rather than on the bytes that sit before it: MS49 put
// the address, the map exit and the RSVP exits in the card, so any anchor written as "the closing tags that
// used to sit here" is a literal that rots the day the markup moves (the same silent-planting defect the header
// above describes). One occurrence on the page @measured 2026-11-29 by grepping dist/client/index.html.
const EXITS_RE = /<div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">/;
const WRAPPER_RE = /<div data-surface="next-meeting"[^>]*max-w-measure/;
const COPY_RE = /<div data-copy data-event-copy class="min-w-0 flex-1"/;
const STACK_RE = /class="rounded-card inset-shadow-rule[^"]*"/;
const CASES = [];

// Every planting edits a COPY of dist/client, never the artifact (design/README.md: a measurement step must
// not mutate what gets deployed). A planting runs at 640/1240 plus BOTH fold viewports only when its own rule
// is the fold rule: R1 and R2 fire at 640/1240, so measuring those plantings at 320x844 and 390x844 buys no
// verdict and costs two Firefox spawns each @measured 2026-11-28 by `node scripts/gate-run.mjs --browser
// check:render:dist check:card-size check:card-size:selftest` (Linux native, Node 24.22.1, Firefox). A
// selftest that costs seven gate runs is one the ritual skips (D282), so the spawn count is part of the rule.
const PLANT_WIDTHS = [640, 1240];
const NO_FOLDS = [];
function plant(name, mutator, widths = PLANT_WIDTHS, folds = FOLDS) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  // fixtureArtifact writes the server-rendered pages into the copy at their conventional paths, so a
  // planting on `/` has a file to edit (ADR-0012: the artifact itself carries no index.html for a
  // server-rendered route, and a bare cpSync would leave every one of these plantings with nothing to change).
  fixtureArtifact(DIST, dir);
  const page = pageFile('/', dir);
  const html = readFileSync(page, 'utf8');
  const next = mutator(html);
  if (next === html) throw new Error(`selftest planting ${name} changed nothing - the anchor it edits is gone from the built page`);
  writeFileSync(page, next);
  const routes = routesWithCards(dir);
  const { findings } = run(dir, routes, widths, folds);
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
    .replace(LEAF_RE, 'data-leaf data-event-rail style="width:424px;flex-shrink:0"'), PLANT_WIDTHS, NO_FOLDS) });

// 2. the same squeeze without the row: an inline width on the copy zone.
CASES.push({ id: 'copy-zone-inline-narrow', expect: ['copy-squeeze'], run: () =>
  plant('copy-narrow', (h) => h.replace(COPY_RE, '<div data-copy data-event-copy class="min-w-0 flex-1" style="width:88px"'), PLANT_WIDTHS, NO_FOLDS) });

// 3. a card inflated past its own width by adding lines (R2, independent of R1's text).
CASES.push({ id: 'card-padded-tall', expect: ['card-taller-than-wide'], run: () =>
  plant('card-tall', (h) => h.replace(EXITS_RE, '<div style="height:420px"></div><div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">'), PLANT_WIDTHS, NO_FOLDS) });

// 4. the whole block shoved down, so the ANSWERS themselves sit past the fold - and it must fire at BOTH
// folds, because the two widths wrap the copy differently and a rule that only checks one of them misses the
// width that breaks first.
CASES.push({ id: 'answers-pushed-past-fold', expect: ['answer-zone-past-fold', 'fold-overrun'], run: () => {
  const findings = plant('past-fold', (h) => h.replace('<div data-surface="next-meeting"',
    '<div style="height:520px"></div><div data-surface="next-meeting"'));
  const fired = new Set(findings.filter((f) => f.rule === 'answer-zone-past-fold').map((f) => f.detail.match(/@(\d+)x(\d+):/)[1]));
  if (fired.size < FOLDS.length) throw new Error(`planting fired at ${[...fired].join(', ') || 'nothing'}, not at both folds`);
  return findings;
} });

// 4b. the answers above the fold but inside the 40px bar: the mechanism, not the constant (the pins below
// straddle the 40px line itself). 260px at 320 puts the address bottom at 1000.7 and the block at 1180.7.
CASES.push({ id: 'answers-inside-headroom-bar', expect: ['answer-zone-past-fold', 'fold-overrun'], run: () =>
  plant('headroom', (h) => h.replace('<div data-surface="next-meeting"',
    '<div style="height:260px"></div><div data-surface="next-meeting"')) });

// 4c. R4 on its own: the DETAIL grows while the answers stay above the fold. A 160px block between the prose
// and the exits band pushes the exits 160px further down without moving a single answer - the exact shape of
// "somebody adds a paragraph and nobody notices the card left the screen". It must fire fold-overrun at both
// folds and stay silent on R3.
CASES.push({ id: 'detail-grows-answers-stay', expect: ['fold-overrun'], run: () => {
  const findings = plant('detail-grow', (h) => h.replace(EXITS_RE,
    '<div style="height:160px"></div><div class="mt-2 flex flex-wrap gap-x-4 gap-y-1">'), WIDTHS, FOLDS);
  if (findings.some((f) => f.rule === 'answer-zone-past-fold')) throw new Error('planting moved the answers past the fold - R3 and R4 are not separable in this fixture');
  const fired = new Set(findings.filter((f) => f.rule === 'fold-overrun').map((f) => f.detail.match(/@(\d+)x(\d+):/)[1]));
  if (fired.size < FOLDS.length) throw new Error(`R4 fired at ${[...fired].join(', ') || 'nothing'}, not at both folds`);
  return findings;
} });

// 4d. MS52 (S132, D516): the pile lives INSIDE the pointer now, so its own geometry is a fold risk. Before
// MS52 the deck was two free-floating plates and a button; the operator's ask 2 killed the button and the
// card's R4 budget is the only thing that keeps the new deck from growing the block off the first screen. The
// planting inflates the deck inside the stack anchor (height:160px) - a taller pile nobody typed a number for -
// and R4 must fire at BOTH folds while R3 stays silent, because the answers never moved.
CASES.push({ id: 'stack-deck-inflates-block', expect: ['fold-overrun'], run: () => {
  const findings = plant('deck-inflate', (h) => h.replace(
    /<a\b[^>]*data-event-stack/, '<a data-event-stack style="height:160px"'), WIDTHS, FOLDS);
  if (findings.some((f) => f.rule === 'answer-zone-past-fold')) throw new Error('the deck planting moved the answers past the fold - R3 and R4 are not separable in this fixture');
  const fired = new Set(findings.filter((f) => f.rule === 'fold-overrun').map((f) => f.detail.match(/@(\d+)x(\d+):/)[1]));
  if (fired.size < FOLDS.length) throw new Error(`R4 fired at ${[...fired].join(', ') || 'nothing'}, not at both folds`);
  return findings;
} });

// 5. the two controls that must stay silent.
CASES.push({ id: 'control-stacked-short-copy', expect: 'clean', run: () =>
  plant('short-copy', (h) => h.replace('Angel Food Bakery, 8100 Minnetonka Boulevard, Saint Louis Park, Minnesota', 'Angel Food Bakery')
    // The rhythm sentence is generated by src/lib/rhythm.mjs, so its exact wording moves with the rows.
    // Matching the paragraph by shape (MS49 ask 9 changed "Saturdays at noon ..." to "Every other Saturday ...")
    // keeps this control alive when the sentence rewords itself; a literal here rots the day the rows change.
    .replace(/<p>[^<]*for a social[^<]*<\/p>/, '<p>Noons on Saturdays.</p>')) });
CASES.push({ id: 'control-wide-short-card', expect: 'clean', run: () =>
  plant('wide-short', (h) => h.replace(WRAPPER_RE, (m) => m.replace(' max-w-measure', ''))) });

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
for (const fold of FOLDS) {
  const bar = fold.h - FOLD_HEADROOM;
  const ceiling = fold.h + Math.round(fold.h / OVERRUN_DIVISOR);
  PINS.push([`R3 @${fold.w}: answers ending exactly on the headroom bar`, rep({ card: { box: { w: 300, h: 312.5 } }, leaf: { bottom: 500 }, head: { bottom: bar }, venueAddress: { bottom: bar }, answerBottom: bar, blockBottom: ceiling, vh: fold.h }), fold.w, false]);
  PINS.push([`R3 @${fold.w}: one pixel inside it`, rep({ card: { box: { w: 300, h: 312.5 } }, leaf: { bottom: 500 }, head: { bottom: bar }, venueAddress: { bottom: bar + 1 }, answerBottom: bar + 1, blockBottom: ceiling, vh: fold.h }), fold.w, true]);
  PINS.push([`R4 @${fold.w}: block ending exactly on the overrun ceiling`, rep({ card: { box: { w: 300, h: 312.5 } }, answerBottom: bar, blockBottom: ceiling, vh: fold.h }), fold.w, false]);
  PINS.push([`R4 @${fold.w}: one pixel past it`, rep({ card: { box: { w: 300, h: 312.5 } }, answerBottom: bar, blockBottom: ceiling + 1, vh: fold.h }), fold.w, true]);
  // An undeclared answer zone is itself a finding: R3 measures handles, and a card that stops declaring them
  // silently disables the fold rule (D173).
  PINS.push([`R3 @${fold.w}: no answer zone declared`, rep({ card: { box: { w: 300, h: 312.5 } }, answerBottom: null, blockBottom: 700, vh: fold.h }), fold.w, true]);
}
// A fold row measured at the wrong height is not a fold row: the 1400px-tall pass over the same width must
// stay silent, or every page would fail the fold rules on its full-height measurement.
PINS.push(['R3/R4: the same width measured at 1400px height', rep({ card: { box: { w: 276, h: 312.5 } }, answerBottom: 700, blockBottom: 1300, vh: 1400 }), 320, false]);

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
