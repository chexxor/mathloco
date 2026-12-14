#!/usr/bin/env node
// check:dated-surfaces — the pages that print a calendar date are the ones a ruling names, and a page cannot
// start printing one without joining that list.
//
//   npm run check:dated-surfaces            # over the built dist/client
//   npm run check:dated-surfaces:selftest   # plant each defect, require each to FAIL, with clean controls
//
// Why this gate exists (2026-11-14, the operator's `/join` objective: "/schedule stays the only surface that
// prints dates, and no page grows a second source of truth for links, dates or claims"). Every ruling that put a
// date on the site was made one page at a time (D218 made `/schedule` the page of record; D227 put ONE date and a
// pointer on the homepage), and nothing compared the set of dated surfaces with the set of rulings. A new page
// that prints a date is a second copy of a fact whose source is `data/events.json`, and a copy goes stale on its
// own the day the snapshot moves — the class `check:schedule-window` and `check:rsvp-page` catch only for the
// pages they know. This gate knows every page the build emits, because it walks `dist/client`.
//
// Chrome (2026-11-14, D311; REMOVED 2026-12-14 by operator ruling — the day numeral read as a count, and the
// meeting card at the top of every route carries the same fact): the nav's subordinate date chip no longer
// ships. The chip readers below (nav-date-mismatch, nav-chip-name-thin, nav-names-ended-meeting,
// nav-chip-name-role, and the chip half of next-meeting-mismatch) stay as regression protection: they fire
// only if a nav date ever returns, and then they audit it against the page of record exactly as before. A nav
// date with no handle, or one that disagrees with the schedule, is a second calendar — the thing this gate
// exists to prevent.
//
// What counts as a date: a month-and-day ("Nov 21", "Saturday, Nov 21"), a month-and-day with a year ("Copied from
// the club's own calendar on Nov 13, 2026"), or an ISO date, in text a visitor reads. The year-bearing form was out
// of scope in this gate's first version, on the argument that a provenance stamp is not a schedule date — and the
// 2026-11-14 audit found exactly that hole: `/` still printed "last read Nov 3, 2026" after its card came off, while
// the record said the homepage printed no date. A date a visitor reads is a date; provenance on an unruled page is
// expressed as an age (`ageSince()`), which carries the freshness without the string.
//
// Findings name the fix, not the fact:
//   dated-surface-unruled    this page prints a date and no ruling has put one there
//   dated-surface-unmarked   this page prints a date but carries no `data-date` handle, so no gate can key on it
//   dated-surface-missing    a page on the ruled list is not in the build at all (a deleted route, not a quiet one)
//   next-meeting-mismatch    the home hero's computed next meeting disagrees with the nav chip, or with the
//                            page of record (D340, round-4 §5: "if they disagree, the build fails" — D311's
//                            rule extended to a second surface, which is the brief's wording, not a new gate)
//
// MS77 (S193, D588) added the INSTANT. Every rule above is a rule about dates, and a meeting ends at an hour:
// on the day a meeting is on the page of record keeps that row (D374 keeps a finished-today date so it does not
// vanish mid-day) while the hero and the nav name the NEXT one. Equality with the record's first line is
// therefore no longer the invariant - membership is - and the relative words have to be checked against the
// clock the render used, which scripts/render-snapshot.mjs records as `renderClock` in the snapshot manifest.
//   nav-date-mismatch        (widened 2026-12-06) the chip names a date the page of record does not print at all
//   hero-names-ended-meeting  the hero's own card names a meeting whose settled end has passed while the record
//                             prints a date whose meeting has not - "Next meeting" over a meeting that is over
//   nav-names-ended-meeting   the same lie in the chip
//   hero-title-clock-mismatch  the hero's h2 says "Today's meeting" when its hour has passed, or "Next meeting"
//                             while its hour is still ahead of the render clock
//   relative-word-missing     a card whose meeting is today per the render clock prints no relative word
//   relative-word-stale       the word it prints ("Today" / "Earlier today") disagrees with that relation
//   relative-word-baked       a relative word on a route the manifest says is prerendered: the word is frozen at
//                             build time and outlives the day it describes
//   nav-chip-name-role        the chip's accessible name calls a meeting that is today or over "next meeting"
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { servedRoutes, pageFile, snapshotManifest, manifestPageRoutes, SNAPSHOT_DIR } from '../design/emitted-routes.mjs';
import { resolve, join } from 'node:path';
import { artifactStamp } from '../design/emitted-routes.mjs';
// MS77 (S193, D588): the gate and the component import the SAME relation and the SAME zone, so the word a card
// prints and the word a gate expects are computed by one function rather than two (D264).
import { timeRelation, relativeWord, zoneWall } from '../src/lib/event-window.mjs';
// The zone is read with readFileSync, not imported: `src/lib/events.mjs` imports `data/events.json`, and a plain
// `node` process cannot import JSON (MS42, D264). The fallback is the zone `check:ics`'s tzid rule (D188) keeps
// true in the published feed.
const clubZone = () => {
  try {
    return JSON.parse(readFileSync(resolve('data/events.json'), 'utf8')).calendar?.timezone ?? 'America/Chicago';
  } catch {
    return 'America/Chicago';
  }
};

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const DIST = (() => {
  const i = args.indexOf('--dist');
  return resolve(i < 0 ? 'dist/client' : args[i + 1]);
})();

/** The pages a ruling has given a date to, and the ruling that owns each. Adding a row is the whole act of
 *  putting a date on a new surface, so the diff that prints one has to touch this file and say which decision
 *  allows it. */
export const RULED = new Map([
  ['/dates', "D218 — the page of record: every open date inside the window. Since D306 it was the ONLY one until D374 gave it a sibling `/past`; its route moved from `/schedule` to `/dates` on the round-5 read's Batch D (the nav, the band and the page's own h1 all said `Dates`), and its entry here moved in the same commit that moved the file (D155's rule). The homepage's one-date band was removed on the operator's `/join` objective, and its entry here was deleted in the same commit that stopped printing the date (2026-11-14)."],
  ['/past', "D374 — the page of record for dates that have **finished** (round-5 read Batch D half 2, q24 'Can I look for a specific past meetup?', which was UNANSWERED on every surface the probe read). It is the other half of one calendar: `pastWindow` in src/lib/event-window.mjs keeps a row whose day has finished and that was not announced cancelled, so the cancellations D72 keeps in the data are not painted as meetings that happened. What owns that decision is `scripts/check-rsvp-page.mjs`'s rule 10, which reads the built bytes and refuses a date no row of data/events.json carries, a date still to come, and a cancelled one. Its entry here landed in the SAME commit that emitted the page: a RULED route the build does not emit is `dated-surface-missing`, and the day this page starts listing a date, that date needs a `data-date` handle like every other painted one (D173)."],
  ['/', "D340 — one computed next meeting in the home hero, from the same scheduleWindow(upcoming(), todayIn()) call the nav chip makes (round-4 §5, D-A). This reverses D306's blanket \"`/schedule` is the only surface that prints dates\": D306 removed a band that DUPLICATED the page of record's five dates; this is one date, stated as the answer to \"when is the next meeting?\", and gated against the page of record by `next-meeting-mismatch` so it cannot drift into a second calendar. (`/schedule` in that quote is the route as ruled on 2026-11-14; it is `/dates` now — D373.)"],
  // Round 9 (composition brief 2026-12-09 §4, operator-confirmed goal): one tonal mass per route — the
  // D89 band as the anchor it was reserved to be — carrying the next date, the venue and one
  // accent-on-ink control. `/` draws it as the hero card and `/dates` as the first row's stamp (their
  // rows above); `/join` and `/chat` draw no card, so they carry `Meeting.astro`'s ruled band (round 10 D2 renamed the module).
  // This supersedes the date-FREE half of round 8's D409 for exactly this one band: the band is a teaser
  // for the page of record, computed by the same `headlineMeeting` call the hero and the nav chip make,
  // so it cannot name a date the record does not print — and `check:freshness`'s date-claim pair now
  // holds on both routes with it. The row's handle is `data-surface="meeting"` (round 10 D2 renamed the module; the ruling is round 9 §4).
  ['/join', "Round 9 §4 (composition brief 2026-12-09, operator-confirmed) — the tonal band: the next date, its venue and one accent-on-ink control, from `headlineMeeting(upcoming(), todayIn(), clockNow())` — the hero's own call (D340/MS77). One band, one date, the page of record one click away; the row it points at is ruled above and this row does not widen it."],
  ['/chat', "Round 9 §4 (composition brief 2026-12-09, operator-confirmed) — the tonal band: the next date, its venue and one accent-on-ink control, from `headlineMeeting(upcoming(), todayIn(), clockNow())` — the hero's own call (D340/MS77). Supersedes the date-free half of round 8's D409 for this one band; the rest of the page stays date-free."],
]);

