#!/usr/bin/env node
// check:freshness — every date the build copied from the calendar is marked, and every page says when it was rebuilt.
//
//   npm run check:freshness            # over the built dist/client
//   npm run check:freshness:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-freshness.mjs --dist dist/client
//
// WHY THIS GATE EXISTS (MS49, S128, D511 — the operator's walk of 2026-11-28, ask 3). The hero card printed
// "Last checked Nov 13, 2026" while no card on `/dates` did: "that text is not in every card on the /dates
// page. This is inconsistent." The ruling is a convention rather than a per-card line, and a convention is
// only real when something fails the artifact that breaks it:
//   1. a dynamic value carries a `*`;
//   2. the `*` points at the one key on the page that explains it;
//   3. that key states, in calendar dates, when the page was built.
// The register's WORDING belongs to `check:provenance` (D322, D431); this gate owns the PLACEMENT and the
// pointer, and reads the phrase list from that gate rather than restating it (one home per rule).
//
// What it enforces:
//   FAIL stamp-inside-card         a provenance phrase inside a `[data-event-card]`: the card states a date
//                                  and points at the key; a stamp inside it is the per-card line the operator
//                                  refused, and it is the line that cannot be made consistent across cards
//   FAIL freshness-note-missing    a page that paints body dates but carries no `[data-freshness-note]` -
//                                  round 21 §1 made the key ride `datesPainted`, so a page with no date has no
//                                  key by design; only a page that paints dates owes the reader one
//   FAIL generated-date-unhandled  the key names a build date in prose but carries no `data-generated-on`
//                                  handle, so no gate or probe can read it (D173)
//   FAIL generated-date-invalid    the handle is not a real calendar date
//   FAIL generated-date-future     the handle is a date after the day the gate is run — a build claiming a
//                                  day it has not had yet
//   FAIL marker-destination-dead   a painted marker's `#fragment` is not an id on the same page
//   FAIL marker-points-elsewhere   the marker points at an id that exists but is not the freshness key's id
//   FAIL stamp-not-build-date      (MS76, round 6, F5, S178, D574) a "Last checked <date>" line names a date
//                                  that is not the page's own `data-generated-on` - the round-6 artifact printed
//                                  "Last checked Nov 13" on a page built 2026-12-05, because the stamp came from
//                                  the feed's stored harvest date rather than the build
//   FAIL stamp-no-handle           a "Last checked <date>" line with no readable data-generated-on handle on
//                                  the page: nothing on the page proves what the stamp is a stamp of
//   FAIL legend-names-a-glyph      the key explains a marker character ("the * beside a date …") while no
//                                  element on the page carries data-freshness-marker. MS49 ask 4 (the operator,
//                                  2026-11-29) deleted both the glyph on the card and its definition in the key;
//                                  a legend that names a glyph the artifact never paints is a sentence about a
//                                  symbol the reader cannot find — the same vacuous-exemption class D118 learned
//                                  to treat as a green light.
//   FAIL date-claim-without-dates  (MS81 A13, S212, D607) the freshness clause — "Dates on this page were
//                                  copied from the club's schedule on {build date}" (round 21 §1) — is painted on
//                                  a page that paints no date. The clause is a claim about the dates on the page,
//                                  so on `/chat`, `/join` and `/404` it promised dates the page does not print:
//                                  @measured 2026-12-08 the clause was on all 6 served routes while body
//                                  `data-date` handles were / 1, /dates 2, /past 3, /chat 0, /join 0, /404 0.
//   FAIL date-claim-missing-where-dated  the same pair from the other side: a page paints a date and the band
//                                  stopped saying where it came from. A fix that only deletes cannot be allowed
//                                  to quietly un-key the surfaces that DO carry dates.
//   INFO  the census               every page's build date and how many days old the artifact is at the time
//                                  the gate runs, plus the pair each route is held to — how many body
//                                  `data-date` handles it paints and whether the clause is painted. Reported,
//                                  never failed as a count: a prerendered artifact ages by design (D73), and
//                                  "rebuild it" is a deploy decision, not a defect here.
//
// What the date pair counts as a date, and why that is a handle and not a keyword: a **`data-date="YYYY-MM-DD"`
// handle outside a `<footer>`** (D173 — the same handle `check:dated-surfaces`, `check:date-order` and
// `check:rsvp-page` already key their date rules on). The band's own dates — the key's build date, the
// colophon's year, the nav chip — are chrome about the artifact, not dates on the calendar, and are stripped
// for the same reason `check:dated-surfaces` strips `NAV_CHIP` and `GENERATED_CHIP` before its prose scan
// (D218, D311). Date-shaped *text* is not a date here: the claim is about rows the build publishes, and a
// keyword would make the gate fire on a sentence instead of on a calendar.
//
// Deliberately NOT enforced: that every date on the site is dynamic (`check:dated-surfaces` owns which pages
// may print a date at all, D218/D306); that the build is recent (see INFO). The body "Last checked" stamp on
// `/dates` is gone (operator, 2026-12-10 - the footer's freshness note carries the fact once per page); the
// stamp rules below still fire on any stamp a surface DOES paint, so a stamp painted back in the wrong
// register goes red.
// Cost @measured 2026-11-29 by `node scripts/gate-run.mjs build check:freshness check:freshness:selftest`
// (Linux native, Node 24.22.1, no browser): gate 0.11s, selftest 0.14s.
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join, relative } from 'node:path';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';
import { PHRASES } from './check-provenance.mjs';
import { formatSince } from '../src/lib/provenance.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');

