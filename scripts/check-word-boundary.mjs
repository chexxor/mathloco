#!/usr/bin/env node
// check:word-boundary — every rendered text stream carries its words separated (round 10 §4, W1, P0).
//
//   npm run check:word-boundary            # over every served route (dist/client + the render snapshot)
//   npm run check:word-boundary:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-word-boundary.mjs --show   # every hit, with its byte context
//
// WHY (round 10 critique, 2026-12-09, §1a — "logical tokens in sentence slots", ruling S222/D622). The round's
// read of the rendered pages found eight text-node defects in the first screen of four routes, and every one was
// a missing or wrong boundary: a boolean welded into a preposition slot ("at Today" — an sr-only half of a <time>
// and the visible half, `</span><span`, no whitespace between), a <dl> with no block boundary stacking a label
// onto its value ("CostFree.", "PeopleUsually", "BringBring nothing." — `<dt>Cost</dt><dd>Free`, welded), a count
// component painting numeral and unit in one stream ("13threads" ×4 — `<p>13<span>threads</span></p>` where the
// margin was CSS and the text node had no space), an arrow glued to the word before it ("opens in a new tab→").
// "This one gate would have caught every bug in §1a." The gate suite read `dist/` and stayed green through all of
// it, because the defects are in the RENDERED TEXT STREAM, not in a class or a href.
//
// The rule, in the critique's own four shapes, read off every element's own text AND every container's flow —
// the element's slice with its markup stripped, which is what an inline rendering concatenates:
//   FAIL camel-join        [a-z][A-Z] — "CostFree", "PeopleUsually", "BringBring"
//   FAIL digit-unit-join   [0-9][A-Za-z] — "13threads". A number beside a space is not this rule's business.
//                          Round-11 critique (§3, P0) widens this rule's letter side to UPPER as well and
//                          adds its mirror: a unit suffix (ms, px, GB, KB, MB, TB) or an ordinal suffix
//                          (st, nd, rd, th) ending the letter run is a unit, not a weld — "5px" and "2nd"
//                          are green, "13threads" is red. The mirror rule is the one the nav's own defect
//                          needed: "Dates19" is [A-Za-z][0-9], which digit-unit-join as specified misses.
//   FAIL letter-digit-join [A-Za-z][0-9] — "Dates19" (round-11 critique §3: the nav badge rendered the day
//                          numeral welded to the word). A number after a space is not this rule's business.
//   FAIL preposition-slot  a preposition + exactly ONE space + a capitalized NON-proper token — "at Today".
//                          The space count matters: one space (or a tab) is the welded shape — "at " loses its
//                          trailing space into the next box. Two spaces, a newline, or a tab run mean the source
//                          separates two blocks (the flow pass leaves a space at every non-inline boundary, so a
//                          block join carries two or more); that is not this defect. The allowlist is the
//                          vocabulary that legitimately follows a preposition in this site's sentences — weekdays,
//                          months (full and abbreviated), and the proper nouns the tree paints. A state word
//                          (Today, Tomorrow) is the defect class and never goes in the list; a new proper noun
//                          goes in with the sentence that needs it.
//   FAIL arrow-glued       → or ↗ immediately after a letter with no space — "tab→". The entity forms (&rarr;,
//                          &#8594;) are decoded first, so an arrow painted as an entity reads as the arrow.
//
// Comments, <script>/<style> and <head> content are not painted text and are skipped; attributes are not text
// nodes. Instrument-blind states exit 2, not 0: no artifact, or a scanned route set that is not servedRoutes()
// (D117 — a gate that audits five of six pages passes by not looking, and / and /dates have no file in
// dist/client, ADR-0012).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';

// Round-12 W1 (`check:artifact-strings`) reuses this gate's text-flow primitives (flowText, decode,
// walkPage) so the block-aware walker has ONE home (AGENTS.md: one home per rule). Exporting them does not
// change this gate's behaviour; the auto-run at the foot of the file is guarded so an `import` never runs
// `main()` against the artifact.

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

/** Words that legitimately follow a preposition in this site's sentences. Weekdays and months are generated
 *  below; the proper nouns are the ones the tree paints — each is a name, a place or a platform the copy uses,
 *  and a new row is added only with the sentence that needs it. */
