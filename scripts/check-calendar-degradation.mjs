#!/usr/bin/env node
/**
 * check:calendar-degradation — every clock a visitor can read the site at, run against the shipped artifact.
 *
 *   npm run check:calendar-degradation              # the sweep: render the artifact at 6 clocks, audit each
 *   npm run check:calendar-degradation:selftest     # plant each defect, require each to FAIL (D282)
 *   node scripts/check-calendar-degradation.mjs --only=all-past,beyond-window
 *
 * Why this gate exists, and what the other calendar gates cannot do.
 * The calendar rules in `src/lib/event-window.mjs` can put a page in five states: dates ahead inside the
 * window, dates ahead but past the 8-week horizon, a meeting on the day the visitor is reading, no date
 * ahead at all, and (on `/past`) nothing that has finished yet. Four gates each audit ONE of those states
 * on ONE surface: `check:empty-window` audits the empty window on `/` and `/dates` @ today's clock;
 * `check:schedule-window` audits the rows `/dates` prints; `check:dated-surfaces` audits which pages may
 * print a date; `check:ics` audits the feed. None of them renders the artifact at a clock where the state
 * holds, so a state can be *designed* in the component and still paint nothing in the artifact — the
 * exact gap the operator's merge condition names (2026-12-02: "calendar-related content degrades
 * gracefully ... demo that to me before we merge").
 *
 * This gate closes it by sweeping clocks, not states: it renders the shipped `dist/client` through
 * `scripts/render-snapshot.mjs --today <date>` at every clock the rules can produce from the snapshot
 * itself, then asks of each rendered page one question: **does the surface answer, or is it silent?**
 * A silent surface is a page that shows nothing where a calendar should be — indistinguishable from a
 * broken page (record 0010; DESIGN.md "States": missing content is a state, never a blank).
 *
 * Findings, each naming the fix:
 *   FAIL  surface-silent                 a dated surface paints no date AND no role="status" notice at this
 *                                        clock — give the state the notice grammar (status word, title, body).
 *   FAIL  notice-thin                    a notice exists but is missing its status line, its title or its
 *                                        body line; the notice grammar is three parts, not one.
 *   FAIL  notice-unannounced           the empty state is painted in a block that carries no `role="status"`,
 *                                        so the state is visible to the eye and invisible to assistive tech.
 *   FAIL  notice-claims-no-dates         the notice says no date exists while `scheduleWindow` holds dates
 *                                        past the horizon — a lie, not an empty state. The fix: name the
 *                                        window ("the next date is past the window this page shows"), which
 *                                        is what the `beyondWindow` branch already does.
 *   FAIL  notice-emptiness             the empty state's block says the calendar is empty ("nothing scheduled",
 *                                        "nothing listed", "no date is on the calendar"). MS69 (S156, D550): a
 *                                        surface with no date to print answers with the club's record. This is
 *                                        `check:empty-window`'s rule applied to all three surfaces at every
 *                                        clock the sweep reaches - `check:empty-window` only reads `/` and `/dates`,
 *                                        so `/past` was the surface where the same sentence could ship unruled.
 *   FAIL  notice-not-an-answer           the empty state's block carries fewer than two `data-answer-block`
 *                                        elements: a ring with a sentence in it is a notice, the blocks around it
 *                                        are the answer (MS69).
 *   FAIL  past-surface-prints-a-future   a `[data-surface="past-row"]` on `/past` carries a `data-date` that
 *                                        is not behind the clock — a meeting claimed as finished that has
 *                                        not happened. (`check:empty-window` owns the mirror image on the
 *                                        upcoming surfaces; this is the `/past` half it does not read.)
 *   FAIL  date-not-in-window              a dated surface prints a `data-date` that the window rules do not put
 *                                        there at that clock — the `/past` half of it is what D72 makes possible:
 *                                        cancelled rows stay in the snapshot so a subscriber's client can retire
 *                                        them, and `pastWindow` is the only thing keeping them off the page. The
 *                                        artifact-side check that it did is this rule, not a reading of the
 *                                        component.
 *   FAIL  painted-date-not-a-real-date a `data-date` the artifact prints that is not a calendar date - the shape
 *                                        of a date with no meaning (`2026-13-45`). `Date.UTC` rolls it over rather
 *                                        than rejecting it, so the page paints `Feb 14` and the feed publishes
 *                                        `20261345T180000` @measured 2026-12-02 by `npm run demo:calendar-states`
 *                                        (state `bad-date`) - a plausible invention a visitor cannot see
 *                                        (**D545**).
 *   FAIL  snapshot-row-date-unreadable  a row in the snapshot whose `start` is not a calendar date. The guard in
 *                                        `publishableRows` drops it from the page and the feed, and this rule is
 *                                        what makes a human fix the row instead of losing a meeting quietly.
 *
 * Deliberately NOT enforced here: the exits of the empty notice, their weight and their declared block
 * (`check:empty-window` owns those); the row set `/dates` prints (check:schedule-window); the feed's
 * runway and stamps (check:ics). One home per rule — this gate's question is only "did the surface answer".
 *
 * Cost @measured 2026-12-02 (Linux native, Node 24.22.1, no browser, rig load 5.98/16cpu): gate **1.17s wall /
 * 0.99s user**, selftest **1.15s wall**, six `render-snapshot` runs at **0.15s** each @measured 2026-12-02 by
 * `/usr/bin/time -f "%e s" node scripts/render-snapshot.mjs --today 2027-01-01 --out .design/tmp-render --quiet`.
 * Against the artifact `verify` already built.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import {
  HORIZON_WEEKS, addDays, dateOf, scheduleWindow, pastWindow, todayInZone, calendarDate, isOpen, isPast,
} from '../src/lib/event-window.mjs';
import { unreadableRows, publishableRows } from '../src/lib/event-groups.mjs';
import { manifestPageRoutes, pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  // Both `--only real` and `--only=real`. @measured 2026-12-02: with the space-only form, `--only=all-past`
  // read as "no filter", so the sweep ran every clock while the reader believed it had audited one.
  const eq = args.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DIST = resolve(argOne('--dist', 'dist/client'));
const OUT = resolve(argOne('--out', '.design/calendar-degradation'));
const ONLY = argOne('--only', null)?.split(',').map((s) => s.trim()).filter(Boolean);

/** The snapshot as the build saw it: the tracked file, then the gitignored overlays in filename order —
 *  the same read `check:empty-window` performs, so a review build over an overlay is audited against the
 *  data that build actually used. */
