#!/usr/bin/env node
// check-favicon.mjs — the tab glyph is the site's smallest rendered artifact, and it is the only one
// no browser gate ever looks at. DESIGN.md's rule for rendered artifacts (D118) is that each one gets
// its own pixel gate plus a selftest; public/favicon.svg had neither.
//
//   npm run check:favicon                # the shipped logo
//   node scripts/check-favicon.mjs --selftest
//   node scripts/check-favicon.mjs path/to/logo.svg
//
// Why this exists (2026-11-14, D310): the logo shipped Tailwind's default blue #3b82f6 with a `white`
// glyph — a colour in no token, a pair measuring 3.68, and it had sat in the repo since the Init commit
// through the whole design pass. Nothing in the gate set could have caught it: check:classes scans src/
// for utility writes, check:design audits design/ artifacts, and check:render measures pages in a browser
// that never renders a favicon.
//
// ELEVEN rules, in TWO halves, and the split is the point (D498, S117): a tab glyph is a DOCUMENT and a COLOURING,
// and the two halves are policed by different instruments because only one of them can draw it.
//   THE DOCUMENT HALF — rules 1, 6, 7, 8, 9, 10, 11 — is `tabFindings` in design/logo-tab.mjs, the instrument that
//   generates the artifact. It asks a renderer whether the document parses; forbids a comment XML 1.0 §7.4
//   forbids; demands a provenance line naming the row, ground and weight it was generated from; REGENERATES the
//   artifact from the logo table and compares the octets; counts the shapes the table declares (7 stroked, 1
//   filled); measures the thinnest line at the 16px slot (TAB_LINE_FLOOR_PX = 1.0 device px, the figure the
//   render gate states, measured in S112); counts the pixels that actually reach the declared ink byte
//   (TAB_FULL_PIXEL_MIN = 1); and — since **D547** — refuses a dashed line in a document that names an operator
//   pick, because the far half of the equator is the half the sphere hides and a shipped mark draws the equator
//   once, unbroken. Rule **11**, added by **D572**, pins WHICH plate a shipped pick may sit on: regeneration is
//   checked against the ground the artifact CLAIMS, so without this rule the tab could drift back to the ink
//   plate and every other rule would still print PASS.
//   THE COLOUR HALF — rules 2, 3, 4, 5 — is this file:
//     2. every colour literal in the SVG paints one of the @theme tokens, matching the bytes that token renders as;
//     3. ONE PLATE, MANY LINES. Exactly one rect covering the whole frame declares the ground, every other paint
//        literal is a LINE, and every line is a colour the logo's own table names for that ground
//        (`LOGO_COLOURS[paper|ink]`) or one of the two surface tokens (`paper`, `ink`);
//     4. the bars, per line: every line clears the 3.0 GRAPHIC bar (D101) against its plate; a mark with exactly
//        ONE line still owes the 4.5 TEXT bar, because a single glyph is read as text;
//     5. a reserved join-path hue (--color-path-*) may NAME A LINE — row C does, and that is Byrne's device, a
//        colour is a line's name (D483) — but may never be the PLATE: the tab is the club, not a channel.
// Rules 3, 4 and 5 were RE-DERIVED on 2026-11-25 (D494, S113) because the operator ratified a colouring the old
// rule 3 could not express. All arithmetic comes from design/grill/okcolor.mjs (the one OKLab implementation this
// repo states its bars in, D101) and the document and pixel rules come from design/logo-tab.mjs (the one home for
// the drawing at tab size, D491) — this gate does not re-implement either.
//
// WHY RULE 3 HAD TO CHANGE, in the gate's own words. Round 23 priced 120 framings and one of them (T9) is
// row C — the ratified hero colouring — dropped into a tab, for the sole purpose of printing this gate's
// verdict verbatim rather than arguing about it. @measured 2026-11-25 by `npm run round23`
// (design/grill/round23/report.json): `check:favicon` answered exit 1, "uses 6 colours (#faf6ec, #17130c,
// #a2432a, #007784, #7e3320, #38763c); a logo is one ground and one glyph", plus two refusals for
// `--color-path-calendar` and `--color-path-mobilizon`. A cap on the NUMBER of colours is not a rule about
// a mark; it is a rule about how many inks a printer used, and Byrne's device is precisely that a line's
// colour IS its name (Byrne 1847, quoted in src/lib/logo.mjs). Under a count cap the tab can never carry the
// logo the operator chose, so the cap was replaced by what the count was protecting: one ground (so the mark
// has a surface to sit on), every line drawn from the logo's own table (so a tab cannot invent a colour),
// and the bars that make each line readable (so "more colours" never means "invisible colours"). Rules 6 and
// 7 are the pixel half the literal regex could never reach (D485 is the class: four colour rules printed
// PASS on a document a parser refuses).
//
// Rule 1 is the one added on 2026-11-25 (D485), and it exists because of a finding, not for completeness: the
// file this gate has policed since 2026-11-14 carried `--radius-control` in its own explanatory comment, XML 1.0
// §7.4 forbids `--` inside a comment, and librsvg refuses the whole document. Every other rule here is a regex
// over colour literals, so four rules printed PASS on a tab a parser would not load — the D245 class (gates
// green, what is served broken). A gate that reads literals cannot see whether the document they sit in exists
// as a document; this rule asks a real renderer instead of asserting it.
//
// Exit 0 = no finding. --selftest plants each defect in a temp file and requires a named failure, plus
// clean controls so a green run means the gate is not merely always green. The clean controls are EMITTED
// by design/logo-tab.mjs, never typed (D481 §c: a control written by hand is a claim).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { contrastBytes, tripleToBytes, asTriple } from '../design/grill/okcolor.mjs';
import { LOGO_COLOURS } from '../src/lib/logo.mjs';
// Rules 1, 6, 7, 8 and 9 live in the tab instrument. Importing them here is the "one home per rule" rule
// (AGENTS.md): the floor, the byte minimum, the shape count and the regeneration are facts in
// design/logo-tab.mjs, and this gate calls them rather than restating 1.0, 1 and 7 — a number quoted twice is a
// number that drifts. `emitArtifact` is imported so every clean control in the selftest is a document the
// instrument actually generated (D481 §c).
import { tabFindings, TAB_LINE_FLOOR_PX, TAB_FULL_PIXEL_MIN, EXPECTED_FILLED,
         tabRow, emitArtifact, faceBarFindings, parseProvenance } from '../design/logo-tab.mjs';
