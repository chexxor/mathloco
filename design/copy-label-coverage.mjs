#!/usr/bin/env node
// copy-label-coverage.mjs — how much of what the site COMMUNICATES sits outside the copy index's floor.
//
//   node design/copy-label-coverage.mjs            # the numbers, printed
//   node design/copy-label-coverage.mjs --json     # the same as a record (stdout only, nothing written)
//   node design/copy-label-coverage.mjs --only=/chat
//
// WHY THIS EXISTS. `scripts/check-copy-index.mjs` fails when a shipped BODY SENTENCE maps to no intent. Its
// floor is design/copy-reading.mjs's sentence filter: five words or more, ends in . ! or ?, starts with a
// capital, a quote or a digit. Everything else a reader sees is invisible to it — topic titles, bucket
// headings, date lines, "2 more dates", nav labels, captions. That floor was proved blind on 2026-12-01:
// the artifact with all 31 drafted /chat glosses painted ran check:copy-index to PASS with 0 findings,
// because 0 of the 31 lines read as a sentence (design/grill/gloss-shape-check.mjs, D537). D537 closed that
// one hole by making a drafted row name the doc its copy lives in. This probe measures the REST of the
// blind spot, so the gate question that follows has a number in front of it instead of a vibe.
//
// Two questions, and no others:
//   1. Of the words a built page paints in its body, how many does the floor actually see?
//   2. Of the body units outside the floor, how many are already claimed by a row (a needle, a declared
//      fragment, or a drafted gloss label), and how many carry a fact no row knows about?
//
// HONESTY LIMITS, stated where a reader will hit them. (a) "Carries a fact" is a KEYWORD read, not an
// understanding: schedule = a digit with a day/month/time shape, place = a venue or city word, count = a
// bare number, action = a join/chat/subscribe/rsvp word, name = the club's own name. The probe prints every
// unit it classifies so a human can argue with each one; it never asserts that an unclaimed unit matters.
// (b) A unit can be a fragment of a sentence the floor already sees ("Matheapolis" inside a sentence that
// names it). Overlap is reported, not hidden. (c) It is a PROBE, not a gate (D269): it prints and exits 0.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { distState } from './dist-fresh.mjs';
import { copyPages, norm } from './copy-reading.mjs';
import { localDay } from './dist-pages.mjs';
import { derive, draftedLines } from './copy-index.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.env.ROOT ?? join(HERE, '..');
const DIST = process.env.DIST || join(ROOT, 'dist/client');

// Furniture a reader never reads as a claim: the skip link, the arrow glyph, the sr-only tail every
// external link carries, a bare status code. Counted apart so the number quoted anywhere is FACTS outside
// the floor, not markup noise.
const FURNITURE = /^(skip to content|404|\u2192|\u2190|\u00b7|,? ?opens in a new tab)$/i;
const VENUE_WORDS = ['coffee', 'bakery', 'brewery', 'shop', 'cafe', 'café', 'table', 'tw cities', 'twin cities', 'minneapolis', 'saint paul', 'st paul', 'minnesota', 'mn'];
const ACTION_WORDS = ['join', 'chat', 'discord', 'rsvp', 'sign up', 'subscribe', 'come', 'attend', 'meet', 'email', 'newsletter', 'follow', 'share'];
const SCHEDULE_RE = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b|\b\d{1,2}(:\d\d)?\s*(am|pm|–|-)\s*\d{1,2}(:\d\d)?\s*(am|pm)\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b|\b\d{1,2}\s+(st|nd|rd|th)\b|\b(tonight|today|tomorrow|next week|last week|more dates|more meetups)\b/i;
const COUNT_RE = /^\d+\b|^\d+\s+\w+$/;

function factKind(text) {
  const t = norm(text);
  if (VENUE_WORDS.some((w) => t.includes(w))) return 'place';
  if (SCHEDULE_RE.test(t)) return 'schedule';
  if (ACTION_WORDS.some((w) => t.includes(w))) return 'action';
  if (COUNT_RE.test(t)) return 'count';
  if (/matheapolis/.test(t)) return 'name';
  return 'other';
}

/** FURNITURE = markup a reader does not read. FACT = it names a when, a where, a how-many or a who.
 *  LABEL = a heading or title that frames a section without stating a fact in itself. */
function unitClass(text) {
  if (FURNITURE.test(text.trim())) return 'furniture';
  const kind = factKind(text);
  return kind === 'other' ? 'label' : 'fact';
}

