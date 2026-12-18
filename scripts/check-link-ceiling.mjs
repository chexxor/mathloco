#!/usr/bin/env node
// check:link-ceiling — no page paints more than 6 destinations outside its own <footer>.
//
//   npm run check:link-ceiling            # every route the artifact serves
//   npm run check:link-ceiling --limit 4  # price a different ceiling (a report, not a ruling)
//   npm run check:link-ceiling:selftest   # plant each defect, require each to FAIL, with clean controls
//
// WHY THIS IS A GATE AND NOT A PROBE ANY MORE (MS81, **S209**, **D604**). The ceiling is a ruled number:
// the operator's rulings letter of 2026-11-16 accepted **R1(a)** — "same-origin is not an exit … No page on
// the site exceeds 6 absolute URLs outside its own `<footer>`" — and **S181**/**D577** (MS76) re-denominated
// that 6 from anchors to **hosts**, which the operator closed as the rule on 2026-12-07 (**S199**/**D594**).
// `DESIGN.md` quotes the per-page numbers, and a claim in a tracked file must name the instrument that
// produced it (**D282**). Until MS81 the rule was enforced from inside `check:rsvp-page`, a gate about dates
// and sign-up clusters, while `design/link-ceiling.mjs` printed the same numbers and exited 0 whatever they
// said — so the rule had two homes (a rule copied into a gate whose name says something else, and a report
// nobody has to read) and `AGENTS.md`'s one-home-per-rule rule was the loser. The rule now has one home: this
// file. `design/link-ceiling.mjs` renders these numbers for a human round; it no longer counts anything.
//
// THE DENOMINATOR (S191/D586, S192/D587). Every route a visitor can reach, not every file the build wrote.
// `/` and `/dates` are rendered at request time (ADR-0012), so `dist/client` holds no file for them and a walk
// of that directory audits 4 pages while the Worker serves 6. The routes come from `design/emitted-routes.mjs`
// through `design/dist-pages.mjs`'s `builtPageFiles()`, and the page bytes come from the same `onePage()` every
// render-truth gate and the communication census read, so a ceiling and a claims count cannot describe two
// different pages (D361). The guard in `instrumentFindings` refuses a short denominator with exit **2** —
// instrument blind, not site wrong — and names the route it lost.
//
// THE COUNT, and the three ways it was measured wrong before:
//   - `href` matched **anywhere** in the attribute list. The run before D373 glued `href=` to `<a ` and read
//     `/chat` 2 where attribute order free reads 3; the ceiling never moved, a per-page number in prose did.
//   - a **destination is a host**, not an anchor and not a URL. A page may paint 8 anchors to 4 hosts and be
//     inside the ceiling; a date's calendar page and its platform pair are one club calendar (**D577**).
//     Anchors and distinct URLs are printed as context only, because they are the numbers that move when the
//     calendar prints another date.
//   - "outside the `<footer>`" is the ruled boundary (**D307** makes the exit band standing chrome every page
//     ships), so the band's own exits are not copy the page spent. A page that ships **no** band has no
//     inside/outside boundary at all, and this gate refuses it rather than charging the band's exits to the
//     page — `check:page-exit` is what requires the band to exist; this is what says the ceiling cannot be
//     judged without it.
//
// WHAT IT DOES NOT DECIDE. Whether a *card* may spend its club-wide exits (the Facebook group URL is painted
// in every card and again in the band of the same page @measured 2026-12-08 by this gate's own printout) is
// not a defect this gate can call: **S194**/**D589** (MS78) and **S195**/**D590** (MS79) ruled that a card's
// ways in read `RSVP on:` plus the platform marks, and tightening that budget is a CTA-budget decision the
// operator holds. So the duplication is PRINTED, per heading block, every run — the measurement a letter
// needs — and never verdicted here.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { builtPageFiles, onePage, pageFromText } from '../design/dist-pages.mjs';
import { servedRoutes } from '../design/emitted-routes.mjs';

/** The ruled ceiling. R1(a) 2026-11-16 as re-denominated by S181/D577 and closed by S199/D594. */
export const CEILING = 6;
/** An anchor that leaves the site. Same scheme test `check:ext-links` uses (S180/D576): an absolute scheme,
 *  so a `geo:` or `mailto:` cannot hide outside the count the way F9's `geo:` hrefs hid outside its old one. */
const ABSOLUTE = /^[a-z][a-z0-9+.-]*:\/\//i;

export const hostOf = (href) => {
  try { return new URL(href).host.toLowerCase(); } catch { return href.toLowerCase(); }
};

