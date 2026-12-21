#!/usr/bin/env node
// check-copy-contract.mjs - every section of a built page has a contract, and the contract's reader is the page's reader.
//
//   npm run check:copy-contract                 # the built pages against design/copy-contract.json
//   npm run check:copy-contract:selftest         # plant each defect this gate exists to catch; each must go red
//   node scripts/check-copy-contract.mjs --print-sections   # which sections the build carries, and which have no row
//   node scripts/check-copy-contract.mjs --print-hollow     # the worklist: shipped sentences carrying no reader-usable fact
//   node scripts/check-copy-contract.mjs --list-rules
//
// WHY A GATE AND NOT A NOTE. The communication reviews (rounds 6, 7, 8 - docs/communication-review-round-8-2026-11-18.md
// and docs/reply-to-the-communication-review-round-8-2026-11-18.md) answered a copy letter one line item at a time:
// each line became a census row priced by an instrument, then CLOSED (re-word it) or DECLINED (a ruling holds it).
// Every detector in that loop measures the SHAPE of a sentence - its word count, whether it repeats another
// section's words (check:content's near-duplicate rule and design/copy-duplicates.json), how many anchors it
// spends (check:link-ceiling, rendered by design/link-ceiling.mjs), whether it has a source (check:content), whether it paints a date
// (check:dated-surfaces), whether an escape reaches the reader (check:escapes). None of them asks who the
// sentence is written FOR, or what a reader can DO once they have read it. So a sentence can pass every rule in
// verify while changing nothing a reader can do or believe - "Whether the room is your kind of room is not
// something a page can tell you." passes all of them, and it is the page's own states that make the site read as
// fluff. This gate is the missing detector: it fails on the CLASS, not on one line someone noticed.
//
// THE CONTRACT. A section is a function of three inputs, recorded in design/copy-contract.json: `audience`
// (which reader this section is written for), `goal` (what that reader can do, or believe, when they leave it),
// `style` (the voice register it is written in). One home, so a section's purpose is a fact the tree reads rather
// than a memory in whoever made the last line edit.
//
// WHAT IT DOES NOT DO, AND SAYS SO:
// - it does not rewrite copy. A hollow sentence is printed as a worklist; the fix is an edit to the component or
//   to the slot in src/content.json (D415: an operator-granted claim ships in a slot so the author can correct it
//   there). An invented replacement is D92's defect, not this gate's fix.
// - it does not decide the author's vision. vision.letter must exist; a letter that calls itself sent while still
//   carrying bracketed slots fails (DESIGN.md's Copy rule keeps brackets until a source exists). An UNSENT letter
//   prints and exits 0 - the ask is parked with its trigger in PLAN.md, not decided here.
// - it does not read schedule ROWS as sections. "<li data-surface=\"row\">" furniture is coupling, not copy
//   (D273: two rows printing the same sentence is one string rendered twice), so rows are counted and named and
//   never demand their own contract.
// - it does not read the nav or the exit band. Both are standing chrome on every page (D307, D407), so their copy
//   belongs to the band's own rule, not to five page contracts.
//
// ONE SECTION, TWO HEADINGS (MS77, S193, D588). A section can be titled differently depending on the state the
// page is in - the hero card says "Next meeting" and, on the day the meeting is on, "Today's meeting" - and a
// contract keyed to one literal heading makes the other state an uncontracted section, which would force an agent
// to write a second row for one section (two memories of one reader). A row may therefore carry `variants: [{section,
// state, ruling, why}]`: R3 counts a heading contracted when it matches the row's section OR one of its variants;
// R4 calls a row stale only when NEITHER its section nor any variant is printed; and a variant with no ruling or
// no named state is `section-variant-unruled` / `section-variant-state-unstated`, because a heading that appears
// only in one state is a decision, not a typo. The reader, the goal and the register stay the row's: the variant
// changes the role the heading names, not who the section is written for.
//
// The page read is design/dist-pages.mjs, the one reading every probe that asks what a page SAYS shares, so a
// section count and a sentence count cannot describe two different pages.

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onePage, builtPageFiles } from '../design/dist-pages.mjs';
import { prose, norm, rowSpans, labelSpans } from '../design/copy-reading.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = process.argv.find((a) => a.startsWith('--root='))?.slice('--root='.length) ?? join(HERE, '..');
const CONTRACT = 'design/copy-contract.json';

