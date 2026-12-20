#!/usr/bin/env node
// check:tonal-mass — G4 of the round-9 composition brief: exactly ONE tonal mass per route, and it is the
// next date.
//
//   npm run check:tonal-mass            # over the ruled routes, off the served artifact
//   npm run check:tonal-mass:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-tonal-mass.mjs --show   # every band found, with its facts
//
// WHY (composition brief 2026-12-09 §4, operator-confirmed goal): "Exactly one element per route with
// `background: var(--color-ink)` — D89's band, used as the anchor it was reserved to be. It contains: the
// next date, the venue, one `--color-accent-on-ink` control. Everything else on the page is paper, hairline
// and ink." The thesis of the round is that the composition has no anchor; this gate is the rule that keeps
// the fix from drifting into two anchors or into a ribbon with nothing in it.
//
// WHAT COUNTS AS A MASS, and what does not. The ink fill is painted by two shapes in the tree: the
// `.tonal-band` scope in `src/styles/global.css` (the composition mass) and the Tailwind `bg-ink` utility
// (the footer, the skip link, and the small primary controls). The rule reads the COMPOSITION, so:
//   - exactly one element per ruled route carries `tonal-band`;
//   - any OTHER non-interactive, non-footer element painting `bg-ink` outside that band is a second mass
//     (`second-ink-mass`) — the shape the brief refuses;
//   - the footer keeps its ink fill as the site's EXIT (D115, `check:page-exit`) — chrome, not mass; the
//     skip link is sr-only chrome; an interactive element (`a`/`button`) carrying `bg-ink` is a CONTROL
//     (D139 reserves the page's primary for controls), not a mass; and inside the band,
//     `.tonal-band [data-control="primary"]` in global.css re-paints the control's fill to
//     `--color-accent-on-ink`, so a `bg-ink` control there carries the band's accent, not a second mass.
//
// WHAT THE MASS MUST CARRY (§4's own list): the next date — a `<time datetime="YYYY-MM-DD">` inside the
// band whose date is one the page of record (`/dates`) actually prints (D340's rule, extended to the band:
// the band is a teaser for the record, not a second calendar — `check:dated-surfaces` holds the same pair
// for the hero); the venue — a `data-venue-name`/`data-venue-key` handle (D173); and one accent-on-ink
// control — an element inside the band carrying `text-accent-on-ink`/`bg-accent-on-ink`, or
// `data-control="primary"`, which the band's CSS scope paints in the band's accent. The EXACTLY-one-accent
// count per viewport band is §5's rule and lands with G3 `check:colour-priority` (task-4); this gate holds
// the band carries at least the one §4 names.
//
// What FAILS:  tonal-mass-count       - a ruled route with zero or two-plus `tonal-band` elements.
//           second-ink-mass       - a bg-ink mass outside the band that is not footer, skip link or control.
//           tonal-mass-no-date      - the band paints no `<time>` date at all (a ribbon is not a band).
//           tonal-mass-date-unruled - the band's date is none the page of record prints (D340).
//           band-handle-mismatch    - the band's `data-date` handle disagrees with its painted `<time>`.
//           tonal-mass-no-venue     - the band carries no venue handle.
//           tonal-mass-no-control   - the band carries no accent-on-ink control.
//           tonal-mass-unruled      - a route outside the ruled list carries a band; rule it or remove it.
// What stays SILENT (each is a control in the selftest): the footer's ink exit, the sr-only skip link, a
// `bg-ink` primary control on paper, and the same control inside the band (re-painted to the accent).
// Instrument-blind states exit **2**, not 0: no artifact, a ruled route with no readable page, or a walker
// that reads no bands at all (D117: a gate that audits nothing passes by not looking).
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const show = args.includes('--show');
const DIST = (() => { const i = args.indexOf('--dist'); return resolve(i < 0 ? 'dist/client' : args[i + 1]); })();

/** The routes the composition brief rules. A route joins this list when a brief or an operator letter names
 *  its band; the row names the ruling, because a list without a citation is a memory (D155's rule). */
