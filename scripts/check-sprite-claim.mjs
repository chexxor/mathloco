#!/usr/bin/env node
// check:sprite-claim - the platform sprite is claimed per RENDER and per GLYPH, and only where a mark is painted.
//
// Why (D297, @measured 2026-11-13 by `node design/sprite-claim.mjs --base http://localhost:4322` against a dev
// server running the tree at a50656b): the claim in `src/lib/platform-marks.mjs` was a module-level `new Set()`
// keyed on `Astro.url.pathname`. One process serves many requests, so request 1 for `/` printed the three
// `<symbol>` defs and requests 2 and 3 printed three `<use href="#pm-...">` pointing at a sprite that was never
// emitted - three empty 16px boxes, which to a class scanner is indistinguishable from a glyph.
//
// MS79 (S195, D590) added the second half of the claim: a glyph is claimed per render AND per platform, so a
// render that shipped Meetup and Facebook does not ship Discord's path data to a page that never draws it.
// That is worth 606 gzip on `/` and 583 on `/dates` @measured 2026-12-07 by `node design/platform-mark-cost.mjs`
// (Linux native, Node 24.22.1, gzip of the rendered page). The gate's rules follow: a call site must name the
// glyphs it paints, the component must honour the list it is handed, and the claim must answer "which glyph is
// still missing?" rather than "has this render emitted a sprite yet?". `/` request 2
// was 5,270 bytes smaller than request 1; `/schedule` behaved the same.
//
// Why no other gate saw it: every route in src/pages is `prerender = true`, so `dist/` is rendered exactly once
// per route and the sprite is in it by construction. `check:rsvp-page` (5c/9b/9c) and `check:render` (rule 4c)
// read built files, so a claim that goes stale on the second render of a route is invisible to them. This gate
// is the part of the check that can run in a deploy gate: it reads the claim's shape and its behaviour. The
// live double-render measurement is `design/sprite-claim.mjs`, which needs a running server and is run by hand.
//
//   node scripts/check-sprite-claim.mjs            the gate
//   node scripts/check-sprite-claim.mjs --selftest plant each defect, require each to fail
//   node scripts/check-sprite-claim.mjs --show     print the claim code the gate is reading

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const MODULE = 'src/lib/platform-marks.mjs';
const COMPONENT = 'src/components/PlatformMarks.astro';
const LAYOUT = 'src/layouts/Layout.astro';

/** Every .astro under src/ that renders the sprite, found by walking rather than by a list: a new call site
 *  cannot escape the rule by being new (D238: one home per rule, and a hand-kept list of files is a second one). */
function spriteCallSites(dir = 'src') {
  const out = [];
  for (const entry of readdirSync(root + dir, { withFileTypes: true })) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      out.push(...spriteCallSites(rel));
    } else if (entry.name.endsWith('.astro')) {
      const text = readFileSync(root + rel, 'utf8');
      if (text.includes('<PlatformMarks')) out.push({ path: rel, text });
    }
  }
  return out;
}

/** Read the claim code out of the module so `--show` and the finding text can quote it. */
function claimCode(moduleSrc) {
  const i = moduleSrc.indexOf('spriteClaims');
  return i === -1 ? '' : moduleSrc.slice(i, moduleSrc.indexOf('}', moduleSrc.indexOf('function spriteFor', i)) + 1);
}

/** Import a source string as an ES module: the plantings are exercised by the same code path as the real file,
 *  without writing a file to disk. Node supports data: URL ESM imports (verified here, node 24.22.1). */
async function importSource(src) {
  return import('data:text/javascript,' + encodeURIComponent(src));
}

