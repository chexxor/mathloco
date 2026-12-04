#!/usr/bin/env node
/**
 * calendar-state-demo.mjs — render every state the calendar rules can put a page in, and show what each one
 * paints. This is the artifact behind the operator's merge condition (2026-12-02: "calendar-related content
 * on the website [should] gracefully degrade. You need to demo that to me before we can merge").
 *
 *   npm run demo:calendar-states                       # all 17 states, screenshots included
 *   node scripts/calendar-state-demo.mjs --no-shots    # the facts only, no firefox (fast)
 *   node scripts/calendar-state-demo.mjs --only=all-past,no-rows,bad-date
 *   node scripts/calendar-state-demo.mjs --widths 1240,390
 *
 * WHY THIS IS A PROBE AND NOT A GATE (AGENTS.md: a script outside `verify` carries its reason). A gate must be
 * cheap and non-mutating. This one plants a snapshot overlay in gitignored `src/content.local/`, rebuilds the
 * site once per data state, and opens a browser per route per width — ten builds and ~100 firefox spawns. That
 * is a demo instrument, like `review:render` (D157), which is outside `verify` for the identical reason: it
 * mutates the tree to reach a state the shipped data does not currently hold. The cheap, non-mutating half of
 * the same question - "does every calendar surface ANSWER at every clock the rules can produce?" - is the gate
 * `check:calendar-degradation`, which IS in `verify` and has its own selftest (D282).
 *
 * Two kinds of state, and the distinction matters:
 *   CLOCK states need no rebuild. `/` and `/dates` declare `prerender = false` (ADR-0012, D512), so a frozen
 *     clock (`render-snapshot.mjs --today`) changes what they paint. `/past`, `/chat`, `/join`, `/404` are
 *     prerendered: their window is fixed at build time, and a visitor's clock cannot move it. Auditing a
 *     prerendered page against a clock it was never rendered at invents failures - so each state reports the
 *     clock that actually reached it.
 *   DATA states need a rebuild, because the snapshot is imported at build time (`src/lib/events.mjs`). These
 *     are the states the publisher could hand us: zero rows, only cancellations, a row with no venue, a row
 *     with no hour, a row whose date is not a date, more rows than the page can print.
 *
 * Output, all of it durable:
 *   design/calendar-degradation/report.json  the machine record - every state, every surface, every box
 *   design/calendar-degradation/states.html  the demo itself, viewable in a browser: each state's real painted
 *     fragment, styled by the shipped stylesheet inlined into the file, beside the numbers the browser reported
 *   .design/calendar-degradation-shots/*.png firefox's own screenshot of each state at 1240 and 390 (scratch;
 *     regenerable with one command)
 *
 * Cost: one build up front, one rebuild per data state, one restore build, and one Firefox load per route per
 * width. The run prints its own totals - states, builds, browser loads, wall seconds - so the figure a doc
 * quotes is the figure this instrument prints, not a number written before the run (**AGENTS.md**: a measured
 * number names the probe that produced it).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { scheduleWindow, pastWindow, todayInZone, addDays, dateOf, HORIZON_WEEKS, MAX_ROWS } from '../src/lib/event-window.mjs';
import { publishableRows } from '../src/lib/event-groups.mjs';

const argv = process.argv.slice(2);
const argOne = (flag, dflt) => {
  // Both `--only a,b` and `--only=a,b` are accepted: a one-token flag is what a shell user types.
  const eq = argv.find((a) => a.startsWith(`${flag}=`));
  if (eq) return eq.slice(flag.length + 1);
  const i = argv.indexOf(flag);
  return i < 0 ? dflt : argv[i + 1];
};
const NO_SHOTS = argv.includes('--no-shots');
const ONLY = argOne('--only', null)?.split(',').map((s) => s.trim()).filter(Boolean);
const WIDTHS = (argOne('--widths', '1240,390')).split(',').map(Number);
const OUT_DIR = resolve('design/calendar-degradation');
const SHOT_DIR = resolve('.design/calendar-degradation-shots');

// Provenance, captured BEFORE the first build. `head` is the commit that existed when the run started, which is
// not the tree the run built if the changes were still uncommitted (D155's class: a generated record describing
// a tree its own `head` field does not name), and `dirtyPaths` is the count of uncommitted paths at that same
// moment, so a reader can tell "measured at this commit" from "measured on this tree, committed later". Taking
// the snapshot at the end would name the tree after the run's own planting and restore, not the tree it started
// from.
const gitOut = (args) => spawnSync('git', args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' }).stdout.trim();
const PROVENANCE = {
  branch: gitOut(['rev-parse', '--abbrev-ref', 'HEAD']),
  head: gitOut(['rev-parse', '--short', 'HEAD']),
  headFull: gitOut(['rev-parse', 'HEAD']),
  dirtyPaths: gitOut(['status', '--short', '--', '.']).split('\n').filter(Boolean).length,
};
const OVERLAY_DIR = resolve('src/content.local');
// Created before the first firefox runs, not at the end: @measured 2026-12-02, the first two runs of this probe
// wrote 0 screenshots because `design/grill/dist-measure.mjs` copies its shot into a directory that did not
// exist yet, and that error swallowed the whole browser report - the fold numbers went with it.
if (!NO_SHOTS) mkdirSync(SHOT_DIR, { recursive: true });
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const NODE = process.execPath;

const run = (cmd, args, timeout = 180000) => spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout });
const DEMO_START = Date.now();
let buildCount = 0;
let loadCount = 0;

/** The tracked snapshot, as the build sees it. */
const tracked = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8'));
const REAL = todayInZone(tracked.calendar.timezone);
const openRows = (rows, today) => scheduleWindow(rows, today).shown;

