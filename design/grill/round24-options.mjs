// round24-options.mjs — what round 24 paints: the GOLD PRICE on the logo's LINES (2026-11-26).
//
// THE OPERATOR'S TWO SENTENCES, verbatim (2026-11-26, answering ToDo 35 of the walk):
//   "35. Approved. I'd like the globe circle to be gold, though."
//   "Applies to every surface, yes."
// The first half of 35 is the FACE pick and it is CLOSED: **(b) refuse a face** — no region ships, and round 22
// stays a priced round (D316). The second half is a NEW ask, and it is not a face ask: the "globe circle" is the
// ring, the sphere's outline, which is a LINE. A line is held to the graphic bar (3.0, D101), not a layer's 1.35,
// and it is drawn on two grounds and at four surfaces — the hero (paper), the share card (ink), the tab (16 px) and
// every other page's `<img src="/favicon.svg">`. "Every surface" is the operator's own scope, so a gold that clears
// the hero and fails the tab is not an option, it is a defect.
//
// WHY A ROUND RATHER THAN A HEX. `@theme` declares **no gold** (D316 retired the name `gold` and moved the warm role
// to `--color-accent` at hue 35.7), so "make the circle gold" cannot be executed by editing one file: it needs a
// token, and a token needs a colour that survives every bar on every ground at every size. That is arithmetic, and
// arithmetic that has not been run is a guess (D479). So this round prices the candidates, prints the token each
// one would cost, and ships nothing: colour is operator-ratified (D316), and the pick is ToDo 38.
//
// WHY THE HUE AND CHROMA COME FROM ROUND 23'S SEARCH SPACE. One home per rule (D449): `GOLD_HUES`, `GOLD_CHROMAS`
// and the gold-ness floor are declared once, in `round23-options.mjs`, because round 23 solved that space against
// the tab's pair bar and round 22 priced faces in it. Re-exporting the pair round 22 chose (`GOLD_FAMILY`) is what
// stops a fourth gold with a fourth arithmetic appearing beside the first three.
export { LOGO_SLOTS as SLOTS } from '../../src/lib/logo.mjs';
// Re-exported, never re-typed: `design/round24.mjs` reads the gold search space from THIS file and never from
// round 23's options directly, so the rounds stay decoupled from each other and the space keeps one home. The
// assertion that the family this round paints is inside that space lives in `round22-options.mjs` and runs on
// import, so a gold no other record knows about stops this round instead of quietly adding a fourth one.
import { GOLD_FAMILY, GOLD_HUES, GOLD_CHROMAS, GOLD_L_FLOOR } from './round22-options.mjs';
export { GOLD_FAMILY, GOLD_HUES, GOLD_CHROMAS, GOLD_L_FLOOR };

// The warm family the palette DOES declare, keyed per ground the way logo-tab.mjs keys its own `WARM_TOKEN`: a
// family is not one colour, it is a pair, because the measured pair says one token cannot serve both grounds
// (@measured 2026-11-25 by npm run round23: `accent` is 5.77 on paper and 2.97 on ink — under the 3.0 graphic bar).
export const WARM = { paper: 'accent', ink: 'accent-on-ink' };

// Which slots a row repaints. `ring` is the sphere's outline — the thing the operator named. The other entries
// price "how much gold before it stops being the sphere's colour and becomes the logo's colour": the pole dot, and
// the two right-angle marks, which are the lines Byrne's notation uses to NAME a line.
export const GOLD_SLOTS = {
  ring: ['ring'],
  ringDot: ['ring', 'dot'],
  ringDotMarks: ['ring', 'dot', 'angleL', 'angleR'],
};

// A row is a repaint SET, not a colour: the runner solves the colour per ground from the family, exactly as
// LOGO_COLOURS carries a pair per ground rather than one colour.
export const ROWS = [
  {
    id: 'R0', label: 'the shipped colouring (row C) — the CONTROL, painted as the site has it',
    slots: [], family: null, control: true,
    reading: 'the ring is `ink` on paper and `band-text` on ink: the sphere outline is the same colour as every other surface line, so the figure carries no second colour on its body at all. Everything below is priced against this row, and a candidate that cannot reproduce it measures nothing (D481 §c).',
  },
  {
    id: 'R1', label: 'the ring in the site\'s own warm family (`accent` / `accent-on-ink`) — costs NO new token',
    slots: GOLD_SLOTS.ring, family: 'warm',
    reading: 'the cheapest reading of "gold": the role called `gold` before D316 renamed it is `--color-accent`, already painted by the left meridian. It costs no token, and it is the option most likely to fail on arithmetic rather than taste — the warm token is under the graphic bar on the ink ground, and it puts the sphere\'s outline and one meridian in the same colour, which under Byrne\'s rule says they are the same kind of line (D481).',
  },
  {
    id: 'R2', label: 'the ring in a true gold (hue 75 C 0.14), solved per ground — one new token per ground',
    slots: GOLD_SLOTS.ring, family: 'gold',
    reading: 'the operator\'s sentence read literally: only the globe\'s circle turns, the naming lines keep the Byrne row-C colours, so the notation still says which lines are which. This is the row the pick is most likely to be.',
  },
  {
    id: 'R3', label: 'the ring AND the pole dot in gold',
    slots: GOLD_SLOTS.ringDot, family: 'gold',
    reading: 'gold on the two things that are not lines-with-a-name: the sphere\'s body and the point where the meridians meet. The dot currently carries `path-mobilizon`, a reserved join-path hue, so repainting it spends a hue the join pages use as a channel (round 3b) — that cost is printed in the row\'s own token table, not assumed.',
  },
  {
    id: 'R4', label: 'the ring, the dot AND both right-angle marks in gold — maximum gold',
    slots: GOLD_SLOTS.ringDotMarks, family: 'gold',
    reading: 'the most gold the logo can carry while staying row C elsewhere. The right-angle marks are Byrne\'s naming device — the marks that say "these two lines are the ones being related" — so painting them in the sphere\'s colour is the option that costs the notation most, and the round prices that rather than deciding it.',
  },
  {
    id: 'R5', label: 'the ring in gold at hue 62 (the other pair in the search space) — the wider hue gap',
    slots: GOLD_SLOTS.ring, family: 'gold', hue: 62,
    reading: 'the same ask one step round the hue wheel. The ink lines sit at oklch hue 81.4, so a gold at 75 is 6.4 degrees from the colour of the meridians and a gold at 62 is 19.4: still one hue family, and the question is whether the ring should be told from the meridians by HUE at all or only by lightness.',
  },
];

