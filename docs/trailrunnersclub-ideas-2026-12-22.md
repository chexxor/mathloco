# Trail Runners Club — design ideas for specialist review

**Status: unbuilt brainstorm, 2026-12-22.** Nothing in this document ships. Each idea that survives
review needs its own ruling (a `D###` for a durable decision, an `S###` for a planning ruling) and, where it
carries a sentence, the S141 order (intent → regenerate → contract → markup). This file is the brief a
specialist reviews; it is not the decision.

## Provenance and evidence limits

The operator pointed at https://trailrunnersclub.com/ first for the stats row (shipped as D704) and then
asked for *design* ideas from it — visual ideas only, not content or structure (operator correction,
2026-12-22). The page was read via Kagi Extract on 2026-12-22. A raw `curl` fetch was blocked by the
host's WAF ("Not Acceptable!" / Mod_Security), so **no colour, font or spacing value was measured off the
live CSS**. Every visual claim below is therefore limited to what the DOM shows: full-bleed slider
images (1800×1200), portrait 600×900 offer cards, a gradient overlay asset (`gradient-in-slider.png`), a
big-numeral date block (day numeral, month, weekday stacked), hairline rules under caps words, a
full-width photo with a centred quote overlay, and a dark footer. **No hex value is asserted anywhere in
this document**, and none should be imported without measuring the live CSS first.

## Current state this brief builds on

