#!/usr/bin/env node
// fill-survey.mjs — round 13 N2 AS A PROBE (§6 step 3 of docs/brief-round-13-2026-12-11.md):
// "It prints the number the operator felt." The brief's N2 slices the document into 600px bands at
// 1240 and asks what fraction of the page box each band's ink covers; this run prints that number
// per route, before and after the round's wide-object work, so the promotion to a gate
// (`scripts/check-fill.mjs`) is priced against measurements instead of adjectives.
//
//   node design/fill-survey.mjs                 # 5 routes at 1240x900
//   node design/fill-survey.mjs --routes /,/dates
//   node design/fill-survey.mjs --width 1440
//
// Probe, not a gate (D269's class): it prints numbers and exits 0 — the verdict belongs to the
// gate and, past it, to the operator (the brief's own "still not: whether the wide version will
// look good"). It refuses a stale dist through design/dist-fresh.mjs, and its report JSON lands in
// gitignored .design/fill/ (design/README.md: re-running reproduces it; the numbers a doc cites
// move into tracked prose with their own stamps).
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (name, dflt) => { const i = args.indexOf(name); return i < 0 ? dflt : args[i + 1]; };
const routes = flag('--routes', '/,/dates,/join,/chat,/past').split(',');
const W = Number(flag('--width', '1240'));
const H = Number(flag('--height', '900'));

const DIST = resolve('dist/client');
if (!existsSync(DIST)) { console.error('no dist/client — run npm run build first'); process.exit(2); }
try { execFileSync('node', ['design/dist-fresh.mjs'], { stdio: 'inherit' }); }
catch { console.error('this dist is not the build this tree would make; measure nothing against it'); process.exit(2); }

/** Parse the JSON report page-measure prints: from the first line that is a bare `{` (check-axis's rule). */
const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = (route) => {
  const out = execFileSync(process.execPath, [
    'design/grill/dist-measure.mjs', 'dist/client', route, resolve('design/fill-measure.js'),
    String(W), String(H),
  ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return parseReport(out);
};

const pct = (n) => `${Math.round(n * 100)}%`;

/** The brief's second rule: no band may have > 40% of its width empty on the same side for 3
 *  consecutive bands. `pctKey` is the band's largest-side-empty fraction, `sideKey` its side;
 *  returns the longest run of >= 3 consecutive same-side bands over the bar, and where it sits. */
const sameSideRun = (bands, pctKey, sideKey, over) => {
  let best = { len: 0, from: -1, side: null };
  let cur = null;
  for (let i = 0; i < bands.length; i++) {
    const b = bands[i];
    const isHot = b[pctKey] > over;
    if (isHot && cur && cur.side === b[sideKey]) {
      cur.len++;
    } else if (isHot) {
      cur = { side: b[sideKey], len: 1, from: i };
    } else {
      cur = null;
    }
    if (cur && cur.len > best.len) best = { ...cur };
  }
  return best.len >= 3 ? best : { len: 0, from: -1, side: null };
};

const report = {};
for (const route of routes) {
  const rep = measureRoute(route);
  if (!rep) { console.error(`\n${route}: the page never posted a report`); report[route] = { error: 'no report' }; continue; }
  if (rep.errors && rep.errors.length) console.error(`\n${route}: measure errors — ${rep.errors.join('; ')}`);
  report[route] = rep;
  const cw = rep.container ? rep.container.w : 0;
  console.log(`\n=== ${route} @${W}x${H} — box ${cw}px (main), document ${rep.docH}px, measure ${rep.measurePx}px ===`);
  if (rep.overflow) console.log(`    overflow: scrollW ${rep.overflow.scrollW} vs vw ${rep.overflow.vw}${rep.overflow.scrollW > rep.overflow.vw + 1 ? ' — HORIZONTAL OVERFLOW' : ''}`);
  console.log('    band    y     ink(text+img)  painted   side-empty');
  for (const b of rep.bands) {
    const mark = b.cov < 0.5 ? (b.painted < 0.5 ? ' RED' : ' (painted ok)') : '';
    console.log(`    ${String(b.y).padStart(5)}  ${String(b.y).padStart(6)}  ${pct(b.cov).padStart(8)}        ${pct(b.painted).padStart(7)}   ${b.side} ${pct(b.sidePct)}${mark}`);
  }
  const red = rep.bands.filter((b) => b.cov < 0.5);
  const redPainted = rep.bands.filter((b) => b.painted < 0.5);
  const runText = sameSideRun(rep.bands, 'sidePct', 'side', 0.4);
  const runPainted = sameSideRun(rep.bands, 'pSidePct', 'pSide', 0.4);
  console.log(`    bands under 50% ink: ${red.length}/${rep.bands.length} (painted: ${redPainted.length}/${rep.bands.length})`);
  console.log(`    same-side >40% empty runs of 3+: text+img ${runText.len ? `YES (${runText.side}, from band @${runText.from * 600})` : 'no'}; painted ${runPainted.len ? `YES (${runPainted.side}, from @${runPainted.from * 600})` : 'no'}`);
  // N1's population, summarised
  const near = rep.scope.filter((s) => s.why === 'near-measure');
  const cappedNarrow = rep.scope.filter((s) => s.why === 'capped' && s.maxW && !s.reading && Math.abs(s.maxW - rep.measurePx) / rep.measurePx < 0.1);
  console.log(`    scope: ${rep.scope.length} entries${rep.truncated ? ' (TRUNCATED at 400)' : ''} — near-measure non-reading blocks: ${near.length}; apparatus capped near the measure: ${cappedNarrow.length}`);
  for (const s of rep.scope.filter((x) => x.childOfMain)) {
    console.log(`      main-child <${s.tag}${s.handles.length ? ` [${s.handles.join(',')}]` : ''}> w=${s.w} maxW=${s.maxW ?? 'none'}${s.reading ? ' reading' : ''}`);
  }
}

const dir = resolve('.design/fill');
mkdirSync(dir, { recursive: true });
writeFileSync(resolve(dir, 'report.json'), JSON.stringify({ at: new Date().toISOString(), width: W, height: H, report }, null, 1) + '\n');
console.log(`\nfill-survey: report -> .design/fill/report.json (gitignored; re-running reproduces it)`);