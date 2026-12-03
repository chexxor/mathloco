#!/usr/bin/env node
// round27.mjs — grill round 27: GOLD ON THE SPHERE'S BODY, priced on every surface (2026-12-03).
//
//   npm run round27                     # every row, both grounds; writes design/grill/round27/report.json
//   npm run round27 -- --only Q2,Q5     # a subset (writes a SUBSET record to .design/, never the tracked one)
//   npm run round27 -- --widths 640     # a narrower hero width set (same guard: a subset record)
//
// THE LETTER THIS ROUND ANSWERS (operator, 2026-12-02): "In all your variations, you didn't change the equator
// color, and a gold circle with a black equator does not look good. Please try more variations." and "I approve
// the gold hue you recommend." Round 24 painted the ring alone (D503); this round prices the sphere's body —
// ring plus both equator arcs — and the two further steps the complaint implies.
//
// THE ONE THING THIS ROUND ADDS TO THE RECORD BESIDES ROWS: the lightness. Round 24 took the palest L whose
// contrast against paper ROUNDS to 3.0 (L 65.5 -> 2.9996 exact). `okcolor.contrastTriple` rounds to two decimals
// before a bar is compared, so the boundary printed "3". The render gate compares the number a browser paints. A
// token sitting exactly ON a bar is a bar waiting to fail, so this round solves inside the same window and prints
// the boundary value's refusal in its own words.
//
// A round, not a gate (D269): it prints numbers and never a product verdict, so in `verify` it would cost a build
// and a browser for no verdict. It exits 1 only when the machinery itself broke — a control that cannot reproduce
// the shipped artifact, a row that fails to measure, a card document that is missing.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { LOGO_SLOTS, LOGO_COLOURS } from '../src/lib/logo.mjs';
import { paletteTokens, colourEntry, declareCandidate } from './palette-tokens.mjs';
import { contrastTriple, BARS, hueGap, nearestBrand, SAME_COLOUR_BAR, dist, tripleToBytes, parseOklch } from './grill/okcolor.mjs';
import { ROWS, TAB_SIZES, GROUNDS, GOLD } from './grill/round27-options.mjs';
import { recolourPage, recolourCard, labelsFor, hueOfPaint } from './grill/paint-logo.mjs';
import { distState, staleLine } from './dist-fresh.mjs';
import { pageFile } from './emitted-routes.mjs';
import { shotHeight } from './grill/shot-height.mjs';
import { probePath } from './probe-path.mjs';
import {
  frameOf, weightFor, fixtureSvg, fixtureLayout, raster, stats, featureSizes, shapeSurvival,
  hexOf, groundHex, colourPlan, emitArtifact, tabRow, parseProvenance, markOf, hex2rgb,
} from './logo-tab.mjs';

const PROBE_GEOMETRY = probePath(import.meta.url, 'logo-geometry.mjs');
const PROBE_PIXELS = probePath(import.meta.url, 'logo-pixels.mjs');
// Run as a SUBPROCESS, never reimplemented here (D496: a bare filename in a spawn array resolves against the
// process cwd, not against the script that wrote it).
const FAVICON_GATE = probePath(import.meta.url, 'scripts/check-favicon.mjs');

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? d : d; };
const WIDTHS = flag('widths', '320,640,1240').split(',').map(Number);
const ONLY = flag('only', null)?.split(',').map((s) => s.trim().toUpperCase());
const SUBSET = ONLY != null || WIDTHS.join(',') !== '320,640,1240';

