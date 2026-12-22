#!/usr/bin/env node
/**
 * round28-big-numeral.mjs — price §1.3 of docs/trailrunnersclub-ideas-2026-12-22.md:
 * the /dates row's day numeral promoted to the ramp's display-4 ceiling (62.9px),
 * month and weekday in micro caps, hairline rows kept, no new token or step.
 *
 * Three variants, all drawn from shipped classes only:
 *   C0 control — the shipped leaf (month text-label, day text-display-2, weekday text-label)
 *   A — month, then display-4 day, then weekday; month/weekday in text-micro
 *   B — display-4 day first, then month + weekday in text-micro stacked beneath
 *
 * The specimen is a row skeleton (stamp lane + When/Where facts, the EventRow shape),
 * not a full page: it prices the stamp. The built stylesheet and faces are inlined
 * and every class token is checked against the sheet — a class Tailwind never generated
 * THROWS here rather than printing an unstyled row that reads like a design choice
 * (round20-build's rule). Measured in Firefox at 1240/640/390/320 by
 * page-measure.mjs; the numbers are embedded in the generated HTML and in
 * design/grill/round28/report.json. Edit this builder, never the HTML.
 *
 *   node design/grill/round28-big-numeral.mjs     # after `npm run build`
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';

const OUT = resolve('design/grill/round-28-big-numeral.html');
const REPORT = resolve('design/grill/round28/report.json');
const ASSETS = resolve('dist/client/_astro');
const MEASURE = resolve('design/grill/round28-big-numeral-measure.js');
const WIDTHS = [1240, 640, 390, 320];

if (!existsSync(ASSETS)) { console.error('round28: no dist/client/_astro — run `npm run build` first'); process.exit(1); }

const cssFiles = readdirSync(ASSETS).filter((n) => n.endsWith('.css'));
if (!cssFiles.length) throw new Error('round28: no stylesheet in dist/client/_astro — build first');
let SHEET = cssFiles.map((n) => readFileSync(resolve(ASSETS, n), 'utf8')).join('\n');
const MIME = { woff2: 'font/woff2', woff: 'font/woff', css: 'text/css' };
SHEET = SHEET.replace(/url\(\/_astro\/([^)"']+)\)/g, (_m, name) => {
  const p = resolve(ASSETS, name);
  if (!existsSync(p)) throw new Error(`round28: sheet references /_astro/${name}, missing from the build`);
  return `url(data:${MIME[name.split('.').pop()] ?? 'application/octet-stream'};base64,${readFileSync(p).toString('base64')})`;
});
// Literal-substring form of round20-build's check: the escaped selector must appear in the sheet
// followed by `{` (a rule) or `,` (a grouped rule) — never by another word character.
const classInSheet = (cls) => {
  const selector = cls.replace(/[^\w-]/g, (c) => `\\${c}`);
  const needle = `.${selector}`;
  let at = SHEET.indexOf(needle);
  while (at !== -1) {
    const next = SHEET[at + needle.length];
    if (next === '{' || next === ',') return true;
    at = SHEET.indexOf(needle, at + 1);
  }
  return false;
};

// --- the variants: leaf markup only; the row skeleton around it is shared -------------------
const leafC0 = `<p data-leaf-month class="text-label font-semibold uppercase tracking-wide text-ink-2">Dec</p>
  <p data-leaf-day class="text-display-2 font-extrabold font-numeral tabular-nums lining-nums text-ink">19</p>
  <p data-leaf-weekday class="text-label text-ink-3">Friday</p>`;
const leafA = `<p data-leaf-month class="text-micro font-semibold uppercase tracking-wide text-ink-2">Dec</p>
  <p data-leaf-day class="text-display-4 font-extrabold font-numeral tabular-nums lining-nums text-ink">19</p>
  <p data-leaf-weekday class="text-micro text-ink-3">Friday</p>`;
const leafB = `<p data-leaf-day class="text-display-4 font-extrabold font-numeral tabular-nums lining-nums text-ink">19</p>
  <p data-leaf-month class="text-micro font-semibold uppercase tracking-wide text-ink-2">Dec</p>
  <p data-leaf-weekday class="text-micro text-ink-3">Friday</p>`;
const VARIANTS = [
  { id: 'C0', title: 'Control — shipped leaf', note: 'Month text-label, day text-display-2 (43.7px), weekday text-label. The baseline the price is measured against.', leaf: leafC0 },
  { id: 'A', title: '§1.3 stacked, current order', note: 'Month in micro caps, day at display-4 (62.9px), weekday in micro caps. Order unchanged from the shipped leaf.', leaf: leafA },
  { id: 'B', title: '§1.3 stacked, numeral first', note: 'Day at display-4 first, month + weekday in micro caps stacked beneath — the Trail Runners calendar-card order.', leaf: leafB },
];
const row = (v) => `<section data-variant="${v.id}" class="mb-10">
  <h2 class="text-heading font-semibold text-ink">${v.id} — ${v.title}</h2>
  <p class="text-body text-ink-2 font-body">${v.note}</p>
  <article class="mt-4 rounded-card inset-shadow-rule px-4 py-4 sm:px-6 flex flex-col gap-4 lg:grid lg:grid-cols-[7rem_minmax(0,1fr)] lg:gap-6">
    <div class="flex flex-col gap-2 min-w-0">
      <p class="kicker">Social</p>
      <div class="flex flex-col gap-2">
        <div aria-hidden="true" data-leaf class="bg-tint rounded-control w-28 self-start flex-shrink-0 px-4 py-3 text-center">
          ${v.leaf}
        </div>
      </div>
    </div>
    <div class="min-w-0 flex flex-col gap-3">
      <dl class="min-w-0 grid grid-cols-1 gap-x-4 gap-y-3 lg:grid-cols-[auto_1fr]">
        <dt class="kicker">When</dt>
        <dd class="tabular-nums lining-nums"><p class="text-label text-ink-3">12:00 pm – 1:00 pm Central</p></dd>
        <dt class="kicker">Where</dt>
        <dd><p class="text-label font-semibold text-ink">Kowalski's Market</p><p class="mt-1 text-body text-ink-2 font-body">3218 E Lake St, Minneapolis</p></dd>
      </dl>
    </div>
  </article>
</section>`;

const page = (reportTable) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Round 28 — §1.3 big-numeral date block (specimen)</title>
<style>${SHEET}</style></head>
<body class="bg-paper text-ink font-body">
<main class="mx-auto max-w-screen-xl px-4 py-8 sm:px-6">
  <h1 class="text-display-3 font-extrabold tracking-tight text-ink">Round 28 — §1.3 big-numeral date block</h1>
  <p class="mt-2 text-body text-ink-2 font-body">Specimen pricing the /dates row stamp from docs/trailrunnersclub-ideas-2026-12-22.md §1.3: day numeral only at the display-4 ceiling (62.9px), month and weekday in micro caps, hairline rows kept, no new token or step. Row skeleton only — stamp lane + When/Where facts; the exit line is priced by check:card-size on the real row. Type and spacing are the built sheet's; every class is checked against it. Nothing here ships until the operator picks a variant.</p>
  ${reportTable}
  ${VARIANTS.map(row).join('\n')}
</main></body></html>`;

const html = page('');
// Every utility class in the specimen must exist in the built sheet.
const tokens = new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter(Boolean));
const missing = [...tokens].filter((t) => !classInSheet(t));
if (missing.length) throw new Error(`round28: ${missing.length} class(es) absent from the built sheet: ${missing.slice(0, 8).join(', ')}`);

// --- measure -------------------------------------------------------------------------------
writeFileSync(OUT, html);
const results = {};
for (const w of WIDTHS) {
  const r = spawnSync('node', ['design/grill/page-measure.mjs', OUT, MEASURE, String(w), '1400'], { encoding: 'utf8', timeout: 120000 });
  if (r.status !== 0) throw new Error(`round28: page-measure failed at ${w}px (status ${r.status}): ${(r.stderr || '').slice(0, 400)}`);
  let obj = null;
  try { obj = JSON.parse(r.stdout.slice(r.stdout.indexOf('{'))); } catch { throw new Error(`round28: no JSON report at ${w}px: ${r.stdout.slice(0, 300)}`); }
  if (obj.errors?.length) throw new Error(`round28: measurement errors at ${w}px: ${obj.errors.join('; ')}`);
  results[String(w)] = obj;
}
mkdirSync(resolve('design/grill/round28'), { recursive: true });
const report = { round: 28, idea: 'trailrunnersclub §1.3 big-numeral date block', widths: WIDTHS, variants: VARIANTS.map((v) => v.id), measuredAt: new Date().toISOString(), results };
writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n');

const fmt = (x) => x === null || x === undefined ? '—' : x;
const rows = WIDTHS.map((w) => {
  const cells = VARIANTS.map((v) => {
    const m = results[String(w)].variants[v.id];
    return `leaf ${fmt(m?.leaf?.w)}×${fmt(m?.leaf?.h)} · day ${fmt(m?.dayFontPx)}px (${fmt(m?.day?.w)}px) · row h ${fmt(m?.rowHeight)} · overflow ${fmt(m?.dayOverflowLeaf)}px`;
  });
  return `<tr><td class="px-3 py-2">${w}px</td>${cells.map((c) => `<td class="px-3 py-2">${c}</td>`).join('')}</tr>`;
}).join('\n');
const table = `<div class="overflow-x-auto my-6"><table class="text-body font-body text-ink-2 border-collapse">
<thead><tr><th class="text-left px-3 py-2">Width</th>${VARIANTS.map((v) => `<th class="text-left px-3 py-2">${v.id}</th>`).join('')}</tr></thead>
<tbody>${rows}</tbody></table></div>
<p class="text-body text-ink-2 font-body">Horizontal overflow: ${WIDTHS.map((w) => `${w}px ${results[String(w)].hOverflow ? 'YES' : 'no'}`).join(' · ')}. Day overflow = day numeral width minus leaf width (negative = fits).</p>`;
writeFileSync(OUT, page(table));
console.log(`round28: ${VARIANTS.length} variants x ${WIDTHS.length} widths -> ${OUT} + ${REPORT}`);
for (const w of WIDTHS) {
  const v = results[String(w)].variants;
  console.log(`  ${w}px hOverflow=${results[String(w)].hOverflow} ${VARIANTS.map((x) => `${x.id}: leaf ${v[x.id]?.leaf?.w}×${v[x.id]?.leaf?.h} day ${v[x.id]?.dayFontPx}px rowH ${v[x.id]?.rowHeight}`).join(' | ')}`);
}