const PROPER = new Set([
  'Meetup', 'Discord', 'Facebook', 'Mobilizon',          // the platforms the club posts on
  'Anthropic',                                            // the model company named on /privacy (D700)
  'Voronoi',                                              // the graph-placement gloss on /chat
  'Angel', 'Kowalski', 'Minneapolis', 'Saint', 'Twin',   // venue and place names ("at Angel Food Bakery", "Twin Cities")
  'Matheapolis', 'Alex', 'Berg',                         // the club and its contact
  'Central',                                             // the zone word after the hour
]);
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// The abbreviated months the build stamp and the date leaves print ("rebuilt on Dec 10, 2026", "Dec / 9 / Wed").
const MONTH_ABBR = ['Jan', 'Feb', 'Mar', 'Apr', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const ALLOWED = new Set([...PROPER, ...WEEKDAYS, ...MONTHS, ...MONTH_ABBR]);

export const PREPOSITIONS = ['at', 'on', 'in', 'by', 'with', 'from', 'to', 'of', 'for', 'under', 'over', 'about', 'into'];

/** The letter runs that are UNITS or ORDINALS, not welded words (round-11 critique §3 names ms, px, GB; the
 *  ordinals are the same class — "2nd" reads as one word to a visitor and to this gate, and must stay green).
 *  Matched lowercased, whole-run only: "5px" is a unit, "5pixel" is not in the list and stays a finding. */
const UNIT_SUFFIXES = new Set(['ms', 'px', 'gb', 'kb', 'mb', 'tb', 'st', 'nd', 'rd', 'th']);

const RULES = [
  ['camel-join', /[a-z][A-Z]/g],
  ['digit-unit-join', /[0-9][A-Za-z]/g],
  ['letter-digit-join', /[A-Za-z][0-9]/g],
  ['arrow-glued', /[A-Za-z](?:→|↗)/g],
];

/** Is this digit-unit-join match a unit rather than a weld? The letter run after the digit must END at a
 *  non-letter (so "5px-wide"'s "px" counts but a run continuing into more letters does not) and the run
 *  itself must be in UNIT_SUFFIXES. */
export const isUnitSuffix = (text, index) => {
  let j = index + 1;
  while (j < text.length && /[A-Za-z]/.test(text[j])) j++;
  const run = text.slice(index + 1, j);
  const endsHere = j >= text.length || !/[A-Za-z]/.test(text[j]);
  return endsHere && UNIT_SUFFIXES.has(run.toLowerCase());
};
const PREP_RE = new RegExp(`\\b(?:${PREPOSITIONS.join('|')})[ 	]([A-Z][a-zA-Z]+)`, 'g');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAWTEXT = new Set(['script', 'style', 'template', 'head']);

/** The elements whose boundaries are a TEXT weld: two inline boxes sitting side by side with no whitespace
 *  between them read as one word to a visitor ("Cost</dt><dd>Free" -> "CostFree", "at </span><span>Today"
 *  -> "at Today", "13<span>threads" -> "13threads", "tab</span><span>->" -> "tab->"). Every other boundary
 *  (a, div, p, li, section, h2…) is a block or a navigation item: the browser lays the two out as separate
 *  boxes and the reader never sees them joined, so the flow pass replaces that boundary with a space instead
 *  of welding. "Skip to content</a><a>Matheapolis" is source-adjacent chrome, not a defect; the critique's
 *  defects were all inline-to-inline. */
const INLINE_BOUNDARY = new Set(['span', 'dt', 'dd', 'time', 'strong', 'em', 'b', 'i', 'small', 'code', 'abbr', 'sub', 'sup', 'mark', 'u', 's', 'q', 'cite', 'data', 'output', 'kbd', 'samp', 'var']);
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"])*)(\s*\/?)>/y;

/** One element's slice read as a text flow: markup stripped, EXCEPT that every non-inline boundary becomes a
 *  space — the string an inline rendering concatenates, minus the joins a browser never shows. */
export function flowText(slice) {
  let out = '';
  let i = 0;
  while (i < slice.length) {
    const lt = slice.indexOf('<', i);
    if (lt < 0) { out += slice.slice(i); break; }
    out += slice.slice(i, lt);
    TAG_RE.lastIndex = lt;
    const m = TAG_RE.exec(slice);
    if (!m) { out += slice.slice(lt, lt + 1); i = lt + 1; continue; }
    const tag = m[2].toLowerCase();
    if (RAWTEXT.has(tag) && m[1] !== '/') {
      // raw-text content is not painted text: skip the element whole, boundary space included
      const close = slice.toLowerCase().indexOf(`</${tag}>`, lt);
      out += ' ';
      i = close < 0 ? slice.length : close;
      continue;
    }
    if (!INLINE_BOUNDARY.has(tag)) out += ' ';
    i = lt + m[0].length;
  }
  return out;
}

/** Decode the entities that can paint a letter or an arrow into text, so a rule reads the character a visitor
 *  sees rather than the escape the file carries. Only the shapes this site emits. */
export const decode = (s) => s
  .replace(/&#([xX][0-9a-fA-F]+);/g, (_, n) => String.fromCodePoint(Number(`0${n}`)))
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&rarr;/g, '→').replace(/&larr;/g, '←')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
  .replace(/&#39;/g, "'").replace(/&quot;/g, '"');

/** Walk the served bytes. Each element gets its tag, attrs, start, end, own text (direct text nodes only,
 *  ' ' at every skipped-region boundary so a comment can neither glue two words nor hide a join) and parent.
 *  Raw-text and comment content is skipped — nothing outside painted text can raise a finding. */
export function walkPage(html) {
  const els = [];
  const stack = [];
  const top = () => (stack.length ? els[stack[stack.length - 1]] : null);
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) {
      const el = top();
      if (el) el.text += html.slice(i);
      break;
    }
    const el0 = top();
    if (el0) el0.text += html.slice(i, lt);
    if (html.startsWith('<!--', lt)) {
      const e = html.indexOf('-->', lt + 4);
      i = e < 0 ? html.length : e + 3;
      if (el0) el0.text += ' ';
      continue;
    }
    const m = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)\s*(\/?)>/y;
    m.lastIndex = lt;
    const hit = m.exec(html);
    if (!hit) {
      if (el0) el0.text += html.slice(lt, lt + 1);
      i = lt + 1;
      continue;
    }
    const tag = hit[2].toLowerCase();
    if (hit[1] === '/') {
      for (let k = stack.length - 1; k >= 0; k--) {
        const id = stack[k];
        if (els[id].tag === tag) {
          els[id].end = lt + hit[0].length;
          stack.length = k;
          break;
        }
      }
    } else if (!hit[4] && !VOID.has(tag)) {
      const el = { id: els.length, tag, attrs: (hit[3] || '').trim(), start: lt, end: -1, text: '', parent: top() ? top().id : null };
      els.push(el);
      stack.push(el.id);
      if (RAWTEXT.has(tag)) {
        const close = html.toLowerCase().indexOf(`</${tag}>`, lt);
        el.end = close < 0 ? html.length : close + tag.length + 3;
        i = el.end;
        for (let k = stack.length - 1; k >= 0; k--) {
          if (els[stack[k]].tag === tag) { stack.length = k; break; }
        }
        const p = top();
        if (p) p.text += ' ';
        continue;
      }
    }
    i = lt + hit[0].length;
  }
  for (const el of els) if (el.end < 0) el.end = html.length;
  return els;
}

