#!/usr/bin/env node
/**
 * plate-ratio.mjs — every plate the artifact paints, and the ratio it actually carries.
 *
 *   node design/plate-ratio.mjs                      # the shipped artifact
 *   node design/plate-ratio.mjs --routes /,/dates    # a subset
 *
 * Why this exists (MS76, round 6, defect **F8**, ruling **S188**, decision **D583**). Round 6's note
 * says "hero photo is 1064x256 (4.16:1) beside the date block". That is a claim about bytes the build
 * happens to emit, and nothing in this rig reads those bytes: `check:space` reports a plate's BOX,
 * `check:card-size` its copy zone, `check:alt` its alt text, and no gate anywhere asks whether the picture
 * a visitor sees is the picture the brief asked for. The brief is ruled - round 4 **R5** names the shot the
 * club is waiting for as ">=1600px on the long edge, 3:2, natural light, no filter"
 * (docs/rulings-round-4-2026-11-16.md:118) - and `src/assets/photos/README.md` prints "Shoot at (3:2)" as
 * the column every plate is meant to satisfy. So the question is answerable and nobody was answering it.
 *
 * What it reads: the `<img>` tags on every served route (the render snapshot for the two server-rendered
 * pages, ADR-0012), the delivered `w`/`h` the image endpoint is asked for, the `aspect-ratio` the call site
 * declares inline, and the NATIVE pixels of the file behind the URL. No browser: the painted ratio of a
 * `w-full object-cover` plate is the ratio its own style declares, so the artifact answers this in
 * milliseconds instead of a Firefox load. The box in CSS px is `check:space`'s job, and this probe prints
 * the ratio plus what a 3:2 crop of the same source would be worth in pixels, not the box.
 *
 * A probe, not a gate (D269): it prints numbers and exits 0. The verdict on whether a plate should be
 * re-cut belongs to the operator, because replacing an asset is an asset errand (round 4 R5's trigger).
 * Record: design/plate-ratio/report.json.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve, join, basename, dirname } from 'node:path';
import { servedRoutes, pageFile, ensureSnapshot } from './emitted-routes.mjs';

const args = process.argv.slice(2);
const argOne = (flag, dflt) => { const i = args.indexOf(flag); return i < 0 ? dflt : args[i + 1]; };
const DIST = resolve(argOne('--dist', 'dist/client'));
const OUT = resolve(argOne('--out', 'design/plate-ratio/report.json'));
const BRIEF = { ratio: 3 / 2, source: 'docs/rulings-round-4-2026-11-16.md R5 (line 118): ">=1600px on the long edge, 3:2, natural light, no filter" @retrieved 2026-12-05', tolerance: 0.02 };

/** Native pixel dimensions of a PNG / JPEG / WebP, read from the header. No dependency, no decode. */
const nativeDims = (buf) => {
  if (buf.length > 24 && buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a') {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), kind: 'png' };
  }
  if (buf.slice(0, 4).toString('ascii') === 'RIFF' && buf.slice(8, 12).toString('ascii') === 'WEBP') {
    const type = buf.slice(12, 16).toString('ascii');
    if (type === 'VP8X') return { w: (buf.readUIntLE(24, 3) + 1), h: (buf.readUIntLE(27, 3) + 1), kind: 'webp' };
    if (type === 'VP8 ') {
      // The simple VP8 header starts 20 bytes after "VP8 "; frame header: 5 magic bytes, 1 bit key frame,
      // then 14-bit width and 14-bit height, little-endian within the 4 bytes at offset 36.
      const b = buf.slice(33, 37);
      const w = ((b[1] & 0x3f) << 6) | (b[0] >> 2 & 0x3f);
      const h = ((b[3] & 0x3f) << 6) | (b[2] >> 2 & 0x3f);
      return { w, h, kind: 'webp' };
    }
    return { w: null, h: null, kind: 'webp' };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    for (let i = 2; i < buf.length - 4; i++) {
      if (buf[i] !== 0xff) continue;
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xc3 && m !== 0xc4) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7), kind: 'jpeg' };
      }
      if (m === 0xd8 || m === 0xd9) break;
    }
  }
  return { w: null, h: null, kind: 'unknown' };
};

/** The nearest [data-slot] label above an <img> in the document: the plate's name, off the artifact. */
const slotOf = (html, index) => {
  const before = html.slice(0, index);
  const m = [...before.matchAll(/data-slot="([^"]+)"/g)].pop();
  return m ? m[1] : null;
};

const platesFor = (html, route) => {
  const out = [];
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = /src="([^"]+)"/.exec(tag)?.[1] ?? '';
    if (!/_image|_astro|\.jpg|\.png|\.webp/i.test(src)) continue;
    const decoded = src.startsWith('/_image?href=')
      ? decodeURIComponent(/href=([^&]+)/.exec(src)[1])
      : src;
    const wAttr = parseInt(/width="(\d+)"/.exec(tag)?.[1] ?? '0', 10);
    const hAttr = parseInt(/height="(\d+)"/.exec(tag)?.[1] ?? '0', 10);
    const declared = /aspect-ratio:\s*(\d+)\s*\/\s*(\d+)/.exec(tag)?.[1];
    const declaredH = /aspect-ratio:\s*\d+\s*\/\s*(\d+)/.exec(tag)?.[1];
    out.push({
      route,
      slot: slotOf(html, m.index),
      asset: basename(decoded),
      src: decoded,
      delivered: { w: wAttr, h: hAttr },
      declared: declared && declaredH ? { w: Number(declared), h: Number(declaredH), ratio: Number(declared) / Number(declaredH) } : null,
      objectFit: /object-cover|object-contain/.exec(tag)?.[0] ?? null,
      alt: (/alt="([^"]*)"/.exec(tag)?.[1] ?? '').trim(),
    });
  }
  return out;
};

