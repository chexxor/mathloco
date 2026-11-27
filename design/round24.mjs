#!/usr/bin/env node
// round24.mjs — grill round 24: the GOLD PRICE on the logo's LINES, PRICED, not applied (2026-11-26).
//
//   node design/round24.mjs                    # every row, both grounds, three hero widths, the card, the tab
//   node design/round24.mjs --only G1,H1       # a subset (writes a SUBSET record to .design/, never the tracked one)
//   node design/round24.mjs --widths 640       # a narrower width set (same guard: a subset record)
//
// WHY THIS ROUND EXISTS. The operator's answer to Operator ToDo 35 (2026-11-26) closed the FACE question
// — "(b) refuse a face", no region ships — and opened a different one in the same sentence:
//   "I'd like the globe circle to be gold, though."  …  "Applies to every surface, yes."
// The globe's circle is the **ring**: a LINE. A line is held to the graphic bar (3.0, D101), not to a region's
// 1.35, and "every surface" names three documents, not one: the hero (paper ground), the share card (ink ground)
// and the tab (its own plate, `check:favicon`'s nine rules). So a gold that clears the hero and dies at 16 px is
// not an option, it is a defect, and the only way to know is to measure all three.
//
// WHY A ROUND AND NOT A HEX. `@theme` declares **no gold**: D316 retired the name `gold`, and the site's warm
// role is `--color-accent` at hue 35.7. So "make the circle gold" cannot be executed by editing one file — it
// needs a token, and a token needs a colour that survives every bar on every ground at every size. That is
// arithmetic, and arithmetic that has not been run is a guess (D479). Colour is operator-ratified (D316), so this
// round prices, prints the token each candidate would cost, and ships NOTHING.
//
// THE FIVE THINGS IT PRICES:
//   THE WINDOW. Per hue/chroma pair, per ground, the lightness band in which the line clears the graphic bar
//   against its ground, printed with its edges next to the gold-ness floor (L 60, round 21's stated judgement,
//   not a ratified bar). Where the floor and the bar point opposite ways — which they do on paper — the overlap
//   is a few tenths of a lightness wide, and that overlap IS the answer to "can it be gold at all".
//   THE NOTATION PRICE. Byrne's device is that a line's colour is its NAME (D481). Repainting the ring in a
//   colour another line already wears makes those two lines read as one kind of line, so every row prints its
//   nearest neighbour in hue and in OKLab distance, against D316's 0.05 same-colour bar and the 30 degree
//   tolerance the logo probe itself uses to tell shapes apart.
//   THE TOKEN PRICE. A candidate goes through `palette-tokens.declareCandidate` — the same token→bytes path a
//   shipped token takes, and it refuses a name that shadows a declared token (D485's unit trap, D316's rule that
//   inventing a token is the operator's act). Every row states how many new tokens it costs and names them.
//   THE PIXELS. Token arithmetic cannot see a half-covered blend, so each row is planted in a COPY of the built
//   page and measured by the probes `check:logo` runs, at 320/640/1240, plus the card at 1200x630.
//   THE TAB, AND THE GATE READING IT. `design/logo-tab.mjs` generates the artifact in the framing the operator
//   already picked (row T1, D498) and `scripts/check-favicon.mjs` is run on it as a subprocess, with its verdict
//   recorded VERBATIM. As the gate stands its rule 3 admits only lines `LOGO_COLOURS` names, so a gold ring is
//   REFUSED — and that refusal is the price of shipping, printed rather than edited away (D479).
//
// THE CONTROL IS THE ARTIFACT, NOT A DESCRIPTION (D481 §c, D501). The hero control row paints exactly
// `LOGO_COLOURS`; the tab control is the bytes in `public/favicon.svg`, plus the artifact this round's framing
// regenerates, which must be a substring of those bytes. If the control does not pass its own probes the round
// exits 1: a mutation that cannot reproduce the artifact measures nothing.
//
// A round, not a gate (D269's reason, same class as round 21/22/23 and check:area): it prints numbers and never a
// verdict, so in `verify` it would cost a build and a browser for no verdict. It DOES exit 1 when the machinery
// itself broke, and a `--only` subset never overwrites the tracked record (D486).
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { LOGO_SLOTS, LOGO_COLOURS } from '../src/lib/logo.mjs';
import { paletteTokens, declareCandidate } from './palette-tokens.mjs';
import { contrastTriple, BARS, hueGap, nearestBrand, SAME_COLOUR_BAR, dist } from './grill/okcolor.mjs';
import { ROWS, TAB_BASE, TAB_SIZES, PROPOSED_TOKEN, GOLD_FAMILY, GOLD_HUES, GOLD_CHROMAS, GOLD_L_FLOOR, familyOf, candidateName } from './grill/round24-options.mjs';
import { recolourPage, recolourCard, labelsFor, hueOfPaint } from './grill/paint-logo.mjs';
import { distState, staleLine } from './dist-fresh.mjs';
import { shotHeight } from './grill/shot-height.mjs';
import { probePath } from './probe-path.mjs';
import {
  frameOf, weightFor, artifactSvg, fixtureSvg, fixtureLayout, raster, stats, featureSizes, shapeSurvival,
  hexOf, groundHex, colourPlan, emitArtifact, tabRow, WARM_TOKEN,
} from './logo-tab.mjs';

