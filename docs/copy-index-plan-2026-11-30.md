# The copy index: which page owns which idea

**Date:** 2026-11-30, written at the close of **MS57–MS61** (**S140**, **D523**–**D531**). **Status:** the
record of what the site says today, the ownership ruling for every idea it says, and the plan for the rewrite
rounds. §6 and §7.1 have shipped (**MS63**, **MS64**, **MS65**, all closed 2026-12-02); §5 has not: its five rows
are still **drafted for signature**, and **D461** says a sentence does not reach a page until the operator signs
it. The index itself — `design/copy-index.json`, its
authored half `design/copy-index/intents.json` and the gate `npm run check:copy-index` — **is** shipped, and it
is what makes the rest of this file checkable rather than an opinion.

Why the file exists in this order: the site has three copy gates (**D448**, **S074**: `check:copy-contract` for
the reader of a section, `check:content` for a repeated four-word run, `check:census-rows` for the census's own
rows) and none of them asks **which idea a sentence is carrying and which page owns that idea**. "Usually three
to seven people at a table." appears on `/`, `/dates` and `/join` in the same words, and every existing gate is
green about it. Duplication of *intent* was invisible because every detector measured the shape of a sentence.

---

## 1. How it was measured, so every number here can be re-taken

| What | Command | Reading |
|---|---|---|
| Every body sentence the site ships | `npm run build && node design/copy-inventory.mjs` | 6 routes, **58** body sentences, **783** words, **367** non-sentence body strings, **144** exit-band sentences @measured 2026-12-02 (Linux native, Node 24.22.1) |
| Which of those sentences belong to an idea | `node design/copy-index.mjs` then `npm run check:copy-index` | **58/58** claimed, **0** unclaimed, **0** double-claimed, **57** intents, **17** carried on more than one page, **0** sentences on a page the row does not declare, label floor **18** lines / **0** unclaimed @measured 2026-12-02 |
| Whether the gate can fail | `npm run check:copy-index:selftest` | **24 cases, 0 wrong** — 23 named plantings + the shipped artifact as clean control @measured 2026-12-02 |
| What the data claims that no page says | `node design/copy-inventory.mjs` → `design/copy-index/inventory.json` | **52** `src/content.json` slots: **21** reach a page, **31** reach no page @measured 2026-11-30 |
| The price of the two accepted batches | `node design/grill/copy-batch-price.mjs` (dist specimens, Firefox headless) | §6, each row stamped with its probe and date |
| What a reader **asks** before and after the glosses | `node design/fresh-reader/pass.mjs --round=N` to run a blind pass, `node design/fresh-reader/compare-rounds.mjs --rounds=…` to read it against its control | §6.1: four passes, gloss specimen **39 / 47** questions, shipped control **61 / 53**, same-material spread **8** @measured 2026-12-01 (**S144**, **D535**) |

Three provenance notes a reader cannot otherwise check:

- **The sentence filter is shared, not duplicated.** `design/copy-reading.mjs` is the one memory of what a
  "body sentence" is; `check:copy-contract` and the index both read it (**D264** — one home per rule). Two
  filters would drift, and a drift between the gate that audits copy and the index that maps it is exactly the
  class of defect the index was built to catch.
- **Evidence is generated, never typed.** `design/copy-index/intents.json` holds the authored rows — the idea,
  the owner, the ruling, the needles. `design/copy-index.json` is derived from the built artifact (**D238**), so
  the index cannot hold a sentence the site stopped shipping. `index-stale` is the rule that proves it.
- **The index is a pointer, not a second home.** The section rows live in `design/copy-contract.json`, the
  census rows in `design/communication/report.json`; the index cites the sentence and the section and owns
  neither (**D264**, **S140**).

---

## 2. The six pages, each with one purpose

The purpose is the test an idea has to pass to live on a page. It is written into
`design/copy-index/intents.json` as `pagePurpose`, so the gate can use it and a reader can disagree with it in
one edit rather than in a thread.

| Page | Purpose, one line | Ideas it owns | Ideas it carries for someone else |
|---|---|---|---|
| `/` | the club's offer in one screen: decide whether this is the kind of thing you want | 10 | 8 |
| `/dates` | pick a date and get to it | 12 | 7 |
| `/chat` | see what the club is actually talking about, and get into the room | 9 | 0 |
| `/join` | choose a way in, and know what the first one is like | 9 | 7 |
| `/past` | see that the club has a history, not just a calendar | 5 | 0 |
| `/404` | recover: get back to the two places that hold everything | 3 | 0 |
| `site-band` | the standing exit on every page: every way out, stated once | 9 | 0 |

Both columns come from the generated index, not from typing: *owns* counts the rows whose `owner` is the page,
*carries* counts the rows whose evidence the artifact paints on this page while the row belongs to another page,
band rows excluded because the band is chrome on all six routes by definition @measured 2026-12-02 by
`node design/copy-index.mjs` (Linux native, Node 24.22.1, no browser). The two `/dates` rows that moved since
2026-11-30 are **I56** and **I57**, the label-floor declarations **MS65** added.

Band copy is a page for index purposes (**D407**): one component painted on all six routes is chrome by
definition, and treating it as a six-way duplicate would make the index report a defect that is not one. Its
nine intents are owned by the band and priced in pixels under **D307**, not argued about.

