#!/usr/bin/env node
// render-shots — a PNG per served route per viewport, and a build that fails on zero pixels (round 10 §5, S222/D622).
//
//   npm run render:shots                              # 6 routes x 3 viewports -> .design/render/snapshot-*.png
//   node scripts/render-shots.mjs --widths 390      # a subset of widths
//   node scripts/render-shots.mjs --routes /,/dates # a subset of routes
//   npm run render:shots:selftest                   # plant each zero-pixel shape, require a named failure
//
// WHY (round 10 critique, 2026-12-09, §5: "the actual finding"). Six rounds of text-layer defects survived
// because the loop was "write code -> run source gates -> ship": every gate read dist/ bytes, and a missing
// space between two text nodes is invisible to a byte comparison that never concatenates them. The critique
// rules: "npm run render:snapshot must write a PNG per route per viewport to .design/render/ and the build
// fails if any route produces zero pixels", and the release checklist (docs/howto/
// deploy-pipeline-workers-builds.md, "Deploy today") requires a human to open 4 PNGs before `wrangler deploy`.
// This step is the pixel half: render:shots is wired into the DEPLOY set after render:snapshot, so `npm run
// verify` — and therefore `npm run deploy` — fails before wrangler ever runs when a route paints nothing.
//
// HOW. The same harness the composition reads use (design/composition-shot.mjs, priced at ~2.2s per
// route-width @measured 2026-12-10): one fixtureArtifact copy of the artifact (so `/` and /dates, which the
// build does not emit, have a page — ADR-0012, D512), plates materialized via design/fixture-plates.mjs,
// then TWO firefox loads per route-width: the first asks the settled page its height, the second shoots at
// that height so the frame is the document and not a window that quietly drops the footer (record 0015's
// failure class). The shot is the SECOND load's pixels; the report and the picture come from one load.
//
// ZERO PIXEL means one of: the PNG was never written, it is 0 bytes, it does not decode, or the frame is a
// SINGLE SOLID COLOUR — 99% or more of its pixels share one RGB. The threshold is not a fudge: the harness
// paints a 4-row grey edge at the window's bottom on a blank page (@measured 2026-12-10: the selftest's
// blanked /chat frame, rows 1796-1799 of 1800, 0.2% of pixels), and a strict min==max test read that edge
// as content. A route that painted anything — nav, footer, one word — carries far more than 1% of pixels
// away from its ground colour; a frame 99% one colour is the defect named.
//
// Viewports: 320, 390, 1240 — the three widths the render gates and design/ground/report.json measure at.
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

import { fixtureArtifact, ensureSnapshot, artifactStamp, servedRoutes } from '../design/emitted-routes.mjs';
import { shotHeight } from '../design/grill/shot-height.mjs';
import { materializePlates } from '../design/fixture-plates.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const flagList = (flag, dflt) => {
  const i = args.indexOf(flag);
  if (i < 0) return dflt;
  const out = [];
  for (let j = i + 1; j < args.length && !args[j].startsWith('--'); j++) out.push(args[j]);
  return out.length ? out : dflt;
};
const flagVal = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };

const WIDTHS = flagList('--widths', ['320', '390', '1240']).map(Number);
const ROUTES = flagList('--routes', null); // null = every served route
const DIST = resolve(flagVal('--dist', 'dist/client'));
const OUT = resolve(flagVal('--out', '.design/render'));
const SNAP = resolve(flagVal('--snap', '.design/rendered'));
const SCRATCH = resolve('.design/tmp-render-shots');
const MEASURE = 'design/grill/composition-measure.js';
const ATTEMPTS = 2;
const ASK_WINDOW = 1400; // the render gate's own cell height (design/render-gate.mjs:244)
const SHOT_SLACK = 400;  // composition-shot's measured overshoot, then crop is not needed for a review frame

