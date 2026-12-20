#!/usr/bin/env node
// check:card-parity — one date paints the same facts on every surface that prints it, and the fields a
// preview leaves out are printed as a census rather than left to memory.
//
//   npm run check:card-parity            # over the built dist/client
//   npm run check:card-parity:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-card-parity.mjs --dist dist/client
//
// WHY THIS GATE EXISTS (MS49, S128, D511 — the operator's walk of 2026-11-29: "The event card on the root page
// still has different content from the event cards on the /dates page. Surely you can see that. Is there a
// reason for the inconsistency?")
//
// Before MS49 the two surfaces were the same object drawn twice. `HeroSection.astro` wrote `rounded-card` five
// times and `EventRow.astro` once; the row printed name + street + city + state, the card printed the name
// alone; the row's heading carried the date, the card's did not; the row carried sign-up links, the card did
// not. A visitor reading both got two descriptions of one meeting and no gate could tell which was true.
// A truncation is not a defect — a hero preview that carried every field would be a second calendar, which
// D306 already refused. A truncation nobody wrote down IS a defect: nothing in the tree said which fields the
// hero was allowed to leave out, so the day the hour or the venue drifted between the two surfaces the build
// stayed green and a visitor read two different facts about one meeting.
//
// Both surfaces now come from `src/components/EventCard.astro`, and what is left to drift is exactly what this
// gate reads off the built artifact (D173): the hour sentence, the venue name, the venue address, the leaf's
// weekday, and the set of sign-up destinations.
//
// What it enforces:
//   FAIL fact-disagrees        the same ISO date carries a different hour sentence, a different venue name, or
//                              a different venue address on two surfaces
//   FAIL exits-disagree        the same date offers a different set of RSVP platforms on two surfaces
//   FAIL leaf-weekday-wrong    a date leaf paints a weekday that date does not have — the one fact a leaf
//                              invents rather than copies, and the one no other gate reads
//   FAIL card-date-unhandled   a card prints a date with no `data-date` or `<time datetime>` handle, so the
//                              comparison has nothing to key on (D173)
//   FAIL venue-handle-disagrees the wrapper's `data-venue-key` and the card's `data-venue-name` name two
//                              different rooms (D471: the rule reads the handles, so a handle must not lie)
//   FAIL venue-handle-unprinted  a venue handle names a room whose name is not painted in the card's prose
//   FAIL card-title-after-date   the standalone card's h2 is painted AFTER its data-head hour line, so a stacked
//                              reader meets "Dec 9 · 6:00 pm – 8:00 pm Central · Next meeting" and learns what
//                              the card is only after the date it labels (MS81, A2, the round-7 read). The rule
//                              is on the CARD only: a /dates row leads with its date on purpose, and that order
//                              is check:row-geometry's `row-heading-before-date` (D313, re-derived from
//                              `row-date-out-of-head` under **S211**/**D606**), not this gate's — one
//                              rule, one home (S015).
//   INFO  detail census        per surface, which of the six fields it paints — date, hour, heading, venue
//                              name, venue address, map exit, sign-up exits — printed so the difference between
//                              the hero card and a row is a reading, not an impression
//
// Deliberately NOT enforced: that every surface paints every field (see above); that the hero heading names a
// date; that the card carry the map anchor. Those are design choices the operator owns, and this gate reports
// them rather than failing them.
// Cost @measured 2026-11-29 by `node scripts/check-card-parity.mjs` / `--selftest` (Linux native, Node 24.22.1,
// no browser): gate 0.05s, selftest 0.10s.
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');

