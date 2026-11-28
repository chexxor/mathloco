// round26-options.mjs — what round 26 prices: the EQUATOR'S COLOUR, and the ABBREVIATED MARK. (2026-11-27)
//
//   npm run round26            # measure every row, both grounds; writes design/grill/round26/report.json
//   npm run round26:specimen   # the page the operator chooses from, built from that record
//
// THE LETTER THIS ROUND ANSWERS, verbatim (operator, 2026-11-27):
//   "Don't forget to produce variations of the logo with the equator with different colors, and remove the hidden
//    side of the equator from the favicon."
//   "Alternatively, prioritize using primary colors to represent the two curved lines from the equator to the
//    north pole, and make the right-angle marks the same color as the north pole indicator. The favicon, then, can
//    be just the north-pole mark, the right-angle indicators, and the curved triangular slice they enclose and
//    remove the full circle and sphere from the favicon for this abbreviated version of the logo."
//
// THREE GROUPS, because the letter asks three different questions and a row must answer one of them:
//   E — the EQUATOR (the `rear` + `front` arcs) in a different colour, on the logo the site already draws. A line:
//       bar 3.0 (D101). "Variations" means the round prices every declared @theme hue that clears the bar against
//       its own ground, and prints the ones that do not.
//   P — the operator\'s "Alternatively": the two MERIDIANS in the primary hues, the two RIGHT-ANGLE MARKS in the
//       same colour as the POLE DOT. Byrne\'s device (D481) is that a line\'s colour is its NAME, so this row says
//       "these four lines belong together" in ink rather than in words; the price is that the ring and the equator
//       then share a name with nothing, and the marks stop naming the meridians they sit on.
//   A — the ABBREVIATED MARK: the pole dot, the two meridians, the two right-angle marks, and the FILLED slice they
//       enclose (`lune` in design/logo-faces.mjs), with no ring and no sphere. This is the first mark in this repo
//       that fills a REGION, so it is priced against the region\'s bar (1.35, D101) as well as the lines' bar (3.0),
//       and `check:favicon`'s rule 3 had to be re-derived to say a fill is not a line (S118).
//   B — the middle road: the FULL sphere with the hidden half of the equator simply not drawn. The operator\'s first
//       sentence asks for the hidden arc gone from the favicon; group A goes further and removes the ring too. B is
//       the row that satisfies the first sentence without the second, so it is priced rather than assumed away.
//
// WHY A ROUND AND NOT A SHIP. Colour is operator-ratified (D316) and the tab\'s framing is an operator pick
// (ToDo 36, D498), so this round PRICES and ships nothing except its own record. Rows are registered in the tab
// instrument so `check:favicon` can regenerate any of them byte for byte; a priced row that is not registered
// produces a finding about the harness where the operator needs a finding about the colour (D494).
//
// WHAT "PRIMARY" MEANS HERE, stated rather than guessed. @theme declares exactly four hue families that the logo
// already uses as line names on an ink ground: the warm family (`accent`, `accent-on-ink`) and the three reserved
// join-path hues (`path-calendar`, `path-mobilizon`, `path-discord`, each with an `-on-ink` twin). Rule 3 of the
// tab gate admits only those, so "primary colours" can only mean colours from that set — a row naming anything
// else is refused by the gate, and the round records the refusal rather than quietly dropping the row (D479).
import { LOGO_SLOTS } from '../../src/lib/logo.mjs';
// The gold E4 row paints the candidate round 24 solved. `candidateName` is the ONE function that names a family's
// candidate per ground, so a round-26 row and a round-24 row cannot spell the same colour apart (D316).
import { candidateName, GOLD_FAMILY } from './round24-options.mjs';

