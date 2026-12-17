# Ratify request — `check:fingerprint` — 2026-12-16 (second version) — eight starts/ends findings @1920 from the /join dedup and the stacked footer exits

This supersedes the first version of this request (same day), which described the middot-separator
design; that design is gone. The operator's two letters of 2026-12-16 are what moved the geometry:

- **the ask-before-you-come paragraph left `/join`** (`06567ad`): the page's second Discord link went
  with it, so `/join`'s measured set loses the paragraph's boxes — the only route whose BODY moved.
- **the footer's exits stack vertically** (`df89357`): "the links in the footer don't fit horizontally,
  the 'join' links should be stacked vertically. Make each group stack vertically." Each purpose group
  is now a vertical column — the club's own surfaces (`span [1228-1340]`), then the club's platforms
  (`span [1388-1542]`, in `EXIT_BAND_PLATFORMS` order, rule 6c held) — so the band's text boxes moved
  on ALL four routes: the right-aligned platform column's links end at 1542, the surfaces column ends
  at 1340, 48px of air between (the band's own section spacing).

## The gate's exact output

`npm run check:fingerprint` at the tip `df89357`, inside the browser-set run of 2026-12-16
(full output preserved at `.design/tmp-fingerprint-footer-stacks.txt`, exit 1). The measured sets
@1920 (window 1920+12 scrollbar correction), the gate's own clustered output:

```
  /           leaves= 46  starts [378, 402, 418, 498, 538, 554, 1228, 1287, 1380, 1388, 1399, 1449]  ends [474, 498, 542, 572, 576, 598, 700, 890, 917, 941, 1050, 1076, 1193, 1340, 1433, 1491, 1542]
  /dates      leaves= 29  starts [378, 402, 418, 538, 597, 1228, 1287, 1380, 1388, 1399, 1449]  ends [498, 514, 572, 581, 617, 917, 941, 1340, 1433, 1491, 1542]
  /join       leaves= 46  starts [378, 402, 498, 798, 1194, 1228, 1287, 1380, 1388, 1399, 1449]  ends [474, 572, 726, 941, 1122, 1340, 1433, 1491, 1518, 1542]
  /chat       leaves= 54  starts [378, 437, 777, 835, 1175, 1209, 1228, 1287, 1380, 1388, 1399, 1449]  ends [486, 572, 745, 885, 941, 1143, 1258, 1340, 1433, 1491, 1542]
```

Eight findings (starts + ends on each of the four shipped routes), verbatim shape:

```
  FAIL starts-mismatch  / @1920: measured starts [... 554, 1228, 1287, 1380, 1388, ...] != ratified [... 554, 1019, 1155, 1232, ...]
  FAIL ends-mismatch  / @1920: measured ends [... 1076, 1193, 1340, 1433, 1491, 1542] != ratified [... 1076, 1131, 1193, 1208, 1375, ...]
  FAIL starts-mismatch  /dates @1920: ... != ratified [...]
  FAIL ends-mismatch  /dates @1920: ... != ratified [...]
  FAIL starts-mismatch  /join @1920: measured starts [... 798, 1194, 1228, 1287, ...] != ratified [... 798, 1019, 1155, 1194, ...]
  FAIL ends-mismatch  /join @1920: measured ends [... 941, 1122, 1340, ...] != ratified [... 941, 1122, 1131, 1208, 1375, ...]
  FAIL starts-mismatch  /chat @1920: ... != ratified [...]
  FAIL ends-mismatch  /chat @1920: ... != ratified [...]

8 fingerprint finding(s).
```

(Full lines with every number are in the preserved log.)

## What the amendment would be

Replace the four shipped routes' @1920 sets in `design/edges.json` with the measured sets above —
the same mechanism `cd6f679` used, same attribution shape (the `_note` carries the amendment and its
authority: the operator's two letters of 2026-12-16, this request). `/conduct` stays out of the
gate's `ROUTES` list (that gate edit is still a separate decision, parked from MS75).

Caveat: these sets come from ONE browser-set run. The MS75 amendment was taken "stable across two
consecutive runs"; the amendment commit should re-run the browser set so the ratified numbers come
from a second, confirming run.

## The recommendation

Approve. Both moves are the operator's own letters executed; every shift is the stacked columns'
geometry plus the paragraph's boxes, and nothing else moved — root, dates and chat measure silent
against their reference frames (0.03 / 0.09 / 0.06% of pixels, budget 0.40%, same run).