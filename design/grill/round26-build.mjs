#!/usr/bin/env node
// round26-build.mjs — the round-26 specimen: the EQUATOR'S COLOUR and the ABBREVIATED MARK, priced, unpicked (2026-11-27).
//
// Generated from `design/grill/round26/report.json`. Edit `design/grill/round26-options.mjs` or re-run
// `npm run round26`, NEVER this HTML: a generated page embeds what it measured, so a hand-edit here is a claim about
// a run nobody did (D282). A lookup that finds nothing THROWS rather than printing a blank or a guess.
//
// Why it looks like this. D160: a look question arrives as pictures, from the same load that made its numbers.
// This round has two different KINDS of change, so it has two different pictures: the E and P rows repaint lines on
// the logo the site already draws (hero + share card), and the B and A rows change the SHAPE SET, which only the tab
// can carry (the hero draws the whole table). Every row therefore shows the tab at 16/32/48/64 on both grounds —
// the mark's own plate — and the rows that the hero can carry show the hero at 320/640/1240 (D114: the phone column
// is not optional) and the card at 1200x630.
//
// What this page refuses to do: it prints no colour the record did not measure, it prints the tab gate's own words
// rather than a paraphrase (D502), it labels every non-token paint CANDIDATE, and it does not hide the rows the
// gate refuses — a priced row that the instrument refuses is exactly the decision the operator has to make.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { paletteTokens } from '../palette-tokens.mjs';

const REPORT = resolve('design/grill/round26/report.json');
const OUT = resolve('design/grill/round-26-equator.html');
const TMP = resolve('.design/tmp-round26');
if (!existsSync(REPORT)) { console.error('round26-build: no report — run `npm run round26` first'); process.exit(1); }
let R;
try { R = JSON.parse(readFileSync(REPORT, 'utf8')); }
catch (e) { console.error(`round26-build: the report is not readable JSON: ${(e.message || '').slice(0, 200)}`); process.exit(1); }

const need = (v, what) => {
  if (v === undefined || v === null) throw new Error(`round26-build: ${what} is missing from the report — refusing to print a blank or a guess`);
  return v;
};
const TOKENS = paletteTokens();
const ROWS = need(R.rows, 'rows');
const PAINTED = need(R.painted, 'painted');
const TAB = need(R.tab, 'tab');
const BARS = need(R.bars, 'bars');
const CONTROL = need(R.control, 'control');
if (!CONTROL.row || !CONTROL.lines) throw new Error('round26-build: the control must name its row and the LOGO_COLOURS it paints');
if (!TAB.length) throw new Error('round26-build: the record has no tab rows — re-run `npm run round26` (the tab half is what makes this round answer "every surface")');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const sw = (hex, label) => `<span class="sw" style="background:${hex}"></span><code>${esc(label)}</code>`;
const img = (p) => `<img src="data:image/png;base64,${readFileSync(p).toString('base64')}" alt="">`;
const shot = (p, what) => {
  if (!existsSync(p)) throw new Error(`round26-build: ${p} is missing — run \`npm run round26\` before building the specimen (a specimen that quietly drops a picture is a specimen that lies about what was measured)`);
  return `<figure>${img(p)}<figcaption>${esc(what)}</figcaption></figure>`;
};
const tabOf = (id) => { const t = TAB.find((x) => x.id === id); if (!t) throw new Error(`round26-build: no tab row for ${id}`); return t; };
const paintOf = (id) => { const p = PAINTED.find((x) => x.id === id); if (!p) throw new Error(`round26-build: no painted rows for ${id}`); return p; };
const verdict = (v) => (v?.ok ? '<span class="ok">passed</span>'
  : `<span class="bad">FAILED</span><div class="quote">${esc(v?.out ?? '(the probe printed no reason — a failure with no reason is the defect D502 exists to stop)')}</div>`);
const measureLine = (m) => `${m.shapeCount} shapes · ${m.inkPixels} ink px · ${m.at30} at or above ${BARS.graphic} (${m.at30Pct}% of its ink)`;

