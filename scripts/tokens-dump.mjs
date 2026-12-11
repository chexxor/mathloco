#!/usr/bin/env node
// tokens-dump — the design tokens as machine-readable JSON (round 11 §9's ask, 2026-12-10).
//
//   npm run tokens:dump                 # the JSON on stdout — the critique's own redirect form works:
//                                       #   npm run tokens:dump > dist/tokens.json
//   node scripts/tokens-dump.mjs --write   # writes dist/client/tokens.json, served at /tokens.json
//
// WHY. Round 10 §4 (S222/D622) published the stylesheet at a stable path (`/styles/tokens.css`) because the
// round-10 critic's `/_astro/global.css` request 404s: Astro hashes the sheet's name and the hash belongs to
// exactly one build. Round 11 §9 asked for the tokens in a form a reviewer can read without parsing CSS. This
// is that twin.
//
// The source is the SAME `@theme` block `check:token-usage` judges, read through that gate's exported
// `themeTokens` — never a second parser (D264's one-home rule) — so the published set cannot drift from the
// set the gate enforces, and comments are stripped the same way, so a RETIRED block never reads as a
// definition here either.
//
// WHERE. The critique asked for `dist/tokens.json`; the SERVED home is `dist/client/tokens.json` — the
// artifact's root, beside `styles/tokens.css`, outside the `dist/client/_headers` `/_astro/*` immutable
// rule for the same reason that copy sits outside it (a stable path cached immutable for a year hides every
// token change — the D245 class). `dist/` is build output and gitignored, so what is committed is this
// script; the file regenerates on every build (`npm run build` runs it with `--write`, after
// publish-stable-stylesheet) and cannot drift from the tree it ships beside. An empty registry is a refusal,
// not an empty file: a tokens.json with no tokens in it is the defect class this script exists to not ship.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, join } from 'node:path';
import { themeTokens } from './check-token-usage.mjs';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const SRC = join(root, 'src', 'styles', 'global.css');
const OUT = join(root, 'dist', 'client', 'tokens.json');

const css = readFileSync(SRC, 'utf8');
const tokens = themeTokens(css);
if (!tokens.length) {
  console.error('tokens-dump: no @theme declarations found in src/styles/global.css — refusing to publish an empty registry');
  process.exit(1);
}
// Round-14 §1 (2026-12-11): the registry says which build made it, read from the same generated file the
// pages' <meta name="build"> and the feed's X-BUILD read — one computation (scripts/build-origin.mjs),
// four emitters. `unbuilt` is the honest fallback for a standalone `npm run tokens:dump` before any build;
// check:build-origin fails that stamp by name rather than the dump crashing.
let build = { sha: 'unbuilt', at: '', dirty: true };
try {
  build = JSON.parse(readFileSync(join(root, 'src', 'generated', 'build-origin.json'), 'utf8'));
} catch {
  // The file is gitignored build output; its absence is a pre-build state, not a defect worth a stack trace.
}
const record = {
  generatedBy: 'scripts/tokens-dump.mjs',
  source: 'src/styles/global.css, the @theme block — the registry check:token-usage judges',
  build: { sha: build.sha, at: build.at, dirty: Boolean(build.dirty) },
  generatedAt: new Date().toISOString(),
  count: tokens.length,
  tokens: Object.fromEntries(tokens.map(({ name, value }) => [`--${name}`, value])),
};
const json = JSON.stringify(record, null, 1) + '\n';
if (process.argv.includes('--write')) {
  mkdirSync(join(root, 'dist', 'client'), { recursive: true });
  writeFileSync(OUT, json);
  console.log(`tokens-dump: ${tokens.length} tokens -> dist/client/tokens.json (served at /tokens.json)`);
} else {
  process.stdout.write(json);
}