const readSnapshot = (trackedPath) => {
  let snap = JSON.parse(readFileSync(resolve(trackedPath), 'utf8'));
  const overlaid = [];
  if (existsSync(resolve('src/content.local'))) {
    for (const f of readdirSync(resolve('src/content.local')).filter((n) => /^events-.*\.json$/.test(n)).sort()) {
      snap = { ...snap, ...JSON.parse(readFileSync(resolve('src/content.local', f), 'utf8')) };
      overlaid.push(f);
    }
  }
  return { snap, overlaid };
};

/* ----------------------------------------------------------- the clocks the sweep runs at ---------------- */
/**
 * The clocks are DERIVED from the snapshot, never typed, so the sweep covers whatever the calendar holds
 * today. Each name says which state the rules produce at that clock.
 *   real          the clock the Worker actually has
 *   meeting-day   the day a meeting is happening (the row's own date - `isOpen` keeps it upcoming until
 *                 the day ends, so this is the state where "tonight" is the answer)
 *   last-open     the final held date that is still open
 *   day-after     the day after the last date in the snapshot: every held date is behind the clock
 *   beyond-window a clock so early that every date is more than HORIZON_WEEKS*7 days out
 *   young         a clock before any date has finished: `/past` has nothing to list
 */
const clockStates = (rows, tz) => {
  const real = todayInZone(tz);
  const dates = rows.map(dateOf).filter(Boolean).sort();
  const todayPlan = scheduleWindow(rows, real);
  const openDates = todayPlan.shown.map(dateOf).sort();
  const first = dates[0] ?? real;
  const last = dates.at(-1) ?? real;
  const lastOpen = dateOf(todayPlan.shown.at(-1));
  // Flat spreads, not a nested ternary: last-open rides inside meeting-day's spread in the original shape,
  // but lastOpen truthy implies shown non-empty implies openDates non-empty, so the two spreads paint the
  // same six states in the same order for every input (the selftest's clocks prove it).
  const states = [
    { name: 'real', today: real, why: 'the clock the Worker has' },
    // Zero state (live from 2026-12-20): when the live window holds no date, `real` paints no rows and the
    // row plantings have nothing to edit. A clock the day before the last held date still shows that row.
    ...(openDates.length || last === real ? [] : [{ name: 'dated', today: addDays(last, -1), why: 'the day before the last held date: one row still inside the window' }]),
    ...(openDates.length ? [{ name: 'meeting-day', today: openDates[0], why: 'the day a meeting is happening' }] : []),
    ...(lastOpen ? [{ name: 'last-open', today: lastOpen, why: 'the last date still inside the window' }] : []),
    { name: 'day-after', today: addDays(last, 1), why: 'every date the snapshot holds is behind the clock' },
    { name: 'beyond-window', today: addDays(first, -(HORIZON_WEEKS * 7 + 1)), why: 'every date is past the 8-week horizon' },
    { name: 'young', today: first, why: 'no held date has finished yet, so /past lists nothing' },
  ];
  return states;
};

/* ----------------------------------------------------------- reading what a page painted --------------- */
const HANDLE = { '/': 'data-surface="no-next-meeting"', '/dates': 'data-surface="no-next-meeting"', '/past': 'data-surface="calendar-answer"' };

/** What MS69 forbids, spelled out so a copy edit cannot reshape the idea into something the reader still
 *  cannot act on. @measured 2026-12-03 by `node scripts/check-calendar-degradation.mjs --selftest`: every
 *  phrase below is planted and each planting goes red.
 *
 *  Round-11 critique §1.2 (2026-12-10) supersedes D550's silence rule for the HERO's title: the ruled state
 *  line "No date is set yet." names the state on purpose, and the ruling REQUIRES it (W6, check:zero-state,
 *  is its detector). The regex does not match the ruled line; every other emptiness sentence in a state block
 *  is still the defect, and the selftest's planting reverts the ruled line to prove the rule still bites. */
const EMPTINESS = /nothing scheduled|nothing listed|nothing is listed|nothing on the calendar|no date is on the calendar|no date has finished|no finished date|the calendar is empty|no upcoming date|no dates are scheduled/i;

/** The notice block: from its handle (or, on /past, from the role="status" box) to its closing div. */
function noticeBlock(html, route) {
  const handle = HANDLE[route];
  let at = handle ? html.indexOf(handle) : -1;
  // The ring is the fallback. A surface that lost its wrapper handle still has a state to audit; reading
  // "nothing painted" there would let the gate report a clean page for a page that painted nothing
  // @measured 2026-12-03 by `node scripts/check-calendar-degradation.mjs --selftest` (the planting
  // 'the /past empty notice deleted' is the case that proves the fallback is not a free pass).
  if (at < 0) at = html.indexOf('<div role="status"');
  if (at < 0) return null;
  const start = html.lastIndexOf('<', at);
  let depth = 0;
  for (let i = start; i < html.length; i++) {
    if (html.startsWith('<div', i)) depth++;
    else if (html.startsWith('</div>', i)) {
      depth--;
      if (depth === 0) return html.slice(start, i + 6);
    }
  }
  return html.slice(start, start + 1500);
}