const state = distState(ROOT);
if (!state.present) { console.log('no dist/ on disk — run npm run build first.'); process.exit(1); }
if (!state.fresh && !state.allowed) {
  console.log(`REFUSED: dist/ is stale (${state.built.path} vs input ${state.input.path}). Run npm run build, or GATE_ALLOW_STALE=1.`);
  process.exit(1);
}

const only = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || null;
const pages = copyPages(DIST).filter((p) => !only || p.route === only);
if (!pages.length) { console.log(`no built pages matched under ${DIST}`); process.exit(1); }
const d = derive({ dist: DIST, root: ROOT });
const rows = d.rows;
// draftedLines reads the AUTHORED row - that is where draftedIn lives; the derived row carries only the
// count of lines it found.
const authored = d.authored.intents;

// Which units are claimed, by what. Deterministic substring tests on normalised text - no fuzzy match.
const needles = rows.map((r) => ({ id: r.id, n: norm(r.intent), intent: r.intent })).filter((r) => r.n);
const fragRows = rows.flatMap((r) => (r.fragments ?? []).map((f) => ({ id: r.id, n: norm(f) })).filter((f) => f.n));
// Drafted gloss labels: the topic titles MS63 would paint glosses under. A shipped title with drafted,
// unsigned gloss copy beside it is the standing case the D537 fix was written for.
const draftedLabels = authored.flatMap((r) => draftedLines(r, ROOT).map((l) => ({ id: r.id, n: norm(l.label) })));

function claimFor(text) {
  const n = norm(text);
  if (!n) return [];
  const out = [];
  for (const r of needles) {
    if (n.length >= 8 && r.n.length >= 8 && (n.includes(r.n) || r.n.includes(n))) out.push(`${r.id}(intent-text)`);
  }
  for (const f of fragRows) if (f.n.length >= 3 && n.includes(f.n)) out.push(`${f.id}(fragment)`);
  for (const l of draftedLabels) if (l.n.length >= 3 && n.includes(l.n)) out.push(`${l.id}(drafted-label)`);
  return [...new Set(out)];
}

const report = pages.map((p) => {
  const bodyUnits = [];
  for (const t of p.headings) bodyUnits.push({ kind: 'heading', text: t });   // copy-reading already flattens headings to strings
  for (const s of p.notProse) {
    if (s.why === 'nav-chrome' || s.why === 'exit-band') continue;
    bodyUnits.push({ kind: s.why, text: s.text, section: s.section });
  }
  for (const a of p.anchors) {
    if (a.zone === 'body' && a.label) bodyUnits.push({ kind: 'anchor-label', text: a.label, section: a.section });
  }
  const seen = new Set();
  const units = [];
  for (const u of bodyUnits) {
    const k = norm(u.text);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    units.push({ ...u, words: u.text.split(/\s+/).filter(Boolean).length, claims: claimFor(u.text), fact: factKind(u.text), cls: unitClass(u.text) });
  }
  // Fragments are not facts: the artifact splits one visible line across tags, so "Sat", "Dec", "5" and
  // "Saturday, Dec 5 at" are four units stating one when. Grouped by the section they sit in, so the
  // headline number counts meaning rather than markup.
  const groups = {};
  for (const u of units) {
    if (u.cls !== 'fact') continue;
    const k = u.section || '(no heading above it)';
    (groups[k] ??= []).push(u);
  }
  const factGroupList = Object.entries(groups).map(([section, g]) => ({ section, texts: g.map((u) => u.text), kinds: [...new Set(g.map((u) => u.fact))], unclaimed: g.filter((u) => !u.claims.length) }));
  const proseWords = p.prose.reduce((n, s) => n + s.text.split(/\s+/).filter(Boolean).length, 0);
  const labelWords = units.reduce((n, u) => n + u.words, 0);
  return {
    route: p.route,
    proseUnits: p.prose.length,
    proseWords,
    outsideUnits: units.length,
    outsideWords: labelWords,
    outsideByKind: units.reduce((a, u) => { a[u.kind] = (a[u.kind] ?? 0) + 1; return a; }, {}),
    factGroupList,
    factGroups: factGroupList.filter((g) => g.unclaimed.length).length,
    factUnits: units.filter((u) => u.cls === 'fact').length,
    factWords: units.filter((u) => u.cls === 'fact').reduce((n, u) => n + u.words, 0),
    factByKind: units.filter((u) => u.cls === 'fact').reduce((a, u) => { a[u.fact] = (a[u.fact] ?? 0) + 1; return a; }, {}),
    unclaimedFacts: units.filter((u) => u.cls === 'fact' && !u.claims.length),
    unclaimed: units.filter((u) => !u.claims.length),
    unclaimedWords: units.filter((u) => !u.claims.length).reduce((n, u) => n + u.words, 0),
    units,
  };
});

