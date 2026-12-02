#!/usr/bin/env node
// copy-batch-price.mjs — the pixel price of the /chat gloss batch, measured before and after on the artifact.
//
//   node design/grill/copy-batch-price.mjs
//
// WHY THIS EXISTS. `docs/copy-index-plan-2026-11-30.md` §6.1 quotes a height delta for the 31 /chat glosses, and
// AGENTS.md's rule is that a measured number carries its date and its probe. Before **S147** the glosses were
// not shipped, so the price had to come from a painted specimen. They are shipped now (the operator accepted the
// batch on 2026-12-01, **D539**), so "before" is no longer a guess: the probe takes the shipped `dist/client`,
// strips the `[data-topic-gloss]` spans out of a scratch copy, and measures the two pages side by side in the
// same browser run at the same widths. That is the before/after the MS63 exit criterion asks for, and it is
// measured on the bytes the deploy actually ships rather than on an approximation of them.
//
// The rejected alternative (one gloss per bucket heading instead of one per topic) is still priced, from the
// same stripped base, so the two options are compared against the identical starting page.
//
// The gloss text is read from the plan doc itself, so the number and the copy the index audits come from one
// file; the probe also reports how many of those lines the shipped artifact actually carries. Scratch copies
// live in .design/ (gitignored); nothing in dist/ is touched (D238's lesson: a measurement step must not mutate
// what gets deployed).
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const DOC = 'docs/copy-index-plan-2026-11-30.md';
const SPEC = '.design/copy-batch-specimen';
const BASE = '.design/copy-batch-base';
const WIDTHS = [390, 1240];

function readGlosses() {
  if (!existsSync(DOC)) { console.log(`no ${DOC} - nothing to price`); process.exit(1); }
  const doc = readFileSync(DOC, 'utf8');
  const section = doc.split('### 6.1')[1]?.split('### 6.2')[0] ?? '';
  const glosses = new Map();
  for (const line of section.split('\n')) {
    const m = line.match(/^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*$/);
    if (!m) continue;
    const topic = m[1].trim(), gloss = m[2].trim();
    if (topic === 'Topic' || gloss === 'Gloss' || /^-+$/.test(topic) || /^-+$/.test(gloss)) continue;
    // The artifact paints `Gambler&#39;s ruin` and the doc writes the character; markdown escapes a literal
    // `*` as `\*`. Both name the same topic, so the key is normalised before the join.
    // The gloss text carries the same markdown escapes as the topic: the doc writes `F\*`, the artifact paints
    // `F*`. Normalising only the key made the shipped page read as "30 of 31" @measured 2026-12-02.
    glosses.set(topic.replace(/\\/g, ''), gloss.replace(/\\/g, ''));
  }
  return glosses;
}

// The alternative MS61 §6.1 names but never priced: ONE gloss per bucket heading instead of one per topic.
// Specimen text, not signed copy (D461): the words exist to make the line wrap the way a real one would, and the
// probe prints them so a reader can see what was measured. The headings are read off the artifact, so the lines
// land on the three buckets the build actually paints, whatever they are called.
const HEAD_GLOSS = {
  'open-problems': 'Questions the club picks up in a session and comes back to.',
  'ideas-reading': 'Topics members read together, from papers and books.',
  'tools-and-communities': 'Languages, proof assistants and groups members work with.',
};

// The "before" page: the shipped artifact with every [data-topic-gloss] span removed, in a scratch copy, so the
// delta is the gloss batch itself and nothing else. Rebuilt from scratch every run: a base measured twice from
// a copy that has already been stripped is still the same page, but a probe whose number depends on whether it
// has been run before is not a probe.
function buildStrippedBase() {
  if (existsSync(BASE)) rmSync(BASE, { recursive: true, force: true });
  execFileSync('cp', ['-r', 'dist/client', BASE]);
  const file = join(BASE, 'chat', 'index.html');
  const html = readFileSync(file, 'utf8');
  const stripped = html.replace(/\s*<span class="block text-label text-ink-3 mt-1" data-topic-gloss>[^<]*<\/span>/g, '');
  const removed = (html.match(/data-topic-gloss/g) || []).length;
  writeFileSync(file, stripped);
  return { removed, remaining: (stripped.match(/data-topic-gloss/g) || []).length };
}

