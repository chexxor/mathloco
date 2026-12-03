// logo-pixels.mjs — what did the hero's drawn logo ACTUALLY paint, in bytes?
//
//   node logo-pixels.mjs <shot.png> <render-json> [markIndex] [--crop out.png] [--zoom 3]
//   e.g.
//     node design/grill/dist-measure.mjs dist/client / design/grill/render-measure.js 320 1400 .design/tmp-logo-320.png
//     node logo-pixels.mjs .design/tmp-logo-320.png .design/render/_-320.json --crop .design/tmp-logo-320-crop.png
//
// --crop writes the measured box out (up-scaled with nearest-neighbour, default 3x) so the thing being
// clustered can be LOOKED at next to the numbers — the line-weight question is exactly the kind a number
// alone settles badly. It is scratch output: name it .design/tmp-*.
//
// Why: the logo is line art, and line art is where D119 bites hardest — a stroke thinner than about 1.5px
// never contains a fully-covered pixel, so "the token pair is 3.01" and "what the screen shows" are
// different quantities. `check:render` asserts the pair (author syntax -> the browser's own bytes), which
// is the right bar for the PALETTE. This probe answers the other question, the one about coverage: how
// much ink actually lands, and at what ratio, for each stroke in the box.
//
// Not a gate. It is the measurement a decision about line weight has to be taken from; the gate stays
// `check:render` (pair, 3.0 graphic bar, >=1px device stroke, shape count).
import { readFileSync, existsSync } from 'node:fs';
import sharp from 'sharp';

const argv = process.argv.slice(2);
// this probe's output gets piped into head a lot; a closed pipe is not a crash
process.stdout.on('error', () => process.exit(0));
const flag = (name, def) => { const i = argv.indexOf(`--${name}`); return i === -1 ? def : argv[i + 1] ?? def; };
const positional = argv.filter((a, i) => !a.startsWith('--') && argv[i - 1] !== '--crop' && argv[i - 1] !== '--zoom' && argv[i - 1] !== '--name');
const [shot, jsonFile, sel = 'hero'] = positional;
const idxArg = flag('index', '0');
const cropOut = argv.includes('--crop') ? flag('crop') : null;
const JSONOUT = argv.includes('--json');
const zoom = Math.max(1, Number(flag('zoom', 3)));
if (!shot || !jsonFile) { console.error('usage: node logo-pixels.mjs <shot.png> <render-json> [markIndex] [--crop out.png] [--zoom 3]'); process.exit(2); }
const j = JSON.parse(readFileSync(jsonFile, 'utf8'));
const marks = j.marks || [];
// By name, not by position: the page now carries a hero AND a nav mark, and DOM order puts the nav first
// (MS45). A probe reading index 0 would cluster the pixels of a 20px abbreviation and call it the logo.
const m = marks.find((x) => x.name === sel) ?? marks[Number(idxArg)];
if (!m) { console.error(`${jsonFile} reports no measured logo named "${sel}" (measured: ${marks.map((x) => x.name || '(unnamed)').join(', ') || 'none'} or index ${idxArg})`); process.exit(1); }