import { FACE_LAYER_BAR } from '../design/logo-faces.mjs';

const SVG = 'public/favicon.svg';
const THEME = 'src/styles/global.css';
// The two grounds LOGO_COLOURS is keyed to. A plate that is neither has no line table to draw from, so rule 3
// refuses it and names the two it knows.
const GROUNDS = Object.keys(LOGO_COLOURS);
const NAMED = {
  white: '#ffffff', black: '#000000', red: '#ff0000', blue: '#0000ff', green: '#008000',
  gray: '#808080', grey: '#808080', orange: '#ff7f00', yellow: '#ffff00', purple: '#800080',
  teal: '#008080', navy: '#000080', maroon: '#800000', olive: '#808000', lime: '#00ff00',
};

const themeTokens = () => {
  const block = (readFileSync(THEME, 'utf8').match(/@theme\s*\{([\s\S]*?)\}/) || [''])[1];
  const out = {};
  for (const m of block.matchAll(/--color-([a-z0-9-]+)\s*:\s*([^;]+);/g)) {
    const raw = m[2].trim();
    try {
      out[m[1]] = { raw, bytes: tripleToBytes(asTriple(raw)) };
    } catch {
      // not a colour literal (e.g. a color-mix()); it cannot be matched, so it is not a candidate
    }
  }
  return out;
};

