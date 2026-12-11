#!/usr/bin/env node
/**
 * check:thread-groups — every `/chat` topic sits under the heading of the bucket the record puts it in.
 *
 *   npm run check:thread-groups                # the artifact as it ships
 *   npm run check:thread-groups:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-thread-groups.mjs --dist dist/client
 *
 * Why this gate exists (MS54, S139, D522). Thirty-one topics under one h2 read as a wall: round 4's fresh readers
 * asked how the list is organised (Q15, Q22), and the operator ratified three buckets on 2026-11-30 in answer to
 * the letter D465 asked for. A grouping drawn in markup is a grouping nothing checks — delete a heading, move a
 * row, invent a category the club never ratified, and every other gate stays green (D173). So the buckets live in
 * `data/thread-groups.json`, `src/lib/thread-groups.mjs` derives them, the component prints what the module
 * returns, and this gate re-derives the same groups from the data rather than from the page it is auditing
 * (D238's rule: a gate that reads the page's own claim about itself proves nothing). Three readers, one definition.
 *
 * What it fails on, each named with the fix:
 *   FAIL groups-missing                no `[data-thread-groups]` wrapper at all — the archive is back to one flat list
 *   FAIL topic-outside-group           a topic row painted inside the wrapper with no bucket heading above it
 *   FAIL group-heading-missing         a bucket with no `data-thread-heading`, so the group is an unnamed pile
 *   FAIL group-name-unratified         a heading naming a bucket `data/thread-groups.json` does not define
 *   FAIL group-order-unratified        the buckets printed in an order the record does not declare
 *   FAIL group-membership-mismatch     the topics under a heading are not the topics the record puts in that bucket
 *   FAIL group-count-wrong             the label's "N threads" disagrees with `data-thread-count` and the rows
 *   FAIL group-empty                   a headed bucket with no rows in it
 *   FAIL topic-painted-twice           the same topic row appears under more than one heading
 *   FAIL ratification-unstated         the record names no ratifier or no date (D465: the buckets are the operator's)
 *   FAIL topic-without-bucket          a signed, published topic the record places in no bucket
 *   FAIL bucket-names-an-unpublished   a bucket lists a topic id that is not in the published archive
 *   FAIL topic-in-two-buckets          the same topic id is placed in more than one bucket
 *
 * Deliberately NOT enforced: that there are three buckets. The number of buckets is the operator's ruling and can
 * move with the archive; what is invariant is that every published topic has exactly one home, and that the page
 * shows the home the data names.
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
// The archive is read with readFileSync, not imported: a plain `node` process cannot import JSON (MS42, D264).
// The grouping itself is derived by the module the page runs, so the gate never keeps a second memory of it.
import { readThreads } from '../src/lib/threads.mjs';
import { threadGroups, bucketVocabulary, placedIds } from '../src/lib/thread-groups.mjs';
import { pageFile, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const THREADS = resolve(argOne('--threads', 'data/discord-threads.json'));
const GROUPS = resolve(argOne('--groups', 'data/thread-groups.json'));
const SCRATCH = resolve('.design/tmp-thread-groups-selftest');

/** The subtree of a `<div>`, depth counted on `div` only — the walk `check:row-groups` and `check:cta-duplicates`
 *  use for a block they must read whole (D467). */
const subtree = (html, startIdx) => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(/<(\/?)div\b[^>]*>/g)) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index + m[0].length);
  }
  return html.slice(startIdx);
};

/** Astro emits `&#39;` for an apostrophe in a topic; the record holds the plain character. Both sides are decoded
 *  before they are compared, or a topic with an apostrophe never matches its own row. */
