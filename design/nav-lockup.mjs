#!/usr/bin/env node
// nav-lockup.mjs — the price of putting the logo IN the nav (Operator ToDo 37a, milestone MS45).
//
//   node design/nav-lockup.mjs                              # build, then measure at 320,390,640,1240
//   node design/nav-lockup.mjs --no-build                   # the dist that is already there
//   node design/nav-lockup.mjs --specimen                   # rebuild the specimen HTML from the record, no browser
//
// WHY THIS EXISTS. On 2026-11-26 the operator approved "the sphere BESIDE the name" in the nav and refused
// "the sphere instead of the name" while `check:naming` stands (D503 §c, recorded in
// .notes/roadmap-home-sections.md §D). Approval is not a build: MS45 stays `queued` until MS44 closes AND
// they write on §B. What a delegate can do before a build is the thing the plan requires — price it
// (S119: "a borrowed practice is priced before it is built"), because the nav row is `flex-nowrap` (D100)
// and the 320px floor (D114) has 276px of content box: a mark is millimetres taken off a row that already
// needs 234 of them @measured 2026-11-28 by this probe.
//
// THE OTHER HALF OF THE PRICE, which a width probe alone cannot see: the logo's thinnest line is 4.4
// viewBox units wide, and a 117.4-unit sphere drawn at 24 device px is a 0.90 device px line. A sub-pixel
// stroke has no measurable colour identity (D119), so every mark size here is reported with the device-px
// weight its thinnest line actually lands at, beside the millimetres it costs the row. The tab rounds solve
// a stroke floor for exactly this reason (D119, D498); the nav has never been asked.
//
// Nothing here is built: no nav markup changes, no `check:naming` rule moves, MS45 stays `queued`.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { distState, staleLine } from './dist-fresh.mjs';
import { frameOf, shapeList, inkBoxOf, minStrokeOf, maxStrokeOf, weightFor } from './logo-tab.mjs';

const args = process.argv.slice(2);
const MARK_SIZES = [16, 20, 24, 28, 32];
const REPORT = resolve('design/grill/nav-lockup/report.json');
const SPECIMEN = resolve('design/grill/nav-lockup.html');
const TMP = resolve('.design/tmp-nav-lockup');
const REPORT_DIR = resolve('design/grill/nav-lockup');
const widths = (process.env.NAV_WIDTHS || '320,390,640,1240').split(',').map(Number);

// ---------- 1. the mark: the logo the page already draws, cropped to its own ink box ----------
// Not the favicon: the favicon carries a plate and a tab-tuned stroke weight (D498). The nav mark is the
// hero's drawing, so it comes from the same shape table the hero paints.
function markSvg(size) {
  const spec = { frame: 'sphere', colours: 'rowC' };
  const f = frameOf(spec);
  const k = 1;                                   // the hero's own weights; the nav redraws nothing
  const body = shapeList(spec, 'paper', k).join('\n  ');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}">\n  ${body}\n</svg>`;
}
const inkBox = inkBoxOf({ frame: 'sphere' });
const minStrokeUnits = minStrokeOf({ frame: 'sphere' });
const maxStrokeUnits = maxStrokeOf({ frame: 'sphere' });
// The sphere framing's own frame (the ink box) — used by weightFor, the same solver the tab rounds use.
const SPHERE_SPEC = { frame: 'sphere' };
// The device-px weight the thinnest line lands at, as the hero draws it.
const strokePx = (size) => +(minStrokeUnits * (size / inkBox.w)).toFixed(2);
// ...and the multiplier the mark needs to reach the 1.0 device-px floor (D119), solved by the same function
// the tab rounds use, so the nav and the tab cannot give two answers to one question. weightFor returns the
// multiplied stroke WIDTHS in viewBox units; multiplying by the size's scale turns them back into device px.
const scaleOf = (size) => size / inkBox.w;
const weightAt = (size) => {
  const w = weightFor({ ...SPHERE_SPEC, weightAt: size }, frameOf(SPHERE_SPEC), 1.0);
  return {
    k: w.k,
    thinnestDevicePx: +(minStrokeUnits * w.k * scaleOf(size)).toFixed(2),
    thickestDevicePx: +(maxStrokeUnits * w.k * scaleOf(size)).toFixed(2),
  };
};

// ---------- 2. measure the row the visitor gets ----------
if (args.includes('--specimen')) {
  if (!existsSync(REPORT)) { console.error('nav-lockup --specimen: no record — run `node design/nav-lockup.mjs` first'); process.exit(1); }
  writeFileSync(SPECIMEN, specimen(JSON.parse(readFileSync(REPORT, 'utf8'))));
  console.log(`nav-lockup: specimen written from the record -> ${SPECIMEN}`);
  process.exit(0);
}

