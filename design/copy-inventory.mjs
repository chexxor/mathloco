#!/usr/bin/env node
// copy-inventory.mjs — every sentence the site SHIPS, and every sentence the data CLAIMS, in one record.
//
//   node design/copy-inventory.mjs                      # inventory the dist on disk
//   node design/copy-inventory.mjs --print              # print every sentence with its page and section
//   node design/copy-inventory.mjs --json              # dump the record to stdout (also written to disk)
//
// MS57, the first step of the intent index (operator request 2026-11-30: "catalog the copy on the website ...
// to ensure there is no duplication of intent or ideas"). Before you can decide which page an idea belongs on
// you have to know which sentences say it, and the only trustworthy list of those sentences is the one read off
// the artifact every gate already reads (D151: read the built page, not the source that made it).
//
// Two questions this answers, and no others:
//   1. Which sentences does each built page ship as prose? (`copyPages` in design/copy-reading.mjs is the one
//      definition of "a sentence this page ships"; the copy-contract gate and the intent index use the same
//      filter, so they cannot count two different sites.)
//   2. Which prose lives in src/content.json, and does it actually reach a page? A slot is a claim the data
//      makes; a slot whose text appears on no built page is copy nobody is reading — the kind of thing that
//      hides in a file a non-developer edits from a phone.
//
// It is a PROBE, not a gate (D269): it reports numbers and exits 0. The verdict lives in
// scripts/check-copy-index.mjs (MS59). The record it writes, design/copy-index/inventory.json, is tracked
// because the analysis and the plan doc cite it (design/README.md's test for a tracked file).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { distState } from './dist-fresh.mjs';
import { copyPages, norm } from './copy-reading.mjs';
import { localDay, pageText, decode } from './dist-pages.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ROOT ?? join(HERE, '..');
const DIST = process.env.DIST || join(ROOT, 'dist/client');
const OUT = process.env.OUT || join(ROOT, 'design/copy-index/inventory.json');

// Provenance fields in src/content.json are never shown to a reader; they are the file's own audit trail.
// Everything else that is a string is copy a slot claims.
const PROVENANCE_KEYS = new Set(['_about', '_override', '_sources', 'source', '_source', 'asOf', 'correction', 'note', '_note', '_rule', 'ruledBy', 'ruled']);

/** Walk a slot object, collecting every string leaf with its path. */
function slots(obj, path = '', out = []) {
  if (typeof obj === 'string') { out.push({ path, text: obj }); return out; }
  if (obj === null || obj === undefined) return out;
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) slots(obj[i], `${path}[${i}]`, out);
    return out;
  }
  if (typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) {
      if (PROVENANCE_KEYS.has(k)) continue;
      slots(v, path ? `${path}.${k}` : k, out);
    }
  }
  return out;
}

const state = distState(ROOT);
if (!state.present) {
  console.log('no dist/ on disk — run npm run build before the inventory (there is nothing to inventory).');
  process.exit(1);
}
if (!state.fresh && !state.allowed) {
  console.log(`REFUSED: dist/ is stale (newest build ${state.built.path}, newest input ${state.input.path}). Run npm run build, or set GATE_ALLOW_STALE=1 if you are deliberately inventorying a kept artifact.`);
  process.exit(1);
}

const pages = copyPages(DIST);
if (!pages.length) { console.log(`no built pages under ${DIST} — run npm run build first`); process.exit(1); }

// Every page's text, normalised once, so a content slot can be checked against the artifact it should reach.
// It goes through the SAME reading the sentence list uses: dist-pages' `pageText` blanks comments, script,
// style and head at the same length, then `decode` resolves the entities the artifact writes (@measured
// 2026-11-30: a slot whose only difference from the page was a typographic apostrophe read as "does not ship").
const pageTexts = pages.map((p) => norm(decode(pageText(readFileSync(p.file, 'utf8'))).replace(/<[^>]+>/g, ' ')));

