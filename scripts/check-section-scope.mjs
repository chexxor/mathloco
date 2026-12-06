#!/usr/bin/env node
// check:section-scope — every paragraph on every built page belongs to the section that paints it.
//
//   npm run check:section-scope                 # over dist/client
//   node scripts/check-section-scope.mjs --dump # print every recorded region and every paragraph it paints
//   npm run check:section-scope:selftest        # plant each defect the rule exists to catch
//
// WHY THIS GATE EXISTS (MS44, S119, the operator's walk of 2026-11-26). Four defects were named in one
// breath: the hero's meeting block reads as prose rather than as an event; the "view more" action is an 18px
// inline clause buried mid-paragraph so the section does not end where the list ends; the topics band carries
// club history that has nothing to do with topics; and the "There is no syllabus..." paragraph sits in the
// hero, which is the answer block, not the explanation block. Each of those is a claim about WHICH SENTENCE
// IS PAINTED IN WHICH BOX, and this repo has learned (D301, "a part that reports is not a part that gates")
// that a claim of that kind lives in prose until a gate can fire on it. Round 25 priced the alternatives
// (design/grill/round25/report.json); this file is the half that stops the chosen shape rotting back.
//
// THE FOUR RULES (§B of .notes/roadmap-home-sections.md):
//   R1 one subject per section. Every region names a `subject`; every paragraph painted inside it is
//      registered in design/section-scope.json with an `about`. An unregistered paragraph, or one registered
//      to a subject other than its section's, is a finding. A `<section>` or `<footer>` the record has no row
//      for is a finding too — coverage is measured, not assumed.
//   R2 a truncation ends its section. Where a region declares `truncates: true`, the overflow affordance must
//      carry control weight (`rounded-control`, an `inset-shadow-*` ring, or a `data-control` attribute — not
//      an inline underlined clause) and sit in the region's LAST child element.
//   R3 a printed date is an event, not a sentence. Every element carrying `data-event-card`,
//      `data-surface="row"` or `data-surface="next-meeting"` must contain a `data-event-rail` before a
//      `data-event-copy`. The hero card and the `/dates` rows then speak one grammar.
//   R4 the top block answers, it does not explain. Encoded through R1: a paragraph in the hero whose `about`
//      is not the hero's subject is a finding, so "how it works" prose cannot creep back into the answer block.
//
// WHAT IT DOES NOT DO. It does not write copy or judge voice — that is `design/copy-contract.json` (reader,
// goal, register). This record owns WHAT MAY BE PAINTED IN A SECTION; copy-contract owns WHY THE SECTION
// EXISTS. One rule, one home (S015).
//
// Exemptions are declared, not implicit: `scope.exemptions` names surfaces that carry a date without the
// card grammar, each with the trigger that would end the exemption. An exemption that matches nothing on the
// artifact is itself a finding — `check:cta-context` and `check:ext-links` both learned that a vacuous
// exclusion reads as a green light (D118).
//
// The verdict is a pure function over [{page, html}] and the parsed record, so the selftest plants defects
// with no build and no disk (D118).
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servedRoutes, pageFile as sharedPageFile } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const dump = args.includes('--dump');
const distIdx = args.indexOf('--dist');
const DIST = distIdx < 0 ? resolve('dist/client') : resolve(args[distIdx + 1]);
const SCOPE_PATH = args.includes('--scope') ? resolve(args[args.indexOf('--scope') + 1]) : resolve('design/section-scope.json');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);

/**
 * A stack-based walk: [{tag, attrs, open, close, parent}] for every element in document order, each carrying
 * its enclosing element. Script and style bodies are blanked first — a JS bundle can contain a character that
 * looks like a tag, and a paragraph is markup, not code (the same line `check:scale` draws when it strips
 * comments before scanning).
 */
export function elements(html) {
  const clean = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '<script></script>')
    .replace(/<style[\s\S]*?<\/style>/gi, '<style></style>');
  const out = [];
  const stack = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*)>/g;
  let m;
  while ((m = re.exec(clean)) !== null) {
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    const attrs = m[3].trim();
    if (VOID.has(tag) || attrs.endsWith('/')) {
      out.push({ tag, attrs, open: m.index, close: m.index + m[0].length, parent: stack[stack.length - 1] ?? null });
      continue;
    }
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) {
          stack[i].close = m.index + m[0].length;
          stack.splice(i, 1);
          break;
        }
      }
    } else {
      const el = { tag, attrs, open: m.index, close: -1, parent: stack[stack.length - 1] ?? null };
      out.push(el);
      stack.push(el);
    }
  }
  for (const el of stack) el.close = el.open;
  out.sort((a, b) => a.open - b.open);
  return { els: out, clean };
}

// A bare attribute (`data-event-card`, as Astro paints it) is matched by `null` in the record.
const hasAttr = (attrs, name, value) =>
  value === null || value === undefined
    ? new RegExp(`\\b${name}\\b`, 'i').test(attrs)
    : new RegExp(`\\b${name}\\s*=\\s*(["'])${value}\\1`, 'i').test(attrs);