export const RULED = [
  ['/', 'composition brief 2026-12-09 §4 — the meeting block: the hero card drawn as the band (`EventCard` `band` prop), D340\'s one computed next meeting inside it.'],
  ['/dates', 'composition brief 2026-12-09 §4 — "On /dates the band is the first row\'s stamp": `Schedule.astro` marks row 0, `EventRow` passes the band to its card.'],
  // Round 20 item 11 (the critic's Sin 6, operator-routed 2026-12-15) demoted `/join` and `/chat` to
  // `MeetingPointer.astro`'s one-line link: the band left both routes, and the round-9 §4 ruling that put
  // them here left with it. The routes stay UNRULED on purpose — `tonal-mass-unruled` fires if a band ever
  // returns to either without a new letter naming one, which is the regression rule the demotion wants.
];
const ruledRoutes = () => RULED.map(([r]) => r);

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAWTEXT = new Set(['script', 'style', 'template', 'head']);
const INTERACTIVE = /^(a|button|summary|input|select|textarea)$/;

/** The same byte walk `check:stray-number` uses: elements with tag, attrs, start and parent, comments and
 *  raw-text excluded. One walker per gate keeps the parser surface small; this gate needs parents (the band
 *  is judged by its descendants) and stray-number needed own-text. */
function walkPage(html) {
  const els = new Map();
  const stack = [];
  let i = 0, id = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? html.length : e + 3; continue; }
    const m = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)\s*(\/?)>/y;
    m.lastIndex = lt;
    const hit = m.exec(html);
    if (!hit) { i = lt + 1; continue; }
    const closing = hit[1] === '/';
    const tag = hit[2].toLowerCase();
    const selfClose = hit[4] === '/';
    if (closing) {
      for (let k = stack.length - 1; k >= 0; k--) if (els.get(stack[k]).tag === tag) { stack.length = k; break; }
    } else if (!selfClose && !VOID.has(tag)) {
      const mine = ++id;
      els.set(mine, { id: mine, tag, attrs: (hit[3] || '').trim(), start: lt, parent: stack[stack.length - 1] ?? null });
      stack.push(mine);
      if (RAWTEXT.has(tag)) {
        const close = new RegExp('</' + tag + '>', 'i');
        const re = close.exec(html.slice(lt));
        i = re ? lt + re.index + re[0].length : html.length;
        for (let k = stack.length - 1; k >= 0; k--) if (els.get(stack[k]).tag === tag) { stack.length = k; break; }
        continue;
      }
    }
    i = lt + hit[0].length;
  }
  return els;
}

const attrOf = (attrs, name) => {
  const m = new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i').exec(attrs || '');
  return m ? m[1] : null;
};
const classHas = (attrs, name) => new RegExp(`(?:^|\\s)${name}(?:\\s|$)`).test(attrOf(attrs, 'class') || '');
const descendants = (el, els) => {
  const out = [];
  for (const e of els.values()) { for (let p = e.parent; p != null; p = els.get(p)?.parent ?? null) if (p === el.id) { out.push(e); break; } }
  return out;
};

/** Pure verdict over {route, html} records so the selftest plants in memory and never writes a page.
 *  `recordDates` is what the page of record (/dates) prints, in document order; the band's date is judged
 *  against it, the way the hero's is (D340), and not against a re-derived clock. */
