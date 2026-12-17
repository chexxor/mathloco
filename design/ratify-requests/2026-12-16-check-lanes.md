# Ratify request — `check:lanes` — 2026-12-16 — the stacked footer exits add two container starts; name them, or take the one-column alternative that needs no naming

The operator's letter of 2026-12-16 (follow-up): "the links in the footer don't fit horizontally, the
'join' links should be stacked vertically. Make each group stack vertically." Each purpose group in
the exit band became a vertical column (`df89357`):

- `span.flex.flex-col (2 kids) [1228-1340]` — the club's own surfaces: Add to a calendar, Conduct.
- `span.flex.flex-col (3 kids) [1388-1542]` — the club's platforms: Join the Meetup group, Join the
  Discord server, Join the Facebook group (`EXIT_BAND_PLATFORMS` order, rule 6c held, D584).

The gate's container predicate counts each span: two new measured container starts on all four
routes at @1920 — **1228** and **1388** — and neither matches a named lane within TOL. Eight
findings, verbatim:

```
  FAIL unnamed-lane  / @1920: unnamed-lane 1228 — name this object or remove it
  FAIL unnamed-lane  / @1920: unnamed-lane 1388 — name this object or remove it
  FAIL unnamed-lane  /dates @1920: unnamed-lane 1228 — name this object or remove it
  FAIL unnamed-lane  /dates @1920: unnamed-lane 1388 — name this object or remove it
  FAIL unnamed-lane  /join @1920: unnamed-lane 1228 — name this object or remove it
  FAIL unnamed-lane  /join @1920: unnamed-lane 1388 — name this object or remove it
  FAIL unnamed-lane  /chat @1920: unnamed-lane 1228 — name this object or remove it
  FAIL unnamed-lane  /chat @1920: unnamed-lane 1388 — name this object or remove it

8 lane finding(s).
```

Full output at `.design/tmp-lanes-footer-stacks.txt`.

## Option (a) — name the two columns (the amendment)

`design/lanes.json` gains two names and both joins every route's list:

- `exits-surfaces: 1228` — the club's own-surfaces column (the proposal; the name is the ratifying
  act's, per the file's rule that every lane name is a description of an object in words)
- `exits-platforms: 1388` — the club's platforms column

The cap moves: `/` 7→9, `/dates` 6→8, `/join` 8→**10**, `/chat` 7→9 — so `check-lanes`' CAP constant
moves 8→10, the cap's third and fourth yields after S227/2a's (6→7) and S230/D665's (7→8), and the
gate's selftest cap planting re-derives with it (c14d8c4 precedent: at CAP 10 a ten-name route passes,
so the planting must go to eleven or it proves nothing — the D471 class). The `_provenance` carries
the amendment with its authority (the operator's letter of 2026-12-16, this request).

## Option (b) — one column, no naming, no cap yield

The same letter also reads as: the whole nav stacks vertically, each group a run of links separated
by the band's 48px of air, right-aligned in ONE column. That shape adds no wrapper spans, so no new
container start appears and `check:lanes` stays green with the cap untouched — but the two groups
stop sitting side by side, and the band's exits read as one list of five rather than two categories.
It is a one-edit change to `Footer.astro` (the spans come off, `mt-12` on the platforms' first link
carries the group gap) and it retires this request unratified.

## The recommendation

**(a), unless the operator prefers the single column.** The two-column shape is what the earlier
letter of the same day ("organized by shared purpose or category") produced, and the follow-up says
"each GROUP stack vertically" — plural groups as distinct units, which the side-by-side columns carry
more honestly than one list. But the cap yield is real (8→10, two objects on every route), and (b)
buys the same vertical stacking with no cap cost at all; the choice between "categories side by
side" and "one tidy column" is the operator's design call, not the gates'.