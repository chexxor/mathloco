#!/usr/bin/env node
/**
 * check:prose-join — where two pieces of text meet inside one line, the seam is visible.
 *
 *   npm run check:prose-join                # the artifact as it ships
 *   npm run check:prose-join:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-prose-join.mjs --dist dist/client
 *
 * Why this gate exists (MS76, round 6 F1, ruling S177, decision D573). The `/chat` archive paints each topic
 * as a title and a signed gloss on the same line: `Gambler's ruin with draws` then a `data-topic-gloss` span.
 * In the source the two are separate expressions with a comment between them; in the emitted bytes they are
 * adjacent elements with nothing between them, so a reader saw
 * @measured 2026-12-04 by `node -e "read .design/rendered/chat.html"`:
 *   "Gambler's ruin with draws<span ...>how long a random walk lasts when a draw is possible</span>"
 * which the browser paints as "Gambler's ruin with drawshow long a random walk lasts...". No gate in the rig
 * could see it: `check:classes` proves the class resolves, `check:escapes` proves the characters are escaped,
 * `check:outline` counts heading levels, and every probe that measures the page measures boxes, not words.
 * The defect is invisible in `src/` and visible only in the rendered text - which is the whole point of MS76.
 *
 * MS76 put the separator in the component (`TOPIC_GLOSS_SEPARATOR = ' — '`, `src/components/ThreadArchive.astro`)
 * and gave the row a `data-topic-row` handle so a gate has something to read. This gate is that gate.
 *
 * What it fails on, each named with the fix:
 *   FAIL seam-no-separator   the gloss starts on a letter: the gloss is a second sentence glued to a title
 *   FAIL seam-no-space       the seam has no whitespace at all, so the two words run together ("drawshow")
 *   FAIL gloss-empty         a gloss span is painted with nothing in it - an empty state styled as a fact
 *   FAIL gloss-before-topic  the gloss precedes the title text in the row, so the line leads with the gloss
 *   FAIL topic-handle-missing a `<li>` carries a `data-topic-gloss` but no `data-topic-row` handle: the handle
 *                            is what makes the seam checkable (D173), so a row that loses it loses the rule
 *   FAIL gloss-orphan        a gloss span painted outside any topic row - a gloss attached to nothing
 *   FAIL prose-hyphen-dash   body prose joins two clauses with " - ", a hyphen doing an em dash's job
 *                            (MS76 F14): the same seam defect, one character lower.
 *
 * Scope: the seam between two pieces of text inside one line. Adjacent block elements (a venue name and
 * its address, two paragraphs) are separated by the document flow and cannot run together, so they are not
 * this gate's question (D269: a gate's denominator is the defect class it can actually see). A tight hyphen
 * inside a compound ("real-time") has no spaces, so it is not a seam and never fires.
 *
 * Two denominators, because this gate holds two different rules (**S190**, **D585**).
 *   the seam rules read the pages that paint a [data-topic-row] - `/chat` today. A page with no topic row
 *   has no seam, so scanning it for one finds nothing and proves nothing.
 *   the clause-joiner rule (`prose-hyphen-dash`) reads EVERY served route. F14 was quoted from `/`
 *   ("Mathematical - a") and `/dates` ("needed - you") - neither of which paints a topic row - so a
 *   denominator built from the rows would leave the rule in the file and out of the artifact: the copy is
 *   fixed, the regression ships green. The selftest planted its F14 case on `/` while the live scan read
 *   only `/chat` @measured 2026-12-05, which is exactly the silent-rule class D265 refuses.
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pageFile, servedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const SCRATCH = resolve('.design/tmp-prose-join-selftest');

// The separator the site ships: a spaced em dash. A gloss may legitimately open with a comma, colon or
// semicolon; a bare hyphen is not a separator here, because " - " is the character the round-6 read flagged
// as the wrong dash in body prose (F14) and an unspaced "-" is how a hyphen looks.
const SEPARATORS = ['—', '–', ',', ':', ';'];
const unescape = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&middot;/g, '·');
const textOf = (frag) => unescape(frag.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

/** Pure verdict over one page's HTML. */
const verdict = (html, route) => {
  const fails = [];
  const glosses = [...html.matchAll(/<span\b[^>]*data-topic-gloss\b[^>]*>([\s\S]*?)<\/span>/g)];

  // A gloss that sits in no <li> at all is attached to nothing: the row it belonged to is gone.
  for (const g of glosses) {
    const before = html.slice(0, g.index);
    const openLi = before.lastIndexOf('<li');
    const closeLi = before.lastIndexOf('</li>');
    if (!(openLi > closeLi)) {
      fails.push({ rule: 'gloss-orphan', detail: `${route}: a data-topic-gloss span ("${textOf(g[1]).slice(0, 40) || '(empty)'}") is painted outside any list item - the gloss belongs to a row that no longer exists (D173: a handle is part of the interface)` });
    }
  }

  // Walk the list items, not the rows that carry the handle: a row that LOST the handle is the defect, and
  // reading only the handled rows would make the gate blind to exactly the case it is meant to catch.
  for (const [i, li] of [...html.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].entries()) {
    const liTag = li[0].slice(0, li[1].length + 4);
    const body = li[1];
    const glossMatch = /<span\b[^>]*data-topic-gloss\b[^>]*>([\s\S]*?)<\/span>/.exec(body);
    if (!glossMatch) continue; // an item with no gloss is not this gate's business
    if (!/data-topic-row\b/.test(liTag)) {
      fails.push({ rule: 'topic-handle-missing', detail: `${route}: list item ${i + 1} paints a topic gloss with no data-topic-row handle - the handle is what makes the seam checkable (D173), so a row that loses it loses the rule (MS76 F1)` });
      continue;
    }
    const glossRaw = glossMatch[1];
    const glossText = textOf(glossRaw);
    const topicRaw = unescape(body.slice(0, glossMatch.index).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ');
    const topicText = topicRaw.trim();

    if (!topicText) {
      fails.push({ rule: 'gloss-before-topic', detail: `${route}: topic row ${i + 1} puts the gloss before any title text, so the line leads with the explanation and never says the topic` });
      continue;
    }
    if (!glossText) {
      fails.push({ rule: 'gloss-empty', detail: `${route}: topic row ${i + 1} ("${topicText.slice(0, 40)}") paints a gloss span with nothing in it - an empty state drawn as if it were a fact (DESIGN.md "States")` });
      continue;
    }
    const firstChar = glossText[0];
    if (!SEPARATORS.includes(firstChar)) {
      fails.push({ rule: 'seam-no-separator', detail: `${route}: topic row ${i + 1} reads "${topicText.slice(-18)}" straight into "${glossText.slice(0, 24)}" - the gloss has no separator, so the reader sees one long run of words (MS76 F1)` });
    }
    // The bytes that meet at the seam: the title's last character and the gloss's first. With no whitespace
    // between them the browser paints one word ("drawshow"), which is the defect the round-6 read named.
    if (/\S\S/.test(`${topicRaw.slice(-1)}${glossRaw.slice(0, 1)}`)) {
      fails.push({ rule: 'seam-no-space', detail: `${route}: topic row ${i + 1} has no space at the title/gloss seam ("${topicText.slice(-12)}" + "${glossText.slice(0, 12)}") - the two words run together when painted (MS76 F1)` });
    }
  }

  // MS76 F14: the clause joiner in body prose is a dash. Metadata is not body prose - the page's own
  // <title> is ruled to keep " - " as its joiner (check:copy, D247), and an attribute is not a sentence.
  const prose = html
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<head\b[\s\S]*?<\/head>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ');
  for (const m of prose.matchAll(/([A-Za-z][,.!?;]?) - ([A-Za-z])/g)) {
    const at = Math.max(0, m.index - 28);
    fails.push({ rule: 'prose-hyphen-dash', detail: `${route}: "…${prose.slice(at, m.index + 22)}…" joins two clauses with " - " - a hyphen doing an em dash's job, which is how the round-6 read found the body copy reading (MS76 F14); the site's clause joiner is ${SEPARATORS[0]}` });
  }

  return fails;
};

if (!existsSync(DIST)) { console.error(`check:prose-join: no artifact at ${DIST} - run npm run build first`); process.exit(2); }

/** Both denominators, in one place, so a run can print them and a selftest can prove them (D282). */
const scan = (dist) => {
  const pages = servedRoutes(dist).map((route) => {
    const f = pageFile(route, dist);
    return f ? { route, html: readFileSync(f, 'utf8') } : null;
  }).filter(Boolean);
  const rowPages = pages.filter((p) => p.html.includes('data-topic-row'));
  const rows = rowPages.reduce((n, p) => n + (p.html.match(/data-topic-row/g) ?? []).length, 0);
  return { pages, rowPages, rows, fails: pages.flatMap((p) => verdict(p.html, p.route)) };
};

if (!SELFTEST) {
  const s = scan(DIST);
  if (!s.pages.length) { console.error(`check:prose-join: no built page found in ${DIST} - run npm run build first`); process.exit(2); }
  if (!s.rowPages.length) { console.error('check:prose-join: no built page paints a [data-topic-row] - the topic archive is missing or the artifact is stale'); process.exit(1); }
  const rowless = s.pages.filter((p) => !p.html.includes('data-topic-row')).map((p) => p.route);
  console.log(`check:prose-join - ${s.rows} topic row(s) on ${s.rowPages.length} page(s) (${s.rowPages.map((p) => p.route).join(', ')}); the clause-joiner rule reads all ${s.pages.length} served route(s) (${s.pages.map((p) => p.route).join(', ')}), ${rowless.length} of which paint no topic row @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (s.fails.length) {
    console.log(`FAIL ${s.fails.length} finding(s):`);
    for (const f of s.fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every topic/gloss seam carries a visible separator and the gloss is inside its row, and no served route joins two clauses with " - "');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

function plant(name, mutator, route = '/chat') {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = pageFile(route, dir);
  if (!file) throw new Error(`no ${route} page in the fixture artifact (D265)`);
  // Zero state: the shipped /dates closing block no longer paints the §1 changeNote sentence. Plant that
  // case against a frozen dated render (2026-12-18), where the sentence still ships (D265).
  if (route === '/dates' && !readFileSync(file, 'utf8').includes('change or be cancelled')) {
    const FROZEN_OUT = resolve('.design/rendered-prose-join-selftest');
    const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
    if (frozenRender.status !== 0) { console.error(`check:prose-join:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
    writeFileSync(file, readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8'));
  }
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), route).map((f) => f.rule);
}

