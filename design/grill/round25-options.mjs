// round25-options.mjs — what the MS44 grill prices, and nothing else.
//
//   npm run round25            # measure every row; writes design/grill/round25/report.json
//   npm run round25:specimen   # the page the operator chooses from, built from that record
//
// Why these rows and not others: the operator's answer at **D503 §c** ("do it") opened **MS44**, whose ask is
// one subject per section (`.notes/roadmap-home-sections.md` §C.1, **S119**). The rule is a *layout* rule, so
// the choice has to be made by looking at boxes, not by reading prose about boxes. Every row here is a byte
// delta on the SHIPPED built page (`design/round25.mjs`), at the four widths the rig owns, and each row changes
// exactly one of the five open questions, so a delta belongs to one ask:
//
//   A — what makes the hero's meeting block read as ONE card with two zones (the date zone before the copy
//       zone, the page's existing 3.0-contrast date treatment surviving the move);
//   B — how a reader learns there is more behind this date (a count line, a card edge peeking from behind,
//       or both);
//   C — how much the "the rest of the list →" action weighs, and where it sits in its section;
//   D — which section owns the "There is no syllabus…" paragraph once it leaves the hero;
//   E — where the club's history and facts go once they leave the topics section.
//
// The last row is the delegate's pick: the rows the delegate would buy, stacked. It is priced like every other
// row rather than asserted, because the operator has to see what the combination costs, not just the parts.
//
// Every class a row paints is checked against the BUILT sheet before the run and a class the scanner never
// emitted THROWS (D110 / record 0018): a variant that names a class no build produces paints nothing, and the
// specimen would be a claim about a page nobody built. So the vocabulary here is the vocabulary the site
// already ships — the panel, the control keyline, the label register — and a new treatment means a real class,
// not an invented one.

export const WIDTHS = [
  { w: 320, h: 900 },  // D114's floor
  { w: 390, h: 900 },  // the phone the rig treats as typical
  { w: 640, h: 900 },  // the tablet width the hero's two-column stack breaks at
  { w: 1240, h: 900 }, // the desktop the render gate quotes
];