/** ---------- the vocabulary the record defines ---------- */

function vocabulary(record) {
  return {
    audiences: Object.keys(record?.audiences ?? {}),
    styles: Object.keys(record?.styles ?? {}),
  };
}

/** ---------- the page read: route -> sections -> prose ---------- */

// rowSpans, labelSpans and the prose filter live in design/copy-reading.mjs, which is the ONE definition of
// "a sentence this page ships" (D264). The intent index (design/copy-index.mjs, scripts/check-copy-index.mjs)
// asks the same question of the same artifact; keeping it here too would be two memories of one page.

/** One built route -> its headings, each with the body prose under it and the anchors beside that prose. */
function readPage(file, route) {
  const page = onePage(file, route);
  const rows = rowSpans(page.raw);
  const labels = labelSpans(page.text);
  const sections = new Map();
  for (const h of page.headings) {
    sections.set(h.text, { heading: h.text, row: rows.some((s) => h.at >= s.from && h.at < s.to), spans: labels, sentences: [], anchors: [] });
  }
  for (const s of page.sentences) {
    if (s.heading || s.zone !== 'body') continue;
    const sec = sections.get(s.section);
    if (!sec) continue;
    sec.sentences.push(s);
  }
  for (const a of page.anchors) {
    if (a.zone !== 'body') continue;
    const sec = sections.get(a.section);
    if (sec) sec.anchors.push(a);
  }
  return { route, file, sections: [...sections.values()] };
}

function readPages(distRoot) {
  return builtPageFiles(distRoot).map((p) => readPage(p.file, p.route));
}

/** ---------- the hollow detector: the falsifiable class ---------- */

/** The ratified nouns a reader can act on or believe: time, place, price, platform, thing to carry, action,
 *  and **a stated year** (four digits, 19xx or 20xx - the alternation is deliberately wider than "about the
 *  club", because the page is the site's and a year on it is the club's to state).
 *
 *  The year alternation landed 2026-11-19 with the operator's first-year sentence (`src/content.json`'s
 *  `pastLine` = "The club's first year was 2019.", from the vision letter's question 3). Without it the
 *  detector called that sentence hollow - a reader who learns the club started in 2019 has learned something
 *  they can use - and the alternative was raising `hollow.count` to carry a sentence the author supplied, which
 *  is the defect this floor exists to prevent. D92's own words are the reason a year is a fact and a frequency
 *  word is not: publish series names and real dates.
 *
 *  The relative durations (week/weeks/month/months) landed 2026-12-18 with round 21 §1's publication horizon
 *  (`datesAhead` = "Dates are set a few weeks ahead.", the /dates lede's second sentence). Same precedent: the
 *  sentence tells the reader the horizon the schedule is published on - a missing row is not a denial, which is
 *  a thing a reader can use - and the alternative was raising `hollow.count` to carry a sentence the deck
 *  supplied. check-cadence-claim's third backer reads the same sentence as the horizon (STATE turn-4 item 8).
 */
const FACT_RE = new RegExp([
  '\\b(19|20)\\d{2}\\b',
  '\\b(january|february|march|april|may|june|july|august|september|october|november|december|monday|tuesday|wednesday|thursday|friday|saturday|sunday|noon|midnight|morning|evening|afternoon)\\b',
  '\\b(week|weeks|month|months)\\b',
  '\\b\\d{1,2}(:\\d{2})?\\s*(am|pm)\\b',
  '\\b(minneapolis|twin cities|saint paul|coffee shop|coffee|bakery|bakeries|brewery|breweries|cafe|market|table|lounge|chat)\\b',
  '\\b(meetup|discord|facebook|booking|eventbrite)\\b',
  '\\b(free|price|cost|rent|ticket)\\b',
  '\\b(social|socials|study session|study sessions)\\b',
  '\\b(textbook|textbooks|problem set|problem sets|project|projects|question|questions|notebook|notebook|paper|papers|proof|proofs|puzzle|puzzles|lecture|talk)\\b',
  '\\b(host|hosts|member|members|people|person|crowd|turnout|attendee|attendees|someone|somebody|anyone|nobody)\\b',
  '\\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|forty|hundred)\\b',
  '\\b(walk in|walked in|come|comes|coming|bring|brings|bringing|buy|bought|ask|asks|asked|sign up|signed up|signing up|join|joins|joined|following|follow|follows|pick|pick a|picked|read|reads|reading|write|write to|wrote|call|called|turn up|turned up|work through|find a table|show up|shows up)\\b',
].join('|'), 'i');

