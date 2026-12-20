#!/usr/bin/env node
// check:cta-duplicates — no declared ask region on a built page paints two control-weighted links to one destination.
//
//   npm run check:cta-duplicates            # over the built dist/client
//   npm run check:cta-duplicates:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-cta-duplicates.mjs --dist dist/client
//
// WHY THIS GATE EXISTS (MS49, S128, D511 — the operator's walk of 2026-11-28, ask 2: "there are two button
// links right next to each other on the root page: '2 more dates' and 'All dates'. We should have only one.").
// The defect was real, was fixed by hand, and nothing in the 106-step set could see it come back. Two controls
// to one page is not a cosmetic duplication: it makes the page's own hierarchy unreadable — the visitor has to
// decide which of two identical promises to press, and the site's whole control grammar (DESIGN.md "One page,
// one primary", `check:primary-action`, `check:cta-context`, `check:section-scope` R2) rests on a control
// meaning something.
//
// What "region" means here, and why it is the unit. The artifact already declares its ask regions: every
// control's context is a `data-cta-block` element (S090, D467 — the element that says what the click does),
// and `scripts/check-cta-context.mjs` reads the same handle. A region is therefore not a guess about layout;
// it is the element the site itself names as the context for those asks. Two buttons inside one region to one
// destination is the defect the operator named. Two buttons in two different regions to one destination is the
// ordinary grammar of a site — the hero and the footer band both point at `/join` — so the gate reports that
// as a census line, not a failure, and says so in its own output.
//
// Findings, each named:
//   FAIL duplicate-control-destination  two anchors carrying `data-control` inside one `data-cta-block`
//                                       whose destinations normalize to the same address
//   FAIL same-page-fragment-split       two control-weighted anchors in one region aimed at the same page
//                                       through two different fragments (`/chat` and `/chat#threads`) — one
//                                       page, two promises, the same reader-confusion in a smaller dose
//   INFO region census                  every destination a page paints more than once, and where
//
// Deliberately NOT enforced: that a destination appear once per PAGE (see above); that a quiet link — the
// underlined label a date row carries, which by rule has no `data-control` (D139, D220) — duplicate a control
// in the same region: a row's own link and the band's button are different instruments, and the detector keys
// on control weight on purpose. The selftest mutates that weight to prove the rule really reads it (D471).
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { servedRoutes, pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const DIST = resolve(args.includes('--dist') ? args[args.indexOf('--dist') + 1] : 'dist/client');

const BLOCK = /<div\b[^>]*data-cta-block="([^"]*)"[^>]*>/g;
const ANCHOR = /<a\b[^>]*>/g;
const CONTROL = /\bdata-control="([^"]*)"/;

/** The address a visitor lands on, in the form a duplicate is visible in.
 *  - an in-page jump (`#top`) is not a destination, so it returns null and is never compared;
 *  - an internal path is normalised the way `check:route-targets` normalises it: no trailing slash,
 *    `/index.html` folded to `/`, fragment kept because `/chat#threads` is a different promise from `/chat`;
 *  - an external URL keeps its host and path (with `www.` folded and a trailing slash dropped) but loses its
 *    tracking query, because `?utm_source=x` and no query are the same page for the reader deciding what to press. */
const normalize = (href) => {
  const h = String(href ?? '').trim();
  if (!h || h.startsWith('#')) return null;
  if (/^https?:\/\//i.test(h)) {
    let u;
    try { u = new URL(h); } catch { return h; }
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    const path = u.pathname.replace(/\/+$/, '') || '/';
    const query = [...u.searchParams.keys()]
      .filter((k) => !/^utm_|^ref$|^source$|^igshid$/i.test(k))
      .map((k) => `${k}=${u.searchParams.get(k)}`)
      .join('&');
    return `${host}${path}${query ? `?${query}` : ''}`;
  }
  const [path, frag] = h.split('#');
  const clean = (path.replace(/\/+$/, '') || '/').replace(/\/index\.html$/i, '/');
  return clean + (frag ? `#${frag}` : '');
};

/** The href inside an anchor tag, or null for a bare `<a>` (an anchor with no destination cannot be a duplicate). */
const hrefOf = (tag) => {
  const m = /\bhref="([^"]*)"/.exec(tag);
  return m ? m[1] : null;
};

