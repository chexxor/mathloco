#!/usr/bin/env node
// ink-coverage.mjs — PROBE, not a gate (round 9, composition brief 2026-12-09 §7): "fraction of the
// 1164 box occupied by ink, per band. That is the number 'doesn't use space well' refers to."
//
//   node design/ink-coverage.mjs            # every served HTML route at 1240, bands of 800px
//   node design/ink-coverage.mjs /dates     # one route
//
// "Ink" is an element painted with `var(--color-ink)` — the D89 band ground, the one dark mass the
// round reserves exactly one of per route. The probe slices each page into 800px bands from the top
// of the document, and per band reports:
//   box    the 1164px composition box's area in the band (what a visitor's eye has to fill)
//   ink    the area of ink-painted blocks that intersect the band (clipped to it)
//   frac   ink / box — the number the brief's "doesn't use space well" points at
// It prints a table and exits 0 always: a probe reports numbers, it does not verdict (the same
// class as check:area / check:rhythm / check:color). It measures dist/client through
// design/grill/dist-measure.mjs, so run `npm run build` (and `npm run render:snapshot` for the
// Worker-rendered routes) first.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { servedRoutes, pageFile } from './emitted-routes.mjs';

const WIDTH = 1240;
const HEIGHT = 1400;
const BAND = 800;
const BOX = 1164;

// The measure script: every element whose painted background resolves to the ink token, with its
// rect and the page's box geometry. Computed colours come back in author syntax (oklch), so the
// comparison is against the token's own computed value read off a probe element the page cannot
// have — simplest honest read: an element whose backgroundColor contains the ink lightness the
// palette record solved (L 18.92%). We match on the computed string of `--color-ink` resolved via
// a scratch element, so a palette re-solve moves the probe with it.
const MEASURE = `(() => {
  const out = { done: false, errors: [], ink: [], box: null, docH: document.documentElement.scrollHeight };
  const send = () => { out.done = true; fetch(window.__MEASURE_ENDPOINT, { method: 'POST', mode: 'no-cors', body: JSON.stringify(out) }).catch(() => {}); };
  try {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--color-ink)';
    document.body.appendChild(probe);
    const inkColor = getComputedStyle(probe).backgroundColor;
    probe.remove();
    const main = document.querySelector('main');
    const mr = main ? main.getBoundingClientRect() : null;
    out.box = mr ? { left: Math.round(mr.left), width: Math.round(mr.width) } : null;
    for (const el of document.querySelectorAll('body *')) {
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (cs.backgroundColor !== inkColor) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      out.ink.push({ top: Math.round(r.top + scrollY), h: Math.round(r.height), left: Math.round(r.left), w: Math.round(r.width) });
    }
  } catch (e) { out.errors.push(String(e && e.message ? e.message : e)); }
  send();
})();`;

const parseReport = (stdout) => {
  const lines = String(stdout).split('\n');
  const start = lines.findIndex((l) => l.trim() === '{');
  if (start < 0) return null;
  try { return JSON.parse(lines.slice(start).join('\n')); } catch { return null; }
};

const measureRoute = async (route) => {
  const { writeFileSync, unlinkSync } = await import('node:fs');
  const tmp = resolve('.design', `tmp-ink-measure-${Date.now()}.js`);
  writeFileSync(tmp, MEASURE);
  try {
    const out = execFileSync('node', [
      'design/grill/dist-measure.mjs', 'dist/client', route, tmp, String(WIDTH), String(HEIGHT),
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return parseReport(out);
  } finally {
    try { unlinkSync(tmp); } catch {}
  }
};

const bands = (docH) => {
  const n = Math.max(1, Math.ceil(docH / BAND));
  return Array.from({ length: n }, (_, i) => ({ top: i * BAND, bottom: Math.min((i + 1) * BAND, docH) }));
};

const coverage = (rep) => {
  const boxW = rep.box ? Math.min(rep.box.width, BOX) : BOX;
  const rows = bands(rep.docH).map((b) => {
    let inkArea = 0;
    for (const el of rep.ink) {
      const overlap = Math.max(0, Math.min(b.bottom, el.top + el.h) - Math.max(b.top, el.top));
      if (overlap > 0) inkArea += el.w * overlap;
    }
    const boxArea = boxW * (b.bottom - b.top);
    return { ...b, ink: Math.round(inkArea), box: Math.round(boxArea), frac: boxArea ? +(inkArea / boxArea).toFixed(3) : 0 };
  });
  const totalInk = rows.reduce((s, r) => s + r.ink, 0);
  const totalBox = rows.reduce((s, r) => s + r.box, 0);
  return { rows, frac: totalBox ? +(totalInk / totalBox).toFixed(3) : 0 };
};

const argv = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const dist = resolve('dist/client');
if (!existsSync(resolve(dist, '_astro'))) {
  console.error('ink-coverage: no dist/client/_astro — run `npm run build` (and `npm run render:snapshot`) first.');
  process.exit(1);
}
const routes = argv.length ? argv : servedRoutes(dist);
for (const route of routes) {
  if (!pageFile(route, dist)) { console.log(`  skip ${route}: not a document route`); continue; }
  let rep;
  try { rep = await measureRoute(route); } catch (err) { console.log(`  FAIL ${route}: ${String(err.message || err).split('\n')[0]}`); continue; }
  if (!rep || (rep.errors && rep.errors.length)) { console.log(`  FAIL ${route}: no report${rep && rep.errors && rep.errors.length ? ': ' + rep.errors.join('; ') : ''}`); continue; }
  const cov = coverage(rep);
  console.log(`${route} — ${rep.docH}px tall, ink-painted blocks: ${rep.ink.length}, page fraction: ${cov.frac}`);
  for (const r of cov.rows) {
    console.log(`  band ${String(r.top).padStart(5)}-${String(r.bottom).padEnd(5)}  ink ${String(r.ink).padStart(7)} / box ${String(r.box).padStart(7)}  = ${r.frac}`);
  }
}