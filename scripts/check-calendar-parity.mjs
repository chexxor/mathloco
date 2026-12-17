#!/usr/bin/env node
/**
 * check:calendar-parity — the page and the feed answer with one count, in the article's format.
 *
 *   npm run check:calendar-parity
 *   npm run check:calendar-parity:selftest   # plantings through the same code path
 *
 * Why this gate and where the rule lives. The service audit of 2026-12-17 (the reviewer's Round 20)
 * asked for a gate that "compares the site's rendered count to the feed's VEVENT count with
 * DTSTART >= now. Equal or red. Sample size printed (`feed: 1, rendered: 1`)". This repo already
 * holds a STRONGER form of that rule in `check:feed-truth` (W7): rule (d) holds the SET of feed
 * DTSTART dates equal to the set of dates `/dates` renders — set equality, naming every difference
 * — and rule (e) holds the feed to dates ahead of today only, so every VEVENT it carries is an
 * upcoming one. A count disagreement is therefore impossible without W7(d) also firing. One home
 * per rule: this gate does NOT reimplement the comparison. It imports the verdict from
 * `check-feed-truth` and prints the article-named count view beside it — the sample size a
 * reviewer's acceptance item asks for, and the one line a human reads when the two calendars are
 * quoted against each other (MS84's exit gate names this instrument for exactly that).
 *
 * The source of truth (S238/D676, one line): the site's own feed — the publisher's harvest of the
 * club's Mobilizon ICS, committed as `data/events.json` and generated into `events.ics` at build.
 * Meetup is the club's announcement channel, not the build's source; a date the club posts on
 * Meetup but the Mobilizon feed does not carry (the 23 Dec study session, on Meetup @fetched
 * 2026-12-17) is an upstream defect, reported through the publisher letter — never papered over
 * with a sentence the page writes to cover it, and never this gate's business to compare against
 * Meetup (that comparison would be a network fetch; the gate stays offline like `verify`).
 *
 * The clock: `todayInZone('America/Chicago')` — the same call the page and the renderer make
 * (D188: a gate comparing windows against a different clock than the page is how a date goes
 * missing). The printed sample names the clock it counted at.
 *
 * Findings are the imported verdict's, verbatim; a missing artifact or an unreadable page is a
 * finding, not a skip (D245's lesson: a gate that skips itself when the thing it audits is gone
 * is green by construction).
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageFile } from '../design/emitted-routes.mjs';
import { todayInZone } from '../src/lib/event-window.mjs';
import { verdict, eventsOf, propValue, icsDateToIso } from './check-feed-truth.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const IS_MAIN = process.argv[1] ? resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DIST_DIR = resolve(argOne('--dist', 'dist/client'));
const ARTIFACT = resolve(DIST_DIR, 'events.ics');

/** The feed's upcoming VEVENT count: VEVENTs whose DTSTART is on or after `todayDate` (RFC 5545
 *  basic form; the published file's DTSTARTs carry TZID=America/Chicago). Parsing is imported from
 *  `check-feed-truth` — the rule's home — not repeated here. */
export const feedUpcomingCount = (text, todayDate) => {
  let n = 0;
  for (const block of eventsOf(text)) {
    const iso = icsDateToIso(String(propValue(block, 'DTSTART') ?? ''));
    if (iso && iso >= todayDate) n += 1;
  }
  return n;
};

/** The page's rendered count: the distinct `data-date` handles `/dates` prints — the same handles
 *  W7(d) reads, through the one resolver that knows both emitted files and the SSR render snapshot
 *  (ADR-0012: `/dates` is server-rendered, so the page is in `.design/rendered/`). */
export const renderedCount = (dates) => (dates === null ? null : new Set(dates).size);

