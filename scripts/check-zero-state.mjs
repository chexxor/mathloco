#!/usr/bin/env node
/**
 * check:zero-state — W6 (round-11 critique §4): the day after the last date, every surface answers.
 *
 *   npm run check:zero-state              # the sweep: five frozen clocks over the shipped artifact
 *   npm run check:zero-state:selftest    # plant each defect, require each to FAIL (D282)
 *   node scripts/check-zero-state.mjs --only=t-1d,zero-upcoming
 *
 * Why this gate exists, and what the other calendar gates cannot do.
 * The round-11 critique names five surfaces that break on the same day — the day after the last scheduled
 * date — from one missing branch: the `/` hero ("Next meeting · Dec 19" in the past), the nav badge
 * (`Dates19` becoming a past date), the `/dates` H1 ("0 dates left this year"), `events.ics` (a closed
 * X-WR-CALDESC range — `check:feed-truth` owns that half), and `/chat` ("The live channel" with nothing
 * scheduled). §1 landed the five answers (commit f92ff4c); this gate is §4's W6, the detector that keeps
 * them honest at the clocks that reach them, and the critique calls it the T-9 gate: the last chance to
 * land the detector before the date it audits arrives.
 *
 * The other calendar gates each audit ONE state at ONE clock: `check:empty-window` the empty window at the
 * real clock, `check:calendar-degradation` the artifact at six derived clocks (but asking only "did the
 * surface answer", not what it claims), `check:schedule-window` the rows at the build clock. None of them
 * reads the ROUNDED claims a page makes at a frozen instant — a date labelled "Next" that is behind the
 * clock, a headline that counts dates the page does not print, a badge that survives the calendar it
 * advertises. Those are the claims this gate reads, at five instants derived from the snapshot around the
 * anchor date (the first upcoming row at the real clock, else the last dated row):
 *
 *   t-1d          the day before the anchor: the date is ahead; every "Next" claim must name it
 *   t-0h          the anchor's own start instant: the meeting is running; the claim must still stand
 *   t+1m          one minute in: still running (the row's settled end has not passed)
 *   t+1d          the day after the anchor: the window's first date is behind the clock
 *   zero-upcoming a clock past the 8-week horizon of the last dated row: the snapshot holds zero
 *                 upcoming events however far the calendar reached — the state the §1 answers were designed for
 *
 * The clock doctrine is `check:calendar-degradation`'s (ADR-0012, D512): `/` and `/dates` declare
 * `prerender = false`, so the frozen clock reaches them through `render-snapshot --today --at`; the
 * prerendered routes (`/chat`, `/join`, `/past`, `/404`) are bytes written at build time, so they are
 * audited at the clock that actually reaches them — their build stamp, read off `data-generated-on` —
 * and never at an instant they were never rendered at. `/chat`'s zero state is therefore a BUILD-TIME
 * state: the null branch this gate audits is the one the next build after the last date paints.
 *
 * Findings, each naming the fix:
 *   FAIL  past-next-label               a date carrying the `data-surface="next-meeting"` handle or the
 *                                        nav's `data-nav-date` is behind the frozen clock, or its meeting
 *                                        has ended at the frozen instant — a past date wearing "Next" is
 *                                        the exact lie the critique's first table row names (MS77's class,
 *                                        at a frozen clock).
 *   FAIL  next-label-on-zero-calendar  the words "Next meeting" (visible text) or a `next-meeting` surface
 *                                        are painted while the window holds no headline date — the critique
 *                                        §1.1: "Never render the last date as 'Next'".
 *   FAIL  headline-zero-numeral        a headline (h1/h2/h3) matches /0 dates? left/ or /zero dates? left/ —
 *                                        §1.3 composes the headline with 0-9 spelled out, so a numeral zero
 *                                        is the substitution defect coming back.
 *   FAIL  badge-present-at-zero        the nav badge (`data-nav-date` / `nav-badge`) is painted while the
 *                                        calendar holds no headline date — §1.4: "When null: no badge, no
 *                                        pill, label unchanged". The chip left the nav on 2026-12-14 (the
 *                                        operator's ruling: the day numeral read as a count of upcoming
 *                                        events), and this rule stays as regression protection — it fires
 *                                        only if a nav date returns. Its mirror, `badge-missing-with-next-
 *                                        date`, retired with the shape: the nav makes no date claim now, so
 *                                        "no badge" is the design, not a dropped claim; a chip re-added on a
 *                                        dated calendar is caught by check:nav-constant's text identity and
 *                                        check:dated-surfaces' chip rules.
 *   FAIL  headline-count-mismatch      the `/dates` masthead headline counts dates (word or numeral) that
 *                                        disagree with the number of `data-surface="row"` rows the page
 *                                        prints — §4 W6: "every count in a headline matches the number of
 *                                        rendered rows". A count above MAX_ROWS is only honest with the
 *                                        page's omission sentence, which this rule also reads.
 *   FAIL  zero-surface-silent          the calendar is at zero and the surface that owes the visitor an
 *                                        answer paints no state block: `/` and `/dates` owe their
 *                                        `data-surface="no-next-meeting"` wrapper, `/chat` and `/join` owe
 *                                        `MeetingPointer`'s one-line pointer to `/dates` (round 20, Sin 6).
 *                                        Silence is not
 *                                        a state (record 0010, DESIGN.md "States").
 *   FAIL  zero-answer-unposted         the calendar is at zero and the surface's answer never names where
 *                                        the next date will be posted — the service audit's P0-3 (2026-
 *                                        12-17): a state designed to answer "no date is set" still owes the
 *                                        reader the one fact that follows it — where the next date lands
 *                                        (S238/D676: Meetup announces; the round-11 copy already says "the
 *                                        next date is posted here, and on Meetup").
 *
 * Deliberately NOT enforced here: the feed's stamps and cancelled rows (`check:feed-truth`, W7), the exit
 * weights and platform pairs of the empty notice (`check:empty-window`), the notice grammar at every clock
 * (`check:calendar-degradation`), the nav chip's accessible name (`check:dated-surfaces`). One home per
 * rule; this gate's question is only the rounded claims at frozen instants.
 *
 * The zero-upcoming instant is derived past the horizon on purpose. `t+1d` is the day after the ANCHOR;
 * when a harvest adds dates beyond it, t+1d stops being zero, and a planting that bet on t+1d would
 * silently measure nothing (the D265 class). The horizon-past clock is zero by construction for any
 * snapshot, so the selftest's zero-state plantings ride it.
 *
 * Cost: five `render-snapshot` runs at two routes each plus four artifact reads, against the artifact
 * `verify` already built — the same shape as `check:calendar-degradation` (@measured 2026-12-02: each
 * render ~0.15s). No browser.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import {
  HORIZON_WEEKS, MAX_ROWS, addDays, dateOf, isOpen, scheduleWindow, headlineMeeting, timeRelation,
  todayInZone, zoneWall,
} from '../src/lib/event-window.mjs';
import { manifestPageRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const eq = args.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DIST = resolve(argOne('--dist', 'dist/client'));
const OUT = resolve(argOne('--out', '.design/zero-state'));
const ONLY = argOne('--only', null)?.split(',').map((s) => s.trim()).filter(Boolean);

/** The snapshot as the build saw it: the tracked file, then the gitignored overlays in filename order —
 *  the same read `check:empty-window` and `check:calendar-degradation` perform. */
