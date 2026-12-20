#!/usr/bin/env node
// check:venue-map — every printed date row carries EXACTLY ONE way to find the place, in the one ruled form,
// `geo:` form, and the coordinates in it come from the feed rather than from a typed number.
//
//   npm run check:venue-map                # over the built dist/client
//   npm run check:venue-map:selftest       # plant each defect in a copy of dist; each must FAIL
//   node scripts/check-venue-map.mjs --dist dist/client
//
// WHY THIS GATE EXISTS (MS48, S126, D509 — the operator's tick on item 1 of
// docs/nycresistor-comparison-2026-11-28.md §9). The comparison's finding was that NYC Resistor's address
// carries FOUR map providers and our rows carry none, and the reader's question (Q4, Q76) was "which map
// should I use, or does it matter?" The answer the operator chose then was one anchor and no provider; MS76
// (round 6, F9, S180, D576) changed the anchor's FORM to `https://maps.google.com/?q=<lat>,<lon>` so the map
// exit sits inside `check:ext-links`'s denominator instead of outside it. The count is what survived, and the
// count is this gate's job. Two things are therefore load-bearing and neither is checkable by a note:
//   - the count. "One map link" is a promise about the artifact. Add a second anchor for a second provider
//     and the fix silently becomes the defect the review named — the four-provider confusion, rebuilt.
//   - the coordinates. A lat/lon typed into markup is a number nobody can re-check (D92's defect class).
//     `src/lib/venue-geo.mjs` records where the pair came from; this gate refuses any printed pair the
//     feed does not carry, so the source is not a comment - it is the file the rows come from.
// Rules, each one named in its own finding:
//   map-exit-missing        a row whose feed carries coordinates paints no map anchor
//   map-exit-duplicate      a row paints more than one anchor that opens a place
//   map-provider-form       a row opens a SECOND provider's URL (maps.apple.com, openstreetmap.org,
//                           citymapper.com, bing.com/maps, mapbox.com, or the google.com/maps path form) beside
//                           or instead of the ruled one - the four-provider shape, in one copy
//   map-scheme-retired      a row still paints the `geo:` anchor MS76 retired: `check:ext-links` cannot see a
//                           non-https scheme, so a row carrying it has a map exit no gate is watching (F9, S180)
//   map-href-shape          the href is not exactly `https://maps.google.com/?q=<lat>,<lon>` with the row's own
//                           pair in it
//   map-handle-disagrees    the `data-venue-geo` handle and the href name different numbers (D173: a handle
//                           is part of the interface, so two copies of one fact must agree)
//   map-coords-unsourceable the printed pair is not the pair `data/events.json` carries for that date AND
//                           that venue (the row's own `data-venue-key` handle picks the feed row)
//   map-label-silent        the anchor's visible text names no destination (no "map" and no "location")
// Deliberately NOT enforced here: whether the outbound anchor carries rel/target/qualifier - that is
// `check:ext-links`'s denominator and its rules (S041, D317). One rule, one home (D269).
// Cost @measured 2026-11-28 by `node scripts/gate-run.mjs build check:venue-map check:venue-map:selftest`
// (Linux native, Node 24.22.1, no browser, load 3.5 -> 3.8/16cpu): gate 0.13s, selftest 0.16s - the two together
// are less than a tenth of the build they sit after. Reads dist/, so it needs: [build].
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';
import { spawnSync } from 'node:child_process';
import { parseGeo, mapHref } from '../src/lib/venue-geo.mjs';
// Parsed rather than imported: `import data from '../data/events.json'` is a JSON module and Node 24.22.1
// refuses it here with ERR_IMPORT_ATTRIBUTE_MISSING; `scripts/check-rsvp.mjs` reads the same file the same way.
const events = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8'));

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');