/* ------------------------------------------------------------------ the states ------------------------------------------------- */
/** A synthetic row, built from a real one so every field the page reads is shaped like the publisher's. */
const row = (base, patch) => ({ ...base, ...patch, uid: patch.uid ?? base.uid, end: patch.end === undefined && patch.start ? `${String(patch.start).slice(0, 10)}T19:00` : patch.end, slug: patch.slug ?? `${String(patch.start ?? '').slice(0, 10) || 'no-date'}-${String(base.slug ?? 'row').split('-').pop()}` });
const byDate = (rows) => [...rows].sort((a, b) => dateOf(a).localeCompare(dateOf(b)));
const baseRow = () => openRows(tracked.events, REAL)[0] ?? tracked.events[0];
const future = (days) => addDays(REAL, days);

const STATES = [
  // --- clock states: one artifact, six clocks, the SAME six the gate sweeps (named the same way), so a
  //     reader can put a demo row and a gate line side by side. @measured 2026-12-02: the first demo run used
  //     its own five names, so the demo and the gate each described a clock the other did not have. ----
  { name: 'real', kind: 'clock', clock: REAL, why: 'the clock the Worker actually has: dates inside the window' },
  { name: 'meeting-day', kind: 'clock', clock: dateOf(openRows(tracked.events, REAL)[0] ?? { date: REAL }), why: 'the day a meeting is happening - "tonight" is the answer' },
  { name: 'last-open', kind: 'clock', clock: dateOf(scheduleWindow(tracked.events, REAL).shown.at(-1) ?? { date: REAL }), why: 'the last held date still inside the window - the list has shrunk to one row' },
  { name: 'day-after', kind: 'clock', clock: addDays(dateOf(byDate(tracked.events).at(-1) ?? { date: REAL}), 1), why: "every date the snapshot holds is behind the visitor's clock" },
  { name: 'beyond-window', kind: 'clock', clock: addDays(dateOf(byDate(tracked.events)[0] ?? { date: REAL}), -(HORIZON_WEEKS * 7 + 1)), why: 'every held date is more than 8 weeks ahead of the clock' },
  { name: 'young', kind: 'clock', clock: dateOf(byDate(tracked.events)[0] ?? { date: REAL }), why: 'no held date has finished yet, so /past has nothing to list' },

  // --- data states: one rebuild each -------------------------------------------------------
  { name: 'no-rows', kind: 'data', clock: REAL, why: 'the publisher wrote a snapshot with zero events', patch: { events: [] } },
  { name: 'cancelled-only', kind: 'data', clock: REAL, why: 'every row in the snapshot was announced cancelled', patch: { events: tracked.events.map((e) => ({ ...e, status: 'CANCELLED', sequence: (e.sequence ?? 0) + 1 })) } },
  { name: 'one-row', kind: 'data', clock: REAL, why: 'exactly one date, no stack to show', patch: { events: [row(baseRow(), { start: `${future(3)}T18:00`, end: `${future(3)}T19:00`, status: 'CONFIRMED', sequence: 5 })] } },
  { name: 'over-cap', kind: 'data', clock: REAL, why: `more open dates than MAX_ROWS (${MAX_ROWS}) can print, all inside the horizon`, patch: { events: Array.from({ length: 10 }, (_, i) => row(baseRow(), { uid: `over-cap-${i}`, slug: `over-cap-${i}`, start: `${future(2 + i * 3)}T18:00`, end: `${future(2 + i * 3)}T19:00`, status: 'CONFIRMED', sequence: 10 + i })) } },
  { name: 'far-out', kind: 'data', clock: REAL, why: 'every date is beyond the 8-week horizon - the window is empty while the calendar is not', patch: { events: Array.from({ length: 3 }, (_, i) => row(baseRow(), { uid: `far-out-${i}`, slug: `far-out-${i}`, start: `${future(HORIZON_WEEKS * 7 + 14 + i * 14)}T18:00`, end: `${future(HORIZON_WEEKS * 7 + 14 + i * 14)}T19:00`, status: 'CONFIRMED', sequence: 20 + i })) } },
  { name: 'no-venue', kind: 'data', clock: REAL, why: 'a live row the organizer posted without a place', patch: { events: [row(baseRow(), { start: `${future(4)}T18:00`, venue: null, geo: null, status: 'CONFIRMED', sequence: 6 })] } },
  { name: 'no-time', kind: 'data', clock: REAL, why: 'a live row whose hour the organizer has not settled', patch: { events: [row(baseRow(), { start: `${future(4)}`, end: null, timeConfirmed: false, status: 'CONFIRMED', sequence: 7 })] } },
  { name: 'no-date', kind: 'data', clock: REAL, why: 'a live row with no start at all', patch: { events: [row(baseRow(), { start: null, end: null, timeConfirmed: false, status: 'CONFIRMED', sequence: 8 })] } },
  { name: 'bad-date', kind: 'data', clock: REAL, why: 'a row whose date is shaped like a date but is not one (2026-13-45)', patch: { events: [row(baseRow(), { start: '2026-13-45T18:00', end: '2026-13-45T19:00', timeConfirmed: true, status: 'CONFIRMED', sequence: 9 })] } },
  { name: 'no-url', kind: 'data', clock: REAL, why: 'a live row with no destination page on the club calendar', patch: { events: [row(baseRow(), { start: `${future(5)}T18:00`, url: null, status: 'CONFIRMED', sequence: 11 })] } },
  { name: 'stale-read', kind: 'data', clock: REAL, why: 'the snapshot was last read 60 days ago', patch: { source: { ...tracked.source, fetchedAt: `${addDays(REAL, -60)}T00:00:00Z` } } },
];