/** One page's spend. Pure over a parsed page, so a selftest can plant a defect in bytes it already read. */
export function countPage(page) {
  const outside = page.anchors.filter((a) => ABSOLUTE.test(a.href) && a.zone !== 'exit-band');
  const inBand = page.anchors.filter((a) => ABSOLUTE.test(a.href) && a.zone === 'exit-band');
  const hosts = new Map();
  const urls = new Map();
  const sections = new Map();
  for (const a of outside) {
    const h = hostOf(a.href);
    hosts.set(h, (hosts.get(h) ?? 0) + 1);
    urls.set(a.href, (urls.get(a.href) ?? 0) + 1);
    sections.set(a.section, (sections.get(a.section) ?? 0) + 1);
  }
  const bandUrls = new Set(inBand.map((a) => a.href));
  const dup = new Map();
  for (const a of outside) if (bandUrls.has(a.href)) dup.set(a.href, (dup.get(a.href) ?? 0) + 1);
  return {
    route: page.route,
    anchors: outside.length,
    urls: urls.size,
    urlCount: urls,
    hosts: hosts.size,
    hostList: [...hosts.keys()].sort(),
    bandAnchors: inBand.length,
    bandHosts: new Set(inBand.map((a) => a.host ?? hostOf(a.href))).size,
    hasBand: page.zones.some((z) => z.zone === 'exit-band'),
    dupBand: [...dup].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])),
    // The per-block reading, which is the number the "one exit per row" ask actually needs: not the page's
    // total, but what one date row spends. Grouped by the heading the anchor sits under, the same section
    // attribution the round-5/6/7 censuses use (D361).
    sections: [...sections].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])),
  };
}

/** The rule. One finding per page over the ceiling; one refusal per page whose boundary is missing. */
export function ceilingFindings(rows, limit = CEILING) {
  const out = [];
  for (const r of rows) {
    if (!r.hasBand) {
      out.push({
        rule: 'ceiling-boundary-missing',
        route: r.route,
        detail: `${r.route} ships no <footer> exit band, so the ruled inside/outside boundary does not exist on this page and its ${r.anchors} outbound anchor(s) cannot be split into "the page's spend" and "the band's". The band itself is required by check:page-exit; this gate refuses to judge a ceiling it cannot delimit rather than charging the band's exits to the page.`,
      });
      continue;
    }
    if (r.hosts > limit) {
      out.push({
        rule: 'over-ceiling',
        route: r.route,
        detail: `${r.route} paints ${r.anchors} outbound link(s) outside its own <footer> reaching ${r.hosts} different host(s) from ${r.urls} distinct URL(s) (${r.hostList.join(', ')}); the ruled ceiling is ${limit} destinations outside the footer (R1(a) 2026-11-16, re-denominated to hosts by S181/D577, closed as the rule by S199/D594). The fix is not a copy edit: src/lib/rsvp.mjs's signUpPaths()/splitPaths() decide which exits a date row and the band each own, and a page that reaches somewhere genuinely new is a resolver question first. Measured on the shipped artifact @measured 2026-12-08 by npm run check:link-ceiling: / 5 hosts, /dates 4 hosts from 8 anchors, /past 2, /join 3, /chat 1, /404 1.`,
      });
    }
  }
  return out;
}

/** Instrument guards: a gate that counted the wrong pages, or nothing at all, has not checked anything. */
export function instrumentFindings(rows, served) {
  const out = [];
  const read = rows.map((r) => r.route);
  const missing = served.filter((r) => !read.includes(r));
  if (missing.length) {
    out.push({
      rule: 'ceiling-denominator-short',
      route: missing.join(', '),
      detail: `the ceiling was judged over ${read.length} page(s) while the artifact serves ${served.length}; ${missing.join(', ')} has no bytes read, so a page nobody opened cannot be measured against the ceiling. Rendered routes read their snapshot (.design/rendered/) (ADR-0012); a missing snapshot is check:render-snapshot's failure to fix first.`,
    });
  }
  if (rows.length && rows.every((r) => r.anchors === 0 && r.bandAnchors === 0)) {
    out.push({
      rule: 'ceiling-denominator-empty',
      route: rows.map((r) => r.route).join(', '),
      detail: `the denominator holds ${rows.length} page(s) and zero absolute anchors, so the ceiling has never been compared with anything. A gate whose denominator contains no instance of what it counts is green without checking (S192/D587).`,
    });
  }
  return out;
}

function readAll(dist) {
  return builtPageFiles(dist).map((p) => countPage(onePage(p.file, p.route)));
}

