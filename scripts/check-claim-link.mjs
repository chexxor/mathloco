#!/usr/bin/env node
/**
 * check:claim-link — a claim the artifact prints has to be true of the bytes beside it.
 *
 *   npm run check:claim-link                # the artifact as it ships
 *   npm run check:claim-link:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-claim-link.mjs --dist dist/client
 *
 * Why this gate exists (MS76, round 6, F3 + F4, ruling S179, decision D575). The `/dates` lede says "Each
 * one links to the page the club posts its sign-up on." @measured 2026-12-05 the three rows under it printed
 * three identical `https://www.meetup.com/minneapolis-mathematics-book-club/join` hrefs and three identical
 * Facebook group hrefs — no per-date page anywhere on the page. `check:rsvp-page` already counts the exits a
 * row paints and caps them; `check:page-exit` checks the band. Nobody asked the question this gate asks:
 * **is the sentence the page prints true of the links beside it?** That is a claim-to-evidence check, and it
 * is the one thing `src/` cannot show, because the component passes a URL and the artifact is where the URL
 * lands.
 *
 * One home per rule (D264): the resolver `src/lib/rsvp.mjs` owns which exits a row gets (`rowExits()`, and
 * `sourceEventPage()` inside it); this gate does not re-decide it, it re-runs the same call and compares the
 * answer with the bytes. The claim's own wording is an intent row in `design/copy-index/intents.json` (I21);
 * the gate's needle is checked against that row, so a copy edit that updates the index and not this gate
 * fails by name instead of quietly stopping measuring — the D413 class, an instrument whose needles must
 * still be able to fail.
 *
 * **Round 21 §1 (letter 2026-12-17)** re-derived the claim this gate holds. The deck deleted the lede's
 * calendar sentence ("Each date links to its own page on the club calendar, where you sign up." - false under
 * the new row link, and the word "calendar" leaves the site's copy). The claim's new carriers are the row
 * link itself ("RSVP on Meetup" - the resolver's per-date door) and the closing ("RSVP on Meetup and you will
 * be told if it moves.", the `changeNote` slot, painted only where rows paint). The needle follows the new
 * wording in the same commit (D413); intent I21's needle moves with it. The S179 backing rule is superseded:
 * a row's per-date door is now the date's own Meetup page (`EVENT_PAGES.meetup`, matched on date) when the
 * build holds one, and the club calendar's page (`sourceEventPage`) stays the fallback for a row with no
 * Meetup page of its own - `rowExits()` in src/lib/rsvp.mjs is still the one call that decides, and this gate
 * still re-runs the record side and compares it with the bytes.
 *
 * What it fails on, each named with the fix:
 *   FAIL claim-not-held          the page prints the claim and a printed row carries no per-date door
 *   FAIL claim-without-rows      the claim is printed on a page that paints no dated rows at all
 *   FAIL row-page-not-the-record  a row's door is not the URL the record carries for that date
 *   FAIL rows-share-one-exit     two printed rows point at the same page (the F3 shape: the group page)
 *   FAIL exit-not-a-record       a row's door is a page no record carries for that date
 *   FAIL claim-needle-stale      rows carry their own doors but no sentence on the page claims it
 *   FAIL ask-names-no-one        a shipped sentence sends the reader to a role the site never names
 *
 * The second half of this gate is the same question asked of a different claim (MS76 **F11**, ruling **S187**,
 * decision **D582**). The closing band of every route used to read "Ask for the host; they're usually the one
 * with the laptop open" @measured 2026-12-05 by `grep -o 'Ask for the host[^<]*' .design/rendered/*.html` —
 * six routes, one instruction, no name. An instruction to ask for a role is only actionable if the reader can
 * identify the role holder; `src/content.json`'s `leadership` slot is where the club's published name lives
 * (**D558**), so the rule is: a sentence that tells the reader to ask, contact or write to a role must name the
 * person in the same sentence, or stop naming a role at all. The band's sentence was reworded rather than
 * populated, because naming a person is the operator's letter and this tree holds no roster (**D415**).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { publishableRows } from '../src/lib/event-groups.mjs';
import { sourceEventPage, EVENT_PAGES } from '../src/lib/rsvp.mjs';
import { CALL_TO_ACTION } from '../src/lib/links.mjs';
import { pageFile, servedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';
import { spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const DATA = resolve(argOne('--data', 'data/events.json'));
const INTENTS = resolve('design/copy-index/intents.json');
const SCRATCH = resolve('.design/tmp-claim-link-selftest');

/** The sentence the gate holds the page to. It is a needle, not a quotation of a component: the wording lives
 *  in `design/copy-index/intents.json` (intent I21) and the assertion at the bottom of the selftest fails if
 *  the two drift apart. */
