#!/usr/bin/env node
// check:join — the `/join` page prints exactly the channels the resolver says the club has, names each one
// in visible words, and prints no date.
//
//   npm run check:join            # over the built dist/client/join/index.html
//   npm run check:join:selftest   # plant each defect, require each to FAIL (D118)
//
// Why this gate exists (S033, D303, D304). `/join` is the one page the homepage's single action lands on, and
// its whole value is that the list of ways in is true: every row a channel the club actually has, at a URL
// whose platform shape is right and whose verification stamp is young, with a group heading only for a kind
// that has a row. That is a promise about a site this club does not control, which is the class
// `check:rsvp` (D272) and `check:rsvp-page` (D272/D273) already guard on the dated surfaces — this is the
// same rule on the one page that is not dated.
//
// What it does NOT do: it does not check the copy of the page's prose sections, does not read the schedule,
// and does not touch the network. `check:content` owns what the page *says*; this owns what it *links to*.
// The URLs and the stamps come from `src/config.json` and the list from `src/lib/rsvp.mjs` (via
// `joinChannels()`), so there is no second copy of either here — a gate that re-typed the platform list
// would be the drift it exists to catch (D264).
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  CHANNEL_KINDS, LINK_KEYS, LINK_SHAPES, LINK_STAMP_DAYS, PLATFORMS, PROBE_BLIND_KEYS,
  joinChannels, paintedKinds,
} from '../src/lib/rsvp.mjs';
import { pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};

const DIST_ARG = argOne('--dist', 'dist/client');
const PAGE = argOne('--page', pageFile('/join', resolve(DIST_ARG)) ?? 'dist/client/join/index.html');
const CONFIG = argOne('--config', 'src/config.json');
const DIST = DIST_ARG;

/** A join row, with the five things a gate can compare to the resolver: its kind, its platform, its href, the
 *  text of its control, and the clause printed under it. Round 18 §2 (letter 2026-12-12) deleted the row's
 *  wrapper div — it was a two-child container and card 3's wrappers measured an unnamed start at 1194 — so
 *  a row is now the anchor carrying `data-join-row` plus the `<p>` clause that follows it, if the resolver
 *  carries one (round 9 §6 moved the rows out of `<ul>`/`<li>` into the three door cards because a
 *  single-item `<ul>` was the defect the composition brief names). The handle is part of the interface
 *  (D173), so the row moves with the composition and the gate reads the handle, not the tag (D264): the
 *  match is the anchor and its optional following clause, and a row whose clause the resolver does not have
 *  fails the text comparison loudly rather than silently. */
