# Research plan — topics 2–5 (plan only; no research executed)

Compiled 2026-12-20 (Linux native), branch `feat/r1-nav-floor`. This file is a
**plan for future research rounds, not research**. It states questions,
candidate source kinds, measurements, and exit gates. It asserts no finding:
every claim below about what a source *will* say is a question to answer, and
every figure quoted from this tree is a gate, probe, or file read at this tip.
Nothing here changes `PLAN.md`, milestones, skills, gates, copy, tokens, or
markup. Proposed scope changes are decisions for the operator, in §6.

Method inherited from `design/research-marketing-design-2026-12-20.md`: one
section per source, each naming author/role/credibility, URL, and date
consulted (2026-12-20 or later); sources are named industry professionals or
professional educators only; every lesson measured with an
HONOURS / VIOLATES / UNMEASURED verdict backed by a named gate, probe, or
file; ranked follow-ups, each with the measurement that would change its
ranking. A future round that breaks this method fails its exit gate (§2–§5)
before any implementation is proposed.

**Topic 1 is excluded, explicitly.** Event-data truth, calendar semantics, and
federation (ICS/RRULE, timezone/DST, Mobilizon/ActivityPub) were the highest-
blast-radius candidate in the 2026-12-20 triage and are **left alone for now**
on the operator's word. The handoff standard (`docs/spec/event-data-handoff.md`,
ADR-0010) and the publisher-side work already own that surface; re-opening it
from this tree would duplicate the other repository's rulings. Resume trigger:
a dated operator letter naming topic 1, or a measured handoff defect that the
existing gates cannot express.

## 2. Privacy, consent & third-party data ethics

**Grounding in this tree (read, not researched):** `/chat` publishes topics
harvested from a Discord guild with a bot token, ratified by operator signature
(`scripts/check-threads.mjs`, MS41); the hero proof line paints only Meetup
rating and founding year, gated against a committed snapshot
(`scripts/check-proof-line.mjs`); the member count is fetched and dated but
deliberately paints nowhere (D265, `check:rsvp-page` rule 8);
`docs/threat-model.md` exists and is gated by the rig set
(`check:threat-model`). No privacy statement is painted on any route.

**Decisions this could flip:**

- Whether `/chat` topics exist at all, how long a topic stays published, and
  whether topic evidence (channel/message ids) may remain in tracked history
  after ratification.
- Whether the member count stays withheld, and whether rating/founding-year
  proof is safe to paint.
- Whether a privacy statement (what is collected, from where, retention)
  belongs on the site tree, and on which route.
- Whether the bot-token harvest is itself consented by the community whose
  messages it reads, and what revocation looks like.

**Research questions:**

1. What do privacy professionals say about republishing "public" messages
   from a semi-public community (Discord guild, Meetup group) onto a
   public website, and what does consent mean when the community did not
   choose the republication?
2. What retention and minimisation rules apply to identifiers (usernames,
   message/channel ids) kept in a public git history, even when they paint
   nowhere?
3. What do data-protection educators (GDPR/CCPA) require of a site that
   collects nothing itself but republishes third-party platform data?
4. What is the accepted practice for social-proof figures harvested from a
   third-party platform — attribution, freshness, and the ethics of
   withholding one figure (headcount) while painting others?

**Source kinds to consult (named professionals/educators only):** privacy
lawyers and data-protection officers writing in their professional capacity;
accessibility/privacy educators at established institutions; platform
documentation authors for Discord/Meetup data terms; named researchers on
community-data ethics. No anonymous blog posts, no AI-generated summaries.

**Measurements / probes that would establish whether a finding holds here:**

- Byte census of `dist/` for usernames, message ids, and quoted message text
  (extends the existing `check:threads` posture to the built artifact).
- Inventory of every painted third-party figure with its snapshot, date,
  and gate (`check:proof-line`, `check:rsvp-page` rule 8).
- A retention probe: list every file in tracked history carrying harvested
  identifiers, with dates, so "how long" is measured, not asserted.
- Re-read of `docs/threat-model.md` against the research: which threats the
  document names, which the research adds.

**Future-round exit gate:** a tracked research file in the §Method shape,
with a verdict per question backed by a named gate/probe/file, and a ranked
follow-up list; no implementation (no privacy statement, no harvest change,
no gate change) without a dated operator decision naming the item.

