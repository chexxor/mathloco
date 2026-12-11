#!/usr/bin/env node
// check:build-origin — every artifact on the origin says which build made it, and they must all say the
// same one, and it must be this tree's HEAD (round-14 §1, 2026-12-11, brief saved at
// docs/brief-round-14-2026-12-11.md).
//
// Why. Round-14 §0 measured three vintages served from one origin: pages carrying Dec-19 logic, a
// tokens.json dated the day of the review, and an events.ics whose every DTSTAMP was 2026-11-13 — a
// build made from a tree cut before fixes that had already landed. Nothing else in the suite can see
// that two artifacts on one origin are four weeks apart, because until this gate no artifact said where
// it came from. The four families:
//
//   HTML    <meta name="build" content="{sha} {at}">     (src/layouts/Layout.astro)
//   ICS     X-BUILD:{sha} {at}                            (src/lib/ics.mjs via the route)
//   JSON    {"build": {"sha": ..., "at": ...}}            (scripts/tokens-dump.mjs)
//   sitemap <!-- build:{sha} {at} -->                     (scripts/build-origin.mjs --stamp-sitemap)
//
// The rule: collect every artifact's stamp. All must be equal, and equal to `git rev-parse HEAD`. A
// stamp that reads `{sha}-dirty` means the build ran on an uncommitted tree — the artifact claims a
// commit it is not, and the gate says so. Clone mode: with no git repository the HEAD half is skipped
// and the artifacts are still held to each other (the mixed-vintage defect is what the gate exists for;
// the HEAD equality is a bonus a checkout always has).
//
//   node scripts/check-build-origin.mjs            the gate (in `verify`; needs dist/)
//   node scripts/check-build-origin.mjs --selftest plant each defect class, require each to be named
//   node scripts/check-build-origin.mjs --show     the stamps the gate read, for a report

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const DIST = 'dist/client';

/** `2026-12-11T16:18:59Z` -> "about Nd old" / "about Xh old" — the age a finding must name. */
const ageOf = (at) => {
  const t = Date.parse(String(at ?? ''));
  if (Number.isNaN(t)) return 'of unknown age (no readable timestamp)';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 90) return 'seconds old';
  if (s < 5400) return `about ${Math.round(s / 60)}m old`;
  if (s < 172800) return `about ${Math.round(s / 3600)}h old`;
  return `about ${Math.round(s / 86400)}d old`;
};

/** Parse a `{sha} {at}` stamp string; null when it is not one. */
const parseStamp = (raw) => {
  const m = /^(\S+) (\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z)$/.exec(String(raw ?? '').trim());
  return m ? { sha: m[1], at: m[2] } : null;
};

// A pure verdict, so the selftest plants defects in the data rather than on disk (the house pattern:
// check-indexable.mjs, check-plan.mjs). Every finding names the artifact and the fix.
function verdict(base) {
  const fail = [];
  const families = [
    ...base.pages.map((p) => ({ name: p.file, stamp: p.stamp })),
    { name: 'dist/client/events.ics', stamp: base.ics },
    { name: 'dist/client/tokens.json', stamp: base.json },
    ...base.sitemaps.map((s) => ({ name: s.file, stamp: s.stamp })),
  ];

  for (const f of families) {
    if (!f.stamp) {
      fail.push(`${f.name} carries no build stamp - an artifact that does not say which build made it is the D245 class (production ran a 2026-10-31 artifact for a week behind 22 green gates). The emitter that writes ${f.name} must read src/generated/build-origin.json (see scripts/build-origin.mjs and round-14 §1).`);
    }
  }

  const stamped = families.filter((f) => f.stamp);
  const distinct = new Map();
  for (const f of stamped) {
    const key = `${f.stamp.sha} ${f.stamp.at}`;
    if (!distinct.has(key)) distinct.set(key, []);
    distinct.get(key).push(f.name);
  }

  if (distinct.size > 1) {
    const lines = [...distinct.entries()].map(([k, names]) => `    ${k} (${ageOf(k.split(' ').slice(1).join(' '))}): ${names.join(', ')}`).join('\n');
    fail.push(`${distinct.size} different build stamps across the artifact - the origin serves more than one build, which is how round-14 §0 found a four-week-old feed behind fresh pages:\n${lines}\nRebuild from one tree so every emitter stamps the same origin.`);
  }

  for (const [key, names] of distinct) {
    const { sha } = parseStamp(key) ?? { sha: key };
    if (sha.endsWith('-dirty')) {
      fail.push(`${names.join(', ')} were built from a DIRTY tree (stamp ${sha}) - the artifact claims a commit it is not. Commit the tree and rebuild; a stamp ending in -dirty fails here by design.`);
    } else if (base.head && sha !== base.head) {
      fail.push(`${names.join(', ')} carry ${sha} but this tree's HEAD is ${base.head.slice(0, 7)} - the artifact predates the commits on it (or was built from another branch). ${ageOf(parseStamp(key)?.at)} as of this run. Rebuild (npm run build) so the artifact matches what the tree would ship.`);
    }
  }

  return fail;
}

