#!/usr/bin/env node
// link-ceiling.mjs — RENDER the ruled outbound ceiling for a design round. It counts nothing of its own.
//
//   node design/link-ceiling.mjs                 // per-page counts, the maximum, the gate's findings
//   node design/link-ceiling.mjs --json          // the same numbers as a machine record
//   node design/link-ceiling.mjs --limit 4       // price a different ceiling (a hypothesis, not a ruling)
//   node design/link-ceiling.mjs /dates /past    // only the routes you name
//
// THIS FILE IS NOT THE RULE. Since MS81 the rule lives in `scripts/check-link-ceiling.mjs` (**S209**, **D604**)
// and runs in `verify` as `check:link-ceiling`; this probe imports that gate's `countPage()`,
// `ceilingFindings()` and `CEILING` and prints what they say, exactly the way `design/round20.mjs` imports
// `extLinkFindings` from `scripts/check-ext-links.mjs` (**D264**: one page reading, so the figure a letter
// quotes and the finding a build fails on cannot come from two memories of the markup). Before MS81 the two
// halves were backwards: the rule was enforced from inside `check:rsvp-page` — a gate about dates and sign-up
// clusters that opens three pages — while this file counted the whole artifact on its own and exited 0
// whatever it read. A rule in two homes is the defect `AGENTS.md` names, and a report nobody has to read is
// not an enforcement. It exits 0 on purpose: its verdict is a design decision (is the ceiling the right
// number, does a page need a new door), and the enforcement is the gate's exit code.
//
// WHY THE PROBE STILL EXISTS. `DESIGN.md` and `PLAN.md` §Parked quote per-page numbers, and a measured claim
// in a tracked file must name the instrument that produced it (**D282**). Two things only this file does:
//   - the **arrow-glyph** count, which the parked inline-arrow ask (**MS27**, §Parked) prices. It reads
//     `page.text`, the reading `dist-pages.mjs` already makes — comments, `<script>` and `<style>` blanked at
//     the same length — so an arrow inside a component's design note is not charged as a glyph a visitor
//     meets (@measured 2026-12-07: the artifact carries 14 `→` in `dist/client/past/index.html`, exactly one
//     of them painted). `check:link-ceiling` does not count arrows; the ceiling is a destination count.
//   - `--limit`, so a reader can price a ceiling other than 6 **without editing the gate**. Raising 6 is
//     one-way (**D358**) and needs the operator's letter; pricing it is not raising it.
//
// WHAT IT READS, and the two ways this count was measured wrong before:
//   - the **built artifact**, never `src/` (**D307** makes the exit band standing chrome, so a page's own
//     `<footer>` is not copy it spent). Routes come from `design/dist-pages.mjs`'s `builtPageFiles()`, which
//     is `design/emitted-routes.mjs` under a "a route is a file that exists" filter: `/` and `/dates` are
//     rendered at request time (**ADR-0012**), so a walk of `dist/client` audits fewer pages than the Worker
//     serves. The gate guards that with an exit-2 refusal; a filtered run here prints the route it could not
//     find instead of silently shrinking the denominator.
//   - `href` matched **anywhere** in the attribute list. The run before **D373** glued `href=` to `<a ` and
//     read `/chat` **2**; the same anchors with attribute order free read **3**. The ceiling never moved; the
//     per-page number quoted in prose did.
//   - a **destination is a host** (**S181**/**D577**, closed as the rule by **S199**/**D594**), not an anchor
//     and not a URL. A page may paint 8 anchors to 4 hosts and be inside the ceiling. Anchors and distinct
//     URLs are printed as **context only**, never verdicted — before that ruling closed, this file verdicted
//     anchors while the gate verdicted hosts and `/dates` read `OVER the limit` here and `ok` in the gate
//     @measured 2026-12-07. Two instruments, two answers, one rule.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { builtPageFiles, onePage } from './dist-pages.mjs';
import { CEILING, countPage, ceilingFindings } from '../scripts/check-link-ceiling.mjs';

const argv = process.argv.slice(2);
const json = argv.includes('--json');
const limitAt = argv.indexOf('--limit');
const LIMIT = limitAt >= 0 ? Number(argv[limitAt + 1]) : CEILING;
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