/* ------------------------------------------------------------------ reading a page ------------------------------------------------- */
/** Every fact the demo prints about one rendered page, without a browser. */
const surfaceFacts = (html) => {
  const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const dates = [...html.matchAll(/<[^>]*\bdata-date="([^"]*)"[^>]*>/g)].map((m) => m[1]);
  const notices = [...html.matchAll(/<div role="status"[\s\S]*?<\/div>/g)].map((m) => ({
    status: clean((m[0].match(/<p class="[^"]*text-label[^"]*"[^>]*>([\s\S]*?)<\/p>/) ?? [])[1] ?? ''),
    title: clean((m[0].match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/) ?? [])[1] ?? ''),
    body: [...m[0].matchAll(/<p class="[^"]*text-body[^"]*"[^>]*>([\s\S]*?)<\/p>/g)].map((b) => clean(b[1])).filter((t) => t.split(/\s+/).length >= 3),
  }));
  // MS69 (S156, D550): the state is carried by the blocks, not by a sentence about the calendar being empty,
  // so the demo records them. `check:calendar-degradation` fails an empty surface with fewer than two.
  const answerBlocks = [...html.matchAll(/data-answer-block="([^"]*)"/g)].map((m) => m[1]);
  const emptiness = /nothing scheduled|nothing listed|nothing is listed|nothing on the calendar|no date is on the calendar|no date has finished|no finished date|the calendar is empty|no upcoming date|no dates are scheduled/i.exec(clean(html).slice(0, 4000));
  return {
    dates,
    rows: (html.match(/data-surface="row"/g) ?? []).length,
    pastRows: (html.match(/data-surface="past-row"/g) ?? []).length,
    notices,
    answerBlocks,
    emptiness: emptiness ? emptiness[0] : null,
    navChip: (html.match(/data-nav-date="([^"]*)"/) ?? [])[1] ?? null,
    bytes: html.length,
  };
};

