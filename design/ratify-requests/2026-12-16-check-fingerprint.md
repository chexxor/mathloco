# Ratify request — `check:fingerprint` — 2026-12-16 — eight starts/ends findings @1920 from the footer regrouping and the /join dedup

The operator's letter of 2026-12-16 asked for two changes, both landed at `06567ad`:

- **the footer band's exits organized by shared purpose** (`src/components/Footer.astro`): a middot
  separator between the club's own surfaces (calendar feed, conduct) and the club's platforms
  (Meetup, Discord, Facebook in `EXIT_BAND_PLATFORMS` order). The separator is a text box in the
  band's nav, so every route's measured set at @1920 gains it and the platform links' starts shift
  left by its width (1019 → 991, 1155 → 1127; the ends 1131 → 1103, 1208 → 1180 follow).
- **the ask-before-you-come paragraph left `/join`** (`src/pages/join.astro`): the page's second
  Discord link went with it, so `/join`'s measured set loses the paragraph's boxes — the only route
  whose BODY moved; `/`, `/dates` and `/chat` moved by the band alone.

## The gate's exact output

`npm run check:fingerprint` at the tip `06567ad`, inside the browser-set run of
2026-12-16 (full output preserved at `.design/tmp-fingerprint-footer-dedup.txt`, exit 1). The
measured sets @1920 (window 1920+12 scrollbar correction), the gate's own clustered output:

```
  /           leaves= 46  starts [378, 402, 418, 498, 538, 554, 991, 1127, 1232, 1380, 1388, 1399, 1449]  ends [474, 498, 542, 572, 576, 598, 700, 890, 917, 941, 1050, 1076, 1103, 1180, 1193, 1375, 1433, 1491, 1542]
  /dates      leaves= 29  starts [378, 402, 418, 538, 597, 991, 1127, 1232, 1380, 1388, 1399, 1449]  ends [498, 514, 572, 581, 617, 917, 941, 1103, 1180, 1375, 1433, 1491, 1542]
  /join       leaves= 46  starts [378, 402, 498, 798, 991, 1127, 1194, 1232, 1380, 1388, 1399, 1449]  ends [474, 572, 726, 941, 1103, 1122, 1180, 1375, 1433, 1491, 1518, 1542]
  /chat       leaves= 54  starts [378, 437, 777, 835, 991, 1127, 1175, 1209, 1232, 1380, 1388, 1399, 1449]  ends [486, 572, 745, 885, 941, 1103, 1143, 1180, 1258, 1375, 1433, 1491, 1542]
```

The eight findings, verbatim:

```
  FAIL starts-mismatch  / @1920: measured starts [... 554, 991, 1127, 1232 ...] != ratified [... 554, 1019, 1155, 1232 ...]
  FAIL ends-mismatch  / @1920: measured ends [... 1076, 1103, 1180, 1193, 1375 ...] != ratified [... 1076, 1131, 1193, 1208, 1375 ...]
  FAIL starts-mismatch  /dates @1920: measured starts [... 597, 991, 1127, 1232 ...] != ratified [... 597, 1019, 1155, 1232 ...]
  FAIL ends-mismatch  /dates @1920: measured ends [... 941, 1103, 1180, 1375 ...] != ratified [... 941, 1131, 1208, 1375 ...]
  FAIL starts-mismatch  /join @1920: measured starts [... 798, 991, 1127, 1194 ...] != ratified [... 798, 1019, 1155, 1194 ...]
  FAIL ends-mismatch  /join @1920: measured ends [... 941, 1103, 1122, 1180, 1375 ...] != ratified [... 941, 1122, 1131, 1208, 1375 ...]
  FAIL starts-mismatch  /chat @1920: measured starts [... 835, 991, 1127, 1175 ...] != ratified [... 835, 1019, 1155, 1175 ...]
  FAIL ends-mismatch  /chat @1920: measured ends [... 941, 1103, 1143, 1180, 1258 ...] != ratified [... 941, 1131, 1143, 1208, 1258 ...]

8 fingerprint finding(s).
```

(Truncated here for reading; the full lines with every number are in the preserved log.)

## What the amendment would be

Replace the four shipped routes' @1920 sets in `design/edges.json` with the measured sets above —
the same mechanism `cd6f679` used for the Conduct band link, same attribution shape (the `_note`
carries the amendment and its authority: the operator's letter of 2026-12-16, this request).
`/conduct` stays out of the gate's `ROUTES` list (that gate edit is still a separate decision,
parked from MS75).

One caveat the operator should weigh: these sets come from ONE browser-set run. The MS75 amendment
was taken "stable across two consecutive runs"; the amendment commit should re-run the browser set
so the ratified numbers come from a second, confirming run.

## The recommendation

Approve. The move is the operator's own letter executed; the measured sets are the gate's own
clustered output, and every shift is the separator's width plus the paragraph's boxes — nothing
else moved (root and dates differ from the reference frames by 0.01-0.02% of pixels, inside the
0.40% budget, per the same run's `check:reference-images` output).