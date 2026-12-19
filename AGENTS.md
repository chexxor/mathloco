# mathloco - agent entry point

This file loads whenever the working directory is `mathloco/` or below. Read it before touching
anything else in this project.

## Who you are here

You are a **delegate for the operator**, external to any durian-pi team - **not a seat**. Keeping the
three actors straight is the whole job:

- **The human operator** - owns intent, rulings, and grants (push, new seats). Escalate a genuine
  scope/priority decision rather than deciding it for them.
- **You (delegate)** - deliver the operator's intent to a team, read the rig's state, verify what
  comes back, report, and escalate. You may drive the loop on the operator's behalf. You never
  become a seat.

## Planning system (`S015`)

`.notes/PLAN.md` is the roadmap: stages, gates, milestones `MS01`-`MS11`, scope fences, decision rules,
pitfall register. `.notes/NEXT.md` is the session entry point and **no longer carries a queue** - "what's
next" lives in `PLAN.md` §Milestones, so the two files can't disagree. `.notes/QUESTIONS.md` archives asks
and the letters that closed them; `.notes/SESSIONS.md` is the per-session trail.

- **Gates beat enthusiasm.** A stage is entered when the file proving its gate exists. No adapter code
  before `docs/spec/source-contract.md` (G2) and an accepted `docs/adr/0001-*` (G4). No token held or sent
  before `docs/threat-model.md` (G3). Nothing touches a live account before the fixture harness proves the
  payload offline (G5). No merge without a written review under `code-review-and-quality` (G6).
- **Cost to undo decides who decides.** `reversible`: the delegate decides and records it. `costly`: the
  delegate decides, writes the ADR, and tells the operator. `one-way`: operator's letter first, with at
  least two alternatives written down in the same file.
- **Decide at the last responsible moment.** If a milestone's evidence would change the answer, the answer
  waits for the evidence. Open questions are capped at three.
- **Ids are never reused or renumbered:** rulings `S###` (append-only), milestones `MS##`, questions
  `Q###`. Plan status columns change in place; decisions never do - supersede them with a new `S###`.
- **Every session ends with a report:** the stage and milestone moved, what exists now that didn't before,
  what remains in that milestone, and every decision the operator must make with pros, cons, and a
  recommendation. `PLAN.md` §Session protocol is the template.

`npm run check:plan` is what makes the above true rather than aspirational: it fails on a missing plan
section, a milestone row with no exit gate, a status outside the vocabulary, a paused or blocked row with
no resume trigger, an `MILESTONES.md` status that disagrees with the plan, a fourth open question, a
`NEXT.md` that carries a queue, or an `S###`/`MS##` citation with no entry. `check:plan:selftest` plants
each of those and requires a named failure. Both are in `verify`.

## Clock in (run this at the start of every session)

1. Read **`.notes/NEXT.md`** - the stage, the active milestone, the exact first command, the traps - and
   **`.notes/PLAN.md` §Milestones** (the only place "what's next" lives). **`MILESTONES.md`** (tracked) is
   the projection of that table for a fresh clone; `check:plan` keeps the two identical. An item without an
   exit criterion is a topic; if you are about to start one and cannot name its gate, write the gate first.
   If the plan says a milestone is `paused`, do not resume it without the trigger it names.