// Round 18 (letter 2026-12-12, `/dates` manifest): the sentence was revised — "Each one" had no antecedent on
// the page, and it read as pointing at Meetup or Facebook when the rows link to each date's own calendar page
// (a Mobilizon event URL @measured 2026-12-13). The needle follows the new wording in the same commit, as this
// file's own rule demands (D413: an instrument follows the copy); intent I21's needle moves with it.
// Round 21 §1 (letter 2026-12-17): the lede's calendar sentence is deleted, and the claim's carriers are the
// row link ("RSVP on Meetup") and the closing ("RSVP on Meetup and you will be told if it moves.") - both
// carry the needle "rsvp on meetup", which is the door's own name. The needle moves with them (D413).
const CLAIM = 'rsvp on meetup';

/** The person the club publishes, read from the slot that holds it - never from this file. An empty slot
 *  means no name exists to name, so every role-ask the artifact prints is unbacked. */
const leadership = (() => {
  try {
    const v = JSON.parse(readFileSync(resolve('src/content.json'), 'utf8')).leadership?.value;
    return typeof v === 'string' && v.trim() ? v.trim() : null;
  } catch { return null; }
})();

/** "Ask for the host", "contact the coordinator": the verb, an article, a role. Deliberately tight -
 *  "Ask anyone at the table" is not the defect, and a rule that fires on every use of the word "ask"
 *  is a rule that will be turned off the first time it cries wolf. */
const ASK_ROLE = /\b(?:ask|contact|write to|talk to|reach|message)\s+(?:for\s+)?(?:the|our|a|an|its)\s+(?:host|organ[ei]z(?:er|ers)|co-?ordinator|moderator|leader(?:ship)?|chair(?:person)?|president|staff|team|volunteer)\b/i;

/** A page as a reader sees it: comments, scripts, the head and every tag gone. Attributes are gone with the
 *  tags, so this never reads a URL as prose. */
const visibleText = (html) => html
  .replace(/<!--[\s\S]*?-->/g, ' ')
  .replace(/<script[\s\S]*?<\/script>/gi, ' ')
  .replace(/<head[\s\S]*?<\/head>/gi, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/\s+/g, ' ');

/** F11: a sentence that sends the reader to a role must name the person filling it. */
const askVerdict = (html, route) => {
  const out = [];
  for (const sentence of visibleText(html).split(/(?<=[.!?])\s+/)) {
    if (!ASK_ROLE.test(sentence)) continue;
    if (leadership && sentence.includes(leadership)) continue;
    out.push({
      rule: 'ask-names-no-one',
      detail: `${route}: "${sentence.trim()}" tells the reader to ask a role, and no page in the build names the person who fills it. ${leadership ? `The published contact is ${leadership} (src/content.json leadership, D558) - name them in the sentence or drop the role` : 'src/content.json leadership is empty, so there is no name to name'}. An instruction the reader cannot complete is a claim the artifact cannot back (MS76 F11, S187)`,
    });
  }
  return out;
};

/** Every dated surface block, in document order, with its date and its per-date door.
 *
 *  The block is found by counting `<li>` depth, not by a lazy `</li>` match: a row is a card containing nested
 *  divs, so `data-surface="row"[\s\S]*?</(?:li|div)>` stops at the first nested `</div>` and never reaches the
 *  exits. `check-content.mjs`'s `rowRanges()` made the same call for the same reason (D173's re-anchor rule).
 *
 *  Round 21 §1 reads the hero's `next-meeting` surface as a dated surface too: the hero paints one date with
 *  one door (its primary IS the date's own page, S186/D581), and the claim's phrase ("RSVP on Meetup") sits on
 *  `/` beside that door - a page whose claim has evidence on it is not claim-without-rows, and the door is
 *  reconciled against the record the same way a row's is. `check:rsvp-page` 2b owns the hero's exit COUNT and
 *  labels; this gate owns the door's URL against the record (D264: one question per home). */
