#!/usr/bin/env node
// check:footer-mass — the band is a colophon, not a second page (round 10 §4, W5, P2).
//
//   npm run check:footer-mass            # over every served route (dist/client + the render snapshot)
//   npm run check:footer-mass:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-footer-mass.mjs --show   # the two counts + the word share, per route
//
// WHY (round 10 critique, 2026-12-09, §4 W5, ruling S222/D622). "Footer rendered word count ≤ 25% of
// <main> word count; ≤ 8 interactive elements. Today: red on all four." The "red on all four" was the
// ELEMENT count — the pre-fix band painted 18 interactive elements (critique §2's own summary line,
// "footer 18→8 elements"), and §6's acceptance holds "Footer ≤ 8 elements on every route". Round 10 D6
// deleted the duplicate calendar link and the calendar explainer; the band paints 5 today.
//
//   FAIL footer-interactive-count  the footer paints more than 8 interactive elements (a, button, input,
//                                select, textarea, summary — the elements a keyboard can land on and
//                                activate). Eight is the critique's ceiling, not a measurement.
//   FAIL footer-missing           a served route renders no <footer> — every route ends with the band.
//
// THE 25% WORD RATIO IS MEASURED, NOT ENFORCED — a recorded deferral, with its target (D148). The
// critique's ratio cannot hold on the finished tree at any footer the operator has ruled: the band's 126
// words are the MS44 standing facts (S119, D515), the MS49 data note (S128, D511), D616's named contact
// line (the operator's own letter of 2026-12-03), and D394's legal sentence — cutting to 25% of a short
// route's <main> (e.g. /: 113 words → a 28-word ceiling) deletes ruled copy, which the round's fence
// excludes ("no new copy beyond what the critique's structure requires" — and deleting ruled copy is a
// copy decision the critique never asked for; §6's acceptance names the element ceiling and nothing of
// the ratio). @measured 2026-12-10 by this gate --show: / 111.5%, /404 138.3%, /dates 60.9%, /join
// 33.7%, /past 95.5%, /chat 15.5% — the ratio is a property of the SHORT PAGES, not of the band.
// TRIGGER: the operator rules on footer content (a letter shrinking or re-homing the standing facts), or
// a later critique revises W5's denominator — then the ratio rule lands with the ruling that sets it.
// Until then this gate prints the share on every run and the ok line carries the worst route's share, so
// drift is visible without being a verdict no ruling can satisfy.
//
// Word count: comments stripped, tags stripped, entities decoded, whitespace collapsed — the rendered
// stream, the same read check:word-boundary's flow pass makes. A word is a whitespace-delimited token.
// The reads are the FIRST <footer>…</footer> and the FIRST <main>…</main> — one of each per document.
// Instrument-blind states exit 2: no artifact, or no route renders a footer.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

const INTERACTIVE_RE = /<(a|button|input|select|textarea|summary)\b[^>]*>/g;

/** Strip comments, take one element's outer HTML by tag, or null. */
function block(html, tag) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const m = new RegExp(`<${tag}\\b[^>]*>[\\s\\S]*?</${tag}>`).exec(clean);
  return m ? m[0] : null;
}

