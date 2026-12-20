#!/usr/bin/env node
/**
 * check:jsonld-event — the page's published `Event` and the page's own handles must agree.
 *
 *   npm run check:jsonld-event            # every served route, read off the artifact + render snapshot
 *   npm run check:jsonld-event:selftest  # plantings through the same verdict, plus clean controls
 *
 * Why this gate exists (the service audit's P1-2c, 2026-12-17, MS87-c): "Add JSON-LD Event for the next
 * meeting. Gate: parse it, assert `startDate` equals the date rendered on the page (±0 minutes), assert
 * `location.name` equals the venue rendered. Same build, two sources, must agree." The two sources are the
 * `<script type="application/ld+json">` block `src/components/EventJsonLd.astro` emits and the page's own
 * handles (`data-date`, `data-start`, `data-venue-name`/`data-venue-key`, `data-venue-address`) — both off the
 * same `meeting` read, and compared here on the built bytes so a drift between the two emitters is a finding
 * rather than a rich-result that quietly names last week's meeting.
 *
 * THE INSTANTS ARE THE PAGE'S OWN (D173): the verdict compares the published block to the page's handles, and
 * the feed-to-page leg of the same agreement already has a home — `check:feed-truth` W7(d) holds the rendered
 * dates equal to the feed's DTSTART set, so block == handle == feed needs no second arithmetic here (one home
 * per rule). This gate is offline like `verify`: no clock, no network, no snapshot import — `src/lib/events.mjs`
 * reads through vite's `import.meta.glob` and is build-only by construction.
 *
 * THE CLOCK IS THE PAGE'S (D188): nothing here converts "now"; the agreement is build-internal (block vs
 * handles), so the gate is offline like `verify` and reads the same artifact + render snapshot every other
 * dist gate reads. A missing artifact is a finding, not a skip (D245's lesson).
 */
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pageFile, servedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const IS_MAIN = process.argv[1] ? resolve(process.argv[1]) === fileURLToPath(import.meta.url) : false;
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};
const DIST_DIR = resolve(argOne('--dist', 'dist/client'));

const LD_RE = /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g;
// The schema.org vocabulary identifier is a fixed name, not a configurable endpoint; the hardcoded-url
// rule's own convention (a SCREAMING_SNAKE_CASE named constant) is the sanctioned shape for it.
const SCHEMA_ORG_CONTEXT = 'https://schema.org';

/** The page's published Events, parsed; an unparseable block is `null` so the count rules see it. */
export const eventsOfHtml = (html) =>
  [...html.matchAll(LD_RE)].map((m) => {
    try {
      return JSON.parse(m[1].replace(/\\u003c/g, '<'));
    } catch {
      return null;
    }
  }).filter((x) => x !== null && x['@type'] === 'Event');

/** The handles the gate compares against, read off the built bytes (D173: a handle is the interface). */
export const handlesOfHtml = (html) => ({
  date: html.match(/data-date="([^"]+)"/)?.[1] ?? null,
  start: html.match(/data-start="([^"]+)"/)?.[1] ?? null,
  end: html.match(/data-end="([^"]+)"/)?.[1] ?? null,
  venue: html.match(/data-venue-name="([^"]+)"/)?.[1] ?? html.match(/data-venue-key="([^"]+)"/)?.[1] ?? null,
  address: html.match(/data-venue-address="([^"]+)"/)?.[1] ?? null,
});