function report(rows, limit, { perSection = true } = {}) {
  for (const r of rows) {
    console.log(`${r.route} — ${r.hosts} destination(s) outside the exit band (${r.anchors} anchors, ${r.urls} distinct URL(s): ${r.hostList.join(', ')}); ${r.bandAnchors} exit-band anchor(s) excluded; ${r.dupBand.length} club-wide URL(s) painted on the page and in the band`);
    if (perSection) for (const [section, n] of r.sections) console.log(`     ${n} anchor(s) under "${section}"`);
  }
  const maxHosts = rows.reduce((m, r) => (r.hosts > m.hosts ? r : m), { hosts: -1, route: '(no pages)' });
  const maxAnchors = rows.reduce((m, r) => (r.anchors > m.anchors ? r : m), { anchors: -1, route: '(no pages)' });
  console.log(`ceiling ${limit} host(s) per page (R1(a) as re-denominated by S181/D577): the page that comes closest is ${maxHosts.route} at ${maxHosts.hosts}; the most anchors on one page is ${maxAnchors.route} at ${maxAnchors.anchors}, counted as context only — a date's calendar page and its platform pair are one club calendar (D577).`);
  for (const r of rows) {
    if (r.dupBand.length) console.log(`context, not a finding: ${r.route} paints ${r.dupBand.map(([u, n]) => `${u} ×${n}`).join(', ')} both on the page and in its own exit band — MS78 (S194/D589) and MS79 (S195/D590) ruled that a card names the platform, so whether a card may spend a club-wide exit is the operator's, not this gate's.`);
  }
}

function selftest() {
  const dist = resolve('dist/client');
  if (!existsSync(dist)) {
    console.error('check:link-ceiling selftest FAIL - no dist/client to plant into: run npm run build first (a selftest that plants on bytes it cannot read proves nothing)');
    return 1;
  }
  const shipped = readAll(dist);
  const served = servedRoutes(dist);
  const others = shipped.filter((r) => r.route !== '/404');
  const rest = shipped.filter((r) => r.route !== '/dates');
  const base = shipped.find((r) => r.route === '/dates') ?? shipped[0];
  if (!base) { console.error('check:link-ceiling selftest FAIL - the artifact holds no page to plant into'); return 1; }

  /** Plant into a real shipped page: mutate its bytes, re-parse with the same reader the live gate uses. */
  function plant(route, mutate, name) {
    const p = builtPageFiles(dist).find((x) => x.route === route);
    if (!p) throw new Error(`no carrying file for ${route} in ${dist} - nothing to plant into`);
    const raw = onePage(p.file, route).raw;
    const html = mutate(raw);
    if (html === raw) throw new Error(`planting "${name}" changed nothing in ${route} - a no-op planting proves nothing`);
    return countPage(pageFromText(html, route));
  }
  const novelHosts = (n, attrs = '') =>
    Array.from({ length: n }, (_, i) => `<a ${attrs}href="https://planted${i + 1}.example.com/">planted ${i + 1}</a>`).join('');
  const reuseHosts = (n, href) =>
    Array.from({ length: n }, (_, i) => `<a href="${href}">reuse ${i + 1}</a>`).join('');
  const existingHref = (row) => [...row.urlCount.keys()][0];
  // The over-ceiling plantings are sized off the ARTIFACT, not typed (D265): the ceiling is crossed when a
  // page reaches CEILING + 1 hosts, and /dates' current count moves with the copy (round 21 §1 took its
  // club-calendar sentence with it: 4 hosts -> 3 @measured 2026-12-18, which turned a typed `novelHosts(3)`
  // into a silent no-op - 3 + 3 = 6, the ceiling, not over it). Plant exactly as many novel hosts as cross
  // the line from wherever the page stands, and name the total the planting must produce.
  const overCount = Math.max(1, CEILING + 1 - (base.hosts ?? 0));
  const overWant = `reaching ${(base.hosts ?? 0) + overCount} different host(s)`;

  const cases = [];
  const add = (name, rows, want) => cases.push({ name, rows, want });

  // 1. The defect the gate exists to catch: a page that reaches past the ruled ceiling.
  add(`novel hosts past the ceiling on /dates (over-ceiling, ${overCount} planted onto ${base.hosts ?? 0})`, [plant('/dates', (h) => h.replace('</main>', `${novelHosts(overCount)}</main>`), 'novel hosts'), ...rest], ['over-ceiling', overWant]);
  // 2. The ruled denominator, proven the other way: anchors are not destinations.
  add('control: nine anchors to hosts the page already reaches', [plant('/dates', (h) => { const e = existingHref(base); return h.replace('</main>', `${reuseHosts(9, e)}</main>`); }, 'reused hosts'), ...rest], []);
  // 3. One URL painted four times is one destination (S181/D577).
  add('control: the same URL painted four more times', [plant('/dates', (h) => { const e = existingHref(base); return h.replace('</main>', `${reuseHosts(4, e)}</main>`); }, 'duplicate URL'), ...rest], []);
  // 4. Attribute order is not a condition of the count (the pre-D373 defect class): the planted anchors carry
  //    class and rel BEFORE href, which is how the shipped artifact already writes them.
  add('a planted host whose href is NOT the first attribute (over-ceiling)', [plant('/dates', (h) => h.replace('</main>', `${novelHosts(overCount, 'class="planted" rel="noopener" ')} </main>`), 'attribute order'), ...rest], ['over-ceiling']);
  // 5. The boundary is the rule: the band's exits are not the page's spend (D307, R1(a)).
  add('control: eight new hosts inside the exit band', [plant('/dates', (h) => h.replace('</footer>', `${novelHosts(8)}</footer>`), 'inside the band'), ...rest], []);
  // 6. Same-origin is not an exit (R1(a), verbatim).
  add('control: twelve same-origin anchors', [plant('/dates', (h) => h.replace('</main>', `${Array.from({ length: 12 }, (_, i) => `<a href="/planted-${i}">same-origin ${i}</a>`).join('')}</main>`), 'same-origin'), ...rest], []);
  // 7. No band, no boundary: refuse rather than judge.
  add('a page that ships no exit band (instrument refusal)', [plant('/dates', (h) => h.replace(/<footer[\s\S]*?<\/footer>/i, ''), 'no footer'), ...rest], ['ceiling-boundary-missing']);
  // 8. The denominator guard: a rendered route with no bytes read.
  add('the denominator is short by a Worker-rendered route (instrument refusal)', shipped.filter((r) => r.route !== '/dates'), ['ceiling-denominator-short']);
  // 9. A denominator with nothing to count.
  add('the denominator holds no absolute anchor at all (instrument refusal)', shipped.map((r) => ({ ...r, anchors: 0, bandAnchors: 0 })), ['ceiling-denominator-empty']);
  // 10. The shipped artifact as clean control, over its full served denominator.
  add('control: the shipped artifact', shipped, []);
  void others;

  let bad = 0;
  for (const c of cases) {
    const findings = [...instrumentFindings(c.rows, served), ...ceilingFindings(c.rows, CEILING)];
    const named = findings.map((f) => f.rule);
    const wanted = c.want.every((w) => findings.some((f) => f.rule === w || f.detail.includes(w)));
    const extra = findings.filter((f) => !c.want.some((w) => f.rule === w || f.detail.includes(w)));
    if (!wanted || extra.length) {
      bad++;
      console.log(`  selftest FAIL - ${c.name}: wanted ${c.want.join(', ') || 'no findings'}, got ${named.join(',') || 'nothing'}${extra.length ? ` (${extra.map((f) => f.rule).join(', ')})` : ''}`);
    } else {
      console.log(`  ok    ${c.name.padEnd(56)} ${named.join(',') || 'nothing'}`);
    }
  }
  console.log(`check:link-ceiling selftest — ${cases.length} cases, ${bad ? bad + ' wrong' : '0 wrong'} (ceiling ${CEILING} host(s) per page, ruled denominator: hosts, S181/D577 closed by S199/D594; shipped artifact read as ${shipped.length} page(s) of ${served.length} served routes).`);
  return bad ? 1 : 0;
}

