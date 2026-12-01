#!/usr/bin/env node
// compare-rounds.mjs — compares two fresh-reader rounds' questions on the same page, family by family.
//
//   node design/fresh-reader/compare-rounds.mjs --rounds=6,5
//
// WHY THIS EXISTS. `docs/copy-index-plan-2026-11-30.md` §6.1 said the measurement that would re-rank the two
// /chat gloss shapes was "not a ruler" but a fresh-reader round: does a gloss change what a reader ASKS, not
// how far they scroll. Round 5 read the gloss specimen; round 6 read the same page with no glosses, same
// widths, same model, same day. A question count alone is not a finding — the count has to be split into the
// families the glosses are supposed to close (a bare title's meaning) and the ones they do not (the band, the
// calendar, the summary box). This script splits them by regex and prints both, so the numbers in the doc are
// the instrument's reading, not a transcription (the same principle as report.mjs, S135/D519).
//
// It reads only the round's own pass-answer.md, the file the runner stamps with the model, the persona
// version and the question count. Nothing here mutates the artifact.
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ROOT ?? resolve(HERE, '../..');

function arg(name, dflt) {
  for (const a of process.argv.slice(2)) {
    if (a.startsWith(`--${name}=`)) return a.slice(`--${name}=`.length);
    if (a === `--${name}`) {
      const i = process.argv.indexOf(a);
      const v = process.argv[i + 1];
      if (v === undefined || v.startsWith('--')) throw new Error(`--${name} was given with no value (S135, D519)`);
      return v;
    }
  }
  return dflt;
}

/** The topic titles the artifact actually paints, read off the built page, not from a list someone typed. */
function topicTitles(dist) {
  const file = resolve(ROOT, dist, 'chat', 'index.html');
  if (!existsSync(file)) throw new Error(`${file} missing - run npm run build before comparing rounds`);
  const html = readFileSync(file, 'utf8');
  const titles = [...html.matchAll(/<li class="py-2 text-body leading-prose font-body text-ink">([^<]+)<\/li>/g)]
    .map((m) => m[1].replace(/&#39;/g, "'").toLowerCase());
  if (!titles.length) throw new Error(`no topic rows found in ${file} - the regex no longer matches the painted row`);
  return titles;
}

/** Each round's numbered questions, exactly as the runner counted them. */
function questions(round) {
  const file = resolve(ROOT, 'design/fresh-reader', `round-${round}`, 'pass-answer.md');
  if (!existsSync(file)) throw new Error(`no round ${round} record at ${file} - run capture.mjs and pass.mjs for that round first`);
  const text = readFileSync(file, 'utf8');
  const stamped = text.match(/^# questions: (\d+)/m)?.[1];
  const qs = text.split('\n').filter((l) => /^\s*\d+\.\s/.test(l));
  if (stamped && Number(stamped) !== qs.length) {
    throw new Error(`round ${round}: the file's own stamp says ${stamped} questions and the parser finds ${qs.length} - the record is inconsistent, do not compare it`);
  }
  return { qs, stamp: stamped, model: text.match(/^# model: (\S+)/m)?.[1] ?? '?', persona: text.match(/^# persona changelog version: (\d+)/m)?.[1] ?? '?' };
}

// The families. A question belongs to a family if its own words ask about that thing; families are checked in
// this order and a question lands in the first one it matches, so the totals add up to the question count.
const FAMILIES = [
  ['topic title meaning', (q, titles) => titles.some((t) => q.toLowerCase().includes(t)) || /what (does|do) (each|these|those|the) (name|title|entry|item|thread|problem|term).*mean|what does each name mean|words i have not met|do not know what/i.test(q)],
  ['is it a link', (q) => /link|click|tap|press|button/i.test(q)],
  ['live-activity evidence', (q) => /unread|recent|active|pinned|last (spoke|wrote|looked)|search box|message list/i.test(q)],
  ['schedule and place', (q) => /date|calendar|time|place|venue|address|map|meet/i.test(q)],
  ['the band and the footer', (q) => /footer|host|formerly|©|sponsor|endorse|first year/i.test(q)],
  ['what the page is', (q) => /live channel|threads|pulling on|summary|bot|noise|plate|drawing|diagram|rebuilt|copied/i.test(q)],
];

// A round label may carry a repeat suffix ("5-rep" = the second blind pass over the same material), which is
// how the round's own spread is read: two passes of the same pictures are the noise floor of the instrument.
const rounds = arg('rounds', '6,5').split(',').map((r) => r.trim());
const titles = topicTitles(process.env.DIST || 'dist/client');

console.log(`compare-rounds: ${rounds.length} rounds against ${titles.length} topic titles painted by ${process.env.DIST || 'dist/client'} @ ${new Date().toISOString()}`);
const table = {};
for (const r of rounds) {
  const { qs, stamp, model, persona } = questions(r);
  const used = new Set();
  const counts = {};
  for (const [name, test] of FAMILIES) {
    counts[name] = qs.filter((q, i) => !used.has(i) && test(q, titles)).filter(() => true).length;
    qs.forEach((q, i) => { if (!used.has(i) && test(q, titles)) used.add(i); });
  }
  counts['other'] = qs.length - used.size;
  table[r] = { total: qs.length, stamp, model, persona, counts };
}

const names = FAMILIES.map(([n]) => n).concat(['other']);
for (const r of rounds) {
  console.log(`\nround ${r}  (${table[r].total} questions, model ${table[r].model}, persona v${table[r].persona})`);
  for (const n of names) console.log(`  ${n.padEnd(22)} ${table[r].counts[n]}`);
}

if (rounds.length === 2) {
  const [a, b] = rounds;
  console.log('\ndelta (round a minus round b), by family:');
  for (const n of names) console.log(`  ${n.padEnd(22)} ${table[a].counts[n] - table[b].counts[n] >= 0 ? '+' : ''}${table[a].counts[n] - table[b].counts[n]}`);
  console.log(`  ${'total'.padEnd(22)} ${table[a].total - table[b].total >= 0 ? '+' : ''}${table[a].total - table[b].total}`);
}
console.log('\nA single pass per round is one reader, not a sample: read the direction, not the decimal. The probe prints what the records say; it does not grade them.');