const readSnapshot = (trackedPath) => {
  let snap;
  const overlaid = [];
  try {
    snap = JSON.parse(readFileSync(resolve(trackedPath), 'utf8'));
    if (existsSync(resolve('src/content.local'))) {
      for (const f of readdirSync(resolve('src/content.local')).filter((n) => /^events-.*\.json$/.test(n)).sort()) {
        snap = { ...snap, ...JSON.parse(readFileSync(resolve('src/content.local', f), 'utf8')) };
        overlaid.push(f);
      }
    }
  } catch (err) {
    // A gate that audits a snapshot which never parsed invents findings from a broken file; name the
    // file and stop, the way every other red state in this script does.
    console.error(`check:zero-state: ${trackedPath} (or a src/content.local overlay) is not readable JSON: ${err.message}`);
    process.exit(1);
  }
  return { snap, overlaid };
};

/* ------------------------------------------------------- instant arithmetic (wall clock, zone-safe) ----- */

/** `2026-12-19T12:00` + n minutes, as a wall-clock string. Date arithmetic through UTC on the pseudo-date,
 *  because the wall clock is the only shape the row's `start` and the frozen `--at` both speak (D188). */
const addMinutesWall = (wall, mins) => {
  const [d, t] = wall.split('T');
  const [h, m] = t.split(':').map(Number);
  const dt = new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10), h, m + mins));
  return `${dt.toISOString().slice(0, 10)}T${String(dt.getUTCHours()).padStart(2, '0')}:${String(dt.getUTCMinutes()).padStart(2, '0')}`;
};

