# Every parked ask, priced against the artifact this round ships — 2026-12-07

**What this document is.** `PLAN.md` §Parked holds the asks this seat is not permitted to answer, and each one
carries a number so the operator's letter can be a decision rather than a guess. **MS28** (**S044**, opened
2026-11-15) existed to make those numbers real. They were real once. This round re-measured every one of them
against `dist/client` built **2026-12-07** on `staging` at tip `32efa74`, plus `npm run render:snapshot` for
the two Worker-rendered routes (`/`, `/dates`, **ADR-0012**/**MS50** — the build emits no file for them), on
Linux native, Node 24.22.1, Firefox headless.

**What changed in the rig, not in the site.** `check:plan` now has a **rule 13**: a §Parked row that prints a
px/gzip/bytes figure *and* a cost verb must name the instrument that printed it and an `@measured YYYY-MM-DD`,
and a stamp older than **60 days** — the same bar `check:figures` applies to measured claims in tracked prose —
fails the row. Three plantings take a row that already satisfies the rule and strip one half of its provenance
(probe removed, date removed, date moved 90 days back), so a green run proves the detector read a live row
rather than a literal it was handed (**D268**). @measured 2026-12-07 by `npm run check:plan:selftest`:
**27 plantings, all detected; 2 negative controls held; control clean (79 milestones)** @measured 2026-12-07.
Three of those plantings arrived later the same day with rule **14** (**S206**, **D601**); the rule-13 count
this letter introduced is **24**. Reasoning in **D593**, ruling **S198**.

Nothing here ships a page, a route, a sentence or a byte. Nothing was pushed, merged or deployed (**D42**, **D124**).

---

## 1. The asks whose price moved

| ask | the number the row carried | the number measured now | the probe |
|---|---|---|---|
| **the hero's primary control at the phone fold** (Operator ToDo 44, became **MS66** under **S147**) | control **981-1029** at 320x844 — **137px** of its top past the line, **185px** of removal needed to bring it fully on screen @measured 2026-11-30 | control **817-865**: its **top is 27px above** the line and only **21px** of removal is needed; at 390x844 it runs **783-831**, entirely above. The block ends **80.7px** past the fold against `check:card-size` R4's **141px**, so the ruled bound has **60.3px** of headroom @measured 2026-12-07 | `FOLD_WIDTHS=320,390 node design/fold-answers.mjs --no-build`; `npm run check:card-size` (**10 measurements, 14 cards, 0 findings**) |
| **hiding the horizon band on phones** (round-3 read §10, **MS27**) | hiding costs **+715px of page at 390** (band **714.6px** of a **4,740px** page, 15%, painting **157,776px²**) @measured 2026-11-15 | the sign was wrong as well as the size. Hiding the band **removes** **−288px** of page at 390 (**4,372 → 4,084**; band **287.6px**, painting **64,440px²**), **−441px** at 1240 (band **440.8px**, **244,998px²**), **−252px** at 320 (band **252.4px**, **41,702px²**). The height a phone would gain is **more than double** R4's entire fold budget @measured 2026-12-07 | `node design/plates-price.mjs --no-build` |
| **the 768/1024 boundary sweep** (when a schedule row stacks) | row flips at `lg` (1024) where the copy lane is **417px**; a `md` flip priced at **481px stacked vs 253px horizontal** at 900; needs a plate cap smaller than **323** @measured 2026-11-11 | at **1024** the row is horizontal: card **948x172**, copy lane **710px**. At **900** it stacks: card **840x316**, copy **792x140** — the flip is **+144px per printed date**, **+288px** on a page with two. At **768** the stacked card is **708x316**: below the flip the width moves and the height does not. The **323** cap is read from `EventArt.astro`'s `.event-slot`, not remembered @measured 2026-12-07 | `node design/schedule-geometry.mjs --no-build --routes /dates --widths 1240 1024 900 768` |
| **the date chip on the mobile nav row** (read §2, **MS25**) | un-park trigger: "a nav change that frees more than **54px** at the 320 floor" @measured 2026-11-16 | the shipped row `Dates 9 Dec · Chat · Join` needs **266 of 276** — **10px** of slack. The cheapest candidate the probe carries is `Schedule · Chat` at **249**, i.e. it frees **17px**, not 54. Every date-bearing candidate overflows: `21 Nov · Chat · Ways in` **294**, `Sat 21 Nov · Chat · Join` **295**, `Sat 21 Nov · Chat · Ways in` **318**. The trigger **cannot fire** on the current label inventory; it needs a set fitting **222px or less** @measured 2026-12-07 | `node design/nav-fit.mjs --no-build` |
| **the `∑` in the nav wordmark** (record row, **S050**/**D379**) | `Matheapolis` needs **257 of 276**, `∑ Matheapolis` needs **279 — 3px over** @measured 2026-11-16 | with this round's labels the plain lockup needs **234** (**42px** slack) and `∑ Matheapolis` needs **256** (**20px** slack). The row arithmetic now admits the glyph; the ruling that refused an *unexplained* mark is untouched @measured 2026-12-07 | `node design/nav-fit.mjs --no-build` |
| **the inline-SVG arrow for outbound links** (round-3 read §2, **MS27**) | `/schedule` ships **15 arrow glyphs** as text in its **10,610** gzipped bytes @measured 2026-11-15; sprite cheaper from **3 clusters** (**D300**) | the artifact paints **5 arrow glyphs across 2 of 6 pages** (`/` **4**, `/chat` **1**). Re-run of the crossover: sprite cheaper from **3 clusters** on both shapes; `/` carries **1** cluster, `/dates` **2** — two surfaces, so the trigger has not moved @measured 2026-12-07 | `node design/link-ceiling.mjs`, `node design/platform-mark-cost.mjs --sweep-only` |
| **a CSS override in a grill round that matched nothing** (**D426**, **S060**) | `[class~="x"]` is **(0,1,0)**; the shipped rule is `.x[data-astro-cid-…]`, **(0,2,0)**, so the override is inert @measured 2026-11-17 | confirmed against this round's bytes: the emitted rule is `.horizon__plate[data-astro-cid-s4kneija]{width:100%;max-width:698px;display:block}` and **no** `[class~="horizon__plate"]` rule exists anywhere in `dist/client/_astro` @measured 2026-12-07 | `grep -o '[^{}]*horizon__plate[^{}]*{[^}]*}' .design/rendered/index.html` |
| **the platform-mark sprite trim** (**MS79**, closed 2026-12-07) | three glyphs declared, two painted; trim saves **606 / 583 gzip** @measured 2026-11-13 | the element a card page ships is **2,973 raw / 1,370 gzip** and defines exactly the two symbols it draws; the whole table would add **+2,151** on `/` and **+2,137** on `/dates` against the trim's **+1,544 / +1,550** @measured 2026-12-07 | `node design/platform-mark-cost.mjs` |

