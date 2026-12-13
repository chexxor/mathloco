# Component-composition score — 2026-12-13

**What this is.** A rubric-scored evaluation of how well the site's components compose the whole design —
the six shipped routes (`/`, `/dates`, `/join`, `/chat`, `/past`, `/404`) and all 22 components in
`src/components/`, scored against a rubric drafted from web research and approved by the operator before any
score existed. **Evaluation only: no fix in this document was applied, no tool installed, no gate changed.**
Findings are ranked and queued in §9 for a later round.

Scored at `6d52ba3` (staging, clean tree), 2026-12-13, Linux native. Every score carries a pasted citation —
a `file:line`, a gate's own output (full text in §10, run this session), or a measurement with date and probe —
per the repo rule that a number written before it was measured is a defect.

The round-17 letter (`docs/brief-round-17-2026-12-12.md`) and the D660 record are prior rulings; this
evaluation scores the page as it ships now and reopens neither.

---

## 1. Research synthesis — the value of components, with dated sources

Compiled 2026-12-12; every claim carries its source (register at the end of this section).

### 1.1 What components buy

- **Consistency as a system property, not a per-page effort.** A design system is "a collection of reusable
  components, design tokens, guidelines, and code that product teams use to build consistent, on-brand
  interfaces at scale", and the strongest ones "act as a single source of truth — bridging the gap between
  design intent and production code so every screen ships with the same quality, accessibility, and brand
  coherence" (UXPin, retrieved 2026-12-12) [S5].
- **Measured practitioner benefit is re-use and consistency.** In a five-participant study of design-systems
  practice, participants named consistency/coherence and reusability as the biggest benefits (Perera et al.,
  arXiv:2205.10713, 2022) [S6].
- **One change propagates.** Nesting a primitive inside every composite means "if that shape were to change,
  it can be updated by changing that single atomic component" (Figma, retrieved 2026-12-12) [S7].
- **Simple components make testing and consistency easier.** "Burdening a single pattern with too much
  complexity makes software unwieldy… creating simple UI molecules makes testing easier, encourages
  reusability, and promotes consistency" (Frost, *Atomic Design* ch. 2) [S1].
- **The part and the whole must be traversed together.** Components "do not live in a vacuum"; judging a
  component happens "in the context of the final UI", not in isolation [S1]. A page built only from admired
  parts is not evidence the composition works.
- **Content structure is part of the design.** Templates "focus on the page's underlying content structure
  rather than the page's final content"; real content breaks patterns placeholders never break [S1].

### 1.2 Guidance — designing components well

- **Hierarchy is a mental model, not a pipeline** — atoms/molecules/organisms/templates/pages, "not a linear
  process"; "atomic design is not rigid dogma" [S1].
- **Know the component's job category before designing its API** — presentation, container, layout, behavior
  (Odell, *Designing Component APIs*, 2026) [S3].
- **Props first; escalate only when props get awkward.** Past ~7–8 props a component "can get difficult to
  use… worth checking whether the component is doing too much, or whether a different pattern such as slots
  would work better" [S3].
- **Slots for fixed structure with varying content** — but "slots blur component boundaries": a component
  with many slots may be a layout in disguise (Curtis, 2025) [S4].
- **Make simple uses easy:** "The simplest usage should require the fewest props. Each additional prop should
  add a capability without making the simple uses any harder" [S3].
- **Type the interface** — prop types "work as documentation that IDEs can use" [S3].

### 1.3 Pitfalls

- **The universal component / over-abstraction.** "The primary pitfall is over-abstraction, or
  over-engineering a component to handle every possible use case" — a chase that "has broken teams at
  startups and Meta alike" [S8]; the "UniversalComponent… over engineered abstraction that makes everyone's
  life harder in the name of 'flexibility'" [S9].
- **Prop soup.** "A shared component begins with a few clear options, then slowly turns into a bag of
  switches, exceptions, and one-off settings… You see it when someone opens a component and spends more time
  reading its API than using it." It grows "one request at a time" until "flags that fight each other"
  (Sotnikov) [S2]; prop chains are the same class of failure (Liggi, 2022) [S10].
- **Business rules leaking into the shared layer.** "if a prop exists for one screen only, it probably does
  not belong in the shared component"; a component "that needs to know too much about plans, roles, or page
  logic… has crossed the line" [S2].
- **Signals the API is failing:** too many props and growing; frequent variant requests; boilerplate repeated
  at every usage site; "lots of thin wrapper components" [S3].
- **Cleanup is not done when the new API ships — it is done when the old props are gone** [S2].

### 1.4 Effective use

- **The prop audit:** list every prop, sort into visual / interaction / business / vague / conflicting; move
  business props out; remove combinations that can fight [S2]. §5 of this report is exactly that audit, run
  on this repo.
