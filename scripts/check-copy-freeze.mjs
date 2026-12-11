#!/usr/bin/env node
// check:copy-freeze — the strings a round RATIFIED are frozen: a content edit that drops one goes red.
//
//   node scripts/check-copy-freeze.mjs            the gate (in `verify`; needs dist/ and, for SSR routes, a fresh render snapshot)
//   node scripts/check-copy-freeze.mjs --selftest plant each drop, require each to be named
//   node scripts/check-copy-freeze.mjs --show     the rows and the text each route carries
//
// Why (round-14 §2, brief docs/brief-round-14-2026-12-11.md): "Content edits are currently non-idempotent:
// each round rewrites from a different draft and silently drops the previous round's accepted wording." The
// freeze is `tests/ratified.json` — a list of exact strings a round accepted, each with the route it must
// appear on and the ruling that accepted it. The gate fails a ratified string that is absent from the
// render, naming the route, the string and the ruling, so a rewrite that drops accepted copy is red on the
// branch that dropped it instead of surfacing three rounds later as a critic's "came back" finding.
//
// The seeds and their truth (round-14 §0 measured the critic's tree stale): two of the brief's four seed
// strings do not exist in this repo's lineage — 'meets us in the chat' was superseded by the round-11 H1
// rename, and 'then the whole leaf' never shipped at all. Each row of tests/ratified.json therefore carries
// the ruling that ACTUALLY ratified the wording the tree carries, and the note says which seed it answers.
//
// One honest limit, stated rather than hidden: a ratified string that is GENERATED from data (the /dates
// headline counts the rows) goes red when the data legitimately changes. That is the gate doing its job —
// the finding names the update ("if the calendar changed the headline, move the row in tests/ratified.json
// in the same commit") — but a reader should know the class before they meet it.

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { pageFile } from '../design/emitted-routes.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const RATIFIED = resolve(root, 'tests', 'ratified.json');

/** The visible text of a built page: comments, <head>, <script> and <style> stripped, tags removed,
 *  whitespace collapsed. A needle is matched against what a reader reads, not against bytes in an
 *  attribute (the same discipline design/copy-reading.mjs applies, kept here local to the freeze). */
const visibleText = (html) =>
  String(html)
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<head[\s\S]*?<\/head>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const readRatified = () => {
  if (!existsSync(RATIFIED)) return null;
  try {
    const rows = JSON.parse(readFileSync(RATIFIED, 'utf8'));
    return Array.isArray(rows) ? rows : null;
  } catch {
    return null;
  }
};

/** One entry per route: the visible text, or null when the route could not be read (no emitted file and
 *  no fresh render snapshot — the ADR-0012 hole). */
function readBase(routes) {
  const out = {};
  for (const route of routes) {
    let text = null;
    try {
      const file = pageFile(route);
      if (file && existsSync(file)) text = visibleText(readFileSync(file, 'utf8'));
    } catch {
      text = null;
    }
    out[route] = text;
  }
  return out;
}

// A pure verdict over the rows plus the texts, so the selftest plants in memory (the house pattern).
function verdict(rows, texts) {
  const fail = [];
  for (const row of rows) {
    const text = texts[row.route];
    if (text === null || text === undefined) {
      fail.push(`${row.route} could not be read (no emitted file and no fresh render snapshot) so the ratified string "${row.needle}" is unverified - run \`npm run build && npm run render:snapshot\`, or move the row to a route the build emits`);
      continue;
    }
    if (!text.includes(row.needle)) {
      fail.push(`${row.route} no longer carries "${row.needle}" — ratified by ${row.ruling}. A content edit dropped accepted copy, which is the non-idempotence this gate exists to stop: restore the string, or move the row in tests/ratified.json in the same commit that supersedes it (if the string is GENERATED and the data changed — e.g. the /dates headline counts the rows — the row moves with the data, and the commit says so)`);
    }
  }
  return fail;
}

function runGate() {
  const rows = readRatified();
  if (!rows || !rows.length) {
    console.error(`check:copy-freeze: tests/ratified.json missing or empty - the freeze is the gate; without rows it guards nothing (round-14 §2)`);
    return 1;
  }
  const routes = [...new Set(rows.map((r) => r.route))];
  const texts = readBase(routes);
  const fail = verdict(rows, texts);
  if (fail.length) {
    console.error(`check:copy-freeze: ${fail.length} problem(s)`);
    for (const f of fail) console.error(`  - ${f}`);
    return 1;
  }
  console.log(`check:copy-freeze: ok - ${rows.length} ratified string(s) across ${routes.length} route(s) (${routes.join(', ')}), all carried by the render.`);
  return 0;
}

// Each planting drops one ratified string from the texts it names; the gate must NAME it.
function runSelftest() {
  const rows = readRatified();
  if (!rows || !rows.length) {
    console.error('check:copy-freeze:selftest: tests/ratified.json missing or empty');
    return 1;
  }
  const routes = [...new Set(rows.map((r) => r.route))];
  const base = readBase(routes);
  if (verdict(rows, base).length) {
    console.error('check:copy-freeze:selftest: the real render already fails the gate - fix it before trusting the selftest');
    return 1;
  }
  let caught = 0;
  const cases = [];
  for (const row of rows) {
    cases.push([`${row.route} drops "${row.needle}"`, { ...base, [row.route]: base[row.route].replace(row.needle, '@@dropped@@') }]);
  }
  for (const route of routes) {
    cases.push([`${route} becomes unreadable (snapshot lost)`, { ...base, [route]: null }]);
  }
  for (const [label, texts] of cases) {
    const fail = verdict(rows, texts);
    if (fail.length) {
      caught++;
      console.log(`  caught: ${label} -> ${fail[0].slice(0, 110)}`);
    } else {
      console.error(`  NOT caught: ${label}`);
    }
  }
  if (caught !== cases.length) {
    console.error(`check:copy-freeze:selftest: ${caught}/${cases.length} plantings caught`);
    return 1;
  }
  console.log(`check:copy-freeze:selftest: ok - ${caught} plantings caught (${rows.length} drops + ${routes.length} unreadable routes), control clean (the shipped render carries every ratified string).`);
  return 0;
}

if (process.argv.includes('--selftest')) process.exit(runSelftest());
if (process.argv.includes('--show')) {
  const rows = readRatified() ?? [];
  const texts = readBase([...new Set(rows.map((r) => r.route))]);
  console.log(JSON.stringify({ rows, routeTextLens: Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, v === null ? null : v.length])) }, null, 2));
  process.exit(0);
}
process.exit(runGate());