const GLOSS = '<span class="block text-label text-ink-3 mt-1" data-topic-gloss> — ';

const CASES = [
  // The shipped artifact is the clean control (D265).
  ['control-shipped-artifact', null],
  // 1. the separator the component inserts is deleted: the round-6 defect, exactly as it shipped.
  ['seam-no-separator', (h) => h.replace(GLOSS, '<span class="block text-label text-ink-3 mt-1" data-topic-gloss>')],
  // 2. the separator stays, the space around it goes: "draws—how long" is still a run-on line.
  ['seam-no-space', (h) => h.replace(GLOSS, '<span class="block text-label text-ink-3 mt-1" data-topic-gloss>—')],
  // 3. a gloss painted empty - the state MS61's gloss table can produce if a line is left blank.
  ['gloss-empty', (h) => h.replace(GLOSS + 'how long a random walk lasts when a draw is possible</span>', '<span class="block text-label text-ink-3 mt-1" data-topic-gloss></span>')],
  // 4. the gloss moved ahead of the title.
  ['gloss-before-topic', (h) => {
    const m = /<li\b[^>]*data-topic-row\b[^>]*>([\s\S]*?)<\/li>/.exec(h);
    if (!m) throw new Error('planting gloss-before-topic found no topic row (D265)');
    const g = /<span\b[^>]*data-topic-gloss\b[^>]*>[\s\S]*?<\/span>/.exec(m[1]);
    if (!g) throw new Error('planting gloss-before-topic found no gloss in the row (D265)');
    return h.replace(m[1], g[0] + m[1].replace(g[0], ''));
  }],
  // 5. the row keeps its gloss and loses the handle the gate reads.
  ['topic-handle-missing', (h) => h.replace(/<li\b[^>]*data-topic-row\b/, '<li class="py-2 text-body font-body text-ink-2">')],
  // 6. a gloss painted after the list, attached to nothing.
  ['gloss-orphan', (h) => {
    const m = /<\/ul>/.exec(h);
    if (!m) throw new Error('planting gloss-orphan found no topic list to plant outside (D265)');
    return h.replace(m[0], `<span class="text-label" data-topic-gloss> — a gloss with no row</span></ul>`);
  }],
  // 7. the em dash in a shipped paragraph replaced by the hyphen the round-6 read flagged (F14), on `/` - a
  //    route that paints no topic row at all.
  ['prose-hyphen-dash', (h) => h.replace('buy a coffee if you want one — that is the rent', 'buy a coffee if you want one - that is the rent'), '/'],
  // 8. the same rule on the page of record: F14's second quote ("needed - you") came from a route the seam
  //    rules can never see, so the dash rule's denominator has to reach it (**S190**, **D585**). The needle
  //    follows the copy in the same commit (D413): the old "Dates can change - check here..." lede retired
  //    with round 21 §1 (the closing block now carries §1's changeNote), and the planted sentence is the one
  //    /dates paints today - read off the artifact @measured 2026-12-18.
  ['prose-hyphen-dash-on-a-route-with-no-topic-rows', (h) => h.replace('change or be cancelled — check this page before you plan around one', 'change or be cancelled - check this page before you plan around one'), '/dates', 'prose-hyphen-dash'],
  // 9. guard: a tight hyphen inside a compound is furniture, not a seam, and must stay silent.
  ['control-tight-hyphen', (h) => h.replace('Walk in, find a table,', 'Walk in, find a table, sign up in real-time,'), '/'],
];

