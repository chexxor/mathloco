#!/usr/bin/env node
// check:artifact-parity — W2 (round-12 critique §6, 2026-12-10): "For each component: identical rendered
// child element sequence AND identical text on every route. Then: for every string over 12 words on any
// route, that string must not appear in events.ics DESCRIPTION unless it is generated from the same record."
//
//   npm run check:artifact-parity            # every served route + dist/client/events.ics
//   npm run check:artifact-parity:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-artifact-parity.mjs --show
//
// WHAT THIS GATE OWNS, and what it deliberately does not (one home per rule):
//   - Shape parity of the data-surface handles (tag sequence, class attributes, byte-identical facts) is
//     `check:component-parity`'s (round 10 §4 W3, S222/D622). This gate does not re-read it.
//   - WHAT THIS GATE ADDS is the two things round 10's parity could not see:
//     1. `fact-row-drift` — the particulars `<dl>` rows carry NO data-surface handle: they are keyed by
//        their <dt> label (Rhythm / Cost / People / Bring / Arrive). Round 12 §1(b) found the same label
//        rendered with DIFFERENT content on two routes — "Bring nothing, prepare nothing, and bring a
//        question if you have one." on `/` against "Bring nothing." on `/join` — and no handle-bearing
//        gate could see it, because the divergence was in the unhandled row. The rule: for every <dt>
//        label, if two routes each render exactly ONE row for it, the two <dd> texts must be
//        byte-identical. A route that renders the label MORE than once is painting a data list (the
//        /dates rows under a fuller window), and a data list is exempt — per-date data parity is
//        `check:card-parity`'s rule, read off the row's handles. Measured against the shipped artifact
//        before this gate was written: Bring/Cost/People/Rhythm on `/`+`/join` and When/Where on
//        `/`+`/dates`, all single-row, all identical post-fix (the `bring` slot, round-12 §1(b)).
//     2. `ics-page-string` — the §0 rule's cross-surface half: a defect that relocates into events.ics
//        DESCRIPTION is not a deletion. The rule: no visible sentence of 12+ words on any served route
//        may appear in the file's DESCRIPTION value. The provenance exception the critique names ("unless
//        it is generated from the same record") is the ICS generator's own module — `src/lib/event-
//        description.mjs` composes the file's DESCRIPTION and no route renders from it (measured
//        2026-12-10: "Around a table in a coffee shop…" reads 0 on every served route), so a page string
//        found in the DESCRIPTION is a per-surface literal that escaped its page, which is the defect.
//        Round 12's own red: the /join paragraph appeared, paraphrased, in the ICS — a paraphrase is not
//        the same string, and this rule reads strings, not ideas; the sentence-level near-duplicate class
//        stays with `check:content` and `design/copy-duplicates.json`.
//
// Instrument-blind states exit 2, not 0: no artifact, or a served-route set that is not servedRoutes()
// (D117). Comments, <script>/<style>/<template> and attribute values are not painted text and are skipped.
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

const MIN_WORDS = 12; // the critique's own bar: "every string over 12 words"

/** Text as a reader linearises it: the body only (a <title> is not painted prose and would merge into the
 *  first sentence), comments and script/style/template gone, tags to spaces, entities decoded, whitespace
 *  collapsed. Same normalization the nav and word-boundary gates read with. */
function visibleText(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template)\b[\s\S]*?<\/\1>/g, ' ');
  const body = /<body\b[^>]*>([\s\S]*)<\/body>/.exec(clean)?.[1] ?? clean;
  return body
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every (dt label, dd text) pair in the document, in order. dt and dd are siblings inside a row div;
 *  the rendered `{'\n'}` between them is whitespace, which the pair regex skips. */
function factRows(html) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const rows = [];
  const re = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g;
  for (const m of clean.matchAll(re)) {
    rows.push({ dt: visibleText(m[1]), dd: visibleText(m[2]) });
  }
  return rows;
}

/** The DESCRIPTION values of an ICS file, unfolded: RFC 5545 folds a long line and continues it with
 *  CRLF + a space, so a value is read across its continuations before it is compared. */
function icsDescriptions(icsText) {
  if (!icsText) return [];
  const lines = icsText.split(/\r\n|\n/);
  const values = [];
  let current = null;
  for (const line of lines) {
    if (/^ /.test(line) && current !== null) { current += line.slice(1); continue; } // folded continuation
    if (current !== null) values.push(current);
    current = /^DESCRIPTION:(.*)$/.exec(line)?.[1] ?? null;
  }
  if (current !== null) values.push(current);
  return values.map((v) => v.replace(/\\n/g, ' ').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\s+/g, ' ').trim());
}

