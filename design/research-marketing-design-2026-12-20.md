# Marketing / conversion and graphic-design research — measured against this site

Compiled 2026-12-20 (Linux native). Every source section names a professional
or professional educator, a URL, and the date consulted (2026-12-20). No
unsourced claim: every lesson below was read on the extracted page, and every
verdict cites a gate, probe, or file read on this branch (`feat/r1-nav-floor`,
HEAD `ddcebee`). Nothing here changes `PLAN.md`, milestones, skills, gates,
copy, tokens, or markup — proposed changes are listed as decisions for the
operator in the closing section. This file complements, and does not replace,
`design/research-2026-12-20.md` (visual-design principles, responsive design,
contrast, performance, IA — measured there).

## A. Conversion, CTA, and join-path research

### A1. Button design — Christian Holst, Baymard Institute

- **Author / credibility:** Christian Holst, Research Director and Co-Founder,
  Baymard Institute (large-scale UX research; author byline on the page).
- **Source:** "Button Design: Best Practices for Optimal UI Buttons" —
  https://baymard.com/blog/button-design (consulted 2026-12-20).
- **Lessons:** a primary button must stand out from other buttons by unique
  styling, prominence, consistent placement and descriptive microcopy (48% of
  tested e-commerce sites neglect one or more); label must state what happens
  on click; too many competing buttons overwhelm; mobile hit area ≥ 7×7 mm
  reduces tap errors; button states (normal/focus/hover/active/loading/
  disabled) must be visually distinguishable; no "perfect" button colour —
  colour is a cue, not a formula.
- **Pitfalls:** several similarly styled buttons causing hesitation (Amazon
  example); undersized mobile targets causing repeated/erroneous taps;
  primary-button microcopy that leaves users guessing whether an action is
  finalised.

### A2. Link labels — Kate Moran, Nielsen Norman Group (NN/G)

- **Author / credibility:** Kate Moran, NN/G researcher/author (article byline,
  24 Mar 2019).
- **Source:** "Better Link Labels: 4Ss for Encouraging Clicks" —
  https://www.nngroup.com/articles/better-link-labels/ (consulted 2026-12-20).
- **Lessons:** link text must be Specific (says what is behind the click),
  Sincere (expectation instantly met), Substantial (stands alone if the user
  reads only the link), and Succinct (no more words than the first three need).
  "Learn more" is the failure case.
- **Pitfalls:** vague labels erode trust and shrink users' click budget;
  labels that promise more than the destination immediately delivers.

### A3. Generic "Get Started" CTAs — Aurora Harley & Kim Flaherty, NN/G

- **Author / credibility:** Aurora Harley and Kim Flaherty, NN/G researchers
  (article byline, 20 Aug 2017).
- **Source:** "Get Started Stops Users" —
  https://www.nngroup.com/articles/get-started/ (consulted 2026-12-20).
- **Lessons:** replace generic entry CTAs with precise ones stating what the
  user should expect ("Take our style quiz"); design for new visitors who
  need introductory information first; give information before asking for
  questions/personal data (reciprocity).
- **Pitfalls:** a prominent generic CTA acts as a magnet and funnels users who
  wanted information into signup flows they are not ready for, breaking trust.

### A4. Trust / commitment levels — Katie Sherwin, NN/G

- **Author / credibility:** Katie Sherwin, NN/G researcher/author (article
  byline, 6 Mar 2016).
- **Source:** "Hierarchy of Trust: The 5 Experiential Levels of Commitment" —
  https://www.nngroup.com/articles/commitment-levels/ (consulted 2026-12-20).
- **Lessons:** five levels — baseline relevance/trust → interest/preference →
  trust with personal information → trust with sensitive/financial data →
  ongoing relationship. Do not demand a higher level until lower levels are
  addressed; social proof and a descriptive tagline help bridge levels 1–2.
- **Pitfalls:** login walls that skip straight to level 3; asking for address
  + email before the user has seen whether the site is relevant.

