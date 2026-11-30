#!/usr/bin/env node
/**
 * check:row-groups — every `/dates` row sits under the heading of the series it belongs to.
 *
 *   npm run check:row-groups                # the artifact as it ships
 *   npm run check:row-groups:selftest       # plant each defect, require each to FAIL (D282)
 *   node scripts/check-row-groups.mjs --dist dist/client
 *
 * Why this gate exists (MS53, S133, D517). Before MS53 `/dates` printed one flat list of three rows and each
 * row repeated its own series name as its heading: "Social", "Study session", "Social". A reader had to read
 * three headings to work out that two of them were the same series, which is the opposite of what a schedule
 * is for. The rows are now bucketed by series under a heading, and the bucket is a decision with a rule behind
 * it (`seriesGroups()` in `src/lib/event-groups.mjs`, the same module that already decides when two snapshot
 * rows are one meeting, D318). A grouping drawn in markup is a grouping nothing checks: delete the heading,
 * move a row, or type a series name the site does not own, and every other gate stays green. This gate is the
 * detector, and it derives the expected groups from the resolver rather than from the page it is auditing
 * (D238's rule: a gate that reads the page's own claim about itself proves nothing).
 *
 * What it fails on, each named with the fix:
 *   FAIL groups-missing          no `[data-series-groups]` wrapper at all — the page is back to a flat list
 *   FAIL row-outside-group       a `<li data-surface="row">` painted outside any `[data-series-group]`
 *   FAIL group-heading-missing   a group with no `data-series-heading` heading at any level, so the group is
                               unnamed; the gate does not care which level, because `check:outline` owns heading
                               depth and refuses a skipped level — which is why the series heads are h2 here
 *   FAIL group-label-unmapped    a heading naming a series `SERIES_VOCABULARY` does not define (D339: the site
 *                                owns the event vocabulary; an unmapped name must not reach a page)
 * FAIL group-membership-mismatch the rows under a heading are not the rows `seriesGroups()` puts in that group,
 *                                or the groups appear in an order the window does not support
 *   FAIL group-count-wrong       the heading's "N dates" disagrees with `data-series-count` and with the rows
 *   FAIL group-empty             a headed group with no rows in it
 *
 * Deliberately NOT enforced: that a page has two groups. The number of groups is whatever the window holds —
 * one series in the window is one group, and an empty window is the state `check:empty-window` owns (S130).
 */
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
// The snapshot is read with readFileSync, not imported: `src/lib/events.mjs` imports `data/events.json`, and a
// plain `node` process cannot import JSON (MS42, D264). The window and grouping rules are the JSON-free
// modules precisely so a gate can re-derive what the page should paint from the code the page runs (D238).
import { scheduleWindow, todayInZone } from '../src/lib/event-window.mjs';
import { seriesGroups, publishedSeriesNames } from '../src/lib/event-groups.mjs';
import { pageFile, servedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const SELFTEST = args.includes('--selftest');
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const DATA = resolve(argOne('--data', 'data/events.json'));
const SCRATCH = resolve('.design/tmp-row-groups-selftest');

/** The subtree of a `<div>`: everything up to its matching close tag, depth counted on `div` only —
 *  the same walk `check:cta-duplicates` uses for a `data-cta-block` (D467). */
const subtree = (html, startIdx) => {
  let depth = 0;
  for (const m of html.slice(startIdx).matchAll(/<(\/?)div\b[^>]*>/g)) {
    if (m[1]) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) return html.slice(startIdx, startIdx + m.index + m[0].length);
  }
  return html.slice(startIdx);
};

