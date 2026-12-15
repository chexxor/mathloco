# Ratify request — `check:reference-images` — 2026-12-15 — all four frames are size-stale; re-baseline under an operator commit

Round 20 (goal **mxo0csdd**) changed every route's composition, and the page heights moved with it.
The four committed reference pictures (`design/reference/*.png`, re-baselined at `532fbfc` under
**S231**/**D666** for the round-19 chrome) now fail on size before a single pixel is compared.

## The gate's exact output

`npm run check:reference-images` at the round-20 tip `eda57e1`, full output at
`.design/tmp-refimg-round20.txt` (exit 1):

```
root-1920:   size mismatch: the / shot ... is 1920x3895 but the reference design/reference/root-1920.png is 1920x3942 — the composition changed size; look at both pictures, then re-baseline under an operator commit
dates-1920:  size mismatch: the /dates shot ... is 1920x1256 but the reference design/reference/dates-1920.png is 1920x1443 — the composition changed size; look at both pictures, then re-baseline under an operator commit
join-1920:   size mismatch: the /join shot ... is 1920x2104 but the reference design/reference/join-1920.png is 1920x2301 — the composition changed size; look at both pictures, then re-baseline under an operator commit
chat-1920:   size mismatch: the /chat shot ... is 1920x1950 but the reference design/reference/chat-1920.png is 1920x2123 — the composition changed size; look at both pictures, then re-baseline under an operator commit

4 finding(s)
```

## What moved, and by how much

| Route | Reference height | Shot height | Delta | The round's move behind it |
|---|---|---|---|---|
| `/dates` | 1443 | 1256 | **−187** | item 12 (`724079b`): the venue strip (3.73:1) came off the page |
| `/join` | 2301 | 2104 | **−197** | item 11 (`2542086`): the meeting card became the one-line pointer |
| `/chat` | 2123 | 1950 | **−173** | item 11 (`2542086`): the meeting card became the one-line pointer |
| `/` | 3942 | 3895 | **−47** | the round's chrome/type moves (item 10's wordmark, item 13's caption, the gutter's reflow) — the card stays on `/`, so no single deletion accounts for it |

The three structural deletions are attributed to the items that made them; `/`'s −47 is the round's
cumulative chrome, and the pictures are the check on it — which is the gate's own instruction.

## The new shots

This run's shots are at `.design/tmp-ref-check/composition-{root,dates,join,chat}-1920.png`
(gitignored scratch — regenerate with `npm run check:reference-images`; the gate prints the paths
every run). The block-stack dump in the same output shows what each frame now carries, e.g. `/dates`
"painted 0" plates and the freshness clause at top 1629 — the venue strip is gone from the picture,
not just the DOM.

## What re-baselining would take (the operator's act — the frames are frozen and the delegate did
## not touch them)

`node design/reference-shot.mjs` re-shoots the four frames through composition-shot's two-pass
mechanism (**D282**), exactly as `532fbfc` did under **S231**. The gate's own line governs the
ratification: **"look at both pictures, then re-baseline under an operator commit"** — the visual
pass (old frame against new, on each route) is part of the act, not a formality after it. Rule 0's
shape holds: the delegate's commits this round carry zero diff on `design/reference/`; this request
and the regenerated box SVGs (`design/render/*-1920-boxes.svg`, committed with the same-day
`check-fingerprint` request) are the delegate's evidence for it.

Until the operator re-baselines, this gate stays red in the **browser** set — it is not in `verify`
(the deploy set read **178 ok / 0 failed** at `eda57e1`, manifest
`.design/tmp-gate-logs/deploy/manifest.txt`), so the red is named here rather than hidden, and the
same-day `check-lanes` and `check-fingerprint` requests carry the other two frozen surfaces the
round moved.