const ANCHOR_RE = /<a\b([^>]*\bdata-join-kind="([a-z]+)"[^>]*)>([\s\S]*?)<\/a>/;
const ROW_RE = /<a\b[^>]*\bdata-join-row\b[^>]*>[\s\S]*?<\/a>(?:\s*<p\b[^>]*>[\s\S]*?<\/p>)?/g;
const PARA_RE = /<p\b[^>]*>([\s\S]*?)<\/p>/g;
const attr = (attrs, name) => new RegExp(`${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;
const text = (html) =>
  html
    .replace(/<[^>]*>/g, '')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** What a sighted reader sees: comments and scripts removed, then tags. The design comments in `Layout.astro`
 *  carry dates and a `@measured` stamp, and they are not painted, so a date rule that read the raw file would
 *  fail every page whose shell is documented. */
export const visibleText = (html) =>
  text(html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script\b[\s\S]*?<\/script>/gi, ' '));

/** A date a visitor could read: a month-and-day, an ISO date, or a numeric slash date. Weekdays are excluded on
 *  purpose - "an ordinary Saturday" is a sentence, not a schedule. */
const DATE_RE =
  /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/i;

/** The footer rebuild key, removed from the page text before the date scan (MS49, S128, D511), through the
 * one helper both the gate and its selftest use - a rule whose exemption is applied in one place and tested
 * in another is a rule nobody can trust (D471). */
const FRESHNESS_KEY = /<p[^>]*data-freshness-note[\s\S]*?<\/p>/g;
/** The ruled band's exemption strip. Round 10 D2 (critique 2026-12-09, S222/D622) landed the band as
 *  `Meeting.astro`, a NESTED tree — a stamp-and-facts grid inside the band element — so the old
 *  non-greedy regex (which assumed `NextMeetingBand.astro` painted no nested `<div>`) would stop at the
 *  first `</div>` and leave the band's own sr-only date behind as a finding: the exemption would fail
 *  toward the finding, the direction D471 chose, but it would fail on correct markup. The scanner counts
 *  `<div`/`</div>` from the band's opening tag to its matching close, so the exemption is the whole
 *  element and nothing else; a date OUTSIDE the band is still `join-date-painted` (the exemption is on
 *  the element, not on the word). The selftest plants both halves — the nested band exempt, the outside
 *  date red — and an unbalanced band is left IN the text rather than stripped past its end. */
const stripBand = (html) => {
  const OPEN = /<div\b[^>]*data-surface="meeting"[^>]*>/g;
  const parts = [];
  let last = 0;
  let m;
  while ((m = OPEN.exec(html)) !== null) {
    let depth = 1;
    const tagRe = /<div\b|<\/div>/g;
    tagRe.lastIndex = m.index + m[0].length;
    let t;
    let end = -1;
    while ((t = tagRe.exec(html)) !== null) {
      if (t[0] === '</div>') { depth--; if (depth === 0) { end = t.index + t[0].length; break; } }
      else depth++;
    }
    if (end === -1) continue; // unbalanced: leave the band in the text, toward the finding
    parts.push(html.slice(last, m.index), ' ');
    last = end;
  }
  parts.push(html.slice(last));
  return parts.join('');
};
const pageTextOf = (html) => visibleText(stripBand(html.replace(FRESHNESS_KEY, ' ')));
/** Round 9 §4 (composition brief 2026-12-09, operator-confirmed): the tonal band is the ONE date this
 * page may print - the next date, its venue and one accent-on-ink control, the D89 band used as the
 * anchor it was reserved to be. `/join` joined `check:dated-surfaces`' RULED map for it in the same
 * round, and `Meeting.astro` is the one component that paints it, from the same
 * `headlineMeeting` call the hero makes. The exemption is on the element, not on the word (the same
 * shape MS49's rebuild-key exemption has): a date OUTSIDE the band is still `join-date-painted`, and
 * the strip is a balanced scanner (`stripBand`) because round 10 D2's band is a nested tree — if a band
 * ever lands here unbalanced the under-strip fails toward the finding, not away
 * from it (D471: a silent exemption is a rule that stopped being tested). */

/** A JSON file this gate cannot work without, read with its reason attached: a missing or malformed artifact
 *  says which file and why in one line instead of dying on a stack trace. This is the `readJson(path, why)`
 *  shape the 2026-11-13 report recommended for D288's parked `unchecked-throwing-call-js` class, so this gate
 *  does not grow that count by one. */
const readJson = (path, why) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (err) {
    console.error(`check:join: cannot read ${path} (${why}) — ${err.message}`);
    process.exit(1);
  }
};

const platformKey = (platform) => Object.keys(PLATFORMS).find((k) => PLATFORMS[k] === platform) ?? null;
const daysBetween = (a, b) => Math.round((a - b) / 86_400_000);
const parseDay = (s) => {
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) ? t : NaN;
};

/** The one deck-ruled row (round 21 §1, the operator's letter 2026-12-17 - their final word on the
 *  /join copy, and it postdates S033). §1 DELETES the Card-1 footnote ("The dates page lists each
 *  date ... the club announces dates on Meetup." - the row's only Meetup mention, and the source of
 *  the banned string "The dates page lists each date") and KEEPS the button "See the dates" beside a
 *  body ("Pick a date that works and RSVP for that one.") that names no platform. Rule 1b yields to
 *  that explicit ruling for THIS row alone: every other row still names its delivering platform, and
 *  a row that drops the platform for any other reason still fails. Meetup stays visible on the page
 *  in Card 3's body ("Meetup carries the dates and the RSVP list."), so the kind's platform has moved
 *  off the rsvp row by the operator's own hand, not been dropped. The exemption is keyed on the row's
 *  resolver identity, so a resolver change that re-points or re-labels it re-surfaces the rule. */
const DECK_RULLED_ROWS = new Set(['rsvp/Meetup']);

/** Every channel the page paints, in document order. */
export const paintedChannels = (html) => {
  const out = [];
  for (const block of html.matchAll(ROW_RE)) {
    const inner = block[0];
    const a = ANCHOR_RE.exec(inner);
    if (!a) continue;
    const gives = [...inner.matchAll(PARA_RE)].map((m) => text(m[1])).pop() ?? '';
    out.push({
      kind: a[2],
      platform: attr(a[1], 'data-join-platform'),
      href: attr(a[1], 'href'),
      text: text(a[3]),
      gives,
    });
  }
  return out;
};

/** The headings the page paints for a kind. A group with no row must paint none, or the page promises a
 *  kind of joining the club does not have (D303). Round 9 §6 (composition brief 2026-12-09) moved the kind
 *  headings from page sections (h2) to card heads (h3) inside the "Three ways in" cluster — the id `join-<kind>`
 *  is the handle (D173), and a handle is read wherever the composition puts it, so the reader takes h2 or h3.
 *  The id match is the resolver's own kind list, not any `join-<word>`: the cluster's heading carries an id
 *  that is not a kind, and a gate that priced every `join-` id as a kind group would fail the composition
 *  the brief asked for. An invented kind is still caught — by the rule above, which reads the headings the
 *  resolver's list rejects, and by `join-channel-invented` on the rows. */
export const paintedKindHeadings = (html) =>
  [...html.matchAll(new RegExp(`<h[23]\\b[^>]*\\bid="join-(${CHANNEL_KINDS.join('|')})"`, 'g'))].map((m) => m[1]);

/**
 * The findings. `painted` and `headings` are what the artifact contains; the resolver and the config are
 * what it should contain. Pure, so the selftest can plant into it without a build or a network.
 */
export const joinFindings = (painted, headings, urls = {}, { today = new Date(), pagePath = PAGE, dist = DIST, pageText = null } = {}) => {
  const fails = [];
  const expect = joinChannels(urls);
  const fail = (rule, detail) => fails.push({ rule, file: pagePath, detail });

  // 1. Every expected row is painted, in the resolver's order, with its href and its text.
  const got = painted;
  const want = expect;
  for (const w of want) {
    const g = got.find((c) => c.kind === w.kind && c.platform === w.platform && c.href === w.href);
    if (!g) {
      fail('join-channel-missing', `the resolver has a ${w.kind}/${w.platform} channel at ${w.href} and the page does not paint it (S033, D303)`);
      continue;
    }
    const wantText = text(`${w.label}${w.srOnly ?? ''}`);
    if (g.text !== wantText) {
      fail('join-label-mismatch', `${w.kind}/${w.platform} paints "${g.text}" but the resolver's label is "${wantText}" (D273: the resolved label is the painted label, and the gate compares bytes)`);
    }
    // The clause under the control is a claim, not decoration: it is compared with the resolver's own `gives`, so a
    // page cannot print a promise the resolver does not make, and the resolver cannot be edited into a false claim
    // without this gate going red on the same branch (2026-11-14 audit: the gate compared labels only).
    const wantGives = text(String(w.gives ?? ''));
    if ((g.gives ?? '') !== wantGives) {
      fail('join-gives-mismatch', `${w.kind}/${w.platform} paints "${g.gives ?? ''}" under its control but the resolver's clause is "${wantGives}" — every painted claim comes from joinChannels(), and this gate compares the bytes`);
    }
  }
  for (const g of got) {
    if (!want.some((w) => w.kind === g.kind && w.platform === g.platform && w.href === g.href)) {
      fail('join-channel-invented', `the page paints a ${g.kind}/${g.platform} channel at ${g.href} that the resolver does not have — a link the config never declared`);
    }
  }

  // 1b. Every row NAMES the platform that delivers it, in text a reader or a screen reader hears. The attribute
  // alone is machine-readable, which is exactly the failure this rule exists for: the rsvp row shipped with
  // `data-join-platform="Meetup"` and the words "See the dates" beside it (2026-11-14 audit).
  // The one exception is the deck-ruled row (DECK_RULLED_ROWS, round 21 §1): §1 deletes the rsvp row's
  // only Meetup mention and keeps "See the dates", so the operator's later letter rules this row's words
  // and the rule yields for it alone. Every other row still names its platform, and a row that drops it
  // for any other reason still fails here.
  for (const w of want) {
    const g = got.find((c) => c.kind === w.kind && c.platform === w.platform && c.href === w.href);
    if (!g) continue;
    if (DECK_RULLED_ROWS.has(`${w.kind}/${w.platform}`)) continue;
    const words = `${g.text} ${g.gives ?? ''}`.trim();
    if (!words.toLowerCase().includes(String(w.platform).toLowerCase())) {
      fail('join-row-names-platform', `the ${w.kind}/${w.platform} row prints "${words}" and never names ${w.platform} — the platform that delivers a kind has to be visible, not only in data-join-platform (S033)`);
    }
  }

  // 1c. The page prints no date OUTSIDE its ruled tonal band. `/dates` is the surface that does (D218 made
  // it the page of record, and it was `/schedule` until D373 moved the route on 2026-11-16), and a second copy
  // of a date is a copy that can be stale while the schedule beside it is right.
  // MS49 (S128, D511) exempts exactly one element: the footer's rebuild key, `<p data-freshness-note>`,
  // whose date is the day the artifact was built - a fact about the file, not a meeting, and a fact
  // `check:freshness` already holds to a real, non-future `data-generated-on` value.
  // Round 9 §4 (composition brief 2026-12-09, operator-confirmed) exempts a second element: the tonal band
  // `<div data-surface="meeting">`, the D89 anchor carrying the next date, its venue and one
  // accent-on-ink control - ruled onto `check:dated-surfaces`' list in the same round, computed by the
  // hero's own `headlineMeeting` call, and held to the record by `check:freshness`'s date-claim pair.
  // A date painted anywhere else on the page is still a finding; the exemptions are on the element, not on
  // the word.
  if (pageText) {
    const m = DATE_RE.exec(pageText);
    if (m)       fail('join-date-painted', `/join paints the date "${m[0]}" — /dates is where dates live (D218's page of record, renamed by D373); a join page that repeats one goes stale on its own`);
  }
  const order = (list) => list.map((c) => `${c.kind}/${c.platform}`).join(',');
  if (got.length && order(got) !== order(want.filter((w) => got.some((g) => g.kind === w.kind && g.platform === w.platform && g.href === w.href)))) {
    fail('join-order', `the page paints ${order(got)} — the resolver's canonical order is ${order(want)} (D304: the page's shape is the explanation, so a returning visitor must see the same order)`);
  }

  // 2. Kinds: known, and a heading only where a row exists.
  for (const k of headings) {
    if (!CHANNEL_KINDS.includes(k)) fail('join-unknown-kind', `the page paints a group heading for the kind "${k}", which is not in CHANNEL_KINDS (${CHANNEL_KINDS.join(', ')})`);
    if (!paintedKinds(expect).includes(k)) fail('join-empty-kind-heading', `the page paints a "${k}" group with no channel in it — a heading that promises a kind of joining the club does not have`);
  }
  for (const k of paintedKinds(expect)) {
    if (!headings.includes(k)) fail('join-kind-heading-missing', `the resolver has a ${k} channel and the page paints no group heading for it`);
  }

  // 3. Each row's destination is what its platform can be, and its stamp is young.
  const verified = urls?._verified ?? {};
  for (const c of expect) {
    if (!c.external) {
      const route = c.href.replace(/^\//, '').replace(/\/$/, '') || '/';
      const file = pageFile(route, dist);
      if (!file || !existsSync(file)) fail('join-internal-route-missing', `the ${c.kind} row points at ${c.href} and nothing answers it: no emitted file and no render snapshot (D117: a path needs a page, ADR-0012: a rendered route needs a snapshot)`);
      continue;
    }
    const key = platformKey(c.platform);
    const shape = LINK_SHAPES?.[key];
    if (shape && !shape.test(c.href)) {
      fail('join-url-shape', `the ${key} row points at ${c.href}, which is not the shape ${key} URLs can have (${shape})`);
    }
    const stamp = verified?.[LINK_KEYS[key]];
    if (!stamp) {
      fail('join-stamp-missing', `the ${key} row has no verification stamp in src/config.json _verified.${LINK_KEYS[key]} — a printed URL is a promise nobody has checked (D272)`);
      continue;
    }
    const age = daysBetween(today, new Date(parseDay(stamp.verifiedAt ?? stamp.confirmedAt ?? '')));
    if (!Number.isFinite(age) || age > LINK_STAMP_DAYS) {
      fail('join-stamp-stale', `the ${key} row's stamp is ${Number.isFinite(age) ? `${age} days old` : 'undated'} (${stamp.verifiedAt ?? stamp.confirmedAt ?? 'none'}) — the limit is ${LINK_STAMP_DAYS} days (D151/D272)`);
    }
    if (PROBE_BLIND_KEYS.has(LINK_KEYS[key])) {
      if (!stamp.confirmedBy || !stamp.confirmedAt) {
        fail('join-blind-link-unconfirmed', `${key} cannot be probed from this rig, so its evidence is a named human confirmation — the stamp has no confirmedBy/confirmedAt (S021, D280)`);
      } else {
        const cAge = daysBetween(today, new Date(parseDay(stamp.confirmedAt)));
        if (!Number.isFinite(cAge) || cAge > LINK_STAMP_DAYS) fail('join-blind-link-stale', `${key}'s human confirmation is ${cAge} days old; the limit is ${LINK_STAMP_DAYS} (S021, D280)`);
      }
    } else if (/^[45]\d\d$/.test(String(stamp.status ?? '200'))) {
      fail('join-stamp-status', `${key}'s last probe answered ${stamp.status} — a printed URL that did not answer is not a path out`);
    }
  }
  return fails;
};

