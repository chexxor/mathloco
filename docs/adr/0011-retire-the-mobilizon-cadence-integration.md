# 0011 — the Mobilizon cadence integration retires: this repo keeps no scheduler, and the live trigger dies before the code does

**Status:** accepted, recorded **2026-11-27**. **This record deletes nothing.** The subtree it retires is still in the
tree, the runner step it retires is still in `verify`, and **the live weekly heartbeat is still running**: workflow
`rCSdarhTstt3jILw` was activated on **2026-11-05** and has been **ACTIVE** on the instance ever since, wired to error
watcher `dTvHkp7CmEyVNxgf` (**D213**; the subtree's own status table still names it ACTIVE,
`integrations/mobilizon-cadence/README.md:125`). This ADR was written **while it runs**, and made **no host contact** —
no n8n API call, no `wrangler`, no `cf` command — because the order is the decision (**D474**): **ADR first, live
instance second, deletion third.** The deactivation is step (2) of **MS43** and is the **operator's** act; the deletion
is step (3) and may not happen in any commit that cannot point at a confirmation of step (2). It rests on **D472**
(the pause and its fork), **D474** (a retired subsystem owes a milestone with an order), **D473** (a date-asserting
test pins its day), **D194 / D205 / D206 / D213** (the alert path, the heartbeat, the watcher, their liveness), and
**ADR-0010** (event data arrives as a handoff commit; this repo reads `data/events.json` and never fetches).

## Context — the artifact a session could undo

`integrations/mobilizon-cadence/` is a scheduler with a body: four generators that build n8n workflow JSON
(`build-workflow.mjs`, `build-heartbeat.mjs`, `build-alerter.mjs`, `build-probe.mjs`), the artifacts they produce
(`n8n/cadence-workflow.json`, `n8n/error-watcher.json`, `n8n/env-probe.json`), a sandbox and injection layer
(`lib/`), an import round-trip checker, a simulator, a repair tool, **nine markdown docs**, and a test suite. What it
was for: reading Mobilizon's group, deciding what the club's next date should be, and **writing it into the live
Mobilizon account** once a week.

That job belongs to somebody else now. Under **ADR-0010** the upstream repository `chexxor/social-event-publisher`
reads the club's platforms and commits `data/events.json` **into this repository**. A second writer of one calendar is
not a redundancy; it is a conflict with a delay on it — two schedulers agreeing today and disagreeing silently in six
weeks, with the club's public event page as the tiebreaker. The operator ruled it on **2026-11-23** (**D472**'s fork,
answered **(b)**, recorded as **S095**/**D474**), and **MS43** is that ruling given an exit gate.

This passes the admission test in `docs/adr/README.md` on all three conditions:

1. **Named tracked artifacts.** **47** tracked files under `integrations/` @measured 2026-11-27 by
   `git ls-files integrations/ | wc -l`; one runner step, `check:cadence` at `scripts/gate-run.mjs:243`; one script
   entry, `"check:cadence"` at `package.json:182`; two runbooks, `docs/howto/n8n-cadence-preconditions.md` and
   `docs/howto/n8n-runtime-loop.md`; **12** tracked files outside the subtree cite `mobilizon-cadence` @measured
   2026-11-27 by `git grep -l mobilizon-cadence HEAD -- . ':(exclude)integrations/'`. Each half of the reversal has a
   file and a line.
2. **The reason is not recoverable from the artifact.** A directory of generators and workflow JSON does not say
   *"do not resurrect this; the calendar is written upstream."* Worse, the artifacts are **live on a host this repo
   does not own**: deleting the repo's copy of `n8n/cadence-workflow.json` leaves an ACTIVE workflow firing weekly
   against a real Mobilizon account with no reviewed code behind it. Nothing in the tree says so — the fact lives in a
   status table inside the subtree that the deletion would remove.
3. **A future session could undo it by accident.** Two natural refactors, opposite in direction. (a) A cleanup pass
   sees a subtree whose output the site no longer reads and deletes it — while the trigger still fires. (b) A date on
   the site looks wrong, a session greps for what writes dates, finds the cadence generators, and **runs them against
   the live account** — which is exactly the second writer **ADR-0010** forbids. This record exists to stop both.

## Decision

1. **The subsystem retires, in this order, one commit per step.** **(1)** This ADR, landing while the heartbeat runs.
   **(2)** The **operator** deactivates workflow `rCSdarhTstt3jILw` and unlinks watcher `dTvHkp7CmEyVNxgf` on the
   instance — an act on live infrastructure, no delegate grant, and the recipe for it is in
   `docs/howto/n8n-runtime-loop.md` and `integrations/mobilizon-cadence/docs/operator-guide.md` **until step (3) retires
   those too**. **(3)** Only then the deletion: the subtree, the `check:cadence` step and its `package.json` entry, and
   the two runbooks retired or rewritten so no pointer is left into a wall (**D501**'s rule — a citation into a deleted
   file is how a future session loses an instrument for good).
2. **The live trigger never outlives its code by this repo's hand.** If a seat finds the subtree gone and the
   heartbeat ACTIVE, the correct act is to **stop and escalate**, not to restore the code or to reach for the instance.
3. **Nothing in this repository writes a date to a platform.** That sentence, already true of `data/events.json`
   under **ADR-0010**, becomes true of the scheduler as well. The only date-shaped write left in this repo's hands is
   `stalenessOkUntil` in `data/events.json`, which is a hatch (**D475**), not a plan.
4. **`MS10` is superseded by this record, not closed by a run.** Its exit gate names commands and credentials this
   item will never hold; **S095**/**D474** re-pointed it here. When step (3) lands, `MS10`'s row says *superseded by
   ADR-0011*.