/** ---------- the instrument's own denominator ---------- */
/** Every served route, with its HTML, plus the routes this gate could not read.
 *
 * `/` and `/dates` are Worker-rendered (ADR-0012, **D512**), so the only HTML for them is the render snapshot.
 * When that snapshot is missing or stamped older than the build, `pageFile()` returns null for exactly those two
 * routes: the ruled pages vanish and every other page's nav chip reads as a date with no calendar behind it, so a
 * clean artifact reports six findings (@measured 2026-12-07 by `node scripts/check-dated-surfaces.mjs --selftest`
 * on a tree whose `dist/server/entry.mjs` had been touched after the snapshot was written). A gate that audits six
 * routes and reads four passes by not looking — the same class `check:freshness`'s 5-vs-6-pages reading found
 * (D118, **D586**). So the instrument prints the denominator it searched and refuses a short one instead of
 * printing a verdict. */
const artifactRead = (distDir = DIST, serverEntry = resolve(join(distDir, '..', 'server', 'entry.mjs')), out = SNAPSHOT_DIR) => {
  const pages = [];
  const unreadable = [];
  for (const route of servedRoutes(distDir, out, serverEntry)) {
    const f = pageFile(route, distDir, out);
    if (f && statSync(f).isFile()) pages.push({ route, html: readFileSync(f, 'utf8') });
    else unreadable.push(route);
  }
  const man = snapshotManifest(out);
  return {
    pages,
    unreadable,
    // The refusal names the stamps it compared, so it must compare the ones it READ. Keeping `DIST` here
    // would print the real artifact's stamps while judging a fixture - an instrument that exists to state its
    // denominator cannot state it from a different artifact (**S203**, **D598**).
    distDir, out, entryStamp: artifactStamp(distDir),
    baked: manifestPageRoutes(serverEntry).filter((r) => r.prerender).map((r) => r.route),
    clock: man?.renderClock,
    snapshot: man,
  };
};

/** null when every served route has bytes to audit; otherwise the reason the gate must stop rather than judge. */
const artifactBlocker = (read) => {
  if (!read.unreadable.length) return null;
  const ruledMissing = [...RULED.keys()].filter((r) => read.unreadable.includes(r));
  const snap = read.snapshot;
  const why = !snap
    ? `no render snapshot in ${read.out}`
    : `the snapshot in ${read.out} is stamped ${new Date(snap.artifactStamp).toISOString()} and the artifact's own entry is stamped ${new Date(read.entryStamp).toISOString()} — a snapshot older than the build is a page set the Worker never serves`;
  return `${read.unreadable.length} served route(s) have no readable HTML (${read.unreadable.join(', ')}) because ${why}. ${ruledMissing.length ? `The ruled routes ${ruledMissing.join(', ')} are Worker-rendered (ADR-0012), so their only HTML is that snapshot. ` : ''}Run \`npm run build && npm run render:snapshot\` before this gate; a short denominator is not a clean artifact, it is a blind spot (S203, D598).`;
};

/** A month-and-day a visitor could read, with no year attached. The year is the discriminator: "Nov 21" is a
 *  date on a schedule, "Nov 13, 2026" is a stamp about a source (see the note at the top). */
const DATE_TEXT = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b(?:,?\s*\d{4}\b)?|\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?(?:,?\s*\d{4}\b)?|\b\d{4}-\d{2}-\d{2}\b/;
/** The machine-readable handle `Schedule.astro` and `EventRow.astro` put on every date they paint (D173). */
const DATE_HANDLE = /data-date="\d{4}-\d{2}-\d{2}"/;
/** The nav's subordinate date chip (D311). Its text is chrome, so it is stripped before the prose scan and
 *  audited separately against the page of record. */
const NAV_CHIP = /<span[^>]*data-nav-date="(\d{4}-\d{2}-\d{2})"[^>]*>[\s\S]*?<\/span>/g;
/** The footer's freshness key (MS49, S128, D511, the operator's ask of 2026-11-28: "perhaps we should have a
 *  date the page was last regenerated in the footer"). Like the nav chip it is **chrome**: a date about the
 *  artifact, not a date on the calendar, and the same reasoning that keeps a schedule date off an unruled page
 *  (D218) does not apply to a stamp that names the build. It is stripped before the prose scan and audited on
 *  its own two ways: the handle must be a real ISO calendar date, and it must not be in the future — a build
 *  cannot have happened tomorrow.
 *  `check:freshness` owns the *placement* rules (which page may carry a stamp, where the marker points); this
 *  gate owns only the question "is that date-shaped thing a second calendar or the build's own date?". */
const GENERATED_CHIP = /<span[^>]*data-generated-on="([^"]*)"[^>]*>[\s\S]*?<\/span>/g;
const REBUILT_PHRASE = /\b(rebuilt|generated|built) on\b/i;
/** The hero's computed next-meeting block (D340, round-4 §5). The rule reads the block's opening tag, because
 *  the tag is what carries the handle: a block that claims to be the next meeting without an ISO date on it is
 *  prose wearing a surface name, and no gate could key on it. */
const NEXT_MEETING_TAG = /<div[^>]*data-surface="next-meeting"[^>]*>/;
const ISO_DATE = /\d{4}-\d{2}-\d{2}/;
/** The anchor the chip sits in (D311, and the 2026-11-14 read §2/§5.2). The chip's visible text is the short
 *  form — "21 Nov" — because the measured 320px floor cannot hold the weekday (D311: `Sat 21 Nov` needs 286px
 *  of 276). The weekday has to be in the accessible name, which costs no pixels, or the screen-reader user gets
 *  a bare number with no sentence around it. */
const NAV_ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;
const WEEKDAY = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b/i;