const ROW = /<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g;
// The ruled anchor: one href, on the ruled host, with the pair in the query.
const MAP_ANCHOR = /<a\b[^>]*href="https:\/\/maps\.google\.com\/\?q=([^"&]*)"[^>]*>([\s\S]*?)<\/a>/g;
// The retired MS48 form. It is not an https link, so `check:ext-links` never counts it (F9, S180) - this gate
// is the only thing that can see it on a row.
const GEO_ANCHOR = /<a\b[^>]*href="geo:([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
// Any anchor whose href names a map PROVIDER other than the ruled one. The ruled host is in the ruled anchor
// above, so it never matches here. The list is a parameter of the rule rather than a literal inside it, so the
// selftest can run the same verdict with the list narrowed and show that the provider refusal is the list, not
// a general "is it external?" test (D471: a selftest that stays green when a threshold is mutated is not a
// detector). Every spelling a second provider actually takes.
const PROVIDER_HOSTS = ['google\.com\/maps', 'maps\.apple\.com', 'openstreetmap\.org', 'citymapper\.com', 'bing\.com\/maps', 'mapbox\.com'];
const providerRe = (hosts) => new RegExp('<a\\b[^>]*href="https?:\\/\\/[^"]*(' + hosts.join('|') + ')[^"]*"', 'g');
const VENUE_DATE = /data-date="(\d{4}-\d{2}-\d{2})"/;
const VENUE_HANDLE = /data-venue-geo="(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)"/;
const VENUE_KEY = /data-venue-key="([^"]*)"/;

/** The coordinates the feed carries, keyed by DATE AND VENUE, not by date alone. Keying by date is the easy
 *  version and it is wrong in exactly the case this gate exists to catch: two meetings on one date at two
 *  places would make the second row's anchor be checked against the first place's pair, so a typed number
 *  could pass by matching the wrong venue. @measured 2026-11-28 by `node design/venue-geo.mjs`: the current
 *  snapshot has 8 rows over 7 dates - the one repeated date, 2026-11-21, is the same venue twice - so today
 *  the two keys agree, and the gate is being made correct before the feed ever disagrees. `upcoming` is derived
 *  in src/lib/event-window.mjs, so the gate does not re-derive the window; it only asks, for a date and a
 *  venue the page already printed, what the feed says about that place. */
const feedGeoByDate = () => {
  const map = new Map();
  for (const row of events.events ?? []) {
    const date = String(row.start ?? '').slice(0, 10);
    if (!date) continue;
    const geo = parseGeo(row.geo);
    const name = String(row.venue?.name ?? '').trim().toLowerCase();
    map.set(`${date}|${name}`, geo);
    // The date-only key is the fallback for a printed row that carries no `data-venue-key` handle.
    if (!map.has(`${date}|`)) map.set(`${date}|`, geo);
  }
  return map;
};

/** Which feed row a printed row is claiming: its own venue if the row names one, otherwise whatever the feed
 *  carries for that date. A miss is not silently "no coordinates" - it is a row claiming a place the source
 *  does not have for that date, which is the same finding class as a typed number. */
const feedGeoFor = (feed, date, venueKey) =>
  venueKey ? feed.get(`${date}|${venueKey.trim().toLowerCase()}`) : feed.get(`${date}|`);

/** The one anchor a row paints: is it the ruled shape, does its handle agree with it, and is its pair the pair
 *  the feed carries for THAT date and THAT venue? Split out of `rowFindings` so each function holds one
 *  decision - "how many exits does this row paint, and do any of them name a provider?" versus "is this exit's
 *  number the source's number?" - instead of one 30-line loop holding both.
 */
const anchorFindings = (anchor, n, date, handle, venueKey, feed) => {
  const fails = [];
  const hrefRaw = anchor[1];        // matchAll groups: [full, the pair after `?q=`, the anchor's text]
  const parsed = parseGeo(hrefRaw);
  if (!parsed) {
    return [{ rule: 'map-href-shape', detail: `row ${n} (${date}) carries \`${hrefRaw}\` as the query; the ruled shape is \`https://maps.google.com/?q=<lat>,<lon>\` with one usable pair (src/lib/venue-geo.mjs).` }];
  }
  if (handle && (Number(handle[1]) !== parsed.lat || Number(handle[2]) !== parsed.lon)) {
    fails.push({ rule: 'map-handle-disagrees', detail: `row ${n} (${date}) href says ${parsed.lat},${parsed.lon} and its data-venue-geo handle says ${handle[1]},${handle[2]}. D173: a handle is part of the interface, so a probe reading one and a gate reading the other get two facts.` });
  }
  const want = feedGeoFor(feed, date, venueKey);
  if (!want) {
    fails.push({ rule: 'map-coords-unsourceable', detail: `row ${n} (${date}, venue "${venueKey || '(none)'}") prints ${parsed.lat},${parsed.lon} and data/events.json carries no coordinates for that date and place. Every pair on a date row must be the pair the feed carries for THAT venue (src/lib/venue-geo.mjs names the source and the date); a typed number is a number nobody can re-check (D92).` });
  } else if (want.lat !== parsed.lat || want.lon !== parsed.lon) {
    fails.push({ rule: 'map-coords-unsourceable', detail: `row ${n} (${date}) prints ${parsed.lat},${parsed.lon} where the feed says ${want.lat},${want.lon} for "${venueKey || '(no venue named)'}". The artifact and its source disagree about where the meeting is.` });
  }
  const visible = anchor[2].replace(/<[^>]*>/g, ' ').toLowerCase();
  if (!/map/.test(visible) || !/location|venue|place/.test(visible)) {
    fails.push({ rule: 'map-label-silent', detail: `row ${n} (${date}) labels the anchor "${visible.trim()}" - it names no destination. check:cta-context already requires the block to say where it leads; the label itself has to say it too (D273).` });
  }
  return fails;
};

