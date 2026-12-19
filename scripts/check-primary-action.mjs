#!/usr/bin/env node
// check:primary-action — one page gets one primary call to action, and the meeting block gets one line.
//
//   npm run check:primary-action             # over the built dist/client
//   npm run check:primary-action:selftest    # plant each defect, require each to FAIL
//
// The rule this detector enforces is DESIGN.md's paragraph "**One page, one primary** (MS35, S068)": a built
// page carries **at most one** `data-control="primary"`. The rule is written in DESIGN.md before this gate
// demands it, so this file cites it rather than restating it — including the half of it this gate refuses.
//
// Why this gate exists (2026-11-18, MS35): the fact was kept in prose and in a comment. `src/components/
// Schedule.astro:378` reads "Printing it in the notice too would put two `data-control=\"primary\"` controls
// in one…" — a reader finds it only by opening that file, and nothing fails when someone does it. `check:render`
// measures control heights and the pair of every inset ring; it never counts the roles. The page that painted
// two identical Discord buttons (D437) was fixed by hand; the next one would stay green.
//
// What it enforces:
//   FAIL  primary-doubled — a built page carries more than one `data-control="primary"`. Named with the words
//                          each primary paints and where it points, so the fix is the demotion.
//   FAIL  meeting-block-overloaded — the block that answers "when is the next meeting" (the element declaring
//                          `data-cta-block` with `calendar-event` in it — the hero's block, not the card inside it,
//                          because the card's own controls sit beside the card) paints more than
//                          one primary or more than one secondary control. MS76 (round 6, **F12**, **S186**,
//                          **D581**): the round-6 read counted **five** control-weighted elements stacked on the
//                          fold of `/` @measured 2026-12-05 by `grep -oE 'data-control="[a-z]+"' .design/rendered/index.html | wc -l`; the block that is supposed to answer one question was holding five asks. The fold's geometry is `check:card-size`'s (R4, R5); this rule is about how many asks the block *declares*, which no browser measurement can name.
//   FAIL  meeting-block-asks-twice — one destination painted twice inside the block that declares it: once as
//                          a control, once as a quiet anchor. The shout and the line under it are the same ask
//                          wearing two weights (D229, "said once").
//   FAIL  exit-line-split — a card paints more than one `data-exit-line` element: the ways in are two lines, so
//                          the fold cannot be counted as one (MS76 F12, S186).
//   FAIL  exit-not-on-the-line — a sign-up anchor inside a card that sits outside that card's `data-exit-line`
//                          element, or a card that paints more than one exit line. The ways in are one line
//                          or the fold cannot be counted (MS76 F12, S186). The card's bounded ask is exempt:
//                          a sign-up anchor carrying the EXACT value `data-control="primary"` is the page's
//                          one shout, bounded by pageRoleFindings and blockFindings, not an exit-band link -
//                          round 21 §1's hero primary carries the platform handle because it IS the date's
//                          own door (D173). Same exemption shape as check-rsvp-page's isPrimaryDoor.
//   INFO  the role census — per page: primaries, secondaries, and each primary's words. The secondary count
//                          is PRINTED, NOT BOUNDED, and that is now a ruling rather than a draft marker
//                          (**S196**, **D591**, ratified 2026-12-07): the corpus that proposes "at most two
//                          secondary" is contradicted by our own shipped tree (four secondary roles on `/`, three
//                          on `/join`), so the cap is refused outright — the same class as §1's refusal of
//                          Carbon's carrier count. A gate that failed today's artifact for a foreign number would
//                          be a bar nobody owns. The census is printed so the number is visible if the shape of
//                          the page ever changes.
//
// Deliberately NOT enforced: a cap on secondaries (ruled out, **S196**, **D591**); that every page HAVE a primary — `/chat`, `/dates`
// and `/past` ship none, and a page with no shout is a page, not a defect; that a role match its paint
// (`check:render` reads the fill and the ring off the rendered box, which is where paint is knowable); and any
// claim across pages — the exit band is chrome, so one page's primary being another page's secondary is the
// grammar of a site, not a doubling. Only the region the visitor paints is read: compiled island code inside
// `<script>` carries control strings a page never paints (`check:route-targets` strips the same regions).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const DIST = (() => {
  const i = args.indexOf('--dist');
  return i < 0 ? resolve('dist/client') : args[i + 1];
})();

