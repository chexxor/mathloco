#!/usr/bin/env node
// publish-stable-stylesheet — the derived stable copy of the built stylesheet (round 10 §4 finding, S222/D622).
//
//   npm run build            # runs this after astro build
//
// WHY. The round-10 critique tried to read the design tokens from the origin at `/_astro/global.css` and
// got a 404: Astro emits the stylesheet under a content-hashed name (`/_astro/Footer.DoDWGAGO.css`), the
// name belongs to exactly one build, and nothing in the tree documented where the tokens could be FETCHED
// ("Still outstanding from round 9, unverified because the stylesheet 404s … Republish the stylesheet at a
// stable path so a reviewer can read the tokens"). This script publishes that copy: every build writes
// `dist/client/styles/tokens.css` — the built stylesheet's bytes, derived, never hand-edited.
//
// WHY NOT `/_astro/global.css`. The artifact's `dist/client/_headers` declares `/_astro/*` as
// `Cache-Control: public, max-age=31536000, immutable` — a stable path under that rule would be cached
// immutable for a year and every token change would be invisible to anyone who fetched it once (the exact
// D245 class: an artifact nobody can see). `styles/` sits outside the rule, so the copy answers with the
// platform's default revalidation, and the hash-named original stays the cache-invariant home.
//
// THE RULE: exactly one `*.css` under `dist/client/_astro`. Two bundles (or none) means the build changed
// shape and this copy's premise did — the script fails with the fix named rather than guessing which file
// a reviewer should read. The copy is regenerated on every build, so it cannot drift from the artifact it
// ships beside; there is nothing to gate, and a gate would only prove the copy step ran.
import { existsSync, readFileSync, readdirSync, mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const ASTRO_DIR = join(root, 'dist', 'client', '_astro');
const OUT_DIR = join(root, 'dist', 'client', 'styles');
const OUT = join(OUT_DIR, 'tokens.css');

function main() {
  if (!existsSync(ASTRO_DIR)) {
    console.error(`publish-stable-stylesheet: no ${ASTRO_DIR} — run astro build first (npm run build does both in order)`);
    return 1;
  }
  const bundles = readdirSync(ASTRO_DIR).filter((f) => f.endsWith('.css'));
  if (bundles.length === 0) {
    console.error('publish-stable-stylesheet: dist/client/_astro holds no .css — the build stopped emitting a stylesheet; the stable copy has no source. Fix the build, do not point this script at another file.');
    return 1;
  }
  if (bundles.length > 1) {
    console.error(`publish-stable-stylesheet: dist/client/_astro holds ${bundles.length} .css bundles (${bundles.join(', ')}) — the one-bundle premise failed. Name the bundle this copy should derive from in the script, in the commit that changes the build's shape.`);
    return 1;
  }
  const src = join(ASTRO_DIR, bundles[0]);
  const bytes = readFileSync(src);
  if (bytes.length === 0) {
    console.error(`publish-stable-stylesheet: ${bundles[0]} is empty — an empty stylesheet is a build defect, not a copy source`);
    return 1;
  }
  const banner = `/* DERIVED COPY — regenerated on every build by scripts/publish-stable-stylesheet.mjs. Do not edit: the\n` +
    `   home of the tokens is src/styles/global.css (@theme), and the cache-invariant original is\n` +
    `   /_astro/${bundles[0]} (immutable per the artifact's dist/client/_headers). This copy exists so a reviewer can fetch the\n` +
    `   stylesheet at a stable path — /styles/tokens.css — and read the tokens (round 10 §4 finding). */\n`;
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(OUT, Buffer.concat([Buffer.from(banner), bytes]));
  const size = statSync(OUT).size;
  console.log(`publish-stable-stylesheet: dist/client/styles/tokens.css — ${size} bytes derived from /_astro/${bundles[0]}`);
  return 0;
}

process.exit(main());
