#!/usr/bin/env node
// dist-unpainted-bytes.mjs — which bytes the artifact ships that nothing paints.
//
//   node design/dist-unpainted-bytes.mjs            # the orphan table
//   node design/dist-unpainted-bytes.mjs --json     # the machine record only
//
// WHY THIS PROBE EXISTS. `dist/client` is what a visitor downloads, and every gate in `verify` reads it as
// "what will ship" — none of them asks whether a byte that ships is ever **painted**. It found the class
// twice: the seven `src/assets/photos/event-*.png` (D359's sweep, R7 of the round-4 rulings letter) and,
// still standing, the two horizon leaves `HorizonBand.astro` keeps on the shelf because deleting artwork
// no surface paints is "a different change with its own sweep" (D343): **540,262 bytes** — @measured 2026-11-16
// **51.6% of the 1,047,320-byte artifact and 70.9% of its 11 carried assets**, @measured 2026-12-07 **29.0% of a
// 1,861,100-byte artifact and 33.2% of its 13 carried assets**. The orphan bytes did not move; the artifact grew
// around them, which is why every share this probe prints carries its own denominator. And PNG does not gzip
// (234,773 raw → 234,790 gzipped), so the visitor pays essentially all of it on every visit. Astro copies every file under
// `src/assets/` into `dist` with a content hash, so an asset a component stopped referencing still ships.
// A byte that ships and never paints is the cheapest defect in the artifact: the visitor pays it on every
// visit and no reader can be shown it.
//
// WHAT IT IS NOT: not a gate. It prints numbers and exits 0, so it sits outside `scripts/gate-run.mjs`
// (the same reason `check:area`, `check:rhythm` and `check:color` do: numbers for a decision, no verdict).
// The verdict is the operator's, because un-painting an asset is a deletion in `src/assets/` with its own
// sweep, and `scripts/plate-asset.mjs` may still be the tool that produced the file.
//
// HOW IT MATCHES, and why the match is the whole point: Astro hashes an asset's name to
// `<name>.<6chars>.<ext>`, and a page may reference either that hashed name or the source name. So a
// reference is either the exact emitted basename, or the basename with its hash segment removed. A scan
// that checks only the hashed form reports every painted asset as an orphan, and a share quoted
// against the asset folder rather than the artifact moves the number by half — which is how the same 540,262
// bytes were once called 52.4% (of 1,031,421).
// THE SECOND HALF (MS28, 2026-12-07): the same question asked of TEXT. An asset a component stopped
// referencing ships; so does every `<!-- ... -->` an .astro template carries, because Astro emits template
// comments into the page. A comment is a byte a visitor downloads and no reader can be shown, which is
// exactly the shape this probe was written for. `design/dist-pages.mjs` supplies the page list so the
// Worker-rendered routes (`/`, `/dates`, ADR-0012) are counted too — walking `dist/client` would read four
// pages and call it six.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { builtPageFiles } from './dist-pages.mjs';
import { servedRoutes } from './emitted-routes.mjs';

const DIST = (process.argv.find((a, i) => i > 0 && a === '--dist') ? process.argv[process.argv.indexOf('--dist') + 1] : 'dist/client');
const json = process.argv.includes('--json');

const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = `${d}/${e.name}`;
  return e.isDirectory() ? walk(p) : [p];
});

const files = walk(DIST);
const READABLE = /\.(html|css|js|mjs|json|xml|ics|txt|svg|webmanifest)$/i;
const CARRIED = /\.(png|jpe?g|webp|avif|gif|svg|woff2?|ttf|ico)$/i;

// The haystack must contain every page a visitor is served, not every file `dist/client` holds.
// `/` and `/dates` are `prerender = false` (ADR-0012, MS50), so their HTML is not in dist/client at all:
// their asset references live only in `dist/server/entry.mjs`. A haystack built from dist/client alone
// calls the join plate and the venue plate orphans while the home page paints both — @measured 2026-12-07
// the file walk reported 4 orphaned assets (614,498 bytes) where the served pages paint all four. That is
// the S191/D586 class in a second gate: the denominator was the build's file list, not the artifact the
// Worker serves. `builtPageFiles` is the same page list `check:ext-links` and the ceiling probe use, so the
// instruments read one set of pages (D264).
// **The denominator guard (MS28, S198, and the S191/D586 class).** A probe that quietly drops a served route
// from its haystack prints a confident wrong number: after `npm run build` alone the snapshot for `/` and
// `/dates` does not exist yet, so the page list is four files and the probe calls **6** assets orphans —
// **1,475,804 bytes, 79.3% of the artifact** — including the hero plate the home page paints @measured
// 2026-12-07. It refuses instead: a page list shorter than the served-route list is not an artifact it can see.
const pagesForScan = builtPageFiles(DIST);
const missingSnapshot = servedRoutes(DIST).filter((r) => !pagesForScan.some((p) => p.route === r));
if (missingSnapshot.length) {
  console.error(`dist-unpainted-bytes: refusing. ${missingSnapshot.length} served route(s) (${missingSnapshot.join(', ')}) have no page to read, so their asset references are invisible. / and /dates are prerender = false (ADR-0012, MS50) and their HTML lives only in the render snapshot; run \`npm run render:snapshot\` before this probe. @measured 2026-12-07: with no snapshot the file walk called 6 assets orphans (1,475,804 bytes, 79.3% of the artifact), including the hero plate the home page paints.`);
  process.exit(1);
}
const servedRaw = pagesForScan.map((p) => readFileSync(p.file, 'utf8')).join('');
const haystack = files.filter((f) => READABLE.test(f)).reduce((a, f) => a + readFileSync(f, 'utf8'), '') + servedRaw;
const totalBytes = files.reduce((a, f) => a + statSync(f).size, 0);
const carried = files.filter((f) => CARRIED.test(f));

