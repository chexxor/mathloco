#!/usr/bin/env node
/**
 * check:date-order — the dates a page prints come out in the order the calendar rule produces them.
 *
 *   npm run check:date-order                # the artifact as it ships
 *   npm run check:date-order:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-date-order.mjs --dist dist/client
 *
 * Why this gate exists (MS76, round 6 F2, ruling S177, decision D573). `/dates` printed its rows in series
 * order because MS53 grouped them by series: @measured 2026-12-04 by `node scripts/render-snapshot.mjs` and a
 * read of `.design/rendered/dates.html`, the three rows came out 2026-12-05, 2026-12-19, 2026-12-09. A reader
 * scanning a schedule reads top to bottom; a list whose third entry is earlier than its second is a list
 * nobody can use. Grouping was the cause, so MS76 removed it and the rows print in the window's own order.
 *
 * The order is a rule, not a layout choice, and it lives in `scheduleWindow()` in `src/lib/event-window.mjs`.
 * This gate re-derives it from that function - the one the component calls - rather than asserting a sorted
 * list here (D238: a gate that re-implements a rule is the drift it exists to prevent). `check:schedule-window`
 * keeps the SET (which dates may appear, MAX_ROWS, the horizon, the reach sentence) and its order assertion was
 * removed in the same commit this gate landed, so the order has exactly one home.
 *
 * What it fails on, each named with the fix:
 *   FAIL rows-out-of-order         the printed data-date sequence is not ascending on a page of upcoming dates
 *   FAIL order-not-the-window      the printed sequence differs from scheduleWindow(...).shown's sequence,
 *                                  even though the set of dates is right (rows placed by hand)
 *   FAIL past-order-not-descending `/past` lists finished dates; newest first is the rule the page's own
 *                                  heading states, and an ascending past list buries the recent meeting at the
 *                                  bottom of a long page
 *   FAIL date-handle-unreadable    a printed data-date is not a real calendar date - `check:calendar-degradation`
 *                                  already refuses that shape, so this gate just reports where it found one
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';
import { pageFile, servedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const DATA = resolve(argOne('--data', 'data/events.json'));
const SCRATCH = resolve('.design/tmp-date-order-selftest');

/** Every `data-date` painted on a card of the given surface, in document order. A card, not any element:
 *  the nav chip carries a data-date too (check:dated-surfaces), and its position in the document says
 *  nothing about the order of the schedule. */
const printedOrder = (html, surface) =>
  [...html.matchAll(new RegExp(`<(?:li|div)\\b[^>]*data-surface="${surface}"[^>]*data-date="(\\d{4}-\\d{2}-\\d{2})"`, 'g'))].map((m) => m[1]);

/** Pure verdict over one page's HTML plus the window the build produced. */
const verdict = (html, route, plan) => {
  const fails = [];

  if (/data-surface="row"/.test(html)) {
    const printed = printedOrder(html, 'row');
    const want = plan.map((d) => d);
    if (printed.length !== want.length) {
      fails.push({ rule: 'order-not-the-window', detail: `${route}: ${printed.length} row(s) painted, the window lists ${want.length} - the count is check:schedule-window's rule, but a page with a different number of rows cannot be order-checked, so it fails here too` });
    }
    if (printed.join(',') !== want.join(',')) {
      fails.push({ rule: 'order-not-the-window', detail: `${route}: rows printed ${printed.join(', ')}; scheduleWindow(...).shown gives ${want.join(', ')} in that order (src/lib/event-window.mjs, the function the page calls, S177)` });
    }
    const sorted = [...printed].sort();
    if (printed.join(',') !== sorted.join(',')) {
      fails.push({ rule: 'rows-out-of-order', detail: `${route}: the dates on the page are not ascending (${printed.join(', ')}); a reader scanning a schedule top to bottom cannot tell which date is next (MS76 F2)` });
    }
    for (const d of printed) {
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(d)) {
        fails.push({ rule: 'date-handle-unreadable', detail: `${route}: a row carries data-date="${d}", which is not a calendar date (D545)` });
      }
    }
  }

  if (/data-surface="past-row"/.test(html)) {
    const printed = printedOrder(html, 'past-row');
    const sortedDesc = [...printed].sort((a, b) => b.localeCompare(a));
    if (printed.join(',') !== sortedDesc.join(',')) {
      fails.push({ rule: 'past-order-not-descending', detail: `${route}: finished dates printed ${printed.join(', ')} - /past states the most recent meeting first, so an ascending list puts the last meeting at the bottom (MS76 F2)` });
    }
  }

  return fails;
};

