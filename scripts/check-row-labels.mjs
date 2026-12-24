#!/usr/bin/env node
/**
 * check:row-labels — every date the site lists carries the format word the calendar says it is.
 *
 *   npm run check:row-labels                # the artifact as it ships
 *   npm run check:row-labels:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-row-labels.mjs --dist dist/client
 *
 * Why this gate replaced `check:row-groups` (MS53, S133, D517 → MS76, round 6 F2, S177, D573).
 * MS53 bucketed the `/dates` rows under a series heading and emptied each row's own heading, so the series
 * word was said once per group. The round-6 read found what that trade costs on a page with three rows:
 * the rows printed in group order rather than date order, a reader had to hold two headings to know which
 * date belonged to which format, and the third row read as "12:00 pm – 1:00 pm" with nothing naming it.
 * MS76 flattens the list: rows come out in the order the window produces them (ascending date), and each row
 * titles itself with the format word `publishedName()` gives that snapshot row.
 *
 * So the rule that remains is the one MS53 was really about - *the vocabulary* - and it now has to be
 * asserted on the row instead of on the heading. A label painted in markup is a claim nothing else checks:
 * delete it, type a series word the site does not own, or copy the label from the wrong row, and every other
 * gate stays green. This gate derives the expected label from `src/lib/event-groups.mjs` (the module that
 * already decides when two snapshot rows are one meeting, D318) rather than from the page it audits
 * (D238's rule: a gate that reads the page's own claim about itself proves nothing).
 *
 * Round 10 (S223/D627) moved the row's label element: the format word is a micro-caps `<p>` above the stamp
 * numeral, no longer an `<h2>` in the copy lane. The gate reads the `data-row-label` handle wherever the row
 * paints it (D173), so the rule is unchanged and the heading-only regex that could no longer fire on the
 * ruled shape is widened in the same round; its plantings are re-keyed to read the handle, not the tag.
 *
 * What it fails on, each named with the fix:
 *   FAIL group-heads-reappeared  a `[data-series-groups]`/`[data-series-group]`/`[data-series-heading]`/
 *                                `[data-series-count]` handle is painted again - MS76 removed the grouping, so
 *                                a heading coming back is the round-6 defect returning through a merge
 *   FAIL row-label-missing       a `[data-surface="row"]` whose card prints no `data-row-label` at all
 *   FAIL row-label-unmapped      a row label that is not in `publishedSeriesNames()` (D339: the site owns the
 *                                event vocabulary; an unmapped name must not reach a page)
 *   FAIL row-label-disagrees     a row label that is not `publishedName()` of the snapshot row carrying that
 *                                `data-date` - the row is labelled with another row's format word
 *   FAIL row-label-not-painted   the `data-row-label` attribute and the text of the heading that carries it
 *                                disagree (D173: a handle is part of the interface, so it must match what the
 *                                reader sees)
 *   FAIL hero-label-missing      the `[data-surface="next-meeting"]` card prints no heading: the hero names
 *                                its role ("Next meeting"), and a card with no heading is a card the reader
 *                                cannot tell what it is
 *   FAIL hero-label-is-series-word the hero card is headed with a series word: the hero names its role, and a
 *                                row's format word on the hero is one fact wearing two names (D309)
 *
 * Deliberately NOT enforced: how many rows a page prints (that is `check:schedule-window`'s, D238) or the
 * order they come in (that is `check:date-order`'s, MS76 G2). One rule, one home.
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
// The snapshot is read with readFileSync, not imported: `src/lib/events.mjs` imports `data/events.json`, and
// a plain `node` process cannot import JSON (MS42, D264). The window and vocabulary rules are the JSON-free
// modules precisely so a gate can re-derive what the page should paint from the code the page runs (D238).
import { scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';
import { publishedName, publishedSeriesNames } from '../src/lib/event-groups.mjs';
import { pageFile, servedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const DATA = resolve(argOne('--data', 'data/events.json'));
const SCRATCH = resolve('.design/tmp-row-labels-selftest');

/** The subtree of an element: everything up to its matching close tag, depth counted on that tag only - the
 *  same walk `check:cta-duplicates` uses for a `data-cta-block` (D467), generalised to the tag it starts on. */