const totals = report.reduce((a, r) => ({
  routes: a.routes + 1,
  proseUnits: a.proseUnits + r.proseUnits,
  proseWords: a.proseWords + r.proseWords,
  outsideUnits: a.outsideUnits + r.outsideUnits,
  outsideWords: a.outsideWords + r.outsideWords,
  unclaimedUnits: a.unclaimedUnits + r.unclaimed.length,
  unclaimedWords: a.unclaimedWords + r.unclaimedWords,
  factUnits: a.factUnits + r.factUnits,
  factWords: a.factWords + r.factWords,
  unclaimedFacts: a.unclaimedFacts + r.unclaimedFacts.length,
  factGroups: a.factGroups + r.factGroups,
}), { routes: 0, proseUnits: 0, proseWords: 0, outsideUnits: 0, outsideWords: 0, unclaimedUnits: 0, unclaimedWords: 0, factUnits: 0, factWords: 0, unclaimedFacts: 0, factGroups: 0 });

const record = {
  measuredAt: localDay(),
  instrument: 'design/copy-label-coverage.mjs',
  artifact: DIST.startsWith(ROOT + '/') ? DIST.slice(ROOT.length + 1) : DIST,
  floor: 'design/copy-reading.mjs: >=5 words, ends . ! or ?, starts capital/quote/digit; nav chrome and exit band excluded',
  index: { intents: d.rows.length, bodySentences: d.totals.bodySentences, claimed: d.totals.claimed, unclaimed: d.unclaimed.length },
  totals,
  pages: report,
};

if (process.argv.includes('--json')) { console.log(JSON.stringify(record, null, 1)); process.exit(0); }

console.log(`copy label coverage — ${DIST}, measured ${record.measuredAt} by design/copy-label-coverage.mjs (dist fresh: ${state.fresh})`);
console.log(`the index floor sees ${totals.proseUnits} body sentences (${totals.proseWords} words); the pages paint ${totals.outsideUnits} more body units outside it (${totals.outsideWords} words).`);
console.log(`of those, ${totals.factUnits} state a fact (a when, a where, a how-many, a who) in ${totals.factWords} words; ${totals.unclaimedFacts} of them are claimed by NO row - no needle, no declared fragment, no drafted gloss label.`);
console.log(`(${totals.unclaimedUnits} units in total are unclaimed, headings, titles and link furniture included.)`);
console.log(`grouped by the section they sit in, those ${totals.unclaimedFacts} fragments are ${totals.factGroups} fact groups a reader sees as one line each.\n`);
for (const r of report) {
  const share = r.proseWords + r.outsideWords ? (100 * r.proseWords / (r.proseWords + r.outsideWords)).toFixed(0) : '0';
  console.log(`${r.route} — floor sees ${r.proseUnits} sentences / ${r.proseWords} words (${share}% of the page's body words); outside: ${r.outsideUnits} units / ${r.outsideWords} words, ${r.factUnits} facts ${JSON.stringify(r.factByKind)}`);
  if (!r.unclaimedFacts.length) { console.log('  every fact outside the floor is claimed by a row'); continue; }
  for (const g of r.factGroupList) {
    if (!g.unclaimed.length) continue;
    console.log(`  UNCLAIMED [${g.kinds.join('/')}] ${g.section}: ${g.texts.map((t) => `"${t}"`).join(' + ')}`);
  }
}

// What MS63 would put outside the floor: the drafted gloss lines, counted before any of them is signed.
for (const r of authored) {
  const lines = draftedLines(r, ROOT);
  if (!lines.length) continue;
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  const shape = lines.filter((l) => /^["'“0-9A-Z(]/.test(l.text) && /[.!?]$/.test(l.text.trim())).length;
  console.log(`\ndrafted copy in row ${r.id} (${r.draftedIn} §${r.draftedSection}): ${lines.length} lines, ${words} words, ${shape} of them read as a sentence - ${lines.length - shape} would sit outside the floor if signed and painted, and check:copy-index sees them only through the draftedIn link (D537).`);
}
console.log(`\nrows carrying painted drafted copy: ${d.rows.filter((r) => r.painted.length).map((r) => `${r.id} (${r.painted.length} lines)`).join(', ') || 'none'}`);
process.exit(0);
