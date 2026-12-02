# What `/past` should be: a priced plan for the page of finished dates

**Date:** 2026-11-30. **Status:** a **plan with prices, not a build.** Nothing in this file ships; **MS55**'s exit
criterion says so in words — *no `src/pages/past.astro` markup changes*. Every item in §5 names its price, the
gate that would hold it and who decides. It is the document **MS55**'s row points at, and it follows the shape of
`docs/nycresistor-comparison-2026-11-28.md`: one aspect per section, "them / us / the difference that matters",
and a tick-list at the end.

Two questions the file has to answer, and answer with numbers rather than taste:

1. **What does a visitor actually want from a list of dates that have already happened?** (§2, §4)
2. **If the club wants a record of what happened at a meeting, which of the two ways to get it can this rig
   afford?** (§6 — host-written recap vs audio recording + LLM summary)

---

## 1. How it was measured, so a number here can be re-taken

| What | Command | Output |
|---|---|---|
| What a stranger asks the three dated surfaces | `node design/fresh-reader/capture.mjs --round 3 --routes /,/dates,/past --out .design/fresh-reader/round-3-past` then `node design/fresh-reader/pass.mjs --round 3 --capture .design/fresh-reader/round-3-past --model strata/qwen3.8-flash-next-q2_0` | `design/fresh-reader/round-3/pass-answer.md` (16,953 B), `design/fresh-reader/round-3-questions-2026-11-30.md` |
| How the answers were sorted | `node design/fresh-reader/grade.mjs --round 3` (blind) and `node design/fresh-reader/grade.mjs --union-only --round 3 --delegate design/fresh-reader/round-3/delegate-grading.txt` (0.1 s, no model call) | `round-3/grading-blind.md`, `round-3/delegate-grading.txt`, `round-3/grading-union.md` |
| Coverage of the report | `node design/fresh-reader/check-report-coverage.mjs --round=3` | **47 questions, 47 verbatim quotes, exit 0** @measured 2026-11-30 |
| What the page really paints | `npm run render:snapshot` then `grep -oE 'data-surface="past-row"' .design/rendered/past.html` | **2** rows @measured 2026-11-30 |
| What the data holds for those rows | `node -e "const d=require('./data/events.json'); …"` over `data/events.json` | 8 rows, **3** with `status: CANCELLED`, every row carrying `venue{name,street,city}`, `start`, `end`, `url`, `image`, `blurb` @measured 2026-11-30 |
| Whether the page is findable | `grep -c '/past' dist/client/sitemap-0.xml` and `grep -o 'name="robots"[^>]*' .design/rendered/past.html` | sitemap **0**, robots `noindex,nofollow` @measured 2026-11-30 |
| Comparable clubs | Kagi extract of three club pages (URLs in §4), read as markdown | quoted below |
| What the two operator-decided items would cost in pixels | `node design/grill/past-row-price.mjs` (specimens of `dist/client` under `.design/`, Firefox headless, 320/390/1240) | items 2 and 3 in §5, stamped @measured 2026-12-01 |
| Platform limits quoted in §6 | `https://developers.cloudflare.com/workers-ai/platform/pricing/index.md` and `.../workers/platform/limits/index.md` — the **markdown twins**, per `AGENTS.md`'s non-negotiable | quoted with figures below @retrieved 2026-11-30 |

Two provenance notes a reader cannot otherwise check:

- **The blind reader is a model, not a human.** `strata/qwen3.8-flash-next-q2_0`, run in `/tmp/fresh-reader-pass-88258-hcO79B` with `--no-tools --no-session --no-context-files --no-skills --no-extensions --no-mcp`, persona `design/fresh-reader/persona.md` changelog **version 1** (body sha256/16 `22eefa7a808d963f`, 6,017 chars, quoted verbatim in the record). **392.4 s wall, exit 0** @measured 2026-11-30. The grader is the same model, blind to the pictures and to the delegate's answers, **867.9 s, exit 0** @measured 2026-11-30.
- **Why a bare model id is refused now.** Round 3's first pass and first grading both exited 1 in 0.3 s and wrote records proving nothing, because the argument parser these four instruments each carried copied read only `--name=value`; a space-separated flag was silently ignored and the run fell back to round 1's paths and the bare id @measured 2026-11-30 by the commands printed in the round records. A bare `qwen3.8-flash-next-q2_0` is **ambiguous across providers** on this rig (`pi -p --no-session --no-tools --model qwen3.8-flash-next-q2_0 "say ok"` → "Model … is ambiguous across providers: strata-server/…, strata/…") @measured 2026-11-30 (Linux native, pi 1.6.1). Both instruments now share one reader, `design/fresh-reader/flag.mjs`, and refuse a model id that names no provider (**S135**, **D519**).