// The gate's own counter, run on the gate's own page read. The only arithmetic added here is the arrow glyph
// count, which is this probe's own contribution and is not part of the rule.
const rows = pages.map((p) => {
  const page = onePage(p.file, p.route);
  return { ...countPage(page), arrows: (page.text.match(/→/g) || []).length };
});

const maxHosts = rows.reduce((m, r) => (r.hosts > m.hosts ? r : m), { hosts: -1, route: '(no pages)' });
const maxAnchors = rows.reduce((m, r) => (r.anchors > m.anchors ? r : m), { anchors: -1, route: '(no pages)' });
// The gate's finding function, called with the limit being priced. Empty on a clean artifact.
const findings = ceilingFindings(rows, LIMIT);

if (json) {
  console.log(JSON.stringify({
    measured: true,
    dist,
    pages: rows.length,
    limit: LIMIT,
    ruledLimit: CEILING,
    denominator: 'host',
    ruledBy: 'R1(a) 2026-11-16, re-denominated by S181/D577, closed by S199/D594',
    enforcedBy: 'npm run check:link-ceiling (scripts/check-link-ceiling.mjs, MS81/S209/D604)',
    ceiling: maxHosts.hosts,
    definesIt: rows.filter((r) => r.hosts === maxHosts.hosts).map((r) => r.route),
    ceilingAnchors: maxAnchors.anchors,
    definesItAnchors: rows.filter((r) => r.anchors === maxAnchors.anchors).map((r) => r.route),
    findings,
    arrowGlyphs: rows.reduce((a, r) => a + r.arrows, 0),
    arrowRoutes: rows.filter((r) => r.arrows).map((r) => `${r.route} ${r.arrows}`),
    rows,
  }, null, 2));
  process.exit(0);
}

console.log(`link-ceiling (report) — destinations a built page paints outside its own <footer>, counted by scripts/check-link-ceiling.mjs, read off ${dist}`);
console.log(`counted with href anywhere in the attribute list (attribute order free); "outside" excludes the page's own <footer>, which ships standing (D307); a destination is a HOST (S181/D577, closed by S199/D594)`);
for (const r of rows) {
  console.log(`${r.route} — ${r.hosts} destination(s) outside the exit band (${r.anchors} anchors, ${r.urls} distinct URL(s)): ${r.hostList.join(', ')}; ${r.bandAnchors} anchor(s) inside the exit band; ${r.arrows} arrow glyph(s) painted`);
  for (const [href, n] of [...r.urlCount].sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0]))) console.log(`   ${n} × ${href}`);
}
const arrowTotal = rows.reduce((a, r) => a + r.arrows, 0);
const arrowRoutes = rows.filter((r) => r.arrows);
console.log(`arrow glyphs painted (outside comments): ${arrowTotal} across ${arrowRoutes.length} of ${rows.length} page(s) — ${arrowRoutes.map((r) => `${r.route} ${r.arrows}`).join(', ') || 'none'}`);
console.log(`ceiling (ruled denominator = hosts, S181/D577 closed by S199/D594): the page that reaches the most is ${maxHosts.route} at ${maxHosts.hosts} destination(s) of ${rows.length} built page(s); the rule as ratified accepts ${LIMIT} host(s)${LIMIT === CEILING ? '' : ` — priced, not ruled; the ratified number is ${CEILING} and raising it is one-way (D358)`}`);
console.log(`most anchors on one page: ${maxAnchors.route} at ${maxAnchors.anchors} — context only, never a verdict: a date's calendar page and its platform pair are one club calendar (D577).`);
if (findings.length) {
  for (const f of findings) console.log(`the gate's finding (same function, so it cannot disagree): ${f.rule} @ ${f.route} - ${f.detail}`);
  console.log(`this probe exits 0 because it is the report; \`npm run check:link-ceiling\` is the verdict, and it exits 1 on the finding above.`);
} else {
  console.log(`no finding: every page reaches at or under ${LIMIT} host(s). Enforced by \`npm run check:link-ceiling\` in the deploy set (S209/D604), not by this file's exit code.`);
}
