# Design System

Ratified 2026-11-01 (`design-ratify`, phase 3). Decisions with their reasoning: `.notes/DECISIONS.md`
D82–D109 and `design/records/`. Machine record: `design/decisions.json` (61 keys, @measured 2026-11-18 by
`design/decisions.json` — the count its own top-level keys; the file has grown since the ratify, so a session that
re-reads it gets a bigger number and that is the truth, not a drift). Every ratio below
was read back out of the Firefox renderer (`design/grill/contrast-oracle.mjs`), not computed from the
oklch by hand — where the two disagree, the renderer won and the older number is corrected in
`design/grill/contrast/gen-ratify-cfg.mjs`'s header.

Character: **playful — plurality made possible through mathematics.** Energy comes from contrast of
size, weight and colour used with intent, never from oversized-everything. Decided 2026-10-31 (round 1,
operator overrode the calm-editorial recommendation).

Tokens live in one place: `src/styles/global.css` → `@theme`. If a value is not in that block, it is
not a design value.

## Colour — named roles only

**Ground** is the plain word for the surface a colour sits on: the colour *behind* a word, a ring, a button or a
fill. `paper` is the page's ground, `ink` is the ground inside the one dark band, `panel` is a card's ground.
Every contrast number in this file is a **pair** — a role against the ground it is painted on — and a number
quoted without its ground is not a fact. That is why the palette carries `-on-ink` twins (D116) and why a tint
(`panel`, 1.05 against `paper`) is not a layer (the layer bar is 1.35).

The table below is the 2026-11-14 palette (D316): the commissioned read's hexes (docs/design-critique-2026-11-14.md
§3) mapped onto these role names, re-solved wherever a role's own bar disagreed. Every number is printed by
`npm run check:contrast`, which reads the tokens out of `src/styles/global.css` and runs them through
`design/grill/okcolor.mjs` @measured 2026-11-14 — the same arithmetic the renderer agreed with to ±0.15 in the
rounds that chose them (D101), and the same file `design/grill/palette-remap.mjs` used to solve them.

| Role | Value | Means | Measured |
|---|---|---|---|
| `paper` | `oklch(97.35% .0139 88.7)` `#faf6ec` | the page ground | — |
| `panel` | `oklch(99.09% .0123 91.5)` `#fffcf3` | a quiet fill, **not** a layer | 1.05 vs paper |
| `tint` | `oklch(91.92% .0285 74.3)` `#f0e2d0` | hover fill, chip ground; carries ink | ink on tint 14.53 |
| `ink` | `oklch(18.92% .0149 81.4)` `#17130c` | text, and the ground of the one dark band | 17.15 on paper |
| `accent-strong` | `oklch(42.22% .109 35.35)` `#7e3320` | the primary button's hover fill (the role `ink-hover` held) | 7.83 under `band-text`, 2.10 over `ink` |
| `ink-2` | `oklch(45.17% .0252 85.9)` `#5c5546` | secondary text, chip label, cancelled title | 6.84 |
| `ink-3` | `oklch(50.5% .03 86)` `#6c6451` | meta, the dated line, "time not set" | 5.44 paper, 5.72 panel, 4.61 tint |
| `rule` | `oklch(60% .04 86.6)` `#8b7f65` | the only boundary role | 3.66 paper, 3.85 panel, 3.10 tint, 4.69 ink |
| `accent` | `oklch(50.57% .1321 35.7)` `#a2432a` | quiet action, notice word, focus ring, caution keyline | 5.77 text and keyline |
| `accent-on-ink` | `oklch(66% .10 35.7)` `#c77b67` | the accent as the band may paint it | 5.69 on ink |
| `band-text` | `oklch(96% .012 88)` `#f5f1e9` | text on ink; also the primary button label | 16.43 on ink |
| `path-calendar` / `-meetup` / `-discord` / `-mobilizon` | `51/.11/205`, `49/.15/315`, `52/.15/262`, `51/.11/145` | one reserved hue per join path | 4.90 / 6.27 / 5.23 / 5.09 on paper |
| `path-*-tint` | `93% .03 <hue>` | chip track, deliberately flat | 1.12–1.15 vs paper |
| `path-*-on-ink` | `64/.11/205`, `64/.15/315`, `64/.15/262`, `64/.11/145` | the same four paths on the dark band | 5.78 / 5.15 / 5.41 / 5.77 |
| `gold` | `oklch(65% .14 75)` `#c08000` | the logo's sphere body on a paper ground: ring and both equator arcs (D546) | 3.07 paper, 3.23 panel, **2.61 tint** — a gold line on a tint is a smudge, so the body is painted only on paper or ink |
| `gold-on-ink` | `oklch(60% .14 75)` `#b07100` | the same body solved for the ink ground (the tab plate, the share card) | 4.59 ink, 3.74 paper, 3.17 tint |

Two rows are new since that table was written: `gold` and `gold-on-ink`, the logo's sphere body, solved by round 27 and asserted by the same gate @measured 2026-12-03 by `npm run check:contrast` (**25 colour tokens, 42 asserted pairs**).

Two things the round had to change rather than adopt. The read's `--rule #dfd6c2` measures **1.34** against
paper — under the 3.0 boundary bar and under the 1.35 layer bar, so it is not a line, it is a smudge; `rule` is
the same hue family solved to clear 3.0 on every ground it is ever drawn on. The read's `--amber #e9a63f` is
**not adopted**: 1.95 against paper is a band, not a tint, and it is 0.043 OKLab from Amazon orange, inside this
repo's own 0.05 same-colour bar (D88). And the hues moved: the new ink sits at hue 81.4, so mobilizon's olive
(105) was 24 degrees from it — one channel, not two — and discord's orange (35) was the accent's hue. Discord
takes its own brand's blue (262), 134 degrees from the accent and 57 from the calendar. `check:contrast` prints
every gap and fails one under 40 degrees (round 3b).

**Never** use a Tailwind palette colour (`text-gray-600`, `bg-blue-100`, `text-red-600`) where a role
exists; use the role, and never write a hex — `check:contrast` fails any paint literal in `src/` outside
`src/styles/global.css`. **Never** add a signal hue: the system has no red and no amber, and severity is
carried by the notice's keyline and word (D102). **Never** put `accent` on a `tint` — the pair reads (4.89),
which is exactly why it is a grammar rule rather than a legibility one: tints carry ink, the accent carries
paper (D102). **Never** put `accent` on `ink` (2.97): an invisible ring, and the band takes `accent-on-ink`
instead (D116). The round-4 rule that a keylined control may never sit on a `panel` is **retired** — `rule`
against the new panel measures 3.85, above the 3.0 boundary bar (D316). **Never** let a coloured fill express
a state (every shipped state fill measures 1.05–1.18 = flat).

Bars, non-negotiable: **4.5** text (3.0 for text at/below the `display-2` step), **3.0** for a boundary
or graphic, **1.35** for "this is a separate layer", **24px** minimum target, **44px** for every pressable
block at phone widths (D139: the bar belongs to the tap, not only to the primary).

**A hover always goes lighter.** `ink` → `accent-strong`, `paper` → `tint`; a control that darkens on hover
next to one that lightens is two grammars. On the layer bar this is not cosmetic: round 6 measured a hover
fill sitting 1.29 from the resting fill, which is FLAT — the hover simply does not happen. Legibility is not
the binding bar for the hover fill either: `band-text` clears 4.5 across `L` 42..79 at this hue, so the layer
bar decides the lightness, and 42.22 clears it with room (2.10).

**One hue on a control: the accent family** (S038). A control may carry `accent`, `accent-strong` or
`accent-on-ink` and no other hue — the join-path hues belong to a path, not to a button.

**Focus rings take one role per ground:** `outline-accent` on paper (5.77) and `outline-band-text` on the
dark band (16.43), always with `outline-2 outline-offset-2`. `accent` on the band is 2.97 = an invisible
keyboard ring, and the shipped artifact proved that failure mode twice (`focus:shadow-outline-blue` was
a Tailwind 2 name that generated nothing).

**The one open colour question.** `accent` is 0.091 OKLab from Target red and `accent-strong` 0.071 from UMN
maroon, both inside D88's 0.135 "not a commerce brand" bar; the adopted ink is 0.046 from Amazon ink, inside
the 0.05 same-colour bar @measured 2026-11-14 by `node scripts/check-contrast.mjs`. The gate prints these as
notes and fails if a token drifts *closer* than the recorded number. Moving the accent to the nearest
hue-35.7 candidate that clears 0.135 (`#915848`, 5.27 on paper) is the operator's call, not a delegate's.

## Spacing — 4px grid, eight steps

| Tailwind step | 1 | 2 | 3 | 4 | 6 | 8 | 12 | 16 |
|---|---|---|---|---|---|---|---|---|
| px | 4 | 8 | 12 | 16 | 24 | 32 | 48 | 64 |

Rows and lists sit on **8px row padding, 16px between rows, 24px above a list, 32px between grid columns** (R6 /
D214, applied 2026-11-05; this replaced round 6 Q4's "comfy" pair of 12px padding with 24/32/48 gaps). The one
exception is the thread list on `/`: row F (2026-11-17, **S061**) took the air above that list and above the notice
that stands in its place to **8px** (`mt-2`), because that is the margin inside a band, not a row. Notice padding is
12/16 - R6 ruled rows, not notices.

**Section air is one step at every width, not a responsive ramp:** **48px** (`py-12`) on every landing-page band -
reasons, the horizon shelf, the schedule, the join section - and **64px** (`mt-16 mb-16`) at the page's own top and
bottom edges. Round 6's ramp (48/32 base, 48/48 at `sm`, 128/96 at `md`) is gone: the operator ruled one number, and
the phone pays the same trim as the desktop (D214).

**That one number is superseded across bands as of 2026-11-17 (**S061**, **D427**, the operator accepting round 18's
row F).** The three below-fold bands - the reasons section, the horizon shelf, the schedule - now carry **32px**
(`py-8`), and the margins inside them - the card margins, the copy margins, the air above the thread list - carry
**8px** (`mt-2`). What keeps 48px is `/join`'s sections (`mt-12`) and the hero's own air, and the page's own edges keep
`mt-16 mb-16`: row F's selector named three accessible section names, not the page. Measured as a pair by the round
that decided it and reproduced by the shipped page: `edges` and `rows` are the 2026-11-05 pair, and F's row took
**168px off the document at 1240, 1024, 640 and 390** - the shipped page went from **2973px / 28.5% empty in 8 runs
(847px, biggest 164px) / 6.32% painted** to **2805px / 24.3% empty in 7 runs (682px) / 6.7% painted** @measured
2026-11-17 by `npm run round18` and re-measured on the shipped tree by `npm run check:rhythm`, which now prints the
F row's numbers for `shipped`. What it costs the reader is meeting **8px above eleven blocks instead of 48** inside
those three bands; the ladder did not move, and `py-8` and `mt-2` are steps 4 and 2 of the eight.

**What that bought, measured as a pair rather than assumed** - the two `design/rhythm/report.json` rows in git, same
instrument, same six widths (the page then carried **one** upcoming row; today it carries two, see "Vertical rhythm
is ruled and applied"): **−320px of document height and −289px of empty run at 1440/1240, −320/−260 at 1024,
−192/−137 at 640, −176/−113 at 390, −176/−114 at 320**; at 1240 the empty share falls **30.8% → 25.7%** and painted
rises **8.41% → 9.13%**, one whole empty run disappears at every width, and the biggest run falls **196px → 148px**.
@measured 2026-11-05 by `npm run check:rhythm` (D220 - it also records why the pair is 8px better than the sum of
the two options, and why 320/390 *gained* hero air and still got shorter).

**Never** use a step outside that set. The 20px orphan (`mt-5`, `sm:mt-5`: 5 writes) maps to **24** in
`design-apply`; `gap-3.5` (14px) → **12**, `gap-1.5` (6px) → **8**. If no step fits, change the scale,
do not write `p-[13px]`.

## Type — one face for content, one for chrome, 1.200 ramp

Round 8 (operator ruling, 2026-11-02): the reading ladder went up 10% and the chrome tier did not move.

| Token | Size | Line height | Use |
|---|---|---|---|
| `text-micro` | 11.1px | 16px | chip label, notice meta — the nav narrow tier went with the dead labels (D117) |
| `text-label` | 13.3px | 16px | buttons, meta, status word, the nav labels **below** the scale step |
| `text-nav-label` | 16px | 20px *(derived)* | nav labels and the nav date chip **above** `--breakpoint-nav-scale` (420px) — MS70 |
| `text-nav-wordmark` | 21.1px | 28px *(derived)* | the nav wordmark above the same step — MS70 |
| `text-nav-label-wide` | 19.2px | 24px *(derived)* | nav labels and the nav date chip **above** `--breakpoint-nav-wide` (640px) — MS72 |
| `text-nav-wordmark-wide` | 25.3px | 32px *(derived)* | the nav wordmark above the same step — the step `text-subhead` already occupies — MS72 |
| `text-body` | 17.6px | 24px | body copy, and the nav wordmark below the step |
| `text-lede` | 21.1px | 28px | intro paragraph, card title |
| `text-subhead` | 25.3px | 32px *(derived)* | section heading |
| `text-heading` | 30.4px | 40px *(derived)* | page heading |
| `text-display-1…4` | 36.4 / 43.7 / 52.4 / 62.9px | 40 / 48 / 56 / 68px | **the locator** — one element per screen: the when/where line once real schedule work exists, the page `h1` until then |

Leading is carried by the size token — never write a bare `leading-*` next to a size (three such writes
survived in the island's states until round 8; `leading-6` is 24px, the token value, so deleting them moved
nothing and removed a write no gate read). Serif body copy reads at `leading-prose` (1.6).

**Every line box in that table is derived, and `node design/ratify-check.mjs` re-derives it from the sizes in
the block** (section 1f): the non-display steps take "next 4px multiple ≥ size × 1.2", the display steps take
the smallest 4px multiple ≥ size × 1.05, and each display line box must clear its measured ink depth
(`design/fonts/display-fit-chrome.json`, chrome face at weight 800 — clearance today **7 to 11px**). That gate
exists because of this round: 24px is 1.5 line spacing at a 16px body and **1.36** at 17.6px, so a size raise
that carries its leadings over by hand is a silent ratio change. `micro`/`label` are the exempt pair — their
16px line box is ratified (D100, round 6) so a control's height lands on the grid.

**Measure: a prose block never runs past `max-w-measure` (32em).** It is `em`, not `ch`, and that is a
measured correction: `ch` is the advance of the **"0" glyph**, not an average character, and PT Serif prose
averages **0.455 em** per character on the built page, so a "70ch" cap would have allowed ~93 real characters —
no cap at all. 32em ÷ 0.455 em ≈ 70 characters of serif prose; in the chrome face (0.612 em) the same 32em is
~52 characters, which is why the cap belongs on prose blocks rather than on every text block. Applied to the
two section-intro ledes (they sit in a 1164px box at 1240) and to the 404/chat ledes, where it replaces
`max-w-2xl` — a 672px cap that meant 77 characters at the old lede size and 70 at the new one, i.e. a rule
whose meaning moved with the ramp.

**Measured line length (`npm run lines:measure`, reports in `.design/render/`):** the widest prose line on the
landing page is **72 characters** @measured 2026-11-14 by `node design/line-length.mjs / 1240 1440 --no-build`
(it was 76 before round 8's ramp and 69 after it — the number moves with the boxes, so it is re-taken, not
remembered): the two hero ledes sit in **672px/675px** boxes at **71 and 72**, the Meetup/Discord paragraph in a
**563px** box at **72**, and the probe's own verdict line reads `outside the 40-75 ch band: none` at both
widths. Card copy runs 29-38 at 1240, and at 320 the body box is **225-256px** at 26-31 characters (round 8,
`design/records/0021-vertical-rhythm-is-three-numbers-that-disagree.md`). Most prose on this site still sits **under** the 40-75 character band, because the boxes
are narrow — that is the standing finding, and it is the reason a size raise was safe here but a *wider box*
would not be. **The schedule row's prose was the uncapped exception** (D313): `data-copy-prose` now carries
`max-w-measure`, so the wrapper — inheriting 16px — caps at **512px** and the paragraph inside it lands on the cap;
longest measured row line **58 characters** at 1240 (a venue line at 17.6px in that 512px box); at 320 the lane is
244px, so the longest line inside it is **36** characters (the date sentence) and the venue lines break at **27** —
the "42 at 320" this doc carried is the page-wide figure, not a line inside a row
@measured 2026-11-14 by `node design/line-length.mjs /schedule 1240 1024 640 320 --no-build`. The `/schedule` "Add to a calendar" paragraph, also capped, sits in a
**563px** box at **72** characters.

**The two faces are 4% apart in x-height** (PT Serif 0.50 em, Public Sans 0.52 em,
`design/fonts/metrics.json`), so "the serif reads smaller" is not an x-height claim. What differs is the
advance: the serif averages **0.533 em** per character against chrome's **0.612 em** (`design/fonts/metrics.json`;
0.455 em measured on rendered sentences), so a bump to a content step costs fewer characters per line than
the same bump to a chrome step.

**One display step per screen: the screen's primary locator.** That is the one element answering "which
page is this, and when and where". Section `h2`s are `text-heading`, never a display step; a display
step never goes on a punchline, and never on two elements in one screen. Where the locator lives is
not permanent: **when a real dated line exists, the display step moves to it and the title steps down
to `text-heading`** (operator ruling 2026-11-01, D112 — the rule used to read "reserved for when/where",
which on a landing page whose event sections are switched off would have left the display step
reserved for content that does not exist, and flattened the title to 27.7px beside two 27.7px section
headings). Applied today: landing `h1` = `text-display-1` base / `text-display-3` at ≥sm, `h2`s and the
footer sum glyph = `text-heading`, 404 and chat `h1` = `text-display-1`. The step to display-3 is the rename's
(A15): one 11-letter word at display-2 holds 250.5px of a 672px column at 1240 and at display-3 holds 300.4px,
and the page costs +8px at 640 and nothing at 1240, 390 or 320 @measured 2026-11-08 by `npm run round16`; the
`sm:` bound is what keeps the 320 box (276px) from wrapping a 300px name. **A display step can only be priced in a
class the build emits.** Tailwind generates the utilities its scanner saw in `src/`, so an option that retypes a
utility no source file uses removes a rule and adds none: `sm:text-display-4` measured **−16px** at 640 with the
wordmark at 208.7px of ink, i.e. what display-1 paints — a shrink reported as a growth. `design/round16.mjs` now
throws when an option adds a class token the built CSS does not contain.

**Never** use `text-display-4` (62.9px) below a 375 viewport without a cap. The fits are measured in the face
the title actually renders in — Public Sans Variable at the weight it writes, `design/fonts/display-fit-chrome.json`
(sizes read from the block; `ratify-check` fails if the specimen measures other sizes). Longest real word
("Minneapolis") at each step, against the hero boxes `check:render` measures (**276px** at a 320 viewport,
**346px** at 390, **672px** at 1240): display-1 **214.9px** fits; display-2 **258px** fits; display-3
**309.3px** fits only above ~310px of box; display-4 **371.3px** needs ~372px. The whole club name at display-4
is **868px** nowrap, which is why the share card (1200px canvas) carries it on one line and a 343px content
width never can. Weight is not cosmetic: the same string at 800 is wider than at 700 (club name 502.3 vs 496
at display-1). Faces: PT Serif (`font-body`) for content — **400 and 700 both load** — and Public Sans variable
for chrome, installed from `src/styles/fonts.css`. **Never** set `font-weight: 500/600` on serif text: PT Serif
has no variable build, so it renders regular or bold and the weight you wrote is the weight you do not get.

## Radius

`rounded-control` and `rounded-card`, both **6px** from one base. Chips are not pills: a chip is
carried by its hue keyline plus its word, and a second radius role with no measured need is a third
thing to enforce. **Never** use `rounded-lg`/`rounded-md` (Tailwind's ramp) on a control or card.

## Elevation — hairline means on the page, shadow means above it

| Token | Value | Use |
|---|---|---|
| `inset-shadow-rule` | `inset 0 0 0 1px` `rule` | every boundary, on paper, on a panel, on a tint and on the band |
| `inset-shadow-rule-b` | `inset 0 -1px 0 0` `rule` | the ONE bottom-edge hairline: a column's opening rule under a micro-caps group name (round 9 §6, "/chat: group names micro caps with a rule"). A ring around the name would draw a box where the brief asks for a line; every other boundary stays the full ring |
| `inset-shadow-accent` | `inset 0 0 0 1px` `accent` | the caution variant of a notice, and the only edge that is legal on a tint |
| `inset-shadow-path-*` | 1px of the path hue | chip and tag keylines |
| `shadow-e1` | `0 1px 2px rgba(23,19,12,.165)` | something that floats: a menu |
| `shadow-e2` | `0 2px 5px -1px …,.22 + 0 12px 28px -6px …,.30` | something that floats over content |

Those are the token's numbers, not the page's: they are the stops composited at full alpha in
`design/grill/contrast/gen-ratify-cfg.mjs` (the `S('elevation level 1 contact edge', ...)` lines).
Read off the pixels Firefox actually paints under a 72px header, level 1 measures **1.25** at its
darkest row below the bar - **under** the 1.35 layer bar - and level 2 measures **1.78**, because its two
stops overlap at the contact edge. Level 1 does not make a surface read as a layer; level 2 does. Any
future "this shadow makes it a layer" claim has to be measured on the render, not on the token.
@measured 2026-11-08 by round17's edge probe (`design/grill/edge-probe.mjs`, the 11-row strip at the bar's bottom edge)
The stops are ink-tinted on purpose: a black stop wide enough to read at a wide blur paints a 2.10 grey
band.

**The header is chrome by its ring alone** (S027, D295 — operator ruling B1, 2026-11-13). `Navigation.astro`
's `<header>` carries **no** `bg-*` class: its computed background was the page paper (layer contrast **1.00**,
OKLab distance 0 @measured 2026-11-13 by `node design/round17.mjs --only shipped`), so `bg-paper` painted nothing
and only invited a reader to think the bar has a surface of its own. The one device separating it is the
`inset-shadow-rule` ring at **3.66** on paper @measured 2026-11-14 by `npm run check:contrast`. How much of the band actually differs from the page @measured
2026-11-13 by `node design/header-band.mjs .design/tmp-round17/shot-shipped-1240.png 71` (Linux native,
Firefox 159.0): **5.00%** of the 1240×72 band — 2.78% the ring's two rows, 2.22% the nav ink. `check:render`'s
`bands` section only sees elements with a `bg-*` class, so once a surface declares no ground this probe is the
instrument that still reports it.

**A keyline is a PAIR, and D316 re-solved `rule` for every ground, not just two.** The old `rule` measured
**3.01** on `paper`, **4.00** on the `ink` band, **2.88** on `panel` and **2.74** on `tint` @measured 2026-11-03
by check:ground and check:render — which is why round 4 banned a keylined control on a panel. The adopted rule
(`oklch(60% .04 86.6)`, `#8b7f65`) clears **3.66** paper, **3.85** panel, **3.10** tint, **4.69** ink
@measured 2026-11-14 by `npm run check:contrast`, so the ban is retired and a ring may sit on any ground the
palette has.

A ring is drawn ON A BOUNDARY, so it has two neighbours: the fill inside it (its own background, or
whatever shows through an unfilled box) and the ground it stands on. The operator's ruling
(D149-3c, 2026-11-03) is **a keyline may not straddle two grounds, and the fix is the placement, not
the number**. What that means when choosing a token:

- a `rule`-ringed box may now sit on `paper`, `panel`, `tint` or inside the band — the boundary role clears
  3.0 on all four (D316). It still may not *straddle* two different grounds: a ring has two neighbours and
  the weaker side is what the reader sees (D149-3c);
- a control that paints its own fill is ringed only where that fill **equals the ground it stands on**.
  `bg-paper inset-shadow-rule` is the shipped secondary for exactly that reason;
- a box on a tint that needs a caution edge takes `inset-shadow-accent`: **5.77** on paper and **4.89** on a
  tint @measured 2026-11-14 by `npm run check:contrast`, both over the 4.5 text bar — and the state has to
  actually be a caution, because using the accent to rescue a missing ring would be colour as decoration;