---

## 2. What a stranger found on the page

The round handed over **26 files — 20 images and 6 page word files**: first screen at 1240x900 and 390x844, then
each page's whole-document shot cut into screen-sized pieces; the `-full.png` strips were withheld (a 4,000 px
strip is not a glance). Document heights @measured 2026-11-30: `/` **3,191 px** @1240 / **4,558** @390; `/dates`
**2,377 / 2,976**; **`/past` 976 / 1,078** — the shortest page on the site, and the only one a reader can read
without scrolling.

| | round 1 (2026-11-21, six routes) | round 3 (2026-11-30, the three dated surfaces) |
|---|---|---|
| questions | 25 | **47** |
| union piles | A:20 B:3 C:2 X:0 | **A:42 B:3 C:2 X:0** |
| disagreements between the two graders | 13 of 25 | **21 of 47** |
| the reader picked up our vocabulary | 1 word ("mark") | **0 words** |

**Every one of the seven questions about `/past` (Q41–Q47) is pile A in the union** — the page had the answer
and did not put it in front of the reader. That is the single most load-bearing number in this file: a page that
is short enough to read in one screen still failed seven times to answer what a reader asked. Quoted, in the
reader's own words (the full annotated text is in `design/fresh-reader/round-3-questions-2026-11-30.md`):

| Q | the reader asked | what the page holds |
|---|---|---|
| Q41 | "are the entries like `Nov 25, 2026 — Study session` links? If I tap them, do they open something?" | the row is `<li data-surface="past-row" data-date="2026-11-25"><time …>Nov 25, 2026</time> — Study session</li>` with **no anchor** @measured 2026-11-30 |
| Q42 | "the title says the list shows finished dates that *was not called off*. What about the meetings that were called off?" | the page computes `closedOff` = **3** and prints it only in the branch that does not paint today @measured 2026-11-30 |
| Q43 | "why do the past entries not show times or places? Are those details hidden, or not there?" | `data/events.json` carries `venue{name,street,city}`, `start`, `end` for **every** row @measured 2026-11-30 |
| Q44 | "it says the club keeps its sessions on its Meetup group page, but the page also has its own list — which one is the real one?" | both sentences are printed; nothing ranks them @measured 2026-11-30 |
| Q45 | "`a meeting that has already happened stays listed there` — what does *there* mean?" | the pronoun's antecedent is in the same sentence @measured 2026-11-30 |
| Q46 | "what is *the page of record*? Which page is that?" | the anchor says "The dates still to come" → `/dates` @measured 2026-11-30 |
| Q47 | "I do not see a `Last checked` time. How do I know when this list was looked at?" | the snapshot the page reads carries `source.fetchedAt` = **2026-11-13T17:05:33Z** @measured 2026-11-30 |

**The difference that matters.** Six of the seven are not missing content — they are **content the page already
owns and never states**. Time, place, the cancelled count and the harvest stamp are computed on the same page and
left unprinted. Only Q41 and Q46 are decisions about what the page is *for*, and those are the operator's.

---

## 3. What `/past` is today, measured

`src/pages/past.astro` (181 lines, `prerender = true`):

- h1 "Past meetings"; lede "Every date on our own calendar that has finished and was not called off."
- one `<ul>`, each `<li data-surface="past-row" data-date=…>` → `<time>Nov 25, 2026</time> — Study session`.
  **Two rows today**, newest first, no anchor, no venue, no time, no image.
- an empty state (`role="status"`) built from `closedOff`, in the notice grammar DESIGN.md "States" defines —
  painted only when `win.total === 0`, which is not the case today.
