// logo-check.mjs — ask both logo probes about the drawing, in one command.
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
// WHAT THE SURFACE IS NOW (S159, 2026-12-03). Until this round the full figure was painted by the hero, and
// this gate measured the shipped page at the three widths that gave it a box (276px at 320, 512px at 640, 376px
// at 1240 @measured 2026-11-03 by check:space). The hero drawing is gone, so the page carries only the
// abbreviation: the nav mark at 24px (check:render 4e holds its box, its 7-shape count and its 1.0 device px
// line floor) and the tab at 16px (check:favicon holds its rules). A 24px box cannot resolve a "painted
// separation within 1.5 viewBox units" measurement — at scale 0.1 the quantisation is 5 units — so the geometry
// probe needs a box big enough for its own arithmetic. This gate therefore builds a SPECIMEN: the whole table,
// drawn from src/lib/logo.mjs with the literal colour classes, inside the shipped stylesheet copied out of
// dist/client, at 376 CSS px — the box the hero column gave the figure, i.e. the largest rendering this repo
// has ever shipped. That is stated as a decision, not a leftover: the probe's claim is "the table's claims hold
// in paint", and the surfaces that actually ship are covered by their own gates.
//
// The shot height comes from the specimen's own box, not a constant (grill/shot-height.mjs), because a fixed
// frame around a taller document is record 0015's failure class: when the PS-1 plate landed the logo moved to
// y=1421 at 320 and the gate measured an empty box for a correctly painted logo.
//
// Writes .design/render/logo-<w>.png and .design/render/_-<w>.json (gitignored scratch), prints both probes,
// and exits 1 if either fails — this is a diagnostic, deliberately not in `npm run verify`.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOGO, LOGO_COLOURS } from '../src/lib/logo.mjs';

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

// The boxes the figure is drawn at, in CSS px. 376 is the hero column's width — the largest the site ever gave
// the drawing, and the size at which the table's viewBox-unit strokes resolve to device px. The sizes that DO
// ship (24px nav, 16px tab) are too small for the geometry probe's own arithmetic and are held by their own
// gates (check:render 4e, check:favicon), so they are not measured here.
const BOXES = [376];

// The built stylesheet, copied beside the specimen so the specimen paints with the SAME bytes the site paints.
// Tailwind only generates a utility it saw in source (D110), so every class used below is one the shipped sheet
// already carries; if the copy is missing the gate says so instead of painting the page ground and reporting a
// contrast failure about a colour that was never asked for.
function shippedSheet() {
  const dir = resolve('dist/client/_astro');
  const sheets = readdirSync(dir).filter((f) => f.endsWith('.css'));
  if (!sheets.length) throw new Error('check:logo: no built stylesheet in dist/client/_astro — run npm run build first');
  return sheets.sort((a, b) => statSize(resolve(dir, b)) - statSize(resolve(dir, a)))[0];
}
const statSize = (p) => { try { return statSync(p).size; } catch { return 0; } };

// The whole table, painted exactly as src/lib/logo.mjs declares it, on the page ground. This is the surface the
// geometry probe can measure; it is not a second rendering of the logo to keep in sync — it is built from the
// one table (D118 applied to surfaces).
function specimenPage(boxW) {
  const shapes = LOGO.shapes.map((s) => {
    const cls = `fill-none stroke-${LOGO_COLOURS.paper[s.slot]}`;
    const dash = s.dash ? ` stroke-dasharray="${s.dash}"` : '';
    return s.tag === 'circle'
      ? `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" stroke-width="${s.sw}"${dash} class="${cls}" />`
      : `<path d="${s.d}" stroke-width="${s.sw}"${dash} class="${cls}" />`;
  });
  const dot = `<circle cx="${LOGO.dot.cx}" cy="${LOGO.dot.cy}" r="${LOGO.dot.r}" class="stroke-none fill-${LOGO_COLOURS.paper[LOGO.dot.slot]}" />`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>logo geometry specimen</title>
<link rel="stylesheet" href="logo-specimen.css"></head>
<body class="bg-paper"><div class="max-w-screen-xl mx-auto px-4 mt-12">
<svg data-logo="hero" viewBox="0 0 ${LOGO.vbW} ${LOGO.vbH}" width="${boxW}" height="${Math.round(boxW * LOGO.vbH / LOGO.vbW)}" role="img" aria-label="Two parallel lines leaving a sphere's equator and crossing at its pole">
${shapes.join('\n')}
${dot}
</svg></div></body></html>`;
}

const failed = [];
const sheet = shippedSheet();
writeFileSync('.design/render/logo-specimen.css', readFileSync(resolve('dist/client/_astro', sheet)));
for (const box of BOXES) {
  const page = `.design/render/logo-${box}.html`;
  writeFileSync(page, specimenPage(box));
  // mt-12 (48px) of air above the figure is not decoration: the selftest's record-0015 planting cuts the shot
  // at the logo's own top edge, and a figure painted at y=0 has no window that excludes it, so the case would
  // stop being plantable (a selftest case that cannot fail is a hole, D118).
  const h = shotHeight(48 + Math.round(box * LOGO.vbH / LOGO.vbW) + 32, `logo check: specimen @ ${box}px box`);
  const shot = `.design/render/logo-${box}.png`;
  const rep = `.design/render/_-${box}.json`;
  const json = execFileSync(process.execPath, [
    'design/grill/page-measure.mjs', page, 'design/grill/render-measure.js', String(box + 32), String(h), shot,
  ], { encoding: 'utf8' });
  JSON.parse(json);                                   // fail loudly rather than feeding a probe a truncated report
  writeFileSync(rep, json);

  for (const probe of PROBES) {
    console.log(`\n=== ${probe} @ ${box}px box (${shot}, ${rep})`);
    try {
      // `--name hero`: the specimen draws the WHOLE table under the name the probes have always read; the
      // shipped page carries only the 24px abbreviation, which DOM order would otherwise hand to the probe
      // (MS45, S155, S159).
      process.stdout.write(execFileSync(process.execPath, [probe, shot, rep, '--name', 'hero'], { encoding: 'utf8' }));
    } catch (e) {
      process.stdout.write(e.stdout ?? '');
      failed.push(`${probe} @ ${box}`);
    }
  }
}

console.log(failed.length ? `\nLOGO CHECK: FAIL — ${failed.join(', ')}` : `\nLOGO CHECK: PASS — geometry table and painted pixels agree at the ${BOXES.join('/')}px specimen box (S159)`);
process.exit(failed.length ? 1 : 0);
