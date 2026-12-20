#!/usr/bin/env node
// check:component-parity — a component rendered on N routes renders identically on all of them (round 10 §4, W3, P0).
//
//   npm run check:component-parity            # over every served route (dist/client + the render snapshot)
//   npm run check:component-parity:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-component-parity.mjs --show   # the surface census, per route
//
// WHY (round 10 critique, 2026-12-09, §1b "component parity", ruling S222/D622). "A component rendered on N
// routes must render identically. The `<dl>` does not (`/` stacks, `/join` inlines). The meeting module does
// not (badge on 2 routes, sentence on 2). This class of bug is invisible to any per-route gate." The meeting
// module's own header states the principle this gate enforces: a module that takes its words per route is two
// modules — the pre-fix band painted "see the dates" on /chat and "all the dates" on /join, the same handle,
// the same date, two renderings. "Today: red."
//
// The interface is the handle (D173): every component surface that must be invariant carries a
// `data-surface` value, and this gate reads the served pages by that handle.
//   FAIL parity-structure   one surface's instances, on 2+ distinct routes, do not share one SHAPE — the tag
//                           sequence with every element's `class` attribute kept, all other attributes dropped
//                           and all text emptied (inter-node whitespace kept as single spaces). Shape is the
//                           critique's (a) identical class attribute + (b) identical child element sequence +
//                           (c) identical inter-node whitespace, in one comparison.
//   FAIL parity-text        two instances of one surface claim the SAME fact (same `data-date` and
//                           `data-venue-key`) yet are not byte-identical once comments are stripped. Same fact,
//                           same handle, different bytes is the pre-fix defect exactly: the words differed
//                           because the label was a prop.
//
// What stays SILENT, by ruling, not by accident:
//   - instances of one surface on the SAME route (two /dates rows, three /past rows) are compared for shape
//     only within their fact, never forced byte-identical across different dates: two different meetings are
//     two facts, and a row is data, not chrome. Rule 2 still applies to them when the fact matches.
//   - the `<dl>` the critique names is not a parity surface in the shipped tree: D4 rules its rows per route
//     (the /join merge clause), and the two lists carry no shared handle. A future ruling that makes the
//     particulars list one component adds the handle, and this gate reads it automatically.
//   - the empty-calendar state paints no meeting band anywhere; with zero instances the gate exits 2 rather
//     than print green it did not earn (D117).
//
// Instrument-blind states exit 2: no artifact, no page, or a parser that sees no `data-surface` element at all.
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, pageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const isSelftest = args.includes('--selftest');
const show = args.includes('--show');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return resolve(i < 0 ? dflt : args[i + 1]); };
const DIST = argOne('--dist', 'dist/client');
const OUT = argOne('--out', '.design/rendered');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
const RAWTEXT = new Set(['script', 'style', 'template', 'head']);
const TAG_RE = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>'"])*)\s*(\/?)>/y;

/** Walk the served bytes (comments stripped first). Each element: tag, attrs, start, end, parent. */
function walkPage(html) {
  const els = [];
  const stack = [];
  const top = () => (stack.length ? els[stack[stack.length - 1]] : null);
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    if (html.startsWith('<!--', lt)) { const e = html.indexOf('-->', lt + 4); i = e < 0 ? html.length : e + 3; continue; }
    TAG_RE.lastIndex = lt;
    const hit = TAG_RE.exec(html);
    if (!hit) { i = lt + 1; continue; }
    const tag = hit[2].toLowerCase();
    if (hit[1] === '/') {
      for (let k = stack.length - 1; k >= 0; k--) { const id = stack[k]; if (els[id].tag === tag) { els[id].end = lt + hit[0].length; stack.length = k; break; } }
    } else if (!hit[4] && !VOID.has(tag)) {
      const el = { id: els.length, tag, attrs: (hit[3] || '').trim(), start: lt, end: -1, parent: top() ? top().id : null };
      els.push(el);
      stack.push(el.id);
      if (RAWTEXT.has(tag)) {
        const close = html.toLowerCase().indexOf(`</${tag}>`, lt);
        el.end = close < 0 ? html.length : close + tag.length + 3;
        i = el.end;
        for (let k = stack.length - 1; k >= 0; k--) { if (els[stack[k]].tag === tag) { stack.length = k; break; } }
        continue;
      }
    }
    i = lt + hit[0].length;
  }
  for (const el of els) if (el.end < 0) el.end = html.length;
  return els;
}