const PROBE_GEOMETRY = probePath(import.meta.url, 'logo-geometry.mjs');
const PROBE_PIXELS = probePath(import.meta.url, 'logo-pixels.mjs');
// The tab gate is run as a SUBPROCESS, never reimplemented here, and named by a path (D496): a bare filename in a
// spawn array resolves against the process cwd, not against the script that wrote it.
const FAVICON_GATE = probePath(import.meta.url, 'scripts/check-favicon.mjs');

const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? d : d; };
const WIDTHS = flag('widths', '320,640,1240').split(',').map(Number);
const ONLY = flag('only', null)?.split(',').map((s) => s.trim().toUpperCase());
const FULL_WIDTHS = '320,640,1240';
const SUBSET = ONLY != null || WIDTHS.join(',') !== FULL_WIDTHS;

const TMP = '.design/tmp-round24';
const DIST = resolve(TMP, 'dist');
mkdirSync(TMP, { recursive: true });

// ---------- 0. guards ----------
const ST = distState();
if (!ST.fresh && !ST.allowed) { console.error(`round24: ${staleLine(ST)}`); process.exit(1); }
const TOKENS = paletteTokens();
const tok = (name) => {
  const t = TOKENS[name];
  if (!t) throw new Error(`round24: --color-${name} is not declared in src/styles/global.css. Options: ${Object.keys(TOKENS).join(', ')}`);
  return t;
};
const GROUNDS = { paper: tok('paper'), ink: tok('ink') };

// The CONTROL row is the one that repaints nothing, and the guard is that the shipped table is what it paints.
const CONTROL = ROWS.find((r) => r.control);
if (!CONTROL || CONTROL.slots.length) throw new Error('round24: no row repaints nothing, so there is no control anchored to the shipped colouring (D481 §c).');

// ---------- 1. THE WINDOW: what lightness of a gold line survives the graphic bar, per ground ----------
// `take` follows round 23's GOLD_ROLES for a LINE: on paper the bar wants depth and gold-ness wants lightness, so
// the round takes the PALEST legal lightness (the most gold-shaped colour the bar allows); on ink the bar wants
// lightness and the binding end is the other one, so it takes the DEEPEST legal at or above the floor. The search
// space has ONE home (round23-options, re-exported by round22-options and again here), so a fourth gold with a
// fourth arithmetic cannot appear beside the first three.
const LINE_BAR = BARS.graphic;
function lineWindow(H, C, ground, bar = LINE_BAR) {
  const ok = [];
  for (let L = 1; L <= 99; L += 0.5) if (contrastTriple(`oklch(${L}% ${C} ${H})`, GROUNDS[ground].spec) >= bar) ok.push(L);
  if (!ok.length) return null;
  const lo = ok[0], hi = ok.at(-1);
  const goldLo = Math.max(lo, GOLD_L_FLOOR);
  const reachGold = goldLo <= hi;
  const take = ground === 'paper' ? hi : goldLo;
  return {
    lo, hi, n: ok.length,
    gold: reachGold ? { lo: goldLo, hi } : null,
    take,
    takeWhy: ground === 'paper'
      ? (reachGold ? `L ${hi} — the PALEST lightness that still clears ${bar} against paper, i.e. the most gold-shaped colour the bar allows (the gold-ness floor L ${GOLD_L_FLOOR} sits inside the window at ${goldLo})`
        : `L ${hi} — the pale end of the window: the floor L ${GOLD_L_FLOOR} is OUT of reach at this hue/chroma on paper, so this reads as ochre/olive, not gold`)
      : `L ${goldLo} — the DEEPEST lightness at or above the gold-ness floor (the window runs to ${lo}; the floor ${GOLD_L_FLOOR} is the binding end on a dark ground)`,
  };
}
// Every hue/chroma pair the space offers, priced on both grounds, so the record answers "is there a gold this row
// did not paint?" with arithmetic instead than with a claim.
// The hue/chroma pairs the rows actually paint, deduplicated. (`familyOf` answers null for the control and for the
// warm row, and a null family is not a colour to solve — an earlier draft kept `{}` in this list through a
// truthiness filter and every window came back `oklch(1% undefined undefined)` @caught 2026-11-26 by this round's
// first run.)
const families = [...new Set(ROWS.map((r) => familyOf(r)).filter(Boolean).map((f) => JSON.stringify([f.H, f.C])))]
  .map((k) => { const [H, C] = JSON.parse(k); return { H, C }; });
