// ratify-check.mjs — does the ratified token block actually do what DESIGN.md claims?
//
// Two oracles, both run in the loop, neither of them me:
//
//  1. Tailwind's own resolver (`@tailwindcss/node`, the same one `npm run check:classes` uses).
//     Every utility name DESIGN.md promises must resolve to CSS, and the token block must NOT
//     redeclare any key of Tailwind's default theme except the four that are deliberate
//     (--spacing, --default-transition-duration, --default-transition-timing-function, --font-sans,
//     --font-body, and the two retired book-* colours). Redeclaring --text-sm / --radius-lg /
//     --shadow-lg would restyle every existing page invisibly from a "tokens only" branch — the one
//     way this branch could do damage without touching markup. `duration-color` is asserted NULL on
//     purpose: Tailwind v4 has no --duration-* namespace, which is why the ladder is written as
//     duration-150 / duration-250 (measured, not remembered).
//
//  2. The renderer colour oracle (design/grill/contrast-oracle.mjs), over a config whose token
//     VALUES ARE PARSED OUT OF src/styles/global.css. So this check cannot pass by remembering the
//     decisions: nudge a token and the measured ratio moves with it and the row fails.
//
// Run: node design/ratify-check.mjs      (needs firefox; ~20 s)
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve, join } from 'node:path';
import { __unstable__loadDesignSystem } from '@tailwindcss/node';
import { LOGO, LOGO_SLOTS, LOGO_COLOURS, LOGO_SHAPE_COUNT, NAV_MARK, MARK_SLOTS } from '../src/lib/logo.mjs';

const ROOT = resolve(import.meta.dirname, '..'); // this file lives in design/
const CSS_PATH = resolve(ROOT, 'src/styles/global.css');
const css = readFileSync(CSS_PATH, 'utf8');
let bad = 0;
const fail = (msg) => { bad++; console.log(`  FAIL  ${msg}`); };
const ok = (msg) => console.log(`  ok    ${msg}`);