const classList = (attrs) => {
  const m = attrs.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
  return m ? (m[1] ?? m[2] ?? '').split(/\s+/).filter(Boolean) : [];
};
// Entities are decoded before matching so a record row can read "the club's chat" and still match the
// artifact's `the club&#39;s chat`; a needle written in escaped form is how a record quietly stops matching.
const decode = (s) => s.replace(/&#(?:([0-9]+)|x([0-9a-f]+));/gi, (_m, d, h) => String.fromCodePoint(parseInt(d || h, d ? 10 : 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const norm = (s) => decode(String(s ?? ''))
  .replace(/<[^>]+>/g, ' ')
  .replace(/[\u2018\u2019]/g, "'")   // a copy edit that flips a curly apostrophe is not a scope change
  .replace(/[\u201C\u201D]/g, '"')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

/** DESIGN.md's control treatment: a rounded control, an inset ring, or an element declaring itself a control. */
const rowAnchored = (row) => Boolean(row.needle) || Boolean(row.handle);
/** A row can be anchored by a typed needle or by the HANDLE its element carries (MS77, S193, D588). The hero card
 *  now names the first meeting whose hour has not ended, so the venue and address it prints are whatever the feed
 *  holds on the day the page is rendered: a needle typed as one venue's name goes stale the moment the headline
 *  moves, and a gate that goes red because the calendar advanced teaches the next session to defeat the gate.
 *  `handle: "data-venue-name"` registers the line by its provenance - the same D509 rule the copy index uses for
 *  a venue fact - which survives every harvest. */
const rowMatches = (row, el, text) =>
  (Boolean(row.needle) && text.includes(norm(row.needle))) ||
  (Boolean(row.handle) && hasAttr(el.attrs, row.handle));

/** A recorded row is stale when the region it belongs to no longer paints its needle anywhere. The check is on
 * the region's text, not on the paragraph loop above: the card writes a venue NAME as a two-word label
 * (`<p class="text-label">Kowalski's Market</p>`), and the paragraph floor ("a label is not a paragraph") hides
 * such a line from paragraph matching @measured 2026-11-29 by `npm run check:section-scope`, which reported a
 * registered row as stale while the build painted it in plain sight. A row that can never match is a row the
 * next session deletes, and the fact it carried goes with it. A handle row is read off the raw markup for the
 * same reason: the handle is on the element, and the text of a two-word label is not a paragraph. */
function staleRows(region, clean, page) {
  const raw = clean.slice(region.el.open, region.el.close);
  const text = norm(raw);
  return (region.rows ?? [])
    .filter((row) => row.handle ? !new RegExp('\\b' + row.handle + '\\b', 'i').test(raw) : !text.includes(norm(row.needle)))
    .map((row) => ({
      rule: 'R1-row-stale', page, region: region.region,
      msg: row.handle
        ? `the record registers the ${row.handle} line in "${region.region}", and the build paints no element carrying that handle`
        : `the record registers "${row.needle}" in "${region.region}", and the build no longer paints it`,
    }));
}

const controlWeight = (attrs) =>
  classList(attrs).some((c) => c === 'rounded-control' || c.startsWith('inset-shadow-')) || hasAttr(attrs, 'data-control');

const childrenOf = (els, el) => els.filter((e) => e.parent === el);
const isDateSurface = (attrs) =>
  hasAttr(attrs, 'data-event-card') || hasAttr(attrs, 'data-surface', 'row') || hasAttr(attrs, 'data-surface', 'next-meeting');

/**
 * Pure verdict. Returns {fails, info}. `info` is the census the run prints (regions, paragraphs, rows).
 */
export function scopeFindings(pages, scope) {
  const fails = [];
  const info = [];
  for (const { page, html } of pages) {
    const { els, clean } = elements(html);
    const declared = [];
    const foundRegion = (spec) =>
      els.find((e) => e.tag === spec.tag && (spec.attrs ?? []).every(([k, v]) => hasAttr(e.attrs, k, v)));
    for (const r of (scope.regions ?? []).filter((x) => x.page === page)) {
      const hit = foundRegion(r);
      if (!hit) {
        // R1-state (MS50, S130, D514): a region can be ABSENT because the page is in a different state, not
        // because somebody deleted it. The record says so with `state` + `swapWith`: the hero meeting card is
        // painted when the window has a date in it, and the hero empty-window notice is painted when it does
        // not. A region the record declares a swap for is only excused when the element it swaps with is
        // actually on the page — an absent region with no partner present is still R1-region-missing, so the
        // state mechanism cannot be used to quietly retire a section.
        const swap = r.swapWith && foundRegion(r.swapWith);
        if (swap) {
          info.push({ page, note: `state: "${r.region}" is not painted on ${page}; "${r.swapWith.region ?? 'the swapped region'}" is (${r.state ?? 'declared state'})` });
          continue;
        }
        fails.push({
          rule: 'R1-region-missing', page, region: r.region,
          msg: `the record names region "${r.region}" on ${page} as <${r.tag} ${(r.attrs ?? []).map(([k, v]) => `${k}="${v}"`).join(' ')}>, and the artifact has no such element`,
        });
        continue;
      }
      declared.push({ ...r, el: hit });
    }

    // Coverage: a section or footer the record has no row for is a region nobody has thought about.
    for (const e of els) {
      if (e.tag !== 'section' && e.tag !== 'footer') continue;
      if (declared.some((d) => d.el.open === e.open)) continue;
      const label = e.attrs.match(/aria-labelledby\s*=\s*"([^"]*)"/i);
      const name = label ? label[1] : `<${e.tag}>`;
      fails.push({ rule: 'R1-region-uncovered', page, region: name || `<${e.tag}>`, msg: `a <${e.tag}> is painted on ${page} and design/section-scope.json has no row for it` });
    }

    const innermostRegion = (idx) => {
      let best = null;
      for (const d of declared) {
        if (d.el.open <= idx && d.el.close > idx && (!best || d.el.open > best.el.open)) best = d;
      }
      return best;
    };

    let paragraphs = 0;
    for (const e of els) {
      if (e.tag !== 'p') continue;
      const text = norm(clean.slice(e.open, e.close));
      if (text.split(/\s+/).length < 3) continue; // a label is not a paragraph
      paragraphs++;
      const region = innermostRegion(e.open);
      if (!region) {
        fails.push({ rule: 'R1-paragraph-unlanded', page, msg: `"${text.slice(0, 60)}" is painted inside no recorded region` });
        continue;
      }
      const rows = (region.rows ?? []).filter((row) => rowMatches(row, e, text));
      if (rows.length === 0) {
        fails.push({ rule: 'R1-paragraph-unregistered', page, region: region.region, msg: `"${text.slice(0, 70)}" is painted inside "${region.region}" and the record has no row for it` });
        continue;
      }
      for (const row of rows) {
        if (row.about !== region.subject) {
          fails.push({
            rule: 'R1-off-subject', page, region: region.region,
            msg: `"${text.slice(0, 60)}" is registered about "${row.about}"; "${region.region}" has subject "${region.subject}"`,
          });
        }
      }
    }

    for (const region of declared) {
      // A row anchored by neither a typed needle nor a handle can never be painted: a hole in the record rather
      // than a fact waiting for its markup (D265's silent-planting class).
      for (const row of region.rows ?? []) {
        if (!rowAnchored(row)) {
          fails.push({ rule: 'R1-row-unanchored', page, region: region.region, msg: `the record has a row in "${region.region}" with no needle and no handle, so nothing on the page can ever satisfy it - type the phrase or name the data- handle` });
        }
      }
      fails.push(...staleRows(region, clean, page));
      if (!region.truncates) continue;
      const kids = childrenOf(els, region.el).filter((k) => k.tag !== 'script' && k.tag !== 'style');
      if (kids.length === 0) {
        fails.push({ rule: 'R2-no-children', page, region: region.region, msg: `"${region.region}" declares a truncated list and has no child elements at all` });
        continue;
      }
      const last = kids[kids.length - 1];
      const lastText = norm(clean.slice(last.open, last.close));
      const needle = norm(region.overflow.needle);
      // Re-parse the last child so its own parent chain is local to it: `last` from the outer walk is a
      // different object than the same element parsed in isolation. MS78 (S194, D589) makes this necessary
      // rather than cosmetic: the hero card's last child is now the card itself, and the pointer that names the
      // hidden dates sits two levels inside it.
      const innerDoc = elements(clean.slice(last.open, last.close));
      // `innerDoc.els` indexes are relative to the SLICE, not to `clean`. Reading an inner element's body with
      // `clean.slice(e.open, e.close)` returns bytes from the top of the page @measured 2026-12-06 by
      // `node scripts/check-section-scope.mjs --selftest`: the nested-shape planting "the ask row pointer demoted
      // to a quiet link" printed no finding, because every element in the ask row read as the same handful of
      // characters from the document's opening. The needle is therefore matched against `innerClean`.
      const innerClean = innerDoc.clean;
      const lastEl = innerDoc.els[0] ?? last;
      const anyControl = innerDoc.els.some((e) => controlWeight(e.attrs));
      if (!lastText.includes(needle)) {
        const where = kids.findIndex((k) => norm(clean.slice(k.open, k.close)).includes(needle));
        // A region can legitimately paint no overflow affordance: a calendar with nothing behind the printed
        // date has nothing to point at, and the card still ends with its ask row. That state is excused only
        // when the region demonstrably ends on a control - otherwise "last" is meaningless and the rule has
        // quietly stopped testing anything (D265). Whether a pointer SHOULD be painted is `check:schedule-window`'s
        // question (it re-derives the count from heroStackCount()); this gate's question is whether the region
        // ends with the affordance it says it has.
        if (where < 0 && anyControl) {
          info.push({ page, note: `"${region.region}" paints no overflow affordance and ends on a control - the nothing-hidden state (${region.state ?? 'declared state'})` });
          continue;
        }
        fails.push({
          rule: 'R2-overflow-not-last', page, region: region.region,
          msg: `the overflow affordance "${region.overflow.needle}" is child ${where + 1} of ${kids.length} in "${region.region}"; R2 requires it to be the last`,
        });
        continue;
      }
      // The carrier is the DEEPEST element that paints the needle, not the first anchor in the subtree: with the
      // ask row nested inside the card, the first anchor the walk meets is the shout, and a pointer demoted to a
      // quiet link would pass a rule that only looked at the first anchor (D265 again, in a new costume).
      const carrier = [...innerDoc.els].reverse().find((e) => norm(innerClean.slice(e.open, e.close)).includes(needle)) ?? lastEl;
      // The affordance itself has to carry the weight. `anyControl` is kept as the fallback for the flat shape
      // (MS52's card, where the last child IS the anchor), so a rule rewritten for the nested card does not
      // silently retire the test the flat fixture still proves.
      const weighted = controlWeight(carrier.attrs) || (carrier === lastEl && anyControl);
      if (!weighted) {
        fails.push({
          rule: 'R2-overflow-not-control', page, region: region.region,
          msg: `"${region.overflow.needle}" is last in "${region.region}" but carries no control treatment (rounded-control, inset-shadow-* or data-control)`,
        });
      }
    }

    // R3: a date surface must show rail before copy.
    for (const e of els) {
      if (!isDateSurface(e.attrs)) continue;
      if (scope.exemptions?.some((x) => x.page === page && hasAttr(e.attrs, x.attr, x.value))) continue;
      const inner = elements(clean.slice(e.open, e.close)).els;
      const rail = inner.find((x) => hasAttr(x.attrs, 'data-event-rail'));
      const copy = inner.find((x) => hasAttr(x.attrs, 'data-event-copy'));
      if (!rail || !copy) {
        fails.push({ rule: 'R3-no-rail-copy', page, msg: `a date surface on ${page} (${e.attrs.slice(0, 60)}) carries no ${!rail ? 'data-event-rail' : 'data-event-copy'} zone` });
      } else if (rail.open > copy.open) {
        fails.push({ rule: 'R3-rail-after-copy', page, msg: `a date surface on ${page} puts the copy zone before the date rail` });
      }
    }

    // An exemption that matches nothing is a stale exemption: the element it described is gone, and the
    // record still says a date surface may skip the card grammar. check:cta-context learned the same lesson
    // about vacuous exclusions (D118).
    for (const x of scope.exemptions ?? []) {
      if (x.page !== page) continue;
      if (!els.some((e) => hasAttr(e.attrs, x.attr, x.value))) {
        fails.push({ rule: 'exemption-stale', page, msg: `the record exempts ${x.attr}="${x.value}" on ${page}, and the artifact paints no such element` });
      }
    }

    info.push({ page, regions: declared.length, paragraphs });
  }
  return { fails, info };
}

