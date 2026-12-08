#!/usr/bin/env node
// design/composition-shot.mjs — photograph the built home page at a stated width AND report its block
// stack from the same load, so a composition read is a pair of artifacts rather than an impression.
//
//   node design/composition-shot.mjs                                  # / at 1440 and 390
//   node design/composition-shot.mjs --route /dates --widths 1240 390
//   node design/composition-shot.mjs --out .design/render --keep
//
// Why a tracked script and not a hand-taken screenshot (D282's rule): the round-7 brief's composition ask
// is "what does the page look like as a stack at a desktop width and at the phone width", and the answer has
// to be regenerable by the next session in one command. A screenshot with no generator is a claim about one
// load on one machine; this is the load, the pixels, and the boxes the same load reported.
//
// What it writes (all scratch — `.design/` is gitignored by D286):
//   .design/render/composition<route>-<w>.png        the whole document, window set to the page's settled height
//   .design/render/composition<route>-<w>-fold.png   the first viewport, cropped out of that same buffer
//   .design/render/composition<route>-<w>.json       the report the shot came from (D160: photographed by the
//                                                    load that made its numbers)
//
// Two firefox loads per width, the harness's own two-pass pattern (`design/pixel-ground.mjs`): the first
// asks the settled page how tall it is, the second shoots at that height so the frame is the page and not a
// fixed window that quietly drops the footer (record 0015's failure class, and why the height goes through
// `design/grill/shot-height.mjs` rather than a local Math.min). The numbers quoted are from the SECOND load,
// the one that made the pixels.
//
// It refuses a stale `dist/` (`node design/dist-fresh.mjs`, D156) and builds its fixture with
// `fixtureArtifact` after `ensureSnapshot` (**D566**'s fixture rule): `/` and `/dates` are rendered at request
// time under ADR-0012, so `dist/client` holds no page for them and a bare copy has nothing to shoot.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

import { fixtureArtifact, ensureSnapshot, artifactStamp } from './emitted-routes.mjs';
import { shotHeight } from './grill/shot-height.mjs';

const args = process.argv.slice(2);
const flagList = (flag, dflt) => {
  const i = args.indexOf(flag);
  if (i < 0) return dflt;
  const out = [];
  for (let j = i + 1; j < args.length && !args[j].startsWith('--'); j++) out.push(args[j]);
  return out.length ? out : dflt;
};
const flagVal = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i < 0 ? dflt : args[i + 1];
};

const ROUTE = flagVal('--route', '/');
const WIDTHS = flagList('--widths', [1440, 390]).map(Number);
const DIST = resolve(flagVal('--dist', 'dist/client'));
const OUT = resolve(flagVal('--out', '.design/render'));
const SCRATCH = resolve('.design/tmp-composition');
const MEASURE = 'design/grill/composition-measure.js';
// The fold each width is read against: the desktop column and the phone viewport the render gate already
// measures (design/render-gate.mjs:244 is `const height = width === 390 ? 844 : 1400`), so "above the fold"
// here means the same screen the other probes mean.
const FOLD_FOR = { 1440: 900, 1240: 900, 1024: 800, 768: 1024, 640: 720, 420: 844, 390: 844, 375: 812, 360: 800, 320: 844 };
const foldFor = (w) => Number(flagVal('--fold', 0)) || FOLD_FOR[w] || 900;
const ATTEMPTS = Number(process.env.COMPOSITION_ATTEMPTS ?? 2);
// The window used only to ask the page its height. 1400 is the render gate's own cell height
// (`design/render-gate.mjs:244`), so the ask is made in the window every other browser gate here uses and the
// width it produces is comparable to theirs.
const ASK_WINDOW = 1400;
// The shot window is the document's height PLUS this. Firefox reserves a classic scrollbar whenever the document
// overflows the window, and the narrower layout it produces makes the document taller - so a window set to
// exactly the no-scrollbar height still overflows, still gets the scrollbar, and the frame is a 12px-narrower
// page with a scrollbar painted down its right edge (@measured 2026-12-08 at `/ @390`: window 4,298 gave a 378px
// layout with content 4,334; a window 400px taller gave the true 390px layout and content 4,298). Overshoot, then
// crop to the document's own height: the picture is the page, at the width a 390px visitor actually gets.
const SHOT_SLACK = 400;

