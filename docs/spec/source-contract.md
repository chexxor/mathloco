# Source contract — what each source promises, and what the site may say about it

**Gate G2** (`.notes/PLAN.md` §Gates). This file is the reason stage S2 ("the calendar is true") is entered:
no adapter, fetcher, scheduler job or page reads a source in a way this contract does not name (since **MS42** the
fetching itself happens in another repository, and this one still owns what a page may say). Writing the
contract first is the point — the failure mode this plan exists to prevent is code that re-derives a fact
every session has already measured.

Every claim below is either a command run in this repo or a citation to a decision id. Where a source is not
yet wired, the contract says so in the same breath as the rule that will govern it.

> **Who writes the snapshot is changing, and that half moved out of this file.** As of 2026-11-23 the writer of
> `data/events.json` is a handoff commit from `chexxor/social-event-publisher`, not a harvester run inside this
> repository. **`docs/spec/event-data-handoff.md`** owns the path, the branch and the shape rules, and
> **ADR-0010** owns the why. This file keeps owning what a *page may say* about a source — the disagreement rule,
> the time semantics, the silence rule — which does not move when the writer does. Where a sentence below still
> names a harvester as the writer, it is describing the fetch era and is corrected as the fetchers are removed.

Three questions a source must answer before any surface may read it:

1. **Which fields do we read** — and which do we deliberately not read?
2. **What is the time semantics** — is a value an instant, or a wall clock somebody typed?
3. **What happens when the source disagrees with another source, or with itself?**

---

## 1. The disagreement rule (one rule, every surface)

Since **MS42** (2026-11-23, **ADR-0010**) the site carries **one** calendar: `data/events.json`, which arrives as
a handoff commit from `social-event-publisher` (`docs/spec/event-data-handoff.md`). It used to carry two: the
Mobilizon group feed, harvested into `data/events.json`, and Meetup's public event pages, read into
`data/meetup-events.json` — that second file and the fetcher that wrote it are deleted, and the per-date link it
supplied is the written change request in the handoff doc. The counting figures below are dated reads from the
fetch era, kept because the disagreement rule was derived from them. Measured on 2026-11-09: the Mobilizon
snapshot held **4 rows** (3 open, 1 cancelled), the Meetup page listed **26 events, 16 still open**. Counting is
not comparing; the rule that decides what a page prints is this:

- **Mobilizon is the record.** Date, hour, venue, status — what a visitor is *told* comes from the record
  (D70: the URL and the row shape are the durable part, the writer is separable; D73: the public site never
  fetches Mobilizon at request time, so Mobilizon being down costs editing, not serving).
- **Meetup was the sign-up, and today it is only the group link.** It used to decide whether an *RSVP action
    existed* for a date and supply the per-event link a row points at (D259: a schedule row links to the event,
    not to the group). The file that carried those pages is deleted (MS42), so every date now paints the standing
    group link, and the per-event link is a **request**, not a workaround — see §"The change request: a
    per-platform link set" in `docs/spec/event-data-handoff.md`.
- **A date only on Meetup is printed as booked, not as confirmed.** It gets the Meetup title (with any
  frequency word stripped — D92: the site publishes series names and real dates, never a frequency), no
  venue, and a line saying where it came from. Meetup's ACTIVE rows carry `venueName: null` in every row of
  the snapshot read on 2026-11-09, so a venue taken from Meetup would be a blank pretending to be a fact.
- **A date cancelled on the record is never printed on a page**, but `/events.ics` still publishes it with its
  UID and a raised SEQUENCE so a subscriber's client retires its copy (D223, D104). Deleting a row is the
  wrong fix twice over: the page would silently forget a plan, and the subscriber would keep one.