**The ruling that made the purposes usable:** **D524** — an idea's owner is the page whose purpose the idea
serves, not the page where it was first written. A page may keep a copy of an idea only if the row declares the
carry **and** names the ruling that keeps it; an undeclared carry is a finding, not a style choice.

---

## 3. Every idea, and the page that owns it

Read this as the site's table of contents. `shipped` means the artifact carries the sentence today; `drafted`
means the text exists in §5 or §6 and is waiting for a signature (**D461**); `missing` means the reader needs it
and no page says it.

| Id | The idea | Owner | Status | Ruling |
|---|---|---|---|---|
| I01 | the club meets in person, around a table, in a coffee shop, bakery or brewery in the Twin Cities | `/` | shipped | D523 |
| I02 | the club works through something together | `/` | shipped | D523 |
| I03 | what the club works through is a paper, a proof, a proof assistant or a puzzle | `/` | shipped | D523 |
| I04 | the club's topics are the threads open in its chat | `/chat` | shipped | D524 |
| I05 | the topic list is not a syllabus: it changes when the chat changes | `/chat` | shipped | D524 |
| I06 | the whole topic list is on the chat page, and every name there is one the club has actually talked about | `/` | shipped | D524 |
| I07 | the club meets twice monthly: a social every other Saturday at noon, a study session every other Wednesday at 6 pm | `/dates` | shipped | D524 |
| I08 | you walk in: no reservation, no formalities, find a table | `/` | shipped | D524 |
| I09 | the club is free; you buy your own drink or snack | `/` | shipped | D524 |
| I10 | no membership is required; an RSVP with your name is all the club asks | `/` | shipped | D524 |
| I11 | bring nothing and prepare nothing; bring a question if you have one | `/` | shipped | D524 |
| I12 | there is no syllabus, no reading list and no current focus | `/` | shipped | D524 |
| I13 | the conversation the club has runs in its chat | `/chat` | shipped | D524 |
| I14 | dates change, so check before planning around one | `/dates` | shipped | D524 |
| I15 | a table usually holds three to seven people | `/` | shipped | D524 |
| I16 | the club has its own Discord server and the invite adds you to it | `/chat` | shipped | D525 |
| I17 | join and RSVP on Meetup or Facebook to hear when a date changes | `/dates` | shipped | D515 |
| I18 | a social is an afternoon around a table with nothing to prepare | `/dates` | shipped | D526 |
| I19 | a study session is an evening working side by side, with help when someone asks | `/dates` | shipped | D526 |
| I20 | the dates on this page came from the club's own calendar | `/dates` | shipped | D527 |
| I21 | every date listed links to the page the club posts its sign-up on | `/dates` | shipped | D523 |
| I22 | when a date has no sign-up page yet, ask in the chat | `/dates` | shipped | D523 |
| I23 | the chat page holds thirty-one threads | `/chat` | shipped | D522 |
| I24 | the tools section is written by the club's bot from recent channel activity | `/chat` | shipped | D523 |
| I25 | a 404 means the link is old or mistyped | `/404` | shipped | D523 |
| I26 | everything the club publishes is on the home page or the chat page | `/404` | shipped | D528 |
| I27 | if you were looking for one specific meetup, the club's Meetup group has them all | `/404` | shipped | D523 |
| I28 | there are three ways in and you only need one | `/join` | shipped | D523 |
| I29 | nobody teaches and nobody tests: people work on what they brought | `/join` | shipped | D529 |
| I30 | pick a date that works and sign up for that one | `/join` | shipped | D523 |
| I31 | the dates page lists each date and whatever the club has posted for it | `/join` | shipped | D530 |
| I32 | the chat is where the club talks on an ordinary day | `/chat` | shipped | D525 |
| I33 | Meetup announces dates and holds the RSVP list; Facebook is the club's public group | `/join` | shipped | D531 |
| I34 | nothing is expected of you at a first meeting | `/join` | shipped | D529 |
| I35 | you can ask something before you turn up | `/join` | shipped | D523 |
| I36 | `/past` lists every finished, uncalled-off date on the club's own calendar | `/past` | shipped | D520 |
| I37 | the club's calendar can be added to Google, Apple and Outlook and updates when a date changes | band | shipped | D524 |
| I38 | this page was rebuilt on a date, and the dates on it were copied at that build | band | shipped | D527 |
| I39 | the person to ask at a meeting is the host, usually the one with the laptop open | band | shipped | D523 |
| I40 | the club's first year was 2019 | band | shipped | D523 |
| I41 | the club was formerly the Minneapolis Mathematics Book Club | band | shipped | D523 |
| I42 | Meetup, Discord and Facebook are the platforms' own names and the site is not endorsed by them | band | shipped | D523 |
| I43 | the club is in Minneapolis | band | shipped | D523 |
| I44 | the standing exits are Meetup, Discord, Facebook and the calendar feed | band | shipped | D307 |
| I45 | the site's four nav destinations are the club, its dates, its chat and joining | band | shipped | D407 |
| I46 | the next meeting is at Angel Food Bakery, 8100 Minnetonka Boulevard, Saint Louis Park | `/dates` | shipped | D515 |
| I47 | the topic list is split into three buckets: 13 problems, 14 ideas, 4 tools and communities | `/chat` | shipped | D522 |
| I48 | what each of the 31 chat topics means, in one line the operator signed | `/chat` | shipped | D521 |
| I49 | which place each past meeting was held at | `/past` | shipped | D520 |
| I50 | when and where each past meeting happened | `/past` | shipped | D520 |
| I51 | how many meetings the club has held | `/past` | **missing** | D520 |
| I52 | where the club has met, and how often it changes venue | `/past` | **missing** | D520 |
| I53 | what to do if you cannot make a date | `/dates` | **missing** | D523 |
| I54 | who runs the club, and whether you can talk to a person | `/join` | **missing** | D523 |
| I55 | the club's members are its Meetup group list | `/join` | **missing** | D381 |
| I56 | the next meeting's weekday, date and hour are printed, and the index must claim them | `/dates` | shipped | D541 |
| I57 | every date the club lists prints its venue name and address | `/dates` | shipped | D541 |

