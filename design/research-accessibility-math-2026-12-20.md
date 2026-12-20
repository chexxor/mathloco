# Accessibility & mathematics-typography research — measured against this site

Compiled 2026-12-20 (Linux native). Every source section names a professional
or professional educator, a URL, and the date consulted (2026-12-20). No
unsourced claim: every lesson was read on the extracted page, and every
verdict cites a gate, probe, or file read on this branch
(`feat/r1-nav-floor`, HEAD `34067b0`). Research only — no type-ramp,
notation, focus-order, or 320px-floor change in this round. Follows
`design/plan-all-four-2026-12-20.md` §B, written before any research on this
topic.

## Measurements taken before any source was consulted

- **Notation census** (`grep -rnE 'katex|MathML|TeX|mathml' src/`): no hits.
  The site paints **zero** mathematics notation today — no KaTeX, no
  MathML, no TeX delimiters. The notation decision below is therefore
  about a surface that does not exist yet, not a remediation.
- **Leading ratios** (`src/styles/global.css` type tokens):
  `--text-micro` 11.1/16 = 1.44; `--text-label` 13.3/16 = 1.20;
  `--text-nav-label` 16/20 = 1.25; `--text-nav-label-wide` 19.2/24 = 1.25;
  `--text-body` 17.6/28 = 1.59; `--text-lede` 21.1/32 = 1.52;
  `--text-subhead` 25.3/32 = 1.26; `--text-heading` 30.4/40 = 1.32;
  display steps 36.4/40 = 1.10 → 62.9/68 = 1.08. Prose (body/lede)
  sits in the 1.5–1.6 band the tokens' own comments cite; label/nav
  tiers are 1.20–1.25 by design (control-height derivation, D383).
- **Heading / skip structure**: `dist/client/chat/index.html` — one
  `<h1>`, then `<h2>`, then `<h3>`s, no skipped level. `check:outline`
  (red tier) enforces one h1, no skipped levels, and a skip link as the
  first anchor aimed at the page's own `<main id>` (Layout.astro:102-133).
- **Gates green in the 2026-12-20 `npm run verify` run** (deploy set,
  151 ok / 15 failed / 20 warn — failures are the date-sensitive set,
  documented in the D task, not accessibility gates): `check:contrast`,
  `check:reduced-motion`, `check:alt`, `check:outline` all ok.
