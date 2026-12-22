# Photograph places (round 10, ruled 2026-11-02)

Drop a file here named after the slot and the site uses it. `src/components/PhotoSlot.astro` resolves
`<slot>.<ext>` by filename; when there is no file the call site renders its own empty state instead, so
adding a photo is a drop, not an edit — except that a photo now present requires an `alt` describing what
it shows, or the build throws.

Sizes are **measured from the built page** (`npm run check:space`, which walks grid/flex children by
computed `display`), not chosen. They are in CSS px at a 1240 viewport; the record is
`design/grill/round10/report.json` and the shot-list view is `design/grill/round-10-photos.html`
(`npm run round10` rebuilds and re-measures it).

| File | Slot | Place | Rendered box | Shoot at (3:2) |
|---|---|---|---|---|
| `hero.png` (**shipped 2026-11-03**, re-cut 2026-12-03, built by `npm run plates`) | PS-1 | hero media column, the plate alone (S159: the drawn logo left `/` for the nav mark) | column is **376x702** @measured 2026-12-03 by `node design/whitespace-survey.mjs --routes / --widths 1240`; the plate paints **376x549**, its provenance figcaption 44px, so the figure fills **376x593** and **109px** of column paints nothing (55px above, 54px below, each under the 60px empty-run floor) | nothing: the crop is the leaf **whole** — **688x1005** from the scan's 688x1004 (portrait), 2x of 376x549 would be 752x1098, wider and taller than the scan, so the crop stops at the scan's own pixels (D167) rather than interpolating (record 0023) |
| `horizon-euclid1903.png` (**shipped 2026-11-04**) | PS-5 | the horizon band: first of three leaves, between the reasons section and the schedule, `hidden lg:block` | PS-5 is **1180x192 @y1825 at 1240** and **976x158 at 1024**; this cell is **383 CSS px wide, 134 tall** (the leaf's own aspect, so it is not cropped) | nothing: the file is **768x268** from a 1024x357 scan |
| `horizon-euler1910.png` (**shipped 2026-11-04**) | PS-5 | middle leaf | same band | nothing: **698x351**, and the file is capped at the scan's 698 rather than stretched to 768 (D167) |
| `horizon-radio1922.png` (**shipped 2026-11-04**) | PS-5 | last leaf | same band | nothing: **768x358** from a 1024x478 scan |
| `home.jpg` (**shipped 2026-12-22**, cut by `npm run photos`) | PS-6 | hero's second column on `/`, beside the meeting card, `row-start-2` at >=900px — **above the fold at desktop widths**; below 900px the grid is one column and the plate stacks below the card, so the 320/390 fold answers are untouched | **1106x738** (2x of the 553px column: 1164 shell - 563 measure - 48 gap), 3:2, 90,975 B, sha1 `6cefae29c7` @measured 2026-12-22 by `npm run photos` (Linux native) | the source frame already met the MS32 spec: the operator's landscape Angel Food frame is **2765x2074** (>=1600px long edge), cut to the widest 3:2 band (2765x1843, top=115 of a 231px range), EXIF stripped and asserted absent by the script. The sliver crops that shipped as PS-2/PS-3 (venue/join) could not reach 3:2; this band can, so no recut decision was needed. Alt quotes the frame's recorded note in `scripts/prepare-photos.mjs` SOURCES; provenance is the Angel Food line, undated (D218). |
| `dates.jpg` (**shipped 2026-12-22**, cut by `npm run photos`) | PS-7 | below the rows on `/dates` (non-compact, with rows), capped at the 563px measure — **below the fold by design** (MS71: a band above the rows pushed the first row to y=735 at 1240x900); painted only with rows, so today's all-finished snapshot does not show it | **1126x751** (2x of 563px), 3:2, 88,173 B, sha1 `48b11c11db` @measured 2026-12-22 by `npm run photos` (Linux native) | the operator's portrait Angel Food frame is **1843x2448** (>=1600px long edge), cut to the widest 3:2 band (1843x1229, top=0), EXIF stripped and asserted absent by the script. Alt quotes the frame's recorded note in `scripts/prepare-photos.mjs` SOURCES; provenance is the Angel Food line, undated (D218). |
| `join.jpg` (**shipped 2026-11-25**, cut by `npm run photos`; **removed from the page 2026-12-09**, round 9 §9 A1 / §6, D616 — the file stays in the tree) | PS-3 | join card media column, above the buttons, on `/` only — **no longer painted**: the 4.16:1 sliver could not be recut to 3:2 without discarding two thirds of the frame, and the critique sanctioned removal (D583's recut stays parked as the one-way asset decision it is) | the `<img>` painted **544x131 = 71,210px² (2.02% of the page) @1240** and **310x75 = 23,126px² (1.42%) @390**; the `div[data-slot="PS-3"]` wrapper was **544x157 @y2120** @measured 2026-11-25 by `node design/whitespace-survey.mjs --routes / --widths 1240 390` (Linux native, Node 24.22.1) | the trigger that brings the plate back: an operator-supplied source at 3:2 (then `npm run photos` re-cuts it and the `Schedule.astro` call site returns). The file is **1064x256**, exactly 2x the **532x128** ratio the call site declared (D167 - the crop is cut to the slot, never stretched to it) |
| `venue.jpg` (**shipped 2026-11-25**, the same commit built PS-2; **removed from the page 2026-12-15**, round 20 item 12 — the file stays in the tree) | PS-2 | full-width strip on `/dates`, below the event rows since 2026-12-03, on the non-compact branch with rows to show — **no longer painted**: the 3.73:1 strip crop of a smartphone photograph read as "decoration pretending to be documentation" (the critic's Sin 7), and the fix it named is deletion ("Delete the strip; it earns nothing") | the `<img>` painted **1164x313 = 363,750px² (15.02% of the page) @1240** and **358x96 = 34,404px² (3.69%) @390** @measured 2026-11-25 by `node design/whitespace-survey.mjs --routes /dates --widths 1240 390` (Linux native, Node 24.22.1); its last plate measurement is **3.725:1 declared, 1192x320 delivered** @2026-12-15 by `node design/plate-ratio.mjs` | the trigger that brings the plate back: an operator-supplied source at the MS32 spec (>=1600px on the long edge, **3:2**, natural light, no filter — the round-4 R5 brief), then `npm run photos` re-cuts it and the `Schedule.astro` call site returns. The file is **1192x320** at the ratio the call site declared, delivered at **1x** because the source frame is only 1843px wide - 2x would interpolate (D167) |
| `event-<slug>.<ext>` — **retired 2026-11-16, nothing shipped under this key**: R7's sweep deleted all seven (`event-2026-11-07-club-social.png`, `event-2026-11-11-parallel-learning.png`, `event-2026-11-21-club-social.png` from round 10, and the four MS04 rows `event-2026-11-25-common-denominator-study-session.png`, `event-2026-12-05-matheapolis-bimonthly-social.png`, `event-2026-12-09-common-denominator-study-session.png`, `event-2026-12-19-matheapolis-bimonthly-social.png`) — **D359**, superseding D190's naming rule, D223, D225 | PS-4 | event-card thumb, inside a schedule row: wiring only. D-D made the rows typographic (round-4 §7.1) and `src/lib/event-art.ts` now holds an empty map | the box a filled PS-4 used to take: **323x185** twice and **323x156** three times at 1240; at 320 the slot box is **256x146** twice and **256x123** three times @measured 2026-11-13 by `node design/whitespace-survey.mjs --routes /schedule --widths 1240 320` while the image painted inside it measures **244x139** and **244x118** @measured 2026-11-14 by `node design/schedule-geometry.mjs --routes /schedule --widths 320` — five rows on `/schedule`, five boxes, two distinct files. That is the state that shipped up to 2026-11-15; the swept build pays **0px** for PS-4. The two probes measure different boxes (the `div[data-slot="PS-4"]` wrapper and the `<img>` inside it) and disagree by 12px at 320; the cause is not established here, so quote the probe with the box it reads (see `.notes/PITFALLS.md`). Capped at 323 CSS px in `.event-slot` because these rows are full-width strips: uncapped, the 954px file rendered **1132x546** at 1240 (+558px of page, 11.28% of its pixels in one img) @measured 2026-11-06 by check:space | nothing: PS-4 is not on the shot list. A future event asset is named `<role>-<mediaUid>.<ext>` (role ∈ { social, study }, **no date in the filename**) per R7, and R8's criterion in DESIGN.md is what decides whether it may be painted at all |

**The boxes, as of MS04** @measured 2026-11-13 by `node design/whitespace-survey.mjs --routes /schedule --widths 1240 320` (Linux native, Node 24.22.1): five rows print, each with art — two study-session thumbs at **323x185** (2.72% of the page each) and three social thumbs at **323x156** (2.30% each), **270,221px²** of the page painted by event art in total. At 320 the same slot boxes are 256x146 and 256x123; the images painted inside them are 244x139 and 244x118 @measured 2026-11-14 by `node design/schedule-geometry.mjs --routes /schedule --widths 320`. The figures this row carried before (`323x184.6` once, `323x155.8` twice) counted three rows, which is what the page printed on 2026-11-06; the page printed five now. **As of 2026-11-16 that state ships nowhere**: D-D took the plate out of the row and
R7's sweep deleted the files it read (D359), so `check:space` sees no PS-4 box on any row and the **270,221px²**
this paragraph counts is what the swept build pays **0** of.

**How a plate gets here**: `npm run plates` (`scripts/plate-asset.mjs`) re-crops a quarantined archive render from
`.design/tmp-art/img/<id>.webp` (gitignored - a fetched archive render is evidence, not a source file; `design/grill/plate-crop.mjs:17` names that cache as its one home) through `design/grill/plate-crop.mjs` — the one recipe the review rounds measure
their specimens with — and writes the file the page imports. Nothing is copied by hand, so the page and the specimen
cannot show different crops. Today: hero `ba4bab0511` (**626kB**, the whole leaf; it was `47518a39c1` / **377kB** when the plate shared the column
with the drawn logo, and 493kB before the crop learned to cap at the scan's width - D167), band `d675cd3072` (229kB),
`b9dfc94519` (231kB), `7b63b01db0` (298kB) — those four ids are **sha1**
prefixes (`sha1sum src/assets/photos/hero.png src/assets/photos/horizon-*.png`), not git blob ids and not sha256; say
the algorithm every time one is quoted. **The seven event thumbs are gone** (R7's sweep, **D359**, 2026-11-16): what
this directory tracks is six files and **1,475,804 bytes** @measured 2026-12-03 by `ls -l src/assets/photos/*.png src/assets/photos/*.jpg | awk '{s+=$5} END{print s}'` (Linux native): the four PNGs are **1,403,604** of them @measured 2026-12-03 by `ls -l src/assets/photos/*.png`, plus `venue.jpg` **40,842** and `join.jpg` **31,358**. The README in this directory is not an asset and is not counted.
The line's own history stays where the trap is: it said **1.46MB** for five files and then **1,384,117** for six, and
the sweep took it to eleven PNGs / **1,953,253 bytes** @measured 2026-11-13 — every one of those figures contradicts the
one that ships, which is why the sum of the files actually on disk is what ships. `src/assets/` is gitignored apart from this
directory, so these files are the binaries this repo tracks and the size the design gates' numbers depend on;
`check:space` re-reads them at every run (the hero paints
**376x549 = 206,424px²**, 5.21% of the page's pixels, the page 3195px tall @measured 2026-12-03 by
`node design/whitespace-survey.mjs --routes / --widths 1240`).

**The three band leaves, and where they come from.** Provenance below is **quoted** from each picture's own page
(`insideoutlibrary.com/p/<id>`), which is the only form of it this file accepts - D92.

**How an id's two numbers read:** `ia-<book>-297-210` is **leaf 297**, picture 210 of that scan. Quote the page's own
"leaf N" label. Every "p. 210 / p. 176 / p. 212" claim this file carried an hour earlier was read off the *second*
number, and the three figure descriptions written from those guesses plus the book titles were **inferred, not read** -
they shipped into `alt` attributes, where a screen reader would have read them aloud as fact. Corrected here, in the
file that carried them.

- `horizon-euclid1903.png` - *The elements of Euclid for the use of schools and colleges; comprising the first six
  books and portions of the eleventh and twelfth books* (Euclid, ed. Todhunter & Simson; London; New York, Macmillan,
  1903), **leaf 297**. The page's text beside the picture: "Octahedron. Dodecahedron. Icosahedron. 30. A parallelepiped
  is a solid figure contained by six quadrilateral figures, of which every opposite two are parallel." So this is near
  the end of the book - the solid figures - and not a plane figure at all. Internet Archive, Public Domain Mark 1.0,
  "Free to use for anything". https://insideoutlibrary.com/p/ia-elementsofeuclid1903eucl-297-210
- `horizon-euler1910.png` - Slaught & Lennes, *Plane geometry, with problems and applications* (Boston, Allyn and
  Bacon, 1910), **leaf 122**, Cornell University Library scan, Public Domain Mark 1.0. Page text: "with center O
  tangent to the four arcs as shown. Suggestion. Take X so that DX = XB. With centers A and B and radius AX draw arcs
  meeting at O. Complete the construction and prove that the figure has the required properties."
  **`horizon-euler1910` is our slot key** from D149-2b (the colourless construction that ruling asked for); it is not
  a claim that Euler drew anything. https://insideoutlibrary.com/p/ia-cu31924031236171-122-176
- `horizon-radio1922.png` - *The principles underlying radio communication* (United States. National Bureau of
  Standards; Ould, R. S.; U.S. Army Signal Corps; Washington, Govt. Print. Off., 1922), **leaf 514**, Public Domain
  Mark 1.0. Page text: "Antenna Current in radiotelephony Transmitting the Sound of a as in father. Modulates a
  radio-frequency Wave which can be received with Simple Detector ... Beat Reception is Required." Chosen as the third
  leaf because the club reads for pleasure as well as for credentialing, and record 0023 measured this leaf at 0%
  named colour, native 1024x478. https://insideoutlibrary.com/p/ia-principlesunderl00unit-514-212

**PS-2 stops being a definition (2026-11-25).** Record 0027 parked it with the trigger "a real venue shot exists";
the operator's two frames from the Angel Food meetup are that trigger, and `npm run photos` (`scripts/prepare-photos.mjs`)
cuts both slots from them. The script pins each source by **sha256** and throws if the bytes differ, crops to the ratio
the call site declares (a crop that deviates by more than 0.002 in ratio throws), refuses any upscale (D167), and
refuses to write a file that still carries EXIF — these are private frames of a private meeting, so the GPS and camera
block a Pixel leaves behind is stripped on the way in and the script asserts it is gone (`sharp().metadata().exif` is
empty on both shipped files @measured 2026-11-25, Linux native). Provenance is "the club's own photograph, taken at Angel Food Bakery" — the sentence `PhotoSlot` prints, and deliberately no date, because `check:dated-surfaces` rules `/schedule` the only page that names one (D218).
**The strip came off the page 2026-12-15 (round 20 item 12)**: the critic read the 3.73:1 letterbox as a strip crop
of a casual snapshot — "decoration pretending to be documentation", and cold white against the warm archival language
the hero and the horizon carry — and the remedy it named is deletion, which the operator's goal took. The mechanism
above is the record of how the file was cut and stays true of the file; what changed is that nothing paints it. The
trigger that brings a venue plate back is the MS32 spec on the source (>=1600px long edge, 3:2, natural light, no
filter), and MS32 stays blocked on the operator's photograph — record 0027's row is still parked, and the file in this
directory is what a returning call site would find already here.
PS-4 was filled for every row `/schedule` printed on 2026-11-13 — **five rows, seven files**, because two posters cover
them — and is filled for none of them now: D-D made the rows typographic, and R7's sweep deleted the files with the
plate (**D359**). A row with no art renders **no box at all** - the
wrapper is conditional, so the un-photographed row keeps the geometry it had, and a designed absence is the
absence of a box rather than an empty one (DESIGN.md "States"). The `STATUS:CANCELLED` row is the standing example:
it has no `SLOT_ART` entry and `upcomingEvents()` drops it, so it paints no box anywhere — and since D359 retires the
slug-as-filename key, that row's *slug* names no file on disk either, which is the same designed absence reached by a
different route.

**The event art (PS-4) — retired, and the record kept.** Up to 2026-11-15 the two files below were **the club's own
images**, mirrored from the organizer's own media rather than linked, so the site never 404s on a visitor over a file
it does not serve (ruling 10(a), **D190**). R7's sweep of 2026-11-16 (**D359**) deleted the mirrors: nothing painted
them (D-D took the plate out of the row on 2026-11-15, and no file in `src/` imported `EventArt.astro`), so the build
stayed green and the letter calls the deletion free — "if the build stays green after the deletion, nothing referenced
them and the deletion was free", which is also why no check was added to make it feel guarded. **The upstream URLs and
the hashes stay, because they are the record and not the files:** D92's rule is that a picture's provenance is quoted
from where it came from, and the next session to mirror this media — named `social-1f54c2.png` and `study-0e26aa.png`
under the rule, not `event-<slug>.png` — re-verifies against the same two hashes. The File column names what the file
was **called** up to 2026-11-15; the name is retired with the file, the identity is not.

| Was called | Upstream (unchanged; the hash is the path segment) | Measured on those bytes |
|---|---|---|
| `event-2026-11-07-club-social.png` | `https://mobilizon.labradorius.com/media/1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c.png?name=bimonthly_social.png` (the same media the 2026-11-21 row serves; fetched 2026-11-04, refetched and `cmp`-verified 2026-11-06) | **954x460**, 127,098 bytes, `sha256 1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c` |
| `event-2026-11-21-club-social.png` | `https://mobilizon.labradorius.com/media/1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c.png?name=bimonthly_social.png` (fetched 2026-11-04, refetched 2026-11-06) | **954x460**, 127,098 bytes, `sha256 1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c` |
| `event-2026-11-11-parallel-learning.png` | `https://mobilizon.labradorius.com/media/0e26aa48943e22b6b77facd39b069b15caeef101a260c3d884d58f039cf7e3ec.png?name=parallel_studies.png` (fetched and re-fetched 2026-11-06) | **1321x755**, 93,921 bytes, `sha256 0e26aa48943e22b6b77facd39b069b15caeef101a260c3d884d58f039cf7e3ec` |
| `event-2026-11-25-common-denominator-study-session.png` | `https://mobilizon.labradorius.com/media/0e26aa48943e22b6b77facd39b069b15caeef101a260c3d884d58f039cf7e3ec.png?name=parallel_studies.png` | **1321x755**, 93,921 bytes, sha256 as above — `cmp`-identical to the 2026-11-11 file |
| `event-2026-12-05-matheapolis-bimonthly-social.png` | `https://mobilizon.labradorius.com/media/1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c.png?name=bimonthly_social.png` | **954x460**, 127,098 bytes, sha256 as above — `cmp`-identical to the 2026-11-07 file |
| `event-2026-12-09-common-denominator-study-session.png` | `https://mobilizon.labradorius.com/media/0e26aa48943e22b6b77facd39b069b15caeef101a260c3d884d58f039cf7e3ec.png?name=parallel_studies.png` | **1321x755**, 93,921 bytes — `cmp`-identical to the 2026-11-11 file |
| `event-2026-12-19-matheapolis-bimonthly-social.png` | `https://mobilizon.labradorius.com/media/1f54c290ca5eaeb84354d3351f6a00f4e0e079fbe5cd1bb93c51a4423e52c70c.png?name=bimonthly_social.png` | **954x460**, 127,098 bytes — `cmp`-identical to the 2026-11-07 file |

All four MS04 mirrors were fetched on 2026-11-13 and `cmp`-verified against the file they were named for
(`curl -sL <media url> > .design/tmp-art-verify/social.png; cmp -s .design/tmp-art-verify/social.png
src/assets/photos/event-2026-12-05-matheapolis-bimonthly-social.png`) — identity checked by hashing the fetch, never
by the filename. **That command runs against a file that no longer exists**: it is what a future mirror re-runs, not
what is on disk now (D359).

- **Provenance is content-addressed, not remembered:** in both cases `sha256sum` of the mirrored file **is** the path
  segment Mobilizon serves it under, and re-fetching the URL in `data/events.json`'s `image` field gives bytes
  `cmp` reports identical (`cmp /tmp/pl-recheck.png src/assets/photos/event-2026-11-11-parallel-learning.png`,
  2026-11-06). A filename can be re-pointed at other bytes; a hash cannot — and under R7's rule the hash is now
  *inside* the name (`<role>-<mediaUid>`, the leading 6 hex), so a name cannot be re-pointed without its record saying
  so. Re-verify a mirrored asset with `sha256sum src/assets/photos/<role>-<mediaUid>.<ext>` and expect the full id in
  `data/events.json`; there is **no event asset on disk today** (D359), so that command is what a future one runs.
- **The posters repeat, and the file identity is the hash.** Four rows serve the social's media (`1f54c290…`) and
  three serve the study session's (`0e26aa4894…`), so seven PNGs here come from two upstream files. `cmp` reports each
  group identical; the build hashes each group to **one asset URL**, so a visitor downloads two images however many
  rows print (`event-2026-11-07-club-social.Bx3seRvs_Z1djt4s.webp` three times and
  `event-2026-11-11-parallel-learning.M0sOoDoF_GhAIn.webp` twice in `dist/client/schedule/index.html`).
  The repo pays the duplicate twice over in name only: `git hash-object` returns a single blob
  (`0135e3ba5fa422cad3d7011ede56d025a6bf8b1a` for the four socials, `3c6983792be276c2e00b3c100bcb8f1cc1d2e124` for the
  three study sessions), so the tracked bytes are stored once. @measured 2026-11-13 by `git hash-object`.
  **Naming used to follow the row, not the bytes**: the slug was the filename key (`event-<slug>.png`, D190), so one
  poster mirrored under five rows carried five names naming five dates, and a decorative plate whose *name* asserts a
  date the row beside it contradicts is a false claim in the artifact — which is what made the plate unshippable, and
  what R7's rule of 2026-11-16 (**D359**) removes by naming the asset after the bytes instead (`social-1f54c2`, `study-0e26aa`).
  The row/date story that key used to carry (the organizer re-issuing the 2026-11-07 social under a fresh UID, D225;
  the dead row keeping the `-cancelled` suffix, D299; the key moving with the live row rather than the dead one) now
  belongs to the **row** alone, because no file takes a date from it. Whether one poster should be *shown* on several
  rows is still the operator's call; the manifest marks such an asset `standing: true` (an illustration of a format,
  not a photograph of the meeting beside it), which is what R8's criterion then decides about.
- **Which rows have art (re-read live 2026-11-13, `https://mobilizon.labradorius.com/@minneapolis_math_book_group/feed/ics`):**
the feed is **6,912 octets, 5 VEVENTs**, and every one carries an `ATTACH` - only two media hashes appear in it.
The 2026-11-11 snapshot's lesson still holds: the 2026-11-11 row gained `parallel_studies.png` the 2026-11-04
snapshot did not have (`picture: null` then), so art is a property of the row that can arrive after the row does.
That is why the `SLOT_ART` map lives in `src/lib/event-art.ts` (it left `Schedule.astro` when the schedule grew a
second surface - two files holding the same table is two calendars), and why adding art is an entry, not a template
edit. **That map is empty as of 2026-11-16**, and an entry now names the file it fills by role + media identity rather
than inheriting a name from the row. **Corrected 2026-11-23 (MS42):** the line used to say the live reuse count that
decides whether such an asset is `standing` "is printed by the harvest rather than remembered here". The count was
printed to **stdout** and never stored — `grep -c 'reuseCount\|standing' data/events.json` → **0** @measured
2026-11-23 — and the command that printed it, `npm run events:harvest`, is deleted, so nothing here computes it any
more (@measured 2026-11-16 by that run: media `1f54c2` serves 5 rows, media `0e26aa` serves 3; the same two uids
still serve all 8 rows' `image` URLs @measured 2026-11-23 by `node -e` over `data/events.json`). `standing: true` was
a label a human chose, and if the site ever wants it as data it is a field request to `social-event-publisher`.
- **A `?name=` in a media URL is a label, not identity.** The same `1f54c290…` media was served as
  `?name=bimonthly_social.png` on two dates; a URL-only diff would call that a new image. Compare hashes, and note
  that `curl`'s cache here keys on the URL, so a changed `?name=` silently re-downloads identical bytes.
- **Rights line - PROPOSED, not ratified:** "the club's own event art, used with the organizer's permission."
  The ruling chose the mirror; the terms are the operator's to state, so this line is marked as a proposal in the
  file that ships it. Do not let it read as settled until the operator says the words.
- **Each `alt` stated only the file's role** ("The club's own event image for this social" / "...for this study
  session") up to 2026-11-14, because nobody here read the frames - the session's model takes no images - and D170
  forbids an alt inferred from a picture nobody saw. Those strings are retired with the files and the empty map
  (D324 superseded them by declaring the plate decorative, and D359 deleted what it painted); the rule that survives
  is the rule, not the strings: an `alt` quotes the picture's own page or says nothing, and `scripts/check-alt.mjs`
  fails an empty `alt` whose wrapper does not declare itself decorative.
- **And the source has no caption to quote, which is why the ask goes to a person.** Mobilizon's `picture` objects
  are `{name, url, uuid}` - filenames, not sentences - and the event page (a **4,755-byte** SSR shell, fetched
  2026-11-04; re-fetched 2026-11-06 at ~4.7kB with no server-rendered `h1` or `alt` anywhere) has no caption to
  quote. D170 says quote the picture's page; there is nothing there, so this stays an open ask
  (`.notes/to-mobilizon/answer-2026-11-04-late.md`, §5).

Round 13 measured the only card the schedule section rendered **then** - its no-source notice, not a future event
card, a state the page no longer has (D223) - and photographed it with and without a thumb: the card is **512x280.8** at 1240 with a **480px** content box,
and **358x353.2** at 390 with **326px**, so the 323px thumb fits at phone width with **3px** to spare; planting it
costs **+122px** of card and page at both widths and leaves `check:render` green. `@measured 2026-11-03 by
round13` (`design/grill/round13/report.json`; the before/after pictures are in `design/grill/round-13-hero.html`, D160).

Rules that come with a shot (all ruled, see `design/records/0013`):
- **No stock people.** Only photographs of this club, its venue, and its materials.
- A photograph of a meeting is stripped of EXIF before it is committed: `scripts/prepare-photos.mjs` throws on any
  file that still carries a metadata block. `npm run plates` never touches this (archive scans carry no personal
  metadata); `npm run photos` is the path that can.
- A slot's aspect ratio is declared in CSS. Tailwind's preflight (`img { height: auto }`) makes an HTML
  `height` attribute inert, and an undeclared ratio reflows the document on decode — measured here as a
  112px jump.
- Every photo gets an `alt` in the club's own words. Never assert something the frame does not support.

## The one drawing this site owns is not a file in this directory

The only image on the site that is not a scan or a mirror is the line figure under the thread list on `/chat`
(the read §6.6, **D323**, **S042**): nine hairline paths, inline, in `src/components/ThreadFigure.astro`, keyed
`data-line-art="undoable-steps"`. It has no bytes here because it has no file — the drawing is emitted by the
component, which is why `npm run check:line-art` measures the figure's bytes **in the built page** rather than a
committed asset: **622 bytes, 9 strokes**, against a ruled cap of 1200 bytes and a 12-word label
@measured 2026-11-14 by `node scripts/check-line-art.mjs`.

Two rules decide where it lives rather than what it looks like. D92 says a picture needs provenance that can be
quoted, and an original drawing has no upstream page to quote — so its provenance is its `<figcaption>` ("drawn
for this site in the plates' line language ... Not a scan of a book") and this paragraph, and it is deliberately
undated: `check:dated-surfaces` rules `/schedule` the only page that prints a date (D218), and a date under a
figure on `/chat` reads to a visitor as a meeting date (D325). And `design/ratify-check.mjs` fails an import from
outside this directory, so a drawing that is not a photograph must not pretend to be one.