const TMP = '.design/tmp-round27';
const DIST = resolve(TMP, 'dist');
// ADR-0012 (D512): `/` declares `prerender = false`, so the build emits NO file for it and
// `dist/client/index.html` does not exist. Round 26 read that path and measured a page that was there
// then; a probe that reads the emitted file for a server-rendered route measures nothing at all.
// The one resolver is `pageFile()`, and it refuses a snapshot older than the artifact on disk.
let HERO_PAGE = pageFile('/', resolve('dist/client'));
if (!HERO_PAGE) {
  // No emitted file and no snapshot stamped against this artifact: render one from the dist on disk,
  // then resolve again. A stale snapshot is refused by pageFile(), so this cannot measure yesterday's page.
  const snap = spawnSync(process.execPath, [probePath(import.meta.url, 'scripts/render-snapshot.mjs'), '--quiet'], { encoding: 'utf8', timeout: 120000 });
  if (snap.status !== 0) { console.error(`round27: render:snapshot failed (${(snap.stderr || snap.stdout).slice(0, 300)})`); process.exit(1); }
  HERO_PAGE = pageFile('/', resolve('dist/client'));
  if (!HERO_PAGE) { console.error('round27: the snapshot rendered, but pageFile still finds no page for `/` — its manifest stamp does not match this artifact'); process.exit(1); }
}
mkdirSync(TMP, { recursive: true });

const ST = distState();
if (!ST.fresh && !ST.allowed) { console.error(`round27: ${staleLine(ST)}`); process.exit(1); }
const TOKENS = paletteTokens();

// ---------- 0. the gold, as a name the instrument can resolve ----------
// If @theme already declares gold (the ship has landed), the rows paint the shipped token and nothing is
// declared. If it does not, the round declares the CANDIDATE — a round may price a colour it has not adopted
// (D316), and the candidate's bytes come through the same token->bytes path a token's do (D485).
const goldIsToken = !!TOKENS[GOLD.names.paper];
if (!goldIsToken)
  for (const g of GROUNDS) declareCandidate(GOLD.names[g], GOLD.spec[g], 'design/round27.mjs (the body solve, before the operator\'s pick)');
const goldSpec = (g) => (goldIsToken ? TOKENS[GOLD.names[g]].spec : GOLD.spec[g]);
const REPORT = SUBSET ? `${TMP}/report-subset.json` : 'design/grill/round27/report.json';
// The tab gate runs as a SUBPROCESS, and a `goldRing` row's colour is resolved by that subprocess from the
// round's own record (D501: an artifact whose colour no file carries is a claim without an artifact). So the
// record must exist BEFORE the gate reads an artifact. The full record is written at the end; this line puts
// the gold and its candidates in place first, which is the only ordering that lets a gold tab be refused in
// the gate's own words instead of crashing the gate (D502).
const goldCandidates = Object.fromEntries(GROUNDS.map((g) => [GOLD.names[g], { name: GOLD.names[g], spec: goldSpec(g) }]));
mkdirSync(resolve(REPORT, '..'), { recursive: true });
writeFileSync(REPORT, `${JSON.stringify({ gold: { ...GOLD, spec: GOLD.spec, alreadyToken: goldIsToken, candidates: goldCandidates }, measuredAt: new Date().toISOString().slice(0, 16).replace('T', ' ') }, null, 1)}
`);

// ---------- 1. the lightness window, solved, with the boundary value refused in its own words ----------
// For each ground: sweep L at the approved hue/chroma and report (a) every L that clears 3.0 as the gate
// compares it (the unrounded number), (b) the window the ROUNDED value claims, and (c) the take.
const lineWindow = (groundHex, groundName) => {
  const exact = [];
  for (let L = 40; L <= 80; L += 0.5) {
    const spec = `oklch(${L}% ${GOLD.C} ${GOLD.H})`;
    exact.push({ L, r: contrastTriple(spec, groundHex), rounded: Math.round(contrastTriple(spec, groundHex) * 100) / 100 });
  }
  const clearsExact = exact.filter((x) => x.r >= BARS.graphic);
  const clearsRounded = exact.filter((x) => x.rounded >= BARS.graphic);
  const goldEnd = clearsExact.filter((x) => x.L >= GOLD.floor);
  return {
    ground: groundName, bar: BARS.graphic,
    windowExact: { lo: goldEnd[0]?.L ?? null, hi: goldEnd.at(-1)?.L ?? null },
    windowRounded: { lo: clearsRounded[0]?.L, hi: clearsRounded.at(-1)?.L },
    boundary: exact.find((x) => x.rounded >= BARS.graphic && x.r < BARS.graphic) ?? null,
    take: goldIsToken ? parseOklch(goldSpec(groundName)).L : (groundName === 'paper' ? 65 : 60),
  };
};
const windows = { paper: lineWindow(TOKENS.paper.spec, 'paper'), ink: lineWindow(TOKENS.ink.spec, 'ink') };

