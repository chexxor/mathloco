/**
 * Which event rows a surface shows, and how far ahead it looks — the JSON-free half of the event rules.
 *
 * Why a second module (the same split `ics-data.mjs` makes for the feed): `src/lib/events.mjs` opens
 * `data/events.json` with a plain `import`, which a plain `node script.mjs` cannot do (it needs an import
 * attribute), so a checker that wants the *rules* would have to re-implement them. Duplicating a limit is how
 * two surfaces end up disagreeing — the reason the row count, the date window and the eligibility test all live
 * here instead of inside the component that prints them. `events.mjs` re-exports every one of these, so nothing
 * in `src/` imports this module directly except a page that wants the window; `scripts/` imports it to check the
 * built page against the same rules rather than against a copy of them.
 *
 * ---------------------------------------------------------- how far ahead /schedule lists (D238)
 *
 * Two constants, both reviewed in a diff — the same shape A8 chose for the runway (D188's "no env var at this
 * point"). They exist because `/schedule` had **no ceiling at all**: its full variant printed every open row in
 * the snapshot, so the page grew by one full strip (leaf, copy, PS-4 plate) with every date a host created.
 * Measured cost of one art-bearing row: **+197px** @measured 2026-11-06 by the overflow probe recorded in D224.
 * That is D224's four-cards-on-one-date defect on the homepage, arriving slowly instead of all at once.
 *
 * **`HORIZON_WEEKS = 8`** — the window has to be wider than the longest gap between the club's own dates, or it
 * hides a series whose next date sits just outside it. Both series run on a ~14-day rhythm (one is titled
 * "Bimonthly" in the organizer's feed) @verified 2026-11-06 by `data/events.json`: Nov 7, Nov 11, Nov 21. Six
 * weeks works today and starts hiding dates the first time a host books a month out; eight weeks sits above the
 * longest real gap with a fortnight of slack, and above the runway `check:ics` already insists on (21 days,
 * D188) — so the page cannot go empty for a reason that gate has not already flagged.
 *
 * **`MAX_ROWS = 8`** — the horizon alone does not bound a snapshot that stacks many dates into one week: a
 * Mobilizon host can create several events for one evening, and four rows at one instant is something that
 * already happened (D224). The cap is what makes the page length *bounded*; the horizon is what makes it *stable*.
 *
 * Both limits bind the **page**. `/events.ics` still publishes every row the source has, at any distance (D150,
 * D161): a subscriber's client has its own horizon, and shrinking a calendar feed to match a page limit is how a
 * subscriber loses a date they were told about. The page says what it left out and points at that feed, so the
 * omission is visible rather than silent.
 */

export const HORIZON_WEEKS = 8;
export const MAX_ROWS = 8;

/**
 * The clock a **render** is allowed to be told to use, and nothing else.
 *
 * Why it exists (MS50, S130, D514, docs/adr/0012-request-time-date-window.md): `/` and `/dates` now compute
 * their window at request time, so the state MS50 exists to design — every held date behind today — cannot be
 * produced by waiting for a calendar to run out. `scripts/render-snapshot.mjs --today 2027-01-01` sets
 * `globalThis.__FROZEN_TODAY` in its own process before it renders, which is the only way a gate can audit an
 * all-past artifact, and the only way the empty-window state can have a selftest that plants it (D282: a check
 * nobody has seen fail is an assertion, not a detector).
 *
 * Two things keep it inert where it matters. It is read only by `todayInZone` below, so a frozen clock cannot
 * reach the `.ics` file's own timestamps or any other date arithmetic; and nothing in the deployed Worker sets
 * it — `render:snapshot` is a dev instrument and `.design/` is gitignored, so a production process starts with
 * the flag undefined and `frozenToday()` returns null. A value that is not a bare calendar date is ignored
 * rather than trusted, so a typo in a probe degrades to the real clock instead of rendering a page whose dates
 * no rule can check.
 */
export const FROZEN_TODAY_FLAG = '__FROZEN_TODAY';
export const frozenToday = () => {
  const v = globalThis[FROZEN_TODAY_FLAG];
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
};