/** ---------- MS77: the instant, read off the artifact (S193, D588) ---------- */
// The hour a card paints, in the shape the reader sees it: `12:00 pm – 1:00 pm Central`. An en dash, a hyphen
// and Astro's `&ndash;` all occur in real artifacts, so all three are accepted rather than one remembered.
const HOUR_SPAN = /(\d{1,2}):(\d{2})\s*(am|pm)\s*(?:\u2013|\u2014|-|&ndash;|&#8211;)\s*(\d{1,2}):(\d{2})\s*(am|pm)/i;
const RELATIVE_WORD = /\b(Today|Earlier today|Yesterday|Tomorrow),/i;
const to24 = (h, m, ap) => `${String(Number(h) % 12 + (String(ap).toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:${m}`;
const decodeEntities = (s) => String(s)
  .replace(/&#39;|&apos;|&#x27;/g, "'").replace(/&quot;|&#34;/g, '"').replace(/&amp;/g, '&')
  .replace(/&ndash;|&#8211;/g, '\u2013').replace(/&mdash;|&#8212;/g, '\u2014').replace(/&rsquo;|&#8217;/g, '\u2019');

/** Every `<time>` a page paints: the date it names, the hour it prints, the relative word in front of it. The
 *  gate reads the hour the card SAYS rather than data/events.json, so the check is the reader's check (D173). */
const clockSurfaces = (html) => [...html.matchAll(/<time\b([^>]*)>([\s\S]*?)<\/time>/g)].map((m) => {
  const date = (m[1].match(/datetime="(\d{4}-\d{2}-\d{2})"/) ?? [])[1] ?? null;
  const text = decodeEntities(m[2].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
  const hour = HOUR_SPAN.exec(text);
  return {
    date,
    text,
    start: hour ? to24(hour[1], hour[2], hour[3]) : null,
    end: hour ? to24(hour[4], hour[5], hour[6]) : null,
    word: (RELATIVE_WORD.exec(text) ?? [])[1] ?? null,
    at: m.index,
  };
});
/** The relation a painted surface has to the render clock, by the one function `EventCard.astro` uses. */
const relationOf = (s, wall) => timeRelation({ date: s.date, time: s.start, endTime: s.end }, wall);
/** The hero's own heading: `/` carries exactly one `data-surface="next-meeting"` (check:card-parity counts it),
 *  so the first labelled h2 after the hero's opening tag is the card's title, not a row's. */
const heroTitle = (html, heroTag) => /<h2[^>]*data-row-label="([^"]*)"/.exec(html.slice(heroTag.index))?.[1] ?? null;
const MONTH_DAY = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b/i;
const attrOf = (attrs, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1] ?? '';

export const visibleText = (html) =>
  html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

const routesUnder = (dir, prefix = '') => {
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) out.push(...routesUnder(full, `${prefix}/${entry.name}`));
    else if (entry.name === 'index.html') out.push(prefix === '' ? '/' : `${prefix}/`.replace(/\/$/, ''));
  }
  return out;
};

/** Pure verdict over `[{route, html}]`, so the selftest plants pages without a build or a disk. */
/** MS77's clock rules (S193, D588): what the surfaces say about the instant the page was rendered.
 *  `wall` is a `YYYY-MM-DDTHH:MM` string in the club's zone, taken from the snapshot manifest's `renderClock`;
 *  `null` means there is no snapshot to key on, and then these rules stay silent rather than guess - a gate that
 *  compares the artifact with the wall clock of the machine running it fails on Friday evening and passes on
 *  Monday morning over the same bytes. `recordRows` is the page of record's own painted clocks: the only place
 *  the site is allowed to say what a meeting's hour is (D218). */
/** The chip's accessible name gives its date a ROLE. "next meeting" beside a meeting the render clock says is
 *  today - or over - is the same lie as a card titled "Next meeting" four hours after the hour ended, and the
 *  name is what a screen-reader user is actually told, so it is checked on every route, baked or not
 *  (MS77, S193, D588). */
const chipRoleFindings = (html, route, wall, recordRows) => {
  const fails = [];
  for (const a of html.matchAll(NAV_ANCHOR)) {
    if (!/data-nav-date="\d{4}-\d{2}-\d{2}"/.test(a[2])) continue;
    const iso = attrOf(a[2], 'data-nav-date');
    const label = attrOf(a[1], 'aria-label');
    if (!/\bnext meeting\b/i.test(label)) continue;
    const row = recordRows.find((s) => s.date === iso);
    if (!row) continue;   // a chip date the record does not print is nav-date-mismatch's job
    const rel = relationOf(row, wall);
    if (rel === 'before' || rel === 'running' || rel === 'ended') {
      fails.push({
        rule: 'nav-chip-name-role',
        detail: `${route}'s nav chip names ${iso} and its accessible name calls it "next meeting", but at the render clock (${wall} in the club's zone) the hour the record prints for that date (${JSON.stringify(row.text)}) is ${rel}. On the meeting's own day the name has to say "meeting", not "next meeting" - the word is the claim (MS77, S193, D588).`,
      });
    }
  }
  return fails;
};

/** A baked route writes its words once, at build time, so a relative word on one outlives its day (S193). */
const bakedWordFindings = (route, surfaces) => {
  const frozen = surfaces.filter((s) => s.word);
  if (!frozen.length) return [];
  return [{
    rule: 'relative-word-baked',
    detail: `${route} is prerendered and paints ${JSON.stringify(frozen[0].word)} in front of ${frozen[0].date}. A baked page writes its words once, at build time: "Today" on a page rendered last Tuesday is the artifact advertising a meeting that is over, with no request left to recompute it. Only a request-rendered route may carry the relative word (MS77, S193, D588).`,
  }];
};

/** Every painted `<time>`: the word in front of its hour has to match the relation that hour has to the clock. */
const wordFindings = (route, surfaces, wall) => {
  const fails = [];
  for (const s of surfaces) {
    if (!s.date) continue;
    const rel = relationOf(s, wall);
    if (!rel) continue;
    const want = relativeWord({ date: s.date, time: s.start, endTime: s.end }, wall);
    if (want && !s.word) {
      fails.push({
        rule: 'relative-word-missing',
        detail: `${route} paints ${JSON.stringify(s.text)} for ${s.date}, and at the render clock (${wall} in the club's zone) that meeting is ${rel}, so the reader gets an hour with no answer to "is it today?". ${rel === 'ended' ? 'The honest label is "Earlier today"' : 'The honest label is "Today"'} - ` + 'relativeWord() in src/lib/event-window.mjs (MS77, S193, D588).',
      });
    } else if (s.word && s.word !== want) {
      fails.push({
        rule: 'relative-word-stale',
        detail: `${route} paints ${JSON.stringify(s.word)} beside ${s.date}, but at the render clock (${wall} in the club's zone) that meeting is ${rel}: ${want ? `the word that fits is ${JSON.stringify(want)}` : 'the date is not today, so no relative word belongs there'}. A card saying "Today" after its hour has passed is the defect MS77 (S193, D588) was opened for.`,
      });
    }
  }
  return fails;
};