/** Sentences of MIN_WORDS+ words from a route's visible text. A sentence is a run between [.!?] and the
 *  whitespace that follows it; headings carry no terminator and merge forward, which only lengthens the
 *  run and cannot hide a 12-word string the rule hunts. */
function longSentences(html) {
  const text = visibleText(html);
  const out = [];
  const parts = text.split(/(?<=[.!?])\s+/);
  for (const p of parts) {
    const words = p.split(/\s+/).filter(Boolean);
    if (words.length > MIN_WORDS) out.push(p.trim());
  }
  return out;
}

/** The verdict, over fixture pages and/or an ICS text. Returns findings: {rule, route, what, context}. */
function verdict(pages, icsText) {
  const findings = [];

  // --- 1. fact-row-drift: one row per label per route, and the labels two routes share agree ---
  const byLabel = new Map(); // dt -> Map(route -> [dd texts])
  for (const { route, html } of pages) {
    for (const row of factRows(html)) {
      if (!row.dt) continue;
      if (!byLabel.has(row.dt)) byLabel.set(row.dt, new Map());
      const per = byLabel.get(row.dt);
      if (!per.has(route)) per.set(route, []);
      per.get(route).push(row.dd);
    }
  }
  for (const [label, per] of byLabel) {
    const singles = [...per.entries()].filter(([, dds]) => dds.length === 1);
    if (singles.length < 2) continue; // a data list (2+ rows on a route) is exempt; one route is no pair
    const base = singles[0];
    for (const other of singles.slice(1)) {
      if (base[1][0] !== other[1][0]) {
        findings.push({
          rule: 'fact-row-drift',
          route: `${base[0]} vs ${other[0]}`,
          what: { label, [base[0]]: base[1][0], [other[0]]: other[1][0] },
          context: `the <dt> "${label}" renders one row on each route with different <dd> text — the same fact slot, edited apart`,
        });
      }
    }
  }

  // --- 2. ics-page-string: no 12+ word sentence on a route appears in the file's DESCRIPTION ---
  const descriptions = icsDescriptions(icsText);
  if (descriptions.length) {
    const haystacks = descriptions.map((d) => d.toLowerCase());
    for (const { route, html } of pages) {
      for (const sentence of longSentences(html)) {
        const needle = sentence.toLowerCase();
        const hit = haystacks.findIndex((d) => d.includes(needle));
        if (hit >= 0) {
          findings.push({
            rule: 'ics-page-string',
            route,
            what: { sentence: sentence.slice(0, 120), description: descriptions[hit].slice(0, 120) },
            context: 'a sentence the page paints rides into events.ics DESCRIPTION — unless src/lib/event-description.mjs composes it for the file and the page reads the same record, which no route does (measured 2026-12-10)',
          });
        }
      }
    }
  }
  return findings;
}