/* ---------------------------------------------------------------- the selftest (D118) -------------------------------- */
const FIXTURE_PAGE = `
<main id="main">
  <section aria-labelledby="t">
    <h2 id="t">Topics</h2>
    <p>Threads that are open in the club's chat.</p>
    <ul><li>Proofs</li><li>Topology</li></ul>
    <div class="mt-4 flex flex-wrap items-center gap-x-4">
      <a href="/chat#threads" class="px-4 py-2 rounded-control inset-shadow-rule text-label font-semibold">the rest of the list</a>
    </div>
  </section>
  <section aria-labelledby="d">
    <h2 id="d">How it works</h2>
    <div data-surface="row" data-date="2026-12-05">
      <div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>
      <div data-event-copy><p>Walk in, find a table.</p></div>
    </div>
  </section>
</main>
<footer><p>The club's first year was 2019.</p></footer>
`;

const FIXTURE_SCOPE = {
  regions: [
    { page: '/', tag: 'section', attrs: [['aria-labelledby', 't']], region: 'Topics', subject: 'threads',
      rows: [{ needle: "Threads that are open in the club's chat", about: 'threads' }],
      truncates: true, overflow: { needle: 'the rest of the list' } },
    { page: '/', tag: 'section', attrs: [['aria-labelledby', 'd']], region: 'How it works', subject: 'dates',
      rows: [{ needle: 'Walk in, find a table', about: 'dates' }] },
    { page: '/', tag: 'footer', attrs: [], region: 'Closing block', subject: 'the club itself',
      rows: [{ needle: "The club's first year was 2019", about: 'the club itself' }] },
  ],
  exemptions: [],
};