const rowBlocks = (html) => {
  const out = [];
  for (const m of html.matchAll(/<(?:li|div)\b[^>]*data-surface="(?:row|next-meeting)"[^>]*>/g)) {
    const tag = m[0].startsWith('<li') ? 'li' : 'div';
    const depthRe = new RegExp(`<${tag}\\b|</${tag}>`, 'g');
    depthRe.lastIndex = m.index + m[0].length;
    let depth = 1, end = html.length, mm;
    while ((mm = depthRe.exec(html))) {
      if (mm[0][1] === '/') { depth -= 1; if (depth === 0) { end = mm.index; break; } }
      else depth += 1;
    }
    out.push(html.slice(m.index, end));
  }
  return out;
};

/** A row's per-date doors: the two anchors `rowExits()` emits as THE rsvp for a date - the date's own Meetup
 *  page (round 21 §1: "RSVP on Meetup") or, when the build holds no Meetup page for the date, the club
 *  calendar's page (the S179 fallback). The demoted platform links (facebook-group and friends) are not doors:
 *  they carry `data-rsvp-platform` but their `data-cta` is the platform's standing one, and the claim is about
 *  the door the row's link IS. */
const rowsOf = (html) =>
  rowBlocks(html)
    .map((block) => {
      const date = /data-date="(\d{4}-\d{2}-\d{2})"/.exec(block)?.[1];
      if (!date) return null;
      const exits = [...block.matchAll(/<a\b[^>]*data-cta="(?:meetup-date|calendar-event)"[^>]*>/g)].map((a) => ({
        href: /href="([^"]+)"/.exec(a[0])?.[1] ?? '',
        rsvpDate: /data-rsvp-date="([^"]+)"/.exec(a[0])?.[1] ?? '',
        cta: /data-cta="(meetup-date|calendar-event)"/.exec(a[0])?.[1] ?? '',
      }));
      return { date, exits };
    })
    .filter(Boolean);

/** The record's own page for each printed date, straight from the resolver the component calls. */
const recordPages = (data) => {
  const byDate = new Map();
  for (const row of publishableRows(data.events ?? []).rows) {
    const date = String(row.start ?? '').slice(0, 10);
    const page = sourceEventPage(row);
    if (!page) continue;
    if (!byDate.has(date)) byDate.set(date, new Set());
    byDate.get(date).add(page);
  }
  return byDate;
};

/** The registry's own Meetup pages per date (round 21 §1: the row's door when the build holds one). The
 *  registry is the one home (src/lib/rsvp.mjs `EVENT_PAGES`, T0.3 provenance), so the gate reads it rather
 *  than holding its own list - the same D264 rule the calendar side follows through `sourceEventPage`. */
const recordMeetupPages = () => {
  const byDate = new Map();
  for (const entry of EVENT_PAGES.meetup ?? []) {
    const date = String(entry.date ?? '').slice(0, 10);
    const url = String(entry.url ?? '').trim();
    if (!date || !url) continue;
    if (!byDate.has(date)) byDate.set(date, new Set());
    byDate.get(date).add(url);
  }
  return byDate;
};