## 3. Accessibility & typography for mathematics

**Grounding in this tree (read, not researched):** contrast bars 4.5:1 text /
3:1 large / 3.0 boundary enforced by `check:contrast`; reduced-motion tiers
gated by `check:reduced-motion`; render matrix 320/390/1240 by
`check:render:dist`; the ×1.2 type ramp in `src/styles/global.css:231-276`
with per-step px leading; no math notation is painted anywhere in `src/`
(probe to re-run at round start — do not take this on trust).

**Decisions this could flip:**

- The type ramp and leading companions (the open §E3/E4 follow-ups of the
  marketing/design research: body 1.59, display 1.08 vs. ~150% rule of
  thumb).
- Whether any mathematical notation should ever be painted, and if so in
  what form (text, MathML, image) — a site-tree and content decision.
- Focus order and skip-link structure through the event rows and the
  `/dates` series groups.
- The 320px floor: whether it is an accessibility requirement or only a
  layout one, and what that implies for the nav-target exception (§E2).

**Research questions:**

1. What do WCAG 2.2 AA and its official techniques require beyond the
   contrast/reduced-motion bars this tree already gates?
2. How do professional accessibility educators specify readable type for
   long-form prose — and does the ~150% leading rule of thumb survive
   scrutiny, or is it font-dependent?
3. How is mathematics communicated accessibly (screen-reader practice for
   MathML/LaTeX, dyslexia-friendly type choices) when a community's
   content is inherently mathematical?
4. What do inclusive-design practitioners say about small-screen floors and
   touch targets for users with motor impairments?

**Source kinds to consult:** WCAG/W3C working-group authors; named
accessibility practitioners and educators (e.g. university accessibility
program staff); typographers writing on readability (the Franz/Rutter
standard already set by §B1–§B2 of the previous round); math-communication
educators on accessible notation.

**Measurements / probes:**

- A screen-reader pass over `/dates` at 390px (NVDA/VoiceOver), scripted
  and recorded — not a visual guess.
- A WCAG 2.2 AA audit of all six routes against the existing gates, naming
  each criterion HONOURS / VIOLATES / UNMEASURED, with `check:contrast`,
  `check:reduced-motion`, and `check:render:dist` as the starting evidence.
- A notation census: grep `src/` for any painted math (KaTeX/MathML/TeX
  strings) to establish the true baseline before any notation decision.
- A leading-ratio probe over the token ramp (the §E3 sketch: parse
  `--text-*` / `--text-*-line-height` pairs and flag outside 1.2–1.6).

**Future-round exit gate:** research file in §Method shape; every WCAG 2.2
criterion the round claims to cover carries a verdict backed by a named
gate/probe; the notation question is answered as a decision (paint /
never paint / paint only as text) for the operator, not taken.

## 4. Community & learning science / site tree

**Grounding in this tree (read, not researched):** six built routes — `/`,
`/dates`, `/join`, `/chat`, `/past`, `/conduct`; `/join` opens with "What
we do" before any commitment; the author's vision letter
(`docs/the-authors-vision-2026-11-19.md`) still reads `status: unsent`
with six bracketed slots (MS39 paused on that trigger); the copy contract
(`design/copy-contract.json`) records a reader per section.

**Decisions this could flip:**

- Whether `/chat` and `/past` earn their routes, or whether the tree should
  be `/`, `/dates`, `/join` plus conduct.
- What `/join` should lead with — club format, social purpose, or the
  book — and whether a `/books` or `/how-it-works` route is warranted.
- Whether the club's format claims (parallel work, study sessions) are the
  claims learning science supports for this kind of group.

**Research questions:**

1. How do community-of-practice researchers describe newcomer onboarding
   in small, low-friction clubs — and what do first-time visitors need
   before they commit to anything?
2. What does learning science say about parallel independent work vs.
   discussion-based study groups, and about book selection in reading
   groups?
3. What do community-moderation practitioners say about publishing a
   community's activity (topics, past events) back to prospective members?

**Source kinds to consult:** named researchers/educators in community
management and learning science; published club/reading-group research by
named authors; practitioner educators in community building. The author's
own answers are primary evidence, not research — see dependency below.

**Measurements / probes:**

