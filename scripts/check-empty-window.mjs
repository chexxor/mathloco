#!/usr/bin/env node
/**
 * check:empty-window — when no date is ahead, the page ANSWERS, and points at the two groups that announce one.
 *
 *   npm run check:empty-window                  # the artifact as it ships, on today's clock
 *   npm run check:empty-window:selftest         # plant each defect, require each to FAIL (D282)
 *   node scripts/check-empty-window.mjs --dist dist/client [--data data/events.json] [--today 2027-01-01]
 *
 * Why this gate exists (MS50, S130, D514, docs/adr/0012-request-time-window.md — see the ADR's own file for
 * the record). `/` and `/dates` compute their window at request time, so the state MS50 was designed for —
 * every held date behind today — is not a thing anyone can wait for. `check:schedule-window` already proves
 * the page prints exactly the rows the window rule lists; it cannot prove the opposite half, that a page with
 * NOTHING to print still says something. A calendar running out is a guaranteed condition of an
 * upcoming-only feed (D238), and before MS50 the hero painted `{nextMeeting && …}`: nothing. Silence is not a
 * state, and a visitor cannot tell "the club has no date" from "this page broke" (record 0010).
 *
 * What it fails on, each named with the fix:
 *   FAIL  past-date-painted — an upcoming surface prints a `data-date` (or a `<time datetime>`) that is
 *         already behind today. This is MS50's raw material: the defect the milestone was named for.
 *   FAIL  empty-window-silent — the window is empty and the page paints no `data-surface="no-next-meeting"`.
 *   FAIL  notice-contradicts-the-window — the notice is painted while the window DOES hold a date: the page
 *         says "no date is on the calendar" over a calendar that has one.
 *   FAIL  exit-missing — the notice paints fewer platform exits than `standingExits()` returns. The pair is
 *         the state's only action; a notice that explains "join either group" and links one of them is a
 *         ranking, which is the defect the operator named on 2026-11-28 (MS49 ask 1, S128).
 *   FAIL  exit-not-control — an exit anchor carries no control treatment (`rounded-control`, `inset-shadow-*`
 *         or `data-control`), so it is prose wearing a link, not the action the state asks for.
 *   FAIL  exit-weights-differ — the two exits are not the same `data-control` value. One weight, two
 *         platforms: the operator's ruling against preferring one over the other.
 *   FAIL  exit-undeclared — an exit's `data-cta` is not in the `data-cta-block` its own notice declares
 *         (`check:cta-context`'s rule, read here on the state this gate owns).
 *   FAIL  notice-prints-a-date — a `data-date` inside the block whose whole meaning is "nothing ahead".
 *   FAIL  emptiness-phrasing — the state's block says the calendar is empty ("nothing scheduled", "no date is
 *         on the calendar", "nothing listed"). MS69 (S156, D550), the operator's ruling of 2026-12-03: a surface
 *         with no date to print answers with the club's own record - the cadence, the venue, the threads, the two
 *         groups that announce a date - instead of announcing its own emptiness. An emptiness sentence is a fact
 *         a reader cannot act on, and the record the reader CAN act on is already in the tree. SUPERSEDED IN
 *         PART, round-11 critique §1.2 (2026-12-10): the hero's title is the ruled state line "No date is set
 *         yet." - the state names itself on purpose - and the rule still fails any other emptiness phrasing in
 *         the block. The /dates ring keeps D550's answer-shaped title; its headline above carries the state.
 *   FAIL  answer-blocks-thin — fewer than two `data-answer-block` elements inside the state's block. The ring by
 *         itself is a notice; the blocks around it are the answer (MS69).
 *
 * Round-11 critique §1.2 (2026-12-10) also re-specced the HERO's exits: the state offers "Join the chat to
 * hear first" (/chat, the state's one primary control) and "See past dates" (/past, secondary) - both internal,
 * both control-weighted, both declared. The platform pair and its one-weight rule (MS50, S128) stay on /dates,
 * which the critique does not spec. The selftest plants each defect on the surface that carries it.
 *
 * The frozen clock (MS50, S130): `scripts/render-snapshot.mjs --today` sets `globalThis.__FROZEN_TODAY`, which
 * `todayInZone()` in `src/lib/event-window.mjs` reads. That is how this gate can audit an all-past artifact
 * without waiting for one, and how its selftest can plant the state rather than assert it. The flag is inert in
 * production: nothing in the deployed Worker sets it, and `render:snapshot` is a dev instrument.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { HORIZON_WEEKS, MAX_ROWS, dateOf, scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';
import { pageFile, servedRoutes } from '../design/emitted-routes.mjs';
import { standingExits } from '../src/lib/rsvp.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const argOne = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};

const DIST_DIR = resolve(argOne('--dist', 'dist/client'));

/** What the ruling forbids, spelled out so a copy edit cannot re-shape it into something that reads differently
 *  and slips past. "no date is on the calendar" and "nothing scheduled" are the shipped sentences this gate was
 *  built to protect; MS69 retires them. @measured 2026-12-03 by `node scripts/check-empty-window.mjs --selftest`:
 *  every phrase below is planted and each planting goes red. */