/** Pure verdict over the rows of one page - the selftest plants markup without a build. */
export const rowFindings = (rows, feed, providerHosts = PROVIDER_HOSTS) => {
  const fails = [];
  for (const [i, row] of rows.entries()) {
    const ruled = [...row.matchAll(MAP_ANCHOR)];
    const retired = [...row.matchAll(GEO_ANCHOR)];
    const providers = [...row.matchAll(providerRe(providerHosts))];
    const exits = ruled.length + retired.length;
    const date = VENUE_DATE.exec(row)?.[1];
    const handle = VENUE_HANDLE.exec(row);
    const venueKey = VENUE_KEY.exec(row)?.[1];

    if (providers.length) {
      fails.push({ rule: 'map-provider-form', detail: `row ${i + 1} (${date}) opens a second provider's URL (${providers[0][0].slice(0, 60)}...). "One map link, not four" is MS48's rule (S126, D509) and it survived MS76; the ruled form is the single maps.google.com anchor src/lib/venue-geo.mjs builds (S180, D576).` });
    }
    if (retired.length) {
      fails.push({ rule: 'map-scheme-retired', detail: `row ${i + 1} (${date}) paints the retired \`geo:\` anchor (${retired[0][0].slice(0, 60)}...). A non-https scheme sits outside check:ext-links's denominator, so this row's map exit is governed by no gate at all - the defect round 6 named (MS76 F9, S180, D576).` });
    }
    if (exits > 1) {
      fails.push({ rule: 'map-exit-duplicate', detail: `row ${i + 1} (${date}) paints ${exits} map anchors. One date, one way to find it (Q4/Q76) - more than one is the four-provider confusion the comparison measured, in miniature.` });
    }
    if (exits === 0) {
      const want = feedGeoFor(feed, date, venueKey);
      if (want) {
        fails.push({ rule: 'map-exit-missing', detail: `row ${i + 1} (${date}) has coordinates in data/events.json (${mapHref(want)}) and paints no map anchor. The row answers "where" without saying how to get there.` });
      }
      continue;
    }
    // A row carrying only the retired form is already reported by map-scheme-retired; auditing its
    // coordinates too would report one row twice for one defect (D269).
    if (!ruled.length) continue;
    fails.push(...anchorFindings(ruled[0], i + 1, date, handle, venueKey, feed));
  }
  return fails;
};

const pages = (dist) => {
  const feed = feedGeoByDate();
  const out = [];
  for (const route of servedRoutes(dist)) {
    const file = pageFile(route, dist);
    if (!existsSync(file)) continue;
    const html = readFileSync(file, 'utf8');
    const rows = html.match(ROW) ?? [];   // a page with no date rows is a page this rule does not apply to
    if (!rows.length) continue;
    out.push({ route, rows, findings: rowFindings(rows, feed) });
  }
  return out;
};