// The framing every E/P/B row uses is the framing the operator already picked for the tab (D498): the ink box of
// the whole figure, weighted so the thinnest stroke reaches 1.5 device px at 16 px. Round 26 changes PAINT and
// SHAPE SET, not framing, so a row\'s delta is about colour or about the hidden arc, not about scale.
export const SPHERE_FRAME = { frame: 'sphere', weightAt: 16, floorPx: 1.5 };
// The abbreviated mark\'s own frame: the ink box of the five drawn parts, square, because the tab is a square slot.
export const MARK_FRAME = { frame: 'markSquare', weightAt: 16, floorPx: 1.5 };
export const TAB_SIZES = [16, 32, 48, 64];
export const GROUNDS = ['ink', 'paper'];

// The mark, in the operator\'s own words: "the north-pole mark, the right-angle indicators, and the curved
// triangular slice they enclose". The slice is `lune` — the spherical triangle the two meridians and the equator
// arc between their feet enclose — and every line the mark draws lies on it (design/logo-faces.mjs samples the
// geometry: `linesOnFace('lune')` answers rear, front, left, right, angleL, angleR, dot).
export const MARK_SLOTS = ['left', 'right', 'angleL', 'angleR', 'dot'];
export const MARK_WITHOUT_MERIDIANS = ['angleL', 'angleR', 'dot'];
// The whole figure minus the hidden half of the equator: everything the favicon draws today except `rear`.
export const NO_REAR = LOGO_SLOTS.filter((s) => s !== 'rear');

const warm = { paper: 'accent', ink: 'accent-on-ink' };
const surface = { paper: 'ink', ink: 'band-text' };