const subtree = (html, startIdx, tag = 'div') => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(new RegExp(`<(\\/?)(?:${tag})\\b[^>]*>`, 'g'))) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index + m[0].length);
  }
  return html.slice(startIdx);
};

/** Every card the page paints that carries a date handle, with the label its heading carries. */
const paintedCards = (html) =>
  [...html.matchAll(/<(li|div)\b[^>]*data-surface="(row|next-meeting)"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g)]
    .map((m) => {
      const sub = subtree(html, m.index, m[1]);
      // The label and the words inside it, in one match: a handle that disagrees with the text the reader
      // sees is the defect, so both halves have to come off the same bytes (D173).
      // Round 10 (S223/D627): the row's label element is a micro-caps `<p>` above the stamp numeral, no
      // longer an `<h2>` in the copy lane. The gate reads the HANDLE the row paints, whichever element
      // carries it (D173) — a gate pinned to `<h\d` stops testing the day the element changes, the D268
      // trap. The backreference keeps the close tag the tag the label opened with; `anyHead` stays
      // heading-only on purpose: a handle-less `<p>` is a venue line or an address, not a lost heading.
      const head = /<(p|h\d)\b[^>]*data-row-label="([^"]*)"[^>]*>([\s\S]*?)<\/\1>/.exec(sub);
      const anyHead = /<h\d\b[^>]*>([\s\S]*?)<\/h\d>/.exec(sub);
      return {
        surface: m[2],
        date: m[3],
        tag: m[1],
        // group 1 is the element's tag (the widened regex captures it to backreference the close tag);
        // the handle is group 2 and the painted words group 3.
        label: head ? head[2] : null,
        headingText: head ? head[3].replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").trim() : null,
        headlessHeading: !head && anyHead ? anyHead[1].replace(/<[^>]+>/g, '').trim() : null,
        block: sub,
      };
    });

/** Pure verdict over one page's HTML plus the labels the resolver says this build's window carries. */
const verdict = (html, route, expected) => {
  const fails = [];
  const byDate = new Map(expected.map((e) => [e.date, e.label]));

  const groupHandles = [...html.matchAll(/\bdata-series-(groups|group|heading|count)\b/g)];
  if (groupHandles.length) {
    fails.push({
      rule: 'group-heads-reappeared',
      detail: `${route}: ${groupHandles.length} series-group handle(s) painted (${groupHandles[0][0]}) - MS76 flattened the list (S177); a series heading is back, so the rows are grouped again and the order they print is no longer the window's order`,
    });
  }

  for (const card of paintedCards(html)) {
    if (card.label === null) {
      const where = card.headlessHeading ? `prints a heading reading "${card.headlessHeading}" with no data-row-label handle` : 'prints no heading at all';
      if (card.surface === 'next-meeting') {
        fails.push({ rule: 'hero-label-missing', detail: `${route}: the next-meeting card for ${card.date} ${where} - the hero names its role ("Next meeting"), and a card with no heading is a card the reader cannot tell what it is (DESIGN.md "States")` });
      } else {
        fails.push({ rule: 'row-label-missing', detail: `${route}: the date row for ${card.date} ${where} - MS76 gave the row its own format word (S177) and the row is back to a bare date` });
      }
      continue;
    }
    if (card.surface === 'row' && !publishedSeriesNames().includes(card.label)) {
      fails.push({ rule: 'row-label-unmapped', detail: `${route}: label "${card.label}" is not in the site's series vocabulary (${publishedSeriesNames().join(', ')}); the resolver refuses such a name on a snapshot row (D339), so it must not head a card either` });
    }
    if (card.surface === 'next-meeting' && publishedSeriesNames().includes(card.label)) {
      fails.push({ rule: 'hero-label-is-series-word', detail: `${route}: the next-meeting card is headed "${card.label}" - the hero names its ROLE ("Next meeting"), not the row's format word; putting a series word on the hero is the same fact on two surfaces with two names (check:naming, D309)` });
    }
    if (card.surface === 'row') {
      const want = byDate.get(card.date);
      if (want && want !== card.label) {
        fails.push({ rule: 'row-label-disagrees', detail: `${route}: the row for ${card.date} is labelled "${card.label}" but publishedName() of that snapshot row says "${want}" - the label came from another row (src/lib/event-groups.mjs decides it, not the markup)` });
      }
      if (card.headingText !== card.label) {
        fails.push({ rule: 'row-label-not-painted', detail: `${route}: the row for ${card.date} declares data-row-label="${card.label}" and prints "${card.headingText || '(nothing)'}" - a handle that disagrees with the words the reader sees (D173)` });
      }
    }
  }

  return fails;
};