export function verdict(pages) {
  const fails = [];
  const bands = [];
  const ruled = new Set(ruledRoutes());
  // The page of record's dates, read off the served /dates bytes (the same read check:dated-surfaces makes).
  // The band's date is judged against it here, the way the hero's is (D340): a band naming a date /dates does
  // not print is a second calendar. It lives in the pure verdict so the selftest's plantings reach it.
  const recordPage = pages.find((p) => p.route === '/dates');
  const record = recordPage ? [...recordPage.html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]) : [];
  // Zero state (live from 2026-12-20): the page of record prints no date, so no route paints a band - the
  // band IS the next date. Zero bands is the designed empty state then, not a missing anchor.
  const zeroState = record.length === 0;
  for (const p of pages) {
    const els = walkPage(p.html);
    const pageBands = [...els.values()].filter((e) => classHas(e.attrs, 'tonal-band'));
    const inRuled = ruled.has(p.route);
    if (!inRuled && pageBands.length) {
      fails.push(
        `${p.route} carries ${pageBands.length} \`tonal-band\` element(s) but is not a ruled route ` +
        `(${ruledRoutes().join(', ')}). The composition brief rules a band per named route; either add ${p.route} ` +
        `to the ruled list with its ruling, or take the band off the page.`
      );
    }
    if (!inRuled) continue;
    if (zeroState && pageBands.length === 0) continue; // no next date, no band - see above
    if (pageBands.length !== 1) {
      fails.push(
        `${p.route} paints ${pageBands.length} tonal bands (composition brief 2026-12-09 §4: exactly one per route - ` +
        `D89's band as the anchor it was reserved to be). ${pageBands.length === 0 ? 'The page has no tonal mass: nothing anchors the composition. Draw the next date as the band (the hero card on /, the first row on /dates).' : 'Two anchors is no anchor: take one of them back to paper, hairline and ink.'}`
      );
    }
    for (const band of pageBands) {
      const kin = descendants(band, els);
      bands.push({ route: p.route, band, kin });
      // The next date: a painted <time>, and one the record prints.
      const times = kin.filter((e) => e.tag === 'time' && attrOf(e.attrs, 'datetime'));
      if (!times.length) {
        fails.push(
          `${p.route}'s tonal band paints no <time datetime> date. §4: the band contains the next date; a dark ` +
          `block with no date is the ribbon this gate exists to refuse (the hero card and the first row each ` +
          `print the date inside a <time> today).`
        );
      } else {
        const painted = times[0].attrs.match(/datetime="(\d{4}-\d{2}-\d{2})"/)?.[1] ?? null;
        const handle = attrOf(band.attrs, 'data-date');
        if (handle && painted && handle !== painted) {
          fails.push(
            `${p.route}'s tonal band carries data-date="${handle}" but paints <time datetime="${painted}">. ` +
            `The handle and the painted bytes are one fact (D173); a band whose handle disagrees with its date ` +
            `is a date no gate can compare with the page of record.`
          );
        }
        const date = painted ?? handle;
        bands[bands.length - 1].date = date;
        if (date && !record.includes(date)) {
          fails.push(
            `${p.route}'s tonal band says the next meeting is ${date} and the page of record prints none of ` +
            `${record.join(', ') || 'no date at all'}. The band is a teaser for the record (composition brief ` +
            `2026-12-09 §4; D340's rule for the hero, extended): it must name one of the dates /dates paints.`
          );
        }
      }
      // The venue: a handle the card-parity family already reads.
      if (!kin.some((e) => attrOf(e.attrs, 'data-venue-name') || attrOf(e.attrs, 'data-venue-key')) &&
          !attrOf(band.attrs, 'data-venue-name') && !attrOf(band.attrs, 'data-venue-key')) {
        fails.push(
          `${p.route}'s tonal band carries no venue handle (data-venue-name / data-venue-key). §4: the band ` +
          `contains the next date, THE VENUE, and one control - the room is one of the three facts.`
        );
      }
      // One accent-on-ink control: the band's accent, by class or by the primary-control scope.
      const accent = kin.some((e) => classHas(e.attrs, 'text-accent-on-ink') || classHas(e.attrs, 'bg-accent-on-ink') || attrOf(e.attrs, 'data-control') === 'primary') ||
        classHas(band.attrs, 'text-accent-on-ink');
      if (!accent) {
        fails.push(
          `${p.route}'s tonal band carries no accent-on-ink control. §4: one \`--color-accent-on-ink\` control ` +
          `sits in the band - the quiet exit link (text-accent-on-ink) or the primary control the band's CSS ` +
          `scope re-paints (data-control="primary").`
        );
      }
    }
    // Second ink mass: bg-ink outside the band that is not chrome.
    for (const e of els.values()) {
      if (!classHas(e.attrs, 'bg-ink')) continue;
      if (e.tag === 'footer') continue;                                   // D115's exit, chrome (check:page-exit)
      if (classHas(e.attrs, 'sr-only')) continue;                         // the skip link, chrome at rest
      const band = pageBands.find((b) => { for (let p = e.parent; p != null; p = els.get(p)?.parent ?? null) if (p === b.id) return true; return false; });
      if (band) {
        if (attrOf(e.attrs, 'data-control') === 'primary') continue;      // re-painted to the accent by the band scope
        fails.push(
          `${p.route} @byte ${e.start}: a \`bg-ink\` element sits INSIDE the tonal band without ` +
          `data-control="primary", so \`.tonal-band [data-control="primary"]\` does not re-paint it - it ` +
          `paints a second ink ground on the band. Give it the band's ground (drop bg-ink) or make it the ` +
          `band's one control.`
        );
        continue;
      }
      if (INTERACTIVE.test(e.tag)) continue;                              // a control on paper (D139), not a mass
      fails.push(
        `${p.route} @byte ${e.start}: <${e.tag}${e.attrs ? ' ' + e.attrs.slice(0, 80) : ''}> paints a second ink ` +
        `mass (bg-ink) outside the tonal band. Composition brief 2026-12-09 §4: exactly one element per route ` +
        `with background: var(--color-ink); the footer (the exit, D115), the skip link and small controls are ` +
        `chrome - a block like this is the second anchor the brief refuses. Take it back to paper.`
      );
    }
  }
  return { fails, bands };
}

