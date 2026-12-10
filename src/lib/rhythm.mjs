/**
 * rhythm.mjs — the club's cadence, said in words the site is allowed to say.
 *
 * Why this module exists (round-6 communication review, 2026-11-16, D383). The reviewer's peer table named
 * the missing row as "States a repeatable rhythm — Never stated anywhere", and the letter's own "what to do
 * this week" put stating it second. The repo's rule (D92) is that a **frequency word** may not reach a page
 * unless a source names that exact word, so the honest answer is not "monthly" or "most months" — it is the
 * pattern the calendar file already carries: which weekdays, which hours, which formats. That is derivable
 * from the rows this build publishes, exactly the way `windowSentence` derives the feed's reach from its own
 * `DTSTART`s (D371). A generated sentence cannot go stale with the next harvest; a hand-written one can, and
 * `src/content.json`'s `cadence` slot is the hand-written one that already carries a source for that reason.
 *
 * Two rules the sentence obeys:
 *   1. **A frequency word needs the source that names it.** `src/lib/cadence.mjs`'s list is what
 *      `scripts/check-content.mjs` fails a build on. "Saturdays at noon, Wednesdays at 6 pm" names only the
 *      days, so it needs no cadence source. "Every other Saturday" names a *gap*, which is a cadence claim: it
 *      is printed only when the published rows themselves show the gap, and `cadence.source` names the phrase
 *      (the operator's own ruling, "actual rhythm is ~every other week, occasionally skipped"), so D92 and
 *      D301 are satisfied by the same mechanism that licenses every other frequency word on the site.
 *   2. **Only rows that actually happened or will.** A `STATUS:CANCELLED` row is an announced non-meeting
 *      (D72); deriving the rhythm from it would claim a Saturday noon social the club called off. The
 *      grouping is the same `publishableRows` the feed uses, so one decision decides both surfaces (D264).
 *
 * Node/Vite only, like `event-window.mjs`: no `node:` built-ins, so a plain `node script.mjs` gate can read
 * the same function the page renders (D238's split — a gate that re-implements a rule is the drift it exists
 * to prevent).
 */
import { meetingKind, publishableRows } from './event-groups.mjs';
import { dateOf } from './event-window.mjs';

/** The two formats the site already defines (`SERIES_VOCABULARY` in `src/lib/event-groups.mjs`), in the
 *  lowercase form a sentence uses. A kind outside this table contributes no words, so the rhythm can never
 *  name a meeting type the page does not define. */
const KIND_WORDS = { social: 'a social', study: 'a study session' };

/** 24h start hour → the phrase a person uses for it. Only the hours the club actually uses are named; an
 *  hour outside this table prints the clock, because inventing a nicer word for an hour is inventing a fact. */
const HOUR_WORDS = {
  11: '11 am',
  12: 'noon',
  13: '1 pm',
  17: '5 pm',
  18: '6 pm',
  19: '7 pm',
  20: '8 pm',
};

/** The weekday a row falls on, as a calendar date problem rather than an instant one — the same `Date.UTC`
 *  + `timeZone: 'UTC'` pair `formatDate` and `plainDate` use, so a build on a UTC runner cannot name the
 *  day before the one the organizer wrote (D188).
 *
 *  Exported in W8 (round-11 critique §4, 2026-12-10): `Schedule.astro` reads the weekdays the rendered rows
 *  fall on with the SAME function this module names the claim's weekdays with, so a page cannot call a
 *  Wednesday a Tuesday and keep its cadence row green (one home per rule, D264). */
export const weekdayLong = (isoDate) => {
  const [y, m, d] = String(isoDate ?? '').slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Intl.DateTimeFormat('en-US', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)));
};

/**
 * One entry per weekday the club books, in the order the calendar lists them:
 * `{ weekday, hour, kinds }` — `kinds` being the `meetingKind` values that meet on that day.
 * Rows with no confirmed hour are skipped: an unconfirmed hour is stated as "time not set" on the page
 * (D169/D172), and a rhythm built on an unset hour is a rhythm invented from a gap.
 */
export const rhythmParts = (rows) => {
  const live = publishableRows(Array.isArray(rows) ? rows : []).rows.filter((r) => r.timeConfirmed !== false);
  const byDay = new Map();
  for (const row of live) {
    const day = weekdayLong(dateOf(row));
    const hour = String(row.start ?? '').slice(11, 13);
    if (!day || !hour) continue;
    const entry = byDay.get(day) ?? { weekday: day, hour: Number(hour), kinds: [], dates: [] };
    const kind = meetingKind(row);
    if (!entry.kinds.includes(kind)) entry.kinds.push(kind);
    const iso = String(dateOf(row) ?? '').slice(0, 10);
    if (iso && !entry.dates.includes(iso)) entry.dates.push(iso);
    byDay.set(day, entry);
  }
  return [...byDay.values()].map((entry) => ({ ...entry, gap: dayGap(entry.dates) }));
};