// A "date surface" is an element that carries one of the handles the surfaces put on their own wrapper:
// `data-event-card` (the hero), `data-surface="row"` (a /dates list item), or `data-surface="meeting"`
// (the one `<Meeting>` band round 18 §5 unified — `/chat` and `/join` carry it, and `/`'s hero carries it
// INSIDE its own `data-event-card` wrapper, so the hero reads once as a card and its band reads once as a
// card with the same facts; the comparison is the point, and a duplicate that agrees is a census row, not
// a finding). The component inside is shared; the wrapper is the surface's own. MS56 (S134, D518) put
// `data-event-card` on the row's `<li>` too, so the kind is read from `data-surface`, not from which
// handle the regex happened to match first - a greedy `[^>]*` finds the last one in the tag, and labelling
// every row a "card" would quietly retire the row half of this gate's comparison (D173: the handle is the
// contract, so the contract is read off the attribute).
const SURFACE = /<(div|li)\b[^>]*(data-event-card|data-surface="row"|data-surface="meeting")[^>]*>/g;
const TIME = /<time datetime="(\d{4}-\d{2}-\d{2})">([\s\S]*?)<\/time>/;
const HEAD = /<h2[^>]*>([\s\S]*?)<\/h2>/;
// The card's title since round 18 §5's unification is the band's kicker paragraph, not an h2; the row
// keeps no h2, so the fallback reads the card and leaves the row's head null exactly as before.
// `[^>]*` after the class: task-5's fix put the `data-row-label` handle the kicker carries (D515/D173) on
// this element, and a regex pinned to the bare tag stops reading the card the day the attribute lands (D265).
const KICKER = /<p class="kicker"[^>]*>([\s\S]*?)<\/p>/;
const LEAF_WEEK = /<div[^>]*data-event-rail[^>]*>[\s\S]*?<p class="text-label text-ink-3">([A-Za-z]+)<\/p>/;
// Two prose zones, in the order the record reads them: the row's flat `data-copy-prose` div (the non-greedy
// `</div>` match reads it because the wrapper holds no nested div), else the card's copy lane — the
// `[data-copy]` element since round 18 §5 made the band the card, read as its SUBTREE (the lane holds the
// rail and the facts column as nested divs, so the flat match cannot read it; subtree() counts depth).
// `data-copy(?!-)`: a word boundary alone also matches `data-copy-prose`, and the row's lane is a `dl`,
// never reached here (the row always carries the prose div).
const PROSE = /<div[^>]*\bdata-copy-prose\b[^>]*>/;
const COPY_LANE = /<div[^>]*\bdata-copy(?!-)[^>]*>/;
const VENUE_NAME = /\bdata-venue-name="([^"]*)"/;
const VENUE_ADDRESS = /\bdata-venue-address="([^"]*)"/;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// Astro escapes apostrophes in TEXT but not in attribute values, so a handle and the sentence beside it
// can differ by `&#39;` alone @measured 2026-11-29 by grepping dist/client/dates/index.html for
// "Kowalski": the attribute reads `Kowalski's Market`, the paragraph reads `Kowalski&#39;s Market`.
// A comparison that decodes neither half reports a real venue as unprinted.
const DECODE = { '&#39;': "'", '&#x27;': "'", '&quot;': '"', '&#34;': '"', '&amp;': '&', '&ndash;': '\u2013', '&mdash;': '\u2014', '&rsquo;': '\u2019', '&lsquo;': '\u2018', '&nbsp;': ' ' };
const plain = (s) => String(s ?? '').replace(/<[^>]*>/g, ' ').replace(/[&&][a-z0-9#]+;/g, (m) => DECODE[m] ?? m).replace(/\s+/g, ' ').trim();
// A date written as words is a fact the parity gate cannot key on, which is exactly why rule
// `card-date-unhandled` exists: the surface must carry a handle, not just say the day.
const DATE_WORDS = /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\s+(January|February|March|April|May|June|July|August|September|October|November|December)\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/;

/** One surface's facts, read off the artifact rather than from a component's memory (D173). */
function readSurface(html, tag) {
  const body = subtree(html, html.indexOf(tag));
  const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(tag)?.[1]
    ?? TIME.exec(body)?.[1] ?? null;
  const key = /\bdata-venue-key="([^"]*)"/.exec(tag)?.[1] ?? null;
  const name = VENUE_NAME.exec(body)?.[1] ?? null;
  const proseTag = PROSE.exec(body) ?? COPY_LANE.exec(body);
  const prose = plain(proseTag ? subtree(body, proseTag.index) : '');
  // The hour is the <time> element's visible sentence: its sr-only half stripped, and the LAST span read.
  // The row's relative word ("Today, ") is a span before the hour when the date is today, and the old
  // first-`text-label text-ink-3`-span reader took the WORD as the hour on the meeting's own day, on both
  // surfaces; the sentence itself is the fact MS49 compares, and it is byte-for-byte the row's span since
  // round 18 §5 put the band's hour in the row's register.
  const timeInner = TIME.exec(body)?.[2] ?? '';
  const spans = [...timeInner.replace(/<span class="sr-only">[\s\S]*?<\/span>/g, '')
    .matchAll(/<span[^>]*>([^<]*)<\/span>/g)];
  const hour = spans.length ? spans[spans.length - 1][1] : null;
  const headMatch = HEAD.exec(body) ?? KICKER.exec(body);
  const titleAt = [body.search(/<h2\b/), body.search(/<p class="kicker"/)].filter((i) => i >= 0).sort((a, b) => a - b)[0] ?? -1;
  return {
    date,
    hour,
    head: plain(headMatch?.[1] ?? ''),
    leaf: LEAF_WEEK.exec(body)?.[1] ?? null,
    // The name the card prints is the name its own handle carries; a wrapper key with no inner handle still
    // counts, so a surface that lost the component still reports the room it claims.
    venue: name ?? key,
    venueKey: key,
    venueNameHandle: name,
    address: VENUE_ADDRESS.exec(body)?.[1] ?? null,
    prose,
    map: /data-cta="venue-map"/.test(body),
    // Where the card's own name sits relative to the hour line it labels. Both indexes are inside the card's
    // own subtree, so a heading on the page above the card cannot satisfy the rule (MS81, A2). The hour
    // line is the <time> element itself: the card has no `data-head` wrapper since the unification, and the
    // row is not judged here (its order is check:row-geometry's rule).
    titleAt,
    headAt: body.indexOf('<time'),
    exits: [...body.matchAll(/\bdata-rsvp-platform="([^"]*)"/g)].map((m) => m[1]).sort(),
  };
}