const markup = (html) => html.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
const visible = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ').replace(/\s+/g, ' ').trim();

/** A control names its role (D140): `data-control="primary"` or `data-control="secondary"`. The tag, the
 *  href and the words are carried so a finding can name the control to demote; "config invalid" does not. */
const CONTROL = /<([a-z][a-z0-9-]*)\b([^>]*\bdata-control="(primary|secondary)")[^>]*>/g;

/** The words inside one control, walking forward with the same tag's nesting counted — a control wraps a
 *  label plus an sr-only qualifier, so the text is not the next chunk of markup. */
function controlText(html, from, tag) {
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = from;
  let depth = 1;
  let end = html.length;
  for (;;) {
    const m = re.exec(html);
    if (!m) break;
    if (m[1] === '/') {
      if (--depth === 0) { end = m.index; break; }
    } else depth++;
  }
  return visible(html.slice(from, end));
}

const hrefOf = (attrs) => {
  const m = attrs.match(/\bhref=(["'])[^"']*\1/);
  return m ? m[0].replace(/^href=(["'])/, '').replace(/["']$/, '') : '';
};

/* ---------------------------------------------------------------- MS76 (round 6, F12): the meeting block
 * MS76 S186 / D581. Three things the fold can only be held by reading the bytes:
 *   1. the block that answers "when is the next meeting" carries ONE shout and ONE pointer;
 *   2. one destination is not painted twice inside the block that declares it;
 *   3. a card's ways in are one line, not two.
 * Each is stated here as a region read off the artifact, because the region is what the visitor sees:
 * `data-surface="next-meeting"` is the handle `check:card-size` measures and `check:dated-surfaces` reads,
 * so this gate and those gates key on the same element (D264, one home per rule).
 */
/** The block that answers "when is the next meeting": a declared context naming `calendar-event` - the id the
 *  resolver gives the date's own page - or the element carrying the no-date state. `check:cta-context` reads the
 *  same declaration, so the block this gate bounds and the block that gate checks are the same element (D264). */
const MEETING_BLOCK = /<(div|section|li|ul|figure)\b[^>]*data-cta-block="([^"]*calendar-event[^"]*)"[^>]*>/g;
const CARD_SURFACE = /<(div|li)\b[^>]*data-event-card[^>]*>/g;
const EXIT_LINE = /<(div|ul|p)\b[^>]*data-exit-line[^>]*>/g;
const CTA_BLOCK = /<(div|section|li|ul|figure)\b[^>]*data-cta-block="([^"]*)"[^>]*>/g;
const SIGN_UP_ANCHOR = /<a\b[^>]*data-rsvp-platform="([^"]*)"[^>]*>/g;

/** The verbatim source of one element, counted by tag depth: nested elements of the same tag included, so a
 *  card inside a block is inside the block. `elementRegion` is what the render gates mean by "the region";
 *  a regex that stops at the first `</div>` reads a hero card as empty (check-rsvp-page.mjs hit exactly that,
 *  its `HERO_RE` comment), and an empty region is a clean region to a naive gate. */
function elementRegion(html, start) {
  const tag = /<([a-z][a-z0-9-]*)/.exec(html.slice(start))?.[1];
  if (!tag) return '';
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = start;
  let depth = 0, end = html.length;
  for (;;) {
    const m = re.exec(html);
    if (!m) break;
    if (m[1] === '/') { if (--depth === 0) { end = m.index; break; } } else depth++;
  }
  return html.slice(start, end);
}

/** Two hrefs are the same destination when neither has a fragment and the trailing slash is not a different
 *  page. A query string IS part of the destination: `maps.google.com/?q=a` and `maps.google.com/?q=b` are two
 *  places, so they are not one ask painted twice. */
const destination = (href) => (href || '').split('#')[0].replace(/\/$/, '');

/** Controls and quiet anchors inside one region, as `{href, role, words}`. */
function anchorsIn(region) {
  return [...region.matchAll(/<a\b([^>]*)>/g)].map((m) => ({
    href: hrefOf(m[1]),
    role: /data-control="(primary|secondary)"/.exec(m[1])?.[1] ?? null,
    platform: /data-rsvp-platform="([^"]*)"/.exec(m[1])?.[1] ?? null,
  }));
}