- `olderText`, generated from `pastWindow().hiddenCap`: "This page lists N of them, newest first; M older date(s)
  are not listed here." `hiddenCap` is 0 today.
- one off-site action: the Meetup group anchor inside a `data-cta-block="meetup-group"` sentence; one internal
  link to `/dates`.
- `pastWindow()` (`src/lib/event-window.mjs`) has **no backwards horizon** and `MAX_ROWS = 8` — a separate cap
  from the upcoming `HORIZON_WEEKS = 8`. A meeting older than eight finished meetings is silently gone, and the
  page says so in one line.
- **No door.** `.design/rendered/dates.html` contains **0** occurrences of `/past` @measured 2026-11-30, and the
  sitemap carries none (D404: unlinked and `noindex` until the page holds **three** completed meetings). The
  trigger is a number the page prints: it holds **2** today @measured 2026-11-30, and the calendar's next three
  dates (Dec 5, Dec 9, Dec 19) finish inside four weeks — so the shelf fills itself and the door opens on
  schedule without anyone deciding to open it.

That last fact prices everything in §5: the page is about to become findable, and the choice is whether it is
worth finding.

---

## 4. What comparable clubs do with a past page

Three clubs of the same shape — volunteer-run, one calendar, no staff — @extracted 2026-11-30 (Kagi extract,
markdown):

**1. Crooked River Math Teachers' Circle** — `https://www.escneo.org/PastMeetings.aspx`. **One page**, every
meeting back to 2017, grouped under year headings. Each entry is **title + date + a 2–4 sentence recap + links
to the slides and the questions used that evening**. Sibling "Future Meetings" page. No author, no "last
reviewed" stamp, no separation of called-off dates; the longest recap is about nine sentences.

**Them:** the past is a *record of what was discussed*. **Us:** the past is a *list of dates that are not
upcoming*. **The difference that matters:** their page answers "what happened", ours answers "when". The
reader's Q41, Q43 and Q46 are all the same question wearing three faces: what is a past entry *for*?

**2. Seattle Infinity Math Circle** — `https://seattleinfinity.org/press-releases`. **Dated cards**: cover image,
date, title, one-line summary, each linking to its own page; announcements and recaps share one stream back to
Dec 2021 (~39 entries). A mailing-list sign-up and a Discord link sit beside the list.

**Them:** every past meeting is a page with its own address. **Us:** every past meeting is one line. **The
difference that matters:** a card with a link is a thing a reader can act on and a thing a search engine can
find; a line is neither. Their list also carries the club's own channels *inside* the list, which is the
placement practice our exit band already gets right and their home page does not (see `docs/nycresistor-comparison-2026-11-28.md` §6).

**3. NYC Resistor** — already measured in this tree: their past is a **toggle on the calendar page**
(`.ics-calendar-past-events-toggle`), not a separate URL @measured 2026-11-28. **Them:** one page, two states.
**Us:** two pages, one state each. **The difference that matters:** a toggle keeps the reader on the page where
they already are, and it is the option this repo refused once (S119, MS45 §D option 4 — dates back on a page
`check:dated-surfaces` rules date-free). `/past` exists because a *window* (`/dates`, D238) cannot also be a
*record*; the two routes are one calendar split by whether the date has passed.

**Verdict:** every comparable club gives a past date a **body**. Ours gives it a line, and the reader noticed
seven times.

---

## 5. The plan: eight items, each with a price, a gate and a decider

Cost is stated in the units this rig actually pays in: **built-page pixels**, **gate work**, **human minutes**,
and **the ruling it would need**. No item is built here.