/** The label every row of this build's window carries, keyed by its date. */
const expectedLabels = () => {
  const rows = JSON.parse(readFileSync(DATA, 'utf8')).events ?? [];
  return scheduleWindow(rows, todayInZone()).shown.map((row) => ({
    date: String(row.start ?? '').slice(0, 10),
    label: publishedName(row),
  }));
};

const pageHtml = (dist, route) => {
  const f = pageFile(route, dist);
  return f ? readFileSync(f, 'utf8') : '';
};

if (!existsSync(DIST)) { console.error(`check:row-labels: no artifact at ${DIST} - run npm run build first`); process.exit(2); }

if (!SELFTEST) {
  const routes = servedRoutes(DIST).filter((r) => pageHtml(DIST, r).includes('data-surface="row"'));
  const expected = expectedLabels();
  // Zero state (round 21 §2, live from 2026-12-20): the window holds no date, so no page paints a row -
  // that is the designed empty state, not a missing schedule. A non-empty window with no rows is still
  // the stale-artifact defect the old message named.
  if (!routes.length && !expected.length) { console.log('ok - the window holds no date; no page paints a date row (zero state)'); process.exit(0); }
  if (!routes.length) { console.error('check:row-labels: no built page paints a date row - the schedule is missing or the artifact is stale'); process.exit(1); }
  const fails = routes.flatMap((r) => verdict(pageHtml(DIST, r), r, expected));
  console.log(`check:row-labels - ${routes.length} page(s) with date rows; ${expected.length} window row(s) labelled ${expected.map((e) => `${e.date} ${e.label}`).join(', ')} @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every date card carries the format word the resolver gives that row, and no series heading reappeared');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

/** Every planting edits a COPY of dist, never the artifact (design/README.md: a measurement step must not
 *  mutate what gets deployed). `fixtureArtifact` puts the server-rendered routes back at their conventional
 *  paths so a planting has a file to edit (ADR-0012, D512). */
// Hero plantings need a dated hero card; a zero-state shipped artifact paints none. Render a frozen dated
// snapshot once and plant the `/` cases against it (the /dates cases keep the shipped artifact).
const FROZEN_OUT = resolve('.design/rendered-row-labels-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) {
  console.error(`check:row-labels:selftest: could not render the frozen dated snapshot (exit ${frozenRender.status}): ${frozenRender.stderr || frozenRender.stdout}`);
  process.exit(1);
}
const FROZEN_HOME = readFileSync(join(FROZEN_OUT, 'index.html'), 'utf8');
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-surface="row"')) {
  console.error('check-row-labels:selftest: the frozen render paints no /dates rows - re-derive the frozen clock (D265).');
  process.exit(1);
}
// The /dates plantings judge against the frozen window, not the live one (zero state since 2026-12-20).
const FROZEN_EXPECTED = scheduleWindow(JSON.parse(readFileSync(DATA, 'utf8')).events ?? [], '2026-12-18').shown.map((row) => ({ date: String(row.start ?? '').slice(0, 10), label: publishedName(row) }));
if (!FROZEN_HOME.includes('data-surface="next-meeting"')) {
  console.error('check:row-labels:selftest: the frozen render paints no hero card - re-derive the frozen clock (D265).');
  process.exit(1);
}

function plant(name, mutator, route = '/dates') {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  if (route === '/') writeFileSync(join(dir, 'index.html'), FROZEN_HOME);
  if (route === '/dates') writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const file = pageFile(route, dir);
  if (!file) throw new Error(`no ${route} page in the fixture artifact - the resolver cannot plant on a route it cannot find`);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), route, route === '/' || route === '/dates' ? FROZEN_EXPECTED : expectedLabels()).map((f) => f.rule);
}

/** Find a row's label in the built page without hardcoding a date or the label's element (D265). Round 10
 *  (S223/D627) moved the row's label to a `<p>` above the stamp; the planting reads the handle, not the tag. */
const firstRowLabel = (h) => {
  const m = /<li\b[^>]*data-surface="row"[\s\S]*?<(?:p|h\d)\b[^>]*data-row-label="([^"]*)"/.exec(h);
  if (!m) throw new Error('planting needs a row with a data-row-label; the window prints none - re-derive this planting from the built page (D265)');
  return m[1];
};
// Round 34 (1D): the row label's element now carries a pictogram <svg> before the word, so plantings
// may not anchor on `data-row-label="X">X<` (D265). These helpers rewrite the FIRST labelled element's
// handle and/or trailing visible word, preserving any glyph markup in between.
const LABEL_ELEM = /(<(?:p|h\d)\b[^>]*data-row-label=")([^"]*)("[\s\S]*?>)((?:<[^>]+>)*)([^<]*)(<\/(?:p|h\d)>)/;
const rewriteFirstLabel = (h, { handle, visible } = {}) => {
  const m = LABEL_ELEM.exec(h);
  if (!m) throw new Error('planting found no labelled element to rewrite (D265)');
  return h.slice(0, m.index) + m[1] + (handle ?? m[2]) + m[3] + m[4] + (visible ?? m[5]) + m[6] + h.slice(m.index + m[0].length);
};

const CASES = [
  // The shipped artifact is the clean control: a green production run must be green here too (D265).
  ['control-shipped-artifact', null],
  // The second control: the home page paints the hero card, so the hero half of the rule needs its own clean
  // case - a gate whose only control is the page it does not audit is a gate that never looks (D265).
  ['control-hero-page', null, '/'],
  // 1. the row's own label deleted: MS53's emptied heading, back. The regex reads the element the row
  //    paints — `<p>` since round 10 (S223/D627), `<h\d` before it — and the first data-row-label on
  //    /dates is the row's, because the hero is not on this page.
  ['row-label-missing', (h) => h.replace(/<(p|h\d)\b[^>]*data-row-label="[^"]*"[^>]*>[\s\S]*?<\/\1>/, '')],
  // 2. a label the site does not own. The replacement is the handle-and-words pair as a string, so it is
  //    tag-agnostic (D265: a planting keyed to a literal the build stops printing passes forever).
  ['row-label-unmapped', (h) => rewriteFirstLabel(h, { handle: 'Book club', visible: 'Book club' })],
  // 3. the label taken from the wrong row: two rows of the same page swapped, every count still honest.
  ['row-label-disagrees', (h) => {
    let page = h;
    let labels = [...page.matchAll(/data-row-label="([^"]*)"/g)].map((m) => m[1]);
    if (labels.length < 2) {
      // A window with one upcoming date legitimately paints one labelled row, and one row cannot
      // disagree with itself. Synthesize the second labelled surface: clone the painted row, advance
      // its date (derived from the row's own `data-date` handle, never typed - D265, and the typed-date
      // trap the round-10 clock crossing paid for), and give it a different published vocabulary word
      // read off the resolver rather than typed.
      const rows = [...page.matchAll(/<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g)];
      if (!rows.length) throw new Error('planting row-label-disagrees found no row to clone (D265)');
      const first = rows[0][0];
      const dm = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(first);
      if (!dm) throw new Error('the painted row carries no data-date handle to derive a clone date from (D265)');
      const label = firstRowLabel(page);
      const other = publishedSeriesNames().find((n) => n !== label);
      if (!other) throw new Error('planting row-label-disagrees needs two vocabulary words to disagree with; this build owns one');
      const next = new Date(Date.parse(`${dm[1]}T12:00:00Z`) + 7 * 86400000).toISOString().slice(0, 10);
      const clone = rewriteFirstLabel(first.split(dm[1]).join(next), { handle: other, visible: other });
      page = page.replace(first, first + clone);
      labels = [...page.matchAll(/data-row-label="([^"]*)"/g)].map((m) => m[1]);
    }
    const a = labels[0], b = labels[1];
    if (a === b) throw new Error('planting row-label-disagrees found two identical labels - the window holds one format word, so swapping it proves nothing (D265)');
    return rewriteFirstLabel(page, { handle: b });
  }],
  // 4. the handle and the painted words disagree. The words become a DIFFERENT vocabulary word read off
  //    the resolver's list, not a literal: a planting keyed to "Study session"/"Social" passes forever the
  //    day the window's first row changes (D265).
  ['row-label-not-painted', (h) => {
    const label = firstRowLabel(h);
    const other = publishedSeriesNames().find((n) => n !== label);
    if (!other) throw new Error('planting row-label-not-painted needs two vocabulary words to disagree with; this build owns one');
    return rewriteFirstLabel(h, { visible: other });
  }],
  // 5. the grouping MS76 removed comes back: one series heading planted above the first row.
  //    Re-keyed to the HANDLE (S225/D636): the planting used to match the ul's class literal, and a class
  //    literal is not a contract — the row's markup moved the cap into the `.wide` contract's CSS rule and
  //    the literal went with it. The rule below reads `data-row-list`, the handle D173 says is part of the
  //    interface, so the planting moves with the markup instead of silently planting nothing.
  ['group-heads-reappeared', (h) => {
    const m = /<ul\b[^>]*data-row-list>/.exec(h);
    if (!m) throw new Error('planting group-heads-reappeared found no [data-row-list] to plant a heading into - the schedule markup changed (D265)');
    return h.replace(m[0], `<h2 class="text-label" data-series-heading="Social">Social</h2><div data-series-group="social" data-series-count="3">${m[0]}`);
  }],
  // 6. the hero card loses its heading. Both hero plantings edit `/`: the hero is the homepage's card, and
  //    `check:row-labels` audits it because the hero and the rows are one component (D515). Since round-18
  //    task-5's fix the heading is the band's kicker `<p>` carrying `data-row-label` (the handle moved out of
  //    EventCardTitle with the unification and back onto the element that paints the words, D173), so the
  //    plantings read any p/h\d that carries the handle - the verdict's own shape, not a pinned tag (D265).
  ['hero-label-missing', (h) => {
    const i = h.indexOf('<div data-surface="next-meeting"');
    if (i < 0) throw new Error('planting hero-label-missing found no [data-surface="next-meeting"] card');
    const sub = subtree(h, i, 'div');
    const head = /<(p|h\d)\b[^>]*data-row-label="[^"]*"[^>]*>[^<]*<\/\1>/.exec(sub);
    if (!head) throw new Error('planting hero-label-missing found no hero heading to remove (D265)');
    return h.replace(sub, sub.replace(head[0], ''));
  }, '/'],
  // 7. the hero card's heading taken from a row: a series word where the surface's role belongs.
  ['hero-label-is-series-word', (h) => {
    const i = h.indexOf('<div data-surface="next-meeting"');
    if (i < 0) throw new Error('planting hero-label-is-series-word found no [data-surface="next-meeting"] card');
    const sub = subtree(h, i, 'div');
    const head = /<(p|h\d)\b[^>]*data-row-label="([^"]*)"[^>]*>([^<]*)<\/\1>/.exec(sub);
    if (!head) throw new Error('planting hero-label-is-series-word found no hero heading (D265)');
    // The hero's role word is clock-dependent (MS77: a meeting day heads it "Today's meeting"), so the
    // planting reads it off the artifact instead of hard-coding "Next meeting" - a planting keyed to a
    // literal the shipped build stops printing would pass forever and prove nothing (D265).
    // Group 1 is the tag the heading opened with (the kicker is a `<p>` since round-18 task-5's fix), group 2
    // the role word the handle carries, group 3 the words the reader sees.
    const role = head[2];
    if (publishedSeriesNames().includes(role)) throw new Error('planting hero-label-is-series-word found a hero already headed with a series word ("' + role + '") - the shipped artifact is not clean, so this planting proves nothing (D265)');
    return h.replace(sub, sub.replace(head[0], head[0].replace(role, 'Social')));
  }, '/'],
];

const control = verdict(pageHtml(DIST, '/dates'), '/dates', expectedLabels());
if (control.length) {
  console.error(`check:row-labels:selftest: the shipped artifact is not clean (${control[0].rule}) - fix the page before planting defects in it (D265).`);
  process.exit(1);
}

let wrong = 0;
console.log(`check:row-labels selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, route] of CASES) {
  let got;
  try { got = plant(expected, mutator, route); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected.startsWith('control-')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);