// ---------------------------------------------------------------------------
// THE TAB HALF: the framing the operator already picked, and no other.
// Row T1 is the shipped tab (D498, ToDo 36): `sphere` framing — the ink bounding box of the whole figure — with
// the `pair` colour plan and the weight solved so the thinnest stroke reaches 1.5 device px at 16 px. The values
// are copied from `round23-options.mjs`'s T1 row rather than restated from memory, and `design/round24.mjs`
// ASSERTS them by regenerating the artifact and comparing its bytes with `public/favicon.svg`: a framing that
// cannot reproduce the shipped document measures a tab the site does not have (D481 §c; D501: the incumbent is
// read from the bytes). `colours: 'pair'` is the BASE the un-repainted slots keep their colour from — a gold plan
// repaints the named slots and leaves every other line exactly as this surface ships it today.
// ---------------------------------------------------------------------------
export const TAB_BASE = { id: 'T1', frame: 'sphere', colours: 'pair', weightAt: 16, floorPx: 1.5 };
export const TAB_SIZES = [16, 32, 48, 64];

// The token names this round proposes, so a pick does not have to invent naming later. `…-on-ink` is the
// convention the palette already uses for the ink ground (`accent-on-ink`, `path-calendar-on-ink`).
export const PROPOSED_TOKEN = { paper: 'gold-line', ink: 'gold-line-on-ink' };

// The hue/chroma pair each gold row solves, and the assertion that keeps every one of them inside the ONE search
// space. R5's hue 62 is the other pair the space offers; a row naming a hue outside it is a fourth gold with a
// fourth arithmetic, which is the defect the one-home rule (D316) exists to stop.
const famOf = (row) => (row.family === 'gold' ? { H: row.hue ?? GOLD_FAMILY.H, C: row.chroma ?? GOLD_FAMILY.C } : null);
for (const r of ROWS) {
  const f = famOf(r);
  if (!f) continue;
  if (!GOLD_HUES.includes(f.H) || !GOLD_CHROMAS.includes(f.C))
    throw new Error(`round24-options: row ${r.id} paints hue ${f.H} chroma ${f.C}, outside the search space (hues ${GOLD_HUES.join('/')}, chromas ${GOLD_CHROMAS.join('/')}). Fix the row or widen the space in round23-options.mjs — do not add a third gold.`);
}
export const familyOf = famOf;

// The NAME a candidate would ship under, per family per ground. One function, because the runner that declares the
// candidate and the tab registry that names it must not spell the same token apart. The default family keeps the
// clean proposed name; the hue-62 family is suffixed, because two tokens cannot share a name.
export const candidateName = (fam, ground) =>
  `${PROPOSED_TOKEN[ground]}${fam.H === GOLD_FAMILY.H && fam.C === GOLD_FAMILY.C ? '' : `-h${fam.H}`}`;

// ---------------------------------------------------------------------------
// THE TAB ROWS, in the shape `design/logo-tab.mjs` generates a document from.
// These are registered in the tab instrument's row registry (logo-tab imports this list), so `check:favicon`'s
// regeneration rule can re-derive a gold tab byte for byte instead of reporting "no tab row X". A finding about a
// colour is worth showing the operator; a finding about an unregistered id is a harness fact wearing a finding's
// clothes. Ids are unique across both homes, and logo-tab asserts that on import.
// `goldRing` names are the CANDIDATE names above: the colour they resolve to is carried by
// `design/grill/round24/report.json`, which logo-tab re-declares, so a specimen artifact regenerates from its own
// record (D501) rather than from a typist's memory.
// ---------------------------------------------------------------------------
export const TAB_ROWS = ROWS.filter((r) => r.slots.length).map((r) => {
  const f = famOf(r);
  return {
    id: r.id,
    frame: TAB_BASE.frame,
    colours: r.family === 'warm' ? 'warmRing' : 'goldRing',
    base: TAB_BASE.colours,
    weightAt: TAB_BASE.weightAt,
    floorPx: TAB_BASE.floorPx,
    goldSlots: r.slots,
    ...(f ? { goldRing: { paper: candidateName(f, 'paper'), ink: candidateName(f, 'ink') } } : {}),
    label: r.label,
    framing: `T1's framing and T1's weight (${TAB_BASE.floorPx} device px at ${TAB_BASE.weightAt}px); the ${r.slots.join('+')} slot(s) turn, every other line keeps the shipped tab's colour`,
    reading: r.reading,
  };
});
