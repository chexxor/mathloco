#!/usr/bin/env node
// gloss-shape-check.mjs — does the copy index SEE the 31 /chat glosses, in the shape the site actually ships them?
//
//   node design/grill/gloss-shape-check.mjs
//
// WHY THIS PROBE EXISTS. `npm run check:copy-index` is the gate MS63's exit criterion leans on: PLAN.md's MS63
// row says the gate reports `drafted-copy-shipped-unsigned` the moment gloss copy reaches the artifact without a
// sign-off (D461). A gate that cannot see the copy it is guarding is a green light, not a detector - the same
// class as the round-7 trap the selftest is built around (a needle that never matched its defect). The claim has
// to be tested against the shape the page really has, not against the selftest's synthetic sentence: the selftest
// plants "The club publishes a monthly newsletter." - a capital letter and a period. The 31 glosses in
// docs/copy-index-plan-2026-11-30.md §6.1 are lowercase and unpunctuated, which is exactly the shape
// design/copy-reading.mjs's sentence filter throws away.
//
// WHAT CHANGED WHEN MS63 SHIPPED. Before **S147** the glosses were not on the page, so the probe painted them
// into `dist/client/chat/index.html`, ran the gate, and restored the file byte for byte. They are shipped now
// (the operator accepted the batch on 2026-12-01, **D539**), so there is nothing to paint and the restore path
// no longer proves anything. Two things are measured instead:
//   1. how many of the doc's drafted lines the artifact carries (it should be all 31); and
//   2. whether the detector still fires on THAT artifact when the sign-off is removed - done on a scratch copy
//      of the tree (.design/detector-root, gitignored) so the probe never touches a file the deploy ships
//      (D238: a measurement step must not mutate what gets deployed).
// A probe that reports 31 lines on the page and 0 findings from the gate is the defect this file looks for.
//
// Cost: two gate runs, ~0.1s each, plus one cp of the tree's readable half. No browser, no network.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { distState } from '../dist-fresh.mjs';
import { readCopyPage, isSentenceShape, norm } from '../copy-reading.mjs';
import { decode, pageText } from '../dist-pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const DOC = join(ROOT, 'docs/copy-index-plan-2026-11-30.md');
const GATE = join(ROOT, 'scripts/check-copy-index.mjs');
const CHAT = join(ROOT, 'dist/client/chat/index.html');
const SCRATCH = join(ROOT, '.design/detector-root');

/** The drafted glosses, read from their one home: the §6.1 table in the plan doc. */
function draftedGlosses() {
  const doc = readFileSync(DOC, 'utf8');
  const start = doc.indexOf('### 6.1');
  if (start < 0) throw new Error('§6.1 is not in docs/copy-index-plan-2026-11-30.md - the probe reads the drafted glosses from there');
  const end = doc.indexOf('### 6.2', start);
  const section = doc.slice(start, end < 0 ? doc.length : end);
  const out = [];
  for (const line of section.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/);
    if (!m) continue;
    const [topic, gloss] = [m[1], m[2]];
    if (/^Topic$/.test(topic) || /^-+$/.test(topic)) continue;
    // A markdown escape is not part of the copy: the doc writes F\* so the asterisk cannot open an italic run,
    // the page prints F*. Comparing them raw makes one of the 31 look unshipped.
    out.push({ topic: topic.replace(/\\([*_|])/g, '$1'), gloss: gloss.replace(/\\([*_|])/g, '$1') });
  }
  return out;
}

/** The artifact writes an apostrophe as &#39; and nothing else of the doc's markdown: decode before matching,
 *  or the join finds 27 of 31 and quietly leaves four topics glossless @measured 2026-12-01 by this probe. */
function unescape(s) {
  return decode(s).replace(/\\\*/g, '*');
}

/** The shipped shape, as src/components/ThreadArchive.astro writes it (MS63, S147). */
const GLOSS_SPAN = /<span class="block text-label text-ink-3 mt-1" data-topic-gloss>([^<]*)<\/span>/g;

/** The shape rules, quoted from copy-reading.mjs so a reader can see which rule each line failed. */
function shapeReport(text) {
  const words = text.split(/\s+/).length;
  const fails = [];
  if (words < 5) fails.push('under 5 words');
  if (!isSentenceShape({ text })) {
    fails.push(/[.!?]$/.test(text.trim()) ? 'does not start with a capital, a quote or a digit' : 'does not end with . ! or ?');
  }
  return { words, fails };
}