if (!SELFTEST) {
  if (!existsSync(DIST)) { console.error(`check:venue-map: no ${DIST} - run npm run build first`); process.exit(2); }
  const result = pages(DIST);
  const totalRows = result.reduce((n, p) => n + p.rows.length, 0);
  const totalAnchors = result.reduce((n, p) => n + p.rows.reduce((m, r) => m + (r.match(MAP_ANCHOR) || []).length + (r.match(GEO_ANCHOR) || []).length, 0), 0);
  const dates = new Set((events.events ?? []).map((r) => String(r.start ?? '').slice(0, 10)).filter(Boolean));
  console.log(`check:venue-map - ${result.length} page(s) with date rows, ${totalRows} row(s), ${totalAnchors} map anchor(s), coordinates read from data/events.json (${dates.size} date(s), ${feedGeoByDate().size} date+venue keys))`);
  const fails = result.flatMap((p) => p.findings.map((f) => ({ ...f, page: p.route })));
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule} [${f.page}]: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - one map exit per printed date, in the ruled maps.google.com form, every pair matched to the feed, no second provider painted');
  process.exit(0);
}

// ---------------- selftest: plant each defect, require the named FAIL
const SCRATCH = resolve('.design/tmp-venue-map-selftest');

// The live /dates is zero-state from 2026-12-20: plant against a frozen dated render (2026-12-04) (D265).
const FROZEN_OUT = resolve('.design/rendered-venue-map-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-04', '--at', '2026-12-04T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) { console.error(`check:venue-map:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-cta="venue-map"')) { console.error('check:venue-map:selftest: frozen render paints no map anchor - re-derive the frozen clock (D265).'); process.exit(1); }

