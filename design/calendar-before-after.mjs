#!/usr/bin/env node
/**
 * calendar-before-after.mjs - the guard, proven by taking it out.
 *
 *   node design/calendar-before-after.mjs
 *   node design/calendar-before-after.mjs --case=bad-date      # only the month-13 row
 *
 * Why this exists (the operator's merge condition of 2026-12-02, **S152** / **D545**): a guard is a claim
 * about code nobody can read as a defect, because when it works nothing happens. `check:calendar-degradation`
 * proves the *detector* can go red (**D282**), but it cannot show what the site did before the guard. So this
 * probe takes the guard out - literally, by writing the pre-guard version of the three calendar modules back
 * over the working tree - builds, renders, and reads what the artifact paints, then restores the guard,
 * rebuilds, and reads the same artifact again. Same overlay, same clock, two trees.
 *
 * WHY "HEAD" IS NOT THE BEFORE. The guard and this probe landed in the same commit, `09d3e72`, so on the day
 * it was written HEAD was the pre-guard tree @measured 2026-12-02. From the next session onward HEAD contains
 * the guard, and a probe that takes "before" from HEAD compares the guard with itself and prints two clean
 * columns for a defect it can no longer show - a probe that silently measures nothing while reporting numbers.
 * The base is therefore pinned to `09d3e72^` and printed in the record, and a reader can check it with
 * `git show 09d3e72^:src/lib/event-window.mjs | grep -c calendarDate` (0 @measured 2026-12-03).
 *
 * It mutates the tree, which is why it is a probe and not a gate (**D269**, the same reason `review:render`
 * sits outside `verify`): five builds - one per half of each case, plus the clean rebuild that leaves the tree
 * in a state the next gate run can read - and no browser. The run prints its own wall seconds and build count,
 * because a cost written in a header is a claim the header cannot prove.
 * It always restores: the three modules are saved byte-for-byte before the swap, and the run exits 1 if the
 * restore does not hash back to the saved bytes. `src/content.local/` is cleared and the tree is rebuilt clean
 * at the end, so a later `npm run verify` sees the artifact this tree actually makes.
 *
 * Output:
 *   design/calendar-degradation/before-after.json   the machine record, both halves of both cases
 *   stdout                                          the same numbers in reading order
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
// Read the clock helper before any file is swapped: both halves must be audited at the same clock, and the
// helper lives in one of the three modules this probe rewrites.
import { todayInZone } from '../src/lib/event-window.mjs';

const argv = process.argv.slice(2);
const only = (argv.find((a) => a.startsWith('--case=')) ?? '').split('=')[1] || null;

const GUARD_FILES = ['src/lib/event-window.mjs', 'src/lib/event-groups.mjs', 'src/lib/ics.mjs'];
const KEEP_DIR = resolve('.design/calendar-guard-keep');
const OUT = resolve('design/calendar-degradation/before-after.json');
const OVERLAY_DIR = resolve('src/content.local');
const RENDER_DIR = resolve('.design/rendered'); // the snapshot home the pre-existing calendar gates read
const NPM = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const NODE = process.execPath;

const run = (cmd, args, timeout = 240000) =>
  spawnSync(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8', timeout });

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 12);

/** A row shaped exactly like the publisher's, with one field made impossible. */
const tracked = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8'));
const template = () => tracked.events[0];
const badDateRow = (uid) => ({ ...template(), uid, slug: uid, start: '2026-13-45T18:00', end: '2026-13-45T19:00', status: 'CONFIRMED', sequence: 99 });
const noStartRow = (uid) => ({ ...template(), uid, slug: uid, start: null, end: null, timeConfirmed: false, status: 'CONFIRMED', sequence: 98 });

const CASES = [
  { name: 'bad-date', uid: 'before-after-bad-date', row: badDateRow('before-after-bad-date'), why: 'a row whose start has the shape of a date and no meaning (2026-13-45)' },
  { name: 'no-start', uid: 'before-after-no-start', row: noStartRow('before-after-no-start'), why: 'a live row with no start at all' },
];

