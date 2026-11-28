#!/usr/bin/env node
// round26.mjs — grill round 26: the EQUATOR'S COLOUR, and the ABBREVIATED MARK. PRICED, not applied (2026-11-27).
//
//   npm run round26                     # every row, both grounds; writes design/grill/round26/report.json
//   npm run round26 -- --only A1,B1     # a subset (writes a SUBSET record to .design/, never the tracked one)
//   npm run round26 -- --widths 640     # a narrower hero width set (same guard: a subset record)
//
// THE LETTER THIS ROUND ANSWERS (operator, 2026-11-27), three asks in one sentence-pair:
//   (1) "produce variations of the logo with the equator with different colors"
//   (2) "remove the hidden side of the equator from the favicon"
//   (3) "alternatively ... the two curved lines from the equator to the north pole [in] primary colors, and make
//       the right-angle marks the same color as the north pole indicator. The favicon, then, can be just the
//       north-pole mark, the right-angle indicators, and the curved triangular slice they enclose"
// Each ask is a different KIND of change, so each gets its own row group (E/P/A/B in
// design/grill/round26-options.mjs), and every row is measured three ways: as TOKEN ARITHMETIC on both grounds,
// as PIXELS in the hero and on the share card, and as BYTES in the tab run through `scripts/check-favicon.mjs`.
//
// WHY A ROUND AND NOT A SHIP. Colour is operator-ratified (D316) and the tab's framing is an operator pick
// (ToDo 36, D498). This round prints the token each candidate costs and the gate's own words when it refuses, and
// ships nothing but its own record (D479: a printed refusal is a decision the operator can make; a refusal worked
// around is a decision the delegate made).
//
// WHY THE TAB HALF IS THE HARD HALF. At 16 device px the mark's 1.4u meridian stroke is a fraction of a pixel
// unless the framing solves a weight, and a FILLED REGION changes which bar applies: a line is held to 3.0 (D101),
// a region to the LAYER bar 1.35 (design/logo-faces.mjs), and a name drawn ON a region must clear 3.0 against that
// region, not only against the plate. `check:favicon`'s rule 3 was re-derived for exactly this (S118): its "is
// this a colour the logo names?" table test keys the eight drawn SHAPES, so asking it of a fill refuses a
// legitimate mark. Every row records what the gate says, verbatim, including the rows the gate refuses.
//
// A round, not a gate (D269): it prints numbers and never a product verdict, so in `verify` it would cost a build
// and a browser for no verdict. It DOES exit 1 when the machinery itself broke — a control that cannot reproduce
// the shipped artifact, a row that fails to measure, a card document that is missing.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { LOGO_SLOTS, LOGO_COLOURS } from '../src/lib/logo.mjs';
import { paletteTokens, colourEntry } from './palette-tokens.mjs';
import { contrastTriple, BARS, hueGap, nearestBrand, SAME_COLOUR_BAR, dist } from './grill/okcolor.mjs';
import { ROWS, TAB_SIZES, FACE_LAYER_BAR, FACE_LINE_BAR } from './grill/round26-options.mjs';
import { recolourPage, recolourCard, labelsFor, hueOfPaint } from './grill/paint-logo.mjs';
import { distState, staleLine } from './dist-fresh.mjs';
import { shotHeight } from './grill/shot-height.mjs';
import { probePath } from './probe-path.mjs';
import { linesOnFace, faceBy } from './logo-faces.mjs';
import {
  frameOf, weightFor, fixtureSvg, fixtureLayout, raster, stats, featureSizes, shapeSurvival,
  hexOf, groundHex, colourPlan, fillColour, emitArtifact, tabRow, parseProvenance, withSolvedGold,
  markOf, fillOf, contrastRGB, hex2rgb,
} from './logo-tab.mjs';

