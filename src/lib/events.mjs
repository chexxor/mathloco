/**
 * The event snapshot, read once at build time.
 *
 * `data/events.json` is the derived copy of the club's own calendar (D70's contract: the URL and the row
 * shape are the durable part, the writer is separable; D73's topology: the club's calendar feed holds the
 * events, this repo keeps a snapshot, and the public site never fetches the feed at request time — the feed
 * down must cost editing, not serving).
 *
 * This module answers "what is there, and when does it start". It never prints anything: `src/lib/ics.mjs`
 * is what turns the same rows into the `.ics` a subscriber reads, and `Schedule.astro` is what turns them
 * into the page. One snapshot, two renderings, so the page and the feed cannot disagree.
 */
import tracked from '../../data/events.json';
// The date/eligibility/window rules live in a JSON-free module so `scripts/` can check the built page against
// them instead of against a copy of them (the same split `ics-data.mjs` makes for the feed). Re-exported here so
// every existing importer keeps importing one module.
import { isUpcoming, todayInZone, nowInZone } from './event-window.mjs';
// MS77 (S193, D588): the day-relative half of the calendar - which of the window's dates a headline surface
// calls "next", and whether the one it calls next is happening *today*. Exported from here for the same reason
// the window rules are: a component and a gate must import one module to get the same answer (D264).
export {
  addDays, HORIZON_WEEKS, MAX_ROWS, scheduleWindow, heroStackCount,
  meetingClock, timeRelation, hasEnded, headlineMeeting, relativeWord, nowInZone, zoneWall,
} from './event-window.mjs';
// The published-name vocabulary lives with the grouping rules, so one module decides both which rows are
// one meeting and what that meeting is called on the page (D339, round-4 read §3 D-C). It reaches the page
// through `event-item.mjs`, which imports it directly.
// The row -> item projection lives in a JSON-free module for the same reason the window rules do: a script
// that checks the built page has to recompute what the page should paint from the code the page runs, and a
// plain `node` process cannot import `data/events.json` (MS42, D264). Re-exported here so every existing
// importer keeps importing one module, and the default argument stays here because it is the one thing in
// the signature that needs the snapshot.
import { asUpcomingItems as itemsFromRows } from './event-item.mjs';
export { hasConfirmedTime, displayTime, displayEndTime, venueLine } from './event-item.mjs';

// A review-only overlay, the same trick src/lib/content.ts uses for its slots (D120's render-harness note):
// files in gitignored `src/content.local/` merge over the tracked snapshot in filename order, so a session can
// build the page in a state the tracked data does not currently hold - the schedule's empty state most of all,
// since that section stops being empty for only a few weeks a year and its design has to stay measurable. The
// pattern is `events-*.json`, not `*.json`, for the reason content.ts records: a glob that matches everything
// drags in an example file and builds the placeholder state by accident.
//
// The overlay reaches the built /events.ics too, which is correct rather than unfortunate: a review build that
// hides its dates also publishes a feed without them, and `check:ics`'s artifact rule fails any such artifact
// that reaches `verify`.
const overlays = Object.entries(
  import.meta.glob('../content.local/events-*.json', { eager: true, import: 'default' }),
).sort(([a], [b]) => a.localeCompare(b));
const snapshot = overlays.reduce(
  (acc, [, over]) => ({ ...acc, ...over, _harvest: { ...acc._harvest, ...(over._harvest ?? {}), overlaid: true } }),
  tracked,
);

export { snapshot };


/**
 * Today's date in the club's zone, as `YYYY-MM-DD`, computed from the runtime's tz database — never from the
 * build host's clock settings. Measured reason: the same commit built on a UTC CI runner and on a UTC-6
 * laptop must not disagree about whether tonight's event is still upcoming (the same class of bug that made
 * `content.ts` parse `date` fields as calendar dates rather than instants).
 */
export const todayIn = (tz = snapshot.calendar.timezone) => todayInZone(tz);

/**
 * The zone every hour on the site is written in, and the instant a surface is allowed to call "now".
 *
 * MS77 (S193, D588): a card that says "Today" is a claim about an instant, not a date, and the instant has to be
 * read in the same zone the row's `DTSTART;TZID=America/Chicago` is written in (D188). `calendar.timezone` is the
 * snapshot's own field, so the zone is data the club publishes rather than a string this repo remembers.
 * `clockNow()` answers `--at` when a render is pinned (design/meeting-clock-states.mjs and a gate's selftest)
 * and the real clock otherwise.
 */
export const clubZone = () => snapshot.calendar?.timezone ?? 'America/Chicago';
export const clockNow = (tz = clubZone()) => nowInZone(tz);

export const events = () =>
  [...(snapshot.events ?? [])].sort((a, b) => `${a.start} ${a.uid}`.localeCompare(`${b.start} ${b.uid}`));

/**
 * Round 21 §2 (the operator's letter of 2026-12-17) build flag — `EVENTS=none`.
 *
 * A test hook, not a route (the brief's T3.1): it makes the data layer answer ZERO upcoming events so the
 * zero state can be built and photographed without waiting for the feed's last held date (2026-12-19) to
 * finish on the morning of 2026-12-20. The tracked snapshot is untouched — only the upcoming view empties,
 * which is exactly what the `/dates` and `/` zero states read (`upcoming()` -> `asUpcomingItems()` -> here).
 * `events()` keeps every row, so `/past` and the `.ics` feed are not touched by the flag.
 *
 * Read at module load, off `process.env`: the SSR bundle keeps `process.env` as a runtime global (the same
 * one `NODE_ENV` rides), and `scripts/render-snapshot.mjs` imports the built `entry.mjs` in-process, so
 * `EVENTS=none node scripts/render-snapshot.mjs ...` reaches it. `/` and `/dates` are `prerender = false`
 * (ADR-0012), so the state is a request-time render, never a build file — the §2 acceptance greps run on
 * the render snapshot, not on `dist/` (the documented SSR trap).
 */
const EVENTS_NONE = (() => {
  try {
    return typeof process !== 'undefined' && process.env?.EVENTS === 'none';
  } catch {
    return false;
  }
})();

export const upcomingEvents = (today = todayIn()) =>
  EVENTS_NONE ? [] : events().filter((e) => isUpcoming(e, today));

/**
 * The row -> item shape a page is handed. The arithmetic lives in `event-item.mjs`; this wrapper only
 * supplies the default rows, which is the part that needs the snapshot.
 */
export const asUpcomingItems = (rows = upcomingEvents()) => itemsFromRows(rows);