const windowOrder = () => {
  const rows = JSON.parse(readFileSync(DATA, 'utf8')).events ?? [];
  return scheduleWindow(rows, todayInZone()).shown.map((r) => String(r.start ?? '').slice(0, 10));
};

const htmlOf = (dist, route) => {
  const f = pageFile(route, dist);
  return f ? readFileSync(f, 'utf8') : '';
};

if (!existsSync(DIST)) { console.error(`check:date-order: no artifact at ${DIST} - run npm run build first`); process.exit(2); }

if (!SELFTEST) {
  const order = windowOrder();
  const routes = servedRoutes(DIST).filter((r) => /data-surface="(row|past-row)"/.test(htmlOf(DIST, r)));
  if (!routes.length) { console.error('check:date-order: no built page paints a date row - the schedule is missing or the artifact is stale'); process.exit(1); }
  const fails = routes.flatMap((r) => verdict(htmlOf(DIST, r), r, order));
  console.log(`check:date-order - ${routes.length} page(s) with dated surfaces; window order ${order.join(', ')} @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every dated surface prints its dates in the order the window rule produces');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

// /dates plantings need >=2 rows; the live window is empty in zero state (from 2026-12-20). Plant against
// a frozen dated render (2026-12-04: rows Dec 5, 9, 19) judged against that clock's window (D265).
const FROZEN_OUT = resolve('.design/rendered-date-order-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-04', '--at', '2026-12-04T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) { console.error(`check:date-order:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-surface="row"')) { console.error('check:date-order:selftest: frozen render paints no /dates rows - re-derive the frozen clock (D265).'); process.exit(1); }
const frozenWindowOrder = () => scheduleWindow(JSON.parse(readFileSync(DATA, 'utf8')).events ?? [], '2026-12-04').shown.map((r) => String(r.start ?? '').slice(0, 10));

function plant(name, mutator, route) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  if (route === '/dates') writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const file = pageFile(route, dir);
  if (!file) throw new Error(`no ${route} page in the fixture artifact (D265)`);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), route, route === '/dates' ? frozenWindowOrder() : windowOrder()).map((f) => f.rule);
}

/** Move one row to a different position in the list without changing the set of dates.
 * The indices are CLAMPED to the rows the build actually paints. The absolute pair (1,2) below was written
 * when the window held three rows; `scheduleWindow` prints two today, so `rows[2]` was undefined and the
 * planting threw rather than planting @measured 2026-12-06 by `npm run check:date-order:selftest`. Clamping
 * means the planting keeps meaning "swap two rows of the window" whatever the window holds, and a build with
 * one row still refuses loudly instead of planting nothing. */
const reorder = (h, route, surface, from, to) => {
  const rows = [...h.matchAll(new RegExp(`<li\\b[^>]*data-surface="${surface}"[\\s\\S]*?</li>`, 'g'))];
  if (rows.length < 2) throw new Error(`planting needs at least two ${surface} rows on ${route}; this build paints ${rows.length} (D265)`);
  from = Math.min(from, rows.length - 2);
  to = Math.min(to, rows.length - 1);
  if (from === to) throw new Error(`planting reorder has nothing to swap on ${route}: the clamp landed both indices at ${from} (D265)`);
  const moved = rows[from][0];
  let out = h.replace(moved, '');
  const target = rows[to][0];
  out = out.replace(target, (target === moved ? target : (from < to ? target + moved : moved + target)));
  if (out === h) throw new Error(`planting reorder changed nothing on ${route} (D265)`);
  return out;
};