const EMPTINESS = /nothing scheduled|nothing listed|nothing is listed|nothing on the calendar|no date is on the calendar|no date has finished|no finished date|the calendar is empty|no upcoming date|no dates are scheduled/i;
const LOCAL_DIR = 'src/content.local';
const HANDLE = 'data-surface="no-next-meeting"';

/** The snapshot as the build saw it: the tracked file, then the gitignored overlays in filename order.
 *  (The same read `check:schedule-window` performs; a gate that checked only the tracked file would disagree
 *  with a review build made over an overlay.) */
const readSnapshot = (trackedPath) => {
  let snap = JSON.parse(readFileSync(resolve(trackedPath), 'utf8'));
  const overlaid = [];
  if (existsSync(resolve(LOCAL_DIR))) {
    for (const f of readdirSync(resolve(LOCAL_DIR)).filter((n) => /^events-.*\.json$/.test(n)).sort()) {
      snap = { ...snap, ...JSON.parse(readFileSync(resolve(LOCAL_DIR, f), 'utf8')) };
      overlaid.push(f);
    }
  }
  return { snap, overlaid };
};

/** Every date the artifact prints as a machine-readable handle, with the handle that carried it. */
const printedDateHandles = (html) => [
  ...[...html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => ({ date: m[1], via: 'data-date' })),
  ...[...html.matchAll(/<time[^>]*datetime="(\d{4}-\d{2}-\d{2})"/g)].map((m) => ({ date: m[1], via: 'time datetime' })),
];

/** The span of the notice block, from its handle to the element that closes it. A depth walk rather than a
 *  regex, because the block contains nested divs and a regex over `</div>` stops at the ring. */
function divSpan(html, needle) {
  const at = html.indexOf(needle);
  if (at < 0) return null;
  const start = html.lastIndexOf('<', at);   // the opening tag itself, so the walk's depth starts at 1
  let depth = 0;
  for (let i = start; i < html.length; i++) {
    if (html.startsWith('<div', i)) depth++;
    else if (html.startsWith('</div>', i)) {
      depth--;
      if (depth === 0) return { open: start, close: i + 6, text: html.slice(start, i + 6) };
    }
  }
  return null;
}

function noticeSpan(html) {
  const at = html.indexOf(HANDLE);
  if (at < 0) return null;
  const start = html.lastIndexOf('<', at);   // the opening tag itself, so the walk's depth starts at 1
  let depth = 0;
  for (let i = start; i < html.length; i++) {
    if (html.startsWith('<div', i)) depth++;
    else if (html.startsWith('</div>', i)) {
      depth--;
      if (depth === 0) return { open: start, close: i + 6, text: html.slice(start, i + 6) };
    }
  }
  return null;
}