/** The page of record's dates, read off the served /dates bytes (the same read check:dated-surfaces makes).
 *  Kept for --show and the selftest's pre-check; the verdict carries the same read. */
function recordDates(pages) {
  const record = pages.find((p) => p.route === '/dates');
  return record ? [...record.html.matchAll(/data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]) : [];
}

function readPages() {
  const routes = servedRoutes(DIST);
  const pages = [];
  const missing = [];
  for (const r of routes) {
    const f = pageFile(r, DIST);
    if (!f) { missing.push(r); continue; }
    pages.push({ route: r, html: readFileSync(f, 'utf8') });
  }
  return { routes, pages, missing };
}

function guardLines(pages, v) {
  const lines = [];
  let ok = true;
  const ruled = ruledRoutes();
  const unread = ruled.filter((r) => !pages.some((p) => p.route === r));
  if (unread.length) {
    ok = false;
    lines.push(`  guard: instrument-blind - no readable page for ruled route(s) ${unread.join(', ')} (run \`npm run build && node scripts/render-snapshot.mjs\`; / and /dates are Worker-rendered, ADR-0012)`);
  } else lines.push(`  guard: all ${ruled.length} ruled routes read (incl. the Worker-rendered half: ${renderedRoutes(DIST).filter((r) => ruled.includes(r)).join(', ')})`);
  if (v.bands.length < ruled.length && recordDates(pages).length) {
    ok = false;
    lines.push(`  guard: instrument-blind - the walker read ${v.bands.length} band(s) across the ruled routes (< ${ruled.length}); a parser that matches no tags finds no bands and cannot be trusted green`);
  } else if (v.bands.length === 0) lines.push('  guard: zero state - the page of record prints no date, so no ruled route paints a band (by design)');
  else lines.push(`  guard: ${v.bands.length} tonal band(s) read, one per ruled route`);
  return { ok, lines };
}

