#!/usr/bin/env node
// check:no-duplicate-block — one idea, one block, one link with one name (round 10 §4, W4, P1).
//
//   npm run check:no-duplicate-block            # over every served route (dist/client + the render snapshot)
//   npm run check:no-duplicate-block:selftest   # plant each defect, require each to FAIL, with clean controls
//   node scripts/check-no-duplicate-block.mjs --show   # every duplicate seen, with its routes and counts
//
// WHY (round 10 critique, 2026-12-09, §4 W4, ruling S222/D622). "No rendered paragraph string > 8 words appears
// twice on one route, and no link target appears twice in `<main>` unless labelled differently. Today: red on `/`
// (Add to a calendar ×2, calendar explainer ×2)." The footer carried two "Add to a calendar" links and two
// explanations of the same link; the page's own exit module had already claimed that job (round 10 D6 deleted the
// duplicate, and §6 acceptance holds "exactly one `Add to a calendar` per page" — this gate is the detector that
// keeps it true).
//
// The rules, with the exemptions the rulings require — each exemption names what it exempts:
//   FAIL duplicate-paragraph    the same paragraph string (> 8 words, whitespace-normalized) renders twice on one
//                              route. EXEMPT: a paragraph inside a `data-surface` element — a row instance is
//                              data, and two past meetings that shared a venue and an hour state one true fact
//                              twice (/past @measured 2026-12-10); chrome duplication is the defect, row data is
//                              not.
//   FAIL duplicate-link         inside `<main>`: one href, one visible label (case-sensitive, sr-only text
//                              included), two standalone anchors. "Unless labelled differently": two anchors to
//                              one destination with DIFFERENT names are two ways in, not a duplicate. EXEMPT:
//                              anchors embedded in prose (the anchor's parent carries other text — the sentence
//                              around the link IS its label) and anchors inside a row instance (`data-event-card`
//                              or `data-surface="row"`/`"past-row"` — the row owns its exits, MS49/MS76).
//   FAIL calendar-link-count    the page paints an anchor labelled "Add to a calendar" other than exactly once
//                              (§6 acceptance; pre-fix `/` painted three).
//
// Instrument-blind states exit 2: no artifact, or a route with no page. The <main> read is the first <main>…</main>;
// the calendar count reads the WHOLE page, because the carrier is the footer band (check:rsvp-page/check:page-exit
// read it there) and a count that missed the footer would pass by not looking.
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

/** Walk the served bytes (comments stripped first). Each element: tag, attrs, start, end, parent id, own text
 *  (direct text nodes only, ' ' at skipped-region boundaries). */
