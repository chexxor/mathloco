# Specs for AI agents — lessons and pitfalls, from named professionals

Compiled 2026-12-20 (Linux native) for the `mxu206ig-sitetp` goal's
spec-process track. Every source names a professional or professional
educator, a URL, and the date consulted (2026-12-20). Each lesson is tied
to a concrete spec-writing rule for a **medium-sized** LLM (the regime
where context and instruction-following degrade fastest), then audited
against this repo's existing process (`AGENTS.md`, `.notes/PLAN.md`,
`docs/spec/`, `.agents/skills/`).

## 1. Addy Osmani (Google) — "How to write a good spec for AI agents"

- **Credibility:** Addy Osmani, software engineer (Google Chrome team),
  author of *AI-assisted engineering*; published 2026-01-13, republished
  O'Reilly Radar 2026-02-20.
- **Sources:** https://addyosmani.com/blog/good-spec/ and
  https://www.oreilly.com/radar/how-to-write-a-good-spec-for-ai-agents/
  (consulted 2026-12-20). Distils his own agent use + GitHub's study of
  2,500+ agent config files (cited therein).

**Lessons → rules**
- High-level vision first, agent drafts detail; plan read-only, then
  execute → **R1:** a spec starts as intent + constraints; detail is a
  second, separately reviewable pass, never one document written in one
  sitting.
- Six core areas: commands, testing, structure, style, git workflow,
  boundaries → **R2:** every spec carries a six-area checklist header;
  missing area = incomplete spec, not a style choice.
- One focused task, relevant context only ("curse of instructions") →
  **R3:** one spec slice per implementation pass; feed the slice, not
  the whole document.
- Three-tier boundaries (Always / Ask first / Never) → **R4:** boundaries
  are tiered, never a flat don't-list.
- Self-verification + conformance criteria in the spec → **R5:** every
  acceptance criterion is objectively checkable by a named command or
  gate; "cannot be objectively verified" means rewrite it.
- Living document, versioned with the code → **R6:** spec edits land in
  the same commit as the change they describe.
- Scale detail to task complexity → **R7:** trivial changes get a line,
  hard problems get a spec; over-specification is itself a defect.

**Pitfalls:** vague prompts ("build something cool"); dumping 50 pages
of context; skipping human review; conflating vibe coding with
production engineering; speed outpacing verification.

## 2. Apoorv Gupta, Principal Software Engineer, Microsoft — Spec-Driven Development

- **Source:** https://developer.microsoft.com/blog/spec-driven-development-ai-native-engineering/
  (published 2026-06-10, consulted 2026-12-20). Microsoft / GitHub Spec Kit.

**Lessons → rules**
- Lifecycle: Constitution → Specify → Clarify → Plan → Tasks →
  Implement → Validate; translation loss occurs at each handoff without a
  shared artifact → **R8:** a **Clarify** step (ambiguity, dependencies,
  edge cases) sits between Specify and Plan — it is the interview step
  the pilot (persona B questioning persona A) exists to perform.
- "Spec quality = output quality"; right-size adoption (not every change
  needs the full lifecycle) → **R9:** the pilot's pilot is one small
  feature; the full lifecycle is earned, not assumed.
- Specs as executable artifacts tied to CI → **R10:** acceptance criteria
  name the gate/command that proves them (this repo's `verify` pattern
  already does this at milestone level; specs should do it per task).
- Pilot first, then formalize, iterate, refine-and-scale → **R11:**
  this goal's own sequencing (research → pilot → writeup) is the
  prescribed adoption shape.

**Pitfalls:** prompt-first workflows (intent lives only in prompts, so
every handoff re-interprets); planning quality ignored; over-specifying
too early.

## Shortlist: what this repo already follows vs lacks

**Already follows (evidence read 2026-12-20):**
- R4 tiered boundaries — `AGENTS.md` cost classes (reversible / costly /
  one-way) and "Do not push or publish" / operator-grant rules.
- R6 living, versioned specs — `docs/spec/source-contract.md` and
  `docs/spec/event-data-handoff.md` are tracked contracts; `check:plan`
  enforces PLAN↔MILESTONES agreement.
- R5/R10 named gates — `scripts/gate-run.mjs` is the one gate list;
  milestones carry exit gates (`check:plan` fails a row without one).
- R3 modular context — clock-in protocol loads one skill per surface;
  `NEXT.md` is a single entry point, explicitly queue-free.
- R8 clarify — `PLAN.md` §Open questions capped at three, rulings
  `S###` append-only.

**Lacks (gaps the pilot must test):**
- No six-area checklist (R2) on task-level specs — `docs/spec/` files
  are domain contracts, not implementation specs with commands/testing/
  structure/style/git sections.
- No formal Clarify/interview step (R8) — questions surface in
  `QUESTIONS.md` after the fact; no persona B interviews persona A
  before implementation.
- No per-task acceptance-criteria home distinct from milestone exit
  gates (R5/R10 at task granularity).
- No "spec slice" discipline for medium models (R3) — whole
  `PLAN.md`/`AGENTS.md` is loaded by default; no extended-TOC summary
  exists for a fresh agent.
- No written rule for right-sizing (R7/R9) — every milestone currently
  carries gate machinery regardless of size.

No change to `PLAN.md`, skills or gates follows from this file alone —
that is the operator's word, per the goal contract. The pilot is next.