/**
 * The UTC instant whose wall clock in `tz` IS `wall` (`YYYY-MM-DDTHH:MM`). Two passes converge everywhere
 * except a DST fold, where four passes are more than enough: each pass reads the wall clock the candidate
 * instant actually lands on in the zone and moves the candidate by the difference.
 */
const instantFor = (wall, tz) => {
  let utc = `${wall}:00Z`;
  for (let i = 0; i < 4; i++) {
    const w = zoneWall(new Date(utc), tz);
    const diff = Date.parse(wall) - Date.parse(w);
    if (diff === 0) return utc;
    utc = new Date(Date.parse(utc) - diff).toISOString().replace(/\.\d{3}Z$/, 'Z');
  }
  return utc;
};

/**
 * The five instants, derived from the snapshot and never typed (D265's lesson: a literal date is a
 * planting that measures nothing the day the harvest moves). The anchor is the first upcoming row at the
 * real clock — the date the site currently calls "next" — or, when the real clock already holds no
 * upcoming row, the last dated row: the instants straddle whichever date the snapshot's future rests on.
 */
export const deriveInstants = (rows, tz) => {
  const dated = (Array.isArray(rows) ? rows : [])
    .map((r) => ({ r, d: dateOf(r) }))
    .filter((x) => x.d)
    .sort((a, b) => a.d.localeCompare(b.d) || String(a.r.uid ?? '').localeCompare(String(b.r.uid ?? '')));
  if (!dated.length) return [];
  const real = todayInZone(tz);
  const open = dated.filter((x) => isOpen(x.r, real));
  const anchor = open[0] ?? dated.at(-1);
  const last = dated.at(-1);
  const hhmm = (anchor.r.timeConfirmed === true && String(anchor.r.start ?? '').slice(11, 16)) || '12:00';
  const mk = (name, today, wall, why) => ({ name, today, wall, at: instantFor(wall, tz), why });
  const anchorDate = anchor.d;
  return [
    mk('t-1d', addDays(anchorDate, -1), `${addDays(anchorDate, -1)}T${hhmm}`, 'the day before the anchor date: every "Next" claim must name it'),
    mk('t-0h', anchorDate, `${anchorDate}T${hhmm}`, 'the anchor\'s own start instant: the meeting is running'),
    mk('t+1m', addMinutesWall(`${anchorDate}T${hhmm}`, 1).slice(0, 10), addMinutesWall(`${anchorDate}T${hhmm}`, 1), 'one minute in: still running, the settled end has not passed'),
    mk('t+1d', addDays(anchorDate, 1), `${addDays(anchorDate, 1)}T${hhmm}`, 'the day after the anchor: its date is behind the clock'),
    mk('zero-upcoming', addDays(last.d, HORIZON_WEEKS * 7 + 1), `${addDays(last.d, HORIZON_WEEKS * 7 + 1)}T12:00`, 'past the horizon of the last dated row: the snapshot holds zero upcoming events'),
  ];
};

/* ------------------------------------------------------- reading what a page painted -------------------- */

/** Visible text, with comments, scripts and styles gone: a rule that read the raw bytes would trip on a
 *  server-side remark or a JSON-LD island, and a rule that read comments would police prose nobody sees. */
const visibleText = (html) => html
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<style[\s\S]*?<\/style>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/\s+/g, ' ')
  .trim();

const HEADINGS = (html) => [...html.matchAll(/<h[123][^>]*>([\s\S]*?)<\/h[123]>/g)]
  .map((m) => m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());

/** The zero surface's own bytes: the element carrying `data-surface="no-next-meeting"`, to its matching
 *  close. A rule that read the whole page would pass a silent answer whose footer happens to mention the
 *  channel; the answer is what the reader sees beside the state's name, so the rule reads the answer. */
const zeroRegion = (html) => {
  const open = html.match(/<([\w-]+)[^>]*data-surface="no-next-meeting"[^>]*>/);
  if (!open) return null;
  const tag = open[1];
  // No RegExp built from the tag name: a literal-pattern scan over indexOf keeps the pattern hardcoded
  // (the ReDoS audit rule's concern) and the boundary test keeps `<divider>` from reading as `<div>`.
  const openPat = `<${tag}`;
  const closePat = `</${tag}>`;
  let i = open.index + open[0].length;
  let depth = 1;
  for (;;) {
    const openAt = html.indexOf(openPat, i);
    const closeAt = html.indexOf(closePat, i);
    if (openAt === -1 && closeAt === -1) break;
    if (openAt !== -1 && (closeAt === -1 || openAt < closeAt)) {
      if (/[\s>]/.test(html[openAt + openPat.length] ?? '')) depth += 1;
      i = openAt + openPat.length;
      continue;
    }
    depth -= 1;
    i = closeAt + closePat.length;
    if (depth === 0) return html.slice(open.index, i);
  }
  return html.slice(open.index);
};