// `frame` says which part of the page the photograph is of: 'hero' is what the browser shows at load,
// 'sections' is the same page with everything ABOVE the topics section hidden at parse time (the prelude in
// round25-prelude.js), because firefox's --screenshot takes the top of the page and a below-fold section
// otherwise never appears in a pixel. The BOXES are measured on that same load; hiding what is above a
// section does not move the section, it moves the frame.
export const OPTIONS = [
  {
    id: 'shipped',
    q: '—',
    name: 'the shipped home (baseline)',
    claim: 'one running list in the hero, facts and control loose at the end of the topics section, and the syllabus sentence read by a reader who came for a date',
    frames: ['hero', 'sections'],
  },

  // ---- A: the event card ----
  {
    id: 'card-plain',
    q: 'A',
    name: 'two zones, air only',
    claim: 'the date zone and the copy zone sit side by side with nothing drawn between them; the card is the pairing, not a box',
    frame: 'hero',
    card: 'plain',
    classes: ['flex', 'flex-col', 'sm:flex-row', 'gap-6', 'items-start', 'shrink-0'],
  },
  {
    id: 'card-plate',
    q: 'A',
    name: 'two zones inside a panel',
    claim: 'the pairing is carried by the surface the site already uses for a card: a rounded panel with a rule edge',
    frame: 'hero',
    card: 'plate',
    classes: ['border', 'border-rule', 'rounded-card', 'bg-panel', 'px-4', 'py-4', 'flex', 'flex-col', 'sm:flex-row', 'gap-6', 'items-start'],
  },
  {
    id: 'card-stamp',
    q: 'A',
    name: 'the date as a stamp',
    claim: 'the date zone is a solid plate and the copy sits beside it — the strongest zone split the shipped sheet allows',
    frame: 'hero',
    card: 'stamp',
    classes: ['bg-ink', 'text-band-text', 'px-4', 'py-2', 'rounded', 'shrink-0', 'flex', 'flex-col', 'sm:flex-row', 'gap-6', 'items-start'],
  },

  // ---- B: the stack affordance (each on top of card-plate, so the delta is the affordance alone) ----
  {
    id: 'stack-count',
    q: 'B',
    name: 'a count line under the card',
    claim: 'the page says how many dates it left out, in the register it already uses for that fact',
    frame: 'hero',
    card: 'plate',
    stack: 'count',
    classes: ['text-label', 'text-ink-3', 'mt-2'],
  },
  {
    id: 'stack-peek',
    q: 'B',
    name: 'a card edge peeking behind',
    claim: 'a second plate peeks out from under the first — the stack is shown, not counted, and it costs no words',
    frame: 'hero',
    card: 'plate',
    stack: 'peek',
    classes: ['-mt-2', 'ml-6', 'border', 'border-rule', 'rounded-card', 'bg-tint', 'py-2'],
  },
  {
    id: 'stack-both',
    q: 'B',
    name: 'the edge AND the count',
    claim: 'the stack is visible and the omission is stated — belt and braces, and the most ink of the three',
    frame: 'hero',
    card: 'plate',
    stack: 'both',
    classes: ['text-label', 'text-ink-3', 'mt-2', '-mt-2', 'ml-6', 'bg-tint', 'py-2'],
  },

  // ---- C: the topics control (each row also moves the control LAST, which is the R4 ordering fix) ----
  {
    id: 'ctl-inline',
    q: 'C',
    name: 'the shipped inline link, moved last',
    claim: 'the words and arrow already there, but after everything else in the section: ordering fixed, weight untouched',
    frame: 'sections',
    ctl: 'inline',
  },
  {
    id: 'ctl-keyline',
    q: 'C',
    name: 'a keyline control, last',
    claim: 'the action takes the control treatment the page already ships (rounded, keylined, label register) without taking a button\u2019s bulk',
    frame: 'sections',
    ctl: 'keyline',
    classes: ['inset-shadow-rule', 'rounded-control', 'px-4', 'py-2', 'font-semibold'],
  },
  {
    id: 'ctl-block',
    q: 'C',
    name: 'a full-width control block, last',
    claim: 'the action is dressed like the hero\u2019s secondary control — the heaviest reading of "go look at the whole list"',
    frame: 'sections',
    ctl: 'block',
    classes: ['w-full', 'flex', 'items-center', 'justify-center', 'px-8', 'py-4', 'rounded-control', 'inset-shadow-rule', 'bg-paper', 'font-semibold'],
  },

  // ---- D: where the no-syllabus paragraph goes ----
  {
    id: 'syl-topics',
    q: 'D',
    name: 'the topics section owns it',
    claim: 'the paragraph opens the section about what the club takes up, where a reader is already asking what happens in the room',
    frame: 'sections',
    syl: 'topics',
  },
  {
    id: 'syl-when',
    q: 'D',
    name: 'the "when we meet" band owns it',
    claim: 'the paragraph sits with the schedule band — the answer to "what is it like" next to "when is it"',
    frame: 'sections',
    syl: 'when',
  },
  {
    id: 'syl-footer',
    q: 'D',
    name: 'the closing block owns it',
    claim: 'the paragraph goes where the page stops selling and starts naming what exists — the shortest path out of the hero',
    frame: 'sections',
    syl: 'footer',
  },

  // ---- E: where the history and facts go ----
  {
    id: 'facts-footer',
    q: 'E',
    name: 'the closing block carries the facts',
    claim: 'the host line and the first-year line leave the topics section and sit in the closing block with the other standing facts',
    frame: 'sections',
    facts: 'footer',
  },

  // ---- the pick, priced ----
  {
    id: 'pick',
    q: 'pick',
    name: 'the delegate\u2019s pick: panel card + count line + keyline control last + topics owns the syllabus line + facts to the closing block',
    claim: 'every R4 answer in one row, so the cost of the combination is on the record and not assumed',
    frame: 'hero',
    card: 'plate',
    stack: 'count',
    ctl: 'keyline',
    syl: 'topics',
    facts: 'footer',
    classes: ['border', 'border-rule', 'rounded-card', 'bg-panel', 'inset-shadow-rule', 'rounded-control', 'px-4', 'py-2', 'flex', 'flex-col', 'sm:flex-row', 'gap-6'],
  },
];
