#!/usr/bin/env node
// link-ceiling.mjs — how many absolute URLs a built page paints OUTSIDE its own <footer>.
//
//   node design/link-ceiling.mjs                 // per-page counts, the maximum, the verdict
//   node design/link-ceiling.mjs --json          // the same numbers as a machine record
//   node design/link-ceiling.mjs --limit 4       // price the ceiling as something other than 6
//   node design/link-ceiling.mjs /dates /past    // only the routes you name
//
// Why this is an instrument and not a line of prose. The operator's rulings letter of 2026-11-16 (R1,
// accepted as **(a)**) rules that "same-origin is not an exit" and that the ceiling is NOT bought back by
// adding a door to a page. Its acceptance names one number — 6 absolute URLs outside the `<footer>` —
// measured on `/schedule` (since renamed `/dates`, D373) at 390px, and rules that **no page on the site
// exceeds 6**. DESIGN.md quotes that number per page, so it needs the probe that prints it, exactly the
// way every other measured claim in DESIGN.md names the instrument that produced it (D282: a claim with
// no probe behind it is a claim the next session cannot re-measure).
//
// What it reads, and why each part of that matters:
//   - the BUILT artifact, never `src/`. The source has the components; the artifact has the anchors a
//     visitor's cursor can actually land on, including the ones an island hydrates and the ones a
//     conditional attribute suppresses. D307 makes the exit band standing chrome that every page ships,
//     so a page's own `<footer>` is not copy it spent — it is the same words every page already pays
//     for, and counting it would price the site's ceiling by the footer rather than by the page.
//   - `href` matched anywhere in the attribute list, not required to be `<a>`'s first attribute. The
//     run before D373 counted with `href="…"` glued to `<a ` and read `/chat` **2**; the same anchors
//     counted with attribute order free read `/chat` **3**. The ceiling (a maximum) never moved, but a
//     per-page count quoted in prose did, and that is the class of defect this line exists to keep
//     someone from repeating: a regex anchored to markup shape is a second memory of the markup.
//   - **hosts**, not anchors and not URLs. The ceiling was ratified on anchors (R1(a), 2026-11-16), and
//     **MS76 (S181, D577)** re-denominated it: a destination is a **host**. The operator ruled that the
//     host reading is the rule on 2026-12-07, and `check:rsvp-page` already enforces it that way
//     ("outbound link(s) outside the exit band reaching N different host(s), limit 6"). Anchors and
//     distinct URLs are still printed, as **context only**: a date's calendar page and its platform pair
//     are one club calendar, so a page can paint 8 anchors to 4 destinations and be inside the ceiling.
//     Before this ruling the probe printed a verdict on anchors while the gate printed one on hosts, and
//     `/dates` read `OVER the limit` here and `ok` in the gate @measured 2026-12-07 — two instruments,
//     two answers, one rule. A reader who sees both has to know which one governs; this file now says so.
//
// The route enumeration is `design/dist-pages.mjs` (which is `design/emitted-routes.mjs` under a
// "a route is a file that exists" filter) and the anchor reading is that module's `onePage`. This probe
// carries neither: a page read here and a page read by `check:rsvp-page` or the communication census
// must be one read, or a ceiling and a claims count describe two different pages (the rule D361 and
// the census both keep).
//
// NOT a gate. It reports and exits 0 like the other `design/` instruments whose verdict is a decision
// rather than a rule the site enforces: the ceiling itself is enforced where it belongs — `check:rsvp-page`
// fails a page whose own outbound set goes over 6 — and this exists so a claim in DESIGN.md names the
// probe that produced its per-page numbers. `--limit` is here so a reader can price a different ceiling
// without editing the probe.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { onePage, builtPageFiles } from './dist-pages.mjs';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const limitAt = argv.indexOf('--limit');
const LIMIT = limitAt >= 0 ? Number(argv[limitAt + 1]) : 6;
const only = argv.filter((a) => a.startsWith('/') ? true : false);

const dist = 'dist/client';
if (!existsSync(resolve(dist))) {
  console.error(`no ${dist} to read — run \`npm run build\` first (this probe measures the artifact, not the source)`);
  process.exit(1);
}

/** The homepage first, everything else alphabetical — the same order `emitted-routes.mjs` prints. */
function homeFirst(route) { return route === '/' ? 0 : 1; }

const pages = builtPageFiles(dist)
  .filter((p) => only.length === 0 || only.includes(p.route))
  .sort((a, b) => homeFirst(a.route) - homeFirst(b.route) || a.route.localeCompare(b.route));

if (only.length) {
  const named = pages.map((p) => p.route);
  for (const r of only) if (!named.includes(r)) console.log(`route ${r}: no carrying file in ${dist} — it is not a page the build emitted`);
}