/** The hero names a date, paints an hour and claims a role. All three are one fact about one instant. */
const heroClockFindings = (html, route, wall, surfaces, recordRows) => {
  const fails = [];
  const heroTag = NEXT_MEETING_TAG.exec(html);
  if (!heroTag) return fails;
  const heroDate = ISO_DATE.exec(heroTag[0])?.[0] ?? null;
  const heroClock = heroDate ? surfaces.find((s) => s.date === heroDate) ?? null : null;
  if (!heroClock) return fails;
  const rel = relationOf(heroClock, wall);
  const title = heroTitle(html, heroTag);
  const isToday = rel === 'before' || rel === 'running';
  if (title && ((title === "Today's meeting" && !isToday) || (title === 'Next meeting' && isToday))) {
    fails.push({
      rule: 'hero-title-clock-mismatch',
      detail: `${route}'s hero card is titled ${JSON.stringify(title)} while its own printed hour (${JSON.stringify(heroClock.text)}) is ${rel} at the render clock (${wall}). On the meeting's own day the role is "Today's meeting"; once its settled end has passed the hero names the next date (MS77, S193, D588).`,
    });
  }
  if (rel === 'ended') {
    const later = recordRows.filter((s) => s.date && s.date !== heroDate && relationOf(s, wall) !== 'ended');
    if (later.length) {
      fails.push({
        rule: 'hero-names-ended-meeting',
        detail: `${route}'s hero names ${heroDate}, whose printed hour (${JSON.stringify(heroClock.text)}) has passed at the render clock (${wall}), while the page of record prints ${later.map((s) => s.date).join(', ')} whose meetings have not ended. "Next meeting" over a meeting that is over is a second calendar wearing a bolder hat (D340) and the exact lie MS77 (S193, D588) is about.`,
      });
    }
  }
  return fails;
};

/** The chip carries no hour of its own, so its meeting is the one the record paints for that date. */
const chipClockFindings = (html, route, wall, recordRows) => {
  const fails = [];
  for (const chip of [...html.matchAll(NAV_CHIP)].map((m) => m[1])) {
    const row = recordRows.find((s) => s.date === chip);
    if (!row) continue;
    const rel = relationOf(row, wall);
    if (rel !== 'ended') continue;
    const later = recordRows.filter((s) => s.date && s.date !== chip && relationOf(s, wall) !== 'ended');
    if (later.length) {
      fails.push({
        rule: 'nav-names-ended-meeting',
        detail: `${route}'s nav chip names ${chip}, whose printed hour on the page of record (${JSON.stringify(row.text)}) has passed at the render clock (${wall}), while that page prints ${later.map((s) => s.date).join(', ')} still to come. The chip is chrome read by visitors who never open /dates (D311), so a chip pointing at a finished meeting is a date the nav cannot back up (MS77, S193, D588).`,
      });
    }
  }
  return fails;
};

const clockFindings = (html, route, wall, baked, recordRows) => {
  if (!wall) return [];
  const surfaces = clockSurfaces(html);
  const fails = chipRoleFindings(html, route, wall, recordRows);
  if (baked) return fails.concat(bakedWordFindings(route, surfaces));
  return fails.concat(wordFindings(route, surfaces, wall), heroClockFindings(html, route, wall, surfaces, recordRows), chipClockFindings(html, route, wall, recordRows));
};

export const datedSurfaceFindings = (pages, ruled = RULED, clock = {}) => {
  const fails = [];
  const dated = [];
  const wall = clock.wall ?? (clock.instant ? zoneWall(new Date(clock.instant), clubZone()) : null);
  const baked = new Set(clock.baked ?? []);
  // What the page of record actually prints, in document order. The nav chip is judged against this, not
  // against a clock: a gate that re-derived "today" would disagree with the build on the other side of
  // midnight, and the rule we can prove is that the two surfaces agree.
  const record = pages.find((p) => p.route === '/dates');
  const recordDates = record ? [...record.html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]) : [];
  const recordRows = record ? clockSurfaces(record.html) : [];
  for (const { route, html } of pages) {
    const chips = [...html.matchAll(NAV_CHIP)].map((m) => m[1]);
    const chromeStripped = html.replace(NAV_CHIP, ' ');
    if (chips.length) {
      if (recordDates.length === 0) {
        fails.push({
          rule: 'nav-date-with-no-dates',
          detail: `${route}'s nav carries data-nav-date="${chips[0]}" but /dates prints no date at all (an empty calendar is a designed state, D311). Drop the chip in the frontmatter — it is derived from the same window call, so an empty page means an empty chip.`,
        });
      } else if (!recordDates.includes(chips[0])) {
        fails.push({
          rule: 'nav-date-mismatch',
          detail: `${route}'s nav says the next date is ${chips[0]} and the page of record prints none of ${recordDates.join(', ')}. The chip has to be one of the dates the record actually paints (D311); MS77 (S193, D588) widened "equals the first line" to "is a line of the record" precisely because a finished-today row stays on /dates while the headline moves on to the next date.`,
        });
      }
    } else if (/data-nav-date="[^"]*"/.test(html)) {
      fails.push({
        rule: 'nav-date-unhandled',
        detail: `${route}'s nav prints a date whose element carries no ISO handle, so no gate can compare it with the schedule page. Give the chip data-nav-date="YYYY-MM-DD".`,
      });
    }
    // The chip's accessible name (S041/S040 chrome rule): a sentence, not a bare label or a bare number.
    for (const a of html.matchAll(NAV_ANCHOR)) {
      if (!/data-nav-date="\d{4}-\d{2}-\d{2}"/.test(a[2])) continue;
      const label = attrOf(a[1], 'aria-label');
      if (!label || !WEEKDAY.test(label) || !MONTH_DAY.test(label)) {
        fails.push({
          rule: 'nav-chip-name-thin',
          detail: `${route}'s nav chip carries a date but its accessible name is ${label ? `"${label}"` : 'nothing'} — the visible chip is the short form (D311), so the weekday and the month-and-day have to be in the aria-label, e.g. "Dates, next meeting Saturday, Nov 21".`,
        });
      }
    }
    // D340 (round-4 §5, decision D-A): the home hero now ANSWERS "when is the next meeting?" instead of
    // pointing at the page that does. Two surfaces claiming to be "the next one" is the same second-calendar
    // defect D311 was built for, so the chip's rule extends here: hero, chip and the page of record name one
    // date, and a hero that disagrees is a build failure rather than a visitor meeting two answers.
    const heroTag = NEXT_MEETING_TAG.exec(html);
    if (heroTag) {
      const heroDate = ISO_DATE.exec(heroTag[0])?.[0];
      if (!heroDate) {
        fails.push({
          rule: 'next-meeting-mismatch',
          detail: `${route}'s hero opens a data-surface="next-meeting" block whose element carries no ISO date, so the block claims a date a visitor can read and nothing can compare. Put data-date="YYYY-MM-DD" on the block element (D173), the same handle the rows carry.`,
        });
      } else if (chips.length && chips[0] !== heroDate) {
        fails.push({
          rule: 'next-meeting-mismatch',
          detail: `${route}'s hero says the next meeting is ${heroDate} while the same page's nav chip says ${chips[0]}. The brief's rule for this pair is that disagreeing fails the build (D340, extending D311): both come from the one scheduleWindow(upcoming(), todayIn()) call, so one of them is not coming from it.`,
        });
      } else if (!recordDates.includes(heroDate)) {
        fails.push({
          rule: 'next-meeting-mismatch',
          detail: `${route}'s hero says the next meeting is ${heroDate} and the page of record prints none of ${recordDates.join(', ') || 'no date at all'}. The hero must be one of the dates the record paints (D340); MS77 (S193, D588) widened "the first line" to "a line of the record" because the headline is the first date whose meeting has not ended, and a finished-today row stays on /dates (D374).`,
        });
      }
    }
    // The footer key, audited as chrome.
    const generated = [...html.matchAll(GENERATED_CHIP)].map((m) => m[1]);
    if (generated.length) {
      for (const g of generated) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(g) || Number.isNaN(Date.parse(g))) {
          fails.push({ rule: 'generated-date-invalid', detail: `${route}'s footer stamps the page as generated on ${JSON.stringify(g)} — data-generated-on must be an ISO calendar date (YYYY-MM-DD), the same form every date handle on this site uses (D173).` });
        } else if (Date.parse(g) > Date.now()) {
          fails.push({ rule: 'generated-date-future', detail: `${route}'s footer says this page was rebuilt on ${g}, which is later than the build that produced it. A regeneration date in the future is the artifact claiming a fact it has not earned.` });
        }
      }
    } else if (REBUILT_PHRASE.test(visibleText(html))) {
      fails.push({ rule: 'generated-date-unhandled', detail: `${route}'s footer says the page was rebuilt or generated on a date, and no element carries data-generated-on. The prose is the reader's answer and the handle is the gate's (D173): a date with no handle is one no detector can check.` });
    }
    // MS77's clock rules, read from the same bytes the prose scan reads (S193, D588).
    fails.push(...clockFindings(html, route, wall, baked.has(route), recordRows));
    const text = visibleText(chromeStripped.replace(GENERATED_CHIP, ' '));
    const m = DATE_TEXT.exec(text);
    if (!m) continue;
    dated.push({ route, sample: m[0] });
    if (!ruled.has(route)) {
      fails.push({
        rule: 'dated-surface-unruled',
        detail: `${route} prints the date "${m[0]}" and no ruling has put a date on it. Either remove it — /dates is the page of record (D218) — or add it to RULED in this file with the decision that allows it.`,
      });
      continue;
    }
    if (!DATE_HANDLE.test(html)) {
      fails.push({
        rule: 'dated-surface-unmarked',
        detail: `${route} prints the date "${m[0]}" with no data-date handle. Every painted date carries the handle (D173) so check:rsvp-page and this gate can key on it; a text-only date is one no gate can find.`,
      });
    }
  }
  // A ruled page that prints NO date is legitimate: an upcoming-only calendar is empty some weeks (record 0010's
  // designed empty state), and the 2026-11-14 audit found this rule calling that state a spent allowlist entry. What
  // is not legitimate is a ruled ROUTE disappearing from the build, which is what this checks instead.
  for (const [route, why] of ruled) {
    if (!pages.some((p) => p.route === route)) {
      fails.push({
        rule: 'dated-surface-missing',
        detail: `${route} is on the ruled list ("${why}") and the build emits no such page. Move the ruling with the page, or delete the row.`,
      });
    }
  }
  return { fails, dated };
};

