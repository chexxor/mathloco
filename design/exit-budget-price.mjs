// design/exit-budget-price.mjs — WHAT "ONE EXIT PER ROW" COSTS, measured before it is ruled
// -------------------------------------------------------------------------------------------
// Written 2026-12-08 for the completion audit's first refusal: the round-7 objective asked for `/dates`'s outbound
// destinations to be reduced to one per row, and they never were. The §Parked row offered three ways out (a/b/c) and
// priced them in prose. This probe prices them in the shipped gates' own words, because the prose price was wrong:
// the club-wide marks are not decoration riding on a per-date pair - they ARE the row's sign-up action, since the
// resolver's per-date half returns exactly (Meetup group, Facebook group) and no per-date sign-up page exists.
//
// Method, and why it is safe: `fixtureArtifact` (design/emitted-routes.mjs, the helper the gates' own fixtures use)
// copies `dist/client` and materialises the request-time routes from `.design/rendered/` into a throwaway directory
// under gitignored `.design/`; the variant is planted THERE; then every row-reading gate runs against the untouched
// artifact (control) and against the fixture (variant), each with `--dist`. Nothing under `dist/`, `.design/rendered/`
// or `src/` is written, so this is a specimen, not a mutation of the tree. Probe, not a gate (D269): it prints and
// exits 0; the gates' own exits are printed as data. Same family as `design/countdown-price.mjs` and
// `design/explanation-line-price.mjs`. @measured 2026-12-08 (Linux native, Node v24.22.1, no browser).
//
//   node design/exit-budget-price.mjs              // all three variants, gates only (no browser)
//   node design/exit-budget-price.mjs --variant b  // one variant's gate run
//   node design/exit-budget-price.mjs --pixels     // the card-height / fold half, in Firefox
//   node design/exit-budget-price.mjs --both       // gates and pixels in one planting
//
// Why `--pixels` exists: the gates price the RULES a leaner row moves, but `check:card-size`'s rules are floors
// (a copy column may not be single words; a wide card may not be taller than it is wide) and a shorter card can
// never break a floor. So the gate half could say "one gate moves" while the number the operator actually needs to
// trade against - the height of the row and how much of the fold reserve the freed space leaves - was unmeasured,
// which is what `PLAN.md` §Parked's exit-budget row said in its own last sentence. `--pixels` plants the same
// variants in the same fixtures and measures them with `check:card-size`'s own probe at the two fold viewports that
// gate owns (320x844, 390x844) plus 1240, so the number printed is the gate's number, not a second opinion - the
// same method as `design/countdown-price.mjs`.
import { cpSync, readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execAsync = promisify(execFile);
import { fixtureArtifact, pageFile } from '../design/emitted-routes.mjs';
import { pageFromText } from '../design/dist-pages.mjs';
import { countPage, CEILING } from '../scripts/check-link-ceiling.mjs';

const CLUB = {
  meetup: 'https://www.meetup.com/minneapolis-mathematics-book-club/join',
  facebook: 'https://www.facebook.com/groups/matheapolis',
  discord: 'https://discord.com/invite/wx5S7YJSkU',
};
const ROOT = resolve('.design/exit-budget-price');
const fixtureDir = (v) => join(ROOT, v, 'dist');
const MEASURE = 'design/grill/card-size-measure.js';      // check:card-size's own probe (D173)
const VIEWPORTS = [{ w: 320, h: 844 }, { w: 390, h: 844 }, { w: 1240, h: 1400 }];
const FOLD_H = 844, OVERRUN_DIVISOR = 6;                  // scripts/check-card-size.mjs FOLDS/R4
const PIXEL_ROUTES = ['/', '/dates'];
const GATES = [
  'check-link-ceiling.mjs', 'check-rsvp-page.mjs', 'check-card-size.mjs', 'check-card-parity.mjs',
  'check-row-geometry.mjs', 'check-primary-action.mjs', 'check-section-scope.mjs', 'check-cta-duplicates.mjs',
  'check-venue-map.mjs', 'check-freshness.mjs', 'check-row-labels.mjs', 'check-dated-surfaces.mjs',
];

/** Drop outbound anchors outside <footer>; returns {html, removed, bytes}. */
function dropAnchors(html, hrefs) {
  const bandStart = html.indexOf('<footer');
  let out = '', i = 0, removed = 0;
  while (true) {
    const next = html.indexOf('<a ', i);
    if (next === -1) { out += html.slice(i); break; }
    const close = html.indexOf('</a>', next);
    if (close === -1) { out += html.slice(i); break; }
    const end = close + 4;
    const tag = html.slice(next, end);
    const href = (tag.match(/href="([^"]+)"/) || [])[1];
    if (next > bandStart || !hrefs.includes(href)) { out += html.slice(i, end); i = end; continue; }
    let after = end;
    while (after < html.length && /\s/.test(html[after])) after++;
    out += html.slice(i, next); removed++; i = after;
  }
  return { html: out, removed, bytes: html.length - out.length };
}

/** Variant (c): the club-wide group join becomes that date's own Meetup event page (the shape the resolver cannot produce today). */
function repointMeetup(html) {
  const bandStart = html.indexOf('<footer');
  let i = 0, n = 0;
  let out = '';
  while (true) {
    const next = html.indexOf('<a ', i);
    if (next === -1) { out += html.slice(i); break; }
    const end = html.indexOf('</a>', next) + 4;
    const tag = html.slice(next, end);
    const href = (tag.match(/href="([^"]+)"/) || [])[1];
    if (next < bandStart && href === CLUB.meetup) {
      const eventUrl = href.replace(/\/join$/, `/events/${100000001 + n}/`);
      out += html.slice(i, next) + tag.replace(href, eventUrl).replace(/Meetup group/, 'This date on Meetup');
      n++; i = end; continue;
    }
    out += html.slice(i, end); i = end;
  }
  return { html: out, repointed: n };
}

/** The three ways out of the exit budget, written as markup on one route. */
export function variantHtml(route, raw, variant) {
  const maps = [...raw.matchAll(/href="(https:\/\/maps\.google\.com[^"]*)"/g)].map((m) => m[1]);
  if (variant === 'c') return dropAnchors(repointMeetup(raw).html, [CLUB.facebook, CLUB.discord]).html;
  if (variant === 'd') return dropAnchors(raw, [CLUB.meetup, CLUB.facebook, CLUB.discord, ...(route === '/dates' ? maps : [])]).html;
  return dropAnchors(raw, [CLUB.meetup, CLUB.facebook, CLUB.discord]).html;
}

const VARIANT = (() => {
  const at = process.argv.findIndex((a) => a === '--variant' || a.startsWith('--variant='));
  if (at === -1) return null;
  const inline = process.argv[at].split('=')[1];
  return inline ?? process.argv[at + 1] ?? null;
})();

function readPage(route) {
  const f = pageFile(route);
  if (!f) throw new Error(`no artifact for ${route}: run npm run build (and the render snapshot) first`);
  return { file: f, html: readFileSync(f, 'utf8') };
}

function counts(label, html, route) {
  const c = countPage(pageFromText(html, route));
  console.log(`  ${label.padEnd(26)} ${String(c.anchors).padStart(3)} anchors  ${c.urls} URLs  ${c.hosts}/${CEILING} hosts` +
    `  exit-band ${c.bandAnchors}  club-wide painted on page AND in band: ${c.dupBand.length ? c.dupBand.map(([u, n]) => `${u} x${n}`).join(', ') : 'none'}`);
  console.log(`  ${''.padEnd(26)} per section: ${c.sections.map(([s, n]) => `"${s}" ${n}`).join(', ')}`);
  return c;
}

function run(script, args) {
  try {
    return { exit: 0, out: execFileSync('node', [join('scripts', script), ...args], { encoding: 'utf8', maxBuffer: 32e6 }) };
  } catch (e) { return { exit: e.status ?? 'signal', out: `${e.stdout ?? ''}${e.stderr ?? ''}` }; }
}

/** Plant one variant in its own throwaway artifact (fixture + a sibling server entry, so a gate that asks
 *  servedRoutes() about this fixture reads the route list of the build it is judging). */
function plantFixture(variantName) {
  const FIXTURE = fixtureDir(variantName);
  rmSync(join(ROOT, variantName), { recursive: true, force: true });
  mkdirSync(join(ROOT, variantName), { recursive: true });
  cpSync(resolve('dist/server'), join(ROOT, variantName, 'server'), { recursive: true });
  fixtureArtifact(resolve('dist/client'), FIXTURE);
  const planted = [];
  for (const route of ['/', '/dates']) {
    const f = pageFile(route, FIXTURE);
    if (!f) throw new Error(`fixture has no file for ${route}`);
    const raw = readFileSync(f, 'utf8');
    const plantedHtml = variantHtml(route, raw, variantName);
    writeFileSync(f, plantedHtml);
    planted.push({ route, file: f, bytes: raw.length - plantedHtml.length });
  }
  console.log(`\n// variant (${variantName}) planted in ${FIXTURE}`);
  for (const p of planted) console.log(`  ${p.route}: ${p.bytes} b removed  (${p.file})`);
  return { FIXTURE, planted };
}

function gateRun(variantName) {
  const { FIXTURE } = plantFixture(variantName);
  console.log(`\n// gates against the fixture (the untouched artifact is the control, run without --dist)`);
  for (const g of GATES) {
    const control = run(g, []);
    const against = run(g, ['--dist', FIXTURE]);
    const moved = control.exit !== against.exit;
    console.log(`  ${g.replace('.mjs', '').padEnd(24)} control exit ${control.exit}  fixture exit ${against.exit}${moved ? '   <-- MOVES' : ''}`);
    if (moved || against.exit !== 0) {
      for (const l of against.out.split('\n').filter((x) => /^\s*FAIL/.test(x)).slice(0, 10)) console.log(`      ${l.trim().slice(0, 300)}`);
    }
  }
}

// ---- the pixel half ----------------------------------------------------------------------------------------------
// One dist-measure load per (artifact, route, viewport). Jobs are keyed by all three, so two loads never write the
// same `rendered-<route>.<w>.html` probe copy (dist-measure.mjs names it by route AND width for exactly this reason).
async function measure(dist, route, vp) {
  const { stdout } = await execAsync(process.execPath,
    ['design/grill/dist-measure.mjs', dist, route, MEASURE, String(vp.w), String(vp.h)],
    { encoding: 'utf8', maxBuffer: 64e6 });
  return JSON.parse(stdout.slice(stdout.indexOf('{')));
}

const shape = (r) => ({
  cards: (r.cards ?? []).map((c) => ({ surface: c.surface, date: c.date, card: c.box?.h ?? null, exits: c.exits?.h ?? null, copy: c.copy?.h ?? null })),
  answers: r.block?.answerBottom ?? null,
  exitsBottom: r.block?.exits?.bottom ?? null,
  block: r.block?.blockBottom ?? null,
  primaryTop: r.block?.primary?.top ?? null,
  docHeight: r.docHeight ?? null,
});

async function pixelRun(variants) {
  const jobs = [];
  for (const vp of VIEWPORTS) for (const route of PIXEL_ROUTES) jobs.push({ label: 'control', dist: resolve('dist/client'), route, vp });
  for (const v of variants) {
    const { FIXTURE } = plantFixture(v);
    for (const vp of VIEWPORTS) for (const route of PIXEL_ROUTES) jobs.push({ label: `(${v})`, dist: FIXTURE, route, vp });
  }
  const out = new Array(jobs.length);
  let next = 0;
  await Promise.all(Array.from({ length: 3 }, async () => {
    while (next < jobs.length) {
      const i = next++;
      out[i] = { ...jobs[i], shape: shape(await measure(jobs[i].dist, jobs[i].route, jobs[i].vp)) };
    }
  }));
  return out;
}

const at = (rows, label, route, w) => rows.find((r) => r.label === label && r.route === route && r.vp.w === w)?.shape;
const d = (a, b) => (a === null || b === null || a === undefined ? 'n/a' : `${b - a >= 0 ? '+' : ''}${+(b - a).toFixed(1)}`);
const R4_BOUND = FOLD_H + Math.round(FOLD_H / OVERRUN_DIVISOR);

function printPixels(rows, variants) {
  console.log('\n// the card-height / fold half (design/grill/dist-measure.mjs + design/grill/card-size-measure.js, the probe check:card-size reads)');
  console.log(`// R4's bound at both folds the gate owns: ${FOLD_H} + ${Math.round(FOLD_H / OVERRUN_DIVISOR)} = ${R4_BOUND}px of block bottom; R3's answer bar is ${FOLD_H - 40}px`);
  for (const vp of VIEWPORTS) {
    const fold = vp.h === FOLD_H;
    const c = at(rows, 'control', '/dates', vp.w), hc = at(rows, 'control', '/', vp.w);
    console.log(`\n// @${vp.w}x${vp.h}${fold ? '  (a fold check:card-size measures - R3/R4/R5 apply here)' : '  (wide row, no fold rule)'}`);
    console.log(`  control   /dates cards ${c.cards.map((x) => `${x.card}px`).join(' / ')}  exit bands ${c.cards.map((x) => `${x.exits}px`).join(' / ')}  page ${c.docHeight}px`);
    console.log(`            / hero card ${hc.cards[0]?.card}px  answers end ${hc.answers}  block ends ${hc.block}${fold ? ` (${+(hc.block - FOLD_H).toFixed(1)}px past the fold, ${+(R4_BOUND - hc.block).toFixed(1)}px of R4 headroom left)  primary control top ${hc.primaryTop}` : ''}  page ${hc.docHeight}px`);
    for (const v of variants) {
      const s = at(rows, `(${v})`, '/dates', vp.w), h = at(rows, `(${v})`, '/', vp.w);
      if (!s || !h) continue;
      console.log(`  (${v})     /dates cards ${s.cards.map((x, i) => `${x.card}px (${d(c.cards[i]?.card, x.card)})`).join(' / ')}`);
      console.log(`            /dates exit bands ${s.cards.map((x, i) => `${x.exits}px (${d(c.cards[i]?.exits, x.exits)})`).join(' / ')}  page ${s.docHeight}px (${d(c.docHeight, s.docHeight)}px)`);
      console.log(`            / hero card ${h.cards[0]?.card}px (${d(hc.cards[0]?.card, h.cards[0]?.card)})  answers end ${h.answers} (${d(hc.answers, h.answers)})  block ends ${h.block} (${d(hc.block, h.block)}px)${fold ? `  R4 headroom ${+(R4_BOUND - h.block).toFixed(1)}px (was ${+(R4_BOUND - hc.block).toFixed(1)})  primary control top ${h.primaryTop} (${d(hc.primaryTop, h.primaryTop)})` : ''}  page ${h.docHeight}px (${d(hc.docHeight, h.docHeight)}px)`);
    }
  }
}


console.log('// design/exit-budget-price.mjs — the `/dates` exit budget, priced with the gates that would have to change');
console.log(`// ruled denominator: ${CEILING} hosts outside a page's own <footer> (R1(a), re-denominated to hosts by S181/D577, closed by S199/D594)`);

const pages = { '/': readPage('/'), '/dates': readPage('/dates') };
console.log('\n// shipped artifact, per route (countPage from scripts/check-link-ceiling.mjs - the gate\'s own counter)');
for (const [route, p] of Object.entries(pages)) {
  console.log(`  ${route}  ${p.file}  ${p.html.length} b`);
  counts('shipped', p.html, route);
  for (const v of (route === '/dates' ? ['b', 'c', 'd'] : ['b'])) {
    const planted = variantHtml(route, p.html, v);
    counts(`(${v}) variant`, planted, route);
    console.log(`  ${''.padEnd(26)} (${v}) removes ${p.html.length - planted.length} b of markup`);
  }
}

if (!existsSync(resolve('dist/server'))) throw new Error('dist/server missing: run npm run build first');
if (!pageFile('/', resolve('dist/client')) || !pageFile('/dates', resolve('dist/client')))
  throw new Error('no readable page for / or /dates: run npm run build && npm run render:snapshot first (ADR-0012)');

const VARIANTS = VARIANT ? [VARIANT] : ['b', 'c', 'd'];
const PIXELS = process.argv.includes('--pixels') || process.argv.includes('--both');
const RUN_GATES = !process.argv.includes('--pixels') || process.argv.includes('--both');

if (RUN_GATES) for (const v of VARIANTS) gateRun(v);
if (PIXELS) {
  // The same planted fixture is what the browser half measures, so `--both` plants once per variant.
  printPixels(await pixelRun(VARIANTS), VARIANTS);
  writeFileSync(join(ROOT, 'pixels.json'), JSON.stringify({ measuredAt: new Date().toISOString(), viewports: VIEWPORTS, variants: VARIANTS, node: process.version }, null, 1));
  console.log(`\n// record: ${ROOT}/pixels.json (gitignored); re-running reproduces it from the same plantings`);
}

console.log('\n// what this measures and what it does not');
console.log('//  - it prices the exit budget only: no markup in src/ is touched, no gate rule changed, nothing shipped.');
console.log('//  - the gate half prices which RULES a leaner row moves; `--pixels` prices the pixels it would free.');
console.log('//  - a shipped leaner row would also delete an emptied exit container and the sprite glyphs it stops');
console.log('//    drawing (MS79/D590). The plant keeps the container, so the saving printed here is the CONSERVATIVE end.');
console.log('//  - on file:// the built `/_image?href=` plates decode nothing (design/README.md, record 0015): the plates');
console.log('//    report naturalWidth 0 behind their attribute-reserved boxes, so a CARD height read here is text and');
console.log('//    band boxes only - which is what these variants change. Nothing inside a `[data-event-card]` is a plate.');
