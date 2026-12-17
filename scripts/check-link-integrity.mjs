#!/usr/bin/env node
/**
 * check:link-integrity — the site's conversion path lands on a date that exists.
 *
 *   npm run check:link-integrity            # the live probe (network; manual instrument)
 *   npm run check:link-integrity:selftest  # fixture plantings, offline; rides verify
 *
 * Why this gate exists. The service audit of 2026-12-17 (the reviewer's Round 20 — not this
 * repo's round 20) found the site's only conversion path landing on a dead event: `/` and
 * `/dates` each emitted one Mobilizon URL, and the record it opened had been re-edited by the
 * organizer into a past instant (9 Dec, 7:13–7:13) while the page rendered Sat 19 Dec. The
 * organizer replaced the event under a NEW UID; the site's harvest predates the replacement and
 * its `url` field still pointed at the ghost. Nothing in `verify` could see it: every existing
 * gate reads the artifact this tree builds, and the artifact is self-consistent — the defect
 * lives between the artifact and a third party. This gate measures exactly that seam.
 *
 * What it measures (the article's instrument rule: the rendered page, a third-party page fetched
 * over the network, or a build with its data removed — this gate uses (a) and (b)):
 *
 *   (a) every served page in `.design/rendered/` (after `render:snapshot`), and every href it
 *       emits to the club calendar's event pages — host and path shape from the one registry,
 *       `CALL_TO_ACTION['calendar-event']` in `src/lib/links.mjs`, the same home the resolver
 *       (`sourceEventPage()` in `src/lib/rsvp.mjs`) and `check:cta-context` read (**D264**);
 *   (b) each destination, fetched over the network and read from its LD+JSON `Event` `startDate`
 *       (the Mobilizon page's static shell carries it; the SPA's own "Event already passed" line
 *       is client-rendered and absent from the static fetch — the DATE is the proof, and a finding
 *       never claims to have fetched a string it did not).
 *
 * A link passes when the destination's date, formatted in the club's zone (America/Chicago —
 * the calendar's declared TZID), equals the date the page renders for it: the anchor's own
 * `data-rsvp-date` when it carries one (the `/dates` rows do), else the nearest preceding
 * `data-date` handle (the hero card on `/`). Equal or red.
 *
 * Rule 0 (the article's, and this repo's): a failed fetch is SKIPPED, never mocked green —
 * an unreachable destination is an `unverified` finding and the run exits 2 (no verdict), it is
 * not a pass. External checks are allowed to be SKIPPED when the network is down; they are never
 * allowed to be mocked green.
 *
 * Findings, each naming the fix:
 *   FAIL  stale-event-page     the destination's date is not the date the page renders for it —
 *                              the ghost class: the record moved (or was replaced under a new
 *                              UID) after the harvest. Names the URL, both dates with weekday,
 *                              and the day mismatch (Site: … · Destination: …).
 *   FAIL  no-rendered-date     the page emits a calendar-event link with no date context to
 *                              judge it against — the anchor carries no `data-rsvp-date` and no
 *                              `data-date` handle precedes it.
 *   FAIL  no-event-links       the denominator is empty: no served page emits a calendar event
 *                              link. A build that prints dates links each date's own page
 *                              (**S179**, **D575**); a zero denominator means the gate measures
 *                              nothing (the **S192** class).
 *   SKIP  unverified           the destination could not be fetched — no verdict on it, exit 2.
 *
 * Topology: OUTSIDE `verify`, like `check:rsvp:links` (**D73**'s class) — `verify` must run
 * offline on a fresh clone, and this gate cannot answer without the network. Run it by hand
 * before a milestone review and at acceptance, with the output pasted; its fixture selftest DOES
 * ride `verify`, so the detector cannot quietly stop being able to fail.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { CALL_TO_ACTION } from '../src/lib/links.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const RENDERED_DIR = join(ROOT, '.design', 'rendered');
const FETCH_TIMEOUT_MS = 20000;
const CLUB_ZONE = 'America/Chicago';

const reg = CALL_TO_ACTION['calendar-event'];

/** Is this href one of the club calendar's event pages, per the registry? */
export const isEventPageUrl = (url) => {
  if (!reg) return false;
  let host;
  try { host = new URL(url).host; } catch { return false; }
  return host === reg.host && url.includes(reg.pathContains);
};

/** The date a page renders for one anchor: the anchor's own `data-rsvp-date` when it carries one,
 *  else the nearest preceding `data-date` handle in the page. Null when neither exists. */
export const renderedDateFor = (html, anchorIndex, tag) => {
  const own = tag.match(/data-rsvp-date="(\d{4}-\d{2}-\d{2})"/);
  if (own) return { date: own[1], source: 'anchor' };
  const before = html.slice(0, anchorIndex);
  const all = [...before.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)];
  if (all.length) return { date: all.at(-1)[1], source: 'card-handle' };
  return { date: null, source: 'none' };
};