if (!args.includes('--no-build')) execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
else {
  const st = distState();
  if (!st.fresh && !st.allowed) { console.error(`nav-lockup: ${staleLine(st)}`); process.exit(1); }
}
mkdirSync(TMP, { recursive: true });
// The mark is passed in as a prelude so the specimen and the measurement paint the same bytes.
const prelude = resolve(`${TMP}/mark-prelude.js`);
writeFileSync(prelude, `window.__NAV_MARK_SVG = ${JSON.stringify(markSvg(32))};\n`);

const rows = [];
for (const w of widths) {
  const h = w >= 640 ? 2400 : 1400;
  let json = null;
  for (let attempt = 0; attempt < 2 && !json; attempt++) {
    const raw = execFileSync(process.execPath,
      ['design/grill/dist-measure.mjs', 'dist/client', '/', 'design/grill/nav-lockup.js', w, h, `${TMP}/nav-${w}.png`, '--prelude', prelude],
      { encoding: 'utf8' });
    try { json = JSON.parse(raw.slice(raw.indexOf('{'))); } catch { console.error(`  no report posted at ${w}px — retrying once`); }
  }
  if (!json) { console.error(`nav-lockup: firefox posted nothing at ${w}px after two attempts`); process.exit(1); }
  rows.push({ width: w, available: json.available, gap: json.gap, nameWidth: json.name, labels: json.labels, variants: json.variants, faces: json.fonts });
}

const report = {
  instrument: 'design/nav-lockup.mjs',
  measuredAt: new Date().toISOString(),
  os: 'Linux native (D131: the OS is named in every measurement)',
  node: process.version,
  browser: 'Firefox (design/grill/dist-measure.mjs), faces settled before the row is measured',
  widths,
  markSizes: MARK_SIZES,
  markSource: 'src/lib/logo.mjs through design/logo-tab.mjs — the hero drawing cropped to its ink box, plate and all of the tab tuning absent',
  inkBox: { x: +inkBox.x.toFixed(2), y: +inkBox.y.toFixed(2), w: +inkBox.w.toFixed(2), h: +inkBox.h.toFixed(2) },
  thinnestLineUnits: minStrokeUnits,
  markStrokeDevicePx: Object.fromEntries(MARK_SIZES.map((s) => [s, strokePx(s)])),
  markStrokeAt1pxFloor: Object.fromEntries(MARK_SIZES.map((s) => [s, weightAt(s)])),
  thickestLineUnits: maxStrokeUnits,
  floorNote: 'D119: a stroke under 1 device px has no measurable colour identity. The tab rows solve a stroke floor for this reason; the nav has never been asked.',
  rows,
};
mkdirSync(REPORT_DIR, { recursive: true });
writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n');

// ---------- 3. print ----------
console.log(`nav-lockup: the nav row, priced per mark size @measured ${report.measuredAt.slice(0, 10)} (${report.os}, Node ${report.node})`);
for (const r of rows) {
  console.log(`\n@ ${r.width}px — row content box ${r.available}px, gap ${r.gap}px, name ${r.nameWidth}px, labels ${r.labels.map((l) => `${l.text} ${l.width}`).join(' · ')}`);
  for (const v of r.variants) {
    console.log(`  ${v.id}  ${v.desc.padEnd(46)} needs ${String(v.needed).padStart(6)}  ${v.verdict}${v.mark ? `  (thinnest line ${strokePx(v.mark)} device px)` : ''}`);
  }
}
console.log(`\nThinnest logo line: ${minStrokeUnits} viewBox units (thickest ${maxStrokeUnits}) — as the hero draws it, at the mark sizes: ${MARK_SIZES.map((s) => `${s}px -> ${strokePx(s)} device px`).join(', ')}.`);
console.log('To reach the 1.0 device-px floor (D119) the mark needs the tab\'s stroke multiplier: ' + MARK_SIZES.map((s) => { const w = weightAt(s); return `${s}px -> k ${w.k} (all lines ${w.thinnestDevicePx}-${w.thickestDevicePx} device px)`; }).join(', '));
console.log('D100: the row is nowrap, so a lockup that does not fit fails check:render at that width — it does not wrap.');
console.log('This probe builds nothing. MS45 stays queued until MS44 closes AND the operator writes on §B (S119, D503 c).');

writeFileSync(SPECIMEN, specimen(report));
console.log(`specimen -> ${SPECIMEN}`);