/** Pure verdict over the data the gate reads. The selftest plants by mutating this data, never the tree. */
function verdict(data) {
  const { moduleSrc, sites, layoutText, componentSrc } = data;
  const fail = [];

  // 1. The claim must be keyed on an object that lives exactly as long as one render.
  if (!/new Weak(Set|Map)\(/.test(moduleSrc)) {
    fail.push(
      `${MODULE}: the sprite claim is not keyed on a render-scoped object (no WeakSet/WeakMap) - a claim keyed on a ` +
      `path or a counter is answered once per process, so every request after the first renders <use> refs with no ` +
      `sprite behind them (D297). Key it on Astro.locals in a WeakSet.`
    );
  }

  // 2. Every call site passes the render, not the path, and never emits the sprite without asking.
  for (const site of sites) {
    const calls = site.text.match(/spriteFor\(([^)]*)\)/g) || [];
    if (!calls.length) {
      fail.push(
        `${site.path}: renders <PlatformMarks> without asking spriteFor for it - the sprite ships on every render of ` +
        `that page whether or not it is needed (D294: /chat would pay +2,201 gzip, 41.3% of the page, for glyphs it never paints).`
      );
      continue;
    }
    for (const call of calls) {
      const arg = call.slice('spriteFor('.length, -1).trim();
      if (/pathname|\.url|\bpath\b/.test(arg)) {
        fail.push(
          `${site.path}: ${call} claims the sprite by path, not by render - the first request for a path wins the claim ` +
          `and every later request paints marks with no sprite (D297). Pass Astro.locals.`
        );
      }
    }
  }

  // 3. The layout is not the emitter: it wraps pages that paint no mark.
  if (/<PlatformMarks/.test(layoutText)) {
    fail.push(
      `${LAYOUT}: emits <PlatformMarks> for every page, so a page painting no mark ships the glyph bytes anyway ` +
      `(D294 - the component that paints the platform glyph claims the sprite, not the shell around it).`
    );
  }

  // 4. (MS79, S195, D590) A call site that emits the sprite names the glyphs it paints, and only emits when that
  //    list is non-empty. An unguarded emit or a missing prop ships the whole table: 606 gzip on `/` and 583 on
  //    `/dates` @measured 2026-12-07 by `node design/platform-mark-cost.mjs` for a glyph no page draws.
  for (const site of sites) {
    for (const call of site.text.match(/<PlatformMarks[^>]*>/g) || []) {
      if (!/platforms=\{[^}]*\}/.test(call)) {
        fail.push(
          `${site.path}: ${call} emits the sprite with no platforms prop, so every glyph in the table ships on a ` +
          `render that draws at most two of them (MS79, S195, D590). Pass the list spriteFor returned.`
        );
      }
    }
    if (!/\w+\.length\s*>\s*0\s*&&\s*<PlatformMarks/.test(site.text)) {
      fail.push(
        `${site.path}: <PlatformMarks> is not behind a guard that COMPARES the glyph list - either the emit is ` +
        `unguarded, or it is guarded by a bare \`.length &&\`, which paints a literal 0 in the markup when the ` +
        `list is empty (S216, D612; the shape check:falsy-render also fails). spriteFor returns [] once a render ` +
        `has shipped every glyph it needs, and an unguarded emit ships an empty sprite (or the whole table when ` +
        `the prop is missing) (D294, MS79).`
      );
    }
  }

  // 5. The component honours the list it is handed: it filters the table, and it emits nothing when the filter is
  //    empty. Either half undone turns a trimmed call site back into a full sprite.
  if (!/MARKS\.filter/.test(componentSrc)) {
    fail.push(`${COMPONENT}: emits every glyph in MARKS regardless of the platforms prop, which makes every call ` +
      `site's trim a comment rather than a byte fact (MS79, S195, D590).`);
  }
  if (!/marks\.length\s*>\s*0\s*&&/.test(componentSrc)) {
    fail.push(`${COMPONENT}: emits the sprite element even when the filtered list is empty, or guards the emit with ` +
      `a bare \`.length &&\` that paints 0 where the sprite should have been silent (D294; S216, D612).`);
  }

  // 6. Behaviour, not shape: make the claim answer, twice, and answer it per glyph.
  const mod = data.mod;
  if (!mod || typeof mod.spriteFor !== 'function') {
    fail.push(`${MODULE}: spriteFor is not exported, so no component can claim a sprite.`);
    return fail;
  }
  const first = { url: { pathname: '/' } };
  const second = { url: { pathname: '/' } };
  if (!mod.spriteFor(first, ['Meetup', 'Facebook']).length) {
    fail.push(`${MODULE}: spriteFor returns nothing for a render that has shipped nothing - the first mark on a page would paint a glyph with no symbol behind it (D297).`);
  }
  if (mod.spriteFor(first, ['Meetup']).length) {
    fail.push(`${MODULE}: spriteFor returns a glyph this render has already shipped - one render defines <symbol id="pm-meetup"> twice (D294).`);
  }
  if (!mod.spriteFor(first, ['Discord']).length) {
    fail.push(`${MODULE}: spriteFor returns nothing for a glyph this render has not shipped - the second component needing a mark emits no sprite, so its <use> resolves to nothing (D297, MS79).`);
  }
  if (mod.spriteFor(first).length) {
    fail.push(`${MODULE}: spriteFor returns the whole table for a render that has already emitted every glyph - one render emits two sprites, i.e. two sets of the same ids.`);
  }
  if (!mod.spriteFor(second).length) {
    fail.push(
      `${MODULE}: spriteFor says no to a different render object with the same pathname - the claim is keyed on the path, ` +
      `so the second request to a route paints marks with no sprite (D297).`
    );
  }
  if (!mod.spriteFor(undefined).length) {
    fail.push(`${MODULE}: spriteFor says no with nothing to key on - with no render object the safe answer is to emit the sprite, not to drop it.`);
  }

  return fail;
}

