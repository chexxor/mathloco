#!/usr/bin/env node
// build-origin.mjs — one stamp per build, and every artifact carries it (round-14 §1, 2026-12-11).
//
//   npm run build                    # runs this twice via the chain: --write (prebuild), then --stamp-sitemap
//   node scripts/build-origin.mjs --write            # compute the stamp, write src/generated/build-origin.json
//   node scripts/build-origin.mjs --stamp-sitemap    # inject <!-- build:{sha} {at} --> into dist/client/sitemap-*.xml
//
// WHY. Round-14 §0 measured three vintages on one origin: pages with Dec-19 logic, a tokens.json dated
// today, and an events.ics whose every DTSTAMP was 2026-11-13 — a build made from a tree that did not
// contain fixes that had already landed. No gate in the suite could see that two artifacts served from
// one origin were four weeks apart, because no artifact said where it came from. This script is the one
// place the stamp is COMPUTED (git HEAD + the instant + a dirty flag); the emitters (Layout.astro's meta,
// events.ics's X-BUILD via src/lib/build-origin.mjs, tokens.json's build field, the sitemap comment) all
// READ the same generated file, so one build cannot stamp itself two ways. scripts/check-build-origin.mjs
// is the gate that collects the stamps and fails the mixed set.
//
// The dirty flag is part of the sha: a build from an uncommitted tree stamps `{sha}-dirty`, which is not
// equal to `git rev-parse HEAD`, so the gate fails it by name instead of shipping bytes that claim to be a
// commit they are not. A fresh clone or a CI hook build is clean and stamps the bare sha.
//
// src/generated/ is gitignored: the stamp is build output, and committing it would freeze one build's
// origin beside the source it describes (the tokens.json lesson in scripts/tokens-dump.mjs, inverted).

import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const OUT_DIR = join(root, 'src', 'generated');
const OUT = join(OUT_DIR, 'build-origin.json');
const DIST = join(root, 'dist', 'client');

const git = (args) => {
  try {
    return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};

/** The one computation: { sha, at, dirty }. `at` carries no milliseconds so every emitter reads the same
 *  string; `sha` is `-dirty`-suffixed when the tree was not committed at build time. */
export const computeOrigin = () => {
  const head = git(['rev-parse', 'HEAD']);
  const status = git(['status', '--porcelain']);
  const dirty = status === null ? true : status.length > 0;
  return {
    sha: head === null ? 'unknown' : dirty ? `${head}-dirty` : head,
    at: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    dirty,
  };
};

function writeStamp() {
  const origin = computeOrigin();
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT, JSON.stringify(origin, null, 1) + '\n');
  console.log(`build-origin: ${origin.sha} ${origin.at}${origin.dirty ? ' (dirty tree)' : ''} -> src/generated/build-origin.json`);
}

function stampSitemap() {
  if (!existsSync(OUT)) {
    console.error('build-origin: src/generated/build-origin.json missing - run `node scripts/build-origin.mjs --write` first (npm run build does it as prebuild)');
    process.exit(1);
  }
  const { sha, at } = JSON.parse(readFileSync(OUT, 'utf8'));
  if (!existsSync(DIST)) {
    console.error('build-origin: dist/client missing - run `astro build` first');
    process.exit(1);
  }
  const sitemaps = readdirSync(DIST).filter((f) => /^sitemap-\d+\.xml$/.test(f));
  if (!sitemaps.length) {
    console.error('build-origin: no sitemap-*.xml in dist/client - the build emitted no sitemap, so there is nothing to stamp');
    process.exit(1);
  }
  const comment = `<!-- build:${sha} ${at} -->`;
  for (const f of sitemaps) {
    const path = join(DIST, f);
    const text = readFileSync(path, 'utf8');
    // Idempotent: a stamp already there is replaced, not doubled, so a re-run over an existing build is safe.
    const stripped = text.replace(/<!-- build:[^>]*-->\s*/g, '');
    const m = /^<\?xml[^?]*\?>\s*/.exec(stripped);
    const out = m
      ? stripped.slice(0, m[0].length) + comment + '\n' + stripped.slice(m[0].length)
      : comment + '\n' + stripped;
    writeFileSync(path, out);
    console.log(`build-origin: ${comment} -> dist/client/${f}`);
  }
}

if (process.argv.includes('--stamp-sitemap')) stampSitemap();
else writeStamp();