function runGate(root) {
  try {
    return { exit: 0, out: execFileSync('node', [GATE, `--root=${root}`], { encoding: 'utf8' }) };
  } catch (err) {
    // A non-zero exit is the detector working; capture its output either way.
    return { exit: err.status ?? 1, out: String(err.stdout ?? '') };
  }
}

const state = distState(ROOT);
if (!state.fresh && !state.allowed) {
  console.log(`REFUSED: dist/ is stale (${state.built.path} vs input ${state.input.path}). Run npm run build first.`);
  process.exit(1);
}

const rel = (p) => p.slice(ROOT.length + 1);
const glosses = draftedGlosses();

console.log(`drafted glosses in ${rel(DOC)}: ${glosses.length}`);

// 1 - how does the shared sentence filter treat each gloss line? This is why the gate needed `painted`.
let visible = 0, invisible = 0;
const reasons = {};
for (const g of glosses) {
  const r = shapeReport(g.gloss);
  if (r.fails.length === 0) visible++;
  else {
    invisible++;
    for (const f of r.fails) reasons[f] = (reasons[f] ?? 0) + 1;
  }
}
console.log(`shape of the drafted lines: ${visible} read as a sentence by design/copy-reading.mjs, ${invisible} do not`);
for (const [why, n] of Object.entries(reasons)) console.log(`  ${n} line(s) ${why}`);

// 2 - what the shipped page actually carries.
const html = readFileSync(CHAT, 'utf8');
const spans = [...html.matchAll(GLOSS_SPAN)].map((m) => unescape(m[1]));
const pageTextNorm = norm(decode(pageText(html)).replace(/<[^>]+>/g, ' '));
const onPage = glosses.filter((g) => pageTextNorm.includes(norm(g.gloss)));
const missing = glosses.filter((g) => !pageTextNorm.includes(norm(g.gloss)));
console.log(`gloss <li> spans painted by src/components/ThreadArchive.astro: ${spans.length}`);
console.log(`drafted lines the artifact carries: ${onPage.length} of ${glosses.length}${missing.length ? `; missing: ${missing.map((m) => m.topic).join(', ')}` : ''}`);
console.log(`/chat body sentences the filter sees: ${readCopyPage(CHAT, '/chat').prose.length}`);

// 3 - the detector, on the shipped shape: same artifact, same gate, sign-off removed in a scratch tree.
if (existsSync(SCRATCH)) rmSync(SCRATCH, { recursive: true, force: true });
mkdirSync(SCRATCH, { recursive: true });
for (const dir of ['design', 'scripts', 'docs', 'dist']) execFileSync('cp', ['-r', join(ROOT, dir), join(SCRATCH, dir)]);
const intentsPath = join(SCRATCH, 'design/copy-index/intents.json');
const intents = JSON.parse(readFileSync(intentsPath, 'utf8'));
const row = intents.intents.find((i) => i.id === 'I48');
if (!row) { console.log('I48 is not in design/copy-index/intents.json - the probe has nothing to un-sign'); process.exit(1); }
row.signoff = { by: 'operator', on: null };
writeFileSync(intentsPath, JSON.stringify(intents, null, 1) + '\n');

const unsigned = runGate(SCRATCH);
const control = runGate(ROOT);

const fired = (r) => [...new Set(r.out.split('\n').filter((l) => l.trim().startsWith('- ')).map((l) => l.trim().slice(2).split(' - ')[0]))];

console.log('');
console.log(`gate on the shipped artifact with I48's sign-off removed (scratch tree ${rel(SCRATCH)}) - exit ${unsigned.exit}:`);
for (const line of unsigned.out.trim().split('\n')) console.log(`  ${line}`);
console.log('');
console.log(`gate on the shipped artifact as it is (the clean control) - exit ${control.exit}:`);
for (const line of control.out.trim().split('\n')) console.log(`  ${line}`);
console.log('');
const names = fired(unsigned);
if (names.includes('drafted-copy-shipped-unsigned')) {
  console.log(`DETECTOR FIRED on the shipped shape: the gate caught the gloss copy with no sign-off (${names.join(', ')}), and the signed artifact is ${control.exit === 0 ? 'clean' : `red too (${fired(control).join(', ')}) - which would mean the gate reports the defect whether or not it is there`}.`);
} else {
  console.log(`NOT DETECTED: ${onPage.length} gloss lines are on the artifact and the gate reported ${names.length ? names.join(', ') : 'nothing at all'} with the sign-off removed. D461 is a promise the instrument cannot keep.`);
  process.exit(1);
}