const specOf = (v) => (String(v).startsWith('oklch(') ? v : colourEntry(v).spec);
const isTokenHex = (hex) => { const b = hex2rgb(hex).join(','); return Object.values(TOKENS).some((t) => t.bytes.join(',') === b); };
const CONTROL = ROWS.find((r) => r.control);
if (!CONTROL || CONTROL.slots.length) throw new Error('round27: the control row must repaint nothing, or there is no control anchored to the shipped colouring (D481 §c).');

// The hero and the card draw row C (D483); the tab draws the pair. A row's delta has to be a delta from the
// colouring the surface it is measured on actually ships, so each surface keeps its own base (round 26's lesson).
const heroSpec = (id) => { const s = tabRow(id); return id === CONTROL.id ? { ...s, colours: 'rowC' } : { ...s, base: 'rowC' }; };

// ---------- 2. THE ARITHMETIC: every row, both grounds ----------
const priced = ROWS.map((r) => {
  const row = tabRow(r.id);
  const out = {
    id: r.id, group: r.group, label: r.label, reading: r.reading,
    frame: row.frame, plan: row.colours, goldSlots: r.slots, drawn: markOf(row),
    weight: weightFor(row, frameOf(row), row.floorPx ?? null),
    control: !!r.control, tabOnly: !!r.tabOnly, grounds: {},
  };
  for (const ground of GROUNDS) {
    const plan = colourPlan(row, ground);
    const plate = groundHex(row, ground);
    const paints = LOGO_SLOTS.filter((s) => out.drawn.includes(s)).map((slot) => {
      const name = plan[slot];
      const spec = specOf(name);
      const hex = hexOf(name);
      let nearest = null;
      for (const s of out.drawn) {
        if (s === slot) continue;
        const d = dist(spec, specOf(plan[s])), g = hueGap(spec, specOf(plan[s]));
        if (!nearest || d < nearest.dist) nearest = { slot: s, dist: +d.toFixed(3), hueGap: +g.toFixed(1), sameColour: d < SAME_COLOUR_BAR };
      }
      const nb = nearestBrand(spec, 1)[0];
      const exact = contrastTriple(plate, spec);
      return {
        slot, name, hex, spec, token: goldIsToken || isTokenHex(hex),
        vsPlate: +exact.toFixed(2), vsPlateExact: +exact.toFixed(4),
        clearsGraphic: exact >= BARS.graphic,
        nearestLine: nearest, nearestBrand: nb.brand, brandDist: nb.d, sameAsBrand: nb.d < SAME_COLOUR_BAR,
      };
    });
    out.grounds[ground] = {
      plate, paints,
      distinctPaints: new Set(paints.map((p) => p.hex)).size,
      goldPaint: paints.find((p) => p.name === GOLD.names[ground])?.hex ?? null,
      unadmittedLines: [...new Set(paints.map((p) => p.name).filter((n) => !Object.values(LOGO_COLOURS[ground]).includes(n) && n !== 'paper' && n !== 'ink'))],
      candidates: [...new Set(paints.map((p) => p.hex))].filter((h) => !isTokenHex(h)),
    };
  }
  return out;
});

// ---------- 3. THE TAB: the gate read aloud, and the bytes at four sizes ----------
const runGate = (p) => {
  const res = spawnSync(process.execPath, [FAVICON_GATE, p], { encoding: 'utf8' });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim();
  return {
    path: p, exit: res.status,
    findings: out.split('\n').filter((l) => l.startsWith('FAIL:')).map((l) => l.slice(5).trim()),
    pass: out.split('\n').filter((l) => l.startsWith('PASS:')).join(' ').replace(/^PASS: /, ''),
    headline: out.split('\n')[0] ?? '',
    crash: /^(file:\/\/|Error:|TypeError|ReferenceError)/m.test(out) ? ((out.match(/^Error: .*/m) ?? [out.split('\n')[0]])[0]) : null,
  };
};

