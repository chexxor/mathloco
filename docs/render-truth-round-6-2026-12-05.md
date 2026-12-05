# Round 6 — the render-truth register: fourteen defects, and the gate that holds each

**MS76**, rulings **S177–S192**, decisions **D573–D587**, landed on `staging` 2026-12-05. Linux native,
Node 24.22.1, Firefox 159.0.

The premise of the round is one sentence: **a defect that lives only in the rendered bytes is invisible to
every gate that reads `src/`.** `check:classes` proves a class resolves; `check:escapes` proves characters
are escaped; `check:outline` counts heading levels; the pixel probes measure boxes. None of them reads the
words a visitor sees. Fourteen defects were quoted out of `.design/rendered/*.html` and `dist/client/` at
tip `98d78ab` with the round's fixes stashed away, so each one is proven to reproduce before anything is
written about it:

```
git stash && npm run build && npm run render:snapshot
grep -oE '<li class="[^"]*"[^>]*>.{0,200}' .design/rendered/chat.html | head -3
git stash pop
```

Every defect below now has a detector that reads the **rendered artifact** — text nodes and attributes,
after `render:snapshot` — and a `--selftest` that plants the defect by name with the shipped artifact as
the clean control.

## The register

| # | Defect, as it read in the artifact | Reproduces? | Detector that holds it now | Its selftest @measured 2026-12-05 |
|---|---|---|---|---|
| F1 | `/chat` topic and its gloss meet with nothing between them: `…with draws<span … data-topic-gloss>how long a random walk lasts…` — painted as "drawshow" | yes | `check:prose-join` — `seam-no-separator`, `seam-no-space`, `gloss-empty`, `gloss-before-topic`, `topic-handle-missing`, `gloss-orphan` | **10 cases + the denominator guard, 0 wrong** |
| F2 | `/dates` printed `2026-12-05`, `2026-12-19`, `2026-12-09` — the third row dated before the second | yes | `check:date-order` — the printed order must equal `scheduleWindow().shown` (ascending on `/dates`, descending on `/past`) | **6 cases, 0 wrong** |
| F3 | Three identical `href="…/join"` and three identical group URLs; no per-date page anywhere on the page | yes | `check:claim-link` — every `[data-surface="row"]` with a calendar exit links to the URL `data/events.json` carries for that date; two rows sharing one exit fails | **14 cases, 0 wrong** |
| F4 | The page claims "each one links to the page the club posts its sign-up on" while printing no per-date link | yes (F3's consequence) | `check:claim-link` — the claim's needle is read from `design/copy-index/intents.json` **I21**, so the sentence and the rule cannot be edited apart | **14 cases, 0 wrong** |
| F5 | `Last checked Nov 13` on a page whose own `data-generated-on="2026-12-05"` | yes | `check:freshness` — `stamp-not-build-date`; every "Last checked" line equals the page's `data-generated-on` | **13 cases + the card-handle mutation + the age arithmetic, 0 wrong** |
| F6 | `12:00 pm – 1:00 pm` bare on `/dates`; `/past` printed `It met at Kowalski's Market, 6:00 pm – 8:00 pm.` with no zone | yes | `check:time-zone` — a painted hour without `zoneWord()`, a zone on an unset hour, a `<time>` contradicting its own `datetime`, a dated card with no `<time>` handle | **9 cases + the `zoneWord()` mutation, 0 wrong** |
| F7 | Eight sentences shipped verbatim on both `/` and `/dates` ("There is no syllabus…", "Bring nothing, prepare nothing…") | yes | `check:prose-repeat` — a run of 2+ consecutive body sentences on 2+ routes must be claimed by an intent row naming every route it sits on, with a ruling | **8 cases, 0 wrong** |
| F8 | The join plate ships `532/128` = 4.156:1 against the round-4 **R5** brief of **3:2** | yes | probe, not a gate (**D269**): `node design/plate-ratio.mjs` → `design/plate-ratio/report.json`. **4** plates on 6 routes, **4** off the brief, **0** upscaled; `join.jpg` is 1064x256, so 3:2 in a 532px slot needs 1064x709 — the file has 256 of height, so no crop can reach the brief | n/a (prints, exits 0) |
| F9 | `href="geo:44.9498412,-93.3824443?q=…"` on `/` and twice on `/dates` | yes | `check:ext-links` (scheme denominator: every outbound anchor on **every served route** must be https; `mailto:`/`tel:` named exceptions — the denominator was widened from the emitted files to the served routes, **S191**, **D586**) plus `check:venue-map` (the ruled `maps.google.com` host, coordinates read from `data/events.json`) | **26 cases, 0 wrong** and **11 cases + the provider mutation, 0 wrong** |
| F10 | `Between meetings:` painted as its own `<p>` over a block that held no links at all | yes | `check:rsvp-page` rule 1 (at most one standing cluster per page, and a page of rows may paint none) with the guard in `src/components/SignUpLinks.astro`; the label-only block shape is `check:cta-context`'s `block-thin` | **75 cases** and **19 cases, 0 wrong** |
| F11 | The closing band of all six routes said "Ask for the host; they're usually the one with the laptop open" — an instruction to ask a person nobody names | yes | `check:claim-link` `ask-names-no-one`: ask/contact/write to/talk to/reach/message + an article + a role word fails unless the sentence carries the name `src/content.json`'s `leadership` slot publishes | **14 cases, 0 wrong** |
| F12 | Five control-weighted elements stacked on the fold of `/`: 1 primary + 4 secondary, the card's ways in split across more than one element | yes | `check:primary-action` — `meeting-block-overloaded`, `meeting-block-asks-twice`, `exit-line-split`, `exit-not-on-the-line` on the element declaring `data-cta-block="calendar-event"` | **17 cases + the declaration mutation, 0 wrong** |
| F13 | The cadence sentence on `/` conflicting with the one-surface ruling | **no — does not reproduce** | `/` paints no cadence sentence at all; the only "Every other …" on the artifact is on `/dates` @measured 2026-12-05 by `grep -o "Every other[^<]*" .design/rendered/*.html` (1 hit). The rule already exists: `design/copy-index/intents.json` **I07** declares `soleSurface`, and `check:copy-index` **R7** fails an idea reaching a second route | **27 cases, 0 wrong** (`check:copy-index:selftest`, MS74) |
| F14 | Body copy joining clauses with a hyphen: "Mathematical - a", "needed - you", "change - check" | yes | `check:prose-join` `prose-hyphen-dash`, read over **every served route** — not only the pages that paint a topic row (**S190**, **D585**). Scope note: `<head>` is stripped before the scan, because the page's own `<title>` is ruled to keep " - " as its joiner (**D247**) — a metadata separator is not a sentence | **10 cases + the denominator guard, 0 wrong** |

## The one item the round-6 note got wrong, and the correction that made the gate real

The note that started the round claimed **no** `VEVENT` in the feed carries a date-range sentence. It does:
`grep -n "run from" dist/client/events.ics` returned **5** hits on the `HEAD` build — "The club’s dates run from
Nov 7, 2026 through Dec 19, 2026." inside `DESCRIPTION:` lines of a 7-event file @measured 2026-12-05. So
`check:ics`'s G8 rule is a detector for a defect that reproduces, not a rule for a phantom: `src/lib/ics.mjs` now
states the reach once on `X-WR-CALDESC` (**S185**, **D580**), `check:ics`'s `calendar-window` rule holds that line
to the file's own `DTSTART`s, and its `description-season-range` rule fails any event body that recites a range
anyway — **58 cases, 0 wrong** @measured 2026-12-05 by `node scripts/check-ics.mjs --selftest`. Six of those
plantings had to clear the dated `stalenessOkUntil: 2026-12-26` hatch the shipped snapshot now carries: a hatch
left in place silences the rule and the planting prints `ok` while measuring nothing (**D265**).

## What the rig gained

Five gates are new; four existing gates gained a rule. Nothing was duplicated: a rule that already had a
home was extended in that home (**D264**).

| Gate | New or extended | What it now sees | Live run @measured 2026-12-05 |
|---|---|---|---|
| `check:prose-join` | new | seams, glosses and clause joiners in rendered prose | 31 topic rows on 1 page (`/chat`); the clause-joiner rule reads all **6** served routes, 5 of which paint no topic row; 0 findings |
| `check:date-order` | new | the order every dated surface prints, against the window rule | 2 pages, window `2026-12-05, 2026-12-09, 2026-12-19`, 0 findings |
| `check:time-zone` | new | every painted clock, in `<time>` or in body text | 3 pages, 4 clocks in `<time>`, 6 in body text, 0 findings |
| `check:claim-link` | new | a claim the page makes about its own links, and an ask that names a role nobody fills | 6 pages, 1 with dated rows (3 rows), 0 findings |
| `check:prose-repeat` | new | body sentences shipped on more than one route | every repeated run declared by a row naming every route |
| `check:freshness` | extended | a stamp must equal the build it sits on, not the day a harvest ran | 6 pages carry the build key, 0 findings |
| `check:primary-action` | extended | the meeting block paints one shout, one pointer, one exit line | 6 pages, 3 primaries, 9 secondaries, 0 findings |
| `check:ics` | extended | the feed states its reach once (`X-WR-CALDESC`), and no event body recites a season range | 8 rows, 186 content lines, 7,598 octets, 0 findings from 25 rules |
| `check:ext-links` | extended | the scheme denominator: no outbound anchor may be non-https except the two named exceptions — read over **every served route**, not the files `dist/client` happens to contain (**S191**, **D586**) | 6 served routes (2 Worker-rendered: `/`, `/dates`), 45 outbound anchors, 45 qualified, 0 findings |
| `check:alt` | denominator fixed, no new rule | every served route instead of the emitted files — all four plates the site paints are on `/` and `/dates`, both Worker-rendered (**S192**, **D587**) | 6 served routes, 4 `<img>`, 4 described alts, 0 findings |

One gate was **retired rather than silenced** (**S189**, **D584**). `check:rsvp-preference` asserted the
order of a cluster the artifact stopped painting: **S184**/**D579** made the standing sign-up row render only
when it has exits to paint, and the closing band owns every club-wide URL, so
`grep -c 'data-rsvp-cluster' .design/rendered/*.html` reads **0** on every route @measured 2026-12-05. A gate
whose plantings cannot be planted is green by construction, which is not a detector. Its one byte-level
assertion — the order the band paints its exits — moved into `check:rsvp-page` rule **6c** with two
plantings. Where the surface is *conditional* rather than gone, the rule and its cases are kept and the
fixture manufactures the surface: `check:render`'s cluster cases seed `SignUpLinksCluster.svelte`'s own
markup into the mutated copy (**D173**), which is what keeps `check:render:selftest` at **35 cases, 0 wrong**.

`check:row-groups` (MS53, **S133**, **D517**) became `check:row-labels`: **S177** flattened `/dates` into one
chronological list, so the gate that checked group membership now checks that each row carries the format
word `publishedName()` gives it and that no series heading came back.

## The defect in the round's own detector, found after the round closed

**S190**, **D585**. `check:prose-join` shipped with one denominator — the pages painting `[data-topic-row]`,
which is `/chat` alone — while its seventh rule, `prose-hyphen-dash`, is about body prose on *any* page. F14
was quoted from `/` and `/dates`, neither of which paints a topic row, so the shipped gate scanned exactly the
route that had no F14 and never read the two that did. The selftest planted its F14 case on `/` and the
planting passed, because the selftest calls the verdict on the planted page directly while the live run
filtered the routes first: **9 cases, 0 wrong** was measuring a page the gate never opened.

Demonstrated @measured 2026-12-05 (Linux native), against a fixture copy of `dist/client` in
`.design/tmp-prose-join-denominator`:

```
node scripts/check-prose-join.mjs --dist .design/tmp-prose-join-denominator   # before: ok, exit 0
```

With the dash written into `/`'s body copy the shipped gate printed `ok` and exited **0**; after the fix the
same planting prints `FAIL 1 finding(s): prose-hyphen-dash: /: "…No membership needed - you just come…"`
and exits **1** @measured 2026-12-05 by `node scripts/check-prose-join.mjs --dist .design/tmp-prose-join-denominator`.

The fix is the denominator, not the rule: the seam rules keep the topic-row pages (a page with no row has no
seam — **D269**), the dash rule reads every served route, and the selftest now carries a second F14 planting
on `/dates` plus a guard that asserts the dash denominator equals the served-route list and contains at least
one rowless route. Both denominators are printed on every live run, so a reader can see which pages a rule
actually opened.

**The same class, second instance: `check:ext-links` (**S191**, **D586**).** The gate that holds F9's `geo:`
hrefs enumerated its pages by walking `dist/client`. `/` and `/dates` are `prerender = false` (ADR-0012), so
the build writes no file for them and the walk printed `4 built page(s), 21 outbound anchor(s), 21 qualified`
@measured 2026-12-05 while the Worker serves **6** routes — the two pages the round quoted the `geo:` exits
from were never opened. `check:venue-map`'s denominator is the pages painting date rows, so `/` is outside it
as well: the rule was real, the coverage was not. The denominator is now `servedRoutes()` resolved through
`pageFile()`, the same pair every render-truth gate uses, and a served route with no readable page is a
**failure** rather than a skip. The selftest plants the retired `geo:` href on `/dates` — the route a file
walk cannot reach — and guards that the scanned list equals `servedRoutes()` and contains at least one
Worker-rendered route. Live run @measured 2026-12-05: `6 served route(s) (2 Worker-rendered: /, /dates), 45
outbound anchor(s), 45 with the sr-only qualifier, 45 link(s) held to the rules`, **26 cases, 0 wrong**.

**Third instance of the class: `check:alt` (**S192**, **D587**).** Auditing the class found a gate that was
green for a worse reason than a narrow rule. `check:alt` walked `dist/client` and printed
`0 described alt(s) + 0 declared-decorative plate(s) across 4 built page(s)` @measured 2026-12-05, while the
artifact paints **4** `<img>`s — hero, horizon leaf and join plate on `/`, venue plate on `/dates` — all of
them on the two `prerender = false` routes (ADR-0012), which have no file in the artifact. The gate written
to catch a 30-word citation in an alt (**D312**, **D324**) had not read a single alt. Its 13-case selftest
passed because every case is a hand-written HTML string, not the shipped page (**D265**). It now reads
`servedRoutes()` through `pageFile()`, fails if a served route has no page to read, and fails with a named
reason if the denominator contains no `<img>` at all — the **S189**/**D584** trigger to retire a gate rather
than silence it. Live: `4 described alt(s) + 0 declared-decorative plate(s) ... across 6 served route(s)
(4 <img> in all)`, longest 12 words on `/`; selftest **18 cases, 0 wrong**, including an alt deleted from
`/dates`'s venue plate.

Same class as **D265** (a planting that measures nothing) and **D443**'s lesson about numbers that describe a
set the code does not have: a gate that reports a coverage it does not have is green prose, not a detector.

## What this round deliberately did not gate

Colour, type scale, spacing, plate widths and copy quality are not render-truth defects; they are design
decisions with their own homes (`check:render`, `check:scale`, `check:contrast`, `check:copy-contract`). A
gate that measures a taste argument makes a taste argument unmergeable, which is a different problem than the
one this round was about.

## The three decisions this round left to the operator

1. **Naming a person in the closing band** (one-way). `src/content.json`'s `leadership` slot carries the name
   the operator supplied (**D558**), and `check:claim-link` will accept a band sentence that names it — but
   the band's line shipped as "Ask anyone at the table — the host is usually the one with the laptop open."
2. **Re-cutting the join plate to 3:2** (one-way, needs an asset). The probe prices it: 1064x709 against a
   1064x256 file, **+227 px** of page height in the 532px slot.
3. **Whether "one primary plus one secondary in the meeting block" is product policy** or only a gate
   (**S186**). It is enforced as a gate today.
