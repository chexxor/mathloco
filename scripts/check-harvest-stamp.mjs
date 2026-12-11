#!/usr/bin/env node
/**
 * check:harvest-stamp (round-12 §6 W4) — D631's harvest-stamp rule, enforced from the file side: the
 * published file's `DTSTAMP` is the BUILD stamp, and no harvest stamp rides into it (**D634**'s answer
 * to round-12 §2(i)).
 *
 *   npm run check:harvest-stamp
 *   npm run check:harvest-stamp:selftest   # plant each defect, require each to FAIL by name
 *
 * Why a gate and not more inside `check:ics` or `check:feed-truth`: W7(b) (`check:feed-truth`) holds
 * every `DTSTAMP` to within 24h of the build, which catches a harvest stamp only while the harvest is
 * old. A renderer that regressed to stamping `source.fetchedAt` would pass W7(b) the day the publisher
 * refreshed — the one gap this gate closes. The rule it enforces is D631's, verbatim: the file is
 * stamped by the build that made it, not by the harvest it was made from, because a file carrying the
 * harvest's stamp tells every subscriber the file is as old as the harvest.
 *
 * The harvest stamps read are the snapshot's own: the file-level `source.fetchedAt` (MH-FR-023's one
 * stamp) plus every row's `source.fetchedAt`, so a renderer that stamped per-row harvest instants is
 * caught too. A stamp whose shape `isoToIcs` cannot read is not compared — the shape rule is
 * `check:ics`'s `sourced-rows`, and a gate comparing a shape it cannot read is a gate measuring its own
 * regex.
 *
 * The artifact is the subject: a missing `dist/client/events.ics` or a snapshot with no harvest stamp
 * is a finding, not a skip (the same principle W7 states — a gate that skips itself when the thing it
 * audits is gone is green by construction, the lesson D245 paid for). A zero-row feed states no stamp
 * and is clean by construction: the zero state is not a stamp defect (W7(b)'s principle, applied).
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const IS_MAIN = process.argv[1] ? resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DIST_DIR = resolve(argOne('--dist', 'dist/client'));
const SNAPSHOT = resolve(argOne('--snapshot', 'data/events.json'));
const ARTIFACT = resolve(DIST_DIR, 'events.ics');

const unfold = (text) => text.replace(/\r\n[ \t]/g, '');
const eventsOf = (text) => unfold(text).match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g) ?? [];
const propValue = (block, name) => {
  const m = new RegExp(`^${name}([^:]*):([^\r]*)`, 'm').exec(block);
  return m ? m[2] : null;
};

/** `2026-11-13T17:05:33Z` -> `20261113T170533Z`, the shape a VEVENT's `DTSTAMP` carries. A value that
 *  does not match this shape returns null and is not compared (the shape rule is `check:ics`'s). */
export const isoToIcs = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(String(iso ?? ''));
  return m ? `${m[1]}${m[2]}${m[3]}T${m[4]}${m[5]}${m[6]}Z` : null;
};

/** Every harvest stamp the snapshot carries, in the file's `DTSTAMP` shape: the file-level one
 *  (MH-FR-023) and each row's own, so neither list can hide a stamp this gate is supposed to catch. */
export const harvestStamps = (data) => {
  const stamps = new Set();
  const add = (v) => {
    const s = isoToIcs(v);
    if (s) stamps.add(s);
  };
  add(data?.source?.fetchedAt);
  for (const row of data?.events ?? []) add(row?.source?.fetchedAt);
  return stamps;
};

/** The verdict, pure over (text, harvestStampSet) so the selftest plants without touching disk. */
export const verdict = (text, stamps) => {
  const out = [];
  for (const block of eventsOf(text)) {
    const v = propValue(block, 'DTSTAMP');
    if (!v) continue;
    if (stamps.has(v)) {
      out.push({
        rule: 'harvest-stamp-in-feed',
        detail: `${propValue(block, 'UID') ?? '(no uid)'}: DTSTAMP ${v} is one of the snapshot's harvest stamps — D631's rule is that the build stamps the file it made, not the harvest the file was made from, and a file carrying the harvest's stamp tells every subscriber the file is as old as the harvest (W4, round-12 §2(i), D634)`,
      });
    }
  }
  return out;
};