async function readData() {
  const moduleSrc = readFileSync(root + MODULE, 'utf8');
  return {
    moduleSrc,
    componentSrc: readFileSync(root + COMPONENT, 'utf8'),
    sites: spriteCallSites(),
    layoutText: existsSync(root + LAYOUT) ? readFileSync(root + LAYOUT, 'utf8') : '',
    mod: await importSource(moduleSrc),
  };
}

async function runGate() {
  const fail = verdict(await readData());
  if (fail.length) {
    console.error(`check:sprite-claim: ${fail.length} problem(s)`);
    for (const f of fail) console.error('  - ' + f);
    return 1;
  }
  console.log(
    'check:sprite-claim: ok - the claim is a WeakMap keyed on Astro.locals holding the glyphs THIS render shipped; ' +
    'every call site names its platforms and guards the emit; PlatformMarks filters the table and prints nothing ' +
    'for an empty list; the layout never emits; behaviour: a glyph ships once per render, a render that has not ' +
    'shipped it gets it, and a render with no object to key on errs toward emitting'
  );
  return 0;
}

// Each planting is a mutation of the data the gate reads, and the gate must NAME it.
// Each planting is a mutation of the data the gate reads, and the gate must NAME it. The anchors are the bytes the
// claim has right now: a planting whose anchor string no longer exists is a detector that quietly stopped
// detecting (D265 - the MS47 guard change made the old `spriteFor(Astro.locals) && <PlatformMarks />` anchor dead
// in exactly this file, and the selftest reported 6/6 while testing nothing).
const PLANTINGS = [
  ['claim keyed on the path instead of the render', (d) => ({
    ...d,
    moduleSrc: d.moduleSrc
      .replace('const spriteClaims = new WeakMap();', 'const spriteClaims = new Map();')
      .replace('let shipped = spriteClaims.get(locals);', 'const key = String(locals?.url?.pathname || ""); let shipped = spriteClaims.get(key);')
      .replace('spriteClaims.set(locals, shipped);', 'spriteClaims.set(key, shipped);'),
  })],
  ['claim is a process counter, so it never releases', (d) => ({
    ...d,
    moduleSrc: d.moduleSrc
      .replace('const spriteClaims = new WeakMap();', 'let spriteCount = 0;')
      .replace('let shipped = spriteClaims.get(locals);\n  if (!shipped) {\n    shipped = new Set();\n    spriteClaims.set(locals, shipped);\n  }', 'let shipped = spriteCount++ ? new Set(MARKED_PLATFORMS) : new Set();'),
  })],
  ['claim never says no - one sprite per cluster', (d) => ({
    ...d,
    moduleSrc: d.moduleSrc
      .replace('const missing = wanted.filter((p) => !shipped.has(p));', 'const missing = wanted; // the claim is never consulted'),
  })],
  ['claim keys on the render but not on the glyph: once a sprite ships, nothing else does', (d) => ({
    ...d,
    moduleSrc: d.moduleSrc
      .replace('const missing = wanted.filter((p) => !shipped.has(p));', 'const missing = shipped.size ? [] : wanted;'),
  })],
  ['call site passes the path', (d) => ({
    ...d,
    sites: d.sites.map((s) => ({ path: s.path, text: s.text.replace(/spriteFor\(Astro\.locals,/, 'spriteFor(Astro.url.pathname,') })),
  })],
  ['sprite emitted by a component that never asks for it', (d) => ({
    ...d,
    sites: d.sites.map((s) => ({ path: s.path, text: s.text.replace(/spriteFor\(Astro\.locals, markPlatforms\((?:exits|standing)\)/g, '[]') })),
  })],
  ['emit unguarded - the glyph list is not checked before the sprite is printed', (d) => ({
    ...d,
    sites: d.sites.map((s) => ({ path: s.path, text: s.text.replace(/\w+\.length(?:\s*>\s*0)?\s*&&\s*<PlatformMarks/, '<PlatformMarks') })),
  })],
  ['guard tests the number instead of comparing it - the emit paints a 0', (d) => ({
    ...d,
    sites: d.sites.map((s) => ({ path: s.path, text: s.text.replace(/(\w+)\.length\s*>\s*0\s*&&\s*<PlatformMarks/g, '$1.length && <PlatformMarks') })),
  })],
  ['call site emits the sprite without naming the glyphs it paints', (d) => ({
    ...d,
    sites: d.sites.map((s) => ({ path: s.path, text: s.text.replace(/ platforms=\{(?:sprite|standingSprite)\}/, '') })),
  })],
  ['component ignores the list it is handed', (d) => ({
    ...d,
    componentSrc: d.componentSrc.replace('MARKS.filter((m) => wanted.includes(m.platform.toLowerCase()))', 'MARKS'),
  })],
  ['component prints the sprite even when nothing needs a glyph', (d) => ({
    ...d,
    componentSrc: d.componentSrc.replace('marks.length > 0 && (\n  <svg class="hidden" aria-hidden="true">', '<svg class="hidden" aria-hidden="true">'),
  })],
  ['sprite moved into the layout', (d) => ({ ...d, layoutText: d.layoutText + '\n<PlatformMarks platforms={["Meetup"]} />\n' })],
];

async function runSelftest() {
  const base = await readData();
  if (verdict(base).length) {
    console.error('check:sprite-claim:selftest: the real tree already fails the gate - fix it before trusting the selftest');
    for (const f of verdict(base)) console.error('  - ' + f);
    return 1;
  }
  let caught = 0;
  for (const [label, mutate] of PLANTINGS) {
    const planted = mutate(base);
    // The planted module has to be re-imported for the behaviour half of the verdict to see it.
    planted.mod = await importSource(planted.moduleSrc).catch(() => null);
    const fail = verdict(planted);
    if (fail.length) {
      caught++;
      console.log(`  caught: ${label} -> ${fail[0]}`);
    } else {
      console.error(`  NOT caught: ${label}`);
    }
  }
  if (caught !== PLANTINGS.length) {
    console.error(`check:sprite-claim:selftest: ${caught}/${PLANTINGS.length} plantings caught - the gate is blind to ${PLANTINGS.length - caught} defect classes.`);
    return 1;
  }
  console.log(`check:sprite-claim:selftest: ok - ${caught} plantings caught, control clean`);
  return 0;
}

if (process.argv.includes('--selftest')) process.exit(await runSelftest());
if (process.argv.includes('--show')) {
  console.log(claimCode(readFileSync(root + MODULE, 'utf8')));
  process.exit(0);
}
process.exit(await runGate());
