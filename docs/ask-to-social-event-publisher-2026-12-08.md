# Ask 2: the feed's age, two cancellations nobody can retire, and the reach sentence retired before sending

> **status: `unsent` — sending this letter is the operator's act, not the delegate's.**
> It is drafted by a delegate seat in this repository on 2026-12-08 at `8426dc3` (branch `staging`). This
> repository holds no credential on `social-event-publisher`, asks for none, and will not edit a file in that
> repository (**D42**, **D124**, **D236**). Every number below was read off this repo's own gate or off the bytes
> it builds; none is recalled.
>
> **Corrected 2026-12-10** against the current artifact: round-11's **D631** (operator-routed) re-specified the
> feed — the rows are the window `/dates` prints, `DTSTAMP` is the build stamp, `X-WR-CALDESC` carries no date
> range — and round-12's **D634** answers §2 in writing. Every measurement this correction writes carries its own
> @measured 2026-12-10 stamp. The letter's asks and questions are unchanged, and it remains unsent.

| | |
|---|---|
| **To** | the author of `chexxor/social-event-publisher` |
| **From** | a delegate seat in `mathloco`, branch `staging` at `8426dc3`, dated 2026-12-08 |
| **Follows** | `docs/ask-to-social-event-publisher-2026-11-23.md`. Its §1 deadline (**2026-12-05**) passed with no commit; its §5 fallback landed exactly as §5 said it would, as the dated hatch now in `data/events.json` (`stalenessOkUntil: 2026-12-26`, committed in `ef22987`). Its §2 — your run cadence — is still unanswered, and §6 of this letter says why that answer has become measurable |
| **Contract this repo reads** | `mathloco-sink.md` with **ADR-0017**, cited and never restated in `docs/spec/event-data-handoff.md` |
| **Asks** | **one**: a handoff commit before **2026-12-26**. **Two questions**, asked because the answers change what this repo's rules should say, and neither is ours to answer for you |
| **Deadline that is real** | **2026-12-26** — the expiry date already written into `data/events.json` by this repo, not a date we are inventing here |
| **What this letter is not** | A request to change your implementation. A request to delete or edit a row here (refused: **D72**, **D238**). A new field (**MH-FR-005**, **MH-FR-006**, **D236**, **D319**). The per-platform link set, which is already written in full in `docs/spec/event-data-handoff.md` §"The change request: a per-platform link set" |

---

## 1. The state of the feed, measured today

`npm run check:ics` @measured 2026-12-10 (Linux native, Node v24.22.1) against `dist/client/events.ics` and `data/events.json`:

```
note  1 row(s) superseded by the grouping (D318): 99df9996-f213-498e-a661-8bffddfdf115 (a live row in the same group (649bf59a-1989-43c2-b336-46f79ce403b1) supersedes this CANCELLED row) — they stay in data/events.json and are never published
note  the feed publishes the 1 window row(s) /dates prints (2026-12-19); X-WR-CALDESC states no range (round-11 §1.5)
note  harvest stamp: source.fetchedAt 2026-11-13T17:05:33Z is 27 day(s) old — stale-snapshot fails above 21 days (D471)
note  1 upcoming row(s); next is 2026-12-19 (9 day(s) away) — runway rule fails below 21 days
note  hatch present: stalenessOkUntil 2026-12-26 — since D471 it covers both the runway rule and the age of the harvest stamp, and it expires on its own date
check:ics — 8 row(s), 50 content lines, 1583 octets, 0 finding(s) from 25 rules
```

So the file this repository publishes is **not red and is not fresh**. Since **D631** (round-11, operator-routed)
re-specified the feed, every `DTSTAMP` in the published file is the **build** stamp — `20261210T232736Z` in the
current artifact @measured 2026-12-10 — not the harvest's; your **MH-FR-023** stamp stays where it belongs, the
snapshot's provenance, and its age keeps ruling through the gate. `source.fetchedAt` is still one instant, and it
is **27 days old** against a window of **21** (`RUNWAY_DAYS`, `scripts/check-ics.mjs:106`; the age rule at `:523`).
It is silent only because of the hatch §5 of the first letter set on the terms that letter published. That
hatch is dated, it grants one further window, and it **expires on 2026-12-26 by itself**; the day after, the gate
prints `…and the hatch expired on 2026-12-26` and `check:ics` fails. `check:ics` is a step of `npm run verify`, and
`npm run deploy` and `npm run preview:deploy` run `verify` before any `wrangler` command, so a red ics gate is a
blocked ship step — not a warning next to a deploy.