const shippedSrc = readFileSync('public/favicon.svg', 'utf8');
const shippedProv = parseProvenance(shippedSrc);
const shippedRow = shippedProv?.row ? tabRow(shippedProv.row) : null;
const shippedRegenerates = !!shippedRow && emitArtifact(shippedRow, shippedProv.ground, shippedProv.pick, shippedProv.ruling) === shippedSrc;
const shippedGate = runGate(resolve('public/favicon.svg'));
// What the shipped document's own geometry says about the dashed arc — the fact the operator's repeated ask is
// about, stated from the bytes rather than from memory.
const shippedDash = /stroke-dasharray="([^"]+)"/.exec(shippedSrc);

const tab = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  const row = { id: r.id, group: r.group, control: r.control, grounds: {} };
  for (const ground of GROUNDS) {
    const spec = tabRow(r.id);
    const w = weightFor(spec, frameOf(spec), spec.floorPx ?? null);
    const svgPath = resolve(TMP, `${r.id}.${ground}.svg`);
    writeFileSync(svgPath, emitArtifact(tabRow(r.id), ground));
    const gHex = groundHex(spec, ground);
    const hexes = [...new Set(markOf(spec).map((s) => hexOf(colourPlan(spec, ground)[s])))].filter((h) => h !== gHex);
    const entry = { ground, artifact: svgPath, weight: w, gate: runGate(svgPath), sizes: {}, survival: [] };
    for (const n of TAB_SIZES) {
      const L = fixtureLayout(spec, n);
      const img = await raster(fixtureSvg(spec, ground, n, w.k), n, gHex);
      entry.sizes[n] = { canvas: L.canvas, ...stats(img, gHex, hexes), features: featureSizes(spec, n, w.k) };
    }
    for (const slot of markOf(spec)) entry.survival.push(await shapeSurvival(spec, ground, 16, w.k, slot));
    row.grounds[ground] = entry;
  }
  tab.push(row);
}

// ---------- 4. THE HERO and THE SHARE CARD, for the rows that repaint the logo ----------
const txt = (args) => {
  try { return execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 180000 }); }
  catch (e) { return { __fail: true, stdout: String(e.stdout ?? ''), stderr: String(e.stderr ?? '') }; }
};
const probeFail = (res) => {
  const all = (res.stdout + res.stderr).trim().split('\n');
  const found = all.filter((l) => /^\s*(FAIL|LOGO GEOMETRY|LOGO PIXELS)/.test(l)).slice(0, 3);
  return found.length ? found.join(' | ') : all.slice(0, 3).join(' | ');
};
const mapFor = (r, ground) => Object.fromEntries(LOGO_SLOTS.map((s) => [s, specOf(colourPlan(heroSpec(r.id), ground)[s])]));

if (WIDTHS.length) {
  rmSync(DIST, { recursive: true, force: true });
  cpSync(resolve('dist/client'), DIST, { recursive: true });
}
const CARD_HTML = resolve('.design/tmp-card.html');
const cardAvailable = existsSync(CARD_HTML);
if (!cardAvailable) console.error('note: .design/tmp-card.html is missing — run `npm run assets:social` and the ink ground will be token arithmetic only');