## 2. The ask whose premise was false

**"an explanation line for the remembered platform"** (**S022**, **B4(c)**) carries the trigger "when the copy
lane has **44px** of headroom at 1240 that a sentence fits in". There is no such headroom, and that is a
finding, not a price: a card's height is its content, so a sentence does not fit *into* a row — it makes the
row taller.

`node design/explanation-line-price.mjs` (new this round, tracked, listed in `design/README.md`) copies the
artifact into `.design/tmp-explanation-line-price/`, plants one `text-label` line in every
`[data-copy-prose]` lane, and measures control and plant with the probe the row-geometry gates already use.

@measured 2026-12-07 (Linux native, Firefox headless):

| viewport | `/dates` rows | page delta | `/` card | page delta |
|---|---|---|---|---|
| 1240 | 172 / 196 → 196 / 196 (**+24** on the short row) | **+24px** | 272 → 296 (**+24**) | **0** (the band sets the page height there) |
| 390 | 380 / 404 → 404 / 404 (**+24**) | **+24px** | 468 → 492 (**+24**) | **+24px** |
| 320 | 400 / 424 → 424 / 424 (**+24**) | **+24px** | 468 → 492 (**+24**) | **+24px** |

One line costs **24px per printed card**, **48px** on a page with two rows. The only reserve that could pay for
it is the fold budget: R4 allows **141px** of overrun and the block currently uses **80.7px**, so a single line
leaves **36.3px** @measured 2026-12-07 by `npm run check:card-size`.

## 3. Two asks this round found, priced, and parked rather than acted on

**a. Astro emits every template comment into the page.** `node design/dist-unpainted-bytes.mjs` @measured
2026-12-07 counts **98,661 raw / 41,393 gzip** bytes of `<!-- … -->` across the six served pages —
**59.3%** of the gzip a visitor downloads as HTML:

| page | comments | raw | gzip | page gzip | share |
|---|---|---|---|---|---|
| `/404` | 12 | 15,625 | 6,557 | 9,200 | **71.3%** |
| `/past` | 12 | 15,625 | 6,573 | 9,325 | 70.5% |
| `/join` | 12 | 15,625 | 6,576 | 9,967 | 66.0% |
| `/dates` | 14 | 18,948 | 7,871 | 13,214 | 59.6% |
| `/` | 13 | 17,164 | 7,251 | 14,307 | 50.7% |
| `/chat` | 17 | 15,674 | 6,565 | 13,782 | 47.6% |

The longest single comment is the **2,899-byte** skip-link note, painted on every page. This is parked, not
done, for a specific reason: stripping comments is a build change, and comments are the handles several gates
select on (**D173**) — `check:join` and `check:naming` both carry clean controls that *assert a fact lives only
in a comment*. A strip that silently removes those controls would make a gate quieter while looking the same.