const PROBE_GEOMETRY = probePath(import.meta.url, 'logo-geometry.mjs');
const PROBE_PIXELS = probePath(import.meta.url, 'logo-pixels.mjs');
// The tab gate is run as a SUBPROCESS, never reimplemented here (D496: a bare filename in a spawn array resolves
// against the process cwd, not against the script that wrote it).
const FAVICON_GATE = probePath(import.meta.url, 'scripts/check-favicon.mjs');

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? d : d; };
const WIDTHS = flag('widths', '320,640,1240').split(',').map(Number);
const ONLY = flag('only', null)?.split(',').map((s) => s.trim().toUpperCase());
const SUBSET = ONLY != null || WIDTHS.join(',') !== '320,640,1240';

const TMP = '.design/tmp-round26';
const DIST = resolve(TMP, 'dist');
mkdirSync(TMP, { recursive: true });

// ---------- 0. guards ----------
const ST = distState();
if (!ST.fresh && !ST.allowed) { console.error(`round26: ${staleLine(ST)}`); process.exit(1); }
const TOKENS = paletteTokens();
// A paint is either a declared token or a CANDIDATE a gold round declared. Both go through `colourEntry`, so a
// candidate's bytes come from the same oklch->bytes path a token's do (D485).
const specOf = (v) => (String(v).startsWith('oklch(') ? v : colourEntry(v).spec);
// A hex is a TOKEN hex when some @theme colour renders to exactly those bytes. Comparing a hex string to a byte
// array is the trap this function exists to avoid: `#17130c` and `23,19,12` are the same colour and a naive
// comparison calls the shipped ink a CANDIDATE (@caught 2026-11-27 by this round's first run, which listed the
// plate itself as a candidate colour).
const isTokenHex = (hex) => { const b = hex2rgb(hex).join(','); return Object.values(TOKENS).some((t) => t.bytes.join(',') === b); };
const CONTROL = ROWS.find((r) => r.id === 'E0');
if (!CONTROL || (CONTROL.paint?.length ?? 0)) throw new Error('round26: row E0 must repaint nothing, or there is no control anchored to the shipped colouring (D481 §c).');

// THE CONTROL IS TWO DIFFERENT DOCUMENTS, AND NAMING ONE FOR BOTH IS A FALSE CLAIM (@caught 2026-11-27 by this
// round's first run: planting the TAB's control — the pair plan, every line one ink — on the HERO made
// logo-geometry refuse it before it measured anything, "the surface line (23,19,12) and the accent (23,19,12) are
// 0.0 degrees apart ... Two roles that paint the same colour are the same role". The tab at 16 px legitimately
// carries one paint (D498); the hero at 320-1240 px carries row C. A row's delta has to be a delta from the
// colouring the surface it is measured on actually ships, so each surface keeps its own base.
const heroSpec = (id) => { const s = withSolvedGold(tabRow(id)); return id === CONTROL.id ? { ...s, colours: 'rowC' } : { ...s, base: 'rowC' }; };

// A row that drops a shape or fills a face is a TAB-only figure: the hero draws the whole table, so planting such a
// row on the hero would measure a logo the site never draws. A row that repaints slots repaints the logo wherever
// it is drawn, so it is measured on the hero and on the card as well.
const isShapeRow = (r) => r.mark != null || r.fill != null;