/** A sentence whose subject is the surface itself, or the machinery that writes it. */
const SURFACE_RE = /(^|\W)(this (page|site|section|list|band|card|figure)|the page|a page|this section|the list|the band|the feed|the summary|no summary|our bot|the bot|the drawing|the drawings|the plate|the plates|the caption|the site|this site|the channel|the record|the file)(\W|$|'s)/i;

/** A sentence whose whole point is that something is missing. */
const ABSENCE_RE = /\b(no |no,|none|nothing|never|not something|no longer|there is no|we have no|without)\b/i;

// norm() and prose() are imported from design/copy-reading.mjs: the sentence filter and the signature
// normaliser are the two things the intent index must apply identically (D264).

/** Does a sentence change what a reader can do or believe? fact, path, or nothing. */
function classify(sentence, anchors) {
  if (FACT_RE.test(sentence.text)) return 'fact';
  if (anchors.some((a) => a.at >= sentence.at && a.at < sentence.until)) return 'path';
  return null;
}

/** The worklist: sentences carrying no fact and no path out, minus the ones a ruling already owns. */
function hollow(sections, ruled) {
  const hits = [];
  const matched = ruled.map(() => false);
  for (const sec of sections) {
    for (const s of prose(sec.sentences, sec.spans ?? [])) {
      if (classify(s, sec.anchors)) continue;
      const n = norm(s.text);
      let owned = false;
      for (let i = 0; i < ruled.length; i++) {
        const sig = String(ruled[i].signature ?? '').toLowerCase().trim();
        if (sig && n.includes(sig)) { owned = true; matched[i] = true; break; }
      }
      if (owned) continue;
      hits.push({ route: sec.route, section: sec.heading, sentence: s.text, why: describe(n) });
    }
  }
  const stale = [];
  for (let i = 0; i < ruled.length; i++) {
    if (!matched[i]) stale.push(ruled[i]);
  }
  return { hits, stale };
}

function describe(n) {
  const kinds = [];
  if (SURFACE_RE.test(n)) kinds.push('its subject is the surface, or the machinery that writes it');
  if (ABSENCE_RE.test(n)) kinds.push('it says something is missing');
  if (!kinds.length) kinds.push('it names no place, time, price, person, platform, thing to carry, or action');
  return kinds.join('; ');
}

/** ---------- the verdict: pure over data, so the selftest can plant ---------- */

function verdict({ record, pages, letter }) {
  const findings = [];
  const vocab = vocabulary(record);
  const rows = (record?.pages ?? []).flatMap((p) => (p.sections ?? []).map((s) => ({ ...s, route: p.route, pageAudience: p.audience })));

  // R1 - the site's one vision must be a letter that exists, before any section claims to serve it.
  if (record?.vision?.letter && !letter) {
    findings.push(`vision-letter-missing - ${record.vision.letter} is named by ${CONTRACT} and is not on disk, so every contract row's audience is the delegate's guess rather than the author's`);
  }
  if (!record?.vision?.letter) {
    findings.push(`vision-letter-unset - ${CONTRACT} carries no vision.letter, so the site has one vision nobody wrote and every section's reader is unowned`);
  }

  // R2 - a letter shipped as the author's while still carrying bracketed slots is a shipped placeholder.
  if (letter && record?.vision?.status === 'sent') {
    const open = letter.match(/\[[^\]]{3,}\]/g) ?? [];
    if (open.length) {
      findings.push(`vision-letter-shipped-while-unfilled - ${record.vision.letter} says status: sent and still carries ${open.length} bracketed slot(s): ${open.slice(0, 3).map((x) => x.replace(/\s+/g, ' ')).join(' | ')} (DESIGN.md's Copy rule keeps brackets until a source exists, so an unfilled letter cannot stand in for the author's vision)`);
    }
  }

  // A row's headings: its own section plus every variant the ruling licenses for another state of the page
  // (MS77, D588). One helper so R3 and R4 cannot disagree about what a row covers.
  const headingsOf = (r) => [r.section, ...(r.variants ?? []).map((v) => v.section)].filter((s) => String(s ?? '').trim());
  for (const page of pages) {
    const have = rows.filter((r) => r.route === page.route);
    const want = page.sections.filter((s) => !s.row);
    // R3 - a section nobody decided a reader or a goal for.
    for (const s of want) {
      if (!have.some((r) => headingsOf(r).includes(s.heading))) {
        findings.push(`section-uncontracted - ${page.route} carries the section "${s.heading}" and ${CONTRACT} has no row for it, so the copy under that heading is a line edit with no reader and no goal (write a row: audience, goal, style - or a variant on the row that owns the section, with its ruling)`);
      }
    }
    // R4 - a row whose section the build no longer makes. A variant counts: a section printed only in one state
    // is not a section the build stopped making (MS77, D588).
    for (const r of have) {
      if (!want.some((s) => headingsOf(r).includes(s.heading))) {
        findings.push(`contract-stale - ${page.route} carries no section "${r.section}" and ${CONTRACT} still has a row for it, so the contract names a page the build does not make (move or delete the row with the section)`);
      }
    }
  }

  // R5b - a state-conditional heading is a decision, so it has to say which state and which ruling (MS77, S193,
  // D588). A variant with no ruling is a heading an agent invented for a state nobody approved.
  for (const r of rows) {
    for (const v of r.variants ?? []) {
      const name = String(v.section ?? '').trim();
      if (!name) findings.push(`section-variant-unnamed - the row ${r.route} / "${r.section}" declares a variant with no heading, so the variant licenses nothing: name the heading it covers or delete the entry`);
      if (!String(v.ruling ?? '').trim()) findings.push(`section-variant-unruled - the variant "${name || '(unnamed)'}" on ${r.route} / "${r.section}" names no ruling, so a heading that prints only in one state of the page is a delegate's unrecorded guess (name the D### that decided it, D461)`);
      if (!String(v.state ?? '').trim()) findings.push(`section-variant-state-unstated - the variant "${name || '(unnamed)'}" on ${r.route} / "${r.section}" names no state, so neither a reader nor a gate can tell when the heading is supposed to appear (say the state: which clock, which row, which emptiness)`);
    }
    for (const v of r.variants ?? []) {
      const twin = rows.find((o) => o !== r && o.route === r.route && (o.variants ?? []).some((w) => w.section === v.section));
      if (twin) findings.push(`section-variant-duplicated - the heading "${v.section}" is licensed as a variant by two rows on ${r.route} ("${r.section}" and "${twin.section}"), so one heading has two contracts and no rule says which one the page is answering to (D264: one home per rule)`);
    }
  }

  // R5 - a row is a function of all three inputs, and the page has one reader unless the shift is declared.
  for (const r of rows) {
    for (const field of ['audience', 'goal', 'style']) {
      const v = r[field];
      if (!v || !String(v).trim()) {
        findings.push(`contract-field-missing - the row ${r.route} / "${r.section}" carries no ${field}, so that section is not yet a function of (text style + target audience + section goal)`);
        continue;
      }
      if (field === 'audience' && !vocab.audiences.includes(String(v))) {
        findings.push(`contract-audience-unknown - the row ${r.route} / "${r.section}" names the reader "${v}", which ${CONTRACT}'s audiences vocabulary does not define (define the reader, or the row names one nobody declared)`);
      }
      if (field === 'style' && !vocab.styles.includes(String(v))) {
        findings.push(`contract-style-unknown - the row ${r.route} / "${r.section}" names the register "${v}", which ${CONTRACT}'s styles vocabulary does not define`);
      }
    }
    if (r.audience && r.pageAudience && r.pageAudience !== r.audience) {
      const why = String(r.shiftWhy ?? '').trim();
      if (why.split(/\s+/).length < 4) {
        findings.push(`audience-shift-undeclared - ${r.route} writes the page for "${r.pageAudience}" and the section "${r.section}" for "${r.audience}" with no shiftWhy, so one page speaks to two readers in one voice (say why the reader changes, or name one reader)`);
      }
    }
  }

  // R6 - the worklist of hollow sentences may not get longer, and a ruling that owns none is stale.
  const sections = pages.flatMap((p) => p.sections.filter((s) => !s.row).map((s) => ({ ...s, route: p.route })));
  const found = hollow(sections, record?.hollowRuled ?? []);
  const bar = Number(record?.hollow?.count ?? 0);
  if (found.hits.length > bar) {
    findings.push(`hollow-count-worse - the built pages carry ${found.hits.length} sentence(s) that carry no fact a reader can use and no path out, against ${CONTRACT}'s recorded ${bar}; the ${found.hits.length - bar} newer one(s) are: ${found.hits.slice(bar, bar + 5).map((f) => `"${f.sentence}" in ${f.route} / ${f.section}`).join(' | ')} (the fix: the sentence carries a place, a time, a price, a person, a path, or an action - or it is deleted)`);
  }
  for (const s of found.stale) {
    findings.push(`hollow-rule-stale - ${CONTRACT}'s hollowRuled entry "${s.signature}" matches no sentence on the built pages, so the exemption is a signature for a defect that is not there (the round-7 trap: a needle that never matched its defect is a green light that was never a detector)`);
  }
  return findings;
}