// How many of the doc's drafted lines the shipped artifact actually carries, entity-decoded the way the index
// decodes them (the page writes `Gambler&#39;s`, the doc writes `Gambler's`) @measured 2026-12-01.
function shippedGlosses(glosses) {
  const html = readFileSync('dist/client/chat/index.html', 'utf8');
  const onPage = [...html.matchAll(/<span class="block text-label text-ink-3 mt-1" data-topic-gloss>([^<]*)<\/span>/g)].map((m) => m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&').replace(/\\/g, ''));
  const missing = [...glosses.values()].filter((g) => !onPage.includes(g));
  return { painted: onPage.length, missing };
}

// The rejected alternative: three lines under the three bucket headings, built on the SAME stripped base so the
// two options are measured from the identical starting page.
function buildHeadSpecimen() {
  const dir = SPEC + '-heads';
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  execFileSync('cp', ['-r', BASE, dir]);
  const file = join(dir, 'chat', 'index.html');
  let html = readFileSync(file, 'utf8');
  let painted = 0;
  html = html.replace(/<div class="flex flex-wrap items-baseline gap-4 mb-2">([\s\S]*?)<\/div>/g, (m, inner) => {
    const key = (inner.match(/data-thread-group="([^"]+)"/) || inner.match(/thread-group-([a-z-]+)/) || [])[1];
    const g = HEAD_GLOSS[key];
    if (!g) return m;
    painted++;
    return `<div class="flex flex-wrap items-baseline gap-4 mb-2">${inner}</div><p class="text-label text-ink-3 mb-2">${g}</p>`;
  });
  writeFileSync(file, html);
  return { dir, painted };
}

// The measure script run inside the browser: page height, the y of the last topic row, and the row count.
const MEASURE = '.design/copy-batch-measure.js';
writeFileSync(MEASURE, `(() => {
  const h = (el) => (el ? Math.round(el.getBoundingClientRect().height * 10) / 10 : 0);
  const rows = [...document.querySelectorAll('#threads li')];
  const last = rows[rows.length - 1];
  const payload = {
    vw: innerWidth,
    pageHeight: document.body.scrollHeight,
    sectionHeight: h(document.querySelector('#threads')),
    listHeight: Math.round(rows.reduce((n, r) => n + h(r), 0) * 10) / 10,
    rows: rows.length,
    lastRowBottom: last ? Math.round(last.getBoundingClientRect().bottom) : 0,
    rowsBelowFold: rows.filter((r) => r.getBoundingClientRect().bottom > 844).length,
    rowsAboveFold: rows.filter((r) => r.getBoundingClientRect().bottom <= 844).length,
    // Which row the fold cuts. A page-height delta that lands entirely below the fold is scroll distance a
    // reader was already scrolling; a delta that pushes rows past the fold is a real loss of first screen.
    lastRowAboveFold: rows.filter((r) => r.getBoundingClientRect().bottom <= 844).length ? rows.filter((r) => r.getBoundingClientRect().bottom <= 844).pop().textContent.trim() : '',
  };
  fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify({ ...payload, done: true }) }).catch(() => {});
})();`);

function measure(distDir, route, w) {
  const out = execFileSync('node', ['design/grill/dist-measure.mjs', distDir, route, MEASURE, String(w), '844'], { encoding: 'utf8' });
  const m = out.match(/\{[\s\S]*?"done": true\s*\}/);
  return m ? JSON.parse(m[0]) : null;
}

const glosses = readGlosses();
const on = shippedGlosses(glosses);
const stripped = buildStrippedBase();
const heads = buildHeadSpecimen();
console.log(`shipped /chat carries ${on.painted} of ${glosses.size} gloss lines from ${DOC} §6.1${on.missing.length ? `; missing: ${on.missing.join(' | ')}` : ''}`);
console.log(`"before" page: ${BASE} with ${stripped.removed} gloss spans stripped (${stripped.remaining} left - a base that still carries a gloss would price the batch twice); the doc's table is read with its markdown escapes removed, so F\* matches the page's F*`);
console.log(`specimen B (bucket-head glosses, the option the operator did not take): ${heads.painted} headings glossed; text: ${Object.values(HEAD_GLOSS).join(' | ')}`);
console.log('');
for (const w of WIDTHS) {
  const before = measure(BASE, '/chat', w);
  const after = measure('dist/client', '/chat', w);
  const alt = measure(heads.dir, '/chat', w);
  if (!before || !after) { console.log(`${w}px  measurement failed`); continue; }
  const line = (label, m) => `${w}px  ${label}  page ${m.pageHeight}  rows ${m.rows}  list ${m.listHeight}  last row bottom ${m.lastRowBottom}  rows above the 844 fold ${m.rowsAboveFold}  fold cuts after row ${m.rowsAboveFold}: ${m.lastRowAboveFold || 'none — the fold is above the whole list'}`;
  const d = (m) => m.pageHeight - before.pageHeight;
  const rows = (m) => (m.rowsAboveFold >= before.rowsAboveFold ? 'no fold-visible rows lost' : `${before.rowsAboveFold - m.rowsAboveFold} lost`);
  console.log(line('A  shipped: 31 topic glosses', after) + `  vs base +${d(after)} px (${Math.round((d(after) / before.pageHeight) * 1000) / 10}%, ${rows(after)})`);
  if (alt) console.log(line('B  3 bucket-head glosses', alt) + `  vs base +${d(alt)} px (${Math.round((d(alt) / before.pageHeight) * 1000) / 10}%, ${rows(alt)})`);
  console.log(line('   base: no glosses at all', before));
  console.log('');
}
console.log('\nGates that hold the batch: check:copy-index (I48 evidence must match the shipped glosses; an unsigned gloss shipping fires drafted-copy-shipped-unsigned), check:copy-contract, check:section-scope, check:census-rows, check:thread-topics.');
