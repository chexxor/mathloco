// logo-check.mjs — ask both logo probes about the built page, in one command.
//
//   npm run build && npm run check:logo
//
// Two probes, because the logo can be wrong in two different places and only one of them is the drawing code:
//
//   logo-geometry.mjs  — does the GEOMETRY TABLE say "two lines that start parallel and cross on a
//                               curved surface, far half of the equator denoted differently", and do the PAINTED
//                               PIXELS agree? A table and a page that disagree is the failure this catches.
//   logo-pixels.mjs    — how much of the ink in the box clears the 3.0 graphic bar (D101), per shape, in
//                               device px (D119).
//
// It measures the SHIPPED logo in the shipped hero box rather than a specimen, because the box is what sets the
// stroke budget: the same 1.3-unit stroke is 1.49 device px in the 276px phone box and 2.02 px at 1240, and the
// dash on the far half is 6px on / 4.8px off at phone size. So the widths here are the two that bracket it:
//
//   320  - the smallest hero box the logo ever gets (276px wide, scale 1.15): the tightest stroke and dash budget
//   640  - the LARGEST (512px wide, scale 2.133) — measured 2026-11-03, and it refuted this file's earlier claim
//          that 1240 was the largest. The hero is single-column until `lg:` (1024), so between `sm:` (640) and 1024
//          the logo fills the whole container width; at 1240 the hero is a 12-col grid and the logo gets one
//          column. The logo is therefore 38% bigger at a phone in landscape than on a desktop, and the stroke
//          budget that matters most is the one at 640.
//   1240 - the widest container (372px, scale 1.55): where a too-heavy logo turns into a poster on the grid
//
// Window heights come from the page, not from a constant (`grill/shot-height.mjs`, the repo's one rule for how
// tall a shot may be). They used to be the render gate's 1400/2400, which was fine while the logo sat at
// y ~1014 at 320px; when the PS-1 plate landed (round 13 option C) the logo moved down to **y=1421 at 320** and
// **y=1129.9+320=1449.9 at 640**, both outside a 1400px window, and the gate reported "no ink in the measured
// box" and "gold pixels near the pole: 0" for a logo that was painted correctly. A fixed frame around a taller
// document is record 0015's failure class again, so the height is asked of the page and the cap only ever
// refuses to measure, never truncates silently.
//
// Writes .design/render/logo-<w>.png and .design/render/_-<w>.json (gitignored scratch), prints both probes,
// and exits 1 if either fails — this is a diagnostic, deliberately not in `npm run verify`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The probes live beside THIS file. Naming them bare ('logo-geometry.mjs') resolves against the process cwd,
// which is the repo root for every runner that calls this gate (npm, gate-run.mjs, CI) - so a rename that
// changes a probe's name without its directory silently turns a gate into an ENOENT, and a gate that errors
// reports a finding about the page rather than about itself (D489). The resolution rule is one helper now
// (D496): design/probe-path.mjs, which tries the spawner's home, then the repo root, and throws naming both
// paths it tried.
import { probePath } from './probe-path.mjs';
import { pageFile } from './emitted-routes.mjs';
// Resolving here rather than inside the loop so a broken wiring is reported as a broken wiring. If the
// mapping were lazy, the ENOENT would surface as an uncaught stack at module load, and the selftest's
// D489 case ("the gate cannot spawn ${probe}") would have nothing to read — a gate whose failure mode is
// a stack trace is a crash, not a finding (D489, D118).
const PROBES = [];
for (const p of ['logo-geometry.mjs', 'logo-pixels.mjs']) {
  try {
    PROBES.push(probePath(import.meta.url, p));
  } catch (e) {
    console.error(`check:logo: probe missing — ${e.message}`);
  }
}
if (PROBES.length !== 2) {
  console.error('\nLOGO CHECK: FAIL — the gate cannot spawn its own probes (fix the spawn paths, not the page)');
  process.exit(1);
}

// pageFile(), not a stat of dist/client/index.html: since ADR-0012 `/` is server-rendered, the artifact
// carries no homepage file at all, and a gate that stats one reports "the artifact is missing" on an
// artifact that plainly serves the page (@measured 2026-11-30: check:logo exit 1 with exactly that line).
if (!pageFile('/', resolve('dist/client'))) {
  console.error('no page for / in dist/client and no fresh render snapshot in .design/rendered — run npm run build (then npm run render:snapshot) first; this probe reads the artifact, not the source');
  process.exit(1);
}
// The artifact also has to belong to this tree: a branch switch leaves dist/ from the previous branch, and a
// logo measured off it is a logo that is not shipped (design/dist-fresh.mjs).
import { distState, staleLine } from './dist-fresh.mjs';
import { shotHeight } from './grill/shot-height.mjs';
const STALE = distState();
if (!STALE.fresh && !STALE.allowed) { console.error(`check:logo: ${staleLine(STALE)}`); process.exit(1); }
mkdirSync('.design/render', { recursive: true });

const WIDTHS = [320, 640, 1240];

// Ask the page how tall it is at this width, then shoot at that height. One extra probe per width, ~1s each;
// the alternative is a constant that a layout change walks past without anyone deciding it.
function pageHeightAt(w) {
  const json = execFileSync(process.execPath, [
    'design/grill/dist-measure.mjs', 'dist/client', '/', 'design/grill/render-measure.js',
    String(w), '1200',
  ], { encoding: 'utf8' });
  const h = JSON.parse(json)?.doc?.scrollHeight;
  return shotHeight(h, `logo check: / @ ${w}`);
}

const failed = [];
for (const w of WIDTHS) {
  const h = pageHeightAt(w);
  const shot = `.design/render/logo-${w}.png`;
  const rep = `.design/render/_-${w}.json`;
  const json = execFileSync(process.execPath, [
    'design/grill/dist-measure.mjs', 'dist/client', '/', 'design/grill/render-measure.js',
    String(w), String(h), shot,
  ], { encoding: 'utf8' });
  JSON.parse(json);                                   // fail loudly rather than feeding a probe a truncated report
  writeFileSync(rep, json);

  for (const probe of PROBES) {
    console.log(`\n=== ${probe} @ ${w} (${shot}, ${rep})`);
    try {
      // `--name hero`: the built page now carries two drawings, and the nav mark comes first in DOM order.
      // Asking for the hero by name is what keeps this gate measuring the logo rather than the 20px mark
      // (MS45, S155).
      process.stdout.write(execFileSync(process.execPath, [probe, shot, rep, '--name', 'hero'], { encoding: 'utf8' }));
    } catch (e) {
      process.stdout.write(e.stdout ?? '');
      failed.push(`${probe} @ ${w}`);
    }
  }
}

console.log(failed.length ? `\nLOGO CHECK: FAIL — ${failed.join(', ')}` : '\nLOGO CHECK: PASS — geometry table and painted pixels agree at both widths');
process.exit(failed.length ? 1 : 0);