/** A pure verdict over one page's HTML and the snapshot it was built from. */
const verdict = (html, route, data) => {
  const fails = askVerdict(html, route);
  const text = html.replace(/<!--[\s\S]*?-->/g, '');
  const body = text.replace(/<script[\s\S]*?<\/script>/g, '').toLowerCase();
  const claims = body.includes(CLAIM);
  const rows = rowsOf(html);

  if (!claims && !rows.length) return fails; // neither the promise nor the rows: nothing to reconcile here

  if (!rows.length) {
    fails.push({
      rule: 'claim-without-rows',
      detail: `${route}: the page prints "${CLAIM}" and paints no [data-surface="row"] at all — the claim has no evidence on the page it sits on (MS76 F4)`,
    });
    return fails;
  }

  const pages = recordPages(data);
  const meetPages = recordMeetupPages();
  const seen = new Map();
  for (const row of rows) {
    if (!row.exits.length) {
      fails.push({
        rule: 'claim-not-held',
        detail: `${route}: the row dated ${row.date} carries no per-date door (data-cta="meetup-date" or the "calendar-event" fallback), so the claim the page prints - the row link "RSVP on Meetup" and the closing - promises a page this row does not link to (round 21 §1). rowExits() in src/lib/rsvp.mjs is the call that decides a row's exits (D264)`,
      });
      continue;
    }
    for (const exit of row.exits) {
      const want = exit.cta === 'meetup-date' ? meetPages.get(row.date) : pages.get(row.date);
      if (!want) {
        fails.push({
          rule: 'exit-not-a-record',
          detail: exit.cta === 'meetup-date'
            ? `${route}: the row dated ${row.date} paints a meetup-date door, but the registry (EVENT_PAGES.meetup in src/lib/rsvp.mjs) carries no Meetup page for that date — the door is a URL no record backs (docs/spec/event-data-handoff.md §"The change request")`
            : `${route}: the row dated ${row.date} links out, but data/events.json carries no publishable row for that date with a calendar page — the exit is a URL no record backs (docs/spec/event-data-handoff.md)`,
        });
        continue;
      }
      if (!want.has(exit.href)) {
        fails.push({
          rule: 'row-page-not-the-record',
          detail: `${route}: the row dated ${row.date} links to ${exit.href}, which is not the page the record carries for that date (${[...want].join(' or ')}). ${exit.cta === 'meetup-date' ? 'EVENT_PAGES.meetup in src/lib/rsvp.mjs' : 'sourceEventPage() in src/lib/rsvp.mjs'} is the resolver; a row that prints a different URL is a claim the page cannot back (MS76 F3)`,
        });
      }
      if (exit.rsvpDate && exit.rsvpDate !== row.date) {
        fails.push({
          rule: 'row-page-not-the-record',
          detail: `${route}: an exit inside the ${row.date} row carries data-rsvp-date="${exit.rsvpDate}" — a handle that disagrees with the row it sits in is a link the reader cannot trust (D545's shape rule for handles)`,
        });
      }
      const key = exit.href;
      if (seen.has(key)) {
        fails.push({
          rule: 'rows-share-one-exit',
          detail: `${route}: the rows dated ${seen.get(key)} and ${row.date} both point at ${key}. Each printed date has its own door (round 21 §1; S179's rule for the calendar fallback); two rows on one URL is the group page wearing a per-date label (MS76 F3)`,
        });
      } else seen.set(key, row.date);
    }
  }

  if (claims === false && rows.some((r) => r.exits.length)) {
    fails.push({
      rule: 'claim-needle-stale',
      detail: `${route}: ${rows.filter((r) => r.exits.length).length} row(s) carry their own per-date door, but no sentence on the page says so. Either the copy was reworded and this gate's needle is stale, or the promise went unspoken — both mean the reader is not told where to sign up (D413: an instrument follows the copy, so its needles must be able to fail)`,
    });
  }

  return fails;
};

const htmlOf = (dist, route) => {
  const f = pageFile(route, dist);
  return f ? readFileSync(f, 'utf8') : '';
};

if (!existsSync(DIST)) { console.error(`check:claim-link: no artifact at ${DIST} - run npm run build and npm run render:snapshot first`); process.exit(2); }

const snapshot = JSON.parse(readFileSync(DATA, 'utf8'));

