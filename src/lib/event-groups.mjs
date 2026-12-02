/**
 * event-groups.mjs — when two rows of `data/events.json` are the same meeting.
 *
 * Why this module exists (D318, 2026-11-14). The club's Mobilizon instance is edited by hand, and on
 * 2026-11-13 it held two rows for one evening: UID `649bf59a…` `STATUS:CONFIRMED` 2026-11-21T12:00 and UID
 * `99df9996…` `STATUS:CANCELLED` 2026-11-21T12:00, same venue string, same series name
 * (@measured 2026-11-14 by `node scripts/check-ics.mjs` reading `dist/client/events.ics`). A subscriber
 * who added the feed saw a struck-through meeting on the same day as the real one, which is the defect the
 * 2026-11-14 design read named as D1.
 *
 * This is **not** the collision guard the deleted fetcher carried (`scripts/events-harvest.mjs` rule 4, **D299**;
 * the job moved to `social-event-publisher` with the fetch — **MS42**, **ADR-0010**). That guard protected a
 * *snapshot row the site has already published as CANCELLED* from being silently rewritten by a feed that
 * re-announces the same UID with a new date. Different problem, different mechanism: the guard refused a
 * merge on one UID; grouping decides which of several UIDs the *publisher* emits. Both still hold, whoever
 * writes the file: a row is never deleted (D72 — a cancelled meeting has to be announced, not vanish, and
 * `MH-FR-012` says the same from the publisher's side), and grouping never un-cancels anything in the data. It
 * only decides what the calendar file and the page show.
 *
 * What "the same meeting" means here, in the order the ruling was written (D318):
 *   1. **the same calendar date** — the DATE part of `start`, not the instant. A re-issue that moves the
 *      hour (12:00–14:00 versus 12:00–13:00, the actual pair) is still the same meeting.
 *   2. **the same venue** — the organizer's raw LOCATION string, byte-normalized. A different venue on the
 *      same day is a different meeting, however similar the titles are.
   3. **the same meeting type** — the series name the page prints (`series`, else `summary`), with every
      cadence word cut out. "MPLS Math Club - Bimonthly Social" and "Matheapolis - Bimonthly Social" are the
      same meeting because the site already rules them the same series (D189, D92); "Bimonthly" is a word
      the page may not print at all (D301), so it cannot be what distinguishes two rows.
 *
 * Within a group:
 *   - if any row is live (CONFIRMED or TENTATIVE), every CANCELLED row in that group is not published;
 *   - if every row is CANCELLED, the highest `SEQUENCE` is published and the rest are not — RFC 5545
 *     (lines 6267-6272) makes UID+SEQUENCE the only way a client learns which copy is the current one, so
 *     publishing two cancellations of one meeting is two announcements of one fact.
 *
 * Every dropped row is *reported*, never removed from the data. Before **MS42** the fetcher printed each dropped UID
 * and wrote the list into the snapshot under `superseded`; since **ADR-0010** the publisher computes that list over
 * the rows it writes (`MH-FR-009`), and `scripts/check-ics.mjs`'s `superseded-log` rule asserts that the list in the
 * file equals the drop list this module produces on this build — a log that disagrees is a claim about a row nobody
 * dropped. The rule also asserts that nothing the grouping supersedes reaches the published bytes. A group whose rows
 * differ only in hour and are both live is left alone — the club has never had two distinct meetings of the same
 * series at the same venue on the same day, and if it ever does, the drop log is where a human sees the decision being
 * made.
 */
import { cadenceWords } from './cadence.mjs';
import { calendarDate } from './event-window.mjs';

/** Lowercase, punctuation-free, single-spaced: the shape two strings must be in to be compared. */
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** A row's status, uppercased, with the RFC default for a component that states none. */
export const statusOf = (row) => String(row?.status ?? 'CONFIRMED').toUpperCase();