- **Slow cleanup, not rewrite;** "people copy examples more often than they read rules" [S2].
- **Names carry intent:** rename until "another developer can guess the result without opening the component
  file" [S2].
- **Start from the simplest API that fits known use cases** — "it's much easier to add to an API later than
  to take something away" [S3].
- **Test at the page stage:** real content in templates is where the design system is proven; variations
  (one item vs ten) "directly influence how the underlying molecules, organisms, and templates are
  constructed" [S1]. This is why the rubric's axis F scores route *variations*, not just happy paths.

### 1.5 Tooling that makes good design easy

- **Design tokens as data:** "Design tokens are design decisions as data and serve as a single source of
  truth" (Fowler, 2024) [S11]; the 2026 pipeline consensus names W3C-spec `.tokens.json` as the canonical
  format [S12].
- **Component inventory as the completeness proof:** "Discovery is not optional and comes first… carries the
  *complete* component inventory, because that is where completeness is proven" [S13]; inventory stays in sync
  with code (Storybook, 2026) [S14].
- **AI-era DesignOps:** MCP-served design systems and agents are "the practices that survived the AI shift"
  [S12]; generative tools produce *unconstrained* variants, so on a repo with a ratified token set and
  composition gates their value is downstream of those constraints [S15].
- **The research applied to a repo like this one:** the tools that pay off are the ones that (a) make the
  token set the single source [S11], (b) keep a complete, reviewed inventory so reuse is discoverable rather
  than accidental [S13][S14], (c) enforce boundaries at review time [S2], and (d) measure composition at the
  page level, where the system is proven [S1]. §8 prices each for this repo.

### Source register (retrieved 2026-12-12)

| # | Source | Type |
|---|---|---|
| S1 | Brad Frost, *Atomic Design* ch. 2 — atomicdesign.bradfrost.com/chapter-2/ | full text |
| S2 | Oleg Sotnikov, *Design system boundaries that stop prop soup early* — oleg.is/blog/design-system-prop-soup | full text |
| S3 | Den Odell, *Designing Component APIs* — frontendpatterns.dev/guides/designing-component-apis (2026-01-28) | full text |
| S4 | Nathan Curtis, *Slots in Design Systems* — nathanacurtis.substack.com (2025-11-14) | snippet |
| S5 | UXPin, *Design System: 13 Real-World Examples* | snippet |
| S6 | Perera et al., *Understanding and Supporting the Design Systems Practice*, arXiv:2205.10713 (2022-05-22) | snippet |
| S7 | Figma, *Components, styles, and shared library best practices* | snippet |
| S8 | Sumit M., *The chase for a 'universal component' has broken teams…* (2025-10-01) | snippet |
| S9 | Adithi Thoradeniya, *Reusable Component Design* (2026-02-16) | snippet |
| S10 | Jason Liggi, *Five Pitfalls of React Component Design*, Geckoboard (2022-09-14) | snippet |
| S11 | Martin Fowler, *Design Token-Based UI Architecture* (2024-12-12) | snippet |
| S12 | DesignSystems.one, *Design system tooling in 2026* + *DesignOps Tooling* | snippet |
| S13 | design-systems-playbook — github.com/kshnvagale/design-systems-playbook | snippet |
| S14 | Storybook blog, *How to document your design system* (2026-09-09) | snippet |
| S15 | Figma *AI Web Design Generator* / components.ai | snippet |

---

## 2. The rubric — and the approval that precedes it

Approval chain, recorded 2026-12-12 (the record the operator approved; scratch copy at
`.design/tmp-rubric-final.md`): the draft rubric was presented to the operator in chat → the operator
answered **"Approved."** → three refinements were recommended → the operator answered **"Approved to fold in
1-3."** No score existed before that record; scoring began only on resume.

| # | Axis | The question it asks | Research trace | Repo instruments |
|---|---|---|---|---|
| A | Reuse / single-source construction | Does ONE component draw every surface that names it, or do parallel constructions of the same concept exist? | S1, S5, S7 | MS49 EventCard rule, `check:card-parity`, `check:cta-duplicates` |
| B | Slot & provenance discipline | Does content arrive through ruled slots / content collections, or inline text? | S1, S3, S4 | `src/lib/content-slots.mjs`, copy-contract/copy-index, `check:content`, `check:provenance` |
| C | Component API health | Prop count and clarity; business rules in shared components; dead props; thin-wrapper sprawl; over-abstraction? | S2, S3, S8, S9, S10 | source reads, svelte-check |
| D | Island boundaries | Do Svelte islands own state and interaction only — never layout contracts? | S3 | the `.svelte` islands vs the shell grid contract |
| E | Layout contracts | Does every component declare its `data-lane`/`data-surface` handle, and do pages compose through the shell grid? | S1 | `check:axis`, `check:section-scope`, `check:card-size` |
| F | Page-level composition | Does each route read as ONE design — consistent origin/edges, variations handled? | S1, S6 | `check:fingerprint`, `check:render:dist` |