const pageDates = () => {
  const f = pageFile('/dates', DIST_DIR);
  if (!f || !existsSync(f)) return null;
  const html = readFileSync(f, 'utf8');
  return [...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
};

/** Pure over (text, dates, todayDate): the counts plus the imported verdict's findings. */
export const countsAndVerdict = (text, dates, todayDate) => {
  const feed = feedUpcomingCount(text, todayDate);
  const rendered = renderedCount(dates);
  const findings = verdict(text, dates, todayDate);
  return { feed, rendered, findings };
};

if (IS_MAIN && selftest) {
  // Plantings run through the same code path as the live run: a synthetic feed + a synthetic page
  // date list, judged by the imported verdict. Each planting names the defect the article's P0-2
  // exists to catch; the clean controls prove the gate is not merely always red.
  const T = todayInZone('America/Chicago');
  const dayShift = (n) => {
    const [y, m, d] = T.split('-').map(Number);
    const t = new Date(Date.UTC(y, m - 1, d) + n * 86400000);
    return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`;
  };
  const synth = (rows) => {
    const events = rows.map((r) => ['BEGIN:VEVENT', `UID:${r.uid}`, `DTSTAMP:${T.replace(/-/g, '')}T120000Z`, 'SEQUENCE:0',
      `DTSTART;TZID=America/Chicago:${r.date.replace(/-/g, '')}T120000`,
      `DTEND;TZID=America/Chicago:${r.date.replace(/-/g, '')}T140000`, 'STATUS:CONFIRMED', 'END:VEVENT'].join('\r\n'));
    return ['BEGIN:VCALENDAR', 'PRODID:-//test//EN', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'X-WR-CALDESC:The club’s dates', ...events, 'END:VCALENDAR', ''].join('\r\n');
  };
  const cases = [];
  const ok = (name, cond, detail) => cases.push({ name, pass: !!cond, detail });

  // 1. the article's defect shape: the feed holds a date the page does not print — red through the
  //    imported W7(d) verdict, and the counts print the divergence (feed 2, rendered 1).
  {
    const { feed, rendered, findings } = countsAndVerdict(synth([{ uid: 'a', date: dayShift(2) }, { uid: 'b', date: dayShift(9) }]), [dayShift(2)], T);
    ok('feed-ahead-of-page is red and counted', feed === 2 && rendered === 1 && findings.some((f) => f.rule === 'rows-match-page'), `feed:${feed} rendered:${rendered}`);
  }
  // 2. the page prints a date the feed does not hold — red, counted the other way (feed 1, rendered 2).
  {
    const { feed, rendered, findings } = countsAndVerdict(synth([{ uid: 'a', date: dayShift(2) }]), [dayShift(2), dayShift(9)], T);
    ok('page-ahead-of-feed is red and counted', feed === 1 && rendered === 2 && findings.some((f) => f.rule === 'rows-match-page'), `feed:${feed} rendered:${rendered}`);
  }
  // 3. a VEVENT before today is not an upcoming count, and W7(e) names it.
  {
    const { feed, findings } = countsAndVerdict(synth([{ uid: 'a', date: dayShift(-1) }]), [], T);
    ok('past-vevent excluded from the count and named', feed === 0 && findings.some((f) => f.rule === 'no-past-vevent'), `feed:${feed}`);
  }
  // 4. an unreadable page is a finding, not a skip (D245).
  {
    const { findings } = countsAndVerdict(synth([{ uid: 'a', date: dayShift(2) }]), null, T);
    ok('unreadable page is red, not skipped', findings.some((f) => f.rule === 'rows-match-page' && /could not be read/.test(f.detail)));
  }
  // 5. clean control: the shipped shape — one upcoming date on both sides, equal counts.
  {
    const { feed, rendered, findings } = countsAndVerdict(synth([{ uid: 'a', date: dayShift(2) }]), [dayShift(2)], T);
    ok('equal counts are clean control', feed === 1 && rendered === 1 && findings.length === 0, `feed:${feed} rendered:${rendered}`);
  }
  // 6. clean control: the zero state — both sides empty, parity holds at zero (check:zero-state
  //    owns the zero answers; this gate owns only that the two sides agree).
  {
    const { feed, rendered, findings } = countsAndVerdict(synth([]), [], T);
    ok('zero state is clean control', feed === 0 && rendered === 0 && findings.length === 0, `feed:${feed} rendered:${rendered}`);
  }

  let wrong = 0;
  for (const c of cases) {
    console.log(`${c.pass ? 'ok  ' : 'FAIL'} ${c.name}${c.detail ? ` (${c.detail})` : ''}`);
    if (!c.pass) wrong += 1;
  }
  console.log(`check:calendar-parity:selftest — ${cases.length} cases, ${wrong} wrong`);
  process.exit(wrong ? 1 : 0);
}

if (IS_MAIN) {
  if (!existsSync(ARTIFACT)) {
    console.log(`FAIL  ${ARTIFACT} is missing — build first; the feed is the source of truth (S238/D676) and a gate that skips itself when the thing it audits is gone is green by construction (D245)`);
    process.exit(1);
  }
  const text = readFileSync(ARTIFACT, 'utf8');
  const dates = pageDates();
  const today = todayInZone('America/Chicago');
  const { feed, rendered, findings } = countsAndVerdict(text, dates, today);
  console.log(`check:calendar-parity — feed: ${feed}, rendered: ${rendered === null ? 'NO READABLE PAGE' : rendered} @${today} (source of truth: the site's own feed — S238/D676)`);
  for (const f of findings) console.log(`FAIL  ${f.rule}: ${f.detail}`);
  if (findings.length === 0 && feed === rendered) {
    console.log(`PASS — the page and the feed answer with one count (${feed}); the set behind it is held equal by check:feed-truth W7(d).`);
    process.exit(0);
  }
  process.exit(1);
}