const MARKER = 'data-freshness-marker';
const NOTE = /<(p|div|span)\b[^>]*data-freshness-note[^>]*>([\s\S]*?)<\/\1>/;
const GENERATED = /\bdata-generated-on="([^"]*)"/;
const BARE_DATE = /\b([A-Za-z]{3} \d{1,2}, \d{4}|\d{1,2} [A-Za-z]{3} \d{4}|\d{4}-\d{2}-\d{2})\b/;
// The stamp line itself, in whichever order the surface writes it: "Last checked Dec 5, 2026" on /dates.
const LAST_CHECKED = /Last checked\s+([A-Za-z]{3} \d{1,2}, \d{4}|\d{1,2} [A-Za-z]{3} \d{4}|\d{4}-\d{2}-\d{2})/gi;
// The freshness clause, read out of the component's own words. Round 21 §1 merged the note and the date claim
// into one element ("Dates on this page were copied from the club's schedule on {build date}."), so this is the
// clause's fixed lead-in - the build date rides the `data-generated-on` span that follows it. Both halves of the
// pair below are about this string, so D265's guard (the selftest refuses to plant against markup the artifact
// no longer carries) is what stops a re-wording from turning the rules into no-ops.
const DATE_CLAUSE = "Dates on this page were copied from the club's schedule on ";
/** The machine-readable handle every painted calendar date carries (D173). Global on purpose: `match` with a
 *  `g` pattern counts all of them rather than the first. */
const DATE_HANDLE = /data-date="\d{4}-\d{2}-\d{2}"/g;

/** Everything outside a `<footer>`. The band's dates are chrome about the artifact (its own build date, its
 *  colophon year), not dates on the calendar, and the clause this rule pairs them against lives inside that
 *  band — so the band is cut out before its dates are counted. Depth-counted on the tag, like `subtree()`. */
const outsideFooter = (html) => {
  let out = '', at = 0;
  for (const m of html.matchAll(/<footer\b[^>]*>/g)) {
    if (m.index < at) continue;
    out += html.slice(at, m.index);
    const close = html.slice(m.index).match(/<\/footer>/);
    at = close ? m.index + close.index + close[0].length : html.length;
  }
  return out + html.slice(at);
};
const bodyDates = (html) => (outsideFooter(html).match(DATE_HANDLE) ?? []).length;

/** The subtree of an element: everything up to its matching close tag, depth counted on that tag alone.
 *  `check-cta-duplicates.mjs` walks regions the same way; a region is a region. */
const subtree = (html, startIdx, tag) => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(new RegExp(`<(\\/?)${tag}\\b[^>]*>`, 'g'))) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index);
  }
  return html.slice(startIdx);
};

/** Is `2026-11-29` a real calendar date? Month in range, day in range for that month, leap years included -
 *  `2026-02-30` is not a date and a key that prints one is worse than a key that prints nothing. */
const isRealDate = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return false;
  // m.slice(1): group 0 is the whole match, so mapping the whole array gives NaN for the year and the
  // month of a valid date ends up compared against the day table - a gate that calls every real date
  // invalid is worse than no gate (the first run of this file produced exactly that, 5 findings).
  const [y, mo, d] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const daysIn = [31, 28 + (y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0) ? 1 : 0), 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1];
  return d <= daysIn;
};

const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

