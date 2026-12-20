#!/usr/bin/env node
/**
 * check:time-zone — every clock the artifact paints says which clock it is.
 *
 *   npm run check:time-zone                # the artifact as it ships
 *   npm run check:time-zone:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-time-zone.mjs --dist dist/client
 *
 * Why this gate exists (MS76, round 6 F6, ruling S178, decision D574). The round-6 read of the rendered pages
 * found a `/dates` row printing "12:00 pm – 1:00 pm" with nothing beside it. The zone word was not absent from
 * the site; it was attached to the wrong thing. D327 put it once per page, D397 moved it to the opening of each
 * venue run - both are rules about *position*, and a page whose rows alternate venues makes every row a run
 * start, so the rule was satisfied while the reader still got an hour they could not place on their own clock.
 * `src/components/EventCard.astro` now attaches the word to the hour, and this gate reads the printed bytes.
 *
 * `scripts/check-row-geometry.mjs` held the old zone rules (`zone-not-stated`, `zone-missing`, `zone-repeated`)
 * and shed them in the same commit this gate landed: two gates holding one rule is the drift AGENTS.md's
 * "one home per rule" exists to prevent (D269). What row-geometry keeps is the venue handle the grouping was
 * built on, because that handle is a fact in its own right.
 *
 * What it fails on, each named with the fix:
 *   FAIL clock-without-zone       a `<time>` element paints an hour and names no zone - the row the read found,
 *                                 in the exact shape the reader saw it
 *   FAIL prose-clock-without-zone an hour painted as body text (outside a `<time>`) with no zone beside it -
 *                                 `/past` rows say "It met at Kowalski's Market, 6:00 pm – 8:00 pm."
 *   FAIL zone-without-clock       the zone word printed where no hour is ("time not set Central") - a zone is a
 *                                 property of an hour; on an unset hour it says nothing (D169, D172)
 *   FAIL zone-not-the-feed        a zone word that is not the one `src/lib/event-item.mjs`'s `CLOCK_ZONE`
 *                                 declares - the published rows carry `DTSTART;TZID=America/Chicago` and
 *                                 `check:ics`'s tzid rule (D188) keeps that true, so a page naming another clock
 *                                 is claiming something the record does not say
 *   FAIL time-handle-missing      a dated card paints an hour in prose with no `<time>` element around it, so
 *                                 the hour is only a string (D173: a handle is part of the interface)
 *   FAIL clock-unreadable         a `<time>` whose `datetime` attribute names an hour its painted text
 *                                 contradicts - the machine and the reader are told different things
 *
 * Machine data is not painted text: `<script>`, `<style>` and `<template>` contents are stripped before
 * every rule, so an instant in machine format never reads as a prose clock — a schema.org `Event` block
 * (MS87-c, 2026-12-17) inside a dated card painted "12:00" into the handle rule's text read and tripped
 * `time-handle-missing` on a card whose only painted text was "Next meeting Dec 19 Sat"
 * @measured 2026-12-17 by this gate. The denominator stays "painted clocks and nothing else".
 *
 * Deliberately NOT enforced: which venue the hour belongs to (that is `check:venue-map`'s and
 * `check:row-geometry`'s handle rule); the wording of the sentence the clock sits in (copy rules,
 * `check:copy-contract`). The denominator is printed clocks and nothing else.
 * Cost: reads the rendered snapshot, so the step needs `render:snapshot` (ADR-0012, D512).
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';
import { spawnSync } from 'node:child_process';
import { CLOCK_ZONE, zoneWord } from '../src/lib/event-item.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const SCRATCH = resolve('.design/tmp-time-zone-selftest');

const CLOCK = /\d{1,2}:\d{2}/;
// Any zone-shaped word, so a *wrong* zone is caught rather than accepted as "some zone".
const ANY_ZONE = /\b(Central|Eastern|Pacific|Mountain|Central Time|CST|CDT|EDT|PDT)\b/i;
// A zone word is a property of an hour, so the check is two-sided: an hour with no zone, and a zone with no
// hour. `check:render`'s empty-state rule keeps "time not set" painted, so this gate must not demand a zone
// there - it demands one wherever an hour is printed.
const hasZone = (text) => new RegExp(`\\b${CLOCK_ZONE}\\b`).test(text);

const decode = (s) => s
  .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/&amp;/g, '&').replace(/&ndash;|&#8211;/g, '\u2013');
const textOf = (frag) => decode(frag.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Every `<time>` element, in document order, with its attributes and painted text. */
const timeElements = (html) =>
  [...html.matchAll(/<time\b([^>]*)>([\s\S]*?)<\/time>/g)].map((m) => ({
    attrs: m[1],
    text: textOf(m[2]),
    index: m.index,
  }));