| # | Item | Price | Gate that would hold it | Decides |
|---|---|---|---|---|
| 1 | **Print the called-off count in the lede**, not only in the empty state. `closedOff` is already computed; today it paints only when the list is empty. | one generated clause, ~0 px when the list is non-empty; **no new facts invented** — the number comes from the same rows the page already reads | `check:notice-announcement`, `check:content`'s `near-duplicate-surface` (the lede owns "finished and was not called off", so the clause must carry only the count), `check:copy-contract` | delegate (**reversible**) |
| 2 | **Give each past row a destination.** Three shapes: (a) the club's own page per meeting, (b) the platform URL the snapshot already carries in `row.url`, (c) no link and one sentence saying so. | (b) is **one anchor per row**, 2 anchors today; the anchor itself costs **0 px** — a row with the name linked measures identical to the same row without the link @measured 2026-12-01 by `node design/grill/past-row-price.mjs` (specimen C vs specimen B, 288.5 px each at 320 and 390). The link-ceiling at 6 destinations outside the band holds (/past paints 1 today @measured 2026-11-30 by `node design/link-ceiling.mjs`, 2 with (b)); (a) is a new route per meeting — a build-time content collection entry, no binding, but a page per date is a surface the site must keep true forever | `check:row-geometry` (see item 6), `check:ext-links`, `check:cta-context`, `check:cta-duplicates`, `check:route-targets`, `check:indexable` | **operator** — this is what the page *is*, not how it reads |
| 3 | **Print time and place for past rows.** The data holds both for every row. | two tokens per row, and the row shape decides the price. **As a bare second line** inside the existing `<li>`: **+36 px per row** at 320 and 390, +20 at 1240. **As the two-zone card grammar** (`data-event-card` + `data-event-rail` + `data-event-copy`, which the section-scope exemption trigger demands the moment a row carries a venue): **+260 px per row** at 320 and 390, +120 at 1240; the `geo:` map exit `check:venue-map` requires of a printed venue is **+32 px more per row**. All figures @measured 2026-12-01 by `node design/grill/past-row-price.mjs` on the two rows `/past` paints. The card **passes** the card rules: run against the specimen, `check:card-size` prints 0 findings at 320/390/640/1240 — copy column 244/314/548/680 px, longest wrapped address line 26 ch, card boxes 276x288.5 / 346x288.5 / 596x260.3 / 864x148.3 — so R1/R1b/R2 are not the obstacle; the page length is. | `check:row-geometry`, `check:card-size`, `check:venue-map`, `check:section-scope` | **operator** — priced now, and priced as a factor of eight |
| 4 | **A one-line recap per finished meeting, written by a human.** The cheapest thing that turns a list into a record (§4, item 1). | **human minutes per meeting** — no bytes, no binding, no plan change; the text goes in a content slot or a collection, so the author can edit it without touching a component (D381's precedent) | `check:census-rows` (a row that makes the site *say* a sentence must name where it came from, D457), `check:copy-contract`, `check:content`, `check:provenance` | **operator** — the club must write it; ADR-0009 requires a named human for a harvested claim |
| 5 | **Stamp the list with its own "last looked at" line** (Q47). `/past` is a RULED dated surface (D374) and the page already reads the snapshot carrying `source.fetchedAt`. | one line; the **age form** ("15 days ago") is refused by **D431**, so the shape is the date, not the age | `check:dated-surfaces`, `check:provenance` + its 17-case selftest, `check:freshness` | **operator** (**D431**'s boundary) |
| 6 | **Delete the `past-row` exemption in `design/section-scope.json` when a row gains a venue, a link or a picture.** The trigger is already written out in the record (L1027). | zero if nothing changes; the **instant** item 2 or 3 ships, this is a required same-commit edit — otherwise R3's two-zone rule silently does not apply. Measured size of that edit: `check:section-scope` run against the card specimen prints **5 paragraphs painted inside `/past`'s "past intro" region with no row in the record** (two hour sentences, two addresses, one venue name) @measured 2026-12-01 by `node design/grill/past-row-price.mjs`'s specimen | `check:section-scope` (21 cases, 0 wrong @measured 2026-11-30), `check:row-geometry` | delegate, in the same commit as whatever adds the venue |
| 7 | **Open the door.** Add the `/past` link to `/dates` when the page holds three finished meetings (D404's own rule). | one anchor; the trigger fires on its own — 2 rows today, the next three dates finish by Dec 19 @measured 2026-11-30 | `check:indexable` (the noindex/sitemap pair must agree, D435), `check:route-targets`, `check:link-ceiling` | delegate once the count reaches three (**reversible**) |
| 8 | **Say which source is the real one** (Q44) — the page prints "our own calendar" and "the club keeps its sessions on its Meetup group page" in two sentences with no ranking. | one clause; zero pixels if it lands in the existing sentence | `check:copy-contract`, `check:cta-context`, `check:source-contract`'s page-facing half (D458) | **operator** — which platform is authoritative is the club's answer (**D247**) |

**The measurement that re-ranks this list has now been taken**, and it is item 3 vs item 2 on page height at the
fold. A past row carries no `[data-event-card]` handle today @measured 2026-11-30 by `npm run check:card-size`
(18 cards, none on `/past`), so the price had to be taken from specimens rather than from the artifact:
@measured 2026-12-01 by `node design/grill/past-row-price.mjs` (Linux native, Firefox headless, the two rows
`/past` paints today, at 320x844, 390x844 and 1240x1400) —

| shape | page height @390 | per row | where the 844 fold falls, at the `MAX_ROWS = 8` cap |
|---|---|---|---|
| shipped list (date — name) | 1,094 px | 28 px | the whole list; 2 rows |
| item 3 as a bare second line | 1,166 px | +36 px | **6 of 8 rows** fully above it (projected page 1,310 px) |
| item 3 as a card | 1,614 px | +260 px | **1½ cards** (projected page 2,656 px) |
| items 2+3 as a card, name linked | 1,614 px | +260 px | same — the anchor costs 0 px |
| items 2+3 as a card + `geo:` exit | 1,679 px | +292 px | **1¼ cards** (projected page 2,848 px) |

The projections are arithmetic on the measured per-row delta, not a measurement of an eight-row page: the shelf
can hold eight @measured 2026-12-01 by reading `MAX_ROWS` in `src/lib/event-window.mjs`. So the two questions are
not "does a past card break the card rules" (it does not) but "is `/past` a list you can read in one screen, or a
stack of cards you scroll". At 320 the card's copy column is **244 px** and the address wraps twice; the bare
line's second line is one line at 320 and 390. Item 2 is free and item 3 is a choice of grammar: **36 px or 260 px
per row**, and the difference is not the time and the place, it is the date leaf the card grammar drags in.

### 5.1 What actually shipped (MS64, 2026-12-02), measured on the page rather than a specimen

The operator's letter of 2026-12-01 answered items 2 and 3 (**S147**, **D539**): **a row link plus a bare second
line**, not the card. Items 2 and 3 are therefore no longer unmeasured — the shipped page *is* the measured shape:

| what `/past` paints now | page height | where the 844 fold falls |
|---|---|---|
| date — name, the name an anchor to the date's own calendar page, then `It met at <venue>, <hour span>.` | **1,134 px @390**, 1,340 @320, 1,016 @1240 | **0 of the 2 rows** below the fold; the last row ends at **429.6 px** @measured 2026-12-02 by `node design/grill/past-row-price.mjs` (Linux native, Firefox headless) |
| the same rows drawn as the two-zone card (the refused shape) | +224.3 px per row at 320, +240.3 at 390 | **1 of 2 rows** below the fold; projected 8-row page **2,575.8 px** @390 |

Two sentences in this file said the price could not be taken because a past row carries no `[data-event-card]`
handle. They are still true in form and now carry their limit: the handle is not an optional piece of furniture —
`check:card-size` R1 refuses a `[data-event-card]` with no `.rounded-card` inside it and R1b refuses one with no
`[data-event-copy]` zone, so a handle cannot be added to keep a fold rule happy without adding the card the
operator refused. `/past` rows are measured by `past-row-price.mjs` (page height and rows above the fold) instead
of by the card gate, and the ruling is in **D540**. Item 6's trigger in `design/section-scope.json` was rewritten
in the same commit for the same reason: a link and a generated line do not make a row a card.

---

## 6. The two recency routes, priced

"Recency" here means: **can the site say something about what actually happened at a recent meeting?** Two
routes were named in the plan; a third emerged from the existing machinery and is priced at the end.

### Route A — host-written one-line recap

**What it is.** The host writes two or three sentences after the meeting; they land in a content slot or a
collection; the row prints them and, if item 2 lands, links to the meeting's own page.

**Cost in bytes and bindings:** **none.** `past.astro` is `prerender = true` and the recap is build-time text —
no Worker, no binding, no request, no plan-tier question. Crooked River's entire past section is exactly this,
hand-written, back to 2017 (§4).

**Cost in human attention:** the real price. Eight meetings a month at two minutes each is a decision about
whether a volunteer will do it *reliably*, not whether the code can.

**Provenance path:** a named author, a dated slot, a correction path — the shape `src/content.json` already
uses (`pastLine`: "The club's first year was 2019.", source = the author's vision letter §3, asOf 2026-11-19,
correction path present @measured 2026-11-30). ADR-0009 is the rule for anything harvested: a claim published
only after a named human signs it.

**Ruling it would need:** none that does not already exist. `check:census-rows` (D457) and `check:copy-contract`
already cover authored copy. This route is **inside every fence in PLAN.md §Scope fences**.

### Route B — record the meeting, transcribe, summarise

**Cost in dollars: arithmetically zero on the Free plan, and that is not the interesting part.**

| Step | Figure | Where it comes from |
|---|---|---|
| Transcription | `@cf/openai/whisper` = **41.14 neurons per audio minute**; `@cf/openai/whisper-large-v3-turbo` = 46.63 | @retrieved 2026-11-30 from `developers.cloudflare.com/workers-ai/platform/pricing/index.md` |
| A 2-hour meeting | 120 × 41.14 = **4,937 neurons** for the transcript alone | arithmetic on the line above |
| Free AI allocation | **10,000 neurons per day**, on Free *and* Paid; above it, Free says "N/A — Upgrade to Workers Paid"; Workers Paid is **$5 USD/month minimum** | same page @retrieved 2026-11-30 |
| Summarising the transcript | `@cf/meta/llama-3.2-1b-instruct` = 2,457 neurons per M input tokens + 18,252 per M output; a 12,000-word transcript is ≈ 16,000 tokens → **≈ 40 neurons** | same page @retrieved 2026-11-30 |
| Storage | R2 free: **10 GB-month per month**, 1M Class A reads, 10M Class B writes, egress free — free tier applies to **Standard** storage only | @retrieved 2026-11-30, `developers.cloudflare.com/r2/pricing/index.md` |
| One 2-hour recording at 64 kbps | ≈ **57.6 MB** → the free tier holds roughly **173** recordings | arithmetic on the line above |
| Anything that streams | Cloudflare **Stream is `403` on Free** | `.pi/npm/node_modules/pi-cloudflare/skills/cloudflare-hardening/references/paid-features.md` @read 2026-11-30 |
| CPU per request | **10 ms** per HTTP request on Free (average Worker 2.2 ms; SSR-class workloads 10–20 ms) | @retrieved 2026-11-30, `developers.cloudflare.com/workers/platform/limits/index.md` |

One 2-hour meeting therefore costs **≈ 4,985 neurons**, under the **10,000/day** free allocation, and the club
runs at most two meetings in a day @measured 2026-11-30 from `data/events.json`. The arithmetic fits. **What
does not fit is everything around the arithmetic:**

1. **A new R2 binding.** PLAN.md §Scope fences forbids a new binding, Worker, D1 table, cron or zone rule
   before the gate that authorises it (**G4**, and **G3** for anything with a secret). The plan is permanently
   free (**D32**, the operator's ceiling is $1/month), so the Free column binds — and past the daily allocation
   the AI page's own answer is "Upgrade to Workers Paid", which is $5/month, five times the ceiling.
2. **A recording is a person's voice.** Recording a meeting publishes identifiable speech. That is a
   `one-way` decision under PLAN.md §Decision rules — it needs the operator's letter, written before the first
   recording, with alternatives on the same page. **G3's threat model is still unwritten**, so this route cannot
   even be evaluated against the gate the plan requires.
3. **A human with a microphone, every meeting.** The transcription is free; the recording is not. Nobody in
   this tree controls the room.
4. **The output is a machine's summary of people's words.** ADR-0009 says a harvested claim is published only
   after a named human signs it. A generated recap has no signer unless the host reads and signs it — which
   returns the route to Route A's cost, with a transcription step paid for first.

**Verdict on Route B:** it is affordable per neuron and blocked by three fences, and the fences are the
expensive part. The route is **refused, not deferred** — deferral would need a trigger (D148): it un-parks only
if the operator writes the consent ruling *and* the G3 threat model exists *and* an authorising ruling lifts the
binding fence. All three are letters, not code.

### Route C — the recap the club already produces (the cheap middle)

The Discord threads are harvested, clustered into **31 ratified topics**, and each evidence row carries a
`--review --links` jump URL so a signed topic can be checked against the conversation (D463, D464). A one-line
"what the club talked about at this meeting" is a *thread the club already had*, dated by the meeting.

**Price:** the harvester already runs; the ratify surface already exists; the rule that **no tool may write the
signature** (D464) is the whole cost. **Blocks it:** the topics are **undated** by ruling (S089, D465), so a
recap-by-thread needs a date link the current contract refuses to draw until MS54 unblocks.
**Gate:** `check:thread-topics:dist`, `check:census-rows`, ADR-0009's signature rule. **Decider:** operator, and
only after the MS54 bucket ratification.

---

## 7. What this plan recommends

**Ship items 1, 5, 6 and 7 now** (delegate-decidable, zero new surfaces, each held by a gate that already
exists), and **put item 2 in front of the operator with option (b)** — the platform URL the snapshot already
carries — because it is one anchor per row, answers Q41, and is the only item that turns the page from a list
into a record without inventing content nobody wrote.

Ranked against the alternatives:

- **Item 2b (link the row to its own event page):** pros — answers Q41 and Q44 in one edit, uses data the
  handoff already carries, costs nothing in bytes or plan tier; cons — sends a visitor off-site from a page that
  is supposed to be *our* record, and "our own calendar" (the lede) then contradicts the link. Access needed:
  none; the URLs are already in `data/events.json`.
- **Item 3 (time and place on the row):** pros — answers Q43 directly, matches how `/dates` rows already read;
  cons — makes a past row an event card, which drags in the two-zone grammar, `check:card-size` and **260 px per
  row** at the phone widths @measured 2026-12-01 by `node design/grill/past-row-price.mjs`; access needed: none,
  but a re-derived gate (item 6's exemption edit).
- **Item 4 (written recaps):** pros — the only thing comparable clubs actually do, and the only route with no
  fence; cons — it dies if nobody writes it, and an unfilled slot is the empty state the site already has rules
  for. Access needed: the club's willingness.
- **Route B (audio + LLM):** pros — the record writes itself; cons — a fenced binding, an unwritten threat
  model, a consent ruling, $5/month the moment it exceeds one meeting a day, and a machine summary of people's
  speech with no signer. Access needed: three operator letters.

**The measurement that changes the ranking has been taken.** It was the one §5 said anyone proposing item 3 owed:
run `check:card-size` against a `/past` whose rows carry the two-zone card grammar, in a specimen copy of the
artifact. It came back **clean** — 0 findings, every copy zone declared, no copy column under 20 characters a
line, no card taller than wide @measured 2026-12-01 — so the card rules are not the obstacle. What the measurement
did find is the thing the rules do not cover: at the two fold viewports this rig owns, card grammar puts the fold
inside the **second** row (first card 317→606, second 622→910 @390), while the bare second line keeps **six of
eight** rows on the first screen @measured 2026-12-01 by the same probe. Items 2 and 3 do collapse into one
change — the link is free — but only if the page is allowed to become a stack of cards. The recommendation is
therefore **(b) plus the bare second line**: a destination and a time-and-place line, **36 px per row**, no new
grammar, no exemption to delete, no card to keep geometrically true. If the operator wants `/past` to look like
`/dates`, the card is affordable at 1240 (+120 px per row) and expensive at 320 (+260).

---

## 8. What this file does not decide

- **Nothing is built.** MS55's own exit criterion forbids markup changes in `src/pages/past.astro`, and none
  were made @measured 2026-11-30 (`git diff` against this commit shows no `src/` change).
- **The `/chat` buckets** stay blocked on the operator (**MS54**, **D465**); Route C depends on them.
- **The Facebook hue** is not ours to invent (**D101**), and the exit band's ordering is not a claim about which
  platform the club uses (**D247**).
- **The age-form stamp** stays refused (**D431**); item 5 prices the date form only.
- **The calendar/publisher clock** stays parked, and `check:ics`'s 21-day stale-snapshot rule is unchanged
  (**D471**).
- **Merge, push, deploy** remain the operator's (**D42**, **D124**). Nothing here was pushed.