/** The run, not the rules. `design/link-ceiling.mjs` imports countPage/ceilingFindings/CEILING from here
 *  (MS81, S209, D604) and a gate that executes on import would run the whole verdict, and its process.exit,
 *  inside a report. Same guard `scripts/check-ext-links.mjs:62` uses for the same reason. */
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('--selftest')) process.exit(selftest());

  const dist = resolve(argv[argv.indexOf('--dist') + 1] ?? 'dist/client');
  const limitArg = argv.indexOf('--limit');
  const limit = limitArg >= 0 ? Number(argv[limitArg + 1]) : CEILING;
  if (!existsSync(dist)) {
    console.error(`check:link-ceiling FAIL - no ${dist} to read: run npm run build first (this gate measures the artifact, not src/)`);
    process.exit(2);
  }
  const served = servedRoutes(dist);
  const rows = readAll(dist);
  const guards = instrumentFindings(rows, served);
  const findings = ceilingFindings(rows, limit);

  console.log(`check:link-ceiling — destinations (hosts) a served page paints outside its own <footer>, read off ${dist}`);
  console.log(`  ${rows.length} of ${served.length} served route(s) read (${rows.map((r) => r.route).join(', ')})`);
  report(rows, limit);
  for (const f of [...guards, ...findings]) console.log(`  FAIL ${f.rule} @ ${f.route} - ${f.detail}`);
  if (guards.length) {
    console.log(`check:link-ceiling — instrument blind: ${guards.length} guard(s) named above. Exit 2, not a verdict on the site (S203/D598, S191/D586).`);
    process.exit(2);
  }
  if (findings.length) {
    console.log(`check:link-ceiling FAIL - ${findings.length} page(s) over the ruled ceiling of ${limit} destination(s) outside the exit band.`);
    process.exit(1);
  }
  console.log(`check:link-ceiling PASS - ${rows.length} page(s), no page over ${limit} destinations outside its own exit band; anchors and URLs printed as context only (ruled denominator: hosts).`);
}

if (isMain) main();