const painted = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  if (r.tabOnly) continue;
  const row = { id: r.id, paper: [], ink: [] };
  for (const w of WIDTHS) {
    const src = readFileSync(HERO_PAGE, 'utf8');
    writeFileSync(resolve(DIST, 'index.html'), recolourPage(src, mapFor(r, 'paper'), [], TOKENS));
    const h0 = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), '1200']);
    if (h0.__fail) { row.paper.push({ width: w, error: `height probe failed: ${probeFail(h0)}` }); continue; }
    const docH = JSON.parse(h0)?.doc?.scrollHeight;
    const shot = `${TMP}/hero-${r.id}-${w}.png`;
    const rep = `${TMP}/hero-${r.id}-${w}.json`;
    const json = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), String(shotHeight(docH, `round27 ${r.id} @ ${w}`)), shot]);
    if (json.__fail) { row.paper.push({ width: w, error: `measure failed: ${probeFail(json)}` }); continue; }
    writeFileSync(rep, json);
    const j = JSON.parse(json), m = j.marks?.[0];
    const geo = txt([PROBE_GEOMETRY, shot, rep]);
    const px = txt([PROBE_PIXELS, shot, rep, '0', '--json']);
    const pxRec = px.__fail ? null : JSON.parse(px.split('\n').filter((l) => l.startsWith('{')).pop());
    row.paper.push({
      width: w, shot, rep, shapeCount: m?.count ?? null,
      shapes: (m?.shapes ?? []).map((s, i) => ({
        role: labelsFor(0, m?.shapes?.length ?? 0)[i] ?? s.tag, tag: s.tag,
        contrast: s.strokeContrast ?? s.fillContrast, swDevice: s.swDevice,
        hue: hueOfPaint(s.stroke && s.stroke !== 'none' ? s.stroke : s.fill),
      })),
      geometry: geo.__fail ? { fail: true, out: probeFail(geo) } : { ok: true },
      pixels: px.__fail ? { fail: true, out: probeFail(px) } : { ok: true },
      inkPixels: pxRec?.inkPixels ?? null, at30: pxRec?.at30 ?? null,
      at30Pct: pxRec?.inkPixels ? +((100 * pxRec.at30) / pxRec.inkPixels).toFixed(1) : null,
    });
    if (m) await sharp(shot).extract({ left: Math.round(m.x - 6), top: Math.round(m.y - 6), width: Math.round(m.w + 12), height: Math.round(m.h + 12) })
      .png().toFile(`${TMP}/crop-${r.id}-paper-${w}.png`);
  }
  if (cardAvailable) {
    const base = readFileSync(CARD_HTML, 'utf8');
    const f = `${TMP}/card-${r.id}.html`;
    writeFileSync(f, recolourCard(base, mapFor(r, 'ink'), [], TOKENS));
    const png = `${TMP}/card-${r.id}.png`;
    rmSync(png, { force: true });
    const raw = txt(['design/grill/page-measure.mjs', f, 'design/grill/render-measure.js', '1200', '630', png]);
    if (raw.__fail) { row.ink.push({ error: `card measure failed: ${probeFail(raw)}` }); painted.push(row); continue; }
    const rep = `${TMP}/card-${r.id}.json`;
    writeFileSync(rep, raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
    const j = JSON.parse(readFileSync(rep, 'utf8')), m = j.marks?.[0];
    const geo = txt([PROBE_GEOMETRY, png, rep]);
    const px = txt([PROBE_PIXELS, png, rep, '0', '--json']);
    const pxRec = px.__fail ? null : JSON.parse(px.split('\n').filter((l) => l.startsWith('{')).pop());
    row.ink.push({
      shot: png, rep, shapeCount: m?.count ?? null,
      shapes: (m?.shapes ?? []).map((s, i) => ({ role: labelsFor(0, m?.shapes?.length ?? 0)[i] ?? s.tag, contrast: s.strokeContrast ?? s.fillContrast, swDevice: s.swDevice, hue: hueOfPaint(s.stroke && s.stroke !== 'none' ? s.stroke : s.fill) })),
      geometry: geo.__fail ? { fail: true, out: probeFail(geo) } : { ok: true },
      pixels: px.__fail ? { fail: true, out: probeFail(px) } : { ok: true },
      inkPixels: pxRec?.inkPixels ?? null, at30: pxRec?.at30 ?? null,
      at30Pct: pxRec?.inkPixels ? +((100 * pxRec.at30) / pxRec.inkPixels).toFixed(1) : null,
    });
    if (m) await sharp(png).extract({ left: Math.round(m.x - 6), top: Math.round(m.y - 6), width: Math.round(m.w + 12), height: Math.round(m.h + 12) })
      .png().toFile(`${TMP}/crop-${r.id}-ink-1200.png`);
  }
  painted.push(row);
}