/** The next real opening tag of `name` at or after `from` - `indexOf('<li')` also finds `<link`, and a
 * head link inside a page would then be counted as a row that never closes. */
function nextOpen(html, name, from) {
  let i = from;
  while (i < html.length) {
    const o = html.indexOf(`<${name}`, i);
    if (o === -1) return -1;
    const ch = html[o + name.length + 1];
    if (ch === '>' || ch === ' ' || ch === '/') return o;
    i = o + 1;
  }
  return -1;
}

/** Everything from an opening tag to its matching close, inclusive, with depth counted on that tag name
 * alone. `</li>` is name.length + 3 characters, not + 2: off-by-one here leaves the last `>` off the slice
 * and the planted row nests into its own close tag, which is the bug a selftest can only find if one of its
 * cases is a duplicate of a shipped surface. */
function subtree(html, start) {
  const name = /<(div|li)\b/.exec(html.slice(start, start + 5))?.[1] ?? 'div';
  let depth = 0, i = start;
  while (i < html.length) {
    const o = nextOpen(html, name, i);
    const c = html.indexOf(`</${name}>`, i);
    if (c === -1) return html.slice(start);
    if (o !== -1 && o < c) { depth++; i = o + name.length + 1; continue; }
    depth--; i = c + name.length + 3;
    if (depth === 0) return html.slice(start, i);
  }
  return html.slice(start);
}

