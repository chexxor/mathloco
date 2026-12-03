# NYC Resistor, practice by practice: the inventory, with a price on every row — 2026-12-03

**Answering:** the operator's redo ask of 2026-12-03. The 2026-11-28 comparison (`docs/nycresistor-comparison-2026-11-28.md`)
was built from three fetched pages and a six-row tick-list; this one is built from **eight fetched pages** and
**twelve practices**, each measured on both trees with the same reading, each with a price, the gate that would
hold it and the person who decides. **Status: a priced inventory, not a build.** Nothing here ships; MS69
(**S156**, **D550**) is the only thing this round landed, and it is documented in
`docs/calendar-degradation-demo-2026-12-02.md`.

**As instruction, this file supersedes** `docs/nycresistor-comparison-2026-11-28.md`: that doc's §6 tick-list is
the subset of this inventory the operator had been asked to tick, and its rows are carried here with their
numbers re-taken. Its blind-reader questions (Q4, Q5, Q44, Q76, Q77, Q79, Q82) stay quoted below, because the
reader's wording is the evidence for why a practice is worth copying or not.

---

## 1. How it was measured, so every number can be re-taken

One probe, both sides, one run:

```
npm run build && npm run render:snapshot
node design/nycresistor-inventory.mjs          # prints the table below, writes the machine record
```

| What | How | Where it lives |
|---|---|---|
| Their pages, as bytes | fetched 2026-12-03 with a browser user-agent, eight pages | gitignored `.design/nycresistor-2026-12-03/{home,participate,calendar,about,contact,code-of-conduct,membership-subscription,events}.html` — 119,190 / 160,415 / 96,595 / 172,563 / 108,657 / 98,874 / 98,702 / 81,955 B |
| Their pages, structurally | `node design/grill/serve-measure.mjs .design/nycresistor-2026-12-03/site <route> design/grill/page-anatomy.mjs 1240 1400` and `… 320 844` | `.design/nycresistor-2026-12-03/anatomy-<page>-{1240,320}.json` — 1240 for seven pages (home, participate, calendar, about, contact, conduct, membership-subscription), 320 for home, participate and calendar only; `events.html` was fetched but never opened in a browser |
| Our pages, same probe | `node design/grill/serve-measure.mjs dist/client <route> design/grill/page-anatomy.mjs 1240 1400` and `… 320 844` | `.design/matheapolis-2026-12-03/anatomy-{home,dates,past,join,chat}-{1240,320}.json` |
| Our artifact's markup | read off the emitted file for each served route (`design/emitted-routes.mjs`), which for `/` and `/dates` is the render snapshot, not `dist/client` (ADR-0012, **D512**) | 6 routes: `/`, `/404`, `/chat`, `/dates`, `/join`, `/past` |
| The machine record | the probe's own output | gitignored `.design/nycresistor-2026-12-03/inventory.json`, 12 practice rows @measured 2026-12-03 |

**Why this is a probe and not a gate** (**D269**, **D73**): their site is a third party. A gate cannot depend on
a live page answering, for the same reason `check:discord` and `check:rsvp:links` stay out of `verify`. The
pages are fetched once, saved, and re-read; re-running the probe on the same bytes reproduces every figure in
this doc.

**Two caveats a reader cannot otherwise check:**

1. **Their "Upcoming events" widget is not in the DOM.** The home page's sidebar carries the heading at y=1577.7
   and an empty `.r34ics-ajax-container`; the calendar page's saved bytes contain **0** `<li class="event">`
   @measured 2026-12-03 by `design/nycresistor-inventory.mjs`. Everything about what their calendar *shows* is
   therefore a statement about a widget this instrument could not see — which is itself the finding (row 7).
2. **Widths are asymmetric.** Their nav and home were measured at both 1240 and 320; their conduct, contact and
   membership pages were measured at 1240 only. Any row comparing a phone figure names the width it was taken at.

---

## 2. The inventory

Every row: what they do (measured), what this tree ships (measured), what adopting it costs in built-page
pixels or gate work, the gate that would hold it once built, and who decides.