const parts = [];
parts.push(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Round 26 — the equator's colour, and the abbreviated mark</title>
<style>
:root{${Object.entries(TOKENS).map(([n, t]) => `--c-${n}:#${t.bytes.map((x) => x.toString(16).padStart(2, '0')).join('')}`).join(';')}}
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

parts.push(`<h1>Round 26 — the equator's colour, and the abbreviated mark</h1>
<div class="sub">Generated from <code>design/grill/round26/report.json</code>, measured <b>${esc(need(R.measuredAt, 'measuredAt'))}</b> (Linux native, Node 24.22.1). Nothing here ships:
colour is operator-ratified (D316) and the tab's framing is an operator pick (ToDo 36, D498). ${esc(need(R.shipsNothing, 'shipsNothing'))}</div>
<div class="lede"><b>The ask, verbatim</b> — ${esc(need(R.ask, 'ask'))}<br><small>${esc(need(R.scope, 'scope'))}</small></div>
<p><small>Three bars, all already in DESIGN.md (D101) and read from their one home rather than typed here: a <b>line</b> must clear
<b>${BARS.graphic}</b> against the ground it sits on; a <b>filled region</b> must clear the <b>layer bar ${BARS.regionLayer}</b>
against its ground; a line drawn <b>on</b> a region must clear <b>${BARS.lineOnRegion}</b> against that region, not against the page.
Two paints within <b>${BARS.sameColour}</b> OKLab of each other are <b>one</b> paint, not two names (Byrne, D481).</small></p>`);

// ---- 1. the control ----
const shipped = need(CONTROL.shippedTab, 'control.shippedTab');
parts.push(`<h2>1. The control: what the site ships today, and how this round knows it</h2>
<p>The tab control is derived from <code>public/favicon.svg</code>'s own provenance comment, never from a row name typed
into this round (D481 §c): round 24 hardcoded its incumbent and went red the moment the shipped tab changed.</p>
<ul>
<li>shipped tab: row <b>${esc(shipped.provenance?.row ?? '(none — the file carries no provenance)')}</b>, ground ${esc(shipped.provenance?.ground ?? '?')}, weight k=${esc(shipped.provenance?.k ?? '?')}, pick ${esc(shipped.provenance?.pick ?? 'none')}</li>
<li>regenerates from <code>design/logo-tab.mjs</code> byte for byte: <b>${shipped.regeneratesFromInstrument ? 'YES' : 'NO — every tab number below is about a tab the harness cannot reproduce'}</b></li>
<li>the gate on the shipped file (exit ${shipped.gate.exit}): <span class="quote">${esc(shipped.gate.headline)}</span></li>
<li>the hero and the card are measured against the colouring the page actually draws, <code>LOGO_COLOURS</code> row C: paper ${esc(Object.entries(CONTROL.lines.paper).map(([k, v]) => `${k}=${v}`).join(' '))}; ink ${esc(Object.entries(CONTROL.lines.ink).map(([k, v]) => `${k}=${v}`).join(' '))}. The tab's own plan is one paint for every line, which is a different document — a hero painted in it has no second colour at all, and the logo probe refuses it before it measures anything.</li>
</ul>`);

// ---- 2. the rows ----
const GROUPS = { E: '2. E — the equator in another colour, on the logo the site draws', P: '3. P — "alternatively": the meridians in one hue, the marks and the pole in another', B: '4. B — the whole sphere with the hidden arc not drawn', A: '5. A — the abbreviated mark: the slice, its two meridians, its two right angles, its pole' };
for (const [g, heading] of Object.entries(GROUPS)) {
  const members = ROWS.filter((r) => r.group === g);
  if (!members.length) continue;
  parts.push(`<h2>${heading}</h2>`);
  for (const r of members) {
    const t = tabOf(r.id);
    parts.push(`<div class="row"><h3>${esc(r.id)}${r.control ? ' — CONTROL' : ''} · ${esc(r.label)}</h3><p><small>${esc(r.reading)}</small></p>`);
    parts.push(`<p><small>drawn: <code>${esc(r.drawn.join(', '))}</code>${r.filled.length ? ` · filled face: <code>${esc(r.filled.join(', '))}</code>` : ''} · framing <code>${esc(r.frame)}</code> · weight k=${r.weight.k}: thinnest stroke ${r.weight.swMin} viewBox units = ${r.weight.swMin * r.weight.scale} device px at ${r.weight.at} px${r.tabOnly ? ' · <b>this figure is a TAB figure</b>: the hero draws the whole eight-shape table, so this row is measured on the tab only' : ''}</small></p>`);
    parts.push(`<table><tr><th>ground</th><th>paint</th><th>against the plate</th><th>against the filled slice</th><th>nearest other drawn part</th></tr>`);
    for (const ground of ['paper', 'ink']) {
      const gg = need(r.grounds?.[ground], `row ${r.id} ground ${ground}`);
      parts.push(`<tr><td>${ground} plate ${esc(gg.plate)}</td><td>${gg.paints.length} line paint${gg.paints.length > 1 ? 's' : ''}, ${gg.distinctPaints} distinct besides the plate${gg.candidates.length ? ` · <b>CANDIDATE colours (not @theme tokens): ${esc(gg.candidates.join(', '))}</b>` : ''}${gg.unadmittedLines.length ? ` · names rule 3 of the tab gate does not admit: <b>${esc(gg.unadmittedLines.join(', '))}</b>` : ''}</td><td></td><td></td><td></td></tr>`);
      for (const f of gg.fills) {
        parts.push(`<tr><td></td><td>${sw(f.hex, `fill ${f.face} (${f.term}) — ${esc(f.token)}${f.declaredToken ? '' : ' [CANDIDATE, not a token]'}`)}</td>
<td class="num">${f.vsPlate} ${f.clearsLayer ? `≥ ${BARS.regionLayer}` : `<b>under ${BARS.regionLayer}</b>`}</td>
<td class="num">lines drawn on it: ${esc(f.linesOnIt.join(', ') || 'none')}</td><td></td></tr>`);
      }
      for (const p of gg.paints) {
        parts.push(`<tr><td></td><td>${sw(p.hex, `${esc(p.slot)} = --color-${esc(p.name)}`)}</td>
<td class="num">${p.vsPlate} ${p.clearsGraphic ? `≥ ${BARS.graphic}` : `<b>under ${BARS.graphic}</b>`}</td>
<td class="num">${p.onFill.length ? p.onFill.map((o) => `${esc(o.face)} ${o.fillHex}: ${o.vsFill} ${o.clears ? `≥ ${BARS.lineOnRegion}` : `<b>under ${BARS.lineOnRegion}</b>`}`).join(' · ') : 'not on a filled region'}</td>
<td class="num">${p.nearestLine ? `${esc(p.nearestLine.slot)}: ${p.nearestLine.dist} OKLab · ${p.nearestLine.hueGap}°${p.nearestLine.sameColour ? ' <b>one paint, not two names</b>' : ''}` : '—'}</td></tr>`);
      }
    }
    parts.push(`</table>`);
    if (!r.tabOnly) {
      const p = paintOf(r.id);
      parts.push(`<h3>the hero, on paper</h3><div class="pictures">`);
      for (const m of p.paper) {
        if (m.error) throw new Error(`round26-build: row ${r.id} at ${m.width} failed to measure (${m.error}) — the runner records a machinery break; re-run it before building`);
        parts.push(shot(resolve(`${TMP}/crop-${r.id}-paper-${m.width}.png`), `${m.width} px · ${measureLine(m)} — geometry ${m.geometry.ok ? 'passed' : 'failed'}, pixels ${m.pixels.ok ? 'passed' : 'failed'}`));
      }
      parts.push(`</div>`);
      for (const m of p.paper) if (!m.geometry.ok || !m.pixels.ok) parts.push(verdict(m.geometry.ok ? m.pixels : m.geometry));
      if (R.cardAvailable) {
        const card = p.ink[0];
        if (!card) throw new Error(`round26-build: row ${r.id} has no share-card measurement, but the card document existed for this run`);
        parts.push(`<h3>the share card, on ink</h3><div class="pictures ink">${shot(resolve(`${TMP}/crop-${r.id}-ink-1200.png`), `1200×630 · ${measureLine(card)} — geometry ${card.geometry?.ok ? 'passed' : 'failed'}`)}</div>`);
        if (!card.geometry?.ok || !card.pixels?.ok) parts.push(verdict(card.geometry?.ok ? card.pixels : card.geometry));
      }
    }
    for (const ground of ['ink', 'paper']) {
      const e = need(t.grounds[ground], `row ${r.id} tab on ${ground}`);
      parts.push(`<h3>the tab on ${ground} (${esc(e.ground === 'ink' ? 'the ink plate' : 'the paper plate')}), k=${e.weight.k}</h3><div class="tabs pictures">`);
      const svgFor = resolve(TMP, `${r.id}.${ground}.svg`);
      if (!existsSync(svgFor)) throw new Error(`round26-build: ${svgFor} is missing — run \`npm run round26\` first`);
      // The generated tab document already carries its own width/height. Inserting a second pair makes the
      // figure an HTML document with duplicate attributes (@caught 2026-11-27: 288 attr-no-duplication findings
      // in the specimen). Replace the emitted pair instead of prefixing one.
      const body = readFileSync(svgFor, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
      for (const n of [16, 32, 48, 64]) {
        const s = need(e.sizes?.[n], `tab row ${r.id} at ${n}px on ${ground}`);
        parts.push(`<figure><div style="width:${n * 2}px;height:${n * 2}px;overflow:hidden">${body.replace(/<svg\b[^>]*>/, (m) => m.replace(/\b(width|height)="[^"]*"/g, '').replace('>', ` width="${n * 2}" height="${n * 2}">`))}</div>
<figcaption>${n} px (shown 2×) · ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} (${s.coveragePct}%) · stroke ${s.features.strokeMinPx}–${s.features.strokeMaxPx} device px</figcaption></figure>`);
      }
      parts.push(`</div>`);
      parts.push(`<p>${e.gate.exit === 0 ? '<span class="ok">check:favicon: PASS</span>' : '<span class="bad">check:favicon: REFUSES this artifact</span>'} <small>(exit ${e.gate.exit}, run as a subprocess on the generated bytes)</small></p>`);
      if (e.gate.crash) parts.push(`<div class="quote">THE GATE CRASHED RATHER THAN REPORTED: ${esc(e.gate.crash)}</div>`);
      for (const f of e.gate.findings) parts.push(`<div class="quote">FAIL: ${esc(f)}</div>`);
      for (const s of e.survival) parts.push(`<p><small>alone at 16 px, <b>${esc(s.slot)}</b> (${esc(s.drawn)}, ${s.swDevice} device px): ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} · ${s.fullPx} fully covered</small></p>`);
    }
    parts.push(`</div>`);
  }
}

// ---- 3. the ranking ----
const tabClears = (t) => Object.values(t.grounds).every((e) => e.gate.exit === 0 && e.sizes[16].at3Px > 0);
const heroClears = (r) => {
  if (r.tabOnly) return true;
  const p = paintOf(r.id);
  return [...p.paper, ...p.ink].every((m) => !m.error && m.geometry?.ok && m.pixels?.ok);
};
parts.push(`<h2>6. Every row, in one table</h2>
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
// `tabClears` takes a TAB ENTRY (the record's per-row tab object), not a ROW from the options table.
// Passing the row is the crash this line caused: a row has no `ground`, so `Object.values(undefined)` throws.
const eClear = ROWS.filter((r) => r.group === 'E' && !r.control && tabClears(tabOf(r.id)) && heroClears(r));
const aClear = ROWS.filter((r) => r.group === 'A' && tabClears(tabOf(r.id)));
parts.push(`<div class="rec"><h3 style="margin-top:0">What the arithmetic says (the pick is the operator's — D316)</h3>
<p><b>The imperative.</b> "Remove the hidden side of the equator from the favicon" is row <b>B1</b>: the whole figure minus
<code>rear</code>, in the colouring the tab already ships. It changes no colour, so it needs no ratification, and its
weight is unchanged (${esc(tabOf('B1').grounds.ink.weight.k)} — the ink box is the same because the far arc lies inside it).</p>
<p><b>The alternative.</b> The abbreviated mark (rows A) is the first mark in this repo that fills a <b>region</b>, and a
region cannot share the plate's colour: the layer bar (1.35) refuses it. So a slice has to be painted in a second paint,
and which paint is a colour decision that has not been made. ${aClear.length ? `Of the A rows priced here, ${aClear.map((r) => r.id).join(', ')} clear every bar on both plates.` : 'None of the A rows clears every bar on both plates.'}
Row A4 — the slice and its lines in one paint — is the trap: at 16 px the meridians, the marks and the pole are the
same bytes as the slice, so the parts the letter names are not visible.</p>
<p><b>The equator rows.</b> ${eClear.length ? `${eClear.map((r) => r.id).join(', ')} clear the line bar on both grounds and pass the hero and card probes.` : 'none clear every probe on every surface.'}
Row E4's gold is a <b>candidate</b>, not a token, and the tab gate refuses it in its own words above — the same refusal
round 24 printed for the gold ring.</p>
<p><small>Numbers above are the ones this run measured (${esc(R.measuredAt)}). The ranked recommendation with pros and cons is the
Operator ToDo in <code>.notes/NEXT.md</code>; nothing here ships.</small></p></div>`);

parts.push(`</main></body></html>`);
writeFileSync(OUT, parts.join('\n'));
console.log(`round26-build: ${ROWS.length} rows x (tab 16/32/48/64 both grounds${ROWS.some((r) => !r.tabOnly) ? ' + hero 320/640/1240 + card' : ''}) -> ${OUT} (${(readFileSync(OUT).length / 1024).toFixed(0)}k)`);