/* --------------------------------------------------------- reading a rendered page ------------- */
const surfaceFacts = (html) => {
  const dates = [...html.matchAll(/<[^>]*\bdata-(?:nav-)?date="([^"]*)"[^>]*>/g)].map((m) => m[1]);
  const rowMatch = html.match(/<li[^>]*data-date="2026-13-45"[\s\S]*?<\/li>/) ?? html.match(/data-date="2026-13-45"[\s\S]{0,600}/) ?? [''];
  return {
    rows: (html.match(/data-surface="row"/g) ?? []).length,
    pastRows: (html.match(/data-surface="past-row"/g) ?? []).length,
    notices: (html.match(/<div role="status"[\s\S]*?<\/div>/g) ?? []).length,
    dates,
    navChip: (html.match(/data-nav-date="([^"]*)"/) ?? [])[1] ?? null,
    // The literal string the page carries, how many times, and the row it was printed on, in words.
    badLiteral: html.includes('2026-13-45'),
    badCount: (html.match(/2026-13-45/g) ?? []).length,
    badRowText: rowMatch[0].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300),
    bytes: html.length,
  };
};
const feedFacts = () => {
  const p = resolve('dist/client/events.ics');
  if (!existsSync(p)) return { exists: false };
  const ics = readFileSync(p, 'utf8');
  return {
    exists: true,
    vevents: (ics.match(/BEGIN:VEVENT/g) ?? []).length,
    badInstant: (ics.match(/DTSTART[^:]*:20261345T180000/g) ?? []).length,
    anyMonth13: (ics.match(/202613\d\d/g) ?? []).length,
    bytes: ics.length,
  };
};

/** The calendar gates that existed before this one, run against the artifact in front of them. */
const HEAD_GATES = ['check:ics', 'check:schedule-window', 'check:dated-surfaces', 'check:empty-window'];
const runHeadGates = () =>
  HEAD_GATES.map((name) => {
    const r = run(NPM, ['run', name], 120000);
    const out = (r.stdout || '').trim().split('\n');
    return {
      name,
      exit: r.status,
      line: out.length ? out[out.length - 1] : (r.stderr || '').trim().split('\n').pop(),
      // The findings themselves, so the record shows what each gate saw, not only that it saw something.
      findings: out.filter((l) => /FAIL|finding|note/i.test(l)).slice(0, 12),
    };
  });

const START = Date.now();
let buildCount = 0;
const build = () => {
  buildCount++;
  const r = run(NPM, ['run', 'build'], 240000);
  return { exit: r.status, tail: (r.stderr || r.stdout || '').trim().split('\n').slice(-4).join(' | ') };
};
const render = (clock) => {
  const r = run(NODE, ['scripts/render-snapshot.mjs', '--today', clock, '--out', RENDER_DIR, '--quiet'], 120000);
  return { exit: r.status, err: r.status ? (r.stderr || '').trim().split('\n').slice(-3).join(' | ') : null };
};
const PAGE_FILE = { '/': 'index.html', '/dates': 'dates.html', '/past': 'past.html' };
const page = (route) => {
  const p = join(RENDER_DIR, PAGE_FILE[route]);
  return existsSync(p) ? surfaceFacts(readFileSync(p, 'utf8')) : { error: 'not rendered' };
};

/* --------------------------------------------------------- the tree swap ----------------------- */
if (!existsSync(KEEP_DIR)) mkdirSync(KEEP_DIR, { recursive: true });
const BASE_REF = process.env.BB_BASE_REF || '09d3e72^'; // the tip before the guard landed; see the header
const saved = GUARD_FILES.map((f) => ({ path: f, text: readFileSync(resolve(f), 'utf8'), head: run('git', ['show', `${BASE_REF}:${f}`], 30000) }));
for (const f of saved) {
  if (f.head.status !== 0) { console.error(`cannot read ${BASE_REF}:${f.path} - ${f.head.stderr}`); process.exit(1); }
  writeFileSync(join(KEEP_DIR, f.path.split('/').pop()), f.text);
}
const clearOverlay = () => {
  if (!existsSync(OVERLAY_DIR)) return;
  for (const f of readdirSync(OVERLAY_DIR).filter((n) => /^events-.*\.json$/.test(n))) rmSync(join(OVERLAY_DIR, f));
};
const plant = (caseName, row) => {
  mkdirSync(OVERLAY_DIR, { recursive: true });
  clearOverlay();
  writeFileSync(join(OVERLAY_DIR, `events-${caseName}.json`), `${JSON.stringify({ events: [...tracked.events, row] }, null, 1)}\n`);
};
const writeHead = () => { for (const f of saved) writeFileSync(resolve(f.path), f.head.stdout); }; // writes BASE_REF's modules, not HEAD's - see BASE_REF
const restoreGuard = () => { for (const f of saved) writeFileSync(resolve(f.path), f.text); };