// ---------------- 1. what the token block declares, and what it must not collide with ----------
const themeBody = css.slice(css.indexOf('@theme {'), css.lastIndexOf('}'));
const declared = [...themeBody.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
const twDefaults = new Set(
  [...readFileSync(resolve(ROOT, 'node_modules/tailwindcss/theme.css'), 'utf8').matchAll(/(--[a-z0-9-]+)\s*:/g)].map((m) => m[1]),
);
// The collisions that ARE the decision. Everything else must be a new name.
const ALLOWED_COLLISIONS = new Set([
  '--spacing',                          // 4px grid: already the default, stated so a gate can assert it
  '--default-transition-duration',      // 150ms for colour transitions (D-round5)
  '--default-transition-timing-function', // linear for colour, ease-out written where things move
  '--font-sans',                        // chrome face; still the phantom value until apply installs it
  '--font-body',                        // PT Serif, live today
]);
// A retired token must STAY retired. book-theme's last two references were ::selection and a global
// `.underline` class in Layout.astro that painted an amber highlighter instead of underlining; both
// went in apply batch 3, so its return to @theme would be a regression, not a typo. Round 20 added
// the two dead Round-9 masthead steps: measured no paint site (.notes/ROUND20-VERIFICATION.md), the
// ramp ends on-scale at display-4, and a step returning to @theme without a slot that paints it is
// the defect their own reservation text said they would leave with. Round 20's palette ruling added
// eleven more: the panel fill and the join-path hues the paths went to ink + wordmark (the two the
// logo's Byrne colouring names — path-calendar/path-mobilizon on both grounds — stay declared, and
// their retirement is recorded inline in global.css; everything else left with its paint sites and
// its reservations).
const RETIRED_GONE = ['--color-book-theme', '--color-book-gray', '--breakpoint-nav-narrow', '--color-ink-hover', '--text-display-5', '--text-display-6',
  '--color-panel', '--color-path-meetup', '--color-path-discord',
  '--color-path-calendar-tint', '--color-path-meetup-tint', '--color-path-discord-tint', '--color-path-mobilizon-tint',
  '--color-path-meetup-on-ink', '--color-path-discord-on-ink',
  '--inset-shadow-path-calendar', '--inset-shadow-path-meetup', '--inset-shadow-path-discord', '--inset-shadow-path-mobilizon'];
const collisions = declared.filter((d) => twDefaults.has(d) && !ALLOWED_COLLISIONS.has(d));
console.log('\n== token block: declared keys, collisions with Tailwind defaults ==');
console.log(`  ${declared.length} keys declared; ${new Set(declared).size} distinct`);
if (collisions.length) fail(`token block overrides Tailwind built-ins (would invisibly restyle every page): ${collisions.join(', ')}`);
else ok(`no accidental built-in overrides (${[...ALLOWED_COLLISIONS].length} deliberate collisions allowed)`);
const missing = [...ALLOWED_COLLISIONS].filter((k) => !declared.includes(k));
if (missing.length) fail(`expected tokens absent from @theme: ${missing.join(', ')}`);
const resurrected = RETIRED_GONE.filter((k) => declared.includes(k));
if (resurrected.length) fail(`retired token is back in @theme: ${resurrected.join(', ')}`);
else ok(`${RETIRED_GONE.length} retired token(s) confirmed absent from @theme`);

// ---------------- 1b. the faces the token block names must exist ----------------
// "The class exists" is not "the font is there". A phantom family in --font-sans renders in the
// fallback stack and every type measurement downstream is a lie about a face nobody installed, which
// is exactly the state ratify found ("Inter var", x-height 0.48). So the phantom is asserted absent,
// and the one vendor woff2 the ratified latin face points at must exist at the size the decision paid
// for — a moved path in an @fontsource upgrade fails here instead of shipping system-ui chrome.
const PHANTOM_FAMILIES = ['Inter var'];
const sansDecl = /--font-sans:\s*([^;]+);/.exec(css);
const phantom = !sansDecl ? ['--font-sans is not declared at all']
  : PHANTOM_FAMILIES.filter((f) => sansDecl[1].includes(f));
console.log('\n== faces ==');
if (phantom.length) fail(`--font-sans names a family no file provides: ${phantom.join(', ')}`);
else ok('no phantom family in the token block');
const fontsCss = readFileSync(resolve(ROOT, 'src/styles/fonts.css'), 'utf8');
const faceUrl = /src: url\('([^']+)'\)/.exec(fontsCss);
const RATIFIED_FACE_BYTES = 26832;   // design/decisions.json typeFamily.bytes
if (!faceUrl) fail('src/styles/fonts.css declares no @font-face src — the chrome face is not wired');
else {
  const facePath = resolve(resolve(ROOT, 'src/styles'), faceUrl[1]);
  const bytes = existsSync(facePath) ? statSync(facePath).size : -1;
  if (bytes === -1) fail(`the chrome face points at a file that is not there: ${faceUrl[1]}`);
  else if (bytes !== RATIFIED_FACE_BYTES) fail(`chrome face is ${bytes} B at ${faceUrl[1]}, ratified at ${RATIFIED_FACE_BYTES} B — a different file got imported`);
  else ok(`chrome face present, ${bytes} B, latin wght 100-900 as ratified`);
}
for (const serif of ['latin-400.css', 'latin-700.css']) {
  if (!readFileSync(resolve(ROOT, 'src/layouts/Layout.astro'), 'utf8').includes(`pt-serif/${serif}`))
    fail(`Layout.astro no longer imports @fontsource/pt-serif/${serif} — serif would render one weight`);
}
ok('serif pair (latin 400 + latin 700) imported in Layout.astro');

