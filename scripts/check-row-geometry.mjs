#!/usr/bin/env node
// check:row-geometry — a schedule row is three zones, and its prose is capped at the measure (D313, MS19, S037).
//
//   npm run check:row-geometry            # over the built dist/client
//   npm run check:row-geometry:selftest   # plant each defect, require each to FAIL, with clean controls
//
// Why this gate exists (2026-11-14, the commissioned read's item 4, D313). The read's claim — "the date card
// atomizes into seven stacked elements with no grouping" — was verified against the artifact, and the row was
// restructured: leaf (the date drawn), `data-head` (the date said as a sentence + the title), `data-copy-prose`
// (the series and venue lines, capped at `max-w-measure`), the sign-up cluster, then the plate. The restructure
// was real, the probe that measured it (`design/schedule-geometry.mjs`, `design/line-length.mjs`) prints numbers
// and exits 0 whatever it measures, and DESIGN.md wrote the shape down as a rule. A rule that lives only in prose
// and in a diagnostic comes back the day someone edits the markup: delete the `data-head` div, drop
// `max-w-measure` from the prose wrapper, or move the date sentence under the title, and every gate stays green.
// That is D301/D302's class — "a part that reports is not a part that gates" — in a new place.
//
// What is checkable without a browser is the STRUCTURE, and structure is exactly what regresses:
//   row-head-missing            the row's date sentence and title are not grouped
//   row-prose-uncapped          prose paragraphs sit in the copy lane with no `max-w-measure` wrapper
//   row-date-out-of-head        the date sentence is not inside the head, or comes after the title **inside the
//                               head** (the row then shows the date twice with the title between, which is the
//                               stack the read flagged). MS78 (S194, D589) moved the row's title out of `data-head`
//                               and into the copy lane, which silently retired this rule's "before the title" half:
//                               it searched for an `<h2>` inside a div that ships none, so a row whose heading sat
//                               above its entire date column printed 0 findings @measured 2026-12-08 by
//                               `node .design/tmp-row-order.mjs` over the shipped `/dates` rows.
//   row-heading-before-date     (MS81, A11) the row paints its heading before its date — before the leaf, or
//                               before the hour sentence in `data-head`. In a column of dates the date is what the
//                               reader scans for, so a ROW dates itself before it names itself; the hero card is a
//                               different object and its opposite order is owned by `check:card-parity`'s
//                               `card-title-after-date` (**S210**, **D605**). One rule, one home (**S015**): this
//                               one is the heading against the date; `row-zone-order` stays the rail against the
//                               lane. Whether the day is also typed into the heading's WORDS is not decided here —
//                               that reading collides with MS49 ask 5 (**S128**, **D511**) and is parked in
//                               `.notes/PLAN.md` §Parked with its trigger.
//   row-date-not-time           the date sentence is loose text rather than `<time datetime="…">`, so no tool
//                               (a screen reader, a calendar importer, the next gate) can read the date as a date
//   row-date-time-disagrees     the `<time datetime>` value is not the row's own `data-date` handle (D173: a
//                               handle is part of the interface, so two copies of one date must agree)
//   venue-handle-missing / venue-handle-ungrounded  every dated row that has a venue writes the venue's name into
//                               its `data-venue-key` handle, so the handle is load-bearing: a dated row that loses
//                               it, or carries one naming a room the row does not print, is the D301 class
//                               wearing the interface D173 already calls a handle
//   (MS76, round 6 F6/S178/D574: the zone-word rules `zone-not-stated`, `zone-missing` and `zone-repeated` are
//    gone from this gate. D397 made the word a property of the venue grouping; MS76 put it on every printed clock,
//    so the rule is now "a clock that says an hour says the zone", which is `scripts/check-time-zone.mjs`'s
//    question. Two gates holding one rule is the drift AGENTS.md's "one home per rule" exists to prevent.)
//   row-zone-order              leaf, copy — the order `design/schedule-geometry.mjs` measures against
//   row-art-painted             a row that paints a plate or an `<img>` again (D-D, round-4 §7.1 — the rows are
//                               typographic. What made the old plate a false claim was its NAME: `event-2026-11-07-club-social.webp`
//                               sat on rows dated Nov 21, Dec 5 and Dec 19, and R7's rule of 2026-11-16 removes
//                               that claim by naming an asset `<role>-<mediaUid>.<ext>` with no date in it, while
//                               R8's criterion replaces the criterion that a date in a name made decidable; the
//                               rule is still what stops a plate coming back with every gate green, which is D301's
//                               class in this new place)
//   measure-token-missing       the emitted CSS has no `--container-measure`, so `max-w-measure` resolves to nothing
//   measure-out-of-band         the cap, converted to characters with the measured 0.455 em/character advance of
//                               PT Serif, lands outside DESIGN.md's 40-75 character reading band
//
// The character arithmetic is stated where it can be argued with: 32em / 0.455 em = ~70 characters @measured
// 2026-11-14 by `node design/line-length.mjs /schedule 1240 1024 640 320 --no-build` (longest measured row line
// 58 characters in the 512px box, 42 at a 320 viewport). The gate does not re-measure pixels — that is the
// browser set's job — it refuses a cap that cannot land in the band.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

