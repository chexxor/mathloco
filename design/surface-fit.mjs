#!/usr/bin/env node
// surface-fit.mjs — **every surface an idea could occupy, read off the artifact, priced.**
//
//   node design/surface-fit.mjs                    # inventory + the new-route price, writes design/surface-fit/report.json
//   node design/surface-fit.mjs --idea conduct     # scope the reading to one idea (filters the section list)
//   node design/surface-fit.mjs --no-measure       # enumeration only: no Firefox, no new-route price
//
// WHY THIS EXISTS (the operator's question of 2026-12-04, **S171**, **D566**): "Why was a new page never
// offered as one of the conduct options?" `design/ms45-variations/options.mjs` answers that honestly -
// its candidate list was hand-written against surfaces the artifact already has (the closing band, a
// section on /chat, a nav label). A probe that prices a plant cannot offer a surface it never looked for,
// so a shape the site does not have yet was invisible to the decision. This instrument is the missing
// step: enumerate the surfaces first, then price.
//
// What "every surface" means here, and where the line is drawn:
//   - every route the artifact serves (design/emitted-routes.mjs - never a remembered list)
//   - every region that route declares to check:section-scope (design/section-scope.json), with the
//     subject that region is registered to, because a second idea in a one-subject section is a gate
//     finding, not a layout choice (R1, S119)
//   - the closing band each page ends with, and the exit links inside it
//   - the nav row, priced by the headroom check:render already measures
//   - **the route the site does not have** - priced as a page wearing the shipped chrome, built in a
//     throwaway copy under .design/ and measured with the same harness check:render uses
// That last one is the whole point. Everything else is already knowable from the file a decision is
// written in; a new route is only knowable by building one.
//
// Probe, not a gate (D269): it prints numbers and exits 0. The verdict belongs to the operator, and the
// detector that enforces "the candidate set included a new surface" is scripts/check-surface-options.mjs.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, fixtureArtifact, artifactStamp, pageFile, ensureSnapshot } from './emitted-routes.mjs';
import { conductChrome, conductPage } from './ms45-variations/options.mjs';

const DIST = resolve('dist/client');
const SCRATCH = resolve('.design/surface-fit');
const REPORT = resolve('design/surface-fit/report.json');
const MEASURE = resolve('design/surface-fit/measure.js');
const WIDTHS = [320, 390, 1240];
const HEIGHT = { 320: 844, 390: 844, 1240: 1400 };
const args = process.argv.slice(2);
const idea = args.includes('--idea') ? args[args.indexOf('--idea') + 1] : null;
const measure = !args.includes('--no-measure');

const git = (cmd) => { try { return execFileSync('git', cmd, { encoding: 'utf8' }).trim(); } catch { return ''; } };

if (!existsSync(DIST)) { console.error('no dist/client - run npm run build first'); process.exit(2); }
try { execFileSync('node', ['design/dist-fresh.mjs'], { stdio: 'inherit' }); }
catch { console.error('this dist is not the build this tree would make; measure nothing against it'); process.exit(2); }
// `/` and `/dates` are rendered, not emitted (ADR-0012): a fixture built straight after a fresh build has
// no index.html for `/` until the snapshot is refreshed @measured 2026-12-04 by this probe throwing ENOENT
// on .design/surface-fit/page/index.html after `npm run build`.
ensureSnapshot(DIST);

// --- the surfaces that already exist -----------------------------------------
const scope = JSON.parse(readFileSync(resolve('design/section-scope.json'), 'utf8'));
const routes = servedRoutes(DIST);
const allSections = (scope.regions ?? []).map((r) => ({
  kind: 'section',
  route: r.page,
  surface: `${r.page} · ${r.region}`,
  subject: r.subject,
  registeredRows: (r.rows ?? []).length,
  needles: (r.rows ?? []).map((x) => x.needle),
  // R1 (S119): a section paints one subject. An idea that is not that subject has to be refused by the
  // register or moved; the probe reports the subject so a decision cannot pretend otherwise.
  canTakeAnotherSubject: !r.answersOnly && !(r.forbiddenSubjects ?? []).length,
  forbiddenSubjects: r.forbiddenSubjects ?? [],
  answersOnly: Boolean(r.answersOnly),
}));
// `--idea conduct` narrows the inventory to the surfaces where that idea already lives, so a decision can
// see what is taken before it sees what is free.
const sections = idea
  ? allSections.filter((s) => `${s.subject} ${s.needles.join(' ')}`.toLowerCase().includes(idea.toLowerCase()))
  : allSections;