// ---------- 1. THE ARITHMETIC: every row, both grounds ----------
const priced = ROWS.map((r) => {
  const row = withSolvedGold(tabRow(r.id));   // E4 paints round 24's gold candidates; they must be declared
  const out = {
    id: r.id, group: r.group, label: r.label, reading: r.reading,
    frame: row.frame, plan: row.colours, drawn: markOf(row), filled: fillOf(row),
    weight: weightFor(row, frameOf(row), row.floorPx ?? null),
    control: r.id === CONTROL.id,
    tabOnly: isShapeRow(r),
    grounds: {},
  };
  for (const ground of ['paper', 'ink']) {
    const plan = colourPlan(row, ground);
    const plate = groundHex(row, ground);
    const fillHexes = fillOf(row).map(() => hexOf(fillColour(row, ground)));
    const lineHexes = [...new Set(out.drawn.map((s) => hexOf(plan[s])))];
    const paints = out.drawn.map((slot) => {
      const name = plan[slot];
      const spec = specOf(name);
      const hex = hexOf(name);
      let nearest = null;
      for (const s of out.drawn) {
        if (s === slot) continue;
        const oSpec = specOf(plan[s]);
        const d = dist(spec, oSpec), g = hueGap(spec, oSpec);
        if (!nearest || d < nearest.dist) nearest = { slot: s, dist: +d.toFixed(3), hueGap: +g.toFixed(1), sameColour: d < SAME_COLOUR_BAR };
      }
      const nb = nearestBrand(spec, 1)[0];
      return {
        slot, name, hex, spec,
        vsPlate: +contrastTriple(plate, spec).toFixed(2),
        clearsGraphic: contrastTriple(plate, spec) >= BARS.graphic,
        // A name drawn ON a region must be readable ON that region. A line painted in its region's own colour is
        // ONE paint, not two things to measure (Byrne, D481), so that pair is skipped, not passed.
        onFill: fillOf(row).map((face, i) => ({ face, fillHex: fillHexes[i] }))
          .filter((x) => dist(x.fillHex, hex) >= SAME_COLOUR_BAR)
          .map((x) => ({ face: x.face, fillHex: x.fillHex, vsFill: +contrastRGB(hex2rgb(x.fillHex), hex2rgb(hex)).toFixed(2), clears: contrastRGB(hex2rgb(x.fillHex), hex2rgb(hex)) >= FACE_LINE_BAR })),
        nearestLine: nearest, nearestBrand: nb.brand, brandDist: nb.d, sameAsBrand: nb.d < SAME_COLOUR_BAR,
      };
    });
    const fills = fillOf(row).map((face) => {
      const hex = hexOf(fillColour(row, ground));
      return {
        face, term: faceBy(face).term, hex, token: fillColour(row, ground), declaredToken: isTokenHex(hex),
        vsPlate: +contrastRGB(hex2rgb(plate), hex2rgb(hex)).toFixed(2),
        clearsLayer: contrastRGB(hex2rgb(plate), hex2rgb(hex)) >= FACE_LAYER_BAR,
        linesOnIt: linesOnFace(face).filter((s) => out.drawn.includes(s)),
      };
    });
    out.grounds[ground] = {
      plate, paints, fills,
      distinctPaints: new Set([...lineHexes, ...fillHexes]).size,
      // Rule 3 of the tab gate admits a LINE only from LOGO_COLOURS[ground] or the two surface tokens.
      unadmittedLines: [...new Set(paints.map((p) => p.name).filter((n) => !Object.values(LOGO_COLOURS[ground]).includes(n) && n !== 'paper' && n !== 'ink'))],
      candidates: [...new Set([...lineHexes, ...fillHexes])].filter((h) => !isTokenHex(h)),
    };
  }
  return out;
});

// ---------- 2. THE TAB: the gate's own words, and the pixels at four sizes ----------
const runGate = (p) => {
  const res = spawnSync(process.execPath, [FAVICON_GATE, p], { encoding: 'utf8' });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim();
  return {
    path: p, exit: res.status,
    findings: out.split('\n').filter((l) => l.startsWith('FAIL:')).map((l) => l.slice(5).trim()),
    pass: out.split('\n').filter((l) => l.startsWith('PASS:')).join(' ').replace(/^PASS: /, ''),
    headline: out.split('\n')[0] ?? '',
    // If the gate CRASHED rather than reported, the first line is a source location and says nothing; keep the
    // `Error:` line too so the record states what the instrument refused to do (D502 applied to a stack).
    crash: /^(file:\/\/|Error:|TypeError|ReferenceError)/m.test(out) ? ((out.match(/^Error: .*/m) ?? [out.split('\n')[0]])[0]) : null,
  };
};

const shippedSrc = readFileSync('public/favicon.svg', 'utf8');
const shippedProv = parseProvenance(shippedSrc);
// THE CONTROL IS DERIVED FROM THE SHIPPED BYTES, NOT NAMED IN THIS FILE. Round 24 hardcoded row T1 as the
// incumbent and went red the moment the shipped tab was any other row (D481 §c: a control typed by hand is a
// claim, and a claim about a file that has changed is a false claim).
const shippedRow = shippedProv?.row ? tabRow(shippedProv.row) : null;
const shippedRegenerates = !!shippedRow && emitArtifact(shippedRow, shippedProv.ground, shippedProv.pick, shippedProv.ruling) === shippedSrc;
const shippedGate = runGate(resolve('public/favicon.svg'));
const gateRulePhrase = (shippedGate.pass?.match(/\(([^()]*\brules\b[^()]*)\)/) ?? [null, 'every rule the gate lists'])[1];