const decode = (s) => s.replace(/&#x27;|&#39;|&apos;/g, "'").replace(/&#34;|&quot;/g, '"').replace(/&amp;/g, '&').trim();

/** Pure verdict over one page's HTML plus what the data says it should paint. */
const verdict = (html, route, expected, vocab, ratification) => {
  const fails = [];
  const names = vocab.map((v) => v.name);

  // The record, checked before the page. A grouping nobody ratified is not a grouping (D465).
  if (!ratification.by || !ratification.on) {
    fails.push({ rule: 'ratification-unstated', detail: `${route}: data/thread-groups.json names no ratifier or date; the buckets are the operator's ruling (D465), and a grouping nobody stood behind is a delegate guess` });
  }

  const wrapperIdx = html.indexOf('<div data-thread-groups>');
  if (wrapperIdx < 0) {
    const rows = [...html.matchAll(/<li\b/g)].length;
    if (rows) {
      fails.push({ rule: 'groups-missing', detail: `${route}: ${rows} list row(s) painted with no [data-thread-groups] wrapper — MS54's grouping has been flattened back into one list` });
    }
    return fails;
  }
  const wrapper = subtree(html, wrapperIdx);

  const groupStarts = [...wrapper.matchAll(/<div\b[^>]*data-thread-group="([^"]+)"[^>]*data-thread-count="(\d+)"/g)];
  if (!groupStarts.length) {
    fails.push({ rule: 'groups-missing', detail: `${route}: [data-thread-groups] is painted and names no bucket` });
    return fails;
  }

  const spans = groupStarts.map((m, i) => ({
    slug: m[1],
    count: Number(m[2]),
    from: m.index,
    to: i + 1 < groupStarts.length ? groupStarts[i + 1].index : wrapper.length,
    text: subtree(wrapper, m.index),
  }));

  // Every topic row the wrapper paints, and whether a bucket heading is above it.
  for (const r of [...wrapper.matchAll(/<li\b/g)]) {
    if (!spans.some((s) => r.index >= s.from && r.index < s.to)) {
      fails.push({ rule: 'topic-outside-group', detail: `${route}: a topic row is painted inside [data-thread-groups] with no bucket heading above it — in the archive, in no category` });
    }
  }

  const painted = spans.map((s) => {
    const heading = /<h\d\b[^>]*data-thread-heading="([^"]*)"/.exec(s.text);
    // A topic row is the <li> and the text that opens it. Since MS63 a row can carry a nested gloss line
    // (`<li ...>title<span data-topic-gloss>gloss</span></li>`), so the old `([^<]+)</li>` read 0 rows on the
    // shipped page and every bucket looked empty @measured 2026-12-02 by this gate. Taking the text between the
    // opening tag and the first nested tag is the shape the component writes and keeps the count honest: the
    // title is the row, the gloss is a line under it (S147).
    const topics = [...s.text.matchAll(/<li\b[^>]*>([^<]+)/g)].map((m) => decode(m[1].trim()));
    return { slug: s.slug, count: s.count, label: heading ? decode(heading[1]) : null, topics };
  });

  for (const p of painted) {
    if (p.slug === 'ungrouped') {
      // The fallback block is deliberately UNHEADED. Giving a topic the record has not placed a heading would
      // invent a category nobody ratified (D465), so the loud signal is topic-without-bucket from the record
      // side; here the only invariant is that the block counts the rows it actually paints.
      if (p.count !== p.topics.length) {
        fails.push({ rule: 'group-count-wrong', detail: `${route}: the ungrouped fallback declares data-thread-count="${p.count}" and paints ${p.topics.length} topic row(s)` });
      }
      continue;
    }
    if (!p.label) {
      fails.push({ rule: 'group-heading-missing', detail: `${route}: bucket "${p.slug}" has no data-thread-heading; a group of topics nobody has named (MS54's whole point)` });
      continue;
    }
    if (!names.includes(p.label)) {
      fails.push({ rule: 'group-name-unratified', detail: `${route}: bucket heading "${p.label}" is not in the ratified vocabulary (${names.join(', ')}); the record defines the buckets, so a heading the record does not name cannot reach a page` });
    }
    if (p.topics.length === 0) {
      fails.push({ rule: 'group-empty', detail: `${route}: bucket "${p.label}" is headed and holds no topics` });
    }
    if (p.count !== p.topics.length) {
      fails.push({ rule: 'group-count-wrong', detail: `${route}: bucket "${p.label}" declares data-thread-count="${p.count}" and paints ${p.topics.length} topic row(s)` });
    }
  }

  const paintedOrder = painted.map((p) => p.slug);
  const wantedOrder = expected.map((e) => e.slug);
  if (paintedOrder.join(' ') !== wantedOrder.join(' ')) {
    fails.push({ rule: 'group-order-unratified', detail: `${route}: the buckets are printed as ${paintedOrder.join(', ')} but data/thread-groups.json declares ${wantedOrder.join(', ')}; the order is declared so the archive reads the same on every visit` });
  }

  // Membership is keyed on the heading the reader sees, not on the attribute: swap two headings and the rows under
  // a label belong to a different bucket, which is the defect even though every handle still reads correctly.
  for (const want of expected) {
    const got = painted.find((p) => p.label === want.name);
    if (!got) continue;
    if (got.topics.join('\u0001') !== want.topics.map((t) => t.topic).join('\u0001')) {
      const extra = got.topics.filter((t) => !want.topics.some((w) => w.topic === t))[0];
      fails.push({ rule: 'group-membership-mismatch', detail: `${route}: the heading "${want.name}" prints ${got.topics.length} topic(s), not the ${want.topics.length} the record places in it (first topic under it that does not belong: ${extra ?? '(a bucket with no rows)'} )` });
    }
  }

  const paintedTopics = painted.flatMap((p) => p.topics);
  const dupes = paintedTopics.filter((t, i) => paintedTopics.indexOf(t) !== i);
  if (dupes.length) {
    fails.push({ rule: 'topic-painted-twice', detail: `${route}: "${dupes[0]}" is printed under ${dupes.length + 1} headings; a topic with two homes has no home a reader can find, and the count beside every heading in the section is now wrong by one` });
  }
  const missing = expected.flatMap((e) => e.topics.map((t) => t.topic)).filter((t) => !paintedTopics.includes(t));
  if (missing.length) {
    fails.push({ rule: 'topic-without-bucket', detail: `${route}: ${missing.length} signed topic(s) the record places in no bucket (${missing.slice(0, 3).join(', ')}); a topic a human signed publishes (D461), so it renders ungrouped and this gate says so loudly` });
  }

  return fails;
};

