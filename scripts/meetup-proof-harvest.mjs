#!/usr/bin/env node
// meetup-proof-harvest: fetch the club's Meetup group page and write the standing
// figures it carries (members, rating, ratings count, founding year) as a committed snapshot,
// data/meetup-proof.json (D678). The / hero's proof line PRINTS the rating, the ratings
// count and the founding year; the member count is recorded here, fetched and dated, and D265 keeps it off the page
// (check:rsvp-page rule 8 forbids a headcount reaching a page - the figure is a fetched fact
// this round records, not one it paints).
//
// Why this exists and why it is NOT a fetch-in-the-build: the goal's MS86 row says "each
// figure fetched at build time", but this rig's correctness is byte comparison - verify
// re-derives checked-in records and CI runs with network while a fresh clone runs offline,
// so a build-time fetch would make ONE artifact right for one environment and wrong for the
// other. D678 records the bend: the figures are fetched here, dated, and committed; the build
// reads the snapshot through src/lib/meetup-proof.mjs and NEVER reaches the network (ADR-0010,
// D73 - this repo is a reader). The line is as fresh as the last successful harvest, not as
// fresh as the build; a self-expiry runway is parked with its trigger (D678).
//
// Rule 0, in harvest form: a figure is either fetched and dated or it is omitted - never
// defaulted. The past-meetings shape is NOT harvested: it is UNVERIFIED in the static fetch
// (service-audit ledger row 17), so the snapshot does not carry it and the proof line
// does not print it. The review-count shape was verified 2026-12-23 in the page's
// `__NEXT_DATA__` Apollo state (`eventRatings.total`), so `ratingsCount` now harvests.
//
// Three paths, one per outcome:
//   fetch ok + parse ok   -> write the healthy snapshot, exit 0
//   fetch ok + parse fail -> write a TOMBSTONE (fetchedAt: null), exit 1 - the page changed
//                            shape and the figures can no longer be proven, so the line omits
//   fetch fail (network / non-200) -> write NOTHING (the last good snapshot stands until the
//                            next successful harvest), exit 1
//
// Usage:
//   node scripts/meetup-proof-harvest.mjs             fetch, parse, write the snapshot
//   node scripts/meetup-proof-harvest.mjs --dry       fetch, parse, print the figures, write nothing
//   node scripts/meetup-proof-harvest.mjs --selftest  offline fixtures; proves the parser refuses
//                                                      incomplete input (it never touches the network)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const URL_GROUP = 'https://www.meetup.com/minneapolis-mathematics-book-club/';
const OUT = join(root, 'data', 'meetup-proof.json');
const UA = 'matheapolis.com (https://matheapolis.com, 1.0) meetup-proof-harvest/1.0';

// -------------------------------------------------------------------------------- parse

// The narrow regexes the 2026-12-17 ledger rows 14-16 confirmed and the same-day fetch
// re-confirmed (HTTP 200 / 183,476 B), plus the ratings count, proved 2026-12-23 from the
// same fetch's `__NEXT_DATA__` Apollo state: `"eventRatings":{"__typename":"GroupStatsEventRatings",
// "average":4.88,"total":60}`. The review-count shape the header used to call UNVERIFIED is
// verified in that structured-data form (the visible "60 ratings" text is the same figure's
// rendering); the past-meetings shape stays unharvested (ledger row 17). Each regex is
// deliberately narrow: it matches the one shape the figure arrives in, so a Meetup redesign
// that moves any of the four fails loudly (a tombstone) instead of quietly reading a wrong
// number. Pure and exported so the selftest can plant without a network.
export function parseProof(html) {
  const members = />([\d,]+)\s+members\s*<\/a>/i.exec(html);
  const rating = /text-fill-primary-enabled">\s*([\d.]+)\s*<\/span>/i.exec(html);
  const ratingsCount = /"eventRatings":\{"__typename":"GroupStatsEventRatings","average":[\d.]+,"total":(\d+)\}/.exec(html);
  const founded = /"foundedDate":"(\d{4}-\d{2}-\d{2})/.exec(html);
  const missing = [];
  if (!members) missing.push('members');
  if (!rating) missing.push('rating');
  if (!ratingsCount) missing.push('ratingsCount');
  if (!founded) missing.push('founded');
  if (missing.length) throw new Error(`could not prove: ${missing.join(', ')}`);
  const year = founded[1].slice(0, 4);
  return {
    members: { ok: true, value: Number(members[1].replace(/,/g, '')) },
    rating: { ok: true, value: rating[1] },
    ratingsCount: { ok: true, value: Number(ratingsCount[1]) },
    founded: { ok: true, value: year },
  };
}

function snapshot(figures, fetchedAtIso) {
  return {
    schema: 1,
    source: {
      url: URL_GROUP,
      harvestedBy: 'scripts/meetup-proof-harvest.mjs',
    },
    fetchedAt: fetchedAtIso.slice(0, 10),
    ...figures,
  };
}