// --- the artifact must belong to this tree (D156), and `/` must have a page file at all (ADR-0012).
if (!existsSync(resolve(DIST, '_astro'))) {
  console.error(`no ${DIST}/_astro — run npm run build first`);
  process.exit(2);
}
try {
  const v = execFileSync('node', ['design/dist-fresh.mjs'], { encoding: 'utf8' });
  if (!/fresh/.test(v)) { console.error(`refusing a stale artifact:\n${v}`); process.exit(1); }
} catch (err) {
  console.error(`dist-fresh refused the artifact: ${(err.stdout || '') + (err.stderr || '')}`);
  process.exit(1);
}
ensureSnapshot(DIST);

const stamp = artifactStamp(DIST);
const slug = ROUTE === '/' ? 'root' : ROUTE.replace(/^\//, '').replace(/\//g, '-');
if (existsSync(SCRATCH)) rmSync(SCRATCH, { recursive: true, force: true });
const FIXTURE = resolve(SCRATCH, `run-${stamp}`);
mkdirSync(OUT, { recursive: true });
fixtureArtifact(DIST, FIXTURE);

/** Point the fixture's plates at a file that exists.
 *
 * A built page serves every photograph through Astro's image endpoint: `src="/_image?href=%2F_astro%2Fhero
 * .DkNL5zLX.png&amp;w=688&amp;h=1005&amp;f=webp"`. On `file://` that is a path to a file called `_image?href=…`,
 * which does not exist, so every plate reports `naturalWidth 0` and a "screenshot of the home page" is a
 * screenshot of three reserved boxes wearing alt text (@measured 2026-12-08 at `/`: 3 images, all
 * `complete: true`, all `naturalWidth: 0`, sizes 358x523 / 358x180 / 310x75 from the width/height attributes).
 * The boxes are honest - `check:card-size` and `design/plate-ratio.mjs` read the same reserved geometry - but a
 * COMPOSITION read is a picture, and a picture of nothing is not one. So the fixture's copies get the asset the
 * endpoint wraps (the same decode `design/plate-ratio.mjs:82` does), which is the un-optimised source rather
 * than the webp variant a visitor gets: same intrinsic ratio, same slot, fewer bytes. Only the fixture is
 * touched; `dist/client` is left byte-for-byte what would ship. */
function materializePlates(dir) {
  const pages = readdirSync(dir, { recursive: true }).map(String).filter((f) => f.endsWith('.html'));
  let rewrote = 0;
  const missing = [];
  for (const p of pages) {
    const file = resolve(dir, p);
    const html = readFileSync(file, 'utf8');
    const out = html
      // The whole attribute is matched, ampersands included: `&amp;w=688&amp;h=1005&amp;f=webp` is part of the
      // src a browser will ask for, and a replacement that leaves the query on the end of the asset path asks
      // for a file called `hero.png&w=688` - which is the same broken plate with a shorter name (@caught
      // 2026-12-08: the first version of this function reported "4 plate URLs rewritten" while every plate on
      // `/` still painted 0 pixels).
      .replace(/src="\/_image\?href=([^"]*)"/g, (_m, rest) => {
        const href = rest.split('&')[0];
        let src = null;
        try { src = decodeURIComponent(href); } catch { return _m; }
        if (!src.startsWith('/')) return _m;
        if (!existsSync(resolve(dir, src.slice(1)))) { missing.push(src); return _m; }
        rewrote++;
        return `src="${src}"`;
      })
      // A srcset pointing at the endpoint wins over src, so it has to go too: the asset, one candidate.
      .replace(/srcset="[^"]*\/_image\?href=([^&"]+)[^"]*"/g, (_m, href) => {
        let src = null;
        try { src = decodeURIComponent(href); } catch { return _m; }
        return src.startsWith('/') ? `srcset="${src}"` : _m;
      });
    if (out !== html) writeFileSync(file, out);
  }
  return { pages: pages.length, rewrote, missing };
}
const plates = materializePlates(FIXTURE);
console.log(`fixture ${FIXTURE}: ${plates.pages} page copies, ${plates.rewrote} plate URLs pointed at their source asset${plates.missing.length ? `, MISSING ASSETS: ${plates.missing.join(', ')}` : ''}`);