| # | Practice | Them, measured | Us, measured | Price to adopt | Gate that would hold it | Decides |
|---|---|---|---|---|---|---|
| 1 | **Nav lockup** | 24 anchors in the DOM, **7 painted at 1240** spanning **592.9 px** (548 px of label ink + six gaps of 7.4/7.5 px), 31 nav words; **0 painted at 320** — the row collapses to an `aria-label="Menu"` offcanvas panel @measured 2026-12-03 by `design/nycresistor-inventory.mjs` | 8 anchors, 37 nav words, **8 painted at 320**; the shipped row needs 262 px of the 276 px content box at 320, **14 px of slack** @measured 2026-12-03 by `node design/nav-lockup.mjs` | their painted row is **592.9 px** against a **276 px** box at the 320 floor: 316.9 px more than the box has, so a nav built like theirs cannot paint at all at phone width — which is why theirs collapses to a Menu button. The collapsed row is the option MS45 refused | `check:render` nav-fit + `design/nav-lockup.mjs` (the row is `flex-nowrap`, **D100**) | nobody: already ruled (**D506**, **S155**); the operator re-opens it only by accepting a collapsed row |
| 2 | **Tagline** | "We learn, share, and make things." appears **9×** in the saved home bytes and **3×** in the about page; it is the `<title>` ("NYC Resistor - We learn, share, and make things.") and the `og:description` @measured 2026-12-03 by `design/nycresistor-inventory.mjs` | no slogan string anywhere: the title is "Matheapolis - a Minneapolis math club" and the hero lede is a sentence about the club, not a tagline | one sentence = one **copy-index intent** + one **copy-contract row** before the markup (the order is ruled: index → page → sentence, **S141**); the artifact already ships 58 body sentences claimed by 60 intents, so this is a 2-row edit and a 0.16 s gate run @measured 2026-12-03 by `design/gate-cost.json` (frozen 2026-12-01) | `check:copy-index` (a shipped sentence with no intent fails), `check:copy-contract` (a section with no reader row fails) | the club writes it (**D247**), the operator signs it (**D461**) — a slogan is a claim about the club, not a design token |
| 3 | **Feed-shaped home** | 7,508 px document at 1240x1400; **10 `<article>` posts**, 10 post headings, median heading gap **725.7 px**, first post heading at y=680.7; 9,052 px at 320x844 @measured 2026-12-03 | 3,219 px at 1240x1400, 4 headings, first at y=136; 5,336 px at 320 @measured 2026-12-03 | **+4,289 px of page at 1240** (+3,716 px at 320), and it puts dates on a page a ruling made date-free | `check:dated-surfaces` (**D306**), `check:card-size` R3 | already refused (**S119**, MS45 §D option 6); stays refused until the operator re-opens it |
| 4 | **Closing-block facts** | one sidebar repeats on every page measured — home 5 widgets, participate 5, contact 5, membership-subscription 5: *What is NYC Resistor? / Code of Conduct / Location & Directions / Chat with us / Upcoming events* — spanning **1,354.7 px** at 1240 (first heading y=223, last y=1577.7) @measured 2026-12-03 | the closing block is the footer on **6 of 6** built pages, 132 words each (**792 words** in total), 443.5 px tall at 1240 and 629.3 px at 320 @measured 2026-12-03 | the *content* already exists and MS69 paints it on the three calendar surfaces (42-word cadence ring, 25-word venue line, 95-word topic list); repeating it in the footer trips `check:content`'s near-duplicate rule — the hero lede and `venues.value` already overlap at **0.50** @measured 2026-12-03 by `npm run check:content` | `check:content`, `check:section-scope`, `check:cta-context` | delegate (reversible) **only** if it does not duplicate a section already painted on the page (**D273**) |
| 5 | **Code of conduct** | a page of its own, **364 words** of `<main>` text, 2,252 px tall at 1240; "code of conduct" appears 3× on home, 7× on participate, 3× on calendar, 5× on contact; the reporting route is `conduct@nycresistor.com` plus a forms.gle incident form @measured 2026-12-03 | no conduct page: `grep -ril conduct src/` returns 0 files @measured 2026-12-03 | one route: a page, a sitemap entry, a copy-contract section (21 exist today), a `check:section-scope` region, and a place to reach it — the nav row has **14 px** of slack at 320, so it cannot be a fifth nav label | `check:copy-contract`, `check:section-scope`, `check:docs-routes` (if the policy is written in `docs/`), `check:naming` | the club (**D247**): a conduct policy is an answer the club has to give, not a component the delegate can invent |
| 6 | **Location & directions** | one address, **4 map providers** (maps.apple.com, citymapper.com, google.com, openstreetmap.org) plus the coordinates 40.68361 -73.98167 printed in the block @measured 2026-12-03 | **4 `geo:` links** across the 6 built pages, on 2 of them; the venue record names the place in words @measured 2026-12-03 | three more outbound anchors = three more links whose liveness must be re-verified, and the label floor that `check:copy-index` bounds (**D541**, **S149**) — four providers read as four equally real options (fresh reader Q77) | `check:rsvp:links` (the dated `_verified` stamps), `check:ext-links`, `check:cta-context` | operator picks the provider set; delegate builds it once picked (this is item 1 of the 2026-11-28 list, still open) |
| 7 | **Upcoming events** | **0 server-rendered event rows** in the calendar page's bytes; the home widget is 1 AJAX container with no rows in the HTML @measured 2026-12-03 | **5 server-rendered date rows** across the 6 built pages, each from the snapshot imported at build time @measured 2026-12-03 | nothing to adopt — this is the row where our architecture is ahead, and the reason every calendar gate can exist at all (`check:ics` 0.19 s and `check:schedule-window` 0.14 s @measured 2026-12-01 by `design/gate-cost.json`; `check:calendar-degradation` 1.01 s @measured 2026-12-03 by `.design/tmp-gate-logs/deploy/manifest.txt`) | already held: `check:ics`, `check:schedule-window`, `check:calendar-degradation` (**S152**, **D545**) | nobody — nothing to copy |
| 8 | **Categories & authors** | **3** category pages (`projects/`, `interactive-show/`, `salvage/`) and **4** author pages (`phooky/`, `huertanix/`, `classes/`, `raphael/`) linked from the home feed @measured 2026-12-03 | topics are attributed to subjects, not people: `npm run check:thread-topics` reports **31** signed threads, and no person page exists in `src/` @measured 2026-12-03 | a data cost before a markup cost: the snapshot carries no author field, so an author page has nothing to be about | `check:thread-topics` covers topics; a person-per-topic route would need its own source contract (**G2**) | the club (**D247**) — naming people is a consent decision, not a nav decision |
| 9 | **Pagination** | feed pages **2–130** linked from the home page; the end of the list reads "No more posts to load" @measured 2026-12-03 | no pagination: the window is capped at **8 rows over 8 weeks** (`src/lib/event-window.mjs`), and the page names that cap in words whenever a date falls outside it @measured 2026-12-03 by `design/nycresistor-inventory.mjs` | an archive is a route family. The build prerenders its 5 static routes in **747 ms** @measured 2026-12-03 by the build log — 130 archive pages is the same mechanism times 26, plus a window rule for each page | `check:dated-surfaces`, `check:schedule-window`, `check:calendar-degradation` (the sweep's clocks come from the snapshot; more pages means more surfaces to audit) | operator: an archive is a product decision (**D72** already prices what the feed keeps) |
| 10 | **Images** | **11 `<img>`** on the home page, 11 with non-empty alt, 6 lazy; every feed post carries a thumbnail @measured 2026-12-03 | **4 `<img>`** across the 6 built pages, 4 with non-empty alt, 1 lazy; the mark is inline SVG, not an image file @measured 2026-12-03 | each raster goes through Astro's compile-time image optimisation (the build prints "Images will be pre-optimized at build time" @measured 2026-12-03), so the cost is build time and a source that does not exist yet (the club's asset-source rules live in the host-local `.notes/asset-sources.md`, so a fresh clone has to read `src/assets/photos/README.md` for the provenance table instead) | `check:logo` reads the mark as vector geometry, which is why the 20 px nav mark carries a device-px floor (**D119**, **S155**) | design round; the operator ratifies any new visual asset |
| 11 | **Contact** | **720 words** of `<main>` text on `/contact`, **110 comments** on the page, the address obfuscated with a wpEmailProtection token @measured 2026-12-03 | `/chat`: 614 words of `<main>` text, 5 declared exits, no comment thread @measured 2026-12-03 | a comment thread is a live binding and a moderation duty: one-way, and it needs the unwritten G3 threat model first | `check:cta-context` holds the exits we have; a thread would need its own contract (**G3**) | operator (**G3** gate, **D42**) — this is infrastructure, not copy |
| 12 | **Membership** | **4 tiers** — 35, 75, 115, 205 USD, charged monthly — on a page whose first line is "Please only sign up for membership if you are an approved member of the NYCR core group." @measured 2026-12-03 | no dues: `/join` states the club is free @measured 2026-12-03 | a payment page means a payment binding, an approval gate and a threat model; the operator's ceiling is **$1/month** (**D32**, a ruling rather than a measurement) and Workers Paid begins at $5/month (Cloudflare's pricing page, read 2026-12-03) | none exists, and none could be written before G3 (**`docs/threat-model.md`**) | operator, one-way (**PLAN.md** cost rules) — MS47 already priced the free join path |