function runGate() {
  if (!existsSync(DIST)) {
    console.error(`check:tonal-mass: no artifact at ${DIST} - run \`npm run build && node scripts/render-snapshot.mjs\` first. This gate reads served pages, so a run with no pages audits nothing.`);
    return 2;
  }
  const { pages, missing } = readPages();
  if (missing.length) { console.error(`check:tonal-mass: instrument-blind - no readable file for ${missing.join(', ')}`); return 2; }
  const v = verdict(pages);
  const g = guardLines(pages, v);
  for (const l of g.lines) console.log(l);
  if (!g.ok) return 2;
  const fails = v.fails;
  if (fails.length) {
    console.error(`check:tonal-mass: ${fails.length} problem(s)`);
    for (const f of fails) console.error('  - ' + f);
    return 1;
  }
  console.log(
    `check:tonal-mass: ok - ${ruledRoutes().length} ruled routes, one tonal band each (the next date ` +
    `${v.bands.map((b) => `${b.route}=${b.date ?? '?'}`).join(', ')}), venue and accent control in every band, ` +
    `no second ink mass anywhere`
  );
  return 0;
}

// Plantings mutate the page strings the gate reads; no file under dist/ or .design/rendered/ is written.
const PLANTINGS = [
  // Round 20 item 11 (the critic's Sin 6, operator-routed 2026-12-15) demoted /chat and /join to
  // MeetingPointer.astro's one-line link, so the band lives on exactly two routes now (/ the hero card,
  // /dates row 0) and every planting that used to key on a /chat or /join band is re-keyed here. A planting
  // keyed to a route the band left measures nothing - the NO-OP guard below is how the selftest says so.
  ['a ruled route with two bands - two anchors is no anchor', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace('</main>', '<div class="tonal-band px-6 py-6">second mass</div></main>') })],
  ['a ruled route with no band - the page loses its anchor', (p) => p.map((x) => x.route !== '/dates' ? x : { ...x, html: x.html.replace('tonal-band ', '') })],
  // Round 10 D2: the band's <time> now carries a nested sr-only span (the wide date) beside the visible
  // hour range, so the plant strips the WHOLE element, not just a flat run. The old `[^<]*` shape read the
  // old flat band and would have silently matched nothing against the nested one - a NO-OP planting, the
  // defect this selftest's own guard exists to catch (D265: a planting that cannot fire is not a detector).
  ['a band that paints no date - the ribbon the brief refuses', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace(/<time[^>]*>[\s\S]*?<\/time>/, '') })],
  // `/` carries TWO data-date handles (the hero wrapper's and the band's); the plant moves every one, so
  // the band's own handle lands on a date the record does not print whichever handle the verdict reads.
  ['a band naming a date the record does not print', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace(/datetime="\d{4}-\d{2}-\d{2}"/g, 'datetime="2027-06-06"').replace(/data-date="\d{4}-\d{2}-\d{2}"/g, 'data-date="2027-06-06"') })],
  ['a second ink mass on paper - a bg-ink block outside the band', (p) => p.map((x) => x.route !== '/dates' ? x : { ...x, html: x.html.replace('</main>', '<div class="bg-ink px-6 py-8">a poster</div></main>') })],
  ['a band with no venue handle', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace(/ data-venue-(?:name|key)="[^"]*"/g, '') })],
  ['a band with no accent-on-ink control', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace(/text-accent-on-ink|decoration-accent-on-ink/g, 'text-ink-3') })],
  ['the band handle disagreeing with the band\'s painted date', (p) => p.map((x) => {
    if (x.route !== '/') return x;
    // The "other" date is derived from the band's OWN painted <time>, never typed: a typed date is a clock
    // reading, and this selftest crossed the 2026-12-09 8pm meeting-end boundary mid-session, where the
    // typed 2026-12-19 became the painted date and the planting measured nothing @caught 2026-12-10.
    const painted = /<time[^>]*datetime="(\d{4}-\d{2}-\d{2})/.exec(x.html)?.[1];
    if (!painted) return x;
    const other = new Date(`${painted}T12:00:00Z`);
    other.setUTCDate(other.getUTCDate() + 7);
    // The band's OWN handle: `/`'s hero wrapper carries a data-date too, and a first-match replace would
    // have moved the wrapper's and left the band's agreeing - a planting the verdict never sees.
    return { ...x, html: x.html.replace(/(<div class="[^"]*tonal-band[^"]*"[^>]*?data-date=")\d{4}-\d{2}-\d{2}/, `$1${other.toISOString().slice(0, 10)}`) };
  })],
  ['an unruled route carrying a band - the list spreading without a ruling', (p) => p.map((x) => x.route !== '/past' ? x : { ...x, html: x.html.replace('</main>', '<div class="tonal-band px-6 py-6">an unruled band</div></main>') })],
];

const CONTROLS = [
  ['the shipped pages - footer exit, skip link and paper controls stay silent', (p) => p],
  // The hero card's exits went quiet on 2026-12-10 (the band's one accent is the ask's primary control), so the
  // old planting — re-paint the first exit's accent to band-text — matched nothing on `/` and measured nothing.
  // This control now plants the situation the band actually ships: a `bg-ink` control carrying
  // `data-control="primary"` inside the band. `.tonal-band [data-control="primary"]` re-paints its fill to the
  // band accent, and the verdict skips it (`data-control="primary"`), so it is the band's control, not a second
  // ink mass. If that skip ever breaks, this planting trips a FALSE POSITIVE and the selftest names it.
  ['a bg-ink primary control inside the band carries the band accent, not a second mass', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace('<div data-ask', '<a href="/dates" class="bg-ink px-4 py-2 text-band-text" data-control="primary">join</a><div data-ask') })],
  ['a bg-ink CONTROL on paper stays silent - interactive, it is a control (D139), not a mass', (p) => p.map((x) => x.route !== '/' ? x : { ...x, html: x.html.replace('</main>', '<a href="/dates" class="bg-ink px-6 py-3 text-band-text">join</a></main>') })],
];