/** One page carries one shout (DESIGN.md "One page, one primary", MS35 S068). */
function pageRoleFindings(route, html) {
  const primary = [...html.matchAll(CONTROL)].filter((m) => m[3] === 'primary');
  if (primary.length < 2) return [];
  const named = primary.map((m) => `"${controlText(html, m.index + m[0].length, m[1]) || `${m[1]} (paints no words)`}" points at ${hrefOf(m[2]) || 'no href'}`);
  return [{ rule: 'primary-doubled', detail: `${route} carries ${primary.length} primary controls: ${named.join(' and ')}. A second primary on one page is two answers to one question — the page already owns its shout, so the extra one is a secondary or a quiet label (DESIGN.md "One page, one primary"; inside a notice, no control role at all).` }];
}

/** MS76 F12, S186: the block that answers "when is the next meeting" carries one shout and one pointer, and
 *  does not paint one destination at two weights inside the block that declares it. */
function blockFindings(route, html) {
  const fails = [];
  for (const m of html.matchAll(MEETING_BLOCK)) {
    const roles = anchorsIn(elementRegion(html, m.index)).filter((a) => a.role);
    const nPrimary = roles.filter((a) => a.role === 'primary').length;
    const nSecondary = roles.filter((a) => a.role === 'secondary').length;
    if (nPrimary > 1 || nSecondary > 1) {
      fails.push({ rule: 'meeting-block-overloaded', detail: `${route}'s ${m[2]} block paints ${nPrimary} primary and ${nSecondary} secondary control(s); the block that answers "when is the next meeting" is allowed one of each. Everything else the fold offers is a quiet label (D139) or belongs to a band below it (MS76 F12, S186).` });
    }
  }
  for (const m of html.matchAll(CTA_BLOCK)) {
    const seen = {};
    for (const a of anchorsIn(elementRegion(html, m.index))) {
      if (a.href) (seen[destination(a.href)] ||= []).push(a.role ? `${a.role} control` : 'quiet anchor');
    }
    for (const [d, weights] of Object.entries(seen)) {
      if (weights.length > 1 && weights.some((w) => w !== 'quiet anchor')) {
        fails.push({ rule: 'meeting-block-asks-twice', detail: `${route}'s block declaring "${m[2]}" paints ${d} ${weights.length} times (${weights.join(' + ')}). One ask on one surface carries one weight; the shout and the line under it are the same destination wearing two (MS76 F12, S186, D229).` });
      }
    }
  }
  return fails;
}

/** MS76 F12, S186: a card's ways in are ONE line. A sign-up anchor outside the card's `data-exit-line` is a
 *  way in the fold cannot count; two exit lines in one card is two stacks where one was meant. */
function cardExitFindings(route, html) {
  const fails = [];
  for (const m of html.matchAll(CARD_SURFACE)) {
    const region = elementRegion(html, m.index);
    const lines = [...region.matchAll(EXIT_LINE)];
    if (lines.length > 1) {
      fails.push({ rule: 'exit-line-split', detail: `${route}'s card opening at byte ${m.index} paints ${lines.length} data-exit-line elements. The ways in are one line; two lines is the fold carrying two stacks (MS76 F12, S186).` });
    }
    const spans = lines.map((l) => [l.index, l.index + elementRegion(region, l.index).length]);
    for (const a of [...region.matchAll(SIGN_UP_ANCHOR)]) {
      // The bounded ask is not an exit-band link (S186/D581; MS78's ask row owns the shout, and round 21 §1's
      // hero primary carries `data-rsvp-platform` because it IS the date's own door - D173 makes the handle
      // part of the interface, and check:rsvp-page rule 2b + check:card-parity read it there). The exit line
      // counts the card's STANDING ways in under the ask; the ask itself is bounded once per page by
      // pageRoleFindings. EXACT value `primary` - a sign-up anchor wearing any other control, or none, still
      // has to live on the line (the same exemption shape check-rsvp-page's isPrimaryDoor uses).
      if (/data-control="primary"/.test(a[0])) continue;
      if (!spans.some(([from, to]) => a.index >= from && a.index < to)) {
        fails.push({ rule: 'exit-not-on-the-line', detail: `${route}'s card carries a sign-up exit for ${a[1]} outside its data-exit-line element. A card whose ways in are not one line is a card the fold cannot count (MS76 F12, S186).` });
      }
    }
  }
  return fails;
}