/** The status box inside a notice: status word, title, and the prose the state is answered with.
 *  MS73 (S163, D558) moved the body of the answer out of the ring and into the blocks beside it on `/dates`
 *  (the platform introductions, the venue record, the route to a person). A rule that read only the ring box
 *  would then call a state that answers well "thin" @measured 2026-12-03 by
 *  `node scripts/check-calendar-degradation.mjs`: at clock 2026-12-20 the `/dates` ring has a status word and a
 *  title and no paragraph of its own, and its five sibling blocks carry the sentences. `body` is therefore read
 *  across the whole notice, and `ringBody` is kept so the ring's own line is still visible to a reader of this
 *  function. The gate still fails a state with no prose anywhere, and `notice-not-an-answer` still fails a state
 *  with fewer than two answer blocks - the two rules together are the MS69 requirement, not one of them alone. */
const noticeParts = (block) => {
  if (!block) return null;
  const box = /role="status"[\s\S]*?(?=<\/div>)/.exec(block)?.[0] ?? block;
  const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const statusText = (box.match(/<p class="[^"]*text-label[^"]*"[^>]*>([\s\S]*?)<\/p>/) ?? [])[1] ?? '';
  const titleText = (box.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) ?? box.match(/<p class="[^"]*text-lede[^"]*"[^>]*>([\s\S]*?)<\/p>/) ?? [])[1] ?? '';
  const prose = (scope) => [...scope.matchAll(/<p class="[^"]*text-body[^"]*"[^>]*>([\s\S]*?)<\/p>/g)]
    .map((m) => clean(m[1]))
    .filter((t) => t.split(/\s+/).length >= 3);
  // The hero states its title as a `text-lede` paragraph and `/dates` as an `<h3>` (HeroSection.astro vs
  // Schedule.astro). Both are the notice grammar; a rule that only accepted a heading would call the hero's
  // empty state thin @measured 2026-12-02 by reading the two rendered notices.
  return {
    announced: /role="status"/.test(box),
    statusText: clean(statusText),
    titleText: clean(titleText),
    status: Boolean(clean(statusText)),
    title: Boolean(clean(titleText)),
    body: prose(block),
    ringBody: prose(box),
  };
};

/**
 * Every date a surface paints, with the element that carries it.
 * One tag scan rather than one regex per surface, because the three dated surfaces put `data-date` on
 * different elements (`<li>` for a row, a `<div>` for the hero card) and a rule written for one of them
 * reads "nothing painted" for the other - the same failure `check:thread-groups` hit when a topic row
 * gained a nested gloss and its `([^<]+)</li>` pattern found 0 rows (D539).
 */
/** Which surface a painted data-date handle sits on: the nav chip marks itself, an explicit data-surface
 *  wins, and an unmarked handle is read off the event card it sits in (flat branches, not nested ternaries). */
const surfaceOf = (m) => {
  if (m[1]) return 'nav-chip';
  const marked = m[0].match(/data-surface="([^"]*)"/);
  if (marked) return marked[1];
  return m[0].includes('data-event-card') ? 'event-card' : 'unmarked';
};

const paintedDates = (html) =>
  [...html.matchAll(/<[^>]*\bdata-(nav-)?date="(\d{4}-\d{2}-\d{2})"[^>]*>/g)].map((m) => ({
    date: m[2],
    surface: surfaceOf(m),
  }));

/**
 * Every painted `data-date` must be a date a calendar can place, and every snapshot row must have one. The
 * guard (`calendarDate`) is in the shipped code; this is the detector that proves it held - a fabricated date
 * looks like a date to every other gate in the set (**D545**).
 */
const snapshotFails = (rows) =>
  unreadableRows(rows).map((r) => `snapshot-row-date-unreadable: row ${r.uid ?? r.slug ?? 'no id'} carries start ${JSON.stringify(r.start ?? null)}, which is not a calendar date - publishableRows drops it, so the meeting is simply gone from the page and the feed; fix the row in the source`);

/**
 * The verdict for one route at one clock. Pure, so the selftest can plant each defect in a string.
 * @param {string} html  the page as the frozen render painted it
 * @param {object} plan  scheduleWindow or pastWindow's answer for this snapshot and clock
 * @param {string} today the clock the page was rendered with
 * @param {string} route the surface being audited
 */