const surfacesOf = (dist) => servedRoutes(dist).flatMap((route) => {
  const f = pageFile(route, dist);
  if (!f) return [];
  const html = readFileSync(f, 'utf8');
  return [...html.matchAll(SURFACE)].map((m) => ({
    route,
    kind: m[0].includes('data-surface="row"') ? 'row' : 'card',
    ...readSurface(html, m[0]),
  }));
});

/** What one surface says about itself: does it carry a readable date, is its leaf honest, do its own
 * venue handles agree with what it prints? */
function surfaceFindings(s) {
  const fails = [];
  if (!s.date) {
    if (DATE_WORDS.test(`${s.head} ${s.prose}`)) {
      return [{ rule: 'card-date-unhandled', detail: `${s.route} (${s.kind}): the surface prints no data-date and no <time datetime>, yet says a date in words, so the parity rule has nothing to compare and the date is prose a gate cannot read (D173).` }];
    }
    return [];
  }
  // The leaf paints the abbreviation ("Sat"), so the comparison is on the abbreviation, not the full
  // weekday name - a rule that only accepted "Saturday" would fail every honest card in the repo.
  const want = WEEKDAYS[new Date(`${s.date}T00:00:00Z`).getUTCDay()].slice(0, 3);
  if (s.leaf && s.leaf !== want) {
    fails.push({ rule: 'leaf-weekday-wrong', detail: `${s.route} (${s.kind}): the date leaf paints "${s.leaf}" but ${s.date} is a ${want}. The weekday is the one thing a leaf writes rather than copies, and a wrong weekday tells a visitor the meeting is on a day it is not on.` });
  }
  if (s.venueKey && s.venueNameHandle && s.venueKey !== s.venueNameHandle) {
    fails.push({ rule: 'venue-handle-disagrees', detail: `${s.route} (${s.kind}): the wrapper's data-venue-key="${s.venueKey}" and the card's data-venue-name="${s.venueNameHandle}" name two different rooms. Every gate that groups venue bands reads one of them, so a disagreement is a band built on a room the page never printed (D471).` });
  }
  if (s.venue && !s.prose.includes(s.venue)) {
    fails.push({ rule: 'venue-handle-unprinted', detail: `${s.route} (${s.kind}): the card carries venue "${s.venue}" in its handle but does not print that name in its prose. A handle nobody can see is a fact the visitor never gets (D173).` });
  }
  // A card that names itself paints the name before the date it is the name of. A ROW is not judged here: its
  // order is `check:row-geometry`'s rule, and duplicating it here would put one rule in two homes (S015).
  if (s.kind === 'card' && s.titleAt >= 0 && s.headAt >= 0 && s.titleAt > s.headAt) {
    fails.push({ rule: 'card-title-after-date', detail: `${s.route} (${s.kind}): the card's h2 "${s.head}" is painted after its data-head hour line, so a reader meets ${s.date} and its hour before they learn the card is the next meeting. Draw the title in the band above the grid (EventCardTitle.astro's card branch - the kicker h2) - the round-7 read's A2 (MS81).` });
  }
  return fails;
}

/** What two surfaces that print the SAME date disagree about. */
const fieldFails = (a, b, field, label, noun) => (a[field] && b[field] && a[field] !== b[field]
  ? [{ rule: 'fact-disagrees', detail: `${a.date}: ${label} "${a[field]}" on ${a.route} (${a.kind}) vs "${b[field]}" on ${b.route} (${b.kind}). ${noun}` }]
  : []);

