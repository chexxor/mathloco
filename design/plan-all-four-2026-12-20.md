# Plan for options A–D — privacy, accessibility/math, vision letter, merge chain

Compiled 2026-12-20 (Linux native), branch `feat/r1-nav-floor`. This plan was
written **before** any research or implementation on the four options below,
as the goal requires. It supersedes the sequencing sketch in
`design/research-plan-2026-12-20.md` §6 only in that it commits to doing all
four in one goal, as far as delegate authority allows. Topic 1 (event-data
truth / calendar semantics / federation) remains excluded, for the reason
recorded there. Nothing in this plan changes `PLAN.md`, milestones, skills,
gates, copy, tokens, or markup.

## A. Privacy & consent research round (Topic 2)

- **Scope:** research only, in the inherited method (one section per named
  professional/educator source, author/role/credibility, URL, date consulted
  ≥2026-12-20; HONOURS / VIOLATES / UNMEASURED verdicts backed by named
  gates/probes/files; ranked follow-ups). No privacy statement, harvest
  change, or gate change in this round.
- **Decisions it could flip:** `/chat` topic publication and retention;
  headcount withholding (D265); proof figures; a privacy statement route.
- **Measurements first, before any source is consulted:** dist byte census
  for usernames/message ids/quoted text; retention inventory of tracked
  history carrying harvested identifiers; proof-figure inventory with
  snapshot/date/gate (`check:proof-line`, `check:rsvp-page` rule 8).
- **Operator decisions required:** is a privacy statement in scope at all?
  (before implementation only — the research round needs no decision.)
- **Exit criteria:** tracked research file
  `design/research-privacy-2026-12-20.md` passing the §Method shape; every
  lesson verdict-backed; follow-ups ranked with ranking-changing
  measurements; zero implementation.

## B. Accessibility & mathematics-typography research round (Topic 3)

- **Scope:** research only, same method. Includes a screen-reader pass and a
  WCAG 2.2 AA verdict per criterion. No type-ramp, notation, focus-order, or
  320px-floor change in this round.
- **Decisions it could flip:** type ramp/leading (inherited §E3/E4),
  notation form, focus/skip structure, the 320px floor's status.
- **Measurements first:** notation census (`src/` grep for KaTeX/MathML/TeX);
  leading-ratio probe over `global.css:231-276`; WCAG 2.2 audit seeded by
  `check:contrast`, `check:reduced-motion`, `check:render:dist`.
- **Operator decisions required:** screen-reader pass on staging or on
  `dist/` only (before the pass is run); notation decision (paint / never
  paint / paint only as text) after the round, not before.
- **Exit criteria:** tracked research file
  `design/research-accessibility-math-2026-12-20.md`; screen-reader pass
  recorded with tool and date, or honestly marked UNMEASURED with the
  missing instrument named; notation decision written for the operator.

## C. Vision-letter unblocking (Topic 4, preparation only)

- **Scope:** delegate preparation only. No Topic 4 research, no answers
  written in the operator's voice, no change to
  `docs/the-authors-vision-2026-11-19.md`.
- **Work:** inventory the six bracketed slots (Q2 for `/` and `/dates`,
  Q4's three sentences, Q5's one sentence — counted at plan time by
  `grep -n '\[[^]]*\]' docs/the-authors-vision-2026-11-19.md`); prepare a
  brief per question with the delegate's recommendation and pros/cons, in
  the same answer-form style as the rest of this repo; record the
  dependency: MS39 stays `paused` until the letter reads `status: sent`.
- **Operator decisions required:** the six bracketed answers themselves.
  This task ends when the briefs are ready for the operator to answer.
- **Exit criteria:** tracked brief document
  `docs/brief-vision-letter-2026-12-20.md`; letter byte-identical to its
  pre-task state (prove by `git diff` on the letter path only).

## D. Merge chain & linter zero

- **Scope:** (i) prepare and review the landing of `feat/r1-nav-floor`
  into `staging`; (ii) resolve all 11 current `verify` yellows to 0 warn.
- **Linter scope, measured at plan time:** the 11 warns are findings in
  yellow-tier gates, not clean passes: `check:tonal-mass` (instrument-blind:
  walker read 1 band across ruled routes), `check:prose-repeat` (I29
  `declared-route-paints-nothing`), `check:copy-contract`
  (section-uncontracted "The next date is past the window this page shows."
  and hollow-count-worse), `check:copy-index` (12 stale rows), and
  `check:section-scope` / `check:cta-duplicates:selftest`. Each yellow must
  be fixed in-tree or ruled with a named waiver carrying a named trigger —
  never auto-waived. Regenerating `design/copy-index.json` via
  `node design/copy-index.mjs` is a mechanical fix; the uncontracted section
  and hollow sentence require a copy-contract row decision.
- **Operator decisions required:** the merge word for `feat/r1-nav-floor`
  into `staging`; the push grant for `staging` (D674: pushing `staging`
  auto-deploys — the operator runs the push, the delegate does not); every
  `main` merge and production deploy (D42, D124); any waiver ruling.
- **Exit criteria:** `npm run verify` at the tip reports 0 failed and
  0 warn; merge chain staged and reviewed with the operator's decisions
  recorded; no delegate push, no `main` merge, no deploy.

## Sequencing

1. This plan (done first, by construction).
2. A (privacy) — constrains B–D surfaces; its probes are cheapest.
3. B (accessibility) — shares the leading/ramp probes with the inherited
   type follow-ups; operator's staging-vs-dist decision gates the
   screen-reader pass.
4. C (vision letter) — independent of A/B; can run in parallel, but Topic 4
   research stays out of this goal regardless.
5. D (merge chain & linter zero) — last: the research rounds add only
   docs, so the yellow fixes and the merge review land on a tree that
   will not move under them. The merge chain's push remains the operator's.

## Cross-cutting

- Every research round reuses the method from
  `design/research-marketing-design-2026-12-20.md` and the source standard
  from `design/research-plan-2026-12-20.md`.
- Any gate a round proposes goes through
  `.agents/skills/add-a-gate/SKILL.md` first and ships with a selftest.
- Every figure is fetched and dated, or marked as a probe to run.