function tombstone(fetchedAtIso, error) {
  return {
    schema: 1,
    source: { url: URL_GROUP, harvestedBy: 'scripts/meetup-proof-harvest.mjs' },
    fetchedAt: null,
    members: { ok: false, value: null },
    rating: { ok: false, value: null },
    ratingsCount: { ok: false, value: null },
    founded: { ok: false, value: null },
    error,
  };
}

// -------------------------------------------------------------------------------- selftest

// Fixture-driven, offline (D678): proves the parser REFUSES incomplete input, which is the path
// that keeps a failed fetch from defaulting a figure. The clean control is a minimal synthetic
// snippet carrying only the three shapes - not a captured Meetup response (Rule 0 mocks no
// third-party success); it proves the parser is not merely always-throwing. The real success path
// is proven by running this script against the live page, not here.
function selftest() {
  let cases = 0, wrong = 0;
  const check = (name, fn, expect) => {
    cases++;
    let got = null;
    try { const r = fn(); got = `ok:${r}`; } catch (e) { got = `throw:${e.message}`; }
    const pass = expect.test(got);
    if (!pass) wrong++;
    console.log(`  ${pass ? 'PASS' : 'FAIL'} ${name} -> ${got}`);
  };
  // Synthetic-minimal control: the four shapes and nothing else.
  const complete = '<a href="/x/members/">286 members</a> <span class="ds2-m16 text-ds2-text-fill-primary-enabled">4.9</span> "eventRatings":{"__typename":"GroupStatsEventRatings","average":4.88,"total":60} "foundedDate":"2019-04-19T00:00:00-05:00"';
  check('clean control: complete snippet parses', () => JSON.stringify(parseProof(complete)), /^ok:/);
  // Plantings: each figure removed in turn must be NAMED as unprovable.
  check('members missing is named', () => parseProof(complete.replace(/>286 members<\/a>/, '')), /throw:.*members/);
  check('rating missing is named', () => parseProof(complete.replace(/text-fill-primary-enabled">4\.9<\/span>/, '')), /throw:.*rating/);
  check('ratingsCount missing is named', () => parseProof(complete.replace(/"eventRatings":\{[^}]*\}/, '')), /throw:.*ratingsCount/);
  check('founded missing is named', () => parseProof(complete.replace(/"foundedDate":"[^"]*"/, '')), /throw:.*founded/);
  check('empty page proves nothing', () => parseProof('<html></html>'), /throw:.*members.*rating.*founded/);
  // A wrong-shaped rating (not a number) must not slip through as "4.9x".
  check('malformed rating is refused', () => parseProof(complete.replace('>4.9<', '>four point nine<')), /throw:.*rating/);
  // A ratings count in the wrong shape (a string total) must not slip through as 60.
  check('malformed ratingsCount is refused', () => parseProof(complete.replace('"total":60', '"total":"60"')), /throw:.*ratingsCount/);
  console.log(`meetup-proof-harvest --selftest: ${cases} cases, ${wrong} wrong`);
  return wrong ? 1 : 0;
}

// -------------------------------------------------------------------------------- run

async function main() {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) return selftest();
  const dry = args.includes('--dry');

  let res;
  try {
    res = await fetch(URL_GROUP, { headers: { 'User-Agent': UA, Accept: 'text/html' }, signal: AbortSignal.timeout(30_000) });
  } catch (e) {
    console.error(`meetup-proof-harvest: fetch failed (${e.message}) - nothing written; the last good snapshot stands until the next successful harvest`);
    return 1;
  }
  const fetchedAtIso = new Date().toISOString();
  if (!res.ok) {
    console.error(`meetup-proof-harvest: ${URL_GROUP} answered ${res.status} - nothing written; the last good snapshot stands`);
    return 1;
  }
  const html = await res.text();
  let figures;
  try {
    figures = parseProof(html);
  } catch (e) {
    // Parse failure: the page no longer carries a figure in the shape it should. Write the
    // tombstone so the line omits rather than defaults (Rule 0), and fail loudly.
    const t = tombstone(fetchedAtIso, e.message);
    if (!dry) { writeFileSync(OUT, `${JSON.stringify(t, null, 2)}\n`); console.log(`wrote TOMBSTONE to ${OUT}`); }
    console.error(`meetup-proof-harvest: ${e.message} - wrote a tombstone; the proof line omits, it never defaults`);
    return 1;
  }
  const doc = snapshot(figures, fetchedAtIso);
  if (dry) {
    console.log(`dry run: members=${figures.members.value} rating=${figures.rating.value} ratingsCount=${figures.ratingsCount.value} founded=${figures.founded.value} - nothing written`);
    return 0;
  }
  writeFileSync(OUT, `${JSON.stringify(doc, null, 2)}\n`);
  console.log(`wrote ${OUT}: members=${figures.members.value} rating=${figures.rating.value} ratingsCount=${figures.ratingsCount.value} founded=${figures.founded.value} fetchedAt=${doc.fetchedAt}`);
  console.log(`(past-meetings is NOT harvested: UNVERIFIED in the static fetch, Rule 0 omits it - ledger row 17)`);
  return 0;
}

main().then((code) => process.exit(code)).catch((err) => { console.error('meetup-proof-harvest failed:', err.message); process.exit(1); });