/** Every element that paints text directly. Each tag is scanned on its own so an inner `<span>` is not
 *  swallowed by the `<p>` around it; a block wrapping a `<time>` is left to the `<time>` rule so one clock is
 *  never counted twice (D269). */
const paintedBlocks = (html) => {
  const out = [];
  for (const tag of ['span', 'p', 'li', 'h2', 'h3']) {
    for (const m of html.matchAll(new RegExp(`<(${tag})\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'g'))) {
      if (/<time\b/.test(m[3])) continue;
      out.push({ tag, attrs: m[2], text: textOf(m[3]), index: m.index });
    }
  }
  return out;
};

/** Rule 1: every `<time>` that paints an hour names the zone, and its attribute agrees with its text. */
const timeRuleFails = (html, route) => {
  const fails = [];
  for (const t of timeElements(html)) {
    const hasClock = CLOCK.test(t.text);
    if (hasClock && !hasZone(t.text)) {
      const other = ANY_ZONE.exec(t.text);
      if (other) {
        fails.push({ rule: 'zone-not-the-feed', detail: `${route}: a <time> paints "${t.text}" naming ${other[1]}, while src/lib/event-item.mjs declares "${CLOCK_ZONE}" and the published rows carry DTSTART;TZID=America/Chicago (D188, S178)` });
      } else {
        fails.push({ rule: 'clock-without-zone', detail: `${route}: a <time> paints "${t.text}" - an hour with no zone. Every published row in data/events.json carries DTSTART;TZID=America/Chicago (check:ics's tzid rule, D188), so the page can state the zone and does not (MS76 F6, S178)` });
      }
    }
    if (!hasClock && hasZone(t.text)) {
      fails.push({ rule: 'zone-without-clock', detail: `${route}: a <time> prints "${t.text}" - the zone word on an hour that is not set. A zone is a property of an hour; on "time not set" it says nothing and costs the reader a word (D169, D172, S178)` });
    }
    // The shipped cards put only the DATE in `datetime` (MS49 ask 5), which is not a contradiction. What this
    // rule refuses is an attribute naming an hour the painted text disagrees with (D173).
    const attrHour = /T(\d{2}):\d{2}/.exec(/\bdatetime="([^"]*)"/.exec(t.attrs)?.[1] ?? '');
    if (hasClock && attrHour && Number(attrHour[1]) !== Number(CLOCK.exec(t.text)[0].split(':')[0])) {
      fails.push({ rule: 'clock-unreadable', detail: `${route}: the <time> paints "${t.text}" but its datetime attribute names ${attrHour[1]}:00 - the reader and the machine are told different hours (D173)` });
    }
  }
  return fails;
};

/** Rule 2: an hour painted as body text carries the zone in the same element, and a zone printed where no
 *  hour is is the same defect read from the other side. */
const proseRuleFails = (html, route) => {
  const fails = [];
  for (const b of paintedBlocks(html)) {
    const hasClock = CLOCK.test(b.text);
    if (!hasClock && hasZone(b.text)) {
      fails.push({ rule: 'zone-without-clock', detail: `${route}: a ${b.tag} paints "${b.text}" - the zone word with no hour beside it. A zone is a property of an hour (D169, S178)` });
      continue;
    }
    if (hasClock && !hasZone(b.text)) {
      const other = ANY_ZONE.exec(b.text);
      if (other) {
        fails.push({ rule: 'zone-not-the-feed', detail: `${route}: "${b.text}" names ${other[1]}, but the published rows carry DTSTART;TZID=America/Chicago and src/lib/event-item.mjs declares the word as "${CLOCK_ZONE}" (D188, S178)` });
      } else {
        fails.push({ rule: 'prose-clock-without-zone', detail: `${route}: a ${b.tag} paints "${b.text}" - an hour in body text with no zone beside it, the same defect the round-6 read named on the date rows (MS76 F6, S178)` });
      }
    }
  }
  return fails;
};

/** Rule 3: a dated card that paints an hour with no `<time>` around it has lost the handle (D173). */
const handleRuleFails = (html, route) => {
  const fails = [];
  for (const m of html.matchAll(/<(li|div)\b[^>]*data-date="(\d{4}-\d{2}-\d{2})"[^>]*>([\s\S]*?)<\/\1>/g)) {
    const block = m[3];
    if (CLOCK.test(textOf(block)) && !/<time\b/.test(block)) {
      fails.push({ rule: 'time-handle-missing', detail: `${route}: the dated card for ${m[2]} paints an hour in prose with no <time> element, so the hour cannot be read by a screen reader, a gate or a calendar importer (D173, S178)` });
    }
  }
  return fails;
};

/** Raw-text elements carry machine data, not painted text: a screen reader, a reader and this gate's
 *  denominator all skip them. Stripped once, here, so every rule reads the same stream. */
const stripMachineData = (html) => html
  .replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ')
  .replace(/<!--[\s\S]*?-->/g, ' ');

/** Pure verdict over one page's HTML. */
const verdict = (html, route) => {
  const painted = stripMachineData(html);
  return timeRuleFails(painted, route).concat(proseRuleFails(painted, route), handleRuleFails(painted, route));
};

const htmlOf = (dist, route) => {
  const f = pageFile(route, dist);
  return f ? readFileSync(f, 'utf8') : '';
};

if (!existsSync(DIST)) { console.error(`check:time-zone: no artifact at ${DIST} - run npm run build first`); process.exit(2); }

if (!SELFTEST) {
  const routes = servedRoutes(DIST).filter((r) => htmlOf(DIST, r).includes('<time'));
  if (!routes.length) { console.error('check:time-zone: no built page paints a <time> element - the schedule is missing or the artifact is stale'); process.exit(1); }
  const pages = routes.map((r) => ({ route: r, html: htmlOf(DIST, r) }));
  const clocks = pages.reduce((n, p) => n + timeElements(p.html).filter((t) => CLOCK.test(t.text)).length, 0);
  const proseClocks = pages.reduce((n, p) => n + paintedBlocks(p.html).filter((b) => CLOCK.test(b.text)).length, 0);
  const fails = pages.flatMap((p) => verdict(p.html, p.route));
  console.log(`check:time-zone - ${pages.length} page(s) with <time> elements; ${clocks} clock(s) in <time>, ${proseClocks} clock(s) in body text @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log(`ok - every painted clock carries the zone the feed declares (${CLOCK_ZONE})`);
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

// /dates plantings need a dated card; the live /dates is zero-state from 2026-12-20. Plant against a
// frozen dated render (2026-12-04) and read the hour literals off it (D265).
const FROZEN_OUT = resolve('.design/rendered-time-zone-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-04', '--at', '2026-12-04T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) { console.error(`check:time-zone:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-surface="row"')) { console.error('check:time-zone:selftest: frozen render paints no /dates rows - re-derive the frozen clock (D265).'); process.exit(1); }

function plant(name, mutator, route) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  if (route === '/dates') writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const file = pageFile(route, dir);
  if (!file) throw new Error(`no ${route} page in the fixture artifact (D265)`);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), route).map((f) => f.rule);
}