/** Pure verdict over one page's HTML plus the groups the resolver says it should print. */
const verdict = (html, route, expected) => {
  const fails = [];
  const wrapperIdx = html.indexOf('<div data-series-groups>');
  if (wrapperIdx < 0) {
    const rows = [...html.matchAll(/<li\b[^>]*data-surface="row"/g)].length;
    if (rows) {
      fails.push({ rule: 'groups-missing', detail: `${route}: ${rows} date row(s) painted with no [data-series-groups] wrapper — MS53's grouping has been flattened back into one list` });
    }
    return fails;
  }
  const wrapper = subtree(html, wrapperIdx);

  const groupStarts = [...wrapper.matchAll(/<div\b[^>]*data-series-group="([^"]+)"[^>]*data-series-count="(\d+)"/g)];
  if (!groupStarts.length) {
    fails.push({ rule: 'groups-missing', detail: `${route}: [data-series-groups] is painted empty — the wrapper exists and names no group` });
    return fails;
  }

  // Every row the page paints, and where it sits relative to the groups.
  const allRows = [...wrapper.matchAll(/<li\b[^>]*data-surface="row"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g)];
  const spans = groupStarts.map((m, i) => ({
    slug: m[1],
    count: Number(m[2]),
    text: subtree(wrapper, m.index),
    from: m.index,
    to: i + 1 < groupStarts.length ? groupStarts[i + 1].index : wrapper.length,
  }));
  for (const r of allRows) {
    const inside = spans.find((s) => r.index >= s.from && r.index < s.to);
    if (!inside) {
      fails.push({ rule: 'row-outside-group', detail: `${route}: the row for ${r[1]} is painted inside [data-series-groups] but under no [data-series-group] — a date with no series heading above it` });
    }
  }

  const painted = spans.map((s) => {
    const heading = /<h\d\b[^>]*data-series-heading="([^"]*)"/.exec(s.text);
    const dates = [...s.text.matchAll(/<li\b[^>]*data-surface="row"[^>]*data-date="(\d{4}-\d{2}-\d{2})"/g)].map((m) => m[1]);
    return { slug: s.slug, count: s.count, label: heading ? heading[1] : null, dates };
  });

  for (const p of painted) {
    if (!p.label) {
      fails.push({ rule: 'group-heading-missing', detail: `${route}: group "${p.slug}" has no data-series-heading; the group is a pile of dates with no name (MS53's whole point)` });
      continue;
    }
    if (!publishedSeriesNames().includes(p.label)) {
      fails.push({ rule: 'group-label-unmapped', detail: `${route}: group heading "${p.label}" is not in the site's series vocabulary (${publishedSeriesNames().join(', ')}); the resolver refuses such a name on a row (D339), so it must not head a group either` });
    }
    if (p.dates.length === 0) {
      fails.push({ rule: 'group-empty', detail: `${route}: group "${p.label}" is headed and holds no rows` });
    }
    if (p.count !== p.dates.length) {
      fails.push({ rule: 'group-count-wrong', detail: `${route}: group "${p.label}" declares data-series-count="${p.count}" and paints ${p.dates.length} row(s)` });
    }
  }

  const sameShape = painted.length === expected.length && painted.every((p, i) =>
    p.label === expected[i].label && p.dates.join(' ') === expected[i].dates.join(' '));
  if (!sameShape) {
    const want = expected.map((e) => `${e.label}: ${e.dates.join(', ') || 'none'}`).join(' | ');
    const got = painted.map((e) => `${e.label ?? '(unnamed)'}: ${e.dates.join(', ') || 'none'}`).join(' | ');
    fails.push({ rule: 'group-membership-mismatch', detail: `${route}: the page groups the dates as ${got}, but seriesGroups() over the window the page prints says ${want} (the groups come from src/lib/event-groups.mjs, not from the markup)` });
  }

  return fails;
};

/** The groups the resolver says this build's window should print. */
const expectedGroups = () => {
  const rows = JSON.parse(readFileSync(DATA, 'utf8')).events ?? [];
  const win = scheduleWindow(rows, todayInZone());
  return seriesGroups(win.shown).map((g) => ({ label: g.label, slug: g.slug, dates: g.rows.map((r) => String(r.row.start ?? '').slice(0, 10)) }));
};

const pageHtml = (dist, route) => {
  const f = pageFile(route, dist);
  return f ? readFileSync(f, 'utf8') : '';
};

if (!existsSync(DIST)) { console.error(`check:row-groups: no artifact at ${DIST} — run npm run build first`); process.exit(2); }

if (!SELFTEST) {
  const routes = servedRoutes(DIST).filter((r) => pageHtml(DIST, r).includes('data-surface="row"'));
  if (!routes.length) { console.error('check:row-groups: no built page paints a date row — the schedule is missing or the artifact is stale'); process.exit(1); }
  const expected = expectedGroups();
  const fails = routes.flatMap((r) => verdict(pageHtml(DIST, r), r, expected));
  console.log(`check:row-groups - ${routes.length} page(s) with date rows; resolver groups: ${expected.map((e) => `${e.label} (${e.dates.length})`).join(', ') || 'none'} @measured ${new Date().toISOString().slice(0, 10)} by this gate`);
  if (fails.length) {
    console.log(`FAIL ${fails.length} finding(s):`);
    for (const f of fails) console.log(`  ${f.rule}: ${f.detail}`);
    process.exit(1);
  }
  console.log('ok - every date row sits under the heading of its series, and the groups match the resolver');
  process.exit(0);
}

/* ------------------------------ the selftest (D282) ------------------------------ */

/** Every planting edits a COPY of dist, never the artifact (design/README.md: a measurement step must not
 *  mutate what gets deployed). `fixtureArtifact` puts the server-rendered routes back at their conventional
 *  paths so a planting has a file to edit (ADR-0012, D512). */
function plant(name, mutator) {
  const dir = join(SCRATCH, name);
  rmSync(dir, { recursive: true, force: true });
  fixtureArtifact(DIST, dir);
  const file = pageFile('/dates', dir);
  if (!file) throw new Error('no /dates page in the fixture artifact — the resolver cannot plant on a route it cannot find');
  const html = readFileSync(file, 'utf8');
  const next = mutator ? mutator(html) : html;
  if (mutator && next === html) throw new Error(`planting ${name} changed nothing - the markup it edits is not in the built page (D265: a silent planting)`);
  writeFileSync(file, next);
  return verdict(readFileSync(file, 'utf8'), '/dates', expectedGroups()).map((f) => f.rule);
}

