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
 *   R1b copy-zone-missing     every [data-event-card] must declare a [data-event-copy] zone. MS56
 *                          (S134, D518) widened R1 and R2 from the homepage hero to EVERY card a page paints,
 *                          which is the half of **D507** the hero gate left open: @measured 2026-11-30 the
 *                          artifact carried one [data-event-card] (the hero) and three date boxes on /dates
 *                          that no rect rule ever touched. A rule that measures one card on a site with six
 *                          is a rule with a coverage hole wearing a number. R1b is the detector for the hole
 *                          this widening creates: R1 can only count lines in a copy zone, so a card that
 *                          drops its [data-event-copy] handle silently stops being checkable (D173).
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
 *                          min-h-8 exit lines). Measured detail below the fold at the floor is 96.7px - the
 *                          block ends at y=940.7, 69% of that budget - @measured 2026-12-08 by this probe
 *                          (MS81's title band, A2, is what moved it from MS79's 80.7px / y=924.7 / 57%
 *                          @measured 2026-12-07) (Linux native, Node 24.22.1, Firefox). R3 protects what is visible; R4 is
 *                          what stops a card growing off the first screen unnoticed.
 *   R5 control-past-fold  MS66 (S149, D542), the operator's option (e): the same two viewports, and the page's
 *                          ONE primary control - the element carrying [data-control="primary"] - may start no
 *                          further below the fold line than a sixth of the viewport, 141px at 844. R3 and R4
 *                          measure the answers and the block and never the call to action, so before this rule a
 *                          hero change that pushed the Join button further down cost a note, not a red gate.
 *                          @measured 2026-12-06 by `node design/grill/dist-measure.mjs dist/client /
 *                          design/grill/card-size-measure.js 320 844` (Linux native, Node 24.22.1, Firefox) the
 *                          shipped control starts at y=816.7 at 320x844 (27.3px ABOVE the line, 168.3px of headroom
 *                          under the bound) and at y=782.9 at 390x844 (61.1px ABOVE the line) @measured 2026-12-07
 *                          by this probe - MS79's platform-name labels took 36px out of the card. MS78 (S194, D589)
 *                          moved the shout inside the card and pulled it 128px higher: the same probe read y=981
 *                          and y=911 @measured 2026-12-02 (137px and 67px past). A page with an answer block that
 *                          declares no primary control is itself a finding: the rule cannot be off because the
 *                          handle went away (D173).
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
  const cards = r.cards ?? [];
  if (!cards.length) { f.push({ rule: 'card-missing', detail: `${route} @${w}: the probe found no [data-event-card] on the page - a page a gate cannot find a card on is a page the gate never measured (D507)` }); return f; }
  for (const c of cards) {
    const card = c.box;
    if (!card) { f.push({ rule: 'card-missing', detail: `${route} @${w}: [data-event-card] #${c.i} (${c.surface}${c.date ? ' ' + c.date : ''}) carries the handle but paints no .rounded-card inside it - the handle is on an element with no card (D173)` }); continue; }
    // R1 - the prose column. A rail line that will not wrap (shrink-0) inside a card leaves the copy zone
    // whatever is left; below MIN_CPL characters a "line" is one or two words.
    for (const p of c.paras ?? []) {
      if (p.lines > 1 && p.maxChars < MIN_CPL) {
        f.push({ rule: 'copy-squeeze', detail: `${route} @${w}: ${c.surface} card ${card.w}x${card.h}${c.date ? ' (' + c.date + ')' : ''}: copy zone ${c.copy ? c.copy.w + 'px' : 'not declared'} wide, "${p.text}" wraps to ${p.lines} lines at ${p.maxChars} characters a line (${p.minChars} at the shortest); the rail line needs ${c.rail?.neededIfNoWrap ?? 0}px of a ${card.w - (parseFloat(c.pad) || 0) * 2}px content box. Either stack the zones (flex-col, no shrink-0) or shorten the rail to the leaf's width.` });
      }
    }
    // R1b - the copy zone has to exist for R1 to have anything to measure.
    if (!c.copy) {
      f.push({ rule: 'copy-zone-missing', detail: `${route} @${w}: the ${c.surface} card (${card.w}x${card.h}) paints no [data-event-copy], so R1 has no prose zone to count lines in - a card whose copy zone is not a declared handle is a card no width rule can check (D173, MS56).` });
    }
    // R2 - a wide card that is taller than it is wide is a column.
    if (card.w >= WIDE_CARD && card.h > card.w) {
      f.push({ rule: 'card-taller-than-wide', detail: `${route} @${w}: ${c.surface} card box ${card.w} x ${card.h}${c.date ? ' (' + c.date + ')' : ''} - a block wider than ${WIDE_CARD}px must not be taller than it is wide; check how many lines the copy zone is wrapping to (${(c.paras ?? []).map((p) => p.lines).join('/')} lines at ${c.copy?.w ?? 0}px)` });
    }
  }
  // R3 and R4 - the fold, at every fold viewport this rig owns, for the page's answer block. MS56 keeps
  // these on the hero: R3/R4 ask "what is visible before I scroll", and the third row of a date list is
  // legitimately below the fold. A page with no declared block reports block: null and stays silent here.
  const fold = FOLDS.find((fd) => fd.w === w);
  const block = r.block;
  if (fold && r.vh === fold.h && block) {
    const maxBelow = fold.h + Math.round(fold.h / OVERRUN_DIVISOR);   // R4's ceiling
    const bcard = block.card ?? cards[0].box;
    if (block.answerBottom == null) {
      f.push({ rule: 'answer-zone-missing', detail: `${route} @${w}x${fold.h}: the probe found no [data-leaf], [data-head], [data-venue-name] or [data-venue-address] inside the card, so R3 has nothing to measure - a card whose answers are not declared handles is a card no gate can check (D173)` });
    } else {
      const bar = fold.h - FOLD_HEADROOM;
      if (block.answerBottom > bar) {
        f.push({ rule: 'answer-zone-past-fold', detail: `${route} @${w}x${fold.h}: the answers end at y=${block.answerBottom}, inside the ${bar}px answer bar (${FOLD_HEADROOM}px of clear space under the fold's ${fold.h}px line) - the date leaf ends at ${block.leaf?.bottom ?? 'n/a'}, the head at ${block.head?.bottom ?? 'n/a'}, the address at ${block.venueAddress?.bottom ?? 'n/a'}; the card is ${bcard.h}px tall and the detail below the answers (map exit + exits band) is ${(block.exits?.bottom ?? bcard.bottom) - block.answerBottom}px, so the cheapest fix is the shortest detail line, not a deleted answer (S128, D511)` });
      }
      if (block.blockBottom > maxBelow) {
        f.push({ rule: 'fold-overrun', detail: `${route} @${w}x${fold.h}: the meeting block ends at y=${block.blockBottom}, ${block.blockBottom - fold.h}px past the fold - R4 allows ${Math.round(fold.h / OVERRUN_DIVISOR)}px, a sixth of the ${fold.h}px viewport (D511); the card is ${bcard.h}px tall and the stack line adds ${block.stack?.h ?? 0}px` });
      }
    }
    // R5 - the page's one primary control (MS66, S149, D542). The bound is R4's budget applied to the control's
    // TOP rather than the block's bottom, so the two fold rules share one grammar instead of one magic number.
    const controlBudget = Math.round(fold.h / OVERRUN_DIVISOR);
    if (!block.primary) {
      f.push({ rule: 'primary-control-missing', detail: `${route} @${w}x${fold.h}: the page paints an answer block but declares no [data-control="primary"], so R5 has nothing to measure - the rule that bounds the page's call to action is switched off by a missing handle (D173)` });
    } else if (block.primary.top > fold.h + controlBudget) {
      const past = Math.round(block.primary.top - fold.h);
      f.push({ rule: 'primary-control-past-bound', detail: `${route} @${w}x${fold.h}: the primary control ${JSON.stringify(block.primary.text || '')} starts at y=${block.primary.top}, ${past}px below the fold - R5 allows ${controlBudget}px, a sixth of the ${fold.h}px viewport (S149, D542). The answers end at y=${block.answerBottom} and the block at y=${block.blockBottom}, so ${Math.round(block.primary.top - (block.blockBottom ?? bcard.bottom))}px of space sits between the block and the control: the cheapest lever is detail inside the card, not the control (S128, D511)` });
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
    // A fold viewport is only worth a Firefox spawn for a page that declares an answer block. R3 and R4
    // measure the hero card plus its stack; @measured 2026-11-30 `grep -c 'data-surface="next-meeting"'`
    // prints 1 for index.html and 0 for dates.html, so measuring /dates at 320x844 and 390x844 would buy no
    // verdict and cost two spawns per route (the same scoping D507 applied to the plantings).
    const page = pageFile(route, dist);
    if (page && readFileSync(page, 'utf8').includes('data-surface="next-meeting"')) {
      for (const fd of folds) rows.push({ route, w: fd.w, h: fd.h, report: measure(dist, route, fd.w, fd.h) });
    }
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
    console.log(`  ${r.route} @ ${r.w}x${r.h}: ${r.report.cards?.length ?? 0} card(s) painted`);
    for (const c of r.report.cards ?? []) {
      const lines = (c.paras ?? []).map((p) => `${p.lines}L/${p.maxChars}ch`).join(' ');
      console.log(`    ${c.surface}${c.date ? ' ' + c.date : ''}: ${c.box?.w ?? '?'}x${c.box?.h ?? '?'}  copy ${c.copy?.w ?? 'MISSING'}  lines ${lines}  rail ${c.rail?.w} (${c.rail?.chars} chars)`);
    }
    if (r.report.block) console.log(`    block: answers end y=${r.report.block.answerBottom}  block ends y=${r.report.block.blockBottom}  primary control top ${r.report.block.primary?.top ?? 'MISSING'}  stack ${r.report.block.stack?.h}`);
  }
  if (findings.length) {
    console.log(`FAIL ${findings.length} finding(s):`);
    for (const f of findings) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log(`ok - ${rows.length} measurements, ${rows.reduce((n, r) => n + (r.report.cards?.length ?? 0), 0)} cards, 0 findings (R1 >= ${MIN_CPL} ch/line on every card, R1b every card declares its copy zone, R2 h <= w above ${WIDE_CARD}px, R3 the answers end at least ${FOLD_HEADROOM}px above the fold at ${FOLDS.map((f) => f.w + 'x' + f.h).join(' and ')}, R4 the block crosses the fold by at most ${Math.round(FOLDS[0].h / OVERRUN_DIVISOR)}px, R5 the primary control starts no more than ${Math.round(FOLDS[0].h / OVERRUN_DIVISOR)}px below the fold)`);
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
// MS76 (round 6, F12, ruling S186) gave the exit line a handle: the artifact now paints
// `<div data-exit-line class="mt-2 flex flex-wrap gap-x-4 gap-y-1">`. Anchoring on the handle the page declares
// rather than on the class string is what keeps these three plantings alive when the utility order changes
// (D173: a handle is part of the interface; D190: never anchor on a whole tag).
// MS78 (S194, D589) changed the line's utility list - `items-center` and `gap-x-3` joined it, and the "RSVP on:"
// label came with them - which is exactly the rot this comment warns about. The anchor is now the handle alone,
// so the class list can change again without taking four plantings with it (D173, D265).
// Re-anchored 2026-12-11 on the TAG, not just the class list: round 11 §5 D4 (critique 2026-12-10) made the
// hero's demoted exit sentence a `<p>` while the `/dates` row's stays a `<div>`, and the anchor above matched
// `<div` alone - three hero plantings (card-tall, detail-grow and the row pair through this regex) threw
// "changed nothing" instead of proving their rules (@measured 2026-12-11 by the browser set's selftest run,
// 7 of 54 wrong, every one an anchor rotted by the round-10/11 markup moves or the calendar). The lesson is
// the same one the header states: the handle is the contract, the tag is not - match both shapes.
const EXITS_RE = /<(?:p|div) data-exit-line[^>]*>/;
// Re-derived 2026-12-14: round 17 (critic 2026-12-12, work order b) replaced the literal `max-w-measure` cap
// with `max-w-(--layout-measure)` (the 563px prose column), so the anchor above - a literal class token inside
// the match - matched nothing and wide-short threw "changed nothing" @measured 2026-12-14 by the selftest run.
// The anchor is the handle alone (D173); the mutator below removes whatever `max-w-` token the tag carries, so
// the case survives the cap being renamed again, and a tag with NO cap makes the mutation change nothing -
// plant() throws loudly instead of the case passing on an unmutated page (D265).
const WRAPPER_RE = /<div data-surface="next-meeting"[^>]*>/;
// Re-anchored 2026-12-11 with EXITS_RE, same day and same cause: the round-10 row-grammar move (S224/D628 on
// the hero, S223/D627 on the row) made the copy zone a `<dl>` on both surfaces, and the anchor matched a
// `<div ... class="min-w-0 flex-1"` that no surface paints any more. The tag is matched loosely; the mutation
// below injects the width INTO the matched opening tag so the element's own type (and its `</dl>` close) is
// never orphaned - the old replace-with-a-div shape left a dangling `</dl>` once the zone became one.
// Re-derived 2026-12-14 for the unified card: round 18 §5 (critique 2026-12-13) made the hero's copy zone the
// `<Meeting>` band's `<div class="min-w-0 flex-1" data-copy data-event-copy>` - class FIRST, then the handles -
// and the adjacency anchor above (`<div data-copy`) matched nothing on `/`: copy-narrow threw "changed nothing"
// @measured 2026-12-14 by `npm run check:card-size:selftest` (1 of 6 wrong). The anchor is now the two handles
// in ANY order and position - lookaheads over the opening tag, so the `/dates` row's `<dl data-copy ...>` still
// matches and a tag carrying only `data-copy-prose` does not (`[\s>]` after each handle: `-` is not a word
// boundary, so `\bdata-copy\b` alone matches the prefix of `data-copy-prose`).
const COPY_RE = /<(?:dl|div)(?=[^>]*\bdata-copy[\s>])(?=[^>]*\bdata-event-copy[\s>])[^>]*>/;
// The venue-address paragraph, found by its handle rather than by its words. Every planting below that
// touches the hero card must survive a venue changing address (D265: a planting whose anchor no longer
// exists throws "changed nothing" instead of quietly testing nothing), so the shape is matched and the
// words are read out of the artifact.
const ADDRESS_RE = /<p class="[^"]*" data-venue-address="[^"]*">[^<]*<\/p>/;
// Both card variants, round 9 §4 on: the `/` hero has been the tonal-band card since 84ba31a, and a
// planting anchored on the paper variant alone edits nothing on `/` (D265's class of defect - the anchor
// silently gone, the case measuring the clean page and calling it a pass).
const STACK_RE = /class="rounded-card (?:tonal-band|inset-shadow-rule)[^"]*"/;
const CASES = [];

// Every planting edits a COPY of dist/client, never the artifact (design/README.md: a measurement step must
// not mutate what gets deployed). A planting runs at 640/1240 plus BOTH fold viewports only when its own rule
// is the fold rule: R1 and R2 fire at 640/1240, so measuring those plantings at 320x844 and 390x844 buys no
// verdict and costs two Firefox spawns each @measured 2026-11-28 by `node scripts/gate-run.mjs --browser
// check:render:dist check:card-size check:card-size:selftest` (Linux native, Node 24.22.1, Firefox). A
// selftest that costs seven gate runs is one the ritual skips (D282), so the spawn count is part of the rule.
const PLANT_WIDTHS = [640, 1240];
const NO_FOLDS = [];
function plant(name, mutator, widths = PLANT_WIDTHS, folds = FOLDS, route = '/') {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  // fixtureArtifact writes the server-rendered pages into the copy at their conventional paths, so a
  // planting on `/` or `/dates` has a file to edit (ADR-0012: the artifact itself carries no index.html for a
  // server-rendered route, and a bare cpSync would leave every one of these plantings with nothing to change).
  fixtureArtifact(DIST, dir);
  const page = pageFile(route, dir);
  if (!page) throw new Error(`selftest planting ${name}: no page for route ${route} in the fixture copy`);
  const html = readFileSync(page, 'utf8');
  const next = mutator(html);
  if (next === html) throw new Error(`selftest planting ${name} changed nothing - the anchor it edits is gone from the built page`);
  writeFileSync(page, next);
  // Measure only the route the planting edited. MS56 put a second card-bearing route in play; running both
  // for every planting would double the spawns for a verdict that lives on one page (D282: a selftest that
  // costs seven gate runs is one the ritual skips).
  const { findings } = run(dir, [route], widths, folds);
  return findings;
}

const shipped = () => run(DIST, routesWithCards(DIST)).findings;

/** How tall the detail planting has to be to breach R4 (and with it R5) on the card the artifact actually ships.
 *  DERIVED, not typed (D265): the bound is `fold.h + fold.h/6`, so a planted block has to be at least
 *  (bound - shipped block bottom) tall before R4 can fire at all. Re-derived 2026-12-14 from the BLOCK BOTTOM,
 *  not the control top: round 18 §5 moved the exits sentence and the ask row OUT of the band, and the probe's
 *  `blockBottom` is the band's bottom while no `[data-event-stack]` is painted (the feed holds one date), so
 *  the old control-top derivation sized the spacer to clear the control but leave the block short of the
 *  ceiling - `R4 fired at nothing, not at both folds` @measured 2026-12-14 by the selftest run. Measured on
 *  this branch's artifact (design/grill/dist-measure.mjs, Linux native, Firefox): block bottom 767.2 @320x844
 *  and 727.2 @390x844 against the 985px ceiling, so the binding fold is 390 and the spacer needs >257.8px.
 *  The control rides BELOW the band at both folds (control tops 887.6 and 851.4), so a spacer that clears the
 *  block's ceiling clears the control's bound with it (primary top + px > 985 at both: 1165.6 and 1129.4).
 *  +20px of slack keeps the case on the far side of the bar whatever the card does next. */
function detailPlantPx() {
  let px = 40;
  for (const fold of FOLDS) {
    const row = run(DIST, ['/'], [fold.w], [fold]).rows[0];
    const block = row?.report?.block;
    if (!block?.blockBottom) throw new Error('check:card-size selftest: the shipped hero card declares no measurable block bottom, so R4 has nothing to derive a planting height from (D173)');
    if (!block.primary) throw new Error('check:card-size selftest: the shipped hero card paints no [data-control="primary"], so R5 has nothing to derive a planting height from (D173)');
    const bound = fold.h + Math.round(fold.h / OVERRUN_DIVISOR);
    px = Math.max(px, Math.ceil(bound - block.blockBottom + 20));
  }
  return px;
}

CASES.push({ id: 'control-shipped-artifact', expect: 'clean', run: () => shipped() });

// 1. the shipped defect, put back: rail beside copy, rail refusing to shrink.
// MS47 put a 112px leaf beside the copy at `lg`, so this planting is the same defect at the width the card
// actually takes: the rail steals the column. It fires R1 and pushes the block past the fold; R2 is pinned
// separately by the threshold pins below, so the expectation names only what the planting produces @measured
// 2026-11-28 by this selftest.
// Round 9 fixed the card's rail column at the leaf's width (`lg:grid-cols-[7rem_1fr]`, because §5's
// tabular/lining numerals widened the hour sentence and an `auto` column ate the copy lane), so the planting
// can no longer lean on the column growing: it replaces the wrapper's layout outright (inline flex-row beats
// the class grid) AND over-widths the leaf, the defect as MS47 shipped it, on either card variant.
CASES.push({ id: 'rail-beside-copy-shrink-0', expect: ['copy-squeeze'], run: () =>
  // Inline style, not a Tailwind class: Tailwind 4 only emits CSS for classes it saw in the source, so a
  // planted `w-[424px]` is a class with no rule behind it and the planting changes nothing - the same silent
  // planting in a different costume @measured 2026-11-28.
  plant('rail-beside-copy', (h) => h.replace(STACK_RE, 'class="rounded-card inset-shadow-rule" style="display:flex;flex-direction:row;gap:24px;align-items:start"')
    .replace(LEAF_RE, 'data-leaf data-event-rail style="width:424px;flex-shrink:0"'), PLANT_WIDTHS, NO_FOLDS) });

// 2. the same squeeze without the row: an inline width on the copy zone.
// Re-derived 2026-12-14: the unified card's copy zone is a `min-w-0 flex-1` flex item, and `flex: 1 1 0%`
// makes flex-basis win over `width` - a bare width:88px planted nothing the layout felt and the case went
// silent (`expected copy-squeeze, got nothing` @measured 2026-12-14 by the selftest run). The mutation now
// pins the basis too: `flex:0 0 88px` squeezes the hero's flex lane, and the same declaration is inert on the
// `/dates` row's grid `<dl>`, where `width:88px` still does the squeezing - one mutation, both surfaces.
CASES.push({ id: 'copy-zone-inline-narrow', expect: ['copy-squeeze'], run: () =>
  plant('copy-narrow', (h) => h.replace(COPY_RE, (tag) => tag.slice(0, -1) + ' style="width:88px;flex:0 0 88px">'), PLANT_WIDTHS, NO_FOLDS) });

// 3. a card inflated past its own width by adding lines (R2, independent of R1's text).
// Re-anchored 2026-12-14 inside the band: round 18 §5 moved the exits sentence below the `.rounded-card`, so a
// spacer before it grew the WRAPPER but not the measured CARD box - the case went silent (`expected
// card-taller-than-wide, got nothing` @measured 2026-12-14 by the selftest run). The padding is now planted in
// the band's copy zone, after the venue address: inside the measured box, below every answer handle.
CASES.push({ id: 'card-padded-tall', expect: ['card-taller-than-wide'], run: () =>
  plant('card-tall', (h) => h.replace(ADDRESS_RE, (tag) => `${tag}<div style="height:420px"></div>`), PLANT_WIDTHS, NO_FOLDS) });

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

// 4c. R4 on its own: the DETAIL grows while the answers stay above the fold. The exact shape of "somebody adds
// a paragraph and nobody notices the card left the screen". It must fire fold-overrun at both folds and stay
// silent on R3. Re-anchored 2026-12-14 inside the band's copy zone, after the venue address (the same move
// card-padded-tall re-derived): round 18 §5 moved the exits below the band, so a spacer before the exits line
// grew nothing the probe measures - `R4 fired at nothing, not at both folds` @measured 2026-12-14 by the
// selftest run. A spacer after the address grows the measured card (blockBottom IS the band's bottom while no
// stack is painted) without moving a single answer handle, and detailPlantPx sizes it off the block bottom.
CASES.push({ id: 'detail-grows-answers-stay', expect: ['fold-overrun', 'primary-control-past-bound'], run: () => {
  const px = detailPlantPx();
  const findings = plant('detail-grow', (h) => h.replace(ADDRESS_RE, (tag) => `${tag}<div style="height:${px}px"></div>`), WIDTHS, FOLDS);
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
// MS78 (S194, D589) moved the pointer into the card's ask row beside the shout, so the deck no longer sits
// below the control: at the fold viewports the ask row wraps and the deck lands under the primary, at 640 and
// 1240 beside it. Inflating it therefore grows the block without moving the control's top, which is why this
// planting expects R4 alone - R5's separation is planted by the 64px spacer above. The expectation carried
// `primary-control-past-bound` until the ask row moved inside the card, and this run is what proved it wrong
// @measured 2026-12-06 by this selftest.
// Re-derived 2026-12-09 under the round-9 masthead cut (S221/D621): the shipped block ends at y=885.6 @320 and
// y=845.6 @390 with a 48px stack line, so the typed 160px deck reached 997.6/957.6 - past the 985px bound at
// 320 only, and R4 went silent at 390 (this run is what proved it wrong, 1 of 54). The bound needs
// >187.4px @390 and >147.4px @320; 208px clears both - measured blockBottom 1045.6/1005.6 with the answers
// unmoved at 721.6/681.6, inside the 804px R3 bar @measured 2026-12-09 by a planted fixture probe (Linux native).
// Re-derived 2026-12-11, second re-derivation in nine days for the same reason: the pointer the deck lives in
// paints ONLY when the feed carries more than one upcoming date (the count is "dates beyond this one"), and the
// feed now holds exactly one (@measured 2026-12-11 the built `/` paints no [data-event-stack] at all), so the
// anchor was gone and the planting proved nothing - the D629 class, a planting betting on the calendar. The
// state is now SYNTHESIZED, the way the re-founded selftests do it: the planting adds the pointer anchor the
// ask row would paint on a fuller feed - same handle, same home (inside `data-ask`, beside the shout), same
// shape - and inflates it to 208px, the figure the 2026-12-09 re-derivation measured as clearing both folds'
// bounds. R4 must fire at BOTH folds while R3 stays silent, because the answers never moved.
CASES.push({ id: 'stack-deck-inflates-block', expect: ['fold-overrun'], run: () => {
  const findings = plant('deck-inflate', (h) => h.replace(
    ASK_RE, (tag) => tag + '<a href="/dates" data-cta="dates-page" data-control="secondary" data-event-stack style="height:208px">1 more date →</a>'), WIDTHS, FOLDS);
  if (findings.some((f) => f.rule === 'answer-zone-past-fold')) throw new Error('the deck planting moved the answers past the fold - R3 and R4 are not separable in this fixture');
  const fired = new Set(findings.filter((f) => f.rule === 'fold-overrun').map((f) => f.detail.match(/@(\d+)x(\d+):/)[1]));
  if (fired.size < FOLDS.length) throw new Error(`R4 fired at ${[...fired].join(', ') || 'nothing'}, not at both folds`);
  return findings;
} });

// 4e. R5 (MS66, S149, D542) planted in the real browser. MS78 (S194, D589) put the page's one shout INSIDE
// the card, which changes what this planting can prove: the control's top now sits below the block's answers
// and above the block's bottom, so any space added above it also lengthens the block - R4 must fire whenever
// R5 does, and a rule that fires whenever another fires would be that rule wearing a second name. What the
// planting still proves, and the only thing it can prove now, is that R5 measures the CONTROL rather than the
// card: the answers never move (R3 silent) while the control crosses its own bound. Where the 141px line
// itself sits is pinned from both sides by the pins below, without firefox (D471).
const ASK_RE = /<div data-ask[^>]*>/;
CASES.push({ id: 'primary-control-pushed-past-bound', expect: ['primary-control-past-bound'], run: () => {
  // The spacer goes ABOVE the ask row, not inside it. @measured 2026-12-06 by this selftest (Linux native,
  // Firefox): a spacer inserted INSIDE `data-ask` - a `flex flex-wrap items-center` row - is a 0-wide flex
  // item, so the row grows to 160px tall and `items-center` lifts the shout to its middle: the control's top
  // moves 64px, not 160, and R5 stays silent while R4 fires. A planting that cannot reach the bound is a
  // planting that tests nothing (D173), so the space is added as a block before the row instead.
  // Re-derived 2026-12-09 under the round-9 masthead cut (S221/D621, D621's correction): the lede lost its
  // second sentence and the shipped control tops moved to 777.6px @320x844 and 737.6px @390x844, so the old
  // 160px block reached 937.6/897.6 - inside the 985px bound at BOTH folds, R5 went silent, and this run is
  // what proved it wrong (2 of 54 cases). The bound needs >207.4px @320 and >247.4px @390; 288px clears both
  // with 80.6px and 40.6px of room @measured 2026-12-09 by `npm run check:card-size` (Linux native).
  // Re-derived 2026-12-14 - the EXPECTATION, not the spacer: round 18 §5 moved the ask row out of the band,
  // and the probe's blockBottom is the band's bottom (no stack is painted - the feed holds one date), so the
  // spacer above the ask row no longer grows the measured block and fold-overrun went silent (`expected
  // primary-control-past-bound, fold-overrun, got primary-control-past-bound` @measured 2026-12-14 by the
  // selftest run). The case's stated purpose is unchanged and still proved: R5 measures the CONTROL rather
  // than the card - the answers never move (R3 guard below) while the control crosses its own bound. The
  // block's side of that separation is planted by detail-grows-answers-stay, inside the band. The 288px still
  // fires R5 at both folds (control tops 887.6/851.4 + 288 = 1175.6/1139.4 vs the 985px bound @measured
  // 2026-12-14 by design/grill/dist-measure.mjs, Linux native).
  const findings = plant('control-push', (h) => h.replace(ASK_RE, (tag) => `<div style="height:288px"></div>${tag}`), [], FOLDS);
  if (findings.some((f) => f.rule === 'answer-zone-past-fold')) throw new Error('the control planting moved the answers - R5 is not separable from R3 in this fixture');
  return findings;
} });
// 4f. the bound's other side, measured in the real browser: 2px of extra space leaves the control inside the
// 141px budget and the page clean. Without this the planted failure could be "any movement at all goes red".
// Re-derived 2026-12-11: the old planting inserted a 2px div ABOVE the ask row, which in a `gap-4` flex column
// costs 18px (the div's height plus one more gap) - with the block ending at 982.1 after the fold-overrun
// fix's 8px cut, that reached 1000.1 and the "clean" expectation died (@measured 2026-12-11 by the browser
// set's selftest run). The 2px is now padding ON the ask row itself: no new flex child, no extra gap, and the
// whole block plus the control's top each move exactly 2px. The shipped figures it must stay clean against:
// block ends at y=982.1 @320x844 (2.9px under the 985 bound) and y=914 @390x844, control tops 918.1 and 850
// @measured 2026-12-11 by `node design/grill/dist-measure.mjs dist/client / design/grill/card-size-measure.js`
// (Linux native, Node 24.22.1, Firefox) - the 320 floor carries the case now, with 2.9px to spare.
CASES.push({ id: 'primary-control-inside-bound', expect: 'clean', run: () => {
  const findings = plant('control-under-bound', (h) => h.replace(ASK_RE, (tag) => tag.slice(0, -1) + ' style="padding-top:2px">'), [], FOLDS);
  return findings;
} });
// 5. the two controls that must stay silent.
// 6. MS56 (S134, D518): the rules now cover EVERY [data-event-card], so the detector needs plantings on a
// `/dates` row, not only on the hero. A gate widened to six cards and tested on one of them is a gate that
// passed the page it never measured (D507, D282).
CASES.push({ id: 'row-copy-zone-inline-narrow', expect: ['copy-squeeze'], run: () =>
  plant('row-copy-narrow', (h) => h.replace(COPY_RE, (tag) => tag.slice(0, -1) + ' style="width:88px;flex:0 0 88px">'), PLANT_WIDTHS, NO_FOLDS, '/dates') });
CASES.push({ id: 'row-card-padded-tall', expect: ['card-taller-than-wide'], run: () =>
  plant('row-card-tall', (h) => h.replace(EXITS_RE, (tag) => `<div style="height:420px"></div>${tag}`), PLANT_WIDTHS, NO_FOLDS, '/dates') });
// R1b: a row that drops its copy-zone handle. Nothing else on the page changes, the row still paints its
// sentences, and the gate goes red - the only way to prove R1 is measuring the row and not merely finding
// text on it.
CASES.push({ id: 'row-copy-zone-deleted', expect: ['copy-zone-missing'], run: () =>
  plant('row-copy-gone', (h) => h.replace(COPY_RE, '<div class="min-w-0 flex-1">'), PLANT_WIDTHS, NO_FOLDS, '/dates') });
// The handle itself: strip `data-event-card` off every row and the probe has nothing to measure, which is
// the state MS56 exists to make impossible.
CASES.push({ id: 'row-card-handle-stripped', expect: ['card-missing'], run: () =>
  plant('row-handle-gone', (h) => h.replace(/<li\b[^>]*data-surface="row"[^>]*>/g, (tag) => tag.replace(' data-event-card', '')), PLANT_WIDTHS, NO_FOLDS, '/dates') });
// The clean control for the widened gate: the shipped `/dates` artifact, three rows, 0 findings.
CASES.push({ id: 'control-shipped-dates-rows', expect: 'clean', run: () => run(DIST, ['/dates'], PLANT_WIDTHS, FOLDS).findings });

CASES.push({ id: 'control-stacked-short-copy', expect: 'clean', run: () =>
  // A hero card whose copy is deliberately short, so the gate has to say nothing: R1's 20-character bar and
  // R2's square-card bar both read a *short* card as fine, and this control is what proves the gate is not
  // simply firing on every card it can see.
  // The anchor is the venue-address handle, and the shortened text is derived from the address the artifact
  // actually paints. The literal this planting used rotted twice: the rhythm sentence left `/` when the
  // cadence moved to one surface (MS74, S164) and the printed address lost its ", Minnesota" @measured
  // 2026-12-04 by `npm run check:card-size:selftest` ("planting short-copy changed nothing - the anchor it
  // edits is gone from the built page"). A control anchored on words rots the day the words change.
  // Re-derived 2026-12-14 - the HALF, not the derivation: round 18 §5 put the address inside the copy zone,
  // where R1 measures every paragraph, and the street half ("8100 Minnetonka Boulevard", 25 chars) wraps to
  // 2 lines at 15 characters at the 320 floor - a real R1 defect, so the control planting one and expecting
  // clean went red (`expected clean, got copy-squeeze` @measured 2026-12-14 by the selftest run). The short
  // copy must stay LEGAL: the CITY half ("Saint Louis Park", 16 chars) is one line at every width the case
  // measures, so the gate still says nothing @measured 2026-12-14 by design/grill/dist-measure.mjs on the
  // planted fixture (Linux native, Firefox). Last segment when the address carries a comma, the whole thing
  // when it does not - the shape stays derived from the painted address.
  plant('short-copy', (h) => h.replace(ADDRESS_RE, (tag) => {
    const full = (tag.match(/data-venue-address="([^"]*)"/)[1] || '');
    const parts = full.split(',').map((s) => s.trim()).filter(Boolean);
    const short = parts.length > 1 ? parts[parts.length - 1] : full;
    return tag.replace(/data-venue-address="[^"]*">[^<]*<\/p>/, `data-venue-address="${short}">${short}</p>`);
  })) });
// Re-derived 2026-12-18 (Ruling 9, operator letter 2026-12-18): the cap left the markup for the shell's
// [data-surface="next-meeting"] rule, so the tag carries no `max-w-` token to remove — the planting threw
// "changed nothing" @measured 2026-12-18 by `npm run check:card-size:selftest` (1 of 54 wrong), the same
// anchor-rot class the 2026-12-14 note above names. The mutator now removes the token when a tag carries
// one and overrides the sheet rule (`max-inline-size:none` on the tag) when it does not: both end at an
// uncapped card — the shape this control measures — and the case survives either home for the cap (D265).
CASES.push({ id: 'control-wide-short-card', expect: 'clean', run: () =>
  plant('wide-short', (h) => h.replace(WRAPPER_RE, (m) => (/\bmax-w-[^"\s]+/.test(m)
    ? m.replace(/\bmax-w-[^"\s]+/, '')
    : m.replace(/>$/, ' style="max-inline-size:none">')))) });

// The thresholds, pinned from BOTH sides (D471, the pitfall register's "a selftest that stays green when a
// threshold constant is mutated"): the plantings above are all far below the bars, so nothing in them proves
// where the line actually is. These assertions run verdict() over a synthetic report - no firefox - and each
// pair straddles one constant: MIN_CPL, WIDE_CARD, FOLD_HEADROOM, OVERRUN_DIVISOR. MS56 (S134, D518) pins
// every one of them twice, once for the hero surface and once for a `/dates` row, because a rule that is
// pinned only against the homepage is pinned against one card out of six.
/** One `[data-event-card]` as MS56's probe reports it. `box` is the `.rounded-card` rect. */
const mkCard = (o = {}) => ({
  i: o.i ?? 0, surface: o.surface ?? 'next-meeting', date: o.date ?? null, box: o.box ?? null,
  copy: 'copy' in o ? o.copy : { w: 480, flex: '1 1 auto', shrink: '1', cardFlexDir: 'column' },
  rail: o.rail ?? { w: 112, chars: 12, text: '', neededIfNoWrap: 369 },
  paras: o.paras ?? [], pad: o.pad ?? '16px', gap: 0,
  leaf: o.leaf ?? null, head: o.head ?? null, venueName: o.venueName ?? null,
  venueAddress: o.venueAddress ?? null, exits: o.exits ?? null,
});
/** A whole probe report: the cards on the page, and the fold block (null when the page declares none). */
const mkReport = (cards, block = null, vh = 1400, vw = 640) => ({ vw, vh, cards, block, docHeight: 2400 });
/** The block R3/R4 measure: the hero card plus the stack under it. */
const mkBlock = (c, o = {}) => ({
  card: c.box, stack: o.stack ?? null,
  answerBottom: o.answerBottom ?? null, blockBottom: o.blockBottom ?? null, detailBottom: o.blockBottom ?? null,
  leaf: c.leaf, head: c.head, venueAddress: c.venueAddress, exits: c.exits,
  // Every pin that is not about R5 gets a control comfortably above the fold, so a pin written for R3 or R4
  // does not accidentally become a pin for R5 (D264: one memory of a fact, and one rule per assertion).
  primary: 'primary' in o ? o.primary : { top: 100, bottom: 148, w: 300, h: 48, text: 'Join the club' },
});
/** A primary control whose top sits `past` px below the fold line. */
const mkControl = (top) => ({ top, bottom: top + 48, w: 300, h: 48, text: 'Join the club' });
const PINS = [];
// Pin a card rule on BOTH surfaces: the hero wrapper and a `/dates` row.
for (const surface of ['next-meeting', 'row']) {
  const squeeze = (chars) => mkReport([mkCard({ surface, date: surface === 'row' ? '2026-12-05' : null, box: { w: 512, h: 208.7 }, paras: [{ lines: 2, maxChars: chars, minChars: 4, text: 'a line at the bar' }] })]);
  PINS.push([`R1 ${surface}: a line at exactly the bar`, squeeze(MIN_CPL), '/', 640, []]);
  PINS.push([`R1 ${surface}: one character under it`, squeeze(MIN_CPL - 1), '/', 640, ['copy-squeeze']]);
  PINS.push([`R2 ${surface}: a square card at the bar`, mkReport([mkCard({ surface, box: { w: WIDE_CARD, h: WIDE_CARD } })]), '/', 640, []]);
  PINS.push([`R2 ${surface}: one pixel taller than wide`, mkReport([mkCard({ surface, box: { w: WIDE_CARD, h: WIDE_CARD + 1 } })]), '/', 640, ['card-taller-than-wide']]);
  PINS.push([`R1b ${surface}: a card that declares its copy zone`, mkReport([mkCard({ surface, box: { w: 512, h: 208.7 } })]), '/', 640, []]);
  PINS.push([`R1b ${surface}: a card with no [data-event-copy]`, mkReport([mkCard({ surface, box: { w: 512, h: 208.7 }, copy: null })]), '/', 640, ['copy-zone-missing']]);
}
// Two cards on one page: the gate must name the one that broke and not silence the page as a whole.
PINS.push(['multi-card: a squeezed row beside a clean hero fires once on the row', mkReport([
  mkCard({ surface: 'next-meeting', box: { w: 512, h: 208.7 }, paras: [{ lines: 2, maxChars: 51, minChars: 20, text: 'the hero prose' }] }),
  mkCard({ surface: 'row', date: '2026-12-19', box: { w: 580, h: 386 }, copy: { w: 90 }, paras: [{ lines: 4, maxChars: 12, minChars: 5, text: 'the venue address' }] }),
]), '/dates', 640, ['copy-squeeze']]);
PINS.push(['multi-card: two rows, neither broken', mkReport([
  mkCard({ surface: 'row', date: '2026-12-05', box: { w: 580, h: 386 }, paras: [{ lines: 2, maxChars: 27, minChars: 12, text: 'the venue address' }] }),
  mkCard({ surface: 'row', date: '2026-12-19', box: { w: 580, h: 386 }, paras: [{ lines: 2, maxChars: 27, minChars: 12, text: 'the venue address' }] }),
]), '/dates', 640, []]);
// A page with no card, and a handle with no box behind it, are both findings - MS56's whole point is that a
// card the probe cannot find used to be indistinguishable from a card that measured fine.
PINS.push(['no [data-event-card] on the page at all', mkReport([]), '/dates', 640, ['card-missing']]);
PINS.push(['a [data-event-card] with no .rounded-card inside it', mkReport([mkCard({ surface: 'row', box: null })]), '/dates', 640, ['card-missing']]);
for (const fold of FOLDS) {
  const bar = fold.h - FOLD_HEADROOM;
  const ceiling = fold.h + Math.round(fold.h / OVERRUN_DIVISOR);
  const hero = mkCard({ box: { w: 300, h: 312.5 }, leaf: { bottom: 500 }, head: { bottom: bar }, venueAddress: { bottom: bar } });
  const heroPlus1 = mkCard({ box: { w: 300, h: 312.5 }, leaf: { bottom: 500 }, head: { bottom: bar }, venueAddress: { bottom: bar + 1 } });
  PINS.push([`R3 @${fold.w}: answers ending exactly on the headroom bar`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling }), fold.h, fold.w), '/', fold.w, []]);
  PINS.push([`R3 @${fold.w}: one pixel inside it`, mkReport([heroPlus1], mkBlock(heroPlus1, { answerBottom: bar + 1, blockBottom: ceiling }), fold.h, fold.w), '/', fold.w, ['answer-zone-past-fold']]);
  PINS.push([`R4 @${fold.w}: block ending exactly on the overrun ceiling`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling }), fold.h, fold.w), '/', fold.w, []]);
  PINS.push([`R4 @${fold.w}: one pixel past it`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling + 1 }), fold.h, fold.w), '/', fold.w, ['fold-overrun']]);
  // An undeclared answer zone is itself a finding: R3 measures handles, and a card that stops declaring them
  // silently disables the fold rule (D173).
  PINS.push([`R3 @${fold.w}: no answer zone declared`, mkReport([hero], mkBlock(hero, { answerBottom: null, blockBottom: 700 }), fold.h, fold.w), '/', fold.w, ['answer-zone-missing']]);
  // MS56: a page whose only cards are rows declares no fold block, so the fold rules must stay silent there.
  // Without this pin, widening the gate to rows would make every `/dates` measurement a fold failure, because
  // the third row of a list is legitimately below 844px.
  PINS.push([`R3/R4 @${fold.w}: a page of rows has no fold block to measure`, mkReport([mkCard({ surface: 'row', date: '2026-12-19', box: { w: 276, h: 312.5 } })], null, fold.h, fold.w), '/dates', fold.w, []]);
  PINS.push([`R3/R4 @${fold.w}: a row page still gets R2 - a 401px-tall row card fires`, mkReport([mkCard({ surface: 'row', date: '2026-12-19', box: { w: 400, h: 401 } })], null, fold.h, fold.w), '/dates', fold.w, ['card-taller-than-wide']]);
  // R5 pinned from both sides of the bound (D471). The shipped artifact sits 8.7px past at 320 and 25.1px ABOVE
  // the line at 390 @measured 2026-12-06 by `node design/grill/dist-measure.mjs dist/client /
  // design/grill/card-size-measure.js 320 844` (Linux native, Node 24.22.1, Firefox), so the pin pair below is the
  // only place the 141px line itself is tested.
  const controlBudget = Math.round(fold.h / OVERRUN_DIVISOR);
  PINS.push([`R5 @${fold.w}: control starting exactly on the bound`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling, primary: mkControl(fold.h + controlBudget) }), fold.h, fold.w), '/', fold.w, []]);
  PINS.push([`R5 @${fold.w}: one pixel past it`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling, primary: mkControl(fold.h + controlBudget + 1) }), fold.h, fold.w), '/', fold.w, ['primary-control-past-bound']]);
  PINS.push([`R5 @${fold.w}: an answer block that declares no primary control`, mkReport([hero], mkBlock(hero, { answerBottom: bar, blockBottom: ceiling, primary: null }), fold.h, fold.w), '/', fold.w, ['primary-control-missing']]);
}
// A fold row measured at the wrong height is not a fold row: the 1400px-tall pass over the same width must
// stay silent, or every page would fail the fold rules on its full-height measurement.
PINS.push(['R3/R4: the same width measured at 1400px height', mkReport([mkCard({ box: { w: 276, h: 312.5 }, leaf: { bottom: 500 } })], mkBlock(mkCard({ box: { w: 276, h: 312.5 }, leaf: { bottom: 500 } }), { answerBottom: 700, blockBottom: 1300 }), 1400, 320), '/', 320, []]);

/** Print each pin's verdict, return how many are wrong. `--pins-only` runs this alone, no firefox, so the
 * mutation test the pitfall register demands - change a constant, demand a named failure - costs milliseconds. */
function checkPins() {
  let bad = 0;
  for (const [name, report, route, w, expect] of PINS) {
    const fired = verdict(report, route, w).map((f) => f.rule).sort();
    const want = [...expect].sort();
    // The pin names WHICH rule must fire, not merely whether anything did: a pin that only asserts
    // "something fired" goes green when a rule is swapped for another one (D471).
    const ok = fired.join(',') === want.join(',');
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} pin ${name}: ${fired.length ? fired.join(', ') : 'silent'}, expected ${want.length ? want.join(', ') : 'silent'}`);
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
