#!/usr/bin/env node
// check:ext-links — every link that leaves the site says so, safely, and once.
//
//   npm run check:ext-links            # over every route the artifact serves
//   npm run check:ext-links:selftest   # plant each defect, require each to FAIL, with clean controls
//
// The denominator (MS76, S191, D586): every route a visitor can reach, not every file the build wrote.
// `/` and `/dates` are server-rendered (ADR-0012), so `dist/client` holds no file for them and a walk of
// that directory audits 4 pages while the Worker serves 6 - the exact gap that let F9's `geo:` hrefs sit
// outside this gate. The routes come from `design/emitted-routes.mjs`, the same source every other
// render-truth gate uses.
//
// Why (2026-11-14, S041, D317). The commissioned read (§5.5) asked for "target=_blank rel=noopener plus an
// SVG arrow and <span class="sr-only">(opens in a new tab)</span>, consistent on every page". Checked against
// the artifact, two of those three were already true and one was false in a way the read did not name:
//   - every outbound anchor already carries rel="noopener noreferrer" and an arrow glyph (the cluster's
//     platform mark plus "→", the /chat button's inline SVG);
//   - the qualifier was already sr-only everywhere it existed;
//   - what was NOT true: four anchors leaving the site carried no qualifier at all (the exit band's
//     "Join on Meetup" and "Discord", the 404's "our Meetup group", the homepage's inline "Meetup"), and
//     where a qualifier did exist it repeated the platform the label had just named, so the accessible name
//     read "Sign up on Meetup Meetup, opens in a new tab" — the exact string the read quoted, and a defect a
//     reader who only sees the rendered page cannot see at all.
//
// So the gate enforces four rules, none of which is about aesthetics:
//   FAIL blank-no-rel        target="_blank" with no `noopener` in rel
//   FAIL internal-blank      a link that does not leave the site - a club route, or the MS48 `geo:` map exit -
//                            painted with target="_blank" (S126: a `geo:` anchor opens the reader's own map app,
//                            so it is not an exit and needs no new-tab qualifier, and forcing it into a second
//                            window strands the reader in a page that is not the club's)
//   FAIL external-no-blank   an outbound link that navigates the reader away in the same window
//   FAIL scheme-not-https    a link whose scheme is not https (MS76 F9, S180, D576): the round-6 read found
//                            the site's `geo:` map exits sitting outside this gate's denominator, because the
//                            gate counted only `https?://`. A scheme the rig cannot count is a link no rule
//                            reaches, so the denominator now takes every absolute scheme and refuses the ones
//                            that are not https (mailto: and tel: are the two named exceptions - they are not
//                            web pages and the reader's own client answers them).
//   FAIL qualifier-visible   the words "opens in a new tab" painted where a sighted reader sees them
//   FAIL no-qualifier        an anchor that leaves the site with nothing in its accessible name saying so
//   FAIL name-repeats        the same platform word in the visible label AND in the sr-only suffix
//   FAIL label-repeats-word  the same word twice in a row anywhere in the link's accessible name (S043)
//
// The wording itself lives in `src/lib/rsvp.mjs` (`NEW_TAB_QUALIFIER`); this gate only checks the artifact.
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { PLATFORMS, NEW_TAB_QUALIFIER, newTabQualifier } from '../src/lib/rsvp.mjs';
import { servedRoutes, pageFile, emittedRoutes, fixtureArtifact } from '../design/emitted-routes.mjs';

const args = process.argv.slice(2);
const selftest = args.includes('--selftest');
const DIST = (() => {
  const i = args.indexOf('--dist');
  return resolve(i < 0 ? 'dist/client' : args[i + 1]);
})();

// Is this file being RUN, or imported for its rules? The scan at the bottom of this file reads every built page
// and then calls process.exit, so an import used to trigger a deploy gate as a side effect of wanting one
// function - which is how `design/round20.mjs` found itself printing a `check:ext-links` verdict instead of a
// specimen row. The rules are exported; the run is not. `npm run check:ext-links`, `:selftest` and the runner all
// still execute the block, because in each of those `process.argv[1]` IS this file.
const isMain = import.meta.url === pathToFileURL(process.argv[1] ?? '').href;

const ANCHOR = /<a\b([^>]*)>([\s\S]*?)<\/a>/g;
const SR_ONLY = /<span class="sr-only">([\s\S]*?)<\/span>/g;
const attr = (attrs, name) => new RegExp(`\\b${name}="([^"]*)"`).exec(attrs)?.[1] ?? null;
/** Visible text: tags gone, aria-hidden spans gone, sr-only spans gone. `text()` keeps sr-only because the
 *  accessible name is the concatenation of both. */