// --- one harness run: the report the page posted, optionally with its shot on disk.
function load(route, w, h, shot, fold) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let out = '';
    let threw = null;
    try {
      out = execFileSync('node', ['design/grill/dist-measure.mjs', FIXTURE, route, MEASURE, String(w), String(h),
        ...(shot ? [resolve(shot)] : []), '--prelude', prelude(w, fold)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      threw = err;
      out = (err.stdout || '') + (err.stderr || '');
    }
    // The report is the JSON page-measure prints, from the first line that is a bare `{`. Slice the LINES
    // array, not the string: `out.slice(start).join` is a TypeError on a string, which is how a probe reads a
    // page that posted perfectly and reports "posted nothing" (@caught 2026-12-08 in this file's first run,
    // where both attempts failed against a report that parsed fine when the slice was taken correctly).
    const lines = out.split('\n');
    const start = lines.findIndex((l) => l.trim() === '{');
    if (start >= 0) {
      try {
        const j = JSON.parse(lines.slice(start).join('\n'));
        if (j.done) return j;
      } catch (e) { threw = e; }
    }
    // A load that posted nothing is the harness's known flake (design/README.md); a load that threw, or whose
    // report will not parse, is a different failure and gets its reason printed rather than retried in silence.
    let why = `no report line in ${out.length} chars of stdout`;
    if (threw) why = threw instanceof SyntaxError ? 'report did not parse' : `harness exit ${threw.code ?? '?'}`;
    console.log(`  note: ${route} @${w}x${h} attempt ${attempt}/${ATTEMPTS}: ${why}`);
    if (process.env.COMPOSITION_DEBUG) console.log(out.slice(-400));
  }
  return null;
}