if (selftest) {
  const FIX = resolve('.design', 'tmp-dated-surfaces');
  rmSync(FIX, { recursive: true, force: true });
  mkdirSync(FIX, { recursive: true });
  // The fixture rulings key on the LIVE RULED routes, not on the older ones: D373 moved the page of
  // record from `/schedule` to `/dates` on 2026-11-16, and a fixture keyed to the old route starts
  // failing for the wrong reason the day the live rule moves (D155's rule, applied to fixtures).
  const ruled = new Map([['/dates', 'fixture: the page of record']]);
  // D340 puts ONE computed date on home, so the fixture's home page needs a ruling of its own; cases that
  // paint a hero pass this map instead of the unruled one, which is what the real RULED row says.
  const heroRuled = new Map([['/dates', 'fixture: the page of record'], ['/', 'fixture: D340 puts one computed date on home']]);
  const page = (body) => `<html><body>${body}</body></html>`;
  // MS77's plantings (S193, D588) need a clock and a card, so they are written in the shape the artifact has:
  // a surface with data-date, a <time> printing the hour, and the relative word in front of it.
  const HOUR = '12:00 pm \u2013 1:00 pm Central';
  const HOUR9 = '6:00 pm \u2013 8:00 pm Central';
  const rowCard = (date, hour, word = null) => `<li data-surface="row" data-date="${date}"><time datetime="${date}">${word ? `${word}, ` : ''}${hour}</time></li>`;
  const heroCard = (date, hour, word = null, title = 'Next meeting') => `<div data-surface="next-meeting" data-date="${date}"><p><time datetime="${date}">${word ? `${word}, ` : ''}${hour}</time></p><h2 data-row-label="${title}">${title}</h2></div>`;
  const WIDE = (iso) => { const d = new Date(iso + 'T12:00:00Z'); return `${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()]}, ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]} ${d.getUTCDate()}`; };
  const chip = (iso, text, role = 'next meeting') => `<a href="/dates" aria-label="Dates ${text}, ${role} ${WIDE(iso)}">Dates <span data-nav-date="${iso}"> ${text}</span></a>`;
  // MS77's plantings name the clock state the objective asks for. `instant` is what the render manifest
  // records (UTC); the gate converts it into the club's zone with the same `zoneWall()` the page uses, so a
  // fixture that reads correctly on the wall clock but wrongly on UTC is caught by the DST case.
  const beforeStart = { instant: '2026-12-05T17:00:00Z' };  // 11:00 Central: the hour has not arrived
  const running = { instant: '2026-12-05T18:30:00Z' };      // 12:30 Central: the meeting is in progress
  const afterEnd = { instant: '2026-12-05T19:00:00Z' };     // 13:00 Central: the settled end has passed
  const pastMidnight = { instant: '2026-12-06T06:00:00Z' }; // 00:00 Central on 6 Dec: 5 Dec is yesterday
  const recordOf = () => [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Earlier today')}${rowCard('2026-12-09', HOUR9)}</ul>`) }];
  const home = page('<p class="italic">Nov 21</p><div data-date="2026-11-21">MPLS Math Club Social</div>');
  const schedule = page('<ul><li data-date="2026-11-21">Saturday, Nov 21 — MPLS Math Club Social</li></ul>');
  // The denominator guard, planted rather than asserted (S203, D598). `/` and `/dates` are Worker-rendered
  // (ADR-0012), so their only HTML is the render snapshot; when that snapshot is missing or stamped older than
  // the build, the two ruled routes disappear and every other page's nav chip reads as a date with no calendar
  // behind it. A fixture dist whose manifest names both routes proves both halves: with no snapshot the
  // instrument must REFUSE and name the routes; with a snapshot stamped from its own entry it must read clean.
  const plantArtifact = (stampDelta) => {
    const ad = resolve(FIX, 'artifact');
    const entry = resolve(ad, 'server', 'entry.mjs');
    mkdirSync(resolve(ad, 'client', 'chat'), { recursive: true });
    mkdirSync(resolve(ad, 'server'), { recursive: true });
    mkdirSync(resolve(ad, 'snap'), { recursive: true });
    writeFileSync(entry, 'const manifest = deserializeManifest({"routes":[{"route":"/","type":"page","prerender":false},{"route":"/dates","type":"page","prerender":false},{"route":"/chat","type":"page"}]});');
    writeFileSync(resolve(ad, 'client', 'chat', 'index.html'), page('<p>What people said this week</p>'));
    if (stampDelta !== null) {
      writeFileSync(resolve(ad, 'snap', 'manifest.json'), JSON.stringify({
        renderClock: '2026-12-07T12:00:00Z',
        artifactStamp: statSync(entry).mtimeMs + stampDelta,
        routes: [{ route: '/', status: 200 }, { route: '/dates', status: 200 }],
      }));
      writeFileSync(resolve(ad, 'snap', 'index.html'), page('<div data-surface="next-meeting" data-date="2026-12-09"><p><time datetime="2026-12-09">Next meeting: Wednesday, Dec 9</time></p></div>'));
      writeFileSync(resolve(ad, 'snap', 'dates.html'), schedule);
    }
    return artifactRead(resolve(ad, 'client'), entry, resolve(ad, 'snap'));
  };
  const art = artifactRead();
  const artBlock = artifactBlocker(art);
  const gNoSnap = plantArtifact(null);
  const gStale = plantArtifact(-60000);   // the snapshot predates the build: the exact condition that made this
  const gFresh = plantArtifact(0);        // gate cry "ruled route missing" about a clean artifact (S203, D598)
  const gBlock = artifactBlocker(gNoSnap);
  const staleBlock = artifactBlocker(gStale);
  // The stale refusal must quote the FIXTURE's two stamps, not the real dist's: 60,000ms apart, exactly as
  // planted, or the instrument is printing a denominator it never read.
  // gStale.entryStamp is the fixture entry as artifactRead() saw it; taking the mtime here would read the
  // entry gFresh re-wrote one line later.
  const fixtureEntry = gStale.entryStamp;
  const guardRefuse = !!gBlock && gNoSnap.unreadable.join(',') === '/,/dates' && /render snapshot/.test(gBlock);
  const guardStale = !!staleBlock && gStale.unreadable.join(',') === '/,/dates' && /older than the build/.test(staleBlock)
    && staleBlock.includes(new Date(fixtureEntry - 60000).toISOString()) && staleBlock.includes(new Date(fixtureEntry).toISOString());
  const guardFresh = !artifactBlocker(gFresh) && gFresh.pages.length === 3 && gFresh.clock === '2026-12-07T12:00:00Z';
  const cases = [
    { name: 'clean control: the page of record prints dates with handles', pages: [{ route: '/', html: page('<p>See the schedule</p>') }, { route: '/dates', html: schedule }, { route: '/join', html: page('<p>Ways in</p>') }], want: [] },
    { name: 'a page that is not ruled starts printing a date', pages: [{ route: '/', html: page('<p>See the schedule</p>') }, { route: '/dates', html: schedule }, { route: '/chat', html: page('<p>Come on Nov 21</p><div data-date="2026-11-21"></div>') }], want: ['dated-surface-unruled'] },
    { name: 'the homepage starts printing a date again', pages: [{ route: '/', html: home }, { route: '/dates', html: schedule }], want: ['dated-surface-unruled'] },
    { name: 'a ruled page prints a date with no handle', pages: [{ route: '/dates', html: page('<p>Nov 21</p>') }], want: ['dated-surface-unmarked'] },
    // An empty calendar is a designed state, not a spent allowlist row (2026-11-14 audit's third finding).
    { name: 'a ruled page with an empty calendar stays green', pages: [{ route: '/', html: page('<p>See the schedule</p>') }, { route: '/dates', html: page('<p>No date is on the calendar yet.</p>') }], want: [] },
    { name: 'a ruled route missing from the build', pages: [{ route: '/', html: page('<p>See the schedule</p>') }], want: ['dated-surface-missing'] },
    // The discriminator: a provenance stamp carries a year and is not a schedule date (D276).
    // The hole the 2026-11-14 audit found: a year-bearing provenance stamp is still a date a visitor reads, so an
    // unruled page that prints one fails. The ruled page may carry its own stamp.
    { name: 'a year-bearing provenance stamp on an unruled page', pages: [{ route: '/dates', html: schedule }, { route: '/chat', html: page('<p>Copied from the club\u2019s own calendar on Nov 13, 2026</p>') }], want: ['dated-surface-unruled'] },
    { name: 'clean control: an age is not a date', pages: [{ route: '/dates', html: schedule }, { route: '/', html: page('<p>last read 11 days ago</p>') }], want: [] },
    { name: 'clean control: a date inside an HTML comment is not painted', pages: [{ route: '/dates', html: schedule }, { route: '/join', html: page('<!-- measured Nov 21 --><p>Ways in</p>') }], want: [] },
    // D311: the nav chip is chrome, and its whole legitimacy is that it copies the page of record.
    { name: 'clean control: the nav chip repeats the page of record\u2019s first date', pages: [{ route: '/', html: page('<header><a href="/dates" aria-label="Dates, next meeting Saturday, Nov 21">Dates <span data-nav-date="2026-11-21">21 Nov</span></a></header>') }, { route: '/dates', html: schedule }], want: [] },
    { name: 'the nav chip disagrees with the schedule page', pages: [{ route: '/', html: page('<a href="/dates" aria-label="Dates, next meeting Saturday, Dec 5">Dates <span data-nav-date="2026-12-05">5 Dec</span></a>') }, { route: '/dates', html: schedule }], want: ['nav-date-mismatch'] },
    { name: 'a nav chip whose accessible name is the bare label', pages: [{ route: '/', html: page('<a href="/dates" aria-label="Dates">Dates <span data-nav-date="2026-11-21">21 Nov</span></a>') }, { route: '/dates', html: schedule }], want: ['nav-chip-name-thin'] },
    { name: 'a nav chip with no accessible name of its own', pages: [{ route: '/', html: page('<a href="/dates">Dates <span data-nav-date="2026-11-21">21 Nov</span></a>') }, { route: '/dates', html: schedule }], want: ['nav-chip-name-thin'] },
    { name: 'a nav chip whose name has the day but not the weekday', pages: [{ route: '/', html: page('<a href="/dates" aria-label="Dates, next meeting Nov 21">Dates <span data-nav-date="2026-11-21">21 Nov</span></a>') }, { route: '/dates', html: schedule }], want: ['nav-chip-name-thin'] },
    { name: 'a nav date written as bare prose with no chip element', pages: [{ route: '/', html: page('<a href="/dates">Dates 21 Nov</a>') }, { route: '/dates', html: schedule }], want: ['dated-surface-unruled'] },
    // The chip's element must be the one the gate can read: an attribute on the wrong element carries the date
    // without the handle, so no gate can compare it with the schedule page (D311).
    { name: 'a nav date whose element has the attribute but is not the chip shape', pages: [{ route: '/', html: page('<a href="/dates" aria-label="Dates, next meeting Saturday, Nov 21">Dates <div data-nav-date="2026-11-21" class="chip">the next one</div></a>') }, { route: '/dates', html: schedule }], want: ['nav-date-unhandled'] },
    { name: 'a nav chip while the calendar is empty', pages: [{ route: '/', html: page('<a href="/dates" aria-label="Dates, next meeting Saturday, Nov 21">Dates <span data-nav-date="2026-11-21">21 Nov</span></a>') }, { route: '/dates', html: page('<p>No date is on the calendar yet.</p>') }], want: ['nav-date-with-no-dates'] },
    // D340 (round-4 §5): the hero block is a second surface for the next date, and it must agree.
    { name: 'clean control: the hero, the chip and the record name one date', ruled: heroRuled, pages: [{ route: '/', html: page('<div data-surface="next-meeting" data-date="2026-11-21"><p><time datetime="2026-11-21">Next meeting: Saturday, Nov 21</time></p></div><a href="/dates" aria-label="Dates, next meeting Saturday, Nov 21">Dates <span data-nav-date="2026-11-21">21 Nov</span></a>') }, { route: '/dates', html: schedule }], want: [] },
    { name: 'the hero states a date the page of record does not print first', ruled: heroRuled, pages: [{ route: '/', html: page('<div data-surface="next-meeting" data-date="2026-12-05"><p><time datetime="2026-12-05">Next meeting: Wednesday, Dec 5</time></p></div>') }, { route: '/dates', html: schedule }], want: ['next-meeting-mismatch'] },
    { name: 'the hero and the nav chip disagree on the next meeting', ruled: heroRuled, pages: [{ route: '/', html: page('<div data-surface="next-meeting" data-date="2026-11-21"><p><time datetime="2026-11-21">Next meeting: Saturday, Nov 21</time></p></div><a href="/dates" aria-label="Dates, next meeting Wednesday, Dec 5">Dates <span data-nav-date="2026-12-05">5 Dec</span></a>') }, { route: '/dates', html: page('<ul><li data-date="2026-12-05">Wednesday, Dec 5 — Study session</li></ul>') }], want: ['next-meeting-mismatch'] },
    { name: 'a hero block whose element carries no date handle', ruled: heroRuled, pages: [{ route: '/', html: page('<div data-surface="next-meeting"><p><time datetime="2026-11-21">Next meeting: Saturday, Nov 21</time></p></div>') }, { route: '/dates', html: schedule }], want: ['next-meeting-mismatch', 'dated-surface-unmarked'] },
    // MS49 (S128, D511): the footer's regeneration date is chrome, so it must not read as a second calendar —
    // and the handle is what makes it checkable rather than prose.
    { name: 'clean control: the footer key on an unruled page is chrome, not a calendar', pages: [{ route: '/dates', html: schedule }, { route: '/chat', html: page('<p>What people said this week</p><p id="data-note">This page was rebuilt on <span data-generated-on="2026-11-28">Nov 28, 2026</span>. The * beside a date means the club\u2019s own schedule is where it came from.</p>') }], want: [] },
    { name: 'a footer that says "rebuilt on" with no handle', pages: [{ route: '/dates', html: schedule }, { route: '/chat', html: page('<p>This page was rebuilt on Nov 28, 2026.</p>') }], want: ['generated-date-unhandled', 'dated-surface-unruled'] },
    { name: 'a regeneration date that is not an ISO calendar date', pages: [{ route: '/dates', html: schedule }, { route: '/join', html: page('<p>Ways in</p><p id="data-note">This page was rebuilt on <span data-generated-on="28 Nov 2026">28 Nov 2026</span>.</p>') }], want: ['generated-date-invalid'] },
    { name: 'a regeneration date in the future', pages: [{ route: '/dates', html: schedule }, { route: '/join', html: page('<p>Ways in</p><p id="data-note">This page was rebuilt on <span data-generated-on="2030-01-01">Jan 1, 2030</span>.</p>') }], want: ['generated-date-future'] },
    // ---------- MS77 (S193, D588): the instant, not just the date ----------
    { name: 'clean control: the meeting-day render says exactly what the clock says', clock: afterEnd, pages: [{ route: '/', html: page(heroCard('2026-12-09', HOUR9) + chip('2026-12-09', '9 Dec')) }, ...recordOf()], want: [] },
    { name: 'clean control: before the hour, the word is "Today"', clock: beforeStart, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Today')}</ul>`) }], want: [] },
    { name: 'the meeting is on today and the card says nothing (relative-word-missing)', clock: beforeStart, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR)}</ul>`) }], want: ['relative-word-missing'] },
    { name: 'the meeting is running and the card already says "Earlier today" (relative-word-stale)', clock: running, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Earlier today')}</ul>`) }], want: ['relative-word-stale'] },
    { name: 'the hour has passed and the card still says "Today" (relative-word-stale)', clock: afterEnd, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Today')}</ul>`) }], want: ['relative-word-stale'] },
    { name: "the midnight edge: yesterday's meeting is not 'earlier today' (relative-word-stale)", clock: pastMidnight, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Earlier today')}</ul>`) }], want: ['relative-word-stale'] },
    { name: 'clean control: at midnight nothing claims today', clock: pastMidnight, pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR)}</ul>`) }], want: [] },
    { name: "the DST edge: 04:30Z on 8 March is 22:30 on 7 March in the club's zone (relative-word-stale)", clock: { instant: '2026-03-08T04:30:00Z' }, pages: [{ route: '/dates', html: page('<ul>' + rowCard('2026-03-08', '7:00 pm \u2013 9:00 pm Central', 'Today') + '</ul>') }], want: ['relative-word-stale'] },
    { name: 'clean control: the DST row says nothing on the evening before', clock: { instant: '2026-03-08T04:30:00Z' }, pages: [{ route: '/dates', html: page('<ul>' + rowCard('2026-03-08', '7:00 pm \u2013 9:00 pm Central') + '</ul>') }], want: [] },
    { name: 'the hero names a meeting whose hour has passed while a later one is open (hero-names-ended-meeting)', clock: afterEnd, pages: [{ route: '/', html: page(heroCard('2026-12-05', HOUR, 'Earlier today')) }, ...recordOf()], want: ['hero-names-ended-meeting'] },
    { name: 'clean control: the hero moved to the date that has not ended', clock: afterEnd, pages: [{ route: '/', html: page(heroCard('2026-12-09', HOUR9) + chip('2026-12-09', '9 Dec')) }, ...recordOf()], want: [] },
    { name: 'the nav chip points at the meeting that finished today (nav-names-ended-meeting)', clock: afterEnd, pages: [{ route: '/chat', html: page(chip('2026-12-05', 'Today', 'meeting')) }, ...recordOf()], want: ['nav-names-ended-meeting'] },
    { name: 'the chip calls a meeting that is TODAY "next meeting" (nav-chip-name-role)', clock: beforeStart, pages: [{ route: '/', html: page(chip('2026-12-05', 'Today', 'next meeting')) }, { route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Today')}</ul>`) }], want: ['nav-chip-name-role'] },
    { name: 'the chip calls a meeting that is over "next meeting" (nav-chip-name-role)', clock: afterEnd, pages: [{ route: '/', html: page(chip('2026-12-05', 'Earlier today', 'next meeting')) }, ...recordOf()], want: ['nav-chip-name-role', 'nav-names-ended-meeting'] },
    { name: 'clean control: the chip says "meeting" on the meeting\u2019s own day', clock: beforeStart, pages: [{ route: '/', html: page(chip('2026-12-05', 'Today', 'meeting')) }, { route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Today')}</ul>`) }], want: [] },
    { name: "the hero card is titled 'Next meeting' on the meeting's own day (hero-title-clock-mismatch)", clock: beforeStart, pages: [{ route: '/', html: page(heroCard('2026-12-05', HOUR, 'Today')) }, { route: '/dates', html: page(`<ul>${rowCard('2026-12-05', HOUR, 'Today')}</ul>`) }], want: ['hero-title-clock-mismatch'] },
    { name: 'a relative word on a prerendered route (relative-word-baked)', clock: afterEnd, baked: ['/chat'], pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-09', HOUR9)}</ul>`) }, { route: '/chat', html: page('<p>What people said this week</p>' + rowCard('2026-12-05', HOUR, 'Today')) }], want: ['relative-word-baked'] },
    { name: 'clean control: a baked route carries no relative word', clock: afterEnd, baked: ['/chat'], pages: [{ route: '/dates', html: page(`<ul>${rowCard('2026-12-09', HOUR9)}</ul>`) }, { route: '/chat', html: page('<p>What people said this week</p>') }], want: [] },
    { name: "the no-upcoming-rows fallback: the page still calls a finished date today's meeting", clock: { instant: '2027-01-01T17:00:00Z' }, pages: [{ route: '/', html: page(heroCard('2026-12-05', HOUR, 'Earlier today', "Today's meeting")) }, { route: '/dates', html: page('<p>The club keeps its dates in its own groups.</p>') }], want: ['hero-title-clock-mismatch', 'relative-word-stale', 'next-meeting-mismatch'] },
    { name: 'clean control: the empty window with no card and no chip', clock: { instant: '2027-01-01T17:00:00Z' }, pages: [{ route: '/', html: page('<div data-surface="no-next-meeting"><p>The club keeps its dates in its own groups.</p></div>') }, { route: '/dates', html: page('<p>The club keeps its dates in its own groups.</p>') }], want: [] },
    { name: 'a chip naming a date the record does not print at all (nav-date-mismatch)', clock: afterEnd, pages: [{ route: '/join', html: page(chip('2026-12-12', '12 Dec')) }, ...recordOf()], want: ['nav-date-mismatch'] },
    { name: "clean control: a chip naming a later date while today's finished row is still on the page", clock: afterEnd, pages: [{ route: '/dates', html: page(chip('2026-12-09', '9 Dec') + `<ul>${rowCard('2026-12-05', HOUR, 'Earlier today')}${rowCard('2026-12-09', HOUR9)}</ul>`) }], want: [] },
    // The shipped artifact, as it stands, is the control that proves the new rules are not always red — and it
    // is read through the SAME helper the real run uses, so a short denominator cannot hide here (S203, D598).
    ...(artBlock ? [] : [{ name: 'clean control: the shipped artifact with its own render clock', ruled: RULED, clock: { instant: art.clock }, baked: art.baked, pages: art.pages, want: [] }]),
  ];
  let bad = 0;
  for (const c of cases) {
    const got = datedSurfaceFindings(c.pages, c.ruled ?? ruled, { instant: c.clock?.instant, baked: c.baked ?? [] }).fails.map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = miss.length === 0 && extra.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(62)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  // The parser the real run uses must be the one the fixtures were read by.
  const dir = resolve(FIX, 'walk', 'dates');
  mkdirSync(dir, { recursive: true });
  writeFileSync(resolve(FIX, 'walk', 'index.html'), home);
  writeFileSync(resolve(dir, 'index.html'), schedule);
  const routes = routesUnder(resolve(FIX, 'walk')).sort();
  const walkOk = routes.join(',') === '/,/dates';
  console.log(`${walkOk ? 'ok   walked' : 'FAIL walked'}  the route walker reads index.html as "/" and a directory as its route   ${routes.join(',')}`);
  if (!walkOk) bad++;
  console.log(`${guardRefuse ? 'ok   guard' : 'FAIL guard'}  a served route with no file and no snapshot is refused by name, not judged   ${guardRefuse ? 'refused: ' + gNoSnap.unreadable.join(', ') : gBlock ? 'refused the wrong routes' : 'no refusal at all'}`);
  console.log(`${guardStale ? 'ok   guard' : 'FAIL guard'}  a snapshot stamped older than the build is refused by the same denominator, quoting the stamps it compared   ${guardStale ? 'refused: ' + gStale.unreadable.join(', ') + ' - ' + new Date(fixtureEntry - 60000).toISOString() + ' vs ' + new Date(fixtureEntry).toISOString() : staleBlock ? 'refused, but not with the stamps it read' : 'no refusal at all'}`);
  console.log(`${guardFresh ? 'ok   guard' : 'FAIL guard'}  the same fixture with a snapshot stamped from its own entry reads clean   ${gFresh.pages.length} page(s), ${artifactBlocker(gFresh) ? 'refused' : 'audited'}`);
  if (!guardRefuse || !guardStale || !guardFresh) bad++;
  rmSync(FIX, { recursive: true, force: true });
  console.log(`\ncheck:dated-surfaces selftest — ${cases.length + 4} cases, ${bad} wrong`);
  if (bad) process.exit(1);
  // The artifact control could not run: that is the instrument being blind, not the site being wrong, and it
  // must not read as a green run (S203, D598).
  if (artBlock) {
    console.error(`\ncheck:dated-surfaces selftest: ${artBlock}`);
    process.exit(2);
  }
  process.exit(0);
}

// ------------------------------------------------------------------ the real run

if (!existsSync(DIST)) {
  console.error(`check:dated-surfaces: ${DIST} missing — this gate reads the artifact, so build first (npm run build).`);
  process.exit(2);
}
// MS77 (S193, D588): the clock the artifact was rendered with, and which routes were baked. The gate never
// uses its own wall clock: "Today" is a claim about the render, and the render's instant is in the manifest.
// ADR-0012 (D512): `/` and `/dates` are server-rendered, so walking dist/client finds neither; artifactRead()
// unions the emitted routes with the render snapshot through pageFile(), prints the denominator it searched and
// REFUSES a short one rather than judging a page set it cannot see (S203, D598).
const read = artifactRead(DIST);
const block = artifactBlocker(read);
if (block) {
  console.error(`check:dated-surfaces: ${block}`);
  process.exit(2);
}
const wall = read.clock ? zoneWall(new Date(read.clock), clubZone()) : null;
const { fails, dated } = datedSurfaceFindings(read.pages, RULED, { instant: read.clock, baked: read.baked });
console.log(`check:dated-surfaces — ${read.pages.length} served page(s) read (${read.pages.map((p) => p.route).join(', ')}), ${dated.length} printing a date${wall ? `, judged against the render clock ${wall} (Central)` : ', clock rules silent: no render snapshot to take the clock from'}`);
for (const d of dated) console.log(`  ${d.route.padEnd(12)} ${d.sample}${RULED.has(d.route) ? `   (${RULED.get(d.route)})` : ''}`);
for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.detail}`);
console.log(fails.length ? `\n${fails.length} finding(s).` : `\nDates are printed only where a ruling put them: ${[...RULED.keys()].join(', ')}.`);
process.exit(fails.length ? 1 : 0);