## What is lost, and what replaces it

The gate for **MS43** demands this table in the ADR rather than in a commit message, because after the deletion there
is no code left to explain itself.

| the thing | built by | verdict |
|---|---|---|
| the cadence workflow and its four generators (what decides the next date and writes it into Mobilizon) | **D205**, `build-workflow.mjs`, `n8n/cadence-workflow.json` | **replaced by** the publisher's own planner, per **ADR-0010** and `docs/spec/event-data-handoff.md`. Nothing in this repo schedules anything |
| the weekly heartbeat — a read-only proof of life that reports the rows that exist, and the runway note that a thin schedule is coming | **D205**, **D213** | **lost, no replacement.** After step (3) this repo cannot tell you that a month passed with no new date. The nearest surviving instrument is `check:ics`'s age rule (**D471**), which reads the **snapshot's** stamp and goes red past 21 days — so the runway warning becomes a red gate the next time someone runs `verify`, not a message the day it happens. That is a real downgrade, stated here so nobody rediscovers it in March; the hatch that cushions it is `stalenessOkUntil` (**D475**) |
| the workflow-level error watcher | **D206**, `build-alerter.mjs`, `n8n/error-watcher.json` | **lost, no replacement.** It watched a failure mode this repo will no longer have |
| the alert path to the operator's own ntfy topic, with the token held as an env-var *name* and a silent run when there is nothing to say | **D194** | **lost, no replacement** on this side. If the publisher needs a channel, it is the publisher's wiring, not a copy of this one |
| the offline payload fixtures that would pay **G5**/**MS09** — prove a payload offline before anything touches a live account | `fixtures/group-history-2026-11-04.json`, `lib/sandbox.mjs` | **replaced in substance** by `check:handoff`'s vendored fixtures and the contract in `docs/spec/event-data-handoff.md` (**D473** did that work). **G5**'s original fear — a wrong payload reaching a live account — is moot once this repo sends nothing |
| the test suite: **114 tests in five files, plus 32 import-check assertions** @measured 2026-11-27 by `npm run check:cadence` (exit 0, `offline: no live read, no schema premises, no channel probe`) | **D473** and the subtree's `test/` | **lost with the subtree.** The *rule* they encode survives: a test that asserts a date states the day it reasons about, and the pin lives in the harness, never in a shipped artifact (**D473**) |
| the import round-trip checker (an unmodified n8n export matches; planted defects are caught; n8n's own export noise is not a finding) | `verify-import.mjs` | **lost, no replacement.** The risk it covered — n8n silently editing an exported workflow — moves with the workflows, upstream |
| the env probe, the simulator, the repair tool | **D206**, the operator guide | **lost, no replacement.** The repair sequence exists only in prose today; after step (3) it exists only in git history at the deletion commit |
| the two runbooks (`n8n-cadence-preconditions.md`, `n8n-runtime-loop.md`) and the subtree's nine docs | **MS40 P2** moved the runbooks into tracked `docs/` | **retired or rewritten at step (3)**, and the runbook index (`docs/howto/README.md`) loses its cadence rows in the same commit — `check:docs-routes` fails a row whose file is gone |
| `MS10`'s exit gate (a live run of the job with real credentials, a watched failure, a seen heartbeat) | `PLAN.md` §Milestones | **superseded by this ADR** (rule 4 above), which is what its re-pointed trigger has always meant |

## What step (3) will break, so nobody re-derives it

- **One fewer deploy step.** `check:cadence` leaves `scripts/gate-run.mjs`; the set's cost baseline in
  `design/gate-cost.json` then knows a step that no longer runs, and `cost:selftest` plus the guard handle a shrinking
  set. **Re-freezing the baseline is not part of the deletion commit** — a freeze needs a run that starts and ends at
  or below the quiet-load bar (**D443**), and asking for it inside a deletion commit is how a baseline quietly absorbs
  a stranger's CPU.
- **Every citation still has to resolve.** `node design/audit-references.mjs --stale` exits 1 on a path into a wall, and
  **`check:decisions` fails a `D###` citation with no entry** — the ids the subtree cites stay defined forever, because
  ids are never renumbered (**S015**). The subtree's nine docs cite **35** distinct `D###` ids @measured 2026-11-23;
  deleting the docs does not retire the decisions.
- **Two gate files carry the word in prose.** `scripts/check-docs-routes.mjs` and `design/round16.mjs` name
  `mobilizon-cadence` in comments/records; they are not dependencies, but the sweep at step (3) reads them rather than
  trusting that.
- **The plan and its projection move together.** `MS43`'s status and `MILESTONES.md`'s copy change in the same commit,
  and `MS10`'s row gains the supersession line then (**check:plan** fails a disagreement).

## What would reopen this

The trigger to look at is the one already running: **if the publisher stops committing**, the harvest stamp ages and
`check:ics` goes red at age 22 (**D471**) — which is the same clock Operator ToDo **29** deferred on **2026-11-26**
with **D475**'s fallback left armed (**D503** §a). If, at that point, the club decides it wants to write its own dates
again, the act is **a new ADR superseding this one** plus an operator grant on the instance — and the thing to
resurrect is the **workflow JSON in git history at the deletion commit**, not a new harvester written from scratch
inside this repository. Writing to Mobilizon was ruled the publisher's job (**D474**, answer **(b)**); reopening that
ruling is the operator's, not a session's convenience.
