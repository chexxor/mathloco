/**
 * The row → item projection, JSON-free on purpose.
 *
 * `src/lib/events.mjs` owns the snapshot: it imports `data/events.json`, applies the review overlay, and
 * answers "what is there". The **shape a page is handed** is pure arithmetic over a row, and it lives here so
 * a `scripts/` or `design/` check can recompute what a page should paint from the same code the page runs —
 * without importing the snapshot, which a plain `node` process cannot do (the JSON import needs an attribute
 * only the bundler supplies). This is the split `event-window.mjs` and `ics-data.mjs` already make, stated in
 * `events.mjs`'s own header: "the date/eligibility/window rules live in a JSON-free module so `scripts/` can
 * check the built page against them instead of against a copy of them" (**D264**, one home per rule).
 *
 * Added by **MS42** for `design/event-field-parity.mjs`, which measures which event facts a built page
 * actually renders. Nothing here decides *which* rows are in a window — that stays in `event-window.mjs`.
 */
import { startDate } from './event-window.mjs';
import { publishedName } from './event-groups.mjs';
import { parseGeo } from './venue-geo.mjs';

/** Whether the organizer has settled the hour. Until then the feed publishes a DATE, not an instant (D169). */
export const hasConfirmedTime = (row) => row.timeConfirmed === true;

/** The hour for a page, or null — an unconfirmed hour is stated as unknown, never defaulted (DESIGN.md). */
export const displayTime = (row) => (hasConfirmedTime(row) ? String(row.start).slice(11, 16) : null);

/** The other end of the span, or null. Same rule as `displayTime`: never a defaulted hour (DESIGN.md). */
export const displayEndTime = (row) => (hasConfirmedTime(row) && row.end ? String(row.end).slice(11, 16) : null);

/** The one-line venue a visitor can navigate to. `raw` is the organizer's string, kept verbatim in the feed. */
export const venueLine = (row) => {
  const v = row.venue;
  if (!v) return null;
  return [v.name, v.street, v.city].filter(Boolean).join(', ');
};

/** The venue's name alone — the half a card needs, and the half a map link can attach to. **MS48 (S126,
 * D509)**: the hero card prints this, not the full three-part address, because the address is a fact the
 * visitor acts on only after they have decided to come, and the page that carries the address now also
 * carries the one way to find it (`/dates` rows). Measured on the artifact: the full line wraps to 3 lines
 * at the 320 floor and the name to 1, which is the 56.3px of fold headroom MS48 was asked for @measured
 * 2026-11-28 by `npm run check:card-size`. */
export const venueName = (row) => String(row?.venue?.name ?? '').trim() || null;

/** Every venue the club has ever posted is in Minnesota, so the state carries no information a visitor can
 *  use (@measured 2026-11-29: `node -e` over `data/events.json` - all rows' `venue.city` ends ", Minnesota",
 *  and `venue.raw` ends "... Minnesota United States"). MS49 ask 8 (operator, 2026-11-29) drops it from the
 *  painted address. The state is stripped **here**, in the one place that shapes the address, and only from
 *  the city field: `data/events.json` keeps the organizer's own string, and `/events.ics` publishes it
 *  verbatim (D189), so a subscriber's calendar still holds the full text. A venue outside Minnesota would
 *  keep its state, because the rule removes a state the page already knows, not a state it guesses. */
export const venueAddress = (row) => {
  const v = row?.venue;
  if (!v) return null;
  const city = String(v.city ?? '').replace(/,\s*(Minnesota|Minneapolis\s+MN|MN|United States)\b\s*$/i, '').trim();
  return [v.street, city].filter(Boolean).join(', ') || null;
};

/** A venue's coordinates, from the feed's own `geo` field (see `src/lib/venue-geo.mjs` for the source and
 *  the date it was read). A row with no `geo` gets no map link — the site never invents a coordinate. */
export const venueGeo = (row) => parseGeo(row?.geo);

/**
 * The zone word beside a printed clock — the one place the word is decided.
 *
 * **MS76 (round 6, F6, ruling S178, decision D574).** The round-6 read of the artifact found a row painting
 * "12:00 pm – 1:00 pm" with nothing beside it, because the word rode on a flag about *row position* (D327 put it
 * once per page, D397 moved it to the start of each venue run) rather than on the hour itself. An hour the
 * reader cannot place on their own clock is a fact the page did not finish stating.
 *
 * The word is not a style choice: every published row in `data/events.json` carries `DTSTART;TZID=America/Chicago`,
 * and `scripts/check-ics.mjs`'s tzid rule (**D188**) is what keeps that true in the feed a subscriber gets.
 * It rides only when there is an hour to zone: an organizer who has not settled the hour prints "time not set"
 * (**D169**, **D172**), and "time not set Central" says nothing about a clock.
 *
 * `scripts/check-time-zone.mjs` imports this function rather than restating the word, so the gate and the
 * component answer to one source (**D238**, **D264**).
 */
export const CLOCK_ZONE = 'Central';
export const zoneWord = (item) => (item && item.time ? ` ${CLOCK_ZONE}` : '');

/**
 * `content.ts`'s `upcoming()` shape, so the hero label and the schedule section read events exactly as they
 * read any other club fact: a missing piece is a named hole, and `time: null` renders "time not set".
 *
 * Takes the rows: this module has no snapshot to default them from, which is the whole point of the split.
 * `src/lib/events.mjs` re-exports a wrapper that defaults to `upcomingEvents()`, so no importer changed.
 */
export const asUpcomingItems = (rows) =>
  rows.map((row) => ({
    date: startDate(row),
    time: displayTime(row),
    endTime: displayEndTime(row),
    // The row heading is the site's own word for the format, not the organizer's spelling (D339, round-4 read
    // §3 D-C): `publishedName` maps every name the snapshot carries onto the two formats `/join` already
    // defines, and throws naming the string for a name the site does not define, which fails the build. D92's
    // rule still holds in the other direction — a frequency word stays off the page, and `seriesNote` is still
    // the only second line a row may print. The organizer's spelling survives in `data/events.json` and in
    // `/events.ics` as the organizer's quotation (D189).
    title: publishedName(row),
    // The row's key, not a fact for the page: it used to name a file (`event-<slug>.png`, PS-4, D190), which put the
    // row's date inside the asset's name; R7's rule of 2026-11-16 (D359) names an asset by role + media identity
    // instead, so an attachment still follows the meeting rather than its position in the list, and a filename no
    // longer asserts a date.
    slug: row.slug ?? null,
    series: row.seriesNote ?? null,
    status: String(row.status ?? '').toUpperCase() === 'CANCELLED' ? 'Cancelled' : null,
    venue: venueLine(row),
    venueName: venueName(row),
    venueAddress: venueAddress(row),
    geo: venueGeo(row),
    url: row.url ?? null,
  }));
