#!/usr/bin/env node
/**
 * design/countdown-price.mjs — what a hero countdown would cost, measured on the shipped card.
 *
 *   node design/countdown-price.mjs                 # builds nothing; measures dist/client
 *   node design/countdown-price.mjs --no-fresh      # skip the stale-dist guard
 *
 * WHY THIS EXISTS. MS77 (S193, D588) named the question and left it unpriced: should the hero card say
 * "in 40 minutes" beside the hour? `.notes/NEXT.md` refused it on a ground that is false (it said `/` is
 * prerendered; it is not - ADR-0012, MS50), so the refusal needed a measure, not a memory. This probe is
 * that measure, and it is the trigger `PLAN.md` §Parked names for reopening the row: re-run it after any
 * change that shortens the card and it prints the headroom a countdown would have to fit in.
 *
 * HOW. It copies the artifact into gitignored `.design/tmp-countdown-price/` (never the artifact itself,
 * design/README.md), writes two candidate forms of the line into the hero card, and measures control and
 * both plants at the two fold viewports `check:card-size` owns (320x844, 390x844) with that gate's own
 * probe and its own report handles - so the number printed is the gate's number, not a second opinion.
 *   V1 "line"     a `min-h-8` line of its own above the exits band - the shape the question implies
 *   V2 "inline"   the words appended to the hour sentence, no new line - the cheapest possible form
 *
 * PROBE, NOT A GATE (D269): it prints numbers and exits 0; the verdict belongs to the ruling it cites
 * (S197, D592). It THROWS when an anchor is gone, because a planting that matches nothing measures nothing
 * (D173).
 *
 * @measured 2026-12-07 (Linux native, Node 24.22.1, Firefox 159.0): control block ends 924.7 / 890.9 and
 * the primary control starts at 816.7 / 782.9; V1 964.7 / 930.9 and 856.7 / 822.9; V2 924.7 / 904.9 and
 * 816.7 / 796.9. Record: .design/tmp-countdown-price/report.json (gitignored; re-running reproduces it).
 */
import { existsSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { pageFile, fixtureArtifact } from './emitted-routes.mjs';
import { distState, staleLine } from './dist-fresh.mjs';

const args = process.argv.slice(2);
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');
const SCRATCH = resolve('.design/tmp-countdown-price');
const MEASURE = 'design/grill/card-size-measure.js';
const FOLDS = [{ w: 320, h: 844 }, { w: 390, h: 844 }];   // the two folds check:card-size owns (D114, D340)
const OVERRUN_DIVISOR = 6;                                 // R4/R5's bound: a sixth of the viewport

// Anchors are handles, not class strings (D173, D190): the exit line's handle was added in MS76 (S186)
// precisely so a planting could not rot when the utility list changed.
const EXITS_RE = /<div data-exit-line[^>]*>/;
const HOUR_RE = /<span class="text-label text-ink-3">([^<]*)<\/span>/;

function measure(dist, route, w, h) {
  const raw = execFileSync(process.execPath,
    ['design/grill/dist-measure.mjs', dist, route, MEASURE, String(w), String(h)],
    { encoding: 'utf8' });
  return JSON.parse(raw.slice(raw.indexOf('{')));
}

function plant(name, mutator) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const page = pageFile('/', dir);
  if (!page) throw new Error(`no page for / in the fixture copy - run npm run build first`);
  const html = readFileSync(page, 'utf8');
  const next = mutator(html);
  if (next === html) throw new Error(`planting ${name} changed nothing: the anchor it edits is gone from the built page (D173)`);
  writeFileSync(page, next);
  return dir;
}

const rows = [];
function read(name, dir) {
  for (const fold of FOLDS) {
    const r = measure(dir, '/', fold.w, fold.h);
    const b = r.block ?? {};
    rows.push({
      variant: name, w: fold.w, h: fold.h,
      card: r.cards?.[0]?.box?.h ?? null,
      answers: b.answerBottom ?? null,
      block: b.blockBottom ?? null,
      control: b.primary?.top ?? null,
    });
  }
}

if (!args.includes('--no-fresh')) {
  const st = distState(DIST);
  if (st.stale) { console.error(staleLine(st) + '\nRun npm run build, then re-run this probe.'); process.exit(2); }
}

if (!existsSync(DIST)) { console.error(`no ${DIST} - run npm run build first`); process.exit(2); }
if (!pageFile('/', DIST)) { console.error(`no page for / readable in ${DIST} - run npm run build && npm run render:snapshot first (ADR-0012: / has no file in dist/client)`); process.exit(2); }

mkdirSync(SCRATCH, { recursive: true });
read('control', DIST);
read('V1-line-above-exits', plant('v1', (h) => h.replace(EXITS_RE, (tag) => `<div class="mt-2 min-h-8 text-label text-ink-3">in 40 minutes</div>${tag}`)));
read('V2-inline-after-hour', plant('v2', (h) => h.replace(HOUR_RE, (_match, inner) => `<span class="text-label text-ink-3">${inner} &middot; in 40 minutes</span>`)));

const bound = (fold) => fold.h + Math.round(fold.h / OVERRUN_DIVISOR);
const key = (v, w) => rows.find((r) => r.variant === v && r.w === w);

console.log('countdown price - hero card, / , Firefox, Linux native');
console.log(`R4 bound (block bottom): ${FOLDS.map((f) => `${f.w}x${f.h} -> ${bound(f)}px`).join(', ')}`);
for (const fold of FOLDS) {
  const c = key('control', fold.w);
  const v1 = key('V1-line-above-exits', fold.w);
  const v2 = key('V2-inline-after-hour', fold.w);
  console.log(`\n@${fold.w}x${fold.h}`);
  console.log(`  control   card ${c.card}px  answers ${c.answers}  block ${c.block} (${c.block - fold.h}px past, ${bound(fold) - c.block}px headroom)  control top ${c.control}`);
  console.log(`  V1 line   card ${v1.card}px  answers ${v1.answers}  block ${v1.block} (${v1.block - fold.h}px past, ${bound(fold) - v1.block}px headroom)  control top ${v1.control}  (+${v1.block - c.block}px)`);
  console.log(`  V2 inline card ${v2.card}px  answers ${v2.answers}  block ${v2.block} (${v2.block - fold.h}px past, ${bound(fold) - v2.block}px headroom)  control top ${v2.control}  (+${v2.block - c.block}px)`);
  console.log(`  verdict   V1 ${v1.block <= bound(fold) ? 'fits R4' : 'breaches R4'} and ${v1.control <= bound(fold) ? 'fits R5' : 'breaches R5'}; the 40px line spends ${((v1.block - c.block) / (bound(fold) - c.block) * 100).toFixed(0)}% of the R4 headroom the shipped card has left`);
}
writeFileSync(join(SCRATCH, 'report.json'), JSON.stringify({ measuredAt: new Date().toISOString(), dist: DIST, rows }, null, 1));
console.log(`\nrecord: ${SCRATCH}/report.json (gitignored)`);
