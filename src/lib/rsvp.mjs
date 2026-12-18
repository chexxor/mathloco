/**
 * Which sign-up pages a printed date actually has — the JSON-free half of the RSVP rules.
 *
 * Why this module exists (S019, D265, 2026-11-10). The operator's ruling is that the site does not need an
 * RSVP page of its own: "the website just needs functionality to make it easy for a user to rsvp at a site
 * that they prefer to rsvp on", and "only support RSVPs for what exists in mobilizon". So the affordance is
 * a per-date cluster of links sitting on the row that already prints the date, and the set of dates it may
 * appear on is exactly the set `src/lib/event-window.mjs` decides to print.
 *
 * The same split `event-window.mjs` and `ics-data.mjs` make (D238): a rule implemented in two places is a
 * rule that drifts. This file is imported by `src/components/SignUpLinks.astro` (used by `EventRow.astro`
 * and `HeroSection.astro`), by `src/lib/ics.mjs`, by `scripts/check-rsvp.mjs`, by `scripts/check-rsvp-page.mjs`
 * and by `scripts/check-rsvp-page.mjs`. Its remembered-platform reorder was policed in the browser by
 * `check:rsvp-preference`, retired in MS76 (**S189**, **D584**) when the standing row it measured stopped
 * being painted. A component that stops calling
 * it, or a gate that hard-codes its own regex, is caught by the page gate comparing the built bytes against
 * this code.
 *
 * **MS42 (S092, D471, ADR-0010): this module used to be fed by two fetchers in this repo.** `scripts/meetup-events.mjs`
 * scraped the group's Meetup pages and `scripts/discord-events.mjs` read the guild's scheduled events, and both
 * wrote a committed snapshot this module validated. Both are deleted: the calendar now arrives as one commit from
 * `social-event-publisher` (docs/spec/event-data-handoff.md), and that standard carries no per-platform link set
 * yet. What survives is the *rule*, and the rule takes its pages as an argument — see `EVENT_PAGES` below, which
 * is where the list enters now.
 *
 * Three facts this module owns and nobody else may re-derive:
 *   1. **`MEETUP_URL_SHAPE`** — the only place the Meetup event URL pattern is written. The fetcher that used to
 *      read those pages (`scripts/meetup-events.mjs`, deleted under MS42) and both gates imported it, and
 *      `openMeetupEvents()` still applies it to whatever page set it is handed (D264: two copies of a shape check
 *      is how a bad URL reaches a page with every gate green).
 *   2. **`DISCORD_EVENT_URL_SHAPE`** — the same argument for the guild scheduled-event URL, so the reader of a
 *      page set and the page gate cannot disagree about what a Discord event page looks like (D274).
 *   3. **the match key** — date + wall-clock `HH:MM` (docs/spec/source-contract.md §2). Meetup and Mobilizon
 *      are two calendars (measured 2026-11-09: 4 Mobilizon rows, 26 Meetup records); attaching a sign-up link
 *      to a date whose hour the organizer has not settled would attach it to a meeting that may not be the
 *      one the page is describing.
 *
 * What it deliberately does not do: read `going.totalCount` or `user_count`. `meetupView` and `discordView`
 * below are whitelists, and they are the mechanism behind "no headcount is printed anywhere" (S019, D265) —
 * a count cannot be painted by a component that never receives it. `scripts/check-rsvp-page.mjs` asserts the
 * same thing from the other end, on the painted bytes.
 */
import { dateOf } from './event-window.mjs';
import { newTabQualifier, ctaIdFor, enrolmentNoun, CALL_TO_ACTION } from './links.mjs';
// The wording of the outbound-link qualifier lives in `src/lib/links.mjs` (S041); it is re-exported here so
// the gates that already read this module read the same string the components paint.
export { NEW_TAB_QUALIFIER, newTabQualifier } from './links.mjs';

/** A Meetup event URL this build is willing to print. Measured 2026-11-09 by the fetcher since deleted
 *  (`scripts/meetup-events.mjs`): both the numeric id form and the series-occurrence token form answer 200.
 *  Written once, here, and still enforced by `openMeetupEvents()`. */
export const MEETUP_URL_SHAPE = /^https:\/\/www\.meetup\.com\/[a-z0-9-]+\/events\/[0-9a-z]+\/$/;

/** Meetup's own status word for a date that is still happening (`ACTIVE`); `PAST` rows are in the snapshot
 *  so the history is auditable, but a sign-up link may never point at one.
 *  @measured 2026-12-10 by check:rsvp: the published snapshot carries both words (9 ACTIVE, 6 PAST); since
 *  the handoff (D471) the gate derives open rows as `status != PAST`, so a snapshot that ever carried a third
 *  status would not silently lose its future rows to the status filter. */
export const MEETUP_OPEN = 'ACTIVE';

/** A Discord guild scheduled-event URL this build is willing to print. Written once, here, for the same reason
 *  as `MEETUP_URL_SHAPE` (D264). Measured 2026-11-11 (curl, browser UA, redirects followed, Linux native): both
 *  `discord.com/events/<guild>/<event>` and the trailing-slash form answer 200 for the club's pilot event; the
 *  harvester always writes the trailing-slash form, so the shape is the form a link can actually carry. */
export const DISCORD_EVENT_URL_SHAPE = /^https:\/\/discord\.com\/events\/\d+\/\d+\/$/;

/** `GuildScheduledEventStatus`: 1 Scheduled and 2 Active are still sign-up paths; 3 Completed and 4 Cancelled
 *  are not. @retrieved 2026-11-11 from `node_modules/discord-api-types/payloads/v10/guildScheduledEvent.d.ts`
 *  (the enum the vendored Discord types carry, which is the same enum the API returns — the pilot event in the
 *  club's guild answers `status: 1`). Since D471 no reader feeds this list: `EVENT_PAGES.discord` is empty
 *  and `openDiscordEvents()` has no snapshot to filter, so nothing is dropped through these statuses today;
 *  the list stays because a future platform feed would read exactly this enum. */
export const DISCORD_OPEN_STATUS = [1, 2];

/** `GuildScheduledEventPrivacyLevel` has exactly one value in v10, `GuildOnly = 2`, so every guild scheduled
 *  event is readable only by members of that guild. That is not a defect to hide: a visitor who is not yet a
 *  member is asked to join the server before the RSVP, which is why the label says *sign up on Discord* rather
 *  than promising a headcount-free one-click attend. @retrieved 2026-11-11 from the same file. */
export const DISCORD_GUILD_ONLY = 2;

/** The accessible-name suffix every link that leaves the site carries, in an sr-only span inside the anchor.
 *  Written once, in `src/lib/links.mjs`, because the 2026-11-14 commissioned read (§5.5) found the same
 *  qualifier spelled four ways and painted inside the visible text on some paths. `check:ext-links` asserts
 *  the shape on the built artifact; this is the only place the wording is written (S041, D317). */

/** The shape of each **configured platform link** — the group page, the invite, the group. `MEETUP_URL_SHAPE`
 *  and `DISCORD_EVENT_URL_SHAPE` above are the *per-event page* shapes read from the snapshots; these are the
 *  hand-written strings in `src/config.json`, and they are different URLs (a group page is not an event page).
 *  Written here so the gate, the probe and the resolver describe one thing with one pattern (D264).
 *  @measured 2026-11-11 by `npm run check:rsvp:links` against the three URLs this repo ships.
 */
export const MEETUP_GROUP_URL_SHAPE = /^https:\/\/www\.meetup\.com\/[a-z0-9-]+$/;
export const DISCORD_INVITE_URL_SHAPE = /^https:\/\/discord\.com\/invite\/[A-Za-z0-9-]+$/;
/** A Facebook group, the only Facebook surface the club signs people up on. A page (`facebook.com/<name>`) is
 *  not a group, and the gate refuses it: the promise the site makes is "join the group where the dates are
 *  posted", and a page is a different thing with different rules. */