const pct = (n) => `${(100 * n).toFixed(1)}%`;
// Both loads are told which screen counts as the fold, so the report from the tall (shot) load classifies
// against the same viewport as the fold load. A classic inline script runs before the measure script, which is
// how `design/grill/dist-measure.mjs --prelude` is meant to be used (D281).
const prelude = (w, fold) => {
  const f = resolve(SCRATCH, `fold-${w}.prelude.js`);
  mkdirSync(SCRATCH, { recursive: true });
  writeFileSync(f, `window.__FOLD = ${fold};\n`);
  return f;
};
const results = [];
for (const w of WIDTHS) {
  const fold = foldFor(w);
  // Load A: ask the page how tall it is, from a short window (the render gate's own 1400).
  const ask = load(ROUTE, w, ASK_WINDOW, null, fold);
  if (!ask) { console.error(`${ROUTE} @${w}: the page never posted its height`); process.exit(1); }
  const pageH = shotHeight(ask.contentHeight ?? ask.docHeight, `${ROUTE} @ ${w}`) + SHOT_SLACK;
  const png = resolve(OUT, `composition-${slug}-${w}.png`);
  // Load B: the same page with the window set to its own height, so the frame IS the document (record 0015).
  const report = load(ROUTE, w, pageH, png, fold);
  if (!report) { console.error(`${ROUTE} @${w}: no report from the load that made the shot`); process.exit(1); }
  // Load C, only when it is needed: the tall layout has its own height, and it is not the height the short
  // window predicted. @measured 2026-12-08, `/ @390`: the short window says 4,333px, the tall one says 4,298px,
  // because the short window lays the page out 12px NARROWER (378 vs 390 - the classic scrollbar firefox
  // reserves when the document overflows the window), so text wraps sooner and everything below the first wrap
  // is taller. Re-shoot at the height the tall layout actually has, so the frame is the document and not the
  // document plus 35px of slack.
  // The tall layout has its own height and it is NOT the height the short window predicted, because the short
  // window lays the page out 12px narrower (the scrollbar) and narrower wraps sooner. @measured 2026-12-08 at
  // `/ @390`: 4,334px in the 1400-tall ask load, 4,298px in the shot load. The frame carries SHOT_SLACK of slack
  // and is cut back below, so no re-shoot is needed; the difference is reported, not iterated away.
  const shotDoc = shotHeight(report.contentHeight ?? report.docHeight, `${ROUTE} @ ${w} (shot load)`);
  const reShot = false;
  if (!existsSync(png)) { console.error(`${ROUTE} @${w}: firefox wrote no screenshot`); process.exit(1); }

  // Which layout each load saw. The shot and the numbers come from the SAME tall load, so the picture and the
  // table cannot describe different pages; the short window's width is printed because it is the width every
  // other browser gate in this repo measures at, and it is 12px narrower than this one.
  const widthOf = (r) => (r.stack?.[0]?.w ?? null);
  const layoutWidth = widthOf(report);
  const narrow = widthOf(ask);
  const drift = (ask.stack || []).map((s, i) => {
    const t = (report.stack || [])[i];
    if (!t || t.tag !== s.tag) return `block ${i} missing from the shot load`;
    return Math.abs(t.top - s.top) > 1 || Math.abs(t.h - s.h) > 1 ? `${s.kind}/${s.tag} ${s.top}+${s.h} vs ${t.top}+${t.h}` : null;
  }).filter(Boolean);

  // The first screen, cropped from the SAME buffer the full page came out of: two views of one load.
  const foldPng = resolve(OUT, `composition-${slug}-${w}-fold.png`);
  const raw = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  if ((report.contentHeight ?? 0) > raw.info.height - 8) {
    console.log(`  warning: the frame ends at ${raw.info.height}px but the document reports ${report.contentHeight}px — raise SHOT_SLACK`);
  }
  const docH = Math.min(shotDoc || raw.info.height, raw.info.height);
  writeFileSync(png, await sharp(png).extract({ left: 0, top: 0, width: raw.info.width, height: docH }).png().toBuffer());
  const info = (await sharp(png).raw().toBuffer({ resolveWithObject: true })).info;
  const cropH = Math.min(fold, info.height);
  writeFileSync(foldPng, await sharp(png).extract({ left: 0, top: 0, width: info.width, height: cropH }).png().toBuffer());

  writeFileSync(resolve(OUT, `composition-${slug}-${w}.json`), JSON.stringify({
    route: ROUTE, width: w, foldViewport: fold, shotHeight: pageH,
    artifactStamp: stamp, measuredAt: new Date().toISOString(),
    shot: png, foldShot: foldPng,
    layoutWidthOfShotLoad: layoutWidth, layoutWidthOfAskLoad: narrow,
    askWindow: ASK_WINDOW, shotSlack: SHOT_SLACK, documentHeightOfShotLoad: shotDoc, reShotAtTallHeight: reShot, platesInFixture: plates,
    heightAndWidthDriftOfTheAskLoad: drift,
    askReport: ask, report,
  }, null, 1));
  results.push({ w, fold, pageH, report, png, foldPng, shotW: info.width, shotH: info.height, drift });

  console.log(`\n${ROUTE} @${w}  fold ${fold}px  document ${docH}px (window ${pageH}px, frame cut to the document)  shot ${info.width}x${info.height}  faces ${report.faces.length}`);
  const widthNote = layoutWidth === narrow ? '' : ` (the short window loses ${layoutWidth - narrow}px to the scrollbar, so it wraps sooner and reads taller)`;
  console.log(`  layout width: shot load ${layoutWidth}px, the ${ASK_WINDOW}px ask load ${narrow}px${widthNote}`);
  const agree = drift.length ? `NO (${drift.length} block(s)) — expected when the two loads lay out at different widths (${narrow} vs ${layoutWidth}px)` : 'yes';
  console.log(`  the ask load and the shot load agree on the stack: ${agree}`);
  console.log('  stack (document order, y from the top of the document):');
  for (const s of report.stack) {
    console.log(`    ${String(s.top).padStart(5)} +${String(s.h).padStart(4)}  ${pct(s.shareOfPage).padStart(6)}  ${s.fold.padEnd(11)} ${s.kind}/${s.tag}  ${s.ground || '-'}  ${s.label}`);
  }
  console.log('  the page\'s own answers, and whether the fold reaches them:');
  for (const a of report.answers) {
    if (!a.found) { console.log(`    ${a.id.padEnd(8)} NOT FOUND  ${a.ask}  (selector ${a.sel})`); continue; }
    console.log(`    ${a.id.padEnd(8)} top ${String(a.top).padStart(5)}  h ${String(a.h).padStart(4)}  ${a.fold.padEnd(11)} ${a.words}`);
  }
  console.log('  controls the layout produced (tap-target height):');
  for (const c of report.controls) {
    console.log(`    ${(c.cta || c.control || c.tag).padEnd(16)} top ${String(c.top).padStart(5)}  h ${String(c.h).padStart(4)}  ${c.fold.padEnd(11)} ${c.words || ''}`);
  }
  console.log('  plates, and whether each one painted pixels:');
  for (const p of (report.plates || [])) {
    console.log(`    ${(p.natural || 'NO PIXELS - alt text only').padEnd(22)} box ${String(p.w).padStart(4)}x${String(p.h).padStart(4)} at y=${String(p.top).padStart(5)}  ${p.loading.padEnd(6)} ${p.src}`);
  }
  if ((report.errors || []).length) console.log(`  errors: ${report.errors.join(' | ')}`);
  console.log(`  dates painted ${report.band.datesPaintedOnPage}; freshness clause ${report.band.painted ? 'painted' : 'ABSENT'} at top ${report.band.box?.top ?? '-'} (${report.band.datesPaintedOnPage > 0 ? 'page paints dates' : 'page paints no date'})`);
  console.log(`  ${png}`);
  console.log(`  ${foldPng}`);
}

console.log(`\n${results.length} width(s) read; fixture ${FIXTURE} (scratch, gitignored)`);