/**
 * The **instant** a render is allowed to be told to use, alongside `--today`'s bare date.
 *
 * `--today` answers "which dates are on the calendar on that day"; it cannot answer "has this meeting finished",
 * because a meeting ends at an hour, not at a day. MS77's surfaces (the hero card, the nav chip, the first row
 * of `/dates`) need the second answer, so a pinned *instant* exists for the same reason `--today` does
 * (MS50, S130, D514): the state a meeting day has — before the hour, in it, after it — cannot be produced by
 * waiting for the clock, and a gate that wants a selftest for it (D282) has to be able to plant it.
 *
 * The value must carry a timezone (`Z` or an explicit offset). A bare `2026-12-05T18:30` is read as local time
 * by `new Date`, which is the exact D188 defect this module exists to remove: two hosts, two answers. So a bare
 * string is ignored rather than trusted, and the render falls back to the real clock.
 */
export const FROZEN_NOW_FLAG = '__FROZEN_NOW';
export const frozenNow = () => {
  const v = globalThis[FROZEN_NOW_FLAG];
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(Z|[+-]\d{2}:\d{2})$/.test(v) ? v : null;
};

/**
 * A moment, written as the wall clock in a named zone: `2026-12-05T12:30`.
 *
 * Every `start`/`end` in `data/events.json` is a bare wall-clock string in the snapshot's own zone
 * (`DTSTART;TZID=America/Chicago`, which `check:ics`'s tzid rule, D188, keeps true in the feed), so the only
 * comparison that needs no arithmetic is wall clock against wall clock. Converting the meeting to UTC instead
 * would put the DST offset in the gate's hands; converting *now* to the meeting's zone puts it in the runtime's,
 * which already owns it. That is why this function exists and `zoneInstant` does not.
 */
export const zoneWall = (instant, tz) => {
  // `hour12: false` is load-bearing: Intl.DateTimeFormat defaults to hour12, so without it 13:00 answers `01`
  // and every meeting looks like it ended at 1 am @measured 2026-12-06 by `node design/meeting-clock-states.mjs`
  // (the first printout of this probe read 19:00Z as 01:00 Central).
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
    .formatToParts(instant instanceof Date ? instant : new Date(instant));
  const get = (k) => parts.find((p) => p.type === k)?.value;
  // `hour: '2-digit'` in en-CA returns 00-23; a runtime that answers `24` at the stroke of midnight would put
  // the day one number off, so the fold is cheap insurance, not decoration.
  const hour = String(Number(get('hour')) % 24).padStart(2, '0');
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
};

/** The clock a surface reads right now, as wall clock in the snapshot's zone. `--at` pins it; nothing else sets it. */
export const nowInZone = (tz) => {
  const frozen = frozenNow();
  return zoneWall(frozen ? new Date(frozen) : new Date(), tz);
};

/**
 * Today in a named zone, as `YYYY-MM-DD`, from the runtime's tz database — never from the build host's clock
 * settings. The rule and the reason are `events.mjs`'s: the same commit built on a UTC CI runner and on a UTC-6
 * laptop must not disagree about whether tonight's event is still upcoming (D188).
 *
 * The frozen clock above is checked first, and the zone is then irrelevant by definition: a snapshot rendered
 * with `--today` is answering "what does this page show on that date", not "what time is it in Chicago".
 */
export const todayInZone = (tz) => {
  const frozen = frozenToday();
  if (frozen) return frozen;
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date());
  const get = (k) => parts.find((p) => p.type === k)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

/**
 * Is this string a date a calendar can **place**? (`D545`, the operator's merge condition of 2026-12-02.)
 *
 * The shape is not enough. `2026-13-45` has the right characters and no meaning, and every parser this repo
 * used before this function quietly *normalises* it rather than rejecting it: `Date.UTC(2026, 12, 45)` is
 * 2027-02-14, so a row whose `start` reads `2026-13-45T18:00` printed `Feb 14 · Sun · Sunday, Feb 14 at 6:00 pm
 * – 7:00 pm Central` on `/dates` and `DTSTART;TZID=America/Chicago:20261345T180000` in `/events.ics`
 * @measured 2026-12-02 by `npm run demo:calendar-states` (state `bad-date`). A date that is missing is a hole the
 * page already has a designed state for (record 0010); a date that is *invented* is a plausible lie the visitor
 * cannot see, and a subscriber's calendar keeps it permanently.
 *
 * So the test is a round trip: parse, print, compare. A real date prints back as itself; month 13 and day 45 do
 * not. This is the one validator - `startDate`, `dateOf`, `publishableRows` and `localStamp` all go through it,
 * so "is this date usable" cannot have two answers in two modules (**D264**).
 */
