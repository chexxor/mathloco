# `docs/` — the router

**Read this first if you have just cloned the repo and want to know which of these pages still speaks.**

This is a router, not a re-organisation. Nothing here moved to make these four sections exist: a dated letter
stays where it was written, because provenance is worth more than a tidy tree — **54 tracked files outside `docs/`**
names **24** of the **26** dated letters this page routes @measured 2026-12-08 by the reach command at the foot of
this page, run over every dated-letter row the router itself routes (a subject cell whose path ends in a date), each
counted against `git ls-files`; the two no outside file names are `docs/ask-to-social-event-publisher-2026-12-08.md`
(landed this round, cited by nothing yet) and `docs/review-round-3-2026-11-15.md`, which is named only from inside
`docs/`. An earlier version of this line read **53** files over **23** letters @measured 2026-12-04; it was not
re-measured when the round-7 letters landed, and a router that miscounts its own corpus is the defect this page
exists to prevent, so the pair and its definition were re-taken in the same commit that added a letter. (`design/letter-claim-uniqueness.mjs` records the related method: which claims in those
letters carry a number found nowhere else in the tracked tree.) A
move would break every one of those citations and tell you nothing you could not write here in a row.

Four sections, and every tracked file under `docs/` appears in **exactly one** of them, as the first cell of
exactly one row. That is not a style rule: `npm run check:docs-routes` fails a file with no row, a row with no
file behind it, and a duplicated row. The three indexes divide the corpus between them — this page routes
everything except `docs/howto/` and `docs/adr/`, which carry their own indexes (`docs/howto/README.md`,
`docs/adr/README.md`); those two index pages are themselves routed here.

The reach column is the count of **tracked files outside `docs/`** that name the file, which is why
"archive" below does not mean "deleted": an archived letter is one that no longer tells you what to do, and a
live one is one a gate, a config file or a component still reads.

---

## 1. How-to — you are trying to do a thing

Procedures for an operation with a known start and end. Written for the person or agent who has to run it
this afternoon, not for somebody deciding what is true.

| File | Dated | What it answers | Superseded by | Cited by (tracked, outside `docs/`) |
|---|---|---|---|---|
| `docs/howto/README.md` | 2026-11-20 | The symptom → file index for the **16** operating runbooks (deploy and secrets, the Worker build pipeline, the edge-vs-artifact parity split, the Pages→Worker migration, D1 target and migrations, staging previews, the event feed and its ICS, the harvest cron, the domain cutover, Email Routing, research asks, design-round specimen measurement, rendered numbers, the handoff/compaction budgets). Its own table holds every runbook row; the two n8n scheduler runbooks left this tree with the scheduler on 2026-12-03 (**S158**, **D552**) and their row in the index now points at that workspace | — | 2 — `AGENTS.md` clock-in step 5, `scripts/check-tables.mjs` |

