#!/usr/bin/env node
// check:chrome-parity — W6 (round-12 critique §6, 2026-12-10): "<nav> and <footer> present and
// text-identical on every route." The critique's own §4 item this would end: "UNVERIFIED, 2 rounds: / and
// /join render no nav and no footer; /dates and /chat do" — measured against the current artifact the
// claim does not reproduce (all served routes carry both), and this gate is what makes it un-reproducible
// forever: a route that loses its chrome, or grows a second one, or drifts a word, fails by name.
//
//   npm run check:chrome-parity            # every served route
//   npm run check:chrome-parity:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-chrome-parity.mjs --show
//
// WHAT THIS GATE OWNS, and what it deliberately does not (one home per rule):
//   - The NAV half of the critique's W6 is `check:nav-constant`'s already (round 10 §4 W2, S222/D622):
//     nav-missing (a served route renders no nav at all), nav-text-drift (the nav's rendered text minus
//     the badge numeral must be byte-identical on all routes), the badge's set/shape/aria-label. This
//     gate does not re-read the nav's text; it asserts only that every served route carries a nav, so
//     the chrome pair is asserted in one gate and the nav's WORDS stay in one home.
//   - THE FOOTER half is this gate's:
//     1. `footer-missing` — a served route renders no <footer> (the critique's UNVERIFIED item, in its
//        literal form).
//     2. `footer-multiple` — a served route renders more than one <footer>. §8's acceptance line is the
//        grep form of this rule: "four routes agree on `grep -c '<footer'`" — one band, every route.
//     3. `footer-text-drift` — the footer's text, minus the freshness note, must be byte-identical on
//        every served route. The freshness note (<p data-freshness-note>) is the declared exception and
//        belongs to `check:freshness`: the 404 paints the short rebuild line and no legend clause because
//        it prints no body date (MS81 A13, S212, D607), and the Worker-rendered routes read the request
//        clock where the prerendered routes read the build clock (ADR-0012) — a note that legitimately
//        differs per route class is chrome about the build, not the band's copy. Measured against the
//        shipped artifact 2026-12-10: with the note masked, all six footers are byte-identical; unmasked,
//        the 404 is the one route that differs, by exactly that note.
//
// Comments are stripped before the read, so a comment that quotes footer text cannot drift the row.
// Instrument-blind states exit 2, not 0: no artifact, or a served-route set that is not servedRoutes()
// (D117).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

/** The footers of one page, comments gone. Returns the raw footer markup strings. */
function footers(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  return clean.match(/<footer\b[\s\S]*?<\/footer>/g) ?? [];
}

/** The footer's text with the freshness note masked: the note is check:freshness's element (S212/D607),
 *  its text and its clock legitimately vary per route class, and masking it is the declared exception —
 *  everything else in the band must agree. */
function footerText(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, ' ');
  const bands = clean.match(/<footer\b[\s\S]*?<\/footer>/g) ?? [];
  return bands.map((band) => {
    const masked = band.replace(/<p\b[^>]*\bdata-freshness-note\b[^>]*>[\s\S]*?<\/p>/g, ' ');
    return masked
      .replace(/<[^>]+>/g, ' ')
      .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
      .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
  });
}

/** The header navs: every <nav> BEFORE the first <footer>. The footer's own exit nav (aria-label "Where
 *  to next") is a different element with a different rule (check:page-exit, as nav-constant reads it), so
 *  the chrome-presence count is the navs that sit outside the band. */
function navCount(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const beforeFooter = clean.split(/<footer\b/)[0] ?? clean;
  return (beforeFooter.match(/<nav\b/g) ?? []).length;
}

/** The verdict over fixture pages. Returns findings: {rule, route, what, context}. */
function verdict(pages) {
  const findings = [];
  const texts = new Map(); // route -> masked footer text (first band; multiples are their own finding)
  for (const { route, html } of pages) {
    const bands = footers(html);
    if (bands.length === 0) {
      findings.push({
        rule: 'footer-missing',
        route,
        what: { navs: navCount(html) },
        context: 'the critique\'s UNVERIFIED item in its literal form — a served route renders no footer; §8\'s acceptance greps this to agreement on every route',
      });
      continue;
    }
    if (bands.length > 1) {
      findings.push({
        rule: 'footer-multiple',
        route,
        what: { footers: bands.length },
        context: '§8: "four routes agree on grep -c \'<footer\'" — one band per route, and a second band is a second colophon',
      });
    }
    const [text] = footerText(html);
    texts.set(route, text);
    if (navCount(html) === 0) {
      findings.push({
        rule: 'nav-missing',
        route,
        what: {},
        context: 'the chrome pair is asserted here: no nav on a served route (check:nav-constant owns the nav\'s text and badge; this is presence)',
      });
    }
  }
  // text parity across every route that HAS a footer, the first band of each
  const entries = [...texts.entries()];
  if (entries.length > 1) {
    const [baseRoute, base] = entries[0];
    for (const [route, text] of entries.slice(1)) {
      if (text !== base) {
        findings.push({
          rule: 'footer-text-drift',
          route,
          what: { against: baseRoute, differs: text.slice(0, 100) !== base.slice(0, 100) },
          context: 'the band\'s text, minus the freshness note (check:freshness\'s element, S212/D607), must be byte-identical on every served route — the exit band is site chrome on every page (D2/D5)',
        });
      }
    }
  }
  return findings;
}

