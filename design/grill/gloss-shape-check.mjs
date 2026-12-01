#!/usr/bin/env node
// gloss-shape-check.mjs — can the copy index SEE the /chat glosses, in the shape MS63 plans to paint them?
//
//   node design/grill/gloss-shape-check.mjs
//
// WHY THIS PROBE EXISTS. `npm run check:copy-index` is the gate MS63's exit criterion leans on: PLAN.md's
// MS63 row and .notes/NEXT.md both say the gate reports `drafted-copy-shipped-unsigned` the moment unsigned
// gloss copy reaches the artifact (D461). A gate that cannot see the copy it is guarding is a green light,
// not a detector - the same class as the round-7 trap the selftest is built around (a needle that never
// matched its defect). The claim has to be tested against the real shape, not against the selftest's
// synthetic sentence: the selftest plants "The club publishes a monthly newsletter." - a capital letter and
// a period. The 31 drafted glosses in docs/copy-index-plan-2026-11-30.md §6.1 are lowercase and unpunctuated,
// which is exactly the shape design/copy-reading.mjs's sentence filter throws away.
//
// WHAT IT DOES, in order:
//   1. refuses a stale dist (design/dist-fresh.mjs), so it is measuring the artifact this tree builds;
//   2. classifies every drafted gloss line against the SAME filter the index uses (design/copy-reading.mjs);
//   3. paints the 31 glosses into dist/client/chat/index.html - the shape §6.1 names: the row's own <li>, one
//      text-label line under the title - runs the real, unmodified gate on that artifact, and puts the page
//      back byte for byte;
//   4. runs the gate once more on the restored artifact as the clean control. A detector that prints nothing
//      on step 3 and nothing on step 4 is the defect this probe is looking for.
//
// It mutates dist/ and restores it. dist/ is a build output, not a tracked file, and the restore is exact.
// No browser, no network. Cost: two gate runs, ~0.1s each.
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { distState } from '../dist-fresh.mjs';
import { readCopyPage, isSentenceShape, norm } from '../copy-reading.mjs';
import { decode, pageText } from '../dist-pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const DOC = join(ROOT, 'docs/copy-index-plan-2026-11-30.md');
const GATE = join(ROOT, 'scripts/check-copy-index.mjs');
const CHAT = join(ROOT, 'dist/client/chat/index.html');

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
    out.push({ topic, gloss });
  }
  return out;
}

/** The built page writes an apostrophe as &#39; and the doc writes "F\*": matching a topic title against the
 *  artifact without decoding entities paints 27 of 31 and quietly leaves four topics glossless - the trap
 *  whoever writes MS63's patch will hit @measured 2026-12-01 by this probe. */
function unescape(s) {
  return decode(s).replace(/\\\*/g, '*');
}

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

/** Paint the glosses into the topic rows, the shape §6.1 describes. Returns the html and how many landed. */
function paint(html, glosses) {
  const byTopic = new Map(glosses.map((g) => [unescape(g.topic), g.gloss]));
  let painted = 0;
  const skipped = [];
  const out = html.replace(/<li class="py-2 text-body leading-prose font-body text-ink">([^<]+)<\/li>/g, (m, topic) => {
    const g = byTopic.get(unescape(topic));
    if (!g) { skipped.push(topic); return m; }
    painted++;
    return `<li class="py-2 text-body leading-prose font-body text-ink">${topic}<span class="block text-label text-ink-3 mt-1">${g}</span></li>`;
  });
  return { html: out, painted, skipped };
}

function runGate() {
  try {
    return { exit: 0, out: execFileSync('node', [GATE], { encoding: 'utf8' }) };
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

const glosses = draftedGlosses();
const rel = (p) => p.slice(ROOT.length + 1);

console.log(`drafted glosses in ${rel(DOC)}: ${glosses.length}`);

// 1 - how does the shared sentence filter treat each gloss line, before anything is painted?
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

const original = readFileSync(CHAT, 'utf8');
const { html, painted, skipped } = paint(original, glosses);
console.log(`glosses the probe could paint into the artifact's topic rows: ${painted} of ${glosses.length}${skipped.length ? `; rows the doc's table did not match: ${skipped.join(', ')}` : ''}`);

const pageTextOf = (h) => norm(decode(pageText(h)).replace(/<[^>]+>/g, ' '));
const beforeText = pageTextOf(original);
const afterText = pageTextOf(html);
const onPage = glosses.filter((g) => afterText.includes(norm(g.gloss))).length;
const alreadyOn = glosses.filter((g) => beforeText.includes(norm(g.gloss))).length;
const proseBefore = readCopyPage(CHAT, '/chat').prose.length;

// 2 - the real gate, on the artifact with the glosses painted, then on the restored artifact.
writeFileSync(CHAT, html);
const withGlosses = runGate();
writeFileSync(CHAT, original);
const control = runGate();

const fired = (r) => [...new Set(r.out.split('\n').filter((l) => l.trim().startsWith('- ')).map((l) => l.trim().slice(2).split(' - ')[0]))];

console.log('');
console.log(`/chat body sentences the filter sees: ${proseBefore} before the glosses, ${readCopyPage(CHAT, '/chat').prose.length} after (the file on disk is the restored one, so this is the shipped count)`);
console.log(`gloss lines physically on the painted page: ${onPage} of ${glosses.length}; on the shipped page already: ${alreadyOn}`);
console.log('');
console.log(`gate on the artifact WITH the 31 glosses painted - exit ${withGlosses.exit}:`);
for (const line of withGlosses.out.trim().split('\n')) console.log(`  ${line}`);
console.log('');
console.log(`gate on the restored artifact (the clean control) - exit ${control.exit}:`);
for (const line of control.out.trim().split('\n')) console.log(`  ${line}`);
console.log('');
const names = fired(withGlosses);
if (names.includes('drafted-copy-shipped-unsigned')) {
  console.log(`DETECTOR FIRED: the gate caught the unsigned gloss copy (${names.join(', ')}), and the control is ${control.exit === 0 ? 'clean' : `red too (${fired(control).join(', ')}) - which would mean the gate is green-lighting nothing, not detecting anything`}. Restored artifact matches the shipped one: ${readFileSync(CHAT, 'utf8') === original}.`);
} else {
  console.log(`NOT DETECTED: ${onPage} unsigned gloss lines are painted on the artifact and the gate reported ${names.length ? names.join(', ') : 'nothing at all'}. I48 is status drafted with signoff.on = null; the rule only fires on copy the index can read, and a lowercase line with no period is not that shape.`);
}
