#!/usr/bin/env node
// check:stray-number — a page may not paint a number on its own, with nothing saying what it counts.
//
//   npm run check:stray-number            # over every served route (dist/client + the render snapshot)
//   npm run check:stray-number:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-stray-number.mjs --show   # every bare number found, with its element and byte offset
//
// WHY (the operator's ask of 2026-12-08: "I see a stray '0' in a few places on the /dates page").
// The producer was a template guard that tested a number instead of comparing it - `{list.length && <Markup/>}` -
// and Astro renders a falsy number as text, so an empty list painted a literal `0`. Two of the four guards in
// `src/` were firing on `/dates` @measured 2026-12-08 in `.design/rendered/dates.html` (the snapshot the gates
// read; `/` and `/dates` are `prerender = false`, so `dist/client` holds no file for them, ADR-0012): a `0` at the
// top of a date row and a `0` between the sign-up band's comments. `check:falsy-render` kills that producer at the
// source; this gate is the artifact half, and it is deliberately wider than the producer. A number painted alone
// is a defect whatever produced it: a count of nothing, an index, an off-by-one, a truncated label. A reader who
// sees `0` above a meeting row cannot tell which, and neither can a gate that only looks at source. (**S216**, **D612**.)
//
// The rule, stated as the reader would state it: **every integer the artifact paints on its own has to be
// declared by a handle that says what it is.** The handle is an attribute on the number's own element or on an
// ancestor; the table below is the whole vocabulary, and each entry names the ruling that put it there. A number
// glued to a word (`13 threads`, `© 2026`) is not "on its own" and is not this rule's business.
//
// What FAILS:  stray-number  - an element whose entire own text (comments, `<script>` and `<style>` are not text)
//                             is one integer, and neither it nor any ancestor carries a declared handle.
// What stays SILENT (each is a control in the selftest): a number inside a comment, inside `<script>`/`<style>`,
// inside an attribute, or beside other words; a declared leaf day number (`data-leaf` / `data-event-rail`); a
// declared status code (`data-status-code`); and a number split in two by markup (`1<!--x-->2`), which this gate
// reads as text "1 2" - a known limit, written here rather than discovered later.
// Instrument-blind states exit **2**, not 0: no artifact, or a scanned route set that is not `servedRoutes()`, or
// a denominator with no Worker-rendered route (D117: a gate that audits every page and audits five passes by not looking).
import { existsSync, readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { servedRoutes, pageFile, renderedRoutes } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const show = args.includes('--show');
const DIST = (() => { const i = args.indexOf('--dist'); return resolve(i < 0 ? 'dist/client' : args[i + 1]); })();

/** The whole vocabulary of declared number surfaces. A number with no handle is a finding; a handle with no
 *  ruling beside it is a hole in this table, so each row names the ruling that put it here. */
const NUMBER_HANDLES = [
  ['data-leaf', 'the date leaf - the day as a block, not a sentence (MS78, S194, D589)'],
  ['data-event-rail', 'the rail the leaf sits in (MS78, S194, D589)'],
  ['data-status-code', 'the HTTP status a not-found page prints as its own subtitle (S216, D612)'],
  ['data-thread-count-label', 'the thread group count on /chat — the display-2 numeral the column’s own word labels ("13 threads"), round 9 §6 (composition brief 2026-12-09, D614); the word is a sibling span, so the numeral’s own text is the number alone'],
  ['data-proof-stat', 'the founding-year numeral in the / hero proof stats row (D704, review 2026-12-21): the micro label beneath it names what it counts, the same sibling-word shape as data-thread-count-label; the rating is a decimal and outside this rule'],  
  // The nav badge's `data-nav-date` handle left this table with the chip itself (operator ruling 2026-12-14):
  // a handle no surface carries is a hole in the vocabulary, not a declaration.
];

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAWTEXT = new Set(['script', 'style', 'template', 'head']);

/** Walk the bytes a visitor is served. Comments and raw-text elements are skipped, so nothing outside painted text
 *  can raise or hide a finding, and every offset printed is an offset in the real file. */
function walkPage(html) {
  const els = new Map();        // id -> {id, tag, attrs, start, text, parent}
  const stack = [];
  let i = 0, id = 0;
  const addText = (s, e) => {
    if (e <= s) return;
    const cur = stack[stack.length - 1];
    if (cur === undefined) return;
    const el = els.get(cur);
    el.text += html.slice(s, e);
  };
  // A skipped region (a comment, a raw-text element) is not painted text, but it is a WORD BOUNDARY: without
  // this, `<p>1<!--x-->2</p>` reads as one element painting "12" and the gate flags a number no reader sees
  // glued. The first draft read it as "12" @measured 2026-12-08; a space keeps "1 2" apart, which is what the
  // file's own header always claimed the gate reads.
  const addSpace = () => {
    const cur = stack[stack.length - 1];
    if (cur === undefined) return;
    els.get(cur).text += ' ';
  };
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { addText(i, html.length); break; }
    addText(i, lt);
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? html.length : e + 3; addSpace(); continue; }
    const m = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:[^>"']|"[^"]*"|'[^']*')*)\s*(\/?)>/y;
    m.lastIndex = lt;
    const hit = m.exec(html);
    if (!hit) { addText(lt, lt + 1); i = lt + 1; continue; }
    const closing = hit[1] === '/';
    const tag = hit[2].toLowerCase();
    const selfClose = hit[4] === '/';
    if (closing) {
      for (let k = stack.length - 1; k >= 0; k--) if (els.get(stack[k]).tag === tag) { stack.length = k; break; }
    } else if (!selfClose && !VOID.has(tag)) {
      const mine = ++id;
      els.set(mine, { id: mine, tag, attrs: (hit[3] || '').trim(), start: lt, text: '', parent: stack[stack.length - 1] ?? null });
      stack.push(mine);
      if (RAWTEXT.has(tag)) {                       // head/script/style content is not painted text
        const close = new RegExp('</' + tag + '>', 'i');
        const re = close.exec(html.slice(lt));
        i = re ? lt + re.index + re[0].length : html.length;
        for (let k = stack.length - 1; k >= 0; k--) if (els.get(stack[k]).tag === tag) { stack.length = k; break; }
        addSpace();                                 // the popped element's slot is a boundary, not glue
        continue;
      }
    }
    i = lt + hit[0].length;
  }
  return els;
}

