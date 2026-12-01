#!/usr/bin/env node
// copy-batch-price.mjs — the pixel price of the two drafted copy batches, measured on specimens.
//
//   node design/grill/copy-batch-price.mjs
//
// WHY THIS EXISTS. `docs/copy-index-plan-2026-11-30.md` §6 quotes a height delta for the 31 /chat glosses, and
// AGENTS.md's rule is that a measured number carries its date and its probe. The glosses are NOT shipped —
// D461 says nothing reaches a page as a sentence until the operator signs it — so the price cannot be taken from
// the artifact. It is taken from a **specimen**: a copy of this commit's `dist/client` with the drafted lines
// painted into the topic rows, measured with the same probe MS54 used for the buckets. Scratch copies live in
// .design/ (gitignored); nothing in dist/ is touched (D238's lesson: a measurement step must not mutate what
// gets deployed).
//
// The drafted text is read from the plan doc itself, so the number and the copy the operator signs come from
// one file. If the doc's gloss table changes, re-run this and the doc's delta row changes with it.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const DOC = 'docs/copy-index-plan-2026-11-30.md';
const SPEC = '.design/copy-batch-specimen';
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
    glosses.set(topic.replace(/\\/g, ''), gloss);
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

// Build the specimen: a copy of dist/client with each topic row gaining the gloss line, in the markup shape a
// shipped gloss would use (the row's own <li>, a second line under it).
function buildSpecimen(glosses) {
  // Rebuilt from scratch every run: a specimen that is painted twice measures the gloss twice, and a probe
  // whose number depends on whether it has been run before is not a probe.
  if (existsSync(SPEC)) rmSync(SPEC, { recursive: true, force: true });
  execFileSync('cp', ['-r', 'dist/client', SPEC]);
  const file = join(SPEC, 'chat', 'index.html');
  let html = readFileSync(file, 'utf8');
  let painted = 0;
  const missed = [];
  html = html.replace(/<li class="py-2 text-body leading-prose font-body text-ink">([^<]+)<\/li>/g, (m, topic) => {
    const g = glosses.get(topic.replace(/&#39;/g, "'").replace(/&amp;/g, '&'));
    if (!g) { missed.push(topic); return m; }
    painted++;
    return `<li class="py-2 text-body leading-prose font-body text-ink">${topic}<span class="block text-label text-ink-3 mt-1">${g}</span></li>`;
  });
  writeFileSync(file, html);
  return { painted, missed, glosses: glosses.size };
}

// The bucket-head specimen: same base copy, three lines under the three bucket headings, no topic glosses.
function buildHeadSpecimen() {
  const dir = SPEC + '-heads';
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  execFileSync('cp', ['-r', 'dist/client', dir]);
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
const built = buildSpecimen(glosses);
const heads = buildHeadSpecimen();
console.log(`specimen A (31 topic glosses): ${built.painted} rows painted of ${built.glosses} drafted; rows with no match: ${built.missed.length ? built.missed.join(', ') : 'none'}`);
console.log(`specimen B (bucket-head glosses): ${heads.painted} headings glossed; text: ${Object.values(HEAD_GLOSS).join(' | ')}`);
console.log('');
for (const w of WIDTHS) {
  const base = measure('dist/client', '/chat', w);
  for (const [label, dir] of [['A  31 topic glosses', SPEC], ['B  3 bucket-head glosses', heads.dir]]) {
    const spec = measure(dir, '/chat', w);
    if (!base || !spec) { console.log(`measurement failed at ${w} for ${label}`); continue; }
    const d = spec.pageHeight - base.pageHeight;
    console.log(`${w}px  ${label}  page ${base.pageHeight} -> ${spec.pageHeight}  (+${d} px, ${Math.round((d / base.pageHeight) * 1000) / 10}%)  rows ${base.rows} -> ${spec.rows}  list ${base.listHeight} -> ${spec.listHeight}  last row bottom ${base.lastRowBottom} -> ${spec.lastRowBottom}  rows above the 844 fold ${base.rowsAboveFold} -> ${spec.rowsAboveFold} (${base.rowsAboveFold - spec.rowsAboveFold} lost)  fold cuts after row ${base.rowsAboveFold} -> ${spec.rowsAboveFold}: ${spec.lastRowAboveFold || 'none — the fold is above the whole list'}`);
  }
  console.log('');
}
console.log('\nGates that hold the batch: check:copy-index (I48 evidence must match the shipped glosses; an unsigned gloss shipping fires drafted-copy-shipped-unsigned), check:copy-contract, check:section-scope, check:census-rows, check:thread-topics.');
