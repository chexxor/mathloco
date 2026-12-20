# Brief for the vision letter — preparation only, 2026-12-20

Prepared by the delegate under `design/plan-all-four-2026-12-20.md` §C.
**The delegate does not answer these questions.** This document inventories
the unfilled slots, states what each answer would change and the gate that
re-runs, and offers the delegate's recommendation *as a question to decide* —
not as words for the letter. The letter itself is untouched: its blob hash
at preparation time was `e8e0b606ade29beca46dc31938c9b7a4c58c16d8`
(`git hash-object docs/the-authors-vision-2026-11-19.md`, 2026-12-20);
prove no drift with `git diff -- docs/the-authors-vision-2026-11-19.md`
(empty = untouched).

## Bracket inventory

`grep -n '\[[^]]*\]' docs/the-authors-vision-2026-11-19.md` returns six
slots (plus the Q3 refusal-list pick, which is a selection from a filed
table, not a bracketed sentence — see §Q3):

| # | Line | Question | Slot |
|---|---|---|---|
| 1 | 54 | Q2, after `/` | what the never-attended visitor can do after reading `/` |
| 2 | 55 | Q2, after `/dates` | what the same visitor can do after reading `/dates` |
| 3 | 118 | Q4 | sentence one (author's own voice) |
| 4 | 119 | Q4 | sentence two |
| 5 | 120 | Q4 | sentence three |
| 6 | 124 | Q5 | one sentence on a shipped page, and the page it sits on |

Dependency: MS39 stays `paused` until the letter reads `status: sent`;
the gate `vision-letter-shipped-while-unfilled` fails a `sent` letter
with any bracket under it. The author answered Q1 (one reader, all five
pages), Q2 for `/join` and `/chat`, and most of Q3 on 2026-11-19 — those
are landed in the letter and are not re-opened here.

## Q2 — `/` and `/dates` (slots 1–2)

**What each answer changes:** each section row's `goal` in
`design/copy-contract.json`, and the copy under that heading until the goal
is in it. Gate: `npm run check:copy-contract --print-hollow` (the
worklist must go down, not up).

**Delegate's recommendation (to decide, not to copy):** answer in verb +
object form, as the author already did for `/join` and `/chat`:

- `/` — a candidate shape: *"pick a date and open its sign-up link"* —
  because the hero card already paints one next date with its exits; the
  answer should name what the card already gives, not promise a new
  surface.
- `/dates` — a candidate shape: *"find the next date and the venue, and
  open its sign-up link"* — the row surface already paints date, venue
  and exits (`check:rsvp-page`).

**Why this shape, and what it costs:** if the answer names something the
built page does not already give, the worklist grows instead of
shrinking — the `/chat` answer is the cautionary case (it names a date,
an activity and a person the undated thread list does not paint).
*Measurement that would change the recommendation:* run
`npm run check:copy-contract --print-hollow` on a green build and check
whether `/`'s and `/dates`'s current hollow sentences already carry a
place/date/action; if they do, the candidate shapes above are confirmed
by the artifact rather than by the delegate's reading of it. (That run
currently fails on the uncontracted "No date is set yet." section — a
D-task yellow, not a copy answer — so the confirmation is deferred, not
assumed.)

## Q4 — three sentences in the author's own voice (slots 3–5)

**What the answers change:** the vocabulary in
`design/copy-contract.json`'s `styles`, so a register is the author's
words rather than the delegate's guess. Gate: `npm run check:copy-contract`
(`contract-style-unknown`).

**Delegate's recommendation:** the author should copy sentences from a
message, post or email they actually wrote — not compose fresh ones for
the letter. Fresh sentences in "voice" are indistinguishable from the
delegate's draft voice and defeat the exercise. **No candidate sentences
are offered here on purpose**: supplying them, even as examples, would
be writing the operator's answers. The only delegate-side work left
once the author supplies them is mapping each sentence's register word
into `styles` and re-running the gate.

## Q5 — one sentence that reads as somebody else's (slot 6)

**What the answer changes:** one sentence deleted or rewritten, and
`hollowRuled` gaining or losing its signature. Gate:
`npm run check:copy-contract` (`hollow-count-worse`, `hollow-rule-stale`).

**Delegate's recommendation:** the author should pick from the census
printed by `npm run check:copy-contract --print-hollow` (sentences with
no place, time, price, person, platform, thing to carry, or action,
beside no link) — picking from the census is the exercise; inventing a
sentence from memory risks naming a line that no longer ships. As with
Q2, that printout currently fails on the uncontracted `/dates` section,
so the census is deferred to a green build; the slot stays bracketed
until then.

## Q3 — the refusal-list pick (not a bracket)

The author asked the delegate for ideas and the delegate filed 11
candidates in the letter's table (2026-11-19). The open act is the
author's pick: which rows become refusals, which go. **Recommendation:**
pick row-by-row in answer form (e.g. "keep 1, 5, 7; drop 2") rather
than a blanket "keep all" — a blanket pick makes the table a wish list
again. No delegate recommendation on individual rows is offered:
whether, say, a member count or a schedule-in-words is refused is the
club's call, and the delegate's guess would be recorded as the author's
word.

## How this unblocks Topic 4 (and where it stops)

1. Operator fills slots 1–6 (and picks the Q3 rows) in their own words;
   changes `status: unsent` → `status: sent`.
2. Delegate re-runs `npm run check:copy-contract`; the gate fails while
   any bracket remains under `sent`.
3. Delegate then moves each contract row's `audience`/`goal`/`style` to
   the author's words and re-runs the gate — only with the operator's
   word, per the letter's own rules.
4. MS39 un-pauses only when the letter reads `sent` and the gate is
   green.

This brief stops at step 0. No Topic 4 research was executed, no answer
was written in the operator's voice, and the letter is byte-identical
to its pre-task state (hash above).