const declaredBy = (el, els) => {
  for (let cur = el; cur; cur = cur.parent == null ? null : els.get(cur.parent)) {
    for (const [attr, why] of NUMBER_HANDLES) {
      const mm = new RegExp(`\\b${attr}(\\s*=\\s*"([^"]*)"|\\s*=\\s*'([^']*)'|\\s*[\\s>]|$)`, 'i').exec(cur.attrs || '');
      if (mm) return { attr, value: (mm[2] ?? mm[3] ?? '').trim(), via: cur.tag, why };
    }
  }
  return null;
};

/** Pure verdict over {route, html} records so the selftest plants in memory and never writes a page. */
function verdict(pages) {
  const fail = [];
  const found = [];
  let elements = 0;
  for (const p of pages) {
    const els = walkPage(p.html);
    elements += els.size;
    for (const el of els.values()) {
      const t = el.text.replace(/\s+/g, ' ').trim();
      if (!/^\d+$/.test(t)) continue;
      const d = declaredBy(el, els);
      found.push({ route: p.route, number: t, tag: el.tag, attrs: el.attrs, offset: el.start, declared: d });
      if (d) continue;
      fail.push(
        `${p.route} @byte ${el.start}: <${el.tag}${el.attrs ? ' ' + el.attrs.slice(0, 90) : ''}> paints ${t} as its ` +
        `entire own text with no handle saying what it is - a number on its own is what the operator saw on ` +
        `/dates on 2026-12-08. Declare it (one of ${NUMBER_HANDLES.map(([a]) => a).join(', ')}) or paint the words ` +
        `that say what it counts (**S216**, **D612**).`
      );
    }
  }
  return { fail, found, elements };
}

function readPages() {
  const routes = servedRoutes(DIST);
  const pages = [];
  const skipped = [];
  for (const r of routes) {
    const f = pageFile(r, DIST);
    if (!f) { skipped.push(r); continue; }
    pages.push({ route: r, html: readFileSync(f, 'utf8') });
  }
  return { routes, pages, skipped };
}

function guardLines(routes, pages, v) {
  const rendered = renderedRoutes(DIST);
  const got = pages.map((p) => p.route);
  const lines = [];
  let ok = true;
  // Parser assertion (the dead-parser trap this gate produced on its first draft): a walker whose tag regex
  // quietly matches nothing reads zero elements, reports zero numbers, and exits 0. A gate that audits nothing
  // and says "ok" is the defect D117 names, so the element count is part of the guard, not a footnote.
  if (v.elements < pages.length * 20) {
    ok = false;
    lines.push(`  guard: instrument-blind - the walker read ${v.elements} elements across ${pages.length} pages (< ${pages.length * 20}); a parser that matches no tags finds no numbers and cannot be trusted green`);
  } else lines.push(`  guard: parser read ${v.elements} elements across ${pages.length} pages`);
  if (got.length !== routes.length || routes.some((r) => !got.includes(r))) {
    ok = false;
    lines.push(`  guard: route set disagrees with servedRoutes() (${routes.length} routes, ${got.length} readable) - refusing to call this a clean run`);
  } else lines.push(`  guard: ${got.length} served routes read, each off its own file (no hand-kept list)`);
  const renderedRead = rendered.filter((r) => got.includes(r));
  if (!renderedRead.length) { ok = false; lines.push(`  guard: no Worker-rendered route in the denominator (${rendered.join(', ') || 'none rendered'}) - the half of the site where the stray 0 appeared is unaudited`); }
  else lines.push(`  guard: ${renderedRead.length} Worker-rendered route(s) in the denominator (${renderedRead.join(', ')})`);
  return { ok, lines };
}