/**
 * How far apart that weekday's meetings actually are, measured in days between consecutive published dates.
 * Returns `{ days, every: true }` only when **every** gap is identical — one date gives no gap, and a run of
 * dates with different spacing (14 then 21, the pattern a skipped night leaves) gives `null`, because an
 * average gap is a frequency the rows do not support. `@measured 2026-11-29` over `data/events.json`: the four
 * Saturdays run 2026-11-07 / 11-21 / 12-05 / 12-19 (14, 14, 14) and the three Wednesdays run 2026-11-11 /
 * 11-25 / 12-09 (14, 14), so both series come out `{ days: 14, every: true }` and the sentence reads "every
 * other". Corroborated, not derived from this function alone: `series.config.mjs` holds two 14-day series
 * (D175) and the organiser's own row titles say "Bimonthly Social".
 */
const dayGap = (dates) => {
  const days = (dates ?? []).map((iso) => {
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return y && m && d ? Date.UTC(y, m - 1, d) : null;
  }).filter((t) => t !== null).sort((a, b) => a - b);
  if (days.length < 2) return null;
  const first = (days[1] - days[0]) / 86400000;
  const every = days.slice(2).every((t, i) => (t - days[i + 1]) / 86400000 === first);
  return every ? { days: first, every: true } : null;
};

/**
 * The sentence itself: `Every other Saturday at noon for a social, every other Wednesday at 6 pm for a study
 * session.` (the two clauses come from `rhythmParts`; the gap clause only appears when the rows prove it).
 *
 * Returns `''` when the calendar holds no live, hour-confirmed row — an empty rhythm renders nothing rather
 * than a claim (record 0010: a hole is a designed state, never a blank and never a failure). With one day it
 * reads as one day; with none it reads as nothing, and the component that prints it is conditional.
 */
/**
 * W8 (round-11 critique §4, 2026-12-10): the stated pause, for the state where the rows the page prints do
 * not back a weekday the ratified claim names. The critique's rule: the rendered `/dates` rows must contain
 * at least one of each weekday the rhythm sentence names within the next 28 days, OR the page must carry a
 * stated pause. The words are composed here because this module already owns the two format names
 * (`KIND_WORDS`) and the weekday naming — a sentence composed in a component is a sentence `check:content`
 * and the copy index cannot trace to a source.
 *
 * The subject is the formats those weekdays actually carry in the published rows (`rhythmParts`), plural,
 * so the pause names the meeting the reader loses rather than "the schedule" in the abstract. The tail is
 * the zero headline's own answer shape — where the next date lands — because that is the fact the pause
 * owes: the state is "between dates", and the next one is posted here and on Meetup.
 */
const SUBJECT_WORDS = { social: 'Socials', study: 'Study sessions' };
export const pauseSentence = (rows, days) => {
  const wanted = new Set(days ?? []);
  const parts = rhythmParts(Array.isArray(rows) ? rows : []);
  const kinds = [...new Set(parts.filter((p) => wanted.has(p.weekday)).flatMap((p) => p.kinds))];
  const subjects = kinds.map((k) => SUBJECT_WORDS[k]).filter(Boolean);
  const subject = subjects.length ? subjects.join(' and ') : 'Dates';
  const tail = kinds.length === 1 ? 'the next one is posted here, and on Meetup' : 'the next dates are posted here, and on Meetup';
  return `${subject} are between dates right now; ${tail}.`;
};

export const rhythmSentence = (rows) => {
  const parts = rhythmParts(rows);
  if (!parts.length) return '';
  // MS49 ask 9 (the operator, 2026-11-29): "the text ... is incorrect, because it's every other saturday,
  // and every other wednesday." A bare plural weekday says the meeting is on that weekday; it does not say
  // how often. When the published dates on a weekday are evenly fourteen days apart the gap is a fact the
  // rows carry, so it is stated; any other spacing keeps the plural form, which claims a day and not a
  // frequency.
  const dayPhrase = (p) => {
    if (p.gap && p.gap.every && p.gap.days === 14) return `every other ${p.weekday}`;
    return p.weekday.endsWith('s') ? p.weekday : `${p.weekday}s`;
  };
  const clause = (p) => {
    const when = HOUR_WORDS[p.hour] ?? `${p.hour} ${p.hour < 12 ? 'am' : 'pm'}`;
    const day = dayPhrase(p);
    // The format words are the two names `event-groups.mjs` already owns (`Social`, `Study session`), so the
    // rhythm sentence cannot invent a third kind of meeting the page never defines.
    const what = p.kinds.map((k) => KIND_WORDS[k] ?? null).filter(Boolean);
    return what.length ? `${day} at ${when} for ${what.join(' or ')}` : `${day} at ${when}`;
  };
  // Capitalise the first letter rather than prepending one: the clauses are lowercase so the join reads as one
  // sentence, and `charAt(0).toUpperCase() + sentence` would print "Eevery".
  const sentence = parts.map(clause).join(', ');
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
};