/** The pure verdict: findings for one page's bytes. Empty is agreement. */
export const verdict = (html, route) => {
  const finds = [];
  const h = handlesOfHtml(html);
  const events = eventsOfHtml(html);
  // The page that owes the published Event is the page that paints the NEXT meeting: a date handle that is
  // not a past row (/past's rows are past, D374) and not a row whose hour the organizer left unset (D169 —
  // which the page itself declares, in the words "time not set"). Everything else owes none, and an Event
  // anywhere else is the finding. Keying the rule on the page's own declarations is what keeps a green run
  // from being green by construction: a dated page that publishes nothing is red, not silent.
  const pastRow = /data-surface="past-row"/.test(html);
  const unconfirmedHour = html.includes('time not set');
  const owesEvent = Boolean(h.date) && !pastRow && !unconfirmedHour;

  if (owesEvent && events.length !== 1)
    finds.push(`${route}: page paints data-date="${h.date}" for a confirmed next meeting but ships ${events.length} JSON-LD Event block(s); P1-2c asks for one whose startDate equals the rendered date`);
  if (!owesEvent && events.length > 0)
    finds.push(`${route}: page ships ${events.length} Event block(s) but owes none (no date, a past row, or an unset hour); the Event belongs to the page that paints the next meeting`);
  if (owesEvent && !h.start)
    finds.push(`${route}: page owes the Event but ships no data-start handle; the gate compares the published instant to the page's own, not to prose`);

  if (owesEvent && events.length === 1 && h.start) {
    const ev = events[0];
    if (ev.startDate !== h.start)
      finds.push(`${route}: JSON-LD startDate "${ev.startDate}" != page data-start "${h.start}" — same build, two sources, must agree (±0 min)`);
    if (String(ev.startDate ?? '').slice(0, 10) !== h.date)
      finds.push(`${route}: JSON-LD startDate "${ev.startDate}" lands on a different day than the page's data-date "${h.date}"`);
    if (h.end && ev.endDate !== h.end)
      finds.push(`${route}: JSON-LD endDate "${ev.endDate}" != page data-end "${h.end}"`);
    if (h.venue && ev.location?.name !== h.venue)
      finds.push(`${route}: JSON-LD location.name "${ev.location?.name}" != page venue handle "${h.venue}"`);
    if (h.address && ev.location?.address !== h.address)
      finds.push(`${route}: JSON-LD location.address "${ev.location?.address}" != page data-venue-address "${h.address}"`);
  }
  return finds;
};

const readPage = (route) => {
  const p = pageFile(route, DIST_DIR);
  if (!p || !existsSync(p)) return null;
  return readFileSync(p, 'utf8');
};

const run = () => {
  const routes = servedRoutes();
  const findings = [];
  for (const route of routes) {
    const html = readPage(route);
    if (html === null) {
      findings.push(`${route}: no page in ${DIST_DIR} or the render snapshot — run build + render:snapshot (a missing artifact is a finding, not a skip)`);
      continue;
    }
    const finds = verdict(html, route);
    const h = handlesOfHtml(html);
    console.log(`  ${route}: dated=${h.date ?? 'no'} published=${h.start ?? 'no'} events=${eventsOfHtml(html).length} findings=${finds.length}`);
    findings.push(...finds);
  }
  if (findings.length === 0) {
    console.log(`check:jsonld-event: PASS — every served route's published Event agrees with its page (0 findings over ${routes.length} routes)`);
    return 0;
  }
  console.log(`check:jsonld-event: ${findings.length} FINDING(S)`);
  for (const f of findings) console.log('FAIL  ' + f);
  return 1;
};