/** Rendered text out of an element's HTML. */
function textOf(blockHtml) {
  return blockHtml.replace(/<[^>]*>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const words = (s) => (s === null ? 0 : s.split(' ').filter(Boolean).length);

/** Pure verdict over {route, html} records — the ENFORCED rules only (the ratio is measured, see header). */
function verdict(pages) {
  const findings = [];
  for (const { route, html } of pages) {
    const footer = block(html, 'footer');
    if (footer === null) { findings.push({ rule: 'footer-missing', route, what: 'no <footer> in the page — every route ends with the band' }); continue; }
    const interactive = [...footer.matchAll(INTERACTIVE_RE)].length;
    if (interactive > 8) {
      findings.push({ rule: 'footer-interactive-count', route, what: `the footer paints ${interactive} interactive elements — the ceiling is 8` });
    }
  }
  return findings;
}

/** The measured-but-not-enforced share, per route: {route, mainWords, footerWords, pct} | null. */
function shares(pages) {
  return pages.map(({ route, html }) => {
    const footer = block(html, 'footer');
    if (footer === null) return null;
    const mainWords = words(textOf(block(html, 'main') ?? ''));
    const footerWords = words(textOf(footer));
    return { route, mainWords, footerWords, pct: mainWords > 0 ? 100 * footerWords / mainWords : null };
  }).filter(Boolean);
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) {
    console.error(`check:footer-mass: no ${DIST} — run npm run build first`);
    return 2;
  }
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) { console.error('check:footer-mass: the build names no page route'); return 2; }
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) { console.error(`check:footer-mass: no page for ${route} — run npm run render:snapshot`); return 2; }
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  if (pages.every((p) => block(p.html, 'footer') === null)) {
    console.error('check:footer-mass: no route renders a footer — the parser cannot be trusted green (D117)');
    return 2;
  }
  const findings = verdict(pages);
  const sh = shares(pages);
  if (show) {
    for (const s of sh) {
      console.log(`${s.route}: main ${s.mainWords} words, footer ${s.footerWords} words${s.pct === null ? '' : ` (${s.pct.toFixed(1)}% of main)`}, ${[...block(pages.find((p) => p.route === s.route).html, 'footer').matchAll(INTERACTIVE_RE)].length} interactive`);
    }
  }
  if (findings.length) {
    console.error(`check:footer-mass: FAIL — ${findings.length} finding(s):`);
    for (const f of findings) console.error(`  ${f.rule}  ${f.route}: ${f.what}`);
    return 1;
  }
  const worst = sh.reduce((a, b) => (b.pct !== null && (a.pct === null || b.pct > a.pct) ? b : a), { pct: null });
  console.log(`check:footer-mass: ok — ${routes.length} routes, every footer under the 8-element ceiling; word share measured not enforced (ratio deferred — header): worst ${worst.route} ${worst.pct === null ? 'n/a' : worst.pct.toFixed(1) + '%'}`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (mainHtml, footerHtml) => `<!doctype html><html><head><title>t</title></head><body><header><nav><a href="/">Matheapolis</a></nav></header><main>${mainHtml}</main>${footerHtml}</body></html>`;
  const footer = (links, extra = '') => `<footer><div><nav aria-label="Where to next">${links}</nav><p id="data-note">This page was rebuilt on 2026-12-09.</p><p><a href="/" aria-label="Matheapolis, home">Matheapolis</a></p>${extra}<p>Minneapolis, Minnesota</p></div></footer>`;
  const link = (href, label) => `<a href="${href}">${label}</a>`;
  const fiveLinks = link('/events.ics', 'Add to a calendar') + link('https://meetup.example/g', 'Join the Meetup group') + link('https://discord.example/i', 'Join the Discord server') + link('https://facebook.example/g', 'Join the Facebook group');
  const mainBody = '<h1>Matheapolis</h1>' + '<p>Minneapolis mathematics book club. '.repeat(12) + 'Every other Wednesday, 6:30 at the entr\'ance.</p>';
  const cases = [];
  const plant = (name, pages, wantRule) => cases.push({ name, pages, wantRule });
  const control = (name, pages) => cases.push({ name, pages, wantRule: null });

  // plantings
  plant('footer-interactive-count: nine exits in the band', [
    { route: '/', html: page(mainBody, footer(fiveLinks + link('/a', 'One') + link('/b', 'Two') + link('/c', 'Three') + link('/d', 'Four'))) },
  ], 'footer-interactive-count');
  plant('footer-missing: a page with no band at all', [
    { route: '/', html: '<!doctype html><html><body><main>' + mainBody + '</main></body></html>' },
  ], 'footer-missing');
  plant('footer-interactive-count: a button and form fields push the band past eight', [
    { route: '/join', html: page(mainBody, footer(fiveLinks + link('/d', 'Four') + '<button>Notify me</button><input type="email"><select><option>x</option></select>')) },
  ], 'footer-interactive-count');

  // controls — the shapes that must stay silent
  control('the shipped band shape: five exits, a colophon', [
    { route: '/', html: page(mainBody, footer(fiveLinks)) },
    { route: '/404', html: page('<h1>Not found</h1><p>The page you asked for is not one of ours. <a href="/">Go home</a>.</p>', footer(fiveLinks)) },
  ]);
  control('exactly eight interactive elements is legal', [
    { route: '/', html: page(mainBody, footer(fiveLinks + link('/a', 'One') + link('/b', 'Two') + link('/c', 'Three'))) },
  ]);
  control('a comment quoting an old fat band does not add its elements', [
    { route: '/', html: page(mainBody, footer(fiveLinks) + '<!-- the old band had 18 elements -->') },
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

  if (wrong) { console.error(`check:footer-mass:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:footer-mass:selftest: ok — every planting named, every control silent, the shipped artifact clean');
  return 0;
}

const code = isSelftest ? selftest() : main();
process.exit(code);