ensureSnapshot(DIST);
const routes = (argOne('--routes', null)?.split(',') ?? servedRoutes(DIST)).filter(Boolean);
const assetDir = resolve(join(DIST, '_astro'));

const rows = [];
for (const route of routes) {
  const file = pageFile(route, DIST);
  if (!file) continue;
  const html = readFileSync(file, 'utf8');
  for (const p of platesFor(html, route)) {
    const filePath = join(assetDir, p.asset);
    const native = existsSync(filePath) ? nativeDims(readFileSync(filePath)) : { w: null, h: null, kind: 'missing' };
    const ratio = p.declared?.ratio ?? (p.delivered.h ? p.delivered.w / p.delivered.h : null);
    const nativeRatio = native.w && native.h ? native.w / native.h : null;
    // What a 3:2 plate in THIS slot would need, and whether this file can give it without inventing pixels
    // (D167: a crop is cut to the slot, never stretched to it).
    const cssW = p.declared?.w ?? (p.delivered.w / 2);
    const briefAtSlot = cssW ? { cssW, cssH: Math.round(cssW / BRIEF.ratio), needPixels: { w: cssW * 2, h: Math.round(cssW * 2 / BRIEF.ratio) }, possible: native.w && native.h ? (native.w >= cssW * 2 && native.h >= Math.round(cssW * 2 / BRIEF.ratio)) : null, pageDelta: p.declared ? Math.round(p.declared.w / BRIEF.ratio) - p.declared.h : null } : null;
    // What a 3:2 crop of the SAME source could deliver, whatever the slot asks.
    const crop32 = native.w && native.h
      ? (native.w / native.h >= BRIEF.ratio ? { w: Math.floor(native.h * BRIEF.ratio), h: native.h } : { w: native.w, h: Math.floor(native.w / BRIEF.ratio) })
      : null;
    rows.push({
      ...p,
      native,
      nativeRatio,
      ratio,
      againstBrief: ratio ? +(ratio - BRIEF.ratio).toFixed(3) : null,
      briefCrop: crop32,
      briefAtSlot,
      upscaled: native.w ? (p.delivered.w > native.w || p.delivered.h > native.h) : null,
    });
  }
}

const report = {
  measuredAt: new Date().toISOString(),
  command: 'node design/plate-ratio.mjs',
  artifact: DIST,
  routes,
  brief: BRIEF,
  plates: rows,
  summary: {
    plates: rows.length,
    declaredRatios: [...new Set(rows.map((r) => r.declared ? `${r.declared.w}/${r.declared.h}` : 'none'))].sort(),
    offBrief: rows.filter((r) => r.ratio && Math.abs(r.ratio - BRIEF.ratio) > BRIEF.tolerance).map((r) => ({ route: r.route, slot: r.slot, asset: r.asset, ratio: +(r.ratio).toFixed(3), delta: r.againstBrief, sourceCanSupply32: r.briefAtSlot?.possible ?? null, pageDeltaIf32: r.briefAtSlot?.pageDelta ?? null })),
    upscaled: rows.filter((r) => r.upscaled).map((r) => ({ route: r.route, asset: r.asset, delivered: r.delivered, native: r.native })),
  },
};

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, JSON.stringify(report, null, 2) + '\n');

console.log(`plate-ratio - ${rows.length} plate(s) painted on ${routes.length} route(s); the brief is 3:2 (${BRIEF.source})`);
for (const r of rows) {
  console.log(`  ${r.route}  ${r.slot ?? '(unlabelled)'}  ${r.asset}`);
  console.log(`     declared ${r.declared ? `${r.declared.w}/${r.declared.h} = ${r.declared.ratio.toFixed(3)}:1` : 'no inline aspect-ratio'} | delivered ${r.delivered.w}x${r.delivered.h} | file ${r.native.w}x${r.native.h} (${r.native.kind}) | vs 3:2 ${r.againstBrief === null ? 'n/a' : `${r.againstBrief > 0 ? '+' : ''}${r.againstBrief}`}${r.upscaled ? ' | UPSCALED' : ''}`);
  if (r.briefCrop) console.log(`     a 3:2 crop of this file is ${r.briefCrop.w}x${r.briefCrop.h} px of pixels - ${(r.briefCrop.w * r.briefCrop.h) / 1000}k px, against ${r.delivered.w * r.delivered.h / 1000}k px delivered`);
  if (r.briefAtSlot) console.log(`     3:2 in this slot is ${r.briefAtSlot.cssW}x${r.briefAtSlot.cssH} CSS px = ${r.briefAtSlot.needPixels.w}x${r.briefAtSlot.needPixels.h} delivered; the file is ${r.native.w}x${r.native.h} so it ${r.briefAtSlot.possible ? 'can' : 'CANNOT'} supply that without an upscale (D167)${r.briefAtSlot.pageDelta ? ` - +${r.briefAtSlot.pageDelta}px of page` : ''}`);
}
console.log(`off the 3:2 brief: ${report.summary.offBrief.length} plate(s); upscaled: ${report.summary.upscaled.length}`);
console.log(`record: ${OUT}`);
process.exit(0);