/** Pure verdict over `[{route, html}]`, so the selftest plants markup without a build (D118). */
export const freshnessFindings = (pages, now = new Date()) => {
  const fails = [];
  const census = [];
  for (const { route, html } of pages) {
    // R1 - no provenance phrase inside a date card. MS56 (S134, D518) put `data-event-card` on the `/dates`
    // row's `<li>` as well as the hero's `<div>`, so the rule has to read both wrapper tags: a stamp inside a
    // row is the same per-card stamp the operator refused (MS49 ask 3), and matching only `<div>` would make
    // three of the four date cards invisible to the gate - the exact coverage hole D507 left open.
    for (const m of html.matchAll(/<(div|li)\b[^>]*data-event-card[^>]*>/g)) {
      const card = subtree(html, m.index, m[1]);
      const text = plain(card);
      for (const phrase of PHRASES) {
        // `match`, not `exec`: PHRASES are shared with scripts/check-provenance.mjs and carry the `g` flag,
        // and a global regex keeps `lastIndex` between calls. With `exec` the first fixture consumed the
        // match and the second went silent - @measured 2026-11-30 the MS56 row mutation reported "nothing"
        // for the identical sentence planted in a `<li data-event-card>`, which is a detector that fires once
        // per process and then stops looking.
        const hit = text.match(phrase);
        if (hit) {
          fails.push({ rule: 'stamp-inside-card', detail: `${route}: a card carrying data-event-card prints "${text.slice(hit.index, hit.index + 60)}" - a provenance line inside a card is the per-card stamp MS49 ask 3 refused, because it cannot be made consistent across cards (the operator's own words). The card states its date and carries the * that points at the page's key.` });
          break;
        }
      }
    }

    // The body date handles this page paints, counted once here and read by R2 and R9-R10 alike.
    const painted = bodyDates(html);

    // R2-R5 - the footer key and the date it carries. Round 21 §1 made the key ride `datesPainted`: it states
    // one fact (where this page's dates were copied from) and paints only on a page that paints a date, so a
    // page with no date has no key by design - only a page that paints dates owes the reader one.
    const note = NOTE.exec(html);
    if (!note) {
      if (painted > 0) {
        fails.push({ rule: 'freshness-note-missing', detail: `${route}: this page paints ${painted} data-date handle(s) but carries no [data-freshness-note], so nothing on the page says where those dates were copied from. Round 21 §1 keeps the key on every page that paints a date (MS49 ask 3); a page with no date has no key by design.` });
      }
    } else {
      const noteId = /\bid="([^"]*)"/.exec(note[0])?.[1];
      const handle = GENERATED.exec(note[0]);
      const text = plain(note[2]);
      if (!handle) {
        if (BARE_DATE.test(text)) {
          fails.push({ rule: 'generated-date-unhandled', detail: `${route}: the freshness key says "${text.slice(0, 70)}" with no data-generated-on handle, so the date is prose a gate cannot read (D173). Add the handle with the ISO value.` });
        }
      } else if (!isRealDate(handle[1])) {
        fails.push({ rule: 'generated-date-invalid', detail: `${route}: data-generated-on="${handle[1]}" is not a calendar date. A key that prints a date the calendar does not have teaches the reader not to trust the key.` });
      } else {
        const today = now.toISOString().slice(0, 10);
        if (handle[1] > today) {
          fails.push({ rule: 'generated-date-future', detail: `${route}: data-generated-on="${handle[1]}" is later than today (${today}). The artifact claims a build day it has not had.` });
        } else {
          // The age is arithmetic a reader trusts, so it is done on UTC calendar days: `Date.UTC` takes a
          // 0-based month, and `Date.UTC('2026','11','29')` is December 29 (@measured 2026-11-29: this line
          // printed "-30 day(s) old" for an artifact built the day the gate ran). The selftest plants a
          // three-day-old key and requires the census to say three.
          const ageDays = (Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(Number(handle[1].slice(0, 4)), Number(handle[1].slice(5, 7)) - 1, Number(handle[1].slice(8, 10)))) / 86_400_000;
          census.push(`${route}: rebuilt ${handle[1]} - ${ageDays} day(s) old at the time this gate ran`);
        }
      }

      // R8 (MS76 round 6, F5, S178, D574) - a stamp naming a date must name THIS page's build. The line says the
      // dates were copied when the build ran; a feed's stored harvest date is a claim about a different event, and
      // the round-6 artifact printed exactly that: "Last checked Nov 13, 2026" on a page whose own key said
      // 2026-12-05 @measured 2026-12-05 by `grep -o "Last checked [A-Za-z]* [0-9]*" .design/rendered/dates.html`.
      const pageGenerated = GENERATED.exec(html)?.[1];
      for (const m of html.matchAll(LAST_CHECKED)) {
        const printed = m[1];
        if (!isRealDate(pageGenerated)) {
          fails.push({ rule: 'stamp-no-handle', detail: `${route}: "Last checked ${printed}" is printed with no readable data-generated-on handle on the page, so the stamp is a date the reader cannot trace to a build (MS76 F5, S178). Put the ISO date on the footer key's handle.` });
          continue;
        }
        const expected = /^\d{4}-\d{2}-\d{2}$/.test(printed) ? printed : formatSince(pageGenerated);
        if (printed !== expected) {
          fails.push({ rule: 'stamp-not-build-date', detail: `${route}: "Last checked ${printed}" but the page carries data-generated-on="${pageGenerated}" (${formatSince(pageGenerated)}). The stamp claims the dates were copied when this page was built, so it can only name the build - print buildStamp(), never a stored harvest date (MS76 F5, S178, D574).` });
        }
      }

      // R6 - a legend has to describe something the page actually paints.
      if (text.includes('*') && !html.includes(MARKER)) {
        fails.push({ rule: 'legend-names-a-glyph', detail: `${route}: the freshness key says "${text.slice(0, 80)}" but no element on the page carries data-freshness-marker. A key that explains a glyph no card paints is a legend for a symbol the reader cannot find (MS49 ask 4: the operator removed the * from the card and its definition from the footer together). Either paint the marker or delete the sentence that names it.` });
      }

      // R7 - a marker that IS painted must point somewhere real. The legend rule above decides whether the
      // glyph belongs on the page; this one decides whether the glyph, if present, is a working link rather
      // than a pointer into a wall (D205, the same class a dead route belongs to).
      for (const m of html.matchAll(/<a\b[^>]*data-freshness-marker[^>]*>/g)) {
        const href = /\bhref="([^"]*)"/.exec(m[0])?.[1] ?? '';
        if (!href.startsWith('#')) {
          fails.push({ rule: 'marker-destination-dead', detail: `${route}: a data-freshness-marker points at "${href || '(no href)'}"; the convention is an in-page jump to the key on the same page.` });
          continue;
        }
        const id = href.slice(1);
        if (!new RegExp(`\\bid="${id}"`).test(html)) {
          fails.push({ rule: 'marker-destination-dead', detail: `${route}: the marker href "#${id}" has no element with id "${id}" on this page - a pointer into a wall.` });
        } else if (noteId && id !== noteId) {
          fails.push({ rule: 'marker-points-elsewhere', detail: `${route}: the marker points at #${id} while the freshness key is id="${noteId}". One convention, one target.` });
        }
      }
    }

    // R9-R10 (MS81 A13, S212, D607) - the band's second freshness clause is a claim about the dates ON this page,
    // so it is held to the handles this page paints. It sits OUTSIDE the note branch on purpose: the pair is about
    // a page and its band, and a page that has lost the key entirely must still be caught claiming dates it has
    // none of. The census prints the pair for every route, so the figure a session quotes comes out of the gate
    // rather than out of a grep somebody ran once.
    const claims = html.includes(DATE_CLAUSE);
    census.push(`${route}: ${painted} body date handle(s) outside the band, date clause ${claims ? 'painted' : 'absent'}`);
    if (claims && painted === 0) {
      fails.push({ rule: 'date-claim-without-dates', detail: `${route}: the band says "${DATE_CLAUSE}" while this page paints 0 data-date handle outside its own footer - the clause promises dates the reader cannot find on the page (MS81 A13, S212, D607). A route the build gives no calendar date does not get a sentence about where its dates came from.` });
    } else if (!claims && painted > 0) {
      fails.push({ rule: 'date-claim-missing-where-dated', detail: `${route}: this page paints ${painted} data-date handle(s) outside its footer while the band no longer says where those dates were copied from - the freshness key is now half a key (MS81 A13, S212, D607). A page that lists dates owes the reader the provenance of the list.` });
    }
  }
  return { fails, census };
};