export const calendarDate = (value) => {
  const text = String(value ?? '').slice(0, 10);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!m) return null;
  const dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  const back = `${String(dt.getUTCFullYear()).padStart(4, '0')}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  return back === text ? text : null;
};

/** The date part of a row's start, as a calendar date string - **null** when the row's `start` is not one. */
export const startDate = (row) => calendarDate(row?.start);

/**
 * The calendar date a surface should compare, for either shape this repo carries:
 * a snapshot **row** (`start: "2026-11-07T12:00"`, see `data/events.json`) or an **item** already shaped by
 * `asUpcomingItems` (`date: "2026-11-07"`, what `Schedule.astro` is handed). One accessor means one window rule:
 * a limit implemented twice against two shapes is a limit that drifts, and the drift shows up as the page and the
 * gate disagreeing about what is on the page.
 *
 * A row whose date will not round-trip returns null, and `isOpen`/`isPast` both answer false for null: a date the
 * calendar cannot place is neither upcoming nor finished, so it reaches no page and no feed.
 */
export const dateOf = (row) => (row && row.date ? calendarDate(row.date) : startDate(row));

/** A row or item a calendar may show as happening: not cancelled, and its day has not finished. */
export const isOpen = (row, today) => {
  if (String(row?.status ?? '').toUpperCase() === 'CANCELLED') return false;
  const d = dateOf(row);
  if (!d) return false;
  return `${d}T23:59` >= `${today}T00:00`;
};

/** Kept as the row-shaped name, because that is what `events.mjs` and the feed code call it with. */
export const isUpcoming = (row, today) => isOpen(row, today);

/**
 * A date in the one prose shape that carries a year and no weekday — `Nov 7, 2026`.
 *
 * It lives here rather than beside `content.ts`'s `formatDate` for the reason this module exists at all: a
 * plain `node script.mjs` can import this file, it cannot import a `.ts` one, and `scripts/check-ics.mjs`
 * reads the same window sentence the page prints. The construction is `formatDate`'s — `Date.UTC` plus
 * `timeZone: 'UTC'` — because a second parser is a second chance at the bug `formatDate` exists to prevent:
 * a `new Date('2026-11-07')` is UTC midnight, which a build on a UTC-offset host prints as Nov 6.
 * The year is in because this form names a **range**, and a range that crosses a year boundary read without
 * one ("Nov 7 through Jan 16") is a window a subscriber cannot place.
 */
export const plainDate = (iso) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return String(iso ?? '');
  return new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(y, m - 1, d)));
};

/**
 * The window the **published calendar file** covers — first date, last date, how many. Round-5 communication
 * read B2 (q18, D371): the file's own `DTSTART`s already answer "how far ahead does it reach" and "which rows
 * have passed", and nothing wrapped either answer anywhere.
 *
 * It counts every row the file carries, cancellations included — the question is what the *file* holds, not
 * what a page prints, and a subscriber who added the feed is told about the cancelled rows precisely so they
 * can drop them. The page's window (`scheduleWindow`) stays separate and narrower (D238): a feed's reach is a
 * fact about the club's calendar, a page's length is a layout rule. Both are derived here so one module owns
 * both, and `scripts/check-ics.mjs` reads the generated sentence against these numbers rather than a copy.
 */
export const feedWindow = (rows) => {
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const days = (Array.isArray(rows) ? rows : [])
    .map((r) => dateOf(r))
    .filter((d) => DATE.test(d))
    .sort();
  return { first: days[0] ?? null, last: days[days.length - 1] ?? null, count: days.length };
};

/**
 * A row whose **day has finished** and that was not announced cancelled — the mirror of `isOpen`, and the
 * reason a third eligibility test exists at all (D374, round-5 read Batch D half 2: q24 "Can I look for a
 * specific past meetup?" had exactly one answer, a URL pasted into Meetup).
 *
 * `!isOpen(row, today)` is not this test: `isOpen` returns false for a `CANCELLED` row as well as for a
 * finished one, and a cancelled date is not a meeting that happened. D72 keeps cancelled rows in the data
 * so a subscriber's client can retire them, which means the data holds dates that *look* past and were
 * never attended. A page of past meetings that paints one claims a meeting the club said would not
 * happen, so the cancellation word is part of the test rather than a filter a caller can forget.
 *
 * The day, not the instant: `2026-11-07T12:00` on a host at UTC-6 is still a meeting that finished this
 * morning at noon, and `Date.parse` would make a build on a UTC runner disagree about that (D188).
 */
export const isPast = (row, today) => {
  if (String(row?.status ?? '').toUpperCase() === 'CANCELLED') return false;
  const d = dateOf(row);
  if (!d) return false;
  return `${d}T23:59` < `${today}T00:00`;
};

/**
 * The rows a past surface should print, newest first, and how many it is not printing.
 *
 * Same shape as `scheduleWindow` on the other side of today (D374): the cap is here because a hand-edited
 * calendar grows backwards at the same rate it grows forwards, and D238 priced an art-bearing row at
 * +197px of page — a page that grows with the harvest is that defect arriving slowly. There is **no
 * horizon backwards**, so `hiddenCap` is the only omission a past page has to name, and `first`/`last`
 * are what lets it name the reach of what it does print. Newest first because the question a returning
 * visitor asks is "did the club meet last Tuesday?", and the answer starts at the nearest one.
 *
 * `rows` is the unfiltered list — pass the same publishable projection the upcoming surface passes
 * (`publishableRows`), so one grouping decision decides both halves of the calendar and a superseded
 * row cannot reach a page by taking the past door.
 */
export const pastWindow = (rows, today) => {
  const closed = (Array.isArray(rows) ? rows : [])
    .filter((r) => isPast(r, today))
    .sort((a, b) => `${dateOf(b)} ${b.uid ?? b.slug ?? ''}`.localeCompare(`${dateOf(a)} ${a.uid ?? a.slug ?? ''}`));
  return {
    shown: closed.slice(0, MAX_ROWS),
    first: closed[0] ?? null,
    last: closed[closed.length - 1] ?? null,
    hiddenCap: Math.max(0, closed.length - MAX_ROWS),
    total: closed.length,
  };
};

/**
 * The two settled hours a row actually commits to, in the zone the row is written in.
 *
 * `null` means the hour is not settled: `check:render`'s empty state prints "time not set" for exactly that row
 * (D169, D172), and a meeting whose hour nobody set cannot be said to have *ended*. Both shapes this repo
 * carries are accepted — a snapshot row (`start`, `end`, `timeConfirmed`) and an item already shaped by
 * `asUpcomingItems` (`time`, `endTime`) — so one function answers "has this meeting finished" for the page and
 * for the gate (D264).
 */
export const meetingClock = (row) => {
  const date = dateOf(row);
  if (!date) return null;
  let start = null, end = null;
  if (row && (row.time !== undefined || row.endTime !== undefined)) {
    start = row.time ?? null;
    end = row.endTime ?? null;
  } else if (row?.timeConfirmed === true) {
    start = String(row.start ?? '').slice(11, 16) || null;
    end = String(row.end ?? '').slice(11, 16) || null;
  }
  return { date, start, end };
};

/**
 * Where a meeting sits relative to the clock it is being read on — the one place the site decides that.
 *
 * Returns `before` | `running` | `ended` | `future` | `past`, or `null` for a row with no usable date:
 *   - `before`:  today, the hour has not arrived.
 *   - `running`:  today, the hour has arrived and no settled end has passed. A row with no `end`, or one whose
 *                 hour was never confirmed, lands here rather than at `ended`: the honest statement is "it is
 *                 today", not "it is over" (D169).
 *   - `ended`:   today, and its settled end instant has passed. This is the state the hero used to paint as
 *                 "Next meeting" for hours after the meeting finished.
 *   - `future`:  a later day. `past`: an earlier one.
 * `now` is a wall-clock string in the row's own zone (`2026-12-05T13:01`), from `nowInZone`/`zoneWall`. The day
 * is taken from `now`, never from a separately supplied `today`, so a surface cannot compare a card against one
 * clock and its window against another (D188).
 */
export const timeRelation = (row, now) => {
  const clock = meetingClock(row);
  if (!clock) return null;
  const today = String(now ?? '').slice(0, 10);
  if (!today) return null;
  if (clock.date > today) return 'future';
  if (clock.date < today) return 'past';
  if (clock.end && clock.end <= String(now).slice(11, 16)) return 'ended';
  if (clock.start && clock.start > String(now).slice(11, 16)) return 'before';
  return 'running';
};

/** A meeting that has finished *today* — finished in the clock sense, not the day sense `isPast` answers. */
export const hasEnded = (row, now) => timeRelation(row, now) === 'ended';

/**
 * Which date a headline surface should call "the next meeting" (MS77).
 *
 * `scheduleWindow(...).shown[0]` was the answer, and it is wrong on the one day it matters most: a meeting that
 * ended at 1 pm is still `isOpen` by the day rule (D374 keeps a finished-today date on `/dates` so the date does
 * not vanish mid-day), so the hero advertised it until midnight. The headline is therefore **the first date the
 * window prints whose meeting has not ended**. The window's order is the calendar's order (`check:date-order`,
 * S177), so `find` is the earliest one; `null` means every date on the page is a meeting that has already
 * finished, which is the same state the hero's `no-next-meeting` surface exists for (MS50, S130, D514).
 *
 * `scheduleWindow` itself is deliberately unchanged: the day rule is a page-length rule (D238) and the instant
 * rule is a headline rule. Folding them together would delete today's date from the page of record at 1 pm.
 */
export const headlineMeeting = (rows, today, now) =>
  scheduleWindow(rows, today).shown.find((r) => !hasEnded(r, now)) ?? null;

/**
 * The relative word a card puts in front of its hour, or `null` when the date is not today.
 *
 * `Today` before the hour and while it is running; `Earlier today` once the meeting's settled end has passed.
 * Two words, not one, because "Today" beside a meeting that finished four hours ago is the exact lie MS77 was
 * opened for, and "Earlier today" on a card that is the page's first row is true and says so.
 */
export const relativeWord = (row, now) => {
  const rel = timeRelation(row, now);
  if (rel === 'ended') return 'Earlier today';
  if (rel === 'before' || rel === 'running') return 'Today';
  return null;
};

/** Add whole days to a `YYYY-MM-DD` calendar date without going through an instant — same rule as `isUpcoming`. */
export const addDays = (isoDate, days) => {
  const [y, m, d] = String(isoDate).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
};

/**
 * The rows a schedule surface should print, plus an honest account of what it is not printing.
 *
 * `rows` is the unfiltered list — snapshot rows or shaped items, see `dateOf`: `isOpen` still owns past and
 * cancelled entries, so a caller cannot print a cancelled date by forgetting a filter. `today` is required: a
 * surface that wants the runtime's own answer calls `events.mjs`'s `todayIn()`, which supplies the snapshot's
 * zone (D188 — a page and its gate comparing windows against different clocks is how a date goes missing).
 *
 * `hiddenHorizon` and `hiddenCap` are kept apart because they need different sentences: dates just past the
 * window are worth telling a visitor about (and the ICS feed carries them), an over-booked week is not.
 */
export const scheduleWindow = (rows, today) => {
  const horizonEnd = addDays(today, HORIZON_WEEKS * 7);
  const open = (Array.isArray(rows) ? rows : [])
    .filter((r) => isOpen(r, today))
    .sort((a, b) => `${dateOf(a)} ${a.uid ?? a.slug ?? ''}`.localeCompare(`${dateOf(b)} ${b.uid ?? b.slug ?? ''}`));
  const inWindow = open.filter((r) => dateOf(r) <= horizonEnd);
  return {
    shown: inWindow.slice(0, MAX_ROWS),
    // The first open date however far out, so a page that printed nothing can still name the next one. A page
    // saying "nothing is scheduled" when a date exists three months out is a lie with a friendly face (D238).
    firstOpen: open[0] ?? null,
    horizonEnd,
    hiddenHorizon: open.length - inWindow.length,
    hiddenCap: Math.max(0, inWindow.length - MAX_ROWS),
    total: open.length,
  };
};

/**
 * MS44 (R3, the operator's "bring back that stack of cards look to show that there are more events they can
 * view", 2026-11-26): how many dates the hero's event card is NOT printing.
 *
 * Why not the bare `hiddenHorizon + hiddenCap` that R3 names. That pair counts dates the *window* drops, and
 * the hero prints exactly ONE date: `shown[0]`. With three open dates inside the horizon and the cap unused,
 * `hiddenHorizon + hiddenCap` is 0 while two dates sit behind the one the card shows — a stack affordance
 * driven by that number would paint nothing on the day the operator asked for a stack, which is the defect
 * R3 exists to prevent (a decorative pile is the same lie as a missing one). So the count is "dates this card
 * is not printing": every shown date except the one on the card, plus everything the window hid. It is still
 * derived from `scheduleWindow` and nothing else, and `scripts/check-section-scope.mjs` re-derives the painted
 * number from this function rather than trusting the markup (@measured 2026-11-27 over `data/events.json`:
 * shown 3, hiddenHorizon 0, hiddenCap 0 -> 2).
 *
 * `max(0, …)` is not decoration: `shown` is empty when the calendar has no open date, and `-1 + 0 + 0` would
 * paint "-1 more dates".
 */
export const heroStackCount = (rows, today) => {
  const w = scheduleWindow(rows, today);
  return Math.max(0, (w.shown?.length ?? 0) - 1) + w.hiddenHorizon + w.hiddenCap;
};