- `panel` is 1.05 against `paper` (a tint, not a layer: the layer bar is 1.35), so a tint was never doing the
  separation a ring does. Taking the ring off a tinted box costs no readable edge.

`check:render` measures both sides of every inset ring on every route the build emits and fails a straddle or a
ring under the bar (`design/emitted-routes.mjs` derives the set, so a new page is measured without being added to a
list; the literal `['/', '/404', '/chat']` this sentence used to name went stale the day `/schedule` landed);
`check:ground` fails the same pair off painted bytes, where a background image could move the pixels and not the
stylesheet. `design/records/0018-a-hairline-on-a-tint-is-under-its-own-bar.md` is the finding; `design/records/0024-*`
is the fix.

**Never** use a `border` for a keyline — it adds 2px and silently breaks the control-height
arithmetic. **Never** put a shadow on a card, or on a hovered card: cards are part of the page.
**Never** use `shadow-sm/md/lg` (measured 1.25 = decoration).

## Controls — heights are derived, not chosen

`height = ceil4(measured line box) + 2 × an S3 pad`. Pads come only from the spacing scale.

Round 8 left these heights alone **because the chrome tier did not move**: `text-label` is still 13.3/16, so
the primary is still 48 (the secondary was 40 then — D139 retired that step the following round), re-measured by
`check:render` at three widths after the ramp changed. That is the whole reason the reading ladder and the chrome
tier are separate decisions — a label step of 15/20 would make them 52/44 and re-open the nav fit, the notice's
48px one-line figure and the card's bands (measured in `design/grill/round8/report.json`).

**D139 (2026-11-03) retired 40px for buttons.** `check:render` carried two rules that cannot both hold for a
`inset-shadow-rule` control — the height rule demanded 40 and the tap rule demanded >=44 at 390 — and the
control that tripped neither was invisible only because the probe truncates a class string
(`design/records/0016-*`). Ruled: the **44 bar wins**, so primary and secondary are the **same height** and
differ by **fill**, not by size. `s40` survives as a **box** height (a notice, a schedule row's own padding) and
is no longer a button step.

| Step | Height | Use |
|---|---|---|
| chip | 24px | chip / inline status (spacing exception must hold) |
| `s32` | 32px | quiet button, inline controls — **not** a phone tap target: anything pressable at 390 must clear 44 |
| `s40` | 40px | **boxes, not buttons** (D139): a notice's own height, a row's padding. No pressable block sits here |
| `s48` | 48px | **every pressable block on the join path** — primary and secondary; the only step that clears the 44px AAA bar |

**Never** let one component family render at three heights (the shipped CTA measured 50 / 58 / 62px
across breakpoints) and **never** ship a control under 24px (the shipped 404 links measured 19px).

### A control names its role in the markup (D140)

Pressable blocks carry **`data-control="primary"`** or **`data-control="secondary"`**. `check:render` asserts
the height **per declared role** (48 +/-1) and fails any control with a control's paint (`bg-ink` or
`inset-shadow-rule`) that declares **no** role. The rules do not read a class string, because they cannot
be trusted to: the probe truncates it, and a control's grammar changed when a utility class was added at the
front (record 0016 measured 3 shipped 40px tap targets the gate was blind to for exactly that reason). This
is D116's rule — the specimen and the built page must report the same thing — applied to a control, and
`design/records/0009-*`'s rule for a slot: **the source publishes a name; a measurement matches the name.**

An in-sentence path stays a **link**, not a control: "a link inside a sentence keeps its 24px line". That is
how a block gets a second way out without a second button.

**One page, one primary** (MS35, S068). A built page carries **at most one** `data-control="primary"`: a second
primary on the same page is two answers to one question, and the schedule component has kept that fact in a
comment since the notice grammar landed — `src/components/Schedule.astro:378` reads "Printing it in the notice
too would put two `data-control=\"primary\"` controls in one…", a fact a reader can only find by opening the file.
`npm run check:primary-action` asserts it instead. Shipped: **6 built pages, one primary on `/`, `/join` and
`/404`, none on `/chat`, `/dates` or `/past`** @measured 2026-11-18 by `node scripts/check-primary-action.mjs`.
The **secondary** count is **not** bounded here: the artifact carries three secondary roles on `/` and three on
`/join` @measured 2026-11-18 by the same gate, so the corpus's "at most two secondary" is a foreign numeric
budget contradicted by our own shipped tree — refused as `DRAFT·secondary-budget`, the same class as §1's
refusal of Carbon's carrier count. What is ruled is that a control **names** its role (D140) and that one page
owns one primary.

## Buttons and chips

| Component | Construction | Measured |
|---|---|---|
| primary | `ink` fill, `band-text` label, 48px | 16.43, hover 7.83 |
| secondary | `paper` fill, `inset-shadow-rule`, `ink` label, **48px** (D139 — same height as primary; the difference is the fill), hover fill `tint`, and **on `paper` only** — a ringed control inside a tinted card straddles two grounds (D149-3c) | 17.15 label, 3.66 ring, 14.53 hover |
| quiet | `accent` label, 32px standalone; **no keyline inside a notice** | 5.77 |
| chip | **reserved, not shipped** — nothing on any page is a chip. What the join paths carry their hue in is the **word** (`text-path-calendar` on the two "Add to a calendar" anchors, `text-path-meetup-on-ink` and `text-path-discord-on-ink` on the band); the only surface called a chip is the nav date chip, `src/components/Navigation.astro:135`, which is `class="hidden xs:inline text-label text-ink-3 tabular-nums"` — sr-only hidden text with a date in it, so it has **no ground, no keyline and no 24px box**: it is the label an assistive tech reads, not this construction. The `ink-2` label on `path-*-tint` with an `inset-shadow-path-*` ring at 24px stays **defined and reserved** (MS36, D444): `node scripts/check-token-usage.mjs` reports the four tints and the four path keylines as `reserved`, with 0 class writes for any of them @measured 2026-11-18 by `node scripts/check-token-usage.mjs`, and `git log --all -S 'inset-shadow-path-'` returns only the token block and the round that wrote it, so the ring has never shipped. It stays in the token file because the machinery it needs is derived, not chosen: the track is a hue at 93% lightness flat against paper on purpose (1.12–1.15 vs paper, under the 1.35 layer bar, so a track is never the only cue), and the keyline is an inset shadow because a border adds 2px and silently breaks the control-height arithmetic (D98). A chip inside a tinted card would also straddle two grounds (D149-3c) — the placement is priced in its own round, never assumed. | 5.95–6.09 label, 3.18–3.25 edge (token pairs the palette solved; no page paints them yet) |

Every number in that table is a token pair, @measured 2026-11-14 by `node design/grill/palette-remap.mjs` — the
same table `npm run check:contrast` prints, and the same one the gate fails on.

A box has exactly **one** boundary. A notice's action therefore takes the `quiet` label with no keyline
of its own — a second `rule` hairline 12px inside the notice's own keyline reads as a double border. Because
the accent is also the caution colour, an in-notice action is
distinguished from the status word by an **underline at rest**, its lane, and its size — never by a
second colour.

## Notices, status words, freshness

- A notice = **word + keyline** on the page's own ground: edge `inset-shadow-rule` (3.66 paper / 3.85 panel /
  3.10 tint / 4.69 band @measured 2026-11-14 by `node design/grill/palette-remap.mjs`), word `ink`, body
  `ink-2`, meta `ink-3`, padding 12/16. One-line notice **48px**, two-line body **64px**. Caution variant:
  `accent` keyline and word (5.77 on paper, 4.89 on a tint); on the band, `accent-on-ink` (5.69). No fill.
  **A notice may sit on any ground whose ring does not straddle two grounds** (D149-3c). Round 4 banned a
  keylined notice on `panel` because `rule` measured 2.88 there; D316 re-solved `rule` to clear 3.0 on paper,
  panel, tint and band, so that ban is **retired** and the straddle is what the gate checks. `WhyJoinUs.astro`'s
  empty-thread list is the case the caution grammar exists for: the whole section is a tint, there is no paper
  to move it onto, and an empty list is a fact about the page's wiring rather than about the club.
  `check:render` measures every `role="status"` / `role="alert"` block in the built page and fails on a
  fill, on an inset other than 1px, on a keyline under the 3.0 graphic bar (the token pair is 3.66 on paper;
  the harness reads painted bytes, never the authored triple — D101/D116), on text under the 4.5 bar, or on a
  block under 48px.