const NUMBER_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 };

/** The count a `/dates` masthead headline carries, or null when it carries none (any other heading states
 *  no count). Round 21 §1 composes the count as "One date on the calendar." (singular), "{Word} dates on
 *  the calendar." (2-9 spelled out), "{N} dates on the calendar." (numeral); the zero sentence counts
 *  zero. The old "date(s) left this year" form retired with the deck, and the parser follows the copy in
 *  the same commit (D413). */
const headlineCount = (heading) => {
  if (/^Nothing is scheduled\./.test(heading)) return { n: 0 };
  const word = /^(One|Two|Three|Four|Five|Six|Seven|Eight|Nine)\s+dates?\s+on the calendar\b/i.exec(heading);
  if (word) return { n: NUMBER_WORDS[word[1].toLowerCase()] };
  const numeral = /^(\d+)\s+dates?\s+on the calendar\b/.exec(heading);
  if (numeral) return { n: Number(numeral[1]) };
  return null;
};

/**
 * The verdict for one route at one clock. Pure, so the selftest can plant each defect in a string.
 * @param {string} html  the page as the frozen render (or the artifact) painted it
 * @param {string} route the surface being audited
 * @param {object} ctx   { today, now, rows, plan, headline, zero } for this clock
 */
export function verdict(html, route, ctx) {
  const fails = [];
  const { today, now, rows, zero } = ctx;
  const text = visibleText(html);

  // 1. Every date a surface labels "next" has to be ahead of the clock and not finished at it. The handles
  //    are the machine-readable ones: the hero card's `data-surface="next-meeting"` and the nav pill's
  //    `data-nav-date`. A date behind the clock, or a meeting whose settled end has passed, wearing either
  //    handle is the critique's first table row: "Next meeting · Dec 19" in the past.
  const nextDated = [
    ...[...html.matchAll(/data-surface="next-meeting"[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => ({ date: m[1], via: 'hero card' })),
    ...[...html.matchAll(/\bdata-nav-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => ({ date: m[1], via: 'nav badge' })),
  ];
  for (const { date, via } of nextDated) {
    if (date < today) {
      fails.push(`past-next-label: ${route} at clock ${today} labels ${date} as next (${via}) - the date is behind the clock. The surface owes the visitor the zero state, not the last date wearing "Next"`);
      continue;
    }
    const row = rows.find((r) => dateOf(r) === date);
    const rel = row ? timeRelation(row, now) : null;
    if (rel === 'past' || rel === 'ended') {
      fails.push(`past-next-label: ${route} at clock ${today} ${now} labels ${date} as next (${via}), but its meeting has already ${rel === 'ended' ? 'ended' : 'passed'} at this instant (MS77's rule, at a frozen clock - the headline surface owes the first date whose meeting has NOT finished)`);
    }
  }

  // 2. The zero state: no "Next" anywhere. The critique §1.1: "Never render the last date as 'Next'".
  //    The words are read as visible text and as the handles; a `next-meeting` surface or the phrase at a
  //    zero calendar is the past date back in costume.
  if (zero) {
    if (nextDated.some(({ via }) => via === 'hero card') || /data-surface="next-meeting"/.test(html)) {
      fails.push(`next-label-on-zero-calendar: ${route} at clock ${today} paints a next-meeting surface while the window holds no headline date - never render the last date as "Next" (round-11 §1.1)`);
    }
    // Round 21 §2 (the operator's letter of 2026-12-17) re-speccifies the zero answer on `/`: the meeting
    // card becomes one line - "Next meeting — to be announced.  See the dates" - which names the state and
    // carries NO date. The defect this rule existed for (round-11 §1.1) is the LAST DATE back in costume:
    // "Next meeting · Dec 19". So the visible-text read now requires a date beside the phrase; a dateless
    // "Next meeting — to be announced" is §2's answer, not the defect. The handles (above) are unchanged.
    const DATED_NEXT = /next meeting\s*(?:[·|–—-]\s*)?(?:\d{4}-\d{2}-\d{2}|\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\b)/i;
    if (DATED_NEXT.test(text)) {
      fails.push(`next-label-on-zero-calendar: ${route} at clock ${today} says "Next meeting" beside a date in its visible text while the calendar holds no date ahead - never render the last date as "Next" (round-11 §1.1). §2's dateless answer ("Next meeting — to be announced." on /) is the state answering, not this defect`);
    }
  }

  // 3. No numeral zero in a headline. Round 21 §1 composes the zero with the club's sentence
  //    ("Nothing is scheduled..."), so a "0 dates left" or "0 dates on the calendar" (or the spelled
  //    "Zero dates ...") is the substituted form returning - in either the retired "left this year" form
  //    or the deck's current "on the calendar" form.
  for (const h of HEADINGS(html)) {
    if (/\b(?:0|zero)\s+dates?\s+(?:left|on the calendar)\b/i.test(h)) {
      fails.push(`headline-zero-numeral: ${route} at clock ${today} headlines "${h}" - round 21 §1 composes the zero headline with the club's sentence, not a numeral. The zero state says what happens next`);
    }
  }

  // 4/5. The nav badge and the zero calendar, one direction. §1.4: "When null: no badge, no pill, label
  //    unchanged". The mirror direction (a calendar WITH a headline date and no badge) retired with the chip
  //    itself, operator ruling 2026-12-14: the nav makes no date claim now, so "no badge" is not a dropped
  //    claim - it is the design. This rule stays as regression protection: it fires only if a nav date
  //    returns while the calendar is empty.
  const badges = [...html.matchAll(/\bdata-nav-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
  if (zero && (badges.length || /class="[^"]*\bnav-badge\b/.test(html))) {
    fails.push(`badge-present-at-zero: ${route} at clock ${today} paints the nav badge (${badges.join(', ') || 'pill without a date handle'}) while the calendar holds no headline date - §1.4: no badge, no pill, label unchanged`);
  }

  // 6. The /dates masthead headline counts, and the rows it counts. §4 W6: "every count in a headline
  //    matches the number of rendered rows". The count reads the same composition §1.3 ruled: word for
  //    0-9 at the head, numeral above; "Nothing is scheduled." counts zero; the frame phrase ("dates
  //    exist but none this year") carries no count and is not read.
  if (route === '/dates') {
    const masthead = /<div[^>]*data-surface="masthead"[^>]*>([\s\S]*?)<\/div>\s*(?=<)/.exec(html);
    const heading = HEADINGS(html)[0] ?? '';
    const countMatch = headlineCount(heading);
    if (countMatch) {
      const rowCount = [...html.matchAll(/data-surface="row"/g)].length;
      const expected = countMatch.n > MAX_ROWS ? MAX_ROWS : countMatch.n;
      if (rowCount !== expected) {
        const omission = countMatch.n > rowCount && /booked past|events\.ics/i.test(text);
        fails.push(`headline-count-mismatch: ${route} at clock ${today} headlines ${countMatch.n} date(s) ("${heading}") but prints ${rowCount} row(s)${omission ? ' - the page names the omission, yet the count still disagrees with what it prints' : ''} (W6: every count in a headline matches the number of rendered rows)`);
      }
    }
    void masthead; // the masthead span is read through HEADINGS; the variable keeps the read explicit above
  }

  // 7. The zero state owes every surface an answer. `/` and `/dates` owe the `no-next-meeting` wrapper;
  //    `/chat` and `/join` owe `MeetingPointer`'s one-line pointer to `/dates` (round 20, Sin 6 — the
  //    dark `Meeting.astro` band left these two routes for a wayfinding line, so a `role="status"` null
  //    branch is no longer their shape; the pointer is their answer). Silence is not a state.
  if (zero) {
    if ((route === '/' || route === '/dates') && !/data-surface="no-next-meeting"/.test(html)) {
      fails.push(`zero-surface-silent: ${route} at clock ${today} holds a zero calendar and paints no data-surface="no-next-meeting" state - a visitor cannot tell "no date is set" from "this page broke" (record 0010)`);
    }
    if ((route === '/chat' || route === '/join') && !/<a\b[^>]*href="\/dates"[^>]*data-lane="measure"[^>]*>Next meeting/.test(html)) {
      fails.push(`zero-surface-silent: ${route} at clock ${today} holds a zero calendar and paints no MeetingPointer line to /dates - a visitor cannot tell "no date is set" from "this page broke" (record 0010)`);
    }
  }

  // 8. The zero answer names where the next date WILL be posted (the service audit's P0-3, 2026-12-17:
  //    "nobody has designed that page"). A state that says "no date is set" and never says where the next
  //    one lands leaves the reader with the audit's exact complaint. The announcement channel is named by
  //    S238/D676 - Meetup is where the club announces - and the round-11 copy already carries it; this
  //    rule holds the answer to that sentence, so a copy edit cannot quietly drop the one fact the zero
  //    state owes the visitor. The channel must be in the answer's OWN visible text: a footer mention is
  //    not the state answering.
  if (zero && (route === '/' || route === '/dates')) {
    const region = zeroRegion(html);
    const regionText = region === null ? '' : visibleText(region);
    // Round 21 §2 (the operator's letter of 2026-12-17): `/`'s zero answer is one line - "Next meeting —
    // to be announced.  See the dates" - which points at the page of record rather than naming the channel
    // inline. The rule's ask (the service audit's P0-3) is that the reader is led to where the next date
    // lands; on `/` that is the link to /dates, the page that carries the channel. So `/` satisfies the
    // rule by naming Meetup OR by linking to /dates; `/dates` IS the page of record and keeps the inline
    // requirement (§2's own lede/body name Meetup there).
    const namesMeetup = /meetup/i.test(regionText);
    const linksToDates = region !== null && /href="\/dates"/.test(region);
    const satisfies = route === '/' ? (namesMeetup || linksToDates) : namesMeetup;
    if (region !== null && !satisfies) {
      fails.push(`zero-answer-unposted: ${route} at clock ${today} answers the zero calendar without naming where the next date will be posted - the state owes the announcement channel (S238/D676: Meetup; on / the §2 line may instead link to /dates, the page of record that carries it)`);
    }
  }
  return fails;
}

/* ------------------------------------------------------- the sweep (live mode) -------------------------- */

const renderAt = (inst, out) =>
  spawnSync('node', ['scripts/render-snapshot.mjs', '--today', inst.today, '--at', inst.at, '--routes', '/,/dates', '--out', out, '--quiet'],
    { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });

const pageAt = (dir, route) => {
  for (const f of [join(dir, route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`),
    join(dir, route.replace(/^\//, ''), 'index.html')]) {
    if (existsSync(f)) return readFileSync(f, 'utf8');
  }
  return null;
};

/** The clock a prerendered route actually answers at: its build stamp, off `data-generated-on` (D173's
 *  handle). A frozen sweep clock never reaches these bytes (ADR-0012), so auditing them at an instant
 *  they were not rendered at invents failures - `check:calendar-degradation`'s doctrine, same rule. */
const buildStamp = (distDir) => {
  for (const route of ['/past', '/chat', '/join', '/404']) {
    const html = pageAt(distDir, route);
    const m = html?.match(/data-generated-on="(\d{4}-\d{2}-\d{2})"/);
    if (m) return m[1];
  }
  return null;
};

const ctxFor = (rows, inst) => {
  const plan = scheduleWindow(rows, inst.today);
  const headline = headlineMeeting(rows, inst.today, inst.wall);
  return { ...inst, rows, plan, headline, zero: !headline };
};

if (!selftest) {
  const { snap, overlaid } = readSnapshot(argOne('--data', 'data/events.json'));
  const rows = snap.events ?? [];
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const manifest = manifestPageRoutes(resolve('dist/server/entry.mjs'));
  if (!manifest.length) { console.error('check:zero-state: no manifest routes - run npm run build first'); process.exit(1); }
  const instants = deriveInstants(rows, tz).filter((s) => !ONLY || ONLY.includes(s.name));
  if (!instants.length) {
    console.log('check:zero-state: the snapshot holds no dated row - there is no instant to freeze around; nothing to audit');
    process.exit(0);
  }
  const build = buildStamp(DIST);
  const prerendered = manifest.filter((m) => m.prerender).map((m) => m.route);
  let fails = 0;
  const results = [];
  for (const inst of instants) {
    const out = join(OUT, inst.name);
    const r = renderAt(inst, out);
    if (r.status !== 0) { console.error(`FAIL  render failed at clock ${inst.today} (${inst.name}): ${r.stderr || r.stdout}`); fails++; continue; }
    const ctx = ctxFor(rows, inst);
    const row = { clock: inst.today, at: inst.at, state: inst.name, why: inst.why, surfaces: {} };
    for (const route of ['/', '/dates']) {
      const html = pageAt(out, route);
      if (!html) { console.error(`FAIL  no page for ${route} at clock ${inst.today}`); fails++; continue; }
      const f = verdict(html, route, ctx);
      row.surfaces[route] = { fails: f, zero: ctx.zero };
      fails += f.length;
    }
    results.push(row);
  }
  // The prerendered routes, once, at the clock that reaches them: the build stamp.
  if (build) {
    const h = headlineMeeting(rows, build, `${build}T12:00`);
    const bCtx = { today: build, now: `${build}T12:00`, rows, plan: scheduleWindow(rows, build), headline: h, zero: !h };
    for (const route of prerendered) {
      const html = pageAt(DIST, route);
      if (!html) continue;
      const f = verdict(html, route, bCtx);
      results.push({ clock: build, state: 'build-stamp', why: 'the prerendered routes answer at their build clock, not at any swept instant', surfaces: { [route]: { fails: f, zero: bCtx.zero } } });
      fails += f.length;
    }
  } else {
    console.log('note  no data-generated-on stamp found in the artifact - the prerendered routes are not audited');
  }
  if (overlaid.length) console.log(`note  the artifact was built over an overlay: ${overlaid.join(', ')}`);
  for (const r of results) {
    console.log(`clock ${r.clock}  ${r.state.padEnd(14)} ${r.why}`);
    for (const [route, s] of Object.entries(r.surfaces)) {
      console.log(`   ${route.padEnd(7)} ${s.zero ? 'ZERO' : 'dated'}  ${s.fails.length ? `FAIL x${s.fails.length}` : 'ok'}`);
      for (const f of s.fails) console.log(`   FAIL  ${f}`);
    }
  }
  console.log(`check:zero-state: ${results.length} clock state(s), ${fails} finding(s) - ${fails ? 'FAIL' : 'every zero-state claim holds at every clock the rules can put it in'}`);
  process.exit(fails ? 1 : 0);
}

/* ------------------------------------------------------- the selftest (D282, D118) ---------------------- */
if (selftest) {
  const { snap } = readSnapshot('data/events.json');
  const rows = snap.events ?? [];
  const tz = snap.calendar?.timezone ?? 'America/Chicago';
  const manifest = manifestPageRoutes(resolve('dist/server/entry.mjs'));
  const build = buildStamp(DIST);
  const instants = deriveInstants(rows, tz);
  if (!instants.length || !build) {
    console.error('check:zero-state:selftest: the snapshot holds no dated row or the artifact carries no build stamp - re-derive the fixture rather than trusting a literal (D265).');
    process.exit(1);
  }
  // Render every instant once; the plantings read their handles off these pages, never off a literal.
  const pages = {};
  for (const inst of instants) {
    const out = join(OUT, `selftest-${inst.name}`);
    const r = renderAt(inst, out);
    if (r.status !== 0) { console.error(`check:zero-state:selftest: render failed (${r.stderr || r.stdout})`); process.exit(1); }
    pages[inst.name] = {};
    for (const route of ['/', '/dates']) {
      const html = pageAt(out, route);
      if (!html) { console.error(`check:zero-state:selftest: no page for ${route} at ${inst.today}`); process.exit(1); }
      pages[inst.name][route] = { html, ctx: ctxFor(rows, inst) };
    }
  }
  const zeroInst = instants.find((i) => i.name === 'zero-upcoming');
  const anchorDate = dateOf(rows.find((r) => isOpen(r, todayInZone(tz))) ?? rows.at(-1));
  // The badge planting needs a date to plant. The chip left the artifact on 2026-12-14, so the date comes
  // off the artifact's own next-date claim at the t-1d clock - the hero card's `data-date`, the same date a
  // nav chip would have carried - never a literal (D265).
  const badgeDate = (pages[instants[0].name]['/'].html.match(/data-surface="next-meeting"[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? '';
  // Round 21 §2: the /dates zero headline is now the `h1` slot ("No date is set yet."), not the retired
  // MS48 sentence. The numeral-zero planting re-anchors to the new headline or it becomes a D265 no-op.
  const zeroSentence = 'No date is set yet.';
  if (!badgeDate || !anchorDate) {
    console.error('check:zero-state:selftest: no next-meeting date handle is in the fixture artifact - re-derive the planting from the markup (D265).');
    process.exit(1);
  }

  const cases = [
    { name: 'the nav badge re-planted on the zero calendar', route: '/', page: pages[zeroInst.name]['/'], mutate: (h) => h.replace(/(<a[^>]*href="\/dates"[^>]*>)Dates\s*(<\/a>)/, `$1Dates <span data-nav-date="${badgeDate}" aria-label="Next date" class="nav-badge hidden xs:inline-flex">${badgeDate.slice(8, 10)}</span>$2`), expect: 'badge-present-at-zero' },
    // Both headline plantings re-anchored to round 21 §1's "on the calendar" form: the old "left this
    // year" needles were silent no-ops against the deck's copy (the D413 class - an instrument whose
    // needles must still be able to fail, re-anchored in the commit that moved the copy).
    { name: 'the /dates headline reverted to the numeral zero', route: '/dates', page: pages[zeroInst.name]['/dates'], mutate: (h) => h.replace(zeroSentence, '0 dates on the calendar.'), expect: 'headline-zero-numeral' },
    { name: `the headline count disagrees with the rows painted (t-1d: "${(HEADINGS(pages[instants[0].name]['/dates'].html)[0] ?? '').slice(0, 40)}" -> Two)`, route: '/dates', page: pages[instants[0].name]['/dates'], mutate: (h) => h.replace('>One date on the calendar.</h1>', '>Two dates on the calendar.</h1>'), expect: 'headline-count-mismatch' },
    { name: `a past date wearing the next-meeting handle (${anchorDate} at the zero calendar)`, route: '/', page: pages[zeroInst.name]['/'], mutate: (h) => h.replace('data-surface="no-next-meeting"', `data-surface="next-meeting" data-date="${anchorDate}"`), expect: 'past-next-label' },
    { name: 'the words "Next meeting" painted over a zero calendar', route: '/', page: pages[zeroInst.name]['/'], mutate: (h) => h.replace('</main>', `<p>Next meeting · ${anchorDate}</p></main>`), expect: 'next-label-on-zero-calendar' },
    { name: `the hero card re-dated behind the clock (t-1d card -> ${addDays(zeroInst.today, -1)})`, route: '/', page: pages[instants[0].name]['/'], mutate: (h) => h.replace(/(data-surface="next-meeting"[^>]*data-date=")[^"]*(")/, `$1${addDays(pages[instants[0].name]['/'].ctx.today, -1)}$2`), expect: 'past-next-label' },
    { name: 'the zero-state answer block renamed out of existence (the zero calendar)', route: '/', page: pages[zeroInst.name]['/'], mutate: (h) => h.replace('data-surface="no-next-meeting"', 'data-surface="calendar-mystery"'), expect: 'zero-surface-silent' },
    // Round 21 §2: `/`'s zero answer is the one line with the "See the dates" link; the old planting
    // replaced the CalendarAnswer platformLine, which §2 no longer paints (a D265 no-op). The re-derived
    // planting strips BOTH the channel and the page-of-record link, so the answer names neither.
    { name: `the zero answer stripped of both the channel and the /dates link (the article's P0-3)`, route: '/', page: pages[zeroInst.name]['/'], mutate: (h) => h.replace(/<a href="\/dates"[^>]*>See the dates<\/a>/, 'the dates page'), expect: 'zero-answer-unposted' },
  ];

  let bad = 0;
  // The clean control: every instant, every request-rendered route, plus the prerendered routes at the
  // build clock - the shipped artifact answers at every clock the rules can put it in.
  let cleanFails = 0;
  for (const inst of instants) {
    for (const route of ['/', '/dates']) {
      const f = verdict(pages[inst.name][route].html, route, pages[inst.name][route].ctx);
      if (f.length) { cleanFails += f.length; console.log(`FAIL  clean control ${route} @${inst.name}: ${f[0]}`); }
    }
  }
  if (build) {
    const h = headlineMeeting(rows, build, `${build}T12:00`);
    const bCtx = { today: build, now: `${build}T12:00`, rows, plan: scheduleWindow(rows, build), headline: h, zero: !h };
    for (const route of manifest.filter((m) => m.prerender).map((m) => m.route)) {
      const html = pageAt(DIST, route);
      if (!html) continue;
      const f = verdict(html, route, bCtx);
      if (f.length) { cleanFails += f.length; console.log(`FAIL  clean control ${route} @build-stamp: ${f[0]}`); }
    }
  }
  if (cleanFails) { bad++; console.log(`FAIL  clean control: the shipped artifact carries ${cleanFails} finding(s)`); }
  else console.log('ok    clean control - every instant, every route');

  for (const c of cases) {
    const fails = verdict(c.mutate(c.page.html), c.route, c.page.ctx);
    if (fails.length === 0) { bad++; console.log(`FAIL  planting "${c.name}" produced NO failure - the gate cannot go red there`); }
    else if (fails.some((f) => f.startsWith(c.expect))) { console.log(`ok    planting "${c.name}" -> ${fails.find((f) => f.startsWith(c.expect)).slice(0, 90)}`); }
    else { bad++; console.log(`FAIL  planting "${c.name}" failed for the wrong reason: ${fails[0]} (wanted ${c.expect})`); }
  }
  console.log(`check:zero-state selftest - ${cases.length} cases + clean control, ${bad} wrong (${instants.map((i) => `${i.name}@${i.today}`).join(', ')})`);
  process.exit(bad ? 1 : 0);
}