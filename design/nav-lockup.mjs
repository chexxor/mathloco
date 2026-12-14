#!/usr/bin/env node
// nav-lockup.mjs — the nav lockup, measured: the row the visitor gets, and the mark inside it.
//
//   node design/nav-lockup.mjs                              # build, then measure at 320,390,640,1240
//   node design/nav-lockup.mjs --no-build                   # the dist that is already there
//   node design/nav-lockup.mjs --specimen                   # rebuild the specimen HTML from the record, no browser
//   node design/nav-lockup.mjs --no-build --out <path>      # write the record somewhere other than report.json
//
// Why --out exists (MS77, S193, D588): the nav chip's text is a function of the clock - `Dates 9 Dec` on a
// render made after the meeting ended, `Dates Today` on a render made before it started. One record file can
// only hold one clock, so the meeting-day run is written beside the shipped run rather than over it, and the
// chip's clock-word price is a number two records can both show.
//
// WHY THIS EXISTS. On 2026-11-26 the operator approved "the sphere BESIDE the name" in the nav and refused
// "the sphere instead of the name" while `check:naming` stands (D503 §c, recorded in
// .notes/roadmap-home-sections.md §D). MS45 priced it before it was built; the 20px mark shipped on
// 2026-12-03 (S155, D549) and MS70 took the whole lockup one rung up the ramp the same day (S157, D551):
// the mark at 24px, the labels and the wordmark stepped up above --breakpoint-nav-scale (420px). The probe
// stayed, because the two numbers it answers are the two a nav lockup can fail at: the row is `flex-nowrap`
// (D100), so every element is millimetres out of a 276px content box at the 320px floor (D114) — the scaled
// row needs 351px, which is why the step is 420px and not 390 (351 of 346 at 390: it does not fit); and a
// 24px drawing is a different machine from a 276px one — the logo's 1.3-unit stroke lands at 0.27 device px
// there, and a sub-pixel line has no measurable colour identity (D119).
//
// WHAT IT MEASURES, on the artifact: C0 the shipped row, C1 the same row with the sphere removed (the
// counterfactual — without it the mark's cost is an assumption, D481 §c), then M16..M32 with the shipped
// drawing drawn at each candidate size, each reported with the millimetres it costs AND the device-px weight
// its thinnest line actually lands at. X20/X24/X32 price the refused option so the refusal keeps a number
// next to it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { distState, staleLine } from './dist-fresh.mjs';
import { LOGO, LOGO_COLOURS, MARK_SLOTS, NAV_MARK, NAV_MARK_WIDE, markStrokes } from '../src/lib/logo.mjs';

const args = process.argv.slice(2);
const MARK_SIZES = [16, 20, 24, 28, 32];
const OUT = args.indexOf('--out');
const REPORT = OUT >= 0 ? resolve(args[OUT + 1]) : resolve('design/grill/nav-lockup/report.json');
const SPECIMEN = resolve('design/grill/nav-lockup.html');
const TMP = resolve('.design/tmp-nav-lockup');
// 420 joined the set with the nav's scale step (MS70, S157, D551): it is the narrowest width at which the
// scaled row fits, so the flip is measured rather than assumed — `check:render` refuses a default matrix
// that drops it.
const widths = (process.env.NAV_WIDTHS || '320,390,420,640,1240').split(',').map(Number);

