# `/chat` buckets: the written list, the measurement, and the one thing you have to decide

**MS54's exit artifact.** The milestone's gate is "a written bucket list with a **named operator
ratification** before any topic renders". This file is the written half. Nothing renders until you
name the buckets (**D465**). Everything below is a count from a command on this tree or a passage
from a round record, dated.

Written 2026-11-30 on `staging`. It answers the question `.notes/NEXT.md` has carried for two
sessions as the ranking-changer: *how many `/chat` questions a visitor asks about what kind of thing
the club talks about.*

---

## 1. What the archive actually holds

`node -e` over `data/discord-threads.json` @measured 2026-11-30 (Linux native, Node 24.22.1):

| | |
|---|---|
| topics | **31**, every one `status: approved` and `approvedBy: operator` |
| evidence entries | **52** — each a pointer (channel id, channel kind, channel name, date, message ids), never prose |
| evidence date range | **2024-12-07 → 2026-11-12** |
| distinct evidence channels | **13** |
| aliases per topic | **2.16** on average (67 total) — model output, kept out of built bytes by **D461** |
| anchors in the rendered `/chat` | **11**; the 31 topic rows carry **0** |

Rendered by `npm run render:snapshot` into `.design/rendered/chat.html` @measured 2026-11-30. The
section is one h2, "What the club is pulling on", a count sentence, and a two-column `<ul>` of 31 bare
titles (`src/components/ThreadArchive.astro`, **S088**, **D465**).

## 2. The measurement: a blind reader on `/chat` alone

