#!/usr/bin/env node
// check:nav-constant — the site's most constant element is constant (round 10 §4, W2, P0).
//
//   npm run check:nav-constant            # over every served route (dist/client + the render snapshot)
//   npm run check:nav-constant:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-nav-constant.mjs --show   # every nav's text, per route
//
// WHY (round 10 critique, 2026-12-09, §1a + §2 D1, ruling S222/D622). The nav printed the next date three
// ways on three routes: a status token appended to the label as a STRING — "Dates Today" on / and /dates (the
// chip painted the word " Today"), "Dates 9 Dec" on /chat and /join (the chip painted " 9 Dec") — because the
// two Worker-rendered routes read the live clock and the prerendered routes read the build clock. On a 390px
// viewport the row read as four nav items, and the same element was the site's anchor. D1's ruling made the
// date a SHAPE — one 20px pill, identical on every route. The chip is REMOVED entirely by operator ruling
// 2026-12-14 (the day numeral read as a count of upcoming events; the meeting card at the top of every route
// carries the same fact), and the badge rules retire with the shape: a re-added badge is caught by
// check:dated-surfaces (it must match the page of record) and by nav-text-drift below (it must be identical
// on every route).
//
// The rule, now stricter than the critique's: **the nav's rendered text is byte-identical on all routes.**
// (The critique's wording masked the badge's digits; with no badge there is nothing to mask, and the mask
// went with it.)
//   FAIL nav-text-drift        two routes render different nav text.
//   FAIL nav-missing           a served route renders no nav at all.
//
// The nav read is the FIRST <nav> in the document — the header's; the footer's exit nav (aria-label "Where to
// next") is a different element with a different rule (check:page-exit). Comments are stripped before the read,
// so a comment that quotes an old nav variant cannot drift the row. Instrument-blind states exit 2: no
// artifact, or no nav on ANY route (a parser that finds no navs cannot be trusted green).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

/** The nav's rendered text: strip comments, take the first <nav>…</nav>, strip tags, decode entities,
 *  collapse whitespace. (The badge-digit mask this used to carry went with the chip, 2026-12-14.) */
function navText(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const m = /<nav\b[\s\S]*?<\/nav>/.exec(clean);
  if (!m) return null;
  const text = m[0].replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return text;
}

/** Pure verdict over {route, html} records. */
function verdict(pages) {
  const findings = [];
  const texts = new Map();
  for (const { route, html } of pages) {
    const text = navText(html);
    if (text === null) { findings.push({ rule: 'nav-missing', route, what: 'no <nav> in the page' }); continue; }
    texts.set(route, text);
  }
  // text identity
  const variants = new Map();
  for (const [route, text] of texts) {
    if (!variants.has(text)) variants.set(text, []);
    variants.get(text).push(route);
  }
  if (variants.size > 1) {
    const [first, ...rest] = [...variants.entries()];
    for (const [text, routes] of rest) {
      const at = firstDiff(first[0], text);
      findings.push({ rule: 'nav-text-drift', route: routes.join(' + '), what: `nav text differs from ${first[1].join(' + ')} at ${at}: …${snippet(first[0], at)}… vs …${snippet(text, at)}…` });
    }
  }
  return findings;
}

function firstDiff(a, b) {
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  return i;
}
function snippet(s, at) {
  return s.slice(Math.max(0, at - 20), at + 25).replace(/\s+/g, ' ');
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) {
    console.error(`check:nav-constant: no ${DIST} — run npm run build first`);
    return 2;
  }
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) { console.error('check:nav-constant: the build names no page route'); return 2; }
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) { console.error(`check:nav-constant: no page for ${route} — run npm run render:snapshot`); return 2; }
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  if (pages.every((p) => navText(p.html) === null)) {
    console.error('check:nav-constant: no route renders a nav — the parser cannot be trusted green (D117)');
    return 2;
  }
  const findings = verdict(pages);
  if (show) {
    for (const p of pages) console.log(`${p.route}: ${JSON.stringify(navText(p.html))}`);
  }
  if (findings.length) {
    console.error(`check:nav-constant: FAIL — ${findings.length} finding(s):`);
    for (const f of findings) console.error(`  ${f.rule}  ${f.route}: ${f.what}`);
    return 1;
  }
  console.log(`check:nav-constant: ok — ${routes.length} routes, one nav text, byte-identical`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (navHtml) => `<!doctype html><html><head><title>t</title><style>b{}</style></head><body><header><nav class="row">${navHtml}</nav></header><main>x</main><footer><nav aria-label="Where to next"><a href="/x">exit</a></nav></footer></body></html>`;
  const navA = '<a href="/" aria-label="Matheapolis, home">Matheapolis</a><a href="/dates">Dates</a><a href="/chat">Chat</a><a href="/join">Join</a>';
  const cases = [];
  const plant = (name, pages, wantRule) => cases.push({ name, pages, wantRule });
  const control = (name, pages) => cases.push({ name, pages, wantRule: null });

  // plantings — the critique's string variants, then the missing-nav rule
  plant('nav-text-drift: the pre-fix string variants ("Dates Today" vs "Dates 9 Dec")', [
    { route: '/', html: page('<a href="/" aria-label="Matheapolis, home">Matheapolis</a><a href="/dates">Dates Today</a><a href="/chat">Chat</a>') },
    { route: '/chat', html: page('<a href="/" aria-label="Matheapolis, home">Matheapolis</a><a href="/dates">Dates 9 Dec</a><a href="/chat">Chat</a>') },
  ], 'nav-text-drift');
  plant('nav-missing: a route with no nav at all', [
    { route: '/', html: page(navA) },
    { route: '/broken', html: '<!doctype html><html><body><main>x</main></body></html>' },
  ], 'nav-missing');

  // controls — the shapes that must stay silent
  control('identical navs on every route', [
    { route: '/', html: page(navA) },
    { route: '/chat', html: page(navA) },
    { route: '/404', html: page(navA) },
  ]);
  control('a comment quoting an old variant does not drift the row', [
    { route: '/', html: page('<!-- Dates Today was the old string -->' + navA) },
    { route: '/chat', html: page(navA) },
  ]);

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict(c.pages);
    const rules = new Set(findings.map((f) => f.rule));
    if (c.wantRule === null) {
      if (findings.length) {
        console.error(`SELFTEST WRONG: control "${c.name}" produced ${findings.map((f) => `${f.rule}: ${f.what}`).join(' | ')}`);
        wrong++;
      }
    } else if (!rules.has(c.wantRule)) {
      console.error(`SELFTEST WRONG: planting "${c.name}" did not produce ${c.wantRule} (got ${[...rules].join(', ') || 'nothing'})`);
      wrong++;
    }
  }

  // the shipped artifact, as the clean control
  if (existsSync(DIST)) {
    const routes = servedRoutes(DIST, OUT);
    const pages = [];
    for (const route of routes) {
      const file = pageFile(route, DIST, OUT);
      if (file) pages.push({ route, html: readFileSync(file, 'utf8') });
    }
    if (pages.length !== routes.length) { console.error('SELFTEST WRONG: the shipped control could not read every served route'); wrong++; }
    const shipped = verdict(pages);
    if (shipped.length) {
      console.error(`SELFTEST WRONG: the shipped artifact carries ${shipped.length} findings: ${shipped.map((f) => `${f.rule} ${f.route}: ${f.what}`).join(' | ')}`);
      wrong++;
    }
    console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${routes.length}-route control`);
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:nav-constant:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:nav-constant:selftest: ok — every planting named, every control silent, the shipped artifact clean');
  return 0;
}

const code = isSelftest ? selftest() : main();
process.exit(code);