function crossSurfaceFindings(list) {
  const fails = [];
  for (let i = 1; i < list.length; i++) {
    const a = list[0], b = list[i];
    fails.push(...fieldFails(a, b, 'hour', 'hour', 'One meeting cannot start at two hours, and both surfaces are built from the same feed read.'));
    fails.push(...fieldFails(a, b, 'venue', 'venue', 'The card and the row are the same component; a venue that differs between them is a venue one of them invented.'));
    fails.push(...fieldFails(a, b, 'address', 'address', 'Both paint the address line; a different address is a different meeting place.'));
    if (a.exits.length && b.exits.length && a.exits.join('|') !== b.exits.join('|')) {
      fails.push({ rule: 'exits-disagree', detail: `${a.date}: ${a.route} (${a.kind}) offers sign-up on ${a.exits.join(', ')} while ${b.route} (${b.kind}) offers ${b.exits.join(', ')}. Both come from the same resolver call for the same date, so a card that offers fewer is a card built from a different answer (D264).` });
    }
  }
  return fails;
}

function parityFindings(surfaces) {
  const fails = surfaces.flatMap(surfaceFindings);
  const census = [];
  const byDate = {};
  for (const s of surfaces) if (s.date) (byDate[s.date] ??= []).push(s);
  for (const list of Object.values(byDate)) {
    if (list.length < 2) continue;
    fails.push(...crossSurfaceFindings(list));
    const fields = ['date', 'hour', 'heading', 'venue name', 'venue address', 'map exit', 'sign-up exits'];
    for (const s of list) {
      const painted = [s.date, s.hour, s.head, s.venue, s.address, s.map, s.exits.length];
      census.push(`${s.route} ${s.kind} (${s.date}): ${fields.filter((_, i) => painted[i]).join(', ')} - not: ${fields.filter((_, i) => !painted[i]).join(', ') || 'nothing'}`);
    }
  }
  return { fails, census };
}