/** Pure verdict over `[{route, html}]` so the selftest plants a promoted label in memory: no build, no disk,
 *  and the defect is caught on the branch that promoted it (D118). */
export const primaryFindings = (pages) => pages.flatMap((p) => {
  const html = markup(p.html);
  return [...pageRoleFindings(p.route, html), ...blockFindings(p.route, html), ...cardExitFindings(p.route, html)];
});

/** The census the report prints, secondaries included because no rule bounds them. */
export const roleCensus = (pages) => pages.map((p) => {
  const roles = [...markup(p.html).matchAll(CONTROL)].map((m) => m[3]);
  return {
    route: p.route,
    primary: roles.filter((r) => r === 'primary').length,
    secondary: roles.filter((r) => r === 'secondary').length,
  };
});

// ------------------------------------------------------------------ the selftest

/** Real controls lifted off the shipped artifact (`/` and `/join`), class lists elided — the paint is
 *  `check:render`'s job, the role is this gate's. */
const HOME_PRIMARY = `<a href="https://www.meetup.com/minneapolis-mathematics-book-club/events/317242488/" target="_blank" rel="noopener noreferrer" data-control="primary" class="…">Sign up for Sat, Nov 21</a>`;
const HOME_SECONDARIES = `<a href="/dates" data-control="secondary" class="…">All dates</a><a href="/join" data-control="secondary" class="…">Join the club</a><a href="https://discord.com/invite/wx5S7YJSkU" target="_blank" rel="noopener noreferrer" data-control="secondary" class="…">Join the chat</a>`;
const JOIN_PRIMARY = `<a href="/dates" data-control="primary" data-join-kind="rsvp" data-join-platform="Meetup" class="…">See the dates</a>`;
const JOIN_SECONDARIES = `<a href="https://discord.com/invite/wx5S7YJSkU" data-control="secondary" data-join-kind="chat" data-join-platform="Discord" class="…">Join the chat on Discord</a><a href="https://www.meetup.com/minneapolis-mathematics-book-club" data-control="secondary" data-join-kind="social" data-join-platform="Meetup" class="…">Join the Meetup group</a><a href="https://www.facebook.com/groups/matheapolis" data-control="secondary" data-join-kind="social" data-join-platform="Facebook" class="…">Join the Facebook group</a>`;
/** The `/past` empty-calendar notice as it ships, plus its quiet label: one boundary, no control role
 *  (D108's state grammar). */
const PAST_NOTICE = `<div role="status" class="inset-shadow-rule rounded-control px-4 py-6"><p class="text-label font-medium text-ink-3">Nothing listed yet</p><h2 class="text-lede">No finished date on our calendar</h2><button class="inline-flex min-h-8 text-label font-medium text-ink underline decoration-rule">Try again</button></div>`;

/** The meeting block as MS76 (F12, S186) shapes it: a declared context, the card (venue, one exit line),
 *  the page's one shout beside it, the stack as the block's one pointer. Class lists elided for the same
 *  reason as above — paint is `check:render`'s, the role and the line are this gate's. */
const CAL_URL = 'https://mobilizon.labradorius.com/events/ad58ce62-65e3-47c1-9806-74166b7c6808';
/** MS78 (S194, D589) moved the shout and the pointer INSIDE the card: the ask row is a child of the card, not a
 *  sibling of it, and the venue map exit is the venue name itself rather than a line of its own. A fixture that
 *  still mirrors the MS76 shape tests markup the site no longer paints (D265), so this is the shipped nesting,
 *  class lists elided for the same reason as the controls above. */
