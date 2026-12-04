#!/usr/bin/env node
/**
 * ms45-variations/build.mjs — the specimen page for MS45 §B, generated from design/ms45-variations/report.json.
 *
 *   node design/ms45-variations.mjs        # measure (browser + the real gates) -> report.json
 *   node design/ms45-variations/build.mjs  # turn that record into design/ms45-variations/specimen.html
 *
 * Edit `options.mjs` or this builder, NEVER the HTML: a generated page embeds what a run measured, and a
 * hand-edit here is a claim about a run nobody did (D282).
 *
 * Why the photographs (D160, S165): the ruling was "Draft variations for all four and ship nothing until you
 * choose", and a choice made from a column of numbers is a choice made blind. Every row carries (a) the whole
 * page at 1/4 scale, which is where composition lives, and (b) a true-scale crop of the region the plant
 * actually changed, which is where the type and the spacing live. The crop is derived from the boxes that same
 * load reported, not from a guess about where the block is, and the builder THROWS if a row's record names a
 * photograph that is not on disk - `.design/` is gitignored scratch, so a stale tree must not be able to
 * produce a half-picture specimen (the rule rounds 21 and 22 already use).
 *
 * The page prints NO recommendation. The ranking belongs to the session report and `.notes/NEXT.md`, where it
 * carries pros, cons and the measurement that would change it (D160).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { paletteTokens } from '../palette-tokens.mjs';
import { FAMILIES } from './options.mjs';

const REPORT = resolve('design/ms45-variations/report.json');
const OUT = resolve('design/ms45-variations/specimen.html');
const THUMB_SCALE = 0.25;
const CROP_MAX = 1000;
const SHOT_WIDTHS = [320, 390];

if (!existsSync(REPORT)) {
  console.error('build: no report - run `node design/ms45-variations.mjs` first');
  process.exit(1);
}
const R = JSON.parse(readFileSync(REPORT, 'utf8'));
const ROWS = R.rows ?? [];
if (!ROWS.length) throw new Error('build: the report has no rows');

// ---- faces and palette: the specimen may invent neither ----------------------------------------
const FONTS = [
  { name: 'PT Serif', weight: '400', file: '@fontsource/pt-serif/files/pt-serif-latin-400-normal.woff2' },
  { name: 'PT Serif', weight: '700', file: '@fontsource/pt-serif/files/pt-serif-latin-700-normal.woff2' },
  { name: 'PSVar', weight: '100 900', file: '@fontsource-variable/public-sans/files/public-sans-latin-wght-normal.woff2' },
];
const faces = FONTS.map((f) => {
  const p = resolve('node_modules', f.file);
  if (!existsSync(p)) throw new Error(`build: ${f.file} is not installed - a specimen in system type is not the type the site ships`);
  return `@font-face{font-family:"${f.name}";font-weight:${f.weight};font-display:block;src:url(data:font/woff2;base64,${readFileSync(p).toString('base64')}) format("woff2")}`;
});
const T = paletteTokens();
const tok = (n) => {
  const t = T[n];
  if (!t) throw new Error(`build: @theme declares no --color-${n}, so the specimen would be inventing a colour (D316)`);
  return t.spec;
};

// ---- where the change is -------------------------------------------------------------------------
// focusRegion() answers "which slice of this page did the plant touch?" from the boxes the measurement
// posted. A control changes nothing, so its honest crop is the region its family's plants land in, taken
// from the siblings measured on the same page at the same width.
function focusRegion(row, w, siblings) {
  const m = row.at[w];
  const d = row.delta[w] || {};
  if (!m) return null;
  if (m.variant) return { label: `the planted block, ${m.variant.w} x ${m.variant.h} px`, top: m.variant.top - 80, bottom: m.variant.bottom + 80 };
  if (d.navNeeded && m.nav) return { label: `the nav row, ${m.nav.needed} px needed of ${m.nav.available}`, top: (m.nav.top ?? 0) - 26, bottom: (m.nav.bottom ?? 90) + 26 };
  if (d.firstRowHeight && m.firstRow) return { label: 'the date rows', top: m.firstRow.top - 40, bottom: m.firstRow.bottom + 140 };
  if (d.footerHeight && m.footer) return { label: 'the closing band', top: m.footer.top - 60, bottom: m.footer.bottom + 20 };
  const sib = siblings.filter((r) => r.at[w] && r.at[w].variant);
  if (sib.length) {
    return {
      label: `the region the ${row.family.toLowerCase()} plants land in`,
      top: Math.min(...sib.map((r) => r.at[w].variant.top)) - 80,
      bottom: Math.max(...sib.map((r) => r.at[w].variant.bottom)) + 80,
    };
  }
  if (row.route === '/dates' && m.firstRow) return { label: 'the date rows', top: m.firstRow.top - 40, bottom: m.firstRow.bottom + 140 };
  return { label: 'the top of the page', top: 0, bottom: 420 };
}

async function pics(row, siblings) {
  const out = [];
  for (const w of SHOT_WIDTHS) {
    const rel = row.shots?.[w];
    if (!rel) throw new Error(`build: row ${row.id} carries no photograph at ${w} - re-run the probe without --no-shots`);
    const p = resolve(rel);
    if (!existsSync(p)) throw new Error(`build: row ${row.id}'s record names ${rel}, which is not on disk (.design/ is scratch: run node design/ms45-variations.mjs again)`);
    const buf = readFileSync(p);
    const meta = await sharp(buf).metadata();
    const region = focusRegion(row, w, siblings);
    const top = Math.max(0, Math.round(region.top));
    let bottom = Math.min(meta.height, Math.round(region.bottom));
    if (bottom - top > CROP_MAX) bottom = top + CROP_MAX;
    if (bottom <= top) throw new Error(`build: row ${row.id} at ${w}: the focus region resolves to nothing (top ${top}, bottom ${bottom}, page ${meta.height} tall)`);
    const crop = await sharp(buf).extract({ left: 0, top, width: w, height: bottom - top }).png().toBuffer();
    const thumb = await sharp(buf).resize({ width: Math.round(w * THUMB_SCALE) }).png().toBuffer();
    out.push({
      w, label: region.label, top, bottom, full: `${meta.width} x ${meta.height}`,
      crop: `data:image/png;base64,${crop.toString('base64')}`,
      thumb: `data:image/png;base64,${thumb.toString('base64')}`,
    });
  }
  return out;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sign = (n) => (n >= 0 ? '+' : '') + n;

function figTable(row) {
  const tr = R.widths.map((w) => {
    const m = row.at[w];
    const d = row.delta[w] || {};
    if (!m) return `<tr><td>${w}px</td><td class="n">not measured</td><td class="n">-</td><td class="n">-</td><td class="n">-</td></tr>`;
    return `<tr><td>${w}px</td><td class="n">${m.pageHeight}</td><td class="n">${sign(d.pageHeight)}</td>`
      + `<td class="n">${m.variant ? `${m.variant.w} x ${m.variant.h}` : 'no planted block'}</td>`
      + `<td class="n">${m.nav ? `${m.nav.needed} / ${m.nav.available}${m.nav.over > 0 ? ' OVER' : ''}` : 'Menu button'}</td></tr>`;
  }).join('\n');
  return `<table class="figs"><thead><tr><th>width</th><th class="n">page height</th><th class="n">vs control</th><th class="n">planted box</th><th class="n">nav needed / available</th></tr></thead><tbody>${tr}</tbody></table>`;
}

function gateList(row) {
  const entries = Object.entries(row.gates || {});
  if (!entries.length) return '<p class="why">No gate was run on this specimen (the probe ran with --no-gates).</p>';
  return '<ul class="gates">' + entries.map(([name, v]) => {
    const verdict = v.exit === 0 ? 'PASS' : `FAIL (exit ${v.exit})`;
    return `<li class="${v.exit === 0 ? 'pass' : 'fail'}">${esc(name)}: <b>${verdict}</b>${v.lines.length ? ` - ${esc(v.lines.join(' | '))}` : ''}</li>`;
  }).join('') + '</ul>';
}

const controlLines = Object.entries(R.controls).map(([route, c]) =>
  `${route}: ${c[320].pageHeight} px @320 / ${c[390].pageHeight} @390 / ${c[1240].pageHeight} @1240`).join('  |  ');

// Every row is photographed before it is rendered, so a missing PNG stops the build rather than printing
// an empty frame the operator reads as "this variant looks like nothing".
for (const fam of FAMILIES) {
  const famRows = ROWS.filter((r) => r.family === fam.family);
  for (const row of famRows) row.pics = await pics(row, famRows.filter((r) => r !== row));
}

let html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>MS45 section B - the four practices, priced. Nothing ships.</title>
<style>
${faces.join('\n')}
:root {
  --paper: ${tok('paper')}; --ink: ${tok('ink')}; --ink-2: ${tok('ink-2')}; --ink-3: ${tok('ink-3')};
  --rule: ${tok('rule')}; --accent: ${tok('accent')}; --panel: ${tok('panel')};
}
* { box-sizing: border-box }
body { margin: 0; background: var(--paper); color: var(--ink); font: 400 15px/1.5 "PT Serif", Georgia, serif; padding: 22px; max-width: 900px }
h1 { font: 700 21px "PT Serif", Georgia, serif; margin: 0 0 6px }
h2 { font: 600 13px "PSVar", system-ui, sans-serif; letter-spacing: .06em; text-transform: uppercase; margin: 0 0 8px }
h3 { font: 600 15px "PSVar", system-ui, sans-serif; margin: 14px 0 4px }
.meta, .why { font: 400 12.5px/1.45 "PSVar", system-ui, sans-serif; color: var(--ink-3); margin: 0 0 10px }
section.family { margin: 26px 0; border-top: 1px solid var(--rule); padding-top: 14px }
section.row { margin: 16px 0; padding: 12px 14px; background: var(--panel); border: 1px solid var(--rule) }
table.figs { border-collapse: collapse; font: 400 12px "PSVar", system-ui, sans-serif; width: 100%; margin-top: 8px }
table.figs th, table.figs td { border-bottom: 1px solid var(--rule); padding: 4px 6px; text-align: left }
table.figs .n { text-align: right; font-variant-numeric: tabular-nums }
ul.gates { margin: 8px 0 0; padding: 0; list-style: none; font: 400 12px "PSVar", system-ui, sans-serif }
ul.gates li { margin: 4px 0; color: var(--ink-2) }
ul.gates li.fail { color: var(--ink) }
ul.gates li b { color: var(--accent) }
.pics, .thumbs { display: flex; gap: 14px; flex-wrap: wrap; margin-top: 10px }
figure { margin: 0 }
figure img { border: 1px solid var(--rule); display: block }
figcaption { font: 400 11.5px "PSVar", system-ui, sans-serif; color: var(--ink-3); margin-top: 4px }
code { font: 400 12px "PSVar", system-ui, sans-serif }
</style>
</head>
<body>
<h1>MS45 &sect; B - the four cheap practices, priced</h1>
<p class="meta">Record: <code>design/ms45-variations/report.json</code>, generated ${esc(R.generatedAt)} at <code>${esc(R.headFull)}</code>, ${R.dirtyPaths.length} paths dirty in the tree at that moment. Measured on copies of this tip's <code>dist/client</code> at ${R.widths.join(' / ')} px, Linux native (D131), Firefox, through <code>design/grill/dist-measure.mjs</code>. Controls (the shipped artifact): ${controlLines}. Ruled link ceiling: ${R.linkCeiling} absolute URLs outside the exit band (R1(a), 2026-11-16). @measured ${esc((R.generatedAt || '').slice(0, 10))} by <code>node design/ms45-variations.mjs</code>.</p>
<p class="why"><b>Nothing in this page ships.</b> Every variant is a plant in a throwaway copy under <code>.design/</code>; none of these sentences has an intent row or a copy-contract row, which is S141 working (index, then page, then sentence): an unchosen sentence must not reach an audited artifact. The gate verdicts are the shipped scripts run against that same copy with <code>--dist</code>, so each verdict is a quotation rather than a prediction. This page prints <b>no recommendation</b> - the ranking lives in the session report and <code>.notes/NEXT.md</code>, with pros, cons and the measurement that would change it (D160).</p>
`;

for (const fam of FAMILIES) {
  const famRows = ROWS.filter((r) => r.family === fam.family);
  if (!famRows.length) continue;
  html += `<section class="family"><h2>${esc(fam.family)} - docs/nycresistor-practices-2026-12-03.md &sect;2 row ${fam.docRow}</h2>
<p class="why">${esc(fam.question)}</p>
<p class="why">Who decides: ${esc(fam.decider)}. Gates that would hold it: ${esc(fam.gate)}.</p>
${famRows.map((row) => `<section class="row">
  <h3>${esc(row.id)} - ${esc(row.name)} <code>[${row.route}]</code></h3>
  <p class="why">${esc(row.whatItSays)}</p>
  ${figTable(row)}
  <div class="pics">${row.pics.map((p) => `<figure><img src="${p.crop}" alt="${esc(row.id)} at ${p.w}px: ${esc(p.label)}" width="${p.w}" height="${p.bottom - p.top}"><figcaption>${p.w}px, true scale - ${esc(p.label)} (rows ${p.top}-${p.bottom} of the ${p.full} page)</figcaption></figure>`).join('')}
  </div>
  <div class="thumbs">${row.pics.map((p) => `<figure><img src="${p.thumb}" alt="${esc(row.id)}, whole page at ${p.w}px, 1/4 scale" width="${Math.round(p.w * THUMB_SCALE)}"><figcaption>${p.w}px whole page, 1/4 scale (${p.full} px tall)</figcaption></figure>`).join('')}
  </div>
  ${gateList(row)}
  ${row.ceiling ? `<p class="why">Link ceiling: ${esc(row.ceiling.verdict)}.</p>` : ''}
</section>`).join('\n')}
</section>
`;
}

html += `<p class="meta">Rebuild: <code>npm run build && npm run render:snapshot && node design/ms45-variations.mjs && node design/ms45-variations/build.mjs</code>. The photographs come from <code>.design/ms45-variations/shots/</code>, gitignored scratch; this page embeds them, so a fresh clone still sees the choices. Each row's numbers and photographs come from the same load that ran the gates quoted under it.</p>
</body>
</html>
`;

writeFileSync(OUT, html);
console.log(`${ROWS.length} rows -> ${OUT} (${(Buffer.byteLength(html) / 1024).toFixed(0)} KB, ${ROWS.reduce((n, r) => n + r.pics.length, 2 * ROWS.length)} embedded photographs)`);
