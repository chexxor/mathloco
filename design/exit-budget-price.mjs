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
//   node design/exit-budget-price.mjs            // all three variants
//   node design/exit-budget-price.mjs --variant b // one variant's gate run
import { cpSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fixtureArtifact, pageFile } from '../design/emitted-routes.mjs';
import { pageFromText } from '../design/dist-pages.mjs';
import { countPage, CEILING } from '../scripts/check-link-ceiling.mjs';

const CLUB = {
  meetup: 'https://www.meetup.com/minneapolis-mathematics-book-club/join',
  facebook: 'https://www.facebook.com/groups/matheapolis',
  discord: 'https://discord.com/invite/wx5S7YJSkU',
};
const FIXTURE = resolve('.design/exit-budget-price/dist');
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

function gateRun(variantName) {
  cpSync(resolve('dist/server'), join(resolve('.design/exit-budget-price'), 'server'), { recursive: true });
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
for (const v of (VARIANT ? [VARIANT] : ['b', 'c', 'd'])) gateRun(v);

console.log('\n// what this measures and what it does not');
console.log('//  - it prices the exit budget only: no markup in src/ is touched, no gate rule changed, nothing shipped.');
console.log('//  - card height and fold cost are NOT measured here: that needs check:card-size against a planted artifact,');
console.log('//    i.e. design/countdown-price.mjs\'s family with a browser run (design/grill/card-size-measure.js).');