The **16** runbooks sit beside that index in `docs/howto/` — 17 tracked files with the index, counted from
`git ls-files docs/howto/` @measured 2026-12-08; the count this page carried until now (**14**, then **15**) was stale
down to the two scheduler runbooks that left with the n8n host on 2026-12-03 (**S158**, **D552**) and is corrected in
the same commit that adds `edge-vs-artifact-parity.md`. They were host-local until **S083**/**D456**; the page
that used to hold them no longer exists, so anything citing the old home is a stale pointer, not a file you
have not found yet.

One limitation, stated here so it is not discovered at 2am: a runbook written before the move sometimes names a
**host-local** path — a script under `.notes/bin/`, or a credential file under `.notes/` — which a fresh clone
does not have. Those lines name *where a thing lives*, never its value (**D456**), and the index rows that route
*to* one now say so in the row; a mention deeper in a runbook does not, so treat a `.notes/` path in this
quadrant as host-local by default and expect to write the tool yourself.

---

## 2. Reference — what the system promises

Contracts and durable decisions: the pages you read to check a fact, not to learn a procedure. Each one is
expensive to undo, which is why it is here rather than in a chat log.

| File | Dated | What it answers | Superseded by | Cited by (tracked, outside `docs/`) |
|---|---|---|---|---|
| `docs/spec/source-contract.md` | 2026-11-11 | Gate **G2**: what each source (Mobilizon, Meetup, Discord, the calendar feed) promises, what the site may say about it, and what it may never derive. Stage S2 exists because this file exists. Since **MS42** it owns the *page-facing* half only — who writes the snapshot moved to the row below | — | 6 @measured 2026-11-23 by `git grep -l source-contract -- . ':!docs'` — `AGENTS.md`, `MILESTONES.md`, `scripts/check-docs-routes.mjs`, `scripts/check-tables.mjs`, `design/audit-references.mjs`, `src/lib/rsvp.mjs` |
| `docs/spec/event-data-handoff.md` | 2026-11-23 | Who writes `data/events.json` now, and what this repo may and may not do about it: the one path, the branch policy (`staging` while it is being tested, `main` once it works), the shape and stamp rules this repo's gate holds, the vendored fixtures run as a differential gate (`check:handoff`), and what to do when a check goes red with no harvester to run | — | **21** @measured 2026-12-03 by `git grep -l event-data-handoff -- . ':!docs'` — incl. `scripts/check-ics.mjs`, `scripts/check-handoff.mjs`, `scripts/check-rsvp.mjs`, `scripts/check-rsvp-page.mjs`, `scripts/gate-run.mjs`, `src/lib/rsvp.mjs`, `src/lib/ics.mjs`, `design/render-gate-selftest.mjs`, `MILESTONES.md`. The **19** of 2026-11-23 included `integrations/mobilizon-cadence/README.md`; the subtree left the tree on 2026-12-03 (**S158**, **D552**) and four more files have cited this contract since |
| `docs/threat-model.md` | 2026-12-07 | **Gate G3**: every credential this rig holds — where it lives, whether this seat can use it, what it can reach, how to rotate it — and the rule that no credential is minted, held or sent before this file names it. `npm run check:threat-model` (+ `:selftest`, **10 cases, 0 wrong** @measured 2026-12-07) holds it in `verify:rig` (**S206**, **D601**) | — | 3 @measured 2026-12-07 by `git grep -l docs/threat-model -- . ':!docs'` — `AGENTS.md`, `MILESTONES.md`, `scripts/check-plan.mjs` |
| `docs/adr/README.md` | 2026-11-19 | Which rulings are **ADRs** rather than log lines: the three-part admission test, and the twelve numbered records with the `D###`/`S###` they project | — | 4 — `DECISIONS.index.md`, `MILESTONES.md`, `design/README.md`, `scripts/check-tables.mjs` |
| `docs/adr/0001-deploy-target-workers.md` | 2026-11-19 | Why the deploy target is a Worker and not Pages, what the apex cutover retired, and what would reopen it. This file is what satisfies **G4**'s named `docs/adr/0001-*` | — | 2 — `MILESTONES.md`, `wrangler.toml` |

Seven further ADRs are numbered in that index and **not yet written**; they are the debts, and `AGENTS.md` §Gates
lists the two whose absence is load-bearing for a stage. The older roadmap assumed this directory would hold
two `docs/spec/` files: it holds **two** as of 2026-11-23 — `source-contract.md` and the new
`event-data-handoff.md`. **G3**'s threat model was unwritten until 2026-12-07: it is `docs/threat-model.md`,
routed in the table above, and `check:threat-model` is what makes "the file that proves the gate" a fact a
clone can check rather than a promise in a table (**S206**, **D601**), so a row count here is not a count of the
plan's debts.

---

## 3. Explanation — why it went this way, and what the answer was

Letters: an outside read, this tree's answer to it, and the rulings that closed it. Read these to understand
why an artifact is shaped the way it is — and to find the ruling a decline rests on.

| File | Dated | What it answers | Superseded by | Cited by (tracked, outside `docs/`) |
|---|---|---|---|---|
| `docs/reply-to-the-design-read-2026-11-14.md` | 2026-11-14 | The answer to the first commissioned design read of `/`, `/schedule` and `/events.ics` — five of its claims flagged `[check]`, every one measured here | — (the read it answers is not in this tree) | 2 — `MILESTONES.md`, `design/audit-references.mjs` |
| `docs/reply-to-the-design-read-2026-11-14b.md` | 2026-11-14 | Item-by-item verdict on the second read: already shipped / false / contradicts a ruling / accept | — | 2 — `design/css-utility-exemptions.json` (it is the reason an exemption exists), `design/audit-references.mjs` |
| `docs/reply-to-the-design-read-2026-11-15.md` | 2026-11-15 | The round-3 read answered item by item, and the first place the two surfaces — what staging serves vs what this tree builds — are held apart | — | 2 — `MILESTONES.md`, `design/grill/axe-run.js` |
| `docs/rulings-round-4-2026-11-16.md` | 2026-11-16 | **The operator's rulings R1–R9** on the round-4 asks, plus the five sentences of the brief withdrawn. Decisions, not measurements | — | 2 — `DECISIONS.index.md`, `MILESTONES.md` |
| `docs/reply-to-the-communication-review-round-6-2026-11-16.md` | 2026-11-17 | The round-6 communication letter answered once per item, with the gate that now holds each one, and §4 listing the sentences that shipped as the **operator's draft** rather than as a grounded fact | — | 9 — incl. `scripts/check-content.mjs`, `src/content.json`, `src/components/Schedule.astro` |
| `docs/reply-to-the-communication-review-round-7-2026-11-18.md` | 2026-11-18 | The round-7 answer: landed / landed with a gate change / took the letter's own alternative / declined with evidence — each decline carrying the ruling that holds it and the command that shows the ruling is still true | — | 6 — incl. `src/content.json`, `design/review-round-8-census.mjs` |
| `docs/reply-to-the-communication-review-round-8-2026-11-18.md` | 2026-11-18 | The round-8 copy answer, keyed to the census's own row ids so "every item answered exactly once" is an instrument's reading and not a sentence; §4 names the draft slots that stay ungrounded | — | 7 — incl. `scripts/check-copy-contract.mjs`, `src/content.json`, `.agents/skills/copy-vision/SKILL.md` |
| `docs/the-authors-vision-2026-11-19.md` | 2026-11-19 | What the club's own author means when they say the site is for someone: the only place a section's reader, goal and register get ruled. `npm run check:copy-contract` reads it | — (status is still `unsent`: five slots are empty, which is why **MS39** is open) | 8 — incl. `design/copy-contract.json`, `DESIGN.md`, `src/components/WhyJoinUs.astro` |
| `docs/research/discord-invite-ux-2026-11-20.md` | 2026-11-20 | Retrieved answers to "how should this site send a stranger to the club's Discord": what an invite asks of a visitor and what Discord's own web embed publishes (presence, so it is refused here), what WCAG requires of a link's purpose, what four comparable projects do, and the count of calls to action the CTA rule has to cover. Every claim carries its passage or its command | — | 0 @measured 2026-11-20 by the reach probe at the foot of this page — it rises when the CTA idiom and its gate cite it |
| `docs/nycresistor-practices-2026-12-03.md` | 2026-12-03 | **The full inventory, one row per practice, each with a measured price, a gate and a decider.** Twelve practices of a comparable volunteer-run club (NYC Resistor, a member-run makerspace) — nav lockup, tagline, feed-shaped home, closing-block facts, code of conduct, location & directions, upcoming events, categories/authors, pagination, images, contact, membership — every figure taken from saved bytes and the same anatomy probe on both trees (`design/nycresistor-inventory.mjs`). §3 sorts them: four practices we already beat, four cheap and ahead of us, three that need infrastructure this rig does not have. **MS45** §B and §D point at it | supersedes `docs/nycresistor-comparison-2026-11-28.md` as instruction (its six-row tick-list is the subset of this inventory; its blind-reader question numbers are carried here) | 0 @measured 2026-12-03 by the reach probe at the foot of this page — it rises when the operator ticks an item |
| `docs/nycresistor-comparison-2026-11-28.md` | 2026-11-28 | **The first pass at the same comparison**: three fetched pages, the nav row at 1240 and 320, a blind reader's 96 numbered questions, and the six-row tick-list that MS45 §B and §D point at. Still the place the reader quotes (Q4, Q5, Q44, Q76, Q77, Q79, Q82) come from | `docs/nycresistor-practices-2026-12-03.md` — 12 practices, 8 fetched pages, every figure re-taken | 0 @measured 2026-11-28 by the reach probe at the foot of this page — it rises when the operator ticks an item |
| `docs/past-surface-plan-2026-11-30.md` | 2026-11-30 | **A priced plan, not a build.** What a stranger actually asks the three dated surfaces (round-3 persona run: 47 questions, union A:42 B:3 C:2 X:0, 21 grader disagreements, `/past`'s seven questions all pile A), what `/past` measurably is today (2 rows, `closedOff` = 3 printed only in the empty state, `noindex,nofollow`, absent from the sitemap, 976 px at 1240 — the shortest page on the site), what four comparable clubs do with a past page, and then eight items each with its **price, its gate and its decider**. §6 prices the two recency routes: a host-written recap (no new binding) against recording + transcribing + summarising on Workers AI (a 2 h meeting ≈ 4,937 whisper neurons against the 10,000/day Free allocation — the arithmetic fits, the R2 binding fence, the unwritten G3 threat model, consent and the $5/month Workers Paid floor do not). **MS55**'s exit artifact | — (supersedes nothing; it is the document **MS55** names as its exit) | 0 @measured 2026-11-30 by the reach probe at the foot of this page — it rises when the operator ticks an item |
| `docs/copy-index-plan-2026-11-30.md` | 2026-11-30 | **The map of what the site says, and who owns it.** 57 intents, each with the one page that owns it, the verbatim sentences carrying it and the ruling that decided the ownership; the **17** ideas stated on more than one route with the ruling that keeps or removes each carry; the **5** ideas a reader needs that no page states, drafted for signature; and the two accepted copy batches priced in pixels and **shipped** — the 31 `/chat` topic glosses at **+972 px at 390** with **0 fold-visible rows lost**, and the `/past` rows measured on the shipped page at **1,134 px @390, 0 of 2 rows below the 844 fold** @measured 2026-12-02 by `node design/grill/past-row-price.mjs`. §7 counts what the sentence floor cannot see and §7.1 records the narrow label detector that now covers the date and venue lines. The evidence is generated by `design/copy-index.mjs` from the built artifact and enforced by `npm run check:copy-index`. **MS57–MS66**'s exit artifact | — (supersedes nothing; it deepens `docs/communication-read-2026-11-15.md`'s "what the site spends twice" from a read into a record) | 0 @measured 2026-12-01 by the reach probe at the foot of this page — it rises the day a rewrite round cites it |
| `docs/chat-buckets-plan-2026-11-30.md` | 2026-11-30 | **The written half of MS54.** The 31 signed topics classified by what a reader can do with them (13 open problems / 14 ideas under reading / 3 tools being learned / 1 wider-field), the round-4 `/chat`-only fresh-reader run (103 questions; **2** of them are about how the list is organised, **31** are "what does this bare title mean", **18** are "is it a link"), and the five bucket options ranked with cost, coverage and decider. Nothing renders until the operator names the buckets (**D465**) | — (supersedes nothing; it is the document **MS54** names as its written artifact) | 0 @measured 2026-11-30 by the reach probe at the foot of this page — it rises the day a bucket ships |
| `docs/calendar-degradation-demo-2026-12-02.md` | 2026-12-02, regenerated 2026-12-03 | **The demo behind the operator's merge condition**: all 17 calendar states (6 clock, 11 data) painted on `/`, `/dates`, `/past` and `/events.ics`; the defect the sweep found — a snapshot row dated `2026-13-45` printed `Feb 14` on `/dates` and `20261345T180000` in the feed, and a row with `start: null` failed the whole build — the guard (`calendarDate`, one round-trip validator), the gate (`check:calendar-degradation`: 6 clocks, 3 surfaces, 0 findings) with its **19 cases + 8 guard assertions, 0 wrong** @measured 2026-12-03, and the state's answer blocks (2 on `/`, 4 on `/dates`, 5–6 on `/past`) with where each sits against the 844 fold | — (answers the operator's 2026-12-02 ruling **S152**, extended by the 2026-12-03 ruling **S156**) | 0 @measured 2026-12-02 by the reach probe at the foot of this page — it rises when a milestone row cites it |
| `docs/conduct-draft-2026-12-04.md` | 2026-12-04 | **The conduct text MS75 is waiting for, drafted and unsigned.** ACM model student-chapter bylaws **Article IX** quoted verbatim with **Article III cl. 3** beside it @retrieved 2026-12-04 from `https://www.acm.org/binaries/content/assets/chapters/chapter-in-a-box_student.pdf`; four sections in the club's register for the `first-visitor` reader, each tied to the `src/content.json` slot that grounds it, each ungrounded slot left as a bracketed question; the four questions only the club can answer; and the price of every surface the text could occupy — chrome **629 / 556 / 524 px**, the band link that reaches it **+32 px at every width**, a fifth nav label **59 px over** the 320 floor. **D567** (draft it, do not ship it) and **D568** (how it is reached) | — (supersedes nothing; it is the raw material **MS75**'s resume trigger names) | 2 @measured 2026-12-04 by the reach probe at the foot of this page — `MILESTONES.md`, `DECISIONS.index.md`; it rises when a page ships |
| `docs/render-truth-round-6-2026-12-05.md` | 2026-12-05 | **MS76's register: fourteen defects quoted out of the rendered bytes, and the detector that now holds each.** The premise is one sentence — a defect that lives only in the rendered artifact is invisible to every gate that reads `src/` — so the table gives each defect's artifact quote, the command that reproduced it at tip `98d78ab`, the gate that catches it and that gate's own selftest count (**9 / 6 / 9 / 14 / 8** cases for the five new gates, **13 / 17 / 58 / 22 / 11** for the four extended ones), the one item that **did not reproduce** (F13, the cadence sentence, already ruled sole-surface by **I07**/**R7**), the plate-ratio probe F8 parks with the operator, the gate that was **retired rather than silenced** (`check:rsvp-preference`, **S189**/**D584**), and what the round deliberately did not gate: colour, type scale, spacing, plate widths, copy quality | — (supersedes nothing; it is the document **MS76**'s exit names) | 1 @measured 2026-12-05 by the reach probe at the foot of this page (`git grep -l -- "docs/render-truth-round-6-2026-12-05.md" \| grep -v '^docs/' \| wc -l`, `MILESTONES.md`) |
| `docs/priced-asks-2026-12-07.md` | 2026-12-07 | **MS28's ledger: every parked ask re-measured against the artifact this round ships.** The new `check:plan` rule **13** (**S198**, **D593**) — a parked price must name the probe that printed it and the date it was printed, and a stamp older than 60 days fails the row, with **27 plantings** in its selftest (**24** of them rule 13's, **3** rule 14's, **S206**). The four asks whose numbers moved (the fold control, the phone band, the 768/1024 flip, the nav chip), the one whose premise is false (a card's height is its content, so the copy lane has no headroom to fit a sentence into), the two asks found and parked with their triggers (**41,393 gzip** of template comments and the ceiling's two denominators), and the four probes that were measuring a page before it had settled @measured 2026-12-07 | — (supersedes nothing; it re-prices `PLAN.md` §Parked) | 1 @measured 2026-12-07 by `git grep -l -- "docs/priced-asks-2026-12-07.md" \| grep -v '^docs/' \| wc -l` (`MILESTONES.md`) — it rises when the operator answers an ask |
| `docs/ask-to-social-event-publisher-2026-11-23.md` | 2026-11-23 | **An ask, drafted and not yet sent.** To the author of `chexxor/social-event-publisher`: (1) one handoff commit of `data/events.json` onto `staging` **before 2026-12-05**, and (2) their real run cadence — does a run that finds no change still write a commit and a new stamp? The date arrives as the gate's own printed line plus the two plantings that pin its edge, not as a preference; the letter also states what this repo will *not* do about it (no hand-edited stamp, no deleted row, no invented field, no edit in their tree), the dated hatch it will set instead, and how to answer. **`status: unsent` — sending it is the operator's act** (**D475**). Its §1 deadline passed with no commit and its §5 fallback landed as §5 said it would (the hatch in `data/events.json`, committed at `ef22987`, expiring 2026-12-26); the follow-up is the row below | — | 1 @measured 2026-11-23 by the reach probe at the foot of this page (`DECISIONS.index.md`, from **D475**'s heading) |
| `docs/ask-to-social-event-publisher-2026-12-08.md` | 2026-12-08 | **Ask 2, drafted and not yet sent** (MS81 **A16**). One ask and two questions, every number read off `npm run check:ics` and the built `dist/client/events.ics` @measured 2026-12-08: a handoff commit **before 2026-12-26**, the date the hatch already in `data/events.json` expires (the harvest stamp is **25 days** old against a **21**-day window, and `check:ics` rides `verify`, which the deploy scripts run first); the **two** `STATUS:CANCELLED` rows the feed does publish — UIDs `76a29f38-e8f3-46a3-ab36-3009d69afe65` (`SEQUENCE:1`, `DTSTAMP 20261113T170533Z`) and `1605e0e6-aff0-46df-b342-a2e2a19af6e0` (`SEQUENCE:2`, same stamp), both now past dates this repo refuses to delete (**D72**, **D238**) — and whether your harvest carries a finished cancellation or retires it; the third cancelled row **this repo holds back** under **D318** (`99df9996…`, superseded by the live `649bf59a…` for the same 2026-11-21 slot) and the ghost `UID` RFC 5545 §3.8.1.9 says a subscriber is left holding; and the `X-WR-CALDESC` range "Nov 7, 2026 through Dec 19, 2026" (**D371**, **S185**, **D580**) whose **first date is one of those cancellations** — named, not fixed, because a season or rhythm claim outside `/dates` collides with the operator's closed **MS74**/**S164**/**D559** sole-surface ruling and `check:copy-index`'s R7 is the detector. Says plainly what this repo will not do (no hand-edited stamp, no deleted row, no invented field, no cadence claim off `/dates`, no second hatch without a ruling) and how each answer lands here. **`status: unsent` — sending it is the operator's act** (**D42**, **D124**) | — | 0 @measured 2026-12-08 — nothing tracked outside `docs/` names it yet; `docs/spec/event-data-handoff.md` is where an answer would land |
| `docs/brief-round-13-2026-12-11.md` | 2026-12-11 | **The round-13 critique (the horizontal-axis finding), verbatim**: the read that the site "was designed as a single column and then rendered into a 1192px monitor, centred, with nothing changed", with the two-token layout ask (§2), the wide-object table (§3), the per-route work (§4) and the five gates (§5). This tree's answer is the disposition — most per-route claims are stale against rounds 9-12, and the live work was the two tokens (D637), the fill/measure-scope gates and their task-5 refinement (D638/D639), and the §3 widening; the brief's own numbers are checked against the tree, not assumed | — (supersedes nothing; it is the read this round dispositions) | 4 @measured 2026-12-11 by the reach probe — `design/fill-measure.js`, `design/fill-survey.mjs`, `design/token-usage-allowlist.json`, `src/styles/global.css` |

The design-round replies stay here rather than in the archive because live config still names them — an
exemption file and a probe cite them as their reason — even though the design round itself closed at **MS15**
and `DESIGN.md` is now the authority on every value that came out of it.

---

## 4. Archive — dated record, superseded as instruction

These still matter as evidence of what was claimed and decided; they no longer tell you what to do. A row in
this section is grounded in the corpus's own words, not in a reader's opinion — where a letter says it is
superseded, that is what the row says.

| File | Dated | What it answers | Superseded by | Cited by (tracked, outside `docs/`) |
|---|---|---|---|---|
| `docs/design-critique-2026-11-14.md` | 2026-11-14 | The second external design read of `staging.matheapolis.com`, verbatim: the design intent it argued for, before this tree had a token file | `docs/review-round-3-2026-11-15.md` — which states it in its own header ("Supersedes round-2 spec"). Still load-bearing as the provenance of the palette: `DESIGN.md`, `src/styles/global.css` and `design/grill/palette-remap.mjs` name it | 3 |
| `docs/review-round-3-2026-11-15.md` | 2026-11-15 | The round-3 remediation spec, preserved verbatim including two formatting slips in the received text, so its claims can be checked rather than remembered | answered item by item by `docs/reply-to-the-design-read-2026-11-15.md` | 0 |
| `docs/prompt-to-the-research-agent-2026-11-15.md` | 2026-11-15 | The round-4 brief's ungroundable half: nine asks this tree could not satisfy by itself | `docs/rulings-round-4-2026-11-16.md` — its own first blockquote says **do not send this file to the research agent**, and maps asks 1–9 to R1–R9 | 1 |
| `docs/communication-read-2026-11-15.md` | 2026-11-15 | Round 5, this seat's own read of **what the site communicates**: what each page spends on, what it spends twice, what a visitor asks that goes unanswered | two of its sections say "Superseded 2026-11-16" in the row itself; as an instruction the round was replaced by `docs/communication-review-round-6-2026-11-16.md` and the answer to it | 2 |
| `docs/communication-review-round-6-2026-11-16.md` | 2026-11-16 | The external communication-science review (round 6), verbatim, and the authority that round worked against | answered by `docs/reply-to-the-communication-review-round-6-2026-11-16.md`; **MS32** closed the round | 2 |
| `docs/communication-review-round-7-2026-11-18.md` | 2026-11-18 | The external communication-science review (round 7), verbatim, blockquoted so its counts stay the reviewer's numbers | answered by `docs/reply-to-the-communication-review-round-7-2026-11-18.md`; **MS35** closed the round | 2 |
| `docs/communication-review-round-8-2026-11-18.md` | 2026-11-18 | The critiquer agent's round-8 copy letter, verbatim and blockquoted | answered by `docs/reply-to-the-communication-review-round-8-2026-11-18.md`; **MS37** closed the round — but the census and the copy gate still key off its row ids, which is why its reach is the highest of this section | 6 |

---

## Adding a row, and what the gate does

- A new `docs/*.md` needs a row in **this** page, in the section it belongs to; a new runbook needs a row in
  `docs/howto/README.md`; a new ADR needs a row in `docs/adr/README.md` and a number that has never been used.
- The first cell of the row is the path, in backticks. That cell is what `npm run check:docs-routes` counts as
  the row's subject — which is why a path may also appear in another row's **Superseded by** cell without
  counting twice.
- Every row carries a date and says what the file answers. A row that cannot answer "what would I come here
  to find?" is a row that will be wrong in a month.
- `Superseded by` is filled only from the corpus: the letter says so, a later letter says so, or the milestone
  row closed the round. Never from a reader's judgment about whether a round looks finished.

**Reach probe** @measured 2026-11-20 by
`git grep -l -- "docs/<file>.md" | grep -v '^docs/' | wc -l` — tracked files only, so `dist/`, `.ai-work/` and
the gitignored host-local plan are excluded by construction (a whole-tree grep for these same letters returns
**18,405** files, **12,014** of them session echoes; that number is a trap, and the pitfall row naming it is in
the plan's register).