// Is this file being RUN, or imported for its rules? The run at the bottom reads every built page and calls
// process.exit, so importing `rowFindings` used to print a deploy verdict instead of the number the importer
// wanted (`scripts/check-ext-links.mjs` states the same rule, D282). `npm run check:row-geometry`, its
// `:selftest` and the runner all still execute the block: in each of those `process.argv[1]` IS this file.
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const DIST = (() => {
  const i = args.indexOf('--dist');
  return resolve(i < 0 ? 'dist/client' : args[i + 1]);
})();

// Measured advance of the shipped prose face, from the same probe that counts real characters per line
// (design/grill/line-length-measure.js, Range rects over the painted glyphs). DESIGN.md's measure round states
// it as 0.455 em per character for PT Serif prose.
const EM_PER_CHAR = 0.455;
const BAND = [40, 75]; // DESIGN.md: the reading band prose is kept inside.

const ROW = /<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g;
const HEAD = /<div data-head>([\s\S]*?)<\/div>/;
const PROSE = /<div data-copy-prose([^>]*)>([\s\S]*?)<\/div>/;
const DATE_SENTENCE = /<span class="text-label text-ink-3">/;
const TIME_EL = /<time\b[^>]*datetime="(\d{4}-\d{2}-\d{2})"/;
const DATA_DATE = /data-date="(\d{4}-\d{2}-\d{2})"/;
// (no ZONE_WORD here any more: MS76 moved `zone-not-stated`, `zone-missing` and `zone-repeated` to
// `scripts/check-time-zone.mjs` - S178, D574 - so the word has one gate that reads it.)
/** D397: the handle each row carries for its venue group. It is the venue's own name — `UpcomingItem.venue`
 *  is "name, street, city", so the group key is the text before the first comma, and `EventRow.astro` writes
 *  the same split into the artifact. The gate re-derives groups from the handle rather than from the component's
 *  boolean, which is what makes the invariant checkable: a component that stopped passing `zone=` would print
 *  a page missing the fact and every gate would stay green. */
const VENUE_KEY = /data-venue-key="([^"]*)"/;
/** (D-D, round-4 §7.1) A row is two zones — the date rail and the copy zone — and nothing else. The plate
 *  (`data-slot="PS-4"`, `event-*.webp`) was deleted from the row in the same commit that added this rule, so a
 *  row that paints one again is the D301 class: a shape a note describes and no gate catches. */
const ART_IN_ROW = /data-slot="PS-\d"|<img\b/;
const LEAF = 'data-leaf';
const MEASURE_TOKEN = /--container-measure:\s*([0-9.]+)(em|px)/g;

