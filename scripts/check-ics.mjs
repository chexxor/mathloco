#!/usr/bin/env node
/**
 * check:ics — the published calendar can fail, and it fails on the traps that actually cost people meetings.
 *
 *   npm run check:ics                # audit data/events.json AND the built dist/client/events.ics
 *   npm run check:ics:selftest       # plant each defect, require each to FAIL (D118: a gate that cannot go
 *                                    # red is not a gate)
 *   node scripts/check-ics.mjs --dist <dir> --data <file>   # audit a different artifact/snapshot
 *
 * Why this trap list and not a general validator: D72 retrieved RFC 5545 and named what a hand-built feed
 * must not skip, and D169 then measured Mobilizon 5.2.4's own exporter committing four of them — LF-only
 * lines, a 721-char unfolded content line, `DTSTART:20261107T120000Z` (a wall clock wearing a zone it does
 * not have), and no `SEQUENCE`. A subscriber that trusts that `Z` is told a bakery social starts at 06:00.
 * Each rule below is therefore a way a calendar silently lies to a person standing outside a bakery.
 *
 * Two levels of audit on purpose: the **snapshot** (fields a human or the harvester wrote) and the
 * **published bytes** (what a subscriber reads). A proxy that forwarded Mobilizon's feed verbatim would pass
 * a data-only check and fail here, which is D150's "the publisher normalizes; it does not proxy" as a machine.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderCalendar, escapeText, contentLine, CRLF, buildStamp, dtstamp, FEED_DESCRIPTION } from '../src/lib/ics.mjs';
import { publishableRows, meetingKind, venueKey, publishedNameOrNull, publishedSeriesNames } from '../src/lib/event-groups.mjs';
import { feedDescription, DESCRIPTIONS, windowSentence } from '../src/lib/event-description.mjs';
import { feedWindow, scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';
import { EVENT_PAGES, feedUrl } from '../src/lib/rsvp.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
// This file is a library as well as a gate: `scripts/check-handoff.mjs` imports the rule set and runs the two
// vendored vendor fixtures through it, so the far side's standard and this repo's gate cannot drift quietly
// (MS42, docs/spec/event-data-handoff.md §"The two vendor fixtures"). Importing must not run the CLI body, and
// must not run the selftest body either — the importing process may itself be running `--selftest`.
const IS_MAIN = process.argv[1] ? resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DATA_PATH = resolve(argOne('--data', 'data/events.json'));
const DIST_DIR = resolve(argOne('--dist', 'dist/client'));
const ARTIFACT = resolve(DIST_DIR, 'events.ics');

const snapshot = JSON.parse(readFileSync(DATA_PATH, 'utf8'));
// D398, re-ruled MS42 (S092, D471): `feed-url-shape` compares the feed's URL against the lookup `src/lib/ics.mjs`
// performed, and the lookup's page list is `EVENT_PAGES` in that module — the same constant the components read —
// rather than a snapshot this repo scraped for itself. So the gate and the renderer cannot drift apart, and
// neither one can be re-pointed without the other noticing.
const BUILD_DATE = new Date().toISOString().slice(0, 10).replace(/-/g, '');

// Round-11 §1.5 (2026-12-10, operator-routed): DTSTAMP is the BUILD stamp, so the gate's own render must carry
// the artifact's stamp or every run after the build second would "differ". The stamp the shipped file carries
// is the stamp the gate renders with; with no artifact (a fixture audit, a pre-build run) the gate renders with
// its own clock, which is what the route would stamp.
const artifactStampIso = () => {
  if (!existsSync(ARTIFACT)) return null;
  const m = /^DTSTAMP:(\d{8}T\d{6}Z)$/m.exec(readFileSync(ARTIFACT, 'utf8'));
  if (!m) return null;
  const v = m[1];
  return `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}T${v.slice(9, 11)}:${v.slice(11, 13)}:${v.slice(13, 15)}Z`;
};
const GATE_STAMP = artifactStampIso() ?? buildStamp();

// Round-14 §1 (2026-12-11): X-BUILD is the feed's origin line. The gate re-renders with the artifact's
// own line so the byte-diff stays exact; with no artifact (a fixture audit) the render carries no line,
// which is what the renderer does when the route has not passed one.
const artifactBuild = () => {
  if (!existsSync(ARTIFACT)) return null;
  const m = /^X-BUILD:(.+)$/m.exec(readFileSync(ARTIFACT, 'utf8'));
  return m ? m[1] : null;
};
const GATE_BUILD = artifactBuild();
// Explicit if/else, not a conditional spread (the runner's no-conditional-empty-object-spread hint):
// with no artifact the render carries no build line, which is the field omitted, not spread empty.
const renderOpts = () => {
  const opts = { stamp: GATE_STAMP };
  if (GATE_BUILD) opts.build = GATE_BUILD;
  return opts;
};

// Textual helpers shared by several rules: unfolding joins a folded line back together, so an assertion sees
// one property per line no matter how the renderer wrapped it.
const unfold = (text) => text.replace(/\r\n[ \t]/g, '');
/** Render, but as a verdict rather than an exception: a snapshot whose envelope is broken is a finding that
 *  names the missing field, not a stack trace a reader has to decode (the misshapen vendor fixture proves
 *  the case — `renderCalendar` refuses a file with no `calendar.prodid`). */
const renderSafe = (data) => {
  try {
    return { text: renderCalendar(data, renderOpts()), error: null };
  } catch (err) {
    return { text: '', error: err.message };
  }
};
const eventsOf = (text) => unfold(text).match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];
const propOf = (block, name) => {
  const m = new RegExp(`^${name}([^:]*):([^\r]*)`, 'm').exec(block);
  return m ? { params: m[1], value: m[2], raw: m[0] } : null;
};

/** The runtime's own answer for a zone's offset on a date — the thing a typed VTIMEZONE gets checked against. */
const offsetFor = (tz, isoDate) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(new Date(`${isoDate}T12:00:00Z`));
  const name = parts.find((p) => p.type === 'timeZoneName')?.value ?? '';
  const m = /GMT([+-]\d{2})(?::(\d{2}))?/.exec(name);
  return m ? `${m[1]}${m[2] ?? '00'}` : null;
};

// ------------------------------------------------------------------ the runway (A8, D188)
// Two numbers, and they live here as constants on purpose: the operator's ruling 2026-11-04 was "N = 21 days,
// and no env var at this point". A knob nobody has to reach for is a constant a diff has to review.
//
// Why 21: both series run every 14 days (D175), so 21 days of runway guarantees at least one row exists while
// still leaving a week of slack between "the organizer has not made the next one yet" and "the site is lying".
const RUNWAY_DAYS = 21;
// The warning fires at twice the failure distance, so there is one number to remember and one lead time.
const RUNWAY_WARN_DAYS = RUNWAY_DAYS * 2;

/**
 * Today in the club's own zone. `src/lib/events.mjs` states the reason for the same rule: the same commit
 * built on a UTC CI runner and on a UTC-6 laptop must not disagree about whether tonight's event is still
 * upcoming. A gate that is supposed to fire exactly when the schedule section goes empty has to agree with
 * the page about what "today" is — the previous version of this file compared UTC dates, which sat up to a
 * day away from the page it was guarding (D188).
 */
const clubToday = (data) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: data.calendar?.timezone ?? 'America/Chicago',
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const get = (k) => parts.find((p) => p.type === k)?.value;
  return `${get('year')}-${get('month')}-${get('day')}`;
};

/** The rows the page may show, in the page's own order — the same predicate `isUpcoming` applies in `Schedule.astro`. */
const upcomingRows = (data, today) =>
  (data.events ?? [])
    .filter((e) => String(e.status ?? '').toUpperCase() !== 'CANCELLED'
      && `${String(e.start ?? '').slice(0, 10)}T23:59` >= `${today}T00:00`)
    .sort((a, b) => `${a.start} ${a.uid}`.localeCompare(`${b.start} ${b.uid}`));

const daysBetween = (from, to) =>
  Math.round((Date.parse(`${to}T12:00Z`) - Date.parse(`${from}T12:00Z`)) / 86400000);

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

/** Top-level fields the gate knows by name, so a hatch spelled wrong fails instead of silently silencing. */
const SNAPSHOT_KEYS = ['calendar', 'source', 'events', 'stalenessOkUntil', 'superseded'];

// ------------------------------------------------------------------ the rules
// Each rule returns findings: `[]` means satisfied. Rules receive (data, text) where text is the published
// calendar, so a rule may audit the snapshot, the bytes, or both.

