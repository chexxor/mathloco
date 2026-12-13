#!/usr/bin/env node
// design/reference-shot.mjs — regenerate the four reference images the round-18 instrument compares against.
//
//   node design/reference-shot.mjs            # all four routes at 1920 -> design/reference/
//
// PROVENANCE — these files belong to the operator. design/reference/<slug>-1920.png are pictures a person
// looked at and committed; scripts/check-reference-images.mjs never writes them, and the gate's own header
// says the same: a reference is replaced only by an operator commit. This script exists so that
// re-baselining is ONE command and not a hunt for the firefox flags that made the originals — it runs
// design/composition-shot.mjs (the one home of the two-pass shot mechanism, D282: a screenshot with no
// generator is a claim about one load on one machine) per route at width 1920 and copies the
// whole-document frame into design/reference/. The slug convention is composition-shot's own:
// / -> root, /dates -> dates, /join -> join, /chat -> chat.
//
// A delegate runs this and commits the pixels ONLY on the operator's explicit word, and the commit message
// says what changed in the composition and why the old picture is retired. Running the script is not the
// ratification; the commit is.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { resolve, join } from 'node:path';
import sharp from 'sharp';

const ROUTES = ['/', '/dates', '/join', '/chat'];
const WIDTH = 1920;
const DIST = 'dist/client';
const OUT = resolve('design/reference');
const SCRATCH = resolve('.design/render');
const slugOf = (r) => (r === '/' ? 'root' : r.replace(/^\//, ''));

if (!existsSync(resolve(DIST, '_astro'))) {
  console.error(`no ${DIST}/_astro — run npm run build first`);
  process.exit(2);
}
try {
  const v = execFileSync('node', ['design/dist-fresh.mjs'], { encoding: 'utf8' });
  if (!/fresh/.test(v)) { console.error(`refusing a stale artifact:\n${v}`); process.exit(1); }
} catch (err) {
  console.error(`dist-fresh refused the artifact: ${(err.stdout || '') + (err.stderr || '')}`);
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
for (const route of ROUTES) {
  const slug = slugOf(route);
  console.log(`shooting ${route} @${WIDTH} through design/composition-shot.mjs ...`);
  execFileSync('node', ['design/composition-shot.mjs', '--route', route, '--widths', String(WIDTH), '--out', SCRATCH], { stdio: 'inherit' });
  const shot = join(SCRATCH, `composition-${slug}-${WIDTH}.png`);
  if (!existsSync(shot)) { console.error(`${route}: composition-shot wrote no ${shot}`); process.exit(1); }
  const info = await sharp(shot).metadata();
  if (info.width !== WIDTH) {
    console.error(`${route}: the frame is ${info.width}px wide, not ${WIDTH} — the shot mechanism moved; re-derive before committing`);
    process.exit(1);
  }
  const dest = join(OUT, `${slug}-${WIDTH}.png`);
  copyFileSync(shot, dest);
  console.log(`  -> design/reference/${slug}-${WIDTH}.png  ${info.width}x${info.height}  ${statSync(dest).size} b`);
}
console.log('\nregenerated. Look at the pictures before the commit — the commit is the operator\'s act, not this script\'s.');
