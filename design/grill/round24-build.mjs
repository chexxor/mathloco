#!/usr/bin/env node
// round24-build.mjs — the round-24 specimen: the globe's RING in gold, priced on every surface, unpicked (2026-11-26).
//
// Generated from `design/grill/round24/report.json`. Edit `design/grill/round24-options.mjs` or re-run
// `npm run round24`, NEVER this HTML: a generated page embeds what it measured, so a hand-edit here is a claim about
// a run nobody did (D282). A lookup that finds nothing THROWS rather than printing a blank or a guess.
//
// Why it looks like this. D160: a look question arrives as pictures, from the same load that made its numbers. This
// one is a LINE question, so every row is shown three times over — the hero at its three widths, the share card at
// its own ink ground, and the tab at 16/32/48/64 — because the operator's scope was "applies to every surface", and
// a gold that reads at 1240 and dies at 16 px is a defect wearing an option. D114: the phone column is not optional.
// The table under each picture exists because a ruling has to be quotable in numbers.
//
// What this page refuses to do: it prints no colour the record did not solve, it prints the tab gate's own words
// rather than a paraphrase of them, and it does not pretend a candidate is a token. `@theme` declares no gold
// (D316), so every gold swatch here is labelled CANDIDATE and the gate's refusal is shown in full.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { paletteTokens } from '../palette-tokens.mjs';

const REPORT = resolve('design/grill/round24/report.json');
const OUT = resolve('design/grill/round-24-gold.html');
const TMP = resolve('.design/tmp-round24');
if (!existsSync(REPORT)) { console.error('round24-build: no report — run `npm run round24` first'); process.exit(1); }
let R;
try { R = JSON.parse(readFileSync(REPORT, 'utf8')); }
catch (e) { console.error(`round24-build: the report is not readable JSON: ${(e.message || '').slice(0, 200)}`); process.exit(1); }

const need = (v, what) => {
  if (v === undefined || v === null) throw new Error(`round24-build: ${what} is missing from the report — refusing to print a blank or a guess`);
  return v;
};
const TOKENS = paletteTokens();
const ROWS = need(R.rows, 'rows');
const PAINTED = need(R.painted, 'painted');
const WINDOWS = need(R.windows, 'windows');
const CANDS = need(R.candidates, 'candidates');
const TAB = need(R.tab, 'tab');
const BARS = need(R.bars, 'bars');
const SPACE = need(R.searchSpace, 'searchSpace');
const CONTROL = need(R.control, 'control');
if (!CONTROL.id || !CONTROL.lines) throw new Error('round24-build: the control row must name the id it paints and the LOGO_COLOURS lines it paints');
if (!TAB.rows?.length) throw new Error('round24-build: the report has no tab rows — re-run `npm run round24` (the tab half is what makes this round answer "every surface")');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const hexOfBytes = (b) => `#${b.map((x) => x.toString(16).padStart(2, '0')).join('')}`;
// A paint is either a shipped token (var, and the swatch comes from @theme) or a candidate the record solved (a
// literal oklch, and the swatch comes from the record's own bytes). The specimen never resolves a colour by hand.
const specHex = (spec) => {
  const c = Object.values(CANDS).find((x) => x.spec === spec);
  if (c) return hexOfBytes(need(c.bytes, `candidate bytes for ${spec}`));
  const t = Object.entries(TOKENS).find(([, v]) => v.spec === spec);
  if (t) return hexOfBytes(t[1].bytes);
  throw new Error(`round24-build: no token and no candidate in this run carries ${spec} — the specimen would be inventing a colour`);
};
const sw = (spec, label) => `<span class="sw" style="background:${specHex(spec)}"></span><code>${esc(label ?? spec)}</code>`;
const img = (p) => `<img src="data:image/png;base64,${readFileSync(p).toString('base64')}" alt="">`;
const shot = (p, what) => {
  if (!existsSync(p)) throw new Error(`round24-build: ${p} is missing — run \`npm run round24\` before building the specimen (a specimen that quietly drops a picture is a specimen that lies about what was measured)`);
  return `<figure>${img(p)}<figcaption>${esc(what)}</figcaption></figure>`;
};

const paintedOf = (id) => {
  const p = PAINTED.find((x) => x.id === id);
  if (!p) throw new Error(`round24-build: the record has no painted rows for ${id}`);
  return p;
};
const tabOf = (id) => {
  const t = TAB.rows.find((x) => x.id === id);
  if (!t) throw new Error(`round24-build: the record has no tab row for ${id}`);
  return t;
};
const verdict = (v) => (v?.ok ? '<span class="ok">measured, passed</span>'
  : `<span class="bad">measured, FAILED</span><div class="quote">${esc(v?.out ?? '(the probe printed no reason — a failure with no reason is the defect D502 exists to stop)')}</div>`);
