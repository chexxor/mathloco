#!/usr/bin/env node
// check:venue-map — every printed date row carries EXACTLY ONE way to find the place, in the vendor-neutral
// `geo:` form, and the coordinates in it come from the feed rather than from a typed number.
//
//   npm run check:venue-map                # over the built dist/client
//   npm run check:venue-map:selftest       # plant each defect in a copy of dist; each must FAIL
//   node scripts/check-venue-map.mjs --dist dist/client
//
// WHY THIS GATE EXISTS (MS48, S126, D509 — the operator's tick on item 1 of
// docs/nycresistor-comparison-2026-11-28.md §9). The comparison's finding was that NYC Resistor's address
// carries FOUR map providers and our rows carry none, and the reader's question (Q4, Q76) was "which map
// should I use, or does it matter?" The answer the operator chose is one anchor, `geo:`, not four provider
// URLs. Two things are therefore load-bearing and neither is checkable by a note:
//   - the count. "One map link" is a promise about the artifact. Add a second anchor for a second provider
//     and the fix silently becomes the defect the review named — the four-provider confusion, rebuilt.
//   - the coordinates. A lat/lon typed into markup is a number nobody can re-check (D92's defect class).
//     `src/lib/venue-geo.mjs` records where the pair came from; this gate refuses any printed pair the
//     feed does not carry, so the source is not a comment - it is the file the rows come from.
// Rules, each one named in its own finding:
//   map-exit-missing        a row whose feed carries coordinates paints no map anchor
//   map-exit-duplicate      a row paints more than one anchor that opens a place
//   map-provider-form       a row opens a PROVIDER's URL (google.com/maps, maps.apple.com, openstreetmap.org,
//                           citymapper.com) instead of the vendor-neutral `geo:` - the four-provider shape,
//                           in one copy
//   map-href-shape          the href is not exactly `geo:<lat>,<lon>?q=<lat>,<lon>` with the same pair twice
//   map-handle-disagrees    the `data-venue-geo` handle and the href name different numbers (D173: a handle
//                           is part of the interface, so two copies of one fact must agree)
//   map-coords-unsourceable the printed pair is not the pair `data/events.json` carries for that date
//   map-label-silent        the anchor's visible text names no destination (no "map" and no "location")
// Cost @measured 2026-11-28 by `node scripts/gate-run.mjs build check:venue-map check:venue-map:selftest`
// (Linux native, Node 24.22.1, no browser, load 3.5 -> 3.8/16cpu): gate 0.13s, selftest 0.16s - the two together
// are less than a tenth of the build they sit after. Reads dist/, so it needs: [build].
import { existsSync, readFileSync, writeFileSync, cpSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { emittedRoutes } from '../design/emitted-routes.mjs';
import { parseGeo, geoHref } from '../src/lib/venue-geo.mjs';
// Parsed rather than imported: `import data from '../data/events.json'` is a JSON module and Node 24.22.1
// refuses it here with ERR_IMPORT_ATTRIBUTE_MISSING; `scripts/check-rsvp.mjs` reads the same file the same way.
const events = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8'));

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');

const ROW = /<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g;
const GEO_ANCHOR = /<a\b[^>]*href="geo:([^"]*)"[^>]*>([\s\S]*?)<\/a>/g;
// Any anchor whose href names a map PROVIDER. `geo:` is not a host, so the ruled form never matches here.
// The list is a parameter of the rule rather than a literal inside it, so the selftest can run the same
// verdict with the list narrowed and show that the provider refusal is the list, not a general "is it
// external?" test (D471: a selftest that stays green when a threshold is mutated is not a detector).
const PROVIDER_HOSTS = ['google\.com\/maps', 'maps\.apple\.com', 'openstreetmap\.org', 'citymapper\.com'];
const providerRe = (hosts) => new RegExp('<a\\b[^>]*href="https?:\\/\\/[^"]*(' + hosts.join('|') + ')[^"]*"', 'g');
const VENUE_DATE = /data-date="(\d{4}-\d{2}-\d{2})"/;
const VENUE_HANDLE = /data-venue-geo="(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)"/;

/** One entry per printed date: the coordinates the feed carries for it. `upcoming` is derived in
 *  src/lib/event-window.mjs, so the gate does not re-derive the window - it only asks, for a date the page
 *  already printed, what the feed says about that date's place. */
const feedGeoByDate = () => {
  const map = new Map();
  for (const row of events.events ?? []) {
    const date = String(row.start ?? '').slice(0, 10);
    if (!date) continue;
    if (!map.has(date)) map.set(date, parseGeo(row.geo));
  }
  return map;
};

