#!/usr/bin/env node
/**
 * check:schedule-window — `/dates` prints exactly the dates the window rule says, and says what it left out.
 *  (The gate keeps its historical name, which is how every `check:schedule-window` citation in the plan, the
 *  decision index and the gate runner stays put; the route it reads moved to `/dates` under **D373).
 *
 *   npm run check:schedule-window                     # the built page against the tracked snapshot
 *   npm run check:schedule-window:selftest            # plant each defect, require each to FAIL (D118)
 *   node scripts/check-schedule-window.mjs --dist <dir> [--data <file>] [--today YYYY-MM-DD]
 *
 * Why this gate exists and not just a `slice`: `/schedule` used to print **every open row in the snapshot**, so
 * its length was a function of how many dates a host happened to create. Measured price of one art-bearing row:
 * **+197px of page** @measured 2026-11-06 by the overflow probe recorded in D224 — on the homepage that was a
 * one-off design question; on the schedule page it is a page that grows without bound.
 * `src/lib/event-window.mjs` now holds the two limits (`HORIZON_WEEKS`, `MAX_ROWS`), and a limit nobody checks is
 * a limit that quietly stops applying: the component could stop calling the helper, or the helper could be edited
 * into a no-op, and every other gate in this repo would stay green. This one reads `data-date` off the built page
 * and compares the sequence against the same helper — not against a copy of it, which is why the helper lives in a
 * module a plain `node` script can import (`src/lib/events.mjs` opens its JSON with an `import`, and plain node
 * refuses that without an import attribute).
 *
 * What it fails on, and why each is worth a gate:
 *   - **more rows than the window allows** — the defect the operator asked about (2026-11-06: "ensure the
 *     schedule page does not grow unbounded");
 *   - **a date printed outside the horizon** — the horizon is what makes the page's length *stable* week to week;
 *   - **a date not printed that should be** — the honest half. A page limit that silently swallows a date is how a
 *     visitor misses a meeting, and a gate that only counts rows would pass it;
 *   - **the omission left unsaid** — when rows are hidden the page must say so and point at `/events.ics`, which
 *     carries everything (D150: the page limit is a layout rule, not a fact about the club);
 *   - **a cancelled date painted on the page** — the feed publishes cancellations with a raised SEQUENCE; the page
 *     does not (D223);
 *   - **a reach of the file printed on the page that is not the reach the file has** (round-5 communication
 *     read B2, q18, D371; **D431** 2026-11-18 keeps the detector and drops the demand) — `/dates` offers
 *     `/events.ics`, so it used to have to say how far that file reaches, in the same generated sentence the
 *     file carries inside itself. Round-7 review deleted that sentence from the page: it read as a claim about
 *     the club's dates, and the range it named (Nov 7 → Dec 19) disagreed with the five rows under it (Nov 7 and
 *     Nov 11 are cancelled, and D223 keeps cancellations off the page). The reach still lives **inside the file** —
 *     every published `DESCRIPTION` carries the generated sentence, and `check:ics`'s `calendar-window` rule still
 *     fails a `VEVENT` that loses it. What this gate keeps is the half that is still a defect: a page that prints
 *     a window in that shape has to print the generated one, so a hand-written reach cannot come back while the
 *     gate is green.
 *
 * The snapshot is read the way `src/lib/events.mjs` reads it: the tracked file, with gitignored
 * `src/content.local/events-*.json` merged over it, so a review build made over an overlay is checked against the
 * data that build actually used rather than against the tracked file. When an overlay is present the run says so.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  HORIZON_WEEKS, MAX_ROWS, addDays, dateOf, scheduleWindow, startDate, todayInZone, feedWindow, heroStackCount,
} from '../src/lib/event-window.mjs';
import { publishableRows, seriesGroups } from '../src/lib/event-groups.mjs';
import { windowSentence } from '../src/lib/event-description.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};

const DIST_DIR = resolve(argOne('--dist', 'dist/client'));
import { pageFile } from '../design/emitted-routes.mjs';
// ADR-0012 (D512): `/dates` and `/` are server-rendered, so their page is the render snapshot, not a
// file the build emitted. pageFile() is the one resolver that knows both.
const PAGE = pageFile('/dates', DIST_DIR) ?? resolve(DIST_DIR, 'dates/index.html');
const HERO_PAGE = pageFile('/', DIST_DIR) ?? resolve(DIST_DIR, 'index.html');
const LOCAL_DIR = 'src/content.local';

/** The snapshot as the build saw it: the tracked file, then the gitignored overlays in filename order. */
const readSnapshot = (trackedPath) => {
  let snap = JSON.parse(readFileSync(resolve(trackedPath), 'utf8'));
  const overlaid = [];
  if (existsSync(resolve(LOCAL_DIR))) {
    for (const f of readdirSync(resolve(LOCAL_DIR)).filter((n) => /^events-.*\.json$/.test(n)).sort()) {
      snap = { ...snap, ...JSON.parse(readFileSync(resolve(LOCAL_DIR, f), 'utf8')) };
      overlaid.push(f);
    }
  }
  return { snap, overlaid };
};

