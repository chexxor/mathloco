#!/usr/bin/env node
/**
 * meeting-clock-states.mjs — the three states a meeting day has, printed against pinned instants.
 *
 *   node design/meeting-clock-states.mjs                        # the shipped snapshot, ten clocks
 *   node design/meeting-clock-states.mjs --rows data/events.json
 *
 * Why this exists (MS77). `src/lib/event-window.mjs` now answers "has this meeting finished", and that answer
 * decides what the hero card, the nav chip and the first `/dates` row say. A rule only a component reads cannot
 * be argued with, so the states are printed from the function the page calls, at instants chosen to sit on both
 * sides of every boundary. Probe, not a gate (D269): it prints and exits 0. The detector is
 * `npm run check:date-order`, whose selftest plants each state into a copy of the built page.
 *
 * The clocks are stated in UTC because that is what `render-snapshot.mjs --at` takes, and each line prints the
 * wall clock the zone actually reads, so a reader can check the conversion rather than trust it. December in
 * America/Chicago is CST (UTC-6): 18:00Z is 12:00 Central. The two edges a naive implementation gets wrong are
 * printed by name: midnight, where the *day* rule (`isOpen`, D374) and the *instant* rule disagree, and the
 * daylight-saving fold, where the offset is -5 rather than -6.
 *
 * @measured 2026-12-06 (Linux native, Node 24.22.1, no browser) by this probe's own printout.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  frozenNow, headlineMeeting, meetingClock, nowInZone, relativeWord, scheduleWindow, timeRelation,
} from '../src/lib/event-window.mjs';

const args = process.argv.slice(2);
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DATA = resolve(argOne('--rows', 'data/events.json'));
const snapshot = JSON.parse(readFileSync(DATA, 'utf8'));
const rows = snapshot.events ?? [];
const TZ = snapshot.calendar.timezone;

const CLOCKS = [
  ['2026-12-04T23:00:00Z', 'the midnight edge: 23:00 Central on 4 Dec - 5 Dec is a future day'],
  ['2026-12-05T05:00:00Z', '23:00 Central on 4 Dec - the clock the goal draft named as "11 am Central"'],
  ['2026-12-05T17:00:00Z', '11:00 Central on 5 Dec - the day has begun, the hour has not'],
  ['2026-12-05T17:59:00Z', 'one minute before the hour starts'],
  ['2026-12-05T18:00:00Z', 'the start instant, exactly'],
  ['2026-12-05T18:30:00Z', 'mid-meeting'],
  ['2026-12-05T18:59:00Z', 'one minute before it ends'],
  ['2026-12-05T19:00:00Z', 'the end instant, exactly'],
  ['2026-12-05T19:01:00Z', 'one minute after it ends - the state the hero used to advertise'],
  ['2026-12-05T23:59:00Z', '17:59 Central - hours after it ended, the day not yet closed'],
  ['2026-12-06T05:59:00Z', '23:59 Central on 5 Dec, the last minute the page of record still lists it'],
  ['2026-12-06T06:00:00Z', '00:00 Central on 6 Dec - midnight: the row has become a past date'],
  ['2026-03-08T06:00:00Z', 'before the DST fold: 01:00 Central on 7 Mar, the offset is still -6'],
  ['2026-03-15T06:00:00Z', 'after the DST fold: 01:00 Central on 15 Mar, the offset is -5'],
];

const pad = (s, n) => String(s).padEnd(n);

console.log(`meeting-clock-states - ${rows.length} rows in ${DATA}, zone ${TZ}`);
console.log('clock (UTC)           wall clock in zone   relation    word            headline');
for (const iso of CLOCKS.map(([i]) => i)) {
  // The same hook render-snapshot --at sets: the lib reads globalThis.__FROZEN_NOW.
  globalThis.__FROZEN_NOW = iso;
  const now = nowInZone(TZ);
  const today = now.slice(0, 10);
  const shown = scheduleWindow(rows, today).shown;
  const head = headlineMeeting(rows, today, now);
  console.log(pad(iso, 18) + pad(now, 20) + pad(head ? timeRelation(head, now) : 'none', 11) + pad(relativeWord(head, now) ?? '(none)', 15) + (head?.start ?? 'none').slice(0, 10));
  for (const r of shown) {
    const c = meetingClock(r);
    console.log('   ' + pad(`${c.date} ${c.start ?? 'no hour'}${c.end ? ` - ${c.end}` : ''}`, 24) + pad(timeRelation(r, now) ?? '-', 11) + (relativeWord(r, now) ?? '(none)'));
  }
}

// The edges the shipped data cannot reach: a row with no end, a row whose hour nobody set, and a row on the
// daylight-saving Sunday. Built here rather than in data/events.json because a synthetic row must never reach
// a shipped page.
const SYNTH = [
  { uid: 's1', start: '2026-03-08T12:00', timeConfirmed: true, status: 'CONFIRMED', venue: { name: 'No end posted' } },
  { uid: 's2', start: '2026-12-05T12:00', end: '2026-12-05T13:00', timeConfirmed: false, status: 'CONFIRMED', venue: { name: 'Hour not settled' } },
];
console.log('\nsynthetic edges (never shipped):');
for (const r of SYNTH) {
  for (const iso of ['2026-03-08T17:00:00Z', '2026-03-08T19:00:00Z', '2026-12-05T19:01:00Z']) {
    globalThis.__FROZEN_NOW = iso;
    const now = nowInZone(TZ);
    console.log(`  ${r.venue.name.padEnd(17)} ${iso.padEnd(20)} wall ${now}  relation ${timeRelation(r, now) ?? '-'}  word ${relativeWord(r, now) ?? '(none)'}`);
  }
}

globalThis.__FROZEN_NOW = '2026-12-05T18:30';
console.log(`\nbare instant (no zone) accepted? ${frozenNow() !== null} - a value the runtime would read as host-local is refused (D188)`);
globalThis.__FROZEN_NOW = null;
console.log(`no pin -> nowInZone answers with the real clock: ${nowInZone(TZ)}`);