const ASSERTS = [
  ['ruled table', () => {
    // Round 20 item 11 moved the table from four to two: the band lives on / and /dates, and /chat and
    // /join stay UNRULED so `tonal-mass-unruled` fires if a band ever returns to them without a letter.
    if (RULED.length !== 2 || RULED.some(([, why]) => !why || !/\d{4}-\d{2}-\d{2}|D\d{3}/.test(why))) return [false, 'a ruled row carries no ruling or the list is not the composition brief\'s two ruled routes'];
    return [true, `${RULED.length} ruled routes, each naming its ruling`];
  }],
  ['denominator', (ctx) => {
    const served = ctx.pages.map((p) => p.route);
    const unread = ruledRoutes().filter((r) => !served.includes(r));
    if (unread.length) return [false, `ruled route(s) not in the served set: ${unread.join(', ')}`];
    if (!ctx.pages.some((p) => renderedRoutes(DIST).includes(p.route))) return [false, 'no Worker-rendered route in the denominator - the rendered half is unaudited'];
    return [true, `${served.length} served routes read, the ruled routes inside them, Worker-rendered half included`];
  }],
  ['parser + band census', (ctx) => {
    // The shipped artifact DOES carry one band per ruled route; a walker matching no tags finds none, prints
    // ok and audits nothing - the dead-parser trap this gate's template produced.
    const census = ctx.shipped.bands.map((b) => b.route).sort().join(' ');
    if (census !== ruledRoutes().slice().sort().join(' ')) return [false, `band census is "${census || 'nothing'}", expected the ruled routes - the walker is not reading the bands`];
    const dated = ctx.shipped.bands.filter((b) => b.date).length;
    if (dated !== ruledRoutes().length) return [false, `only ${dated}/${ruledRoutes().length} bands read a painted date`];
    return [true, `${ctx.shipped.bands.length} bands read, one per ruled route, each with a painted date (${ctx.shipped.bands.map((b) => `${b.route}=${b.date}`).join(', ')})`];
  }],
];