/** The visible words of an anchor, with markup and the sr-only suffix reduced to text — so a finding can
 *  quote what the reader actually saw rather than a handle. */
const wordsOf = (html, start) => {
  const close = html.indexOf('</a>', start);
  const inner = html.slice(start, close < 0 ? start + 200 : close);
  return inner.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
};

/** The subtree of a block element: everything up to its matching `</div>`. Depth is counted on `div` only,
 *  which is what a `data-cta-block` is, so void elements (`<img>`, `<br>`) and nested `<a>`/`<span>` pairs
 *  cannot throw the count off. `check:cta-context` walks regions the same way. */
const regionOf = (html, startIdx) => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(/<(\/?)div\b[^>]*>/g)) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index);
  }
  return html.slice(startIdx);
};

/** Pure verdict over `[{route, html}]` so the selftest plants markup without a build (D118). */
export const regionFindings = (regions) => {
  const fails = [];
  const census = [];
  for (const { route, region, ids } of regions) {
    const byDest = new Map();
    for (const m of region.matchAll(ANCHOR)) {
      const tag = m[0];
      if (!CONTROL.test(tag)) continue;                 // a quiet label is not a control (D139)
      const href = hrefOf(tag);
      const dest = normalize(href);
      if (!dest) continue;
      const role = CONTROL.exec(tag)[1];
      const words = wordsOf(region, m.index);
      if (!byDest.has(dest)) byDest.set(dest, []);
      byDest.get(dest).push({ role, href, words });
    }
    for (const [dest, controls] of byDest) {
      if (controls.length < 2) continue;
      const list = controls.map((c) => `"${c.words}" (${c.role} → ${c.href})`).join(' and ');
      fails.push({
        rule: 'duplicate-control-destination',
        detail: `${route}: the region declaring ${ids} paints ${controls.length} controls to ${dest} — ${list}. One region, one destination, one button (MS49 ask 2): the reader cannot rank two identical promises, and the region's own data-cta-block handle says they are the same ask.`,
      });
    }
    // The smaller dose of the same confusion: two controls aimed at one PAGE through two different scroll
    // targets. Group by path, and fire only when the paths collide while the full destinations do not - an
    // exact collision is already reported above, and reporting both would double-count one edit.
    const byPath = new Map();
    for (const dest of byDest.keys()) {
      const path = dest.split('#')[0];
      if (!byPath.has(path)) byPath.set(path, new Set());
      byPath.get(path).add(dest);
    }
    for (const [path, dests] of byPath) {
      if (dests.size < 2) continue;
      fails.push({
        rule: 'same-page-fragment-split',
        detail: `${route}: the region declaring ${ids} sends the reader to ${path} by ${dests.size} different addresses (${[...dests].join(', ')}). One region, one page, one way in - a fragment is a scroll position, not a second destination.`,
      });
    }
    for (const [dest, controls] of byDest) {
      if (controls.length > 1) census.push(`${route}: ${dest} painted ${controls.length}x inside one region (${controls.map((c) => c.role).join('/')})`);
    }
  }
  return { fails, census };
};

/** Page-level census: a destination painted by controls in two different regions. Reported, never failed —
 *  hero and band pointing at the same page is how a site works; the operator's defect was two buttons in one
 *  region. Kept as a line so a reviewer sees the repetition rather than having to count it. */
const pageCensus = (pages) => {
  const out = [];
  for (const p of pages) {
    const count = new Map();
    for (const m of p.html.matchAll(ANCHOR)) {
      const tag = m[0];
      if (!CONTROL.test(tag)) continue;
      const dest = normalize(hrefOf(tag));
      if (!dest) continue;
      count.set(dest, (count.get(dest) ?? 0) + 1);
    }
    for (const [dest, n] of count) if (n > 1) out.push(`${p.route}: ${dest} as a control ${n}x on the page (in ${n === 2 ? 'two regions' : 'several regions'}) — census, not a failure`);
  }
  return out;
};

const regionsIn = (html) => [...html.matchAll(BLOCK)].map((m) => ({ region: regionOf(html, m.index), ids: m[1] }));