// The ruled denominator. Same function the gate uses (scripts/check-rsvp-page.mjs:155, MS76/S181/D577):
// one definition of "destination", read the same way by the enforcing gate and the reporting probe (D264).
const hostOf = (href) => { try { return new URL(href).host.toLowerCase(); } catch { return href.toLowerCase(); } };

const rows = pages.map((p) => {
  const page = onePage(p.file, p.route);
  const outside = page.anchors.filter((a) => /^https?:\/\//i.test(a.href) && a.zone !== 'exit-band');
  const inside = page.anchors.filter((a) => /^https?:\/\//i.test(a.href) && a.zone === 'exit-band');
  const seen = new Map();
  for (const a of outside) seen.set(a.href, (seen.get(a.href) ?? 0) + 1);
  const hosts = new Set(outside.map((a) => hostOf(a.href)));
  // The arrow the parked ask is about. `page.text` is the reading `dist-pages.mjs` already makes:
  // comments, <script> and <style> are blanked at the same length, so an arrow inside a component's
  // design note does not count as a glyph a visitor sees (@measured 2026-12-07: the artifact carries
  // 14 `→` characters in `dist/client/past/index.html`, exactly one of them painted). Counting the raw
  // file would price a decision on bytes no reader meets.
  const arrows = (page.text.match(/→/g) || []).length;
  return {
    route: p.route,
    anchors: outside.length,
    distinct: seen.size,
    hosts: hosts.size,
    hostList: [...hosts].sort(),
    inFooter: inside.length,
    sameOrigin: page.anchors.filter((a) => a.internal).length,
    arrows,
    byHref: [...seen].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])),
  };
});

const maxHosts = rows.reduce((m, r) => (r.hosts > m.hosts ? r : m), { hosts: -1, route: '(no pages)' });
const maxAnchors = rows.reduce((m, r) => (r.anchors > m.anchors ? r : m), { anchors: -1, route: '(no pages)' });
// The verdict is on hosts (S181/D577, ruled 2026-12-07). The anchor count is reported, never verdicted.
const over = rows.filter((r) => r.hosts > LIMIT);
const overOnAnchors = rows.filter((r) => r.anchors > LIMIT);

if (json) {
  console.log(JSON.stringify({
    measured: true,
    dist,
    pages: rows.length,
    limit: LIMIT,
    denominator: 'host',
    ruledBy: 'S181/D577 (MS76), ruled 2026-12-07',
    ceiling: maxHosts.hosts,
    definesIt: rows.filter((r) => r.hosts === maxHosts.hosts).map((r) => r.route),
    ceilingAnchors: maxAnchors.anchors,
    definesItAnchors: rows.filter((r) => r.anchors === maxAnchors.anchors).map((r) => r.route),
    over,
    arrowGlyphs: rows.reduce((a, r) => a + r.arrows, 0),
    arrowRoutes: rows.filter((r) => r.arrows).map((r) => `${r.route} ${r.arrows}`),
    rows,
  }, null, 2));
  process.exit(0);
}

console.log(`link-ceiling — absolute URLs a built page paints outside its own <footer>, read off ${dist}`);
console.log(`counted with href anywhere in the attribute list (attribute order free); "outside" excludes the page's own <footer>, which ships standing (D307)`);
for (const r of rows) {
  console.log(`${r.route} — ${r.hosts} destination(s) outside the footer (${r.anchors} anchors, ${r.distinct} distinct URL(s)): ${r.hostList.join(', ')}; ${r.inFooter} anchor(s) inside the footer, ${r.sameOrigin} same-origin anchor(s) on the page`);
  for (const [href, n] of r.byHref) console.log(`   ${n} × ${href}`);
}
const arrowTotal = rows.reduce((a, r) => a + r.arrows, 0);
const arrowRoutes = rows.filter((r) => r.arrows);
console.log(`arrow glyphs painted (outside comments): ${arrowTotal} across ${arrowRoutes.length} of ${rows.length} page(s) — ${arrowRoutes.map((r) => `${r.route} ${r.arrows}`).join(', ') || 'none'}`);
console.log(`ceiling (ruled denominator = hosts, S181/D577): ${maxHosts.hosts} destination(s) on ${maxHosts.route} of ${rows.length} built page(s); the rule R1(a) as re-denominated accepts ${LIMIT} host(s)`);
if (over.length) console.log(`OVER the ceiling: ${over.map((r) => `${r.route} ${r.hosts} host(s)`).join(', ')}`);
else console.log(`every page reaches at or under ${LIMIT} host(s); ${maxHosts.route} is the page that comes closest to it`);
if (overOnAnchors.length) console.log(`context only — counted on anchors instead, ${overOnAnchors.map((r) => `${r.route} ${r.anchors} anchors`).join(', ')} would read over ${LIMIT}. That is not the rule: a date's calendar page and its platform pair are one club calendar (MS76, S181, D577).`);