const MEETING_CARD = (inner, ask = '') => `<div data-surface="next-meeting" data-date="2026-12-09" data-event-card data-venue-key="Kowalski's Market" data-cta-block="meetup-group facebook-group venue-map"><div data-when><div data-leaf data-event-rail>Dec 9</div><div data-head><p>6:00 pm – 8:00 pm Central</p></div></div><div data-copy data-event-copy><h2 data-row-label="Next meeting">Next meeting</h2><div data-copy-prose><p data-venue-name="Kowalski's Market"><a href="https://maps.google.com/?q=44.9057455,-93.2878163" data-cta="venue-map">Kowalski's Market</a></p><p data-venue-address="5327 Lyndale Avenue South, Minneapolis">5327 Lyndale Avenue South, Minneapolis</p></div>${inner}</div>${ask}</div>`;
const ONE_LINE = `<div data-exit-line><span class="text-label">RSVP on:</span><a href="https://www.meetup.com/minneapolis-mathematics-book-club/join" data-rsvp-platform="Meetup">Join the Meetup group</a><a href="https://www.facebook.com/groups/matheapolis" data-rsvp-platform="Facebook">Join the Facebook group</a></div>`;
const SHOUT = `<a href="${CAL_URL}" data-cta="calendar-event" data-control="primary">Sign up for Wed, Dec 9</a>`;
const POINTER = `<a href="/dates" data-cta="dates-page" data-control="secondary" data-event-stack>1 more date</a>`;
/** The row MS78 ships: the block's one shout and one pointer, inside the card's own boundary. */
const ASK_ROW = `<div data-ask>${SHOUT}${POINTER}</div>`;
const SHIPPED_MEETING_BLOCK = `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(ONE_LINE, ASK_ROW)}</div>`;

/** The six built pages as they actually ship — the control every planting is measured against (D282).
 *  A selftest whose clean control is a hand-written fragment proves the gate is green on a page nobody built. */
const shippedControl = () => {
  if (!existsSync(DIST)) return null;
  return servedRoutes(DIST).map((route) => {
    const file = pageFile(route, DIST);
    return file ? { route, html: readFileSync(file, 'utf8') } : null;
  }).filter(Boolean);
};

