# Spec-iteration process — writeup from the Fern & Fiddle pilot

Status: **for operator review. No change to `PLAN.md`, any skill, or any
gate follows from this file.** Adoption, if any, is the operator's word.
Written 2026-12-20 (Linux native) from the pilot evidence below.

## Evidence this rests on

Pilot workspace (separate repo, this tree untouched):
`~/Git/spec-pilot-2026-12-20` @ `07b4bdb` —

- `SPEC.md` (persona A, then revised by A after the interview;
  AC-01–AC-25, each with a verbatim shell command)
- `QUESTIONS.md` (persona B, phase 1: 34 questions, Q1–Q34)
- `ANSWERS.md` (persona A: 34/34 answered, SPEC.md revised only where an
  answer said so)
- `site/` (persona B, phase 2: `index.html` + `style.css`)
- `INTERVIEW-LOG.md` (round record, per-AC results, §10 smoke test)
- `README-PILOT.md` (residual gap list)
- `persona-*.log` (subprocess transcripts; B's first interview attempt
  timed out at 480s and was re-run in the background)

Research behind the rules: `design/research-spec-process-2026-12-20.md`
(Osmani; Microsoft/Gupta), rules R1–R11.

## The process as piloted

1. **Persona A — spec-writer.** Intent first, six-area checklist header
   (commands / testing / structure / style / git / boundaries), exact
   content values, every acceptance criterion checkable by a named
   command. No code.
2. **Persona B — interviewer (no implementation yet).** Read only the
   spec. Produce a numbered question list in three classes: blocking
   ambiguities, uncheckable criteria, smaller gaps.
3. **Persona A — answers.** Answer every question; revise the spec only
   where an answer changes a rule, and record which answers did not.
4. **Persona B — implementer + verifier.** Implement from the revised
   spec, run every acceptance check verbatim, fix implementation (not
   checks) first, log per-AC results and any check defects separately
   from site defects. One round, then stop.

## What the pilot proved

- The interview found real defects the author missed: raw `&` vs `&amp;`,
  no charset declaration despite en-dash/£, document-order never
  checked, negated checks passing on missing files, list-count checks
  counting lines not structure. 18 criteria became 25.
- A different persona catches what the author cannot: B found 34
  questions in a spec A believed complete.
- The process is medium-model-viable: all four subprocesses ran on
  `muse-local/muse-glimmer-1.5`; the only failure was wall-clock
  (480s timeout), not capability.
- **Checks can be wrong, not just code.** AC-12 (`<li` matching `<link>`)
  and AC-22 (`on[a-z]+=` matching `content=`) fail against a correct
  site. The pilot's rule — log check defects separately, do not edit
  checks to pass — held. This is the strongest lesson: a green check
  proves the check, not the site, unless the check itself was reviewed.
  (This repo's gate selftests exist for exactly this reason.)

## Pitfalls observed

- First-run quoting errors made several ACs report wrongly; only a
  verbatim re-run separated runner bugs from site bugs.
- Persona B's interview took ~7 minutes of wall time; a pilot that
  assumes interactive speed will not scale.
- Two personas in one workspace can drift (B's log initially implied
  SPEC.md edits in phase 2 that A had already made); the round record
  table was the only disambiguator.

## Deliberately not adopted

- No six-area template added to any skill, no Clarify gate in `verify`,
  no per-task acceptance home — all await the operator's word.
- No parallel personas (only 2, sequential): Osmani's parallel-agent
  advice is untested here and risks same-file conflicts.
- No RAG/TOC summarisation: the pilot spec fit one context; the need
  is unproven at this scale.
- The two defective ACs were **not** fixed in the pilot repo — fixing
  checks inside the loop would have hidden the finding this writeup
  exists to report.

## Recommendation for the operator

Adopt steps 1–4 as a pilot-only practice for the next two milestones,
with one addition learned here: **persona B reviews the checks
themselves in phase 1** (add "defective check" as a fourth question
class). Decide then whether any part graduates into a skill or gate.