// ---------- 5. the record ----------
const report = {
  measuredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  ask: 'operator, 2026-12-02: "In all your variations, you didn\'t change the equator color, and a gold circle with a black equator does not look good. Please try more variations." and "I approve the gold hue you recommend." The same letter repeats the 2026-11-27 favicon ask: "remember that I asked you to remove the dotted line from the favicon renderings."',
  scope: 'Q0 is the gold-free pair plan (the control): the tab drawing before this round shipped. Q1-Q4 put the approved gold on the equator, on the sphere\'s body (ring + both arcs), on the body plus the meridians, and on every drawn line. Q5 is Q2\'s colouring on the tab\'s shape with the dashed far arc not drawn — the row public/favicon.svg now ships. Surfaces: hero on paper (320/640/1240), share card on ink (1200x630), tab on its own plate (16/32/48/64) through scripts/check-favicon.mjs.',
  gold: {
    ...GOLD, spec: GOLD.spec, alreadyToken: goldIsToken,
    bytes: Object.fromEntries(GROUNDS.map((g) => [g, tripleToBytes(parseOklch(goldSpec(g)))])),
    // The shape design/logo-tab.mjs's withRingGold reads: a candidate keyed by name, each carrying its spec.
    // Without it the gate subprocess cannot resolve the name a gold artifact carries and CRASHES instead of
    // reporting its refusal (D502).
    candidates: Object.fromEntries(GROUNDS.map((g) => [GOLD.names[g], { name: GOLD.names[g], spec: goldSpec(g) }])),
    brands: Object.fromEntries(GROUNDS.map((g) => [g, nearestBrand(goldSpec(g), 3)])),
  },
  shipsNothing: goldIsToken
    ? '@theme already declares the gold this round measures; nothing else was changed by this run.'
    : 'no @theme token added, LOGO_COLOURS untouched, public/favicon.svg byte-for-byte unchanged: this round prices, it does not ship (D316).',
  bars: { graphic: BARS.graphic, sameColour: SAME_COLOUR_BAR },
  windows,
  control: {
    row: CONTROL.id,
    derivedFrom: 'the tab control is the gold-free pair plan (row Q0); the tab that SHIPS is row Q5, which regenerates from the instrument byte for byte and is reported beside it under shippedTab. The hero/card control is LOGO_COLOURS (row C) in src/lib/logo.mjs, because the page and the card draw the logo the site ships, not the tab one-paint plan — and that table now paints the gold body (D546)',
    lines: LOGO_COLOURS,
    shippedTab: {
      path: 'public/favicon.svg', provenance: shippedProv,
      regeneratesFromInstrument: shippedRegenerates, gate: shippedGate,
      dashedArcInBytes: shippedDash ? shippedDash[1] : null,
    },
  },
  rows: priced,
  tab,
  painted,
  cardAvailable,
};
mkdirSync(resolve(REPORT, '..'), { recursive: true });
writeFileSync(REPORT, `${JSON.stringify(report, null, 1)}
`);

// ---------- 6. print ----------
console.log(`ROUND 27 — gold on the sphere's body. Bars: graphic ${BARS.graphic} (a line), same-colour ${SAME_COLOUR_BAR} (one paint, not two names).`);
console.log(`Rows: ${ROWS.map((r) => r.id).join(' ')} — Q0 is the gold-free pair plan (the control); Q5 is the row public/favicon.svg ships.`);
console.log(`\n=== THE GOLD ITSELF ===`);
console.log(`approved family: hue ${GOLD.H} chroma ${GOLD.C}; paper ${goldSpec('paper')} (${tripleToBytes(parseOklch(goldSpec('paper'))).join(',')}) / ink ${goldSpec('ink')} (${tripleToBytes(parseOklch(goldSpec('ink'))).join(',')})`);
for (const w of [windows.paper, windows.ink]) {
  console.log(`  ${w.ground} ground: exact >= ${BARS.graphic} runs L ${w.windowExact.lo}-${w.windowExact.hi}; the ROUNDED bar claims ${w.windowRounded.lo}-${w.windowRounded.hi}${w.boundary ? ` — the boundary value L ${w.boundary.L} rounds to ${w.boundary.rounded} but measures ${w.boundary.r}: ON the bar is not OVER it, and a token on a bar is a bar waiting to fail` : ''}. take L ${w.take}`);
}
console.log(`@theme declares --color-${GOLD.names.paper}? ${goldIsToken ? 'YES — the ship has landed' : 'NO — priced as a CANDIDATE this round (D316: declaring a token is the operator\'s act)'}`);