**b. The outbound ceiling had two denominators, and they disagreed.** @measured 2026-12-07,
`node design/link-ceiling.mjs` reported `/dates` at **8 anchors outside the footer (6 distinct URLs)** and
printed `OVER the limit`, while `npm run check:rsvp-page` reported the same page **ok**: **8 anchors → 6 URLs →
4 hosts**, and **S181**/**D577** ruled the ceiling on **hosts** (limit **6**). Both instruments were reading the
same bytes; only one of them was the rule. **Resolved the same round:** the operator ruled **hosts** (**S199**,
**D594**), the probe now verdicts on hosts and prints anchors and URLs as context, and the re-taken ceiling is
**5 destinations on `/` of 6 served pages** with `/dates` at **4 hosts** — nothing over **6** @measured 2026-12-07
by `node design/link-ceiling.mjs` and `npm run check:rsvp-page`.

**c. (Recorded, not new.) Two horizon leaves still ship unpainted.** `horizon-euclid1903.-C5zpbMq.png`
(**234,773** raw / **234,790** gzip) and `horizon-radio1922.DF1DcIHr.png` (**305,489** / **305,053**) —
**540,262 bytes**, **29.0%** of the **1,861,100**-byte artifact (30 files, measured on a clean `npm run build`
@measured 2026-12-07) and **33.2%** of its 13 carried assets. The
share fell from **51.6%** because the artifact grew, not because the leaves shrank: the same 540,262 bytes
against a 1,047,320-byte artifact @measured 2026-11-16. A percentage without its denominator is a claim about a
byte count that moves every round — and the denominator itself is not stable: a run of this probe taken while a
browser gate had left measurement copies inside `dist/client` read 31 files and 1,918,487 bytes, 57,387 bytes of
scratch that no visitor downloads @measured 2026-12-07. The artifact total is therefore quoted from a clean build,
and the probe now prints the page list it searched so a reader can see what went into the number.

## 4. What the measurements said about the instruments

Four probes were wrong before they were right, and each fix is in this round's commit:

1. **`design/grill/row-measure.js` measured before the faces settled.** @measured 2026-12-07 the same page at
   320x900 posted **4,984px** of page height unsettled and **4,763px** settled — **221px**, **4.6%** of the
   page. A probe whose numbers disagree with `check:render`'s by 4.6% cannot be cited beside them. It now waits
   for the fonts, as `nav-fit.js` and `fold-answers.js` already do.
2. **`design/fold-answers.mjs` aborted on the first missing handle.** It now collects the viewports whose
   handles are gone and prints them (`hero.missing`) instead of exiting, because a page that stopped declaring
   a line is a finding, not a crash.
3. **`design/link-ceiling.mjs` did not count arrow glyphs.** It printed "6 anchors" while four arrow glyphs sat
   inside those anchors; the glyph count is now printed per route and in `--json`.
4. **`design/dist-unpainted-bytes.mjs`'s haystack walked `dist/client` only.** `/` and `/dates` are
   `prerender = false`, so their asset references live only in `dist/server/entry.mjs`; the walk reported **4**
   orphaned assets — **614,498 bytes** — including `join.jpg` and `venue.jpg`, both painted by the home page.
   That is the **S191**/**D586** denominator class sitting in a probe rather than a gate: the instrument's page
   list was the build's file list, not the artifact the Worker serves. Fixing the haystack exposed a second
   failure of the same class: the page list comes from `builtPageFiles()`, which **silently drops a served route
   whose file is not on disk**, so running the probe after `npm run build` alone — before `npm run render:snapshot` —
   searched four pages and called **6** assets orphans, **1,475,804 bytes, 79.3%** of the artifact, hero plate
   included @measured 2026-12-07. The probe now compares its page list with `servedRoutes()` and **refuses**
   (exit 1, with the command to run) rather than printing a number for an artifact it cannot see — the
   **S192**/**D587** rule, applied to a probe.

## 5. What the operator owed, ranked — and what they ruled

Four asks in §3 and §Parked needed a decision this seat is not allowed to make. The operator answered all four
on 2026-12-07; each answer is recorded with the ruling that made it, and the parked rows in `PLAN.md` §Parked
now carry the ruling and the trigger that would re-open it. The recommendations below are kept as written, so a
reader can see what the letter asked before it was answered.

**1. Which denominator the ceiling is counted on.** (a) hosts, as shipped; (b) anchors, which would make
`/dates` over the limit today. **Recommendation: hosts** — a calendar page's outbound count is proportional to
the number of dates it prints, so an anchor ceiling turns the site working into the site failing (**D358**'s
"do not add URLs to satisfy a gate" is the same rule read from the other side). Pro: the gate and the ruling
already agree; no code moves. Con: two instruments print two words for one rule, which is a trap for the next
session. Access: none — it is a ruling. Measurement that would change the ranking: a route whose host count
stays under 6 while its anchor count crosses the fold budget.

**Ruled: hosts** (**S199**, **D594**). The rule was already the gate's; the change is to the instrument that
disagreed with it. `design/link-ceiling.mjs` now reads hosts with the gate's own `hostOf()` and prints the
anchor and URL counts as context only — re-taken @measured 2026-12-07: **ceiling 5 destinations on `/` of 6
served pages**, `/dates` **4 hosts** from **8 anchors / 6 URLs**, nothing over **6**.

**2. Whether the template comments ship.** (a) leave them; (b) strip them post-build; (c) shorten the
longest ones. **Recommendation: (a) for now, and park (b) with the instrument it needs.** Pro of (a): the
comments are the provenance the repo's own rules require inside the components, and three gates read them.
Con: **41,393 gzip** is more than half of every page's HTML and the visitor pays it on every request. Pro of
(b): the cheapest real byte saving in the artifact. Con: it has to be proven not to silence a gate first.
Access: `astro.config.mjs` or a post-build step, no new binding. Measurement that would change the ranking:
run the whole `verify` set against a comment-stripped fixture and diff the findings — that probe does not
exist yet, and it is the trigger the parked row names.

**Ruled: leave them; the strip stays parked with that instrument as its trigger** (**S200**, **D595**). The
trigger is now written as a command-shaped thing rather than a phrase: a probe that runs **every step of
`verify`** against a comment-stripped fixture and prints the findings per step, admitting the strip only when
no step's verdict changes. `node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit` lists no such
step @measured 2026-12-07, so the byte count stays in the row and the strip does not happen.

**3. Whether the remembered-platform line ships.** It costs **24px per printed card** and the fold reserve can
pay for one line on `/`. **Recommendation: no, until a visitor reports picking the wrong platform** — the row's
original trigger — because the line is copy about a mechanism only a returning visitor with a saved platform
can use, and `/dates` has no fold reserve left to give it twice.

**Ruled: no** (**S201**, **D596**). MS79 already put the same fact where a first-time reader meets it — the exit
label names the platform (**S195**, **D590**) — for zero extra height, and the copy contract is written for one
reader per page (**D449**). The row's original trigger, a visitor reporting the wrong platform, is the only
thing that can now un-park it.

**4. The date chip.** Parked; the trigger cannot fire on the current labels. Recommendation: leave it parked
and re-run `node design/nav-fit.mjs --no-build` the day any nav label changes. **Ruled: stays parked** — no
label in the current inventory frees the **54px** the trigger needs (**17px** is the best @measured 2026-12-07).

**5. The cost baseline.** The rig's own guard refuses a freeze taken from a run that starts above **6/16cpu**
(**D443**), and every run this round started above it (`verify` **8.9 → 8.8**, `verify:rig` **8.8 → 9.3**,
`verify:browser` **6.9 → 9.6** @measured 2026-12-07 from `.design/tmp-gate-logs/<set>/manifest.txt`).
**Ruled: wait for a quiet run rather than `--force`** — the baseline stays at the **2026-12-06** deploy/browser
freeze and the **2026-12-07** rig freeze, and a `+25%`–`+34%` raw reading on a green set is a stale baseline, not
a regression; read the free-CPU normalisation the guard prints before calling it one.

## 6. Re-run everything

```
npm run build && npm run render:snapshot
npm run check:plan && npm run check:plan:selftest
node design/schedule-geometry.mjs --no-build --routes /dates --widths 1240 1024 900 768
node design/nav-fit.mjs --no-build
node design/plates-price.mjs --no-build
node design/explanation-line-price.mjs --no-build
node design/dist-unpainted-bytes.mjs
node design/link-ceiling.mjs
node design/platform-mark-cost.mjs --sweep-only
```

Every figure above names its probe and its date, which is the point of **S198**: the next session re-runs the
command and finds out whether the number is still true, instead of trusting this file.

**One correction to this letter, made in the same round it was written.** Rule 13's cost-verb filter was
asserted in its code comment and never tested. Copying the gate with `COST_CLAIM` replaced by `/./` produces
**0** rule-13 findings on the shipped table, the same as the shipped detector @measured 2026-12-07, so no
planting on the live artifact proved the verb half does anything; raising `MAX_PRICE_AGE_DAYS` from 60 to 150
does make a planted 90-day stamp go undetected, which proves the age half is load-bearing. The selftest now
plants a design constant with a probe name and a fresh stamp into a live parked row and requires the detector
**not** to flag it: **27 plantings detected, 2 negative controls held** @measured 2026-12-07 by
`npm run check:plan:selftest` (**S202**, **D597**) — the second control belongs to rule **14**, which reads only
the gate row's artifact column and must stay silent for a path written in its description column (**S206**).