// The shape MS49 ships: a card whose venue NAME is a two-word label, not a paragraph. The gate must read that
// label as a registered fact (R1) without calling it an unregistered paragraph - the two cases below are the
// pair that proves both halves @measured 2026-11-29 by `npm run check:section-scope:selftest`.
const LABEL_PAGE = FIXTURE_PAGE.replace('<div data-event-copy><p>Walk in, find a table.</p></div>', '<div data-event-copy><p class="text-label font-semibold">Angel Food Bakery</p><p>Walk in, find a table.</p></div>');
const LABEL_SCOPE = {
  regions: FIXTURE_SCOPE.regions.map((r) => r.region === 'How it works' ? { ...r, rows: [{ needle: 'angel food bakery', about: 'dates' }, ...r.rows] } : r),
  exemptions: [],
};

/* MS77 (S193, D588): the hero card names the first meeting whose hour has not ended, so WHICH venue the card
 * prints is a function of the render clock. A row registered by a typed venue name goes stale the moment the
 * headline moves; a row registered by the handle the component puts on the line does not. These four cases are
 * the pair that proves both halves: the handle row survives a calendar change (control), and it still fires when
 * the line is deleted (planting). @measured 2026-12-06 by `npm run check:section-scope:selftest`. */
const venuePair = (name, address) => `<p class="text-label font-semibold" data-venue-name="${name}">${name}</p><p class="text-body" data-venue-address="${address}">${address}</p>`;
const HANDLE_PAGE = FIXTURE_PAGE.replace('<div data-event-copy><p>Walk in, find a table.</p></div>', `<div data-event-copy>${venuePair("Kowalski's Market", '5327 Lyndale Avenue South, Minneapolis')}<p>Walk in, find a table.</p></div>`);
const HANDLE_SCOPE = {
  regions: FIXTURE_SCOPE.regions.map((r) => r.region === 'How it works' ? { ...r, rows: [{ handle: 'data-venue-name', about: 'dates' }, { handle: 'data-venue-address', about: 'dates' }, ...r.rows] } : r),
  exemptions: [],
};

