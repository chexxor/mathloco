#!/usr/bin/env node
// fingerprint-guides — paint the fingerprint's measured edges onto the render PNGs (round 16 toolkit §4).
//
//   node design/fingerprint-guides.mjs --x 132,695,1296 --width 1440 --routes root,dates,specimen
//
// WHY a tool and not a hand-drawn line. The critic's closing toolkit: "Fifteen rounds of prose produced
// fifteen rounds of misalignment; a line drawn on the render ends the argument in one glance." The lines are
// only as honest as the numbers they carry, so the tool does NOT invent them: `--x` is the edge list
// `npm run check:fingerprint` printed for that width (its starts and ends, de-duplicated). Re-run the gate,
// read the sets, pass them here — a guide painted from a remembered coordinate is the prose round again.
//
// Output: `<out>/<route>-<width>-grid.png`, the shot plus one labelled vertical line per x. The shots are
// render:shots' frames (`.design/render/snapshot-<route>-<width>.png`, 1:1 CSS px at deviceScaleFactor 1, so
// an x in the gate's pixels is an x in the PNG's pixels). This is a probe, not a gate (D269): it prints and
// exits 0; the verdict belongs to check:fingerprint.
import { mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const flag = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};

const IN = resolve(flag('in', '.design/render'));
const OUT = resolve(flag('out', '.design/render'));
const WIDTH = flag('width', '1440');
const ROUTES = flag('routes', 'root,dates,specimen').split(',').map((s) => s.trim()).filter(Boolean);
const XS = flag('x', '').split(',').map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
const COLOR = flag('color', '#e11d48'); // accent-strong family, visible on the cream ground
const OPACITY = Number(flag('opacity', '0.85'));

if (!XS.length) {
  console.error('fingerprint-guides: pass --x with the edge list check:fingerprint printed (starts and ends).');
  process.exit(1);
}

mkdirSync(OUT, { recursive: true });
let painted = 0;
for (const route of ROUTES) {
  const shot = resolve(IN, `snapshot-${route}-${WIDTH}.png`);
  if (!existsSync(shot)) {
    console.log(`  skip ${route}: no ${shot}`);
    continue;
  }
  const { width, height } = await sharp(shot).metadata();
  // One labelled line per x. The label sits at the top; the line runs the full frame.
  const lines = XS.map((x, i) => {
    if (x < 0 || x > width) return '';
    return `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${COLOR}" stroke-width="2" opacity="${OPACITY}"/>`
      + `<rect x="${x + 3}" y="${4 + i * 18}" width="74" height="16" fill="${COLOR}" opacity="${OPACITY}"/>`
      + `<text x="${x + 7}" y="${16 + i * 18}" font-family="monospace" font-size="12" fill="#fff">x=${x}</text>`;
  }).join('');
  const svg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${lines}</svg>`,
  );
  const out = resolve(OUT, `${route}-${WIDTH}-grid.png`);
  await sharp(shot).composite([{ input: svg, left: 0, top: 0 }]).png().toFile(out);
  console.log(`  ${route} @${WIDTH}: ${XS.length} guides -> ${out}`);
  painted += 1;
}
console.log(`fingerprint-guides: ${painted} grid PNG(s), guides at x=[${XS.join(', ')}]`);
