# Ratify request — `check:reference-images` — 2026-12-14 — the four frames moved by the chrome rework

Round 19 chrome rework (**S229**/**D664**): the header separates by a bottom-edge-only hairline instead of
S027/D295's four-sided ring, and the footer's `ink` band is full-bleed — its ground spans the viewport
instead of stopping at the shell's margins. Both changes paint pixels the committed reference pictures do
not carry, on all four routes. The delegate did not touch `design/reference/` (Rule 0).

## The gate's exact output

`npm run check:reference-images` at 1920 on the built page, full output at `.design/tmp-refimg-round19.txt`
(exit 1, budget 0.40%):

```
root-1920: 3.95% of pixels differ from design/reference/root-1920.png (budget 0.40%) — FAIL
dates-1920: 10.79% of pixels differ from design/reference/dates-1920.png (budget 0.40%) — FAIL
join-1920: 6.83% of pixels differ from design/reference/join-1920.png (budget 0.40%) — FAIL
chat-1920: 7.33% of pixels differ from design/reference/chat-1920.png (budget 0.40%) — FAIL

4 finding(s)
```

## What the numbers are

Each share is the pixels the two chrome changes repaint against the ratified frame: the band's ground now
runs edge to edge (the columns that used to be paper from the shell's margin to the viewport edge are
ink), and the header's ring rows (top and both sides) are gone in exchange for its bottom row. The
`/dates` share is the largest because its frame is the shortest (2,770,560 px), so the band's repaint is
the biggest slice of it.

## The render to look at beside the references

The gate's own shots, one load of the current build per route:
`.design/tmp-ref-check/composition-{root,dates,join,chat}-1920.png` (@2026-12-14 16:23-16:24). The
footer band in each runs to both edges of the frame; the header carries one hairline row under the bar.

## What re-baselining takes (the operator's act)

The gate's own drift line names it: look at the shot beside the reference, then re-baseline under an
operator commit — `node design/reference-shot.mjs` re-shoots the four frames through the same two-pass
mechanism (D282) and the commit is the ratification. Until then `check:reference-images` stays red by
design: it compares against the committed pictures, and a frame that moved is a finding (D662).