/* MS50 (S130, D514): the state pair. One page paints the dated card or the "no date ahead" notice, never both,
 * and the record declares BOTH with `swapWith` so neither state is a hole in the coverage. These three fixtures
 * are what prove the mechanism works in both directions and cannot be used to retire a section quietly. */
const DATED_PAGE = `
<main id="main">
  <div data-surface="next-meeting" data-event-card>
    <div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>
    <div data-event-copy><p>The next meeting is Saturday at noon.</p></div>
  </div>
</main>`;
const EMPTY_PAGE = `
<main id="main">
  <div data-surface="no-next-meeting" data-cta-block="meetup-group facebook-group">
    <p role="status">No date is on the calendar yet.</p>
    <p>The club announces every date in its Meetup group and posts it in its Facebook group.</p>
  </div>
</main>`;
const NEITHER_PAGE = `
<main id="main">
  <p>Nothing here names a date or its absence.</p>
</main>`;
const STATE_SCOPE = {
  regions: [
    { page: '/', tag: 'div', attrs: [['data-event-card', null]], region: 'meeting card', subject: 'the next meeting',
      state: 'the window holds a date', swapWith: { tag: 'div', attrs: [['data-surface', 'no-next-meeting']], region: 'empty-window notice' },
      rows: [{ needle: 'the next meeting is saturday at noon', about: 'the next meeting' }] },
    { page: '/', tag: 'div', attrs: [['data-surface', 'no-next-meeting']], region: 'empty-window notice', subject: 'the next meeting',
      state: 'the window holds nothing', swapWith: { tag: 'div', attrs: [['data-event-card', null]], region: 'meeting card' },
      rows: [{ needle: 'no date is on the calendar yet', about: 'the next meeting' },
             { needle: 'announces every date in its meetup group', about: 'the next meeting' }] },
  ],
  exemptions: [],
};