// A route is a file: `/404` is emitted as `404.html`, not `404/index.html`. The resolver lives in
// design/emitted-routes.mjs for exactly that reason - the first version of this gate built every path as
// `<route>/index.html` and read five of the six pages the build emitted (@measured 2026-11-29).
const pagesFrom = (dist) => servedRoutes(dist)
  .map((route) => { const f = pageFile(route, dist); return f ? { route, html: readFileSync(f, 'utf8') } : null; })
  .filter(Boolean);

if (!SELFTEST) {
  if (!existsSync(DIST)) { console.error(`check:freshness: no ${DIST} - run npm run build first`); process.exit(2); }
  const pages = pagesFrom(DIST);
  const cards = pages.reduce((n, p) => n + (p.html.match(/data-event-card/g) ?? []).length, 0);
  const markers = pages.reduce((n, p) => n + (p.html.match(/data-freshness-marker/g) ?? []).length, 0);
  const dynamic = pages.reduce((n, p) => n + (p.html.match(/data-dynamic="calendar"/g) ?? []).length, 0);
  console.log(`check:freshness - ${pages.length} page(s), ${cards} date card(s), ${dynamic} dynamic region(s), ${markers} marker(s) @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  const { fails, census } = freshnessFindings(pages);
  for (const l of census) console.log(`  INFO ${l}`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every page carries the build key, every dynamic region carries its marker, and no card stamps itself');
  process.exit(0);
}

// ---------------- selftest: plant each defect in a copy of dist, require the named FAIL
const SCRATCH = resolve('.design/tmp-freshness-selftest');
// The shipped key's opening, so the guard below refuses to plant against a footer that re-worded (D265).
const NOTE_LIT = "Dates on this page were copied from the club's schedule on <span data-generated-on=\"";
// Read out of the component's own words via DATE_CLAUSE above (one home for the literal), so a wording change
// in Footer.astro stops the selftest instead of silently planting nothing (D265).
const DELETED_LEGEND = "The * beside a date means the club's own schedule is where it came from.";
// The hero card (and its venue-address line) exists only on a dated render; a zero-state shipped artifact
// paints none. Read ADDRESS_LIT off a frozen dated render, and plant the index.html cases against it.
const FROZEN_OUT = resolve('.design/rendered-freshness-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) {
  console.error(`check:freshness:selftest: could not render the frozen dated snapshot (exit ${frozenRender.status}): ${frozenRender.stderr || frozenRender.stdout}`);
  process.exit(1);
}
const HOME_HTML = readFileSync(join(FROZEN_OUT, 'index.html'), 'utf8');
// The /dates stamp cases plant on the same frozen dated render: the zero-state shipped /dates carries no
// freshness note, and the stamp rules (R8) only run on a page whose note carries the build handle.
const FROZEN_DATES_HTML = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
// Read out of the shipped card, not typed from the component: MS77 (S193, D588) makes the hero name the first
// meeting whose hour has not ended, so the venue - and therefore this line - changes with the calendar. A typed
// address stops matching the day after the meeting it names ends, and the plantings that edit it become silent
// (D265) @measured 2026-12-06 by `npm run check:freshness:selftest` on a hero whose card had moved to 9 Dec.
// Round-18 task-5's unification moved the card into `Meeting.astro`, and the address line lost the EventCard's
// `text-ink-2 font-body` classes with it - the regex reads the class prefix the band actually paints, not the
// dead component's (D265: re-read Meeting.astro, not EventCard.astro).
const ADDRESS_LIT = /<p class="mt-1 text-body[^"]*" data-venue-address="[^"]*">[^<]*<\/p>/.exec(HOME_HTML)?.[0] ?? '';
// The shipped /dates page no longer paints a body stamp (operator, 2026-12-10: the footer's freshness note
// carries the same fact once per page), so the stamp plantings INJECT the line instead of reading it out of
// the artifact. The rule fires on any "Last checked <date>" wherever it is painted, so a planted stamp still
// proves the rule can fail by name - and the planting is keyed to the rule's own trigger, not to a literal
// the build stopped printing (D265).
const STAMP = (date) => `<p class="mt-2 tabular-nums lining-nums"><span class="text-label text-ink-3">Last checked ${date}</span></p>`;
const injectStamp = (h, date) => h.replace(/<\/main>/, `${STAMP(date)}</main>`);
if (!ADDRESS_LIT) { console.error('check:freshness:selftest: the hero card paints no venue-address line - the stamp plantings have nothing to edit, so re-read Meeting.astro before trusting this selftest (D265).'); process.exit(1); }

function plant(name, mutator, target = 'index.html', frozenBase = true) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = join(dir, target);
  if (!existsSync(file)) throw Error(`${target} is not in the built artifact - the walker cannot plant on a page the build did not emit`);
  if (target === 'index.html' && frozenBase) writeFileSync(file, HOME_HTML);
  if (target === 'dates/index.html' && frozenBase) writeFileSync(file, FROZEN_DATES_HTML);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page`);
  writeFileSync(file, next);
  // The verdict is read over every page in the copy: a planting that fires somewhere else on the site is
  // still a finding the gate would catch, and a page the walker cannot open is a page the gate never audits.
  return freshnessFindings(pagesFrom(dir)).fails.map((f) => f.rule);
}