/**
 * The meeting's type. Cadence words are cut because the page is not allowed to print them without a source
 * that names them (D92, D301), so a row cannot be told apart from another by a word the site already refuses
 * to say.
 */
export const meetingType = (row) => {
  const name = String(row?.series || row?.seriesNote || row?.summary || '');
  let cut = name;
  for (const word of cadenceWords(name).keys()) {
    cut = cut.replace(new RegExp(`\\b${word}\\b`, 'gi'), ' ');
  }
  return norm(cut);
};

/**
 * The kind a grouping and a description template can both use. "MPLS Math Club - Bimonthly Social" and
 * "Matheapolis - Bimonthly Social" are the same meeting under either spelling (both @measured 2026-11-14 in
 * `dist/client/events.ics`), and the wire only carries the organizer's `SUMMARY`, so a byte-level gate can
 * only compare kinds, not names. Anything the repo has not named keeps its own name as its kind, so an
 * unfamiliar series is never merged into a known one by accident.
 */
export const meetingKind = (row) => {
  const type = meetingType(row);
  if (/(^|\b)(social|meetup|gathering|book club)(\b|$)/.test(type)) return 'social';
  if (/(^|\b)(study|parallel learning|workshop|session)(\b|$)/.test(type)) return 'study';
  return type;
};

/**
 * The name the **page** paints for a row, in the site's own vocabulary (D339, round-4 read §3 D-C).
 *
 * Why the map is here rather than in the row markup: `meetingKind` already groups the organizer's spellings
 * into two kinds, and `/join` already defines the two formats a visitor can come to — "A social:" and "A
 * study session:" (`src/pages/join.astro`). The page's row heading is one of those two words, so the
 * vocabulary that decides it belongs beside the kind that groups them, in one module, and not copied into
 * a component.
 *
 * **D429 (round-7 review) supersedes the half of D189 that kept the feed apart.** Until that round the
 * feed put the organizer's own `SUMMARY` in the file verbatim, so the page said "Social" and a subscriber's
 * calendar said `MPLS Math Club - Bimonthly Social` — a name the website never mentions, in a row the
 * subscriber cannot edit. The feed now calls **this** function, through `src/lib/ics.mjs`, so one lookup
 * decides both surfaces; what stays of D189 is the **`LOCATION`**, which keeps the organizer's own venue
 * string verbatim (D92) because it was already the right city and the body was the thing disagreeing with
 * it. An organizer name outside this list still **fails the build** and names the string it could not map
 * (D339: the site owns the event vocabulary, and a series the site does not define must not reach a
 * subscriber's calendar either).
 *
 * A name outside this list **fails the build** and names the string it could not map: a series the site
 * does not define must not reach the page, or a subscriber's calendar (round-4 read §3, which is also what
 * settles the "Joyful Math" question). The spellings below are every name in the club's own snapshot as of
 * 2026-11-15 — @measured by tabulating `data/events.json`: `series` carries 3 distinct names over 8 rows,
 * `summary` carries 4 — and `Parallel Learning for Mathematical Minds` is the older spelling of the
 * Wednesday series, which `data/events.json` itself says (its `2026-11-25` row's `_series` note names the
 * older row as "the same series now appearing under two names", and `2026-12-09` prints the newer one), so
 * it maps to the study-session format rather than becoming a third one.
 */
const SERIES_VOCABULARY = new Map([
  ['Social', ['MPLS Math Club Social', 'MPLS Math Club - Bimonthly Social', 'Matheapolis - Bimonthly Social']],
  ['Study session', ['Common Denominator - Study Session', 'Parallel Learning for Mathematical Minds']],
]);

/** Spelling → label, both normalized, so a re-cased or re-hyphenated source name still lands. */
const LABEL_BY_SOURCE = new Map(
  [...SERIES_VOCABULARY].flatMap(([label, names]) => names.map((name) => [norm(name), label])),
);

/** The label for a source name, or `null` when the site does not define it. */
export const publishedNameOrNull = (name) => LABEL_BY_SOURCE.get(norm(name));