/** The record-side findings, derivable without a page at all. */
const recordFindings = (doc, rec) => {
  const fails = [];
  const g = threadGroups(doc, rec);
  const published = new Set(g.groups.flatMap((grp) => grp.topics.map((t) => t.id)));
  const seen = new Set();
  for (const id of placedIds(rec)) {
    if (seen.has(id)) fails.push({ rule: 'topic-in-two-buckets', detail: `topic ${id} is placed in more than one bucket; a topic with two homes has no home a reader can find` });
    seen.add(id);
  }
  for (const b of rec?.buckets ?? []) {
    for (const id of b.topics ?? []) {
      if (!published.has(id)) fails.push({ rule: 'bucket-names-an-unpublished-topic', detail: `bucket "${b.name}" lists ${id}, which is not in the published archive (unsigned, unmerged or removed) — the heading would claim a topic the page cannot print` });
    }
  }
  if (g.ungrouped.length) {
    fails.push({ rule: 'topic-without-bucket', detail: `${g.ungrouped.length} published topic(s) are in no bucket (${g.ungrouped.slice(0, 3).map((t) => t.topic).join(', ')}); they render last, ungrouped, rather than vanishing (D461)` });
  }
  return fails;
};

const readRecord = (path) => JSON.parse(readFileSync(path, 'utf8'));

if (!existsSync(DIST)) { console.error(`check:thread-groups: no artifact at ${DIST} — run npm run build first`); process.exit(2); }
if (!existsSync(GROUPS)) { console.error(`check:thread-groups: ${GROUPS} is missing — the buckets have no home`); process.exit(1); }

const doc = readThreads(THREADS);