if (!SELFTEST) {
  const routes = servedRoutes(DIST);
  if (!routes.length) { console.error('check:claim-link: no built page paints a dated row - the schedule is missing or the artifact is stale'); process.exit(1); }
  const fails = routes.flatMap((r) => verdict(htmlOf(DIST, r), r, snapshot));
  const rowPages = routes.filter((r) => /data-surface="row"/.test(htmlOf(DIST, r)));
  const rows = rowPages.reduce((n, r) => n + rowsOf(htmlOf(DIST, r)).length, 0);
  console.log(`check:claim-link - ${routes.length} page(s), ${rowPages.length} with dated rows (${rows} row(s)); claim needle "${CLAIM}"; role-ask rule holds ${routes.length} page(s) against the published contact ${leadership ? JSON.stringify(leadership) : '(none - src/content.json leadership is empty)'} @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every printed row links to the page the snapshot carries for its own date');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

// /dates plantings need rows; the live /dates is zero-state from 2026-12-20. Plant against a frozen
// dated render (2026-12-18: the single Dec 19 row, the only door-bearing row) (D265). The verdict still judges against the snapshot, as before.
const FROZEN_OUT = resolve('.design/rendered-claim-link-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) { console.error(`check:claim-link:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
if (!FROZEN_DATES.includes('data-surface="row"')) { console.error('check:claim-link:selftest: frozen render paints no /dates rows - re-derive the frozen clock (D265).'); process.exit(1); }

function plant(name, mutator, route) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  if (route === '/dates') writeFileSync(join(dir, 'dates', 'index.html'), FROZEN_DATES);
  const file = pageFile(route, dir);
  if (!file) throw new Error(`no ${route} page in the fixture artifact (D265)`);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), route, snapshot).map((f) => f.rule);
}

/** The first row's per-date door, rewritten. Every planting below edits exactly one attribute. Round 21 §1:
 *  the door is the meetup-date anchor when the build holds one, the calendar-event fallback otherwise - the
 *  planting reads whichever the page actually paints (D265). */
const firstPerDateExit = (h) => {
  const m = /<a\b[^>]*data-cta="(?:meetup-date|calendar-event)"[^>]*>/.exec(h);
  if (!m) throw new Error('no per-date door anchor in the built page - the rows lost their exits (D265)');
  return m[0];
};

/* The band's own host sentence, read off the built `/` rather than typed into this file (D265). It was a
 * literal here until 2026-12-06, when MS78 (S194, D589) reworded the slot in src/content.json and the three
 * band plantings silently became no-ops: `npm run check:claim-link:selftest` printed three ERROR lines, which is
 * the gate saying "I am no longer testing anything". Every band planting below edits whatever the page
 * actually prints, so a copy edit cannot turn the detector off by changing the sentence it edits. */
const BAND_ASK = (readFileSync(pageFile('/', DIST), 'utf8').match(/Ask anyone at the table[^<]*/)?.[0]) ?? '';
if (!BAND_ASK) {
  console.error('check:claim-link:selftest: the band\u2019s host sentence is not in the built `/` page - re-read the slot rather than trusting a needle in this file (D265: a silent planting is a rule that stopped being tested).');
  process.exit(1);
}

