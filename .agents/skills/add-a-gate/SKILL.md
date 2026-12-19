---
name: add-a-gate
description: Adds a check to `npm run verify` the way this repo's gates are built: a pure verdict, a selftest that plants each defect class and requires a named failure, wiring into scripts/gate-run.mjs with the right scheduling, and the milestone row it satisfies in the same commit. Use before writing any new check, and use its audit when a gate exists but never runs.
---

# Add a gate

A gate in this repo is a mechanism that fails, on purpose, on the branch that introduces the defect —
and since **S240** (the operator's letter of 2026-12-19, **D696**) a failure has a severity, so the
founding sentence is amended rather than kept: a gate is not *only* a script that blocks. **RED** (hard
gate): a finding fails the run, blocks its needs-children, blocks merge. **YELLOW** (soft gate): a
finding passes the run and merge but is named in the manifest and the session report; a persistent yellow
carries a written waiver with a named trigger; no auto-escalation. **BLUE** (informational): passes and
is named. A yellow nobody reads is still the defect class D245 punished — every yellow is named, and the
session report pastes the warn count beside them. Five parts, and the fifth is the one people skip.

## The anatomy

1. **A pure `verdict(data)`** returning an array of findings. Every gate here is written this way
   (`check-lsp-config.mjs`, `check-plan.mjs`, `check-ics.mjs`) because the selftest needs to plant
   defects without touching the file on disk.
2. **A finding that names the fix.** "lsp.servers.astro is missing - no server is registered for
   .astro, so 19 markup files have no LSP" tells the next session what to write. "config invalid" does not.
3. **`--selftest` with plantings.** Each planting is a real mutation of the real config/file, and the
   gate must NAME it. A gate nobody has seen fail is a gate that is measuring nothing.
4. **Clone mode, if it reads `.notes/`.** `.notes/` is gitignored, so a CI checkout has no plan, no
   decisions log, no NEXT.md. A gate that reads those must fall back to the tracked projection and say so
   (`check:plan` and `decision-index.mjs --check` both do), and the selftest must plant the clone case.
5. **Wiring, in the same commit.** `package.json` + `scripts/gate-run.mjs`. A gate that is not in the
   runner runs only when a human remembers it, which is not a gate. The step row also **declares its tier**
   (`tier: 'red' | 'yellow' | 'blue'`): every step in every set carries one explicitly, a missing tier
   defaults to red, and `node scripts/gate-run.mjs --audit` refuses a silent default — the re-tally counts
   tags, not defaults. The verdict arithmetic itself lives in `scripts/gate-verdict.mjs` and is proven by
   `npm run gate:selftest`, which runs that module's selftest and the audit together.

## Run it

```bash
node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit      # what is already drifted
node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --new check:attendance
```

`--new` writes `scripts/check-<name>.mjs` and prints the wiring lines. It refuses to overwrite.

Before the gate is real, all three modes exit 1 with the same named fix (`check:foo: CHANGE-ME missing -
set TARGET to the file this gate checks`) - the skeleton guards every read of `TARGET`, so a placeholder
never produces a stack trace. Fill `TARGET` first, then the `verdict`, then the plantings.

Do not copy the template somewhere else to test it. `root` is computed as `new URL('..', import.meta.url)`,
which is the repo root only for a file in `scripts/`; anywhere else it resolves one level too high and the
gate reports a file missing that is sitting beside it (`.notes/PITFALLS.md`, measured 2026-11-10).

## Scheduling, and why it matters

The tier is not decided by where the gate reads — it is decided by what a finding MEANS (the finding
test, S240): "a visitor gets a broken page, wrong/missing information, a security or privacy hole, or
the deploy fails" is **red**; "the composition, voice, or design record drifted from the ratified
picture" is **yellow**; "here are the numbers, this is a report" is **blue**. Selftests inherit the tier
of the gate they serve.

| The gate reads | Put it | Because | Declare a tier |
|---|---|---|---|
| source or config only | `DEPLOY`, before `build` | D118: a gate that can go red before anyone builds catches the defect on the branch that introduced it | the finding test: a product-breaking or record-lying finding is red; composition/voice drift is yellow; a report is blue |
| `dist/` | `DEPLOY` with `needs: ['build']` | the artifact does not exist yet | the same finding test — reading the artifact decides *when* it runs, not what a finding means |
| a rendered page | `BROWSER`, `needs: ['check:render:dist']` | the browser set does not build; it stands or falls on `dist/` being fresh (`design/dist-fresh.mjs`) | composition probes are yellow against the ratified picture (S240); a truth finding on a page stays red |
| its own pool of browsers | `BROWSER` + `alone: true` | two browser pools in one wave flaked here: `check:logo` alone is 10s, beside the others it took 152s and failed twice | same finding test |
| files in `.notes/` | anywhere, with clone mode | see above | rig trust is red (S240 keeps the rig set red) |

A persistent yellow carries its waiver on the step row — `waiver: { trigger: "..." }`, a named trigger,
not a date — and when the operator rules on it, the ruling's D-id fills the waiver's `recorded` field in
the same commit. No auto-escalation: a yellow stays yellow until a ruling moves it (S240 ruling 4a).

A mutating selftest runs **after** the read-only probes that measure the same artifact — otherwise a
planted page gets measured by a probe that reports a defect that never happened.

## Prove it, then record it

```bash
node scripts/gate-run.mjs check:attendance check:attendance:selftest
cat .design/tmp-gate-logs/deploy/manifest.txt        # every step's exit, and the wall clock
```

Then, in the same commit:

- the `PLAN.md` §Milestones row whose exit gate this satisfies, and `MILESTONES.md` - `check:plan` fails
  when the two disagree, and a plan the tracked projection does not match is a plan a clone does not have;
- the *why* in `.notes/DECISIONS.md` as a new `D###`, then `npm run decisions:index` so
  `DECISIONS.index.md` (tracked) gains its line. Ids are append-only: never renumber one; 600-odd
  citations in tracked code would silently point at a different decision;
- the cost: if the wall clock moved materially, `npm run cost:save` and say so in the commit message.
  Two 0.11s gates in a 16s set do not need a re-baseline; a new browser probe does.

## The audit catches the two ways gates rot

- **a runner step with no script behind it** → exit 1. This is the only hard failure the audit reports.
- **a `check:` / `probe:` / `review:` / `demo:` script nobody runs** → listed, and flagged when neither
  `gate-run.mjs` nor `AGENTS.md` gives a reason for the exclusion. `check:discord` and `check:ai` are
  deliberately outside `verify` (they need credentials, and `check:ai` spends a model call); a gate with no
  stated reason is drift. The prefix list is what makes an *instrument* that is not a gate show up there:
  `demo:calendar-states` mutates the tree and is outside `verify` on purpose, so it must carry a reason in
  `AGENTS.md` like any other exclusion (**D269**).
- **a gate with no selftest** → listed as a candidate. Not every gate needs one, but a gate that guards a
  config nobody can see is the class that does.
