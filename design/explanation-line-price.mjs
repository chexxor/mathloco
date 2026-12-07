#!/usr/bin/env node
/**
 * design/explanation-line-price.mjs — what a line explaining the remembered platform would cost,
 * measured on the rows this round ships.
 *
 *   node design/explanation-line-price.mjs              # measures dist/client (build first)
 *   node design/explanation-line-price.mjs --no-build  # measure the dist that is already there
 *
 * WHY THIS EXISTS. `PLAN.md` §Parked carries the row "an explanation line for the remembered platform"
 * (S022, B4(c): a visitor whose saved platform is not the first exit in a row's cluster gets no words
 * about why the order changed). The row stated its un-park trigger as "the copy lane has **44px** of
 * headroom at 1240 that a sentence fits in" with no instrument attached - and `check:plan` rule 13
 * (MS28, S198) now refuses a parked price that names no probe. So the number had to be measured rather
 * than remembered, and the first thing the measurement found is that the trigger's premise is wrong:
 * the row's height is content-driven, so there is no headroom to fit a sentence *into*; a sentence
 * adds a line and the row grows by exactly that line.
 *
 * HOW. It copies the artifact into gitignored `.design/tmp-explanation-line-price/` (never the artifact
 * itself, design/README.md), writes one candidate line into every `[data-copy-prose]` lane - the shape
 * the ruling describes, `text-label` + `mt-2`, the same class pair the venue label uses - and measures
 * control and plant with the probe `schedule-geometry.mjs` already injects (`design/grill/row-measure.js`),
 * so the boxes printed are the boxes the row-geometry gates cite.
 *
 * PROBE, NOT A GATE (D269): it prints and exits 0. It THROWS when the anchor is missing, because a
 * planting that matches nothing measures nothing (D173).
 */
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pageFile, fixtureArtifact } from './emitted-routes.mjs';
import { distState, staleLine } from './dist-fresh.mjs';

const args = process.argv.slice(2);
const DIST = resolve('dist/client');
const SCRATCH = resolve('.design/tmp-explanation-line-price');
const ROUTES = ['/dates', '/'];
const WIDTHS = [1240, 390, 320];          // the widths schedule-geometry already owns
const LINE = '<p class="mt-2 text-label text-ink-3 font-body">Meetup is where this night is posted</p>';

if (!args.includes('--no-build')) {
  execFileSync('npm', ['run', 'build'], { stdio: 'inherit' });
} else {
  const st = distState();
  if (!st.fresh && !st.allowed) { console.error(`explanation-line-price: ${staleLine(st)}`); process.exit(1); }
}

function measure(dist, route, w) {
  const h = 900;
  const raw = execFileSync(process.execPath,
    ['design/grill/dist-measure.mjs', dist, route, 'design/grill/row-measure.js', String(w), String(h)],
    { encoding: 'utf8' });
  return JSON.parse(raw.slice(raw.indexOf('{')));
}

function plantLine(dir) {
  let planted = 0;
  for (const route of ROUTES) {
    const f = pageFile(route, DIST);
    if (!f) throw new Error(`no page for ${route} - run npm run build first`);
    const fixture = pageFile(route, dir);
    if (!fixture) throw new Error(`fixture copy has no page for ${route}`);
    const html = readFileSync(fixture, 'utf8');
    const next = html.replace(/(<div data-copy-prose class="max-w-measure">)/, `$1${LINE}`);
    if (next === html) throw new Error(`anchor <div data-copy-prose class="max-w-measure"> matched nothing on ${route}`);
    writeFileSync(fixture, next);
    planted += (next.match(/data-copy-prose/g) || []).length;
  }
  return planted;
}

const control = {};
for (const route of ROUTES) for (const w of WIDTHS) control[`${route}@${w}`] = measure(DIST, route, w);

rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
fixtureArtifact(DIST, SCRATCH);
const nRows = plantLine(SCRATCH);

console.log(`explanation-line-price — one line planted into ${nRows} copy lanes`);
for (const route of ROUTES) {
  for (const w of WIDTHS) {
    const k = `${route}@${w}`;
    const c = control[k], p = measure(SCRATCH, route, w);
    const pageDelta = p.pageHeight - c.pageHeight;
    const perRow = p.surfaces.map((x, i) => x.card.h - (c.surfaces[i]?.card.h ?? x.card.h));
    console.log(`  ${route} @${w}: page ${c.pageHeight} -> ${p.pageHeight} (${pageDelta >= 0 ? '+' : ''}${pageDelta}px); ` +
      `rows ${c.surfaces.map((x) => x.card.h).join('/')} -> ${p.surfaces.map((x) => x.card.h).join('/')} ` +
      `[per row ${perRow.map((d) => (d >= 0 ? '+' : '') + d).join(', ')}]; copy ${c.surfaces.map((x) => x.copy.h).join('/')} -> ${p.surfaces.map((x) => x.copy.h).join('/')}`);
  }
}
console.log('note: a row has no free vertical space to absorb a line - its card height is the copy lane plus the leaf band, so every planted line is a row that got taller.');