const tab = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  const row = { id: r.id, group: r.group, control: r.control, grounds: {} };
  for (const ground of ['ink', 'paper']) {
    const spec = withSolvedGold(tabRow(r.id));
    const w = weightFor(spec, frameOf(spec), spec.floorPx ?? null);
    const svgPath = resolve(TMP, `${r.id}.${ground}.svg`);
    writeFileSync(svgPath, emitArtifact(tabRow(r.id), ground));
    const gHex = groundHex(spec, ground);
    const hexes = [...new Set([...markOf(spec).map((s) => hexOf(colourPlan(spec, ground)[s])), ...fillOf(spec).map(() => hexOf(fillColour(spec, ground)))])].filter((h) => h !== gHex);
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

// ---------- 3. THE HERO and THE SHARE CARD, for the rows that repaint the logo ----------
const txt = (args) => {
  try { return execFileSync(process.execPath, args, { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 180000 }); }
  catch (e) { return { __fail: true, stdout: String(e.stdout ?? ''), stderr: String(e.stderr ?? '') }; }
};
// A measured FAILURE keeps the probe's own words (D502): an empty `out` makes a failure unexplainable.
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
if (!cardAvailable) console.error('note: .design/tmp-card.html is missing — run `npm run assets:social` (then `npm run build`) and the ink hero ground will be token arithmetic only');

const painted = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  if (r.tabOnly) continue;            // a tab-only figure cannot be planted on the hero
  const row = { id: r.id, paper: [], ink: [] };
  for (const w of WIDTHS) {
    const src = readFileSync(resolve('dist/client/index.html'), 'utf8');
    writeFileSync(resolve(DIST, 'index.html'), recolourPage(src, mapFor(r, 'paper'), [], TOKENS));
    const h0 = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), '1200']);
    if (h0.__fail) { row.paper.push({ width: w, error: `height probe failed: ${probeFail(h0)}` }); continue; }
    const docH = JSON.parse(h0)?.doc?.scrollHeight;
    const shot = `${TMP}/hero-${r.id}-${w}.png`;
    const rep = `${TMP}/hero-${r.id}-${w}.json`;
    const json = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), String(shotHeight(docH, `round26 ${r.id} @ ${w}`)), shot]);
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

// ---------- 4. the record ----------
const report = {
  measuredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  ask: 'operator, 2026-11-27: "produce variations of the logo with the equator with different colors, and remove the hidden side of the equator from the favicon"; "alternatively, prioritize using primary colors to represent the two curved lines from the equator to the north pole, and make the right-angle marks the same color as the north pole indicator. The favicon, then, can be just the north-pole mark, the right-angle indicators, and the curved triangular slice they enclose and remove the full circle and sphere from the favicon for this abbreviated version of the logo."',
  scope: 'E = the equator arcs in another colour on the logo as drawn; P = meridians in one hue, marks+pole in another; B = the sphere with the hidden arc not drawn; A = the abbreviated mark: pole dot, two meridians, two right-angle marks, the slice they enclose filled, no ring, no sphere. Surfaces: hero on paper (320/640/1240), share card on ink (1200x630), tab on its own plate (16/32/48/64) through scripts/check-favicon.mjs. Rows with a `mark` or `fill` are TAB-only figures and are not planted on the hero.',
  shipsNothing: 'colour is operator-ratified (D316). This round adds no @theme token, changes no LOGO_COLOURS entry and writes no byte to public/favicon.svg; the pick is the Operator ToDo named in .notes/NEXT.md.',
  bars: { graphic: BARS.graphic, sameColour: SAME_COLOUR_BAR, regionLayer: FACE_LAYER_BAR, lineOnRegion: FACE_LINE_BAR },
  control: {
    row: CONTROL.id,
    derivedFrom: 'the tab control is the shipped pair plan (public/favicon.svg regenerates from it byte for byte); the hero/card control is LOGO_COLOURS (row C) in src/lib/logo.mjs, because the page and the card draw the logo the site ships, not the tab one-paint plan',
    lines: LOGO_COLOURS,
    shippedTab: { path: 'public/favicon.svg', provenance: shippedProv, regeneratesFromInstrument: shippedRegenerates, gate: shippedGate },
  },
  rows: priced,
  tab,
  painted,
  cardAvailable,
};
const REPORT = SUBSET ? `${TMP}/report-subset.json` : 'design/grill/round26/report.json';
mkdirSync(resolve(REPORT, '..'), { recursive: true });
writeFileSync(REPORT, JSON.stringify(report, null, 1) + '\n');