function runSelftest() {
  const cases = [];
  cases.push({ name: 'clean control — the fixed artifact must pass', html: FIXTURE_PAGE, expect: [] });

  cases.push({
    name: 'R1 state swap: the dated card is painted, the notice is not', rule: '',
    html: DATED_PAGE, expect: [], scope: STATE_SCOPE,
  });
  cases.push({
    name: 'R1 state swap: the empty-window notice is painted, the card is not', rule: '',
    html: EMPTY_PAGE, expect: [], scope: STATE_SCOPE,
  });
  cases.push({
    name: 'R1 state swap abused: a declared swap region is missing AND its partner is missing', rule: 'R1-region-missing',
    html: NEITHER_PAGE, expect: ['R1-region-missing'], scope: STATE_SCOPE,
  });
  cases.push({
    name: 'R1 state swap: a row registered to the state the page IS painting goes stale', rule: 'R1-row-stale',
    html: EMPTY_PAGE.replace('<p>The club announces every date in its Meetup group and posts it in its Facebook group.</p>', ''),
    expect: ['R1-row-stale'], scope: STATE_SCOPE,
  });
  cases.push({
    name: 'R1 paragraph unregistered inside the empty-window state', rule: 'R1-paragraph-unregistered',
    html: EMPTY_PAGE.replace('</div>\n</main>', '<p>A sentence the record has no row for.</p></div>\n</main>'),
    expect: ['R1-paragraph-unregistered'], scope: STATE_SCOPE,
  });
  cases.push({
    name: 'R1 paragraph unregistered', rule: 'R1-paragraph-unregistered',
    html: FIXTURE_PAGE.replace('<h2 id="t">Topics</h2>', '<h2 id="t">Topics</h2><p>We also read books about numbers on Tuesdays.</p>'),
    expect: ['R1-paragraph-unregistered'],
  });
  cases.push({
    name: 'R1 stale row', rule: 'R1-row-stale',
    html: FIXTURE_PAGE.replace("<p>Threads that are open in the club's chat.</p>", ''),
    expect: ['R1-row-stale'],
  });
  cases.push({
    name: 'R1 stale row: a two-word venue label the build stopped painting', rule: 'R1-row-stale',
    html: LABEL_PAGE.replace('<p class="text-label font-semibold">Angel Food Bakery</p>', ''),
    expect: ['R1-row-stale'],
    scope: LABEL_SCOPE,
  });
  cases.push({
    name: 'a label row is still a row: the two-word label, painted and registered', rule: '',
    html: LABEL_PAGE, expect: [], scope: LABEL_SCOPE,
  });
  cases.push({
    name: 'handle control: the card prints a venue the record never typed, and the row still matches', rule: '',
    html: HANDLE_PAGE, expect: [], scope: HANDLE_SCOPE,
  });
  cases.push({
    name: 'handle control: the calendar moved to another venue and the row did not go stale', rule: '',
    html: HANDLE_PAGE.replace(venuePair("Kowalski's Market", '5327 Lyndale Avenue South, Minneapolis'), venuePair('Angel Food Bakery', '8100 Minnetonka Boulevard, Saint Louis Park')),
    expect: [], scope: HANDLE_SCOPE,
  });
  cases.push({
    name: 'handle row goes stale: the card stops printing the venue line (R1-row-stale)', rule: 'R1-row-stale',
    html: HANDLE_PAGE.replace(venuePair("Kowalski's Market", '5327 Lyndale Avenue South, Minneapolis'), ''),
    expect: ['R1-row-stale'], scope: HANDLE_SCOPE, base: HANDLE_PAGE,
  });
  cases.push({
    name: 'a line inside a handle-registered region with no handle and no needle (R1-paragraph-unregistered)', rule: 'R1-paragraph-unregistered',
    html: HANDLE_PAGE.replace('<p>Walk in, find a table.</p>', '<p>Walk in, find a table.</p><p>A sentence the record has no anchor for.</p>'),
    expect: ['R1-paragraph-unregistered'], scope: HANDLE_SCOPE, base: HANDLE_PAGE,
  });
  cases.push({
    name: 'a record row with neither a needle nor a handle (R1-row-unanchored)', rule: 'R1-row-unanchored',
    html: HANDLE_PAGE,
    scope: { regions: HANDLE_SCOPE.regions.map((r) => r.region === 'How it works' ? { ...r, rows: [...r.rows, { about: 'dates' }] } : r), exemptions: [] },
    expect: ['R1-row-unanchored'],
  });
  cases.push({
    name: 'R1 off subject (club fact inside the topics band)', rule: 'R1-off-subject',
    html: FIXTURE_PAGE.replace('<ul><li>Proofs</li>', '<p>The club\u2019s first year was 2019.</p><ul><li>Proofs</li>'),
    expect: ['R1-off-subject'],
    extraScope: { regions: [...FIXTURE_SCOPE.regions.map((r) => r.region === 'Topics' ? { ...r, rows: [...r.rows, { needle: "The club's first year was 2019", about: 'the club itself' }] } : r)] },
  });
  cases.push({
    name: 'R1 uncovered section', rule: 'R1-region-uncovered',
    html: FIXTURE_PAGE.replace('</main>', '<section aria-labelledby="z"><h2 id="z">Something new</h2><p>A band nobody registered.</p></section></main>')
      .replace('<p>A band nobody registered.</p>', ''),
    expect: ['R1-region-uncovered'],
  });
  cases.push({
    name: 'R2 overflow not last', rule: 'R2-overflow-not-last',
    html: FIXTURE_PAGE.replace('</div>\n  </section>', '</div>\n    <p>Ask the host if you need a seat at the table.</p>\n  </section>'),
    expect: ['R2-overflow-not-last'],
  });
  cases.push({
    name: 'R2 overflow not control-weighted', rule: 'R2-overflow-not-control',
    html: FIXTURE_PAGE.replace('class="px-4 py-2 rounded-control inset-shadow-rule text-label font-semibold"', 'class="text-label font-medium underline"'),
    expect: ['R2-overflow-not-control'],
  });

  /* MS52 (S132, D516): the hero's "there are more dates" affordance is now ONE anchor that carries the plates
   * and the count. These three cases are the shipped shape and the two ways it rots back: the count moved out
   * of the control into a bare line beside it, and the control demoted to a quiet link. The fixture mirrors the
   * bytes HeroSection.astro paints, so a change to the anchor's structure is a change a case here can see. */
  const STACK_PAGE = `
<main id="main">
  <div data-surface="next-meeting" data-event-card>
    <div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>
    <div data-event-copy><p>The next meeting is Saturday at noon.</p></div>
    <a href="/dates" data-cta="dates-page" data-control="secondary" data-event-stack class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-4 rounded-control inset-shadow-rule text-label font-semibold text-ink"><span class="event-stack__deck" aria-hidden="true"><span class="event-stack__plate"></span><span class="event-stack__plate event-stack__plate-2"></span></span>2 more dates <span aria-hidden="true">→</span></a>
  </div>
</main>`;
  const STACK_SCOPE = {
    regions: [{ page: '/', tag: 'div', attrs: [['data-event-card', null]], region: 'hero meeting card', subject: 'the next meeting',
      truncates: true, overflow: { needle: 'more dates', control: 'the stack anchor is the last child of the card' },
      rows: [{ needle: 'the next meeting is saturday at noon', about: 'the next meeting' }] }],
    exemptions: [],
  };
  cases.push({ name: 'MS52 clean control: the stack anchor carries the plates and the count', rule: '',
    html: STACK_PAGE, expect: [], scope: STACK_SCOPE });
  cases.push({ name: 'MS52: the count moves out of the control into a bare line beside it', rule: 'R2-overflow-not-control',
    html: STACK_PAGE.replace('</a>\n  </div>', '</a>\n    <div class="mt-2 text-label text-ink-3">2 more dates</div>\n  </div>'),
    expect: ['R2-overflow-not-control'], scope: STACK_SCOPE });
  cases.push({ name: 'MS52: the stack control is no longer the last thing in the card', rule: 'R2-overflow-not-last',
    html: STACK_PAGE.replace('</a>\n  </div>', '</a>\n    <p class="text-label text-ink-3">Bring a notebook.</p>\n  </div>'),
    expect: ['R2-overflow-not-last'], scope: STACK_SCOPE });

  /* MS78 (S194, D589): the pointer is no longer a sibling of the card - it sits inside the card's own ask row,
   * two levels below the region the record names. These four cases are the shipped shape, the two ways it rots
   * (the pointer demoted to a quiet link; the count moved out of the ask row into a trailing line), and the one
   * state where nothing is hidden so no pointer is painted. Without the nested clean control, R2 keeps passing on
   * a shape it can no longer see (D265). */
  const ASK_PAGE = `
<main id="main">
  <div data-surface="next-meeting" data-event-card>
    <div class="rounded-card">
      <div aria-hidden="true" data-leaf data-event-rail><p>Dec</p><p>5</p><p>Sat</p></div>
      <div data-head><p>12:00 pm - 1:00 pm Central</p></div>
      <div data-copy data-event-copy><p>Proofs and puzzles</p></div>
      <div data-ask>
        <a href="https://cal.example/1" data-cta="calendar-event" data-control="primary">Sign up for Sat, Dec 5</a>
        <a href="/dates" data-cta="dates-page" data-control="secondary" data-event-stack class="rounded-control inset-shadow-rule">1 more date <span aria-hidden="true">→</span></a>
      </div>
    </div>
  </div>
</main>`;
  const ASK_SCOPE = {
    regions: [{ page: '/', tag: 'div', attrs: [['data-event-card', null]], region: 'hero meeting card', subject: 'the next meeting',
      truncates: true, overflow: { needle: 'more date', control: "the ask row is the card's last child and carries the pointer" },
      rows: [{ needle: 'central', about: 'the next meeting' }, { needle: 'proofs and puzzles', about: 'the next meeting' }] }],
    exemptions: [],
  };
  cases.push({ name: 'MS78 clean control: the pointer nested inside the card ask row', rule: '', html: ASK_PAGE, expect: [], scope: ASK_SCOPE });
  cases.push({ name: 'MS78: the ask row pointer demoted to a quiet link', rule: 'R2-overflow-not-control',
    html: ASK_PAGE.replace(' data-control="secondary" data-event-stack class="rounded-control inset-shadow-rule"', ' data-event-stack class="text-label text-ink-3"'), expect: ['R2-overflow-not-control'], scope: ASK_SCOPE });
  cases.push({ name: 'MS78: the count moves out of the ask row into a trailing line', rule: 'R2-overflow-not-control',
    html: ASK_PAGE.replace('      </div>\n    </div>', '      </div>\n      <p class="text-label text-ink-3">1 more date on the dates page</p>\n    </div>'), expect: ['R2-overflow-not-control'], scope: ASK_SCOPE });
  cases.push({ name: 'MS78 clean control: nothing hidden, so no pointer - the card still ends on the shout', rule: '',
    html: ASK_PAGE.replace('\n        <a href="/dates" data-cta="dates-page" data-control="secondary" data-event-stack class="rounded-control inset-shadow-rule">1 more date <span aria-hidden="true">→</span></a>', ''), expect: [], scope: ASK_SCOPE });
  cases.push({
    name: 'R3 rail after copy', rule: 'R3-rail-after-copy',
    html: FIXTURE_PAGE.replace(
      '<div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>\n      <div data-event-copy><p>Walk in, find a table.</p></div>',
      '<div data-event-copy><p>Walk in, find a table.</p></div>\n      <div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>'
    ),
    expect: ['R3-rail-after-copy'],
  });
  cases.push({
    name: 'R3 rail missing entirely', rule: 'R3-no-rail-copy',
    html: FIXTURE_PAGE.replace('<div data-event-rail><time datetime="2026-12-05">Sat, Dec 5, 2026</time></div>', '<time datetime="2026-12-05">Sat, Dec 5, 2026</time>'),
    expect: ['R3-no-rail-copy'],
  });
  cases.push({
    name: 'declared exemption that matches nothing is itself a finding', rule: 'exemption-stale',
    html: FIXTURE_PAGE,
    scope: { ...FIXTURE_SCOPE, exemptions: [{ page: '/', attr: 'data-surface', value: 'ghost-row', why: 'nothing paints this', trigger: 'never' }] },
    expect: ['exemption-stale'],
  });

  let bad = 0;
  for (const c of cases) {
    const scope = c.scope ?? c.extraScope ?? FIXTURE_SCOPE;
    // A planting whose fixture is byte-identical to its base edits markup that is not there: the case would
    // pass for the wrong reason, which is D265's silent-planting class.
    if (c.base && c.expect.length && c.html === c.base) {
      bad++; console.log(`FAIL ${c.name}: the planting changed nothing - the markup it edits is not in the fixture (D265)`);
      continue;
    }
    const { fails } = scopeFindings([{ page: '/', html: c.html }], scope);
    const got = fails.map((f) => f.rule);
    if (c.expect.length === 0) {
      if (fails.length !== 0) { bad++; console.log(`FAIL clean control: ${fails.length} finding(s) on a fixture that should pass: ${fails[0].msg}`); }
      else console.log(`ok  ${c.name}`);
      continue;
    }
    if (!got.includes(c.expect[0])) { bad++; console.log(`FAIL ${c.name}: expected ${c.expect[0]}, got ${got.length ? got.join(',') : 'nothing'}`); }
    else console.log(`ok  ${c.name} -> ${c.expect[0]}`);
  }
  // The shipped artifact is the second clean control: a green production run must be green here too.
  if (existsSync(DIST)) {
    const scope = JSON.parse(readFileSync(SCOPE_PATH, 'utf8'));
    const pages = servedRoutes(DIST).map((p) => ({ page: p, html: readFileSync(pageFile(DIST, p), 'utf8') }));
    const { fails } = scopeFindings(pages, scope);
    if (fails.length) { bad++; console.log(`FAIL shipped artifact as clean control: ${fails.length} finding(s); first: ${fails[0].msg}`); }
    else console.log(`ok  shipped artifact (${pages.length} pages) is the clean control`);
  }
  console.log(`\nsection-scope selftest: ${cases.length + 1} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

// Astro emits `/` as index.html and every other route as <route>/index.html, except the 404 page, which
// lands as 404.html. A gate that assumes the general rule for /404 reads an empty page and reports the
// whole of it as missing regions (the same trap check:content and check:page-exit write down).
// A route is a file, and since ADR-0012 some files are render snapshots, not build output: the resolver
// in design/emitted-routes.mjs is the one home for that, so this wrapper keeps the (dist, route) argument
// order this gate's helpers already use.
const pageFile = (dist, route) => sharedPageFile(route, dist);

function main() {
  if (selftest) return runSelftest();
  if (!existsSync(SCOPE_PATH)) {
    console.error(`check:section-scope: no record at ${SCOPE_PATH}`);
    process.exit(1);
  }
  if (!existsSync(DIST)) {
    console.error(`check:section-scope: no artifact at ${DIST} — run npm run build first`);
    process.exit(1);
  }
  const scope = JSON.parse(readFileSync(SCOPE_PATH, 'utf8'));
  const routes = servedRoutes(DIST);
  const pages = routes.map((p) => {
    const path = pageFile(DIST, p);
    return { page: p, html: existsSync(path) ? readFileSync(path, 'utf8') : '' };
  });
  const { fails, info } = scopeFindings(pages, scope);
  if (dump) {
    for (const { page, html } of pages) {
      const { els } = elements(html);
      for (const r of scope.regions.filter((x) => x.page === page)) {
        const hit = els.find((e) => e.tag === r.tag && (r.attrs ?? []).every(([k, v]) => hasAttr(e.attrs, k, v)));
        if (!hit) { console.log(`${page}  MISSING region ${r.region}`); continue; }
        console.log(`${page}  <${r.tag} ${r.region}> subject=${r.subject}`);
        for (const e of els) {
          if (e.tag !== 'p' || e.open <= hit.open || e.open >= hit.close) continue;
          console.log(`   | ${norm(html.slice(e.open, e.close)).slice(0, 100)}`);
        }
      }
    }
    process.exit(0);
  }
  const regions = scope.regions.length;
  const rows = scope.regions.reduce((n, r) => n + (r.rows?.length ?? 0), 0);
  console.log(`section-scope: ${routes.length} built pages, ${regions} recorded regions, ${rows} registered paragraphs`);
  for (const i of info) console.log(i.note ? `  ${i.note}` : `  ${i.page}: ${i.regions} region(s), ${i.paragraphs} paragraph(s)`);
  if (fails.length) {
    for (const f of fails) console.log(`FAIL ${f.rule} [${f.page}${f.region ? ' ' + f.region : ''}] ${f.msg}`);
    console.log(`\n${fails.length} finding(s)`);
    process.exit(1);
  }
  console.log('ok — every paragraph is registered to the section that paints it, every truncated list ends with a control, and every date surface has rail before copy');
}

// Guard so a caller can import `elements` and `scopeFindings` without running the gate.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
