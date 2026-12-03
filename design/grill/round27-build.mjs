#!/usr/bin/env node
// round27-build.mjs — the round-27 specimen: GOLD ON THE SPHERE'S BODY, priced, unpicked (2026-12-03).
//
// Generated from `design/grill/round27/report.json`. Edit `design/grill/round27-options.mjs` or re-run
// `npm run round27`, NEVER this HTML: a generated page embeds what it measured, so a hand-edit here is a claim about
// a run nobody did (D282). A lookup that finds nothing THROWS rather than printing a blank or a guess.
//
// Why it looks like this. D160: a look question arrives as pictures, from the same load that made its numbers.
// Round 27's question is WHERE the gold stops, so every row is shown three ways: the hero on paper at 320/640/1240
// (D114: the phone column is not optional), the share card on ink at 1200x630, and the tab on its own plate at
// 16/32/48/64 on both grounds through scripts/check-favicon.mjs. Q5 changes the SHAPE SET (the hidden arc is not
// drawn), which only the tab can carry: the hero draws the eight-shape table src/lib/logo.mjs declares.
//
// What this page refuses to do: it prints no colour the record did not measure, it prints the tab gate's own words
// rather than a paraphrase (D502), it labels every non-token paint CANDIDATE, and it does not hide the rows the
// gate refuses — a priced row the instrument refuses is exactly the decision the operator has to make.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { paletteTokens } from '../palette-tokens.mjs';

const REPORT = resolve('design/grill/round27/report.json');
const OUT = resolve('design/grill/round-27-gold-body.html');
const TMP = resolve('.design/tmp-round27');
if (!existsSync(REPORT)) { console.error('round27-build: no report — run `npm run round27` first'); process.exit(1); }
let R;
try { R = JSON.parse(readFileSync(REPORT, 'utf8')); }
catch (e) { console.error(`round27-build: the report is not readable JSON: ${(e.message || '').slice(0, 200)}`); process.exit(1); }

const need = (v, what) => {
  if (v === undefined || v === null) throw new Error(`round27-build: ${what} is missing from the report — refusing to print a blank or a guess`);
  return v;
};
const TOKENS = paletteTokens();
const ROWS = need(R.rows, 'rows');
const PAINTED = need(R.painted, 'painted');
const TAB = need(R.tab, 'tab');
const BARS = need(R.bars, 'bars');
const GOLD = need(R.gold, 'gold');
const WINDOWS = need(R.windows, 'windows');
const CONTROL = need(R.control, 'control');
if (!CONTROL.row || !CONTROL.lines) throw new Error('round27-build: the control must name its row and the LOGO_COLOURS it paints');
if (!TAB.length) throw new Error('round27-build: the record has no tab rows — re-run `npm run round27`');
if (!GOLD.brands) throw new Error('round27-build: the record has no brand distances for the gold — re-run `npm run round27` (D88\'s bar cannot be quoted without them)');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sw = (hex, label) => `<span class="sw" style="background:${hex}"></span><code>${esc(label)}</code>`;
const img = (p) => `<img src="data:image/png;base64,${readFileSync(p).toString('base64')}" alt="">`;
const shot = (p, what) => {
  if (!existsSync(p)) throw new Error(`round27-build: ${p} is missing — run \`npm run round27\` before building the specimen (a specimen that quietly drops a picture is a specimen that lies about what was measured)`);
  return `<figure>${img(p)}<figcaption>${esc(what)}</figcaption></figure>`;
};
const tabOf = (id) => { const t = TAB.find((x) => x.id === id); if (!t) throw new Error(`round27-build: no tab row for ${id}`); return t; };
const paintOf = (id) => { const p = PAINTED.find((x) => x.id === id); if (!p) throw new Error(`round27-build: no painted rows for ${id}`); return p; };
const verdict = (v) => (v?.ok ? '<span class="ok">passed</span>'
  : `<span class="bad">FAILED</span><div class="quote">${esc(v?.out ?? '(the probe printed no reason — a failure with no reason is the defect D502 exists to stop)')}</div>`);
const measureLine = (m) => `${m.shapeCount} shapes · ${m.inkPixels} ink px · ${m.at30} at or above ${BARS.graphic} (${m.at30Pct}% of its ink)`;
const groundLine = (g) => `${g.ground} ground: exact ≥${BARS.graphic} runs L ${g.windowExact.lo}–${g.windowExact.hi}; the rounded bar claims ${g.windowRounded.lo}–${g.windowRounded.hi}; this round takes L ${g.take}`;

