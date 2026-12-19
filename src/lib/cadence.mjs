/**
 * cadence.mjs — D92's frequency words, in one home, because two programs have to agree about them.
 *
 * `scripts/check-content.mjs` forbids a frequency word on a page unless `src/content.json` names where the
 * claim came from, and whatever writes the snapshot has to say when it is about to create a row whose title
 * carries one (a fetch cannot author a series name, so it copies the organizer's `SUMMARY`; on 2026-11-13
 * that placeholder put "Bimonthly" on `/schedule` twice while the gate printed the hit and passed — D301).
 * The list lived in the gate; a copy of it in the fetcher (`scripts/events-harvest.mjs`, deleted 2026-11-23 under
 * MS42 — the job is `social-event-publisher`'s now) would be two opinions about one rule, and the
 * second opinion is the one that goes stale (D118's "one table" rule, applied to a word list).
 *
 * A word is allowed only when the source **names that word**: naming a different cadence is not a source
 * for this one. `bimonthly` is not covered by a source that says `Monthly`, because the visitor reads a
 * different claim — and because `\bmonthly\b` does not match inside "bimonthly", the comparison cannot pass
 * by accident.
 *
 * Nothing here decides whether a word is *true*. `series.config.mjs` holds the real spacing (two 14-day
 * series, D175) and the calendar software (5.2.4) has no series object at all (D189), so any cadence word on a page is a
 * claim our artifact makes about a rhythm the source cannot confirm.
 */

/* "every other" is in the list as a **gap**, not as a weekday: `rhythmSentence()` in src/lib/rhythm.mjs prints
 * "Every other Saturday" only when the published dates on that weekday are evenly fourteen days apart, and a
 * gap claim is a cadence claim under D92. Without this alternative the phrase would reach a page unchecked —
 * the same hole D301 closed for "Bimonthly". */
/* "twice monthly" was the hole `src/content.json`'s cadence note named on 2026-11-19: the list carried
 * "twice a month" and "bimonthly" but not the operator's own wording, so a page could print the author's
 * phrase while the gate only ever saw the substring "monthly" and called it licensed. MS69 (S156, D550) puts
 * that exact phrase on a calendar surface (`src/components/CalendarAnswer.astro`), so the phrase is in the
 * list now and the source has to name it @measured 2026-12-03 by `npm run check:content:selftest`. */
export const CADENCE =
  /\b(weeklyn?|weekly|monthly|daily|nightly|biweekly|bimonthly|fortnightly|every other week|every other|every week|every month|each week|twice a month|twice monthly|most months)\b/gi;

/** Every cadence word in `text`, lowercased, with how many times it appears. Fresh regex per call: a shared
 *  /g regex carries `lastIndex` between callers, which is how a scanning gate comes to miss the page it saw
 *  last. */
export const cadenceWords = (text) => {
  const hits = new Map();
  for (const m of String(text ?? '').matchAll(new RegExp(CADENCE.source, 'gi'))) {
    const w = m[1].toLowerCase();
    hits.set(w, (hits.get(w) ?? 0) + 1);
  }
  return hits;
};

/** Does `source` name this exact cadence word? Whole-word and case-insensitive: "Monthly is more generally
 *  correct…" names `monthly`, and does not name `bimonthly`. */
export const sourceNamesWord = (source, word) => {
  const escaped = String(word).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`\\b${escaped}\\b`, 'i').test(String(source ?? ''));
};