// The closing band and the nav, read from the artifact rather than remembered.
const bandOf = (file) => {
  const html = readFileSync(file, 'utf8');
  const band = html.match(/<div data-cta-block="([^"]+)"/);
  const footer = html.match(/<footer[\s\S]*?<\/footer>/);
  return {
    bandBlocks: band ? band[1].split(' ').length : 0,
    footerChars: footer ? footer[0].length : 0,
    pageWords: (html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length),
  };
};

// The nav's headroom comes from the record check:render and nav-lockup already write, so the inventory
// quotes the number the gate uses instead of computing its own.
let navHeadroom = null;
try {
  const nav = JSON.parse(readFileSync(resolve('design/grill/nav-lockup/report.json'), 'utf8'));
  navHeadroom = {
    source: 'design/grill/nav-lockup/report.json',
    measuredAt: nav.measuredAt ?? null,
    rungs: nav.rungs,
    // A fifth label costs its own scrollWidth; the shipped row's slack is the budget it has to fit in.
    slack: (nav.rows ?? []).map((w) => ({
      width: w.width, available: w.available, needed: w.needed,
      slack: (w.variants.find((v) => v.id === 'C0') ?? {}).slack ?? null,
    })),
  };
} catch { navHeadroom = null; }

// A surface can also be *refused*, and a refusal in a record has to carry the number that refused it.
// The fifth nav label is that case: `check:render`'s nav-fit rule is the gate, `design/ms45-variations.mjs`
// row C3 is the measurement, and this block is where the ruling cites it, so the record answers "what was
// offered and why is it not an option?" without anyone reaching for prose.
let navRefusal = null;
try {
  const ms45 = JSON.parse(readFileSync(resolve('design/ms45-variations/report.json'), 'utf8'));
  const row = (ms45.rows ?? []).find((r) => r.id === 'C3');
  if (row?.at) {
    navRefusal = {
      surface: 'a fifth nav label beside Dates, Chat and Join',
      route: '/',
      source: 'design/ms45-variations/report.json row C3 (nav row measured on /)',
      measuredAt: ms45.measuredAt ?? ms45.generatedAt ?? null,
      widthsThatFail: Object.entries(row.at).filter(([, m]) => m.nav && m.nav.over > 0).map(([w]) => Number(w)),
      needed: Object.fromEntries(Object.entries(row.at).map(([w, m]) => [w, m.nav?.needed ?? null])),
      available: Object.fromEntries(Object.entries(row.at).map(([w, m]) => [w, m.nav?.available ?? null])),
      over: Object.fromEntries(Object.entries(row.at).map(([w, m]) => [w, m.nav?.over ?? null])),
      refusedBy: 'check:render nav-fit rule (the row must fit the rung box it is measured against)',
      ruling: 'S173, D568',
      numberThatWouldChangeTheRuling: 'a five-label row fitting the floor rung box - slack above 69 px at 320',
    };
  }
} catch { navRefusal = null; }
if (navHeadroom) navHeadroom.refused = navRefusal;