---

## 4. The seventeen ideas stated on more than one page

Each cluster is one idea with one owner. The question is never "is it said twice" but "which page is
answering which question, and is the second copy answering a question that page has to answer anyway". Three
clusters **cannot** be edited apart, because the sentence is one slot painted on several surfaces (**D515**):
that is a build constraint, not a copy mistake, and naming it here is what stops a rewrite round from trying to
split it and breaking `check:card-parity`.

| Id | Idea | Owner | Also on | Ruling | What the rewrite round does |
|---|---|---|---|---|---|
| I07 | twice monthly: social Saturday noon, study Wednesday 6 pm | `/dates` | `/` | D524 | **Keep** on both until `/`'s hero card is rewritten; the slot is shared |
| I08 | you walk in, no reservation | `/` | `/dates`, `/join` | D524 | **Keep** the copy; the same slot paints three surfaces (**D515**) |
| I09 | free, buy your own drink | `/` | `/dates`, `/join` | D524 | **Keep** — one slot, three surfaces |
| I10 | no membership, an RSVP with a name | `/` | `/dates`, `/join` | D524 | **Keep** — one slot, three surfaces |
| I11 | bring nothing, prepare nothing | `/` | `/dates` | D524 | **Remove** from `/dates` when `/dates`' "How it works" is rewritten |
| I12 | no syllabus, no reading list, no focus | `/` | `/dates` | D524 | **Remove** from `/dates`: the gap belongs to the offer, not to the calendar |
| I13 | the conversation runs in the chat | `/chat` | `/`, `/dates` | D524 | **Keep** on `/` as a pointer; delete the `/dates` copy (same slot pair, **D515**) |
| I14 | dates change, check before planning | `/dates` | `/` | D524 | **Keep** — one slot, two surfaces |
| I15 | three to seven people at a table | `/` | `/dates`, `/join` | D524 | **Keep** — one slot, three surfaces |
| I17 | RSVP on Meetup or Facebook to hear a change | `/dates` | `/` | D515 | **Keep** — `schedule.notifyLine` is one string painted twice |
| I04 | the topics are the threads in the chat | `/chat` | `/` | D524 | **Keep** the home lede; it makes the offer concrete before the reader reaches the chat |
| I05 | the list changes when the chat changes | `/chat` | `/` | D524 | **Keep** — printed from the same slot |
| I16 | the club keeps its own Discord server | `/chat` | `/` | D525 | **Remove** the prose from `/`, keep the invite link |
| I18 | what a social is | `/dates` | `/join` | D526 | **Remove** the definition from `/join`; `/join` names the kind and points at `/dates` |
| I19 | what a study session is | `/dates` | `/join` | D526 | **Remove** the definition from `/join`, same round as I18 |
| I32 | the chat is where the club talks on an ordinary day | `/chat` | `/join` | D525 | **Keep** one sentence on `/join` — it is the reader's decision point |
| I46 | the next meeting is at Angel Food Bakery | `/dates` | `/` | D515 | **Keep** — the hero card and every `/dates` row are the same component (**`check:card-parity`**) |

**The three rulings that decide these, stated as rules a future round can apply without reading this file:**

- **D526** — a definition of a meeting type lives on the page where the reader has to *choose between the types*,
  which is `/dates` (the rows are grouped by series since **MS53**). `/join` may name a kind, not define it.
- **D525** — the Discord server and the chat are one idea, owned by `/chat`. `/join` keeps the door, not the
  description.
- **D529** — "nobody teaches / nothing is expected of you" is **one** idea stated four times across `/` and
  `/join`; the rewrite round says it once.

---

## 5. The five ideas the site is missing, drafted for signature

These are the gaps. Each row is a sentence the operator can sign, edit or refuse; nothing here is painted until
it is signed (**D461**). The grounding is named so a signature is not being asked for a fact nobody checked.

