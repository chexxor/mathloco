# Calendar degradation: every state the calendar can be in, painted — 2026-12-02, regenerated 2026-12-03

**Answering:** the operator's merge condition of 2026-12-02 — calendar content must degrade gracefully, and the
delegate has to demonstrate it before a merge. This is the demonstration, the defect it found, the guard that
closes the defect, the gate that keeps it closed, and the three decisions the operator still has to make.

**Regenerated 2026-12-03 against MS69 (S156, D550).** The operator's ruling of 2026-12-03 is that a calendar
surface with no date to print **answers with the club's own record** — the cadence, the threads, the venue, how a
meeting works, the count of dates called off, the two groups that announce a date — instead of announcing its own
emptiness. `src/components/CalendarAnswer.astro` is that answer and `check:empty-window` now fails the emptiness
sentences it used to protect. Every figure below is the **2026-12-03** run, not the 2026-12-02 one.

**Read it in order:** §0 is the ask, §1 the definition, §2 the demo, §3 the defect, §4–§5 what was built,
§7 the decisions. If you only want to see the pages, open `design/calendar-degradation/states.html`.

---

## 0. The ask, verbatim

> "I don't want to merge to main until we have the calendar-related content on the website gracefully degrade.
> You need to demo that to me before we can merge."

**Ruling recorded:** **S152** (the milestone is **MS67**, the reasoning **D545**). Nothing here is merged, pushed
or deployed (**D42**, **D124**).

## 1. What "gracefully" means here, stated as a testable rule

A calendar page has three surfaces that can carry a date: the hero card on `/`, the row list on `/dates`, the
finished list on `/past` — and one surface a subscriber reads that no page renders: `/events.ics`.

**A state is graceful when the surface answers.** It either prints a date, or it prints a notice that says why
there is no date. "Nothing scheduled" and "this page broke" look identical when the answer is a blank, and DESIGN.md
"States" (record 0010) already says missing content is a state, never a blank. So the gate's question is exactly
two questions:

1. **Did the surface answer at this clock** — a date, or a complete notice (status word + title + body)?
2. **Is every date it printed a date the rules allow at this clock, and a date a calendar can place?**
3. **Is the notice an answer?** MS69 (S156, D550) adds this: the state may not say "nothing scheduled", and it may
   not be a ring alone. The ring is the notice; the material around it is the answer — at least two
   `data-answer-block` elements of ratified content, on every surface that has no date to print.

Question 3 is new this round and it is the one the demo was regenerated to show. Questions 1 and 2 were answered
in the 2026-12-02 round; a surface could pass them while still being a locked door with a sign on it.

Question 2 is the one nobody asked before this session. Four gates already audit calendar states, each on one
surface at one clock: `check:empty-window` (the empty window on `/` and `/dates`, today), `check:schedule-window`
(the rows `/dates` prints), `check:dated-surfaces` (which pages may print a date at all), `check:ics` (the feed).
None of them renders the artifact at a clock where a state actually holds, so a state can be designed in the
component and still paint nothing in the built page — which is precisely the gap the merge condition names.

## 2. The demo

```
npm run demo:calendar-states                    # all 17 states, screenshots included
node scripts/calendar-state-demo.mjs --no-shots # the facts only, no Firefox
node scripts/calendar-state-demo.mjs --only=bad-date,no-rows,cancelled-only
```