const controlWeight = (attrs) =>
  /rounded-control|inset-shadow-/.test(attrs) || /\bdata-control\s*=/.test(attrs);

/**
 * The rules, against one page. Pure, so the selftest can plant each defect in a string.
 * @param {string} html  the page as rendered
 * @param {object} plan  scheduleWindow's answer for this snapshot and clock
 * @param {string} today the clock the page was rendered with
 * @param {string} page  the route, for the finding's address
 */
export function verdict(html, plan, today, page) {
  const fails = [];
  const notice = noticeSpan(html);
  const windowEmpty = plan.shown.length === 0;

  // 1. The raw defect MS50 was named for: a date behind today, printed as though it were ahead.
  for (const h of printedDateHandles(html)) {
    if (h.date < today) {
      fails.push(`past-date-painted: ${page} prints ${h.date} via ${h.via}, which is behind ${today}`);
    }
  }

  // 2. The state itself.
  if (windowEmpty && !notice) {
    fails.push(`empty-window-silent: the window holds no date (${today} + ${HORIZON_WEEKS} weeks = ${plan.horizonEnd}, cap ${MAX_ROWS}, ${plan.total} open date(s) in the snapshot) and ${page} paints no ${HANDLE}`);
  }
  // Date-only ambiguity: scheduleWindow is day-granular, so a row dated TODAY is still "open" at 00:01
  // and finished by the render instant hours later (headlineMeeting is hour-aware; this gate is not).
  // Only a row strictly ahead of today contradicts the notice — a today-only window may have been
  // rendered after the meeting ended, which is exactly the zero state the notice answers.
  const aheadOfToday = plan.shown.filter((r) => dateOf(r) > today);
  if (aheadOfToday.length && notice) {
    fails.push(`notice-contradicts-the-window: ${page} paints ${HANDLE} while the window holds ${aheadOfToday.length} date(s) ahead of ${today}, first ${aheadOfToday.map((r) => r.date ?? r.start).join(', ')}`);
  }
  if (!notice) return fails;

  // 3. A "nothing ahead" block cannot print a date.
  for (const h of printedDateHandles(notice.text)) {
    fails.push(`notice-prints-a-date: the block declaring "no date ahead" on ${page} carries ${h.date} via ${h.via}`);
  }

  // 4. (MS69, S156, D550) The state answers; it does not announce its own emptiness. Read the whole block,
  //    including the provenance line: an emptiness sentence anywhere in the state is the defect this rule
  //    was written for. Round-11 critique §1.2 (2026-12-10) supersedes D550's silence rule for the hero's
  //    TITLE: the ruled state line "No date is set yet." names the state on purpose, and it is the one
  //    emptiness sentence the ruling now REQUIRES (W6, check:zero-state, is its detector). The regex below
  //    does not match the ruled line; the rule still fails any OTHER emptiness phrasing in the block, and
  //    the /dates ring keeps D550's answer-shaped title because the headline above it carries the state.
  const plain = notice.text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const hit = EMPTINESS.exec(plain);
  if (hit) {
    fails.push(`emptiness-phrasing: ${page}'s calendar state says "${hit[0]}" - the operator's ruling (2026-12-03) is that a surface with no date to print answers with the club's record (cadence, venue, threads, the two groups that announce a date), not with a statement that it has nothing. Delete the sentence; the blocks around the ring are the answer (MS69, S156, D550)`);
  }
  // Round 21 §2 (the operator's letter of 2026-12-17): when the snapshot holds NO open date
  // (`plan.total === 0`), `/` and `/dates` answer with the §2 block, not the MS69 ring, and the MS69 exit
  // grammar (the hero's chat+past pair; /dates's meetup+facebook pair at one weight) is retired on those two
  // surfaces. The ruled answer: on `/` one line carrying its link to /dates (prose-weight by the letter's own
  // shape - a line of text, not a control); on `/dates` the §2 body plus §2's two links, Discord primary and
  // Meetup secondary, ranked by the letter itself. The beyond-window state (`plan.total > 0`: dates exist,
  // all past the horizon) keeps the ring and every MS69 rule below.
  const s2 = (plan.total ?? 0) === 0;
  const blocks = [...notice.text.matchAll(/data-answer-block="([^"]*)"/g)].map((m) => m[1]);
  if (blocks.length < (s2 && page === '/' ? 1 : 2)) {
    fails.push(`answer-blocks-thin: ${page}'s empty-calendar state paints ${blocks.length} answer block(s) (${blocks.join(', ') || 'none'}); ${s2 && page === '/' ? "§2's answer is the ruled line carrying its way into /dates - the state owes at least that one way" : 'the ring alone is a notice, not an answer (MS69 requires 2 or more)'}`);
  }

  // 5-7. The exits. Round-11 critique §1.2 (2026-12-10, operator-routed) re-specced the HERO's pair: the
  // state offers the two things it can - hear about the next date first (/chat, the state's one primary
  // control) and read the dates the club has held (/past, the secondary the critique names) - both internal,
  // both control-weighted, both declared in the block. The platform pair (MS50's exits, S128's one-weight
  // rule) stays on /dates, which the critique does not spec; the weights rule is the platform pair's, and
  // the hero's pair is deliberately two weights because the critique names one of them secondary.
  const heroState = page === '/';
  // The four states as flat branches (the runner's nested-ternary finding): the state decides first, the
  // page decides second - the same four combinations the nested form took, no more.
  let want;
  if (heroState) {
    want = s2
      ? [{ cta: 'dates-page', href: '/dates', label: 'See the dates' }]
      : [
          { cta: 'chat-page', href: '/chat', label: 'Join the chat to hear first' },
          { cta: 'past-page', href: '/past', label: 'See past dates' },
        ];
  } else {
    want = s2
      ? [
          { cta: 'discord-server', href: CONFIG_URLS.discordInvite, label: 'Join the chat on Discord' },
          { cta: 'meetup-group', href: CONFIG_URLS.meetupGroup, label: 'Join the Meetup group' },
        ]
      : standingExits(CONFIG_URLS);
  }
  // Only the exit anchors are this gate's business. The notice also carries an inline chat path on /dates,
  // which is deliberately prose-weight (DESIGN.md prices an in-sentence path at its 24px line; D139 retired
  // the 40px step for buttons), and `check:cta-context` already audits every anchor's declared block.
  const exitCtas = want.map((e) => e.cta).join('|');
  const anchors = [...notice.text.matchAll(new RegExp(`<a\\b[^>]*\\bdata-cta="(?:${exitCtas})"[^>]*>`, 'g'))].map((m) => m[0]);
  const ctaBlock = (notice.text.match(/data-cta-block="([^"]*)"/) ?? [])[1] ?? '';
  const seen = new Set();
  for (const a of anchors) {
    const cta = (a.match(/data-cta="([^"]*)"/) ?? [])[1];
    seen.add(cta);
    // §2's hero line is prose-weight by the letter's own shape (one line of text, not a control); every
    // other exit anchor on a state this gate owns still owes its control treatment.
    if (!controlWeight(a) && !(s2 && heroState)) {
      fails.push(`exit-not-control: ${page}'s notice links ${cta} as prose, not as a control (no rounded-control, inset-shadow-* or data-control)`);
    }
    if (!ctaBlock.split(/\s+/).includes(cta)) {
      fails.push(`exit-undeclared: ${page}'s notice declares data-cta-block="${ctaBlock}" and then paints ${cta} (check:cta-context's rule, on the state this gate owns)`);
    }
  }
  for (const e of want) {
    if (!seen.has(e.cta)) {
      fails.push(`exit-missing: ${page}'s empty-window state paints ${seen.size} of ${want.length} exits; ${e.cta} (${e.href}) is absent — the notice offers its exits and paints fewer`);
    }
  }
  // The one-weight rule is the platform pair's (MS49 ask 1, S128); §2 ranks its two links by the letter
  // itself (Discord primary, Meetup secondary), so the rule does not apply to the §2 state.
  if (!heroState && !s2) {
    const weights = anchors
      .filter((a) => /data-cta="(meetup-group|facebook-group)"/.test(a))
      .map((a) => (a.match(/data-control="([^"]*)"/) ?? [null, 'none'])[1]);
    if (new Set(weights).size > 1) {
      fails.push(`exit-weights-differ: ${page}'s two group exits are ${weights.join(' / ')}; one weight for two platforms (MS49 ask 1, S128)`);
    }
  }
  return fails;
}

const CONFIG_URLS = JSON.parse(readFileSync(resolve('src/config.json'), 'utf8')).URLs ?? {};

/* ---------------------------------------------------------------- the live check -------------------------------- */
if (!selftest) {
  const trackedPath = argOne('--data', 'data/events.json');
  if (!existsSync(resolve(trackedPath))) {
    console.error(`check:empty-window: ${trackedPath} missing — the snapshot the window rule reads is not in the tree`);
    process.exit(1);
  }
  const { snap, overlaid } = readSnapshot(trackedPath);
  const today = argOne('--today', todayInZone(snap.calendar?.timezone ?? 'America/Chicago'));
  const plan = scheduleWindow(snap.events ?? [], today);

  const pages = [];
  for (const route of servedRoutes(DIST_DIR)) {
    if (route !== '/' && route !== '/dates') continue;
    const f = pageFile(route, DIST_DIR);
    if (!f) {
      console.error(`check:empty-window: no page for ${route} (neither an emitted file nor a render snapshot) — run npm run render:snapshot`);
      process.exit(1);
    }
    pages.push({ route, html: readFileSync(f, 'utf8') });
  }
  if (!pages.length) {
    console.error('check:empty-window: neither / nor /dates is readable from the artifact');
    process.exit(1);
  }

  const fails = pages.flatMap((p) => verdict(p.html, plan, today, p.route));
  if (overlaid.length) {
    console.log(`note  the built pages were built over an overlay: ${overlaid.join(', ')} (gitignored, src/content.local/)`);
  }
  if (fails.length) {
    for (const f of fails) console.log(`FAIL  ${f}`);
    console.log(`check:empty-window: ${fails.length} failure(s) — ${today}: window shows ${plan.shown.length} of ${plan.total} open dates (horizon ${plan.horizonEnd}, cap ${MAX_ROWS}, hidden ${plan.hiddenHorizon} past it / ${plan.hiddenCap} inside it); the notice handle is ${pages.some((p) => p.html.includes(HANDLE)) ? 'painted' : 'absent'}`);
    process.exit(1);
  }
  console.log(
    `ok    ${pages.map((p) => p.route).join(' and ')} on ${today}: ${plan.shown.length} date(s) ahead ` +
    `(${plan.shown.map((r) => r.date ?? r.start).join(', ') || 'none'}), ${plan.total} open in the snapshot — ` +
    `${plan.shown.length ? 'the dated surfaces carry them' : 'the empty-window notice paints with ' + standingExits(CONFIG_URLS).length + ' standing exits'}`,
  );
  process.exit(0);
}

/* ---------------------------------------------------------------- the selftest (D282, D118) ------------------- */
// Every planting is a real mutation of the page the frozen render actually produced, so the gate is shown to
// go red on the artifact the state exists for, not on a paraphrase of it.
if (selftest) {
  const TODAY = '2027-01-01';
  const rows = JSON.parse(readFileSync(resolve('data/events.json'), 'utf8')).events ?? [];
  const plan = scheduleWindow(rows, TODAY);
  if (plan.shown.length) {
    console.error(`check:empty-window:selftest: the fixture clock ${TODAY} still has ${plan.shown.length} date(s) ahead of it — the frozen render would not be in the state the gate is testing`);
    process.exit(1);
  }

  // Render the all-past artifact for real. `render:snapshot` refuses a stale dist, so the build in the runner's
  // own schedule is the one being frozen, and `.design/` is gitignored scratch (design/README.md).
  const out = resolve('.design/rendered-past-selftest');
  const render = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', TODAY, '--out', out, '--quiet'], { capture: true, text: true });
  if (render.status !== 0) {
    console.error(`check:empty-window:selftest: could not render the all-past snapshot (exit ${render.status}): ${render.stderr || render.stdout}`);
    process.exit(1);
  }
  const realPage = (route) => readFileSync(join(out, route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`), 'utf8');

  const hero = realPage('/');
  const dates = realPage('/dates');

  // The ring state needs a clock the MS69 grammar still owns: dates exist but all sit past the 8-week
  // horizon, so `plan.total > 0` and the §2 branch does not fire. @measured 2026-12-18: at 2026-09-11 the
  // snapshot's first held date (2026-11-21) is past the horizon, shown=0, total=5.
  const RING = '2026-09-11';
  const ringPlan = scheduleWindow(rows, RING);
  const ringOut = resolve('.design/rendered-ring-selftest');
  const ringRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', RING, '--out', ringOut, '--quiet'], { capture: true, text: true });
  if (ringRender.status !== 0) {
    console.error(`check:empty-window:selftest: could not render the beyond-window snapshot (exit ${ringRender.status}): ${ringRender.stderr || ringRender.stdout}`);
    process.exit(1);
  }
  const ringPage = (route) => readFileSync(join(ringOut, route === '/' ? 'index.html' : `${route.replace(/^\//, '')}.html`), 'utf8');
  const ringHero = ringPage('/');
  const ringDates = ringPage('/dates');

  // `divSpan` returns {open, close, text}, so the removal is a slice, not a `replace`: passing the object to
  // `String.prototype.replace` stringifies it as "[object Object]", matches nothing, and makes the planting a
  // silent no-op - the gate reports a clean control for a defect it was never given @measured 2026-12-03.
  const stripSpan = (html, needle) => { const s = divSpan(html, needle); return s ? html.slice(0, s.open) + html.slice(s.close) : html; };
  // Round 21 §2 (the operator's letter of 2026-12-17): at the all-past clock `/` and `/dates` answer with
  // the §2 block, so every planting that reached into the MS69 ring's markup is re-anchored onto the ruled
  // markup (D265 - a planting that matches nothing is a detector reporting clean), and the ring grammar's
  // plantings move to the beyond-window render, the state §2 does not re-specify.
  const cases = [
    { name: 'clean control — the real all-past render', html: hero, expect: 'clean' },
    { name: 'clean control — /dates in the same state', html: dates, expect: 'clean' },
    { name: "/dates: the §2 state's Discord exit deleted", html: dates.replace(/<a[^>]*data-cta="discord-server"[\s\S]*?<\/a>/, ''), expect: 'exit-missing' },
    { name: "/dates: the §2 state's Meetup exit kept, its sibling demoted to prose", html: dates.replace(/data-control="primary"\s+class="[^"]*"/, 'class="text-ink underline"'), expect: 'exit-not-control' },
    { name: '/dates: the §2 state cut back to the notice alone - both links gone', html: dates.replace(/<a[^>]*data-answer-block="discord-server"[\s\S]*?<\/a>/, '').replace(/<a[^>]*data-answer-block="meetup-group"[\s\S]*?<\/a>/, ''), expect: 'answer-blocks-thin' },
    { name: "the §2 hero line's link to /dates deleted - the state owes one way in", html: hero.replace(/<a[^>]*data-answer-block="dates-page"[\s\S]*?<\/a>/, ''), expect: 'answer-blocks-thin' },
    { name: 'the §2 hero line reverted to an old emptiness sentence', html: hero.replace('Next meeting — to be announced.', 'No date is on the calendar yet.'), expect: 'emptiness-phrasing' },
    { name: 'an emptiness clause slipped into the §2 /dates body', html: dates.replace('<p class="mt-2 text-body text-ink-2 font-body">In the meantime', '<p class="mt-2 text-body text-ink-2 font-body">Nothing is listed right now. In the meantime'), expect: 'emptiness-phrasing' },
    { name: 'the empty-window block is deleted outright', html: stripSpan(hero, HANDLE), expect: 'empty-window-silent' },
    { name: 'a past date painted on the page in the same state', html: hero.replace('data-surface="no-next-meeting"', 'data-surface="no-next-meeting" data-date="2026-12-12"'), expect: 'notice-prints-a-date' },
    { name: 'a row printed behind the clock', html: dates.replace(/<section class="bg-paper py-8[^"]*"/, (m) => `${m} data-surface="row" data-date="2026-11-07"`), expect: 'past-date-painted' },
    { name: 'the notice painted while a date is ahead (the contradiction)', html: hero, today: '2026-12-01', plan: scheduleWindow(rows, '2026-12-01'), expect: 'notice-contradicts-the-window' },
    // The MS69 grammar's plantings, on the state that still owns it (beyond-window: dates past the horizon).
    { name: 'clean control — the ring hero at the beyond-window clock', html: ringHero, today: RING, plan: ringPlan, expect: 'clean' },
    { name: 'clean control — the ring /dates at the same clock', html: ringDates, today: RING, plan: ringPlan, expect: 'clean' },
    { name: "the ring hero's chat exit deleted", html: ringHero.replace(/<a href="\/chat"[^>]*data-cta="chat-page"[^>]*>[\s\S]*?<\/a>/, ''), today: RING, plan: ringPlan, expect: 'exit-missing' },
    { name: "the ring hero's past exit demoted to prose", html: ringHero.replace(/data-cta="past-page"\s+data-control="secondary"\s+class="inline-flex items-center gap-2 px-6 py-4 rounded-control inset-shadow-rule text-label font-semibold text-ink[^"]*"/, 'data-cta="past-page" class="text-ink underline"'), today: RING, plan: ringPlan, expect: 'exit-not-control' },
    { name: 'the ring /dates: one exit made primary, the other left secondary — a ranking', html: ringDates.replace('data-cta="meetup-group" data-control="secondary"', 'data-cta="meetup-group" data-control="primary"'), today: RING, plan: ringPlan, expect: 'exit-weights-differ' },
    { name: 'the ring /dates: the Facebook exit deleted', html: ringDates.replace(/<a href="https:\/\/www\.facebook\.com[^>]*>[\s\S]*?<\/a>/, ''), today: RING, plan: ringPlan, expect: 'exit-missing' },
    { name: 'the ring hero\'s status word reverts to "Nothing scheduled"', html: ringHero.replace('How the club keeps its dates', 'Nothing scheduled'), today: RING, plan: ringPlan, expect: 'emptiness-phrasing' },
  ];

  let bad = 0;
  for (const c of cases) {
    const fails = verdict(c.html, c.plan ?? plan, c.today ?? TODAY, c.name.includes('/dates') ? '/dates' : '/');
    if (c.expect === 'clean') {
      if (fails.length) { bad++; console.log(`FAIL  ${c.name} is the clean control but the gate says: ${fails[0]}`); }
      else console.log(`ok    ${c.name}`);
    } else if (!fails.length) {
      bad++; console.log(`FAIL  planting "${c.name}" produced NO failure — the gate cannot go red there`);
    } else if (!fails.some((f) => f.startsWith(c.expect))) {
      bad++; console.log(`FAIL  planting "${c.name}" failed, but not for the named reason: ${fails[0]} (wanted ${c.expect})`);
    } else {
      console.log(`ok    planting "${c.name}" -> ${fails.find((f) => f.startsWith(c.expect))}`);
    }
  }
  console.log(`check:empty-window selftest — ${cases.length} cases, ${bad} wrong (clock ${TODAY}, ${plan.total} open date(s) in the snapshot, ${plan.shown.length} ahead)`);
  process.exit(bad ? 1 : 0);
}
