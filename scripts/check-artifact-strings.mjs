#!/usr/bin/env node
// check:artifact-strings — W1 (round-12 critique §6, 2026-12-10): a defect closes only when the string or
// shape is ABSENT FROM EVERY BUILD ARTIFACT — HTML routes, events.ics, JSON-LD, og/twitter tags, share-image
// alt (§0). This is the all-artifact regex scan. `check:word-boundary` (round 10, S222/D622) already holds the
// four text-boundary families on the served HTML routes; this gate is its superset: the same families read off
// every artifact class, PLUS the fifth family the round found living where word-boundary does not look.
//
//   npm run check:artifact-strings            # every artifact class in dist/ + the render snapshot
//   npm run check:artifact-strings:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-artifact-strings.mjs --show
//
// THE FIVE FAMILIES (the critique §6 W1 list, measured against the live artifact before this gate was written):
//   camel-join         [a-z][A-Z]            "CostFree", "PeopleUsually" — a label welded to its value
//   digit-unit-join    [0-9][A-Za-z]         "13threads" — a numeral welded to its unit (unit/ordinal suffixes
//                                            ms, px, gb, kb, mb, tb, st, nd, rd, th are units, not welds — round-11 §3)
//   letter-digit-join  [A-Za-z][0-9]         "Dates19" — the mirror (round-11 §3: the nav badge weld)
//   colon-letter       :[A-Za-z]             "RSVP on:See this date…" — the round-12 find. A label ending in a
//                                            colon, welded to the link it introduces, in the text stream.
//   arrow-glued        [A-Za-z]→ or ↗        "tab→"
//   prep-slot          prep + one space + a capitalised NON-proper token   "at Today"
//
// THE TWO HTML SCAN MODELS, and why the colon family reads a different stream than the other four:
//   The four text-boundary families read the BLOCK-AWARE flow (`check-word-boundary`'s flowText): a boundary
//   between two block elements (</p><p>, </footer><section>) becomes a space, because the browser lays the two
//   boxes apart and the reader never sees them joined (S222/D622). Reading those boundaries as welds floods the
//   scan — measured 2026-12-10: a naive tag-strip reads 16–119 camel "findings" per route, every one a block
//   join like "club|Schedule". The flow model reads 0.
//   The colon family reads the CONCATENATED stream (tags stripped, NO space added at any boundary), because the
//   defect it hunts is a weld that survives exactly that strip: `<span>RSVP on:</span><a>See this date` carries
//   no whitespace between the two tags, so the text a visitor copies, a screen reader linearises and a curl
//   concatenation all read "RSVP on:See this date" — the shape §8's acceptance greps to 0. The flow model would
//   insert a space at the </span><a> boundary and miss it. Measured 2026-12-10: the concatenated colon scan over
//   the whole artifact (comments and script/style stripped) returns exactly ONE hit — the /dates label — and 0
//   elsewhere, so the family is specific, not a fire hose. URLs (://), mailto:/tel: and a colon followed by a
//   digit (a time) are not this rule's business.
//
// The non-HTML classes (ICS values, JSON-LD strings, og/twitter content, alt text) are plain strings: the five
// families read them directly, with URLs stripped first (an ICS DESCRIPTION carries a Discord invite code whose
// opaque letters-and-digits are not prose — measured 2026-12-10, they are the only camel/digit hits the raw scan
// finds, and they live inside the URL).
//
// Comments, <script>/<style>/<template> and attribute values are not painted text and are skipped. Instrument-
// blind states exit 2, not 0: no artifact, or a served-route set that is not servedRoutes() (D117).
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';
import { decode, walkPage, flowText, ALLOWED, PREPOSITIONS, isUnitSuffix } from './check-word-boundary.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

const PREP_RE = new RegExp(`\\b(?:${PREPOSITIONS.join('|')})[ \t]([A-Z][a-zA-Z]+)`, 'g');
// ICS properties whose VALUE is prose a subscriber reads (DTSTAMP/DTSTART/UID/… are machine fields, skipped by
// reading the value after the first colon and by not listing their names here).
const ICS_TEXT_PROPS = new Set(['DESCRIPTION', 'SUMMARY', 'X-WR-CALDESC', 'X-WR-CALNAME', 'LOCATION', 'TITLE', 'COMMENT']);

const push = (findings, route, where, rule, what, t, index) => {
  findings.push({
    route, where, rule,
    what: String(what).slice(0, 60),
    context: t.slice(Math.max(0, index - 30), index + 30).replace(/\s+/g, ' '),
  });
};

/** The four text-boundary families, over ALREADY-DECODED text. Shared by the HTML flow pass and the plain-string
 *  pass so a rule has one implementation. */