// --- the route that does not exist, priced ------------------------------------
// The chrome is not invented: it is a shipped page's own file with its <main> emptied, so the number is
// "what a new page costs before it says anything", measured in the same browser harness as every other
// page-height figure in this repo.
// The specimen is the SAME page design/ms45-variations/options.mjs builds for MS45 §B row 5. Two probes
// writing two versions of "a conduct page" is two answers to one question (S015), and the two bodies the
// first run carried differed by 85 px at 320 @measured 2026-12-04 (`node design/surface-fit.mjs --idea conduct`
// 690 px of content against the ms45 record's 775 px). D247: the delegate may build the container, not the policy.
const CHROME_BASE = resolve('dist/client', 'join', 'index.html');
const SPECIMEN_ROUTE = '/conduct';

function measureFixture(dir, route, w) {
  const out = execFileSync('node', ['design/grill/dist-measure.mjs', dir, route, MEASURE, String(w), String(HEIGHT[w])],
    { encoding: 'utf8', stderr: 'pipe' });
  const m = out.match(/\{[\s\S]*?"done": true\s*\}/);
  if (!m) throw new Error(`no measurement posted for ${route} at ${w} in ${dir}`);
  return JSON.parse(m[0]);
}

function gate(script, distDir) {
  try {
    const out = execFileSync('node', [script, '--dist', distDir], { encoding: 'utf8' });
    return { exit: 0, lines: out.split('\n').filter((l) => l.trim()).slice(-2) };
  } catch (err) {
    const out = (err.stdout || '') + (err.stderr || '');
    const fails = out.split('\n').filter((l) => l.includes('FAIL')).slice(0, 8);
    return { exit: err.code ?? 1, lines: fails.length ? fails : out.split('\n').filter((l) => l.trim()).slice(-2) };
  }
}

let newRoute = null;
if (measure) {
  const baseHtml = readFileSync(CHROME_BASE, 'utf8');
  const chromeDir = resolve(SCRATCH, 'chrome');
  const pageDir = resolve(SCRATCH, 'page');
  for (const d of [chromeDir, pageDir]) {
    if (existsSync(d)) rmSync(d, { recursive: true, force: true });
    fixtureArtifact(DIST, d);
    mkdirSync(resolve(d, SPECIMEN_ROUTE.slice(1)), { recursive: true });
  }
  writeFileSync(resolve(chromeDir, SPECIMEN_ROUTE.slice(1), 'index.html'), conductChrome(baseHtml, SPECIMEN_ROUTE));
  const page = conductPage(baseHtml, SPECIMEN_ROUTE);
  writeFileSync(resolve(pageDir, SPECIMEN_ROUTE.slice(1), 'index.html'), page);
  if (page === conductChrome(baseHtml, SPECIMEN_ROUTE)) throw new Error('the specimen carried no body: the probe would price an empty route as free');
  // The link that reaches the page: the same band link every exit in the band already carries.
  const BAND = /(<div data-cta-block="calendar-feed meetup-group discord-server facebook-group">)/;
  const link = (route) => `<a href="${route}" data-cta="conduct-link" class="min-h-8 inline-flex items-center text-label font-medium text-band-text underline decoration-rule underline-offset-2 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">How the club behaves</a>`;
  const home = readFileSync(resolve(pageDir, 'index.html'), 'utf8');
  writeFileSync(resolve(pageDir, 'index.html'), home.replace(BAND, `${link(SPECIMEN_ROUTE)}$1`));

  newRoute = {
    kind: 'new-route',
    surface: `a route the site does not have yet (${SPECIMEN_ROUTE}), the same specimen design/ms45-variations.mjs measures`,
    chromeHeight: {}, contentHeight: {}, gates: {},
  };
  for (const w of WIDTHS) {
    newRoute.chromeHeight[w] = measureFixture(chromeDir, SPECIMEN_ROUTE, w).pageHeight;
    newRoute.contentHeight[w] = measureFixture(pageDir, SPECIMEN_ROUTE, w).pageHeight;
  }
  newRoute.contentCost = Object.fromEntries(WIDTHS.map((w) => [w, newRoute.contentHeight[w] - newRoute.chromeHeight[w]]));
  // The band gains the link that reaches the page; that cost is paid on every page, so it is measured
  // beside the shipped home page rather than assumed.
  newRoute.bandLinkCost = {};
  newRoute.bandLinkFooter = {};
  try {
    const homeDir = resolve(SCRATCH, 'home-link');
    if (existsSync(homeDir)) rmSync(homeDir, { recursive: true, force: true });
    fixtureArtifact(DIST, homeDir);
    const h = readFileSync(resolve(homeDir, 'index.html'), 'utf8');
    writeFileSync(resolve(homeDir, 'index.html'), h.replace(BAND, `${link(SPECIMEN_ROUTE)}$1`));
    const controlDir = resolve(SCRATCH, 'home-control');
    if (existsSync(controlDir)) rmSync(controlDir, { recursive: true, force: true });
    fixtureArtifact(DIST, controlDir);
    for (const w of WIDTHS) {
      const a = measureFixture(homeDir, '/', w);
      const c = measureFixture(controlDir, '/', w);
      newRoute.bandLinkCost[w] = a.pageHeight - c.pageHeight;
      newRoute.bandLinkFooter[w] = a.footer && c.footer ? +(a.footer.h - c.footer.h).toFixed(1) : 0;
    }
  } catch (err) {
    newRoute.bandLinkCost = { error: String(err.message) };
  }
  newRoute.gates = {
    'check:outline': gate('scripts/check-outline.mjs', pageDir),
    'check:naming': gate('scripts/check-naming.mjs', pageDir),
    'check:page-exit': gate('scripts/check-page-exit.mjs', pageDir),
    'check:section-scope': gate('scripts/check-section-scope.mjs', pageDir),
    'check:cta-context': gate('scripts/check-cta-context.mjs', pageDir),
    'check:content': gate('scripts/check-content.mjs', pageDir),
    'check:alt': gate('scripts/check-alt.mjs', pageDir),
  };
}

