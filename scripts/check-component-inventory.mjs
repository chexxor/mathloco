#!/usr/bin/env node
// check-component-inventory.mjs — the component inventory is real, current, and covers the directory.
//
//   npm run check:component-inventory            the gate (source-only; in `verify` before `build`, D118)
//   npm run check:component-inventory:selftest   plant each defect class, require each to be named
//   node scripts/check-component-inventory.mjs --show   the record as generated, for a report
//
// WHY THIS GATE EXISTS (the component-composition report of 2026-12-13, §8 recommendation 1). The report's
// §5 component census was hand-compiled, and a hand-compiled census is already wrong once: it reads
// CallToAction as "0 props — no Props in file" while the file destructures ten from Astro.props and three
// pages call it with props. design/component-inventory.mjs generates the record from the source; this gate
// re-derives it and fails when the tracked record and the source disagree in EITHER direction — a prop
// added or dropped without the record following (props-drift), a rest-spread that appeared or vanished
// (props-drift), a call site moved (callsite-drift), a component added or deleted without its row
// (inventory-missing-component / inventory-stale-component). The copy-index pattern, transferred whole:
// the generator owns the record, the gate owns the disagreement (design/copy-index.mjs + this shape).
//
// ANATOMY (add-a-gate): verdict() is pure over (tracked, generated), so the selftest plants in memory
// over the real record and the real source without touching disk; the clean control is the shipped pair,
// which must produce zero findings. The denominator guard: a generator that finds no components under
// src/components/ is a parser that matches nothing, and a green run over it would be the silent-pass
// case — it is its own named finding.
//
// Source-only: no build, no dist, no browser; it runs before `build` in the DEPLOY set so the defect is
// caught on the branch that introduced it (D118).

import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { inventory, verdict } from '../design/component-inventory.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const RECORD = join(ROOT, 'design', 'component-inventory.json');

const readTracked = () => {
  if (!existsSync(RECORD)) return null;
  try {
    return JSON.parse(readFileSync(RECORD, 'utf8'));
  } catch {
    return { __parseError: true };
  }
};

const main = () => {
  const args = process.argv.slice(2);
  if (args.includes('--selftest')) return selftest();
  if (args.includes('--show')) {
    console.log(JSON.stringify(inventory(), null, 1));
    return;
  }
  const tracked = readTracked();
  if (tracked && tracked.__parseError) {
    console.error('check:component-inventory - FAIL design/component-inventory.json is not parseable JSON - regenerate it with `node design/component-inventory.mjs` and commit the record');
    process.exit(1);
  }
  const generated = inventory();
  const findings = verdict(tracked, generated);
  if (findings.length) {
    console.error(`check:component-inventory - ${findings.length} finding(s) - the record and the source disagree:`);
    for (const f of findings) console.error(`  FAIL ${f}`);
    console.error('fix: `node design/component-inventory.mjs` regenerates the record; commit it in the same change that moved the props or the call sites, or the move itself is the defect.');
    process.exit(1);
  }
  console.log(`ok - ${generated.components.length} components under src/components/, every row matches the source: props surface, rest-spread and call sites (${generated.components.reduce((n, c) => n + c.callSites.length, 0)} call sites counted)`);
};

/** The selftest: plant each defect class over the real record and the real source; each must be named. */
const selftest = () => {
  const tracked = readTracked();
  const generated = inventory();
  const clone = (x) => structuredClone(x);
  const row = (rec, name) => rec.components.find((c) => c.name === name);

  const cases = [
    { name: 'clean control - the shipped record against the source', tracked: clone(tracked), generated: clone(generated), want: [] },
    {
      name: 'a prop dropped from the record (SignUpLinksCluster loses `freshness`)',
      tracked: (() => { const t = clone(tracked); row(t, 'SignUpLinksCluster').props = row(t, 'SignUpLinksCluster').props.filter((p) => p !== 'freshness'); return t; })(),
      generated: clone(generated),
      want: ['props-drift: SignUpLinksCluster'],
    },
    {
      name: 'a prop invented in the record (EventCard gains `wiggle`)',
      tracked: (() => { const t = clone(tracked); row(t, 'EventCard').props.push('wiggle'); return t; })(),
      generated: clone(generated),
      want: ['props-drift: EventCard'],
    },
    {
      name: 'the rest-spread flag flipped (CallToAction says no rest, source says yes)',
      tracked: (() => { const t = clone(tracked); row(t, 'CallToAction').restSpread = false; return t; })(),
      generated: clone(generated),
      want: ['props-drift: CallToAction'],
    },
    {
      name: 'a component added to the source with no row (a Ghost component)',
      tracked: clone(tracked),
      generated: (() => { const g = clone(generated); g.components.push({ name: 'Ghost', file: 'src/components/Ghost.astro', kind: 'astro', props: [], restSpread: false, callSites: [] }); return g; })(),
      want: ['inventory-missing-component: Ghost'],
    },
    {
      name: 'a component deleted from the source with its row still in the record (Footer row, no source)',
      tracked: clone(tracked),
      generated: (() => { const g = clone(generated); g.components = g.components.filter((c) => c.name !== 'Footer'); return g; })(),
      want: ['inventory-stale-component'],
    },
    {
      name: 'a call site moved (Navigation\'s row names Layout.astro:999, the source says :122)',
      tracked: (() => { const t = clone(tracked); row(t, 'Navigation').callSites = ['src/layouts/Layout.astro:999']; return t; })(),
      generated: clone(generated),
      want: ['callsite-drift: Navigation'],
    },
    { name: 'the record absent', tracked: null, generated: clone(generated), want: ['inventory-missing'] },
    { name: 'the generator found nothing (the denominator guard)', tracked: clone(tracked), generated: { components: [] }, want: ['inventory-empty-generator'] },
  ];

  // Instrument assertions: the selftest runs against the real tree, so the real pair must be coherent
  // before any planting means anything (a parser matching nothing cannot selftest honestly).
  const dirCount = readdirSync(join(ROOT, 'src', 'components')).filter((f) => /\.(astro|svelte)$/.test(f)).length;
  const instrument = [];
  if (!tracked || !Array.isArray(tracked.components)) instrument.push('the record is not readable - the plantings below have nothing real to mutate');
  else {
    if (tracked.components.length !== dirCount) instrument.push(`the record holds ${tracked.components.length} rows, src/components/ holds ${dirCount} component files - regenerate before trusting any planting`);
    if (tracked.components.length !== generated.components.length) instrument.push('the record and the generator disagree on the component count');
  }

  let bad = 0;
  for (const c of cases) {
    const got = verdict(c.tracked, c.generated);
    const miss = c.want.filter((w) => !got.some((f) => f.startsWith(w)));
    const extra = got.filter((f) => !c.want.some((w) => f.startsWith(w)));
    const ok = !miss.length && !extra.length;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(84)} ${got.map((f) => f.split(':')[0]).join(',') || '(silent)'}`);
    if (!ok) {
      if (miss.length) console.log(`        missing: ${miss.join('; ')}`);
      if (extra.length) console.log(`        extra:   ${extra.join('; ')}`);
    }
  }
  for (const m of instrument) { console.log(`FAIL instrument: ${m}`); bad++; }
  if (bad) { console.error(`check:component-inventory:selftest - ${bad} case(s) wrong`); process.exit(1); }
  console.log(`check:component-inventory:selftest - ${cases.length} cases (clean control + ${cases.length - 1} plantings) + ${instrument.length} instrument failures, 0 wrong`);
};

main();