// A route is a file: `/404` is emitted as `404.html`, not `404/index.html`. The resolver lives in
// design/emitted-routes.mjs for exactly that reason - the first version of this gate built every path as
// `<route>/index.html` and read five of the six pages the build emitted (@measured 2026-11-29).
const pagesFrom = (dist) => servedRoutes(dist)
  .map((route) => { const f = pageFile(route, dist); return f ? { route, html: readFileSync(f, 'utf8') } : null; })
  .filter(Boolean);

if (!SELFTEST) {
  if (!existsSync(DIST)) { console.error(`check:cta-duplicates: no ${DIST} - run npm run build first`); process.exit(2); }
  const pages = pagesFrom(DIST);
  const regions = pages.flatMap((p) => regionsIn(p.html).map((r) => ({ ...r, route: p.route })));
  const controls = pages.reduce((n, p) => n + [...p.html.matchAll(ANCHOR)].filter((m) => CONTROL.test(m[0])).length, 0);
  console.log(`check:cta-duplicates - ${pages.length} page(s), ${regions.length} declared ask region(s), ${controls} control-weighted anchor(s) @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  const { fails } = regionFindings(regions);
  for (const l of pageCensus(pages)) console.log(`  INFO ${l}`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - no region paints two controls to one destination');
  process.exit(0);
}

// ---------------- selftest: plant each defect in a copy of dist, require the named FAIL
const SCRATCH = resolve('.design/tmp-cta-duplicates-selftest');

/** Mutate one built page and return the findings for that page's regions only, so a planting cannot be
 *  "caught" by an unrelated region elsewhere in the artifact. `guard` names an ask region the page must
 *  still declare after the mutation - that is what turns a silent planting into a visible error (D265). */
function plant(name, mutator, target = 'index.html', guard = 'dates-page') {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = join(dir, target);
  if (!existsSync(file)) throw new Error(`${target} is not in the built artifact - the walker cannot plant on a page the build did not emit`);
  // Zero state (from 2026-12-20): the live hero paints no data-ask region. Index plantings start from the
  // frozen dated render (2026-12-18) - the hero shape the stack pointer sits in when a date is shown.
  if (target === 'index.html') writeFileSync(file, FROZEN_HOME_HTML);
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page`);
  writeFileSync(file, next);
  const route = target === 'index.html' ? '/' : `/${target.replace(/\.html$/, '')}`;
  const regions = regionsIn(next).map((r) => ({ ...r, route }));
  if (!regions.some((r) => r.ids.includes(guard))) throw new Error(`no data-cta-block declaring ${guard} is in ${target} - re-read the component that declares it rather than trusting this planting (D265: a silent planting is a rule that stopped being tested).`);
  return regionFindings(regions).fails.map((f) => f.rule);
}

// The route walker itself is a rule, so it is tested as one. A gate that reads five of the six pages the
// build emits is a gate that passes by not looking.
const walked = pagesFrom(DIST);
const emitted = servedRoutes(DIST);
if (walked.length !== emitted.length) {
  const missed = emitted.filter((r) => !walked.some((p) => p.route === r)).join(', ');
  console.error(`check:cta-duplicates:selftest: the walker read ${walked.length} of the ${emitted.length} routes the build emitted (unread: ${missed}) - a page-file resolver that assumes <route>/index.html skips every flat-emitted route; use pageFile() in design/emitted-routes.mjs`);
  process.exit(1);
}