function applyFlow(route, where, t, findings) {
  for (const m of t.matchAll(/[a-z][A-Z]/g)) push(findings, route, where, 'camel-join', m[0], t, m.index);
  for (const m of t.matchAll(/[0-9][A-Za-z]/g)) {
    if (!isUnitSuffix(t, m.index)) push(findings, route, where, 'digit-unit-join', m[0], t, m.index);
  }
  for (const m of t.matchAll(/[A-Za-z][0-9]/g)) push(findings, route, where, 'letter-digit-join', m[0], t, m.index);
  for (const m of t.matchAll(/[A-Za-z](?:→|↗)/g)) push(findings, route, where, 'arrow-glued', m[0], t, m.index);
  for (const m of t.matchAll(PREP_RE)) {
    if (!ALLOWED.has(m[1])) push(findings, route, where, 'prep-slot', m[0].trim(), t, m.index);
  }
}

/** The colon family, over ALREADY-DECODED text. A colon immediately followed by a letter is a weld unless it is
 *  a scheme (mailto:/tel:) — a URL's `://` never matches (a slash follows the colon) and a time's colon is
 *  followed by a digit, so neither reaches this rule. */
function applyColon(route, where, t, findings) {
  for (const m of t.matchAll(/:([A-Za-z])/g)) {
    const before = t.slice(Math.max(0, m.index - 10), m.index + 1);
    if (/(?:mailto|tel|irc|sms|urn):$/i.test(before)) continue;
    push(findings, route, where, 'colon-letter', t.slice(Math.max(0, m.index - 8), m.index + 12), t, m.index);
  }
}

/** HTML element text / container flow: decode, then the four boundary families. */
const scanFlow = (route, where, rawText, findings) => applyFlow(route, where, decode(rawText), findings);
/** Concatenated stream: decode, then the colon family. */
const scanConcat = (route, where, rawText, findings) => applyColon(route, where, decode(rawText), findings);
/** An ISO 8601 instant (extended or the compact ICS form) is machine format: the `T` is the standard
 *  date/time separator and the digits around it are calendar fields, not a prose weld — the same
 *  exemption class as a URL's opaque letters-and-digits. @measured 2026-12-17: the MS87-c Event block's
 *  startDate/endDate read as four findings ("9T", "T1") on / and /dates until the instant was masked. */
const ISO_INSTANT = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?|\d{8}T\d{6}Z?/g;

/** A plain string (ICS value, JSON-LD string, og content, alt): URLs and instants stripped, then all five families. */
function scanPlain(route, where, raw, findings) {
  const t = decode(raw).replace(/(?:https?:\/\/|mailto:|tel:|irc:|sms:|urn:)\S+/gi, ' ').replace(ISO_INSTANT, ' ');
  applyFlow(route, where, t, findings);
  applyColon(route, where, t, findings);
}

/** Strip comments and raw-text elements, then every tag — adding NO space at any boundary. This is the string a
 *  curl concatenation / a copy-paste reads, and the only model under which the colon weld survives. */
function pureConcat(html) {
  let out = html.replace(/<!--[\s\S]*?-->/g, '');
  out = out.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, ' ');
  out = out.replace(/<[^>]+>/g, '');
  return out;
}

/** Unfold an ICS (RFC 5545 §3.1: a continued line starts with a space or tab) and split each record into its
 *  property name (before the first unquoted colon, minus parameters) and value. */
function unfoldIcs(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const recs = []; let joined = '';
  for (const ln of lines) {
    if (ln.startsWith(' ') || ln.startsWith('\t')) joined += ln.slice(1);
    else { if (joined) recs.push(joined); joined = ln; }
  }
  if (joined) recs.push(joined);
  const out = [];
  for (const r of recs) {
    const ci = r.indexOf(':');
    if (ci < 0) continue;
    out.push({ name: r.slice(0, ci).split(';')[0].trim().toUpperCase(), value: r.slice(ci + 1) });
  }
  return out;
}

/** Every string value inside a parsed JSON value (JSON-LD nests arbitrarily). */
function walkStrings(o, fn) {
  if (typeof o === 'string') { fn(o); return; }
  if (Array.isArray(o)) {
    for (const x of o) walkStrings(x, fn);
    return;
  }
  if (o && typeof o === 'object') {
    for (const x of Object.values(o)) walkStrings(x, fn);
  }
}

/** The pure verdict over collected artifacts. `pages` = [{route, html}]; `icsText` = events.ics bytes or null.
 *  One finding per distinct (route, rule, what): a defect visible at three nesting levels is one defect. */