const visibleText = (inner) =>
  inner
    .replace(/<span[^>]*aria-hidden="true"[^>]*>[\s\S]*?<\/span>/g, '')
    .replace(SR_ONLY, '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const accessibleName = (inner, attrs) => {
  const label = attr(attrs, 'aria-label');
  if (label) return label.replace(/\s+/g, ' ').trim();
  // Tags become a space, not nothing: the accessible name a screen reader gets is the concatenation of the
  // visible label and the sr-only suffix, and "Meetup" followed by a hidden "Meetup, opens in a new tab" is two
  // identical words side by side even though the markup has a tag between them (S043, round-3 read §2).
  return inner.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();
};
const isExternal = (href) => /^https?:\/\//i.test(href);
// MS76 (F9, S180, D576): the denominator is every absolute scheme, not just http(s). `mailto:` and `tel:` are
// the exceptions named in the header, and a relative path is not a scheme at all.
const schemeOf = (href) => /^([a-z][a-z0-9+.-]*):/i.exec(href)?.[1].toLowerCase() ?? null;
const SCHEME_EXEMPT = ['mailto', 'tel'];

/**
 * Pure verdict over one page's HTML, so the selftest can plant without a build.
 * Returns [{rule, detail}] — empty for a page that keeps the rules.
 */