/** The labels the site owns, in the order they are defined, so a report can print the whole vocabulary. */
export const publishedSeriesNames = () => [...SERIES_VOCABULARY.keys()];

/** The label a row prints, or a thrown error naming the string. The build fails here on demand (D339). */
export const publishedName = (row) => {
  const source = String(row?.series || row?.summary || '');
  const label = LABEL_BY_SOURCE.get(norm(source));
  if (!label) {
    throw new Error(
      `Unmapped event name: "${source}" is not in the site's series vocabulary (${publishedSeriesNames().join(', ')}) `
      + 'and cannot reach the page. The site owns the event vocabulary (D339): add the spelling to SERIES_VOCABULARY '
      + 'in src/lib/event-groups.mjs with the format it is, or fix the row in the source that publishes it.',
    );
  }
  return label;
};

/** The venue as one comparable string. `raw` is the organizer's own text, kept verbatim in the feed (D92). */
export const venueKey = (row) => {
  const v = row?.venue ?? {};
  return norm(v.raw || [v.name, v.street, v.city].filter(Boolean).join(' '));
};

/** The calendar date a row sits on — the same accessor `event-window.mjs` uses for its window. */
export const dayOf = (row) => String(row?.start ?? '').slice(0, 10);

/** The three-part key, joined with `|` so a reader can see which part disagreed in a report. */
export const groupKey = (row) => `${dayOf(row)}|${venueKey(row)}|${meetingKind(row)}`;

/** Rows bucketed by that key, in snapshot order, each with its index (a UID is not the identity here: two
 *  rows can share a UID in a broken snapshot, and `check:ics` catches that separately). */
export const groupRows = (rows) => {
  const groups = new Map();
  (Array.isArray(rows) ? rows : []).forEach((row, i) => {
    const key = groupKey(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ row, i });
  });
  return groups;
};

/**
 * The rows a calendar may publish, plus the rows it is superseding and why.
 *
 * Returns `{ rows, dropped }`. `rows` keeps the snapshot's order; `dropped` is a log, one entry per row the
 * publisher will not emit, each naming the UID, the group key that decided it, and the UID that won.
 */
/**
 * The rows the calendar cannot place **at all**: a `start` that is not a real calendar date (**D545**).
 *
 * `2026-13-45` has the shape of a date and no meaning, and every parser here normalises rather than rejects it:
 * `Date.UTC(2026, 12, 45)` is 2027-02-14, so a row like that printed `Feb 14 · Sun` on `/dates` and
 * `DTSTART;TZID=America/Chicago:20261345T180000` in `/events.ics` @measured 2026-12-02 by
 * `npm run demo:calendar-states` (state `bad-date`). One function decides it - `calendarDate` in
 * `event-window.mjs` - and both the page and the feed go through it, so "usable" cannot mean two things.
 */
export const unreadableRows = (rows) =>
  (Array.isArray(rows) ? rows : []).filter((row) => !calendarDate(row?.start));

/**
 * The rows a calendar may publish, plus the rows it is superseding and why.
 *
 * Returns `{ rows, dropped }`. `rows` keeps the snapshot's order; `dropped` is a log, one entry per row the
 * publisher will not emit, each naming the UID, the group key that decided it, and the UID that won.
 */
