#!/usr/bin/env node
// scripts/check-reference-images.mjs — the reference-image instrument (round 18, goal criterion 12).
//
//   npm run check:reference-images            # render the four routes at 1920, pixelmatch vs design/reference/
//   npm run check:reference-images:selftest   # plantings and controls; the e2e pair needs firefox + a fresh dist
//
// PROVENANCE — design/reference/{root,dates,join,chat}-1920.png belong to the operator: they are pictures
// a person looked at and committed. THIS GATE NEVER WRITES THEM. A reference is replaced only by an
// operator commit that names what moved in the composition; re-baselining is one command
// (node design/reference-shot.mjs), but running it is not the ratification — the commit is. The gate
// enforces half of that rule mechanically: it refuses to run while design/reference/ carries uncommitted
// pictures, because the comparison baseline is the ratified commit, not the working tree.
//
// What it measures: each route is re-rendered at 1920 through design/composition-shot.mjs — the one home
// of the two-pass shot mechanism (D282: a screenshot with no generator is a claim about one load on one
// machine) — and the whole-document frame is pixelmatched against its committed reference. The gate fails
// when a route differs in MORE THAN 0.4% of its pixels (MAX_DIFF_RATIO, the round-18 budget): a frame
// that is merely different is silent; a frame that moved is a finding naming the route and the share.
// Antialiased pixels are excluded (pixelmatch's default), so two renders of one composition on one rig
// are silent and a moved box is not. It refuses a stale dist/ (design/dist-fresh.mjs, D156) and renders
// through the fixture mechanism (D566: `/` and `/dates` render at request time, so dist/client holds no
// page for them and a bare copy has nothing to shoot).
//
// It rides the browser set: it reads the rendered page and runs its own firefox pool (alone: true), and
// the browser set stands or falls on dist/ being fresh (the runner does not build). The verdict is a
// pure function of two frame buffers, so the selftest plants without a browser except for its e2e pair,
// which stands down loudly where firefox or a fresh dist is absent (the render:shots pattern, D630).

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import pixelmatch from 'pixelmatch';
import sharp from 'sharp';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
export const MAX_DIFF_RATIO = 0.004; // the round-18 budget: fail ABOVE 0.4% differing pixels
export const WIDTH = 1920;
export const ROUTES = ['/', '/dates', '/join', '/chat'];
export const REF_REL = 'design/reference';
export const slugOf = (route) => (route === '/' ? 'root' : route.replace(/^\//, ''));

async function decode(buf) {
  const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
}

// Pure comparison: two frame buffers -> { findings, pct }. No filesystem, no browser — the selftest
// plants against this (add-a-gate: a pure verdict), and the threshold pins below are this function's
// own readings, not pixelmatch's (D471: a selftest that stays green when a threshold constant is
// mutated proves nothing; these pin MAX_DIFF_RATIO from BOTH sides).
export async function compareBuffers(route, shotBuf, refBuf, labels = {}) {
  const shotLabel = labels.shot ?? 'shot';
  const refLabel = labels.ref ?? 'reference';
  let shot;
  let ref;
  try {
    shot = await decode(shotBuf);
  } catch {
    return { findings: [`undecodable: the ${route} ${shotLabel} is not a PNG this machine can read — the frame is corrupt; re-shoot the ${shotLabel}`], pct: null };
  }
  try {
    ref = await decode(refBuf);
  } catch {
    return { findings: [`undecodable: the ${route} ${refLabel} is not a PNG this machine can read — the frame is corrupt; re-shoot the ${refLabel}`], pct: null };
  }
  if (shot.width !== ref.width || shot.height !== ref.height) {
    return {
      findings: [`size mismatch: the ${route} ${shotLabel} is ${shot.width}x${shot.height} but the ${refLabel} is ${ref.width}x${ref.height} — the composition changed size; look at both pictures, then re-baseline under an operator commit`],
      pct: null,
    };
  }
  const total = shot.width * shot.height;
  const diff = pixelmatch(shot.data, ref.data, null, shot.width, shot.height);
  const pct = diff / total;
  if (pct > MAX_DIFF_RATIO) {
    return {
      findings: [`drift: ${route} differs in ${(pct * 100).toFixed(2)}% of ${total.toLocaleString('en-US')} pixels from the ${refLabel} (budget ${(MAX_DIFF_RATIO * 100).toFixed(2)}%) — the composition moved; look at the ${shotLabel} beside the reference, then re-baseline under an operator commit (node design/reference-shot.mjs)`],
      pct,
    };
  }
  return { findings: [], pct };
}

// File-level: a missing frame is a finding that names the way back, not a crash.
export async function compareFiles(route, shotPath, refPath) {
  const relRef = refPath.startsWith(ROOT) ? refPath.slice(ROOT.length + 1) : refPath;
  if (!existsSync(refPath)) {
    return { findings: [`reference missing: ${relRef} — re-shoot with node design/reference-shot.mjs and commit the picture (the commit is the operator's act)`], pct: null };
  }
  if (!existsSync(shotPath)) {
    return { findings: [`shot missing: ${shotPath} — render the route with design/composition-shot.mjs (npm run check:reference-images renders all four)`], pct: null };
  }
  return compareBuffers(route, readFileSync(shotPath), readFileSync(refPath), {
    shot: `shot ${shotPath}`,
    ref: `reference ${relRef}`,
  });
}

// The committed-baseline rule: design/reference/ must carry no uncommitted pictures, because the gate
// compares against the operator's ratified commit. null = git is absent and the rule cannot be checked.
export function dirtyRefs() {
  try {
    const out = execFileSync('git', ['status', '--porcelain', '--', REF_REL], { cwd: ROOT, encoding: 'utf8' });
    return out.split('\n').map((l) => l.trim()).filter(Boolean);
  } catch {
    return null;
  }
}

function renderRoute(route, outDir) {
  execFileSync(
    'node',
    ['design/composition-shot.mjs', '--route', route, '--widths', String(WIDTH), '--out', outDir],
    { cwd: ROOT, stdio: 'inherit', timeout: 150_000 },
  );
  return join(outDir, `composition-${slugOf(route)}-${WIDTH}.png`);
}

function distFreshOk() {
  try {
    const v = execFileSync('node', ['design/dist-fresh.mjs'], { cwd: ROOT, encoding: 'utf8', timeout: 30_000 });
    return /fresh/.test(v);
  } catch {
    return false;
  }
}

function firefoxPresent() {
  try {
    execFileSync('firefox', ['--version'], { stdio: 'pipe', timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

async function main(argv) {
  if (argv.includes('--selftest')) return selftest();
  const flag = (name, dflt) => {
    const i = argv.indexOf(name);
    return i < 0 ? dflt : argv[i + 1];
  };
  const shotsDir = resolve(flag('--shots', join('.design', 'tmp-ref-check')));
  const refDir = resolve(flag('--ref-dir', join(ROOT, REF_REL)));
  const reuse = argv.includes('--shots');

  // The baseline is the operator's committed reference, not the working tree (the gate's provenance rule).
  const dirty = dirtyRefs();
  if (dirty === null) {
    console.log('note: git is absent — the committed-baseline rule cannot be checked here');
  } else if (dirty.length) {
    for (const l of dirty) console.error(`  ${l}`);
    console.error("references dirty: design/reference/ carries uncommitted pictures — the gate compares against the operator's committed references; commit the re-baseline (naming what moved in the composition) or restore the committed files");
    return 1;
  }

  // The artifact must belong to this tree (D156) — a frame shot from another branch's dist compares
  // against nothing.
  if (!distFreshOk()) {
    console.error('dist/ is stale or absent — run npm run build (the gate refuses a stale artifact, D156)');
    return 1;
  }

  if (!reuse) mkdirSync(shotsDir, { recursive: true });
  const results = [];
  for (const route of ROUTES) {
    const shotPath = reuse
      ? join(shotsDir, `composition-${slugOf(route)}-${WIDTH}.png`)
      : renderRoute(route, shotsDir);
    const r = await compareFiles(route, shotPath, join(refDir, `${slugOf(route)}-${WIDTH}.png`));
    results.push({ route, ...r });
  }

  let bad = 0;
  for (const r of results) {
    const slug = slugOf(r.route);
    const pct = r.pct === null ? '  n/a' : `${(r.pct * 100).toFixed(2)}%`;
    console.log(`${slug}-${WIDTH}: ${pct} of pixels differ from ${REF_REL}/${slug}-${WIDTH}.png (budget ${(MAX_DIFF_RATIO * 100).toFixed(2)}%) — ${r.findings.length ? 'FAIL' : 'silent'}`);
    for (const f of r.findings) {
      console.error(`  ${f}`);
      bad++;
    }
  }
  console.log(bad ? `\n${bad} finding(s)` : '\nthe four references describe the composition this tree ships');
  return bad ? 1 : 0;
}

// --- the selftest: plantings and controls against the pure verdict, plus the e2e pair ---------------
async function selftest() {
  const tmp = resolve('.design', 'tmp-ref-selftest');
  rmSync(tmp, { recursive: true, force: true });
  mkdirSync(tmp, { recursive: true });
  let cases = 0;
  let wrong = 0;
  const ok = (name, cond, detail) => {
    cases++;
    if (!cond) {
      wrong++;
      console.error(`  WRONG: ${name}${detail ? ` — ${detail}` : ''}`);
    } else {
      console.log(`  ok: ${name}`);
    }
  };
  const solid = (w, h, v) => sharp({ create: { width: w, height: h, channels: 3, background: { r: v, g: v, b: v } } }).png().toBuffer();
  const block = (w, h, color) => sharp({ create: { width: w, height: h, channels: 3, background: color } }).png().toBuffer();
  const white = { r: 255, g: 255, b: 255 };

  // 1. control: identical frames are silent.
  {
    const base = await solid(100, 100, 128);
    const r = await compareBuffers('/t', base, base);
    ok('identical frames are silent', r.findings.length === 0 && r.pct === 0);
  }
  // 2. planting: a 1px shift of a 30x30 block on a 100x100 canvas moves 60px (0.6%).
  {
    const blk = await block(30, 30, white);
    const base = await sharp(await solid(100, 100, 128)).composite([{ input: blk, left: 10, top: 10 }]).png().toBuffer();
    const shifted = await sharp(await solid(100, 100, 128)).composite([{ input: blk, left: 11, top: 10 }]).png().toBuffer();
    const r = await compareBuffers('/t', base, shifted);
    ok('a 1px shift is named drift', r.findings.length === 1 && /^drift:/.test(r.findings[0]) && r.pct > MAX_DIFF_RATIO, JSON.stringify(r.findings));
  }
  // 3. planting: a 1% block (100px of 10,000).
  {
    const base = await solid(100, 100, 128);
    const planted = await sharp(base).composite([{ input: await block(10, 10, white), left: 10, top: 10 }]).png().toBuffer();
    const r = await compareBuffers('/t', base, planted);
    ok('a 1% block is named drift', r.findings.length === 1 && /^drift:/.test(r.findings[0]) && Math.abs(r.pct - 0.01) < 1e-6, JSON.stringify(r.findings));
  }
  // 4-6. the threshold pinned from BOTH sides: 0.39% silent, 0.40% silent (fail ABOVE the bar),
  // 0.41% red. The strips are exact because pixelmatch counts a synthetic hard block pixel-for-pixel
  // (@measured 2026-12-13: 38/39/40/41/42px strips counted 38/39/40/41/42).
  for (const [n, red] of [[39, false], [40, false], [41, true]]) {
    const base = await solid(100, 100, 128);
    const planted = await sharp(base).composite([{ input: await block(n, 1, white), left: 0, top: 0 }]).png().toBuffer();
    const r = await compareBuffers('/t', base, planted);
    ok(`${(n / 100).toFixed(2)}% is ${red ? 'named drift' : 'silent'}`, red ? r.findings.length === 1 && /^drift:/.test(r.findings[0]) : r.findings.length === 0, JSON.stringify(r.findings));
  }
  // 7. planting: a missing reference file.
  {
    const base = await solid(100, 100, 128);
    const shotPath = join(tmp, 'missing-ref-shot.png');
    await sharp(base).png().toFile(shotPath);
    const r = await compareFiles('/t', shotPath, join(tmp, 'does-not-exist.png'));
    ok('a missing reference is named', r.findings.length === 1 && /^reference missing:/.test(r.findings[0]), JSON.stringify(r.findings));
  }
  // 8. planting: a missing shot (the reference exists, so the finding names the shot, not the reference).
  {
    const refPath = join(tmp, 'shot-missing-ref.png');
    await sharp(await solid(100, 100, 128)).png().toFile(refPath);
    const r = await compareFiles('/t', join(tmp, 'does-not-exist.png'), refPath);
    ok('a missing shot is named', r.findings.length === 1 && /^shot missing:/.test(r.findings[0]), JSON.stringify(r.findings));
  }
  // 9. planting: a size mismatch.
  {
    const shotPath = join(tmp, 'mismatch-shot.png');
    await sharp(await solid(100, 100, 128)).png().toFile(shotPath);
    const refPath = join(tmp, 'mismatch-ref.png');
    await sharp(await solid(100, 101, 128)).png().toFile(refPath);
    const r = await compareFiles('/t', shotPath, refPath);
    ok('a size mismatch is named', r.findings.length === 1 && /^size mismatch:/.test(r.findings[0]), JSON.stringify(r.findings));
  }
  // 10. planting: an undecodable frame.
  {
    const garbage = Buffer.from('this is not a png');
    const shotPath = join(tmp, 'garbage-shot.png');
    const refPath = join(tmp, 'garbage-ref.png');
    writeFileSync(shotPath, garbage);
    writeFileSync(refPath, await solid(100, 100, 128));
    const r = await compareFiles('/t', shotPath, refPath);
    ok('an undecodable frame is named', r.findings.length === 1 && /^undecodable:/.test(r.findings[0]), JSON.stringify(r.findings));
  }
  // 11. control: the shipped reference against itself.
  {
    const refPath = join(ROOT, REF_REL, `root-${WIDTH}.png`);
    if (!existsSync(refPath)) {
      ok('the shipped reference against itself is silent', false, `${refPath} is absent — the references are not committed`);
    } else {
      const r = await compareFiles('/', refPath, refPath);
      ok('the shipped reference against itself is silent', r.findings.length === 0 && r.pct === 0);
    }
  }

  // The e2e pair: one load of the current dist against the committed / reference, then a block injected
  // into a COPY of the shot (never into design/reference/). Stands down loudly without firefox or a
  // fresh dist — a stand-down is not a pass (D630's pattern).
  const ff = firefoxPresent();
  const fresh = distFreshOk();
  if (!ff || !fresh) {
    console.log(`  stand-down: the e2e pair needs firefox${ff ? '' : ' (absent)'} and a fresh dist${fresh ? '' : ' (stale or absent — run npm run build)'}; the unit plantings above are the verdict's own cases`);
  } else {
    try {
      const shotsDir = join(tmp, 'e2e');
      mkdirSync(shotsDir, { recursive: true });
      const shotPath = renderRoute('/', shotsDir);
      const refPath = join(ROOT, REF_REL, `root-${WIDTH}.png`);
      const control = await compareFiles('/', shotPath, refPath);
      ok('e2e: one load of the current dist against the committed / reference is within budget', control.findings.length === 0, JSON.stringify(control.findings));
      // The plant is a red 1920x40 band (1.02% of the frame) over the paper ground: white would sit
      // inside pixelmatch's color-distance threshold on a paper page and count as nothing (@measured
      // 2026-12-13: white 220x220 block counted 0, red band counts 76,800px).
      const plantedPath = join(tmp, 'planted-root.png');
      await sharp(readFileSync(shotPath)).composite([{ input: await block(1920, 40, { r: 255, g: 0, b: 0 }), left: 0, top: 100 }]).png().toFile(plantedPath);
      const plant = await compareFiles('/', plantedPath, refPath);
      ok('e2e: a 1% red band injected into a copy of the shot is named drift', plant.findings.length === 1 && /^drift:/.test(plant.findings[0]), JSON.stringify(plant.findings));
    } catch (err) {
      ok('e2e: the shot mechanism ran', false, String(err).slice(0, 300));
    }
  }

  console.log(`\n${cases} cases, ${wrong} wrong`);
  return wrong ? 1 : 0;
}

const code = await main(process.argv.slice(2));
process.exit(code);