const img = await sharp(shot).raw().toBuffer({ resolveWithObject: true });
const { width, height, channels } = img.info;
const px = img.data;
const at = (x, y) => [px[(y * width + x) * channels], px[(y * width + x) * channels + 1], px[(y * width + x) * channels + 2]];
const lum = (c) => { const f = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
const contrast = (a, b) => { const [L1, L2] = [lum(a), lum(b)].sort((x, y) => y - x); return +(((L1 + 0.05) / (L2 + 0.05)).toFixed(2)); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

// The ground, sampled from a strip beside the logo rather than from a token: the page's ground is a
// painted background, and the question is what the pixels under the logo are.
const gy = Math.round(m.y + m.h / 2);
if (gy < 0 || gy >= height) {
  console.error(`the logo's vertical centre (y=${gy}) is outside the ${height}-tall shot. firefox --screenshot
captures the WINDOW, so a shot taken shorter than y+h simply does not contain the logo: re-measure with the
height the gate uses — node design/grill/dist-measure.mjs dist/client / design/grill/render-measure.js 320 1400 shot.png`);
  process.exit(1);
}
const strip = [];
for (let x = Math.max(0, m.x - 12); x < Math.max(0, m.x - 2); x++) if (x >= 0 && x < width) strip.push(at(x, gy));
const ground = strip.length
  ? strip.reduce((best, c) => (strip.filter((o) => dist(o, c) < 12).length > strip.filter((o) => dist(o, best) < 12).length ? c : best), strip[0])
  : null;
if (!ground) {
  console.error(`no strip beside the logo to sample the ground from (logo starts at x=${Math.round(m.x)} of a ${width}-wide shot). Measure a page where the logo is not flush against the edge, or compare against the band colour the report names.`);
  process.exit(1);
}
const x0 = Math.max(0, Math.round(m.x)), x1 = Math.min(width - 1, Math.round(m.x + m.w));
const y0 = Math.max(0, Math.round(m.y)), y1 = Math.min(height - 1, Math.round(m.y + m.h));
const inks = [];
for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const c = at(x, y); if (dist(c, ground) > 24) inks.push(c); }
if (!inks.length) {
  console.error(`no ink inside the box: ${m.w}x${m.h} at ${m.x},${m.y} inside a ${width}x${height} shot. Two usual causes:
  1. the shot does not contain the logo — firefox --screenshot captures the WINDOW, so a shot shorter than
     y+h drops it. Use the height the gate uses: dist-measure.mjs dist/client / render-measure.js 320 1400 shot.png;
  2. the ground strip beside it landed on the logo itself (sampled ${ground.join(',')}) — then everything in
     the box counts as "same as ground". Try another page or another logo index.`);
  process.exit(1);
}
// cluster like scripts/check-social-card.mjs does (40 RGB units) so anti-aliased blends of one stroke
// collapse into one row instead of forty
const clusters = [];
for (const c of inks) {
  const hit = clusters.find((cl) => dist(cl.c, c) < 40);
  if (hit) { hit.n++; hit.sum = hit.sum.map((v, i) => v + c[i]); hit.c = hit.sum.map((v) => v / hit.n); }
  else clusters.push({ c: [...c], sum: [...c], n: 1 });
}
clusters.sort((a, b) => b.n - a.n);
const total = (x1 - x0 + 1) * (y1 - y0 + 1);

const strongest = clusters.reduce((a, b) => (contrast(b.c, ground) > contrast(a.c, ground) ? b : a), clusters[0]);
// How much of the drawn ink clears the bars the gates are written against. A ~1px stroke straddles two
// pixel rows, so its PIXELS never reach the pair the token promises (D119) — which is why the line-weight
// question has to be argued on covered pixels, not on the pair. `at/over the graphic bar` counts the
// pixels a viewer can actually resolve at this box size.
const atBar = (bar) => inks.reduce((n, c) => n + (contrast(c, ground) >= bar ? 1 : 0), 0);
const perStroke = m.shapes.map((s) => {
  const pair = s.strokeContrast ?? s.fillContrast;
  return `${s.tag} ${s.sw}u=${s.swDevice}px${pair === null || pair === undefined ? '' : ` pair ${pair}`}`;
});
if (cropOut) {
  // written before any printing: a pipe closed by `| head` must not cost you the image
  const left = Math.max(0, Math.round(m.x)), top = Math.max(0, Math.round(m.y));
  await sharp(shot)
    .extract({ left, top, width: Math.min(width - left, Math.round(m.w)), height: Math.min(height - top, Math.round(m.h)) })
    .resize({ width: Math.round(m.w * zoom), kernel: 'nearest' })
    .png()
    .toFile(cropOut);
}
console.log(`logo "${m.name}" box ${m.w}x${m.h} at ${m.x},${m.y} (scale ${m.scale}) in a ${width}x${height} shot`);console.log(`ground sampled beside it: ${ground.join(',')} — ink threshold 24 RGB units, ${inks.length}/${total} pixels in the box are ink (${((inks.length / total) * 100).toFixed(1)}%)`);
for (const cl of clusters.slice(0, 8)) {
  const c = cl.c.map(Math.round);
  console.log(`  ${String(cl.n).padStart(5)} px  ${c.join(',').padEnd(13)} contrast ${String(contrast(c, ground)).padStart(6)}  (token pair of its colour: see the per-shape line below)`);
}
console.log(`  per shape (device px; pair only where the report carries it): ${perStroke.join(' | ')}`);
console.log(`  covered pixels: ${atBar(1.5)} at/over 1.5 contrast, ${atBar(3.0)} at/over the 3.0 graphic bar (D101) — ${(100 * atBar(3.0) / inks.length).toFixed(1)}% of the ink in the box, ${(100 * atBar(3.0) / total).toFixed(2)}% of the box`);
console.log(`  strongest painted cluster: ${strongest.c.map(Math.round).join(',')} at ${contrast(strongest.c, ground)} — the coverage ceiling for this box at this width.`);
if (cropOut) console.log(`  crop written: ${cropOut} (${Math.round(m.w * zoom)}px wide, ${zoom}x nearest — name it .design/tmp-* so it stays scratch)`);
// --json: one machine-readable record per logo, so a runner (design/round8.mjs) can put coverage numbers
// into a report instead of parsing this human report back out of a text stream.
if (JSONOUT) console.log(JSON.stringify({
  name: m.name, set: m.set || '', box: { x: m.x, y: m.y, w: m.w, h: m.h, scale: m.scale },
  ground, inkPixels: inks.length, boxPixels: total, inkPct: +(100 * inks.length / total).toFixed(2),
  at15: atBar(1.5), at30: atBar(3.0),
  strongest: { c: strongest.c.map(Math.round), contrast: contrast(strongest.c, ground) },
  clusters: clusters.slice(0, 8).map((cl) => ({ n: cl.n, c: cl.c.map(Math.round), contrast: contrast(cl.c.map(Math.round), ground) })),
  shapes: m.shapes.map((s) => ({ role: s.role || '', tag: s.tag, sw: s.sw, swDevice: s.swDevice, nonScaling: !!s.nonScaling })),
}));
