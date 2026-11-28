# NYC Resistor vs. Matheapolis: what a comparable club's page does, aspect by aspect

**Date:** 2026-11-28. **Status:** a **priced review, not a build**. Nothing in this file ships. Every
recommendation in §6 names its cost, the gate that would hold it and who decides; the operator ticks, a later
milestone builds. This is the document `.notes/roadmap-home-sections.md` §B and the **MS45** row point at.

**Why this site and not another.** The operator's letter of 2026-11-26 asked for "some other practices from
the NYC Resistor site" (Operator ToDo 37, recorded in **D503** §c). NYC Resistor is a member-run makerspace
with a shared shop, a recurring open night, a code of conduct and a dues system — the nearest structural
match to a volunteer math club with a rolling schedule that this tree can find. The comparison is
like-for-like: both are small groups with no staff, no marketing budget and one calendar.

---

## 1. How it was measured, so a number here can be re-taken

Three instruments, one for each side, so a comparison is two measurements rather than one measurement and a
recollection:

| What | Command | Output |
|---|---|---|
| Their pages, structurally | `node design/grill/serve-measure.mjs .design/nycresistor/site <route> design/grill/page-anatomy.mjs 1240 1400` (and `320 844`) | `.design/tmp-anatomy/*.json`, `.design/nycresistor/summary-1240.json`, `summary-320.json` |
| Our pages, same probe | `node design/grill/serve-measure.mjs dist/client / design/grill/page-anatomy.mjs 1240 1400` | `.design/tmp-anatomy/home-1240.json`, `dates-1240.json`, `home-320.json`, `dates-320.json` |
| Their copy and their calendar markup | saved HTML: `.design/nycresistor/home.html` (119,190 B), `participate2.html` (160,813 B), `calendar.html` (96,598 B), read with `.design/nycresistor/inspect.mjs` | quoted below |
| A blind reader's opinion of both | `node design/fresh-reader/pass.mjs --round=2 --persona=persona-hackspace.md --capture=.design/fresh-reader/round-2-compare --out=.design/fresh-reader/round-2-compare` | `.design/fresh-reader/round-2-compare/pass-answer.md` (gitignored scratch, quoted with its question numbers) |

Two provenance caveats, stated because a future reader cannot otherwise check them:

- **One fetch was blocked.** The first request for `/participate` returned a **7,424-byte Cloudflare block
  page** (`.design/nycresistor/participate.html`); the second, with a browser user-agent, returned the real
  **160,813-byte** page (`.design/nycresistor/participate2.html`). Every `/participate` figure below comes
  from the second file. A row that does not say which was measured is a row you cannot trust.