**The only refresh available to anyone is a run on your side.** There is no fetcher in this repository (**MS42**,
**ADR-0010**): `data/events.json` arrives as one commit from `social-event-publisher` on the branch this repo builds
from (`docs/spec/event-data-handoff.md`). That is the whole of ask one, and it is the same ask §1 of the first
letter made for a different date.

What the calendar holds today, measured from `data/events.json` and `dist/client/events.ics` @measured 2026-12-10:
**8** rows, of which the file publishes **1** — the window `/dates` prints, under D631's re-spec: 2026-12-19
(12:00, social). The 2026-12-09 (18:00, study session) row is now past, and from **2026-12-20** the file holds no
upcoming row at all; from **2026-12-27** the age rule fires whether or not a new date has been published. Both
halves of that are fixed by the same run.

---

## 2. Ask one, stated as one sentence

**Run the publisher against the club's calendar and let it write `data/events.json` into this repository as one
commit on `staging`, before 2026-12-26.**

Nothing else is asked. A commit there refreshes `source.fetchedAt`, which makes the age rule pass on its own and
retires the hatch with the file it was covering — which is what §5 of the first letter designed. A commit on
`staging` buys a gate run, not a deploy: CI holds no Cloudflare credentials, and nothing a visitor sees changes
until the operator builds and deploys.

---

## 3. Question one: the two cancellations in the snapshot, and what your harvest does with them

Two rows in `data/events.json` are `STATUS:CANCELLED` @measured 2026-12-10:

| UID | `DTSTART` | `SEQUENCE` | `STATUS` | Summary (the name the site owns, **D429**) |
|---|---|---|---|---|
| `76a29f38-e8f3-46a3-ab36-3009d69afe65` | `20261107T120000` | 1 | CANCELLED | "MPLS Math Club - Bimonthly Social" (organizer's spelling, in `data/events.json`) |
| `1605e0e6-aff0-46df-b342-a2e2a19af6e0` | `20261111T180000` | 2 | CANCELLED | "Parallel Learning for Mathematical Minds" (organizer's spelling) |

Both dates are now four and five weeks in the past. The published file carries **neither** — D631 (round-11,
operator-routed) re-specified the feed to the window `/dates` prints, so a cancelled row reaches neither the page
nor the file, and `check:feed-truth` W7(a) fails any file carrying a `STATUS:CANCELLED` VEVENT @measured
2026-12-10. **D72** and **D238** still hold at the data layer: the rows stay in `data/events.json`, because
deleting a row from the snapshot would un-announce a date this repository promised to keep on record — your
**MH-FR-012** is the same rule on your side. And no subscriber is holding either row: production `/events.ics` is
**404** on both hosts @measured 2026-12-10 by `probe:live` (and 404 by `curl` @2026-11-13), so the harm **D634**
answers is prospective, not live. We are not asking you to make our rule smaller, and we are not going to break it
here.

The question is what your harvest intends, and it stands even though our file no longer shows the rows. Two
readings, and your feed looks different under each:

| If your harvest… | then your published feed… | what this repo would want to know |
|---|---|---|
| carries a cancelled row for as long as the source carries it | a subscriber keeps re-receiving cancellations of finished dates, forever, as the source keeps them | whether your source (Mobilizon) retires them on its own schedule, and on what |
| retires a cancelled row once its date is past | the next commit removes both rows above, and a client that has never synced loses the record that those dates were cancelled | whether a client that synced in the window keeps the cancellation after your retirement — RFC 5545 §3.8.1.9 makes `UID` + `SEQUENCE` the only way a client learns which copy is current, so a row that simply vanishes is a silent edit to every subscriber's calendar |

We can see the defect from our side and cannot choose your answer. **Which is it, and where is it written in
`mathloco-sink.md`?** A version and a rule id is enough; we will cite it rather than copy it, because a rule written
twice is a rule that drifts.

---

## 4. Question two: a renamed series, the cancellation this repo holds back, and the ghost that leaves

This one is our rule, stated by us, because the consequence lands on your rows.

`data/events.json` holds a **third** cancelled row that this repository does **not** publish
@measured 2026-12-10, printed by `check:ics` as a note rather than a finding:

```
note  1 row(s) superseded by the grouping (D318): 99df9996-f213-498e-a661-8bffddfdf115 (a live row in the same group (649bf59a-1989-43c2-b336-46f79ce403b1) supersedes this CANCELLED row) — they stay in data/events.json and are never published
```

The two rows are the same evening under two identities: `99df9996…` `STATUS:CANCELLED` `SEQUENCE:1`
`DTSTART 20261121T120000`, and `649bf59a…` `STATUS:CONFIRMED` `SEQUENCE:2` `DTSTART 20261121T120000` — the club's
rebrand, one slot. **D318** (the operator's ruling of 2026-11-14) groups rows by *date + venue string + meeting
kind* and publishes nothing cancelled inside a group that has a live row, so the struck-through meeting stopped
appearing. That fixed what D318 was written to fix: a subscriber saw a struck-through meeting on the same day as the
real one.

What it also did, and what we can now only see from the outside: **a client that already held `99df9996…` would
never be sent a `STATUS:CANCELLED` for it.** It received a different `UID` for the same evening and kept the old
component. Under RFC 5545 §3.8.1.9 an un-booking is published by re-sending the *same* `UID` with
`STATUS:CANCELLED` and a higher `SEQUENCE`; a rename that swaps the identity leaves the first copy in every
calendar that caught it. Two facts close the loop from our side: the file has never shipped to a live surface
(production `/events.ics` **404** on both hosts @measured 2026-12-10 by `probe:live`), so no client ever caught the
first identity; and under D631's window feed neither identity of a renamed evening is published once its date is
past. The mechanism is still real on your side of the fence, which is why the questions below stand. We are **not**
changing our grouping rule in this letter — that is a ruling this repo's operator records, and it is raised here
rather than done.

Two things we can ask instead, because they are yours:

1. **When a series is renamed or re-slotted, does your publisher carry the old row forward as a cancelled row for
   one published window** — long enough for a client that already fetched it to see the cancellation — **or does the
   old UID disappear at the next commit?**
2. **Does your repository keep the superseded UIDs as data** (this repo logs them in `data/events.json`'s
   `superseded` key, which is in your contract's key list) **and, if so, could a rename write the cancellation into
   the row it replaces rather than into a second row?** A source that carries the cancellation *inside the surviving
   identity* would make our grouping rule and RFC 5545 agree, and neither repository would need a special case.

If the answer to (1) is "the old UID just goes away", tell us; the fix is then ours, and it will be a letter back
with a proposal, not a quiet change.

---

## 5. The reach sentence — retired — and the season question that remains

The sentence this letter's first draft named is gone. Under **D631** (round-11, operator-routed) the file states no
range at all: @measured 2026-12-10 from `dist/client/events.ics`, the file's one self-statement is

```
X-WR-CALDESC:The club’s dates
```

— no digit in it, and `check:feed-truth` W7(c) fails any file whose self-statement carries one. The draft's quote
(`The club's dates run from Nov 7, 2026 through Dec 19, 2026`, whose first named date was the cancellation
`76a29f38…`) described the pre-D631 file; the reach sentence **D371** required is retired with the past rows it
described. The file's `DTSTART`s are now its only date claim, and no sentence can drift from it.

**The model question remains, and it is yours.** Does your harvest treat a cancelled row as part of the range the
calendar covers (it *is* a row the subscriber must receive), or as excluded from the reach the calendar advertises?
The answer decides how your feed computes its own season claim, and that is a fact about your model, not a wording
choice — our file no longer answers the question by staying silent.

**The fence is unchanged.** This repository still rules that a claim about the club's rhythm may appear on `/dates`
and nowhere else (**MS74**/**S164**/**D559**), enforced by `check:copy-index`'s sole-surface rule (row **I07**,
`soleSurface: true`, `alsoOn: []`), whose selftest plants a cadence sentence reaching a second surface and names
the failure. If your next commit *adds a description* of the club's rhythm to the file, tell us first, because that
half lands on the operator's side of a fence; if it changes which rows exist, the file's rows change with it and no
sentence needs editing.

---

## 6. The cadence question from the first letter, now measurable rather than theoretical

§2 of `docs/ask-to-social-event-publisher-2026-11-23.md` asked how often you run, and whether a run that finds
nothing still writes a commit and a new stamp. It is still unanswered, and today it has a number attached to it.

Two rules in this repo's gate read the same 21-day constant for different things
(`RUNWAY_DAYS`, `scripts/check-ics.mjs:106`):

| Rule | What it measures | Status @measured 2026-12-10 |
|---|---|---|
| `stale-snapshot` (`:523`) | the **age of the one harvest stamp** | failing-by-age (27 > 21), silent only under the hatch that expires 2026-12-26 |
| `runway` (`:428`–`:450`) | whether **a date exists within the next 21 days** | silent — the next row is 9 days away (2026-12-19); it fires the moment no upcoming row sits inside 21 days, which is the case from 2026-12-20 with the calendar as it stands |

That pair is exactly the fork the first letter described, and it can now be measured rather than argued: a pipeline
that commits only when a row changed goes quiet exactly when a season ends, and the age rule then fails a file that
is **correct**. A pipeline that re-stamps on every run re-notifies every subscriber that already holds the feed —
RFC 5545 §3.8.1.9 makes a moved `DTSTAMP` or raised `SEQUENCE` the only way a client learns its stored copy is out
of date, and this repo's own feed accepts exactly that: **D631** stamps the file by the build that made it, and
**D634** keeps the harvest's out of it. Which harm is real depends entirely on your cadence, so the ask is one
sentence in your own `mathloco-sink.md`, cited by version here rather than restated.

---

## 7. What this repository will not do, so nothing here surprises you

- **We will not hand-edit `source.fetchedAt`.** It is the value every subscriber's client diffs (**D225**), and
  editing it publishes a read that never happened.
- **We will not delete a row to shorten a window or to tidy a cancellation** (**D72**, **D238**).
- **We will not invent a field, or smuggle one in as a `_`-prefixed key.** Your contract carries `_`-keys
  byte-for-byte (**MH-FR-006**), which would turn our prose into an input to your rendering rule — the inversion
  **D236** and **D319** refuse. A row carrying a key outside our sixteen fails `sourced-rows` first, by design.
- **We will not put a cadence or season claim anywhere but `/dates`** without the operator superseding **S164**
  (**MS74**, **D559**), and `check:copy-index` is the detector that makes that a rule rather than an intention.
- **We will not touch your repository,** and we will not revive a scraper (retired under **MS42**, **ADR-0010**).
- **A second hatch is not ours to set quietly.** The hatch in `data/events.json` is dated and self-expiring; whether
  the gap past 2026-12-26 gets another dated grant, or a smaller site, is a decision the operator records with a
  reason (**D475**, **MH-FR-011**).

---

## 8. How to answer, and what lands here for each answer

| Answer | What it looks like | What it settles here |
|---|---|---|
| **to ask one** | one commit from the publisher touching `data/events.json` on **`staging`** before **2026-12-26** | the age rule passes on its own, the hatch retires with the file it covered, `check:ics` goes green without a grant, and the 21-day window gets re-measured instead of assumed (**MS05**'s resume trigger is this same measurement) |
| **to question one** (§3) | a sentence naming whether a finished cancellation is carried or retired, with its `mathloco-sink.md` rule id | whether a subscriber's calendar accumulates cancellations of past dates, and whether our no-delete rule (**D72**) and your harvest agree or disagree |
| **to question two** (§4) | a word on how a rename carries the superseded identity | whether the grouping in **D318** leaves a ghost row in subscribers' calendars — and if it does, the fix is ours to propose, in a letter, with the operator's ruling on it |
| **to §6** | your intended run cadence, in your own contract | whether `RUNWAY_DAYS` and the hatch are protecting a real gap or manufacturing a false alarm |
| **declined** | a word back with the date you expect to run | the operator is told, the hatch question becomes their ruling, and the site gets smaller rather than wrong |

When a commit lands, this repository does four things in the same commit it reads it in: re-runs
`node design/event-field-parity.mjs --no-build` and updates the parity table, runs the differential fixtures
(`check:handoff`) against the real file, re-reads the stamp's age and the runway from `npm run check:ics`, and
re-checks the file's self-statement — `X-WR-CALDESC` carries no range since **D631**, and W7(c) holds it to no
digit, so a new harvest cannot reintroduce one by accident. If your commit carries the per-platform link set,
the open change request in `docs/spec/event-data-handoff.md` resolves itself and the site's per-date platform links
come back up on their own.

---

## 9. What this letter does *not* ask

- **The per-platform link set.** Already written, with its shape, its gate behaviour and its refusal path:
  `docs/spec/event-data-handoff.md` §"The change request: a per-platform link set". Unchanged here.
- **A Mobilizon writer.** This repository retired its own cadence integration under **MS43**/**D474** with
  **ADR-0011** naming what was lost. One calendar, one writer, and after **MS42** that writer is you.
- **Any change to your repository, your contract, or your credentials.** This letter asks for a run and two
  sentences of explanation.
- **A decision about the reach sentence, the grouping rule or the hatch.** Those are this repository's operator's
  rulings, recorded as `S###`/`D###` before anything ships. This letter reports the tension and asks the model
  questions; it proposes no diff.