export const ROWS = [
  // ---- E: the equator in another colour, on the logo as drawn ----
  { id: 'E0', group: 'E', label: 'CONTROL — the tab as it ships: one paint for every line', reading: 'the ring, both equator arcs, the meridians, the marks and the dot are all the same ink. There is no second colour anywhere on the mark, so "the equator in a different colour" is not an option the shipped tab can express — every E row below is a delta from this one.' },
  { id: 'E1', group: 'E', label: 'the whole equator (both arcs) in the warm family', paint: [{ slots: ['rear', 'front'], token: warm }], reading: 'the great circle that makes the ring read as a sphere is the coloured line; the meridians, marks and pole stay the surface colour. Cheapest reading of the ask: no new token, and the warm hue is the one the site already uses for the left meridian on paper.' },
  { id: 'E2', group: 'E', label: 'the HIDDEN arc only in the warm family — the visible arc stays the surface', paint: [{ slots: ['rear'], token: warm }], reading: 'the dashed arc is the half of the equator the sphere hides from itself. Colouring only it says "this is the far side" twice — once with dashes, once with hue. It is the reading closest to "remove the hidden side", because it makes the hidden side the only thing that looks different.' },
  { id: 'E3', group: 'E', label: 'the two meridians in the warm family, everything else the surface', paint: [{ slots: ['left', 'right'], token: warm }], reading: 'the lines that carry the metaphor are the coloured ones. On paper this is already the logo (row C paints the left meridian `accent`), so on paper this row is a step TOWARD the hero, not away from it.' },
  { id: 'E4', group: 'E', label: 'the whole equator in the true gold round 24 solved (candidate, not a token)', goldSlots: ['rear', 'front'], colours: 'goldRing', base: 'pair', goldRing: { paper: candidateName(GOLD_FAMILY, 'paper'), ink: candidateName(GOLD_FAMILY, 'ink') }, reading: 'the gold-ness the operator asked for in ToDo 35, moved from the ring to the equator. It costs the same two candidate tokens round 24 priced, and it fails rule 3 exactly the way round 24\'s gold ring fails it: a candidate is not a declared @theme token, so a gold tab cannot ship until the operator ratifies the token (D316).' },

  // ---- P: the operator\'s "Alternatively" ----
  { id: 'P1', group: 'P', label: 'meridians in the warm family; marks + pole in the join-path green', paint: [{ slots: ['left', 'right'], token: warm }, { slots: ['angleL', 'angleR', 'dot'], token: { paper: 'path-mobilizon', ink: 'path-mobilizon-on-ink' } }], reading: 'the two curved lines are one colour and the three things that NAME them are another, which is what the letter asks. The price: the marks stop naming the meridians (they are Byrne\'s notation for "these two lines are the related pair"), and the marks\' colour is a reserved join-path hue — rule 3 admits it as a line colour, rule 5 refuses it as a ground.' },
  { id: 'P2', group: 'P', label: 'meridians in the join-path teal; marks + pole in the warm accent', paint: [{ slots: ['left', 'right'], token: { paper: 'path-calendar', ink: 'path-calendar-on-ink' } }, { slots: ['angleL', 'angleR', 'dot'], token: warm }], reading: 'the same structure with the two hue families swapped: the meridians take the colour the site uses for the calendar channel, the marks and the pole take the club\'s own warm accent. On ink both pairs clear 3.0; on paper the teal is the one that has to be measured, not assumed.' },
  { id: 'P3', group: 'P', label: 'meridians in the surface colour; marks + pole in the warm accent', paint: [{ slots: ['angleL', 'angleR', 'dot'], token: warm }], reading: 'the shortest version of the ask: only the pole and its two right-angle marks change, everything else stays the shipped single ink. Two paints in total, the fewest of any P row.' },
  { id: 'P4', group: 'P', label: 'meridians in the join-path green; marks + pole in the join-path teal — two primaries, no warm', paint: [{ slots: ['left', 'right'], token: { paper: 'path-mobilizon', ink: 'path-mobilizon-on-ink' } }, { slots: ['angleL', 'angleR', 'dot'], token: { paper: 'path-calendar', ink: 'path-calendar-on-ink' } }], reading: '"primary colours" read as the channel hues the site actually paints. It is the row most likely to fail on arithmetic rather than taste: the reserved hues are the ones the tab gate measures closest to the 3.0 line, and on ink the teal pair sits at 2.97 against the plate, which is UNDER the bar. The round prints that rather than dropping the row (D479).' },

  // ---- B: the sphere with the hidden arc not drawn ----
  { id: 'B1', group: 'B', label: 'the whole figure, minus the hidden equator arc', mark: NO_REAR, base: 'pair', colours: 'pair', reading: 'the operator\'s first sentence taken literally: the far half of the equator is simply not drawn. What is lost is the depth cue the dashes carried (the sixth ruling in src/lib/logo.mjs says the distinction between the two arcs IS what makes the ring read as a sphere); what is gained is a line at 16 px that does not have to survive a dash.' },
  { id: 'B2', group: 'B', label: 'the near hemisphere filled, hidden arc not drawn', mark: NO_REAR, fill: 'disc', fillToken: surface, base: 'pair', colours: 'pair', reading: 'the shading idea the logo header names as an open question ("add shading as if there were a light source") — the disc of the near hemisphere painted in the surface colour, its boundary lines still drawn. A filled region is held to the LAYER bar (1.35), not a line\'s 3.0 (D101).' },

  // ---- A: the abbreviated mark ----
  { id: 'A1', group: 'A', label: 'the mark, slice filled in paper, lines in the warm accent', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: { paper: 'panel', ink: 'paper' }, colours: 'warm', weightAt: 16, floorPx: 1.5, reading: 'the operator\'s mark, as written: pole dot, two meridians, two right-angle marks, the curved triangle they enclose painted, no ring, no sphere. The slice is the ground on the other side of the band (paper on an ink plate), the lines that name it are the warm accent. Every paint is a token the logo already uses on this ground.' },
  { id: 'A2', group: 'A', label: 'A1 with the slice in the panel token instead of paper', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: 'panel', colours: 'warm', weightAt: 16, floorPx: 1.5, reading: 'the same mark with the slice one step lighter than the page. Priced separately because the fill is what the lines sit ON: a lighter slice raises the line-vs-slice contrast from 3.01 to 3.17 and the slice-vs-plate contrast from 17.15 to 18.04, which is the difference between the marks clearing 3.0 and the marks clearing it with room.' },
  { id: 'A3', group: 'A', label: 'the slice painted in the warm accent, the lines knocked out in the surface colour', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: warm, colours: 'pair', weightAt: 16, floorPx: 1.5, reading: 'the inverted reading: the region is the coloured thing and the meridians are gaps in it. At 16 px a knocked-out line is a line of plate colour, so the "lines" here are the plate showing through the slice — the mark still reads as a wedge, and the names drawn on it are the thinnest thing in it.' },
  { id: 'A4', group: 'A', label: 'the slice and its lines in ONE paint (the merged wedge)', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: { paper: 'ink', ink: 'paper' }, colours: 'pair', weightAt: 16, floorPx: 1.5, reading: 'what happens if the fill and the lines share a colour: the meridians, the marks and the pole are the same bytes as the slice at every tab size, so the operator\'s named parts are not visible. Priced because it is the row a reader would get by picking "the pair" without thinking about the fill, and the raster below proves it (one paint, one shape, a solid wedge).' },
  { id: 'A5', group: 'A', label: 'the mark WITHOUT the meridians: marks, pole, filled slice', frame: 'markSquare', mark: MARK_WITHOUT_MERIDIANS, fill: 'lune', fillToken: { paper: 'panel', ink: 'paper' }, colours: 'warm', weightAt: 16, floorPx: 1.5, reading: 'the boundary of the slice is drawn by the fill itself, so the two meridians are the only lines the region already says. This is the mark at its fewest strokes, and it is the one that survives 16 px best — the question is what it stops meaning: without the meridians there is no pair of parallel lines, and the pair IS the club\'s metaphor.' },
  { id: 'A6', group: 'A', label: 'A1 weighted to the 1.0 device px floor instead of 1.5', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: { paper: 'panel', ink: 'paper' }, colours: 'warm', weightAt: 16, floorPx: 1.0, reading: 'the lighter end. Round 23 measured that a 1.0 device px stroke DOES paint bytes (T2: 4 fully covered pixels at 16 px on both rasterizers), so this is a real option, not the D119 failure the 0.75 px row was. The cost is that the marks are 1 px wide in a 16 px glyph.' },
  { id: 'A7', group: 'A', label: 'A1 on a paper plate (the mark inverted)', frame: 'markSquare', mark: MARK_SLOTS, fill: 'lune', fillToken: 'ink', colours: 'warm', weightAt: 16, floorPx: 1.5, reading: 'the same mark on a light tab. On paper the warm accent is 5.77 against the plate and 3.01 against a paper slice — under the graphic bar, so the slice must be darker than the lines. Priced because favicon chrome is often light, and a mark that only works on ink is a mark that only works on half the browsers.' },
];

export const TAB_ROWS = ROWS.map((r) => ({
  id: r.id,
  frame: r.frame ?? SPHERE_FRAME.frame,
  weightAt: r.weightAt ?? SPHERE_FRAME.weightAt,
  floorPx: r.floorPx ?? SPHERE_FRAME.floorPx,
  mark: r.mark,
  fill: r.fill,
  fillToken: r.fillToken,
  colours: r.colours ?? (r.paint ? 'repaint' : 'pair'),
  base: r.base ?? 'pair',
  paint: r.paint,
  goldSlots: r.goldSlots,
  // `goldRing` is the CANDIDATE name per ground, carried by design/grill/round24/report.json and re-declared by
  // logo-tab's `withRingGold`. Dropping it here would make the row a `goldRing` plan with no paint to solve (D501).
  goldRing: r.goldRing,
  label: r.label,
  group: r.group,
  reading: r.reading,
}));

// The bars this round quotes, read from their one home rather than typed here.
export { FACE_LAYER_BAR, FACE_LINE_BAR } from '../logo-faces.mjs';