export const publishableRows = (rows) => {
  const list = (Array.isArray(rows) ? rows : []).filter((row) => calendarDate(row?.start));
  const keep = new Set();
  const dropped = [];
  const nameOf = (m) => m.row.uid ?? `row #${m.i + 1}`;

  // A row whose date is not a date is dropped **on the record**, not silently: `groupRows` keys on `dayOf`, a raw
  // slice, so an unreadable `start` would group under `''` and reach the feed as `DTSTART` with month 13.
  // `isOpen`/`isPast` refuse it on the page side; this is the feed side, and the log names the row so a gate can
  // fail on it rather than a reader having to notice a missing meeting (**D545**).
  for (const row of unreadableRows(rows)) {
    dropped.push({
      uid: row?.uid ?? 'row without a uid',
      group: null,
      kept: [],
      reason: `start ${JSON.stringify(row?.start ?? null)} is not a calendar date (month 1-12, day inside that month) - the row is published nowhere, on the page or in the feed`,
      sequence: Number(row?.sequence ?? 0),
      start: row?.start ?? null,
      summary: row?.summary ?? null,
    });
  }

  for (const [key, members] of groupRows(list)) {
    const live = members.filter((m) => statusOf(m.row) !== 'CANCELLED');
    if (live.length) {
      for (const m of live) keep.add(m.i);
      for (const m of members) {
        if (statusOf(m.row) === 'CANCELLED') {
          dropped.push({
            uid: nameOf(m),
            group: key,
            kept: live.map(nameOf),
            reason: `a live row in the same group (${live.map(nameOf).join(', ')}) supersedes this CANCELLED row`,
            sequence: Number(m.row.sequence ?? 0),
            start: m.row.start ?? null,
            summary: m.row.summary ?? null,
          });
        }
      }
      continue;
    }
    // All CANCELLED: the highest SEQUENCE is the current announcement of the cancellation.
    const best = members.reduce((a, b) =>
      Number(b.row.sequence ?? 0) > Number(a.row.sequence ?? 0) ? b : a,
    );
    keep.add(best.i);
    for (const m of members) {
      if (m.i === best.i) continue;
      dropped.push({
        uid: nameOf(m),
        group: key,
        kept: [nameOf(best)],
        reason: `the group holds only cancellations, so the highest SEQUENCE (${best.row.sequence ?? 0}) is the one published`,
        sequence: Number(m.row.sequence ?? 0),
        start: m.row.start ?? null,
        summary: m.row.summary ?? null,
      });
    }
  }

  return { rows: list.filter((_, i) => keep.has(i)), dropped };
};

/** The published rows only — the shortcut for a caller that does not need the log. */
export const publishableOnly = (rows) => publishableRows(rows).rows;

/**
 * MS53 (S133, D517): the series a published row belongs to, in the vocabulary the page prints.
 *
 * Two callers, one rule (the "one home per rule" rule in AGENTS.md): `src/components/Schedule.astro` uses
 * this to decide which heading a `/dates` row sits under, and `scripts/check-row-groups.mjs` uses it to
 * re-derive the painted groups from the same rows. A gate that grouped by its own string comparison would
 * pass a page whose groups disagree with the resolver's, which is the same defect class as
 * `check:schedule-window` refusing a typed "2 more dates".
 *
 * `title` on an `UpcomingItem` is already the published label (`asUpcomingItems()` puts `publishedName()` in
 * it), so a label that is already in the vocabulary is returned as-is; anything else goes through
 * `publishedName()`, which throws on a name the site does not own (D339) rather than inventing a group.
 */
export const seriesLabel = (row) => {
  const title = String(row?.title ?? '');
  if (SERIES_VOCABULARY.has(title)) return title;
  return publishedName(row);
};

/** Rows bucketed by that label, in first-appearance order, each group carrying the label, a slug for its
 *  heading's `id`, and its rows with their original index (the index `zoneStarts` is keyed on). */
export const seriesGroups = (rows) => {
  const list = Array.isArray(rows) ? rows : [];
  const out = [];
  const byLabel = new Map();
  list.forEach((row, i) => {
    const label = seriesLabel(row);
    if (!byLabel.has(label)) {
      // `norm` collapses to single SPACES, which is fine for comparing strings and useless as an id:
      // `id="series-study session"` is not one token, so `aria-labelledby` would point at nothing.
      byLabel.set(label, { label, slug: norm(label).replace(/ /g, '-'), rows: [] });
      out.push(byLabel.get(label));
    }
    byLabel.get(label).rows.push({ row, i });
  });
  return out;
};