function runSelftest() {
  if (!existsSync(DIST)) { console.error(`check:tonal-mass:selftest: no artifact at ${DIST} - the plantings mutate served pages, so build first (npm run verify)`); return 2; }
  let { pages, missing } = readPages();
  if (!recordDates(pages).length) {
    // Zero state: the live pages paint no bands for the plantings to edit. Plant against a frozen dated
    // render (2026-12-18) - the band shape the routes paint when a date is inside the window (D265).
    const FROZEN_OUT = resolve('.design/rendered-tonal-mass-selftest');
    const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
    if (frozenRender.status !== 0) { console.error(`check:tonal-mass:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); return 1; }
    pages = servedRoutes(DIST).map((r) => ({ route: r, html: readFileSync(join(FROZEN_OUT, r === '/' ? 'index.html' : `${r.slice(1)}.html`), 'utf8') }));
    missing = [];
  }
  if (missing.length) { console.error(`check:tonal-mass:selftest: no readable file for ${missing.join(', ')} - the selftest cannot plant into pages it cannot read`); return 2; }
  const shipped = verdict(pages);
  const g = guardLines(pages, shipped);
  for (const l of g.lines) console.log(l);
  if (!g.ok) return 2;
  if (shipped.fails.length) {
    console.error('check:tonal-mass:selftest: the shipped artifact already fails the gate - fix it before trusting the selftest');
    for (const f of shipped.fails) console.error('  - ' + f);
    return 1;
  }
  // The shipped bands must also hold against the record, or the selftest plants into a broken page.
  const record = recordDates(pages);
  for (const b of shipped.bands) {
    if (b.date && !record.includes(b.date)) {
      console.error(`check:tonal-mass:selftest: the shipped band on ${b.route} names ${b.date}, which /dates does not print - fix the page before trusting the selftest`);
      return 1;
    }
  }

  let cases = 0, wrong = 0;
  for (const [label, mutate] of PLANTINGS) {
    cases++;
    const planted = mutate(pages);
    const changed = planted.some((p, i) => p.html !== pages[i].html);
    if (!changed) { wrong++; console.error(`  NO-OP PLANTING (measures nothing): ${label}`); continue; }
    const fail = verdict(planted).fails;
    if (fail.length) console.log(`  caught: ${label} -> ${fail[0]}`);
    else { wrong++; console.error(`  NOT caught: ${label}`); }
  }
  for (const [label, mutate] of CONTROLS) {
    cases++;
    const fail = verdict(mutate(pages)).fails;
    if (fail.length) { wrong++; console.error(`  FALSE POSITIVE: ${label} -> ${fail[0]}`); }
    else console.log(`  silent: ${label}`);
  }
  for (const [label, run] of ASSERTS) {
    cases++;
    const [ok, msg] = run({ pages, shipped });
    if (ok) console.log(`  ${label}: ${msg}`);
    else { wrong++; console.error(`  ${label.toUpperCase()}: ${msg}`); }
  }

  if (wrong) { console.error(`check:tonal-mass:selftest: ${wrong} of ${cases} cases wrong`); return 1; }
  console.log(`check:tonal-mass:selftest: ${cases} cases, 0 wrong (${PLANTINGS.length} plantings named, ${CONTROLS.length + ASSERTS.length} controls held) @measured ${new Date().toISOString().slice(0, 10)} by \`node scripts/check-tonal-mass.mjs --selftest\` (Linux native, Node ${process.versions.node})`);
  return 0;
}

if (selftest) process.exit(runSelftest());
if (show) {
  const { pages } = readPages();
  const v = verdict(pages);
  for (const b of v.bands) {
    console.log(`${b.route}: <${b.band.tag} ${b.band.attrs.slice(0, 120)}>`);
    console.log(`  date=${b.date ?? 'none'} venue=${b.kin.map((e) => attrOf(e.attrs, 'data-venue-name') ?? attrOf(e.attrs, 'data-venue-key')).filter(Boolean).join(', ') || 'none'}`);
  }
  process.exit(0);
}
process.exit(runGate());