- **A notice is one boundary** (operator ruling, 2026-11-03). The ring around a notice is the only edge in it,
  so nothing inside a notice may carry its own fill or its own ring: an action in a notice is an **inline link**
  (a sentence with a link in it) or a **quiet label** — `text-label font-medium text-ink`, underline at
  `decoration-rule`, `min-h-8` (32px), visible focus ring, **no** fill, **no** keyline, **no** `data-control`.
  A block control inside a notice is two boxes, one drawn twice: the Discord island shipped exactly that
  (`Try again` and `Read Discord` were `bg-paper inset-shadow-rule` boxes inside the notice's `inset-shadow-rule`).
  `check:render` fails a `role="status"`/`role="alert"` block containing any `a`/`button` that paints a fill, an
  inset ring, or declares a control role (`design/grill/render-measure.js` reports `actions` per notice).
  Outside a notice, the 48px block roles above still apply — this rule is about edges, not about size.
- **A painted notice is announced** (MS35, S068). The handle that paints the box — `inset-shadow-rule rounded-control`
  at the front of a block's class list — must also say what the box is to a reader who cannot see it: a **live
  region** (`role="status"` or `aria-live`) for a state the page may change into after load, an **assertive
  region** (`role="alert"`) for a failure, or **its own title as its first content** (an `<h*>`) when the state
  is there at load and reading order carries it. Before this rule the pairing existed only in the other direction:
  `check:render` styles the block **from** the role, and `grep -rn 'inset-shadow-rule' scripts` returned **0
  lines** @measured 2026-11-18 — a notice could be painted with no announcement and stay green. `npm run
  check:notice-announcement` is the detector now, and it prints the census so the exemption is visible: which
  handles carry a region and which announce themselves by title. What it **cannot** see, from static markup, is
  which of those states can change after load — that is why a title-only notice passes rather than fails, and
  whether the Discord `empty` state (`src/components/DiscordSummary.svelte:165`, title-first) should take a live
  region anyway is an operator question, not a gate's.
- Status is a **word**: `Scheduled` / `Cancelled` / `Past` in the series lane when stacked, in its own
  24px chip column when wide (measured: a word reflows +0px, a chip costs +7px). Cancelled title goes to
  `ink-2`.
- "Time not set" is stated **in the date lane** where the clock would be (`ink-3`), never defaulted to
  12:00 am, and never rendered as a date.
- Freshness is **one line, one register**, in the same slot on every surface: `ink-3`, tabular numerals, and the
  wording comes from `provenanceStamp()` in `src/lib/provenance.mjs` — **an age only for a stamp taken today or
  yesterday** ("today", "yesterday"), **the calendar date beyond** ("Copied from the club’s own calendar on Nov 13,
  2026") (**D322**'s register, **D431**'s threshold: `AGE_HONEST = 1`, and its reason — the only stamp this site prints
  is `data/events.json`'s `source.fetchedAt`, set by a step a human runs, so an age is never corrected against a newer
  read and grows into an apology instead of a fact; past the threshold the form is a calendar date, which a reader can
  check against their own clock and which cannot decay). A surface ruled date-free passes `allowDate: false` and still
  gets the age form of the same rule, coarsened by `ageSince`.
  `npm run check:provenance` fails a page that computes its own age outside that module: **46 source file(s), 6 built
  page(s), threshold 1 day(s)** @measured 2026-11-19 by `node scripts/check-provenance.mjs`, and it prints the register
  beside each page's date — `/` reads "Copied from the club’s own calendar on Nov 13, 2026 (6 day(s) old)". No staleness
  alarm: the harvested feed has gaps of 4, 10 and 4 days, so a short alarm threshold fires in an ordinary month; the age
  is stated, never alarm-raised.
- **The homepage carries the register beside its one date** (MS38, **D447**, ruling **S073**). The hero's when-line and
  the line naming which read it came from are one object in the hero block, so the date reads as maintained data rather
  than as copy the page typed. "Dynamically updated" is not a claim this tree can make, and three rulings make it so
  rather than leaving it open: the schedule is a derived snapshot nobody fetches at request time (**D73**), every route
  is prerendered, and the motion tiers stop at 150ms colour / 250ms movement with no pulse (**D115**, `check:reduced-motion`,
  whose rank-5 refusal `DRAFT·in-control-progress` is still parked). What the page can honestly carry is source plus
  read date. The styling half of the operator's word — fill, colour tier, the nav's date chip, placement — is priced in
  grill round 19 (`npm run round19`, `npm run round19:specimen`) and stays the operator's pick.

**Never** use strikethrough or colour as the only status cue. A date the club stopped announcing is retired **in the
file** — `STATUS:CANCELLED` with a raised `SEQUENCE`, the only mechanism RFC 5545 gives a client for dropping a date
it already holds (D72, D225, D370) — and **not painted on the page** (D223: a page of upcoming dates that shows a
finished evening is a lie with a friendly face). What used to be a single "**Never** hide a cancelled event from the
page while `/events.ics` announces `STATUS:CANCELLED`" line is restated here because the shipped design and that gate
rule contradict it: the page never paints one, and the file says it. `CANCELLED` is the retirement mechanism, not a
claim that the club called a meeting off — the source stops announcing old rows rather than cancelling them, so the
note beside any hand-authored cancellation says what is **not** claimed (D370). **Never** invent a threshold and call
it freshness.

## States: empty, loading, failed

- **Zero upcoming events converts.** It is not a sentence (104px, nothing to press) and it is never
  hidden (47px): status word, `text-lede` title, two-line body, a 48px primary, a second path (a 48px
  secondary or an inline link, D139), the dated line. An empty calendar stays distinguishable from a broken
  page **on the surface that shows a calendar**: the schedule band converts to that grammar, with its status
  word and dated line. The hero used to carry the signal in its label lane ("Next: Sat, Nov 7" becoming
  "Nothing scheduled"); since 2026-11-07 the hero opens with a locator about the club and no date at all, so
  there is no lane to convert (D239) — the requirement survived the move, it just lives where the calendar is.
- **Loading is one 24px `role="status"` line, no motion.** No spinner, no skeleton (the shipped skeleton
  material measures 1.05 fill / 1.18 edge = a rectangle pretending to be content). Reserve the height so
  the page does not jump when content lands.
- **Applied in `DiscordSummary` (apply 4c): the pending block IS that line.** It is the notice grammar
  (`inset-shadow-rule`, no fill, word `ink`, body `ink-2`, meta `ink-3`), and `min-h-20` reserves the
  fixed part of whatever lands: dated line 16 + `space-y-6` 24 + a card header 40 = **80px**. Measured in
  the built page: 80px at 1240, 100px at 390 (the meta line wraps), 124px at 320; inset ring **3.66**
  against its ground, word at **17.15** @measured 2026-11-14 by `npm run check:contrast` (D316). The deleted spinner painted 2px of `blue-600` — measured 4.98
  under the arithmetic path D116 replaced, and higher than that in painted bytes, which only strengthens
  the point: 2px of foreign hue is not the 1px `rule` ring the grammar names.
- **The pending sentence is also the JavaScript-off state.** It reads "The channel summaries have not
  loaded" and names the path out (Discord), so it is true whether or not the browser ever runs the fetch.
  That is how the error branch gets into the server-rendered HTML without the server calling the API.
- **Failure is the notice above with a retry**, and the retry inside a notice is a **quiet label**, not a block
  control (one boundary, 2026-11-03, which supersedes the "48px retry" half of D139 — D139's ruling that the
  two block roles are one height stands, and a retry outside a notice is still a 48px control). A quiet label
  is 32px, underlined, no fill, no ring, focus-visible ring on. The error branch must exist in the
  server-rendered HTML: a JavaScript-off visitor can otherwise never leave the loading branch.
- **Missing content is a designed state, never a build failure** (operator, 2026-11-01). A gate may fail a
  build when a feed is malformed; it must not fail one because the club has nothing scheduled. Empty
  sections get their own content instead.
- **Past events do not belong in the upcoming section.** Whether the site shows them at all is an open
  question for the post-design review; if it does, they live on a separate surface, never interleaved,
  and a past permalink keeps a `Past` status word rather than going 404.

## Layout rules that came out of the colour rounds

- **At most one dark band per screen**, ground = `ink`, text `band-text`. That is where the quote and
  interview cards live; cards inside it are flat with the same `rule` hairline (4.69 there, @measured 2026-11-14 by
  `node design/grill/palette-remap.mjs`). Today the
  one band is the footer, and the footer is the site's **exit**, so it carries paths, identity and date —
  never a slogan:
  - It must contain **pressable paths**. `check:render` fails a band with no link in it (D115); the band
    that used to sit here was a sentence with a pulsing glyph and zero links.
  - **No fill buttons on the band.** The primary control is an `ink` fill, and ink on ink is invisible,
    so band paths are links named by hue instead: `text-path-meetup-on-ink` (5.15) and
    `text-path-discord-on-ink` (5.41), the variants the token block solved for this ground (D316).
  - **The focus ring on the band is `outline-band-text`.** `accent` on ink measures 2.97 and is banned, and a
    headless screenshot cannot focus anything, so `check:render` cannot see a focus ring at all —
    `ratify-check` greps `Footer.astro` for the rings and fails if an `outline-accent` one comes back.
  - **Targets**: band path links pad to 32px like the nav; a link inside a sentence keeps its 24px line
    box, and the gate floor for any band target is 24px.
  - **Identity, not a locator**: the club name in `text-body` serif at every width, never a display step
    (D112 — the display step belongs to a screen's locator, never to a punchline), and the identity is the
    word alone: the `∑` summand went on 2026-11-16 under **S050/D379** (the operator's word: a fun unique
    thing, out of place on a page now designed), before which it sat inline at the size of the word beside
    it, `accent-on-ink`, `aria-hidden`, and **static**.
  - **Small print** carries place, date, and the facts the map above it needs qualifying — the calendar
    clause (round-5 communication read A5, D369) and one clause of attribution (D366, restated under
    "Attribution is one static line"). It carried place and date only until those two landed; no frequency
    (D92), and the old "All rights reserved" boilerplate went with the band it lived in.
  - **Every page the build emits ends with this band** (D307, 2026-11-14). `check:render` enforces the band's rules
    for a page that has one, and nothing asked whether a page has one at all: `/chat`, `/join` and `/404` ended on
    their last paragraph, so a visitor arriving from a shared link had the nav above and nothing below. `check:page-exit`
    walks the routes read off `dist/client` (`design/emitted-routes.mjs`, never a remembered list, D117) and requires
    the band, on the ratified ground, offering at least two paths out — **6** built pages, **6** with the band
    @measured 2026-11-16 by `npm run check:page-exit` (`/past` landed the day the count moved, D374). A route that is genuinely exempt has to say so here and in the
    gate's own list, not by omission.
- **Photo-free by construction**: no surface may require a photograph, because none of the club's
  existing images contains a person (D86/D94). The hero motif may be derived from the operator's own
  sphere diagram only.
- The nav is **one row at every width, `flex-wrap: nowrap`, one type tier per viewport**: links with 16px
  gaps, targets 32px tall (line box + py-2). Shape is D100's; the tier boundary is not (D117). Below
  `--breakpoint-nav-scale` (**420px**) the labels sit at `text-label` (13.3px) and the wordmark at
  `text-body` (17.6px); above it each takes the **next step of the 1.200 ramp** — `text-nav-label` 16px,
  `text-nav-wordmark` 21.1px — because a size bump that is not a rung is a new scale nobody ratified
  (MS70, **S157**, **D551**). **MS72 declares the second rung the same way**: above `--breakpoint-nav-wide`
  (**640px**) the labels take `text-nav-label-wide` 19.2px and the wordmark `text-nav-wordmark-wide` 25.3px —
  16 × 1.2 and 21.1 × 1.2, one more step of the same ratified ramp, and 25.3 is the step `text-subhead` already
  occupies, so the nav takes an existing rung rather than inventing one (the operator's "make the content in the
  nav bar 20% larger", 2026-12-03; **S162**, **D557**). It cannot start below 420: the row at the scale rung needs
  **351** where a 320 container offers **276**, so a third rung at the floor is 75px over the box and
  `flex-nowrap` (D100) makes that a failed probe rather than a wrap @measured 2026-12-03 by
  `node design/nav-lockup.mjs --no-build`. The sphere steps with the type — 24px below the wide step, 28px above
  it (`NAV_MARK_WIDE` in `src/lib/logo.mjs`): 24 × 1.2 = 28.8 is not a size the 4px grid has, so the wide rung
  takes 28, 16.7% larger. The **wordmark** is the club's own name — `Matheapolis` since the 2026-11-07 rename, `MPLS Math Club`
  before it — in `font-body` at the `text-body` step, ink, no accent: the old accent-coloured `Math` inside the wordmark depended on
  "Math" being a word inside the wordmark, and a coined single word has no word boundary to colour. (The `∑` summand
  went on 2026-11-16 under **S050/D379**; until then it sat only on the ink band, where `accent-on-ink` is the hue the
  contrast oracle allows, and never in the nav, where the row has no room for it — see the nav-fit arithmetic below.) It is the home path, and
  its `aria-label` carries the name. D100 rejected a 13px target, so do
  not shave the padding.
- **The nav carries the sphere beside the name, never instead of it** (Operator ToDo 37, **S155**, **D549**). The mark is
  `src/components/LogoMark.astro`, drawn from the same geometry table the share card draws from (`src/lib/logo.mjs`) —
  one table, three renderers (nav mark, tab, share card) since the hero stopped drawing it on 2026-12-03 (**S159**,
  **D553**) — filtered to `MARK_SLOTS` so the far half of the equator is **not drawn**, the same abbreviation the tab
  ships (**D547**). At 24px the ink box is still 117.4 viewBox units wide, so the scale is 0.2043 and the table's 1.3-unit
  stroke would land at 0.27 device px and paint nothing a visitor can see (**D119**); `markStrokes()` solves the weight for
  the 1.0 device-px floor the way the tab rows solve theirs (**D498**): ring and near equator 4.9 units → **1.002 device px**,
  meridians and right-angle marks 5.28 → **1.079** @measured 2026-12-03 by `node design/nav-lockup.mjs --no-build`
  (Linux native, Node 24.22.1, Firefox, faces settled). Painted at the wide rung's 28px the scale is 0.2385 and the
  **same** solved strokes land at **1.169 device px** @measured 2026-12-03 by the same probe: the mark steps by box,
  not by re-solved weight, because re-solving for 28 would put the 420 rung's thinnest line at 0.86 device px —
  under the floor for a viewport that is not the one being widened.
  `check:render` holds it to three numbers read out of the artifact rather than remembered here: the painted box
  within ±1 of the size the *rung this viewport is in* declares — `NAV_MARK.size` (24) below
  `--breakpoint-nav-wide`, `NAV_MARK_WIDE.size` (28) above it, both from `src/lib/logo.mjs` — exactly 7 shapes
  (`ring, front, left, right, angleL, angleR, dot` — a count is the only way to tell an abbreviation from a dropped
  line, **D480**), and the thinnest line at or above the floor the markup itself declares (`data-mark-floor`).
  The mark's own cost is measured, not assumed: the identity anchor is **129px** at the floor (24 mark + 8 gap
  inside the anchor + 97 wordmark), **148px** above the scale step (24 + 8 + 116) and **175px** above the wide step
  (28 + 8 + 139) @measured 2026-12-03 by `node design/nav-lockup.mjs --no-build` — 32px of the row at the two phone
  rungs, 36px above 640. The 16px variant was priced and refused: its thinnest line lands at **0.668 device px**, the
  20px one at **0.835**, both under the floor **D119** sets @measured 2026-12-03 by the same probe.
- **The label set is the wordmark plus `Dates`, `Chat` and `Ways in`.** `Schedule` and `Members` were dropped on
  2026-11-02 (D117): the build then emitted `index.html`, `chat/index.html` and `404.html` only, and `public/` has
  no redirect rules, so those two labels were links to the 404 page — on `main` as well as here. A nav item requires
  a page, and each label now has one: the schedule page landed 2026-11-07, the join page 2026-11-13 (MS14). At the
  320 floor the row **needs 266px** against a container that offers **276** — 10px of slack — and every number in it
  is a measurement, not arithmetic: identity anchor 129 (24 mark + 8 gap + 97 wordmark), `Dates` 36, `Chat` 29,
  `Join` 24, three 16px gaps @measured 2026-12-03 by `node design/nav-lockup.mjs --no-build` (Linux native, Node 24.22.1,
  Firefox 159.0, faces settled, the same needed-vs-available arithmetic `check:render` runs). **Above the scale step**
  (420px and wider) the same row needs **351**: anchor 148 (24 + 8 + 116 wordmark), `Dates 5 Dec` 91, `Chat` 35,
  `Join` 29, three 16px gaps @measured 2026-12-03 by the same probe — 25px inside the 376px box 420 offers, 229 inside
  640's, 813 inside 1240's. **Above the wide step (640px and wider) it needs 409**: anchor 175 (28 + 8 + 139),
  `Dates 5 Dec` 109, `Chat` 42, `Join` 35, three 16px gaps @measured 2026-12-03 by the same probe — 171 inside 640's
  580px box, 755 inside 1240's 1164px. The number a new nav element is priced against is therefore **runged**: 266 at
  the floor, 351 from 420, 409 from 640 — quoting one of them as "the nav's width" is the error MS70's row already
  named. Earlier lines here said
  **176px** (2026-11-03, when the wordmark was `MPLS Math Club`), **217px** (2026-11-07, two labels) and **257px**
  (2026-11-14, `Ways in` instead of `Join`); each was true of the row that existed then and is kept as history, not as a
  figure to quote. `--breakpoint-nav-narrow` (370px) and the narrow `text-micro` nav tier
  went with the dead labels — a tier that fits everywhere is not a tier. An arbitrary `min-[…]:` / `max-[…]:` bracket
  in live markup is banned outright, because the gates read tokens and a bracket writes nothing to any token.
- **A fourth label is paid for, not squeezed in.** `design/nav-fit.mjs` prices every candidate against the floor,
  one word per row @measured 2026-11-14 (Linux native, Firefox 159.0): `Join` 24, `Visit` 28, `Meet` 32, `Attend` 42,
  `Ways in` 47, `Connect` 52, `Meet us` 50, `Get here` 54, `Say hello` 57, `Come along` 74, `Get involved` 77. With
  `Schedule` kept, `Ways in` needs 280 — **4px over** the floor, and `flex-nowrap` means that becomes a failed probe,
  not a wrap. `Attend` fits by 1px and is not shippable. So the join label is paid for by shortening the schedule
  label: `Schedule` (59) → `Dates` (36) buys 23px and leaves 19px of slack, the same slack `Join` would have had, for
  a label that says what the page is. `Dates · Chat · Attend` fits by 24px, so the swap is not a one-off rescue: it is
  the row shape that has room for a third path. If the operator prefers `Join`, it is one line in
  `src/components/Navigation.astro` and the gate re-measures it the next run — the probe prints both rows side by
  side, so the choice is visible rather than argued.
- **The nav may carry the next date, subordinate to the label, and only where the row has room for it** (D311,
  2026-11-14). The chip is a `data-nav-date` span inside the same anchor, taken from the same
  `scheduleWindow(upcoming(), todayIn())` call the schedule page makes, `hidden xs:inline` (D329 lifted the tier from
  `sm` to `--breakpoint-xs: 380px`) because the row carrying it does not fit at the floor: at 320 the chip is hidden and
  the row needs **266 of 276**, and the chip is measured as a delta, not as arithmetic: the probe's **N0** variant is
  the shipped row with the `data-nav-date` span hidden, so the chip costs **0px** at the 320 floor (it is already
  hidden there — the probe proves the assertion instead of restating it), **40px** at 390 (`Dates` 36 → `Dates 9 Dec` 76),
  **48px** at the scale rung (43 → 91) and **57px** at the wide rung (52 → 109) @measured 2026-12-06 by
  `node design/nav-lockup.mjs --no-build` (Linux native, Node 24.22.1, Firefox), record
  `design/grill/nav-lockup/report.json`. MS77's clock word is the same price: `Dates Today` measures **76px** at 390
  — identical in width to `Dates 9 Dec` — **91px** at the scale rung and **110px** at the wide rung, so the chip costs
  **58px** there, 1px dearer than a numeric date @measured 2026-12-06 by
  `node scripts/render-snapshot.mjs --at 2026-12-05T17:00:00Z && node design/nav-lockup.mjs --no-build --out design/grill/nav-lockup/report-meeting-day.json` —
  the two records sit side by side because the chip's text is a function of the render clock and one file cannot hold both. The word is computed at request time
  and only on routes the server renders (**D588**): a prerendered page prints a date, never a "Today" that goes stale
  in the artifact.
  At 390 the row with the chip needs **306 of 346**, so the
  chip paints from 380 up and the round-3 read's criterion 5 ("visible at 390px") is met @measured 2026-12-03 by
  `npm run check:render:dist`. A date in the
  nav is chrome, not a dated surface: `check:dated-surfaces` fails a chip whose date is not **a** date
  `/dates` prints (the route moved from `/schedule` on 2026-11-16 under **D373**), and a chip when the page prints no date.
- **One name per page** (D309, 2026-11-14): the nav label is the page's name, and the `<title>` stem, the exit-band
  label and the page's own opening block must carry that word. `npm run check:naming` is the detector; aliases in
  prose ("When We Meet", "All 5 dates →") are counted and reported, not failed, because they do a different job.
- **The site's floor is 320px** (D114, operator ruling 2026-11-02), and `check:render` refuses to run a
  default width set that has dropped 320. What sets the floor changed with D117: it used to be the nav
  (3px of margin at 320); the nav now clears the floor by 10px (needs 266, offered 276) @measured 2026-12-03 by
  `node design/nav-lockup.mjs --no-build`, and the binding constraint is the hero
  primary control, which measures 48px at 310 and wraps to 64px at 300 — breaking the control grammar.
  Below the floor the gate says so rather than hiding it. Ask for the sub-floor widths any time with
  `RENDER_WIDTHS=1240,640,390,375,360,320,310,300 node design/render-gate.mjs /`. The **default** set is
  `1240, 640, 420, 390, 320` (D146, widened by MS70): 320 is mandatory, 640 is the `sm:` flip that lands inside the
  phone-landscape band, and 420 is the nav's scale step — a flip the matrix does not measure is a layout nobody has
  looked at, so the gate refuses a default set that drops it.

## A date is one object: leaf · copy · plate (ruled 2026-11-07, D231)

The schedule has **one dated surface**. Until 2026-11-14 the homepage printed the next open date inside its join
band and drew it with the same three parts; that card (and the sign-up cluster inside it) was removed on the
operator's `/join` objective — "`/schedule` stays the only surface that prints dates" — recorded as **D306** and
enforced by `check:dated-surfaces`, which fails any built page that prints a date without a ruling. The homepage now
prints the next meeting's own when-line and, beside it, the register line naming which read it came from (**MS38**,
**D447**); `npm run check:dated-surfaces` reads **3 of 6 built page(s) printing a date** — `/`, `/dates` and `/past` —
@measured 2026-12-06 by `npm run check:dated-surfaces` (Linux native, Node 24.22.1). The row below is what `/dates` prints, in this order:

> **The route moved on 2026-11-16 (**D373**): `/schedule` → `/dates`, and the round-5 read's Batch D gave the page of
> record a sibling `/past` for the finished half of the same calendar.** Two rules, both enforced in `check:dated-surfaces`'s
> own `RULED` map, so a third dated surface is still refused. Every `/schedule` below in a `@measured` line is that page
> as it was named on the stamp's date — same page, same rules, older path; the commands quoted there are the ones that
> ran then and are kept as records, not re-run against today's artifact.

- **leaf** — month, day number, weekday, stacked, `bg-tint` **fill**, `EventLeaf.astro`. It is `aria-hidden`:
  the same date is spelled out in prose beside it, and a screen reader should hear a date once.
- **when column** — `data-when` holds the leaf and, directly under it, `data-head`: the date as a block and the same
  date said as a sentence (**MS78**, **S194**, **D589**). Before MS78 the sentence and the title shared `data-head`,
  and that move silently retired `check:row-geometry`'s "the date before the title" comparison — it searched a div
  that ships no heading any more — until the rule was re-derived against the shipped bytes (**S211**, **D606**).
- **copy lane** — `min-w-0 flex-1`, and inside it, in order (D313, 2026-11-14; the order itself is **MS78**'s): the
  row's `h2` heading carrying `data-row-label`, then `data-copy-prose` (the series and venue lines, capped at
  `max-w-measure`), then the sign-up cluster as the way out. `min-w-0` is load-bearing: without it a long venue string sets the lane's minimum width
  and the plate is pushed out of the row instead of the text wrapping.
- **plate** — the event's own art, right-aligned on `lg:` and up, capped at **323px** by the single
  `.event-slot` rule in `EventArt.astro` (D173). One image per band, and never a placeholder beside real art
  (D152/D154/D224).
- **The row goes horizontal only when the lane can hold it.** 112 (leaf) + 48 (the two `lg:gap-6`) + 323 (the plate
  cap) = **483px** before the copy lane gets a character, so the flip sits at `lg` (1024), not `sm` (640): the row
  is horizontal only when the lane is **at least as wide as the plate beside it** — **417px at 1024**, and the
  `sm`-flip counterfactual measures **325 at 900, 225 at 800, 193 at 768, 125 at 700, 65 at 640**, i.e. narrower
  than the 323px cap at every width below 1024 @measured 2026-11-11 by `node design/schedule-geometry.mjs` on
  `dist/client` and on a copy with the flip moved (`cp -r dist/client .design/tmp-sm-flip && sed -i 's/lg:flex-row/sm:flex-row/' .design/tmp-sm-flip/schedule/index.html`). A 65px lane is not a copy lane, and when S019/D272 put
  the sign-up cluster in it the RSVP label wraps inside it on a landscape phone. Stacking is not a fallback: it is
  the layout the width can hold, and `check:render` measures 640 (stacked) and 1240 (horizontal), so both sides of
  the flip are measured. A line this section used to carry — 309px at 900, 177 at 768, 49 at 640 — was arithmetic
  that subtracted `lg:gap-6` at widths where the markup's `gap-4` applies; it is deleted because the probe
  contradicts it, not because the rule changed.

Rules that are not decoration:

- **A card names itself before it dates itself; a row dates itself before it names itself.** Two surfaces, two
  orders, two gates, because they are different objects. The hero card answers "what is this?" before "when?", so
  its `h2` sits in a band above the date column it labels (**MS81**, **A2**, **S210**, **D605** —
  `check:card-parity`'s `card-title-after-date`). A `/dates` row belongs to a column the reader scans by date, so
  its leaf and hour sentence come before its format word (**A11**, **S211**, **D606** — `check:row-geometry`'s
  `row-heading-before-date`, which prints the three byte offsets it compared for every row it audits). A row that
  borrows the hero's shape, or a hero that borrows the row's, is the defect each gate exists to catch.
- **One boundary per component.** The row/card's one edge is the `inset-shadow-rule` inset ring; the leaf inside
  it is a **fill**, never a second keyline. A keylined leaf inside a keylined row puts two boundaries in one
  component, and `check:render` measures both sides of every ring and fails a keyline that straddles two grounds
  (D149-3c).
- **"There are more dates" is said once, in the link** (D229, revised by D306). The homepage used to draw a deck of
  up to two 4px hairline edges under its preview card; the card and the deck went together, because a deck under a
  pointer is a picture of dates the page no longer shows. What survives is the part that was always the accessible
  one: the **link text** (`Next 8 dates →`), which is where assistive tech reads the count.
- **The reach of the file is said where the file is offered, and it is generated** (round-5 communication read B2,
  q18, D371). `/dates`'s lede names the window the published `/events.ics` carries — first `DTSTART`, last
  `DTSTART`, how many rows — and every row's `DESCRIPTION` carries the **identical** sentence, both from
  `windowSentence(feedWindow(…))`. It is never hand-written, because a date in prose is a claim that expires with
  the next handoff commit (**MS42**: the file arrives from `social-event-publisher`, it is no longer harvested here); `check:ics`'s `calendar-window` rule derives the window from the file's own `DTSTART`s and
  `check:schedule-window` compares the page's sentence against the same generator, so a sentence the rows do not
  support goes red rather than shipping. One sentence in two places rather than two sentences is deliberate: the
  page and the file naming one window twice in different words is a near-duplicate `check:content` would have to be
  signed off for no new fact.
- **The plate cap is one number, read from the drawing code.** `node design/schedule-geometry.mjs` parses the
  323px out of `EventArt.astro`'s scoped style rather than remembering it, so a cap change cannot leave a probe
  reporting a number nothing decides (same reasoning as the route lists in D230).
- **The stamp under a date is the feed's stamp, not the build's** (D232). `copiedOn()` formats the snapshot's own
  `source.fetchedAt`, which is what every published `DTSTAMP` in `/events.ics` derives from, so the page and a
  subscriber's calendar client cannot name different days. `builtOn()` belongs to the empty state, where the
  build date is the honest fact.
- **An hour the organizer has not settled prints "time not set"** (`timeSpan`, D169/D172) — never a guessed one.
- **The sign-up cluster is a quiet label, never a control** (S019, D272). Under each printed date sits one cluster
  of links, ordered **Meetup, Discord, Facebook**: `text-label font-medium text-ink`, underline at
  `decoration-rule`, `min-h-8` (32px), focus ring — no fill, no keyline, no `data-control`. A row is already one
  boundary (D220), so a 48px block control inside it is two boxes drawn twice (D149-3c). A platform the club
declares in `src/config.json` is painted on **every** printed date; a platform whose entry is empty is painted
nowhere, and `npm run check:rsvp-page` proves both directions from the built bytes rather than from the
component's silence. The box is **32px** tall wherever the lane holds all three labels on one line — 1240 and 640 on
`/schedule` — and **104px** at 390 and 320 where each label takes its own (two 4px `gap-y-1` rows between three
32px line boxes). Height × width @measured 2026-11-14 by `npm run check:render:dist` (Linux native, Firefox 159.0,
PASS, **5 routes × 4 widths**): `/schedule` 32x645, 32x544, 104x314, 104x244 for 1240/640/390/320 — the homepage's
half of this line (32x633, 68x532, 104x314, 104x244) is history with its card (D306). Its links render the label tier **13.3px** at **17.15** contrast on paper (D316), and the gate asserts all three,
because `check:render:selftest` plants a fill, a ring, a lost `min-h-8` and a `data-control` promotion, each of
which must go red.
- **The label names the platform; the line above it names the doing** (MS79, S195, D590). What the visitor sees on a
  card exit is the platform's own word — `Meetup`, `Discord`, `Facebook` — because the line that introduces the exits
  already says what the click is for (`RSVP on:`) and the glyph beside the word names the platform. The enrolment word
  the label gives up ("group", "server") is not lost: it rides in the accessible name, derived from the registry's own
  `noun` field by `enrolmentNoun()` in `src/lib/links.mjs`, so a screen reader hears "Meetup group, opens in a new tab"
  and `npm run check:cta-context`'s `block-hides-what-it-asks` rule (**S090**, **D467**) still has the word it exists to
  find. A destination whose label is an event title (more than one page on the same date) keeps the title, because a
  one-word label cannot tell two pages of one platform apart (**D273**).
- **The order is a permutation, never a filter** (S022, D281). The server paints Meetup, Discord, Facebook; the
  browser leads with the platform this visitor last opened (`localStorage`, `PREF_KEY` in `src/lib/rsvp.mjs`), and
  every cluster on the page follows. Nothing is hidden, dimmed or removed, and a JavaScript-off visitor, a crawler
  and a screen reader all get the canonical order the gate asserts. The mechanism costs bytes @measured 2026-11-12
  by `node design/grill/island-cost.mjs` (Linux native): the four island tags on `/`, `/schedule` and `/chat` are
  **1927 gzip**, the inline island-runtime scripts **5763 gzip**, and the lazily fetched `SignUpLinksCluster` chunk
  **1235 gzip** on the two pages that carry a cluster; against an identical copy of the same build with the island
  mechanism removed the three pages weigh **+815 gzip** in total. The cluster markup a JS-off visitor sees is
  **2142 gzip** and is byte-identical either way.
- **The platform mark is a glyph, drawn once per render** (S026, D294; claimed per glyph since **MS79**, **S195**,
  **D590**). Each link carries a 16px `<use>` into a hidden `<symbol>` sprite whose path data lives in one place,
  `src/lib/platform-marks.mjs` — the only home of the glyph shapes, so the render gate and the byte gate can
  compare the same ids. Since **MS78** (S194, D589) the sprite is emitted by `src/components/EventCard.astro` — by
  the component that paints the marks, not by the layout — for the render that paints an exit line;
  `src/components/SignUpLinks.astro` still emits it for a render that claims a standing cluster, and none does
  today (**S189**, **D584**). `spriteFor(Astro.locals, platforms)` answers "which glyphs has THIS render not shipped
  yet?", never keyed on `Astro.url.pathname`, because a claim keyed on the path lives in a module loaded once per
  process, so the second request for `/` would paint `<use>` refs and no symbols (D297). A glyph a later component
  needs and no one has shipped yet emits a second sprite carrying only that glyph; a duplicate `<symbol id>` is the
  defect `check:rsvp-page` 9b catches from both sides — every referenced symbol must exist, and every emitted
  symbol must be referenced.
  A page that paints no mark ships no glyph bytes: `npm run check:rsvp-page` reports `/404`, `/chat`, `/join` and
  `/past` at **0 marks, sprite not needed** @measured 2026-12-07; inserting the sprite this render ships where
  Layout used to put it would cost those pages **+1,587 / +1,627 / +1,593 / +1,572 gzip** respectively, `/chat`'s
  share being 11.8% of its 13,782 gzip bytes @measured 2026-12-07 by `node design/platform-mark-cost.mjs` (Linux
  native, Node 24.22.1, gzip of the served page — `/` and `/dates` are Worker-rendered (ADR-0012), so the probe
  reads `servedRoutes()`/`pageFile()`, not a walk of `dist/client` (**D586**)). Read every page-level figure here as
  **±2 gzip**: the cluster's "last checked" stamp and the calendar-window sentence are clock-derived, so two builds
  of identical markup compress two bytes apart. The sprite element's own bytes are markup and do not move.
  **The trimmed sprite is cheaper than the whole table, and still dearer than inlining at today's shape — measured,
  not assumed.** The sprite a card page ships is 2,973 raw / **1,370 gzip**: `/` pays **+1,544 gzip** for two marks
  and `/dates` **+1,550** for four. Shipping the whole three-glyph table in its place would cost **+2,151** and
  **+2,137**, so the trim keeps **607** and **587 gzip** on the page and **523 gzip** inside the element
  (**1,893 → 1,370** gzip); the page delta is a little larger than the element's own bytes because gzip deduplicates
  path data against the page around it @measured 2026-12-07 by `node design/platform-mark-cost.mjs`. Writing the
  same glyphs inline into the same pages costs **+1,483** and **+1,526**, so at one exit line the sprite is **61**
  and **24 gzip dearer than inlining**. The **3-cluster** crossover **D300** measured belongs to `/schedule`, a page
  that printed five clusters; the sweep on today's shapes crosses at **3** on both (`/`: 1,635/1,577 at 1, 1,674/1,680
  at 3, 1,751/1,908 at 8; `/dates`: 1,717/1,662 at 1, 1,768/1,776 at 3, 1,882/2,038 at 8) and `/dates` already paints
  **two** exit lines @measured 2026-12-07, so the trigger **D300** named is one printed date away. D294's "breaks
  even at two clusters" divided a gzip-deduplicated total by the cluster count and is superseded by **D300**. What
  the sprite buys that the inline form does not is single-sourcing: one file of path data (`src/lib/platform-marks.mjs`,
  which `check:sprite-claim` and `check:render` both read) and one definition per render rather than one copy per
  link — which is the reason the sprite ships despite being 24–61 gzip dearer today.
  The one-sprite-per-render rule was measured on a fixture that renders
  the cluster twice: 3 `<symbol>` defs, 6 `<use>` refs, three requests in a row @measured 2026-11-13 by
  `node design/sprite-claim.mjs` (fixture deleted after the run; D297).
  The glyph is painted in `currentColor`, so a mark is the ink of the label it belongs to and turns accent with it on
  hover; a mark that carried its own brand colour would be a second colour rule, which the named-roles section
  forbids.

Measured, at every shipped viewport @measured 2026-11-14 by `node design/schedule-geometry.mjs
--routes /schedule --widths 1240 1024 900 768 640 390 320` on `dist/client` (Linux native, Firefox 159.0). One row per printed date,
and the window prints **five** open dates @measured 2026-11-13 by `node scripts/check-schedule-window.mjs`
(5 of 5 open rows, 2026-11-13 + 8 weeks, cap 8, hidden 0), so `/schedule` has five rows to measure — two shapes,
because the art differs (socials 323x156, study sessions 323x185).

Rows are printed in date order; the five shipped rows take two shapes because their art differs. `/schedule`'s
column below gives the **social** row first and the **study-session** row second where they differ.

| width | `/schedule` row | its copy lane |
| --- | --- | --- |
| 1240 | 1164x196 / 1164x217 | 633x164 (both) |
| 1024 | 948x232 (all five) | 417x200 |
| 900 | 840x480 / 840x509 | 792x164 (both) |
| 768 | 708x480 / 708x509 | 660x164 (both) |
| 640 (stacked) | 580x516 / 580x545 | 532x200 |
| 390 | 346x576 / 346x632 | 314x265 / 314x293 |
| 320 | 276x594 (first row) / 276x616 | 244x317 (both) |

The first row at 320 is **594** where every other social row is 570: the zone word `Central` on the first date
wraps to a second line inside a 244px lane @measured 2026-11-14 by `node design/schedule-geometry.mjs
--routes /schedule --widths 1240 1024 640 390 320` — **+24px on that row, +24px on the page (4032 → 4056)**, and
**0** at 1240, 1024, 640 and 390. That is the price of naming the zone once (D327), and it is the only row that
pays it.

The homepage card this table used to carry a column for (1164x228 at 1240, 276x626 at 320) is history with the card
(D306). The shape is gated, not remembered: `npm run check:row-geometry` (21 cases, 0 wrong @measured 2026-12-08 by
`node scripts/check-row-geometry.mjs --selftest`, both steps in `verify`) reads every emitted row's `data-when`
column against its heading — the leaf and the hour sentence must both precede the `h2` (**A11**, **S211**) — its
`max-w-measure` prose wrapper, the plate kept out of the row, the row's `<time datetime>` against its `data-date`
handle, and the emitted `--container-measure` against the 40-75 band, and it prints the byte order it compared for
every row it audits. It failed on the audit's question — before it existed, deleting the head or the cap changed nothing any gate could see (D314, S038). The desktop rows did not move when the row became three zones (D313); **900 and 768 are 28px taller** than
the 2026-11-13 table recorded (452→480, 481→509) because the row's prose now wraps inside `max-w-measure` instead of
running the full 792px column.

The leaf is **112x96** in every box. The plate is the cap **323** wide down to 390, where the column is narrower
than the cap and it paints **314x151** (study sessions **314x179**; at 320, **244x118** and **244x139**); at 1240 it
paints **323x156** for the socials and **323x185** for the study sessions, with its right edge 24px inside the
keyline. **The plate's painted height belongs to the event's art, not to the rule** — the 323 cap is the rule, 156
and 185 are these dates' images, and the box heights above move when the schedule does.

**The homepage's meeting card is a `/dates` row with the plate removed** (MS46, S124, D507; the anatomy is MS47's,
S125, D508). Since **MS49** they are drawn by the same file, `src/components/EventCard.astro` (**S128**, **D511**):
the tokens were already ratified, the fork was in the markup, and one object gets one drawing. It used to have no leaf: its rail was a 58-character date line needing **369px** of the chrome tier
inside a card capped at `max-w-measure` (512px), which left the prose **87px** and wrapped the venue line to ten
lines of 6-10 characters @measured 2026-11-28 by `node design/grill/dist-measure.mjs dist/client / design/grill/card-size-measure.js
1240 1400` (Linux native, Firefox). MS47 put the **112px leaf** (D313) in the card, so the zones sit side by side at
`lg` and stack below it: **276x256.2** at 320, **346x256.2** at 390 (both stacked, copy column **244 / 314px**),
**512x256.2** at 640 (still stacked, copy **464px**), and **512x144.2** at 1240 — beside the leaf and the `lg:gap-6`,
the copy column is **328px**. MS48 took the street address out of the card for the fold's sake (**S126**, **D509**);
MS49's walk put it back (**ask 7**), because a card that names a venue without saying where it is answers its own
question halfway — and the fold rule was re-derived to measure the **answers** rather than the box that holds them
(**S128**, **D511**), so the address is no longer the line that has to go.
MS49's card measured **276x392.3** at 320, **346x356.3** at 390, **512x328.2** at 640 and **512x244.3** at 1240, with
the copy column **244 / 314 / 464 / 328px** @measured 2026-11-29 by `npm run check:card-size` (Linux native, Firefox,
`dist/client`: 6 measurements, 0 findings). **MS78** (S194, D589) moved the hour beside the date in a `data-when`
column, put the map pin on the venue line and folded the page's shout and the `N more dates` pointer into the card's
own ask row, so the box now ends at the primary control. **MS79** (S195, D590) then made every card exit the
platform's name instead of a join phrase, and the exit line stopped wrapping: the card is **36px shorter at every
viewport** — **276x468.3 / 346x468.3 / 512x380.2 / 512x272.3**, copy lane **244 / 314 / 464 / 277.1px**, and a
`/dates` row **276x400.3 / 346x380.3 / 580x316.2 / 1164x172.2** @measured 2026-12-07 by the same probe (Linux native,
Node 24.22.1, Firefox, 10 measurements, 14 cards, 0 findings); MS78's figures were **276x504.3 / 346x504.3 /
512x380.2 / 512x308.3** and **276x436.3 / 346x416.3 / 580x352.2 / 1164x172.2** @measured 2026-12-06. **MS81**
(**A2**, the round-7 read) moved the hero's title into a band above the date column, which costs the hero card one
more `gap-4` band at the stacked widths — **+16.0px on the hero at every viewport** (**276x484.3 / 346x484.3 /
512x396.2 / 512x296.3**) and **0px on a `/dates` row**, whose title stays at the head of its copy lane by the same
ruling @measured 2026-12-08 by the same probe. A row is **276x400.3 / 346x380.3 / 580x316.2 / 1164x172.2** today,
unchanged from MS79. One
paragraph wraps at the floor — the address, **2** lines, **26** characters on its longest line, **32** at 390 — and
the venue name is one line of **17**; the tightest *wrapped* paragraph is the number R1 checks, not the longest line
in the column.
Four rules run on every built page carrying `data-event-card`: **R1** a wrapped paragraph in `[data-event-copy]` may
not drop below **20 characters** on its longest line; **R2** a card **400px or wider** may not be taller than it is
wide; **R3 the fold keeps 40px of clear space under the ANSWERS** — the leaf, the head, the venue name and the
address must all end at or above `844 - 40 = 804px`, measured at **both** folds this rig owns, **320x844** and
**390x844** (D340); **R4** the card plus its stack line may cross the fold by no more than a sixth of the viewport
(**141px** at 844, about four of the card's `min-h-8` exit lines). Today the answers end at **776.7px at 320**
(**27.3px** above the 804px bar) and **742.9px at 390** (**61.1px**), while the whole block ends at **940.7px** and
**906.9px** — **96.7px** and **62.9px** past the fold, **69%** of the **141px** budget at the floor — and the page's
one primary control starts at **832.7px** at 320x844 (**11.3px ABOVE** the line) and **798.9px** at 390x844
(**45.1px above** it) @measured 2026-12-08 by the same probe (Linux native, Node 24.22.1, Firefox, 10 measurements,
14 cards, 0 findings). MS79's figures for the same two rules were **760.7 / 726.9** answers and **924.7 / 890.9**
block ends (**80.7 / 46.9** past, 57% of the budget) with the control at **816.7 / 782.9** @measured 2026-12-07;
MS78's before those were **960.7 / 926.9** (**116.7 / 82.9** past) and a control top at **852.7 / 818.9** — the
36px the platform-name labels took out of the card put the page's shout back on the first screen at the floor, which
is the result the parked fold row (**§Parked**, Operator ToDo 44) was closed to watch. The **200px** "detail below the
answers" this section used to quote is the artifact it preceded. The **920.7 / 850.9** pair this paragraph carried was the card before MS52; the **956.7 /
886.9** pair (**112.7 / 42.9** past) was every run from MS52 to MS77, and MS78 — shout and pointer inside the card,
the notify line gone — moved that pair to **960.7 / 926.9** (**+4.0 / +40.0px**) and the shout up **128px at the
floor, 92px at 390** (**980.7 / 910.9** read on the pre-MS78 tip, re-measured in a git worktree at the same pinned
clock @measured 2026-12-07). The card grew **76px** at 320 (**428.3 → 504.3**) and **112px** at 390 (**392.3 → 504.3**)
while the block it belongs to grew **4px** and **40px**: the shout and the pointer that now ride inside the card sat
**24px** below its block before MS78, so the card got taller and the page got shorter — **5193 → 5020px** at
320x844 (**−173**) and **4652 → 4516px** at 390x844 (**−136**) @measured 2026-12-07 (Linux native, Node 24.22.1,
Firefox, both tips rendered through `node scripts/render-snapshot.mjs --today 2026-12-06`) (**S132**, **D516**,
**S194**, **D589**).
MS77's clock word costs the hero head line **7 characters**: `Today, 12:00 pm – 1:00 pm Central` is 32 characters
against a future date's `6:00 pm – 8:00 pm Central` 25. Re-measured on MS78's markup it costs the hero **0px** at
both folds — the meeting-day render and the after-end render print the same **276x468.3** and **346x468.3** card and
end the block at the same **924.7px** and **890.9px** @measured 2026-12-07 by `npm run check:card-size` against the
pages `node scripts/render-snapshot.mjs --today 2026-12-05 --at 2026-12-05T17:00:00Z` and `... --at 2026-12-05T19:00:00Z`
render (**6 measurements, 6 cards** and **10 measurements, 18 cards**, 0 findings, Linux native, Node 24.22.1, Firefox).
`--at` alone no longer produces the meeting-day state once that date has left the window: the row filter still calls
`todayIn()`, which falls back to the host clock unless `--today` is pinned — `--at 2026-12-05T17:00:00Z` on its own
rendered `data-date="2026-12-09"` @measured 2026-12-06 by `node scripts/render-snapshot.mjs`. One viewport was not enough: with the
address still in the card the identical artifact ended at **840.9px at 320** against **807.1px at 390** — **3.1px** of
slack at the floor, so a fold rule measured only at 390 called a block sitting on the fold a pass
@measured 2026-11-28 by `node scripts/check-card-size.mjs`. The head line is the **clock word**, the hour and the
zone word: `Today, 12:00 pm – 1:00 pm Central` on the meeting's own day, `Earlier today, 12:00 pm – 1:00 pm Central`
once its settled end has passed, the bare hour otherwise (**MS77**, **S193**, **D588**). The word is printed
**once**, in the visible span; the `sr-only` half of the same `<time>` keeps `{wide} at ` and not the relative word,
so a screen reader does not hear "Earlier today, Saturday, Dec 5 at Earlier today, 12:00 pm" @measured 2026-12-06
by `grep -o '<time datetime="2026-12-05"><span class="sr-only">[^<]*</span><span class="text-label text-ink-3">[^<]*' .design/rendered/dates.html`.
The day is spoken once through that `sr-only` span, because the leaf is `aria-hidden` — one visible date, one spoken
date, never two of either. On MS78's markup the word rides in the `data-when` column beside the leaf, so its price is that column's: a
`/dates` row whose hour has finished takes a second line there and measures **276x424.3** against **276x400.3** for
every other row — **+24px on one row, 0px at 390, 640 and 1240** — and at 1240 that row's copy lane narrows from
**929.1px** to **836.1px** because the when column claims the width @measured 2026-12-07 by `npm run check:card-size`
on the pinned pair (`--today 2026-12-05 --at 2026-12-05T19:00:00Z`; Linux native, Node 24.22.1, Firefox, 10
measurements, 18 cards, 0 findings).

What the sign-up cluster costs, measured by running the same probe against a copy of the built page with every
cluster stripped @measured 2026-11-13 by `node design/grill/strip-clusters.mjs` then
`node design/schedule-geometry.mjs --dist .design/tmp-no-cluster --widths 1240 1024 900 768 640 390 320` (the two
runs are kept side by side in `.design/tmp-geometry-2026-11-13.txt` and
`.design/tmp-geometry-nocluster-2026-11-13.txt`, both on the five-row build): on `/schedule` the strip adds **+40/+0/+0/+0/+0/+88/+116px** for
1240→320 (per-row socials: 196→156, 232→232, 452→452, 452→452, 516→516, 576→488, 570→454): at 1024 and below the
plate, not the lane, is the tallest thing in the box, so the cluster costs nothing there until the column gets
narrow. Three platforms therefore cost **40px** of a desktop row and **88-116px** on a phone.
Page totals
@measured 2026-11-14 by `node design/whitespace-survey.mjs --routes / /schedule --widths 1240 390 320` (`npm run
check:space` runs the same tool on `/` only): homepage **2938px at 1240** (painted 9.0%), **4048 at 390**, **4684 at
320** — **153px shorter at 1240** than the card build this section used to quote (3091px, 10.2%), which is the date
card and its deck; `/schedule` **1835px at 1240** (painted 15.1%), **3760 at 390**, **3928 at 320**. The captions the
three horizon plates now carry are part of that: the band measures **236px** tall at 1240 against the **194px** of
its tallest plate alone @measured 2026-11-14 by the same survey — a caption is a line of `--micro` type under a
figure, and D312 decided it should be there. `/schedule` is 565px taller than the one-row build it replaced, which is
the four new rows, not a layout change. The list-to-its-own-page saving measured in the 2026-11-07 pass was
**4221 → 3180px at 1240**; the homepage has been edited since, so read that pair as history and the numbers above
as the state.
Those page numbers come from a two-pass survey (it re-opens the page in a viewport as tall as the document, so
there is no scrollbar and a capped plate lands on the cap); a single-pass probe of the same build reports a taller
page and a narrower plate, and that is a viewport difference, not a regression — see D234 before comparing them.

## Copy

State the fact, name where it came from, give a path out, carry the date. **Never** state a frequency
("weekly", "every other week", "bimonthly") — the site publishes **series names and real dates** (D92),
and a fabricated "join us every week" survived two years in the shipped copy. **Never** put an
unbracketed invented fact in a specimen: `[YEAR]`, `[CADENCE]`, `[N]`, `[verbatim]` stay bracketed until
a source exists. **In markup text write the character, never an escape:** `club’s`, not `club\u2019s`; HTML has no
`\uXXXX` syntax, so an escape written between tags is painted as those eight characters and it did ship on
`/schedule`. Inside a JavaScript string or a JSON file the escape is correct and decodes — which is why the rule
is enforced by a gate that reads rendered text (`npm run check:escapes`), not by a grep for backslashes.

**Name a gap the site cannot fill, in the open** (round-5 communication read A4, D368): the page says so in
its own words, and today exactly one page does — "There is no syllabus, no reading list to keep up with, and
no current focus." on `/` @measured 2026-11-19 by `grep -rl "no current focus" dist/client` (one artifact,
`dist/client/index.html`). The sentence this paragraph used to quote beside it — "Whether the room is your kind
of room is not something a page can tell you." on `/join` — was **deleted by the operator on 2026-11-19**
("Just remove … I don't like that sentence", **D451**), and `grep -rl "not something a page can tell you"
dist/client` now prints nothing at all. The rule is not withdrawn and the deletion is not a fix: a gap the
reader can see and a gap the page does not know it has are **different defects**, and the probe keeps them
apart as DECLINED vs UNANSWERED — **6 gaps today: 1 DECLINED in the open, 4 UNANSWERED, 1 answered only in
chrome** @measured 2026-11-19 by `node design/visitor-questions.mjs` (Linux native, Node 24.22.1); it printed
3 declined and 7 unanswered on 2026-11-16 and 2 declined / 3 unanswered on 2026-11-19 before the deletion, and
the trajectory is the lesson rather than the arithmetic. **q07 — "is the room one I can be in, quiet, seated,
reachable?" — is UNANSWERED today**, declined yesterday by the deleted sentence; its `declinedBy` pattern
(`/not something a page can tell you/`) stays in the probe so a future refusal is still caught even though it
currently matches nothing. That is the second fall of its kind on the record: **q13** went the same way on
2026-11-16 when D393 took the front-desk sentence off `/join` (the only string its `declinedBy` pattern matches
is `no front desk|no phone number|nothing to call|no phone line`). **Deleting a refusal does not close a
question; it only removes the page's way of saying it cannot answer** — so a round that deletes a gap sentence
owes the reader either a source or nothing, and the source for q07 is MS32's photograph, which stays parked with
the operator's own trigger. The mailto that would answer q13 is declined with evidence
(D403: no MX record on either zone) and un-parks when the operator provisions Email Routing on the zone (S058). Refusing is
never a substitute for a source: an ungrounded contact, price or room description would be a claim (D92).