/** The painted calendar region, for the demo page: the page's own <main>, scripts stripped (an island's
 *  client chunk is not what a state looks like; its server-rendered branch is).
 *
 *  The ids are namespaced per specimen. Seventeen states share one document, so the shipped page's own ids
 *  arrive seventeen times: `id="main"` 51 times, `id="when-we-meet"` and `id="how-it-works"` 17 times each
 *  @measured 2026-12-03 by `grep -o 'id="[^"]*" design/calendar-degradation/states.html | sort | uniq -c`.
 *  Nothing visible breaks - the demo has no in-page links - but a page whose ids collide is a page a reader
 *  cannot navigate by anchor, and the copy-contract and section-scope records name surfaces by those ids, so
 *  a fragment that keeps them verbatim is the only place a collision is ever seen. Rewriting the anchor hrefs
 *  with the same slug keeps the fragment self-consistent. */
const fragment = (html, tag) => {
  const at = html.indexOf('<main id="main"');
  if (at < 0) return html;
  const end = html.indexOf('</main>', at);
  let f = html.slice(at, end + 7);
  f = f.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<astro-island[\s\S]*?<\/astro-island>/g, '');
  const slug = String(tag).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return f
    .replace(/\bid="([^"]+)"/g, (_m, id) => `id="${slug}-${id}"`)
    .replace(/\bhref="#([^"]+)"/g, (_m, id) => `href="#${slug}-${id}"`);
};

/* ------------------------------------------------------------------ the run ------------------------------------------------------- */
const results = [];
let builtNormal = true;

const build = () => {
  buildCount++;
  const r = run(NPM, ['run', 'build'], 240000);
  if (r.status !== 0) console.error(`BUILD FAILED: ${(r.stderr || r.stdout).split('\n').slice(-6).join('\n')}`);
  return r.status === 0;
};

const render = (clock) => run(NODE, ['scripts/render-snapshot.mjs', '--today', clock, '--out', '.design/rendered', '--quiet'], 120000);

const measure = (route, width, height, shot) => {
  const args = ['design/grill/dist-measure.mjs', 'dist/client', route, 'design/calendar-degradation/measure.mjs', String(width), String(height)];
  if (shot) args.push(shot);
  const r = run(NODE, args, 150000);
  // Parse the WHOLE stdout, not its last line: page-measure prints the report with JSON.stringify(..., null, 1),
  // so its last line is a bare `}`. @measured 2026-12-02: reading only the last line made all 78 cells of the
  // first two runs report "no report" while firefox had in fact answered - the fold numbers the demo exists to
  // produce were thrown away by the parser, not by the browser.
  try { return JSON.parse((r.stdout || '').trim()); } catch { return { error: `no report (${(r.stderr || '').split('\n').slice(-3).join(' ')})` }; }
};

const snapManifest = () => { try { return JSON.parse(readFileSync(resolve('.design/rendered/manifest.json'), 'utf8')); } catch { return null; } };

if (!argv.includes('--no-build')) {
  // The clock states read the artifact as it is. If the tree changed after the last build - a gate wired into
  // gate-run.mjs, one line in package.json - `render-snapshot.mjs`'s dist-fresh guard refuses to render against
  // it and the state records an error instead of a page (@measured 2026-12-02: three of the six clock states in
  // the first guarded run came back `render failed: dist/ is OLDER than the tree asking about it`). Build once
  // up front so every state is measured against the artifact this tree actually makes.
  if (!build()) { console.error('demo:calendar-states: the initial build failed; nothing to measure'); process.exit(1); }
  builtNormal = false;
}