/** Every calendar-event link on one rendered page, with the date the page renders for it. */
export const scanPage = (route, html) => {
  const rows = [];
  for (const m of html.matchAll(/<a\b[^>]*>/g)) {
    const tag = m[0];
    const href = tag.match(/href="([^"]*)"/);
    if (!href || !isEventPageUrl(href[1])) continue;
    const { date, source } = renderedDateFor(html, m.index, tag);
    rows.push({ route, url: href[1], renderedDate: date, dateSource: source });
  }
  return rows;
};

/** The event's date in the club's zone, read from the page's LD+JSON `Event` block. The script
 *  may hold one object or an array; non-Event scripts are skipped, never fatal. */
export const eventDateFromHtml = (html) => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  for (const b of blocks) {
    let parsed;
    try { parsed = JSON.parse(b[1]); } catch { continue; }
    const list = Array.isArray(parsed) ? parsed : [parsed];
    const ev = list.find((o) => o && o['@type'] === 'Event');
    if (!ev || !ev.startDate) continue;
    const d = new Date(ev.startDate);
    if (Number.isNaN(d.getTime())) continue;
    const local = new Intl.DateTimeFormat('en-CA', {
      timeZone: CLUB_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
    }).format(d);
    return { date: local, raw: ev.startDate };
  }
  return null;
};

/** Pure verdict: rows (page links with their rendered dates) + a fetch result per distinct URL.
 *  `{ ok: true, date, raw }` or `{ ok: false, error }`. Returns findings; the caller turns the
 *  kinds into an exit code. */
export const verdict = (rows, fetched) => {
  const findings = [];
  if (rows.length === 0) {
    findings.push({
      kind: 'no-event-links',
      fix: 'no served page emits a calendar event link — a build that prints dates links each date’s own page (S179/D575); check the build actually rendered, or that the snapshot is of this tree',
    });
    return findings;
  }
  for (const row of rows) {
    const f = fetched.get(row.url);
    if (!row.renderedDate) {
      findings.push({
        kind: 'no-rendered-date', route: row.route, url: row.url,
        fix: 'the anchor carries no data-rsvp-date and no data-date handle precedes it — the page emits an RSVP path with no date a gate can judge it against',
      });
      continue;
    }
    if (!f || !f.ok) {
      findings.push({
        kind: 'unverified', route: row.route, url: row.url,
        error: f ? f.error : 'not fetched',
        fix: 'the destination could not be fetched — SKIPPED, not green; re-run with the network up (Rule 0: never mocked green)',
      });
      continue;
    }
    if (f.date !== row.renderedDate) {
      const wd = (d) => new Intl.DateTimeFormat('en-US', { timeZone: CLUB_ZONE, weekday: 'short' }).format(new Date(`${d}T12:00:00Z`));
      findings.push({
        kind: 'stale-event-page', route: row.route, url: row.url,
        renderedDate: row.renderedDate, fetchedDate: f.date, fetchedRaw: f.raw,
        mismatch: `Site: ${wd(row.renderedDate)} ${row.renderedDate} · Destination: ${wd(f.date)} ${f.date}`,
        fix: 'the record the CTA opens is not the date the page prints — point the CTA at the club’s current record for this date (the organizer may have replaced it under a new UID after the harvest; the re-harvest is the publisher’s)',
      });
    }
  }
  return findings;
};

const report = (findings, sample) => {
  console.log(`check:link-integrity — ${sample}`);
  if (findings.length === 0) {
    console.log('PASS — every calendar-event link resolves to a page whose date is the date the page renders for it.');
    return 0;
  }
  let exit = 1;
  for (const f of findings) {
    if (f.kind === 'unverified') exit = 2;
    const where = f.route ? ` on ${f.route}` : '';
    if (f.kind === 'stale-event-page') {
      console.log(`FAIL  stale-event-page${where}: ${f.url}`);
      console.log(`      ${f.mismatch} (destination raw: ${f.fetchedRaw})`);
      console.log(`      a past record's Mobilizon page renders "Event already passed" — that string is SPA-rendered and absent from the static fetch; the date above is the proof.`);
      console.log(`      fix: ${f.fix}`);
    } else if (f.kind === 'no-rendered-date') {
      console.log(`FAIL  no-rendered-date${where}: ${f.url}`);
      console.log(`      fix: ${f.fix}`);
    } else if (f.kind === 'no-event-links') {
      console.log(`FAIL  no-event-links: ${f.fix}`);
    } else {
      console.log(`SKIP  unverified${where}: ${f.url} — ${f.error}`);
      console.log(`      fix: ${f.fix}`);
    }
  }
  return exit;
};