// MS52 (S132, D516): the stack is ONE anchor that carries the plates and the count, so this selftest reads the
// shipped anchor off its handle instead of quoting its bytes. A literal string of class names rots the day the
// markup moves and the planting then matches nothing - the silent-planting defect D265 names, which is exactly
// what the old literal did when MS52 moved the class list. `data-event-stack` is the handle check:card-size,
// check:schedule-window and check:section-scope already treat as the contract (D173), so a missing handle
// throws rather than passing quietly.
// Frozen dated render (2026-12-18): the live hero paints no data-ask region in zero state.
const FROZEN_OUT = resolve('.design/rendered-cta-duplicates-selftest');
const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
if (frozenRender.status !== 0) { console.error(`check:cta-duplicates:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
const FROZEN_HOME_HTML = readFileSync(join(FROZEN_OUT, 'index.html'), 'utf8');
if (!FROZEN_HOME_HTML.includes('data-ask')) { console.error('check:cta-duplicates:selftest: frozen render paints no data-ask region - re-derive the frozen clock (D265).'); process.exit(1); }
const heroHtml = FROZEN_HOME_HTML;
const REAL_STACK = (/<a\b[^>]*data-event-stack[\s\S]*?<\/a>/.exec(heroHtml) ?? [])[0];
// The overflow pointer paints only when the hero has dates it is NOT printing (stackCount > 0), and a
// window with one upcoming date legitimately paints none @measured 2026-12-10. The duplicate-control rule
// is state-free, so when the artifact carries no pointer the plantings use a fixture anchor keyed to the
// same handle - and say so out loud, because a selftest that substitutes a fixture quietly is the
// silent-planting trap wearing a different hat (D265).
const STACK = REAL_STACK ?? '<a href="/dates" data-cta="dates-page-fixture" data-control="secondary" data-event-stack class="px-4 py-4 rounded-control inset-shadow-rule text-label font-semibold text-ink tabular-nums lining-nums">2 more dates</a>';
if (!REAL_STACK) console.log('note: the build paints no overflow pointer (stackCount is 0); the stack plantings use a fixture anchor keyed to the data-event-stack handle');
/** The page as the stack plantings need it: the real pointer when the build paints one, the fixture
 *  inserted into the hero's own `data-ask` region when it does not - the region the real pointer sits in,
 *  so a planted duplicate lands in the same declared block either way. */
const withStack = (h) => {
  if (REAL_STACK) return h;
  const m = /<div data-ask\b[^>]*>/.exec(h);
  if (!m) throw new Error('the hero paints no data-ask region to plant the fixture stack anchor into (D265)');
  return h.replace(m[0], `${m[0]}${STACK}`);
};

const SECOND = STACK.replace(/>\d+ more (?:date|dates)/, '>All dates');
if (SECOND === STACK) {
  console.error('check:cta-duplicates:selftest: the stack anchor has no "N more date(s)" count to rename - the count is what makes it the overflow affordance (D265).');
  process.exit(1);
}
// The footer band's own exit anchor, as the artifact paints it. It carries NO data-control (band links are
// quiet by rule), which makes it the second half of the region test: planting a control-weighted twin of it
// in the band fires, while the quiet original never does.
const BAND = '<a href="/events.ics" data-cta="calendar-feed" class="py-2 text-label font-medium hover:text-accent-on-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-band-text">Add to a calendar</a>';
if (!readFileSync(pageFile('/', DIST), 'utf8').includes(BAND)) {
  console.error('check:cta-duplicates:selftest: the shipped band anchor this selftest edits is not in dist/client/index.html - re-read Footer.astro and re-derive the planting rather than trusting this line (D265).');
  process.exit(1);
}
const CASES = [
  // The artifact itself, unmutated, is the clean control: it proves the gate reads the shipped regions and
  // finds nothing in them (D265), and that `/`'s /join control in TWO different regions is not the defect.
  ['control-shipped-artifact', null],
  // The defect as the operator saw it: the deleted "All dates" button put back beside "2 more dates".
  ['duplicate-control-destination', (h) => withStack(h).replace(STACK, `${STACK}\n${SECOND}`)],
  // The same destination, a different role: a primary and a secondary to one page inside one region.
  ['duplicate-control-destination', (h) => withStack(h).replace(STACK, `${STACK.replace('data-control="secondary"', 'data-control="primary"')}\n${SECOND}`)],
  // The duplicate in a region the hero is not: the exit band gets a second control to the feed. Proves the
  // rule is every declared region, not one hand-picked component.
  ['duplicate-control-destination', (h) => h.replace(BAND, `${BAND}\n<a href="/events.ics" data-cta="calendar-feed-2" data-control="secondary">Calendar feed</a>\n<a href="/events.ics" data-cta="calendar-feed-3" data-control="secondary">Add to a calendar</a>`)],
  // Normalisation proof: `www.` and a trailing slash are the same page for the reader deciding what to press,
  // so a detector comparing raw strings would call this pair clean.
  ['duplicate-control-destination', (h) => withStack(h).replace(STACK, `${STACK}\n<a href="https://www.meetup.com/minneapolis-mathematics-book-club/" data-cta="meetup-a" data-control="secondary">Meetup</a>\n<a href="https://meetup.com/minneapolis-mathematics-book-club" data-cta="meetup-b" data-control="secondary">Meetup again</a>`)],
  // MS52 (S132, D516): the pile IS the control now, so it may not contain a second one. HTML5 §4.5.1 makes an
  // anchor with an interactive descendant invalid content, and the operator's ask 2 is the same rule in the
  // reader's terms: one promise, one press. The planting nests a control inside the stack anchor, which is the
  // shape a future edit reaches for when someone wants "All dates" next to the count.
  ['duplicate-control-destination', (h) => withStack(h).replace(STACK, STACK.replace(/(\d+) more (?:date|dates)/, '<a href="/dates" data-cta="dates-page-nested" data-control="secondary">All dates</a> $1'))],
  // One page, two scroll targets: the smaller dose of the same confusion.
  ['same-page-fragment-split', (h) => withStack(h).replace(STACK, `${STACK}\n<a href="/dates#full-list" data-cta="dates-list" data-control="secondary" class="inline-flex">the full list</a>`)],
  // A quiet label duplicating the control must NOT fire: the rule keys on control weight, not on hrefs (D139).
  ['control-weight-clean', (h) => withStack(h).replace(STACK, `${STACK}\n<a href="/dates" data-cta="dates-page" class="text-label text-ink underline">dates</a>`)],
  // Three controls, three destinations: many asks in one region is the site's grammar, not a duplicate.
  ['distinct-destinations-clean', (h) => withStack(h).replace(STACK, `${STACK}\n<a href="/chat" data-cta="chat-page-2" data-control="secondary">the chat</a>\n<a href="/past" data-cta="past-page" data-control="secondary">past meetings</a>`)],
  // The walker must reach `/404`, which the build emits as `404.html`. Same rule, a route no hand-written
  // list would have named. Two controls, because the band's own link is quiet by rule (D139).
  ['duplicate-control-destination', (h) => h.replace(BAND, `${BAND}\n<a href="/events.ics" data-cta="calendar-feed-404a" data-control="secondary">Calendar feed</a>\n<a href="/events.ics" data-cta="calendar-feed-404b" data-control="secondary">Add to a calendar</a>`), '404.html', 'calendar-feed'],
];

let wrong = 0;
console.log(`check:cta-duplicates selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator, target = 'index.html', guard = 'dates-page'] of CASES) {
  let got;
  try { got = plant(expected, mutator, target, guard); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected.endsWith('-clean') || expected === 'control-shipped-artifact') {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
  } else {
    const ok = got.includes(expected);
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
    if (!ok) wrong++;
  }
}

// The mutation D471 demands: take the control weight away from the duplicate and the rule goes silent. That
// proves the detector reads `data-control` rather than any anchor with a matching href - the quiet row label
// is the case the rule must not touch (D139).
const pair = (weight) => `<a href="/x" data-cta="other"${weight ? ' data-control="secondary"' : ''}>x</a><a href="/x" data-cta="other2"${weight ? ' data-control="secondary"' : ''}>y</a>`;
const withWeight = regionFindings([{ route: '/', region: pair(true), ids: 'x-page' }]).fails.length;
const withoutWeight = regionFindings([{ route: '/', region: pair(false), ids: 'x-page' }]).fails.length;
const mutationOk = withWeight === 1 && withoutWeight === 0;
console.log(`  ${mutationOk ? 'ok   ' : 'WRONG'} mutation: the pair fires while both carry control weight (${withWeight} finding) and goes silent when the weight is removed (${withoutWeight} finding)`);
if (!mutationOk) wrong++;

rmSync(SCRATCH, { recursive: true, force: true });
console.log(wrong ? `FAIL ${wrong} of ${CASES.length + 1} cases wrong` : `ok - ${CASES.length} cases + the control-weight mutation, ${wrong} wrong`);
process.exit(wrong ? 1 : 0);