for (const st of (ONLY ? STATES.filter((s) => ONLY.includes(s.name)) : STATES)) {
  const t0 = Date.now();
  if (st.kind === 'data') {
    // One overlay per state, and the directory is cleared first: the merge is by FILENAME order, so a
    // leftover overlay from the previous state (e.g. `events-no-rows.json`, which sorts after
    // `events-bad-date.json`) would silently win and the demo would report a state it never built.
    // @measured 2026-12-02: the first run of this probe reported `bad-date` as an empty calendar for exactly
    // this reason.
    mkdirSync(OVERLAY_DIR, { recursive: true });
    for (const f of readdirSync(OVERLAY_DIR).filter((n) => /^events-.*\.json$/.test(n))) rmSync(join(OVERLAY_DIR, f));
    writeFileSync(join(OVERLAY_DIR, `events-${st.name}.json`), JSON.stringify(st.patch, null, 1) + '\n');
    if (!build()) { results.push({ ...st, error: 'build failed' }); continue; }
    builtNormal = false;
  }
  const rr = render(st.clock);
  if (rr.status !== 0) { results.push({ ...st, error: `render failed: ${(rr.stderr || rr.stdout).split('\n').slice(-3).join(' ')}` }); continue; }
  const snap = snapManifest();
  const usedRows = existsSync(join(OVERLAY_DIR, `events-${st.name}.json`))
    ? ({ ...tracked, ...st.patch }).events ?? []
    : tracked.events;

  const entry = { ...st, clockUsed: snap.today, surfaces: {}, feed: null, shots: [], ms: 0 };
  const icsPath = resolve('dist/client/events.ics');
  if (existsSync(icsPath)) {
    const ics = readFileSync(icsPath, 'utf8');
    entry.feed = { vevents: (ics.match(/BEGIN:VEVENT/g) ?? []).length, cancelled: (ics.match(/STATUS:CANCELLED/g) ?? []).length };
  }
  entry.window = scheduleWindow(usedRows, st.clock);
  entry.past = pastWindow(publishableRows(usedRows).rows, st.clock);

  for (const route of ['/', '/dates', '/past']) {
    const prerendered = route !== '/' && route !== '/dates';
    const htmlFile = route === '/' ? resolve('.design/rendered/index.html') : resolve(`.design/rendered/${route.replace(/^\//, '')}.html`);
    if (!existsSync(htmlFile)) { entry.surfaces[route] = { error: 'no rendered page' }; continue; }
    const html = readFileSync(htmlFile, 'utf8');
    const facts = surfaceFacts(html);
    const browser = {};
    for (const w of NO_SHOTS ? [WIDTHS[0]] : WIDTHS) {
      const h = w === 390 ? 844 : 1400;
      const shot = NO_SHOTS ? null : join(SHOT_DIR, `${st.name}__${route === '/' ? 'home' : route.replace(/^\//, '')}__${w}.png`);
      const m = measure(route, w, h, shot);
      loadCount++;
      browser[w] = m;
      if (shot && existsSync(shot)) entry.shots.push(`${shot.replace(resolve('.design/'), '.design/')}`);
    }
    entry.surfaces[route] = {
      ...facts, prerendered, browser,
      // The tag is the specimen's own address: state + route. Seventeen states share one document, so an
      // un-namespaced id collides (id="main" appeared 51 times @measured 2026-12-03 by
      // `grep -o 'id="[^"]*" design/calendar-degradation/states.html | sort | uniq -c`).
      fragment: fragment(html, `${st.name}__${route === '/' ? 'home' : route.replace(/^\//, '')}`),
    };
  }
  entry.ms = Date.now() - t0;
  results.push(entry);
  console.log(`  ${st.name.padEnd(16)} ${st.kind.padEnd(5)} clock ${st.clock}  ${entry.ms} ms  ${Object.entries(entry.surfaces).map(([r, s]) => `${r}:${s.rows ?? 0}r/${s.notices?.length ?? 0}n/${s.answerBlocks?.length ?? 0}b`).join(' ')}  feed ${entry.feed?.vevents ?? 0}${Object.values(entry.surfaces).some((s) => s.emptiness) ? '  EMPTINESS PHRASING' : ''}`);
}

// Put the artifact back: remove every overlay this run planted and rebuild the shipped page.
if (!builtNormal) {
  for (const st of STATES) { const f = join(OVERLAY_DIR, `events-${st.name}.json`); if (existsSync(f)) rmSync(f); }
  if (!build()) console.error('restore build failed - the dist on disk is a review artifact');
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'report.json'), JSON.stringify({
  instrument: 'scripts/calendar-state-demo.mjs',
  generatedAt: new Date().toISOString(),
  ...PROVENANCE,
  widths: WIDTHS, shots: NO_SHOTS ? 'none (--no-shots)' : `${WIDTHS.join(', ')} px`,
  states: results.map(stateRecord),
}, null, 1) + '\n');