---

## 3. What the rows add up to

**Four practices are already beaten, not matched:** rows 1, 3, 7 and 9. Their nav collapses at the phone floor we
hold; their home is a blog our rulings forbid; their calendar has no rows in the HTML, which means no gate on
earth could audit it; their pagination is an archive we deliberately do not have.

**Four practices are ahead of us and cheap:** rows 4, 6, 2 and 5. The closing-block record (row 4) is the one
MS69 has now painted where it matters most; the map link (row 6) is one anchor; a tagline (row 2) is two rows of
copy records and a signed sentence; a conduct page (row 5) is a route whose content the club has to write.

**Three practices need something this rig does not have:** author attribution (row 8 — no source field),
comments (row 11 — a binding and a threat model), dues (row 12 — a payment provider and a $1 ceiling).

**The one measurement that would change the ranking:** row 4. If the venue record and the cadence sentence
painted in the footer push `/`'s document height past what `check:card-size` and the fold probes tolerate at 390,
the "record on every page" practice stops being free. The instrument for that is one line:
`node design/grill/serve-measure.mjs dist/client / design/grill/page-anatomy.mjs 390 844`, compared against the
132-word footer already there.

---

## 4. What this inventory does not decide

- Nothing here ships. **MS69** is the only landed item this round, and it is documented separately.
- **Merge, push and deploy** stay with the operator (**D42**, **D124**); nothing in this session was pushed.
- The conduct policy (row 5), the dues (row 12) and the comment thread (row 11) are club and infrastructure
  decisions, not delegate decisions (**D247**, **G3**).
- The numbers here are as of 2026-12-03 against saved bytes. Re-running `design/nycresistor-inventory.mjs`
  reproduces them; re-fetching the site produces a new date and possibly new figures — which is the point of
  keeping the bytes.
