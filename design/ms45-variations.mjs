#!/usr/bin/env node
// ms45-variations.mjs — MS45 §B, four practices, every variation measured on a specimen.
//
//   node design/ms45-variations.mjs              # measure, print, write design/ms45-variations/report.json
//   node design/ms45-variations.mjs --family map # one family only
//   node design/ms45-variations.mjs --no-gates   # skip the real-gate runs (browser numbers only)
//   node design/ms45-variations.mjs --no-shots    # skip the photographs (numbers only, half the loads)
//
// THE PHOTOGRAPHS: every row is also screenshotted at 320 and 390 with the window as tall as the page that
// load measured, so the operator can LOOK at a variation instead of reading a delta (D160: a design choice is
// made by looking; S165 says "ship nothing until you choose", and a choice needs a picture). The PNGs stay in
// gitignored `.design/`; design/ms45-variations/build.mjs reads them and embeds them in the specimen, and it
// THROWS if a row's record names a shot that is not on disk - the rule rounds 21 and 22 already use.
//
// WHY THIS EXISTS (the operator's letter of 2026-12-03, **S165**, **D560**): "Draft variations for all four
// and ship nothing until you choose." A variation described in prose has no price. Every row in
// design/ms45-variations/options.mjs is plantable markup, and this probe plants it into a throwaway copy of
// this tip's `dist/client`, measures it in Firefox at 320, 390 and 1240 - the floor (D114), the phone width
// the fold probes use and the desktop width `check:render` measures - then runs the shipped gates that would
// audit it (`check:content`, `check:venue-map`, `check:ext-links`, `check:section-scope`, `check:cta-context`)
// against that copy and records the verdict they actually return.
//
// Nothing ships. `src/` is never written; the copies live in `.design/` (gitignored, D286); the machine
// record and the specimen the operator looks at are the only tracked outputs.
//
// Probe, not a gate (D269): it reports numbers and exits 0, because the verdict belongs to the operator.
// It refuses a stale dist through design/dist-fresh.mjs, for the reason that gate exists: after a branch
// switch a probe measures the page the previous branch built.
import { execFileSync } from 'node:child_process';
import { existsSync, rmSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fixtureArtifact, artifactStamp } from './emitted-routes.mjs';
import { FAMILIES } from './ms45-variations/options.mjs';

// The ruled link ceiling (R1(a), the operator's rulings letter of 2026-11-16): no page paints more than 6
// absolute URLs outside the exit band. Quoted here so the specimen's count is read against the ruling that
// produced it; design/link-ceiling.mjs is the instrument that prints the shipped figures.
const LINK_CEILING = 6;
const args = process.argv.slice(2);
const WIDTHS = [320, 390, 1240];
const HEIGHT = { 320: 844, 390: 844, 1240: 1400 };
const SCRATCH = resolve('.design/ms45-variations');
const SHOTS = resolve('.design/ms45-variations/shots');
const REPORT = resolve('design/ms45-variations/report.json');
const MEASURE = resolve('design/ms45-variations/measure.js');
const onlyFamily = args.includes('--family') ? args[args.indexOf('--family') + 1] : null;
const runGates = !args.includes('--no-gates');
const takeShots = !args.includes('--no-shots');
if (takeShots) { try { rmSync(SHOTS, { recursive: true, force: true }); } catch {} mkdirSync(SHOTS, { recursive: true }); }
const shotPath = (name, w) => resolve(SHOTS, `${name}-${w}.png`);

const DIST = resolve('dist/client');
if (!existsSync(DIST)) { console.error('no dist/client - run npm run build first'); process.exit(2); }
try {
  execFileSync('node', ['design/dist-fresh.mjs'], { stdio: 'inherit' });
} catch {
  console.error('design/dist-fresh.mjs says this dist is not the build this tree would make; measure nothing against it');
  process.exit(2);
}

const git = (cmd) => { try { return execFileSync('git', cmd, { encoding: 'utf8' }).trim(); } catch { return ''; } };