const paintLiterals = (svg) => {
  const out = [];
  for (const m of svg.matchAll(/\b(?:fill|stroke|stop-color)\s*=\s*"([^"]+)"/g)) {
    const v = m[1].trim().toLowerCase();
    if (v === 'none' || v === 'currentcolor') continue;
    out.push(NAMED[v] ?? v);
  }
  return out;
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Rules 3 and 4: which literal is the PLATE, and which are LINES?
// The plate is the rect that covers the whole frame. A document with no such rect has no ground, and the bar
// rules below are measurements OF A LINE AGAINST A GROUND, so they have no input; refusing the mark is the
// honest verdict rather than silently skipping the bars. Every tab glyph this repo has shipped has a plate
// (the incumbent's is `fill="#17130c"`, public/favicon.svg).
function groundAndLineFindings(svg, svgPath, hexToToken) {
  const vb = (svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)"/) || []).slice(1).map(Number);
  const frame = vb.length === 4 && vb[2] && vb[3]
    ? { w: vb[2], h: vb[3] }
    : { w: +(svg.match(/\bwidth="([\d.]+)"/) || [0, 0])[1], h: +(svg.match(/\bheight="([\d.]+)"/) || [0, 0])[1] };
  if (!frame.w || !frame.h) return [{ plate: null, lines: [], findings: [`${svgPath} declares no frame (no viewBox, no width/height), so nothing in it can be measured against anything (rule 3, D494)`] }];

  const covering = [...svg.matchAll(/<rect\b[^>]*>/g)].filter((m) => {
    const w = +(m[0].match(/\bwidth="([\d.]+)"/) || [0, 0])[1];
    const h = +(m[0].match(/\bheight="([\d.]+)"/) || [0, 0])[1];
    return w >= frame.w - 0.01 && h >= frame.h - 0.01;
  }).map((m) => (m[0].match(/\bfill="(#[0-9a-f]{6})"/) || [])[1]).filter(Boolean);

  const distinctPlate = [...new Set(covering)];
  const findings = [];
  if (!distinctPlate.length) {
    findings.push(`${svgPath} has no plate: no rect covers its ${frame.w}x${frame.h} frame, so there is no ground for a line to be read against — a mark whose surface is not declared cannot be held to a bar (rule 3, D494)`);
    return { plate: null, lines: [], findings };
  }
  if (distinctPlate.length > 1) {
    findings.push(`${svgPath} paints ${distinctPlate.length} grounds (${distinctPlate.join(', ')}) over the same frame; a mark sits on ONE plate (rule 3, D494)`);
    return { plate: null, lines: [], findings };
  }
  const plate = distinctPlate[0];
  // WHICH literal is which SHAPE, decided from the document rather than from a spec, so a hand-copied tab is
  // still policed. `artifactSvg` gives every stroked shape `fill="none"`, so the only path that carries a fill and
  // no stroke is a filled face; the pole dot is the only filled circle. Strokes and the dot are LINES (rule 3's
  // table test and rule 4's graphic bar are both about lines); a face fill is a REGION (rule 4b's layer bar).
  // A hex that is both a line and a region — the pair plan fills the slice and draws its lines in the same paint —
  // stays in both sets, so the stricter line bar still applies to it.
  const regions = [...new Set(svg.matchAll(/<path\b[^>]*\bfill="(#[0-9a-f]{6})"[^>]*\bstroke="none"/g).map((m) => m[1]))];
  const strokes = [...new Set(svg.matchAll(/\bstroke="(#[0-9a-f]{6})"/g).map((m) => m[1]))];
  // The pole dot is a filled CIRCLE, not a stroked line, but it is still a mark the reader has to see, so it is
  // held to the line bars like every other drawn mark. A face fill is not: D101 gives a REGION the layer bar, and
  // rule 3's table test asks "is this a colour the logo names for a LINE?", which has no answer for a surface (S118).
  const lines = [...new Set([...strokes, ...svg.matchAll(/<circle\b[^>]*\bfill="(#[0-9a-f]{6})"[^>]*\bstroke="none"/g).map((m) => m[1])])].filter((v) => v !== plate);
  const plateToken = hexToToken[plate];

  // Rule 5, the part of it that survives the re-derivation: a channel's hue may name a line, never a ground — and
  // never a face of the sphere either, for the same reason (the tab is the club, not a channel).
  if (plateToken && plateToken.startsWith('path-')) {
    findings.push(`${svgPath}: the plate is ${plate}, --color-${plateToken}, a hue reserved for a join path (round 3b) — the tab's ground belongs to the club, not to a channel the visitor is being sent to (rule 5, D494)`);
  }
  for (const r of regions) {
    const tok = hexToToken[r];
    if (tok && tok.startsWith('path-'))
      findings.push(`${svgPath}: a filled face is painted ${r}, --color-${tok} — a reserved join-path hue cannot be the body of the club's own sphere either (rule 5, D494 + S118)`);
  }

  // Rule 3's membership test. Ground must be one of the two grounds the logo table is keyed to, otherwise the
  // lines have no table; then every line must be a colour that table names, or one of the two surface tokens.
  if (!plateToken || !(GROUNDS.includes(plateToken) || plateToken === 'paper' || plateToken === 'ink')) {
    findings.push(`${svgPath}: its plate is ${plate}${plateToken ? ` (--color-${plateToken})` : ''}, which is not one of the grounds ${'LOGO_COLOURS'} is keyed to (${GROUNDS.join(', ')}), so the logo has no line colours for it (rule 3, D494)`);
    return { plate, lines, findings, ground: null };
  }
  const ground = plateToken === 'paper' || plateToken === 'ink' ? plateToken : plateToken;
  const allowed = new Set([...Object.values(LOGO_COLOURS[ground]), 'paper', 'ink']);
  for (const v of lines) {
    const tok = hexToToken[v];
    if (!allowed.has(tok)) {
      findings.push(`${svgPath}: ${v}${tok ? ` (--color-${tok})` : ''} is not a line the logo names on a ${ground} plate — LOGO_COLOURS.${ground} paints ${[...new Set(Object.values(LOGO_COLOURS[ground]))].join(', ')} plus the surface tokens paper/ink (rule 3, D494)`);
    }
  }

  // Rule 4, the bars. One line = a glyph read as text, so the 4.5 TEXT bar (DESIGN.md contrast table).
  // More than one = every line is a graphic line, so the 3.0 GRAPHIC bar (D101) that every drawn logo in this
  // repo is held to. Marks with 3+ colours used to get NO contrast check at all: that is the hole this fills.
  for (const v of lines) {
    const r = contrastBytes(rgb(plate), rgb(v));
    const bar = lines.length === 1 ? 4.5 : 3.0;
    if (r < bar) {
      findings.push(`${svgPath}: ${v} against its plate ${plate} measures ${r}, under the ${bar.toFixed(1)} ${lines.length === 1 ? 'text' : 'graphic'} bar (DESIGN.md contrast table, D101) (rule 4, D494)`);
    }
  }
  // Rule 4b, the region bar. A fill is held to the LAYER bar against its plate here, so a document the provenance
  // line cannot identify still gets its surface measured; `faceBarFindings` adds the line-ON-the-region bar when
  // the row is known. `lines` above still counts a region's hex when it is also a stroke, so the pair plan (slice
  // and lines in one paint) is never checked less strictly than it was.
  for (const v of regions) {
    const r = contrastBytes(rgb(plate), rgb(v));
    if (r < FACE_LAYER_BAR)
      findings.push(`${svgPath}: ${v}${hexToToken[v] ? ` (--color-${hexToToken[v]})` : ''} fills a face on its plate ${plate} at ${r}, under the ${FACE_LAYER_BAR} region bar (D101, design/logo-faces.mjs) — a region the eye cannot separate from its ground is not a region (rule 4b, S118)`);
  }
  return { plate, lines, regions, findings, ground };
}