// The clock the Worker actually has, from the snapshot's own zone (D512: the same helper the page uses).
const TODAY = todayInZone(tracked.calendar.timezone);

const results = [];
for (const c of CASES) {
  if (only && only !== c.name) continue;
  const rec = { case: c.name, why: c.why, row: { uid: c.uid, start: c.row.start } };

  // BEFORE: the pre-guard calendar modules, the same overlay, the same clock.
  writeHead();
  plant(c.name, c.row);
  const b = build();
  rec.before = { guard: `absent (${BASE_REF})`, build: b };
  if (b.exit === 0) {
    const r = render(TODAY);
    rec.before.render = r;
    rec.before.pages = { '/': page('/'), '/dates': page('/dates'), '/past': page('/past') };
    rec.before.feed = feedFacts();
    rec.before.gates = runHeadGates();
  }
  clearOverlay();

  // AFTER: the guard restored, the same overlay, the same clock.
  restoreGuard();
  plant(c.name, c.row);
  const a = build();
  rec.after = { guard: 'present (working tree)', build: a };
  if (a.exit === 0) {
    const r = render(TODAY);
    rec.after.render = r;
    rec.after.pages = { '/': page('/'), '/dates': page('/dates'), '/past': page('/past') };
    rec.after.feed = feedFacts();
    const g = run(NODE, ['scripts/check-calendar-degradation.mjs'], 120000);
    rec.after.newGate = { exit: g.status, lines: (g.stdout || '').trim().split('\n').filter((l) => /FAIL|finding|note/.test(l)) };
    rec.after.gates = runHeadGates();
  }
  clearOverlay();

  results.push(rec);
}

// Leave the tree exactly as we found it, and rebuild so the artifact matches it.
restoreGuard();
clearOverlay();
const restoreCheck = saved.map((f) => ({ path: f.path, restored: sha(readFileSync(resolve(f.path), 'utf8')) === sha(f.text) }));
const finalBuild = build();

writeFileSync(OUT, `${JSON.stringify({
  instrument: 'design/calendar-before-after.mjs',
  generatedAt: new Date().toISOString(),
  branch: run('git', ['branch', '--show-current'], 10000).stdout.trim(),
  head: run('git', ['rev-parse', '--short', 'HEAD'], 10000).stdout.trim(),
  guardFiles: GUARD_FILES,
  clock: TODAY,
  builds: buildCount,
  elapsedSeconds: Number(((Date.now() - START) / 1000).toFixed(1)),
  restored: restoreCheck,
  finalBuild,
  cases: results,
}, null, 1)}\n`);

for (const rec of results) {
  console.log(`\n=== ${rec.case}: ${rec.why}`);
  for (const half of ['before', 'after']) {
    const h = rec[half];
    console.log(`  ${half}  guard=${h.guard}  build exit ${h.build.exit}${h.build.exit ? `  (${h.build.tail})` : ''}`);
    if (h.build.exit === 0) {
      for (const [route, f] of Object.entries(h.pages)) {
        console.log(`    ${route.padEnd(7)} rows=${f.rows} pastRows=${f.pastRows} notices=${f.notices} nav chip=${f.navChip} dates=[${f.dates.join(' ')}]${f.badLiteral ? `  <-- page carries "2026-13-45" ${f.badCount}x` : ''}`);
        if (f.badRowText) console.log(`      the row reads: ${f.badRowText}`);
      }
      console.log(`    feed  ${h.feed.vevents} VEVENTs${h.feed.badInstant ? `, ${h.feed.badInstant} carrying DTSTART 20261345T180000` : ''}`);
      if (h.gates) for (const g of h.gates) console.log(`    ${g.name.padEnd(22)} exit ${g.exit}  ${g.line}`);
      if (h.newGate) for (const l of h.newGate.lines) console.log(`    new gate: ${l}`);
    }
  }
}
console.log(`\nrestored guard files byte-identical: ${restoreCheck.every((c) => c.restored)}  clean rebuild exit ${finalBuild.exit}`);
console.log(`record -> ${OUT}`);
console.log(`${results.length} case(s), ${buildCount} builds, no browser, ${((Date.now() - START) / 1000).toFixed(1)}s wall @measured ${new Date().toISOString().slice(0, 10)} by \`node design/calendar-before-after.mjs\` (Linux native, Node ${process.version})`);
process.exit(restoreCheck.every((c) => c.restored) && finalBuild.exit === 0 ? 0 : 1);