/** Pure verdict over the rows of one page - the selftest plants markup without a build. */
export const rowFindings = (rows, feed, providerHosts = PROVIDER_HOSTS) => {
  const fails = [];
  for (const [i, row] of rows.entries()) {
    const anchors = [...row.matchAll(GEO_ANCHOR)];
    const providers = [...row.matchAll(providerRe(providerHosts))];
    const date = VENUE_DATE.exec(row)?.[1];
    const handle = VENUE_HANDLE.exec(row);

    if (providers.length) {
      fails.push({ rule: 'map-provider-form', detail: `row ${i + 1} (${date}) opens a provider's URL (${providers[0][0].slice(0, 60)}...). The ruled form is the vendor-neutral \`geo:\` anchor (S126): one exit, no brand, no hue borrowed (D101), and the visitor's own map app answers it.` });
    }
    if (anchors.length > 1) {
      fails.push({ rule: 'map-exit-duplicate', detail: `row ${i + 1} (${date}) paints ${anchors.length} map anchors. One date, one way to find it (Q4/Q76) - more than one is the four-provider confusion the comparison measured, in miniature.` });
    }
    if (anchors.length === 0) {
      const want = feed.get(date);
      if (want) {
        fails.push({ rule: 'map-exit-missing', detail: `row ${i + 1} (${date}) has coordinates in data/events.json (${geoHref(want)}) and paints no map anchor. The row answers "where" without saying how to get there.` });
      }
      continue;
    }
    const [, hrefRaw, label] = anchors[0];   // matchAll gives [full, group1, group2]: the href, then the text
    const parsed = parseGeo(hrefRaw.replace('?q=', ';'));
    if (!parsed) {
      fails.push({ rule: 'map-href-shape', detail: `row ${i + 1} (${date}) href is \`geo:${hrefRaw}\`; the ruled shape is \`geo:<lat>,<lon>?q=<lat>,<lon>\` with the same pair in both halves (src/lib/venue-geo.mjs).` });
      continue;
    }
    const q = /q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(hrefRaw);
    if (!q || Number(q[1]) !== parsed.lat || Number(q[2]) !== parsed.lon) {
      fails.push({ rule: 'map-href-shape', detail: `row ${i + 1} (${date}) gives the map a point and a query that disagree (${hrefRaw}). A client that ignores the coordinate lands on the wrong place.` });
    }
    if (handle && (Number(handle[1]) !== parsed.lat || Number(handle[2]) !== parsed.lon)) {
      fails.push({ rule: 'map-handle-disagrees', detail: `row ${i + 1} (${date}) href says ${parsed.lat},${parsed.lon} and its data-venue-geo handle says ${handle[1]},${handle[2]}. D173: a handle is part of the interface, so a probe reading one and a gate reading the other get two facts.` });
    }
    const want = feed.get(date);
    if (!want) {
      fails.push({ rule: 'map-coords-unsourceable', detail: `row ${i + 1} (${date}) prints ${parsed.lat},${parsed.lon} and data/events.json carries no coordinates for that date. Every pair on a date row must be the pair the feed carries (src/lib/venue-geo.mjs names the source and the date); a typed number is a number nobody can re-check (D92).` });
    } else if (want.lat !== parsed.lat || want.lon !== parsed.lon) {
      fails.push({ rule: 'map-coords-unsourceable', detail: `row ${i + 1} (${date}) prints ${parsed.lat},${parsed.lon} where the feed says ${want.lat},${want.lon}. The artifact and its source disagree about where the meeting is.` });
    }
    const visible = label.replace(/<[^>]*>/g, ' ').toLowerCase();
    if (!/map/.test(visible) || !/location|venue|place/.test(visible)) {
      fails.push({ rule: 'map-label-silent', detail: `row ${i + 1} (${date}) labels the anchor "${visible.trim()}" - it names no destination. check:cta-context already requires the block to say where it leads; the label itself has to say it too (D273).` });
    }
  }
  return fails;
};