@measured 2026-12-04 (Linux native, Node 24.22.1, Firefox): **17 states** — **6 clock** and **11 data** —
over **13 builds** and **102 Firefox loads**, **198.8s** of state time and **215.4s** wall, printed by the run
itself (`demo:calendar-states` prints its own build/load/wall totals, so the figure a doc quotes is the figure
the instrument reports). It writes three things, all of them kept: `design/calendar-degradation/report.json`
(the machine record, 100,177 bytes, `generatedAt 2026-12-04T03:13:36.150Z`, `head 200c3d0`, `headFull 200c3d08f358039207dd5a897f81dac073ccd4d9`, `dirtyPaths 2` — the two records this instrument itself writes, carried over from the run before it, which is exactly what the header is for: it names the tree the run began from),
`design/calendar-degradation/states.html` (the demo itself, 420,040 bytes: each state's actual painted markup,
styled by the shipped stylesheet inlined into the file), and screenshots at 1240 and 390 px into gitignored
`.design/calendar-degradation-shots/` (102 loads). Every surface record carries its `answerBlocks` and its
`emptiness` reading — the two fields **MS69** made auditable (**S156**, **D550**) — and this run is the one that
regenerated them against the `/dates` markup **MS71** moved (**S160**) and **MS73** rewrote (**S163**, **D558**):
the lede and the venue band sit below the rows, and the topic band on `/dates` has become the platform
introductions and the line naming the person to ask, so every `/dates` fold figure below is the figure after both.

**The record now says which tree it measured.** `head` is the commit that existed when the run *started*, so a
demo launched before its own commit stamps an older HEAD: the 2026-12-03T11:14:27Z record said `a41c85c` while
the working tree it built already carried MS71's `/dates` order. `headFull` and `dirtyPaths` are now written with
it @measured 2026-12-03 by `npm run demo:calendar-states`, so a reader can tell "measured at this commit" from
"measured on this tree, committed later" — the same class as **D155**'s generated-file-lags-source rule, caught
while writing §8's before/after pair below.

**Two kinds of state, and the difference is load-bearing.** `/` and `/dates` declare `prerender = false`
(ADR-0012, **D512**), so a frozen clock (`render-snapshot.mjs --today`) changes what they paint. `/past`, `/chat`,
`/join` and `/404` are prerendered: their window is fixed at the build stamp, and a visitor's clock cannot move it.
Auditing an emitted page against a clock it was never rendered at invents failures, so every state records the
clock that actually reached it — and the gate prints `(prerendered: its window is fixed at the build stamp …)` on
every `/past` line. Data states need a rebuild, because the snapshot is imported at build time
(`src/lib/events.mjs`).

### The 17 states, as they painted

The six clock states are the gate's six clocks, named the same way in both instruments, so a row of this table
and a line of the gate's output describe the same state. (`@measured 2026-12-02: the first demo run used its own
five names, which is why the demo and the gate each described a clock the other did not have — a rule with two
names for one thing is two rules, **D264**.)

Cell reads `N rows` when the surface printed dates, `answer: N blocks (…)` when it printed the MS69 state — the
blocks are named as `data-answer-block` values, so the cell is the instrument's own list, not a description.
Feed counts are VEVENTs in `/events.ics`, and how many of them carry `STATUS:CANCELLED`.

| state | kind | clock | `/` | `/dates` | `/past` | `/events.ics` |
|---|---|---|---|---|---|---|
| `real` | clock | 2026-12-03 | hero card dated 2026-12-05 | 3 rows | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `meeting-day` | clock | 2026-12-05 | hero card dated 2026-12-05 | 3 rows | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `last-open` | clock | 2026-12-19 | hero card dated 2026-12-19 | 1 row | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `day-after` | clock | 2026-12-20 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `beyond-window` | clock | 2026-09-11 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `young` | clock | 2026-11-07 | hero card dated 2026-11-21 | 5 rows | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |
| `no-rows` | data | 2026-12-03 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 0 VEVENT |
| `cancelled-only` | data | 2026-12-03 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | answer: 7 blocks (answer, topics, venue, how, note, contact, exits) | 7 VEVENT, 7 CANCELLED |
| `one-row` | data | 2026-12-03 | hero card dated 2026-12-06 | 1 row | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 1 VEVENT |
| `over-cap` | data | 2026-12-03 | hero card dated 2026-12-05 | 8 rows, plus the line "It lists at most 8 dates, and 2 more are inside that window." | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 10 VEVENT |
| `far-out` | data | 2026-12-03 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 3 VEVENT |
| `no-venue` | data | 2026-12-03 | hero prints date and time, no venue, the two group exits in its place | 1 row, venue line absent | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 1 VEVENT |
| `no-time` | data | 2026-12-03 | hero prints "Monday, Dec 7 at time not set", venue still named | 1 row, same wording | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 1 VEVENT |
| `no-date` | data | 2026-12-03 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 0 VEVENT |
| `bad-date` | data | 2026-12-03 | answer: 2 blocks (answer, exits) | answer: 5 blocks (answer, platforms, venue, contact, exits) | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 0 VEVENT |
| `no-url` | data | 2026-12-03 | hero card dated 2026-12-08 | 1 row, no destination-page link, venue and `geo:` exit still painted | answer: 6 blocks (answer, topics, venue, how, contact, exits) | 1 VEVENT |
| `stale-read` | data | 2026-12-03 | hero card dated 2026-12-05 | 3 rows, provenance line reads "Last checked Oct 3, 2026" | 2 rows (build stamp) | 7 VEVENT, 2 CANCELLED |