const rows = carried.map((f) => {
  const base = f.split('/').pop();
  // Astro's asset hash is a 6-char segment before the extension; a font hash sits in the same place.
  // Astro's asset hash is one segment before the extension (and it can carry an underscore, and be longer
  // than 8 chars: `hero.DSx7PBhB_AReXT.webp`), so the segment class is wide and the extension is kept.
  const unhashed = base.replace(/\.[A-Za-z0-9_-]{6,16}\.(png|jpe?g|webp|avif|gif|svg|woff2|woff|ttf|ico)$/i, '.$1');
  return { file: f, bytes: statSync(f).size, gzip: gzipSync(readFileSync(f)).length, painted: haystack.includes(base) || haystack.includes(unhashed) };
});

const orphans = rows.filter((r) => !r.painted);
const orphanBytes = orphans.reduce((a, r) => a + r.bytes, 0);
const carriedBytes = carried.reduce((a, f) => a + statSync(f).size, 0);

// ---- bytes that ship and never paint, counted in the HTML itself ----
const COMMENT = /<!--[\s\S]*?-->/g;
const pages = pagesForScan.map((p) => {
  const raw = readFileSync(p.file, 'utf8');
  const comments = raw.match(COMMENT) || [];
  const stripped = raw.replace(COMMENT, '');
  return {
    route: p.route,
    file: p.file,
    count: comments.length,
    raw: comments.reduce((a, c) => a + c.length, 0),
    gzip: gzipSync(raw).length - gzipSync(stripped).length,
    pageGzip: gzipSync(raw).length,
    longest: (comments.sort((a, b) => b.length - a.length)[0] || '').slice(0, 60),
  };
});
const commentRaw = pages.reduce((a, p) => a + p.raw, 0);
const commentGzip = pages.reduce((a, p) => a + p.gzip, 0);
const htmlGzip = pages.reduce((a, p) => a + p.pageGzip, 0);

if (json) {
  console.log(JSON.stringify({ dist: DIST, artifactBytes: totalBytes, carriedBytes, orphans,
    comments: { raw: commentRaw, gzip: commentGzip, htmlGzip, pages } }, null, 1));
} else {
  console.log(`dist/client artifact: ${files.length} files, ${totalBytes} bytes (${(totalBytes / 1024).toFixed(0)} KB), ${carried.length} carried assets (${carriedBytes} bytes)`);
  console.log(`pages searched (${pages.length} served routes): ${pages.map((p) => `${p.route} <- ${p.file}`).join(', ')}`);
  console.log(`carried, painted:   ${rows.filter((r) => r.painted).map((r) => `${r.file.split('/').pop()} ${r.bytes}b`).join(', ') || 'none'}`);
  console.log(`carried, NEVER painted (${orphans.length}, ${orphanBytes} bytes = ${(orphanBytes / totalBytes * 100).toFixed(1)}% of the artifact, ${(orphanBytes / carriedBytes * 100).toFixed(1)}% of its assets):`);
  for (const r of orphans) console.log(`  ${r.file}  ${r.bytes} bytes raw / ${r.gzip} gzip`);
  console.log(`HTML comments (Astro emits every template comment into the page): ${pages.length} served page(s), ${commentRaw} raw / ${commentGzip} gzip bytes = ${(commentGzip / htmlGzip * 100).toFixed(1)}% of the HTML a visitor downloads`);
  for (const p of pages) console.log(`  ${p.route}: ${p.count} comment(s), ${p.raw} raw / ${p.gzip} gzip, page ${p.pageGzip} gzip (${(p.gzip / p.pageGzip * 100).toFixed(1)}%) — longest: ${p.longest}`);
  const worst = pages.reduce((m, p) => (p.gzip / p.pageGzip > m.gzip / m.pageGzip ? p : m), pages[0]);
  console.log(`the page paying most for it: ${worst.route} at ${(worst.gzip / worst.pageGzip * 100).toFixed(1)}% of its own gzip`);
}
// A probe that finds nothing has to say it found nothing, not print an empty table (D347's rule: a printed
// "no finding" under exit 0 is a probe that stopped measuring). Here the empty table IS the finding of
// nothing, so the header says so and the numbers above it carry the run.