const nb = nearestBrand(GOLD.spec.paper, 3).map((x) => `${x.brand} ${x.d}`).join(', ');
console.log(`brand distance (D88 bar 0.135, same-colour bar ${SAME_COLOUR_BAR}): paper gold nearest ${nb}; ink gold nearest ${nearestBrand(GOLD.spec.ink, 3).map((x) => `${x.brand} ${x.d}`).join(', ')}`);

console.log(`\n=== THE SHIPPED TAB, AS THE CONTROL ===`);
console.log(`public/favicon.svg: row ${shippedProv?.row ?? '(none)'} ground ${shippedProv?.ground ?? '?'} k=${shippedProv?.k ?? '?'}; dashed arc in the bytes: ${shippedDash ? `"${shippedDash[1]}"` : 'none'}`);
console.log(`regenerates byte for byte: ${shippedRegenerates ? 'YES' : 'NO — every tab number below is about a tab the harness cannot reproduce'}`);
console.log(`the gate on it (exit ${shippedGate.exit}): ${shippedGate.headline}`);

for (const r of priced) {
  console.log(`\n${r.id}${r.control ? ' (CONTROL)' : ''} [group ${r.group}] ${r.label}`);
  console.log(`   reading: ${r.reading}`);
  console.log(`   drawn: ${r.drawn.join(', ')} | frame ${r.frame} | k=${r.weight.k}: thinnest stroke ${r.weight.swMin}u = ${+(r.weight.swMin * r.weight.scale).toFixed(2)} device px at ${r.weight.at}px${r.goldSlots.length ? ` | gold on: ${r.goldSlots.join(', ')}` : ''}`);
  for (const ground of GROUNDS) {
    const g = r.grounds[ground];
    console.log(`   ${ground} plate ${g.plate}: ${g.distinctPaints} line paints${g.candidates.length ? `; CANDIDATE colours (not tokens): ${g.candidates.join(', ')}` : ''}${g.unadmittedLines.length ? `; names rule 3 does not admit: ${g.unadmittedLines.join(', ')}` : ''}`);
    for (const p of g.paints)
      console.log(`      ${p.slot.padEnd(7)} ${p.hex} (${p.token ? '--color-' + p.name : 'CANDIDATE ' + p.spec}) vs plate ${p.vsPlateExact} ${p.clearsGraphic ? `>= ${BARS.graphic} OK` : `UNDER ${BARS.graphic}`}  nearest other line ${p.nearestLine.slot} d=${p.nearestLine.dist} ${p.nearestLine.hueGap}deg${p.nearestLine.sameColour ? ' SAME PAINT (D483)' : ''}`);
  }
}

console.log('\n=== THE TAB: the gate read aloud, the bytes at four sizes ===');
for (const t of tab) {
  console.log(`\n${t.id}${t.control ? ' (CONTROL)' : ''}`);
  for (const [ground, e] of Object.entries(t.grounds)) {
    console.log(`  ${ground} k=${e.weight.k}  gate exit ${e.gate.exit}: ${e.gate.crash ? `THE GATE CRASHED: ${e.gate.crash}` : e.gate.headline}`);
    if (e.gate.findings.length) e.gate.findings.forEach((f) => console.log(`     FAIL: ${f}`));
    for (const [n, s] of Object.entries(e.sizes))
      console.log(`     @${String(n).padStart(2)}px box ${s.boxPx} any ${s.anyPx} at/3.0 ${s.at3Px} (${s.coveragePct}%) full ${s.fullPx} max ${s.maxContrast} stroke ${s.features.strokeMinPx}-${s.features.strokeMaxPx} device px${s.features.dashOnPx ? ` dash ${s.features.dashOnPx}/${s.features.dashOffPx} px` : ''}`);
    for (const s of e.survival) console.log(`     alone at 16px: ${s.slot} (${s.drawn}, ${s.swDevice} device px) any ${s.anyPx} at/3.0 ${s.at3Px} full ${s.fullPx}`);
  }
}