Round 4 is the first fresh-reader round run on **one route**, so the numbers are about this page and
not an average over six. Instruments per **S135**/**D519**; records in
`design/fresh-reader/round-4/`.

| step | command | result @measured 2026-11-30 |
|---|---|---|
| capture | `node design/fresh-reader/capture.mjs --round=4 --routes /chat` | 2 page × width cells, 11 pngs (9 handed), 1 word file, 6.1 s; heights 2429 px @1240, 3061 px @390 |
| pass | `node design/fresh-reader/pass.mjs --round=4` | exit 0, 277.0 s, **103** numbered questions |
| blind grade | `node design/fresh-reader/grade.mjs --round=4` | exit 0, 308.0 s, 103/103 graded — A:70 B:20 C:7 X:6 |
| delegate grade + union | `… --union-only --round=4` | **A:93 B:5 C:5 X:0**, 27 disagreements |
| coverage | `node design/fresh-reader/check-report-coverage.mjs --round=4` | exit 0: 103 questions, 103 verbatim quotes |

Counting the 103 questions by subject (`node .design/round4-census.mjs`, gitignored scratch,
@measured 2026-11-30):

| subject | count | which questions |
|---|---|---|
| "what does this bare topic title mean" | **31** | Q23–Q53 — one per topic |
| "is this a link, what does tapping it do" | **18** | Q1, 2, 4, 10, 11, 14, 18, 19, 55, 66, 68, 71, 73, 74, 86, 98, 99, 103 |
| joining, Discord, the bot, the summary | 18 | Q5, 8, 9, 12, 13, 16, 17, 20, 21, 60–65, 75, 76, 100 |
| club facts in the footer band | 11 | Q54, 87–92, 94–96, 102 |
| the provenance stamp | 6 | Q77, 78, 81, 83, 93, 97 |
| the calendar feed | 5 | Q3, 67, 72, 84, 85 |
| the line-art figure and its caption | 4 | Q56–59 |
| **how the list is organised and labelled** | **2** | Q15, Q22 |
| other | 8 | Q6, 7, 69, 70, 79, 80, 82, 101 |

The two questions buckets would answer are Q15 ("what does the heading 'What the club is pulling on'
mean — are these topics, discussions, or unread messages?") and Q22 ("does the number 'Thirty-one'
mean unread?"). Both are pile A: the page could answer them itself.

**The finding, stated plainly:** buckets answer **2 of 103**. The **31 bare titles plus the 18
"is it a link" questions — 49 of 103 — are the larger defect, and grouping does not touch them.**
Every one of the 31 rows is a topic name the reader has never heard, with no anchor, no date, no
gloss, no destination.

## 3. The derived buckets

Classifying every topic by **what a reader can do with it** accounts for all 31 with none left over
@measured 2026-11-30 over `data/discord-threads.json`:

| bucket | topics | evidence span |
|---|---|---|
| **(a)** an open problem the club is working on | 13 | 2025-02-07 → 2026-11-12 |
| **(b)** an idea the club is reading and arguing about | 14 | 2024-12-07 → 2026-03-29 |
| **(c)** a tool the club is learning | 3 | 2025-02-15 → 2025-11-22 |
| **(d)** where the club sits in the wider field | 1 | 2026-11-12 |

**(a) — 13.** Gambler's ruin with draws; Unknown faces on a die using generating functions; Stars and
bars counting for ice cream cones; Ramsey number R(3,3) and monochromatic triangles; Exact covering of
planar points by unit disks; Covering points with circle packings; Framing a circle without its
center; Numbers built from repeated digit blocks; Repeated digit blocks and geometric series; Position
jitter in airline flight trackers; Visualizing task graphs with few crossings; Voronoi diagrams for
graph layout; Quantum Latin squares and Euler's officers.

**(b) — 14.** Arrow's theorem and voting methods; Commutative hyperoperations and hyperlogarithms;
Constructive foundations of hyperreal numbers; Frobenius theorem on division algebras; Generating
function techniques in combinatorics; Generating functions and binary representations; Lambda calculus
and interaction nets; Lambda calculus booleans as power towers; Linear logic and proof polarity;
Pigeonhole principle in proofs; Polynomials versus power series; Roots of unity and complex domains;
Substitution in probabilistic type theory; Transcendental numbers and branches of roots.

**(c) — 3.** Learning OCaml and functional programming; Type systems for proof assistants; Verified
compilers and the F\* proof assistant.

**(d) — 1.** Professional societies for mathematics and computing.

Bucket **(a)** is the only one whose members share a verb: each names something the club is *trying to
solve*. That is what makes it a heading rather than a label.

## 4. The options, ranked

| option | what it costs | what it fixes | who decides |
|---|---|---|---|
| **1. Four buckets, (d) merged into (c)** | 3 headings; hierarchy without a one-child heading | Q15, Q22 — 2 of 103 | operator |
| **2. Four buckets as derived** | 4 headings | same 2, plus a category for the field | operator |
| **3. Two buckets: problems / everything else** | 2 headings | the same 2, coarser | operator |
| **4. No buckets — the alphabetical list as shipped** | zero markup, zero new gate | nothing | operator |
| **5. Titles made meaningful (gloss or destination per topic)** | authoring or linking 31 rows | 49 of 103 | operator, and it needs a ruling first |

**Recommendation: option 1, and treat it as half the fix.** A one-topic heading reads as a mistake, not
a category, so merge (d) into (c). Four buckets is defensible; three is cleaner; two loses the
problems/everything-else distinction that makes (a) worth having at all.

Then say plainly what buckets do **not** do: they make the list scannable, they do not make a title
mean anything. Option 5 is the one that answers 49 questions, and it is currently blocked by
**D461** — a printed name may carry no handle, link or id, and `ThreadArchive.astro`'s own comment
records why an agent-written gloss was refused: it would put an unreviewed sentence beside a reviewed
one. So option 5 needs either (i) an operator-authored gloss per topic, signed the way the topics are
signed, or (ii) a destination — a link from each topic to something the reader can open.

**Access needed for any of these:** a ruling. No credentials, no binding, no new Cloudflare resource.

## 5. The question, in one line

Answer with a letter: **1** (three buckets, field merged into tools), **2** (four as derived),
**3** (two), **4** (leave it), or **5** (author glosses / add destinations — say which of the two).

**Resume trigger for MS54** (**D465**): your letter naming the buckets. Once it lands, the delegate
derives the groups from `data/discord-threads.json` in one module the gate reads — never a list typed
into markup (**D173**) — and `check:thread-topics:dist`, `check:copy-contract`, `check:outline` and
`check:section-scope` are re-derived to hold it (**D479**), each with its own planting (**D282**).

## 6. The answer, and what it cost (added 2026-11-30, after the letter)

**The operator ratified option 1 on 2026-11-30** — three buckets, the one-topic wider-field bucket merged into
the tools bucket (**D465** answered, recorded as **D522**). That is the ratification MS54's gate required before
any topic rendered, and it is held as data, not as prose: `data/thread-groups.json` carries
`ratifiedBy`, `ratifiedOn` and `ratifiedAs`, and `npm run check:thread-groups` reports `ratification-unstated`
if either field is deleted @measured 2026-11-30 by that gate's selftest (**15 cases, 0 wrong**).

**What shipped.** `src/lib/thread-groups.mjs` derives the groups from that record; `ThreadArchive.astro` prints
what the module returns; `scripts/check-thread-groups.mjs` re-derives the same groups from the record and the
signed archive and compares them with the built page (**D238**, **D173**). Three readers, one definition.
**3 buckets — 13 / 14 / 4 topics, 0 ungrouped, 31 published** @measured 2026-11-30 by `npm run check:thread-groups`.
A published topic the record places in no bucket is **not dropped**: it renders last, ungrouped, and the gate
fails the ship step (**D461** — a signed topic publishes).

**The pixel price, measured before shipping rather than after.** Same probe on the grouped build and on the
build with the grouping reverted @measured 2026-11-30 by
`node design/grill/dist-measure.mjs dist/client /chat design/grill/bucket-heads-measure.js 390 844` (Linux native,
Firefox headless):

| viewport | page, flat | page, grouped | cost | topic rows unchanged |
|---|---|---|---|---|
| 390x844 | 3,302px | 3,574px | **+272px** (8.2%) | 1,848px |
| 1240x1400 | 2,458px | 2,670px | **+212px** (8.6%) | 1,185.5px |

Every extra pixel is a heading, a count label or the `mt-8` between groups — the rows themselves did not move.
At 390 the third heading wraps to two lines (56px) where the other two take 28px each; shortening it to
"Tools and communities" would save 28px, which is a copy decision the operator can make in one edit to
`data/thread-groups.json` — the gate reads the name from the record, so no component change is needed.

**What this section does not settle:** option 5 (a gloss or a destination per topic), which round 4 says is the
half that answers 49 of the 103 questions, and which still needs a ruling before it can be built (**D461**).

**What this document does not decide:** the bucket names themselves (yours, **D465**); the Facebook
hue (**D101**); the age-form stamp, refused (**D431**); the calendar/publisher clock, parked
(**D475**); `/past` items 2 and 3 (`docs/past-surface-plan-2026-11-30.md`); the merge and every push
(**D42**, **D124**).
