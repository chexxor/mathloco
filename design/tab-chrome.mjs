// design/tab-chrome.mjs - probe, not a gate (D269): it prints numbers and exits 0.
// Written 2026-12-05 for the tab-plate ruling (S176, D572) after the operator's letter of 2026-12-04
// ("Make the favicon not have a black background please").
//
// Two things this prices that no shipped gate can reach:
//   1. The PLATE against the surfaces a browser puts around it. `check:favicon` measures every line
//      against its own plate; nothing measures the plate against the tab strip, which is where a
//      ground actually disappears. `CHROME_REFS` in design/logo-tab.mjs are reference values, never
//      painted by anything in this repo, so the number is re-takable rather than remembered.
//   2. The alternative the operator did NOT pick: the tab wearing the hero's full Byrne naming on the
//      paper plate (gold body + red meridian + calendar blue + accent right angles + mobilizon pole).
//      It is emitted as a SPECIMEN - no operator pick, so rule 11 does not hold it - and measured with
//      the same instrument the shipped artifact is measured with, so the comparison is one arithmetic
//      between two runs of one probe.
//
// @measured 2026-12-05 (Linux native, Node 24.22.1, no browser) by `node design/tab-chrome.mjs`:
// shipped Q5/paper paints #faf6ec / #c08000 / #17130c; plate 1.08 against a light strip, 15.27 against
// a dark one; gold 3.32 / 4.97; ink 18.50 / 1.12. At the 16px slot: 173 px differ from the plate, 73
// reach >=3 of a pair, 42 fully covered, 28.52% coverage. The Byrne-naming specimen on the same plate:
// 68 px at >=3, 40 fully covered, 26.56% - LESS legible than the pair, because several Byrne hues sit
// closer to paper than ink does.
import { emitArtifact, measureArtifact, SHIPPED_TAB, CHROME_REFS } from './logo-tab.mjs';
import { contrastTriple } from './grill/okcolor.mjs';
import { NO_REAR } from './grill/round27-options.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';

const chromeRead = (hex) =>
  Object.entries(CHROME_REFS).map(([name, ref]) => [name, +contrastTriple(hex, ref).toFixed(2)]);

const report = async (label, svgPath) => {
  const m = await measureArtifact(svgPath, [16, 32, 48, 64]);
  console.log(`${label}: ground ${m.ground}, paints ${m.paints.join(' / ')}`);
  for (const p of m.paints) {
    const r = chromeRead(p);
    console.log(`  ${p}: ${r.map(([n, v]) => `${n} strip = ${v}`).join(', ')}`);
  }
  for (const row of m.rows)
    console.log(`  @${row.width}px  thinnest ${row.strokeMinPx}-${row.strokeMaxPx} device px  any ${row.anyPx} px  at3 ${row.at3Px} px  full ${row.fullPx} px  coverage ${row.coveragePct}%`);
  return m;
};

console.log(`reference surfaces (never painted by this repo): ${Object.entries(CHROME_REFS).map(([k, v]) => `${k} ${v}`).join(', ')}`);
await report('SHIPPED TAB (public/favicon.svg)', SHIPPED_TAB);

// The refused alternative: row C's Byrne naming on the ratified paper plate, far arc not drawn.
// `id` is a scratch id - it is not registered in any round's row table, so it cannot be picked.
const specimen = { id: 'RC-noRear', frame: 'sphere', weightAt: 16, floorPx: 1.5, mark: NO_REAR, colours: 'rowC', base: 'rowC' };
mkdirSync('.design/tmp-tab-chrome', { recursive: true });
const out = '.design/tmp-tab-chrome/rowC-noRear-paper.svg';
writeFileSync(out, emitArtifact(specimen, 'paper'));
console.log('');
await report(`SPECIMEN: Byrne naming, paper plate (nothing ships; scratch ${out})`, out);
console.log('');
console.log('verdict is the operator\'s (D572): the pair on paper carries 73 px at >=3 and 42 fully covered; the Byrne naming carries 68 and 40. A round prints numbers, never a verdict (D269).');