/* The strings the plantings edit, read off the built artifact so a wording or harvest change stops the
 * selftest instead of silently planting nothing (D265). Each was a typed literal here; when the snapshot moved
 * the rows off 2026-12-05 the three `<time>` plantings matched nothing and printed ERROR @measured 2026-12-06
 * by `npm run check:time-zone:selftest`. */
const DATES_HTML = FROZEN_DATES;
/* The span that paints the HOUR and its zone, not the first span wearing the card's label classes: round 10
 * §1a (critique 2026-12-09, S222/D622) moved the relative word to the FRONT of the <time>, so the card now
 * paints TWO `text-label text-ink-3` spans — the word ("Today, ") and the hour+zone — and a first-match read
 * planted into the word span, which carries neither clock nor zone: two plantings went silent and the hour
 * control read a wrong price @measured 2026-12-09 by `npm run check:time-zone:selftest` (D265's silent-planting class,
 * caught by the selftest's own throw). The clock-bearing span is the one the plantings mean. */
const CARD_TIME = [...DATES_HTML.matchAll(/<span class="text-label text-ink-3">[^<]+<\/span>/g)]
  .map((m) => m[0])
  .find((s) => CLOCK.test(s)) ?? '';
const TIME_OPEN = /<time datetime="[^"]*">/.exec(DATES_HTML)?.[0] ?? '';
const HEAD_TIME = /<div data-head>[\s\S]*?<\/div>/.exec(DATES_HTML)?.[0] ?? '';
/* The hour the shipped card actually paints, so the two datetime plantings below are priced against the page
 * they edit rather than against a remembered 12:00. Hard-coding the hour made the clean control fire: the
 * first row of this window opens at 6:00 pm @measured 2026-12-06 by `npm run check:time-zone:selftest`. */
const SHIPPED_HOUR = Number((CLOCK.exec(CARD_TIME)?.[0] ?? '12').split(':')[0]);
const pad2 = (n) => String(n).padStart(2, '0');
const PAST_LINE = '<p class="mt-1 text-label text-ink-3">It met at Kowalski&#39;s Market, 6:00 pm \u2013 8:00 pm Central.</p>';
if (!CARD_TIME || !TIME_OPEN || !HEAD_TIME) {
  console.error('check:time-zone:selftest: the shipped hour, its <time> handle or its data-head zone is not in the built /dates page - re-read EventCard.astro and re-derive the planting rather than trusting a literal in this file (D265: a silent planting is a rule that stopped being tested).');
  process.exit(1);
}