/** The surface instances a page paints: {surface, route, slice, date, venue} — slice is the element's own outer
 *  markup with comments already gone, which is what parity-text compares. */
function surfaceInstances(html, route) {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '');
  const els = walkPage(clean);
  const out = [];
  for (const el of els) {
    const sm = /\bdata-surface\s*=\s*"([^"]*)"/.exec(el.attrs);
    if (!sm) continue;
    const date = /\bdata-date\s*=\s*"([^"]*)"/.exec(el.attrs)?.[1] ?? '';
    const venue = /\bdata-venue-key\s*=\s*"([^"]*)"/.exec(el.attrs)?.[1] ?? '';
    out.push({ surface: sm[1], route, slice: clean.slice(el.start, el.end), date, venue });
  }
  return out;
}

/** The shape: tag sequence + every `class` kept, every other attribute dropped, every text node emptied but
 *  inter-node whitespace kept as a single space. Two renderings of one component share a shape whatever the
 *  data inside says; two drawings of one component do not. */
function shape(slice) {
  let out = '';
  let i = 0;
  while (i < slice.length) {
    const lt = slice.indexOf('<', i);
    if (lt < 0) {
      const text = slice.slice(i);
      if (/\S/.test(text)) { /* emptied */ } else if (text) out += ' ';
      break;
    }
    const text = slice.slice(i, lt);
    if (/\S/.test(text)) { /* emptied */ } else if (text) out += ' ';
    TAG_RE.lastIndex = lt;
    const m = TAG_RE.exec(slice);
    if (!m) { out += ' '; i = lt + 1; continue; }
    const cls = /\bclass\s*=\s*"([^"]*)"/.exec(m[3]);
    if (m[1] === '/') out += `</${m[2].toLowerCase()}>`;
    else out += `<${m[2].toLowerCase()}${cls ? ` class="${cls[1]}"` : ''}${m[4] ? ' /' : ''}>`;
    i = lt + m[0].length;
  }
  return out.replace(/ {2,}/g, ' ');
}

/** First difference between two strings, as a named fact for the finding. */
function firstDiff(a, b) {
  let i = 0;
  while (i < Math.min(a.length, b.length) && a[i] === b[i]) i++;
  return { at: i, a: a.slice(Math.max(0, i - 25), i + 30), b: b.slice(Math.max(0, i - 25), i + 30) };
}

/** Surfaces whose shape is ruled per-route by round 21 §2 (letter 2026-12-17): the zero state paints a one-line homeLine on / and a body + two links on /dates - two different answers to the same state, by the letter's own spec, not two renderings of one component. Parity is held for every other surface. Trigger: a future letter re-specifying the zero state as one shared shape. */
const PARITY_EXEMPT = new Set(['no-next-meeting']);