/** Pure verdict over rows extracted from the artifact, so the selftest plants markup without a build. */
export const rowFindings = (rows, css) => {
  const fails = [];
  for (const [i, row] of rows.entries()) {
    const head = HEAD.exec(row);
    const prose = PROSE.exec(row);
    const hasProse = /<p\b[^>]*\btext-body\b/.test(row);
    const leaf = row.indexOf(LEAF);
    const copy = row.indexOf('data-copy');
    const art = ART_IN_ROW.exec(row);

    if (art) {
      fails.push({
        rule: 'row-art-painted',
        detail: `row ${i + 1} paints \`${art[0].trim()}\` — the rows are typographic (D-D, round-4 §7.1) and no mirrored event asset exists in this repo at all: R7's sweep of 2026-11-16 deleted the seven \`src/assets/photos/event-*.png\` with the plate (D359). A filename no longer asserts a date, so what makes a plate a false claim is no longer a name contradicting the row (R8's criterion replaced that one) — it is the row being typographic by ruling, and a shared asset being an illustration of a format (\`standing: true\` in the manifest) rather than a photograph of the meeting beside it. Delete it, or name what it shows and give it a real alt; \`EventArt.astro\` and \`src/lib/event-art.ts\` stay as wiring over an empty map.`,
      });
    }

    if (!head) {
      fails.push({
        rule: 'row-head-missing',
        detail: `row ${i + 1} has no data-head: the date sentence and the title are separate stacked elements again (D313). Group them, or the row is the seven-element stack the commissioned read flagged.`,
      });
    }
    if (hasProse && !(prose && /max-w-measure/.test(prose[1] || ''))) {
      fails.push({
        rule: 'row-prose-uncapped',
        detail: `row ${i + 1} paints prose with no max-w-measure wrapper, so it runs the whole copy lane — 633px at 1240, ~145 characters of serif prose (D313). Wrap the series and venue lines in <div data-copy-prose class="max-w-measure">.`,
      });
    }
    if (head && DATE_SENTENCE.test(row)) {
      // The sentence is in the head, and it comes before the title. Either half failing is the stack the
      // commissioned read flagged: the date painted, then the title, then the date again in prose.
      const headBody = head[1];
      const dateIdx = headBody.search(DATE_SENTENCE);
      // h2 since S040 (the row title is a direct child of the page's h1, so an h3 skipped a level). Matching
      // both levels is deliberate: a gate pinned to `<h3` stops testing the day the level changes, which is
      // the "planting that quietly stopped testing anything" trap (D268).
      const titleIdx = headBody.search(/<h[23]\b/);
      if (dateIdx === -1 || (titleIdx !== -1 && dateIdx > titleIdx)) {
        fails.push({
          rule: 'row-date-out-of-head',
          detail: `row ${i + 1} puts the date sentence outside the head or after the title, so a stacked visitor meets the date twice with the title between (D313). The sentence belongs in data-head, above the heading.`,
        });
      }
      // The date has to be a date, not just words that look like one (D327, the second read §5.1).
      const timeMatch = TIME_EL.exec(row);
      const dataDate = DATA_DATE.exec(row.slice(0, row.indexOf('>') + 1));
      if (!timeMatch) {
        fails.push({
          rule: 'row-date-not-time',
          detail: `row ${i + 1} paints its date as loose text: no <time datetime="YYYY-MM-DD"> wraps the sentence. A screen reader hears a string, a calendar importer sees nothing, and the row's own data-date handle is the only machine-readable copy (D327, D173).`,
        });
      } else if (dataDate && timeMatch[1] !== dataDate[1]) {
        fails.push({
          rule: 'row-date-time-disagrees',
          detail: `row ${i + 1} says data-date="${dataDate[1]}" but the <time> element says "${timeMatch[1]}". Two copies of one date that disagree is the same defect class as a nav chip disagreeing with the schedule (D311).`,
        });
      }
    }
    // MS81 (A11): the row's NAME has to come after the row's DATE, wherever the name sits. The shipped row
    // paints the heading in the copy lane (MS78, S194), so this compares against the whole row rather than the
    // head — which is exactly the half `row-date-out-of-head` stopped covering when the title moved (see the
    // header). Both the leaf (the date drawn) and the hour sentence (the date said) have to precede it.
    const headingIdx = row.search(/<h[23]\b/);
    const sentenceIdx = row.search(DATE_SENTENCE);
    if (headingIdx >= 0 && ((sentenceIdx >= 0 && headingIdx < sentenceIdx) || (leaf >= 0 && headingIdx < leaf))) {
      fails.push({
        rule: 'row-heading-before-date',
        detail: `row ${i + 1} paints its heading at byte ${headingIdx} before its date — leaf at ${leaf}, hour sentence at ${sentenceIdx}. A schedule row is scanned by date (A11): the leaf and the hour lead, then the format word. A card that names itself first is the hero's shape and belongs to check:card-parity (S210); a list row that copies it loses the thing the list is for.`,
      });
    }
    if (leaf >= 0 && copy >= 0 && !(leaf < copy)) {
      fails.push({
        rule: 'row-zone-order',
        detail: `row ${i + 1} orders its zones leaf(${leaf}) copy(${copy}) — design/schedule-geometry.mjs measures the rail and the lane in that order, and a reordered row measures as something else (D313, and D-D's two-zone row).`,
      });
    }
  }

  // Tailwind v4 emits the theme block into more than one shipped stylesheet (global.css and the `.rel.css`
  // twin), so the same declaration can appear twice. Dedupe before judging, or one change prints two findings.
  const tokens = [...new Map([...css.matchAll(MEASURE_TOKEN)].map((m) => [`${m[1]}${m[2]}`, { value: Number(m[1]), unit: m[2] }])).values()];
  if (!tokens.length) {
    fails.push({
      rule: 'measure-token-missing',
      detail: 'the emitted CSS carries no --container-measure, so the max-w-measure utility resolves to nothing and every "capped" prose block is uncapped (DESIGN.md, measure round).',
    });
  } else {
    for (const t of tokens) {
      const em = t.unit === 'px' ? t.value / 16 : t.value;
      const chars = em / EM_PER_CHAR;
      if (chars < BAND[0] || chars > BAND[1]) {
        fails.push({
          rule: 'measure-out-of-band',
          detail: `--container-measure: ${t.value}${t.unit} = ${em.toFixed(1)}em = ~${Math.round(chars)} characters of serif prose at 0.455 em/char, outside the ${BAND[0]}-${BAND[1]} band DESIGN.md's measure round set (shipped: 32em = ~70).`,
        });
      }
    }
  }
  return fails;
};

