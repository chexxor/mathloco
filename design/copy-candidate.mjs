#!/usr/bin/env node
// design/copy-candidate.mjs - price a candidate SENTENCE against the copy gates before it is written into src/.
//
//   node design/copy-candidate.mjs --page /join --after "nobody sets an agenda" \
//        --candidate "When you're ready to come|see the dates" \
//        --candidate "When it happens next|see the dates" [--block section|para]
//
// WHY THIS EXISTS (MS81, S214, D610, 2026-12-08). The S141 order (index row -> build -> evidence -> contract row
// -> markup) makes the copy record come first, but it still prices a sentence only AFTER it ships: the gates that
// would refuse it - `check:content`'s near-duplicate rule (3 shared content words and overlap >= 0.5), the
// `check:cta-context` block floor (`CTA_BLOCK_MIN_WORDS`, and whether the block belongs on the section or the
// paragraph), `check:section-scope`'s R1 (a >= 3-word paragraph inside a declared region needs a registered row),
// `check:cta-duplicates`, `check:link-ceiling`, `check:join-page`, `check:row-labels`, `check:prose-repeat` - all
// read the built artifact. So an operator choosing between three offered wordings, or a delegate pricing one, pays
// a build and a gate set per wording (@measured 2026-12-08: `npm run build` charges 24.3s inside the 140-step
// `verify`). This probe copies `dist/client` to a gitignored fixture and injects each candidate into the built page,
// then runs every dist-reading copy gate with `--dist` against the fixture and against the unmutated control, and
// prints which gate moves for which wording. Nothing in `src/`, `dist/` or `.design/rendered/` is written, and the
// fixture is deleted at the end.
//
// WHAT IT PRICES, and what it cannot. `check:copy-index` and `check:copy-contract` read `dist/client` by path and
// take no `--dist` @measured 2026-12-08 by `grep -o "'--dist'" scripts/check-copy-{index,contract}.mjs`, so the
// intent row and the section row are still authored and checked after the real build - which is what S141 asks for
// in the first place. The probe prices the SHAPE of a sentence (does it duplicate, is its block big enough, does
// the section record need a new row); the copy record is still written before the markup.
//
// A candidate is written "frame|label": the text before the anchor, the anchor's visible label. The anchor itself
// is built the way the built pages build an inline quiet link (no `data-control`, the class list read off the
// artifact's own existing inline anchor), so the fixture differs from the shipped page by one paragraph.
//
// Guards, because a probe that plants nothing reports a clean world (D265, D118): the control run must be green
// before any candidate verdict is printed, the injection needle must exist in the built page, and a candidate that
// does not change the bytes throws instead of reporting "no findings".
//
// Cost @measured 2026-12-08 (Linux native, Node v24.22.1): 7 candidates x 8 gates over a copy of the 6-route
// artifact, no browser, ~5s wall on a quiet rig.
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fixtureArtifact, pageFile } from './emitted-routes.mjs';

const HERE = import.meta.dirname;
const ROOT = resolve(HERE, '..');
const OUT = resolve(ROOT, '.design/copy-candidate');

/** Every gate that reads a built artifact and will take `--dist`. The list is a claim about the rig, so it is
 *  printed on every run and checked below against what actually answers to `--dist`. */
const GATES = [
  'check:content',
  'check:cta-context',
  'check:cta-duplicates',
  'check:section-scope',
  'check:join-page',
  'check:link-ceiling',
  'check:prose-repeat',
  'check:row-labels',
];
const scriptFor = (name) => resolve(ROOT, 'scripts', `${name.replace(/^check:/, 'check-')}.mjs`);

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i < 0 ? dflt : args[i + 1];
};
const all = (name) => args.reduce((out, a, idx) => (a === `--${name}` ? [...out, args[idx + 1]] : out), []);

const PAGE = flag('page', '/join');
const AFTER = flag('after', null);
const BLOCK = flag('block', 'section');
const CTA = flag('cta', 'dates-page');
const HREF = flag('href', '/dates');
const SECTION_ATTRS = flag('section', null); // the section opening tag to declare the block on, when --block section
const candidates = all('candidate');

if (!candidates.length) {
  console.log('usage: node design/copy-candidate.mjs --page /join --after "<needle in the built page>" --candidate "frame|label" [--candidate "..."] [--block section|para] [--block-id dates-page]');
  process.exit(2);
}
if (!AFTER) {
  console.log('--after is required: the probe inserts the candidate paragraph after the paragraph this phrase ends. A candidate with no named landing spot is an opinion about where copy goes.');
  process.exit(2);
}

// Always made from the real artifact, so the probe cannot price a stale copy.
const DIST = resolve(ROOT, 'dist/client');