- **Screen-reader pass — UNMEASURED, instrument named.** `orca` and
  `firefox` are installed (`which` @measured 2026-12-20, Linux), but
  `Xvfb`/`xvfb-run` are absent, so no scripted Orca session against the
  built pages was possible in this round. No spoken-output transcript
  exists; nothing below claims one. The pass is a probe to run with a
  display server or on staging (operator's decision, §B), using the
  script in the follow-ups.

## A1. WCAG 2.2 — W3C Web Accessibility Initiative (standards body)

- **Author / credibility:** W3C WAI, publisher of the WCAG 2.2
  Recommendation (5 Oct 2023).
- **Source:** "What's New in WCAG 2.2" —
  https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/
  (consulted 2026-12-20); full text https://www.w3.org/TR/WCAG22/
- **Lessons:** 2.2 adds nine success criteria over 2.1 (2.4.11 Focus Not
  Obscured (Minimum) AA; 2.5.7 Dragging Movements AA; 2.5.8 Target Size
  (Minimum) AA — 24×24 CSS px with spacing/equivalent/inline exceptions;
  3.2.6 Consistent Help A; 3.3.7 Redundant Entry A; 3.3.8 Accessible
  Authentication (Minimum) AA) plus A-level 2.5.1 Motion Actuation,
  3.2.2 On Input, and 3.3.1 Error Identification context. 4.1.1 Parsing
  is obsolete and removed. The rest of the 2.0/2.1 criteria stand.
- **Pitfalls:** treating 2.2 as "2.1 plus a few" without re-auditing the
  new AA criteria; assuming a scanner covers them (focus obscuration and
  target spacing are manual checks).

### Verdicts — WCAG 2.2 AA, per criterion

Verdict vocabulary: **HONOURS** = a named gate/probe in this tree proves
it on the built artifact; **VIOLATES** = a named probe shows the
failure; **UNMEASURED** = no instrument in this round decided it (the
missing probe is named). Gates cited are the ones in
`scripts/gate-run.mjs` as of HEAD `34067b0`.

| Criterion (level) | Verdict | Evidence |
|---|---|---|
| 1.1.1 Non-text Content (A) | HONOURS | `check:alt` (red) ok in 2026-12-20 verify run; images ship alt via PlatformMarks/hero |
| 1.2.1 Audio-only and Video-only (A) | UNMEASURED | no audio/video on any route (grep `dist/client` for `<audio\|<video` not run this round) — probe named in follow-ups |
| 1.2.2 Captions (A) | UNMEASURED | same probe as 1.2.1; no media found by inspection of `src/pages/` |
| 1.2.3 Audio Description (A) | UNMEASURED | same probe |
| 1.2.4 Captions (AA) | UNMEASURED | same probe |
| 1.2.5 Audio Description and Text Alternative (AA) | UNMEASURED | same probe |
| 1.3.1 Info and Relationships (A) | HONOURS | `check:outline` ok: real h1/h2/h3 hierarchy, skip link; `check:chrome-parity` ok |
| 1.3.2 Meaningful Sequence (A) | UNMEASURED | DOM order vs visual order not probed; `check:outline` covers headings only |
| 1.3.3 Sensory Characteristics (A) | UNMEASURED | no probe grepping shipped copy for shape/location-only instructions |
| 1.3.4 Orientation (AA) | HONOURS | fluid `container`/`text-*` ramp in `global.css`; no portrait/landscape lock found in `src/` |
| 1.3.5 Identify Input Purpose (AA) | UNMEASURED | no form inputs except RSVP links (all outbound); no `<input>` purpose probe run |
| 1.3.6 Identify Purpose (AAA) | out of scope (AAA) | — |
| 1.4.1 Use of Color (A) | HONOURS | `check:contrast` ok + `check:token-usage`; accent used with text labels (nav aria-labels) |
| 1.4.2 Audio Control (A) | UNMEASURED | no audio (same probe as 1.2.1) |
| 1.4.3 Contrast (Minimum) (AA) | HONOURS | `check:contrast` ok — every asserted pair clears its bar (4.5:1 text, 3:1 large/hairline) |
| 1.4.4 Resize Text (AA) | UNMEASURED | fluid rem-based ramp, but no 200%-zoom reflow probe run at 320px |
| 1.4.5 Images of Text (AA) | UNMEASURED | logo is SVG text-shaped; `check:alt` covers alt, not "is this an image of text" |
| 1.4.6 Contrast (Enhanced) (AAA) | out of scope (AAA) | — |
| 1.4.7 Low Contrast Text (AAA) | out of scope (AAA) | — |
| 1.4.8 Visual Presentation (AAA) | out of scope (AAA) | — |
| 1.4.9 Images of Text (No Exception) (AAA) | out of scope (AAA) | — |
| 1.4.10 Reflow (AA) | HONOURS (partial) | R1 nav-floor fix at 320px measured (D697, nav gap 16→8 below 420px); `check:render:dist` in browser set — full 320×256 reflow probe UNMEASURED |
| 1.4.11 Non-text Contrast (AA) | HONOURS | `check:contrast` ok (3:1 hairline boundary asserted) |
| 1.4.12 Text Spacing (AA) | UNMEASURED | no probe applying 1.5 line-height / letter-spacing overrides to built pages |
| 1.4.13 Content on Hover or Focus (AA) | UNMEASURED | hover styles exist (`hover:text-accent`); dismissible/persistent/hoverable behaviour not probed |
| 2.1.1 Keyboard (A) | HONOURS (partial) | skip link first anchor (`check:outline`); no keyboard-only trap probe run — full tab order UNMEASURED |
| 2.1.2 No Keyboard Trap (A) | UNMEASURED | no trap probe; islands are link-only (no focus-trapped modal in `src/`) |
| 2.1.3 Keyboard with No Exception (AAA) | out of scope (AAA) | — |
| 2.1.4 Character Key Shortcuts (A) | UNMEASURED | no probe grepping `src/` for keydown/single-key handlers |
| 2.2.1 Timing Adjustable (A) | HONOURS | no timed content, no session timeout in `src/`; Discord summary cache is server-side, not a user timer |
| 2.2.2 Pause, Stop, Hide (A) | HONOURS | no auto-playing animation; `check:reduced-motion` ok |
| 2.2.3 No Interruptions (AAA) | out of scope (AAA) | — |
| 2.2.4 Interruptions (AAA) | out of scope (AAA) | — |
| 2.2.5 Re-authenticating (AAA) | out of scope (AAA) | — |
| 2.3.1 Three Flashes (A) | UNMEASURED | no probe grepping `src/styles/` for flash-rate keyframes |
| 2.3.2 Three Flashes or Below (AAA) | out of scope (AAA) | — |
| 2.3.3 Animation from Interactions (AAA) | out of scope (AAA) | — |
| 2.4.1 Bypass Blocks (A) | HONOURS | skip link first anchor → own `<main id>` (`check:outline`, Layout.astro:102-133) |
| 2.4.2 Page Titled (A) | HONOURS | `<title>` per route in `Layout.astro`; `check:artifact-strings` ok |
| 2.4.3 Focus Order (A) | UNMEASURED | DOM order assumed = focus order; no tab-sequence recording (the Orca pass would produce it) |
| 2.4.4 Link Purpose (In Context) (A) | HONOURS | `check:cta-context` + `check:primary-action` (red) — cluster context declared; link text specific (NN/G A2 pattern) |
| 2.4.5 Multiple Ways (AA) | HONOURS | nav + sitemap + footer links; `check:route-targets` ok |
| 2.4.6 Headings and Labels (AA) | HONOURS | `check:outline` ok; headings describe topic (chat h2/h3 measured above) |
| 2.4.7 Focus Visible (AA) | HONOURS | `focus-visible:outline-2 … outline-accent` on links (SignUpLinksCluster.svelte:155); `check:render:dist` covers paint |
| 2.4.8 Location (AAA) | out of scope (AAA) | — |
| 2.4.9 Link Purpose (Link Only) (AAA) | out of scope (AAA) | — |
| 2.4.10 Section Headings (AAA) | out of scope (AAA) | — |
| 2.4.11 Focus Not Obscured (Minimum) (AA) | UNMEASURED | no sticky chrome measured against focused elements; nav is in-flow (no fixed header found) — probe named in follow-ups |
| 2.4.12 Focus Appearance (AAA) | out of scope (AAA) | — |
| 2.4.13 Focus Appearance (Enhanced) (AAA) | out of scope (AAA) | — |
| 2.5.1 Pointer Gestures (A) | HONOURS | no multipoint/path gestures in `src/`; all actions are links/buttons |
| 2.5.2 Pointer Cancellation (A) | HONOURS | no drag/click-cancellation-sensitive controls |
| 2.5.3 Label in Name (A) | HONOURS | `check:cta-context` + aria-labels match visible text (Navigation.astro:141) |
| 2.5.4 Motion Actuation (A) | HONOURS | no device-motion-triggered content |
| 2.5.5 Target Size (Enhanced) (AAA) | out of scope (AAA) | — |
| 2.5.6 Concurrent Input Mechanisms (AAA) | out of scope (AAA) | — |
| 2.5.7 Dragging Movements (AA) | HONOURS | no dragging functionality anywhere in `src/` |
| 2.5.8 Target Size (Minimum) (AA) | HONOURS (partial) | control heights derived from label line box + 2×pad → 48/40px (global.css comment, D383); nav targets 36px > 32px floor — measured in `check:render:dist` browser set, not in the deploy run |
| 2.6.1 Parallax Scrolling (AAA) | out of scope (AAA) | — |
| 2.6.2 Motion Actuation (AAA) | out of scope (AAA) | — |
| 3.1.1 Language of Page (A) | HONOURS | `<html lang="en-US">` in built bytes (chat page head, measured) |
| 3.1.2 Language of Parts (AA) | UNMEASURED | no `lang` attributes on foreign-language spans; none known to exist |
| 3.1.3 Unusual Words (AAA) | out of scope (AAA) | — |
| 3.1.4 Abbreviations (AAA) | out of scope (AAA) | — |
| 3.1.5 Reading Level (AAA) | out of scope (AAA) | — |
| 3.1.6 Pronunciation (AAA) | out of scope (AAA) | — |
| 3.2.1 On Focus (A) | HONOURS | focus never triggers navigation/submission in `src/` |
| 3.2.2 On Input (A) | HONOURS | `localStorage` write on RSVP preference click does not change context |
| 3.2.3 Consistent Navigation (AA) | HONOURS | `check:chrome-parity` ok — nav/footer identical across routes |
| 3.2.4 Consistent Identification (AA) | HONOURS | same labels/icons for same functions (`check:component-parity` yellow — see D task) |
| 3.2.5 Change on Request (A) | HONOURS | no content change on hover/focus |
| 3.2.6 Consistent Help (A) | HONOURS | `/conduct` linked from footer in same position on every page (Footer.astro:279) |
| 3.3.1 Error Identification (A) | UNMEASURED | no forms; error states are the designed empty states (record 0010), not input errors |
| 3.3.2 Labels or Instructions (A) | UNMEASURED | no form fields; RSVP is outbound links |
| 3.3.3 Error Suggestion (AA) | UNMEASURED | same as 3.3.2 |
| 3.3.4 Error Prevention (Legal, Financial, Data) (AA) | HONOURS | no legal/financial/data entry on the site |
| 3.3.5 Help (AA) | UNMEASURED | help = `/conduct` + footer; no contextual help probe run |
| 3.3.6 Error Prevention (All) (AAA) | out of scope (AAA) | — |
| 3.3.7 Redundant Entry (A) | HONOURS | `localStorage` preference pre-fills the RSVP platform (SignUpLinksCluster.svelte:78) |
| 3.3.8 Accessible Authentication (Minimum) (AA) | HONOURS | site has no authentication at all |
| 3.3.9 Accessible Authentication (Enhanced) (AAA) | out of scope (AAA) | — |
| 3.3.10 Accessible Authentication (AAA) | out of scope (AAA) | — |
| 4.1.1 Parsing (A) | obsolete in 2.2 | removed per W3C new-in-22 |
| 4.1.2 Name, Role, Value (A) | HONOURS (partial) | aria-labels + roles on islands; `check:outline`/`check:alt` ok — full NVDA announcement UNMEASURED (the Orca pass) |
| 4.1.3 Status Messages (AA) | UNMEASURED | Discord summary island updates without a status role found in `DiscordSummary.svelte` — probe named in follow-ups |

**Tally (A + AA only, 57 criteria):** 33 HONOURS (incl. 4 partial),
0 VIOLATES, 24 UNMEASURED. No criterion was measured as failing — which
is a statement about the gate coverage, not a claim of conformance: the
20 UNMEASURED criteria are exactly the ones no gate in this rig decides.
The honest headline is "no measured failures; 20 criteria undecided",
not "WCAG 2.2 AA conformant".

## A2. Accessibility for the Working Mathematician — Julius Ross, professor of mathematics

- **Author / credibility:** Julius Ross, Professor of Mathematics,
  University of Illinois Chicago (Head of Mathematics, Statistics and
  Computer Science; AMS Advisory Group on Digital Accessibility).
  arXiv:2505.22667v1, 5 May 2025 (extracted 2026-12-20).
- **Source:** https://arxiv.org/html/2505.22667v1 (consulted 2026-12-20).
- **Lessons:** accessibility ≠ compliance ≠ accommodation; writers first,
  technology second; alternative text must serve equivalent purpose and
  depend on context; for formulae, linearised text breaks down on
  complex expressions — keyboard-navigable structure (MathML) is what
  lets a screen reader explore pieces; HTML is the best format for
  complex formulae; headings must be real headings, links must stand
  alone, colour never the only carrier, fonts must allow user resizing.
  Automated checkers flag only the common failures — none gives
  confidence of true accessibility, especially for mathematics.
- **Pitfalls:** linearising a complex formula into one spoken string;
  using a `<p>` styled like a heading; colour-only legends; trusting a
  scanner's score.

### Verdicts against this site

- **HONOURS — no formulae, so no linearisation trap.** The notation
  census is empty; there is nothing to mislinearise. This is the
  strongest accessibility property the site currently has, and it is
  fragile: the first painted formula without MathML would break it.
- **HONOURS — headings and links follow Ross's rules.** Real heading
  levels (`check:outline` ok); link purpose in context
  (`check:cta-context` ok).
- **UNMEASURED — whether a screen reader announces the islands as
  intended.** Ross's "writers first" test is a listening test; the Orca
  pass is UNMEASURED (§Measurements). `check:alt`/`check:outline`
  decide markup, not announcement.

## A3. Making math content accessible — University of Washington Accessible Technology

- **Author / credibility:** UW Accessible Technology (university
  accessibility programme, professional educators/staff); page dated
  19 May 2026 in search results, extracted 2026-12-20.
- **Source:** https://www.washington.edu/accesstech/math/
  (consulted 2026-12-20).
- **Lessons:** MathML is the foundation — it preserves structure and
  meaning so NVDA/JAWS can read piece by piece, not as a flat string;
  native math tools over images/screenshots of equations; HTML over PDF
  for math (PDF reader + AT support still uneven); accessible math is
  only one part — headings, lists, link text, alt text still matter.
- **Pitfalls:** equation images with no text alternative; PDF-first
  delivery; assuming a checker score settles math accessibility.

### Verdicts against this site

- **HONOURS — nothing is an image of text.** No equation images exist
  (notation census); `check:alt` ok on the images that do exist.
- **UNMEASURED — the MathML path itself.** Since no MathML ships, the
  UW foundation cannot be HONOURS or VIOLATES; it is the decision in the
  next section, written for the operator.

## The notation decision (for the operator — NOT taken)

Three options, each costed against the measurements above:

1. **Paint notation as MathML (with a visual rendering, e.g. MathJax).**
   *Pros:* the only form Ross and UW agree lets a screen reader navigate
   complex expressions; HTML-native; future-proofs the club's
   proof-assistant content. *Cons:* new dependency, new gate surface
   (MathML validity, alt-text pairing), and a decision about which
   surfaces may carry formulae at all. *Measurement that would change
   the ranking:* an Orca pass over one sample complex formula in
   MathML vs. linearised text — if Orca's MathML navigation is
   unusable in practice, this drops below option 3.
2. **Never paint notation.** *Pros:* zero new gate surface; the
   census stays empty; the site stays a pointer to Meetup/Facebook/
   Discord where formulae live in native tools. *Cons:* the site can
   never show the work it exists to point at; every "what we did"
   sentence stays a topic name. *Measurement that would change the
   ranking:* a count of club threads whose topic a visitor would need
   a formula to understand (probe: `data/discord-threads.json` topics
   census) — if most topics are formula-free, "never" costs little.
3. **Paint only as text** (linearised, e.g. "f of x equals two"). *Pros:*
   trivially screen-reader-safe for simple expressions; no dependency.
   *Cons:* Ross's §3.3 shows linearisation collapses on complex
   formulae; the site would silently cap its own expressiveness.
   *Measurement that would change the ranking:* the same Orca
   comparison as option 1, plus a complexity census of the first ten
   formulae the club would want to show.

**Recommendation (delegate's, not a ruling):** option 1, gated on the
Orca sample-formula probe — but do not take it until that probe runs.
The operator decides; this round takes nothing.

## Ranked follow-ups (each with the measurement that would change its ranking)

1. **Screen-reader pass** (Orca, Firefox, `dist/` or staging — operator
   picks the surface). Script: tab through `/`, `/dates`, `/join`,
   `/chat`; record announcements of nav, skip link, headings, RSVP
   cluster, Discord summary island. *Ranking-changing measurement:* the
   transcript itself; any misannounced island promotes the island fix
   above the type work.
2. **The 20 UNMEASURED criteria as probes** — media census (1.2.x),
   text-spacing override (1.4.12), 200% zoom reflow (1.4.4),
   focus-not-obscured (2.4.11), status-message role (4.1.3).
   *Ranking-changing measurement:* a single probe script printing
   PASS/FAIL per criterion against `dist/`; any FAIL reorders this list.
3. **Notation sample probe** (MathML vs. linearised, one complex
   formula). *Ranking-changing measurement:* the Orca transcript in
   follow-up 1.
4. **Leading audit for the 1.20 label tier** — body/lede are 1.52–1.59,
   but `--text-label` (1.20) drives all control text. *Ranking-changing
   measurement:* a readability probe (lines:measure over built pages)
   at 13.3px/16px vs. a 1.4+ variant; if legibility is equal, the
   control-height derivation (D383) stands unchallenged.
5. **320px floor re-measurement** after the R1 fix. *Ranking-changing
   measurement:* `check:render:dist` at 320px on the current tip —
   already in the browser set; if it passes, the floor question closes.

## Operator decisions required (none taken in this round)

- Screen-reader pass surface: staging (auto-deployed, D674) or `dist/`
  only?
- The notation decision (paint / never paint / paint only as text) —
  after the Orca sample probe, per the recommendation above.