/** One text stream to read: decoded, with every finding's byte context kept. Pure over the string, so the
 *  selftest plants in memory and never writes a page. */
function scanText(route, text, findings) {
  const t = decode(text);
  for (const [rule, re] of RULES) {
    re.lastIndex = 0;
    for (const m of t.matchAll(re)) {
      if (rule === 'digit-unit-join' && isUnitSuffix(t, m.index)) continue;
      findings.push({ rule, route, what: m[0], context: t.slice(Math.max(0, m.index - 30), m.index + 30) });
    }
  }
  for (const m of t.matchAll(PREP_RE)) {
    if (!ALLOWED.has(m[1])) {
      findings.push({ rule: 'preposition-slot', route, what: m[0].trim(), context: t.slice(Math.max(0, m.index - 30), m.index + 40) });
    }
  }
}

/** Pure verdict over {route, html} records: every element's own text, and every container's flow (its slice
 *  with markup stripped — the string an inline rendering concatenates, which is where "CostFree" lives).
 *  One finding per distinct (route, rule, string): a defect visible at three nesting levels is one defect. */
function verdict(pages) {
  const findings = [];
  for (const { route, html } of pages) {
    const clean = html.replace(/<!--[\s\S]*?-->/g, '');
    const els = walkPage(clean);
    for (const el of els) scanText(route, el.text, findings);
    for (const el of els) {
      if (el.start === el.end) continue;
      const hasKids = els.some((k) => k.parent === el.id);
      if (!hasKids) continue;
      scanText(route, flowText(clean.slice(el.start, el.end)), findings);
    }
  }
  const deduped = [];
  const dedupeSeen = new Set();
  for (const f of findings) {
    const key = `${f.rule}|${f.route}|${f.what}`;
    if (dedupeSeen.has(key)) continue;
    dedupeSeen.add(key);
    deduped.push(f);
  }
  return deduped;
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) {
    console.error(`check:word-boundary: no ${DIST} — run npm run build first`);
    return 2;
  }
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) { console.error('check:word-boundary: the build names no page route'); return 2; }
  const workerRendered = renderedRoutes(DIST);
  if (!workerRendered.length) {
    console.error('check:word-boundary: servedRoutes() holds no Worker-rendered route — the artifact or the snapshot is wrong (D117)');
    return 2;
  }
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) { console.error(`check:word-boundary: no page for ${route} — run npm run render:snapshot`); return 2; }
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  const findings = verdict(pages);
  if (show) {
    for (const f of findings) console.log(`${f.rule}  ${f.route}  ${JSON.stringify(f.what)}\n    …${f.context.replace(/\s+/g, ' ')}…`);
  }
  if (findings.length) {
    console.error(`check:word-boundary: FAIL — ${findings.length} text-boundary finding(s):`);
    for (const f of findings) {
      console.error(`  ${f.rule}  ${f.route}: ${JSON.stringify(f.what)} — fix the join (a space, a block boundary, or the word that does not belong there)`);
      console.error(`    …${f.context.replace(/\s+/g, ' ')}…`);
    }
    return 1;
  }
  console.log(`check:word-boundary: ok — ${routes.length} served routes (${workerRendered.length} Worker-rendered), every element's own text and flow clean on all four rule families (camel-join, digit-unit-join, letter-digit-join, arrow-glued, preposition-slot)`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;
  const cases = [];
  const plant = (name, html, wantRule) => cases.push({ name, html, wantRule });
  const control = (name, html) => cases.push({ name, html, wantRule: null });

  // plantings — each is the critique's own defect, in the shape it shipped @measured 2026-12-09 against the
  // pre-fix render (a28804c): the welded </dt><dd>, the sr-only + visible </span><span>, the 13<span>threads</span>.
  plant('camel-join: the /join <dl> stacking a label onto its value', page('<dl><div><dt>Cost</dt><dd>Free. It&#39;s nice to buy a drink.</dd></div></dl>'), 'camel-join');
  plant('camel-join: a single glued node', page('<p>PeopleUsually three to seven.</p>'), 'camel-join');
  plant('camel-join: Bring welded onto its own sentence', page('<dl><div><dt>Bring</dt><dd>Bring nothing.</dd></div></dl>'), 'camel-join');
  plant('digit-unit-join: the /chat count component', page('<p>13threads open in the club chat.</p>'), 'digit-unit-join');
  plant('digit-unit-join: numeral element welded to its unit span', page('<p data-thread-count-label>13<span class="text-label">threads</span></p>'), 'digit-unit-join');
  // Round-11 critique §3: the widened letter side and the mirror rule. "Dates19" is the nav badge's own
  // defect shape (@measured 2026-12-10 by reading `.design/rendered/index.html`: `>Dates<span …>19</span>`,
  // no space text node between the word and the pill).
  plant('letter-digit-join: the nav badge welding its numeral to the word', page('<a href="/dates">Dates<span data-nav-date="2026-12-19" class="nav-badge">19</span></a>'), 'letter-digit-join');
  plant('letter-digit-join: a single glued node', page('<p>Room19 is the venue.</p>'), 'letter-digit-join');
  plant('digit-unit-join: a letter run that is not a unit', page('<p>The badge is 20pixels tall.</p>'), 'digit-unit-join');
  plant('preposition-slot: the sr-only half welded to the visible half', page('<time><span class="sr-only">Wednesday, Dec 9 at </span><span>Today, 6:00 pm Central</span></time>'), 'preposition-slot');
  plant('preposition-slot: on Today in one node', page('<p>on Today only</p>'), 'preposition-slot');
  plant('arrow-glued: the tab qualifier', page('<p>opens in a new tab→</p>'), 'arrow-glued');
  plant('arrow-glued: the arrow as an entity', page('<p>opens in a new tab&rarr;</p>'), 'arrow-glued');
  plant('arrow-glued: the arrow welded by markup (the pre-fix anchor shape)', page('<a href="/chat">Join the chat<span class="sr-only"> on Discord, opens in a new tab</span><span aria-hidden="true">→</span></a>'), 'arrow-glued');

  // controls — the same sentences, with the boundary a reader needs
  control('a dt and a dd separated by whitespace', page('<dl><div><dt>Cost</dt>\n  <dd>Free. It&#39;s nice to buy a drink.</dd></div></dl>'));
  control('numeral beside a unit word', page('<p>13 threads open in the club chat.</p>'));
  // Round-11 §3 controls: the badge with its boundary, and the unit/ordinal exceptions the widened rule owes.
  control('the badge with a space text node', page('<a href="/dates">Dates <span data-nav-date="2026-12-19" class="nav-badge">19</span></a>'));
  control('a pixel measure', page('<p>The pill is 20px wide.</p>'));
  control('a millisecond measure', page('<p>The probe waits 250ms.</p>'));
  control('an ordinal', page('<p>The 2nd Saturday of the month.</p>'));
  control('a gigabyte figure', page('<p>16GB is plenty for this probe.</p>'));
  control('an uppercase unit figure', page('<p>The badge is 20PX tall.</p>'));
  control('a preposition before a proper noun', page('<p>Join and RSVP on Meetup or Facebook to hear about the next date.</p>'));
  control('a preposition before a weekday', page('<p>Every other Wednesday at 6 pm for a study session.</p>'));
  control('an arrow with its space', page('<p>When you&#39;re ready to come, see the dates →</p>'));
  control('a sentence-initial word', page('<p>Today, Wednesday, Dec 9 at 6:00 pm – 8:00 pm Central</p>'));
  control('a comment carrying the defect', page('<p>Real words<!-- CostFree 13threads at Today tab→ --> stay separate</p>'));
  control('text inside a script is not painted', page('<script>const CostFree = 13threads;</script><p>Painted words.</p>'));
  control('a block boundary is a newline, not a weld', page('<p>the questions a reader asks</p>\n<ol><li>Steps you can undo</li></ol>'));

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict([{ route: '/x', html: c.html }]);
    const rules = new Set(findings.map((f) => f.rule));
    if (c.wantRule === null) {
      if (findings.length) {
        console.error(`SELFTEST WRONG: control "${c.name}" produced ${findings.map((f) => `${f.rule}:${f.what}`).join(', ')}`);
        wrong++;
      }
    } else if (!rules.has(c.wantRule)) {
      console.error(`SELFTEST WRONG: planting "${c.name}" did not produce ${c.wantRule} (got ${[...rules].join(', ') || 'nothing'})`);
      wrong++;
    }
  }

  // the shipped artifact, as the clean control — a gate that cannot read the site cannot be trusted green
  if (existsSync(DIST)) {
    const routes = servedRoutes(DIST, OUT);
    const pages = [];
    for (const route of routes) {
      const file = pageFile(route, DIST, OUT);
      if (file) pages.push({ route, html: readFileSync(file, 'utf8') });
    }
    if (pages.length !== routes.length) { console.error('SELFTEST WRONG: the shipped control could not read every served route'); wrong++; }
    const shipped = verdict(pages);
    if (shipped.length) {
      console.error(`SELFTEST WRONG: the shipped artifact carries ${shipped.length} findings: ${shipped.map((f) => `${f.rule} ${f.route} ${JSON.stringify(f.what)}`).join('; ')}`);
      wrong++;
    }
    console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${routes.length}-route control`);
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:word-boundary:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:word-boundary:selftest: ok — every planting named, every control silent, the shipped artifact clean');
  return 0;
}

// Run only when invoked directly, never when imported (round-12 W1 imports the primitives above).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = isSelftest ? selftest() : main();
  process.exit(code);
}