/** ---------- main ---------- */

const args = process.argv.slice(2);
const DIST = join(ROOT, 'dist/client');
const SELF = args.includes('--selftest');
const LIST = args.includes('--list-rules');
const SECTIONS = args.includes('--print-sections');
const HOLLOW = args.includes('--print-hollow');

if (!existsSync(join(ROOT, CONTRACT))) {
  console.log(`${CONTRACT} missing - the record of which reader each section is written for. Write it (audiences, styles, pages[].sections[] with audience/goal/style, hollow.count, vision.letter) before this gate has anything to check.`);
  process.exit(1);
}
const raw = readFileSync(join(ROOT, CONTRACT), 'utf8');
let record;
try {
  record = JSON.parse(raw);
} catch (err) {
  console.log(`${CONTRACT} does not parse: ${err.message} - the record is a gate input, so a syntax error here is the whole check: fix the JSON before the copy contract means anything.`);
  process.exit(1);
}
const pages = readPages(DIST);
const letter = record?.vision?.letter && existsSync(join(ROOT, record.vision.letter)) ? readFileSync(join(ROOT, record.vision.letter), 'utf8') : null;

if (LIST) {
  console.log('check-copy-contract rules:');
  for (const n of ['vision-letter-missing', 'vision-letter-unset', 'vision-letter-shipped-while-unfilled', 'section-uncontracted', 'contract-stale', 'section-variant-unnamed', 'section-variant-unruled', 'section-variant-state-unstated', 'section-variant-duplicated', 'contract-field-missing', 'contract-audience-unknown', 'contract-style-unknown', 'audience-shift-undeclared', 'hollow-count-worse', 'hollow-rule-stale']) console.log(`  ${n}`);
  process.exit(0);
}