function collectPages() {
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) return { error: 'the build names no page route' };
  const workerRendered = renderedRoutes(DIST);
  if (!workerRendered.length) return { error: 'servedRoutes() holds no Worker-rendered route — the artifact or the snapshot is wrong (D117)' };
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) return { error: `no page for ${route} — run npm run render:snapshot` };
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  return { pages, routes, workerRendered };
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) { console.error(`check:chrome-parity: no ${DIST} — run npm run build first`); return 2; }
  const got = collectPages();
  if (got.error) { console.error(`check:chrome-parity: ${got.error}`); return 2; }
  const findings = verdict(got.pages);
  if (show) {
    for (const f of findings) console.log(`${f.rule}  ${f.route}  ${JSON.stringify(f.what)}\n    …${f.context}…`);
  }
  if (findings.length) {
    console.error(`check:chrome-parity: FAIL — ${findings.length} chrome finding(s):`);
    for (const f of findings) {
      console.error(`  ${f.rule}  ${f.route}: ${JSON.stringify(f.what)}`);
      console.error(`    …${f.context}…`);
    }
    return 1;
  }
  console.log(`check:chrome-parity: ok — ${got.pages.length} served routes (${got.workerRendered.length} Worker-rendered): one nav and one footer each, the footer text byte-identical everywhere with the freshness note masked (check:freshness's element)`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body><nav aria-label="Main">Dates</nav>${body}</body></html>`;
  const band = (text) => `<footer class="bg-ink text-band-text"><nav aria-label="Where to next"><a href="/events.ics">Add to a calendar</a></nav><p>${text}</p></footer>`;
  const note = (text) => `<p data-freshness-note>This page was rebuilt on <span data-generated-on="2026-12-10">Dec 10, 2026</span>. ${text}</p>`;
  const cases = [];
  const plant = (name, pages, wantRule) => cases.push({ name, pages, wantRule });
  const control = (name, pages) => cases.push({ name, pages, wantRule: null });

  // --- plantings ---
  // The critique's UNVERIFIED item, in its literal form.
  plant('footer-missing: a route renders no band at all (the §4 item)',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.')) },
      { route: '/y', html: page('<main>no chrome here</main>') },
    ], 'footer-missing');
  plant('footer-multiple: a second band on one route',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.')) },
      { route: '/y', html: page(band('The club keeps its dates in its own groups.') + band('A second colophon.')) },
    ], 'footer-multiple');
  // The drift the gate exists to end: one route's band loses a word of the band's copy.
  plant('footer-text-drift: one band reworded',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.')) },
      { route: '/y', html: page(band('The club keeps its dates on its own pages.')) },
    ], 'footer-text-drift');
  plant('nav-missing: the chrome pair asserted — a route with a band and no nav',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.')) },
      { route: '/y', html: `<main>chrome-less</main>${band('The club keeps its dates in its own groups.')}` },
    ], 'nav-missing');

  // --- controls ---
  control('the shipped shape: identical bands, identical notes',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.') + note('Every date on it was copied from the club\'s schedule when the build ran.')) },
      { route: '/y', html: page(band('The club keeps its dates in its own groups.') + note('Every date on it was copied from the club\'s schedule when the build ran.')) },
    ], null);
  // The declared exception: the note is check:freshness's element, and it legitimately differs — the 404
  // paints the short rebuild line, the dated routes add the legend clause (S212/D607).
  control('the freshness note differs per route class — masked, not drift',
    [
      { route: '/x', html: page(band('The club keeps its dates in its own groups.') + note('Every date on it was copied from the club\'s schedule when the build ran.')) },
      { route: '/y', html: page(band('The club keeps its dates in its own groups.') + note('')) },
    ], null);
  control('a comment quoting the band text does not drift the row',
    [
      { route: '/x', html: page(`<!-- The club keeps its dates in its own groups. -->${band('The club keeps its dates in its own groups.')}`) },
      { route: '/y', html: page(band('The club keeps its dates in its own groups.')) },
    ], null);

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict(c.pages);
    const rules = new Set(findings.map((f) => f.rule));
    if (c.wantRule === null) {
      if (findings.length) {
        console.error(`SELFTEST WRONG: control "${c.name}" produced ${findings.map((f) => `${f.rule}:${JSON.stringify(f.what)}`).join(', ')}`);
        wrong++;
      }
    } else if (!rules.has(c.wantRule)) {
      console.error(`SELFTEST WRONG: planting "${c.name}" did not produce ${c.wantRule} (got ${[...rules].join(', ') || 'nothing'})`);
      wrong++;
    }
  }

  // the shipped artifact, as the clean control — a gate that cannot read the site cannot be trusted green
  if (existsSync(DIST)) {
    const got = collectPages();
    if (got.error) { console.error(`SELFTEST WRONG: ${got.error}`); wrong++; }
    else {
      const shipped = verdict(got.pages);
      if (shipped.length) {
        console.error(`SELFTEST WRONG: the shipped artifact carries ${shipped.length} findings: ${shipped.map((f) => `${f.rule} ${f.route} ${JSON.stringify(f.what)}`).join('; ')}`);
        wrong++;
      }
      console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${got.pages.length}-route control`);
    }
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:chrome-parity:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:chrome-parity:selftest: ok — every planting named, every control silent, the shipped artifact carries one nav and one identical band on every route');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = isSelftest ? selftest() : main();
  process.exit(code);
}