/** Pure verdict over {route, html} records. */
function verdict(pages) {
  const findings = [];
  const instances = [];
  for (const { route, html } of pages) instances.push(...surfaceInstances(html, route));

  const bySurface = new Map();
  for (const inst of instances) {
    if (!bySurface.has(inst.surface)) bySurface.set(inst.surface, []);
    bySurface.get(inst.surface).push(inst);
  }

  for (const [surface, list] of bySurface) {
    if (PARITY_EXEMPT.has(surface)) continue; // §2 rules the zero-state shape per route
    const routes = new Set(list.map((i) => i.route));
    // rule 1: cross-route structural parity
    if (routes.size > 1) {
      const shapes = new Map();
      for (const inst of list) {
        const sh = shape(inst.slice);
        if (!shapes.has(sh)) shapes.set(sh, []);
        shapes.get(sh).push(inst.route);
      }
      if (shapes.size > 1) {
        const [firstShape, firstRoutes] = [...shapes.entries()][0];
        const rest = [...shapes.entries()].slice(1);
        for (const [sh, rs] of rest) {
          const d = firstDiff(firstShape, sh);
          findings.push({
            rule: 'parity-structure', surface,
            route: rs.join(' + '),
            what: `surface "${surface}" renders ${shapes.size} shapes across ${routes.size} routes (${rs.join(' + ')} vs ${firstRoutes.join(' + ')}); first difference at ${d.at}: …${d.a.replace(/\s+/g, ' ')}… vs …${d.b.replace(/\s+/g, ' ')}…`,
          });
        }
      }
    }
    // rule 2: same fact, same bytes
    const byFact = new Map();
    for (const inst of list) {
      const key = `${inst.date}|${inst.venue}`;
      if (!byFact.has(key)) byFact.set(key, []);
      byFact.get(key).push(inst);
    }
    for (const [key, group] of byFact) {
      if (group.length < 2) continue;
      const [base, ...others] = group;
      for (const other of others) {
        if (base.slice === other.slice) continue;
        const d = firstDiff(base.slice, other.slice);
        findings.push({
          rule: 'parity-text', surface,
          route: `${base.route} vs ${other.route}`,
          what: `surface "${surface}" claims the same fact (${key}) on ${base.route} and ${other.route} but the bytes differ at ${d.at}: …${d.a.replace(/\s+/g, ' ')}… vs …${d.b.replace(/\s+/g, ' ')}… — one fact, one rendering (a module that takes its words per route is two modules)`,
        });
      }
    }
  }
  return { findings, instances, bySurface };
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) {
    console.error(`check:component-parity: no ${DIST} — run npm run build first`);
    return 2;
  }
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) { console.error('check:component-parity: the build names no page route'); return 2; }
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) { console.error(`check:component-parity: no page for ${route} — run npm run render:snapshot`); return 2; }
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  const { findings, instances, bySurface } = verdict(pages);
  if (!instances.length) {
    console.error('check:component-parity: the parser sees no data-surface element on any served route — a parser matching no tags cannot be trusted green (D117)');
    return 2;
  }
  if (show) {
    for (const [surface, list] of bySurface) console.log(`${surface}: ${list.map((i) => i.route).join(', ')}`);
  }
  if (findings.length) {
    console.error(`check:component-parity: FAIL — ${findings.length} finding(s):`);
    for (const f of findings) console.error(`  ${f.rule}  ${f.surface}  ${f.route}\n    ${f.what}`);
    return 1;
  }
  const cross = [...bySurface.entries()].filter(([, l]) => new Set(l.map((i) => i.route)).size > 1);
  console.log(`check:component-parity: ok — ${routes.length} routes, ${instances.length} surface instances, ${cross.length} surface(s) spanning routes (${cross.map(([s]) => s).join(', ') || 'none'}), all identical`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body><main>${body}</main></body></html>`;
  const band = (cls, inner, date = '2026-12-09', venue = "Kowalski's Market") =>
    `<div class="${cls}" data-surface="meeting" data-date="${date}" data-venue-key="${venue}">${inner}</div>`;
  const cases = [];
  const plant = (name, pages, wantRule) => cases.push({ name, pages, wantRule });
  const control = (name, pages) => cases.push({ name, pages, wantRule: null });

  // plantings — the critique's own reds
  plant('parity-text: the pre-fix band — same date, two labels ("see the dates" vs "all the dates")', [
    { route: '/chat', html: page(band('tonal-band', '<p>Next meeting</p><a href="/dates">see the dates</a>')) },
    { route: '/join', html: page(band('tonal-band', '<p>Next meeting</p><a href="/dates">all the dates</a>')) },
  ], 'parity-text');
  plant('parity-structure: one route stacks the module, another inlines it (the <dl> defect wearing a handle)', [
    { route: '/', html: page('<div class="a" data-surface="x"><dt>Cost</dt><dd>Free</dd></div>') },
    { route: '/join', html: page('<div class="a" data-surface="x"><dl><dt>Cost</dt><dd>Free</dd></dl></div>') },
  ], 'parity-structure');
  plant('parity-structure: a class variant on one route only', [
    { route: '/', html: page(band('tonal-band rounded-card', '<p>x</p>')) },
    { route: '/chat', html: page(band('tonal-band rounded-card px-6', '<p>x</p>')) },
  ], 'parity-structure');

  // controls — the shapes that must stay silent
  control('identical bands on two routes', [
    { route: '/chat', html: page(band('tonal-band', '<p>Next meeting</p><a href="/dates">see the dates</a>')) },
    { route: '/join', html: page(band('tonal-band', '<p>Next meeting</p><a href="/dates">see the dates</a>')) },
  ]);
  control('two rows, two facts: same shape, different dates — data, not drift', [
    { route: '/dates', html: page('<li data-surface="row" data-date="2026-12-09" data-venue-key="K"><p>Study</p></li><li data-surface="row" data-date="2026-12-19" data-venue-key="A"><p>Social</p></li>') },
  ]);
  control('two surfaces with different shapes are two components', [
    { route: '/dates', html: page('<div data-surface="masthead" class="m"><h1>Dates</h1></div><li data-surface="row" data-date="2026-12-09"><p>Study</p></li>') },
  ]);
  control('§2 zero state: no-next-meeting differs per route by ruling (round 21 §2)', [
    { route: '/', html: page('<div data-surface="no-next-meeting" class="mt-6"><p class="text-body">Next meeting — to be announced.</p></div>') },
    { route: '/dates', html: page('<div data-surface="no-next-meeting" class="mt-6"><p class="text-body">In the meantime the chat is open.</p><div class="flex"><a href="/chat">Join the chat</a></div></div>') },
  ]);
  control('same fact painted twice byte-identically on two routes', [
    { route: '/chat', html: page(band('tonal-band', '<p>Same</p>')) },
    { route: '/join', html: page(band('tonal-band', '<p>Same</p>')) },
  ]);

  let wrong = 0;
  for (const c of cases) {
    const { findings } = verdict(c.pages);
    const rules = new Set(findings.map((f) => f.rule));
    if (c.wantRule === null) {
      if (findings.length) {
        console.error(`SELFTEST WRONG: control "${c.name}" produced ${findings.map((f) => `${f.rule}: ${f.what}`).join(' | ')}`);
        wrong++;
      }
    } else if (!rules.has(c.wantRule)) {
      console.error(`SELFTEST WRONG: planting "${c.name}" did not produce ${c.wantRule} (got ${[...rules].join(', ') || 'nothing'})`);
      wrong++;
    }
  }

  // the shipped artifact, as the clean control
  if (existsSync(DIST)) {
    const routes = servedRoutes(DIST, OUT);
    const pages = [];
    for (const route of routes) {
      const file = pageFile(route, DIST, OUT);
      if (file) pages.push({ route, html: readFileSync(file, 'utf8') });
    }
    if (pages.length !== routes.length) { console.error('SELFTEST WRONG: the shipped control could not read every served route'); wrong++; }
    const { findings, instances } = verdict(pages);
    if (!instances.length) { console.error('SELFTEST WRONG: the shipped control saw no surface instances'); wrong++; }
    if (findings.length) {
      console.error(`SELFTEST WRONG: the shipped artifact carries ${findings.length} findings: ${findings.map((f) => `${f.rule} ${f.surface} ${f.route}: ${f.what}`).join(' | ')}`);
      wrong++;
    }
    console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${routes.length}-route control (${instances.length} instances)`);
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:component-parity:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:component-parity:selftest: ok — every planting named, every control silent, the shipped artifact clean');
  return 0;
}

const code = isSelftest ? selftest() : main();
process.exit(code);