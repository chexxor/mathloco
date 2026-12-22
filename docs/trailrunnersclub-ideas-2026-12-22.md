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

- **Stats row** — `HeroSection.astro`, D704: two cells only, big numeral + stacked micro label —
  `4.9 RATED ON MEETUP` / `2019 MEETING SINCE`, both from `data/meetup-proof.json` (`fetchedAt`
  2026-12-22). Member count (288, harvested) is painted nowhere by D265. Review-count and past-event
  counts are unharvested (Rule 0).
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

### 1.1 Hairline-framed stats row
**Idea.** Frame the two existing cells with top and bottom hairlines and divide the cells with a rule,
instead of leaving the row floating on the hero. The numeral + stacked micro label already matches
Trail Runners; the framing is the missing visual half.
**Cost.** One utility on the existing wrapper; no new token, no new sentence. **Gates:** `check:render`,
`check:classes`. **Risk:** low. **Decider:** delegate (reversible).

### 1.2 Hairline under kickers
**Idea.** Trail Runners puts a short rule under every caps word. Give the `kicker` class a 24px
`rule`-coloured hairline underneath it.
**Cost.** One utility on one class; no new token. **Gates:** `check:render` (measure the added
height against fold budget), `check:classes`. **Risk:** low — but it touches every kicker on every
route, so the price is site-wide, not local. **Decider:** operator (site-wide furniture change).

### 1.3 Big-numeral date blocks
**Idea.** Promote the day numeral in `/dates` rows to a display step, stack month/weekday beneath it in
micro caps, and keep the rows hairline-separated — the Trail Runners calendar card as a visual pattern,
not a layout change (grouping was killed by MS76 F2; the rows stay date-ordered).
**Cost.** Row geometry re-measure at all four render widths; possibly a new display step or a
`data-surface` handle. **Gates:** `check:row-geometry`, `check:card-size`, `check:render`,
`check:space`. **Risk:** medium — this is the one idea that can move the fold. **Decider:** operator
after a priced specimen.

### 1.4 Image-first portrait card treatment for the Byrne leaf
**Idea.** The 376×549 Byrne leaf (already portrait, already beside "How it works") gets the Trail
Runners offer-card treatment: full-bleed of its column, caps caption + hairline underneath, no panel.
**Cost.** `PhotoSlot` composition change; no new art. **Gates:** `check:render`, `check:space`,
`check:measure-scope` (the `mt-12` PS-1 exemption). **Risk:** low-medium. **Decider:** operator.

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
| **Review count** (number of reviews behind the 4.9) | Not yet — needs a `meetup-proof-harvest.mjs` extension | **Best third cell.** Pairs with the rating, TRC-style, and is a real harvest, not arithmetic. One harvester change + `check:proof-line` update. |
| Chat threads: **31** | Yes, live (intent I77) | Already painted as a sentence in the hero; promoting it to a cell duplicates the count. Keep as text. |
| **2 formats** (social / study session) | Yes, from `rhythmClaim` | True but trivial — carries no proof. Skip. |
| Meetings held / venues used | Snapshot only (5 past rows, 2 venues) | **False as lifetime claims** — the feed lists upcoming only (D74). Painting "5 MEETINGS HELD" would be a lie by omission. Barred until an organizer-side history exists. |
| Years meeting (2019→2026 = 7) | Arithmetic on `founded` | Restates the 2019 cell. Skip. |
| Member count (288) | Harvested | Barred by D265. |

**Recommendation.** Stay at two cells until the review-count harvest lands; then three cells (rating /
reviews / founded) is the honest Trail Runners shape. A fourth cell has no honest candidate.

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
deleted centred prose, so a centred quote would be the site's one exception and needs the operator's
say-so. Hairline rules above and below; attribution in kicker caps. No dark band (D89).

## 5. Questions for the specialist

1. §1.1 hairline-framed stats row: build as a delegate decision, or hold with the rest?
2. §1.2 kicker hairline: site-wide furniture change — yes, no, or a narrower scope (mastheads only)?
3. §1.3 big-numeral date blocks: price a specimen first, or decline outright?
4. §1.4 Byrne leaf as image-first portrait card: yes/no?
5. §3 review-count harvest: extend `meetup-proof-harvest.mjs` to fetch the review count, and if so,
   what is the dated source of truth for it?
6. §4 quote: which shape, which location, and who supplies the words — and is centred layout
   permitted as the one exception to round 17's flush-left rule?

## Review log

- 2026-12-22 — Drafted from the operator's brainstorm session; no idea built. Awaiting specialist
  review and operator rulings.