What each of these proves, in one line each:

- **The empty states answer, and no surface answers with a sentence about the calendar being empty.** Every one
  opens with the label "How the club keeps its dates". `/` and `/past` then title it "The club keeps its dates in
  its own groups." and name the two standing groups; `/dates` titles it "The club meets twice monthly in the Twin
  Cities." and introduces the platforms that post a date, the venue, and the person to ask (**MS73**, **S163**,
  **D558**) instead of repeating the topic band `/chat` owns. Zero emptiness sentences are painted anywhere
  @measured 2026-12-04 by `npm run demo:calendar-states` (the `emptiness` field is `null` on all 51 surface
  readings) and by `npm run check:empty-window`.
- **The blocks differ by surface on purpose.** `/` carries 2 (answer + exits), `/dates` 5 (answer, platforms,
  venue, contact, exits), `/past` 6, or 7 when the cancelled-date count is non-zero. `/` does not repeat the topic
  band and the venue clause it already paints elsewhere on the page — that repeat is `check:content`'s
  `near-duplicate-surface` rule, and the hero lede and `venues.value` share five content words, an overlap of
  0.50 @measured 2026-12-03 by `npm run check:content`.
- **A window that is empty is not the same as a calendar that is empty.** At `beyond-window` and `far-out` the
  snapshot holds 5 and 3 dates respectively, and the state's title is "The next date is past the window this page
  shows." followed by "That is more than 8 weeks out, and this page lists the 8 weeks it can show at once. The
  calendar file carries every date the organizer has made, however far out." — the horizon sentence the page
  already generates from `hiddenHorizon`, not a claim about the calendar being empty.
- **Nothing on a calendar surface may say it is empty.** `check:empty-window`'s `EMPTINESS` regex is the list of
  retired sentences ("nothing scheduled", "nothing listed", "nothing on the calendar", "no upcoming date", and
  their shapes), and the demo's `emptiness` field is `null` on all 51 surface readings @measured 2026-12-04.
- **The feed keeps rows the page hides, on purpose.** `over-cap` prints 8 rows and publishes 10 VEVENTs; the page
  says so in words. `far-out` prints nothing and publishes 3. A subscriber's calendar is not the page's window
  (**D72**, **D264**).
- **A cancelled date is retired visibly.** `cancelled-only` paints the answer everywhere while the feed carries 7
  VEVENTs all marked `STATUS:CANCELLED`, and `/past` adds one generated line — "Four dates the calendar holds were
  announced cancelled." — counted from `closedOff` (`src/pages/past.astro:84`), never typed (D320). The old
  sentence said the same thing *plus* "so nothing is listed"; the second half is exactly what MS69 removes.
- **A missing venue, a missing hour and a missing link degrade to a row that still reads.** Each prints the date
  it can print and the exits it can offer.
- **A date that is not a date is dropped before it reaches a page** — the finding this session found (§3).

### Where the answer sits on a phone

`report.json` records every `data-answer-block`'s rect at 390x844 and 1240x1400 for every state that paints one
@measured 2026-12-04 by `node design/grill/dist-measure.mjs dist/client <route> design/calendar-degradation/measure.mjs <w> <h>`:

| surface | state | blocks, in paint order | words | last block bottom @390 | blocks above the 844 fold @390 | ring box bottom @390 | last block bottom @1240 | blocks above the 1400 fold @1240 |
|---|---|---|---|---|---|---|---|---|
| `/` | no date at all | answer, exits | 42 + 17 = 59 | 831 | 2 of 2 | 711 | 634 | 2 of 2 |
| `/` | date past the horizon | answer, exits | 42 + 32 + 17 = 91 | 980 | **0 of 2** | 860 | 754 | 2 of 2 |
| `/dates` | no date at all | answer, platforms, venue, contact, exits | 14 + 25 + 25 + 21 + 17 = 102 | 822 | 5 of 5 | 292 | 689 | 5 of 5 |
| `/dates` | date past the horizon | answer, platforms, venue, contact, exits | 46 + 25 + 25 + 21 + 17 = 134 | 971 | **3 of 5** | 441 | 782 | 5 of 5 |
| `/past` | nothing finished | answer, topics, venue, how, contact, exits | 42 + 95 + 25 + 35 + 21 + 17 = 235 | 1586 | **1 of 6** | 590 | 1251 | 6 of 6 |
| `/past` (cancelled-only) | nothing finished + cancelled count | answer, topics, venue, how, note, contact, exits | 42 + 95 + 25 + 35 + 8 + 21 + 17 = 243 | 1658 | **1 of 7** | 590 | 1295 | 7 of 7 |

**MS71 moved the `/dates` answer up by 100px on the phone and 68px on the desktop** @measured 2026-12-03 by
`npm run demo:calendar-states`, read as a before/after pair out of two runs of the same instrument: the run
whose record is `generatedAt 2026-12-03T04:53:52Z` at HEAD `6a994df` (the markup before the move) put the empty
state's last answer block at **1260 px** @390 and its ring at **541 px**, and the run immediately after the move
ended that state at **1160 px** and **441 px**, **1007 → 939 px** @1240. **MS73 moved it again**: the same state at
this tip ends at **971 px** @390 and **782 px** @1240, with the ring still at **441 px** @measured 2026-12-04 by
`npm run demo:calendar-states` — the topic band it retired was longer than the platform introductions and the
contact line it replaced. The lede and the 338px
venue band used to sit *above* the state (the dated-state figures were 1317 px and 1035 px, the ring 598 px), so
the whole answer came after a block of copy the page had to read first; with the copy below the rows the thing the
page is for comes first. That is the same move the operator asked for on the dated page, and it helps the empty
page too, for the same reason.

On the phone the ring is above the fold in **22 of the 24** empty readings (its box ends between 292 and 860 px,
inside 844 except in the two `/` horizon states, where the body runs 32 words longer and the ring ends at 860 px).
On those two, neither block of the answer is above the fold at 390. On `/past` the reader sees the ring and nothing
else of the answer until they scroll; after **MS73** the whole `/dates` answer fits above the fold in the ordinary
empty state (5 of 5 blocks) and only the horizon state leaves the last two blocks below it. The demo prints this as its own column — states.html now carries a "state
ends at @390" figure next to each specimen, and `measure.mjs` reports `fold.lastStateBottom` and
`fold.blocksAboveFold` separately from the old `lastCalendarBottom`, because once a surface answers with content
those are two different numbers.