const liveRun = async () => {
  let files;
  try {
    const entries = await readdir(RENDERED_DIR);
    files = entries.filter((f) => f.endsWith('.html')).sort();
  } catch {
    console.log('FAIL  rendered-dir-missing: .design/rendered/ does not exist — run `node scripts/render-snapshot.mjs` (after `npm run build`) first; this gate reads the rendered artifact, not dist/client');
    return 1;
  }
  const rows = [];
  for (const file of files) {
    const html = await readFile(join(RENDERED_DIR, file), 'utf8');
    const route = file === 'index.html' ? '/' : `/${file.replace(/\.html$/, '')}`;
    rows.push(...scanPage(route, html));
  }
  const distinct = [...new Set(rows.map((r) => r.url))];
  const fetched = new Map();
  for (const url of distinct) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const html = await res.text();
      const ev = eventDateFromHtml(html);
      if (!res.ok || !ev) {
        fetched.set(url, { ok: false, error: `HTTP ${res.status}${ev ? '' : ', no LD+JSON Event block'}` });
      } else {
        fetched.set(url, { ok: true, date: ev.date, raw: ev.raw });
      }
    } catch (e) {
      fetched.set(url, { ok: false, error: e.message });
    }
  }
  const findings = verdict(rows, fetched);
  const fetchedOk = distinct.filter((u) => fetched.get(u)?.ok).length;
  return report(findings, `${files.length} rendered page(s), ${rows.length} calendar-event link(s), ${distinct.length} distinct destination(s), ${fetchedOk} fetched @${new Date().toISOString()}`);
};

/** Fixture plantings — offline, pure `verdict` calls. Each planting names the defect the gate
 *  exists to catch and requires the named finding; two clean controls prove the gate is not
 *  merely always red. */
const selftest = () => {
  const cases = [];
  const ok = (name, cond) => cases.push({ name, pass: !!cond });

  const F = (route, url, renderedDate, fetchResult) => ({
    rows: [{ route, url, renderedDate, dateSource: renderedDate ? 'anchor' : 'none' }],
    fetched: new Map([[url, fetchResult]]),
  });

  // 1. the ghost: the page renders Dec 19, the destination's record is Dec 9 (the article's P0-1).
  {
    const { rows, fetched } = F('/dates', 'https://mobilizon.labradorius.com/events/e69a8833-planting', '2026-12-19', { ok: true, date: '2026-12-09', raw: '2026-12-09T13:13:00Z' });
    const f = verdict(rows, fetched);
    ok('stale-event-page planted and named', f.length === 1 && f[0].kind === 'stale-event-page' && f[0].mismatch.includes('2026-12-19') && f[0].mismatch.includes('2026-12-09') && f[0].url.includes('e69a8833-planting'));
  }
  // 2. a past event whose destination still holds its date is clean — the gate judges the date, not the pastness.
  {
    const { rows, fetched } = F('/past', 'https://mobilizon.labradorius.com/events/ad58ce62-control', '2026-12-05', { ok: true, date: '2026-12-05', raw: '2026-12-05T18:00:00Z' });
    const f = verdict(rows, fetched);
    ok('past event with matching date is clean control', f.length === 0);
  }
  // 3. an RSVP path with no date context cannot be judged — named.
  {
    const { rows, fetched } = F('/', 'https://mobilizon.labradorius.com/events/99999999-planting', null, { ok: true, date: '2026-12-19', raw: 'x' });
    const f = verdict(rows, fetched);
    ok('no-rendered-date planted and named', f.length === 1 && f[0].kind === 'no-rendered-date');
  }
  // 4. an unreachable destination is SKIPPED, never mocked green — named, and the run carries no verdict.
  {
    const { rows, fetched } = F('/', 'https://mobilizon.labradorius.com/events/88888888-planting', '2026-12-19', { ok: false, error: 'network down' });
    const f = verdict(rows, fetched);
    ok('unverified planted, not green', f.length === 1 && f[0].kind === 'unverified');
  }
  // 5. an empty denominator measures nothing — named (the S192 class).
  {
    const f = verdict([], new Map());
    ok('no-event-links planted and named', f.length === 1 && f[0].kind === 'no-event-links');
  }
  // 6. clean control: the shipped shape — every link matches.
  {
    const rows = [
      { route: '/', url: 'https://mobilizon.labradorius.com/events/c4003119-control', renderedDate: '2026-12-19', dateSource: 'card-handle' },
      { route: '/dates', url: 'https://mobilizon.labradorius.com/events/c4003119-control', renderedDate: '2026-12-19', dateSource: 'anchor' },
    ];
    const fetched = new Map([['https://mobilizon.labradorius.com/events/c4003119-control', { ok: true, date: '2026-12-19', raw: '2026-12-19T18:00:00Z' }]]);
    const f = verdict(rows, fetched);
    ok('matching links are clean control', f.length === 0);
  }

  const wrong = cases.filter((c) => !c.pass);
  for (const c of cases) console.log(`${c.pass ? 'ok  ' : 'FAIL'} ${c.name}`);
  console.log(`check:link-integrity:selftest — ${cases.length} cases, ${wrong.length} wrong`);
  return wrong.length === 0 ? 0 : 1;
};

const main = async () => {
  if (process.argv.includes('--selftest')) return selftest();
  return liveRun();
};

main().then((code) => process.exit(code));