/** The report's per-state shape: what the rules say, what the page painted, what the browser measured. */
function stateRecord(r) {
  const surfaces = {};
  for (const [route, s] of Object.entries(r.surfaces ?? {})) {
    if (s.error) { surfaces[route] = { error: s.error }; continue; }
    const browser = {};
    for (const [w, b] of Object.entries(s.browser ?? {})) {
      browser[w] = {
        doc: b.doc, fold: b.fold,
        noticesAboveFold: (b.notices ?? []).filter((n) => n.aboveFold).length,
        noticeBoxes: (b.notices ?? []).map((n) => n.box),
        answerBlocks: (b.answerBlocks ?? []).map((n) => ({ block: n.block, bottom: n.box.bottom, top: n.box.top, aboveFold: n.aboveFold, words: n.words })),
        faces: (b.faces ?? []).map((f) => f.status).join(','),
        probeErrors: (b.errors ?? []).slice(0, 3),
        error: b.error ?? null,
      };
    }
    surfaces[route] = { rows: s.rows, pastRows: s.pastRows, dates: s.dates, notices: s.notices, answerBlocks: s.answerBlocks, emptiness: s.emptiness, navChip: s.navChip, browser };
  }
  return {
    name: r.name, kind: r.kind, why: r.why, clock: r.clock, error: r.error ?? null, ms: r.ms, feed: r.feed,
    window: { total: r.window?.total, shown: r.window?.shown?.length, hiddenHorizon: r.window?.hiddenHorizon, hiddenCap: r.window?.hiddenCap },
    past: { total: r.past?.total, shown: r.past?.shown?.length },
    surfaces,
  };
}