if (!SELFTEST) {
  if (!existsSync(DIST)) { console.error(`check:card-parity: no ${DIST} - run npm run build first`); process.exit(2); }
  const surfaces = surfacesOf(DIST);
  const cards = surfaces.filter((s) => s.kind === 'card').length;
  const rows = surfaces.filter((s) => s.kind === 'row').length;
  console.log(`check:card-parity - ${surfaces.length} date surface(s): ${cards} card(s), ${rows} row(s) @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (args.includes('--debug')) for (const s of surfaces) console.log(`  ${s.route} ${s.kind} ${JSON.stringify(s)}`);
  const { fails, census } = parityFindings(surfaces);
  for (const l of census) console.log(`  INFO ${l}`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every surface that prints a date prints the same facts about it; the fields a preview leaves out are printed above');
  process.exit(0);
}

// ---------------- selftest
const SCRATCH = resolve('.design/tmp-card-parity-selftest');
// The literals below are read out of a frozen dated render, not the shipped artifact: a zero-state build
// paints no hero card for the literals to read (D265). The frozen clock is the day before the Dec 19 meeting.
const FROZEN_OUT = resolve('.design/rendered-card-parity-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) {
  console.error(`check:card-parity:selftest: could not render the frozen dated snapshot (exit ${frozenRender.status}): ${frozenRender.stderr || frozenRender.stdout}`);
  process.exit(1);
}
const shipped = readFileSync(join(FROZEN_OUT, 'index.html'), 'utf8');
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-surface="row"')) { console.error('check:card-parity:selftest: the frozen render paints no /dates rows - re-derive the frozen clock (D265).'); process.exit(1); }
if (!shipped.includes('data-surface="next-meeting"')) {
  console.error('check:card-parity:selftest: the frozen render paints no hero card - re-derive the frozen clock (D265).');
  process.exit(1);
}
// Both literals are READ out of the artifact rather than typed here. The hero's hour and venue change with the
// calendar (MS77 makes the hero name the first meeting that has not ended), so a literal hard-coded to one
// meeting stops matching the day after it ends and the selftest silently plants nothing (D265) - which is
// exactly what `12:00 pm – 1:00 pm Central` did on a render whose hero was 9 Dec @measured 2026-12-06.
const heroAt = shipped.match(/<div[^>]*data-surface="next-meeting"[^>]*>/)?.index ?? 0;
const heroSub = shipped.slice(heroAt);
/* Round 18 §5: the hero card IS the band, and the band's hour rides `<time>` with a bare-visible-span
   shape, so the literal the hour planting edits is the time element itself, read off the artifact. The
   planting swaps the hour inside it (the last span — the relative word, when the date is today, is a span
   before the hour sentence). */
const HERO_TIME_LIT = /<time[^>]*>[\s\S]*?<\/time>/.exec(heroSub)?.[0] ?? '';
const swapLastSpan = (html, text) => {
  const parts = [...html.matchAll(/<span[^>]*>[^<]*<\/span>/g)];
  if (!parts.length) throw Error('the time element carries no span to plant (D265)');
  const last = parts[parts.length - 1][0];
  return html.replace(last, last.replace(/>([^<]*)</, `>${text}<`));
};
/* MS78 (S194, D589) put the map pin inside the venue-name line, so the line is no longer `>text</p>`: the whole
   element is the unit the plantings replace, and the class string is whatever the card writes today. Both
   are read off the artifact rather than typed, so a markup change shows up as "the literal is not in the page"
   instead of a planting that edits nothing (D265). */
const VENUE_NAME_LIT = /<p\b[^>]*data-venue-name="[^"]*"[^>]*>[\s\S]*?<\/p>/.exec(heroSub)?.[0] ?? '';
const VENUE_ADDRESS_ATTR = /data-venue-address="[^"]*"/.exec(heroSub)?.[0] ?? '';
const HERO_WEEKDAY_LIT = /<div[^>]*data-event-rail[^>]*>.*?<p class="text-label text-ink-3">([A-Za-z]{1,3})<\/p>/.exec(heroSub)?.[0] ?? '';
const HERO_DATE = /data-surface="next-meeting"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/.exec(shipped)?.[1] ?? '';
/* Round 18 §5: the card's title is the band's kicker paragraph, not an h2 with a data-row-label handle —
   task-5's fix put the handle back ON the kicker (D515: the heading's words and its handle keep one home),
   so the literal reads the element with whatever attributes it carries. The literal is the painted element
   itself, still read off the artifact (D265). */
const HERO_HEADING_LIT = /<p class="kicker"[^>]*>[^<]*<\/p>/.exec(heroSub)?.[0] ?? '';
for (const [name, lit] of [['the hour sentence', HERO_TIME_LIT], ['the venue-name line', VENUE_NAME_LIT], ['the venue-address handle', VENUE_ADDRESS_ATTR], ['the leaf weekday line', HERO_WEEKDAY_LIT], ['the card date handle', ` data-date="${HERO_DATE}"`], ['the card heading', HERO_HEADING_LIT]]) {
  if (!lit || !shipped.includes(lit)) {
    console.error(`check:card-parity:selftest: ${name} this selftest edits is not in dist/client/index.html - re-read Meeting.astro rather than trusting this literal (D265: a silent planting is a rule that stopped being tested).`);
    process.exit(1);
  }
}

/** Mutate only the hero card's subtree, so a planting cannot leak into the rows. */
const inHero = (h, fn) => {
  const i = h.indexOf('<div data-surface="next-meeting"');
  if (i === -1) throw Error('the hero card is not in the built page');
  const sub = subtree(h, i);
  const next = fn(sub);
  if (next === sub) throw Error('planting changed nothing - the markup it edits is not in the hero card');
  return h.slice(0, i) + next + h.slice(i + sub.length);
};

function plant(name, mutator, target = 'index.html') {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = join(dir, target);
  if (!existsSync(file)) throw Error(`${target} is not in the built artifact`);
  // Parity compares home against /dates, so both surfaces start from the frozen dated render - planting
  // one against the live zero-state other measures nothing (zero state, from 2026-12-20).
  writeFileSync(join(dir, 'index.html'), shipped);
  writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw Error(`planting ${name} changed nothing - the markup it edits is not in the built page`);
  writeFileSync(file, next);
  return parityFindings(surfacesOf(dir)).fails.map((f) => f.rule);
}

const CASES = [
  ['control-shipped-artifact', null],
  // The hero says a different hour than the row for the same date: the exact way a visitor gets two facts.
  // The hour literal is the <time> element (round 18 §5's card shape); the planting swaps the hour inside it.
  ['fact-disagrees', (h) => inHero(h, (s) => s.replace(HERO_TIME_LIT, swapLastSpan(HERO_TIME_LIT, '2:00 pm \u2013 3:00 pm Central')))],
  // The hero names a venue the row does not - one of them invented it.
  ['fact-disagrees', (h) => inHero(h, (s) => s.replace(VENUE_NAME_LIT, '<p class="mt-2 text-label font-semibold text-ink" data-venue-name="Baker Street Cafe">Baker Street Cafe</p>'))],
  // The hero prints a different street for the same room.
  ['fact-disagrees', (h) => inHero(h, (s) => s.replace(VENUE_ADDRESS_ATTR, 'data-venue-address="12 Baker Street"'))],
  // The hero loses the Facebook exit the rows carry: same date, two answers from one resolver.
  ['exits-disagree', (h) => inHero(h, (s) => s.replace(/<a href="https:\/\/www\.facebook\.com\/groups\/matheapolis"[^>]*data-rsvp-platform="Facebook"[\s\S]*?<\/a>/, ''))],
  // A leaf whose weekday disagrees with its own ISO date. The weekday line is read off the shipped card, so a
  // hero that moved to another date still has a planting to edit (D265) @measured 2026-12-06.
  ['leaf-weekday-wrong', (h) => inHero(h, (s) => s.replace(HERO_WEEKDAY_LIT, HERO_WEEKDAY_LIT.replace(/>([A-Za-z]{1,3})<\/p>$/, '>Sun</p>')))],
  // The date written as prose only, with no handle: the comparison cannot run, so the rule must say so.
  ['card-date-unhandled', (h) => inHero(h, (s) => s.replace(` data-date="${HERO_DATE}"`, '').replace(`<time datetime="${HERO_DATE}">`, '<time>').replace(HERO_HEADING_LIT, HERO_HEADING_LIT.replace('</p>', `: ${HERO_DATE}</p>`)))],
  // An empty calendar state is not a parity surface: a card that prints no date must not fire.
  ['no-date-clean', (h) => inHero(h, () => '<div data-event-card class="max-w-measure"><p>Nothing scheduled yet.</p></div>')],
  // The same date printed twice on one page, with the same facts, is a duplicate the census reads - not a failure.
  ['row-pair-clean', (h) => {
    const i = h.indexOf('<li data-surface="row"');
    if (i === -1) throw Error('no dated row in the built /dates page');
    const sub = subtree(h, i);
    return h.slice(0, i + sub.length) + sub + h.slice(i + sub.length);
  }, 'dates/index.html'],
  // A row is allowed to lead with its date: the same byte order that fails the card must stay clean on a row,
  // or this gate is `check:row-geometry`'s rule wearing another name (S015).
  ['row-date-first-clean', null, 'dates/index.html'],
  // MS81 (A2) restored, re-derived for round 18 §5's card: the title is the band's kicker paragraph and
  // the hour line is the <time> element itself (the card has no `data-head` wrapper since the unification).
  // The planting moves the title below the hour sentence - the order the round-7 read named as the defect.
  ['card-title-after-date', (h) => inHero(h, (s) => {
    const k = /<p class="kicker"[^>]*>[^<]*<\/p>/.exec(s);
    const t = /<time[^>]*>[\s\S]*?<\/time>/.exec(s);
    if (!k || !t) throw Error('the hero card paints no kicker title or hour sentence - Meeting.astro is not drawing them (D265)');
    const rest = s.replace(k[0], '');
    const at = rest.indexOf(t[0]) + t[0].length;
    return rest.slice(0, at) + k[0] + rest.slice(at);
  })],
];

let wrong = 0;
console.log(`check:card-parity selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, target = 'index.html'] of CASES) {
  let got;
  try { got = plant(expected, mutator, target); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected === 'control-shipped-artifact' || expected.endsWith('-clean')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
  } else {
    const ok = got.includes(expected);
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
    if (!ok) wrong++;
  }
}