function plant(name, mutator) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const file = join(dir, 'dates', 'index.html');
  const html = readFileSync(file, 'utf8');
  // `null` means "plant nothing": the copy of the shipped artifact is the clean control, and a control that
  // edits the page is not a control (D265).
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the anchor it edits is not in the built page`);
  writeFileSync(file, next);
  return pages(dir).flatMap((p) => p.findings);
}

/* The anchor, as the shipped artifact paints it, read off the built /dates page rather than typed into this
 * file (D265). It was a literal for the Dec 5 row at Angel Food Bakery; the harvest moved the window and the
 * literal no longer matched ANY row, so every planting became a no-op and the provider mutation printed a
 * verdict about nothing @measured 2026-12-06 by `npm run check:venue-map:selftest`. Reading it off the page is
 * what makes a class change or a new venue stop the selftest instead of silencing it. */
const SAMPLE = FROZEN_DATES;
const SHIPPED = (SAMPLE.match(/<a\b[^>]*href="https:\/\/maps\.google\.com\/\?q=[^"]*"[^>]*data-cta="venue-map"[\s\S]*?<\/a>/) ?? [])[0];
if (!SHIPPED) {
  console.error('check:venue-map:selftest: no ruled map anchor is in the rendered /dates page - re-read EventCard.astro and re-derive the planting rather than trusting this pattern (D265: a silent planting is a rule that stopped being tested).');
  process.exit(1);
}
const SHIP_ROW = (SAMPLE.match(ROW) ?? []).find((r) => r.includes(SHIPPED)) ?? '';
const SHIP_GEO = /data-venue-geo="([\d.,-]+)"/.exec(SHIPPED)?.[1] ?? '';
const SHIP_KEY = /data-venue-key="([^"]*)"/.exec(SHIP_ROW)?.[1] ?? '';
const SHIP_DATE = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(SHIP_ROW)?.[1] ?? '';
if (!SHIP_ROW || !SHIP_GEO || !SHIP_KEY) {
  console.error('check:venue-map:selftest: the map anchor is not inside a dated, venue-keyed row in the built /dates page - the row grammar changed and this selftest cannot anchor itself (D173, D265).');
  process.exit(1);
}
// The retired MS48 `geo:` form, rebuilt from the shipped anchor so every class and handle stays the artifact's own.
const RETIRED = SHIPPED
  .replace(`href="https://maps.google.com/?q=${SHIP_GEO}"`, `href="geo:${SHIP_GEO}?q=${SHIP_GEO}"`)
  .replace(' target="_blank" rel="noopener noreferrer"', '');
// A venue the feed names but has no coordinates for on this row's date: a real name from the feed, so the
// planting proves the keying is date AND venue rather than date alone.
const FEED = feedGeoByDate();
const OTHER_VENUE = (events.events ?? []).map((r) => String(r.venue?.name ?? '').trim()).find((n) => n && n.toLowerCase() !== SHIP_KEY.toLowerCase() && !FEED.has(`${SHIP_DATE}|${n.toLowerCase()}`)) ?? 'Baker Street Cafe';

const CASES = [
  // The artifact itself, unmutated, is the clean control: the pattern above proves the anchor is present
  // (the guard refuses to run if it is not) and a shipped page reads clean.
  ['control-shipped-artifact', null],
  ['map-exit-missing', (h) => h.replace(SHIPPED, '')],
  ['map-exit-duplicate', (h) => h.replace(SHIPPED, SHIPPED + '\n' + SHIPPED)],
  // A second provider, in the two spellings one actually pastes.
  ['map-provider-form', (h) => h.replace(SHIPPED, SHIPPED.replace(`href="https://maps.google.com/?q=${SHIP_GEO}"`, `href="https://maps.apple.com/?ll=${SHIP_GEO}"`))],
  ['map-provider-form', (h) => h.replace(SHIPPED, SHIPPED.replace(`href="https://maps.google.com/?q=${SHIP_GEO}"`, `href="https://www.google.com/maps/search/?api=1&query=${SHIP_GEO}"`))],
  // MS76 F9: the `geo:` anchor MS48 chose and MS76 retired, planted back on a row.
  ['map-scheme-retired', (h) => h.replace(SHIPPED, RETIRED)],
  ['map-handle-disagrees', (h) => h.replace(SHIPPED, SHIPPED.replace(`data-venue-geo="${SHIP_GEO}"`, 'data-venue-geo="44.9501,-93.3830"'))],
  ['map-coords-unsourceable', (h) => h.replace(SHIPPED, SHIPPED.replaceAll(SHIP_GEO, '44.9800000,-93.2650000'))],
  // The keying, not just the number: this row keeps its real coordinates and only changes the venue it claims.
  // Keyed by date alone the pair would still match the feed and the row would read clean; keyed by date AND
  // venue the row is claiming a place the source has no coordinates for on that date.
  ['map-coords-unsourceable', (h) => h.replace(SHIP_ROW, SHIP_ROW.replace(`data-venue-key="${SHIP_KEY}"`, `data-venue-key="${OTHER_VENUE}"`))],
  ['map-href-shape', (h) => h.replace(SHIPPED, SHIPPED.replace(`?q=${SHIP_GEO}`, `?q=${SHIP_GEO.split(',')[0]}`))],
  // Every visible and spoken word of the anchor gone: the label rule reads text, so "Click here" is the defect.
  ['map-label-silent', (h) => h.replace(SHIPPED, SHIPPED.replace(/^(<a[^>]*>)[\s\S]*?<\/a>/, '$1Click here</a>'))],
];

let wrong = 0;
console.log(`check:venue-map selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [id, mutator] of CASES) {
  let findings;
  try { findings = plant(id, mutator); } catch (e) { console.log(`  ERROR ${id}: ${e.message}`); wrong++; continue; }
  const got = new Set(findings.map((f) => f.rule));
  if (id === 'control-shipped-artifact') {
    const ok = got.size === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${id}: expected clean, got ${[...got].join(', ') || 'none'}`);
    if (!ok) wrong++;
  } else {
    const ok = got.has(id);
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${id}: expected ${id}, got ${[...got].join(', ') || 'nothing'}`);
    if (!ok) wrong++;
  }
}
// The mutation the pitfall register demands (D471): take one host out of the provider list and the same
// planted Google URL must go silent. That proves the rule is the list of providers this rig refuses rather
// than a generic "is the href external?" test, which would fire on every outbound link and get edited away
// the first time it annoyed someone.
const secondProviderRow = SHIP_ROW.replace(SHIPPED, SHIPPED.replace(`href="https://maps.google.com/?q=${SHIP_GEO}"`, `href="https://maps.apple.com/?ll=${SHIP_GEO}"`));
const feed = FEED;
const strictFires = rowFindings([secondProviderRow], feed).some((f) => f.rule === 'map-provider-form');
const narrowed = PROVIDER_HOSTS.filter((h) => !h.includes('apple'));
const blindFires = rowFindings([secondProviderRow], feed, narrowed).some((f) => f.rule === 'map-provider-form');
const mutationOk = strictFires && !blindFires;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: the Apple Maps URL fires with the shipped list (${strictFires ? 'fires' : 'silent'}) and goes silent with Apple removed from it (${blindFires ? 'still fires' : 'silent'}) - the refusal is the list, not a blanket "is it external?" test (D471)`);
if (!mutationOk) wrong++;
rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + 1} cases wrong` : `ok - ${CASES.length} cases + the provider mutation, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