**Every section of a page is a function of three inputs** (**S074**, **D448**): the **reader** it is written
for, what that reader can **do** or **believe** once they leave the section, and the **register** it is written
in. One record holds that address - `design/copy-contract.json`, one row per body section of every built page,
beside the `audiences` and `styles` vocabularies it draws on - and one gate reads it: `npm run check:copy-contract`,
in `verify` after `build`. It fails a section with no row, a row for a section the build no longer makes, a reader
or a register nobody declared, one page addressing two readers without saying why, and a copy round that makes
the sentences carrying no reader-usable fact more numerous than the floor the record keeps. That floor is **0**
sentences as of 2026-11-19, and the class it counts is sentences carrying no place, time, price, person, platform,
thing to carry, or action, and **no
stated year** beside no link - the year alternation landed 2026-11-19 in `FACT_RE` with the author's first-year
sentence, because "The club's first year was 2019." changes what a reader believes and a detector that calls it
hollow is a detector that refuses a fact the author supplied (**D449**); a stated year is a fact and a frequency
word is not, which is **D92**'s own distinction - @measured 2026-11-19 by `npm run check:copy-contract --print-hollow`
(Linux native, Node 24.22.1) - and it is
a **floor, not a goal**: rewriting a shipped sentence is an edit to copy, and a re-write that invents a fact is
D92's defect, so a copy round takes sentences **off** the worklist and the gate fails when the number rises.
**The floor moved 4 → 0 on 2026-11-19 because the operator deleted the four sentences that were on it** (**S079**,
**D453**): asked what to do with the worklist, the answer was "(A) drop all four of those." — `/chat`'s "Any can
be dropped mid-sentence; none is a prerequisite for arriving.", `/chat`'s "The channel is the live thing.", `/join`'s
Discord clause "The conversation that runs between meetings.", and `/past`'s cancelled-state line. Three have no
successor. `/past`'s notice still owes exactly one body line (this file's "States" rule: missing content is a state,
never a blank), so that one line is **generated from the count the page already computes** rather than typed by a
seat — `src/pages/past.astro`'s own header has always claimed its sentence is generated from the count, and
2026-11-19 is the day that claim became true. This is deliberately **not** the move the record refused at **D451**,
where the bar stayed at 4 because the deleted sentence was *exempt* and the worklist had not changed: here the
worklist itself emptied, and a run printed the zero, which is what "set from a run" means. Consequence, stated where
the next round will read it: a flagged sentence from here is a regression, and `hollow-count-worse` fires on the
first one @measured 2026-11-19 by `node scripts/check-copy-contract.mjs` printing `hollow sentences: 0 against a
recorded bar of 0` and by `--selftest` at **11 of 11**, that case still firing against a recorded 0 (Linux native,
Node 24.22.1).
Sentences that are *meant* to be about the surface itself are registered in `hollowRuled`, each with the ruling
and the reason it stays; an entry whose signature matches no current sentence fails on its own account, because
round 7's F6 was a needle that never matched its defect and read as a green light that was never a detector —
which is why the exemption for the deleted `/join` gap sentence was **removed in the same commit** as the
sentence (**D451**), and why the bar stayed at **4**: the sentence was exempt, so it was never one of the four
hits, and a bar is a worklist, not a score to improve. The bar is **0** now for the different reason named above:
the four hits themselves went (**D453**).
Read `.agents/skills/copy-vision/SKILL.md` before editing a shipped sentence - it carries the diagnosis and the
exercises. The ask that settles the reader is the author's, not the delegate's: `docs/the-authors-vision-2026-11-19.md`,
five questions in the author's own words, whose slots stay bracketed until the author fills them. **The author answered
part of it on 2026-11-19** - question 1 for all five pages, question 2 for `/join` and `/chat`, and the facts under
question 3 - and those answers landed in the letter's slots beside their date (**D449**), so the rows whose **reader**
the letter settles now name the letter in `settledBy` while their `goal` and `style` still read a delegate draft.
`status` stayed `unsent`, because brackets remain (after `/` and after `/dates` in question 2, question 4's three
sentences, question 5's one sentence) and the gate fails a `sent` letter carrying a bracket - `vision-letter-shipped-while-unfilled`
is what keeps a half-answer from standing in for the site's vision.

**The site does not frame the club's work as adversarial** (**S082**, **D454**, the operator 2026-11-19: "we don't
argue or debate, it's more of a collaborate environment of exploration"). The hero's "Most of the arguing happens in
the chat between meetings." is deleted on that word, and it is worth knowing where those words came from: a seat's
review letter (`docs/communication-review-round-8-2026-11-18.md`, Home copy line 19), typed into
`src/components/HeroSection.astro`, with **no row in `src/content.json` behind them** - which is the defect class,
not the sentence. The census row that had demanded the sentence (**H1b**) is flipped to `want: 'absent'` in the same
commit, so the instrument now refuses its return rather than enforcing a seat's prose. Two neighbours are named
rather than swept up: `/chat`'s thread name "Whatever the field is arguing about" predicates arguing of **the field**,
out of the operator's 2026-11-03 list of channel topics - a separate question, asked, not decided. And `/`'s surviving
lede is **not** the author's either: "There is no syllabus, no reading list to keep up with, and no current focus."
enters at `0f15df8` (2026-11-02) and "Nobody sets an agenda. People bring what they are curious about, and the
conversation runs in the club's chat." enters at `9a7c111` (2026-11-18, MS37's close) - **both seat copy typed into a
component, neither backed by a slot** @measured 2026-11-19 by `git log -S` over `src/` (one commit introduced
"Nobody sets an agenda.": `9a7c111`, 2026-11-18) and by `node design/frame-words.mjs` — **2 frame words left in
visible text site-wide**: that "curious" (no slot at all) and the `/chat` thread name "arguing" (a slot whose `source`
never names the word). It is the only sentence any artifact uses to decline q06, which is why it stays until the author
rules on it.

**When the brief is "make it persuade", move the claims that already have a source; do not write new ones**
(**S076**, **D450**). The author asked for a page that persuades a visitor joining is a good choice for them,
and the operator ruled that `/join` carries that job itself rather than linking to a route the build does not
emit. The round that did it **typed no new sentence**: it moved the author's granted `cost` and `membershipRule`
values (**D381**) and `turnout` (**D385**) out of the section at the bottom of the page into the block above the
three doors, each still painted from its `src/content.json` slot, so the operator still corrects the pitch by
editing a value and the two surfaces that paint them still cannot be edited apart (**D247**'s defect class,
inverted). A pitch assembled from claims that have a hand behind them is checkable — after the move the worklist
held **4 sentences against a bar of 4**, which was the state of that morning: all four were deleted the same
afternoon (**D453**) — and the page prints no date (**D449**'s year stays on `/`, because
`check:join` refuses a second dated surface) @measured 2026-11-19 by `npm run check:copy-contract` and
`npm run check:join` (Linux native, Node 24.22.1). A pitch written for the occasion is **D92**'s defect wearing
a marketing hat, and no seat writes one.

## Motion

| Kind | Duration | Easing |
|---|---|---|
| colour, shadow | `duration-150` | `linear` (this is the `@theme` default) |
| anything that moves | `duration-250` | `ease-out`, written explicitly |

Tailwind v4 has no `--duration-*` namespace (measured: `duration-color` resolves to nothing), so the
two steps are written as the numbers above. **Never** use `duration-300` or a 400ms tier. **Always**
guard animation with `prefers-reduced-motion: reduce` — and a guard inside a comment does not count.