const slug = (route) => (route === '/' ? 'root' : route.replace(/^\//, '').replace(/\//g, '-'));

/** One harness load: the report the page posted, optionally with its shot on disk. (composition-shot's load(),
 *  minus the fold prelude — a review frame needs no fold classification.) */
function load(fixture, route, w, h, shot) {
  for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
    let out = '';
    let threw = null;
    try {
      out = execFileSync('node', ['design/grill/dist-measure.mjs', fixture, route, MEASURE, String(w), String(h),
        ...(shot ? [resolve(shot)] : [])], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      threw = err;
      out = (err.stdout || '') + (err.stderr || '');
    }
    const lines = out.split('\n');
    const start = lines.findIndex((l) => l.trim() === '{');
    if (start >= 0) {
      try {
        const j = JSON.parse(lines.slice(start).join('\n'));
        if (j.done) return j;
      } catch (e) { threw = e; }
    }
    let why = `no report line in ${out.length} chars of stdout`;
    if (threw) why = threw instanceof SyntaxError ? 'report did not parse' : `harness exit ${threw.code ?? '?'}`;
    console.log(`  note: ${route} @${w}x${h} attempt ${attempt}/${ATTEMPTS}: ${why}`);
  }
  return null;
}

/** Build the fixture once: a copy of the artifact with the server-rendered routes in it, plates materialized. */
function buildFixture() {
  if (!existsSync(resolve(DIST, '_astro'))) {
    console.error(`render-shots: no ${DIST}/_astro — run npm run build first`);
    process.exit(2);
  }
  try {
    const v = execFileSync('node', ['design/dist-fresh.mjs'], { encoding: 'utf8' });
    if (!/fresh/.test(v)) { console.error(`render-shots: refusing a stale artifact:\n${v}`); process.exit(1); }
  } catch (err) {
    console.error(`render-shots: dist-fresh refused the artifact: ${(err.stdout || '') + (err.stderr || '')}`);
    process.exit(1);
  }
  ensureSnapshot(DIST);
  const stamp = artifactStamp(DIST);
  if (existsSync(SCRATCH)) rmSync(SCRATCH, { recursive: true, force: true });
  const FIXTURE = resolve(SCRATCH, `run-${stamp}`);
  mkdirSync(OUT, { recursive: true });
  fixtureArtifact(DIST, FIXTURE);
  const plates = materializePlates(FIXTURE);
  console.log(`fixture ${FIXTURE}: ${plates.pages} page copies, ${plates.rewrote} plate URLs pointed at their source asset`);
  return FIXTURE;
}

/** Shoot every route-width pair into `out`; returns shot records {route, width, file}. */
async function shoot(fixture, routes, widths, out) {
  const shots = [];
  for (const route of routes) {
    for (const w of widths) {
      const ask = load(fixture, route, w, ASK_WINDOW, null);
      if (!ask) { shots.push({ route, width: w, file: null, why: 'the page never posted its height' }); continue; }
      const pageH = shotHeight(ask.contentHeight ?? ask.docHeight, `${route} @ ${w}`) + SHOT_SLACK;
      const file = resolve(out, `snapshot-${slug(route)}-${w}.png`);
      // The shot load itself can flake the harness's known way (design/README.md): the page posts its
      // report and firefox writes no screenshot. Retry the SHOT load (not the whole pair) when that
      // happens — @caught 2026-12-10 in the selftest's e2e control, where the first / @390 shot came back
      // "posted, no file" and the manual re-run of the identical pair wrote 612,554 bytes.
      let report = null;
      for (let shotAttempt = 1; shotAttempt <= 2 && !report; shotAttempt++) {
        report = load(fixture, route, w, pageH, file);
        if (report && !existsSync(file)) {
          console.log(`  note: ${route} @${w} shot attempt ${shotAttempt}/2: posted, wrote no file — retrying the shot load`);
          report = null;
        }
      }
      if (!report) { shots.push({ route, width: w, file: null, why: 'no report from the load that made the shot' }); continue; }
      if (!existsSync(file)) { shots.push({ route, width: w, file: null, why: 'firefox wrote no screenshot' }); continue; }
      shots.push({ route, width: w, file });
      console.log(`  ${route} @${w}: ${statSync(file).size} bytes -> ${file}`);
    }
  }
  return shots;
}

/** Pure verdict over shot records: a missing file, a 0-byte file, an undecodable file, or a solid-colour
 *  frame is the zero-pixel defect. Returns findings [{rule, route, width, what}]. */
async function verdict(shots) {
  const findings = [];
  for (const s of shots) {
    if (!s.file || !existsSync(s.file)) {
      findings.push({ rule: 'zero-pixel', route: s.route, width: s.width, what: `no shot on disk${s.why ? ` (${s.why})` : ''}` });
      continue;
    }
    const size = statSync(s.file).size;
    if (size === 0) { findings.push({ rule: 'zero-pixel', route: s.route, width: s.width, what: 'the PNG is 0 bytes' }); continue; }
    try {
      const img = sharp(s.file);
      const meta = await img.metadata();
      if (!meta.width || !meta.height) { findings.push({ rule: 'zero-pixel', route: s.route, width: s.width, what: 'the PNG decodes to 0x0' }); continue; }
      const { data } = await img.raw().toBuffer({ resolveWithObject: true });
      const counts = new Map();
      for (let i = 0; i < data.length; i += 4) {
        const k = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
        counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      const total = data.length / 4;
      let domCount = 0;
      for (const c of counts.values()) if (c > domCount) domCount = c;
      if (domCount / total >= 0.99) {
        findings.push({ rule: 'zero-pixel', route: s.route, width: s.width, what: `the frame is one solid colour — ${(100 * domCount / total).toFixed(1)}% of its ${meta.width}x${meta.height} pixels share a single RGB; the route painted nothing` });
      }
    } catch (e) {
      findings.push({ rule: 'zero-pixel', route: s.route, width: s.width, what: `the PNG does not decode: ${e.message}` });
    }
  }
  return findings;
}

/** ---------- the shipped run ---------- */
async function main() {
  const routes = ROUTES ?? servedRoutes(DIST, SNAP);
  if (!routes.length) { console.error('render-shots: the build names no page route'); return 2; }
  const fixture = buildFixture();
  // Clear the previous run's shots first: a stale PNG from an older artifact answering for a file this run
  // never wrote is the same "second calendar" defect in pixels (D245's shape at the shot layer).
  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (/^snapshot-.*\.png$/.test(f)) rmSync(resolve(OUT, f), { force: true });
  const shots = await shoot(fixture, routes, WIDTHS, OUT);
  const findings = await verdict(shots);
  if (findings.length) {
    console.error(`render-shots: FAIL — ${findings.length} zero-pixel finding(s):`);
    for (const f of findings) console.error(`  ${f.rule}  ${f.route} @${f.width}: ${f.what}`);
    return 1;
  }
  console.log(`render-shots: ok — ${shots.length} PNGs (routes x ${WIDTHS.join('/')}px) in .design/render, every frame more than one colour`);
  return 0;
}

/** ---------- the selftest ---------- */
async function selftest() {
  let wrong = 0;
  const check = (name, cond, detail) => {
    if (!cond) { console.error(`SELFTEST WRONG: ${name}${detail ? ` (${detail})` : ''}`); wrong++; }
  };

  // unit plantings over fixture PNGs — the zero-pixel shapes verdict() exists for
  const tmp = resolve(SCRATCH, 'selftest');
  if (existsSync(tmp)) rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  const solid = resolve(tmp, 'solid.png');
  await sharp({ create: { width: 60, height: 60, channels: 4, background: '#faf6ec' } }).png().toFile(solid);
  const empty = resolve(tmp, 'empty.png');
  writeFileSync(empty, Buffer.alloc(0));
  const missing = resolve(tmp, 'missing.png');
  const gradient = resolve(tmp, 'gradient.png');
  const gradRaw = Buffer.alloc(60 * 60 * 4);
  for (let i = 0; i < 60 * 60; i++) { gradRaw[i * 4] = i % 256; gradRaw[i * 4 + 3] = 255; } // a frame with a range is not the defect
  await sharp(gradRaw, { raw: { width: 60, height: 60, channels: 4 } }).png().toFile(gradient);
  const notPng = resolve(tmp, 'not.png');
  writeFileSync(notPng, Buffer.from('this is not a png'));

  const unit = await verdict([
    { route: '/solid', width: 390, file: solid },
    { route: '/empty', width: 390, file: empty },
    { route: '/missing', width: 390, file: missing },
    { route: '/notpng', width: 390, file: notPng },
    { route: '/no-file-record', width: 390, file: null, why: 'firefox wrote no screenshot' },
    { route: '/gradient', width: 390, file: gradient },
  ]);
  const rules = new Map(unit.map((f) => [f.route, f.rule]));
  check('planting: a solid-colour frame is zero-pixel', rules.get('/solid') === 'zero-pixel');
  check('planting: a 0-byte PNG is zero-pixel', rules.get('/empty') === 'zero-pixel');
  check('planting: a missing PNG is zero-pixel', rules.get('/missing') === 'zero-pixel');
  check('planting: an undecodable file is zero-pixel', rules.get('/notpng') === 'zero-pixel');
  check('planting: a shot record with no file is zero-pixel', rules.get('/no-file-record') === 'zero-pixel');
  check('control: a frame with a colour range is silent', !rules.has('/gradient'), `got ${rules.get('/gradient')}`);
  check('control: the verdict found exactly 5 findings', unit.length === 5, `got ${unit.length}`);

  // end-to-end: the fixture with one route's page blanked must FAIL the shipped verdict, and a real route
  // beside it must pass — the planting is a page, not a statistic.
  if (existsSync(resolve(DIST, '_astro'))) {
    const fixture = buildFixture();
    const chatPage = resolve(fixture, 'chat/index.html');
    if (!existsSync(chatPage)) {
      console.error('SELFTEST WRONG: the fixture carries no /chat page to blank — the e2e planting cannot run');
      wrong++;
    } else {
      writeFileSync(chatPage, '<!doctype html><html><head><title>blank</title></head><body></body></html>');
      const e2eOut = resolve(tmp, 'e2e');
      mkdirSync(e2eOut, { recursive: true }); // firefox cannot write a shot into a directory that does not exist
      const planted = await shoot(fixture, ['/chat'], [390], e2eOut);
      const pf = await verdict(planted);
      check('planting (e2e): a blanked /chat paints a solid frame and fails', pf.length === 1 && pf[0].rule === 'zero-pixel' && /solid colour/.test(pf[0].what), JSON.stringify(pf));
      const real = await shoot(fixture, ['/'], [390], e2eOut);
      const rf = await verdict(real);
      check('control (e2e): the shipped / paints real pixels', rf.length === 0, JSON.stringify(rf));
    }
  } else {
    console.error('SELFTEST: no dist — the end-to-end planting cannot run');
    wrong++;
  }

  if (wrong) { console.error(`render-shots:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('render-shots:selftest: ok — every zero-pixel shape named, the gradient and the real page silent, the blanked route failed end to end');
  return 0;
}

const code = isSelftest ? selftest() : main();
if (typeof code === 'number') process.exit(code);
else code.then?.((c) => process.exit(c ?? 0));
