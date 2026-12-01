#!/usr/bin/env node
// past-row-price.mjs — the pixel price of `/past` items 2 and 3, measured on specimens.
//
//   node design/grill/past-row-price.mjs
//
// WHY THIS EXISTS. `docs/past-surface-plan-2026-11-30.md` §5 leaves two items to the operator and closes with
// "Anyone proposing item 3 owes that number first": a past row today carries no `[data-event-card]` handle, so
// the fold cost of printing a time and a place is **unmeasured**, not zero (D443's rule about a deferral, and
// AGENTS.md's rule that a measured number carries its date and its probe). The operator cannot rule on items 2
// and 3 without the price, and the delegate may not ship the markup to get it (MS55's exit criterion says no
// `src/pages/past.astro` markup changes, and D461 says nothing becomes a sentence until it is signed). So the
// price is taken from a **specimen**: a copy of this commit's `dist/client` with the candidate shapes painted
// into the two rows the page already prints, measured with the same probe the card gate uses. Nothing in dist/
// is touched (D238: a measurement step must not mutate what gets deployed); the copies live in `.design/`.
//
// Four shapes, because "a destination" and "time and place" each have a cheap and a card-shaped answer:
//   A  bare line      item 3 without the card grammar: a second line inside the existing <li>
//   B  card          item 3 with the two-zone grammar (`data-event-card` + `data-event-rail` + `data-event-copy`),
//                    which is what `check:section-scope`'s exemption trigger demands the moment a row carries a
//                    venue, and what makes `check:card-size`'s R1/R1b/R2 apply to `/past` for the first time
//   C  card + link   B plus item 2 shape (b): the name becomes an anchor to the platform URL the snapshot carries
//   D  card + link + map  C plus the `geo:` map exit `check:venue-map` requires of a printed venue
//
// It prints the height at each viewport, the delta per row, where the last row ends against the 844 fold, and
// the card's own box and copy-column width at 320 — the numbers §5's "one measurement that re-ranks this list"
// asks for. Probe, not a gate (D269): it reports numbers and exits 0.
import { readFileSync, writeFileSync, existsSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const SPEC_ROOT = '.design/past-row-specimen';
const WIDTHS = [320, 390, 1240];
const HEIGHT = { 320: 844, 390: 844, 1240: 1400 };

// The two rows /past paints today, with the facts data/events.json carries for them.
const ROWS = [
  { date: '2026-11-25', name: 'Study session', time: '6:00 pm – 8:00 pm Central',
    venue: "Kowalski's Market", address: '5327 Lyndale Avenue South, Minneapolis',
    leaf: ['Nov', '25', 'Wed'], url: 'https://mobilizon.labradorius.com/events/bccd6c33-c3c1-487f-b52d-887374e79134' },
  { date: '2026-11-21', name: 'Social', time: '12:00 pm – 1:00 pm Central',
    venue: 'Angel Food Bakery', address: '8100 Minnetonka Boulevard, Saint Louis Park',
    leaf: ['Nov', '21', 'Sat'], url: 'https://mobilizon.labradorius.com/events/649bf59a-1989-43c2-b336-46f79ce403b1' },
];

// The card markup is copied from the shipped EventCard (dist/client/dates/index.html row, @measured 2026-12-01),
// not invented here, so the specimen measures the shape the gate already accepts rather than a guess at one.
const cardRow = (r, opts) => {
  const name = opts.link
    ? `<a href="${r.url}" target="_blank" rel="noopener noreferrer" class="underline text-ink-2 hover:text-accent">${r.name}<span class="sr-only">, opens in a new tab</span></a>`
    : r.name;
  const map = opts.map
    ? `<a href="geo:44.9688271,-93.2975605?q=44.9688271,-93.2975605" data-cta="venue-map" data-venue-geo="44.9688271,-93.2975605" class="min-h-8 inline-flex items-center text-label font-medium text-ink underline decoration-rule underline-offset-2 hover:text-accent hover:decoration-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">View location on a map<span class="sr-only"> — ${r.venue}</span></a>`
    : '';
  return `<li data-surface="past-row" data-date="${r.date}" data-event-card><div class="rounded-card inset-shadow-rule px-4 py-4 sm:px-6 flex flex-col lg:flex-row lg:items-center gap-4 lg:gap-6"><div aria-hidden="true" data-leaf data-event-rail class="bg-tint rounded-control w-28 self-start lg:self-auto flex-shrink-0 px-4 py-3 text-center"><p class="text-label font-semibold uppercase tracking-wide text-ink-2">${r.leaf[0]}</p><p class="text-heading font-extrabold tabular-nums text-ink">${r.leaf[1]}</p><p class="text-label text-ink-3">${r.leaf[2]}</p></div><div data-copy data-event-copy class="min-w-0 flex-1"><div data-head><p class="tabular-nums"><time datetime="${r.date}"><span class="sr-only">${r.date} at </span><span class="text-label text-ink-3">${r.time}</span></time></p><h2 class="mt-1 text-lede font-bold text-ink font-body">${name}</h2></div><div data-copy-prose class="max-w-measure"><p class="mt-2 text-label font-semibold text-ink" data-venue-name="${r.venue}">${r.venue}</p><p class="mt-1 text-body leading-prose text-ink-2 font-body" data-venue-address="${r.address}">${r.address}</p>${map}</div></div></div></li>`;
};

const bareRow = (r) =>
  `<li data-surface="past-row" data-date="${r.date}"><time class="tabular-nums" datetime="${r.date}">${r.leaf[0]} ${r.leaf[1]}, 2026</time> — ${r.name}<span class="block text-label text-ink-3 mt-1">${r.time.replace(' Central', '')} · ${r.venue}, ${r.address.split(',')[0]}</span></li>`;

const SHAPES = {
  A: { desc: 'item 3 without the card grammar (one extra line per row)', row: bareRow },
  B: { desc: 'item 3 as a card (rail + copy, no exits)', row: (r) => cardRow(r, {}) },
  C: { desc: 'items 2+3 as a card with the name as the destination', row: (r) => cardRow(r, { link: true }) },
  D: { desc: 'items 2+3 as a card, name linked, plus the geo map exit', row: (r) => cardRow(r, { link: true, map: true }) },
};

function buildSpecimen(name, rowFn) {
  mkdirSync(SPEC_ROOT, { recursive: true });
  const dir = join(SPEC_ROOT, name);
  if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
  execFileSync('cp', ['-r', 'dist/client', dir]);
  const file = join(dir, 'past', 'index.html');
  let html = readFileSync(file, 'utf8');
  let n = 0;
  html = html.replace(/<li data-surface="past-row"[\s\S]*?<\/li>/g, () => { n++; return rowFn(ROWS[n - 1] ?? ROWS[0]); });
  writeFileSync(file, html);
  return { dir, rows: n };
}

const MEASURE = '.design/past-row-measure.js';
writeFileSync(MEASURE, `(() => {
  const box = (el) => { if (!el) return null; const r = el.getBoundingClientRect();
    return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +(r.bottom + scrollY).toFixed(1) }; };
  const rows = [...document.querySelectorAll('[data-surface="past-row"]')];
  const paras = [...document.querySelectorAll('[data-venue-address]')].map((p) => {
    const nodes = [...p.childNodes].filter((n) => n.nodeType === 3);
    const lines = new Map();
    for (const n of nodes) {
      const re = /\\S+/g; let m;
      while ((m = re.exec(n.data)) !== null) {
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const rects = rg.getClientRects(); if (!rects.length) continue;
        const top = Math.round(rects[0].top);
        lines.set(top, (lines.get(top) || 0) + m[0].length + 1);
      }
    }
    const per = [...lines.values()].map((x) => x - 1);
    return { lines: per.length, maxChars: per.length ? Math.max(...per) : 0 };
  });
  const cards = rows.map((row) => {
    const card = row.querySelector('.rounded-card');
    const copy = row.querySelector('[data-event-copy]');
    const rail = row.querySelector('[data-event-rail]');
    const answers = [row.querySelector('[data-leaf]'), row.querySelector('[data-head]'), row.querySelector('[data-venue-name]'), row.querySelector('[data-venue-address]')].map(box).filter(Boolean);
    return { outer: box(row), card: box(card), copy: box(copy), rail: box(rail),
      answerBottom: answers.length ? Math.max(...answers.map((a) => a.bottom)) : null };
  });
  const last = rows.length ? box(rows[rows.length - 1]) : null;
  fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify({
    vw: innerWidth, vh: innerHeight,
    pageHeight: document.body.scrollHeight,
    rows: rows.length,
    rowHeights: cards.map((c) => c.outer.h),
    cards: cards,
    addressLines: paras,
    lastRowBottom: last ? last.bottom : 0,
    rowsBelowFold: rows.filter((r) => (r.getBoundingClientRect().bottom + scrollY) > 844).length,
    done: true,
  }) }).catch(() => {});
})();`);

function measure(distDir, w) {
  const out = execFileSync('node', ['design/grill/dist-measure.mjs', distDir, '/past', MEASURE, String(w), String(HEIGHT[w])], { encoding: 'utf8' });
  const m = out.match(/\{[\s\S]*?"done": true\s*\}/);
  return m ? JSON.parse(m[0]) : null;
}

if (!existsSync('dist/client/past/index.html')) {
  console.error('no dist/client/past/index.html - run npm run build first');
  process.exit(2);
}

const base = {};
for (const w of WIDTHS) base[w] = measure('dist/client', w);

const specimens = {};
for (const [shape, s] of Object.entries(SHAPES)) {
  const built = buildSpecimen(shape, s.row);
  specimens[shape] = { built, at: {} };
  for (const w of WIDTHS) specimens[shape].at[w] = measure(built.dir, w);
}

console.log(`/past row shapes, measured on specimens of dist/client (Linux native, Firefox headless, @measured ${new Date().toISOString().slice(0, 10)})`);
console.log('');
for (const w of WIDTHS) {
  const b = base[w];
  console.log(`=== ${w}x${HEIGHT[w]}  base page ${b.pageHeight} px, last row ends ${b.lastRowBottom}, ${b.rowsBelowFold} row(s) past the 844 fold`);
  for (const [shape, s] of Object.entries(specimens)) {
    const m = s.at[w];
    if (!m) { console.log(`  ${shape}: measurement failed`); continue; }
    const d = m.pageHeight - b.pageHeight;
    const perRow = m.cards.length ? (m.cards[0].outer.h - b.cards[0].outer.h) : 0;
    const card = m.cards[0]?.card;
    const copy = m.cards[0]?.copy;
    console.log(`  ${shape}  ${SHAPES[shape].desc}`);
    console.log(`      page ${m.pageHeight} (+${d} px, ${(Math.round((d / b.pageHeight) * 1000) / 10)}%)  last row ${m.lastRowBottom} (+${m.lastRowBottom - b.lastRowBottom})  rows past fold ${m.rowsBelowFold}  row height ${m.cards[0].outer.h} (+${perRow})`);
    if (card) console.log(`      card box ${card.w}x${card.h}  copy column ${copy ? copy.w : 'none declared'}px  rail ${m.cards[0].rail ? m.cards[0].rail.w : 0}px  answers end ${m.cards[0].answerBottom ?? 'n/a'}  address wraps ${m.addressLines[0].lines} lines at ${m.addressLines[0].maxChars} chars`);
  }
  console.log('');
}

console.log('Projected page height at the MAX_ROWS = 8 cap (src/lib/event-window.mjs), arithmetic on the measured per-row delta:');
for (const [shape, s] of Object.entries(specimens)) {
  for (const w of WIDTHS) {
    const b = base[w], m = s.at[w];
    if (!m) continue;
    const perRow = m.cards[0].outer.h - b.cards[0].outer.h;
    console.log(`  ${shape} @ ${w}: ${b.pageHeight} + 6 x ${perRow} = ${b.pageHeight + 6 * perRow} px  (8 rows; last row ${b.lastRowBottom + 6 * perRow} vs the 844 fold)`);
  }
}
console.log('\nGates that would hold a shipped shape: check:card-size (R1/R1b/R2 now apply to /past), check:section-scope (the past-row exemption must be deleted in the same commit, plan item 6), check:row-geometry, check:venue-map, check:cta-context, check:link-ceiling, check:indexable.');