> **CORRECTION (specialist review, 2026-12-22, §6).** The first draft described *this tree's build*,
> not what is served. The stats row **does render in this tree's build** (`grep -c data-proof-stat
> .design/rendered/index.html` → 2, after `npm run build && npm run render:snapshot`), but
> `npm run probe:live` shows the deployed staging Worker and the apex are stale Pages-era builds
> (0 VEVENTs, no `4.9`, no `2019`) — a deploy gap, which is the operator's act (D42), not a build
> defect. Every "current state" claim below is about the build; verify the served page before
> pricing anything onto it. The same probe confirms `/dates` in the build renders the zero state
> only because `data/events.json` is stale (`source.fetchedAt` 2026-11-13, all five non-cancelled
> rows past) while Meetup lists 28 upcoming events, next Wed Dec 23, 6:00 PM — the calendar
> re-harvest is the first job in the revised order (§6), ahead of every idea here.

- **Stats row** — `HeroSection.astro`, D704: two cells only, big numeral + stacked micro label —
  `4.9 RATED ON MEETUP` / `2019 MEETING SINCE`, both from `data/meetup-proof.json` (`fetchedAt`
  2026-12-22). Member count (288, harvested) is painted nowhere by D265. **Review count (59) and
  past events (130) ARE harvestable** from the Meetup group homepage's header line
  ("4.9 · 59 ratings", "130" under Past events) — verified by Kagi Extract 2026-12-22. The
  first draft's "unharvested (Rule 0)" for these two was wrong; see §3 and §6.
- **Tokens** — `src/styles/global.css` `@theme`: 4px spacing ladder, macro steps `--space-section: 96px`,
  `--space-chapter: 160px`; type ramp with `display-*` steps; `--font-body: "PT Serif"`, numerals in
  Public Sans. One dark region per screen (D89); ink does the heavy lifting, one rust accent on the
  single primary and on links (`docs/art-direction.md` §3).
- **Gates that bind any visual change** — `check:render` (geometry/contrast, width matrix
  1240/640/390/320), `check:card-size` (fold budget), `check:row-geometry`, `check:scale`,
  `check:token-usage`, `check:classes`, `check:colour-priority`, `check:copy-index` /
  `check:section-scope` / `check:copy-contract` (any sentence), `check:proof-line` /
  `check:stray-number` (any figure).

---

## 1. Visual ideas worth borrowing

### 1.1 Hairline-framed stats row — **REVISED: frame dropped**
**Original idea.** Frame the two existing cells with top and bottom hairlines and divide the cells with a
rule. **Specialist revision (round 2, §6): drop the frame entirely.** The reference does not frame its
stats row — four big numerals on a band; the numeral is the idea, and the hairline was borrowed from the
wrong part of the page. The cheap version: **numerals at the ramp's top step with a band's worth of air**
(`--space-section`), no new rule, no new wrapper. Applies only once the row renders on the served page
(see the correction above). **Gates:** `check:render` (numeral step), `check:classes`. **Risk:** low.
**Decider:** delegate (reversible).

### 1.2 Hairline under kickers
**Idea.** Trail Runners puts a short rule under every caps word. Give the `kicker` class a 24px
`rule`-coloured hairline underneath it.
**Cost.** One utility on one class; no new token. **Gates:** `check:render` (measure the added
height against fold budget), `check:classes`. **Risk:** low — but it touches every kicker on every
route, so the price is site-wide, not local. **Decider:** operator (site-wide furniture change).

### 1.3 Big-numeral date blocks — **CONFIRMED, constraints fixed**
**Idea.** Promote the day numeral in `/dates` rows to a display step, stack month/weekday beneath it in
micro caps, and keep the rows hairline-separated — the Trail Runners calendar card as a visual pattern,
not a layout change (grouping was killed by MS76 F2; the rows stay date-ordered). **Constraints
(specialist, both rounds):** day numeral **only**, at `display-4` (62.9px, the ramp's ceiling —
`--text-display-5`/`-6` were deleted for cause, `src/styles/global.css`); month and weekday in micro
caps, not display; **no new token, no new step**; hairline rows stay; re-measure 320px ("WED" under
"23" is the break). `/dates` only — there are no rows in the zero state, so this idea only pays off
once the calendar is fed. **Cost:** row geometry re-measure at all four render widths.
**Gates:** `check:row-geometry`, `check:card-size`, `check:render`, `check:space`. **Risk:** medium.
**Decider:** operator after a priced specimen.

### 1.4 Image-first portrait card treatment for the Byrne leaf — **PROMOTED**
**Idea.** The 376×549 Byrne leaf (already portrait, already beside "How it works") gets the Trail
Runners offer-card treatment: full-bleed of its column, caps caption + hairline underneath, no panel,
no fill, no shadow. The caption names the subject, not the technique. Same move as §1.5, applied to the
asset already owned — no new art, no new sentence, no new idea. **Cost:** `PhotoSlot` composition
change. **Gates:** `check:render`, `check:space`, `check:measure-scope` (the `mt-12` PS-1 exemption).
**Risk:** low. **Decider:** operator (specialist: yes, unconditionally).

### 1.5 Three portrait photographs, one per claim — **NEW, TOP OF LIST**
**Idea (specialist, both rounds).** The reference's top third is not three caps headings: it is three
600×900 portrait photographs, each ~60% of its block, with the words as caption. That is the
borrowable device the first draft missed, and the largest gap between this site and the genre. Three
images, one per thing the club says about itself — e.g. a table, a book, the venue's sign. **Owner:
not a design-system ticket** — someone takes a deliberate camera to the January social. Until then,
§1.4 is the stopgap (the engraving, full-column).

### 1.6 Video — **DECLINED FOR NOW**
**Idea (specialist).** The reference's "JUST A LITTLE VIDEO" is a YouTube embed behind a play icon.
Declined: third-party embed privacy/performance cost, and the site has nothing to show yet. Revisit
only if a member films ~30 seconds at a meeting (a six-second clip of people working through a problem
answers "what is this like?" better than any sentence). Order below the photographs, not above.

## 2. Visual ideas considered and declined

| Idea | Why declined |
|---|---|
| Slider hero with gradient scrim | The hero plate is a light archival engraving; a scrim dulls it, and rotation breaks the fold budget. The plate is the better version of the same idea. |
| Icon strip under the hero | The site is typographic with no icon library. Adding one for three icons is a `choose-icons` project, not a transplant. |
| Pill-outline buttons | `rounded-control` + inset-ring secondaries already exist; theirs is a different accent, not a better grammar. |
| Gradient divider asset | Macro spacing is air (`--space-section` etc.). A gradient rule is a new token the scale gate refuses without a ruling. |
| White-on-photo quote overlay | The footer already owns the site's one dark region (D89). A photo-backed quote band is a second dark mass. See §4 for the paper-ground alternative. |

## 3. Stats-row candidates

Proof status was re-measured 2026-12-22 against `data/events.json` (5 non-cancelled rows, 2 distinct
venues: Angel Food Bakery, Kowalski's Market) and `data/meetup-proof.json`.

| Candidate | Provable? | Verdict |
|---|---|---|
| **Review count** (59, "4.9 · 59 ratings" on the Meetup group homepage) | Yes — extend `meetup-proof-harvest.mjs` to read the header line; fetched and dated like the rating | **Third cell.** Pairs with the rating, TRC-style, and is a real harvest, not arithmetic. One harvester change + `check:proof-line` update. |
| Chat threads: **31** | Yes, live (intent I77) | Already painted as a sentence in the hero; promoting it to a cell duplicates the count. Keep as text. |
| **2 formats** (social / study session) | Yes, from `rhythmClaim` | True but trivial — carries no proof. Skip. |
| **Meetings held: 130** ("Past events: 130" on the Meetup group homepage) | Yes — same header-line harvest as the review count | **Fourth cell, or third.** The honest version of what the first draft rejected: not "5 meetings held" off a 5-row feed, but the platform's own past-events count. Specialist's proposed shape: **4.9 rating · 59 ratings · 130 meetings held**, with 2019 dropped to fourth or out ("Meeting since 2019" is context, not proof). |
| Years meeting (2019→2026 = 7) | Arithmetic on `founded` | Restates the 2019 cell. Skip. |
| Member count (288) | Harvested | Barred by D265. **Reopened once by the specialist**: for a proof row, "288 members" is the strongest single figure; if D265 exists to stop the club *bidding* with membership, a proof row is the one context worth an exception. Operator's call only — if D265 exists for a reason the specialist does not know, leave it. |

**Recommendation (revised).** Stay at two cells until the harvest lands; then rating / reviews /
meetings-held (130) is the honest Trail Runners shape, with 2019 dropped or demoted to fourth.
Do not invent a fourth cell beyond that — nothing honest remains.

## 4. Quote break — shapes, locations, treatment

**Constraint: no invented quotes.** Rule 0 bars fabricating a voice, and the site's proof line is
"fetched and dated". These are *slots with candidate shapes* for the operator or a named member to
fill; the delegate can build the treatment, not the words.

### Quote shapes

- **First-timer shape** — what the first ten minutes feel like, in a newcomer's voice. Answers
  "is this for me?" where the page's own sentences cannot.
- **Leader shape** — Alex Berg (named in `src/content.json`'s `leadership` slot, operator's word,
  D558) on what the club is for. The only named person the site already vouches for.
- **Euclid / Byrne epigraph** — a genuine quotation with a real attribution, placed where math itself
  is the subject. Safest quote on the site; no fabrication risk.
- **Past-meeting shape** — a member recalling a specific meeting, on `/past`. Highest trust, highest
  sourcing burden.

### Locations, ranked

1. **`/join`, closing "How it works"** — the decision point. Best fit; lowest competition with
   existing copy.
2. **`/past`, under the intro** — gives the date-row page a human voice. Second best.
3. **`/`, below the stats row** — full-width break before the audience sentence. Risk: hero fold
   budget (`check:card-size`); only if the stats row stays at two cells.
4. **`/dates`, under the rows** — competes with the change note and the new "See past dates" link
   (D705). Weakest.

### Visual treatment (paper ground)

Display-3 in PT Serif italic (the body face, already loaded), ink-2, **left-aligned** — round 17
deleted centred prose, and a single exception is how a rule becomes a coin flip. Hairline rules
above and below; attribution in kicker caps with a **name, a relation and a date** ("Sam, member since
2024, at the December social"). No dark band (D89), and **no oversized quotation-mark glyph** —
the italics and the attribution already say it is a quote. Shape preference (specialist): the
first-timer shape, worth waiting for; the Euclid epigraph needs no permission but risks being the
least surprising sentence in a maths club. **If no real person has said the words, build nothing** —
an empty slot will be filled by whoever writes the next release note.

## 5. Questions for the specialist — answered in §6; open operator questions remain

1. §1.1 hairline-framed stats row: build as a delegate decision, or hold with the rest?
2. §1.2 kicker hairline: site-wide furniture change — yes, no, or a narrower scope (mastheads only)?
3. §1.3 big-numeral date blocks: price a specimen first, or decline outright?
4. §1.4 Byrne leaf as image-first portrait card: yes/no?
5. §3 review-count harvest: extend `meetup-proof-harvest.mjs` to fetch the review count, and if so,
   what is the dated source of truth for it?
6. §4 quote: which shape, which location, and who supplies the words — and is centred layout
   permitted as the one exception to round 17's flush-left rule?

**Still open, operator only:** (a) D265 exception for "288 members" in the proof row (§3);
(b) drop 2019 to fourth/out in favour of 130 meetings held (§3); (c) §1.5 owner — who photographs the
January social; (d) quote words and supplier (§4); (e) the calendar re-harvest and the push that
deploys this tree (§6, order 1).

## 6. Review disposition — two specialist rounds, 2026-12-22

Both reviews were digested into this document on 2026-12-22. Rulings below are the specialist's;
none is an operator ruling until the operator adopts it. Items marked **verified** were re-checked
against the tree or the live source, not taken on the reviewer's word.

### Corrections the reviews forced

- **Q5 was wrong in the brief.** "Review count is unharvested" — **verified false**: the Meetup group
  homepage reads "4.9 · 59 ratings" (52 five-star + 7 four-star), "130" under Past events, "288"
  members, "28" upcoming, next Wed Dec 23, 6:00 PM at Kowalski's Markets (Kagi Extract, 2026-12-22).
  §3 now treats 59 and 130 as harvestable from the header line, fetched and dated.
- **The brief described the repo, not the served page.** **Verified**: the stats row renders in this
  tree's build (2 `data-proof-stat` in `.design/rendered/index.html`); `npm run probe:live` shows
  staging and apex serving stale Pages-era builds (0 VEVENTs, no stats row). The calendar is the same
  class of failure one level down: the build's snapshot is stale (fetched 2026-11-13) while Meetup
  lists 28 upcoming. See the correction at the top.
- **The reference's numbers disagree between readings** (11 mi · 52 runs/yr in the operator's
  screenshot description vs 1 mi · 7 runs/yr in the reviewer's fetch — neither is an OCR slip).
  Unresolvable from here; the lesson is the one D704 already encodes: copy the shape, never the
  numbers. The brief asserts no Trail Runners figure anywhere.
- **The reference's top third is photographs, not caps headings.** §1.5 added and promoted above the
  furniture; §2 gains the register point (borrow the content shape — three objections answered — not
  the all-caps).

### Rulings, round 1 → round 2 (round 2 supersedes where it differs)

| Q | Idea | Round 1 | Round 2 |
|---|---|---|---|
| 1 | §1.1 stats-row frame | Yes to top/bottom hairlines, no divider | **Drop the frame entirely** — numerals at the ramp's top step + band air |
| 2 | §1.2 kicker hairline | No | No — unchanged; a rule above a section heading only, if anywhere |
| 3 | §1.3 big-numeral dates | Yes, price a specimen | **Yes, confirmed** — day numeral only, `display-4` ceiling, no new step |
| 4 | §1.4 Byrne leaf full-column | Yes | **Yes, promoted** |
| 5 | Review-count harvest | Yes, 59 | Yes — unchanged; third cell rating / reviews / meetings held (130) |
| 6 | Quote break | Yes, `/join`, never centred | Yes — paper-ground treatment confirmed; `/join` first, `/past` second |

### Revised order

1. **Calendar + deploy** — re-harvest `data/events.json` (Meetup: 28 upcoming, next Dec 23 6 PM) and
   push this tree so the served page matches the build. (Operator's grant for the push; the
   re-harvest was deferred separately by the operator on 2026-12-22.)
2. **Photographs** (§1.5) — three portraits at the January social; owner unassigned.
3. **§1.3** big-numeral date blocks, priced on a specimen.
4. **§1.4** Byrne leaf full-column.
5. **§1.1 (revised)** stats numerals at display size, once the row renders on the served page.
6. **Review-count harvest**, then the three-cell row (§3).
7. **Quote** — wait for a real one and a real person; `/join` first.
8. **Furniture** — kicker rule declined; frame dropped.

Items 3–5 carry no sentence and are delegate-level and reversible once their order arrives. The
stats-row cells and the quote are the operator's.

## Review log

- 2026-12-22 — Drafted from the operator's brainstorm session; no idea built.
- 2026-12-22 — Two specialist rounds digested (§6): Q5 corrected (59 ratings, 130 past events
  harvestable), build-vs-deployed blind spot recorded, §1.5/§1.6 added, §1.1 frame dropped, §1.3
  constraints fixed, revised order set. Nothing built; operator questions remain in §5.
