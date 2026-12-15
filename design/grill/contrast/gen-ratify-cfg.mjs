// gen-ratify-cfg.mjs — regenerate contrast/cfg-ratify.json: the colour assertions for the RATIFIED
// token block in src/styles/global.css.
//
// Why this exists (and why it reads the CSS rather than restating it): the grill solved every colour
// against a bar in the renderer, and ratify wrote those numbers into @theme. The failure mode after
// that point is drift — a token gets nudged by eye three months later and silently stops clearing its
// bar. So the token values in this config are PARSED OUT OF src/styles/global.css. The config cannot
// disagree with the artifact, and editing a token changes the assertion input.
//
// `expect` on every row is COMPUTED — by design/grill/okcolor.mjs, this repo's single colour transform,
// over the token values parsed out of global.css a few lines below. It is never typed from a grill
// record. node design/ratify-check.mjs then asserts two things: the renderer's verdict matches the
// DECISION (`must`), and the renderer's number agrees with okcolor's within 0.15.
//
// Why computed rather than remembered: the typed numbers went stale and nobody could act on them. At
// 67e7f89 `node design/ratify-check.mjs` printed 26 FAILURE(S) on a branch whose every shipped gate was
// green; 24 of them were "a token drifted" lines comparing a pre-D316 number against the palette D316
// and D546 shipped @measured 2026-12-03. A gate red for a reason no token change can fix is not a
// detector — it is noise that trains the next session to ignore it.
// What still catches drift is the verdict column: nudge `gold` from L 65 to L 70 and the row whose
// decision says "this clears 3.0" comes back FAIL and the gate goes red. Rows that are SUPPOSED to fail
// stay in the table as visible red lines for the same reason as gen-r6-cfg.mjs and gen-r7-cfg.mjs: a ban
// is a decision, and a decision needs its number re-printed every run.
//
// Run: node design/grill/contrast/gen-ratify-cfg.mjs
//      node design/grill/contrast-oracle.mjs contrast/cfg-ratify.json   # no --out: it writes contrast/out/
import { readFile, writeFile } from 'node:fs/promises';
import { contrastTriple } from '../okcolor.mjs';

const CSS = new URL('../../../src/styles/global.css', import.meta.url);
const css = await readFile(CSS, 'utf8');

// --- parse the @theme block: colour roles, elevation stops, and the legacy entries still in there.
const theme = css.slice(css.indexOf('@theme {'), css.lastIndexOf('}'));
const decl = (prop) => {
  const m = theme.match(new RegExp(`--${prop}:([^;]*);`));
  return m ? m[1].trim() : null;
};
const colour = (name) => {
  const v = decl(`color-${name}`);
  if (!v) throw new Error(`--color-${name} is not in the @theme block`);
  return v;
};
// a shadow token's first stop, as a colour the renderer can composite
const shadowStop = (name) => {
  const v = decl(name);
  if (!v) throw new Error(`--${name} is not in the @theme block`);
  const m = v.match(/rgba\([^)]*\)/);
  if (!m) throw new Error(`--${name} has no rgba() stop to composite: ${v}`);
  return m[0];
};

// Names only. This object used to carry its own copy of the four path colours; a second copy of a
// palette inside a probe is a second source of truth, and these four values were already 1 lightness
// step away from the ones @theme ships.
// Round 20 retired `panel` (work-order item 4) and the meetup/discord path hues (item 5): their rows
// left with the tokens they measured, and PATHS holds the two the logo's Byrne colouring names (D483 row C, D546).
const PATHS = ['calendar', 'mobilizon'];

// TWO STALE NAMES, fixed in the commit that measures them (D282's rule: a probe that reads a token the
// block no longer has is a probe that cannot run). `ink-hover` was retired by D316 - the primary button's
// hover fill is `accent-strong` now (DESIGN.md "Colour", the comment above the token in global.css), and
// the two bars the retired token was solved against are the same two bars, so the rows below keep their
// kind and their bar and take the current token's measured numbers.
const tokens = {
  paper: colour('paper'), tint: colour('tint'), // `panel` left @theme in round 20 (work-order item 4)
  ink: colour('ink'), hoverFill: colour('accent-strong'), ink2: colour('ink-2'), ink3: colour('ink-3'),
  rule: colour('rule'), gold: colour('gold'), goldOnInk: colour('gold-on-ink'),
  bandText: colour('band-text'), band: colour('ink'), // D89: the band ground IS ink
  e1stop: shadowStop('shadow-e1'), e2stop: shadowStop('shadow-e2'),
};
for (const p of PATHS) {
  tokens[`p_${p}`] = colour(`path-${p}`);
  tokens[`p_${p}_onink`] = colour(`path-${p}-on-ink`);
}