export function verdict(html, plan, today, route) {
  const fails = [];
  const notice = noticeBlock(html, route);
  const parts = noticeParts(notice);
  const dates = paintedDates(html);
  const dated = dates.filter((d) => d.surface !== 'nav-chip' && (route !== '/past' ? d.surface !== 'past-row' : d.surface === 'past-row'));

  // 1. A date the page prints has to be a date. Checked before everything else, because a surface holding an
  //    invented date is not "answered" in any sense the rest of this function can judge.
  for (const d of dates) {
    if (!calendarDate(d.date)) {
      const rolled = new Date(Date.UTC(+d.date.slice(0, 4), +d.date.slice(5, 7) - 1, +d.date.slice(8, 10))).toISOString().slice(0, 10);
      fails.push(`painted-date-not-a-real-date: ${route} at clock ${today} prints data-date="${d.date}" - the shape of a date with no meaning. Date.UTC rolls it to ${rolled}, so the page shows a day the row never named and the feed publishes an RFC 5545 instant no client can place (D545)`);
    }
  }

  // 2. Did the surface answer at all?
  if (!dated.length && !notice) {
    fails.push(`surface-silent: ${route} at clock ${today} paints no dated surface and no role="status" notice - a visitor cannot tell "nothing scheduled" from "this page broke" (DESIGN.md "States", record 0010)`);
    return fails;
  }
  if (!dated.length && notice) {
    // Round 21 §2 (the operator's letter of 2026-12-17) re-speccifies the no-dates zero state on `/` and
    // `/dates`: when the snapshot holds NO date at all (`plan.total === 0`), the MS69 ring (status word +
    // title + 2+ answer blocks, S156/D550) is retired on those two surfaces and the ruled answer is the §2
    // block - on `/dates` the page H1 names the state and the block carries the §2 body plus §2's two
    // links; on `/` the block IS the ruled one line plus its link to the page of record. The beyond-window
    // state (`plan.total > 0`: dates exist, all past the horizon) keeps the ring and the MS69 rules below.
    const s2 = (route === '/' || route === '/dates') && (plan.total ?? 0) === 0;
    if (s2) {
      if (!parts?.announced) {
        fails.push(`notice-unannounced: ${route} at clock ${today} states an empty calendar in a block with no role="status", so assistive tech never announces the state the visitor is in (DESIGN.md "States")`);
      }
      const h1Text = route === '/dates'
        ? ((/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
        : '';
      if (route === '/dates') {
        if (!h1Text || !parts.body.length) {
          const missing = [!h1Text ? 'title (the ruled H1)' : null, !parts.body.length ? 'body line' : null].filter(Boolean);
          fails.push(`notice-thin: ${route} at clock ${today} is in the empty state but its notice is missing ${missing.join(', ')} (§2's grammar: the ruled H1 names the state, the §2 body is the answer's prose)`);
        }
        const blocks = [...notice.matchAll(/data-answer-block="([^"]*)"/g)].map((m) => m[1]);
        if (blocks.length < 2) {
          fails.push(`notice-not-an-answer: ${route} at clock ${today} paints ${blocks.length} answer block(s) (${blocks.join(', ') || 'none'}); §2's answer is the two links - Join the chat on Discord primary, Join the Meetup group secondary`);
        }
      } else {
        // `/`: the block is the ruled line itself - its prose is the title, and the answer is the way into
        // the next date (the link to /dates, the page of record, or the channel named inline).
        if (!parts.body.length) {
          fails.push(`notice-thin: ${route} at clock ${today} is in the empty state but its notice is missing the ruled line (§2: "Next meeting — to be announced." plus its link to /dates)`);
        }
        const answers = (notice.match(/data-answer-block="/g) ?? []).length + (/href="\/dates"/.test(notice) ? 1 : 0) + (/meetup/i.test(notice) ? 1 : 0);
        if (!answers) {
          fails.push(`notice-not-an-answer: ${route} at clock ${today} paints its ruled line without a way into the next date (§2: the link to /dates, the page of record that carries the channel)`);
        }
      }
      // 4b's emptiness rule still bites on the ruled surface: the §2 lines name the state on purpose and
      // EMPTINESS does not match them; any OTHER emptiness sentence in the state is still the defect.
      const plain = `${notice.replace(/<[^>]+>/g, ' ')} ${h1Text}`.replace(/\s+/g, ' ').trim();
      const empt = EMPTINESS.exec(plain);
      if (empt) {
        fails.push(`notice-emptiness: ${route} at clock ${today} says "${empt[0]}" in its calendar state - MS69 (S156, D550) rules that a surface with no date to print answers with the cadence, the venue, the threads and the two groups that announce a date, not with a statement that it has nothing`);
      }
    } else {
      // 3. The notice is the state, so it has to be a complete state.
      if (!parts || !parts.status || !parts.title || !parts.body.length) {
        const missing = [!parts ? 'no status box' : null, parts && !parts.status ? 'status word' : null, parts && !parts.title ? 'title' : null, parts && !parts.body.length ? 'body line' : null].filter(Boolean);
        fails.push(`notice-thin: ${route} at clock ${today} is in the empty state but its notice is missing ${missing.join(', ')} (the notice grammar is status word + title + body)`);
      }
      if (!parts?.announced) {
        fails.push(`notice-unannounced: ${route} at clock ${today} states an empty calendar in a block with no role="status", so assistive tech never announces the state the visitor is in (DESIGN.md "States")`);
      }
      // 4. The lie: the headline says there is no date, when the calendar holds dates further out. Only the
      //    status word and the title are read - the body of the beyond-window notice legitimately names the
      //    horizon, and a rule that read the whole block would flatter itself (D118's vacuous exemption).
      if ((plan.total ?? 0) > 0 && dated.length === 0) {
        const headline = `${parts?.statusText ?? ''} ${parts?.titleText ?? ''}`.toLowerCase();
        if (/no date|nothing scheduled|nothing listed|no finished date/.test(headline)) {
          fails.push(`notice-claims-no-dates: ${route} at clock ${today} headlines "${headline.trim()}" while the snapshot holds ${plan.total} date(s) outside this page's window (first ${plan.firstOpen?.date ?? plan.first?.date ?? 'unknown'}) - the state is "past the window", not "nothing scheduled"`);
        }
      }
      // 4b. MS69 (S156, D550): the state answers with the club's record instead of announcing its own emptiness,
      //     and the answer is the blocks, not the ring. Read the whole block, provenance line included.
      const plain = notice.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const empt = EMPTINESS.exec(plain);
      if (empt) {
        fails.push(`notice-emptiness: ${route} at clock ${today} says "${empt[0]}" in its calendar state - MS69 (S156, D550) rules that a surface with no date to print answers with the cadence, the venue, the threads and the two groups that announce a date, not with a statement that it has nothing`);
      }
      const blocks = [...notice.matchAll(/data-answer-block="([^"]*)"/g)].map((m) => m[1]);
      if (blocks.length < 2) {
        fails.push(`notice-not-an-answer: ${route} at clock ${today} paints ${blocks.length} answer block(s) (${blocks.join(', ') || 'none'}) around its ring; the ring is a notice, the blocks are the answer (MS69 requires 2 or more)`);
      }
    }
  }

  // 5. Dates must be on the correct side of the clock for the surface printing them.
  if (route === '/past') {
    for (const d of dates.filter((x) => x.surface === 'past-row')) {
      if (d.date >= today) {
        fails.push(`past-surface-prints-a-future: /past at clock ${today} lists ${d.date}, which has not happened yet`);
      }
    }
  }

  // 6. Every date a surface prints must be one the window rules put there at this clock. The rules are the
  //    single source (D264), so a page that prints a date they do not allow is a page whose template walked
  //    past the rule - the D72 case exactly: cancelled rows stay in the snapshot for the feed, and only
  //    `pastWindow` keeps them off `/past`.
  const allowed = new Set((plan.shown ?? []).map(dateOf).filter(Boolean));
  for (const d of dated) {
    if (!allowed.has(d.date)) {
      fails.push(`date-not-in-window: ${route} at clock ${today} prints data-date="${d.date}", which ${route === '/past' ? 'pastWindow' : 'scheduleWindow'} does not list at that clock (the rows the rules allow are ${[...allowed].join(', ') || 'none'}) - the template painted a row the window rule excluded (D72, D545)`);
    }
  }
  return fails;
}


/* ----------------------------------------------------------- the sweep (live mode) --------------------- */
const renderAt = (today, out) =>
  spawnSync('node', ['scripts/render-snapshot.mjs', '--today', today, '--out', out, '--quiet'], { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });

const pageAt = (dir, route) => {
  const bare = route === '/' ? 'index' : route.replace(/^\//, '');
  const f = join(dir, `${bare}.html`);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
};

/**
 * Which clock a surface is read at.
 *
 * `/` and `/dates` declare `prerender = false` (ADR-0012, D512), so a frozen clock changes what they paint.
 * A prerendered page is bytes written at build time: the visitor's clock does not move its window, only the
 * next deploy does. Auditing an emitted page against a clock it was never rendered at invents failures - so
 * each surface is audited at the clock that actually reaches it, and the report says which one that was.
 */
const buildStamp = (distDir) => {
  for (const route of ['/past', '/chat', '/join', '/404']) {
    // The file each route was WRITTEN to, resolved by the one helper that knows both emit shapes:
    // `/past` lands at `past/index.html`, `/404` flat at `404.html` (design/emitted-routes' pageFile).
    // Round 21 §1 made the footer key ride `datesPainted`, so the unconditional note on the flat `/404`
    // route is gone by design; a stamp reader that only looked at flat paths lost its crutch and read
    // null, auditing prerendered surfaces at simulated clocks they were never rendered at (the 16 spurious
    // /past findings, @measured 2026-12-18). pageFile falls back to the render snapshot only when the
    // snapshot was rendered from THIS artifact, so the stamp is always this build's.
    const f = pageFile(route, distDir);
    if (!f) continue;
    const m = readFileSync(f, 'utf8').match(/data-generated-on="([^"]*)"/);
    if (m) return m[1];
  }
  return null;
};

if (!selftest) {
  const { snap, overlaid } = readSnapshot(argOne('--data', 'data/events.json'));
  const rows = snap.events ?? [];
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const manifest = manifestPageRoutes(resolve('dist/server/entry.mjs'));
  if (!manifest.length) { console.error('check:calendar-degradation: no manifest routes - run npm run build first'); process.exit(1); }
  const build = buildStamp(DIST);
  const states = clockStates(rows, tz).filter((s) => !ONLY || ONLY.includes(s.name));
  const surfaces = manifest.map((m) => m.route).filter((r) => ['/', '/dates', '/past'].includes(r));
  // `fails` is declared before its first use. @measured 2026-12-02: `fails += rowFails.length` sat above the
  // `let fails = 0` line, so the gate threw `ReferenceError: Cannot access 'fails' before initialization` the
  // moment a snapshot really carried a bad row - exactly when it was supposed to report one. On clean data the
  // branch never runs, which is why no run and no selftest caught it.
  let fails = 0;
  // The snapshot half, once: a bad row is a fact about the data, not about a clock, and it is the one calendar
  // defect that never reaches a rendered page at all, because the guard drops it before any surface sees it.
  const rowFails = snapshotFails(rows);
  if (rowFails.length) { console.log(rowFails.map((f) => `FAIL  ${f}`).join('\n')); fails += rowFails.length; }

  const results = [];
  for (const st of states) {
    const out = join(OUT, st.name);
    const r = renderAt(st.today, out);
    if (r.status !== 0) { console.error(`FAIL  render failed at clock ${st.today} (${st.name}): ${r.stderr || r.stdout}`); fails++; continue; }
    const row = { clock: st.today, state: st.name, why: st.why, surfaces: {} };
    for (const route of surfaces) {
      const prerendered = (manifest.find((m) => m.route === route) ?? {}).prerender;
      const clock = prerendered ? (build ?? st.today) : st.today;
      const html = route === '/' && prerendered ? readFileSync(join(DIST, 'index.html'), 'utf8') : pageAt(out, route);
      if (!html) { console.error(`FAIL  no page for ${route} at clock ${st.today}`); fails++; continue; }
      const plan = route === '/past' ? pastWindow(rows, clock) : scheduleWindow(rows, clock);
      const f = verdict(html, plan, clock, route);
      const dates = paintedDates(html);
      // The same set rule 6 reads. @measured 2026-12-02: the count here included the nav chip, so a clean
      // `/dates` printed "4 row(s)" for 3 rows plus one chip - a number a reader could not reconcile with the
      // page, and the same class of defect as a gate reporting a row it never looked at.
      const dated = dates.filter((d) => d.surface !== 'nav-chip' && (route === '/past' ? d.surface === 'past-row' : d.surface !== 'past-row'));
      row.surfaces[route] = {
        rows: dated.length,
        dates: dated.map((d) => d.date).join(' '),
        notice: noticeBlock(html, route) ? 'painted' : 'none',
        navChip: (html.match(/data-nav-date="([^"]*)"/) ?? [])[1] ?? null,
        clock,
        static: clock !== st.today,
        fails: f,
      };
      fails += f.length;
    }
    const icsPath = join(DIST, 'events.ics');
    const ics = existsSync(icsPath) ? readFileSync(icsPath, 'utf8') : '';
    row.feed = { vevents: (ics.match(/BEGIN:VEVENT/g) ?? []).length, cancelled: (ics.match(/STATUS:CANCELLED/g) ?? []).length };
    results.push(row);
  }

  if (overlaid.length) console.log(`note  the artifact was built over an overlay: ${overlaid.join(', ')}`);
  for (const r of results) {
    console.log(`clock ${r.clock}  ${r.state.padEnd(14)} ${r.why}`);
    for (const [route, s] of Object.entries(r.surfaces)) {
      console.log(`   ${route.padEnd(7)} ${String(s.rows).padStart(2)} dated surface(s) [${s.dates}]  notice ${s.notice.padEnd(7)} nav chip ${s.navChip ?? '-'}` + (s.static ? `   (prerendered: its window is fixed at the build stamp ${s.clock})` : ''));
      for (const f of s.fails) console.log(`   FAIL  ${f}`);
    }
    console.log(`   feed  ${r.feed.vevents} VEVENT(s), ${r.feed.cancelled} carrying STATUS:CANCELLED (prerendered: no clock changes it)`);
  }
  console.log(`check:calendar-degradation: ${results.length} clock state(s) over ${surfaces.length} surface(s), ${fails} finding(s) - ${fails ? 'FAIL' : 'every calendar surface answered at every clock the rules can put it in'}`);
  if (args.includes('--json')) writeFileSync(join(OUT, 'report.json'), JSON.stringify({ generatedAt: new Date().toISOString(), clocks: results }, null, 1) + '\n');
  process.exit(fails ? 1 : 0);
}

/* ----------------------------------------------------------- the selftest (D282, D118) --------------- */
if (selftest) {
  const { snap } = readSnapshot('data/events.json');
  const rows = snap.events ?? [];
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const manifest = manifestPageRoutes(resolve('dist/server/entry.mjs'));
  const build = buildStamp(DIST);
  const states = clockStates(rows, tz);
  const pages = {};
  for (const st of states) {
    const out = join(OUT, st.name);
    const r = renderAt(st.today, out);
    if (r.status !== 0) { console.error(`check:calendar-degradation:selftest: render failed (${r.stderr || r.stdout})`); process.exit(1); }
    pages[st.name] = {};
    for (const route of ['/', '/dates', '/past']) {
      const prerendered = (manifest.find((m) => m.route === route) ?? {}).prerender;
      const clock = prerendered ? (build ?? st.today) : st.today;
      const html = pageAt(out, route);
      if (!html) { console.error(`check:calendar-degradation:selftest: no page for ${route} at clock ${st.today}`); process.exit(1); }
      const plan = route === '/past' ? pastWindow(rows, clock) : scheduleWindow(rows, clock);
      pages[st.name][route] = { html, clock, plan, fails: verdict(html, plan, clock, route) };
    }
  }

  const clean = states.every((s) => ['/', '/dates', '/past'].every((r) => pages[s.name][r].fails.length === 0));
  const empty = pages['day-after']['/'];
  const beyond = pages['beyond-window']['/dates'];
  const pastPage = pages['real']['/past'];

  /* Every date this selftest edits is read off the page it edits (D265). These plantings named the snapshot's
   * rows by hand; when the harvest moved the rows they matched nothing and the gate printed "produced NO
   * failure" - a detector reporting clean because it found nothing to touch @measured 2026-12-06 by
   * `npm run check:calendar-degradation:selftest`. */
  const datedHandles = (html, surface) => [...html.matchAll(new RegExp(`data-surface="${surface}"[^>]*data-date="(\\d{4}-\\d{2}-\\d{2})"`, 'g'))].map((m) => m[1]);
  const PAST_ROW_DATE = datedHandles(pastPage.html, 'past-row')[0] ?? '';
  const datedPage = pages['dated'] ?? pages['real'];
  const DATES_ROW_DATE = datedHandles(datedPage['/dates'].html, 'row').pop() ?? '';
  if (!PAST_ROW_DATE || !DATES_ROW_DATE) {
    console.error('check:calendar-degradation:selftest: no dated surface handle is in the fixture artifact - re-derive the planting from the markup rather than trusting a literal in this file (D265).');
    process.exit(1);
  }
  // A date the snapshot carries that the past window refuses to print: a CANCELLED row is the honest pick,
  // because it sits behind the clock and so the "future date" rule alone cannot catch it.
  const CANCELLED_DATE = (rows.filter((r) => String(r.status ?? '').toUpperCase() === 'CANCELLED')
    .map((r) => String(r.start ?? '').slice(0, 10))
    .find((d) => d && d !== PAST_ROW_DATE)) ?? '2026-11-11';

  // `/past` is prerendered, so the clock sweep can never put it in its empty state: the block MS69 paints there
  // only appears when the build's own past window is empty. The planting therefore takes the answer block the
  // shipped component paints (read off the real all-past `/dates` render), re-anchors it to the `/past` handle
  // and inserts it into the real `/past` page after its rows are removed @measured 2026-12-03 by
  // `node scripts/check-calendar-degradation.mjs --selftest`.
  const answerWrapper = noticeBlock(pages['day-after']['/dates'].html, '/dates');
  const pastEmptyHtml = pages['real']['/past'].html
    .replace(/<li data-surface="past-row"[\s\S]*?<\/li>/g, '')
    .replace('</main>', answerWrapper.replace('data-surface="no-next-meeting"', 'data-surface="calendar-answer"') + '</main>');
  const pastEmpty = () => ({ html: pastEmptyHtml, clock: pastPage.clock, plan: pastWindow(rows.filter((r) => String(r.status ?? '').toUpperCase() === 'CANCELLED'), pastPage.clock) });

  const cases = [
    { name: 'the empty-window notice deleted outright', route: '/', page: empty, mutate: (h) => h.replace(/<div[^>]*data-surface="no-next-meeting"[\s\S]*?<\/div>\s*<\/div>\s*<\/div>/, ''), expect: 'surface-silent' },
    // Round 21 §2 (the operator's letter of 2026-12-17): at the day-after clock `/` and `/dates` answer with
    // the §2 block, not the MS69 ring, so every planting that reached into the ring's markup is re-anchored
    // onto the ruled markup (D265 - a planting that matches nothing is a detector reporting clean).
    { name: 'the / zero line deleted - the state names nothing', route: '/', page: empty, mutate: (h) => h.replace(/<p class="text-body text-ink-2 font-body">\s*Next meeting[\s\S]*?<\/p>/, ''), expect: 'notice-thin' },
    { name: 'the /dates zero state keeps its links and deletes its body sentence', route: '/dates', page: pages['day-after']['/dates'], mutate: (h) => h.replace(/<p class="mt-2 text-body text-ink-2 font-body">In the meantime[\s\S]*?<\/p>/, ''), expect: 'notice-thin' },
    { name: 'the role="status" attribute dropped from the §2 block', route: '/', page: empty, mutate: (h) => h.replace('<div role="status" data-surface="no-next-meeting"', '<div data-surface="no-next-meeting"'), expect: 'notice-unannounced' },
    // The MS69 emptiness pair (S156, D550), re-anchored in round 21: the ruled lines ("No date is set yet." on
    // /dates, "Next meeting — to be announced." on /) name the state on purpose and EMPTINESS does not match
    // them; the planting reverts the ruled H1 to a shipped emptiness sentence to prove the rule still bites.
    { name: 'the empty-state title restored to a shipped emptiness sentence', route: '/dates', page: pages['day-after']['/dates'], mutate: (h) => h.replace('No date is set yet.', 'Nothing scheduled.'), expect: 'notice-emptiness' },
    { name: 'the /past empty state says the list is empty - the surface check:empty-window never reads', route: '/past', page: pastEmpty(), mutate: (h) => h.replace('In the meantime the chat is open', 'No finished date on our calendar, so nothing is listed.'), expect: 'notice-emptiness' },
    { name: 'the /past empty state answers with the notice only', route: '/past', page: pastEmpty(), mutate: (h) => h.replace(/data-answer-block="[^"]*"/g, 'data-block="x"'), expect: 'notice-not-an-answer' },
    { name: "the /dates zero answer's two links stop declaring themselves as answers", route: '/dates', page: pages['day-after']['/dates'], mutate: (h) => h.replace(/data-answer-block="(discord-server|meetup-group)"/g, 'data-block="$1"'), expect: 'notice-not-an-answer' },
    // MS73 moved the body prose out of the ring and into the blocks; round 21 §2 makes the zero body a slot,
    // and the same rule has to go red when the state keeps its links and says nothing: the §2 block standing,
    // not one of them saying anything.
    { name: 'the /dates zero state deletes every sentence in its block', route: '/dates', page: pages['day-after']['/dates'], mutate: (h) => h.replace(/<p class="mt-2 text-body text-ink-2 font-body">[\s\S]*?<\/p>/g, ''), expect: 'notice-thin' },
    { name: 'the hero title rewritten as "No date is on the calendar yet." while a date sits past the window', route: '/', page: pages['beyond-window']['/'], mutate: (h) => h.replace('The next date is past the window this page shows.', 'No date is on the calendar yet.'), expect: 'notice-claims-no-dates' },
    { name: 'the /dates title rewritten as "No date is on the calendar yet." while a date sits past the window', route: '/dates', page: beyond, mutate: (h) => h.replace('The next date is past the window this page shows.', 'No date is on the calendar yet.'), expect: 'notice-claims-no-dates' },
    { name: `a date that has not happened printed on /past (row dated ${PAST_ROW_DATE} re-dated 2027-06-01)`, route: '/past', page: pastPage, mutate: (h) => h.replace(`data-surface="past-row" data-date="${PAST_ROW_DATE}"`, 'data-surface="past-row" data-date="2027-06-01"'), expect: 'past-surface-prints-a-future' },
    { name: `a CANCELLED snapshot date printed on /past (${CANCELLED_DATE} - behind the clock, so the future rule alone cannot catch it)`, route: '/past', page: pastPage, mutate: (h) => h.replace(`data-surface="past-row" data-date="${PAST_ROW_DATE}"`, `data-surface="past-row" data-date="${CANCELLED_DATE}"`), expect: 'date-not-in-window' },
    { name: `a /dates row dated past the 8-week horizon (row dated ${DATES_ROW_DATE} re-dated 2027-06-01)`, route: '/dates', page: datedPage['/dates'], mutate: (h) => h.replace(`data-date="${DATES_ROW_DATE}"`, 'data-date="2027-06-01"'), expect: 'date-not-in-window' },
    // Re-anchored 2026-12-18 (Ruling 9): the notice's cap class left the markup for the shell's rule, so
    // the deletion keys on the handle, not the class list — the handle is the contract (D265).
    { name: 'the /past empty notice deleted (the state /past held on 2026-11-16)', route: '/past', page: { html: pages['real']['/past'].html.replace(/<li data-surface="past-row"[\s\S]*?<\/li>/g, ''), clock: pastPage.clock, plan: pastWindow(rows.filter((r) => String(r.status ?? '').toUpperCase() === 'CANCELLED'), pastPage.clock) }, mutate: (h) => h.replace(/<div[^>]*data-surface="calendar-answer"[^>]*>[\s\S]*?<\/div>\s*<\/div>/, ''), expect: 'surface-silent' },
    // The D545 pair: the shape of a date that is not a date, on the artifact and in the data.
    { name: `a /dates row printed with data-date="2026-13-45" (the row dated ${DATES_ROW_DATE})`, route: '/dates', page: datedPage['/dates'], mutate: (h) => h.replace(`data-date="${DATES_ROW_DATE}"`, 'data-date="2026-13-45"'), expect: 'painted-date-not-a-real-date' },
    // The nav chip's 2026-02-29 planting left with the chip (operator ruling 2026-12-14): it mutated a
    // `data-nav-date` the build no longer paints, so it would have mutated nothing (the D265 class). The
    // rule still has its planting above (the /dates row's month-13 date), and the guard assertions below
    // still prove calendarDate rejects Feb 29 in a non-leap year.
    { name: 'a snapshot row whose start is month 13', rows: [...rows, { uid: 'planted-bad-date', slug: 'planted', series: 'Social', start: '2026-13-45T18:00', end: '2026-13-45T19:00', timeConfirmed: true, status: 'CONFIRMED', sequence: 1 }], expect: 'snapshot-row-date-unreadable' },
    { name: 'a snapshot row with no start at all (the state that used to crash the build)', rows: [...rows, { uid: 'planted-no-date', slug: 'planted', series: 'Social', start: null, status: 'CONFIRMED', sequence: 2 }], expect: 'snapshot-row-date-unreadable' },
    { name: 'the shipped snapshot, read by the same rule', rows, expect: null },
  ];

  let bad = 0;
  if (clean) console.log('ok    clean control - every clock, every surface');
  else { bad++; console.log(`FAIL  clean control: the sweep found ${states.flatMap((s) => ['/', '/dates', '/past'].flatMap((r) => pages[s.name][r].fails)).length} finding(s) on the shipped artifact`); }
  for (const c of cases) {
    const fails = c.rows ? snapshotFails(c.rows) : verdict(c.mutate(c.page.html), c.page.plan, c.page.clock, c.route);
    if (c.expect === null) {
      if (fails.length) { bad++; console.log(`FAIL  control "${c.name}" produced ${fails.length} finding(s) - the rule fires on data that is fine`); }
      else console.log(`ok    control "${c.name}" -> clean`);
      continue;
    }
    if (!fails.length) { bad++; console.log(`FAIL  planting "${c.name}" produced NO failure - the gate cannot go red there`); }
    else if (!fails.some((f) => f.startsWith(c.expect))) { bad++; console.log(`FAIL  planting "${c.name}" failed for the wrong reason: ${fails[0]} (wanted ${c.expect})`); }
    else console.log(`ok    planting "${c.name}" -> ${fails.find((f) => f.startsWith(c.expect))}`);
  }

  // The guard itself, asserted rather than inferred: a date reaches the page only through these functions, so
  // proving them is what makes the artifact rule above a check rather than a hope.
  const guard = [
    ['2026-13-45', null], ['2026-02-29', null], ['2026-00-10', null], ['', null], [null, null],
    ['2026-12-05', '2026-12-05'], ['2024-02-29', '2024-02-29'], ['2026-12-05T18:00', '2026-12-05'],
  ];
  for (const [input, want] of guard) {
    const got = calendarDate(input);
    if (got !== want) { bad++; console.log(`FAIL  guard: calendarDate(${JSON.stringify(input)}) = ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`); }
  }
  const badRow = { uid: 'guard-check', series: 'Social', start: '2026-13-45T18:00', timeConfirmed: true, status: 'CONFIRMED' };
  if (isOpen(badRow, '2026-12-02') || isPast(badRow, '2026-12-02')) { bad++; console.log('FAIL  guard: an unreadable date is counted as both upcoming and finished'); }
  const pub = publishableRows([badRow, { uid: 'ok', series: 'Social', start: '2026-12-05T18:00', status: 'CONFIRMED' }]);
  if (pub.rows.length !== 1 || !pub.dropped.some((d) => d.uid === 'guard-check')) { bad++; console.log('FAIL  guard: publishableRows published the unreadable row or dropped it without logging why'); }
  console.log(`check:calendar-degradation selftest - ${cases.length} cases + ${guard.length} guard assertions + isOpen/publishableRows on the bad row, ${bad} wrong (${states.length} clocks: ${states.map((s) => s.today).join(', ')})`);
  process.exit(bad ? 1 : 0);
}