**The reduced-motion guard is a gate now, and it ships.** The line above mandates the guard; nothing could fail
its absence. Before it landed the mandate was prose twice over: `grep -rn 'prefers-reduced-motion' src` → **1 line**,
the `@theme` comment at `src/styles/global.css:203` that says the guard "lands with the markup in design-apply", and
`grep -rl 'prefers-reduced-motion' dist/client` → **0 files** while the built sheet carried `transition` declarations
on every hover state. `ratify-check` is named here and in `src/layouts/Layout.astro`'s comment but appears in
**neither** `package.json` **nor** `scripts/gate-run.mjs`, so the thing that was supposed to fail the absence is not
runnable at all — which is why `npm run check:reduced-motion` exists and why the guard itself landed in
`src/styles/global.css` in the same round (D441): an `@media (prefers-reduced-motion: reduce)` block that zeroes
`transition-duration`, `transition-delay` and `animation-*` for every element, so a hover state changes **instantly**
instead of over the 150/250ms tiers. As shipped the same greps read **3 lines in src** (the `@theme` comment at :203,
the block's own comment at :229, the block itself at :241) and **2 files in dist** — `_astro/Footer.Cf8uTf39.css`
and its `.rel.css` sibling @measured 2026-11-18 by `grep -rn 'prefers-reduced-motion' src` and
`grep -rl 'prefers-reduced-motion' dist/client`. The block sits at the end of the stylesheet, after `@theme`, so a
utility cannot out-specify it; it selects `*` plus the two pseudo-elements rather than a class list, because a guard
that lists today's controls silently misses the next one written; the declarations carry `!important` because they
are the one rule that must beat a utility. It changes no colour and no geometry, and the paint agrees with itself
across the two builds: the shipped page measures **2791px tall / 6.68% painted at 1240 and 3907px / 10.42% at 390**
with the block present **and** with it deleted @measured 2026-11-18 by `npm run check:rhythm` against a build of
each — `check:contrast`, `check:render:dist`, `check:rhythm` and `check:space` all exit 0 with it in.

Tailwind emits `@keyframes spin` and `.animate-spin{animation:var(--animate-spin)}` in **every** sheet whether or
not a page paints them, so a gate that fires on a sheet-level `@keyframes` fires on a utility no visitor sees
(`check:css-utilities`, D253, is the same trap from the other side). The gate reads the motion a page **writes**,
not the motion a sheet happens to carry: `transition` 19, `ease-out` 2, `duration-250` 2, `ease-in` 1, `duration-150`
1, **0 `animate-*`** @measured 2026-11-18 by `grep -rhoE '(duration-[0-9]+|ease-[a-z]+|animate-[a-z]+|transition)'
src | sort | uniq -c` — that grep counts the words inside stylesheet comments too (the mandate sentence and the
block's own note are two of the 19), which is why the gate's own census prints **12 transition writes and 0 animations**
with comments and the guard's declarations excluded @measured 2026-11-18 by `npm run check:reduced-motion`; the
built sheet now carries 46 `transition` occurrences of its own @measured 2026-11-18 by `grep -o transition
dist/client/_astro/*.css | wc -l`.

**No keyframe animation ships in `src/` at all.** The footer's sum glyph used to pulse
`0.5s infinite linear alternate-reverse`, which has no tier here: 150ms and 250ms are both *transitions*,
and nothing in the grammar is infinite. A guarded infinite pulse is still decoration, so the operator
ruled it out with the rest of the old band (D115). `ratify-check` now fails on any `@keyframes` in live
`src/`, and separately fails any `animation:` write that has no `@media (prefers-reduced-motion)` guard —
so motion can come back only by taking a tier **and** its guard.

Weights: PT Serif ships two faces and both are imported (latin 400 + latin 700), so in serif text the
only legal weights are `400` and `700`. `500`/`600`/`800` are legal **only** in chrome (the sans stack),
where one variable file renders five distinct weights — measured 46 text runs on the landing page now
resolve through Public Sans Variable at 500/600/800 instead of a synthesised system-ui.

## The share card is one screen of the site, and the browser composes it

`public/matheapolis-social-share.jpg` (1200x630 — what `og:image` / `twitter:card` point at) is generated by
`scripts/make-social-share.mjs` (`npm run assets:social`). It is not hand-drawn art, and it has no
photograph: D86 rules stock crowd photography out ("shows people who have never attended"), D94 records
that no club photographs exist so the site is **photo-free by construction** — and the card used to be a
stock crowd shot with a scrim and `#f59e0b` type over it.

- **The token block is the palette.** `@theme` is copied verbatim into the card document, so the card
  cannot use a colour the site does not have, and it cannot drift when a token is retuned.
- **The ramp is the site's**, read out of the block, never typed into the script: kicker `text-label`
  uppercase, club name `text-display-4` (the one display step per screen, on the locator — D112), lede
  `text-heading` in PT Serif 400, focus line `text-micro` uppercase, paths row `text-lede`.
- **The paths row is the footer's grammar** (D115, D106): word plus hue, in `path-meetup-on-ink` /
  `path-discord-on-ink`, the domain in `accent-on-ink`, hairline `rule` between. No fill buttons on a band —
  `ink` on `ink` is invisible.
- **The logo is the operator's sphere diagram** (geometry from the ratified round-4 specimen, corrected on
  the operator's rulings of 2026-11-02 — see *Graphics* below). The two curves arriving at the meeting point
  carry `accent-on-ink` (5.69); `accent` on ink is 2.97 and banned (D316).
- **firefox composes the pixels**, through the same `design/grill/page-measure.mjs` loop the gates use,
  and the generator refuses to write a card when `document.fonts.load()` reports any ratified face missing.
- **What the card does not say:** no cadence word ("monthly" in config vs "weekly" in the old hero is the
  operator's to settle, D26) and no date (D103 — a hand-regenerated card would claim an age it cannot
  compute).

Five measured consequences that changed the code, each one invisible to a source-level check:

1. An HTML `<span>` inside an `<svg>` is foreign content to SVG: firefox dropped every glyph wrapped that
   way and painted only the rule and the first path. The row is HTML with inline SVGs now.
2. The ground is a painted `<div>`, not the body background: firefox's headless screenshot writes a
   4-channel PNG, and the body background came out alpha 0, so the card read as near-black (4,7,4).
3. Below ~24px no glyph pixel reaches full coverage, so colour **identity** is asserted by bytes only at
   ≥24px (title off by 1, lede off by 4) and by **pair contrast + hue** below it. Measured: the 19.2px
   Discord path's token pair is 5.41 on the band while the brightest painted cluster in the JPEG lands below it
   (the pair-vs-pixels gap was measured 4.60 / 4.27 on the pre-D316 card) — holding the pixels to
   4.5 would fail honest work, so the palette is held to the bar and the pixels to 85% of the pair.
4. Colour-cluster merging (40 RGB units) folds JPEG ringing into the reported colour and moved an accent
   word's hue reading 43 degrees; hue is read off the most chromatic pixels instead.
5. The planted control — the title line asked for in `NoSuchFace At All`, laid out and painted nowhere —
   measures 1200px against the real 776px. That is what calibrates the 1.5%-of-run drift tolerance which
   catches a screenshot taken before a webfont applied (the failure mode is a card that looks fine and is
   set in DejaVu).

`npm run check:social` re-measures the committed JPEG with no firefox and no regeneration, against the page
report the generator leaves in `design/card-page.json`. `npm run check:social:selftest` proves the checks
can fail: painted amber, a light ground, a title box with no ink in it, two runs at display size, and a
path word painted in the wrong hue all come back FAIL with the reason they were written for. Both run in
`verify`.

**The general rule (D118):** anything that ships as a **rendered artifact** — share card, favicon, og image,
a PDF, a flyer PNG — is invisible to `check:classes` and `check:render`, because it is not in `dist/`. It
needs its own pixel gate in `verify`, its numbers read off the committed file, and a selftest that proves
the gate can fail.

**The tab logo now has that gate (D310).** `public/favicon.svg` had none, and it showed: the favicon shipped
Tailwind's default `#3b82f6` ground with a `white` glyph — a colour in no token and a pair measuring **3.68**
against the 4.5 text bar, in the tree since the Init commit and untouched by the design round @measured
2026-11-14 by `node design/grill/okcolor.mjs` (the repo's one OKLab implementation). It then painted
`--color-ink` (#17130c) ground with a `--color-paper` (#faf6ec) glyph, **17.15** @measured 2026-11-14 by
`node design/grill/palette-remap.mjs`, the same pair the band and
`::selection` use, and `rx 6` is `--radius-control`. On **2026-11-25** the `∑` glyph that had occupied the tab since the Init
commit was **retired**: the tab now carries the logo itself — row **Q5**, the gold sphere letterboxed on its own
ground, with the far half of the equator **not drawn at all** — the operator's pick of the 2026-12-02 letter
(**S153**, **D546**, **D547**), replacing row T1 (Operator ToDo **36**, **S117**, **D498**). The **plate** is a separate
decision from the glyph, and the operator made it on **2026-12-04**: the tab was asked to stop having a black
background, so the shipped mark sits on `--color-paper` (#faf6ec) and the pair plan turns every naming line into
`--color-ink` (**S176**, **D572**). Nobody types the bytes: `npm run
tab:emit -- Q5 --ground paper --pick "Q5 (operator letter 2026-12-02: the gold sphere body, the hidden far arc not drawn; plate paper per the operator letter 2026-12-04)" --ruling D547 --out public/favicon.svg` writes them
from `LOGO` + `LOGO_COLOURS` in `design/logo-tab.mjs`, and `npm run tab:verify` regenerates the file and compares
octets. **Which plate** is a flag (`--ground paper|ink`), and the pair plan is ground-relative, so switching it
moves no shape and no stroke width: on paper the naming lines are ink, on ink they are paper. Ink was the ground
from 2026-11-25 because browser chrome is usually dark; the operator's 2026-12-04 letter reversed that, and rule
**11** is what makes it a ruling rather than a default. Measured on the shipped mark: the plate reads **1.08**
against a white tab strip and **15.27** against a near-black one, so in a light chrome the plate disappears into
the chrome and the mark carries on the gold at **3.32** and the ink at **18.50** @measured 2026-12-05 by
`npm run tab:measure -- public/favicon.svg --widths 16`. `npm run
check:favicon` asserts **eleven things in two halves** (D485 + D494 + D498 + D547 + D572): the document parses; every paint
literal is an `@theme` token's bytes; the mark sits on **one** covering plate and every other literal is a line
the logo's own table names for that plate (`LOGO_COLOURS`, or the `paper`/`ink` surface tokens); each line clears
the **3.0 graphic bar** against its plate, and a one-line mark still clears the **4.5 text bar**; a reserved
`--color-path-*` hue may name a line but never the plate; the provenance comment names the row, ground and weight
it claims; the file regenerates from the instrument byte for byte; the mark paints exactly the shapes the logo
table declares; every line holds the graphic bar and the **1.0 device px** tab floor at the 16px slot; at least
one pixel actually reaches a declared ink byte; and — rule **10**, added by **D547** — a document whose provenance
names an operator pick contains **no `stroke-dasharray` at all**, because the far half of the equator is the half
the sphere hides and a shipped 16px mark draws the equator once, unbroken; and rule **11**, added by **D572**, refuses a
document whose provenance names an operator pick sitting on a plate other than the ratified ground, because rule 8
regenerates against the ground the artifact *claims* and a claim is not a ruling. Specimen pages a pricing round emits
may still carry the dash: the rule is scoped to documents whose provenance names an operator pick, so the
rounds can keep measuring the whole figure: since **S159** they measure the 376px SPECIMEN `design/grill/paint-logo.mjs`
builds inside a copy of the shipped stylesheet, because no shipped page draws the whole sphere any more. The old rule "at most two colours" is gone - round 23 priced it head-on and the ratified row C is six paints @measured 2026-11-25 by `npm run round23` (`design/grill/round23/report.json`, row T9: exit 1, "a logo is one ground and one glyph"). A count cap also left a 3+ paint mark with **no contrast check at all**; rule 4 measures every line now. Rules **1, 6, 7, 8, 9, 10 and 11** are calls into `design/logo-tab.mjs`, the one home for the drawing at tab size
(D491), not restated numbers: only the instrument can know provenance, regeneration, shape roles and the pixel
floor, and a gate that restates them is a second copy of them (S015). Rules **2, 3, 4, 5** stay in
`scripts/check-favicon.mjs` because they read the committed palette and the plate, not the generator.
@measured 2026-12-05 (Linux native, Node 24.22.1) by `npm run tab:measure -- public/favicon.svg --widths 16,32,48,64`:
plate **117.4 x 117.46u**, paints `#faf6ec` / `#c08000` / `#17130c`, pair contrasts **3.07** (the gold body against
the plate) and **17.15** (the naming lines); at 16px the thinnest line is **1.5–1.62 device px**, **173** pixels differ from
the ground, **73** reach ≥3 of a pair, **42** are fully covered, coverage **28.52%**; **35.94%** at 32px, **38.98%**
at 48px, **40.75%** at 64px. On the ink plate the same drawing measured **41.41%** coverage at 16px with 106 pixels at
≥3 @measured 2026-12-03 by `npm run tab:measure -- public/favicon.svg --widths 16,32,48,64`: the drawing did not change,
the reference did — the gold body sits 3.07 above paper where it sat 4.59 above ink, so its antialiased edge lands
under the 3.0 bar more often. `check:favicon:selftest` plants every one of those defects
- a named colour, a Tailwind hex, a token the logo never paints, a line under each bar, a channel hue as the
plate, a mark painted in its own ground, two grounds on one frame, no plate, a hairline under the 1.0 device px
floor, a hand-edited stroke, a lying provenance weight, a stripped provenance line, a deleted pole dot, a
comment carrying a token name (the D485 defect, reproduced byte-for-byte), a mark painted in a colour the logo's
table no longer names as a line for that plate, a shipped pick that still draws the far equator in dashes, a shipped
pick regenerated on the plate the ruling does not allow, and a
missing file - beside **six** clean controls, every one of them **emitted by the instrument** rather than typed,
the shipped tab among them (so a hand edit to the shipped file is itself a named failure) @measured 2026-12-05 by
`node scripts/check-favicon.mjs --selftest`: **23 cases, 0 wrong**. `tab:verify` joins `verify` alongside them
@measured 2026-11-25 at **0.36s** as the runner reports it.

## Graphics — the club's own diagram, drawn, one source of truth

The site's graphic language is the club's diagram (D86): routes arriving at one point on a sphere. **No
stock people photography, ever** (D94: no photograph of this club exists, so a photo of strangers is a
false statement about who attends). The rule is about **photographs of people**, not about pixels: round 10
(2026-11-02) ruled in historical plates, so eleven PNGs under `src/assets/photos/` are live in the artifact
(hero, three horizon leaves, seven event thumbs), each one built by `npm run plates` from a quarantined scan
and each one's provenance written in that directory's README. What `ratify-check.mjs` checks is the
structural version of that: **every raster a live source imports comes from `src/assets/photos/`** — an image
imported from anywhere else is an unprovenanced file in the artifact @measured 2026-11-14 by
`node design/ratify-check.mjs`. The rule used to be stated as "no live source under `src/` may import a
raster", which that tool has been reporting as a FAILURE against `HorizonBand.astro` ever since the plates
shipped — a check asserting something the tree contradicts is an assertion, not a detector (D282's class).
Note also: `ratify-check.mjs` is a **design-round tool, not a step in `verify`**, so nothing runs it on a
ship commit; `check:classes`, `check:design` and `check:favicon` are the tracked enforcement today.

**Four words, four things (S106, D487):** **the logo** is the drawn sphere in `src/lib/logo.mjs` — nav mark, share card, tab. **The wordmark** is the club's name set in serif in the nav and the exit band (97px at the 320 floor, D100); it is not the drawing and the gate measures it as text. **Right-angle marks** are the two tick shapes inside the geometry that say the lines are parallel — the word stays, it names construction, not identity. **Platform marks** are other companies' glyphs (`src/lib/platform-marks.mjs`) — the word stays because the rules for them (D82, D88, D294) are about someone else's trademark, not our own.

The logo lives in **one file**: `src/lib/logo.mjs` exports `LOGO` (viewBox 240x150 — the surface ring,
the two halves of the equator, the two routes, the two right-angle marks, the meeting point — with
per-shape stroke widths in **viewBox units**, a `role` per shape, a `face` on the equator halves and a
`dash` on the far one), `LOGO_SHAPE_COUNT` and `LOGO_COLOURS`. The nav mark (`src/components/LogoMark.astro`, the only
logo a page paints since **S159**) and the share-card composer (`scripts/make-social-share.mjs`) both draw from that
table; there is no second copy of the geometry, and a copy cannot be smuggled in because every surface is measured
against the table's shape count. `npm run check:logo` measures the whole table on a **376px specimen** it builds from
the same file, because the two surfaces that ship (24px nav, 16px tab) are too small for the geometry probe's own
arithmetic and are held by `check:render` 4e and `check:favicon` instead @measured 2026-12-03 by `npm run check:logo`.

**What the drawing means** (three operator rulings, 2026-11-02, correcting an earlier reading of the source
figure): two lines leave a sphere's equator **parallel** — the right-angle marks are the construction that
says so — and **cross** at the pole, because the surface they are drawn on is curved. That is the club's
metaphor: mathematicians who start out parallel meet because of the surface they are on. It is not a circle
with a chord across it, and a logo that reads that way is a defect, not a style choice.
Two rulings since, both on 2026-11-24 (**D480**), both measured rather than drawn: the **fifth** moves the
meeting point from the south pole to the **north** one (the feet stay on the near arc; the source's "S pole"
caption is no longer where the logo meets), and the **sixth** says each line IS the sphere's own projected
meridian rather than a curve with a straight bit in it. The sixth is what moved the pole off the ring: a
sphere whose equator is drawn with semi-minor 21 against a 58-unit radius stands with its axis 21.23° out of
the screen plane, so its pole projects **inside** the silhouette, 54.06 units from the centre — not on the
rim at 58. `node design/logo-meridian-fit.mjs --exact` solves that projection off the table's own numbers and
reports the drawn path 0.009 units off it.

Rules for drawing it:

- **The surface has to be drawn curved, and the far half denoted differently from the near half.** A plain
  `<circle>` plus a straight chord reads as a flat disc; the cue that turns a ring into a sphere is the
  **tilted great circle**: two arcs sharing endpoints at the ring's widest points, bowing equal amounts up and
  down (semiminor 21 units against a 58-unit radius, 0.36r). The **far** arc is dashed (`dash: "5 4"` in
  viewBox units) and the **near** arc is solid — occlusion, the standard globe cue, and the one cue that costs
  no new colour and no fill. A dashed near half would draw the sphere inside out, so the gate checks which
  half is broken, not just that one is.
- **A dash is a claim about device pixels, not about a path attribute.** D119's floor applies to the gap as
  well as the stroke: at the smallest hero box (276px, scale 1.15) `5 4` lands as **6.0px on / 4.8px off**, at
  1240 (scale 1.55) as **7.8 / 6.2**. Both clear the 1 device px the gate states as its line floor (S112 measures
  the ~1.5px figure as where coverage gets thin, not a floor a gate can enforce); a dash that fuses back into a line is
  the logo losing its sphere again while every count still passes.
- **Deferred, with its price measured: tonal shading.** A light-source shade would be a stronger depth cue
  than a dash, but it needs a **filled** shape (so the bar is D101's 1.35 layer contrast, not the 3.0 graphic
  line bar), gradient support in the share-card's SVG document, and a new colour role. Not built; revisit if
  the logo ever ships somewhere small enough that the dash stops surviving.
- **Deferred by the operator to the roadmap (low priority): what the surface *is*.** The sphere is correct
  geometry, but the operator has raised making the surface a place — the outline of Minnesota (two meridians
  through one state converging northward is the same theorem, and it is *our* surface), the cherry from the
  Cherry Bridge, or another Twin Cities icon. Any such change replaces the ring's geometry in the same table
  and must re-run `check:logo`, `check:render`, `check:social` and the shape-count coupling; a silhouette is
  only shippable if it still reads at the 276px phone box, which needs a measured overlap test against real
  boundary data rather than an opinion.

- **Colour by role, in literal classes**: `stroke-gold` (the sphere's body: ring and both equator arcs),
  `stroke-accent` and `stroke-path-calendar` (the two meridians, one Byrne red and one calendar blue),
  `stroke-accent-strong` (the two right-angle marks), `fill-path-mobilizon` (the meeting point); on an ink
  ground the body is `stroke-gold-on-ink` and the parts take the `-on-ink` twins. `rule` and `ink` paint the
  logo's surface no longer (D546); `rule` still lives in `inset-shadow-rule` and `decoration-rule`, so it is not
  an orphan, and `check:token-usage` is what would say so if it were. Tailwind generates CSS only for classes it
  sees in source, so the class string must be literal in the `.astro` file — a computed name paints nothing
  (D110). `ratify-check` asserts the literals stay coupled to `LOGO_COLOURS`.
- **Intrinsic sizing, never a pixel box**: `<svg viewBox="0 0 240 150" class="w-full h-auto block">`. Any
  fixed height, or a lost `viewBox`, falls the box back to 300x150 — at the 320 floor that is wider than
  the viewport. The render gate compares the measured box ratio to the viewBox ratio.
- **A graphic is either named or explicitly hidden**: `role="img"` + `aria-label`, or `aria-hidden="true"`.
  A nameless logo is invisible to a screen reader and invisible to the gate.
- **Every shape is held to the 3.0 graphic bar (D101), measured per shape** — not "some ink in the box is
  strong enough". Line art has a second, harsher limit: a thin line has no byte identity — its *painted* contrast
  is always below its token pair (D119). The gate holds both: the pair >= 3.0, and the device stroke >= 1px.
  **D119's ~1.5 device px is a description of thin coverage, not the floor** — measured at the 16px tab slot, a
  1.00 device px line contains 4 fully covered ink pixels on paper and 2 on ink, while a 0.75px line contains 0
  @measured 2026-11-25 by `npm run round23` (`design/grill/round23/report.json`; `fullPx`, librsvg). The tab
  instrument enforces the stated 1px floor and counts the bytes themselves (rule 7, `TAB_FULL_PIXEL_MIN = 1`).

Measured consequence, kept in view rather than tuned away: at 320 the sphere's 1.3-unit stroke lands at
**1.56px** and its gold pixels reach **2.92** against the page ground where the token pair is **3.07** (95% of it —
the same thin-line gap D119 describes, and the reason round 27 took L 65 rather than round 24's L 65.5, which
measures 2.9996 @measured 2026-12-03 by `node design/grill/okcolor.mjs`), while the meridians (1.68px, pairs 5.77
and 4.90), the right-angle marks (1.68px, pair 8.17) and the pole dot (1.2px, pair 5.09) stay fully covered.
@measured 2026-12-03 by `npm run check:logo` (`logo-pixels.mjs` @320: box 288x180 at scale 1.2). `node design/logo-pixels.mjs <shot> <report>`
re-measures this; changing `LOGO.shapes[*].sw` re-runs the card pipeline, not just the render gate.

**Meaning is measured from two sides** (2026-11-02): `npm run check:logo` asks two probes about the built
page, because the logo can be wrong in the table, wrong on the screen, or — the interesting case — the table
and the screen can disagree.

- `logo-geometry.mjs` reads the table *and* the painted pixels and asserts the semantics: a surface
  circle, exactly two lines, a curved equator, one dashed half and one solid half with the **broken one
  being the far one**, both lines **leaving that equator in the same direction** (departure tangents within
  2°; the pair separate 52.00 units at the foot and hold it within 1.5 units for 13 units before the surface
  takes them — painted 50.8-51.7 across the same rows @measured 2026-11-24 by `npm run check:logo`), each
  drawn path **being the projected meridian** (within 0.5 units of the analytic curve the ring and equator
  imply), a real crossing **at the pole this sphere projects** (|d − sqrt(r²−b²)| ≤ 1, not |d − r| ≤ 1), the
  pole dot there, and the right angles marked. The dot's position is measured against the rim it is **not**
  on — the bottom one, since the fifth ruling moved the dot to the top — so it cannot certify itself.
- `logo-pixels.mjs` counts how much of the box's ink clears the bar. Since **S159** there is one box: the **376px**
  specimen `check:logo` builds from the table, where **1,505 px** sit at/over the 3.0 graphic bar — **44.4%** of the
  ink in the box, **1.69%** of the box, and the sphere's own gold paints **2.99** against paper, just under its 3.07
  token pair, exactly the thin-line gap D119 describes @measured 2026-12-03 by `npm run check:logo` (its selftest runs
  **11 cases, 0 wrong** @measured 2026-12-03 by `npm run check:logo:selftest`). The figures these bullets carried
  (**735 px @320 / 1,036 / 1,850**, **718 / 1,538** against the south-pole drawing, the M-B figures in D125 at
  **1,070 / 2,038**) belong to hero renderings this page no longer ships — none are comparable, which is why every
  number carries its date and its probe. The drop from the old 1,850 is the gold, not a defect: `ink` on paper was a
  17.15 pair, so nearly every sphere pixel cleared 3.0; gold is a 3.07 pair.
- The probe decides **which shape a painted pixel belongs to by geometry**, not by colour: the table says where
  each shape is drawn and a pixel belongs to the nearest declared shape inside its own stroke band. Colour
  decides only whether the pixel is ink. The old colour rule ("under the geometric mean of the line and route
  pairs, so it is the surface line; warm by hue") broke the day the routes became curves: a 1.4-unit route
  stroke is 1.68 device px at 320, so most of its pixels are half-covered blends, and a half-covered route
  pixel (137,133,124) is 24 RGB units from the surface line's own bytes (139,127,101) and 207 from the route's
  — the meridians were read as equator ink and three painted checks failed on a correct logo (@measured
  2026-11-24). What keeps colour load-bearing is a separate check: each shape's own ink must sit within 30° of
  the hue the page report declares for it (median painted hue lands within 3.4° of the declared bytes at all
  three widths, and the two roles are 50.4° apart).

### The horizon band: PS-5, and why it is three plates rather than one wide one (ruled 2026-11-04, shipped)
- The operator's ruling on the round-14 specimen was **1c** — not the Byrne band, not the single 1910 horizon, but
  the third new option: a full-width plate band lower on the page (D168). It ships as `HorizonBand.astro` between the
  reasons section and the schedule: `data-slot="PS-5"`, three plates on `bg-paper`, `hidden lg:block` until the phone
  band is ruled (D161), plates 16px apart sharing a baseline. **Measured: 1180x192 @y1825 at 1240, 976x158 at 1024,
  0x0 from 640 down** (`check:space` records it as a flex child, which is why the wrapper carries `flex` — the survey
  only records a `data-slot` box that is a grid or flex child).
- **Each cell is one leaf at the leaf's own aspect (2.87 / 1.99 / 2.14), so no plate in this slot is cropped.** That
  is deliberate and it is the whole reason the slot is three pictures: the archive's widest rung returns each scan's
  **own** width — 688 for the Byrne leaf, 698 for the 1910 Euler leaf, 1024 for the two others (D167) — so a single
  leaf across a 1176 CSS px band is a **1.68x** upscale that keeps about a third of the drawing. Record 0023's
  instruction, executed: compose the strip from several plates rather than stretch one.
- The three leaves are Euclid 1903 **leaf 297** (the octahedron, dodecahedron and icosahedron drawn as solids),
  Slaught & Lennes 1910 **leaf 122** (arcs cut from two centres with a circle tangent to the four arcs — the colourless
  construction D149-2b asked for; `euler1910` is our slot key, not a claim about Euler) and the 1922 National Bureau of
  Standards radio text **leaf 514** (antenna current in radiotelephony, a modulated radio-frequency wave received with
  a simple detector). All colourless (0% named colour), all Public Domain Mark 1.0 per each picture's own page, and
  **every description above is quoted from that page**: the first versions of these three sentences were inferred from
  book titles and id numbers, and they shipped into `alt` attributes before the pages were read (D92).
- **What it cost, measured 2026-11-04 (`check:space`, `check:color`):** painted **5.33% → 7.7%** and page
  **4284 → 3889 at 1240**; phone page **6173 → 5176 at 390** — but the shrink is mostly the "Steps you can undo" card
  coming out on the same ruling (D149-6c), not the band. Named colour is **0.30% at 1240 / 0.65% at 390** (was
  0.274% / 0.550%): in absolute pixels that is ~14.5k either way, so the band added no colour and the *share* rose
  only because the denominator shrank. And the honest bad half: empty runs went **9 runs / 1075px → 10 runs /
  1215px** at 1240 — the band brings 128px of its own `py-16` and the cut left a **283px** hole inside the reasons
  section, so the emptiness moved rather than closed. That hole is A3's rhythm question, now with a number on it —
  and R6 (D214, applied 2026-11-05) closed it: re-measured at 1240 the band brings **96px** of `py-12`, the reasons
  section's inside emptiness is **186px**, and the largest hole inside a surface on the page is now **274px in the
  join section** @measured 2026-11-06 by `npm run check:space` (D220; it read **273px** on 2026-11-05, and the 1px
  is not worth chasing - what matters is that it is three times a band's air and sits inside a surface).
  Padding cannot reach a hole like that; it is
  the next rhythm question, not R6's.

### Photograph slots and third-party marks (ruled 2026-11-02, applied)

- **A reserved place is a component: `src/components/PhotoSlot.astro`.** Drop
  `src/assets/photos/<slot>.<ext>` and the call site uses it; until then the call site renders its own
  **usable** empty state — the join column keeps the join path. The hero column's art is a public-domain plate cut by
  `npm run plates` from a quarantined archive scan, not a photograph the club has to take, so it is not waiting on an
  errand; and since **S159** the drawn sphere is not its fallback either, because the sphere is the nav mark now. A
  hero column with no plate paints nothing — a state this build never reaches, and an open item rather than a design.
  labelled "photo coming" is a production note wearing a visitor's clothes (`design/records/0010-missing-content-is-a-state.md`).
  A photo that exists **requires an `alt` describing what it shows**, or the build throws: an invented alt is the
  same defect as an invented photograph, and nothing renders it visually.
  An `alt` is **at most 12 words and says what the picture shows**; the citation (book, year, leaf) goes in the
  `<figcaption>` under it, and a plate that carries nothing the page does not already print is declared
  `data-decorative="true"` with `alt=""` — a decision on the page, not a gap (D324, 2026-11-14, superseding D312's
  18-word cap and the five event plates' "The club's own event image for this social", 8 words about the file rather
  than the picture). `npm run check:alt` reads every `.html` in the artifact and fails a missing alt, an undeclared
  empty alt, an alt over 12 words, an alt that names the file's role, a citation in an alt with no caption, and an
  `<img>` with no intrinsic size: **2 described alts, 0 declared-decorative plates, longest 12 words, 6 built pages**, word counts `10x1 12x1` @measured 2026-11-16 by `npm run check:alt`. The **4 alts and 5 plates** this
  bullet carried on 2026-11-14 counted things that are no longer on the page: three of the alts were horizon leaves,
  and D347 kept one of them on 2026-11-15; the five decorative plates were the event art, and **D359**'s sweep of
  2026-11-16 deleted it. What ships now is two `<img>` on the home page — the hero plate and one horizon leaf — and
  no event asset at all.
  The **review** state (placeholder mode, reachable only from `src/content.local/`) draws the measured box with
  `inset-shadow-accent` and **no fill**: a `rule` ring over a `tint` fill puts the ring on two grounds at once
  (D149-3c, record 0024 measured 2.74 inside / 3.01 outside on the pre-D316 palette; `rule` now reads 3.10 on
  tint and 3.66 on paper, so the straddle is the only half of that rule left standing). The accent reads 5.77 on
  paper and 6.07 on panel @measured 2026-11-14 by `npm run check:contrast`, and with no fill the ring has one
  ground on both sides.
  No browser gate can see this state on the shipped page, so it has to be right by construction; the review-build
  recipe (`src/content.local/` + `check:render:dist`) is in record 0024.
- **No image filename contains a date, and an asset shared by more than one event is named by media UID and
  marked `standing: true` in the manifest** (the operator's rulings letter of 2026-11-16, R8, **D360**, and
  **D359**'s naming rule, which supersedes D190's `event-<slug>.<ext>` key). This sentence replaces the round-4 brief's
  criterion "no image is painted on a date its filename contradicts", which was **vacuous**: it was satisfied by
  having no filenames that bear dates, so it decided nothing and could not be failed. What ships today satisfies the
  half that matters in the stronger way — seven mirrored `src/assets/photos/event-*.png` were deleted in D359's
  sweep, so `src/assets/photos/` carries four PNGs and **no event asset at all** — and it decides the future half:
  an asset a re-mirror would name is `<role>-<mediaUid>.<ext>` (`social`, `study`), and the reuse count that would set
  `standing: true` used to be **printed** (not stored) by `npm run events:harvest` rather than left to a comment (media
  `1f54c2` serves 5 rows, media `0e26aa` serves 3 @measured 2026-11-16 by that run). **That command is deleted (MS42,
  2026-11-23)** and the manifest it implied was never written: `grep -c 'reuseCount\|standing' data/events.json` → **0**
  @measured 2026-11-23, and the same two media uids still serve all 8 rows' `image` URLs. So the enforceable half of
  this rule is the naming half, and `standing` is a field request to `social-event-publisher`, not a number to re-derive
  here. It is checkable with a `find` for digits
  in a filename — but that census **over-reports here**: `find src/assets/photos -name '*[0-9]*'` prints 3 of the
  4 PNGs @measured 2026-11-16, and every digit run in them is a book year (Euclid 1903, Euler 1910, the 1922 radio
  text) under D167's provenance keys, not a meeting date, so what decides is that **no filename names a row** a date
  could contradict. What ships: 6 built pages carrying **2 `<img>` in total**, both on `/` (the hero plate and one
  horizon leaf) @measured 2026-11-16 by `find dist/client -name '*.html' -exec grep -o '<img' {} \;`.
- **The aspect ratio is declared in CSS, never left to the file.** Tailwind preflight's `img { height: auto }`
  makes an HTML height attribute inert — the png this page shipped asked for `200x80` and rendered **200×192** —
  and a lazy image whose box is undeclared reflows the page: measured **2495px → 2607px, 112px**, which is also
  why a measurement has to let the images settle before it chooses a crop.
- **What ratio a plate actually carries is read off the artifact, not remembered here** (MS76 **F8**, **S188**,
  **D583**). `node design/plate-ratio.mjs` takes every `<img>` on every served route out of the render snapshot,
  decodes the `/_image?href=` URL to the file in `dist/client/_astro`, reads that file's own pixels from its header,
  and prints the ratio the call site declares beside the delta from the round-4 **R5** brief (**3:2**,
  `docs/rulings-round-4-2026-11-16.md:118`) @measured 2026-12-05 (Linux native, Node 24.22.1, no browser): **4** plates
  on 6 routes — hero `376/549` = **0.685:1**, the horizon leaf (**no inline ratio**, 698x351), join `532/128` =
  **4.156:1**, venue `1192/320` = **3.725:1**; **4** off the brief, **0** upscaled. The join plate is the one round 6
  flagged: 3:2 in its 532px slot needs **1064x709** delivered pixels and `join.jpg` has **256** of height, so the plate
  cannot be brought to the brief by cropping — the asset has to come from the operator's meeting photograph (R5's
  trigger), and 3:2 there would add **227px** of page. Record `design/plate-ratio/report.json`. Probe, not a gate
  (**D269**): it prints and exits 0, because choosing an asset is the operator's errand, not a build verdict.
- **The reserved sizes are measured columns, not drawn guesses, and the specimen looks them up rather than
  remembering them** (`npm run round10` fails if a matcher finds no such slot on the built page, and measures the
  drawing back to within 1px; the numbers come from `npm run check:space`, which walks grid/flex children by
  computed `display`, and the page labels its own places with `data-slot` so a specimen is not matching a slot to
  a Tailwind class). At 1240 the hero media column (`data-slot="PS-1"`) is **376x702** — the grid row the copy column
  beside it sets (48px `mt-12` + 654px of copy), not a box the plate chooses — and the plate now fills it alone:
  **376x549** of leaf plus the **44px** provenance line = **376x593** painted, **109px** not, split **55px above and
  54px below** by `lg:justify-center`, each half under `check:space`'s 60px empty-run floor @measured 2026-12-03 by
  `node design/whitespace-survey.mjs --routes / --widths 1240`. The column used to be shared, and the arithmetic was
  subtraction rather than a chosen ratio: round 13's **option C** gave the plate **307 = 574 − 235 (logo at full column
  width) − 32 (`mb-8`)** and left the logo its full width (**372x232.5** as `check:render` saw it, **376x235** as
  `check:space` did), its thinnest stroke landing at **2.02–2.17px** against D119's 1px floor @measured 2026-11-03 by
  check:space / check:render. Filling it the other way — plate and logo as siblings competing for one column — put the
  logo at **188x118** and its stroke at **1.02px**, legal by two hundredths and invisible as a plate (188x125 keeps 46%
  of a portrait leaf); that is why the round ruled the stack. **S159** (2026-12-03) took the drawing out of the page
  entirely, so the plate keeps the leaf **whole**: the shipped crop is **688x1005** for a **376x549** CSS box, the scan's
  own 688x1004 rather than the 752x1098 the box asks for, because 2x past the scan would be invented pixels (D167,
  record 0023). That keeps **100%** of the leaf where the round-13 **376x307** box kept **56%**, and forcing the column's
  own 702px height would crop it to **78%** (`keepPct`, @measured 2026-12-03 by `node scripts/plate-asset.mjs`). Cost,
  measured then: the page did not grow at desktop (**4284 → 4284**) but grew **+314px at 390**, where the hero is not a
  grid and the plate adds its own height; the page's chroma >= 0.08 share went **0.014% → 0.274%** at 1240, against
  **+2.63%** for the loud Byrne leaf record 0023 priced. Built by `npm run plates` from the same recipe the rounds
  measure (`design/grill/plate-crop.mjs`), so a review crop and a shipped asset cannot drift; the shipped bytes are
  sha1 `ba4bab0511`, **626,533 B** @measured 2026-12-03 by `npm run plates` (the 376x307-era file was `47518a39c1`,
  **386,027 B**).
  @measured 2026-11-03 by check:space / check:render / check:color / round13 (record 0025); asset bytes and sha
  @measured 2026-12-03 by npm run plates
  A side-effect worth knowing before anything else moves down the page: `check:logo` photographed a **fixed**
  1400px window, and the plate pushed the logo to **y=1421 at 320** and to a box bottom of **1449.9 at 640**, so
  the gate reported "no ink in the measured box" for a correctly painted logo. It now asks the page its settled
  height (`grill/shot-height.mjs`) and shoots at that; since **S159** the page it shoots is the **376px specimen** it
  builds, one box instead of the pair of hero widths it used to measure.
  Join media column **532×56** at 1240 (one paragraph) inside a grid row that is **326** tall; **310×85** at 390,
  **240×113** at 320. It used to be **532×128** / **310×245** of call-to-action, which is what made round 10 call
  a photo there "a ~152px *growth*, not a reclamation"; the two join actions now stand outside the tinted card
  (D149-3c), so at 1240 a plate at the reserved ratio fits inside a row the copy column already sets, while at
  390 the grid is one column and a plate is still a growth (~107px). The call-to-action renders whether the photo
  does or not.
  *Proposed*: a venue strip **1192×320** at 1240 / **358×230** at 390, where 1192 and 358 are the widest containers
  the page reports, and an event-card thumb **323×110** inside the measured **371×205** card whose `p-6` leaves a
  **323×157** interior. The px figures move by ~4px depending on whether the document fits the window (a scrollbar
  takes width), so **the ratio is the contract and the px is the shot list** — the shot list per slot is
  `src/assets/photos/README.md`. A slot's height claim must name which neighbour made it: an earlier version of
  this section said the join row was "316 tall because the copy column beside it makes it so", and the columns were
  labelled backwards — the 316 was the media column, because it was holding a 192px image.
- **A third-party mark is never our brand colour, and it is named in our type before it is drawn.** Platforms are
  referred to by a link plus our own words ("Sessions are posted on Meetup, where the calendar and the sign-up
  live"); the `path-*` hues are *wayfinding* colours of ours, not the platforms' palettes. If a mark appears at all
  it is the **official file, unmodified, in clearspace, next to the name it stands for** — a recoloured or re-drawn
  third-party mark is a different risk from a recoloured word, and it is the one the retrievable terms (Discord's)
  name explicitly. Meetup's own brand terms are **not retrievable from this rig** (JS shell / 403), so nobody may
  assert them from memory. Applied: the Meetup png is out of `public/` and out of the join card.
- **Attribution is one static line, and it is not the same line on every page.** The exit band carries one
   clause — "Meetup and Discord are the platforms’ own names." — beside the two platform names it paints,
   and `/join`, the page that talks about the platforms, carries the full pair in its small print: "Meetup
   and Discord are trademarks of their owners. This site is the club’s own — not sponsored or endorsed by
   either." Neither block is a component, and both stay capped at `max-w-measure` like any prose block
   (round-5 communication read A2, 2026-11-16, **D366**). What this replaces: the pair used to live in the band,
   so one fact pair printed **10 statements** — the census calls the pair TWO clusters of 5 statements across
   the five emitted pages, and `node design/communication-price.mjs` prices deleting them per route at
   **19 · 19 · 17 · 19** and **26 · 27 · 25 · 26** gzip octets on `/404`, `/chat`, `/join`, `/schedule`
   (@measured 2026-11-16, record `design/communication/price.json` clusters #1 and #2); a reader met the
   same disclaimer on `/404`, which is the page that needs no disclaimer at all.
- **Measured, so the trade-off is visible** (`npm run check:color`, whole-page crop, settled images — see the
  instrument note under Enforcement). Before, at 1240: **0.49%** of the page was colour a reader would name
  (chroma ≥ 0.08) and **0.48 points of that was Meetup's red** — i.e. **96% of the site's visible colour belonged
  to another company**. After the demotion: **0.02%** at 1240 and **0.05%** at 320. At 320 before: **1.06%**, of
  which **1.04** was that red. So the drabness was never caused by too little of *our* colour being available; it
  is caused by area and content, and the answer is photographs and surfaces that carry real facts — not borrowing
  another company's red.

## Enforcement

```bash
node design/gen-token-map.mjs  # regenerate the apply worklist from src/; exit 1 = a class write has no mapping
node design/list-writes.mjs    # every live type/space/shape write in src/, counted — choose a batch by coverage
npm run check:design            # every design path a doc or script cites must resolve (audit-references --stale)
node design/ratify-check.mjs   # token block → Tailwind resolver + renderer contrast (exit 0 = all bars hold)
npm run check:classes           # every written class resolves to CSS — catches a token used as a class that does not exist
npm run check:render            # build, then measure dist/client in Firefox: control heights, measured contrast,
                                # one dark band and the paths inside it, keyline grammar, the PAIR of every inset
                                # ring (inside and outside, which is how a straddle is caught), notice grammar,
                                # the nav's width probe, one display step, faces actually loaded, and the hero
                                # the logo (shape count, box ratio vs viewBox, per-shape contrast, device stroke).
                                # Builds first unless --no-build; 4 firefox at once, one retry per cell.
npm run check:render:dist       # the same measurement on the dist that exists (--no-build): right after verify,
                                # or whenever a rebuild would undo the thing being measured
node design/render-gate-selftest.mjs   # mutate the built page thirty-five ways (9 logo, 9 nav, 4 control,
                                # 1 notice boundary, 2 inset ring, 1 leaked comment, 9 sign-up cluster) and require
                                # check:render to FAIL each one, with the unmutated page as the clean control — D118,
                                # applied to a pixel gate
node design/logo-check.mjs      # npm run check:logo - both logo probes, at the two widths that bracket the
                                # box (320: 276px wide, scale 1.15; 1240: 372px, scale 1.55). Needs a built dist.
node design/color-survey.mjs    # npm run check:color - how much colour a page actually paints. Two-pass: it asks
                                # the page its own settled height, then shoots the WHOLE page (a fixed 2400px frame
                                # of a 2495px document hid the ink footer and reported a different page). Reports
                                # chroma >= 0.04, chroma >= 0.08 ("colour a reader would name" - ink is C 0.045, so
                                # the first bar counts every glyph), faint 0.012-0.04, and 30-degree hue families.
                                # No pass/fail: it is the before-number a colour round argues from.
npm run check:space             # where emptiness is: per-surface painted share, chars/1000px, empty rows above and
                                # below the first/last line, declared padding vs where paint starts, the biggest
                                # copy-to-copy gaps, every media box, and the grid/flex CHILD columns a photo slot
                                # would take (matched by computed display, so a lg:grid that only exists at 1024px
                                # is not missed). position:fixed elements are excluded and the count is printed.
npm run check:card-size         # the hero meeting card measured as a BOX in Firefox at 320/390/640/1240 and at the
                                # 320x844 and 390x844 folds: the copy column's longest wrapped line at least 20
                                # characters, a card 400px or wider never taller than it is wide, the ANSWERS (leaf,
                                # head, venue name, venue address) ending 40px above each fold, the card+stack
                                # block crossing the fold by no more than a sixth of the viewport, and (R5, MS66,
                                # S149, D542) the page's one [data-control="primary"] starting no further below the
                                # fold line than that same sixth
                                # (MS46, D507; the fold rules re-derived MS49, S128, D511). Reads dist, so it rides
                                # in verify:browser beside check:render:dist.
npm run check:card-size:selftest # 17 cases in copies of dist — the row layout with a shrink-0 rail put back, an inline
                                # 88px copy zone, a card padded taller than it is wide, the answers pushed past the
                                # fold, answers inside the 40px headroom bar, detail that grows while the answers stay
                                # above the fold (R4 alone), and four controls that must stay
                                # silent (D118) - plus 37 threshold pins that straddle each bar from both sides at
                                # both folds, runnable with no Firefox (17 cases, 37 pins, 0 wrong @measured 2026-12-06 by
                                # `node scripts/check-card-size.mjs --selftest`):
                                # `node scripts/check-card-size.mjs --selftest --pins-only` (0.03s)
npm run check:rhythm            # the same page with each proposed spacing option applied to a COPY of dist, measured
                                # at 1240, 390 and 320: edges / edges+rules / interior / slots / all. Writes
                                # design/rhythm/report.json. Nothing here mutates the shipped artifact.
npm run check:ground            # what the page PAINTS as its ground (largest region near --color-paper) in 8-bit
                                # levels, a flat 64x64 window's span/sd, and what each painted `rule` hairline measures
                                # off screenshot bytes - the only gate that can see a background-image, since every
                                # other colour number here is parsed from a computed colour STRING and a texture or
                                # photograph appears in none of them (D143, record 0020). Fails a hairline under 3.0
                                # against the ground it is drawn on, AND a hairline whose two sides are different
                                # grounds with the weaker side under the bar — a keyline may not straddle two
                                # grounds (D149-3c, record 0018); the placement is the fix, not the number.
                                # A run counts as a keyline only if its core carries the --color-rule bytes (within
                                # 14 levels): the detector otherwise matches a line of ink-3 small print, and a bar
                                # that can fire on typography is not a gate (record 0024). Rejected runs are named
                                # in the report, and GROUND_VERBOSE=1 prints them. Two attempts per cell, like
                                # check:render, because the harness's firefox-that-never-posts flake reddened a run
                                # that had nothing to report. Writes design/ground/report.json.
npm run check:ground:selftest   # four plantings the ground probe must tell apart, on a COPY of dist: the same flat
                                # window must move, a ring behind a grain must move, the page's own CSS number must
                                # NOT move (the blindness), and a body-only grain must NOT move the ring - fills
                                # paint over the page ground, so a page texture reads only in the gaps (record 0020).
node design/logo-pixels.mjs <shot> <report> [--crop out.png]   # what the logo actually painted in its box, by
                                # colour cluster; --crop writes the box up 3x so you can look at what was clustered
npm run check:social:live       # run the card generator into a gitignored temp file and gate the fresh output —
                                # the producer itself, not the shipped artifact (D121). Needs firefox, so
                                # like check:render it is outside verify: run it beside check:render.
npm run check:social            # measure the committed share card's painted bytes against the page report
npm run check:social:selftest   # prove the share-card checks can still fail (seven synthetic cards)
npm run check:scale             # every margin/padding/gap step written in src/ is one of the eight above:
                                # 45 source files, 52 distinct spacing utilities, 0 off-ladder @measured 2026-11-14
                                # by `node scripts/check-scale.mjs` (its 12-case selftest plants gap-5, mt-23, py-10,
                                # mt-7, gap-3.5, p-[13px] and a responsive-prefix case, plus a comment quoting the
                                # defect that must NOT fire). `check:classes` proves a class *resolves*; this is the
                                # gate that proves it is on the scale.
npm run check:outline           # one h1 per built page and no skipped level: 6 pages, every ladder starting at h1
                                # @measured 2026-11-16 by `node scripts/check-outline.mjs`; its selftest is 19 cases
                                # (13 plantings, 6 clean controls, 0 wrong) @measured 2026-12-02 by `node scripts/check-outline.mjs --selftest`
npm run check:ext-links         # every anchor that leaves the site: rel carries noopener, it opens a new tab, the
                                # "opens in a new tab" words are sr-only, no platform is named twice in one
                                # accessible name, no word repeats side by side in one link's name, no club route is
                                # painted target=_blank, and since MS76 (F9, S180) no anchor uses a scheme the
                                # denominator cannot count — every outbound link must be https, with `mailto:` and
                                # `tel:` the two named exceptions (a `geo:` href is a link no rule reaches, so it
                                # became a planting rather than a clean control) — 6 served routes (2 Worker-rendered),
                                # 41 outbound anchors, 41 qualified, 41 held to the rules @measured 2026-12-06 by
                                # `node scripts/check-ext-links.mjs` (its selftest is **26 cases, 0 wrong** @measured
                                # 2026-12-06 by `node scripts/check-ext-links.mjs --selftest`)
npm run check:cta-context     # every call to action on a built page sits in a declared block that names where it
                                # leads, what the visitor does there, and what an exit enrols them in (S090, D467);
                                # MS76 (F12, S186) adds `sign up` and `rsvp` to the `calendar-event` vocabulary so a
                                # control whose own label names the ask is not failed for not naming it:
                                # the id is `data-cta`, the block is `data-cta-block`, and the vocabulary is the row
                                # in src/lib/links.mjs, so the sentence a reader reads and the sentence the gate
                                # expects cannot be edited apart. Fails action-undeclared, cta-unknown-id,
                                # cta-href-mismatch (a control labelled Discord pointing at Meetup), block-missing,
                                # block-id-mismatch, block-thin (under 6 words beside the label), block-too-wide
                                # (over 2/3 of the page's words, the shape that would make the logo meaningless),
                                # block-names-no-destination, block-names-no-ask, block-hides-what-it-asks,
                                # cta-platform-unmapped (a join row or platform with no registry id), and
                                # exemption-stale - an exemption whose needle matches no anchor on the artifact,
                                # which is round 7's F6 as a rule. Reads the built bytes through the same page
                                # reading as design/cta-rules.mjs (D264). 6 built page(s), 61 marked link(s) = 59
                                # action(s) + 2 declared link(s) the verb classifier does not call an action, 28
                                # declared block(s), 0 finding(s) @measured 2026-12-05 by
                                # `node scripts/check-cta-context.mjs`; the **19-case** selftest plants whole fixture
                                # PAGES so the nav and band zones exist — including a calendar control naming the
                                # calendar and no ask, a venue anchor still on the retired `geo:` scheme and one
                                # pointing at a different provider (0.14s gate, no browser @measured 2026-12-05 by
                                # `node scripts/check-cta-context.mjs --selftest`)
npm run check:provenance        # every "how current is this" line goes through `provenanceStamp()` in
                                # `src/lib/provenance.mjs`: an age only for a stamp taken today or yesterday, the
                                # calendar date beyond (**D322**'s register, **D431**'s `AGE_HONEST = 1`). 46 source
                                # file(s), 6 built page(s), threshold 1 day(s) @measured 2026-11-19 by `node scripts/check-provenance.mjs`
                                # — it prints the register beside each date, and `/` now carries one under the hero's
                                # when-line (**MS38**, **D447**)
npm run check:line-art          # every `<figure data-line-art>` is a captioned `role="img"` drawing under 1200
                                # bytes, strokes currentColor, nothing filled: the one original drawing on the site,
                                # `/chat "undoable-steps"`, 622 bytes, 9 strokes @measured 2026-11-14 by
                                # `node scripts/check-line-art.mjs`
npm run check:threads           # the home page paints exactly min(cap, items) thread bullets and, when the set is
                                # larger, links "the rest of the list" to /chat#threads — cap 6, 9 in content.json,
                                # 6 painted, 3 reachable @measured 2026-11-14 by `node scripts/check-threads.mjs`
npm run check:route-targets   # MS35: every <a href="/…"> a built page paints names a path the build emits
                                # (a page, or an emitted file like /events.ics, which is not an .html page), and
                                # every #fragment is an id on the page the anchor lands on — 6 pages, 6 distinct
                                # internal hrefs, 0 dead @measured 2026-11-18 by `node scripts/check-route-targets.mjs`
                                # (its 11-case selftest plants a dead /schedule citation, a trailing-slash route, an
                                # index.html suffix, an anchor moved off its page and an in-page anchor with no id,
                                # and exempts the dead paths the /404 page cites on purpose; 0.17s gate, 0.14s selftest)
npm run check:primary-action    # MS35: at most one data-control="primary" per built page — / and /join and /404
                                # carry one, /chat /dates /past carry none; the secondary count is printed, not
                                # bounded (see "One page, one primary"). MS76 (F12, S186, D581) adds the meeting
                                # block: the element declaring `data-cta-block="calendar-event"` paints at most one
                                # primary and one secondary, names no destination twice at two weights, and puts
                                # every sign-up exit on its single `data-exit-line` — 6 pages, 3 primaries, 9
                                # secondaries, 0 findings @measured 2026-12-05 by `node scripts/check-primary-action.mjs`
                                # (**17 cases + the declaration mutation, 0 wrong**)
npm run check:notice-announcement # MS35: a painted notice handle (inset-shadow-rule rounded-control) carries a
                                # live region, an assertive region, or its own title first — compiled island code
                                # is skipped, so `dist/client/_astro/*.js` strings never read as markup; 2 painted
                                # notices today, both announced @measured 2026-11-18 by
                                # `node scripts/check-notice-announcement.mjs` (8-case selftest: the shipped /past
                                # notice with its role deleted, and the empty state with a sentence before its title)
npm run check:reduced-motion    # MS35: the stylesheet that ships a transition ships a @media (prefers-reduced-motion:
                                # reduce) block that neutralises it; a guard inside a comment does not count, and
                                # Tailwind's own unused `@keyframes spin` does not count as a shipped animation — 12
                                # transition writes in src/, 1 guard authored, 1 built @measured 2026-11-18 by
                                # `node scripts/check-reduced-motion.mjs` (9-case selftest: the shipped sheet with the
                                # block deleted, a block written but commented out, a block that sets only a colour,
                                # a block scoped to `.notice`, and a block written into dist/ and never into src/;
                                # 0.17s gate, 0.15s selftest)
npm run check:prose-join       # MS76 (F1, F14, S177): the words a visitor reads, read off the rendered bytes.
                                # Every `/chat` topic/gloss seam carries a visible separator with a space, the gloss
                                # sits inside its own `data-topic-row`, no gloss is painted empty or outside a row,
                                # and no body paragraph joins two clauses with " - " (the page's own `<title>` is
                                # exempt: **D247** rules the metadata joiner a separator, not a sentence) — 31 topic
                                # rows across 1 page, 0 findings @measured 2026-12-05 by `node scripts/check-prose-join.mjs`
                                # (selftest **9 cases, 0 wrong**: shipped artifact as clean control + 6 plantings).
npm run check:date-order       # MS76 (F2, S177): the dates a page prints come out in the order `scheduleWindow()`
                                # produces — ascending on `/dates`, descending on `/past`, every `data-date` a real
                                # calendar date — window `2026-12-09, 2026-12-19` @measured 2026-12-06 by
                                # `node scripts/check-date-order.mjs` (selftest **6 cases, 0 wrong**).
npm run check:time-zone        # MS76 (F6, S178): every painted clock, in a `<time>` or in body text, carries the
                                # zone `src/lib/event-item.mjs` declares — 3 pages, 3 clocks in `<time>`, 6 in body
                                # text @measured 2026-12-06 by `node scripts/check-time-zone.mjs` (selftest **9 cases
                                # + the `zoneWord()` mutation, 0 wrong`). `check:row-geometry` used to hold the zone
                                # word; it now checks the rail, the copy zone and the row's heading order, one home
                                # per rule (**D264**, **S211**).
npm run check:claim-link       # MS76 (F3, F4, F11, S179, S187): a claim a page makes about its own links has to be
                                # true of the anchors beside it — every `[data-surface="row"]` with a calendar exit
                                # links to the URL `data/events.json` carries for that date, no two rows share one
                                # exit, and the promise is still worded the way `design/copy-index/intents.json` (I21)
                                # declares it — and no shipped sentence sends the reader to a role the build never
                                # names @measured 2026-12-06 by `node scripts/check-claim-link.mjs` (6 pages, 1 with
                                # dated rows, 2 rows, 0 findings; selftest **14 cases, 0 wrong**).
npm run check:prose-repeat     # MS76 (F7, S182): no run of 2 or more consecutive body sentences ships verbatim on
                                # 2 or more routes unless an intent row declares every route it sits on @measured
                                # 2026-12-05 by `node scripts/check-prose-repeat.mjs` (selftest **8 cases, 0 wrong**).
npm run verify                  # the browser-free CI gate set (everything above except the pixel gates)
```

**Claims about absence are made against a byte census of the built HTML, not a text extraction** (the operator's
rulings letter of 2026-11-16, R6, **D364**, closing round 4's nav/footer item): "The round-3 finding was produced by
a text extraction that drops `position: fixed` chrome; the artifact was never missing its nav. Claims about absence
must be made against a byte census of the built HTML. The honest instruments are `npm run check:render:dist` (nav-fit
and the logo box) and `node design/nav-fit.mjs`." Every built page carries 2 `<nav>` and 1 `<footer>`, so the class of
finding that reported a missing nav was an instrument's blindness rather than an artifact's defect — and `check:space`
saying "position: fixed elements are excluded and the count is printed" is the same trap from the other side.

**These pixel gates are the ones CI does not run, and they are no longer cheap — the cost is now stated, not
assumed.** @measured 2026-12-06 by `npm run verify:browser` (Linux native, 16 CPU, Firefox 159.0, jobs=4, load
1.5 → 5.5/16cpu; re-run it to refresh these): `check:render:dist` over its **30 cells** (5 widths — 1240, 640, 420,
390, 320 — × 6 routes: `/`, `/dates`, `/join`, `/chat`, `/past`, `/404`) **16.71s**, `check:logo` **1.82s** with its
selftest **4.42s**, `check:space` **7.49s**, `check:ground` **8.94s** and `check:ground:selftest` **16.30s**,
`check:card-size` **60.55s** and its selftest **261.49s** — the single most expensive step in any set, 62% of the
browser ritual (17 cases + 37 pins, 0 wrong; the pins-only path costs 0.03s and is what CI runs, D518) — the render
selftest **42.50s** (35 mutations, the unmutated page as clean control) and `check:social:live` **1.45s**:
`npm run verify:browser` end to end is **421.7s of work** across **10 steps** (it was 122.4s on 2026-11-14 before
MS56 and MS66 put their plantings and pins on the card gate; **12** steps and 472.7s of work before MS76 retired
`check:rsvp-preference` and its selftest, **S189**/**D584**; D146; the browser `workSecs` baseline in
`design/gate-cost.json` is what the 2x cost guard compares against, D269). Every step's full output is written
even when it passes, under `.design/tmp-gate-logs/` (**D144**), so a green run leaves the evidence rather than the
word "ok". `verify` stays browser-free
because the runner has no Firefox, which means `check:render`, `check:render:dist`,
`check:logo`, `check:space`, `check:ground`, `check:ground:selftest`, `design/render-gate-selftest.mjs` and
`check:social:live` currently run on human ritual before a deploy, not on
every PR. The recommendation is to install Firefox in CI and add a `verify:browser` chain — `check:render:dist`
after `verify`'s build, plus the selftests and the live card. Until someone does that, run them yourself before
suggesting a merge.

That `design/` tooling is **tracked**: record 0009 says design evidence ships with the repo, and only
`tmp-*`, `render/`, probe screenshots and candidate font files are ignored (they stay in `.design/`, the
scratch half — `design/README.md` states the two-directory rule and lists what is live tooling, what is
dated evidence, and what is one-shot history not to re-run). The rule this implies is that a probe which
outlives its session has to be committed — `design/decision-audit.mjs` was written in one session and
never committed, and it is simply gone now; the path above is kept only as the lesson. `check:render`,
`ratify-check` and the card gates are only runnable because their files are in the tree.

**Contrast numbers in this file are painted bytes, not arithmetic** (D116). Firefox returns computed
colours in author syntax (`oklch(0.71 0.14 35)`), and the first version of `check:render` converted those
through OKLab by hand — which measured a colour no screen shows and read every pair 0.1–0.3 low (band
text on ink 10.00 against a record of 10.19, `path-discord-on-ink` 4.47 against 4.59, which would have
failed a token that passes). The harness now paints each colour into a 1px canvas and reads the byte
back, which is why the harness and the oracle measure the same thing. The numbers the round-4 palette printed
through both — rule on paper 3.01, ink on paper 12.02, band text 10.19, meetup/discord on ink 4.74 / 4.59 — are
that palette's; the table at the top of this file is the current one (D316).

Two things these gates **cannot** catch, so enforce must be value-aware: Tailwind v4's dynamic spacing
scale makes `mt-23` (92px) resolve, and "the class exists" is not "the value is on the scale". That is
why `design/token-map.md` is generated from the writes rather than written by hand — it exits 1 if any
class in a replaced bucket has no mapping.

`check:render`, `design/render-gate-selftest.mjs` and `check:social:live` all need a browser, so none of
them is in `verify` — `verify` stays browser-free the way it excludes `check:discord` (a token) and
`check:ai` (a paid call). That is the gap CI still has: **the pixel gates and the card producer run on a
human's ritual, not on every pull request.** Closing it means installing a browser in the runner, which is
an operator call, not a delegate change (`.notes/NEXT.md`).

`design-enforce` (phase 5) adds the class-level linter: off-scale spacing, Tailwind colours where a role
exists, `border` keylines, `shadow-*` outside `e1/e2`, `duration-*` outside 150/250, and any frequency
word in event prose.

## Surface grammar: headings, links, the thread list, drawings (ruled 2026-11-14)

These are the rules the second commissioned read (docs/design-critique-2026-11-14.md) asked for that this repo
accepted, each with the gate that keeps it true.

- **Nothing sits above a page's first heading.** The eyebrow is gone; where it carried meaning it became a
  subtitle *under* the h1 (S040, D309). `check:naming` plants an eyebrow above the h1 and a section h2 that is
  another page's h1; `check:outline` (12 cases) fails a second h1, a page starting at h2, an h1 → h3 jump, an
  empty heading and a heading whose only content is an image. Shipped: **6 built pages, every ladder starting at
  h1 and never skipping a level** @measured 2026-11-16 by `node scripts/check-outline.mjs` — the h1 → h3 jump
  `check:outline` caught on `/past`'s empty state is why that notice's title is an `h2` and not the `h3` its
  sibling on `/dates` may use (there, rows carry the `h2` the ladder needs; a page whose list is empty has no
  row to carry it, and that is the one place a notice title has to sit at level 2).
- **A link that leaves the site says so, once.** `rel="noopener noreferrer"`, an arrow, and
  `, opens in a new tab` in an `sr-only` span — the words are written once, in `src/lib/links.mjs`, and derived
  from the label so a label that already names the platform does not name it twice (S041, D317). **28 outbound
  anchors, 28 carrying the qualifier, 28 held to the rules** @measured 2026-11-16 by `npm run check:ext-links`
  (the 33 this bullet carried on 2026-11-14 counted the four standing platforms each schedule row used to repeat;
  D342 moved them out of the row, and a count that only ever grows by repetition is the reason the count is printed
  rather than ruled).
- **A call to action is an id plus a declared block** (MS41, **S090**, **D467**). Every action a built page paints
  carries `data-cta="<id>"` from the registry in `src/lib/links.mjs`, and an element around it declares
  `data-cta-block="<id…>"`; the gate reads that element's words and requires them to say **where the control leads**,
  **what the visitor does there**, and — for an exit — **what kind of thing it enrols them in**. Proximity is not one
  of those things and never will be: a ±200-character window failed **0 of 49** marked links on the artifact of
  2026-11-20 (docs/research/discord-invite-ux-2026-11-20.md §5) and fails **6 of 45** @measured 2026-11-21 by
  `node design/cta-inventory.mjs` — it weighs what the build happened to print near a label, so a footer colophon's
  trademark boilerplate counts as context, and it has no way to name *which* destination a control's context must
  state. The id is what makes it decidable: the registry row carries `names`, `asks`, `noun`, and the href shape the
  destination must have.
  The basis is retrieved, not invented. WCAG 2.2 SC 2.4.4: "The purpose of each link can be determined from the link
  text alone or from the link text together with its programmatically determined link context" @retrieved 2026-11-20
  from https://www.w3.org/TR/WCAG22/ — the link text **plus its context**, which is the declared block. And Discord's
  Invite Object: an invite is "a code that when used, adds a user to a guild" @retrieved 2026-11-20 from
  https://discord.com/developers/docs/resources/invite — which is why "Join the chat" is not adequate context for a
  control that enrols the reader in a **server**: the label names an activity, the destination is a membership.
  The floor and the ceiling both come off the artifact, not off a round number: a block must hold at least **6** words
  besides the action's own label (the enclosing-wrapper measure put 6 of 45 marked links under it @measured 2026-11-21
  by `node design/cta-inventory.mjs`, and 0 fall under it once every action declares a block), and it may not exceed
  **two thirds** of its page's words — the widest block this tree declares holds 77 words, **16%** of its page, while
  the six built pages run **142–490** words, so a wrap around `<main>` lands at 100% and fails as `block-too-wide`
  @measured 2026-11-21 by the same probe. Context that is most of a page is the page.
  Shipped: **6 built pages, 43 actions (3 primary, 8 secondary, 10 action-labelled in-page links, 22 off-site), plus
  2 descriptive links a page still declares context for = 45 marked links; 45 of 45 in context** @measured 2026-11-21
  by `node design/cta-inventory.mjs`. `npm run check:cta-context` enforces it off the built bytes and its selftest
  plants the class 14 ways (`npm run check:cta-context:selftest`). The three shapes the idiom accepts — the
  component's own wrapper with the registry's sentence (`/chat`'s invite), the page's own prose as the block
  (`/join`'s "Talk with us now" section), and one band element declaring three ids (`Footer.astro`) — are the rows
  A, D and E of `design/grill/round-20-cta.html`, built by `npm run round20 && npm run round20:specimen`; the same
  specimen prices the incumbent defect (row B, `action-undeclared`) and the half-fix that only a screen reader hears
  (row C, `block-missing`). **Two of the operator's questions stay open** and are on that page as rows F and G, not
  decided here: whether an exit should be a control or the quiet underlined label, and whether the arrow glyph
  belongs in the label (measured answer: `check:ext-links` demands the sr-only qualifier, never the glyph, and is
  green with the glyph deleted @measured 2026-11-21 by `node design/round20.mjs`).
- **An internal route is a route the build emits** (MS35, S068). Every `<a href="/…">` a built page paints names
  a path the build emits — a page (`<p>/index.html` or `<p>.html`) or an emitted **file** (`/events.ics`, which
  is not an `.html` page and would read as dead if routes came only from `emittedRoutes`) — and a `#fragment`
  must be an `id` on the page the anchor **lands on**, not on the page carrying it. `404.html` is the one exempt
  self-reference, since the build emits it precisely to answer paths that do not exist. Before this rule nothing
  in the set read an internal href at all: `check:ext-links` reads anchors that leave, `check:site-host` reads
  hosts, `check:indexable` reads which routes may be listed. Shipped: **6 built pages, 6 distinct internal hrefs
  — `/` 13, `/dates` 12, `/events.ics` 8, `/chat` 7, `/join` 7, `/chat#threads` 1 — all resolving** @measured
  2026-11-18 by `node scripts/check-route-targets.mjs`; the corpus's census said 5 because `src/components/Footer.astro:66`
  writes `/events.ics` single-quoted and its own character class excludes the dot. `npm run check:route-targets`
  is the detector, so a moved page or a renamed route fails on the branch that did it rather than 8 visitors' way
  out disappearing.
- **Two tiers of outbound link, and they are not the same decision** (the operator's rulings letter of 2026-11-16,
  R4, **D361**). A row's primary link goes to **that event's** page — the way out for a visitor deciding about one
  specific date. The standing row's link and the exit band's go to the **group root** — joining a thing that persists,
  which is not a question about a date. Two purposes, two URLs, **not an inconsistency and nothing to dedupe**: a
  page that pointed both tiers at one URL would be answering "how do I come to this date" with "join the club".
  `signUpPaths()` is where the first tier comes from and `splitPaths().standing` is where the second comes from,
  so the two are computed from different calls and a future reader cannot mistake a mismatch for a defect.
- **The link ceiling, as accepted** (the operator's rulings letter of 2026-11-16, R1, **(a)** — same-origin is not
  an exit, and the ceiling is not bought back by adding a door to a page). The acceptance, verbatim, replaces the
  round-4 brief's §6 parenthetical and its §10 clause:

  > `/schedule` at 390px offers five row primaries (one per printed date, distinct event URLs), one standing
  > platform whose URL the footer does not already paint, and one same-origin calendar route. Absolute URLs
  > outside the `<footer>` element: 6. No page on the site exceeds 6 absolute URLs outside its own `<footer>`.

  The instrument is the built artifact, not a source read, and it is a **gate**: `npm run check:link-ceiling`
  (`scripts/check-link-ceiling.mjs`) fails the build on a page over the ceiling and is in the deploy set;
  `node design/link-ceiling.mjs` **renders** the same numbers for a design round and imports the gate's own
  counter rather than keeping a second one (**MS81**, **S209**, **D604**). It was the other way round until
  this round — the rule enforced from inside `check:rsvp-page`, which opens three pages, and a probe that
  counted all six and exited 0 whatever it read — which is the two-homes defect this repo's rules forbid.
  **The denominator is hosts**: **S181**/**D577** ruled it and the operator closed it as the rule on 2026-12-07
  (**S199**/**D594**), so the question this file used to park is settled and no longer parked here.
  Re-measured @measured 2026-12-08 by `node scripts/check-link-ceiling.mjs` over the **6** served pages, on
  hosts with anchors in brackets: `/` **5** (5 anchors), `/dates` **4** (8 anchors / 6 URLs), `/join` **3**
  (4 anchors), `/past` **2** (4 anchors), `/chat` **1**, `/404` **1** — no page over **6**, `/` the closest to
  it. Anchors and URLs are **context, never a verdict**: a date's calendar page and its platform pair are one
  club calendar, so `/dates` printing its own calendar is the page doing its job, not a page reaching somewhere
  new. The gate exits **2** — instrument blind, not site wrong — when its denominator is short or a page ships
  no exit band to delimit the count (**S191**/**D586**, **S203**/**D598**), and its selftest plants a 7th host,
  a host whose `href` is not the first attribute, a page with no band, a short denominator and an empty one,
  with five clean controls: **10 cases, 0 wrong** @measured 2026-12-08. The ceiling is a maximum, not
  a sum; the 2026-11-16 run before D374 listed five pages and read `/chat` 2, which is the same anchors counted with
  `href` required to be `<a>`'s first attribute — the ceiling never moved, only the count of one page's anchors did.
  What the ceiling does **not** decide is recorded by the gate on every run: a club-wide URL painted both in a
  card and in the same page's exit band (`/dates` paints `facebook.com/groups/matheapolis` twice @measured
  2026-12-08) is printed as context, because **S194**/**D589** and **S195**/**D590** ruled that a card names its
  platforms, and cutting that budget is a call-to-action policy the operator holds.
- **Spacing steps are audited, not remembered.** Tailwind v4's dynamic scale makes `mt-23` resolve, so
  "the class exists" was never "the value is on the ladder" — `/join` shipped `gap-5` under a green `check:classes`
  (S042). `check:scale`: **47 source files, 51 distinct spacing utilities, 0 off-ladder** @measured 2026-11-17 by
  `node scripts/check-scale.mjs`; the 2026-11-14 run read 45/52, and both counts move as items move — the
  2026-11-17 composition ruling took four inner margins down to `mt-2`, and `mt-12` still appears in
  `src/` — the hero's figure and `/join`'s bands keep it, only the three landing-page bands ruled on 2026-11-17
  stopped carrying it. Every number here comes from the probe, not from this line.
- **The homepage thread list is capped at six, with the remainder linked** (S042, D320). The cap lives in
  `WhyJoinUs.astro` as `const VISIBLE = 6`; `check:threads` reads that number rather than restating it, and fails
  a page that paints more, paints fewer without a reason, promises the rest with no link, aims the link anywhere
  other than `/chat#threads`, or links to an anchor the `/chat` page does not have. **cap 6, 9 in content.json, 6
  painted, 3 reachable** @measured 2026-11-14 by `node scripts/check-threads.mjs`. The columns break at `md`
  (768), not at the read's 900: the list measures **720x273** at 768 with each column **344px** wide, **852x273** at
  900 with each **410px**, and **592x434** in a single column below the flip @measured 2026-11-15 by
  `node design/whitespace-survey.mjs --routes / --widths 1024 900 768 640 390 320` — the two columns save 161px of
  page height exactly where the read wanted them switched off, and `--breakpoint-900` does not exist in this repo.
- **A group is a record, not a div** (MS53, MS54, **S133**, **S139**, **D522**). Wherever a page prints a long list
  under one heading, the list is split into named groups by a **record the gate re-derives**, never by markup a
  human typed. Two surfaces, one skeleton: `/dates` uses `data-series-groups` → `data-series-group` →
  `data-series-heading` → `data-series-count-label` (**S133**); `/chat` uses `data-thread-groups` →
  `data-thread-group` → `data-thread-heading` → `data-thread-count-label` (**S139**). Four rules hold on both:
  the heading's **text** is the vocabulary the record defines, so a heading nobody ratified cannot reach a page;
  the **count sits outside the heading** in a sibling `text-label text-ink-3 tabular-nums` span, because a heading
  whose text carries a number is a section name that changes whenever the data does, and `design/copy-contract.json`
  keys its row on heading text; the group block declares `aria-labelledby` pointing at that heading; and the
  detector derives the expected groups from the data, not from the page it audits (**D238**). The heading **tier** is
  the same on both surfaces since 2026-12-03 (**S160**, **D554**): a `/dates` series label and a `/chat` bucket head are
  both `text-lede font-bold` (21.1px / 28px). They used to differ by ruling rather than by drift — `/dates` wore chrome
  (`text-label font-semibold uppercase`) "because the rows under it are the content" — and 13.3px is *smaller than the
  row text under it*, so a group head read as a caption of its own content. The operator's 2026-12-03 letter asked for
  the group labels to be larger, and the tier the other grouped surface already pays for is the answer; `/dates`' rows
  also moved above the page's lede and its venue band, putting the first row at **y216** @1240 where it was **y735**,
  **257** words above the fold against **146**, the page **+40px** @measured 2026-12-03 by
  `node design/communication-survey.mjs --no-build /dates 1240 768 390` (`design/communication/fold.json`). One rule
  covering two surfaces is one rule less to keep in sync (S015). **What the hierarchy costs**, @measured 2026-11-30
  by `node design/grill/dist-measure.mjs dist/client /chat design/grill/bucket-heads-measure.js 390 844` (Linux
  native, Firefox headless), comparing the same probe on the grouped build and on the build with the grouping
  reverted: page **3,302 → 3,574px** at 390 (**+272px**, 8.2%) and **2,458 → 2,670** at 1240 (**+212px**, 8.6%),
  with the topic rows themselves unchanged at **1,848px** and **1,185.5px** — every extra pixel is a heading, a
  count label or the `mt-8` between groups. At 390 the third head, "Tools and communities the club is learning",
  wraps to **two lines (56px)** where the other two take **28px** each.
- **A thread's gloss is standing copy, not a duplicate to fold** (round-5 communication read A1, 2026-11-16). The six thread glosses each print twice — the home page's *What we take up* list is the **signpost** and `/chat`'s *What the club is pulling on* list is the **thread** — and both read the one `threads` field in `src/content.json`, so one edit moves both surfaces and neither can drift (same one-home rule as D361's two tiers of link). Cost of the duplication, @measured 2026-11-16 by `node design/communication-price.mjs` (record `design/communication/price.json`, clusters #4–#9 at this artifact): **363 characters, 158 gzip bytes on `/chat`**, per-gloss deltas 29 · 34 · 28 · 25 · 24 · 18 — the probe's figures move when the band's own copy moves (the round quoted 363 characters / 157 gzip, and D366's band clause moved it to 158), so the number comes from the probe, not from this line. `node design/communication-census.mjs` prints those six as clusters of 2 statements across `/` ↔ `/chat`. Folding was refused: option (a) — print the name alone on `/chat` — costs 0 bytes but leaves that page's thread list a bare list of names, and the operator has not accepted that. Kept as **deliberate standing copy**, like D218's provenance pair: 12 statements of 6 facts, and `npm run check:threads` (cap 6, 9 in `content.json`, 6 painted, 3 reachable) is what keeps the two surfaces in step. The measurement that would change the ranking is printed by the census either way: whether `/chat`'s own summaries already re-state a gloss.
- **A drawing the club owns is drawn, not borrowed** (D323). One figure, `data-line-art`, hairlines only,
  `currentColor`, no fill, under 1200 bytes, `role="img"` with a ≤ 12-word label and a caption. `/chat
  "undoable-steps"`: **622 bytes, 9 strokes** @measured 2026-11-14 by `node scripts/check-line-art.mjs`.
- **A date is an element, and the zone is named once** (D327, the read §5.1). Every row's date sentence sits
  inside `<time datetime="YYYY-MM-DD">` carrying exactly the value the row's `data-date` handle carries. Two gates,
  one fact each, since **MS76** (**S178**, **D574**): `check:row-geometry` (21 cases, 0 wrong @measured 2026-12-08 by
  `node scripts/check-row-geometry.mjs --selftest`) fails a loose date and a `<time>` whose value disagrees with
  `data-date`, while the zone word — the ` Central` the **first** row prints, whose source is the feed's own
  `DTSTART;TZID=America/Chicago` (D188), one word on one row being the whole cost — is `check:time-zone`'s rule
  (**9 cases + the `zoneWord()` mutation, 0 wrong** @measured 2026-12-08 by `node scripts/check-time-zone.mjs --selftest`;
  **3 pages with `<time>`, 3 clocks in `<time>`, 6 clocks in body text** @measured 2026-12-08 by
  `node scripts/check-time-zone.mjs`). What this bullet used to claim — that `check:row-geometry` (17 cases) failed a
  page that names no zone, a zone named on the second row and a zone repeated, **5 page(s) → 1, 5 rows → 1**
  @measured 2026-11-14 — describes the gate as it was before MS76 moved those three plantings out of it, and is
  corrected here rather than left for the next session to trust (AGENTS.md: a line a run contradicts is fixed in the
  commit that contradicts it).
- **Source syntax never reaches a reader as prose.** Astro templates have no `//` comment and do not render a
  brace-comment, so a `//` line between tags is page text and an attribute written after a closed element is page
  text too. `check:escapes` catches both in the artifact and at the source (D325): nine comment lines painted on
  `/` and five rows of `/schedule` painting `class=rounded-control event-art />` were both found this way
  @measured 2026-11-14 by `npm run build` plus `node scripts/check-escapes.mjs`.

## Open threads that are not gates yet

- **A background pattern is ground, not a graphic — operator ruling 2026-11-03, nothing built.** Asked whether a
  barely-noticeable paper texture belongs under the page, the answer measured (record
  `design/records/0019-a-ground-texture-has-zero-headroom.md`): the ceiling is the boundary role, not
  legibility. The `rule` hairline sat at **3.01** against a 3.0 bar, so a ground that went **one 8-bit level
  darker** was already under its own bar (2.96) @measured 2026-11-03 by `design/grill/round17`'s ground probe;
  D316 gives the boundary role 3.66 of headroom on paper, so the ceiling is now 0.66 rather than 0.01, while body
  text survives ±40 levels; rendered paper is
  `252,250,246`, three levels from clipping. Only a **light-only** grain (token ground as the floor, ≤3 levels
  up, σ ≈ 0.5) fits, and it leaves the area metrics alone — painted **4.48 → 4.49%** at 1240, **9.68 → 9.84%** at
  390, empty-run unchanged — because it sits under the survey's 0.05 same-colour bar. `panel` is no longer
  excluded by the ring number (D316: `rule` on panel is 3.85), and the ink band still needs its own specimen.
  **Ruled:** it is *ground*, so the 3.0 graphic bar is not its bar; what bounds it is everything painted on top
  of it. **Blocked on, in order:** (1) the pixel-ground probe — `design/grill/render-measure.js` `paintBytes()`
  parses a computed colour *string*, so a `background-image` moves **no** contrast number `check:render` prints
  (it said 3.01 on a page whose pixels measured 3.03–3.06), and the same blindness will cover the PS-1 hero
  photograph; the card checks already sample real PNG bytes with `sharp().raw()`. (2) The photo decision: grain
  under a chalkboard photograph is mud. (3) R6 rhythm. Note also `paper → panel` is a **4-level** step, so a
  grain spanning 3–4 levels is the same size as the site's only tint step.

- **The site is colour-sparse, and that is now measured rather than felt** (`design/color-survey.mjs`,
  2026-11-02, operator request). **The first version of these numbers was a crop, not a page** — the survey shot a
  fixed 2400px frame of a 2495px document (and 1400px of a ~4500px one at 320), which put the `bg-ink` footer band
  out of frame and reported **3.8%** chromatic. It now shoots the settled whole page. At 1240 (**1240×2607** before
  the logo demotion, **1240×2492** after): **11.3%** / **12.6%** of pixels clear the 0.04 chroma bar — but
  **10.8 / 12.6 points of that is the ink ground itself** (`--color-ink` is C 0.045, so every glyph and the footer
  band count). The number that means what "drab" means is **chroma ≥ 0.08 — colour a reader would name: 0.49%**
  before, **0.02%** after; at 320 it is **1.06% → 0.05%**. Gold paints **0.01–0.03%** of the page. `/404` and
  `/chat` are worse: one hue family each, the green-ink family.
  Until 2026-11-02 the single most saturated thing on the landing page was **not ours**: 14,820 px of
  `rgb(237,28,64)` at C 0.226 was the **Meetup logo** in the Join-community CTA — 96% of the site's reader-visible
  colour. That is removed (see "Photograph slots and third-party marks"), which is why the remaining colour budget
  has to be spent on area and real content. A round still has to clear, on painted bytes: **3.0** as a graphic,
  **4.5** as text (**7.0** as body), **1.35** as a fill against its ground (D101/D116); **≥40°** of hue separation from the primary and from the reserved path hues (round
  3b); the accent keeps its **0.135** minimum distance to every other colour (the Amazon/UMN zone, D88 — D316
  records where the adopted accent sits inside that bar and `check:contrast` fails only if a token drifts
  *closer* than the recorded number); any
  role the logo or a band uses needs an `-on-ink` variant, because the footer band inverts the ground; and the
  card re-runs through `assets:social` + `check:social` in the same commit.
  Photographs are the other lever and they are **blocked on a phone camera, not on code**: D94 forbids stock
  people photography (no photo of this club exists, so strangers are a false statement about who attends), and
  the accepted shot list — the board after a meeting, venues, hands and materials, the diagram artwork itself —
  is in `.notes/asset-sources.md`. Strip EXIF/GPS on commit; faces need the opt-in rule in
  `.notes/consent-and-data-policy.md`.
- **Round 9 (colour) is built and measured; the ruling is the operator's** (`npm run round9`, 2026-11-02 —
  specimen `design/grill/round-9.html`, numbers `design/grill/round9/report.json`, record `colourRound9` in
  `design/decisions.json`). What the scan settled, before any taste: the reserved hues leave **exactly one open
  window, 246–274°, 29° wide**, because round 3b's ≥40° rule is arithmetic on a wheel. The shipped palette
  broke that rule itself — **gold ↔ path-discord is 27°** on the round-9 palette — and D316 closes it: the accent
  sits at 35.7° and discord moved to 262°, 134° apart, with the smallest reserved gap 46° @measured 2026-11-14 by
  `node design/grill/palette-remap.mjs`.
  And one colour can never do both jobs: for anything between paper and ink in luminance,
  contrast-on-paper × contrast-on-ink = **12.02** on the round-4 palette, and 4.5 × 3.0 = 13.5 > 12.02 — which is
  why every role has an `-on-ink` twin and why `LOGO_COLOURS` is keyed per ground. D316 moves that product to
  **17.15**, so the arithmetic no longer forces a twin by itself; the twins stay because the gate asserts them
  and a per-ground table is the only way to say which hue a role may take (D116).
  Measured on painted pixels (two bars, because one bar hides one trap: **ink itself is chroma 0.045**, so the
  0.04 count includes every glyph; **0.08** sits above every neutral and is the colour a reader would call
  colour): as shipped **13.6% / 0.0% / 2 hue families**; colour-on-meaningful-things **12.7% / 0.4% / 5**;
  colour-as-area **12.9% / 0.5% / 6, but 46.9% faint**. That last one is the finding: the shipped
  `oklch(95% 0.03 …)` tints sit **under** the census bar, so a tinted field buys no measurable colour, and it
  costs the accent of that round its text bar — **4.39 on a tinted hero** against 4.5 (4.82 on paper). The open-window
  accent (hue 266, L 55.5, C 0.06) is legal but tight — **4.56 on paper, 4.5 on ink**, both inside the noise of a
  font change — and its nearest commerce brand is **0.11**, dirtier than the accent's 0.135. A warm accent needs the
  **R-4** re-arrangement (fold the accent twins, retire `path-mobilizon`, move discord) which costs **12 measured
  pairs**; retiring mobilizon alone, or moving accent+discord, does **not** open a warm window. The logo's four
  colourings measure the same coverage (8.10–8.15% of box; 3930–3973 px at the 1.5 device-px floor), so that
  choice is about the two lines staying two *things*, not about legibility.
  **Ruled 2026-11-02 (partial):** **H-A approved** — no new hue; the free win is spending colour on things that
  mean something. **K-B provisionally accepted** — one route line in the accent (`accent-on-ink` on dark grounds) "until we
  find something better"; hold the caveat that logo colouring is coverage-flat, so this buys distinctness, not
  legibility, and re-run `logo-pixels.mjs` before shrinking the logo further. **Ruled 2026-11-02 (rest of
  the round):** surface policy **S-B** — colour where it means something; `S-C` (colour as area) rejected because
  its area measured **46.9% faint tint and 0.5% strong**, a wash the census cannot even see as colour, and area is
  now carried by photographs instead. The **27° `gold ↔ path-discord`** twin is ruled a **defect to fix**, in its own
  measured round (the fix re-homes `path-discord` into the only open window, 246–274°, and moves 12 measured pairs).
  **Body line spacing gets its own round** (round 11), because it moves geometry the rest of the system depends on.
- **Vertical rhythm is ruled and applied** (round 15; ruled **D214**, landed 2026-11-05, and the pair's own number is
  **D220**). `npm run check:rhythm` prices each option by applying it as CSS to a **copy** of `dist/client`
  (`.design/tmp-whitespace/dist-<option>/`) and measuring there — the shipped artifact is never mutated, a cached
  variant report is invalidated when the built page's fingerprint changes, and the options live in one module
  (`design/grill/rhythm-variants.mjs`) so the gate table and the photographed specimen cannot drift (D160).
  Shipped now: **1240 2805px, 24.3% of the height in 7 empty runs (biggest 164px), 6.7% painted**; 1024 **2861px /
  23.8%**; 640 **3854px / 25.0%**; 390 **3954px / 22.1% in 10 runs**, 10.42% painted; 320 **4356px / 21.9% in 10
  runs** @measured 2026-11-17 by `npm run check:rhythm` on the row-F page (**S061**). The row this bullet used to
  carry - **4221px / 22.6% / 10.28%** at 1240, and 5707px at 390 - describes the page before two things: the 2026-11-06
  harvest's rows and, since 2026-11-17, row F's one step off three bands. It stays as the record of what D214 and D220
  bought, not as what the tree ships. The two rows the 2026-11-06
  harvest added are **+513px of page at 1240** — **+197px** for the second, **+316px** for the third, the difference
  being each row's own plate and blurb — and they changed **no** empty-run pixels at desktop: 953px in 9 runs,
  biggest 148px, identical at 1 row, 2 rows and 3 rows. So the empty *share* fell 25.7% → 24.4% → 22.6% only because
  the denominator grew, while painted area rose 9.13% → 9.92% → 10.28%. Content fills the page; it does not fill the
  gaps. On a phone it is not that clean: the third row **removed 84px of empty run at 390** and **added 24px at 320**,
  where the biggest hole grew 230px → 252px. @measured 2026-11-06 by this table against its predecessor in git.)
  The two ruled options stay in the table and now measure
  **0px height / 0px empty at all six widths**, which is the drift guard: if a band or a row re-inflates, `edges` or
  `rows` starts buying pixels again and the table says so on its face. Measured and **still unruled**:
  **`band-up`** (the horizon shelf moved under the hero: **+0px height, −26 to −29px empty**, unchanged by the new rows),
  **`band-bleed`** (**+25px at 1440**, 0px everywhere else), **`band-any`** (the shelf at every width: **+524/+81 at 640,
  +356/+111 at 390, +491/+79 at 320** — the same shape as `band-sm`, which D214 refused) @measured 2026-11-06 by
  `npm run check:rhythm`. The emptiness now splits **650px at a surface's own edges** (padding and line leading)
  against **303px between elements inside surfaces**, where padding cannot reach; at 320 that inverts — **568**
  against **717** — so on a phone the majority of the emptiness is interior and no amount of band padding fixes it
  @measured 2026-11-06 by `npm run check:rhythm`. (That pair is the report row's per-surface totals: **edges** = Σ
  `emptyTop + emptyBottom`, **interior** = Σ `gapsInside` − edges, so 1240 is 650 against 953 − 650 and 320 is 568
  against 1285 − 568; recompute it from `design/rhythm/report.json` rather than re-deriving it by hand.) (The 2026-11-02 figures this bullet used to carry — **2492px**,
  **41.5%**, `interior`, `slots` — described a six-card grid that has been gone for weeks and a page whose slots were
  empty; deleted rather than carried, per the house rule. `design/rhythm/report.json` is the table.)
- **The page is thin, not wide — round 10 (area)** (`npm run check:space`, 2026-11-02, operator: "the landing page
  is still mostly whitespace"). Measured on the settled, whole-page crop **after** the logo demotion: at 1240 the
  built document is **2492px** tall, **4.30%** of pixels differ from their own ground by the 0.05 same-colour bar,
  and **41.5%** of the page height sits in **8** empty runs ≥ 60px (biggest **217px**); at 390 it is **4127px**,
  **7.70%** painted and **36.8%** empty in **14** runs, and those runs move *inside* `section.bg-panel` between
  cards. (The first figures quoted **2495px / 4.56% / 42%** on the pre-demotion page, and they were shot before the
  lazy image decoded — the crop clipped 112px of footer. Both are superseded here.) Read per line, nothing is
  over-long — prose measures **29–38 characters per line** at every shipped width (`npm run lines:measure`), i.e.
  under the comfort band rather than over it — so this is **not** a line-length problem and no type ruling fixes it.
  The emptiness decomposes into **structure** (declared padding **256px** plus a **128px** header→main gap and a
  **96px** main→section gap; `section.bg-paper` wastes **74px** above its first line and **96px** below its last,
  and the copy gaps run to **288px**), **media** (the photo slots: hero column ~2.9% painted by the logo — the
  figure that has since left the page; the Byrne plate now paints **206,424px² = 5.21%** of the page's pixels at 1240
  @measured 2026-12-03 by `node design/whitespace-survey.mjs --routes / --widths 1240`, and the nav mark 576px²,
  **0.01%**; the join
  column 165px tall holding nothing but a button now), **content** (the two disabled event sections — and the
  operator has ruled the schedule's source must be **phone-editable**, Mobilizon or an ICS feed, not a repo file:
  see `.notes/roadmap-events.md`) and **copy** (the panel section's **866** characters are six generic cards, and
  the largest copy gap on the page follows the "Current Focus" line). Two of the four are not code. Side finding,
  given the site rule "a hairline rule at most": the header band is **1240×72** and **5.00%** of its pixels differ
  from the page behind it — 2.78% the inset ring's two rows, 2.22% the nav ink (4,462 of 89,280) @measured
  2026-11-13 by `node design/header-band.mjs .design/tmp-round17/shot-shipped-1240.png 71`; the **1.0%** this
  sentence carried was shot before the inset ring was part of the bar, so it is superseded, not corrected. The
  survey's own per-surface row reads the header as **1.3%** painted rows @measured 2026-11-13 by
  `node design/whitespace-survey.mjs --routes /` (a row counts as painted at ≥40 ink px, so a 1px ring does not
  register there), and the footer as **1240×284** at **1.7%** painted rows — the single largest unbroken field on
  the page. Mass, not weight, is what breaks that rule today, which is why the attribution
  line went into the footer rather than being another band.
- **Body line spacing is now 1.36, and that is a ruling waiting to happen.** `text-body` 17.6px with the
  derived 24px line box is a ratio of 1.36; serif prose writes `leading-prose` (1.6 → 28.2px) and is fine, but
  6 writes carry the bare token (the island's three state sentences, the wordmark, the footer identity line,
  one `h4`). Published figures put 1.5 as the floor and 1.6 as the comfort number for body copy (research R1,
  2026-11-02: WCAG 2.2 SC 1.4.8 "space-and-a-half"; ODPHP *Health Literacy Online* §5.3; Butterick 120-145%),
  and SC 1.4.12 (AA) requires that a user's 1.5× line-spacing override cause no loss — which a
  padding-derived control height survives and a fixed `min-height` may not. Raising body to 28px (1.59) and
  lede to 32px (1.52) is the clean fix; measured cost is +4px per body line, so the island notice grows
  ~12px at 1240 (148 → ~160) and the share card's bands re-flow. Not applied: it changes what the operator
  chose in round 8, and the notice height 80px is D98's ratified one-line figure.
- **`ch` is not a character count** (see the Measure rule): if a future surface writes prose in the chrome
  face, `max-w-measure` gives it ~52 characters, not 70. Measure it with `npm run lines:measure` rather than
  assuming the cap did the job.

- Palette writes now survive only in **dormant** files: the four never-imported `src/components/icons/*.astro`
  (choose-icons deletes them, and `--color-book-gray` stays for them until then) and the two gated-off
  event components. Every live surface writes roles — `ratify-check` greps live `src/` for palette
  fills, `animate-*` and prose-plugin writes and fails on any, using the same DORMANT exclusion the
  worklist uses.
- **Model output no longer rides the prose plugin.** `DiscordSummary` used to write `prose prose-blue`:
  it coloured the summary through a class that is not a colour utility (so no gate could see the hue)
  and set 500/600 weights in a serif that ships 400 and 700. The ramp is written in tokens now —
  `text-lede font-bold` card title, `text-body font-bold` sub-headings,
  `text-body leading-prose text-ink-2 font-body` paragraphs and list items.
- **Faces are wired** (apply batch 4a): `Layout.astro` imports `@fontsource/pt-serif/latin-400.css` and
  `latin-700.css`, and `src/styles/fonts.css` declares the one Public Sans variable latin face
  (26,832 B, `wght 100 900`) against the vendor file, because the package's only entry point declares
  three subsets — 53,020 B of woff2 — for a decision that ratified one latin file. Measured in the
  render gate: all three faces report `loaded`, chrome runs resolve through Public Sans Variable, and
  the artifact ships 3 woff2 instead of the 10 the old `@fontsource/pt-serif` index pulled in (it was
  shipping cyrillic for English copy).
  The one thing this cannot yet do: `check:render` proves the faces load on a **built page**, so a moved
  vendor path fails the gate instead of silently rendering in the fallback stack.
- `shadow-e1` / `shadow-e2` are defined-but-unused until the first floating surface exists. No modal or
  dropdown is in `src/` today.
- Three of the four island defects found in round 7 (no reduced-motion guard, no height reservation,
  no JS-off escape from the loading branch, `{#if summary?.summary}` with no `{:else}`) are closed by
  apply 4c: the guard exists, `min-h-20` reserves, the pending block is the JS-off state, and both
  missing-summary branches now render a line.
- **What is not measurable yet:** the failed and empty branches render only after a real fetch, and
  `check:render` measures the server-rendered branch (there is no API on `file://`). They inherit the grammar
  that IS measured; numbers for them land the first time the gate runs against a deploy where
  `/api/discord-summary` answers. **The cost of that blind spot is now concrete:** the island's two controls
  (`Try again`, `Read Discord`) sat at 40px behind a hard-coded `h-10` while the control rules ran over `/chat`
  and never saw them — the probe posted 4 clickable elements for that route, none of them the island's
  (D139/D140, `design/records/0016-*`, `design/records/0017-*`). They are 48 and carry a role **by the rule, not
  by a test.** Closing the gap means measuring a SERVED page — run the probe against `wrangler dev` or a preview
  URL so the island hydrates. That is its own ruling, queued in `.notes/NEXT.md`.
- `UpcomingMeetups.astro` and `PastEvents.astro` are **deleted** (2026-11-03). The first hard-coded "Saturday,
  2:00 PM", "Local Library - Study Room B" and "Topic: Introduction to Group Theory" in palette classes with no
  feed behind it, and no page rendered it, so no gate ever saw it. The schedule surface is now
  `src/components/Schedule.astro`, whose three states are all designed — **D108**: missing content is a state with
  designed content, never a blank and never a build failure. The retired strings themselves are now gated:
  `check:content` (`scripts/check-content.mjs`) fails a build that ships any of them again, a cadence word with no
  named source (D92), a request-time number from `Math.random()` (D136), or a bracketed placeholder. Its sibling
  `check:escapes` (`scripts/check-escapes.mjs`) fails an escape sequence that reaches a reader — in built page
  text, in a `<meta>` description, in a `alt`/`title`/`aria-label` a screen reader speaks, or in the rendered-text
  context of an `.astro`/`.svelte` source; it excludes `dist/client/events.ics`, where a backslash is what
  RFC 5545 requires. The batch
  order and the states to build are in `design/token-plan.md`; the per-class worklist is `design/token-map.md`.