function verdict(pages, icsText) {
  const findings = [];
  for (const { route, html } of pages) {
    const clean = html.replace(/<!--[\s\S]*?-->/g, '');
    const els = walkPage(clean);
    // the four boundary families: every element's own text, and every container's block-aware flow
    for (const el of els) scanFlow(route, 'node', el.text, findings);
    for (const el of els) {
      if (el.start === el.end) continue;
      const hasKids = els.some((k) => k.parent === el.id);
      if (!hasKids) continue;
      scanFlow(route, 'flow', flowText(clean.slice(el.start, el.end)), findings);
    }
    // the colon family: the concatenated stream (the shape a copy-paste / curl reads)
    scanConcat(route, 'concat', pureConcat(html), findings);
    // JSON-LD string values
    for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
      try { walkStrings(JSON.parse(m[1]), (s) => scanPlain(route, 'ld+json', s, findings)); } catch { /* malformed JSON-LD is not this gate's finding */ }
    }
    // og / twitter content
    for (const m of html.matchAll(/<meta[^>]+(?:og:|twitter:)[^>]+content="([^"]*)"/gi)) scanPlain(route, 'og', m[1], findings);
    // alt text (share-image alt included)
    for (const m of html.matchAll(/\balt="([^"]*)"/gi)) scanPlain(route, 'alt', m[1], findings);
  }
  if (icsText) {
    for (const { name, value } of unfoldIcs(icsText)) {
      if (ICS_TEXT_PROPS.has(name)) scanPlain('events.ics', name, value, findings);
    }
  }
  const deduped = []; const seen = new Set();
  for (const f of findings) {
    const key = `${f.rule}|${f.route}|${f.what}`;
    if (seen.has(key)) continue;
    seen.add(key); deduped.push(f);
  }
  return deduped;
}