const allSurfaces = [...sections, ...routes.map((r) => ({ kind: 'page', route: r, surface: r }))];

const report = {
  generatedAt: new Date().toISOString(),
  head: git(['rev-parse', '--short', 'HEAD']),
  headFull: git(['rev-parse', 'HEAD']),
  dirtyPaths: git(['status', '--short', '--', '.']).split('\n').filter(Boolean),
  artifactStamp: artifactStamp(DIST),
  idea,
  widths: WIDTHS,
  note: 'The enumeration a content decision should start from. Every row is read off the artifact this tree builds; nothing here ships. A decision record that lists candidates from this inventory must either price the new-route row or name the ruling that refused it - scripts/check-surface-options.mjs is the detector.',
  routes,
  surfaces: allSurfaces,
  band: routes.map((r) => {
    const f = pageFile(r, DIST);
    return f ? { kind: 'closing-band', route: r, ...bandOf(f) } : null;
  }).filter(Boolean),
  nav: navHeadroom,
  newRoute,
};

writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n');
console.log(`design/surface-fit/report.json: ${allSurfaces.length} surfaces on ${routes.length} routes (${sections.length} declared sections, ${routes.length} pages, ${report.band.length} closing bands)`);
if (newRoute) {
  console.log(`  new route priced: chrome ${JSON.stringify(newRoute.chromeHeight)} px, content ${JSON.stringify(newRoute.contentHeight)} px -> cost ${JSON.stringify(newRoute.contentCost)} px at ${WIDTHS.join('/')}`);
  console.log(`  the link that reaches it costs ${JSON.stringify(newRoute.bandLinkCost)} px on / @ ${WIDTHS.join('/')}`);
  console.log('  gates a new route must pass:', Object.entries(newRoute.gates).map(([k, v]) => `${k} exit ${v.exit}`).join(', '));
}
if (navRefusal) {
  console.log(`  refused surface: ${navRefusal.surface} - needs ${Object.values(navRefusal.needed).join('/')} px of the ${Object.values(navRefusal.available).join('/')} the rungs offer (${Object.values(navRefusal.over).join('/')} px over) @ ${navRefusal.source}, ruled ${navRefusal.ruling}`);
}