if (SECTIONS) {
  const have = (record?.pages ?? []).flatMap((p) => (p.sections ?? []).map((s) => `${p.route} / ${s.section}`));
  for (const p of pages) {
    console.log(`${p.route} - ${p.sections.length} heading(s); ${p.sections.filter((s) => s.row).length} are schedule-row furniture (D273), the rest want a contract row`);
    for (const s of p.sections) {
      const judged = prose(s.sentences, s.spans ?? []);
      console.log(`  ${s.row ? 'ROW ' : 'BODY'} "${s.heading}" - ${judged.length} prose sentence(s), ${s.anchors.length} body anchor(s), ${have.includes(`${p.route} / ${s.heading}`) ? 'contracted' : 'NO CONTRACT'}`);
    }
  }
  process.exit(0);
}

const sections = pages.flatMap((p) => p.sections.filter((s) => !s.row).map((s) => ({ ...s, route: p.route })));
if (HOLLOW) {
  const found = hollow(sections, record?.hollowRuled ?? []);
  console.log(`hollow sentences on the built pages: ${found.hits.length} (bar: ${record?.hollow?.count ?? 'unset'})`);
  for (const f of found.hits) console.log(`  ${f.route} / ${f.section} - ${f.why} - "${f.sentence}"`);
  for (const s of found.stale) console.log(`  RULE "${s.signature}" matches nothing - stale exemption`);
  process.exit(0);
}