function runGate() {
  if (!existsSync(DIST)) {
    console.error(`check:stray-number: no artifact at ${DIST} - run \`npm run build && node scripts/render-snapshot.mjs\` first. This gate reads served pages, so a run with no pages audits nothing.`);
    return 2;
  }
  const { routes, pages, skipped } = readPages();
  if (skipped.length) { console.error(`check:stray-number: instrument-blind - no readable file for ${skipped.join(', ')} (a server-rendered route with no snapshot is the ADR-0012 hole, see check:render-snapshot)`); return 2; }
  const v = verdict(pages);
  const g = guardLines(routes, pages, v);
  for (const l of g.lines) console.log(l);
  if (!g.ok) return 2;
  const { fail, found } = v;
  if (fail.length) {
    console.error(`check:stray-number: ${fail.length} problem(s)`);
    for (const f of fail) console.error('  - ' + f);
    return 1;
  }
  console.log(
    `check:stray-number: ok - ${pages.length} served routes read; ${found.length} integer(s) painted on their own, ` +
    `every one declared by a handle (${NUMBER_HANDLES.map(([a, w]) => `${a}: ${w}`).join('; ')}); no undeclared ` +
    `number on any page`
  );
  return 0;
}

// Plantings mutate the page strings the gate reads; no file under dist/ or .design/rendered/ is written.
const firstRow = (html) => { const m = /<li[^>]*data-surface="row"[^>]*>/.exec(html); return m ? m.index + m[0].length : -1; };