const content = JSON.parse(readFileSync(join(ROOT, 'src/content.json'), 'utf8'));
const contentSlots = slots(content).map((s) => {
  const n = norm(s.text);
  const on = pageTexts.map((t, i) => (n && t.includes(n)) ? pages[i].route : null).filter(Boolean);
  return { path: s.path, text: s.text, words: s.text.split(/\s+/).filter(Boolean).length, ships: on.length > 0, on: on };
});

const perPage = pages.map((p) => {
  const bySection = {};
  for (const s of p.prose) bySection[s.section] = (bySection[s.section] ?? 0) + 1;
  return {
    route: p.route,
    bytes: p.bytes,
    sections: p.headings.length,
    prose: p.prose.length,
    words: p.prose.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0),
    sentences: p.prose.map((s) => ({ section: s.section, text: s.text, words: s.text.split(/\s+/).filter(Boolean).length })),
    notProse: p.notProse.map((s) => ({ why: s.why, section: s.section, text: s.text })),
    chrome: p.chrome,
    anchors: p.anchors.length,
    bySection,
  };
});

const record = {
  measuredAt: localDay(),
  instrument: 'design/copy-inventory.mjs',
  artifact: DIST.startsWith(ROOT + '/') ? DIST.slice(ROOT.length + 1) : DIST,
  distFresh: state.fresh,
  pages: perPage,
  totals: {
    routes: pages.length,
    proseSentences: perPage.reduce((n, p) => n + p.prose, 0),
    proseWords: perPage.reduce((n, p) => n + p.words, 0),
    nonProseBodyStrings: perPage.reduce((n, p) => n + p.notProse.length, 0),
    chromeSentences: perPage.reduce((n, p) => n + p.chrome.length, 0),
    anchors: perPage.reduce((n, p) => n + p.anchors.length, 0),
    contentSlots: contentSlots.length,
    contentSlotsShipping: contentSlots.filter((s) => s.ships).length,
    contentSlotsOnNoPage: contentSlots.filter((s) => !s.ships).length,
  },
  contentSlots,
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(record, null, 1)}\n`);

console.log(`copy inventory — ${DIST}, measured ${record.measuredAt} by design/copy-inventory.mjs (dist fresh: ${state.fresh})`);
for (const p of perPage) {
  console.log(`\n${p.route} — ${p.prose} shipped sentence(s), ${p.words} words, ${p.sections} section(s), ${p.notProse.length} body strings that are not sentences, ${p.chrome.length} chrome sentence(s), ${p.anchors.length} anchors`);
  for (const [section, n] of Object.entries(p.bySection)) console.log(`  [${section}] ${n}`);
}
console.log(`\ntotals: ${record.totals.routes} routes · ${record.totals.proseSentences} prose sentences · ${record.totals.proseWords} words · ${record.totals.contentSlots} content slots (${record.totals.contentSlotsShipping} ship, ${record.totals.contentSlotsOnNoPage} reach no page)`);

if (contentSlots.filter((s) => !s.ships).length) {
  console.log('\nslots the data claims but no built page shows:');
  for (const s of contentSlots.filter((x) => !x.ships)) console.log(`  ${s.path} — "${s.text.slice(0, 90)}"${s.text.length > 90 ? '…' : ''}`);
}

if (process.argv.includes('--print')) {
  for (const p of perPage) {
    console.log(`\n=== ${p.route} ===`);
    for (const s of p.sentences) console.log(`  [${s.section}] ${s.text}`);
    for (const s of p.notProse) console.log(`  (not a sentence: ${s.why}) [${s.section}] ${s.text}`);
  }
}
if (process.argv.includes('--json')) console.log(JSON.stringify(record, null, 1));

console.log(`\nrecord written to ${OUT.startsWith(ROOT + '/') ? OUT.slice(ROOT.length + 1) : OUT}`);
process.exit(0);