const windows = {};
for (const f of families) for (const ground of ['paper', 'ink']) {
  const key = `h${f.H}c${f.C}-${ground}`;
  const w = lineWindow(f.H, f.C, ground);
  windows[key] = { H: f.H, C: f.C, ground, bar: LINE_BAR, window: w };
}
// The candidates this round paints. One per family per ground, named by PROPOSED_TOKEN so a pick does not have to
// invent naming later (the hue-62 family is suffixed, because two tokens cannot share a name).
const CAND = {};
for (const f of families) {
  for (const ground of ['paper', 'ink']) {
    const w = windows[`h${f.H}c${f.C}-${ground}`].window;
    if (!w) { console.error(`round24: no lightness of hue ${f.H} C ${f.C} clears ${LINE_BAR} against ${ground}; the rows that paint it cannot be painted.`); process.exit(1); }
    const name = candidateName(f, ground);
    const cand = declareCandidate(name, `oklch(${w.take}% ${f.C} ${f.H})`, 'design/round24.mjs lineWindow');
    CAND[`h${f.H}c${f.C}-${ground}`] = { name, entry: cand, window: w };
  }
}
const famKey = (f) => `h${f.H}c${f.C}`;

// ---------- 2. each row: the map it paints, the tokens it costs, the neighbours it lands beside ----------
const specOf = (v) => (String(v).startsWith('oklch(') ? v : tok(v).spec);
const priced = ROWS.map((r) => {
  const fam = familyOf(r);
  // TWO different things get called "family": the option row's KIND ('gold' | 'warm' | undefined) and the hue/chroma
  // PAIR the gold rows solve. Collapsing them into one field made the tab loop test an object against the string
  // 'gold' and crash on a missing spec.goldRing (@caught 2026-11-26 by this round's second run), so both are kept
  // and named apart.
  const row = { id: r.id, label: r.label, reading: r.reading, slots: r.slots, kind: r.family ?? null, family: fam, control: r.id === CONTROL.id, grounds: {} };
  for (const ground of ['paper', 'ink']) {
    const paintFor = (slot) => {
      if (!r.slots.includes(slot)) return LOGO_COLOURS[ground][slot];
      if (r.family === 'warm') return WARM_TOKEN[ground];
      const c = CAND[`${famKey(fam)}-${ground}`];
      return c.entry.spec;
    };
    const map = Object.fromEntries(LOGO_SLOTS.map((s) => [s, paintFor(s)]));
    // What the repainted slots are worth against their ground, and what they are worth against the NEIGHBOURS they
    // now share or do not share a colour with. Byrne's rule is that the colour is the line's name (D481), so a
    // repaint that lands within the same-colour bar of another line does not add a colour, it MERGES two names.
    const paints = r.slots.map((slot) => {
      // the row's own paint, as a SPEC: the warm row names a shipped token, the gold rows name a candidate literal
      const spec = specOf(map[slot]);
      // compared as SPECS: an un-repainted slot is named by a token in the map, and `dist` parses oklch() triples,
      // not token names (@caught 2026-11-26: the first run threw `not an oklch() triple: accent`).
      const others = LOGO_SLOTS.filter((s) => s !== slot).map((s) => ({ slot: s, spec: specOf(map[s]) }));
      let nearest = null;
      for (const o of others) {
        const d = dist(spec, o.spec), g = hueGap(spec, o.spec);
        if (!nearest || d < nearest.dist) nearest = { slot: o.slot, dist: d, hueGap: +g.toFixed(1), otherSpec: o.spec };
      }
      const nb = nearestBrand(spec, 1)[0];
      const nearTok = Object.entries(TOKENS).map(([n, t]) => ({ token: n, d: dist(spec, t.spec) })).sort((a, b) => a.d - b.d)[0];
      return {
        slot, spec,
        // Which NAME this paint is worn under: a declared token, or a candidate the round declared. A candidate is
        // not a token, and the record has to say so in the same breath as its bytes (D316).
        paintAs: TOKENS[map[slot]] ? `--color-${map[slot]}` : `CANDIDATE --color-${CAND[`${famKey(fam)}-${ground}`]?.name ?? 'unresolved'}`,
        vsGround: +contrastTriple(spec, GROUNDS[ground].spec).toFixed(2),
        clearsGraphic: contrastTriple(spec, GROUNDS[ground].spec) >= LINE_BAR,
        nearestLine: nearest ? { ...nearest, dist: +nearest.dist.toFixed(3), sameColour: nearest.dist < SAME_COLOUR_BAR, insideProbeHueTolerance: Math.abs(nearest.hueGap) < 30 } : null,
        nearestBrand: nb.brand, brandDist: nb.d, sameAsBrand: nb.d < SAME_COLOUR_BAR,
        nearestToken: nearTok.token, nearestTokenDist: nearTok.d,
      };
    });
    const distinct = [...new Set(LOGO_SLOTS.map((s) => map[s]))];
    row.grounds[ground] = {
      map, paints,
      distinctPaints: distinct.length,
      newTokens: r.slots.length === 0 ? 0 : (r.family === 'warm' ? 0 : 1),
      tokenNames: r.slots.length === 0 ? [] : (r.family === 'warm' ? [`--color-${WARM_TOKEN[ground]} (already declared)`] : [`--color-${CAND[`${famKey(fam)}-${ground}`].name} (NEW: @theme declares no gold)`]),
      mapSpecs: Object.fromEntries(LOGO_SLOTS.map((s) => [s, specOf(map[s])])),
    };
  }
  return row;
});