**Fold-in 1 (approved):** axis F tests state variations, not just the happy path — `/chat` zero-state,
`/dates` sparse grid, the hero's no-meeting state, and any other variant a route carries. A route that reads
as one design only in its happy path caps at 6/10.

**Fold-in 2 (approved):** the fix queue ranks each fix by `(routes affected × severity)` and carries the
repo's cost class (reversible / costly / one-way) so it drops into PLAN.md's decision rules unchanged.

**Fold-in 3 (approved):** axis C is countable — per component, the Astro frontmatter interface and the
Svelte `$props()` surface, each count read against the research's 7–8 prop threshold [S3], plus a duplication
census (repeated markup, repeated label strings). Counts and census results are pasted as evidence.

**Scoring scheme (approved):** per axis per route 0–10 (9–10 exemplar evidence-verified · 7–8 sound with
minor flags · 5–6 functional with a named defect · 3–4 structural problem · 0–2 absent or broken); per
component `clean` / `flagged` (finding named) / `defect` with file:line evidence; overall = per-route mean of
its six axis scores plus the component tally. No weighted secret sauce.

---

## 3. Composition map (measured 2026-12-13; corrects the pre-approval worksheet)

The pre-approval worksheet recorded that the layout imports four components. Measurement corrects it:
`src/layouts/Layout.astro:47` is the layout's ONLY component import — `Navigation`, rendered at
`Layout.astro:122` inside the shell grid (`Layout.astro:116`: "the shell is the one grid that owns the page
box"). The EventCard/PlatformMarks/SignUpLinks lines at `Layout.astro:79-86` are comment prose, not imports.
Every route therefore carries exactly one shared component, Navigation; everything else is page-composed.

| route | page-level imports | reached transitively |
|---|---|---|
| `/` | HeroSection, Schedule (`variant="compact" limit={1}`, `index.astro:45`), HorizonBand, WhyJoinUs, Footer | CalendarAnswer, EventCard, PhotoSlot, EventLeaf |
| `/dates` | Schedule (full, `dates.astro:47`), Footer | EventRow, EventCardTitle, EventLeaf, PlatformMarks, CalendarAnswer, SignUpLinks → SignUpLinksCluster, PhotoSlot |
| `/join` | Meeting, Footer | EventLeaf |
| `/chat` | CallToAction, Meeting, ThreadArchive, Footer | ThreadFigure, EventLeaf, DiscordSummary (island) |
| `/past` | CalendarAnswer (`past.astro:171`), Footer | — |
| `/404` | CallToAction, Footer | — |

Two corrections that moved scores, both measured this session:
1. **SignUpLinksCluster reaches `/dates` only.** Schedule's compact variant "no longer draws a card, a leaf or
   a cluster (D306)" (`Schedule.astro:101`); the `<SignUpLinks item={items[0]} />` at `Schedule.astro:592`
   sits in the full-variant branch.
2. **Both "Join the club" painted literals land on `/`** — the painted CTA-label literals are
   `HeroSection.astro:216` and `Schedule.astro:830` only (the string also appears in `join.astro:70`'s
   document title and in comments, which are not CTA paints). — `HeroSection.astro:216` (hero primary label) and
   `Schedule.astro:830` (compact join band, `data-cta="join-page"`, a secondary control). The `/dates` full
   variant prints no such literal.

---

## 4. Route scores — 36 scores, each with its citation

Citations marked §10 point at the gate's own pasted output in this document's evidence appendix (all gates
run 2026-12-13, exit 0, at HEAD 6d52ba3). `fingerprint` citations point at the last green run's commit,
because the gate rides the browser set, not `verify` (`scripts/gate-run.mjs:769,779`).

### Axis A — reuse / single-source construction

The reuse record is strong and specific: **CalendarAnswer** is one component drawing three surfaces
(`HeroSection.astro:498` `surface="hero"`, `Schedule.astro:511` `surface="dates"`, `past.astro:171`
`surface="past"`); **EventCardTitle** is the one home of heading+label (`EventCard.astro:187`,
`EventRow.astro:185`, ruling D515 named in its own prop docs); **EventLeaf** is the one home of the date
stamp (`EventCard.astro:202`, `EventRow.astro:187`, `Meeting.astro:83`); **PlatformMarks** is the one home of
the sprite-vs-inline arithmetic (`EventCard.astro:160`, `EventRow.astro:169`, `SignUpLinks.astro:181`).
EventCard and EventRow are parallel constructions of the date-surface concept — but they share those parts
rather than duplicating markup, and `check:card-parity` holds both surfaces to the same facts (§10). The one
named defect on this axis is the duplicated CTA label literal, both paints on `/`.

| route | score | evidence |
|---|---|---|
| `/` | **8** | CalendarAnswer/EventCard/EventLeaf single-source in use (`HeroSection.astro:498`, `:449`); flag: "Join the club" painted from two literals on this one route — `HeroSection.astro:216` + `Schedule.astro:830`; `check:cta-duplicates` green confirms the two live in different ask regions (§10) |
| `/dates` | **9** | one construction per concept: EventRow+shared parts (`Schedule.astro:554`), CalendarAnswer `surface="dates"` (`Schedule.astro:511`); `check:card-parity`: "every surface that prints a date prints the same facts about it" (§10) |
| `/join` | **9** | Meeting→EventLeaf single home (`Meeting.astro:83`); no parallel construction on the route |
| `/chat` | **9** | ThreadArchive→ThreadFigure single path; CalendarAnswer/EventCard not needed and not duplicated here |
| `/past` | **9** | CalendarAnswer alone draws the surface (`past.astro:171`); the closed-off note rides the same component's `closedOff` prop |
| `/404` | **9** | CallToAction is the only content component; nothing to parallel |

### Axis B — slot & provenance discipline

The governance is uniform across routes, so the scores are uniform: content arrives through `src/content.json`
slots audited by `src/lib/content-slots.mjs` (86 lines: `openSlots`, `draftSlots`, `unsourcedSlots`), and four
gates held it on the built artifact this session (§10): `check:content` ("No placeholder, no fabricated
number, no dead path, no unsourced cadence, no uncorrectable draft claim and no new near-duplicate sentence
in the built pages"), `check:provenance` ("One register, one threshold: every provenance line goes through
provenanceStamp()"), `check:copy-contract` ("hollow sentences: 0 against a recorded bar of 0"),
`check:copy-index` ("6 routes, 43 shipped body sentences, 43 claimed, 67 intents … 0 sentences on a page that
does not own them").

| route | score | evidence |
|---|---|---|
| `/` | **9** | the four gates above, run on the built artifact 2026-12-13 (§10); hero's empty-slot behavior ruled at `HeroSection.astro:74` ("an empty slot renders no line") |
| `/dates` | **9** | same four gates (§10); the standing row's stamps key on a printed date (`Schedule.astro:592` + its ruling comment) |
| `/join` | **9** | same four gates (§10); provenance line measured 0 days old on this route (`provenance.txt`, §10) |
| `/chat` | **9** | same four gates (§10); the topic archive's own contract gate (`check:thread-topics`) keeps evidence pointers out of printed prose |
| `/past` | **9** | same four gates (§10); provenance line measured 0 days old (`provenance.txt`, §10) |
| `/404` | **9** | same four gates (§10); the route's sentences are copy-index-claimed (43/43 claimed) |

### Axis C — component API health (fold-in 3: counted, not summarized)

Full prop census in §5. Headline: 21 of 22 components `clean`; one `flagged` — **SignUpLinksCluster** at 9
props (`SignUpLinksCluster.svelte:38-47`), over the research's 7–8 threshold [S3]. Mitigations, all measured:
the props are primitives serialised into the island tag (the file says so at `:33-35`), there is exactly one
consumer chain (SignUpLinks → the cluster, `/dates` only, §3), and `check:svelte` is green — "1911 files
type-checked, 0 errors, 0 warnings" (§10). No thin-wrapper sprawl: the transitive import map has 9
component→component edges and no wrapper that only forwards. No business-rule leakage found: the business
rules (window, horizon, cancelled rows) live in `src/lib/` resolvers and the pages, not in shared components —
e.g. Schedule's `variant`/`limit` (`Schedule.astro:143-145`) are presentation knobs, and the window rule is
D238's, in the resolver.

| route | score | evidence |
|---|---|---|
| `/` | **9** | every component on the route ≤2 props (HeroSection 0, Schedule 2 `:143-145`, WhyJoinUs 0, HorizonBand 0, Footer 1 `Footer.astro:59`); §5 census |
| `/dates` | **8** | flag: the route reaches SignUpLinksCluster at 9 props (`SignUpLinksCluster.svelte:38-47`), over the [S3] threshold; single consumer, `check:svelte` green (§10) — sound with a named flag, not a defect |
| `/join` | **9** | Meeting 0 props, Footer 1; the island it carries has 1 prop (`DiscordSummary.svelte:6`) — §5 |
| `/chat` | **9** | CallToAction 0, Meeting 0, ThreadArchive 0, Footer 1 — §5 |
| `/past` | **9** | CalendarAnswer 3 props, each a ruled state (`CalendarAnswer.astro:56-63`) — §5 |
| `/404` | **9** | CallToAction 0, Footer 1 — §5 |

### Axis D — island boundaries

Two islands ship, and both hold the boundary. **DiscordSummary** owns a phase state machine and nothing else —
`phase = $state<'pending' | 'live' | 'empty' | 'failed'>` (`DiscordSummary.svelte:13`), its own fetch
(`:52`, `:70-75`), one prop (`:6`); the file's comment at `:8-9` records why it is one state, not three
booleans. **SignUpLinksCluster** keeps per-instance state and explicitly refuses module state — "each island
instance keeps its own `preferred` and syncs through a window event… no shared module state"
(`SignUpLinksCluster.svelte:22-25`). Neither island carries a `data-lane` or `data-surface` handle — the
census (§10) finds both handles only in `.astro` files, so no island holds a layout contract. The layout
contract itself lives in the shell (`Layout.astro:116-122`).

| route | score | evidence |
|---|---|---|
| `/` | **9** | no island on the route — the boundary question is vacuous and nothing crosses it; shell contract held (`check:axis` green, §10) |
| `/dates` | **9** | SignUpLinksCluster owns interaction state only, no handles (`SignUpLinksCluster.svelte:22-25`; census §10) |
| `/join` | **9** | no island on the route; shell contract held (`check:axis` green, §10) |
| `/chat` | **9** | DiscordSummary: 1 prop, phase machine owns state+fetch, zero handles (`DiscordSummary.svelte:6,13,52`; census §10) |
| `/past` | **9** | no island on the route; shell contract held (`check:axis` green, §10) |
| `/404` | **9** | no island on the route; shell contract held (`check:axis` green, §10) |

### Axis E — layout contracts

`check:axis` green: "Every route holds <= 2 distinct edges per axis" with the per-route table pasted (§10) —
one origin (the shell's left edge) and the two legal ends everywhere. `check:section-scope` green: "every
paragraph is registered to the section that paints it, every truncated list ends with a control, and every
date surface has rail before copy" (§10). `check:card-size` green: "10 measurements, 10 cards, 0 findings"
(§10). Handle census (§10): `data-lane=` ×41 and `data-surface=` ×19 across components and pages —
Schedule 10 lanes, join 12, past 7, 404 4, chat 3, Meeting 4, CallToAction 1; surfaces in HeroSection 4,
Schedule 4, Meeting 3, EventRow 2, past 4, dates 1, join 1. One honest note: `index.astro` itself carries no
handle literal — the `/` route's handles live in the components it composes (HeroSection, Schedule), which is
the composition working as designed, not a gap.

| route | score | evidence |
|---|---|---|
| `/` | **9** | `check:axis` + `check:section-scope` + `check:card-size` green (§10); handles in HeroSection/Schedule (census §10); shell grid owns the page box (`Layout.astro:116`) |
| `/dates` | **9** | same three gates green (§10); EventRow declares its stamp lane (`EventRow.astro` census, §10); `check:card-size` measured the row at 1240 (§10) |
| `/join` | **9** | 12 lane handles on the page (census §10); `check:axis`: "/join starts [32] ends [595, 1196] (8 ink-carrying blocks)" (§10) |
| `/chat` | **9** | 3 lane handles (census §10); `check:axis` green for the route (§10) |
| `/past` | **9** | 7 lane handles + 4 surfaces (census §10); `check:axis`: "/past starts [38] ends [601, 1202] (7 ink-carrying blocks)" (§10) |
| `/404` | **9** | 4 lane handles (census §10); `check:axis` green (§10) |

### Axis F — page-level composition, variations included (fold-in 1)

The composition instrument: `check:fingerprint` green at 825e1e7 (2026-12-12) — "every route holds its
ratified edges and measures >= 25 leaves everywhere; the four tracked box SVGs rewritten byte-identical" —
with 8c7c11c recording the leaf counts on the final build: **47/29/51/58 leaves, shell 378→1542 @1920**.
The per-route box SVGs are tracked at `design/render/*-1920-boxes.svg`.

The variation requirement is met by measured gates, not claims. The hero's no-meeting state is derived, not
hoped for: `HeroSection.astro:246-247` builds `{ state: heroWindow.total > 0 ? 'beyond-window' : 'no-dates' }`
and hands it to CalendarAnswer, whose three states each name themselves (`CalendarAnswer.astro:89-105`).
`check:empty-window` green: "1 date(s) ahead (2026-12-19T12:00), 1 open in the snapshot — the dated surfaces
carry them" (§10). `check:calendar-degradation` green: "6 clock state(s) over 3 surface(s), 0 finding(s) —
every calendar surface answered at every clock the rules can put it in" (§10). `/chat`'s zero-state is the
island's own `empty` phase (`DiscordSummary.svelte:13,70`), with the failed branch keeping its path out
(`:98-99`). `/past`'s state branches are registered: `check:section-scope`'s output names the
`win.total === 0` branch and the `closedOff > 0` cancelled-note branch with their measured state today (§10).
No route needed the 6/10 cap: every shipped variant has a gate that fails if it stops being painted.

| route | score | evidence |
|---|---|---|
| `/` | **9** | fingerprint green (825e1e7, 2026-12-12); hero no-meeting states derived (`HeroSection.astro:246-247`); `check:empty-window` + `check:calendar-degradation` green (§10) |
| `/dates` | **9** | fingerprint green (825e1e7); sparse-grid window rule measured by `check:calendar-degradation` (6 clocks, 0 findings, §10); row geometry by `check:card-size` (§10) |
| `/join` | **9** | fingerprint green (825e1e7); `check:axis` block table for the route (§10); box SVG tracked (`design/render/join-1920-boxes.svg`) |
| `/chat` | **9** | fingerprint green (825e1e7); island zero/failed states named (`DiscordSummary.svelte:13,98-99`); `check:axis` green (§10) |
| `/past` | **9** | fingerprint green (825e1e7); both state branches registered and measured (`section-scope.txt`, §10) |
| `/404` | **9** | fingerprint apparatus covers five shipped routes + specimen (825e1e7); CallToAction region rule green (`check:cta-duplicates`, §10) |

### Route means

| route | A | B | C | D | E | F | mean |
|---|---|---|---|---|---|---|---|
| `/` | 8 | 9 | 9 | 9 | 9 | 9 | **8.83** |
| `/dates` | 9 | 9 | 8 | 9 | 9 | 9 | **8.83** |
| `/join` | 9 | 9 | 9 | 9 | 9 | 9 | **9.00** |
| `/chat` | 9 | 9 | 9 | 9 | 9 | 9 | **9.00** |
| `/past` | 9 | 9 | 9 | 9 | 9 | 9 | **9.00** |
| `/404` | 9 | 9 | 9 | 9 | 9 | 9 | **9.00** |

Site mean: **8.94 / 10** (322/36). The two 8s are the two named flags (§7 F-1, F-2); nothing scored 7 or
below, and the rubric's anchors were applied as written — a 9 is "sound, evidence-verified" and the reserved
10 is for exemplars that survive a change the rubric did not anticipate, which this evaluation did not test.

---

## 5. Component verdicts — all 22, with the count that produced each

Prop counts are the Astro frontmatter interface (named variables with defaults) or the Svelte `$props()`
surface, read against the research's 7–8 threshold [S3]. Census compiled 2026-12-13 by source read.

| component | props | verdict | evidence |
|---|---|---|---|
| CalendarAnswer | 3 | clean | `CalendarAnswer.astro:56-63`; three ruled states, three call sites (§4 axis A) |
| CallToAction | 0 | clean | no Props in file; 1 lane handle |
| DiscordSummary (island) | 1 | clean | `DiscordSummary.svelte:6`; phase machine `:13` |
| EventArt | 3 | clean | `EventArt.astro:30-45`; cap stays in the component, not the call site |
| EventCard | 6 | clean | `EventCard.astro:82`; under threshold; `ask` is one grouped object, not four flags |
| EventCardTitle | 2 | clean | `EventCardTitle.astro:39`; D515's one home for heading+label |
| EventLeaf | 3 | clean | `EventLeaf.astro:33`; one home of the date stamp, three call sites |
| EventRow | 2 | clean | `EventRow.astro:92`; `band` is the D89 tonal mass, named in its docs |
| Footer | 1 | clean | `Footer.astro:59` |
| HeroSection | 0 | clean | no Props; composes CalendarAnswer/EventCard/PhotoSlot |
| HorizonBand | 0 | clean | no Props |
| LogoMark | 0 | clean | no Props |
| Meeting | 0 | clean | no Props; 4 lane + 3 surface handles |
| Navigation | 1 | clean | `liveClock` at its only call site (`Layout.astro:122`) |
| PhotoSlot | 7 | clean | `PhotoSlot.astro:40`; AT the threshold, not over; every prop carries a ruling (D324, D170) |
| PlatformMarks | 1 | clean | `platforms` at its three call sites (§4 axis A) |
| Schedule | 2 | clean | `Schedule.astro:143-145`; variant/limit are presentation knobs |
| SignUpLinks | 2 | clean | `SignUpLinks.astro:114`; `lead` exists precisely so a page "does not fork the component" |
| SignUpLinksCluster (island) | **9** | **flagged** | `SignUpLinksCluster.svelte:38-47`; over the [S3] threshold — finding F-1 |
| ThreadArchive | 0 | clean | no Props |
| ThreadFigure | 0 | clean | no Props |
| WhyJoinUs | 0 | clean | no Props |

**Tally: 21 clean · 1 flagged · 0 defects.** Duplication census (fold-in 3): repeated class strings are
register/token-driven ("sr-only" ×20, "kicker" ×12), not markup duplication; no repeated multi-line markup
block found across components; the one repeated label literal is F-2 (§7).

---

## 6. What the scores say in one paragraph

The composition is sound and, in places, unusually well-governed: every repeated concept has exactly one
home, the shell owns the page box, islands own state and nothing else, and the variation states that research
[S1] says break naive component systems are each held by a gate that fails when they stop being painted. The
two deductions are small and specific — a 9-prop island interface over the research threshold, and one CTA
label painted from two literals on one route — and neither is a structural problem. The honest caveat: this
rubric scores what the repo's own instruments can see plus source reads; a defect that lives only in a state
no gate plants and no probe measures would not appear here (the round-17 lesson, applied).

---

## 7. Ranked findings

Rank key per fold-in 2: `(routes affected × severity)`. Cost class per PLAN.md decision rules.

| # | finding | routes × severity | rank key | cost class |
|---|---|---|---|---|
| F-1 | **SignUpLinksCluster carries 9 props** (`SignUpLinksCluster.svelte:38-47`) — over the research's 7–8 threshold [S3]. The state props (`signupState`, `hour`, `meetupSnapshot`, `meetupAge`, `discordSnapshot`, `discordAge`) are six scalars describing one fact-set: the snapshot's freshness on this page. A grouped object (or deriving them in SignUpLinks, which already receives `item`) would bring the surface to ~4. Mitigations measured: one consumer chain, primitives-only serialisation, `check:svelte` green. | `/dates` × minor | 1 × 2 | reversible |
| F-2 | **"Join the club" painted from two literals on `/`** — `HeroSection.astro:216` and `Schedule.astro:830`. The two paints sit in different ask regions (so `check:cta-duplicates` is rightly green, §10), but the label has no single home: a rebrand or an a11y reword is a two-file edit today. One ruled slot or constant, read by both, makes it one edit. | `/` × minor | 1 × 2 | reversible |
| F-3 | **Box SVGs carry the rebuild date, so every fingerprint run dirties four tracked files** — observed 2026-12-12→13: `design/render/*-1920-boxes.svg` diff is one date stamp per file. The SVGs' job is geometry, not the calendar; the date rides inside a `<title>` string. Options: strip the date from the measured string, or accept the churn. Hygiene only — no visitor sees it. | 0 routes × cosmetic | 0 × 1 | reversible (operator's file family — `design/` is operator-owned territory per round-17) |
| F-4 | **EventCard/EventRow parallel construction — no action, monitor.** The two date-surface components share EventCardTitle/EventLeaf/PlatformMarks and `check:card-parity` holds them to the same facts (§10). If a third date-surface ever appears, the research's universal-component pitfall [S8] is the risk; today this is the governed shape, not the pitfall. | — (watch item) | — | n/a |

No finding reached 5–6 severity, which is why no route mean fell below 8.83.

---

## 8. Tooling recommendations — what would make good composition easy here

Priced against the research; **recommendations only, nothing installed** (goal boundary).

1. **A generated component inventory (recommended first).** The research names inventory as the completeness
   proof [S13][S14]; this report's §5 census is hand-compiled, and a future session will re-do it by hand
   unless a script owns it. An inventory generator living in `design/` (its name is chosen when it is built —
   this report deliberately does not spend a path on a script that does not exist yet) that reads each
   component's Props interface + `$props()` and every call site, emitting a tracked table, costs about what
   `design/copy-index.mjs` costs —
   and `check:copy-index`'s pattern (generate, then fail on drift) transfers directly. Reuse becomes
   discoverable instead of accidental, and F-1/F-2-class findings surface at generation time.
2. **A prop-soup audit as a review ritual, not a tool [S2].** The audit is §5's table plus three questions
   per prop: visual / interaction / business / vague? does it fight another? would it exist for one screen
   only? Adding it to `code-review-and-quality`'s checklist costs one paragraph and needs no script.
3. **W3C `.tokens.json` export — only if a second platform appears [S11][S12].** The repo already owns
   tokens-as-data inside Astro (`@theme` + `check:token-usage` green, §10). An export pipeline pays off when
   something outside this site consumes the tokens; today it is cost without a consumer. Park with trigger:
   "a second consumer of the palette exists".
4. **Storybook — recommend against.** 22 components, a six-route site, and a gate suite that already plays
   the "see components in context" role the research assigns to story tools (Frost ch.2's page-stage
   proof [S1]: `check:render:dist`, fingerprint's box SVGs, `review:render`). A Storybook would duplicate
   that coverage and add a dev server to maintain; the inventory (item 1) covers the discovery half at a
   fraction of the cost.
5. **AI-assisted composition — already owned, keep it constrained [S15].** The research's point is that
   generative tools are only as good as the constraints downstream; this repo's composition briefs and gate
   suite ARE those constraints. No new tool needed.

---

## 9. Fix queue — proposal for a later round (not work done in this goal)

Ranked by fold-in 2's key; each carries its cost class so it drops into PLAN.md's decision rules unchanged.

1. **F-1 group the cluster's snapshot-freshness props** — `/dates` × minor, reversible. Gate that holds the
   result: `check:svelte` + a count assertion if the inventory (item 8.1) lands.
2. **F-2 give "Join the club" one home** — `/` × minor, reversible. Gate that holds the result:
   `check:copy-index`'s sentence ownership already covers the sentence class; a census line in 8.1 would
   catch a second paint.
3. **F-3 decide the box-SVG date question** — operator's call (round-17 put `design/` in the operator's
   hands); reversible either way.
4. **8.1 inventory script** — opportunity rank, reversible; it is the instrument that keeps 1–2 from
   re-appearing.

What is deliberately NOT queued: F-4 (monitor only), and anything that would require touching `src/` in this
goal — the evaluation boundary forbids it, and the findings above are small enough that a later round can
land each in one commit.

---

## 10. Evidence appendix — gate outputs pasted (run 2026-12-13 at 6d52ba3, all exit 0)

Full outputs were captured per gate; the load-bearing lines are pasted here verbatim.

**check:card-parity** — "check:card-parity - 2 date surface(s): 1 card(s), 1 row(s) @measured 2026-12-13 by
this gate … ok - every surface that prints a date prints the same facts about it; the fields a preview leaves
out are printed above"

**check:cta-duplicates** — "check:cta-duplicates - 6 page(s), 17 declared ask region(s), 11 control-weighted
anchor(s) @measured 2026-12-13 by this gate … ok - no region paints two controls to one destination"

**check:axis** — "… /join starts [32] ends [595, 1196] (8 ink-carrying blocks) / /past starts [38] ends
[601, 1202] (7 ink-carrying blocks) … Every route holds <= 2 distinct edges per axis."

**check:section-scope** — "… state: 'the calendar answer' is not painted on /past; 'the past rows' is (the
past window holds no finished date (pages/past.astro `win.total === 0` branch)) … ok — every paragraph is
registered to the section that paints it, every truncated list ends with a control, and every date surface
has rail before copy"

**check:card-size** — "ok - 10 measurements, 10 cards, 0 findings (R1 >= 20 ch/line on every card, R1b every
card declares its copy zone, R2 h <= w above 400px, R3 … R5 the primary control starts no more than 141px
below the fold)"

**check:provenance** — "One register, one threshold: every provenance line goes through provenanceStamp() and
prints the form the rule chooses." (/join and /past lines measured 0 days old)

**check:token-usage** — "no findings: every @theme token is written in src/, reserved in
design/token-usage-allowlist.json with its ruling, read by a built sheet, or emitted for prose."

**check:content** — "No placeholder, no fabricated number, no dead path, no unsourced cadence, no
uncorrectable draft claim and no new near-duplicate sentence in the built pages."

**check:copy-contract** — "readers: first-visitor, member, subscriber, anyone - registers: club-voice,
invitation, data-voice, state-voice … hollow sentences: 0 against a recorded bar of 0 … PASS - every section
of every built page has a contract naming a reader this record defines"

**check:copy-index** — "check:copy-index - 6 routes, 43 shipped body sentences, 43 claimed, 67 intents (56
shipped / 0 drafted / 11 missing), 12 intents carried on more than one page, 0 sentences on a page that does
not own them … PASS"

