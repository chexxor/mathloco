# Ratify request — `check:lanes` — 2026-12-15 — the apparatus lane moved 1141 → 989 under the 48px gutter

Round 20, work-order item 1 (goal **mxo0csdd**, commit `ca45ef5`): `--layout-column-gap` 200px → 48px
at both occurrences (`src/styles/global.css`, `.shell` and the `.take-up-list` mirror). The shell's
second column on `/` starts at prose-end plus the gutter: **941 + 48 = 989**, where the ratified lane
`apparatus: 1141` measured 941 + 200. The object the lane names did not change; the gutter it sits
after did.

## The gate's exact output

`npm run check:lanes` at the round-20 tip `eda57e1` on the build `verify` produced at
2026-12-15T08:08:45Z, window 1920+12 scrollbar correction, full output at
`.design/tmp-lanes-round20.txt` (exit 1):

```
  FAIL unnamed-lane  / @1920: unnamed-lane 989 — name this object or remove it

1 lane finding(s).
```

The measured starts @1920 on every route:

```
/         starts [0, 378, 402, 498, 538, 941, 989]
/dates    starts [0, 378, 402, 538, 597, 941]
/join     starts [0, 378, 498, 774, 941, 1170]
/chat     starts [0, 378, 777, 941, 1175]
```

`/dates`, `/join` and `/chat` match their named sets exactly. `/join` and `/chat` no longer measure
`card-inset: 402` or `card-facts: 538` — the meeting card left those two routes for the one-line
pointer under item 12's companion commit `2542086`; a named lane no object measures is the lanes
selftest's own clean-control shape ("an unused named lane"), not a finding.

## What the number is

**989 is the apparatus column's contents on `/`** — the thread rows, in the gate's own container dump
(`.design/tmp-lanes-round20.txt`):

```
    li.py-2.text-body (2 kids) [989-1542] — "Proofs a machine checks — Lean, and what it does to a proof "
    li.py-2.text-body (2 kids) [989-1542] — "Steps you can undo — algorithms that lose nothing, drawn as "
    li.py-2.text-body (2 kids) [989-1542] — "What a language model changes — about doing mathematics, and"
```

The same object `apparatus: 1141` has always named, moved left by exactly the gutter's delta
(200 − 48 = 152px). It is not a new object and no sentence moved to it; the column it sits in got
wider, so its left edge followed the prose column's right edge inward.

## What amending `design/lanes.json` would take (the operator's act — the file is frozen and the
## delegate did not touch it)

Move `apparatus` **1141 → 989**. The name stays (it names the same object at a new x); no other lane
value moves — every other named start on every route still measures within ±2px of its name this run.
The cap is untouched: `/` still names seven lanes (bleed, origin, card-inset, rail, card-facts,
apparatus, prose-end) against the CAP of 8 that **S230**/**D665** set. `design/lanes-classified.json`'s
classification of the apparatus column still holds — this is a relocation, not a new object — though
the file's own prose may want the new figure when it is next touched.

Everything else about the run is unchanged: no overflow finding at any width, the 1440 and 390
windows publish containers as always (the gate asserts only at the ratified width, 1920), and the
band's `bleed: 0` lane still measures on all four routes.