const faviconFindings = async (svgPath) => {
  let svg;
  try {
    svg = readFileSync(svgPath, 'utf8');
  } catch {
    return [`${svgPath} does not exist — the tab has no logo`];
  }
  const tokens = themeTokens();
  if (!Object.keys(tokens).length) return [`${THEME} exposes no colour tokens, so the logo cannot be checked`];

  // Rules 1, 6, 7, 8, 9: the document half, delegated to the instrument that generated the artifact. Findings are
  // COLLECTED, never short-circuited: a reader who fixes the parse fault next run also learns the colour verdict,
  // and a mark refused by three rules at once is three defects, not one.
  const findings = await tabFindings(svgPath);
  const literals = paintLiterals(svg);
  if (!literals.length) findings.push(`${svgPath} paints nothing — no fill, no stroke`);

  const distinct = [...new Set(literals)];
  const hexToToken = {};
  for (const v of distinct) {
    if (!/^#[0-9a-f]{6}$/.test(v)) { findings.push(`${svgPath}: unparseable colour ${v}`); continue; }
    const bytes = rgb(v);
    const token = Object.entries(tokens).find(([, t]) => t.bytes.join(',') === bytes.join(','));
    if (!token) {
      const near = Object.entries(tokens)
        .map(([name, t]) => [name, t.bytes, Math.abs(t.bytes[0] - bytes[0]) + Math.abs(t.bytes[1] - bytes[1]) + Math.abs(t.bytes[2] - bytes[2])])
        .sort((a, b) => a[2] - b[2])[0];
      findings.push(`${svgPath}: ${v} is not a token (nearest: --color-${near[0]} renders #${near[1].map((x) => x.toString(16).padStart(2, '0')).join('')})`);
    } else {
      hexToToken[v] = token[0];
    }
  }

  const { findings: glf } = groundAndLineFindings(svg, svgPath, hexToToken);
  findings.push(...glf);

  // Rule 4b's second half needs the ROW: which lines lie on which face is geometry, and the bar a name drawn ON a
  // region must clear is against that region, not only against the plate. A document with no readable provenance
  // has already been refused by the document half, so there is nothing here to measure.
  const prov = parseProvenance(svg);
  if (prov && prov.row && prov.ground) {
    try { findings.push(...faceBarFindings(svg, tabRow(prov.row), prov.ground, hexToToken)); }
    catch (e) { findings.push(e.message); }
  }

  return findings;
};

// Controls come from the instrument, not from a typist (D481 §c, D190): once rule 8 demands that a tab glyph be
// REGENERABLE, a hand-typed control is by definition a defective artifact, so the gate's clean cases must be
// documents the emitter produced.
const emit = (id, ground) => emitArtifact(tabRow(id), ground);

if (process.argv.includes('--selftest')) {
  const dir = path.join('.design', 'tmp-favicon-selftest');
  mkdirSync(dir, { recursive: true });
  // the bytes the adopted tokens paint (D316): ink #17130c, paper #faf6ec, rule #8b7f65, accent #a2432a,
  // band-text #f5f1e9, path-calendar #007784. A fixture that no longer matches a token
  // tests the wrong thing, so these are read from @theme, not typed: `token('accent')`. The reserved-hue
  // example is `path-calendar` since round 20 retired `path-discord` (the join-path hues left the page
  // palette; the two the logo's Byrne colouring names stay — D483, D546).
  const tokens = themeTokens();
  const hexOfToken = (name) => `#${tokens[name].bytes.map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  const ink = hexOfToken('ink'), paper = hexOfToken('paper'), rule = hexOfToken('rule'),
        accent = hexOfToken('accent'), channel = hexOfToken('path-calendar');
  // WHY EVERY FIXTURE IS NOW EMITTED (D498). Rule 8 says a tab glyph must REGENERATE from the table. A
  // hand-typed fixture fails that rule for the reason that it is hand-typed, so a planted colour defect sitting on
  // a hand-typed document tests the wrong thing: the verdict is dominated by the provenance finding rather than by
  // the defect being planted. Every planting below is ONE edit to a document the instrument produced, which is
  // exactly the shape a real defect takes - someone hand-edited a generated artifact. The plate rect and the pole
  // dot are located by regex on the emitted bytes, so a change to `artifactSvg`'s literal text cannot silently turn
  // a planting into a no-op (@caught 2026-11-25: the old fixtures hardcoded `<rect width="32" height="32" rx="6"
  // fill="#17130c"/>`, a string this generator has never written).
  const put = (name, body) => { const p = path.join(dir, name); writeFileSync(p, body); return p; };
  const base = emit('T1', 'ink');                                   // the shipped drawing, rebuilt here rather than read off disk
  const plateRect = (base.match(/<rect\b[^>]*>/) || [''])[0];
  const poleDot = (base.match(/<circle\b[^>]*fill="#[0-9a-f]{6}"[^>]*stroke="none"[^>]*\/>/) || [''])[0];
  const lineHue = base.match(/stroke="(#[0-9a-f]{6})"/)[1];         // the hue every line is drawn in on an ink plate
  if (!plateRect || !poleDot) { console.log('WRONG: the selftest cannot find the plate or the pole dot in the emitted artifact - a planting would be a no-op'); process.exit(1); }

  const cases = [
    // CONTROLS. The shipped glyph, and artifacts the instrument itself generated: the pair framing (T1) and
    // the ratified row C (T9) on BOTH grounds. T9 is the control that proves the re-derived rule admits the
    // colouring the old count cap refused.
    ['shipped tab passes (public/favicon.svg: row Q5 on the ratified paper plate)', SVG, []],
    ['control: generated T1/paper (the pair, 1.5 device px at 16)', put('t1-paper.svg', emit('T1', 'paper')), []],
    ['control: generated T1/ink (the shipped drawing, rebuilt in a temp file)', put('t1-ink.svg', base), []],
    ['control: generated T9/paper (row C, six paints — the re-derived rule admits it)', put('t9-paper.svg', emit('T9', 'paper')), []],
    ['control: generated T9/ink (row C on ink, five paints)', put('t9-ink.svg', emit('T9', 'ink')), []],
    // T8 paints EVERY line with the ground's lightest line colour, which since D546 is a token the logo's own
    // table no longer names for an ink plate: the sphere body is `gold-on-ink`, and `band-text` is text, not a
    // line. The case stays in the set as a planting, because rule 3 is exactly what has to say so.
    ['a mark painted in a colour the logo no longer names as a line (T8: every line `band-text` on ink, D546)', put('t8-ink.svg', emit('T8', 'ink')), ['not a line the logo names']],
    // Both plantings below are emitted on the RATIFIED ground (paper) so that each names exactly one defect:
    // emitted on ink they would also trip rule 11, and a case that fails for two reasons cannot show that the
    // rule it is planting is the reason it failed.
    ['a shipped pick that still draws the far equator arc in dashes (the defect D547 removes)', put('shippeddash.svg', emitArtifact(tabRow('T1'), 'paper', 'T1 (Operator ToDo 36)', 'D498')), ['dashed line(s)']],
    ['a shipped pick regenerated on the plate the ruling does not allow (the ink ground, refused since D572)', put('wrongplate.svg', emitArtifact(tabRow('Q5'), 'ink', 'Q5 (operator letter 2026-12-02: the gold sphere body, the hidden far arc not drawn)', 'D547')), ['the ratified tab ground is paper']],
    // Rule 5's control IS row C. A hand-typed fixture cannot be a clean control once rule 8 demands
    // regeneration, so the "a join-path hue may name a LINE" case is not built here: T9 (the ratified colouring,
    // D483) names two reserved join-path hues as line colours on both grounds, and it passes above. @measured
    // 2026-11-25 by this selftest run (Linux native, Node 24.22.1): T9/paper six paints, T9/ink five, both PASS.

    // PLANTINGS.
    ['named colour instead of a token', put('named.svg', base.replace(lineHue, 'white')), ['not a token']],
    ['a Tailwind hex nobody ratified (D310, the original defect)', put('tailwind.svg', base.replace(lineHue, '#3b82f6')), ['not a token']],
    ['a token the logo never paints as a line (rule vs ink is 4.69 — it clears every bar, and is still not a line colour)', put('ruleline.svg', base.replace(lineHue, rule)), ['not a line the logo names']],
    ['a line under the graphic bar (accent on ink is 2.97 against the 3.0)', put('three.svg', base.replace(lineHue, accent)), ['under the 3.0 graphic bar']],
    ['a reserved join-path hue as the PLATE', put('channel.svg', base.replace(plateRect, plateRect.replace(ink, channel))), ['the plate is', 'reserved']],
    ['a mark painted in its own ground (no ink at all)', put('blank.svg', base.split(lineHue).join(ink)), ['no ink at all']],
    ['two grounds painted over one frame', put('twoplates.svg', base.replace(plateRect, plateRect + plateRect.replace(ink, paper))), ['paints 2 grounds']],
    ['no plate at all — nothing to measure a line against', put('no-plate.svg', base.replace(plateRect, '')), ['no plate']],
    ['a line thinner than the 1.0 device px floor (1.0u on a 117.4u plate = 0.14 device px)', put('hairline.svg', base.replace(/stroke-width="[\d.]+"/g, 'stroke-width="1.0"')), ['thinnest line is', 'fully covered ink pixel']],
    ['a hand-edited stroke: one stroke-width nudged, so the bytes are no longer the table\'s', put('edited.svg', base.replace(/stroke-width="([\d.]+)"/, 'stroke-width="12.5"')), ['does not regenerate']],
    ['a provenance line that lies about the weight it solved to', put('lyingk.svg', base.replace('weight k=8.471', 'weight k=7.900')), ['declares weight 7.9', 'hand-edited']],
    ['a stripped provenance line (the hand-copy class D485 found)', put('noprov.svg', base.replace(/<!-- logo-tab artifact:[\s\S]*?-->\n/, '')), ['no provenance line']],
    ['the meeting point deleted: the artifact no longer paints every shape the table declares', put('nodot.svg', base.replace(poleDot, '')), [`paints ${EXPECTED_FILLED - 1} filled shape(s)`]],
    // Rule 1's planting is the EXACT defect this gate missed for 11 days: a token name written with its `--` prefix
    // inside the artifact's own comment. Colour-for-colour identical to a clean mark, and unparseable.
    ['a comment a parser refuses (--radius-control)', put('badcomment.svg', `<!-- rx 6 is --radius-control -->\n${base}`), ['never parses']],
    ['a missing logo', path.join(dir, 'nope.svg'), ['does not exist']],
  ];

  // A case names the fragments its verdict must contain, and each fragment may land in a DIFFERENT finding:
  // the hairline planting is refused twice (rule 6 for the stroke, rule 7 for the measured bytes), and a colour
  // that is both off-token and off-bar is named by rule 2 and rule 4. Requiring one finding to carry every
  // fragment would make a gate that reports more honestly score as a broken detector.
  let wrong = 0;
  for (const [name, p, expected] of cases) {
    const got = await faviconFindings(p);
    const ok = expected.length === 0 ? got.length === 0 : expected.every((e) => got.some((f) => f.includes(e)));
    console.log(`${ok ? 'ok   ' : 'WRONG'} ${name.padEnd(58)} ${got.join(' | ') || 'PASS'}`);
    if (!ok) wrong++;
  }
  rmSync(dir, { recursive: true, force: true });
  console.log(`\n${cases.length} planted favicon cases, ${wrong} wrong (floor ${TAB_LINE_FLOOR_PX} device px, byte minimum ${TAB_FULL_PIXEL_MIN} pixel)`);
  process.exit(wrong ? 1 : 0);
}

const target = process.argv[2] ?? SVG;
const findings = await faviconFindings(target);
const svg = readFileSync(target, 'utf8');
const paints = paintLiterals(svg);
console.log(`${target}: paints ${paints.join(' / ') || 'nothing'}; ${Object.keys(themeTokens()).length} colour tokens in ${THEME}`);
if (!findings.length) {
  console.log('PASS: the document parses, carries provenance naming its row/ground/weight, regenerates from design/logo-tab.mjs byte for byte, paints the shapes the logo table declares, uses only @theme tokens, sits on ONE plate, draws only lines the logo\'s own table names for that plate, holds every line at the 3.0 graphic bar (4.5 for a one-line mark), never makes a reserved join-path hue the ground, has bytes at the 16px slot, carries no dashed line in a document that names an operator pick, and sits on the plate the ratified ground names (eleven rules in two halves: document 1/6/7/8/9/10/11 delegated to design/logo-tab.mjs, colour 2/3/4/5 here — D485 + D494 + D498 + D547 + D572)');
  process.exit(0);
}
findings.forEach((f) => console.log(`FAIL: ${f}`));
process.exit(1);