/** Every `data-date` the built page printed, in document order. */
const printedDates = (html) => [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);

/**
 * Dates whose only rows are cancelled. Kept beside the plan rather than inside `scheduleWindow` because it is a
 * statement about the page's duty (do not paint it), not about which rows to show (D223).
 */
const cancelledOnlyDates = (rows, today) => {
  const all = Array.isArray(rows) ? rows : [];
  const open = new Set(
    all.filter((r) => dateOf(r) && String(r.status ?? '').toUpperCase() !== 'CANCELLED' && dateOf(r) >= today).map(dateOf),
  );
  return [...new Set(all.filter((r) => String(r.status ?? '').toUpperCase() === 'CANCELLED').map(startDate))]
    .filter((d) => d && d >= today && !open.has(d));
};

/** The plan plus the page's duty about cancellations, so `verdict` takes one argument. */
const planFor = (rows, today) => {
  const plan = scheduleWindow(rows, today);
  plan.cancelledOnly = cancelledOnlyDates(rows, today);
  // MS44 R3/R2: the hero prints ONE date, so "how many the hero is not printing" is the rest of the shown set
  // plus everything the window hides. Same function the component calls (src/lib/event-window.mjs), so the gate
  // and the page cannot disagree by construction.
  plan.stack = heroStackCount(rows, today);
  // D371: the reach of the **file**, not of the page (D238 keeps those apart). Derived from the rows the grouping
  // publishes, which is what the subscriber and the lede both have to agree with.
  plan.reach = feedWindow(publishableRows(Array.isArray(rows) ? rows : []).rows);
  // MS53 (S133): `/dates` prints the shown rows **grouped by series**, so the document order of the rows is no
  // longer the window's date order. The expected order is re-derived from `seriesGroups()` - the function the
  // component calls - rather than hardcoded here, because a gate that asserts the old flat order would be a
  // second source of truth about the grouping (D479: re-derive, never bypass).
  plan.groupOrder = seriesGroups(plan.shown).flatMap((g) => g.rows.map((m) => dateOf(m.row)));
  return plan;
};

/**
 * The reach sentence a built page prints, in `windowSentence`'s shape. Comments are stripped first, because
 * a source note quoting the sentence is not a page printing it (D116's trap, met here by the shape).
 */
const printedReachSentences = (html) => {
  const text = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return [...text.matchAll(/The club\u2019s dates run from [^.]+? through [^.]+?\./g)].map((m) => m[0]);
};

/**
 * The rules, as a list of failures against (html, plan). Pure, so the selftest can plant each defect in a string
 * and require a verdict without rebuilding the site eight times.
 */