function readBase() {
  if (!existsSync(root + DIST)) return null;

  // HTML: every built page, walked.
  const pages = [];
  const walk = (dir) => {
    for (const e of readdirSync(`${root}/${DIST}/${dir}`, { withFileTypes: true })) {
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) walk(rel);
      else if (e.name.endsWith('.html')) {
        const html = readFileSync(`${root}/${DIST}/${rel}`, 'utf8');
        const m = /<meta name="build" content="([^"]*)"/.exec(html);
        pages.push({ file: `dist/client/${rel}`, stamp: m ? parseStamp(m[1]) : null });
      }
    }
  };
  walk('');

  // ICS.
  let ics = null;
  const icsPath = `${root}/${DIST}/events.ics`;
  if (existsSync(icsPath)) {
    const m = /^X-BUILD:(.+)$/m.exec(readFileSync(icsPath, 'utf8'));
    ics = m ? parseStamp(m[1]) : null;
  }

  // JSON.
  let json = null;
  const jsonPath = `${root}/${DIST}/tokens.json`;
  if (existsSync(jsonPath)) {
    try {
      const b = JSON.parse(readFileSync(jsonPath, 'utf8')).build;
      json = b ? parseStamp(`${b.sha} ${b.at}`) : null;
    } catch {
      json = null;
    }
  }

  // Sitemap.
  const sitemaps = [];
  for (const f of readdirSync(root + DIST).filter((f) => /^sitemap-\d+\.xml$/.test(f))) {
    const m = /<!-- build:(.+?) -->/.exec(readFileSync(`${root}/${DIST}/${f}`, 'utf8'));
    sitemaps.push({ file: `dist/client/${f}`, stamp: m ? parseStamp(m[1]) : null });
  }

  // HEAD, or null in clone mode (no .git / no git binary): the artifacts are still held to each other.
  let head = null;
  try {
    head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    head = null;
  }

  return { pages, ics, json, sitemaps, head };
}

function runGate() {
  const base = readBase();
  if (base === null) {
    console.error(`check:build-origin: dist/client missing - this gate reads the shipped artifact, so run \`npm run build\` first`);
    return 1;
  }
  const fail = verdict(base);
  if (fail.length) {
    console.error(`check:build-origin: ${fail.length} problem(s)`);
    for (const f of fail) console.error(`  - ${f}`);
    return 1;
  }
  const stamps = new Set([...base.pages.map((p) => p.stamp), base.ics, base.json, ...base.sitemaps.map((s) => s.stamp)].filter(Boolean).map((s) => `${s.sha} ${s.at}`));
  const headNote = base.head === null ? '; HEAD comparison skipped (clone mode - no git repository)' : `; equals HEAD ${base.head.slice(0, 7)}`;
  console.log(`check:build-origin: ok - ${base.pages.length} page(s), events.ics, tokens.json, ${base.sitemaps.length} sitemap(s): one stamp${stamps.size === 1 ? ` (${[...stamps][0]})` : ''}${headNote}.`);
  return 0;
}

// Each planting mutates the real artifact's data and the gate must NAME it (the house pattern).
const PLANTINGS = [
  ['events.ics carries a stamp four weeks old behind fresh pages (round-14 §0 exactly)', (base) => ({
    ...base,
    ics: { sha: 'dead1234abcd1234abcd1234abcd1234abcd1234', at: new Date(Date.now() - 28 * 86400_000).toISOString().replace(/\.\d{3}Z$/, 'Z') },
  })],
  ['tokens.json carries no build field', (base) => ({ ...base, json: null })],
  ['one built page lost its meta tag', (base) => ({ ...base, pages: base.pages.map((p, i) => (i === 0 ? { ...p, stamp: null } : p)) }),],
  ['the sitemap lost its build comment', (base) => ({ ...base, sitemaps: base.sitemaps.map((s) => ({ ...s, stamp: null })) })],
  ['the build stamped a dirty tree', (base) => {
    const dirty = { sha: `${base.head ?? 'a'.repeat(40)}-dirty`, at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z') };
    return { ...base, pages: base.pages.map((p) => ({ ...p, stamp: dirty })), ics: dirty, json: dirty, sitemaps: base.sitemaps.map((s) => ({ ...s, stamp: dirty })) };
  }],
  ['every artifact agrees but not with HEAD (the artifact predates the commits)', (base) => {
    const stale = { sha: 'b'.repeat(40), at: new Date(Date.now() - 3600_000).toISOString().replace(/\.\d{3}Z$/, 'Z') };
    return { ...base, head: 'c'.repeat(40), pages: base.pages.map((p) => ({ ...p, stamp: stale })), ics: stale, json: stale, sitemaps: base.sitemaps.map((s) => ({ ...s, stamp: stale })) };
  }],
];

function runSelftest() {
  const base = readBase();
  if (base === null) {
    console.error(`check:build-origin:selftest: dist/client missing - the selftest needs the real artifact as its control`);
    return 1;
  }
  if (verdict(base).length) {
    console.error(`check:build-origin:selftest: the real artifact already fails the gate - fix it before trusting the selftest`);
    return 1;
  }
  let caught = 0;
  for (const [label, mutate] of PLANTINGS) {
    const fail = verdict(mutate(base));
    if (fail.length) {
      caught++;
      console.log(`  caught: ${label} -> ${fail[0].split('\n')[0]}`);
    } else {
      console.error(`  NOT caught: ${label}`);
    }
  }
  if (caught !== PLANTINGS.length) {
    console.error(`check:build-origin:selftest: ${caught}/${PLANTINGS.length} plantings caught - the gate is blind to ${PLANTINGS.length - caught} defect classes.`);
    return 1;
  }
  console.log(`check:build-origin:selftest: ok - ${caught} plantings caught, control clean (the shipped artifact: every family stamped, one stamp, equal to HEAD).`);
  return 0;
}

if (process.argv.includes('--selftest')) process.exit(runSelftest());
if (process.argv.includes('--show')) {
  const base = readBase();
  if (base === null) {
    console.error('check:build-origin: dist/client missing - run `npm run build` first');
    process.exit(1);
  }
  console.log(JSON.stringify(base, null, 2));
  process.exit(0);
}
process.exit(runGate());