const CASES = [
  // The shipped artifact is the clean control (D265).
  ['control-shipped-page', null, '/dates'],
  // 1. the F3 shape: a row whose door is the group page rather than its own event page.
  ['row-page-not-the-record', (h) => h.replace(firstPerDateExit(h), (a) => a.replace(/href="[^"]+"/, 'href="https://www.meetup.com/minneapolis-mathematics-book-club/join"')), '/dates'],
  // 2. the door deleted: the promise with nothing under it.
  ['claim-not-held', (h) => h.replace(firstPerDateExit(h), ''), '/dates'],
  // 3. two rows, one URL: the same page printed twice. The clone keeps the painted row's own date (derived
  // from the row's `data-date` handle, never typed - D265): two printed rows for one date, one door between
  // them - the F3 shape without depending on a second snapshot date the registry may not carry a Meetup page
  // for (the registry holds one date @measured 2026-12-18, and a clone re-dated off it would fall through to
  // exit-not-a-record instead of the sharing rule).
  ['rows-share-one-exit', (h) => {
    const rows = [...h.matchAll(/<li\b[^>]*data-surface="row"[\s\S]*?<\/li>/g)];
    if (!rows.length) throw new Error('planting rows-share-one-exit found no row to clone (D265)');
    const first = rows[0][0];
    return h.replace(first, first + first);
  }, '/dates'],
  // 4. a row dated a day the registry carries no page for: the door points at a page no record backs.
  ['exit-not-a-record', (h) => {
    const rows = rowsOf(h);
    const target = rows.find((r) => r.exits.length);
    if (!target) throw new Error('no row with an exit to edit (D265)');
    const anchor = firstPerDateExit(h);
    const newAnchor = anchor.replace(/data-rsvp-date="[^"]+"/, 'data-rsvp-date="2027-06-06"');
    let out = h.replace(`<li data-surface="row" data-date="${target.date}"`, '<li data-surface="row" data-date="2027-06-06"');
    out = out.replace(anchor, newAnchor);
    if (out === h) throw new Error('planting exit-not-a-record changed nothing (D265)');
    return out;
  }, '/dates'],
  // 5. the claim's words leave the page and the gate's needle no longer matches: every "RSVP on Meetup" -
  // the row link's label and the closing's - becomes "Sign up", so the doors stay and the claim goes.
  ['claim-needle-stale', (h) => h.replace(/RSVP on Meetup/g, 'Sign up'), '/dates'],
  // 6. the promise kept, the rows gone: a claim printed on a page with nothing to back it.
  ['claim-without-rows', (h) => {
    const ul = /<ul[^>]*data-row-list[\s\S]*?<\/ul>/.exec(h);
    if (!ul) throw new Error('the /dates row list is not in the built page (D265)');
    return h.slice(0, ul.index) + h.slice(ul.index + ul[0].length);
  }, '/dates'],
  // 7. an anchor in the wrong row: the handle disagrees with the row it sits in.
  ['row-page-not-the-record (handle)', (h) => h.replace(/data-rsvp-date="(\d{4}-\d{2}-\d{2})"/, 'data-rsvp-date="2026-01-01"'), '/dates'],
  // 8. F11 as it shipped: the band sends the reader to a role nobody names.
  ['ask-names-no-one', (h) => h.replace(BAND_ASK, 'Ask for the host; they\'re usually the one with the math book.'), '/'],
  // 9. the same defect in a different verb: contact a role, no name.
  ['ask-names-no-one (contact phrasing)', (h) => h.replace(BAND_ASK, 'Contact the coordinator before the meeting if you want a seat.'), '/'],
  // 10. the exemption, guarded: the band names the published person, so the role-ask is actionable. Same
  //     shape as src/content.json's own correction field (D558): the operator supplies the name.
  ['control-band-names-a-person', (h) => h.replace(BAND_ASK, `Ask for the host; ${leadership ?? 'the named contact'} is usually the one with the math book.`), '/'],
  // 11. clean control for the band rule: the page that owns no rows, as it ships.
  ['control-shipped-band', null, '/'],
];

let wrong = 0;
console.log(`check:claim-link selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, route] of CASES) {
  let got;
  try { got = plant(expected, mutator, route); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected.startsWith('control-')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const rule = expected.split(' (')[0];
  const ok = got.includes(rule);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${rule}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}

// The derivation assertions: the promise must be satisfiable by the data, and the needle must still be the
// sentence the copy index claims. A gate whose needle no longer matches the shipped sentence is a gate that
// stopped measuring (D413).
const intents = JSON.parse(readFileSync(INTENTS, 'utf8'));
const row = (intents.intents ?? intents).find((i) => i.id === 'I21');
const needleOk = !!row?.needles?.some((n) => CLAIM.includes(n) || n.includes(CLAIM));
console.log(`  ${needleOk ? 'ok   ' : 'WRONG'} claim-needle-matches-index: I21 declares ${JSON.stringify(row?.needles)}; this gate searches "${CLAIM}"`);
if (!needleOk) wrong++;

const rows = publishableRows(snapshot.events ?? []).rows;
const withPages = rows.filter((r) => sourceEventPage(r));
const distinct = new Set(withPages.map((r) => sourceEventPage(r)));
const derived = withPages.length === rows.length && distinct.size === withPages.length;
console.log(`  ${derived ? 'ok   ' : 'WRONG'} every-record-has-its-own-page: ${rows.length} publishable row(s), ${withPages.length} with a calendar page, ${distinct.size} distinct URL(s) - the claim can only be kept if each date's record carries its own page (calendar-event host: ${CALL_TO_ACTION['calendar-event']?.host})`);
if (!derived) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length + 2} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);