// ---------- 4. the specimen: the same numbers, drawn ----------
function specimen(R) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const shot = (w) => existsSync(`${TMP}/nav-${w}.png`)
    ? `<img class="shot" src="data:image/png;base64,${readFileSync(`${TMP}/nav-${w}.png`).toString('base64')}" alt="the shipped nav at ${w}px">`
    : `<p class="miss">no screenshot for ${w}px — re-run the measurement half</p>`;
  const mark = (size) => {
    const w = weightAt(size);
    const f = frameOf(SPHERE_SPEC);
    const body = shapeList(SPHERE_SPEC, 'paper', w.k).join('\n  ');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${f.x} ${f.y} ${f.w} ${f.h}">\n  ${body}\n</svg>`;
  };
  const rowsHtml = R.rows.map((r) => {
    const body = r.variants.map((v) => `
      <div class="rowline">
        <div class="box" style="width:${r.available}px" title="the measured content box: ${r.available}px">
          ${v.mark ? mark(v.mark) : ''}
          <span class="name">Matheapolis</span>
          ${v.id.startsWith('X') ? '' : r.labels.map((l) => `<a class="lbl">${esc(l.text)}</a>`).join('')}
        </div>
        <span class="num">${v.id} · needs ${v.needed} of ${r.available} · ${v.verdict}${v.mark ? ` · thinnest line ${R.markStrokeDevicePx[v.mark]} device px` : ''}</span>
      </div>`).join('');
    return `<section class="width"><h2>@ ${r.width}px — content box ${r.available}px, gap ${r.gap}px</h2>
      <p class="why">The row is <code>flex-nowrap</code> (D100), so a lockup that needs more than ${r.available}px does not wrap: it fails <code>check:render</code>. C0 is the shipped row, so it must match the artifact exactly — a priced row that cannot reproduce what ships measures nothing (D481 §c). M* puts the sphere beside the name (the operator's pick, D503 §c); X* removes the name (refused while <code>check:naming</code> stands, priced anyway so the refusal has a number next to it).</p>
      ${body}
      ${shot(r.width)}
      </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>MS45 — the logo in the nav, priced before it is built</title>
<style>
  @font-face { font-family:"PT Serif"; font-weight:400; font-display:block; src:url("../fonts/pt-serif-latin-400-normal.woff2") format("woff2"); }
  @font-face { font-family:"PT Serif"; font-weight:700; font-display:block; src:url("../fonts/pt-serif-latin-700-normal.woff2") format("woff2"); }
  @font-face { font-family:"PSVar"; font-weight:100 900; font-display:block; src:url("../fonts/public-sans-latin-wght-normal.woff2") format("woff2"); }
  :root { --paper:#e9efe9; --ink:#141b16; --ink-3:#5d6b62; --accent:#c96a1c; --rule:#9bb0a4; }
  * { box-sizing:border-box }
  body { margin:0; background:var(--paper); color:var(--ink); font:400 16px/1.5 "PT Serif", serif; padding:24px }
  h1 { font:700 22px "PT Serif", serif; margin:0 0 6px }
  .meta { font:400 13.3px "PSVar", sans-serif; color:var(--ink-3); margin:0 0 18px }
  section.width { margin:26px 0; border-top:1px solid var(--rule); padding-top:14px }
  h2 { font:600 13.3px "PSVar", sans-serif; letter-spacing:.06em; text-transform:uppercase; margin:0 0 6px }
  .why { font:400 13.3px/1.45 "PSVar", sans-serif; color:var(--ink-3); margin:0 0 10px }
  .rowline { display:flex; align-items:center; gap:12px; margin:8px 0 }
  .box { display:flex; align-items:center; gap:16px; border:1px dashed var(--rule); padding:6px 8px; overflow:hidden }
  .name { font:400 16px/1.1 "PT Serif", serif; color:var(--ink); white-space:nowrap }
  .lbl { font:500 13.3px/1 "PSVar", sans-serif; color:var(--ink); white-space:nowrap }
  .num { font:400 12.5px "PSVar", sans-serif; color:var(--ink-3) }
  .shot { max-width:100%; margin-top:10px; border:1px solid var(--rule) }
  .miss { font:400 12.5px "PSVar", sans-serif; color:var(--ink-3) }
  svg { display:block }
  code { font:400 12.5px "PSVar", sans-serif }
</style>
</head>
<body>
<h1>MS45 — the logo in the nav, priced before it is built</h1>
<p class="meta">Operator ToDo 37a / 37c, ruled 2026-11-26 (D503 §c): the sphere <b>beside</b> the name is chosen; the sphere <b>instead of</b> the name is refused while <code>check:naming</code> stands. Measured ${R.measuredAt.slice(0, 10)} by <code>node design/nav-lockup.mjs</code> (${R.os}, Node ${R.node}, ${R.browser}). Thinnest logo line: ${R.thinnestLineUnits} viewBox units — at the mark sizes: ${Object.entries(R.markStrokeDevicePx).map(([s, p]) => `${s}px = ${p} device px`).join(', ')}. ${R.floorNote} <b>Nothing in <code>src/</code> was changed by this round; MS45 stays queued.</b></p>
${rowsHtml}
</body>
</html>
`;
}