| Id | Page | Drafted sentence | Grounded in | Gate that proves it |
|---|---|---|---|---|
| I51 | `/past` | "Six finished dates are on the club's own calendar." | `pastWindow().total`, the count the page already computes — the line must be **generated from the count**, exactly as `/past`'s empty-state line is (**S079**) | `check:notice-announcement`, `check:content`'s `near-duplicate-surface` (the lede owns "finished and was not called off", so the new line carries only the number) |
| I52 | `/past` | "The club has met in fifteen named places since 2019 — coffee shops, bakeries and breweries in the Twin Cities." | `src/content.json` `venues.names` — **15 names that reach no page** @measured 2026-11-30 by `design/copy-inventory.mjs` | `check:copy-index` (the row's needles must match the shipped sentence), `check:dated-surfaces` for the venue claim's `asOf` (**D415**) |
| I53 | `/dates` | "If a date does not work, no cancel is needed: nothing is reserved, and the next one is on this page." | I08 (no reservation) and I14 (dates move) — both shipped facts; the sentence adds only what follows from them | `check:copy-contract` (the section's goal must name what the reader can **do**), `check:copy-index` |
| I54 | `/join` | "The club is run by the people who set its dates: ask in the chat before you come." | The band's host line (I39) is the only human reference in the artifact; it describes a person **at** a meeting, not a way to reach one. A named organiser needs a source (**D92**) — this draft names none, deliberately | `check:content` (an ungrounded person claim fails), `check:copy-contract` |
| I55 | `/join` | "There is no member list. The club's Meetup group page is where people are registered." | `src/content.json` `membership.value` already asserts it and **no built page carries it** @measured 2026-11-30 | `check:content` — either the slot paints or the slot is deleted; a fact in data that reaches nobody is a fact nobody can correct (**D381**) |

**Recommendation, ranked:** ship **I51** and **I55** first (both are generated from, or already stored in, the
site's own data — zero invention, zero new pixels beyond one line); ship **I53** next (it closes a reader
question with facts the site already states); treat **I52** as a specimen round (a venue list is a design
object, not a sentence); hold **I54** until the operator supplies a name, because a club that names nobody looks
like a bot and D92 refuses an invented person.

---

## 6. The two accepted batches, priced

### 6.1 The 31 `/chat` topic glosses (**D465** option 5, the operator's)

Round 4's fresh-reader run on `/chat` produced **103 questions**: **31** ask what a bare title means, **18** ask
whether a title is a link, **2** ask how the list is organised (**`docs/chat-buckets-plan-2026-11-30.md`**). The
buckets closed the third number; the glosses close the first. One line per topic, in the club's own register,
drafted from the topic's own title and the aliases the harvest record keeps.

| Topic | Gloss |
|---|---|
| Gambler's ruin with draws | how long a random walk lasts when a draw is possible |
| Unknown faces on a die using generating functions | what a die's faces must be, read off the sums it can roll |
| Stars and bars counting for ice cream cones | counting choices where repeats are allowed, with scoops as the picture |
| Ramsey number R(3,3) and monochromatic triangles | how many people at a party guarantee three who all know each other |
| Exact covering of planar points by unit disks | the fewest unit disks that cover a given set of points exactly |
| Covering points with circle packings | how densely circles can cover points, and what they leave uncovered |
| Framing a circle without its center | how to draw a circle when you have points on it but not its centre |
| Numbers built from repeated digit blocks | which numbers made by repeating the same digits are prime |
| Repeated digit blocks and geometric series | the geometric series hiding inside a number like 12121212 |
| Position jitter in airline flight trackers | why a flight's plotted track jumps, and how to smooth it |
| Visualizing task graphs with few crossings | drawing a dependency graph so its edges cross as little as possible |
| Voronoi diagrams for graph layout | placing a graph's nodes with Voronoi cells instead of springs |
| Quantum Latin squares and Euler's officers | Euler's officers puzzle, and the quantum version that answers it |
| Arrow's theorem and voting methods | why no ranked vote can satisfy a few fair conditions at once |
| Commutative hyperoperations and hyperlogarithms | operations beyond multiplication, and which of them still swap order |
| Constructive foundations of hyperreal numbers | infinitesimals built from filters rather than assumed |
| Frobenius theorem on division algebras | which real algebras let you divide, and what you give up to do it |
| Generating function techniques in combinatorics | the counting tricks a generating function carries |
| Generating functions and binary representations | counting partitions with infinite products, one bit at a time |
| Lambda calculus and interaction nets | computation as linked edges instead of bound variables |
| Lambda calculus booleans as power towers | true and false written as towers of exponentiation |
| Linear logic and proof polarity | a logic where a hypothesis may be used only once |
| Pigeonhole principle in proofs | the one-line principle that forces a collision |
| Polynomials versus power series | where a finite polynomial and its infinite series part company |
| Roots of unity and complex domains | the regular polygons in the complex plane, and when to use them |
| Substitution in probabilistic type theory | replacing a term when its type carries a probability |
| Transcendental numbers and branches of roots | numbers no polynomial reaches, and the branch a root takes |
| Learning OCaml and functional programming | the language the club is picking up, and the functional habits it brings |
| Type systems for proof assistants | the type systems behind the tools that check a proof line by line |
| Verified compilers and the F\* proof assistant | compilers whose correctness is proved, and F\* as the tool to do it |
| Professional societies for mathematics and computing | AMS, MAA, SIAM, IEEE and ACM: what each one is for |

**Signed.** The operator accepted the 31 lines above **as written** on 2026-12-01 — "I accept your recommendations
for 1, 2, 3, 4" (**S147**, **D539**) — in the bucket batches **13 / 14 / 4** the ratified grouping defines. **D461**
refused an unsigned sentence beside a signed topic; the signature is what let this section become markup.

**The price.** MS54 measured the buckets at **+272 px at 390** (3,302 → 3,574) and **+212 px at 1240**. The
glosses were priced the same way, on a **specimen**: a copy of that commit's `dist/client` with the 31 lines above
painted into the topic rows in the shape a shipped gloss would use — the row's own `<li>`, one `text-label` line
under the title. **MS63 shipped that shape, so the number below is now taken on the artifact itself:** the probe
copies the built `dist/client` and strips the 31 `data-topic-gloss` spans to produce the "without" page, so the
delta is the batch and nothing else. The specimen's prediction and the shipped page agree **to the pixel**.

@measured 2026-12-02 by `node design/grill/copy-batch-price.mjs` (Linux native, Firefox headless, 31 of 31 gloss
spans present on the shipped page):

| Width | Page without glosses | Page with glosses | Delta | Topic rows above the 844 fold | Last topic row's bottom |
|---|---|---|---|---|---|
| 390 | 3,574 px | **4,546 px** | **+972 px** (27.2%) | **2 → 2** (0 lost) | 2,712 → 3,684 px |
| 1240 | 2,670 px | **3,262 px** | **+592 px** (22.2%) | **8 → 4** (4 lost) | 1,871 → 2,463 px |

**Read the number as rows, not pixels.** A page-height
delta is only a cost when it pushes something the reader currently sees past the fold. On today's `/chat` the
844 px fold cuts the topic list after the **second** row at 390 and after the **eighth** at 1240 @measured
2026-12-01 by the same probe, so at the phone width the gloss batch loses **zero** fold-visible rows: all 972 px
of it lands in a list the reader is already scrolling past. At 1240 it loses **four** — rows 5 to 8 drop below
the fold, so a desktop reader sees four topics on the first screen instead of eight. That is the whole price, and
it is asymmetric: the batch is free where the club's phone readers are, and costs four rows where the page is
wide. And the delta is 972/31 ≈ **31 px per topic**: one line at `text-label` plus its margin, the cheapest shape
that can carry a sentence.

The cheaper alternative, priced: **one gloss per bucket heading** — three lines instead of 31 — answers the two
"how is this list organised" questions and the "is this a link" family. It is now **measured, not estimated**:
@measured 2026-12-01 by the same probe (specimen B, three lines under the three bucket headings) —
**3,574 → 3,678 px at 390 (+104 px, 2.9%)** and **2,670 → 2,742 px at 1240 (+72 px, 2.7%)**, against the
per-topic batch's **+972** and **+592**. That is **9.3× cheaper at the phone width**, not the 10× the unit
arithmetic suggested, and the reason is measured: the estimate counted **three** lines and the browser paints
**five** @measured 2026-12-01 by the same probe — two of the three glosses wrap at 390 (32 px each, the third
16 px), and five lines at the `text-label` line height of 16 plus three 8 px margins is exactly the 104 px. It
leaves the 31 "what does this title
mean" questions open, and it is the cheaper option on the fold as well as on the page: **2 → 2 rows at 390 and
8 → 8 at 1240**, zero fold-visible rows lost @measured 2026-12-01 by the same probe. The specimen's own words are
printed by the probe so a reader knows what was measured; they are pricing text, not signed copy.

**The reader round, taken.** The measurement §6.1 named as missing is now partially taken: four blind fresh-reader
passes of `/chat` at 1240 and 390, two on the gloss **specimen** and two on the **shipped page** as control, same
persona (changelog v1, body sha256/16 `22eefa7a808d963f`), same model (`strata/qwen3.8-flash-next-q2_0`), same day,
exit 0 on every pass @measured 2026-12-01 by `node design/fresh-reader/pass.mjs` (Linux native, 702.9s / 596.3s /
631.2s / 541.2s wall). Read family by family @measured 2026-12-01 by
`node design/fresh-reader/compare-rounds.mjs --rounds=5,5-rep,6,6-rep` (**S144**, **D535**):

| Family (the question the reader's own words ask) | gloss specimen | gloss repeat | shipped control | control repeat |
|---|---|---|---|---|
| what a topic title means | 2 | 0 | 2 | 0 |
| is it a link | 10 | 18 | 20 | 16 |
| is anything actually happening here | 9 | 7 | 9 | 1 |
| schedule and place | 10 | 12 | 14 | 20 |
| the band and the footer | 1 | 1 | 3 | 1 |
| what the page is | 4 | 5 | 8 | 10 |
| other | 3 | 4 | 5 | 5 |
| **total** | **39** | **47** | **61** | **53** |

**How to read it.** Two passes over *identical* material spread by **8** questions (39 vs 47; 61 vs 53), so the
mean gap of **14** is a direction, not a decimal — and it is a direction the ruler could not give: the glossed
page hands the reader **more** material (9 screens against the control's 7, because the gloss batch is what makes
the page taller) and the reader still asks **fewer** questions: 4.3 and 5.2 per screen against 8.7 and 7.6. Two
things the round refuses to say: it measures questions **asked**, not actions taken, so it cannot tell whether a
gloss makes someone open the invite from a topic row (that number is still unmeasured, and it is the one that
would settle MS63 outright); and the family the glosses exist to close is **not** where the difference shows —
"what a topic title means" is 2 and 0 on both sides, because the buckets already gave the titles a context. The
largest family in every pass is **schedule and place** (10 / 12 / 14 / 20), and the control's repeat pass asks for
a time, a place and a venue on `/chat` rows — the same question `/past` items 2 and 3 are about (**D520**, §6.2).
A gloss also earns a question of its own that the control never asks: round 5, Q14 — "Under each problem title
there is a short grey explanation. Who wrote those explanations?"

**The gate could not read these lines, and now can.** The MS63 exit gate in `.notes/PLAN.md` and `.notes/NEXT.md`
claimed `npm run check:copy-index` reports `drafted-copy-shipped-unsigned` the moment unsigned gloss copy reaches
the artifact. Tested against the artifact instead of the selftest's synthetic sentence, that was false @measured
2026-12-01 by `node design/grill/gloss-shape-check.mjs` (Linux native, Node 24.22.1, no browser): painting all
**31** lines above into `dist/client/chat/index.html` in exactly the shape this section names ran the gate to
**PASS with 0 findings**. The cause is the sentence filter `design/copy-reading.mjs` shares with
`check:copy-contract` (**D264**): five words or more, a terminal `.` `!` or `?`, a capital, quote or digit at the
start. **0 of the 31** drafted glosses pass it @measured 2026-12-01 by the same probe — a gloss is a label, not a
sentence — so the 31 lines a reader would see never reached `evidence`, and `/chat`'s index coverage floor counted
only the **3** body sentences the page really has. The fix (**S145**, **D537**): row I48 declares `draftedIn` =
this doc and `draftedSection` = `6.1`; `design/copy-index.mjs` reads this table and records which drafted lines are
painted on a page (`painted`); the verdict fires on `painted`; and `status` is derived rather than typed, so a
signed row whose copy is on the page reads `shipped`. The words stay here — the index points, it does not host
(**D264**). Two proofs come with it: `check:copy-index:selftest` now plants the label shape (case 8b), **15 of 15
cases ok** @measured 2026-12-01, so a green selftest no longer means "the gate catches copy that looks like a
sentence"; and the probe runs the unmodified gate on the artifact as it ships. MS63 moved that proof: there is
nothing left to paint, so the probe copies `design/ scripts/ docs/ dist/` into `.design/detector-root`, clears
I48's `signoff.on` there, and the gate — unmodified, run with `--root=` — exits **1** with
`drafted-copy-shipped-unsigned` and `index-status-stale`, while the signed artifact in the real tree exits **0** as
the clean control @measured 2026-12-02 by the same probe. A detector proven by editing a scratch copy of the
shipped page is a detector; one proven only on a synthetic sentence is not.

**The trap whoever writes the patch hits.** Matching this table's topic titles against the built page *without*
decoding entities finds **27 of 31** @measured 2026-12-01 by the same probe: the artifact writes `&#39;` where this
table writes `'`, and the table escapes `F\*` where the page prints `F*`. Four topics — Gambler's ruin, Quantum
Latin squares, Arrow's theorem, verified compilers — would silently go unglossed. The probe decodes first and
prints the count; MS63's markup patch must do the same.

**What the index still cannot count.** The coverage floor is sentence-shaped prose, so `/chat`'s **31** gloss lines
and the **31** bare topic titles above them are not copy the floor sees at all, and neither is any label-shaped
string on the other five routes (§7 measures the size of that hole). The operator answered the gate question on
2026-12-01 with **(c)** — gate the date line and the venue line on `/`, `/dates` and `/past` only — so the hole is
narrowed by a detector rather than widened by a rule; that is **MS65** (**S147**, **D539**).

**Gates that hold the batch:** `check:copy-index` (I48's drafted lines must be the ones the artifact carries; an unsigned
gloss reaching the artifact fires `drafted-copy-shipped-unsigned`), `check:copy-contract` (each bucket section
must carry a goal naming what the reader can do), `check:section-scope`, `check:census-rows`, and
`check:thread-topics` for the topic titles themselves. **Batch order:** 13, then 14, then 4 — the buckets the
operator ratified, so a batch is reviewable against one heading.

### 6.2 `/past` items 2 and 3 (**D520** §5, the operator's call)

| Item | Drafted row | Grounded in | Price |
|---|---|---|---|
| 2 — a destination per row | each past row links to the platform page the snapshot already carries in `row.url` | `data/events.json` rows carry `url` for every finished date @measured 2026-11-30 | one anchor per row; `/past` paints 1 link today, 3 with the rows linked, against the 6-destination ceiling `design/link-ceiling.mjs` holds |
| 3 — time and place per row | `Nov 25, 2026 — Study session · 6 pm · Angel Food Bakery` | `start` and `venue{name,street,city}` are on every row @measured 2026-11-30 | measured below; the moment a row carries a venue it becomes an event card under **D518**'s R1/R1b/R2 and needs `data-event-rail` and `data-event-copy` |

**The price, taken twice: on specimens, then on the shipped page.** Before the ruling the cost could only be
measured on specimens, because a past row carried no `[data-event-card]` handle (**D533**): a bare second line
under the date costs **+36 px per row** at 320 and 390, the two-zone card **+260 px per row**, the card plus a
`geo:` exit **+292 px**, and the item-2 anchor itself **0 px** @measured 2026-12-01 by
`node design/grill/past-row-price.mjs` (Linux native, Firefox headless, 320x844 / 390x844 / 1240x1400). The
operator took the bare line (**S147**), so the same probe was re-run on the artifact as it ships
@measured 2026-12-02: `/past` is **1,340 px at 320 / 1,134 at 390 / 1,016 at 1240**, both rows sit entirely above
the 844 fold (the second row ends at **461.6 px** at 320 and **429.6 px** at 390), and the bare line the page now
paints costs **0 px per row at 320 and 16 px at 390** because the venue and hour share the row's own line box.
The refused shapes, measured against that same shipped page, are **+224.3 px per row** at 320 and **+240.3** at
390 for the two-zone card, **+256.4** and **+272.4** with the `geo:` exit. At `MAX_ROWS = 8`
(@ `src/lib/event-window.mjs`) the shipped line leaves all **8 of 8** rows above 844 at 320 and 390; the card
would put the last row at **1,871.4 px**, more than a fold away. `check:card-size` run against the card specimen
reports **0 findings** at all four widths, so D518's R1/R1b/R2 were not the obstacle; page length is, and the
`check:section-scope` registration for those paragraphs landed in the same commit (**S148**).

---

## 7. What the floor can see, and what it cannot, measured

`npm run check:copy-index` audits a shipped **sentence** against an intent row. "Sentence" is the filter
`design/copy-reading.mjs` shares with `check:copy-contract` (**D264**): five words or more, ends in `.` `!` or
`?`, starts with a capital, a quote or a digit, and not inside an `<a>` label or a caption. A topic title, a
date line, a venue name and a link label are none of those things, so they never enter the coverage check —
which is exactly why the 31 drafted `/chat` glosses ran the gate to PASS before **D537**. That hole is now
closed for *drafted* copy, because a drafted row names the doc its text lives in. It is not closed for copy
that is **already shipped** in label shape, and nobody has ever counted how much of that there is.

`node design/copy-label-coverage.mjs` counts it, on the artifact, per route @measured 2026-12-02 by
`node design/copy-label-coverage.mjs` (Linux native, Node 24.22.1, no browser) — the same probe, re-run after
MS63 shipped, so `/chat`'s 31 gloss lines are in the "outside" column:

| Route | sentences the floor sees | words it sees | share of the page's body words | units outside the floor | words outside | of those, facts |
|---|---|---|---|---|---|---|
| Route | sentences the floor sees | words it sees | share of the page's body words | units outside the floor | words outside | of those, facts |
|---|---|---|---|---|---|---|
| `/` | 17 | 231 | 42% | 53 | 318 | 19 |
| `/404` | 3 | 42 | 45% | 11 | 51 | 3 |
| `/chat` | 3 | 34 | 5% | 75 | 586 | 4 |
| `/dates` | 15 | 204 | 61% | 31 | 131 | 13 |
| `/join` | 17 | 237 | 67% | 22 | 117 | 12 |
| `/past` | 3 | 35 | 28% | 16 | 91 | 5 |
| **all six** | **58** | **783** | **38%** | **208** | **1294** | **56** |

A "fact" is a unit naming a when, a where, a how-many or a who; link furniture ("Skip to content", "→",
", opens in a new tab") is counted apart so the number is not inflated by markup. **26 of those 56 fact units
are claimed by no row at all** — no needle, no declared fragment, no drafted gloss label — and grouped by the
section they sit in they are **12 lines a reader sees as one line each**: the `/` hero's "— Angel Food Bakery"
caption and its "Minneapolis math club" tag, the `View location on a map` and Meetup/Discord link labels on `/`,
`/dates` and `/404`, each `/dates` row's venue caption (`— Angel Food Bakery`, `— Kowalski's Market`) and the
Study-session address `5327 Lyndale Avenue South, Minneapolis`, the `/join` headings "Come to a meeting" and
"Follow the club", and the `/past` heading and its Meetup link label. **MS65 removed the date lines and the
venue names from that list** (§7.1): the 18 WHEN/WHERE lines the three surfaces paint are all claimed.

Two things follow. First, the site's own largest reader-question family is **schedule and place** — 10, 12,
14, 20 questions across the four blind `/chat` passes (§6.1) — and the facts that answer it are the ones the
coverage floor is blind to. Second, MS63's 31 glosses are **332 words, 0 of which read as a sentence**
@measured 2026-12-02 by the same probe, so signing and painting them moved 332 words from "invisible to the
index" to "visible only through I48's `draftedIn` link" — `/chat`'s outside-column grew from 44 units / 254 words
to 75 / 586 while its floor stayed at 3 sentences. The index can hold label-shaped copy — it already
does, through a row's `fragments` field, which is checked against the artifact — it just is not *required* to.

The gate question, asked of the operator and **answered on 2026-12-01** (**S147**, **D539**): should every
fact-shaped unit a page paints be claimed by a row or exempted by a named ruling? Three answers, priced:
**(a)** leave it — the floor stays prose-only, and the 30 facts stay outside the audit; zero cost, zero new
findings, and the next label-shaped copy added to a page is still invisible; **(b)** require each fact group to
be declared as a `fragments` entry on the owning row, and have `check:copy-index` fail on a fact-shaped unit
claimed by nothing — the 30 existing ones would each need a declared fragment or an exemption, so the gate
opens with 30 rows to write and no shipped byte changes; **(c)** the middle: gate only the two families a reader
actually asks about — the date line and the venue line — which is the `/dates` and `/past` rows plus the hero's
date, about 10 declarations. Recommendation: **(c)**, because it puts the detector where the questions are and
costs a tenth of the exemptions; **(b)** is the right eventual shape only once a rewrite round has removed the
duplicate rows that currently make a fact appear on three routes. **The operator chose (c)**; the work is
**MS65**. The measurement that would change the ranking — a fresh-reader round on `/dates` recording whether a
stranger can state the next meeting's when and where from the row alone — is still unmeasured.

### 7.1 What (c) shipped

**MS65 closed 2026-12-02** (**S149**, **D541**): `design/copy-index/intents.json` gained a `labelFloor` block —
three routes (`/`, `/dates`, `/past`), three surfaces (`next-meeting`, `row`, `past-row`), two families (date:
the leaf and the `<time>` beside it; venue: `[data-venue-name]` and `[data-venue-address]`), **3 claims and 0
exemptions**. The lines are found by the handles the components write, not by a keyword
(`design/copy-reading.mjs`'s `labelLines`, **D173**); a date line is claimed by a **shape** needle (`norm()`
folds month names, month abbreviations and weekday names to `<month>` / `<weekday>` / `<n>`, so the declaration
survives the next harvest) and a venue line is claimed by **provenance**: the surface must declare its own
`data-venue-key` (**D509**). A venue *name* is deliberately never a needle — MS64 measured a bare-name fragment
matching a finished meeting's venue and the index claiming a past meeting's place as the next meeting's intent
(**D540**).

On the artifact as it ships @measured 2026-12-02 by `node design/copy-index.mjs --report` (Linux native, Node
24.22.1, no browser): **18** WHEN/WHERE lines painted — `/` 4 (hero date leaf, hero hour, venue name, address),
`/dates` 12 (3 rows x date leaf, hour, name, address), `/past` 2 (two row dates) — **0 unclaimed**, claimed by
3 declarations pointing at rows **I56** (the next meeting's weekday, date and hour), **I57** (every listed date
prints its venue) and **I36** (every finished date the club lists). `npm run check:copy-index` PASSes on that
artifact and `npm run check:copy-index:selftest` runs **24 cases, 0 wrong** with the shipped artifact as the
clean control @measured 2026-12-02 by `node scripts/check-copy-index.mjs --selftest`, including the seven R6
plantings: an unclaimed date line, a venue line whose surface declares no key, a claim whose needles match
nothing, a claim owned by a row that does not exist, a claim with no ruling, an exemption with no ruling, an
exemption whose needle matches nothing.

The floor is still narrow on purpose. The other label-shaped units §7 counts — link labels, bucket counts,
the "Minneapolis math club" tag, the `Last checked` stamp — stay outside it until a rewrite round removes the
duplicate rows that make one fact appear on three routes; widening the gate before that would need 30
declarations for facts the rounds are scheduled to delete (**D541**). The `/past` venue line ("It met at Angel
Food Bakery, 5-7 pm.") is prose, ends in a period and is claimed by I49/I50's `it met at` needle, so declaring it
again here would be a second memory of the same fact (**D264**).

## 8. What the rewrite rounds do, per page

The boundary **S140** drew: the index and the gate are this milestone; **the de-duplication itself is a later
round per page batch**, priced in pixels before it ships. Each round's order is fixed by **S141**: the intent
row is authored, the evidence is generated, the copy-contract row is written, then the markup.

| Round | Page | Give up | Keep | Gate that proves it | Cost |
|---|---|---|---|---|---|
| R1 | `/dates` | I11, I12, I13 copies | I07, I14, I15, I17 (shared slots) | `check:copy-index` reports the sentence gone and the row still shipped on its owner | 3 sentences removed; pixels only |
| R2 | `/join` | I18, I19 definitions | I32 (one sentence), I28–I35 | `check:copy-index`, `check:copy-contract` | shorter prose; the fold gains room |
| R3 | `/` | I16's prose | I16's invite link, I04/I05 lede | `check:copy-index`, `check:cta-context` (the link is the affordance, the prose is not) | 1 sentence |
| R4 | `/chat` | none | I48 glosses | see §6.1 | 31 lines, priced above |
| R5 | `/past` | none | I49, I50, I51, I52 | `check:card-size`, `check:row-geometry`, `check:section-scope` | a `/past` row carries **no** `[data-event-card]` (the operator refused the card, **S147**/**D540**), so its fold price is taken by `design/grill/past-row-price.mjs`: 2 rows, 1,134 px @390, 0 of 2 rows below the 844 fold @measured 2026-12-02 |

**One measurement would change the ranking of R1–R3:** the fold position of each page's primary control before
and after the removals, with the same probe (`design/fold-answers.mjs`). A removal that does not move the
control is copy hygiene with no user-visible benefit; a removal that pulls `/dates`' RSVP control above the fold
at 320 px is worth a round on its own.

---

## 9. What this file does not decide

- **The merge, any push, any deploy** (**D42**, **D124**) — the operator's grant.
- **Whether an unsigned sentence ships** — `check:copy-index` reports it and **D461** forbids it; the signature
  is the operator's act, and MS63/MS64 stay blocked until it arrives.
- **The hero fold rule for Operator ToDo 44** — a gate change, priced by `design/fold-answers.mjs`, in its
  own letter.
- **The Facebook hue** (**D101**) and the **age-form stamp** (**D431**) — unchanged without a letter.
- **The gate-cost re-freeze** — awaits a run starting and ending at ≤ 6/16cpu (**D443**, **D503**).
- **Whether label-shaped facts enter the coverage floor** (§7) — the measurement is taken, the gate change is not.
  Reasoning in **D538**; parked in `PLAN.md` §Parked with its trigger.