2. **Load the project skills before writing framework or UI code.** They live in `.agents/skills/` and
   each is repo-specific, so its text beats what you remember - and appearing in the available-skills
   list is **not** loading it; open the file. Which to open:
   - `.astro`, `astro.config.*`, SSR/adapter/bindings/D1 work → `astro/SKILL.md`
   - any `.svelte` / `.svelte.js|ts` work → `svelte-core-bestpractices/SKILL.md` **and**
     `svelte-code-writer/SKILL.md` (its CLI docs lookup is mandatory for Svelte edits)
   - anything visual - colour, spacing, type, icons, motion, empty states → `design-system/SKILL.md`
     (it sequences design-extract -> grill -> ratify -> apply -> enforce); `beautify`,
     `apply-transitions`, `choose-icons`, `empty-states` are the smaller follow-ons
   - before writing or editing **any shipped sentence** - who a page is written for, what a reader can do
    after it, whether it reads as the club's own voice → `copy-vision/SKILL.md` - one record, `design/copy-contract.json`,
    holds one row per body section of every built page carrying its **reader**, what that reader can **do or
    believe** after it, and its **register**; `npm run check:copy-contract` fails a section with no row, a row
    for a section the build no longer makes, a reader or register nobody declared, one page addressing two readers
    in one voice, and a copy round that makes the sentences carrying no reader-usable fact **more** numerous
   - the **order** copy work runs in (**S141**): **index first → page → sentence**. Author the intent row in
     `design/copy-index/intents.json` (idea, owning page, ruling, the phrases that identify the carrying
     sentences), regenerate the evidence with `npm run build && node design/copy-index.mjs`, then write the
     section's row in `design/copy-contract.json`, then touch the markup. `npm run check:copy-index` is the
     enforcement: it fails a shipped body sentence belonging to no intent, an idea with two owning pages, a
     page carrying an idea its row does not declare, an evidence sentence the artifact no longer contains, and
     an exemption with no named ruling; `:selftest` proves it can still fail (35 named plantings + the shipped
     artifact as clean control - **36 cases, 0 wrong** @measured 2026-12-04 by `npm run check:copy-index:selftest`),
     and since **MS65** it also bounds the label floor: the date line and the venue line on `/`, `/dates` and
     `/past` must be claimed by a row or exempted by a named ruling (**D541**, **S149**). Since **S174**/**D569** it
     also holds **R8**, the metadata-only rule (**A1**, **D564**): a phrase declared in `metadataOnly` must be in the
     slots it names on every route it names and **painted on no page** - the generator reads both halves off the
     artifact, and an exemption needs a named ruling and a defect the artifact still has. Writing the sentence first produces an index that records
     whatever a page happened to say, which is the defect the index was built to remove
   - before merging anything → `code-review-and-quality/SKILL.md`
   - at the start of a session → `resume-checkin/SKILL.md` - one command prints branch, HEAD, dirty paths,
     the active milestone row, the gate list and whether the last gate run predates the commit you are on
   - before adding a check to `verify` → `add-a-gate/SKILL.md` - a gate not in `scripts/gate-run.mjs` runs
     only when a human remembers it; its `--audit` lists the ones that already drifted
   - before writing any number into prose → `measure-a-claim/SKILL.md` - the stamp grammar, the 60-day
     rule, and the probe that produces the figure
   Skills are tracked, so if one goes stale against the code, **fix it in the same commit** that makes
   it stale (e.g. a config change invalidates the config block quoted in `astro/SKILL.md`).
3. **Code intelligence is installed, and it is narrow on purpose (D266).** `pi-lens` registers 13 tools
   (`lens_diagnostics`, `lsp_navigation`, `ast_grep_search`, `read_symbol`, `module_report`, ...); five are
   `situational` and stay invisible until something calls `pi_lens_activate_tools`, so one empty run is not
   evidence a capability is missing. `.pi-lens.json` (tracked) is what makes `.astro` reachable at all - the
   package's built-in registry does not know Astro, and without the `initializationOptions.typescript.tsdk`
   the server answers `initialize` and then rejects every type-backed request - `documentSymbol` comes back
   `"Unhandled method"` @measured 2026-11-10 by `.design/tmp-lsp-timing.mjs`), so the .astro files are dark even
   though nothing errors. `npm run check:lsp` asserts the entry, the tsdk, that format and autofix stay off -
   this repo's correctness is byte comparisons, and a formatter that rewrites files on edit is a gate-breaking
   machine wearing a convenience hat - and, since D270, that the server is actually **live**: the gate spawns
   `astro-ls`, sends `initialize`, opens the smallest .astro in `src/`, and requires a non-empty
   `documentSymbol`. A config that reads perfectly and a server that never answers are the same defect to a
   reader of the config only. What the gate costs is per step in `design/gate-cost.json`, not in this file (**33b**,
   **D503**); what this file states is the shape: the gate spawns `astro-ls` and **pays the embedded TypeScript
   service's warm-up once per run** instead of assuming it has already been paid. The `documentSymbol` latency quoted
   in D266 came from a **warm** server inside a session, which is exactly the number a cold gate may not borrow.
   - **The rig gates ride in their own set (S028, D291).** `check:lsp`, `check:lsp:selftest`, `check:threat-model`
     and `check:threat-model:selftest` are **not** in
     `verify`: a rig-config check proves nothing about what ships, and burying it in the deploy set makes a
     rig defect look like a product defect. `npm run verify:rig` runs them with `cost:selftest`; CI runs the
     rig set as its own step. Its cost per step lives in `design/gate-cost.json` (**33b**, **D503**).
   - **A second skill home exists, and it is host-local:** the vendored Cloudflare set from the
     `pi-cloudflare` pi package, at `.pi/npm/node_modules/pi-cloudflare/skills/` (`.pi/` is gitignored, so a
     fresh machine must reinstall the package to have them). 18 skills. They are **vendor** guidance, so this
     repo's code, `astro/SKILL.md` and `docs/howto/` outrank them on anything repo-specific. Open the one
     for the Cloudflare surface you are touching:
     - product choice / "what should we use here" -> `cloudflare/SKILL.md`; the depth lives in its
       `references/<product>/{README,api,configuration,gotchas,patterns}.md`, e.g. `workers-ai`, `d1`, `kv`,
       `static-assets`, `pages`, `cron-triggers`, `images`, `observability`, `waf`
     - writing or reviewing Worker code / wrangler config -> `workers-best-practices/SKILL.md`, `wrangler/SKILL.md`
     - driving Cloudflare from bash (deploy, D1/KV, DNS, WAF, machine-readable output) -> `cloudflare-cf-cli/SKILL.md`
     - Durable Objects, Agents SDK, Turnstile, Email routing, Sandbox, Next-on-Workers -> the matching skill dir
     - free-plan gating and what costs money -> `cloudflare-hardening/SKILL.md`, whose
       `references/paid-features.md` lists what is gated on the Free plan. Read it before proposing any new
       binding: the operator's ceiling is **$1/month**, so the plan is permanently free (`.notes/DECISIONS.md` D32).
   - **Design work has a tracked home:** `design/` (no dot) holds the design gates, their harness, the
     probes behind every number `DESIGN.md` quotes, the specimens the operator chose from, and the machine
     records; `.design/` (with the dot) is gitignored scratch (`tmp-*`, `render/`, probe screenshots,
     candidate fonts). Read `design/README.md` before adding, renaming or deleting a file in either. After
     a rename run `node design/audit-references.mjs --stale` — it exits 1 if any doc or script cites a path
     that no longer exists; a pointer into a wall is how a future session loses a probe for good.
4. `git status --short -- .` - know what is already uncommitted before you touch anything. Then
   `git log --oneline main..HEAD | cat` to see how far the branch is ahead, and run the CI gate set
   once so you know whether the branch is green *before* you start changing it: **`npm run verify`**
   (the set lives in `scripts/gate-run.mjs`, and `node scripts/gate-run.mjs --list` prints it. It used to be
   enumerated in this file and went stale twice, so the enumeration is gone - read the list rather than trusting
   this sentence). There are three sets (S028, D291).

   **This file carries no step count and no work-seconds for any set (@ruled 2026-11-26, Operator ToDo 33, D503).**
   Those figures went stale within days of being written, twice, because a set changes the moment a gate lands - a
   milestone's pair here, a selftest there - and a stale total is worse than none, because the next session reads it
   as a fact and reasons about a set that no longer exists. The two homes for a step total are:
   **`design/gate-cost.json`** (one entry per step: its work seconds, wall seconds, and the load the freeze was taken
   at) and **`node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit`**, which reports a runner step with no
   script behind it and a script with no reason for staying out of the set. The runner itself prints the count, the
   wall seconds, the work seconds and the sampled load on every run, so the number you need is the number of the set
   you just ran. Two rules survive the deletion, because they are about reading those numbers rather than about their
   size: **a step count and its work seconds are one reading, never two** - a set that grew while its work seconds
   fell is a quieter rig on a bigger set, not a cheaper set - and **what a set holds today and what its baseline
   covers are two different things**, so read the baseline's own step list before calling a change a regression.

   It is
   one script so CI, the Cloudflare repo hook and your own shell run the identical gates - and
   `npm run deploy` / `preview:deploy` run it before any wrangler command, so a red gate cannot ship. If
   a chain hides which step broke, run the steps separately - and read
   `.design/tmp-gate-logs/<set>/<step>.txt`: every step's full output is kept from the last run, pass or
   fail (D144). `npm run check:discord` and
   `npm run check:ai` need real credentials (`check:ai` also spends one model call) and are deliberately
   not in `verify`. Fourteen scripts sit outside `verify` on purpose, and each now has its reason written
   down rather than left to inference (D269): `check:deploy-parity` and `check:deploy-parity:selftest` read the
   **live edge** against `dist/`, so they can only run where a ship just happened - they ride **after** `wrangler`
   in `npm run deploy` and `npm run preview:deploy`, which still run `verify` first, and they stay out of every set
   because `verify` must run offline on a fresh clone with no credentials and no deploy, and a live-host check that
   cannot reach a host would skip itself into a permanent green (**ADR-0013**, **D603**, **D245**); the reason the
   audit reads is this sentence - `gate-skeleton.mjs --audit` looks for the script name in `scripts/gate-run.mjs` or
   `AGENTS.md` and nowhere else @measured 2026-12-08 - so a reason written only in a runbook or an ADR is drift to
   that tool; `check:rsvp:links` is the network probe that *writes* the dated
   `_verified` stamps `check:rsvp` reads - a deploy gate cannot depend on a live third-party page answering
   (D73's topology, same class as `check:discord`), so it is run by hand before a milestone review and the
   stamp is what the gate sees; `check:link-integrity` fetches the club calendar's event pages over the
   network to prove every rendered RSVP destination still holds the date the page prints (the 2026-12-17
   service audit's P0-1 detector — the ghost-record class: the organizer replaced an event under a new UID
   and the harvest kept the old URL), so like `check:rsvp:links` it is run by hand before a milestone review
   and at acceptance with the output pasted — `verify` must stay offline on a fresh clone; its fixture
   selftest does ride `verify`, so the detector cannot quietly stop being able to fail; `review:render`
   plants placeholder states, builds, measures them
   with the browser gates and restores - it mutates the tree, so it is an instrument for the missing-content
   state (record 0024 found its defects there), not a gate; `demo:calendar-states` is that same class in a
different dress - it plants a dated overlay in gitignored `src/content.local/`, rebuilds 13 times and opens
102 Firefox loads to show the calendar's 17 states (@measured 2026-12-02 by the run's own printout), so it is
a demonstration a human looks at, not a verdict, and the non-mutating half of it - `check:calendar-degradation`
plus its selftest - *is* in `verify`; `check:area`, `check:rhythm` and `check:color` are
   design-round probes that report numbers and never exit non-zero, so in `verify` they would cost a build and
   a browser for no verdict; `check:render` is the build-then-measure form of the render gate, and the runner
   already builds, so the browser set runs `check:render:dist` (`--no-build`) against the artifact `verify`
   produced instead of rebuilding it; `probe:cpu` deploys a throwaway Worker to measure per-request CPU on the real
   runtime, which needs Cloudflare credentials and touches live infrastructure; `probe:live` is the only instrument
   here that compares **what a visitor is actually served** against what this tree would ship - every gate in
   `verify` reads `dist/`, so a green gate set says nothing about what is deployed (D245: production ran a
   2026-10-31 artifact for a week while 22 gates stayed green). Run it before reasoning about "the live site".
   `add-a-gate --audit` is what
   keeps this list honest: any script outside the runner with no reason anywhere is reported as drift.
   The cost guard (`scripts/cost-guard.mjs`, pulled out of `gate-run.mjs` under D290 so it can be tested on its
   own - `npm run cost:selftest` plants 12 baseline/load combinations and demands the verdict each one must
   produce) compares **work seconds, like-for-like** against `design/gate-cost.json`
   (the steps the baseline knows; new steps are listed with their cost) and **fails only when the run started
   and ended at or below 6/16cpu** - a contended rig is a WARN with the load printed, not a blocked ship step
   (D269). `npm run cost:save` refuses to freeze a baseline from a run above that load unless you pass
   `--force` and say why. Baselines exist **per set**, one entry per step, in `design/gate-cost.json`; that file is
   where a step's cost is recorded, and a step the baseline does not know is listed as unknown rather than folded into
   a total. Re-freezing needs a run that starts and ends at or below 6/16cpu, which a working session's rig usually is
   not - which is why **D443**'s quiet-window trigger sat un-fired for days and why `--force` used to be the normal
   route. It has since fired (**D492**, **D497**), so a freeze taken without `--force` is what a quiet run does, and
   the provenance of every freeze - which set, which load, which date - is in that file rather than in prose.

5. If this session is an **operating situation a runbook covers** - deploy/bindings/secrets, a   Pages-vs-Worker mix-up, "which database is drizzle opening?", a migration that did not apply, an
   event feed that moved (a stale or duplicated meetup, a row to cancel, event art to mirror), or
   you need external research - read the matching `docs/howto/<symptom>.md` **before
   improvising**. The index (symptom -> runbook) is `docs/howto/README.md`; read
   `docs/howto/research-request.md` before commissioning research. The runbooks live in tracked
   `docs/howto/` as of 2026-11-20 (**MS40 P2**) - before that they were gitignored `.notes/runbooks/`, so a
   dated citation elsewhere that names the old home means the same-named file there.
6. Resume from `NEXT.md`, and take the priority from `PLAN.md` §Milestones - never from memory or from a
   chat log. The roadmap is host-local (`.notes/` is gitignored); the tracked prose at the root is
   `AGENTS.md`, `README.md`, `DESIGN.md`, `MILESTONES.md` and `DECISIONS.index.md`. Inside `docs/`, the entry
   point is **`docs/README.md`** - the router that says which dated letter still speaks and which is archive,
   and which of the three indexes owns a new file (**MS40**, **D458**). Durable plans that are
   not milestones live beside the plan: `roadmap-events.md` (surfacing and syncing the meetup schedule),
   `roadmap-brand.md` (the logo's surface identity, the colour expansion, and what either re-measures) and
   `asset-sources.md` (which image sources are legitimately usable, and what their terms are). Before you
   enter stage S2 or S3, check the gate table in `PLAN.md`: a stage is entered when the file proving its
   gate exists, not when the work is convenient.

## Work protocol

It's important to interpret operator prompts, roadmap items, milestones, and tasks in a flexible way, leaning towards producing a quality product for end-users. Towards that end, before taking action on anything, ensure you have a comprehensive plan towards achieving your goal. Towards that end, first do the following, and operate using the prompt resulting from this interpretation.

Create a deeper version of the task, not a bigger one. Before rewriting it:
(1) say what a top professional in this field would do here that the operator is not asking for;
(2) name the rawest material they would start from instead of what has already been digested;
(3) name the specific methods and tools they would use;
(4) say what, other than you or me, would show the result is right.
Then rewrite the operator's prompt to ask for exactly that.
Then execute on that resulting promp.

## Clock out (before you stop)

1. Write the session report in **`.notes/SESSIONS.md`** in the shape `PLAN.md` §Session protocol gives:
   the stage and milestone moved, what exists now that did not before (with its evidence), what remains in
   that milestone and by whom, every decision the operator must make with pros, cons and a recommendation,
   anything parked **with its trigger**, and the exact command the next session runs first.
2. Update **`.notes/NEXT.md`**: the stage, the active milestone, the exact first command, and any blocker.
   Leave it truer than you found it, because the next session reads only this file and then the plan.
   Do not put a queue back into it.
3. Record a durable decision's *why* in `.notes/DECISIONS.md`, not just its *what*, then run
   **`npm run decisions:index`** so the tracked `DECISIONS.index.md` gains its one line. Ids are append-only:
   never renumber one, because 600-odd citations in tracked code would silently re-point at a different
   decision. `check:decisions` fails on a `D###` citation with no entry - it caught one the day it landed.
   A planning ruling goes in `PLAN.md` §Rulings as one line with its cost class (`S###`, append-only); if
   the reasoning needs paragraphs, it is a decision and takes a `D###` as well. Never write the same ruling
   twice.
4. If the milestone moved, change its **status in `PLAN.md` §Milestones** and update **`MILESTONES.md`**
   (tracked) in the **same commit** - `check:plan` fails when the two disagree, and a plan the tracked
   projection does not match is a plan a fresh clone does not have.
5. Report status - done / blocked / unverified, with evidence. For **every open decision** the session touched,
   the report ends with a **recommendation, not a menu**: your ranked answer, one line of pros and one line of
   cons per option (including options the operator did not name, if they are real), the access or permission each
   option would require, and the one measurement that would change the ranking. If you recommend against a
   stated preference, say so plainly and say why.
6. Close the report with a **Value added** section - what this session delivered beyond the item it was given,
   and what it made cheaper for the next session (a gate that now catches a class of defect, a correction to a
   note the next session would have trusted, a probe that costs seconds instead of an hour). Anything in it that
   is not already in `NEXT.md`, `MILESTONES.md` or `DECISIONS.index.md` is a claim without an artifact, so land
   the artifact first.
7. Take notes in appropriate places about trouble or pitfalls you encountered, and propose the solution that
   lets a future session shortcut it - the pitfall register in `PLAN.md` is where a class of trap goes, and
   `.notes/PITFALLS.md` is where its detail lives.
8. Consider the parts of your work that took a lot of wall-clock time to execute on, and propose solutions to hasten future efforts that are likely to also take a lot of wall-clock time, without sacrificing quality of the project.
9. Ensure you commit your changes to a feature branch, so the operator can review it before merging to main.
10. If the operator has **approved the item** and a `staging` branch exists, merge the item into `staging`
   and push it on the operator's explicit grant - pushing `staging` deploys automatically on the remote
   server environment on receiving new commits, so do **NOT** run `preview:deploy` for the staging review
   (**D674**, operator letter 2026-12-17); `preview:deploy` remains the manual instrument for anything that
   is not `staging` (it runs `verify` first, then deploys a Worker Preview). `staging` is a review
   environment, not the site: it gets the preview D1 and preview KV, and it never touches the apex
   triggers. Protocol and gotchas: `docs/howto/staging-branch-preview.md` (D124, D674). `staging` ->
   `main`, and any production deploy, stay the operator's.

## How we work (practices that earned their place)

Each of these paid for itself in a real session; each has a cost attached in `.notes/PITFALLS.md`.

- **A doc or note line that a measurement contradicts is corrected or deleted in the same commit that
  contradicts it.** No exception for host-local files - host-local files are exactly what the next session
  trusts. `DESIGN.md` quoted a nav width its own probe contradicted for a day; `design/state.json` told a
  session to do work that was already done.
- **A measured number in tracked prose carries its date and its probe**: `@measured 2026-11-03 by
  check:space`. `check:figures` fails a stamp older than 60 days and counts unstamped measurement claims
  against a baseline. A decision gets a source; a measurement gets a date.
- **A deferral names its target, always.** "Defer whatever you like" produced a deferral list nobody could
  reconstruct. If it is not written with a trigger that un-parks it, it is not parked - it is lost (D148).
  `check:plan` now enforces it: a `paused` or `blocked` milestone row with no resume trigger fails the gate.
- **Rulings come back in answer form** (`1b, 2b, 3c`). Seven decisions in one line, none ambiguous. Ask
  numbered questions; answer numbered answers.
- **Blocking questions go into `NEXT.md`'s Operator ToDo before the session starts**, not discovered mid-run.
- **Read the file before you edit it.** A blind append to `scripts/gate-run.mjs` nearly shipped a dead
  function that referenced variables that did not exist.
- **A pipe swallows an exit code.** `npm run check:design | tail -30; echo $?` reported the exit of `tail`.
  Check the gate's own exit, or the manifest in `.design/tmp-gate-logs/`.
- **Every tool call carries a timeout, and none runs longer than 10 minutes.** The shell tool has **no
  default timeout**, so an unbounded command - a build, a browser probe, a `wrangler` call waiting on a
  network - runs until the session does. Guess the wall time first, then pass a timeout a little higher
  than the guess, taken from **what the sets cost when you run them** - the runner prints wall seconds, work seconds
  and sampled load on every run, and `design/gate-cost.json` holds the frozen per-step figures. This file carries no
  set-size figure at all (**33b**, **D503**), so the number you budget against is the number of the set you just ran,
  never a number remembered from a note. The honest budgets are **90s rig, 180s deploy, 300s browser** - budgets for
  a **whole set**, not for one step, and not 600s.
  Round up generously when the rig is loaded (a green `verify` has ended at 8.0/16cpu, D269), and when
  the command is new - an unmeasured command's timeout is a hypothesis, so give it room. If something
  genuinely cannot finish inside 600s it is not one command: run the gate steps individually, start the
  long one in the background, or read `.design/tmp-gate-logs/<set>/<step>.txt` rather than waiting on the
  pipe (D144). When a timeout fires, do not re-issue the same command with a bigger number - find out
  *why* it ran long (strata-host contention, the four-way parallel set, a probe waiting for a page that
  never posts, D216). The 10-minute ceiling also covers searches: a recursive grep over the whole tree is
  usually the command that quietly runs for hours, and "never run a whole-filesystem search" is already
  the rule against it.
- **A tracked file generated from a host-local source is regenerated in the same commit that changes the
  source.** `DECISIONS.index.md` is generated from the gitignored `.notes/DECISIONS.md`, so writing a decision without
  running `npm run decisions:index` turned the index gate red on a branch sitting under review (D155). The gate firing
  is the mechanism working; the fix belongs to whoever wrote the id.
- **Measure a merge before proposing a merge order.** `git merge-tree --write-tree --name-only A B` reports conflicts
  with no worktree change and no build, and a chained run costs seconds. It found one conflict across three pending
  branches - both adding an import at the same line - and moving that import to its use site deleted the conflict
  rather than scheduling it (D156).

## Skills and tools you build (and keep true) (`S023`, `D282`)

The operator's standing instruction: build a skill or a tool when a task has research, planning or
information-gathering in which a guess would cost the project a wrong number or a day of manual steps - and
**only for something a future session will do again**.

- **Where each kind lives.** A *skill* is `.agents/skills/<name>/SKILL.md` (tracked, repo-specific). A *gate*
  is `scripts/check-<thing>.mjs` plus a `package.json` script plus an entry in `scripts/gate-run.mjs` - a check
  that is not in the runner runs only when a human remembers it. A *probe* lives in `design/` (or
  `design/grill/`) whenever a `DESIGN.md` or `.notes/DECISIONS.md` claim cites it; scratch stays in `.design/`
  (gitignored). See `design/README.md` before adding, renaming or deleting anything there.
- **A gate ships with its own selftest.** `check:plan:selftest`, `check:rsvp-page:selftest`,
  `check:rsvp-preference:selftest`, `check:ground:selftest`, `check:ics` - each plants the defect the check
  exists to catch and requires a named failure, plus a clean control so a green run means the check is not
  merely always green. A check without a selftest is an assertion, not a detector.
- **Every gate carries a severity tier (S240, D696).** RED (hard gate): a finding fails the run, blocks its
  needs-children, blocks merge. YELLOW (soft gate): a finding passes the run and merge but is named in the
  manifest and the session report; a persistent yellow carries a written waiver with a named trigger; no
  auto-escalation - a yellow stays yellow until a ruling moves it. BLUE (informational): passes and is
  named - the probe class given a tier instead of an unlabelled exception. Selftests inherit the tier of
  the gate they serve; the rig set stays red. The tier table lives in `scripts/gate-run.mjs` (one home per
  rule), every step carries it explicitly, and `npm run gate:selftest` re-counts it: the audit
  (`node scripts/gate-run.mjs --audit`) refuses a silent default, and the ruling's tally is 112 red /
  112 yellow / 0 blue @measured 2026-12-19 by that audit. The truth class - calendar/feed/privacy/
  deployability, the service-audit P0 class - stays red by construction; demotion never touches it.
- **Before adding a check to `verify`, read** `.agents/skills/add-a-gate/SKILL.md`; its `--audit` lists the
  scripts that have drifted out of the runner, and every script deliberately outside `verify` carries its
  reason (D269).
- **Keep them true in the same commit that makes them stale.** A config change invalidates the config block
  quoted in `.agents/skills/astro/SKILL.md`; a re-measured number invalidates the number in `DESIGN.md`; a
  renamed file invalidates every path that cites it - `npm run check:design` (`node design/audit-references.mjs
  --stale`) exits 1 on exactly that, and `node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit`
  reports a runner step with no script behind it (D282). Vendor skills under `.pi/npm/` are guidance; this
  repo's code, `AGENTS.md` and `docs/howto/` outrank them.
- **One home per rule.** If two files can answer the same question, one of them is wrong the next month:
  `src/lib/rsvp.mjs` is the only place the platform list and URL shapes exist, `scripts/gate-run.mjs` is the
  only list of gates, `PLAN.md` §Milestones is the only queue.

## Non-negotiables

- **Ground every claim** in a retrieved passage or a command you actually ran; never assert from memory.
  For Cloudflare and Astro docs, fetch the **markdown twin** of any page - `<url>/index.md` - instead of the
  HTML page: ~40x smaller, and table cells stay parseable (a stripped-HTML table cell nearly produced a wrong
  free-plan limit here). Product doc indexes: `https://developers.cloudflare.com/<product>/llms.txt`.
- **Do not push or publish.** The operator holds that grant; the delegate may commit its own item's
  work (the commit boundary is scoped per item - stage explicit paths only, never `git add -A`).
  Push requires the operator's explicit grant, and **only the operator runs `git push`** - a granted
  push is not delegated, it is done by the operator. This repo has a live production site behind
  `main`; merging and deploying stay with the operator for the same reason. The one exception the operator
  is considering (D124, not yet ruled) is the review branch: pushing **`staging`** after they approve an
  item, because a Worker Preview is not the site. Until they rule, do not push `staging` either - ask.
- **Native host OS only** - never `wsl`, `docker`, or `docker-compose`. Linux and Windows are both operating
  platforms for this rig (D131); run natively wherever it lives, and **name the OS in every measurement you
  report**: tool names, path fixtures and process-death semantics differ.
- **Never run a whole-filesystem search**; stay inside your workspace.