const verdict = (html, plan, today) => {
  const fails = [];
  const printed = printedDates(html);
  const want = plan.shown.map(dateOf);

  if (printed.length > MAX_ROWS) {
    fails.push(`the page prints ${printed.length} rows; MAX_ROWS is ${MAX_ROWS}`);
  }
  for (const d of printed) {
    if (d < today) fails.push(`${d} is in the past: it is printed on a page of upcoming dates`);
    if (d > plan.horizonEnd) fails.push(`${d} is past the horizon ${plan.horizonEnd} (${HORIZON_WEEKS} weeks from ${today})`);
  }
  for (const d of want) {
    if (!printed.includes(d)) fails.push(`${d} is inside the window but the page does not print it`);
  }
  for (const d of printed) {
    if (!want.includes(d)) fails.push(`${d} is printed but the window rule does not list it`);
  }
  // The set is the window's set; the ORDER is the window grouped by series (MS53). A page that prints the right
  // dates in an order no resolver produces is still a page whose rows were placed by hand.
  if (printed.join(',') !== plan.groupOrder.join(',')) {
    fails.push(`the printed order (${printed.join(',')}) is not the window's order grouped by series (${plan.groupOrder.join(',')}) - the groups come from seriesGroups() in src/lib/event-groups.mjs, the function the page calls (S133, D479)`);
  }
  for (const d of plan.cancelledOnly) {
    if (printed.includes(d)) fails.push(`${d} is cancelled and has no open row, but the page prints it (D223)`);
  }
  const reach = windowSentence(plan.reach);
  // D371, kept by D431 as a detector rather than a demand: a page may now print **no** reach sentence (the
  // round-7 review deleted `/dates`'s, because the range it named contradicted the rows under it), but a page
  // that prints one in that shape may not print a window its own rows do not have. The generated sentence is
  // the only acceptable text, so a hand-written window in a lede still goes red.
  for (const s of printedReachSentences(html)) {
    if (s !== reach) {
      fails.push(`the page prints a reach sentence that is not the reach the file has: ${JSON.stringify(s)} against ${JSON.stringify(reach)} (D371's shape, D431's demand)`);
    }
  }
  if (plan.hiddenHorizon + plan.hiddenCap > 0) {
    if (!/events\.ics/.test(html)) fails.push('rows are hidden and the page offers no /events.ics path');
    if (plan.hiddenHorizon > 0 && !new RegExp(`lists the next ${HORIZON_WEEKS} weeks`).test(html)) {
      fails.push(`${plan.hiddenHorizon} dates sit past the horizon and the page never says so`);
    }
    if (plan.hiddenCap > 0 && !new RegExp(`at most ${MAX_ROWS} dates`).test(html)) {
      fails.push(`${plan.hiddenCap} dates sit inside the window unprinted and the page never says so`);
    }
  }
  return fails;
};

/**
 * The hero's stack line (MS44, S119). The card prints one date and says how many it is NOT printing; that number
 * is `heroStackCount()` and nothing else. A typed digit in markup, a count left behind when the schedule moves,
 * or an affordance painted when the window hides nothing are all findings, because a number on a page that no
 * module derives is a number that will rot.
 */
const heroVerdict = (heroHtml, plan) => {
  const fails = [];
  if (!existsSync(HERO_PAGE) && heroHtml === '') return fails; // no hero in this artifact: nothing to check
  const painted = [...heroHtml.matchAll(/data-event-stack[\s\S]{0,600}?(\d+) more (?:date|dates)/gi)].map((m) => Number(m[1]));
  if (plan.stack > 0 && painted.length === 0) {
    fails.push(`the window hides ${plan.stack} date(s) beyond the hero's one, and the hero card prints no stack line`);
  }
  if (plan.stack === 0 && painted.length > 0) {
    fails.push(`the hero prints a stack line of ${painted.join('/')} dates when the window hides none`);
  }
  for (const n of painted) {
    if (n !== plan.stack) fails.push(`the hero card says "${n} more"; heroStackCount() says ${plan.stack}`);
  }
  return fails;
};