- **Headcounts are never printed, anywhere.** `going.totalCount` is a count of people, read at an instant,
  on a platform the club does not control (D258). It used to be kept in the Meetup snapshot for the fetcher's own
  console and dropped before any surface saw it: `meetupView()` in `src/lib/rsvp.mjs` is a whitelist projection
  that omits `going` (D265, D272), and `scripts/check-rsvp-page.mjs` reads the built bytes and fails if a count
  appears in text or in an attribute. Two ends, one rule — a projection nobody can bypass and a page check that
  does not trust the projection. The snapshot is deleted (MS42); **the rule and both ends of it stay**, because a
  future per-platform link set (`MH-FR` request, this repo's ask) will arrive with the same temptation.
- **What a source is silent about stays silent.** The fetcher that used to write the snapshot never deleted a row
  and never invented copy (its header, **D236**, in the deleted `scripts/events-harvest.mjs`); a page prints
  "time not set" rather than an hour nobody confirmed (D169, D172). That rule is **D236**'s, not the script's: it travels with the data whoever writes it,
  and the publisher states the same two refusals on its side (`MH-FR-012`, and **D236**'s own words in
  `docs/spec/event-data-handoff.md`).

## 2. Time semantics

| source | what the wire gives | what the snapshot stores | what a page may print |
|---|---|---|---|
| Mobilizon group feed | Mobilizon 5.2.4 emitted `DTSTART` with a bare `Z` and no `TZID`/`VTIMEZONE` (measured 2026-11-06; the reader that recorded it is deleted, the shape claim carries an expiry — **D222**) | the **wall clock the read saw**, plus `source.rawStart`/`rawEnd`, and `timeConfirmed: false` | "time not set" until a human confirms the hour |
| Mobilizon, confirmed rows | the same, after a human rules the hour | `timeConfirmed: true` | the hour, with the venue line quoted from `venue.raw` |
| Meetup event page | an ISO instant with an offset in the group's zone (`-05:00` / `-06:00` in the 2026-11-09 read) | `date` and `time` as the wall clock in that zone | the hour of a date that the record also lists, or the Meetup date alone |
| `/events.ics` (the site's own output) | instants carrying `TZID=America/Chicago` + a `VTIMEZONE` (D72) | derived from the snapshot; `DTSTAMP` derives from the committed `source.fetchedAt`, not the build clock | n/a — this is the site speaking, not a source |

**`today` is always computed in the club's zone.** `todayInZone('America/Chicago')` uses the runtime's tz
database, never the build host's clock (D188): the same commit built on a UTC runner and a UTC-6 laptop must
not disagree about whether tonight's event is still upcoming.

**The match key is date + wall-clock `HH:MM`.** When the record's hour is unconfirmed, a Meetup event matches
that date only if exactly one Meetup event is on it — matching a date to an arbitrary event would attach a
sign-up link to the wrong meeting.

## 3. Identity, edits, and what an edit does to a row

- **Mobilizon `UID`** is the row key. Measured (D225): editing a date in Mobilizon **mints a new UID** rather
  than bumping a SEQUENCE. So a vanished UID is carried and reported, never deleted, and a human decides whether
  the old date should be published as `STATUS:CANCELLED` (**D72**, and `MH-FR-012` on the publisher's side). A
  past-dated `CONFIRMED` row the publisher carries is **legal** here (**D471**). `check:ics` asserts a 21-day
  runway (D188) and, since **D471**, a 21-day ceiling on the age of the file's single stamp — the detectors ask
  "is a row near" and "has anyone refreshed this", not "is that row still true" (D223).
- **`SEQUENCE`** increments when a mechanical field on an existing UID changes (`summary`, `start`, `end`,
  `venueRaw`, `geo`, `blurb`, `url`, `image`, `status` — the `MECHANICAL` list in the deleted fetcher, now the
  publisher's rule), because UID+SEQUENCE is how a subscriber learns its copy is stale (RFC 5545 §3.8.7 region).
- **Meetup `id`/`token`** is the event key, carried in the URL. Both forms answer 200 (measured 2026-11-09:
  numeric `316305147` and alphanumeric `tqswbvykcdbwb`). The shape is machine-validated by
  `MEETUP_URL_SHAPE` in `src/lib/rsvp.mjs` — the only place the pattern is written, so the reader and the
  gate cannot drift (the D238 split: a limit implemented twice is a limit that drifts).
- **Ids in this repo are never renumbered** (`S###`, `MS##`, `Q###`, `D###`, `S` rulings, milestone rows). A
  superseded decision gets a new id; the old one stays, because ~600 tracked citations resolve through it.

## 4. Per source: read, not read, and who may correct

| source | fields read | fields deliberately not read | who may correct a row | how the correction is proven |
|---|---|---|---|---|
| **Mobilizon group feed** `https://mobilizon.labradorius.com/@minneapolis_math_book_group/feed/ics` (read anonymously; D236 measured that no credential is needed for the read) | `UID`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION`, `STATUS`, `DTSTAMP` | nothing in the feed is published beyond the snapshot's fields; the DESCRIPTION is quoted only where the site prints a quotation | the organizer edits Mobilizon; `social-event-publisher` reads it and writes a handoff commit, which is reviewed as a commit (`docs/spec/event-data-handoff.md`) | the handoff commit **is** the diff: `git show -- data/events.json`; `check:ics` then audits what arrived |
| **Meetup group event pages** `https://www.meetup.com/minneapolis-mathematics-book-club/events/` — **not read by this repo since MS42**; the fetcher and its snapshot are deleted | nothing today. It used to give `id`, `url`, `title`, `dateTime`, `endTime`, `status`, venue name when present; `going.totalCount` was stored but **never rendered** | **`rsvps` member names** — a roster is not a statistic (`.notes/consent-and-data-policy.md` rule 4: attendance is never published; being named anywhere on the site is a separate, affirmative opt-in). A headcount stays refused whatever arrives | the publisher, in its own repository, if it decides to read Meetup at all — never a fetcher here | `npm run check:rsvp` rules the **shape** of every configured link, that each platform the resolver knows is declared, and the resolver's match rule; the snapshot-freshness window it used to enforce is deleted with the file (**D272**: one freshness rule, in `check:ics`) |
| **Discord API** (`https://discord.com/api/v10`, identifiable UA per Discord's bot policy) | channel list and recent messages for the summary island | anything requiring a member identity; the site reads public channel content only | the club's moderators, in Discord — not this repo | the summary is recomputed and cached 24h per isolate and 24h in KV (`src/lib/discord.ts`); `npm run check:cache` exercises both paths |
| **the n8n scheduler** (a **write** path, hosted on the YunoHost box) — **no longer this repo's code**: the subtree left on 2026-12-03 (**ADR-0011** step (3), **S158**, **D552**) and is maintained in the host-local sibling workspace `~/Git/mathloco-event-creation` | n/a — this repo reads nothing from it, and since the relocation it holds none of its code either | n/a | the operator grants the write (MS10's gate was never run and is **superseded by ADR-0011**) | nothing in this repo can run it; the workspace's own `check.mjs` is the instrument, and its offline payload fixtures still answer G5/MS09 there |
| **ntfy** (alert channel, self-hosted) | n/a — it carries alerts, never event data | n/a | the alert author, in the scheduler workspace's n8n workflow | `probe-ntfy.mjs` — kept in the scheduler workspace, not here — re-asks `GET /v1/version` on every `check.mjs` run there so the deny-all fact cannot rot |
| **The Anthropic API** (a transformation, not a source) | the club's own chat digest | no club fact is asserted from it | n/a | the model's output is presented as a summary of messages the page can point at, never as a fact about the club |

**Sources that do not exist**, measured, so nobody re-derives them: Meetup has no readable feed for this
group — `/events/ics/`, `/events/calendar/ics/` and `/events/atom/` all answer 404, and `robots.txt`
disallows the atom/rss/xml paths, `/api/`, `/mu_api/` and `/gql*` (D258, D264). The group's `/events/` page is
not disallowed and answers 200 without a Cloudflare challenge.

### 4b. Candidate sources the operator has named — not wired, and nothing reads them yet

The operator keeps a list of **free online math events** to aggregate (opened 2026-11-15: "Add this to a list
of free online math events to aggregate: https://momath.org/volumes/"). The list itself — one row per
publisher, each with its measured wire shape and its terms — lives beside the plan in
`.notes/roadmap-events.md` §"the operator's list: free online math events to aggregate", which is host-local,
so **this table is the part that travels**: a fresh clone learns that the candidate exists, what it would
promise, and that no code may read it before this contract names it.

| candidate | fields it would give | fields deliberately not read | who may correct it | how a correction is proven |
|---|---|---|---|---|
| **MoMath `Volumes`, the MoMath book club** — `momath.org/volumes/` (the museum's fuller list is `momath.org/calendar/`, header `Events (Eastern Time Zone)`) | nothing today. If it is ever wired: the series name, the date and wall clock **as declared in Eastern**, the `( online )` marker, and the publisher's own link | no club fact is asserted from it; no registrant data (its register form collects a name and a street address — a roster is not a statistic, and this row would inherit the consent rule in rule 4); no paraphrase of its blurb | MoMath's own staff, on MoMath | a dated stamp on the configured URL, re-measured, in the same 60-day window `check:rsvp` already applies to a configured platform link |

#### The question the list has to answer, measured

The ask is a *list to aggregate*, so one row per publisher is only useful against four questions: does it
name **upcoming** events, does it say **free**, does it say **online**, and is it **machine-readable** — plus
whether its own terms allow the read. Every number below was fetched by `node design/publisher-candidates.mjs`
on **2026-12-07** (Linux native, Node 24.22.1 `fetch`, UA `Mozilla/5.0 (X11; Linux; Firefox 149)`, redirects
followed, 15 s per request); the machine record is `design/publisher-candidates.json`, and re-running that
one command is the correction proof this table asks for. DNS is asked of **two** public resolvers
(`dns.google` and `cloudflare-dns`, both DoH, `Status 3` = NXDOMAIN) because "this host does not exist" is a
stronger claim than "this rig could not reach it" and one instrument cannot make it. A rejection names the
measurement that rejected it. **Byte counts are the artifact's, not constants**: the same command run twice on
2026-12-07 read Eventbrite's page at 659,458 B and then 684,710 B @measured 2026-12-07, so the number here is
the number in `design/publisher-candidates.json` at `generatedAt` **2026-12-07T21:37:12Z** — re-running the
probe reproduces the *verdict*, and a byte count that moves a few hundred bytes is not a change in the publisher.

**What this instrument cannot tell you.** A `free` verdict is a *sentence*, not a word count: the probe prints
the line each `free` match came from so a human can see whom it is free to. A price is the raw regex
`\$\d+`, and a regex has no idea what a number is for — MoMath's calendar page carries `$25` inside
`a cash award of $25,000 for the single best activity`, the Rosenthal Prize, which is not an admission fee
@measured 2026-12-07. So a `$` in a row is a reason to read the page, never a rejection by itself.

**Fifteen rows: 2 AGGREGATE, 2 ASK, 11 REJECT** @measured 2026-12-07 by `node scripts/check-publisher-tally.mjs`,
which counts this table's verdict column and then compares it against the tally quoted in `PLAN.md`,
`MILESTONES.md` and the session reports — the first run of that gate found the prose saying **1 ASK and 12
REJECT** while this table held **2 ASK and 11 REJECT**, because the Joint Mathematics Meetings row reads
`ASK — bot-gated` and the copy remembered it as a rejection (**S207**, **D602**).

**Four verdicts changed when the list was re-measured**, which is the reason this section carries a date
rather than a memory:

1. **The six hosts the 2026-11-15 pass recorded as "unreachable from this seat" are not registered domains.**
   Both resolvers answer NXDOMAIN for `submap.cc`, `mathseminars.net`, `jointmathematics.com`,
   `mathgoverschool.org`, `mtcmath.org` and `mathematicalseminars.com` — 6 hosts, 2 resolvers, 12 lookups,
   every one `Status 3` @measured 2026-12-07. The sentence "a host that failed DNS is `unreachable from this
   seat`, not `no feed`" described the rig's resolver and was wrong about the publishers: these are
   non-existent names, and the row is now a rejection. The near neighbours were measured too, and none of
   them is a publisher: `submap.net` 200/200,980 is a subdomain-discovery product, `submap.com` 404/85 is an
   empty Vercel deployment, `mathseminars.com` 503/489 answers `The page is temporarily unavailable`, and
   `mathseminars.org` resolves but fails its TLS handshake (`ERR_TLS_CERT_ALTNAME_INVALID`).
2. **MoMath's `free` is a per-row read, not a page-level yes.** The calendar prints **12** `Free!` markers,
   **2** of them as `Free with general admission!`, and its own copy says events `are available for free to
   members, and for a small fee to non-members`; the marker counts are **35** `( online )` and **35**
   `( in person )`, not the 35/37 the first pass recorded @measured 2026-12-07.
3. **NYAS has one free-for-everyone row, not none.** **25** `Free for Members` beside **1** `Free for Everyone`
   — `Lyceum Society: World War II and the Transformation of America`, Dec 07, 2026, `Virtual Event` — and the
   calendar page prints **no price at all** @measured 2026-12-07.
4. **A Minneapolis publisher exists, and it fails on the wire, not on the intent** (see the UMN row).

| publisher | upcoming | free | online | machine-readable | its own terms | verdict |
|---|---|---|---|---|---|---|
| **MoMath `calendar`** — `momath.org/calendar/` (also served at `/upcoming-events/`, `/events/`) | header `Events (Eastern Time Zone)`; **1** row with a full year in it, the rest printed as `Mon, Dec 7` / `Tue, Dec 8` | **12** `Free!` markers, **2** qualified `Free with general admission!`, and the sentence `available for free to members, and for a small fee to non-members` | **35** `( online )` markers against **35** `( in person )` | **no**: `/calendar/ics/` 404/43,142 of HTML (a soft 404, not a feed), `/events/ics/` the same, `/calendar/?ical=1` 200/98,872 of HTML with 0 `BEGIN:VCALENDAR`, `/calendar/feed/` 200/735 RSS with 0 rows, `/feed/` 200/54,620 the site's posts RSS, 10 items | `robots.txt` 200, **1** disallow (`/wp-admin/`); the AI-train bots are `Disallow: /` — we do not train | **AGGREGATE — and it subsumes the `Volumes` row**: `Volumes` is one of its rows, so one source answers the ask twice as wide |
| **MoMath `Volumes`** — `momath.org/volumes/` | 200/49,420; the next session printed as `Monday, January 18`, no year on the page | `free event registration`, `free registration to the April Volumes` | **2** `( online )` markers | **no**: `/volumes/feed/` 200/716 `application/rss+xml` is `Comments on: Volumes`; `/volumes/ics/` 404/43,142 | same `robots.txt`, allowed | **AGGREGATE (the operator named it)**, but as a row inside the calendar above rather than as its own source |
| **NYAS events calendar** — `nyas.org/events-calendar/` (from `nyas.org/events/`, a 301) | **22** dated rows (`Dec 07, 2026`, `Jan 19, 2027`, …) | **27** `free` mentions: **25** are `Free for Members`, **1** is `Free for Everyone`; no `$` price printed anywhere on the page | **26** online/virtual/hybrid mentions; the page's own filters are `All / Hybrid / Virtual / In-Person` | **no**: `/events/feed/` 200/707 (comments RSS, 0 rows), `/sitemap.rss` 200/19,417 with 50 items (posts, not events), `/events/?feed=ics` 404/134 JSON | `robots.txt` 200, **1** disallow (`/wp-admin/`) | **REJECT as a calendar — free is member-gated.** It could join as one row, the `Free for Everyone` event, and that is the whole of it |
| **Julia Computing events** — `juliacomputing.com/events/` | **31** dated rows (`Dec 9, 2026, 12:00 PM • …`) | **0** — the word `free` does not appear, and no price appears @measured 2026-12-07 | **40** webinar/online mentions | **no**: `/events/feed/`, `/events/rss/`, `/feed/`, `/events.ics` all 404; every event detail link from the listing also 404s (`/events/cutile.jl-1.0---high-performance-tensor-core-kernels-in-julia` → 404/296,076, the Framer `404 - Page Not Found` page) | `robots.txt` 200, **0** disallows — all allowed | **ASK — dated and online, price not in the wire at all.** Registration is hosted on `juliahub.com`, whose `/events` serves the identical 637,355-byte artifact, so the price is a human read of a form this contract has no route to |
| **Eventbrite — city/math search** — `eventbrite.com/d/united-states--minneapolis/math--events/` | rows printed as `Sun, Dec 13, 6:00 PM` (no year, so the dated-row counter reads 0) | the page offers a `Price Free` filter; only 2 `free` words in the served HTML | **9** online mentions; the page offers `Search for online events` | **no**: `/d/…/ics/` answers 200/640,834 of HTML, not a feed; `/rss/` 404/78,933 | **its `robots.txt` (200, 51 disallows) forbids exactly the paths we would read**: `/rss/`, `/events/rss/`, `/events/atom/`, `*&calendar*` | **REJECT on terms** — the publisher forbids the read; D69 already ruled Meetup's feeds off for the same reason |
| **AMS `meetings`** — `ams.org/meetings/` | — | — | — | **no**: `/meetings/rss.xml` 403/28,597 and `/rss.xml` 403/28,557, both of HTML | `robots.txt` 200, **0** disallows — the gate is not the terms, it is the server | **REJECT — the read is blocked** (403 to a browser UA on every route tried), so nothing here is measurable |
| **Joint Mathematics Meetings** — `jointmathematicsmeetings.org` | — | — | — | **no**: 403/5,211 on the page, 403/28,595 on `/jmm-api/meetings`, 404/1,310 on `/meetings/ics` | `robots.txt` 200, **0** disallows | **ASK — bot-gated.** The read is not measured, so it cannot be claimed |
| **Meetup group pages** — `meetup.com/twin-cities-math-users-group/events/` | 200/59,739 whose text says `Group not found … the group you're looking for doesn't exist` (a soft 404) | 0 | 1 mention, in Meetup's nav chrome | **no**: `/events/all/upcoming-ics/`, `/events/ics/`, `/events/rss/` all 404/49,889 | 115 disallows including `*/events/rss/*` (**D69** already ruled Meetup automation off) | **REJECT** — a soft-404 answer and terms already ruled off |
| **Mathcamp** — `mathcamp.org/2026/` | 200/13,850; the summer is stated as past (`June 28 to August 2`) | 0 | 0 | no (`/feed/` and `/events/ics/` 404/9,358) | `robots.txt` 404 | **REJECT — nothing upcoming, in-person only** |
| **JuliaCon** — `juliacon.org/2026/` | `August 10-15, 2026` (past); the page's own line is `The recorded streams for the conference are on YouTube!` | its only `free` is a `KombiTicket for free public transport` | recordings, not events | no | allowed | **REJECT — past, and its free is transport, not entry** |
| **`mtm.org/events/`** | 200/31,797 | 0 | 6 (`Online-Lerngruppe`, `MS Teams`) | no (`/events/ics/` and `/feed/` 404/46 JSON) | 7 disallows | **REJECT — not mathematics**: a German driving-school/academy site (MTM-Akademie). A name collision a search would have produced |
| `asl.org/events` · `symboliclogic.org/events/` · `greshams.com/lectures/` | 403/5,315 · 404/1,271 · **404 with 117,912 bytes** (a soft 404: the site exists, the lectures page does not) | — | — | `asl.org` 403 on both feed paths; `greshams.com/feed/` 200/53,807 is a posts RSS with 10 items, not events | `asl.org` 1,472 disallows (its event paths are among them); `greshams.com` 6, none of them event paths | **REJECT — no events page, and no event feed either** |
| `submap.cc`, `mathseminars.net`, `jointmathematics.com`, `mathgoverschool.org`, `mtcmath.org`, `mathematicalseminars.com` | — | — | — | **no A record**: two public resolvers both answer NXDOMAIN for all six | no `robots.txt` to read, because there is no host | **REJECT — the domain does not exist.** The 2026-11-15 row called these "unreachable from this seat"; that was the rig, not the publishers, and the near neighbours are measured above |
| **UMN School of Mathematics** — `cse.umn.edu/math/upcoming-events-0`, `cse.umn.edu/ima/upcoming-events`, `cse.umn.edu/math/public-lectures` | **12** dated rows on the IMA page (`Tuesday, Dec. 8, 2026, 1:25 p.m.`), **2** on the school page | the lectures page: `Public lectures are free and open to the public` (**2** `free` mentions); the seminar pages print no price | **11** Zoom/virtual mentions on the IMA rows, which read `Lind Hall 325 or Zoom` | **no**: `/math/upcoming-events-0/rss` 404/89,026, `/rss` 404/108,669, `/feed` 200/121,343 of HTML with 0 rows, and the IMA data-science seminar page **and every feed path under it** answer **429** (rate limited), as does `/rss` on the lectures page | `robots.txt` 200 with 25 disallows, including `/*?*` — every query string, so a feed with parameters is forbidden by construction | **REJECT on machine-readability, and it is the only candidate that is local, free and online.** It is also the only one whose wall clock is Central — the zone `todayInZone('America/Chicago')` already uses (D188) — so the timezone rule that makes MoMath awkward does not apply here |
| **MCTM** — `mctm.org/events/` (Minnesota Council of Teachers of Mathematics) | **34** dated rows | prices on the page: **$195** and **$240**; 2 `free` mentions, both sponsor/registration carve-outs | 9 webinar mentions | **yes**: `/events/rss` 200/1,337,330 `text/xml` with **14** items carrying `<title>` and `<pubDate>` (`2022 Math Standards Webinar Series 2026-2027 (December 16, 2026)` — `Wed, 16 Dec 2026 13:00:00 GMT`) | `robots.txt` 200, 19 disallows, none of them the event paths | **REJECT on price and audience** — the only Minnesota feed that exists, and it is a paid K-12 teacher PD conference calendar |

**If the club could only add two, add these two**: MoMath's `calendar` page (not `Volumes` alone —
**12** `Free!` markers beside **35** `( online )` rows on one allowed page, and the operator's `Volumes`
row sits inside it) and **Julia Computing's events page**, whose **31** dated rows and **40** online mentions
make it the only other candidate that is dated and online without a membership gate — with the caveat
measured above: the word `free` and the character `$` both appear **zero** times on that page, so its
`free` column waits for a human read of the registration form. NYAS is third and loses on one measurement:
**25** of its 26 free rows are `Free for Members`, which is free to a member and not free to a visitor.

Three rules this candidate does not relieve, and each is why nothing is wired mid-round: the disagreement
rule in §1 is stated for the club's **two** calendars, and a third publisher's dates are not a club record —
they would need a surface that says so (the parked "a dimension for other groups" question, D303); its times
are **wall clock in Eastern**, while the site's clock is `todayInZone('America/Chicago')` (D188) and its clock
rule is D174's; and its event names are not in `src/lib/event-groups.mjs`'s two-type vocabulary, which the
N1 ruling on series names still owns. **It is parked in `PLAN.md` §Parked until the operator's letter names
the surface and the vocabulary** (D334).

### 4c. The two names one meeting carries — the vocabulary at N1, measured 2026-11-15

A row carries **two** names, and the contract says which surface gets which. This is the part of the
naming decision that a fresh clone has to learn, because it is not visible in the code that reads it:
`src/lib/event-groups.mjs` consults `row.series || row.seriesNote || row.summary`, and the page prints
`series` while the feed publishes `summary` (D189: the feed's line is a quotation of the organizer,
not the club's claim). Measured over `data/events.json`, `dist/client/events.ics` and the built
schedule page @measured 2026-11-15 (full dump `.design/tmp-naming-2026-11-15.txt`, reasoning in
`design/records/0028-a-series-carries-two-names-and-the-feed-prints-the-wrong-one.md`):

| surface | name it prints | rows | distinct names |
|---|---|---|---|
| `data/events.json` — `series` (the club's own word) | `MPLS Math Club Social` ×5, `Common Denominator - Study Session` ×2, `Parallel Learning for Mathematical Minds` ×1 | 8 | **3** |
| `data/events.json` — `summary` (the organizer's, verbatim) | `Matheapolis - Bimonthly Social` ×3, `Common Denominator - Study Session` ×2, `MPLS Math Club - Bimonthly Social` ×2, `Parallel Learning for Mathematical Minds` ×1 | 8 | **4** |
| `dist/client/events.ics` — `SUMMARY:` | the four organizer strings, one CANCELLED row superseded under D318's grouping note | 7 | **4** |
| `dist/client/schedule/index.html` — the row's `<h2>`, **before D339** | `MPLS Math Club Social` ×3, `Common Denominator - Study Session` ×2 | 5 | **2** |
| `dist/client/schedule/index.html` — the row's `<h2>`, **as shipped since D339** | `Social` ×3, `Study session` ×2 | 5 | **2** |

Three rules follow, and each is a rule a future session would otherwise re-derive:

1. **Never rename inside `summary`.** It is the organizer's verbatim field (D92, `check:ics`'s
   read-verbatim rule), and the publisher's next read overwrites it with whatever Mobilizon types — a
   rename there is a rename that does not survive the next handoff commit.
2. **The club's word for a meeting lives in `series`, one field per row.** That is legal today; what is
   *not* settled is the list of members of that vocabulary, and nothing in the gates asserts one:
   `meetingKind` deliberately compares **kinds, not names** (its own comment: "a byte-level gate can
   only compare kinds, not names"), and `check:naming` owns page names, not series names. So the
   divergence above is not a defect a gate can see — it was an open decision, and **D339 closed the
   page-facing half of it**: `SERIES_VOCABULARY` in `src/lib/event-groups.mjs` names the two labels the
   site paints, and `publishedName` fails the build on a name outside them.
3. **`seriesNote` is a shape the code already reads and the data never writes — 0 of 8 rows carry one**
   @measured 2026-11-15. A "bold name plus a muted clause" is therefore a new **field**, not markup,
   and the field is the one `event-groups.mjs` already falls back through.

**What stays the operator's, and why it is not decided here:** which names belong to the club — is
`Common Denominator` a series the club runs, or one meeting the club attended? — is the N1 ruling on
series names (still open, MS25/MS27). Picking names would be this seat inventing what the club calls
its own meetings, which is the same class as D309's one-name-per-page rule; the recommendation is that
the operator's letter answer **one question** — the list of series the club owns — and the code then
fills `series` and `seriesNote` from that list in one commit, with `check:ics` gaining a rule that
fails a `series` outside the named list.

**Corrected 2026-11-15 (D339).** Two halves of that paragraph are now false against the artifact and are
left only in the corrected form. (1) The page no longer prints the organizer's `series`: `asUpcomingItems`
sets `title: publishedName(row)`, so the built `<h2>` reads `Social` / `Study session` @measured 2026-11-15
by `grep -o "<h2[^>]*>[^<]*" dist/client/schedule/index.html`, and `grep -rl "MPLS Math Club" dist/client --include=*.html`
returns **nothing** — the round-4 read's acceptance line. (2) Picking the *page's* words was not this seat
inventing what the club calls its meetings: the two labels already exist in `src/pages/join.astro` ("A social:",
"A study session:"), and `Parallel Learning for Mathematical Minds` is mapped because `data/events.json`'s own
`_series` note says the older and newer spellings are one series. **What is still the operator's** is the
source side — `series` and `seriesNote` in `data/events.json` (0 of 8 rows write it), which the publisher's read
overwrites from Mobilizon, and which is why the round-3 letter's fourth question to the research agent stays
open. The `check:ics` rule that fails a `series` outside a named list is still owed, and naming one would break
the round-4 brief's "add no new gates"; the build's own `publishedName` throw is what catches a name reaching
the page today.


**Path correction 2026-11-16 (**D373**):** the page of record is now emitted at `dist/client/dates/index.html`,
so the probe a future session runs over it reads that path. `dist/client/schedule/index.html` in the two
table rows above, and in the corrected paragraph's `grep`, is the same page under the route as it was
measured through 2026-11-15 — the rows are records of those measurements, and D373 moved the route, not the page.

|---|---|---|
| `data/meetup-events.json` | **deleted 2026-11-23 (MS42)** — its ≤ 14-day window (`SNAPSHOT_FRESH_DAYS`) went with it | nothing to fail. The per-date platform page it supplied is **missing from the standard** and is a written change request, not a re-scrape (`docs/spec/event-data-handoff.md`) |
| `data/events.json` | the file's single `source.fetchedAt` may be **≤ 21 days** old (`RUNWAY_DAYS`, `scripts/check-ics.mjs`) unless `stalenessOkUntil` grants more | `check:ics`: the `runway` rule for a *near* row (D188) and the `stale-snapshot` rule for the *age of the stamp* (**D471**). One freshness rule, one gate |
| a configured platform URL | a `_verified` stamp ≤ 60 days old (`LINK_STAMP_DAYS`) whose recorded status is not 4xx/5xx | no stamp, a stamp older than 60 days, or a stamp that last answered 4xx/5xx: `check:rsvp` fails; `npm run check:rsvp:links` re-measures it |
| a headcount | never printed | n/a — there is no mechanism that prints one (`meetupView()` drops `going`; `check-rsvp-page.mjs` fails a count in the painted bytes) |

The 28-day "expired" tier this table used to carry is deleted (D272): two numbers that both stop the build
are one rule wearing two names. A stale *sign-up link* is worse than an absent one: D223's failure class is a
fact kept published after its source stopped supporting it, and a row that says "Details and sign-up" about a
page retired last month is that failure wearing a string. The cluster's dated snapshot stamp
(`data-rsvp-snapshot`, `data-rsvp-age`) is what makes a hole visible instead of silent (DESIGN.md, "States").

## 6. What this contract does not authorise

- Any new Cloudflare binding, Worker, D1 table, cron or zone rule (G4 first; the plan is permanently free,
  D32).
- Any write to a live account before the fixture harness proves the payload offline (G5).
- Any credential held or sent before `docs/threat-model.md` exists (G3, MS07).
- Publishing a headcount in any form. The Meetup snapshot that carried `going` is deleted (MS42), and the render
  path is still closed at both ends (D258 as the reasoning, D265 and D272 as the ruling) — the rule outlives the
  file, and a per-platform link set that arrives with counts meets the same two ends.
- Fetching a platform for event data from inside this repository. That is the whole of **ADR-0010**: the fetcher
  half moved to `social-event-publisher`, and a fact the standard does not carry comes back as a written request
  (`docs/spec/event-data-handoff.md`), never as a scraper or a `_`-prefixed smuggled key.