// ------------------------------------------------------------------ selftest

if (selftest) {
  const FIX = resolve('.design', 'tmp-join-page');
  rmSync(FIX, { recursive: true, force: true });
  // The fixture's build tree must emit the routes the live resolver actually points at: the rsvp
  // channel's href is D373's `/dates` now, so a fixture that ships only `schedule/` reports the
  // live route as missing and every case fails for the wrong reason (D155's rule, fixtures again).
  mkdirSync(resolve(FIX, 'dates'), { recursive: true });
  writeFileSync(resolve(FIX, 'dates', 'index.html'), '<html><body>fixture</body></html>');

  const urls = {
    meetupGroup: 'https://www.meetup.com/minneapolis-mathematics-book-club',
    discordInvite: 'https://discord.com/invite/wx5S7YJSkU',
    facebookGroup: 'https://www.facebook.com/groups/matheapolis',
    _verified: {
      meetupGroup: { status: 200, verifiedAt: '2026-11-10' },
      discordInvite: { status: 200, verifiedAt: '2026-11-10' },
      facebookGroup: { status: 400, verifiedAt: '2026-11-11', confirmedBy: 'operator', confirmedAt: '2026-11-11' },
    },
  };
  const today = new Date('2026-11-13T00:00:00Z');
  const opts = { today, pagePath: `${FIX}/join/index.html`, dist: FIX };
  // Derived from the resolver rather than typed out: a fixture that hard-codes a clause stops matching the
  // resolver the day the resolver changes, and then the clean control fails for the wrong reason. These are the
  // bytes `joinChannels()` says the page should paint.
  const good = joinChannels(urls).map((c) => ({
    kind: c.kind,
    platform: c.platform,
    href: c.href,
    text: `${c.label}${c.srOnly ?? ''}`,
    gives: c.gives,
  }));
  const goodHeadings = ['social', 'rsvp', 'chat'];
  const cases = [
    { name: 'clean control', painted: good, headings: goodHeadings, urls, want: [] },
    { name: 'a channel the resolver has and the page dropped', painted: good.filter((c) => c.kind !== 'chat'), headings: ['social', 'rsvp'], urls, want: ['join-channel-missing', 'join-kind-heading-missing'] },
    { name: 'a channel the page invented', painted: [...good, { kind: 'social', platform: 'Mobilizon', href: 'https://example.org/group', text: 'Join on Mobilizon' }], headings: goodHeadings, urls, want: ['join-channel-invented', 'join-order'] },
    { name: 'a reworded label', painted: good.map((c) => (c.kind === 'rsvp' ? { ...c, text: 'Look at the dates' } : c)), headings: goodHeadings, urls, want: ['join-label-mismatch'] },
    { name: 'an unknown kind', painted: good, headings: [...goodHeadings, 'society'], urls, want: ['join-unknown-kind', 'join-empty-kind-heading'] },
    { name: 'a row dropped but its heading kept', painted: good.filter((c) => c.kind !== 'chat'), headings: [...goodHeadings], urls, want: ['join-channel-missing'] },
    { name: 'a stale stamp', painted: good, headings: goodHeadings, urls: { ...urls, _verified: { ...urls._verified, discordInvite: { status: 200, verifiedAt: '2026-09-01' } } }, want: ['join-stamp-stale'] },
    { name: 'a missing stamp', painted: good, headings: goodHeadings, urls: { ...urls, _verified: { ...urls._verified, discordInvite: undefined } }, want: ['join-stamp-missing'] },
    { name: 'a URL of the wrong shape', painted: good.map((c) => (c.platform === 'Discord' ? { ...c, href: 'https://discord.gg/wx5S7YJSkU' } : c)), headings: goodHeadings, urls, want: ['join-channel-invented', 'join-channel-missing', 'join-order'] },
    { name: 'the order swapped', painted: [good[1], good[0], good[2], good[3]], headings: goodHeadings, urls, want: ['join-order'] },
    { name: 'a route the build does not emit', painted: good.map((c) => (c.kind === 'rsvp' ? { ...c, href: '/when' } : c)), headings: goodHeadings, urls, want: ['join-channel-invented', 'join-channel-missing', 'join-order'] },
    { name: 'a blind link with no human confirmation', painted: good, headings: goodHeadings, urls: { ...urls, _verified: { ...urls._verified, facebookGroup: { status: 400, verifiedAt: '2026-11-11' } } }, want: ['join-blind-link-unconfirmed'] },
    // The two rules the 2026-11-14 audit found missing: the row named its platform only in the attribute, and
    // nothing checked that the page prints no date at all.
    // Re-anchored off the rsvp row: §1 deck-ruled it out of 1b (DECK_RULLED_ROWS), so the planting moves to
    // a row the rule still governs. Dropping the platform word from the social/Facebook row's text is the
    // only lever (every non-ruled label names its platform), so it bundles the label mismatch - both are
    // listed, and the clean control proves the ruled rsvp row ("See the dates") passes 1b.
    { name: 'a row that never names its platform (re-anchored off the §1-ruled rsvp row)', painted: good.map((c) => (c.kind === 'social' && c.platform === 'Facebook' ? { ...c, text: 'Join the group, opens in a new tab' } : c)), headings: goodHeadings, urls, want: ['join-label-mismatch', 'join-row-names-platform'] },
    // The 2026-11-14 audit's first finding: the painted clause was a claim the resolver could disprove, and the gate
    // compared the label only. Replacing one word must now fail. The needle follows the clause - and the old needle
    // 'every date has' died when §1 emptied the rsvp row's clause, so a replace on "" was a silent no-op (the
    // D413 class: an instrument whose needles must still be able to fail, re-anchored in the commit that moved the
    // copy). Painting a clause the resolver does not carry is the failure this planting exists for; the rsvp row is
    // §1-ruled out of 1b, so only the clause comparison fires.
    { name: 'a clause the resolver does not carry', painted: good.map((c) => (c.kind === 'rsvp' ? { ...c, gives: 'Sign-up opens the week before.' } : c)), headings: goodHeadings, urls, want: ['join-gives-mismatch'] },
    { name: 'a date printed on the page', painted: good, headings: goodHeadings, urls, pageText: 'Your first one is Nov 21, at a bakery.', want: ['join-date-painted'] },
    { name: 'a date only in a comment', painted: good, headings: goodHeadings, urls, pageText: visibleText('<!-- measured 2026-11-14 --><p>Your first one is soon.</p>'), want: [] },
    { name: 'the footer rebuild key is not a meeting date', painted: good, headings: goodHeadings, urls, pageText: pageTextOf('<p id="data-note" data-freshness-note>This page was rebuilt on <span data-generated-on="2026-11-29">Nov 29, 2026</span>.</p>'), want: [] },
    { name: 'a meeting date painted beside the rebuild key', painted: good, headings: goodHeadings, urls, pageText: pageTextOf('<p>Your first one is Dec 5.</p><p id="data-note" data-freshness-note>This page was rebuilt on Nov 29, 2026.</p>'), want: ['join-date-painted'] },
    // Round 9 §4: the ruled band's date is the one date this page may print; the same date OUTSIDE the band
    // is still the finding (the exemption is on the element, not on the word). Round 10 D2: the band is a
    // nested tree (`Meeting.astro`), so the clean control plants a date INSIDE a nested div — the old
    // non-greedy strip would have left it behind and failed correct markup.
    { name: 'the ruled band carries the next date', painted: good, headings: goodHeadings, urls, pageText: pageTextOf('<div data-surface="meeting" data-date="2026-12-12"><p class="kicker">Next meeting</p><div class="mt-3 flex"><div aria-hidden="true">Dec</div><div><p><time datetime="2026-12-12"><span class="sr-only">Saturday, December 12 at </span><span>12:00 pm Central</span></time></p><p>Angel Food Bakery</p></div></div><p class="mt-4"><a href="/dates">see the dates</a></p></div>'), want: [] },
    { name: 'the same date outside the band is still a finding', painted: good, headings: goodHeadings, urls, pageText: pageTextOf('<div data-surface="meeting" data-date="2026-12-12"><div><p>Saturday, December 12</p></div></div><p>and again on Dec 5</p>'), want: ['join-date-painted'] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = joinFindings(c.painted, c.headings, c.urls, { ...opts, pageText: c.pageText ?? null }).map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = miss.length === 0 && extra.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(46)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  // The page's own painted bytes must be read by the same parser the selftest plants into: the fixture below
  // is the shape `join.astro` emits (attributes in any order, an sr-only span inside the anchor). Round 9 §6
  // moved the rows to `data-join-row` divs and the kind headings to card h3s; round 18 §2 deleted the row's
  // wrapper div and moved the handle to the anchor — the fixture is the shape the page emits NOW, because a
  // fixture of the old shape would keep the parser honest about a page that no longer ships.
  const fixture = `<h3 id="join-social">Follow</h3><a href="${urls.meetupGroup}" target="_blank" data-join-row data-control="primary" data-join-kind="social" data-join-platform="Meetup">Join the Meetup group<span class="sr-only">, opens in a new tab</span></a><p class="text-body">The club's member list.</p>`;
  const parsed = paintedChannels(fixture);
  const parseOk = parsed.length === 1 && parsed[0].kind === 'social' && parsed[0].platform === 'Meetup' && parsed[0].text === 'Join the Meetup group, opens in a new tab' && parsed[0].gives === "The club's member list.";
  console.log(`${parseOk ? 'ok   parsed' : 'FAIL parsed'}  the parser reads what the page emits   ${JSON.stringify(parsed[0] ?? null)}`);
  if (!parseOk) bad++;
  const headsOk = paintedKindHeadings(fixture).join(',') === 'social';
  console.log(`${headsOk ? 'ok   parsed' : 'FAIL parsed'}  the heading parser reads the group id`);
  if (!headsOk) bad++;
  rmSync(FIX, { recursive: true, force: true });
  console.log(`\ncheck:join selftest — ${cases.length + 2} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------ the real run

if (!existsSync(PAGE)) {
  console.error(`check:join: ${PAGE} missing — this gate reads the artifact a visitor's link lands on, so build first (npm run build).`);
  process.exit(1);
}
const html = readFileSync(PAGE, 'utf8');
const config = readJson(CONFIG, 'the stamped URLs every painted channel must come from');
const fails = joinFindings(paintedChannels(html), paintedKindHeadings(html), config.URLs, { pagePath: PAGE, today: new Date(), pageText: pageTextOf(html) });

const channels = joinChannels(config.URLs);
console.log(`check:join — ${PAGE}`);
console.log(`  ${channels.length} channel(s) in the resolver: ${channels.map((c) => `${c.kind}/${c.platform}`).join(', ')}`);
console.log(`  ${paintedChannels(html).length} painted, ${paintedKindHeadings(html).length} group heading(s): ${paintedKindHeadings(html).join(', ')}`);
for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.detail}`);
console.log(fails.length ? `\n${fails.length} finding(s).` : '\nEvery way in on /join is a channel the resolver has, named in words, at a URL its platform can have, with a stamp inside 60 days; the page prints no date.');
process.exit(fails.length ? 1 : 0);