- A route census: which routes paint, what each section's copy-contract
  row declares as its reader, and whether any route's declared reader is
  served by no other route (the site-tree duplication check).
- A first-ten-minutes script probe: from `/`, how many clicks and what
  questions must a first-time visitor answer before `/join`? Recorded as a
  dated probe, not an opinion.
- The vision-letter dependency: count remaining bracketed slots
  (`grep -c '\[\[' docs/the-authors-vision-2026-11-19.md`) at round start;
  if still unsent, the round's format claims stay UNMEASURED by design.

**Future-round exit gate:** research file in §Method shape; every site-tree
proposal is written as a decision with pros/cons/recommendation; no route
added, removed, or re-ordered without the operator's dated word and, for
format claims, the author's answers.

## 5. Performance & SEO for the prerendered edge site

**Grounding in this tree (read, not researched):** Astro + Cloudflare
Workers adapter, all routes prerendered; `check:jsonld-event` and its
selftest already exist; `check:alt` gates image alt text (≤12 words);
MS32's meeting photograph is blocked on the operator supplying a real
≥1600px 3:2 image — no stock room. Gate cost is frozen per set in
`design/gate-cost.json` (D503).

**Decisions this could flip:**

- Image weights and formats (WebP/AVIF vs. the current pipeline) once a
  photograph actually ships.
- Whether `/dates` should carry Event JSON-LD structured data for search
  and calendar discovery — `check:jsonld-event` suggests partial work
  exists; the round must establish what is painted vs. gated.
- Cache headers / edge-caching policy for the prerendered artifact.
- Core Web Vitals budgets: whether LCP/CLS/INP targets should be gated
  like contrast is.

**Research questions:**

1. What do named web-performance practitioners recommend as budgets for
   a small static site on a Workers edge, and which metrics matter when
   there is no request-time rendering?
2. What do SEO practitioners say about Event structured data for
   recurring community events, and what does Google require vs. merely
   reward?
3. What do image-optimisation professionals say about formats and
   responsive sizing for a single hero photograph vs. a gallery?

**Source kinds to consult:** named performance engineers (web.dev / web
performance community authors with bylines); named SEO practitioners;
Cloudflare documentation authors for Workers asset caching. No anonymous
SEO blogs.

**Measurements / probes:**

- A Core Web Vitals measurement of the built artifact at 320/390/1240
  (the render matrix) with a dated probe — LCP/CLS/INP, named tool.
- A JSON-LD census: which routes paint `application/ld+json`, validated
  against the schema, cross-checked against `check:jsonld-event`.
- An image inventory: every painted `<img>` with dimensions, bytes,
  format, and alt gate status (`check:alt`).
- A cache-header probe against a local `wrangler` preview, dated.

**Future-round exit gate:** research file in §Method shape; every budget
proposed carries a dated measurement on this artifact; no image, JSON-LD,
or caching change without a dated operator decision.

## 6. Sequencing and operator decisions

Order by dependency and blast radius:

1. **Topic 2 (privacy) first.** It constrains everything else: if `/chat`
   topics or proof figures must change, topics 3–5 are measuring a tree
   that will move. Operator decision needed before the round: *is a
   privacy statement in scope at all?*
2. **Topic 3 (accessibility) second.** It touches the type ramp and the
   320px floor, which the marketing/design follow-ups (§E1–§E4) also
   touch — one measurement pass should serve both rounds. Operator
   decision needed: *screen-reader pass on a live staging build, or on
   `dist/` only?*
3. **Topic 4 (community / site tree) third, and only after the vision
   letter moves.** Research cannot answer what the club *is*; it can only
   say what clubs like it do. Operator/author decision needed: *the six
   bracketed slots in `docs/the-authors-vision-2026-11-19.md`.*
4. **Topic 5 (performance/SEO) last.** Lowest blast radius; several
   questions (the photograph) are blocked on operator errands anyway.
   Operator decision needed: *are Core Web Vitals budgets in scope for a
   site this size, or is "prerendered and small" the whole answer?*

Cross-cutting: each round reuses the §Method shape, ships its own
`check:*` selftest only if it proposes a gate, and ends with a decision
list for the operator — never an implementation. A round that proposes
a gate must follow `.agents/skills/add-a-gate/SKILL.md` before writing it.