// The route walker is itself a rule, so it is tested as one: a gate that audits five of six pages and calls
// that "every page" is a gate that passes by not looking.
const walked = pagesFrom(DIST);
const emitted = servedRoutes(DIST);
if (walked.length !== emitted.length) {
  const missed = emitted.filter((r) => !walked.some((p) => p.route === r)).join(', ');
  console.error(`check:freshness:selftest: the walker read ${walked.length} of the ${emitted.length} routes the build emitted (unread: ${missed}) - a page-file resolver that assumes <route>/index.html skips every flat-emitted route; use pageFile() in design/emitted-routes.mjs`);
  process.exit(1);
}

if (!HOME_HTML.includes(ADDRESS_LIT)) {
  console.error('check:freshness:selftest: the shipped card line this selftest edits is not in dist/client/index.html - re-read Meeting.astro and re-derive the planting rather than trusting this line (D265: a silent planting is a rule that stopped being tested).');
  process.exit(1);
}
if (!HOME_HTML.includes(NOTE_LIT)) {
  console.error('check:freshness:selftest: the shipped footer key this selftest edits is not in dist/client/index.html - re-read Footer.astro rather than trusting this line (D265).');
  process.exit(1);
}

// The two MS81 plantings need two different KINDS of page, and both are read off the artifact rather than typed:
// a route that paints a body date AND carries the clause (the deletion target), and a route that paints no body
// date (the insertion target). A typed route name goes stale the way a typed date does - the clause left `/chat`,
// `/join` and `/404` in this very change, so a selftest that assumed they carried it would have been editing
// markup that was no longer there (D265).
const targetFor = (route) => {
  const f = pageFile(route, DIST);
  if (f && f.startsWith(DIST)) return relative(DIST, f);
  const bare = route.replace(/^\//, '');
  return route === '/' ? 'index.html' : `${bare}/index.html`;
};
const datedClaim = walked.find((p) => bodyDates(p.html) > 0 && p.html.includes(DATE_CLAUSE));
if (!datedClaim) {
  console.error(`check:freshness:selftest: no served route both paints a data-date handle outside its footer and carries "${DATE_CLAUSE}" - the pair has nothing to measure. Either this build's calendar holds no date any page can show, or Footer.astro stopped printing the clause; re-read Footer.astro and Schedule.astro before trusting this selftest (D265).`);
  process.exit(1);
}
const undated = walked.filter((p) => bodyDates(p.html) === 0);
if (undated.length === 0) {
  console.error('check:freshness:selftest: every served route paints a data-date handle outside its footer, so the "a date clause with no dates behind it" planting has no target - re-read check-dated-surfaces.mjs (its RULED map) before trusting this selftest (D265).');
  process.exit(1);
}
const DATE_TARGET = targetFor(datedClaim.route);
const BARE_TARGETS = undated.map((p) => targetFor(p.route));
// The same defect on both shapes of route the build emits: a nested one and the flat one the walker exists to
// catch (`404.html`, not `404/index.html` - see design/emitted-routes.mjs).
//
// Round 21 §1 made the note ride `datesPainted`, so a route that paints no date has no note for the clause to
// be appended to - the old 'insert'-onto-a-bare-route mode is retired. The nested planting models the defect by
// stripping the date handles off a nested route that DOES paint dates and carry the clause: the note+clause
// stay, the dates leave, which is exactly the defect `date-claim-without-dates` names (MS81 A13). The flat
// planting (404.html) inserts the whole key instead, since a bare flat route has no note to append to. Both
// targets still prove the walker's nested and flat coverage, and both are read off the artifact, never typed
// (D265).
const nestedDated = walked.find((p) => targetFor(p.route).endsWith('/index.html') && bodyDates(p.html) > 0 && p.html.includes(DATE_CLAUSE));
if (!nestedDated) {
  console.error(`check:freshness:selftest: no nested route both paints a data-date handle outside its footer and carries "${DATE_CLAUSE}" - the date-claim-without-dates planting has no target. Re-read Footer.astro and Schedule.astro (D265).`);
  process.exit(1);
}
const NESTED_TARGET = targetFor(nestedDated.route);
const NESTED_STRIP = (h) => h.replace(/data-date="\d{4}-\d{2}-\d{2}"/g, '');
const FLAT_BARE = BARE_TARGETS.find((t) => !t.endsWith('/index.html'));
if (!FLAT_BARE) {
  console.error(`check:freshness:selftest: the routes that paint no body date are ${BARE_TARGETS.join(', ')} - the flat date-claim planting has no target, and a flat target is the one the walker exists to catch. Re-read design/emitted-routes.mjs before trusting the walker half of this selftest (D265).`);
  process.exit(1);
}
// Post-§1 the flat route carries no note (it paints no date), so this planting inserts the whole key - clause
// included - into the footer instead of appending to one that isn't there. The build date is computed at plant
// time, so the planting never carries a stale literal and never trips generated-date-future (D265).
const insertKey = (h) => {
  const iso = new Date().toISOString().slice(0, 10);
  return h.replace(/<\/footer>/, `<p id="data-note" data-freshness-note>Dates on this page were copied from the club's schedule on <span data-generated-on="${iso}">${iso}</span>.</p></footer>`);
};

// Append a sentence to the page's own freshness key, whichever route carries it. Used instead of editing the
// date clause in place, because MS81 made that clause conditional (S212, D607) and a mutator keyed on the clause
// would go silent the day a route stops painting a date.
const inNote = (sentence) => (h) => h.replace(/(<p id="data-note"[^>]*>)([\s\S]*?)(<\/p>)/, (_m, open, body, close) => `${open}${body} ${sentence}${close}`);

const CASES = [
  ['control-shipped-artifact', null],
  // The per-card stamp the operator refused, put back inside the hero card.
  ['stamp-inside-card', (h) => h.replace(ADDRESS_LIT, `${ADDRESS_LIT}<p class="mt-1 text-label text-ink-3">Last checked Nov 13, 2026</p>`)],
  // A dated page loses its whole key: §1 keeps the note on every page that paints a date, so this is the
  // defect the gated freshness-note-missing rule names (the date-claim pair co-fires - the note IS the clause).
  ['freshness-note-missing', (h) => h.replace(/<p id="data-note"[^>]*>[\s\S]*?<\/p>/, '')],
  ['generated-date-unhandled', (h) => h.replace(/<span data-generated-on="[^"]*"[^>]*>[^<]*<\/span>/, 'Nov 29, 2026')],
  ['generated-date-invalid', (h) => h.replace(/data-generated-on="\d{4}-\d{2}-\d{2}"/, 'data-generated-on="2026-02-30"')],
  ['generated-date-future', (h) => h.replace(/data-generated-on="\d{4}-\d{2}-\d{2}"/, 'data-generated-on="2099-01-01"')],
  // The legend the operator deleted, put back while no card carries the glyph it names. It is APPENDED to the key
  // rather than swapped for the date clause: since MS81 the clause is conditional, and a planting that deleted it
  // would quietly also be planting the new `date-claim-missing-where-dated` defect on a dated page - two rules in
  // one mutation is how a selftest starts proving nothing.
  ['legend-names-a-glyph', inNote(DELETED_LEGEND)],
  // The control that proves the rule is about the pair: a legend WITH a marker painted on the page is clean.
  ['legend-with-marker-clean', (h) => inNote(DELETED_LEGEND)(h).replace(ADDRESS_LIT, `${ADDRESS_LIT}<p class="mt-1 text-label text-ink-3"><a href="#data-note" data-freshness-marker aria-label="How current is this date?">*</a></p>`)],
  // A marker pointing at an id that does not exist on the page is a pointer into a wall (D205).
  ['marker-destination-dead', (h) => h.replace(ADDRESS_LIT, `${ADDRESS_LIT}<p class="mt-1 text-label text-ink-3"><a href="#not-here" data-freshness-marker aria-label="How current is this date?">*</a></p>`)],
  // MS76 (round 6, F5, S178, D574): the stamp names the feed's harvest date instead of the build it sits on.
  // The page no longer paints one (operator, 2026-12-10), so the planting puts one back - the rule guards a
  // stamp wherever it appears, and a stamp painted back in the wrong register must go red.
  ['stamp-not-build-date', (h) => injectStamp(h, 'Nov 13, 2026'), 'dates/index.html'],
  // The same rule in the other direction: a page whose stamp agrees with its key is clean; this one proves the
  // rule is about the PAIR and not about the words.
  ['stamp-date-moved-but-handle-moved-too-clean', (h) => injectStamp(h, 'Jan 9, 2026').replace(/data-generated-on="\d{4}-\d{2}-\d{2}"/, 'data-generated-on="2026-01-09"'), 'dates/index.html'],
  // The stamp with no handle anywhere on the page: nothing proves what it is a stamp of.
  ['stamp-no-handle', (h) => injectStamp(h, 'Nov 13, 2026').replace(/<span data-generated-on="[^"]*"[^>]*>[^<]*<\/span>/, ''), 'dates/index.html'],
  // MS81 A13 (S212, D607), the defect this milestone exists to close: the date clause painted on a route the
  // build gives no calendar date. Post-§1 a bare route has no note to append to, so the mutator strips the date
  // handles off a nested route that DOES paint dates and carry the clause (see NESTED_TARGET above): the clause
  // stays, the dates leave.
  ['date-claim-without-dates', NESTED_STRIP, NESTED_TARGET],
  // The same defect on the flat-emitted route, so the walker's coverage is tested by the new rule as well.
  ['date-claim-without-dates', insertKey, FLAT_BARE, false],
  // ...and the pair from the other side: a page that DOES paint dates loses the clause.
  ['date-claim-missing-where-dated', (h) => h.replace(DATE_CLAUSE, ''), DATE_TARGET],
];

let wrong = 0;
console.log(`check:freshness selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, target = 'index.html', frozenBase = true] of CASES) {
  let got;
  try { got = plant(expected, mutator, target, frozenBase); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected === 'control-shipped-artifact' || expected.endsWith('-clean')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected} [${target}]: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
  } else {
    const ok = got.includes(expected);
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected} [${target}]: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
    if (!ok) wrong++;
  }
}

// The mutation D471 demands: the card rule must be about the card, not about provenance words anywhere. Take
// the data-event-card handle away from the same planted sentence and the rule goes silent - proof the gate
// reads the handle the artifact carries (D173) rather than any text on the page.
const sentence = '<div class="card"><p>Last checked Nov 13, 2026</p></div>';
const withHandle = freshnessFindings([{ route: '/fixture', html: `<div data-event-card>${sentence}</div><p data-freshness-note id="data-note">This page was rebuilt on <span data-generated-on="2026-11-29">Nov 29, 2026</span></p>` }]).fails.map((f) => f.rule);
const withoutHandle = freshnessFindings([{ route: '/fixture', html: `${sentence}<p data-freshness-note id="data-note">This page was rebuilt on <span data-generated-on="2026-11-29">Nov 29, 2026</span></p>` }]).fails.map((f) => f.rule);
// MS56 (S134, D518): the same sentence planted in a `<li data-event-card>` - a `/dates` row - must fire too.
// A rule that reads only `<div>` would cover the hero and pass the three rows, which is the coverage hole
// this milestone exists to close, so it is tested as a mutation rather than assumed.
const inRow = freshnessFindings([{ route: '/fixture', html: `<li data-surface="row" data-event-card>${sentence}</li><p data-freshness-note id="data-note">This page was rebuilt on <span data-generated-on="2026-11-29">Nov 29, 2026</span></p>` }]).fails.map((f) => f.rule);
const rowOk = inRow.includes('stamp-inside-card');
const mutationOk = withHandle.includes('stamp-inside-card') && !withoutHandle.includes('stamp-inside-card') && rowOk;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: the same stamp fires inside a data-event-card (${withHandle.join(',')}) and goes silent outside one (${withoutHandle.join(',') || 'nothing'}), and fires inside a row wrapper too (${inRow.join(',') || 'nothing'})`);
if (!mutationOk) wrong++;

// The census age is arithmetic a reader trusts, so it is tested rather than asserted. `Date.UTC` takes a
// 0-based month: the first version of this line turned a same-day build into "-30 day(s) old".
const threeDays = new Date(Date.now() - 3 * 86_400_000).toISOString().slice(0, 10);
const today = new Date().toISOString().slice(0, 10);
const fixture = (iso) => freshnessFindings([{ route: '/fixture', html: `<p data-freshness-note id="data-note">This page was rebuilt on <span data-generated-on="${iso}">a date</span></p>` }]).census;
const aged = fixture(threeDays);
const fresh = fixture(today);
const ageOk = aged.some((l) => l.includes(' 3 day(s) old')) && fresh.some((l) => l.includes(' 0 day(s) old'));
console.log(`  ${ageOk ? 'ok   ' : 'WRONG'} age arithmetic: a ${threeDays} key reads "${aged[0] ?? 'nothing'}", a key dated ${today} reads "${fresh[0] ?? 'nothing'}"`);
if (!ageOk) wrong++;

// MS81 A13 (S212, D607) mutation: the pair must be about the HANDLES OUTSIDE THE BAND, not about date-shaped
// words and not about the dates the band itself prints (its build key, its colophon year, its own chrome).
// Four states, asserted on the date-claim rules only so no other rule can carry the verdict:
//   a clause over a handle inside the footer  -> fires (a band date is not a calendar date)
//   the same page with no clause              -> silent
//   a handle outside the footer, no clause    -> fires the other rule
//   date-shaped prose, no handle, no clause   -> silent (the gate reads the handle, not a keyword, D173)
const KEY = (clause) => `<p id="data-note" data-freshness-note>This page was rebuilt on <span data-generated-on="${today}">a date</span>.${clause ? ` ${DATE_CLAUSE}` : ''}</p>`;
const claimRules = (html) => freshnessFindings([{ route: '/fixture', html }]).fails.map((f) => f.rule).filter((r) => r.startsWith('date-claim'));
const chromeOnlyClaim = claimRules(`<footer>${KEY(true)}<span data-date="2026-12-09">Dec 9</span></footer>`);
const chromeOnlyQuiet = claimRules(`<footer>${KEY(false)}<span data-date="2026-12-09">Dec 9</span></footer>`);
const bodyDateQuiet = claimRules(`<main><li data-surface="row" data-event-card data-date="2026-12-09">Dec 9</li></main><footer>${KEY(false)}</footer>`);
const bodyDateClaim = claimRules(`<main><li data-surface="row" data-event-card data-date="2026-12-09">Dec 9</li></main><footer>${KEY(true)}</footer>`);
const proseOnly = claimRules(`<main><p>The club met 9 Dec 2026.</p></main><footer>${KEY(false)}</footer>`);
const pairOk = chromeOnlyClaim.includes('date-claim-without-dates') && chromeOnlyQuiet.length === 0
  && bodyDateQuiet.includes('date-claim-missing-where-dated') && bodyDateClaim.length === 0
  && proseOnly.length === 0;
console.log(`  ${pairOk ? 'ok   ' : 'WRONG'} date-claim mutation: the clause over a handle inside the band fires (${chromeOnlyClaim.join(',') || 'nothing'}), the same page without it is silent (${chromeOnlyQuiet.join(',') || 'nothing'}), a row handle outside the band with no clause fires (${bodyDateQuiet.join(',') || 'nothing'}), the pair together is silent (${bodyDateClaim.join(',') || 'nothing'}), and date-shaped prose with no handle is silent (${proseOnly.join(',') || 'nothing'})`);
if (!pairOk) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + 3} checks wrong` : `ok - ${CASES.length} cases + the card-handle mutation + the date-claim mutation + the age arithmetic, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