export const FACEBOOK_GROUP_URL_SHAPE = /^https:\/\/www\.facebook\.com\/groups\/[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const LINK_SHAPES = {
  meetupGroup: MEETUP_GROUP_URL_SHAPE,
  discordInvite: DISCORD_INVITE_URL_SHAPE,
  facebookGroup: FACEBOOK_GROUP_URL_SHAPE,
};

/** Keys whose liveness **no rig like this one can measure**. @measured 2026-11-11 (curl, browser UA, redirects
 *  followed, Linux native, one request each): every anonymous `GET` to `facebook.com` from this box answers 400
 *  — `https://www.facebook.com/groups/matheapolis`, `https://www.facebook.com/groups/zzzznotarealgroup1234567890`
 *  (an id that cannot exist) and `https://www.facebook.com/pg/matheapolis` alike. The status therefore proves
 *  nothing about any particular URL, so for this key the gate does not ask the network a question the network
 *  cannot answer: it checks the **shape** of the URL and a **dated, named human confirmation** (D280). A 2xx/3xx
 *  is still accepted as positive evidence when a probe ever gets one, and then no confirmation is required.
 */
export const PROBE_BLIND_KEYS = new Set(['facebookGroup']);

/** The per-date platform pages this build knows about, in the shape `openMeetupEvents()` and
 *  `openDiscordEvents()` already project: `{ id, url, title, date, time, status }`.
 *
 *  **It is empty as of MS42, and that is a fact about the pipeline, not a bug.** This repo used to fill it by
 *  scraping Meetup and by reading the guild's scheduled events; both fetchers are deleted (S092, D471,
 *  ADR-0010), and the handoff standard that replaced them carries no per-platform link set yet. The ask for one
 *  is written up as a change request in docs/spec/event-data-handoff.md §"The change request: a per-platform link
 *  set"; the day it lands, this constant stops being a literal and becomes a projection of `data/events.json`.
 *  Nothing else has to change, because `signUpPaths()` already takes the two lists as arguments: the resolver,
 *  the island, the feed and every gate keep working through this one seam (D264).
 *
 *  Why an empty list rather than a frozen copy of the last scrapes: a scrape nobody can refresh is a promise
 *  with nobody to keep it. The Meetup snapshot stood at 13.99 days against a 14-day freshness window the day the
 *  fetchers went (@measured 2026-11-23 by `node -e` over `data/meetup-events.json`'s `source.fetchedAt` and
 *  `SNAPSHOT_FRESH_DAYS`), so a frozen file would have failed its own gate the next day with no command left to
 *  run — D471's class exactly: a gate whose remedy nobody can perform.
 *
 *  What a visitor gets per date when this list has no page for it: `signUpPaths()` falls back to the club's
 *  standing links — *Join the Meetup group*, *Join the Discord chat* — which are hand-declared in
 *  `src/config.json`, shape-checked, and re-measurable with `npm run check:rsvp:links`. The hole is a named
 *  state, not a blank (DESIGN.md "States").
 *
 *  **Round 21 §1 (the operator's letter of 2026-12-17) fills the first entry.** The deck makes the date's own
 *  Meetup sign-up page the RSVP for that date (the hero's primary button and the row link both carry it), and
 *  it rules the destination a slot, not a URL typed into markup: "the next event's Meetup URL, from the same
 *  data as the date line." The row cannot carry it — `check:ics`'s `sourced-rows` fails any non-`_` field
 *  outside the D70 row shape @measured 2026-12-18 — so the entry lives here, in the seam MS42/D471 built for
 *  exactly this: the day the publisher's per-platform link-set handoff
 *  (docs/spec/event-data-handoff.md §"The change request") arrives, this constant becomes a projection of
 *  `data/events.json` and nothing else has to change.
 *
 *  The entry's provenance (T0.3, @2026-12-18): HTTP 200, the page reads "Saturday, Dec 19" with the meeting's
 *  hour, 0 occurrences of "Event already passed", no login wall — the three checks the letter's RSVP note
 *  names. The end-time discrepancy stands (Meetup's 2:00 PM vs the feed's 1:00 pm): §1's date line is fixed by
 *  the letter, so it is reported, not changed (§6). The `time` key matches `hourOf(row)` exactly ('12:00', from
 *  the row's confirmed start), because `matchPages` settles on date + wall-clock hour (source contract §2).
 */
export const EVENT_PAGES = {
  meetup: [
    {
      id: '317522912',
      url: 'https://www.meetup.com/minneapolis-mathematics-book-club/events/317522912/',
      title: 'Matheapolis - Bimonthly Social',
      date: '2026-12-19',
      time: '12:00',
      status: 'ACTIVE',
    },
  ],
  discord: [],
};

/** A platform name, spelled one way, so the markup and the gate cannot disagree about it. The KEY (`meetup`) is
 *  what `LINK_KEYS` and this module index by; the VALUE (`Meetup`) is what a person reads, and it is what
 *  `data-rsvp-platform` carries — `check-rsvp-page.mjs` compares that attribute against `d.platform`, so the
 *  painted handle is the value, not the key. */
export const PLATFORMS = { meetup: 'Meetup', discord: 'Discord', facebook: 'Facebook' };

/** Each platform's key in `config.URLs`. The config file names its links the way the components that already
 *  read them do (`URLs.meetupGroup`, `URLs.discordInvite`); the resolver and the probe handles use the short
 *  platform name. Two spellings of one thing is exactly the drift this module exists to prevent, so the
 *  mapping is written here once and nowhere else (D264). */
export const LINK_KEYS = { meetup: 'meetupGroup', discord: 'discordInvite', facebook: 'facebookGroup' };

/** How old a printed link's verification stamp may be before the gate calls it a promise nobody has checked,
 *  in days. The same 60-day rule `check:figures` applies to a measured number in DESIGN.md (D151): a number
 *  and a URL are the same kind of thing — a claim about the world that was true when someone looked at it. */
export const LINK_STAMP_DAYS = 60;

/** The group's own join page — the destination when a printed date has no event page of its own. Derived
 *  from the configured group URL rather than typed, so the two can never disagree (D241's "one source per
 *  fact" rule). Measured 2026-11-10 and again @measured 2026-12-10 (curl, browser UA, redirects followed,
 *  Linux native): `…/minneapolis-mathematics-book-club/join` answers 200. */
export const joinUrl = (urls = {}) => `${String(urls?.meetupGroup ?? '').replace(/\/+$/, '')}/join`;

/** The wall-clock hour a row or item carries, or null when the organizer has not settled it (D169). Accepts
 *  both shapes `dateOf` accepts, so the link rule reads the same clock as the window rule: an item already
 *  shaped by `asUpcomingItems` (`time: "18:00"`) and a raw snapshot row (`start: "2026-11-11T18:00"`). The
 *  anchor is on the `T`, not on the string start, because the instant shape begins with the date — a
 *  `^(\d{2}:\d{2})` test matched nothing on a raw row and every row then fell into the "hour unknown" branch.
 *  @measured 2026-11-10 by `node -e "import('./src/lib/rsvp.mjs').then(r=>console.log(r.hourOf({start:'2026-11-11T18:00'})))"` -> 18:00. */
export const hourOf = (item) => {
  if (item && item.time) return String(item.time);
  // A raw row's hour is not the club's hour until a human says so. `src/lib/events.mjs`'s `displayTime` uses
  // exactly this test (`hasConfirmedTime`), and the link rule must read the same clock the row prints, or a
  // row that says "time not set" would attach its sign-up link to whichever Meetup page happens to share the
  // date and an hour the site has not published (D169, D172).
  if (!item?.timeConfirmed) return null;
  const m = /T(\d{2}:\d{2})/.exec(String(item?.start ?? ''));
  return m ? m[1] : null;
};

/**
 * Whether `config.URLs` is fit to print.
 *
 * The other half of `check:rsvp`, in the same module as the snapshot half, for the same reason (D264): a rule
 * written in two places is a rule that drifts. `scripts/check-rsvp.mjs` calls it, and `--links` re-measures
 * the stamps it requires.
 *
 * A platform key must exist, even when it is empty — that is what makes "Facebook is not on this site" a
 * declared state rather than an omission nobody chose. A non-empty URL must carry a stamp: a link printed on a
 * page is a promise about a site the club does not control, and the only evidence that the promise holds is a
 * status code somebody fetched and dated.
 */
export const linkFindings = (config = {}, nowMs = Date.now()) => {
  const urls = config?.URLs ?? {};
  // The stamps live beside the links they stamp (`URLs._verified`) so a reader sees the claim and its evidence
  // in one block; a top-level `_verified` is accepted too, so the gate is not coupled to one indentation.
  const stamps = urls._verified ?? config?._verified ?? {};
  const problems = [];

  for (const [platform, key] of Object.entries(LINK_KEYS)) {
    if (!(key in urls)) problems.push(`config.URLs has no ${key} entry — ${platform} is a platform the resolver knows about, so it must be declared, even when it is empty (an unchosen platform is not the same thing as a closed one)`);
    const url = urls[key];
    if (!url) continue;   // an empty entry paints nothing, so there is nothing to verify
    if (!/^https:\/\/[^\s]+$/.test(url)) problems.push(`URLs.${key} is not a URL a browser can follow: ${url}`);
    const shape = LINK_SHAPES[key];
    if (shape && !shape.test(url)) problems.push(`URLs.${key} is not the shape a ${PLATFORMS[platform]} link can have, so a visitor following it lands nowhere: ${url}`);
    const stamp = stamps[key];
    if (!stamp) { problems.push(`URLs.${key} is printed on pages but nothing has ever checked it: add _verified.${key} (npm run check:rsvp:links measures and stamps them)`); continue; }
    const at = Date.parse(stamp.verifiedAt ?? '');
    if (!Number.isFinite(at)) { problems.push(`_verified.${key}.verifiedAt is not a date: ${stamp.verifiedAt}`); continue; }
    const age = (nowMs - at) / 86400000;
    if (age < 0) problems.push(`_verified.${key} is stamped in the future: ${stamp.verifiedAt}`);
    if (age > LINK_STAMP_DAYS) problems.push(`_verified.${key} was read ${age.toFixed(0)} days ago; the limit is ${LINK_STAMP_DAYS} days (npm run check:rsvp:links re-measures it)`);
    const probeAnswered = typeof stamp.status === 'number' && stamp.status < 400;
    if (probeAnswered) continue;   // a real request answered: the strongest evidence this rule accepts
    if (PROBE_BLIND_KEYS.has(key)) {
      // For a key in PROBE_BLIND_KEYS the status code is not evidence (see the measurement above), so the gate
      // asks for the other kind: the URL's shape, checked just above, and a named human, dated (D280).
      const who = String(stamp.confirmedBy ?? '').trim();
      const when = Date.parse(stamp.confirmedAt ?? '');
      if (!who) {
        problems.push(`URLs.${key} is printed on pages, and ${PLATFORMS[platform]} answers ${stamp.status} to every anonymous request from here, so the only evidence a gate can use is a human's: add _verified.${key}.confirmedBy (who said this is the club's page) and confirmedAt (when they said it)`);
      } else if (!Number.isFinite(when)) {
        problems.push(`_verified.${key}.confirmedAt is not a date: ${stamp.confirmedAt}`);
      } else if (when > nowMs) {
        problems.push(`_verified.${key}.confirmedAt is in the future: ${stamp.confirmedAt}`);
      } else if ((nowMs - when) / 86400000 > LINK_STAMP_DAYS) {
        problems.push(`URLs.${key} was confirmed by ${who} ${((nowMs - when) / 86400000).toFixed(0)} days ago; the limit is ${LINK_STAMP_DAYS} days (the operator re-confirms, or npm run check:rsvp:links gets a status a gate can read)`);
      }
      continue;
    }
    problems.push(`URLs.${key} last answered ${stamp.status} — a dead link is printed as a way in`);
  }
  for (const key of Object.keys(urls)) {
    if (!Object.values(LINK_KEYS).includes(key) && !key.startsWith('_')) problems.push(`config.URLs carries a link no rule knows about: ${key}`);
  }
  // A `_`-prefixed key in the stamp block is prose about the stamps (the config's own `_how` note), not a stamp.
  for (const key of Object.keys(stamps)) {
    if (!key.startsWith('_') && !Object.values(LINK_KEYS).includes(key)) problems.push(`the verification block stamps a platform this build has no rule for: ${key}`);
  }
  return problems;
};

/** Age in days of a committed file's **harvest stamp** (`source.fetchedAt`), from the instant it says it was
 *  read. Returns null when there is no stamp — an unstamped file is not "fresh", it is unknown, and the gate
 *  fails it. Since MS42 the file this is called on is `data/events.json`, the handoff commit (its stamp rule is
 *  MH-FR-022 in docs/spec/event-data-handoff.md); how old is too old is ruled once, by `check:ics` (the runway,
 *  D188, and the hatch, D471), not here. */
export const snapshotAgeDays = (snap, nowMs = Date.now()) => {
  const fetchedAt = snap?.source?.fetchedAt;
  if (!fetchedAt) return null;
  const ms = Date.parse(fetchedAt);
  if (!Number.isFinite(ms)) return null;
  return (nowMs - ms) / 86400000;
};
/** The only fields of a Meetup record a surface may ever see. Anything not in this list is dropped before a
 *  component touches it — the headcount rule is a projection, not a convention (S019, D265). */
export const meetupView = (e) => ({
  id: String(e?.id ?? ''),
  url: String(e?.url ?? ''),
  title: e?.title ?? null,
  date: e?.date ?? null,
  time: e?.time ?? null,
  status: String(e?.status ?? '').toUpperCase(),
});

export const DISCORD_STATUS_NAMES = { 1: 'scheduled', 2: 'active', 3: 'completed', 4: 'cancelled' };

/** The only fields of a Discord scheduled event a surface may ever see. `user_count` is deliberately not in
 *  this list: the guild's RSVP tally is a third party's headcount, and D265 keeps headcounts off every painted
 *  surface (S019, D274). */
export const discordView = (e) => ({
  id: String(e?.id ?? ''),
  url: String(e?.url ?? ''),
  title: e?.title ?? null,
  date: e?.date ?? null,
  time: e?.time ?? null,
  status: Number(e?.status),
  statusName: DISCORD_STATUS_NAMES[Number(e?.status)] ?? `status ${e?.status}`,
});

/** Discord scheduled events that are open, dated and shaped like a real event page. */
export const openDiscordEvents = (events = []) =>
  (Array.isArray(events) ? events : [])
    .map(discordView)
    .filter((e) => DISCORD_OPEN_STATUS.includes(e.status) && e.date && DISCORD_EVENT_URL_SHAPE.test(e.url))
    .sort((a, b) => `${a.date} ${a.time ?? ''} ${a.id}`.localeCompare(`${b.date} ${b.time ?? ''} ${b.id}`));

/** Meetup records that are open, dated and shaped like a real event page. Past records, records with no
 *  date, and URLs that do not match `MEETUP_URL_SHAPE` are not sign-up paths, whatever the snapshot says. */
export const openMeetupEvents = (events = []) =>
  (Array.isArray(events) ? events : [])
    .map(meetupView)
    .filter((e) => e.status === MEETUP_OPEN && e.date && MEETUP_URL_SHAPE.test(e.url))
    .sort((a, b) => `${a.date} ${a.time ?? ''} ${a.id}`.localeCompare(`${b.date} ${b.time ?? ''} ${b.id}`));

/**
 * The two snapshot-shape rules this module used to own - `snapshotFindings()` and `discordSnapshotFindings()` -
 * are **deleted** (MS42, S092, D471, 2026-11-23). They described the files `scripts/meetup-events.mjs` and
 * `scripts/discord-events.mjs` wrote, and those fetchers are gone: the calendar arrives as one commit now
 * (docs/spec/event-data-handoff.md), so the rules that guard *that* file are `check:ics` (its shape, its one
 * harvest stamp, and D471's hatch) and the far side's own validator. What still guards a per-date page is the
 * projection above - `openMeetupEvents()` / `openDiscordEvents()` reject a bad URL, an undated row and a
 * finished one - and `scripts/check-rsvp-page.mjs`, which reads the painted bytes.
 */

/** Round-4 brief §6, ruling D-B (2026-11-15): a schedule row carries ONE action — the per-date sign-up —
 *  and the club's standing resources (the chat, the group, the calendar file) are a property of the club,
 *  not of the meeting, so they render once per page rather than once per row. `PLATFORMS.meetup` is the
 *  per-date half because a sign-up page belongs to a date; the Discord invite and the Facebook group belong
 *  to the club and are the same three links under every date the page prints. Written here, not in a
 *  component, so `scripts/check-rsvp-page.mjs` and the page cannot disagree about which half is which
 *  (D264: a rule written twice is a rule that drifts).
 */
export const ROW_PRIMARY_PLATFORM = PLATFORMS.meetup;

/** **MS49 ask 6 (the operator, 2026-11-29): "the RSVP link should include the Facebook group in addition to
 *  the Meetup group."** A date's sign-up cluster is therefore the two platforms the club takes a meeting
 *  registration on - Meetup (the calendar of record, D259) and the club's own public Facebook group (S021,
 *  D280). Discord is the chat, not a sign-up surface for a date unless the guild posts a scheduled event page,
 *  which `signUpPaths()` already handles. Written here, in the module that owns the split, so the hero card,
 *  the row and `scripts/check-rsvp-page.mjs` all read one list (D264). */
export const RSVP_PLATFORMS = [PLATFORMS.meetup, PLATFORMS.facebook];

/** The club-wide exits the site's **exit band** (`src/components/Footer.astro`, which every page ends with)
 *  already paints: the group's own page, the Discord invite and — since MS47 (S125, D508), the operator's
 *  2026-11-28 walk — the club's public Facebook group. Round-4 brief §6 and §10 ("no page contains more than
 *  six outbound links outside the footer"), 2026-11-15. A URL the band paints is not painted a second time
 *  under the rows — that duplication is what took the page from five links to seven, and the brief's own sketch
 *  of the standing row ("the chat · the Facebook group · add the calendar to yours") is the page the acceptance
 *  then forbids; the acceptance is the measurable half, so it wins and the standing row carries only what the
 *  band does not. Until MS47 the Facebook group was that leftover, which is why it appeared on `/dates` and
 *  nowhere else: a club-wide exit belongs in the band every page ends with, and a list that names two of the
 *  three platforms the club uses is itself a ranking (S125). Declared here rather than in the component or in
 *  the gate, because both read it (D264: a rule written twice is a rule that drifts).
 *  This is a list of **club-wide** exits, not a list of destinations: a Discord guild *event page* for a
 *  printed date carries a URL the band never paints, so it stays in the standing row, and rule 6c in
 *  `scripts/check-rsvp-page.mjs` is what prices that — seven cross-site anchors outside the band fails the
 *  build there, and the fix is the split this module owns: a page for a date belongs to the row.
 */
// Order is `PLATFORMS`' own declaration order, not a ranking: Meetup, Discord, Facebook.
export const EXIT_BAND_PLATFORMS = [PLATFORMS.meetup, PLATFORMS.discord, PLATFORMS.facebook];

/** The URLs the exit band paints, derived from the config the band itself reads, so the band and the
 *  standing row cannot disagree about which URLs are already on the page (D241's "one source per fact").
 *  Iterated over the platform KEYS, not the painted names: `LINK_KEYS` is keyed by key (`meetup`), while
 *  `EXIT_BAND_PLATFORMS` holds the value (`Meetup`) — indexing one by the other returns undefined, and an
 *  empty set here means "dedup nothing", which is a silent pass rather than a defect (D264's drift class).
 *  `scripts/check-rsvp-page.mjs` reads the same list, and its rule 6c is what catches a band that stopped
 *  painting one of these URLs.
 */
export const exitBandUrls = (urls = {}) =>
  new Set(Object.entries(LINK_KEYS)
    .filter(([platformKey, urlKey]) => EXIT_BAND_PLATFORMS.includes(PLATFORMS[platformKey]) && urls?.[urlKey])
    .map(([, urlKey]) => urls[urlKey]));

/** The destinations of one cluster split into the row's action and the page's standing row. One call to
 *  `signUpPaths()` feeds both, so the two surfaces cannot drift into two link sets.
 *  `urls` is the same `src/config.json` map the components pass to `signUpPaths()`; it is what lets the
 *  standing half drop the exits the exit band already paints, and a call that omits it dedups nothing rather
 *  than deduping wrong — `scripts/check-rsvp-page.mjs` re-derives the standing row from the config it read,
 *  so an omitted argument shows up as painted bytes that disagree with the resolver, not as a silent pass.
 */
export const splitPaths = (paths, urls = {}) => {
  const band = exitBandUrls(urls);
  return {
    row: paths.destinations.filter((d) => RSVP_PLATFORMS.includes(d.platform)),
    standing: paths.destinations.filter((d) => !RSVP_PLATFORMS.includes(d.platform) && !band.has(d.href)),
  };
};

/**
 * The club-wide group exits a page that has **no date to print** points at (MS50, S130, D514).
 *
 * Why this is a function and not two hand-written anchors: `RSVP_PLATFORMS` is the list of platforms the club
 * takes a registration on, and `ctaIdFor()` is the registry's own name for each one's standing group. A surface
 * that types its own `href` and its own label is a surface that can drift from the resolver while every gate
 * watching the resolver stays green — D264's defect class, and the reason the hero card takes its exits from
 * `splitPaths()` rather than writing them.
 *
 * Order is `RSVP_PLATFORMS`' order (Meetup, Facebook) because that is the order the rows use, not a ranking:
 * the pair is painted at one weight by the surfaces that paint it, and the operator's ruling on platform
 * preference (MS49 ask 1, S128) is that a page may not name one platform as the recommended one.
 */
export const standingExits = (urls = {}) =>
  Object.entries(LINK_KEYS)
    .filter(([platformKey, urlKey]) => RSVP_PLATFORMS.includes(PLATFORMS[platformKey]) && urls?.[urlKey])
    .map(([platformKey, urlKey]) => ({
      platform: PLATFORMS[platformKey],
      href: urls[urlKey],
      cta: ctaIdFor(PLATFORMS[platformKey], false),
      label: `Join the ${PLATFORMS[platformKey]} group`,
    }));

/** The URL a **subscriber's** calendar should carry for this row (D398): the club's own page for the date when
 *  the snapshot holds exactly one open page at the row's hour, and null when it does not. Null means "we do
 *  not have a page of our own for this row", and the caller keeps the source's page rather than inventing one
 *  — the round-6 review's objection is that a subscriber clicking through their calendar reached a platform the
 *  site never mentions while every row on `/dates` pointed at Meetup, and the fix has to stay a lookup rather
 *  than a template, because a composed Meetup URL is a URL that may not exist.
 */
export const feedUrl = (row, meetupEvents = []) => {
  const date = dateOf(row);
  if (!date) return null;
  const matching = matchPages(openMeetupEvents(meetupEvents).filter((e) => e.date === date), hourOf(row));
  return matching.length === 1 ? matching[0].url : null;
};

/** The page **this build's own record** holds for one printed date: the `url` field every published row of
 *  `data/events.json` carries, which is the date's own page on the club's own calendar instance.
 *
 *  MS76 (round 6, F3, ruling S179, decision D575). The round-6 read of the artifact found every `/dates` row
 *  pointing at the same two club-wide group pages, while the page's own lede claimed "Each one links to the page
 *  the club posts its sign-up on" — a claim the artifact contradicted three rows deep. The URL was already in the
 *  record (`/past` has painted it per row since MS64, **S148**, **D540**); what was missing was a reader on the
 *  row.
 *
 *  It is a lookup, not a template: the host and the path shape come from `CALL_TO_ACTION['calendar-event']` in
 *  `src/lib/links.mjs`, the same registry `check:cta-context` and `check:ext-links` read, so the resolver, the
 *  markup and the gate agree on what a calendar page is instead of each holding its own regex (**D264**). A row
 *  whose record carries no usable url gets null and paints nothing — an absent page is not a link to invent.
 */
export const sourceEventPage = (item) => {
  const reg = CALL_TO_ACTION['calendar-event'];
  const url = String(item?.url ?? '').trim();
  if (!reg || !/^https:\/\/[^\s]+$/.test(url)) return null;
  let host;
  try { host = new URL(url).host; } catch { return null; }
  if (host !== reg.host || !url.includes(reg.pathContains)) return null;
  return url;
};

/** How many of the open pages printed on this date the record's own clock settles. The same function serves
 *  both calendars, because the contract's key is the same for both: date + wall-clock hour. A settled hour
 *  matches exactly; an unsettled one may only match when the date has exactly one page, so a link is never
 *  attached to a meeting the record does not describe (docs/spec/source-contract.md §2). */
const matchPages = (onDate, hour) => {
  if (hour) return onDate.filter((e) => e.time === hour);
  return onDate.length === 1 ? onDate : [];
};

/** Which platform, if any, holds the sign-up page this row points at. `several` outranks the single hits
 *  because the row then has to say so rather than pick one (see `noteFor`). */
const stateFor = (matching, discordMatching) => {
  if (matching.length > 1) return 'several';
  if (matching.length === 1) return 'meetup';
  if (discordMatching.length) return 'discord';
  return 'none';
};

/** The row's own sentence for the hole, written from what the snapshots prove rather than from an assumption.
 *  DESIGN.md's "States" rule: an absence is a named state, never a blank. A date with a Discord event page and
 *  no Meetup page has no hole to name, so it gets no sentence (D274). */
const noteFor = (matching, onDate, discordMatching, ownPage) => {
  if (matching.length > 1) return 'Meetup has more than one page for this date.';
  if (matching.length === 1) return null;
  if (discordMatching.length) return null;
  // MS76 (round 6, F10): the sentence names a hole, and the row above the standing row already fills it — the
  // date's own page on the club's own calendar is painted on the row itself. A page that prints the date and
  // its page and then says "no page for this date" contradicts itself in eight words.
  if (ownPage) return null;
  if (onDate.length) return 'Meetup has a page for this date at a different time.';
  return 'No sign-up page for this date yet — ask in the chat and the club will tell you when it is posted.';
};

/**
 * The sign-up cluster for one printed date.
 *
 * `item` is either a snapshot row (`start: "2026-11-11T18:00"`, `timeConfirmed: true`) or an item already
 * shaped by `asUpcomingItems` (`date`, `time` — `time` is null when the organizer has not settled the hour,
 * D169). `dateOf` and `hourOf` accept both, so the window rule and the link rule read the same date and
 * the same clock and cannot disagree about which date a row is.
 *
 * `urls` is `config.URLs`. A platform with no verified URL is simply absent from the returned list: the
 * control is not rendered, and `check-rsvp-page.mjs` asserts that no control exists for a platform with no
 * URL rather than trusting this function's silence (S019's open question 3 — the Facebook group).
 *
 * `discordEvents` is `data/discord-events.json`'s `events` array, harvested from the guild's own scheduled
 *  events (D274). A date with a Discord event page gets that page as its sign-up path; a date with only the
 *  invite gets the chat, labelled as the chat, so a visitor is never told to RSVP on a platform that has no
 *  page for the date.
 *
 * Returns:
 *   state: 'meetup'  — exactly one Meetup page for this date and hour
 *          'several' — more than one Meetup page matches; each is printed with its own title, because
 *                      guessing which one is the club's meeting is a worse failure than printing two
 *          'discord' — no Meetup page matches, but the guild's own scheduled event for this date and hour does
 *          'none'    — neither calendar has a page. `otherOnDate` counts Meetup pages on the date whose hour
 *                      differs, so the row's wording stays true ("no page for this date" only when there
 *                      really is none, not when there is one at a different clock).
 *   destinations: ordered, primary first — Meetup, then Discord, then Facebook. Each is { platform, href,
 *                 label, srOnly, cta, perDate } — the strings the component paints plus the two facts it needs
 *                 to be honest about them. **Round 21 §1 (the operator's letter of 2026-12-17)** supersedes
 *                 MS79's platform-name label for the single page: the deck's control string is "RSVP on
 *                 Meetup", and the deck homes it in the resolver — the verb belongs in the label, and
 *                 `newTabQualifier` (S041) still hears the platform in the name, so the accessible name takes
 *                 only the tab mode. `srOnly` carries the enrolment word from the registry's `noun`
 *                 (`enrolmentNoun()` in src/lib/links.mjs) where the registry has one. A destination whose
 *                 label is an event title (more than one page for the date) is still the title, because a
 *                 one-word label cannot tell two pages of the same platform apart (D273).
 *                 `perDate` is whether this destination is a page *for this date*
 *                 (`…/events/317097578/`) or a standing club-wide link (`…/join`, the invite, the group): it is
 *                 the same boolean `ctaIdFor()` is called with, carried on the object so a surface cannot label a
 *                 standing link as a date's sign-up — which is what `scripts/check-cta-context.mjs` fails
 *                 (S090, D467), and since MS42 it is the branch every printed date takes.
 */
export const signUpPaths = (item, meetupEvents = [], urls = {}, discordEvents = []) => {
  const date = dateOf(item);
  const hour = hourOf(item);
  const onDate = openMeetupEvents(meetupEvents).filter((e) => e.date === date);
  const matching = matchPages(onDate, hour);
  const discordOnDate = openDiscordEvents(discordEvents).filter((e) => e.date === date);
  const discordMatching = matchPages(discordOnDate, hour);
  const ownPage = sourceEventPage(item);

  const destinations = [];
  // A label that already names the platform needs only the mode of opening; a label that is an event title
  // has to carry the platform too, or a screen reader hears two identical-looking links (D273). The
  // derivation lives in `newTabQualifier` so no page can re-word it by hand (S041).
  //
  // **MS79 (S195, D590)** adds the third case the operator's letter of 2026-12-07 asked for: on a card the
  // ways in are the platform's NAME, and the verb belongs to the line that introduces them ("RSVP on:").
  // The label stops carrying the enrolment word, so the accessible name picks it up from the registry's own
  // `noun` — `enrolmentNoun()` in src/lib/links.mjs — rather than from a string typed here. A screen reader
  // therefore hears "Meetup group, opens in a new tab" and `check:cta-context`'s
  // `block-hides-what-it-asks` (S090, D467) still has the word it exists to find.
  const sr = (label, platform, cta) => newTabQualifier(label, platform, enrolmentNoun(cta));

  if (matching.length) {
    // Round 21 §1 (the operator's letter of 2026-12-17): the deck's control string is "RSVP on Meetup", and
    // the deck homes it here — the resolver, not the component (D264). Several keeps the event's own title,
    // because a one-word label cannot tell two pages of the same platform apart (D273). The standing group is
    // NOT pushed beside the per-date page: D-B round-4 §6 lets only the "several" state offer more than one
    // page for a date, and §1's follow line names the platforms in its own words ("The date is also announced
    // on Meetup and Facebook.") — the sentence is copy, not the resolver's list (D264 reads the list, the deck
    // reads the sentence).
    for (const e of matching) {
      const label = matching.length === 1 ? 'RSVP on Meetup' : e.title || PLATFORMS.meetup;
      // `cta` names which destination this is in the registry (S090), on the same object that carries the label
      // and the qualifier — so the row, the hero and the island all paint the id from one call rather than each
      // keeping a mapping (D264), and a per-date page never gets labelled as the standing group.
      const cta = ctaIdFor(PLATFORMS.meetup, true);
      destinations.push({ platform: PLATFORMS.meetup, href: e.url, label, srOnly: sr(label, PLATFORMS.meetup, cta), cta, perDate: true });
    }
  } else if (urls?.meetupGroup) {
    // The hole is a named state, not a blank (DESIGN.md "States"): the date has no page yet, so the path is
    // the group's join page. The visible label is the platform; the word "group" — the thing the click
    // enrols you in — rides in the accessible name (S195, D590).
    const label = PLATFORMS.meetup;
    const cta = ctaIdFor(PLATFORMS.meetup);
    destinations.push({ platform: PLATFORMS.meetup, href: joinUrl(urls), label, srOnly: sr(label, PLATFORMS.meetup, cta), cta, perDate: false });
  }

  if (discordMatching.length) {
    for (const e of discordMatching) {
      const label = discordMatching.length === 1 ? PLATFORMS.discord : e.title || PLATFORMS.discord;
      const cta = ctaIdFor(PLATFORMS.discord, true);
      destinations.push({ platform: PLATFORMS.discord, href: e.url, label, srOnly: sr(label, PLATFORMS.discord, cta), cta, perDate: true });
    }
  } else if (urls?.discordInvite) {
    const label = PLATFORMS.discord;
    const cta = ctaIdFor(PLATFORMS.discord);
    destinations.push({ platform: PLATFORMS.discord, href: urls.discordInvite, label, srOnly: sr(label, PLATFORMS.discord, cta), cta, perDate: false });
  }

  if (urls?.facebookGroup) {
    const label = PLATFORMS.facebook;
    const cta = ctaIdFor(PLATFORMS.facebook);
    destinations.push({ platform: PLATFORMS.facebook, href: urls.facebookGroup, label, srOnly: sr(label, PLATFORMS.facebook, cta), cta, perDate: false });
  }

  return {
    date,
    hour,
    state: stateFor(matching, discordMatching),
    meetup: matching,
    discord: discordMatching,
    otherOnDate: onDate.length - matching.length,
    destinations,
    eventPage: ownPage,
    note: noteFor(matching, onDate, discordMatching, ownPage),
  };
};

/** Every way out of one printed date, in the order the row paints it.
 *
 *  MS76 (round 6, F3, ruling S179, decision D575): a row's first exit is **the date's own page on the club's own
 *  calendar**, taken from the record the row came from (`sourceEventPage`), and the resolver's per-date platform
 *  half follows it. Before this round every row on `/dates` pointed at the same two club-wide group pages, so the
 *  page's claim that each date links to its sign-up page was false on the artifact and no gate could see it.
 *
 *  This is a function and not a line in `EventRow.astro` for the same reason `splitPaths` is one: the row, the
 *  hero card and `scripts/check-rsvp-page.mjs` all read one call, so a component cannot invent an exit the
 *  resolver never produced (**D264**). The calendar page is deliberately **not** pushed into `destinations`:
 *  `destinations` is the list of *platform* sign-up paths, and the club's own calendar is not a platform a visitor
 *  joins — `check:rsvp-page`'s cluster rules count `data-rsvp-platform` anchors, and folding this one in would
 *  make a club route look like a standing platform link.
 */
export const rowExits = (paths, urls = {}) => {
  const page = paths.eventPage ?? sourceEventPage({ url: paths.eventPage });
  const exits = [];
  // Round 21 §1 (the operator's letter of 2026-12-17): a row's link is THE rsvp for that date, and when the
  // build holds the date's own Meetup sign-up page (`EVENT_PAGES.meetup`, matched on date + hour), THAT is the
  // row's rsvp — the letter's "RSVP on Meetup" replaces the calendar exit on rows that have one (the word
  // "calendar" leaves this site's copy, and the row no longer points at the club's own calendar page). The
  // calendar exit stays the fallback for a row with no Meetup page of its own; an absent destination is a
  // named state, never a link to invent.
  const perDateMeetup = paths.destinations.find((d) => d.perDate && d.platform === PLATFORMS.meetup) ?? null;
  if (perDateMeetup) {
    exits.push(perDateMeetup);
  } else if (page) {
    // MS76 (round 6, F12/F4; ruling S179, decision D575): the label carries the ask word. `check:cta-context`
    // `block-names-no-ask` needs one of CALL_TO_ACTION['calendar-event'].asks in the label or its block, and
    // "This date on the club calendar" names a destination without saying what the visitor does there.
    const label = 'See this date on the club calendar';
    exits.push({ href: page, label, srOnly: newTabQualifier(label, 'the club calendar'), cta: 'calendar-event', perDate: true });
  }
  // The per-date exit is already in `exits`; the row half of the resolver's list follows it without it.
  const rowPart = splitPaths(paths, urls).row.filter((d) => d !== perDateMeetup);
  return [...exits, ...rowPart];
};

/** The ways out a **card** paints when the page already carries a control to that date's own page.
 *
 *  MS76 (round 6, F12; ruling **S186**, decision **D581**): the hero card and the hero's primary control sit in
 *  one declared block and both point at the same Mobilizon page - the shout and the quiet line under it are one
 *  ask wearing two weights, which is what `check:primary-action` now names `meeting-block-asks-twice`
 *  @measured 2026-12-05 by `node scripts/check-primary-action.mjs` (1 finding, on `/`). A `/dates` row has no
 *  shout of its own, so a row keeps the calendar exit; the hero does not, because its primary IS that page. The
 *  filter lives here and not in `HeroSection.astro` for the same reason `rowExits` does: the resolver is the only
 *  place that knows which exits are per-date (**D264**).
 */
export const cardExits = (paths, urls = {}) => rowExits(paths, urls).filter((e) => !e.perDate);

/**
 * The platform this visitor last signed up on, remembered in `localStorage` (D281).
 *
 * Why inference instead of a prompt (S022): the operator's ask was "ask the user once which platform they
 * prefer, then store their answer". A prompt is a modal on a page whose whole design is a quiet label
 * (D272), and it asks a question the visitor has already answered by clicking. The click *is* the answer:
 * the first platform a visitor opens on any date is recorded, and every later cluster puts it first. No
 * dialog, no cookie banner, nothing to dismiss, and a visitor who never clicks is shown the canonical order
 * the server painted.
 *
 * `localStorage`, not a cookie: the preference changes nothing the server sends, so a cookie would put a
 * per-request read on a static asset for a decision that only the browser makes. `localStorage` is also
 * the only one of the two that survives in a Cloudflare Pages static response without a Worker touching it.
 *
 * The value is one of `PLATFORMS`' values ('Meetup' / 'Discord' / 'Facebook'). Nothing here is read during
 * the build: `orderByPreference` is called only by the island, in the browser.
 */
export const PREF_KEY = 'matheapolis-rsvp-platform';

/**
 * A stable permutation: the preferred platform first, everything else in the canonical order this function
 * was given. It never drops an entry and never reorders anything else, and it returns the input unchanged
 * when the preference is absent, unknown, or already first — so the server-painted bytes and the hydrated
 * bytes of a first-time visitor are identical (S022, and `check:rsvp-page` asserts the canonical order in
 * the artifact).
 *
 * If the preferred platform is not in this cluster (a date with no Meetup page, for instance), the order is
 * untouched: a preference for a platform this row does not offer is not a reason to shuffle the row.
 */
export const orderByPreference = (destinations, preferred) => {
  if (!preferred) return destinations;
  const i = destinations.findIndex((d) => d.platform === preferred);
  if (i <= 0) return destinations;   // absent (-1) or already first (0): nothing to move
  return [destinations[i], ...destinations.slice(0, i), ...destinations.slice(i + 1)];
};

/** The subset of a cluster that a remembered platform can actually be applied to — used by the gates to
 *  describe what a visitor with a preference sees, without a browser. */
export const preferredFirst = (destinations, preferred) => orderByPreference(destinations, preferred).map((d) => d.platform);

/**
 * The kinds of relationship the club offers, in the order `/join` paints them (S033, D303).
 *
 * A **kind** is the row and a platform is a value inside it. That is the whole reason this is data: a second
 * `rsvp` platform (Eventbrite) or a future dimension for **other groups** the club has a relationship with
 * (MAA/AMS/SIAM) is a row added here plus a stamped URL in `src/config.json`, not a page rewritten. A kind
 * with no configured channel paints nothing — `joinChannels()` simply has fewer rows.
 *
 * The order is canonical and is NOT reordered by the remembered platform: `/join` is the page that explains
 * the choice, so its shape must not change under a returning visitor (D304).
 *
 * Round-6 communication review, `/join`/Revise (D391): the doors now run in **ascending commitment** — a date
 * you have to attend, a conversation you can read without arriving, a feed you can follow without deciding
 * anything. The review's objection was the mirror of this one: the old order opened on the lowest-value action
 * and described the thing the visitor is choosing fourth. `scripts/check-join-page.mjs`'s `join-order` rule
 * reads THIS list, so the gate follows the reordering rather than pinning the old one — a gate pinned to
 * `['social','rsvp','chat']` would have gone red on a copy change that was correct (D264).
 */
export const CHANNEL_KINDS = ['rsvp', 'chat', 'social'];

/** What each kind is, in the visitor's terms. The heading and the one-line answer are copy, so they live
 *  beside the list they describe rather than being re-typed in the page (D118's one-table rule). No cadence
 *  word, no headcount and no promise about a platform the club does not have (D92, D265). */
export const JOIN_KIND_COPY = {
  social: {
    heading: 'Follow the club',
    // Round-8 review (2026-11-18), `/join`/Revise line 44: "A feed you already read, where the club can put
    // a date." → "Two feeds, if you’d rather not use Meetup." The old line assumed the reader had already
    // read a feed, which reads as a shrug; the new one names the choice the reader has.
    // MS48 (S126, D509) re-writes it again, on the reader's own words. The NYC Resistor comparison's Q59
    // (@measured 2026-11-28, docs/nycresistor-comparison-2026-11-28.md §6): "'Follow the club: Two feeds, if
    // you'd rather not use Meetup.' … so I had to ask: is 'Meetup' the real place for dates, with Facebook
    // only as a backup?" A count ("two") plus a qualifier ("rather not") reads as a ranking even though the
    // band deliberately paints all three exits at one weight (S125). The fix names what each platform is
    // FOR, and each half is a claim this tree already carries: the Meetup row's own `gives` clause below says
    // the group is "Where the club announces dates, and keeps the RSVP list" (round-8 line 48, sourced by
    // `src/content.json` membership), and the Facebook row's says "The club's own public Facebook group"
    // (S021, D280). Nothing new is asserted; the ordering is untouched (D304: `/join`'s shape must not move
    // under a returning visitor), and the exit band's markup is byte-unchanged.
    // Round 21 §1 (the operator's letter of 2026-12-17): the kind's line is §1's string, verbatim - the
    // ranking question the round-8 fix answered is answered again in §1's own words, and the two `gives`
    // clauses below (DELETE rows in §1) leave their micro-labels here: the kind's line now carries what each
    // platform is for, and the rows carry no clause of their own.
    line: 'Meetup carries the dates and the RSVP list. Facebook is the public group.',
  },
  rsvp: {
    heading: 'Come to a meeting',
    // Round 21 §1 (the operator's letter of 2026-12-17): §1's card-1 body, verbatim - "RSVP" replaces
    // "sign up", the deck's own word for the action (§1's primary button is "RSVP on Meetup").
    line: 'Pick a date that works and RSVP for that one.',
  },
  chat: {
    heading: 'Talk with us now',
    // MS41 (S090, D467): the clause this row used to print was deleted by the operator on 2026-11-19 (**S079**,
    // **D453**), which left the kind's own line as the only prose around the invite - and "The people, on an ordinary
    // day." never says what the click is for. The added clause is not a new claim: `src/lib/rsvp.mjs:276` already
    // calls the invite "the club’s server", the URL in `src/config.json` is a `discord.com/invite/...` code, and
    // Discord's own Invite Object is "a code that when used, adds a user to a guild" @retrieved 2026-11-20 from
    // https://discord.com/developers/docs/resources/invite. Naming the **server** is the half the research bought,
    // and this line is the block `scripts/check-cta-context.mjs` reads for the row that has no clause of its own.
    // Wording is a delegate draft and is on the operator's ToDo (`.notes/NEXT.md`) with the specimen.
    // MS48 (S126, D509): "people" → "conversation", the same word the `noSyllabus` slot uses ("the
    // conversation runs in the club's chat", operator grant 2026-11-27), so the line names what the click is
    // for instead of describing a crowd. Q51 in the comparison asks which platform answers "has a date
    // changed?" - this line answers the other half: the talking is here, the dates are on /dates.
    // Round 21 §1 (the operator's letter of 2026-12-17): §1's card-2 row is a KEEP whose bytes carry the
    // deck's straight apostrophe (§1 is the final string; the tree's curly one goes).
    line: 'The conversation, on an ordinary day, in the club\'s own Discord server.',
  },
};

/**
 * The `joinChannels()` rows: what a visitor is choosing on `/join`, one row per channel, grouped by kind.
 *
 * Each row is `{kind, platform, href, label, srOnly, gives, external}`:
 *   - `kind`   — one of `CHANNEL_KINDS`; the page paints one group per kind that has a row.
 *   - `platform` — the platform that DELIVERS the channel today (`PLATFORMS`), so a renamed platform is a
 *                one-line change here instead of a string in a page.
 *   - `href`   — an external URL for a platform channel, or the club's own route for the `rsvp` kind, whose
 *                per-date pages belong to `signUpPaths()`. `external` says which, so a gate knows whether to
 *                apply `LINK_SHAPES` and the stamp rule or the emitted-route rule.
 *   - `label`  — the visible string; it names the platform and the verb (D273).
 *   - `srOnly` — derived from the label by `newTabQualifier()` (S041), never written by hand: the mode of
 *                opening for a link that leaves the site. Null for an internal route, because a
 *                visitor can go back from it.
 *   - `gives`  — one clause of what the visitor gets. Every non-empty one of these is a claim with a source:
 *                Meetup's group is "the club's list of members" (`src/content.json` membership.value), and
 *                Facebook's group is public at the URL the operator named (S021/D280). **The Discord row carries
 *                no clause** (S079/D453, S082/D454): the two sentences that carried one — `/join`'s "The
 *                conversation that runs between meetings." and the hero's "Most of the arguing happens in the chat
 *                between meetings." — were both deleted by the operator on 2026-11-19, and neither has a slot
 *                behind it. An empty `gives` paints no `<p>`; `check:join-page` compares the row's last `<p>`
 *                against the resolver, so an empty clause is a byte-comparison, not a skip.
 *
 * A platform whose config URL is empty is omitted rather than painted as a dead link — `src/config.json`'s
 * rule is that an empty entry is an unchosen platform, and `SignUpLinks.astro` already treats it that way.
 */
export const joinChannels = (urls = {}) => {
  const external = (u) => String(u ?? '').trim();
  const rows = [
    {
      kind: 'social',
      platform: PLATFORMS.meetup,
      href: external(urls.meetupGroup),
      external: true,
      label: 'Join the Meetup group',
      cta: ctaIdFor(PLATFORMS.meetup),
      // srOnly is derived below, not written here: one derivation, so no row can carry a hand-typed suffix
      // Round-8 review (2026-11-18), `/join`/Revise line 48: "The club's member list, and where a date gets
      // announced." → "Where the club announces dates, and keeps the RSVP list." The old clause led on the
      // member list, which made `/join` contradict home's "Free. No membership needed" — a visitor reading
      // both inferred a membership after all (the letter's Frame consistency row). Leading on the announcement
      // keeps both claims true at once. `check:join` compares this clause with the painted bytes byte for byte,
      // so the clause and the page it describes change in one edit; the source behind each half is unchanged
      // (the group is the club's list of members, and a date gets announced on it — `src/content.json` membership).
      // Round 21 §1 (the operator's letter of 2026-12-17): DELETE row - the micro-label leaves the row; the
      // kind's line ("Meetup carries the dates and the RSVP list. Facebook is the public group.") now carries
      // what each platform is for, in §1's own words, once per kind instead of once per row.
      gives: '',
    },
    {
      kind: 'social',
      platform: PLATFORMS.facebook,
      href: external(urls.facebookGroup),
      external: true,
      label: 'Join the Facebook group',
      cta: ctaIdFor(PLATFORMS.facebook),
      // derived, see below
      // "group", not "page": FACEBOOK_GROUP_URL_SHAPE rejects a page URL, so the noun must not promise one. The
      // clause states only what S021/D280 records - the operator named this group and it is public - because the
      // earlier draft ("where what gets posted here also gets posted") was a cross-posting claim with no source
      // behind it (2026-11-14 audit).
      // Round 21 §1 (the operator's letter of 2026-12-17): DELETE row - same reason as the Meetup row above:
      // the kind's line carries the claim once, in §1's words.
      gives: '',
    },
    {
      kind: 'rsvp',
      platform: PLATFORMS.meetup,
      href: '/dates',
      external: false,
      label: 'See the dates',
      cta: 'dates-page',
      // internal route: no suffix (derived below from `external`)
      // The platform is named in the visible clause, not just in `data-join-platform`: the row's destination is
      // the club's own /dates (the route moved from `/schedule` under D373), so the label must not promise a new site - but the visitor is still choosing a
      // platform, and a kind that never says which one delivers it leaves the reader to find out after the click
      // (the 2026-11-14 audit's objection; `check:join` now requires the platform's name in every row's text).
      // Nothing per-date here. `signUpPaths()` has three states - a Meetup page, a chat page, or nothing yet - and
      // it falls back to the group's join page when the club has posted none, so any claim of the form "each
      // meeting has a Meetup page" is a claim this module cannot keep and that page can disprove (2026-11-14
      // audit, twice). What IS provable is what the schedule carries, which is also what the row sends you to:
      // every date, and whatever the club has posted for it. It still names the platform, so the reader knows
      // what they are choosing, and `check:join` compares this clause with the painted bytes byte for byte.
      // Round-6 review (2026-11-16), `/join`/Revise terminology: the site called this page `the schedule`
      // here while the nav chip said `Dates`, which is the alias D309 forbids on the four navigated surfaces
      // wearing into prose. The word is now the nav's own word (D386); `check:join` compares this clause with
      // the painted bytes byte for byte, so the clause and the page it describes change in one edit.
      // Round-7 review (2026-11-18), `/join`/Remove: the last four words of that clause are deleted. The clause
      // promised an empty state - "or nothing yet" - that the page it describes never shows: measured on that
      // build, all **5** rows printed on `/dates` carried exactly one anchor each, a `meetup.com` event URL, so
      // a reader following this sentence to `/dates` finds no row in the state the sentence names. The resolver's
      // third state is still real code (`signUpPaths()` falls back to the group page), which is why the claim is
      // deleted rather than the state, and why D273's objection above stays true. The surviving two-item list gets
      // its conjunction ("or the chat") - a copy edit the letter did not ask for, recorded as such in the reply
      // doc so the next session knows the sentence is not the letter's words verbatim.
      // Round 18 (letter 2026-12-12, operator-forwarded; `/join` manifest) deleted this clause — it was one of
      // the three "see the dates" affordances on the page, and the letter's reason is factual: the sentence
      // describes `/dates` as linking to "a Meetup page or the chat", but the rows on `/dates` link to each
      // date's own calendar page (a Mobilizon event URL @measured 2026-12-13 off the rendered page) — it
      // describes a page that links to neither.
      // The deletion is NOT shipped this round, and this is the record of why: the clause is the only visible
      // place the rsvp row names its platform, and S033's visibility rule (`check:join` 1b, 2026-11-14 audit:
      // the row shipped with `data-join-platform="Meetup"` and the words "See the dates" beside it) fails a row
      // whose text never says which platform delivers it. The letter sanctions the deletion (§7's one copy
      // exception) and S033 is a standing operator-routed gate; the two cannot both hold, and the round's
      // acceptance requires `npm run verify` green. The clause is restored verbatim — existing copy, not new —
      // and the item goes to the operator with the options and a recommendation in the session report: (a) keep
      // it restored until a truthful platform-naming clause is authored, (b) keep the deletion and amend S033's
      // rule under the operator's ruling, (c) author a replacement clause (new copy — the operator's letter).
      // Index row I31 stays `shipped` while the clause ships (S141: the record and the sentence move together).
      // Round 19 (§4, letter 2026-12-14) is the operator's ruling on that item: option (c) — author the
      // replacement clause. The false tail ("a Meetup page or the chat") is gone: the rows on /dates link to
      // each date's own calendar page, a Mobilizon event URL (@measured 2026-12-13, and again off the tip
      // build's .design/rendered/dates.html). The clause states the /dates sentence's fact — every date has
      // its own sign-up page on the club calendar — in the clause's OWN words, not I21's needle verbatim:
      // check:claim-link pairs the claim needle with dated rows WITHIN one page, and /join paints no rows,
      // so the verbatim needle would fail claim-without-rows on this page — the needle is /dates's property,
      // and this gate is not amended to move a copy edit through (round 19's whole point). Still names
      // Meetup, so S033's visibility rule (check:join-page 1b) keeps passing. The opening is I31's needle
      // verbatim, so the index row's evidence does not move; the announcement half is sourced by the Meetup
      // group row's own clause and the record above ("a date gets announced on it").
      // Round 21 §1 (the operator's letter of 2026-12-17): DELETE row - the footnote is banned copy ("The
      // dates page lists each date…" is on §1's banned list, and the claim it carries - every date has its
      // own sign-up page on the club calendar - is false under the new row link: the rows now carry the
      // date's own Meetup page, and §1 removes the word "calendar" from this site's copy). The S033
      // collision it records is resolved the other way this round: §1 postdates the letter that restored the
      // clause, and the letter is the later operator word, so the deletion ships and `check:join-page`'s
      // 1b rule (join-row-names-platform) goes red on it as a documented carry - the gate is
      // operator-routed, only the operator can amend it, and the session report carries the options with a
      // recommendation. The clause does not come back.
      gives: '',
    },
    {
      kind: 'chat',
      platform: PLATFORMS.discord,
      href: external(urls.discordInvite),
      external: true,
      label: 'Join the chat on Discord',
      cta: ctaIdFor(PLATFORMS.discord),
      // The clause this row used to print — "The conversation that runs between meetings." — was deleted on the
      // operator's word 2026-11-19 (**S079**, **D453**): it was one of the four sentences
      // `npm run check:copy-contract --print-hollow` had on the worklist, and the author ruled all four go. The key
      // stays with an empty string rather than disappearing: `check:join-page`'s `join-gives-mismatch` compares the
      // row's last painted `<p>` with `String(w.gives ?? '')`, and `join.astro` paints no `<p>` at all when the
      // clause is empty, so both sides of that comparison are '' — the same record either way (D453).
      gives: '',
    },
  ];
  // Canonical order: the kinds in `CHANNEL_KINDS` order, and within a kind the order above. Sorting is
  // stable on purpose — a page whose rows move between builds is a page `check:rsvp-page`-style gates cannot
  // compare against the resolver.
  const order = (c) => CHANNEL_KINDS.indexOf(c.kind);
  return rows
    .filter((c) => c.href)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => order(a.c) - order(b.c) || a.i - b.i)
    .map(({ c }) => ({ ...c, srOnly: c.external ? newTabQualifier(c.label, c.platform) : null }));
};

/** The kinds that actually have a channel, in canonical order — what the page paints headings for. */
export const paintedKinds = (channels = []) => CHANNEL_KINDS.filter((k) => channels.some((c) => c.kind === k));
