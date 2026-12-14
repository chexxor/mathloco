# Ratify request — `check:lanes` — 2026-12-14 — the full-bleed footer's box starts at 0

Round 19 chrome rework (**S229**/**D664**). The footer left the page shell so its `ink` ground spans the
viewport (the operator's visitor question: "shouldn't the footer span the entire width of the document?").
Every inner box kept its place — body [378-941], exits [941-1542] @1920, the frozen `prose-end` lane and
the round-18 §4a geometry intact — but the footer ELEMENT is now a direct child of `body`, so the container
the gate's predicate matches (`footer`) measures a box that starts at the viewport's left edge.

## The gate's exact output

`npm run check:lanes` on the built page, window 1920+12 scrollbar correction, full output at
`.design/tmp-lanes-round19.txt` (exit 1):

```
  FAIL unnamed-lane  / @1920: unnamed-lane 0 — name this object or remove it
  FAIL unnamed-lane  /dates @1920: unnamed-lane 0 — name this object or remove it
  FAIL unnamed-lane  /join @1920: unnamed-lane 0 — name this object or remove it
  FAIL unnamed-lane  /chat @1920: unnamed-lane 0 — name this object or remove it

4 lane finding(s).
```

The measured starts @1920 on every route are the previously named set plus one value:

```
/         starts [0, 378, 402, 498, 538, 941, 1141]
/dates    starts [0, 378, 402, 538, 597, 941]
/join     starts [0, 378, 402, 498, 538, 774, 941, 1170]
/chat     starts [0, 378, 402, 538, 777, 941, 1175]
```

## What the number is

**0 is the left edge of the site's exit band**: the full-bleed `<footer>` element, now a direct child of
`body` (Layout.astro renders it after the shell), whose box runs from the viewport's left edge to its
right edge (`[0-1920]` in the gate's own container dump, `footer.bg-ink.text-band-text (1 kids)`). It is
not a content lane — no sentence sits at it; it is the band's own ground.

## What amending `design/lanes.json` would take (the operator's act — the file is frozen at f2246cc and
the delegate did not touch it)

One lane name (e.g. `bleed: 0` or `viewport-edge: 0`) added to all four routes' lists. **The cap bites
first**: `/join` already names seven lanes — the shape S227/2a ratified, at the gate's CAP of 7 — so
naming an eighth for `/join` trips `lane-cap` unless the CAP constant in `scripts/check-lanes.mjs` moves
to 8 (also the operator's edit) or the operator rules another way. The other three routes sit at 5/5/6
and take the name without touching the cap.

Everything else about the run is unchanged: no overflow finding at any width (scrollWidth equals the
layout viewport on all four routes at all three widths), the inner boxes measure exactly as the
round-18 ruling left them, and `design/lanes-classified.json`'s classification of every non-footer start
still holds (the only new start is the band's own 0).