function collectPages() {
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) return { error: 'the build names no page route' };
  const workerRendered = renderedRoutes(DIST);
  if (!workerRendered.length) return { error: 'servedRoutes() holds no Worker-rendered route — the artifact or the snapshot is wrong (D117)' };
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) return { error: `no page for ${route} — run npm run render:snapshot` };
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  return { pages, routes, workerRendered };
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) { console.error(`check:artifact-parity: no ${DIST} — run npm run build first`); return 2; }
  const got = collectPages();
  if (got.error) { console.error(`check:artifact-parity: ${got.error}`); return 2; }
  const icsFile = join(DIST, 'events.ics');
  const icsText = existsSync(icsFile) ? readFileSync(icsFile, 'utf8') : null;
  const findings = verdict(got.pages, icsText);
  if (show) {
    for (const f of findings) console.log(`${f.rule}  ${f.route}  ${JSON.stringify(f.what)}\n    …${f.context}…`);
  }
  if (findings.length) {
    console.error(`check:artifact-parity: FAIL — ${findings.length} parity finding(s):`);
    for (const f of findings) {
      console.error(`  ${f.rule}  ${f.route}: ${JSON.stringify(f.what)}`);
      console.error(`    …${f.context}…`);
    }
    return 1;
  }
  const labels = new Set();
  for (const { html } of got.pages) for (const row of factRows(html)) if (row.dt) labels.add(row.dt);
  console.log(`check:artifact-parity: ok — ${got.pages.length} served routes (${got.workerRendered.length} Worker-rendered), ${labels.size} dt labels read, every shared single-row label byte-identical, 0 page sentences of 12+ words in the ICS DESCRIPTION${icsText ? '' : ' (no events.ics in the artifact)'}`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;
  const dl = (label, dd) => `<dl><div><dt>${label}</dt>\n<dd>${dd}</dd></div></dl>`;
  const cases = [];
  const plant = (name, pages, icsText, wantRule) => cases.push({ name, pages, icsText, wantRule });
  const control = (name, pages, icsText) => cases.push({ name, pages, icsText, wantRule: null });

  // --- plantings ---
  // The round-12 §1(b) defect itself: the same <dt> label, two routes, two texts.
  plant('fact-row-drift: the round-12 Bring divergence (Schedule vs join)',
    [
      { route: '/x', html: page(dl('Bring', 'Bring nothing, prepare nothing, and bring a question if you have one.')) },
      { route: '/y', html: page(dl('Bring', 'Bring nothing.')) },
    ], null, 'fact-row-drift');
  plant('fact-row-drift: a divergent Cost row in fresh clothing',
    [
      { route: '/x', html: page(dl('Cost', 'Free. It&#39;s nice to buy a drink or a snack for yourself at the venue.')) },
      { route: '/y', html: page(dl('Cost', 'Free, with a snack if you like.')) },
    ], null, 'fact-row-drift');
  // The §0 rule's cross-surface half: a page sentence riding into the file's DESCRIPTION.
  plant('ics-page-string: a /join paragraph in the DESCRIPTION',
    [{ route: '/x', html: page('<p>Walk in, find a table, buy a coffee if you want one — that is the rent of the evening.</p>') }],
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:Walk in, find a table, buy a coffee if you want one — that is the rent of the evening.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
    'ics-page-string');
  plant('ics-page-string: the same string folded across two ICS lines',
    [{ route: '/x', html: page('<p>The club meets on Saturdays at noon and the room is always a place where you can sit down together.</p>') }],
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:The club meets on Saturdays at noon and the room is always a \r\n place where you can sit down together.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n',
    'ics-page-string');

  // --- controls ---
  control('the round-12 fix: one slot, both routes identical',
    [
      { route: '/x', html: page(dl('Bring', 'Bring nothing, prepare nothing, and bring a question if you have one.')) },
      { route: '/y', html: page(dl('Bring', 'Bring nothing, prepare nothing, and bring a question if you have one.')) },
    ], null);
  control('a data list: one route renders the label twice with different dates — exempt',
    [
      { route: '/x', html: page(dl('Bring', 'Bring nothing, prepare nothing, and bring a question if you have one.')) },
      { route: '/y', html: page(`<dl><div><dt>When</dt>\n<dd>Dec 19 at noon</dd></div><div><dt>When</dt>\n<dd>Jan 16 at 6 pm</dd></div></dl>`) },
    ], null);
  control('a label on one route only is no pair',
    [{ route: '/x', html: page(dl('Bring', 'Bring nothing, prepare nothing, and bring a question if you have one.')) }], null);
  control('the ICS DESCRIPTION with its own composed sentence — the same record',
    [{ route: '/x', html: page('<p>clean page copy with nothing borrowed from the file</p>') }],
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:Around a table in a coffee shop or a bakery in Saint Louis Park, working through something together.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  control('a page sentence under the 12-word bar may share a word with the file',
    [{ route: '/x', html: page('<p>Around a table in a coffee shop.</p>') }],
    'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:Around a table in a coffee shop or a bakery in Saint Louis Park, working through something together.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict(c.pages, c.icsText);
    const rules = new Set(findings.map((f) => f.rule));
    if (c.wantRule === null) {
      if (findings.length) {
        console.error(`SELFTEST WRONG: control "${c.name}" produced ${findings.map((f) => `${f.rule}:${JSON.stringify(f.what)}`).join(', ')}`);
        wrong++;
      }
    } else if (!rules.has(c.wantRule)) {
      console.error(`SELFTEST WRONG: planting "${c.name}" did not produce ${c.wantRule} (got ${[...rules].join(', ') || 'nothing'})`);
      wrong++;
    }
  }

  // the shipped artifact, as the clean control — a gate that cannot read the site cannot be trusted green
  if (existsSync(DIST)) {
    const got = collectPages();
    if (got.error) { console.error(`SELFTEST WRONG: ${got.error}`); wrong++; }
    else {
      const icsFile = join(DIST, 'events.ics');
      const icsText = existsSync(icsFile) ? readFileSync(icsFile, 'utf8') : null;
      const shipped = verdict(got.pages, icsText);
      if (shipped.length) {
        console.error(`SELFTEST WRONG: the shipped artifact carries ${shipped.length} findings: ${shipped.map((f) => `${f.rule} ${f.route} ${JSON.stringify(f.what)}`).join('; ')}`);
        wrong++;
      }
      console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${got.pages.length}-route${icsText ? ' + ICS' : ''} control`);
    }
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:artifact-parity:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:artifact-parity:selftest: ok — every planting named, every control silent, the shipped artifact clean across both rules');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = isSelftest ? selftest() : main();
  process.exit(code);
}