// The rungs are READ from the token block, never remembered here (D117, the same rule check:render follows):
// a probe that types the breakpoint it is testing cannot notice the breakpoint moving, and the nav now has two
// steps (--breakpoint-nav-scale 420 and --breakpoint-nav-wide 640, MS70 and MS72). Each rung carries the mark
// box it paints as well as the type sizes, because the row's width is priced on all three at once.
const CSS = readFileSync(resolve('src/styles/global.css'), 'utf8');
const px = (name) => { const m = CSS.match(new RegExp(`--${name}:\\s*([0-9.]+)px`)); return m ? Number(m[1]) : null; };
const rem = (name) => { const m = CSS.match(new RegExp(`--${name}:\\s*([0-9.]+)rem`)); return m ? Math.round(Number(m[1]) * 16) : null; };
const RUNGS = [
  { name: 'floor', from: 0, mark: NAV_MARK.size, label: px('text-label'), wordmark: px('text-body') },
  { name: 'scale', from: rem('breakpoint-nav-scale'), mark: NAV_MARK.size, label: px('text-nav-label'), wordmark: px('text-nav-wordmark') },
  { name: 'wide', from: rem('breakpoint-nav-wide'), mark: NAV_MARK_WIDE.size, label: px('text-nav-label-wide'), wordmark: px('text-nav-wordmark-wide') },
].filter((r) => r.from !== null && r.label !== null && r.wordmark !== null);
const rungFor = (w) => RUNGS.filter((r) => w >= r.from).pop() ?? RUNGS[0];