// ---------- 3. the hero, planted in a copy of the built page and measured by check:logo's own probes ----------
if (WIDTHS.length) {
  rmSync(DIST, { recursive: true, force: true });
  cpSync(resolve('dist/client'), DIST, { recursive: true });
}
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

const painted = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  const row = { id: r.id, paper: [], ink: [] };
  for (const w of WIDTHS) {
    const src = readFileSync(resolve('dist/client/index.html'), 'utf8');
    writeFileSync(resolve(DIST, 'index.html'), recolourPage(src, r.grounds.paper.map, [], TOKENS));
    const h0 = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), '1200']);
    if (h0.__fail) { row.paper.push({ width: w, error: `height probe failed: ${probeFail(h0)}` }); continue; }
    const docH = JSON.parse(h0)?.doc?.scrollHeight;
    const shot = `${TMP}/hero-${r.id}-${w}.png`;
    const rep = `${TMP}/hero-${r.id}-${w}.json`;
    const json = txt(['design/grill/dist-measure.mjs', DIST, '/', 'design/grill/render-measure.js', String(w), String(shotHeight(docH, `round24 ${r.id} @ ${w}`)), shot]);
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
      strongest: pxRec?.strongest ?? null,
    });
    if (m) await sharp(shot).extract({ left: Math.round(m.x - 6), top: Math.round(m.y - 6), width: Math.round(m.w + 12), height: Math.round(m.h + 12) })
      .png().toFile(`${TMP}/crop-${r.id}-paper-${w}.png`);
  }
  painted.push(row);
}