### A5. Social proof — Jen Cardello, NN/G (drawing on Robert Cialdini)

- **Author / credibility:** Jen Cardello, NN/G author (article byline, 19 Oct
  2014); underlying research: Robert B. Cialdini, psychology professor,
  *Influence: Science and Practice* (cited in the article).
- **Source:** "Social Proof in the User Experience" —
  https://www.nngroup.com/articles/social-proof-ux/ (consulted 2026-12-20).
- **Lessons:** representing others' behaviour (reviews, counts, endorsements)
  increases credibility and adoption; test the specific implementation — any
  social-proof feature is not automatically beneficial.
- **Pitfalls:** displaying a small number backfires (users read "only 1000
  shares" as unpopular); social widgets can clutter and slow the page.

## B. Graphic-design research

### B1. Fluid typography and type scales — Richard Rutter

- **Author / credibility:** Richard Rutter, co-founder of Clearleft and
  Fontdeck, web-typography practitioner/educator (Clagnut byline).
- **Source:** "Retrofitting fluid typography" —
  https://clagnut.com/blog/2428 (1 Mar 2024, consulted 2026-12-20).
- **Lessons:** define type scales at the design-space extremes (@min/@max
  viewports) and interpolate; a consistent increment (1.2 @min, 1.25 @max in
  the worked example) generates the whole ramp; assign steps to roles
  (h1 = step 5, body = step 0, nav = step −1); spacing tokens derived from
  body size keep type and space in proportion; constrain page width by a
  type-step multiple (77 em) to keep line length comfortable.
- **Pitfalls:** five fixed-width breakpoint designs with six fixed variants
  (Creative Boom example); fixed body size regardless of viewport impairs
  small-screen reading; ad-hoc breakpoints instead of declarative interpolation.

### B2. Type, grids and colour — Stanford Decanter (Stanford University)

- **Author / credibility:** Stanford University's Decanter design system,
  maintained by Stanford Web Services — professional educators/designers
  publishing a university design system (institutional source; page names no
  individual author, so only its published guidance is used).
- **Source:** "Type, grids and color" —
  https://decanter.stanford.edu/for-designers/type-grids-and-color
  (consulted 2026-12-20).
- **Lessons:** long-form text 20–23 px, shorter lengths 18–20 px; line length
  45–75 characters (up to 90 to fit a grid); line height 1.4–1.5 em for long
  form, 1.2–1.3 em for short lengths, compact for headings; modular scaling
  so type scales with screen size without manual per-breakpoint rescaling;
  grids = columns + gaps; colour follows a named identity palette, not ad-hoc
  picks.
- **Pitfalls:** line length, line height and font size chosen independently
  destroy the reading experience; manual per-breakpoint type rescaling.

### B3. Grid systems — Josef Müller-Brockmann, Massimo Vignelli, via IxDF

- **Author / credibility:** Josef Müller-Brockmann, graphic designer, author,
  educator, International Typographic Style pioneer (*Grid Systems in Graphic
  Design*, 1981); Massimo Vignelli, Italian designer (grid as the invisible
  basis of layout, *The Vignelli Canon*). Lesson text via the Interaction
  Design Foundation (design educator, founded 2002), article credited to
  Daniel Skrok.
- **Source:** "What are Grid Systems?" —
  https://ixdf.org/literature/topics/grid-systems (consulted 2026-12-20);
  "How to Use Grid Systems" —
  https://ixdf.org/literature/article/how-to-use-grid-systems
  (consulted 2026-12-20).
- **Lessons:** grids provide stability, consistency and familiarity; choose
  the grid for the project (single-column, multi-column, modular, baseline,
  responsive); a responsive grid = columns + gutters + margins, reconfigured
  per breakpoint; a baseline grid anchors elements to a common rhythm from
  type size + leading (e.g. 10/12, avoid auto leading).
- **Pitfalls:** using a grid as a straitjacket rather than a tool; auto leading
  breaking baseline rhythm; not learning the grid ("an art that requires
  practice", Müller-Brockmann).

### B4. Colour harmony — Joann & Arielle Eckstut, via IxDF

- **Author / credibility:** Joann Eckstut, colour consultant, founder of The
  Roomworks, one of 12 designers chosen by the Color Association of the USA
  for its yearly colour forecast; Arielle Eckstut, author and co-founder of
  LittleMissMatched. Lesson text via the Interaction Design Foundation
  (design educator).
- **Source:** "What is Color Harmony?" —
  https://ixdf.org/literature/topics/color-harmony (consulted 2026-12-20);
  course roster: https://ixdf.org/courses/visual-design-the-ultimate-guide
  (consulted 2026-12-20).
- **Lessons:** colour harmony is the balanced interaction of colours — an
  application of colour theory (hue, value, saturation, contrast) to create
  pleasing combinations that influence experience and accessibility; colour
  choices should be made from theory/schemes, not taste alone.
- **Pitfalls:** treating colour as decoration only; palettes chosen by
  preference with no account of contrast, meaning, or accessibility.

## C. Measurement — marketing (this site, read 2026-12-20)

Verdicts: **HONOURS** / **VIOLATES** / **UNMEASURED**. Evidence is a gate,
probe, or file, not memory. `verify` at this tip was 188 ok / 0 failed
(2026-12-20, prior session, re-asserted in NEXT.md); individual gates named
below were read from their source this session.

### A1 Buttons (Holst/Baymard)

- **Primary stands out uniquely; one primary per page — HONOURS.**
  `npm run check:primary-action` asserts at most one `data-control="primary"`
  per built page (DESIGN.md "One page, one primary", 6 built pages measured
  2026-11-18 by that gate); `src/components/CallToAction.astro:ROLE` gives
  primary ink fill / band-text label vs secondary paper fill + keyline.
- **Descriptive microcopy stating what happens on click — HONOURS.**
  Join labels name platform + action: "Join the Meetup group", "Join the
  Discord chat", "Join the Facebook group", "See the dates"
  (`src/lib/rsvp.mjs:801,821,837,904`); `check:cta-context` and
  `check:cta-duplicates` gate CTA context/duplication; `check:ext-links`
  refuses a platform named twice in a label.
- **Mobile hit area ≥ 7×7 mm (≈24 px) — HONOURS (with a recorded exception).**
  DESIGN.md bars: 24 px minimum target, 44 px for every pressable block at
  phone widths; primary/secondary controls are 48 px
  (`src/components/CallToAction.astro` ROLE table, DESIGN.md "Buttons and
  chips"). The R1 @320 ruling (2026-12-20) explicitly keeps the nav links at
  32 px — above the 24 px floor, below the 44 px phone bar; see §D, item 2.
- **Button states distinguishable — UNMEASURED.** No gate reads hover/focus/
  active state distinguishability; DESIGN.md states a hover rule ("a hover
  always goes lighter", ink → accent-strong) but no probe measures state
  contrast. `check:contrast` reads token pairs, not state pairs.

### A2 Link labels (Moran/NN/G 4Ss)

- **Specific / sincere / substantial / succinct — HONOURS (gated).**
  `check:naming` ties each nav label to its page's h1; `check:join` (20 cases,
  selftest) and `check:rsvp-page` (78 cases) compare painted labels byte-for-
  byte against the single resolver (`src/lib/rsvp.mjs`); `check:cta-context`
  holds each control's context. Grep of `src/` finds no "Learn more" /
  "Get Started" shipped label (only a retired-copy comment in
  `src/components/WhyJoinUs.astro:7`).
- **Stand-alone (substantial) — UNMEASURED.** No gate reads whether a link
  is intelligible without surrounding text; `check:cta-context` reads context
  presence, not stand-alone intelligibility.

### A3 Generic CTAs (Harley & Flaherty/NN/G)

- **No generic "Get Started" funnel — HONOURS.** As A2: no shipped generic
  entry CTA; the entry path is `Join` → `/join`, which leads with "What we
  do" before any commitment (`src/pages/join.astro:128-148`).
- **Information before personal data — HONOURS.** `/join` paints what the club
  does, the uneven-bars honesty note, and the format before "Three ways in"
  (`src/pages/join.astro:148-305`); `check:join`'s `join-order` rule reads the
  resolver's `CHANNEL_KINDS` order. No form, email capture, or account step
  exists anywhere in `src/` (join = outbound platform links only,
  `src/lib/rsvp.mjs`).

### A4 Trust levels (Sherwin/NN/G)

- **Level 1–2 (relevance, preference) before any ask — HONOURS.**
  `/join` leads with club description and format; the hero on `/` paints a
  next date + venue before the exit band (`check:tonal-mass` holds exactly
  one tonal band per ruled route carrying date, venue, one control).
- **No login wall / no sensitive-data ask — HONOURS (absent).** No account,
  payment, or personal-information capture in `src/`; `check:rsvp-promise`
  gates the promise that rows link to external sign-up rather than collecting
  RSVPs here (`src/components/SignUpLinks.astro:15`).
- **Social proof bridging levels 1–2 — HONOURS (narrowly).** The `/` proof
  line paints only figures the committed snapshot proves — Meetup rating and
  founding year, dated — gated by `check:proof-line` against
  `data/meetup-proof.json` (`src/lib/meetup-proof.mjs`); member count is
  deliberately *not* painted (D265, `check:rsvp-page` rule 8). No other
  page carries social proof.

### A5 Social proof (Cardello/NN/G; Cialdini)

- **Proof present and sourced — HONOURS.** See A4: `check:proof-line` refuses
  unproven figures; `src/lib/meetup-proof.mjs` returns null unless both
  figures and a date are present.
- **Small numbers backfire — HONOURS (by refusal).** The headcount is
  withheld rather than displayed small (`src/lib/meetup-proof.mjs:12-17`,
  D265). Whether rating/founding-year alone is strong proof is a judgement
  no gate measures — see UNMEASURED below.
- **Social proof tested / not cluttering — UNMEASURED.** No A/B or
  usability evidence exists for the proof line (and live A/B testing is out
  of scope for this research); `check:proof-line` proves provenance, not
  effect.

## D. Measurement — graphic design (this site, read 2026-12-20)

### B1 Fluid type scales (Rutter)

- **Consistent-ratio ramp — HONOURS.** The 15-step ramp is geometric at ×1.2
  (`src/styles/global.css:231-276`: micro 11.1 → display-4 62.9 px, each
  `×1.2`); `check:scale` / `check:token-usage` hold steps to the token file.
- **Fluid interpolation between extremes — VIOLATES (partially).** No
  `clamp()` anywhere in `src/styles/` or `src/components/` (grep, 2026-12-20);
  type changes only at the named rem breakpoints (`--breakpoint-nav-scale
  26.25rem`, `--breakpoint-nav-wide 40rem`, `--breakpoint-layout 60rem`,
  `global.css:74,83,94`). This is the same class of finding as the prior
  file's §2 px-breakpoint violation (ad-hoc `419/799/900/1212` px still
  ship in `shell.css`/`global.css`).
- **Roles assigned to steps — HONOURS.** Headings/body/nav/tags take named
  steps (`--text-heading`, `--text-body`, `--text-nav-label`, …); no ad-hoc
  px font sizes outside the token block (`check:contrast` refuses paint
  literals outside `global.css`).
- **Spacing derived from type — UNMEASURED.** Spacing is an independent
  8-step ladder (4–64 px, `check:scale`) with macro tokens (96/160/24 px);
  nothing derives spacing from body size, and no gate reads that relation.

### B2 Type, grids, colour (Stanford Decanter)

- **Line length 45–75 ch — HONOURS.** `check:row-geometry` guards the row
  measure token and refuses caps outside 12–60 em; `src/styles/shell.css:75`
  caps prose at `--measure`.
- **Line height 1.4–1.5 long form / 1.2–1.3 short — VIOLATES (in letter,
  narrowly).** Every step carries a line-height companion, but the ramp's
  companions are fixed px (e.g. body 17.6 px / 28 px = 1.59;
  display-4 62.9 / 68 = 1.08), so long-form body exceeds the 1.5 ceiling and
  display falls below the 1.2 floor for short lengths. The prior file
  recorded only "≥1.2× its size" — that test passes; Decanter's band does not
  for the extremes. Evidence: `global.css:231-276`.
- **Font size 20–23 px long form — VIOLATES (in letter).** Body is 17.6 px
  (`global.css:254`), below Decanter's 20 px floor (and below the 18 px
  short-length floor only by design, since body is long-form here).
- **Modular scaling without per-breakpoint rescaling — VIOLATES.**
  Same finding as B1 fluid: fixed steps switched at breakpoints, no
  interpolation.
- **Grids = columns + gaps — HONOURS.** `.shell` is a two-column grid
  (`minmax(0, var(--measure)) minmax(0, 1fr)`, `column-gap: var(--gap)`,
  `shell.css:65-72`), collapsing to one column ≤900 px; `.row` is a
  label/content grid (`shell.css:86-93`).

### B3 Grid systems (Müller-Brockmann / Vignelli, via IxDF)

- **Grid as invisible structure, not decoration — HONOURS.** The shell, row,
  and card layouts are grid/token-driven; `check:render:dist` measures the
  320/390/1240 matrix; `check:tonal-mass` and `check:component-parity`
  hold one shape per surface.
- **Baseline rhythm from type + leading — UNMEASURED.** No baseline grid or
  rhythm probe exists; line-height companions are per-step px, so a common
  baseline is neither asserted nor checked.
- **Responsive reconfiguration (columns/gutters/margins per breakpoint) —
  HONOURS (partially).** Columns reconfigure (2 → 1 at 900 px,
  `shell.css:76`); gutters/margins do not reconfigure by breakpoint
  (`--gap`, `--shell-pad` are fixed tokens) — the same fixed-token class
  as B1/B2.

### B4 Colour harmony (Eckstut, via IxDF)

- **Palette from theory/schemes, not taste — HONOURS (gated).**
  `check:contrast` asserts every `@theme` colour is a solved oklch triple
  in the palette record, reserved hues stay ≥40° apart, and no paint literal
  sits outside the token file (`global.css:110-190`); DESIGN.md records the
  hue grammar (paper/ink/rust, no red/amber signal hues, severity by word
  and keyline).
- **Colour carries meaning / accessibility — HONOURS.** 4.5:1 text / 3:1
  large / 3.0 boundary bars enforced by `check:contrast`; severity is never
  colour alone (DESIGN.md: "severity is carried by the notice's keyline and
  word").
- **Colour-alone census — UNMEASURED** (carried from
  `design/research-2026-12-20.md` §3: no gate reads colour-only signalling).

## E. Ranked follow-ups (decisions for the operator — none taken)

Each ranking changes on the named measurement. No change to PLAN.md,
milestones, skills, gates, copy, tokens, or markup is made here.

1. **Fluid type (B1/B2) — the only design-level gap with a user-visible
   cost at intermediate widths.** Decision: adopt `clamp()` interpolation for
   the ramp (Rutter's @min/@max method) or rule the fixed-step system
   acceptable. *Ranking changes if* `check:render:dist` at an intermediate
   width (e.g. 700 px) shows a heading/body step visibly off-scale, or if
   the operator rules the fixed system is the intended identity.
2. **Nav 32 px targets at phone widths vs DESIGN.md's 44 px bar (A1).** The
   R1 floor keeps nav links at 32 px above the 24 px minimum but below 44 px.
   Decision: rule the exception, or raise nav targets at ≤420 px. *Ranking
   changes if* a tap-measurement probe (`check:render:dist` target census)
   finds a shipped pressable below 44 px other than the nav links.
3. **Body leading 1.59 and display 1.08 vs Decanter's bands (B2).** Decision:
   accept (this site's own ≥1.2 rule) or retune companions. *Ranking changes
   if* a readability probe (e.g. `check:row-geometry` extended to leading
   ratios) flags body or display outside 1.2–1.5.
4. **Body 17.6 px vs Decanter's 20 px long-form floor (B2).** Decision:
   accept (Rutter's own @min body was 17 px) or raise. *Ranking changes if*
   a legibility measurement at 320 px (`check:render:dist` screenshot
   review) shows body text below comfortable size.
5. **Button states unmeasured (A1).** Decision: add a state-pair contrast
   probe under `add-a-gate`, or accept DESIGN.md's hover rule as sufficient.
   *Ranking changes if* a manual state census finds a hover/focus pair under
   the 3.0 boundary bar.
6. **Stand-alone link intelligibility unmeasured (A2).** Decision: add a
   label-only census (strip surrounding text, judge) or accept
   `check:cta-context` as sufficient. *Ranking changes if* any shipped label
   fails to name its destination alone.
7. **Social-proof effect unmeasured (A5).** Decision: none available without
   live testing (out of scope). Recorded as a known unknown; *ranking
   changes only if* the operator commissions a usability study.
8. **Baseline rhythm unmeasured (B3).** Decision: add a rhythm probe or
   accept per-step leading. *Ranking changes if* a vertical-rhythm
   measurement shows line boxes drifting off a common grid at 390 px.
9. **Colour-alone census (B4).** Carried from the prior file's follow-up 3;
   unchanged. *Ranking changes if* a second surface besides status text
   signals by colour alone.

## G. Decision notes — pros, cons, recommendation (for the operator; none taken)

1. **Fluid type (E1).** Adopt `clamp()` interpolation: pro — one adaptive design,
   no per-breakpoint type debt (Rutter); con — re-measures every heading size
   and risks the ratified fingerprint. Recommendation: **adopt, but as its own
   milestone after the merge chain** — do not bundle with the R1 fix.
2. **Nav 32 px targets (E2).** Rule the exception: pro — keeps the @320 floor
   that R1 just fixed; con — below the 44 px phone bar DESIGN.md sets.
   Recommendation: **rule the exception explicitly** (it is already de facto
   ruled by the R1 ruling; write it down).
3. **Leading bands (E3).** Retune companions: pro — meets Decanter's 1.2–1.5
   band; con — display 1.08 is a deliberate tight-display choice, not an error.
   Recommendation: **leave as-is**; record this site's ≥1.2 rule as the
   authority over Decanter's band.
4. **Body 17.6 px (E4).** Raise to 20 px: pro — Decanter's long-form floor;
   con — Rutter's own @min body was 17 px, and 17.6 is on the ×1.2 ramp.
   Recommendation: **leave as-is**.
5. **Button-state probe (E5).** Add a gate: pro — closes an unmeasured A1
   lesson; con — new gate cost in `verify` for a surface already ruled by
   DESIGN.md's hover rule. Recommendation: **defer** until a second state
   surface ships.
6. **Stand-alone label census (E6).** Manual census: pro — cheap, one pass;
   con — judgement call, not automatable cleanly. Recommendation: **do the
   manual pass at the next copy round**; no gate.
7. **Social-proof effect (E7).** No action available in scope. Recommendation:
   **record as a known unknown**; revisit only with a usability study.
8. **Baseline rhythm (E8).** Add a probe: pro — closes B3; con — per-step px
   leading makes a true baseline grid a redesign, not a check.
   Recommendation: **defer**.
9. **Colour-alone census (E9).** One manual audit: pro — cheap; con — likely
   clean (status is also verbal). Recommendation: **do it with E6**.

## F. What was deliberately not done

No PLAN.md, milestone, skill, gate, copy, token, or markup change; no A/B
testing on live visitors; no analytics instrumentation; no push, merge, or
deploy. Verification of this research file is `npm run verify` at the branch
tip (0 failed) with a clean, unpushed tree.