const findings = SELF ? null : verdict({ record, pages, letter });
if (SELF) {
  runSelftest({ record, pages, letter });
  process.exit(0);
}
if (findings.length) {
  console.log(`FAIL - ${findings.length} finding(s)`);
  for (const f of findings) console.log(`  - ${f}`);
  process.exit(1);
}
const contracted = (record?.pages ?? []).reduce((n, p) => n + (p.sections ?? []).length, 0);
const furniture = pages.reduce((n, p) => n + p.sections.filter((s) => s.row).length, 0);
const found = hollow(sections, record?.hollowRuled ?? []);
console.log(`check:copy-contract - ${pages.length} built page(s), ${sections.length} body section(s), ${contracted} contract rows, ${furniture} row headings exempt as furniture`);
const vocab = vocabulary(record);
console.log(`readers: ${vocab.audiences.join(', ')} - registers: ${vocab.styles.join(', ')}`);
console.log(`the author's vision: ${record?.vision?.letter ?? 'unset'} (status ${record?.vision?.status ?? 'unset'})`);
console.log(`hollow sentences: ${found.hits.length} against a recorded bar of ${record?.hollow?.count ?? 0}`);
for (const f of found.hits) console.log(`  - ${f.route} / ${f.section} ${f.why}: "${f.sentence}"`);
console.log(`PASS - every section of every built page has a contract naming a reader this record defines, and the hollow-sentence worklist has not got longer`);
process.exit(0);

/** ---------- the selftest: plant each defect the gate exists to catch, in memory ---------- */

