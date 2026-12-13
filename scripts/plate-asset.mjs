// Build the plate assets the PS slots ship. Run: `npm run plates` (idempotent; it prints what it wrote).
//
// Why a script rather than dropping a file in by hand: `src/assets/photos/<slot>.<ext>` is read by
// `PhotoSlot` at build time, so the file IS the site's decision about which artwork fills which slot.
// This keeps that decision reproducible (the crop recipe is `design/grill/plate-crop.mjs`, the same one
// the measuring round used) and puts the provenance where a reader of the folder will find it.
//
// The bytes here are the bytes a measuring round used: until 2026-12-03 the hero crop was the one round 13
// measured, and it printed a sha1 matching the round's scratch crop
// (.design/tmp-round13/plate-PS1-fill-376x307.png), so the colour census in design/grill/round13/report.json
// described the shipped asset and not a look-alike. The hero box moved on 2026-12-03 (S159), so the census
// beside that number is stale and `DESIGN.md` carries the figures this build prints.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { plateSource, cropFor, keepPct } from '../design/grill/plate-crop.mjs';

// One row per slot that ships art today. `w`/`h` are CSS px of the box the ruling gave the slot, and they
// are NOT free numbers: PS-1 was the hero media COLUMN, 376x702 at 1240 @measured 2026-12-03 by
// `node design/whitespace-survey.mjs --routes / --widths 1240`, and grill round 13 option C split it between
// the plate (307) and the drawn logo (235 + a 32px gap); the operator's 2026-12-03 letter took the logo off
// the landing page (the nav carries it, MS45 + MS70), so the plate took the column at 376x549 — the whole
// leaf. Round 18 §3 (S227/3a) deleted the column: the hero is one column and the plate hangs from the origin
// at the `sm:max-w-lg` cap — 512x748, the same whole leaf, and the same honest file, because the scale here
// is capped by the scan's own dimensions either way (688 wide). Change a box here and the layout numbers in
// HeroSection.astro's comment and in DESIGN.md go stale with it.
const SLOTS = [
  {
    slot: 'hero',            // -> src/assets/photos/hero.png, fills PS-1
    id: 'ia-firstsixbooksofe00byrn-176-281',
    book: 'The first six books of the elements of Euclid… with diagrams in colours (John Byrne, 1847)',
    page: 'https://insideoutlibrary.com/p/ia-firstsixbooksofe00byrn-176-281',
    // 512x748 is the hanging plate's box: round 18 §3 (S227/3a) deleted the 12-column hero and hangs the
    // plate from the origin at the `sm:max-w-lg` cap (512) it already wore at 640-1023; 748 = 512 x 1005/688
    // keeps the leaf WHOLE (100%, `keepPct`). The archive's widest rung for this page is 688x1005, and the
    // scale below is capped by the scan's own dimensions — min(2, 688/512, 1005/748) = 1.34x — so the file
    // written is the whole leaf at the scan's width, the same honest file the 376x549 box wrote at its 1.83x
    // (record 0023: never pixels the source does not have). The old column measured 376 wide
    // @measured 2026-12-03 by `node design/whitespace-survey.mjs --routes / --widths 1240`; round 13 option C
    // split it between the plate (307) and the drawn logo (235 + a 32px `mb-8`) until S159 took the logo off.
    w: 512, h: 748,
    ruled: 'D149-1b/2b (identity art in PS-1) + round 13 option C, re-cut 2026-12-03 when the logo left the landing page (S159), re-boxed 2026-12-13 round 18 §3 (S227/3a) to the hanging plate: the leaf stays whole — the box is the plate’s width at the scan’s own aspect, the largest scale the scan can fill without interpolation',
  },
  // PS-5, the horizon (round 14 option C -> F, 2026-11-03): three colourless leaves on one baseline between the
  // club's reasons and the schedule. Each box's aspect is the leaf's own aspect, so `cover` crops nothing — the
  // plate arrives whole — and `capWidth` (below) keeps the file at the scan's own width. The boxes are the
  // measured ones: 384 CSS px wide inside the 1192px column at 1240, three across, 16px apart.
  {
    slot: 'horizon-euclid1903',
    id: 'ia-elementsofeuclid1903eucl-297-210',
    book: 'The elements of Euclid for the use of schools and colleges… (1903)',
    page: 'https://insideoutlibrary.com/p/ia-elementsofeuclid1903eucl-297-210',
    w: 384, h: 134,
    ruled: 'round 14 option F (three plates, desktop only) — record 0023: "compose a strip from several plates rather than upscale one"',
  },
  {
    slot: 'horizon-euler1910',
    id: 'ia-cu31924031236171-122-176',
    book: 'Plane geometry, with problems and applications (Slaught & Lennes, 1910)',
    page: 'https://insideoutlibrary.com/p/ia-cu31924031236171-122-176',
    w: 384, h: 193,
    ruled: 'D149-2b (the Euler diagram, colourless) shown in PS-5 rather than PS-3, per round 14',
  },
  {
    slot: 'horizon-radio1922',
    id: 'ia-principlesunderl00unit-514-212',
    book: 'The principles underlying radio communication (1922)',
    page: 'https://insideoutlibrary.com/p/ia-principlesunderl00unit-514-212',
    w: 384, h: 179,
    ruled: 'record 0023: 0% named colour, native 1024x478 — one of the two leaves wide enough to need no upscale',
  },
];

const OUT = 'src/assets/photos';
mkdirSync(OUT, { recursive: true });
for (const s of SLOTS) {
  const src = await plateSource(s.id, { log: (m) => console.log(m) });
  const meta = await sharp(src).metadata();
  // The honest scale: at most 2x, and never taller or wider than the scan itself. A slot box whose aspect is
  // steeper than the leaf's (PS-1 is 372x702 against a 688x1004 scan) would otherwise be written by
  // interpolation, which record 0023 forbids — the file then contains pixels the source never had.
  const scale = Math.min(2, meta.width / s.w, meta.height / s.h);
  const buf = await cropFor(src, s.w, s.h, { scale });
  const file = `${OUT}/${s.slot}.png`;
  writeFileSync(file, buf);
  const sha = createHash('sha1').update(buf).digest('hex').slice(0, 10);
  const out = await sharp(buf).metadata();
  console.log(`${file}  ${out.width}x${out.height} @${scale.toFixed(2)}x of ${s.w}x${s.h} CSS px  ${(buf.length / 1024).toFixed(0)}kB  sha1 ${sha}`);
  console.log(`  source ${s.id} — ${meta.width}x${meta.height}, keeps ${keepPct(meta.width / meta.height, s.w, s.h)}% of the leaf`);
  console.log(`  ${s.ruled}`);
  console.log(`  ${s.book}\n  ${s.page} — public domain (insideoutlibrary.com: rights statement checked per leaf, record 0023)`);
}