const RULES = [
  // MS42: the file now arrives from another repository, so the first thing worth saying about it is whether this
  // repo can publish it at all. `renderCalendar` throws on a missing envelope field; a rule that names the throw
  // is what turns the vendor's misshapen fixture into a finding instead of a crash, and it is the headline when a
  // handoff commit lands with a key the renderer does not accept.
  (data) => {
    const { error } = renderSafe(data);
    return error
      ? [{ rule: 'renderable', detail: `this snapshot cannot be rendered at all: ${error} — the file is not publishable, so every rule below that reads the bytes is running on nothing` }]
      : [];
  },

  // RFC 5545 3.6: a VCALENDAR MUST carry PRODID and VERSION. METHOD:PUBLISH says this is a feed being
  // published rather than an invitation a client should answer.
  (data, text) => {
    const out = [];
    for (const req of ['PRODID', 'VERSION', 'CALSCALE', 'METHOD']) {
      if (!new RegExp(`^${req}:`, 'm').test(unfold(text))) out.push({ rule: 'envelope', detail: `${req} missing from VCALENDAR` });
    }
    const begun = (text.match(/^BEGIN:VEVENT$/gm) ?? []).length;
    const ended = (text.match(/^END:VEVENT$/gm) ?? []).length;
    if (begun !== ended) out.push({ rule: 'envelope', detail: `unbalanced VEVENT components (${begun} BEGIN, ${ended} END)` });
    // Round-11 §1.5: the snapshot holds every row the source has; the feed publishes the WINDOW the page
    // prints — `scheduleWindow(...).shown`, the same call `renderCalendar` makes — so past, cancelled and
    // superseded rows are all meant to be absent. Comparing the raw row count here would make the window look
    // like a bug, and comparing the old publishable count would miss a past row leaking in.
    const shown = scheduleWindow(data.events ?? [], todayInZone(data.calendar?.timezone ?? 'America/Chicago')).shown.length;
    if (shown !== ended) {
      out.push({ rule: 'envelope', detail: `${shown} of ${(data.events ?? []).length} snapshot row(s) are in the window the feed publishes, ${ended} VEVENT(s) published` });
    }
    return out;
  },

  // D72: a VEVENT requires UID + DTSTAMP, and DTSTART absent a METHOD. SEQUENCE is how an edit reaches
  // someone who already has the event (lines 6267-6272), so it is required here rather than optional.
  (_data, text) => {
    const out = [];
    eventsOf(text).forEach((b, i) => {
      for (const req of ['UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY', 'STATUS', 'SEQUENCE']) {
        if (!new RegExp(`^${req}[^:]*:`, 'm').test(b)) out.push({ rule: 'vevent-required', detail: `VEVENT #${i + 1} has no ${req}` });
      }
    });
    return out;
  },

  // RFC 5545 line 6206: a UID must be globally unique and must not be derived from the time the component was
  // created — a build-timestamp UID re-adds the same meeting to every subscriber on every deploy. The UIDs
  // here are Mobilizon's own UUIDv4s (D74: `uid: event.uuid`), which is why they survive a redeploy unchanged.
  (data, text) => {
    const out = [];
    const uids = (data.events ?? []).map((e) => String(e.uid ?? ''));
    for (const u of uids) {
      if (!u) out.push({ rule: 'uid-shape', detail: 'a row has no UID' });
      // Two shapes a build clock actually produces: a bare 14-digit stamp (`20261105002000`) and the ICS form with
      // a `T` and a `Z` (`20261105T002000Z`). The digit-run test alone missed the second, which is exactly the form a
      // harvester copying `DTSTAMP` into `uid` would write - found on 2026-11-05 when a *planting* of that shape
      // passed the gate. A selftest that plants a defect the rule cannot see is a rule that is not gated.
      //
      // The third shape is the ISO one (`2026-11-06T05:00:28Z`), and it found me on 2026-11-06: hand-writing the
      // cancelled row's `source.dtstamp` in the JSON form rather than the verbatim ICS form made the
      // `time-derived-UID` planting invisible, because punctuation splits every digit run the rule looks for. A
      // timestamp with dashes and colons is just as time-derived once it is glued into a UID, so the test runs on the
      // punctuation-stripped string too. The four shipped UUIDv4s stripped of `[-:]` hold runs of at most 6 digits
      // (longest: `198943`, `213498`), so this does not flag a real UUID - and the selftest now plants both shapes.
      const TIME_SHAPE = /\d{14}|\d{8}T\d{6}Z?/;
      // A canonical UUID is not a clock, whatever its digit runs. The vendor's own fixture (MS42,
      // `data/fixtures/mathloco-snapshot.json`) carries zero-padded UUIDs — `00000000-0000-4000-8000-000000000006`
      // — and stripping punctuation leaves a 32-digit run this rule read as time-derived. The differential fixture
      // gate found that false positive on the day it landed (@measured 2026-11-23). The defect here is a UID copied
      // from a build or harvest instant, and none of those three shapes is 8-4-4-4-12 hex, so the exemption is
      // narrow: a UUID-shaped string is exempt, every other string is still tested both ways.
      const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!UUID_SHAPE.test(u) && (TIME_SHAPE.test(u) || TIME_SHAPE.test(u.replace(/[-:]/g, ''))))
        out.push({ rule: 'uid-shape', detail: `UID ${u} looks time-derived — every redeploy would duplicate it` });
      if (u.includes(BUILD_DATE)) out.push({ rule: 'uid-shape', detail: 'a UID contains this build date' });
      // Round-11 §1.5: a row outside the window is *meant* to be absent — the feed carries what is ahead, so
      // a past or cancelled row reaching the bytes is the defect W7 exists to catch. The presence test runs
      // only on rows the window says the feed publishes.
      const inWindow = new Set(scheduleWindow(data.events ?? [], todayInZone(data.calendar?.timezone ?? 'America/Chicago')).shown.map((r) => String(r.uid ?? '')));
      if (u && inWindow.has(u) && !unfold(text).includes(`UID:${u}`)) out.push({ rule: 'uid-shape', detail: `UID ${u} is in the window but absent from the published feed` });
    }
    if (new Set(uids).size !== uids.length) out.push({ rule: 'uid-shape', detail: 'two rows share a UID' });
    return out;
  },

  // The point of D70's "moving the writer must not change any subscriber's calendar": two builds of one
  // snapshot are the same bytes. Anything that reads a clock in the renderer breaks this.
  (data) => {
    const a = renderSafe(data);
    if (a.error) return []; // `renderable` already named it; this rule measures a render that happened
    const b = renderSafe(JSON.parse(JSON.stringify(data)));
    return a.text === b.text ? [] : [{ rule: 'byte-identity', detail: 'one snapshot rendered twice to two different byte strings' }];
  },

  // DTSTAMP is required (3.8.7). Round-11 critique §1.5 (2026-12-10, operator-routed) re-specified where it
  // comes from: the BUILD stamp, not the harvest stamp. The file is generated by the build from the same
  // snapshot the page reads, and a stamp that moves with the build says what the file is — when it was made.
  // The UID stays the harvest's (RFC line 6206 still forbids a creation-time UID), and `byte-identity` above
  // measures determinism with the stamp pinned, which is the assertion the old semantics made differently.
  // A file with no VEVENTs (the zero state — every row past) states no stamp, which is not a defect: W7(b)
  // holds shipped bytes to the build date, and the runway rules own the empty feed.
  (_data, text) => {
    const out = [];
    const want = dtstamp(GATE_STAMP);
    const stamps = unfold(text).match(/^DTSTAMP:(\S+)$/gm) ?? [];
    for (const s of stamps) {
      const v = s.slice('DTSTAMP:'.length);
      if (v !== want) out.push({ rule: 'dtstamp', detail: `DTSTAMP ${v} is not the file's stamp ${want} — every VEVENT carries the build stamp the file was made with (round-11 §1.5); a per-row stamp is the retired harvest semantics` });
    }
    return out;
  },

  // RFC 3.1: CRLF line endings, content lines no longer than 75 octets, folded with CRLF + one space. This is
  // the rule Mobilizon 5.2.4's own feed fails (LF-only, longest line 721 chars, measured 2026-11-04).
  (_data, text) => {
    const out = [];
    if (/\r(?!\n)/.test(text)) out.push({ rule: 'folding', detail: 'a bare CR' });
    if (text.split('\r\n').some((chunk) => chunk.includes('\n'))) {
      out.push({ rule: 'folding', detail: 'a line ends in LF without CR — RFC 3.1 wants CRLF (this is what Mobilizon 5.2.4 ships)' });
    }
    if (!/^(BEGIN:VCALENDAR|PRODID)/.test(text)) out.push({ rule: 'folding', detail: 'the document does not start with the calendar' });
    const wire = text.split('\r\n');
    wire.forEach((l, i) => {
      const octets = new TextEncoder().encode(l).length;
      if (octets > 75) out.push({ rule: 'folding', detail: `line ${i + 1} is ${octets} octets (max 75): ${l.slice(0, 40)}...` });
      if (l === '') {
        if (i !== wire.length - 1) out.push({ rule: 'folding', detail: `line ${i + 1} is empty — a content line ended with nothing on it` });
        return;
      }
      if (!/^[A-Za-z][A-Za-z0-9-]*(;[^:]*)?:/.test(l) && !/^[ \t]/.test(l)) {
        out.push({ rule: 'folding', detail: `line ${i + 1} is neither a property line nor a folded continuation: ${JSON.stringify(l.slice(0, 30))}` });
      }
    });
    return out;
  },

  // RFC 3.3.11: TEXT escapes backslash, semicolon, comma and newline. An unescaped comma is how "Angel Food
  // Bakery, Saint Louis Park" turns into a city called "Angel Food Bakery" in some clients.
  (_data, text) => {
    const out = [];
    const u = unfold(text);
    for (const name of ['SUMMARY', 'LOCATION', 'DESCRIPTION']) {
      const p = propOf(u, name);
      if (!p) continue;
      const v = p.value;
      for (let i = 0; i < v.length; i += 1) {
        if ((v[i] === ',' || v[i] === ';') && v[i - 1] !== '\\') {
          out.push({ rule: 'escaping', detail: `${name} has an unescaped "${v[i]}" at offset ${i}: ${v.slice(0, 40)}` });
          break;
        }
        if (v[i] === '\\' && !'nN\\;,'.includes(v[i + 1] ?? '')) {
          out.push({ rule: 'escaping', detail: `${name} has a lone backslash at offset ${i}` });
          break;
        }
      }
    }
    return out;
  },

  // D169, the six-hour rule. Every DATE-TIME on the wire must name its zone. `Z` on a value we did not
  // confirm is the upstream defect; no parameter at all is floating local time, which each client resolves
  // differently. A bare DATE must announce itself with VALUE=DATE.
  (data, text) => {
    const out = [];
    const tz = data.calendar?.timezone;
    for (const b of eventsOf(text)) {
      for (const name of ['DTSTART', 'DTEND']) {
        const p = propOf(b, name);
        if (!p) continue;
        if (/^\d{8}$/.test(p.value)) {
          if (!/VALUE=DATE/.test(p.params)) out.push({ rule: 'zone-on-instants', detail: `${name} is a bare DATE with no VALUE=DATE parameter` });
          continue;
        }
        if (p.value.endsWith('Z')) {
          out.push({ rule: 'zone-on-instants', detail: `${name} ${p.value} claims UTC — the defect that puts a noon social at 06:00 CST (D169)` });
        } else if (!p.params.includes(`TZID=${tz}`)) {
          out.push({ rule: 'zone-on-instants', detail: `${name} ${p.value} carries no TZID (floating local time)` });
        }
      }
    }
    return out;
  },

  // The quarantined upstream form, stopped at the door: a snapshot row whose start/end still carries a `Z` or
  // an offset is a harvested instant nobody confirmed. It may live in `source` as provenance, never in the
  // field the renderer publishes.
  (data) => {
    const out = [];
    for (const row of data.events ?? []) {
      for (const f of ['start', 'end']) {
        const v = String(row[f] ?? '');
        if (/Z$|[+-]\d{2}:?\d{2}$/.test(v)) {
          out.push({ rule: 'raw-upstream-instant', detail: `${row.uid}.${f} = ${v} carries a zone designator — D169 quarantines the harvested form until the organizer confirms the wall clock` });
        } else if (v && !/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(v)) {
          out.push({ rule: 'raw-upstream-instant', detail: `${row.uid}.${f} = ${JSON.stringify(v)} is not YYYY-MM-DD or YYYY-MM-DDTHH:MM` });
        }
      }
      if (row.timeConfirmed === true && !/T\d{2}:\d{2}$/.test(String(row.start ?? ''))) {
        out.push({ rule: 'raw-upstream-instant', detail: `${row.uid}: timeConfirmed but start has no hour` });
      }
    }
    return out;
  },

  // A DATE-valued DTEND is exclusive (3.8.2.2), so repeating the start date tells every subscriber the event
  // ends the moment it begins.
  (_data, text) => {
    const out = [];
    for (const b of eventsOf(text)) {
      const s = propOf(b, 'DTSTART');
      const e = propOf(b, 'DTEND');
      if (s && e && /^\d{8}$/.test(s.value) && /^\d{8}$/.test(e.value) && e.value <= s.value) {
        out.push({ rule: 'date-span', detail: `DTEND ${e.value} is not after DTSTART ${s.value} (a DATE end is exclusive)` });
      }
      if (s && e && /^\d{8}T\d{6}$/.test(s.value) && /^\d{8}T\d{6}$/.test(e.value) && e.value <= s.value) {
        out.push({ rule: 'date-span', detail: `DTEND ${e.value} is not after DTSTART ${s.value}` });
      }
    }
    return out;
  },

  // The VTIMEZONE block is typed by a human; the runtime's tz database is not. Compare the published
  // transitions with `Intl` for one date on each side of the DST switch, so a typo ships red rather than
  // six hours wrong.
  (data, text) => {
    const out = [];
    const tz = data.calendar?.timezone;
    const block = /BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE/.exec(unfold(text))?.[0];
    if (!tz) return [{ rule: 'vtimezone', detail: 'the snapshot has no calendar.timezone' }];
    if (!block) return [{ rule: 'vtimezone', detail: 'no VTIMEZONE is published, so a subscriber resolves the wall clock in its own zone' }];
    if (!`TZID:${tz}`.includes(block) && !block.includes(`TZID:${tz}`)) out.push({ rule: 'vtimezone', detail: `VTIMEZONE TZID does not match ${tz}` });
    const comps = block.match(/BEGIN:(DAYLIGHT|STANDARD)[\s\S]*?END:(DAYLIGHT|STANDARD)/g) ?? [];
    if (comps.length < 2) out.push({ rule: 'vtimezone', detail: 'VTIMEZONE needs both DAYLIGHT and STANDARD components for a zone that observes DST' });
    const summer = offsetFor(tz, '2026-07-15');
    const winter = offsetFor(tz, '2026-01-15');
    for (const c of comps) {
      const kind = /^BEGIN:(DAYLIGHT|STANDARD)/.exec(c)?.[1];
      const to = /^TZOFFSETTO:([-+]\d{4})$/m.exec(c)?.[1];
      const want = kind === 'DAYLIGHT' ? summer : winter;
      if (!to) { out.push({ rule: 'vtimezone', detail: `${kind} component has no TZOFFSETTO` }); continue; }
      if (to !== want) out.push({ rule: 'vtimezone', detail: `${kind} TZOFFSETTO ${to} but the runtime says ${tz} is ${want} on ${kind === 'DAYLIGHT' ? '2026-07-15' : '2026-01-15'}` });
      if (!/^RRULE:/m.test(c)) out.push({ rule: 'vtimezone', detail: `${kind} component has no RRULE, so it applies once and then never again` });
    }
    if (summer && winter && summer === winter) out.push({ rule: 'vtimezone', detail: `${tz} has no DST in this runtime — the two-component block is wrong or the zone changed` });
    return out;
  },

  // Every published row is a claim about the real world, so it names where it came from — the rule
  // `check:content` enforces for prose (D92). "Saturday, 2:0 PM at the Local Library" survived two years
  // because nothing asked who said it.
  (data) => {
    const out = [];
    for (const row of data.events ?? []) {
      const id = row.uid ?? row.slug ?? '(no uid)';
      if (!row.uid) out.push({ rule: 'sourced-rows', detail: 'a row has no uid' });
      if (!row.summary) out.push({ rule: 'sourced-rows', detail: `${id}: no summary` });
      if (!row.status) out.push({ rule: 'sourced-rows', detail: `${id}: no status` });
      if (!/^\d+$/.test(String(row.sequence ?? ''))) out.push({ rule: 'sourced-rows', detail: `${id}: SEQUENCE must be a non-negative integer` });
      if (!row.slug) out.push({ rule: 'sourced-rows', detail: `${id}: no slug (the id a human types when reporting a problem with a row)` });
      if (!row.source?.feed || !row.source?.fetchedAt) {
        out.push({ rule: 'sourced-rows', detail: `${id}: no source.feed/source.fetchedAt — a date nobody can trace is a date nobody can trust` });
      }
      for (const k of Object.keys(row)) {
        if (!k.startsWith('_') && !['uid', 'slug', 'summary', 'series', 'seriesNote', 'start', 'end', 'timeConfirmed', 'venue', 'geo', 'blurb', 'url', 'image', 'sequence', 'status', 'source'].includes(k)) {
          out.push({ rule: 'sourced-rows', detail: `${id}: field "${k}" is not in the D70 row shape — add it to the gate's list deliberately, or remove it` });
        }
      }
    }
    if (!data.source?.url || !data.source?.fetchedAt) out.push({ rule: 'sourced-rows', detail: 'the snapshot has no source.url/source.fetchedAt' });
    if (!data.calendar?.prodid) out.push({ rule: 'sourced-rows', detail: 'the snapshot has no calendar.prodid' });
    return out;
  },

  // A snapshot is a copy, so it goes stale on its own, and the failure M6 names is that nobody notices: the
  // landing schedule shows its empty state and every subscriber keeps a calendar whose last date has passed.
  // `check:ics` used to *print* the distance ("next is 2026-11-07 (3 day(s) away)"), and A8's exit criterion
  // is the sentence that makes this a gate: prints are not gates (D118).
  (data) => {
    const out = [];
    const today = clubToday(data);
    const hatch = data.stalenessOkUntil;
    const hatchWellFormed = hatch == null || DATE_SHAPE.test(String(hatch));
    if (!hatchWellFormed) {
      out.push({ rule: 'runway', detail: `stalenessOkUntil ${JSON.stringify(hatch)} is not a YYYY-MM-DD date — a hatch the gate cannot read is a silence nobody granted` });
    }
    const rows = upcomingRows(data, today);
    const next = rows.length ? daysBetween(today, String(rows[0].start).slice(0, 10)) : null;
    if (next !== null && next <= RUNWAY_DAYS) return out; // the runway is long enough; nothing to say
    const stale = next === null
      ? `no upcoming row on or after ${today}`
      : `the next row is ${String(rows[0].start).slice(0, 10)}, ${next} days out — more than the ${RUNWAY_DAYS}-day runway`;
    if (hatchWellFormed && hatch != null) {
      if (String(hatch) >= today) return out; // granted, and `report()` prints it so a green run still says so
      out.push({
        rule: 'runway',
        // MS42 (S092, D471, ADR-0010): the text used to order the reader to run `node scripts/events-harvest.mjs`.
        // That script is deleted, and a finding text that names an act the reader cannot perform is a bug in the
        // finding text (D471(e)). The act that exists is named instead: a run on the publisher's side, a dated
        // grant on this one.
        detail: `${stale}, and the hatch expired on ${hatch} — a hatch that lives forever is exactly the silence this rule exists to end. Nothing here fetches: the file arrives as one commit from \`social-event-publisher\` (docs/spec/event-data-handoff.md), so the refresh is that project's run and the rebuild is this repo's. If the club genuinely has no date yet, replace stalenessOkUntil with a new date and say why in the commit — the publisher refuses to invent a hatch (MH-FR-011)`,
      });
      return out;
    }
    out.push({
      rule: 'runway',
      detail: `${stale}. There is no harvester in this repository (MS42, ADR-0010): the file arrives as one commit from \`social-event-publisher\` at \`data/events.json\` (docs/spec/event-data-handoff.md), so the fix is a handoff commit on the branch this repo builds from, then a rebuild and a deploy — not a fetch. For a real gap between series, set a dated \`stalenessOkUntil\` in data/events.json and say why in the commit (MH-FR-011)`,
    });
    return out;
  },

  // D318, the assertion the 2026-11-14 read asked for in its own words: "assert in a test that no two VEVENTs
  // share a DTSTART date". Read strictly, that is wrong — the club can legitimately hold two meetings on one
  // day — so the rule is the useful version of it: **no published CANCELLED row shares a group (date, venue,
  // meeting type) with a published live row.** It is computed from the bytes, not from the snapshot, so a
  // publisher that proxies upstream rows is caught by the same rule even if the data is clean.
  (_data, text) => {
    const out = [];
    const groups = new Map();
    for (const block of eventsOf(text)) {
      const u = unfold(block);
      const start = propOf(u, 'DTSTART');
      if (!start) continue;
      const status = String(propOf(u, 'STATUS')?.value ?? 'CONFIRMED').toUpperCase();
      const key = `${String(start.value).slice(0, 8)}|${venueKey({ venue: { raw: propOf(u, 'LOCATION')?.value ?? '' } })}|${meetingKind({ summary: propOf(u, 'SUMMARY')?.value ?? '' })}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ status, uid: propOf(u, 'UID')?.value ?? '(no uid)' });
    }
    for (const [key, members] of groups) {
      const dead = members.filter((m) => m.status === 'CANCELLED');
      const live = members.filter((m) => m.status !== 'CANCELLED');
      if (dead.length && live.length) {
        out.push({
          rule: 'grouping',
          detail: `${dead.length} CANCELLED VEVENT(s) (${dead.map((m) => m.uid).join(', ')}) share the group ${key} with a live one (${live.map((m) => m.uid).join(', ')}) — a subscriber sees a struck-through meeting on the day of the real one (D318)`,
        });
      }
    }
    // And the rows the grouping decided not to publish must actually be absent.
    const dropped = publishableRows(_data.events ?? []).dropped;
    const u = unfold(text);
    for (const d of dropped) {
      if (d.uid && u.includes(`UID:${d.uid}`)) {
        out.push({ rule: 'grouping', detail: `${d.uid} is published although ${d.reason} (D318)` });
      }
    }
    return out;
  },

  // **`stale-live-row` is retired by name (D471, MS42, S092 — 2026-11-23).** Round-5's communication read (q17,
  // D370) made it a gate because a row the source stopped announced kept `STATUS:CONFIRMED` and read to every
  // subscriber as upcoming long after the evening passed. Under the handoff that rule fires on a **correct**
  // file: `MH-FR-012` carries a finished row rather than deleting it, because deleting un-announces a date to
  // every subscriber that already holds it — which is what **D72** and **D223** say from this side, about our own
  // feed. And its remedy was a fetch this repo no longer performs. A rule that fires on a legal file and offers
  // an act the reader has no power to take is a red build, not a rule (D471(a), with the three refused
  // alternatives at D471(b)).
  //
  // What survives is the same protection, measured on the **file** instead of on a row: a snapshot nobody has
  // refreshed is a claim about last quarter, republished forever. So this rule reads the file's single harvest
  // instant — `source.fetchedAt`, one per file by `MH-FR-023`, and the `dtstamp` rule above already demands every
  // published `DTSTAMP` equal it — and fails when its age passes the same 21-day window the runway uses,
  // unless `stalenessOkUntil` grants the gap and has not itself expired.
  //
  // Not a duplicate of `runway`: `runway` measures today → the next upcoming row; this measures the **age of the
  // stamp**. A fresh read of a sparse calendar passes here and fails there; a stale read that happens to hold a
  // near date passes there and fails here (D471(c)). Both may fire on one build.
  (data) => {
    const out = [];
    const stamp = String(data.source?.fetchedAt ?? '');
    // Absent or malformed: `sourced-rows` and `dtstamp` already name that, and a second finding about the same
    // missing byte is noise that buries the finding a reader acts on.
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(stamp)) return out;
    const today = clubToday(data);
    const age = daysBetween(stamp.slice(0, 10), today);
    if (age <= RUNWAY_DAYS) return out;
    const hatch = data.stalenessOkUntil;
    if (hatch != null && DATE_SHAPE.test(String(hatch)) && String(hatch) >= today) return out; // granted; report() prints it
    out.push({
      rule: 'stale-snapshot',
      detail: `the file's single harvest stamp is ${stamp} — ${age} days old as of ${today}, past the ${RUNWAY_DAYS}-day window — so this is a copy nobody has refreshed, and every subscriber keeps republishing it (D471). Nothing here fetches: the refresh is a run of \`social-event-publisher\`, which writes this file as one commit on the branch this repo builds from (docs/spec/event-data-handoff.md). If the club has no date yet, set a dated \`stalenessOkUntil\` and say why in the commit (MH-FR-011). Do not hand-edit the stamp to silence this gate: it is the value every subscriber's client diffs (D225), and the row is never deleted to shorten the window (D72, D238)`,
    });
    return out;
  },

  // The superseded list the harvest writes is a record, so it has to agree with the decision the renderer is
  // making right now. A log that names a row the grouping no longer drops is a claim about a row the calendar
  // does publish (D118's "one table" rule applied to a log).
  (data) => {
    const out = [];
    const log = data.superseded;
    if (log == null) return out; // the key only exists after a harvest has run; its absence is not a defect
    if (!Array.isArray(log)) return [{ rule: 'superseded-log', detail: 'superseded is not an array' }];
    const live = new Set(publishableRows(data.events ?? []).dropped.map((d) => d.uid));
    for (const d of log) {
      if (!d?.uid) out.push({ rule: 'superseded-log', detail: 'a superseded entry has no uid' });
      else if (!live.has(d.uid)) {
        out.push({ rule: 'superseded-log', detail: `the log records ${d.uid} as superseded, but the grouping no longer drops it — a stale log is a claim about a row nobody dropped` });
      }
      if (!d?.reason) out.push({ rule: 'superseded-log', detail: `${d?.uid ?? '(no uid)'}: a superseded entry with no reason is a deletion nobody can audit` });
    }
    for (const uid of live) {
      if (!log.some((d) => d.uid === uid)) {
        out.push({ rule: 'superseded-log', detail: `${uid} is superseded by the grouping but is not in the log (D318: every dropped UID is logged)` });
      }
    }
    return out;
  },

  // Round-11 critique §1.5 (2026-12-10, operator-routed) re-specified what the file says about itself:
  // `X-WR-CALDESC` carries no date range — the critique's words verbatim — because a range written into the
  // file is a claim that expires with the next harvest, and the file now states no reach at all; its
  // `DTSTART`s are the only date claim it makes. This supersedes D371's reach sentence (S185 moved it once
  // already, to the file level; the round-11 letter retires the sentence, not its home). What the rule holds
  // is the shape: the line exists, once, and is exactly `FEED_DESCRIPTION` — a digit in it is a range, and a
  // range is the defect. W7(c) (`scripts/check-feed-truth.mjs`) holds the shipped bytes to the same line.
  (_data, text) => {
    const out = [];
    const caldesc = unfold(text)
      .split(CRLF)
      .filter((line) => line.startsWith('X-WR-CALDESC:'))
      .map((line) => line.slice('X-WR-CALDESC:'.length));
    if (!caldesc.length) {
      out.push({
        rule: 'calendar-window',
        detail: 'the file carries no X-WR-CALDESC — the line is the file\'s one self-statement and renderCalendar() emits it unconditionally; if the line is gone the renderer lost it (round-11 §1.5)',
      });
    } else if (caldesc.length > 1) {
      out.push({ rule: 'calendar-window', detail: `X-WR-CALDESC appears ${caldesc.length} times — one file states itself once` });
    } else if (caldesc[0] !== escapeText(FEED_DESCRIPTION) || /\d/.test(caldesc[0])) {
      out.push({
        rule: 'calendar-window',
        detail: `X-WR-CALDESC reads ${JSON.stringify(caldesc[0])}; round-11 §1.5 rules the line is ${JSON.stringify(FEED_DESCRIPTION)} with no date in it — a range in the file is a claim that expires with the next harvest, and the file's DTSTARTs are its only date claim (W7(c) holds shipped bytes to /^[^0-9]*$/)`,
      });
    }
    return out;
  },

  // **MS76 G8** (S185, D580), the detector for the defect this round actually reproduced: the calendar's date
  // range recited inside an event's own body. It is the same class as `feed-meta-commentary` (D399) one word
  // further in — a fact about the file delivered in a subscriber's calendar on every event — and the reason it
  // needs its own rule is that the range is *generated*, so deleting the framing left the repetition untouched:
  // the shipped file said the season seven times. The rule is deliberately shape-based rather than string-based:
  // it fires on any "run from … through …" range or any bare "N dates" count in a `DESCRIPTION`, whatever the
  // harvest writes next.
  (_data, text) => {
    const out = [];
    const RANGE = /\bdates run from\b|\brun from [A-Za-z]{3} \d{1,2}, \d{4} through\b|\b\d+ dates\b/i;
    for (const block of eventsOf(text)) {
      const u = unfold(block);
      const uid = propOf(u, 'UID')?.value ?? '(no uid)';
      const desc = propOf(u, 'DESCRIPTION');
      if (!desc) continue;
      const hit = RANGE.exec(desc.value);
      if (!hit) continue;
      out.push({
        rule: 'description-season-range',
        detail: `${uid}: the event's own DESCRIPTION carries the file's date range — ${JSON.stringify(hit[0])}. A season is not a property of one meeting; the reach is stated once on X-WR-CALDESC and every event body that repeats it lands in a subscriber's calendar seven times (MS76 G8, S185, D580)`,
      });
    }
    return out;
  },

  // D399 (round-6 review, feed/Remove): a DESCRIPTION is the club's claim about a meeting, and it lands in
  // someone's Google Calendar on every event. A sentence about this website, this page, or the file that carries
  // it is the same class `check:copy`'s sibling D387 removes on the pages — the site talking about itself where
  // a visitor is deciding whether to walk into a room. The window the file covers stays (D371's answer has to
  // live inside the file, and it is generated, so it cannot go stale); the framing that named it as "the
  // calendar file carries" and put a count in it is what fails here.
  (_data, text) => {
    const out = [];
    const META = ['the calendar file carries', 'this site', 'this page', 'our calendar holds', 'the website'];
    for (const block of eventsOf(text)) {
      const u = unfold(block);
      const uid = propOf(u, 'UID')?.value ?? '(no uid)';
      const desc = propOf(u, 'DESCRIPTION');
      if (!desc) continue;
      const lower = desc.value.toLowerCase();
      for (const phrase of META) {
        if (!lower.includes(phrase)) continue;
        out.push({
          rule: 'feed-meta-commentary',
          detail: `${uid}: DESCRIPTION says "${phrase}" — a note about this site or about the file carrying it, delivered into a subscriber's calendar on every event (D399). The count in the old sentence was the same defect one word further in: a number of dates a subscriber can see is wrong the month the club adds one. Keep the fact (the dates run from… to…), delete the framing.`,
        });
      }
    }
    return out;
  },

  // D398 (round-6 review, feed/Revise), re-ruled for the handoff era (MS42, S092, D471): the feed's URL field
  // and the site used to promise "the sign-up page" and disagree about where it is. The rule re-runs the
  // resolver's own lookup, so it cannot drift from the renderer any more than the renderer can drift from the
  // page. Round 21 §1 (letter 2026-12-17) filled `EVENT_PAGES` for the club's Meetup, so the page this build
  // holds for a date is that date's Meetup sign-up page; operator ruling 7 (2026-12-18) removed the row's own
  // `url` from the answer — a calendar-feed page is not a link the site paints, and the feed sends no subscriber
  // to one. A VEVENT whose date the build holds no page for carries no URL line, and that is the rule's clean
  // state, not a defect.
  (data, text) => {
    const out = [];
    const rowsByUid = new Map((data.events ?? []).map((r) => [String(r.uid ?? ''), r]));
    for (const block of eventsOf(text)) {
      const u = unfold(block);
      const uid = String(propOf(u, 'UID')?.value ?? '');
      const row = rowsByUid.get(uid);
      if (!row) continue;
      const want = feedUrl(row, EVENT_PAGES.meetup) ?? null;
      const url = propOf(u, 'URL');
      if (want && !url) {
        out.push({
          rule: 'feed-url-shape',
          detail: `${uid}: the page this build holds for this date is ${want} and the VEVENT carries no URL, so a subscriber's calendar has nothing to click through to (D398)`,
        });
      } else if (want && url.value !== want) {
        out.push({
          rule: 'feed-url-shape',
          detail: `${uid}: URL is ${url.value} while the page this build holds for this date is ${want} — the feed sends a subscriber to a page this repo cannot name and no surface of this site links (D398, re-ruled MS42 + ruling 7 2026-12-18: feedUrl() is the resolver's lookup, and the feed names no page the site does not paint)`,
        });
      }
    }
    return out;
  },

  // D429 (round-7 review, feed/Remove "dead brand in every subscriber's calendar"): the `SUMMARY` a
  // subscriber's calendar shows has to be one of the names the site owns. Round 4's series mapping was
  // render-only, so the Dates page said "Social" while the file said `MPLS Math Club - Bimonthly Social`
  // and `Common Denominator - Study Session` — the club's former name and an internal series title, in a
  // row that stays in a subscriber's software permanently, next to a `LOCATION` naming a bakery they have
  // never heard of. The test is against the vocabulary's own labels, so a SUMMARY that drifted back to the
  // organizer's spelling, or to a series nobody named, fails by name rather than painting a calendar.
  (_data, text) => {
    const out = [];
    const labels = publishedSeriesNames().map((s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim());
    for (const block of eventsOf(text)) {
      const sum = propOf(unfold(block), 'SUMMARY');
      if (!sum) continue;
      const norm = String(sum.value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      if (labels.includes(norm)) continue;
      const as = publishedNameOrNull(sum.value);
      out.push({
        rule: 'feed-brand',
        detail: `SUMMARY is ${JSON.stringify(sum.value)}${as ? `, which is the organizer's own title for the ${as} series` : ', which is no series the site defines'}; a subscriber's calendar shows a name the website never mentions (D429: the feed paints the row with the same publishedName the page uses)`,
      });
    }
    return out;
  },

  // "the publisher normalizes, it does not proxy" (D150) checkable in the calendar file, and it is the reason
  // the organizer's pre-2026 boilerplate cannot come back on the next harvest while the gate is green.
  (data, text) => {
    const out = [];
    const rowsByUid = new Map((data.events ?? []).map((r) => [String(r.uid ?? ''), r]));
    // D371: the DESCRIPTION is generated copy, so the gate compares the whole thing against the same call the
    // renderer makes. **MS76 G8** (S185, D580) took the window clause out of it, so there is no window to pass:
    // the reach lives on `X-WR-CALDESC` and `calendar-window` above is what holds it to the rows.
    for (const block of eventsOf(text)) {
      const u = unfold(block);
      const uid = String(propOf(u, 'UID')?.value ?? '');
      const desc = propOf(u, 'DESCRIPTION');
      if (!desc) continue;
      const row = rowsByUid.get(uid) ?? { uid };
      const want = escapeText(feedDescription(row));
      if (desc.value !== want) {
        out.push({ rule: 'feed-copy', detail: `${uid}: DESCRIPTION is not the copy src/lib/event-description.mjs generates — the feed proxies upstream boilerplate (D319)` });
      }
      const lower = desc.value.toLowerCase();
      for (const stale of ['algorithms of most any kind', 'post a comment before the date', 'generate topics to discuss']) {
        if (lower.includes(stale)) out.push({ rule: 'feed-copy', detail: `${uid}: DESCRIPTION still carries the organizer's obsolete phrase "${stale}" (D319)` });
      }
      if (!lower.includes('discord.com/invite')) out.push({ rule: 'feed-copy', detail: `${uid}: DESCRIPTION carries no path to where the club actually talks (D319)` });
    }
    for (const [kind, template] of Object.entries(DESCRIPTIONS)) {
      if (template.sentences.length !== 2) out.push({ rule: 'feed-copy', detail: `the ${kind} template has ${template.sentences.length} sentences; the ruled shape is two (D319)` });
      if (!template._source) out.push({ rule: 'feed-copy', detail: `the ${kind} template names no source for its claims (D92)` });
    }
    return out;
  },

  // The hatch above only works if the name is right. A top-level key the gate does not know is either a typo
  // (which would silence a gate for free) or a field some tool started writing (which nobody reviewed), so it
  // fails by name rather than passing through.
  (data) => {
    const out = [];
    for (const k of Object.keys(data)) {
      if (!k.startsWith('_') && !SNAPSHOT_KEYS.includes(k)) {
        out.push({ rule: 'snapshot-keys', detail: `top-level field "${k}" is not one the gate knows — add it to SNAPSHOT_KEYS deliberately, or remove it (a hatch spelled almost right is a silence nobody granted)` });
      }
    }
    return out;
  },

  // The artifact is what a subscriber reads. If the route drifted from the renderer, or the asset layer
  // re-wrote bytes on the way out, this is what notices.
  (_data, text) => {
    if (!existsSync(ARTIFACT)) {
      return [{ rule: 'artifact', detail: `${ARTIFACT} is missing — build first (check:ics audits the shipped bytes, not just the data)` }];
    }
    const shipped = readFileSync(ARTIFACT, 'utf8');
    if (shipped === text) return [];
    const a = shipped.split('\r\n');
    const b = text.split('\r\n');
    const i = a.findIndex((l, j) => l !== b[j]);
    return [{ rule: 'artifact', detail: `${ARTIFACT} differs from the render at line ${i + 1}: shipped ${JSON.stringify(a[i])} vs rendered ${JSON.stringify(b[i])}` }];
  },
];

/** Reported, never failed: a quiet calendar is a fact about the club, not a broken build (record 0010). The
 *  runway line prints the same number the runway rule fails on, so a green run still says how much margin is
 *  left — the day it turns red, the number a reader needs is already in the log above it. */
const report = (data) => {
  const today = clubToday(data);
  const upcoming = upcomingRows(data, today);
  const lines = [];
  const hatch = data.stalenessOkUntil;
  const dropped = publishableRows(data.events ?? []).dropped;
  if (dropped.length) {
    lines.push(`${dropped.length} row(s) superseded by the grouping (D318): ${dropped.map((d) => `${d.uid} (${d.reason})`).join('; ')} — they stay in data/events.json and are never published`);
  }
  const daysTo = (row) => daysBetween(today, String(row.start).slice(0, 10));
  // What the file carries, printed on a green run too (D118): round-11 §1.5 made the feed the window the page
  // prints, so the number a reader needs is the window's, not a reach sentence the file no longer states.
  const shown = scheduleWindow(data.events ?? [], todayInZone(data.calendar?.timezone ?? 'America/Chicago')).shown;
  if (shown.length) {
    lines.push(`the feed publishes the ${shown.length} window row(s) /dates prints (${shown.map((r) => String(r.start).slice(0, 10)).join(', ')}); X-WR-CALDESC states no range (round-11 §1.5)`);
  } else {
    lines.push('the feed publishes no rows — every snapshot row is past, cancelled or superseded; X-WR-CALDESC states no range and the DTSTARTs are the file\'s only date claim (round-11 §1.5)');
  }
  // D471: the stamp age is what `stale-snapshot` fails, so the number it fails on is printed on a green run too —
  // the same reason the runway line is here (D118: a reader should not have to open the gate to find the margin).
  const stamp = String(data.source?.fetchedAt ?? '');
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(stamp)) {
    lines.push(`harvest stamp: source.fetchedAt ${stamp} is ${daysBetween(stamp.slice(0, 10), today)} day(s) old — stale-snapshot fails above ${RUNWAY_DAYS} days (D471)`);
  }
  if (!upcoming.length) {
    lines.push(`no upcoming row on or after ${today} (${data.calendar?.timezone ?? 'zone unknown'}) — the page renders its empty state (M6 names a silently stale schedule as the failure mode)`);
    if (hatch != null) lines.push(`hatch: stalenessOkUntil ${hatch}${String(hatch) >= today ? ' is live — the runway rule is staying silent by your explicit grant' : ' has EXPIRED'}`);
    return lines;
  }
  const runway = daysTo(upcoming[0]);
  lines.push(`${upcoming.length} upcoming row(s); next is ${String(upcoming[0].start).slice(0, 10)} (${runway} day(s) away) — runway rule fails below ${RUNWAY_DAYS} days`);
  const soon = upcoming.filter((e) => e.timeConfirmed !== true && daysTo(e) <= 7);
  if (soon.length) lines.push(`${soon.length} row(s) within 7 days still have no confirmed hour — the feed publishes the DATE and the page says "time not set"`);
  if (runway > RUNWAY_DAYS && runway <= RUNWAY_WARN_DAYS) lines.push(`${runway} days of runway — inside the ${RUNWAY_WARN_DAYS}-day warning band: worth a word to the organizer before this becomes the stale-schedule failure (M6)`);
  if (hatch != null) lines.push(`hatch present: stalenessOkUntil ${hatch} — since D471 it covers both the runway rule and the age of the harvest stamp, and it expires on its own date`);
  return lines;
};

const run = (data, text) => RULES.flatMap((rule) => rule(data, text));

if (IS_MAIN && selftest) {
  const clone = () => JSON.parse(JSON.stringify(snapshot));
  // A row put back into the unconfirmed state: what the snapshot looks like whenever the club adds a date and
  // nobody has settled the hour yet (D172). Round-11 §1.5 re-anchored it on the WINDOW, not on `events[0]`:
  // the feed publishes only what is ahead, so the row that renders as a DATE must be an upcoming one — a
  // planting that unconfirms a past row plants nothing the bytes can show.
  // Zero state (live from 2026-12-20: last held date 2026-12-19): the snapshot holds no upcoming row, so
  // text plantings that need a published VEVENT and `unconfirmed` re-anchor on a row moved a week out —
  // the same moveRow the runway plantings use. The planting then tests the rule, not the calendar's mood.
  const ensureFutureRow = (d) => {
    const day = clubToday(d);
    const upcoming = (d.events ?? []).find((e) => String(e.status ?? '').toUpperCase() !== 'CANCELLED' && String(e.start ?? '').slice(0, 10) >= day);
    if (upcoming) return d;
    const first = (d.events ?? []).find((e) => String(e.status ?? '').toUpperCase() !== 'CANCELLED');
    if (!first) throw new Error('selftest planting has rotted: the snapshot holds no non-cancelled row to move out');
    return moveRow(first, dayShift(7));
  };
  const unconfirmed = (d) => {
    ensureFutureRow(d);
    const day = clubToday(d);
    const row = (d.events ?? []).find((e) => String(e.status ?? '').toUpperCase() !== 'CANCELLED' && String(e.start ?? '').slice(0, 10) >= day);
    if (!row) throw new Error('selftest planting has rotted: the snapshot holds no upcoming non-cancelled row to unconfirm — re-anchor the planting or add a row');
    row.timeConfirmed = false;
    return d;
  };
  // Date helpers for the plantings, computed from **the club's own today** (the same `clubToday` the runway rule
  // uses), not from UTC. Two plantings rotted at a UTC date boundary on 2026-11-05 because they shifted off
  // `Date.now()` in UTC while the rule compares against the club's local date: at 18:20 Chicago an "expired hatch"
  // computed as UTC-yesterday *is* club-today, so the hatch read as live and the runway rule correctly stayed silent.
  // The planting, not the rule, was wrong — and a date pinned to a literal rots the same way.
  const TODAY = clubToday(snapshot);
  const shiftDate = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
  };
  const dayShift = (n) => shiftDate(TODAY, n);
  // A planting only tests what it says it tests if its dates sit on the side of `today` it assumes. Assert that
  // here, in one line per offset, rather than letting a drifted date turn a FAIL case silently into a clean run.
  for (const [n, side] of [[-30, '<'], [-1, '<'], [3, '>'], [7, '>'], [40, '>']]) {
    const d = dayShift(n);
    const ok = side === '<' ? d < TODAY : d > TODAY;
    if (!ok) throw new Error(`selftest planting dates have rotted: today${n > 0 ? '+' : ''}${n} = ${d} is not ${side} ${TODAY} (the club's today in ${snapshot.calendar?.timezone ?? 'America/Chicago'})`);
  }
  const moveRow = (row, date) => {
    row.start = `${date}T12:00`;
    row.end = `${date}T14:00`;
    row.timeConfirmed = true;
    return row;
  };
  const plantings = [
    // snapshot-level: a field a harvester or a human got wrong
    { name: 'no-PRODID', data: (d) => { delete d.calendar.prodid; return d; }, rule: 'envelope' },
    { name: 'no-UID', data: (d) => { delete d.events[0].uid; return d; }, rule: 'uid-shape' },
    { name: 'no-SUMMARY', data: (d) => { delete d.events[0].summary; return d; }, rule: 'sourced-rows' },
    { name: 'duplicate-UID', data: (d) => { d.events[1].uid = d.events[0].uid; return d; }, rule: 'uid-shape' },
    { name: 'time-derived-UID', data: (d) => { d.events[0].uid = `${d.events[0].source.dtstamp}-${d.events[0].uid}`; return d; }, rule: 'uid-shape' },
    // The same defect written in the JSON clock's punctuation instead of ICS punctuation. Two plantings for the two
    // punctuation shapes, because the rule now tests both, and a rule branch with no planting is an ungated branch -
    // which is how the compact one came to be missed on 2026-11-05 and the ISO one on 2026-11-06.
    { name: 'iso-time-derived-UID', data: (d) => { d.events[0].uid = `${d.source.fetchedAt}-${d.events[0].uid}`; return d; }, rule: 'uid-shape' },
    // The other half of the same rule: a UID carrying the build date with no time part. Two plantings, because one
    // defect shape per branch is the only way a rule that has two branches is actually gated.
    { name: 'uid-contains-the-build-date', data: (d) => { d.events[0].uid = `${BUILD_DATE}-${d.events[0].uid}`; return d; }, rule: 'uid-shape' },
    // Round-11 §1.5: DTSTAMP is the file's build stamp, so the defect is a VEVENT stamping itself with
    // something else — a per-row harvest stamp creeping back, or a hand-edited line. Planted on the bytes with
    // a legal line shape, so only the stamp changed.
    { name: 'a-vevent-stamps-itself-differently-from-the-file', text: (t) => t.replace(/^DTSTAMP:[^\r]*$/m, 'DTSTAMP:20200101T000000Z'), rule: 'dtstamp' },
    { name: 'harvested-Z-instant-published', data: (d) => { d.events[0].start = '2026-11-07T12:00Z'; return d; }, rule: 'raw-upstream-instant' },
    { name: 'timeConfirmed-without-hour', data: (d) => { d.events[0].timeConfirmed = true; d.events[0].start = '2026-11-07'; d.events[0].end = '2026-11-07'; return d; }, rule: 'raw-upstream-instant' },
    { name: 'bad-SEQUENCE', data: (d) => { d.events[0].sequence = 'first'; return d; }, rule: 'sourced-rows' },
    { name: 'unsourced-row', data: (d) => { delete d.events[0].source; return d; }, rule: 'sourced-rows' },
    { name: 'unknown-field-shape-drift', data: (d) => { d.events[0].rsvp_count = 12; return d; }, rule: 'sourced-rows' },
    // D318/D319. The first three plant the defects the grouping and the feed-copy rule exist to catch; the
    // last two are the assertions in the other direction, so a green run means the grouping is firing on the
    // shipped snapshot and not merely always silent.
    // D318. The twin must share a group (date, venue, meeting type) with a LIVE published row, and which rows
    // those are moved when the harvest moves — round-11 §1.5 made the feed the window, so the planting no
    // longer twins a snapshot date: it plants its own pair, both rows at a date three days out, one CONFIRMED
    // and one CANCELLED, folded through the renderer's own contentLine. A pair inside the window is the only
    // pair that proves the grouping rule reads the bytes.
    { name: 'a-cancelled-twin-published-next-to-a-live-row', text: (t) => {
        const day = dayShift(3).replace(/-/g, '');
        const row = (status, uid) => [
          contentLine('UID', null, uid),
          contentLine('DTSTAMP', null, dtstamp(GATE_STAMP)),
          contentLine('SEQUENCE', null, '1'),
          contentLine('DTSTART', 'TZID=America/Chicago', `${day}T120000`),
          contentLine('DTEND', 'TZID=America/Chicago', `${day}T140000`),
          contentLine('SUMMARY', null, 'Social'),
          contentLine('LOCATION', null, 'Angel Food Bakery 8100 Minnetonka Boulevard 55426 Saint Louis Park Minnesota United States'),
          contentLine('STATUS', null, status),
        ].join('\r\n');
        const pair = ['BEGIN:VEVENT', row('CONFIRMED', 'twin-live-planting'), 'END:VEVENT',
          'BEGIN:VEVENT', row('CANCELLED', 'twin-cancelled-planting'), 'END:VEVENT', ''].join('\r\n');
        return String(t).replace('END:VCALENDAR', `${pair}END:VCALENDAR`);
      }, rule: 'grouping' },
    { name: 'the-organizer-s-boilerplate-back-in-the-feed', text: (t) => t.replace(/DESCRIPTION:[^\r]*(?:\r\n [^\r]*)*/, 'DESCRIPTION:We are interested in discussing algorithms of most any kind.'), rule: 'feed-copy' },
    // D471 (MS42, S092) **replaces** round-5's `a-past-row-published-as-live`. Its class was real — a stale copy
    // really does leave a past row published as live — but the rule that owns it changed: `MH-FR-012` carries a
    // finished row on purpose, so a past-dated `CONFIRMED` row is now legal and what fails is the **age of the
    // file's stamp**. Both directions are planted, because the clean control is the only evidence that the re-rule
    // landed rather than the rule merely going quiet (D471(d)). The stamp is moved on the file and on every row
    // together, because `MH-FR-023` demands one instant per file and a planting that breaks two rules at once
    // measures neither.
    { name: 'a-harvest-stamp-older-than-the-runway', data: (d) => { const old = `${dayShift(-(RUNWAY_DAYS + 3))}T00:00:00Z`; d.source.fetchedAt = old; for (const e of d.events) e.source.fetchedAt = old; delete d.stalenessOkUntil; return d; }, rule: 'stale-snapshot' },
    { name: 'an-old-stamp-with-an-expired-hatch', data: (d) => { const old = `${dayShift(-(RUNWAY_DAYS + 3))}T00:00:00Z`; d.source.fetchedAt = old; for (const e of d.events) e.source.fetchedAt = old; d.stalenessOkUntil = dayShift(-1); return d; }, rule: 'stale-snapshot' },
    { name: 'a-carried-finished-row-is-legal', clean: true, data: (d) => { const fresh = `${dayShift(-3)}T00:00:00Z`; d.source.fetchedAt = fresh; for (const e of d.events) e.source.fetchedAt = fresh; delete d.stalenessOkUntil; moveRow(d.events.find((e) => String(e.status ?? 'CONFIRMED').toUpperCase() !== 'CANCELLED'), dayShift(-4)); return d; }, rule: 'stale-snapshot' },
    { name: 'an-old-stamp-with-a-live-hatch', clean: true, data: (d) => { const old = `${dayShift(-(RUNWAY_DAYS + 3))}T00:00:00Z`; d.source.fetchedAt = old; for (const e of d.events) e.source.fetchedAt = old; d.stalenessOkUntil = dayShift(7); return d; }, rule: 'stale-snapshot' },
    // The window's edge, pinned from both sides. Found by experiment, not by reading: inverting `age <= RUNWAY_DAYS`
    // to `age < RUNWAY_DAYS` left all 50 plantings green @measured 2026-11-23 by mutating the rule and re-running
    // `--selftest` — a one-day drift in the only freshness number this repository has was invisible. So the pair:
    // a stamp at exactly the window stays silent, and one day past it fires by name. With the pair in place the
    // same mutation fails as `a-stamp-at-exactly-the-window` and the selftest prints 1 undetected.
    { name: 'a-stamp-at-exactly-the-window', clean: true, data: (d) => { const at = `${dayShift(-RUNWAY_DAYS)}T00:00:00Z`; d.source.fetchedAt = at; for (const e of d.events) e.source.fetchedAt = at; delete d.stalenessOkUntil; return d; }, rule: 'stale-snapshot' },
    { name: 'a-stamp-one-day-past-the-window', data: (d) => { const at = `${dayShift(-(RUNWAY_DAYS + 1))}T00:00:00Z`; d.source.fetchedAt = at; for (const e of d.events) e.source.fetchedAt = at; delete d.stalenessOkUntil; return d; }, rule: 'stale-snapshot' },
    // Round-11 §1.5. The class is a date range in the line the file states about itself — what a hand-written
    // window looks like, or the D371 sentence creeping back. Planted on the **unfolded logical line** and
    // re-folded through the renderer's own `contentLine`, so the planting plants the range defect and nothing
    // else: a naive replace over the wire bytes would miss, because a long line is split across content lines.
    { name: 'the-caldesc-carries-a-date-range', text: (t) => unfold(String(t).replace(/\r\n$/, '')).split(CRLF).map((line) => {
        if (!line.startsWith('X-WR-CALDESC:')) return line;
        return contentLine('X-WR-CALDESC', null, 'The club\u2019s dates run from Nov 7, 2026 through Dec 19, 2026.');
      }).join(CRLF) + CRLF, rule: 'calendar-window' },
    // The other two ways the file loses its self-statement: the line is gone, and the line is doubled. Both were
    // plantable only after MS76 G8 moved the sentence to the file level (S185, D580).
    { name: 'the-file-states-no-reach', text: (t) => t.replace(/^X-WR-CALDESC:[^\r]*(?:\r\n [^\r]*)*\r\n/m, ''), rule: 'calendar-window' },
    { name: 'the-reach-stated-then-doubled', text: (t) => t.replace(/^(X-WR-CALDESC:[^\r]*)\r\n/m, '$1\r\n$1\r\n'), rule: 'calendar-window' },
    { name: 'the-reach-sits-on-the-file-line', clean: true, rule: 'calendar-window' },
    // MS76 G8's own defect: the season inside an event body. One row gets the sentence; the clean control is the
    // shipped file, where the range appears once and not in any event.
    {
      name: 'an-event-body-recites-the-season',
      text: (t) => {
        const sentence = escapeText(windowSentence(feedWindow(publishableRows(snapshot.events).rows)));
        return unfold(String(t).replace(/\r\n$/, '')).split(CRLF).map((line) => {
          if (!line.startsWith('DESCRIPTION:')) return line;
          return contentLine('DESCRIPTION', null, `${line.slice('DESCRIPTION:'.length)} ${sentence}`);
        }).join(CRLF) + CRLF;
      },
      rule: 'description-season-range',
    },
    { name: 'the-description-names-the-meeting-only', clean: true, rule: 'description-season-range' },
    { name: 'a-stale-superseded-log', data: (d) => { d.superseded = [{ uid: 'ghost-row', group: '2026-11-21|angel|social', reason: 'dropped last week' }]; return d; }, rule: 'superseded-log' },
    { name: 'the-grouping-is-silent-on-the-shipped-snapshot', clean: true, rule: 'grouping' },
    { name: 'the-log-matches-the-live-decision', clean: true, data: (d) => { d.superseded = publishableRows(d.events).dropped; return d; }, rule: 'superseded-log' },
    // The "renderer read a clock" defect is not plantable from the data side, and is not asserted here as a
    // source-text rule either (nextDay() legitimately builds a Date from a date string). It is caught by
    // behaviour: `byte-identity` renders the snapshot twice and fails on any difference, which is what a
    // clock read in the renderer would produce.
    // byte-level: defects the renderer will not produce but a proxying publisher would ship verbatim
    { name: 'long-unfolded-line', text: (t) => t.replace('DESCRIPTION:', `DESCRIPTION:${'x'.repeat(200)}`), rule: 'folding' },
    { name: 'lf-only-line-endings', text: (t) => t.replace(/\r\n/g, '\n'), rule: 'folding' },
    { name: 'unescaped-comma', text: (t) => t.replace(/^SUMMARY:.*$/m, 'SUMMARY:Math Club, Minneapolis'), rule: 'escaping' },
    // Four of the traps below only exist on a row published as a DATE, and the shipped rows are now confirmed
    // instants (D174) - so the planting flips the row first. That is not a cheat: "unconfirmed" is a state the
    // snapshot is routinely in again the moment the club adds a date, and a gate that can only plant on the
    // shape today's data happens to hold stops measuring the day the data changes (D173).
    { name: 'proxied-mobilizon-Z', data: unconfirmed, text: (t) => t.replace(/DTSTART;VALUE=DATE:(\d{8})/, (_m, s) => `DTSTART:${s}T120000Z`), rule: 'zone-on-instants' },
    { name: 'floating-time', data: unconfirmed, text: (t) => t.replace(/DTSTART;VALUE=DATE:(\d{8})/, (_m, s) => `DTSTART:${s}T120000`), rule: 'zone-on-instants' },
    { name: 'zero-length-date-span', data: unconfirmed, text: (t) => t.replace(/DTSTART;VALUE=DATE:(\d{8})\r\nDTEND;VALUE=DATE:(\d{8})/, (_m, s) => `DTSTART;VALUE=DATE:${s}\r\nDTEND;VALUE=DATE:${s}`), rule: 'date-span' },
    { name: 'wrong-DST-offset', text: (t) => t.replace('TZOFFSETTO:-0500', 'TZOFFSETTO:-0700'), rule: 'vtimezone' },
    { name: 'no-VTIMEZONE', text: (t) => t.replace(/BEGIN:VTIMEZONE[\s\S]*?END:VTIMEZONE\r\n/, ''), rule: 'vtimezone' },
    { name: 'dropped-DTEND', data: unconfirmed, text: (t) => t.replace(/^DTEND;VALUE=DATE:\d{8}\r\n/m, ''), rule: 'vevent-required' },
    // The same three traps on the shape the live rows actually publish (confirmed instants, D174), anchored on
    // the renderer's own DTSTART shape rather than on a date — a date-keyed planting stops measuring the day
    // the feed moves, which is how the 20261107 literals went silent under the window semantics.
    { name: 'Z-on-a-confirmed-instant', text: (t) => t.replace(/DTSTART;TZID=America\/Chicago:(\d{8}T\d{6})/, (_m, s) => `DTSTART:${s}Z`), rule: 'zone-on-instants' },
    { name: 'floating-confirmed-instant', text: (t) => t.replace(/DTSTART;TZID=America\/Chicago:(\d{8}T\d{6})/, (_m, s) => `DTSTART:${s}`), rule: 'zone-on-instants' },
    // Anchored on the SHAPE, not on a date: a literal like `20261107T140000` is a snapshot of one row, and the
    // harvest re-dates rows (D174's confirmed instants), so a date-keyed planting stops measuring the day the
    // feed moves - which is exactly how this one went silent on 2026-11-13. The planting copies whichever
    // DTSTART the renderer emits first into that row's own DTEND, so the span is zero whatever the row is.
    { name: 'zero-length-instant-span', text: (t) => t.replace(/DTSTART;TZID=America\/Chicago:(\d{8}T\d{6})\r\nDTEND;TZID=America\/Chicago:\d{8}T\d{6}/, (_m, start) => `DTSTART;TZID=America/Chicago:${start}\r\nDTEND;TZID=America/Chicago:${start}`), rule: 'date-span' },
    { name: 'artifact-drift', text: (t) => `${t}BEGIN:VEVENT\r\nUID:ghost\r\nEND:VEVENT\r\n`, rule: 'envelope' },
    // The runway gate (A8, D188). Each of these is a way a published calendar goes quietly stale; the last is
    // an assertion of SILENCE, because a hatch that never works is as wrong as a gate that never fires.
    // The hatch is live in the shipped snapshot now (MS76 G8, **D580**), so every planting that expects the
    // runway or the stamp-age rule to fire deletes it first — otherwise the hatch silences the rule and the
    // planting measures nothing while printing "ok".
    { name: 'snapshot-holds-nothing-upcoming', data: (d) => { for (const e of d.events) moveRow(e, dayShift(-30)); delete d.stalenessOkUntil; return d; }, rule: 'runway' },
    { name: 'runway-beyond-N', data: (d) => { for (const e of d.events) moveRow(e, dayShift(40)); delete d.stalenessOkUntil; return d; }, rule: 'runway' },
    { name: 'cancelled-rows-are-not-runway', data: (d) => { for (const e of d.events) { moveRow(e, dayShift(3)); e.status = 'CANCELLED'; } delete d.stalenessOkUntil; return d; }, rule: 'runway' },
    { name: 'hatch-expired', data: (d) => { for (const e of d.events) moveRow(e, dayShift(-30)); d.stalenessOkUntil = dayShift(-1); return d; }, rule: 'runway' },
    { name: 'hatch-not-a-date', data: (d) => { for (const e of d.events) moveRow(e, dayShift(40)); d.stalenessOkUntil = 'next month or so'; return d; }, rule: 'runway' },
    { name: 'hatch-name-typo', data: (d) => { d.staleOkUntil = dayShift(30); return d; }, rule: 'snapshot-keys' },
    // The one clean assertion: a live hatch on a stale snapshot must NOT fail. Planted like the others so the
    // selftest proves both directions of the escape hatch.
    { name: 'live-hatch-on-a-stale-snapshot', clean: true, data: (d) => { for (const e of d.events) moveRow(e, dayShift(-30)); d.stalenessOkUntil = dayShift(7); return d; }, rule: 'runway' },
    // A hatch granted while the calendar is healthy is the other half of the same assertion: the hatch is a
    // dated grant, not a permanent exemption (MS76 G8, D580 sets the first one in the shipped file).
    { name: 'a-hatch-granted-while-the-runway-is-fine', clean: true, data: (d) => { d.stalenessOkUntil = dayShift(30); return d; }, rule: 'runway' },
    // D398 and D399 (round-6 review, feed): the two new rules. `feed-url-shape` plants the defect the review
    // found — the feed pointing at a page the club never mentions — by rewriting the URL line to a page this
    // build holds no record of, folded through the renderer's own contentLine so the planting is a legal line
    // and only the URL changed. (The rule's answer moved twice: at MS42 to the row's own url, and at ruling 7
    // (2026-12-18) to feedUrl()'s lookup alone — the planting re-anchors with each move or it becomes a control
    // wearing a planting.) The second planting is the half the review did
    // not name: a row whose page exists but whose URL was dropped, which leaves a subscriber with nothing to
    // click through to. Both directions get a control, because a rule that fires on the shipped snapshot is not
    // a detector.
    {
      name: 'the-feed-url-points-at-a-page-this-build-does-not-hold',
      // EVENT_PAGES holds only the Dec 19 12:00 page, now past; render as of Dec 18 so the row publishes.
      today: '2026-12-18',
      text: (t) => {
        const rowsByUid = new Map((snapshot.events ?? []).map((r) => [String(r.uid ?? ''), r]));
        return String(t).replace(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g, (block) => {
          const uid = String(propOf(unfold(block), 'UID')?.value ?? '');
          const row = rowsByUid.get(uid);
          if (!row?.url) return block;
          return block.replace(/^URL:[^\r]*(?:\r\n [^\r]*)*/m, contentLine('URL', null, 'https://www.meetup.com/minneapolis-mathematics-book-club/events/900000001/'));
        });
      },
      rule: 'feed-url-shape',
    },
    { name: 'the-url-dropped-from-a-row-with-a-page', today: '2026-12-18', text: (t) => t.replace(/^URL:[^\r]*(?:\r\n [^\r]*)*/gm, ''), rule: 'feed-url-shape' },
    { name: 'the-feed-url-is-the-club-s-own-page', clean: true, rule: 'feed-url-shape' },
    // D399: the framing, not the fact. **MS76 G8** (S185, D580) moved the generated range to the file level, so
    // this planting now writes the meta-commentary into an event body rather than editing a sentence that is no
    // longer there — re-folded through contentLine, the same move `an-event-body-recites-the-season` uses, so the
    // planted line is legal and only the copy changed.
    {
      name: 'the-description-talks-about-the-file',
      text: (t) => {
        const note = escapeText('This page was written for the club\u2019s website.');
        return unfold(String(t).replace(/\r\n$/, ''))
          .split(CRLF)
          .map((line) => {
            if (!line.startsWith('DESCRIPTION:')) return line;
            return contentLine('DESCRIPTION', null, `${line.slice('DESCRIPTION:'.length)} ${note}`);
          })
          .join(CRLF) + CRLF;
      },
      rule: 'feed-meta-commentary',
    },
    { name: 'the-description-states-a-fact', clean: true, rule: 'feed-meta-commentary' },
    // D429 (round-7 review, feed/Remove "dead brand in every subscriber's calendar"): round 4 mapped the
    // series name for the **page** only, so the shipped file carried the organizer's own title on all seven
    // rows while the page said "Social". The planting reverts one `SUMMARY` to the organizer's spelling —
    // a legal line, only the name changed — and the control is the shipped bytes, so a rule that fires on
    // the artifact today is a detector and not a permanent red.
    {
      name: 'the-summary-reverts-to-the-organizer-s-title',
      text: (t) => t.replace(/^SUMMARY:Social\r\n/m, 'SUMMARY:MPLS Math Club - Bimonthly Social\r\n'),
      rule: 'feed-brand',
    },
    { name: 'the-summary-is-a-name-the-site-owns', clean: true, rule: 'feed-brand' },
  ];

  let missed = 0;
  for (const p of plantings) {
    const data = p.data ? p.data(clone()) : clone();
    if (p.text && !p.today) ensureFutureRow(data); // text plantings need a published VEVENT (zero state, see above)
    let text;
    try {
      const base = renderCalendar(data, p.today ? { ...renderOpts(), today: p.today } : renderOpts());
      text = p.text ? p.text(base) : base;
    } catch (err) {
      // A renderer that refuses to emit the defect is a catch too, as long as the refusal names it.
      console.log(`ok   ${p.name}: the renderer refused (${err.message})`);
      continue;
    }
    const hit = run(data, text).find((f) => f.rule === p.rule);
    if (p.clean) {
      if (hit) { console.log(`FAIL ${p.name}: the rule fired on a state it must stay silent about: ${hit.detail}`); missed += 1; }
      else console.log(`ok   ${p.name}: ${p.rule} stayed silent (the assertion in the other direction)`);
      continue;
    }
    if (hit) console.log(`ok   ${p.name} -> ${hit.rule}: ${hit.detail}`);
    else { console.log(`FAIL ${p.name}: planted a ${p.rule} defect and the gate said nothing`); missed += 1; }
  }
  const clean = run(snapshot, renderCalendar(snapshot, renderOpts())).filter((f) => f.rule !== 'artifact');
  if (clean.length) {
    console.log(`FAIL the clean pass found ${clean.length} finding(s) on the committed snapshot:`);
    for (const f of clean) console.log(`       ${f.rule}: ${f.detail}`);
    missed += 1;
  }
  console.log(`check:ics:selftest — ${plantings.length} plantings, ${missed} undetected`);
  process.exit(missed ? 1 : 0);
}

// ------------------------------------------------------------------ library surface (MS42)
// `check-handoff.mjs` imports these and nothing else. `run` is the whole rule set; the fixture gate filters the
// `artifact` findings out the same way this file's own selftest does (line ~929), because a fixture has no
// shipped bytes to compare against.
export { RULES, run, renderSafe, SNAPSHOT_KEYS, RUNWAY_DAYS };

if (IS_MAIN) {
  const { text, error } = renderSafe(snapshot);
  const findings = run(snapshot, text);
  for (const line of report(snapshot)) console.log(`note  ${line}`);
  for (const f of findings) console.log(`FAIL  ${f.rule}: ${f.detail}`);
  console.log(
    `check:ics — ${(snapshot.events ?? []).length} row(s), ${text.split('\r\n').length} content lines, ` +
      `${new TextEncoder().encode(text).length} octets, ${findings.length} finding(s) from ${RULES.length} rules` +
      (error ? ` — the snapshot did not render: ${error}` : ''),
  );
  process.exit(findings.length ? 1 : 0);
}