// A specimen is a fixture artifact: design/emitted-routes.mjs' fixtureArtifact() copies dist/client and
// writes the two server-rendered routes into it as files, because `/` and `/dates` have no page in dist
// (ADR-0012, D512) and a plant with no file to edit measures nothing.
function fixture(name) {
  const dir = resolve(SCRATCH, name);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  return dir;
}

// A full-page photograph of the same load the numbers came from: firefox's window is set to the page's
// own measured height, so the shot is the whole page rather than the 844px viewport. The height comes from
// the measurement, which is why this runs after it - a shot of a page nobody measured is a picture of nothing.
// Paths are stored repo-relative, not absolute: a record that names /home/... is a record only one machine
// can read, and the specimen's builder has to run on a fresh clone.
function shot(distDir, route, w, pageHeight, name) {
  const out = shotPath(name, w);
  try {
    execFileSync('node', ['design/grill/dist-measure.mjs', distDir, route, MEASURE, String(w), String(pageHeight), out],
      { stdio: 'pipe' });
    return existsSync(out) ? relative(process.cwd(), out) : null;
  } catch {
    return existsSync(out) ? relative(process.cwd(), out) : null;
  }
}

function measure(distDir, route, w) {
  const out = execFileSync('node', ['design/grill/dist-measure.mjs', distDir, route, MEASURE, String(w), String(HEIGHT[w])],
    { encoding: 'utf8', stderr: 'pipe' });
  const m = out.match(/\{[\s\S]*?"done": true\s*\}/);
  if (!m) throw new Error(`no measurement posted for ${route} at ${w} in ${distDir}`);
  return JSON.parse(m[0]);
}

// The shipped gates, run against the specimen copy rather than predicted. Each returns its exit code and
// the lines it printed, so "the gate that would hold this" is a quotation, not a claim.
function gate(script, distDir) {
  try {
    const out = execFileSync('node', [script, '--dist', distDir], { encoding: 'utf8' });
    return { exit: 0, lines: out.split('\n').filter((l) => l.trim()).slice(-2) };
  } catch (err) {
    const out = (err.stdout || '') + (err.stderr || '');
    const fails = out.split('\n').filter((l) => l.includes('FAIL')).slice(0, 6);
    return { exit: err.code ?? 1, lines: fails.length ? fails : out.split('\n').filter((l) => l.trim()).slice(-2) };
  }
}

const head = git(['rev-parse', 'HEAD']);
const dirty = git(['status', '--short', '--', '.']).split('\n').filter(Boolean);
const stamp = artifactStamp(DIST);

const routes = [...new Set(FAMILIES.flatMap((f) => f.rows.map((r) => r.route)))];
const controls = {};
const controlDir = {};
for (const route of routes) {
  controls[route] = {};
  const dir = fixture(`control-${route === '/' ? 'home' : route.slice(1)}`);
  controlDir[route] = dir;
  for (const w of WIDTHS) controls[route][w] = measure(dir, route, w);
  if (takeShots) {
    controls[route].shots = {};
    for (const w of [320, 390]) {
      const p = shot(dir, route, w, controls[route][w].pageHeight, `control-${route === '/' ? 'home' : route.slice(1)}`);
      if (!p) throw new Error(`control ${route}: no photograph at ${w} - the specimen would print a row with nothing to look at`);
      controls[route].shots[w] = p;
    }
  }
}