export const extLinkFindings = (html, pageName = 'page') => {
  const fails = [];
  let checked = 0;
  for (const m of html.matchAll(ANCHOR)) {
    const attrs = m[1];
    const inner = m[2];
    const href = attr(attrs, 'href') ?? '';
    const target = attr(attrs, 'target');
    const rel = attr(attrs, 'rel') ?? '';
    const external = isExternal(href);
    const scheme = schemeOf(href);
    if (scheme && !SCHEME_EXEMPT.includes(scheme) && scheme !== 'https') {
      // Counted in the denominator BEFORE the https rules run: a `geo:` anchor is a link the reader follows,
      // and the defect round 6 named was precisely that it was not counted at all (MS76 F9, S180, D576).
      checked++;
      fails.push({ rule: 'scheme-not-https', detail: `${pageName} paints href="${href}" - scheme "${scheme}:" is not https, so this link sits outside every rule this gate runs on outbound anchors (MS76 F9, S180, D576).` });
      continue;
    }
    if (!external && !target) continue; // an internal club route is not this gate's business
    checked++;

    // 1. A new tab must not be reachable through the opener's window.
    if (target === '_blank' && !/noopener/i.test(rel)) {
      fails.push({ rule: 'blank-no-rel', detail: `${pageName} "${visibleText(inner)}" opens a new tab with rel="${rel}" (no noopener)` });
    }

    // 2. An internal route is not an exit; opening one in a new tab strands the reader in a second window.
    if (target === '_blank' && !external && !/^(mailto|tel):/i.test(href)) {
      fails.push({ rule: 'internal-blank', detail: `${pageName} paints ${href} - a link that does not leave the site - with target="_blank"` });
    }

    // 3. A club route is not an exit, so it never needs the qualifier.
    if (!external) continue;

    // 4. Every path that leaves the site opens in a new tab: the club's page is the thing the visitor came
    //    for, and an outbound link that navigates away in the same window throws it away (S041).
    if (target !== '_blank') {
      fails.push({ rule: 'external-no-blank', detail: `${pageName} takes the reader off-site in the same window: ${href}` });
      continue;
    }

    // 5. The mode of opening has to be in the accessible name, and only there.
    const said = accessibleName(inner, attrs);
    if (!/opens in a new tab/i.test(said)) {
      fails.push({ rule: 'no-qualifier', detail: `${pageName} "${said}" leaves the site and nothing in its accessible name says so` });
    }
    if (/opens in a new tab/i.test(visibleText(inner))) {
      fails.push({ rule: 'qualifier-visible', detail: `${pageName} paints "opens in a new tab" where a sighted reader sees it: "${visibleText(inner)}"` });
    }

    // 6. A platform named once is a platform named once.
    const srText = [...inner.matchAll(SR_ONLY)].map((s) => s[1]).join(' ');
    const seen = visibleText(inner);
    for (const platform of Object.values(PLATFORMS)) {
      const word = new RegExp(`\\b${platform}\\b`, 'i');
      if (word.test(seen) && word.test(srText)) {
        fails.push({ rule: 'name-repeats', detail: `${pageName} names ${platform} twice in one link: "${accessibleName(inner, attrs)}"` });
      }
    }

    // 7. (S043, round-3 read §2 criterion 2) No word repeats inside one link's own name.
    //    The defect the read found was not a typo at twenty call sites: a label prop that appended the destination
    //    name and a component that appended the qualifier produced "Sign up on Meetup Meetup, opens in a new tab"
    //    everywhere at once. The generic detector for that class is "no two identical words side by side", which is
    //    why the rule lives here rather than in a list of strings somebody has to remember to update.
    const words = accessibleName(inner, attrs).toLowerCase().replace(/[^a-z0-9' -]/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 1; i < words.length; i++) {
      if (words[i] === words[i - 1]) {
        fails.push({ rule: 'label-repeats-word', detail: `${pageName} says "${words[i]}" twice in a row in the link "${accessibleName(inner, attrs)}"` });
        break;
      }
    }
  }
  return { fails, checked };
};

// ------------------------------------------------------------------ the denominator, in one place

/** Every served page of an artifact: {route, html, rendered}, where `rendered` marks a route the build did
 *  NOT emit and the Worker paints at request time (ADR-0012). A served route with no file is not silently
 *  skipped - it is reported, because a gate that audits every page and audits four of six is a gate that
 *  passes by not looking (the `check:freshness` 5-vs-6 lesson, D586). */
const artifactPages = (dist) => {
  const emitted = new Set(emittedRoutes(dist));
  const routes = servedRoutes(dist);
  const pages = [];
  const missing = [];
  for (const route of routes) {
    const file = pageFile(route, dist);
    if (!file) { missing.push(route); continue; }
    pages.push({ route, html: readFileSync(file, 'utf8'), rendered: !emitted.has(route) });
  }
  return { pages, missing, routes: routes.length, rendered: pages.filter((p) => p.rendered).map((p) => p.route) };
};

/** Scan a whole artifact (a real dist or a scratch fixture) and return the same shape the run prints. */
const scanArtifact = (dist) => {
  const { pages, missing, routes, rendered } = artifactPages(dist);
  let total = 0, external = 0, qualified = 0;
  const fails = [];
  for (const p of pages) {
    const { fails: f, checked } = extLinkFindings(p.html, p.route);
    total += checked;
    external += [...p.html.matchAll(ANCHOR)].filter((m) => isExternal(attr(m[1], 'href') ?? '')).length;
    qualified += [...p.html.matchAll(ANCHOR)].filter((m) => isExternal(attr(m[1], 'href') ?? '') && /opens in a new tab/i.test(accessibleName(m[2], m[1]))).length;
    fails.push(...f);
  }
  return { pages, missing, routes, rendered, total, external, qualified, fails };
};

// ------------------------------------------------------------------ selftest

if (selftest) {
  const ext = (label, sr) => `<a href="https://example.com/x" target="_blank" rel="noopener noreferrer">${label}${sr ? `<span class="sr-only">${sr}</span>` : ''}<span aria-hidden="true">→</span></a>`;
  const cases = [
    { name: 'clean control: a labelled link with its qualifier', html: ext('Sign up on Meetup', NEW_TAB_QUALIFIER), want: [] },
    { name: 'clean control: internal path, no target', html: '<a href="/schedule">Our schedule page</a>', want: [] },
    { name: 'clean control: aria-label carries the qualifier', html: '<a href="https://example.com/y" target="_blank" rel="noopener" aria-label="Discord, opens in a new tab">Chat</a>', want: [] },
    { name: 'clean control: the shipped map exit, byte for byte', html: '<a href="https://maps.google.com/?q=40.7172269,-73.9583933" target="_blank" rel="noopener noreferrer" data-cta="venue-map" data-venue-geo="40.7172269,-73.9583933" class="min-h-8 inline-flex items-center text-label">View location on a map<span class="sr-only"> — Angel Food Bakery, opens in a new tab</span></a>', want: [] },
    { name: 'clean control: the shipped cluster anchor, byte for byte', html: ext('Sign up on Meetup', newTabQualifier('Sign up on Meetup', PLATFORMS.meetup)), want: [] },
    { name: 'blank with no rel at all', html: '<a href="https://example.com/z" target="_blank">Meetup</a>', want: ['blank-no-rel', 'no-qualifier'] },
    { name: 'rel noreferrer without noopener', html: '<a href="https://example.com/z" target="_blank" rel="noreferrer">Meetup<span class="sr-only">, opens in a new tab</span></a>', want: ['blank-no-rel'] },
    { name: 'the qualifier painted in the visible label', html: '<a href="https://example.com/z" target="_blank" rel="noopener">Sign up on Meetup opens in a new tab</a>', want: ['qualifier-visible'] },
    { name: 'an external link with no qualifier', html: '<a href="https://example.com/z" target="_blank" rel="noopener noreferrer">Discord</a>', want: ['no-qualifier'] },
    { name: 'the platform repeated in the suffix', html: ext('Sign up on Meetup', 'Meetup, opens in a new tab'), want: ['name-repeats', 'label-repeats-word'] },
    { name: 'the exact string the round-3 read quoted', html: '<a href="https://example.com/e" target="_blank" rel="noopener noreferrer">Sign up on Meetup Meetup, opens in a new tab<span aria-hidden="true">→</span></a>', want: ['qualifier-visible', 'label-repeats-word'] },
    { name: 'a doubled word with no platform involved', html: ext('Join the the group on Discord', ', opens in a new tab'), want: ['label-repeats-word'] },
    { name: 'clean control: a hyphenated name is not a repeat', html: ext('Common Denominator - Study Session', ' on Meetup, opens in a new tab'), want: [] },
    { name: 'an internal route opening a new tab', html: '<a href="/join" target="_blank" rel="noopener">Ways in</a>', want: ['internal-blank'] },
    { name: 'the retired geo: map exit, painted back on a row', html: '<a href="geo:40.7172269,-73.9583933?q=40.7172269,-73.9583933" data-cta="venue-map">View location on a map<span class="sr-only"> — Angel Food Bakery</span></a>', want: ['scheme-not-https'] },
    { name: 'an outbound link on http instead of https', html: '<a href="http://example.com/x" target="_blank" rel="noopener noreferrer">Meetup<span class="sr-only">, opens in a new tab</span></a>', want: ['scheme-not-https'] },
    { name: 'a map-style scheme with no host at all', html: '<a href="ftp://maps.example.com/x">Map file</a>', want: ['scheme-not-https'] },
    { name: 'an outbound link that keeps the reader in the same tab', html: '<a href="https://example.com/x" rel="noopener">Meetup</a>', want: ['external-no-blank'] },
    { name: 'clean control: a mailto link - the named scheme exception', html: '<a href="mailto:club@example.com">Write to us</a>', want: [] },
    { name: 'a link that says new window instead of new tab', html: ext('Join the chat on Discord', ', opens in a new window'), want: ['no-qualifier'] },
    { name: 'every defect at once on one page', html: `${ext('Join the Facebook group', 'Facebook, opens in a new tab')}<a href="https://example.com/q" target="_blank">Meetup</a>`, want: ['name-repeats', 'blank-no-rel', 'no-qualifier'] },
  ];
  let bad = 0;
  for (const c of cases) {
    const got = extLinkFindings(c.html, 'planted page').fails.map((f) => f.rule);
    const miss = c.want.filter((w) => !got.includes(w));
    const extra = got.filter((g) => !c.want.includes(g));
    const ok = miss.length === 0 && extra.length === 0;
    if (!ok) bad++;
    console.log(`${ok ? 'ok   caught' : 'FAIL missed'}  ${c.name.padEnd(48)} ${got.join(',') || 'nothing'}${miss.length ? ` — missing: ${miss.join(',')}` : ''}${extra.length ? ` — unexpected: ${extra.join(',')}` : ''}`);
  }
  // The denominator the round-6 audit asked for (F9, S180, D576; widened under S191, D586): the gate reads
  // every SERVED route, and at least one of them is a route the build never emitted. Without the artifact
  // this guard cannot run, so a selftest executed with no build is refused rather than printed green.
  if (!existsSync(DIST)) {
    console.error(`check:ext-links:selftest: no artifact at ${DIST} - the denominator guard reads the shipped pages, so run npm run build first (D265: a clean control is the shipped artifact).`);
    process.exit(2);
  }
  const shipped = scanArtifact(DIST);
  const guardCases = [];
  guardCases.push(['guard-served-denominator', shipped.routes === shipped.pages.length && shipped.rendered.length > 0,
    `expected ${servedRoutes(DIST).length} served routes scanned, got ${shipped.pages.length} (${shipped.pages.map((p) => p.route).join(', ')}), of which ${shipped.rendered.length} are Worker-rendered (${shipped.rendered.join(', ') || 'none'})`]);
  guardCases.push(['guard-no-served-route-skipped', shipped.missing.length === 0,
    shipped.missing.length ? `served route(s) with no page to read: ${shipped.missing.join(', ')}` : 'every served route has a page']);
  guardCases.push(['control-shipped-artifact', shipped.fails.length === 0,
    shipped.fails.length ? `${shipped.fails[0].rule} on ${shipped.fails[0].detail}` : 'clean']);

  // Plant the round-6 defect on a route the emitted-page walk cannot see: `/dates`, which the build does not
  // emit. If the denominator were the dist walk, this planting would print ok (D265: a silent planting).
  const SCRATCH = resolve('.design/tmp-ext-links-selftest');
  // Zero state (from 2026-12-20): the shipped /dates paints no rows, hence no map exit. Plant against a frozen
  // dated render (2026-12-18, one row) so the geo: retirement has a map exit to retire (D265).
  const FROZEN_OUT = resolve('.design/rendered-ext-links-selftest');
  const frozenRender = spawnSync('node', ['scripts/render-snapshot.mjs', '--today', '2026-12-18', '--at', '2026-12-18T18:00:00Z', '--out', FROZEN_OUT, '--quiet'], { capture: true, text: true });
  if (frozenRender.status !== 0) { console.error(`check:ext-links:selftest: frozen render failed: ${frozenRender.stderr || frozenRender.stdout}`); process.exit(1); }
  const FROZEN_DATES = readFileSync(join(FROZEN_OUT, 'dates.html'), 'utf8');
  if (!FROZEN_DATES.includes('data-cta="venue-map"')) { console.error('check:ext-links:selftest: frozen render paints no map anchor - re-derive the frozen clock (D265).'); process.exit(1); }
  const planted = (() => {
    rmSync(SCRATCH, { recursive: true, force: true });
    fixtureArtifact(DIST, SCRATCH);
    const file = pageFile('/dates', SCRATCH);
    if (!file) return { error: 'the fixture has no /dates page to plant into (D265)' };
    writeFileSync(file, FROZEN_DATES);
    const html = readFileSync(file, 'utf8');
    const next = html.replace('<a href="https://maps.google.com/?q=44.9498412,-93.3824443"', '<a href="geo:44.9498412,-93.3824443?q=44.9498412,-93.3824443"');
    if (next === html) return { error: 'planting found no map exit on /dates to retire - the markup it edits is not in the built page (D265)' };
    writeFileSync(file, next);
    return { rules: scanArtifact(SCRATCH).fails.map((f) => f.rule) };
  })();
  const plantOk = !planted.error && planted.rules.includes('scheme-not-https');
  guardCases.push(['planting-geo-on-a-worker-rendered-route', plantOk, planted.error ? planted.error : `expected scheme-not-https on /dates, got ${planted.rules.join(', ') || 'nothing'}`]);

  for (const [name, ok, detail] of guardCases) {
    if (!ok) bad++;
    console.log(`${ok ? 'ok   ' : 'FAIL '}  ${name.padEnd(48)} ${detail}`);
  }

  // The derivation the components use, asserted here so the gate and the markup cannot disagree.
  const derivedOk = newTabQualifier('Sign up on Meetup', 'Meetup') === NEW_TAB_QUALIFIER
    && newTabQualifier('Common Denominator - Study Session', 'Meetup') === ' on Meetup, opens in a new tab'
    && newTabQualifier('Join the chat', 'Discord') === ' on Discord, opens in a new tab';
  console.log(`${derivedOk ? 'ok   derived' : 'FAIL derived'}  newTabQualifier names the platform only when the label does not`);
  if (!derivedOk) bad++;
  console.log(`\ncheck:ext-links selftest — ${cases.length + guardCases.length + 1} cases, ${bad} wrong`);
  process.exit(bad ? 1 : 0);
}

// ------------------------------------------------------------------ the real run

if (isMain && !existsSync(DIST)) {
  console.error(`check:ext-links: ${DIST} missing — this gate reads the built artifact, so build first (npm run build).`);
  process.exit(1);
}

if (isMain) {
  const s = scanArtifact(DIST);
  if (s.missing.length) {
    console.log(`FAIL served-route-unreadable ${s.missing.length} served route(s) have no page to read (${s.missing.join(', ')}) - the render snapshot is missing or older than the artifact on disk; run npm run render:snapshot (ADR-0012, D586).`);
    process.exit(1);
  }
  console.log(`check:ext-links — ${s.pages.length} served route(s) (${s.rendered.length} Worker-rendered: ${s.rendered.join(', ') || 'none'}), ${s.external} outbound anchor(s), ${s.qualified} with the sr-only qualifier, ${s.total} link(s) held to the rules`);
  if (s.fails.length) {
    for (const f of s.fails) console.log(`  FAIL ${f.rule}: ${f.detail}`);
    console.log(`\n${s.fails.length} finding(s). Every outbound link must carry rel=noopener, name its platform once, and put "opens in a new tab" in an sr-only span (S041, D317).`);
    process.exit(1);
  }
  console.log('  every outbound link: rel carries noopener, the qualifier is sr-only, no platform named twice.');
  process.exit(0);
}