const measureLine = (m) => `${m.shapeCount} shapes · ${m.inkPixels} ink px · ${m.at30} at or above ${BARS.graphic} (${m.at30Pct}% of its ink)`;

const parts = [];
parts.push(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Round 24 — the globe's ring in gold, priced on every surface</title>
<style>
:root{${Object.entries(TOKENS).map(([n, t]) => `--c-${n}:${hexOfBytes(t.bytes)}`).join(';')}}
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

parts.push(`<h1>Round 24 — the globe's ring in gold, priced on every surface</h1>
<div class="sub">Generated from <code>design/grill/round24/report.json</code>, measured <b>${esc(need(R.measuredAt, 'measuredAt'))}</b>. Nothing here ships:
colour is operator-ratified (D316) and <code>@theme</code> declares no gold. ${esc(need(R.shipsNothing, 'shipsNothing'))}</div>
<div class="lede"><b>The ask, verbatim</b> — ${esc(need(R.ask, 'ask'))}<br><small>${esc(need(R.scope, 'scope'))}</small></div>`);

// ---- 1. the window ----
parts.push(`<h2>1. Whether gold is even reachable: the lightness window, per ground</h2>
<p>A line must clear <b>${BARS.graphic}</b> against its ground (D101). A colour must also read as <i>gold</i>, which the
site's own rule of thumb puts at oklch lightness <b>${SPACE.lFloor}</b> and up — a stated judgement, not a ratified
bar (${esc(SPACE.lFloorSource)}). On paper those two demands point opposite ways, and the overlap is the whole
answer to "can the circle be gold here". The search space has one home: ${esc(SPACE.home)}.</p>
<table><tr><th>hue / chroma</th><th>ground</th><th>lightness window at bar ${BARS.graphic}</th><th>overlap with gold-ness (L ≥ ${SPACE.lFloor})</th><th>the colour this round paints</th></tr>`);
for (const [k, w] of Object.entries(WINDOWS)) {
  const win = need(w.window, `window ${k}`);
  // the candidate for a window carries the SAME key as the window (`h75c0.14-paper`), because the runner solves one
  // and declares the other in the same pass. Matching by key rather than by a re-typed spec string matters: the
  // record normalizes specs to one decimal (`oklch(60.0% ...)`) and a hand-built `60%` would match nothing
  // (@caught 2026-11-26 by the first specimen build).
  const cand = need(CANDS[k], `candidate for the ${k} window`);
  if (!cand) throw new Error(`round24-build: no candidate in the record carries the taken lightness L ${win.take} for ${k}`);
  parts.push(`<tr><td class="num">H ${w.H} · C ${w.C}</td><td>${esc(w.ground)}</td><td class="num">${win.lo} … ${win.hi}</td>
<td class="num">${win.gold ? `L ${win.gold.lo} … ${win.gold.hi}` : 'NONE'}</td><td>${sw(cand.spec, `--color-${cand.name} (candidate)`)}</td></tr>`);
}
parts.push(`</table><p><small>${esc(Object.values(WINDOWS)[0].window.takeWhy)} / ${esc(Object.values(WINDOWS).find((w) => w.ground === 'ink').window.takeWhy)}</small></p>`);

// ---- 2. the rows ----
parts.push(`<h2>2. The rows, and what each one costs in tokens and in notation</h2>
<p>Byrne's device is that a line's colour is its <b>name</b> (D481). So a repaint that lands within
<b>${BARS.sameColour}</b> OKLab of another line does not add a colour — it <i>merges two names</i>, and the logo probe
says so in its own words ("two roles that paint the same colour are the same role").</p>`);
for (const r of ROWS) {
  const p = paintedOf(r.id);
  const t = tabOf(r.id);
  parts.push(`<div class="row"><h3>${esc(r.id)} — ${esc(r.label)}</h3><p><small>${esc(r.reading)}</small></p>`);
  parts.push(`<table><tr><th>ground</th><th>repainted as</th><th>against its ground</th><th>nearest other line (distance · hue gap)</th><th>nearest brand colour</th><th>token cost</th></tr>`);
  for (const g of ['paper', 'ink']) {
    const gg = need(r.grounds?.[g], `row ${r.id} ground ${g}`);
    if (!gg.paints.length) {
      parts.push(`<tr><td>${g}</td><td colspan="4"><i>nothing repainted — ${g === 'paper' ? esc(gg.map.ring) : esc(gg.map.ring)} is what the site ships today</i></td><td>${esc(gg.tokenNames.join(', ') || 'none')}</td></tr>`);
      continue;
    }
    gg.paints.forEach((pt, i) => {
      const nl = pt.nearestLine;
      parts.push(`<tr>${i === 0 ? `<td>${g}</td>` : '<td></td>'}<td>${sw(pt.spec, `${esc(pt.slot)} → ${esc(pt.paintAs)}`)}</td>
<td class="num">${pt.vsGround} ${pt.clearsGraphic ? `≥ ${BARS.graphic}` : `<b>under ${BARS.graphic}</b>`}</td>
<td class="num">${nl ? `${nl.slot}: ${nl.dist} · ${nl.hueGap}°${nl.sameColour ? ' <b>same colour</b>' : nl.insideProbeHueTolerance ? ' <b>inside the probe\'s 30° tolerance</b>' : ''}` : '—'}</td>
<td class="num">${esc(pt.nearestBrand)} ${pt.brandDist}${pt.sameAsBrand ? ' <b>same colour</b>' : ''}</td>
<td>${esc(gg.tokenNames.join(', ') || 'none')}</td></tr>`);
    });
  }
  parts.push(`</table>`);
  parts.push(`<h3>the hero, on paper</h3><div class="pictures">`);
  for (const m of p.paper) {
    if (m.error) throw new Error(`round24-build: row ${r.id} at ${m.width} failed to measure (${m.error}) — the runner records a machinery break; re-run it before building`);
    parts.push(shot(resolve(`${TMP}/crop-${r.id}-paper-${m.width}.png`), `${m.width} px · ${measureLine(m)} — ${m.geometry.ok ? 'logo geometry passed' : 'logo geometry failed'}`));
  }
  parts.push(`</div>`);
  for (const m of p.paper) if (!m.geometry.ok || !m.pixels.ok) parts.push(verdict(m.geometry.ok ? m.pixels : m.geometry));
  const card = p.ink[0];
  if (!card) throw new Error(`round24-build: row ${r.id} has no share-card measurement`);
  parts.push(`<h3>the share card, on ink</h3><div class="pictures ink">${shot(resolve(`${TMP}/crop-${r.id}-ink-1200.png`), `1200×630 · ${measureLine(card)} — ${card.geometry.ok ? 'logo geometry passed' : 'logo geometry failed'}`)}</div>`);
  if (!card.geometry.ok || !card.pixels.ok) parts.push(verdict(card.geometry.ok ? card.pixels : card.geometry));
  // the tab, drawn from the artifact the instrument generated (not a re-typed copy)
  const art = resolve(`${TMP}/${r.id}.ink.svg`);
  const svgFor = t.control ? readFileSync('public/favicon.svg', 'utf8') : readFileSync(art, 'utf8');
  const body = svgFor.replace(/<!--[\s\S]*?-->/g, '');
  parts.push(`<h3>the tab, in the framing the operator picked (${esc(TAB.framing.spec.frame)} framing, base plan <code>${esc(TAB.framing.spec.colours)}</code>, weight k=${need(TAB.framing.weight, 'framing weight').k})</h3><div class="tabs pictures">`);
  for (const n of [16, 32, 48, 64]) {
    const s = need(t.sizes?.[n], `tab row ${r.id} at ${n}px`);
    // Replace the emitted width/height rather than prefixing a second pair: a tag with duplicate attributes is an
    // invalid document (@caught 2026-11-27 by the HTML linter: 48 such tags in design/grill/round-24-gold.html,
    // every one of them a tab figure). Same fix as design/grill/round26-build.mjs.
    parts.push(`<figure><div style="width:${n * 2}px;height:${n * 2}px;overflow:hidden">${body.replace(/<svg\b[^>]*>/, (m) => m.replace(/\b(width|height)="[^"]*"/g, '').replace('>', ` width="${n * 2}" height="${n * 2}">`))}</div>
<figcaption>${n} px (shown 2×) · ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} (${s.coveragePct}%) · stroke ${s.features.strokeMinPx}–${s.features.strokeMaxPx} device px</figcaption></figure>`);
  }
  parts.push(`</div>`);
  parts.push(`<p>${t.gate.exit === 0 ? '<span class="ok">check:favicon: PASS</span>' : '<span class="bad">check:favicon: REFUSES this artifact</span>'} <small>(exit ${t.gate.exit}, run as a subprocess on the generated bytes)</small></p>`);
  if (t.gate.crash) parts.push(`<div class="quote">THE GATE CRASHED RATHER THAN REPORTED: ${esc(t.gate.crash)}</div>`);
  for (const f of t.gate.findings) parts.push(`<div class="quote">FAIL: ${esc(f)}</div>`);
  if (!t.gate.findings.length && !t.gate.crash) parts.push(`<p><small>${esc(TAB.gateRulePhrase)}</small></p>`);
  for (const s of t.survival) parts.push(`<p><small>alone at 16 px, <b>${esc(s.slot)}</b> (${esc(s.drawn)}, ${s.swDevice} device px): ${s.anyPx} ink px · ${s.at3Px} at ≥${BARS.graphic} · ${s.fullPx} fully covered</small></p>`);
  parts.push(`</div>`);
}

// ---- 3. the controls ----
const ctrl = ROWS.find((r) => r.control);
if (!ctrl) throw new Error('round24-build: the record names no control row');
const ctrlPainted = paintedOf(ctrl.id);
parts.push(`<h2>3. The controls, because a round that cannot reproduce the shipped thing measures nothing</h2>
<ul>
<li><b>the hero and card control</b> — row ${esc(CONTROL.id)} paints <code>${esc(CONTROL.derivedFrom)}</code> unchanged (paper ring <code>${esc(CONTROL.lines.paper.ring)}</code>, ink ring <code>${esc(CONTROL.lines.ink.ring)}</code>): ${ctrlPainted.paper.map((m) => `${m.width}px ${m.geometry.ok && m.pixels.ok ? 'passed' : 'FAILED'}`).join(', ')}, share card ${ctrlPainted.ink[0]?.geometry?.ok ? 'passed' : 'FAILED'}.
<li><b>the tab control</b> — regenerating ${esc(TAB.framing.spec.id)} reproduces the bytes in <code>public/favicon.svg</code>: <b>${TAB.framing.artifactBytesIdenticalToShipped ? 'byte for byte identical' : 'NOT IDENTICAL — every tab number above is about a tab that does not exist'}</b>; the shipped file passes its own gate (exit ${TAB.shippedGate.exit}).</li>
<li>the shipped tab gate's own summary, verbatim: <span class="quote">${esc(TAB.shippedGate.pass)}</span></li>
</ul>`);

// ---- 4. the price, ranked ----
const passAll = (r) => {
  const p = paintedOf(r.id);
  const t = tabOf(r.id);
  return [...p.paper, ...p.ink].every((m) => !m.error && m.geometry?.ok && m.pixels?.ok) && t.sizes[16].at3Px > 0;
};
const goldRows = ROWS.filter((r) => r.family && r.id !== ctrl.id);
parts.push(`<h2>4. What the arithmetic says, in order</h2>
<table><tr><th>row</th><th>logo geometry, hero 320/640/1240 + card</th><th>check:favicon on the tab</th><th>tokens it would cost</th></tr>`);
for (const r of goldRows) {
  const t = tabOf(r.id);
  parts.push(`<tr><td><b>${esc(r.id)}</b> ${esc(r.label)}</td><td>${passAll(r) ? '<span class="ok">passes every surface</span>' : '<span class="bad">refused by the logo probe</span>'}</td>
<td>${t.gate.exit === 0 ? '<span class="ok">passes</span>' : `<span class="bad">refuses: ${t.gate.findings.length} finding(s)</span>`}</td>
<td>${r.grounds.paper.newTokens + r.grounds.ink.newTokens === 0 ? 'none (shipped tokens)' : `${r.grounds.paper.newTokens + r.grounds.ink.newTokens} new token(s): ${esc([...new Set([...r.grounds.paper.tokenNames, ...r.grounds.ink.tokenNames])].join(', '))}`}</td></tr>`);
}
parts.push(`</table>`);
const onlyRing = goldRows.filter((r) => r.slots.length === 1 && r.slots[0] === 'ring');
const survivors = goldRows.filter(passAll);
parts.push(`<div class="rec"><h3 style="margin-top:0">The round's own reading (the pick stays the operator's — D316)</h3>
<p>Of the gold options priced here, ${survivors.length === 0 ? 'none' : survivors.map((r) => r.id).join(', ')}
pass the logo's own geometry probes on the hero at all three widths and on the share card; the rest are refused
because the ring then shares a colour with a line that carries a name, and Byrne's notation cannot hold two names in
one colour. ${onlyRing.length ? `The rows that repaint only the ring (${onlyRing.map((r) => r.id).join(', ')}) are the ones that keep the notation intact while turning exactly the thing the operator named.` : ''}</p>
<p>None of them can ship without two acts that are the operator's: declaring the token pair in <code>@theme</code>, and
adding it to <code>LOGO_COLOURS</code> so the tab gate's rule 3 admits it as a line the logo names. Both refusals are
printed above in the gate's own words rather than worked around.</p>
<p><small>Numbers above are the ones this run measured (${esc(R.measuredAt)}); the ranked recommendation with pros and cons is Operator ToDo 38 in <code>.notes/NEXT.md</code>, and the letter is Q014 in <code>.notes/QUESTIONS.md</code>.</small></p></div>`);

parts.push(`</main></body></html>`);
writeFileSync(OUT, parts.join('\n'));
console.log(`round24-build: ${ROWS.length} rows x (3 hero widths + card + 4 tab sizes) -> ${OUT} (${(readFileSync(OUT).length / 1024).toFixed(0)}k)`);