const pages = (dist) => {
  const feed = feedGeoByDate();
  const out = [];
  for (const route of emittedRoutes(dist)) {
    const file = route === '/' ? join(dist, 'index.html') : join(dist, route.replace(/^\//, ''), 'index.html');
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
  const totalAnchors = result.reduce((n, p) => n + p.rows.reduce((m, r) => m + (r.match(GEO_ANCHOR) || []).length, 0), 0);
  console.log(`check:venue-map - ${result.length} page(s) with date rows, ${totalRows} row(s), ${totalAnchors} map anchor(s), coordinates read from data/events.json (${feedGeoByDate().size} date(s))`);
  const fails = result.flatMap((p) => p.findings.map((f) => ({ ...f, page: p.route })));
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule} [${f.page}]: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - one geo: exit per printed date, every pair matched to the feed, no provider URL painted');
  process.exit(0);
}

// ---------------- selftest: plant each defect, require the named FAIL
const SCRATCH = resolve('.design/tmp-venue-map-selftest');

function plant(name, mutator) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  cpSync(DIST, dir, { recursive: true });
  const file = join(dir, 'dates', 'index.html');
  const html = readFileSync(file, 'utf8');
  // `null` means "plant nothing": the copy of the shipped artifact is the clean control, and a control that
  // edits the page is not a control (D265).
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the anchor it edits is not in the built page`);
  writeFileSync(file, next);
  return pages(dir).flatMap((p) => p.findings);
}

// The anchor, as the shipped artifact paints it, for the Dec 5 row at Angel Food Bakery.
const SHIPPED = '<a href="geo:44.9498412,-93.3824443?q=44.9498412,-93.3824443" data-cta="venue-map" data-venue-geo="44.9498412,-93.3824443" class="min-h-8 inline-flex items-center text-label font-medium text-ink underline decoration-rule underline-offset-2 hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">View location on a map<span class="sr-only"> — Angel Food Bakery</span></a>';
if (!readFileSync(join(DIST, 'dates', 'index.html'), 'utf8').includes(SHIPPED)) {
  console.error('check:venue-map:selftest: the shipped anchor literal this selftest edits is not in dist/client/dates/index.html - re-read EventRow.astro and re-derive the planting rather than trusting this line (D265: a silent planting is a rule that stopped being tested).');
  process.exit(1);
}

const CASES = [
  // The artifact itself, unmutated, is the clean control: a no-op replace proves the anchor literal is
  // present (the line above refuses to run if it is not) and that a shipped page reads clean.
  ['control-shipped-artifact', null],
  ['map-exit-missing', (h) => h.replace(SHIPPED, '')],
  ['map-exit-duplicate', (h) => h.replace(SHIPPED, SHIPPED + '\n' + SHIPPED)],
  ['map-provider-form', (h) => h.replace(SHIPPED, SHIPPED.replace('href="geo:44.9498412,-93.3824443?q=44.9498412,-93.3824443"', 'href="https://www.google.com/maps/search/?api=1&amp;query=44.9498412,-93.3824443"').replace('data-venue-geo="44.9498412,-93.3824443"', 'data-cta="venue-map"'))],
  ['map-handle-disagrees', (h) => h.replace(SHIPPED, SHIPPED.replace('data-venue-geo="44.9498412,-93.3824443"', 'data-venue-geo="44.9501,-93.3830"'))],
  ['map-coords-unsourceable', (h) => h.replace(SHIPPED, SHIPPED.replace(/44\.9498412,-93\.3824443/g, '44.9800000,-93.2650000'))],
  ['map-href-shape', (h) => h.replace(SHIPPED, SHIPPED.replace('geo:44.9498412,-93.3824443?q=44.9498412,-93.3824443', 'geo:44.9498412,-93.3824443?q=44.9499,-93.3824'))],
  ['map-label-silent', (h) => h.replace(SHIPPED, SHIPPED.replace('View location on a map', 'Click here'))],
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
const sample = readFileSync(join(DIST, 'dates', 'index.html'), 'utf8');
const oneRow = (sample.match(ROW) ?? [])[0];
const googleRow = oneRow.replace(SHIPPED, SHIPPED.replace('href="geo:44.9498412,-93.3824443?q=44.9498412,-93.3824443"', 'href="https://www.google.com/maps/search/?api=1&amp;query=44.9498412,-93.3824443"'));
const feed = feedGeoByDate();
const strictFires = rowFindings([googleRow], feed).some((f) => f.rule === 'map-provider-form');
const narrowed = PROVIDER_HOSTS.filter((h) => !h.includes('google'));
const blindFires = rowFindings([googleRow], feed, narrowed).some((f) => f.rule === 'map-provider-form');
const mutationOk = strictFires && !blindFires;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: the Google URL fires with the shipped list (${strictFires ? 'fires' : 'silent'}) and goes silent with Google removed from it (${blindFires ? 'still fires' : 'silent'})`);
if (!mutationOk) wrong++;
rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + 1} cases wrong` : `ok - ${CASES.length} cases + the provider mutation, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