const runSelftest = () => {
  const cases = [
    {
      name: 'clean control: the shipped home page (one primary, three secondary)',
      pages: [{ route: '/', html: `${HOME_PRIMARY}${HOME_SECONDARIES}` }],
      want: [],
    },
    {
      name: 'clean control: the shipped /join (one computed primary, three secondary)',
      pages: [{ route: '/join', html: `${JOIN_PRIMARY}${JOIN_SECONDARIES}` }],
      want: [],
    },
    {
      name: 'clean control: a page with no primary at all (/dates ships none)',
      pages: [{ route: '/dates', html: HOME_SECONDARIES }],
      want: [],
    },
    {
      name: 'clean control: two secondary roles and no primary — the corpus would fail this, our refusal does not',
      pages: [{ route: '/past', html: `<a href="/dates" data-control="secondary" class="…">Upcoming dates</a><a href="/chat" data-control="secondary" class="…">Read the chat</a>` }],
      want: [],
    },
    {
      name: `the shipped Schedule fixture with its notice's quiet label promoted to primary`,
      pages: [{ route: '/dates', html: `${HOME_PRIMARY}${PAST_NOTICE.replace('<button class="inline-flex min-h-8', '<button data-control="primary" class="inline-flex min-h-8')}` }],
      want: ['primary-doubled'],
    },
    {
      name: 'the computed lead painted twice (both join channels read as lead)',
      pages: [{ route: '/join', html: `${JOIN_PRIMARY}<a href="https://discord.com/invite/wx5S7YJSkU" data-control="primary" data-join-kind="chat" data-join-platform="Discord" class="…">Join the chat on Discord</a>` }],
      want: ['primary-doubled'],
    },
    {
      name: 'clean control: a role inside compiled island code in <script> is not a painted control',
      pages: [{ route: '/chat', html: `<script>const a = '<a data-control="primary" href="/x">one</a>'; const b = '<a data-control="primary" href="/y">two</a>';</script>${HOME_PRIMARY}` }],
      want: [],
    },
    {
      name: "clean control: one page's primary is another page's exit band (no page doubles)",
      pages: [{ route: '/', html: HOME_PRIMARY }, { route: '/join', html: JOIN_PRIMARY }],
      want: [],
    },
    // --- MS76 (round 6, F12, ruling S186, decision D581), re-shaped by MS78 (S194, D589): the meeting block ---
    {
      name: 'clean control: the meeting block MS78 ships — one shout, one pointer, one exit line, ask row inside the card',
      pages: [{ route: '/', html: SHIPPED_MEETING_BLOCK }],
      want: [],
    },
    {
      name: 'clean control: the same destination painted twice in two DIFFERENT blocks is two asks, not one ask twice',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event">${SHOUT}</div><div data-cta-block="dates-page"><a href="${CAL_URL}">Read the date</a></div>` }],
      want: [],
    },
    {
      name: 'the shout painted a second time as a quiet exit inside the card (the defect MS76 F12 named)',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(`<a href="${CAL_URL}" data-cta="calendar-event">See this date on the club calendar</a>${ONE_LINE}`, ASK_ROW)}</div>` }],
      want: ['meeting-block-asks-twice'],
    },
    {
      name: 'the ask row gains a second pointer (MS78: the pointer lives in the card, so the planting puts it there)',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(ONE_LINE, `<div data-ask>${SHOUT}${POINTER}<a href="/past" data-cta="archive-page" data-control="secondary">See past dates</a></div>`)}</div>` }],
      want: ['meeting-block-overloaded'],
    },
    {
      name: 'the ask row gains a second shout, inside the card that already owns the block’s one',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(ONE_LINE, `<div data-ask>${SHOUT}<a href="/join" data-cta="join-page" data-control="primary">Join the club</a>${POINTER}</div>`)}</div>` }],
      want: ['meeting-block-overloaded', 'primary-doubled'],
    },
    {
      name: 'the card splits its ways in across two lines',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(`<div data-exit-line><a href="https://www.meetup.com/minneapolis-mathematics-book-club/join" data-rsvp-platform="Meetup">Join the Meetup group</a></div><div data-exit-line><a href="https://www.facebook.com/groups/matheapolis" data-rsvp-platform="Facebook">Join the Facebook group</a></div>`, ASK_ROW)}</div>` }],
      want: ['exit-line-split'],
    },
    {
      name: 'one way in walks out of the exit line and back into the copy zone',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event dates-page">${MEETING_CARD(`<a href="https://www.facebook.com/groups/matheapolis" data-rsvp-platform="Facebook">Join the Facebook group</a>${ONE_LINE}`, ASK_ROW)}</div>` }],
      want: ['exit-not-on-the-line'],
    },
    // Round 21 §1's hero shape: the card's primary IS the date's own door, so it carries the platform handle
    // (D173) and lives ABOVE the exit line - the line counts the standing ways in, the ask is the page's one
    // shout. The exemption must not swallow the class below it.
    {
      name: 'clean control: the §1 hero shape - follow sentence carries the exit line, the primary door with its platform handle sits in the ask row',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event">${MEETING_CARD(`<p data-exit-line class="…">The date is also announced on Meetup and <a href="https://www.facebook.com/groups/matheapolis" target="_blank" rel="noopener noreferrer" data-cta="facebook-group" data-rsvp-platform="Facebook" data-rsvp-date="2026-12-19" class="…">Facebook</a>.</p>`, `<div data-ask><a href="${CAL_URL}" target="_blank" rel="noopener noreferrer" data-cta="meetup-date" data-rsvp-platform="Meetup" data-rsvp-date="2026-12-19" data-control="primary" class="…">RSVP on Meetup</a></div>`)}</div>` }],
      want: [],
    },
    {
      name: 'the exemption is the exact primary: a sign-up anchor wearing a secondary control still has to live on the line (and counts as a second secondary in the block)',
      pages: [{ route: '/', html: `<div data-cta-block="calendar-event">${MEETING_CARD(`<a href="https://www.facebook.com/groups/matheapolis" target="_blank" rel="noopener noreferrer" data-cta="facebook-group" data-rsvp-platform="Facebook" data-control="secondary" class="…">Join the Facebook group</a><div data-exit-line><a href="https://www.meetup.com/minneapolis-mathematics-book-club/join" data-rsvp-platform="Meetup" class="…">Join the Meetup group</a></div>`, ASK_ROW)}</div>` }],
      want: ['exit-not-on-the-line', 'meeting-block-overloaded'],
    },
    // The mutation that proves the rule reads the DECLARED block rather than "any two anchors on a page":
    // strip the declaration and the duplicated ask is invisible to the gate (D471). MS78 put the ask row INSIDE
    // the card, so the declaration that has to go is the card's own - a fixture where the shout sits outside the
    // card would prove the mutation on nesting the site no longer paints.
    {
      name: 'mutation: the same duplicated ask with its block declaration removed stays silent (the rule is the declaration)',
      pages: [{ route: '/', html: `<div>${MEETING_CARD(`<a href="${CAL_URL}" data-cta="calendar-event">See this date on the club calendar</a>${ONE_LINE}`, ASK_ROW).replace(/ data-cta-block="[^"]*"/, '')}</div>` }],
      want: [],
    },
  ];

  let bad = 0;
  const shipped = shippedControl();
  if (!shipped) {
    console.error('check:primary-action:selftest: the clean control is the shipped artifact — build first (npm run build).');
    process.exit(1);
  }
  cases.unshift({ name: 'clean control: the shipped artifact, all built pages, byte for byte', pages: shipped, want: [] });
  for (const c of cases) {
    const found = primaryFindings(c.pages);
    const got = found.map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = miss.length === 0 && extra.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(92)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
    if (!ok) for (const f of found) console.log(`        ${f.rule}: ${f.detail}`);
  }
  console.log(`\ncheck:primary-action selftest — ${cases.length} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
};

// ------------------------------------------------------------------ the run

const runReal = () => {
  if (!existsSync(DIST)) {
    console.error(`check:primary-action: ${DIST} missing — this gate reads the artifact, so build first (npm run build).`);
    process.exit(1);
  }
  const routes = servedRoutes(DIST);
  // pageFile is the one resolver (ADR-0012): `/` and `/dates` are server-rendered and have no emitted file,
  // so the hand-built `<route>/index.html` here threw ENOENT on the artifact it exists to audit.
  const pages = routes.map((route) => {
    const file = pageFile(route, DIST);
    return file ? { route, html: readFileSync(file, 'utf8') } : null;
  }).filter(Boolean);
  const census = roleCensus(pages);
  console.log(`built pages(${census.length}): ${census.map((c) => `${c.route} primary ${c.primary} / secondary ${c.secondary}`).join('  |  ')}`);
  for (const p of pages) {
    const html = markup(p.html);
    const named = [...html.matchAll(CONTROL)].filter((m) => m[3] === 'primary')
      .map((m) => `"${controlText(html, m.index + m[0].length, m[1])}" -> ${hrefOf(m[2]) || 'no href'}`);
    if (named.length) console.log(`  ${p.route} primary: ${named.join('  ')}`);
  }
  console.log(`secondary roles: ${census.reduce((n, c) => n + c.secondary, 0)} across the artifact — printed, not bounded: no secondary cap is enforced (ruled S196, D591).`);
  const fails = primaryFindings(pages);
  for (const f of fails) console.log(`  FAIL ${f.rule}  ${f.detail}`);
  console.log(fails.length
    ? `\n${fails.length} finding(s).`
    : `\n${pages.length} built page(s): at most one primary each (${census.filter((c) => c.primary).length} carry one, ${census.filter((c) => !c.primary).length} carry none); the secondary budget is refused, not enforced.`);
  process.exit(fails.length ? 1 : 0);
};

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) (selftest ? runSelftest : runReal)();