const rows = [];
for (const fam of FAMILIES) {
  if (onlyFamily && !fam.family.toLowerCase().includes(onlyFamily.toLowerCase())) continue;
  for (const row of fam.rows) {
    const entry = {
      id: row.id, family: fam.family, docRow: fam.docRow, name: row.name, route: row.route,
      whatItSays: row.whatItSays, decider: fam.decider, gate: fam.gate, note: row.note ?? null,
      at: {}, gates: {}, delta: {},
    };
    // `dir` is the one fixture this row's verdicts and numbers come from. Re-fixture-ing it below would
    // wipe the plant and run the gates on the unmutated copy - a FAIL then reported for the variation
    // would actually be the control's verdict.
    let dir = null;
    if (row.plant) {
      dir = fixture(row.id);
      const file = row.route === '/' ? resolve(dir, 'index.html') : resolve(dir, row.route.slice(1), 'index.html');
      const html = readFileSync(file, 'utf8');
      const after = row.plant(html, row);
      // A plant that matches nothing is a variation that prices itself as free: the same failure mode as a
      // gate whose anchor moved (D118). Fail loudly instead.
      if (after === html) throw new Error(`${row.id}: the plant matched nothing in ${file} - the shipped markup moved and the specimen would measure nothing`);
      writeFileSync(file, after);
      for (const w of WIDTHS) entry.at[w] = measure(dir, row.route, w);
      if (takeShots) {
        entry.shots = {};
        for (const w of [320, 390]) {
          const p = shot(dir, row.route, w, entry.at[w].pageHeight, row.id);
          if (!p) throw new Error(`${row.id}: no photograph at ${w} - the specimen would print a row with nothing to look at`);
          entry.shots[w] = p;
        }
      }
    } else {
      // A control row IS the shipped artifact, so its numbers are the control's numbers and its photographs
      // the control's photographs. Leaving them empty would print a row the specimen calls the baseline with
      // nothing measured on it - the same defect as a gate that reports a delta against an unmeasured zero.
      for (const w of WIDTHS) entry.at[w] = controls[row.route][w];
      entry.shots = controls[row.route].shots ?? {};
      dir = controlDir[row.route];
    }
    // The gates run on the control too, so the specimen can show the gate green on the shipped page and
    // then the verdict the same gate gives the plant - a FAIL with no green control next to it is not a price.
    if (runGates) {
      entry.gates = {
        'check:content': gate('scripts/check-content.mjs', dir),
        'check:venue-map': gate('scripts/check-venue-map.mjs', dir),
        'check:ext-links': gate('scripts/check-ext-links.mjs', dir),
        'check:section-scope': gate('scripts/check-section-scope.mjs', dir),
        'check:cta-context': gate('scripts/check-cta-context.mjs', dir),
      };
    }
    for (const w of WIDTHS) {
      const c = controls[row.route]?.[w];
      const m = entry.at[w];
      if (!c || !m) continue;
      entry.delta[w] = {
        pageHeight: m.pageHeight - c.pageHeight,
        footerHeight: m.footer && c.footer ? +(m.footer.h - c.footer.h).toFixed(1) : 0,
        navNeeded: m.nav && c.nav ? +(m.nav.needed - c.nav.needed).toFixed(1) : 0,
        navOver: m.nav ? m.nav.over : null,
        variantHeight: m.variant ? m.variant.h : null,
        firstRowHeight: m.firstRow && c.firstRow ? +(m.firstRow.h - c.firstRow.h).toFixed(1) : 0,
        absoluteAnchors: m.outsideBand - c.outsideBand,
        outsideBand: m.outsideBand,
      };
    }
    entry.ceiling = entry.at[320] ? {
      outsideBand: entry.at[320].outsideBand,
      over: entry.at[320].outsideBand - LINK_CEILING,
      verdict: entry.at[320].outsideBand > LINK_CEILING
        ? `over the ruled ceiling of ${LINK_CEILING} (R1(a), 2026-11-16): ${entry.at[320].outsideBand} absolute URLs outside the band`
        : `inside the ruled ceiling of ${LINK_CEILING}`,
    } : null;
    rows.push(entry);
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  headFull: head,
  dirtyPaths: dirty,
  artifactStamp: stamp,
  widths: WIDTHS,
  linkCeiling: LINK_CEILING,
  note: "MS45 §B variations, measured on specimens of this tip's dist/client. Nothing ships: every plant lives in a throwaway copy under .design/, and no candidate has an intent row or a copy-contract row (S141: index first, then page, then sentence).",
  controls,
  rows,
};
writeFileSync(REPORT, JSON.stringify(report, null, 2) + '\n');

console.log(`MS45 §B variations - measured on specimens of dist/client (stamp ${stamp}) at ${WIDTHS.join('/')} px, Linux native, Firefox, Node ${process.version} @measured ${report.generatedAt.slice(0, 10)} by \`node design/ms45-variations.mjs\``);
console.log(`controls: ${Object.entries(controls).map(([r, w]) => `${r} ${w[320].pageHeight} @320 / ${w[390].pageHeight} @390 / ${w[1240].pageHeight} @1240`).join('  |  ')}`);
console.log(`nav row as shipped: ${controls['/'][320].nav ? `${controls['/'][320].nav.needed} needed of ${controls['/'][320].nav.available} at 320` : 'collapsed to a Menu button at 320'}; ${controls['/'][390].nav.needed} of ${controls['/'][390].nav.available} at 390; ${controls['/'][1240].nav.needed} of ${controls['/'][1240].nav.available} at 1240`);
console.log('');
for (const fam of FAMILIES) {
  const famRows = rows.filter((r) => r.family === fam.family);
  if (!famRows.length) continue;
  console.log(`=== ${fam.family} (docs/nycresistor-practices-2026-12-03.md §2 row ${fam.docRow}) - ${fam.question}`);
  console.log(`    decides: ${fam.decider}`);
  console.log(`    gates that would hold it: ${fam.gate}`);
  for (const r of famRows) {
    console.log(`  ${r.id}  ${r.name}  [${r.route}]`);
    console.log(`      says: ${r.whatItSays}`);
    if (r.at[320]) {
      const sign = (n) => (n >= 0 ? '+' : '') + n;
      console.log(`      page ${r.at[320].pageHeight} @320 (${sign(r.delta[320].pageHeight)} px)  ${r.at[390].pageHeight} @390 (${sign(r.delta[390].pageHeight)})  ${r.at[1240].pageHeight} @1240 (${sign(r.delta[1240].pageHeight)})`);
      if (r.delta[390].footerHeight) console.log(`      closing band ${r.at[320].footer.h} px tall at 320, ${r.at[390].footer.h} at 390 (${sign(r.delta[390].footerHeight)}), ends at y${r.at[390].footer.bottom}`);
      if (r.delta[390].firstRowHeight) console.log(`      first date row ${sign(r.delta[320].firstRowHeight)} px @320, ${sign(r.delta[390].firstRowHeight)} @390, ${sign(r.delta[1240].firstRowHeight)} @1240`);
      if (r.at[390].variant) console.log(`      planted block ${r.at[320].variant.w}x${r.at[320].variant.h} px @320, ${r.at[390].variant.w}x${r.at[390].variant.h} @390, ${r.at[1240].variant.w}x${r.at[1240].variant.h} @1240`);
      if (r.at[320].nav) console.log(`      nav row needs ${r.at[320].nav.needed} of ${r.at[320].nav.available} at 320, ${r.at[390].nav.needed} of ${r.at[390].nav.available} at 390: ${r.at[320].nav.over > 0 ? `check:render's nav-fit rule FAILS at the 320 floor (over by ${r.at[320].nav.over} px)` : `fits at the floor with ${-r.at[320].nav.over} px slack`}`);
      if (r.ceiling) console.log(`      link ceiling: ${r.ceiling.verdict}`);
    }
    for (const [g, v] of Object.entries(r.gates)) {
      console.log(`      ${g} on the specimen: ${v.exit === 0 ? 'PASS' : `FAIL (exit ${v.exit})`}${v.lines.length ? ' - ' + v.lines.join(' | ') : ''}`);
    }
  }
  console.log('');
}
console.log(`machine record: ${REPORT}`);