- **The "Upcoming events" list is not in the DOM we measured.** The saved home page's sidebar carries the
  heading at y=1577.7 and an empty widget: `.r34ics-ajax-container loading` at **y=1722.7, 231.3 x 120, empty
  text** @measured 2026-11-28 by `design/grill/page-anatomy.mjs`. A dated event list ("Friday November 27
  7:30 pm – 10:30 pm Synthesizer Night") appears in a **Kagi result dated 2026-11-14**, not in the HTML this
  tree holds. Anything quoted from it is marked as such, and it is the one place in this review where the
  reader saw a section that the instrument could not see.

The blind reader was a **model, not a human**: `strata/qwen3.8-flash-next-q2_0`, no tools, no repo access,
run from `/tmp/fresh-reader-pass-…`, **96 numbered questions, 42 images handed over, 979.6 s wall, exit 0**
@measured 2026-11-28 by the command in §1. Its persona is `design/fresh-reader/persona-hackspace.md`
(changelog version 1): somebody who keeps a makerspace's dates straight and has never walked into this club.

---

## 2. Navigation

**Them.** 24 nav anchors in the DOM, **7 visible** at 1240 — About, Visit, Join, Calendar, Classes, Laser
Cutter, Contact — **31 nav words** total, no overflow @measured 2026-11-28 by
`design/grill/page-anatomy.mjs` at 1240x1400. At **320x844 the visible nav anchor count is 0**: the row
collapses into an offcanvas "Menu" button @measured 2026-11-28 by the same probe, `summary-320.json`.

**Us.** 8 nav-band anchors (4 nav items, 4 exit-band links), **37 nav words**, no overflow, and the row is
still legible at the 320 floor: the shipped lockup needs **234 of the 276 px** the floor offers @measured
2026-11-28 by `node design/nav-lockup.mjs` (**D506**).

**The difference that matters.** Their nav names *surfaces* ("Classes", "Laser Cutter"); ours names *actions*
("Dates", "Chat", "Join"). The reader noticed ours first and could not tell whether the date was part of the
link:

> **Q1.** "The top line says 'Dates 5 Dec Chat Join'; in my makerspace a date badge would be separate from
> the menu, so I had to wonder: is 'Dates' a page, or is '5 Dec' just sitting inside a link?"

and their own naming cost them a question the ours did not:

> **Q68.** "The menu has 'About', 'Visit', 'Join', 'Calendar', 'Classes', 'Laser Cutter', 'Contact' … so I
> had to ask: does 'Calendar' show meeting dates, or is it something else?"

**Verdict:** our nav is the stronger half of this comparison, and it is already gated (`check:naming`,
`check:render`'s nav-fit rule). The one thing worth taking is not their nav — it is their **consistency**:
"Visit" and "Participate" are two words for one subject on their site, which is exactly the mixed-subject
defect **MS44**'s R1 exists to catch.

---

## 3. Content organisation: what the home page is *for*

**Them.** The home page is a **blog feed**: ten post headings at y=680.7, 1444.6, 2170.4, 2934.3, 3660,
4385.7, 5111.4, 5837.1, 6601, 6957 — roughly **760 px apart** — and the club's facts live in a **closing
block**: "What is NYC Resistor?" (y=223), "Code of Conduct" (y=609.6), "Location & Directions" (y=909.8),
"Chat with us" (y=1405.2), "Upcoming events" (y=1577.7) @measured 2026-11-28 by
`design/grill/page-anatomy.mjs` at 1240x1400. Document height **7,508 px**; the footer sits at **y=7348.3**.

**Us.** `/` is **3,059 px** at 1240x1400, four headings (H1 Matheapolis @136, H2 "Next meeting" @417.3, H2
"What we take up" @853.8, H2 "How it works" @1925.2), one date card, one topic list, one mechanism card @measured
2026-11-28 by `design/grill/page-anatomy.mjs`. `/dates` is **2,233 px**.

**The difference that matters.** Their first screen answers *"what is this place"* and never *"when"*. Our
first screen answers *"what is this place, and here is the next date"* — the nav chip "5 Dec" is at **y=27**
and the provenance stamp under the card at **y=541.8** @measured 2026-11-28 by
`.design/first-visible-date.mjs` through `design/grill/serve-measure.mjs`. The reader put it exactly:

> **Q67.** "The first screen shows a maker-like logo and the tagline 'We learn, share, and make things.' In
> my space the first screen would show the next date, so I had to ask: is this page meant to tell me when to
> come, or only what the place is about?"

**Verdict:** we already do the thing their site is missing, and **D306** is the ruling that keeps the home
page from becoming a date list. Their closing-block practice — club facts in the block that ends the page —
is the one habit worth copying, and it is already option 3 of **MS45**'s §D list, taken inside **MS44**
(`Footer.astro` now carries the host line, the first year and the former name).

---

## 4. The event listing

**Them.** The calendar page's rows are **not server-rendered**: `calendar.html` contains **zero**
`<li class="event">` elements @measured 2026-11-28 by grepping the saved file, and the home-page widget
renders as an empty `loading` container (§1). What the page *does* ship is the CSS that will draw them:
`body.r34ics_phone .ics-calendar.layout-month li.event { grid-template-columns: 72px minmax(0, 1fr) }`, a
sticky day row, `td.today .day::after { content: "Today"; font-size: 11px }`, and — the part this repo should
study — **`.ics-calendar-past-events-toggle`**: their past is a **toggle on the same page**, not a separate
URL @measured 2026-11-28 by reading `.design/nycresistor/calendar.html`.

**Us.** `/dates` prints three open dates server-rendered, each as a leaf + copy row, and `/past` is a
separate page whose own sentence says what it contains: "Every date on our own calendar that has finished and
was not called off."

**The difference that matters, twice.**

1. **A date that is not in the DOM is not a date.** Their reader cannot see any upcoming event without
   JavaScript, and did not:
   > **Q79.** "It has a heading 'Upcoming events', but the first picture I saw did not clearly show any
   > events there … so I had to ask: are there upcoming events, or did that section not load?"
2. **Two titles for one thing.** The same class appears twice with two dates ("May 8th, 6PM" and "February
   28, 10AM"), and the reader asked which one is real:
   > **Q92.** "The same class title appears again with a different date … In my space a changed date would be
   > updated everywhere, so I had to ask: which date is the current one, and what happens to the old one?"

That is the defect **MS42**'s handoff rules and `check:ics` exist to prevent here: one row per date, one
stamp per row, UID stability.

**Verdict:** ours is better on the thing that matters most — a date a reader can see and trust — and their
past-events toggle is the one idea we have not priced. It is in §6 as item 4.

---

## 5. Community and policy copy

**Them** (`/participate`, from the measured page):

- "We like curious, friendly people who enjoy figuring out how things work. Come say hi on our public Discord
  server."
- "Visits: We can't accommodate drop-ins outside Craft Nights. Please come to a Craft Night or email us to
  schedule an appointment."
- "Everyone who visits NYC Resistor is expected to follow our Code of Conduct."
- "Join us every Monday and Thursday, or for Masks-On Craft Nights on the First Friday and Third Wednesday of
  each month. Craft Nights run from 6:30pm until we get tired (late!)"
- dues/membership, and "Friends of NYCR … optional but immensely appreciated".

**Us**, after **MS47** ask 5: "Free. It's nice to buy a drink or a snack for yourself at the venue. No
membership needed - you just come; an RSVP with your name is all the club asks." now sits in the **"How it
works"** card on `/` and `/dates`, registered in `design/section-scope.json` as a `movedOut` row from the
hero @measured 2026-11-28 by `npm run check:section-scope` (6 pages, 23 regions, 89 paragraphs, 0 findings).

**The difference that matters.** Their policy is real (drop-ins genuinely refused) but it is **split across
three pages and never next to a date**. Ours is one sentence next to the mechanism. The reader's question is
the test both sites fail or pass:

> **Q52** (our `/join`): "In my space the pay rule would sit beside the dates, so I had to ask: does this
> rule apply to every date?"
> **Q71** (their nav): "The menu has 'Visit'. In my space 'Visit' would say when the room is open, so I had
> to ask: does it explain opening hours, drop-in rules, or whether an appointment is needed?"

**Verdict:** their policy prose is more honest about what a newcomer must *not* do; our placement is better.
Neither site states the cancellation rule where a date is printed. That is an ask for the club, not a design
task (see §6 item 5 and **D247**'s "asks are the club's, not the delegate's").

---

## 6. Exits (platforms), and the order problem

**Them.** The home page's external hosts: `maps.apple.com`, `citymapper.com`, `www.google.com`,
`www.openstreetmap.org`, `discord.gg`, `instagram.com`, `github.com` @measured 2026-11-28 by
`design/grill/page-anatomy.mjs`. **No Meetup, no Facebook, no Eventbrite on the home page.** `/participate`
carries Eventbrite (`www.eventbrite.com`, `nycresistor.eventbrite.com`) @measured 2026-11-28 by the same probe
against the measured page.

**Us.** Three exits, one band, one weight: Meetup, Discord, Facebook, on every page @measured 2026-11-28 by
`npm run check:page-exit` (**6/6 pages band-closed**) and by `design/grill/page-anatomy.mjs`, which counts
`www.meetup.com` 3x on `/` and 4x on `/dates`, `discord.com` 2x/1x, `www.facebook.com` 1x/1x.

**The difference that matters, and it is not about count — it is about order.** Four map providers for one
address reads as four equally real options:

> **Q77.** "It lists 'Apple Maps', 'Citymapper', 'Google Maps', and 'OpenStreetMap'. In my space one clear
> place link is enough, but multiple map links can confuse a newcomer, so I had to ask: which map should I
> use, or does it matter?"

and on our own `/join`, the reader inferred a ranking from ordering:

> **Q51.** "'Three ways in, and you only need one to start …' In my space I know which platform people
> actually use because the order tells me, so I had to ask: which of these three is the best way to see
> whether a date has changed?"
> **Q59.** "'Follow the club: Two feeds, if you'd rather not use Meetup.' … so I had to ask: is 'Meetup' the
> real place for dates, with Facebook only as a backup?"

**Verdict:** the band is right *because* it gives all three at one weight — the fix **MS47** ask 4 made.
The `/join` island still orders them, and that ordering is a **preference claim** the palette and this repo
cannot support (**D101**: the delegate cannot invent a hue; **D247**: which platform the club actually uses is
the club's answer).

---

## 7. Mobile and the fold

| | their home | our home |
|---|---|---|
| document height @320 | **9,052 px** | **5,082 px** @measured 2026-11-28 by `design/grill/page-anatomy.mjs` |
| elements above the 844 fold | **5** | **10** |
| first date-bearing text above the fold | none (first post heading at y=2372.8) | the nav chip "5 Dec" (y=27 at 1240); H2 "Next meeting" at **y=628.4** @320 |
| nav visible @320 | 0 anchors (offcanvas) | 8 anchors |
| footer position @320 | y=8887 | y=4509.1 |

Their page is **1.78x longer on a phone** than ours, and none of it answers "when". Ours ends the meeting
card **807.1 px** down at 390x844, **36.9 px** of slack before the fold @measured 2026-11-28 by
`npm run check:card-size` (rule **R3**, `DESIGN.md` §"A date is one object").

**Verdict:** the fold is not a tie — it is a measured win, and it is a *held* win: R3 is a gate, not a habit.

---

## 8. Provenance: who says the date is current

**Them.** Post dates are WordPress post dates: `2026-11-14T14:19:57-05:00` ("Nov 14, 2026") at y=716.1, and
so on down to Feb 26, 2024 @measured 2026-11-28 by `design/grill/page-anatomy.mjs`. A post date is not an
event date, and the reader caught it:

> **Q82.** "The posts have dates such as 'Nov 14, 2026' and 'Oct 30, 2026'. In my space the date on a page
> tells you when it was posted or checked, so I had to ask: are these dates for the post, the event, or the
> last time the page looked at something?"

**Us.** "Last checked Nov 13, 2026" on the card and on `/dates` — **25 characters / 5 words**, down from
**51 / 10** @measured 2026-11-28 by `npm run check:provenance` (**17 selftest cases, 0 wrong**). The reader
still asked what it means:

> **Q5.** "The date card says 'Last checked Nov 13, 2026'. In my space the shared calendar does not put a
> 'last checked' line next to every date, so I had to ask: does this mean the club looked at its own calendar
> on Nov 13, and can a date change after that?"
> **Q44.** "It says 'Last checked Nov 13, 2026' after the dates … so I had to ask: is Dec 19 still confirmed
> if the page was last checked earlier?"

**Verdict:** the shortened stamp is the right direction and it is cheaper at 320, but "last checked" without
an age ("15 days ago") still leaves the reader guessing. That is the open wording question in §9.

---

## 9. Priced recommendations — a tick-list, nothing built

Each row: what to take, what it costs, the gate that would hold it, who decides. Cost is in **built-page
pixels, gate work, or operator attention**, never in hours guessed.

| # | Take from them | Price | Gate that would hold it | Decides |
|---|---|---|---|---|
| 1 | **One map link, not four.** Their address carries four providers; ours carries none. A single "open in a map" on `/dates` answers Q4 and Q76. | one anchor in `EventRow.astro`; +1 anchor per printed date on `/dates` (4 at today's window); needs `check:ext-links`' new-tab qualifier, so no new rule | `check:ext-links`, `check:cta-context` (the block must name its destination), `check:page-exit` unchanged | operator picks the provider; delegate can build once picked |
| 2 | **Past events on the same page as future ones** (their `ics-calendar-past-events-toggle`). We split them: `/dates` and `/past`. | a second list in `Schedule.astro`; **costs the fold**: `/dates` is already 2,233 px at 1240 and 3,174 px at 320 @measured 2026-11-28; a toggle adds rows below R3's budget | `check:dated-surfaces`, `check:card-size` R3, `check:section-scope` (a new region needs rows) | operator: is `/past` a feature or a liability? |
| 3 | **A stamp that carries age, not just a date** ("last checked 15 days ago"). | copy change in `src/lib/provenance.mjs`; **supersedes D431**, which is why it is an operator ruling, not a delegate edit | `check:provenance` `PHRASES` + `DATE`, its 17-case selftest | operator (**D431**) |
| 4 | **A cancellation rule printed where the date is.** Their `/participate` states drop-in policy plainly; neither site says what happens when a night is called off. | a `content.json` slot plus a `check:census-rows` row; zero pixels if it lands in the existing "How it works" card | `check:census-rows`, `check:copy-contract` (a section with no reader row fails) | the club (**D247**) — this is an answer, not a design choice |
| 5 | **Plain-language section names.** Their "Visit"/"Participate" drift is the lesson, not the model; ours are already one-subject-per-section (**R1**, **MS44**). | nothing to build — already enforced | `check:section-scope`, `check:naming` | nobody; already ruled |
| 6 | **Do not copy the feed home page.** Their 7,508 px home is a blog; ours is an introduction with one computed date. | would put dates back on a page `check:dated-surfaces` rules date-free (**D306**) and cost **5,082 px** of scroll at 320 | `check:dated-surfaces`, `check:card-size` R3 | refused by **S119**/**MS45** §D option 4; stays refused until the operator re-opens it |

**The one measurement that would re-rank this list:** item 1 vs item 2 — if a `/dates` with past events
inline still ends its meeting card above 844 px at 390, item 2 becomes cheap; it currently ends at **807.1
px with 36.9 px of slack** @measured 2026-11-28 by `npm run check:card-size`, and adding rows to the same
page is what eats that slack.

---

## 10. What this review does not decide

- **Nothing ships from it.** Every item above is a priced option; **MS45** stays `queued` until the operator
  letters §B (**D148**: a deferral without a trigger is a loss, not a hold).
- **The Facebook hue** is not ours to invent (**D101**), and the band's ordering is not a claim about which
  platform the club uses (**D247**).
- **The gold ring** (**ToDo 38**, priced by round 24) and the **nav lockup** (**D506**) are other rows.
- **Merge, push, deploy** remain the operator's (**D42**, **D124**). Nothing here was pushed.