// ---------- 4. the share card, on its own ink ground ----------
const CARD_HTML = resolve('.design/tmp-card.html');
const cardAvailable = existsSync(CARD_HTML);
if (!cardAvailable) console.error('note: .design/tmp-card.html is missing — run `npm run assets:social` (then `npm run build`) and the ink hero ground will be token arithmetic only');
else {
  const base = readFileSync(CARD_HTML, 'utf8');
  for (const row of painted) {
    const r = priced.find((x) => x.id === row.id);
    const f = `${TMP}/card-${r.id}.html`;
    writeFileSync(f, recolourCard(base, r.grounds.ink.map, [], TOKENS));
    const png = `${TMP}/card-${r.id}.png`;
    rmSync(png, { force: true });
    const raw = txt(['design/grill/page-measure.mjs', f, 'design/grill/render-measure.js', '1200', '630', png]);
    if (raw.__fail) { row.ink.push({ error: `card measure failed: ${probeFail(raw)}` }); continue; }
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
      strongest: pxRec?.strongest ?? null,
    });
    if (m) await sharp(png).extract({ left: Math.round(m.x - 6), top: Math.round(m.y - 6), width: Math.round(m.w + 12), height: Math.round(m.h + 12) })
      .png().toFile(`${TMP}/crop-${r.id}-ink-1200.png`);
  }
}

// ---------- 5. the record, stage 1: the solve, written before the tab half so the tab gate can read it ----------
const report = {
  measuredAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  ask: 'operator, 2026-11-26 (Operator ToDo 35, recorded in D503 §b): "I\'d like the globe circle to be gold, though." … "Applies to every surface, yes."',
  scope: 'the ring is a LINE: bar 3.0 (D101), not a region\'s 1.35. Surfaces: the hero on paper (320/640/1240), the share card on ink (1200x630), the tab on its own plate (16/32/48/64) through scripts/check-favicon.mjs.',
  shipsNothing: 'colour is operator-ratified (D316). Nothing gold lands in src/ by this round; the pick is Operator ToDo 38.',
  bars: { graphic: BARS.graphic, layer: BARS.layer, sameColour: SAME_COLOUR_BAR, probeHueTolerance: 30 },
  searchSpace: {
    hues: GOLD_HUES, chromas: GOLD_CHROMAS, lFloor: GOLD_L_FLOOR,
    lFloorSource: GOLD_FAMILY.floorSource,
    home: 'design/grill/round23-options.mjs, re-exported by round22-options.mjs and again by round24-options.mjs — one home for the gold arithmetic (D316)',
    family: GOLD_FAMILY,
  },
  control: { id: CONTROL.id, derivedFrom: 'LOGO_COLOURS in src/lib/logo.mjs', lines: LOGO_COLOURS },
  windows,
  candidates: Object.fromEntries(Object.entries(CAND).map(([k, c]) => [k, { name: c.name, spec: c.entry.spec, bytes: c.entry.bytes, declaredBy: c.entry.declaredBy, window: c.window }])),
  rows: priced,
  painted,
  tab: null,
};
// THE RECORD IS WRITTEN TWICE, and that is deliberate. The tab gate re-declares this round's gold candidates from
// the record on disk (that is what makes a gold artifact regenerable byte for byte, D501), so the candidates must
// be on disk BEFORE the gate reads a gold artifact. Stage 1 carries the solve; stage 2, after the tab half, adds
// the gate's verdicts. A subset run writes only .design/ scratch, never the tracked record (D486).
const REPORT = SUBSET ? `${TMP}/report-subset.json` : 'design/grill/round24/report.json';
mkdirSync(resolve(REPORT, '..'), { recursive: true });
const writeReport = () => writeFileSync(REPORT, JSON.stringify(report, null, 1) + '\n');
writeReport();