const PLANTINGS = [
  ['a bare 0 at the top of a date row - the shipped defect, re-planted', (p) => p.map((x) => x.route !== '/dates' ? x : { ...x, html: x.html.slice(0, firstRow(x.html)) + '0' + x.html.slice(firstRow(x.html)) })],
  ['a bare 0 in a wrapper div - the band-comment half of the same defect', (p) => p.map((x) => x.route !== '/dates' ? x : { ...x, html: x.html.replace('<main', '<div class="mt-6">0</div><main', 1) })],
  ['a count painted with no label and no handle (a 13 with nothing to say what it counts)', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<p class="text-body">13</p><main', 1) })],
  ['a number produced somewhere else: a bare 2026 painted as its own paragraph', (p) => p.map((x) => x.route !== '/past' ? x : { ...x, html: x.html.replace('<main', '<p>2026</p><main', 1) })],
  ['a declared handle stripped off the number it declared (the 404 line loses data-status-code)', (p) => p.map((x) => x.route !== '/404' ? x : { ...x, html: x.html.replace('data-status-code="404"', 'data-was-status-code="404"') })],
];

const CONTROLS = [
  ['a declared date leaf keeps its day number silent', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<div aria-hidden="true" data-leaf data-event-rail><p class="text-heading tabular-nums">9</p></div><main', 1) })],
  ['a declared status code keeps its number silent', (p) => p.map((x) => x.route !== '/404' ? x : { ...x, html: x.html.replace('<main', '<div data-status-code="410">410</div><main', 1) })],
  ['a number inside a comment stays silent', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<!-- 0 --><main', 1) })],
  ['a number inside <script> stays silent', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<script>var n = 0;</script><main', 1) })],
  ['a number beside words stays silent', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<p class="text-body">13 threads ran this season</p><main', 1) })],
  ['a number in an attribute stays silent', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<div data-standing-count="4"></div><main', 1) })],
  ['a number split by markup stays silent (the known limit, named here)', (p) => p.map((x) => x.route !== '/join' ? x : { ...x, html: x.html.replace('<main', '<p>1<!--x-->2</p><main', 1) })],
];

// The assertions that keep the instrument honest rather than green: the denominator, the exemption table, and the
// parser itself. Each answers against the data the gate just read, so a planted defect cannot be what proves them.
const ASSERTS = [
  ['denominator', (ctx) => {
    const plantedSet = PLANTINGS[0][1](ctx.pages).map((p) => p.route).join(' ');
    const served = ctx.pages.map((p) => p.route).join(' ');
    if (plantedSet !== served) return [false, 'the planted set is not the served set - a planting outside the denominator measures nothing (D265)'];
    if (!ctx.pages.some((p) => renderedRoutes(DIST).includes(p.route))) return [false, 'no Worker-rendered route in the denominator - the half where the stray 0 appeared is unaudited'];
    return [true, `${ctx.pages.length} routes planted into, including the Worker-rendered half (${renderedRoutes(DIST).join(', ')})`];
  }],
  ['handle table', () => {
    if (NUMBER_HANDLES.some(([, why]) => !/S\d{3}|D\d{3}/.test(why))) return [false, 'an exemption names no ruling'];
    return [true, `${NUMBER_HANDLES.length} declared number surfaces, each naming its ruling`];
  }],
  ['parser + exemption', (ctx) => {
    // The shipped artifact DOES paint integers on their own (every date leaf's day, the 404 code), so a clean run
    // has to SEE them and name the handle that clears each one. A walker matching no tags finds none, prints ok,
    // and audits nothing - the shape this file's first draft produced.
    const found = ctx.shipped.found;
    const declared = found.filter((f) => f.declared);
    if (found.length < 3) return [false, `only ${found.length} integer(s) read off the shipped pages - the walker is not reading painted text`];
    if (declared.length !== found.length) return [false, `${found.length} integer(s) read, ${declared.length} declared - a handle stopped matching its number`];
    return [true, `${found.length} declared integer(s) read (${found.map((f) => `${f.route}=${f.number}/${f.declared.attr}`).join(', ')})`];
  }],
];

function runSelftest() {
  if (!existsSync(DIST)) { console.error(`check:stray-number:selftest: no artifact at ${DIST} - the plantings mutate served pages, so build first (npm run verify)`); return 2; }
  const { routes, pages, skipped } = readPages();
  if (skipped.length) { console.error(`check:stray-number:selftest: no readable file for ${skipped.join(', ')} - the selftest cannot plant into pages it cannot read`); return 2; }
  // Zero state (from 2026-12-20): the live /dates paints no row for the bare-0-in-a-row planting. Plant it
  // against a frozen dated render (2026-12-18) instead (D265).
  const datesPage = pages.find((p) => p.route === '/dates');
  if (datesPage && !datesPage.html.includes('data-surface="row"')) {
    const FROZEN_OUT = resolve('.design/rendered-stray-number-selftest');
    const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
    if (frozenRender.status !== 0) { console.error(`check:stray-number:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); return 1; }
    datesPage.html = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
  }
  const shipped = verdict(pages);
  const g = guardLines(routes, pages, shipped);
  for (const l of g.lines) console.log(l);
  if (!g.ok) return 2;
  if (shipped.fail.length) {
    console.error('check:stray-number:selftest: the shipped artifact already fails the gate - fix it before trusting the selftest');
    for (const f of shipped.fail) console.error('  - ' + f);
    return 1;
  }

  let cases = 0, wrong = 0;
  for (const [label, mutate] of PLANTINGS) {
    cases++;
    const planted = mutate(pages);
    const changed = planted.some((p, i) => p.html !== pages[i].html);
    if (!changed) { wrong++; console.error(`  NO-OP PLANTING (measures nothing): ${label}`); continue; }
    const fail = verdict(planted).fail;
    if (fail.length) console.log(`  caught: ${label} -> ${fail[0]}`);
    else { wrong++; console.error(`  NOT caught: ${label}`); }
  }
  for (const [label, mutate] of CONTROLS) {
    cases++;
    const fail = verdict(mutate(pages)).fail;
    if (fail.length) { wrong++; console.error(`  FALSE POSITIVE: ${label} -> ${fail[0]}`); }
    else console.log(`  silent: ${label}`);
  }
  for (const [label, run] of ASSERTS) {
    cases++;
    const [ok, msg] = run({ pages, shipped });
    if (ok) console.log(`  ${label}: ${msg}`);
    else { wrong++; console.error(`  ${label.toUpperCase()}: ${msg}`); }
  }

  if (wrong) { console.error(`check:stray-number:selftest: ${wrong} of ${cases} cases wrong`); return 1; }
  console.log(`check:stray-number:selftest: ${cases} cases, 0 wrong (${PLANTINGS.length} plantings named, ${CONTROLS.length + ASSERTS.length} controls held) @measured ${new Date().toISOString().slice(0, 10)} by \`node scripts/check-stray-number.mjs --selftest\` (Linux native, Node ${process.versions.node})`);
  return 0;
}

if (selftest) process.exit(runSelftest());
if (show) {
  const { pages } = readPages();
  const { found } = verdict(pages);
  for (const f of found) console.log(`${f.route} @byte ${f.offset}: ${f.number} in <${f.tag} ${f.attrs.slice(0, 90)}> ${f.declared ? 'declared by ' + f.declared.attr + ' on <' + f.declared.via + '>' : 'UNDECLARED'}`);
  process.exit(0);
}
process.exit(runGate());