That is a design observation, not a defect the gates hold: `check:card-size` bounds cards and the primary control
(**D542**), and a list-shaped page has no fold rule of its own (**D533**'s parked row). It is the second item in §7.

## 3. The defect the sweep found: a date that is not a date

`2026-13-45` has the shape of a date and no meaning. Every parser this repo used before this session
**normalised** it instead of rejecting it: `Date.UTC(2026, 12, 45)` is 2027-02-14. So a snapshot row carrying
`start: "2026-13-45T18:00"` printed a meeting on a day that meeting never happened, and published it into the
feed.

### Before the guard, and after it, in one command

```
node design/calendar-before-after.mjs
```

The probe writes `HEAD`'s version of the three calendar modules back over the working tree, plants one snapshot
row, builds, renders, reads the bytes, then restores the guard, rebuilds the *same* overlay and reads again. It
always restores: the three modules are saved before the swap and the run exits 1 if the restore does not hash
back to the saved bytes. @measured 2026-12-02 (Linux native, Node 24.22.1): both cases in **38.9s**, **five builds**,
no browser — the probe prints that line itself (`2 case(s), 5 builds, no browser, 38.9s wall`); the record is
`design/calendar-degradation/before-after.json`.

**Case 1 — one extra row with `start: "2026-13-45T18:00` added to the tracked snapshot.**

| what the surface does | guard absent (HEAD `f519538`) | guard present (this tree) |
|---|---|---|
| `/dates` | **4 rows**, one carrying `data-date="2026-13-45"` | **3 rows**, no impossible date painted |
| what that row reads | `Feb 14 Sun  Sunday, Feb 14 at 6:00 pm – 7:00 pm Angel Food Bakery 8100 Minnetonka Boulevard, Saint Louis Park` | the row is not there at all |
| `2026-13-45` in the page bytes | **4 times** (the row, its CTA, the row's own date field) | **0 times** |
| `/` hero | dated `2026-12-05` only — the hero takes the first date in the window, so it never saw the bad row | unchanged |
| `/events.ics` | **8 VEVENTs**, one with `DTSTART;TZID=America/Chicago:20261345T180000` (2 month-13 instants counting `DTEND`) | **7 VEVENTs**, 0 impossible instants |
| the feed's own sentence | "The club's dates run from Nov 7, 2026 **through Feb 14, 2027**" | "…through Dec 19, 2026" |
| nav chip | `2026-12-05` — correct, and that is the point: the page's header was honest while its list invented a date | unchanged |

**What the four calendar gates that existed at HEAD said about that artifact** @measured 2026-12-02 by the same
probe: `check:schedule-window` **exited 0** and printed "4 of 4 open dates", naming `2026-13-45T18:00` as one of
them; `check:empty-window` **exited 0** and listed the same string among "4 date(s) ahead"; `check:dated-surfaces`
**exited 0** ("Dates are printed only where a ruling put them"); `check:ics` **exited 1**, but on the artifact
versus reference comparison — the shipped feed's range sentence disagreed with the gate's own re-render. Not one
of them asked whether a date is a date. With the guard, all four exit 0 on the same overlay.

**Case 2 — a row with `start: null`.** At HEAD the **build exits 1**:

```
[ERROR] [build] Caught error rendering /events.ics: Error: Failed to prerender
https://matheapolis.com/events.ics: localStamp: expected YYYY-MM-DD or YYYY-MM-DDTHH:MM, got null
```

One bad row in a harvested snapshot takes the whole site build down, which means a calendar edit upstream can
stop a deploy. With the guard the same overlay builds, paints 3 rows, publishes 7 VEVENTs, and the new gate exits
1 naming the row:

```
FAIL  snapshot-row-date-unreadable: row before-after-no-start carries start null, which is not a calendar
      date - publishableRows drops it, so the meeting is simply gone from the page and the feed; fix the row in the source
```

The row is dropped **on the record**: `publishableRows()` returns `{rows, dropped}`, and the `dropped` list is
what `check:ics` already reads. A gate can go red on it; a reader never has to notice a missing meeting.

## 4. The guard (one validator, three surfaces)

`calendarDate(value)` in `src/lib/event-window.mjs` is the only place that decides whether a string is a usable
date. The test is a **round trip**: parse it, print it back, compare. `2026-13-45` does not print back as
itself; `2024-02-29` does; `2026-02-29` does not.

- `startDate(row)` and `dateOf(row)` return **null** for an unusable date, so `isOpen` and `isPast` both answer
  false — a date the calendar cannot place is neither upcoming nor finished, and reaches no page.
- `unreadableRows(rows)` returns the rows that fail that test; `publishableRows()` filters them and logs each
  drop with its uid, its start and the reason (**D264**: one function decides "usable", so the page and the feed
  cannot disagree).
- `localStamp()` in `src/lib/ics.mjs` now throws on a shape that matches the RFC pattern but is not a day. It
  should never be reached — `publishableRows` drops such a row first — and that is the point: reaching it means
  the guard was bypassed, and failing loudly is better than publishing a VEVENT no client can place.

The guard is upstream of every rendering path, which is why the artifact rule in §5 reads as a fence rather than
as something that fires. It is still a real rule: the selftest plants the string into the built page and requires
the gate to name it.

## 5. The gate

```
npm run check:calendar-degradation              # the sweep: 6 clocks derived from the snapshot, 3 surfaces
npm run check:calendar-degradation:selftest     # plant each defect, require each to FAIL (D282)
node scripts/check-calendar-degradation.mjs --only=all-past,beyond-window
```

Ten rules, each naming the fix in its own finding text. The last two are MS69's (S156, D550) and they are read
the same way by `check:empty-window`, which owns `/` and `/dates` and now carries the same two failures:

| finding | what it catches |
|---|---|
| `surface-silent` | a dated surface paints neither a date nor a `role="status"` notice |
| `notice-thin` | a notice missing its status word, its title or its body line |
| `notice-unannounced` | an empty state in a block with no `role="status"` |
| `notice-claims-no-dates` | a headline saying "no date" while the snapshot holds dates past the window — a lie, not an empty state |
| `past-surface-prints-a-future` | a `/past` row dated on or after the clock |
| `date-not-in-window` | a printed `data-date` that `scheduleWindow`/`pastWindow` does not allow at that clock (the **D72** case: cancelled rows stay in the snapshot for the feed, and only `pastWindow` keeps them off `/past`) |
| `painted-date-not-a-real-date` | a printed `data-date` that is not a calendar date |
| `snapshot-row-date-unreadable` | a snapshot row whose `start` is not a calendar date — the one calendar defect that never reaches a rendered page, because the guard drops it before any surface sees it |
| `notice-emptiness` | the state's own block says the calendar is empty — "nothing scheduled", "nothing listed", "no date is on the calendar". MS69 refuses the sentence, not the state |
| `notice-not-an-answer` | the state's ring carries fewer than two `data-answer-block` elements — a notice with nothing around it is a sign on a locked door |

**Verdict at this tip:** @measured 2026-12-03 (Linux native, Node 24.22.1, no browser) the sweep runs
**6 clock states over 3 surfaces with 0 findings, exit 0**, and the selftest runs **20 cases + 8 guard
assertions, 0 wrong, exit 0** — 19 plantings plus the shipped artifact as the clean control. Four of MS69's
plantings are the emptiness sentence restored on `/`, the same sentence on `/past` (a surface
`check:empty-window` cannot reach, because `/past` is prerendered), the `/past` answer reduced to the ring alone,
and the `/dates` answer keeping its ring and its exits while the platforms, venue, contact and exit blocks stop
declaring themselves as answers. MS73 (S163, D558) adds the planting that makes `notice-thin` a detector of a *hollow*
answer rather than a missing one: **the `/dates` empty state keeps its five blocks and deletes every sentence in
them** — the count of `data-answer-block` elements is unchanged, so a rule that only counts blocks would stay
green over an answer with no content in it. The body line `noticeParts` reads is now the whole notice, not the
title alone, for the same reason.

`/past`'s empty state is **spliced into the planting** rather than reached by the clock sweep: it is prerendered,
so no clock moves its window, and the gate says so on every line it prints. That is why `pastEmpty()` exists in
the selftest — a gate that can only audit a state it can reach is a gate that quietly covers two surfaces.

**Cost @measured 2026-12-03** by `/usr/bin/time -f "%e s wall, %U s user" node scripts/check-calendar-degradation.mjs`
(Linux native, Node 24.22.1, rig load 7.2/16cpu, against the artifact `verify` already built): gate **1.17s wall
/ 1.03s user**, selftest **1.03s wall / 0.91s user**, six `render-snapshot` runs inside the sweep. It is browser-free and
non-mutating, so it belongs in `verify`; `demo:calendar-states` does not, for the same reason `review:render` is
outside it (**D269**, **D157**): it plants an overlay in gitignored `src/content.local/`, rebuilds the site 13
times and opens 102 Firefox loads.
`node .agents/skills/add-a-gate/scripts/gate-skeleton.mjs --audit` @measured 2026-12-02 lists it under
"scripts that exist but are not in the verify set" as `demo:calendar-states   <- named in prose somewhere`
(the reason is the header comment in `scripts/gate-run.mjs` and the paragraph in `AGENTS.md`), which is what
the audit requires of a deliberate exclusion. It did not print it until this round: the audit's orphan filter
matched only `check:`, `probe:` and `review:` prefixes, so a `demo:` script was invisible to the very tool that
exists to report scripts nobody runs - the filter now includes `demo:`.

## 6. One defect found in the gate itself, and the class it belongs to

The first version of this gate crashed the moment it had something to report:

```
ReferenceError: Cannot access 'fails' before initialization
```

`fails += rowFails.length` sat above `let fails = 0;`. On clean data the branch never runs, so no run and no
selftest could have caught it — **the detector's error path never executes on clean data**. It was found only by
planting a bad row, which is the same reason every gate here carries a selftest (**D282**). The class is written
into `PLAN.md` §Pitfall register.

Two more were fixed in the same commit: `--only=all-past` was silently ignored (the flag parser only read the
space-separated form, so a reader who audited one state believed they had audited all six); and the gate's header
documented a rule, `past-surface-prints-a-cancelled`, that `verdict()` never implemented. The rule that exists
now is `date-not-in-window`, and two plantings prove it (a CANCELLED date `2026-11-11` painted on `/past`, which
the future-date rule alone cannot catch, and a `/dates` row dated `2027-06-01` past the horizon).

The per-surface count was also wrong: it counted the nav chip as a row, so a clean `/dates` printed "4 row(s)"
for three rows plus a chip. The count now reads off the same set rule 6 uses.

## 7. What is still not guarded, stated plainly

1. **`formatDate` and `dateParts` in `src/lib/content.ts` still roll an impossible date** if handed one
   directly — `Date.UTC(2026, 12, 45)` is 2027-02-14. They are downstream of the guard, so today they never see
   one. If a future surface builds a date from a raw string, the fence is one call away, not in the function.
2. **A dropped row leaves no trace on the page.** Nothing on `/dates` says "one date could not be read". The
   record exists (the `dropped` log, the gate's FAIL) but a visitor and the club's organiser see only a calendar
   with one fewer date. That was the first decision in §8; it is now ruled **(c) — no public sentence** (S166,
   D561), so this stays a gap by design rather than by omission.
3. **`/past`'s window is frozen at the build stamp.** It is prerendered, so a visitor's clock cannot move it, and
   the gate audits it at the stamp and says so on every line it prints. A `/past` row that has since been
   cancelled upstream stays on the page until the next deploy (**D72** is the reason the row is in the feed at
   all).
4. **The demo's data states are synthetic.** The overlay patches `data/events.json` the way a harvest would,
   but no live harvest has yet produced an unreadable row — the tracked snapshot has 0 @measured 2026-12-02 by
   `node scripts/check-calendar-degradation.mjs`.

## 8. The decisions the operator has to make — and the answers, as ruled on 2026-12-03

All three were asked in this round and all three are answered: **A no, B no, C no** (S166/S167/S168, D561/D562/D563).
The ranking and the trade-offs stay written below, because the answer is only worth reading next to the
alternatives it refused, and each answer names the measurement that would reopen it.

**A. Should the site say a row could not be read?** — **Ruled: no public sentence (S166, D561).** The guard and
the gate carry the finding; a shipped sentence about a publisher's error is a voice decision the club has not
made. Ranked:

- **(a) Print a notice naming the dropped row** ("One date from the club's calendar could not be read — the
  organiser has been told.") Pros: the failure becomes visible to a visitor and to the club, not just to a gate;
  it matches the notice grammar already on the page. Cons: it is a new shipped sentence, and **D461** says no
  sentence ships unsigned; it also risks surfacing publisher errors on a public page. Access: none, but it needs
  copy sign-off and a copy-contract row first.
- **(b) Ask the publisher to fix the source**, following `docs/ask-to-social-event-publisher-2026-11-23.md`.
  Pros: the defect is fixed where it originates; the site stays clean. Cons: no harvester is wired yet, so a
  letter has no mechanism behind it today. Access: the publisher contact, which the operator holds.
- **(c) Leave it as it is.** Pros: the guard already prevents the damage, the gate already goes red, and the
  cost is zero. Cons: a silently dropped meeting is invisible to the club.

**Recommendation: (c) now, (a) if you want the sentence.** The guard plus the gate already prevents the harm
(§3), and the drop is on the record. A public sentence about a publisher's error is a voice decision, and it
cannot ship without your signature (**D461**). **What would change the ranking:** how often the harvester
actually produces an unreadable row — currently 0 in the tracked snapshot; if a real harvest produces one a
month, (b) becomes the cheap fix and (a) becomes unnecessary.

**B. Does the answer need a fold rule of its own?** — **Ruled: no fold rule; the measurement is recorded and D533's trigger stands** (S167, D562). Option (c) was also weighed and refused: shortening the horizon sentence to move the ring above 844 px would change a ratified block without a re-measure, and the ring is the state, not the answer. On a phone the ring is visible in 22 of the 24 empty
readings, but the material around it is not: the `/dates` horizon state puts **3 of 5** and `/past` puts **1 of 6**
blocks above the 844 fold at 390, and `/`'s horizon wording (`beyond-window`, `far-out`) puts **0 of 2** above it — the ring alone
ends at 860 px, past the fold (§2). **(a)** leave it — the ring is the state, and the blocks are the depth behind
it; **(b)** give list-shaped pages a fold rule as `check:card-size` R5 gives the hero a bound (**D542**); **(c)**
shorten the horizon sentence so the ring ends above 844. **Recommendation: (a)** — record it as a measurement, and
let it become a milestone when `/past` or `/dates` gains a row near the fold, which is exactly **D533**'s trigger.
Access: none. What would change the ranking: a fresh-reader round showing whether a phone reader can state *why*
there is no date from the part of the answer above the fold — the two horizon states are where that question bites,
because there the fold cuts the ring itself.

**C. Should the demo ever become a gate?** — **Ruled: no, and it stays out of `verify` (S168, D563)** — see §5.
It mutates the tree, spends a browser, and reports numbers rather than a verdict, which is the same reason
`check:area`, `check:rhythm` and `check:color` sit outside the set (D269). If you want its numbers refreshed
automatically, the right instrument is the sweep (`check:calendar-degradation`), which is in `verify` and cheap.

## 9. Reproduce it in four commands

```
# 1. the sweep (no browser, ~1.3s, no tree mutation)
npm run check:calendar-degradation

# 2. the detector's own proof (20 cases + 8 guard assertions)
npm run check:calendar-degradation:selftest

# 3. see every state painted
npm run demo:calendar-states          # then open design/calendar-degradation/states.html

# 4. prove the guard by removing it (38.9s, five builds, restores the tree and rebuilds clean)
node design/calendar-before-after.mjs
```

The probe in step 4 clears `src/content.local/` and rebuilds at the end. That matters: `src/content.local/` is
gitignored scratch, and a leftover overlay makes the next session measure a page that is not the one that ships.

## 10. What this document does not decide

The merge and every push (**D42**, **D124**); whether the notice in §8A is ever written (**D461**); whether a
list-shaped page gets its own fold rule (**D533**); the calendar/publisher clock, still parked (**D475**); and
the harvest cadence that would make a bad row a live event rather than a planted one (**MS43**).