// ------------------------------------------------------------------------ selftest (D118)
// Two kinds of case, because the gate has two halves. The first plants snapshots and asks the *rule* what it
// would show (fast, no build); the second plants *built pages* whose printed rows disagree with the snapshot and
// requires a named failure for each. A clean page is included so the gate is shown to pass as well as to fail.
if (selftest) {
  const TODAY = '2026-11-06';
  // Every fixture row carries a series name because `seriesGroups()` calls `publishedName()`, which **throws** on
  // a name the site does not own (D339). A fixture without one is not testing a smaller page; it is testing a
  // snapshot the build would refuse. `social` is the default so the pre-MS53 cases keep meaning the same thing.
  const SOCIAL = 'MPLS Math Club - Bimonthly Social';
  const STUDY = 'Common Denominator - Study Session';
  const row = (day, extra = {}) => ({ uid: `mmbc-${day}-${extra.seq ?? 0}`, start: `${day}T18:00:00`, status: 'CONFIRMED', series: SOCIAL, ...extra });
  const study = (day, extra = {}) => row(day, { series: STUDY, ...extra });
  const weekly = (first, n) => Array.from({ length: n }, (_, i) => addDays(first, i * 7));

  const ruleCases = [
    {
      name: 'a year of weekly dates: the page prints eight weeks of them, not fifty-two',
      rows: weekly('2026-11-09', 52).map((d) => row(d)),
      want: (p) => p.shown.length === MAX_ROWS && p.hiddenHorizon === 52 - MAX_ROWS,
      note: (p) => `shown=${p.shown.length} hiddenHorizon=${p.hiddenHorizon} horizonEnd=${p.horizonEnd}`,
    },
    {
      name: 'a host stacks twelve dates into one week: the cap holds, not the horizon',
      rows: Array.from({ length: 12 }, (_, i) => row('2026-11-09', { seq: i })),
      want: (p) => p.shown.length === MAX_ROWS && p.hiddenCap === 12 - MAX_ROWS,
      note: (p) => `shown=${p.shown.length} hiddenCap=${p.hiddenCap}`,
    },
    {
      name: 'the horizon is inclusive: 56 days from 2026-11-06 is 2027-01-01, and that date is in',
      rows: [row('2027-01-01'), row('2027-01-08')],
      want: (p) => p.horizonEnd === '2027-01-01' && p.shown.map(dateOf).join(',') === '2027-01-01' && p.hiddenHorizon === 1,
      note: (p) => `horizonEnd=${p.horizonEnd} shown=${p.shown.map(dateOf).join(',')} hiddenHorizon=${p.hiddenHorizon}`,
    },
    {
      name: 'nothing inside the window: the page still knows the next date, so it cannot say "none"',
      rows: [row('2027-03-02'), row('2027-03-16')],
      want: (p) => p.shown.length === 0 && p.hiddenHorizon === 2 && dateOf(p.firstOpen) === '2027-03-02',
      note: (p) => `shown=${p.shown.length} hiddenHorizon=${p.hiddenHorizon} firstOpen=${p.firstOpen ? dateOf(p.firstOpen) : 'none'}`,
    },
    {
      name: 'a cancelled row is dropped; a date sharing its day survives (D223)',
      rows: [row('2026-11-07', { status: 'CANCELLED' }), row('2026-11-07', { seq: 1 })],
      want: (p) => p.shown.map(dateOf).join(',') === '2026-11-07' && p.cancelledOnly.length === 0,
      note: (p) => `shown=${p.shown.map(dateOf).join(',')} cancelledOnly=${p.cancelledOnly.join(',')}`,
    },
    {
      name: 'a cancelled date with no open row is named as cancelled-only',
      rows: [row('2026-11-07', { status: 'CANCELLED' }), row('2026-11-11')],
      want: (p) => p.shown.map(dateOf).join(',') === '2026-11-11' && p.cancelledOnly.join(',') === '2026-11-07',
      note: (p) => `shown=${p.shown.map(dateOf).join(',')} cancelledOnly=${p.cancelledOnly.join(',')}`,
    },
    {
      name: 'yesterday is not upcoming, whatever the window says',
      rows: [row('2026-11-05'), row('2026-11-06')],
      want: (p) => p.shown.map(dateOf).join(',') === '2026-11-06',
      note: (p) => `shown=${p.shown.map(dateOf).join(',')}`,
    },
    {
      name: 'the horizon crosses DST (America/Chicago, Nov into Dec) without shifting a date',
      rows: [row('2026-11-08')],
      today: '2026-11-01',
      want: (p) => p.horizonEnd === '2026-12-27',
      note: (p) => `horizonEnd=${p.horizonEnd}`,
    },
    {
      name: 'an empty snapshot plans nothing and does not crash',
      rows: [],
      want: (p) => p.shown.length === 0 && p.total === 0 && p.firstOpen === null,
      note: (p) => `total=${p.total}`,
    },
    {
      // MS53 (S133): the page's order is the window **grouped by series**, so two rows of the same series sit
      // together even when the other series' date falls between them. The gate gets this from the resolver, not
      // from a list typed into this file (D479).
      name: 'two series interleaved in the file print grouped, in first-appearance order',
      rows: [row('2026-11-11'), study('2026-11-18'), row('2026-12-02')],
      want: (p) => p.shown.map(dateOf).join(',') === '2026-11-11,2026-11-18,2026-12-02'
        && p.groupOrder.join(',') === '2026-11-11,2026-12-02,2026-11-18',
      note: (p) => `shown=${p.shown.map(dateOf).join(',')} groupOrder=${p.groupOrder.join(',')}`,
    },
  ];

  // The sentence Schedule.astro writes when it hides rows, kept byte-faithful so a planting tests the rule and
  // not a paraphrase of it. `omit(hidden)` renders it for a given count.
  const said = (hiddenHorizon, hiddenCap) =>
    `This page lists the next ${HORIZON_WEEKS} weeks, and ${hiddenHorizon} more ${hiddenHorizon === 1 ? 'date is' : 'dates are'} booked past 2027-01-01. ` +
    (hiddenCap ? `It lists at most ${MAX_ROWS} dates, and ${hiddenCap} more are inside that window. ` : '') +
    '<a href="/events.ics">Add the club calendar</a>';
  // Every fixture page carries the reach sentence the plan generates, so the clean page stays clean and the one
  // planting whose sentence disagrees with its rows is the only case that can fail for the reach reason. `clause`
  // is a parameter rather than a constant because the point of the fixture is that sentence and rows agree or
  // disagree — a fixture that could not disagree would make the assertion undetectable.
  const clauseOf = (rows) => windowSentence(feedWindow(publishableRows(Array.isArray(rows) ? rows : []).rows));
  const pageOf = (printed, rows, extra = '', clause = clauseOf(rows)) =>
    `<main><p>${clause}</p><ul>${printed.map((d) => `<li data-surface="row" data-date="${d}">x</li>`).join('')}</ul>${extra}</main>`;

  const long = weekly('2026-11-09', 12).map((d) => row(d));            // 12 weekly dates: 8 in, 4 past
  const pageCases = [
    {
      name: 'clean page: every in-window date printed, the omission spoken',
      snap: long,
      html: () => pageOf(weekly('2026-11-09', 8), long, said(4, 0)),
      expect: [],
    },
    {
      name: 'one row too many printed',
      snap: long,
      html: () => pageOf(weekly('2026-11-09', 9), long, said(4, 0)),
      expect: ['MAX_ROWS'],
    },
    {
      name: 'a date the window lists is missing from the page',
      snap: [row('2026-11-11'), row('2026-11-18')],
      html: () => pageOf(['2026-11-11'], [row('2026-11-11'), row('2026-11-18')]),
      expect: ['does not print it'],
    },
    {
      name: 'a date past the horizon is printed',
      snap: [row('2027-04-03')],
      html: () => pageOf(['2027-04-03'], [row('2027-04-03')]),
      expect: ['past the horizon'],
    },
    {
      name: 'rows are printed out of order',
      snap: [row('2026-11-11'), row('2026-12-05')],
      html: () => pageOf(['2026-12-05', '2026-11-11'], [row('2026-11-11'), row('2026-12-05')]),
      expect: ['is not the window'],
    },
    {
      // MS53 (S133): the grouping is a rule, so the flat date order is now the defect. Same dates, same set,
      // hand-placed - exactly what a page returns if someone re-sorts the rows in the component.
      name: 'the series groups are flattened back into date order',
      snap: [row('2026-11-11'), study('2026-11-18'), row('2026-12-02')],
      html: () => pageOf(['2026-11-11', '2026-11-18', '2026-12-02'], [row('2026-11-11'), study('2026-11-18'), row('2026-12-02')]),
      expect: ['is not the window'],
    },
    {
      // The clean control for the same fixture: the order the resolver actually produces.
      name: 'clean page: rows grouped by series in the order the resolver gives',
      snap: [row('2026-11-11'), study('2026-11-18'), row('2026-12-02')],
      html: () => pageOf(['2026-11-11', '2026-12-02', '2026-11-18'], [row('2026-11-11'), study('2026-11-18'), row('2026-12-02')]),
      expect: [],
    },
    {
      name: 'a cancelled date is painted on the page',
      snap: [row('2026-11-07', { status: 'CANCELLED' })],
      html: () => pageOf(['2026-11-07'], [row('2026-11-07', { status: 'CANCELLED' })]),
      expect: ['cancelled'],
    },
    {
      name: 'rows are hidden and the page says nothing about it',
      snap: long,
      html: () => pageOf(weekly('2026-11-09', 8), long),
      expect: ['never says so'],
    },
    {
      name: 'the cap binds and the page does not mention the cap',
      snap: Array.from({ length: 12 }, (_, i) => row('2026-11-09', { seq: i })),
      html: () => pageOf(Array(8).fill('2026-11-09'), Array.from({ length: 12 }, (_, i) => row('2026-11-09', { seq: i })), `This page lists the next ${HORIZON_WEEKS} weeks, and 0 more dates are booked past 2027-01-01. <a href="/events.ics">Add the club calendar</a>`),
      expect: ['never says so'],
    },
    {
      // D371, kept by D431: the page prints a reach sentence, and the window it names is not the window the
      // rows it printed have — what a hand-written reach sentence in a lede looks like once the harvest moves
      // a date. Fixture: 12 weekly dates from 2026-11-09, eight printed — a file that reaches 2027-01-25, lede
      // claiming one that stops after five rows.
      name: 'the reach sentence the page prints is not the reach the file has',
      snap: long,
      html: () => pageOf(weekly('2026-11-09', 8), long, said(4, 0), windowSentence({ first: '2026-11-09', last: '2026-12-07', count: 5 })),
      expect: ['not the reach the file has'],
    },
    {
      // D431's other half, planted so the deletion is visible rather than assumed: the page that prints no
      // reach sentence at all stays green, because the reach now lives inside the file (`check:ics`'s
      // `calendar-window` rule owns that half).
      name: 'clean control: the page prints no reach sentence (D431 retired the demand)',
      snap: long,
      html: () => `<main><ul>${weekly('2026-11-09', 8).map((d) => `<li data-surface="row" data-date="${d}">x</li>`).join('')}</ul>${said(4, 0)}</main>`,
      expect: [],
    },
  ];

  // The hero half (MS44, S119): the card prints one date and a line saying how many it is not printing.
  // Every case below is the same fixture with a different number, so the only variable is the count.
  const heroOf = (n) => n > 0
    ? `<div data-event-card><div data-event-stack><a href="/dates">${n} more ${n === 1 ? 'date' : 'dates'} →</a></div></div>`
    : '<div data-event-card></div>';
  const heroCases = [
    { name: 'clean hero: the card prints the count the window hides', snap: long, html: () => heroOf(planFor(long, TODAY).stack), expect: [] },
    { name: 'a typed count left behind when the schedule moves', snap: long, html: () => heroOf(7), expect: ['heroStackCount() says'] },
    { name: 'the window hides dates and the card prints no stack line', snap: long, html: () => heroOf(0), expect: ['prints no stack line'] },
    { name: 'nothing is hidden and the card still shows a stack', snap: [row('2026-11-09')], html: () => heroOf(1), expect: ['hides none'] },
  ];

  let bad = 0;
  for (const c of ruleCases) {
    const plan = planFor(c.rows, c.today ?? TODAY);
    if (c.want(plan)) {
      console.log(`ok    ${c.name}`);
    } else {
      bad++;
      console.log(`FAIL  ${c.name}\n      got: ${c.note(plan)}`);
    }
  }
  for (const c of pageCases) {
    const today = TODAY;
    const plan = planFor(c.snap, today);
    const fails = verdict(c.html(), plan, today);
    if (c.expect.length === 0 && fails.length === 0) {
      console.log(`ok    ${c.name}`);
    } else if (c.expect.length === 0) {
      bad++;
      console.log(`FAIL  "${c.name}" is supposed to pass but failed: ${fails[0]}`);
    } else if (!fails.length) {
      bad++;
      console.log(`FAIL  planting "${c.name}" produced NO failure — the gate cannot go red there`);
    } else if (!fails.some((f) => c.expect.every((e) => f.includes(e)))) {
      bad++;
      console.log(`FAIL  planting "${c.name}" failed, but not for the named reason: ${fails[0]} (wanted "${c.expect.join(' + ')}")`);
    } else {
      console.log(`ok    planting "${c.name}" -> ${fails.find((f) => c.expect.every((e) => f.includes(e)))}`);
    }
  }
  for (const c of heroCases) {
    const plan = planFor(c.snap, TODAY);
    const fails = heroVerdict(c.html(), plan);
    if (c.expect.length === 0 && fails.length === 0) {
      console.log(`ok    ${c.name}`);
    } else if (c.expect.length === 0) {
      bad++;
      console.log(`FAIL  "${c.name}" is supposed to pass but failed: ${fails[0]}`);
    } else if (!fails.length) {
      bad++;
      console.log(`FAIL  planting "${c.name}" produced NO failure — the gate cannot go red there`);
    } else if (!fails.some((f) => c.expect.some((e) => f.includes(e)))) {
      bad++;
      console.log(`FAIL  planting "${c.name}" failed, but not for the named reason: ${fails[0]} (wanted "${c.expect.join(' + ')}")`);
    } else {
      console.log(`ok    planting "${c.name}" -> ${fails.find((f) => c.expect.some((e) => f.includes(e)))}`);
    }
  }
  console.log(`check:schedule-window selftest — ${ruleCases.length + pageCases.length + heroCases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------------ the live check
if (!existsSync(PAGE)) {
  console.error(`check:schedule-window: ${PAGE} missing — run npm run build first`);
  process.exit(1);
}

const trackedPath = argOne('--data', 'data/events.json');
const { snap, overlaid } = readSnapshot(trackedPath);
const today = argOne('--today', todayInZone(snap.calendar?.timezone ?? 'America/Chicago'));
const plan = planFor(snap.events ?? [], today);

const html = readFileSync(PAGE, 'utf8');
const fails = verdict(html, plan, today);
// The hero is the same rule read at the other end of the site: one date printed, the rest counted.
const heroFails = existsSync(HERO_PAGE) ? heroVerdict(readFileSync(HERO_PAGE, 'utf8'), plan) : [];
if (!existsSync(HERO_PAGE)) heroFails.push(`no hero page at ${HERO_PAGE} — the artifact is incomplete`);

if (overlaid.length) {
  console.log(`note  the built page was built over an overlay: ${overlaid.join(', ')} (gitignored, src/content.local/)`);
}
if (fails.length || heroFails.length) {
  for (const f of [...fails, ...heroFails]) console.log(`FAIL  ${f}`);
  console.log(`check:schedule-window: ${fails.length + heroFails.length} failure(s) — page prints ${printedDates(html).length} rows; the window lists ${plan.shown.length} of ${plan.total} open dates (${today} + ${HORIZON_WEEKS} weeks = ${plan.horizonEnd}, cap ${MAX_ROWS}); the hero card stacks ${plan.stack}`);
  process.exit(1);
}
console.log(
  `ok    /dates prints ${plan.shown.length} of ${plan.total} open dates ` +
  `(${today} + ${HORIZON_WEEKS} weeks = ${plan.horizonEnd}, cap ${MAX_ROWS}, ` +
  `hidden ${plan.hiddenHorizon} past the horizon / ${plan.hiddenCap} inside it) ` +
  `— hero card prints 1 and stacks ${plan.stack}`,
);