// The mark, drawn from the ONE table the page draws it from (src/lib/logo.mjs), with the weight solved for
// the size being priced — exactly the arithmetic LogoMark.astro uses. A specimen drawn with remembered
// strokes would price a figure the nav never renders (D190's lesson, applied to geometry).
function markSvg(size) {
  const m = markStrokes(size, NAV_MARK.floorPx, MARK_SLOTS);
  const shapes = LOGO.shapes.filter((s) => MARK_SLOTS.includes(s.slot)).map((s) => s.tag === 'circle'
    ? `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" stroke-width="${m.sw[s.slot]}" fill="none" stroke="var(--color-${LOGO_COLOURS.paper[s.slot]})"/>`
    : `<path d="${s.d}" stroke-width="${m.sw[s.slot]}" fill="none" stroke="var(--color-${LOGO_COLOURS.paper[s.slot]})"/>`);
  shapes.push(`<circle cx="${LOGO.dot.cx}" cy="${LOGO.dot.cy}" r="${LOGO.dot.r}" fill="var(--color-${LOGO_COLOURS.paper[LOGO.dot.slot]})"/>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${m.box.x} ${m.box.y} ${m.box.w} ${m.box.h}">\n  ${shapes.join('\n  ')}\n</svg>`;
}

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

const rows = [];
for (const w of widths) {
  const h = w >= 640 ? 2400 : 1400;
  let json = null;
  for (let attempt = 0; attempt < 2 && !json; attempt++) {
    const raw = execFileSync(process.execPath,
      ['design/grill/dist-measure.mjs', 'dist/client', '/', 'design/grill/nav-lockup.js', w, h, `${TMP}/nav-${w}.png`],
      { encoding: 'utf8' });
    try { json = JSON.parse(raw.slice(raw.indexOf('{'))); } catch (e) { console.error(`  no report posted at ${w}px — retrying once (parse: ${e.message})`); }
  }
  if (!json) { console.error(`nav-lockup: no report at ${w}px after two attempts — a parse error above means the parser is dead, not firefox (the 5c00e1f class: encoding:'utf8' returns a string)`); process.exit(1); }
  const rung = rungFor(w);
  rows.push({ width: w, available: json.available, gap: json.gap, rung: rung.name, rungFrom: rung.from, nameWidth: json.nameWidth, mark: json.mark, labels: json.labels, variants: json.variants, faces: json.fonts,
    // The rung the artifact paints against the rung the token block declares. A row that paints the floor's
    // sizes at 1240 fits the arithmetic and still measures nothing, so the probe reports the disagreement
    // instead of quietly reporting a number.
    rungOk: Math.abs((json.mark && json.mark.w) - rung.mark) <= 1 });
}

const report = {
  instrument: 'design/nav-lockup.mjs',
  measuredAt: new Date().toISOString(),
  os: 'Linux native (D131: the OS is named in every measurement)',
  node: process.version,
  browser: 'Firefox (design/grill/dist-measure.mjs), faces settled before the row is measured',
  widths,
  markSizes: MARK_SIZES,
  markSource: 'src/lib/logo.mjs — LOGO.shapes filtered to MARK_SLOTS (the far equator arc is not drawn), weight solved by markStrokes() for each size',
  declared: { size: NAV_MARK.size, floorPx: NAV_MARK.floorPx, slots: MARK_SLOTS },
  rungSource: 'src/styles/global.css --breakpoint-nav-scale / --breakpoint-nav-wide and the --text-nav-* tokens beside them (D117), plus NAV_MARK / NAV_MARK_WIDE in src/lib/logo.mjs',
  rungs: RUNGS,
  shippedMark: rows[0]?.mark ?? null,
  rows,
};
writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n');

console.log(`nav-lockup: the nav lockup, measured @measured ${report.measuredAt.slice(0, 10)} (${report.os}, Node ${report.node}, ${report.browser})`);
for (const r of rows) {
  const m = r.mark;
  console.log(`\n@ ${r.width}px — ${r.rung} rung (declared at ${r.rungFrom}px) — row content box ${r.available}px, gap ${r.gap}px, identity anchor ${r.nameWidth}px, labels ${r.labels.map((l) => `${l.text} ${l.width}`).join(' · ')}`);
  if (!r.rungOk) console.log(`  RUNG MISMATCH: the token block declares a ${RUNGS.find((x) => x.name === r.rung).mark}px mark at this width; the artifact paints ${m && m.w}px`);
  if (m && m.present) {
    const s = m.strokeStats;
    console.log(`  shipped mark: ${m.w}x${m.h}px, ${m.count} shapes [${m.slots}], thinnest line ${s ? s.thinnest : 'n/a'} device px (declared floor ${m.floor}) ${s && s.thinnest < m.floor ? 'REFUSED by D119' : 'clears D119'}`);
  } else {
    console.log('  shipped mark: ABSENT — MS45 put the sphere in the identity anchor; a nav without it is not the nav this row was priced for');
  }
  for (const v of r.variants) {
    console.log(`  ${v.id}  ${v.desc.padEnd(52)} needs ${String(v.needed).padStart(6)}  ${v.verdict}${v.thinnestPx !== null ? `  (thinnest line ${v.thinnestPx} device px)` : ''}`);
  }
  const c0 = r.variants.find((v) => v.id === 'C0'), n0 = r.variants.find((v) => v.id === 'N0');
  if (c0 && n0) console.log(`  date chip (D311): C0 - N0 = ${(c0.needed - n0.needed).toFixed(1)}px at this rung (${n0.desc}) — the floor's cost is measured, not assumed`);
}
console.log(`D100: the row is nowrap, so a lockup that does not fit fails check:render at that width — it does not wrap.`);
console.log(`check:render holds the painted mark to the rung this viewport is in (${RUNGS.map((r) => `${r.mark}px from ${r.from}px`).join(', ')}), and every line to the ${NAV_MARK.floorPx} device px floor (src/lib/logo.mjs NAV_MARK / NAV_MARK_WIDE).`);

writeFileSync(SPECIMEN, specimen(report));
console.log(`specimen -> ${SPECIMEN}`);

// ---------- the specimen: the same numbers, drawn ----------
function specimen(R) {
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const shot = (w) => existsSync(`${TMP}/nav-${w}.png`)
    ? `<img class="shot" src="data:image/png;base64,${readFileSync(`${TMP}/nav-${w}.png`).toString('base64')}" alt="the shipped nav at ${w}px">`
    : `<p class="miss">no screenshot for ${w}px — re-run the measurement half</p>`;
  const tokens = [...new Set([...MARK_SLOTS, LOGO.dot.slot].map((s) => LOGO_COLOURS.paper[s]))];
  const rowsHtml = R.rows.map((r) => {
    const rung = (R.rungs || []).find((x) => x.name === r.rung) || { mark: NAV_MARK.size, label: 13.3, wordmark: 17.6, from: 0, name: 'floor' };
    const body = r.variants.map((v) => `
      <div class="rowline">
        <div class="box" style="width:${r.available}px" title="the measured content box: ${r.available}px">
          ${v.mark ? markSvg(v.mark) : ''}
          ${v.id.startsWith('X') ? '' : `<span class="name" style="font-size:${rung.wordmark}px;line-height:${(rung.wordmark * 1.3).toFixed(1)}px">Matheapolis</span>`}
          ${v.id.startsWith('X') ? '' : r.labels.map((l) => `<a class="lbl">${esc(l.text)}</a>`).join('')}
        </div>
        <span class="num">${v.id} · needs ${v.needed} of ${r.available} · ${v.verdict}${v.thinnestPx !== null ? ` · thinnest line ${v.thinnestPx} device px` : ''}</span>
      </div>`).join('');
    return `<section class="width"><h2>@ ${r.width}px — ${r.rung} rung (declared at ${r.rungFrom}px): content box ${r.available}px, gap ${r.gap}px, mark ${rung.mark}px, label ${rung.label}px, wordmark ${rung.wordmark}px</h2>
      <p class="why">The row is <code>flex-nowrap</code> (D100), so a lockup that needs more than ${r.available}px does not wrap: it fails <code>check:render</code>. <b>C0 is the shipped row</b>, so it reproduces the artifact exactly; C1 is the same row with the sphere removed — the counterfactual that makes the mark's cost a measured delta instead of a guess (D481 §c). N0 — the shipped row with the date chip hidden, the chip's measured delta at each rung rather than one number carried across three tiers (D311) — left with the chip itself on 2026-12-14 (**S228**/**D663**); the probe prints it again only if a nav date returns; M* draws the shipped figure at each candidate size, with its weight re-solved for that size; X* removes the name (refused while <code>check:naming</code> stands, priced anyway so the refusal has a number next to it).</p>
      ${body}
      ${shot(r.width)}
      </section>`;
  }).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>MS45 — the nav lockup, measured</title>
<style>
  @font-face { font-family:"PT Serif"; font-weight:400; font-display:block; src:url("../fonts/pt-serif-latin-400-normal.woff2") format("woff2"); }
  @font-face { font-family:"PT Serif"; font-weight:700; font-display:block; src:url("../fonts/pt-serif-latin-700-normal.woff2") format("woff2"); }
  @font-face { font-family:"PSVar"; font-weight:100 900; font-display:block; src:url("../fonts/public-sans-latin-wght-normal.woff2") format("woff2"); }
  :root { --paper:#e9efe9; --ink:#141b16; --ink-3:#5d6b62; --accent:#c96a1c; --rule:#9bb0a4;
    ${tokens.map((t) => `--color-${t}: var(--${t});`).join('\n    ')}
    --color-gold:#c08000; --color-accent:#c96a1c; --color-path-calendar:#2f6f9f; --color-accent-strong:#a14a10; --color-path-mobilizon:#2f8f5b; }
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
<h1>MS45 — the nav lockup, measured</h1>
<p class="meta">Operator ToDo 37, ruled 2026-11-26 (D503 §c): the sphere <b>beside</b> the name is chosen; the sphere <b>instead of</b> the name is refused while <code>check:naming</code> stands. The mark ships at ${R.declared.size}px (S155, D549), drawing ${R.declared.slots.join(', ')} — the far half of the equator is not drawn. Measured ${R.measuredAt.slice(0, 10)} by <code>node design/nav-lockup.mjs</code> (${R.os}, Node ${R.node}, ${R.browser}). The mark's lines are solved so its thinnest one lands at ${R.declared.floorPx} device px (D119); at a smaller size the same strokes fall under that floor, which is why every candidate size below carries its own weight number.</p>
${rowsHtml}
</body>
</html>
`;
}