/** Collect the HTML pages this gate judges: every served route (ADR-0012 — `/` and `/dates` are Worker-rendered
 *  and have no file in dist/client, so the render snapshot is read for them; D117). */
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
  if (!existsSync(DIST)) { console.error(`check:artifact-strings: no ${DIST} — run npm run build first`); return 2; }
  const got = collectPages();
  if (got.error) { console.error(`check:artifact-strings: ${got.error}`); return 2; }
  const icsFile = join(DIST, 'events.ics');
  const icsText = existsSync(icsFile) ? readFileSync(icsFile, 'utf8') : null;
  const findings = verdict(got.pages, icsText);
  if (show) {
    for (const f of findings) console.log(`${f.rule}  ${f.route} (${f.where})  ${JSON.stringify(f.what)}\n    …${f.context}…`);
  }
  if (findings.length) {
    console.error(`check:artifact-strings: FAIL — ${findings.length} concatenation finding(s) across the artifact:`);
    for (const f of findings) {
      console.error(`  ${f.rule}  ${f.route} (${f.where}): ${JSON.stringify(f.what)} — the string or shape is not absent from every artifact`);
      console.error(`    …${f.context}…`);
    }
    return 1;
  }
  const classes = `${got.pages.length} served routes (${got.workerRendered.length} Worker-rendered)${icsText ? ' + events.ics' : ''} + JSON-LD + og/twitter + alt`;
  console.log(`check:artifact-strings: ok — ${classes}, every one of the five families (camel-join, digit-unit-join, letter-digit-join, colon-letter, arrow-glued, prep-slot) reads 0`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body>${body}</body></html>`;
  const cases = [];
  const plant = (name, pages, icsText, wantRule) => cases.push({ name, pages, icsText, wantRule });
  const control = (name, pages, icsText) => cases.push({ name, pages, icsText, wantRule: null });

  // --- plantings: the critique's own defects, in the shape they ship ---
  plant('camel-join: the <dl> stacking a label onto its value (round 10)',
    [{ route: '/x', html: page('<dl><div><dt>Cost</dt><dd>Free. It&#39;s nice to buy a drink.</dd></div></dl>') }], null, 'camel-join');
  plant('camel-join: a single glued node',
    [{ route: '/x', html: page('<p>PeopleUsually three to seven.</p>') }], null, 'camel-join');
  plant('letter-digit-join: the nav badge welding its numeral to the word (round 11)',
    [{ route: '/x', html: page('<a href="/dates">Dates<span data-nav-date="2026-12-19" class="nav-badge">19</span></a>') }], null, 'letter-digit-join');
  plant('digit-unit-join: numeral welded to its unit span',
    [{ route: '/x', html: page('<p data-thread-count-label>13<span class="text-label">threads</span></p>') }], null, 'digit-unit-join');
  plant('arrow-glued: the tab qualifier',
    [{ route: '/x', html: page('<p>opens in a new tab→</p>') }], null, 'arrow-glued');
  plant('prep-slot: a preposition welded to a state word',
    [{ route: '/x', html: page('<p>Join at Today only</p>') }], null, 'prep-slot');
  // THE round-12 find: the colon weld, which only the concatenated stream reads.
  plant('colon-letter: the /dates "RSVP on:" label welded to its calendar exit (round 12 §1)',
    [{ route: '/dates', html: page('<div data-exit-line><span class="text-label">RSVP on:</span><a href="https://mobilizon.example/x" data-cta="calendar-event">See this date on the club calendar<span class="sr-only">, opens in a new tab</span></a></div>') }], null, 'colon-letter');
  plant('colon-letter: a colon weld in one node',
    [{ route: '/x', html: page('<p>Bring:nothing is the rule</p>') }], null, 'colon-letter');
  // the non-HTML classes
  plant('camel-join in an ICS DESCRIPTION',
    [], 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:CostFree. Bring a question.\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n', 'camel-join');
  plant('colon-letter in an ICS SUMMARY',
    [], 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nSUMMARY:RSVP on:See this date\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n', 'colon-letter');
  plant('camel-join in a JSON-LD string',
    [{ route: '/x', html: page('<script type="application/ld+json">{"name":"CostFree","about":"a math club"}</script><p>clean</p>') }], null, 'camel-join');
  plant('camel-join in an og tag',
    [{ route: '/x', html: page('<meta property="og:title" content="CostFree math"><p>clean</p>') }], null, 'camel-join');
  plant('camel-join in an alt',
    [{ route: '/x', html: page('<img src="/a.svg" alt="CostFree plate"><p>clean</p>') }], null, 'camel-join');
  // The instant mask must not blind the gate: a weld ADJACENT to a masked instant still fires.
  plant('letter-digit-join beside a masked ISO instant',
    [{ route: '/x', html: page('<script type="application/ld+json">{"startDate":"2026-12-19T12:00:00-06:00","name":"Social1"}</script><p>clean</p>') }], null, 'letter-digit-join');

  // --- controls: the same sentences with the boundary a reader needs, and the exceptions ---
  control('a dt and a dd separated by whitespace',
    [{ route: '/x', html: page('<dl><div><dt>Cost</dt>\n  <dd>Free. It&#39;s nice to buy a drink.</dd></div></dl>') }], null);
  control('the exit line with the label gone (the round-12 fix)',
    [{ route: '/dates', html: page('<div data-exit-line><a href="https://mobilizon.example/x" data-cta="calendar-event">See this date on the club calendar<span class="sr-only">, opens in a new tab</span></a></div>') }], null);
  control('a numeral beside a unit word',
    [{ route: '/x', html: page('<p>13 threads open in the club chat.</p>') }], null);
  control('a pixel measure and an ordinal',
    [{ route: '/x', html: page('<p>The pill is 20px wide, the 2nd Saturday.</p>') }], null);
  control('a preposition before a proper noun',
    [{ route: '/x', html: page('<p>Join and RSVP on Meetup or Facebook to hear about the next date.</p>') }], null);
  control('a prose colon with its space',
    [{ route: '/x', html: page('<p>Note: the date is also posted on the club pages.</p>') }], null);
  control('a URL and a mailto are not colon welds',
    [{ route: '/x', html: page('<p>Visit https://mathloco.org or mailto:club@example.org.</p>') }], null);
  control('an ICS URL invite code is not prose',
    [], 'BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\nUID:1\r\nDESCRIPTION:Join us at https://discord.com/invite/wx5S7YJSkU today\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n');
  control('a JSON-LD URL string',
    [{ route: '/x', html: page('<script type="application/ld+json">{"url":"https://mathloco.org/dates","name":"Matheapolis"}</script><p>clean</p>') }], null);
  // The MS87-c shape itself: a schema.org Event block's instants are machine data, not prose welds.
  control('a JSON-LD Event block reads clean (the MS87-c shape)',
    [{ route: '/x', html: page('<script type="application/ld+json">{"@context":"https://schema.org","@type":"Event","name":"Social","startDate":"2026-12-19T12:00:00-06:00","endDate":"2026-12-19T13:00:00-06:00","location":{"name":"Angel Food Bakery"}}</script><p>clean</p>') }], null);

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict(c.pages, c.icsText);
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

  if (wrong) { console.error(`check:artifact-strings:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:artifact-strings:selftest: ok — every planting named, every control silent, the shipped artifact clean across every class');
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const code = isSelftest ? selftest() : main();
  process.exit(code);
}