const CASES = [
  // The shipped artifact is the clean control (D265).
  ['control-dates-page', null, '/dates'],
  ['control-past-page', null, '/past'],
  // 1. the round-6 defect itself: the zone word deleted from a card's hour.
  ['clock-without-zone', (h) => h.replace(CARD_TIME, CARD_TIME.replace(` ${CLOCK_ZONE}`, '')), '/dates'],
  // 2. the hour moved outside its <time>, zone word and all: the reader sees it, the machine does not.
  ['time-handle-missing', (h) => h.replace(HEAD_TIME, HEAD_TIME.replace(/<time datetime="[^"]*">/, '').replace('</time>', '')), '/dates'],
  // 3. an hour in body text with no zone: the zone word deleted from the /past row line, the shape F6 named.
  ['prose-clock-without-zone', (h) => h.replace(PAST_LINE, '<p class="mt-1 text-label text-ink-3">It met at Kowalski&#39;s Market, 6:00 pm \u2013 8:00 pm.</p>'), '/past'],
  // 4. the zone glued to an unset hour.
  ['zone-without-clock', (h) => h.replace(CARD_TIME, '<span class="text-label text-ink-3">time not set Central</span>'), '/dates'],
  // 5. a zone from a different clock than the record's.
  ['zone-not-the-feed', (h) => h.replace(CARD_TIME, CARD_TIME.replace(CLOCK_ZONE, 'Eastern')), '/dates'],
  // 6. the attribute and the painted hour disagree.
  ['clock-unreadable', (h) => h.replace(TIME_OPEN, TIME_OPEN.replace(/datetime="([^"]*)"/, `datetime="$1T${pad2((SHIPPED_HOUR + 3) % 24)}:00"`)), '/dates'],
  // Clean control: an attribute that names the SAME hour the text paints is fine - the rule is about
  // agreement, not about the presence of a T in datetime.
  ['control-datetime-agrees', (h) => h.replace(TIME_OPEN, TIME_OPEN.replace(/datetime="([^"]*)"/, `datetime="$1T${pad2(SHIPPED_HOUR)}:00"`)), '/dates'],
];

const controlFails = ['/dates', '/past', '/'].flatMap((r) => verdict(htmlOf(DIST, r), r));
if (controlFails.length) {
  console.error(`check:time-zone:selftest: the shipped artifact is not clean (${controlFails[0].rule} on ${controlFails[0].route}) - fix the page before planting defects in it (D265).`);
  process.exit(1);
}
if (!htmlOf(DIST, '/past').includes(PAST_LINE)) {
  console.error('check:time-zone:selftest: the shipped /past row line this selftest edits is not in the built page - re-read the past-row component rather than trusting this literal (D265).');
  process.exit(1);
}

let wrong = 0;
console.log(`check:time-zone selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, route] of CASES) {
  let got;
  try { got = plant(expected, mutator, route); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected.startsWith('control-')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}

// The mutation D471 demands: the rule is about the word the component paints, not the string "Central"
// somewhere on the page. The same card, built from zoneWord(), must be clean with the word and fire without it.
const fixtureClock = (item) => {
  const hour = item.time ? '12:00 pm \u2013 1:00 pm' : 'time not set';
  return `<li data-surface="row" data-date="2026-12-05"><div data-head><p class="tabular-nums"><time datetime="2026-12-05"><span class="text-label text-ink-3">${hour}${zoneWord(item)}</span></time></p></div></li>`;
};
const derivedOk = zoneWord({ time: '12:00' }) === ` ${CLOCK_ZONE}` && zoneWord({ time: null }) === '';
const withWord = verdict(fixtureClock({ time: '12:00' }), '/fixture').length === 0;
const withoutWord = verdict(fixtureClock({ time: '12:00' }).replace(` ${CLOCK_ZONE}`, ''), '/fixture').map((f) => f.rule).includes('clock-without-zone');
const unsetClean = verdict(fixtureClock({ time: null }), '/fixture').length === 0;
const mutationOk = derivedOk && withWord && withoutWord && unsetClean;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: zoneWord() paints "${zoneWord({ time: '12:00' })}" for an hour and "${zoneWord({ time: null })}" for an unset one; the same card with the word deleted fires clock-without-zone, and the unset hour stays clean`);
if (!mutationOk) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length} cases + the zone-word mutation, 0 wrong`);
process.exit(wrong ? 1 : 0);