function walkPage(html) {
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
    TAG_RE.lastIndex = lt;
    const hit = TAG_RE.exec(html);
    if (!hit) { i = lt + 1; continue; }
    const tag = hit[2].toLowerCase();
    if (hit[1] === '/') {
      for (let k = stack.length - 1; k >= 0; k--) { const id = stack[k]; if (els[id].tag === tag) { els[id].end = lt + hit[0].length; stack.length = k; break; } }
    } else if (!hit[4] && !VOID.has(tag)) {
      const el = { id: els.length, tag, attrs: (hit[3] || '').trim(), start: lt, end: -1, text: '', parent: top() ? top().id : null };
      els.push(el);
      stack.push(el.id);
      if (RAWTEXT.has(tag)) {
        const close = html.toLowerCase().indexOf(`</${tag}>`, lt);
        el.end = close < 0 ? html.length : close + tag.length + 3;
        i = el.end;
        for (let k = stack.length - 1; k >= 0; k--) { if (els[stack[k]].tag === tag) { stack.length = k; break; } }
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

const cleanOf = (html) => html.replace(/<!--[\s\S]*?-->/g, '');
const textOf = (clean, el) => clean.slice(el.start, el.end).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const norm = (s) => s.replace(/\s+/g, ' ').trim();

/** The ancestor chain of an element, outermost last. */
function ancestors(el, els) {
  const out = [];
  for (let cur = el.parent; cur != null; cur = els[cur].parent) out.push(els[cur]);
  return out;
}

/** Pure verdict over {route, html} records. */
function verdict(pages) {
  const findings = [];
  for (const { route, html } of pages) {
    const clean = cleanOf(html);
    const els = walkPage(clean);

    // rule 1: duplicate paragraphs on one route
    const paras = new Map();
    for (const el of els) {
      if (el.tag !== 'p') continue;
      const inRow = ancestors(el, els).some((a) => /\bdata-surface\s*=/.test(a.attrs));
      if (inRow) continue;
      const t = norm(textOf(clean, el));
      if (t.split(' ').length <= 8) continue;
      if (!paras.has(t)) paras.set(t, []);
      paras.get(t).push(el);
    }
    for (const [t, list] of paras) {
      if (list.length > 1) findings.push({ rule: 'duplicate-paragraph', route, what: `the same ${t.split(' ').length}-word paragraph renders ${list.length}× on one route: "${t.slice(0, 60)}…"` });
    }

    // rule 2: duplicate link targets in <main> with one label
    const main = els.find((e) => e.tag === 'main');
    if (main) {
      const byTarget = new Map();
      for (const el of els) {
        if (el.tag !== 'a') continue;
        if (!(el.start >= main.start && el.end <= main.end)) continue;
        const href = /\bhref\s*=\s*"([^"]*)"/.exec(el.attrs)?.[1];
        if (!href) continue;
        const inRow = ancestors(el, els).some((a) => /\bdata-event-card\b/.test(a.attrs) || /\bdata-surface\s*=\s*"(row|past-row)"/.test(a.attrs));
        if (inRow) continue;
        const label = norm(textOf(clean, el));
        const key = `${href}|${label}`;
        if (!byTarget.has(key)) byTarget.set(key, []);
        byTarget.get(key).push(el);
      }
      // same target, same label, twice = duplicate; same target, different labels = two ways in (silent)
      const byHref = new Map();
      for (const [key, list] of byTarget) {
        const href = key.slice(0, key.indexOf('|'));
        const label = key.slice(key.indexOf('|') + 1);
        if (!byHref.has(href)) byHref.set(href, []);
        for (const el of list) {
          const parent = el.parent != null ? els[el.parent] : null;
          const embedded = parent !== null && /\S/.test(parent.text.replace(new RegExp(textOf(clean, el).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), ''));
          byHref.get(href).push({ label, embedded });
        }
      }
      for (const [href, entries] of byHref) {
        const standalone = entries.filter((e) => !e.embedded);
        const labels = new Map();
        for (const e of standalone) {
          if (!labels.has(e.label)) labels.set(e.label, 0);
          labels.set(e.label, labels.get(e.label) + e.count);
        }
        for (const [label, count] of labels) {
          if (count > 1) findings.push({ rule: 'duplicate-link', route, what: `${href} renders ${count}× in <main> with the one label "${label}" — a duplicate block, or a second name for the destination` });
        }
      }
    }

    // rule 3: exactly one "Add to a calendar" per page
    const calendar = els.filter((el) => el.tag === 'a' && /Add to a calendar/.test(textOf(clean, el)));
    if (calendar.length !== 1) {
      findings.push({ rule: 'calendar-link-count', route, what: `the page paints "Add to a calendar" ${calendar.length}× — §6 acceptance holds exactly one per page` });
    }
  }
  return findings;
}

/** ---------- the shipped run ---------- */
function main() {
  if (!existsSync(DIST)) {
    console.error(`check:no-duplicate-block: no ${DIST} — run npm run build first`);
    return 2;
  }
  const routes = servedRoutes(DIST, OUT);
  if (!routes.length) { console.error('check:no-duplicate-block: the build names no page route'); return 2; }
  const pages = [];
  for (const route of routes) {
    const file = pageFile(route, DIST, OUT);
    if (!file) { console.error(`check:no-duplicate-block: no page for ${route} — run npm run render:snapshot`); return 2; }
    pages.push({ route, html: readFileSync(file, 'utf8') });
  }
  const findings = verdict(pages);
  if (show) for (const f of findings) console.log(`${f.rule}  ${f.route}: ${f.what}`);
  if (findings.length) {
    console.error(`check:no-duplicate-block: FAIL — ${findings.length} finding(s):`);
    for (const f of findings) console.error(`  ${f.rule}  ${f.route}: ${f.what}`);
    return 1;
  }
  console.log(`check:no-duplicate-block: ok — ${routes.length} routes, no paragraph twice on one route, no unlabelled duplicate link in <main>, one calendar link per page`);
  return 0;
}

/** ---------- the selftest ---------- */
function selftest() {
  const page = (body) => `<!doctype html><html><head><title>t</title></head><body><main>${body}</main><footer><a href="/events.ics">Add to a calendar</a></footer></body></html>`;
  const p = (s) => `<p>${s}</p>`;
  const long = 'The club meets to work through mathematics together around a table.';
  const cases = [];
  const plant = (name, pages, wantRule) => cases.push({ name, pages, wantRule });
  const control = (name, pages) => cases.push({ name, pages, wantRule: null });

  // plantings — the critique's own red on /
  plant('duplicate-paragraph: the calendar explainer twice', [
    { route: '/', html: page(p(long) + p(long)) },
  ], 'duplicate-paragraph');
  plant('duplicate-link: the footer carrier duplicated in main', [
    { route: '/', html: page('<a href="/events.ics">Add to a calendar</a><a href="/events.ics">Add to a calendar</a>') },
  ], 'calendar-link-count');
  plant('calendar-link-count: the pre-fix / painted three', [
    { route: '/', html: page('<a href="/x">Add to a calendar</a>' + '<a href="/y">Add to a calendar</a>') },
  ], 'calendar-link-count');

  // controls — the shapes that must stay silent
  control('one paragraph, one calendar link', [
    { route: '/', html: page(p(long) + '<a href="/dates">see the dates</a>') },
  ]);
  control('the same paragraph on two routes is not one route\'s duplicate', [
    { route: '/', html: page(p(long)) },
    { route: '/join', html: page(p(long)) },
  ]);
  control('a short paragraph twice is under the 8-word bar', [
    { route: '/', html: page(p('Bring nothing.') + p('Bring nothing.')) },
  ]);
  control('a paragraph inside a row instance is data, not chrome', [
    { route: '/past', html: page('<li data-surface="past-row" data-date="2026-12-05">' + p(long) + '</li><li data-surface="past-row" data-date="2026-11-25">' + p(long) + '</li>') },
  ]);
  control('one href, two different labels — two ways in', [
    { route: '/dates', html: page('<div data-surface="row" data-date="2026-12-09" data-event-card><a href="https://meetup.example/join">Meetup group</a></div><div data-surface="row" data-date="2026-12-19" data-event-card><a href="https://meetup.example/join">Meetup group</a></div>') },
  ]);
  control('a link embedded in prose carries its sentence as its label', [
    { route: '/join', html: page('<p>When you\'re ready to come, <a href="/dates">see the dates</a>.</p><div><a href="/dates" data-cta="dates-page">see the dates</a></div>') },
  ]);

  let wrong = 0;
  for (const c of cases) {
    const findings = verdict(c.pages);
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
    const shipped = verdict(pages);
    if (shipped.length) {
      console.error(`SELFTEST WRONG: the shipped artifact carries ${shipped.length} findings: ${shipped.map((f) => `${f.rule} ${f.route}: ${f.what}`).join(' | ')}`);
      wrong++;
    }
    console.log(`selftest: ${cases.length} cases (${cases.filter((c) => c.wantRule).length} plantings, ${cases.filter((c) => !c.wantRule).length} controls) + the shipped ${routes.length}-route control`);
  } else {
    console.error('SELFTEST: no dist to run the shipped control against — run npm run build first');
    wrong++;
  }

  if (wrong) { console.error(`check:no-duplicate-block:selftest: ${wrong} case(s) wrong`); return 1; }
  console.log('check:no-duplicate-block:selftest: ok — every planting named, every control silent, the shipped artifact clean');
  return 0;
}

const code = isSelftest ? selftest() : main();
process.exit(code);