// ---------- 6. the TAB: the framing the operator picked, the gate that owns it, and the rasters ----------
// The framing is TAB_BASE = round23's T1 row, and the control for this half is that the artifact this framing
// regenerates is byte-identical to the document that ships. If it is not, the round is measuring a tab the site
// does not have (D481 §c), and no gold price below is trustworthy.
const shippedSrc = readFileSync('public/favicon.svg', 'utf8');
const baseSpec = { ...TAB_BASE };
const baseWeight = weightFor(baseSpec, frameOf(baseSpec), baseSpec.floorPx);
const baseArtifact = artifactSvg(baseSpec, 'ink', baseWeight.k);
const framingReproducesShipped = shippedSrc.includes(baseArtifact);
const runGate = (p) => {
  const res = spawnSync(process.execPath, [FAVICON_GATE, p], { encoding: 'utf8' });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`.trim();
  // The PASS headline is kept VERBATIM so the record states the gate's own rule count rather than one this round
  // typed (D495: a count a round restates is a count it has to re-derive).
  return {
    path: p,
    exit: res.status,
    findings: out.split('\n').filter((l) => l.startsWith('FAIL:')).map((l) => l.slice(5).trim()),
    pass: out.split('\n').filter((l) => l.startsWith('PASS:')).join(' ').replace(/^PASS: /, ''),
    headline: out.split('\n')[0] ?? '',
    // If the gate CRASHED rather than reported, the first line is a source location and says nothing. Keep the
    // `Error:` line too, so the record states what the instrument refused to do (D502's rule, applied to a stack).
    crash: /^(file:\/\/|Error:|TypeError|ReferenceError)/m.test(out) ? ((out.match(/^Error: .*/m) ?? [out.split('\n')[0]])[0]) : null,
  };
};
const shippedGate = runGate(resolve('public/favicon.svg'));
const gateRulePhrase = (shippedGate.pass?.match(/\(([^()]*\brules\b[^()]*)\)/) ?? [null, 'every rule the gate lists'])[1];

const tab = [];
for (const r of priced) {
  if (ONLY && !ONLY.includes(r.id)) continue;
  // A priced row's tab artifact comes from the instrument's own row registry (`tabRow`), never from a spec this
  // round assembles on the spot, and its bytes come from `emitArtifact` — the same call `check:favicon`'s
  // regeneration rule makes. A round that hand-built the spec would be compared against its own hand-built spec
  // and the rule would prove nothing (D498).
  // `goldResolved: true` because THIS process declared the candidates itself, from its own solve (section 1). The
  // gate subprocess is a different process and re-declares them from the record on disk, which is why the record is
  // written in stage 1 before this loop runs. A `--only` subset with no prior full run has no tracked record to
  // read, so the gate's own refusal is what gets recorded (verbatim, below) rather than a stack in this round.
  const spec = r.slots.length ? { ...tabRow(r.id), goldResolved: true } : baseSpec;
  const w = weightFor(spec, frameOf(spec), spec.floorPx);
  const svgPath = `${TMP}/${r.id}.ink.svg`;
  if (r.slots.length) writeFileSync(svgPath, emitArtifact(spec, 'ink'));
  const gate = r.slots.length ? runGate(resolve(svgPath)) : shippedGate;
  const plan = Object.fromEntries(LOGO_SLOTS.map((s) => [s, colourPlan(spec, 'ink')[s]]));
  const hexes = [...new Set(LOGO_SLOTS.map((s) => hexOf(plan[s])))];
  const gHex = groundHex(spec, 'ink');
  const entry = {
    id: r.id, control: r.id === CONTROL.id, artifact: r.slots.length ? svgPath : 'public/favicon.svg (the shipped tab, read as the bytes it carries)',
    plan, hexes, weight: w, gate,
    sizes: {}, survival: [],
  };
  for (const n of TAB_SIZES) {
    const L = fixtureLayout(spec, n);
    const img = await raster(fixtureSvg(spec, 'ink', n, w.k), n, gHex);
    entry.sizes[n] = { canvas: L.canvas, ...stats(img, gHex, hexes), features: featureSizes(spec, n, w.k) };
  }
  for (const slot of r.slots.length ? r.slots : ['ring']) entry.survival.push(await shapeSurvival(spec, 'ink', 16, w.k, slot));
  tab.push(entry);
}

report.tab = {
  framing: { spec: baseSpec, weight: baseWeight, artifactBytesIdenticalToShipped: framingReproducesShipped },
  shippedGate, gateRulePhrase, rows: tab,
};
writeReport();

// ---------- 7. print ----------
console.log(`GOLD ROUND 24 — the globe's ring as a LINE. Bar ${LINE_BAR} (graphic), same-colour bar ${SAME_COLOUR_BAR}, gold-ness floor L ${GOLD_L_FLOOR} (a stated judgement, not a ratified bar).`);
console.log(`Rows: ${ROWS.map((r) => r.id).join(' ')} — C0 is the shipped colouring (the control). Nothing here ships: colour is operator-ratified (D316).`);
console.log('\n=== THE WINDOW: which lightness of a gold line clears the bar, per ground ===');
for (const [k, e] of Object.entries(windows)) {
  const w = e.window;
  if (!w) { console.log(`${k}: NO lightness 1..99 at hue ${e.H} C ${e.C} clears ${LINE_BAR} against ${e.ground}`); continue; }
  console.log(`hue ${String(e.H).padStart(2)} C ${e.C} on ${e.ground.padEnd(5)}: window L ${w.lo}..${w.hi} (${w.n} legal steps)  gold-ness overlap ${w.gold ? `L ${w.gold.lo}..${w.gold.hi}` : 'NONE — the floor is out of reach'}  takes ${w.takeWhy}`);
}
console.log('\n=== THE CANDIDATES THIS ROUND PAINTS (declared through palette-tokens.declareCandidate, never through @theme) ===');
for (const [k, c] of Object.entries(CAND))
  console.log(`${k.padEnd(16)} --color-${c.name}  ${c.entry.spec} -> ${c.entry.bytes.join(',')}  ${c.entry.token === false ? 'CANDIDATE, not a token' : 'TOKEN'}  declared by ${c.entry.declaredBy}`);
console.log('\n=== EACH ROW: what it repaints, what it costs in tokens, and which line it lands beside ===');
for (const r of priced) {
  console.log(`\n${r.id}${r.control ? ' (CONTROL — the shipped colouring, nothing repainted)' : ''} ${r.label}`);
  console.log(`   reading: ${r.reading}`);
  for (const ground of ['paper', 'ink']) {
    const g = r.grounds[ground];
    console.log(`   ${ground}: ${g.distinctPaints} distinct paints; token cost: ${g.newTokens} new — ${g.tokenNames.join(', ') || '(none)'}`);
    for (const p of g.paints) {
      console.log(`      ${p.slot.padEnd(8)} ${p.spec}  vs ${ground} ${p.vsGround} ${p.clearsGraphic ? `>= ${LINE_BAR} OK` : `UNDER ${LINE_BAR}`}  nearest brand ${p.nearestBrand} d=${p.brandDist}${p.sameAsBrand ? ' SAME COLOUR (D316)' : ''}  nearest token --color-${p.nearestToken} d=${p.nearestTokenDist}`);
      if (p.nearestLine) console.log(`               nearest OTHER LINE: ${p.nearestLine.slot} d=${p.nearestLine.dist} hue gap ${p.nearestLine.hueGap} deg ${p.nearestLine.sameColour ? `— SAME COLOUR under ${SAME_COLOUR_BAR}: one name, not two (Byrne: the colour is the line's name, D481)` : p.nearestLine.insideProbeHueTolerance ? `— inside the logo probe's own 30 deg hue tolerance: two lines the probe cannot separate by hue` : '(a distinct name)'}`);
    }
  }
}
console.log('\n=== THE HERO, planted in a copy of the built page, measured by check:logo\'s probes ===');
const ctrlRow = painted.find((r) => r.id === CONTROL.id);
const ctrlSkipped = !ctrlRow && SUBSET;
const ctrlFail = !ctrlRow ? (ctrlSkipped ? [] : ['was never painted (its probe rows are missing)'])
  : [...ctrlRow.paper.filter((p) => p.error).map((p) => `paper ${p.width}: ${p.error}`),
  ...ctrlRow.paper.filter((p) => !p.error && !p.geometry.ok).map((p) => `paper ${p.width}: logo-geometry FAIL ${p.geometry.out}`),
  ...ctrlRow.paper.filter((p) => !p.error && !p.pixels.ok).map((p) => `paper ${p.width}: logo-pixels FAIL ${p.pixels.out}`),
  ...ctrlRow.ink.filter((c) => c.error).map((c) => `card: ${c.error}`),
  ...ctrlRow.ink.filter((c) => !c.error && !c.geometry?.ok).map((c) => `card: logo-geometry FAIL ${c.geometry?.out}`)];
console.log(`CONTROL row ${CONTROL.id} (derived from LOGO_COLOURS in src/lib/logo.mjs): ${ctrlSkipped ? 'NOT MEASURED — this is a --only subset, so the control row is not in it; run without --only for the control check' : ctrlFail.length ? `${ctrlFail.join('; ')}. THE MUTATION IS BROKEN: the shipped colouring does not reproduce itself, so no gold price in this round is trustworthy.` : 'passes logo-geometry and logo-pixels at every width and on the card. Every gold row below is a delta from this measured line.'}`);
for (const row of painted) {
  console.log(`\n${row.id}${row.id === CONTROL.id ? ' (CONTROL)' : ''}`);
  for (const p of row.paper) {
    if (p.error) { console.log(`  paper ${p.width}: ${p.error}`); continue; }
    console.log(`  paper ${String(p.width).padStart(4)}  shapes ${p.shapeCount}  ink ${p.inkPixels} px  at/3.0 ${p.at30} (${p.at30Pct}% of its ink)  geometry ${p.geometry.ok ? 'PASS' : 'FAIL'}  pixels ${p.pixels.ok ? 'PASS' : 'FAIL'}`);
    console.log(`          ${p.shapes.map((s) => `${s.role} ${s.contrast}@${s.swDevice}px h${s.hue}`).join(' | ')}`);
    if (!p.geometry.ok) console.log(`          GEOMETRY: ${p.geometry.out}`);
    if (!p.pixels.ok) console.log(`          PIXELS: ${p.pixels.out}`);
  }
  for (const c of row.ink) {
    if (c.error) { console.log(`  ink: ${c.error}`); continue; }
    console.log(`  card        shapes ${c.shapeCount}  ink ${c.inkPixels} px  at/3.0 ${c.at30} (${c.at30Pct}% of its ink)  geometry ${c.geometry?.ok ? 'PASS' : 'FAIL'}  pixels ${c.pixels?.ok ? 'PASS' : 'FAIL'}`);
    console.log(`          ${c.shapes.map((s) => `${s.role} ${s.contrast}@${s.swDevice}px h${s.hue}`).join(' | ')}`);
    if (c.geometry && !c.geometry.ok) console.log(`          GEOMETRY: ${c.geometry.out}`);
    if (c.pixels && !c.pixels.ok) console.log(`          PIXELS: ${c.pixels.out}`);
  }
}
console.log('\n=== THE TAB: the shipped framing, the gate read aloud, the pixels at four sizes ===');
console.log(`framing control: regenerating ${TAB_BASE.id} (${TAB_BASE.frame} framing, ${TAB_BASE.colours} plan, k=${baseWeight.k}) reproduces the bytes in public/favicon.svg: ${framingReproducesShipped ? 'YES — this round measures the tab that ships' : 'NO — the framing in round24-options.mjs does not match the shipped artifact, so every tab number below is about a tab that does not exist'}`);
console.log(`the gate on the shipped tab (exit ${shippedGate.exit}): ${shippedGate.headline}`);
for (const t of tab) {
  console.log(`\n${t.id}${t.control ? ' (CONTROL — the shipped artifact, read as its own bytes)' : ''} artifact ${t.artifact}`);
  console.log(`   paints ${t.hexes.join(' + ')}  weight k=${t.weight.k} (thinnest stroke ${t.weight.swMin} device px at ${t.weight.at}px)`);
  console.log(`   gate (exit ${t.gate.exit}): ${t.gate.crash ? `THE GATE CRASHED RATHER THAN REPORTED: ${t.gate.crash}` : t.gate.headline}`);
  if (t.gate.findings.length) console.log(`   GATE FINDINGS: ${t.gate.findings.join(' || ')}`);
  else console.log(`   GATE: ${gateRulePhrase}`);
  for (const [n, s] of Object.entries(t.sizes))
    console.log(`   @${String(n).padStart(2)}px  box ${s.boxPx}  any ${s.anyPx}  at/3.0 ${s.at3Px} (${s.coveragePct}%)  fully-covered ${s.fullPx}  max contrast ${s.maxContrast}  stroke ${s.features.strokeMinPx}-${s.features.strokeMaxPx} device px`);
  for (const s of t.survival) console.log(`   alone at 16px: ${s.slot} (${s.drawn}, ${s.swDevice} device px)  any ${s.anyPx}  at/3.0 ${s.at3Px}  full ${s.fullPx}`);
}
console.log(`\nwrote ${REPORT}${SUBSET ? ' (SUBSET run — the tracked record at design/grill/round24/report.json was NOT overwritten)' : ''}; crops in ${TMP}/crop-<id>-<ground>-<w>.png, artifacts in ${TMP}/<id>.ink.svg`);
const broke = painted.some((r) => r.paper.some((p) => p.error) || r.ink.some((c) => c.error)) || ctrlFail.length > 0 || !cardAvailable || !framingReproducesShipped || shippedGate.exit !== 0;
if (broke) {
  console.error('MACHINERY: at least one row failed to measure, the card document was missing, the tab framing did not reproduce the shipped artifact, or the shipped tab does not pass its own gate — the numbers above are incomplete');
  process.exit(1);
}
console.log(`GOLD IS NOT SHIPPED: no @theme token was added, LOGO_COLOURS is untouched, and public/favicon.svg is the same bytes it was. The pick is Operator ToDo 38 (D316).`);