// ---------------- 1c. motion and state grammar, grepped out of the live source ----------------
// DESIGN.md "Motion": every animation carries a reduced-motion guard, and the grammar has two tiers
// (150ms colour, 250ms movement) — neither of which is an infinite loop. "States": a notice is word +
// inset keyline, never a palette fill, and model output carries its type in tokens rather than
// through the prose plugin. DORMANT files are excluded here exactly as design/gen-token-map.mjs
// excludes them, so a dormant file cannot make this section green by accident.
// Comments are stripped before ANY of these greps run. This section's first version matched
// `animation:` inside a comment I wrote in Layout.astro explaining the motion rule, and reported a
// green gate as red on a file with no animation in it. Prose about a rule is not a write of the rule —
// same reason the scanner strips HTML comments and the guard check refuses to count a string in a
// comment: a grep that cannot tell documentation from markup will be re-weakened by the next session.
const stripComments = (t) => t
  .replace(/\/\*[\s\S]*?\*\//g, ' ')     /* css + js block */
  .replace(/^\s*\/\/.*$/gm, ' ')          /* js line */
  .replace(/<!--[\s\S]*?-->/g, ' ');       /* astro/html */
const DORMANT = new Set([
  // The four icons/*.astro files that used to be here were deleted on 2026-11-14 (D316 round): no file
  // in src/ imported them, so they shipped nothing, and `check:design` now treats a literal naming them
  // as a broken pointer. A dormant entry for a file that does not exist is a dead exemption (D268).
  // The two event components that used to be here are gone — real schedule work replaced them with
  // src/components/Schedule.astro (2026-11-03), which is live and IS scanned, because its states are
  // written in the ratified grammar.
]);
const liveFiles = [];
(function walk(dir, rel) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { walk(join(dir, e.name), r); continue; }
    if (!/\.(astro|svelte|ts|css)$/.test(e.name)) continue;
    const path = `src/${r}`;
    if (DORMANT.has(path)) continue;
    liveFiles.push([path, stripComments(readFileSync(join(dir, e.name), 'utf8'))]);
  }
})(resolve(ROOT, 'src'), '');
// the guard has to be a real @media block: global.css MENTIONS the string inside a comment, and a
// grep that counts comments would report a guard that does not exist
const guards = liveFiles.reduce((n, [, t]) => n + (t.match(/@media[^{]*\(\s*prefers-reduced-motion/g) ?? []).length, 0);
// Motion, after the footer ruling (2026-11-02): the grammar has two tiers, 150ms colour and 250ms
// movement, and NEITHER is an infinite loop — so no keyframe animation is ratified at all, and the
// footer's `0.5s infinite` pulse is retired with the band it lived in (D115). A guard is still
// required for any `animation:` write that does appear, so motion comes back only by taking a tier
// AND its guard.
const anims = liveFiles.flatMap(([f, t]) => (t.match(/animation:\s*[^;]+/g) ?? []).map((m) => `${f} ${m.trim()}`));
const keyframes = liveFiles.flatMap(([f, t]) => (t.match(/@keyframes\s+[\w-]+/g) ?? []).map((m) => `${f} ${m}`));
if (keyframes.length) fail(`${keyframes.length} @keyframes in live src (${keyframes.join('; ')}) — no keyframe tier is ratified; the infinite pulse was ruled out with the footer redesign`);
else ok('clean: no @keyframes in live src — the retired footer pulse stays retired');
if (anims.length && guards < 1) fail(`${anims.length} animation write(s) (${anims.join('; ')}) and no prefers-reduced-motion guard — DESIGN.md "Motion" requires the guard with the animation`);
else ok(`${anims.length} animation write(s), ${guards} reduced-motion @media guard(s), ${liveFiles.length} live source files scanned`);
// Quote-agnostic on purpose: this repo writes both class="..." and class='...'. The first version of
// these greps matched only double quotes, so a single-quoted `animate-spin` or palette fill would have
// passed a GREEN gate.
for (const [re, why] of [
  [/class=["'][^"']*\sanimate-[a-z-]+/, 'an `animate-*` write (the motion grammar is 150ms colour / 250ms movement — no infinite tier)'],
  [/class=["'][^"']*(?:^|\s)prose(?:\s|-blue)/, 'a prose-plugin write (`prose` / `prose-blue`)'],
  [/\bbg-(?:red|blue|green|amber|yellow|gray|slate)-\d{2,3}/, 'a palette fill in markup, where the grammar says word + keyline'],
  [/#f59e0b/i, 'the retired amber (#f59e0b) — delta-OKLab 0.019 from Amazon orange, and 2.06 as text on paper (D82/D88)'],
  // an ad-hoc arbitrary breakpoint is how a layout tier stops being enforced: the token is the thing
  // `check:render` reads, and a bracket writes nothing to it (D117 retired the nav tier and its token)
  [/class=["'][^"']*(?:min|max)-\[/, 'an arbitrary `min-[…]:` / `max-[…]:` breakpoint — a layout tier needs a ratified --breakpoint-* token, which is what the gates read'],
]) {
  const hits = liveFiles.filter(([, t]) => re.test(t)).map(([f]) => f);
  if (hits.length) fail(`${why} — still written in ${hits.join(', ')}`);
  else ok(`clean: ${why}`);
}

// ---------------- 1d. the band's own grammar, grepped out of Footer.astro ----------------------
// accent is banned as text AND as a ring on ink (2.97 @measured 2026-11-14 by node design/grill/palette-remap.mjs),
// so every focusable thing in the band takes the
// band-text ring. This is file-scoped because a headless screenshot cannot focus anything, so
// `check:render` cannot see a focus ring at all — this grep is the only gate that can.
const footer = readFileSync(join(ROOT, 'src/components/Footer.astro'), 'utf8');
const bandRings = (footer.match(/focus-visible:outline-band-text/g) ?? []).length;
if (/outline-accent/.test(footer)) fail('Footer.astro writes an accent focus ring on the ink band — the oracle bans accent on ink at 2.97 (D316)');
else if (bandRings < 4) fail(`Footer.astro has ${bandRings} band focus rings; every focusable link in the band needs focus-visible:outline-band-text (accent on ink = 2.97, banned)`);
else ok(`${bandRings} band focus rings, no accent ring on the band`);

// ---------------- 1e. the drawn logo (D120): the coupling that can rot silently ----------------
// The logo is geometry in src/lib/logo.mjs, painted in a page by src/components/LogoMark.astro (the nav
// mark, MS45) and by the share-card composer scripts/make-social-share.mjs, measured by check:render and
// check:social. The one joint no renderer can fail loudly is the slot -> class map written in the file that
// paints it: Tailwind's scanner reads RAW source text, so a computed
// class name (`stroke-${token}`) generates no CSS, and check:classes / gen-token-map scan .astro but not
// .mjs — so a class cannot live next to the colour map it comes from. Assert the two agree, here, where a
// token retune shows up as a red line instead of an invisible hero.
// Derived per SLOT since the seventh ruling (D483), over the shape table plus the meeting point, not over
// the colour map's keys: a map keyed by role asked for one class per kind (3 strokes + 1 fill) and a Byrne
// colouring spends a different colour on each of the eight drawn shapes. Enumerating the map's own keys was
// never the rule — the SHAPES are — and it would now under-check: two `accent-strong` slots collapse to one
// demanded class, so a hero that painted only one of the two right-angle marks in gold would pass.
// WHO PAINTS IT (S159, 2026-12-03). The full figure used to be drawn in HeroSection.astro; the operator's
// 2026-12-03 letter took it off the landing page, and the drawing that ships in a page is the nav mark
// (src/components/LogoMark.astro, MS45/S155/D549). The coupling this section checks is unchanged — a slot's
// Tailwind class must be written literally in the file that paints it — only the file moved. Asserting it on
// HeroSection.astro after the hero stopped drawing anything would be a check with no surface: it would nod
// forever, which is the defect class D118 exists to refuse.
const markFile = readFileSync(join(ROOT, 'src/components/LogoMark.astro'), 'utf8');
const markStripped = stripComments(markFile);
const cardComposer = stripComments(readFileSync(join(ROOT, 'scripts/make-social-share.mjs'), 'utf8'));
const drawnSlots = [...LOGO.shapes.map((s) => s.slot), LOGO.dot.slot];
if (drawnSlots.length !== LOGO_SLOTS.length || drawnSlots.some((s, i) => s !== LOGO_SLOTS[i]))
  fail(`src/lib/logo.mjs declares ${drawnSlots.length} drawn shapes (${drawnSlots.join(', ')}) but LOGO_SLOTS names ${LOGO_SLOTS.length} (${LOGO_SLOTS.join(', ')}) in that order — every painted-shape-to-declaration check in logo-geometry.mjs and scripts/check-social-card.mjs zips the two, so a mismatch pairs each painted shape with the wrong colour declaration`);
const markClasses = [...NAV_MARK.slots.filter((s) => s !== LOGO.dot.slot).map((s) => [`stroke-${LOGO_COLOURS.paper[s]}`, s]),
  [`fill-${LOGO_COLOURS.paper[LOGO.dot.slot]}`, `${LOGO.dot.slot} fill on the meeting point`]];
const missingMarkClasses = markClasses.filter(([cls]) => !new RegExp(`['"\`]${cls}['"\`]`).test(markStripped));
if (missingMarkClasses.length) fail(`LogoMark.astro does not write the class for ${missingMarkClasses.map(([cls, slot]) => `${slot} -> ${cls}`).join(', ')} — the slot map in that file and LOGO_COLOURS.paper in src/lib/logo.mjs have drifted (Tailwind cannot see a computed class name, so a computed name here means the shape paints nothing)`);
else ok(`${markClasses.length} logo classes in LogoMark.astro match LOGO_COLOURS.paper for the ${NAV_MARK.slots.length} shapes the mark draws (${markClasses.map(([c]) => c).join(', ')})`);
// A slot that no source paints is a colour nobody can see. The far half of the equator is deliberately absent
// from both page surfaces (the mark and the tab are the abbreviated figure), so the check is that its ABSENCE
// is declared, not that a class exists for it.
if (NAV_MARK.slots.includes('rear')) fail('src/lib/logo.mjs puts "rear" in NAV_MARK.slots while LogoMark.astro refuses to draw the far arc (S155, D549) — the declaration and the renderer disagree about what the mark is');
else ok(`the mark's figure is the abbreviation the operator ruled (S155, D549): ${NAV_MARK.slots.join(', ')} — no far arc, so no dash at 24px`);
// The card half of the same joint: it has no Tailwind, so its coupling is that the composer asks for the
// colour BY SLOT. A leftover `logoStroke(s.role)` would silently paint both meridians the same colour —
// exactly the claim row C gives up (D481) — and no pixel gate would call it wrong.
if (!/logoStroke\(s\.slot\)/.test(cardComposer) || !/logoStroke\(LOGO\.dot\.slot\)/.test(cardComposer))
  fail('scripts/make-social-share.mjs asks for the logo colour by something other than SLOT (logoStroke(s.slot) / logoStroke(LOGO.dot.slot)) — on a slot-keyed table a role-keyed call hands every shape of one role the same colour and no gate sees it');
else ok('the card composer reads LOGO_COLOURS.ink by slot, the same keying the hero uses');
if (!/data-logo=["']navMark["']/.test(markStripped)) fail('LogoMark.astro draws no data-logo="navMark" — check:render\'s logo probe would then measure nothing and the mark could go blank silently');
else if (!/data-logo=["']card["']/.test(cardComposer)) fail('the share-card composer draws no data-logo="card" — check:social\'s shape-count check would have nothing to read');
else ok('both page surfaces opt in to the logo probe (data-logo="navMark" / "card"), so the pixel gates read the same shape');
if (!/LOGO\.shapes\.filter/.test(markStripped)) fail('LogoMark.astro does not draw LOGO.shapes filtered by MARK_SLOTS — the mark has been re-typed by hand instead of read from the geometry table (D118 applied to geometry)');
else ok(`the mark draws the shared table filtered to ${MARK_SLOTS.length} of the ${LOGO_SHAPE_COUNT} shapes (${MARK_SLOTS.join(', ')})`);
// Photo-free by construction (D94) means no PHOTOGRAPH of the club: none exists, so a photo of strangers is
// a false statement about who attends. It was never "no rasters" — round 10 (2026-11-02) ruled in historical
// plates, and this check has been reporting a FAILURE against HorizonBand.astro since they shipped
// @measured 2026-11-14. The structural rule that IS true and checkable: every raster a live source imports
// comes from src/assets/photos/, the directory whose README records where each file came from and which
// `npm run plates` writes. A raster imported from anywhere else is an unprovenanced file in the artifact.
// A raster IMPORT is how an image gets into the artifact at all — a string `src={'/x.png'}` skips
// astro:assets entirely (see .agents/skills/astro/SKILL.md).
const rasterImports = liveFiles.flatMap(([f, t]) => [...t.matchAll(/import\s+[A-Za-z_$][\w$]*\s+from\s+['"]([^'"]*\.(?:png|jpe?g|webp|avif|gif))['"]/g)].map((m) => [f, m[1]]));
const strays = rasterImports.filter(([, p]) => !p.includes('assets/photos'));
if (strays.length) fail(`${strays.length} live src file(s) import a raster from outside src/assets/photos/ (${strays.map(([f, p]) => `${f} -> ${p}`).join(', ')}) — every image the artifact carries has a provenance record in that directory's README (D94/D120); an import from anywhere else has none`);
else ok(`${rasterImports.length} raster import(s), all from src/assets/photos/ (${[...new Set(rasterImports.map(([, p]) => p.split('/').pop()))].join(', ')}) — plates are provenance-recorded, and no unprovenanced image is in the artifact (D94/D120)`);

// ---------------- 1f. the ramp satisfies its own documented derivation ----------------------
// DESIGN.md states how every line box in the ramp is produced, and round 8 (2026-11-02) is the reason
// that rule lives here as code rather than as prose: raising body 16 -> 17.6 changes what the
// derivation OUTPUTS, so a leading carried over by hand from the old sizes is a silent ratio change —
// 24px is 1.5 line spacing at 16px and 1.36 at 17.6. Every step below is re-derived from the size in
// the block, so a size bump that forgets its leading fails this gate instead of shipping.
// `micro` and `label` are exempt: their 16px line box is a ratified pair (D100, round 6), not a derived
// step, because the chrome tier is chosen so a control's height lands on the grid.
console.log("\n== the ramp satisfies DESIGN.md's derivation ==");
const STEPS = ['micro', 'label', 'body', 'lede', 'subhead', 'heading', 'display-1', 'display-2', 'display-3', 'display-4'];
const ramp = {};
for (const s of STEPS) {
  const m = new RegExp(`--text-${s}:\\s*([\\d.]+)px`).exec(css);
  const l = new RegExp(`--text-${s}--line-height:\\s*([\\d.]+)px`).exec(css);
  if (!m || !l) { fail(`--text-${s} or --text-${s}--line-height is missing from @theme`); continue; }
  ramp[s] = { size: +m[1], lead: +l[1] };
}
const ceil4 = (x) => 4 * Math.ceil(x / 4);
let rampBad = 0;
if (Object.keys(ramp).length !== STEPS.length) rampBad++;   // a missing token already failed above
// Round 20 (work-order item 9): the prose steps carry the 1.5-1.6 reading band, not 1.2 — body 28px
// is 1.59 at 17.6 and lede 32px is 1.52 at 21.1. The critic's finding was two leading systems beside
// each other (the token's 1.36 and `leading-prose`'s 1.6); `--leading-prose` left with the ruling
// that gave prose one leading, and the size token now carries it. Subhead and heading keep round 8's
// rule — they are headings, not prose, and the critic's item named body copy.
for (const s of ['body', 'lede']) {
  const want = ceil4(ramp[s].size * 1.5);
  if (ramp[s].lead !== want) { rampBad++; fail(`text-${s}: leading ${ramp[s].lead}px, but "next 4px multiple >= size x 1.5 (prose, round 20)" at ${ramp[s].size}px says ${want}px (ratio ${(ramp[s].lead / ramp[s].size).toFixed(2)})`); }
}
for (const s of ['subhead', 'heading']) {
  const want = ceil4(ramp[s].size * 1.2);
  if (ramp[s].lead !== want) { rampBad++; fail(`text-${s}: leading ${ramp[s].lead}px, but "next 4px multiple >= size x 1.2" at ${ramp[s].size}px says ${want}px (ratio ${(ramp[s].lead / ramp[s].size).toFixed(2)})`); }
}
for (const s of ['display-1', 'display-2', 'display-3', 'display-4']) {
  const want = ceil4(ramp[s].size * 1.05);
  if (ramp[s].lead !== want) { rampBad++; fail(`text-${s}: leading ${ramp[s].lead}px, but the display rule (smallest 4px multiple >= 1.05 x size) at ${ramp[s].size}px says ${want}px`); }
}
if (!rampBad) ok(`7 derived steps re-derived from the block: body ${(ramp.body.lead / ramp.body.size).toFixed(2)} · lede ${(ramp.lede.lead / ramp.lede.size).toFixed(2)} · display ${(ramp['display-1'].lead / ramp['display-1'].size).toFixed(2)}..${(ramp['display-4'].lead / ramp['display-4'].size).toFixed(2)}`);

// The display specimen must measure the sizes as shipped, and each shipped line box must clear the
// measured ink box. This is the coupling that lets the cap rule in DESIGN.md be quoted at all.
console.log("\n== the display specimen measures the sizes as shipped, and the line boxes clear the ink ==");
const fitPath = resolve(ROOT, 'design/fonts/display-fit-chrome.json');
const fitSrc = resolve(ROOT, 'design/grill/display-fit-chrome-measure.js');
if (!existsSync(fitPath) || !existsSync(fitSrc)) fail('the chrome display specimen or its report is missing');
else {
  const rep = JSON.parse(readFileSync(fitPath, 'utf8'));
  const shippedDisplay = STEPS.filter((s) => s.startsWith('display')).map((s) => ramp[s].size);
  if (JSON.stringify(rep.sizes) !== JSON.stringify(shippedDisplay)) fail(`display-fit-chrome-measure.js measures ${rep.sizes.join(', ')} but @theme ships ${shippedDisplay.join(', ')} — a specimen measuring old sizes is how a cap rule quietly stops describing the site`);
  else ok(`the specimen measures the shipped display sizes: ${shippedDisplay.join(' / ')}`);
  const bySize = new Map();
  let inkBad = 0;
  for (const row of rep.rows || []) if (row.weight === 800) bySize.set(row.size, row.ink);
  for (const s of STEPS.filter((x) => x.startsWith('display'))) {
    const ink = bySize.get(ramp[s] && ramp[s].size);
    if (ink === undefined) { inkBad++; fail(`no 800-weight ink measurement for text-${s} at ${ramp[s] ? ramp[s].size : '?'}px`); continue; }
    if (ramp[s].lead < ink) { inkBad++; fail(`text-${s}: line box ${ramp[s].lead}px is under the measured ink depth ${ink}px — the lines would collide`); }
  }
  if (!inkBad) ok(`every display line box clears its measured ink depth at weight 800 (clearance ${(ramp['display-1'].lead - bySize.get(ramp['display-1'].size))}px .. ${(ramp['display-4'].lead - bySize.get(ramp['display-4'].size))}px)`);
}

// ---------------- 2. every utility DESIGN.md promises must resolve ----------------------------
const ds = await __unstable__loadDesignSystem(css, { base: ROOT });
const promised = [
  // Round 20 (work-order items 4-5) retired `panel` and the join-path chip classes; the classes they
  // promised left with the tokens they resolved from (RETIRED_GONE below asserts the tokens stay gone).
  'bg-paper', 'bg-tint', 'bg-ink',
  'bg-accent-strong', 'hover:bg-accent-strong', 'hover:bg-tint',
  'focus-visible:outline-accent', 'focus-visible:outline-band-text', 'focus-visible:outline-2', 'focus-visible:outline-offset-2',
  'text-ink', 'text-ink-2', 'text-ink-3', 'text-accent', 'text-accent-on-ink', 'text-band-text',
  'text-path-calendar',
  'hover:text-accent-on-ink', 'hover:underline', 'gap-x-6', 'gap-y-2', 'flex-wrap',
  'inset-shadow-rule', 'inset-shadow-accent',
  'shadow-e1', 'shadow-e2',
  'text-micro', 'text-label', 'text-body', 'text-lede', 'text-subhead', 'text-heading',
  'text-display-1', 'text-display-2', 'text-display-3', 'text-display-4',
  // the measure cap (round 8; retuned round 20, work-order item 8): a prose block never runs wider
  // than the page's prose column — max-w-measure reads --container-measure, which references
  // --layout-measure, so lede and body share one right edge.
  'max-w-measure',
  'rounded-control', 'rounded-card',
  'duration-150', 'duration-250', 'ease-out', 'ease-linear',
  'p-3', 'p-6', 'mt-6', 'gap-2', 'font-body',
  // The hero's drawn logo (D120) paints through these, so a token role it asks for must resolve; if
  // `stroke-rule` stopped existing the logo would paint nothing and only check:render would catch it, at
  // the cost of a firefox run. Asserted here too because this gate takes a second.
  'stroke-rule', 'stroke-ink', 'stroke-accent', 'stroke-none', 'fill-accent', 'fill-none', 'w-full', 'h-auto', 'block',
  // the nav mark's Byrne primaries (LogoMark.astro): the two path tokens round 20 kept, resolved here
  // because a mark that asks for a token the block no longer has paints nothing, and only check:render sees it.
  'stroke-path-calendar', 'fill-path-mobilizon',
  // text-micro is the kickers' and the footer's small print. The nav's narrow tier is retired (D117),
  // and --breakpoint-nav-narrow is asserted ABSENT with the other retired tokens.
  // The share card is composed from @theme by scripts/make-social-share.mjs (D118) and ships as a JPEG, so
  // no other gate can see a token retune break it. These are the utilities it asks the block for; the card's
  // display step (text-display-4) and lede (text-heading) are already in the ramp rows above.
  'uppercase',
];
console.log('\n== utilities the token block must produce ==');
const unresolved = promised.filter((c) => !ds.candidatesToCss([c])[0]);
if (unresolved.length) fail(`these class names resolve to nothing: ${unresolved.join(', ')}`);
else ok(`${promised.length}/${promised.length} promised utilities resolve`);
if (ds.candidatesToCss(['duration-color'])[0]) fail('duration-color resolved: Tailwind v4 has no --duration-* namespace, so DESIGN.md must not promise it');
else ok('duration-color correctly resolves to nothing (v4 has no --duration-* namespace)');
// the built-ins design-apply will retire must STILL work until the markup stops using them
const stillLive = ['text-sm', 'text-gray-900', 'bg-blue-100', 'shadow-lg', 'rounded-lg', 'p-5'];
const dead = stillLive.filter((c) => !ds.candidatesToCss([c])[0]);
if (dead.length) fail(`shipped classes no longer resolve (apply not landed yet): ${dead.join(', ')}`);
else ok('all shipped built-ins still resolve, so this branch cannot break check:classes');

// ---------------- 3. the renderer oracle over the token values in the artifact ----------------
console.log('\n== renderer colour oracle over the token values as written in global.css ==');
execFileSync(process.execPath, [resolve(ROOT, 'design/grill/contrast/gen-ratify-cfg.mjs')], { stdio: 'inherit' });
execFileSync(process.execPath, [resolve(ROOT, 'design/grill/contrast-oracle.mjs'), 'contrast/cfg-ratify.json'], { stdio: 'inherit' });
const cfg = JSON.parse(readFileSync(resolve(ROOT, 'design/grill/contrast/cfg-ratify.json'), 'utf8'));
const out = JSON.parse(readFileSync(resolve(ROOT, 'design/grill/contrast/out/cfg-ratify/oracle_blank_html-1240.json'), 'utf8'));
const rows = out.pairs || [];
const want = cfg.pairs.length;
if (rows.length !== want) fail(`the oracle returned ${rows.length} of ${want} pairs — a colour expression was unparseable, read the table above`);
const verdictFor = (must) => (must === 'fail' ? 'FAIL' : must === 'flat' ? 'FLAT (decoration)' : must === 'layered' ? 'LAYERED' : 'PASS');
for (const want0 of cfg.pairs) {
  const got = rows.find((r) => r.name === want0.name);
  if (!got) { fail(`no result row for: ${want0.name}`); continue; }
  const wantVerdict = verdictFor(want0.must);
  if (got.verdict !== wantVerdict) fail(`${want0.name}: verdict ${got.verdict}, decision requires ${wantVerdict} (bar ${want0.bar}, measured ${got.ratio})`);
  else if (want0.expect !== null && Math.abs(got.ratio - want0.expect) > 0.15) fail(`${want0.name}: measured ${got.ratio}, the grill recorded ${want0.expect} (>0.15 apart) — a token drifted`);
  else ok(`${want0.name} = ${got.ratio} (bar ${want0.bar}, renderer says ${got.verdict}${want0.expect === null ? ', no historic number to match' : `, record ${want0.expect}`})`);
}
console.log(`\n${bad ? `${bad} FAILURE(S)` : 'ALL PASS'} — token file: ${CSS_PATH}`);
process.exit(bad ? 1 : 0);