function runSelftest(base) {
  const clone = (o) => structuredClone(o);
  const cases = [];

  function plant(name, rec, pgs, lt, want) {
    const got = verdict({ record: rec, pages: pgs, letter: lt });
    const fired = got.filter((f) => want.every((w) => f.startsWith(w)));
    cases.push({ name, fired: [...new Set(got.map((f) => f.split(' - ')[0]))], caught: fired.length > 0, want: want.join('|'), sample: got.find((f) => want.some((w) => f.startsWith(w))) ?? '' });
  }

  // the clean control first: the shipped tree, unchanged, must be clean
  const clean = verdict({ record: base.record, pages: base.pages, letter: base.letter });
  cases.push({ name: 'clean control - the shipped tree', fired: [...new Set(clean.map((f) => f.split(' - ')[0]))], caught: clean.length === 0, want: 'none', sample: clean[0] ?? '' });

  // 1 - a section with no row
  {
    const rec = clone(base.record);
    const victim = (rec.pages[0].sections ?? []).pop();
    plant('a contract row deleted (section-uncontracted)', rec, base.pages, base.letter, ['section-uncontracted']);
    void victim;
  }
  // 2 - a row whose section the build does not make
  {
    const rec = clone(base.record);
    if (rec.pages[0].sections?.length) rec.pages[0].sections[0].section = 'A Heading The Build Never Prints';
    plant('a row renamed away from the section (contract-stale)', rec, base.pages, base.letter, ['contract-stale']);
  }
  // 3 - a row missing one of the three inputs
  {
    const rec = clone(base.record);
    if (rec.pages[0].sections?.length) rec.pages[0].sections[0].goal = '';
    plant('a row that carries no goal (contract-field-missing)', rec, base.pages, base.letter, ['contract-field-missing']);
  }
  // 4 - a row naming a reader the vocabulary does not define
  {
    const rec = clone(base.record);
    if (rec.pages[0].sections?.length) rec.pages[0].sections[0].audience = 'the-person-who-is-probably-here-on-business';
    plant('a row naming a reader nobody declared (contract-audience-unknown)', rec, base.pages, base.letter, ['contract-audience-unknown']);
  }
  // 5 - the page's reader changed mid-page with no declared shift
  {
    const rec = clone(base.record);
    const p0 = rec.pages[0];
    if (p0.sections?.length > 1) { p0.sections[1].audience = 'a-returning-member'; delete p0.sections[1].shiftWhy; }
    plant('an undeclared audience shift inside one page (audience-shift-undeclared)', rec, base.pages, base.letter, ['audience-shift-undeclared']);
  }
  // 6 - the letter shipped as the author's while a slot is still bracketed. The shipped letter is
  // sent and filled (2026-12-21), so the planting injects a bracketed slot into the letter text
  // rather than relying on the real letter still carrying one — a planting keyed to a state the tree
  // has left passes forever (D265's silent-planting trap).
  {
    const rec = clone(base.record);
    rec.vision = { ...(rec.vision ?? {}), status: 'sent' };
    plant("an unfilled letter shipped as the author's vision (vision-letter-shipped-while-unfilled)", rec, base.pages, base.letter + '\n   - [a bracketed slot that never got filled]\n', ['vision-letter-shipped-while-unfilled']);
  }
  // 7 - the letter deleted outright
  {
    const rec = clone(base.record);
    rec.vision = { ...(rec.vision ?? {}), letter: 'docs/' + 'the-letter-does-not-exist' + '.md' };
    plant('the vision letter missing (vision-letter-missing)', rec, base.pages, null, ['vision-letter-missing']);
  }
  // 8 - a hollow sentence added to a contracted section: the worklist gets longer
  {
    const pgs = clone(base.pages);
    const at = 1e9;
    const target = pgs.flatMap((p) => p.sections.filter((s) => !s.row)).find((s) => s.sentences.length);
    const before = hollow(pgs.flatMap((p) => p.sections.filter((s) => !s.row).map((s) => ({ ...s, route: p.route }))), base.record?.hollowRuled ?? []).hits.length;
    // zone/heading are carried because design/copy-reading.mjs's prose filter reads them; a planting that
    // omits them is not the shape of an artifact sentence and would be silently skipped rather than caught.
    target.sentences.push({ at, zone: 'body', heading: false, section: target.heading, text: 'This page also explains what it is not for, and the list of what it holds changes.' });
    const after = hollow(pgs.flatMap((p) => p.sections.filter((s) => !s.row).map((s) => ({ ...s, route: p.route }))), base.record?.hollowRuled ?? []).hits.length;
    plant('a hollow sentence nobody registered (hollow-count-worse)', base.record, pgs, base.letter, ['hollow-count-worse']);
    cases[cases.length - 1].sample += ` (count ${before} -> ${after})`;
  }
  // 9 - an exemption whose needle matches nothing: the round-7 trap
  {
    const rec = clone(base.record);
    rec.hollowRuled = [...(rec.hollowRuled ?? []), { signature: 'a signature for a sentence that is on no page', ruled: 'the planted exemption, not a real ruling', why: 'planted by the selftest' }];
    plant('an exemption whose needle matches no sentence (hollow-rule-stale)', rec, base.pages, base.letter, ['hollow-rule-stale']);
  }
  // 11-15 - R5b, the state-conditional heading (MS77, S193, D588). Round-18 task-5's fix re-derived these cases:
  // they were keyed to the `/` hero's "Next meeting" row, and that row went with the section it keyed - after the
  // unification the card's title is the band's kicker `<p>`, which copy-reading's heading model does not make a
  // section, so the record correctly carries no row for it (the row was deleted in the commit that unified the
  // card). A planting keyed to a deleted row mutates nothing and passes forever (D265's silent-planting trap -
  // the clean control below was passing on exactly that shape before this re-derivation), so the cases now plant
  // their variant on a row the build DOES make - `/`'s "How it works" - and the planted variant's heading is a
  // name the artifact never prints, the declared-but-not-painted state the original control described.
  const variantHost = (rec) => {
    const row = rec.pages.find((p) => p.route === '/')?.sections.find((s) => s.section === 'How it works');
    if (!row) throw new Error('check:copy-contract:selftest: no How-it-works row on / in the shipped record - the row the R5b plantings key to has moved; re-derive them (D265)');
    return row;
  };
  const PLANTED_VARIANT = (over = {}) => ({ section: 'Planted heading the build never prints', state: 'a planted state', ruling: 'D588', why: 'planted by the selftest', ...over });
  {
    const rec = clone(base.record);
    variantHost(rec).variants = [PLANTED_VARIANT({ ruling: '' })];
    plant('a state-conditional heading with no ruling behind it (section-variant-unruled)', rec, base.pages, base.letter, ['section-variant-unruled']);
  }
  {
    const rec = clone(base.record);
    variantHost(rec).variants = [PLANTED_VARIANT({ state: '' })];
    plant('a variant that never says which state prints it (section-variant-state-unstated)', rec, base.pages, base.letter, ['section-variant-state-unstated']);
  }
  {
    const rec = clone(base.record);
    variantHost(rec).variants = [PLANTED_VARIANT({ section: '' })];
    plant('a variant with no heading at all (section-variant-unnamed)', rec, base.pages, base.letter, ['section-variant-unnamed']);
  }
  {
    // The defect MS77 would have shipped: a meeting-day heading reaches the page while no row licenses it. The
    // heading is planted as an artifact section, not typed into the contract - the gate reads the page, so the
    // planting has to be in the shape a page has. The shipped record carries no hero row to strip (the section
    // is gone with the unification), so the planting stands on the record's own shape.
    const rec = clone(base.record);
    const pgs = clone(base.pages);
    const home = pgs.find((p) => p.route === '/');
    home.sections.push({ heading: "Today's meeting", row: false, spans: [], sentences: [], anchors: [] });
    plant('the meeting-day heading painted with no variant licensed (section-uncontracted)', rec, pgs, base.letter, ['section-uncontracted']);
  }
  {
    // A variant does not make a row immortal: if the section AND every variant stop being printed, R4 still fires.
    const rec = clone(base.record);
    const row = variantHost(rec);
    row.section = 'A Heading The Build Never Prints';
    row.variants = [PLANTED_VARIANT({ section: 'Also Never Printed' })];
    plant('a row whose section and every variant the build stopped printing (contract-stale)', rec, base.pages, base.letter, ['contract-stale']);
  }
  {
    const rec = clone(base.record);
    const row = variantHost(rec);
    row.variants = [PLANTED_VARIANT()];
    rec.pages.find((p) => p.route === '/').sections.push({ ...clone(row), section: 'How it works' });
    plant('the same variant licensed by two rows on one page (section-variant-duplicated)', rec, base.pages, base.letter, ['section-variant-duplicated']);
  }
  {
    const rec = clone(base.record);
    variantHost(rec).variants = [PLANTED_VARIANT()];
    const got = verdict({ record: rec, pages: base.pages, letter: base.letter });
    cases.push({ name: 'control - a variant the shipped artifact does not print stays clean', fired: [...new Set(got.map((f) => f.split(' - ')[0]))], caught: got.length === 0, want: 'none', sample: 'the planted heading is declared but not painted on any day; a gate that treated an unprinted variant as a stale row would fail this case' });
  }
  // 10 - the year control: the lexicon must not refuse a fact the author supplied.
  //      Planted as a sentence the shape of the shipped one, so a lexicon that drops the year alternation
  //      fails THIS case as well as the shipped gate.
  {
    const pgs = clone(base.pages);
    const all = () => pgs.flatMap((p) => p.sections.filter((s) => !s.row).map((s) => ({ ...s, route: p.route })));
    const before = hollow(all(), base.record?.hollowRuled ?? []).hits.length;
    const target = all().find((s) => s.sentences.length);
    target.sentences.push({ at: 1e9 + 11, zone: 'body', heading: false, section: target.heading, text: 'The club' + "'" + 's first year was 1999.' });
    const after = hollow(all(), base.record?.hollowRuled ?? []).hits.length;
    cases.push({
      name: 'a year-bearing sentence is a fact, not worklist (control)',
      fired: [`count ${before} -> ${after}`],
      caught: after === before,
      want: 'no new finding',
      sample: `the planted sentence is the shape of the shipped one; a lexicon without the year alternation puts it on the worklist and this case misses`,
    });
  }

  console.log('check:copy-contract:selftest - each planting must produce its named finding; the control must be clean');
  let bad = 0;
  for (const c of cases) {
    const ok = c.caught;
    if (!ok) bad++;
    console.log(`  ${ok ? 'ok  ' : 'MISS'} ${c.name} - wanted ${c.want}${c.fired.length ? `, fired ${c.fired.join(', ')}` : ', nothing fired'}${c.sample ? ` :: ${c.sample.slice(0, 160)}` : ''}`);
  }
  console.log(`${cases.length - bad} of ${cases.length} cases ok`);
  process.exit(bad ? 1 : 0);
}