// Shipped Tailwind v4 palette, copied out of the built CSS (same values gen-r7-cfg.mjs read out of
// dist/client/_astro/Layout.*.css). Kept so the retired pairs stay assertable after apply deletes
// them from markup: they document WHY the token block has no red and no blue.
Object.assign(tokens, {
  white: '#ffffff',
  red50: 'oklch(97.1% .013 17.38)', red600: 'oklch(57.7% .245 27.325)',
  blue100: 'oklch(93.2% .032 255.585)', blue600: 'oklch(54.6% .245 262.881)',
  shippedShadowStop: '#0000001a', // read out of the built CSS: `grep -o "shadow-lg[^}]\{0,120\}" dist/client/_astro/Layout.*.css`
});

// `must` = the verdict the DECISION requires: pass | fail | layered | flat. `expect` is filled in by
// `computed()`, which returns null for a shadow stop: okcolor cannot composite an rgba stop onto a
// ground, the renderer can, so those rows are asserted on their verdict alone.
const tok = (t) => (t.startsWith('@') ? tokens[t.slice(1)] : t);
const computed = (a, b) => {
  const A = tok(a), B = tok(b);
  if (!A || !B) return null;
  if (/rgba\(/.test(A) || /rgba\(/.test(B)) return null;          // alpha: the oracle composites, okcolor cannot
  if (/^#[0-9a-f]{8}$/i.test(A) || /^#[0-9a-f]{8}$/i.test(B)) return null;
  return +contrastTriple(A, B).toFixed(2);
};
const R = (kind, name, a, b, bar, must, note) => ({ kind, name, bar, expect: computed(a, b), must, note, ...(kind === 'layer' ? { fill: a, ground: b } : { fg: a, bg: b }) });
const T = (name, fg, bg, must = 'pass', note) => R('text', name, fg, bg, 4.5, must, note);
const K = (name, fg, bg, must = 'pass', note) => R('keyline', name, fg, bg, 3.0, must, note);
const L = (name, fill, ground, must, note) => R('layer', name, fill, ground, 1.35, must, note);
const S = (name, top, onto, label, must, note) => ({ kind: 'shadow', name, top, onto, label, bar: 1.35, expect: null, must, note });

// The ±0.15 agreement between okcolor and the renderer is the assertion that still means something:
// round 7 found the hand-rolled oklab->XYZ math in design/light-roles.mjs 0.19 off for cyan, because
// oklch(50% .11 205) lands on the sRGB gamut edge (red channel pinned at 0) and that math does no gamut
// mapping. okcolor reports out-of-gamut rather than clipping it, so when the two oracles disagree here,
// the token is a colour a browser will render differently from the spec it is written in. Every pair in
// this table agrees to 0.00 @measured 2026-12-03 by node .design/tmp-okcolor-vs-oracle.mjs; the only
// rows that differ are the three shadow rows, where expect is null for exactly that reason.
const pairs = [
  // ---- adopted text roles on paper (round 4, D89) ----
  T('ink on paper', '@ink', '@paper'),
  T('ink-2 on paper (secondary text, chip label, cancelled title)', '@ink2', '@paper'),
  T('ink-3 on paper (meta, dated line, "time not set")', '@ink3', '@paper'),
  // The @gold token is the logo's sphere body (D546), not a reading colour. These two rows are the
  // number that says so: the approved gold measures 3.07 on paper and 3.23 on a panel, under the 4.5
  // text bar @measured 2026-12-03 by `npm run round27` (design/grill/round27/report.json, `gold.bytes`).
  // The numbers this file carried (4.82 / 4.61) belong to the PRE-D316 gold, which became `accent`.
  T('REFUSED gold as text on paper: gold is a line, not a sentence', '@gold', '@paper', 'fail', 'the logo paints gold as a drawn line; a gold sentence would fail AA (D546) — the number this row prints is the reason gold is not a text role'),
  T('ink on tint (secondary hover fill) — tints carry INK', '@ink', '@tint'),
  T('ink-2 on tint', '@ink2', '@tint'),
  // The three `panel`-fill text rows left in round 20 (work-order item 4): `panel` left @theme with
  // its last paint site, so the ground these pairs were solved against is gone with it.

  // ---- the primary hover fill (D316: the accent family is the only hue allowed on a control, so the
  // fill is `accent-strong`, #7e3320) --------
  T('primary hover: band-text on the accent-strong fill', '@bandText', '@hoverFill', 'pass', 'D316: the accent family is the only hue allowed on a control, so the hover fill is accent-strong and its label is band-text'),
  L('primary hover fill vs the resting ink fill', '@hoverFill', '@ink', 'layered', 'the BINDING bar here is 1.35, not 4.5: a hover fill that close to the resting fill simply does not read as a change (D105)'),

  // ---- focus rings: one role per ground (the ring is a boundary, so bar 3.0) ------------------
  K('focus ring on paper: gold', '@gold', '@paper', 'pass', "clears the 3.0 boundary bar, and only just: round 27 chose L 65 because round 24's L 65.5 printed 3.00 and measured 2.9996 - on the bar is not over it (D546)"),
  K('focus ring on the band: band-text', '@bandText', '@band'),

  // ---- the ink band (D89: at most one per screen, ground = ink) ----
  T('band-text on the band', '@bandText', '@band'),
  T('gold-on-ink as text on the band', '@goldOnInk', '@band'),
  T('the paper gold on the band: AA-clear on its own', '@gold', '@band', 'pass', "so the two golds are not a legibility fix - they are the ground-keyed table (D116). The TEXT bar is what no single gold can satisfy: no hue-75 chroma-0.14 lightness clears 4.5 against BOTH grounds (L 55 = 4.59 paper / 3.74 ink; L 60 = 3.74 / 4.59) @measured 2026-12-03 by design/grill/okcolor.mjs --solve-style windows, printed in design/grill/round27/report.json"),

  // ---- the logo's two Byrne primaries, paper side and band side (round 2 + D99; round 20 kept only
  // these two and retired the chip construction with the hues it was reserved for) ----
  T('path-calendar on paper', '@p_calendar', '@paper'),
  T('path-mobilizon on paper', '@p_mobilizon', '@paper'),
  T('path-calendar-on-ink on the band', '@p_calendar_onink', '@band'),
  T('path-mobilizon-on-ink on the band', '@p_mobilizon_onink', '@band'),
  K('path-calendar as a line on paper (the logo\'s meridian)', '@p_calendar', '@paper'),
  K('path-mobilizon-on-ink as a line on the band', '@p_mobilizon_onink', '@band'),

  // ---- boundaries: ONE rule role, two grounds (D99) ----
  K('rule on paper', '@rule', '@paper'),
  K('rule on the band', '@rule', '@band'),
  K('notice: rule keyline on paper', '@rule', '@paper'),
  // The `rule keyline on a panel fill` row left in round 20: `panel` left @theme (work-order item 4),
  // and the grounds `rule` clears are paper, tint and the band - all three are in design/grill/palette-remap.mjs PAIRS_.
  K('the logo body as a keyline on paper', '@gold', '@paper'),
  K('the logo body as a keyline on the band', '@goldOnInk', '@band'),

  // ---- fills and elevation against the 1.35 layer bar ----
  L('tint vs paper', '@tint', '@paper', 'flat', 'a hover fill, not a layer'),
  S('elevation level 1 contact edge', '@e1stop', '@paper', '@ink', 'layered', 'solved to clear the bar (D105)'),
  S('elevation level 2 first stop', '@e2stop', '@paper', '@ink', 'layered', 'solved to clear the bar (D105)'),

  // ---- BANNED, asserted to keep failing (each is why a token exists or does not) ----
  T('BANNED gold on a tint', '@gold', '@tint', 'fail', 'under AA, and under the 3.0 graphic bar too: the sphere body paints a paper or ink plate only (D546)'),
  T('BANNED a paper-side path hue as band TEXT', '@p_calendar', '@band', 'fail', 'why path-*-on-ink exists (round 2 / D99). As a KEYLINE the same pair clears 3.0, so this row is stated as text: the ban is about writing a word in the paper-side hue on the ink band, not about drawing a line with it.'),
  T('BANNED band-text as a label on the paper gold', '@bandText', '@gold', 'fail', 'band-text is a label on a dark ground (D89); painted over the light gold the logo draws, it is not a label any more (D546)'),
  T('FIXED ::selection: paper on ink (was white on book-theme amber)', '@paper', '@band', 'pass', 'Layout.astro: the shipped amber pair was under AA'),
  T('RETIRED shipped Discord error: red-600 on red-50', '@red600', '@red50', 'fail', 'under AA (D102)'),
  T('RETIRED shipped hero CTA: blue-600 on blue-100', '@blue600', '@blue100', 'fail', 'under AA (D102)'),
  S('RETIRED shipped shadow-lg stop', '@shippedShadowStop', '@paper', '@ink', 'flat', 'decoration: under the layer bar (D105)'),
  L('RETIRED shipped error fill red-50 vs white', '@red50', '@white', 'flat', 'D102'),
  T('RETIRED shipped amber as text (book-theme #f59e0b)', '#f59e0b', '@paper', 'fail', 'D82/D88: template leftover — this row is the number that says it is not a text colour'),
];

const cfg = { page: 'blank', width: 1240, tokens, pairs, solves: [] };
for (const p of pairs) if (p.expect === undefined) p.expect = null;
await writeFile(new URL('./cfg-ratify.json', import.meta.url), JSON.stringify(cfg, null, 1));
console.log(`wrote cfg-ratify.json: ${Object.keys(tokens).length} tokens (parsed from src/styles/global.css), ${pairs.length} pairs`);