const ctrl = painted.find((r) => r.id === CONTROL.id);
const ctrlFail = !ctrl ? ['the control row was not in this run']
  : [...ctrl.paper.filter((p) => p.error).map((p) => `paper ${p.width}: ${p.error}`),
    ...ctrl.paper.filter((p) => !p.error && !p.geometry.ok).map((p) => `paper ${p.width}: logo-geometry FAIL ${p.geometry.out}`),
    ...ctrl.paper.filter((p) => !p.error && !p.pixels.ok).map((p) => `paper ${p.width}: logo-pixels FAIL ${p.pixels.out}`),
    ...ctrl.ink.filter((c) => c.error).map((c) => `card: ${c.error}`),
    ...ctrl.ink.filter((c) => !c.error && !c.geometry?.ok).map((c) => `card: logo-geometry FAIL ${c.geometry?.out}`)];
if (painted.length) {
  console.log('\n=== THE HERO and THE CARD ===');
  console.log(`CONTROL row ${CONTROL.id}: ${ctrlFail.length ? `${ctrlFail.join('; ')} — THE MUTATION IS BROKEN` : 'passes logo-geometry and logo-pixels at every width and on the card.'}`);
  for (const row of painted) {
    console.log(`\n${row.id}${row.id === CONTROL.id ? ' (CONTROL)' : ''}`);
    for (const p of row.paper) {
      if (p.error) { console.log(`  paper ${p.width}: ${p.error}`); continue; }
      console.log(`  paper ${String(p.width).padStart(4)}  shapes ${p.shapeCount}  ink ${p.inkPixels} px  at/3.0 ${p.at30} (${p.at30Pct}%)  geometry ${p.geometry.ok ? 'PASS' : 'FAIL'}  pixels ${p.pixels.ok ? 'PASS' : 'FAIL'}`);
      console.log(`          ${p.shapes.map((s) => `${s.role} ${s.contrast}@${s.swDevice}px h${s.hue}`).join(' | ')}`);
      if (!p.geometry.ok) console.log(`          GEOMETRY: ${p.geometry.out}`);
      if (!p.pixels.ok) console.log(`          PIXELS: ${p.pixels.out}`);
    }
    for (const c of row.ink) {
      if (c.error) { console.log(`  ink: ${c.error}`); continue; }
      console.log(`  card        shapes ${c.shapeCount}  ink ${c.inkPixels} px  at/3.0 ${c.at30} (${c.at30Pct}%)  geometry ${c.geometry?.ok ? 'PASS' : 'FAIL'}`);
      console.log(`          ${c.shapes.map((s) => `${s.role} ${s.contrast}@${s.swDevice}px h${s.hue}`).join(' | ')}`);
    }
  }
}

const broke = painted.some((r) => r.paper.some((p) => p.error) || r.ink.some((c) => c.error))
  || ctrlFail.length > 0
  || (painted.length > 0 && !painted.find((r) => r.id === CONTROL.id))
  || (cardAvailable && painted.some((r) => !r.ink.length))
  || !cardAvailable
  || !shippedRegenerates
  || shippedGate.exit !== 0;
console.log(`\nwrote ${REPORT}${SUBSET ? ' (SUBSET run — the tracked record was NOT overwritten)' : ''}; crops in ${TMP}/crop-<id>-<ground>-<w>.png, artifacts in ${TMP}/<id>.<ground>.svg`);
if (broke) { console.error('MACHINERY: a row failed to measure, the card document is missing, the shipped tab does not regenerate, or the shipped tab does not pass its own gate'); process.exit(1); }
console.log(goldIsToken ? 'GOLD IS ALREADY A TOKEN: this round measured the shipped gold body (D546) and the variants against it; the run itself wrote no token and changed no shipped file.' : 'NOTHING SHIPPED: no @theme token was added, LOGO_COLOURS is untouched, public/favicon.svg is the same bytes it was.');
