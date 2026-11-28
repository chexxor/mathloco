#!/usr/bin/env node
/**
 * design/venue-geo.mjs — the probe behind the coordinate claim in `src/lib/venue-geo.mjs`, `DESIGN.md`
 * and D509: "the coordinates in the map exit are the feed's own, not a typed number."
 *
 *   node design/venue-geo.mjs                # the printed census
 *   node design/venue-geo.mjs --json         # the same thing as a record
 *
 * It reads only `data/events.json` (D73's topology: no network, no build, no browser). A number in prose
 * that this probe cannot print is a number the artifact does not have (D92, measure-a-claim).
 * @measured 2026-11-28 (Linux native, Node 24.22.1): 8 of 8 rows carry a `geo` field; the two distinct
 * venues in the snapshot are Angel Food Bakery 44.9498412,-93.3824443 and Kowalski's Market
 * 44.9057455,-93.2878163; snapshot `source.fetchedAt` 2026-11-13T17:05:33Z.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseGeo, geoHref } from '../src/lib/venue-geo.mjs';

const FILE = resolve('data/events.json');
const feed = JSON.parse(readFileSync(FILE, 'utf8'));
const rows = feed.events ?? feed.rows ?? [];

const venues = new Map();
let withGeo = 0;
for (const row of rows) {
  const geo = parseGeo(row.geo);
  if (geo) withGeo++;
  const name = typeof row.venue === 'string' ? row.venue : String(row.venue?.name ?? 'unknown venue');
  const key = geo ? `${geo.lat},${geo.lon}` : name;
  venues.set(key, { name, geo, date: row.start ?? row.dtstart ?? null });
}

const record = {
  file: 'data/events.json',
  fetchedAt: feed.source?.fetchedAt ?? null,
  rows: rows.length,
  rowsWithGeo: withGeo,
  venues: [...venues.values()],
  hrefs: [...venues.values()].filter((v) => v.geo).map((v) => geoHref(v.geo)),
};

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(record, null, 2));
} else {
  console.log(`venue-geo — ${record.rows} row(s) in ${record.file}, ${record.rowsWithGeo} carry a geo field, snapshot stamped ${record.fetchedAt}`);
  for (const v of record.venues) {
    console.log(`  ${v.geo ? `${v.geo.lat},${v.geo.lon}` : '(no geo)'}  ${v.name}${v.geo ? `  ->  ${geoHref(v.geo)}` : ''}`);
  }
  if (record.rowsWithGeo === 0) {
    console.log('  no row carries coordinates: the map exit prints nothing, and check:venue-map has nothing to fail on');
  }
}