/** Every dated row that has a venue must carry the venue handle, and the handle must be a true one.
 * MS76 (round 6, F6, S178, D574) moved the zone-word rules out of this gate: the word is no longer the opening
 * of a venue run, it rides on every printed clock, and `scripts/check-time-zone.mjs` is the gate that reads the
 * clock. What stays here is the handle the calendar's venue record is traceable to - the same reason
 * `check:venue-map` refuses a map link whose venue is not the row's own (D509). */
export const venueHandleFindings = (pages) => {
  const out = [];
  for (const page of pages) {
    const rows = page.rows.filter((r) => DATE_SENTENCE.test(r));
    if (!rows.length) continue;
    const keys = rows.map((r) => {
      const m = VENUE_KEY.exec(r);
      return m ? m[1] : '';
    });
    const keyed = keys.filter((k) => k !== '');
    if (keyed.length && keyed.length !== keys.length) {
      out.push({
        rule: 'venue-handle-missing',
        detail: `${page.route} prints ${rows.length} dated row(s) and ${keys.length - keyed.length} of them carry no data-venue-key while others do. A row that has a venue writes its name into the handle; a page that lost the handle has a venue fact nothing else can trace to a calendar row (D173, D301).`,
      });
      continue;
    }
    // A handle the row does not print is a claim of its own: the gate would group on a room no visitor ever
    // reads, which is D173's handle rule (a handle is part of the interface, so it has to be a true one).
    for (const [i, k] of keys.entries()) {
      if (!k) continue;
      const printed = rows[i]
        .replace(VENUE_KEY, '')
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
      if (!printed.includes(k)) {
        out.push({
          rule: 'venue-handle-ungrounded',
          detail: `row ${i + 1} on ${page.route} carries data-venue-key="${k}" and prints no such text. A handle is part of the interface (D173), so one naming a room the visitor never reads is a claim the artifact does not support (D301).`,
        });
      }
    }
  }
  return out;
};