**check:svelte** — "ok - 1911 files type-checked, 0 errors, 0 warnings across src/, scripts/, design/,
integrations/ and every .svelte island"

**check:empty-window** — "ok / and /dates on 2026-12-12: 1 date(s) ahead (2026-12-19T12:00), 1 open in the
snapshot — the dated surfaces carry them"

**check:calendar-degradation** — "check:calendar-degradation: 6 clock state(s) over 3 surface(s), 0
finding(s) - every calendar surface answered at every clock the rules can put it in"

**check:fingerprint** (last green run, not re-run this session — browser set, `scripts/gate-run.mjs:769`) —
commit 825e1e7, 2026-12-12: "check:fingerprint GREEN exit 0: every route holds its ratified edges and
measures >= 25 leaves everywhere; the four tracked box SVGs rewritten byte-identical." Commit 8c7c11c:
"47/29/51/58 leaves, shell 378->1542 at @1920".

**Handle census** (grep 2026-12-13): `data-lane=` — Schedule.astro 10, join.astro 12, past.astro 7,
404.astro 4, chat.astro 3, Meeting.astro 4, CallToAction.astro 1; `data-surface=` — HeroSection.astro 4,
Schedule.astro 4, Meeting.astro 3, EventRow.astro 2, past.astro 4, dates.astro 1, join.astro 1; no `.svelte`
file carries either.