// The mutation D471 demands: the rules must read the handles the artifact carries, not any word that
// happens to appear. A wrapper key disagreeing with the card's own name handle fires; a key that agrees
// stays clean; and a handle naming a room the prose never printed fires on its own. The card fixture is
// round 18 §5's shape (the copy lane is a `[data-copy]` div, the hour a bare visible span); the row fixture
// keeps the `data-copy-prose` div the row still ships.
const cardHtml = '<div data-event-card data-venue-key="Angel Food Bakery"><div data-copy data-event-copy><p><time datetime="2026-12-05"><span class="sr-only">Friday, Dec 5 at </span><span class="text-label text-ink-3">12:00 pm Central</span></time></p><p class="mt-2 text-label font-semibold" data-venue-name="Angel Food Bakery">Angel Food Bakery</p></div></div>';
const cardHtmlNoName = '<div data-event-card data-venue-key="Angel Food Bakery"><div data-copy data-event-copy><p><time datetime="2026-12-05"><span class="sr-only">Friday, Dec 5 at </span><span class="text-label text-ink-3">12:00 pm Central</span></time></p></div></div>';
const rowHtml = (key, printed) => `<li data-surface="row" data-date="2026-12-05"${key ? ` data-venue-key="${key}"` : ''}><div data-copy><p><time datetime="2026-12-05"><span class="sr-only">Friday, Dec 5 at </span><span class="text-label text-ink-3">12:00 pm Central</span></time></p></div><div data-copy-prose><p class="mt-2 text-label font-semibold text-ink" data-venue-name="Angel Food Bakery">${printed}</p></div></li>`;
const surfacesFrom = (html, kind) => {
  // The WHOLE opening tag, not the handle substring: `data-venue-key` lives on the wrapper, and a tag
  // string that is only the handle would make every fixture look handle-less (D173).
  const m = /<(div|li)\b[^>]*(data-event-card|data-surface="row")[^>]*>/.exec(html);
  return { route: '/fixture', kind, ...readSurface(html, m[0]) };
};
const disagreeingKey = parityFindings([surfacesFrom(cardHtml, 'card'), surfacesFrom(rowHtml('Baker Street Cafe', 'Angel Food Bakery'), 'row')]).fails.map((f) => f.rule);
const unprintedHandle = parityFindings([surfacesFrom(rowHtml('Angel Food Bakery', 'Kowalski\u2019s Market'), 'row')]).fails.map((f) => f.rule);
const unprintedCard = parityFindings([surfacesFrom(cardHtmlNoName, 'card')]).fails.map((f) => f.rule);
const agreedKey = parityFindings([surfacesFrom(cardHtml, 'card'), surfacesFrom(rowHtml('Angel Food Bakery', 'Angel Food Bakery'), 'row')]).fails.map((f) => f.rule);
const mutationOk = disagreeingKey.includes('venue-handle-disagrees') && unprintedHandle.includes('venue-handle-unprinted') && unprintedCard.includes('venue-handle-unprinted') && agreedKey.length === 0;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: a wrapper key disagreeing with the card's own name handle fires (${disagreeingKey.join(',') || 'nothing'}); a handle naming a room the prose never prints fires, on the row's prose zone (${unprintedHandle.join(',') || 'nothing'}) and on the card's copy lane (${unprintedCard.join(',') || 'nothing'}); two handles that agree read clean (${agreedKey.join(',') || 'nothing'})`);
if (!mutationOk) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + 1} checks wrong` : `ok - ${CASES.length} cases + the handle mutation, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