const parts = [];
parts.push(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Round 27 — gold on the sphere's body</title>
<style>
:root{${Object.entries(TOKENS).map(([n, t]) => `--c-${n}:#${t.bytes.map((x) => x.toString(16).padStart(2, '0')).join('')}`).join(';')}${Object.entries(GOLD.bytes).map(([n, b]) => `--c-gold-${n}:#${b.map((x) => x.toString(16).padStart(2, '0')).join('')}`).join(';')}}
body{background:var(--c-paper);color:var(--c-ink);font:16px/1.55 Georgia,serif;margin:0;padding:32px 20px 96px}
main{max-width:1080px;margin:0 auto}
h1{font-size:30px;margin:0 0 6px}h2{font-size:22px;margin:40px 0 8px;border-top:2px solid var(--c-rule);padding-top:14px}
h3{font-size:17px;margin:22px 0 6px}.sub{color:var(--c-rule);font-size:14px;margin-bottom:22px}
.lede{border-left:4px solid var(--c-accent);padding:10px 14px;background:var(--c-tint,#f2ece1)}
table{border-collapse:collapse;width:100%;font-size:14px;margin:10px 0}
th,td{text-align:left;padding:6px 8px;border-bottom:1px solid var(--c-rule);vertical-align:top}
th{font-size:12px;text-transform:uppercase;letter-spacing:.05em}
code{font:13px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
.sw{display:inline-block;width:14px;height:14px;border:1px solid var(--c-rule);vertical-align:-2px;margin-right:6px}
.row{border:1px solid var(--c-rule);padding:14px 16px;margin:18px 0}
.pictures{display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;margin:10px 0}
figure{margin:0}figcaption{font-size:12px;color:var(--c-rule);margin-top:4px;max-width:320px}
.ok{color:var(--c-path-calendar,#007784);font-size:13px}.bad{color:var(--c-accent);font-size:13px;font-weight:600}
.quote{font:13px/1.45 ui-monospace,Menlo,monospace;background:var(--c-tint,#f2ece1);padding:8px;margin:6px 0;white-space:pre-wrap}
.ink{background:var(--c-ink);color:var(--c-paper);padding:8px}
.tabs{display:flex;gap:18px;align-items:flex-end;flex-wrap:wrap}
.tabs figure{text-align:center}
.num{font-variant-numeric:tabular-nums}
.rec{border:2px solid var(--c-accent);padding:14px 16px;margin:18px 0}
small{color:var(--c-rule)}
</style></head><body><main>`);

parts.push(`<h1>Round 27 — gold on the sphere's body</h1>
<div class="sub">Generated from <code>design/grill/round27/report.json</code>, measured <b>${esc(need(R.measuredAt, 'measuredAt'))}</b> (Linux native, Node 24.22.1). ${esc(need(R.shipsNothing, 'shipsNothing'))}
Colour is operator-ratified (D316) and the tab's framing is an operator pick (D498).</div>
<div class="lede"><b>The ask, verbatim</b> — ${esc(need(R.ask, 'ask'))}<br><small>${esc(need(R.scope, 'scope'))}</small></div>
<p><small>Two bars, read from their one home rather than typed here (D101): a <b>line</b> must clear <b>${BARS.graphic}</b>
against the ground it sits on; two paints within <b>${BARS.sameColour}</b> OKLab of each other are <b>one</b> paint, not
two names (Byrne, D481). A third bar, D88's <b>0.135</b>, is the OKLab distance the logo's hues must keep from a commerce
brand's; it is not a bar this repo's gates enforce on the tab, and the gold's distance from Amazon is printed below so
the operator sees it before the token exists, not after.</small></p>`);

// ---- 1. the gold itself ----
parts.push(`<h2>1. The gold: hue is ruled, lightness is what this round had to solve</h2>
<p>The hue is the operator's ruling ("I approve the gold hue you recommend"). Chroma and the search window come from
<code>design/grill/round23-options.mjs</code>, the one home for gold arithmetic (D316). What this round adds is the
<b>lightness</b>, because the lightness round 24 took is <em>on</em> the bar, not over it.</p>
<table><tr><th>ground</th><th>spec</th><th>sRGB bytes</th><th>vs the plate</th><th>nearest commerce brand (D88 bar 0.135)</th></tr>
${['paper', 'ink'].map((g) => `<tr><td>${g}</td><td><code>${esc(GOLD.spec[g])}</code></td><td><code>${GOLD.bytes[g].join(', ')}</code></td>
<td class="num">${need(WINDOWS[g], `window ${g}`).take}</td>
<td>${GOLD.brands[g].map((b) => `${esc(b.brand)} ${b.d}`).join(' · ')}</td></tr>`).join('')}
</table>
<div class="quote">${esc(groundLine(WINDOWS.paper))}</div>
<div class="quote">${esc(groundLine(WINDOWS.ink))}</div>
<p><small>Round 24's L 65.5 printed "3" because <code>okcolor.contrastTriple</code> rounds to two decimals before a bar is
compared. Held against the unrounded number the render gate compares, it measures ${esc(WINDOWS.paper.boundary ? WINDOWS.paper.boundary.r : '(no boundary value in the window)')}: ON the bar is not OVER it, and a token sitting exactly on a bar is one gamut-map away from failing it. That is why this round takes L ${WINDOWS.paper.take} on paper and L ${WINDOWS.ink.take} on ink.</small></p>
<p><small>@theme declares <code>--color-${esc(GOLD.names.paper)}</code>? <b>${GOLD.alreadyToken ? 'YES — the ship has landed' : 'NO — priced as a CANDIDATE this round'}</b>. Declaring a token is the operator's act (D316).</small></p>`);

// ---- 2. the control ----
const shipped = need(CONTROL.shippedTab, 'control.shippedTab');
parts.push(`<h2>2. The control: the gold-free pair plan, and the dash the operator asked to remove</h2>
<p>The tab control is derived from <code>public/favicon.svg</code>'s own provenance comment, never from a row name typed
into this round (D481 §c).</p>
<ul>
<li>shipped tab: row <b>${esc(shipped.provenance?.row ?? '(none — the file carries no provenance)')}</b>, ground ${esc(shipped.provenance?.ground ?? '?')}, weight k=${esc(shipped.provenance?.k ?? '?')}, pick ${esc(shipped.provenance?.pick ?? 'none')}</li>
<li>regenerates from <code>design/logo-tab.mjs</code> byte for byte: <b>${shipped.regeneratesFromInstrument ? 'YES' : 'NO — every tab number below is about a tab the harness cannot reproduce'}</b></li>
<li>the gate on the shipped file (exit ${shipped.gate.exit}): <span class="quote">${esc(shipped.gate.headline)}</span></li>
<li><b>the dashed arc in the shipped bytes: ${shipped.dashedArcInBytes ? `<code>stroke-dasharray="${esc(shipped.dashedArcInBytes)}"</code> — still there, @measured this run` : 'none — the shipped document draws no far arc at all'}</b>. The 2026-11-27 ask and the 2026-12-02 repeat are both about this string. Row <b>Q5</b> is the artifact that removes it.</li>
<li>the hero and the card are measured against the colouring the page actually draws, <code>LOGO_COLOURS</code> row C: paper ${esc(Object.entries(CONTROL.lines.paper).map(([k, v]) => `${k}=${v}`).join(' '))}; ink ${esc(Object.entries(CONTROL.lines.ink).map(([k, v]) => `${k}=${v}`).join(' '))}. The tab's own plan is one paint for every line, which is a different document.</li>
</ul>`);

// ---- 3. the rows ----
for (const r of ROWS) {
  const t = tabOf(r.id);
  parts.push(`<div class="row"><h3>${esc(r.id)}${r.control ? ' — CONTROL' : ''} · ${esc(r.label)}</h3><p><small>${esc(r.reading)}</small></p>`);
  parts.push(`<p><small>drawn: <code>${esc(r.drawn.join(', '))}</code> · framing <code>${esc(r.frame)}</code> · weight k=${r.weight.k}: thinnest stroke ${r.weight.swMin} viewBox units = ${r.weight.swMin * r.weight.scale} device px at ${r.weight.at} px${r.goldSlots?.length ? ` · <b>gold on: ${esc(r.goldSlots.join(', '))}</b>` : ''}${r.tabOnly ? ' · <b>this figure is a TAB figure</b>: the hero draws the whole eight-shape table, so this row is measured on the tab only' : ''}</small></p>`);
  parts.push(`<table><tr><th>ground</th><th>paint</th><th>against the plate</th><th>nearest other drawn part</th><th>nearest brand</th></tr>`);
  for (const ground of ['paper', 'ink']) {
    const gg = need(r.grounds?.[ground], `row ${r.id} ground ${ground}`);
    parts.push(`<tr><td>${ground} plate ${esc(gg.plate)}</td><td>${gg.paints.length} line paint${gg.paints.length > 1 ? 's' : ''}, ${gg.distinctPaints} distinct besides the plate${gg.candidates.length ? ` · <b>CANDIDATE colours (not @theme tokens): ${esc(gg.candidates.join(', '))}</b>` : ''}${gg.unadmittedLines.length ? ` · names rule 3 of the tab gate does not admit: <b>${esc(gg.unadmittedLines.join(', '))}</b>` : ''}</td><td></td><td></td><td></td></tr>`);
    for (const p of gg.paints) {
      parts.push(`<tr><td></td><td>${sw(p.hex, `${esc(p.slot)} = ${p.token ? '--color-' + esc(p.name) : 'CANDIDATE ' + esc(p.spec)}`)}</td>
<td class="num">${p.vsPlateExact} ${p.clearsGraphic ? `≥ ${BARS.graphic}` : `<b>under ${BARS.graphic}</b>`}</td>
<td class="num">${p.nearestLine ? `${esc(p.nearestLine.slot)}: ${p.nearestLine.dist} OKLab · ${p.nearestLine.hueGap}°${p.nearestLine.sameColour ? ' <b>one paint, not two names</b>' : ''}` : '—'}</td>
<td class="num">${esc(p.nearestBrand)} ${p.brandDist}${p.sameAsBrand ? ' <b>same paint as a commerce brand</b>' : ''}</td></tr>`);
    }
  }
  parts.push(`</table>`);
  if (!r.tabOnly) {
    const p = paintOf(r.id);
    parts.push(`<h3>the hero, on paper</h3><div class="pictures">`);
    for (const m of p.paper) {
      if (m.error) throw new Error(`round27-build: row ${r.id} at ${m.width} failed to measure (${m.error}) — the runner records a machinery break; re-run it before building`);
      parts.push(shot(resolve(`${TMP}/crop-${r.id}-paper-${m.width}.png`), `${m.width} px · ${measureLine(m)} — geometry ${m.geometry.ok ? 'passed' : 'failed'}, pixels ${m.pixels.ok ? 'passed' : 'failed'}`));
    }
    parts.push(`</div>`);
    for (const m of p.paper) if (!m.geometry.ok || !m.pixels.ok) parts.push(verdict(m.geometry.ok ? m.pixels : m.geometry));
    parts.push(`<p><small>${p.paper.map((m) => `${m.width}px: ${m.shapes.map((s) => `${s.role} ${s.contrast} @${s.swDevice}px hue ${s.hue}`).join(' · ')}`).join('<br>')}</small></p>`);
    if (R.cardAvailable) {
      const card = p.ink[0];
      if (!card) throw new Error(`round27-build: row ${r.id} has no share-card measurement, but the card document existed for this run`);
      parts.push(`<h3>the share card, on ink</h3><div class="pictures ink">${shot(resolve(`${TMP}/crop-${r.id}-ink-1200.png`), `1200×630 · ${measureLine(card)} — geometry ${card.geometry?.ok ? 'passed' : 'failed'}`)}</div>`);
      if (!card.geometry?.ok || !card.pixels?.ok) parts.push(verdict(card.geometry?.ok ? card.pixels : card.geometry));
    }
  }
  for (const ground of ['ink', 'paper']) {
    const e = need(t.grounds[ground], `row ${r.id} tab on ${ground}`);
    parts.push(`<h3>the tab on ${ground} (${ground === 'ink' ? 'the ink plate' : 'the paper plate'}), k=${e.weight.k}</h3><div class="tabs pictures">`);
    const svgFor = resolve(TMP, `${r.id}.${ground}.svg`);
    if (!existsSync(svgFor)) throw new Error(`round27-build: ${svgFor} is missing — run \`npm run round27\` first`);
    const body = readFileSync(svgFor, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
    for (const n of [16, 32, 48, 64]) {
      const s = need(e.sizes?.[n], `tab row ${r.id} at ${n}px on ${ground}`);
      parts.push(`<figure><div style="width:${n * 2}px;height:${n * 2}px;overflow:hidden">${body.replace(/<svg\b[^>]*>/, (m) => m.replace(/\b(width|height)="[^"]*"/g, '').replace('>', ` width="${n * 2}" height="${n * 2}">`))}</div>
<figcaption>${n} px (shown 2×) · ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} (${s.coveragePct}%) · stroke ${s.features.strokeMinPx}–${s.features.strokeMaxPx} device px${s.features.dashOnPx ? ` · dash ${s.features.dashOnPx}/${s.features.dashOffPx} px` : ''}</figcaption></figure>`);
    }
    parts.push(`</div>`);
    parts.push(`<p>${e.gate.exit === 0 ? '<span class="ok">check:favicon: PASS</span>' : '<span class="bad">check:favicon: REFUSES this artifact</span>'} <small>(exit ${e.gate.exit}, run as a subprocess on the generated bytes)</small></p>`);
    if (e.gate.crash) parts.push(`<div class="quote">THE GATE CRASHED RATHER THAN REPORTED: ${esc(e.gate.crash)}</div>`);
    for (const f of e.gate.findings) parts.push(`<div class="quote">FAIL: ${esc(f)}</div>`);
    for (const s of e.survival) parts.push(`<p><small>alone at 16 px, <b>${esc(s.slot)}</b> (${esc(s.drawn)}, ${s.swDevice} device px): ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} · ${s.fullPx} fully covered</small></p>`);
  }
  parts.push(`</div>`);
}

// ---- 4. the ranking ----
const tabClears = (t) => Object.values(t.grounds).every((e) => e.gate.exit === 0 && e.sizes[16].at3Px > 0);
const heroClears = (r) => {
  if (r.tabOnly) return true;
  const p = paintOf(r.id);
  return [...p.paper, ...p.ink].every((m) => !m.error && m.geometry?.ok && m.pixels?.ok);
};
parts.push(`<h2>3. Every row, in one table</h2>
<table><tr><th>row</th><th>what it changes</th><th>hero + card probes</th><th>check:favicon, both grounds</th><th>16 px tab, ink</th></tr>`);
for (const r of ROWS) {
  const t = tabOf(r.id);
  const ink16 = t.grounds.ink.sizes[16];
  parts.push(`<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.label)}</td>
<td>${r.tabOnly ? '<small>not drawn on the hero (a shape-set change the page does not make)</small>' : heroClears(r) ? '<span class="ok">passes at 320, 640, 1240 and on the card</span>' : '<span class="bad">refused by the logo probe</span>'}</td>
<td>${tabClears(t) ? '<span class="ok">passes on both plates</span>' : `<span class="bad">refused: ${t.grounds.ink.gate.findings.length + t.grounds.paper.gate.findings.length} finding(s)</span>`}</td>
<td class="num">${ink16.anyPx} ink px, ${ink16.at3Px} at ≥${BARS.graphic} (${ink16.coveragePct}%), stroke ${ink16.features.strokeMinPx}–${ink16.features.strokeMaxPx} px</td></tr>`);
}
parts.push(`</table>`);

const clearing = ROWS.filter((r) => !r.control && tabClears(tabOf(r.id)) && heroClears(r));
parts.push(`<div class="rec"><h3 style="margin-top:0">What the arithmetic says (the pick is the operator's — D316)</h3>
<p><b>The two asks, as artifacts.</b> The gold on the sphere's body is <b>Q2</b>: ring and both equator arcs take the
approved hue, and every line that NAMES a part — the two meridians, the two right angles, the pole — keeps its own
colour, so the notation survives. The dash removal is <b>Q5</b>: Q2's colouring on the tab's shape with <code>rear</code>
not drawn. Q5 changes no bar and no weight (${esc(tabOf('Q5').grounds.ink.weight.k)} — the ink box is unchanged, because the far arc lies inside it), so it needs no ratification beyond the gold.</p>
<p><b>The rows that cost the notation.</b> ${clearing.map((r) => r.id).join(', ')} clear the line bar on both plates and pass the hero and card probes${clearing.length ? '' : ' — none do'}. Q3 and Q4 are priced so the loss is a number rather than an opinion: at ${BARS.sameColour} OKLab the gold and the meridian paints become one paint, and Q4 leaves the mark with nothing left to name.</p>
<p><small>Numbers above are the ones this run measured (${esc(R.measuredAt)}). The ranked recommendation with pros and cons is the Operator ToDo in <code>.notes/NEXT.md</code>; nothing here ships.</small></p></div>`);

parts.push(`</main></body></html>`);
writeFileSync(OUT, parts.join('\n'));
console.log(`round27-build: ${ROWS.length} rows x (tab 16/32/48/64 both grounds${ROWS.some((r) => !r.tabOnly) ? ' + hero 320/640/1240 + card' : ''}) -> ${OUT} (${(readFileSync(OUT).length / 1024).toFixed(0)}k)`);