const CASES = [
  // The shipped artifact is the clean control: a green production run must be green here too (D265).
  ['control-shipped-artifact', null],
  // 1. the grouping flattened back into one list.
  ['groups-missing', (h) => h.replace('<div data-series-groups>', '<div>')],
  // 2. a row painted inside the wrapper but under no heading: the defect MS53 exists to catch.
  //    Every anchor here is a handle the built page actually carries, not source indentation - a planting
  //    quoted from Schedule.astro is a silent planting, since Astro emits no newlines (D265).
  ['row-outside-group', (h) => {
    const m = /<li\b[^>]*data-surface="row"[^>]*data-date="(\d{4}-\d{2}-\d{2})"[\s\S]*?<\/li>/.exec(h);
    if (!m) throw new Error('planting row-outside-group found no date row to move - the window changed; re-derive this planting from the built page rather than trusting a hardcoded date (D265)');
    const open = h.indexOf('<div data-series-groups>');
    if (open < 0) throw new Error('planting row-outside-group found no [data-series-groups] wrapper to plant in');
    return h.replace(m[0], '').replace('<div data-series-groups>', `<div data-series-groups>${m[0]}`);
  }],
  // 3. the heading deleted: a group of dates nobody has named.
  ['group-heading-missing', (h) => h.replace(/<h\d id="series-social"[\s\S]*?<\/h\d>/, '')],
  // 4. a heading naming a series the site does not own.
  ['group-label-unmapped', (h) => h.replace('data-series-heading="Social">', 'data-series-heading="Book club">')],
  // 5. the two groups' headings swapped: the rows under a heading are not the rows the resolver puts in
  //    that series, while every count stays honest. Swapping the whole <h3> keeps the attribute and the
  //    printed label in step, so this plants a membership defect and nothing else.
  ['group-membership-mismatch', (h) => {
    const open = h.indexOf('<div data-series-groups>');
    if (open < 0) throw new Error('planting group-membership-mismatch found no [data-series-groups] wrapper to plant in');
    const sub = subtree(h, open);
    const heads = [...sub.matchAll(/<h\d\b[^>]*data-series-heading="[^"]*"[\s\S]*?<\/h\d>/g)];
    if (heads.length < 2) throw new Error(`planting group-membership-mismatch needs two series in the window; this build has ${heads.length} - re-derive it against the current window (D265)`);
    const [A, B] = [heads[0][0], heads[1][0]];
    const swapped = sub.replace(A, '@@HEAD@@').replace(B, A).replace('@@HEAD@@', B);
    return h.replace(sub, swapped);
  }],
  // 6. the heading's count lies about the rows.
  ['group-count-wrong', (h) => h.replace('data-series-count="2"', 'data-series-count="3"')],
  // 7. an empty group, headed and holding nothing - appended inside the wrapper, at the end of the
  //    wrapper's own subtree (computed, not guessed from source indentation).
  ['group-empty', (h) => {
    const open = h.indexOf('<div data-series-groups>');
    if (open < 0) throw new Error('planting group-empty found no [data-series-groups] wrapper to plant in');
    const sub = subtree(h, open);
    const empty = '<div class="mt-4" data-series-group="phantom" data-series-count="0" aria-labelledby="series-phantom"><h2 id="series-phantom" class="text-label" data-series-heading="Study session">Study session</h2><span class="text-label text-ink-3">0 dates</span><ul class="space-y-4 mt-2"></ul></div>';
    return h.replace(sub, `${sub.slice(0, sub.lastIndexOf('</div>'))}${empty}</div>`);
  }],
];

const control = verdict(pageHtml(DIST, '/dates'), '/dates', expectedGroups());
if (control.length) {
  console.error(`check:row-groups:selftest: the shipped artifact is not clean (${control[0].rule}) - fix the page before planting defects in it (D265).`);
  process.exit(1);
}

let wrong = 0;
console.log(`check:row-groups selftest - ${CASES.length} cases planted in copies of ${DIST}`);
for (const [expected, mutator] of CASES) {
  let got;
  try { got = plant(expected, mutator); } catch (e) { console.log(`  ERROR  ${expected}: ${e.message}`); wrong++; continue; }
  if (expected === 'control-shipped-artifact') {
    const ok = got.length === 0;
    console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected clean, got ${got.join(', ') || 'none'}`);
    if (!ok) wrong++;
    continue;
  }
  const ok = got.includes(expected);
  console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${expected}: expected ${expected}, got ${got.join(', ') || 'nothing'}`);
  if (!ok) wrong++;
}
console.log(wrong ? `FAIL ${wrong} case(s) wrong` : `ok - ${CASES.length} cases, 0 wrong`);
process.exit(wrong ? 1 : 0);