if (selftest) {
  const row = (inner, date = '2026-11-21', venue = '') => `<li class="rounded-card px-4 flex flex-col" data-surface="row" data-date="${date}"${venue ? ` data-venue-key="${venue}"` : ''}>${inner}</li>`;
  // D397: the shipped row now carries a venue handle, so a fixture that wants grouping passes one; a fixture
  // left at the default is a page with no venue anywhere, which groups as one run and keeps D327's once-per-page
  // shape as a special case of the new rule.
  const head = (date, zone = ' Central') => `<div data-head><p class="tabular-nums"><time datetime="${date}"><span class="text-label text-ink-3">Saturday, November 21 &middot; 12:00 – 1:00${zone}</span></time></p><h2 class="text-lede">Social</h2></div>`;
  // The shipped row is TWO zones now (D-D, round-4 §7.1): the date rail and the copy zone, and the copy zone
  // carries one primary link — `splitPaths()` puts Meetup in the row, Discord and Facebook in the page's standing
  // cluster, which is why no fixture below paints a cluster inside a row.
  const shipped = row(`
    <div aria-hidden="true" data-leaf class="bg-tint"><p class="text-label">Nov</p><p class="text-heading">21</p></div>
    <div data-copy class="min-w-0 flex-1">
      ${head('2026-11-21')}
      <div data-copy-prose class="max-w-measure"><p class="mt-2 text-body leading-prose">Angel Food Bakery</p></div>
      <a href="https://www.meetup.com/g/events/1/" target="_blank" rel="noopener noreferrer" data-rsvp-platform="Meetup" data-rsvp-date="2026-11-21" class="text-label">Sign up on Meetup</a>
    </div>`, '2026-11-21', 'Angel Food Bakery');
  const CSS = '--container-measure:32em';
  // MS81 (A11): the two cases at the end of this list plant in the SHIPPED bytes, not in a fixture. The `head()`
  // helper above still writes the title inside `data-head`, which is the shape the build stopped emitting at MS78
  // (S194), and a planting keyed to markup the artifact no longer paints is the silent-planting trap (D265).
  if (!existsSync(DIST)) {
    console.error(`check:row-geometry:selftest: no artifact at ${DIST} - the two shipped-bytes cases need a real row to move (D265). Run npm run build first.`);
    process.exit(2);
  }
  const artifactRows = servedRoutes(DIST).flatMap((route) => {
    const f = pageFile(route, DIST);
    return f ? [...readFileSync(f, 'utf8').matchAll(ROW)].map((m) => m[0]) : [];
  });
  if (artifactRows.length < 2) {
    console.error(`check:row-geometry:selftest: the artifact paints ${artifactRows.length} row(s); the shipped-bytes plantings need at least one real row with a heading and a date column (D265).`);
    process.exit(2);
  }
  if (artifactRows.some((r) => !/<h[23]\b[^>]*data-row-label="[^"]*"/.test(r))) {
    console.error('check:row-geometry:selftest: a shipped row carries no data-row-label heading, so the heading-order planting has nothing to move (D265).');
    process.exit(2);
  }
  /** Move a shipped row's heading above its whole `data-when` column - the hero card's band shape, applied to a
   *  list row. This is the regression A11 is about, planted in the bytes the build actually ships. */
  const moveRowHeading = (r) => {
    const m = /<h[23]\b[^>]*data-row-label="[^"]*">[\s\S]*?<\/h[23]>/.exec(r);
    if (!m) throw new Error('a shipped row carries no heading to move (D265)');
    const cut = r.replace(m[0], '');
    const at = cut.indexOf('<div data-when');
    if (at < 0) throw new Error('the shipped row has no data-when column to plant above - the row grammar changed (D265)');
    return cut.slice(0, at) + m[0] + cut.slice(at);
  };
  const verdict = (rows, css, pages) => rowFindings(rows, css).concat(venueHandleFindings(pages ?? [{ route: '/fixture', rows }]));
  const cases = [
    { name: 'clean control: the shipped row, two zones and a capped lane', rows: [row(`
      <div data-leaf></div>
      <div data-copy class="min-w-0 flex-1">
      ${head('2026-11-21')}
      <div data-copy-prose class="max-w-measure"><p class="mt-2 text-body leading-prose">Angel Food Bakery</p></div>
      <a href="https://www.meetup.com/g/events/1/" target="_blank" rel="noopener noreferrer" data-rsvp-platform="Meetup" data-rsvp-date="2026-11-21" class="text-label">Sign up on Meetup</a>
    </div>`, '2026-11-21', 'Angel Food Bakery')], css: CSS, want: [] },
    { name: 'the head div is deleted', rows: [row(`
      <div data-leaf></div>
      <div data-copy><p class="tabular-nums"><time datetime="2026-11-21"><span class="text-label text-ink-3">Saturday, Nov 21 · 12:00 – 1:00 Central</span></time></p><h2>Title</h2><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>`) ], css: CSS, want: ['row-head-missing'] },
    { name: 'the prose wrapper loses max-w-measure', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><span class="text-label text-ink-3">Nov 21 Central</span><h2>Title</h2></div><div data-copy-prose><p class="text-body">venue</p></div></div>`) ], css: CSS, want: ['row-prose-uncapped', 'row-date-not-time'] },
    { name: 'the date sentence moves below the title', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><h2>Title</h2><time datetime="2026-11-21"><span class="text-label text-ink-3">Nov 21 Central</span></time></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>`) ], css: CSS, want: ['row-date-out-of-head', 'row-heading-before-date'] },
    { name: 'the copy zone is pulled above the date rail', rows: [row(`
      <div data-copy><div data-head><time datetime="2026-11-21"><span class="text-label text-ink-3">Nov 21 Central</span></time><h2>Title</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>
      <div data-leaf></div>`) ], css: CSS, want: ['row-zone-order', 'row-heading-before-date'] },
    { name: 'the plate is painted back into a row (D-D deleted it)', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><time datetime="2026-11-21"><span class="text-label text-ink-3">Nov 21 Central</span></time><h2>Title</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>
      <div data-slot="PS-4"><img alt="a poster" src="/social-1f54c2.webp"></div>`) ], css: CSS, want: ['row-art-painted'] },
    { name: 'an image is painted in a row with no plate slot at all', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><time datetime="2026-11-21"><span class="text-label text-ink-3">Nov 21 Central</span></time><h2>Title</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div><img alt="a poster" src="/poster.webp"></div>`) ], css: CSS, want: ['row-art-painted'] },
    { name: 'the measure token is gone from the CSS', rows: [shipped], css: '--container-lead: 32em', want: ['measure-token-missing'] },
    { name: 'the cap is widened to 60em (132 characters)', rows: [shipped], css: '--container-measure:60em', want: ['measure-out-of-band'] },
    { name: 'the cap is cut to 12em (26 characters)', rows: [shipped], css: '--container-measure:12em', want: ['measure-out-of-band'] },
    { name: 'the date is loose text again — the <time> wrapper is gone', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><span class="text-label text-ink-3">Saturday, November 21 Central</span></p><h2>Title</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>`) ], css: CSS, want: ['row-date-not-time'] },
    { name: 'the <time> value disagrees with the data-date handle', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-28"><span class="text-label text-ink-3">Saturday, November 21 Central</span></time></p><h2>Title</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">venue</p></div></div>`) ], css: CSS, want: ['row-date-time-disagrees'] },
    { name: 'clean control: two venue groups, each with its own handle (MS76 moved the zone rule out)', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-21"><span class="text-label text-ink-3">Sat 21 · 12:00 Central</span></time></p><h2>A</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Angel Food Bakery</p></div></div>`, '2026-11-21', 'Angel Food Bakery'), row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-25"><span class="text-label text-ink-3">Wed 25 · 18:00 Central</span></time></p><h2>B</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Kowalski&#39;s Market</p></div></div>`, '2026-11-25', "Kowalski's Market")], css: CSS, want: [] },
    { name: 'a dated row loses its venue handle while the page carries one', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-21"><span class="text-label text-ink-3">Sat 21 · 12:00 Central</span></time></p><h2>A</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Angel Food Bakery</p></div></div>`, '2026-11-21', 'Angel Food Bakery'), row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-25"><span class="text-label text-ink-3">Wed 25 · 18:00 Central</span></time></p><h2>B</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Kowalski&#39;s Market</p></div></div>`, '2026-11-25')], css: CSS, want: ['venue-handle-missing'] },
    { name: 'the handle names a room the row never prints', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-21"><span class="text-label text-ink-3">Sat 21 · 12:00 Central</span></time></p><h2>A</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Angel Food Bakery</p></div></div>`, '2026-11-21', 'Blue Bottle Coffee')], css: CSS, want: ['venue-handle-ungrounded'] },
    { name: 'clean control: two rows at one venue, both handles grounded', rows: [row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-11-21"><span class="text-label text-ink-3">Sat 21 · 12:00 Central</span></time></p><h2>A</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Angel Food Bakery</p></div></div>`, '2026-11-21', 'Angel Food Bakery'), row(`
      <div data-leaf></div>
      <div data-copy><div data-head><p class="tabular-nums"><time datetime="2026-12-05"><span class="text-label text-ink-3">Sat 5 · 12:00</span></time></p><h2>B</h2></div><div data-copy-prose class="max-w-measure"><p class="text-body">Angel Food Bakery</p></div></div>`, '2026-12-05', 'Angel Food Bakery')], css: CSS, want: [] },
    { name: 'clean control: the widest cap still inside the band (34em ~ 75)', rows: [shipped], css: '--container-measure:34em', want: [] },
    { name: 'clean control: an empty calendar paints no rows', rows: [], css: CSS, want: [] },
    // The two shipped-bytes cases (MS81, A11): the clean control is the row the build ships today — leaf, then
    // the hour sentence, then the format word in the copy lane — and the planting is the regression A11 names,
    // made by moving that row's real heading above its real date column.
    { name: 'clean control: every row the shipped artifact paints', rows: artifactRows, css: CSS, want: [] },
    { name: 'a shipped row heading moved above its whole date column', rows: artifactRows.map(moveRowHeading), css: CSS, want: ['row-heading-before-date'] },
  ];

  let bad = 0;
  for (const c of cases) {
    const got = verdict(c.rows, c.css).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = miss.length === 0 && extra.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(58)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  // The extractor must find the rows the shipped markup actually paints, or the gate is green on a page it
  // cannot see (the D301 lesson: prove the parser meets the artifact).
  const real = verdict([shipped], CSS);
  const shapeOk = real.length === 0;
  console.log(`${shapeOk ? 'ok   parsed' : 'FAIL parsed'}  the row extractor reads a shipped row as one row with head, prose and one primary link   ${shapeOk ? '0 findings' : real.map((f) => f.rule).join(',')}`);
  if (!shapeOk) bad++;
  console.log(`\ncheck:row-geometry selftest — ${cases.length + 1} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------ the real run

if (isMain) {
  if (!existsSync(DIST)) {
    console.error(`check:row-geometry: ${DIST} missing — this gate reads the artifact, so build first (npm run build).`);
    process.exit(1);
  }
  const pages = servedRoutes(DIST).map((route) => ({ route, html: readFileSync(pageFile(route, DIST), 'utf8') }));
  const pagesWithRows = pages.map((p) => ({ route: p.route, rows: [...p.html.matchAll(ROW)].map((m) => m[0]) }));
  const rows = pagesWithRows.flatMap((p) => p.rows);
  const cssFiles = readdirSync(DIST, { recursive: true }).map((f) => String(f)).filter((f) => f.endsWith('.css'));
  const css = cssFiles.map((f) => readFileSync(resolve(DIST, f), 'utf8')).join('\n');

  const fails = rowFindings(rows, css).concat(venueHandleFindings(pagesWithRows));
  const tokens = [...new Set([...css.matchAll(MEASURE_TOKEN)].map((m) => `${m[1]}${m[2]}`))];
  const venueLines = pagesWithRows
    .map((p) => {
      const dated = p.rows.filter((r) => DATE_SENTENCE.test(r));
      if (!dated.length) return '';
      const keys = new Set(dated.map((r) => (VENUE_KEY.exec(r) ? VENUE_KEY.exec(r)[1] : '')));
      return `${p.route}: ${dated.length} dated row(s), ${keys.size} venue handle(s)`;
    })
    .filter((s) => s);
  // MS81 (A11): the order is printed, not asserted. "The date leads the row" is the claim the round-7 brief
  // asked for, so the gate prints the byte offsets it compared - the leaf (the date drawn), the hour sentence
  // (the date said) and the heading (the name) - for every row on every served route.
  const orderLines = pagesWithRows
    .filter((p) => p.rows.length)
    .map((p) => `${p.route} ${p.rows.map((r, i) => `row ${i + 1}: leaf@${r.indexOf(LEAF)} hour@${r.search(DATE_SENTENCE)} name@${r.search(/<h[23]\b/)}`).join(', ')}`)
    .join(' | ');
  console.log(`check:row-geometry — ${rows.length} row(s) across ${pages.filter((p) => ROW.test(p.html)).length} page(s); measure ${tokens.join(', ') || 'MISSING'} = ~${Math.round(parseFloat(tokens[0]) / EM_PER_CHAR)} characters of serif prose at 0.455 em/char; venue handles ${venueLines.join('; ') || 'none'} (the zone word belongs to check:time-zone since MS76, S178)`);
  console.log(`  painted order (A11, **S211**): ${orderLines || 'no rows'}`);
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.detail}`);
  console.log(fails.length ? `\n${fails.length} finding(s).` : '\nEvery row is a rail and a capped copy zone, in that order, its date painted and said before its name, with no art painted, its date a <time>, and its venue handle grounded in the row\'s own printed copy.');
  process.exit(fails.length ? 1 : 0);
}

// (the page-file resolver lives in design/emitted-routes.mjs - see servedRoutes/pageFile above)