// The clean control is the WHOLE artifact, not only the pages with topic rows: the dash rule reads body prose
// on every built route, so a control that only reads /chat would let a hyphen-dash on / through the selftest.
const shipped = scan(DIST);
const control = shipped.fails;
if (control.length) {
  console.error(`check:prose-join:selftest: the shipped artifact is not clean (${control[0].rule}) - fix the page before planting defects in it (D265).`);
  process.exit(1);
}

let wrong = 0;
console.log(`check:prose-join selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [label, mutator, route, rule] of CASES) {
  const expected = rule ?? label; // the label names the case; the rule is what the verdict must print
  let got;
  try { got = plant(label, mutator, route); } catch (e) { console.log(`  ERROR  ${label}: ${e.message}`); wrong++; continue; }
  if (label.startsWith('control-')) {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${label}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${label}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}
// Derivation guard (D265): prove the dash rule's denominator is every served route, and that at least one of
// them has no topic row - otherwise "all routes" is a claim the code does not have to honour.
const dashRoutes = shipped.pages.map((p) => p.route);
const rowless = shipped.pages.filter((p) => !p.html.includes('data-topic-row')).map((p) => p.route);
const guardOk = dashRoutes.length === servedRoutes(DIST).length && rowless.length > 0;
console.log(`  ${guardOk ? 'ok   ' : 'WRONG'} guard-dash-denominator: expected every served route (${servedRoutes(DIST).length}), got ${dashRoutes.length} (${dashRoutes.join(', ')}), of which ${rowless.length} paint no topic row (${rowless.join(', ') || 'none'})`);
if (!guardOk) wrong++;
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length} cases + the denominator guard, 0 wrong`);
process.exit(wrong ? 1 : 0);