if (!SELFTEST) {
  const rec = readRecord(GROUPS);
  const g = threadGroups(doc, rec);
  const file = pageFile('/chat', DIST);
  if (!file || !existsSync(file)) { console.error('check:thread-groups: /chat is neither in dist/client nor in the render snapshot — build first'); process.exit(1); }
  const fails = [...verdict(readFileSync(file, 'utf8'), '/chat', g.groups, bucketVocabulary(rec), g.ratification), ...recordFindings(doc, rec)];
  const total = g.groups.reduce((n, grp) => n + grp.topics.length, 0) + g.ungrouped.length;
  console.log(`check:thread-groups - ${g.groups.length} buckets (${g.groups.map((grp) => `${grp.name}: ${grp.topics.length}`).join(', ')}), ${g.ungrouped.length} ungrouped, ${total} published topics @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every published topic sits under the bucket the ratified record puts it in');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

/** Each planting edits a COPY of dist, never the artifact (design/README.md: a measurement step must not mutate
 *  what gets deployed). `fixtureArtifact` puts the server-rendered routes back at conventional paths so a planting
 *  has a file to edit (ADR-0012, D512). */
function plantHtml(name, mutator) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = pageFile('/chat', dir);
  if (!file) throw new Error('no /chat page in the fixture artifact — the resolver cannot plant on a route it cannot find');
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing — the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  const rec = readRecord(GROUPS);
  const g = threadGroups(doc, rec);
  return verdict(readFileSync(file, 'utf8'), '/chat', g.groups, bucketVocabulary(rec), g.ratification).map((f) => f.rule);
}

/** A record-side planting: the shipped page is audited against a mutated copy of the record, so the defect is in
 *  the data and the page is untouched. */
function plantRecord(mutator) {
  const rec = readRecord(GROUPS);
  mutator(rec);
  const g = threadGroups(doc, rec);
  return [...recordFindings(doc, rec), ...verdict(readFileSync(pageFile('/chat', DIST), 'utf8'), '/chat', g.groups, bucketVocabulary(rec), g.ratification)].map((f) => f.rule);
}

const wrapperOf = (h) => {
  const i = h.indexOf('<div data-thread-groups>');
  if (i < 0) throw new Error('the built page carries no [data-thread-groups] wrapper — MS54 has been reverted, and these plantings have nothing to edit');
  return subtree(h, i);
};

const CASES = [
  // The shipped artifact is the clean control: a green production run must be green here too (D265).
  ['control-shipped-artifact', null],
  // 1. the grouping flattened back into one list.
  ['groups-missing', (h) => h.replace('<div data-thread-groups>', '<div>')],
  // 2. a topic row inside the wrapper with no heading above it: the defect MS54 exists to catch.
  ['topic-outside-group', (h) => h.replace('<div data-thread-groups>', '<div data-thread-groups><li class="py-2 text-body leading-prose font-body text-ink">A topic with no home</li>')],
  // 3. a bucket heading deleted: a pile of topics nobody has named.
  ['group-heading-missing', (h) => h.replace(/<h3 id="thread-group-open-problems"[\s\S]*?<\/h3>/, '')],
  // 4. a heading naming a bucket the record does not define.
  ['group-name-unratified', (h) => h.replace('data-thread-heading="Problems the club is working on">Problems the club is working on', 'data-thread-heading="Book club">Book club')],
  // 5. the two bucket headings swapped: every handle still reads correctly, and the rows under a label belong to
  //    a different bucket — the defect a handle-keyed check would miss.
  ['group-membership-mismatch', (h) => {
    const sub = wrapperOf(h);
    const heads = [...sub.matchAll(/<h3\b[^>]*data-thread-heading="[^"]*"[\s\S]*?<\/h3>/g)];
    if (heads.length < 2) throw new Error(`planting group-membership-mismatch needs two buckets in the built page; this build has ${heads.length}`);
    const [A, B] = [heads[0][0], heads[1][0]];
    const swapped = sub.replace(A, '@@HEAD@@').replace(B, A).replace('@@HEAD@@', B);
    return h.replace(sub, swapped);
  }],
  // 6. the count beside a heading lies about the rows.
  ['group-count-wrong', (h) => h.replace('data-thread-count="13"', 'data-thread-count="12"')],
  // 7. an empty headed bucket, appended inside the wrapper at the end of the wrapper's own subtree (computed,
  //    not guessed from source indentation).
  ['group-empty', (h) => {
    const sub = wrapperOf(h);
    const phantom = '<div class="mt-8" data-thread-group="phantom" data-thread-count="0" aria-labelledby="thread-group-phantom"><h3 id="thread-group-phantom" class="text-lede font-bold text-ink" data-thread-heading="Tools and communities the club is learning">Ghost bucket</h3><ul class="grid grid-cols-1 gap-x-8 md:grid-cols-2"></ul></div>';
    return h.replace(sub, `${sub.slice(0, sub.lastIndexOf('</div>'))}${phantom}</div>`);
  }],
  // 8. the same topic printed under two headings: every handle still reads correctly, and the section
  //    double-counts a row a reader sees twice.
  ['topic-painted-twice', (h) => {
    const sub = wrapperOf(h);
    // Round 9 §6 (D614) stacks the topics inside one group column, so the list is single-column now; the
    // regex follows the built page's own class, and a list shape the page no longer paints would plant nothing.
    // Round-14 §4a added `id="thread-group-list-{slug}"` to the ul (the count link's :target), so the
    // anchor takes any attributes after the class — re-derived 2026-12-11 when this planting went ERROR.
    const ul = /<ul class="grid grid-cols-1 gap-x-8"[^>]*>/.exec(sub);
    if (!ul) throw new Error('planting topic-painted-twice needs a topic list in the built page');
    const dup = '<li class="py-2 text-body leading-prose font-body text-ink">Arrow\u0027s theorem and voting methods</li>';
    return h.replace(sub, sub.replace(ul[0], ul[0] + dup));
  }],
  // 9. the buckets printed in an order the record does not declare: swap two whole group blocks.
  ['group-order-unratified', (h) => {
    const sub = wrapperOf(h);
    const starts = [...sub.matchAll(/<div\b[^>]*data-thread-group="([^"]+)"[^>]*data-thread-count="(\d+)"/g)];
    if (starts.length < 2) throw new Error('planting group-order-unratified needs at least two buckets in the built page');
    const [A, B] = [subtree(sub, starts[0].index), subtree(sub, starts[1].index)];
    const swapped = sub.replace(A, '@@A@@').replace(B, A).replace('@@A@@', B);
    return h.replace(sub, swapped);
  }],
];

// The record side, planted in copies of data/thread-groups.json so the shipped page is never touched.
const RECORD_CASES = [
  ['ratification-unstated', 'ratification-unstated', (rec) => { delete rec.ratifiedBy; delete rec.ratifiedOn; }],
  ['topic-without-bucket(record)', 'topic-without-bucket', (rec) => { rec.buckets[0].topics = rec.buckets[0].topics.slice(1); }],
  ['bucket-names-an-unpublished-topic', 'bucket-names-an-unpublished-topic', (rec) => { rec.buckets[1].topics.push('thr-000000000000'); }],
  ['topic-in-two-buckets', 'topic-in-two-buckets', (rec) => { rec.buckets[1].topics.push(rec.buckets[0].topics[0]); }],
  // An empty vocabulary cannot satisfy the gate: the page still heads its topics with names the record no
  // longer defines, and every published topic is left without a home.
  ['buckets-vocabulary-empty', 'group-name-unratified', (rec) => { rec.buckets = []; }],
];

// The clean control runs first: a plant into a dirty artifact proves nothing (D265).
const controlFails = plantHtml('control-shipped-artifact', null);
if (controlFails.length) {
  console.error(`check:thread-groups:selftest: the shipped artifact is not clean (${controlFails[0].rule}) — fix the page before planting defects in it.`);
  process.exit(1);
}

let wrong = 0;
const report = (name, got, expected) => {
  const clean = expected === 'clean';
  const ok = clean ? got.length === 0 : got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${name}: expected ${clean ? 'clean' : expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
};

console.log(`check:thread-groups selftest - ${CASES.length} markup cases planted in copies of ${DIST}, ${RECORD_CASES.length} in copies of ${GROUPS}`);
for (const [expected, mutator] of CASES) {
  if (expected === 'control-shipped-artifact') { report(expected, plantHtml(expected, null), 'clean'); continue; }
  try { report(expected, plantHtml(expected, mutator), expected); }
  catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; }
}

for (const [name, expected, mutator] of RECORD_CASES) {
  report(name, plantRecord(mutator), expected);
}
report('topic-without-bucket', plantRecord((rec) => { rec.buckets[0].topics = rec.buckets[0].topics.slice(1); }), 'topic-without-bucket');
report('bucket-names-an-unpublished-topic', plantRecord((rec) => { rec.buckets[1].topics.push('thr-000000000000'); }), 'bucket-names-an-unpublished-topic');
report('topic-in-two-buckets', plantRecord((rec) => { rec.buckets[1].topics.push(rec.buckets[0].topics[0]); }), 'topic-in-two-buckets');
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length + RECORD_CASES.length} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);