const selftestRun = () => {
  // The shipped artifact is zero-state after the last meeting, so its `/` paints no Event block for the
  // dated plantings to edit. Render a frozen dated snapshot (the day before the Dec 19 meeting) and plant
  // the dated cases against it; the zero/past controls stay on the shipped artifact.
  const frozenOut = resolve('.design/rendered-jsonld-selftest');
  const render = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', frozenOut, '--quiet'], { capture: true, text: true });
  if (render.status !== 0) {
    console.error(`check:jsonld-event:selftest: could not render the frozen dated snapshot (exit ${render.status}): ${render.stderr || render.stdout}`);
    return 1;
  }
  const readFrozen = (name) => readFileSync(join(frozenOut, name), 'utf8');
  const root = readFrozen('index.html');
  const dates = readFrozen('dates.html');
  const zero = readPage('/chat');
  const past = readPage('/past');
  if (zero === null || past === null) {
    console.log('check:jsonld-event:selftest — no artifact; run build + render:snapshot first');
    return 1;
  }
  const cases = [];
  const ok = (name, cond, detail) => cases.push({ name, pass: cond, detail });

  // Clean controls: the shipped artifact at every shape it ships today.
  ok('control: shipped / agrees', verdict(root, '/').length === 0, verdict(root, '/').join('; '));
  ok('control: shipped /dates agrees', verdict(dates, '/dates').length === 0, verdict(dates, '/dates').join('; '));
  ok('control: shipped /chat (zero date) publishes nothing', verdict(zero, '/chat').length === 0, verdict(zero, '/chat').join('; '));
  ok('control: shipped /past (past rows) publishes nothing', verdict(past, '/past').length === 0, verdict(past, '/past').join('; '));

  // Planting 1: the published instant drifts a day off the page's own date.
  const shifted = root.replace(/"startDate":"([^"]+)"/, (_full, iso) => `"startDate":"${String(iso).slice(0, 8)}${String(Number(String(iso).slice(8, 10)) + 1).padStart(2, '0')}${String(iso).slice(10)}`);
  const f1 = verdict(shifted, '/');
  ok('planting: startDate a day off the rendered date goes red', f1.some((f) => f.includes('startDate')), f1.join('; '));

  // Planting 2: the published venue name drifts off the page's handle.
  const drifted = root.replace(/"name":"(Angel Food Bakery)"/, '"name":"Some Other Room"');
  const f2 = verdict(drifted, '/');
  ok('planting: location.name off the venue handle goes red', f2.some((f) => f.includes('location.name')), f2.join('; '));

  // Planting 3: an Event on a page that paints no date (the zero clock wearing a meeting).
  const plantedZero = zero.replace('</main>', `<script type="application/ld+json">{"@context":"${SCHEMA_ORG_CONTEXT}","@type":"Event","name":"Ghost","startDate":"2026-12-19T12:00:00-06:00"}</script></main>`);
  const f3 = verdict(plantedZero, '/chat');
  ok('planting: an Event on a zero-date page goes red', f3.some((f) => f.includes('owes none')), f3.join('; '));

  // Planting 4: the dated page loses its Event block entirely.
  const missing = dates.replace(LD_RE, '');
  const f4 = verdict(missing, '/dates');
  ok('planting: a dated page with no Event goes red', f4.some((f) => f.includes('Event block(s)')), f4.join('; '));

  // Planting 5: the page's handle drifts off the published instant (the emitter-side disagreement).
  const handleDrift = root.replace(/data-start="([^"]+)"/, 'data-start="2020-01-01T00:00:00-06:00"');
  const f5 = verdict(handleDrift, '/');
  ok('planting: data-start handle off the published instant goes red', f5.some((f) => f.includes('data-start')), f5.join('; '));

  // Planting 6: an Event on the past-rows page — the meeting it would name is already over.
  const plantedPast = past.replace('</main>', `<script type="application/ld+json">{"@context":"${SCHEMA_ORG_CONTEXT}","@type":"Event","name":"Ghost","startDate":"2026-12-09T12:00:00-06:00"}</script></main>`);
  const f6 = verdict(plantedPast, '/past');
  ok('planting: an Event on the past-rows page goes red', f6.some((f) => f.includes('owes none')), f6.join('; '));

  let wrong = 0;
  for (const c of cases) {
    console.log(`  ${c.pass ? 'ok  ' : 'FAIL'} ${c.name}${c.pass ? '' : ` — ${c.detail}`}`);
    if (!c.pass) wrong += 1;
  }
  console.log(`check:jsonld-event:selftest — ${cases.length} cases, ${wrong} wrong`);
  return wrong ? 1 : 0;
};

if (IS_MAIN || selftest) {
  process.exit(selftest ? selftestRun() : run());
}