if (IS_MAIN && selftest) {
  // The plantings derive their stamps from the committed snapshot, never from a literal: a hard-coded
  // stamp goes silent the day the publisher refreshes it (NEXT.md's trap). Each planting appends a
  // VEVENT carrying a harvest stamp over the shipped bytes or a synthetic feed and requires the named
  // rule; the controls are the shipped artifact, the zero-row feed, a build-stamped synthetic feed, and
  // the harvest list reading both the file-level and the row-level stamps.
  let data = null;
  if (existsSync(SNAPSHOT)) {
    try {
      data = JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
    } catch {
      data = null;
    }
  }
  const fileStamp = isoToIcs(data?.source?.fetchedAt);
  const rowStamp = isoToIcs(data?.events?.[0]?.source?.fetchedAt);
  if (!fileStamp || !rowStamp) {
    console.log(`FAIL selftest: the snapshot carries no harvest stamp to plant against (${SNAPSHOT}) — the rule has nothing to enforce, and a selftest that cannot plant is not a detector`);
    process.exit(1);
  }
  const artifact = existsSync(ARTIFACT) ? readFileSync(ARTIFACT, 'utf8') : null;
  const synth = (events) =>
    ['BEGIN:VCALENDAR', 'PRODID:-//test//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      "X-WR-CALDESC:The club\u2019s dates", ...events, 'END:VCALENDAR', ''].join('\r\n');
  const vevent = (uid, stamp) =>
    ['BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`, 'SEQUENCE:0',
      'DTSTART;TZID=America/Chicago:20270101T120000', 'DTEND;TZID=America/Chicago:20270101T140000',
      'SUMMARY:Social', 'STATUS:CONFIRMED', 'END:VEVENT', ''].join('\r\n');
  // The synthetic build stamp is derived from the file's own harvest stamp (+1 day, then further while
  // it would collide with any harvest stamp), so a refreshed harvest can never turn the clean control
  // into a planting by accident.
  const shiftDay = (s) => {
    const d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)) + 86400000);
    return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}${s.slice(8)}`;
  };
  const harvestSet = harvestStamps(data);
  let buildStamp = shiftDay(fileStamp);
  while (harvestSet.has(buildStamp)) buildStamp = shiftDay(buildStamp);
  const base = artifact ?? synth([vevent('clean-row', buildStamp)]);

  const plantings = [
    {
      name: 'a-vevent-stamped-with-the-file-harvest-stamp',
      text: base.replace('END:VCALENDAR', `${vevent('planted-file-stamp', fileStamp)}END:VCALENDAR`),
      stamps: harvestStamps(data),
      rule: 'harvest-stamp-in-feed',
      expectDetail: null,
    },
    {
      name: 'a-row-harvest-stamp-rides-in',
      text: base.replace('END:VCALENDAR', `${vevent('planted-row-stamp', rowStamp)}END:VCALENDAR`),
      stamps: harvestStamps(data),
      rule: 'harvest-stamp-in-feed',
      expectDetail: null,
    },
    {
      name: 'one-harvest-stamped-row-among-a-clean-feed',
      text: base.replace('END:VCALENDAR', `${vevent('planted-mixed', fileStamp)}END:VCALENDAR`),
      stamps: harvestStamps(data),
      rule: 'harvest-stamp-in-feed',
      expectDetail: 'planted-mixed',
    },
  ];
  let missed = 0;
  let cases = 0;
  for (const p of plantings) {
    cases += 1;
    const hit = verdict(p.text, p.stamps).find((f) => f.rule === p.rule);
    if (hit && (!p.expectDetail || hit.detail.includes(p.expectDetail))) {
      console.log(`ok   ${p.name} -> ${hit.rule}: ${hit.detail.slice(0, 110)}...`);
    } else {
      console.log(`FAIL ${p.name}: planted a ${p.rule} defect and the gate said ${hit ? 'something else' : 'nothing'}`);
      missed += 1;
    }
  }

  const controls = [
    { name: 'the-shipped-artifact', text: artifact, stamps: harvestStamps(data) },
    { name: 'the-zero-state-feed-states-no-stamp', text: synth([]), stamps: harvestStamps(data) },
    { name: 'a-build-stamped-synthetic-feed', text: synth([vevent('clean-row', buildStamp)]), stamps: harvestStamps(data) },
  ];
  if (artifact === null) {
    console.log('note  no dist/client/events.ics — the shipped-artifact control stands down (build first); the other controls still measure the rules');
  }
  for (const c of controls) {
    if (c.text === null) continue;
    cases += 1;
    const hits = verdict(c.text, c.stamps);
    if (hits.length) {
      console.log(`FAIL ${c.name}: ${hits.length} finding(s), first: ${hits[0].rule}: ${hits[0].detail.slice(0, 110)}`);
      missed += 1;
    } else console.log(`ok   ${c.name}: clean`);
  }

  // The harvest list itself reads both lists: a row-only stamp must appear even when the file-level one
  // differs, or a renderer stamping per-row instants walks past the file-level comparison.
  cases += 1;
  const both = harvestStamps({
    source: { fetchedAt: '2026-01-01T00:00:00Z' },
    events: [{ source: { fetchedAt: '2026-02-02T00:00:00Z' } }],
  });
  if (both.has('20260101T000000Z') && both.has('20260202T000000Z')) {
    console.log('ok   the-harvest-list-reads-both-the-file-level-and-the-row-level-stamps: clean');
  } else {
    console.log(`FAIL the-harvest-list-reads-both-lists: got ${JSON.stringify([...both])}`);
    missed += 1;
  }

  console.log(`check:harvest-stamp:selftest — ${cases} cases, ${missed} wrong`);
  process.exit(missed ? 1 : 0);
}

if (IS_MAIN) {
  if (!existsSync(ARTIFACT)) {
    console.log(`FAIL  ${ARTIFACT} is missing — build first; W4 audits the shipped bytes, and a gate that skips itself when the thing it audits is gone is green by construction`);
    process.exit(1);
  }
  if (!existsSync(SNAPSHOT)) {
    console.log(`FAIL  ${SNAPSHOT} is missing — the rule compares the file's stamps against the snapshot's harvest stamps, and with no snapshot there is nothing to compare`);
    process.exit(1);
  }
  let data;
  try {
    data = JSON.parse(readFileSync(SNAPSHOT, 'utf8'));
  } catch (e) {
    console.log(`FAIL  ${SNAPSHOT} is not readable JSON: ${e.message}`);
    process.exit(1);
  }
  const stamps = harvestStamps(data);
  if (!stamps.size) {
    console.log(`FAIL  ${SNAPSHOT} carries no harvest stamp — D631's rule has nothing to enforce against a snapshot nobody harvested`);
    process.exit(1);
  }
  const text = readFileSync(ARTIFACT, 'utf8');
  const findings = verdict(text, stamps);
  for (const f of findings) console.log(`FAIL  ${f.rule}: ${f.detail}`);
  const events = eventsOf(text);
  console.log(`check:harvest-stamp — ${events.length} VEVENT(s) in ${ARTIFACT}, ${stamps.size} harvest stamp(s) in the snapshot, ${findings.length} finding(s) from 1 rule (W4, D634)`);
  process.exit(findings.length ? 1 : 0);
}