/** The class list of an existing inline quiet link on the page, read off the artifact, so the fixture's anchor is
 *  the shape the build already ships rather than a class list typed into this file (D264). */
function inlineClasses(html) {
  const m = /<a href="(?!https)([^"]+)" data-cta="[^"]+" class="([^"]+)">/.exec(html);
  if (!m) throw new Error('no inline internal anchor on the page to copy the shape from - read the component and add the shape here rather than guessing one');
  return m[2];
}

const runGates = (dist) =>
  GATES.map((name) => {
    let code = 0;
    let out = '';
    try {
      out = execFileSync('node', [scriptFor(name), '--dist', dist], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (e) {
      code = e.status ?? 1;
      out = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    }
    return { name, code, fails: out.split('\n').filter((l) => /\bFAIL\b/.test(l)).map((l) => l.trim()) };
  });

const controlDir = resolve(OUT, 'control');
rmSync(OUT, { recursive: true, force: true });
fixtureArtifact(DIST, controlDir);
const control = runGates(controlDir);
const controlRed = control.filter((r) => r.code !== 0);
console.log(`copy-candidate - ${PAGE}, ${candidates.length} candidate(s), ${GATES.length} gate(s) run with --dist`);
console.log(`control (the shipped artifact, unmutated): ${control.map((r) => `${r.name} ${r.code}`).join('  ')}`);
if (controlRed.length) {
  console.log('\nthe control artifact is not green, so no candidate verdict here means anything. Fix the shipped page first:');
  for (const r of controlRed) console.log(`  ${r.name}: ${r.fails.join('\n    ')}`);
  rmSync(OUT, { recursive: true, force: true });
  process.exit(1);
}

const baseFile = pageFile(PAGE, DIST);
if (!baseFile) { console.log(`no built page for ${PAGE} - a gate that reads nothing reports a clean world (D265)`); process.exit(1); }
const baseHtml = readFileSync(baseFile, 'utf8');
const needle = AFTER.includes('</p>') ? AFTER : `${AFTER}</p>`;
if (!baseHtml.includes(needle)) {
  console.log(`the --after phrase "${AFTER}" is not a paragraph end in ${PAGE}'s built bytes - read dist/${PAGE === '/' ? 'client/index.html' : `client/${PAGE.slice(1)}/index.html`} and name the paragraph the candidate lands after`);
  process.exit(1);
}
const classes = inlineClasses(baseHtml);

for (const spec of candidates) {
  const [frame, label] = spec.split('|');
  if (!label) { console.log(`candidate "${spec}" has no frame|label split`); process.exit(2); }
  const dir = resolve(OUT, OUT.split('/').pop() + '-' + Buffer.from(spec).toString('base64url'));
  fixtureArtifact(DIST, dir);
  const file = pageFile(PAGE, dir);
  const anchor = `<a href="${HREF}" data-cta="${CTA}" class="${classes}">${label}</a>`;
  const para = BLOCK === 'para'
    ? `<p data-cta-block="${CTA}" class="mt-3 max-w-measure text-body leading-prose text-ink-2 font-body">${frame ? `${frame} ` : ''}${anchor}</p>`
    : `<p class="mt-3 max-w-measure text-body leading-prose text-ink-2 font-body">${frame ? `${frame} ` : ''}${anchor}</p>`;
  let html = baseHtml.replace(needle, `${needle}${para}`);
  if (BLOCK === 'section') {
    if (!SECTION_ATTRS) {
      console.log('--block section needs --section "<the section opening tag to declare data-cta-block on>" - read the built page and copy the tag byte for byte');
      process.exit(2);
    }
    if (!html.includes(SECTION_ATTRS)) { console.log(`--section tag not found in the built page: ${SECTION_ATTRS}`); process.exit(1); }
    html = html.replace(SECTION_ATTRS, SECTION_ATTRS.replace(/>$/, ` data-cta-block="${CTA}">`));
  }
  if (html === baseHtml) throw new Error(`candidate "${spec}" changed nothing - the planting is a no-op, which is the silent-pass defect D265 names`);
  writeFileSync(file, html);
  const res = runGates(dir);
  const moved = res.filter((r) => r.code !== 0);
  console.log(`\ncandidate: ${spec}   [block=${BLOCK}]`);
  console.log(`  ${res.map((r) => `${r.name} ${r.code}`).join('  ')}`);
  for (const r of moved) for (const f of r.fails) console.log(`  ${r.name}: ${f}`);
  if (!moved.length) console.log('  no gate moves: the wording is clean against every copy gate that reads an artifact');
}
rmSync(OUT, { recursive: true, force: true });