/* ---------------------------------------------------------- the demo page ------------------ */
const css = (() => {
  const dir = resolve('dist/client/_astro');
  if (!existsSync(dir)) return '';
  // Every shipped stylesheet, not just the first: Tailwind v4 splits the sheet (audit-tokens.mjs notes the
  // theme block appears in more than one file), and a demo styled by half of it would show half the state.
  return readdirSync(dir)
    .filter((f) => f.endsWith('.css') && !f.endsWith('.rel.css'))
    .map((f) => readFileSync(join(dir, f), 'utf8').replace(/url\((['"]?)\/_astro\//g, 'url($1../../dist/client/_astro/'))
    .join('\n');
})();

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rowsFor = (r) => Object.entries(r.surfaces ?? {}).map(([route, s]) => {
  if (s.error) return `<div class="specimen"><p class="meta">no page for ${esc(route)}: ${esc(s.error)}</p></div>`;
  return `<div class="specimen"><div class="spec-head"><span class="tag">${esc(route)}</span><span class="meta">${s.rows} date card(s) · ${s.pastRows} past row(s) · ${s.notices.length} notice(s) · ${(s.answerBlocks ?? []).length} answer block(s) (${(s.answerBlocks ?? []).join(', ') || 'none'}) · nav chip ${s.navChip ?? 'none'} · ${s.bytes} b${s.prerendered ? " · prerendered: this page's window is fixed at the build, not at the visitor's clock" : ''}</span></div>${s.fragment}</div>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>How the calendar degrades - every state, painted</title>
<style>
${css}
/* specimen chrome only: the frame, the tags, the notes. Nothing here touches a class the site ships. */
body { margin: 0; background: var(--color-paper); color: var(--color-ink); font-family: "Public Sans Variable", system-ui, sans-serif; }
.spec { max-width: 72rem; margin: 0 auto; padding: 1.5rem 1rem 4rem; }
h1.spec-h { font-family: "PT Serif", Georgia, serif; font-size: 1.7rem; font-weight: 700; margin: 0 0 .4rem; }
.state { margin-top: 2.2rem; border-top: 1px solid var(--color-rule); padding-top: 1.1rem; }
.state h2 { font-family: "PT Serif", Georgia, serif; font-size: 1.1rem; margin: 0 0 .3rem; }
.meta { font-size: .78rem; color: var(--color-ink-3); }
.tag { font-size: .7rem; font-weight: 600; letter-spacing: .04em; color: var(--color-ink-3); border: 1px solid var(--color-rule); border-radius: 3px; padding: .12rem .4rem; }
.specimen { border: 1px solid var(--color-rule); border-radius: var(--radius-control, 6px); padding: 1rem; margin-top: .8rem; overflow: hidden; }
.spec-head { display: flex; gap: .6rem; align-items: center; margin-bottom: .7rem; flex-wrap: wrap; }
.verdicts { margin-top: .7rem; font-size: .85rem; color: var(--color-ink-2); }
.verdicts li { margin-bottom: .3rem; }
table.figs { border-collapse: collapse; font-size: .78rem; width: 100%; margin-top: .8rem; }
table.figs th, table.figs td { border: 1px solid var(--color-rule); padding: .3rem .45rem; text-align: left; vertical-align: top; }
table.figs .n { text-align: right; font-variant-numeric: tabular-nums; }
</style>
</head>
<body>
<div class="spec">
  <h1 class="spec-h">How the calendar degrades - every state, painted</h1>
  <p class="meta">Generated ${new Date().toISOString()} from HEAD <code>${PROVENANCE.head}</code> (${PROVENANCE.headFull})${PROVENANCE.dirtyPaths ? ` with <b>${PROVENANCE.dirtyPaths}</b> tracked path(s) still uncommitted when the run started` : ''} by <code>npm run demo:calendar-states</code>. Each block below is the <b>actual painted markup</b> of the shipped page in that state, styled by the shipped stylesheet inlined into this file (if the fonts do not load, the boxes are the same, the faces are fallbacks). Screenshots of the same states at ${WIDTHS.join(' and ')} px are in <code>.design/calendar-degradation-shots/</code>; the machine record is <code>design/calendar-degradation/report.json</code>.</p>
  <p class="meta">Clock states need no rebuild: <code>/</code> and <code>/dates</code> compute their window at request time (ADR-0012). Data states are produced by a snapshot overlay in gitignored <code>src/content.local/</code>, exactly the mechanism <code>review:render</code> uses, and the overlay is removed and the site rebuilt before this file is written.</p>
  ${results.map((r) => `
  <section class="state">
    <h2>${esc(r.name)} <span class="tag">${esc(r.kind)} state</span></h2>
    <p class="meta">${esc(r.why)} — rendered at the clock <code>${esc(r.clock ?? '')}</code>${r.error ? ` — <b>${esc(r.error)}</b>` : ''}</p>
    ${rowsFor(r)}
    <table class="figs">
      <tr><th>surface</th><th class="n">dates painted</th><th class="n">notice parts</th><th class="n">answer blocks</th><th class="n">document height</th><th class="n">notice above the fold</th><th class="n">state ends at @390</th></tr>
      ${Object.entries(r.surfaces ?? {}).map(([route, s]) => {
        if (s.error) return `<tr><td>${esc(route)}</td><td class="n">-</td><td class="n">-</td><td class="n">-</td><td class="n">-</td><td class="n">-</td><td class="n">-</td></tr>`;
        const b = s.browser[WIDTHS[0]] ?? {};
        const phone = s.browser[390] ?? {};
        return `<tr><td>${esc(route)}</td><td class="n">${s.dates.length}</td><td class="n">${(s.notices[0] ? `${s.notices[0].status ? 'status' : ''} ${s.notices[0].title ? 'title' : ''} ${s.notices[0].body.length ? `${s.notices[0].body.length} body` : ''}`.trim() || 'none' : 'none')}</td><td class="n">${(s.answerBlocks ?? []).length} (${(s.answerBlocks ?? []).join(', ') || 'none'})</td><td class="n">${b.doc?.height ?? '-'}</td><td class="n">${b.noticesAboveFold ?? '-'}</td><td class="n">${phone.fold?.lastStateBottom ?? phone.fold?.lastCalendarBottom ?? '-'}</td></tr>`;
      }).join('\n')}
    </table>
  </section>`).join('\n')}
</div>
</body>
</html>
`;
writeFileSync(join(OUT_DIR, 'states.html'), html);
const stateMs = results.reduce((a, r) => a + (r.ms || 0), 0);
console.log(`demo:calendar-states - ${results.length} states (${results.filter((r) => r.kind === 'clock').length} clock, ${results.filter((r) => r.kind === 'data').length} data) -> ${OUT_DIR.replace(process.cwd() + '/', '')}/states.html and report.json; shots ${NO_SHOTS ? 'skipped' : `in ${SHOT_DIR.replace(process.cwd() + '/', '')}/`}`);
console.log(`  cost: ${buildCount} builds, ${loadCount} Firefox loads, ${(stateMs / 1000).toFixed(1)}s of state time, ${((Date.now() - DEMO_START) / 1000).toFixed(1)}s wall (Linux native, Node ${process.version})`);