/** A window with one upcoming date legitimately paints one row, and one row cannot be out of order with
 *  itself. When the build paints fewer than two rows, the order plantings synthesize a second: they clone
 *  the painted row and advance its date by a week - derived from the row's own `data-date` handle, never
 *  typed (D265, and the typed-date trap the round-10 clock crossing paid for). The clone is a fixture, not
 *  a claim about the calendar: the verdict compares the page against `scheduleWindow(...).shown`, so the
 *  count mismatch is part of what the planting proves, and the expected rule is required, not the only
 *  finding the mutated page may carry. */
const synthSecondRow = (h, surface = 'row') => {
  const rows = [...h.matchAll(new RegExp(`<li\\b[^>]*data-surface="${surface}"[\\s\\S]*?</li>`, 'g'))];
  if (rows.length >= 2 || !rows.length) return h;
  const first = rows[0][0];
  const dm = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(first);
  if (!dm) throw new Error('the painted row carries no data-date handle to derive a clone date from (D265)');
  const next = new Date(Date.parse(`${dm[1]}T12:00:00Z`) + 7 * 86400000).toISOString().slice(0, 10);
  return h.replace(first, first + first.split(dm[1]).join(next));
};

const CASES = [
  // The shipped artifact is the clean control, on both surfaces it has (D265).
  ['control-dates-page', null, '/dates'],
  ['control-past-page', null, '/past'],
  // 1. two rows of the window swapped: the set is right, the order is not.
  ['order-not-the-window', (h) => reorder(synthSecondRow(h), '/dates', 'row', 1, 2), '/dates'],
  // 2. the list reversed: ascending violated as well as the window's own order.
  ['rows-out-of-order', (h) => {
    const page = synthSecondRow(h);
    const rows = [...page.matchAll(/<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g)];
    if (rows.length < 2) throw new Error('planting rows-out-of-order needs two rows (D265)');
    const inner = rows.map((r) => r[0]).reverse().join('');
    const start = page.indexOf(rows[0][0]);
    const end = page.lastIndexOf(rows[rows.length - 1][0]) + rows[rows.length - 1][0].length;
    return page.slice(0, start) + inner + page.slice(end);
  }, '/dates'],
  // 3. /past listed oldest-first.
  ['past-order-not-descending', (h) => {
    const rows = [...h.matchAll(/<li\b[^>]*data-surface="past-row"[\s\S]*?<\/li>/g)];
    if (rows.length < 2) throw new Error('planting past-order-not-descending needs two past rows (D265)');
    const inner = rows.map((r) => r[0]).reverse().join('');
    const start = h.indexOf(rows[0][0]);
    const end = h.lastIndexOf(rows[rows.length - 1][0]) + rows[rows.length - 1][0].length;
    return h.slice(0, start) + inner + h.slice(end);
  }, '/past'],
  // 4. the derivation itself: the window's order must be ascending, or this gate asserts a rule the resolver
  //    does not actually produce (the same class as check:row-geometry's parser assertion).
  ['window-order-is-ascending', (h) => h.replace('<ul', '<ul data-order-planted="1"', 1), '/dates'],
];

let wrong = 0;
console.log(`check:date-order selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, route] of CASES) {
  let got;
  try { got = plant(expected, mutator, route); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected.startsWith('control-')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  if (expected === 'window-order-is-ascending') {
    const order = windowOrder();
    const ok = order.join(',') === [...order].sort().join(',');
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: scheduleWindow(...).shown is ${order.join(', ')} - ${ok ? 'ascending, so the order rule means what it says' : 'not ascending, which means the resolver itself disagrees with the page rule'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);