// ---------- 5. print ----------
console.log(`ROUND 26 — the equator's colour and the abbreviated mark. Bars: graphic ${BARS.graphic} (a line), layer ${FACE_LAYER_BAR} (a region), same-colour ${SAME_COLOUR_BAR} (one paint, not two).`);
console.log(`Rows: ${ROWS.map((r) => r.id).join(' ')} — E0 is the shipped colouring (the control). Nothing here ships: colour is operator-ratified (D316).`);
console.log(`\n=== THE SHIPPED TAB, AS THE CONTROL ===`);
console.log(`public/favicon.svg provenance: row ${shippedProv?.row ?? '(none — hand-typed)'} ground ${shippedProv?.ground ?? '?'} weight k=${shippedProv?.k ?? '?'}, pick ${shippedProv?.pick ?? 'none'}`);
console.log(`regenerates from design/logo-tab.mjs byte for byte: ${shippedRegenerates ? 'YES — this round measures the tab that ships' : 'NO — the shipped bytes are not the output of the instrument, so every tab number below is about a tab the harness cannot reproduce'}`);
console.log(`the gate on it (exit ${shippedGate.exit}): ${shippedGate.headline}`);

for (const r of priced) {
  console.log(`\n${r.id}${r.control ? ' (CONTROL — the shipped colouring, nothing repainted)' : ''} [group ${r.group}] ${r.label}`);
  console.log(`   reading: ${r.reading}`);
  console.log(`   drawn: ${r.drawn.join(', ')}${r.filled.length ? ` | filled face: ${r.filled.join(', ')}` : ''} | frame ${r.frame} | k=${r.weight.k}: thinnest stroke ${r.weight.swMin}u = ${+(r.weight.swMin * r.weight.scale).toFixed(2)} device px at ${r.weight.at}px, widest ${r.weight.swMax}u = ${+(r.weight.swMax * r.weight.scale).toFixed(2)} device px`);
  for (const ground of ['paper', 'ink']) {
    const g = r.grounds[ground];
    console.log(`   ${ground} plate ${g.plate}: ${g.distinctPaints} paints besides the plate${g.candidates.length ? `; CANDIDATE colours (not tokens): ${g.candidates.join(', ')}` : ''}${g.unadmittedLines.length ? `; line names rule 3 does not admit: ${g.unadmittedLines.join(', ')}` : ''}`);
    for (const f of g.fills)
      console.log(`      fill ${f.face} (${f.term}) ${f.hex}${f.declaredToken ? ` (--color-${f.token})` : ' [CANDIDATE, not a token]'} vs plate ${f.vsPlate} ${f.clearsLayer ? `>= ${FACE_LAYER_BAR} OK` : `UNDER ${FACE_LAYER_BAR} — the eye cannot separate it from the ground`}`);
    for (const p of g.paints) {
      console.log(`      ${p.slot.padEnd(7)} ${p.hex} (--color-${p.name}) vs plate ${p.vsPlate} ${p.clearsGraphic ? `>= ${BARS.graphic} OK` : `UNDER ${BARS.graphic}`}  nearest other drawn part ${p.nearestLine.slot} d=${p.nearestLine.dist} hue gap ${p.nearestLine.hueGap}°${p.nearestLine.sameColour ? ' SAME PAINT (D316)' : ''}`);
      for (const o of p.onFill) console.log(`          drawn on ${o.face} (${o.fillHex}): ${o.vsFill} ${o.clears ? `>= ${FACE_LINE_BAR} OK` : `UNDER ${FACE_LINE_BAR}`}`);
    }
  }
}

console.log('\n=== THE TAB: the gate read aloud, the pixels at four sizes ===');
for (const t of tab) {
  console.log(`\n${t.id}${t.control ? ' (CONTROL)' : ''}`);
  for (const [ground, e] of Object.entries(t.grounds)) {
    console.log(`  ${ground} k=${e.weight.k}  gate exit ${e.gate.exit}: ${e.gate.crash ? `THE GATE CRASHED: ${e.gate.crash}` : e.gate.headline}`);
    if (e.gate.findings.length) e.gate.findings.forEach((f) => console.log(`     FAIL: ${f}`));
    else console.log(`     ${gateRulePhrase}`);
    for (const [n, s] of Object.entries(e.sizes))
      console.log(`     @${String(n).padStart(2)}px box ${s.boxPx} any ${s.anyPx} at/3.0 ${s.at3Px} (${s.coveragePct}%) full ${s.fullPx} max ${s.maxContrast} stroke ${s.features.strokeMinPx}-${s.features.strokeMaxPx} device px`);
    for (const s of e.survival) console.log(`     alone at 16px: ${s.slot} (${s.drawn}, ${s.swDevice} device px) any ${s.anyPx} at/3.0 ${s.at3Px} full ${s.fullPx}`);
  }
}

// The control verdict is computed OUTSIDE the print block: the exit-code test below needs it whether or not
// any row was painted this run, and a `const` declared inside the block is invisible at line 376 (@caught
// 2026-11-27 by the second full run of this round, which exited 1 with `ctrlFail is not defined`).
const ctrl = painted.find((r) => r.id === CONTROL.id);
const ctrlFail = !ctrl ? ['the control row was not in this run']
    : [...ctrl.paper.filter((p) => p.error).map((p) => `paper ${p.width}: ${p.error}`),
      ...ctrl.paper.filter((p) => !p.error && !p.geometry.ok).map((p) => `paper ${p.width}: logo-geometry FAIL ${p.geometry.out}`),
      ...ctrl.paper.filter((p) => !p.error && !p.pixels.ok).map((p) => `paper ${p.width}: logo-pixels FAIL ${p.pixels.out}`),
      ...ctrl.ink.filter((c) => c.error).map((c) => `card: ${c.error}`),
      ...ctrl.ink.filter((c) => !c.error && !c.geometry?.ok).map((c) => `card: logo-geometry FAIL ${c.geometry?.out}`)];
if (painted.length) {
  console.log('\n=== THE HERO and THE CARD, for the rows that repaint the logo ===');
  console.log(`CONTROL row ${CONTROL.id}: ${ctrlFail.length ? `${ctrlFail.join('; ')} — THE MUTATION IS BROKEN: the shipped colouring does not reproduce itself, so no price in this round is trustworthy.` : 'passes logo-geometry and logo-pixels at every width and on the card. Every row above is a delta from this measured line.'}`);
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
      console.log(`  card        shapes ${c.shapeCount}  ink ${c.inkPixels} px  at/3.0 ${c.at30} (${c.at30Pct}%)  geometry ${c.geometry?.ok ? 'PASS' : 'FAIL'}  pixels ${c.pixels?.ok ? 'PASS' : 'FAIL'}`);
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
console.log(`\nwrote ${REPORT}${SUBSET ? ' (SUBSET run — the tracked record at design/grill/round26/report.json was NOT overwritten)' : ''}; crops in ${TMP}/crop-<id>-<ground>-<w>.png, artifacts in ${TMP}/<id>.<ground>.svg`);
if (broke) {
  console.error('MACHINERY: a row failed to measure, the card document is missing, the shipped tab does not regenerate from the instrument, or the shipped tab does not pass its own gate — the numbers above are incomplete');
  process.exit(1);
}
console.log('GOLD/EQUATOR/PRIMARY COLOURS ARE NOT SHIPPED: no @theme token was added, LOGO_COLOURS is untouched, public/favicon.svg is the same bytes it was.');
